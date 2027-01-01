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

//! Physical tile ownership and poses in the original table's world units.
use crate::{
  math::*,
  model::{self, Data},
};
use serde_json::Value as V;
use std::{
  collections::HashMap,
  f32::consts::{FRAC_PI_2 as Q, PI},
};
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Zone {
  Hand,
  River,
  Meld,
  Reveal,
}
#[derive(Clone)]
pub struct Piece {
  pub key: i32,
  pub id: i32,
  pub side: usize,
  pub zone: Zone,
  pub index: usize,
  pub matrix: Mat4,
  pub flags: u32,
  pub alpha: f32,
  pub drawn: bool,
}
pub fn hand_matrix(index: usize, drawn: bool, replay: bool) -> Mat4 {
  let s = if replay { 0.58 } else { 0.65 };
  mul(
    mul(
      camera(),
      trs(
        [3., if replay { -11.8 } else { -12. }, 46.],
        [0., Q, -Q],
        [s; 3],
      ),
    ),
    translation([
      0.,
      0.,
      (-27.25 + index as f64 * crate::tile::PITCH as f64 + if drawn { 0.5 } else { 0. }) as f32,
    ]),
  )
}
/// GPU models use a camera-aligned table frame. Canonical world space retains
/// the same absolute player seats for every viewer.
pub fn canonical_world(matrix: Mat4, local: usize) -> Mat4 {
  mul(seat(local), matrix)
}
pub fn relative_pose(p: &Piece, replay: bool) -> Mat4 {
  let parent = match p.zone {
    Zone::Hand if p.side == 0 => mul(
      camera(),
      trs(
        [3., if replay { -11.8 } else { -12. }, 46.],
        [0., Q, -Q],
        [if replay { 0.58 } else { 0.65 }; 3],
      ),
    ),
    Zone::Hand | Zone::Reveal => mul(hand_world(p.side), scaling([0.85; 3])),
    Zone::River => mul(
      translation(
        [
          [
            11.,
            crate::tile::HALF_THICKNESS * crate::tile::RIVER_SCALE,
            -10.7,
          ],
          [
            10.7,
            crate::tile::HALF_THICKNESS * crate::tile::RIVER_SCALE,
            11.,
          ],
          [
            -11.,
            crate::tile::HALF_THICKNESS * crate::tile::RIVER_SCALE,
            10.7,
          ],
          [
            -10.7,
            crate::tile::HALF_THICKNESS * crate::tile::RIVER_SCALE,
            -11.,
          ],
        ][p.side],
      ),
      rotation([0., -(p.side as f32) * Q, 0.]),
    ),
    Zone::Meld => seat(p.side),
  };
  mul(inverse_affine(parent), p.matrix)
}
fn hand_world(side: usize) -> Mat4 {
  mul(
    seat(side),
    trs(
      [30., crate::tile::HALF_LENGTH * 0.85, 12.],
      [0., 0., -Q],
      [1.; 3],
    ),
  )
}
fn reveal_matrix(side: usize, index: usize, drawn: bool, elapsed: f64) -> Mat4 {
  use crate::tile::{HALF_LENGTH, HALF_THICKNESS, PITCH, WIDTH};
  let pivot = [HALF_LENGTH, -HALF_THICKNESS, 0.];
  let slide = (elapsed / 200.).clamp(0., 1.) as f32;
  let opening = (((elapsed - 200.) / 350.).clamp(0., 1.) as f32).powi(2);
  let angle = if drawn && elapsed < 200. {
    Q * slide * slide
  } else if drawn {
    Q
  } else {
    Q * opening
  };
  let root = mul(
    translation([0., WIDTH * 0.5 * slide, 0.]),
    mul(
      translation(pivot),
      mul(rotation([0., 0., angle]), translation(scale(pivot, -1.))),
    ),
  );
  mul(
    mul(hand_world(side), scaling([0.85; 3])),
    mul(
      root,
      translation([
        0.,
        0.,
        -39.85 + index as f32 * PITCH + if drawn { WIDTH * 0.6 } else { 0. },
      ]),
    ),
  )
}

/// Stable original cosmetic rotation, retained for each river's lifetime.
fn original_jitter(factor: f64) -> f64 {
  let mut crc = u32::MAX;
  for byte in factor.to_string().bytes() {
    crc ^= byte as u32;
    for _ in 0..8 {
      crc = (crc >> 1) ^ (0xedb88320 & 0u32.wrapping_sub(crc & 1));
    }
  }
  -0.05 + 0.01 * ((!crc) % 10) as f64
}
// Melds keep their existing subtle variation and layout.
fn jitter(factor: f64) -> f64 {
  original_jitter(factor) * (crate::tile::GAP / crate::tile::LENGTH) as f64 * 16.
}
pub(crate) fn discard_angle(s: &V, factor: f64) -> f64 {
  if crate::tile::sloppy(s) {
    original_jitter(factor)
  } else {
    0.
  }
}
#[cfg(target_arch = "wasm32")]
fn cosmetic_random() -> f64 {
  js_sys::Math::random()
}
#[cfg(not(target_arch = "wasm32"))]
fn cosmetic_random() -> f64 {
  0.5
}
pub fn pieces(s: &V, revealing: bool, discard_factors: &[f64; 4]) -> Vec<Piece> {
  let r = &s["currentRound"];
  let local = model::local(r);
  let replay = &s["replay"];
  let mut out = vec![];
  if !s["currentGame"]["greeting"].is_null() {
    return out;
  }
  if !revealing
    && (!s["currentGame"]["roundConfirmationScreen"].is_null()
      || !s["currentGame"]["sessionResult"].is_null())
  {
    return out;
  }
  let river_gap = if crate::tile::sloppy(s) {
    crate::tile::GAP
  } else {
    0.
  };
  let river_depth = crate::tile::river_footprint(
    false,
    if crate::tile::sloppy(s) {
      crate::tile::MAX_DISCARD_ANGLE
    } else {
      0.
    },
  )[1];
  let river_row_pitch = river_depth + river_gap;
  for side in 0..4 {
    let j = (local + side) % 4;
    let root = hand_world(side);
    let owner = &r["tableState"]["players"][j];
    let reveal = &s["currentGame"]["roundConfirmationScreen"]["revealedHands"][owner.to_string()];
    let opening = revealing && reveal["hand"].is_array();
    let hand: Vec<i32> = if opening {
      let mut h: Vec<_> = reveal["hand"].list().iter().map(Data::n).collect();
      h.sort_by_key(|&id| (reveal["drawnTile"] == id, id));
      h
    } else if replay.is_object() {
      let mut h: Vec<_> = replay["frame"]["hands"][j]
        .list()
        .iter()
        .map(Data::n)
        .collect();
      h.sort_by_key(|&id| {
        (
          r["drawnTile"]["player"] == *owner && r["drawnTile"]["tile"] == id,
          id,
        )
      });
      h
    } else if side == 0 {
      model::hand(r, s["automation"]["sortHand"] != false)
    } else {
      vec![-1; r["handsLengths"][j].n().clamp(0, 14) as usize]
    };
    for (i, &id) in hand.iter().enumerate() {
      let drawn = if opening {
        reveal["drawnTile"] == id
      } else if replay.is_object() {
        r["drawnTile"]["player"] == *owner
          && if id < 0 {
            i == hand.len() - 1
          } else {
            r["drawnTile"]["tile"] == id
          }
      } else if side == 0 {
        model::separate_draw(r, id)
      } else {
        r["drawnTile"]["player"] == *owner && i == hand.len() - 1
      };
      let matrix = if opening {
        reveal_matrix(side, i, drawn, 550.)
      } else if side == 0 {
        hand_matrix(i, drawn, replay.is_object())
      } else {
        mul(
          mul(
            if replay["showAll"].yes() {
              let mut flat = root;
              flat[13] = crate::tile::HALF_THICKNESS * 0.85;
              flat
            } else {
              root
            },
            scaling([0.85; 3]),
          ),
          mul(
            translation([
              0.,
              0.,
              (-39.85 + i as f64 * crate::tile::PITCH as f64 + if drawn { 0.5 } else { 0. }) as f32,
            ]),
            rotation([0., 0., if replay["showAll"].yes() { Q } else { 0. }]),
          ),
        )
      };
      out.push(Piece {
        key: if id < 0 {
          1000 + j as i32 * 20 + i as i32
        } else {
          id
        },
        id,
        side,
        zone: if opening { Zone::Reveal } else { Zone::Hand },
        index: i,
        matrix,
        flags: if side > 0 && replay.is_object() && !replay["showAll"].yes() && !opening {
          64
        } else {
          0
        },
        alpha: 1.,
        drawn,
      });
    }
    let dis_pos = [
      [
        11.,
        crate::tile::HALF_THICKNESS * crate::tile::RIVER_SCALE,
        -10.7,
      ],
      [
        10.7,
        crate::tile::HALF_THICKNESS * crate::tile::RIVER_SCALE,
        11.,
      ],
      [
        -11.,
        crate::tile::HALF_THICKNESS * crate::tile::RIVER_SCALE,
        10.7,
      ],
      [
        -10.7,
        crate::tile::HALF_THICKNESS * crate::tile::RIVER_SCALE,
        -11.,
      ],
    ];
    let dis = mul(
      translation(dis_pos[side]),
      rotation([0., -(side as f32) * Q, 0.]),
    );
    let mut cursor = 0.;
    for (i, t) in r["discards"][j].list().iter().enumerate() {
      if i == 6 || i == 12 {
        cursor = 0.;
      }
      let row = (i / 6).min(2);
      let sideways = r["riichiOnTile"][j] == i;
      let angle = discard_angle(s, i as f64 * discard_factors[side]) as f32;
      let [span, depth] = crate::tile::river_footprint(sideways, angle);
      // All front edges align, including the shorter, sideways riichi tile.
      let x = river_depth - depth / 2. + river_row_pitch * row as f32 + river_gap;
      let z = cursor + span / 2. + river_gap;
      cursor += span + river_gap;
      let matrix = mul(
        dis,
        trs(
          [x, 0., z],
          [
            0.,
            (if sideways {
              std::f64::consts::FRAC_PI_2
            } else {
              0.
            } + angle as f64) as f32,
            0.,
          ],
          [crate::tile::RIVER_SCALE; 3],
        ),
      );
      out.push(Piece {
        key: t.n(),
        id: t.n(),
        side,
        zone: Zone::River,
        index: i,
        matrix,
        flags: if replay["showTsumogiri"] != false
          && replay["frame"]["tsumogiri"].list().contains(t)
        {
          32
        } else {
          0
        },
        alpha: 1.,
        drawn: false,
      });
    }
    let melds: Vec<_> = r["melds"][j]
      .list()
      .iter()
      .map(|m| model::meld_layout(r, j, m))
      .collect();
    let mut z = 23.5 - crate::tile::HALF_WIDTH;
    let mut meld_scale = 0.8;
    if !melds.is_empty() {
      // Preserve the corner anchor and reserve the remaining hand's widest
      // final pose. Four open kans need a slightly smaller row to fit both.
      let row_end = 16.2 + meld_scale * z;
      let count = 14usize.saturating_sub(3 * melds.len()).max(1);
      let hand_end = reveal_matrix(0, count - 1, true, 550.)[14] + crate::tile::HALF_WIDTH * 0.85;
      let occupied = melds
        .iter()
        .map(|(_, width)| width + crate::tile::GAP)
        .sum::<f32>();
      meld_scale = ((row_end - hand_end - crate::tile::GAP * 2.) / occupied).min(meld_scale);
      if meld_scale < 0.8 {
        z = (row_end - 16.2) / meld_scale;
      }
    }
    for (tiles, width) in melds {
      z -= width + crate::tile::GAP;
      for p in tiles {
        let pos = [
          33.48
            - meld_scale
              * (if p.turned {
                crate::tile::HALF_WIDTH
              } else {
                crate::tile::HALF_LENGTH
              } + if p.stacked {
                crate::tile::WIDTH + crate::tile::GAP
              } else {
                0.
              }),
          crate::tile::HALF_THICKNESS * meld_scale,
          16.2 + meld_scale * (z + p.x),
        ];
        let matrix = mul(
          seat(side),
          trs(
            pos,
            [
              if p.hidden { PI } else { 0. },
              (if p.turned { Q as f64 } else { 0. }
                + jitter((p.source_index + 1) as f64 * discard_factors[j])) as f32,
              0.,
            ],
            [meld_scale; 3],
          ),
        );
        out.push(Piece {
          key: p.id,
          id: p.id,
          side,
          zone: Zone::Meld,
          index: 0,
          matrix,
          flags: 0,
          alpha: 1.,
          drawn: false,
        });
      }
    }
  }
  for p in &mut out {
    if p.id < 0 || p.flags & 64 != 0 {
      continue;
    }
    let seat = (local + p.side) % 4;
    if p.zone == Zone::River
      && r["lastDiscard"] == p.id
      && !r["canDiscard"].yes()
      && replay.is_null()
      && s["connection"]["connected"] != false
      && !s["connection"]["resynchronizing"].yes()
      && s["currentGame"]["roundConfirmationScreen"].is_null()
      && s["currentGame"]["sessionResult"].is_null()
      && model::offers(r)
        .iter()
        .any(|(kind, _)| matches!(*kind, "ron" | "chi" | "pon" | "daiminkan"))
    {
      p.flags |= 128;
    }
    if r["redDora"] != false && matches!(p.id, 19 | 55 | 91) {
      p.flags |= 1;
    }
    if r["doraHighlights"] != false && model::dora(p.id, r) {
      p.flags |= 4;
    }
    if p.zone == Zone::Hand {
      if p.side == 0 && replay.is_null() && !model::legal(r, p.id) {
        p.flags |= 16;
      }
      if replay["showAll"].yes()
        && replay["showWaits"] != false
        && replay["waits"]
          .list()
          .iter()
          .enumerate()
          .any(|(other, w)| other != seat && w.list().iter().any(|t| t.n() == p.id / 4))
      {
        p.flags |= 8;
      }
    }
  }
  out
}
#[derive(Clone, Copy, Debug)]
pub enum Move {
  Slide,
  Draw,
  Discard,
  Meld,
  Deal,
  Reveal,
}
pub struct Track {
  pub piece: Piece,
  pub from: Mat4,
  pub at: f64,
  pub duration: f64,
  pub movement: Move,
  pub deal_to: Option<Mat4>,
  pub sort_at: f64,
  pub sort: Option<crate::hand_sort::Path>,
}
impl Track {
  pub fn end(&self) -> f64 {
    self.sort.as_ref().map_or_else(
      || {
        if self.deal_to.is_some() {
          self.sort_at + 200.
        } else {
          self.at + self.duration
        }
      },
      crate::hand_sort::Path::end,
    )
  }
  pub fn active(&self, now: f64) -> bool {
    (self.duration > 1. || self.sort.is_some()) && now < self.end()
  }
  pub fn pose(&self, now: f64) -> Piece {
    let mut p = self.piece.clone();
    if let Some(path) = &self.sort {
      if now >= path.at {
        p.matrix = path.pose(now);
        return p;
      } else if self.deal_to.is_none() {
        p.matrix = self.from;
        return p;
      }
    }
    if matches!(self.movement, Move::Reveal) {
      p.matrix = reveal_matrix(p.side, p.index, p.drawn, now - self.at);
      return p;
    }
    if let Some(deal_to) = self.deal_to {
      if now >= self.sort_at {
        p.matrix = mix_transform(
          deal_to,
          p.matrix,
          ((now - self.sort_at) / 200.).clamp(0., 1.) as f32,
        );
        return p;
      }
      let t = ((now - self.at) / self.duration).clamp(0., 1.) as f32;
      p.matrix = mix_transform(self.from, deal_to, (t * Q).sin());
      p.alpha = t;
      return p;
    }
    if self.duration <= 1. || now >= self.at + self.duration {
      return p;
    }
    let t = ((now - self.at) / self.duration).clamp(0., 1.) as f32;
    let eased = match self.movement {
      Move::Discard => {
        if t < 0.5 {
          4. * t * t * t
        } else {
          1. - (-2. * t + 2.).powi(3) / 2.
        }
      }
      Move::Draw | Move::Deal | Move::Meld => (t * Q).sin(),
      Move::Slide if p.zone == Zone::Hand => t * t * (3. - 2. * t),
      _ => t,
    };
    p.matrix = mix_transform(self.from, p.matrix, eased);
    if matches!(self.movement, Move::Discard) {
      let distance = dot(
        sub(
          [self.from[12], self.from[13], self.from[14]],
          [p.matrix[12], p.matrix[13], p.matrix[14]],
        ),
        sub(
          [self.from[12], self.from[13], self.from[14]],
          [p.matrix[12], p.matrix[13], p.matrix[14]],
        ),
      )
      .sqrt();
      p.matrix[13] += (PI * eased).sin() * (distance * 0.15).min(4.);
    }
    if matches!(self.movement, Move::Draw | Move::Meld | Move::Deal) {
      p.alpha *= t;
    }
    p
  }
}
struct FrameStart {
  at: f64,
  effect_from: usize,
  sticks_before: [f64; 4],
}
pub enum WinAnchor {
  Fixed(Vec3, f64),
  Discard(i32),
  Draw { id: i32, side: usize },
}
pub struct WinEffect {
  pub player: i64,
  pub style: String,
  pub anchor: WinAnchor,
  pub at: f64,
}
impl WinEffect {
  pub fn duration(&self, reduced: bool) -> f64 {
    if reduced {
      450.
    } else {
      crate::effects::duration(&self.style)
    }
  }
  pub fn active(&self, now: f64, reduced: bool) -> bool {
    now >= self.at && now < self.at + self.duration(reduced)
  }
}
#[derive(Default)]
pub struct Scene {
  first_frame: Option<FrameStart>,
  released: Option<(i32, Mat4)>,
  pub version: u64,
  pub tracks: Vec<Track>,
  pub state: V,
  pub now: f64,
  pub reduced: bool,
  pub end: f64,
  pub landed: f64,
  pub reveal_at: f64,
  pub effects: Vec<(String, i32, f64)>,
  // Keep expired wins until the next hand so late settlement cannot replay them.
  pub wins: Vec<WinEffect>,
  pub sticks: [f64; 4],
  pub animations: HashMap<i32, std::collections::BTreeMap<String, u32>>,
  pub history: Vec<V>,
  discard_factors: Option<[f64; 4]>,
}
/// Pick a hand slot from its actual camera projection, including the draw gap.
pub fn hand_slot(round: &V, sort: bool, x: f32) -> usize {
  model::hand(round, sort)
    .iter()
    .enumerate()
    .map(|(index, id)| {
      let [left, _, width, _] = bounds(hand_matrix(index, model::separate_draw(round, *id), false));
      (index, ((left + width / 2.) as f32 - x).abs())
    })
    .min_by(|a, b| a.1.total_cmp(&b.1))
    .map_or(0, |(index, _)| index)
}

impl Scene {
  pub fn queue_win(&mut self, effect: WinEffect) {
    if !self.wins.iter().any(|win| win.player == effect.player) {
      self.wins.push(effect);
    }
  }
  /// Hold the submitted drop pose until the authoritative discard starts its flight.
  pub fn release_tile(&mut self, id: i32, point: [f32; 2], hover: i32, now: f64) {
    self.released = self
      .poses(now, hover, Some((id, point[0], point[1])))
      .into_iter()
      .find(|p| p.id == id && p.side == 0 && p.zone == Zone::Hand)
      .map(|p| (id, p.matrix));
  }
  fn release_matrix(&self, piece: &Piece) -> Option<Mat4> {
    self
      .released
      .filter(|(id, _)| piece.id == *id && piece.side == 0 && piece.zone == Zone::Hand)
      .map(|(_, matrix)| matrix)
  }
  /// The dragged hand already previewed its gap; release commits its final poses.
  pub fn place_hand(&mut self, s: &V, now: f64) {
    let round = &s["currentRound"];
    let order = model::hand(round, s["automation"]["sortHand"] != false);
    for track in self
      .tracks
      .iter_mut()
      .filter(|t| t.piece.side == 0 && t.piece.zone == Zone::Hand)
    {
      let Some(index) = order.iter().position(|id| *id == track.piece.id) else {
        continue;
      };
      track.piece.index = index;
      track.piece.drawn = model::separate_draw(round, track.piece.id);
      track.piece.matrix = hand_matrix(index, track.piece.drawn, s["replay"].is_object());
      track.from = track.piece.matrix;
      track.at = now;
      track.duration = 0.;
      track.deal_to = None;
      track.sort = None;
    }
    self.state = s.clone();
    self.now = now;
    self.version += 1;
    self.settle(now);
    if !self.tracks.iter().any(|t| t.active(now)) {
      self.first_frame = None;
    }
  }
  pub fn update(&mut self, s: &V, now: f64, restore: bool, reduced: bool) {
    let effect_from = self.effects.len();
    let sticks_before = self.sticks;
    if restore {
      self.first_frame = None;
    }
    self.reduced = reduced;
    let r = &s["currentRound"];
    let old = &self.state;
    let prev = &old["currentRound"];
    let revealing = s["currentGame"]["roundConfirmationScreen"].is_object();
    if restore
      || old["currentMatchId"] != s["currentMatchId"]
      || (old["currentGame"]["roundConfirmationScreen"].is_object() && !revealing)
    {
      self.wins.clear();
    }
    let round_changed = prev["tableState"]["currentRound"] != r["tableState"]["currentRound"]
      || prev["tableState"]["honbaCount"] != r["tableState"]["honbaCount"];
    if restore
      || round_changed
      || old["currentMatchId"] != s["currentMatchId"]
      || revealing
      || s["currentGame"]["greeting"].is_object()
    {
      self.released = None;
    }
    if self.discard_factors.is_none() || old["currentMatchId"] != s["currentMatchId"] {
      self.discard_factors = Some(std::array::from_fn(|_| {
        if s["deterministicBacks"].yes() || s["replay"].is_object() {
          0.5
        } else {
          cosmetic_random()
        }
      }));
    }
    let next = pieces(s, revealing, self.discard_factors.as_ref().unwrap());
    let mut current: HashMap<_, _> = self
      .tracks
      .iter()
      .map(|t| {
        let mut piece = t.pose(now);
        if let Some(matrix) = self.release_matrix(&piece) {
          piece.matrix = matrix;
        }
        (t.piece.key, piece)
      })
      .collect();
    // Concealed live hands use slot keys, not physical tile IDs. Resolve a
    // newly revealed discard from its public origin rather than always using
    // the separate draw. When a hand tile leaves, the draw fills its vacated slot.
    if !restore && s["replay"].is_null() {
      for p in next
        .iter()
        .filter(|p| p.zone == Zone::River && r["lastDiscard"] == p.id)
      {
        if current.contains_key(&p.key) {
          continue;
        }
        let from_hand = r["lastDiscardTsumogiri"] == false;
        let origin = current
          .values()
          .filter(|old| old.side == p.side && old.zone == Zone::Hand && old.id < 0)
          .filter(|old| !from_hand || !old.drawn)
          .max_by_key(|old| old.index)
          .cloned();
        if let Some(mut origin) = origin {
          if from_hand {
            if let Some(mut draw) = current
              .values()
              .find(|old| old.side == p.side && old.zone == Zone::Hand && old.drawn)
              .cloned()
            {
              draw.key = origin.key;
              draw.index = origin.index;
              current.insert(draw.key, draw);
            }
          }
          origin.key = p.key;
          origin.id = p.id;
          current.insert(p.key, origin);
        }
      }
    }
    if !restore
      && !round_changed
      && self.tracks.len() == next.len()
      && self.tracks.iter().zip(&next).all(|(track, p)| {
        track.piece.key == p.key && track.piece.zone == p.zone && track.piece.matrix == p.matrix
      })
    {
      for (track, p) in self.tracks.iter_mut().zip(&next) {
        track.piece.flags = p.flags;
      }
      self.state = s.clone();
      return;
    }
    self.version += 1;
    self.history.push(serde_json::json!({"phase":"start","turn":r["tableState"]["currentTurn"],"discards":r["discards"].list().iter().map(|d|d.list().len()).collect::<Vec<_>>()}));
    if self.history.len() > 128 {
      self.history.remove(0);
    }
    let fresh = old.is_null() || restore || reduced;
    if old["currentMatchId"] != s["currentMatchId"] {
      self.animations.clear();
    }
    let opening = revealing && old["currentGame"]["roundConfirmationScreen"].is_null() && !fresh;
    let dealing = !fresh
      && !revealing
      && s["replay"].is_null()
      && r["hand"].list().len() >= 13
      && (prev["hand"].list().is_empty()
        || round_changed
        || old["currentGame"]["greeting"].is_object()
        || old["currentGame"]["roundConfirmationScreen"].is_object());
    if restore {
      self.effects.clear();
      self.landed = f64::NEG_INFINITY;
    }
    let opening_at = now
      + if opening
        && next.iter().any(|p| {
          p.zone == Zone::Meld && current.get(&p.key).is_none_or(|old| old.zone != Zone::Meld)
        }) {
        350.
      } else {
        0.
      };
    if opening {
      self.reveal_at = opening_at;
    }
    let mut continuing_melds: HashMap<_, _> = self
      .tracks
      .drain(..)
      .filter(|t| !fresh && matches!(t.movement, Move::Meld) && t.active(now))
      .map(|t| (t.piece.key, t))
      .collect();
    self.end = now;
    for mut p in next {
      if let Some(mut track) = continuing_melds
        .remove(&p.key)
        .filter(|t| t.piece.zone == p.zone && t.piece.matrix == p.matrix && !opening && !dealing)
      {
        track.piece.flags = p.flags;
        self.tracks.push(track);
        continue;
      }
      let mut from = p.matrix;
      let mut at = now;
      let mut duration = 0.;
      let mut movement = Move::Slide;
      let mut deal_to = None;
      let sort_at = now + 1600.;
      if !fresh {
        if let Some(old) = current
          .get(&p.key)
          .filter(|_| !dealing || p.zone != Zone::Hand)
        {
          from = old.matrix;
          if p.zone == Zone::River && old.zone == Zone::Hand {
            duration = 450.;
            movement = Move::Discard;
            self.landed = now + 450.;
          } else if p.zone == Zone::Meld && old.zone != Zone::Meld {
            duration = 350.;
            movement = Move::Meld;
            let shift = transform(seat(p.side), [0., 0., -6.]);
            from = p.matrix;
            for i in 0..3 {
              from[12 + i] += shift[i];
            }
          } else if p.zone == Zone::Reveal && old.zone != Zone::Reveal {
            duration = 550.;
            movement = Move::Reveal;
            from = mul(
              hand_world(p.side),
              mul(
                scaling([0.85; 3]),
                translation([
                  0.,
                  0.,
                  (-39.85 + p.index as f64 * crate::tile::PITCH as f64) as f32,
                ]),
              ),
            );
          } else if p
            .matrix
            .iter()
            .zip(from)
            .any(|(a, b)| (a - b).abs() > 0.001)
          {
            duration = 300.;
          }
        } else if p.zone == Zone::Hand {
          movement = if dealing { Move::Deal } else { Move::Draw };
          duration = if dealing { 100. } else { 140. };
          from = mul(p.matrix, translation([-3.84, 0., 0.]));
          if dealing {
            let dealer = (r["tableState"]["currentRound"].n() as usize + 4 - model::local(r)) % 4;
            let index = if p.side == 0 {
              if p.drawn {
                r["hand"].list().len().saturating_sub(1)
              } else {
                r["hand"]
                  .list()
                  .iter()
                  .filter(|v| !model::separate_draw(r, v.n()))
                  .position(|v| *v == p.id)
                  .unwrap_or(p.index)
              }
            } else {
              p.index
            };
            at += ((index / 4).min(3) * 4 + (p.side + 4 - dealer) % 4) as f64 * 100.;
            let matrix = if p.side == 0 {
              hand_matrix(index, p.drawn, false)
            } else {
              p.matrix
            };
            from = mul(matrix, translation([-3.84, 0., 0.]));
            deal_to = (!p.drawn).then_some(matrix);
          } else {
            at = at.max(self.landed + 400.);
          }
        } else if p.zone == Zone::River {
          // A snapshot can omit an opponent draw. Fly from that seat's last hidden tile.
          if let Some(old) = current
            .values()
            .filter(|v| v.side == p.side && v.zone == Zone::Hand)
            .max_by_key(|v| v.index)
          {
            from = old.matrix;
            duration = 450.;
            movement = Move::Discard;
            self.landed = now + 450.;
          }
        } else if p.zone == Zone::Meld {
          duration = 350.;
          movement = Move::Meld;
          let shift = transform(seat(p.side), [0., 0., -6.]);
          from = p.matrix;
          for i in 0..3 {
            from[12 + i] += shift[i];
          }
        }
      }
      if opening && p.zone == Zone::Reveal {
        at = opening_at;
        movement = Move::Reveal;
        duration = 550.;
      }
      if duration == 0. {
        duration = 1.;
      }
      self.end = self.end.max(if deal_to.is_some() {
        sort_at + 200.
      } else {
        at + duration
      });
      p.alpha = 1.;
      if duration > 1. && !fresh {
        let name = match movement {
          Move::Slide => "slide",
          Move::Draw => "draw",
          Move::Discard => "discard",
          Move::Meld => "meld",
          Move::Deal => "deal",
          Move::Reveal => "reveal",
        };
        *self
          .animations
          .entry(p.key)
          .or_default()
          .entry(name.into())
          .or_default() += 1;
      }
      self.tracks.push(Track {
        piece: p,
        from,
        at,
        duration,
        movement,
        deal_to,
        sort_at,
        sort: None,
      });
    }
    if !fresh && (s["automation"]["sortHand"] != false || s["replay"].is_object()) {
      for side in 0..4 {
        let mut group: Vec<_> = self
          .tracks
          .iter()
          .enumerate()
          .filter(|(_, t)| t.piece.side == side && t.piece.zone == Zone::Hand && !t.piece.drawn)
          .map(|(index, _)| index)
          .collect();
        group.sort_by_key(|index| self.tracks[*index].piece.index);
        let to: Vec<_> = group
          .iter()
          .map(|index| {
            let p = &self.tracks[*index].piece;
            (p.key, p.matrix)
          })
          .collect();
        let mut from: Vec<_> = group
          .iter()
          .filter_map(|index| {
            let t = &self.tracks[*index];
            if let Some(matrix) = t.deal_to {
              let index = if side == 0 {
                r["hand"]
                  .list()
                  .iter()
                  .position(|id| id.n() == t.piece.id)
                  .unwrap_or(t.piece.index)
              } else {
                t.piece.index
              };
              Some((index, t.piece.key, matrix))
            } else {
              current
                .get(&t.piece.key)
                .filter(|p| p.zone == Zone::Hand && p.side == side)
                .map(|p| (p.index, p.key, p.matrix))
            }
          })
          .collect();
        from.sort_by_key(|(index, _, _)| *index);
        let from: Vec<_> = from
          .into_iter()
          .map(|(_, key, matrix)| (key, matrix))
          .collect();
        let at = if dealing {
          now + 1600.
        } else {
          now.max(self.landed)
        };
        let backward = transform(seat(side), [-1., 0., 0.]);
        let duration = if dealing { 400. } else { 600. };
        let inserted = group
          .iter()
          .map(|index| &self.tracks[*index].piece)
          .find(|p| current.get(&p.key).is_some_and(|old| old.drawn))
          .map(|p| p.key);
        if let Some(paths) = crate::hand_sort::plan(
          &from,
          &to,
          at,
          duration,
          backward,
          inserted,
          cosmetic_random,
        ) {
          for (key, path) in paths {
            self.end = self.end.max(path.end());
            let index = group
              .iter()
              .copied()
              .find(|index| self.tracks[*index].piece.key == key)
              .unwrap();
            self.tracks[index].sort = Some(path);
          }
        }
      }
    }
    self.end = self
      .tracks
      .iter()
      .filter(|track| track.active(now))
      .map(Track::end)
      .fold(now, f64::max);
    let seat = model::local(r);
    for side in 0..4 {
      let j = (seat + side) % 4;
      if r["riichi"][j].yes() && !prev["riichi"][j].yes() {
        self.sticks[side] = if fresh { f64::NEG_INFINITY } else { now };
        if !fresh {
          self.end = self.end.max(now + 350.);
        }
        if !old.is_null() && !restore && !s["zen"].yes() {
          if let Some(tile) = r["discards"][j][r["riichiOnTile"][j].n() as usize].as_i64() {
            self.effects.push((
              if s["players"][j]["bot"].yes() {
                "seal"
              } else {
                "moon"
              }
              .into(),
              tile as i32,
              now,
            ));
          }
        }
      }
    }
    if revealing
      && old["currentGame"]["roundConfirmationScreen"].is_null()
      && !old.is_null()
      && !restore
      && !s["zen"].yes()
    {
      let status = &s["currentGame"]["roundConfirmationScreen"]["status"];
      let ids: Vec<_> = if status["type"] == "tsumo" {
        vec![&status["winnerId"]]
      } else {
        status["wins"]
          .list()
          .iter()
          .map(|w| &w["winnerId"])
          .collect()
      };
      for id in ids {
        let reveal = &s["currentGame"]["roundConfirmationScreen"]["revealedHands"][id.to_string()];
        let tile = reveal["winningTile"]
          .as_i64()
          .or_else(|| reveal["drawnTile"].as_i64());
        if let Some(tile) = tile {
          let bot = s["players"]
            .list()
            .iter()
            .find(|p| p["id"] == *id)
            .is_some_and(|p| p["bot"].yes());
          let player = id.as_i64().unwrap();
          let side = s["players"]
            .list()
            .iter()
            .position(|p| p["id"] == *id)
            .map_or(0, |seat| (seat + 4 - model::local(r)) % 4);
          self.queue_win(WinEffect {
            player,
            style: if bot { "gravity" } else { "aurora" }.into(),
            anchor: if status["type"] == "tsumo" {
              WinAnchor::Draw {
                id: tile as i32,
                side,
              }
            } else {
              WinAnchor::Discard(tile as i32)
            },
            at: opening_at + 200.,
          });
        }
      }
    }
    self.first_frame =
      (!fresh && !restore && !reduced && self.tracks.iter().any(|t| t.duration > 1.)).then_some(
        FrameStart {
          at: now,
          effect_from,
          sticks_before,
        },
      );
    if self.released.is_some_and(|(id, _)| {
      !self
        .tracks
        .iter()
        .any(|t| t.piece.id == id && t.piece.side == 0 && t.piece.zone == Zone::Hand)
    }) {
      self.released = None;
    }
    self.state = s.clone();
    self.now = now;
  }
  /// Start playback when its first frame is submitted, rather than while an
  /// ingress callback is still preparing the next table presentation.
  pub fn begin_frame(&mut self, now: f64) -> f64 {
    let Some(start) = self.first_frame.take() else {
      return 0.;
    };
    let delay = (now - start.at).max(0.);
    for track in &mut self.tracks {
      if track.duration > 1. && track.at >= start.at {
        track.at += delay;
        track.sort_at += delay;
      }
      if let Some(path) = &mut track.sort {
        path.at += delay;
      }
    }
    self.end += delay;
    if self.landed >= start.at {
      self.landed += delay;
    }
    if self.reveal_at >= start.at {
      self.reveal_at += delay;
    }
    for (_, _, at) in &mut self.effects[start.effect_from..] {
      *at += delay;
    }
    for win in &mut self.wins {
      if !matches!(win.anchor, WinAnchor::Fixed(..)) && win.at >= start.at {
        win.at += delay;
      }
    }
    for (side, before) in start.sticks_before.into_iter().enumerate() {
      if self.sticks[side] != before {
        self.sticks[side] += delay;
      }
    }
    delay
  }
  pub fn settle(&mut self, now: f64) {
    for track in &mut self.tracks {
      let end = track.end();
      if now >= end {
        track.duration = 0.;
        track.deal_to = None;
        track.sort = None;
        track.from = track.piece.matrix;
      }
    }
    self.end = self
      .tracks
      .iter()
      .filter(|track| track.active(now))
      .map(Track::end)
      .fold(0., f64::max);
  }
  pub fn busy(&self, now: f64) -> bool {
    self.first_frame.is_some() || now < self.end
  }
  pub fn placing_local_meld(&self, now: f64) -> bool {
    self
      .tracks
      .iter()
      .any(|t| t.piece.side == 0 && matches!(t.movement, Move::Meld) && t.active(now))
      && !self
        .tracks
        .iter()
        .any(|t| t.active(now) && !matches!(t.movement, Move::Meld | Move::Slide))
  }
  pub fn poses(&self, now: f64, hover: i32, drag: Option<(i32, f32, f32)>) -> Vec<Piece> {
    let hover = if hover >= 0
      && self
        .tracks
        .iter()
        .any(|t| t.piece.id == hover && t.piece.side == 0 && t.piece.zone == Zone::Hand)
    {
      hover
    } else {
      -1
    };
    self
      .tracks
      .iter()
      .map(|t| {
        let mut p = t.pose(now);
        if let Some(matrix) = self.release_matrix(&p) {
          p.matrix = matrix;
        } else if p.zone == Zone::Hand && p.side == 0 && p.id == hover {
          p.matrix = mul(p.matrix, translation([-0.6, 0., 0.]));
        }
        if let Some((id, x, y)) = drag {
          if p.id == id {
            let camera_pos = transform(view(), transform(p.matrix, [0.; 3]));
            let f = 1. / 60_f32.tan();
            let a = [
              (x / 640. - 1.) * camera_pos[2] * (5. / 3.) / f,
              (1. - y / 384.) * camera_pos[2] / f,
              camera_pos[2] - 0.5,
            ];
            let world = transform(camera(), a);
            p.matrix[12..15].copy_from_slice(&world);
          }
        }
        if matches!(p.zone, Zone::River | Zone::Meld)
          && !(matches!(t.movement, Move::Discard) && t.active(now))
          && p.id >= 0
          && p.id / 4 == hover / 4
          && hover >= 0
        {
          p.flags |= 2;
        }
        p
      })
      .collect()
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn call_highlight_marks_only_the_offered_river_tile_and_clears_with_the_decision() {
    let mut state = serde_json::json!({"currentRound": {
      "playerIndex":0,"hand":[],"handsLengths":[0,0,0,0],
      "tableState":{"players":[101,102,103,104]},"discards":[[0],[28,32],[],[]],
      "lastDiscard":32,"actions":{"canDoRon":true},"canDiscard":false
    }});
    let marked = |s: &V| {
      pieces(s, false, &[0.5; 4])
        .into_iter()
        .filter(|p| p.flags & 128 != 0)
        .map(|p| p.id)
        .collect::<Vec<_>>()
    };
    assert_eq!(marked(&state), [32]);
    for (field, value) in [
      ("actions", serde_json::json!({})),
      ("canDiscard", true.into()),
    ] {
      let mut next = state.clone();
      next["currentRound"][field] = value;
      assert!(marked(&next).is_empty());
    }
    state["connection"] = serde_json::json!({"connected":false});
    assert!(marked(&state).is_empty());
    state["connection"] = V::Null;
    state["currentGame"] = serde_json::json!({"roundConfirmationScreen":{}});
    assert!(marked(&state).is_empty());
    state["currentGame"] = V::Null;
    state["replay"] = serde_json::json!({});
    assert!(marked(&state).is_empty());
  }
  #[test]
  fn live_concealed_discards_use_the_public_draw_or_hand_origin() {
    for seat in 1..4 {
      for tsumogiri in [false, true] {
        let mut state = serde_json::json!({"currentMatchId":"live", "currentRound": {
          "playerIndex":0,"hand":[],"handsLengths":[0,0,0,0],
          "drawnTile":{"player":101+seat,"tile":-1},
          "tableState":{"players":[101,102,103,104]},"discards":[[],[],[],[]]
        }});
        state["currentRound"]["handsLengths"][seat] = 14.into();
        let mut scene = Scene::default();
        scene.update(&state, 0., true, false);
        let old_hand = scene
          .tracks
          .iter()
          .filter(|t| t.piece.side == seat && t.piece.zone == Zone::Hand)
          .map(|t| t.piece.clone())
          .collect::<Vec<_>>();
        let draw = old_hand.iter().find(|p| p.drawn).unwrap();
        let hand = old_hand
          .iter()
          .filter(|p| !p.drawn)
          .max_by_key(|p| p.index)
          .unwrap();
        let origin = if tsumogiri { draw } else { hand };
        state["currentRound"]["drawnTile"] = V::Null;
        state["currentRound"]["lastDiscard"] = 28.into();
        state["currentRound"]["lastDiscardTsumogiri"] = tsumogiri.into();
        state["currentRound"]["handsLengths"][seat] = 13.into();
        state["currentRound"]["discards"][seat] = serde_json::json!([28]);
        scene.update(&state, 100., false, false);
        let discard = scene
          .tracks
          .iter()
          .find(|t| t.piece.zone == Zone::River)
          .unwrap();
        assert_eq!(
          discard.from, origin.matrix,
          "seat {seat}, tsumogiri {tsumogiri}"
        );
        assert_eq!(discard.duration, 450.);
        if !tsumogiri {
          let inserted = scene
            .tracks
            .iter()
            .find(|t| t.piece.key == hand.key)
            .unwrap();
          assert_eq!(inserted.from, draw.matrix);
        }
        scene.settle(2000.);
        assert_eq!(
          scene
            .tracks
            .iter()
            .filter(|t| t.piece.zone == Zone::Hand)
            .count(),
          13
        );
        assert_eq!(
          scene
            .tracks
            .iter()
            .filter(|t| t.piece.zone == Zone::River)
            .count(),
          1
        );
      }
    }
  }
  use serde_json::json;
  #[test]
  fn dora_shimmer_respects_event_rules_and_concealed_hands() {
    let mut state = json!({"currentMatchId":"replay","currentRound":{"playerIndex":0,
      "redDora":false,"doraIndicators":[0],
      "tableState":{"players":[101,102,103,104]},"discards":[[],[],[],[]]},
      "replay":{"frame":{"hands":[[4,19],[5],[6],[7]]},"showAll":false}});
    let marked = |s: &V| {
      pieces(s, false, &[0.5; 4])
        .into_iter()
        .filter(|p| p.flags & 4 != 0)
        .collect::<Vec<_>>()
    };
    assert_eq!(marked(&state).len(), 1);
    state["fullDoraHighlight"] = true.into();
    assert!(pieces(&state, false, &[0.5; 4])
      .iter()
      .all(|p| p.flags & 256 == 0));
    assert_eq!(marked(&state).len(), 1);
    assert_eq!(marked(&state)[0].id, 4);
    state["replay"]["showAll"] = true.into();
    assert_eq!(marked(&state).len(), 4);
    state["currentRound"]["redDora"] = true.into();
    assert_eq!(marked(&state).len(), 5);
    state["currentRound"]["doraHighlights"] = false.into();
    assert!(marked(&state).is_empty());
  }
  #[test]
  fn concealed_replay_and_watch_hands_never_reveal_wait_highlights() {
    let mut state = json!({"currentMatchId":"replay","currentRound":{"playerIndex":0,
      "tableState":{"players":[101,102,103,104]},"discards":[[],[],[],[]]},
      "replay":{"frame":{"hands":[[0],[4],[8],[12]]},"waits":[[1],[0],[],[]],"showAll":false}});
    for watching in [false, true] {
      state["replay"]["watching"] = watching.into();
      for all in [false, true, false] {
        state["replay"]["showAll"] = all.into();
        let tiles = pieces(&state, false, &[0.5; 4]);
        assert_eq!(tiles.iter().any(|p| p.flags & 8 != 0), all);
        if all {
          assert!(tiles
            .iter()
            .filter(|p| p.id == 0 || p.id == 4)
            .all(|p| p.flags & 8 != 0));
        }
        state["replay"]["showWaits"] = false.into();
        assert!(pieces(&state, false, &[0.5; 4])
          .iter()
          .all(|p| p.flags & 8 == 0));
        state["replay"]["showWaits"] = true.into();
      }
    }
  }
  #[test]
  fn replay_hands_sort_for_every_viewer_regardless_of_live_manual_order() {
    let mut state = json!({"currentMatchId":"replay","automation":{"sortHand":false},
      "currentRound":{"hand":[],"manualOrder":[8,4,0],"handsLengths":[3,3,3,3],
      "drawnTile":{"player":22,"tile":28},"tableState":{"players":[11,22,33,44]}},
      "replay":{"frame":{"hands":[[8,0,4],[36,28,32],[64,56,60],[92,84,88]]}}});
    for viewer in 0..4 {
      state["currentRound"]["playerIndex"] = viewer.into();
      state["currentRound"]["hand"] = state["replay"]["frame"]["hands"][viewer].clone();
      let tiles = pieces(&state, false, &[0.5; 4]);
      for seat in 0..4 {
        let mut hand: Vec<_> = tiles
          .iter()
          .filter(|p| p.zone == Zone::Hand && p.side == (seat + 4 - viewer) % 4)
          .collect();
        hand.sort_by_key(|p| p.index);
        let expected = if seat == 1 {
          vec![32, 36, 28]
        } else {
          vec![seat as i32 * 28, seat as i32 * 28 + 4, seat as i32 * 28 + 8]
        };
        assert_eq!(hand.iter().map(|p| p.id).collect::<Vec<_>>(), expected);
        assert_eq!(
          hand
            .iter()
            .filter(|p| p.drawn)
            .map(|p| p.id)
            .collect::<Vec<_>>(),
          if seat == 1 { vec![28] } else { vec![] }
        );
      }
    }
  }
  #[test]
  fn meld_world_positions_are_shared_by_all_four_viewers() {
    let mut state = json!({"currentMatchId":"table","currentRound":{"playerIndex":0,"hand":[],"handsLengths":[0,0,0,0],
      "tableState":{"players":[101,102,103,104]},"discards":[[],[],[],[]],
      "melds":[[],[{"type":"pon","tileIds":[0,1,2],"takenFrom":101,"takenId":0}],[],[]]}});
    let reference = pieces(&state, false, &[0.5; 4]);
    assert_eq!(reference.len(), 3);
    for local in 0..4 {
      state["currentRound"]["playerIndex"] = local.into();
      let viewed = pieces(&state, false, &[0.5; 4]);
      for expected in &reference {
        let tile = viewed.iter().find(|tile| tile.id == expected.id).unwrap();
        let canonical = canonical_world(tile.matrix, local);
        for axis in 12..15 {
          assert!((canonical[axis] - expected.matrix[axis]).abs() < 0.0001);
        }
      }
    }
  }
  #[test]
  fn drawn_tile_stays_out_of_sorting_until_another_tile_is_discarded() {
    let mut state = json!({"currentMatchId":"table","automation":{"sortHand":false},
      "currentRound":{"hand":[52,48,44,40,36,32,28,24,20,16,12,8,4,0],
        "drawnTile":{"player":101,"tile":0},"handsLengths":[14,0,0,0],
        "tableState":{"players":[101,102,103,104]},"discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    let drawn = scene
      .poses(0., -1, None)
      .into_iter()
      .find(|p| p.id == 0)
      .unwrap()
      .matrix;
    state["automation"]["sortHand"] = true.into();
    scene.update(&state, 100., false, false);
    scene.begin_frame(100.);
    assert!(scene.tracks.iter().any(|t| t.sort.is_some()));
    assert!(scene
      .tracks
      .iter()
      .find(|t| t.piece.id == 0)
      .unwrap()
      .sort
      .is_none());
    for now in (100..1900).step_by(16) {
      assert_eq!(
        scene
          .poses(now as f64, -1, None)
          .into_iter()
          .find(|p| p.id == 0)
          .unwrap()
          .matrix,
        drawn
      );
    }
    scene.settle(2000.);
    state["currentRound"]["hand"]
      .as_array_mut()
      .unwrap()
      .retain(|id| *id != 52);
    state["currentRound"]["drawnTile"] = V::Null;
    state["currentRound"]["handsLengths"][0] = 13.into();
    state["currentRound"]["discards"][0] = json!([52]);
    scene.update(&state, 2200., false, false);
    let retained = scene.tracks.iter().find(|t| t.piece.id == 0).unwrap();
    assert!(!retained.piece.drawn);
    assert!(retained.sort.is_some());
  }
  #[test]
  fn dealer_draw_arrives_in_its_own_slot_even_if_the_snapshot_order_differs() {
    let mut state = json!({"currentMatchId":"table","currentRound":{"hand":[],"handsLengths":[0,0,0,0],
      "tableState":{"players":[101,102,103,104],"currentRound":0},"discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    state["currentRound"]["hand"] = json!([0, 80, 4, 108, 40, 8, 112, 72, 12, 124, 44, 76, 16, 48]);
    state["currentRound"]["handsLengths"] = json!([14, 13, 13, 13]);
    state["currentRound"]["drawnTile"] = json!({"player":101,"tile":0});
    scene.update(&state, 100., false, false);
    scene.begin_frame(100.);
    let drawn = scene.tracks.iter().find(|t| t.piece.id == 0).unwrap();
    assert!(drawn.sort.is_none());
    assert!(drawn.deal_to.is_none());
    assert_eq!(drawn.piece.matrix, hand_matrix(13, true, false));
    assert_eq!(drawn.at, 1300.);
    for now in (1700..3400).step_by(16) {
      assert_eq!(drawn.pose(now as f64).matrix, hand_matrix(13, true, false));
    }
  }
  #[test]
  fn full_deals_finish_sorting_for_every_dealer() {
    for dealer in 0..4 {
      let mut state = json!({"currentMatchId":"table","currentRound":{"hand":[],"handsLengths":[0,0,0,0],
        "tableState":{"players":[101,102,103,104],"currentRound":dealer},"discards":[[],[],[],[]]}});
      let mut scene = Scene::default();
      scene.update(&state, 0., true, false);
      let mut hand = vec![80, 4, 108, 40, 8, 112, 72, 12, 124, 44, 76, 16, 48];
      if dealer == 0 {
        hand.push(0);
      }
      state["currentRound"]["hand"] = json!(hand);
      state["currentRound"]["handsLengths"] = json!((0..4)
        .map(|side| if side == dealer { 14 } else { 13 })
        .collect::<Vec<_>>());
      state["currentRound"]["drawnTile"] =
        json!({"player":101+dealer,"tile":if dealer==0 {0} else {-1}});
      scene.update(&state, 100., false, false);
      scene.begin_frame(120.);
      assert_eq!(scene.end, 2120., "dealer {dealer}");
      scene.settle(3400.);
      assert!(!scene.busy(3400.));
      assert!(scene.tracks.iter().all(|t| t.sort.is_none()));
    }
  }
  #[test]
  fn automatic_sort_tracks_follow_the_first_frame_and_recovery_clears_them() {
    let mut state = json!({"currentMatchId":"table","automation":{"sortHand":false},
      "currentRound":{"hand":[8,4,0],"handsLengths":[3,0,0,0],
        "tableState":{"players":[101,102,103,104]},"discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    state["automation"]["sortHand"] = true.into();
    scene.update(&state, 100., false, false);
    assert!(scene.tracks.iter().all(|t| t.sort.is_some()));
    let end = scene.end;
    assert_eq!(end, 700.);
    assert_eq!(scene.begin_frame(140.), 40.);
    assert_eq!(scene.end, end + 40.);
    assert!(scene
      .tracks
      .iter()
      .all(|t| t.sort.as_ref().unwrap().at == 140.));
    let end = scene.end;
    assert!(scene.busy(end - 1.));
    scene.settle(end);
    assert!(!scene.busy(end));
    assert!(scene.tracks.iter().all(|t| t.sort.is_none()));
    for piece in scene.poses(end, -1, None) {
      assert_eq!(piece.matrix, hand_matrix(piece.index, false, false));
    }
    state["automation"]["sortHand"] = false.into();
    scene.update(&state, 2000., false, false);
    scene.update(&state, 2100., true, false);
    assert!(scene.tracks.iter().all(|t| t.sort.is_none()));
    scene.update(&state, 2200., false, true);
    assert!(scene.tracks.iter().all(|t| t.sort.is_none()));
  }
  #[test]
  fn discard_flights_ignore_stale_hover_and_keep_other_matches_available() {
    let mut state = json!({"currentMatchId":"table","currentRound":{"hand":[0,1,4],"handsLengths":[3,0,0,0],
      "tableState":{"players":[101,102,103,104]},"discards":[[],[2],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    assert!(scene
      .poses(50., 0, None)
      .iter()
      .any(|p| p.id == 2 && p.flags & 2 != 0));
    state["currentRound"]["hand"] = serde_json::json!([1, 4]);
    state["currentRound"]["discards"][0] = serde_json::json!([0]);
    scene.update(&state, 100., false, false);
    scene.begin_frame(100.);
    for now in [100., 250., 549., 600.] {
      assert!(scene.poses(now, 0, None).iter().all(|p| p.flags & 2 == 0));
    }
    let hovered = scene.poses(250., 1, None);
    assert_eq!(hovered.iter().find(|p| p.id == 0).unwrap().flags & 2, 0);
    assert_ne!(hovered.iter().find(|p| p.id == 2).unwrap().flags & 2, 0);
  }
  #[test]
  fn discard_overlaps_local_meld_without_restarting_its_placement() {
    let mut state = json!({"currentMatchId":"table","currentRound":{"hand":[4,8,12],"handsLengths":[3,0,0,0],
      "tableState":{"players":[101,102,103,104]},"discards":[[],[0],[],[]],"melds":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    state["currentRound"]["hand"] = json!([12]);
    state["currentRound"]["discards"][1] = json!([]);
    state["currentRound"]["melds"][0] =
      json!([{"type":"chi","tileIds":[0,4,8],"takenId":0,"takenFrom":102}]);
    scene.update(&state, 100., false, false);
    scene.begin_frame(100.);
    assert!(scene.placing_local_meld(200.));
    let meld_pose = |scene: &Scene, time| {
      scene
        .poses(time, -1, None)
        .into_iter()
        .filter(|p| p.zone == Zone::Meld)
        .map(|p| p.matrix)
        .collect::<Vec<_>>()
    };
    let before = meld_pose(&scene, 200.);
    let future = meld_pose(&scene, 300.);
    state["currentRound"]["hand"] = json!([]);
    state["currentRound"]["discards"][0] = json!([12]);
    scene.update(&state, 200., false, false);
    assert_eq!(meld_pose(&scene, 200.), before);
    scene.begin_frame(250.);
    assert_eq!(meld_pose(&scene, 300.), future);
    let flight = scene.tracks.iter().find(|t| t.piece.id == 12).unwrap();
    assert!(matches!(flight.movement, Move::Discard));
    assert_eq!(flight.at, 250.);
    assert!(!scene.placing_local_meld(300.)); // A second discard must stay blocked.
    for track in scene.tracks.iter().filter(|t| t.piece.zone == Zone::Meld) {
      assert_eq!(track.at, 100.);
      assert_eq!(track.duration, 350.);
      assert_eq!(scene.animations[&track.piece.key]["meld"], 1);
    }
  }
  #[test]
  fn hand_drop_commits_positions_without_replaying_slides_or_canceling_other_moves() {
    let mut state = json!({"currentMatchId":"table","currentRound":{"hand":[0,4,8],"handsLengths":[3,1,0,0],
      "tableState":{"players":[101,102,103,104]},"discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    state["currentRound"]["handsLengths"][1] = 0.into();
    state["currentRound"]["discards"][1] = json!([100]);
    scene.update(&state, 100., false, false);
    scene.begin_frame(100.);
    state["automation"] = json!({"sortHand":false});
    state["currentRound"]["manualOrder"] = json!([8, 0, 4]);
    let other_pose = scene
      .poses(200., -1, None)
      .into_iter()
      .find(|p| p.zone == Zone::River)
      .unwrap()
      .matrix;
    scene.place_hand(&state, 200.);
    assert_eq!(
      scene
        .poses(200., -1, None)
        .into_iter()
        .find(|p| p.zone == Zone::River)
        .unwrap()
        .matrix,
      other_pose
    );
    for (index, id) in [8, 0, 4].into_iter().enumerate() {
      let piece = scene
        .poses(200., -1, None)
        .into_iter()
        .find(|p| p.id == id)
        .unwrap();
      assert_eq!(piece.matrix, hand_matrix(index, false, false));
      assert!(!scene.animations.contains_key(&id));
    }
    let discard = scene
      .tracks
      .iter()
      .find(|track| track.piece.zone == Zone::River)
      .unwrap();
    assert!(matches!(discard.movement, Move::Discard));
    assert_eq!(discard.duration, 450.);
    assert!(!scene.reduced);
  }
  #[test]
  fn discarded_drag_keeps_its_drop_pose_through_intermediate_updates_and_recovery_clears_it() {
    let mut state = json!({"currentMatchId":"table","currentRound":{"hand":[0,4],"handsLengths":[2,0,0,0],
      "tableState":{"players":[101,102,103,104]},"discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    let drop = scene
      .poses(100., 0, Some((0, 650., 520.)))
      .into_iter()
      .find(|p| p.id == 0)
      .unwrap()
      .matrix;
    scene.release_tile(0, [650., 520.], 0, 100.);
    state["clock"] = json!({"requestId":1});
    scene.update(&state, 120., false, false);
    assert_eq!(
      scene
        .poses(120., -1, None)
        .into_iter()
        .find(|p| p.id == 0)
        .unwrap()
        .matrix,
      drop
    );
    state["currentRound"]["hand"] = json!([4]);
    state["currentRound"]["handsLengths"][0] = 1.into();
    state["currentRound"]["discards"][0] = json!([0]);
    scene.update(&state, 200., false, false);
    let track = scene.tracks.iter().find(|t| t.piece.id == 0).unwrap();
    assert_eq!(track.from, drop);
    assert!(matches!(track.movement, Move::Discard));
    assert!(scene.released.is_none());
    scene.release_tile(4, [640., 500.], -1, 1000.);
    scene.update(&state, 1000., true, false);
    assert!(scene.released.is_none());
    assert_eq!(
      scene
        .poses(1000., -1, None)
        .into_iter()
        .find(|p| p.id == 4)
        .unwrap()
        .matrix,
      hand_matrix(0, false, false)
    );
  }
  #[test]
  fn discard_playback_starts_on_its_first_frame_once() {
    let mut state = json!({"currentMatchId":"table","currentRound":{"hand":[0,4],"handsLengths":[2,0,0,0],
      "tableState":{"players":[101,-1,-2,-3]},"discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    assert!(!scene.busy(0.));
    state["currentRound"]["hand"] = json!([4]);
    state["currentRound"]["handsLengths"][0] = 1.into();
    state["currentRound"]["discards"][0] = json!([0]);
    scene.update(&state, 100., false, false);
    // Ingress may continue while frames are suspended. A later packet must
    // still wait for this discard's first submitted frame, even after 450 ms.
    assert!(scene.busy(1000.));
    assert_eq!(scene.begin_frame(140.), 40.);
    let track = scene
      .tracks
      .iter()
      .find(|t| matches!(t.movement, Move::Discard))
      .unwrap();
    assert_eq!(track.at, 140.);
    assert_eq!(track.duration, 450.);
    assert_eq!(scene.begin_frame(200.), 0.);
    assert_eq!(scene.landed, 590.);
    assert!(scene.busy(589.));
    assert!(!scene.busy(591.));
  }
  #[test]
  fn settlement_keeps_announced_ron_anchors_and_timelines() {
    let mut state = json!({"currentMatchId":"table","players":[{"id":101},{"id":-1},{"id":-2,"bot":true},{"id":-3}],
      "currentRound":{"hand":[4,8,12,0],"handsLengths":[4,0,0,0],
        "tableState":{"players":[101,-1,-2,-3],"currentRound":0,"honbaCount":0},
        "discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    for (player, style) in [(101, "aurora"), (-2, "gravity")] {
      scene.queue_win(WinEffect {
        player,
        style: style.into(),
        anchor: WinAnchor::Fixed([0.; 3], 3.6),
        at: 1400.,
      });
    }
    // Njord can advance round metadata before sending the completed hand.
    state["currentRound"]["tableState"]["currentRound"] = 1.into();
    scene.update(&state, 1000., false, false);
    state["currentGame"]["roundConfirmationScreen"] = json!({
      "status":{"type":"ron","wins":[{"winnerId":101},{"winnerId":-2}]},
      "revealedHands":{"101":{"hand":[4,8,12],"winningTile":20},"-2":{"hand":[16,24,28],"winningTile":20}}});
    scene.update(&state, 1200., false, false);
    assert_eq!(scene.wins.len(), 2);
    for win in &scene.wins {
      assert!(
        matches!(win.anchor, WinAnchor::Fixed(anchor, width) if anchor == [0.;3] && width == 3.6)
      );
      assert_eq!(win.at, 1400.);
    }
    assert_eq!(scene.begin_frame(1250.), 50.);
    assert!(scene.wins.iter().all(|win| win.at == 1400.));
    scene.update(&state, 1500., false, false);
    assert_eq!(scene.wins.len(), 2);
    scene.update(&state, 2000., true, false);
    assert!(scene.wins.is_empty());
  }
  #[test]
  fn late_settlement_does_not_restart_a_finished_win_and_the_next_hand_can_play_it() {
    let mut state = json!({"currentMatchId":"table","players":[{"id":101},{"id":-1},{"id":-2},{"id":-3}],
      "currentRound":{"hand":[4,8,12,0],"handsLengths":[4,0,0,0],
        "tableState":{"players":[101,-1,-2,-3]},"discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    let announcement = || WinEffect {
      player: 101,
      style: "aurora".into(),
      anchor: WinAnchor::Fixed([0.; 3], 3.6),
      at: 1400.,
    };
    scene.queue_win(announcement());
    state["currentGame"]["roundConfirmationScreen"] = json!({
      "status":{"type":"ron","wins":[{"winnerId":101}]},
      "revealedHands":{"101":{"hand":[4,8,12],"winningTile":20}}});
    scene.update(&state, 5000., false, false);
    scene.begin_frame(5100.);
    scene.queue_win(announcement());
    assert_eq!(scene.wins.len(), 1);
    assert_eq!(scene.wins[0].at, 1400.);
    assert!(matches!(
      scene.wins[0].anchor,
      WinAnchor::Fixed(anchor, width) if anchor == [0.;3] && width == 3.6
    ));
    assert!(!scene.wins[0].active(5100., false));
    state["currentGame"]["roundConfirmationScreen"] = V::Null;
    scene.update(&state, 6000., false, false);
    assert!(scene.wins.is_empty());
    scene.queue_win(announcement());
    assert_eq!(scene.wins.len(), 1);
  }
  #[test]
  fn tsumo_effect_waits_for_the_revealed_draw_even_after_delayed_settlement() {
    let mut state = json!({"currentMatchId":"table","players":[{"id":101},{"id":-1},{"id":-2},{"id":-3}],
      "currentRound":{"hand":[4,8,12,0],"handsLengths":[4,0,0,0],
        "tableState":{"players":[101,-1,-2,-3]},"discards":[[],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    state["currentGame"]["roundConfirmationScreen"] = json!({
      "status":{"type":"tsumo","winnerId":101},
      "revealedHands":{"101":{"hand":[4,8,12,0],"drawnTile":0}}});
    scene.update(&state, 5000., false, false);
    assert_eq!(scene.begin_frame(5100.), 100.);
    assert_eq!(scene.wins.len(), 1);
    assert_eq!(scene.wins[0].at, 5300.);
    assert!(!scene.wins[0].active(5299., false));
    assert!(scene.wins[0].active(5300., false));
    let shown_draw = |time| {
      scene
        .poses(time, -1, None)
        .into_iter()
        .find(|p| p.id == 0)
        .unwrap()
        .matrix
    };
    for (shown, later) in shown_draw(5300.).into_iter().zip(shown_draw(5450.)) {
      assert!((shown - later).abs() < 0.000001);
    }
  }
  #[test]
  fn reveal_hinge_keeps_every_tile_on_the_table() {
    for side in 0..4 {
      for drawn in [false, true] {
        for elapsed in (0..=550).step_by(5) {
          let matrix = reveal_matrix(side, 13, drawn, elapsed as f64);
          let bottom = crate::tile::corners()
            .map(|p| transform(matrix, p)[1])
            .fold(f32::INFINITY, f32::min);
          assert!(
            bottom.abs() < 0.00001,
            "side {side}, drawn {drawn}, time {elapsed}, bottom {bottom}"
          );
        }
      }
    }
  }
  #[test]
  fn four_open_kans_leave_room_for_the_last_pair_at_every_seat() {
    let players = [101, -1, -2, -3];
    let extent = |piece: &Piece| {
      let local = mul(inverse_affine(seat(piece.side)), piece.matrix);
      let mut low = [f32::INFINITY; 3];
      let mut high = [f32::NEG_INFINITY; 3];
      for point in crate::tile::corners().map(|p| transform(local, p)) {
        for axis in 0..3 {
          low[axis] = low[axis].min(point[axis]);
          high[axis] = high[axis].max(point[axis]);
        }
      }
      (low, high)
    };
    for side in 0..4 {
      for supplier in 1..4 {
        for revealed in [false, true] {
          if side == 0 && !revealed {
            continue;
          }
          let mut state = json!({"currentRound": {"hand":[0,1], "handsLengths":[0,0,0,0],
            "tableState":{"players":players}, "drawnTile":{"player":players[side],"tile":1},
            "melds":[[],[],[],[]]}});
          state["currentRound"]["handsLengths"][side] = json!(2);
          state["currentRound"]["melds"][side] = json!([24, 36, 48, 60].map(
            |id| json!({"type":"daiminkan","tileIds":[id,id+1,id+2,id+3],"takenId":id+1,
              "takenFrom":players[(side+supplier)%4]})
          ));
          if revealed {
            state["currentGame"] = json!({"roundConfirmationScreen":{"revealedHands":{
              (players[side].to_string()): {"hand":[0,1],"drawnTile":1}
            }}});
          }
          let tiles = pieces(&state, revealed, &[0.5; 4]);
          let melds: Vec<_> = tiles.iter().filter(|p| p.zone == Zone::Meld).collect();
          assert_eq!(melds.len(), 16);
          for hand in tiles
            .iter()
            .filter(|p| p.zone != Zone::Meld && p.side == side)
          {
            let (low, high) = extent(hand);
            for meld in &melds {
              let (other_low, other_high) = extent(meld);
              assert!(
                (0..3).any(|axis| high[axis] < other_low[axis] || other_high[axis] < low[axis]),
                "side {side}, supplier {supplier}, revealed {revealed}, hand {}, meld {}",
                hand.index,
                meld.id
              );
            }
          }
          for meld in melds {
            let (low, high) = extent(meld);
            assert!(low[0] > -37.5 && high[0] < 37.5 && low[2] > -37.5 && high[2] < 37.5);
          }
        }
      }
    }
  }
  #[test]
  fn open_hand_clears_three_full_discard_rows() {
    let state = json!({"currentRound":{"handsLengths":[0,0,0,0],"tableState":{"players":[101,-1,-2,-3]},"discards":[(0..18).map(|i|i*4).collect::<Vec<_>>(),[],[],[]]}});
    let river_edge = pieces(&state, false, &[0.5; 4])
      .iter()
      .flat_map(|p| crate::tile::corners().map(move |corner| transform(p.matrix, corner)[0]))
      .fold(f32::NEG_INFINITY, f32::max);
    let matrix = reveal_matrix(0, 0, false, 550.);
    let hand_edge = crate::tile::corners()
      .map(|corner| transform(matrix, corner)[0])
      .fold(f32::INFINITY, f32::min);
    assert!(hand_edge > river_edge + crate::tile::GAP);
  }
  #[test]
  fn discard_rotation_is_stable_and_the_first_tile_is_not_flat() {
    // River tilt keeps the original range; meld tilt stays subtle.
    let expected = [0.04, 0.04, -0.02, 0.03, 0.02, -0.02, -0.04, -0.01];
    for (index, angle) in expected.into_iter().enumerate() {
      assert!((discard_angle(&json!({}), index as f64 * 0.5) - angle).abs() < 1e-12);
      assert!(
        (jitter(index as f64 * 0.5)
          - angle * (crate::tile::GAP / crate::tile::LENGTH) as f64 * 16.)
          .abs()
          < 1e-12
      );
    }
    let state = json!({"currentMatchId":"table","deterministicBacks":true,
      "currentRound":{"handsLengths":[0,0,0,0],"tableState":{"players":[101,-1,-2,-3]},"discards":[[0,4],[],[],[]]}});
    let mut scene = Scene::default();
    scene.update(&state, 0., true, false);
    let before = scene
      .tracks
      .iter()
      .map(|t| t.piece.matrix)
      .collect::<Vec<_>>();
    scene.update(&state, 2000., false, false);
    assert_eq!(
      before,
      scene
        .tracks
        .iter()
        .map(|t| t.piece.matrix)
        .collect::<Vec<_>>()
    );
    let root = pieces(&state, false, &[0.5; 4]).remove(0);
    let local = relative_pose(&root, false);
    assert!((local[8].atan2(local[0]) as f64 - discard_angle(&state, 0.)).abs() < 1e-6);
  }
  #[test]
  fn tidy_discards_keep_riichi_and_leave_hands_and_melds_unchanged() {
    let mut state = json!({"currentRound":{"tableState":{"players":[101,102,103,104]},"handsLengths":[3,3,3,3],
      "hand":[72,76,80],"melds":[[{"type":"chi","tileIds":[100,104,108],"takenId":100,"takenFrom":102}],[],[],[]],
      "discards":[[0,4,8],[12,16,20],[24,28,32],[36,40,44]],"riichiOnTile":[1,1,1,1]}});
    let sloppy = pieces(&state, false, &[0.5; 4]);
    state["sloppyDiscard"] = false.into();
    let tidy = pieces(&state, false, &[0.5; 4]);
    assert_eq!(sloppy.len(), tidy.len());
    for (before, after) in sloppy.iter().zip(&tidy) {
      if after.zone != Zone::River {
        assert_eq!(before.matrix, after.matrix);
        continue;
      }
      let local = relative_pose(after, false);
      let angle = local[8].atan2(local[0]);
      let expected = if after.index == 1 { Q } else { 0. };
      assert!((angle - expected).abs() < 0.00001);
      assert_ne!(before.matrix, after.matrix);
    }
  }
  #[test]
  fn river_rows_pack_actual_bounds_without_overlap_for_every_seat_and_riichi_slot() {
    for sloppy in [false, true] {
      for riichi in 0..18 {
        let state = json!({"sloppyDiscard":sloppy,"currentRound": {
          "tableState":{"players":[101,102,103,104]},"handsLengths":[0,0,0,0],
          "discards":(0..4).map(|seat|(0..18).map(|i|seat*30+i).collect::<Vec<_>>()).collect::<Vec<_>>(),
          "riichiOnTile":[riichi,riichi,riichi,riichi]}});
        let river = pieces(&state, false, &[0.5, 0.13, 0.72, 0.91]);
        let gap = if sloppy { crate::tile::GAP } else { 0. };
        for tiles in river.chunks_exact(18) {
          let mut previous_front: Option<f32> = None;
          for row in tiles.chunks_exact(6) {
            let bounds: Vec<_> = row
              .iter()
              .map(|p| {
                let local = relative_pose(p, false);
                let points: Vec<_> = crate::tile::corners()
                  .map(|point| transform(local, point))
                  .collect();
                let low = std::array::from_fn::<_, 3, _>(|axis| {
                  points.iter().map(|p| p[axis]).fold(f32::INFINITY, f32::min)
                });
                let high = std::array::from_fn::<_, 3, _>(|axis| {
                  points
                    .iter()
                    .map(|p| p[axis])
                    .fold(f32::NEG_INFINITY, f32::max)
                });
                let table_low = crate::tile::corners()
                  .map(|point| transform(p.matrix, point)[1])
                  .fold(f32::INFINITY, f32::min);
                assert!(table_low.abs() < 0.00001);
                (low, high)
              })
              .collect();
            for pair in bounds.windows(2) {
              assert!((pair[1].0[2] - pair[0].1[2] - gap).abs() < 0.00002);
              assert!(
                (pair[1].1[0] - pair[0].1[0]).abs() < 0.00002,
                "front edges must align"
              );
            }
            let back = bounds
              .iter()
              .map(|(low, _)| low[0])
              .fold(f32::INFINITY, f32::min);
            if let Some(front) = previous_front {
              assert!(back - front >= gap - 0.00002);
              if !sloppy {
                assert!((back - front).abs() < 0.00002, "straight rows must touch");
              }
            }
            previous_front = Some(bounds[0].1[0]);
          }
        }
      }
    }
  }
  #[test]
  fn melds_have_table_contact_at_every_seat() {
    let state = json!({"currentRound": {"tableState":{"players":[101,102,103,104]}, "handsLengths":[0,0,0,0]}});
    for side in 0..4 {
      for kind in ["chi", "pon", "ankan", "daiminkan", "shominkan"] {
        let mut s = state.clone();
        s["currentRound"]["discards"] = json!([[], [], [], []]);
        s["currentRound"]["melds"] = json!([[], [], [], []]);
        s["currentRound"]["melds"][side] = json!([{"type":kind,"tileIds":if kind=="chi"||kind=="pon"{vec![0,1,2]}else{vec![0,1,2,3]},"takenId":2,"takenFrom":101,"upgradeTileId":3}]);
        for p in pieces(&s, false, &[0.5; 4]) {
          let low = crate::tile::corners()
            .map(|point| transform(p.matrix, point)[1])
            .fold(f32::INFINITY, f32::min);
          assert!(low.abs() < 0.00001, "{kind} seat {side}");
        }
      }
    }
  }
  #[test]
  fn local_hand_is_perspective_geometry_and_river_has_depth() {
    let s = json!({"currentRound":{"hand":[0,4],"handsLengths":[2,0,0,0],"tableState":{"players":[101,-1,-2,-3]},"discards":[[8],[],[],[]]}});
    let p = pieces(&s, false, &[0.5; 4]);
    assert_eq!(p.len(), 3);
    let rect = bounds(p[0].matrix);
    assert!(rect[0] > 100. && rect[2] > 50.);
    let bottom = crate::tile::corners()
      .map(|corner| transform(p[2].matrix, corner)[1])
      .fold(f32::INFINITY, f32::min);
    assert!(bottom.abs() < 0.00001);
    assert!(p[2].matrix[13] > 0.);
    assert!((p[0].matrix[13] - p[2].matrix[13]).abs() > 5.);
  }
}
