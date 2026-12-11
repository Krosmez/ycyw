package com.yourcaryourway.support.domain;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Message d'une conversation. Un message n'est jamais modifié après son envoi.
 * <p>
 * Il est créé uniquement par {@link Conversation#write}, qui vérifie que l'auteur
 * participe à la conversation et que celle-ci n'est pas close.
 */
@Entity
@Table(name = "message")
public class Message {

    /** Longueur maximale d'un message (spécification technique 5.2). */
    public static final int CONTENT_MAX_LENGTH = 2000;

    @Id
    private UUID id;

    @Column(name = "conversation_id", nullable = false, updatable = false)
    private UUID conversationId;

    @Column(name = "sender_id", nullable = false, updatable = false)
    private UUID senderId;

    @Enumerated(EnumType.STRING)
    @Column(name = "sender_role", nullable = false, updatable = false)
    private SenderRole senderRole;

    /** Texte brut : l'interface l'affiche échappé, jamais comme du HTML. */
    @Column(nullable = false, updatable = false, length = CONTENT_MAX_LENGTH)
    private String content;

    @Column(name = "sent_at", nullable = false, updatable = false)
    private Instant sentAt;

    protected Message() {
        // requis par JPA
    }

    static Message create(UUID conversationId, UUID senderId, SenderRole senderRole, String content, Instant now) {
        if (content == null || content.isBlank()) {
            throw ConversationException.invalidMessage("Le message est vide");
        }
        if (content.length() > CONTENT_MAX_LENGTH) {
            throw ConversationException.invalidMessage(
                    "Le message dépasse " + CONTENT_MAX_LENGTH + " caractères");
        }
        Message message = new Message();
        message.id = UUID.randomUUID();
        message.conversationId = conversationId;
        message.senderId = senderId;
        message.senderRole = senderRole;
        message.content = content.strip();
        message.sentAt = now;
        return message;
    }

    public UUID getId() {
        return id;
    }

    public UUID getConversationId() {
        return conversationId;
    }

    public UUID getSenderId() {
        return senderId;
    }

    public SenderRole getSenderRole() {
        return senderRole;
    }

    public String getContent() {
        return content;
    }

    public Instant getSentAt() {
        return sentAt;
    }
}
