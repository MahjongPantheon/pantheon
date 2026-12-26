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

//! Screen and overlay fades reuse prepared interface textures.
use crate::render::{program, texture, Program};
use serde_json::{json, Value};
use wasm_bindgen::JsValue;
use web_sys::{HtmlCanvasElement, WebGl2RenderingContext as Gl, WebGlTexture};

const DURATION: f64 = 200.;
fn duration(previous: &Value, next: &Value) -> Option<f64> {
  if previous.get("screen") != next.get("screen") || previous.get("overlay") != next.get("overlay")
  {
    Some(DURATION)
  } else {
    None
  }
}
fn progress(now: f64, since: f64, duration: f64, reduced: bool) -> f32 {
  let t = if reduced {
    1.
  } else {
    ((now - since) / duration).clamp(0., 1.)
  } as f32;
  t * t * (3. - 2. * t)
}
pub struct Crossfade {
  gl: Gl,
  program: Program,
  current: WebGlTexture,
  previous: Option<(WebGlTexture, bool)>,
  size: [u32; 2],
  key: Value,
  since: f64,
  duration: f64,
  reduced: bool,
  finished: bool,
  uploads: u64,
  full_uploads: u64,
  patch_uploads: u64,
  uploaded_pixels: u64,
}
impl Crossfade {
  pub fn new(gl: &Gl) -> Result<Self, JsValue> {
    Ok(Self {
      gl: gl.clone(),
      program: program(
        gl,
        include_str!("quad.vert"),
        include_str!("crossfade.frag"),
      )?,
      current: texture(gl)?,
      previous: None,
      size: [0; 2],
      key: Value::Null,
      since: 0.,
      duration: DURATION,
      reduced: false,
      finished: true,
      uploads: 0,
      full_uploads: 0,
      patch_uploads: 0,
      uploaded_pixels: 0,
    })
  }
  pub fn active(&self, now: f64) -> bool {
    self.previous.is_some() && !self.reduced && (now < self.since + self.duration || !self.finished)
  }
  pub fn upload(&mut self, canvas: &HtmlCanvasElement, key: String, now: f64, reduced: bool) {
    let size = [canvas.width(), canvas.height()];
    let key = serde_json::from_str(&key).unwrap_or(Value::String(key));
    let transition =
      duration(&self.key, &key).filter(|_| self.uploads > 0 && self.size == size && !reduced);
    if let Some(duration) = transition {
      // Interruptions start at the visible GPU blend, without reading pixels to JS.
      let frozen = if self.active(now) {
        self.capture(now).ok()
      } else {
        None
      };
      if let Some(frozen) = frozen {
        if let Some((old, _)) = self.previous.replace((frozen, true)) {
          self.gl.delete_texture(Some(&old));
        }
      } else if let Some(next) = self
        .previous
        .take()
        .map(|(tex, _)| tex)
        .or_else(|| texture(&self.gl).ok())
      {
        let old = std::mem::replace(&mut self.current, next);
        self.previous = Some((old, false));
      }
      self.duration = duration;
      self.since = now;
      self.finished = false;
    } else if self.size != size || reduced || self.key.get("controls") != key.get("controls") {
      // Button and tab feedback is immediate, including during an unfinished fade.
      if let Some((old, _)) = self.previous.take() {
        self.gl.delete_texture(Some(&old));
      }
    }
    self.reduced = reduced;
    self.size = size;
    self.key = key;
    self.gl.active_texture(Gl::TEXTURE0);
    self.gl.bind_texture(Gl::TEXTURE_2D, Some(&self.current));
    let _ = self
      .gl
      .tex_image_2d_with_u32_and_u32_and_html_canvas_element(
        Gl::TEXTURE_2D,
        0,
        Gl::RGBA as i32,
        Gl::RGBA,
        Gl::UNSIGNED_BYTE,
        canvas,
      );
    self.uploads += 1;
    self.full_uploads += 1;
    self.uploaded_pixels += size[0] as u64 * size[1] as u64;
  }
  pub fn patch(&mut self, canvas: &HtmlCanvasElement, regions: &[crate::ui::Rect]) {
    let g = &self.gl;
    g.active_texture(Gl::TEXTURE0);
    g.bind_texture(Gl::TEXTURE_2D, Some(&self.current));
    // WebGL2 can crop a DOM source directly. A second Canvas copy would add
    // alpha/color rounding and an unnecessary intermediate pixel buffer.
    g.pixel_storei(Gl::UNPACK_ROW_LENGTH, canvas.width() as i32);
    for rect in regions {
      let [x, y, w, h] = crate::damage::pixels(*rect, canvas.width(), canvas.height());
      if w == 0 || h == 0 {
        continue;
      }
      g.pixel_storei(Gl::UNPACK_SKIP_PIXELS, x as i32);
      g.pixel_storei(Gl::UNPACK_SKIP_ROWS, y as i32);
      let _ = g.tex_sub_image_2d_with_i32_and_i32_and_u32_and_type_and_html_canvas_element(
        Gl::TEXTURE_2D,
        0,
        x as i32,
        y as i32,
        w as i32,
        h as i32,
        Gl::RGBA,
        Gl::UNSIGNED_BYTE,
        canvas,
      );
      self.patch_uploads += 1;
      self.uploaded_pixels += w as u64 * h as u64;
    }
    g.pixel_storei(Gl::UNPACK_ROW_LENGTH, 0);
    g.pixel_storei(Gl::UNPACK_SKIP_PIXELS, 0);
    g.pixel_storei(Gl::UNPACK_SKIP_ROWS, 0);
    self.uploads += 1;
  }
  fn capture(&self, now: f64) -> Result<WebGlTexture, JsValue> {
    let g = &self.gl;
    g.active_texture(Gl::TEXTURE0);
    let tex = texture(g)?;
    g.tex_image_2d_with_i32_and_i32_and_i32_and_format_and_type_and_opt_u8_array(
      Gl::TEXTURE_2D,
      0,
      Gl::RGBA as i32,
      self.size[0] as i32,
      self.size[1] as i32,
      0,
      Gl::RGBA,
      Gl::UNSIGNED_BYTE,
      None,
    )?;
    let buffer = g
      .create_framebuffer()
      .ok_or("Interface crossfade framebuffer")?;
    g.bind_framebuffer(Gl::FRAMEBUFFER, Some(&buffer));
    g.framebuffer_texture_2d(
      Gl::FRAMEBUFFER,
      Gl::COLOR_ATTACHMENT0,
      Gl::TEXTURE_2D,
      Some(&tex),
      0,
    );
    if g.check_framebuffer_status(Gl::FRAMEBUFFER) != Gl::FRAMEBUFFER_COMPLETE {
      g.bind_framebuffer(Gl::FRAMEBUFFER, None);
      g.delete_framebuffer(Some(&buffer));
      g.delete_texture(Some(&tex));
      return Err("Interface crossfade framebuffer incomplete".into());
    }
    g.viewport(0, 0, self.size[0] as i32, self.size[1] as i32);
    self.draw(now, 1., false);
    g.bind_framebuffer(Gl::FRAMEBUFFER, None);
    g.delete_framebuffer(Some(&buffer));
    g.viewport(0, 0, g.drawing_buffer_width(), g.drawing_buffer_height());
    g.enable(Gl::BLEND);
    Ok(tex)
  }
  pub fn render(&mut self, now: f64, opacity: f32) {
    self.draw(now, opacity, true);
    self.finished = progress(now, self.since, self.duration, self.reduced) >= 1.;
  }
  fn draw(&self, now: f64, opacity: f32, blend: bool) {
    if self.uploads == 0 {
      return;
    }
    let g = &self.gl;
    let (previous, flipped) = self
      .previous
      .as_ref()
      .map(|(tex, flip)| (tex, *flip))
      .unwrap_or((&self.current, false));
    let amount = if self.previous.is_some() {
      progress(now, self.since, self.duration, self.reduced)
    } else {
      1.
    };
    g.bind_vertex_array(None);
    g.disable(Gl::DEPTH_TEST);
    g.depth_mask(false);
    if blend {
      g.enable(Gl::BLEND);
    } else {
      g.disable(Gl::BLEND);
    }
    g.use_program(Some(&self.program));
    g.active_texture(Gl::TEXTURE0);
    g.bind_texture(Gl::TEXTURE_2D, Some(previous));
    g.active_texture(Gl::TEXTURE1);
    g.bind_texture(Gl::TEXTURE_2D, Some(&self.current));
    let loc = |key| self.program.location(g, key);
    g.uniform1i(loc("previousImage").as_ref(), 0);
    g.uniform1i(loc("currentImage").as_ref(), 1);
    g.uniform1i(loc("previousFlipped").as_ref(), flipped as i32);
    g.uniform1f(loc("progress").as_ref(), amount);
    g.uniform1f(loc("opacity").as_ref(), opacity);
    g.uniform4fv_with_f32_array(loc("rect").as_ref(), &[0., 0., 1280., 768.]);
    g.draw_arrays(Gl::TRIANGLE_STRIP, 0, 4);
    g.active_texture(Gl::TEXTURE0);
  }
  pub fn inspect(&self, now: f64) -> Value {
    json!({"name":"interface-transition","role":"presentation","label":"","text":"","rect":[0,0,1280,768],"enabled":false,"alpha":1,"metadata":{"duration":self.duration,"progress":if self.previous.is_some(){progress(now,self.since,self.duration,self.reduced)}else{1.},"uploads":self.uploads,"fullUploads":self.full_uploads,"patchUploads":self.patch_uploads,"uploadedPixels":self.uploaded_pixels}})
  }
}
impl Drop for Crossfade {
  fn drop(&mut self) {
    self.gl.delete_texture(Some(&self.current));
    if let Some((old, _)) = &self.previous {
      self.gl.delete_texture(Some(old));
    }
    self.gl.delete_program(Some(&self.program));
  }
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn screens_and_overlays_take_two_hundred_ms() {
    let home = json!({"screen":["home"],"overlay":[]});
    let settings = json!({"screen":["home"],"overlay":["settings"]});
    let tickets = json!({"screen":["SILVER"],"overlay":[]});
    assert_eq!(duration(&home, &settings), Some(200.));
    assert_eq!(duration(&settings, &home), Some(200.));
    assert_eq!(duration(&home, &tickets), Some(200.));
    assert_eq!(duration(&settings, &tickets), Some(200.));
    assert_eq!(duration(&home, &home), None);
  }
  #[test]
  fn button_and_tab_changes_do_not_start_a_crossfade() {
    let initial = json!({"screen":["shop"],"overlay":[],"controls":["riichiStick",false]});
    let tab = json!({"screen":["shop"],"overlay":[],"controls":["tileBack",false]});
    let button = json!({"screen":["shop"],"overlay":[],"controls":["tileBack",true]});
    assert_eq!(duration(&initial, &tab), None);
    assert_eq!(duration(&tab, &button), None);
  }
  #[test]
  fn fade_finishes_on_time_and_reduced_motion_is_immediate() {
    assert_eq!(progress(100., 100., DURATION, false), 0.);
    assert_eq!(progress(200., 100., DURATION, false), 0.5);
    assert_eq!(progress(300., 100., DURATION, false), 1.);
    assert_eq!(progress(90., 100., DURATION, false), 0.);
    assert_eq!(progress(100., 100., DURATION, true), 1.);
  }
}
