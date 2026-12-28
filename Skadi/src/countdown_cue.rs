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

//! One tick per remaining second of a presented own decision; never replay missed ticks.
use crate::model::Data;
use serde_json::Value as V;
use std::collections::VecDeque;

#[derive(Default)]
pub struct CountdownCue {
  heard: VecDeque<(String, i64, u8)>,
  active: Option<(String, i64)>,
  previous: Option<(i32, f64)>,
}
impl CountdownCue {
  pub fn present(&mut self, state: &V, left: i32, now: f64, audible: bool) -> bool {
    let c = &state["clock"];
    let id = c["requestId"].as_i64().filter(|_| state["ownClock"].yes());
    if id.is_none()
      || c["kind"] != "decision"
      || !state["replay"].is_null()
      || !state["currentMatchId"].is_string()
      || !now.is_finite()
    {
      self.active = None;
      self.previous = None;
      return false;
    }
    let id = id.unwrap();
    let match_id = state["currentMatchId"].s();
    if self
      .active
      .as_ref()
      .is_none_or(|(m, request)| m != match_id || *request != id)
    {
      self.active = Some((match_id.into(), id));
      self.previous = None;
    }
    let previous = self.previous;
    self.previous = Some((left, now));
    if !(1..=5).contains(&left) || previous.is_some_and(|(seconds, _)| seconds == left) {
      return false;
    }
    let index = if let Some(index) = self
      .heard
      .iter()
      .position(|(m, request, _)| m == match_id && *request == id)
    {
      index
    } else {
      self.heard.push_back((match_id.into(), id, 0));
      if self.heard.len() > 64 {
        self.heard.pop_front();
      }
      self.heard.len() - 1
    };
    let bit = 1 << (left - 1);
    let mask = &mut self.heard[index].2;
    let heard = *mask & bit != 0;
    *mask |= bit;
    previous.is_none_or(|(_, at)| (0. ..=1500.).contains(&(now - at))) && audible && !heard
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use serde_json::json;
  fn state() -> V {
    json!({"currentMatchId":"m","ownClock":true,"clock":{"requestId":1,"kind":"decision"}})
  }
  #[test]
  fn final_seconds_tick_once_per_request_including_repeated_frames_and_clock_corrections() {
    let mut cue = CountdownCue::default();
    let mut s = state();
    assert!(!cue.present(&s, 6, 0., true));
    for (index, left) in (1..=5).rev().enumerate() {
      let now = (index + 1) as f64 * 1000.;
      assert!(cue.present(&s, left, now, true));
      assert!(!cue.present(&s, left, now + 1., true));
    }
    assert!(!cue.present(&s, 0, 6000., true));
    assert!(!cue.present(&s, 3, 6100., true));
    s["clock"]["requestId"] = 2.into();
    assert!(cue.present(&s, 3, 6200., true));
    s["currentMatchId"] = "another".into();
    assert!(cue.present(&s, 3, 6300., true));
  }
  #[test]
  fn inaudible_samples_and_long_gaps_are_consumed_without_a_catchup_burst() {
    let mut cue = CountdownCue::default();
    let s = state();
    assert!(!cue.present(&s, 5, 0., false));
    assert!(!cue.present(&s, 5, 20., true));
    assert!(cue.present(&s, 4, 1000., true));
    assert!(!cue.present(&s, 2, 4000., true));
    assert!(!cue.present(&s, 2, 4001., true));
    assert!(cue.present(&s, 1, 5000., true));
  }
  #[test]
  fn other_clocks_are_silent_and_request_history_is_bounded() {
    let mut cue = CountdownCue::default();
    for patch in [
      json!({"ownClock":false}),
      json!({"replay":{}}),
      json!({"currentMatchId":null}),
      json!({"clock":{"requestId":1,"kind":"roundResults"}}),
    ] {
      let mut s = state();
      for (key, value) in patch.as_object().unwrap() {
        s[key] = value.clone();
      }
      assert!(!cue.present(&s, 3, 0., true));
    }
    let mut s = state();
    for id in 0..100 {
      s["clock"]["requestId"] = id.into();
      assert!(cue.present(&s, 5, id as f64 * 1000., true));
    }
    assert_eq!(cue.heard.len(), 64);
  }
}
