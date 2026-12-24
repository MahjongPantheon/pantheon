/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

//! Rust port of Skadi's four procedural declaration meshes. Vertices stay in
//! world space and use the same material properties, palettes and timelines.
type Vec3 = [f64; 3];
fn add(a: Vec3, b: Vec3) -> Vec3 {
  std::array::from_fn(|i| a[i] + b[i])
}
fn sub(a: Vec3, b: Vec3) -> Vec3 {
  std::array::from_fn(|i| a[i] - b[i])
}
fn mul(a: Vec3, s: f64) -> Vec3 {
  a.map(|v| v * s)
}
fn dot(a: Vec3, b: Vec3) -> f64 {
  a.iter().zip(b).map(|(a, b)| a * b).sum()
}
fn cross(a: Vec3, b: Vec3) -> Vec3 {
  [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}
fn norm(v: Vec3) -> Vec3 {
  let d = dot(v, v).sqrt();
  mul(v, 1. / if d == 0. { 1. } else { d })
}
use std::f64::consts::{PI, TAU};
fn clamp(v: f64) -> f64 {
  v.clamp(0., 1.)
}
fn smooth(v: f64) -> f64 {
  let v = clamp(v);
  v * v * (3. - 2. * v)
}
fn ease(v: f64) -> f64 {
  1. - (1. - clamp(v)).powi(3)
}
fn seed(i: usize) -> f64 {
  let x = ((i as f64) * 127.1 + 81.7).sin() * 43758.5453;
  x - x.floor()
}
fn polar(r: f64, a: f64, y: f64) -> Vec3 {
  [a.cos() * r, y, a.sin() * r]
}
fn turn(p: Vec3, a: f64) -> Vec3 {
  [
    p[0] * a.cos() - p[2] * a.sin(),
    p[1],
    p[0] * a.sin() + p[2] * a.cos(),
  ]
}
fn rgb(h: u32) -> Vec3 {
  [
    ((h >> 16) & 255) as f64 / 255.,
    ((h >> 8) & 255) as f64 / 255.,
    (h & 255) as f64 / 255.,
  ]
}
#[derive(Default)]
pub struct Geometry {
  pub opaque: Vec<f32>,
  pub glass: Vec<f32>,
  pub sorted: Vec<f32>,
  depths: Vec<f64>,
  order: Vec<usize>,
  pub eye: Vec3,
}
impl Geometry {
  #[allow(clippy::too_many_arguments)]
  fn tri(
    &mut self,
    points: [Vec3; 3],
    color: u32,
    alpha: f64,
    emission: f64,
    material: f64,
    opacity: Option<[f64; 3]>,
    normals: Option<[Vec3; 3]>,
  ) {
    if alpha <= 0.0001 {
      return;
    }
    let raw = cross(sub(points[1], points[0]), sub(points[2], points[0]));
    let normal = norm(raw);
    if dot(raw, raw).sqrt() < 1e-10 {
      return;
    }
    let glass = alpha < 0.999 || opacity.is_some();
    let target = if glass {
      &mut self.glass
    } else {
      &mut self.opaque
    };
    let col = rgb(color);
    if glass {
      let dir = norm(self.eye);
      self
        .depths
        .push(points.iter().map(|p| dot(*p, dir)).sum::<f64>() / 3.);
    }
    for (i, p) in points.into_iter().enumerate() {
      target.extend(p.map(|v| v as f32));
      target.extend(normals.map_or(normal, |n| n[i]).map(|v| v as f32));
      target.extend(col.map(|v| v as f32));
      target.extend([
        (alpha * opacity.map_or(1., |o| o[i])) as f32,
        emission as f32,
        material as f32,
      ]);
    }
  }
  fn quad(&mut self, p: [Vec3; 4], color: u32, alpha: f64, emission: f64, material: f64) {
    self.tri(
      [p[0], p[1], p[2]],
      color,
      alpha,
      emission,
      material,
      None,
      None,
    );
    self.tri(
      [p[0], p[2], p[3]],
      color,
      alpha,
      emission,
      material,
      None,
      None,
    );
  }
  fn line(&mut self, p: &[Vec3], width: f64, color: u32, alpha: f64, horizontal: bool) {
    let mut previous = None;
    let opacity = [0., 1., 1., 0.];
    for (i, &point) in p.iter().enumerate() {
      let tangent = norm(sub(p[(i + 1).min(p.len() - 1)], p[i.saturating_sub(1)]));
      let mut side = norm(cross(
        tangent,
        if horizontal {
          [0., 1., 0.]
        } else {
          norm(sub(self.eye, point))
        },
      ));
      if dot(side, side) < 0.01 {
        side = [1., 0., 0.];
      }
      let edges = [-1., -0.22, 0.22, 1.].map(|s| add(point, mul(side, width * s / 2.)));
      if let Some(prev) = previous {
        let prev: [Vec3; 4] = prev;
        for k in 0..3 {
          self.tri(
            [prev[k], edges[k], edges[k + 1]],
            color,
            alpha,
            1.,
            0.,
            Some([opacity[k], opacity[k], opacity[k + 1]]),
            None,
          );
          self.tri(
            [prev[k], edges[k + 1], prev[k + 1]],
            color,
            alpha,
            1.,
            0.,
            Some([opacity[k], opacity[k + 1], opacity[k + 1]]),
            None,
          );
        }
      }
      previous = Some(edges);
    }
  }
  #[allow(clippy::too_many_arguments)]
  fn arc(
    &mut self,
    r: f64,
    start: f64,
    len: f64,
    y: f64,
    col: u32,
    width: f64,
    alpha: f64,
    angle: f64,
  ) {
    let count = (len.abs() * 11.).ceil().max(8.) as usize;
    let p: Vec<_> = (0..=count)
      .map(|i| turn(polar(r, start + len * i as f64 / count as f64, y), angle))
      .collect();
    self.line(&p, width, col, alpha, true);
  }
  #[allow(clippy::too_many_arguments)]
  fn surface(
    &mut self,
    point: impl Fn(f64, f64) -> Vec3,
    rows: usize,
    cols: usize,
    col: u32,
    alpha: f64,
    em: f64,
    mat: f64,
    opacity: impl Fn(f64, f64) -> f64,
  ) {
    let points: Vec<_> = (0..=rows)
      .flat_map(|i| (0..=cols).map(move |j| (i, j)))
      .map(|(i, j)| {
        let (u, v) = (i as f64 / rows as f64, j as f64 / cols as f64);
        let du = sub(point(clamp(u + 0.002), v), point(clamp(u - 0.002), v));
        let dv = sub(point(u, clamp(v + 0.002)), point(u, clamp(v - 0.002)));
        let n = norm(cross(du, dv));
        (
          point(u, v),
          if dot(n, n) > 0.25 { n } else { [0., -1., 0.] },
          opacity(u, v),
        )
      })
      .collect();
    for i in 0..rows {
      for j in 0..cols {
        let a = points[i * (cols + 1) + j];
        let b = points[(i + 1) * (cols + 1) + j];
        let c = points[(i + 1) * (cols + 1) + j + 1];
        let d = points[i * (cols + 1) + j + 1];
        self.tri(
          [a.0, b.0, c.0],
          col,
          alpha,
          em,
          mat,
          Some([a.2, b.2, c.2]),
          Some([a.1, b.1, c.1]),
        );
        self.tri(
          [a.0, c.0, d.0],
          col,
          alpha,
          em,
          mat,
          Some([a.2, c.2, d.2]),
          Some([a.1, c.1, d.1]),
        );
      }
    }
  }
  fn light(&mut self, p: Vec3, r: f64, col: u32, alpha: f64) {
    self.line(
      &[add(p, [-r, 0., 0.]), p, add(p, [r, 0., 0.])],
      r * 0.55,
      col,
      alpha,
      false,
    );
    self.line(
      &[add(p, [0., -r * 1.7, 0.]), p, add(p, [0., r * 1.7, 0.])],
      r * 0.5,
      col,
      alpha,
      false,
    );
  }
  fn disc(&mut self, r: f64, y: f64, col: u32, alpha: f64) {
    let rings = [0., 0.22, 0.62, 1.];
    let opacity = [1., 0.7, 0.12, 0.];
    for ring in 0..3 {
      for i in 0..24 {
        let (a, b) = (i as f64 * TAU / 24., (i + 1) as f64 * TAU / 24.);
        let p = polar(r * rings[ring], a, y);
        let q = polar(r * rings[ring + 1], a, y);
        let r = polar(r * rings[ring + 1], b, y);
        let s = polar(rings[ring] * r[0].hypot(r[2]) / rings[ring + 1], b, y);
        self.tri(
          [p, q, r],
          col,
          alpha,
          1.,
          0.,
          Some([opacity[ring], opacity[ring + 1], opacity[ring + 1]]),
          None,
        );
        self.tri(
          [p, r, s],
          col,
          alpha,
          1.,
          0.,
          Some([opacity[ring], opacity[ring + 1], opacity[ring]]),
          None,
        );
      }
    }
  }
  fn pulse(&mut self, t: f64, born: f64, duration: f64, col: u32, alpha: f64) {
    let age = (t - born) / duration;
    if age <= 0. || age >= 1. {
      return;
    }
    self.arc(
      0.84 + ease(age) * 0.88,
      0.,
      TAU,
      0.018,
      col,
      0.072 - age * 0.045,
      alpha * (PI * age).sin() * (1. - age * 0.6),
      0.,
    );
  }
  #[allow(clippy::too_many_arguments)]
  fn metal(&mut self, r: f64, width: f64, start: f64, len: f64, angle: f64, col: u32, alpha: f64) {
    let sections: Vec<_> = (0..=64)
      .map(|i| {
        let u = i as f64 / 64.;
        let a = start + len * u;
        let taper = (PI * u).sin().max(0.).powf(0.65);
        [
          turn(polar(r - width * taper, a, 0.033), angle),
          turn(
            polar(r - width * taper * 0.66, a, 0.033 + 0.065 * taper),
            angle,
          ),
          turn(
            polar(r + width * taper * 0.66, a, 0.033 + 0.065 * taper),
            angle,
          ),
          turn(polar(r + width * taper, a, 0.033), angle),
        ]
      })
      .collect();
    for i in 0..64 {
      for j in 0..3 {
        self.quad(
          [
            sections[i][j],
            sections[i + 1][j],
            sections[i + 1][j + 1],
            sections[i][j + 1],
          ],
          col,
          alpha,
          0.05,
          3.,
        );
      }
    }
    self.line(
      &sections.iter().map(|s| s[2]).collect::<Vec<_>>(),
      0.018,
      0xf2d9a9,
      alpha * 0.65,
      true,
    );
  }
  fn gem(&mut self, c: Vec3, r: f64, rotation: f64, col: u32, alpha: f64) {
    let h = 0.105;
    let waist: Vec<_> = (0..6)
      .map(|i| add(c, polar(r, rotation + i as f64 * TAU / 6., 0.)))
      .collect();
    let crown: Vec<_> = (0..6)
      .map(|i| add(c, polar(r * 0.58, rotation + i as f64 * TAU / 6., h * 0.47)))
      .collect();
    for i in 0..6 {
      let j = (i + 1) % 6;
      self.tri(
        [add(c, [0., -h * 0.64, 0.]), waist[j], waist[i]],
        col,
        alpha * 0.85,
        0.02,
        1.,
        None,
        None,
      );
      self.quad(
        [waist[i], waist[j], crown[j], crown[i]],
        col,
        alpha,
        0.02,
        1.,
      );
      self.tri(
        [crown[i], crown[j], add(c, [0., h * 0.58, 0.])],
        col,
        alpha,
        0.02,
        1.,
        None,
        None,
      );
    }
  }
  pub fn build(&mut self, style: &str, t: f64, eye: Vec3) {
    self.eye = eye;
    self.opaque.clear();
    self.glass.clear();
    self.depths.clear();
    self.order.clear();
    self.sorted.clear();
    let t = clamp(t);
    let fade = smooth(t / 0.11) * (1. - smooth((t - 0.73) / 0.27));
    if t > 0. && t < 1. {
      match style {
        "moon" => self.moon(t, fade),
        "seal" => self.seal(t, fade),
        "gravity" => self.gravity(t, fade),
        _ => self.aurora(t, fade),
      }
    }
    self.order.extend(0..self.depths.len());
    self
      .order
      .sort_by(|&a, &b| self.depths[a].total_cmp(&self.depths[b]));
    for &idx in &self.order {
      self
        .sorted
        .extend_from_slice(&self.glass[idx * 36..idx * 36 + 36]);
    }
  }
  fn aurora(&mut self, t: f64, fade: f64) {
    for layer in 0..2 {
      let l = layer as f64;
      let angle = l * 2.7 + smooth((t - 0.04) / 0.92) * if layer == 1 { -1.7 } else { 1.5 };
      let point = |u: f64, v: f64| {
        let a = angle + u * 4.7;
        let wave = (u * 7. - t * 3. + l).sin();
        let r = 1.19 + 0.18 * (u * 5. + l).sin() + 0.07 * (v * 4. + u * 8. - t * 2.).sin();
        let h = (0.32 + 0.26 * wave * wave) * (PI * u).sin().max(0.).powf(0.6);
        polar(r, a + 0.04 * (v * 3. + t).sin(), 0.045 + v * h)
      };
      self.surface(
        point,
        48,
        5,
        if layer == 1 { 0xadacd9 } else { 0x9dd7c1 },
        fade * 0.48,
        0.8,
        4.,
        |u, v| (PI * u).sin().max(0.).powf(0.8) * (PI * v).sin().max(0.).powf(0.8),
      );
      self.line(
        &(0..46)
          .map(|i| point(i as f64 / 45., 0.8))
          .collect::<Vec<_>>(),
        0.02,
        if layer == 1 { 0xc7bfe3 } else { 0xc0e8d6 },
        fade * 0.18,
        false,
      );
    }
    for i in 0..6 {
      let a = i as f64 * TAU / 6. + t * 0.55;
      self.light(
        polar(
          1.48 + 0.1 * seed(i + 10),
          a,
          0.13 + 0.17 * (t * 2. + i as f64).sin().powi(2),
        ),
        0.023,
        0xc9e8dc,
        fade * 0.56,
      );
    }
  }
  fn seal(&mut self, t: f64, fade: f64) {
    let reveal = smooth((t - 0.025) / 0.29);
    let spin = smooth((t - 0.3) / 0.68) * 1.15;
    let hit = (-((t - 0.315) / 0.075).powi(2)).exp();
    if reveal <= 0. {
      return;
    }
    self.disc(1.7, 0.008, 0x9e7bd5, fade * (0.09 + hit * 0.16));
    for (r, start, speed, width, strength) in [
      (1.63, -0.8, 1., 0.075, 0.95),
      (1.32, 0.6, -0.65, 0.029, 0.72),
      (1.04, -1.6, 0.4, 0.052, 0.85),
    ] {
      self.arc(
        r,
        start,
        TAU * reveal,
        0.03,
        0xc6a9f2,
        width,
        fade * strength,
        spin * speed,
      );
      if r != 1.32 {
        self.arc(
          r,
          start,
          TAU * reveal,
          0.032,
          0xeee0ff,
          0.014,
          fade * 0.7,
          spin * speed,
        );
      }
    }
    for i in 0..16 {
      let lit = smooth((t - 0.11 - i as f64 * 0.009) / 0.1);
      if lit <= 0. {
        continue;
      }
      let a = i as f64 * TAU / 16. + spin;
      let c = polar(1.47, a, 0.033);
      let radial = polar(1., a, 0.);
      let tangent = polar(1., a + PI / 2., 0.);
      let p = |x, y| add(c, add(mul(tangent, x), mul(radial, y)));
      let path = match i % 4 {
        0 => vec![
          p(-0.045, -0.07),
          p(-0.045, 0.07),
          p(0.045, 0.07),
          p(0.045, -0.07),
        ],
        1 => vec![
          p(-0.055, -0.055),
          p(0., 0.075),
          p(0.055, -0.055),
          p(0., -0.02),
          p(-0.055, -0.055),
        ],
        2 => vec![p(-0.055, 0.05), p(0.055, 0.05), p(0., 0.05), p(0., -0.07)],
        _ => vec![
          p(-0.04, -0.065),
          p(0.04, 0.065),
          p(-0.04, 0.065),
          p(0.04, -0.065),
        ],
      };
      self.line(
        &path,
        0.028,
        if i % 3 > 0 { 0xd9bff6 } else { 0xf1dbfb },
        fade * lit * 0.82,
        true,
      );
    }
    for i in 0..6 {
      let a = i as f64 * TAU / 6. - spin * 0.5;
      self.line(
        &[polar(1.03, a, 0.027), polar(1.29, a, 0.027)],
        0.018,
        0xb39bdf,
        fade * 0.4 * reveal,
        true,
      );
      let age = clamp((t - 0.21 - i as f64 * 0.012) / 0.35);
      let h = (PI * age).sin() * 0.55;
      self.line(
        &[polar(1.28, a, 0.045), polar(1.28, a, 0.045 + h)],
        0.035,
        0xc5b7f4,
        fade * (PI * age).sin() * 0.48,
        false,
      );
      if age > 0. && age < 1. {
        self.light(
          polar(1.28, a, 0.055 + h),
          0.025,
          0xeee1ff,
          fade * (PI * age).sin() * 0.6,
        );
      }
    }
    self.pulse(t, 0.28, 0.5, 0xd4bbf7, fade * 0.62);
    self.light(
      turn(polar(1.63, -0.8 + TAU * reveal, 0.045), spin),
      0.05,
      0xf6e8ff,
      fade * (0.5 + hit * 0.4),
    );
  }
  fn gravity(&mut self, t: f64, fade: f64) {
    let form = smooth((t - 0.025) / 0.23);
    let collapse = smooth((t - 0.7) / 0.25);
    let spin = t * t * 10.;
    if form <= 0. {
      return;
    }
    self.disc(1.05, 0.009, 0x241638, fade * form * 0.72);
    self.surface(
      |u, v| {
        let a = u * TAU + spin + v * 0.32;
        let r = (0.88 + (0.73 - collapse * 0.48) * v) * (0.8 + 0.2 * form);
        let h = 0.1 + a.sin() * 0.075 + (PI * v).sin() * (0.12 + 0.035 * (a * 3. - t * 4.).sin());
        polar(r, a, h * (1. - collapse * 0.8))
      },
      72,
      6,
      0x9585e8,
      fade * form * 0.76,
      0.9,
      6.,
      |_, v| (PI * v).sin().max(0.).powf(0.55),
    );
    for lane in 0..3 {
      let radius = 1.02 + lane as f64 * 0.23 - collapse * 0.27;
      let points: Vec<_> = (0..44)
        .map(|i| {
          let u = i as f64 / 43.;
          let a = spin * if lane == 1 { -0.58 } else { 0.7 } + lane as f64 * 2.2 + u * 3.8;
          polar(radius + 0.025 * (u * 7.).sin(), a, 0.12 + 0.075 * a.sin())
        })
        .collect();
      self.line(
        &points,
        if lane == 1 { 0.075 } else { 0.035 },
        if lane == 1 { 0xc8b1fa } else { 0x92b8ef },
        fade * form * if lane == 1 { 0.8 } else { 0.55 },
        false,
      );
    }
    for i in 0..8 {
      let born = 0.1 + seed(i + 45) * 0.19;
      let age = clamp((t - born) / 0.52);
      if t <= born || age >= 1. {
        continue;
      }
      let a = i as f64 * 2.4 + age * age * 5. + spin * 0.15;
      let p = polar(1.61 - 0.71 * ease(age), a, 0.09 + 0.24 * (1. - age));
      self.gem(
        p,
        0.035 + seed(i + 3) * 0.025,
        a + age * 2.,
        if i % 2 > 0 { 0xbcb1e9 } else { 0x92b8e4 },
        fade * (age * PI).sin() * 0.8,
      );
    }
    self.pulse(t, 0.74, 0.255, 0xb4a1ef, 0.75);
  }
  fn moon(&mut self, t: f64, fade: f64) {
    let reveal = smooth((t - 0.025) / 0.32);
    let drift = smooth(t) * 0.8;
    for i in 0..3 {
      let i = i as f64;
      self.metal(
        1.18 + i * 0.17,
        (0.09 - i * 0.022) * reveal,
        i * 2.2,
        (2.1 - i * 0.2) * reveal,
        drift,
        if i > 0. { 0xbacfe0 } else { 0xf2e7c9 },
        fade * (0.88 - i * 0.12),
      );
    }
    for i in 0..2 {
      let radius = 1.45 + i as f64 * 0.12;
      let angle = i as f64 * 3.2 - drift;
      let len = 2.5 * reveal;
      let point = |u: f64, v: f64| {
        let taper = (PI * u).sin().max(0.).powf(0.7);
        let width = (0.065 + 0.035 * (u * 7. + t).sin()) * taper;
        polar(
          radius + (v * 2. - 1.) * width,
          angle + u * len,
          0.035 + taper * 0.1 * (v * PI).sin(),
        )
      };
      self.surface(point, 28, 3, 0xd7f0f8, fade * 0.48, 0.95, 0., |u, v| {
        (PI * u).sin().max(0.).powf(0.45) * (PI * v).sin().max(0.).powf(0.5)
      });
      self.line(
        &(0..30)
          .map(|i| point(i as f64 / 29., 0.5))
          .collect::<Vec<_>>(),
        0.03,
        0xedfaff,
        fade * 0.48 * 0.8,
        false,
      );
    }
    for i in 0..9 {
      let a = i as f64 * 2.4 - drift * 0.5;
      let age = clamp((t - 0.08 - seed(i + 63) * 0.14) / 0.75);
      self.light(
        polar(1.48 + 0.13 * seed(i), a, 0.08 + 0.25 * (age * PI).sin()),
        if i % 3 > 0 { 0.025 } else { 0.05 },
        0xe8f3f5,
        fade * (age * PI).sin() * 0.75,
      );
    }
    self.pulse(t, 0.2, 0.65, 0xd0e8ee, fade * 0.42);
  }
}
pub fn duration(style: &str) -> f64 {
  match style {
    "moon" => 1900.,
    "seal" => 1550.,
    "gravity" => 2600.,
    _ => 2400.,
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn all_styles_have_real_depth_and_finite_triangles() {
    let mut g = Geometry::default();
    for style in ["moon", "seal", "aurora", "gravity"] {
      g.build(style, 0.43, [0., 5.8, 7.2]);
      assert!(!g.sorted.is_empty());
      assert_eq!(g.sorted.len() % 36, 0);
      assert!(g.sorted.iter().all(|n| n.is_finite()));
      let heights: Vec<_> = g.sorted.chunks_exact(12).map(|v| v[1]).collect();
      let min = heights.iter().copied().fold(f32::INFINITY, f32::min);
      let max = heights.iter().copied().fold(f32::NEG_INFINITY, f32::max);
      assert!(max - min > 0.05, "{style}");
      g.build(style, 1., [0., 5.8, 7.2]);
      assert!(g.sorted.is_empty());
    }
  }
}

pub struct Gpu {
  program: crate::render::Program,
  vao: web_sys::WebGlVertexArrayObject,
  buffer: web_sys::WebGlBuffer,
  geometry: Geometry,
  capacity: usize,
  pub triangles: usize,
  pub bloom: crate::bloom::Bloom,
}
impl Gpu {
  pub fn new(g: &web_sys::WebGl2RenderingContext) -> Result<Self, wasm_bindgen::JsValue> {
    use web_sys::WebGl2RenderingContext as Gl;
    let program =
      crate::render::program(g, include_str!("effect.vert"), include_str!("effect.frag"))?;
    let vao = g.create_vertex_array().ok_or("Effect VAO")?;
    g.bind_vertex_array(Some(&vao));
    let buffer = g.create_buffer().ok_or("Effect vertices")?;
    g.bind_buffer(Gl::ARRAY_BUFFER, Some(&buffer));
    for (i, size, offset) in [(0, 3, 0), (1, 3, 12), (2, 4, 24), (3, 2, 40)] {
      g.enable_vertex_attrib_array(i);
      g.vertex_attrib_pointer_with_i32(i, size, Gl::FLOAT, false, 48, offset);
    }
    Ok(Self {
      program,
      vao,
      buffer,
      geometry: Geometry::default(),
      capacity: 0,
      triangles: 0,
      bloom: crate::bloom::Bloom::new(g)?,
    })
  }
  pub fn render(
    &mut self,
    g: &web_sys::WebGl2RenderingContext,
    style: &str,
    t: f64,
    anchor: crate::math::Vec3,
    width: f64,
  ) {
    use web_sys::WebGl2RenderingContext as Gl;
    let world = crate::math::trs(anchor, [0.; 3], [width as f32; 3]);
    let camera = crate::math::camera();
    let eye = crate::math::transform_number(
      crate::math::inverse_affine(world),
      [camera[12] as f64, camera[13] as f64, camera[14] as f64],
    );
    self.geometry.build(style, t, eye);
    let eye = eye.map(|v| v as f32);
    g.use_program(Some(&self.program));
    g.bind_vertex_array(Some(&self.vao));
    g.bind_buffer(Gl::ARRAY_BUFFER, Some(&self.buffer));
    let matrix = crate::math::mul(crate::math::vp(), world);
    g.uniform_matrix4fv_with_f32_array(
      self.program.location(g, "worldViewProjection").as_ref(),
      false,
      &matrix,
    );
    g.uniform3fv_with_f32_array(self.program.location(g, "uEye").as_ref(), &eye);
    g.uniform3fv_with_f32_array(
      self.program.location(g, "uAccent").as_ref(),
      &[0.65, 0.6, 0.8],
    );
    g.uniform1f(self.program.location(g, "uLight").as_ref(), 0.3);
    g.uniform1f(self.program.location(g, "uTime").as_ref(), t as f32);
    g.uniform1f(self.program.location(g, "uBloomPass").as_ref(), 0.);
    g.enable(Gl::BLEND);
    g.enable(Gl::DEPTH_TEST);
    g.disable(Gl::CULL_FACE);
    g.blend_func_separate(
      Gl::SRC_ALPHA,
      Gl::ONE_MINUS_SRC_ALPHA,
      Gl::ONE,
      Gl::ONE_MINUS_SRC_ALPHA,
    );
    self.triangles = (self.geometry.opaque.len() + self.geometry.sorted.len()) / 36;
    for (transparent, data) in [
      (false, self.geometry.opaque.as_slice()),
      (true, self.geometry.sorted.as_slice()),
    ] {
      if data.is_empty() {
        continue;
      }
      if data.len() > self.capacity {
        self.capacity = data.len().next_power_of_two();
        g.buffer_data_with_i32(
          Gl::ARRAY_BUFFER,
          (self.capacity * 4) as i32,
          Gl::DYNAMIC_DRAW,
        );
      }
      unsafe {
        g.buffer_sub_data_with_i32_and_array_buffer_view(
          Gl::ARRAY_BUFFER,
          0,
          &js_sys::Float32Array::view(data),
        );
      }
      g.uniform1f(self.program.location(g, "uBloomPass").as_ref(), 0.);
      g.depth_mask(!transparent);
      g.draw_arrays(Gl::TRIANGLES, 0, (data.len() / 12) as i32);
      self.bloom.bind(g);
      g.uniform1f(self.program.location(g, "uBloomPass").as_ref(), 1.);
      g.draw_arrays(Gl::TRIANGLES, 0, (data.len() / 12) as i32);
      self.bloom.unbind(g);
    }
    g.depth_mask(true);
  }
}

#[test]
fn compare_original_effect_geometry() {
  use crate::model::Data;
  let cases: serde_json::Value =
    serde_json::from_slice(include_bytes!("../tests/fixtures/declaration-effects.json")).unwrap();
  let mut g = Geometry::default();
  for case in cases.list() {
    g.build(
      case["style"].s(),
      case["t"].as_f64().unwrap(),
      [0., 5.8, 7.2],
    );
    for (name, data) in [("opaque", &g.opaque), ("translucent", &g.sorted)] {
      let expected = &case[name];
      assert_eq!(
        data.len() / 12,
        expected["vertices"].n() as usize,
        "{} {} {name} vertices",
        case["style"],
        case["t"]
      );
      if data.is_empty() {
        assert_eq!(expected["vertices"].n(), 0);
        continue;
      }
      for axis in 0..3 {
        let min = data
          .chunks_exact(12)
          .map(|p| p[axis])
          .fold(f32::INFINITY, f32::min);
        let max = data
          .chunks_exact(12)
          .map(|p| p[axis])
          .fold(f32::NEG_INFINITY, f32::max);
        for (i, value) in [min, max].into_iter().enumerate() {
          assert!(
            (value - expected["bounds"][axis][i].as_f64().unwrap() as f32).abs() < 0.00005,
            "{} {} {name} axis {axis} {i}: {value} vs {}",
            case["style"],
            case["t"],
            expected["bounds"][axis][i]
          );
        }
      }
      let alpha: f64 = data.chunks_exact(12).map(|v| v[9] as f64).sum();
      let reference = expected["alpha"].as_f64().unwrap();
      assert!(
        (alpha - reference).abs() < reference * 0.0001 + 0.001,
        "{} {} {name} alpha {alpha} vs {reference}",
        case["style"],
        case["t"]
      );
    }
  }
}
