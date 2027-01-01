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

pub use crate::kit::theme::*;
use crate::{
  assets::{surface, Assets},
  model::Data,
};
use js_sys::Function;
use serde::Serialize;
use serde_json::Value as V;
use std::cell::RefCell;
use std::collections::HashMap;
use wasm_bindgen::JsValue;
use web_sys::CanvasRenderingContext2d as C;
#[derive(Serialize, Clone, PartialEq)]
pub struct Hit {
  pub name: String,
  pub label: String,
  pub rect: Rect,
  pub clip: Option<Rect>,
  #[serde(skip)]
  pub player: Option<(usize, Option<Rect>)>,
}
impl Hit {
  pub fn contains(&self, x: f64, y: f64) -> bool {
    let [a, b, w, h] = self.rect;
    x >= a
      && x <= a + w
      && y >= b
      && y <= b + h
      && self
        .clip
        .is_none_or(|[u, v, w, h]| x >= u && x <= u + w && y >= v && y <= v + h)
  }
}
#[derive(Default)]
pub struct View {
  pub hint: crate::kit::tooltip::Hint,
  pub welcome: crate::welcome::Reveal,
  pub header: crate::header::Header,
  pub busy_action: String,
  pub now: f64,
  pub reduced: bool,
  pub header_was_active: bool,
  pub confirm_zen: bool,
  pub modal: String,
  pub scroll: usize,
  pub limit: usize,
  pub selected: String,
  pub profile_scroll: [usize; 3],
  pub text: String,
  pub editor_history: crate::kit::editor::History,
  pub editor_scroll: f64,
  pub message_scroll: usize,
  pub message_limit: usize,
  pub lobby_players_scroll: usize,
  pub lobby_players_limit: usize,
  pub editing: bool,
  pub read_only: bool,
  pub read_scroll: usize,
  pub read_limit: usize,
  pub expanded: bool,
  pub sidebar_from: f64,
  pub sidebar_since: f64,
  pub sidebar_animating: bool,
  pub hidden_seats: u8,
  pub avatar_motion: [[f64; 2]; 4],
  pub red: bool,
  pub focus: String,
  pub keyboard_focus: String,
  pub focus_reveal: bool,
  pub anchor: usize,
  pub caret: usize,
  pub pressed: String,
  pub zoom: f64,
  pub pan: [f64; 2],
  pub portrait_fit: Option<crate::portrait::Fit>,
  pub pointer: [f64; 2],
  pub hover: i32,
  pub remaining: i32,
  pub clock: V,
  pub controls_ready: bool,
  pub reconnecting: bool,
  pub choosing: String,
  pub connection: V,
  pub page: usize,
  pub results: crate::results::Results,
  pub result_focus: Option<(usize, String)>,
  pub session_since: f64,
  pub session_was_active: bool,
  pub reveal_until: f64,
  pub draw_was_visible: bool,
  pub revealed_centers: [Option<[f32; 3]>; 4],
  pub ready: bool,
  pub greeting_visible: bool,
  pub stickers: Vec<V>,
  pub sticker_epoch: u64,
  pub sticker_avatar_motion: [[f64; 2]; 4],
  pub sticker_ready_at: f64,
  pub stickers_open: bool,
  pub sticker_from: f64,
  pub sticker_since: f64,
  pub sticker_animating: bool,
  pub sticker_scroll: usize,
  pub sticker_limit: usize,
  pub preview: String,
}
pub struct Ui {
  pub c: C,
  pub hits: Vec<Hit>,
  pub hints: Vec<Hit>,
  pub(crate) popup: Option<crate::kit::tooltip::Popup>,
  pub(crate) placements: Vec<crate::placement_art::Badge>,
  pub scrollbars: HashMap<String, (crate::kit::scroll::Target, crate::kit::scroll::Scrollbar)>,
  pub scroll_areas: Vec<(Rect, crate::kit::scroll::Target, f64)>,
  pub available: Vec<V>,
  pub a: Assets,
  pub v: View,
  pub player_art: crate::player_art::Players,
  pub replay_wall: crate::replay_wall::Wall,
  pub controls: RefCell<Vec<V>>,
  pub panel_draws: RefCell<Vec<V>>,
  pub snow_surfaces: RefCell<Vec<crate::snow::Surface>>,
  pub snow_enabled: bool,
  pub hidden_controls: RefCell<Vec<V>>,
  pub(crate) inspect: bool,
  pub input_blocked: bool,
  pub content_ready: bool,
  pub(crate) last_button: String,
  pub groups: Vec<String>,
  pub clip: Option<Rect>,
  pub(crate) font_metrics: RefCell<HashMap<String, [f64; 2]>>,
  pub shop_tiles: HashMap<String, web_sys::HtmlCanvasElement>,
  translate: Function,
}
impl Ui {
  pub fn new(data: V, translate: Function) -> Self {
    let inspect = data["inspect"].yes();
    Self {
      c: surface(1280, 768),
      hits: vec![],
      hints: vec![],
      popup: None,
      placements: Vec::new(),
      scrollbars: HashMap::new(),
      scroll_areas: vec![],
      available: vec![],
      controls: RefCell::default(),
      panel_draws: RefCell::default(),
      snow_surfaces: RefCell::default(),
      snow_enabled: false,
      hidden_controls: RefCell::default(),
      inspect,
      input_blocked: false,
      content_ready: true,
      last_button: String::new(),
      groups: vec![],
      clip: None,
      font_metrics: RefCell::default(),
      shop_tiles: Default::default(),
      player_art: Default::default(),
      replay_wall: Default::default(),
      a: Assets::new(data),
      v: View {
        hint: crate::kit::tooltip::Hint::load(),
        hover: -1,
        avatar_motion: [[1.; 2]; 4],
        sticker_avatar_motion: [[1.; 2]; 4],
        remaining: -1,
        zoom: 1.,
        ..View::default()
      },
      translate,
    }
  }
  pub fn resize(&mut self, width: u32) {
    let w = width.clamp(1, 3840);
    self.c = surface(w, w * 3 / 5);
    let _ = self.c.scale(w as f64 / 1280., w as f64 / 1280.);
  }
  pub fn clear(&mut self) {
    self.popup = None;
    self.placements.clear();
    self.v.busy_action.clear();
    self.content_ready = true;
    self.player_art.visible = false;
    self.c.clear_rect(0., 0., 1280., 768.);
    self.clear_input();
    if self
      .controls
      .borrow()
      .iter()
      .any(|c| c["name"].s().starts_with("auto:") || c["name"].s().starts_with("hud-player-"))
    {
      *self.hidden_controls.borrow_mut() = self
        .controls
        .borrow()
        .iter()
        .filter(|c| {
          c["name"].s().starts_with("auto:")
            || c["name"] == "expand"
            || c["name"].s().starts_with("hud-player-")
        })
        .cloned()
        .map(|mut c| {
          c["alpha"] = 0.into();
          c["enabled"] = false.into();
          c
        })
        .collect();
    }
    self.controls.borrow_mut().clear();
    self.panel_draws.borrow_mut().clear();
    self.v.limit = 0;
    self.groups.clear();
    self.clip = None;
  }
  pub fn clear_input(&mut self) {
    self.snow_surfaces.borrow_mut().clear();
    self.hits.clear();
    self.hints.clear();
    self.scrollbars.clear();
    self.scroll_areas.clear();
  }
  pub fn unit(&self, value: f64) -> f64 {
    let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
    let pixels = value * ratio;
    let integer = pixels.round();
    // Applying layout rounding twice must not move an already aligned edge.
    if (pixels - integer).abs() < 1e-8 {
      integer / ratio
    } else {
      pixels.ceil() / ratio
    }
  }
  pub fn measure_rect(&self, rect: Rect) -> Rect {
    rect.map(|v| self.unit(v))
  }

  pub fn tr(&self, text: &str) -> String {
    if text.is_empty() {
      return String::new();
    }
    self
      .translate
      .call1(&JsValue::NULL, &JsValue::from_str(text))
      .ok()
      .and_then(|v| v.as_string())
      .unwrap_or_else(|| text.into())
  }
  pub fn format(&self, key: &str, args: &[&str]) -> String {
    let values: js_sys::Array = args.iter().map(|s| JsValue::from_str(s)).collect();
    self
      .translate
      .call2(&JsValue::NULL, &JsValue::from_str(key), &values)
      .ok()
      .and_then(|v| v.as_string())
      .unwrap_or_else(|| key.to_owned())
  }
  pub fn hit(&mut self, id: &str, label: &str, rect: Rect) {
    let rect = self.measure_rect(rect);
    if !id.is_empty() && !self.input_blocked && self.v.busy_action.is_empty() {
      if !self.controls.borrow().iter().any(|c| c["name"] == id) {
        self.record_control(
          id,
          if id == "compose" { "textbox" } else { "button" },
          label,
          rect,
          true,
        );
      }
      self.hits.push(Hit {
        name: id.into(),
        label: label.into(),
        rect,
        clip: self.clip,
        player: None,
      });
    }
  }
  /// Register an input target whose visible surface is painted separately.
  pub(crate) fn button_target(&mut self, id: &str, label: &str, rect: Rect) {
    self.record_control(id, "button", label, rect, true);
    self.hit(id, label, rect);
  }
  pub(crate) fn control(&self, name: &str, role: &str, label: &str, rect: Rect, enabled: bool) {
    // Collect real button geometry in production too, independently of optional
    // inspection. Tile picking rectangles and text editors are not snow ledges.
    if self.snow_enabled
      && matches!(role, "button" | "tab" | "radio" | "checkbox")
      && !name.starts_with("tile:")
      && self.c.global_alpha() > 0.2
    {
      let key = if name.is_empty() {
        format!("{}:{rect:?}", self.groups.join("/"))
      } else {
        format!("{}:{name}", self.groups.join("/"))
      };
      if let Some(surface) = crate::snow::Surface::new(key, self.measure_rect(rect), self.clip) {
        let mut surfaces = self.snow_surfaces.borrow_mut();
        if !surfaces.iter().any(|other| other.same_top(&surface)) {
          surfaces.push(surface);
        }
      }
    }
    self.record_control(name, role, label, rect, enabled);
  }
  fn record_control(&self, name: &str, role: &str, label: &str, rect: Rect, enabled: bool) {
    if !self.inspect {
      return;
    }
    self.controls.borrow_mut().push(serde_json::json!({
      "name": name, "role": role, "label": label, "text": "", "rect": self.measure_rect(rect),
      "enabled":enabled && !self.input_blocked && self.v.busy_action.is_empty(), "alpha":self.c.global_alpha(),"groups":self.groups,"clip":self.clip,
      "focused": !name.is_empty() && self.v.keyboard_focus == name,
      "pressed": !name.is_empty() && self.v.pressed == name,
    }));
    if role == "textbox" {
      if let Some(c) = self.controls.borrow_mut().last_mut() {
        c["value"] = self.v.text.clone().into();
        c["selection"] = serde_json::json!([
          self
            .v
            .text
            .chars()
            .take(self.v.anchor.min(self.v.caret))
            .map(char::len_utf16)
            .sum::<usize>(),
          self
            .v
            .text
            .chars()
            .take(self.v.anchor.max(self.v.caret))
            .map(char::len_utf16)
            .sum::<usize>()
        ]);
      }
    }
  }
  pub(crate) fn text_control(&self, label: &str, rect: Rect, size: f64, color: &str) {
    if !self.inspect {
      return;
    }
    self.controls.borrow_mut().push(serde_json::json!({
      "name":"", "role":"text", "label":label, "text":label, "rect":rect,
      "enabled":true,"alpha":self.c.global_alpha(),"fontFamily":"Alice Regular","renderedText":label,
      "fontSize":size,"color":color.to_uppercase(),"textAlign":self.c.text_align(),"groups":self.groups,"clip":self.clip,
    }));
  }
  pub fn accessible_label(&mut self, label: &str) {
    if let Some(c) = self
      .controls
      .borrow_mut()
      .iter_mut()
      .rev()
      .find(|c| c["role"] == "button" && c["name"] == self.last_button)
    {
      c["label"] = label.into();
    }
    if let Some(hit) = self
      .hits
      .iter_mut()
      .rev()
      .find(|hit| hit.name == self.last_button)
    {
      hit.label = label.into();
    }
  }
  pub fn tag(&self, name: &str) {
    if let Some(c) = self.controls.borrow_mut().last_mut() {
      if (name.ends_with("logo") || name == "menu-portrait") && c["role"] != "img" {
        return;
      }
      c["semanticName"] = name.into();
    }
  }
  pub fn region(&self, name: &str, label: &str, role: &str, rect: Rect) {
    self.control(name, role, &self.tr(label), rect, true);
  }
  pub fn reveal_keyboard_focus(&mut self) -> bool {
    let Some(hit) = self.hits.iter().find(|h| h.name == self.v.keyboard_focus) else {
      return false;
    };
    let Some(clip @ [_, top, _, height]) = hit.clip else {
      return false;
    };
    let pixel = 1280. / self.c.canvas().unwrap().width() as f64;
    let delta = if hit.rect[1] < top {
      hit.rect[1] - top - pixel
    } else if hit.rect[1] + hit.rect[3] > top + height {
      hit.rect[1] + hit.rect[3] - top - height + pixel
    } else {
      return false;
    };
    let (target, scale) = self
      .scroll_areas
      .iter()
      .rev()
      .find(|(area, _, _)| *area == clip)
      .map(|(_, target, scale)| (*target, *scale))
      .unwrap_or((crate::kit::scroll::Target::Page, 1.));
    let offset = self.scroll_offset(target);
    let next = if delta > 0. {
      (offset + delta / scale).ceil()
    } else {
      (offset + delta / scale).floor()
    }
    .clamp(0., self.scroll_maximum(target));
    let changed = next != offset;
    self.set_scroll_offset(target, next);
    changed
  }
  pub fn pick(&self, x: f64, y: f64) -> String {
    self
      .hits
      .iter()
      .rev()
      .find(|h| h.contains(x, y))
      .map(|h| h.name.clone())
      .unwrap_or_default()
  }

  pub fn mini(&mut self, id: i32, x: f64, y: f64, w: f64) {
    self.mini_colored(id, x, y, w, None);
  }
  pub fn mini_colored(&mut self, id: i32, x: f64, y: f64, w: f64, highlight: Option<&str>) {
    let [x, y, w, h] = self.measure_rect([x, y, w, w * crate::tile::ASPECT]);
    self.c.save();
    self.c.begin_path();
    let _ = self.c.round_rect_with_f64(
      x,
      y,
      w,
      h,
      w * (crate::tile::model_radius(&self.a.tile_model) / crate::tile::WIDTH) as f64,
    );
    self
      .c
      .set_fill_style_str(if id < 0 { "#c39559" } else { "#eee9e0" });
    self.c.fill();
    self.c.clip();
    if id >= 0 {
      let target = crate::tile::fit(
        id / 4,
        crate::tile::model_face_rect(&self.a.tile_model, [x, y, w, h]),
      );
      self.a.draw_value(&self.c, id, self.v.red, target);
    }
    if let Some(tint) = highlight {
      self.c.set_fill_style_str(tint);
      self.c.set_global_alpha(self.c.global_alpha() * 0.45);
      self.c.fill_rect(x, y, w, h);
    }
    self.c.restore();
  }

  pub fn language_popup(&mut self, s: &V) {
    self.shade();
    self.panel([140., 240., 1000., 264.], PANEL, LINE);
    self.region(
      "language-popup",
      "Language",
      "dialog",
      [140., 240., 1000., 264.],
    );
    self.left(&self.tr("Language"), [180., 264., 820., 56.], 38., TEXT);
    self.icon("close", "Close", "close.svg", 1050., 256., 72.);
    self.language_choices(s, [180., 344., 920., 100.], 1.);
  }

  fn language_choices(&mut self, s: &V, [left, y, available_width, height]: Rect, scale: f64) {
    self.region(
      "language",
      "Language",
      "radiogroup",
      [left, y, available_width, height],
    );
    self.groups.push("language".into());
    let width = (104. * scale).min((available_width - 7. * 16.) / 8.);
    let height = (width * 9. / 16.0_f64).round();
    for (i, (id, name)) in [
      ("en", "English"),
      ("ru", "Русский"),
      ("de", "Deutsch"),
      ("ko", "한국어"),
      ("jp", "日本語"),
      ("cn", "中文"),
      ("ema", "EMA"),
      ("be", "Беларуская"),
    ]
    .iter()
    .enumerate()
    {
      let x = left + i as f64 * (width + 16.);
      let selected = s["language"] == *id;
      let command = format!("language:{id}");
      let source = format!("flags/{id}.avif");
      self.radio_option(
        &command,
        name,
        [x, y, width, height],
        selected,
        true,
        |ui, border| {
          let rect = [
            x + border,
            y + border,
            width - border * 2.,
            height - border * 2.,
          ];
          if let Some(img) = ui.a.image(&source).cloned() {
            ui.control(&format!("language-image-{id}"), "img", "", rect, true);
            if ui.inspect {
              if let Some(c) = ui.controls.borrow_mut().last_mut() {
                c["source"] = img.src().into();
                c["naturalWidth"] = img.natural_width().into();
                c["naturalHeight"] = img.natural_height().into();
              }
            }
            let _ = ui
              .c
              .draw_image_with_html_image_element_and_sw_and_sh_and_dx_and_dy_and_dw_and_dh(
                &img, 0., 43., 192., 106., rect[0], rect[1], rect[2], rect[3],
              );
          }
        },
      );
      self.text(
        &id.to_uppercase(),
        [x, y + height + 8., width, 32.],
        20.,
        if selected { GOLD } else { TEXT },
      );
      self.tag(&format!("language-name-{id}"));
    }
    self.groups.pop();
  }

  fn settings_section(&mut self, id: &str, label: &str, [x, y, width, height]: Rect) {
    self.region(id, label, "group", [x, y, width, height]);
    self.groups.push(id.into());
    self.left(&self.tr(label), [x, y, width, 32.], 24., GOLD);
    self.tag(&format!("{id}-title"));
    if let Some(control) = self.controls.borrow_mut().last_mut() {
      control["role"] = "heading".into();
    }
  }

  pub fn settings(&mut self, s: &V, prefs: &V, seasonal: [&crate::seasonal_settings::Settings; 2]) {
    self.shade();
    let allow_zen = s["currentMatchId"].is_null();
    let allow_controls = s["replay"].is_null() && !s["watching"].yes();
    let controls_height = if allow_controls { 112. } else { 0. };
    let left_height: f64 = if allow_zen { 472. } else { 360. } + controls_height;
    let right_height = if s["logoutAvailable"].yes() {
      648.
    } else {
      584.
    };
    let height = left_height.max(right_height) + 32.;
    let top = (768. - height) / 2.;
    let panel = [60., top, 1100., height];
    let left = 92.;
    let width = 648.;
    self.region(
      "game-settings-screen",
      "Game settings",
      "dialog",
      [0., 0., 1280., 768.],
    );
    self.groups.push("game-settings-screen".into());
    self.panel(panel, PANEL, LINE);
    self.region("game-settings-panel", "", "presentation", panel);
    self.icon(
      "close",
      "Close settings",
      "close.svg",
      1190.,
      top - 10.,
      72.,
    );
    self.tag("game-settings-close-icon");
    self.tag_button("game-settings-close");
    self.settings_section(
      "settings-audio",
      "Sounds & music",
      [left, top + 24., width, 200.],
    );
    for (i, (key, label)) in [
      ("music", "Music"),
      ("effects", "Effects"),
      ("voices", "Character voices"),
    ]
    .iter()
    .enumerate()
    {
      let y = top + 64. + i as f64 * 56.;
      let level = prefs[format!("{key}Volume")].as_f64().unwrap_or(1.);
      let enabled = prefs[*key].yes();
      let title = self.format(
        if enabled { "%1: on" } else { "%1: off" },
        &[&self.tr(label)],
      );
      self.c.save();
      self.btn(
        &format!("sound:{key}:0"),
        &title,
        [left, y, 320., 48.],
        enabled,
      );
      self.tag(&format!("audio-{key}"));
      self.input_blocked = false;
      self.c.restore();
      self.c.save();
      if !enabled {
        self.c.set_global_alpha(0.45);
      }
      self.value_slider(
        &format!("volume:{key}"),
        &format!("audio-{key}-volume"),
        &self.format("%1 volume", &[&self.tr(label)]),
        [left + 344., y, width - 344., 48.],
        crate::kit::ValueRange {
          minimum: 0.,
          maximum: 1.,
        },
        level,
        false,
        enabled,
      );
      self.c.restore();
    }
    self.groups.pop();
    if allow_controls {
      self.settings_section(
        "settings-controls",
        "Skip & tsumogiri",
        [left, top + 248., width, 88.],
      );
      for (i, (key, label)) in [
        ("rightClick", "Right-click"),
        ("doubleClick", "Double-click"),
      ]
      .iter()
      .enumerate()
      {
        let id = format!("input:{key}");
        let checked = s["input"][*key] != false;
        let option_width = (width - 16.) / 2.;
        let x = left + i as f64 * (option_width + 16.);
        self.checkbox_button(
          &id,
          &self.tr(label),
          [x, top + 288., option_width, 48.],
          checked,
        );
      }
      self.groups.pop();
    }
    self.settings_section(
      "settings-language",
      "Language",
      [left, top + 248. + controls_height, width, 112.],
    );
    self.language_choices(s, [left, top + 288. + controls_height, width, 72.], 0.5);
    self.groups.pop();
    let right = 772.;
    let right_width = 356.;
    self.settings_section(
      "settings-tile-artwork",
      "Tile artwork",
      [right, top + 24., right_width, 176.],
    );
    for (index, (id, label)) in [
      ("original", "Warl0ckNet S"),
      ("warlock", "Warl0ckNet"),
      ("aligned", "FluffyStuff"),
    ]
    .into_iter()
    .enumerate()
    {
      let label = self.tr(label);
      let rect = [right, top + 64. + index as f64 * 48., 212., 40.];
      self.radio_option(
        &format!("tileArtwork:{id}"),
        &label,
        rect,
        crate::tile::artwork(s) == id,
        true,
        |ui, _| ui.text(&label, rect, 22., TEXT),
      );
    }
    let preview_height = 128. / crate::tile_preview::ASPECT_RATIO as f64;
    let preview_rect = [
      right + 228.,
      top + 64. + (136. - preview_height) / 2.,
      128.,
      preview_height,
    ];
    self.region("tile-settings-preview", "Tile preview", "img", preview_rect);
    if let Some(control) = self.controls.borrow_mut().last_mut() {
      control["metadata"] = serde_json::json!({"key":self.a.tile_preview_key,"tileId":72,"tileCount":1,"renderer":"table"});
    }
    if let Some(preview) = &self.a.tile_preview {
      let _ = self.c.draw_image_with_html_canvas_element_and_dw_and_dh(
        preview,
        preview_rect[0],
        preview_rect[1],
        preview_rect[2],
        preview_rect[3],
      );
    }
    self.groups.pop();
    self.settings_section(
      "settings-tile-model",
      "Tile model",
      [right, top + 224., right_width, 88.],
    );
    for (index, (id, label)) in [("rounded", "Rounded"), ("sharp", "Sharp")]
      .into_iter()
      .enumerate()
    {
      let label = self.tr(label);
      let rect = [right + index as f64 * 186., top + 264., 170., 48.];
      self.radio_option(
        &format!("tileModel:{id}"),
        &label,
        rect,
        crate::tile::model(s) == id,
        true,
        |ui, _| ui.text(&label, rect, 22., TEXT),
      );
    }
    self.groups.pop();
    self.settings_section(
      "settings-sloppy-discard",
      "Sloppy discard",
      [right, top + 336., right_width, 88.],
    );
    for (index, (id, label, enabled)) in [("on", "On", true), ("off", "Off", false)]
      .into_iter()
      .enumerate()
    {
      let label = self.tr(label);
      let rect = [right + index as f64 * 186., top + 376., 170., 48.];
      self.radio_option(
        &format!("sloppyDiscard:{id}"),
        &label,
        rect,
        crate::tile::sloppy(s) == enabled,
        true,
        |ui, _| ui.text(&label, rect, 22., TEXT),
      );
    }
    self.groups.pop();
    if allow_zen {
      self.settings_section(
        "settings-other",
        "Other",
        [left, top + 384. + controls_height, width, 88.],
      );
      self.btn(
        "zen",
        &self.tr("Zen mode"),
        [left, top + 424. + controls_height, 240., 48.],
        s["zen"].yes(),
      );
      if let Some(option) = seasonal.into_iter().find(|option| option.available) {
        self.checkbox_button(
          option.kind.command(),
          &self.tr(option.kind.label()),
          [left + 264., top + 424. + controls_height, width - 264., 48.],
          option.enabled,
        );
      }
      self.groups.pop();
    }
    self.checkbox_button(
      "tileLabels",
      &self.tr("Numbers and letters"),
      [right, top + 472., right_width, 48.],
      s["tileLabels"].yes(),
    );
    self.checkbox_button(
      "helpPopups",
      &self.tr("Help popups"),
      [right, top + 536., right_width, 48.],
      self.v.hint.enabled(),
    );
    if s["logoutAvailable"].yes() {
      self.button("logout", "Log out", [right, top + 600., right_width, 48.]);
      self.tag_button("account-logout");
    }
    self.groups.pop();
    if self.v.confirm_zen {
      self.shade();
      self.panel(panel, PANEL, LINE);
      self.region(
        "zen-reload-confirmation",
        "Reload to change Zen mode?",
        "dialog",
        panel,
      );
      self.label(
        "Reload to change Zen mode?",
        [240., 200., 800., 56.],
        32.,
        TEXT,
      );
      self.label(
        "Changing Zen mode requires reloading the page.",
        [240., 272., 800., 72.],
        24.,
        TEXT,
      );
      self.button("zen-cancel", "Cancel", [572., 384., 220., 48.]);
      self.button("zen-reload", "Reload", [820., 384., 220., 48.]);
    }
  }
}

impl Ui {
  pub fn portrait_viewer(&mut self) {
    self.shade();
    self.fill([0., 0., 1280., 768.], "rgba(12,9,20,0.94)");
    self.region(
      "portrait-viewer",
      "View outfit",
      "dialog",
      [0., 0., 1280., 768.],
    );
    let id = self.v.preview.clone();
    let f = &self.a.data["frames"][&id];
    let natural = [f["width"].n().max(1) as f64, f["height"].n().max(1) as f64];
    let minimum = (768. / natural[1]).min(1.5);
    self.v.zoom = self.v.zoom.clamp(minimum, 1.5);
    let [width, height] = natural.map(|v| v * self.v.zoom);
    let visible = [width.min(1280.), height.min(768.)];
    let area = (width * height * 0.25).min(visible[0] * visible[1]);
    let fraction = (area / (visible[0] * visible[1])).sqrt();
    for axis in 0..2 {
      let size = [width, height][axis];
      let viewport = [1280., 768.][axis];
      let required = visible[axis] * fraction;
      self.v.pan[axis] = self.v.pan[axis].clamp(required - size, viewport - required);
    }
    self.named_image(
      &format!("characters/{id}.avif"),
      "portrait-viewer-art",
      [self.v.pan[0], self.v.pan[1], width, height],
    );
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["metadata"] = serde_json::json!({"characterId":id});
    }
    self.value_slider(
      "portrait-zoom",
      "portrait-viewer-zoom-slider",
      "Outfit zoom",
      [24., 200., 48., 320.],
      crate::kit::ValueRange {
        minimum,
        maximum: 1.5,
      },
      self.v.portrait_fit.map_or(self.v.zoom, |fit| fit.zoom),
      true,
      true,
    );
    self.text(
      &format!("{}%", (self.v.zoom * 100.).round() as i32),
      [16., 520., 64., 48.],
      20.,
      TEXT,
    );
    self.icon("close", "Close portrait", "close.svg", 1184., 24., 72.);
    self.tag("portrait-viewer-close-icon");
    self.tag_button("portrait-viewer-close");
  }
}

impl Ui {
  pub fn tag_button(&self, name: &str) {
    if let Some(c) = self
      .controls
      .borrow_mut()
      .iter_mut()
      .rev()
      .find(|c| c["role"] == "button")
    {
      c["semanticName"] = name.into();
    }
  }
}

impl View {
  pub fn sticker_slide(&self) -> f64 {
    let target = if self.stickers_open { 1. } else { 0. };
    if !self.sticker_animating || self.reduced {
      return target;
    }
    let t = ((self.now - self.sticker_since) / 200.).clamp(0., 1.);
    self.sticker_from + (target - self.sticker_from) * (1. - (1. - t).powi(3))
  }
  pub fn set_stickers_open(&mut self, open: bool) {
    if open == self.stickers_open {
      return;
    }
    self.sticker_from = self.sticker_slide();
    self.sticker_since = self.now;
    self.stickers_open = open;
    self.sticker_animating = !self.reduced;
  }

  pub fn sidebar_width(&self) -> f64 {
    let target = if self.expanded { 312. } else { 64. };
    if !self.sidebar_animating {
      return target;
    }
    let t = ((self.now - self.sidebar_since) / 200.).clamp(0., 1.);
    self.sidebar_from + (target - self.sidebar_from) * (1. - (1. - t).powi(3))
  }
}
