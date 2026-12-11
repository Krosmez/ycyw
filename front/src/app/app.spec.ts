import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { App } from './app';
import { AuthService, CurrentUser } from './core/auth/auth.service';

describe('App', () => {
  const user = signal<CurrentUser | null>(null);
  const logout = vi.fn();

  beforeEach(async () => {
    user.set(null);
    logout.mockReset();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: AuthService, useValue: { user, logout } }],
    }).compileComponents();
  });

  async function render(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche un lien d’évitement vers le contenu principal', async () => {
    const page = await render();

    expect(page.querySelector('a.skip-link')?.getAttribute('href')).toBe('#main-content');
    expect(page.querySelector('main#main-content')).not.toBeNull();
  });

  it('n’affiche ni nom ni déconnexion à un visiteur', async () => {
    const header = (await render()).querySelector('header');

    expect(header?.textContent).toContain('Your Car Your Way');
    expect(header?.querySelector('button')).toBeNull();
  });

  it('affiche le nom de l’utilisateur connecté et permet de se déconnecter', async () => {
    user.set({ id: 'id-1', displayName: 'Claire Client', roles: ['customer'] });
    const header = (await render()).querySelector('header');

    expect(header?.textContent).toContain('Claire Client');
    header?.querySelector('button')?.click();
    expect(logout).toHaveBeenCalled();
  });
});
