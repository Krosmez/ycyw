import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Écran du client : ses conversations avec le service client (contenu en F4). */
@Component({
  selector: 'app-customer-chat-page',
  template: `<h1 i18n="@@chat.heading">Mes échanges avec le service client</h1>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerChatPage {}
