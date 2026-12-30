/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */
//! Delayed labels reuse icon titles. Holding a touch explains without activating.
use crate::ui::{Hit, Rect, Ui, GOLD, PANEL, TEXT};

const DELAY: f64 = 600.;
const FADE_MS: f64 = 100.;

#[derive(Default)]
pub(crate) struct Fade {
  from: f32,
  to: f32,
  since: f64,
  finished: bool,
}
impl Fade {
  pub fn target(&mut self, visible: bool, now: f64, reduced: bool) {
    let to = if visible { 1. } else { 0. };
    if self.to != to {
      self.from = self.alpha(now, reduced);
      self.to = to;
      self.since = now;
      self.finished = false;
    }
  }
  fn alpha(&self, now: f64, reduced: bool) -> f32 {
    let t = if reduced {
      1.
    } else {
      ((now - self.since) / FADE_MS).clamp(0., 1.)
    } as f32;
    self.from + (self.to - self.from) * (t * t * (3. - 2. * t))
  }
  pub fn frame(&mut self, now: f64, reduced: bool) -> f32 {
    self.finished = reduced || now >= self.since + FADE_MS;
    self.alpha(now, reduced)
  }
  pub fn active(&self, now: f64, reduced: bool) -> bool {
    !reduced && self.from != self.to && (!self.finished || now < self.since + FADE_MS)
  }
}

#[derive(Default)]
pub struct Hint {
  disabled: bool,
  target: Option<Hit>,
  since: f64,
  visible: bool,
  touching: bool,
  holding: bool,
  consumed: bool,
  origin: [f64; 2],
  expires: f64,
}
impl Hint {
  pub fn load() -> Self {
    Self {
      disabled: storage()
        .and_then(|store| store.get_item("skadi.helpPopups").ok().flatten())
        .as_deref()
        == Some("false"),
      ..Self::default()
    }
  }
  pub fn enabled(&self) -> bool {
    !self.disabled
  }
  fn set_enabled(&mut self, enabled: bool) {
    self.cancel();
    self.disabled = !enabled;
  }
  pub fn toggle(&mut self) {
    self.set_enabled(!self.enabled());
    if let Some(store) = storage() {
      let _ = store.set_item(
        "skadi.helpPopups",
        if self.enabled() { "true" } else { "false" },
      );
    }
  }
  pub fn cancel(&mut self) -> bool {
    let changed = self.visible;
    let disabled = self.disabled;
    *self = Self {
      disabled,
      ..Self::default()
    };
    changed
  }
  pub fn hover(&mut self, target: Option<&Hit>, now: f64) -> bool {
    if self.disabled {
      return self.cancel();
    }
    if !self.touching && self.target.as_ref() == target {
      return false;
    }
    let changed = self.cancel();
    self.target = target.cloned();
    self.since = now;
    changed
  }
  pub fn suspend(&mut self) {
    let consumed = self.consumed || (self.touching && self.holding);
    self.cancel();
    self.consumed = consumed;
  }
  pub fn begin(&mut self, target: Option<&Hit>, point: [f64; 2], now: f64) -> bool {
    if self.disabled {
      return self.cancel();
    }
    let changed = self.cancel();
    self.target = target.cloned();
    self.since = now;
    self.touching = true;
    self.holding = true;
    self.origin = point;
    changed
  }
  pub fn travel(&mut self, point: [f64; 2]) -> bool {
    if self.holding && (point[0] - self.origin[0]).hypot(point[1] - self.origin[1]) > 12. {
      self.target = None;
      return std::mem::take(&mut self.visible);
    }
    false
  }
  pub fn release(&mut self, now: f64) -> bool {
    let consumed = self.consumed;
    if consumed && self.visible {
      self.holding = false;
      self.expires = now + 1800.;
    } else {
      self.cancel();
    }
    consumed
  }
  pub fn tick(&mut self, now: f64) -> bool {
    if self.visible && self.expires > 0. && now >= self.expires {
      return self.cancel();
    }
    if self.target.is_some() && !self.visible && now >= self.since + DELAY {
      self.visible = true;
      self.consumed = self.touching && self.holding;
      return true;
    }
    false
  }
  fn retain(&mut self, targets: &[Hit]) {
    // Player-layer rest positions are input bookkeeping, not hint identity.
    if self.target.as_ref().is_some_and(|target| {
      !targets.iter().any(|candidate| {
        candidate.name == target.name
          && candidate.label == target.label
          && candidate.rect == target.rect
          && candidate.clip == target.clip
      })
    }) {
      self.target = None;
      self.visible = false;
    }
  }
}

fn storage() -> Option<web_sys::Storage> {
  web_sys::window()?.local_storage().ok().flatten()
}

#[derive(Clone, PartialEq)]
pub(crate) struct Popup {
  pub label: String,
  pub rect: Rect,
}

fn placement([x, y, w, h]: Rect, width: f64) -> Rect {
  let height = 48.;
  let (left, top) = if y < 80. {
    (x + (w - width) / 2., y + h + 8.)
  } else if x < 96. {
    (x + w + 12., y + (h - height) / 2.)
  } else {
    (x + (w - width) / 2., y - height - 8.)
  };
  [
    left.clamp(8., 1272. - width),
    top.clamp(8., 712.),
    width,
    height,
  ]
}

impl Ui {
  pub(crate) fn hint(&mut self, id: &str, label: &str, rect: Rect) {
    // Retained UI groups need complete targets even while help is disabled.
    // Hint gates hover/touch handling, so enabling help requires no cache rebuild.
    if !label.is_empty() {
      self.hints.push(Hit {
        name: id.into(),
        label: label.into(),
        rect: self.measure_rect(rect),
        clip: self.clip,
        player: None,
      });
    }
  }
  pub(crate) fn paint_hint(&mut self) {
    self.popup = None;
    self.v.hint.retain(&self.hints);
    let Some(target) = self.v.hint.target.clone().filter(|_| self.v.hint.visible) else {
      return;
    };
    let width = (self.text_width(&target.label, 22.) + 24.).clamp(120., 560.);
    let rect = self.measure_rect(placement(target.rect, width));
    self.region("control-hint", &target.label, "tooltip", rect);
    self.popup = Some(Popup {
      label: target.label,
      rect,
    });
  }
  pub(crate) fn paint_hint_surface(&mut self, popup: &Popup) {
    let rect = popup.rect;
    self.panel(rect, PANEL, GOLD);
    self.text(
      &popup.label,
      [rect[0] + 12., rect[1], rect[2] - 24., rect[3]],
      22.,
      TEXT,
    );
    self.tag("control-hint-text");
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  fn target(name: &str) -> Hit {
    Hit {
      name: name.into(),
      label: name.into(),
      rect: [0., 0., 64., 64.],
      clip: None,
      player: None,
    }
  }
  #[test]
  fn fades_take_one_hundred_ms_and_submit_the_final_frame() {
    let mut fade = Fade::default();
    assert!(!fade.active(0., false));
    fade.target(true, 600., false);
    assert_eq!(fade.frame(600., false), 0.);
    assert_eq!(fade.frame(650., false), 0.5);
    assert!(fade.active(700., false));
    assert_eq!(fade.frame(700., false), 1.);
    assert!(!fade.active(701., false));
    fade.target(false, 1000., false);
    assert_eq!(fade.frame(1000., false), 1.);
    assert_eq!(fade.frame(1050., false), 0.5);
    assert!(fade.active(1100., false));
    assert_eq!(fade.frame(1100., false), 0.);
    assert!(!fade.active(1101., false));
  }
  #[test]
  fn interrupted_fades_keep_the_visible_alpha_and_reduced_motion_is_immediate() {
    let mut fade = Fade::default();
    fade.target(true, 0., false);
    fade.target(false, 50., false);
    assert_eq!(fade.frame(50., false), 0.5);
    assert_eq!(fade.frame(100., false), 0.25);
    fade.target(true, 100., false);
    assert_eq!(fade.frame(100., false), 0.25);
    assert_eq!(fade.frame(200., false), 1.);
    fade.target(false, 300., true);
    assert_eq!(fade.frame(300., true), 0.);
    assert!(!fade.active(300., true));
    fade.target(true, 400., true);
    assert_eq!(fade.frame(400., true), 1.);
  }
  #[test]
  fn hover_waits_restarts_on_another_control_and_only_dirties_visibility_changes() {
    let mut hint = Hint::default();
    let first = target("first");
    let second = target("second");
    assert!(!hint.hover(Some(&first), 0.));
    assert!(!hint.tick(599.));
    assert!(hint.tick(600.));
    assert!(!hint.tick(601.));
    assert!(hint.hover(Some(&second), 700.));
    assert!(!hint.tick(1299.));
    assert!(hint.tick(1300.));
    assert!(hint.hover(None, 1400.));
    assert!(!hint.tick(3000.));
  }
  #[test]
  fn help_is_enabled_by_default_and_disabling_clears_visible_and_pending_hints() {
    let mut hint = Hint::default();
    let icon = target("icon");
    assert!(hint.enabled());
    hint.hover(Some(&icon), 0.);
    assert!(hint.tick(600.));
    hint.set_enabled(false);
    assert!(!hint.visible);
    hint.hover(Some(&icon), 1000.);
    hint.begin(Some(&icon), [20., 20.], 1100.);
    assert!(!hint.tick(2000.));
    assert!(!hint.release(2100.));
    hint.cancel();
    assert!(!hint.enabled());
    hint.set_enabled(true);
    hint.hover(Some(&icon), 3000.);
    assert!(!hint.tick(3599.));
    assert!(hint.tick(3600.));
    hint.hover(Some(&icon), 4000.);
    hint.set_enabled(false);
    assert!(!hint.tick(5000.));
  }
  #[test]
  fn touch_holds_explain_without_activating_then_expire_and_short_taps_are_not_consumed() {
    let mut hint = Hint::default();
    let icon = target("icon");
    hint.begin(Some(&icon), [20., 20.], 0.);
    assert!(!hint.release(100.));
    hint.begin(Some(&icon), [20., 20.], 1000.);
    assert!(hint.tick(1600.));
    assert!(hint.release(1700.));
    assert!(!hint.tick(3499.));
    assert!(hint.tick(3500.));
    assert!(!hint.visible);
  }
  #[test]
  fn movement_cancel_and_removed_controls_cannot_leave_stale_hints_or_activate_a_held_button() {
    let mut hint = Hint::default();
    let icon = target("icon");
    hint.begin(Some(&icon), [20., 20.], 0.);
    hint.travel([40., 20.]);
    assert!(!hint.tick(1000.));
    assert!(!hint.release(1001.));
    hint.begin(Some(&icon), [20., 20.], 2000.);
    hint.tick(2600.);
    hint.travel([40., 20.]);
    assert!(hint.release(2700.));
    hint.hover(Some(&icon), 3000.);
    hint.tick(3600.);
    hint.retain(&[]);
    assert!(!hint.visible);
  }
  #[test]
  fn suspension_hides_labels_and_prevents_an_interrupted_touch_from_activating() {
    let mut hint = Hint::default();
    let icon = target("icon");
    hint.begin(Some(&icon), [20., 20.], 0.);
    hint.suspend();
    assert!(!hint.tick(1000.));
    assert!(hint.release(1001.));
    hint.hover(Some(&icon), 2000.);
    hint.tick(2600.);
    hint.suspend();
    assert!(!hint.visible);
    assert!(!hint.release(2700.));
  }
  #[test]
  fn cached_player_input_bookkeeping_does_not_invalidate_a_visible_hint() {
    let mut hint = Hint::default();
    let mut icon = target("player");
    icon.player = Some((0, Some(icon.rect)));
    hint.hover(Some(&icon), 0.);
    hint.tick(600.);
    icon.player = Some((0, None));
    hint.retain(&[icon.clone()]);
    assert!(hint.visible);
    icon.rect[0] += 10.;
    hint.retain(&[icon]);
    assert!(!hint.visible);
  }
  #[test]
  fn labels_stay_inside_the_viewport_at_every_edge() {
    for anchor in [
      [0., 14., 72., 72.],
      [1190., 14., 72., 72.],
      [0., 348., 64., 54.],
      [900., 650., 60., 60.],
    ] {
      let [x, y, w, h] = placement(anchor, 560.);
      assert!(x >= 8. && y >= 8. && x + w <= 1272. && y + h <= 760.);
    }
  }
}
