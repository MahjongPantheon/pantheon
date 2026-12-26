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

pub const ATLAS_WIDTH: u32 = 1856;
pub const ATLAS_HEIGHT: u32 = 1660;
pub fn artwork(state: &serde_json::Value) -> &'static str {
  if state["tileArtwork"] == "aligned" {
    "aligned"
  } else {
    "original"
  }
}
pub fn atlas_name(style: &str) -> &'static str {
  match style {
    "aligned" => "tiles/tile-values-aligned.png",
    _ => "tiles/tile-values-original.png",
  }
}
pub fn frame(kind: i32) -> [f64; 4] {
  let kind = kind.clamp(0, 33);
  [
    (kind % 8 * 232 + 16) as f64,
    (kind / 8 * 332 + 16) as f64,
    200.,
    300.,
  ]
}
// Keep the authored 200 × 300 canvas intact for every tile value.
// Value-specific cropping and enlargement made the original artwork inconsistent.
pub fn crop(_kind: i32) -> [f64; 4] {
  [0., 0., 200., 300.]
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
