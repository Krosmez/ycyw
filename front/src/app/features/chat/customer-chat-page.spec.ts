import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { Conversation } from '../../shared/chat/chat.models';
import { ConversationApi } from '../../shared/chat/conversation-api';
import { CustomerChatPage } from './customer-chat-page';
import { axeViolations } from '../../../testing/axe';

const existing: Conversation = {
  id: 'c1',
  subject: 'Siège bébé manquant',
  status: 'ASSIGNED',
  customerId: 'cust-1',
  agentId: 'agent-1',
  reservationId: null,
  createdAt: '2026-12-10T10:00:00Z',
  assignedAt: '2026-12-10T10:05:00Z',
  closedAt: null,
};

describe('CustomerChatPage', () => {
  let listResult: Observable<Conversation[]>;
  let openResult: Observable<Conversation>;
  let open: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    listResult = of([existing]);
    openResult = of({ ...existing, id: 'c2', status: 'WAITING' });
    open = vi.fn(() => openResult);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ConversationApi, useValue: { list: () => listResult, open } },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(CustomerChatPage);
    await fixture.whenStable();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  async function submit(
    fixture: { whenStable(): Promise<unknown> },
    page: HTMLElement,
    subject: string,
  ) {
    const input = page.querySelector('input')!;
    input.value = subject;
    input.dispatchEvent(new Event('input'));
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('liste les conversations du client avec leur statut', async () => {
    const { page } = await render();

    const link = page.querySelector<HTMLAnchorElement>('.conversations a');
    expect(link?.textContent).toContain('Siège bébé manquant');
    expect(link?.getAttribute('href')).toBe('/chat/c1');
    expect(page.querySelector('.conversations')?.textContent).toContain('Prise en charge');
  });

  it('indique quand il n’y a encore aucune demande', async () => {
    listResult = of([]);
    const { page } = await render();

    expect(page.textContent).toContain('aucune demande');
  });

  it('ouvre une conversation puis affiche celle-ci', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const { fixture, page } = await render();

    await submit(fixture, page, '  Rayure sur la portière ');

    expect(open).toHaveBeenCalledWith('Rayure sur la portière');
    expect(navigate).toHaveBeenCalledWith(['/chat', 'c2']);
  });

  it('refuse un objet vide, avec un message relié au champ', async () => {
    const { fixture, page } = await render();

    await submit(fixture, page, '   ');

    expect(open).not.toHaveBeenCalled();
    expect(page.querySelector('mat-error')?.textContent).toContain("Indiquez l'objet");
  });

  it('explique un refus du serveur', async () => {
    openResult = throwError(
      () => new HttpErrorResponse({ status: 403, error: { code: 'PROFILE_NOT_FOUND' } }),
    );
    const { fixture, page } = await render();

    await submit(fixture, page, 'Question');

    expect(page.querySelector('[role="alert"]')?.textContent).toContain('pas encore activé');
  });

  it('respecte les règles d’accessibilité (axe-core)', async () => {
    const { page } = await render();

    expect(await axeViolations(page)).toEqual([]);
  });
});
