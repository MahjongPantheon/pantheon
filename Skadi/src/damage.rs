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

//! Pixel-aligned interface damage. Keep the existing painters and their input
//! geometry; animation-only frames update just the regions whose pixels move.
use crate::ui::Rect;

pub fn regions(stickers: bool, sidebar: bool, header: bool) -> Vec<Rect> {
  let mut rects = Vec::new();
  if stickers {
    rects.push(crate::sticker_picker::DAMAGE);
  }
  if sidebar {
    rects.push([0., 320., 400., 288.]);
  }
  if header {
    rects.extend([[0., 0., 1280., 128.], [0., 640., 1280., 128.]]);
  }
  rects
}

pub fn pixels([x, y, w, h]: Rect, width: u32, height: u32) -> [u32; 4] {
  let scale = width as f64 / 1280.;
  let left = (x * scale).floor().clamp(0., width as f64) as u32;
  let top = (y * scale).floor().clamp(0., height as f64) as u32;
  let right = ((x + w) * scale).ceil().clamp(left as f64, width as f64) as u32;
  let bottom = ((y + h) * scale).ceil().clamp(top as f64, height as f64) as u32;
  [left, top, right - left, bottom - top]
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn damage_rounds_outward_at_fractional_density_and_clamps_to_the_canvas() {
    assert_eq!(pixels([0.1, 0.1, 1., 1.], 640, 384), [0, 0, 1, 1]);
    assert_eq!(
      pixels([-20., -20., 2000., 1000.], 1280, 768),
      [0, 0, 1280, 768]
    );
    assert_eq!(
      pixels([1200., 700., 200., 100.], 640, 384),
      [600, 350, 40, 34]
    );
  }
  #[test]
  fn independent_drawers_and_both_header_edges_stay_bounded() {
    assert!(regions(false, false, false).is_empty());
    assert_eq!(regions(true, true, true).len(), 4);
    for width in [640, 1280, 2560, 3840] {
      let height = width * 3 / 5;
      for rect in regions(true, true, true) {
        let [x, y, w, h] = pixels(rect, width, height);
        assert!(x + w <= width && y + h <= height);
        assert!(w * h < width * height / 3);
      }
    }
  }
}
