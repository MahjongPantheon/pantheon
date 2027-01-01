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

//! System messages use the shared text/image dialect; gifts remain server-authoritative.
use crate::{model::Data, ui::*};
use serde_json::Value as V;

impl Ui {
  pub(crate) fn inbox(&mut self, s: &V) {
    self.panel([16., 104., 1248., 646.], PANEL, LINE);
    self.fill([17., 105., 1246., 48.], INSET);
    self.left(&self.tr("Mail"), [33., 105., 168., 48.], 24., TEXT);
    self.tag("messages-title");
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["role"] = "heading".into();
    }
    self.right(
      &self.tr("Server notifications and messages"),
      [220., 105., 1014., 48.],
      16.,
      SUB,
    );
    self.tag("messages-purpose");
    let list = [33., 169., 388., 564.];
    self.region("messages-list", "Mail", "region", list);
    self.v.limit = (s["inbox"].list().len() * 80).saturating_sub(564);
    self.v.scroll = self.v.scroll.min(self.v.limit);
    self.c.save();
    self.c.begin_path();
    self.c.rect(list[0], list[1], list[2], list[3]);
    self.c.clip();
    self.clip = Some(list);
    for (index, item) in s["inbox"].list().iter().enumerate() {
      let y = list[1] + index as f64 * 80. - self.v.scroll as f64;
      let id = item["id"].n();
      self.btn(
        &format!("message:{id}"),
        "",
        [list[0], y, 366., 72.],
        s["message"]["id"] == item["id"],
      );
      self.accessible_label(item["subject"].s());
      self.tag_button(&format!("message-preview-{id}"));
      self.draw_text_weight(
        item["subject"].s(),
        [list[0] + 12., y + 8., 340., 28.],
        20.,
        if item["read"].yes() { TEXT } else { GOLD },
        "left",
        "'Alice Regular',sans-serif",
        if item["read"].yes() { "" } else { "bold " },
        None,
      );
      self.tag(&format!("message-subject-{id}"));
      self.left(
        item["date"].s(),
        [list[0] + 12., y + 40., 340., 24.],
        16.,
        "#a99bb9",
      );
      self.tag(&format!("message-date-{id}"));
    }
    self.clip = None;
    self.c.restore();
    self.vertical_scrollbar(
      "messages-scrollbar",
      &self.tr("Mail"),
      [list[0] + list[2] - 16., list[1], 16., list[3]],
      list,
      crate::kit::scroll::Target::Page,
    );
    let message = &s["message"];
    if !message.is_object() {
      self.c.save();
      self.c.set_global_alpha(0.14);
      self.uniform_image("mail.svg", "message-placeholder", [718., 323., 256., 256.]);
      self.c.restore();
      return;
    }
    let gifts = &message["resources"];
    let items: Vec<_> = [
      ("coins", "coin.svg", "Coins", "coins"),
      ("gems", "gem.svg", "Gems", "gems"),
      (
        "silver",
        "ticket-silver.svg",
        "Silver tickets",
        "silverTickets",
      ),
      ("gold", "ticket-gold.svg", "Gold tickets", "goldTickets"),
    ]
    .into_iter()
    .filter(|(_, _, _, field)| !s["zen"].yes() && gifts[*field].n() > 0)
    .collect();
    let detail = [445., 169., 802., 564.];
    self.region("message-detail", "", "region", detail);
    self.c.save();
    self.c.begin_path();
    self.c.rect(detail[0], detail[1], detail[2], detail[3]);
    self.c.clip();
    self.clip = Some(detail);
    let x = detail[0] + 8.;
    let width = detail[2] - 40.;
    let mut y = detail[1] - self.v.message_scroll as f64;
    let subject = self.wrapped(message["subject"].s(), width, 24.);
    let subject_height = (subject.len() as f64 * 34.).max(40.);
    for (i, line) in subject.iter().enumerate() {
      self.bold_left(line, [x, y + i as f64 * 34., width, 34.], 24., TEXT);
      self.tag("message-subject");
    }
    y += subject_height + 8.;
    self.left(message["date"].s(), [x, y, width, 24.], 16., "#a99bb9");
    self.tag("message-sent-at");
    y += 44.;
    let mut number = 0;
    for block in message["blocks"].list() {
      if block["kind"] == "image" {
        if !s["zen"].yes() {
          let name = format!("message-image-{number}");
          let height = if items.is_empty() { 220. } else { 172. };
          self.a.data["urls"][&name] = block["source"].clone();
          self.uniform_image(&name, &name, [x, y, width, height]);
          if let Some(record) = self.controls.borrow_mut().last_mut() {
            record["label"] = block["alt"].clone();
          }
          y += height + 16.;
          number += 1;
        } else if !block["alt"].s().is_empty() {
          self.left(block["alt"].s(), [x, y, width, 28.], 18., TEXT);
          y += 36.;
        }
      } else {
        let measure = |text: &str, bold: bool| {
          self.c.save();
          let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
          self.c.set_font(&format!(
            "{}{}px 'Alice Regular',sans-serif",
            if bold { "bold " } else { "" },
            (18. * ratio).ceil()
          ));
          let width = self.c.measure_text(text).map_or(0., |m| m.width() / ratio);
          self.c.restore();
          width
        };
        let runs: Vec<_> = block["runs"]
          .list()
          .iter()
          .map(|run| RichRun {
            text: run["text"].s().into(),
            bold: run["bold"].yes(),
            italic: run["italic"].yes(),
            underline: run["underline"].yes(),
            ..Default::default()
          })
          .collect();
        let (positioned, height) = layout_runs(&runs, width, measure);
        for run in positioned {
          let weight = format!(
            "{}{}",
            if run.italic { "italic " } else { "" },
            if run.bold { "bold " } else { "" }
          );
          self.draw_text_weight(
            &run.text,
            [x + run.x, y + run.y, run.width + 4., 28.],
            18.,
            TEXT,
            "left",
            "'Alice Regular',sans-serif",
            &weight,
            None,
          );
          self.tag(&format!("message-text-{number}"));
          if let Some(record) = self.controls.borrow_mut().last_mut() {
            record["fontWeight"] = if run.bold { "bold" } else { "normal" }.into();
            record["fontStyle"] = if run.italic { "italic" } else { "normal" }.into();
          }
          if run.underline {
            self.fill([x + run.x, y + run.y + 23., run.width, 1.], TEXT);
          }
          number += 1;
        }
        y += height + 4.;
      }
    }
    if !items.is_empty() {
      // Short letters keep their gifts at the foot of the pane. Longer letters
      // scroll as one document, including the gifts and their claim control.
      y = (y + 16.).max(detail[1] + detail[3] - 212. - self.v.message_scroll as f64);
      let row = items.len() as f64 * 144. + items.len().saturating_sub(1) as f64 * 16.;
      let left = detail[0] + (detail[2] - row) / 2.;
      for (index, (id, source, title, field)) in items.iter().enumerate() {
        self.item_preview(
          &format!("message-gift-{id}"),
          source,
          &self.tr(title),
          gifts[*field].n(),
          [left + index as f64 * 160., y, 144., 144.],
          !message["claimed"].yes(),
        );
      }
      self.btn(
        &self.action("claim", !message["claimed"].yes() && !s["pending"].yes()),
        &self.tr(if message["claimed"].yes() {
          "Gifts claimed"
        } else {
          "Claim all gifts"
        }),
        [detail[0], y + 156., detail[2] - 24., 48.],
        false,
      );
      self.tag_button("message-claim");
      // Leave space for pixel rounding of the button's position and height.
      y += 212.;
    }
    self.v.message_limit = (y + self.v.message_scroll as f64 - detail[1] - detail[3])
      .max(0.)
      .ceil() as usize;
    self.v.message_scroll = self.v.message_scroll.min(self.v.message_limit);
    self.clip = None;
    self.c.restore();
    self.vertical_scrollbar(
      "message-detail-scrollbar",
      &self.tr("Mail"),
      [detail[0] + detail[2] - 16., detail[1], 16., detail[3]],
      detail,
      crate::kit::scroll::Target::Message,
    );
  }
}
#[derive(Default, Clone, Debug)]
struct RichRun {
  text: String,
  bold: bool,
  italic: bool,
  underline: bool,
  x: f64,
  y: f64,
  width: f64,
}
fn layout_runs(
  runs: &[RichRun],
  width: f64,
  measure: impl Fn(&str, bool) -> f64,
) -> (Vec<RichRun>, f64) {
  let (mut x, mut y) = (0., 0.);
  let mut output: Vec<RichRun> = Vec::new();
  for run in runs {
    let chars: Vec<_> = run.text.chars().collect();
    for group in chars.chunk_by(|a, b| a.is_whitespace() == b.is_whitespace()) {
      let token: String = group.iter().collect();
      let pieces = if measure(&token, run.bold) > width {
        group.iter().map(char::to_string).collect()
      } else {
        vec![token]
      };
      for piece in pieces {
        let size = measure(&piece, run.bold);
        if x > 0. && x + size > width {
          x = 0.;
          y += 28.;
        }
        if x == 0. && piece.chars().all(char::is_whitespace) {
          continue;
        }
        if let Some(previous) = output.last_mut().filter(|p| {
          p.y == y && p.bold == run.bold && p.italic == run.italic && p.underline == run.underline
        }) {
          previous.text.push_str(&piece);
          previous.width = measure(&previous.text, run.bold);
          x = previous.x + previous.width;
        } else {
          output.push(RichRun {
            text: piece,
            x,
            y,
            width: size,
            ..run.clone()
          });
          x += size;
        }
      }
    }
  }
  (output, y + 28.)
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn styled_message_wrapping_keeps_unicode_and_style_boundaries() {
    let runs = [
      RichRun {
        text: "茶 café ".into(),
        bold: true,
        ..Default::default()
      },
      RichRun {
        text: "snow 😀".into(),
        italic: true,
        ..Default::default()
      },
    ];
    let (layout, height) = layout_runs(&runs, 8., |s, _| s.chars().count() as f64);
    assert_eq!(height, 56.);
    assert_eq!(
      layout.iter().map(|r| r.text.as_str()).collect::<String>(),
      "茶 café snow 😀"
    );
    assert!(layout[0].bold);
    assert!(layout.last().unwrap().italic);
    assert!(layout.iter().all(|r| r.x + r.width <= 8.));
  }
}
