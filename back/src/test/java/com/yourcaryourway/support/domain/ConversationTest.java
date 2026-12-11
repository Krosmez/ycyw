package com.yourcaryourway.support.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.yourcaryourway.shared.error.BusinessException;

/** Règles métier de la conversation, testées sans Spring ni base de données. */
class ConversationTest {

    private static final UUID CUSTOMER = UUID.randomUUID();
    private static final UUID AGENT = UUID.randomUUID();
    private static final UUID STRANGER = UUID.randomUUID();
    private static final Instant NOW = Instant.parse("2026-12-04T10:00:00Z");

    @Test
    void une_conversation_ouverte_est_en_attente_sans_agent() {
        Conversation conversation = Conversation.open(CUSTOMER, "Retard de livraison", null, NOW);

        assertThat(conversation.getStatus()).isEqualTo(ConversationStatus.WAITING);
        assertThat(conversation.getAgentId()).isNull();
        assertThat(conversation.getCreatedAt()).isEqualTo(NOW);
    }

    @Test
    void un_agent_prend_en_charge_une_conversation_en_attente() {
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", null, NOW);

        conversation.assignTo(AGENT, NOW.plusSeconds(60));

        assertThat(conversation.getStatus()).isEqualTo(ConversationStatus.ASSIGNED);
        assertThat(conversation.getAgentId()).isEqualTo(AGENT);
        assertThat(conversation.getAssignedAt()).isEqualTo(NOW.plusSeconds(60));
    }

    @Test
    void une_conversation_ne_peut_pas_etre_prise_en_charge_deux_fois() {
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", null, NOW);
        conversation.assignTo(AGENT, NOW);

        assertThatThrownBy(() -> conversation.assignTo(UUID.randomUUID(), NOW))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("CONVERSATION_ALREADY_ASSIGNED");
    }

    @Test
    void seuls_le_client_et_l_agent_assigne_participent() {
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", null, NOW);
        assertThat(conversation.isParticipant(CUSTOMER)).isTrue();
        assertThat(conversation.isParticipant(AGENT)).isFalse();

        conversation.assignTo(AGENT, NOW);

        assertThat(conversation.isParticipant(AGENT)).isTrue();
        assertThat(conversation.isParticipant(STRANGER)).isFalse();
    }

    @Test
    void le_client_peut_ecrire_avant_la_prise_en_charge() {
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", null, NOW);

        Message message = conversation.write(CUSTOMER, "  Bonjour  ", NOW);

        assertThat(message.getSenderRole()).isEqualTo(SenderRole.CUSTOMER);
        assertThat(message.getContent()).isEqualTo("Bonjour");
        assertThat(message.getConversationId()).isEqualTo(conversation.getId());
    }

    @Test
    void l_agent_assigne_ecrit_en_tant_qu_agent() {
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", null, NOW);
        conversation.assignTo(AGENT, NOW);

        assertThat(conversation.write(AGENT, "Je regarde", NOW).getSenderRole()).isEqualTo(SenderRole.AGENT);
    }

    @Test
    void un_non_participant_ne_peut_pas_ecrire() {
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", null, NOW);

        assertThatThrownBy(() -> conversation.write(STRANGER, "Bonjour", NOW))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("CONVERSATION_NOT_FOUND");
    }

    @Test
    void aucun_message_n_est_accepte_apres_la_cloture() {
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", null, NOW);
        conversation.close(NOW);

        assertThat(conversation.getStatus()).isEqualTo(ConversationStatus.CLOSED);
        assertThatThrownBy(() -> conversation.write(CUSTOMER, "Encore une question", NOW))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("CONVERSATION_CLOSED");
        assertThatThrownBy(() -> conversation.close(NOW))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("CONVERSATION_CLOSED");
    }

    @Test
    void un_message_vide_ou_trop_long_est_refuse() {
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", null, NOW);

        assertThatThrownBy(() -> conversation.write(CUSTOMER, "   ", NOW))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("INVALID_MESSAGE");
        assertThatThrownBy(() -> conversation.write(CUSTOMER, "a".repeat(Message.CONTENT_MAX_LENGTH + 1), NOW))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("INVALID_MESSAGE");
        assertThat(conversation.write(CUSTOMER, "a".repeat(Message.CONTENT_MAX_LENGTH), NOW)).isNotNull();
        assertThatThrownBy(() -> conversation.write(CUSTOMER, null, NOW))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("INVALID_MESSAGE");
    }

    @Test
    void une_conversation_close_ne_peut_pas_etre_prise_en_charge() {
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", null, NOW);
        conversation.close(NOW.plusSeconds(30));

        assertThat(conversation.getClosedAt()).isEqualTo(NOW.plusSeconds(30));
        assertThatThrownBy(() -> conversation.assignTo(AGENT, NOW))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("CONVERSATION_CLOSED");
    }

    @Test
    void une_conversation_assignee_reste_fermee_aux_autres_que_ses_participants() {
        UUID reservation = UUID.randomUUID();
        Conversation conversation = Conversation.open(CUSTOMER, "Sujet", reservation, NOW);
        conversation.assignTo(AGENT, NOW);

        assertThat(conversation.getReservationId()).isEqualTo(reservation);
        assertThat(conversation.getCustomerId()).isEqualTo(CUSTOMER);
        assertThat(conversation.getSubject()).isEqualTo("Sujet");
        assertThatThrownBy(() -> conversation.write(STRANGER, "Bonjour", NOW))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("CONVERSATION_NOT_FOUND");
    }
}
