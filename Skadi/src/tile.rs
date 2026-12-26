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

// Generated from the same millimetre specification as assets/models/tile.glb.
include!(concat!(env!("OUT_DIR"), "/tile_dimensions.rs"));
pub const HALF_LENGTH: f32 = LENGTH / 2.;
pub const HALF_WIDTH: f32 = WIDTH / 2.;
pub const HALF_THICKNESS: f32 = THICKNESS / 2.;
pub const FACE_LENGTH: f32 = LENGTH - 2. * (RADIUS + INK_INSET);
pub const FACE_WIDTH: f32 = WIDTH - 2. * (RADIUS + INK_INSET);
pub const PITCH: f32 = WIDTH + GAP;
pub const ASPECT: f64 = LENGTH as f64 / WIDTH as f64;

// Shared frames preserve man numeral baselines and bamboo rows. Pin layouts
// and honors fill their own bounds; the white dragon remains blank.
pub fn crop(kind: i32) -> [f64; 4] {
  match kind {
    0..=8 => [19., 32., 156., 239.],
    9 => [9., 63., 177., 175.],
    10 => [48., 32., 108., 239.],
    11 => [16., 38., 166., 226.],
    12 => [15., 41., 170., 215.],
    13 => [15., 41., 176., 215.],
    14 => {
      // The source pips are 73 px across on six-pin and 66 px on seven-pin.
      // Use seven-pin's framing at that ratio, centered on six-pin's artwork.
      let [_, _, reference_w, reference_h] = crop(15);
      let w = reference_w * 73. / 66.;
      let h = reference_h * 73. / 66.;
      [100. - w / 2., 150. - h / 2., w, h]
    }
    15 => [11., 23., 176., 255.],
    16 => [31., 16., 143., 270.],
    17 => [3., 31., 196., 238.],
    18..=26 => [15., 31., 170., 241.],
    27 => [11., 49., 175., 200.],
    28 => [20., 53., 161., 193.],
    29 => [21., 74., 163., 157.],
    30 => [12., 73., 172., 150.],
    32 => [8., 62., 186., 171.],
    33 => [26., 58., 151., 197.],
    _ => [0., 0., 200., 300.],
  }
}
// All destinations are physical rectangles. A single scale preserves glyph
// proportions on both the WebGL face and canvas miniatures.
pub fn fit(kind: i32, [x, y, w, h]: [f64; 4]) -> [f64; 4] {
  let [_, _, sw, sh] = crop(kind);
  let scale = (w / sw).min(h / sh);
  let (dw, dh) = (sw * scale, sh * scale);
  [x + (w - dw) / 2., y + (h - dh) / 2., dw, dh]
}
pub fn face_rect([x, y, w, h]: [f64; 4]) -> [f64; 4] {
  let fw = w * (FACE_WIDTH / WIDTH) as f64;
  let fh = h * (FACE_LENGTH / LENGTH) as f64;
  [x + (w - fw) / 2., y + (h - fh) / 2., fw, fh]
}
pub fn corners() -> impl Iterator<Item = [f32; 3]> {
  [-HALF_LENGTH, HALF_LENGTH].into_iter().flat_map(|x| {
    [-HALF_THICKNESS, HALF_THICKNESS]
      .into_iter()
      .flat_map(move |y| {
        [-HALF_WIDTH, HALF_WIDTH]
          .into_iter()
          .map(move |z| [x, y, z])
      })
  })
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn sparse_pin_layouts_use_the_available_face_without_stretching() {
    let (w, h) = (FACE_WIDTH as f64, FACE_LENGTH as f64);
    let old = (w / 196.).min(h / 270.);
    for kind in [9, 10, 11, 12, 13, 15] {
      let [_, _, sw, sh] = crop(kind);
      let scale = (w / sw).min(h / sh);
      assert!(scale > old * 1.1, "pin {} should be larger", kind - 8);
    }
  }
  #[test]
  fn six_pin_matches_seven_pin_pip_size_without_distortion() {
    for rect in [
      [0., 0., FACE_WIDTH as f64, FACE_LENGTH as f64],
      [4., 8., 28., 40.],
      [12., 16., 40., 55.],
    ] {
      let [sx, sy, sw, sh] = crop(14);
      assert!(sx >= 0. && sy >= 0. && sx + sw <= 200. && sy + sh <= 300.);
      let six = fit(14, rect);
      let seven = fit(15, rect);
      assert!((six[2] / sw * 73. - seven[2] / crop(15)[2] * 66.).abs() < 1e-10);
      assert!((six[2] / sw - six[3] / sh).abs() < 1e-10);
      assert!((six[0] + six[2] / 2. - rect[0] - rect[2] / 2.).abs() < 1e-10);
      assert!((six[1] + six[3] / 2. - rect[1] - rect[3] / 2.).abs() < 1e-10);
    }
  }
  #[test]
  fn physical_dimensions_and_face_fitting() {
    assert!((LENGTH / WIDTH - 26. / 19.).abs() < 0.00001);
    assert!((THICKNESS / WIDTH - 15. / 19.).abs() < 0.00001);
    for kind in 0..34 {
      let [_, _, sw, sh] = crop(kind);
      let [x, y, w, h] = fit(kind, [0., 0., FACE_WIDTH as f64, FACE_LENGTH as f64]);
      assert!((w / h - sw / sh).abs() < 1e-10);
      assert!(x >= -1e-9 && y >= -1e-9);
      assert!(x < 1e-9 || y < 1e-9, "artwork must fill one face dimension");
    }
  }
}
