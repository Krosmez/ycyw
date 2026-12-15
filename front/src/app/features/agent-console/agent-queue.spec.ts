import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';

import { Conversation } from '../../shared/chat/chat.models';
import { ChatSocket } from '../../shared/chat/chat-socket';
import { ConversationApi } from '../../shared/chat/conversation-api';
import { AgentQueue, applyQueueEvent, splitConversations } from './agent-queue';

function conversation(
  id: string,
  status: Conversation['status'],
  createdAt = '2026-12-11T09:00:00Z',
): Conversation {
  return {
    id,
    subject: `Demande ${id}`,
    status,
    customerId: 'cust-1',
    agentId: status === 'WAITING' ? null : 'agent-1',
    reservationId: null,
    createdAt,
    assignedAt: null,
    closedAt: null,
  };
}

const ids = (list: readonly Conversation[]) => list.map((c) => c.id);

describe('splitConversations', () => {
  it('sépare la file d’attente des conversations de l’agent', () => {
    const state = splitConversations([
      conversation('w1', 'WAITING'),
      conversation('a1', 'ASSIGNED'),
      conversation('c1', 'CLOSED'),
    ]);

    expect(ids(state.waiting)).toEqual(['w1']);
    expect(ids(state.mine)).toEqual(['a1', 'c1']);
  });
});

describe('applyQueueEvent', () => {
  const initial = {
    waiting: [conversation('w1', 'WAITING', '2026-12-11T09:00:00Z')],
    mine: [conversation('a1', 'ASSIGNED')],
  };

  it('ajoute une nouvelle demande en fin de file (ordre d’arrivée)', () => {
    const state = applyQueueEvent(initial, conversation('w2', 'WAITING', '2026-12-11T09:05:00Z'));

    expect(ids(state.waiting)).toEqual(['w1', 'w2']);
  });

  it('retire de la file une demande prise en charge par un autre agent, sans l’ajouter aux miennes', () => {
    const state = applyQueueEvent(initial, { ...conversation('w1', 'ASSIGNED'), agentId: 'autre' });

    expect(state.waiting).toEqual([]);
    expect(ids(state.mine)).toEqual(['a1']);
  });

  it('retire de la file une demande close par le client avant sa prise en charge', () => {
    expect(applyQueueEvent(initial, conversation('w1', 'CLOSED')).waiting).toEqual([]);
  });

  it('met à jour le statut d’une de mes conversations', () => {
    const state = applyQueueEvent(initial, conversation('a1', 'CLOSED'));

    expect(state.mine[0].status).toBe('CLOSED');
  });
});

describe('AgentQueue', () => {
  let connected$: Subject<unknown>;
  let queue$: Subject<Conversation>;
  let listResult: Conversation[];
  let assignResult: () => Observable<Conversation>;
  let connect: ReturnType<typeof vi.fn>;
  let announce: ReturnType<typeof vi.fn>;
  let queue: AgentQueue;

  beforeEach(() => {
    connected$ = new Subject();
    queue$ = new Subject();
    listResult = [conversation('w1', 'WAITING'), conversation('a1', 'ASSIGNED')];
    assignResult = () => of(conversation('w1', 'ASSIGNED'));
    connect = vi.fn();
    announce = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        AgentQueue,
        { provide: LiveAnnouncer, useValue: { announce } },
        {
          provide: ConversationApi,
          useValue: { list: () => of(listResult), assign: () => assignResult() },
        },
        {
          provide: ChatSocket,
          useValue: { connect, connected$, watchSupportQueue: () => queue$ },
        },
      ],
    });
    queue = TestBed.inject(AgentQueue);
  });

  it('se connecte puis charge la file une fois connecté', () => {
    expect(connect).toHaveBeenCalled();
    expect(queue.isLoaded()).toBe(false);

    connected$.next(true);

    expect(queue.isLoaded()).toBe(true);
    expect(ids(queue.waiting())).toEqual(['w1']);
    expect(ids(queue.mine())).toEqual(['a1']);
  });

  it('recharge tout après une reconnexion', () => {
    connected$.next(true);
    listResult = [...listResult, conversation('w2', 'WAITING', '2026-12-11T09:10:00Z')];

    connected$.next(true);

    expect(ids(queue.waiting())).toEqual(['w1', 'w2']);
  });

  it('suit la file en temps réel', () => {
    connected$.next(true);

    queue$.next(conversation('w2', 'WAITING', '2026-12-11T09:10:00Z'));

    expect(ids(queue.waiting())).toEqual(['w1', 'w2']);
  });

  it('annonce chaque nouvelle demande aux lecteurs d’écran, une seule fois', () => {
    connected$.next(true);

    queue$.next(conversation('w2', 'WAITING', '2026-12-11T09:10:00Z'));
    queue$.next(conversation('w2', 'WAITING', '2026-12-11T09:10:00Z'));
    queue$.next(conversation('w1', 'ASSIGNED'));

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Nouvelle demande en attente : Demande w2');
  });

  it('déplace une demande prise en charge vers mes conversations', () => {
    connected$.next(true);

    queue.assign('w1').subscribe();

    expect(queue.waiting()).toEqual([]);
    expect(ids(queue.mine())).toEqual(['w1', 'a1']);
  });

  it('retire de la file une demande déjà prise par un autre agent (409)', () => {
    connected$.next(true);
    assignResult = () =>
      throwError(
        () =>
          new HttpErrorResponse({ status: 409, error: { code: 'CONVERSATION_ALREADY_ASSIGNED' } }),
      );

    queue.assign('w1').subscribe({ error: () => undefined });

    expect(queue.waiting()).toEqual([]);
    expect(ids(queue.mine())).toEqual(['a1']);
  });
});
