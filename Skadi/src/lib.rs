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

mod action_cue;
mod assets;
mod audio;
mod backs;
mod bloom;
mod countdown_cue;
mod crossfade;
mod cut_in_blur;
mod damage;
mod declarations;
mod effects;
mod friendly;
mod greeting;
mod hand_selection;
mod hand_sort;
mod header;
mod inbox;
mod kit;
mod last_hand;
mod loading_art;
mod lobby;
mod math;
mod menu;
mod menu_art;
mod mesh;
mod model;
mod payments;
mod placement_art;
mod player_art;
mod portrait;
mod preparation;
mod profile;
mod reconnect;
mod render;
mod replay;
mod replay_wall;
mod results;
mod reward_art;
mod scene;
mod seasonal_settings;
mod shadows;
mod shop_preview;
mod snow;
mod snow_render;
mod sticker_art;
mod sticker_picker;
mod table;
mod tile;
mod tile_preview;
mod ui;
mod wait_ui;
mod waits;
mod welcome;
mod world;

use audio::Audio;
use js_sys::Function;
use model::Data;
use render::Renderer;
use serde_json::Value as V;
use ui::Ui;
use wasm_bindgen::prelude::*;
use web_sys::HtmlCanvasElement;

struct Motion {
  since: f64,
  sound: &'static str,
}
struct Cut {
  start: f64,
  art: String,
  action: String,
  side: usize,
}
#[wasm_bindgen]
pub struct Client {
  canvas: HtmlCanvasElement,
  ui: Ui,
  audio: Audio,
  renderer: Renderer,
  renderer_generation: u32,
  state: V,
  pending: std::collections::VecDeque<V>,
  score_until: f64,
  world_pending: Option<V>,
  last_hand: Option<f64>,
  dirty: bool,
  painted: bool,
  ui_revision: u32,
  portrait: bool,
  pinned_declarations: bool,
  reduced: bool,
  preparing: bool,
  loading_since: f64,
  loading_total: usize,
  loading_art: Option<bool>,
  manual_loading: bool,
  loading_progress: Option<f64>,
  clock: model::Clock,
  action_cue: action_cue::ActionCue,
  countdown_cue: countdown_cue::CountdownCue,
  reconnect: reconnect::Indicator,
  commands: Vec<String>,
  down: Option<(f64, f64)>,
  hand_selection: hand_selection::Selection,
  scroll_grab: Option<f64>,
  content_drag: Option<kit::scroll::Drag>,
  auto: Option<(String, f64)>,
  replay_wheel: Option<(bool, f64)>,
  sent: bool,
  deadline: f64,
  motion: Option<Motion>,
  draw_sound: Option<f64>,
  meld_sound: bool,
  win_sound: Option<f64>,
  deal: Option<f64>,
  deal_cues: std::collections::VecDeque<f64>,
  draw: Option<f64>,
  drag: Option<(i32, f32, f32)>,
  hand_hit_poses: Vec<(i32, math::Mat4)>,
  cuts: Vec<Cut>,
  replay: Option<replay::Replay>,
  now: f64,
  paused: bool,
  menu_animating: bool,
  ripples: Vec<(f64, f64, f64)>,
  snow: snow::Snow,
  snow_settings: seasonal_settings::Settings,
  sakura_settings: seasonal_settings::Settings,
  active_effect: Option<seasonal_settings::Kind>,
  probe_frames: bool,
}
fn blocked(s: &V) -> bool {
  s["connection"]["connected"] == false || s["connection"]["resynchronizing"].yes()
}
fn active(s: &V) -> bool {
  let g = &s["currentGame"];
  s["currentMatchId"].is_string()
    && g["greeting"].is_null()
    && g["roundConfirmationScreen"].is_null()
    && g["sessionResult"].is_null()
    && !s["forced"].yes()
    && !blocked(s)
}
fn side(key: &str) -> usize {
  match key {
    "shimocha" => 1,
    "toimen" => 2,
    "kamicha" => 3,
    _ => 0,
  }
}

#[wasm_bindgen]
impl Client {
  #[wasm_bindgen(constructor)]
  pub fn new(
    canvas: HtmlCanvasElement,
    config: &str,
    translate: Function,
  ) -> Result<Client, JsValue> {
    std::panic::set_hook(Box::new(|err| {
      web_sys::console::error_1(&err.to_string().into())
    }));
    let renderer = Renderer::new(&canvas)?;
    let data = serde_json::from_str(config).map_err(|e| JsValue::from_str(&e.to_string()))?;
    Ok(Self {
      canvas,
      ui: Ui::new(data, translate),
      renderer,
      renderer_generation: 1,
      audio: Audio::new(),
      state: V::Null,
      pending: Default::default(),
      score_until: 0.,
      world_pending: None,
      last_hand: None,
      dirty: true,
      painted: false,
      ui_revision: 0,
      portrait: false,
      pinned_declarations: false,
      reduced: false,
      preparing: true,
      loading_since: 0.,
      loading_total: 0,
      loading_art: None,
      manual_loading: false,
      loading_progress: None,
      clock: model::Clock::default(),
      action_cue: Default::default(),
      countdown_cue: Default::default(),
      reconnect: Default::default(),
      commands: vec![],
      down: None,
      hand_selection: Default::default(),
      scroll_grab: None,
      content_drag: None,
      auto: None,
      replay_wheel: None,
      sent: false,
      deadline: 0.,
      motion: None,
      draw_sound: None,
      meld_sound: false,
      win_sound: None,
      deal: None,
      deal_cues: Default::default(),
      draw: None,
      drag: None,
      hand_hit_poses: vec![],
      cuts: vec![],
      replay: None,
      now: 0.,
      paused: false,
      menu_animating: false,
      ripples: vec![],
      snow: Default::default(),
      snow_settings: seasonal_settings::Settings::new(seasonal_settings::Kind::Snow),
      sakura_settings: seasonal_settings::Settings::new(seasonal_settings::Kind::Sakura),
      active_effect: None,
      probe_frames: false,
    })
  }
  pub fn resize(&mut self, w: u32, h: u32, portrait: bool, reduced: bool) {
    if w == 0 || h == 0 {
      return;
    }
    let width = w.min(3840);
    let height = h.min(2304);
    let dimensions_changed = self.canvas.width() != width || self.canvas.height() != height;
    let layout_changed = dimensions_changed || self.portrait != portrait;
    if !layout_changed && self.reduced == reduced {
      return;
    }
    if dimensions_changed {
      self.canvas.set_width(width);
      self.canvas.set_height(height);
      self.ui.resize(width);
      self
        .renderer
        .cut_blur
        .resize_if_prepared(width as i32, height as i32);
    }
    self.portrait = portrait;
    self.reduced = reduced;
    self.renderer.greeting.set_reduced(reduced);
    self.ui.v.focus_reveal |= layout_changed;
    self.dirty = true;
  }
  pub fn restore(&mut self) -> Result<(), JsValue> {
    self.last_hand = None;
    self.meld_sound = false;
    self.ui.a.release_backgrounds();
    self.renderer = Renderer::new(&self.canvas)?;
    self.renderer_generation += 1;
    self.preparing = true;
    self.loading_since = self.now;
    self.loading_art = None;
    self
      .renderer
      .world
      .scene
      .update(&self.state, self.now, true, true);
    self.ui.a.atlas_key.clear();
    self.dirty = true;
    Ok(())
  }
  pub fn unlock(&mut self) {
    self.audio.unlock();
    self.audio.prepare(&self.state, &self.ui.a.data["urls"]);
  }
  pub fn visibility(&mut self, hidden: bool) {
    self.snow.pause();
    self.snow_settings.invalidate();
    self.sakura_settings.invalidate();
    self.audio.visibility(hidden);
    if hidden {
      self.ui.v.hint.suspend();
      self.reset_animation();
    }
    self.audio.tick(&self.state, self.now);
    self.dirty = true;
  }
  pub fn resume_presentation(&mut self, now: f64) {
    if self.state["currentMatchId"].is_string() && !self.pinned_declarations {
      self.now = now;
      self.reset_animation();
    }
  }
  pub fn update(&mut self, raw: &str, now: f64) -> Result<(), JsValue> {
    let s: V = serde_json::from_str(raw).map_err(|e| JsValue::from_str(&e.to_string()))?;
    if let Some(preferences) = s["preferences"].as_object() {
      let was_sloppy = crate::tile::sloppy(&self.state);
      for (key, value) in preferences {
        self.state[key] = value.clone();
        self.renderer.world.scene.state[key] = value.clone();
        for packet in &mut self.pending {
          packet[key] = value.clone();
        }
      }
      if let Some(replay) = &mut self.replay {
        replay.preferences(&s["preferences"]);
      }
      if was_sloppy != crate::tile::sloppy(&self.state) && self.state["currentMatchId"].is_string()
      {
        self
          .renderer
          .world
          .scene
          .update(&self.state, now, false, self.reduced);
      }
      self.ui.a.prepare(&self.state);
      self.dirty = true;
      return Ok(());
    }
    if s["playback"].is_object() {
      self.replay = Some(replay::Replay::new(s));
    } else if s["watchTable"].is_object() {
      if let Some(replay) = self.replay.as_mut() {
        replay.watch(s["watchTable"].clone());
      }
    } else {
      self.replay = None;
      self.enqueue(s, now);
      return Ok(());
    }
    if let Some(replay) = &self.replay {
      self.enqueue(replay.snapshot(), now);
    }
    Ok(())
  }
}
impl Client {
  fn waiting_for_draw(&self, s: &V, now: f64) -> bool {
    s["currentRound"]["drawnTile"].is_object()
      && s["currentRound"]["drawnTile"] != self.state["currentRound"]["drawnTile"]
      && now < self.renderer.world.scene.landed + 400.
  }
  fn enqueue(&mut self, s: V, now: f64) {
    // Local control state is independent of queued table playback. Carry the
    // newest options through older packets so a click never flashes back.
    if s["currentMatchId"] == self.state["currentMatchId"]
      && s["automation"] != self.state["automation"]
    {
      for packet in [&mut self.state, &mut self.renderer.world.scene.state]
        .into_iter()
        .chain(self.pending.iter_mut())
        .chain(self.world_pending.iter_mut())
      {
        packet["automation"] = s["automation"].clone();
      }
      self.dirty = true;
      if !self.preparing && !self.portrait {
        self.paint(self.state["currentMatchId"].is_string());
      }
    }
    let restoring = self.preparing
      || self.pinned_declarations
      || self.audio.hidden
      || blocked(&s)
      || s["currentMatchId"] != self.state["currentMatchId"]
      || s["connection"]["presentationEpoch"] != self.state["connection"]["presentationEpoch"]
      || s["replay"]["epoch"] != self.state["replay"]["epoch"];
    // Reactions are live social events, independent of physical table playback.
    // Older queued packets must retain the latest reactions instead of replaying them.
    if !restoring && s["currentMatchId"].is_string() && s["stickers"] != self.state["stickers"] {
      if s["replay"].is_null() {
        let own = |state: &V| {
          state["stickers"]
            .list()
            .iter()
            .find(|sticker| sticker["player"] == state["playerId"])
            .cloned()
        };
        if own(&s).is_some() && own(&s) != own(&self.state) {
          self.ui.v.sticker_ready_at = now + sticker_art::DURATION_MS;
          self.dirty = true;
        }
      }
      self.ui.v.stickers = s["stickers"].list().to_vec();
      for packet in [&mut self.state, &mut self.renderer.world.scene.state]
        .into_iter()
        .chain(self.pending.iter_mut())
        .chain(self.world_pending.iter_mut())
      {
        packet["stickers"] = s["stickers"].clone();
      }
    }
    let seat = model::local(&self.state["currentRound"]);
    let meld_discard = !restoring
      && self.sent
      && self.renderer.world.scene.placing_local_meld(now)
      && model::same_hand_round(&s, &self.state)
      && s["currentRound"]["discards"][seat]
        .list()
        .iter()
        .any(|tile| {
          !self.state["currentRound"]["discards"][seat]
            .list()
            .contains(tile)
        });
    if restoring || meld_discard {
      // The accepted local discard supersedes intermediate decision packets.
      // Its flight can overlap the unchanged meld placement tracks.
      self.pending.clear();
      self.apply_state(s, now, restoring);
    } else if self.last_hand.is_some()
      || self.renderer.world.scene.busy(now)
      || self.paused
      || self.waiting_for_draw(&s, now)
      || !self.cuts.is_empty()
      || self.ui.v.reveal_until > now
      || !self.pending.is_empty()
    {
      if self.pending.back() != Some(&s) {
        self.pending.push_back(s);
      }
    } else {
      self.apply_state(s, now, false);
    }
  }
  fn apply_state(&mut self, mut s: V, now: f64, restoring: bool) {
    if s["screen"] == "welcome" && !s["welcome"]["checking"].yes() {
      self
        .ui
        .v
        .welcome
        .sync(s["welcome"]["page"].n(), s["welcome"]["text"].s());
    } else {
      self.ui.v.welcome.sync(-1, "");
    }
    self.reconnect.update(blocked(&s), now);
    s["differences"] = self.state["differences"].clone();
    let old = &self.state;
    if s["viewed"] != old["viewed"] || s["screen"] != old["screen"] {
      self.ui.v.read_scroll = 0;
    }
    if s["message"]["id"] != old["message"]["id"] {
      self.ui.v.message_scroll = 0;
    }
    let new_match = s["currentMatchId"] != old["currentMatchId"];
    let navigation = new_match
      || s["screen"] != old["screen"]
      || s["shopKind"] != old["shopKind"]
      || s["lobby"] != old["lobby"];
    let restore = restoring
      || self.preparing
      || self.audio.hidden
      || new_match
      || s["replay"]["epoch"] != old["replay"]["epoch"]
      || s["connection"]["presentationEpoch"] != old["connection"]["presentationEpoch"]
      || blocked(&s);
    if s["replay"].is_object() && !s["replay"]["watching"].yes() {
      self.ui.v.hover = -1;
      self.hand_selection.clear();
      self.drag = None;
      for focus in [&mut self.ui.v.focus, &mut self.ui.v.keyboard_focus] {
        if focus.starts_with("tile:") {
          focus.clear();
        }
      }
      if self.ui.v.pressed.starts_with("tile:") {
        self.ui.v.pressed.clear();
        self.down = None;
      }
    }
    let mobile_tile_pressed = old["mobile"].yes() && self.ui.v.pressed.starts_with("tile:");
    if (self.hand_selection.tile.is_some() || mobile_tile_pressed)
      && (restore
        || navigation
        || !s["mobile"].yes()
        || !active(&s)
        || !model::same_hand_round(&s, old)
        || self.hand_selection.tile.is_some_and(|id| {
          !s["currentRound"]["hand"]
            .list()
            .iter()
            .any(|tile| tile.n() == id)
        }))
    {
      self.hand_selection.clear();
      self.down = None;
      self.drag = None;
      self.ui.v.pressed.clear();
      self.ui.v.hover = -1;
      self.ui.v.focus.clear();
    }
    if restore {
      self.last_hand = None;
    } else if !self.audio.hidden && last_hand::starts(&s, old, false) {
      self.last_hand = Some(now);
    }
    if navigation {
      self.renderer.shop_preview.clear(&mut self.ui.a);
      if old["screen"] == "profile" {
        self.ui.v.profile_scroll[profile::tab_index(&self.ui.v.selected)] = self.ui.v.scroll;
      }
      self.ui.v.scroll = 0;
      self.ui.v.page = 0;
      self.ui.v.selected.clear();
      if s["screen"] == "profile" {
        self.ui.v.selected = s["profileTab"].s().into();
        self.ui.v.scroll = self.ui.v.profile_scroll[profile::tab_index(&self.ui.v.selected)];
      }
      self.ui.v.preview.clear();
      self.ui.v.editing = false;
      self.ui.v.text = s["draft"].s().to_string();
      self.ui.v.editor_history = Default::default();
      self.ui.v.editor_scroll = 0.;
      self.ui.v.caret = self.ui.v.text.chars().count();
      self.ui.v.anchor = self.ui.v.caret;
      self.ui.v.focus.clear();
      self.ui.v.modal.clear();
      self.ui.v.hover = -1;
      self.down = None;
      self.content_drag = None;
    }
    if s["currentGame"]["sessionResult"].is_object()
      && old["currentGame"]["sessionResult"].is_null()
    {
      self.ui.v.session_since = now;
    }
    if new_match || old.is_null() {
      self.ui.a.release_stage();
      if old.is_null() || !self.preparing {
        self.loading_since = now;
        self.loading_art = None;
      }
      self.preparing = true;
      self.loading_total = self.loading_total.max(self.ui.a.pending());
      self.ui.clear_input();
    }
    model::preserve_hand_order(&mut s, old);
    let g = &s["currentGame"];
    let prev = &old["currentGame"];
    let r = &s["currentRound"];
    let last = &old["currentRound"];
    if g["roundConfirmationScreen"].is_null()
      && (prev["roundConfirmationScreen"].is_object()
        || r["tableState"]["currentRound"] != last["tableState"]["currentRound"]
        || r["tableState"]["honbaCount"] != last["tableState"]["honbaCount"])
    {
      self.audio.quiet_until = 0.;
      self.audio.stop_effects();
    }
    if new_match || g["greeting"].is_null() != prev["greeting"].is_null() {
      self.ui.v.ready = false;
      self.deadline = 0.;
    }
    if g["greeting"]["readyPlayers"]
      .list()
      .contains(&s["playerId"])
    {
      self.ui.v.ready = true;
    }
    let result_changed = g["roundConfirmationScreen"]["status"]
      != prev["roundConfirmationScreen"]["status"]
      || g["roundConfirmationScreen"]["revealedHands"]
        != prev["roundConfirmationScreen"]["revealedHands"]
      || g["roundConfirmationScreen"]["settlement"]
        != prev["roundConfirmationScreen"]["settlement"]
      || restore;
    if result_changed {
      self.ui.v.page = 0;
      self.ui.v.scroll = 0;
      self.ui.v.results = results::Results::default();
      self.ui.v.result_focus = None;
    } else if s["replay"]["page"] != old["replay"]["page"] {
      self.ui.v.results = results::Results::default();
      self.ui.v.result_focus = None;
    }
    if restore
      || s["clock"]["requestId"] != old["clock"]["requestId"]
      || r["canDiscard"] != last["canDiscard"]
      || r["hand"] != last["hand"]
      || r["actions"] != last["actions"]
      || r["discards"] != last["discards"]
    {
      self.sent = false;
      self.auto = None;
    }
    if restore {
      self.renderer.world.clear_win_effects();
      self.deal = None;
      self.deal_cues.clear();
      self.draw = None;
      self.drag = None;
      self.motion = None;
      self.cuts.clear();
      self.ui.v.stickers.clear();
      self.ui.v.sticker_epoch += 1;
      self.draw_sound = None;
      self.meld_sound = false;
      self.win_sound = None;
      self.audio.stop_effects();
      self.audio.quiet_until = 0.;
    } else if !self.audio.hidden && s["currentMatchId"].is_string() {
      if !self.reduced
        && s["replay"].is_null()
        && g["greeting"].is_null()
        && r["hand"].list().len() >= 13
        && (prev["greeting"].is_object()
          || last["hand"].list().is_empty()
          || (prev["roundConfirmationScreen"].is_object()
            && g["roundConfirmationScreen"].is_null()))
      {
        self.deal = Some(now);
        self.draw = None;
      }
      if s["stickers"] != old["stickers"] {
        self.ui.v.stickers = s["stickers"].list().to_vec();
      }
      // Reconnect and bot snapshots carry complete rivers without lastDiscard.
      // Detect the physical addition, so both ingress forms use one landing cue.
      let discarded = r["discards"]
        .list()
        .iter()
        .enumerate()
        .find_map(|(seat, river)| {
          river
            .list()
            .iter()
            .find(|tile| !last["discards"][seat].list().contains(tile))
            .map(Data::n)
        });
      if let Some(tile) = discarded {
        self.motion = Some(Motion {
          since: now,
          sound: if model::dora(tile, r) { "dora" } else { "tile" },
        });
      } else if r["drawnTile"].is_object() && r["drawnTile"] != last["drawnTile"] {
        if !self.reduced && self.deal.is_none() {
          self.draw = Some(now);
        }
        self.draw_sound = Some(now.max(self.renderer.world.scene.landed + 400.));
      }
      if r["melds"].list().iter().enumerate().any(|(seat, melds)| {
        melds
          .list()
          .iter()
          .any(|meld| !last["melds"][seat].list().contains(meld))
      }) {
        self.meld_sound = true;
      }
      if g["actingPlayerAction"] != prev["actingPlayerAction"]
        || g["actingPlayer"] != prev["actingPlayer"]
      {
        for (i, item) in g["actingPlayerAction"].list().iter().take(4).enumerate() {
          let action = item.s();
          let pos = side(g["actingPlayer"][i].s());
          let id = s["players"][(model::local(r) + pos) % 4]["character"].s();
          if !action.is_empty() {
            let voice = if s["zen"].yes() {
              "male1"
            } else {
              id.trim_end_matches("_bond")
            };
            self.audio.declaration(
              &format!("characters/{voice}/{action}"),
              action == "riichi" && !last["riichi"].list().iter().any(Data::yes),
              matches!(action, "ron" | "tsumo"),
            );
            if action == "ron" && !s["zen"].yes() {
              if let Some(tile) = r["lastDiscard"].as_i64() {
                let actor = &s["players"][(model::local(r) + pos) % 4];
                self.renderer.world.queue_ron(
                  actor["id"].as_i64().unwrap(),
                  if actor["bot"].yes() {
                    "gravity"
                  } else {
                    "aurora"
                  },
                  tile as i32,
                  now + if self.reduced { 0. } else { 1400. },
                );
              }
            }
            if !self.reduced {
              self.cuts.retain(|c| c.side != pos);
              self.cuts.push(Cut {
                start: now,
                art: id.to_string(),
                action: action.to_string(),
                side: pos,
              });
            }
          }
        }
      }
      if g["roundConfirmationScreen"].is_object()
        && prev["roundConfirmationScreen"].is_null()
        && matches!(
          g["roundConfirmationScreen"]["status"]["type"].s(),
          "ron" | "tsumo"
        )
      {
        self.win_sound = Some(now + 200.);
      }
    }
    if result_changed {
      let result = &g["roundConfirmationScreen"];
      self.ui.v.reveal_until = if !restore
        && !self.audio.hidden
        && !result["confirmed"].yes()
        && (matches!(result["status"]["type"].s(), "draw" | "abortiveDraw")
          || result["revealedHands"]
            .as_object()
            .is_some_and(|hands| !hands.is_empty()))
      {
        self
          .cuts
          .iter()
          .map(|cut| cut.start + 1200.)
          .fold(now, f64::max)
          + 3000.
          + if !self.reduced
            && result["revealedHands"]
              .as_object()
              .is_some_and(|hands| !hands.is_empty())
          {
            550.
          } else {
            0.
          }
      } else {
        0.
      };
    }
    if s["stickerAccess"] != old["stickerAccess"] {
      let access = &s["stickerAccess"];
      self.ui.available = self.ui.a.data["stickerCatalog"]
        .list()
        .iter()
        .filter(|item| {
          item["characterId"] == access["characterId"]
            && (item["outfit"] == "main" || access["bondUnlocked"].yes())
        })
        .cloned()
        .collect();
    }
    self.ui.a.prepare(&s);
    if self.preparing {
      self.loading_total = self.loading_total.max(self.ui.a.pending());
    }
    self.audio.prepare(&s, &self.ui.a.data["urls"]);
    if !restore && !self.audio.hidden && !self.cuts.is_empty() {
      self.world_pending = Some(s.clone());
      self.draw_sound = None;
      self.win_sound = None;
    } else {
      self.world_pending = None;
      let version = self.renderer.world.scene.version;
      let scene_time = self
        .last_hand
        .map_or(now, |at| now.max(at + last_hand::DURATION));
      self
        .renderer
        .world
        .scene
        .update(&s, scene_time, restore || self.audio.hidden, self.reduced);
      if self.renderer.world.scene.version != version {
        let mut batches: Vec<_> = self
          .renderer
          .world
          .scene
          .tracks
          .iter()
          .filter(|t| matches!(t.movement, scene::Move::Deal))
          .map(|t| t.at)
          .collect();
        batches.sort_by(f64::total_cmp);
        batches.dedup();
        if !batches.is_empty() {
          self.deal = Some(scene_time);
          self.draw = None;
          self.draw_sound = None;
          self.deal_cues = batches.into();
          // State may be presented in this same frame; start the first batch
          // sound before its tiles are submitted, just like subsequent batches.
          self.play_deal_cues(now);
        }
      }
    }

    if result_changed && self.ui.v.reveal_until > 0. && self.world_pending.is_none() {
      self.ui.v.reveal_until = self
        .ui
        .v
        .reveal_until
        .max(self.renderer.world.scene.end + 3000.);
    }
    self.renderer.greeting.set_state(&s, now, self.reduced);
    let automation_changed = s["automation"] != self.state["automation"];
    self.state = s;
    self.dirty = true;
    if automation_changed && !self.preparing && !self.portrait {
      // Checkbox state and its prepared pixels change in the input transaction,
      // even when the browser has suspended animation frames.
      self.paint(self.state["currentMatchId"].is_string());
    } else if self.state["currentMatchId"].is_null() && !self.preparing && !self.portrait {
      // Commit menu controls with their state, including disabled purchase
      // actions. A second input must not use the preceding transaction's hit
      // targets while the next animation frame is still waiting.
      self.paint(false);
    }
  }
}
#[wasm_bindgen]
impl Client {
  pub fn language(&mut self, language: &str) {
    if self.state.is_object() {
      self.state["language"] = language.into();
    }
    if let Some(replay) = &mut self.replay {
      replay.language(language);
    }
    self.dirty = true;
  }
  pub fn assets_ready(&self) -> bool {
    self.painted && !self.preparing && self.ui.a.ready() && self.ui.content_ready
  }
  pub fn audio_ready(&self) -> bool {
    self.audio.ready()
  }
  pub fn loaded_urls(&self) -> Vec<String> {
    self.ui.a.loaded_urls()
  }
  pub fn startup_resources(&self) -> Vec<String> {
    let mut urls = self.ui.a.startup_resources();
    urls.extend(self.audio.loaded_urls(&self.ui.a.data["urls"]));
    urls
  }
  pub fn painted(&self) -> bool {
    self.painted
  }
  pub fn obscured(&self) -> bool {
    self.preparing
      || self.manual_loading
      || self.portrait
      || !self.ui.v.modal.is_empty()
      || !self.painted
  }
  pub fn interactive(&self) -> bool {
    !self.ui.v.focus.is_empty()
  }
  /// Small host signals avoid building the diagnostic state JSON every frame.
  pub fn navigation_state(&self) -> String {
    if self.ui.v.modal.is_empty() {
      String::new()
    } else {
      format!("{}:{}", self.ui.v.modal, self.ui.v.preview)
    }
  }
  pub fn scene_revision(&self) -> f64 {
    self.renderer.world.scene.version as f64
  }
  pub fn interface_revision(&self) -> f64 {
    self.ui_revision as f64
  }
  pub fn status(&self) -> String {
    let r = &self.state["currentRound"];
    let local = model::local(r);
    let placing_meld = self.renderer.world.scene.placing_local_meld(self.now);
    let legal: Vec<_> = model::hand(r, true)
      .into_iter()
      .filter(|&id| model::legal(r, id))
      .collect();
    serde_json::json!({
      "canDiscard":active(&self.state) && r["canDiscard"].yes() && !self.sent && self.last_hand.is_none() &&
        self.motion.is_none() && self.deal.is_none() && self.draw.is_none() && self.cuts.is_empty() &&
        (placing_meld || (!self.renderer.world.scene.busy(self.now) && self.pending.is_empty())),
      "pending":self.pending.len(),"legal":legal,"river":r["discards"][local],"automation":self.state["automation"],
      "round":r["tableState"]["currentRound"],"cursor":self.state["replay"]["cursor"],
      "seat":local,"remaining":r["tilesRemaining"],"cut":!self.cuts.is_empty(),
      "sceneVersion":self.renderer.world.scene.version,
      "loading":self.preparing || self.manual_loading,"music":self.audio.track(), "screen":self.state["screen"], "draftLength":self.ui.v.text.chars().count(),"uiRevision":self.ui_revision,"scroll":if self.ui.v.limit==0 {0.}else{self.ui.v.scroll as f64/self.ui.v.limit as f64}
      ,"headerPhase":self.ui.v.header.phase(self.now),"modal":self.ui.v.modal,"portrait":self.ui.v.preview
    })
    .to_string()
  }
  pub fn surface_colors(&mut self) -> Result<String, JsValue> {
    self.dirty = true;
    self
      .renderer
      .surface_colors(&mut self.ui.a)
      .map(|v| v.to_string())
  }
  pub fn preview_declarations(&mut self, packet: &str) {
    let Ok(data) = serde_json::from_str::<V>(packet) else {
      return;
    };
    self.pinned_declarations = true;
    if data["audio"].is_object() {
      let audio = &data["audio"];
      self.audio.preview_levels(
        audio["music"].yes(),
        audio["musicVolume"].as_f64().unwrap_or(1.),
        audio["voicesVolume"].as_f64().unwrap_or(1.),
      );
    }
    self.ui.a.data["declarations"] = data["settings"].clone();
    self.cuts = data["actors"]
      .list()
      .iter()
      .enumerate()
      .filter(|(_, actor)| actor["visible"].yes())
      .map(|(side, actor)| Cut {
        start: self.now - 400.,
        side,
        art: actor["character"].s().into(),
        action: actor["action"].s().into(),
      })
      .collect();
    self.ui.v.hidden_seats = self.cuts.iter().fold(0, |mask, c| mask | (1 << c.side));
    self.dirty = true;
  }
  pub fn preview_declaration_sound(&mut self, character: &str, action: &str) {
    if self.pinned_declarations
      && matches!(action, "chi" | "pon" | "kan" | "riichi" | "ron" | "tsumo")
    {
      self.audio.preview_voice(&format!(
        "characters/{}/{action}",
        character.trim_end_matches("_bond")
      ));
    }
  }
  pub fn cut_in_blur_state(&self) -> String {
    self.renderer.cut_blur.inspect().to_string()
  }
  pub fn set_cut_in_blur(&mut self, enabled: bool) {
    self.renderer.cut_blur.enabled = enabled;
  }
  pub fn declaration_canvas(&self, side: usize) -> JsValue {
    self.renderer.declaration_canvas(side)
  }
  pub fn declaration_info(&self) -> String {
    self.renderer.declaration_info().to_string()
  }
  pub fn scene_state(&self) -> String {
    self.state.to_string()
  }
  pub fn replay_state(&self) -> String {
    self
      .replay
      .as_ref()
      .map_or(V::Null, replay::Replay::inspect)
      .to_string()
  }
  pub fn replay_seek(&mut self, round: usize, cursor: usize) {
    if let Some(replay) = self.replay.as_mut() {
      replay.seek_to(round, cursor);
      let next = replay.snapshot();
      self.pending.clear();
      self.apply_state(next, self.now, false);
    }
  }
  pub fn scene_inspect(&self) -> String {
    let mut scene = self.renderer.world.inspect(self.now, self.ui.v.hover);
    scene["generation"] = self.renderer_generation.into();
    scene["helpPopups"] = self.renderer.help_state();
    scene["helpPopups"]["enabled"] = self.ui.v.hint.enabled().into();
    let [left, top, zoom] = replay_wall::viewport(&self.state);
    scene["panels"] = serde_json::json!(self.ui.panel_draws.borrow().clone());
    scene["seasonalParticles"] = self.snow.inspect();
    scene["seasonalParticles"]["kind"] = self
      .active_effect
      .map_or(V::Null, |kind| kind.command().into());
    scene["seasonalParticles"]["options"] = serde_json::json!({
      "snow":{"available":self.snow_settings.available,"enabled":self.snow_settings.enabled},
      "sakura":{"available":self.sakura_settings.available,"enabled":self.sakura_settings.enabled}
    });
    scene["seasonalParticles"]["draws"] = self
      .renderer
      .snow
      .as_ref()
      .map_or(0, |painter| painter.draws)
      .into();
    scene["seasonalParticles"]["points"] = self
      .renderer
      .snow
      .as_ref()
      .map_or(0, |painter| painter.points)
      .into();
    scene["viewport"] = serde_json::json!([left, top, zoom]);
    if let Some(tiles) = scene["tiles"].as_array_mut() {
      for tile in tiles {
        if let Ok([x, y, w, h]) = serde_json::from_value::<[f64; 4]>(tile["bounds"].clone()) {
          tile["bounds"] = serde_json::json!([left + x * zoom, top + y * zoom, w * zoom, h * zoom]);
        }
      }
    }
    scene["greeting"] = self.renderer.greeting.inspect(self.now);
    scene["greeting"]["statusUnderneath"] = self
      .ui
      .controls
      .borrow()
      .iter()
      .any(|c| c["name"] == "hud-connection")
      .into();
    scene["tileArtwork"] = self.ui.a.value_style.clone().into();
    scene["tileLabels"] = self.ui.a.tile_labels.into();
    scene["tileAtlasKey"] = self.ui.a.value_key.clone().into();
    scene["tileModel"] = self.renderer.world.tile_style.clone().into();
    scene["sloppyDiscard"] = crate::tile::sloppy(&self.state).into();
    scene["tileAtlas"] = self
      .ui
      .a
      .value_image()
      .map(|image| image.src())
      .unwrap_or_default()
      .into();
    scene["announcements"] = self.renderer.announcements(&self.cuts, self.now);
    scene["declarationTitles"] = self.renderer.title_draws();
    scene["paintCounts"] = self.renderer.paint_counts();
    scene["roundResultsElapsedMs"] = self.ui.v.results.page_elapsed(self.now).into();
    scene["playerArtworkVersions"] = serde_json::json!(self
      .ui
      .player_art
      .groups
      .each_ref()
      .map(|group| group.as_ref().map_or(0, |group| group.version)));
    scene["paintCounts"]["skadi_hud"] = self.ui_revision.into();
    scene["characters"] = self.renderer.characters();
    let can_discard = serde_json::from_str::<V>(&self.status()).unwrap()["canDiscard"].yes();
    if let Some(tiles) = scene["tiles"].as_array_mut() {
      for tile in tiles {
        tile["interactive"] = (can_discard
          && tile["zone"] == "hand"
          && tile["side"] == 0
          && model::legal(&self.state["currentRound"], tile["id"].n())
          && self
            .ui
            .hits
            .iter()
            .any(|h| h.name == format!("tile:{}", tile["id"])))
        .into();
      }
    }
    let active = self
      .renderer
      .world
      .scene
      .tracks
      .iter()
      .filter(|track| track.active(self.now))
      .count();
    scene["activity"] = serde_json::json!({"queued":self.pending.len(),"active":active,"animations":active,"errors":[],"disposed":false,"presentation":{"busy":!self.pending.is_empty()||self.renderer.world.effects_busy(self.now)||self.renderer.world.scene.busy(self.now)||!self.cuts.is_empty()||self.ui.v.reveal_until>self.now,"pending":self.pending.len(),"turn":self.renderer.world.scene.state["currentRound"]["tableState"]["currentTurn"],"history":self.renderer.world.scene.history}});
    scene.to_string()
  }
  pub fn inspect(&self) -> String {
    serde_json::to_string(&self.ui.hits).unwrap()
  }
  pub fn controls(&self) -> String {
    let mut controls = self.ui.controls.borrow().clone();
    if !self.portrait
      && self.state["screen"] == "welcome"
      && !self.state["welcome"]["checking"].yes()
    {
      let alpha = self.ui.v.welcome.opacity(self.now, self.reduced) as f64;
      for control in &mut controls {
        control["alpha"] = (control["alpha"].as_f64().unwrap_or(1.) * alpha).into();
      }
    }
    if self.state["currentMatchId"].is_string() {
      for hidden in self.ui.hidden_controls.borrow().iter() {
        if !controls.iter().any(|c| c["name"] == hidden["name"]) {
          controls.push(hidden.clone());
        }
      }
    }
    controls.push(self.renderer.interface.inspect(self.now));
    if self.preparing || self.manual_loading {
      controls.extend(self.renderer.loading.inspect());
    }
    if self.state["currentMatchId"].is_null() && !self.preparing && !self.portrait {
      controls.extend(self.renderer.menu.inspect(self.now));
      controls.extend(self.renderer.reward.inspect(self.now));
      controls.extend(
        self
          .renderer
          .shop_preview
          .inspect(self.now, &self.ui.tr("Loading…")),
      );
    }
    for (name, label, role, rect, _visible) in [
      (
        "game-settings-screen",
        "Settings",
        "dialog",
        [140., 40., 1000., 640.],
        self.ui.v.modal == "settings",
      ),
      (
        "portrait-viewer",
        "View outfit",
        "dialog",
        [0., 0., 1280., 768.],
        self.ui.v.modal == "portrait",
      ),
    ] {
      if !controls.iter().any(|c| c["name"] == name) {
        controls.push(serde_json::json!({"name":name,"label":label,"role":role,"text":"","rect":rect,"enabled":false,"alpha":0}));
      }
    }
    for c in &mut controls {
      if self.state["currentGame"]["roundConfirmationScreen"].is_object()
        && self.ui.v.reveal_until == 0.
      {
        c["alpha"] =
          (c["alpha"].as_f64().unwrap_or(1.) * self.renderer.overlay_alpha as f64).into();
      }
      c["focused"] = (!c["name"].s().is_empty() && c["name"] == self.ui.v.keyboard_focus).into();
      if c["name"] == "compose"
        || (c["name"] == "history" && self.ui.v.read_only && self.ui.v.keyboard_focus == "history")
      {
        c["value"] = self.ui.v.text.clone().into();
        c["selection"] = serde_json::json!([
          self
            .ui
            .v
            .text
            .chars()
            .take(self.ui.v.anchor.min(self.ui.v.caret))
            .map(char::len_utf16)
            .sum::<usize>(),
          self
            .ui
            .v
            .text
            .chars()
            .take(self.ui.v.anchor.max(self.ui.v.caret))
            .map(char::len_utf16)
            .sum::<usize>()
        ]);
      }
    }
    serde_json::to_string(&controls).unwrap()
  }
  pub fn preview_activate(&mut self, command: &str) {
    self.activate(command);
  }
  pub fn probe_frames(&mut self, enabled: bool) {
    self.probe_frames = enabled;
  }
  pub fn ripple_state(&self, time: f64) -> String {
    serde_json::json!({"ready":true,"duration":400,"draws":self.renderer.ripple_draws(),
      "points":self.ripples.iter().filter(|point|time-point.2<400.).map(|point|serde_json::json!({"x":point.0,"y":point.1,"age":(time-point.2)/400.})).collect::<Vec<_>>()}).to_string()
  }
  pub fn loading_display(&mut self, time: f64) {
    if self.manual_loading {
      return;
    }
    self.manual_loading = true;
    self.loading_since = time;
    self.loading_art = None;
    self.dirty = true;
  }
  pub fn loading_hide(&mut self) {
    self.manual_loading = false;
    self.renderer.finish_loading(&mut self.ui.a);
    self.loading_art = None;
    self.dirty = true;
  }
  pub fn loading_progress(&mut self, completed: f64, total: f64) {
    self.loading_progress = Some(if total > 0. { completed / total } else { 0. });
    self.dirty = true;
  }
  pub fn loading_override_clear(&mut self) {
    self.loading_progress = None;
    self.loading_hide();
  }
  pub fn loading_resources(&self) -> js_sys::Array {
    self.renderer.loading.resources()
  }
  pub fn result_face_image(&self, id: i32) -> JsValue {
    self.ui.a.prepared_face(id, self.ui.v.red)
  }
  pub fn result_face_rect(&self, id: i32, tinted: bool) -> js_sys::Array {
    crate::tile::value_frame(id, tinted && self.ui.v.red)
      .into_iter()
      .map(JsValue::from_f64)
      .collect()
  }
  pub fn set_preparation(&mut self, preparer: js_sys::Function) {
    self.ui.a.preparer = Some(preparer);
  }
  pub fn loaded_image(&self, name: &str) -> JsValue {
    self.ui.a.loaded_image(name)
  }
  pub fn interface_canvas(&self) -> HtmlCanvasElement {
    self.ui.c.canvas().unwrap()
  }
  pub fn pause_presentation(&mut self, paused: bool) {
    self.paused = paused;
  }
  pub fn scroll_to(&mut self, value: f64) {
    self.ui.v.focus_reveal = false;
    self.ui.v.scroll = (value.clamp(0., 1.) * self.ui.v.limit as f64).round() as usize;
    self.dirty = true;
  }
  pub fn frame(&mut self, time: f64, now: f64) -> String {
    let mut drew_frame = false;
    self.now = time;
    self.dirty |= self.snow_settings.refresh(now);
    self.dirty |= self.sakura_settings.refresh(now);
    self.configure_snow();
    self.begin_scene_frame(time);
    self.renderer.overlay_alpha = 1.;
    if self.pinned_declarations {
      for cut in &mut self.cuts {
        cut.start = time - 400.;
      }
    }
    // Rerasterize small progress arcs at 20 Hz only while their operation is pending.
    self.dirty |= (!self.state["claimingAchievement"].s().is_empty()
      || !self.ui.v.busy_action.is_empty()
      || (self.state["screen"] == "welcome"
        && (self.state["welcome"]["saving"].yes()
          || (self.state["welcome"]["checking"].yes() && !self.state["welcome"]["failed"].yes())))
      || (self.state["onlinePlayersOpen"].yes()
        && (self.state["lobbyMutePending"].n() > 0
          || (self.state["onlinePlayersLoading"].yes()
            && self.state["onlinePlayers"].list().is_empty()))))
      && !self.reduced
      && (time / 50.).floor() != (self.ui.v.now / 50.).floor();
    self.ui.v.now = time;
    self.dirty |= self.ui.v.hint.tick(time);
    if let Some(fit) = self.ui.v.portrait_fit {
      if self.ui.v.modal == "portrait" {
        let (zoom, pan, finished) = fit.sample(time, self.reduced);
        self.ui.v.zoom = zoom;
        self.ui.v.pan = pan;
        self.dirty = true;
        if finished {
          self.ui.v.portrait_fit = None;
        }
      } else {
        self.ui.v.portrait_fit = None;
      }
    }
    let reconnecting = self.reconnect.visible(time);
    self.dirty |= self.ui.v.reconnecting != reconnecting;
    self.ui.v.reconnecting = reconnecting;
    self.dirty |= self.ui.replay_wall.active();
    self.ui.v.reduced = self.reduced;
    let draw_visible = self.ui.v.reveal_until > 0.
      && time >= self.ui.v.reveal_until - 3000.
      && matches!(
        self.state["currentGame"]["roundConfirmationScreen"]["status"]["type"].s(),
        "draw" | "abortiveDraw"
      );
    self.dirty |= draw_visible != self.ui.v.draw_was_visible;
    self.ui.v.draw_was_visible = draw_visible;
    if self.ui.v.sticker_ready_at > 0. && time >= self.ui.v.sticker_ready_at {
      self.ui.v.sticker_ready_at = 0.;
      self.dirty = true;
    }
    let sticker_animation = self.ui.v.sticker_animating;
    if sticker_animation && (self.reduced || time >= self.ui.v.sticker_since + 200.) {
      self.ui.v.sticker_animating = false;
    }
    let sidebar_animation = self.ui.v.sidebar_animating;
    if sidebar_animation && (self.reduced || time >= self.ui.v.sidebar_since + 200.) {
      self.ui.v.sidebar_animating = false;
    }
    let had_ripples = !self.ripples.is_empty();
    self.ripples.retain(|point| time - point.2 < 400.);
    let images_changed = self.ui.a.poll();
    self.dirty |= images_changed;
    if self.dirty && self.ui.v.modal == "settings" {
      self.ui.a.prepare_tile_settings(&self.state);
    }
    if images_changed
      && (self.state["currentMatchId"].is_string() || self.state["screen"] == "profile")
    {
      self.ui.a.prepare_red_faces();
    }

    self.dirty |= self.renderer.prepare_models(&self.ui.a);
    if self.dirty && self.ui.v.modal == "settings" {
      self
        .renderer
        .prepare_tile_preview(&mut self.ui.a, &self.state);
    }
    self.renderer.prepare_last_hand(&self.ui.a);
    self.renderer.greeting.prepare(
      &mut self.ui.a,
      &self.state,
      self.ui.c.canvas().unwrap().width(),
    );
    let greeting_visible = self.renderer.greeting.visible(time);
    self.dirty |= greeting_visible != self.ui.v.greeting_visible;
    self.ui.v.greeting_visible = greeting_visible;
    if self.dirty
      && self.state["currentMatchId"].is_string()
      && !self.state["profilesLoading"].yes()
      && self.ui.a.ready()
    {
      self
        .renderer
        .prepare_declarations(&mut self.ui.a, &self.state);
    }
    if self.preparing
      && !self.state.is_null()
      && self.state["currentMatchId"].is_null()
      && self.ui.a.ready()
      && self.audio.ready()
      && !self.state["externalLoading"].yes()
    {
      // Queue asynchronous menu raster jobs before releasing the initial loader.
      // A prepared portrait starts its entrance on the final preparation frame.
      self.renderer.menu.prepare(
        &mut self.ui.a,
        &self.state,
        time,
        self.ui.c.canvas().unwrap().width(),
        self.reduced,
      );
    }
    if self.preparing
      && !self.state.is_null()
      && self.ui.a.ready()
      && self.audio.ready()
      && self.renderer.world.models_ready(&self.state)
      && !self.state["profilesLoading"].yes()
      && !self.state["externalLoading"].yes()
    {
      self.preparing = false;
      self.renderer.finish_loading(&mut self.ui.a);
      self.dirty = true;
    }
    if self.state["connection"].is_object() {
      let c = &self.state["connection"];
      let (bars, text, color) = if c["connected"] == false {
        (0, self.ui.tr("Disconnected"), "#f38b91")
      } else if c["measuredAt"].is_null() || c["rttMs"].is_null() {
        (0, self.ui.tr("Measuring connection…"), "#b9bfce")
      } else if now - c["measuredAt"].as_f64().unwrap_or(now) > 10000. {
        (0, self.ui.tr("Connection unstable"), "#edc76b")
      } else {
        let rtt = c["rttMs"].as_f64().unwrap_or(0.).round() as i32;
        let bars = if rtt <= 100 {
          4
        } else if rtt <= 250 {
          3
        } else if rtt <= 500 {
          2
        } else {
          1
        };
        (
          bars,
          self.ui.format("%1 ms", &[&rtt.to_string()]),
          if bars >= 3 { "#a4dfb1" } else { "#edc76b" },
        )
      };
      let next = serde_json::json!({"bars":bars,"text":text,"color":color});
      if next != self.ui.v.connection {
        self.ui.v.connection = next;
        self.dirty = true;
      }
    }
    self.audio.tick(&self.state, time);
    if (self.preparing || self.manual_loading) && !self.state.is_null() {
      let elapsed = time - self.loading_since;
      let progress = self.loading_progress.unwrap_or_else(|| {
        // Shell pages discover dependencies as they prepare. Peak concurrent
        // requests are not a total-work count: keep progress unknown until the
        // shell settles rather than promising near-completion prematurely.
        if self.state["profilesLoading"].yes() || self.state["currentMatchId"].is_null() {
          0.
        } else {
          (self.loading_total.saturating_sub(self.ui.a.pending())) as f64
            / (self.loading_total.max(1)
              + if self.state["externalLoading"].yes() {
                2
              } else {
                0
              }) as f64
        }
      });
      if elapsed >= 1000. && self.loading_art.is_none() {
        self.loading_art = Some(progress < 0.7 && !self.state["zen"].yes());
        self.dirty = true;
      }
      if self.dirty || self.loading_art == Some(true) {
        self.renderer.start();
        drew_frame = true;
        if self.loading_art == Some(true) {
          self
            .renderer
            .loading_art(&mut self.ui.a, &self.state, time, self.reduced);
        }
        if self.dirty {
          self.ui.clear();
          self
            .ui
            .region("loading", "Loading…", "status", [0., 0., 1280., 768.]);
          if self.loading_art != Some(true) {
            self.ui.fill([0., 0., 1280., 768.], "#171021");
            self
              .ui
              .region("loading-shade", "", "presentation", [0., 0., 1280., 768.]);
          }
          self.ui.image("tile-perch.png", [24., 24., 98., 112.]);
          self.ui.tag("loading-logo");
          let margin = 20. * 1280. / self.canvas.client_width().max(1) as f64;
          let has_status = !self.state["loadingStatus"].s().is_empty();
          let progress_rect = [
            1280. - margin - 480.,
            768. - margin - if has_status { 48. } else { 16. },
            480.,
            if has_status { 48. } else { 16. },
          ];
          let percent = (progress.clamp(0., 1.) * 100.).floor() as i32;
          self.ui.region(
            "loading-progress",
            &self
              .ui
              .format("Loading resources: %1%", &[&percent.to_string()]),
            "progressbar",
            progress_rect,
          );
          let track = [progress_rect[0], 768. - margin - 16., 480., 16.];
          self.ui.panel(track, "#262030", "#d4c2ed");
          self
            .ui
            .region("loading-progress-track", "", "presentation", track);
          self.ui.panel(
            [
              track[0] + 1.,
              track[1] + 1.,
              478. * progress.clamp(0., 1.),
              14.,
            ],
            "#d4c2ed",
            "",
          );
          if has_status {
            self.ui.right(
              self.state["loadingStatus"].s(),
              [progress_rect[0], progress_rect[1], 480., 24.],
              18.,
              ui::GOLD,
            );
            self.ui.tag("status-loading-title");
            self
              .ui
              .icon("exit", "Exit replay", "replay/exit.svg", 1190., 14., 72.);
          }
          self.renderer.overlay(
            self.ui.c.canvas().as_ref(),
            "loading".into(),
            time,
            self.reduced,
          );
          self.ui_revision += 1;
          // The logo was submitted above; identify its prepared pixels rather
          // than a URL suffix, which changes in content-hashed PWA builds.
          self.painted |= self
            .ui
            .a
            .image_info("tile-perch.png")
            .is_some_and(|(_, width, height)| width > 0 && height > 0);
        } else {
          self
            .renderer
            .overlay(None, String::new(), time, self.reduced);
        }
        self.dirty = false;
      }
    } else if !self.preparing {
      let snow_enabled = self.configure_snow();
      if !self.paused {
        self.advance(time, now);
      }
      self.begin_scene_frame(time);
      let table = self.state["currentMatchId"].is_string();
      let menu_animation = if !table {
        self.renderer.reward.prepare(
          &mut self.ui.a,
          &self.state,
          time,
          self.ui.c.canvas().unwrap().width(),
          self.reduced,
        );
        self.renderer.menu.prepare(
          &mut self.ui.a,
          &self.state,
          time,
          self.ui.c.canvas().unwrap().width(),
          self.reduced,
        );
        self
          .renderer
          .prepare_shop_preview(&mut self.ui, &self.state, time, self.reduced);
        self.renderer.menu.active(time)
          || self.renderer.reward.active()
          || self.renderer.shop_preview.active(time)
      } else {
        false
      };
      if !table
        && !self.portrait
        && self.state["screen"] == "welcome"
        && self.renderer.menu.ready()
        && self.ui.a.ready()
      {
        self.dirty |= self.ui.v.welcome.tick(time, self.reduced);
      }
      let session_animating = !self.reduced
        && self.state["currentGame"]["sessionResult"].is_object()
        && time < self.ui.v.session_since + 2000.;
      self.dirty |= session_animating || self.ui.v.session_was_active;
      self.ui.v.session_was_active = session_animating;
      let header_animation = !table && self.ui.v.header.active(time);
      let damage = damage::regions(
        sticker_animation,
        sidebar_animation,
        header_animation || self.ui.v.header_was_active,
      );
      self.ui.v.header_was_active = header_animation;
      let partial = !self.dirty && !damage.is_empty();
      self.dirty |= !damage.is_empty();
      // Pulse and dora shaders keep moving without re-rasterizing the HUD.
      let animate = (table && !self.portrait && !self.audio.hidden)
        || (!self.portrait
          && self.state["screen"] == "welcome"
          && self.ui.v.welcome.appearing(time, self.reduced))
        || menu_animation
        || self.menu_animating
        || had_ripples
        || (snow_enabled && !self.audio.hidden)
        || self.probe_frames
        || self.renderer.interface.active(time)
        || self.renderer.help_active(time, self.reduced);
      self.menu_animating = menu_animation;
      self.renderer.overlay_alpha = if !table
        && !self.portrait
        && self.state["screen"] == "welcome"
        && !self.state["welcome"]["checking"].yes()
      {
        self.ui.v.welcome.opacity(time, self.reduced)
      } else {
        1.
      };
      if self.dirty || animate {
        self.renderer.start();
        drew_frame = true;
        if !table && !self.portrait {
          self.renderer.menu_art(time);
        }
        if table && !self.portrait {
          let pose = render::Pose {
            now: time,
            drag: self.drag,
            revealing: self.ui.v.reveal_until > 0.,
          };
          self
            .renderer
            .table(&mut self.ui.a, &self.state, self.ui.v.hover, &pose);
        }
        self.renderer.cut_in_backgrounds(
          if self.state["zen"].yes() {
            &[]
          } else {
            &self.cuts
          },
          time,
        );
        for cut in &self.cuts {
          self.renderer.cut_in(cut, (time - cut.start).max(0.) as f32);
        }
        if self.dirty {
          if partial {
            let canvas = self.ui.c.canvas().unwrap();
            let scale = canvas.width() as f64 / 1280.;
            self.ui.c.save();
            self.ui.c.begin_path();
            for rect in &damage {
              let [x, y, w, h] = damage::pixels(*rect, canvas.width(), canvas.height());
              self.ui.c.rect(
                x as f64 / scale,
                y as f64 / scale,
                w as f64 / scale,
                h as f64 / scale,
              );
            }
            self.ui.c.clip();
          }
          self.paint(table);
          if partial {
            self.ui.c.restore();
          }
        }
        // Advance both halves of the reaction handoff before drawing cached avatars.
        let sticker_quads = if table && !self.portrait {
          self
            .renderer
            .sticker_quads(&mut self.ui, &self.state, time, self.reduced)
        } else {
          self.ui.v.sticker_avatar_motion = [[1.; 2]; 4];
          vec![]
        };
        self.ui.player_motion(&self.state);
        self.renderer.players(&self.ui, &self.state);
        if self.dirty {
          if partial {
            self
              .renderer
              .overlay_regions(&self.ui.c.canvas().unwrap(), &damage, time);
          } else {
            let key = self.interface_key();
            self
              .renderer
              .overlay(self.ui.c.canvas().as_ref(), key, time, self.reduced);
          }
          self.ui_revision += 1;
        } else {
          self
            .renderer
            .overlay(None, String::new(), time, self.reduced);
        }
        if table && !self.portrait {
          self.renderer.placements(
            &mut self.ui,
            time,
            !self.state["replay"]["roundsOpen"].yes(),
          );
          self.renderer.stickers(sticker_quads);
          self.sync_hand_hits();
          self.renderer.greeting_art(
            time,
            !self.ui.v.ready && self.state["currentGame"]["greeting"].is_object(),
          );
          self.renderer.last_hand(
            &mut self.ui,
            self.last_hand.map_or(last_hand::DURATION, |at| time - at),
            self.reduced,
          );
        }
        if let Some(kind) = self.active_effect.filter(|_| !self.audio.hidden) {
          if self.dirty {
            self.snow.sync(&self.ui.snow_surfaces.borrow());
          }
          self.snow.advance(time);
          self.renderer.snow(&mut self.snow, kind, time);
        }
        self.dirty = false;
        self.painted = true;
      }
    }
    if !self.reduced {
      self.renderer.ripples(&self.ripples, time);
    }
    if drew_frame {
      self.renderer.help(
        &mut self.ui,
        !self.preparing && !self.manual_loading && !self.portrait,
        time,
        self.reduced,
      );
    }
    self.take_commands()
  }
  pub fn take_commands(&mut self) -> String {
    if self.commands.is_empty() {
      String::new()
    } else {
      serde_json::to_string(&std::mem::take(&mut self.commands)).unwrap()
    }
  }
  pub fn pointer(&mut self, kind: &str, x: f64, y: f64, button: i32, touch: bool, _time: f64) {
    self.ui.v.pointer = [x, y];
    let mobile_hand = self.state["mobile"].yes()
      && active(&self.state)
      && self.state["replay"].is_null()
      && self.ui.v.modal.is_empty();
    if kind == "down" {
      self.hand_selection.begin();
    }
    if let Some((a, b)) = self.down {
      self.hand_selection.travel(x - a, y - b);
    }
    if kind == "down" && self.ui.v.modal == "portrait" {
      self.ui.v.portrait_fit = None;
    }
    if self.pinned_declarations {
      return;
    }
    if kind == "down" && button == 0 && !self.reduced {
      self.snow.impulse([x as f32, y as f32]);
      self.ripples.push((x / 1280., 1. - y / 768., _time));
      if self.ripples.len() > 4 {
        self.ripples.remove(0);
      }
    }
    if self.preparing || self.manual_loading {
      if kind == "up" && button == 0 && self.ui.pick(x, y) == "exit" {
        self.commands.push("exit".into());
      }
      return;
    }
    let hint = self.ui.hints.iter().rev().find(|hint| hint.contains(x, y));
    match kind {
      "down" if touch && button == 0 => {
        self.dirty |= self.ui.v.hint.begin(hint, [x, y], _time);
      }
      "down" | "cancel" => self.dirty |= self.ui.v.hint.cancel(),
      "move" if touch => self.dirty |= self.ui.v.hint.travel([x, y]),
      "move" if self.down.is_none() => self.dirty |= self.ui.v.hint.hover(hint, _time),
      "up" if touch => {
        if self.ui.v.hint.release(_time) {
          self.down = None;
          self.ui.v.pressed.clear();
          self.content_drag = None;
          self.scroll_grab = None;
          self.dirty = true;
          return;
        }
      }
      "up" => self.dirty |= self.ui.v.hint.cancel(),
      _ => {}
    }
    if self.ui.v.modal.is_empty()
      && self.state["replay"]["wallOpen"].yes()
      && !self.state["replay"]["roundsOpen"].yes()
      && (self.ui.replay_wall.dragging() || !self.ui.hits.iter().any(|hit| hit.contains(x, y)))
      && self.ui.replay_wall.pointer(kind, x, y)
    {
      self.dirty = true;
      return;
    }
    if kind != "move" {
      self.drag = None;
    }
    if matches!(kind, "down" | "cancel") {
      self.scroll_grab = None;
      self.content_drag = None;
    }
    let hit = self.ui.pick(x, y);
    let slider = if kind == "down" {
      hit.clone()
    } else {
      self.ui.v.pressed.clone()
    };
    if let Some((target, bar)) = self
      .ui
      .scrollbars
      .get(&slider)
      .copied()
      .filter(|_| self.ui.hits.iter().any(|hit| hit.name == slider))
    {
      if button <= 0
        && matches!(kind, "down" | "move" | "up")
        && (kind == "down" || self.down.is_some())
      {
        if kind == "down" {
          let thumb = bar.thumb();
          let position = bar.position(x, y);
          let start = bar.position(thumb[0], thumb[1]);
          let length = bar.position(thumb[2], thumb[3]);
          if (start..=start + length).contains(&position) {
            self.scroll_grab = Some(position - start);
          } else {
            self.ui.set_scroll_offset(target, bar.page(position));
          }
          self.ui.v.keyboard_focus = slider.clone();
          self.ui.v.focus = slider.clone();
          self.ui.v.editing = false;
          self.ui.v.read_only = false;
          self.down = Some((x, y));
          self.ui.v.pressed = slider;
        } else if let Some(grab) = self.scroll_grab {
          self
            .ui
            .set_scroll_offset(target, bar.offset_at(bar.position(x, y), grab));
        }
        self.ui.v.focus_reveal = false;
        if kind == "up" {
          self.down = None;
          self.scroll_grab = None;
          self.ui.v.pressed.clear();
        }
        self.dirty = true;
        return;
      }
    }
    if slider == "portrait-zoom"
      && button <= 0
      && matches!(kind, "down" | "move" | "up")
      && (kind == "down" || self.down.is_some())
    {
      let height = self.ui.a.data["frames"][&self.ui.v.preview]["height"]
        .n()
        .max(1) as f64;
      let minimum = (768. / height).min(1.5);
      self.zoom_portrait(
        minimum + (1. - ((y - 200.) / 320.).clamp(0., 1.)) * (1.5 - minimum),
        [640., 384.],
      );
      if kind == "up" {
        self.down = None;
        self.ui.v.pressed.clear();
      } else {
        self.down = Some((x, y));
        self.ui.v.pressed = "portrait-zoom".into();
      }
      return;
    }
    if let Some(key) = slider.strip_prefix("volume:") {
      if button <= 0
        && (kind == "down" || self.down.is_some())
        && matches!(kind, "down" | "move" | "up")
      {
        if let Some(h) = self.ui.hits.iter().find(|h| h.name == slider) {
          let prepare_music =
            key == "music" && self.audio.prefs["musicVolume"].as_f64() == Some(0.);
          self.audio.set_volume(key, (x - h.rect[0]) / h.rect[2]);
          if prepare_music {
            self.audio.prepare(&self.state, &self.ui.a.data["urls"]);
          }
          self.dirty = true;
          if kind == "up" {
            self.down = None;
            self.ui.v.pressed.clear();
            self.audio.cue("click");
          } else {
            self.down = Some((x, y));
            self.ui.v.pressed = slider;
          }
          return;
        }
      }
    }
    if matches!(kind, "move" | "up") && button <= 0 {
      if self.content_drag.as_ref().is_some_and(|drag| {
        !self
          .ui
          .scroll_areas
          .iter()
          .any(|(_, target, _)| *target == drag.target)
      }) {
        self.content_drag = None;
        self.down = None;
        self.ui.v.pressed.clear();
      }
      if let Some(drag) = &mut self.content_drag {
        let target = drag.target;
        if let Some(offset) = drag.update(y, self.ui.scroll_maximum(target)) {
          self.ui.set_scroll_offset(target, offset);
          self.ui.v.pressed.clear();
          self.ui.v.focus.clear();
          self.dirty = true;
          if kind == "up" {
            self.down = None;
            self.content_drag = None;
          }
          return;
        }
      }
      if kind == "up" {
        self.content_drag = None;
      }
    }
    let tile = hit
      .strip_prefix("tile:")
      .and_then(|v| v.parse().ok())
      .unwrap_or(-1);
    if kind == "cancel" || kind == "leave" && self.down.is_none() {
      self.down = None;
      self.ui.v.pressed.clear();
      self.ui.v.focus.clear();
      if kind == "cancel" || !mobile_hand {
        self.hand_selection.clear();
      }
      self.ui.v.hover = self.hand_selection.tile.unwrap_or(-1);
      self.dirty = true;
      return;
    }
    if kind == "move" || kind == "down" {
      if let Some((a, b)) = self.down {
        if let Some(id) = self
          .ui
          .v
          .pressed
          .strip_prefix("tile:")
          .and_then(|v| v.parse().ok())
        {
          if self.state["replay"].is_null()
            && active(&self.state)
            && ((b - y > 12.
              && self.state["currentRound"]["canDiscard"].yes()
              && model::legal(&self.state["currentRound"], id))
              || (x - a).abs() > 24.)
          {
            self.drag = Some((id, x as f32, y as f32));
            return;
          }
          if self.drag.take().is_some() {
            self.dirty = true;
          }
        }
        if self.ui.v.modal == "portrait" {
          self.ui.v.pan[0] += x - a;
          self.ui.v.pan[1] += y - b;
          self.down = Some((x, y));
          self.dirty = true;
          return;
        }
      }
      if self.ui.v.focus != hit {
        self.ui.v.focus = hit.clone();
        self.dirty = true;
        if tile >= 0 && self.down.is_none() && !touch {
          self.audio.cue("select");
        }
        self.ui.v.hover = tile;
      }
    }
    if kind == "down" {
      self.down = Some((x, y));
      if button == 0 {
        self.content_drag = self
          .ui
          .scroll_areas
          .iter()
          .rev()
          .find(|([a, b, w, h], _, _)| x >= *a && x <= a + w && y >= *b && y <= b + h)
          .map(|(_, target, scale)| {
            kit::scroll::Drag::new(*target, y, self.ui.scroll_offset(*target), *scale)
          });
      }
      self.ui.v.keyboard_focus = hit.clone();
      self.ui.v.pressed = hit;
      self.dirty = true;
    } else if kind == "up" {
      let Some((a, b)) = self.down.take() else {
        return;
      };
      let pressed = std::mem::take(&mut self.ui.v.pressed);
      if let Some(id) = pressed
        .strip_prefix("tile:")
        .and_then(|v| v.parse::<i32>().ok())
      {
        if button == 0
          && (a - x).abs() >= 32.
          && (b - y).abs() < 56.
          && active(&self.state)
          && self.state["replay"].is_null()
          && self.deal.is_none()
          && !self.sent
          && (self.draw.is_none()
            || self.state["currentRound"]["drawnTile"]["player"] != self.state["playerId"])
          && model::same_hand_round(&self.state, &self.renderer.world.scene.state)
          && self.state["currentRound"]["hand"]
            == self.renderer.world.scene.state["currentRound"]["hand"]
        {
          let sort = self
            .pending
            .back()
            .and_then(|packet| packet["automation"]["sortHand"].as_bool())
            .unwrap_or(self.state["automation"]["sortHand"] != false);
          let displayed = &self.renderer.world.scene.state;
          let mut round = displayed["currentRound"].clone();
          let displayed_sort = displayed["automation"]["sortHand"] != false;
          let to = scene::hand_slot(&round, displayed_sort, x as f32);
          if model::move_tile(&mut round, displayed_sort, id, to) {
            self.state["currentRound"]["manualOrder"] = round["manualOrder"].clone();
            // Commit the physical layout even when sorting is already disabled
            // and no Redux automation update will follow this pointer release.
            self.state["automation"]["sortHand"] = false.into();
            self.commit_hand_order(_time);
            if sort {
              self.commands.push("auto:sortHand".into());
            }
          }
          self.ui.v.focus.clear();
          if mobile_hand {
            self.hand_selection.select(id);
          }
          self.ui.v.hover = self.hand_selection.tile.unwrap_or(-1);
          self.dirty = true;
          return;
        }
      }
      let r = &self.state["currentRound"];
      let drag_discard =
        pressed.starts_with("tile:") && (b - y > 56. || mobile_hand && (b - y).abs() > 56.);
      let mut action = if button == 2
        && self.state["input"]["rightClick"] != false
        && self.state["input"]["mouseMode"] != false
        && !touch
        && active(&self.state)
        && self.ui.v.modal.is_empty()
        && self.state["replay"].is_null()
      {
        if r["canDiscard"].yes() && r["drawnTile"]["player"] == self.state["playerId"] {
          format!("tile:{}", r["drawnTile"]["tile"])
        } else if !r["canDiscard"].yes() && !model::offers(r).is_empty() {
          "pass".into()
        } else {
          String::new()
        }
      } else if button != 0 {
        String::new()
      } else if drag_discard {
        pressed
      } else if (x - a).abs() < 32.
        && (b - y).abs() < 32.
        && (pressed == hit || mobile_hand && pressed.starts_with("tile:"))
      {
        if mobile_hand && pressed.starts_with("tile:") {
          // A returning tile may still have the previous frame's lifted hit box.
          pressed
        } else if let Some(key) = hit.strip_prefix("volume:") {
          let old = self.audio.prefs[format!("{key}Volume")]
            .as_f64()
            .unwrap_or(0.);
          let diff = (((x - 632.) / 258. - old) * 10.).round() as i32;
          if diff != 0 {
            self.audio.adjust(key, diff);
            if key == "music" {
              self.audio.prepare(&self.state, &self.ui.a.data["urls"]);
            }
          }
          String::new()
        } else if self.ui.v.modal.is_empty()
          && !self.state["replay"].is_null()
          && (hit.is_empty() || hit.starts_with("tile:"))
          && !replay::over_transport(self.state["replay"]["phase"].s(), x, y)
        {
          "advance".into()
        } else {
          hit
        }
      } else {
        String::new()
      };
      let mobile_tile = if mobile_hand && button == 0 {
        action.strip_prefix("tile:").and_then(|id| id.parse().ok())
      } else {
        None
      };
      if let Some(id) = mobile_tile {
        if !self.hand_selection.release(id, drag_discard) {
          action.clear();
        }
      } else if mobile_hand {
        self.hand_selection.clear();
      }
      if button == 0 {
        self.audio.cue("click");
      }
      let was_sent = self.sent;
      self.activate(&action);
      if !was_sent && self.sent && button == 0 && drag_discard {
        if let Some(id) = action.strip_prefix("tile:").and_then(|id| id.parse().ok()) {
          self
            .renderer
            .world
            .scene
            .release_tile(id, [x as f32, y as f32], self.ui.v.hover, _time);
          self.ui.v.hover = -1;
          self.ui.v.focus.clear();
        }
      }
      if mobile_hand {
        if self.sent {
          self.hand_selection.clear();
        } else if let Some(id) = mobile_tile.filter(|id| {
          self.state["currentRound"]["hand"]
            .list()
            .iter()
            .any(|tile| tile.n() == *id)
        }) {
          self.hand_selection.select(id);
        }
        self.ui.v.hover = self.hand_selection.tile.unwrap_or(-1);
        self.ui.v.focus = self
          .hand_selection
          .tile
          .map(|id| format!("tile:{id}"))
          .unwrap_or_default();
      } else if touch {
        self.ui.v.hover = -1;
        self.ui.v.focus.clear();
      }
      self.dirty = true;
    }
  }
  pub fn key(&mut self, key: &str, shift: bool) -> bool {
    if self.pinned_declarations {
      return false;
    }
    self.dirty = true;
    self.ui.v.hint.cancel();
    if !self.portrait
      && self.state["screen"] == "welcome"
      && matches!(key, "Enter" | " " | "Escape")
    {
      if key != "Escape" && !self.preparing && !self.manual_loading {
        if self.state["welcome"]["checking"].yes() && self.state["welcome"]["failed"].yes() {
          self.commands.push("account-retry".into());
        } else {
          self.activate("welcome-advance");
        }
      }
      return true;
    }
    if key == "Escape" {
      if self.drag.take().is_some()
        || self.scroll_grab.take().is_some()
        || self.content_drag.take().is_some_and(|drag| drag.active)
      {
        self.down = None;
        self.ui.v.pressed.clear();
        self.dirty = true;
        return true;
      }
      if self.ui.v.confirm_zen {
        self.ui.v.confirm_zen = false;
      } else if self.ui.v.stickers_open {
        self.ui.v.set_stickers_open(false);
      } else if !self.ui.v.modal.is_empty() {
        self.activate("close");
      } else if self.state["replay"]["roundsOpen"].yes() {
        self.activate("rounds");
      } else if self.ui.v.editing {
        self.ui.v.editing = false;
      } else if self.state["currentMatchId"].is_null()
        && !matches!(self.state["screen"].s(), "home" | "login")
      {
        self.activate("back");
      } else if self.state["currentRound"]["riichiDeclaration"].yes() {
        self.activate("riichi");
      }
      return true;
    }
    if matches!(self.ui.v.modal.as_str(), "settings" | "language")
      && self.ui.v.keyboard_focus.starts_with("language:")
      && matches!(key, "ArrowLeft" | "ArrowRight" | "Home" | "End")
    {
      let languages = ["en", "ru", "de", "ko", "jp", "cn", "ema", "be"];
      let selected = languages
        .iter()
        .position(|id| self.ui.v.keyboard_focus == format!("language:{id}"))
        .unwrap_or(0);
      let index = kit::layout::tab_target(&[true; 8], selected, key).unwrap();
      let command = format!("language:{}", languages[index]);
      self.ui.v.keyboard_focus = command.clone();
      self.ui.v.focus = command.clone();
      // Arrow navigation changes the language without dismissing the picker.
      self.commands.push(command);
      self.dirty = true;
      return true;
    }
    if self.state["screen"] == "profile"
      && self.ui.v.modal.is_empty()
      && profile::is_tab(&self.ui.v.keyboard_focus)
      && matches!(key, "ArrowLeft" | "ArrowRight" | "Home" | "End")
    {
      let selected = profile::tab_index(&self.ui.v.selected);
      let index = kit::layout::tab_target(&[true; 3], selected, key).unwrap();
      let target = profile::TABS[index].0;
      self.ui.v.keyboard_focus = target.into();
      self.ui.v.focus = target.into();
      self.activate(target);
      return true;
    }
    if self.state["screen"] == "shop"
      && self.ui.v.modal.is_empty()
      && matches!(key, "ArrowLeft" | "ArrowRight" | "Home" | "End")
    {
      if let Some(selected) = menu::SHOP_TABS
        .iter()
        .position(|(command, _)| *command == self.ui.v.keyboard_focus)
      {
        let index = kit::layout::tab_target(&[true; 5], selected, key).unwrap();
        let target = menu::SHOP_TABS[index].0;
        self.ui.v.keyboard_focus = target.into();
        self.ui.v.focus = target.into();
        self.activate(target);
        return true;
      }
    }
    if key == "Tab" && !self.ui.hits.is_empty() {
      let mut names = Vec::new();
      for h in &self.ui.hits {
        let inactive_profile_tab = self.state["screen"] == "profile"
          && profile::is_tab(&h.name)
          && profile::tab_index(&h.name) != profile::tab_index(&self.ui.v.selected);
        let inactive_shop_tab = self.state["screen"] == "shop"
          && h.name.starts_with("shop:")
          && h.name.strip_prefix("shop:") != Some(self.state["shopKind"].s());
        if !inactive_profile_tab
          && !inactive_shop_tab
          && !h.label.is_empty()
          && !names.contains(&h.name)
        {
          names.push(h.name.clone());
        }
      }
      if self.state["screen"] == "profile" {
        names.sort_by_key(|name| {
          if name == "back" {
            1
          } else if profile::is_tab(name) {
            2
          } else {
            0
          }
        });
      }
      let n = names.len();
      if n == 0 {
        return false;
      }
      self.ui.v.pressed.clear();
      let idx = names
        .iter()
        .position(|name| *name == self.ui.v.keyboard_focus);
      if self.ui.v.modal.is_empty()
        && matches!(self.state["screen"].s(), "login" | "register")
        && !shift
        && idx == Some(n - 1)
      {
        self.ui.v.keyboard_focus.clear();
        self.ui.v.focus.clear();
        return false;
      }
      let next = if shift {
        idx.map(|i| (i + n - 1) % n).unwrap_or(n - 1)
      } else {
        idx.map(|i| (i + 1) % n).unwrap_or(0)
      };
      self.ui.v.focus = names[next].clone();
      self.ui.v.keyboard_focus = self.ui.v.focus.clone();
      self.ui.v.focus_reveal = true;
      if let Some(h) = self.ui.hits.iter().find(|h| h.name == self.ui.v.focus) {
        if let Some([_, top, _, height]) = h.clip {
          let delta = if h.rect[1] < top {
            h.rect[1] - top
          } else {
            (h.rect[1] + h.rect[3] - top - height).max(0.)
          };
          self.ui.v.scroll = (self.ui.v.scroll as f64 + delta)
            .clamp(0., self.ui.v.limit as f64)
            .round() as usize;
        }
      }
      if self.ui.v.focus == "history" {
        self.activate("history");
        return true;
      }
      self.ui.v.editing = self.ui.v.focus == "compose";
      self.ui.v.read_only = false;
      if self.ui.v.editing {
        self.ui.v.caret = self.ui.v.text.chars().count();
        self.ui.v.anchor = self.ui.v.caret;
      }
      return true;
    }
    if let Some((target, bar)) = self
      .ui
      .scrollbars
      .get(&self.ui.v.keyboard_focus)
      .copied()
      .filter(|_| {
        self
          .ui
          .hits
          .iter()
          .any(|hit| hit.name == self.ui.v.keyboard_focus)
      })
    {
      let current = self.ui.scroll_offset(target);
      let step = 28.;
      let offset = match key {
        "Home" => 0.,
        "End" => bar.maximum(),
        "ArrowUp" | "ArrowLeft" => current - step,
        "ArrowDown" | "ArrowRight" => current + step,
        "PageUp" => current - bar.viewport,
        "PageDown" | " " => current + bar.viewport,
        "Enter" => return true,
        _ => return false,
      };
      self
        .ui
        .set_scroll_offset(target, offset.clamp(0., bar.maximum()));
      return true;
    }
    if self.ui.v.editing {
      if self.ui.v.read_only {
        let step = match key {
          "ArrowUp" => -28,
          "ArrowDown" => 28,
          "PageUp" => -280,
          "PageDown" => 280,
          _ => 0,
        };
        if step != 0 {
          self.ui.v.read_scroll = self
            .ui
            .v
            .read_scroll
            .saturating_add_signed(step)
            .min(self.ui.v.read_limit);
          return true;
        }
        if key == "Home" {
          self.ui.v.read_scroll = 0;
        }
        if key == "End" {
          self.ui.v.read_scroll = self.ui.v.read_limit;
        }
      }
      let n = self.ui.v.text.chars().count();
      let left = self.ui.v.anchor.min(self.ui.v.caret).min(n);
      let right = self.ui.v.anchor.max(self.ui.v.caret).min(n);
      match key {
        "Enter" if !self.ui.v.read_only => self.activate("send"),
        "Home" | "End" | "ArrowLeft" | "ArrowRight" => {
          self.ui.v.caret = match key {
            "Home" => 0,
            "End" => n,
            "ArrowLeft" => {
              if !shift && left != right {
                left
              } else {
                self.ui.v.caret.saturating_sub(1)
              }
            }
            _ => {
              if !shift && left != right {
                right
              } else {
                (self.ui.v.caret + 1).min(n)
              }
            }
          };
          if !shift {
            self.ui.v.anchor = self.ui.v.caret;
          }
        }
        "Backspace" | "Delete" if !self.ui.v.read_only => {
          if left != right {
            self.replace_selection("");
          } else if key == "Backspace" && left > 0 {
            self.ui.v.anchor = left - 1;
            self.replace_selection("");
          } else if key == "Delete" && right < n {
            self.ui.v.anchor = right + 1;
            self.replace_selection("");
          }
        }
        _ if key.chars().count() == 1 && !self.ui.v.read_only => self.paste(key),
        _ => return false,
      }
      return true;
    }
    if self.ui.v.modal.is_empty()
      && !self.state["replay"].is_null()
      && !self.state["replay"]["roundsOpen"].yes()
    {
      let action = match key {
        "ArrowLeft" if shift => "prevOwn",
        "ArrowRight" if shift => "nextOwn",
        "ArrowLeft" => "prev",
        "ArrowRight" => "next",
        "PageUp" => "prevRound",
        "PageDown" => "nextRound",
        " " => "play",
        _ => "",
      };
      if !action.is_empty() {
        self.activate(action);
        return true;
      }
    }
    if matches!(key, "Enter" | " ")
      && self
        .ui
        .hits
        .iter()
        .any(|h| h.name == self.ui.v.keyboard_focus)
    {
      self.ui.v.pressed = self.ui.v.keyboard_focus.clone();
      return true;
    }
    false
  }
  pub fn double_click(&mut self) {
    if self.ui.v.editing {
      self.select_all();
      return;
    }
    let hit = self.ui.pick(self.ui.v.pointer[0], self.ui.v.pointer[1]);
    if self.state["mobile"].yes()
      || self.state["input"]["doubleClick"] == false
      || self.state["input"]["mouseMode"] == false
      || !active(&self.state)
      || self.obscured()
      || !self.state["replay"].is_null()
      || (!hit.is_empty() && !hit.starts_with("tile:") && hit != "differences")
    {
      return;
    }
    let r = &self.state["currentRound"];
    if r["canDiscard"].yes() && r["drawnTile"]["player"] == self.state["playerId"] {
      self.activate(&format!("tile:{}", r["drawnTile"]["tile"]));
    } else if !r["canDiscard"].yes() && !model::offers(r).is_empty() {
      self.activate("pass");
    }
  }
  pub fn key_up(&mut self, key: &str) -> bool {
    if matches!(key, "Enter" | " ") && !self.ui.v.pressed.is_empty() {
      let pressed = std::mem::take(&mut self.ui.v.pressed);
      if pressed == self.ui.v.keyboard_focus {
        self.activate(&pressed);
      }
      self.dirty = true;
      return true;
    }
    false
  }
  fn save_draft(&mut self) {
    self
      .commands
      .push(format!("draft:{}:{}", self.state["lobby"], self.ui.v.text));
  }
  fn replace_selection(&mut self, value: &str) {
    let v = &mut self.ui.v;
    let before = kit::editor::Snapshot {
      text: v.text.clone(),
      anchor: v.anchor,
      caret: v.caret,
    };
    kit::editor::replace(&mut v.text, &mut v.anchor, &mut v.caret, value, 500);
    if before.text != v.text {
      v.editor_history.record(before);
    }
    self.save_draft();
    self.dirty = true;
  }
  pub fn edit_history(&mut self, redo: bool) -> bool {
    let v = &mut self.ui.v;
    if !v.editing || v.read_only {
      return false;
    }
    let current = kit::editor::Snapshot {
      text: v.text.clone(),
      anchor: v.anchor,
      caret: v.caret,
    };
    if let Some(previous) = v.editor_history.travel(redo, current) {
      v.text = previous.text;
      v.anchor = previous.anchor;
      v.caret = previous.caret;
      self.save_draft();
      self.dirty = true;
    }
    true
  }
  pub fn cut_selection(&mut self) {
    if self.ui.v.editing && !self.ui.v.read_only {
      self.replace_selection("");
    }
  }
  pub fn select_all(&mut self) {
    if self.ui.v.editing {
      self.ui.v.anchor = 0;
      self.ui.v.caret = self.ui.v.text.chars().count();
      self.dirty = true;
    }
  }
  pub fn selection_text(&self) -> String {
    let v = &self.ui.v;
    if !v.editing {
      return String::new();
    }
    v.text
      .chars()
      .skip(v.anchor.min(v.caret))
      .take(v.anchor.abs_diff(v.caret))
      .collect()
  }
  pub fn paste(&mut self, value: &str) {
    if self.ui.v.editing && !self.ui.v.read_only {
      self.replace_selection(value);
    }
  }
  pub fn scroll(&mut self, delta: f64) {
    self.ui.v.focus_reveal = false;
    let [x, y] = self.ui.v.pointer;
    if let Some((target, bar)) = self
      .ui
      .hits
      .iter()
      .rev()
      .filter(|hit| hit.contains(x, y))
      .find_map(|hit| self.ui.scrollbars.get(&hit.name).copied())
    {
      let offset = self.ui.scroll_offset(target) + delta;
      self
        .ui
        .set_scroll_offset(target, offset.clamp(0., bar.maximum()));
      self.dirty = true;
      return;
    }
    if self.ui.v.stickers_open && x >= 1280. - 296. && (240. ..=528.).contains(&y) {
      let v = &mut self.ui.v;
      v.sticker_scroll = (v.sticker_scroll as f64 + delta)
        .clamp(0., v.sticker_limit as f64)
        .round() as usize;
      self.dirty = true;
      return;
    }
    if self.ui.v.modal.is_empty()
      && self.state["replay"]["wallOpen"].yes()
      && !self.state["replay"]["roundsOpen"].yes()
      && (18. ..=1262.).contains(&x)
      && (10. ..=74.).contains(&y)
    {
      self.ui.replay_wall.scroll(delta);
      self.dirty = true;
      return;
    }
    if self.ui.v.modal.is_empty()
      && self.state["replay"].is_object()
      && !self.preparing
      && !self.manual_loading
      && !self.state["replay"]["watching"].yes()
      && !self.state["replay"]["roundsOpen"].yes()
      && delta.is_finite()
      && delta != 0.
    {
      let forward = delta > 0.;
      if self
        .replay_wheel
        .is_some_and(|(direction, at)| direction == forward && self.ui.v.now - at < 120.)
      {
        return;
      }
      self.replay_wheel = Some((forward, self.ui.v.now));
      self.activate(if forward { "wheelNext" } else { "wheelPrev" });
      return;
    }
    if self.state["screen"] == "characters"
      && self.ui.v.modal.is_empty()
      && self
        .ui
        .hits
        .iter()
        .any(|hit| hit.name == "history" && hit.contains(x, y))
    {
      self.ui.v.read_scroll = (self.ui.v.read_scroll as f64 + delta)
        .clamp(0., self.ui.v.read_limit as f64)
        .round() as usize;
      self.dirty = true;
      return;
    }
    let v = &mut self.ui.v;
    if self.state["screen"] == "messages"
      && v.modal.is_empty()
      && x >= 445.
      && (169. ..=733.).contains(&y)
    {
      v.message_scroll = (v.message_scroll as f64 + delta)
        .clamp(0., v.message_limit as f64)
        .round() as usize;
      self.dirty = true;
      return;
    }
    if v.modal == "portrait" {
      if delta > 0. && v.portrait_fit.is_some() {
        return;
      }
      let zoom = v.zoom * (-delta * 0.001).exp();
      let pointer = v.pointer;
      self.zoom_portrait(zoom, pointer);
    } else if v.modal.is_empty() {
      let n = if self.state["replay"]["roundsOpen"].yes()
        || matches!(
          self.state["screen"].s(),
          "characters" | "events" | "shop" | "profile" | "messages" | "SILVER" | "GOLD"
        ) {
        delta.round() as isize
      } else if self.state["screen"] == "watch" {
        if delta > 0. {
          112
        } else {
          -112
        }
      } else if !v.choosing.is_empty() {
        if delta > 0. {
          82
        } else {
          -82
        }
      } else if self.state["screen"] == "lobby" {
        if delta > 0. {
          37
        } else {
          -37
        }
      } else if delta > 0. {
        1
      } else {
        -1
      };
      v.scroll = v.scroll.saturating_add_signed(n).min(v.limit);
      if matches!(self.state["screen"].s(), "messages" | "characters") {
        v.page = v.scroll;
      }
    }
    self.dirty = true;
  }
}

impl Client {
  fn reset_animation(&mut self) {
    self.last_hand = None;
    self.cuts.clear();
    self.world_pending = None;
    self.ui.v.reveal_until = 0.;
    self.draw = None;
    self.deal = None;
    self.deal_cues.clear();
    self.drag = None;
    self.motion = None;
    self.draw_sound = None;
    self.meld_sound = false;
    self.win_sound = None;
    self.renderer.world.clear_win_effects();
    self.audio.stop_effects();
    self.ui.v.stickers.clear();
    self.ui.v.sticker_epoch += 1;
    let latest = self.pending.pop_back();
    self.pending.clear();
    if let Some(next) = latest {
      self.apply_state(next, self.now, true);
    }
    self
      .renderer
      .world
      .scene
      .update(&self.state, self.now, true, true);
    self.dirty = true;
  }
  fn play_deal_cues(&mut self, time: f64) {
    while self.deal_cues.front().is_some_and(|at| time >= *at) {
      self.audio.cue("draw");
      self.deal_cues.pop_front();
    }
  }
  fn commit_hand_order(&mut self, now: f64) {
    // Buffered packets predate this input; they must keep the new local order.
    for packet in self.pending.iter_mut().chain(self.world_pending.iter_mut()) {
      if model::same_hand_round(packet, &self.state) {
        packet["automation"]["sortHand"] = false.into();
        model::preserve_hand_order(packet, &self.state);
      }
    }
    // Only alter the displayed hand. Other seats still follow their presentation queue.
    let mut displayed = self.renderer.world.scene.state.clone();
    displayed["automation"]["sortHand"] = false.into();
    model::preserve_hand_order(&mut displayed, &self.state);
    self.renderer.world.scene.place_hand(&displayed, now);
  }
  fn sync_hand_hits(&mut self) {
    if self.state["replay"].is_object() && !self.state["replay"]["watching"].yes() {
      self.hand_hit_poses.clear();
      return;
    }
    if !self.dirty
      && self.hand_hit_poses.iter().copied().eq(
        self
          .renderer
          .world
          .last
          .iter()
          .filter(|p| p.side == 0 && p.zone == scene::Zone::Hand && p.alpha > 0.)
          .map(|p| (p.id, p.matrix)),
      )
    {
      return;
    }
    self.hand_hit_poses.clear();
    let [left, top, zoom] = replay_wall::viewport(&self.state);
    // Picking follows the submitted 3D poses, including hovering and gap slides.
    // Updating these small native rectangles does not repaint/upload the HUD.
    for piece in self
      .renderer
      .world
      .last
      .iter()
      .filter(|p| p.side == 0 && p.zone == scene::Zone::Hand && p.alpha > 0.)
    {
      self.hand_hit_poses.push((piece.id, piece.matrix));
      let name = format!("tile:{}", piece.id);
      let [x, y, w, h] = math::bounds(piece.matrix);
      let rect = self
        .ui
        .measure_rect([left + x * zoom, top + y * zoom, w * zoom, h * zoom]);
      if let Some(hit) = self.ui.hits.iter_mut().find(|h| h.name == name) {
        hit.rect = rect;
      }
      if self.ui.inspect {
        for control in self
          .ui
          .controls
          .borrow_mut()
          .iter_mut()
          .filter(|c| c["name"] == name)
        {
          control["rect"] = serde_json::json!(rect);
        }
      }
    }
  }
  fn begin_scene_frame(&mut self, time: f64) {
    let delay = self.renderer.world.scene.begin_frame(time);
    if delay <= 0. {
      return;
    }
    let origin = time - delay;
    for at in [
      &mut self.draw,
      &mut self.deal,
      &mut self.draw_sound,
      &mut self.win_sound,
    ] {
      if let Some(value) = at.as_mut().filter(|v| **v >= origin) {
        *value += delay;
      }
    }
    if let Some(motion) = self.motion.as_mut().filter(|m| m.since >= origin) {
      motion.since += delay;
    }
    for at in &mut self.deal_cues {
      if *at >= origin {
        *at += delay;
      }
    }
    if self.ui.v.reveal_until >= origin {
      self.ui.v.reveal_until += delay;
    }
  }
  fn advance(&mut self, time: f64, now: f64) {
    if self
      .last_hand
      .is_some_and(|at| time >= at + last_hand::DURATION)
    {
      self.last_hand = None;
      self.dirty = true;
    }
    self.play_deal_cues(time);
    for (due, name) in [(&mut self.draw_sound, "draw"), (&mut self.win_sound, "win")] {
      if due.is_some_and(|at| time >= at) {
        self.audio.cue(name);
        *due = None;
      }
    }
    for (motion, duration) in [(&mut self.draw, 140.), (&mut self.deal, 1800.)] {
      if motion.is_some_and(|at| time - at >= duration) {
        *motion = None;
        self.dirty = true;
      }
    }
    if self
      .motion
      .as_ref()
      .is_some_and(|m| self.reduced || time - m.since >= 450.)
    {
      if let Some(m) = self.motion.take() {
        self.audio.cue(m.sound);
        self.dirty = true;
      }
    }
    if self.score_until > 0. && time >= self.score_until {
      self.score_until = 0.;
      self.state["differences"] = false.into();
      self.renderer.world.scene.state["differences"] = false.into();
      self.dirty = true;
    }
    let count = self.cuts.len();
    self.cuts.retain(|c| time - c.start < 1200.);
    self.dirty |= count != self.cuts.len();
    self.ui.v.hidden_seats = self.cuts.iter().fold(0, |mask, c| mask | (1 << c.side));
    let mut avatars = [[1.; 2]; 4];
    for cut in &self.cuts {
      let elapsed = (time - cut.start).max(0.);
      let scale = if elapsed < 900. {
        (1. - elapsed / 100.).clamp(0., 1.)
      } else {
        ((elapsed - 900.) / 150.).clamp(0., 1.)
      };
      let alpha = if elapsed < 900. {
        (scale * 2. - 1.).max(0.)
      } else {
        (scale * 2.).min(1.)
      };
      avatars[cut.side] = [scale.max(0.001), alpha];
    }
    self.ui.v.avatar_motion = avatars;

    if self.cuts.is_empty() {
      if let Some(packet) = self.world_pending.take() {
        self
          .renderer
          .world
          .scene
          .update(&packet, time, false, self.reduced);
        if packet["currentGame"]["roundConfirmationScreen"].is_object() {
          self.ui.v.reveal_until = self.renderer.world.scene.end.max(time) + 3000.;
          self.win_sound = Some(self.renderer.world.scene.reveal_at + 200.);
        }
        if let Some(motion) = self.motion.as_mut() {
          motion.since = time;
        }
        if self.draw.is_some() {
          self.draw = Some(time);
          self.draw_sound = Some(time.max(self.renderer.world.scene.landed + 400.));
        }
        self.dirty = true;
      }
    }
    if self.meld_sound
      && self.cuts.is_empty()
      && self.world_pending.is_none()
      && !self.renderer.world.scene.tracks.iter().any(|track| {
        matches!(track.movement, scene::Move::Meld)
          && track.duration > 1.
          && time < track.at + track.duration
      })
    {
      self.meld_sound = false;
      self.audio.cue("meld");
    }
    if self.cuts.is_empty()
      && self.last_hand.is_none()
      && !self.renderer.world.scene.busy(time)
      && self.ui.v.reveal_until <= time
      && self
        .pending
        .front()
        .is_none_or(|next| !self.waiting_for_draw(next, time))
    {
      if let Some(next) = self.pending.pop_front() {
        self.apply_state(next, time, false);
      }
    }
    if !self.state["currentMatchId"].is_string() {
      let t = &self.state["tournament"];
      if t["phase"] == "waiting" {
        let left = ((t["deadline"].as_f64().unwrap_or(now) - now) / 1000.)
          .ceil()
          .max(0.) as i32;
        if left != self.ui.v.remaining {
          self.ui.v.remaining = left;
          self.dirty = true;
        }
      }
      return;
    }
    let mut seconds = -1;
    let s = &self.state;
    let result = &s["currentGame"]["roundConfirmationScreen"];
    if self.ui.v.reveal_until > 0. {
      if time < self.ui.v.reveal_until {
        return;
      }
      self.ui.v.reveal_until = 0.;
      self.dirty = true;
    }
    if result.is_object() && !blocked(s) && self.cuts.is_empty() {
      let page = self.ui.v.results.page;
      let (changed, submit) = self.ui.v.results.tick(s, time, now, self.reduced);
      self.dirty |= changed;
      if page != self.ui.v.results.page {
        self.ui.v.scroll = 0;
      }
      if submit {
        self.commands.push("continue".into());
      }
    }
    let settled = self.motion.is_none()
      && self.last_hand.is_none()
      && self.deal.is_none()
      && self.draw.is_none()
      && self.cuts.is_empty()
      && !self.renderer.world.scene.busy(time)
      && !self.portrait
      && self.pending.is_empty()
      && self.world_pending.is_none()
      && !self.sent;
    let ready = settled && !blocked(s);
    if ready != self.ui.v.controls_ready {
      self.ui.v.controls_ready = ready;
      self.dirty = true;
    }
    if self.action_cue.present(s, ready) {
      self.audio.cue("action");
    }
    if !s["currentGame"]["greeting"].is_null() {
      if self.deadline == 0. {
        self.deadline = time + 7000.;
      }
      seconds = ((self.deadline - time) / 1000.).ceil().max(0.) as i32;
      if seconds == 0 && !self.ui.v.ready {
        self.activate("ready");
      }
    } else if ready && !s["replay"].is_null() && time >= self.renderer.world.scene.landed + 400. {
      if let Some(replay) = self.replay.as_mut() {
        if !self.audio.hidden && self.ui.v.modal.is_empty() && replay.tick(time) {
          let next = replay.snapshot();
          self.apply_state(next, time, false);
        }
      }
    } else if settled {
      let (left, command) = self.clock.tick(s, now);
      seconds = left;
      if self
        .countdown_cue
        .present(s, left, now, ready && active(s) && !self.audio.hidden)
      {
        self.audio.cue("click");
      }
      if let Some(cmd) = command {
        self.commands.push(cmd);
      }
      if ready && active(s) {
        if let Some(action) = model::automatic(s) {
          if !self.auto.as_ref().is_some_and(|(key, _)| key == &action) {
            let riichi = s["currentRound"]["riichi"][model::local(&s["currentRound"])].yes()
              && action.starts_with("tile:");
            self.auto = Some((action.clone(), time + if riichi { 500. } else { 1000. }));
          }
          if self.auto.as_ref().is_some_and(|(_, at)| *at <= time) {
            self.activate(&action);
            self.auto = None;
          }
        } else {
          self.auto = None;
        }
      }
    }
    // Keep an already-presented clock visible while disconnected; input stays blocked.
    let clock = if settled
      && self.state["currentGame"]["roundConfirmationScreen"].is_null()
      && self.state["currentGame"]["sessionResult"].is_null()
      && self.state["currentGame"]["greeting"].is_null()
    {
      self.clock.view.clone()
    } else {
      V::Null
    };
    if clock != self.ui.v.clock {
      self.ui.v.clock = clock;
      self.dirty = true;
    }
    if seconds != self.ui.v.remaining {
      self.ui.v.remaining = seconds;
      self.dirty = true;
    }
  }
  fn activate(&mut self, action: &str) {
    if action == "welcome-advance" {
      if self.state["screen"] == "welcome"
        && !self.state["welcome"]["checking"].yes()
        && !self.state["welcome"]["saving"].yes()
        && self.ui.v.welcome.advance()
      {
        self.commands.push(format!(
          "welcome-next:{}",
          self.state["welcome"]["page"].n()
        ));
      }
      self.dirty = true;
      return;
    }
    let (cmd, arg) = action.split_once(':').unwrap_or((action, ""));
    if let Some(replay) = self.replay.as_mut() {
      if replay.command(cmd, arg) {
        let next = replay.snapshot();
        if matches!(cmd, "seek" | "rounds") {
          self.ui.v.scroll = 0;
        }
        self.apply_state(next, self.now, false);
        self.paint(true);
        return;
      }
    }
    if matches!(cmd, "chi" | "pon" | "kan") {
      let choices: Vec<_> = model::offers(&self.state["currentRound"])
        .iter()
        .enumerate()
        .filter(|(_, (key, _))| {
          !(self.state["automation"]["passMelds"].yes() && model::passable_meld(key))
            && (*key == cmd || cmd == "kan" && matches!(*key, "ankan" | "shominkan" | "daiminkan"))
        })
        .map(|(index, _)| index)
        .collect();
      if choices.len() == 1 {
        self.activate(&format!("offer:{}", choices[0]));
      } else if choices.len() > 1 {
        self.ui.v.choosing = if self.ui.v.choosing == cmd {
          String::new()
        } else {
          cmd.into()
        };
        self.dirty = true;
      }
      return;
    }
    let v = &mut self.ui.v;
    self.dirty = true;
    v.editing = cmd == "compose" || cmd == "history";
    v.read_only = cmd == "history";
    match cmd {
      "" => {}
      "history" => {
        let story = self.state["collection"]["characters"]
          .list()
          .iter()
          .find(|p| p["id"] == self.state["viewed"])
          .map(|p| p["history"].s())
          .unwrap_or("");
        v.text = story.into();
        v.editor_history = Default::default();
        v.editor_scroll = 0.;
        v.caret = 0;
        v.anchor = 0;
        v.focus = "history".into();
        v.keyboard_focus = "history".into();
      }
      "compose" => {
        v.caret = v.text.chars().count();
        v.anchor = v.caret;
      }
      "differences" => {
        let showing = !self.state["differences"].yes();
        self.state["differences"] = showing.into();
        self.renderer.world.scene.state["differences"] = showing.into();
        self.score_until = if showing { self.now + 5000. } else { 0. };
      }
      "expand" => {
        v.sidebar_from = v.sidebar_width();
        v.sidebar_since = self.now;
        v.expanded = !v.expanded;
        v.sidebar_animating = !self.reduced;
      }
      "close" => {
        if v.modal == "language" {
          v.keyboard_focus = "language-menu".into();
        }
        v.confirm_zen = false;
        v.modal.clear();
        v.focus.clear();
      }
      "logout" => {
        v.modal.clear();
        v.focus.clear();
        self.commands.push(action.into());
      }
      "language-menu" => {
        v.modal = "language".into();
        v.keyboard_focus = format!("language:{}", self.state["language"].s());
        v.focus = v.keyboard_focus.clone();
      }
      "language" => {
        if v.modal == "language" {
          v.modal.clear();
          v.keyboard_focus = "language-menu".into();
          v.focus = v.keyboard_focus.clone();
        }
        self.commands.push(action.into());
      }
      "lobby-rules" => v.modal = "lobby-rules".into(),
      "forfeit" => v.modal = "forfeit".into(),
      "forfeit-confirm" => {
        v.modal.clear();
        self.commands.push("forfeit".into());
      }
      "stickers" => v.set_stickers_open(!v.stickers_open),
      "sticker-panel" => {}
      "settings" | "portrait" => {
        v.modal = cmd.into();
        v.portrait_fit = None;
        v.preview = arg.into();
        v.zoom = 1.;
        v.pan = if cmd == "portrait" {
          [
            (1280. - self.ui.a.data["frames"][arg]["width"].n() as f64) / 2.,
            24.,
          ]
        } else {
          [0., 0.]
        };
      }
      "zen" => v.confirm_zen = true,
      "snow" => self.snow_settings.toggle(),
      "sakura" => self.sakura_settings.toggle(),
      "helpPopups" => v.hint.toggle(),
      "zen-cancel" => v.confirm_zen = false,
      "zen-reload" => self.commands.push("zen".into()),
      "sound" => {
        if let Some((key, inc)) = arg.split_once(':') {
          self.audio.adjust(key, inc.parse().unwrap_or(0));
          if key == "music" {
            self.audio.prepare(&self.state, &self.ui.a.data["urls"]);
          }
        }
      }
      "send" => {
        if !v.text.trim().is_empty() {
          self.commands.push(format!("chat:{}", v.text));
          v.text.clear();
          v.editor_history = Default::default();
          v.editor_scroll = 0.;
          v.caret = 0;
          v.anchor = 0;
        }
        v.editing = true;
        v.keyboard_focus = "compose".into();
      }
      "preview" => v.preview = arg.into(),
      "games" | "achievements" | "game-history" => {
        let previous = profile::tab_index(&v.selected);
        v.profile_scroll[previous] = v.scroll;
        v.selected = cmd.into();
        v.scroll = v.profile_scroll[profile::tab_index(cmd)];
        self.commands.push(action.into());
      }
      "continue" => {
        if !v.results.submitted && v.results.progress() >= 1. {
          v.results.submitted = true;
          self.commands.push(action.into());
        }
      }
      "winnerNext" => {
        v.results.next(self.now);
        v.scroll = 0;
      }
      "ready" => {
        if !v.ready {
          v.ready = true;
          self.renderer.greeting.dismiss(self.now);
          self.commands.push("ready".into());
        }
      }
      "tile" | "offer" | "pass" | "ron" | "tsumo" | "abort" | "riichi" | "decline" => {
        let placing_meld = cmd == "tile" && self.renderer.world.scene.placing_local_meld(self.now);
        if !active(&self.state)
          || self.last_hand.is_some()
          || self.sent
          || !self.state["replay"].is_null()
          || !self.cuts.is_empty()
          || (self.renderer.world.scene.busy(self.now) && !placing_meld)
          || (!self.pending.is_empty() && !placing_meld)
          || self.motion.is_some()
          || self.deal.is_some()
          || self.draw.is_some()
        {
          return;
        }
        let r = &self.state["currentRound"];
        let mut command = action.to_owned();
        if cmd == "tile" {
          let Ok(id) = arg.parse() else { return };
          if !r["canDiscard"].yes() || !model::legal(r, id) {
            return;
          }
        } else if cmd == "offer" {
          let Ok(idx) = arg.parse::<usize>() else {
            return;
          };
          let choices = model::offers(r);
          let Some((_, meld)) = choices.get(idx) else {
            return;
          };
          command = format!("meld:{meld}");
          v.choosing.clear();
        } else if !matches!(cmd, "pass" | "decline")
          && !model::offers(r).iter().any(|(key, _)| *key == cmd)
        {
          return;
        }
        v.set_stickers_open(false);
        if v.expanded {
          v.sidebar_from = v.sidebar_width();
          v.sidebar_since = self.now;
          v.expanded = false;
          v.sidebar_animating = !self.reduced;
        }
        self.sent = !matches!(cmd, "riichi" | "decline");
        if self.sent {
          self.clock.retire(&self.state);
          v.clock = V::Null;
          v.remaining = -1;
          v.controls_ready = false;
        }
        self.commands.push(command);
      }
      "sticker" => {
        if v.now < v.sticker_ready_at {
          return;
        }
        v.sticker_ready_at = v.now + sticker_art::DURATION_MS;
        v.set_stickers_open(false);
        self.commands.push(action.into());
      }
      "view" | "message" | "seek" => {
        v.page = 0;
        self.commands.push(action.into());
      }
      _ => self.commands.push(action.to_owned()),
    }
  }
  fn snow_allowed(&self) -> bool {
    (self.snow_settings.allowed() || self.sakura_settings.allowed())
      && self.state["currentMatchId"].is_null()
      && !self.reduced
      && !self.state["zen"].yes()
      && !self.portrait
  }
  fn configure_snow(&mut self) -> bool {
    let enabled = self.snow_allowed() && !self.preparing && !self.manual_loading;
    let kind = if !enabled {
      None
    } else if self.snow_settings.allowed() {
      Some(seasonal_settings::Kind::Snow)
    } else {
      Some(seasonal_settings::Kind::Sakura)
    };
    self.ui.snow_enabled = enabled;
    if self.active_effect != kind {
      self.snow.enable(false);
      self.renderer.snow = None;
      self.active_effect = kind;
      if let Some(kind) = kind {
        self.snow.set_emission_rate(kind.emission_rate());
      }
      self.snow.enable(enabled);
      self.dirty = true;
      self.ui.snow_surfaces.borrow_mut().clear();
    }
    enabled
  }
  fn interface_key(&self) -> String {
    let s = &self.state;
    let v = &self.ui.v;
    serde_json::json!({"screen":[
      self.portrait,
      s["screen"],
      s["currentMatchId"],
      s["lobby"],
    ],"overlay":[
      s["onlinePlayersOpen"],
      s["error"],
      s["information"],
      s["matchmakingLeave"].is_object(),
      v.modal,
      v.confirm_zen,
      v.stickers_open,
      v.reconnecting,
      v.greeting_visible,
      s["currentGame"]["roundConfirmationScreen"].is_object() && v.reveal_until == 0.,
      s["currentGame"]["sessionResult"].is_object()
    ],"controls":[
      s["shopKind"],
      s["viewed"],
      s["message"]["id"],
      s["profileTab"],
      s["profileScope"],
      s["automation"],
      s["pendingAction"],
      v.preview,
      v.selected,
      v.expanded,
      v.choosing,
      v.results.page,
      v.pressed,
      v.keyboard_focus
    ]})
    .to_string()
  }
  fn paint(&mut self, table: bool) {
    let snow_enabled = self.snow_allowed();
    let u = &mut self.ui;
    u.snow_enabled = snow_enabled;
    u.v.revealed_centers = std::array::from_fn(|side| {
      let mut low = [f32::INFINITY; 3];
      let mut high = [f32::NEG_INFINITY; 3];
      let mut found = false;
      for piece in self
        .renderer
        .world
        .last
        .iter()
        .filter(|piece| piece.side == side && piece.zone == scene::Zone::Reveal)
      {
        found = true;
        for [x, y, z] in crate::tile::corners() {
          let point = math::transform(piece.matrix, [x, y, z]);
          for axis in 0..3 {
            low[axis] = low[axis].min(point[axis]);
            high[axis] = high[axis].max(point[axis]);
          }
        }
      }
      found.then(|| std::array::from_fn(|axis| (low[axis] + high[axis]) / 2.))
    });
    u.clear();
    u.v.red = self.state["currentRound"]["redDora"] != false;
    if self.portrait {
      u.fill([0., 0., 1280., 768.], ui::PANEL);
      u.region(
        "orientation-required",
        "Landscape orientation required",
        "dialog",
        [0., 0., 1280., 768.],
      );
      u.label(
        "Rotate your device to landscape.",
        [100., 280., 1080., 92.],
        46.,
        ui::GOLD,
      );
      u.button("fullscreen", "Use landscape", [390., 424., 500., 80.]);
      if !self.state["installation"]["installed"].yes() {
        let title = self.state["installation"]["title"].s();
        u.button(
          "install",
          if title.is_empty() {
            "Install application"
          } else {
            title
          },
          [390., 528., 500., 80.],
        );
      }
      return;
    }
    if table {
      u.fit_table(&self.state);
      u.replay_wall(&self.state);
      u.fit_controls(&self.state);
    } else {
      u.menu(&self.state);
    }
    match u.v.modal.as_str() {
      "lobby-rules" => u.lobby_rules(&self.state),
      "forfeit" => u.forfeit_confirmation(),
      "language" => u.language_popup(&self.state),
      "settings" => u.settings(
        &self.state,
        &self.audio.prefs,
        [&self.snow_settings, &self.sakura_settings],
      ),
      "stickers" => u.stickers(),
      "portrait" => u.portrait_viewer(),
      _ => {}
    }
    if !table && self.state["matchmakingLeave"].is_object() {
      u.matchmaking_confirmation(&self.state);
    }
    if u.v.greeting_visible {
      let canvas = u.c.canvas().unwrap();
      let foreground = assets::surface(canvas.width(), canvas.height());
      let _ = foreground.scale(canvas.width() as f64 / 1280., canvas.width() as f64 / 1280.);
      let backdrop = std::mem::replace(&mut u.c, foreground);
      u.greeting(&self.state);
      self.renderer.prepare_greeting_ui(&u.c.canvas().unwrap());
      u.c = backdrop;
    }
    u.paint_hint();
  }
}

impl Client {
  fn zoom_portrait(&mut self, scale: f64, anchor: [f64; 2]) {
    let v = &mut self.ui.v;
    let f = &self.ui.a.data["frames"][&v.preview];
    let minimum = (768. / f["height"].n().max(1) as f64).min(1.5);
    let next = scale.clamp(minimum, 1.5);
    if next <= minimum && !self.reduced {
      if v.portrait_fit.is_none() {
        v.portrait_fit = Some(portrait::Fit {
          from_zoom: v.zoom,
          from_pan: v.pan,
          zoom: next,
          pan: [(1280. - f["width"].n() as f64 * next) / 2., 0.],
          started: self.now,
        });
      }
      self.dirty = true;
      return;
    }
    v.portrait_fit = None;
    let ratio = next / v.zoom.max(0.001);
    for (axis, coordinate) in anchor.into_iter().enumerate() {
      v.pan[axis] = coordinate + (v.pan[axis] - coordinate) * ratio;
    }
    v.zoom = next;
    if next <= minimum {
      v.pan = [(1280. - f["width"].n() as f64 * next) / 2., 0.];
    }
    self.dirty = true;
  }
}

#[wasm_bindgen]
pub fn payment_layout() -> String {
  serde_json::json!({"center":[640,370],"cards":payments::cards()}).to_string()
}
#[wasm_bindgen]
pub fn payment_palette() -> String {
  serde_json::json!({"accent":payments::ACCENT,"heading":ui::GOLD}).to_string()
}
#[wasm_bindgen]
pub fn payment_arrows(from: &str, to: &str) -> Result<String, JsValue> {
  let from: Vec<payments::Card> =
    serde_json::from_str(from).map_err(|e| JsValue::from_str(&e.to_string()))?;
  let to = serde_json::from_str(to).map_err(|e| JsValue::from_str(&e.to_string()))?;
  serde_json::to_string(&payments::arrows(&from, to)).map_err(|e| JsValue::from_str(&e.to_string()))
}
#[wasm_bindgen]
pub fn draw_payment_arrows(
  paint: web_sys::CanvasRenderingContext2d,
  geometry: &str,
) -> Result<(), JsValue> {
  let geometry = serde_json::from_str(geometry).map_err(|e| JsValue::from_str(&e.to_string()))?;
  payments::draw(&paint, &geometry);
  Ok(())
}
