/**
 * Module customer : profil client (table {@code customer}).
 * <p>
 * PoC : seule la lecture de l'identifiant d'un client est implémentée, pour le tchat.
 * La création et la modification du profil (inscription, US-06 à US-11) sont hors périmètre.
 * <p>
 * Interface publique : {@link com.yourcaryourway.customer.CustomerDirectory}.
 * Les sous-paquets sont internes au module.
 */
@ApplicationModule(displayName = "Customer")
package com.yourcaryourway.customer;

import org.springframework.modulith.ApplicationModule;
