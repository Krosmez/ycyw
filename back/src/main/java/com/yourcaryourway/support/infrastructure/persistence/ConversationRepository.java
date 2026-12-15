package com.yourcaryourway.support.infrastructure.persistence;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.yourcaryourway.support.domain.Conversation;
import com.yourcaryourway.support.domain.ConversationStatus;

public interface ConversationRepository extends JpaRepository<Conversation, UUID> {

    /** Conversations d'un client, les plus récentes d'abord. */
    List<Conversation> findByCustomerIdOrderByCreatedAtDesc(UUID customerId);

    /** Conversations prises en charge par un agent, les plus récentes d'abord. */
    List<Conversation> findByAgentIdOrderByCreatedAtDesc(UUID agentId);

    /** File d'attente : les plus anciennes d'abord (US-28). */
    List<Conversation> findByStatusOrderByCreatedAtAsc(ConversationStatus status);
}
