package com.yourcaryourway.support.domain;

import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import org.hibernate.annotations.Immutable;

/**
 * Agent du service client, relié à son compte Keycloak par {@code keycloakId}.
 * <p>
 * Les agents sont déclarés par l'entreprise (hors périmètre de la PoC) : l'application
 * ne fait que les lire.
 */
@Entity
@Immutable
@Table(name = "support_agent")
public class SupportAgent {

    @Id
    private UUID id;

    @Column(name = "keycloak_id", nullable = false)
    private UUID keycloakId;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    protected SupportAgent() {
        // requis par JPA
    }

    public UUID getId() {
        return id;
    }

    public UUID getKeycloakId() {
        return keycloakId;
    }

    public String getDisplayName() {
        return displayName;
    }
}
