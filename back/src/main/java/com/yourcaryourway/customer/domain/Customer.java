package com.yourcaryourway.customer.domain;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import org.hibernate.annotations.Immutable;

/**
 * Profil client, relié au compte Keycloak par {@code keycloakId}.
 * <p>
 * PoC : entité en lecture seule ({@link Immutable}), limitée aux colonnes utiles au tchat.
 * Les autres colonnes de la table (adresse, permis, langue…) seront ajoutées avec le
 * parcours « Mon compte ».
 */
@Entity
@Immutable
@Table(name = "customer")
public class Customer {

    @Id
    private UUID id;

    @Column(name = "keycloak_id", nullable = false)
    private UUID keycloakId;

    /** Renseignée quand le compte a été supprimé et les données personnelles anonymisées (RG-12). */
    @Column(name = "deleted_at")
    private Instant deletedAt;

    protected Customer() {
        // requis par JPA
    }

    public UUID getId() {
        return id;
    }

    public UUID getKeycloakId() {
        return keycloakId;
    }

    public boolean isDeleted() {
        return deletedAt != null;
    }
}
