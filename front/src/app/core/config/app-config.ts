import { InjectionToken } from '@angular/core';

/** Adresses des services utilisés par l'interface. */
export interface AppConfig {
  /** Préfixe de l'API REST. Relatif : en local, le proxy de `ng serve` le redirige vers le serveur. */
  readonly apiUrl: string;
  /** Chemin du WebSocket STOMP, sur la même origine que la page (proxy en local). */
  readonly wsPath: string;
  /** Serveur d'identification OpenID Connect. */
  readonly auth: {
    readonly issuer: string;
    readonly clientId: string;
  };
}

/** À injecter plutôt qu'importer `environment` : les tests peuvent fournir leur propre configuration. */
export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');
