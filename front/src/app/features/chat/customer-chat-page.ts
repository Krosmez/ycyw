import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { Conversation, SUBJECT_MAX_LENGTH } from '../../shared/chat/chat.models';
import { ConversationApi, errorCodeOf } from '../../shared/chat/conversation-api';
import { errorMessage, statusLabel } from '../../shared/chat/ui/chat-labels';

/** Écran du client : ouvrir une demande (US-23) et retrouver ses conversations (US-25). */
@Component({
  selector: 'app-customer-chat-page',
  imports: [
    DatePipe,
    RouterLink,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  templateUrl: './customer-chat-page.html',
  styleUrl: './customer-chat-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerChatPage {
  private readonly api = inject(ConversationApi);
  private readonly router = inject(Router);

  protected readonly subjectMaxLength = SUBJECT_MAX_LENGTH;
  protected readonly form = new FormGroup({
    subject: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(SUBJECT_MAX_LENGTH)],
    }),
  });
  protected readonly subject = this.form.controls.subject;
  protected readonly conversations = signal<readonly Conversation[] | null>(null);
  protected readonly listError = signal<string | null>(null);
  protected readonly openError = signal<string | null>(null);
  protected readonly opening = signal(false);
  protected readonly statusLabel = statusLabel;

  constructor() {
    this.api.list().subscribe({
      next: (conversations) => this.conversations.set(conversations),
      error: (error: unknown) => this.listError.set(errorMessage(errorCodeOf(error))),
    });
  }

  protected openConversation(): void {
    const subject = this.subject.value.trim();
    if (subject.length === 0) {
      this.subject.setValue('');
    }
    if (this.subject.invalid) {
      this.subject.markAsTouched();
      return;
    }
    this.opening.set(true);
    this.openError.set(null);
    this.api.open(subject).subscribe({
      next: (conversation) => void this.router.navigate(['/chat', conversation.id]),
      error: (error: unknown) => {
        this.opening.set(false);
        this.openError.set(errorMessage(errorCodeOf(error)));
      },
    });
  }
}
