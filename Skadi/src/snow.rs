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

//! Shared bounded snow/sakura physics. Airborne grains use gravity/drag;
//! sleeping grains form height fields. No game state or Canvas painting.
use serde::Serialize;

const STEP: f32 = 1. / 60.;
const CELL: f32 = 3.;
const LAYER: f32 = 2.2;
const MAX_LAYERS: usize = 8;
pub const CAPACITY: usize = 1536;
const RATE: f32 = 26.;
const SETTLING_CHANCE: f32 = 0.4;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Surface {
  pub key: String,
  pub left: f32,
  pub right: f32,
  pub top: f32,
}

#[cfg(test)]
mod tests {
  use super::*;

  fn surface(key: &str, x: f32, top: f32, width: f32) -> Surface {
    Surface {
      key: key.into(),
      left: x,
      right: x + width,
      top,
    }
  }
  fn advance(snow: &mut Snow, seconds: usize) {
    for _ in 0..seconds * 60 {
      snow.step();
    }
  }
  fn populated() -> Snow {
    let mut snow = Snow::default();
    snow.enable(true);
    snow.sync(&[surface("button", 0., 160., 1280.)]);
    advance(&mut snow, 20);
    snow
  }
  fn mass(snow: &Snow) -> usize {
    snow.flying.len()
      + snow
        .ledges
        .iter()
        .flat_map(|ledge| &ledge.columns)
        .map(Vec::len)
        .sum::<usize>()
  }
  #[test]
  fn snowfall_drifts_and_builds_stable_piles_without_losing_grains() {
    let snow = populated();
    let heights: Vec<_> = snow.ledges[0].columns.iter().map(Vec::len).collect();
    assert!(heights.iter().sum::<usize>() > 100);
    assert!(heights.iter().any(|&height| height > 1));
    assert!(heights
      .windows(2)
      .all(|pair| pair[0].abs_diff(pair[1]) <= 2));
    assert!(snow.flying.iter().any(|flake| flake.velocity[0].abs() > 2.));
    assert!(snow
      .flying
      .iter()
      .all(|flake| { flake.velocity[1] < 70. * flake.grain.fall_scale() + 1. }));
    assert_eq!(snow.count, mass(&snow));
  }
  #[test]
  fn disappearing_button_releases_its_entire_pile_and_it_falls() {
    let mut snow = populated();
    let count = snow.count;
    let grain = snow.ledges[0]
      .columns
      .iter()
      .find_map(|column| column.first())
      .unwrap()
      .id;
    let released: Vec<_> = snow.ledges[0]
      .columns
      .iter()
      .flatten()
      .map(|grain| (grain.id, 4. * grain.fall_scale()))
      .collect();
    snow.sync(&[]);
    assert!(snow.ledges.is_empty());
    assert_eq!(snow.flying.len(), count);
    let speeds: Vec<_> = released
      .iter()
      .map(|(id, expected)| {
        let flake = snow
          .flying
          .iter()
          .find(|flake| flake.grain.id == *id)
          .unwrap();
        assert!((flake.velocity[1] - expected).abs() < 0.001);
        flake.velocity[1]
      })
      .collect();
    assert!(
      speeds.iter().copied().fold(f32::NEG_INFINITY, f32::max)
        - speeds.iter().copied().fold(f32::INFINITY, f32::min)
        > 0.5
    );
    let before = snow
      .flying
      .iter()
      .find(|flake| flake.grain.id == grain)
      .unwrap()
      .position[1];
    advance(&mut snow, 1);
    let after = snow
      .flying
      .iter()
      .find(|flake| flake.grain.id == grain)
      .unwrap()
      .position[1];
    assert!(after > before + 30.);
    assert_eq!(snow.count, mass(&snow));
  }
  #[test]
  fn released_snow_can_land_on_a_lower_button() {
    let mut snow = populated();
    let ids: Vec<_> = snow.ledges[0]
      .columns
      .iter()
      .flatten()
      .map(|grain| grain.id)
      .collect();
    snow.sync(&[surface("lower", 0., 240., 1280.)]);
    advance(&mut snow, 3);
    assert!(snow.ledges[0]
      .columns
      .iter()
      .flatten()
      .any(|grain| ids.contains(&grain.id)));
    assert_eq!(snow.count, mass(&snow));
  }
  #[test]
  fn click_scatter_is_local_and_preserves_snow_mass() {
    let mut snow = populated();
    let count = snow.count;
    let before = snow.flying.len();
    let horizontal: std::collections::HashMap<_, _> = snow
      .flying
      .iter()
      .map(|flake| (flake.grain.id, flake.velocity[0]))
      .collect();
    snow.impulse([640., 174.]);
    assert!(snow.blown > 0);
    assert!(snow.flying.len() > before);
    assert_eq!(snow.count, count);
    assert_eq!(snow.count, mass(&snow));
    assert!(snow.ledges[0].columns.iter().flatten().count() > 0);
    assert!(snow.flying.iter().any(|flake| flake.velocity[1] < -40.));
    assert!(snow.flying.iter().all(|flake| {
      // Check the impulse itself: an airborne grain also has incoming wind
      // momentum, whereas a newly released grain starts from rest.
      let impulse = flake.velocity[0] - horizontal.get(&flake.grain.id).copied().unwrap_or(0.);
      (flake.position[0] - 640.) * impulse >= 0.
    }));
  }
  #[test]
  fn gravity_relaxes_a_steep_heap_and_spills_over_an_edge() {
    let mut snow = populated();
    let mut ledge = snow.ledges.remove(0);
    let grains: Vec<_> = ledge
      .columns
      .iter_mut()
      .flat_map(std::mem::take)
      .take(30)
      .collect();
    snow.count = grains.len();
    snow.flying.clear();
    ledge.columns = vec![grains, vec![], vec![], vec![]];
    ledge.surface.right = 12.;
    snow.ledges.push(ledge);
    for _ in 0..120 {
      snow.step();
    }
    let heights: Vec<_> = snow.ledges[0].columns.iter().map(Vec::len).collect();
    assert!(heights.iter().sum::<usize>() < 30);
    assert!(heights
      .windows(2)
      .all(|pair| pair[0].abs_diff(pair[1]) <= 1));
    assert_eq!(snow.count, mass(&snow));
  }
  #[test]
  fn population_and_draw_storage_remain_bounded_during_long_sessions() {
    let mut snow = populated();
    advance(&mut snow, 180);
    assert_eq!(snow.count, mass(&snow));
    assert!(snow.count <= CAPACITY);
    assert!(snow.ledges[0]
      .columns
      .iter()
      .all(|column| column.len() <= MAX_LAYERS));
    assert_eq!(snow.vertices().len(), snow.count * 5);
    assert!(snow.vertices.capacity() <= CAPACITY * 5);
    assert_eq!(
      snow
        .vertices
        .chunks_exact(5)
        .filter(|vertex| vertex[4] < 0.)
        .count(),
      snow.count - snow.flying.len()
    );
  }
  #[test]
  fn pause_does_not_catch_up_wall_time_and_disabling_releases_everything() {
    let mut snow = populated();
    snow.advance(1000.);
    let steps = snow.steps;
    snow.advance(100_000.);
    assert!(snow.steps - steps <= 6);
    snow.pause();
    let steps = snow.steps;
    snow.advance(500_000.);
    assert_eq!(snow.steps, steps);
    snow.enable(false);
    assert_eq!(snow.count, 0);
    assert!(snow.vertices().is_empty());
    assert!(snow.ledges.is_empty());
    assert_eq!(snow.flying.capacity(), 0);
    assert_eq!(snow.vertices.capacity(), 0);
  }
  #[test]
  fn clipped_and_cut_button_tops_match_the_visible_shape() {
    assert!(Surface::new(
      "hidden".into(),
      [20., 60., 100., 80.],
      Some([0., 80., 200., 100.])
    )
    .is_none());
    let mut top = Surface::new(
      "cut".into(),
      [20., 60., 100., 80.],
      Some([40., 40., 200., 100.]),
    )
    .unwrap();
    assert_eq!([top.left, top.right, top.top], [40., 112., 60.]);
    top.transform(8., 100., 0.5);
    assert_eq!([top.left, top.right, top.top], [28., 64., 130.]);
  }
  #[test]
  fn each_encounter_has_one_forty_percent_landing_decision() {
    let mut snow = Snow::default();
    snow.enable(true);
    snow.sync(&[surface("button", 80., 100., 40.)]);
    for id in 0..2000 {
      snow.flying.clear();
      for column in &mut snow.ledges[0].columns {
        column.clear();
      }
      snow.count = 1;
      snow.emission = 0.;
      snow.flying.push(Flake {
        grain: Grain {
          id,
          radius: 1.4,
          alpha: 1.,
          phase: 0.,
          expires: snow.elapsed + 100.,
        },
        position: [100., 98.],
        velocity: [0., 70.],
        passed: Vec::new(),
      });
      snow.step();
      let catches = snow.catches;
      for _ in 0..4 {
        snow.step();
      }
      // Rejection cannot turn into a landing on the following simulation step.
      assert_eq!(snow.catches, catches);
    }
    assert_eq!(snow.contacts, 2000);
    assert!(
      (740..860).contains(&snow.catches),
      "{} catches",
      snow.catches
    );
  }
  #[test]
  fn airborne_grains_keep_slightly_different_terminal_speeds() {
    let mut snow = Snow::default();
    snow.enable(true);
    for (id, radius) in [(u32::MAX - 1, 1.1), (u32::MAX, 1.75)] {
      snow.flying.push(Flake {
        grain: Grain {
          id,
          radius,
          alpha: 1.,
          phase: 0.,
          expires: 100.,
        },
        position: [640., 100.],
        velocity: [0., 70.],
        passed: Vec::new(),
      });
      snow.count += 1;
    }
    advance(&mut snow, 4);
    let small = snow
      .flying
      .iter()
      .find(|flake| flake.grain.id == u32::MAX - 1)
      .unwrap();
    let large = snow
      .flying
      .iter()
      .find(|flake| flake.grain.id == u32::MAX)
      .unwrap();
    assert!((small.velocity[1] - 61.6).abs() < 0.1);
    assert!((large.velocity[1] - 78.4).abs() < 0.1);
    assert!(large.position[1] - small.position[1] > 40.);
    assert_eq!(snow.count, mass(&snow));
  }
  #[test]
  fn sakura_emits_half_the_particles_while_snow_keeps_its_rate() {
    use crate::seasonal_settings::Kind;
    let emitted = [Kind::Snow, Kind::Sakura].map(|kind| {
      let mut particles = Snow::default();
      particles.set_emission_rate(kind.emission_rate());
      particles.enable(true);
      advance(&mut particles, 5);
      particles.serial
    });
    // Include the startup grain and tolerate the fixed-step fractional credit.
    assert!((130..=131).contains(&emitted[0]));
    assert!((65..=66).contains(&emitted[1]));
    assert!((emitted[0] as i32 - (2 * emitted[1] as i32 - 1)).abs() <= 1);
  }
}
impl Surface {
  pub fn new(key: String, rect: [f64; 4], clip: Option<[f64; 4]>) -> Option<Self> {
    let [x, y, w, h] = rect;
    if !rect.iter().all(|v| v.is_finite()) || w < 12. || h < 12. {
      return None;
    }
    Self::segment(key, x, x + w - 8., y, clip)
  }
  pub fn segment(key: String, x: f64, right: f64, y: f64, clip: Option<[f64; 4]>) -> Option<Self> {
    if ![x, right, y].iter().all(|value| value.is_finite()) {
      return None;
    }
    let [cx, cy, cw, ch] = clip.unwrap_or([0., 0., 1280., 768.]);
    // A clipped-off button top must not become an imaginary shelf at the clip.
    if y < cy || y > cy + ch || !(0. ..768.).contains(&y) {
      return None;
    }
    let left = x.max(cx).max(0.);
    let right = right.min(cx + cw).min(1280.);
    (right > left).then_some(Self {
      key,
      left: left as f32,
      right: right as f32,
      top: y as f32,
    })
  }
  pub fn transform(&mut self, left: f64, top: f64, scale: f64) {
    self.left = (left + self.left as f64 * scale) as f32;
    self.right = (left + self.right as f64 * scale) as f32;
    self.top = (top + self.top as f64 * scale) as f32;
  }
  pub fn same_top(&self, other: &Self) -> bool {
    // Include half of the widest button border (the 6px riichi highlight).
    (self.left - other.left).abs() <= 3.01
      && (self.right - other.right).abs() <= 3.01
      && (self.top - other.top).abs() <= 3.01
  }
}

#[derive(Clone, Copy)]
struct Grain {
  id: u32,
  radius: f32,
  alpha: f32,
  phase: f32,
  expires: f32,
}
impl Grain {
  fn fall_scale(self) -> f32 {
    // A stable ±12% variation from the existing size sample, retained while
    // settled. Larger flakes have slightly less drag; no per-frame randomness.
    0.88 + 0.24 * ((self.radius - 1.1) / 0.65).clamp(0., 1.)
  }
}
struct Flake {
  grain: Grain,
  position: [f32; 2],
  velocity: [f32; 2],
  passed: Vec<(String, f32)>,
}
struct Ledge {
  surface: Surface,
  columns: Vec<Vec<Grain>>,
}
impl Ledge {
  fn new(surface: Surface) -> Self {
    let count = ((surface.right - surface.left) / CELL).ceil() as usize;
    Self {
      surface,
      columns: vec![Vec::new(); count.max(1)],
    }
  }
  fn width(&self) -> f32 {
    (self.surface.right - self.surface.left) / self.columns.len() as f32
  }
  fn point(&self, column: usize, level: usize, grain: Grain) -> [f32; 2] {
    [
      self.surface.left + (column as f32 + 0.5 + grain.phase.sin() * 0.18) * self.width(),
      self.surface.top - (level as f32 + 0.5) * LAYER,
    ]
  }
  fn contact(&self, flake: &Flake, old: [f32; 2]) -> Option<(f32, usize)> {
    if flake.passed.iter().any(|(key, _)| *key == self.surface.key) {
      return None;
    }
    let [x, y] = flake.position;
    if y <= old[1]
      || y + flake.grain.radius < self.surface.top - MAX_LAYERS as f32 * LAYER
      || old[1] > self.surface.top
      || x.max(old[0]) < self.surface.left
      || x.min(old[0]) > self.surface.right
    {
      return None;
    }
    let first = ((x.min(old[0]) - self.surface.left) / self.width()).max(0.) as usize;
    let last =
      (((x.max(old[0]) - self.surface.left) / self.width()) as usize).min(self.columns.len() - 1);
    (first..=last)
      .filter_map(|column| {
        let top = self.surface.top - self.columns[column].len() as f32 * LAYER - flake.grain.radius;
        if old[1] > top + LAYER || y < top {
          return None;
        }
        let t = ((top - old[1]) / (y - old[1])).clamp(0., 1.);
        let hit_x = old[0] + (x - old[0]) * t;
        let left = self.surface.left + column as f32 * self.width();
        (hit_x >= left && hit_x <= left + self.width()).then_some((t, column))
      })
      .min_by(|a, b| a.0.total_cmp(&b.0))
  }
}

pub struct Snow {
  pub enabled: bool,
  flying: Vec<Flake>,
  ledges: Vec<Ledge>,
  vertices: Vec<f32>,
  count: usize,
  rng: u32,
  serial: u32,
  last: Option<f64>,
  accumulator: f32,
  emission: f32,
  emission_rate: f32,
  elapsed: f32,
  steps: u64,
  blown: u64,
  contacts: u64,
  catches: u64,
}
impl Default for Snow {
  fn default() -> Self {
    Self {
      enabled: false,
      flying: Vec::new(),
      ledges: Vec::new(),
      vertices: Vec::new(),
      count: 0,
      rng: 0x51ad1,
      serial: 0,
      last: None,
      accumulator: 0.,
      emission: 1.,
      emission_rate: RATE,
      elapsed: 0.,
      steps: 0,
      blown: 0,
      contacts: 0,
      catches: 0,
    }
  }
}
impl Snow {
  pub fn set_emission_rate(&mut self, rate: f32) {
    self.emission_rate = rate;
  }
  pub fn enable(&mut self, enabled: bool) {
    if self.enabled == enabled {
      return;
    }
    self.enabled = enabled;
    self.pause();
    if enabled {
      self.flying.reserve_exact(CAPACITY);
      self.vertices.reserve_exact(CAPACITY * 5);
    } else {
      self.flying = Vec::new();
      self.ledges = Vec::new();
      self.vertices = Vec::new();
      self.count = 0;
    }
  }
  pub fn pause(&mut self) {
    self.last = None;
    self.accumulator = 0.;
  }
  fn random(&mut self) -> f32 {
    self.rng = self.rng.wrapping_mul(1664525).wrapping_add(1013904223);
    (self.rng >> 8) as f32 / 16777216.
  }
  fn spawn(&mut self) {
    if self.count >= CAPACITY {
      return;
    }
    self.serial = self.serial.wrapping_add(1);
    let grain = Grain {
      id: self.serial,
      radius: 1.1 + self.random() * 0.65,
      alpha: 0.65 + self.random() * 0.3,
      phase: self.random() * std::f32::consts::TAU,
      expires: self.elapsed + 35. + self.random() * 25.,
    };
    let position = [self.random() * 1280., -4. - self.random() * 24.];
    let velocity = [0., (24. + self.random() * 24.) * grain.fall_scale()];
    self.flying.push(Flake {
      grain,
      position,
      velocity,
      passed: Vec::new(),
    });
    self.count += 1;
  }
  /// Called after actual UI geometry changes, including overlays and scrolling.
  pub fn sync(&mut self, surfaces: &[Surface]) {
    if !self.enabled {
      return;
    }
    let surfaces = &surfaces[..surfaces.len().min(128)];
    let mut i = 0;
    while i < self.ledges.len() {
      let next = surfaces
        .iter()
        .find(|s| s.key == self.ledges[i].surface.key);
      if let Some(next) =
        next.filter(|s| ((s.right - s.left) / CELL).ceil() as usize == self.ledges[i].columns.len())
      {
        self.ledges[i].surface = next.clone();
        i += 1;
      } else {
        let ledge = self.ledges.swap_remove(i);
        for (column, grains) in ledge.columns.iter().enumerate() {
          for (level, grain) in grains.iter().copied().enumerate() {
            self.flying.push(Flake {
              grain,
              position: ledge.point(column, level, grain),
              velocity: [grain.phase.sin() * 8., 4. * grain.fall_scale()],
              passed: Vec::new(),
            });
          }
        }
      }
    }
    for surface in surfaces.iter().take(128) {
      if !self
        .ledges
        .iter()
        .any(|ledge| ledge.surface.key == surface.key)
      {
        self.ledges.push(Ledge::new(surface.clone()));
      }
    }
  }
  pub fn advance(&mut self, now: f64) {
    let previous = self.last.replace(now).unwrap_or(now);
    if !self.enabled {
      return;
    }
    // Fixed steps, at most six per frame. Background tabs never catch up minutes
    // of weather or allow an impulse to tunnel through a button in one big step.
    self.accumulator += ((now - previous) / 1000.).clamp(0., 0.1) as f32;
    while self.accumulator + 1e-6 >= STEP {
      self.accumulator = (self.accumulator - STEP).max(0.);
      self.step();
    }
  }
  fn step(&mut self) {
    self.elapsed += STEP;
    self.steps += 1;
    self.emission += self.emission_rate * STEP;
    while self.emission >= 1. {
      self.emission -= 1.;
      self.spawn();
    }
    let wind = 12. * (self.elapsed * 0.31).sin() + 6. * (self.elapsed * 0.77).sin();
    let mut i = 0;
    while i < self.flying.len() {
      let flake = &mut self.flying[i];
      let old = flake.position;
      let drift = wind + 11. * (self.elapsed * 1.7 + flake.grain.phase).sin();
      flake.velocity[0] += (drift - flake.velocity[0]) * 1.4 * STEP;
      let drag = 2. / flake.grain.fall_scale();
      flake.velocity[1] += (140. - flake.velocity[1] * drag) * STEP;
      for axis in 0..2 {
        flake.position[axis] += flake.velocity[axis] * STEP;
      }
      // A missed ledge gets one lottery per encounter, never another lottery
      // every frame while the grain is still crossing its collision tolerance.
      // A click can lift it above that ledge to begin a later encounter.
      flake
        .passed
        .retain(|(_, top)| flake.position[1] + flake.grain.radius >= *top - LAYER * 2.);
      if flake.grain.expires <= self.elapsed
        || flake.position[1] > 776.
        || flake.position[0] < -32.
        || flake.position[0] > 1312.
      {
        self.flying.swap_remove(i);
        self.count -= 1;
        continue;
      }
      let contact = self
        .ledges
        .iter()
        .enumerate()
        .filter_map(|(ledge, surface)| {
          surface
            .contact(flake, old)
            .map(|(time, column)| (time, ledge, column))
        })
        .min_by(|a, b| a.0.total_cmp(&b.0));
      if let Some((_, ledge, column)) = contact {
        self.contacts += 1;
        if self.random() >= SETTLING_CHANCE {
          let surface = &self.ledges[ledge];
          let top = surface.surface.top - surface.columns[column].len() as f32 * LAYER;
          let passed = &mut self.flying[i].passed;
          if passed.len() == 128 {
            passed.remove(0);
          }
          passed.push((surface.surface.key.clone(), top));
          i += 1;
          continue;
        }
        self.catches += 1;
        let flake = self.flying.swap_remove(i);
        let grains = &mut self.ledges[ledge].columns[column];
        grains.push(flake.grain);
        // Warm controls melt the oldest bottom layer rather than cover labels
        // with an unbounded mountain after a long session.
        if grains.len() > MAX_LAYERS {
          grains.remove(0);
          self.count -= 1;
        }
      } else {
        i += 1;
      }
    }
    for ledge in &mut self.ledges {
      for column in &mut ledge.columns {
        let before = column.len();
        column.retain(|grain| grain.expires > self.elapsed);
        self.count -= before - column.len();
      }
      // Angle of repose: more than one grain of height difference sheds a
      // grain towards the lower neighbor. Alternate direction to avoid bias.
      let len = ledge.columns.len();
      for offset in 0..len {
        let column = if self.steps.is_multiple_of(2) {
          offset
        } else {
          len - 1 - offset
        };
        let height = ledge.columns[column].len();
        if height <= 1 {
          continue;
        }
        let left = if column == 0 {
          0
        } else {
          ledge.columns[column - 1].len()
        };
        let right = if column + 1 == len {
          0
        } else {
          ledge.columns[column + 1].len()
        };
        let go_left = left < right || (left == right && self.steps.is_multiple_of(2));
        let lower = if go_left { left } else { right };
        if height <= lower + 1 {
          continue;
        }
        let grain = ledge.columns[column].pop().unwrap();
        if (go_left && column == 0) || (!go_left && column + 1 == len) {
          let direction = if go_left { -1. } else { 1. };
          self.flying.push(Flake {
            grain,
            position: [
              if go_left {
                ledge.surface.left - 2.
              } else {
                ledge.surface.right + 2.
              },
              ledge.surface.top - height as f32 * LAYER,
            ],
            velocity: [direction * 14., 5. * grain.fall_scale()],
            passed: Vec::new(),
          });
        } else {
          let target = if go_left { column - 1 } else { column + 1 };
          ledge.columns[target].push(grain);
        }
      }
    }
  }
  pub fn impulse(&mut self, point: [f32; 2]) {
    if !self.enabled || !point.iter().all(|v| v.is_finite()) {
      return;
    }
    let kick = |position: [f32; 2], grain: Grain| {
      let dx = position[0] - point[0];
      let dy = position[1] - point[1];
      let distance = dx.hypot(dy);
      let strength = (1. - distance / 90.).max(0.);
      (strength > 0.08).then(|| {
        let direction = if distance < 0.1 {
          [grain.phase.cos(), -1.]
        } else {
          [dx / distance, dy / distance]
        };
        [
          direction[0] * 320. * strength,
          direction[1] * 320. * strength - 30. * strength,
        ]
      })
    };
    for flake in &mut self.flying {
      if let Some(velocity) = kick(flake.position, flake.grain) {
        for (axis, value) in velocity.into_iter().enumerate() {
          flake.velocity[axis] = (flake.velocity[axis] + value).clamp(-450., 450.);
        }
        self.blown += 1;
      }
    }
    for ledge in &mut self.ledges {
      for column in 0..ledge.columns.len() {
        for level in (0..ledge.columns[column].len()).rev() {
          let grain = ledge.columns[column][level];
          let position = ledge.point(column, level, grain);
          if let Some(velocity) = kick(position, grain) {
            ledge.columns[column].remove(level);
            self.flying.push(Flake {
              grain,
              position,
              velocity,
              passed: Vec::new(),
            });
            self.blown += 1;
          }
        }
      }
    }
  }
  pub fn vertices(&mut self) -> &[f32] {
    self.vertices.clear();
    let elapsed = self.elapsed;
    let mut add = |grain: Grain, [x, y]: [f32; 2], settled: bool| {
      let fade = ((grain.expires - elapsed) / 3.).clamp(0., 1.);
      self.vertices.extend_from_slice(&[
        x,
        y,
        grain.radius,
        if settled { 0.98 } else { grain.alpha } * fade,
        if settled {
          -grain.phase - 1.
        } else {
          grain.phase
        },
      ]);
    };
    for flake in &self.flying {
      add(flake.grain, flake.position, false);
    }
    for ledge in &self.ledges {
      for (column, grains) in ledge.columns.iter().enumerate() {
        for (level, grain) in grains.iter().copied().enumerate() {
          add(grain, ledge.point(column, level, grain), true);
        }
      }
    }
    &self.vertices
  }
  pub fn inspect(&self) -> serde_json::Value {
    let particles = self
      .flying
      .iter()
      .map(|flake| {
        serde_json::json!({"id":flake.grain.id,"position":flake.position,
        "velocity":flake.velocity,"radius":flake.grain.radius,"surface":null})
      })
      .chain(self.ledges.iter().flat_map(|ledge| {
        ledge
          .columns
          .iter()
          .enumerate()
          .flat_map(move |(column, grains)| {
            grains
              .iter()
              .copied()
              .enumerate()
              .map(move |(level, grain)| {
                serde_json::json!({"id":grain.id,"position":ledge.point(column,level,grain),
            "velocity":[0,0],"radius":grain.radius,"surface":ledge.surface.key})
              })
          })
      }))
      .collect::<Vec<_>>();
    serde_json::json!({"enabled":self.enabled,"capacity":CAPACITY,"count":self.count,
      "falling":self.flying.len(),"settled":self.count-self.flying.len(),
      "steps":self.steps,"blown":self.blown,"particles":particles,
      "settlingChance":SETTLING_CHANCE,"contacts":self.contacts,"catches":self.catches,
      "emissionRate":self.emission_rate,
      "surfaces":self.ledges.iter().map(|ledge| &ledge.surface).collect::<Vec<_>>()})
  }
}
