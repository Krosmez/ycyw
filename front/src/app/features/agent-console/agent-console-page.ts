import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { errorCodeOf } from '../../shared/chat/conversation-api';
import { errorMessage, statusLabel } from '../../shared/chat/ui/chat-labels';
import { ConnectionBanner } from '../../shared/chat/ui/connection-banner';
import { AgentQueue } from './agent-queue';

/** Console de l'agent : file d'attente en temps réel, ses conversations, et la conversation ouverte. */
@Component({
  selector: 'app-agent-console-page',
  imports: [
    DatePipe,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    ConnectionBanner,
  ],
  providers: [AgentQueue],
  templateUrl: './agent-console-page.html',
  styleUrl: './agent-console-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgentConsolePage {
  private readonly router = inject(Router);
  protected readonly queue = inject(AgentQueue);

  protected readonly assigning = signal<string | null>(null);
  protected readonly assignError = signal<string | null>(null);
  protected readonly statusLabel = statusLabel;
  protected readonly errorMessage = errorMessage;

  protected assign(conversationId: string): void {
    this.assigning.set(conversationId);
    this.assignError.set(null);
    this.queue.assign(conversationId).subscribe({
      next: () => {
        this.assigning.set(null);
        void this.router.navigate(['/agent', conversationId]);
      },
      error: (error: unknown) => {
        this.assigning.set(null);
        this.assignError.set(errorMessage(errorCodeOf(error)));
      },
    });
  }
}
