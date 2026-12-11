import { Routes } from '@angular/router';

/**
 * Chaque fonctionnalité est chargée à la demande (`loadComponent`) :
 * le navigateur ne télécharge son code que lorsqu'on y accède.
 */
export const routes: Routes = [
  {
    path: '',
    title: $localize`:@@page.home.title:Accueil — Your Car Your Way`,
    loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
  },
  { path: '**', redirectTo: '' },
];
