import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';

import { AuthService, Role } from './auth.service';

export const FORBIDDEN_PATH = 'acces-refuse';

/**
 * Réserve une route à un rôle.
 *
 * `canMatch` (et non `canActivate`) : le code de la page n'est même pas téléchargé
 * si l'utilisateur n'y a pas droit. Un client ne charge jamais la console agent.
 * Ce contrôle ne sert qu'au confort de navigation : la sécurité est assurée par le serveur.
 */
export function roleGuard(role: Role): CanMatchFn {
  return (_route, segments) => {
    const auth = inject(AuthService);
    if (!auth.isAuthenticated()) {
      auth.login('/' + segments.map((segment) => segment.path).join('/'));
      return false;
    }
    return auth.hasRole(role) || inject(Router).parseUrl(`/${FORBIDDEN_PATH}`);
  };
}

/** Page d'accueil : un utilisateur connecté est envoyé vers son écran. */
export const homeRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return true;
  }
  const requested = auth.consumeRedirectUrl();
  if (requested && requested !== '/') {
    return router.parseUrl(requested);
  }
  if (auth.hasRole('support_agent')) {
    return router.parseUrl('/agent');
  }
  if (auth.hasRole('customer')) {
    return router.parseUrl('/chat');
  }
  return router.parseUrl(`/${FORBIDDEN_PATH}`);
};
