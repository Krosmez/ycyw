package com.yourcaryourway.support.domain;

import java.util.UUID;

import com.yourcaryourway.shared.error.BusinessException;

/**
 * Erreurs métier du tchat. Chaque fabrique correspond à un code d'erreur stable,
 * renvoyé à l'interface.
 */
public final class ConversationException extends BusinessException {

    private ConversationException(ErrorKind kind, String code, String message) {
        super(kind, code, message);
    }

    /**
     * Conversation inexistante, ou dont l'utilisateur n'est pas participant.
     * Les deux cas renvoient la même erreur : un utilisateur ne doit pas pouvoir
     * deviner l'existence des conversations des autres (RG-15).
     */
    public static ConversationException notFound(UUID conversationId) {
        return new ConversationException(ErrorKind.NOT_FOUND, "CONVERSATION_NOT_FOUND",
                "Conversation " + conversationId + " introuvable");
    }

    public static ConversationException alreadyAssigned(UUID conversationId) {
        return new ConversationException(ErrorKind.CONFLICT, "CONVERSATION_ALREADY_ASSIGNED",
                "La conversation " + conversationId + " est déjà prise en charge");
    }

    public static ConversationException closed(UUID conversationId) {
        return new ConversationException(ErrorKind.CONFLICT, "CONVERSATION_CLOSED",
                "La conversation " + conversationId + " est close");
    }

    public static ConversationException roleRequired(String role) {
        return new ConversationException(ErrorKind.FORBIDDEN, "ROLE_REQUIRED",
                "Action réservée au rôle " + role);
    }

    /**
     * Le compte Keycloak est valide, mais aucun profil client ou agent ne lui correspond en base
     * (profil jamais créé, ou compte client supprimé).
     */
    public static ConversationException profileNotFound() {
        return new ConversationException(ErrorKind.FORBIDDEN, "PROFILE_NOT_FOUND",
                "Aucun profil client ou agent n'est associé à ce compte");
    }

    public static ConversationException invalidMessage(String reason) {
        return new ConversationException(ErrorKind.INVALID, "INVALID_MESSAGE", reason);
    }
}
