package com.yourcaryourway.support.infrastructure.websocket;

import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Adresses STOMP du tchat (spécification technique 5.2).
 *
 * <pre>
 * Envoi d'un message        SEND      /app/conversations/{id}/messages
 * Messages et statut        SUBSCRIBE /topic/conversations/{id}
 * File d'attente (agents)   SUBSCRIBE /topic/support/queue
 * Erreurs de l'utilisateur  SUBSCRIBE /user/queue/errors
 * </pre>
 */
public final class ChatDestinations {

    public static final String SUPPORT_QUEUE = "/topic/support/queue";
    public static final String USER_ERRORS = "/user/queue/errors";

    private static final String CONVERSATION_TOPIC_PREFIX = "/topic/conversations/";
    private static final Pattern CONVERSATION_TOPIC = Pattern.compile(
            "^/topic/conversations/([0-9a-fA-F-]{36})$");

    private ChatDestinations() {
    }

    public static String conversationTopic(UUID conversationId) {
        return CONVERSATION_TOPIC_PREFIX + conversationId;
    }

    /** Identifiant de conversation si l'adresse est celle d'une conversation. */
    public static Optional<UUID> conversationIdOf(String destination) {
        if (destination == null) {
            return Optional.empty();
        }
        Matcher matcher = CONVERSATION_TOPIC.matcher(destination);
        if (!matcher.matches()) {
            return Optional.empty();
        }
        try {
            return Optional.of(UUID.fromString(matcher.group(1)));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
