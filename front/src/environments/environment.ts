import { AppConfig } from '../app/core/config/app-config';

/** Configuration du poste local (infrastructure `docker compose` et serveur sur le port 8080). */
export const environment: AppConfig = {
  apiUrl: '/api/v1',
  wsPath: '/ws',
  auth: {
    issuer: 'http://localhost:8180/realms/ycyw',
    clientId: 'ycyw-front',
  },
};
