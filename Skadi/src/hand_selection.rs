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

//! Mobile selection belongs to a physical tile, independently of its hand slot.
#[derive(Default)]
pub struct Selection {
  pub tile: Option<i32>,
  moved: bool,
}
impl Selection {
  pub fn begin(&mut self) {
    self.moved = false;
  }
  pub fn travel(&mut self, dx: f64, dy: f64) {
    self.moved |= dx.abs() > 12. || dy.abs() > 12.;
  }
  pub fn select(&mut self, tile: i32) {
    self.tile = Some(tile);
  }
  pub fn release(&mut self, tile: i32, outside: bool) -> bool {
    let discard = outside || (self.tile == Some(tile) && !self.moved);
    self.tile = (!discard).then_some(tile);
    discard
  }
  pub fn clear(&mut self) {
    *self = Self::default();
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn only_a_second_tap_on_the_same_physical_tile_discards() {
    let mut selection = Selection::default();
    assert!(!selection.release(4, false));
    selection.begin();
    assert!(!selection.release(5, false));
    assert_eq!(selection.tile, Some(5));
    selection.begin();
    assert!(selection.release(5, false));
    assert_eq!(selection.tile, None);
  }

  #[test]
  fn returning_a_drag_selects_even_when_the_tile_was_already_selected() {
    let mut selection = Selection::default();
    selection.select(8);
    selection.begin();
    selection.travel(0., -100.);
    selection.travel(0., 0.);
    assert!(!selection.release(8, false));
    assert_eq!(selection.tile, Some(8));
    selection.begin();
    assert!(selection.release(8, false));
  }

  #[test]
  fn an_outside_drop_needs_no_previous_selection() {
    let mut selection = Selection::default();
    selection.begin();
    selection.travel(0., -100.);
    assert!(selection.release(12, true));
    assert_eq!(selection.tile, None);
  }

  #[test]
  fn small_touch_jitter_is_still_a_tap_and_cancel_clears_selection() {
    let mut selection = Selection::default();
    selection.select(16);
    selection.begin();
    selection.travel(3., -4.);
    assert!(selection.release(16, false));
    selection.select(20);
    selection.clear();
    assert!(!selection.release(20, false));
  }
}
