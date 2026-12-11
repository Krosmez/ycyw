package com.yourcaryourway.support.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import com.yourcaryourway.support.domain.Message;

/** Message envoyé par WebSocket sur {@code /app/conversations/{id}/messages}. */
public record SendMessageRequest(@NotBlank @Size(max = Message.CONTENT_MAX_LENGTH) String content) {
}
