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

//! Rules for presenting a server-owned table. IDs identify physical tiles, including red fives.
use serde_json::{json, Value as V};

pub trait Data {
  fn s(&self) -> &str;
  fn n(&self) -> i32;
  fn yes(&self) -> bool;
  fn list(&self) -> &[V];
  fn has(&self, id: &str) -> bool;
}
impl Data for V {
  fn s(&self) -> &str {
    self.as_str().unwrap_or("")
  }
  fn n(&self) -> i32 {
    self.as_i64().unwrap_or_default() as i32
  }
  fn yes(&self) -> bool {
    self.as_bool().unwrap_or(false)
  }
  fn list(&self) -> &[V] {
    self.as_array().map(Vec::as_slice).unwrap_or_default()
  }
  fn has(&self, id: &str) -> bool {
    self.list().iter().any(|v| v.s() == id)
  }
}

/// Shared badge artwork and display title for the six server-owned ranks.
pub fn rank(value: &str) -> (usize, &'static str) {
  match value {
    "ROOKIE" => (2, "Rookie"),
    "ADVANCED" => (3, "Advanced"),
    "EXPERT" => (4, "Expert"),
    "MASTER" => (5, "Master"),
    "GRANDMASTER" => (6, "Grandmaster"),
    _ => (1, "Novice"),
  }
}

pub fn face(i: i32) -> String {
  match i {
    0..=26 => format!(
      "{}_{}.avif",
      ["MAN", "PIN", "SOU"][i as usize / 9],
      i % 9 + 1
    ),
    27..=33 => format!(
      "{}.avif",
      ["TON", "NAN", "SHA", "PEI", "HAKU", "HATSU", "CHUN"][i as usize - 27]
    ),
    _ => String::new(),
  }
}
pub fn dora(id: i32, r: &V) -> bool {
  (r["redDora"] != false && matches!(id, 19 | 55 | 91))
    || r["doraIndicators"].list().iter().any(|v| {
      let i = v.n() / 4;
      id / 4
        == match i {
          8 | 17 | 26 => i - 8,
          30 => 27,
          33 => 31,
          _ => i + 1,
        }
    })
}
pub fn local(r: &V) -> usize {
  (r["playerIndex"].n() as usize).min(3)
}
pub fn hand(r: &V, sort: bool) -> Vec<i32> {
  let mut h: Vec<_> = r["hand"].list().iter().map(Data::n).collect();
  let draw = &r["drawnTile"];
  let own = draw["player"] == r["tableState"]["players"][local(r)];
  if let Some(order) = r["manualOrder"].as_array() {
    h.sort_by_key(|&id| order.iter().position(|v| *v == id).unwrap_or(usize::MAX));
  } else if sort {
    h.sort_by_key(|&id| (own && draw["tile"] == id, id));
  }
  h
}
pub fn separate_draw(r: &V, id: i32) -> bool {
  let draw = &r["drawnTile"];
  let order = r["manualOrder"].list();
  draw["player"] == r["tableState"]["players"][local(r)]
    && draw["tile"] == id
    && (!order.iter().any(|v| *v == id) || order.last().is_some_and(|v| *v == id))
}

pub fn same_hand_round(next: &V, previous: &V) -> bool {
  next["currentMatchId"].is_string()
    && next["currentMatchId"] == previous["currentMatchId"]
    && next["currentRound"]["playerIndex"] == previous["currentRound"]["playerIndex"]
    && next["currentRound"]["tableState"]["players"]
      == previous["currentRound"]["tableState"]["players"]
    && next["currentRound"]["tableState"]["currentRound"]
      == previous["currentRound"]["tableState"]["currentRound"]
    && next["currentRound"]["tableState"]["honbaCount"]
      == previous["currentRound"]["tableState"]["honbaCount"]
}
/// Manual order belongs to this player's round, including complete recovery snapshots.
pub fn preserve_hand_order(next: &mut V, previous: &V) {
  if same_hand_round(next, previous)
    && next["replay"].is_null()
    && previous["replay"].is_null()
    && next["automation"]["sortHand"] == false
    && previous["currentRound"]["manualOrder"].is_array()
    && previous["currentGame"]["roundConfirmationScreen"].is_null()
    && next["currentRound"]["hand"]
      .list()
      .iter()
      .any(|id| previous["currentRound"]["hand"].list().contains(id))
  {
    next["currentRound"]["manualOrder"] = previous["currentRound"]["manualOrder"].clone();
  }
}

pub fn move_tile(r: &mut V, sort: bool, tile: i32, to: usize) -> bool {
  let mut order = hand(r, sort);
  let Some(from) = order.iter().position(|&id| id == tile) else {
    return false;
  };
  let to = to.min(order.len() - 1);
  if from == to {
    return false;
  }
  order.remove(from);
  order.insert(to, tile);
  r["manualOrder"] = json!(order);
  true
}
pub fn legal(r: &V, id: i32) -> bool {
  let seat = local(r);
  r["hand"].list().contains(&json!(id))
    && (!r["discardableTiles"].is_array() || r["discardableTiles"].list().contains(&json!(id)))
    && (!r["riichi"][seat].yes()
      || (r["drawnTile"]["player"] == r["tableState"]["players"][seat]
        && r["drawnTile"]["tile"] == id))
    && (!r["riichiDeclaration"].yes() || !r["actions"]["canDoRiichi"][id.to_string()].is_null())
}
pub fn offers(r: &V) -> Vec<(&'static str, V)> {
  let a = &r["actions"];
  let mut out = vec![];
  for (field, cmd) in [
    ("canDoTsumo", "tsumo"),
    ("canDoRon", "ron"),
    ("canDoAbort", "abort"),
  ] {
    if a[field].yes() {
      out.push((cmd, V::Null));
    }
  }
  if a["canDoRiichi"].as_object().is_some_and(|o| !o.is_empty()) {
    out.push(("riichi", V::Null));
  }
  let taken = &r["lastDiscard"];
  let from = &r["lastDiscardFrom"];
  for (field, kind) in [
    ("canDoChi", "chi"),
    ("canDoPon", "pon"),
    ("canDoAnkan", "ankan"),
  ] {
    for set in a[field].list() {
      let mut tiles = set.list().to_vec();
      let mut meld = json!({"type":kind,"tileIds":tiles});
      if kind != "ankan" {
        tiles.push(taken.clone());
        meld = json!({"type":kind,"tileIds":tiles,"takenId":taken,"takenFrom":from});
      }
      out.push((kind, meld));
    }
  }
  if a["canDoDaiminkan"].yes() {
    let mut ids: Vec<_> = r["hand"]
      .list()
      .iter()
      .filter(|v| v.n() / 4 == taken.n() / 4)
      .collect();
    ids.push(taken);
    out.push((
      "daiminkan",
      json!({"type":"daiminkan","tileIds":ids,"takenId":taken,"takenFrom":from}),
    ));
  }
  for pair in a["canDoShominkan"].list() {
    if let Some(pon) = r["melds"][local(r)]
      .list()
      .iter()
      .find(|m| m["type"] == "pon" && m["tileIds"].list().contains(&pair[0][0]))
    {
      let mut meld = pon.clone();
      let mut tiles = pair[0].list().to_vec();
      tiles.push(pair[1].clone());
      meld["tileIds"] = json!(tiles);
      meld["type"] = json!("shominkan");
      meld["upgradeTileId"] = pair[1].clone();
      out.push(("shominkan", meld));
    }
  }
  out
}
/// Automatic meld passing applies to optional calls on another player's discard.
/// Closed and added kans remain decisions made on the player's own turn.
pub fn passable_meld(kind: &str) -> bool {
  matches!(kind, "chi" | "pon" | "daiminkan")
}
pub fn automatic(state: &V) -> Option<String> {
  let r = &state["currentRound"];
  let opt = &state["automation"];
  let a = &r["actions"];
  if opt["win"].yes() {
    if a["canDoRon"].yes() {
      return Some("ron".into());
    }
    if a["canDoTsumo"].yes() {
      return Some("tsumo".into());
    }
  }
  let draw = &r["drawnTile"];
  let forced = r["riichi"][local(r)].yes()
    && !a["canDoTsumo"].yes()
    && !a["canDoAnkan"].yes()
    && a["canDoAnkan"].list().is_empty()
    && r["tableState"]["currentTurn"] == local(r);
  if r["canDiscard"].yes() && (opt["drawDiscard"].yes() || forced) {
    let id = if draw["player"] == state["playerId"] && draw["tile"].is_number() {
      draw["tile"].n()
    } else if forced {
      return None;
    } else {
      hand(r, false).into_iter().rev().find(|&id| legal(r, id))?
    };
    if legal(r, id) {
      return Some(format!("tile:{id}"));
    }
  }
  if !opt["drawDiscard"].yes() && !opt["passMelds"].yes() {
    return None;
  }
  let choices = offers(r);
  if opt["drawDiscard"].yes() && !choices.is_empty() && !r["canDiscard"].yes() {
    return Some("pass".into());
  }
  if opt["passMelds"].yes()
    && choices.iter().any(|(kind, _)| passable_meld(kind))
    && !a["canDoRon"].yes()
  {
    return Some("pass".into());
  }
  None
}

#[derive(Default)]
pub struct Clock {
  key: Option<(String, i64)>,
  start: f64,
  retired: std::collections::VecDeque<(String, i64)>,
  expired: bool,
  pub view: V,
}
impl Clock {
  pub fn retire(&mut self, state: &V) {
    if let Some(id) = state["clock"]["requestId"].as_i64() {
      self
        .retired
        .push_back((state["currentMatchId"].s().into(), id));
      if self.retired.len() > 64 {
        self.retired.pop_front();
      }
    }
    self.view = V::Null;
  }
  pub fn shown(&self, state: &V) -> bool {
    state["ownClock"].yes()
      && self.key.as_ref().is_some_and(|(m, id)| {
        m == state["currentMatchId"].s() && Some(*id) == state["clock"]["requestId"].as_i64()
      })
  }
  pub fn tick(&mut self, state: &V, now: f64) -> (i32, Option<String>) {
    let c = &state["clock"];
    self.view = V::Null;
    let Some(id) = c["requestId"].as_i64().filter(|_| state["ownClock"].yes()) else {
      return (-1, None);
    };
    let connected =
      state["connection"]["connected"] != false && !state["connection"]["resynchronizing"].yes();
    let match_id = state["currentMatchId"].s();
    if self
      .retired
      .iter()
      .any(|(m, request)| m == match_id && *request == id)
      || (c["kind"] == "decision"
        && !state["currentRound"]["canDiscard"].yes()
        && offers(&state["currentRound"]).is_empty())
    {
      return (-1, None);
    }
    let offset = state["offset"].as_f64().unwrap_or_default();
    let mut action = None;
    if !self.shown(state) {
      if !connected {
        return (-1, None);
      }
      self.key = Some((match_id.to_owned(), id));
      self.start = c["presentedAt"].as_f64().unwrap_or(now + offset);
      self.expired = false;
      if c["presentedAt"].is_null() {
        action = Some(format!("present:{id}"));
      }
    }
    let total = (c["turnMs"].n() + c["reserveMs"].n()) as f64;
    let elapsed = (now + offset - self.start)
      .max(0.)
      .max(total - (c["expiresAt"].as_f64().unwrap_or(f64::INFINITY) - now - offset).max(0.));
    let turn = (c["turnMs"].n() as f64 - elapsed).max(0.);
    let reserve = (c["reserveMs"].n() as f64 - (elapsed - c["turnMs"].n() as f64).max(0.)).max(0.);
    let urgent = turn + reserve <= 3000.;
    self.view = json!({"results":c["kind"]=="roundResults","turn":(turn/1000.).ceil() as i32,"reserve":(reserve/1000.).ceil() as i32,"phase":if urgent{"urgent"}else if elapsed<c["turnMs"].n() as f64{"turn"}else{"reserve"}});
    let left = ((turn + reserve) / 1000.).ceil() as i32;
    if left == 0 && !self.expired && connected {
      self.expired = true;
      action = Some(format!("timeout:{id}"));
    }
    (left, action)
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn moving_other_tiles_keeps_the_draw_separate_until_it_is_explicitly_moved() {
    let mut r = json!({"hand":[4,8,12,0],"playerIndex":0,"drawnTile":{"player":101,"tile":0},"tableState":{"players":[101,102,103,104]}});
    assert!(move_tile(&mut r, true, 12, 0));
    assert_eq!(hand(&r, false), [12, 4, 8, 0]);
    assert!(separate_draw(&r, 0));
    assert!(move_tile(&mut r, false, 0, 1));
    assert!(!separate_draw(&r, 0));
  }
  #[test]
  fn manual_order_preserves_red_tiles_and_separates_only_new_draws() {
    let mut r = json!({"hand":[19,16,5],"playerIndex":1,"drawnTile":{"player":6,"tile":16},"tableState":{"players":[1,6]}});
    assert!(move_tile(&mut r, true, 16, 0));
    assert_eq!(hand(&r, false), [16, 5, 19]);
    assert!(!separate_draw(&r, 16));
    r["hand"] = json!([19, 16, 7]);
    r["drawnTile"]["tile"] = json!(7);
    assert_eq!(hand(&r, false), [16, 19, 7]);
    assert!(separate_draw(&r, 7));
  }
  #[test]
  fn manual_order_survives_table_and_recovery_updates_but_respects_round_and_sort_changes() {
    let previous = json!({"currentMatchId":"m","automation":{"sortHand":false},"currentRound":{"hand":[0,4,8],"manualOrder":[8,0,4],"playerIndex":0,"tableState":{"players":[101,102,103,104],"currentRound":1,"honbaCount":0}}});
    let mut incoming = previous.clone();
    incoming["currentRound"]["manualOrder"] = V::Null;
    incoming["currentRound"]["hand"] = json!([4, 8, 12]);
    incoming["connection"] = json!({"resynchronizing":true,"presentationEpoch":2});
    preserve_hand_order(&mut incoming, &previous);
    assert_eq!(hand(&incoming["currentRound"], false), [8, 4, 12]);
    for path in [
      vec!["currentMatchId"],
      vec!["currentRound", "playerIndex"],
      vec!["currentRound", "tableState", "currentRound"],
      vec!["currentRound", "tableState", "honbaCount"],
      vec!["automation", "sortHand"],
    ] {
      let mut next = previous.clone();
      next["currentRound"]["manualOrder"] = V::Null;
      let mut changed = &mut next;
      for key in path {
        changed = &mut changed[key];
      }
      *changed = if changed.is_boolean() {
        true.into()
      } else if changed.is_string() {
        "another".into()
      } else {
        9.into()
      };
      preserve_hand_order(&mut next, &previous);
      assert!(next["currentRound"]["manualOrder"].is_null());
    }
  }
  #[test]
  fn riichi_locks_by_physical_id() {
    let mut r = json!({"hand":[19,16,5],"playerIndex":1,"riichi":[false,true],"drawnTile":{"player":6,"tile":16},"tableState":{"players":[1,6]}});
    assert_eq!(hand(&r, true), [5, 19, 16]);
    assert!(legal(&r, 16));
    assert!(!legal(&r, 19));
    r["discardableTiles"] = json!([]);
    assert!(!legal(&r, 16));
  }
  #[test]
  fn dora_wraps_within_each_family() {
    for (indicator, target) in [(8, 0), (17, 9), (26, 18), (30, 27), (33, 31)] {
      assert!(dora(target * 4, &json!({"doraIndicators":[indicator*4]})));
    }
    assert!(dora(19, &V::Null));
    assert!(!dora(19, &json!({"redDora":false})));
  }
  #[test]
  fn meld_choices_retain_supplier_and_red_variants() {
    let r = json!({"actions":{"canDoPon":[[16,17],[16,19]]},"lastDiscard":18,"lastDiscardFrom":-2});
    let choices = offers(&r);
    assert_eq!(choices.len(), 2);
    assert_eq!(choices[1].1["tileIds"], json!([16, 19, 18]));
    assert_eq!(choices[1].1["takenFrom"], -2);
  }
  #[test]
  fn kan_choices_keep_all_physical_tiles_and_the_original_pon_supplier() {
    let r = json!({"playerIndex":1,"lastDiscard":120,"lastDiscardFrom":101,
      "hand":[0,1,2,3,16,17,18,19,123],
      "melds":[[],[{"type":"pon","tileIds":[108,109,110],"takenId":109,"takenFrom":104}],[],[]],
      "actions":{"canDoAnkan":[[0,1,2,3],[16,17,18,19]],"canDoShominkan":[[[108,109,110],111]]}});
    let choices = offers(&r);
    assert_eq!(
      choices,
      vec![
        ("ankan", json!({"type":"ankan","tileIds":[0,1,2,3]})),
        ("ankan", json!({"type":"ankan","tileIds":[16,17,18,19]})),
        (
          "shominkan",
          json!({"type":"shominkan","tileIds":[108,109,110,111],"takenId":109,"takenFrom":104,"upgradeTileId":111})
        ),
      ]
    );
  }
  #[test]
  fn automatic_meld_passing_keeps_own_kans_including_after_riichi() {
    let mut s = json!({"playerId":101,"automation":{"passMelds":true},
      "currentRound":{"canDiscard":true,"playerIndex":0,"riichi":[false],
      "tableState":{"players":[101],"currentTurn":0},"hand":[0,1,2,3],
      "drawnTile":{"player":101,"tile":3},"actions":{"canDoAnkan":[[0,1,2,3]]}}});
    assert_eq!(automatic(&s), None);
    s["currentRound"]["riichi"][0] = true.into();
    assert_eq!(automatic(&s), None);
    s["currentRound"]["riichi"][0] = false.into();
    s["currentRound"]["melds"] =
      json!([[{"type":"pon","tileIds":[0,1,2],"takenId":1,"takenFrom":102}]]);
    s["currentRound"]["actions"] = json!({"canDoShominkan":[[[0,1,2],3]]});
    assert_eq!(automatic(&s), None);
    assert!(!passable_meld("ankan"));
    assert!(!passable_meld("shominkan"));
  }
  #[test]
  fn automatic_meld_passing_only_passes_calls_from_another_players_discard() {
    for action in [
      json!({"canDoChi":[[0,4]]}),
      json!({"canDoPon":[[0,1]]}),
      json!({"canDoDaiminkan":true}),
    ] {
      let mut s = json!({"automation":{"passMelds":true},"currentRound":{
        "hand":[0,1,2],"lastDiscard":3,"lastDiscardFrom":102,"actions":action}});
      assert_eq!(automatic(&s).as_deref(), Some("pass"));
      s["currentRound"]["actions"]["canDoRon"] = true.into();
      assert_eq!(automatic(&s), None);
    }
    for action in [
      json!({"canDoRiichi":{"0":[4]}}),
      json!({"canDoTsumo":true}),
      json!({"canDoRon":true}),
      json!({"canDoAbort":true}),
    ] {
      let s = json!({"automation":{"passMelds":true},"currentRound":{"canDiscard":true,"actions":action}});
      assert_eq!(automatic(&s), None);
      assert_eq!(offers(&s["currentRound"]).len(), 1);
    }
  }
  #[test]
  fn submitted_decisions_never_redisplay_a_stale_clock() {
    let mut s = json!({"currentMatchId":"m","ownClock":true,"clock":{"kind":"decision","requestId":1,"turnMs":9000},"currentRound":{"canDiscard":true}});
    let mut clock = Clock::default();
    assert_eq!(clock.tick(&s, 1000.).0, 9);
    clock.retire(&s);
    assert_eq!(clock.tick(&s, 1100.), (-1, None));
    assert!(clock.view.is_null());
    s["clock"]["requestId"] = 2.into();
    s["currentRound"]["canDiscard"] = false.into();
    assert_eq!(clock.tick(&s, 1200.), (-1, None));
    s["currentRound"]["canDiscard"] = true.into();
    assert_eq!(clock.tick(&s, 1300.).0, 9);
  }
  #[test]
  fn watchdog_limits_late_presentation() {
    let s =
      json!({"clock":{"requestId":1,"turnMs":9000,"expiresAt":5000},"ownClock":true,"offset":100});
    let mut c = Clock::default();
    assert_eq!(c.tick(&s, 4000.), (1, Some("present:1".into())));
    assert_eq!(c.tick(&s, 4050.), (1, None));
    assert_eq!(c.tick(&s, 4900.), (0, Some("timeout:1".into())));
    assert_eq!(c.tick(&s, 5000.), (0, None));
  }
  #[test]
  fn auto_win_precedes_pass() {
    let s = json!({"automation":{"passMelds":true,"win":true},"currentRound":{"actions":{"canDoRon":true,"canDoPon":[[1,2]]}}});
    assert_eq!(automatic(&s).as_deref(), Some("ron"));
  }
}

#[test]
fn atlas_covers_all_tile_types() {
  let names: std::collections::HashSet<_> = (0..34).map(face).collect();
  assert_eq!(names.len(), 34);
  assert!(names.contains("CHUN.avif"));
}

/// Authored physical meld coordinates in Tile.W/Tile.H world units.
/// The turned tile identifies the supplier. An added kan stacks on that tile.
#[derive(Debug, PartialEq)]
pub struct MeldTile {
  pub id: i32,
  pub x: f32,
  pub turned: bool,
  pub stacked: bool,
  pub hidden: bool,
  pub source_index: usize,
}
pub fn meld_layout(r: &V, seat: usize, m: &V) -> (Vec<MeldTile>, f32) {
  let concealed = m["type"] == "ankan";
  let upgraded = m["type"] == "shominkan";
  let mut ids: Vec<_> = m["tileIds"]
    .list()
    .iter()
    .filter(|v| concealed || **v != m["takenId"] && (!upgraded || **v != m["upgradeTileId"]))
    .map(Data::n)
    .collect();
  if concealed {
    if let Some(i @ (0 | 3)) = ids.iter().position(|v| matches!(v, 19 | 55 | 91)) {
      if ids.len() >= 2 {
        ids.swap(i, 1);
      }
    }
  } else if m["takenId"].is_number() {
    ids.push(m["takenId"].n());
  }
  let w = 3.6;
  let h = 4.8;
  let from = r["tableState"]["players"]
    .list()
    .iter()
    .position(|v| *v == m["takenFrom"])
    .unwrap_or((seat + 1) % 4);
  let supplier = (from + 4 - seat) % 4;
  let kan = m["type"] == "daiminkan";
  // Match SimpleSet/Ankan/Daiminkan's tile-center offsets, including their
  // 0.03 seams. Preserve the owned tile order; only the claimed tile moves.
  let positions = if concealed {
    vec![0., w + 0.03, 2. * w + 0.03, 3. * w + 0.03]
  } else if kan {
    match supplier {
      3 => vec![h + 0.03, w + h + 0.03, 2. * w + h + 0.03, (h - w) / 2.],
      2 => vec![0., 2. * w + h + 0.03, h + w + 0.03, (h + w) / 2. + 0.03],
      _ => vec![0., w + 0.03, 2. * w + 0.03, 2. * w + (h + w) / 2. + 0.03],
    }
  } else {
    match supplier {
      3 => vec![h + 0.03, w + h + 0.03, (h - w) / 2. + 0.03],
      2 => vec![0.03, h + w + 0.03, (h + w) / 2. + 0.03],
      _ => vec![0.03, w + 0.03, 2. * w + (h - w) / 2. + 0.03],
    }
  };
  let mut items = Vec::with_capacity(4);
  for (i, id) in ids.into_iter().enumerate() {
    let turned = !concealed && m["takenId"] == id;
    let x = positions.get(i).copied().unwrap_or(0.);
    items.push(MeldTile {
      id,
      x,
      turned,
      stacked: false,
      hidden: concealed && (i == 0 || i == 3),
      source_index: i,
    });
    if turned && upgraded {
      items.push(MeldTile {
        id: m["upgradeTileId"].n(),
        x,
        turned,
        stacked: true,
        hidden: false,
        source_index: i,
      });
    }
  }
  items.sort_by(|a, b| a.x.total_cmp(&b.x));
  (
    items,
    if concealed {
      4. * w
    } else {
      h + if kan { 3. * w } else { 2. * w }
    },
  )
}
#[test]
fn called_tiles_show_the_supplier_and_red_five() {
  let r = json!({"tableState":{"players":[101,-1,-2,-3]}});
  let (a, _) = meld_layout(&r, 0, &json!({"type":"ankan","tileIds":[16,17,18,19]}));
  assert!(a[0].hidden && a[3].hidden);
  assert_eq!(a[1].id, 19);
  let (b, _) = meld_layout(
    &r,
    1,
    &json!({"type":"shominkan","tileIds":[0,1,2,3],"takenFrom":101,"takenId":2,"upgradeTileId":3}),
  );
  assert_eq!(b[0].id, 2);
  assert!(b[1].stacked && b[1].turned && b[0].x == b[1].x);
}
