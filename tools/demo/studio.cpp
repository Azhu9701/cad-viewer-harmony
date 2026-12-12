// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Azhu9701
// Orthographic studio renderer. Camera coordinates have +Y up and +Z towards the eye.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace {
struct Vec {
    float x, y, z;
    Vec operator+(Vec b) const { return {x+b.x, y+b.y, z+b.z}; }
    Vec operator-(Vec b) const { return {x-b.x, y-b.y, z-b.z}; }
    Vec operator*(float k) const { return {x*k, y*k, z*k}; }
    float dot(Vec b) const { return x*b.x + y*b.y + z*b.z; }
    Vec unit() const { return *this * (1.f / std::sqrt(dot(*this))); }
};

constexpr float farPlane = -1.e8f;
struct Sample {
    float depth = farPlane;
    Vec normal{};
    uint32_t finish = 0;  // high byte = link ID, low three bytes = sRGB material
};

float clamp(float x) { return std::clamp(x, 0.f, 1.f); }
float smooth(float x) { x = clamp(x); return x*x*(3 - 2*x); }
float det(Vec a, Vec b) { return a.x*b.y - b.x*a.y; }

void draw(const Vec *p, const Vec *n, uint32_t finish, int width, int height, Sample *samples) {
    Vec u = p[1]-p[0], v = p[2]-p[0];
    float area = det(u, v);
    // Screen Y increases down. Visible, outward-facing triangles are clockwise here.
    if (area >= -1.e-7f) return;
    int xmin = std::max(0, int(std::min({p[0].x, p[1].x, p[2].x})));
    int xmax = std::min(width-1, int(std::max({p[0].x, p[1].x, p[2].x})));
    int ymin = std::max(0, int(std::min({p[0].y, p[1].y, p[2].y})));
    int ymax = std::min(height-1, int(std::max({p[0].y, p[1].y, p[2].y})));
    for (int y = ymin; y <= ymax; ++y) {
        for (int x = xmin; x <= xmax; ++x) {
            Vec t = Vec{x+.5f, y+.5f, 0} - p[0];
            float a = det(t, v)/area, b = det(u, t)/area, c = 1-a-b;
            if (std::min({a,b,c}) < -1.e-5f) continue;
            auto &s = samples[y*width + x];
            float z = p[0].z + u.z*a + v.z*b;
            if (z <= s.depth) continue;
            s = {z, (n[0]*c + n[1]*a + n[2]*b).unit(), finish};
        }
    }
}

// Two narrow strip lights and a wide overhead diffuser on the reflective shells.
Vec light(Vec n, uint32_t finish, float ao, float ink) {
    uint32_t rgb = finish & 0xffffff;
    Vec base{float(rgb >> 16), float((rgb >> 8) & 255), float(rgb & 255)};
    if (rgb == 0x67fff0) return base;
    float key = n.dot({-.474f, .721f, .505f});
    float fill = n.dot({.819f, .071f, .57f});
    float shade = .554f + .124f*n.y + .43f*smooth((key+.25f)*.93f) + .16f*clamp(fill);
    float fresnel = std::pow(1-clamp(n.z), 3.f);
    Vec r = n*(2*n.z) - Vec{0,0,1};
    float left = smooth((r.dot({-.815f, .31f, .488f})-.86f)*8);
    float strip = smooth((r.x-.78f)*5) * smooth((.84f-std::abs(r.y))*4);
    float top = smooth((r.y-.59f)*3)*smooth((r.z+.49f)*2);
    bool dark = base.x < 130;
    float gloss = (dark ? 1.f : .76f) * (left*46 + strip*62 + top*50 + fresnel*50);
    Vec color = base*shade + Vec{.92f, .987f, 1.f}*gloss;
    // A faint cool bounce keeps shadow detail on graphite surfaces.
    color = color*(1-.75f*ao) + Vec{2,5,7}*(1-shade*.78f);
    return color*(1-ink) + Vec{22,42,53}*ink;
}

struct Tap { int x, y; float r2, weight; };
std::vector<Tap> kernel(int ss) {
    std::vector<Tap> taps;
    float radius = 2.5f*ss;
    for (int j = 0; j < 5; ++j) {
        for (int i = 0; i < 10; ++i) {
            float a = .62831853f*i + j*.851f;
            int x = int(std::round(std::cos(a)*radius));
            int y = int(std::round(std::sin(a)*radius));
            taps.push_back({x,y,float(x*x+y*y),(1.4f-.2f*j)/50.f});
        }
        radius *= 1.87f;
    }
    return taps;
}
}  // namespace

extern "C" void studio(int width, int height, int ss, int triangles, const Vec *p,
                       const Vec *n, const uint32_t *finish, uint8_t *rgba, uint8_t *ids) {
    std::vector<Sample> samples(width*height);
    for (int i = 0; i < triangles; ++i)
        draw(p+3*i, n+3*i, finish[i], width, height, samples.data());
    auto taps = kernel(ss);
    for (int y = 0; y < height; ++y) {
        for (int x = 0; x < width; ++x) {
            int index = y*width + x;
            auto s = samples[index];
            if (!s.finish) continue;
            // Use actual frontmost part IDs to validate the SVG callout targets.
            ids[index] = uint8_t(s.finish >> 24);
            float ink = 0, ao = 0;
            for (int dy = -1; dy <= 1; ++dy) for (int dx = -1; dx <= 1; ++dx) {
                if (!dx && !dy) continue;
                int u = x+dx*ss, v = y+dy*ss;
                if (u < 0 || u >= width || v < 0 || v >= height) continue;
                const auto &t = samples[v*width + u];
                if (!t.finish) ink = std::max(ink, .89f);
                else if (t.depth < s.depth - ss*4.5f) ink = std::max(ink, .55f);
                else if ((t.finish >> 24) != (s.finish >> 24)) ink = std::max(ink, .38f);
            }
            for (auto q : taps) {
                int u = x+q.x, v = y+q.y;
                if (u < 0 || u >= width || v < 0 || v >= height) continue;
                float dz = samples[v*width + u].depth - s.depth;
                if (std::abs(dz) > ss*70) continue;
                float heightAbovePlane = s.normal.dot({float(q.x), -float(q.y), dz});
                float horizon = heightAbovePlane/std::sqrt(q.r2+dz*dz);
                ao += q.weight*clamp((horizon-.065f)*1.3f)*clamp(1-std::abs(dz)/(ss*74));
            }
            auto lit = light(s.normal, s.finish, ao, ink);
            auto *pixel = rgba + index*4;
            pixel[0] = uint8_t(std::clamp(lit.x + .5f, 0.f, 255.f));
            pixel[1] = uint8_t(std::clamp(lit.y + .5f, 0.f, 255.f));
            pixel[2] = uint8_t(std::clamp(lit.z + .5f, 0.f, 255.f));
            pixel[3] = 255;
        }
    }
}
