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

//! One audible cue per presented decision, including action-before-clock ingress.
use crate::model::{self, Data};
use serde_json::{json, Value as V};
use std::collections::VecDeque;

#[derive(Default)]
pub struct ActionCue {
  heard: VecDeque<String>,
  fallback: Option<String>,
}
impl ActionCue {
  pub fn present(&mut self, state: &V, ready: bool) -> bool {
    let round = &state["currentRound"];
    if !ready
      || !state["currentGame"]["greeting"].is_null()
      || !state["currentGame"]["roundConfirmationScreen"].is_null()
      || !state["currentGame"]["sessionResult"].is_null()
      || state["forced"].yes()
      || state["automation"]["drawDiscard"].yes()
      || !model::offers(round)
        .iter()
        .any(|(kind, _)| !state["automation"]["passMelds"].yes() || !model::passable_meld(kind))
    {
      return false;
    }
    let signature = json!([
      state["currentMatchId"],
      round["tableState"]["currentRound"],
      round["tableState"]["honbaCount"],
      round["discards"],
      round["drawnTile"],
      round["actions"],
    ])
    .to_string();
    let clock = &state["clock"]["requestId"];
    let numbered = state["ownClock"].yes() && clock.is_number();
    let key = if numbered {
      json!([state["currentMatchId"], clock]).to_string()
    } else {
      signature.clone()
    };
    if self.heard.contains(&key) {
      return false;
    }
    self.heard.push_back(key);
    if self.heard.len() > 64 {
      self.heard.pop_front();
    }
    let already_presented = numbered && self.fallback.as_ref() == Some(&signature);
    self.fallback = (!numbered).then_some(signature);
    !already_presented
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn waits_for_landing_and_deduplicates_late_clock_and_repeated_choices() {
    let mut state = json!({"currentMatchId":"m","currentGame":{},"currentRound":{"actions":{"canDoRon":true},"discards":[[4]],"tableState":{"currentRound":1}}});
    let mut cue = ActionCue::default();
    assert!(!cue.present(&state, false));
    assert!(cue.present(&state, true));
    assert!(!cue.present(&state, true));
    state["ownClock"] = true.into();
    state["clock"] = json!({"requestId":5});
    assert!(!cue.present(&state, true));
    state["currentRound"]["riichiDeclaration"] = true.into();
    assert!(!cue.present(&state, true));
    state["clock"]["requestId"] = 6.into();
    assert!(cue.present(&state, true));
    assert!(!cue.present(&state, true));
  }
  #[test]
  fn silent_when_actions_are_automated_or_game_is_obscured() {
    let mut state = json!({"currentGame":{},"currentRound":{"actions":{"canDoPon":[[0,1]]}},"automation":{"passMelds":true}});
    let mut cue = ActionCue::default();
    assert!(!cue.present(&state, true));
    state["automation"]["passMelds"] = false.into();
    state["currentGame"]["greeting"] = json!({});
    assert!(!cue.present(&state, true));
    state["currentGame"]["greeting"] = V::Null;
    assert!(cue.present(&state, true));
  }
  #[test]
  fn own_kan_cues_remain_audible_when_discard_calls_are_automatically_passed() {
    for actions in [
      json!({"canDoAnkan":[[0,1,2,3]]}),
      json!({"canDoShominkan":[[[0,1,2],3]]}),
    ] {
      let state = json!({"currentMatchId":"m","currentGame":{},"automation":{"passMelds":true},
        "currentRound":{"canDiscard":true,"actions":actions,"melds":[[{"type":"pon","tileIds":[0,1,2]}]]}});
      let mut cue = ActionCue::default();
      assert!(!cue.present(&state, false));
      assert!(cue.present(&state, true));
      assert!(!cue.present(&state, true));
    }
  }
}
