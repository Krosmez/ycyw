import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ChatSocket } from '../chat-socket';

/** Bandeau visible uniquement quand le tchat n'est pas connecté au serveur. */
@Component({
  selector: 'app-connection-banner',
  template: `
    @switch (socket.status()) {
      @case ('connecting') {
        <p class="banner" i18n="@@chat.connection.connecting">Connexion au tchat en cours…</p>
      }
      @case ('disconnected') {
        <p class="banner" i18n="@@chat.connection.lost">
          Connexion au tchat perdue. Reconnexion automatique en cours ; vos messages seront envoyés
          dès le retour de la connexion.
        </p>
      }
    }
  `,
  styles: `
    .banner {
      margin: 0 0 1rem;
      padding: 0.5rem 1rem;
      border-radius: 0.5rem;
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionBanner {
  protected readonly socket = inject(ChatSocket);
}
