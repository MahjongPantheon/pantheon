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

//! Delay only the recovery presentation; network input blocking remains immediate.
#[derive(Default)]
pub struct Indicator {
  since: Option<f64>,
}
impl Indicator {
  pub fn update(&mut self, blocked: bool, now: f64) {
    if blocked {
      self.since.get_or_insert(now);
    } else {
      self.since = None;
    }
  }
  pub fn visible(&self, now: f64) -> bool {
    self.since.is_some_and(|start| now - start >= 1000.)
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn fast_recovery_is_invisible_and_each_recovery_gets_a_fresh_delay() {
    let mut indicator = Indicator::default();
    indicator.update(true, 100.);
    indicator.update(true, 500.);
    assert!(!indicator.visible(1099.));
    assert!(indicator.visible(1100.));
    indicator.update(false, 1200.);
    assert!(!indicator.visible(4000.));
    indicator.update(true, 5000.);
    assert!(!indicator.visible(5999.));
    assert!(indicator.visible(6000.));
  }
}
