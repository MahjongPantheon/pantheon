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

import { currentScene } from './sceneInspection';
import { EngineStore } from './engineStore';
import { cosmetics } from '../gui/settings/cosmetics';

/** Bounded observations of native transforms and upload revisions, enabled by tests only. */
export function sceneObservers() {
  const after = EngineStore.LastCreatedScene.onAfterRenderObservable;
  let stopTile: (() => void) | undefined, stopDraws: (() => void) | undefined;
  let tileFrames: any[] = [],
    drawEvents: any[] = [],
    announcementFrames: any[] = [];
  let dealFrames: any[] = [];
  let winFrames: any[] = [];
  let stopWins: (() => void) | undefined;
  let watchingAnnouncements = false;
  const controls = () => currentScene()!.controls() as any[];
  const node = (name: string) => controls().find((c) => c.name === name);
  const ratio = () => currentScene()!.client.interface_canvas().width / 1280;
  return {
    async interfaceBlocks() {
      const entries = controls();
      const scale = ratio();
      return currentScene()!
        .inspect()
        .panels.map((panel: any, index: number) => {
          const [x, y, w, h] = panel.rect;
          const owners = entries.filter((c) =>
            c.rect.every((v: number, i: number) => Math.abs(v - panel.rect[i]) < 0.00001)
          );
          const owner =
            owners.find((c) => ['presentation', 'group', 'region'].includes(c.role)) ?? owners[0];
          const overflowingText = entries
            .filter(
              (c) =>
                c.text &&
                c.metadata?.textWidth > c.rect[2] + 1 / scale &&
                c.rect[0] >= x &&
                c.rect[1] >= y &&
                c.rect[0] + c.rect[2] <= x + w &&
                c.rect[1] + c.rect[3] <= y + h
            )
            .map((c) => c.name);
          return {
            name: owner?.name ?? `panel-${index}`,
            background: panel.background,
            nested: panel.background === '#1C1724',
            shadow: panel.shadow,
            overflowingText,
            corners: panel.outline.flatMap(([px, py]: number[], i: number, points: number[][]) => {
              const next = points[(i + 1) % points.length];
              const dx = Math.abs(next[0] - px) * scale,
                dy = Math.abs(next[1] - py) * scale;
              return dx > 0.001 && dy > 0.001 ? [{ dx, dy }] : [];
            }),
          };
        });
    },
    async greeting() {
      const view = currentScene()!.inspect().greeting;
      const scale = currentScene()!.canvas.getBoundingClientRect().width / 1280;
      return {
        ...view,
        panels: view.panels.map((p: any) => ({
          ...p,
          portrait: {
            ...p.portrait,
            height: p.portrait.height * scale,
            headSize: p.portrait.headSize * scale,
          },
        })),
      };
    },
    roundResults() {
      const entries = controls(),
        dialog = node('round-results');
      const texts = Object.fromEntries(
        entries.filter((c) => c.text && c.name).map((c) => [c.name, c.text])
      );
      const r = ratio(),
        box = currentScene()!.canvas.getBoundingClientRect();
      const plate = node('round-results-winner-nameplate'),
        winner = node('round-results-winner');
      const yaku = node('round-results-yaku');
      const named = entries.filter((c) => /^round-yaku-.*-(name|value)$/.test(c.name));
      const tiles = entries.filter(
        (c) => c.name.startsWith('round-') && c.metadata?.tileId != null
      );
      const summary = node('round-results-summary') ?? node('round-results-score-background');
      return {
        visible: !!dialog?.visible,
        alpha: dialog?.alpha ?? 0,
        page: dialog?.metadata?.page,
        payments: dialog?.metadata?.payments,
        sessionAlpha: node('session-results')?.alpha,
        sessionRows: entries
          .filter((c) => c.name.startsWith('session-result-') && c.role === 'row')
          .map((c) => ({ name: c.name, alpha: c.alpha })),
        panel: summary && { left: summary.rect[0] * r, top: summary.rect[1] * r },
        roundFontSize: node('round-results-subtitle')?.fontSize! * r,
        windFontSizes: entries
          .filter((c) => c.name.startsWith('round-result-wind-'))
          .map((c) => c.fontSize! * r),
        portrait: node('round-results-character')?.source,
        winnerNameplate: plate &&
          winner && {
            name: winner.text,
            width: plate.rect[2] * r,
            labelWidth: winner.rect[2] * r,
            textWidth: winner.metadata.textWidth * r,
            left: plate.rect[0] * r,
            right: (plate.rect[0] + plate.rect[2]) * r,
            canvasWidth: currentScene()!.client.interface_canvas().width,
          },
        indicators: entries
          .filter((c) => /^round-(dora|ura)-indicator-\d$/.test(c.name))
          .map((c) => ({
            row: c.name.includes('-ura-') ? 'ura' : 'dora',
            id: c.metadata?.tileId ?? undefined,
            closed: c.metadata?.tileId == null,
            top: c.metadata.top * r,
          })),
        tiles: tiles.map((c) => ({
          name: c.name,
          id: c.metadata.tileId,
          sideways: c.metadata.sideways,
          left: c.metadata.left * r,
          top: c.metadata.top * r,
          bounds: {
            left: c.bounds.x,
            top: c.bounds.y,
            right: c.bounds.x + c.bounds.width,
            bottom: c.bounds.y + c.bounds.height,
          },
        })),
        arrows: entries
          .filter((c) => c.name.startsWith('round-payment-'))
          .reduce((n, c) => n + (c.metadata?.paymentCount ?? 0), 0),
        arrowheads: entries.filter((c) => c.name.startsWith('round-payment-')).length,
        tableAvatars: entries.filter((c) => /^hud-player-\d$/.test(c.name) && c.visible).length,
        texts,
        yaku: {
          fontSizes: Object.fromEntries(named.map((c) => [c.name, c.fontSize])),
          rows: named.filter((c) => c.name.endsWith('-name')).map((c) => c.alpha),
          x: yaku ? yaku.bounds.x + yaku.bounds.width / 2 : box.x,
          y: yaku ? yaku.bounds.y + yaku.bounds.height / 2 : box.y,
          visible: !!yaku?.visible,
          scrollable: currentScene()!.status().scroll > 0,
          scroll: currentScene()!.status().scroll,
        },
      };
    },
    async yakuInkHeights() {
      const context = currentScene()!.client.interface_canvas().getContext('2d')!,
        r = ratio();
      return Object.fromEntries(
        controls()
          .filter((c) => /^round-yaku-.*-(name|value)$/.test(c.name))
          .map((c) => {
            const [left, top, width, height] = c.rect.map((v: number) => Math.round(v * r));
            const pixels = context.getImageData(left, top, width, height).data;
            const lines = new Set<number>();
            for (let i = 0; i < pixels.length; i += 4)
              if (pixels[i] > 125) lines.add(Math.floor(i / (width * 4)));
            return [c.name, lines.size];
          })
      );
    },
    async drawAnnouncement() {
      const shadow = node('hud-draw-announcement')?.metadata?.shadow;
      const hex = typeof shadow?.color === 'string' && /^#([0-9a-f]{6})$/i.exec(shadow.color);
      return hex
        ? {
            ...shadow,
            color: `rgba(${[0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).join(', ')}, 1)`,
          }
        : shadow;
    },
    async actionAppearance() {
      return controls()
        .filter((c) => c.role === 'button' && c.metadata?.actionAppearance)
        .map((c) => ({
          ...c.metadata.actionAppearance,
          background: c.metadata.actionAppearance.background.replace(/,\s*/g, ', '),
        }));
    },
    async resultTileColors() {
      const client = currentScene()!.client;
      const sourceImage = client.result_face_image(0) as HTMLImageElement;
      return controls()
        .filter(
          (c) => /^round-(hand-|meld-|winning-tile)/.test(c.name) && c.metadata?.tileId != null
        )
        .map((c) => {
          const image = client.result_face_image(c.metadata.tileId) as
            | HTMLCanvasElement
            | HTMLImageElement;
          const canvas = document.createElement('canvas');
          const [sx, sy, sw, sh] = client.result_face_rect(c.metadata.tileId, true).map(Number);
          const [ox, oy] = client.result_face_rect(c.metadata.tileId, false).map(Number);
          canvas.width = sw;
          canvas.height = sh;
          const context = canvas.getContext('2d')!;
          context.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
          const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
          context.clearRect(0, 0, sw, sh);
          context.drawImage(sourceImage, ox, oy, sw, sh, 0, 0, sw, sh);
          const source = context.getImageData(0, 0, sw, sh).data;
          let ink = 0,
            red = 0,
            tint = 0,
            sourceWhite = 0,
            white = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (source[i + 3] < 200) continue;
            const brightness = Math.min(source[i], source[i + 1], source[i + 2]);
            if (brightness >= 243) {
              sourceWhite++;
              if (data[i + 3] >= 200 && Math.min(data[i], data[i + 1], data[i + 2]) >= 254) white++;
            }
            // White paint and its antialiased boundary are not red pigment.
            if (brightness > 178) continue;
            ink++;
            if (data[i + 3] < 200) continue;
            if (data[i] > data[i + 1] * 2 && data[i] > data[i + 2] * 2) red++;
            if (
              Math.abs(data[i] - 168) <= 1 &&
              Math.abs(data[i + 1] - 50) <= 1 &&
              Math.abs(data[i + 2] - 50) <= 1
            )
              tint++;
          }
          return {
            name: c.name,
            id: c.metadata.tileId,
            red: red / Math.max(1, ink),
            tint: tint / Math.max(1, ink),
            ink,
            sourceWhite,
            white,
          };
        });
    },
    async gameStatus() {
      const entries = controls(),
        clock = node('hud-clock-panel'),
        timer = node('hud-decision-clock'),
        signal = node('hud-connection'),
        furiten = node('hud-furiten-panel');
      return {
        signalBars: signal?.metadata?.bars,
        connection: signal?.metadata?.text,
        timer: timer?.text,
        furiten: {
          background: furiten?.metadata?.background,
          centerX: furiten ? furiten.bounds.x + furiten.bounds.width / 2 : 0,
          bottom: furiten ? furiten.bounds.y + furiten.bounds.height : 0,
        },
        clock: {
          ...clock?.metadata,
          visible: !!clock?.visible,
          fontSize: (timer?.fontSize ?? 0) * ratio(),
          alpha: clock?.alpha ?? 0,
          top: clock?.bounds.y ?? 0,
          bottom: clock ? clock.bounds.y + clock.bounds.height : 0,
          left: clock?.bounds.x ?? 0,
          right: clock ? clock.bounds.x + clock.bounds.width : 0,
        },
        bars: entries
          .filter((c) => c.name.startsWith('hud-signal-bar-'))
          .map((c) => ({ height: c.rect[3] * ratio(), color: c.metadata?.color })),
      };
    },
    async watchWinningHands() {
      stopWins?.();
      winFrames = [];
      const observer = after.add(() => {
        const scene = currentScene()!,
          view = scene.inspect(),
          state = scene.state();
        const hands = [0, 1, 2, 3].flatMap((seat) => {
          const tiles = view.tiles.filter(
            (tile: any) => tile.zone === 'reveal' && tile.seat === seat
          );
          if (!tiles.length) return [];
          const id = state.players[seat].id,
            drawnId = state.currentGame.roundConfirmationScreen?.revealedHands?.[id]?.drawnTile;
          const base = tiles.find((t: any) => t.id !== drawnId) ?? tiles[0],
            drawn = tiles.find((t: any) => t.id === drawnId);
          return [
            {
              seat,
              tilt: base.rotation[2],
              drawn: drawn && { tilt: drawn.rotation[2] - base.rotation[2], world: drawn.matrix },
            },
          ];
        });
        winFrames.push({
          at: performance.now(),
          effects: view.activeEffects.length,
          effectAnchors: view.activeEffects.map(({ cosmeticEffect, anchor }: any) => ({
            cosmeticEffect,
            anchor,
          })),
          hands,
        });
        if (winFrames.length >= 600) stopWins?.();
      });
      stopWins = () => after.remove(observer);
    },
    winningHandFrames: () => winFrames,
    async holdLoadingProgress(progress: { completed: number; total: number }) {
      const client = currentScene()!.client;
      client.loading_hide();
      client.loading_progress(progress.completed, progress.total);
      client.loading_display(performance.now());
    },
    restoreLoadingProgress() {
      currentScene()!.client.loading_override_clear();
    },
    async loading() {
      const scene = currentScene()!,
        status = scene.status(),
        background = node('loading-background'),
        bounds = scene.canvas.getBoundingClientRect();
      return {
        visible: status.loading,
        layerEnabled: status.loading,
        pickingEnabled: status.loading,
        blocksInput: status.loading,
        background: { source: background?.source ?? '', loaded: !!background?.source },
        bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height },
      };
    },
    doraHighlights: () =>
      [0, 1, 2, 3, 4].map((index) => {
        const data = node(`hud-dora-${index}`)?.metadata;
        const r = ratio();
        return {
          border: data?.border ?? 0,
          background: data?.background,
          content: data?.content && {
            left: data.content[0] * r,
            top: data.content[1] * r,
            width: data.content[2] * r,
            height: data.content[3] * r,
          },
        };
      }),
    automationText: () =>
      ['sortHand', 'win', 'passMelds', 'drawDiscard'].map((id) => {
        const label = node(`hud-auto-${id}-long`);
        const r = ratio();
        return {
          text: label.text,
          fontSize: label.fontSize * r,
          textWidth: label.metadata.textWidth * r,
          availableWidth: label.rect[2] * r,
          ratio: r,
        };
      }),
    tableSurface: () => currentScene()!.inspect().tableSurface,
    surfaceColors: () => JSON.parse(currentScene()!.client.surface_colors()),
    riichiSticks: () => currentScene()!.inspect().riichiSticks,
    async customization() {
      const scene = currentScene()!,
        state = scene.state(),
        view = scene.inspect();
      const effects = view.activeEffects;
      const back = state.back;
      return {
        preferences: cosmetics(),
        shared: state.cosmetics,
        back: {
          id: back,
          color: '#FFFFFF',
          texture: scene.client.loaded_image('cosmetics/back-' + back + '.avif')?.src,
          rotation: back === 'cedar' ? Math.PI / 2 : 0,
          placements: view.backPlacements,
        },
        effects,
        effectLayers: effects.length ? 1 : 0,
        models: view.models.sticks
          .filter(([, count]: [string, number]) => count > 0)
          .map(([id]: [string]) => id),
      };
    },
    async tileBounds() {
      const scene = currentScene()!,
        box = scene.canvas.getBoundingClientRect();
      return scene.inspect().tiles.map((tile: any) => {
        const [x, y, width, height] = tile.bounds;
        return {
          tileId: tile.id,
          seat: tile.side,
          zone: tile.zone,
          x: box.x + ((x + width / 2) * box.width) / 1280,
          y: box.y + ((y + height / 2) * box.height) / 768,
          width: (width * box.width) / 1280,
          height: (height * box.height) / 768,
          left: box.x + (x * box.width) / 1280,
          right: box.x + ((x + width) * box.width) / 1280,
          top: box.y + (y * box.height) / 768,
          bottom: box.y + ((y + height) * box.height) / 768,
        };
      });
    },
    async hudPaints() {
      return { ...currentScene()!.inspect().paintCounts };
    },
    async characterAssignments() {
      return currentScene()!.inspect().characters;
    },
    async avatars() {
      return currentScene()!
        .state()
        .players.map((p: any, side: number) => ({
          id: p.id,
          source: node(`hud-avatar-${side}`)?.source,
        }));
    },
    async avatarShadows() {
      return [0, 1, 2, 3].map((side) => {
        const metadata = node(`hud-player-shadow-${side}`)?.metadata;
        return { blur: metadata?.blur, offsetY: metadata?.offsetY, clipped: metadata?.clipped };
      });
    },
    async nameplates() {
      return [0, 1, 2, 3].map((side) => {
        const plate = node(`hud-player-nameplate-${side}`),
          title = node(`hud-player-name-${side}`),
          r = ratio();
        return {
          name: title?.text,
          width: plate.rect[2] * r,
          labelWidth: title.rect[2] * r,
          textWidth: title.metadata.textWidth * r,
          left: plate.rect[0] * r,
          right: (plate.rect[0] + plate.rect[2]) * r,
          shadowLeft: plate.metadata.shadowLeft * r,
          shadowRight: plate.metadata.shadowRight * r,
          canvasWidth: currentScene()!.client.interface_canvas().width,
        };
      });
    },
    async rankBadges() {
      return Promise.all(
        [0, 1, 2, 3].map(async (side) => {
          const image = node(`hud-rank-stars-${side}`),
            avatar = node(`hud-avatar-${side}`),
            r = ratio();
          const source = image?.source;
          return {
            stars: Number(image?.metadata?.stars ?? 0),
            loaded: !!source,
            visible: !!image?.visible,
            background: '',
            right: ((image?.rect[0] ?? 0) + (image?.rect[2] ?? 0)) * r,
            top: (image?.rect[1] ?? 0) * r,
            avatarRight: ((avatar?.rect[0] ?? 0) + (avatar?.rect[2] ?? 0)) * r,
            avatarTop: (avatar?.rect[1] ?? 0) * r,
          };
        })
      );
    },
    async announcements() {
      return currentScene()!.inspect().announcements;
    },
    async watchAnnouncements() {
      announcementFrames = [];
      if (watchingAnnouncements) return;
      watchingAnnouncements = true;
      after.add(() => {
        const shown = currentScene()!.inspect().announcements;
        const frame = {
          actors: shown.map((c: any) => c.actor),
          alpha: shown.map((c: any) => c.alpha),
        };
        if (JSON.stringify(frame) !== JSON.stringify(announcementFrames.at(-1))) {
          announcementFrames.push(frame);
          if (announcementFrames.length > 120) announcementFrames.shift();
        }
      });
    },
    announcementFrames: () => announcementFrames,
    async watchTile(id: number) {
      stopTile?.();
      tileFrames = [];
      let sawFlight = false;
      const capture = () => {
        const scene = currentScene()!,
          view = scene.inspect(),
          tile = view.tiles.find((t: any) => t.id === id);
        if (!tile) return;
        const m = tile.matrix as number[];
        const scale = [
          Math.hypot(m[0], m[1], m[2]),
          Math.hypot(m[4], m[5], m[6]),
          Math.hypot(m[8], m[9], m[10]),
        ];
        // Decompose the matrix actually submitted in Rust's instance buffer.
        const a = m[0] / scale[0],
          b = m[4] / scale[1],
          c = m[8] / scale[2],
          d = m[1] / scale[0],
          e = m[5] / scale[1],
          f = m[9] / scale[2],
          g = m[2] / scale[0],
          h = m[6] / scale[1],
          i = m[10] / scale[2];
        const w = Math.sqrt(Math.max(0, 1 + a + e + i)) / 2;
        const rotation =
          w > 1e-6
            ? [(h - f) / (4 * w), (c - g) / (4 * w), (d - b) / (4 * w), w]
            : [
                Math.sqrt(Math.max(0, (a + 1) / 2)),
                Math.sign(b + d) * Math.sqrt(Math.max(0, (e + 1) / 2)),
                Math.sign(c + g) * Math.sqrt(Math.max(0, (i + 1) / 2)),
                0,
              ];
        tileFrames.push({
          at: performance.now(),
          position: m.slice(12, 15),
          rotation,
          scale,
          visibility: tile.opacity,
          backCrop: tile.backCrop,
          flying: tile.flying,
          shadows: { present: tile.shadow, uploads: view.shadows.uploads, maps: view.shadows.maps },
        });
        sawFlight ||= tile.flying;
        if ((sawFlight && !tile.flying) || tileFrames.length >= 120) stopTile?.();
      };
      const observer = after.add(capture);
      stopTile = () => after.remove(observer);
      capture();
    },
    tileMotion: () => tileFrames,
    async watchDraws() {
      stopDraws?.();
      drawEvents = [];
      let previous = currentScene()!.inspect(),
        count = currentScene()!.state().currentRound.tilesRemaining,
        announcing = previous.announcements.length > 0,
        frames = 0;
      const observer = after.add(() => {
        const scene = currentScene()!,
          view = scene.inspect(),
          nextCount = scene.state().currentRound.tilesRemaining,
          nextAnnouncing = view.announcements.length > 0;
        const meldTiles = view.tiles.filter((t: any) => t.zone === 'meld').length;
        const record = (kind: string, tileId?: number) =>
          drawEvents.push({
            kind,
            count: nextCount,
            meldTiles,
            tileId,
            announcing: nextAnnouncing,
          });
        if (nextAnnouncing !== announcing)
          record(nextAnnouncing ? 'announcement-start' : 'announcement-end');
        if (nextCount !== count) record('wall');
        for (const tile of view.tiles)
          if ((tile.animations.draw ?? 0) > (previous.animationCounts?.[tile.key]?.draw ?? 0))
            record('draw', tile.id);
        count = nextCount;
        announcing = nextAnnouncing;
        previous = view;
        if (++frames >= 600 || drawEvents.length >= 100) stopDraws?.();
      });
      stopDraws = () => after.remove(observer);
    },
    drawEvents: () => drawEvents,
    drawFrames: () => drawEvents,
    beginDeal() {
      dealFrames = [];
      const observer = after.add(() => {
        const scene = currentScene()!,
          view = scene.inspect(),
          tiles = view.tiles.filter((t: any) => t.zone === 'hand' && t.alpha > 0);
        const counts = [0, 1, 2, 3].map((seat) => tiles.filter((t: any) => t.seat === seat).length);
        if (counts.join() !== dealFrames.at(-1)?.counts.join())
          dealFrames.push({
            counts,
            localOrder: tiles
              .filter((t: any) => t.seat === 0)
              .sort((a: any, b: any) => a.position[2] - b.position[2])
              .map((t: any) => t.id),
            at: performance.now(),
            busy: view.activity.presentation.busy,
            interactive: tiles.some((t: any) => t.interactive),
          });
      });
      return () => after.remove(observer);
    },
    dealFrames: () => dealFrames,
  };
}
