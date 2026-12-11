import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Page d'accueil. La connexion (étape suivante) redirigera vers l'écran du client ou de l'agent. */
@Component({
  selector: 'app-home-page',
  template: `
    <h1 i18n="@@home.heading">Service client</h1>
    <p i18n="@@home.intro">
      Échangez en direct avec un conseiller Your Car Your Way au sujet de votre location.
    </p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {}
