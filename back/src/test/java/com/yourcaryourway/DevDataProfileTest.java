package com.yourcaryourway;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

/**
 * Les comptes de test du tchat (db/dev-data) ne sont chargés qu'avec le profil « dev ».
 */
class DevDataProfileTest {

    private static final String COUNT_PROFILES =
            "select (select count(*) from customer) + (select count(*) from support_agent)";

    @Nested
    @SpringBootTest
    @Import(TestcontainersConfiguration.class)
    class ProfilParDefaut {

        @Autowired
        private JdbcTemplate jdbc;

        @Test
        void les_comptes_de_test_du_tchat_sont_charges() {
            assertThat(jdbc.queryForObject(COUNT_PROFILES, Long.class)).isEqualTo(3);
        }
    }

    @Nested
    @SpringBootTest
    @ActiveProfiles("prod")
    @Import(TestcontainersConfiguration.class)
    class ProfilProduction {

        @Autowired
        private JdbcTemplate jdbc;

        @Test
        void aucune_donnee_de_developpement_n_est_chargee() {
            assertThat(jdbc.queryForObject(COUNT_PROFILES, Long.class)).isZero();
        }
    }
}
