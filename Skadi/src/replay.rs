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

//! The shared tenhou6 decoder supplies a portable game once. Playback, seeking,
//! seat rotation and animation gating never have to round-trip through the host.
use crate::model::Data;
use serde_json::{json, Value as V};

fn round_summary(round: &V) -> V {
  let status = &round["result"]["status"];
  let win = |value: &V| json!({"winnerId":value["winnerId"],"han":value["han"],"fu":value["fu"],"yaku":value["yaku"]});
  let mut summary = match status["type"].s() {
    "tsumo" => win(status),
    "ron" => {
      json!({"loserId":status["loserId"],"wins":status["wins"].list().iter().map(win).collect::<Vec<_>>()})
    }
    "draw" => json!({"tenpaiIds":status["tenpaiIds"]}),
    _ => json!({}),
  };
  summary["type"] = status["type"].clone();
  json!({"index":round["index"],"honba":round["honba"],"result":{"status":summary}})
}

pub fn transport_rect(phase: &str, index: usize) -> [f64; 4] {
  let y = match phase {
    "table" => 598.,
    "roundResults" => 680.,
    "sessionResults" => 704.,
    _ => 650.,
  };
  let size = if phase == "sessionResults" { 60. } else { 72. };
  [
    772. - (7. * size + 48.) / 2. + index as f64 * (size + 8.),
    y,
    size,
    size,
  ]
}
pub fn transport_strip_rect(phase: &str) -> [f64; 4] {
  let [x, y, _, height] = transport_rect(phase, 0);
  let [last, _, width, _] = transport_rect(phase, 6);
  [x, y + height / 4., last + width - x, height / 2.]
}
pub fn over_transport(phase: &str, x: f64, y: f64) -> bool {
  let [left, top, _, height] = transport_rect(phase, 0);
  let [last, _, width, _] = transport_rect(phase, 6);
  // The joined strip's separators must not advance the replay underneath it.
  x >= left && x <= last + width && y >= top && y <= top + height
}

fn remove(list: &mut V, tile: &V) {
  if let Some(items) = list.as_array_mut() {
    if let Some(i) = items.iter().position(|v| v == tile) {
      items.remove(i);
    }
  }
}
fn append(list: &mut V, item: &V) {
  if let Some(items) = list.as_array_mut() {
    items.push(item.clone());
  }
}
fn initial(round: &V) -> V {
  json!({"hands":round["hands"],"obtained":round["hands"],"discards":[[],[],[],[]],
    "melds":[[],[],[],[]],"riichi":[null,null,null,null],"tsumogiri":[],
    "scores":round["scores"],"riichiSticks":round["riichi"],"indicators":round["indicators"],
    "remaining":70,"turn":round["index"].n()%4})
}
fn apply(f: &mut V, event: &V, ids: &[V]) {
  f["acting"] = V::Null;
  if event["type"] == "end" {
    for s in event["canceledRiichi"].list() {
      let i = s.n() as usize;
      if i >= 4 {
        continue;
      }
      f["scores"][i] = json!(f["scores"][i].n() + 1000);
      f["riichiSticks"] = json!(f["riichiSticks"].n() - 1);
      f["riichi"][i] = V::Null;
    }
    f["acting"] = json!({"seats":event["seats"],"action":event["declaration"]});
    return;
  }
  let i = event["seat"].n() as usize;
  if i >= 4 {
    return;
  }
  f["turn"] = json!(i);
  if event["indicators"].is_array() {
    f["indicators"] = event["indicators"].clone();
  }
  let tile = &event["tile"];
  match event["type"].s() {
    "draw" => {
      append(&mut f["hands"][i], tile);
      append(&mut f["obtained"][i], tile);
      f["drawn"] = json!({"seat":i,"tile":tile});
      f["remaining"] = json!(f["remaining"].n() - 1);
    }
    "discard" => {
      if f["drawn"]["seat"] == i && f["drawn"]["tile"] == *tile {
        append(&mut f["tsumogiri"], tile);
      }
      remove(&mut f["hands"][i], tile);
      append(&mut f["discards"][i], tile);
      f["lastDiscard"] = json!({"seat":i,"tile":tile});
      f["drawn"] = V::Null;
      if event["riichi"].yes() {
        f["riichi"][i] = json!(f["discards"][i].list().len() - 1);
        f["scores"][i] = json!(f["scores"][i].n() - 1000);
        f["riichiSticks"] = json!(f["riichiSticks"].n() + 1);
        f["acting"] = json!({"seats":[i],"action":"riichi"});
      }
    }
    "meld" => {
      let m = &event["meld"];
      let kind = m["type"].s();
      if kind == "shominkan" {
        remove(&mut f["hands"][i], &m["upgradeTileId"]);
        f["melds"][i]
          .as_array_mut()
          .unwrap()
          .retain(|p| p["type"] != "pon" || p["takenId"] != m["takenId"]);
      } else {
        for id in m["tileIds"].list() {
          if kind == "ankan" || *id != m["takenId"] {
            remove(&mut f["hands"][i], id);
          }
        }
        if kind != "ankan" {
          if let Some(from) = ids.iter().position(|v| *v == m["takenFrom"]) {
            remove(&mut f["discards"][from], &m["takenId"]);
          }
        }
      }
      append(&mut f["melds"][i], m);
      f["drawn"] = V::Null;
      f["acting"] = json!({"seats":[i],"action":if matches!(kind,"chi"|"pon"){kind}else{"kan"}});
    }
    _ => {}
  }
}
#[derive(Default, PartialEq, Eq)]
enum Phase {
  #[default]
  Table,
  Results,
  Final,
}
#[derive(Default)]
pub struct Replay {
  game: V,
  prefs: V,
  ids: Vec<V>,
  frame: V,
  watch: V,
  round: usize,
  cursor: usize,
  seat: usize,
  page: usize,
  playing: bool,
  wall: bool,
  rounds: bool,
  all: bool,
  hide_waits: bool,
  hide_tsumogiri: bool,
  phase: Phase,
  epoch: u32,
  due: Option<f64>,
  stickers: V,
}
impl Replay {
  fn show_waits(&self) -> bool {
    let rules = if self.watch.is_object() {
      &self.watch
    } else {
      &self.game
    };
    !self.hide_waits && rules["waitPopups"] != false
  }
  pub fn inspect(&self) -> V {
    json!({"game":self.game,"frame":self.frame,"round":self.round,"cursor":self.cursor,"playing":self.playing,"roundsOpen":self.rounds,"phase":match self.phase {Phase::Table=>"table",Phase::Results=>"roundResults",Phase::Final=>"sessionResults"},"seat":self.seat,"showAll":self.all,"wallOpen":self.wall,"page":self.page,"showWaits":self.show_waits(),"showTsumogiri":!self.hide_tsumogiri})
  }
  pub fn seek_to(&mut self, round: usize, cursor: usize) {
    self.seek(round.min(self.game["rounds"].list().len().saturating_sub(1)));
    self.rebuild(cursor.min(self.events().len()));
    self.epoch += 1;
    self.due = None;
    self.playing = false;
    self.rounds = false;
    self.stickers = V::Null;
  }
  pub fn new(mut packet: V) -> Self {
    let game = packet["playback"].take();
    let ids: Vec<_> = game["players"]
      .list()
      .iter()
      .map(|p| p["id"].clone())
      .collect();
    let seat = if game["pantheonPlayers"].yes() {
      ids.iter().position(|id| *id == game["viewer"]).unwrap_or(0)
    } else {
      0
    };
    let frame = initial(&game["rounds"][0]);
    let mut next = Self {
      game,
      prefs: packet,
      ids,
      seat,
      frame,
      ..Self::default()
    };
    let watch = next.prefs["watchTable"].take();
    if watch.is_object() {
      next.watch(watch);
    }
    next
  }
  pub fn preferences(&mut self, values: &V) {
    if let Some(values) = values.as_object() {
      for (key, value) in values {
        self.prefs[key] = value.clone();
      }
    }
  }
  pub fn language(&mut self, value: &str) {
    self.prefs["language"] = value.into();
  }
  pub fn watch(&mut self, table: V) {
    if table["restored"].yes() {
      self.epoch += 1;
      self.stickers = V::Null;
    } else if table["sticker"].is_object() && table["sticker"] != self.watch["sticker"] {
      self.stickers = json!([table["sticker"]]);
    }
    self.phase = if table["result"].is_object() {
      Phase::Final
    } else if table["roundResult"].is_object() {
      Phase::Results
    } else {
      Phase::Table
    };
    self.frame = table["frame"].clone();
    self.game["rounds"][0] =
      json!({"index":table["round"],"honba":table["honba"],"result":table["roundResult"]});
    self.watch = table;
  }
  fn round(&self) -> &V {
    &self.game["rounds"][self.round]
  }
  fn events(&self) -> &[V] {
    self.round()["events"].list()
  }
  fn drawing(&self) -> bool {
    self.phase == Phase::Table
      && self
        .events()
        .get(self.cursor)
        .is_some_and(|e| e["type"] == "draw")
  }
  fn pages(&self) -> usize {
    let status = &self.round()["result"]["status"];
    1 + match status["type"].s() {
      "ron" => status["wins"].list().len(),
      "tsumo" => 1,
      _ => 0,
    }
  }
  fn rebuild(&mut self, cursor: usize) {
    let mut frame = initial(self.round());
    for event in self.events().iter().take(cursor) {
      apply(&mut frame, event, &self.ids);
    }
    self.frame = frame;
    self.cursor = cursor;
  }
  fn step(&mut self) {
    let r = &self.game["rounds"][self.round];
    let reactions: Vec<_> = r["stickers"]
      .list()
      .iter()
      .filter(|v| v["cursor"] == self.cursor)
      .map(|v| &v["sticker"])
      .collect();
    if !reactions.is_empty() {
      self.stickers = json!(reactions);
    }
    apply(&mut self.frame, &r["events"][self.cursor], &self.ids);
    self.cursor += 1;
  }
  fn seek(&mut self, idx: usize) {
    self.round = idx;
    self.phase = Phase::Table;
    self.page = 0;
    self.rebuild(0);
  }
  fn next_round(&mut self) {
    if self.round + 1 >= self.game["rounds"].list().len() {
      self.rebuild(self.events().len());
      self.phase = Phase::Final;
      self.playing = false;
    } else {
      self.seek(self.round + 1);
    }
  }
  fn previous_round_end(&mut self) -> bool {
    if self.round == 0 {
      return false;
    }
    self.seek(self.round - 1);
    self.rebuild(self.events().len());
    true
  }
  fn player_action(&self, forward: bool) -> Option<(usize, usize)> {
    if self.watch.is_object() {
      return None;
    }
    let rounds = self.game["rounds"].list();
    let count = if forward {
      rounds.len() - self.round
    } else {
      self.round + 1
    };
    for offset in 0..count {
      let round = if forward {
        self.round + offset
      } else {
        self.round - offset
      };
      let events = rounds[round]["events"].list();
      for step in 0..events.len() {
        let index = if forward {
          step
        } else {
          events.len() - 1 - step
        };
        let event = &events[index];
        let own = match event["type"].s() {
          "discard" | "meld" => event["seat"] == self.seat,
          "end" if matches!(event["declaration"].s(), "ron" | "tsumo") => {
            event["seats"].list().iter().any(|seat| *seat == self.seat)
          }
          _ => false,
        };
        if !own {
          continue;
        }
        let mut cursor = index + 1;
        // Draws are presented automatically after a decision. Include them so
        // Previous does not repeatedly return to the same decision's draw.
        while cursor < events.len() && events[cursor]["type"] == "draw" {
          cursor += 1;
        }
        if round == self.round {
          if forward && (self.phase != Phase::Table || cursor <= self.cursor) {
            continue;
          }
          if !forward
            && (cursor > self.cursor || (cursor == self.cursor && self.phase == Phase::Table))
          {
            continue;
          }
        }
        return Some((round, cursor));
      }
    }
    None
  }
  pub fn tick(&mut self, now: f64) -> bool {
    if self.watch.is_object() || self.rounds || (!self.playing && !self.drawing()) {
      return false;
    }
    let delay = if self.drawing() {
      0.
    } else if self.phase == Phase::Table {
      700.
    } else {
      2200.
    };
    if now < *self.due.get_or_insert(now + delay) {
      return false;
    }
    self.command("advance", "")
  }
  pub fn command(&mut self, cmd: &str, arg: &str) -> bool {
    if matches!(cmd, "wheelPrev" | "wheelNext") {
      if self.watch.is_object() || self.rounds {
        return false;
      }
      let was_playing = std::mem::take(&mut self.playing);
      return self.command(if cmd == "wheelNext" { "next" } else { "prev" }, "") || was_playing;
    }
    let n = arg.parse().unwrap_or(usize::MAX);
    let mut seek = true;
    match cmd {
      "seat" if n < 4 => {
        if self.seat == n {
          return true;
        }
        self.seat = n;
      }
      "hands" => self.all = !self.all,
      _ if self.watch.is_object() => return false,
      "waitHighlights" => {
        self.hide_waits = !self.hide_waits;
        seek = false;
      }
      "tsumogiriHighlights" => {
        self.hide_tsumogiri = !self.hide_tsumogiri;
        seek = false;
      }
      "wall" => {
        self.wall = !self.wall;
        seek = false;
      }
      "rounds" => {
        self.rounds = !self.rounds;
        self.playing = false;
        seek = false;
      }
      "play" if self.phase != Phase::Final && !self.rounds => {
        self.playing = !self.playing;
        seek = false;
      }
      "prevOwn" | "nextOwn" if !self.rounds => {
        let Some((round, cursor)) = self.player_action(cmd == "nextOwn") else {
          return false;
        };
        self.seek(round);
        self.rebuild(cursor);
        self.playing = false;
      }
      "seek" if n < self.game["rounds"].list().len() => {
        self.playing = false;
        self.rounds = false;
        self.seek(n);
      }
      "nextRound" => self.next_round(),
      "prevRound" if self.round > 0 => self.seek(self.round - 1),
      "prev" => match self.phase {
        Phase::Final => {
          self.phase = Phase::Results;
          self.page = self.pages() - 1;
        }
        Phase::Results if self.page > 0 => self.page -= 1,
        Phase::Results => self.phase = Phase::Table,
        Phase::Table if self.cursor > 0 => {
          let mut at = self.cursor - 1;
          while at > 0 && self.events()[at]["type"] == "draw" {
            at -= 1;
          }
          if at == 0 && self.cursor == 1 && self.events()[0]["type"] == "draw" {
            if !self.previous_round_end() {
              return false;
            }
          } else {
            self.rebuild(at);
          }
        }
        Phase::Table if self.round > 0 => {
          self.previous_round_end();
        }
        _ => return false,
      },
      "next" | "advance" | "continue" if !self.rounds => {
        seek = cmd != "advance";
        match self.phase {
          Phase::Table if self.cursor < self.events().len() => self.step(),
          Phase::Table => {
            self.phase = Phase::Results;
            self.page = 0;
          }
          Phase::Results if self.page + 1 < self.pages() => self.page += 1,
          Phase::Results => {
            self.next_round();
            seek = true;
          }
          Phase::Final => return false,
        }
      }
      _ => return false,
    }
    if seek {
      if matches!(cmd, "next" | "nextRound" | "continue") {
        while self.drawing() {
          self.step();
        }
      }
      self.epoch += 1;
      self.stickers = V::Null;
    }
    self.due = None;
    true
  }
  pub fn snapshot(&self) -> V {
    let mut s = self.prefs.clone();
    let game = &self.game;
    let r = self.round();
    let f = &self.frame;
    let watch = self.watch.is_object();
    let viewer = game["viewer"].clone();
    let viewer = if game["pantheonPlayers"].yes() && self.ids.contains(&viewer) {
      viewer
    } else {
      V::Null
    };
    let rules = if watch { &self.watch } else { game };
    let seat = self.seat;
    let scores = |values: &V| -> V {
      self
        .ids
        .iter()
        .enumerate()
        .map(|(i, id)| (id.to_string(), values[i].clone()))
        .collect::<serde_json::Map<_, _>>()
        .into()
    };
    let owner = |d: &V| {
      self
        .ids
        .get(d["seat"].n() as usize)
        .unwrap_or(&V::Null)
        .clone()
    };
    s["players"] = game["players"].clone();
    s["currentMatchId"] = game["id"].clone();
    s["currentGame"] = json!({"scores":scores(&f["scores"])});
    s["stickers"] = self.stickers.clone();
    s["cosmetics"] = self.watch["cosmetics"].clone();
    let g = &mut s["currentGame"];
    let acting = &f["acting"];
    if acting.is_object() {
      g["actingPlayer"] = acting["seats"]
        .list()
        .iter()
        .map(|v| json!(["self", "shimocha", "toimen", "kamicha"][(v.n() as usize + 4 - seat) % 4]))
        .collect();
      g["actingPlayerAction"] = acting["seats"]
        .list()
        .iter()
        .map(|_| acting["action"].clone())
        .collect();
    }
    match self.phase {
      Phase::Results => g["roundConfirmationScreen"] = r["result"].clone(),
      Phase::Final => {
        g["sessionResult"] = if watch {
          self.watch["result"].clone()
        } else {
          json!({"players":self.ids,"scores":scores(&game["scores"]),"replayLink":game["url"],"ratingChanges":game["ratingChanges"]})
        }
      }
      _ => {}
    }
    s["currentRound"] = json!({"tableState":{"currentRound":r["index"],"honbaCount":r["honba"],
      "riichiOnTable":f["riichiSticks"],"players":self.ids,"currentTurn":f["turn"]},
      "playerIndex":seat,"hand":f["hands"][seat],"handsLengths":f["hands"].list().iter().map(|h|h.list().len()).collect::<Vec<_>>(),
      "discards":f["discards"],"melds":f["melds"],"riichi":f["riichi"].list().iter().map(|v|v.is_number()).collect::<Vec<_>>(),
      "riichiOnTile":f["riichi"],"lastDiscard":f["lastDiscard"]["tile"],"lastDiscardFrom":owner(&f["lastDiscard"]),
      "doraIndicators":f["indicators"],"tilesRemaining":f["remaining"],"redDora":rules["redDora"],
      "doraHighlights":rules["doraHighlights"],"waitPopups":rules["waitPopups"],"canDiscard":false});
    if f["drawn"].is_object() {
      s["currentRound"]["drawnTile"] =
        json!({"player":owner(&f["drawn"]),"tile":f["drawn"]["tile"]});
    }
    s["replay"] = json!({"watching":watch,"round":self.round,"cursor":self.cursor,"seat":seat,"showAll":self.all,
      "playing":self.playing,"wallOpen":self.wall,"roundsOpen":self.rounds,"page":self.page,"epoch":self.epoch,"frame":f,
      "viewerId":viewer,
      "rounds":game["rounds"].list().iter().map(round_summary).collect::<Vec<_>>(),"firstDraw":self.events().first().is_some_and(|e|e["type"]=="draw"),"phase":match self.phase {Phase::Table=>"table",Phase::Results=>"roundResults",Phase::Final=>"sessionResults"}});
    s["replay"]["waitingForNextRound"] = (watch && self.watch["waitingForNextRound"].yes()).into();
    s["replay"]["canPrevOwn"] = self.player_action(false).is_some().into();
    s["replay"]["canNextOwn"] = self.player_action(true).is_some().into();
    s["replay"]["showWaits"] = self.show_waits().into();
    s["replay"]["waitHighlightsAllowed"] = (rules["waitPopups"] != false).into();
    s["replay"]["showTsumogiri"] = (!self.hide_tsumogiri).into();
    if self.show_waits() && self.all {
      s["replay"]["waits"] = json!(crate::waits::frame(f));
    }
    if self.wall {
      let (wall, dead) = walls(r, self.cursor);
      let upcoming: Vec<_> = r["events"]
        .list()
        .iter()
        .skip(self.cursor)
        .filter(|event| event["type"] == "draw" && !event["replacement"].yes())
        .collect();
      s["replay"]["wallTiles"] = wall.iter().enumerate().map(|(index,&tile)| {
        let future=upcoming.iter().find(|event|event["tile"]==tile);
        json!({"key":if tile>=0 {tile.to_string()} else {format!("unknown-{index}")},
          "tile":if tile>=0 {Some(tile)} else {None},"seat":future.map(|event|event["seat"].clone()),
          "willBeDrawn":future.is_some(),"replacement":false})
      }).collect();
      s["replay"]["deadTiles"] = dead.iter().enumerate().map(|(slot,&tile)|json!({
        "tile":if tile>=0 {Some(tile)}else{None},"slot":slot,"opened":tile>=0 && f["indicators"].list().contains(&json!(tile)),"taken":tile == -2
      })).collect();
      s["replay"]["wall"] = json!(wall);
      s["replay"]["dead"] = json!(dead);
    }
    s
  }
}

// A tenhou6 log can omit unused tiles. Keep those slots face-down and expose
// only recorded draws. An extended Pantheon log also has the actual wall order.
fn walls(round: &V, cursor: usize) -> (Vec<i32>, Vec<i32>) {
  let dealt: Vec<_> = round["hands"]
    .list()
    .iter()
    .flat_map(|h| h.list().iter().map(Data::n))
    .collect();
  let recorded = round["wall"].is_array();
  let mut wall: Vec<_> = round["wall"]
    .list()
    .iter()
    .map(Data::n)
    .filter(|id| !dealt.contains(id))
    .collect();
  let mut dead = vec![-1; 14];
  for (i, id) in round["deadWall"].list().iter().take(14).enumerate() {
    dead[i] = id.n();
  }
  let mut draws = 0;
  let mut replaced = 0;
  for (i, e) in round["events"].list().iter().enumerate() {
    if e["type"] != "draw" {
      continue;
    }
    let id = e["tile"].n();
    if e["replacement"].yes() && replaced < 4 {
      dead[replaced] = if i < cursor { -2 } else { id };
      replaced += 1;
    }
    if i < cursor {
      draws += 1;
      if recorded {
        if e["replacement"].yes() {
          wall.pop();
        } else {
          wall.retain(|v| *v != id);
        }
      }
    } else if !recorded && !e["replacement"].yes() {
      wall.push(id);
    }
  }
  if !recorded {
    wall.resize(122usize.saturating_sub(dealt.len() + draws), -1);
  }
  if !round["deadWall"].is_array() {
    for (offset, key) in ["dora", "ura"].iter().enumerate() {
      let mut indicators = &round["result"]["deadWall"][*key];
      if offset == 0 && indicators.is_null() {
        indicators = &round["indicators"];
      }
      for (i, id) in indicators.list().iter().take(5).enumerate() {
        dead[4 + i * 2 + offset] = id.n();
      }
    }
  }
  (wall, dead)
}

#[cfg(test)]
mod tests {
  use super::*;
  fn packet() -> V {
    json!({"playback":{"id":"fixture","players":[{"id":11},{"id":22},{"id":33},{"id":44}],"rounds":[
      {"hands":[[1,2],[5,6,7],[],[]],"scores":[25000,25000,25000,25000],"riichi":0,"index":0,
       "indicators":[90],"events":[{"type":"draw","seat":0,"tile":4},
        {"type":"discard","seat":0,"tile":4,"riichi":true},
        {"type":"meld","seat":1,"meld":{"type":"pon","tileIds":[4,5,6],"takenId":4,"takenFrom":11}},
        {"type":"meld","seat":1,"meld":{"type":"shominkan","tileIds":[4,5,6,7],"takenId":4,"upgradeTileId":7}},
        {"type":"draw","seat":1,"replacement":true,"tile":99},
        {"type":"end","seats":[1],"declaration":"tsumo","canceledRiichi":[0]}],
        "result":{"status":{"type":"tsumo"}}}]}})
  }
  #[test]
  fn calls_and_rewind_conserve_physical_tiles() {
    let mut r = Replay::new(packet());
    assert!(r.tick(0.));
    r.command("next", "");
    assert_eq!(r.frame["scores"][0], 24000);
    assert_eq!(r.frame["tsumogiri"], json!([4]));
    r.command("next", "");
    assert_eq!(r.frame["discards"][0], json!([]));
    let after_pon = r.frame.clone();
    r.command("next", "");
    assert_eq!(r.frame["melds"][1].list().len(), 1);
    assert_eq!(r.frame["hands"][1], json!([99]));
    r.command("prev", "");
    assert_eq!(r.frame, after_pon);
    r.command("next", "");
    r.command("next", "");
    assert_eq!(r.frame["scores"][0], 25000);
    assert_eq!(r.frame["riichiSticks"], 0);
    r.command("seat", "1");
    assert_eq!(r.snapshot()["currentRound"]["hand"], json!([99]));
    r.command("advance", "");
    assert!(r.snapshot()["currentGame"]["roundConfirmationScreen"].is_object());
    r.command("advance", "");
    assert_eq!(r.page, 1);
    r.command("advance", "");
    assert!(r.snapshot()["currentGame"]["sessionResult"].is_object());
  }
  #[test]
  fn previous_turn_crosses_a_round_boundary_without_advancing_the_first_round() {
    let mut p = packet();
    let first = p["playback"]["rounds"][0].clone();
    p["playback"]["rounds"].as_array_mut().unwrap().push(first);
    let mut r = Replay::new(p);
    assert!(r.tick(0.));
    assert!(!r.command("prev", ""));
    assert_eq!((r.round, r.cursor), (0, 1));
    r.command("seek", "1");
    assert!(r.tick(0.));
    assert!(r.command("prev", ""));
    assert_eq!(r.round, 0);
    assert_eq!(r.cursor, r.events().len());
    assert!(r.phase == Phase::Table);
    assert!(!r.playing);
  }
  #[test]
  fn player_steps_cross_rounds_and_replacement_draws_without_repeating_the_same_action() {
    let mut p = packet();
    let round = p["playback"]["rounds"][0].clone();
    p["playback"]["rounds"].as_array_mut().unwrap().push(round);
    let mut r = Replay::new(p);
    r.tick(0.);
    assert!(!r.snapshot()["replay"]["canPrevOwn"].yes());
    assert!(r.command("nextOwn", ""));
    assert_eq!((r.round, r.cursor), (0, 2));
    assert!(r.command("nextOwn", ""));
    assert_eq!((r.round, r.cursor), (1, 2));
    assert!(r.command("prevOwn", ""));
    assert_eq!((r.round, r.cursor), (0, 2));
    assert!(!r.command("prevOwn", ""));
    r.command("seat", "1");
    for cursor in [3, 5, 6] {
      assert!(r.command("nextOwn", ""));
      assert_eq!((r.round, r.cursor), (0, cursor));
    }
    assert!(r.command("prevOwn", ""));
    assert_eq!(r.cursor, 5);
    assert!(r.command("prevOwn", ""));
    assert_eq!(r.cursor, 3);
    assert!(!r.playing);
    r.command("rounds", "");
    assert!(!r.command("nextOwn", ""));
    r.watch(json!({"frame":r.frame,"round":0}));
    assert!(!r.command("prevOwn", ""));
    assert!(r.player_action(true).is_none());
  }
  #[test]
  fn player_steps_find_every_ron_winner_and_reopen_the_last_action_from_results() {
    let mut p = packet();
    p["playback"]["rounds"][0]["events"][5] =
      json!({"type":"end","seats":[0,2],"declaration":"ron"});
    let mut r = Replay::new(p);
    r.command("seat", "2");
    assert!(r.command("nextOwn", ""));
    assert_eq!(r.cursor, 6);
    assert_eq!(r.frame["acting"]["action"], "ron");
    assert!(!r.command("nextOwn", ""));
    assert!(!r.command("prevOwn", ""));
    r.command("next", "");
    assert!(r.phase == Phase::Results);
    assert!(r.command("prevOwn", ""));
    assert!(r.phase == Phase::Table);
    assert_eq!(r.cursor, 6);
  }
  #[test]
  fn transport_targets_fit_and_do_not_overlap_at_any_phase() {
    for phase in ["table", "roundResults", "sessionResults"] {
      let mut right = 0.;
      for index in 0..7 {
        let [x, y, w, h] = transport_rect(phase, index);
        assert!(x > right && x + w <= 1280. && y + h <= 768.);
        assert!(over_transport(phase, x + w / 2., y + h / 2.));
        assert!(w >= 60. && h >= 60.);
        right = x + w;
      }
    }
  }
  #[test]
  fn joined_transport_keeps_large_targets_and_blocks_separator_clicks() {
    for phase in ["table", "roundResults", "sessionResults", "greeting"] {
      let [x, y, w, h] = transport_rect(phase, 0);
      assert_eq!(h, if phase == "sessionResults" { 60. } else { 72. });
      let [left, top, width, height] = transport_strip_rect(phase);
      assert_eq!(left, x);
      assert_eq!(height, h / 2.);
      assert_eq!(top + height / 2., y + h / 2.);
      let last = transport_rect(phase, 6);
      assert_eq!(left + width, last[0] + last[2]);
      assert!(over_transport(phase, x + w + 4., y + 1.));
      assert!(over_transport(phase, x + w + 4., y + h - 1.));
      assert!(!over_transport(phase, x - 1., y + h / 2.));
      assert!(!over_transport(phase, x + w / 2., y - 1.));
    }
  }
  #[test]
  fn wheel_steps_pause_even_when_the_first_turn_cannot_move_backward() {
    let mut r = Replay::new(packet());
    r.tick(0.);
    r.command("play", "");
    assert!(r.playing);
    assert!(r.command("wheelPrev", ""));
    assert!(!r.playing);
    assert_eq!(r.cursor, 1);
    assert!(r.command("wheelNext", ""));
    assert_eq!(r.cursor, 2);
    r.command("rounds", "");
    assert!(!r.command("wheelNext", ""));
    assert_eq!(r.cursor, 2);
  }
  #[test]
  fn direct_perspectives_keep_position_and_selecting_the_current_seat_keeps_playback_timing() {
    let mut r = Replay::new(packet());
    r.tick(0.);
    r.command("play", "");
    r.tick(50.);
    let due = r.due;
    let epoch = r.epoch;
    assert!(r.command("seat", "0"));
    assert_eq!(r.due, due);
    assert_eq!(r.epoch, epoch);
    for seat in [3, 1, 2, 0] {
      assert!(r.command("seat", &seat.to_string()));
      assert_eq!(r.seat, seat);
      assert_eq!((r.round, r.cursor), (0, 1));
      assert!(r.playing);
    }
  }
  #[test]
  fn round_list_tracks_only_registered_viewer_identity_across_perspectives() {
    let mut p = packet();
    p["playback"]["pantheonPlayers"] = true.into();
    p["playback"]["viewer"] = 11.into();
    let mut r = Replay::new(p);
    r.command("seat", "2");
    let state = r.snapshot();
    assert_eq!(state["replay"]["viewerId"], 11);
    assert!(state["replay"].get("trackedPlayer").is_none());
    assert!(state["replay"]["rounds"][0].get("change").is_none());
    r.game["pantheonPlayers"] = false.into();
    let state = r.snapshot();
    assert!(state["replay"]["viewerId"].is_null());
    r.command("seat", "3");
    assert!(r.snapshot()["replay"]["viewerId"].is_null());
  }
  #[test]
  fn selector_projection_keeps_scoring_details_without_payment_or_settlement_data() {
    let summary = round_summary(&json!({"index":8,"honba":2,"result":{
      "status":{"type":"ron","loserId":44,"points":[1],"wins":[
        {"winnerId":11,"han":5,"fu":40,"yaku":{"1":5},"points":[2]},
        {"winnerId":22,"han":0,"fu":0,"yaku":{"8":26},"points":[3]}
      ]},"settlement":{"scores":{"11":{"change":1000}}}
    }}));
    assert_eq!(
      summary,
      json!({"index":8,"honba":2,"result":{"status":{
        "type":"ron","loserId":44,"wins":[
        {"winnerId":11,"han":5,"fu":40,"yaku":{"1":5}},
          {"winnerId":22,"han":0,"fu":0,"yaku":{"8":26}}
        ]
      }}})
    );
  }
  #[test]
  fn analysis_options_preserve_position_and_cannot_override_event_or_watch_rules() {
    let mut r = Replay::new(packet());
    r.tick(0.);
    r.command("hands", "");
    assert!(r.snapshot()["replay"]["waits"].is_array());
    let epoch = r.epoch;
    let frame = r.frame.clone();
    for command in ["waitHighlights", "tsumogiriHighlights"] {
      assert!(r.command(command, ""));
      assert_eq!(r.cursor, 1);
      assert_eq!(r.epoch, epoch);
      assert_eq!(r.frame, frame);
    }
    assert!(r.snapshot()["replay"]["waits"].is_null());
    r.command("next", "");
    r.command("seat", "1");
    assert!(!r.inspect()["showWaits"].yes());
    assert!(!r.inspect()["showTsumogiri"].yes());
    assert_eq!(r.frame["tsumogiri"], json!([4]));
    r.command("waitHighlights", "");
    assert!(r.inspect()["showWaits"].yes());
    r.game["waitPopups"] = false.into();
    assert!(!r.inspect()["showWaits"].yes());
    assert!(!r.snapshot()["replay"]["waitHighlightsAllowed"].yes());
    assert!(r.snapshot()["replay"]["waits"].is_null());
    r.watch(json!({"frame":r.frame,"round":0}));
    assert!(!r.command("waitHighlights", ""));
    assert!(!r.command("tsumogiriHighlights", ""));
  }
  #[test]
  fn replacement_draws_leave_gaps() {
    let mut p = packet();
    let r = &mut p["playback"]["rounds"][0];
    let (wall, dead) = walls(r, 0);
    assert_eq!(wall[0], 4);
    assert_eq!(wall[1], -1);
    assert_eq!(dead[4], 90);
    assert_eq!(dead[0], 99);
    r["wall"] = json!([1, 2, 4, 50, 51, 52]);
    let (wall, dead) = walls(r, 5);
    assert_eq!(wall, [50, 51]);
    assert_eq!(dead[0], -2);
  }
  #[test]
  fn broadcast_does_not_expose_playback_or_walls() {
    let mut r = Replay::new(packet());
    r.watch(json!({"frame":r.frame,"round":2,"restored":true}));
    assert!(!r.command("next", ""));
    assert!(!r.command("wall", ""));
    assert!(r.command("seat", "2"));
    assert!(r.snapshot()["replay"]["wall"].is_null());
  }
}

#[test]
#[ignore = "generate reference frames with ./tasks.sh parity"]
fn compare_common_replays() {
  let cases: V =
    serde_json::from_slice(&std::fs::read("test-results/replay.json").unwrap()).unwrap();
  assert!(!cases.list().is_empty());
  for case in cases.list() {
    let round = &case["round"];
    let mut actual = initial(round);
    for (cursor, expected) in case["frames"].list().iter().enumerate() {
      if cursor > 0 {
        apply(
          &mut actual,
          &round["events"][cursor - 1],
          case["ids"].list(),
        );
      }
      let mut frame = actual.clone();
      // JS omits optional undefined fields, Wasm uses null for cleared fields.
      frame.as_object_mut().unwrap().retain(|_, v| !v.is_null());
      assert_eq!(json!(crate::waits::frame(&frame)), case["waits"][cursor]);
      assert_eq!(
        &frame, expected,
        "{} round {} cursor {}",
        case["name"], round["index"], cursor
      );
    }
  }
}
