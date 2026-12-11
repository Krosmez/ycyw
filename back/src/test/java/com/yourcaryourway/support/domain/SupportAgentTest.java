package com.yourcaryourway.support.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

/** Agent du service client, lu en base. */
class SupportAgentTest {

    @Test
    void un_agent_expose_son_identite() {
        UUID id = UUID.randomUUID();
        UUID keycloakId = UUID.randomUUID();
        SupportAgent agent = new SupportAgent();
        ReflectionTestUtils.setField(agent, "id", id);
        ReflectionTestUtils.setField(agent, "keycloakId", keycloakId);
        ReflectionTestUtils.setField(agent, "displayName", "Alex Agent");

        assertThat(agent.getId()).isEqualTo(id);
        assertThat(agent.getKeycloakId()).isEqualTo(keycloakId);
        assertThat(agent.getDisplayName()).isEqualTo("Alex Agent");
    }
}
