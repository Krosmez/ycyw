import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { APP_CONFIG } from '../../core/config/app-config';
import { ConversationApi, errorCodeOf } from './conversation-api';

describe('ConversationApi', () => {
  let api: ConversationApi;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: '/api/v1' } },
      ],
    });
    api = TestBed.inject(ConversationApi);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('appelle les bonnes adresses du serveur', () => {
    api.list().subscribe();
    api.get('c1').subscribe();
    api.history('c1').subscribe();

    backend.expectOne({ method: 'GET', url: '/api/v1/conversations' });
    backend.expectOne({ method: 'GET', url: '/api/v1/conversations/c1' });
    backend.expectOne({ method: 'GET', url: '/api/v1/conversations/c1/messages' });
  });

  it('ouvre une conversation avec son objet', () => {
    api.open('Rayure sur la portière').subscribe();

    const request = backend.expectOne({ method: 'POST', url: '/api/v1/conversations' });
    expect(request.request.body).toEqual({ subject: 'Rayure sur la portière' });
  });

  it('prend en charge et clôt une conversation', () => {
    api.assign('c1').subscribe();
    api.close('c1').subscribe();

    backend.expectOne({ method: 'POST', url: '/api/v1/conversations/c1/assignment' });
    backend.expectOne({ method: 'POST', url: '/api/v1/conversations/c1/closure' });
  });
});

describe('errorCodeOf', () => {
  it('lit le code métier du Problem Details', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { title: 'Conflict', code: 'CONVERSATION_ALREADY_ASSIGNED' },
    });

    expect(errorCodeOf(error)).toBe('CONVERSATION_ALREADY_ASSIGNED');
  });

  it('renvoie null sans code exploitable', () => {
    expect(errorCodeOf(new HttpErrorResponse({ status: 0, error: null }))).toBeNull();
    expect(errorCodeOf(new Error('autre'))).toBeNull();
  });
});
