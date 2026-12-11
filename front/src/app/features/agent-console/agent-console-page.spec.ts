import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { Conversation } from '../../shared/chat/chat.models';
import { ChatSocket } from '../../shared/chat/chat-socket';
import { AgentConsolePage } from './agent-console-page';
import { AgentQueue } from './agent-queue';
import { axeViolations } from '../../../testing/axe';

const waiting: Conversation = {
  id: 'w1',
  subject: 'Pneu crevé',
  status: 'WAITING',
  customerId: 'cust-1',
  agentId: null,
  reservationId: null,
  createdAt: '2026-12-11T09:00:00Z',
  assignedAt: null,
  closedAt: null,
};

class FakeQueue {
  readonly waiting = signal<readonly Conversation[]>([waiting]);
  readonly mine = signal<readonly Conversation[]>([
    { ...waiting, id: 'a1', subject: 'Clé perdue', status: 'ASSIGNED', agentId: 'agent-1' },
  ]);
  readonly isLoaded = signal(true);
  readonly loadError = signal<string | null>(null);
  assignResult: Observable<Conversation> = of({ ...waiting, status: 'ASSIGNED' });
  readonly assign = vi.fn(() => this.assignResult);
}

describe('AgentConsolePage', () => {
  let queue: FakeQueue;

  beforeEach(() => {
    queue = new FakeQueue();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ChatSocket, useValue: { status: signal('connected') } },
      ],
    });
    TestBed.overrideComponent(AgentConsolePage, {
      set: { providers: [{ provide: AgentQueue, useValue: queue }] },
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(AgentConsolePage);
    await fixture.whenStable();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('affiche la file d’attente avec son nombre de demandes, et mes conversations', async () => {
    const { page } = await render();

    expect(page.querySelector('#queue-title')?.textContent).toContain('(1)');
    expect(page.textContent).toContain('Pneu crevé');
    const myLink = page.querySelector<HTMLAnchorElement>('a.subject');
    expect(myLink?.textContent).toContain('Clé perdue');
    expect(myLink?.getAttribute('href')).toBe('/agent/a1');
  });

  it('nomme chaque bouton de prise en charge avec l’objet de la demande', async () => {
    const { page } = await render();

    expect(page.querySelector('button')?.textContent).toContain('Prendre en charge');
    expect(page.querySelector('button .visually-hidden')?.textContent).toContain('Pneu crevé');
  });

  it('prend en charge une demande puis ouvre la conversation', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const { page } = await render();

    page.querySelector('button')!.click();

    expect(queue.assign).toHaveBeenCalledWith('w1');
    expect(navigate).toHaveBeenCalledWith(['/agent', 'w1']);
  });

  it('explique qu’un autre agent a été plus rapide', async () => {
    queue.assignResult = throwError(
      () =>
        new HttpErrorResponse({ status: 409, error: { code: 'CONVERSATION_ALREADY_ASSIGNED' } }),
    );
    const { fixture, page } = await render();

    page.querySelector('button')!.click();
    await fixture.whenStable();

    expect(page.querySelector('[role="alert"]')?.textContent).toContain('autre conseiller');
  });

  it('indique une file vide', async () => {
    queue.waiting.set([]);
    const { page } = await render();

    expect(page.textContent).toContain('Aucune demande en attente');
  });

  it('respecte les règles d’accessibilité (axe-core)', async () => {
    const { page } = await render();

    expect(await axeViolations(page)).toEqual([]);
  });
});
