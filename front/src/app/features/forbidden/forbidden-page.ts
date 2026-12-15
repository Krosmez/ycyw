import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden-page',
  imports: [RouterLink],
  template: `
    <h1 i18n="@@forbidden.heading">Accès refusé</h1>
    <p i18n="@@forbidden.text">Votre compte ne donne pas accès à cette page.</p>
    <a routerLink="/" i18n="@@forbidden.home">Retour à l'accueil</a>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForbiddenPage {}
