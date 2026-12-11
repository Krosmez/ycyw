package com.yourcaryourway.support.api;

import java.security.Principal;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.support.MethodArgumentNotValidException;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.stereotype.Controller;

import com.yourcaryourway.shared.error.BusinessException;
import com.yourcaryourway.shared.security.AuthenticatedUser;
import com.yourcaryourway.support.application.ConversationService;

/**
 * Réception des messages envoyés par WebSocket.
 * <p>
 * Le message est enregistré puis diffusé sur {@code /topic/conversations/{id}}.
 * En cas d'erreur, seul l'expéditeur est prévenu, sur {@code /user/queue/errors}.
 */
@Controller
class ChatMessageController {

    private final ConversationService service;

    ChatMessageController(ConversationService service) {
        this.service = service;
    }

    @MessageMapping("/conversations/{conversationId}/messages")
    void send(@DestinationVariable UUID conversationId, @Valid @Payload SendMessageRequest request, Principal principal) {
        service.postMessage(AuthenticatedUser.from(principal), conversationId, request.content());
    }

    @MessageExceptionHandler
    @SendToUser(destinations = "/queue/errors", broadcast = false)
    ChatError handle(BusinessException exception) {
        return new ChatError(exception.code(), exception.getMessage());
    }

    @MessageExceptionHandler
    @SendToUser(destinations = "/queue/errors", broadcast = false)
    ChatError handle(MethodArgumentNotValidException exception) {
        return new ChatError("VALIDATION_ERROR", "Message vide ou trop long");
    }

    /** Erreur envoyée à l'expéditeur seul. */
    record ChatError(String code, String message) {
    }
}
