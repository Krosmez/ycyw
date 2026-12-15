package com.yourcaryourway.customer;

import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.yourcaryourway.customer.infrastructure.CustomerRepository;

/**
 * Interface publique du module customer : les autres modules passent par ce service,
 * jamais directement par la table {@code customer}.
 */
@Service
@Transactional(readOnly = true)
public class CustomerDirectory {

    private final CustomerRepository customers;

    CustomerDirectory(CustomerRepository customers) {
        this.customers = customers;
    }

    /**
     * Identifiant applicatif ({@code customer.id}) du client relié à un compte Keycloak.
     * Vide si le client n'a pas de profil, ou si son compte a été supprimé (anonymisé).
     *
     * @param keycloakId identifiant Keycloak (claim {@code sub} du jeton)
     */
    public Optional<UUID> findIdByKeycloakId(UUID keycloakId) {
        return customers.findActiveIdByKeycloakId(keycloakId);
    }
}
