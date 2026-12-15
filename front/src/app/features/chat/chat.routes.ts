import { Routes } from '@angular/router';

export const CHAT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./customer-chat-page').then((m) => m.CustomerChatPage),
  },
  {
    path: ':conversationId',
    title: $localize`:@@page.conversation.title:Conversation — Your Car Your Way`,
    loadComponent: () =>
      import('./customer-conversation-page').then((m) => m.CustomerConversationPage),
  },
];
