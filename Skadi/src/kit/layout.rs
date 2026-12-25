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

//! Logical layout policies shared by Skadi's immediate-mode components.
use super::theme::Rect;

pub struct Grid {
  pub columns: usize,
  pub item: [f64; 2],
  pub gap: [f64; 2],
  pub padding: [f64; 2],
}
impl Grid {
  pub fn cell(&self, index: usize) -> Rect {
    let columns = self.columns.max(1);
    [
      self.padding[0] + (index % columns) as f64 * (self.item[0] + self.gap[0]),
      self.padding[1] + (index / columns) as f64 * (self.item[1] + self.gap[1]),
      self.item[0],
      self.item[1],
    ]
  }
  pub fn height(&self, count: usize) -> f64 {
    let rows = count.div_ceil(self.columns.max(1));
    self.padding[1] * 2. + rows as f64 * self.item[1] + rows.saturating_sub(1) as f64 * self.gap[1]
  }
}

/// Calls occupy the lower row first. Four/five choices put the first pair above it.
pub const ACTION_LEFT: f64 = 792.;
pub const ACTION_UPPER: f64 = 432.;
pub const ACTION_LOWER: f64 = 496.;
pub const ACTION_SIZE: [f64; 2] = [112., 56.];
pub const DECISION_CLOCK: Rect = [1110., 600., 152., 48.];
pub fn action_cell(count: usize, index: usize) -> Rect {
  let upper = count > 3 && index < 2;
  let column = if count > 3 && !upper {
    index - 2
  } else {
    index
  };
  [
    ACTION_LEFT + column as f64 * 120.,
    if upper { ACTION_UPPER } else { ACTION_LOWER },
    ACTION_SIZE[0],
    ACTION_SIZE[1],
  ]
}

pub struct ScrollLayout {
  pub outer: Rect,
  pub padding: f64,
  pub border: f64,
  pub gutter: f64,
}
impl ScrollLayout {
  pub fn content(&self) -> Rect {
    let inset = self.padding + self.border;
    [
      self.outer[0] + inset,
      self.outer[1] + inset,
      (self.outer[2] - 2. * inset - self.gutter).max(0.),
      (self.outer[3] - 2. * inset).max(0.),
    ]
  }
  pub fn limit(&self, height: f64) -> f64 {
    (height - self.content()[3]).max(0.)
  }
  pub fn clamp(&self, offset: f64, height: f64) -> f64 {
    offset.clamp(0., self.limit(height))
  }
}

pub fn tab_target(enabled: &[bool], selected: usize, key: &str) -> Option<usize> {
  let choices: Vec<_> = enabled
    .iter()
    .enumerate()
    .filter_map(|(i, &enabled)| enabled.then_some(i))
    .collect();
  if choices.is_empty() {
    return None;
  }
  match key {
    "Home" => choices.first().copied(),
    "End" => choices.last().copied(),
    "ArrowLeft" | "ArrowRight" => {
      let at = choices.iter().position(|&i| i == selected).unwrap_or(0);
      let next = if key == "ArrowRight" {
        (at + 1) % choices.len()
      } else {
        (at + choices.len() - 1) % choices.len()
      };
      Some(choices[next])
    }
    _ => None,
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn action_rows_fill_below_then_move_the_first_pair_above_without_overlaps() {
    for count in 1..=5 {
      let cells: Vec<_> = (0..count).map(|i| action_cell(count, i)).collect();
      assert_eq!(
        cells.iter().filter(|r| r[1] == ACTION_UPPER).count(),
        if count > 3 { 2 } else { 0 }
      );
      assert_eq!(
        cells.iter().filter(|r| r[1] == ACTION_LOWER).count(),
        if count > 3 { count - 2 } else { count }
      );
      for (i, a) in cells.iter().enumerate() {
        assert!(a[1] + a[3] < DECISION_CLOCK[1]);
        for b in &cells[i + 1..] {
          assert!(
            a[0] + a[2] <= b[0]
              || b[0] + b[2] <= a[0]
              || a[1] + a[3] <= b[1]
              || b[1] + b[3] <= a[1]
          );
        }
      }
      if count > 3 {
        assert_eq!(cells[0][1], ACTION_UPPER);
        assert_eq!(cells[1][1], ACTION_UPPER);
      }
    }
  }
  #[test]
  fn grids_keep_padding_and_do_not_reserve_an_empty_row() {
    let grid = Grid {
      columns: 3,
      item: [112., 112.],
      gap: [16., 16.],
      padding: [12., 12.],
    };
    assert_eq!(grid.cell(3), [12., 140., 112., 112.]);
    assert_eq!(grid.height(0), 24.);
    assert_eq!(grid.height(3), 136.);
    assert_eq!(grid.height(4), 264.);
  }
  #[test]
  fn resizing_a_scroll_panel_clamps_its_retained_position() {
    let mut layout = ScrollLayout {
      outer: [290., 169., 700., 430.],
      padding: 16.,
      border: 1.,
      gutter: 8.,
    };
    assert_eq!(layout.content(), [307., 186., 658., 396.]);
    assert_eq!(layout.clamp(900., 800.), 404.);
    layout.outer[3] = 900.;
    assert_eq!(layout.clamp(404., 800.), 0.);
  }
  #[test]
  fn tab_keys_skip_disabled_pages_wrap_and_keep_single_selection() {
    let enabled = [true, false, true];
    assert_eq!(tab_target(&enabled, 0, "ArrowRight"), Some(2));
    assert_eq!(tab_target(&enabled, 2, "ArrowRight"), Some(0));
    assert_eq!(tab_target(&enabled, 0, "ArrowLeft"), Some(2));
    assert_eq!(tab_target(&enabled, 2, "Home"), Some(0));
    assert_eq!(tab_target(&[false, false], 0, "End"), None);
  }
}
