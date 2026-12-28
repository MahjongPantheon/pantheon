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

use crate::model::Data;
use serde_json::{json, Value as V};
use std::{
  cell::{Cell, RefCell},
  collections::{HashMap, HashSet},
  rc::Rc,
};
use wasm_bindgen::{JsCast, JsValue};
use wasm_bindgen_futures::{spawn_local, JsFuture};
use web_sys::{
  AudioBuffer, AudioBufferSourceNode as Source, AudioContext, AudioContextState, GainNode, Response,
};

type Music = Rc<RefCell<Option<(String, Source, GainNode)>>>;
type Buffers = Rc<RefCell<HashMap<String, AudioBuffer>>>;
async fn decode(ctx: &AudioContext, url: &str) -> Result<AudioBuffer, JsValue> {
  let response: Response = JsFuture::from(web_sys::window().unwrap().fetch_with_str(url))
    .await?
    .dyn_into()?;
  if !response.ok() {
    return Err("Audio unavailable".into());
  }
  let bytes = JsFuture::from(response.array_buffer()?).await?.dyn_into()?;
  JsFuture::from(ctx.decode_audio_data(&bytes)?)
    .await?
    .dyn_into()
}
pub struct Audio {
  ctx: Option<AudioContext>,
  buffers: Buffers,
  requested: HashSet<String>,
  pub prefs: V,
  music: Music,
  music_allowed: Rc<Cell<bool>>,
  music_level: Rc<Cell<f32>>,
  voice_generation: Rc<Cell<u32>>,
  effects: Vec<(Source, GainNode, String, f64)>,
  pub hidden: bool,
  pub quiet_until: f64,
  riichi_voice: Option<Rc<Cell<bool>>>,
  pending: Rc<Cell<usize>>,
  unlocked: bool,
  preview_voice: Option<String>,
}
impl Audio {
  pub fn new() -> Self {
    let mut prefs = json!({"music":true,"voices":true,"effects":true,"musicVolume":1.0,"effectsVolume":1.0,"voicesVolume":1.0});
    if let Some(raw) = storage().and_then(|s| s.get_item("skadi.audio").ok().flatten()) {
      if let Ok(saved) = serde_json::from_str::<V>(&raw) {
        for key in ["effects", "voices", "music"] {
          let source = if key == "voices" && saved[key].is_null() {
            "effects"
          } else {
            key
          };
          if saved[source].is_boolean() {
            prefs[key] = saved[source].clone();
          }
          if let Some(value) = saved[format!("{source}Volume")].as_f64() {
            prefs[format!("{key}Volume")] = json!(value.clamp(0., 1.));
          }
        }
      }
    }
    Self {
      prefs,
      ctx: AudioContext::new().ok(),
      buffers: Buffers::default(),
      requested: HashSet::new(),
      music: Rc::default(),
      music_allowed: Rc::new(Cell::new(false)),
      music_level: Rc::new(Cell::new(0.32)),
      voice_generation: Rc::default(),
      effects: vec![],
      hidden: false,
      quiet_until: 0.,
      riichi_voice: None,
      pending: Rc::default(),
      unlocked: false,
      preview_voice: None,
    }
  }
  pub fn track(&self) -> Option<String> {
    self
      .music
      .borrow()
      .as_ref()
      .map(|(name, _, _)| name.clone())
  }
  pub fn visibility(&mut self, hidden: bool) {
    self.hidden = hidden;
    if hidden {
      self.music_allowed.set(false);
    }
  }
  pub fn unlock(&mut self) {
    self.unlocked = true;
    if self.ctx.is_none() {
      self.ctx = AudioContext::new().ok();
    }
    if let Some(c) = &self.ctx {
      if c.state() == AudioContextState::Suspended {
        let _ = c.resume();
      }
    }
  }
  pub fn prepare(&mut self, s: &V, urls: &V) {
    if s["audioEnabled"] == false {
      return;
    }
    let game = s["currentMatchId"].is_string();
    if !game
      && !self.unlocked
      && self
        .ctx
        .as_ref()
        .is_none_or(|c| c.state() != AudioContextState::Running)
    {
      return;
    }
    let zen = s["zen"].yes();
    let prepare_music = !zen || self.level("music") > 0.;
    let mut load = |name: String| {
      let Some(ctx) = self.ctx.clone() else { return };
      let Some(url) = urls[format!("{name}.mp3")].as_str() else {
        return;
      };
      if !self.requested.insert(name.clone()) {
        return;
      }
      let out = self.buffers.clone();
      let pending = self.pending.clone();
      pending.set(pending.get() + 1);
      let url = url.to_owned();
      spawn_local(async move {
        if let Ok(buffer) = decode(&ctx, &url).await {
          out.borrow_mut().insert(name, buffer);
        }
        pending.set(pending.get() - 1);
      });
    };
    load("audio/click".into());
    if prepare_music {
      load(if game { "audio/game" } else { "audio/lobby" }.into());
      if game {
        load("audio/riichi".into());
      }
    }
    if game {
      for clip in ["win", "draw", "action", "tile", "dora", "select", "meld"] {
        load(format!("audio/{clip}"));
      }
      if s["profilesLoading"].yes() {
        return;
      }
      for player in s["players"].list() {
        let id = if zen {
          "male1"
        } else {
          player["character"].s().trim_end_matches("_bond")
        };
        for clip in ["chi", "pon", "kan", "riichi", "ron", "tsumo"] {
          load(format!("characters/{id}/{clip}"));
        }
      }
    }
  }
  pub fn loaded_urls(&self, urls: &V) -> Vec<String> {
    self
      .buffers
      .borrow()
      .keys()
      .filter_map(|name| urls[format!("{name}.mp3")].as_str().map(str::to_string))
      .collect()
  }
  pub fn ready(&self) -> bool {
    self.pending.get() == 0
  }
  pub fn adjust(&mut self, channel: &str, delta: i32) {
    let key = format!("{channel}Volume");
    if delta == 0 {
      self.prefs[channel] = json!(!self.prefs[channel].yes())
    } else {
      self.prefs[&key] =
        json!((self.prefs[&key].as_f64().unwrap_or(1.) + delta as f64 / 10.).clamp(0., 1.));
      self.prefs[channel] = json!(true);
    }
    self.preferences_changed();
  }
  pub fn set_volume(&mut self, channel: &str, value: f64) {
    self.prefs[format!("{channel}Volume")] = json!((value.clamp(0., 1.) * 100.).round() / 100.);
    self.preferences_changed();
  }
  fn preferences_changed(&self) {
    if let Some(store) = storage() {
      let _ = store.set_item("skadi.audio", &self.prefs.to_string());
    }
    self.apply_levels();
  }
  pub fn preview_levels(&mut self, music: bool, music_volume: f64, voice_volume: f64) {
    self.prefs["music"] = json!(music);
    self.prefs["musicVolume"] = json!(music_volume.clamp(0., 1.));
    self.prefs["voices"] = json!(true);
    self.prefs["voicesVolume"] = json!(voice_volume.clamp(0., 1.));
    self.apply_levels();
  }
  fn apply_levels(&self) {
    self.music_level.set(self.level("music"));
    if self.level("music") == 0. {
      self.music_allowed.set(false);
    }
    if let (Some((_, _, gain)), Some(ctx)) = (self.music.borrow().as_ref(), &self.ctx) {
      let _ = gain.gain().cancel_scheduled_values(ctx.current_time());
      gain.gain().set_value(self.level("music"));
    }
    for (_, gain, key, _) in &self.effects {
      gain.gain().set_value(self.level(key));
    }
  }
  fn level(&self, key: &str) -> f32 {
    if !self.prefs[key].yes() {
      return 0.;
    }
    self.prefs[format!("{key}Volume")].as_f64().unwrap_or(1.) as f32
      * if key == "music" { 0.32 } else { 0.65 }
  }
  fn source(&self, name: &str, key: &str) -> Option<(Source, GainNode, f64)> {
    let c = self.ctx.as_ref()?;
    if self.hidden || c.state() != AudioContextState::Running || self.level(key) == 0. {
      return None;
    }
    let buffers = self.buffers.borrow();
    let clip = buffers.get(name)?;
    let source = c.create_buffer_source().ok()?;
    let gain = c.create_gain().ok()?;
    source.set_buffer(Some(clip));
    gain.gain().set_value(self.level(key));
    source.connect_with_audio_node(&gain).ok()?;
    gain.connect_with_audio_node(&c.destination()).ok()?;
    Some((source, gain, clip.duration()))
  }
  pub fn cue(&mut self, name: &str) -> f64 {
    let voice = name.starts_with("characters/");
    let key = if voice { "voices" } else { "effects" };
    let path = if voice {
      name.to_owned()
    } else {
      format!("audio/{name}")
    };
    if let Some((source, gain, duration)) = self.source(&path, key) {
      let _ = source.start();
      self.effects.push((
        source,
        gain,
        key.into(),
        self.ctx.as_ref().unwrap().current_time() + duration,
      ));
      return duration * 1000.;
    }
    0.
  }
  pub fn declaration(&mut self, name: &str, first_riichi: bool, win: bool) {
    let duration = self.cue(name);
    if first_riichi {
      self.riichi_voice = Some(Rc::new(Cell::new(duration <= 0.)));
    }
    if first_riichi && duration > 0. {
      let ended = Rc::new(Cell::new(false));
      let completed = ended.clone();
      self
        .voice_generation
        .set(self.voice_generation.get().wrapping_add(1));
      let generation = self.voice_generation.clone();
      let expected = generation.get();
      let context = self.ctx.clone();
      let buffers = self.buffers.clone();
      let music = self.music.clone();
      let allowed = self.music_allowed.clone();
      let level = self.music_level.clone();
      let callback = wasm_bindgen::closure::Closure::once_into_js(move || {
        completed.set(true);
        if generation.get() != expected || !allowed.get() || level.get() == 0. {
          return;
        }
        // Voice completion is an audio event. Rendering may be throttled or
        // awaiting the GPU, so the music transition does not wait for rAF.
        let start = || -> Option<()> {
          let ctx = context.as_ref()?;
          if ctx.state() != AudioContextState::Running {
            return None;
          }
          let clip = buffers.borrow().get("audio/riichi")?.clone();
          let source = ctx.create_buffer_source().ok()?;
          let gain = ctx.create_gain().ok()?;
          source.set_buffer(Some(&clip));
          source.set_loop(true);
          gain.gain().set_value(level.get());
          source.connect_with_audio_node(&gain).ok()?;
          gain.connect_with_audio_node(&ctx.destination()).ok()?;
          source.start().ok()?;
          *music.borrow_mut() = Some(("audio/riichi".into(), source, gain));
          Some(())
        };
        let _ = start();
      });
      if let Some((source, _, _, _)) = self.effects.last() {
        web_sys::AudioScheduledSourceNode::set_onended(source, Some(callback.unchecked_ref()));
        self.riichi_voice = Some(ended);
      }
    }
    if win {
      // A win holds music until the next round, including its hand reveal.
      self.quiet_until = f64::INFINITY;
      self.music_allowed.set(false);
    }
  }
  pub fn preview_voice(&mut self, name: &str) {
    self.stop_effects();
    self.preview_voice = Some(name.into());
  }
  pub fn stop_effects(&mut self) {
    self.preview_voice = None;
    self
      .voice_generation
      .set(self.voice_generation.get().wrapping_add(1));
    self.riichi_voice = None;
    for (s, g, _, _) in self.effects.drain(..) {
      let _ = web_sys::AudioScheduledSourceNode::stop(&s);
      let _ = g.disconnect();
    }
  }
  pub fn tick(&mut self, s: &V, ms: f64) {
    if self.preview_voice.is_some()
      && !self.hidden
      && self.ready()
      && self
        .ctx
        .as_ref()
        .is_some_and(|ctx| ctx.state() == AudioContextState::Running)
    {
      if let Some(name) = self.preview_voice.take() {
        self.cue(&name);
      }
    }
    let Some(ctx) = self.ctx.as_ref() else { return };
    let now = ctx.current_time();
    self.effects.retain(|(_, _, _, end)| *end > now);
    let game = &s["currentGame"];
    let allowed = !self.hidden
      && self.level("music") > 0.
      && ms >= self.quiet_until
      && game["greeting"].is_null()
      && game["roundConfirmationScreen"].is_null()
      && game["sessionResult"].is_null();
    self.music_allowed.set(allowed);
    self.music_level.set(self.level("music"));
    let track = if !allowed || self.riichi_voice.as_ref().is_some_and(|ended| !ended.get()) {
      ""
    } else if s["currentMatchId"].is_null() {
      "audio/lobby"
    } else if self.riichi_voice.is_some()
      || s["currentRound"]["riichi"].list().iter().any(Data::yes)
    {
      "audio/riichi"
    } else {
      "audio/game"
    };
    if self
      .music
      .borrow()
      .as_ref()
      .is_some_and(|(key, _, _)| key == track)
    {
      return;
    }
    if let Some((_, source, gain)) = self.music.borrow_mut().take() {
      let end = now + if track.is_empty() { 0.5 } else { 0.8 };
      let _ = gain.gain().cancel_scheduled_values(now);
      let _ = gain.gain().set_value_at_time(gain.gain().value(), now);
      let _ = gain.gain().linear_ramp_to_value_at_time(0., end);
      let _ = web_sys::AudioScheduledSourceNode::stop_with_when(&source, end);
    }
    if !track.is_empty() {
      if let Some((source, gain, _)) = self.source(track, "music") {
        source.set_loop(true);
        if track != "audio/riichi" {
          let _ = gain.gain().set_value_at_time(0., now);
          let _ = gain
            .gain()
            .linear_ramp_to_value_at_time(self.level("music"), now + 1.5);
        }
        let _ = source.start();
        *self.music.borrow_mut() = Some((track.into(), source, gain));
      }
    }
  }
}
fn storage() -> Option<web_sys::Storage> {
  web_sys::window()?.local_storage().ok().flatten()
}
impl Drop for Audio {
  fn drop(&mut self) {
    self.music_allowed.set(false);
    self
      .voice_generation
      .set(self.voice_generation.get().wrapping_add(1));
    if let Some(c) = &self.ctx {
      let _ = c.close();
    }
  }
}
