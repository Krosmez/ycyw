import { Routes } from '@angular/router';

export const AGENT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./agent-console-page').then((m) => m.AgentConsolePage),
    children: [
      {
        path: '',
        loadComponent: () => import('./agent-no-selection').then((m) => m.AgentNoSelection),
      },
      {
        path: ':conversationId',
        title: $localize`:@@page.agentConversation.title:Conversation — Console agent`,
        loadComponent: () =>
          import('./agent-conversation-panel').then((m) => m.AgentConversationPanel),
      },
    ],
  },
];
