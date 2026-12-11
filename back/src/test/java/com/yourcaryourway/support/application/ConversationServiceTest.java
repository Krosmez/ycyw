package com.yourcaryourway.support.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import com.yourcaryourway.customer.CustomerDirectory;
import com.yourcaryourway.shared.error.BusinessException;
import com.yourcaryourway.shared.security.AuthenticatedUser;
import com.yourcaryourway.support.TestUsers;
import com.yourcaryourway.support.application.ChatEvents.MessagePosted;
import com.yourcaryourway.support.domain.Conversation;
import com.yourcaryourway.support.domain.SenderRole;
import com.yourcaryourway.support.infrastructure.persistence.ConversationRepository;
import com.yourcaryourway.support.infrastructure.persistence.MessageRepository;
import com.yourcaryourway.support.infrastructure.persistence.SupportAgentRepository;

/** Cas d'usage du tchat, avec des dépôts simulés : cas limites non couverts par les tests d'intégration. */
class ConversationServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-04T10:00:00Z");
    private static final AuthenticatedUser WITHOUT_ROLE =
            new AuthenticatedUser(UUID.randomUUID(), "Sans rôle", Set.of());

    private final ConversationRepository conversations = mock(ConversationRepository.class);
    private final MessageRepository messages = mock(MessageRepository.class);
    private final SupportAgentRepository agents = mock(SupportAgentRepository.class);
    private final CustomerDirectory customers = mock(CustomerDirectory.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final ConversationService service = new ConversationService(conversations, messages, agents,
            customers, events, Clock.fixed(NOW, ZoneOffset.UTC));

    @Test
    void un_utilisateur_sans_role_ne_voit_aucune_conversation() {
        assertThat(service.listFor(WITHOUT_ROLE)).isEmpty();
        verifyNoInteractions(conversations);
    }

    @Test
    void un_utilisateur_sans_role_ne_participe_a_aucune_conversation() {
        assertThat(service.isParticipant(WITHOUT_ROLE, UUID.randomUUID())).isFalse();
        verifyNoInteractions(conversations);
    }

    @Test
    void un_utilisateur_sans_role_ne_peut_pas_ecrire() {
        assertThatThrownBy(() -> service.postMessage(WITHOUT_ROLE, UUID.randomUUID(), "Bonjour"))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("PROFILE_NOT_FOUND");
    }

    @Test
    void un_client_ne_peut_pas_prendre_en_charge_une_conversation() {
        assertThatThrownBy(() -> service.assign(TestUsers.CLIENT1.user(), UUID.randomUUID()))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("ROLE_REQUIRED");
    }

    @Test
    void un_agent_sans_profil_en_base_ne_peut_pas_prendre_en_charge() {
        given(agents.findByKeycloakId(TestUsers.AGENT1.id())).willReturn(Optional.empty());

        assertThatThrownBy(() -> service.assign(TestUsers.AGENT1.user(), UUID.randomUUID()))
                .extracting(e -> ((BusinessException) e).code())
                .isEqualTo("PROFILE_NOT_FOUND");
    }

    @Test
    void la_participation_d_un_client_est_verifiee_sur_la_conversation() {
        UUID customerId = TestUsers.CLIENT1.profileId();
        Conversation conversation = Conversation.open(customerId, "Sujet", null, NOW);
        given(customers.findIdByKeycloakId(TestUsers.CLIENT1.id())).willReturn(Optional.of(customerId));
        given(conversations.findById(any(UUID.class))).willAnswer(invocation ->
                conversation.getId().equals(invocation.getArgument(0)) ? Optional.of(conversation) : Optional.empty());

        assertThat(service.isParticipant(TestUsers.CLIENT1.user(), conversation.getId())).isTrue();
        assertThat(service.isParticipant(TestUsers.CLIENT1.user(), UUID.randomUUID())).isFalse();
    }

    @Test
    void un_message_est_enregistre_puis_publie() {
        UUID customerId = TestUsers.CLIENT1.profileId();
        Conversation conversation = Conversation.open(customerId, "Sujet", null, NOW);
        given(customers.findIdByKeycloakId(TestUsers.CLIENT1.id())).willReturn(Optional.of(customerId));
        given(conversations.findById(conversation.getId())).willReturn(Optional.of(conversation));
        given(messages.save(any())).willAnswer(invocation -> invocation.getArgument(0));

        MessageView view = service.postMessage(TestUsers.CLIENT1.user(), conversation.getId(), " Bonjour ");

        assertThat(view.content()).isEqualTo("Bonjour");
        assertThat(view.senderRole()).isEqualTo(SenderRole.CUSTOMER);
        assertThat(view.sentAt()).isEqualTo(NOW);
        verify(events).publishEvent(new MessagePosted(view));
    }
}
