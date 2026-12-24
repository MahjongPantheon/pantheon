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

//! Shared native images; no application state or networking.
use crate::ui::*;

impl Ui {
  pub fn image(&mut self, name: &str, rect: Rect) {
    self.image_fit(name, rect, false);
  }
  pub(crate) fn image_fit(&mut self, name: &str, [x, y, w, h]: Rect, uniform: bool) {
    let [x, y, w, h] = self.measure_rect([x, y, w, h]);
    let offset = self.press_offset([x, y, w, h]);
    let raster = self.a.avatar(name);
    self.a.image(name);
    if self.inspect {
      if let Some((source, width, height)) = self.a.image_info(name) {
        self.controls.borrow_mut().push(serde_json::json!({
          "name":name,"role":"img","label":"","text":"","rect":[x,y,w,h],
          "enabled":true,"alpha":self.c.global_alpha(),"source":source,"asset":name,
          "naturalWidth":width,"naturalHeight":height,"groups":self.groups,"clip":self.clip,
        }));
      }
    }
    if let Some(img) = self.a.image(name) {
      let [x, y, w, h] = if uniform {
        let scale = (w / img.natural_width() as f64).min(h / img.natural_height() as f64);
        let width = img.natural_width() as f64 * scale;
        let height = img.natural_height() as f64 * scale;
        [x + (w - width) / 2., y + (h - height) / 2., width, height]
      } else {
        [x, y, w, h]
      };
      let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
      self.c.save();
      let _ = self.c.scale(1. / ratio, 1. / ratio);
      if let Some(bitmap) = raster {
        let _ = self.c.draw_image_with_image_bitmap_and_dw_and_dh(
          &bitmap,
          (x + offset) * ratio,
          (y + offset) * ratio,
          w * ratio,
          h * ratio,
        );
      } else {
        let _ = self.c.draw_image_with_html_image_element_and_dw_and_dh(
          img,
          (x + offset) * ratio,
          (y + offset) * ratio,
          w * ratio,
          h * ratio,
        );
      }
      self.c.restore();
    }
  }
  pub(crate) fn uniform_image(&mut self, source: &str, name: &str, rect: Rect) {
    let before = self.controls.borrow().len();
    self.image_fit(source, rect, true);
    if self.controls.borrow().len() > before {
      self.tag(name);
    }
  }
  pub fn named_image(&mut self, source: &str, name: &str, rect: Rect) {
    let before = self.controls.borrow().len();
    self.image(source, rect);
    if self.controls.borrow().len() > before {
      self.tag(name);
    }
  }
}

impl Ui {
  pub(crate) fn item_preview(
    &mut self,
    name: &str,
    source: &str,
    title: &str,
    count: i32,
    rect: Rect,
    enabled: bool,
  ) {
    let [x, y, w, h] = rect;
    self.c.save();
    if !enabled {
      self.c.set_global_alpha(self.c.global_alpha() * 0.5);
    }
    self.panel_content(rect, INSET, "#89729f", |ui| {
      ui.region(name, &format!("{title}: {count}"), "img", rect);
      if let Some(record) = ui.controls.borrow_mut().last_mut() {
        record["enabled"] = enabled.into();
        record["value"] = count.into();
      }
      ui.uniform_image(
        source,
        &format!("{name}-image"),
        [x + 8., y + (h - 80.) / 2., w - 16., 80.],
      );
      let value = ui.tr(&format!("score:{count}"));
      let width = (ui.text_width(&value, 24.).ceil() + 24.)
        .max(48.)
        .min(w - 2.);
      let counter = [x + w - 1. - width, y + h - 35., width, 34.];
      ui.fill(counter, "#3c294a");
      ui.text(&value, counter, 24., TEXT);
      ui.tag(&format!("{name}-count"));
    });
    self.c.restore();
  }
}
