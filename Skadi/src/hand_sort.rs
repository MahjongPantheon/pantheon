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

//! Prepared paths for single-tile insertions and parallel full-hand sorting.
use crate::math::{scale, Mat4, Vec3};

pub struct Path {
  pub at: f64,
  duration: f64,
  from: Mat4,
  to: Mat4,
  motion: Motion,
}
#[derive(Clone, Copy)]
enum Motion {
  Parallel(Vec3),
  Insert(f32),
}
impl Path {
  pub fn end(&self) -> f64 {
    self.at + self.duration
  }
  pub fn airborne(&self, now: f64) -> bool {
    matches!(self.motion, Motion::Insert(height) if height > 0.)
      && now >= self.at
      && now < self.end()
  }
  pub fn pose(&self, now: f64) -> Mat4 {
    if now <= self.at {
      return self.from;
    }
    if now >= self.end() {
      return self.to;
    }
    let t = ((now - self.at) / self.duration) as f32;
    let smooth = |t: f32| {
      let t = t.clamp(0., 1.);
      t * t * (3. - 2. * t)
    };
    let (eased, offset) = match self.motion {
      Motion::Parallel(backward) => (
        smooth(t),
        scale(backward, 16. * t * t * (1. - t) * (1. - t)),
      ),
      Motion::Insert(height) => {
        let lift = if t < 0.25 {
          smooth(t * 4.)
        } else if t > 0.75 {
          smooth((1. - t) * 4.)
        } else {
          1.
        };
        (smooth((t - 0.25) * 2.), [0., height * lift, 0.])
      }
    };
    let mut matrix = self.from;
    for axis in 0..3 {
      matrix[12 + axis] += (self.to[12 + axis] - self.from[12 + axis]) * eased + offset[axis];
    }
    matrix
  }
}

pub fn plan(
  from: &[(i32, Mat4)],
  to: &[(i32, Mat4)],
  at: f64,
  duration: f64,
  backward: Vec3,
  preferred: Option<i32>,
  mut random: impl FnMut() -> f64,
) -> Option<Vec<(i32, Path)>> {
  if from.len() != to.len()
    || from.len() > 14
    || from
      .iter()
      .map(|(key, _)| key)
      .eq(to.iter().map(|(key, _)| key))
  {
    return None;
  }
  let mut candidates = vec![];
  for (old, (key, _)) in from.iter().enumerate() {
    let new = to.iter().position(|(id, _)| id == key)?;
    if old != new
      && from
        .iter()
        .filter(|(id, _)| id != key)
        .map(|(id, _)| id)
        .eq(to.iter().filter(|(id, _)| id != key).map(|(id, _)| id))
    {
      candidates.push((*key, old.abs_diff(new)));
    }
  }
  let inserted = preferred
    .filter(|id| candidates.iter().any(|(key, _)| key == id))
    .or_else(|| {
      candidates
        .iter()
        .max_by_key(|(_, distance)| *distance)
        .map(|(id, _)| *id)
    });
  let clearance = from
    .iter()
    .map(|(_, m)| {
      crate::tile::LENGTH * m[1].abs()
        + crate::tile::THICKNESS * m[5].abs()
        + crate::tile::WIDTH * m[9].abs()
    })
    .fold(0., f32::max)
    + 0.3;
  let mut paths = Vec::with_capacity(to.len());
  for (key, target) in to {
    let source = from.iter().find(|(id, _)| id == key)?.1;
    let moving = source
      .iter()
      .zip(target)
      .any(|(a, b)| (a - b).abs() > 0.001);
    let width = crate::tile::WIDTH
      * (source[8] * source[8] + source[9] * source[9] + source[10] * source[10]).sqrt();
    let motion = if let Some(inserted) = inserted {
      Motion::Insert(if *key == inserted { clearance } else { 0. })
    } else {
      let offset = if moving {
        width * (0.4 + 0.6 * random().clamp(0., 1.) as f32)
      } else {
        0.
      };
      Motion::Parallel(scale(backward, offset))
    };
    paths.push((
      *key,
      Path {
        at,
        duration,
        from: source,
        to: *target,
        motion,
      },
    ));
  }
  Some(paths)
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::scene::hand_matrix;

  #[test]
  fn full_hands_sort_together_in_four_hundred_milliseconds() {
    let from: Vec<_> = (0..14)
      .map(|i| (13 - i as i32, hand_matrix(i, false, false)))
      .collect();
    let to: Vec<_> = (0..14)
      .map(|i| (i as i32, hand_matrix(i, false, false)))
      .collect();
    let paths = plan(&from, &to, 500., 400., [-1., 0., 0.], None, || 0.5).unwrap();
    for (key, path) in paths {
      let original = from.iter().find(|(id, _)| id == &key).unwrap().1;
      assert_eq!(path.pose(500.), original);
      assert_eq!(path.end(), 900.);
      assert_eq!(
        path.pose(900.),
        to.iter().find(|(id, _)| id == &key).unwrap().1
      );
      assert!(path.pose(700.)[12] < original[12]);
      assert_eq!(path.pose(700.)[13], original[13]);
    }
  }
  #[test]
  fn offsets_vary_per_tile_and_stay_fixed_between_frames() {
    let from: Vec<_> = [8, 0, 12, 4, 16]
      .into_iter()
      .enumerate()
      .map(|(i, id)| (id, hand_matrix(i, false, false)))
      .collect();
    let to: Vec<_> = [0, 4, 8, 12, 16]
      .into_iter()
      .enumerate()
      .map(|(i, id)| (id, hand_matrix(i, false, false)))
      .collect();
    let mut samples = [0., 1., 0.25, 0.75].into_iter();
    let mut calls = 0;
    let paths = plan(&from, &to, 0., 600., [-1., 0., 0.], None, || {
      calls += 1;
      samples.next().unwrap()
    })
    .unwrap();
    assert_eq!(calls, 4);
    assert_ne!(paths[0].1.pose(300.)[12], paths[1].1.pose(300.)[12]);
    for (_, path) in &paths {
      assert_eq!(path.pose(100.), path.pose(100.));
    }
    assert_eq!(calls, 4);
    assert_eq!(paths[4].1.pose(300.), from[4].1);
  }
  #[test]
  fn closing_a_discard_gap_preserves_exact_endpoints() {
    let from: Vec<_> = [4, 8, 12, 16, 0]
      .into_iter()
      .enumerate()
      .map(|(i, id)| (id, hand_matrix(i + usize::from(i > 1), i == 4, false)))
      .collect();
    let to: Vec<_> = [0, 4, 8, 12, 16]
      .into_iter()
      .enumerate()
      .map(|(i, id)| (id, hand_matrix(i, false, false)))
      .collect();
    let paths = plan(&from, &to, 450., 600., [-1., 0., 0.], Some(0), || {
      panic!("insertions need no random offsets")
    })
    .unwrap();
    for (key, path) in &paths {
      assert_eq!(path.end(), 1050.);
      assert_eq!(
        path.pose(1050.),
        to.iter().find(|(id, _)| id == key).unwrap().1
      );
      let original = from.iter().find(|(id, _)| id == key).unwrap().1;
      assert_eq!(path.pose(750.)[12], original[12]);
      if *key == 0 {
        assert!(path.pose(750.)[13] > original[13] + 1.);
      } else {
        assert_eq!(path.pose(750.)[13], original[13]);
      }
    }
    use crate::math::{inverse_affine, transform};
    for now in (450..=1050).step_by(3) {
      let matrices: Vec<_> = paths
        .iter()
        .map(|(_, path)| path.pose(now as f64))
        .collect();
      for (index, matrix) in matrices.iter().enumerate() {
        for other in matrices.iter().skip(index + 1) {
          let delta = transform(inverse_affine(*matrix), [other[12], other[13], other[14]]);
          assert!(delta
            .iter()
            .zip([
              crate::tile::LENGTH,
              crate::tile::THICKNESS,
              crate::tile::WIDTH
            ])
            .any(|(v, extent)| v.abs() >= extent - 0.001));
        }
      }
    }
  }
  #[test]
  fn an_adjacent_insertion_lifts_the_preferred_drawn_tile_only() {
    let from: Vec<_> = [4, 0, 8]
      .into_iter()
      .enumerate()
      .map(|(i, id)| (id, hand_matrix(i, false, false)))
      .collect();
    let to: Vec<_> = [0, 4, 8]
      .into_iter()
      .enumerate()
      .map(|(i, id)| (id, hand_matrix(i, false, false)))
      .collect();
    for inserted in [0, 4] {
      let paths = plan(&from, &to, 0., 600., [-1., 0., 0.], Some(inserted), || {
        panic!("no backward shifts for insertions")
      })
      .unwrap();
      for (key, path) in paths {
        let original = from.iter().find(|(id, _)| id == &key).unwrap().1;
        assert_eq!(path.pose(300.)[13] > original[13] + 1., key == inserted);
        assert_eq!(path.pose(300.)[12], original[12]);
      }
    }
  }
  #[test]
  fn replay_offsets_point_inward_at_every_seat_without_sinking() {
    use crate::math::{mul, seat, transform, translation, trs};
    for side in 0..4 {
      let root = trs(
        [0., 1.9, 0.],
        [0., side as f32 * std::f32::consts::FRAC_PI_2, 0.],
        [0.85; 3],
      );
      let matrix = |i| mul(root, translation([0., 0., i as f32 * crate::tile::PITCH]));
      let from: Vec<_> = (0..4).map(|i| (3 - i, matrix(i))).collect();
      let to: Vec<_> = (0..4).map(|i| (i, matrix(i))).collect();
      let backward = transform(seat(side), [-1., 0., 0.]);
      let paths = plan(&from, &to, 0., 600., backward, None, || 0.5).unwrap();
      for (key, path) in paths {
        let a = from.iter().find(|(id, _)| id == &key).unwrap().1;
        let b = to.iter().find(|(id, _)| id == &key).unwrap().1;
        let mid = path.pose(300.);
        let projection: f32 = (0..3)
          .map(|axis| (mid[12 + axis] - (a[12 + axis] + b[12 + axis]) / 2.) * backward[axis])
          .sum();
        assert!(projection > 0.);
        assert_eq!(mid[13], a[13]);
      }
    }
  }
  #[test]
  fn unchanged_and_incompatible_hands_need_no_sort_plan() {
    let hand = [(0, hand_matrix(0, false, false))];
    assert!(plan(&hand, &hand, 0., 200., [-1., 0., 0.], None, || 0.5).is_none());
    assert!(plan(&hand, &[], 0., 200., [-1., 0., 0.], None, || 0.5).is_none());
  }
}
