import { DOCUMENT } from '@angular/common';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OAuthService } from 'angular-oauth2-oidc';

import { APP_CONFIG } from '../config/app-config';
import { decodeJwtPayload } from './jwt';

export type Role = 'customer' | 'support_agent';

const KNOWN_ROLES: readonly Role[] = ['customer', 'support_agent'];

export interface CurrentUser {
  /** Identifiant du compte Keycloak (`sub`). */
  readonly id: string;
  readonly displayName: string;
  readonly roles: readonly Role[];
}

/**
 * Connexion OpenID Connect (Authorization Code + PKCE) auprès de Keycloak.
 *
 * L'utilisateur est exposé sous forme de signal : les composants et les gardes de route
 * se mettent à jour d'eux-mêmes à la connexion, au rafraîchissement du jeton et à la déconnexion.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oauth = inject(OAuthService);
  private readonly config = inject(APP_CONFIG);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private readonly currentUser = signal<CurrentUser | null>(null);
  private readonly serverReachable = signal(true);
  private redirectUrl: string | null = null;

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  /** Faux si Keycloak n'a pas répondu au démarrage : la connexion est alors impossible. */
  readonly available = this.serverReachable.asReadonly();

  /** Appelé une fois au démarrage de l'application, avant la première navigation. */
  async init(): Promise<void> {
    const origin = this.document.location.origin;
    this.oauth.configure({
      issuer: this.config.auth.issuer,
      clientId: this.config.auth.clientId,
      responseType: 'code',
      scope: 'openid profile',
      redirectUri: `${origin}/`,
      postLogoutRedirectUri: `${origin}/`,
      showDebugInformation: false,
    });
    this.oauth.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.currentUser.set(this.readUser()));

    try {
      // Au retour de Keycloak, échange le code reçu dans l'URL contre les jetons.
      await this.oauth.loadDiscoveryDocumentAndTryLogin();
      this.oauth.setupAutomaticSilentRefresh();
      this.redirectUrl = this.oauth.state ? decodeURIComponent(this.oauth.state) : null;
    } catch {
      this.serverReachable.set(false);
    }
    this.currentUser.set(this.readUser());
  }

  /** Redirige vers la page de connexion Keycloak ; on reviendra ensuite sur `targetUrl`. */
  login(targetUrl = '/'): void {
    this.oauth.initCodeFlow(targetUrl);
  }

  logout(): void {
    this.oauth.logOut();
  }

  hasRole(role: Role): boolean {
    return this.currentUser()?.roles.includes(role) ?? false;
  }

  /** Jeton à envoyer au serveur, ou `null` s'il est absent ou expiré. */
  accessToken(): string | null {
    return this.oauth.hasValidAccessToken() ? this.oauth.getAccessToken() : null;
  }

  /** Page demandée avant la connexion ; n'est rendue qu'une seule fois. */
  consumeRedirectUrl(): string | null {
    const url = this.redirectUrl;
    this.redirectUrl = null;
    return url;
  }

  private readUser(): CurrentUser | null {
    const token = this.accessToken();
    const claims = token ? decodeJwtPayload(token) : null;
    if (!claims || typeof claims['sub'] !== 'string') {
      return null;
    }
    const realmAccess = claims['realm_access'] as { roles?: unknown } | undefined;
    const roles = Array.isArray(realmAccess?.roles) ? realmAccess.roles : [];
    const fullName = [claims['given_name'], claims['family_name']]
      .filter((part) => typeof part === 'string' && part.length > 0)
      .join(' ');
    return {
      id: claims['sub'],
      displayName: fullName || String(claims['preferred_username'] ?? ''),
      roles: KNOWN_ROLES.filter((role) => roles.includes(role)),
    };
  }
}
