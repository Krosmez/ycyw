import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { ChatError, ChatMessage, Conversation } from '../../shared/chat/chat.models';
import { ChatSocket } from '../../shared/chat/chat-socket';
import { ConversationApi } from '../../shared/chat/conversation-api';
import { ConversationThread } from '../../shared/chat/conversation-thread';
import { CustomerConversationPage } from './customer-conversation-page';
import { axeViolations } from '../../../testing/axe';

const waiting: Conversation = {
  id: 'c1',
  subject: 'Retard de livraison',
  status: 'WAITING',
  customerId: 'cust-1',
  agentId: null,
  reservationId: null,
  createdAt: '2026-12-11T09:00:00Z',
  assignedAt: null,
  closedAt: null,
};

/** Remplace l'état de la conversation : la page n'est testée que pour son affichage et ses actions. */
class FakeThread {
  readonly conversation = signal<Conversation | null>(null);
  readonly messages = signal<readonly ChatMessage[]>([]);
  readonly sendError = signal<ChatError | null>(null);
  readonly loadError = signal<string | null>(null);
  readonly open = vi.fn();
  readonly send = vi.fn();
  readonly update = vi.fn((conversation: Conversation) => this.conversation.set(conversation));
}

describe('CustomerConversationPage', () => {
  let thread: FakeThread;
  const close = vi.fn();

  beforeEach(() => {
    thread = new FakeThread();
    close.mockReset().mockReturnValue(of({ ...waiting, status: 'CLOSED' }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ConversationApi, useValue: { close } },
        { provide: ChatSocket, useValue: { status: signal('connected') } },
      ],
    });
    TestBed.overrideComponent(CustomerConversationPage, {
      set: { providers: [{ provide: ConversationThread, useValue: thread }] },
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(CustomerConversationPage);
    fixture.componentRef.setInput('conversationId', 'c1');
    await fixture.whenStable();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('ouvre la conversation demandée dans l’URL', async () => {
    await render();

    expect(thread.open).toHaveBeenCalledWith('c1', 'CUSTOMER');
  });

  it('affiche l’objet, le statut et le fil des messages', async () => {
    thread.conversation.set(waiting);
    const { page } = await render();

    expect(page.querySelector('h1')?.textContent).toContain('Retard de livraison');
    expect(page.querySelector('.status')?.textContent).toContain("En attente d'un conseiller");
    expect(page.querySelector('app-message-list')).not.toBeNull();
    expect(page.querySelector('app-message-composer')).not.toBeNull();
  });

  it('place le focus sur le titre de la conversation à son affichage', async () => {
    thread.conversation.set(waiting);
    const { page } = await render();

    expect(document.activeElement).toBe(page.querySelector('h1'));
  });

  it('transmet le message saisi', async () => {
    thread.conversation.set(waiting);
    const { page } = await render();
    const textarea = page.querySelector('textarea')!;

    textarea.value = 'Bonjour';
    textarea.dispatchEvent(new Event('input'));
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(thread.send).toHaveBeenCalledWith('Bonjour');
  });

  it('clôt la conversation et retire la zone de saisie', async () => {
    thread.conversation.set(waiting);
    const { fixture, page } = await render();

    page.querySelector<HTMLButtonElement>('.header button')!.click();
    await fixture.whenStable();

    expect(close).toHaveBeenCalledWith('c1');
    expect(document.activeElement).toBe(page.querySelector('h1'));
    expect(page.querySelector('app-message-composer')).toBeNull();
    expect(page.textContent).toContain('Cette conversation est close');
  });

  it('explique un envoi refusé par le serveur', async () => {
    thread.conversation.set(waiting);
    thread.sendError.set({ code: 'CONVERSATION_CLOSED', message: 'close' });
    const { page } = await render();

    expect(page.querySelector('[role="alert"]')?.textContent).toContain('vous ne pouvez plus');
  });

  it('signale une conversation inaccessible', async () => {
    thread.loadError.set('CONVERSATION_NOT_FOUND');
    const { page } = await render();

    expect(page.querySelector('h1')?.textContent).toContain('Conversation indisponible');
    expect(page.querySelector('[role="alert"]')?.textContent).toContain("n'existe pas");
  });

  it('respecte les règles d’accessibilité (axe-core)', async () => {
    thread.conversation.set(waiting);
    thread.messages.set([
      {
        id: 'm1',
        conversationId: 'c1',
        senderId: 'cust-1',
        senderRole: 'CUSTOMER',
        content: 'Bonjour',
        sentAt: '2026-12-11T09:01:00Z',
      },
    ]);
    const { page } = await render();

    expect(await axeViolations(page)).toEqual([]);
  });
});
