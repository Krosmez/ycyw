/**
 * Module transverse : sécurité, gestion des erreurs, horloge.
 * <p>
 * Module « ouvert » : tous ses types sont utilisables par les autres modules.
 * Il ne dépend d'aucun module métier.
 */
@ApplicationModule(displayName = "Shared", type = ApplicationModule.Type.OPEN)
package com.yourcaryourway.shared;

import org.springframework.modulith.ApplicationModule;
