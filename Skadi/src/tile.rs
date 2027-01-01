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
pub const MAX_DISCARD_ANGLE: f32 = 0.05;
// Keep the existing compact river tile size in both discard layouts.
pub const RIVER_SCALE: f32 = WIDTH / (WIDTH + LENGTH * MAX_DISCARD_ANGLE);

/// Axis-aligned table footprint after cosmetic tilt, including sideways riichi.
pub fn river_footprint(sideways: bool, angle: f32) -> [f32; 2] {
  let (s, c) = angle.abs().sin_cos();
  let (width, length) = if sideways {
    (LENGTH, WIDTH)
  } else {
    (WIDTH, LENGTH)
  };
  [
    (width * c + length * s) * RIVER_SCALE,
    (length * c + width * s) * RIVER_SCALE,
  ]
}

pub const ATLAS_WIDTH: u32 = 1856;
pub const ATLAS_HEIGHT: u32 = 1660;
pub fn label(kind: i32) -> &'static str {
  match kind {
    0..=26 => ["1", "2", "3", "4", "5", "6", "7", "8", "9"][kind as usize % 9],
    27..=33 => ["E", "S", "W", "N", "Wh", "G", "R"][(kind - 27) as usize],
    34..=36 => "5",
    _ => "",
  }
}
pub const RED_INK: [u8; 3] = [168, 50, 50];

// Recolor pigment once for both canvas tiles and the shared GPU atlas.
pub fn red_ink([r, g, b, a]: [u8; 4]) -> [u8; 4] {
  let white = ((r.min(g).min(b) as f32 / 255. - 0.7) / 0.25).clamp(0., 1.);
  let white = white * white * (3. - 2. * white);
  let channel = |ink: f32| (ink + (255. - ink) * white).round() as u8;
  let color = RED_INK.map(|ink| channel(ink as f32));
  [color[0], color[1], color[2], a]
}
pub fn artwork(state: &serde_json::Value) -> &'static str {
  match state["tileArtwork"].as_str() {
    Some("aligned") => "aligned",
    Some("warlock") => "warlock",
    _ => "original",
  }
}
pub fn atlas_name(style: &str) -> &'static str {
  match style {
    "aligned" => "tiles/tile-values-aligned.avif",
    "warlock" => "tiles/tile-values-warlock.avif",
    _ => "tiles/tile-values-original.avif",
  }
}
pub fn model(state: &serde_json::Value) -> &'static str {
  if state["tileModel"] == "sharp" {
    "sharp"
  } else {
    "rounded"
  }
}
pub fn model_name(style: &str) -> &'static str {
  if style == "sharp" {
    "tile"
  } else {
    "tile-rounded"
  }
}
pub fn sloppy(state: &serde_json::Value) -> bool {
  state["sloppyDiscard"] != false
}
pub fn face_size(style: &str) -> [f32; 2] {
  if style == "sharp" {
    [FACE_WIDTH, FACE_LENGTH]
  } else {
    [WIDTH * 0.8, LENGTH * 0.8]
  }
}
pub fn model_radius(style: &str) -> f32 {
  if style == "sharp" {
    RADIUS
  } else {
    WIDTH * 0.1
  }
}
pub fn frame(kind: i32) -> [f64; 4] {
  let kind = kind.clamp(0, 39);
  [
    (kind % 8 * 232 + 16) as f64,
    (kind / 8 * 332 + 16) as f64,
    200.,
    300.,
  ]
}
pub fn value_frame(id: i32, red: bool) -> [f64; 4] {
  if red && matches!(id, 19 | 55 | 91) {
    frame(34 + id / 36)
  } else {
    frame(id / 4)
  }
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
pub fn model_face_rect(style: &str, [x, y, w, h]: [f64; 4]) -> [f64; 4] {
  if style == "sharp" {
    return face_rect([x, y, w, h]);
  }
  let [fw, fh] = face_size(style);
  let fw = w * (fw / WIDTH) as f64;
  let fh = h * (fh / LENGTH) as f64;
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
  fn labels_cover_all_suits_honors_and_red_five_cells() {
    for kind in 0..27 {
      assert_eq!(label(kind), (kind % 9 + 1).to_string());
    }
    assert_eq!(
      (27..34).map(label).collect::<Vec<_>>(),
      ["E", "S", "W", "N", "Wh", "G", "R"]
    );
    for kind in 34..37 {
      assert_eq!(label(kind), "5");
    }
    assert_eq!(label(-1), "");
    assert_eq!(label(37), "");
  }
  #[test]
  fn sloppy_river_tiles_fit_the_existing_cells_through_the_full_original_angle_range() {
    let c = MAX_DISCARD_ANGLE.cos();
    let s = MAX_DISCARD_ANGLE.sin();
    assert!(RIVER_SCALE * (WIDTH * c + LENGTH * s) < WIDTH + GAP);
    assert!(RIVER_SCALE * (LENGTH * c + WIDTH * s) < LENGTH + GAP);
    // Both ordinary and sideways riichi tiles have these same two bounds.
    assert!(RIVER_SCALE > 0.93);
  }
  #[test]
  fn artwork_choices_use_their_own_atlas_and_default_to_original() {
    for (style, name) in [
      ("original", "tiles/tile-values-original.avif"),
      ("aligned", "tiles/tile-values-aligned.avif"),
      ("warlock", "tiles/tile-values-warlock.avif"),
    ] {
      assert_eq!(artwork(&serde_json::json!({"tileArtwork": style})), style);
      assert_eq!(atlas_name(style), name);
    }
    for state in [
      serde_json::json!({}),
      serde_json::json!({"tileArtwork": "unknown"}),
    ] {
      assert_eq!(artwork(&state), "original");
    }
    assert_eq!(atlas_name("unknown"), atlas_name("original"));
  }
  #[test]
  fn red_ink_preserves_white_details_and_alpha() {
    assert_eq!(red_ink([0, 0, 0, 255]), [168, 50, 50, 255]);
    assert_eq!(red_ink([185, 60, 60, 127]), [168, 50, 50, 127]);
    assert_eq!(red_ink([0, 80, 0, 0]), [168, 50, 50, 0]);
    assert_eq!(red_ink([255, 255, 255, 255]), [255, 255, 255, 255]);
    let edge = red_ink([210, 210, 210, 200]);
    assert!(edge[0] > 168 && edge[0] < 255);
    assert!(edge[1] > 50 && edge[1] < 255);
    assert_eq!(edge[1], edge[2]);
    assert_eq!(edge[3], 200);
  }
  #[test]
  fn red_variants_fit_in_unused_atlas_cells_without_replacing_normal_fives() {
    let red = [19, 55, 91].map(|id| value_frame(id, true));
    assert_eq!(red, [frame(34), frame(35), frame(36)]);
    for (id, rect) in [19, 55, 91].into_iter().zip(red) {
      assert_eq!(value_frame(id, false), frame(id / 4));
      assert_ne!(rect, value_frame(id, false));
      assert!(rect[0] + rect[2] <= ATLAS_WIDTH as f64);
      assert!(rect[1] + rect[3] <= ATLAS_HEIGHT as f64);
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
