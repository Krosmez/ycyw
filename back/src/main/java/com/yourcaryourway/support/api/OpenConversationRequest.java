package com.yourcaryourway.support.api;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.yourcaryourway.support.domain.Conversation;

/**
 * Ouverture d'une conversation par un client.
 *
 * @param subject       objet de la demande
 * @param reservationId réservation concernée, facultative
 */
public record OpenConversationRequest(
        @NotBlank @Size(max = Conversation.SUBJECT_MAX_LENGTH) String subject,
        UUID reservationId) {
}
