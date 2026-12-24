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

//! Text editing is independent of page actions, DOM and storage.
pub fn reveal_caret(scroll: f64, caret: f64, content: f64, viewport: f64) -> f64 {
  let maximum = (content - viewport).max(0.);
  scroll
    .clamp(0., maximum)
    .max(caret - viewport)
    .min(caret)
    .clamp(0., maximum)
}

pub fn replace(
  text: &mut String,
  anchor: &mut usize,
  caret: &mut usize,
  value: &str,
  maximum: usize,
) {
  let mut chars: Vec<_> = text.chars().collect();
  let left = (*anchor).min(*caret).min(chars.len());
  let right = (*anchor).max(*caret).min(chars.len());
  let mut newline = false;
  let inserted: Vec<_> = value
    .chars()
    .filter_map(|ch| {
      if matches!(ch, '\r' | '\n' | '\u{2028}' | '\u{2029}') {
        if newline {
          None
        } else {
          newline = true;
          Some(' ')
        }
      } else {
        newline = false;
        if ch.is_control() {
          None
        } else {
          Some(ch)
        }
      }
    })
    .take(maximum.saturating_sub(chars.len() - (right - left)))
    .collect();
  *caret = left + inserted.len();
  *anchor = *caret;
  chars.splice(left..right, inserted);
  *text = chars.into_iter().collect();
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn replacing_a_backwards_unicode_selection_uses_character_offsets() {
    let mut text = "茶☕ café".to_string();
    let mut anchor = 3;
    let mut caret = 1;
    replace(&mut text, &mut anchor, &mut caret, " 雪", 8);
    assert_eq!(text, "茶 雪café");
    assert_eq!((anchor, caret), (3, 3));
  }
  #[test]
  fn bounded_paste_replaces_selection_without_exceeding_limit() {
    let mut text = "abcd".to_string();
    let mut anchor = 1;
    let mut caret = 3;
    replace(&mut text, &mut anchor, &mut caret, "12\n345", 5);
    assert_eq!(text, "a12 d");
    assert_eq!((anchor, caret), (4, 4));
  }
  #[test]
  fn horizontal_scroll_moves_only_when_the_caret_leaves_the_viewport() {
    assert_eq!(reveal_caret(0., 900., 900., 200.), 700.);
    assert_eq!(reveal_caret(700., 860., 900., 200.), 700.);
    assert_eq!(reveal_caret(700., 690., 900., 200.), 690.);
    assert_eq!(reveal_caret(690., 0., 900., 200.), 0.);
    assert_eq!(reveal_caret(0., 190., 900., 200.), 0.);
    assert_eq!(reveal_caret(0., 210., 900., 200.), 10.);
  }
  #[test]
  fn resizing_and_deleting_clamp_the_editor_scroll_to_the_remaining_text() {
    assert_eq!(reveal_caret(700., 900., 900., 400.), 500.);
    assert_eq!(reveal_caret(500., 600., 900., 100.), 500.);
    assert_eq!(reveal_caret(700., 90., 90., 200.), 0.);
    assert_eq!(reveal_caret(700., 0., 0., 200.), 0.);
  }
}

use crate::ui::*;
impl Ui {
  pub fn text_field(&mut self, command: &str, name: &str, label: &str, text: &str, rect: Rect) {
    let height = self.wrapped(text, rect[2] - 32., 20.).len() as f64 * 28.;
    self.v.read_limit = (height - (rect[3] - 32.)).max(0.).ceil() as usize;
    self.v.read_scroll = self.v.read_scroll.min(self.v.read_limit);
    self.region(command, label, "textbox", rect);
    if let Some(record) = self.controls.borrow_mut().last_mut() {
      record["semanticName"] = name.into();
      record["value"] = text.into();
      record["readOnly"] = true.into();
      record["metadata"] = serde_json::json!({"scrollTop":self.v.read_scroll,"scrollHeight":height,"clientHeight":rect[3]-32.});
    }
    self.hit(command, label, rect);
    self.c.save();
    self.c.begin_path();
    self.c.rect(rect[0], rect[1], rect[2], rect[3]);
    self.c.clip();
    let selection = (self.v.read_only && self.v.keyboard_focus == command && self.v.text == text)
      .then_some((self.v.anchor, self.v.caret));
    let previous_clip = self.clip;
    self.clip = Some(rect);
    let scroll = self.v.read_scroll as f64;
    self.selected_paragraph(
      text,
      [
        rect[0] + 16.,
        rect[1] + 16. - scroll,
        rect[2] - 32.,
        rect[3] - 32. + scroll,
      ],
      20.,
      TEXT,
      28.,
      selection,
    );
    self.clip = previous_clip;
    self.c.restore();
    self.vertical_scrollbar(
      &format!("{command}-scrollbar"),
      label,
      [rect[0] + rect[2] - 16., rect[1] + 8., 16., rect[3] - 16.],
      [rect[0], rect[1] + 16., rect[2], rect[3] - 32.],
      crate::kit::scroll::Target::Story,
    );
  }
}

impl Ui {
  pub fn text_input(&mut self, command: &str, label: &str, [x, y, w, _]: Rect) {
    self.panel(
      [x, y, w, 48.],
      INSET,
      if self.v.editing { GOLD } else { LINE },
    );
    let placeholder = self.v.text.is_empty() && !self.v.editing;
    let draft = if placeholder {
      self.tr(label)
    } else {
      self.v.text.clone()
    };
    let ratio = self.c.canvas().unwrap().width() as f64 / 1280.;
    let pixels = (22. * ratio).ceil();
    self
      .c
      .set_font(&format!("{pixels}px 'Alice Regular',sans-serif"));
    let measure = |n| {
      self
        .c
        .measure_text(&self.v.text.chars().take(n).collect::<String>())
        .map(|m| m.width() / ratio)
        .unwrap_or(0.)
    };
    let caret = measure(self.v.caret);
    let anchor = measure(self.v.anchor);
    let content = measure(self.v.text.chars().count());
    let text_width = self.c.measure_text(&draft).map_or(0., |m| {
      m.width()
        .max(m.actual_bounding_box_left().abs() + m.actual_bounding_box_right().abs())
        / ratio
    });
    let viewport = (w - 24. - 1.5).max(1.);
    self.v.editor_scroll = reveal_caret(self.v.editor_scroll, caret, content, viewport);
    let text_left = self.unit(x + 11. - self.v.editor_scroll);
    self.c.save();
    self.c.begin_path();
    self.c.rect(x + 1., y + 1., w - 2., 46.);
    self.c.clip();
    if self.v.editing && caret != anchor {
      self.fill(
        [
          text_left + caret.min(anchor),
          y + 9.,
          (caret - anchor).abs(),
          30.,
        ],
        "#63507c",
      );
    }
    if placeholder {
      self.c.set_global_alpha(self.c.global_alpha() * 0.5);
    }
    self.left(
      &draft,
      // The clip scrolls fixed-size text; its layout box must never shrink it.
      [text_left, y, text_width.max(w - 24.) + 1. / ratio, 48.],
      22.,
      TEXT,
    );
    self.tag(&format!("{command}-text"));
    if self.v.editing {
      self.fill([text_left + caret, y + 8., 1.5, 32.], TEXT);
    }
    self.c.restore();
    self.control(command, "textbox", label, [x, y, w, 48.], true);
    self.hit(command, label, [x, y, w, 48.]);
  }
}

#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Snapshot {
  pub text: String,
  pub anchor: usize,
  pub caret: usize,
}
#[derive(Default)]
pub struct History {
  undo: Vec<Snapshot>,
  redo: Vec<Snapshot>,
}
impl History {
  pub fn record(&mut self, snapshot: Snapshot) {
    if self.undo.last() != Some(&snapshot) {
      self.undo.push(snapshot);
    }
    if self.undo.len() > 64 {
      self.undo.remove(0);
    }
    self.redo.clear();
  }
  pub fn travel(&mut self, redo: bool, current: Snapshot) -> Option<Snapshot> {
    let (source, target) = if redo {
      (&mut self.redo, &mut self.undo)
    } else {
      (&mut self.undo, &mut self.redo)
    };
    let previous = source.pop()?;
    target.push(current);
    Some(previous)
  }
}
#[cfg(test)]
mod history_tests {
  use super::*;
  fn snapshot(text: &str) -> Snapshot {
    Snapshot {
      text: text.into(),
      anchor: 0,
      caret: text.chars().count(),
    }
  }
  #[test]
  fn undo_restores_selection_and_new_edit_discards_redo() {
    let mut history = History::default();
    let before = snapshot("茶 café");
    history.record(before.clone());
    assert_eq!(history.travel(false, snapshot("雪")), Some(before));
    assert_eq!(
      history.travel(true, snapshot("茶 café")),
      Some(snapshot("雪"))
    );
    history.travel(false, snapshot("雪"));
    history.record(snapshot("茶 café"));
    assert_eq!(history.travel(true, snapshot("other")), None);
  }
  #[test]
  fn undo_storage_is_bounded_and_newline_runs_are_single_spaces() {
    let mut history = History::default();
    for n in 0..100 {
      history.record(snapshot(&n.to_string()));
    }
    let mut count = 0;
    while history.travel(false, snapshot("now")).is_some() {
      count += 1;
    }
    assert_eq!(count, 64);
    let (mut text, mut anchor, mut caret) = (String::new(), 0, 0);
    replace(
      &mut text,
      &mut anchor,
      &mut caret,
      "a\r\n\nb\u{2028}\u{2029}c",
      500,
    );
    assert_eq!(text, "a b c");
  }
}
