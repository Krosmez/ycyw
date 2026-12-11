package com.yourcaryourway.support.api;

import static com.yourcaryourway.support.TestUsers.AGENT1;
import static com.yourcaryourway.support.TestUsers.CLIENT1;
import static com.yourcaryourway.support.TestUsers.CLIENT2;
import static com.yourcaryourway.support.TestUsers.NO_PROFILE;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.jayway.jsonpath.JsonPath;
import com.yourcaryourway.TestcontainersConfiguration;

/**
 * API REST du tchat, avec une vraie base PostgreSQL (Testcontainers) et les migrations Flyway.
 * Le jeton Keycloak est simulé par MockMvc.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ConversationApiIntegrationTest {

    private static final String CONVERSATIONS = "/api/v1/conversations";

    @Autowired
    private MockMvc mvc;

    @Test
    void sans_jeton_l_api_est_refusee() throws Exception {
        mvc.perform(get(CONVERSATIONS)).andExpect(status().isUnauthorized());
    }

    @Test
    void un_client_ouvre_une_conversation_qui_entre_en_file_d_attente() throws Exception {
        String id = openConversationAs(CLIENT1.authentication());

        mvc.perform(get(CONVERSATIONS + "/" + id).with(CLIENT1.authentication()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("WAITING"))
                .andExpect(jsonPath("$.customerId").value(CLIENT1.profileId().toString()));

        mvc.perform(get(CONVERSATIONS).with(AGENT1.authentication()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(id)));
    }

    @Test
    void un_compte_keycloak_sans_profil_en_base_est_refuse() throws Exception {
        mvc.perform(post(CONVERSATIONS).with(NO_PROFILE.authentication())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subject\": \"Bonjour\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PROFILE_NOT_FOUND"));
        mvc.perform(get(CONVERSATIONS).with(NO_PROFILE.authentication()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PROFILE_NOT_FOUND"));
    }

    @Test
    void un_objet_vide_est_refuse_avec_un_code_d_erreur() throws Exception {
        mvc.perform(post(CONVERSATIONS).with(CLIENT1.authentication())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subject\": \"  \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors.subject").exists());
    }

    @Test
    void un_json_mal_forme_est_refuse_avec_un_code_d_erreur() throws Exception {
        mvc.perform(post(CONVERSATIONS).with(CLIENT1.authentication())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subject\": "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    }

    @Test
    void un_agent_ne_peut_pas_ouvrir_de_conversation() throws Exception {
        mvc.perform(post(CONVERSATIONS).with(AGENT1.authentication())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subject\": \"Test\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ROLE_REQUIRED"));
    }

    @Test
    void un_client_ne_voit_pas_la_conversation_d_un_autre_client() throws Exception {
        String id = openConversationAs(CLIENT1.authentication());

        mvc.perform(get(CONVERSATIONS + "/" + id).with(CLIENT2.authentication()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("CONVERSATION_NOT_FOUND"));
        mvc.perform(get(CONVERSATIONS + "/" + id + "/messages").with(CLIENT2.authentication()))
                .andExpect(status().isNotFound());
        mvc.perform(get(CONVERSATIONS).with(CLIENT2.authentication()))
                .andExpect(jsonPath("$[*].id", not(hasItem(id))));
    }

    @Test
    void cycle_complet_prise_en_charge_puis_cloture() throws Exception {
        String id = openConversationAs(CLIENT1.authentication());

        // L'agent ne lit pas les messages avant d'avoir pris la conversation en charge.
        mvc.perform(get(CONVERSATIONS + "/" + id + "/messages").with(AGENT1.authentication()))
                .andExpect(status().isNotFound());

        mvc.perform(post(CONVERSATIONS + "/" + id + "/assignment").with(AGENT1.authentication()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSIGNED"))
                .andExpect(jsonPath("$.agentId").value(AGENT1.profileId().toString()));

        mvc.perform(post(CONVERSATIONS + "/" + id + "/assignment").with(AGENT1.authentication()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONVERSATION_ALREADY_ASSIGNED"));

        mvc.perform(get(CONVERSATIONS + "/" + id + "/messages").with(AGENT1.authentication()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());

        mvc.perform(post(CONVERSATIONS + "/" + id + "/closure").with(CLIENT1.authentication()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CLOSED"));

        mvc.perform(post(CONVERSATIONS + "/" + id + "/closure").with(AGENT1.authentication()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONVERSATION_CLOSED"));
    }

    private String openConversationAs(RequestPostProcessor user)
            throws Exception {
        String body = mvc.perform(post(CONVERSATIONS).with(user)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"subject\": \"Question sur ma réservation\"}"))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }
}
