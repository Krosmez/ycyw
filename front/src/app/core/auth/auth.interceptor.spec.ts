import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { APP_CONFIG } from '../config/app-config';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let token: string | null;
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    token = 'jeton';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: '/api/v1' } },
        { provide: AuthService, useValue: { accessToken: () => token } },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('ajoute le jeton aux appels vers notre API', () => {
    http.get('/api/v1/conversations').subscribe();

    const request = backend.expectOne('/api/v1/conversations');
    expect(request.request.headers.get('Authorization')).toBe('Bearer jeton');
  });

  it('n’envoie jamais le jeton vers un autre domaine', () => {
    http.get('http://localhost:8180/realms/ycyw/.well-known/openid-configuration').subscribe();

    const request = backend.expectOne((r) => r.url.startsWith('http://localhost:8180'));
    expect(request.request.headers.has('Authorization')).toBe(false);
  });

  it('n’ajoute rien quand l’utilisateur n’est pas connecté', () => {
    token = null;
    http.get('/api/v1/conversations').subscribe();

    expect(backend.expectOne('/api/v1/conversations').request.headers.has('Authorization')).toBe(
      false,
    );
  });
});
