import { ChangeDetectionStrategy, Component, effect, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { MESSAGE_MAX_LENGTH } from '../chat.models';

/** Zone de saisie : Entrée envoie, Maj + Entrée passe à la ligne. */
@Component({
  selector: 'app-message-composer',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label i18n="@@chat.composer.label">Votre message</mat-label>
        <textarea
          matInput
          formControlName="content"
          [attr.maxlength]="maxLength"
          rows="2"
          (keydown.enter)="onEnter($event)"
        ></textarea>
        <mat-hint i18n="@@chat.composer.hint"
          >Entrée pour envoyer, Maj + Entrée pour aller à la ligne</mat-hint
        >
        <mat-hint align="end">{{ length() }} / {{ maxLength }}</mat-hint>
      </mat-form-field>
      <button mat-flat-button type="submit" [disabled]="disabled()" i18n="@@chat.composer.send">
        Envoyer
      </button>
    </form>
  `,
  styles: `
    form {
      display: flex;
      gap: 0.5rem;
      align-items: flex-start;
    }
    mat-form-field {
      flex: 1;
    }
    button {
      margin-top: 0.5rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageComposer {
  /** Vrai si la conversation est close ou la connexion coupée. */
  readonly disabled = input(false);
  readonly send = output<string>();

  protected readonly maxLength = MESSAGE_MAX_LENGTH;
  protected readonly form = new FormGroup({
    content: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(MESSAGE_MAX_LENGTH)],
    }),
  });
  private readonly content = this.form.controls.content;
  protected readonly length = toSignal(this.content.valueChanges, { initialValue: '' });

  constructor() {
    effect(() => {
      if (this.disabled()) {
        this.content.disable();
      } else {
        this.content.enable();
      }
    });
  }

  protected onEnter(event: Event): void {
    if ((event as KeyboardEvent).shiftKey) {
      return;
    }
    event.preventDefault();
    this.submit();
  }

  protected submit(): void {
    const text = this.content.value.trim();
    if (this.disabled() || text.length === 0 || this.content.invalid) {
      return;
    }
    this.send.emit(text);
    this.content.reset();
  }
}
