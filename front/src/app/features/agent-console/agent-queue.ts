import { LiveAnnouncer } from '@angular/cdk/a11y';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { catchError, EMPTY, Observable, switchMap, tap } from 'rxjs';

import { Conversation } from '../../shared/chat/chat.models';
import { ChatSocket } from '../../shared/chat/chat-socket';
import { ConversationApi, errorCodeOf } from '../../shared/chat/conversation-api';

export interface AgentQueueState {
  /** Conversations en attente d'un agent, les plus anciennes d'abord. */
  readonly waiting: readonly Conversation[];
  /** Conversations prises en charge par l'agent connecté. */
  readonly mine: readonly Conversation[];
}

/**
 * File d'attente et conversations de l'agent, tenues à jour en temps réel (US-28).
 * À fournir au niveau de la console : les panneaux de conversation y accèdent aussi.
 */
@Injectable()
export class AgentQueue {
  private readonly api = inject(ConversationApi);
  private readonly socket = inject(ChatSocket);
  private readonly announcer = inject(LiveAnnouncer);

  private readonly state = signal<AgentQueueState>({ waiting: [], mine: [] });
  private readonly currentLoadError = signal<string | null>(null);
  private readonly loaded = signal(false);

  readonly waiting = computed(() => this.state().waiting);
  readonly mine = computed(() => this.state().mine);
  readonly isLoaded = this.loaded.asReadonly();
  readonly loadError = this.currentLoadError.asReadonly();

  constructor() {
    this.socket.connect();
    const destroyRef = inject(DestroyRef);

    // Chargement complet à la connexion et après chaque reconnexion (événements manqués).
    const reload = this.socket.connected$
      .pipe(
        switchMap(() =>
          this.api.list().pipe(
            catchError((error: unknown) => {
              this.currentLoadError.set(errorCodeOf(error) ?? 'UNKNOWN');
              return EMPTY;
            }),
          ),
        ),
      )
      .subscribe((conversations) => {
        this.currentLoadError.set(null);
        this.loaded.set(true);
        this.state.set(splitConversations(conversations));
      });

    const live = this.socket.watchSupportQueue().subscribe((conversation) => {
      const isNewRequest =
        conversation.status === 'WAITING' &&
        !this.state().waiting.some((c) => c.id === conversation.id);
      this.state.update((s) => applyQueueEvent(s, conversation));
      if (isNewRequest) {
        void this.announcer.announce(
          $localize`:@@agent.announce.newRequest:Nouvelle demande en attente : ${conversation.subject}:subject:`,
        );
      }
    });

    destroyRef.onDestroy(() => {
      reload.unsubscribe();
      live.unsubscribe();
    });
  }

  /** Prend en charge une conversation. En cas d'échec (`409` : un autre agent a été plus rapide), elle quitte la file. */
  assign(conversationId: string): Observable<Conversation> {
    return this.api.assign(conversationId).pipe(
      tap({
        next: (conversation) => this.state.update((s) => addMine(s, conversation)),
        error: () =>
          this.state.update((s) => ({
            ...s,
            waiting: s.waiting.filter((c) => c.id !== conversationId),
          })),
      }),
    );
  }

  /** Met à jour une conversation de l'agent (ex. après sa clôture depuis le panneau). */
  update(conversation: Conversation): void {
    this.state.update((s) => applyQueueEvent(s, conversation));
  }
}

/** Répartit la réponse de `GET /conversations` : la file d'attente, puis les conversations de l'agent. */
export function splitConversations(conversations: readonly Conversation[]): AgentQueueState {
  return {
    waiting: conversations.filter((c) => c.status === 'WAITING'),
    mine: conversations.filter((c) => c.status !== 'WAITING'),
  };
}

/**
 * Applique un événement de `/topic/support/queue`. Le serveur y diffuse **tous** les changements :
 * ouverture, prise en charge (par n'importe quel agent), clôture.
 */
export function applyQueueEvent(state: AgentQueueState, event: Conversation): AgentQueueState {
  const waiting = state.waiting.filter((c) => c.id !== event.id);
  if (event.status === 'WAITING') {
    waiting.push(event);
    waiting.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }
  // On ne connaît que ses propres conversations : celles des autres agents sont ignorées.
  const mine = state.mine.map((c) => (c.id === event.id ? event : c));
  return { waiting, mine };
}

function addMine(state: AgentQueueState, conversation: Conversation): AgentQueueState {
  return {
    waiting: state.waiting.filter((c) => c.id !== conversation.id),
    mine: [conversation, ...state.mine.filter((c) => c.id !== conversation.id)],
  };
}
