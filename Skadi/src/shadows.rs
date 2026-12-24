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

//! Skadi's two prepared opacity masks and cached, table-clipped tile contacts.
//! No light-space rendering, shadow maps or frame-time mask generation.
use crate::{
  math::*,
  mesh::MeshData,
  scene::{Move, Scene},
};

pub fn tile_mask() -> Vec<u8> {
  let kernel: Vec<_> = (-15..=15)
    .map(|i| (-0.5 * (i as f64 / 5.).powi(2)).exp())
    .collect();
  let weight: f64 = kernel.iter().sum();
  let profile: Vec<f64> = (0..64)
    .map(|coordinate| {
      kernel
        .iter()
        .enumerate()
        .filter_map(|(i, k)| {
          let sample = coordinate + i as i32 - 15;
          (16..48).contains(&sample).then_some(*k)
        })
        .sum::<f64>()
        / weight
    })
    .collect();
  let mut pixels = vec![0; 64 * 64 * 4];
  for y in 0..64 {
    for x in 0..64 {
      pixels[(y * 64 + x) * 4 + 3] = (130. * profile[x] * profile[y]).round() as u8;
    }
  }
  pixels
}
pub fn center_mask() -> Vec<u8> {
  let mut pixels = vec![0; 128 * 128 * 4];
  for y in 0..128 {
    for x in 0..128 {
      let dx = (((x as f64 + 0.5) / 128.) * 2. - 1.).abs() * 9.05;
      let dz = (((y as f64 + 0.5) / 128.) * 2. - 1.).abs() * 9.05;
      let distance = (dx - 7.65)
        .max(dz - 7.65)
        .max((dx + dz - (15.3 - 0.7)) / std::f64::consts::SQRT_2);
      let feather = (distance + 0.2).max(0.) / 0.5;
      pixels[(y * 128 + x) * 4 + 3] = (160. * (-0.5 * feather.powi(2)).exp()).round() as u8;
    }
  }
  pixels
}
/// Authored 256x32 turn-strip opacity, sampled with its original mip chain.
pub fn turn_mask() -> Vec<u8> {
  let mut pixels = vec![0; 256 * 32 * 4];
  for y in 0..32 {
    for x in 0..256 {
      let dx = ((((x as f64 + 0.5) / 256. - 0.5) * 7.1).abs() - 3.2).max(0.);
      let dy = ((y as f64 + 0.5) / 32. - 0.5) * 0.65;
      let distance = (dx.hypot(dy) - 0.055).max(0.);
      let alpha = (255. * (-(distance / 0.12).powi(2)).exp()).round() as u8;
      pixels[(y * 256 + x) * 4..(y * 256 + x + 1) * 4].copy_from_slice(&[255, 239, 195, alpha]);
    }
  }
  pixels
}
pub fn rect(matrix: Mat4) -> Option<[f32; 4]> {
  let mut min = [f32::INFINITY; 2];
  let mut max = [f32::NEG_INFINITY; 2];
  for x in [-2.4, 2.4] {
    for y in [-1.2, 1.2] {
      for z in [-1.8, 1.8] {
        let p = transform(matrix, [x, y, z]);
        for (i, axis) in [0, 2].into_iter().enumerate() {
          min[i] = min[i].min(p[axis]);
          max[i] = max[i].max(p[axis]);
        }
      }
    }
  }
  let r = [
    (min[0] - 1.8).max(-37.5),
    (max[0] + 1.8).min(37.5),
    (min[1] - 1.8).max(-37.5),
    (max[1] + 1.8).min(37.5),
  ];
  (r[0] < r[1] && r[2] < r[3]).then_some(r)
}
pub struct Contacts {
  pub patches: Vec<(i32, [f32; 4])>,
  pub uploads: usize,
  version: Option<u64>,
  next: f64,
  visible: bool,
}
impl Default for Contacts {
  fn default() -> Self {
    Self {
      patches: vec![],
      uploads: 0,
      version: None,
      next: f64::INFINITY,
      visible: false,
    }
  }
}
impl Contacts {
  // Only state changes and movement boundaries can invalidate the prepared batch.
  pub fn sync(&mut self, scene: &Scene, now: f64, visible: bool) -> Option<MeshData> {
    if self.version == Some(scene.version) && now < self.next && self.visible == visible {
      return None;
    }
    self.version = Some(scene.version);
    self.visible = visible;
    self.next = f64::INFINITY;
    let mut patches = vec![];
    if visible {
      for track in &scene.tracks {
        let landed = track.at + track.duration;
        let sorted = track.end();
        let sort_at = track.sort.as_ref().map_or_else(
          || {
            if track.deal_to.is_some() {
              track.sort_at
            } else {
              landed
            }
          },
          |path| path.at,
        );
        for at in [landed, sort_at, sorted] {
          if at > now {
            self.next = self.next.min(at);
          }
        }
        // A queued snapshot can replace a just-landed track before this batch
        // refreshes. An unchanged pose is settled even during its 1 ms sentinel.
        let stationary = track.sort.is_none()
          && matches!(track.movement, Move::Slide)
          && track.from == track.piece.matrix;
        let airborne = track.sort.as_ref().is_some_and(|path| path.airborne(now));
        let bounds = if airborne {
          None
        } else if stationary || (now >= landed && (now < sort_at || now >= sorted)) {
          rect(track.pose(now).matrix)
        } else if matches!(track.movement, Move::Slide) {
          // Hand spacing keeps its last prepared contacts until presentation settles.
          self
            .patches
            .iter()
            .find(|(key, _)| *key == track.piece.key)
            .map(|(_, r)| *r)
        } else {
          None
        };
        if let Some(bounds) = bounds {
          patches.push((track.piece.key, bounds));
        }
      }
    }
    if patches == self.patches {
      return None;
    }
    self.patches = patches;
    self.uploads += 1;
    let mut vertices = Vec::with_capacity(self.patches.len() * 6 * 13);
    for (_, [left, right, near, far]) in &self.patches {
      for [u, v] in [[0., 0.], [1., 0.], [1., 1.], [0., 0.], [1., 1.], [0., 1.]] {
        vertices.extend([
          left + (right - left) * u,
          0.035,
          near + (far - near) * v,
          0.,
          1.,
          0.,
          57. / 255.,
          48. / 255.,
          71. / 255.,
          1.,
          u,
          v,
          0.,
        ]);
      }
    }
    Some(MeshData { vertices })
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  use serde_json::json;
  #[test]
  fn compare_original_shadow_masks() {
    let masks: [&[u8]; 2] = [
      include_bytes!("../tests/fixtures/tile-shadow.rgba"),
      include_bytes!("../tests/fixtures/center-shadow.rgba"),
    ];
    for (index, (actual, expected)) in [tile_mask(), center_mask()]
      .into_iter()
      .zip(masks)
      .enumerate()
    {
      assert_eq!(
        actual, expected,
        "Prepared shadow mask {index} is byte-identical to Babylon"
      );
    }
  }
  #[test]
  fn contacts_clip_to_felt_and_stay_cached_during_playback() {
    assert_eq!(
      rect(translation([37., 1.2, 0.])),
      Some([32.8, 37.5, -3.6, 3.6])
    );
    assert_eq!(rect(translation([45., 1.2, 0.])), None);
    let mut scene = Scene::default();
    let state = json!({"currentRound":{"hand":[],"handsLengths":[0,0,0,0],"tableState":{"players":[101,-1,-2,-3]},"discards":[[8],[],[],[]]}});
    scene.update(&state, 0., true, false);
    let mut contacts = Contacts::default();
    assert!(contacts.sync(&scene, 0., true).is_some());
    assert_eq!(contacts.patches.len(), 1);
    assert!(contacts.sync(&scene, 300., true).is_none());
    scene.now = 400.;
    scene.version += 1;
    let track = &mut scene.tracks[0];
    track.at = 400.;
    track.duration = 450.;
    track.movement = Move::Discard;
    assert!(contacts.sync(&scene, 401., true).is_some());
    assert!(contacts.patches.is_empty());
    assert!(contacts.sync(&scene, 600., true).is_none());
    assert!(contacts.sync(&scene, 850., true).is_some());
    assert_eq!(contacts.patches.len(), 1);
    assert_eq!(contacts.uploads, 3);
    assert!(contacts.sync(&scene, 900., false).is_some());
    assert!(contacts.patches.is_empty());
  }
  #[test]
  fn retained_draw_contact_leaves_at_lift_start_and_returns_on_landing() {
    let mut state = json!({"currentMatchId":"table","currentRound":{
      "hand":[4,8,12,16,20,24,28,32,36,40,44,48,52,0],
      "drawnTile":{"player":101,"tile":0},"handsLengths":[14,0,0,0],
      "tableState":{"players":[101,102,103,104]},"discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    let drawn = scene
      .tracks
      .iter()
      .find(|t| t.piece.id == 0)
      .unwrap()
      .piece
      .key;
    let mut contacts = Contacts::default();
    contacts.sync(&scene, 0., true);
    assert!(contacts.patches.iter().any(|(key, _)| *key == drawn));

    state["currentRound"]["hand"]
      .as_array_mut()
      .unwrap()
      .retain(|id| *id != 28);
    state["currentRound"]["drawnTile"] = serde_json::Value::Null;
    state["currentRound"]["handsLengths"][0] = 13.into();
    state["currentRound"]["discards"][0] = json!([28]);
    scene.update(&state, 100., false, false);
    scene.begin_frame(140.);
    let track = scene.tracks.iter().find(|t| t.piece.key == drawn).unwrap();
    let start = track.sort.as_ref().unwrap().at;
    let end = track.end();
    let target = rect(track.piece.matrix).unwrap();
    assert_eq!(start, 590.);
    let neighbours: Vec<_> = contacts
      .patches
      .iter()
      .filter(|(key, _)| {
        *key != drawn
          && scene
            .tracks
            .iter()
            .any(|t| t.piece.key == *key && t.piece.zone == crate::scene::Zone::Hand)
      })
      .copied()
      .collect();

    contacts.sync(&scene, 140., true);
    contacts.sync(&scene, start - 1., true);
    assert!(contacts.patches.iter().any(|(key, _)| *key == drawn));
    assert!(contacts.sync(&scene, start, true).is_some());
    assert!(!contacts.patches.iter().any(|(key, _)| *key == drawn));
    let uploads = contacts.uploads;
    for now in [start + 1., start + 16., (start + end) / 2., end - 1.] {
      assert!(contacts.sync(&scene, now, true).is_none());
      assert!(!contacts.patches.iter().any(|(key, _)| *key == drawn));
      assert!(neighbours
        .iter()
        .all(|patch| contacts.patches.contains(patch)));
      assert_eq!(contacts.uploads, uploads);
    }
    scene.settle(end);
    assert!(contacts.sync(&scene, end, true).is_some());
    assert!(contacts.patches.contains(&(drawn, target)));
    assert!(contacts.sync(&scene, end + 16., true).is_none());
  }
  #[test]
  fn masks_keep_babylon_opacity_and_shape() {
    let tile = tile_mask();
    let center = center_mask();
    assert_eq!(tile[(32 * 64 + 32) * 4 + 3], 130);
    assert_eq!(tile[3], 0);
    assert_eq!(center[(64 * 128 + 64) * 4 + 3], 160);
    assert_eq!(center[3], 0);
    for pixels in [&tile, &center] {
      assert!(pixels.chunks_exact(4).all(|p| p[..3] == [0; 3]));
    }
  }
}
