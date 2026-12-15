package com.yourcaryourway.support.application;

import java.time.Instant;
import java.util.UUID;

import com.yourcaryourway.support.domain.Conversation;
import com.yourcaryourway.support.domain.ConversationStatus;

/** Conversation telle qu'elle est envoyée à l'interface (REST et WebSocket). */
public record ConversationView(
        UUID id,
        String subject,
        ConversationStatus status,
        UUID customerId,
        UUID agentId,
        UUID reservationId,
        Instant createdAt,
        Instant assignedAt,
        Instant closedAt) {

    static ConversationView of(Conversation conversation) {
        return new ConversationView(
                conversation.getId(),
                conversation.getSubject(),
                conversation.getStatus(),
                conversation.getCustomerId(),
                conversation.getAgentId(),
                conversation.getReservationId(),
                conversation.getCreatedAt(),
                conversation.getAssignedAt(),
                conversation.getClosedAt());
    }
}
