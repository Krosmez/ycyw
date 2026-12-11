import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  PartialMatchRouteSnapshot,
  provideRouter,
  Route,
  RouterStateSnapshot,
  UrlSegment,
  UrlTree,
} from '@angular/router';

import { homeRedirectGuard, roleGuard } from './auth.guards';
import { AuthService, Role } from './auth.service';

describe('Gardes de route', () => {
  let roles: Role[] | null;
  let redirectUrl: string | null;
  const login = vi.fn();

  beforeEach(() => {
    roles = null;
    redirectUrl = null;
    login.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: () => roles !== null,
            hasRole: (role: Role) => roles?.includes(role) ?? false,
            consumeRedirectUrl: () => redirectUrl,
            login,
          },
        },
      ],
    });
  });

  const runRoleGuard = (role: Role, path: string) =>
    TestBed.runInInjectionContext(() =>
      roleGuard(role)({} as Route, [new UrlSegment(path, {})], {} as PartialMatchRouteSnapshot),
    );

  const runHomeGuard = () =>
    TestBed.runInInjectionContext(() =>
      homeRedirectGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  const pathOf = (result: unknown) => (result as UrlTree).toString();

  describe('roleGuard', () => {
    it('envoie vers Keycloak un visiteur non connecté, en retenant la page demandée', () => {
      expect(runRoleGuard('customer', 'chat')).toBe(false);
      expect(login).toHaveBeenCalledWith('/chat');
    });

    it('laisse passer le bon rôle', () => {
      roles = ['customer'];
      expect(runRoleGuard('customer', 'chat')).toBe(true);
    });

    it('renvoie vers « accès refusé » sans le rôle requis', () => {
      roles = ['customer'];
      expect(pathOf(runRoleGuard('support_agent', 'agent'))).toBe('/acces-refuse');
    });
  });

  describe('homeRedirectGuard', () => {
    it('affiche l’accueil à un visiteur non connecté', () => {
      expect(runHomeGuard()).toBe(true);
    });

    it('envoie le client vers son écran et l’agent vers la console', () => {
      roles = ['customer'];
      expect(pathOf(runHomeGuard())).toBe('/chat');
      roles = ['support_agent'];
      expect(pathOf(runHomeGuard())).toBe('/agent');
    });

    it('revient sur la page demandée avant la connexion', () => {
      roles = ['customer'];
      redirectUrl = '/chat?conversation=42';
      expect(pathOf(runHomeGuard())).toBe('/chat?conversation=42');
    });

    it('refuse un compte sans rôle de l’application', () => {
      roles = [];
      expect(pathOf(runHomeGuard())).toBe('/acces-refuse');
    });
  });
});
