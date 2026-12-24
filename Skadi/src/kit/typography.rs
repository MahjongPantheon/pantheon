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

//! Shared native typography; no application state or networking.
use crate::ui::*;

impl Ui {
  pub(crate) fn font_offset_family(&self, size: f64, family: &str) -> [f64; 2] {
    let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
    let pixels = (size * ratio).ceil() as u32;
    let key = format!("{pixels}:{family}");
    if let Some(value) = self.font_metrics.borrow().get(&key) {
      return value.map(|v| v / ratio);
    }
    let document = web_sys::window().unwrap().document().unwrap();
    let root = document.create_element("div").unwrap();
    let text = document.create_element("span").unwrap();
    let block = document.create_element("div").unwrap();
    let _ = root.set_attribute(
      "style",
      "position:fixed;left:-10000px;top:0;white-space:nowrap;visibility:hidden",
    );
    text.set_text_content(Some("Hg"));
    let _ = text.set_attribute("style", &format!("font:{pixels}px {family}"));
    let _ = block.set_attribute(
      "style",
      "display:inline-block;width:1px;height:0;vertical-align:bottom",
    );
    let _ = root.append_child(&text);
    let _ = root.append_child(&block);
    let _ = document.body().unwrap().append_child(&root);
    let height = block.get_bounding_client_rect().top() - text.get_bounding_client_rect().top();
    let _ = block.set_attribute(
      "style",
      "display:inline-block;width:1px;height:0;vertical-align:baseline",
    );
    let ascent = block.get_bounding_client_rect().top() - text.get_bounding_client_rect().top();
    root.remove();
    self.font_metrics.borrow_mut().insert(key, [ascent, height]);
    [ascent / ratio, height / ratio]
  }
  pub fn text_height(&self, size: f64) -> f64 {
    self.font_offset_family(size, "'Alice Regular',sans-serif")[1]
  }
  pub fn text_width(&self, label: &str, size: f64) -> f64 {
    let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
    self.c.save();
    self.c.set_font(&format!(
      "{}px 'Alice Regular',sans-serif",
      (size * ratio).ceil()
    ));
    let width = self.ink_width(label) / ratio;
    self.c.restore();
    width
  }
  pub(crate) fn ink_width(&self, label: &str) -> f64 {
    self.c.measure_text(label).map_or(0., |metrics| {
      metrics.actual_bounding_box_left().abs() + metrics.actual_bounding_box_right().abs()
    })
  }
  pub(crate) fn draw_text(
    &self,
    label: &str,
    rect: Rect,
    maximum: f64,
    color: &str,
    align: &str,
    family: &str,
  ) {
    self.draw_text_weight(label, rect, maximum, color, align, family, "", None);
  }
  pub fn bold_left(&self, label: &str, rect: Rect, size: f64, color: &str) {
    self.draw_text_weight(
      label,
      rect,
      size,
      color,
      "left",
      "'Alice Regular',sans-serif",
      "bold ",
      None,
    );
  }
  #[allow(clippy::too_many_arguments)]
  pub(crate) fn draw_text_weight(
    &self,
    label: &str,
    rect: Rect,
    maximum: f64,
    color: &str,
    align: &str,
    family: &str,
    weight: &str,
    outline: Option<(&str, f64)>,
  ) {
    let [x, y, w, h] = self.measure_rect(rect);
    let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
    let mut pixels = (maximum * ratio).ceil();
    self.c.save();
    self.c.set_font(&format!("{weight}{pixels}px {family}"));
    let mut width = self.ink_width(label);
    if width > w * ratio && w > 0. {
      pixels = (pixels * w * ratio / width).floor().max(1.);
      self.c.set_font(&format!("{weight}{pixels}px {family}"));
      width = self.ink_width(label);
    }
    let size = pixels / ratio;
    self.c.set_text_align(align);
    self.text_control(label, [x, y, w, h], size, color);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      if !weight.is_empty() {
        record["fontWeight"] = weight.trim().into();
      }
      record["metadata"]["textWidth"] = (width / ratio).into();
    }
    if family == "sans-serif" {
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["fontFamily"] = family.into();
      }
    }
    let offset = self.press_offset([x, y, w, h]);
    let [ascent, height] = self.font_offset_family(size, family);
    let _ = self.c.scale(1. / ratio, 1. / ratio);
    self.c.set_text_align("left");
    self.c.set_text_baseline("alphabetic");
    self.c.set_fill_style_str(color);
    let left = x * ratio
      + match align {
        "right" => w * ratio - width,
        "center" => (w * ratio - width) / 2.,
        _ => 0.,
      };
    let baseline = (y + ascent + (h - height) / 2. + offset) * ratio;
    if let Some((stroke, width)) = outline {
      self.c.set_stroke_style_str(stroke);
      self.c.set_line_width(width * ratio);
      let _ = self.c.stroke_text(label, left + offset * ratio, baseline);
    }
    let _ = self.c.fill_text(label, left + offset * ratio, baseline);
    self.c.restore();
  }
  pub fn outlined_text(&self, label: &str, rect: Rect, size: f64, color: &str) {
    self.draw_text_weight(
      label,
      rect,
      size,
      color,
      "center",
      "'Alice Regular',sans-serif",
      "",
      Some(("#17131F", 2.)),
    );
  }
  pub fn text(&self, label: &str, rect: Rect, size: f64, color: &str) {
    self.draw_text(
      label,
      rect,
      size,
      color,
      "center",
      "'Alice Regular',sans-serif",
    );
  }
  pub fn left(&self, label: &str, rect: Rect, size: f64, color: &str) {
    self.draw_text(
      label,
      rect,
      size,
      color,
      "left",
      "'Alice Regular',sans-serif",
    );
  }
  pub fn right(&self, label: &str, rect: Rect, size: f64, color: &str) {
    self.draw_text(
      label,
      rect,
      size,
      color,
      "right",
      "'Alice Regular',sans-serif",
    );
  }
  pub fn label(&self, key: &str, rect: Rect, size: f64, color: &str) {
    self.text(&self.tr(key), rect, size, color)
  }
  pub fn wrapped(&self, text: &str, width: f64, size: f64) -> Vec<String> {
    self
      .c
      .set_font(&format!("{size}px 'Alice Regular',sans-serif"));
    let mut lines = vec![];
    for paragraph in text.split('\n') {
      let mut line = String::new();
      for word in paragraph.split_inclusive(char::is_whitespace) {
        if !line.is_empty()
          && self
            .c
            .measure_text(&(line.clone() + word))
            .is_ok_and(|m| m.width() > width)
        {
          lines.push(std::mem::take(&mut line));
        }
        for ch in word.chars() {
          line.push(ch);
          if line.chars().count() > 1 && self.c.measure_text(&line).is_ok_and(|m| m.width() > width)
          {
            line.pop();
            lines.push(std::mem::take(&mut line));
            line.push(ch);
          }
        }
      }
      lines.push(line);
    }
    lines
  }
  pub fn paragraph(&self, text: &str, rect: Rect, size: f64, color: &str, leading: f64) {
    self.selected_paragraph(text, rect, size, color, leading, None);
  }
  #[allow(clippy::too_many_arguments)]
  pub(crate) fn selected_paragraph(
    &self,
    text: &str,
    [x, y, w, h]: Rect,
    size: f64,
    color: &str,
    leading: f64,
    selection: Option<(usize, usize)>,
  ) {
    let lines = self.wrapped(text, w, size);
    self.text_control(text, [x, y, w, h], size, color);
    self.c.set_text_align("left");
    self.c.set_text_baseline("top");
    self.c.set_fill_style_str(color);
    let mut consumed = 0;
    for (i, line) in lines.iter().enumerate() {
      if i as f64 * leading >= h {
        break;
      }
      if let Some((anchor, caret)) = selection {
        let at = text[consumed..]
          .find(line)
          .map_or(consumed, |offset| consumed + offset);
        let start = text[..at].chars().count();
        let length = line.chars().count();
        let left = anchor.min(caret).saturating_sub(start).min(length);
        let right = anchor.max(caret).saturating_sub(start).min(length);
        if right > left {
          let prefix: String = line.chars().take(left).collect();
          let selected: String = line.chars().skip(left).take(right - left).collect();
          let before = self.c.measure_text(&prefix).map_or(0., |m| m.width());
          let width = self.c.measure_text(&selected).map_or(0., |m| m.width());
          self.c.save();
          self.fill(
            [x + before, y + i as f64 * leading, width, leading],
            "#5D467A",
          );
          self.c.restore();
        }
        consumed = at + line.len();
      }
      let _ = self.c.fill_text(line, x, y + i as f64 * leading);
    }
  }
  pub fn role_text(&self, name: &str, text: &str, role: &str, rect: Rect, size: f64, color: &str) {
    self.text(text, rect, size, color);
    if let Some(c) = self.controls.borrow_mut().last_mut() {
      c["semanticName"] = name.into();
      c["role"] = role.into();
    }
  }
}
