/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

//! Replay round selection: compact outcomes, winning hands and draw readiness.
use crate::{model::Data, ui::*};
use serde_json::Value as V;

const VIEW: Rect = [122., 172., 1036., 512.];
const CONTENT_X: f64 = 334.;
const CONTENT_WIDTH: f64 = 784.;

fn title(index: usize) -> String {
  format!(
    "{}{}",
    ["東", "南", "西", "北"][index / 4 % 4],
    index % 4 + 1
  )
}

fn score(win: &V) -> (&'static str, Vec<String>) {
  if win["han"] == 0 {
    let han: i32 = win["yaku"]
      .as_object()
      .into_iter()
      .flat_map(|o| o.values())
      .map(Data::n)
      .sum();
    ("%1 × yakuman", vec![(han / 13).to_string()])
  } else if win["han"].n() >= 5 {
    (
      "%1 han · %2 fu",
      vec![win["han"].to_string(), win["fu"].to_string()],
    )
  } else {
    ("%1 han", vec![win["han"].to_string()])
  }
}

fn draw_label(status: &V, players: &[V]) -> Option<&'static str> {
  match status["type"].s() {
    "abortiveDraw" => Some("Abortive draw"),
    "draw" if status["tenpaiIds"].list().is_empty() => Some("All noten"),
    "draw"
      if players
        .iter()
        .all(|p| status["tenpaiIds"].list().contains(&p["id"])) =>
    {
      Some("All tempai")
    }
    _ => None,
  }
}

struct Span {
  text: String,
  own: bool,
}
fn span(text: impl Into<String>, own: bool) -> Span {
  Span {
    text: text.into(),
    own,
  }
}
struct Piece {
  text: String,
  own: bool,
  x: f64,
  y: f64,
  width: f64,
}
struct Text {
  text: String,
  pieces: Vec<Piece>,
  width: f64,
  height: f64,
  size: f64,
  leading: f64,
}
struct Entry {
  main: Text,
  yaku: Option<Text>,
}
impl Entry {
  fn height(&self) -> f64 {
    self.main.height + self.yaku.as_ref().map_or(0., |text| text.height) + 8.
  }
}
struct Row {
  top: f64,
  height: f64,
  outcome: String,
  accessible: String,
  entries: Vec<Entry>,
}

impl Ui {
  fn round_text(&self, spans: Vec<Span>, size: f64) -> Text {
    let width = CONTENT_WIDTH;
    let leading = size + 12.;
    let text: String = spans.iter().map(|s| s.text.as_str()).collect();
    let lines = self.wrapped(&text, width, size);
    let mut pieces = vec![];
    let mut consumed = 0;
    for (row, line) in lines.iter().enumerate() {
      let start = consumed + text[consumed..].find(line).unwrap_or(0);
      let end = start + line.len();
      let mut offset = 0;
      for part in &spans {
        let left = start.max(offset);
        let right = end.min(offset + part.text.len());
        if left < right {
          let prefix = &text[start..left];
          let fragment = &text[left..right];
          pieces.push(Piece {
            text: fragment.into(),
            own: part.own,
            x: self.c.measure_text(prefix).map_or(0., |m| m.width()),
            y: row as f64 * leading,
            width: self.c.measure_text(fragment).map_or(0., |m| m.width()),
          });
        }
        offset += part.text.len();
      }
      consumed = end;
    }
    Text {
      text,
      pieces,
      width,
      height: lines.len() as f64 * leading,
      size,
      leading,
    }
  }

  fn paint_round_text(&self, text: &Text, y: f64, name: &str, color: &str) {
    let x = CONTENT_X;
    self.control(
      name,
      "group",
      &text.text,
      [x, y, text.width, text.height],
      true,
    );
    self
      .c
      .set_font(&format!("{}px 'Alice Regular',sans-serif", text.size));
    self.c.set_text_align("left");
    self.c.set_text_baseline("top");
    for (index, piece) in text.pieces.iter().enumerate() {
      let color = if piece.own { GOLD } else { color };
      self.c.set_fill_style_str(color);
      let _ = self.c.fill_text(&piece.text, x + piece.x, y + piece.y);
      self.text_control(
        &piece.text,
        [x + piece.x, y + piece.y, piece.width, text.leading],
        text.size,
        color,
      );
      self.tag(&format!("{name}-part-{index}"));
      if let Some(record) = self.controls.borrow_mut().last_mut() {
        record["metadata"] = serde_json::json!({"currentUser":piece.own});
      }
    }
  }

  pub(crate) fn replay_rounds(&mut self, s: &V) {
    let replay = &s["replay"];
    self.shade();
    self.panel([104., 64., 1072., 640.], PANEL, LINE);
    self.region(
      "replay-rounds",
      "Played rounds",
      "dialog",
      [104., 64., 1072., 640.],
    );
    self.groups.push("replay-rounds".into());
    self.left(&self.tr("Played rounds"), [128., 82., 760., 42.], 30., GOLD);
    self.left(
      &self.tr("Select a round to return to its opening deal."),
      [128., 130., 920., 30.],
      20.,
      SUB,
    );
    self.icon("rounds", "Close round list", "close.svg", 1086., 82., 72.);
    self.tag("replay-rounds-close-icon");
    self.tag_button("replay-rounds-close");

    let players = s["players"].list();
    let name = |id: &V| {
      players
        .iter()
        .find(|p| p["id"] == *id)
        .map_or("", |p| p["title"].s())
    };
    let own = |id: &V| !replay["viewerId"].is_null() && *id == replay["viewerId"];
    let rows = replay["rounds"].list();
    let mut prepared = vec![];
    let mut total = 0.;
    for row in rows {
      let status = &row["result"]["status"];
      let kind = status["type"].s();
      let outcome = self.tr(match kind {
        "ron" => "Ron",
        "tsumo" => "Tsumo",
        _ => "Draw",
      });
      let accessible = self.tr(match kind {
        "ron" => "Ron",
        "tsumo" => "Tsumo",
        "abortiveDraw" => "Abortive draw",
        _ => "Exhaustive draw",
      });
      let mut entries = vec![];
      for win in if kind == "tsumo" {
        vec![status]
      } else {
        status["wins"].list().iter().collect()
      } {
        let mut spans = vec![span(name(&win["winnerId"]), own(&win["winnerId"]))];
        if kind == "ron" {
          spans.push(span(" (", false));
          spans.push(span(name(&status["loserId"]), own(&status["loserId"])));
          spans.push(span(")", false));
        }
        let (key, values) = score(win);
        let values: Vec<_> = values.iter().map(String::as_str).collect();
        spans.push(span(format!(" · {}", self.format(key, &values)), false));
        let mut yaku: Vec<_> = win["yaku"]
          .as_object()
          .into_iter()
          .flat_map(|values| values.iter())
          .collect();
        yaku.sort_by_key(|(id, _)| crate::results::yaku_order(id));
        let descriptions: Vec<_> = yaku
          .into_iter()
          .map(|(id, value)| {
            let points = if win["han"] == 0 {
              self.format("%1 × yakuman", &[&(value.n() / 13).to_string()])
            } else {
              self.format("%1 han", &[&value.to_string()])
            };
            format!("{} ({points})", self.tr(&format!("yaku:{id}")))
          })
          .collect();
        let description = if descriptions.is_empty() {
          "—".into()
        } else {
          descriptions.join(", ")
        };
        entries.push(Entry {
          main: self.round_text(spans, 20.),
          yaku: Some(self.round_text(vec![span(description, false)], 18.)),
        });
      }
      if let Some(label) = draw_label(status, players) {
        entries.push(Entry {
          main: self.round_text(vec![span(self.tr(label), false)], 20.),
          yaku: None,
        });
      } else if kind == "draw" {
        let mut names = vec![span(self.format("Tempai: %1", &[""]), false)];
        for (index, id) in status["tenpaiIds"].list().iter().enumerate() {
          if index > 0 {
            names.push(span(", ", false));
          }
          names.push(span(name(id), own(id)));
        }
        entries.push(Entry {
          main: self.round_text(names, 20.),
          yaku: None,
        });
      }
      let height = entries.iter().map(Entry::height).sum::<f64>().max(72.) + 24.;
      prepared.push(Row {
        top: total,
        height,
        outcome,
        accessible,
        entries,
      });
      total += height + 8.;
    }
    self.v.limit = (total - VIEW[3]).max(0.).ceil() as usize;
    self.v.scroll = self.v.scroll.min(self.v.limit);
    self.region("replay-rounds-scroll", "", "region", VIEW);
    self.c.save();
    self.c.begin_path();
    self.c.rect(VIEW[0], VIEW[1], VIEW[2], VIEW[3]);
    self.c.clip();
    self.clip = Some(VIEW);
    for (index, prepared) in prepared.iter().enumerate() {
      let row = &rows[index];
      let y = VIEW[1] + prepared.top - self.v.scroll as f64;
      let title = title(row["index"].n() as usize);
      let honba = self.format("%1 honba", &[&row["honba"].to_string()]);
      self.btn(
        &format!("seek:{index}"),
        "",
        [122., y, 1018., prepared.height],
        index == replay["round"].n() as usize,
      );
      self.accessible_label(&format!("{title} · {honba} · {}", prepared.accessible));
      self.tag(&format!("replay-round-{index}"));
      self.left(&title, [134., y + 12., 64., 32.], 24., TEXT);
      self.tag(&format!("replay-round-{index}-title"));
      self.uniform_image(
        "indicator_honba.avif",
        &format!("replay-round-{index}-honba-icon"),
        [208., y + 14., 22., 26.],
      );
      self.left(
        &row["honba"].to_string(),
        [236., y + 12., 78., 32.],
        22.,
        SUB,
      );
      self.tag(&format!("replay-round-{index}-honba"));
      self.left(&prepared.outcome, [134., y + 48., 184., 28.], 20., TEXT);
      self.tag(&format!("replay-round-{index}-outcome"));
      let mut top = y + 12.;
      for (line, entry) in prepared.entries.iter().enumerate() {
        let name = format!("replay-round-{index}-entry-{line}");
        self.paint_round_text(&entry.main, top, &name, TEXT);
        if let Some(yaku) = &entry.yaku {
          self.paint_round_text(yaku, top + entry.main.height, &format!("{name}-yaku"), SUB);
        }
        top += entry.height();
      }
    }
    self.clip = None;
    self.c.restore();
    self.vertical_scrollbar(
      "replay-rounds-scrollbar",
      &self.tr("Played rounds"),
      [1140., VIEW[1], 16., VIEW[3]],
      VIEW,
      crate::kit::scroll::Target::Page,
    );
    self.groups.pop();
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use serde_json::json;

  #[test]
  fn titles_keep_japanese_winds_in_every_round() {
    assert_eq!(
      [0, 3, 4, 8, 12].map(title),
      ["東1", "東4", "南1", "西1", "北1"]
    );
  }

  #[test]
  fn scores_show_fu_only_from_five_han_and_keep_yakuman_counts() {
    for han in [1, 4] {
      assert_eq!(
        score(&json!({"han":han,"fu":40})),
        ("%1 han", vec![han.to_string()])
      );
    }
    for han in [5, 6, 13] {
      assert_eq!(
        score(&json!({"han":han,"fu":30})),
        ("%1 han · %2 fu", vec![han.to_string(), "30".into()])
      );
    }
    assert_eq!(
      score(&json!({"han":0,"yaku":{"8":26}})),
      ("%1 × yakuman", vec!["2".into()])
    );
  }

  #[test]
  fn draw_summaries_distinguish_partial_all_none_and_abortive() {
    let players = vec![json!({"id":1}), json!({"id":2})];
    assert_eq!(
      draw_label(&json!({"type":"draw","tenpaiIds":[]}), &players),
      Some("All noten")
    );
    assert_eq!(
      draw_label(&json!({"type":"draw","tenpaiIds":[1]}), &players),
      None
    );
    assert_eq!(
      draw_label(&json!({"type":"draw","tenpaiIds":[2,1]}), &players),
      Some("All tempai")
    );
    assert_eq!(
      draw_label(&json!({"type":"abortiveDraw"}), &players),
      Some("Abortive draw")
    );
  }
}
