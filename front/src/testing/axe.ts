import axe from 'axe-core';

/**
 * Analyse d'accessibilité automatique (axe-core, règles WCAG 2.1 A et AA) d'un élément rendu.
 *
 * Désactivées ici car impossibles à évaluer sans moteur de rendu (jsdom) ou hors page complète :
 * - `color-contrast` : les contrastes sont vérifiés sur le thème et lors des tests manuels ;
 * - `region` : un composant testé seul n'est pas dans les zones de la page (en-tête, contenu principal).
 */
export async function axeViolations(element: Element): Promise<string[]> {
  const results = await axe.run(element, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return results.violations.map(
    (violation) =>
      `${violation.id} : ${violation.help} (${violation.nodes.map((node) => node.html).join(', ')})`,
  );
}
