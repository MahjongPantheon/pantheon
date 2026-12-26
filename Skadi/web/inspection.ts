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

import type { Client } from '../pkg/skadi_rust';
import type { Bridge } from './bridge';
import { needsLandscapeOrientation } from '../app/platform';

type Rect = [number, number, number, number];
type Node = {
  name: string;
  semanticName?: string;
  role: string;
  label: string;
  text: string;
  rect: Rect;
  enabled: boolean;
  alpha: number;
  focused?: boolean;
  pressed?: boolean;
  source?: string;
  asset?: string;
  crop?: Rect;
  fontSize?: number;
  fontFamily?: string;
  textAlign?: string;
  color?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  metadata?: Record<string, unknown>;
  border?: number;
  clip?: Rect;
  groups?: string[];
  explicitChildren?: boolean;
};
const inside = (a: Rect, b: Rect) =>
  a[0] >= b[0] && a[1] >= b[1] && a[0] + a[2] <= b[0] + b[2] && a[1] + a[3] <= b[1] + b[3];
const names: Record<string, string> = {
  'lobby:0': 'common-lobby',
  ai: 'practice',
  join: 'join-match',
  back: 'menu-back',
  'open:characters': 'characters-open',
  'open:events': 'event-lobbies',
  settings: 'game-settings',
  'open:messages': 'messages-open',
  compose: 'chat-message',
  send: 'chat-send',
  watch: 'watch-games',
  'open:shop': 'shop-open',
  'open:profile': 'player-nickname',
  'mahjong-cafe-anime.avif': 'menu-background',
  'coin.svg': 'coin-icon',
  'ticket-silver.svg': 'silver-ticket-icon',
  'ticket-gold.svg': 'gold-ticket-icon',
  'gem.svg': 'gem-icon',
  'open:SILVER': 'ticket-SILVER',
  'open:GOLD': 'ticket-GOLD',
};
const controlName = (node: Node) =>
  node.semanticName ??
  names[node.name] ??
  node.name.replace(/^(view|select|lobby):/, (prefix) =>
    prefix === 'lobby:' ? 'event-' : prefix.slice(0, -1) + '-'
  );

const stablePixel = (value: number) =>
  Math.abs(value - Math.round(value)) < 1e-8 ? Math.round(value) : value;

/** Read actual Rust draw records; automation continues to use browser input. */
export function canvasControls(client: Client, canvas: HTMLCanvasElement) {
  const nodes = JSON.parse(client.controls()) as Node[];
  const box = canvas.getBoundingClientRect();
  const nodeId = (index: number) =>
    nodes[index].name === 'game-hud' ? 'group:Game HUD' : 'rust:' + index;
  // Only containers can be ancestors. Most draw records are text/image leaves;
  // scanning them for every node made inspection stall animated profile headers.
  const parents = nodes.flatMap((parent, index) =>
    parent.alpha > 0 &&
    ['button', 'dialog', 'region', 'group', 'row', 'tooltip', 'timer'].includes(parent.role)
      ? [{ parent, index }]
      : []
  );
  return nodes.map((node, index) => {
    const [x, y, width, height] = node.rect;
    const ancestors = parents.flatMap(({ parent, index: i }) =>
      i !== index &&
      ((!parent.explicitChildren && inside(node.rect, parent.rect)) ||
        node.groups?.includes(parent.name))
        ? [nodeId(i)]
        : []
    );
    const label =
      node.label ||
      (node.role === 'button'
        ? nodes
            .filter((child) => child !== node && child.text && inside(child.rect, node.rect))
            .map((child) => child.text)
            .join(' ')
        : '');
    return {
      ...node,
      color: node.color,
      fontFamily: node.fontFamily,
      fontSize: node.fontSize,
      command: node.name,
      name: controlName(node),
      id: nodeId(index),
      ancestors,
      label,
      visible: node.alpha > 0 && !canvas.hidden,
      inViewport:
        x + width > 0 &&
        y + height > 0 &&
        x < 1280 &&
        y < 768 &&
        (!node.clip || inside(node.rect, node.clip)),
      bounds: {
        x: stablePixel(box.x + (x * box.width) / 1280),
        y: stablePixel(box.y + (y * box.height) / 768),
        width: stablePixel((width * box.width) / 1280),
        height: stablePixel((height * box.height) / 768),
      },
    };
  });
}
export function applicationInspection(
  client: Client,
  canvas: HTMLCanvasElement | (() => HTMLCanvasElement),
  bridge: Bridge,
  frame: () => void
) {
  return {
    state: () => ({
      ...bridge.inspectMenu(),
      headerPhase: JSON.parse(client.status()).headerPhase,
      screen: JSON.parse(client.status()).loading
        ? 'loading'
        : needsLandscapeOrientation()
          ? 'rotate'
          : bridge.inspectMenu().screen,
    }),
    controls: () =>
      canvasControls(client, typeof canvas === 'function' ? canvas() : canvas).map((c) => ({
        ...c,
        type: c.role === 'img' ? 'Image' : c.role === 'button' ? 'Button' : 'TextBlock',
      })),
    frame: async () => {
      frame();
      await Promise.resolve();
    },
    graphics: () => client.loaded_urls().map((source) => ({ source, loaded: true })),
    scroll: (_name: string, value: number) => client.scroll_to(value),
  };
}
