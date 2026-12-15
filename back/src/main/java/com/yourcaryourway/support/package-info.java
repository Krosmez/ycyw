/**
 * Module support : tchat entre les clients et le service client.
 * <p>
 * Organisation en couches :
 * <ul>
 *   <li>{@code api} : points d'entrée REST et WebSocket, objets reçus ;</li>
 *   <li>{@code application} : cas d'usage, droits d'accès, transactions ;</li>
 *   <li>{@code domain} : entités et règles métier ;</li>
 *   <li>{@code infrastructure} : base de données, configuration WebSocket, diffusion temps réel.</li>
 * </ul>
 * Ces sous-paquets sont internes au module : aucun autre module ne peut les utiliser
 * (règle vérifiée par {@code ModularityTests}).
 * <p>
 * Dépendances autorisées : {@code shared}, et {@code customer} uniquement pour retrouver
 * l'identifiant du client connecté ({@code CustomerDirectory}).
 */
@ApplicationModule(displayName = "Support (tchat)", allowedDependencies = {"shared", "customer"})
package com.yourcaryourway.support;

import org.springframework.modulith.ApplicationModule;
