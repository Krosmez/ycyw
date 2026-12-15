package com.yourcaryourway.support.infrastructure.persistence;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.repository.Repository;

import com.yourcaryourway.support.domain.SupportAgent;

/** Accès en lecture seule à la table support_agent. */
public interface SupportAgentRepository extends Repository<SupportAgent, UUID> {

    Optional<SupportAgent> findByKeycloakId(UUID keycloakId);
}
