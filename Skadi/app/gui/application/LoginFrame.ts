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

import { i18n } from '../../i18n';
import { env } from '../../env';
import {
  embeddedLoginPath,
  isEmbeddedLoginMessage,
  type EmbeddedLoginMessage,
} from '../../../../Common/embeddedLogin';
import type { MenuModel } from './MenuModel';

/** Forseti owns every native authentication control; Skadi hosts and verifies the result. */
export class LoginFrame {
  private readonly root = document.createElement('div');
  private readonly panel = document.createElement('section');
  private readonly loading = document.createElement('div');
  private iframe?: HTMLIFrameElement;
  private fade?: Animation;
  private closing = false;
  private nonce = '';
  private contentHeight = 160;
  private lastError = '';
  private readonly origin = new URL(env.urls.forseti).origin;
  private readonly message = (event: MessageEvent) => {
    if (
      this.closing ||
      !this.iframe ||
      event.origin !== this.origin ||
      event.source !== this.iframe.contentWindow ||
      !isEmbeddedLoginMessage(event.data, this.nonce)
    )
      return;
    switch (event.data.type) {
      case 'pantheon.login.ready':
        this.contentHeight = event.data.height;
        if (!this.loading.hidden) this.lastError = '';
        this.loading.hidden = true;
        this.iframe.style.visibility = 'visible';
        this.root.setAttribute('aria-busy', 'false');
        this.sendLanguage();
        this.refresh(true);
        this.resize();
        break;
      case 'pantheon.login.state':
        this.model.embeddedLoginLocked = event.data.locked;
        break;
      case 'pantheon.login.guest':
        if (!this.model.embeddedLoginLocked) void this.model.loginGuest();
        break;
      case 'pantheon.login.complete':
        void this.model.completeForsetiLogin();
        break;
      case 'pantheon.login.close':
        if (!this.model.embeddedLoginLocked && this.model.guest) void this.model.start();
        break;
      case 'pantheon.login.error':
      case 'pantheon.login.language':
        break;
    }
  };
  private readonly resize = () => {
    const viewport = window.visualViewport;
    this.root.style.height = viewport ? viewport.height + 'px' : '100dvh';
    this.root.style.top = viewport ? viewport.offsetTop + 'px' : '0';
    this.panel.style.height =
      Math.max(1, Math.min(this.contentHeight, (viewport?.height ?? window.innerHeight) - 24)) +
      'px';
  };
  private readonly unsubscribe: () => void;

  constructor(private readonly model: MenuModel) {
    this.root.className = 'skadiLoginOverlay';
    this.root.hidden = true;
    this.root.setAttribute('role', 'region');
    this.panel.className = 'skadiLoginPanel';
    this.loading.className = 'skadiLoginLoading';
    this.loading.setAttribute('role', 'progressbar');
    const spinner = document.createElement('span');
    spinner.className = 'skadiLoginSpinner';
    spinner.setAttribute('aria-hidden', 'true');
    this.loading.append(spinner);
    this.panel.append(this.loading);
    this.root.append(this.panel);
    const translate = () => {
      this.root.setAttribute('aria-label', i18n._t('Log in'));
      this.loading.setAttribute('aria-label', i18n._t('Loading…'));
      if (this.iframe) this.iframe.title = i18n._t('Log in');
      this.sendLanguage();
    };
    this.unsubscribe = i18n.subscribe(translate);
    translate();
    window.addEventListener('message', this.message);
    window.addEventListener('resize', this.resize);
    window.visualViewport?.addEventListener('resize', this.resize);
    window.visualViewport?.addEventListener('scroll', this.resize);
  }

  refresh(visible: boolean) {
    if (!visible) {
      this.close();
      return;
    }
    const opacity = this.closing ? getComputedStyle(this.root).opacity : '0';
    if (this.closing) this.close(true);
    if (!this.root.isConnected) {
      this.root.hidden = false;
      this.root.inert = false;
      this.root.style.pointerEvents = '';
      document.body.append(this.root);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        this.fade = this.root.animate([{ opacity }, { opacity: '1' }], {
          duration: 200,
          easing: 'ease-in-out',
        });
    }
    if (this.model.error && this.model.error !== this.lastError && this.iframe) {
      this.iframe.contentWindow?.postMessage(
        {
          type: 'pantheon.login.error',
          nonce: this.nonce,
          message: this.model.error,
        } satisfies EmbeddedLoginMessage,
        this.origin
      );
    }
    this.lastError = this.model.error;
    this.resize();
    if (this.iframe) return;
    this.contentHeight = 160;
    this.loading.hidden = false;
    this.root.setAttribute('aria-busy', 'true');
    this.nonce = Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
      value.toString(16).padStart(8, '0')
    ).join('');
    const url = new URL(embeddedLoginPath, env.urls.forseti);
    url.searchParams.set('parentOrigin', window.location.origin);
    url.searchParams.set('nonce', this.nonce);
    if (import.meta.env.DEV && location.pathname === '/screen-preview')
      url.searchParams.set('preview', '1');
    if (this.model.screen === 'register') url.searchParams.set('tab', 'register');
    else if (
      import.meta.env.DEV &&
      location.pathname === '/screen-preview' &&
      this.model.loginMode === 'code'
    )
      url.searchParams.set('tab', 'code');
    this.iframe = document.createElement('iframe');
    this.iframe.title = i18n._t('Log in');
    this.iframe.referrerPolicy = 'origin';
    this.iframe.allow = 'clipboard-write';
    this.iframe.setAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'
    );
    this.iframe.style.visibility = 'hidden';
    this.iframe.src = url.href;
    this.panel.append(this.iframe);
    this.resize();
  }

  private close(immediate = false) {
    if (!this.root.isConnected) return;
    if (!immediate && this.closing) return;
    this.model.embeddedLoginLocked = false;
    if (!immediate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.closing = true;
      this.root.inert = true;
      this.root.style.pointerEvents = 'none';
      const opacity = getComputedStyle(this.root).opacity;
      this.fade?.cancel();
      this.fade = this.root.animate([{ opacity }, { opacity: '0' }], {
        duration: 200,
        easing: 'ease-in-out',
        fill: 'forwards',
      });
      void this.fade.finished.then(() => this.close(true)).catch(() => {});
      return;
    }
    this.fade?.cancel();
    this.fade = undefined;
    this.closing = false;
    this.root.hidden = true;
    this.iframe?.remove();
    this.iframe = undefined;
    this.nonce = '';
    this.root.remove();
  }

  setObscured(obscured: boolean) {
    const display = obscured ? 'none' : '';
    if (this.root.style.display !== display) this.root.style.display = display;
  }

  private sendLanguage() {
    this.iframe?.contentWindow?.postMessage(
      {
        type: 'pantheon.login.language',
        nonce: this.nonce,
        language: i18n.language,
      } satisfies EmbeddedLoginMessage,
      this.origin
    );
  }

  dispose() {
    this.unsubscribe();
    window.removeEventListener('message', this.message);
    window.removeEventListener('resize', this.resize);
    window.visualViewport?.removeEventListener('resize', this.resize);
    window.visualViewport?.removeEventListener('scroll', this.resize);
    this.close(true);
  }
}
