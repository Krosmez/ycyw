package com.yourcaryourway.support.infrastructure.websocket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.GenericMessage;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import com.yourcaryourway.shared.security.AuthenticatedUser;
import com.yourcaryourway.support.TestUsers;
import com.yourcaryourway.support.application.ConversationService;

/** Contrôles de sécurité appliqués à chaque trame STOMP, sans serveur ni base. */
class StompAuthChannelInterceptorTest {

    private final JwtDecoder jwtDecoder = mock(JwtDecoder.class);
    private final ConversationService conversationService = mock(ConversationService.class);
    private final MessageChannel channel = mock(MessageChannel.class);
    private final StompAuthChannelInterceptor interceptor =
            new StompAuthChannelInterceptor(jwtDecoder, conversationService);

    @Test
    void une_trame_sans_en_tetes_stomp_passe_sans_controle() {
        Message<String> message = new GenericMessage<>("ping");

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    @Test
    void un_battement_de_coeur_sans_commande_passe_sans_controle() {
        StompHeaderAccessor accessor = StompHeaderAccessor.createForHeartbeat();
        accessor.setLeaveMutable(true);
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    @Test
    void la_connexion_avec_un_jeton_valide_identifie_l_utilisateur() {
        given(jwtDecoder.decode(TestUsers.CLIENT1.token())).willReturn(TestUsers.CLIENT1.jwt());
        StompHeaderAccessor accessor = accessor(StompCommand.CONNECT);
        accessor.addNativeHeader("Authorization", "Bearer " + TestUsers.CLIENT1.token());

        interceptor.preSend(message(accessor), channel);

        assertThat(accessor.getUser()).isInstanceOf(JwtAuthenticationToken.class);
        assertThat(AuthenticatedUser.from(accessor.getUser()).id()).isEqualTo(TestUsers.CLIENT1.id());
    }

    @Test
    void la_connexion_sans_jeton_est_refusee() {
        StompHeaderAccessor accessor = accessor(StompCommand.CONNECT);

        assertThatThrownBy(() -> interceptor.preSend(message(accessor), channel))
                .isInstanceOf(MessageDeliveryException.class)
                .hasMessageContaining("manquant");
    }

    @Test
    void la_connexion_avec_un_en_tete_qui_n_est_pas_bearer_est_refusee() {
        StompHeaderAccessor accessor = accessor(StompCommand.CONNECT);
        accessor.addNativeHeader("Authorization", "Basic dXNlcjpwYXNz");

        assertThatThrownBy(() -> interceptor.preSend(message(accessor), channel))
                .isInstanceOf(MessageDeliveryException.class)
                .hasMessageContaining("manquant");
    }

    @Test
    void la_connexion_avec_un_jeton_invalide_est_refusee() {
        given(jwtDecoder.decode(any())).willThrow(new BadJwtException("signature invalide"));
        StompHeaderAccessor accessor = accessor(StompCommand.CONNECT);
        accessor.addNativeHeader("Authorization", "Bearer faux");

        assertThatThrownBy(() -> interceptor.preSend(message(accessor), channel))
                .isInstanceOf(MessageDeliveryException.class)
                .hasMessageContaining("invalide");
    }

    @Test
    void un_envoi_sans_connexion_authentifiee_est_refuse() {
        StompHeaderAccessor accessor = accessor(StompCommand.SEND);

        assertThatThrownBy(() -> interceptor.preSend(message(accessor), channel))
                .isInstanceOf(MessageDeliveryException.class)
                .hasMessageContaining("non authentifiée");
    }

    @Test
    void un_envoi_authentifie_est_accepte() {
        StompHeaderAccessor accessor = authenticated(StompCommand.SEND, TestUsers.CLIENT1);

        Message<byte[]> message = message(accessor);

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    @Test
    void chacun_peut_s_abonner_a_sa_file_d_erreurs() {
        StompHeaderAccessor accessor = authenticated(StompCommand.SUBSCRIBE, TestUsers.CLIENT1);
        accessor.setDestination(ChatDestinations.USER_ERRORS);

        interceptor.preSend(message(accessor), channel);

        verifyNoInteractions(conversationService);
    }

    @Test
    void un_agent_peut_suivre_la_file_d_attente() {
        StompHeaderAccessor accessor = authenticated(StompCommand.SUBSCRIBE, TestUsers.AGENT1);
        accessor.setDestination(ChatDestinations.SUPPORT_QUEUE);

        Message<byte[]> message = message(accessor);

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    @Test
    void un_participant_peut_s_abonner_a_sa_conversation() {
        UUID conversationId = UUID.randomUUID();
        given(conversationService.isParticipant(any(), any())).willReturn(true);
        StompHeaderAccessor accessor = authenticated(StompCommand.SUBSCRIBE, TestUsers.CLIENT1);
        accessor.setDestination(ChatDestinations.conversationTopic(conversationId));

        Message<byte[]> message = message(accessor);

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    @Test
    void l_abonnement_a_une_adresse_inconnue_est_refuse() {
        StompHeaderAccessor accessor = authenticated(StompCommand.SUBSCRIBE, TestUsers.AGENT1);
        accessor.setDestination("/topic/autre");

        assertThatThrownBy(() -> interceptor.preSend(message(accessor), channel))
                .isInstanceOf(MessageDeliveryException.class)
                .hasMessageContaining("Abonnement refusé");
        verifyNoInteractions(conversationService);
    }

    @Test
    void les_autres_commandes_ne_sont_pas_controlees() {
        StompHeaderAccessor accessor = accessor(StompCommand.DISCONNECT);

        Message<byte[]> message = message(accessor);

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    // --- outils de test ---

    private static StompHeaderAccessor accessor(StompCommand command) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(command);
        accessor.setLeaveMutable(true);
        return accessor;
    }

    private StompHeaderAccessor authenticated(StompCommand command, TestUsers user) {
        given(jwtDecoder.decode(user.token())).willReturn(user.jwt());
        StompHeaderAccessor connect = accessor(StompCommand.CONNECT);
        connect.addNativeHeader("Authorization", "Bearer " + user.token());
        interceptor.preSend(message(connect), channel);

        StompHeaderAccessor accessor = accessor(command);
        accessor.setUser(connect.getUser());
        return accessor;
    }

    private static Message<byte[]> message(StompHeaderAccessor accessor) {
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }
}
