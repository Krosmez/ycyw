import { TestBed } from '@angular/core/testing';
import { IMessage } from '@stomp/stompjs';
import { RxStomp, RxStompConfig, RxStompState } from '@stomp/rx-stomp';
import { BehaviorSubject, Subject } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { APP_CONFIG } from '../../core/config/app-config';
import { ConversationTopicEvent } from './chat.models';
import { ChatSocket, RX_STOMP } from './chat-socket';

/** Remplace le vrai client STOMP : on contrôle ce qu'il reçoit et ce qu'il envoie. */
class FakeRxStomp {
  active = false;
  readonly connectionState$ = new BehaviorSubject(RxStompState.CLOSED);
  readonly connected$ = new Subject<RxStompState>();
  readonly destinations = new Map<string, Subject<IMessage>>();
  readonly configure = vi.fn<(config: RxStompConfig) => void>();
  readonly publish = vi.fn();
  readonly activate = vi.fn(() => (this.active = true));
  readonly deactivate = vi.fn(async () => {
    this.active = false;
  });

  watch(destination: string): Subject<IMessage> {
    if (!this.destinations.has(destination)) {
      this.destinations.set(destination, new Subject<IMessage>());
    }
    return this.destinations.get(destination)!;
  }

  receive(destination: string, body: object): void {
    this.watch(destination).next({ body: JSON.stringify(body) } as IMessage);
  }
}

describe('ChatSocket', () => {
  let stomp: FakeRxStomp;
  let token: string | null;
  let socket: ChatSocket;

  beforeEach(() => {
    stomp = new FakeRxStomp();
    token = 'jeton-1';
    TestBed.configureTestingModule({
      providers: [
        { provide: RX_STOMP, useValue: stomp as unknown as RxStomp },
        { provide: AuthService, useValue: { accessToken: () => token } },
        { provide: APP_CONFIG, useValue: { wsPath: '/ws' } },
      ],
    });
    socket = TestBed.inject(ChatSocket);
  });

  it('se connecte au WebSocket de la même origine que la page', () => {
    socket.connect();

    const config = stomp.configure.mock.calls[0][0];
    expect(config.brokerURL).toBe(`ws://${location.host}/ws`);
    expect(config.heartbeatIncoming).toBe(10_000);
    expect(stomp.activate).toHaveBeenCalledTimes(1);
  });

  it('envoie le jeton le plus récent à chaque (re)connexion', async () => {
    socket.connect();
    const beforeConnect = stomp.configure.mock.calls[0][0].beforeConnect!;

    await beforeConnect(stomp as unknown as RxStomp);
    token = 'jeton-rafraichi';
    await beforeConnect(stomp as unknown as RxStomp);

    expect(stomp.configure).toHaveBeenNthCalledWith(2, {
      connectHeaders: { Authorization: 'Bearer jeton-1' },
    });
    expect(stomp.configure).toHaveBeenNthCalledWith(3, {
      connectHeaders: { Authorization: 'Bearer jeton-rafraichi' },
    });
  });

  it('ne rouvre pas une connexion déjà active', () => {
    socket.connect();
    socket.connect();

    expect(stomp.activate).toHaveBeenCalledTimes(1);
  });

  it('expose l’état de la connexion', () => {
    expect(socket.status()).toBe('disconnected');
    stomp.connectionState$.next(RxStompState.CONNECTING);
    expect(socket.status()).toBe('connecting');
    stomp.connectionState$.next(RxStompState.OPEN);
    expect(socket.status()).toBe('connected');
  });

  it('reçoit les événements d’une conversation', () => {
    const received: ConversationTopicEvent[] = [];
    socket.watchConversation('c1').subscribe((event) => received.push(event));

    stomp.receive('/topic/conversations/c1', { type: 'MESSAGE', message: { id: 'm1' } });

    expect(received).toEqual([{ type: 'MESSAGE', message: { id: 'm1' } }]);
  });

  it('reçoit la file d’attente des agents et les erreurs personnelles', () => {
    const queue: unknown[] = [];
    const errors: unknown[] = [];
    socket.watchSupportQueue().subscribe((conversation) => queue.push(conversation));
    socket.errors$.subscribe((error) => errors.push(error));

    stomp.receive('/topic/support/queue', { id: 'c1', status: 'WAITING' });
    stomp.receive('/user/queue/errors', { code: 'CONVERSATION_CLOSED', message: 'Close' });

    expect(queue).toEqual([{ id: 'c1', status: 'WAITING' }]);
    expect(errors).toEqual([{ code: 'CONVERSATION_CLOSED', message: 'Close' }]);
  });

  it('publie un message vers la conversation', () => {
    socket.send('c1', 'Bonjour');

    expect(stomp.publish).toHaveBeenCalledWith({
      destination: '/app/conversations/c1/messages',
      body: JSON.stringify({ content: 'Bonjour' }),
    });
  });

  it('se déconnecte', async () => {
    socket.connect();
    await socket.disconnect();

    expect(stomp.deactivate).toHaveBeenCalled();
  });
});
