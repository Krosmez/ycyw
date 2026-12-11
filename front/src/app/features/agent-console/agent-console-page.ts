import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Console de l'agent : file d'attente et conversations prises en charge (contenu en F5). */
@Component({
  selector: 'app-agent-console-page',
  template: `<h1 i18n="@@agent.heading">Console agent</h1>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgentConsolePage {}
