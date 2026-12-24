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

//! Appearance belongs to a physical tile. Concealed opponents own separate,
//! temporary backs; exposing a discard transfers that back to its physical ID.
use crate::scene::{Move, Piece, Scene};
use std::collections::HashMap;
#[derive(Default)]
pub struct Backs {
  pub physical: Vec<[f32; 4]>,
  anonymous: HashMap<i32, [f32; 4]>,
  seed: u32,
  version: Option<u64>,
}
impl Backs {
  fn next(&mut self, deterministic: bool) -> [f32; 4] {
    let mut random = || {
      if deterministic {
        self.seed ^= self.seed << 13;
        self.seed ^= self.seed >> 17;
        self.seed ^= self.seed << 5;
        self.seed as f64 / 4294967296.
      } else {
        js_sys::Math::random()
      }
    };
    [
      (random() * 0.375) as f32,
      (random() * 0.375) as f32,
      0.625,
      0.,
    ]
  }
  pub fn sync(&mut self, scene: &Scene, previous: &[Piece], next: &[Piece], deterministic: bool) {
    if self.physical.is_empty() {
      self.seed = 0x5f356495;
      for _ in 0..136 {
        let crop = self.next(deterministic);
        self.physical.push(crop);
      }
    }
    if self.version == Some(scene.version) {
      return;
    }
    for track in &scene.tracks {
      if !matches!(track.movement, Move::Discard) || track.piece.id < 0 {
        continue;
      }
      if let Some(source) = previous.iter().find(|p| {
        p.id < 0
          && p
            .matrix
            .iter()
            .zip(track.from)
            .all(|(a, b)| (*a - b).abs() < 0.00001)
      }) {
        if let Some(crop) = self.anonymous.get(&source.key) {
          self.physical[track.piece.id as usize] = *crop;
        }
      }
    }
    self
      .anonymous
      .retain(|key, _| next.iter().any(|p| p.id < 0 && p.key == *key));
    for piece in next.iter().filter(|p| p.id < 0) {
      if !self.anonymous.contains_key(&piece.key) {
        let crop = self.next(deterministic);
        self.anonymous.insert(piece.key, crop);
      }
    }
    self.version = Some(scene.version);
  }
  pub fn get(&self, piece: &Piece) -> Option<[f32; 4]> {
    if piece.id >= 0 {
      self.physical.get(piece.id as usize).copied()
    } else {
      self.anonymous.get(&piece.key).copied()
    }
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  use crate::scene::pieces;
  use serde_json::json;
  #[test]
  fn physical_crops_follow_ids_and_anonymous_backs_use_their_own_stream() {
    let state = json!({"currentRound":{"hand":[4,0],"handsLengths":[2,1,0,0],"tableState":{"players":[101,-1,-2,-3]}}});
    let mut next = pieces(&state, false, &[0.5; 4]);
    let mut scene = Scene::default();
    scene.version = 1;
    let mut backs = Backs::default();
    backs.sync(&scene, &[], &next, true);
    let zero = next.iter().find(|p| p.id == 0).unwrap();
    let four = next.iter().find(|p| p.id == 4).unwrap();
    let hidden = next.iter().find(|p| p.id < 0).unwrap();
    assert_eq!(backs.get(zero).unwrap()[0], 0.19821215100819245_f64 as f32);
    assert_eq!(backs.get(four).unwrap()[0], 0.061739235097775236_f64 as f32);
    assert_eq!(
      backs.get(hidden).unwrap()[0],
      0.10859198332764208_f64 as f32
    );
    let physical = backs.physical.clone();
    let anonymous = backs.get(hidden);
    next.reverse();
    scene.version += 1;
    backs.sync(&scene, &[], &next, true);
    assert_eq!(backs.physical, physical);
    assert_eq!(
      backs.get(next.iter().find(|p| p.id < 0).unwrap()),
      anonymous
    );
    scene.version += 1;
    backs.sync(&scene, &[], &[], true);
    assert!(backs.anonymous.is_empty());
  }
}
