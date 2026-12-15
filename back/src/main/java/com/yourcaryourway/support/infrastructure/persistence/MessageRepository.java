package com.yourcaryourway.support.infrastructure.persistence;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.yourcaryourway.support.domain.Message;

public interface MessageRepository extends JpaRepository<Message, UUID> {

    /** Historique d'une conversation, dans l'ordre d'envoi. */
    List<Message> findByConversationIdOrderBySentAtAsc(UUID conversationId);
}
