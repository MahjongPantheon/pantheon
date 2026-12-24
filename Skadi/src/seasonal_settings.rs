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

//! Local device preference, available only during the inclusive holiday period.
use js_sys::Date;
use wasm_bindgen::JsValue;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Kind {
  Snow = 0,
  Sakura = 1,
}
impl Kind {
  fn key(self) -> &'static str {
    match self {
      Self::Snow => "skadi.snowEnabled",
      Self::Sakura => "skadi.sakuraEnabled",
    }
  }
  pub fn command(self) -> &'static str {
    match self {
      Self::Snow => "snow",
      Self::Sakura => "sakura",
    }
  }
  pub fn label(self) -> &'static str {
    match self {
      Self::Snow => "Snow effect",
      Self::Sakura => "Sakura effect",
    }
  }
  pub fn emission_rate(self) -> f32 {
    match self {
      Self::Snow => 26.,
      Self::Sakura => 13.,
    }
  }
}

pub struct Settings {
  pub kind: Kind,
  pub enabled: bool,
  pub available: bool,
  checked_at: f64,
  check_until: f64,
}
fn in_season(kind: Kind, month: u32, day: u32) -> bool {
  match kind {
    Kind::Snow => {
      (month == 11 && (20..=31).contains(&day)) || (month == 0 && (1..=10).contains(&day))
    }
    Kind::Sakura => {
      (month == 2 && (20..=31).contains(&day)) || (month == 3 && (1..=10).contains(&day))
    }
  }
}
fn storage() -> Option<web_sys::Storage> {
  web_sys::window()?.local_storage().ok().flatten()
}
impl Settings {
  pub fn new(kind: Kind) -> Self {
    let enabled = storage()
      .and_then(|store| store.get_item(kind.key()).ok().flatten())
      .as_deref()
      != Some("false");
    let mut settings = Self {
      kind,
      enabled,
      available: false,
      checked_at: f64::NEG_INFINITY,
      check_until: 0.,
    };
    settings.refresh(Date::now());
    settings
  }
  pub fn refresh(&mut self, now: f64) -> bool {
    if now >= self.checked_at && now < self.check_until {
      return false;
    }
    let date = Date::new(&JsValue::from_f64(now));
    let available = in_season(self.kind, date.get_month(), date.get_date());
    let changed = self.available != available;
    self.available = available;
    self.checked_at = now;
    date.set_hours(24);
    date.set_minutes(0);
    date.set_seconds(0);
    // Recheck at local midnight, or within a minute for clock/timezone changes.
    // No Date allocation or browser call is needed on ordinary animation frames.
    self.check_until = date.set_milliseconds(0).min(now + 60_000.);
    changed
  }
  pub fn invalidate(&mut self) {
    self.check_until = 0.;
  }
  pub fn toggle(&mut self) {
    if !self.available {
      return;
    }
    self.enabled = !self.enabled;
    if let Some(store) = storage() {
      let _ = store.set_item(self.kind.key(), if self.enabled { "true" } else { "false" });
    }
  }
  pub fn allowed(&self) -> bool {
    self.available && self.enabled
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn holiday_period_includes_only_december_twenty_through_january_ten() {
    // Months use JavaScript's zero-based local calendar.
    for (month, day, expected) in [
      (11, 19, false),
      (11, 20, true),
      (11, 31, true),
      (0, 1, true),
      (0, 10, true),
      (0, 11, false),
      (1, 1, false),
      (5, 20, false),
      (10, 30, false),
    ] {
      assert_eq!(in_season(Kind::Snow, month, day), expected);
    }
    assert!(!in_season(Kind::Snow, 0, 0));
    assert!(!in_season(Kind::Snow, 11, 32));
  }
  #[test]
  fn saved_preference_cannot_enable_snow_outside_the_season() {
    let mut settings = Settings {
      kind: Kind::Snow,
      enabled: true,
      available: false,
      checked_at: 0.,
      check_until: 0.,
    };
    assert!(!settings.allowed());
    settings.toggle();
    assert!(settings.enabled);
    settings.available = true;
    assert!(settings.allowed());
    settings.enabled = false;
    assert!(!settings.allowed());
  }
  #[test]
  fn sakura_period_includes_march_twenty_through_april_ten() {
    for (month, day, expected) in [
      (2, 19, false),
      (2, 20, true),
      (2, 31, true),
      (3, 1, true),
      (3, 10, true),
      (3, 11, false),
      (1, 28, false),
      (4, 1, false),
    ] {
      assert_eq!(in_season(Kind::Sakura, month, day), expected);
    }
  }
  #[test]
  fn seasonal_effects_never_overlap() {
    for month in 0..12 {
      for day in 1..=31 {
        assert!(!(in_season(Kind::Snow, month, day) && in_season(Kind::Sakura, month, day)));
      }
    }
  }
}
