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

//! A local winner page may be skipped. Only the completed payments page
//! releases the server (or spectator queue) for the next round.
use crate::model::Data;
use serde_json::Value as V;

const PAYMENTS_MS: f64 = 1300.;
const PLACE_FADE_MS: f64 = 100.;
const PLACE_PAUSE_MS: f64 = 500.;

pub fn yaku_order(value: &str) -> (usize, usize) {
  let id = value.parse::<usize>().unwrap_or(99);
  (
    match id {
      29 | 36 => 0,
      37 => 1,
      35 => 2,
      32 => 3,
      33 => 4,
      34 => 5,
      42..=52 => 6,
      53..=55 => 8,
      _ => 7,
    },
    id,
  )
}

#[derive(Default)]
pub struct Results {
  pub page: usize,
  pub seconds: i32,
  pub elapsed: f64,
  pub submitted: bool,
  start: Option<f64>,
}
impl Results {
  pub fn page_elapsed(&self, time: f64) -> Option<f64> {
    self.start.map(|start| (time - start).max(0.))
  }
  pub fn place_alpha(&self, place: usize, time: f64, reduced: bool) -> f32 {
    if !(1..=4).contains(&place) {
      return 0.;
    }
    if reduced || self.submitted {
      return 1.;
    }
    let Some(elapsed) = self.page_elapsed(time) else {
      return 0.;
    };
    let since = PAYMENTS_MS + (place - 1) as f64 * (PLACE_FADE_MS + PLACE_PAUSE_MS);
    ((elapsed - since) / PLACE_FADE_MS).clamp(0., 1.) as f32
  }
  pub fn progress(&self) -> f64 {
    let fraction = ((self.elapsed - 500.) / 800.).clamp(0., 1.);
    1. - (1. - fraction).powi(3)
  }
  pub fn next(&mut self, time: f64) {
    self.page += 1;
    self.start = Some(time);
    self.elapsed = 0.;
  }
  pub fn tick(&mut self, s: &V, time: f64, now: f64, reduced: bool) -> (bool, bool) {
    let result = &s["currentGame"]["roundConfirmationScreen"];
    let status = &result["status"];
    let wins = status["wins"].list();
    let tsumo = status["type"] == "tsumo";
    let count = if tsumo { 1 } else { wins.len() };
    let watching = s["replay"]["watching"].yes();
    let replay = s["replay"].is_object() && !watching;
    let before = (self.page, self.seconds, self.elapsed, self.submitted);
    if replay {
      self.page = s["replay"]["page"].n() as usize;
    }
    if result["confirmed"].yes() {
      self.page = count;
      self.submitted = true;
    }
    let clock = &s["clock"];
    let start = self.start.get_or_insert_with(|| {
      if clock["kind"] == "roundResults" {
        if let Some(shown) = clock["presentedAt"].as_f64() {
          return time - (now + s["offset"].as_f64().unwrap_or(0.) - shown).max(0.);
        }
      }
      time
    });
    let mut submit = false;
    loop {
      let winner = if self.page >= count {
        None
      } else if tsumo {
        Some(status)
      } else {
        wins.get(self.page)
      };
      let duration = if let Some(win) = winner {
        let n = win["yaku"].as_object().map_or(0, |v| v.len());
        (n * 500).saturating_sub(200) as f64
      } else {
        PAYMENTS_MS
      };
      let elapsed = (time - *start).max(0.);
      self.elapsed = if reduced || self.submitted {
        duration
      } else {
        ((elapsed / 32.).floor() * 32.).min(duration)
      };
      if elapsed >= duration {
        self.elapsed = duration;
      }
      let total = duration + if watching { 7000. } else { 5000. };
      self.seconds = if replay || elapsed < duration || self.submitted {
        -1
      } else {
        ((total - elapsed) / 1000.).ceil() as i32
      };
      if replay || self.submitted || elapsed < total {
        break;
      }
      if self.page == count {
        self.submitted = true;
        submit = true;
        break;
      }
      *start += total;
      self.page += 1;
    }
    (
      before != (self.page, self.seconds, self.elapsed, self.submitted),
      submit,
    )
  }
}

/// Settlement starts before this hand's declarations; those sticks are already
/// on the table when the payment presentation begins.
pub fn riichi_points(result: &V) -> i32 {
  result["settlement"]["riichiPool"]["before"].n()
    + result["status"]["riichi"].list().len() as i32 * 1000
}

/// Keep dense hands readable; short yaku lists need only their actual rows.
pub struct WinnerLayout {
  pub top: f64,
  pub height: f64,
  pub yaku_height: f64,
  pub rows: usize,
  pub columns: usize,
}
impl WinnerLayout {
  pub fn new(count: usize) -> Self {
    let columns = if count <= 6 { 1 } else { 2 };
    let rows = if columns == 1 {
      count.max(1)
    } else {
      6.max(count.div_ceil(2))
    };
    let yaku_height = if columns == 1 {
      rows as f64 * 38. + 32.
    } else {
      270.
    };
    let height = 386. + yaku_height;
    Self {
      top: (696. - height) / 2.,
      height,
      yaku_height,
      rows,
      columns,
    }
  }
  pub fn offset(&self) -> f64 {
    self.top - 20.
  }
  pub fn footer(&self) -> f64 {
    self.top + 272. + self.yaku_height + 16.
  }
}

/// Settlement scores are final, including deposits. Equal scores retain initial seat order.
pub fn placement(result: &V, players: &[V], seat: usize) -> Option<usize> {
  let scores = &result["settlement"]["scores"];
  let after = scores[players.get(seat)?["id"].to_string()]["after"].as_i64()?;
  let mut place = 1;
  for (index, player) in players.iter().enumerate() {
    let score = scores[player["id"].to_string()]["after"].as_i64()?;
    if score > after || (score == after && index < seat) {
      place += 1;
    }
  }
  Some(place)
}

/// Result cards use the artwork's 71:50 aspect, independently of 3D tile spacing.
pub struct CallTile {
  pub id: Option<i32>,
  pub x: f64,
  pub y: f64,
  pub sideways: bool,
}
pub fn meld(players: &[V], winner: usize, m: &V) -> (Vec<CallTile>, f64) {
  let mut ids: Vec<_> = m["tileIds"].list().iter().map(Data::n).collect();
  if m["type"] == "ankan" {
    if let Some(i @ (0 | 3)) = ids.iter().position(|id| matches!(id, 19 | 55 | 91)) {
      if ids.len() > 1 {
        ids.swap(i, 1);
      }
    }
    return (
      ids
        .into_iter()
        .enumerate()
        .map(|(i, id)| CallTile {
          id: if i == 0 || i == 3 { None } else { Some(id) },
          x: i as f64,
          y: 0.,
          sideways: false,
        })
        .collect(),
      4.,
    );
  }
  let source = players
    .iter()
    .position(|id| *id == m["takenFrom"])
    .unwrap_or(winner);
  let side = (source + 4 - winner) % 4;
  let claimed = if side == 3 {
    0
  } else if side == 2 {
    1
  } else if m["type"] == "daiminkan" {
    3
  } else {
    2
  };
  ids.retain(|id| m["takenId"] != *id && (m["type"] != "shominkan" || m["upgradeTileId"] != *id));
  ids.sort_unstable();
  let claimed = claimed.min(ids.len());
  ids.insert(claimed, m["takenId"].n());
  let mut x = 0.;
  let h = crate::tile::ASPECT;
  let mut tiles: Vec<_> = ids
    .into_iter()
    .map(|id| {
      let sideways = m["takenId"] == id;
      let tile = CallTile {
        id: Some(id),
        x,
        y: if sideways { h - 1. } else { 0. },
        sideways,
      };
      x += if sideways { h } else { 1. };
      tile
    })
    .collect();
  if m["type"] == "shominkan" {
    let tile = &tiles[claimed];
    tiles.push(CallTile {
      id: Some(m["upgradeTileId"].n()),
      x: tile.x,
      y: tile.y - 1.,
      sideways: true,
    });
  }
  (tiles, x)
}

#[cfg(test)]
mod tests {
  use super::*;
  use serde_json::json;
  #[test]
  fn places_follow_finished_scores_in_rank_order_with_a_pause_after_each_fade() {
    let state = json!({"currentGame":{"roundConfirmationScreen":{"status":{"type":"draw"}}}});
    let mut result = Results::default();
    result.tick(&state, 0., 0., false);
    for place in 1..=4 {
      let start = 1300. + (place - 1) as f64 * 600.;
      assert_eq!(result.place_alpha(place, start - 1., false), 0.);
      assert_eq!(result.place_alpha(place, start, false), 0.);
      assert_eq!(result.place_alpha(place, start + 50., false), 0.5);
      assert_eq!(result.place_alpha(place, start + 100., false), 1.);
      assert_eq!(result.place_alpha(place, start + 599., false), 1.);
    }
    result.tick(&state, 1300., 1300., false);
    assert_eq!(result.progress(), 1.);
    assert_eq!(result.place_alpha(1, 1300., false), 0.);
    assert_eq!(result.place_alpha(4, 3200., false), 1.);
    assert_eq!(result.place_alpha(0, 3200., false), 0.);
    assert_eq!(result.place_alpha(4, 0., true), 1.);
    result.submitted = true;
    assert_eq!(result.place_alpha(4, 0., false), 1.);
  }
  #[test]
  fn placement_reveals_resume_from_the_presented_results_clock() {
    let state = json!({"currentGame":{"roundConfirmationScreen":{"status":{"type":"draw"}}},
      "clock":{"kind":"roundResults","presentedAt":1000}});
    let mut result = Results::default();
    result.tick(&state, 30., 4000., false);
    assert_eq!(result.place_alpha(1, 30., false), 1.);
    assert_eq!(result.place_alpha(3, 30., false), 1.);
    assert_eq!(result.place_alpha(4, 30., false), 0.);
    assert_eq!(result.place_alpha(4, 180., false), 0.5);
  }
  #[test]
  fn local_pages_do_not_confirm_payments_early_or_twice() {
    let s = json!({"currentGame":{"roundConfirmationScreen":{"status":{"type":"ron","wins":[{"yaku":{"1":1}},{"yaku":{}}]}}}});
    let mut r = Results::default();
    r.tick(&s, 0., 0., false);
    assert!(!r.tick(&s, 5300., 5300., false).1);
    assert_eq!(r.page, 1);
    r.next(5400.);
    assert!(!r.tick(&s, 5900., 5900., false).1);
    assert_eq!(r.progress(), 0.);
    assert!(r.tick(&s, 11700., 11700., false).1);
    assert!(!r.tick(&s, 11701., 11701., false).1);
  }
  #[test]
  fn reconnect_skips_elapsed_pages_and_watch_has_longer_deadline() {
    let mut s = json!({"currentGame":{"roundConfirmationScreen":{"status":{"type":"tsumo"}}},
      "clock":{"kind":"roundResults","presentedAt":1000}});
    let mut r = Results::default();
    r.tick(&s, 30., 8000., false);
    assert_eq!((r.page, r.seconds), (1, 5));
    s["replay"] = json!({"watching":true});
    r.tick(&s, 30., 8000., false);
    assert_eq!(r.seconds, 7);
  }
}

#[cfg(test)]
mod deposit_tests {
  use super::*;
  #[test]
  fn combines_current_and_carried_deposits_without_changing_honba_or_balances() {
    for carried in [0, 1000, 3000] {
      for current in [0, 1, 3] {
        let result = serde_json::json!({"settlement":{"riichiPool":{"before":carried,"after":0}},
          "status":{"riichi":(0..current).collect::<Vec<_>>(),"honbaCount":2}});
        assert_eq!(riichi_points(&result), carried + current * 1000);
        assert_eq!(result["status"]["honbaCount"], 2);
      }
    }
  }
  #[test]
  fn winner_layout_compacts_short_hands_and_bounds_dense_hands() {
    for count in 0..=60 {
      let layout = WinnerLayout::new(count);
      assert!(layout.top >= 20.);
      assert!((layout.top * 2. + layout.height - 696.).abs() < 0.01);
      assert!(layout.footer() + 90. < layout.top + layout.height);
      assert!(layout.rows * layout.columns >= count);
    }
    assert!(WinnerLayout::new(2).height < WinnerLayout::new(6).height);
    assert_eq!(WinnerLayout::new(20).height, 656.);
  }
  #[test]
  fn placements_use_settled_scores_with_initial_seat_ties_and_missing_data_is_unknown() {
    let players = serde_json::json!([{"id":11},{"id":22},{"id":33},{"id":44}]);
    let mut result = serde_json::json!({"settlement":{"scores":{
      "11":{"before":25000,"after":18000},"22":{"after":31000},
      "33":{"after":31000},"44":{"after":-1000}}}});
    for (seat, place) in [3, 1, 2, 4].into_iter().enumerate() {
      assert_eq!(placement(&result, players.list(), seat), Some(place));
    }
    result["settlement"]["scores"]["33"]["after"] = V::Null;
    assert_eq!(placement(&result, players.list(), 0), None);
    assert_eq!(placement(&result, players.list(), 4), None);
  }
}
