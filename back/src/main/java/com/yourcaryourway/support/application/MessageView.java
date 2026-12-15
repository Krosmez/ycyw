package com.yourcaryourway.support.application;

import java.time.Instant;
import java.util.UUID;

import com.yourcaryourway.support.domain.Message;
import com.yourcaryourway.support.domain.SenderRole;

/** Message tel qu'il est envoyé à l'interface (REST et WebSocket). */
public record MessageView(
        UUID id,
        UUID conversationId,
        UUID senderId,
        SenderRole senderRole,
        String content,
        Instant sentAt) {

    static MessageView of(Message message) {
        return new MessageView(
                message.getId(),
                message.getConversationId(),
                message.getSenderId(),
                message.getSenderRole(),
                message.getContent(),
                message.getSentAt());
    }
}
