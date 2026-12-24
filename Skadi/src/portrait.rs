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

//! A bounded transition from a panned portrait to its fitted view.
#[derive(Clone, Copy)]
pub struct Fit {
  pub from_zoom: f64,
  pub from_pan: [f64; 2],
  pub zoom: f64,
  pub pan: [f64; 2],
  pub started: f64,
}
impl Fit {
  pub fn sample(self, now: f64, reduced: bool) -> (f64, [f64; 2], bool) {
    let progress = ((now - self.started) / 200.).clamp(0., 1.);
    if reduced || progress >= 1. {
      return (self.zoom, self.pan, true);
    }
    let ease = progress * progress * (3. - 2. * progress);
    (
      self.from_zoom + (self.zoom - self.from_zoom) * ease,
      std::array::from_fn(|axis| {
        self.from_pan[axis] + (self.pan[axis] - self.from_pan[axis]) * ease
      }),
      false,
    )
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  fn motion() -> Fit {
    Fit {
      from_zoom: 1.,
      from_pan: [-200., 160.],
      zoom: 0.5,
      pan: [200., 0.],
      started: 100.,
    }
  }
  #[test]
  fn fitting_moves_scale_and_position_together_without_an_endpoint_snap() {
    let fit = motion();
    assert_eq!(fit.sample(100., false), (1., [-200., 160.], false));
    assert_eq!(fit.sample(200., false), (0.75, [0., 80.], false));
    let (zoom, pan, finished) = fit.sample(299., false);
    assert!(!finished);
    assert!(zoom > 0.5 && zoom < 0.501);
    assert!(pan[0] > 199.9 && pan[1] < 0.1);
    assert_eq!(fit.sample(300., false), (0.5, [200., 0.], true));
    assert_eq!(fit.sample(500., false), (0.5, [200., 0.], true));
  }
  #[test]
  fn reduced_motion_finishes_immediately_and_early_times_keep_the_current_view() {
    assert_eq!(motion().sample(100., true), (0.5, [200., 0.], true));
    assert_eq!(motion().sample(0., false), (1., [-200., 160.], false));
  }
}
