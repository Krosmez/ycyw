import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { RxStomp, RxStompState } from '@stomp/rx-stomp';
import { map, Observable, share } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { APP_CONFIG } from '../../core/config/app-config';
import { ChatError, Conversation, ConversationTopicEvent } from './chat.models';

/** Client STOMP, remplaçable dans les tests. */
export const RX_STOMP = new InjectionToken<RxStomp>('RX_STOMP', {
  providedIn: 'root',
  factory: () => new RxStomp(),
});

/** Même valeur que le serveur (`WebSocketConfig`). */
const HEARTBEAT_MS = 10_000;
const RECONNECT_DELAY_MS = 3_000;

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

/**
 * Connexion WebSocket STOMP du tchat, partagée par toute l'application.
 *
 * - le jeton est envoyé à chaque connexion et reconnexion (il a pu être rafraîchi entre-temps) ;
 * - après une coupure, la reconnexion est automatique et les abonnements sont rétablis ;
 * - `connected$` émet à chaque (re)connexion : c'est le signal pour recharger l'historique
 *   et récupérer les messages manqués pendant la coupure.
 */
@Injectable({ providedIn: 'root' })
export class ChatSocket {
  private readonly stomp = inject(RX_STOMP);
  private readonly auth = inject(AuthService);
  private readonly config = inject(APP_CONFIG);
  private readonly document = inject(DOCUMENT);

  private readonly state = signal<RxStompState>(RxStompState.CLOSED);

  readonly status = computed<ConnectionStatus>(() => {
    switch (this.state()) {
      case RxStompState.OPEN:
        return 'connected';
      case RxStompState.CONNECTING:
        return 'connecting';
      default:
        return 'disconnected';
    }
  });
  readonly connected$ = this.stomp.connected$;
  readonly errors$: Observable<ChatError> = this.stomp.watch('/user/queue/errors').pipe(
    map((frame) => JSON.parse(frame.body) as ChatError),
    share(),
  );

  constructor() {
    this.stomp.connectionState$.subscribe((state) => this.state.set(state));
  }

  /** Ouvre la connexion si elle ne l'est pas déjà. */
  connect(): void {
    if (this.stomp.active) {
      return;
    }
    this.stomp.configure({
      brokerURL: this.brokerUrl(),
      heartbeatIncoming: HEARTBEAT_MS,
      heartbeatOutgoing: HEARTBEAT_MS,
      reconnectDelay: RECONNECT_DELAY_MS,
      beforeConnect: (client) => {
        client.configure({
          connectHeaders: { Authorization: `Bearer ${this.auth.accessToken() ?? ''}` },
        });
      },
    });
    this.stomp.activate();
  }

  async disconnect(): Promise<void> {
    await this.stomp.deactivate();
  }

  watchConversation(conversationId: string): Observable<ConversationTopicEvent> {
    return this.stomp
      .watch(`/topic/conversations/${conversationId}`)
      .pipe(map((frame) => JSON.parse(frame.body) as ConversationTopicEvent));
  }

  /** Agents : conversations ouvertes, prises en charge ou closes, en temps réel. */
  watchSupportQueue(): Observable<Conversation> {
    return this.stomp
      .watch('/topic/support/queue')
      .pipe(map((frame) => JSON.parse(frame.body) as Conversation));
  }

  /** Le message n'est affiché qu'à son retour par le serveur, une fois enregistré en base. */
  send(conversationId: string, content: string): void {
    this.stomp.publish({
      destination: `/app/conversations/${conversationId}/messages`,
      body: JSON.stringify({ content }),
    });
  }

  private brokerUrl(): string {
    const { protocol, host } = this.document.location;
    return `${protocol === 'https:' ? 'wss:' : 'ws:'}//${host}${this.config.wsPath}`;
  }
}
