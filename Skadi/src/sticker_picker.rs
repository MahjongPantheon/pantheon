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

//! Bounded sticker drawer geometry shared by painting and animation damage.
use crate::ui::Rect;

pub const CELL: usize = 96;
pub const DAMAGE: Rect = [736., 136., 544., 496.];
pub struct Layout {
  pub columns: usize,
  pub width: f64,
  pub top: f64,
  pub height: f64,
  pub scroll_limit: usize,
}
pub fn layout(count: usize) -> Layout {
  let columns = count.div_ceil(5).clamp(3, 5);
  let rows = count.div_ceil(columns);
  let height = rows.clamp(1, 5) * CELL;
  Layout {
    columns,
    width: (columns * CELL + 8) as f64,
    top: (768. - height as f64) / 2.,
    height: height as f64,
    scroll_limit: (rows * CELL).saturating_sub(height),
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn complete_current_sets_fit_without_scrolling_and_future_sets_stay_bounded() {
    for count in 0..=100 {
      let grid = layout(count);
      if count <= 25 {
        assert_eq!(grid.scroll_limit, 0);
      } else {
        assert!(grid.scroll_limit > 0);
      }
      assert!(grid.top >= DAMAGE[1]);
      assert!(grid.top + grid.height <= DAMAGE[1] + DAMAGE[3]);
      assert!(1280. - grid.width - 48. >= DAMAGE[0]);
      assert!(grid.top + grid.height <= 624.);
      for i in 0..count.min(grid.columns * 5) {
        assert!(((i / grid.columns + 1) * CELL) as f64 <= grid.height);
      }
    }
  }
}
