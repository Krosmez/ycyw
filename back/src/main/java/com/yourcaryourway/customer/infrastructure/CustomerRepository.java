package com.yourcaryourway.customer.infrastructure;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

import com.yourcaryourway.customer.domain.Customer;

/** Accès en lecture seule à la table customer. */
public interface CustomerRepository extends Repository<Customer, UUID> {

    /** Identifiant d'un client actif (non anonymisé) à partir de son identifiant Keycloak. */
    @Query("select c.id from Customer c where c.keycloakId = :keycloakId and c.deletedAt is null")
    Optional<UUID> findActiveIdByKeycloakId(UUID keycloakId);
}
