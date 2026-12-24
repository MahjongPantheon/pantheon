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
import closeIcon from '../../../assets/close.svg?url';
import { env } from '../../env';
import {
  embeddedNicknamePath,
  isEmbeddedNicknameMessage,
  type EmbeddedNicknameMessage,
} from '../../../../Common/embeddedNickname';
import type { MenuModel } from './MenuModel';

/** Native modal semantics keep the canvas inert while Forseti edits the online name. */
export class NicknameFrame {
  private readonly root = document.createElement('dialog');
  private readonly panel = document.createElement('section');
  private readonly closeButton = document.createElement('button');
  private readonly loading = document.createElement('div');
  private readonly origin = new URL(env.urls.forseti).origin;
  private iframe?: HTMLIFrameElement;
  private nonce = '';
  private height = 220;
  private previousFocus?: HTMLElement;
  private fade?: Animation;
  private closing = false;
  private welcome = false;
  private disposed = false;
  private readonly unsubscribe: () => void;
  get visible() {
    return this.root.open;
  }
  private get canOpen() {
    return (
      !this.disposed &&
      this.model.canChangeNickname &&
      !this.model.pending &&
      !this.model.store.redux.getState().currentMatchId &&
      (this.model.screen === 'profile' ||
        (this.model.screen === 'welcome' && this.model.welcomeNicknamePending))
    );
  }
  private readonly message = (event: MessageEvent) => {
    if (
      !this.visible ||
      !this.iframe ||
      event.origin !== this.origin ||
      event.source !== this.iframe.contentWindow ||
      !isEmbeddedNicknameMessage(event.data, this.nonce)
    )
      return;
    if (event.data.type === 'pantheon.nickname.ready') {
      this.height = event.data.height;
      this.loading.hidden = true;
      this.iframe.style.visibility = 'visible';
      this.root.setAttribute('aria-busy', 'false');
      this.resize();
      this.language();
    } else if (event.data.type === 'pantheon.nickname.complete') {
      this.close();
      void this.model.refreshNickname(true);
    }
  };
  private readonly resize = () => {
    const viewport = window.visualViewport;
    this.root.style.height = viewport ? viewport.height + 'px' : '100dvh';
    this.root.style.top = viewport ? viewport.offsetTop + 'px' : '0';
    this.panel.style.height =
      Math.max(1, Math.min(this.height, (viewport?.height ?? innerHeight) - 104)) + 'px';
  };
  private language() {
    this.iframe?.contentWindow?.postMessage(
      {
        type: 'pantheon.nickname.language',
        nonce: this.nonce,
        language: i18n.language,
      } satisfies EmbeddedNicknameMessage,
      this.origin
    );
  }
  constructor(private readonly model: MenuModel) {
    this.root.className = 'skadiNicknameOverlay';
    this.root.setAttribute('aria-modal', 'true');
    this.panel.className = 'skadiLoginPanel';
    this.closeButton.className = 'skadiNicknameClose';
    this.closeButton.type = 'button';
    const icon = document.createElement('img');
    icon.src = closeIcon;
    icon.alt = '';
    this.closeButton.append(icon);
    this.closeButton.addEventListener('click', () => this.close());
    this.root.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.loading.className = 'skadiLoginLoading';
    this.loading.setAttribute('role', 'progressbar');
    const spinner = document.createElement('span');
    spinner.className = 'skadiLoginSpinner';
    spinner.setAttribute('aria-hidden', 'true');
    this.loading.append(spinner);
    this.panel.append(this.loading);
    this.root.append(this.panel, this.closeButton);
    const translate = () => {
      this.root.setAttribute('aria-label', i18n._t('Change nickname'));
      this.closeButton.setAttribute('aria-label', i18n._t('Close'));
      this.loading.setAttribute('aria-label', i18n._t('Loading…'));
      if (this.iframe) this.iframe.title = i18n._t('Change nickname');
      this.language();
    };
    this.unsubscribe = i18n.subscribe(translate);
    translate();
    window.addEventListener('message', this.message);
    window.addEventListener('resize', this.resize);
    window.visualViewport?.addEventListener('resize', this.resize);
    window.visualViewport?.addEventListener('scroll', this.resize);
  }
  open() {
    if (this.visible || !this.canOpen) return;
    this.welcome = this.model.screen === 'welcome';
    this.previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    this.nonce = Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
      value.toString(16).padStart(8, '0')
    ).join('');
    this.height = 220;
    const url = new URL(embeddedNicknamePath, env.urls.forseti);
    url.searchParams.set('parentOrigin', location.origin);
    url.searchParams.set('nonce', this.nonce);
    if (
      import.meta.env.DEV &&
      (location.pathname === '/screen-preview' ||
        new URLSearchParams(location.search).has('preview'))
    )
      url.searchParams.set('preview', '1');
    this.iframe = document.createElement('iframe');
    this.iframe.title = i18n._t('Change nickname');
    this.iframe.referrerPolicy = 'origin';
    this.iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms');
    this.iframe.style.visibility = 'hidden';
    this.iframe.src = url.href;
    this.panel.append(this.iframe);
    this.loading.hidden = false;
    this.root.setAttribute('aria-busy', 'true');
    document.body.append(this.root);
    this.resize();
    this.root.inert = false;
    this.root.showModal();
    this.root.style.removeProperty('pointer-events');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      this.fade = this.root.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 200,
        easing: 'ease-in-out',
      });
  }
  close(immediate = false) {
    if (!immediate && this.closing) return;
    if (!immediate && this.root.open && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const opacity = getComputedStyle(this.root).opacity;
      this.fade?.cancel();
      this.closing = true;
      this.root.inert = true;
      this.nonce = '';
      this.root.style.pointerEvents = 'none';
      const fade = this.root.animate([{ opacity }, { opacity: 0 }], {
        duration: 200,
        easing: 'ease-in-out',
      });
      this.fade = fade;
      void fade.finished
        .then(() => {
          if (this.fade === fade) this.close(true);
        })
        .catch(() => {});
      return;
    }
    this.fade?.cancel();
    this.fade = undefined;
    this.closing = false;
    if (this.root.open) this.root.close();
    this.iframe?.remove();
    this.iframe = undefined;
    this.nonce = '';
    this.root.remove();
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true });
    this.previousFocus = undefined;
    const welcome = this.welcome;
    this.welcome = false;
    if (welcome && !this.disposed) this.model.completeWelcomeNickname();
  }
  refresh() {
    if (this.visible && !this.canOpen) this.close();
    else if (!this.visible && this.model.welcomeNicknamePending) this.open();
  }
  dispose() {
    this.disposed = true;
    this.close(true);
    this.unsubscribe();
    window.removeEventListener('message', this.message);
    window.removeEventListener('resize', this.resize);
    window.visualViewport?.removeEventListener('resize', this.resize);
    window.visualViewport?.removeEventListener('scroll', this.resize);
  }
}
