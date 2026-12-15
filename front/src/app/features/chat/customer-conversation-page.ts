import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

import { ConversationApi, errorCodeOf } from '../../shared/chat/conversation-api';
import { ConversationThread } from '../../shared/chat/conversation-thread';
import { errorMessage, statusLabel } from '../../shared/chat/ui/chat-labels';
import { ConnectionBanner } from '../../shared/chat/ui/connection-banner';
import { MessageComposer } from '../../shared/chat/ui/message-composer';
import { MessageList } from '../../shared/chat/ui/message-list';

/** Une conversation côté client : échange en temps réel (US-24) et clôture (US-29). */
@Component({
  selector: 'app-customer-conversation-page',
  imports: [RouterLink, MatButtonModule, ConnectionBanner, MessageList, MessageComposer],
  providers: [ConversationThread],
  templateUrl: './customer-conversation-page.html',
  styleUrl: './customer-conversation-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerConversationPage {
  /** Paramètre `:conversationId` de l'URL (liaison automatique du routeur). */
  readonly conversationId = input.required<string>();

  private readonly api = inject(ConversationApi);
  protected readonly thread = inject(ConversationThread);

  protected readonly closing = signal(false);
  protected readonly actionError = signal<string | null>(null);
  protected readonly isClosed = computed(() => this.thread.conversation()?.status === 'CLOSED');
  protected readonly statusLabel = statusLabel;
  protected readonly errorMessage = errorMessage;

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  constructor() {
    effect(() => {
      const id = this.conversationId();
      untracked(() => this.thread.open(id, 'CUSTOMER'));
    });
    // Le focus va sur le titre dès que la conversation est affichée : le lecteur d'écran
    // annonce où l'on se trouve, et la tabulation repart du haut de la conversation.
    effect(() => this.heading()?.nativeElement.focus());
  }

  protected close(): void {
    const conversation = this.thread.conversation();
    if (!conversation) {
      return;
    }
    this.closing.set(true);
    this.actionError.set(null);
    this.api.close(conversation.id).subscribe({
      next: (closed) => {
        this.closing.set(false);
        this.thread.update(closed);
        // Le bouton « Clore » disparaît : sans cela, le focus serait perdu.
        this.heading()?.nativeElement.focus();
      },
      error: (error: unknown) => {
        this.closing.set(false);
        this.actionError.set(errorMessage(errorCodeOf(error)));
      },
    });
  }
}
