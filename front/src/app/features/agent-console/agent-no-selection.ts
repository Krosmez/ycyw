import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-agent-no-selection',
  template: `
    <p i18n="@@agent.noSelection">
      Prenez en charge une conversation de la file d'attente, ou ouvrez l'une de vos conversations.
    </p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgentNoSelection {}
