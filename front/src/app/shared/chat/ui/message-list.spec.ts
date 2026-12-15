import { TestBed } from '@angular/core/testing';

import { ChatMessage } from '../chat.models';
import { MessageList } from './message-list';
import { axeViolations } from '../../../../testing/axe';

function message(id: string, senderRole: ChatMessage['senderRole'], content: string): ChatMessage {
  return {
    id,
    conversationId: 'c1',
    senderId: senderRole === 'AGENT' ? 'agent-1' : 'cust-1',
    senderRole,
    content,
    sentAt: '2026-12-11T09:00:00Z',
  };
}

describe('MessageList', () => {
  async function render(messages: ChatMessage[], viewer: 'CUSTOMER' | 'AGENT') {
    const fixture = TestBed.createComponent(MessageList);
    fixture.componentRef.setInput('messages', messages);
    fixture.componentRef.setInput('viewer', viewer);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('indique qu’il n’y a encore aucun message', async () => {
    const list = await render([], 'CUSTOMER');

    expect(list.textContent).toContain('Aucun message');
  });

  it('nomme l’auteur selon la personne qui lit', async () => {
    const messages = [message('m1', 'CUSTOMER', 'Bonjour'), message('m2', 'AGENT', 'Je regarde')];

    const customerView = await render(messages, 'CUSTOMER');
    const authors = [...customerView.querySelectorAll('.author')].map((el) => el.textContent);
    expect(authors).toEqual(['Vous', 'Conseiller']);
    expect(customerView.querySelectorAll('li.mine')).toHaveLength(1);

    const agentView = await render(messages, 'AGENT');
    expect([...agentView.querySelectorAll('.author')].map((el) => el.textContent)).toEqual([
      'Client',
      'Vous',
    ]);
  });

  it('affiche le texte tel quel, sans jamais interpréter de HTML', async () => {
    const list = await render(
      [message('m1', 'AGENT', '<img src=x onerror="alert(1)">')],
      'CUSTOMER',
    );

    expect(list.querySelector('img')).toBeNull();
    expect(list.querySelector('.content')?.textContent).toBe('<img src=x onerror="alert(1)">');
  });

  it('indique l’heure d’envoi dans un élément time lisible par les machines', async () => {
    const list = await render([message('m1', 'AGENT', 'Bonjour')], 'CUSTOMER');

    expect(list.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-11T09:00:00Z');
  });

  it('respecte les règles d’accessibilité (axe-core)', async () => {
    const list = await render([message('m1', 'CUSTOMER', 'Bonjour')], 'CUSTOMER');

    expect(await axeViolations(list)).toEqual([]);
  });
});
