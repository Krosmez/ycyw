import { LiveAnnouncer } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';

import { ChatSocket, ConnectionStatus } from '../chat-socket';

/**
 * Bandeau visible uniquement quand le tchat n'est pas connecté au serveur.
 * La perte et le retour de la connexion sont aussi annoncés aux lecteurs d'écran.
 */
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
  private readonly announcer = inject(LiveAnnouncer);
  private previous: ConnectionStatus | null = null;

  constructor() {
    effect(() => {
      const status = this.socket.status();
      if (this.previous === 'connected' && status === 'disconnected') {
        void this.announcer.announce(
          $localize`:@@chat.announce.connectionLost:Connexion au tchat perdue. Reconnexion en cours.`,
        );
      } else if (this.previous === 'disconnected' && status === 'connected') {
        void this.announcer.announce(
          $localize`:@@chat.announce.connectionBack:Connexion au tchat rétablie.`,
        );
      }
      // « connecting » est une étape intermédiaire : on garde l'état stable précédent.
      if (status !== 'connecting') {
        this.previous = status;
      }
    });
  }
}
