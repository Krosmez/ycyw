package com.yourcaryourway.support.infrastructure.websocket;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import com.yourcaryourway.support.application.ChatEvents.ConversationChanged;
import com.yourcaryourway.support.application.ChatEvents.MessagePosted;

/**
 * Diffuse les événements du tchat aux navigateurs connectés.
 * <p>
 * {@link TransactionalEventListener} : la diffusion n'a lieu qu'<strong>après</strong>
 * la validation de la transaction. Si l'enregistrement en base échoue, rien n'est diffusé.
 */
@Component
class StompChatBroadcaster {

    private final SimpMessagingTemplate messaging;

    StompChatBroadcaster(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    @TransactionalEventListener
    void on(MessagePosted event) {
        messaging.convertAndSend(
                ChatDestinations.conversationTopic(event.message().conversationId()),
                ConversationTopicEvent.of(event.message()));
    }

    @TransactionalEventListener
    void on(ConversationChanged event) {
        // Les participants voient le nouveau statut (ex. « Un agent a pris en charge votre demande »).
        messaging.convertAndSend(
                ChatDestinations.conversationTopic(event.conversation().id()),
                ConversationTopicEvent.of(event.conversation()));
        // Les agents voient la file d'attente évoluer en temps réel.
        messaging.convertAndSend(ChatDestinations.SUPPORT_QUEUE, event.conversation());
    }
}
