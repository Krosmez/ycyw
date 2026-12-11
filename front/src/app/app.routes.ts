import { Routes } from '@angular/router';

import { FORBIDDEN_PATH, homeRedirectGuard, roleGuard } from './core/auth/auth.guards';

/**
 * Chaque fonctionnalité est chargée à la demande (`loadComponent`) :
 * le navigateur ne télécharge son code que lorsqu'on y accède.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: $localize`:@@page.home.title:Accueil — Your Car Your Way`,
    canActivate: [homeRedirectGuard],
    loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
  },
  {
    path: 'chat',
    title: $localize`:@@page.chat.title:Mes échanges avec le service client — Your Car Your Way`,
    canMatch: [roleGuard('customer')],
    loadComponent: () =>
      import('./features/chat/customer-chat-page').then((m) => m.CustomerChatPage),
  },
  {
    path: 'agent',
    title: $localize`:@@page.agent.title:Console agent — Your Car Your Way`,
    canMatch: [roleGuard('support_agent')],
    loadComponent: () =>
      import('./features/agent-console/agent-console-page').then((m) => m.AgentConsolePage),
  },
  {
    path: FORBIDDEN_PATH,
    title: $localize`:@@page.forbidden.title:Accès refusé — Your Car Your Way`,
    loadComponent: () => import('./features/forbidden/forbidden-page').then((m) => m.ForbiddenPage),
  },
  { path: '**', redirectTo: '' },
];
