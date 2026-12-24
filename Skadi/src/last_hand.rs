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

//! Final scheduled hand announcement, prepared before table playback.
use crate::model::{self, Data};
use serde_json::Value as V;

pub const DURATION: f64 = 1000.;
pub fn starts(next: &V, previous: &V, restore: bool) -> bool {
  let r = &next["currentRound"];
  !restore
    && next["currentMatchId"].is_string()
    && next["replay"].is_null()
    && r["lastRound"].is_number()
    && r["tableState"]["currentRound"] == r["lastRound"]
    && r["hand"].list().len() >= 13
    && r["discards"]
      .list()
      .iter()
      .all(|river| river.list().is_empty())
    && next["currentGame"]["greeting"].is_null()
    && next["currentGame"]["roundConfirmationScreen"].is_null()
    && (!model::same_hand_round(next, previous)
      || previous["currentRound"]["hand"].list().is_empty()
      || previous["currentGame"]["greeting"].is_object()
      || previous["currentGame"]["roundConfirmationScreen"].is_object())
}
pub fn alpha(elapsed: f64, reduced: bool) -> f32 {
  if !(0. ..DURATION).contains(&elapsed) {
    return 0.;
  }
  if reduced {
    return 1.;
  }
  (elapsed / 200.)
    .min((DURATION - elapsed) / 200.)
    .clamp(0., 1.) as f32
}
#[cfg(test)]
mod tests {
  use super::*;
  use serde_json::json;
  #[test]
  fn only_the_final_scheduled_hand_start_announces() {
    for last in [3, 7] {
      let mut next = json!({"currentMatchId":"test","currentRound":{"lastRound":last,"tableState":{"currentRound":last,"honbaCount":0},"hand":[0,1,2,3,4,5,6,7,8,9,10,11,12],"discards":[[],[],[],[]]}});
      let mut previous = next.clone();
      previous["currentRound"]["tableState"]["currentRound"] = json!(last - 1);
      assert!(starts(&next, &previous, false));
      assert!(!starts(&next, &previous, true));
      assert!(!starts(&next, &next, false));
      next["currentRound"]["tableState"]["currentRound"] = json!(last - 1);
      assert!(!starts(&next, &previous, false));
      next["currentRound"]["tableState"]["currentRound"] = json!(last);
      next["currentRound"]["discards"][0] = json!([20]);
      assert!(!starts(&next, &previous, false));
      next["currentRound"]["discards"][0] = json!([]);
      previous = next.clone();
      next["currentRound"]["tableState"]["honbaCount"] = json!(1);
      assert!(starts(&next, &previous, false));
    }
  }
  #[test]
  fn one_second_including_two_hundred_ms_fades() {
    for (time, value) in [
      (0., 0.),
      (100., 0.5),
      (200., 1.),
      (800., 1.),
      (900., 0.5),
      (1000., 0.),
    ] {
      assert_eq!(alpha(time, false), value);
    }
    assert_eq!(alpha(0., true), 1.);
    assert_eq!(alpha(1000., true), 0.);
  }
}
