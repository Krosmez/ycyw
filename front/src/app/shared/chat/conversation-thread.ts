import { LiveAnnouncer } from '@angular/cdk/a11y';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { EMPTY, Subscription, catchError, forkJoin, switchMap } from 'rxjs';

import { ChatError, ChatMessage, Conversation, SenderRole } from './chat.models';
import { ChatSocket } from './chat-socket';
import { ConversationApi, errorCodeOf } from './conversation-api';
import { incomingMessageAnnouncement, statusAnnouncement } from './ui/chat-labels';

/**
 * État d'une conversation affichée à l'écran : son statut et ses messages, tenus à jour en temps réel.
 *
 * À fournir au niveau du composant (`providers: [ConversationThread]`) : chaque écran a son propre état,
 * libéré automatiquement quand le composant disparaît.
 */
@Injectable()
export class ConversationThread {
  private readonly api = inject(ConversationApi);
  private readonly socket = inject(ChatSocket);
  private readonly announcer = inject(LiveAnnouncer);

  private readonly currentConversation = signal<Conversation | null>(null);
  private readonly currentMessages = signal<readonly ChatMessage[]>([]);
  private readonly currentError = signal<ChatError | null>(null);
  private readonly currentLoadError = signal<string | null>(null);
  private subscription = new Subscription();

  readonly conversation = this.currentConversation.asReadonly();
  readonly messages = this.currentMessages.asReadonly();
  /** Dernier envoi refusé par le serveur (message vide, trop long, conversation close…). */
  readonly sendError = this.currentError.asReadonly();
  /** Code d'erreur si la conversation n'a pas pu être chargée (ex. `CONVERSATION_NOT_FOUND`). */
  readonly loadError = this.currentLoadError.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.subscription.unsubscribe());
  }

  /**
   * @param viewer rôle de la personne qui lit l'écran : seuls les messages **reçus** sont annoncés
   *               aux lecteurs d'écran, jamais ceux qu'elle vient d'envoyer.
   */
  open(conversationId: string, viewer: SenderRole): void {
    this.subscription.unsubscribe();
    this.subscription = new Subscription();
    this.currentConversation.set(null);
    this.currentMessages.set([]);
    this.currentError.set(null);
    this.currentLoadError.set(null);
    this.socket.connect();

    this.subscription.add(
      this.socket.connected$
        .pipe(
          switchMap(() =>
            forkJoin([this.api.get(conversationId), this.api.history(conversationId)]).pipe(
              catchError((error: unknown) => {
                this.currentLoadError.set(errorCodeOf(error) ?? 'UNKNOWN');
                return EMPTY;
              }),
            ),
          ),
        )
        .subscribe(([conversation, history]) => {
          this.currentLoadError.set(null);
          this.currentConversation.set(conversation);
          this.currentMessages.update((current) => mergeMessages(current, history));
        }),
    );

    this.subscription.add(
      this.socket.watchConversation(conversationId).subscribe((event) => {
        if (event.type === 'MESSAGE') {
          this.currentMessages.update((current) => mergeMessages(current, [event.message]));
          if (event.message.senderRole !== viewer) {
            void this.announcer.announce(
              incomingMessageAnnouncement(event.message.senderRole, event.message.content),
            );
          }
        } else {
          const previous = this.currentConversation()?.status;
          this.currentConversation.set(event.conversation);
          if (previous && previous !== event.conversation.status) {
            void this.announcer.announce(statusAnnouncement(event.conversation.status));
          }
        }
      }),
    );

    this.subscription.add(this.socket.errors$.subscribe((error) => this.currentError.set(error)));
  }

  send(content: string): void {
    const conversation = this.currentConversation();
    if (!conversation) {
      return;
    }
    this.currentError.set(null);
    this.socket.send(conversation.id, content);
  }

  update(conversation: Conversation): void {
    this.currentConversation.set(conversation);
  }
}

export function mergeMessages(
  current: readonly ChatMessage[],
  incoming: readonly ChatMessage[],
): readonly ChatMessage[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) {
    byId.set(message.id, message);
  }
  return [...byId.values()].sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));
}
