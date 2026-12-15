/**
 * Lit le contenu (payload) d'un jeton JWT, sans vérifier sa signature.
 * La vérification est faite par le serveur à chaque appel : côté interface,
 * le contenu du jeton ne sert qu'à l'affichage (nom, rôles), jamais à la sécurité.
 */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const payload = token.split('.')[1];
  if (!payload) {
    return null;
  }
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  } catch {
    return null;
  }
}
