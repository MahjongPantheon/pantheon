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

export function decideByActionPriority(vals: PlayerIngressReaction[]) {
  let outputAction: PlayerReaction;
  const rons = vals.filter((action) => action.type === 'declareRon');
  if (rons.length > 0) {
    outputAction = {
      type: 'declareRon',
      players: rons.map((action) => action.player),
    };
  } else {
    let highestPriorityCall: IngressReactionDeclareMeld | IngressReactionPass | undefined;
    for (const action of vals) {
      if (
        !highestPriorityCall ||
        (action.type === 'declareMeld' &&
          // kan always has most priority
          (action.meld.type === 'daiminkan' ||
            // pon should override chi and pass
            (action.meld.type === 'pon' &&
              (!highestPriorityCall ||
                highestPriorityCall.type === 'pass' ||
                (highestPriorityCall.type === 'declareMeld' &&
                  highestPriorityCall.meld.type === 'chi'))) ||
            // chi should override only pass
            (action.meld.type === 'chi' &&
              (!highestPriorityCall || highestPriorityCall.type === 'pass'))))
      ) {
        highestPriorityCall = action as IngressReactionPass | IngressReactionDeclareMeld;
      }
    }

    if (highestPriorityCall && highestPriorityCall?.type !== 'pass') {
      outputAction = {
        type: 'declareMeld',
        player: highestPriorityCall.player,
        meld: highestPriorityCall.meld,
      };
    } else {
      outputAction = { type: 'pass' };
    }
  }

  return outputAction;
}
