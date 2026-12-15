import { DatePipe } from '@angular/common';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
} from '@angular/core';

import { ChatMessage, SenderRole } from '../chat.models';
import { senderLabel } from './chat-labels';

/**
 * Fil des messages. Le texte est affiché par interpolation (`{{ }}`) : Angular l'échappe,
 * aucun HTML envoyé par l'autre participant ne peut être interprété.
 */
@Component({
  selector: 'app-message-list',
  imports: [DatePipe],
  template: `
    @if (messages().length === 0) {
      <p class="empty" i18n="@@chat.messages.empty">Aucun message pour le moment.</p>
    } @else {
      <ol>
        @for (message of messages(); track message.id) {
          <li [class.mine]="message.senderRole === viewer()">
            <p class="meta">
              <span class="author">{{ label(message.senderRole) }}</span>
              <time [attr.datetime]="message.sentAt">{{ message.sentAt | date: 'short' }}</time>
            </p>
            <p class="content">{{ message.content }}</p>
          </li>
        }
      </ol>
    }
  `,
  styleUrl: './message-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageList {
  readonly messages = input.required<readonly ChatMessage[]>();
  /** Rôle de la personne qui lit l'écran : ses messages sont affichés « Vous », à droite. */
  readonly viewer = input.required<SenderRole>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    // Reste en bas du fil à chaque nouveau message.
    afterRenderEffect(() => {
      this.messages();
      const element = this.host.nativeElement;
      element.scrollTop = element.scrollHeight;
    });
  }

  protected label(sender: SenderRole): string {
    return senderLabel(sender, this.viewer());
  }
}
