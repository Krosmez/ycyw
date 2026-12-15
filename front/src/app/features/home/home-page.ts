import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

import { AuthService } from '../../core/auth/auth.service';

/** Page d'accueil des visiteurs non connectés (les autres sont redirigés vers leur écran). */
@Component({
  selector: 'app-home-page',
  imports: [MatButtonModule],
  template: `
    <h1 i18n="@@home.heading">Service client</h1>
    <p i18n="@@home.intro">
      Échangez en direct avec un conseiller Your Car Your Way au sujet de votre location.
    </p>

    @if (auth.available()) {
      <button mat-flat-button type="button" (click)="auth.login()" i18n="@@home.login">
        Se connecter
      </button>
    } @else {
      <p role="alert" i18n="@@home.authUnavailable">
        Le service de connexion est momentanément indisponible. Réessayez dans quelques minutes.
      </p>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly auth = inject(AuthService);
}
