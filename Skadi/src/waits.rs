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

//! Structural waits for replay danger highlights. Live games use only the
//! opportunities supplied by Njord and never infer concealed opponents' tiles.
use crate::model::Data;
use serde_json::Value as V;

fn complete(mut counts: [u8; 34], paired: bool) -> bool {
  let Some(i) = counts.iter().position(|&n| n > 0) else {
    return paired;
  };
  if !paired && counts[i] >= 2 {
    counts[i] -= 2;
    if complete(counts, true) {
      return true;
    }
    counts[i] += 2;
  }
  if counts[i] >= 3 {
    counts[i] -= 3;
    if complete(counts, paired) {
      return true;
    }
    counts[i] += 3;
  }
  if i < 27 && i % 9 < 7 && counts[i + 1] > 0 && counts[i + 2] > 0 {
    for n in &mut counts[i..=i + 2] {
      *n -= 1;
    }
    return complete(counts, paired);
  }
  false
}

fn waits(f: &V, seat: usize) -> Vec<usize> {
  let melds = f["melds"][seat].list();
  let draw = &f["drawn"];
  let mut counts = [0u8; 34];
  let mut len = 0;
  for id in f["hands"][seat].list() {
    if draw["seat"] == seat && draw["tile"] == *id {
      continue;
    }
    let Some(t) = id.as_u64().filter(|&n| n < 136) else {
      return vec![];
    };
    counts[t as usize / 4] += 1;
    len += 1;
    if len > 13 {
      return vec![];
    }
  }
  if len + 3 * melds.len() != 13 {
    return vec![];
  }
  let mut owned = counts;
  for id in melds.iter().flat_map(|m| m["tileIds"].list()) {
    if let Some(t) = id.as_u64().filter(|&n| n < 136) {
      owned[t as usize / 4] += 1;
    }
  }
  const ORPHANS: [usize; 13] = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  (0..34)
    .filter(|&i| {
      if owned[i] >= 4 {
        return false;
      }
      let mut hand = counts;
      hand[i] += 1;
      (melds.is_empty()
        && (hand.iter().filter(|&&n| n == 2).count() == 7
          || (ORPHANS.iter().all(|&t| hand[t] > 0) && ORPHANS.iter().any(|&t| hand[t] == 2))))
        || complete(hand, false)
    })
    .collect()
}

pub fn frame(f: &V) -> [Vec<usize>; 4] {
  std::array::from_fn(|seat| waits(f, seat))
}

#[cfg(test)]
mod tests {
  use super::*;
  use serde_json::json;
  #[test]
  fn special_hands_and_separate_draw() {
    let f = json!({"hands":[[0,32,36,68,72,104,108,112,116,120,124,128,132,133],
      [0,1,16,17,32,33,64,65,112,113,116,117,132]],"drawn":{"seat":0,"tile":133}});
    assert_eq!(frame(&f)[0].len(), 13);
    assert_eq!(frame(&f)[1], [33]);
  }
}
