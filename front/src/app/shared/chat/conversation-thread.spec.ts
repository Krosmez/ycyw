import { LiveAnnouncer } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';

import { ChatError, ChatMessage, Conversation, ConversationTopicEvent } from './chat.models';
import { ChatSocket } from './chat-socket';
import { ConversationApi } from './conversation-api';
import { ConversationThread, mergeMessages } from './conversation-thread';

const conversation: Conversation = {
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

function message(id: string, sentAt: string): ChatMessage {
  return {
    id,
    conversationId: 'c1',
    senderId: 'cust-1',
    senderRole: 'CUSTOMER',
    content: `Message ${id}`,
    sentAt,
  };
}

describe('ConversationThread', () => {
  let connected$: Subject<unknown>;
  let topic$: Subject<ConversationTopicEvent>;
  let errors$: Subject<ChatError>;
  let history: ChatMessage[];
  let getResult: () => Observable<Conversation>;
  let socket: { connect: ReturnType<typeof vi.fn>; send: ReturnType<typeof vi.fn> };
  let thread: ConversationThread;
  let announce: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    connected$ = new Subject();
    topic$ = new Subject();
    errors$ = new Subject();
    history = [message('m1', '2026-12-11T09:01:00Z')];
    getResult = () => of(conversation);
    socket = { connect: vi.fn(), send: vi.fn() };
    announce = vi.fn().mockResolvedValue(undefined);

    TestBed.configureTestingModule({
      providers: [
        ConversationThread,
        { provide: LiveAnnouncer, useValue: { announce } },
        {
          provide: ConversationApi,
          useValue: { get: () => getResult(), history: () => of(history) },
        },
        {
          provide: ChatSocket,
          useValue: {
            ...socket,
            connected$,
            errors$,
            watchConversation: () => topic$,
          },
        },
      ],
    });
    thread = TestBed.inject(ConversationThread);
  });

  it('ouvre la connexion et charge la conversation une fois connecté', () => {
    thread.open('c1', 'CUSTOMER');
    expect(socket.connect).toHaveBeenCalled();
    expect(thread.conversation()).toBeNull();

    connected$.next(true);

    expect(thread.conversation()).toEqual(conversation);
    expect(thread.messages().map((m) => m.id)).toEqual(['m1']);
  });

  it('récupère les messages manqués à la reconnexion, sans doublon', () => {
    thread.open('c1', 'CUSTOMER');
    connected$.next(true);

    history = [message('m1', '2026-12-11T09:01:00Z'), message('m2', '2026-12-11T09:02:00Z')];
    connected$.next(true);

    expect(thread.messages().map((m) => m.id)).toEqual(['m1', 'm2']);
  });

  it('ajoute les messages reçus en temps réel et suit le statut', () => {
    thread.open('c1', 'CUSTOMER');
    connected$.next(true);

    topic$.next({ type: 'MESSAGE', message: message('m2', '2026-12-11T09:02:00Z') });
    topic$.next({
      type: 'CONVERSATION',
      conversation: { ...conversation, status: 'ASSIGNED', agentId: 'agent-1' },
    });

    expect(thread.messages().map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(thread.conversation()?.status).toBe('ASSIGNED');
  });

  it('signale une conversation introuvable et réessaie à la reconnexion', () => {
    getResult = () =>
      throwError(
        () => new HttpErrorResponse({ status: 404, error: { code: 'CONVERSATION_NOT_FOUND' } }),
      );
    thread.open('c1', 'CUSTOMER');
    connected$.next(true);
    expect(thread.loadError()).toBe('CONVERSATION_NOT_FOUND');

    getResult = () => of(conversation);
    connected$.next(true);
    expect(thread.loadError()).toBeNull();
    expect(thread.conversation()).toEqual(conversation);
  });

  it('envoie un message et affiche le refus du serveur', () => {
    thread.open('c1', 'CUSTOMER');
    thread.send('ignoré : conversation pas encore chargée');
    expect(socket.send).not.toHaveBeenCalled();

    connected$.next(true);
    thread.send('Bonjour');
    expect(socket.send).toHaveBeenCalledWith('c1', 'Bonjour');

    errors$.next({ code: 'CONVERSATION_CLOSED', message: 'Conversation close' });
    expect(thread.sendError()?.code).toBe('CONVERSATION_CLOSED');
  });

  it('annonce aux lecteurs d’écran les messages reçus, jamais ceux que l’on envoie', () => {
    thread.open('c1', 'CUSTOMER');
    connected$.next(true);

    topic$.next({ type: 'MESSAGE', message: message('m2', '2026-12-11T09:02:00Z') });
    topic$.next({
      type: 'MESSAGE',
      message: {
        ...message('m3', '2026-12-11T09:03:00Z'),
        senderRole: 'AGENT',
        content: 'Bonjour',
      },
    });

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Nouveau message du conseiller : Bonjour');
  });

  it('annonce un changement de statut venu de l’autre participant', () => {
    thread.open('c1', 'CUSTOMER');
    connected$.next(true);

    topic$.next({ type: 'CONVERSATION', conversation: { ...conversation, status: 'ASSIGNED' } });
    topic$.next({ type: 'CONVERSATION', conversation: { ...conversation, status: 'ASSIGNED' } });

    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Un conseiller a pris en charge la conversation.');
  });

  it('remplace le statut après une action REST', () => {
    thread.open('c1', 'CUSTOMER');
    connected$.next(true);

    thread.update({ ...conversation, status: 'CLOSED' });

    expect(thread.conversation()?.status).toBe('CLOSED');
  });

  it('repart de zéro en changeant de conversation', () => {
    thread.open('c1', 'CUSTOMER');
    connected$.next(true);

    thread.open('c2', 'CUSTOMER');

    expect(thread.conversation()).toBeNull();
    expect(thread.messages()).toEqual([]);
  });
});

describe('mergeMessages', () => {
  it('trie par date d’envoi, quel que soit le nombre de décimales des secondes', () => {
    const merged = mergeMessages(
      [message('b', '2026-12-11T09:00:01Z')],
      [message('a', '2026-12-11T09:00:00.5Z')],
    );

    expect(merged.map((m) => m.id)).toEqual(['a', 'b']);
  });
});
