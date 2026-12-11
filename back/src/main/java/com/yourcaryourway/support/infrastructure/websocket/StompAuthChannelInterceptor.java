package com.yourcaryourway.support.infrastructure.websocket;

import java.security.Principal;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.stereotype.Component;

import com.yourcaryourway.shared.security.AuthenticatedUser;
import com.yourcaryourway.shared.security.KeycloakRolesConverter;
import com.yourcaryourway.support.application.ConversationService;

/**
 * Sécurité du WebSocket, appliquée à chaque trame STOMP reçue d'un navigateur.
 * <ul>
 *   <li>{@code CONNECT} : le jeton Keycloak (en-tête {@code Authorization: Bearer ...}) est vérifié ;
 *       sans jeton valide, la connexion est refusée.</li>
 *   <li>{@code SUBSCRIBE} : seuls les participants d'une conversation peuvent s'y abonner (RG-15),
 *       seuls les agents peuvent suivre la file d'attente.</li>
 *   <li>{@code SEND} : l'utilisateur doit être connecté ; la participation est vérifiée
 *       par {@link ConversationService}.</li>
 * </ul>
 * Une trame refusée provoque l'envoi d'une trame STOMP {@code ERROR} au navigateur.
 */
@Component
class StompAuthChannelInterceptor implements ChannelInterceptor {

    private static final Logger log = LoggerFactory.getLogger(StompAuthChannelInterceptor.class);
    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtDecoder jwtDecoder;
    private final JwtAuthenticationConverter authenticationConverter = KeycloakRolesConverter.jwtAuthenticationConverter();
    private final ConversationService conversationService;

    StompAuthChannelInterceptor(JwtDecoder jwtDecoder, ConversationService conversationService) {
        this.jwtDecoder = jwtDecoder;
        this.conversationService = conversationService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }
        switch (accessor.getCommand()) {
            case CONNECT -> accessor.setUser(authenticate(accessor));
            case SUBSCRIBE -> authorizeSubscription(requireUser(accessor), accessor.getDestination());
            case SEND -> requireUser(accessor);
            default -> {
                // DISCONNECT, UNSUBSCRIBE, ACK... : rien à vérifier
            }
        }
        return message;
    }

    private Principal authenticate(StompHeaderAccessor accessor) {
        String header = accessor.getFirstNativeHeader("Authorization");
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            throw new MessageDeliveryException("Jeton d'accès manquant");
        }
        try {
            Jwt jwt = jwtDecoder.decode(header.substring(BEARER_PREFIX.length()));
            return authenticationConverter.convert(jwt);
        } catch (JwtException e) {
            log.debug("Connexion WebSocket refusée : {}", e.getMessage());
            throw new MessageDeliveryException("Jeton d'accès invalide");
        }
    }

    private AuthenticatedUser requireUser(StompHeaderAccessor accessor) {
        if (accessor.getUser() == null) {
            throw new MessageDeliveryException("Connexion non authentifiée");
        }
        return AuthenticatedUser.from(accessor.getUser());
    }

    private void authorizeSubscription(AuthenticatedUser user, String destination) {
        if (ChatDestinations.USER_ERRORS.equals(destination)) {
            return;
        }
        if (ChatDestinations.SUPPORT_QUEUE.equals(destination)) {
            if (!user.isSupportAgent()) {
                throw new MessageDeliveryException("File d'attente réservée aux agents");
            }
            return;
        }
        boolean allowed = ChatDestinations.conversationIdOf(destination)
                .map(conversationId -> conversationService.isParticipant(user, conversationId))
                .orElse(false);
        if (!allowed) {
            throw new MessageDeliveryException("Abonnement refusé : " + destination);
        }
    }
}
