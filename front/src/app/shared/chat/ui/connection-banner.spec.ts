import { LiveAnnouncer } from '@angular/cdk/a11y';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ConnectionStatus, ChatSocket } from '../chat-socket';
import { ConnectionBanner } from './connection-banner';

describe('ConnectionBanner', () => {
  const status = signal<ConnectionStatus>('connecting');
  const announce = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    status.set('connecting');
    announce.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: ChatSocket, useValue: { status } },
        { provide: LiveAnnouncer, useValue: { announce } },
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(ConnectionBanner);
    await fixture.whenStable();
    return fixture;
  }

  it('ne montre rien quand le tchat est connecté', async () => {
    status.set('connected');
    const fixture = await render();

    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('');
  });

  it('montre et annonce la perte puis le retour de la connexion', async () => {
    const fixture = await render();
    status.set('connected');
    await fixture.whenStable();
    expect(announce).not.toHaveBeenCalled();

    status.set('disconnected');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Connexion au tchat perdue',
    );
    expect(announce).toHaveBeenLastCalledWith('Connexion au tchat perdue. Reconnexion en cours.');

    status.set('connecting');
    await fixture.whenStable();
    status.set('connected');
    await fixture.whenStable();
    expect(announce).toHaveBeenLastCalledWith('Connexion au tchat rétablie.');
    expect(announce).toHaveBeenCalledTimes(2);
  });
});
