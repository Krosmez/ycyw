package com.yourcaryourway.support.application;

/**
 * Événements internes au module support, publiés par {@link ConversationService}.
 * <p>
 * Ils sont diffusés aux navigateurs <strong>après la validation de la transaction</strong>
 * (voir {@code StompChatBroadcaster}) : un message n'est donc jamais diffusé
 * s'il n'a pas été enregistré en base.
 */
public final class ChatEvents {

    private ChatEvents() {
    }

    /** Un message a été enregistré dans une conversation. */
    public record MessagePosted(MessageView message) {
    }

    /** Une conversation a été ouverte, prise en charge ou close. */
    public record ConversationChanged(ConversationView conversation) {
    }
}
