import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { ChatError, ChatMessage, Conversation } from '../../shared/chat/chat.models';
import { ConversationApi } from '../../shared/chat/conversation-api';
import { ConversationThread } from '../../shared/chat/conversation-thread';
import { AgentConversationPanel } from './agent-conversation-panel';
import { AgentQueue } from './agent-queue';
import { axeViolations } from '../../../testing/axe';

const assigned: Conversation = {
  id: 'a1',
  subject: 'Clé perdue',
  status: 'ASSIGNED',
  customerId: 'cust-1',
  agentId: 'agent-1',
  reservationId: null,
  createdAt: '2026-12-11T09:00:00Z',
  assignedAt: '2026-12-11T09:01:00Z',
  closedAt: null,
};

class FakeThread {
  readonly conversation = signal<Conversation | null>(assigned);
  readonly messages = signal<readonly ChatMessage[]>([]);
  readonly sendError = signal<ChatError | null>(null);
  readonly loadError = signal<string | null>(null);
  readonly open = vi.fn();
  readonly send = vi.fn();
  readonly update = vi.fn((conversation: Conversation) => this.conversation.set(conversation));
}

describe('AgentConversationPanel', () => {
  let thread: FakeThread;
  const queueUpdate = vi.fn();
  const close = vi.fn();

  beforeEach(() => {
    thread = new FakeThread();
    queueUpdate.mockReset();
    close.mockReset().mockReturnValue(of({ ...assigned, status: 'CLOSED' }));
    TestBed.configureTestingModule({
      providers: [
        { provide: ConversationApi, useValue: { close } },
        { provide: AgentQueue, useValue: { update: queueUpdate } },
      ],
    });
    TestBed.overrideComponent(AgentConversationPanel, {
      set: { providers: [{ provide: ConversationThread, useValue: thread }] },
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(AgentConversationPanel);
    fixture.componentRef.setInput('conversationId', 'a1');
    await fixture.whenStable();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('ouvre la conversation sélectionnée, vue par l’agent', async () => {
    const { page } = await render();

    expect(thread.open).toHaveBeenCalledWith('a1', 'AGENT');
    expect(document.activeElement).toBe(page.querySelector('h2'));
    expect(page.querySelector('h2')?.textContent).toContain('Clé perdue');
    expect(page.querySelector('.status')?.textContent).toContain('Prise en charge');
  });

  it('clôt la conversation et met à jour la liste de l’agent', async () => {
    const { fixture, page } = await render();

    page.querySelector<HTMLButtonElement>('.header button')!.click();
    await fixture.whenStable();

    expect(close).toHaveBeenCalledWith('a1');
    expect(queueUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: 'CLOSED' }));
    expect(page.querySelector('app-message-composer')).toBeNull();
  });

  it('respecte les règles d’accessibilité (axe-core)', async () => {
    const { page } = await render();

    expect(await axeViolations(page)).toEqual([]);
  });
});
