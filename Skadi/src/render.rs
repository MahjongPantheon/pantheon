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

use crate::{
  assets::Assets,
  declarations::{self, TITLES},
  model::{self, Data},
  Cut,
};
use serde_json::Value as V;
use wasm_bindgen::{JsCast, JsValue};
use web_sys::{HtmlCanvasElement, WebGl2RenderingContext as Gl, WebGlProgram, WebGlTexture};

/// Uniform locations belong to one linked program/context. Query each once;
/// WebGL lookups in every draw can serialize the browser and GPU command stream.
pub(crate) struct Program {
  raw: WebGlProgram,
  locations:
    std::cell::RefCell<std::collections::HashMap<String, Option<web_sys::WebGlUniformLocation>>>,
}
impl std::ops::Deref for Program {
  type Target = WebGlProgram;
  fn deref(&self) -> &Self::Target {
    &self.raw
  }
}
impl Program {
  pub fn location(&self, gl: &Gl, name: &str) -> Option<web_sys::WebGlUniformLocation> {
    if let Some(location) = self.locations.borrow().get(name) {
      return location.clone();
    }
    let location = gl.get_uniform_location(&self.raw, name);
    self
      .locations
      .borrow_mut()
      .insert(name.into(), location.clone());
    location
  }
}

pub(crate) fn program(gl: &Gl, vs: &str, fs: &str) -> Result<Program, JsValue> {
  let p = gl.create_program().ok_or("WebGL program")?;
  for (kind, source) in [(Gl::VERTEX_SHADER, vs), (Gl::FRAGMENT_SHADER, fs)] {
    let shader = gl.create_shader(kind).ok_or("WebGL shader")?;
    gl.shader_source(&shader, source);
    gl.compile_shader(&shader);
    if gl.get_shader_parameter(&shader, Gl::COMPILE_STATUS) != true {
      return Err(gl.get_shader_info_log(&shader).unwrap_or_default().into());
    }
    gl.attach_shader(&p, &shader);
    gl.delete_shader(Some(&shader));
  }
  gl.link_program(&p);
  if gl.get_program_parameter(&p, Gl::LINK_STATUS) != true {
    return Err(gl.get_program_info_log(&p).unwrap_or_default().into());
  }
  Ok(Program {
    raw: p,
    locations: Default::default(),
  })
}

pub(crate) fn texture(gl: &Gl) -> Result<WebGlTexture, JsValue> {
  let tex = gl.create_texture().ok_or("WebGL texture")?;
  gl.bind_texture(Gl::TEXTURE_2D, Some(&tex));
  for (p, v) in [
    (Gl::TEXTURE_MIN_FILTER, Gl::LINEAR),
    (Gl::TEXTURE_MAG_FILTER, Gl::LINEAR),
    (Gl::TEXTURE_WRAP_S, Gl::CLAMP_TO_EDGE),
    (Gl::TEXTURE_WRAP_T, Gl::CLAMP_TO_EDGE),
  ] {
    gl.tex_parameteri(Gl::TEXTURE_2D, p, v as i32);
  }
  Ok(tex)
}
pub struct Pose {
  pub revealing: bool,
  pub now: f64,
  pub drag: Option<(i32, f32, f32)>,
}
#[derive(serde::Serialize)]
struct TitleDraw {
  row: f32,
  opacity: f32,
  rect: [f32; 4],
}
pub struct Renderer {
  gl: Gl,
  maximum_texture_size: f64,
  quad: Program,
  ripple_program: Program,
  ripple_draws: usize,
  pub snow: Option<crate::snow_render::Painter>,
  snow_failed: bool,
  pub interface: crate::crossfade::Crossfade,
  pub overlay_alpha: f32,
  help: Option<HelpSurface>,
  help_visible: bool,
  help_alpha: f32,
  help_fade: crate::kit::tooltip::Fade,
  help_uploads: usize,
  placements: Option<crate::placement_art::Art>,
  placement_uploads: usize,
  greeting_ui: WebGlTexture,
  pub greeting: crate::greeting::Greeting,
  pub loading: crate::loading_art::LoadingArt,
  pub cut_blur: crate::cut_in_blur::Blur,
  actors: [Option<(String, WebGlTexture, [f32; 2])>; 4],
  actor_canvases: [Option<HtmlCanvasElement>; 4],
  actor_info: [V; 4],
  actor_keys: [String; 4],
  players: [Option<(u64, WebGlTexture)>; 4],
  stickers: crate::sticker_art::Stickers,
  last_hand_art: Option<WebGlTexture>,
  titles: [Option<(WebGlTexture, f32)>; 7],
  title_atlas: Option<WebGlTexture>,
  title_canvas: Option<web_sys::CanvasRenderingContext2d>,
  title_scale: f64,
  title_draws: std::cell::RefCell<Vec<TitleDraw>>,
  actor_uploads: [usize; 4],
  title_uploads: usize,
  pub world: crate::world::World,
  pub menu: crate::menu_art::MenuArt,
  pub reward: crate::reward_art::RewardArt,
  pub shop_preview: crate::shop_preview::Preview,
}
struct HelpSurface {
  popup: crate::kit::tooltip::Popup,
  canvas: web_sys::CanvasRenderingContext2d,
  texture: WebGlTexture,
}
impl Drop for Renderer {
  fn drop(&mut self) {
    if let Some(surface) = self.help.take() {
      self.gl.delete_texture(Some(&surface.texture));
    }
    if let Some(texture) = self.last_hand_art.take() {
      self.gl.delete_texture(Some(&texture));
    }
  }
}
impl Renderer {
  pub fn new(canvas: &HtmlCanvasElement) -> Result<Self, JsValue> {
    let gl: Gl = canvas
      .get_context("webgl2")?
      .ok_or("Skadi Rust requires WebGL 2")?
      .dyn_into()?;
    gl.blend_func_separate(
      Gl::SRC_ALPHA,
      Gl::ONE_MINUS_SRC_ALPHA,
      Gl::ONE,
      Gl::ONE_MINUS_SRC_ALPHA,
    );
    let world = crate::world::World::new(&gl)?;
    let quad = program(&gl, include_str!("quad.vert"), include_str!("quad.frag"))?;
    let ripple_program = program(&gl, include_str!("quad.vert"), include_str!("ripples.frag"))?;
    let interface = crate::crossfade::Crossfade::new(&gl)?;
    let greeting_ui = texture(&gl)?;
    let menu = crate::menu_art::MenuArt::new(&gl);
    let reward = crate::reward_art::RewardArt::new(&gl)?;
    let shop_preview = crate::shop_preview::Preview::new(&gl)?;
    let loading = crate::loading_art::LoadingArt::new(&gl);
    let greeting = crate::greeting::Greeting::new(&gl)?;
    let cut_blur = crate::cut_in_blur::Blur::new(&gl)?;
    let maximum_texture_size = gl
      .get_parameter(Gl::MAX_TEXTURE_SIZE)
      .ok()
      .and_then(|v| v.as_f64())
      .unwrap_or(4096.);
    Ok(Self {
      gl,
      maximum_texture_size,
      world,
      quad,
      ripple_program,
      ripple_draws: 0,
      shop_preview,
      snow: None,
      snow_failed: false,
      interface,
      overlay_alpha: 1.,
      help: None,
      help_visible: false,
      help_alpha: 0.,
      help_fade: Default::default(),
      help_uploads: 0,
      placements: None,
      placement_uploads: 0,
      greeting_ui,
      menu,
      reward,
      loading,
      cut_blur,
      greeting,
      actors: Default::default(),
      actor_canvases: Default::default(),
      actor_info: Default::default(),
      actor_keys: Default::default(),
      players: Default::default(),
      stickers: Default::default(),
      last_hand_art: None,
      titles: Default::default(),
      title_atlas: None,
      title_canvas: None,
      title_scale: 0.,
      title_draws: Default::default(),
      actor_uploads: [0; 4],
      title_uploads: 0,
    })
  }
  fn upload(&self, tex: &WebGlTexture, canvas: &HtmlCanvasElement) {
    let g = &self.gl;
    g.bind_texture(Gl::TEXTURE_2D, Some(tex));
    let _ = g.tex_image_2d_with_u32_and_u32_and_html_canvas_element(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      canvas,
    );
  }
  fn sprite(&self, tex: &WebGlTexture, rect: [f32; 4], layer: i32, alpha: f32) {
    self.sprite_crop(tex, rect, layer, alpha, [0., 0., 1., 1.]);
  }
  fn sprite_crop(
    &self,
    tex: &WebGlTexture,
    rect: [f32; 4],
    layer: i32,
    alpha: f32,
    crop: [f32; 4],
  ) {
    let g = &self.gl;
    g.bind_vertex_array(None);
    g.disable(Gl::DEPTH_TEST);
    g.enable(Gl::BLEND);
    g.use_program(Some(&self.quad));
    g.bind_texture(Gl::TEXTURE_2D, Some(tex));
    let loc = |s| self.quad.location(g, s);
    g.uniform4fv_with_f32_array(loc("rect").as_ref(), &rect);
    g.uniform1i(loc("layer").as_ref(), layer);
    g.uniform1f(loc("opacity").as_ref(), alpha);
    g.uniform4fv_with_f32_array(loc("crop").as_ref(), &crop);
    g.uniform1f(loc("row").as_ref(), crop[1]);
    if layer == 5 {
      self.title_draws.borrow_mut().push(TitleDraw {
        row: crop[1],
        opacity: alpha,
        rect,
      });
    }
    g.draw_arrays(Gl::TRIANGLE_STRIP, 0, 4);
  }
  pub fn start(&self) {
    self.title_draws.borrow_mut().clear();
    let g = &self.gl;
    g.viewport(0, 0, g.drawing_buffer_width(), g.drawing_buffer_height());
    g.depth_mask(true);
    g.clear_color(23. / 255., 16. / 255., 33. / 255., 1.);
    g.clear(Gl::COLOR_BUFFER_BIT | Gl::DEPTH_BUFFER_BIT);
  }
  pub fn menu_art(&self, now: f64) {
    for quad in self.menu.quads(now) {
      self.sprite(&quad.texture, quad.rect, quad.layer, quad.alpha);
    }
    self.reward.render(now);
    for draw in self.shop_preview.draws(now, true) {
      self.sprite_crop(&draw.texture, draw.rect, draw.layer, draw.alpha, draw.crop);
    }
  }
  pub fn prepare_shop_preview(
    &mut self,
    ui: &mut crate::ui::Ui,
    state: &V,
    now: f64,
    reduced: bool,
  ) {
    let viewport = ui.measure_rect(crate::shop_preview::VIEWPORT);
    let Some(art) =
      self
        .shop_preview
        .prepare(&mut ui.a, state, &ui.v.preview, viewport, now, reduced)
    else {
      return;
    };
    self.gl.bind_framebuffer(Gl::FRAMEBUFFER, None);
    self.gl.viewport(
      0,
      0,
      self.gl.drawing_buffer_width(),
      self.gl.drawing_buffer_height(),
    );
    // Freeze the visible blend when selections change rapidly, excluding the
    // spinner. Two opaque prepared rectangles also crossfade letterbox areas.
    let outgoing = if self.shop_preview.has_image() && !reduced {
      for draw in self.shop_preview.draws(now, false) {
        self.sprite_crop(&draw.texture, draw.rect, draw.layer, draw.alpha, draw.crop);
      }
      self.shop_preview.capture().ok()
    } else {
      None
    };
    for draw in [self.shop_preview.panel(), self.shop_preview.incoming(&art)] {
      self.sprite_crop(&draw.texture, draw.rect, draw.layer, draw.alpha, draw.crop);
    }
    match self.shop_preview.capture() {
      Ok(prepared) => self
        .shop_preview
        .replace(&mut ui.a, art, outgoing, prepared, now),
      Err(_) => {
        self.gl.delete_texture(Some(&art.texture));
        if let Some(texture) = outgoing {
          self.gl.delete_texture(Some(&texture));
        }
      }
    }
  }
  pub fn surface_colors(&mut self, a: &mut Assets) -> Result<V, JsValue> {
    self.world.surface_colors(&self.gl, a)
  }
  pub fn prepare_tile_preview(&self, assets: &mut Assets, state: &V) {
    let _ = crate::tile_preview::prepare(&self.gl, &self.world, assets, state);
  }
  pub fn prepare_models(&mut self, assets: &Assets) -> bool {
    self.world.install_model(&self.gl, assets)
  }
  pub fn overlay(
    &mut self,
    canvas: Option<&HtmlCanvasElement>,
    key: String,
    now: f64,
    reduced: bool,
  ) {
    if let Some(c) = canvas {
      self.interface.upload(c, key, now, reduced);
    }
    self.interface.render(now, self.overlay_alpha);
  }
  pub fn overlay_regions(
    &mut self,
    canvas: &HtmlCanvasElement,
    regions: &[crate::ui::Rect],
    now: f64,
  ) {
    self.interface.patch(canvas, regions);
    self.interface.render(now, self.overlay_alpha);
  }
  /// A retained, short transparent band is composited after every other layer.
  pub fn help(&mut self, ui: &mut crate::ui::Ui, allowed: bool, now: f64, reduced: bool) {
    self
      .help_fade
      .target(allowed && ui.popup.is_some(), now, reduced);
    let opacity = self.help_fade.frame(now, reduced);
    self.help_alpha = if allowed { opacity } else { 0. };
    self.help_visible = self.help_alpha > 0.;
    if let Some(popup) = ui.popup.as_ref().filter(|_| allowed) {
      let width = ui.c.canvas().unwrap().width();
      let ratio = width as f64 / 1280.;
      if self.help.as_ref().is_none_or(|surface| {
        &surface.popup != popup || surface.canvas.canvas().unwrap().width() != width
      }) {
        let popup = popup.clone();
        let mut surface = match self.help.take() {
          Some(surface) => surface,
          None => {
            let Ok(texture) = texture(&self.gl) else {
              return;
            };
            HelpSurface {
              popup: popup.clone(),
              canvas: crate::assets::surface(1, 1),
              texture,
            }
          }
        };
        let height = (popup.rect[3] * ratio).ceil() as u32;
        if surface.canvas.canvas().unwrap().width() != width
          || surface.canvas.canvas().unwrap().height() != height
        {
          surface.canvas = crate::assets::surface(width, height);
        }
        let _ = surface.canvas.set_transform(1., 0., 0., 1., 0., 0.);
        surface
          .canvas
          .clear_rect(0., 0., width as f64, height as f64);
        let _ = surface
          .canvas
          .set_transform(ratio, 0., 0., ratio, 0., -popup.rect[1] * ratio);
        let backdrop = std::mem::replace(&mut ui.c, surface.canvas.clone());
        let seasonal = ui.snow_enabled;
        // Help does not provide collision surfaces for snow or petals.
        ui.snow_enabled = false;
        ui.paint_hint_surface(&popup);
        ui.snow_enabled = seasonal;
        ui.c = backdrop;
        self.gl.active_texture(Gl::TEXTURE0);
        self.upload(&surface.texture, &surface.canvas.canvas().unwrap());
        surface.popup = popup;
        self.help = Some(surface);
        self.help_uploads += 1;
      }
    }
    if let Some(surface) = self.help.as_ref().filter(|_| self.help_visible) {
      self.gl.active_texture(Gl::TEXTURE0);
      self.sprite(
        &surface.texture,
        [
          0.,
          surface.popup.rect[1] as f32,
          1280.,
          surface.popup.rect[3] as f32,
        ],
        0,
        self.help_alpha,
      );
      if !ui
        .controls
        .borrow()
        .iter()
        .any(|control| control["name"] == "control-hint")
      {
        ui.region(
          "control-hint",
          &surface.popup.label,
          "tooltip",
          surface.popup.rect,
        );
      }
    }
    let mut controls = ui.controls.borrow_mut();
    for control in controls.iter_mut().filter(|control| {
      control["name"] == "control-hint" || control["semanticName"] == "control-hint-text"
    }) {
      control["alpha"] = self.help_alpha.into();
    }
  }
  pub fn help_active(&self, now: f64, reduced: bool) -> bool {
    self.help_fade.active(now, reduced)
  }
  pub fn help_state(&self) -> V {
    serde_json::json!({
      "visible": self.help_visible,
      "opacity": self.help_alpha,
      "uploads": self.help_uploads,
      "rect": self.help.as_ref().map(|surface| surface.popup.rect),
      "size": self.help.as_ref().map(|surface| {
        let canvas = surface.canvas.canvas().unwrap();
        [canvas.width(), canvas.height()]
      }),
    })
  }
  pub fn placements(&mut self, ui: &mut crate::ui::Ui, now: f64, allowed: bool) {
    if ui.placements.is_empty() {
      return;
    }
    let width = ui.c.canvas().unwrap().width();
    if self
      .placements
      .as_ref()
      .is_none_or(|art| art.width != width)
    {
      let Ok(art) = crate::placement_art::Art::prepare(&self.gl, ui) else {
        return;
      };
      self.placements = Some(art);
      self.placement_uploads += 1;
    }
    let art = self.placements.as_ref().unwrap();
    let visible = allowed && ui.v.modal.is_empty() && !ui.v.reconnecting && !ui.v.greeting_visible;
    let mut controls = ui.controls.borrow_mut();
    for badge in &ui.placements {
      let opacity = if visible {
        ui.v.results.place_alpha(badge.place, now, ui.v.reduced)
      } else {
        0.
      };
      if opacity > 0. {
        self.gl.active_texture(Gl::TEXTURE0);
        self.sprite_crop(
          &art.texture,
          badge.rect.map(|value| value as f32),
          0,
          opacity * self.overlay_alpha,
          [(badge.place - 1) as f32 / 4., 0., 0.25, 1.],
        );
      }
      if let Some(record) = controls
        .iter_mut()
        .find(|record| record["name"] == badge.name)
      {
        record["alpha"] = opacity.into();
      }
    }
  }
  pub fn snow(
    &mut self,
    snow: &mut crate::snow::Snow,
    kind: crate::seasonal_settings::Kind,
    now: f64,
  ) {
    let vertices = snow.vertices();
    if vertices.is_empty() || self.snow_failed {
      return;
    }
    if self.snow.is_none() {
      match crate::snow_render::Painter::new(&self.gl) {
        Ok(painter) => self.snow = Some(painter),
        Err(error) => {
          self.snow_failed = true;
          web_sys::console::warn_1(&error);
        }
      }
    }
    if let Some(painter) = &mut self.snow {
      painter.draw(vertices, kind, now);
    }
  }
  pub fn players(&mut self, ui: &crate::ui::Ui, state: &V) {
    if !ui.player_art.visible {
      return;
    }
    let [left, top, zoom] = crate::replay_wall::viewport(state);
    for (side, group) in ui.player_art.groups.iter().enumerate() {
      let Some(group) = group else {
        continue;
      };
      if self.players[side]
        .as_ref()
        .is_none_or(|(version, _)| *version != group.version)
      {
        if let Ok(tex) = texture(&self.gl) {
          self.upload(&tex, &group.canvas);
          if let Some((_, old)) = self.players[side].replace((group.version, tex)) {
            self.gl.delete_texture(Some(&old));
          }
        }
      }
      let [scale, alpha] = ui.avatar_pose(state, side);
      if alpha <= 0. {
        continue;
      }
      let [x, y, w, h] = group.rect;
      let [ox, oy] = crate::player_art::origin(ui, side);
      if let Some((_, tex)) = &self.players[side] {
        self.sprite(
          tex,
          [
            (left + (ox + (x - ox) * scale) * zoom) as f32,
            (top + (oy + (y - oy) * scale) * zoom) as f32,
            (w * scale * zoom) as f32,
            (h * scale * zoom) as f32,
          ],
          0,
          alpha as f32 * self.overlay_alpha,
        );
      }
    }
  }
  pub fn sticker_quads(
    &mut self,
    ui: &mut crate::ui::Ui,
    state: &V,
    now: f64,
    reduced: bool,
  ) -> Vec<crate::menu_art::Quad> {
    self.stickers.quads(&self.gl, ui, state, now, reduced)
  }
  pub fn stickers(&mut self, quads: Vec<crate::menu_art::Quad>) {
    for quad in quads {
      self.sprite(
        &quad.texture,
        quad.rect,
        quad.layer,
        quad.alpha * self.overlay_alpha,
      );
    }
  }
  pub fn prepare_last_hand(&mut self, a: &Assets) {
    if self.last_hand_art.is_some() {
      return;
    }
    let Some(image) = a.avatar("last_hand_announcement.svg") else {
      return;
    };
    let Ok(tex) = texture(&self.gl) else {
      return;
    };
    if self
      .gl
      .tex_image_2d_with_u32_and_u32_and_image_bitmap(
        Gl::TEXTURE_2D,
        0,
        Gl::RGBA as i32,
        Gl::RGBA,
        Gl::UNSIGNED_BYTE,
        &image,
      )
      .is_ok()
    {
      self.last_hand_art = Some(tex);
    } else {
      self.gl.delete_texture(Some(&tex));
    }
  }
  pub fn last_hand(&self, ui: &mut crate::ui::Ui, elapsed: f64, reduced: bool) {
    ui.controls
      .borrow_mut()
      .retain(|record| record["name"] != "hud-last-hand-announcement");
    let alpha = crate::last_hand::alpha(elapsed, reduced);
    let Some(tex) = &self.last_hand_art else {
      return;
    };
    if alpha <= 0. {
      return;
    }
    let rect = [416., 304., 448., 160.];
    self.sprite(tex, rect, 0, alpha);
    if ui.inspect {
      ui.controls.borrow_mut().push(serde_json::json!({"name":"hud-last-hand-announcement","role":"img","label":"オーラス","text":"","rect":rect,"alpha":alpha,"enabled":false,"asset":"last_hand_announcement.svg"}));
    }
  }
  pub fn prepare_greeting_ui(&self, canvas: &HtmlCanvasElement) {
    self.upload(&self.greeting_ui, canvas);
  }
  pub fn greeting_art(&self, now: f64, button: bool) {
    for quad in self.greeting.quads(now) {
      self.sprite(&quad.texture, quad.rect, quad.layer, quad.alpha);
    }
    if self.greeting.visible(now) && button {
      self.sprite(&self.greeting_ui, [0., 0., 1280., 768.], 0, 1.);
    }
  }
  pub fn finish_loading(&mut self, assets: &mut Assets) {
    self.loading.clear();
    assets.release_backgrounds();
  }
  pub fn loading_art(&mut self, a: &mut Assets, s: &V, now: f64, reduced: bool) {
    self.loading.advance(a, s, now, reduced);
    for (quad, crop) in self.loading.draws() {
      self.sprite_crop(&quad.texture, quad.rect, quad.layer, quad.alpha, crop);
    }
  }
  pub fn prepare_declarations(&mut self, a: &mut Assets, s: &V) {
    let maximum = self.maximum_texture_size;
    let scale = (self.gl.drawing_buffer_width() as f64 / 1280. * 2.)
      .clamp(2., 4.)
      .min(maximum / (144. * 7.));
    if scale != self.title_scale {
      self.title_scale = scale;
      self.title_canvas = Some(crate::assets::surface(
        (308. * scale).ceil() as u32,
        (144. * 7. * scale).ceil() as u32,
      ));
      if let Some(old) = self.title_atlas.take() {
        self.gl.delete_texture(Some(&old));
      }
      self.title_atlas = texture(&self.gl).ok();
      self.titles = Default::default();
    }
    let mut changed = false;
    for (i, key) in TITLES.iter().enumerate() {
      if self.titles[i].is_some() {
        continue;
      }
      let ext = if *key == "draw" { "svg" } else { "avif" };
      if let Some(img) = a.image(&format!("action_{key}.{ext}")).cloned() {
        if let (Some(atlas), Some(canvas)) = (&self.title_atlas, &self.title_canvas) {
          if a.preparer.is_some() && ext == "avif" {
            let slot = format!("title:{key}");
            if let Some(raster) = a.raster(
              &slot,
              "title",
              &img,
              serde_json::json!({"density":self.title_scale/2.}),
            ) {
              let _ = canvas.draw_image_with_image_bitmap(
                &raster.bitmap,
                0.,
                i as f64 * 144. * self.title_scale,
              );
              self.titles[i] = Some((
                atlas.clone(),
                img.natural_width() as f32 / img.natural_height() as f32,
              ));
              changed = true;
              continue;
            }
            if !a.raster_failed(&slot) {
              continue;
            }
          }
          let prepared = declarations::prepare_title(&img, self.title_scale / 2.);
          let _ = canvas.draw_image_with_html_canvas_element(
            &prepared,
            0.,
            i as f64 * 144. * self.title_scale,
          );
          self.titles[i] = Some((
            atlas.clone(),
            img.natural_width() as f32 / img.natural_height() as f32,
          ));
          changed = true;
        }
      }
    }
    if changed {
      if let (Some(atlas), Some(canvas)) = (&self.title_atlas, &self.title_canvas) {
        self.upload(atlas, &canvas.canvas().unwrap());
        self.title_uploads += 1;
      }
    }

    if s["zen"].yes() {
      return;
    }
    let seat = model::local(&s["currentRound"]);
    for side in 0..4 {
      let id = s["players"][(seat + side) % 4]["character"].s();
      let density = self.gl.drawing_buffer_width() as f64 / 1280.;
      let key = format!("{id}:{density}:{}", declarations::settings(a, id, side));
      if id.is_empty() || self.actor_keys[side] == key {
        continue;
      }
      if let Some((canvas, title, info)) =
        declarations::prepare(a, id, side, density, self.maximum_texture_size)
      {
        if let Ok(tex) = texture(&self.gl) {
          self.upload(&tex, &canvas);
          self.actor_uploads[side] += 1;
          self.actor_canvases[side] = Some(canvas.clone());
          self.actor_info[side] = info;
          self.actor_keys[side] = key;
          if let Some((_, old, _)) = self.actors[side].replace((id.into(), tex, title)) {
            self.gl.delete_texture(Some(&old));
          }
        }
      }
    }
  }
  pub fn cut_in_backgrounds(&mut self, cuts: &[Cut], now: f64) {
    if let Err(error) = self.cut_blur.draw(cuts, now) {
      web_sys::console::warn_1(&error);
    }
  }
  pub fn cut_in(&self, cut: &Cut, elapsed: f32) {
    let alpha = (elapsed / 200.).min((1200. - elapsed) / 300.).clamp(0., 1.);
    let [x, y, dx, dy] = declarations::LAYOUT[cut.side];
    let shift = 100. * (1. - alpha);
    let [tx, ty] = if let Some((_, tex, [tx, ty])) = self.actors[cut.side]
      .as_ref()
      .filter(|(id, _, _)| id == &cut.art)
    {
      let rect = self.actor_info[cut.side]["rect"]
        .list()
        .iter()
        .map(|v| v.as_f64().unwrap_or(0.) as f32)
        .collect::<Vec<_>>();
      self.sprite(
        tex,
        [
          x + dx * shift + rect[0],
          y + dy * shift + rect[1],
          rect[2],
          rect[3],
        ],
        0,
        alpha,
      );
      [x + tx, y + ty]
    } else {
      declarations::PLAIN[cut.side]
    };
    let name = match cut.action.as_str() {
      "shominkan" | "daiminkan" | "ankan" => "kan",
      other => other,
    };
    if let Some((row, (tex, _aspect))) = TITLES
      .iter()
      .position(|&k| k == name)
      .and_then(|i| self.titles[i].as_ref().map(|title| (i, title)))
    {
      self.sprite_crop(
        tex,
        [tx + dx * shift - 24., ty + dy * shift - 24., 308., 144.],
        5,
        alpha,
        [0., row as f32, 1., 1.],
      );
    }
  }
  pub fn announcements(&self, cuts: &[Cut], now: f64) -> V {
    let names = ["self", "shimocha", "toimen", "kamicha"];
    cuts.iter().filter_map(|cut| {
      let elapsed = (now-cut.start).max(0.) as f32;
      let alpha = (elapsed/200.).min((1200.-elapsed)/300.).clamp(0.,1.);
      if alpha<=0. {return None;}
      let [x,y,dx,dy] = declarations::LAYOUT[cut.side];
      let shift = 100.*(1.-alpha);
      let [left,top,right,bottom]=declarations::border(cut.side,x+dx*shift,y+dy*shift);
      let prepared = self.actors[cut.side].as_ref().is_some_and(|(id,_,_)|id==&cut.art);
      Some(serde_json::json!({"actor":names[cut.side],"character":cut.art,"alpha":alpha,
        "x":x+dx*shift,"y":y+dy*shift,"border":{"left":left,"right":right,"top":top,"bottom":bottom},
        "portraitLoaded":prepared,"texture":format!("skadi_cut_in_{}",names[cut.side]),"textureSize":{"width":self.actor_canvases[cut.side].as_ref().map(HtmlCanvasElement::width),"height":self.actor_canvases[cut.side].as_ref().map(HtmlCanvasElement::height)},
        "portraitCenterX":self.actor_info[cut.side]["portraitCenterX"],"popupCenterX":self.actor_info[cut.side]["popupCenterX"],
        "renderedSize":{"width":self.actor_info[cut.side]["rect"][2].as_f64().unwrap_or(0.)*self.gl.drawing_buffer_width() as f64/1280.,"height":self.actor_info[cut.side]["rect"][3].as_f64().unwrap_or(0.)*self.gl.drawing_buffer_height() as f64/768.}}))
    }).collect::<Vec<_>>().into()
  }
  pub fn title_draws(&self) -> V {
    serde_json::to_value(&*self.title_draws.borrow()).unwrap()
  }
  pub fn declaration_canvas(&self, side: usize) -> JsValue {
    self
      .actor_canvases
      .get(side)
      .and_then(Option::as_ref)
      .map_or(JsValue::NULL, |c| c.clone().into())
  }
  pub fn declaration_info(&self) -> V {
    serde_json::json!(self.actor_info)
  }
  pub fn paint_counts(&self) -> V {
    let mut counts = serde_json::Map::new();
    for (side, name) in ["self", "shimocha", "toimen", "kamicha"]
      .into_iter()
      .enumerate()
    {
      counts.insert(
        format!("skadi_cut_in_{name}"),
        self.actor_uploads[side].into(),
      );
    }
    counts.insert("skadi_declaration_titles".into(), self.title_uploads.into());
    counts.insert("skadi_help".into(), self.help_uploads.into());
    counts.insert("skadi_placements".into(), self.placement_uploads.into());
    counts.into()
  }
  pub fn characters(&self) -> V {
    self.actors.iter().enumerate().filter_map(|(i,a)|a.as_ref().map(|(id,_,_)|serde_json::json!({"actor":(["self","shimocha","toimen","kamicha"][i]),"character":id}))).collect::<Vec<_>>().into()
  }
  pub fn ripple_draws(&self) -> usize {
    self.ripple_draws
  }
  pub fn ripples(&mut self, points: &[(f64, f64, f64)], now: f64) {
    if points.is_empty() {
      return;
    }
    let mut values = [0.; 16];
    for (i, (x, y, started)) in points.iter().rev().take(4).enumerate() {
      values[i * 4..i * 4 + 4].copy_from_slice(&[
        *x as f32,
        *y as f32,
        ((now - started) / 400.).clamp(0., 1.) as f32,
        1.,
      ]);
    }
    let g = &self.gl;
    g.bind_vertex_array(None);
    g.disable(Gl::DEPTH_TEST);
    g.depth_mask(false);
    g.enable(Gl::BLEND);
    g.blend_func_separate(
      Gl::SRC_ALPHA,
      Gl::ONE_MINUS_SRC_ALPHA,
      Gl::ONE,
      Gl::ONE_MINUS_SRC_ALPHA,
    );
    g.use_program(Some(&self.ripple_program));
    g.uniform4fv_with_f32_array(
      self.ripple_program.location(g, "rect").as_ref(),
      &[0., 0., 1280., 768.],
    );
    g.uniform2f(
      self.ripple_program.location(g, "resolution").as_ref(),
      1280.,
      768.,
    );
    g.uniform4fv_with_f32_array(
      self.ripple_program.location(g, "ripples[0]").as_ref(),
      &values,
    );
    g.draw_arrays(Gl::TRIANGLE_STRIP, 0, 4);
    self.ripple_draws += 1;
  }
  pub fn table(&mut self, assets: &mut Assets, s: &V, hover: i32, pose: &Pose) {
    let [x, y, width, height] = crate::replay_wall::gl_viewport(
      s,
      self.gl.drawing_buffer_width(),
      self.gl.drawing_buffer_height(),
    );
    self.gl.viewport(x, y, width, height);
    self.world.render(
      &self.gl,
      assets,
      s,
      pose.now,
      hover,
      pose.drag,
      pose.revealing,
    );
    self.gl.viewport(
      0,
      0,
      self.gl.drawing_buffer_width(),
      self.gl.drawing_buffer_height(),
    );
  }
}
