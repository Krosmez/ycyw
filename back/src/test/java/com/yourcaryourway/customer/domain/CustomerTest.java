package com.yourcaryourway.customer.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

/** Profil client en lecture seule : seul l'état « supprimé » porte une règle. */
class CustomerTest {

    @Test
    void un_client_sans_date_de_suppression_est_actif() {
        UUID id = UUID.randomUUID();
        UUID keycloakId = UUID.randomUUID();
        Customer customer = new Customer();
        ReflectionTestUtils.setField(customer, "id", id);
        ReflectionTestUtils.setField(customer, "keycloakId", keycloakId);

        assertThat(customer.getId()).isEqualTo(id);
        assertThat(customer.getKeycloakId()).isEqualTo(keycloakId);
        assertThat(customer.isDeleted()).isFalse();
    }

    @Test
    void un_client_anonymise_est_supprime() {
        Customer customer = new Customer();
        ReflectionTestUtils.setField(customer, "deletedAt", Instant.parse("2026-12-04T10:00:00Z"));

        assertThat(customer.isDeleted()).isTrue();
    }
}
