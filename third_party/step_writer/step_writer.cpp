// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Azhu9701

#include "step_writer.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <limits>
#include <map>
#include <set>
#include <string>
#include <vector>
#include <openparasolid/brep.h>
#include <openparasolid/evaluate.h>
#include <openparasolid/model.h>
#include <openparasolid/schema.h>
#include <openparasolid/topology.h>
#include <openswx/container.h>

namespace cadviewer {
namespace {
struct P3 { double x, y, z; };
constexpr double kMm = 1000.0;
struct Writer {
  std::vector<std::string> lines;
  int next = 1;
  int Add(const std::string& body) {
    const int id = next++;
    const std::string text = "#" + std::to_string(id) + "=" + body + ";";
    // Wrap only at token boundaries: a comma outside quotes, one bracket level
    // deep. Readers with fixed line buffers then never see a truncated token.
    std::string out;
    std::size_t col = 0;
    bool quoted = false;
    int depth = 0;
    for (char c : text) {
      out += c; ++col;
      if (c == '\'') quoted = !quoted;
      if (quoted) continue;
      if (c == '(') ++depth;
      else if (c == ')') --depth;
      else if (c == ',' && depth > 0 && col > 64) { out += "\n"; col = 0; }
    }
    lines.push_back(out);
    return id;
  }
  static std::string Num(double v) {
    if (!std::isfinite(v)) v = 0;
    char buf[64];
    std::snprintf(buf, sizeof buf, "%.10G", v);
    std::string s(buf);
    if (s.find('.') == std::string::npos && s.find('e') == std::string::npos && s.find('E') == std::string::npos) s += ".";
    if (s == "-0.") s = "0.";
    return s;
  }
  std::map<std::string, int> pointCache;
  int Point(P3 p) {
    char key[96];
    std::snprintf(key, sizeof key, "%ld,%ld,%ld", std::lround(p.x * 1e7), std::lround(p.y * 1e7), std::lround(p.z * 1e7));
    const auto it = pointCache.find(key);
    if (it != pointCache.end()) return it->second;
    const int id = Add("CARTESIAN_POINT('',(" + Num(p.x * kMm) + "," + Num(p.y * kMm) + "," + Num(p.z * kMm) + "))");
    pointCache.emplace(key, id);
    return id;
  }
  int Dir(P3 p) {
    const double n = std::sqrt(p.x * p.x + p.y * p.y + p.z * p.z);
    P3 q{p.x, p.y, p.z};
    if (n > 0) { q.x /= n; q.y /= n; q.z /= n; }
    return Add("DIRECTION('',(" + Num(q.x) + "," + Num(q.y) + "," + Num(q.z) + "))");
  }
  int Placement(P3 origin, P3 axis, P3 ref) {
    const int p = Point(origin), a = Dir(axis), r = Dir(ref);
    return Add("AXIS2_PLACEMENT_3D('',#" + std::to_string(p) + ",#" + std::to_string(a) + ",#" + std::to_string(r) + ")");
  }
};

double Len(const P3& a, const P3& b) {
  const double dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
  return std::sqrt(dx * dx + dy * dy + dz * dz);
}


std::vector<P3> SampleCurve(const openparasolid::Model& model, openparasolid::NodeId curve);
bool VertexPoint(const openparasolid::Model& model, openparasolid::NodeId id, P3& out);

// Last-resort patch for faces whose surface cannot be reconstructed exactly:
// a ruled B-spline surface spanning the two long sides of the outer loop. The
// boundary curves are followed exactly; the interior is linear between them.
int LoftFallbackSurface(Writer& w, const openparasolid::Model& model, const openparasolid::FaceBoundary& face) {
  std::vector<P3> loop;
  const auto& outer = face.loops.front();
  for (const auto& fin : outer.fins) {
    const auto curveNode = fin.fin_curve.value ? fin.fin_curve : fin.edge_curve;
    auto samples = SampleCurve(model, curveNode);
    if (samples.size() < 2) {
      P3 a{};
      P3 b{};
      if (!VertexPoint(model, fin.start_vertex, a) || !VertexPoint(model, fin.end_vertex, b)) continue;
      samples = {a, b};
    }
    if (samples.size() < 2) continue;
    for (const auto& p : samples) {
      if (loop.empty() || Len(loop.back(), p) > 1e-7) loop.push_back(p);
    }
  }
  if (loop.size() < 6) return 0;
  if (Len(loop.front(), loop.back()) < 1e-7) loop.pop_back();
  if (loop.size() < 6) return 0;
  // Split the closed loop at its two farthest-apart points.
  size_t first = 0, second = 0;
  double best = 0.0;
  for (size_t i = 0; i < loop.size(); ++i) {
    for (size_t j = i + 1; j < loop.size(); ++j) {
      const double d = Len(loop[i], loop[j]);
      if (d > best) { best = d; first = i; second = j; }
    }
  }
  if (best < 1e-7) return 0;
  auto resample = [](const std::vector<P3>& chain, int count) {
    std::vector<double> cumulative{0.0};
    for (size_t i = 1; i < chain.size(); ++i) cumulative.push_back(cumulative.back() + Len(chain[i - 1], chain[i]));
    const double total = cumulative.back();
    std::vector<P3> out;
    if (total <= 0) return out;
    size_t cursor = 1;
    for (int i = 0; i < count; ++i) {
      const double want = total * i / (count - 1);
      while (cursor + 1 < cumulative.size() && cumulative[cursor] < want) ++cursor;
      const double span = cumulative[cursor] - cumulative[cursor - 1];
      const double t = span > 0 ? (want - cumulative[cursor - 1]) / span : 0.0;
      const auto& a = chain[cursor - 1];
      const auto& b = chain[cursor];
      out.push_back({a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t});
    }
    return out;
  };
  std::vector<P3> chainA, chainB;
  for (size_t i = first; i <= second; ++i) chainA.push_back(loop[i]);
  for (size_t i = second; i < loop.size(); ++i) chainB.push_back(loop[i]);
  for (size_t i = 0; i <= first; ++i) chainB.push_back(loop[i]);
  if (chainA.size() < 2 || chainB.size() < 2) return 0;
  constexpr int kAlong = 9;
  constexpr int kAcross = 4;
  const auto a = resample(chainA, kAlong);
  const auto b = resample(chainB, kAlong);
  if (a.size() != kAlong || b.size() != kAlong) return 0;
  std::string rows;
  for (int i = 0; i < kAlong; ++i) {
    std::string row;
    for (int j = 0; j < kAcross; ++j) {
      const double t = static_cast<double>(j) / (kAcross - 1);
      const P3 p{a[i].x + (b[i].x - a[i].x) * t, a[i].y + (b[i].y - a[i].y) * t, a[i].z + (b[i].z - a[i].z) * t};
      if (j) row += ",";
      row += "#" + std::to_string(w.Point(p));
    }
    if (i) rows += ",";
    rows += "(" + row + ")";
  }
  std::string multsU = "2", knotsU = Writer::Num(0.0);
  for (int i = 1; i < kAlong - 1; ++i) {
    multsU += ",1";
    knotsU += "," + Writer::Num(static_cast<double>(i) / (kAlong - 1));
  }
  multsU += ",2";
  knotsU += "," + Writer::Num(1.0);
  return w.Add("B_SPLINE_SURFACE_WITH_KNOTS('',1,1,(" + rows +
               "),.UNSPECIFIED.,.F.,.F.,.F.,(" + multsU + "),(2,2),(" + knotsU + "),(0.,1.),.UNSPECIFIED.)");
}

bool VertexPoint(const openparasolid::Model& model, openparasolid::NodeId id, P3& out);
std::vector<P3> ChartPositions(const openparasolid::Model& model, openparasolid::NodeId id, int depth = 0);

std::vector<P3> SampleCurve(const openparasolid::Model& model, openparasolid::NodeId curve) {
  std::vector<P3> out;
  const auto* node = model.FindNode(curve);
  if (!node || !node->geometry) return out;
  const auto& payload = model.geometry()[*node->geometry].payload;
  double a = 0.0, b = 1.0;
  bool ranged = false;
  if (const auto* trim = std::get_if<openparasolid::TrimmedCurveGeometry>(&payload)) { a = trim->parameter_1; b = trim->parameter_2; ranged = true; }
  else if (const auto* sp = std::get_if<openparasolid::SurfaceCurveGeometry>(&payload)) {
    // Parameter-space curve: lift its (u,v) samples through the support surface.
    double p0 = 0.0, p1 = 1.0;
    const auto* param = model.FindNode(sp->parameter_curve);
    if (param && param->geometry) {
      const auto& inner = model.geometry()[*param->geometry].payload;
      if (const auto* trim = std::get_if<openparasolid::TrimmedCurveGeometry>(&inner)) {
        p0 = trim->parameter_1;
        p1 = trim->parameter_2;
      }
    }
    std::vector<P3> lifted;
    for (int i = 0; i <= 16; ++i) {
      const double t = p0 + (p1 - p0) * i / 16.0;
      auto uv = openparasolid::EvaluateCurve(model, sp->parameter_curve, t);
      if (!uv.ok()) { lifted.clear(); break; }
      const auto point = openparasolid::EvaluateSurface(model, sp->surface, uv.value().position.x, uv.value().position.y);
      if (!point.ok()) { lifted.clear(); break; }
      lifted.push_back({point.value().position.x, point.value().position.y, point.value().position.z});
    }
    return lifted;
  }
  else if (const auto* circ = std::get_if<openparasolid::CircleGeometry>(&payload)) { (void)circ; a = 0.0; b = 2.0 * 3.14159265358979323846; ranged = true; }
  else if (const auto* nurbs = std::get_if<openparasolid::NurbsCurveGeometry>(&payload)) {
    if (nurbs->axis.knots.size() >= 2) {
      a = nurbs->axis.knots.front();
      b = nurbs->axis.knots.back();
      ranged = a != b;
    }
  }
  // Intersection curves carry stored chart points; ChartPositions below handles
  // them without guessing parameters.
  if (!ranged) return ChartPositions(model, curve, 0);
  int steps = 16;
  for (int attempt = 0; attempt < 3; ++attempt) {
    std::vector<P3> pts;
    bool ok = true;
    for (int i = 0; i <= steps; ++i) {
      const double t = a + (b - a) * i / steps;
      auto value = openparasolid::EvaluateCurve(model, curve, t);
      if (!value.ok()) {
        openparasolid::IntersectionEvaluationOptions solver;
        solver.chart_tolerance = 1e-5;
        solver.solve_tolerance = 1e-5;
        solver.chart_parameter_tolerance = 1e-8;
        solver.minimum_normal_sine = 1e-4;
        solver.minimum_chord_projection = 1e-4;
        value = openparasolid::EvaluateCurve(model, curve, t, solver);
      }
      if (!value.ok()) { ok = false; break; }
      pts.push_back({value.value().position.x, value.value().position.y, value.value().position.z});
    }
    if (!ok) return out;
    double length = 0.0;
    for (size_t i = 1; i < pts.size(); ++i) length += Len(pts[i - 1], pts[i]);
    const char* stepEnv = std::getenv("WRITER_STEP");
    const double maxStep = stepEnv ? std::atof(stepEnv) / 1000.0 : 0.0005;  // metres
    const int need = static_cast<int>(std::ceil(length / maxStep));
    if (need <= steps || steps >= 256) return pts;
    steps = std::min(256, std::max(need, steps * 2));
  }
  return out;
}

double SegmentDist(const P3& p, const P3& a, const P3& b) {
  const double vx = b.x - a.x, vy = b.y - a.y, vz = b.z - a.z;
  const double wx = p.x - a.x, wy = p.y - a.y, wz = p.z - a.z;
  const double vv = vx * vx + vy * vy + vz * vz;
  double t = vv > 0 ? (wx * vx + wy * vy + wz * vz) / vv : 0.0;
  t = t < 0 ? 0 : (t > 1 ? 1 : t);
  const double dx = wx - vx * t, dy = wy - vy * t, dz = wz - vz * t;
  return std::sqrt(dx * dx + dy * dy + dz * dz);
}

void Simplify(std::vector<P3>& pts, double tolerance) {
  if (pts.size() < 3) return;
  std::vector<char> keep(pts.size(), 0);
  keep.front() = keep.back() = 1;
  std::vector<std::pair<size_t, size_t>> stack{{0, pts.size() - 1}};
  while (!stack.empty()) {
    const auto span = stack.back(); stack.pop_back();
    double worst = 0.0; size_t at = 0;
    for (size_t i = span.first + 1; i < span.second; ++i) {
      const double d = SegmentDist(pts[i], pts[span.first], pts[span.second]);
      if (d > worst) { worst = d; at = i; }
    }
    if (worst > tolerance && at > span.first) {
      keep[at] = 1;
      stack.push_back({span.first, at});
      stack.push_back({at, span.second});
    }
  }
  std::vector<P3> out;
  for (size_t i = 0; i < pts.size(); ++i) if (keep[i]) out.push_back(pts[i]);
  pts.swap(out);
}

int PolylineCurve(Writer& w, const std::vector<P3>& pts) {
  const int n = static_cast<int>(pts.size());
  if (n < 2) return 0;
  std::string list;
  for (int i = 0; i < n; ++i) { if (i) list += ","; list += "#" + std::to_string(w.Point(pts[i])); }
  std::string mults, knots;
  mults = "2";
  for (int i = 1; i < n - 1; ++i) mults += ",1";
  mults += ",2";
  knots = Writer::Num(0.0);
  for (int i = 1; i < n - 1; ++i) knots += "," + Writer::Num(static_cast<double>(i) / (n - 1));
  if (n > 1) knots += "," + Writer::Num(1.0);
  const bool closed = Len(pts.front(), pts.back()) < 1e-9;
  return w.Add("B_SPLINE_CURVE_WITH_KNOTS('',1,(" + list + "),.UNSPECIFIED.," + (closed ? ".T." : ".F.") + ",.F.,(" + mults + "),(" + knots + "),.UNSPECIFIED.)");
}

// ---- blend surfaces, revolved/swept/offset surfaces, nearest-point support ----

constexpr int kBlendAround = 8;

P3 Perp(P3 axis) {
  const double n = std::sqrt(axis.x * axis.x + axis.y * axis.y + axis.z * axis.z);
  if (n > 0) { axis.x /= n; axis.y /= n; axis.z /= n; }
  const P3 base = (std::fabs(axis.z) < 0.9) ? P3{0, 0, 1} : P3{1, 0, 0};
  return {axis.y * base.z - axis.z * base.y, axis.z * base.x - axis.x * base.z, axis.x * base.y - axis.y * base.x};
}

std::vector<P3> ChartPositions(const openparasolid::Model& model, openparasolid::NodeId id, int depth) {
  std::vector<P3> out;
  if (depth > 4) return out;
  const auto* node = model.FindNode(id);
  if (!node || !node->geometry) return out;
  const auto& payload = model.geometry()[*node->geometry].payload;
  if (const auto* trim = std::get_if<openparasolid::TrimmedCurveGeometry>(&payload)) {
    return ChartPositions(model, trim->basis_curve, depth + 1);
  }
  if (const auto* curve = std::get_if<openparasolid::IntersectionCurveGeometry>(&payload)) {
    for (const auto& p : curve->chart.positions) out.push_back({p.x, p.y, p.z});
  }
  return out;
}

bool BlendRings(const openparasolid::Model& model, openparasolid::NodeId id,
                std::vector<std::array<P3, kBlendAround>>& rings, int depth);

bool DistanceToSurface(const openparasolid::Model& model, openparasolid::NodeId id, P3 p, double& distance,
                       int depth = 0) {
  const auto* node = model.FindNode(id);
  if (!node) return false;
  if (node->node_type == 56) {
    std::vector<std::array<P3, kBlendAround>> rings;
    if (!BlendRings(model, id, rings, depth + 1)) return false;
    double best = std::numeric_limits<double>::infinity();
    for (const auto& ring : rings) {
      for (const auto& q : ring) {
        const double d = std::sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) + (p.z - q.z) * (p.z - q.z));
        if (d < best) best = d;
      }
    }
    if (!std::isfinite(best)) return false;
    distance = best;
    return true;
  }
  if (!node->geometry) return false;
  const auto& payload = model.geometry()[*node->geometry].payload;
  if (const auto* plane = std::get_if<openparasolid::PlaneGeometry>(&payload)) {
    P3 n = {plane->normal.x, plane->normal.y, plane->normal.z};
    const double len = std::sqrt(n.x * n.x + n.y * n.y + n.z * n.z);
    if (!(len > 0)) return false;
    n.x /= len; n.y /= len; n.z /= len;
    distance = std::fabs((p.x - plane->origin.x) * n.x + (p.y - plane->origin.y) * n.y + (p.z - plane->origin.z) * n.z);
    return true;
  }
  if (const auto* cyl = std::get_if<openparasolid::CylinderGeometry>(&payload)) {
    P3 a = {cyl->axis.x, cyl->axis.y, cyl->axis.z};
    const double len = std::sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    if (!(len > 0)) return false;
    a.x /= len; a.y /= len; a.z /= len;
    const double dx = p.x - cyl->origin.x, dy = p.y - cyl->origin.y, dz = p.z - cyl->origin.z;
    const double along = dx * a.x + dy * a.y + dz * a.z;
    const double rx = dx - along * a.x, ry = dy - along * a.y, rz = dz - along * a.z;
    distance = std::fabs(std::sqrt(rx * rx + ry * ry + rz * rz) - cyl->radius);
    return true;
  }
  if (const auto* sph = std::get_if<openparasolid::SphereGeometry>(&payload)) {
    const double dx = p.x - sph->center.x, dy = p.y - sph->center.y, dz = p.z - sph->center.z;
    distance = std::fabs(std::sqrt(dx * dx + dy * dy + dz * dz) - sph->radius);
    return true;
  }
  if (const auto* tor = std::get_if<openparasolid::TorusGeometry>(&payload)) {
    P3 a = {tor->axis.x, tor->axis.y, tor->axis.z};
    const double len = std::sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    if (!(len > 0)) return false;
    a.x /= len; a.y /= len; a.z /= len;
    const double dx = p.x - tor->center.x, dy = p.y - tor->center.y, dz = p.z - tor->center.z;
    const double along = dx * a.x + dy * a.y + dz * a.z;
    const double rx = dx - along * a.x, ry = dy - along * a.y, rz = dz - along * a.z;
    const double radial = std::sqrt(rx * rx + ry * ry + rz * rz);
    const double dr = radial - tor->major_radius;
    distance = std::fabs(std::sqrt(dr * dr + along * along) - tor->minor_radius);
    return true;
  }
  if (const auto* cone = std::get_if<openparasolid::ConeGeometry>(&payload)) {
    P3 a = {cone->axis.x, cone->axis.y, cone->axis.z};
    const double len = std::sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    if (!(len > 0)) return false;
    a.x /= len; a.y /= len; a.z /= len;
    const double dx = p.x - cone->origin.x, dy = p.y - cone->origin.y, dz = p.z - cone->origin.z;
    const double along = dx * a.x + dy * a.y + dz * a.z;
    const double rx = dx - along * a.x, ry = dy - along * a.y, rz = dz - along * a.z;
    const double radial = std::sqrt(rx * rx + ry * ry + rz * rz);
    const double slope = cone->sin_half_angle / (cone->cos_half_angle != 0 ? cone->cos_half_angle : 1.0);
    distance = std::fabs((radial - cone->radius - along * slope) / std::sqrt(1.0 + slope * slope));
    return true;
  }
  double u0 = 0.0, u1 = 1.0, v0 = 0.0, v1 = 1.0;
  if (const auto* nurbs = std::get_if<openparasolid::NurbsSurfaceGeometry>(&payload)) {
    if (!nurbs->u.knots.empty()) { u0 = nurbs->u.knots.front(); u1 = nurbs->u.knots.back(); }
    if (!nurbs->v.knots.empty()) { v0 = nurbs->v.knots.front(); v1 = nurbs->v.knots.back(); }
  }
  double best = std::numeric_limits<double>::infinity();
  double bu = u0, bv = v0;
  constexpr int kGrid = 20;
  for (int i = 0; i <= kGrid; ++i) {
    for (int j = 0; j <= kGrid; ++j) {
      const double u = u0 + (u1 - u0) * i / kGrid;
      const double v = v0 + (v1 - v0) * j / kGrid;
      const auto sample = openparasolid::EvaluateSurface(model, id, u, v);
      if (!sample.ok()) continue;
      const auto& q = sample.value().position;
      const double d = std::sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) + (p.z - q.z) * (p.z - q.z));
      if (d < best) { best = d; bu = u; bv = v; }
    }
  }
  if (!std::isfinite(best)) return false;
  double stepU = (u1 - u0) / kGrid;
  double stepV = (v1 - v0) / kGrid;
  for (int iter = 0; iter < 32; ++iter) {
    bool improved = false;
    for (const auto& delta : {std::array<double, 2>{stepU, 0}, std::array<double, 2>{-stepU, 0},
                              std::array<double, 2>{0, stepV}, std::array<double, 2>{0, -stepV}}) {
      const double u = bu + delta[0];
      const double v = bv + delta[1];
      if (u < u0 || u > u1 || v < v0 || v > v1) continue;
      const auto sample = openparasolid::EvaluateSurface(model, id, u, v);
      if (!sample.ok()) continue;
      const auto& q = sample.value().position;
      const double d = std::sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) + (p.z - q.z) * (p.z - q.z));
      if (d < best - 1e-12) { best = d; bu = u; bv = v; improved = true; }
    }
    if (!improved) { stepU *= 0.5; stepV *= 0.5; }
  }
  distance = best;
  return true;
}

bool BlendRings(const openparasolid::Model& model, openparasolid::NodeId id,
                std::vector<std::array<P3, kBlendAround>>& rings, int depth) {
  if (depth > 3) return false;
  openparasolid::NodeId support1{};
  openparasolid::NodeId support2{};
  openparasolid::NodeId spine{};
  const auto* node = model.FindNode(id);
  if (!node) return false;
  for (const auto& ref : node->references) {
    if (ref.field == "surface") {
      if (support1.value == 0) support1 = ref.target;
      else if (support2.value == 0) support2 = ref.target;
    } else if (ref.field == "spine") {
      spine = ref.target;
    }
  }
  const bool debug = std::getenv("WRITER_DEBUG") != nullptr;
  if (support1.value == 0 || support2.value == 0 || spine.value == 0) {
    if (debug) std::fprintf(stderr, "blend %u refs s1=%u s2=%u spine=%u\n", id.value, support1.value, support2.value, spine.value);
    return false;
  }
  std::vector<P3> centres = ChartPositions(model, spine);
  if (centres.size() < 2) {
    const auto* spineNode = model.FindNode(spine);
    if (!spineNode || !spineNode->geometry) return false;
    const auto& payload = model.geometry()[*spineNode->geometry].payload;
    double t0 = 0.0, t1 = 1.0;
    if (const auto* trim = std::get_if<openparasolid::TrimmedCurveGeometry>(&payload)) {
      t0 = trim->parameter_1;
      t1 = trim->parameter_2;
    }
    openparasolid::IntersectionEvaluationOptions solver;
    solver.chart_tolerance = 1e-5;
    solver.solve_tolerance = 1e-5;
    solver.chart_parameter_tolerance = 1e-8;
    solver.minimum_normal_sine = 1e-4;
    solver.minimum_chord_projection = 1e-4;
    for (int i = 0; i <= 32; ++i) {
      const double t = t0 + (t1 - t0) * i / 32.0;
      auto value = openparasolid::EvaluateCurve(model, spine, t, solver);
      if (!value.ok()) { centres.clear(); break; }
      centres.push_back({value.value().position.x, value.value().position.y, value.value().position.z});
    }
  }
  if (centres.size() < 2) {
    if (debug) std::fprintf(stderr, "blend %u no spine points\n", id.value);
    return false;
  }
  const int count = std::min<int>(48, static_cast<int>(centres.size()));
  for (int i = 0; i < count; ++i) {
    const size_t at = static_cast<size_t>(std::llround(static_cast<double>(i) * (centres.size() - 1) / (count - 1)));
    double radius = 0.0;
    for (const auto support : {support1, support2}) {
      double gap = 0.0;
      if (!DistanceToSurface(model, support, centres[at], gap, depth + 1)) {
        if (debug) {
          const auto* supportNode = model.FindNode(support);
          std::fprintf(stderr, "blend %u support %u type %d depth %d\n", id.value, support.value,
                       supportNode ? static_cast<int>(supportNode->node_type) : -1, depth);
        }
        return false;
      }
      radius += 0.5 * gap;
    }
    if (!(radius > 0) || !std::isfinite(radius)) {
      if (std::getenv("WRITER_DEBUG")) std::fprintf(stderr, "blend %u radius invalid r=%g\n", id.value, radius);
      return false;
    }
    const size_t prev = at == 0 ? 0 : at - 1;
    const size_t next = at + 1 < centres.size() ? at + 1 : centres.size() - 1;
    P3 tangent{centres[next].x - centres[prev].x, centres[next].y - centres[prev].y, centres[next].z - centres[prev].z};
    if (Len(centres[next], centres[prev]) < 1e-9) {
      tangent = {centres.back().x - centres.front().x, centres.back().y - centres.front().y,
                 centres.back().z - centres.front().z};
    }
    const P3 a = Perp(tangent);
    const P3 b{tangent.y * a.z - tangent.z * a.y, tangent.z * a.x - tangent.x * a.z, tangent.x * a.y - tangent.y * a.x};
    std::array<P3, kBlendAround> ring{};
    for (int k = 0; k < kBlendAround; ++k) {
      const double angle = 2.0 * 3.14159265358979323846 * k / kBlendAround;
      ring[k] = {centres[at].x + radius * (std::cos(angle) * a.x + std::sin(angle) * b.x),
                 centres[at].y + radius * (std::cos(angle) * a.y + std::sin(angle) * b.y),
                 centres[at].z + radius * (std::cos(angle) * a.z + std::sin(angle) * b.z)};
    }
    rings.push_back(ring);
  }
  return rings.size() >= 2;
}

int BlendSurface(Writer& w, const openparasolid::Model& model, openparasolid::NodeId id) {
  std::vector<std::array<P3, kBlendAround>> rings;
  if (!BlendRings(model, id, rings, 0)) return 0;
  const double weights[kBlendAround] = {1.0, 0.70710678118654752, 1.0, 0.70710678118654752,
                                        1.0, 0.70710678118654752, 1.0, 0.70710678118654752};
  std::string rows, weightRows;
  for (size_t i = 0; i < rings.size(); ++i) {
    std::string row, rowWeights;
    for (int k = 0; k < kBlendAround; ++k) {
      if (k) { row += ","; rowWeights += ","; }
      row += "#" + std::to_string(w.Point(rings[i][k]));
      rowWeights += Writer::Num(weights[k]);
    }
    if (i) { rows += ","; weightRows += ","; }
    rows += "(" + row + ")";
    weightRows += "(" + rowWeights + ")";
  }
  std::string multsV;
  for (int k = 0; k < kBlendAround; ++k) {
    if (k) multsV += ",";
    multsV += (k % 2 == 0) ? "2" : "1";
  }
  return w.Add("(BOUNDED_SURFACE()B_SPLINE_SURFACE(1,2,(" + rows +
               "),.UNSPECIFIED.,.F.,.T.,.F.)B_SPLINE_SURFACE_WITH_KNOTS((2,2),(" + multsV +
               "),(0.,1.),(0.,1.,2.,3.,4.),.UNSPECIFIED.)GEOMETRIC_REPRESENTATION_ITEM()"
               "RATIONAL_B_SPLINE_SURFACE((" + weightRows + "))REPRESENTATION_ITEM('')SURFACE())");
}

int WriteSurface(Writer& w, const openparasolid::Model& model, openparasolid::NodeId id) {
  const auto* node = model.FindNode(id);
  if (!node) return 0;
  // XT type 56 carries no typed payload: it is the two-support blend surface.
  if (node->node_type == 56) return BlendSurface(w, model, id);
  if (!node->geometry) return 0;
  const auto& object = model.geometry()[*node->geometry];
  if (const auto* plane = std::get_if<openparasolid::PlaneGeometry>(&object.payload)) {
    const int ap = w.Placement({plane->origin.x, plane->origin.y, plane->origin.z}, {plane->normal.x, plane->normal.y, plane->normal.z}, {plane->x_axis.x, plane->x_axis.y, plane->x_axis.z});
    return w.Add("PLANE('',#" + std::to_string(ap) + ")");
  }
  if (const auto* cyl = std::get_if<openparasolid::CylinderGeometry>(&object.payload)) {
    const int ap = w.Placement({cyl->origin.x, cyl->origin.y, cyl->origin.z}, {cyl->axis.x, cyl->axis.y, cyl->axis.z}, {cyl->x_axis.x, cyl->x_axis.y, cyl->x_axis.z});
    return w.Add("CYLINDRICAL_SURFACE('',#" + std::to_string(ap) + "," + Writer::Num(cyl->radius * kMm) + ")");
  }
  if (const auto* cone = std::get_if<openparasolid::ConeGeometry>(&object.payload)) {
    const int ap = w.Placement({cone->origin.x, cone->origin.y, cone->origin.z}, {cone->axis.x, cone->axis.y, cone->axis.z}, {cone->x_axis.x, cone->x_axis.y, cone->x_axis.z});
    const double angle = std::atan2(cone->sin_half_angle, cone->cos_half_angle);
    return w.Add("CONICAL_SURFACE('',#" + std::to_string(ap) + "," + Writer::Num(cone->radius * kMm) + "," + Writer::Num(angle) + ")");
  }
  if (const auto* sph = std::get_if<openparasolid::SphereGeometry>(&object.payload)) {
    const int ap = w.Placement({sph->center.x, sph->center.y, sph->center.z}, {sph->axis.x, sph->axis.y, sph->axis.z}, {sph->x_axis.x, sph->x_axis.y, sph->x_axis.z});
    return w.Add("SPHERICAL_SURFACE('',#" + std::to_string(ap) + "," + Writer::Num(sph->radius * kMm) + ")");
  }
  if (const auto* tor = std::get_if<openparasolid::TorusGeometry>(&object.payload)) {
    const int ap = w.Placement({tor->center.x, tor->center.y, tor->center.z}, {tor->axis.x, tor->axis.y, tor->axis.z}, {tor->x_axis.x, tor->x_axis.y, tor->x_axis.z});
    return w.Add("TOROIDAL_SURFACE('',#" + std::to_string(ap) + "," + Writer::Num(tor->major_radius * kMm) + "," + Writer::Num(tor->minor_radius * kMm) + ")");
  }
  if (const auto* spun = std::get_if<openparasolid::SpunSurfaceGeometry>(&object.payload)) {
    auto profile = SampleCurve(model, spun->profile);
    if (profile.size() < 2) return 0;
    std::string list;
    for (size_t i = 0; i < profile.size(); ++i) {
      if (i) list += ",";
      list += "#" + std::to_string(w.Point(profile[i]));
    }
    // Multiplicities and knots must be comma separated numbers; a repeated
    // digit string here produced an invalid spline that readers misread.
    const int section = PolylineCurve(w, profile);
    if (section == 0) return 0;
    (void)list;
    const P3 axis = {spun->axis.x, spun->axis.y, spun->axis.z};
    const int ap = w.Placement({spun->base.x, spun->base.y, spun->base.z}, axis, Perp(axis));
    return w.Add("SURFACE_OF_REVOLUTION('',#" + std::to_string(section) + ",#" + std::to_string(ap) + ")");
  }
  if (const auto* swept = std::get_if<openparasolid::SweptSurfaceGeometry>(&object.payload)) {
    auto sectionPoints = SampleCurve(model, swept->section);
    if (sectionPoints.size() < 2) return 0;
    std::string list;
    for (size_t i = 0; i < sectionPoints.size(); ++i) {
      if (i) list += ",";
      list += "#" + std::to_string(w.Point(sectionPoints[i]));
    }
    const int section = PolylineCurve(w, sectionPoints);
    if (section == 0) return 0;
    (void)list;
    const int dir = w.Dir({swept->sweep.x, swept->sweep.y, swept->sweep.z});
    return w.Add("SURFACE_OF_LINEAR_EXTRUSION('',#" + std::to_string(section) + ",#" + std::to_string(dir) + ")");
  }
  if (const auto* offset = std::get_if<openparasolid::OffsetSurfaceGeometry>(&object.payload)) {
    const int basis = WriteSurface(w, model, offset->surface);
    if (basis == 0) return 0;
    return w.Add("OFFSET_SURFACE('',#" + std::to_string(basis) + "," + Writer::Num(offset->distance * kMm) + ")");
  }  if (const auto* nurbs = std::get_if<openparasolid::NurbsSurfaceGeometry>(&object.payload)) {
    const auto& u = nurbs->u; const auto& v = nurbs->v;
    const int dim = nurbs->controls.dimension;
    const int nu = static_cast<int>(u.control_count), nv = static_cast<int>(v.control_count);
    if (nu < 2 || nv < 2 || dim < 3) return 0;
    const bool rational = nurbs->controls.rational || dim >= 4;
    std::string rows, wrows;
    for (int i = 0; i < nu; ++i) {
      std::string row, wrow;
      for (int j = 0; j < nv; ++j) {
        const size_t base = static_cast<size_t>((i * nv + j) * dim);
        if (base + 2 >= nurbs->controls.values.size()) return 0;
        double x = nurbs->controls.values[base], y = nurbs->controls.values[base + 1], z = nurbs->controls.values[base + 2], wgt = 1.0;
        if (rational && base + 3 < nurbs->controls.values.size()) {
          wgt = nurbs->controls.values[base + 3];
          if (std::fabs(wgt) < 1e-12) wgt = 1.0;
          x /= wgt; y /= wgt; z /= wgt;
        }
        if (j) { row += ","; wrow += ","; }
        row += "#" + std::to_string(w.Point({x, y, z}));
        wrow += Writer::Num(wgt);
      }
      if (i) { rows += ","; wrows += ","; }
      rows += "(" + row + ")";
      wrows += "(" + wrow + ")";
    }
    auto mults = [](const openparasolid::SplineAxis& axis) {
      std::string s;
      for (size_t i = 0; i < axis.multiplicities.size(); ++i) { if (i) s += ","; s += std::to_string(axis.multiplicities[i]); }
      return s;
    };
    auto knots = [](const openparasolid::SplineAxis& axis) {
      std::string s;
      for (size_t i = 0; i < axis.knots.size(); ++i) { if (i) s += ","; s += Writer::Num(axis.knots[i]); }
      return s;
    };
    if (rational) {
      return w.Add("(BOUNDED_SURFACE()B_SPLINE_SURFACE(" + std::to_string(u.degree) + "," + std::to_string(v.degree) + ",(" + rows + "),.UNSPECIFIED.,.F.,.F.,.F.)B_SPLINE_SURFACE_WITH_KNOTS((" + mults(u) + "),(" + mults(v) + "),(" + knots(u) + "),(" + knots(v) + "),.UNSPECIFIED.)GEOMETRIC_REPRESENTATION_ITEM()RATIONAL_B_SPLINE_SURFACE((" + wrows + "))REPRESENTATION_ITEM('')SURFACE())");
    }
    return w.Add("B_SPLINE_SURFACE_WITH_KNOTS(''," + std::to_string(u.degree) + "," + std::to_string(v.degree) + ",(" + rows + "),.UNSPECIFIED.,.F.,.F.,.F.,(" + mults(u) + "),(" + mults(v) + "),(" + knots(u) + "),(" + knots(v) + "),.UNSPECIFIED.)");
  }
  return 0;
}

bool VertexPoint(const openparasolid::Model& model, openparasolid::NodeId id, P3& out) {
  const auto* node = model.FindNode(id);
  if (!node) return false;
  auto grab = [&](const openparasolid::ModelNode* item) {
    if (!item || !item->geometry) return false;
    const auto& payload = model.geometry()[*item->geometry].payload;
    if (const auto* p = std::get_if<openparasolid::PointGeometry>(&payload)) { out = {p->position.x, p->position.y, p->position.z}; return true; }
    return false;
  };
  if (grab(node)) return true;
  for (const auto& ref : node->references) if (grab(model.FindNode(ref.target))) return true;
  return false;
}
}  // namespace

// ── Display mesh export ─────────────────────────────────────────────────────
// The STEP export above is exact but heavy: parsing it on a phone takes
// minutes. This produces a compact triangle soup the viewer can draw without
// touching STEP text at all.
struct V2 {
  double x = 0.0;
  double y = 0.0;
};

double Cross2(const V2& a, const V2& b, const V2& c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

bool PointInPolygon(const V2& p, const std::vector<V2>& poly) {
  bool inside = false;
  for (std::size_t i = 0, j = poly.size() - 1; i < poly.size(); j = i++) {
    const bool straddles = (poly[i].y > p.y) != (poly[j].y > p.y);
    if (!straddles) continue;
    const double x = (poly[j].x - poly[i].x) * (p.y - poly[i].y) / (poly[j].y - poly[i].y) + poly[i].x;
    if (p.x < x) inside = !inside;
  }
  return inside;
}

bool SegmentsCross(const V2& a, const V2& b, const V2& c, const V2& d) {
  auto orient = [](const V2& p, const V2& q, const V2& r) {
    const double value = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    if (value > 1e-12) return 1;
    if (value < -1e-12) return -1;
    return 0;
  };
  const int o1 = orient(a, b, c);
  const int o2 = orient(a, b, d);
  const int o3 = orient(c, d, a);
  const int o4 = orient(c, d, b);
  return o1 != o2 && o3 != o4 && o1 != 0 && o2 != 0 && o3 != 0 && o4 != 0;
}

// A bridge edge must not cross any boundary segment of the face.
bool BridgeVisible(const V2& from, const V2& to, const std::vector<V2>& polygon,
                   const std::vector<std::vector<V2>>& extraLoops) {
  for (std::size_t i = 0; i < polygon.size(); ++i) {
    const V2& a = polygon[i];
    const V2& b = polygon[(i + 1) % polygon.size()];
    if ((a.x == to.x && a.y == to.y) || (b.x == to.x && b.y == to.y)) continue;
    if (SegmentsCross(from, to, a, b)) return false;
  }
  for (const auto& loop : extraLoops) {
    for (std::size_t i = 0; i < loop.size(); ++i) {
      const V2& a = loop[i];
      const V2& b = loop[(i + 1) % loop.size()];
      if ((a.x == to.x && a.y == to.y) || (b.x == to.x && b.y == to.y)) continue;
      if (SegmentsCross(from, to, a, b)) return false;
    }
  }
  return true;
}
struct TriSoup {
  std::vector<float> coords;  // x,y,z per vertex, millimetres
  int rejected = 0;
  bool Add(const P3& a, const P3& b, const P3& c) {
    return AddUnchecked(a, b, c);
  }
  bool AddUnchecked(const P3& a, const P3& b, const P3& c) {
    coords.push_back(static_cast<float>(a.x * kMm));
    coords.push_back(static_cast<float>(a.y * kMm));
    coords.push_back(static_cast<float>(a.z * kMm));
    coords.push_back(static_cast<float>(b.x * kMm));
    coords.push_back(static_cast<float>(b.y * kMm));
    coords.push_back(static_cast<float>(b.z * kMm));
    coords.push_back(static_cast<float>(c.x * kMm));
    coords.push_back(static_cast<float>(c.y * kMm));
    coords.push_back(static_cast<float>(c.z * kMm));
    return true;
  }
};

std::vector<P3> LoopPoints(const openparasolid::Model& model, const openparasolid::LoopBoundary& loop) {
  // Fins must be oriented along the loop direction and chained by their
  // endpoints; raw fin order and direction do not necessarily match, and a
  // reversed fin makes the loop zig-zag across the face (broken surfaces).
  std::vector<std::vector<P3>> chains;
  for (const auto& fin : loop.fins) {
    const auto curveNode = fin.fin_curve.value ? fin.fin_curve : fin.edge_curve;
    auto samples = SampleCurve(model, curveNode);
    if (samples.size() < 2) {
      P3 a{};
      P3 b{};
      if (!VertexPoint(model, fin.start_vertex, a) || !VertexPoint(model, fin.end_vertex, b)) continue;
      samples = {a, b};
    }
    P3 start{}, end{};
    bool haveEnds = VertexPoint(model, fin.start_vertex, start) && VertexPoint(model, fin.end_vertex, end);
    if (haveEnds && Len(samples.front(), end) < Len(samples.front(), start)) {
      std::reverse(samples.begin(), samples.end());
    }
    chains.push_back(std::move(samples));
  }
  std::vector<P3> points;
  while (!chains.empty()) {
    if (points.empty()) {
      points = std::move(chains.front());
      chains.erase(chains.begin());
      continue;
    }
    const P3 tail = points.back();
    std::size_t best = 0;
    double bestDistance = 1e300;
    for (std::size_t i = 0; i < chains.size(); ++i) {
      const double d = Len(chains[i].front(), tail);
      if (d < bestDistance) { bestDistance = d; best = i; }
    }
    auto chain = std::move(chains[best]);
    chains.erase(chains.begin() + static_cast<long>(best));
    for (const auto& p : chain) {
      if (points.empty() || Len(points.back(), p) > 1e-7) points.push_back(p);
    }
  }
  if (points.size() >= 2 && Len(points.front(), points.back()) < 1e-7) points.pop_back();
  // Near-collinear runs carry no shape information but dominate triangulation
  // cost, so prune them within a small tolerance first.
  for (int pass = 0; pass < 4 && points.size() > 8; ++pass) {
    std::vector<P3> pruned;
    pruned.reserve(points.size());
    const std::size_t count = points.size();
    for (std::size_t i = 0; i < count; ++i) {
      const P3& prev = points[(i + count - 1) % count];
      const P3& cur = points[i];
      const P3& next = points[(i + 1) % count];
      const double ax = next.x - prev.x, ay = next.y - prev.y, az = next.z - prev.z;
      const double lengthSq = ax * ax + ay * ay + az * az;
      if (lengthSq < 1e-18) { pruned.push_back(cur); continue; }
      const double t = ((cur.x - prev.x) * ax + (cur.y - prev.y) * ay + (cur.z - prev.z) * az) / lengthSq;
      const double clamped = std::clamp(t, 0.0, 1.0);
      const double dx = cur.x - (prev.x + clamped * ax);
      const double dy = cur.y - (prev.y + clamped * ay);
      const double dz = cur.z - (prev.z + clamped * az);
      const double distance = std::sqrt(dx * dx + dy * dy + dz * dz);
      if (distance < 2e-5) continue;
      pruned.push_back(cur);
    }
    if (pruned.size() == points.size() || pruned.size() < 4) break;
    points = std::move(pruned);
  }
  return points;
}

// Closed-form surface parameters for the two most common surface types; the
// numeric inversion is a least-squares search and dominates conversion time.
bool AnalyticUv(const openparasolid::Model& model, openparasolid::NodeId surface, const P3& p, V2& uv) {
  const auto* node = model.FindNode(surface);
  if (node == nullptr || !node->geometry.has_value()) return false;
  const auto& payload = model.geometry()[*node->geometry].payload;
  if (const auto* plane = std::get_if<openparasolid::PlaneGeometry>(&payload)) {
    const double dx = p.x - plane->origin.x;
    const double dy = p.y - plane->origin.y;
    const double dz = p.z - plane->origin.z;
    const double u = dx * plane->x_axis.x + dy * plane->x_axis.y + dz * plane->x_axis.z;
    // y axis = normal x x_axis
    const double yx = plane->normal.y * plane->x_axis.z - plane->normal.z * plane->x_axis.y;
    const double yy = plane->normal.z * plane->x_axis.x - plane->normal.x * plane->x_axis.z;
    const double yz = plane->normal.x * plane->x_axis.y - plane->normal.y * plane->x_axis.x;
    const double v = dx * yx + dy * yy + dz * yz;
    uv = {u, v};
    return true;
  }
  if (const auto* cyl = std::get_if<openparasolid::CylinderGeometry>(&payload)) {
    const double dx = p.x - cyl->origin.x;
    const double dy = p.y - cyl->origin.y;
    const double dz = p.z - cyl->origin.z;
    const double v = dx * cyl->axis.x + dy * cyl->axis.y + dz * cyl->axis.z;
    const double rx = dx - v * cyl->axis.x;
    const double ry = dy - v * cyl->axis.y;
    const double rz = dz - v * cyl->axis.z;
    const double ax = cyl->x_axis.x, ay = cyl->x_axis.y, az = cyl->x_axis.z;
    const double yx = cyl->axis.y * az - cyl->axis.z * ay;
    const double yy = cyl->axis.z * ax - cyl->axis.x * az;
    const double yz = cyl->axis.x * ay - cyl->axis.y * ax;
    const double along = rx * ax + ry * ay + rz * az;
    const double around = rx * yx + ry * yy + rz * yz;
    uv = {std::atan2(around, along), v};
    return true;
  }
  if (const auto* cone = std::get_if<openparasolid::ConeGeometry>(&payload)) {
    const double dx = p.x - cone->origin.x;
    const double dy = p.y - cone->origin.y;
    const double dz = p.z - cone->origin.z;
    const double v = dx * cone->axis.x + dy * cone->axis.y + dz * cone->axis.z;
    const double rx = dx - v * cone->axis.x;
    const double ry = dy - v * cone->axis.y;
    const double rz = dz - v * cone->axis.z;
    const double ax = cone->x_axis.x, ay = cone->x_axis.y, az = cone->x_axis.z;
    const double yx = cone->axis.y * az - cone->axis.z * ay;
    const double yy = cone->axis.z * ax - cone->axis.x * az;
    const double yz = cone->axis.x * ay - cone->axis.y * ax;
    uv = {std::atan2(rx * yx + ry * yy + rz * yz, rx * ax + ry * ay + rz * az), v};
    return true;
  }
  if (const auto* sphere = std::get_if<openparasolid::SphereGeometry>(&payload)) {
    if (sphere->radius <= 0.0) return false;
    const double dx = p.x - sphere->center.x;
    const double dy = p.y - sphere->center.y;
    const double dz = p.z - sphere->center.z;
    const double along = dx * sphere->axis.x + dy * sphere->axis.y + dz * sphere->axis.z;
    const double rx = dx - along * sphere->axis.x;
    const double ry = dy - along * sphere->axis.y;
    const double rz = dz - along * sphere->axis.z;
    const double ax = sphere->x_axis.x, ay = sphere->x_axis.y, az = sphere->x_axis.z;
    const double yx = sphere->axis.y * az - sphere->axis.z * ay;
    const double yy = sphere->axis.z * ax - sphere->axis.x * az;
    const double yz = sphere->axis.x * ay - sphere->axis.y * ax;
    const double u = std::atan2(rx * yx + ry * yy + rz * yz, rx * ax + ry * ay + rz * az);
    const double latitude = std::asin(std::clamp(along / sphere->radius, -1.0, 1.0));
    uv = {u, latitude};
    return true;
  }
  if (const auto* torus = std::get_if<openparasolid::TorusGeometry>(&payload)) {
    const double dx = p.x - torus->center.x;
    const double dy = p.y - torus->center.y;
    const double dz = p.z - torus->center.z;
    const double along = dx * torus->axis.x + dy * torus->axis.y + dz * torus->axis.z;
    const double rx = dx - along * torus->axis.x;
    const double ry = dy - along * torus->axis.y;
    const double rz = dz - along * torus->axis.z;
    const double ax = torus->x_axis.x, ay = torus->x_axis.y, az = torus->x_axis.z;
    const double yx = torus->axis.y * az - torus->axis.z * ay;
    const double yy = torus->axis.z * ax - torus->axis.x * az;
    const double yz = torus->axis.x * ay - torus->axis.y * ax;
    const double u = std::atan2(rx * yx + ry * yy + rz * yz, rx * ax + ry * ay + rz * az);
    const double radial = std::sqrt(rx * rx + ry * ry + rz * rz);
    const double v = std::atan2(along, radial - torus->major_radius);
    uv = {u, v};
    return true;
  }
  return false;
}
// Last-resort parameter lookup for exotic surfaces: coarse grid search over
  // the parameter domain, then hill climbing. Used when the engine's inversion
  // refuses a boundary point.
bool SearchUvNear(const openparasolid::Model& model, openparasolid::NodeId surface, const P3& p, V2& out) {
  double u0 = 0.0, u1 = 1.0, v0 = 0.0, v1 = 1.0;
  const auto* node = model.FindNode(surface);
  if (node != nullptr && node->geometry.has_value()) {
    const auto& payload = model.geometry()[*node->geometry].payload;
    if (const auto* nurbs = std::get_if<openparasolid::NurbsSurfaceGeometry>(&payload)) {
      if (!nurbs->u.knots.empty()) { u0 = nurbs->u.knots.front(); u1 = nurbs->u.knots.back(); }
      if (!nurbs->v.knots.empty()) { v0 = nurbs->v.knots.front(); v1 = nurbs->v.knots.back(); }
    }
  }
  double best = 1e300;
  double bu = u0, bv = v0;
  constexpr int kGrid = 24;
  for (int i = 0; i <= kGrid; ++i) {
    for (int j = 0; j <= kGrid; ++j) {
      const double u = u0 + (u1 - u0) * i / kGrid;
      const double v = v0 + (v1 - v0) * j / kGrid;
      const auto sample = openparasolid::EvaluateSurface(model, surface, u, v);
      if (!sample.ok()) continue;
      const auto& q = sample.value().position;
      const double d = std::sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) + (p.z - q.z) * (p.z - q.z));
      if (d < best) { best = d; bu = u; bv = v; }
    }
  }
  if (!std::isfinite(best)) return false;
  double stepU = (u1 - u0) / kGrid;
  double stepV = (v1 - v0) / kGrid;
  for (int iter = 0; iter < 32; ++iter) {
    bool improved = false;
    for (const auto& delta : {std::array<double, 2>{stepU, 0}, std::array<double, 2>{-stepU, 0},
                              std::array<double, 2>{0, stepV}, std::array<double, 2>{0, -stepV}}) {
      const double u = bu + delta[0];
      const double v = bv + delta[1];
      const auto sample = openparasolid::EvaluateSurface(model, surface, u, v);
      if (!sample.ok()) continue;
      const auto& q = sample.value().position;
      const double d = std::sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y) + (p.z - q.z) * (p.z - q.z));
      if (d < best - 1e-12) { best = d; bu = u; bv = v; improved = true; }
    }
    if (!improved) {
      stepU *= 0.5;
      stepV *= 0.5;
      if (stepU < (u1 - u0) / 4096.0 && stepV < (v1 - v0) / 4096.0) break;
    }
  }
  if (best > 1.0) return false;  // not a plausible preimage
  out = {bu, bv};
  return true;
}

// ── Planar-projection fallback ──────────────────────────────────────────────
// When parameter-space triangulation fails (seams, self-intersection), clip the
// face's own boundary in its best-fit plane and refine by projecting midpoints
// back onto the real surface. Vertices never leave the face, so this cannot
// produce the giant smeared sheets the fan fallback does.
struct PlaneVertex {
  V2 flat;
  P3 p;
};

V2 ProjectToPlane(const P3& p, const P3& origin, const P3& ux, const P3& uy) {
  const double dx = p.x - origin.x;
  const double dy = p.y - origin.y;
  const double dz = p.z - origin.z;
  return {dx * ux.x + dy * ux.y + dz * ux.z, dx * uy.x + dy * uy.y + dz * uy.z};
}

bool EarClipPlanar(std::vector<PlaneVertex> poly, const P3& origin, const P3& ux, const P3& uy,
                   const openparasolid::Model& model, openparasolid::NodeId surface,
                   const std::function<bool(const P3&)>& inRange, TriSoup& soup) {
  const std::size_t n = poly.size();
  if (n < 3 || n > 6000) return false;
  double signedArea = 0.0;
  for (std::size_t i = 0; i < n; ++i) {
    const V2& a = poly[i].flat;
    const V2& b = poly[(i + 1) % n].flat;
    signedArea += a.x * b.y - b.x * a.y;
  }
  if (std::abs(signedArea) < 1e-12) return false;
  std::vector<std::size_t> remaining(n);
  for (std::size_t i = 0; i < n; ++i) remaining[i] = i;
  if (signedArea < 0) std::reverse(remaining.begin(), remaining.end());
  std::vector<std::array<std::size_t, 3>> tris;
  for (int guard = 0; guard < 60000 && remaining.size() >= 3; ++guard) {
    bool found = false;
    const std::size_t m = remaining.size();
    for (std::size_t i = 0; i < m; ++i) {
      const std::size_t prev = remaining[(i + m - 1) % m];
      const std::size_t cur = remaining[i];
      const std::size_t next = remaining[(i + 1) % m];
      if (Cross2(poly[prev].flat, poly[cur].flat, poly[next].flat) <= 1e-16) continue;
      bool contains = false;
      for (std::size_t k = 0; k < m && !contains; ++k) {
        const std::size_t v = remaining[k];
        if (v == prev || v == cur || v == next) continue;
        const V2& q = poly[v].flat;
        if (Cross2(poly[prev].flat, poly[cur].flat, q) <= 0) continue;
        const double d2 = Cross2(poly[cur].flat, poly[next].flat, q);
        const double d3 = Cross2(poly[next].flat, poly[prev].flat, q);
        if (d2 >= 0 && d3 >= 0) contains = true;
      }
      if (contains) continue;
      tris.push_back({prev, cur, next});
      remaining.erase(remaining.begin() + static_cast<long>(i));
      found = true;
      break;
    }
    if (!found) break;
  }
  if (tris.empty()) return false;

  std::vector<PlaneVertex> vertices = std::move(poly);
  std::map<std::pair<std::size_t, std::size_t>, std::size_t> midpointCache;
  auto midpoint = [&](std::size_t ia, std::size_t ib) -> std::size_t {
    const auto key = std::minmax(ia, ib);
    const auto it = midpointCache.find(key);
    if (it != midpointCache.end()) return it->second;
    PlaneVertex mid{};
    mid.p = P3{(vertices[ia].p.x + vertices[ib].p.x) * 0.5,
               (vertices[ia].p.y + vertices[ib].p.y) * 0.5,
               (vertices[ia].p.z + vertices[ib].p.z) * 0.5};
    const openparasolid::Vector3 point{mid.p.x, mid.p.y, mid.p.z};
    const auto inverted = openparasolid::InvertSurface(model, surface, point, 1e-4);
    if (inverted.ok()) {
      const auto evaluated = openparasolid::EvaluateSurface(model, surface, inverted.value().u, inverted.value().v);
      if (evaluated.ok()) {
        mid.p = P3{evaluated.value().position.x, evaluated.value().position.y, evaluated.value().position.z};
      }
    }
    mid.flat = ProjectToPlane(mid.p, origin, ux, uy);
    vertices.push_back(mid);
    const std::size_t index = vertices.size() - 1;
    midpointCache.emplace(key, index);
    return index;
  };
  double maxEdge = 0.0;
  for (std::size_t i = 0; i < n; ++i) maxEdge = std::max(maxEdge, Len(vertices[i].p, vertices[(i + 1) % n].p));
  const double target = std::max(maxEdge / 6.0, 2.0);
  std::vector<std::array<std::size_t, 3>> work = tris;
  for (int pass = 0; pass < 4; ++pass) {
    std::vector<std::array<std::size_t, 3>> nextWork;
    bool splitAny = false;
    for (const auto& t : work) {
      const double e0 = Len(vertices[t[0]].p, vertices[t[1]].p);
      const double e1 = Len(vertices[t[1]].p, vertices[t[2]].p);
      const double e2 = Len(vertices[t[2]].p, vertices[t[0]].p);
      if (std::max({e0, e1, e2}) <= target) { nextWork.push_back(t); continue; }
      const std::size_t m01 = midpoint(t[0], t[1]);
      const std::size_t m12 = midpoint(t[1], t[2]);
      const std::size_t m20 = midpoint(t[2], t[0]);
      nextWork.push_back({t[0], m01, m20});
      nextWork.push_back({m01, t[1], m12});
      nextWork.push_back({m12, t[2], m20});
      nextWork.push_back({m01, m12, m20});
      splitAny = true;
    }
    work = std::move(nextWork);
    if (!splitAny) break;
  }
  bool emitted = false;
  for (const auto& t : work) {
    const P3& a = vertices[t[0]].p;
    const P3& b = vertices[t[1]].p;
    const P3& c = vertices[t[2]].p;
    if (!inRange(a) || !inRange(b) || !inRange(c)) { soup.rejected++; continue; }
    soup.Add(a, b, c);
    emitted = true;
  }
  return emitted;
}

// Triangulates one face into the soup. Returns false when nothing usable came out.
bool TessellateFace(const openparasolid::Model& model, const openparasolid::FaceBoundary& face, TriSoup& soup) {
  std::vector<std::vector<P3>> loops;
  for (const auto& loop : face.loops) {
    auto points = LoopPoints(model, loop);
    if (points.size() >= 3) loops.push_back(std::move(points));
  }
  if (loops.empty()) return false;

  // Diagnostic: MESH_SKIP_TYPES=56,124 drops faces of those surface types so a
  // suspect group can be isolated visually.
  if (const char* skipTypes = std::getenv("MESH_SKIP_TYPES")) {
    if (const auto* surfaceNode = model.FindNode(face.surface)) {
      const std::string wanted = std::to_string(static_cast<int>(surfaceNode->node_type));
      const std::string list = std::string(",") + skipTypes + ",";
      if (list.find("," + wanted + ",") != std::string::npos) return false;
    }
  }

  // Keep every triangle near this face's own boundary. A bad parameter range or
  // a trimmed-domain miss otherwise smears a face across the whole model.
  double minX = loops[0][0].x, maxX = minX, minY = loops[0][0].y, maxY = minY, minZ = loops[0][0].z, maxZ = minZ;
  for (const auto& loop : loops) {
    for (const auto& p : loop) {
      minX = std::min(minX, p.x); maxX = std::max(maxX, p.x);
      minY = std::min(minY, p.y); maxY = std::max(maxY, p.y);
      minZ = std::min(minZ, p.z); maxZ = std::max(maxZ, p.z);
    }
  }
  const double diag = std::sqrt((maxX - minX) * (maxX - minX) + (maxY - minY) * (maxY - minY) + (maxZ - minZ) * (maxZ - minZ));
  const double pad = std::max(diag * 0.05, 1e-4);
  auto inRange = [&](const P3& p) {
    return p.x >= minX - pad && p.x <= maxX + pad &&
           p.y >= minY - pad && p.y <= maxY + pad &&
           p.z >= minZ - pad && p.z <= maxZ + pad;
  };

  // Preferred path: invert every boundary point to surface parameters, then
  // rasterise the trimmed domain and evaluate the surface for each corner.
  std::vector<std::vector<V2>> uvLoops;
  bool uvOk = true;
  int failReason = 0;  // 1 = no UV, 2 = UV polygon self-intersects, 3 = needles, 4 = grid emptympty
  for (const auto& loop : loops) {
    std::vector<V2> uv;
    for (const auto& p : loop) {
      V2 analytic{};
      if (AnalyticUv(model, face.surface, p, analytic)) {
        uv.push_back(analytic);
        continue;
      }
      const openparasolid::Vector3 point{p.x, p.y, p.z};
      const auto inverted = openparasolid::InvertSurface(model, face.surface, point, 1e-4);
      if (inverted.ok()) {
        uv.push_back({inverted.value().u, inverted.value().v});
        continue;
      }
      V2 searched{};
      if (!SearchUvNear(model, face.surface, p, searched)) { uvOk = false; break; }
      uv.push_back(searched);
    }
    if (!uvOk) break;
    // Surfaces that wrap (cylinders, tori) invert onto a principal branch, so a
    // loop crossing the seam jumps by 2*pi. Unwrap before rasterising.
    constexpr double kPi = 3.14159265358979323846;
    for (std::size_t i = 1; i < uv.size(); ++i) {
      while (uv[i].x - uv[i - 1].x > kPi) uv[i].x -= 2.0 * kPi;
      while (uv[i - 1].x - uv[i].x > kPi) uv[i].x += 2.0 * kPi;
      while (uv[i].y - uv[i - 1].y > kPi) uv[i].y -= 2.0 * kPi;
      while (uv[i - 1].y - uv[i].y > kPi) uv[i].y += 2.0 * kPi;
    }
    // Drop repeated consecutive parameters: they make the polygon degenerate
    // and ear clipping then finds no valid ear at all.
    std::vector<V2> compact;
    compact.reserve(uv.size());
    for (const auto& q : uv) {
      if (!compact.empty()) {
        const double dx = q.x - compact.back().x;
        const double dy = q.y - compact.back().y;
        if (std::abs(dx) < 1e-12 && std::abs(dy) < 1e-12) continue;
      }
      compact.push_back(q);
    }
    if (compact.size() >= 2) {
      const double dx = compact.front().x - compact.back().x;
      const double dy = compact.front().y - compact.back().y;
      if (std::abs(dx) < 1e-12 && std::abs(dy) < 1e-12) compact.pop_back();
    }
    if (compact.size() >= 3) uvLoops.push_back(std::move(compact));
  }

  static int uvFaces = 0;
  static int fanFaces = 0;
  if (std::getenv("MESH_STATS")) {
    std::fprintf(stderr, "uv=%d fan=%d\n", uvFaces, fanFaces);
  }
  // Single-loop faces take an exact path: ear-clip the loop in parameter space
  // (the boundary is honoured exactly), then refine long edges by projecting
  // their midpoints back onto the surface.
  // Faces with holes: bridge each inner loop into the outer one so the exact
  // ear-clipping path can handle them too.
  if (uvOk && uvLoops.size() > 1) {
    std::size_t outerIndex = 0;
    double bestArea = -1.0;
    for (std::size_t i = 0; i < uvLoops.size(); ++i) {
      double area = 0.0;
      for (std::size_t k = 0; k < uvLoops[i].size(); ++k) {
        const V2& p0 = uvLoops[i][k];
        const V2& p1 = uvLoops[i][(k + 1) % uvLoops[i].size()];
        area += p0.x * p1.y - p1.x * p0.y;
      }
      area = std::abs(area) * 0.5;
      if (area > bestArea) { bestArea = area; outerIndex = i; }
    }
    const auto originalUvLoops = uvLoops;
    const auto originalLoops = loops;
    std::vector<V2> merged = uvLoops[outerIndex];
    std::vector<P3> mergedPoints = loops[outerIndex];
    for (std::size_t h = 0; h < uvLoops.size(); ++h) {
      if (h == outerIndex) continue;
      const auto& holeUv = uvLoops[h];
      const auto& holePts = loops[h];
      if (holeUv.size() < 3) continue;
      std::size_t hi = 0;
      for (std::size_t k = 1; k < holeUv.size(); ++k) {
        if (holeUv[k].x > holeUv[hi].x) hi = k;
      }
      // Bridge to the nearest vertex whose connecting segment crosses nothing,
      // otherwise a naive nearest pick folds the polygon over itself.
      std::vector<std::pair<double, std::size_t>> candidates;
      candidates.reserve(merged.size());
      for (std::size_t k = 0; k < merged.size(); ++k) {
        const double dx = merged[k].x - holeUv[hi].x;
        const double dy = merged[k].y - holeUv[hi].y;
        candidates.emplace_back(dx * dx + dy * dy, k);
      }
      std::sort(candidates.begin(), candidates.end());
      std::vector<std::vector<V2>> otherHoles;
      for (std::size_t other = h + 1; other < uvLoops.size(); ++other) otherHoles.push_back(uvLoops[other]);
      std::size_t mi = candidates.front().second;
      bool bridged = false;
      for (std::size_t c = 0; c < candidates.size() && c < 64; ++c) {
        const std::size_t k = candidates[c].second;
        if (BridgeVisible(holeUv[hi], merged[k], merged, otherHoles)) {
          mi = k;
          bridged = true;
          break;
        }
      }
      (void)bridged;
      std::vector<V2> rotatedUv;
      std::vector<P3> rotatedPts;
      for (std::size_t k = 0; k < holeUv.size(); ++k) {
        const std::size_t index = (hi + k) % holeUv.size();
        rotatedUv.push_back(holeUv[index]);
        rotatedPts.push_back(holePts[index]);
      }
      std::vector<V2> nextUv(merged.begin(), merged.begin() + static_cast<long>(mi) + 1);
      std::vector<P3> nextPts(mergedPoints.begin(), mergedPoints.begin() + static_cast<long>(mi) + 1);
      nextUv.insert(nextUv.end(), rotatedUv.begin(), rotatedUv.end());
      nextPts.insert(nextPts.end(), rotatedPts.begin(), rotatedPts.end());
      nextUv.push_back(rotatedUv.front());
      nextPts.push_back(rotatedPts.front());
      nextUv.insert(nextUv.end(), merged.begin() + static_cast<long>(mi), merged.end());
      nextPts.insert(nextPts.end(), mergedPoints.begin() + static_cast<long>(mi), mergedPoints.end());
      merged = nextUv;
      mergedPoints = nextPts;
    }
    // A bridged polygon must stay simple (no crossing edges), otherwise ear
    // clipping emits long spikes. Self-intersections fall back to the grid.
    int crossings = 0;
    if (merged.size() <= 1200) {
      const std::size_t m = merged.size();
      for (std::size_t i = 0; i < m && crossings < 5; ++i) {
        const V2& a0 = merged[i];
        const V2& a1 = merged[(i + 1) % m];
        for (std::size_t j = i + 2; j < m && crossings < 5; ++j) {
          if (i == 0 && j == m - 1) continue;
          if (SegmentsCross(a0, a1, merged[j], merged[(j + 1) % m])) crossings++;
        }
      }
    }
    if (crossings > 0) {
      // Keep the original loops so the grid path can still honour the holes.
      failReason = 2;
      uvLoops = originalUvLoops;
      loops = originalLoops;
    } else {
      uvLoops = {merged};
      loops = {mergedPoints};
    }
  }
  // Ear clipping now covers merged multi-hole polygons too: the per-candidate
  // test rejects points on the wrong side of the first edge immediately.
  const bool earClipEligible = uvLoops.size() == 1 && uvLoops[0].size() >= 3 && uvLoops[0].size() <= 4000;
  if (uvOk && earClipEligible) {
    const auto& poly = uvLoops[0];
    const std::size_t n = poly.size();
    std::vector<std::size_t> order(n);
    for (std::size_t i = 0; i < n; ++i) order[i] = i;
    double signedArea = 0.0;
    for (std::size_t i = 0; i < n; ++i) {
      const auto& a = poly[i];
      const auto& b = poly[(i + 1) % n];
      signedArea += a.x * b.y - b.x * a.y;
    }
    if (signedArea < 0) std::reverse(order.begin(), order.end());
    std::vector<std::size_t> remaining = order;
    bool clipped = false;
    std::vector<std::array<std::size_t, 3>> tris;
    for (int guard = 0; guard < 60000 && remaining.size() >= 3; ++guard) {
      bool found = false;
      const std::size_t m = remaining.size();
      for (std::size_t i = 0; i < m; ++i) {
        const std::size_t prev = remaining[(i + m - 1) % m];
        const std::size_t cur = remaining[i];
        const std::size_t next = remaining[(i + 1) % m];
        const double cross = Cross2(poly[prev], poly[cur], poly[next]);
        if (cross <= 1e-12) continue;
        bool contains = false;
        for (std::size_t k = 0; k < m && !contains; ++k) {
          const std::size_t v = remaining[k];
          if (v == prev || v == cur || v == next) continue;
          // Cheap half-plane reject before the two remaining edge tests.
          if (Cross2(poly[prev], poly[cur], poly[v]) <= 0) continue;
          const V2& p = poly[v];
          const double d1 = Cross2(poly[prev], poly[cur], p);
          const double d2 = Cross2(poly[cur], poly[next], p);
          const double d3 = Cross2(poly[next], poly[prev], p);
          if (d1 >= 0 && d2 >= 0 && d3 >= 0) contains = true;
        }
        if (contains) continue;
        tris.push_back({prev, cur, next});
        remaining.erase(remaining.begin() + static_cast<long>(i));
        found = true;
        clipped = true;
        break;
      }
      if (!found) break;
    }
    if (clipped && tris.size() >= 1) {
      struct MeshVertex { V2 uv; P3 p; bool known; };
      std::vector<MeshVertex> vertices;
      std::map<std::pair<std::size_t, std::size_t>, std::size_t> midpointCache;
      auto vertexFor = [&](std::size_t loopIndex) -> std::size_t {
        vertices.push_back({poly[loopIndex], loops[0][loopIndex], true});
        return vertices.size() - 1;
      };
      auto midpoint = [&](std::size_t ia, std::size_t ib) -> std::size_t {
        const auto key = std::minmax(ia, ib);
        const auto it = midpointCache.find(key);
        if (it != midpointCache.end()) return it->second;
        const MeshVertex& va = vertices[ia];
        const MeshVertex& vb = vertices[ib];
        V2 uv{(va.uv.x + vb.uv.x) / 2.0, (va.uv.y + vb.uv.y) / 2.0};
        P3 p{(va.p.x + vb.p.x) / 2.0, (va.p.y + vb.p.y) / 2.0, (va.p.z + vb.p.z) / 2.0};
        bool known = va.known && vb.known;
        if (known) {
          // The parameters interpolate linearly, so evaluate the surface there
          // directly; inverting the 3D midpoint is far more expensive.
          const auto evaluated = openparasolid::EvaluateSurface(model, face.surface, uv.x, uv.y);
          if (evaluated.ok()) {
            p = P3{evaluated.value().position.x, evaluated.value().position.y, evaluated.value().position.z};
          } else {
            known = false;
          }
        }
        vertices.push_back({uv, p, known});
        const std::size_t index = vertices.size() - 1;
        midpointCache.emplace(key, index);
        return index;
      };
      for (std::size_t i = 0; i < n; ++i) vertexFor(i);
      std::vector<std::array<std::size_t, 3>> work;
      for (const auto& t : tris) {
        work.push_back({vertexFor(t[0]), vertexFor(t[1]), vertexFor(t[2])});
      }
      double maxEdge = 0.0;
      for (const auto& loop : loops) {
        for (std::size_t i = 0; i + 1 < loop.size(); ++i) {
          maxEdge = std::max(maxEdge, Len(loop[i], loop[i + 1]));
        }
      }
      const double target = std::max(maxEdge / 6.0, 2.0);
      for (int pass = 0; pass < 4; ++pass) {
        std::vector<std::array<std::size_t, 3>> next;
        bool splitAny = false;
        for (const auto& t : work) {
          const MeshVertex& va = vertices[t[0]];
          const MeshVertex& vb = vertices[t[1]];
          const MeshVertex& vc = vertices[t[2]];
          const double e0 = Len(va.p, vb.p);
          const double e1 = Len(vb.p, vc.p);
          const double e2 = Len(vc.p, va.p);
          if (std::max({e0, e1, e2}) <= target) { next.push_back(t); continue; }
          std::size_t m01 = midpoint(t[0], t[1]);
          std::size_t m12 = midpoint(t[1], t[2]);
          std::size_t m20 = midpoint(t[2], t[0]);
          next.push_back({t[0], m01, m20});
          next.push_back({m01, t[1], m12});
          next.push_back({m12, t[2], m20});
          next.push_back({m01, m12, m20});
          splitAny = true;
        }
        work = std::move(next);
        if (!splitAny) break;
      }
      // Needle triangles reveal a folded polygon; such faces go to the grid.
      int needles = 0;
      for (const auto& t : work) {
        const V2& a = vertices[t[0]].uv;
        const V2& bb = vertices[t[1]].uv;
        const V2& cc = vertices[t[2]].uv;
        const double cross = std::abs(Cross2(a, bb, cc)) * 0.5;
        const double perimeter = std::sqrt((bb.x - a.x) * (bb.x - a.x) + (bb.y - a.y) * (bb.y - a.y)) +
                                 std::sqrt((cc.x - bb.x) * (cc.x - bb.x) + (cc.y - bb.y) * (cc.y - bb.y)) +
                                 std::sqrt((a.x - cc.x) * (a.x - cc.x) + (a.y - cc.y) * (a.y - cc.y));
        if (perimeter > 1e-9 && cross / (perimeter * perimeter) < 1e-4) needles++;
      }
      if (needles > 12) failReason = 3;
      if (needles <= 12) {
        int added = 0;
        for (const auto& t : work) {
          const P3& a = vertices[t[0]].p;
          const P3& b = vertices[t[1]].p;
          const P3& c = vertices[t[2]].p;
          if (!inRange(a) || !inRange(b) || !inRange(c)) { soup.rejected++; continue; }
          if (soup.Add(a, b, c)) added++;
        }
        // Only claim success when triangles actually reached the soup; otherwise
        // the caller must fall through to the next strategy.
        if (added > 0) return true;
      }
    }
  }
  // Planar-projection fallback: robust when the UV polygon is self-intersecting
  // or parameters are unavailable. Placed before the grid so it is preferred.
  if (!loops.empty()) {
    P3 normal{0, 0, 0};
    const auto& outer = loops.front();
    for (std::size_t i = 0; i < outer.size(); ++i) {
      const P3& p0 = outer[i];
      const P3& p1 = outer[(i + 1) % outer.size()];
      normal.x += p0.y * p1.z - p0.z * p1.y;
      normal.y += p0.z * p1.x - p0.x * p1.z;
      normal.z += p0.x * p1.y - p0.y * p1.x;
    }
    const double nlen = std::sqrt(normal.x * normal.x + normal.y * normal.y + normal.z * normal.z);
    if (nlen > 1e-12) {
      normal.x /= nlen; normal.y /= nlen; normal.z /= nlen;
      P3 ux{1, 0, 0};
      if (std::abs(normal.x) > 0.9) ux = P3{0, 1, 0};
      P3 uy{normal.y * ux.z - normal.z * ux.y,
            normal.z * ux.x - normal.x * ux.z,
            normal.x * ux.y - normal.y * ux.x};
      const double ulen = std::sqrt(uy.x * uy.x + uy.y * uy.y + uy.z * uy.z);
      if (ulen > 1e-12) {
        uy.x /= ulen; uy.y /= ulen; uy.z /= ulen;
        ux = P3{uy.y * normal.z - uy.z * normal.y,
                uy.z * normal.x - uy.x * normal.z,
                uy.x * normal.y - uy.y * normal.x};
        std::vector<PlaneVertex> poly;
        for (const auto& loop : loops) {
          for (const auto& p : loop) {
            poly.push_back({ProjectToPlane(p, outer[0], ux, uy), p});
          }
        }
        // Planar projection only makes sense for nearly flat faces: a curved
        // boundary would collapse onto a line and produce sliver triangles.
        double maxDeviation = 0.0;
        for (const auto& p : outer) {
          const double dx = p.x - outer[0].x;
          const double dy = p.y - outer[0].y;
          const double dz = p.z - outer[0].z;
          maxDeviation = std::max(maxDeviation, std::abs(dx * normal.x + dy * normal.y + dz * normal.z));
        }
        if (maxDeviation <= diag * 0.02 &&
            EarClipPlanar(std::move(poly), outer[0], ux, uy, model, face.surface, inRange, soup)) {
          return true;
        }
      }
    }
  }
  if (std::getenv("MESH_TRACE")) {
    std::fprintf(stderr, "trace face=%u uvOk=%d uvLoops=%zu loops=%zu\n", face.face.value, uvOk ? 1 : 0, uvLoops.size(), loops.size());
  }
  if (uvOk && !uvLoops.empty()) {
    uvFaces++;
    double minU = uvLoops[0][0].x, maxU = minU, minV = uvLoops[0][0].y, maxV = minV;
    for (const auto& loop : uvLoops) {
      for (const auto& uv : loop) {
        minU = std::min(minU, uv.x); maxU = std::max(maxU, uv.x);
        minV = std::min(minV, uv.y); maxV = std::max(maxV, uv.y);
      }
    }
    // Resolution follows the face's real size so large plates do not show
    // coarse stair steps at their edges.
    const double extent = std::max(static_cast<double>(maxX - minX), static_cast<double>(maxY - minY));
    // Curved surfaces need many more samples across the bend than flat ones, or
    // a cylinder renders as an octagonal prism.
    int surfaceType = 0;
    if (const auto* surfaceNode = model.FindNode(face.surface)) {
      surfaceType = static_cast<int>(surfaceNode->node_type);
    }
    const bool curved = surfaceType == 51 || surfaceType == 52 || surfaceType == 53 || surfaceType == 54;
    // Aim for roughly 3 mm cells across the face; diag is in metres, so scale
    // to millimetres first. Curved faces get a floor so cylinders stay round.
    int steps = std::clamp(static_cast<int>(std::lround(diag * 1000.0 / 3.0)), 8, 40);
    if (curved) steps = std::max(steps, 16);
    (void)extent;
    const double spanU = maxU - minU;
    const double spanV = maxV - minV;
    // A face can be a sliver in parameter space (e.g. a cylinder band seen
    // edge-on): its UV polygon is numerically a line, so point-in-polygon fails
    // for every cell and nothing is emitted. Treat such faces as their bbox.
    const bool sliver = spanU > 0.0 && spanV > 0.0 &&
                        std::min(spanU, spanV) < 1e-2 * std::max(spanU, spanV);
    const double du = spanU / steps;
    const double dv = spanV / steps;
    if (du > 0.0 && dv > 0.0) {
      std::vector<std::vector<P3>> grid(steps + 1, std::vector<P3>(steps + 1));
      std::vector<std::vector<bool>> known(steps + 1, std::vector<bool>(steps + 1, false));
      auto corner = [&](int i, int j, P3& out) -> bool {
        if (known[i][j]) { out = grid[i][j]; return true; }
        const auto evaluated = openparasolid::EvaluateSurface(model, face.surface, minU + du * i, minV + dv * j);
        if (!evaluated.ok()) return false;
        out = P3{evaluated.value().position.x, evaluated.value().position.y, evaluated.value().position.z};
        grid[i][j] = out;
        known[i][j] = true;
        return true;
      };
      // Boundary samples used to pull outside grid corners onto the real edge,
      // which removes most of the stair-stepping along trimmed borders.
      std::vector<std::pair<V2, P3>> boundary;
      for (std::size_t loopIndex = 0; loopIndex < uvLoops.size(); ++loopIndex) {
        const auto& loopUv = uvLoops[loopIndex];
        const auto& loopPts = loops[loopIndex];
        for (std::size_t k = 0; k < loopUv.size() && k < loopPts.size(); ++k) {
          boundary.emplace_back(loopUv[k], loopPts[k]);
        }
      }
      auto nearestBoundary = [&](const V2& from) -> const P3* {
        const P3* best = nullptr;
        double bestDistance = 1e300;
        for (const auto& sample : boundary) {
          const double dx = sample.first.x - from.x;
          const double dy = sample.first.y - from.y;
          const double d = dx * dx + dy * dy;
          if (d < bestDistance) { bestDistance = d; best = &sample.second; }
        }
        return best;
      };
      auto insideRegion = [&](const V2& p) {
        if (!PointInPolygon(p, uvLoops[0])) return false;
        for (std::size_t h = 1; h < uvLoops.size(); ++h) {
          if (PointInPolygon(p, uvLoops[h])) return false;
        }
        return true;
      };
      std::vector<std::vector<bool>> snapped(steps + 1, std::vector<bool>(steps + 1, false));
      bool emitted = false;
      int cellsOutside = 0, cellsInHole = 0, cornerFailures = 0, rangeRejects = 0;
      for (int i = 0; i < steps; ++i) {
        for (int j = 0; j < steps; ++j) {
          const V2 centre{minU + du * (i + 0.5), minV + dv * (j + 0.5)};
          if (!sliver && !PointInPolygon(centre, uvLoops[0])) { cellsOutside++; continue; }
          bool inHole = false;
          for (std::size_t h = 1; h < uvLoops.size(); ++h) {
            if (PointInPolygon(centre, uvLoops[h])) { inHole = true; break; }
          }
          if (inHole) { cellsInHole++; continue; }
          P3 a{}, b{}, c{}, d{};
          if (!corner(i, j, a) || !corner(i + 1, j, b) || !corner(i + 1, j + 1, c) || !corner(i, j + 1, d)) { cornerFailures++; continue; }
          auto snap = [&](int ci, int cj, P3& point, bool& known) {
            const V2 uv{minU + du * ci, minV + dv * cj};
            if (insideRegion(uv)) return;
            const P3* sample = nearestBoundary(uv);
            if (sample != nullptr) {
              point = *sample;
              known = true;
            }
          };
          bool ka = true, kb = true, kc = true, kd = true;
          snap(i, j, a, ka);
          snap(i + 1, j, b, kb);
          snap(i + 1, j + 1, c, kc);
          snap(i, j + 1, d, kd);
          (void)snapped;
          if (!inRange(a) || !inRange(b) || !inRange(c) || !inRange(d)) { rangeRejects++; soup.rejected++; continue; }
          soup.Add(a, b, c);
          soup.Add(a, c, d);
          emitted = true;
        }
      }
      if (std::getenv("MESH_TRACE")) {
        std::fprintf(stderr, "  grid steps=%d du=%.6g dv=%.6g outside=%d hole=%d cornerFail=%d rangeReject=%d emitted=%d\n",
                     steps, du, dv, cellsOutside, cellsInHole, cornerFailures, rangeRejects, emitted ? 1 : 0);
      }
      if (emitted) return true;
    } else if (std::getenv("MESH_TRACE")) {
      std::fprintf(stderr, "  grid degenerate du=%.6g dv=%.6g\n", du, dv);
    }
  }

  // Fallback: treat the face as planar and fan-triangulate its outer loop.
  fanFaces++;
  if (std::getenv("MESH_STATS")) {
    int surfaceType = -1;
    if (const auto* surfaceNode = model.FindNode(face.surface)) {
      surfaceType = static_cast<int>(surfaceNode->node_type);
    }
    std::fprintf(stderr, "fallback face %u reason=%d surfaceType=%d loops=%zu uvOk=%d\n", face.face.value,
                 failReason, surfaceType, loops.size(), uvOk ? 1 : 0);
  }
  const auto& outer = loops.front();
  P3 centre{};
  for (const auto& p : outer) { centre.x += p.x; centre.y += p.y; centre.z += p.z; }
  centre.x /= static_cast<double>(outer.size());
  centre.y /= static_cast<double>(outer.size());
  centre.z /= static_cast<double>(outer.size());
  bool emitted = false;
  for (std::size_t i = 0; i < outer.size(); ++i) {
    const auto& a = outer[i];
    const auto& b = outer[(i + 1) % outer.size()];
    if (Len(a, b) < 1e-9) continue;
    if (!inRange(centre) || !inRange(a) || !inRange(b)) { soup.rejected++; continue; }
    soup.Add(centre, a, b);
    emitted = true;
  }
  return emitted;
}

MeshConversion ConvertPartToMesh(const std::string& inputPath, const std::string& outputPath) {
  MeshConversion result;
  const auto inspected = openswx::InspectContainer(inputPath);
  if (!inspected.ok()) { result.error = "container"; return result; }
  const auto extracted = openswx::ExtractParasolidStreams(inspected.value());
  TriSoup soup;
  // The container holds many transmit documents. Construction surfaces sit
  // apart from the body, so documents are clustered by spatial contact and only
  // the largest cluster (the visible body) is kept.
  struct DocEntry {
    const std::vector<uint8_t>* data = nullptr;
    int faces = 0;
    bool closed = false;
    std::set<std::string> cells;
  };
  std::vector<DocEntry> docs;
  const double kCellMm = 25.0;
  const std::vector<uint8_t>* bestData = nullptr;
  std::vector<const std::vector<uint8_t>*> closedBodies;
  int bestFaces = 0;
  // Closed-manifold test: every edge must be used exactly twice. Solid bodies
  // pass; reference geometry and feature fragments do not.
  auto closedShellFaces = [](const openparasolid::Model& candidate, int& faces) -> bool {
    std::map<unsigned, int> edgeUse;
    faces = 0;
    for (const auto& node : candidate.nodes()) {
      if (node.node_type != 14) continue;
      faces++;
      const auto boundary = openparasolid::TraverseFaceBoundary(candidate, node.id);
      if (!boundary.ok()) return false;
      for (const auto& loop : boundary.value().loops) {
        for (const auto& fin : loop.fins) {
          if (fin.edge.value != 0) edgeUse[fin.edge.value]++;
        }
      }
    }
    if (edgeUse.empty()) return false;
    for (const auto& entry : edgeUse) {
      if (entry.second != 2) return false;
    }
    return true;
  };
  for (const auto& payload : extracted.payloads) {
    if (payload.kind != openswx::ParasolidPayloadKind::kTransmit &&
        payload.kind != openswx::ParasolidPayloadKind::kPartition) {
      continue;
    }
    const auto parsed = openparasolid::SchemaParser::Parse(payload.payload.data);
    if (!parsed.ok() || !parsed.value().complete) continue;
    const auto model = openparasolid::ModelBuilder::Build(parsed.value(), openparasolid::ModelOptions{});
    if (!model.ok()) continue;
    int faces = 0;
    const bool closed = closedShellFaces(model.value(), faces);
    if (std::getenv("MESH_DOC_STATS")) {
      std::map<unsigned, int> uses;
      for (const auto& node : model.value().nodes()) {
        if (node.node_type != 14) continue;
        const auto boundary = openparasolid::TraverseFaceBoundary(model.value(), node.id);
        if (!boundary.ok()) continue;
        for (const auto& loop : boundary.value().loops) {
          for (const auto& fin : loop.fins) {
            if (fin.edge.value != 0) uses[fin.edge.value]++;
          }
        }
      }
      std::size_t boundaryEdges = 0;
      for (const auto& entry : uses) if (entry.second == 1) boundaryEdges++;
      // Extent from every point entity in the document: tells apart the body
      // from small feature fragments.
      double minX = 1e300, maxX = -1e300, minY = 1e300, maxY = -1e300, minZ = 1e300, maxZ = -1e300;
      for (const auto& node : model.value().nodes()) {
        if (!node.geometry.has_value()) continue;
        const auto& payload = model.value().geometry()[*node.geometry].payload;
        if (const auto* point = std::get_if<openparasolid::PointGeometry>(&payload)) {
          minX = std::min(minX, point->position.x); maxX = std::max(maxX, point->position.x);
          minY = std::min(minY, point->position.y); maxY = std::max(maxY, point->position.y);
          minZ = std::min(minZ, point->position.z); maxZ = std::max(maxZ, point->position.z);
        }
      }
      const double extent = (maxX > minX) ? std::sqrt((maxX - minX) * (maxX - minX) + (maxY - minY) * (maxY - minY) + (maxZ - minZ) * (maxZ - minZ)) * 1000.0 : 0.0;
      std::fprintf(stderr, "doc faces=%d edges=%zu open=%zu closed=%d extent=%.0f\n", faces, uses.size(), boundaryEdges, closed ? 1 : 0, extent);
    }
    {
      DocEntry entry;
      entry.data = &payload.payload.data;
      entry.faces = faces;
      entry.closed = closed;
      for (const auto& node : model.value().nodes()) {
        if (!node.geometry.has_value()) continue;
        const auto& geo = model.value().geometry()[*node.geometry].payload;
        if (const auto* point = std::get_if<openparasolid::PointGeometry>(&geo)) {
          const long cx = std::lround(point->position.x * 1000.0 / kCellMm);
          const long cy = std::lround(point->position.y * 1000.0 / kCellMm);
          const long cz = std::lround(point->position.z * 1000.0 / kCellMm);
          entry.cells.insert(std::to_string(cx) + ":" + std::to_string(cy) + ":" + std::to_string(cz));
        }
      }
      docs.push_back(std::move(entry));
    }
    if (faces > bestFaces) { bestFaces = faces; bestData = &payload.payload.data; }
    if (closed && faces >= 8 && closedBodies.size() < 16) closedBodies.push_back(&payload.payload.data);
  }
  // Prefer every closed body in the container; fall back to the largest document.
  if (!closedBodies.empty()) {
    for (const auto* bodyData : closedBodies) {
      const auto bodyParsed = openparasolid::SchemaParser::Parse(*bodyData);
      if (!bodyParsed.ok() || !bodyParsed.value().complete) continue;
      const auto bodyModel = openparasolid::ModelBuilder::Build(bodyParsed.value(), openparasolid::ModelOptions{});
      if (!bodyModel.ok()) continue;
      for (const auto& node : bodyModel.value().nodes()) {
        if (node.node_type != 14) continue;
        const auto boundary = openparasolid::TraverseFaceBoundary(bodyModel.value(), node.id);
        if (!boundary.ok() || boundary.value().loops.empty()) continue;
        if (TessellateFace(bodyModel.value(), boundary.value(), soup)) result.faces++;
        else result.skipped++;
      }
    }
  }
  // Optional extent filter: construction surfaces are often larger than the
  // part itself, so MESH_MAX_EXTENT drops documents that exceed the limit.
  double maxExtentMm = 0.0;
  if (const char* limit = std::getenv("MESH_MAX_EXTENT")) {
    maxExtentMm = std::atof(limit);
  }
  if (maxExtentMm > 0.0) {
    for (std::size_t i = 0; i < docs.size(); ++i) {
      double minX = 1e300, maxX = -1e300, minY = 1e300, maxY = -1e300, minZ = 1e300, maxZ = -1e300;
      const auto parsedDoc = openparasolid::SchemaParser::Parse(*docs[i].data);
      if (!parsedDoc.ok() || !parsedDoc.value().complete) { docs[i].faces = 0; continue; }
      const auto docModel = openparasolid::ModelBuilder::Build(parsedDoc.value(), openparasolid::ModelOptions{});
      if (!docModel.ok()) { docs[i].faces = 0; continue; }
      for (const auto& node : docModel.value().nodes()) {
        if (!node.geometry.has_value()) continue;
        const auto& geo = docModel.value().geometry()[*node.geometry].payload;
        if (const auto* point = std::get_if<openparasolid::PointGeometry>(&geo)) {
          minX = std::min(minX, point->position.x); maxX = std::max(maxX, point->position.x);
          minY = std::min(minY, point->position.y); maxY = std::max(maxY, point->position.y);
          minZ = std::min(minZ, point->position.z); maxZ = std::max(maxZ, point->position.z);
        }
      }
      if (maxX > minX) {
        const double extent = std::sqrt((maxX - minX) * (maxX - minX) + (maxY - minY) * (maxY - minY) + (maxZ - minZ) * (maxZ - minZ)) * 1000.0;
        if (extent > maxExtentMm) docs[i].faces = 0;  // drop this document
      }
    }
  }
  // Union documents that share spatial cells, then keep the largest cluster.
  // Skipped when closed bodies already produced triangles (they are written below).
  if (soup.coords.empty() && !docs.empty()) {
    std::vector<int> parent(docs.size());
    for (std::size_t i = 0; i < docs.size(); ++i) parent[i] = static_cast<int>(i);
    auto findRoot = [&](int x) {
      while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
      return x;
    };
    std::map<std::string, int> cellOwner;
    for (std::size_t i = 0; i < docs.size(); ++i) {
      for (const auto& cell : docs[i].cells) {
        auto it = cellOwner.find(cell);
        if (it == cellOwner.end()) {
          cellOwner.emplace(cell, static_cast<int>(i));
        } else {
          const int a = findRoot(it->second);
          const int b = findRoot(static_cast<int>(i));
          if (a != b) parent[b] = a;
        }
      }
    }
    // If any document is a closed shell, the model has solid bodies; prefer
    // those over open surface fragments (e.g. feature sketches).
    bool anyClosedDoc = false;
    for (const auto& d : docs) if (d.closed) anyClosedDoc = true;
    std::map<int, int> componentFaces;
    for (std::size_t i = 0; i < docs.size(); ++i) {
      if (anyClosedDoc && !docs[i].closed) continue;
      componentFaces[findRoot(static_cast<int>(i))] += docs[i].faces;
    }
    int bestRoot = -1, bestComponentFaces = 0;
    for (const auto& entry : componentFaces) {
      if (entry.second > bestComponentFaces) { bestComponentFaces = entry.second; bestRoot = entry.first; }
    }
    if (bestRoot >= 0) {
      for (std::size_t i = 0; i < docs.size(); ++i) {
        if (docs[i].faces <= 0) continue;
        if (findRoot(static_cast<int>(i)) != bestRoot) continue;
        const auto docParsed = openparasolid::SchemaParser::Parse(*docs[i].data);
        if (!docParsed.ok() || !docParsed.value().complete) continue;
        const auto docModel = openparasolid::ModelBuilder::Build(docParsed.value(), openparasolid::ModelOptions{});
        if (!docModel.ok()) continue;
        for (const auto& node : docModel.value().nodes()) {
          if (node.node_type != 14) continue;
          const auto boundary = openparasolid::TraverseFaceBoundary(docModel.value(), node.id);
          if (!boundary.ok() || boundary.value().loops.empty()) continue;
          if (TessellateFace(docModel.value(), boundary.value(), soup)) result.faces++;
          else result.skipped++;
        }
      }
      if (std::getenv("MESH_STATS")) {
        std::fprintf(stderr, "cluster docs=%zu faces=%d\n", docs.size(), bestComponentFaces);
      }
    }
  }
  if (soup.coords.empty() && bestData != nullptr) {
    const auto parsedBest = openparasolid::SchemaParser::Parse(*bestData);
    if (parsedBest.ok() && parsedBest.value().complete) {
      const auto bestModel = openparasolid::ModelBuilder::Build(parsedBest.value(), openparasolid::ModelOptions{});
      if (bestModel.ok()) {
        for (const auto& node : bestModel.value().nodes()) {
          if (node.node_type != 14) continue;
          const auto boundary = openparasolid::TraverseFaceBoundary(bestModel.value(), node.id);
          if (!boundary.ok() || boundary.value().loops.empty()) continue;
          if (TessellateFace(bestModel.value(), boundary.value(), soup)) result.faces++;
          else result.skipped++;
        }
      }
    }
  }
  // Fallback path: when no single document could be chosen, merge as before.
  bool processedOne = false;
  if (soup.coords.empty())
  for (const auto& payload : extracted.payloads) {
    // Diagnostic: a container can hold several partitions; processing only the
    // first complete one shows whether merging them creates ghost geometry.
    if (processedOne && std::getenv("MESH_FIRST_PAYLOAD")) break;
    if (payload.kind != openswx::ParasolidPayloadKind::kTransmit &&
        payload.kind != openswx::ParasolidPayloadKind::kPartition) {
      continue;
    }
    const auto parsed = openparasolid::SchemaParser::Parse(payload.payload.data);
    if (!parsed.ok() || !parsed.value().complete) continue;
    const auto model = openparasolid::ModelBuilder::Build(parsed.value(), openparasolid::ModelOptions{});
    if (!model.ok()) continue;
    int totalPayloadFaces = 0;
    for (const auto& node : model.value().nodes()) {
      if (node.node_type == 14) totalPayloadFaces++;
    }
    if (const char* minFaces = std::getenv("MESH_MIN_FACES")) {
      if (totalPayloadFaces < std::atoi(minFaces)) continue;
    }
    processedOne = true;
    int payloadFaces = 0;
    for (const auto& node : model.value().nodes()) {
      if (node.node_type != 14) continue;
      payloadFaces++;
      const auto boundary = openparasolid::TraverseFaceBoundary(model.value(), node.id);
      if (!boundary.ok() || boundary.value().loops.empty()) continue;
      if (TessellateFace(model.value(), boundary.value(), soup)) result.faces++;
      else result.skipped++;
    }
    if (std::getenv("MESH_STATS")) {
      std::fprintf(stderr, "payload kind=%d faces=%d\n", static_cast<int>(payload.kind), payloadFaces);
    }
  }
  if (std::getenv("MESH_TRACE")) {
    std::fprintf(stderr, "soup coords=%zu faces=%d\n", soup.coords.size(), result.faces);
  }
  if (soup.coords.empty()) { result.error = "no triangles"; return result; }
  FILE* out = std::fopen(outputPath.c_str(), "wb");
  if (out == nullptr) { result.error = "open output"; return result; }
  const std::uint32_t triangles = static_cast<std::uint32_t>(soup.coords.size() / 9);
  std::fwrite("CVM1", 1, 4, out);
  std::fwrite(&triangles, sizeof(triangles), 1, out);
  std::fwrite(soup.coords.data(), sizeof(float), soup.coords.size(), out);
  std::fclose(out);
  result.triangles = static_cast<int>(triangles);
  result.ok = true;
  return result;
}

StepConversion ConvertPartToStep(const std::string& inputPath, const std::string& outputPath) {
  StepConversion result;
  const std::string path = inputPath;
  const auto inspected = openswx::InspectContainer(path);
  if (!inspected.ok()) { result.error = "container"; return result; }
  const auto extracted = openswx::ExtractParasolidStreams(inspected.value());
  Writer w;
  const int app = w.Add("APPLICATION_CONTEXT('automotive_design')");
  w.Add("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2003,#" + std::to_string(app) + ")");
  const int pc = w.Add("PRODUCT_CONTEXT('',#" + std::to_string(app) + ",'mechanical')");
  const int pdc = w.Add("PRODUCT_DEFINITION_CONTEXT('detailed design',#" + std::to_string(app) + ",'design')");
  const int mm = w.Add("(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))");
  const int rad = w.Add("(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))");
  const int sr = w.Add("(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())");
  const int unc = w.Add("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),#" + std::to_string(mm) + ",'distance_accuracy_value','Maximum model space distance between geometric entities at asserted connectivities')");
  const int geo = w.Add("(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#" + std::to_string(unc) + "))GLOBAL_UNIT_ASSIGNED_CONTEXT((#" + std::to_string(mm) + ",#" + std::to_string(rad) + ",#" + std::to_string(sr) + "))REPRESENTATION_CONTEXT('Context3D','3D'))");
  const std::string name = "Model";
  const int prod = w.Add("PRODUCT('" + name + "','" + name + "','',(#" + std::to_string(pc) + "))");
  const int pdf = w.Add("PRODUCT_DEFINITION_FORMATION('','',#" + std::to_string(prod) + ")");
  const int pd = w.Add("PRODUCT_DEFINITION('design','',#" + std::to_string(pdf) + ",#" + std::to_string(pdc) + ")");
  const int pds = w.Add("PRODUCT_DEFINITION_SHAPE('','',#" + std::to_string(pd) + ")");

  std::vector<int> items;
std::vector<std::pair<int, bool>> shells;
  int faces = 0, badSurface = 0, badCurve = 0, badFace = 0;
  int loftFaces = 0;
  int blendFaces = 0;
  std::map<int, int> surfaceTypes;
  // A container holds many transmit documents; only the largest is the body.
  const std::vector<uint8_t>* bestStepData = nullptr;
  int bestStepFaces = 0;
  int bestClosedStepFaces = 0;
  auto stepClosedTest = [](const openparasolid::Model& candidate) -> bool {
    std::map<unsigned, int> uses;
    for (const auto& node : candidate.nodes()) {
      if (node.node_type != 14) continue;
      const auto boundary = openparasolid::TraverseFaceBoundary(candidate, node.id);
      if (!boundary.ok()) return false;
      for (const auto& loop : boundary.value().loops) {
        for (const auto& fin : loop.fins) {
          if (fin.edge.value != 0) uses[fin.edge.value]++;
        }
      }
    }
    if (uses.empty()) return false;
    for (const auto& entry : uses) {
      if (entry.second != 2) return false;
    }
    return true;
  };
  for (const auto& payload : extracted.payloads) {
    if (payload.kind != openswx::ParasolidPayloadKind::kTransmit &&
        payload.kind != openswx::ParasolidPayloadKind::kPartition) {
      continue;
    }
    const auto scanParsed = openparasolid::SchemaParser::Parse(payload.payload.data);
    if (!scanParsed.ok() || !scanParsed.value().complete) continue;
    const auto scanModel = openparasolid::ModelBuilder::Build(scanParsed.value(), openparasolid::ModelOptions{});
    if (!scanModel.ok()) continue;
    int scanFaces = 0;
    for (const auto& node : scanModel.value().nodes()) {
      if (node.node_type == 14) scanFaces++;
    }
    const bool scanClosed = stepClosedTest(scanModel.value());
    if (scanClosed) {
      if (scanFaces > bestClosedStepFaces) {
        bestClosedStepFaces = scanFaces;
        bestStepData = &payload.payload.data;
      }
    } else if (bestClosedStepFaces == 0 && scanFaces > bestStepFaces) {
      bestStepFaces = scanFaces;
      bestStepData = &payload.payload.data;
    }
  }
  for (const auto& payload : extracted.payloads) {
    if (payload.kind != openswx::ParasolidPayloadKind::kTransmit &&
        payload.kind != openswx::ParasolidPayloadKind::kPartition) {
      continue;
    }
    if (bestStepData != nullptr && &payload.payload.data != bestStepData) continue;
    const auto parsed = openparasolid::SchemaParser::Parse(payload.payload.data);
    if (!parsed.ok() || !parsed.value().complete) continue;
    const auto model = openparasolid::ModelBuilder::Build(parsed.value(), openparasolid::ModelOptions{});
    if (!model.ok()) continue;
    std::vector<int> shellFaces;
    std::map<unsigned, int> edgeUse;
    for (const auto& node : model.value().nodes()) {
      if (node.node_type != 14) continue;
      const auto boundary = openparasolid::TraverseFaceBoundary(model.value(), node.id);
      if (!boundary.ok() || boundary.value().loops.empty()) { badFace++; continue; }
      const char* onlyEnv = std::getenv("WRITER_ONLY_FACE");
      if (onlyEnv) {
        static int seen = 0;
        const int want = std::atoi(onlyEnv);
        if (seen++ != want) continue;
      }
      if (const auto* surfaceNode = model.value().FindNode(boundary.value().surface)) {
        const int surfaceType = static_cast<int>(surfaceNode->node_type);
        surfaceTypes[surfaceType]++;
        if (surfaceType == 56) blendFaces++;
      }
      int surf = WriteSurface(w, model.value(), boundary.value().surface);
      if (surf == 0) {
        // Unrecoverable surface (nested blend or untyped generator): fall back
        // to a patch spanning the face's own boundary curves so nothing is lost.
        const int patch = LoftFallbackSurface(w, model.value(), boundary.value());
        if (patch != 0) loftFaces++;
        if (patch != 0) {
          surf = patch;
        } else {
          badSurface++;
          if (std::getenv("WRITER_DEBUG")) {
            const auto* surfaceNode = model.value().FindNode(boundary.value().surface);
            std::fprintf(stderr, "missing surface node %u type %d\n", boundary.value().surface.value,
                         surfaceNode ? static_cast<int>(surfaceNode->node_type) : -1);
          }
          continue;
        }
      }
      const auto& face = boundary.value();
      const bool sameSense = !(face.face_sense && *face.face_sense == '-');
      std::vector<int> bounds;
      bool ok = true;
      for (const auto& loop : face.loops) {
        struct BoundEdge { P3 a; P3 b; int curveId; bool forward; bool used; };
        std::vector<BoundEdge> boundEdges;
        for (const auto& fin : loop.fins) {
          const auto curveId0 = fin.fin_curve.value ? fin.fin_curve : fin.edge_curve;
          auto samples = std::getenv("WRITER_SIMPLE") ? std::vector<P3>{} : SampleCurve(model.value(), curveId0);
          P3 a{}, b{};
          const bool haveA = VertexPoint(model.value(), fin.start_vertex, a);
          const bool haveB = VertexPoint(model.value(), fin.end_vertex, b);
          if (samples.size() < 2) {
            if (!haveA || !haveB) {
              badCurve++;
              if (std::getenv("WRITER_DEBUG")) {
                const auto* curveNode = model.value().FindNode(curveId0);
                std::fprintf(stderr, "bad curve node %u type %d\n", curveId0.value,
                             curveNode ? static_cast<int>(curveNode->node_type) : -1);
              }
              ok = false;
              break;
            }
            samples = {a, b};
          }
          if (!haveA) a = samples.front();
          if (!haveB) b = samples.back();
          samples.front() = a;
          samples.back() = b;
          Simplify(samples, 0.00002);  // 0.02 mm
          const int curveId = PolylineCurve(w, samples);
          if (curveId == 0) { badCurve++; ok = false; break; }
          const bool forward = fin.sense == openparasolid::TopologySense::kForward;
          if (fin.edge.value != 0) edgeUse[fin.edge.value]++;
          boundEdges.push_back({a, b, curveId, forward, false});
        }
        // Chain the edges by their endpoints; raw fin order may zig-zag and
        // readers then trim the face into broken sheets.
        std::vector<int> oriented;
        P3 tail{};
        bool tailValid = false;
        while (oriented.size() < boundEdges.size()) {
          bool found = false;
          for (auto& e : boundEdges) {
            if (e.used) continue;
            bool forwardFit = !tailValid || Len(e.a, tail) < 1e-9;
            bool reverseFit = !tailValid || Len(e.b, tail) < 1e-9;
            if (!forwardFit && !reverseFit) continue;
            P3 start = forwardFit ? e.a : e.b;
            P3 end = forwardFit ? e.b : e.a;
            const int va = w.Add("VERTEX_POINT('',#" + std::to_string(w.Point(start)) + ")");
            const int vb = w.Add("VERTEX_POINT('',#" + std::to_string(w.Point(end)) + ")");
            const int edge = w.Add("EDGE_CURVE('',#" + std::to_string(va) + ",#" + std::to_string(vb) + ",#" + std::to_string(e.curveId) + "," + ((e.forward == forwardFit) ? ".T." : ".F.") + ")");
            oriented.push_back(w.Add("ORIENTED_EDGE('',*,*,#" + std::to_string(edge) + ",.T.)"));
            e.used = true;
            tail = end;
            tailValid = true;
            found = true;
            break;
          }
          if (!found) break;
        }
        if (!ok) break;
        if (oriented.empty()) { ok = false; break; }
        std::string list;
        for (size_t i = 0; i < oriented.size(); ++i) { if (i) list += ","; list += "#" + std::to_string(oriented[i]); }
        const int edgeLoop = w.Add("EDGE_LOOP('',(" + list + "))");
        bounds.push_back(w.Add("FACE_BOUND('',#" + std::to_string(edgeLoop) + ",.T.)"));
      }
      if (!ok || bounds.empty()) continue;
      std::string boundList;
      for (size_t i = 0; i < bounds.size(); ++i) { if (i) boundList += ","; boundList += "#" + std::to_string(bounds[i]); }
      shellFaces.push_back(w.Add("ADVANCED_FACE('',(" + boundList + "),#" + std::to_string(surf) + (sameSense ? ",.T.)" : ",.F.)")));
      faces++;
    }
    if (shellFaces.empty()) continue;
    std::string list;
    for (size_t i = 0; i < shellFaces.size(); ++i) { if (i) list += ","; list += "#" + std::to_string(shellFaces[i]); }
    // Two fins per edge means the shell is watertight; otherwise it must be
    // declared OPEN_SHELL, or readers reject the model as unorientable.
    bool closed = !edgeUse.empty();
    for (const auto& use : edgeUse) {
      if (use.second != 2) {
        closed = false;
        break;
      }
    }
    const int shell = w.Add(std::string(closed ? "CLOSED_SHELL" : "OPEN_SHELL") + "('',(" + list + "))");
    shells.push_back({shell, closed});
  }
  bool anyClosed = false;
  for (const auto& shell : shells) {
    if (shell.second) anyClosed = true;
  }
  for (const auto& shell : shells) {
    items.push_back(shell.second
                        ? w.Add("MANIFOLD_SOLID_BREP('solid',#" + std::to_string(shell.first) + ")")
                        : w.Add("SHELL_BASED_SURFACE_MODEL('sheet',(#" + std::to_string(shell.first) + "))"));
  }
  if (items.empty()) { result.error = "empty"; return result; }
  const int origin = w.Placement({0, 0, 0}, {0, 0, 1}, {1, 0, 0});
  std::string itemList;
  for (size_t i = 0; i < items.size(); ++i) { if (i) itemList += ","; itemList += "#" + std::to_string(items[i]); }
  const char* repName = anyClosed ? "ADVANCED_BREP_SHAPE_REPRESENTATION('',(#"
                                  : "GEOMETRICALLY_BOUNDED_SURFACE_SHAPE_REPRESENTATION('',(#";
  const int rep = w.Add(std::string(repName) + std::to_string(origin) + "," + itemList + "),#" + std::to_string(geo) + ")");
  w.Add("SHAPE_DEFINITION_REPRESENTATION(#" + std::to_string(pds) + ",#" + std::to_string(rep) + ")");

  std::string text = "ISO-10303-21;\nHEADER;\n";
  text += "FILE_DESCRIPTION(('native sheet bodies'),'2;1');\n";
  text += "FILE_NAME('model.step','',(''),(''),'Kantu','','');\n";
  text += "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n";
  for (const auto& line : w.lines) text += line + "\n";
  text += "ENDSEC;\nEND-ISO-10303-21;\n";
  FILE* file = std::fopen(outputPath.c_str(), "wb");
  if (file == nullptr) {
    result.error = "output";
    return result;
  }
  std::fwrite(text.data(), 1, text.size(), file);
  std::fclose(file);
  result.ok = true;
  if (std::getenv("WRITER_STATS")) {
    std::fprintf(stderr, "faces=%d loft=%d blend=%d missing=%d\n", faces, loftFaces, blendFaces, badSurface);
    for (const auto& entry : surfaceTypes) {
      std::fprintf(stderr, "  surfaceType %d : %d\n", entry.first, entry.second);
    }
  }
  result.faces = faces;
  result.missingSurfaces = badSurface;
  result.missingCurves = badCurve;
  return result;
}
}  // namespace cadviewer
