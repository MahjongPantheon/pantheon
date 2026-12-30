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

import { expect as playwrightExpect, type Page, type Locator } from '@playwright/test';

type Control = {
  id: string;
  ancestors: string[];
  groups?: string[];
  name: string;
  role: string;
  label: string;
  text: string;
  source?: string;
  inViewport: boolean;
  visible: boolean;
  enabled: boolean;
  busy?: boolean;
  focused: boolean;
  value?: string;
  selection?: number[];
  pressed?: boolean;
  checked?: boolean;
  selected?: boolean;
  expanded?: boolean;
  bounds: { x: number; y: number; width: number; height: number };
};
type Match = string | RegExp;
type Query = { role?: string; name?: Match; text?: Match; exact?: boolean; pressed?: boolean };
const matches = (text: string, value?: Match, exact = false) =>
  value === undefined ||
  (typeof value === 'string' ? (exact ? text === value : text.includes(value)) : value.test(text));

/** Queries actual GUI controls; actions use browser pointer/keyboard, never synthetic DOM twins. */
export class CanvasLocator {
  constructor(
    readonly page: Page,
    private readonly queries: Query[] = [],
    private readonly index?: number
  ) {}
  getByRole(role: string, options: Omit<Query, 'role'> = {}) {
    return new CanvasLocator(this.page, [...this.queries, { role, ...options }]);
  }
  getByLabel(name: Match, options: { exact?: boolean } = {}) {
    return new CanvasLocator(this.page, [...this.queries, { role: 'textbox', name, ...options }]);
  }
  getByText(text: Match, options: { exact?: boolean } = {}) {
    return new CanvasLocator(this.page, [...this.queries, { text, ...options }]);
  }
  filter(options: { hasText: Match }) {
    return new CanvasLocator(this.page, [
      ...this.queries.slice(0, -1),
      { ...this.queries.at(-1), text: options.hasText },
    ]);
  }
  nth(index: number) {
    return new CanvasLocator(this.page, this.queries, index);
  }
  first() {
    return this.nth(0);
  }
  async all(): Promise<Control[]> {
    const all = await this.page
      .locator('.applicationCanvas')
      .evaluate((canvas: HTMLCanvasElement) =>
        (canvas as HTMLCanvasElement & { skadiControls(): Control[] }).skadiControls()
      );
    let selected = all;
    for (const [index, query] of this.queries.entries()) {
      const parents = new Set(selected.map((control) => control.id));
      selected = all.filter(
        (control) =>
          (index === 0 || control.ancestors.some((parent) => parents.has(parent))) &&
          (!query.role || control.role === query.role) &&
          matches(control.label, query.name, query.exact) &&
          matches(control.text || control.label, query.text, query.exact) &&
          (query.pressed === undefined || query.pressed === control.pressed)
      );
    }
    if (this.index !== undefined) selected = selected.slice(this.index, this.index + 1);
    return selected;
  }
  async snapshot() {
    const controls = await this.all();
    return controls.find((control) => control.visible) ?? controls[0];
  }
  async count() {
    return (await this.all()).filter((control) => control.visible).length;
  }
  async isVisible() {
    return (await this.all()).some((control) => control.visible);
  }
  async isEnabled() {
    return !!(await this.snapshot())?.enabled;
  }
  async boundingBox() {
    return (await this.snapshot())?.bounds ?? null;
  }
  async textContent() {
    const control = await this.snapshot();
    if (!control) return '';
    const descendants = await new CanvasLocator(this.page).all();
    return [control, ...descendants.filter((child) => child.ancestors.includes(control.id))]
      .filter((child) => child.visible)
      .map((child) => child.text)
      .filter(Boolean)
      .join(' ');
  }
  async getAttribute(name: string) {
    const control = await this.snapshot();
    return name === 'aria-pressed'
      ? String(control?.pressed)
      : name === 'aria-checked'
        ? String(control?.checked)
        : name === 'aria-expanded'
          ? String(control?.expanded)
          : name === 'aria-selected'
            ? String(control?.selected)
            : null;
  }
  async scrollIntoViewIfNeeded() {
    if ((await this.snapshot())?.inViewport) return;
    await this.focus();
  }
  async focus() {
    if ((await this.snapshot())?.focused) return;
    await this.page.locator('.applicationCanvas').focus();
    for (let attempt = 0; attempt < 100; attempt++) {
      await this.page.keyboard.press('Tab');
      const control = await this.snapshot();
      if (control?.focused) return;
    }
    throw new Error('Canvas control could not be focused');
  }
  async click(options: { clickCount?: number } = {}) {
    let picked!: Control;
    const ready = async () =>
      playwrightExpect
        .poll(async () => {
          picked = (await this.all()).find(
            (control) =>
              control.visible &&
              control.enabled &&
              Object.values(control.bounds).every(Number.isFinite) &&
              control.bounds.width > 0 &&
              control.bounds.height > 0
          )!;
          return !!picked;
        })
        .toBe(true);
    await ready();
    if (!picked.inViewport) {
      await this.focus();
      await ready();
    }
    const { x, y, width, height } = picked.bounds;
    await this.page.mouse.click(x + width / 2, y + height / 2, options);
  }
  async dblclick() {
    await this.click({ clickCount: 2 });
  }
  async fill(value: string) {
    await this.focus();
    await this.page.keyboard.press('ControlOrMeta+a');
    await this.page.keyboard.press('Backspace');
    await this.pressSequentially(value);
  }
  async press(key: string) {
    if (!(await this.snapshot())?.focused) await this.focus();
    await this.page.keyboard.press(key);
  }
  async pressSequentially(value: string) {
    for (const character of value) {
      if (/^[\x20-\x7e]$/.test(character))
        await this.page.keyboard.press(character === ' ' ? 'Space' : character);
      else {
        // Playwright insertText targets native editables. Dispatch the same real
        // browser key events for Unicode characters in the canvas editor.
        const session = await this.page.context().newCDPSession(this.page);
        try {
          await session.send('Input.dispatchKeyEvent', {
            type: 'keyDown',
            key: character,
            text: character,
          });
          await session.send('Input.dispatchKeyEvent', { type: 'keyUp', key: character });
        } finally {
          await session.detach();
        }
      }
    }
  }
}
export const canvasUi = (page: Page) => new CanvasLocator(page);

// Retain Playwright's polling and ordinary value assertions alongside canvas assertions.
type CanvasExpect = {
  (actual: CanvasLocator, message?: string): ReturnType<typeof playwrightExpect<Locator>>;
} & typeof playwrightExpect;
export const expect = new Proxy(playwrightExpect, {
  apply(target, thisArg, args) {
    const locator = args[0];
    if (!(locator instanceof CanvasLocator)) return Reflect.apply(target, thisArg, args);
    const assertions = (negated: boolean): unknown =>
      new Proxy(
        {},
        {
          get(_target, method: string) {
            if (method === 'not') return assertions(!negated);
            return async (expected?: unknown, options?: { timeout?: number }) => {
              const timeout = (
                typeof expected === 'object' && !(expected instanceof RegExp)
                  ? (expected as { timeout?: number })
                  : options
              )?.timeout;
              const polling = playwrightExpect.poll(
                async () => {
                  const controls = await locator.all();
                  const control = controls.find((item) => item.visible) ?? controls[0];
                  switch (method) {
                    case 'toBeVisible':
                      return controls.some((item) => item.visible);
                    case 'toBeInViewport':
                      return controls.some((item) => item.visible && item.inViewport);
                    case 'toBeHidden':
                      return !controls.some((item) => item.visible);
                    case 'toBeEnabled':
                      return !!control?.enabled;
                    case 'toBeDisabled':
                      return !!control && !control.enabled;
                    case 'toBeFocused':
                      return !!control?.focused;
                    case 'toHaveCount':
                      return controls.filter((item) => item.visible).length;
                    case 'toHaveValue':
                      return control?.value;
                    case 'toHaveText':
                    case 'toContainText':
                      return locator.textContent();
                    case 'toHaveAttribute':
                      return locator.getAttribute(expected as string);
                    default:
                      throw new Error('Unsupported canvas assertion: ' + method);
                  }
                },
                { timeout }
              );
              const result = negated ? polling.not : polling;
              if (
                [
                  'toBeVisible',
                  'toBeHidden',
                  'toBeEnabled',
                  'toBeDisabled',
                  'toBeFocused',
                  'toBeInViewport',
                ].includes(method)
              )
                await result.toBe(true);
              else if (method === 'toHaveAttribute') await result.toBe(options);
              else if (expected instanceof RegExp) await result.toMatch(expected);
              else if (method === 'toContainText') await result.toContain(expected);
              else await result.toBe(expected);
            };
          },
        }
      );
    return assertions(false);
  },
}) as CanvasExpect;
