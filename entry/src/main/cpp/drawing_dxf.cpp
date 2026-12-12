#include "drawing_dxf.h"

#include <algorithm>
#include <array>
#include <cerrno>
#include <charconv>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <limits>
#include <locale>
#include <optional>
#include <sstream>
#include <stdexcept>
#include <string_view>
#include <system_error>
#include <utility>
#include <vector>
#include <unistd.h>

namespace drawing {
namespace {

constexpr double kPi = 3.14159265358979323846;
constexpr double kTurn = 2 * kPi;
constexpr double kDegrees = kPi / 180;
constexpr double kMaxArcStep = 5 * kDegrees;
constexpr size_t kMaxSegments = 4 * 1024 * 1024;
constexpr size_t kMaxRecordGroups = 1024 * 1024;
constexpr uint32_t kLineColor = 0x8cc8ff;

struct Point {
  double x = 0;
  double y = 0;
  double z = 0;
};

Point Cross(Point a, Point b) {
  return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

Point Unit(Point p) {
  const double scale = std::max({std::abs(p.x), std::abs(p.y), std::abs(p.z)});
  if (scale == 0) throw std::runtime_error("zero extrusion vector");
  p = {p.x / scale, p.y / scale, p.z / scale};
  const double length = std::hypot(p.x, p.y, p.z);
  return {p.x / length, p.y / length, p.z / length};
}

struct Basis {
  Point x{1, 0, 0};
  Point y{0, 1, 0};
  Point z{0, 0, 1};

  Point ToWorld(Point p) const {
    return {x.x * p.x + y.x * p.y + z.x * p.z,
            x.y * p.x + y.y * p.y + z.y * p.z,
            x.z * p.x + y.z * p.y + z.z * p.z};
  }
};

std::string_view Trim(std::string_view value) {
  const size_t first = value.find_first_not_of(" \t\r\v\f");
  if (first == std::string_view::npos) return {};
  return value.substr(first, value.find_last_not_of(" \t\r\v\f") - first + 1);
}

int Integer(std::string_view value) {
  value = Trim(value);
  if (!value.empty() && value.front() == '+') value.remove_prefix(1);
  if (value.empty()) throw std::runtime_error("invalid DXF integer");
  int parsed = 0;
  const auto result = std::from_chars(value.data(), value.data() + value.size(), parsed);
  if (result.ec != std::errc{} || result.ptr != value.data() + value.size()) {
    throw std::runtime_error("invalid DXF integer");
  }
  return parsed;
}

double Number(std::string_view value) {
  std::istringstream input{std::string(Trim(value))};
  input.imbue(std::locale::classic());
  double parsed = 0;
  if (!(input >> parsed) || !input.eof() || !std::isfinite(parsed)) {
    throw std::runtime_error("invalid DXF coordinate or numeric property");
  }
  return parsed;
}

struct Group {
  int code = 0;
  std::string value;
  size_t line = 0;
};

class GroupReader {
 public:
  explicit GroupReader(std::istream& input) : input_(input) {}

  bool Read(Group& group) {
    std::string code;
    while (std::getline(input_, code)) {
      ++line_;
      if (line_ == 1 && code.compare(0, 3, "\xef\xbb\xbf") == 0) code.erase(0, 3);
      if (line_ == 1 && code.rfind("AutoCAD Binary DXF", 0) == 0) {
        throw std::runtime_error("binary DXF is unsupported; export ASCII DXF");
      }
      if (Trim(code).empty()) continue;
      group.line = line_;
      try {
        group.code = Integer(code);
      } catch (const std::runtime_error&) {
        throw std::runtime_error("invalid DXF group code at line " + std::to_string(line_));
      }
      if (!std::getline(input_, group.value)) {
        throw std::runtime_error("missing DXF group value after line " + std::to_string(line_));
      }
      ++line_;
      if (!group.value.empty() && group.value.back() == '\r') group.value.pop_back();
      if (group.code != 999) return true;
    }
    if (!input_.eof() || input_.bad()) throw std::runtime_error("could not read DXF input");
    return false;
  }

 private:
  std::istream& input_;
  size_t line_ = 0;
};

struct Entity {
  std::string type;
  std::vector<Group> groups;

  const std::string* Find(int code) const {
    for (const Group& group : groups) {
      if (group.code == code) return &group.value;
    }
    return nullptr;
  }

  int Int(int code, int fallback = 0) const {
    const auto* value = Find(code);
    return value ? Integer(*value) : fallback;
  }

  double Real(int code, double fallback = 0) const {
    const auto* value = Find(code);
    return value ? Number(*value) : fallback;
  }

  double Required(int code) const {
    const auto* value = Find(code);
    if (!value) throw std::runtime_error("missing DXF group " + std::to_string(code));
    return Number(*value);
  }

  Point Position(int code, double defaultZ = 0) const {
    return {Required(code), Required(code + 10), Real(code + 20, defaultZ)};
  }

  Basis Ocs() const {
    const Point normal = Unit({Real(210), Real(220), Real(230, 1)});
    // DXF arbitrary-axis algorithm for an object coordinate system (OCS).
    const Point axis = std::abs(normal.x) < 1.0 / 64 && std::abs(normal.y) < 1.0 / 64
        ? Point{0, 1, 0} : Point{0, 0, 1};
    const Point x = Unit(Cross(axis, normal));
    return {x, Cross(normal, x), normal};
  }
};

using Segment = std::array<float, 6>;

float Coordinate(double value) {
  if (!std::isfinite(value) || std::abs(value) > std::numeric_limits<float>::max()) {
    throw std::runtime_error("coordinate exceeds CVM5 float range");
  }
  return static_cast<float>(value);
}

double PositiveAngle(double angle) {
  const double reduced = std::fmod(angle, kTurn);
  return reduced < 0 ? reduced + kTurn : reduced;
}

class Geometry {
 public:
  void Line(Point a, Point b) {
    const Segment segment{Coordinate(a.x), Coordinate(a.y), Coordinate(a.z),
                          Coordinate(b.x), Coordinate(b.y), Coordinate(b.z)};
    if (std::equal(segment.begin(), segment.begin() + 3, segment.begin() + 3)) return;
    if (segments.size() == kMaxSegments) throw std::runtime_error("CVM5 segment limit exceeded");
    segments.push_back(segment);
  }

  void Arc(const Basis& basis, Point center, double radius, double start, double sweep,
           Point first, Point last) {
    const int steps = static_cast<int>(std::ceil(std::abs(sweep) / kMaxArcStep));
    if (steps == 0) return;
    // Include extrema on all world axes so fitted bounds remain accurate after tessellation.
    std::vector<double> fractions;
    fractions.reserve(static_cast<size_t>(steps) + 6);
    for (int i = 1; i < steps; ++i) fractions.push_back(static_cast<double>(i) / steps);
    const auto addExtrema = [&](double x, double y) {
      if (x == 0 && y == 0) return;
      const double angle = std::atan2(y, x);
      for (const double extreme : {angle, angle + kPi}) {
        const double delta = PositiveAngle(sweep > 0 ? extreme - start : start - extreme);
        const double fraction = delta / std::abs(sweep);
        if (fraction > 1e-12 && fraction < 1 - 1e-12) fractions.push_back(fraction);
      }
    };
    addExtrema(basis.x.x, basis.y.x);
    addExtrema(basis.x.y, basis.y.y);
    addExtrema(basis.x.z, basis.y.z);
    std::sort(fractions.begin(), fractions.end());
    Point previous = basis.ToWorld(first);
    double previousFraction = 0;
    for (const double fraction : fractions) {
      if (fraction - previousFraction < 1e-12) continue;
      const double angle = start + sweep * fraction;
      const Point next = basis.ToWorld({center.x + radius * std::cos(angle),
                                        center.y + radius * std::sin(angle), center.z});
      Line(previous, next);
      previous = next;
      previousFraction = fraction;
    }
    Line(previous, basis.ToWorld(last));
  }

  std::vector<Segment> segments;
};

struct Vertex {
  Point point;
  double bulge = 0;
};

void Polyline(Geometry& geometry, const Basis& basis, const std::vector<Vertex>& vertices,
              bool closed) {
  if (vertices.size() < 2) return;
  const size_t edgeCount = closed ? vertices.size() : vertices.size() - 1;
  for (size_t i = 0; i < edgeCount; ++i) {
    const auto& [a, bulge] = vertices[i];
    const Point b = vertices[(i + 1) % vertices.size()].point;
    if (std::abs(bulge) < 1e-12 || (a.x == b.x && a.y == b.y)) {
      geometry.Line(basis.ToWorld(a), basis.ToWorld(b));
      continue;
    }
    const double dx = b.x - a.x;
    const double dy = b.y - a.y;
    const double offset = (1 / bulge - bulge) / 4;
    const Point center{a.x + dx / 2 - dy * offset, a.y + dy / 2 + dx * offset, a.z};
    geometry.Arc(basis, center, std::hypot(dx / 2 - dy * offset, dy / 2 + dx * offset),
                 std::atan2(a.y - center.y, a.x - center.x), 4 * std::atan(bulge), a, b);
  }
};

void LightweightPolyline(Geometry& geometry, const Entity& entity) {
  std::vector<Vertex> vertices;
  const double elevation = entity.Real(38);
  bool hasY = false;
  for (const Group& group : entity.groups) {
    if (group.code == 10) {
      if (!vertices.empty() && !hasY) throw std::runtime_error("missing polyline vertex Y");
      vertices.push_back({{Number(group.value), 0, elevation}});
      hasY = false;
    } else if (group.code == 20 || group.code == 42) {
      if (vertices.empty()) throw std::runtime_error("polyline vertex data before X");
      if (group.code == 20) {
        if (hasY) throw std::runtime_error("repeated polyline vertex Y");
        vertices.back().point.y = Number(group.value);
        hasY = true;
      } else {
        vertices.back().bulge = Number(group.value);
      }
    }
  }
  if (!vertices.empty() && !hasY) throw std::runtime_error("missing polyline vertex Y");
  if (entity.Int(90, static_cast<int>(vertices.size())) != static_cast<int>(vertices.size())) {
    throw std::runtime_error("polyline vertex count mismatch");
  }
  Polyline(geometry, entity.Ocs(), vertices, (entity.Int(70) & 1) != 0);
}

void RoundEntity(Geometry& geometry, const Entity& entity) {
  const Point center = entity.Position(10);
  const double radius = entity.Required(40);
  if (radius <= 0) throw std::runtime_error("radius must be positive");
  double start = 0;
  double sweep = kTurn;
  if (entity.type == "ARC") {
    const double startDegrees = entity.Required(50);
    const double endDegrees = entity.Required(51);
    start = PositiveAngle(std::fmod(startDegrees, 360.0) * kDegrees);
    sweep = PositiveAngle(std::fmod(endDegrees, 360.0) * kDegrees - start);
    if (sweep == 0 && startDegrees != endDegrees) sweep = kTurn;
  }
  const Point first{center.x + radius * std::cos(start), center.y + radius * std::sin(start), center.z};
  const Point last = sweep == kTurn ? first : Point{center.x + radius * std::cos(start + sweep),
                                                   center.y + radius * std::sin(start + sweep), center.z};
  geometry.Arc(entity.Ocs(), center, radius, start, sweep, first, last);
}

void Face(Geometry& geometry, const Entity& entity) {
  const Point third = entity.Position(12);
  const std::array<Point, 4> points{entity.Position(10), entity.Position(11), third,
                                   entity.Find(13) ? entity.Position(13) : third};
  const int hidden = entity.Int(70);
  for (size_t i = 0; i < points.size(); ++i) {
    if ((hidden & (1 << i)) == 0) geometry.Line(points[i], points[(i + 1) % points.size()]);
  }
}


class LegacyPolyline {
 public:
  explicit LegacyPolyline(const Entity& entity)
      : flags_(entity.Int(70)), paperSpace_(entity.Int(67) == 1) {
    if (paperSpace_ || (flags_ & 64) != 0) return;
    if ((flags_ & 16) != 0) {
      rows_ = entity.Int(71);
      columns_ = entity.Int(72);
    } else if ((flags_ & 8) == 0) {
      elevation_ = entity.Real(30);
      basis_ = entity.Ocs();
    }
  }

  void Add(const Entity& entity) {
    if (paperSpace_) return;
    if (vertices_.size() + faces_.size() == kMaxSegments) {
      throw std::runtime_error("POLYLINE vertex limit exceeded");
    }
    constexpr int kMeshVertex = 64;
    constexpr int kPolyfaceVertex = 128;
    const int vertexFlags = entity.Int(70);
    if ((flags_ & 64) != 0 && (vertexFlags & (kMeshVertex | kPolyfaceVertex)) == kPolyfaceVertex) {
      faces_.push_back({entity.Int(71), entity.Int(72), entity.Int(73), entity.Int(74)});
    } else if ((flags_ & (8 | 16 | 64)) != 0) {
      vertices_.push_back({entity.Position(10)});
    } else {
      vertices_.push_back({{entity.Required(10), entity.Required(20), elevation_}, entity.Real(42)});
    }
  }

  void Emit(Geometry& geometry) const {
    if (paperSpace_) return;
    if ((flags_ & 64) != 0) {
      EmitPolyface(geometry);
    } else if ((flags_ & 16) != 0) {
      EmitMesh(geometry);
    } else {
      Polyline(geometry, basis_, vertices_, (flags_ & 1) != 0);
    }
  }

 private:
  void EmitPolyface(Geometry& geometry) const {
    for (const auto& face : faces_) {
      size_t count = 0;
      while (count < face.size() && face[count] != 0) ++count;
      if (count < 3) throw std::runtime_error("polyface requires at least three vertex indices");
      std::array<size_t, 4> index{};
      for (size_t i = 0; i < count; ++i) {
        const auto absolute = static_cast<size_t>(std::abs(static_cast<int64_t>(face[i])));
        if (absolute > vertices_.size()) throw std::runtime_error("polyface vertex index out of range");
        index[i] = absolute - 1;
      }
      for (size_t i = 0; i < count; ++i) {
        if (face[i] > 0) geometry.Line(vertices_[index[i]].point, vertices_[index[(i + 1) % count]].point);
      }
    }
  }

  void EmitMesh(Geometry& geometry) const {
    if (rows_ <= 0 || columns_ <= 0 || vertices_.size() % static_cast<size_t>(columns_) != 0 ||
        vertices_.size() / static_cast<size_t>(columns_) != static_cast<size_t>(rows_)) {
      throw std::runtime_error("polygon mesh dimensions do not match vertex count");
    }
    const auto point = [&](int row, int column) {
      return vertices_[static_cast<size_t>(row) * columns_ + column].point;
    };
    for (int row = 0; row < rows_; ++row) {
      for (int col = 0; col < columns_; ++col) {
        if (row + 1 < rows_ || (flags_ & 1) != 0) {
          geometry.Line(point(row, col), point((row + 1) % rows_, col));
        }
        if (col + 1 < columns_ || (flags_ & 32) != 0) {
          geometry.Line(point(row, col), point(row, (col + 1) % columns_));
        }
      }
    }
  }

  int flags_;
  bool paperSpace_;
  int rows_ = 0;
  int columns_ = 0;
  double elevation_ = 0;
  Basis basis_;
  std::vector<Vertex> vertices_;
  std::vector<std::array<int, 4>> faces_;
};

// Each pair of digits is a point on a 4 by 6 grid. Spaces lift the pen.
std::string_view Glyph(unsigned char ch) {
  if (ch >= 'a' && ch <= 'z') ch -= 'a' - 'A';
  switch (ch) {
    case ' ': return "";
    case 'A': return "000516364540 0343";
    case 'B': return "00063645332303133342413000";
    case 'C': return "4536160511103041";
    case 'D': return "00062645314000";
    case 'E': return "46060040 0333";
    case 'F': return "000646 0333";
    case 'G': return "45361605111030414323";
    case 'H': return "0006 4046 0343";
    case 'I': return "0646 2620 0040";
    case 'J': return "4641301001";
    case 'K': return "0006 460340";
    case 'L': return "060040";
    case 'M': return "0006234640";
    case 'N': return "00064046";
    case 'O': return "100105163645413010";
    case 'P': return "00063645443303";
    case 'Q': return "100105163645413010 2240";
    case 'R': return "00063645443303 2340";
    case 'S': return "453616050413334241301001";
    case 'T': return "0646 2620";
    case 'U': return "060110304146";
    case 'V': return "062046";
    case 'W': return "0600234046";
    case 'X': return "0640 0046";
    case 'Y': return "062346 2320";
    case 'Z': return "06460040";
    case '0': return "100105163645413010 0135";
    case '1': return "152620 1040";
    case '2': return "0516364544330040";
    case '3': return "0646234341301001";
    case '4': return "360242 3630";
    case '5': return "460604334241301001";
    case '6': return "453616050110304142330302";
    case '7': return "064620";
    case '8': return "1333444536160504130242301001021333";
    case '9': return "4344040516364541301001";
    case '.': return "2021";
    case ',': return "2110";
    case ':': return "2122 2425";
    case ';': return "2110 2425";
    case '/': return "0046";
    case '\\': return "0640";
    case '-': return "0343";
    case '_': return "0040";
    case '+': return "0343 2521";
    case '=': return "0242 0444";
    case '*': return "1442 1244 2325";
    case '(': return "36050330";
    case ')': return "16454310";
    case '[': return "36060030";
    case ']': return "16464010";
    case '<': return "460340";
    case '>': return "064300";
    case '!': return "2622 2021";
    case '?': return "05163645443322 2021";
    case '"': return "1614 3634";
    case '\'': return "2624";
    case '#': return "1026 3046 0343 0141";
    case '%': return "0046 0414160604 3032424030";
    case '&': return "4005152635341310103042";
    case '$': return "453616050413334241301001 2620";
    case '@': return "4110010516364544232203232434";
    case '^': return "042644";
    case '|': return "2620";
    case '~': return "0213233243";
    case '`': return "1625";
    case '{': return "362605132130";
    case '}': return "162645233110";
    case 1: return "141626242414";        // Degree sign
    case 2: return "0444 2622 0040";     // Plus-minus
    case 3: return "100105163645413010 0046";  // Diameter
    default: return "0006464000 0046";
  }
}

std::string TextGlyphs(std::string_view value) {
  std::string glyphs;
  for (size_t i = 0; i < value.size(); ++i) {
    const auto ch = static_cast<unsigned char>(value[i]);
    if (ch == '%' && i + 2 < value.size() && value[i + 1] == '%') {
      static constexpr std::string_view escapes = "dpcDPC";
      const size_t escape = escapes.find(value[i + 2]);
      if (escape != std::string_view::npos) {
        glyphs.push_back(static_cast<char>(escape % 3 + 1));
        i += 2;
        continue;
      }
      if (std::string_view("uUoO%").find(value[i + 2]) != std::string_view::npos) {
        if (value[i + 2] == '%') glyphs.push_back('%');
        i += 2;
        continue;
      }
    }
    if (ch < 0x80) {
      glyphs.push_back(ch >= 32 && ch <= 126 ? static_cast<char>(ch) : ' ');
      continue;
    }
    glyphs.push_back(127);
    // Consume continuation bytes of a UTF-8 glyph. Legacy code pages use placeholders too.
    const int following = ch >= 0xf0 && ch <= 0xf4 ? 3 : ch >= 0xe0 && ch <= 0xef ? 2 :
                          ch >= 0xc2 && ch <= 0xdf ? 1 : 0;
    for (int j = 0; j < following && i + 1 < value.size() && (value[i + 1] & 0xc0) == 0x80; ++j) ++i;
  }
  return glyphs;
}

Point PlaceLabelPoint(Point point, Point anchor, double scale, Point shift) {
  return {std::lerp(anchor.x, point.x, scale) + shift.x,
          std::lerp(anchor.y, point.y, scale) + shift.y,
          std::lerp(anchor.z, point.z, scale) + shift.z};
}

struct Bounds {
  Point min{std::numeric_limits<double>::infinity(), std::numeric_limits<double>::infinity(),
            std::numeric_limits<double>::infinity()};
  Point max{-min.x, -min.y, -min.z};

  void Include(Point p) {
    min = {std::min(min.x, p.x), std::min(min.y, p.y), std::min(min.z, p.z)};
    max = {std::max(max.x, p.x), std::max(max.y, p.y), std::max(max.z, p.z)};
  }

  Bounds Place(Point anchor, double scale, Point shift = {}) const {
    return {PlaceLabelPoint(min, anchor, scale, shift), PlaceLabelPoint(max, anchor, scale, shift)};
  }

  bool Overlaps(const Bounds& other, double gap) const {
    return min.x < other.max.x + gap && max.x + gap > other.min.x &&
           min.y < other.max.y + gap && max.y + gap > other.min.y;
  }
};

Point SegmentPoint(const Segment& segment, size_t offset) {
  return {segment[offset], segment[offset + 1], segment[offset + 2]};
}

Bounds SegmentBounds(const std::vector<Segment>& segments) {
  Bounds bounds;
  for (const auto& segment : segments) {
    bounds.Include(SegmentPoint(segment, 0));
    bounds.Include(SegmentPoint(segment, 3));
  }
  return bounds;
}

struct Annotation {
  Point anchor;
  std::string text;
  Geometry strokes;
};

Point FindLabelShift(const Bounds& label, const std::vector<Bounds>& placed, double gap) {
  const auto clear = [&](const Bounds& candidate) {
    return std::none_of(placed.begin(), placed.end(), [&](const Bounds& bounds) {
      return candidate.Overlaps(bounds, gap);
    });
  };
  if (clear(label)) return {};

  Point best;
  double bestDistance = std::numeric_limits<double>::infinity();
  // The nearest clear translation along either axis occurs at a placed box edge.
  const double padding = gap * 1.01;
  for (const Bounds& other : placed) {
    for (const Point shift : {Point{0, other.max.y - label.min.y + padding},
                             Point{0, other.min.y - label.max.y - padding},
                             Point{other.max.x - label.min.x + padding, 0},
                             Point{other.min.x - label.max.x - padding, 0}}) {
      const double distance = std::abs(shift.x) + std::abs(shift.y);
      if (distance < bestDistance && clear(label.Place({}, 1, shift))) {
        best = shift;
        bestDistance = distance;
      }
    }
  }
  return best;
}

void AppendAnnotation(Geometry& geometry, const Annotation& label, double scale = 1, Point shift = {}) {
  const auto transform = [&](Point p) { return PlaceLabelPoint(p, label.anchor, scale, shift); };
  for (const auto& segment : label.strokes.segments) {
    geometry.Line(transform(SegmentPoint(segment, 0)), transform(SegmentPoint(segment, 3)));
  }
}

void LayoutAnnotations(Geometry& geometry, const std::vector<Annotation>& labels) {
  if (labels.empty()) return;
  // Keep authored positions for spatial drawings and bound the cost of collision checks.
  constexpr size_t kMaxLabelsToArrange = 256;
  if (labels.size() > kMaxLabelsToArrange || geometry.segments.empty()) {
    for (const auto& label : labels) AppendAnnotation(geometry, label);
    return;
  }
  Bounds drawing = SegmentBounds(geometry.segments);
  std::vector<Bounds> bounds;
  bounds.reserve(labels.size());
  double lowZ = drawing.min.z;
  double highZ = drawing.max.z;
  for (const auto& label : labels) {
    const Bounds ink = SegmentBounds(label.strokes.segments);
    bounds.push_back(ink);
    lowZ = std::min(lowZ, ink.min.z);
    highZ = std::max(highZ, ink.max.z);
  }
  const double shortSide = std::min(drawing.max.x - drawing.min.x, drawing.max.y - drawing.min.y);
  if (shortSide <= 0 || highZ - lowZ > shortSide * 1e-6) {
    for (const auto& label : labels) AppendAnnotation(geometry, label);
    return;
  }

  const double targetHeight = shortSide * 0.045;
  const double gap = targetHeight * 0.30;
  std::vector<bool> duplicate(labels.size());
  std::vector<bool> conflicting(labels.size());
  for (size_t i = 0; i < labels.size(); ++i) {
    for (size_t j = 0; j < i; ++j) {
      if (duplicate[j] || !bounds[i].Overlaps(bounds[j], gap)) continue;
      if (labels[i].text == labels[j].text && labels[i].strokes.segments == labels[j].strokes.segments) {
        duplicate[i] = true;
        break;
      }
      conflicting[i] = true;
      conflicting[j] = true;
    }
  }

  std::vector<Bounds> placed;
  placed.reserve(labels.size());
  for (const bool arrange : {false, true}) {
    for (size_t i = 0; i < labels.size(); ++i) {
      if (duplicate[i] || conflicting[i] != arrange) continue;
      const auto& label = labels[i];
      if (!arrange) {
        placed.push_back(bounds[i]);
        AppendAnnotation(geometry, label);
        continue;
      }
      const auto& ink = bounds[i];
      const double height = std::max(ink.max.y - ink.min.y, (ink.max.x - ink.min.x) / label.text.size());
      const double scale = height > targetHeight ? targetHeight / height : 1;
      const Bounds scaled = ink.Place(label.anchor, scale);
      const Point shift = FindLabelShift(scaled, placed, gap);
      const Bounds position = scaled.Place({}, 1, shift);
      placed.push_back(position);
      AppendAnnotation(geometry, label, scale, shift);
      if (shift.x != 0 || shift.y != 0) {
        const Point leader{std::clamp(label.anchor.x, position.min.x, position.max.x),
                           std::clamp(label.anchor.y, position.min.y, position.max.y), label.anchor.z};
        geometry.Line(label.anchor, leader);
      }
    }
  }
}

void Text(Annotation& label, const Entity& entity) {
  const auto* value = entity.Find(1);
  if (!value) throw std::runtime_error("missing TEXT value");
  const std::string glyphs = TextGlyphs(*value);
  if (glyphs.find_first_not_of(' ') == std::string::npos) return;
  double height = entity.Required(40);
  const double widthFactor = entity.Real(41, 1);
  const double oblique = entity.Real(51);
  if (height <= 0 || widthFactor <= 0 || std::abs(oblique) > 85) {
    throw std::runtime_error("invalid TEXT height, width factor or oblique angle");
  }
  const double fontWidth = glyphs.size() * 5.0 - 1;
  double width = height * widthFactor / 6;
  const int horizontal = entity.Int(72);
  const int vertical = entity.Int(73);
  Point origin = entity.Position(10);
  double angle = std::fmod(entity.Real(50), 360.0) * kDegrees;
  double xOffset = 0;
  double yOffset = 0;
  if (vertical == 0 && (horizontal == 3 || horizontal == 5)) {
    const Point other = entity.Position(11);
    const double dx = other.x - origin.x;
    const double dy = other.y - origin.y;
    angle = std::atan2(dy, dx);
    const double newWidth = std::hypot(dx, dy) / fontWidth;
    if (horizontal == 3) height *= newWidth / width;
    width = newWidth;
  } else if (horizontal != 0 || vertical != 0) {
    origin = entity.Position(11);
    if (horizontal == 1 || horizontal == 4) xOffset = -fontWidth * width / 2;
    if (horizontal == 2) xOffset = -fontWidth * width;
    if (horizontal == 4 || vertical == 2) yOffset = -height / 2;
    if (vertical == 3) yOffset = -height;
  }
  const Basis basis = entity.Ocs();
  label.anchor = basis.ToWorld(origin);
  label.text = *value;
  const double cs = std::cos(angle);
  const double sn = std::sin(angle);
  const double slant = std::tan(oblique * kDegrees);
  const int generation = entity.Int(71);
  const auto point = [&](size_t i, char column, char row) {
    double y = (row - '0') * height / 6 + yOffset;
    double x = (i * 5.0 + column - '0') * width + xOffset + y * slant;
    if ((generation & 2) != 0) x = -x;
    if ((generation & 4) != 0) y = -y;
    return basis.ToWorld({origin.x + x * cs - y * sn, origin.y + x * sn + y * cs, origin.z});
  };
  for (size_t i = 0; i < glyphs.size(); ++i) {
    const auto strokes = Glyph(glyphs[i]);
    Point previous;
    bool penDown = false;
    for (size_t j = 0; j < strokes.size();) {
      if (strokes[j] == ' ') {
        penDown = false;
        ++j;
        continue;
      }
      const Point next = point(i, strokes[j], strokes[j + 1]);
      if (penDown) label.strokes.Line(previous, next);
      previous = next;
      penDown = true;
      j += 2;
    }
  }
}


void EmitEntity(Geometry& geometry, const Entity& entity) {
  if (entity.type == "LINE" && entity.Int(67) != 1) {
    geometry.Line(entity.Position(10), entity.Position(11));
  } else if (entity.type == "LWPOLYLINE" && entity.Int(67) != 1) {
    LightweightPolyline(geometry, entity);
  } else if ((entity.type == "CIRCLE" || entity.type == "ARC") && entity.Int(67) != 1) {
    RoundEntity(geometry, entity);
  } else if (entity.type == "3DFACE" && entity.Int(67) != 1) {
    Face(geometry, entity);
  }
}

Geometry Parse(std::istream& input) {
  GroupReader reader(input);
  Geometry geometry;
  std::vector<Annotation> labels;
  size_t textSegments = 0;
  std::optional<LegacyPolyline> polyline;
  Group group;
  bool hasGroup = reader.Read(group);
  std::string section;
  bool foundEntities = false;
  while (hasGroup) {
    if (group.code != 0) {
      if (section.empty() || section == "ENTITIES") {
        throw std::runtime_error("unexpected DXF group at line " + std::to_string(group.line));
      }
      hasGroup = reader.Read(group);
      continue;
    }
    const std::string type(Trim(group.value));
    const size_t line = group.line;
    hasGroup = reader.Read(group);
    if (type == "SECTION") {
      if (!section.empty() || !hasGroup || group.code != 2 || Trim(group.value).empty()) {
        throw std::runtime_error("invalid DXF SECTION at line " + std::to_string(line));
      }
      section = Trim(group.value);
      foundEntities = foundEntities || section == "ENTITIES";
      hasGroup = reader.Read(group);
    } else if (type == "ENDSEC") {
      if (section.empty() || polyline) {
        throw std::runtime_error("unexpected DXF ENDSEC at line " + std::to_string(line) +
                                 (polyline ? " (missing POLYLINE SEQEND)" : ""));
      }
      section.clear();
    } else if (type == "EOF") {
      if (!section.empty() || hasGroup) throw std::runtime_error("unexpected DXF EOF record");
      if (!foundEntities) throw std::runtime_error("DXF has no ENTITIES section");
      LayoutAnnotations(geometry, labels);
      return geometry;
    } else if (section == "ENTITIES") {
      Entity entity{type, {}};
      while (hasGroup && group.code != 0) {
        if (entity.groups.size() == kMaxRecordGroups) throw std::runtime_error("DXF entity group limit exceeded");
        entity.groups.push_back(std::move(group));
        hasGroup = reader.Read(group);
      }
      try {
        if (polyline) {
          if (type == "VERTEX") {
            polyline->Add(entity);
          } else if (type == "SEQEND") {
            polyline->Emit(geometry);
            polyline.reset();
          } else {
            throw std::runtime_error("missing POLYLINE SEQEND");
          }
        } else if (type == "POLYLINE") {
          polyline.emplace(entity);
        } else if (type == "VERTEX") {
          throw std::runtime_error("VERTEX outside POLYLINE");
        } else if (type == "TEXT" && entity.Int(67) != 1) {
          Annotation label;
          Text(label, entity);
          if (!label.strokes.segments.empty()) {
            textSegments += label.strokes.segments.size();
            labels.push_back(std::move(label));
          }
        } else {
          EmitEntity(geometry, entity);
        }
        if (geometry.segments.size() + textSegments > kMaxSegments) {
          throw std::runtime_error("CVM5 segment limit exceeded");
        }
      } catch (const std::runtime_error& error) {
        throw std::runtime_error(type + " at line " + std::to_string(line) + ": " + error.what());
      }
    } else if (section.empty()) {
      throw std::runtime_error("unexpected DXF record at line " + std::to_string(line));
    }
  }
  if (polyline) throw std::runtime_error("missing POLYLINE SEQEND");
  throw std::runtime_error("DXF is missing its EOF record");
}

void LittleEndian(unsigned char* bytes, uint32_t value) {
  for (size_t i = 0; i < sizeof(value); ++i) bytes[i] = static_cast<unsigned char>(value >> (8 * i));
}

void IoError(const char* operation) {
  const int failure = errno;
  throw std::runtime_error(std::string(operation) + ": " +
                           std::error_code(failure, std::generic_category()).message());
}

class TemporaryOutput {
 public:
  explicit TemporaryOutput(const std::string& path) : path_(path + ".XXXXXX") {
    const int fd = mkstemp(path_.data());
    if (fd < 0) IoError("could not create CVM5 output");
    file_ = fdopen(fd, "wb");
    if (!file_) {
      const int failure = errno;
      close(fd);
      std::remove(path_.c_str());
      errno = failure;
      IoError("could not open CVM5 output");
    }
  }

  TemporaryOutput(const TemporaryOutput&) = delete;
  TemporaryOutput& operator=(const TemporaryOutput&) = delete;

  ~TemporaryOutput() {
    if (file_) std::fclose(file_);
    if (!path_.empty()) std::remove(path_.c_str());
  }

  void Write(const unsigned char* bytes, size_t size) {
    if (std::fwrite(bytes, 1, size, file_) != size) IoError("could not write CVM5 output");
  }

  void Commit(const std::string& path) {
    if (std::fclose(std::exchange(file_, nullptr)) != 0) IoError("could not finish CVM5 output");
    if (std::rename(path_.c_str(), path.c_str()) != 0) IoError("could not publish CVM5 output");
    path_.clear();
  }

 private:
  std::string path_;
  std::FILE* file_ = nullptr;
};

void WriteCvm5(const std::string& path, const std::vector<Segment>& segments) {
  static_assert(sizeof(float) == 4 && std::numeric_limits<float>::is_iec559);
  TemporaryOutput output(path);
  unsigned char header[12]{'C', 'V', 'M', '5'};
  LittleEndian(header + 4, static_cast<uint32_t>(segments.size()));
  LittleEndian(header + 8, kLineColor);
  output.Write(header, sizeof(header));

  std::array<unsigned char, 24 * 256> buffer;
  size_t offset = 0;
  for (const Segment& segment : segments) {
    for (const float coordinate : segment) {
      uint32_t bits;
      std::memcpy(&bits, &coordinate, sizeof(bits));
      LittleEndian(buffer.data() + offset, bits);
      offset += sizeof(bits);
    }
    if (offset == buffer.size()) {
      output.Write(buffer.data(), offset);
      offset = 0;
    }
  }
  if (offset != 0) output.Write(buffer.data(), offset);
  output.Commit(path);
}

}  // namespace

bool DxfToCvm5(const std::string& inputPath, const std::string& outputPath, std::string& error) {
  error.clear();
  try {
    if (inputPath.empty() || outputPath.empty() || inputPath == outputPath ||
        inputPath.find('\0') != std::string::npos || outputPath.find('\0') != std::string::npos) {
      throw std::runtime_error("DXF input and CVM5 output must have distinct valid paths");
    }
    std::ifstream input(inputPath, std::ios::binary);
    if (!input) throw std::runtime_error("could not open DXF input");
    const Geometry geometry = Parse(input);
    if (geometry.segments.empty()) throw std::runtime_error("DXF has no supported line geometry");
    WriteCvm5(outputPath, geometry.segments);
    return true;
  } catch (const std::exception& failure) {
    error = failure.what();
    return false;
  }
}

}  // namespace drawing
