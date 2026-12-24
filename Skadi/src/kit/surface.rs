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

//! Shared native surface; no application state or networking.
use crate::ui::*;

impl Ui {
  pub fn fill(&self, [x, y, w, h]: Rect, color: &str) {
    self.c.set_fill_style_str(color);
    self.c.fill_rect(x, y, w, h);
  }
  pub fn poly(&self, pts: &[[f64; 2]], color: &str, border: &str) {
    self.polygon_path(pts);
    self.c.set_fill_style_str(color);
    self.c.fill();
    self.stroke_polygon(pts, border);
  }
  fn polygon_path(&self, pts: &[[f64; 2]]) {
    let c = &self.c;
    c.begin_path();
    for [x, y] in pts {
      c.line_to(*x, *y);
    }
    c.close_path();
  }
  fn stroke_polygon(&self, pts: &[[f64; 2]], border: &str) {
    if !border.is_empty() {
      self.polygon_path(pts);
      self.c.set_stroke_style_str(border);
      self.c.stroke();
    }
  }
  pub fn panel(&self, rect: Rect, color: &str, border: &str) {
    self.panel_shape(rect, color, border, false, false);
  }
  pub(crate) fn panel_shape(
    &self,
    rect: Rect,
    color: &str,
    border: &str,
    square_top_right: bool,
    square_bottom_left: bool,
  ) {
    let thickness = if border.is_empty() {
      0.
    } else {
      self.c.line_width()
    };
    let (rect, outline) = self.panel_outline(rect, thickness, square_top_right, square_bottom_left);
    // Joined tabs already contribute their exposed headers. The body's joined
    // seam is not another lid under the active tab.
    if !square_top_right && !square_bottom_left {
      self.snow_container(rect, &outline, border);
    }
    self.fill_panel(rect, &outline, color);
    self.stroke_polygon(&outline, border);
  }
  pub(crate) fn panel_content<R>(
    &mut self,
    rect: Rect,
    color: &str,
    border: &str,
    content: impl FnOnce(&mut Self) -> R,
  ) -> R {
    let thickness = if border.is_empty() {
      0.
    } else {
      self.c.line_width()
    };
    let (rect, outline) = self.panel_outline(rect, thickness, false, false);
    self.snow_container(rect, &outline, border);
    self.fill_panel(rect, &outline, color);
    self.c.save();
    self.polygon_path(&outline);
    self.c.clip();
    let result = content(self);
    self.c.restore();
    self.stroke_polygon(&outline, border);
    result
  }
  fn snow_container(&self, rect: Rect, outline: &[[f64; 2]; 6], border: &str) {
    if !self.snow_enabled
      || border.is_empty()
      || self.c.global_alpha() <= 0.2
      || rect[2] < 12.
      || rect[3] < 12.
    {
      return;
    }
    if let Some(surface) = crate::snow::Surface::segment(
      format!("container:{rect:?}"),
      outline[0][0],
      outline[1][0],
      outline[0][1],
      self.clip,
    ) {
      // The button primitive already owns this same physical edge. Counting
      // its panel again would give it two independent 40% landing chances.
      let mut surfaces = self.snow_surfaces.borrow_mut();
      if !surfaces.iter().any(|other| other.same_top(&surface)) {
        surfaces.push(surface);
      }
    }
  }
  fn panel_outline(
    &self,
    rect: Rect,
    thickness: f64,
    square_top_right: bool,
    square_bottom_left: bool,
  ) -> (Rect, [[f64; 2]; 6]) {
    let [x, y, w, h] = self.measure_rect(rect);
    let b = 8f64.min((w - thickness) / 4.).min((h - thickness) / 4.);
    let inset = thickness / 2.;
    let width = w - thickness;
    let height = h - thickness;
    let bx = b * width / (w - thickness).max(1.);
    let by = b * height / (h - thickness).max(1.);
    let outline = [
      [x + inset, y + inset],
      [
        x + inset + width - if square_top_right { 0. } else { bx },
        y + inset,
      ],
      [
        x + inset + width,
        y + inset + if square_top_right { 0. } else { by },
      ],
      [x + inset + width, y + inset + height],
      [
        x + inset + if square_bottom_left { 0. } else { bx },
        y + inset + height,
      ],
      [
        x + inset,
        y + inset + height - if square_bottom_left { 0. } else { by },
      ],
    ];
    ([x, y, w, h], outline)
  }
  fn fill_panel(&self, rect: Rect, outline: &[[f64; 2]; 6], color: &str) {
    if self.inspect && matches!(color, "#241d2e" | "#241D2E" | "#1c1724" | "#1C1724") {
      self.panel_draws.borrow_mut().push(serde_json::json!({"rect":rect,"background":color.to_uppercase(),"shadow":self.c.shadow_blur(),"outline":outline}));
    }
    self.poly(outline, color, "");
  }
  pub fn shade(&mut self) {
    self.clear_input();
    for control in self.controls.borrow_mut().iter_mut() {
      control["enabled"] = false.into();
    }
    self.fill([0., 0., 1280., 768.], "#080511c9");
  }
}

impl Ui {
  pub fn story_background(&mut self, name: &str, blocker: &str, rect: Rect, fade: f64) {
    let fade = fade.clamp(0., rect[3]);
    if fade == 0. {
      self.panel(rect, INSET, LINE);
    } else {
      let gradient = self
        .c
        .create_linear_gradient(0., rect[1], 0., rect[1] + fade);
      let _ = gradient.add_color_stop(0., "rgba(28,23,36,0)");
      let _ = gradient.add_color_stop(1., INSET);
      self.c.set_fill_style_canvas_gradient(&gradient);
      self.c.fill_rect(rect[0], rect[1], rect[2], fade);
      self.fill([rect[0], rect[1] + fade, rect[2], rect[3] - fade], INSET);
    }
    self.region(name, "", "presentation", rect);
    self.hit(blocker, "", rect);
  }
}
