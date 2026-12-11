package com.yourcaryourway.support.infrastructure.websocket;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.yourcaryourway.support.application.ConversationView;
import com.yourcaryourway.support.application.MessageView;

/**
 * Contenu diffusé sur {@code /topic/conversations/{id}}.
 * <p>
 * Une seule adresse par conversation transporte deux types d'événements :
 * un nouveau message ({@code MESSAGE}) ou un changement de statut ({@code CONVERSATION}).
 * L'interface n'a ainsi qu'un abonnement à gérer.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ConversationTopicEvent(Type type, MessageView message, ConversationView conversation) {

    public enum Type {
        MESSAGE,
        CONVERSATION
    }

    static ConversationTopicEvent of(MessageView message) {
        return new ConversationTopicEvent(Type.MESSAGE, message, null);
    }

    static ConversationTopicEvent of(ConversationView conversation) {
        return new ConversationTopicEvent(Type.CONVERSATION, null, conversation);
    }
}
