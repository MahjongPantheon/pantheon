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

//! The fixed Skadi camera and rigid transforms, in Babylon's left-handed world.
pub type Vec3 = [f32; 3];
pub type Mat4 = [f32; 16];
pub const ID: Mat4 = [
  1., 0., 0., 0., 0., 1., 0., 0., 0., 0., 1., 0., 0., 0., 0., 1.,
];
pub fn add(a: Vec3, b: Vec3) -> Vec3 {
  std::array::from_fn(|i| a[i] + b[i])
}
pub fn sub(a: Vec3, b: Vec3) -> Vec3 {
  std::array::from_fn(|i| a[i] - b[i])
}
pub fn scale(a: Vec3, s: f32) -> Vec3 {
  a.map(|v| v * s)
}
pub fn dot(a: Vec3, b: Vec3) -> f32 {
  a.iter().zip(b).map(|(a, b)| a * b).sum()
}
pub fn norm(v: Vec3) -> Vec3 {
  scale(v, 1. / dot(v, v).sqrt().max(1e-10))
}
pub fn mul(a: Mat4, b: Mat4) -> Mat4 {
  std::array::from_fn(|i| {
    (0..4)
      .map(|k| a[i % 4 + k * 4] as f64 * b[i / 4 * 4 + k] as f64)
      .sum::<f64>() as f32
  })
}
pub fn transform(m: Mat4, p: Vec3) -> Vec3 {
  std::array::from_fn(|i| m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i])
}
/// Keep CPU artwork coordinates in Number precision, as in the reference.
pub fn transform_number(m: Mat4, p: [f64; 3]) -> [f64; 3] {
  std::array::from_fn(|i| {
    m[i] as f64 * p[0] + m[4 + i] as f64 * p[1] + m[8 + i] as f64 * p[2] + m[12 + i] as f64
  })
}
pub fn inverse_affine(m: Mat4) -> Mat4 {
  // The authored camera's matrix is Float32; its inverse is computed in Number
  // precision before uploading the next Float32 matrix, as in the source client.
  let a = [m[0] as f64, m[1] as f64, m[2] as f64];
  let b = [m[4] as f64, m[5] as f64, m[6] as f64];
  let c = [m[8] as f64, m[9] as f64, m[10] as f64];
  let cross = |a: [f64; 3], b: [f64; 3]| {
    [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ]
  };
  let dot = |a: [f64; 3], b: [f64; 3]| a.into_iter().zip(b).map(|(a, b)| a * b).sum::<f64>();
  let det = dot(a, cross(b, c));
  let rows = [cross(b, c), cross(c, a), cross(a, b)].map(|row| row.map(|v| v / det));
  let p = [m[12] as f64, m[13] as f64, m[14] as f64];
  let mut out = ID;
  for i in 0..3 {
    for j in 0..3 {
      out[j * 4 + i] = rows[i][j] as f32;
    }
    out[12 + i] = -dot(rows[i], p) as f32;
  }
  out
}
pub fn translation(p: Vec3) -> Mat4 {
  let mut m = ID;
  m[12..15].copy_from_slice(&p);
  m
}
pub fn scaling(v: Vec3) -> Mat4 {
  let mut m = ID;
  for i in 0..3 {
    m[i * 5] = v[i];
  }
  m
}
pub fn quaternion(q: [f32; 4]) -> Mat4 {
  let [x, y, z, w] = q;
  [
    1. - 2. * (y * y + z * z),
    2. * (x * y + z * w),
    2. * (x * z - y * w),
    0.,
    2. * (x * y - z * w),
    1. - 2. * (x * x + z * z),
    2. * (y * z + x * w),
    0.,
    2. * (x * z + y * w),
    2. * (y * z - x * w),
    1. - 2. * (x * x + y * y),
    0.,
    0.,
    0.,
    0.,
    1.,
  ]
}
pub fn rotation(v: Vec3) -> Mat4 {
  // Compose in the source client's Number precision, then upload Float32.
  // Authored quarter turns arrive through the f32 animation API.
  let angle = |v: f32| {
    let quarters = v as f64 / std::f64::consts::FRAC_PI_2;
    if (quarters - quarters.round()).abs() < 0.000001 {
      quarters.round() * std::f64::consts::FRAC_PI_2
    } else {
      v as f64
    }
  };
  let [pitch, yaw, roll] = v.map(angle);
  let (sp, cp) = (pitch / 2.).sin_cos();
  let (sy, cy) = (yaw / 2.).sin_cos();
  let (sr, cr) = (roll / 2.).sin_cos();
  // Match RotationYawPitchRoll -> Compose in browser Number precision. The
  // near-zero terms of authored quarter turns belong to the uploaded matrix.
  let x = cy * sp * cr + sy * cp * sr;
  let y = sy * cp * cr - cy * sp * sr;
  let z = cy * cp * sr - sy * sp * cr;
  let w = cy * cp * cr + sy * sp * sr;
  [
    1. - 2. * (y * y + z * z),
    2. * (x * y + z * w),
    2. * (x * z - y * w),
    0.,
    2. * (x * y - z * w),
    1. - 2. * (x * x + z * z),
    2. * (y * z + x * w),
    0.,
    2. * (x * z + y * w),
    2. * (y * z - x * w),
    1. - 2. * (x * x + y * y),
    0.,
    0.,
    0.,
    0.,
    1.,
  ]
  .map(|v| v as f32)
}

pub fn trs(p: Vec3, r: Vec3, s: Vec3) -> Mat4 {
  mul(mul(translation(p), rotation(r)), scaling(s))
}
pub fn seat(side: usize) -> Mat4 {
  rotation([0., -(side as f32 % 4.) * std::f32::consts::FRAC_PI_2, 0.])
}
pub fn eye() -> Vec3 {
  [
    (5. + 94. * 0.56_f64.sin()) as f32,
    (-2. + 94. * 0.56_f64.cos()) as f32,
    0.,
  ]
}
pub fn camera() -> Mat4 {
  inverse_affine(view())
}
pub fn view() -> Mat4 {
  let sine = 0.56_f64.sin();
  let cosine = 0.56_f64.cos();
  [
    0.,
    -cosine,
    -sine,
    0.,
    0.,
    sine,
    -cosine,
    0.,
    1.,
    0.,
    0.,
    0.,
    0.,
    5. * cosine + 2. * sine,
    94. + 5. * sine - 2. * cosine,
    1.,
  ]
  .map(|v| v as f32)
}
pub fn projection() -> Mat4 {
  // Preserve the original camera's fov value, including its radians convention.
  // Camera parameters are Numbers in the source; round only the finished matrix.
  let f = 1. / 60_f64.tan();
  let (near, far) = (1., 10000.);
  [
    f / (5. / 3.),
    0.,
    0.,
    0.,
    0.,
    f,
    0.,
    0.,
    0.,
    0.,
    (far + near) / (far - near),
    1.,
    0.,
    0.,
    -2. * far * near / (far - near),
    0.,
  ]
  .map(|v| v as f32)
}
pub fn vp() -> Mat4 {
  mul(projection(), view())
}
pub fn screen(m: Mat4, p: Vec3) -> [f32; 2] {
  let world = transform(m, p);
  let v = transform(view(), world);
  let f = (1. / 60_f64.tan()) as f32;
  [
    640. + 640. * f / (5. / 3.) * v[0] / v[2],
    384. - 384. * f * v[1] / v[2],
  ]
}
pub fn bounds(m: Mat4) -> [f64; 4] {
  let mut lo = [f32::INFINITY; 2];
  let mut hi = [f32::NEG_INFINITY; 2];
  for x in [-2.4, 2.4] {
    for y in [-1.2, 1.2] {
      for z in [-1.8, 1.8] {
        let p = screen(m, [x, y, z]);
        for i in 0..2 {
          lo[i] = lo[i].min(p[i]);
          hi[i] = hi[i].max(p[i]);
        }
      }
    }
  }
  [
    lo[0] as f64,
    lo[1] as f64,
    (hi[0] - lo[0]) as f64,
    (hi[1] - lo[1]) as f64,
  ]
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn camera_projection_matches_the_browser_number_calculation() {
    // Independently captured from the reference camera's Float32 projection.
    // Rounding the focal length or aspect ratio early changes horizontal edges.
    let projection = projection();
    assert_eq!(projection[0].to_bits(), 0x3fef_f83f);
    assert_eq!(projection[5].to_bits(), 0x4047_f98a);
  }
  #[test]
  fn camera_inverse_and_perspective() {
    let v = mul(view(), camera());
    for i in 0..16 {
      assert!((v[i] - ID[i]).abs() < 0.0001);
    }
    assert!(screen(ID, [30., 0., 0.])[1] > screen(ID, [-30., 0., 0.])[1]);
  }
}
pub fn mix_transform(a: Mat4, b: Mat4, t: f32) -> Mat4 {
  fn decompose(m: Mat4) -> (Vec3, [f32; 4], Vec3) {
    let s = std::array::from_fn(|i| {
      dot(
        [m[i * 4], m[i * 4 + 1], m[i * 4 + 2]],
        [m[i * 4], m[i * 4 + 1], m[i * 4 + 2]],
      )
      .sqrt()
    });
    let r: Mat4 = std::array::from_fn(|i| {
      if i % 4 < 3 && i / 4 < 3 {
        m[i] / s[i / 4].max(1e-8)
      } else {
        ID[i]
      }
    });
    let mut q = [0.; 4];
    let trace = r[0] + r[5] + r[10];
    if trace > 0. {
      let k = (trace + 1.).sqrt() * 2.;
      q = [
        (r[6] - r[9]) / k,
        (r[8] - r[2]) / k,
        (r[1] - r[4]) / k,
        k / 4.,
      ];
    } else {
      let i = if r[0] > r[5] && r[0] > r[10] {
        0
      } else if r[5] > r[10] {
        1
      } else {
        2
      };
      let j = (i + 1) % 3;
      let k = (i + 2) % 3;
      let v = (1. + r[i * 5] - r[j * 5] - r[k * 5]).sqrt() * 2.;
      q[i] = v / 4.;
      q[j] = (r[j + i * 4] + r[i + j * 4]) / v;
      q[k] = (r[k + i * 4] + r[i + k * 4]) / v;
      q[3] = (r[k + j * 4] - r[j + k * 4]) / v;
    }
    ([m[12], m[13], m[14]], q, s)
  }
  let (pa, qa, sa) = decompose(a);
  let (pb, mut qb, sb) = decompose(b);
  let mut d: f32 = qa.iter().zip(qb).map(|(a, b)| a * b).sum();
  if d < 0. {
    qb = qb.map(|v| -v);
    d = -d;
  }
  let (u, v) = if d > 0.9995 {
    (1. - t, t)
  } else {
    let theta = d.clamp(-1., 1.).acos();
    (
      ((1. - t) * theta).sin() / theta.sin(),
      (t * theta).sin() / theta.sin(),
    )
  };
  let q = std::array::from_fn(|i| qa[i] * u + qb[i] * v);
  let length = q.iter().map(|v| v * v).sum::<f32>().sqrt();
  mul(
    mul(
      translation(std::array::from_fn(|i| pa[i] + (pb[i] - pa[i]) * t)),
      quaternion(q.map(|v| v / length)),
    ),
    scaling(std::array::from_fn(|i| sa[i] + (sb[i] - sa[i]) * t)),
  )
}

#[cfg(test)]
mod effect_coordinates_tests {
  use super::*;
  #[test]
  fn effect_eye_matches_the_recorded_reference_gpu_uniform() {
    let width = 3.6 * 0.8500000238418579;
    let matrix = trs(
      [28.940000534057617, 0.88, 19.743499755859375],
      [0.; 3],
      [width as f32; 3],
    );
    let camera = camera();
    let eye = transform_number(
      inverse_affine(matrix),
      [camera[12] as f64, camera[13] as f64, camera[14] as f64],
    );
    assert_eq!(
      eye.map(|v| v as f32),
      [8.4939546585083, 25.08561134338379, -6.452123641967773]
    );
  }
}
