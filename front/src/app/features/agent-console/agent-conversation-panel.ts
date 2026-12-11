import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

import { ConversationApi, errorCodeOf } from '../../shared/chat/conversation-api';
import { ConversationThread } from '../../shared/chat/conversation-thread';
import { errorMessage, statusLabel } from '../../shared/chat/ui/chat-labels';
import { MessageComposer } from '../../shared/chat/ui/message-composer';
import { MessageList } from '../../shared/chat/ui/message-list';
import { AgentQueue } from './agent-queue';

/** Conversation ouverte dans la console : échange avec le client (US-24) et clôture (US-29). */
@Component({
  selector: 'app-agent-conversation-panel',
  imports: [MatButtonModule, MessageList, MessageComposer],
  providers: [ConversationThread],
  templateUrl: './agent-conversation-panel.html',
  styleUrl: './agent-conversation-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgentConversationPanel {
  readonly conversationId = input.required<string>();

  private readonly api = inject(ConversationApi);
  private readonly queue = inject(AgentQueue);
  protected readonly thread = inject(ConversationThread);

  protected readonly closing = signal(false);
  protected readonly actionError = signal<string | null>(null);
  protected readonly isClosed = computed(() => this.thread.conversation()?.status === 'CLOSED');
  protected readonly statusLabel = statusLabel;
  protected readonly errorMessage = errorMessage;

  constructor() {
    effect(() => this.thread.open(this.conversationId()));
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
        this.queue.update(closed);
      },
      error: (error: unknown) => {
        this.closing.set(false);
        this.actionError.set(errorMessage(errorCodeOf(error)));
      },
    });
  }
}
