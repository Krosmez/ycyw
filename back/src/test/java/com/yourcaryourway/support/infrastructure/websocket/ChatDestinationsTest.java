package com.yourcaryourway.support.infrastructure.websocket;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.Test;

/** Lecture des adresses STOMP du tchat. */
class ChatDestinationsTest {

    @Test
    void l_adresse_d_une_conversation_contient_son_identifiant() {
        UUID id = UUID.randomUUID();

        String topic = ChatDestinations.conversationTopic(id);

        assertThat(topic).isEqualTo("/topic/conversations/" + id);
        assertThat(ChatDestinations.conversationIdOf(topic)).contains(id);
    }

    @Test
    void une_adresse_absente_ou_etrangere_ne_designe_aucune_conversation() {
        assertThat(ChatDestinations.conversationIdOf(null)).isEmpty();
        assertThat(ChatDestinations.conversationIdOf(ChatDestinations.SUPPORT_QUEUE)).isEmpty();
        assertThat(ChatDestinations.conversationIdOf("/topic/conversations/pas-un-uuid")).isEmpty();
    }

    @Test
    void un_identifiant_au_bon_format_mais_invalide_est_ignore() {
        assertThat(ChatDestinations.conversationIdOf("/topic/conversations/" + "-".repeat(36))).isEmpty();
    }
}
