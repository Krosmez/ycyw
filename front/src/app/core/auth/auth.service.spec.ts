import { TestBed } from '@angular/core/testing';
import { OAuthEvent, OAuthService } from 'angular-oauth2-oidc';
import { Subject } from 'rxjs';

import { APP_CONFIG } from '../config/app-config';
import { AuthService } from './auth.service';

/** Fabrique un jeton au format JWT (non signé : l'interface ne vérifie pas la signature). */
function fakeJwt(claims: Record<string, unknown>): string {
  const encode = (value: object) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  return `${encode({ alg: 'none' })}.${encode(claims)}.signature`;
}

describe('AuthService', () => {
  let token: string | null;
  let oauth: {
    configure: ReturnType<typeof vi.fn>;
    events: Subject<OAuthEvent>;
    loadDiscoveryDocumentAndTryLogin: ReturnType<typeof vi.fn>;
    setupAutomaticSilentRefresh: ReturnType<typeof vi.fn>;
    hasValidAccessToken: () => boolean;
    getAccessToken: () => string | null;
    initCodeFlow: ReturnType<typeof vi.fn>;
    logOut: ReturnType<typeof vi.fn>;
    state?: string;
  };

  function createService(): AuthService {
    TestBed.configureTestingModule({
      providers: [
        { provide: OAuthService, useValue: oauth },
        {
          provide: APP_CONFIG,
          useValue: {
            apiUrl: '/api/v1',
            wsPath: '/ws',
            auth: { issuer: 'http://keycloak/realms/ycyw', clientId: 'ycyw-front' },
          },
        },
      ],
    });
    return TestBed.inject(AuthService);
  }

  beforeEach(() => {
    token = null;
    oauth = {
      configure: vi.fn(),
      events: new Subject<OAuthEvent>(),
      loadDiscoveryDocumentAndTryLogin: vi.fn().mockResolvedValue(true),
      setupAutomaticSilentRefresh: vi.fn(),
      hasValidAccessToken: () => token !== null,
      getAccessToken: () => token,
      initCodeFlow: vi.fn(),
      logOut: vi.fn(),
    };
  });

  it('configure le flux Authorization Code (PKCE) avec Keycloak', async () => {
    const auth = createService();

    await auth.init();

    expect(oauth.configure).toHaveBeenCalledWith(
      expect.objectContaining({
        issuer: 'http://keycloak/realms/ycyw',
        clientId: 'ycyw-front',
        responseType: 'code',
      }),
    );
    expect(oauth.setupAutomaticSilentRefresh).toHaveBeenCalled();
  });

  it('lit le nom et les rôles connus dans le jeton d’accès', async () => {
    token = fakeJwt({
      sub: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      given_name: 'Agnès',
      family_name: 'Agent',
      realm_access: { roles: ['support_agent', 'offline_access'] },
    });
    const auth = createService();

    await auth.init();

    expect(auth.user()).toEqual({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      displayName: 'Agnès Agent',
      roles: ['support_agent'],
    });
    expect(auth.hasRole('support_agent')).toBe(true);
    expect(auth.hasRole('customer')).toBe(false);
  });

  it('utilise l’identifiant de connexion quand le nom est absent', async () => {
    token = fakeJwt({ sub: 'id-1', preferred_username: 'client1' });
    const auth = createService();

    await auth.init();

    expect(auth.user()?.displayName).toBe('client1');
    expect(auth.user()?.roles).toEqual([]);
  });

  it('n’a pas d’utilisateur sans jeton valide', async () => {
    const auth = createService();

    await auth.init();

    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.accessToken()).toBeNull();
  });

  it('met à jour l’utilisateur à chaque événement de connexion', async () => {
    const auth = createService();
    await auth.init();

    token = fakeJwt({ sub: 'id-1', preferred_username: 'client1' });
    oauth.events.next({ type: 'token_received' } as OAuthEvent);
    expect(auth.isAuthenticated()).toBe(true);

    token = null;
    oauth.events.next({ type: 'logout' } as OAuthEvent);
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('signale Keycloak indisponible si la découverte échoue', async () => {
    oauth.loadDiscoveryDocumentAndTryLogin.mockRejectedValue(new Error('réseau'));
    const auth = createService();

    await auth.init();

    expect(auth.available()).toBe(false);
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('rend une seule fois la page demandée avant la connexion', async () => {
    oauth.state = encodeURIComponent('/agent');
    const auth = createService();

    await auth.init();

    expect(auth.consumeRedirectUrl()).toBe('/agent');
    expect(auth.consumeRedirectUrl()).toBeNull();
  });

  it('délègue la connexion et la déconnexion à la bibliothèque OIDC', () => {
    const auth = createService();

    auth.login('/chat');
    auth.logout();

    expect(oauth.initCodeFlow).toHaveBeenCalledWith('/chat');
    expect(oauth.logOut).toHaveBeenCalled();
  });
});
