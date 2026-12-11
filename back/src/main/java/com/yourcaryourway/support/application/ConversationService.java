package com.yourcaryourway.support.application;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.yourcaryourway.customer.CustomerDirectory;
import com.yourcaryourway.shared.security.AuthenticatedUser;
import com.yourcaryourway.support.application.ChatEvents.ConversationChanged;
import com.yourcaryourway.support.application.ChatEvents.MessagePosted;
import com.yourcaryourway.support.domain.Conversation;
import com.yourcaryourway.support.domain.ConversationException;
import com.yourcaryourway.support.domain.ConversationStatus;
import com.yourcaryourway.support.domain.Message;
import com.yourcaryourway.support.domain.SupportAgent;
import com.yourcaryourway.support.infrastructure.persistence.ConversationRepository;
import com.yourcaryourway.support.infrastructure.persistence.MessageRepository;
import com.yourcaryourway.support.infrastructure.persistence.SupportAgentRepository;

/**
 * Cas d'usage du tchat. Point d'entrée unique, appelé par l'API REST et par le WebSocket :
 * les droits d'accès sont donc vérifiés au même endroit quel que soit le canal.
 * <p>
 * L'utilisateur connecté est identifié par son identifiant Keycloak ; la base, elle, référence
 * le client ({@code customer.id}) ou l'agent ({@code support_agent.id}). La traduction est faite
 * ici, par {@link #participantIdOf(AuthenticatedUser)}.
 */
@Service
@Transactional
public class ConversationService {

    private final ConversationRepository conversations;
    private final MessageRepository messages;
    private final SupportAgentRepository agents;
    private final CustomerDirectory customers;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    public ConversationService(ConversationRepository conversations, MessageRepository messages,
            SupportAgentRepository agents, CustomerDirectory customers,
            ApplicationEventPublisher events, Clock clock) {
        this.conversations = conversations;
        this.messages = messages;
        this.agents = agents;
        this.customers = customers;
        this.events = events;
        this.clock = clock;
    }

    /**
     * Client : ses conversations.
     * Agent : la file d'attente (plus anciennes d'abord), puis les conversations qu'il a prises en charge.
     */
    @Transactional(readOnly = true)
    public List<ConversationView> listFor(AuthenticatedUser user) {
        List<Conversation> result = new ArrayList<>();
        if (user.isSupportAgent()) {
            result.addAll(conversations.findByStatusOrderByCreatedAtAsc(ConversationStatus.WAITING));
            result.addAll(conversations.findByAgentIdOrderByCreatedAtDesc(requireAgentId(user)));
        } else if (user.isCustomer()) {
            result.addAll(conversations.findByCustomerIdOrderByCreatedAtDesc(requireCustomerId(user)));
        }
        return result.stream().map(ConversationView::of).toList();
    }

    public ConversationView open(AuthenticatedUser user, String subject, UUID reservationId) {
        if (!user.isCustomer()) {
            throw ConversationException.roleRequired("customer");
        }
        Conversation conversation = conversations.save(
                Conversation.open(requireCustomerId(user), subject.strip(), reservationId, clock.instant()));
        return publishChange(conversation);
    }

    @Transactional(readOnly = true)
    public ConversationView get(AuthenticatedUser user, UUID conversationId) {
        return ConversationView.of(findAsParticipant(user, conversationId));
    }

    @Transactional(readOnly = true)
    public List<MessageView> history(AuthenticatedUser user, UUID conversationId) {
        findAsParticipant(user, conversationId);
        return messages.findByConversationIdOrderBySentAtAsc(conversationId).stream()
                .map(MessageView::of)
                .toList();
    }

    public ConversationView assign(AuthenticatedUser user, UUID conversationId) {
        if (!user.isSupportAgent()) {
            throw ConversationException.roleRequired("support_agent");
        }
        UUID agentId = requireAgentId(user);
        Conversation conversation = conversations.findById(conversationId)
                .orElseThrow(() -> ConversationException.notFound(conversationId));
        conversation.assignTo(agentId, clock.instant());
        // flush : le contrôle de version (deux agents en même temps) est fait ici, pas au commit.
        conversations.saveAndFlush(conversation);
        return publishChange(conversation);
    }

    public ConversationView close(AuthenticatedUser user, UUID conversationId) {
        Conversation conversation = findAsParticipant(user, conversationId);
        conversation.close(clock.instant());
        return publishChange(conversation);
    }

    /** Enregistre le message, puis le fait diffuser aux participants (après validation de la transaction). */
    public MessageView postMessage(AuthenticatedUser user, UUID conversationId, String content) {
        UUID senderId = participantIdOf(user);
        Conversation conversation = findAsParticipant(senderId, conversationId);
        Message message = messages.save(conversation.write(senderId, content, clock.instant()));
        MessageView view = MessageView.of(message);
        events.publishEvent(new MessagePosted(view));
        return view;
    }

    /** Utilisé à l'abonnement WebSocket : seuls les participants reçoivent les messages (RG-15). */
    @Transactional(readOnly = true)
    public boolean isParticipant(AuthenticatedUser user, UUID conversationId) {
        Optional<UUID> participantId = findParticipantId(user);
        return participantId.isPresent() && conversations.findById(conversationId)
                .map(conversation -> conversation.isParticipant(participantId.get()))
                .orElse(false);
    }

    // --- identité : compte Keycloak → client ou agent en base ---

    private UUID participantIdOf(AuthenticatedUser user) {
        return findParticipantId(user).orElseThrow(ConversationException::profileNotFound);
    }

    private Optional<UUID> findParticipantId(AuthenticatedUser user) {
        if (user.isSupportAgent()) {
            return agents.findByKeycloakId(user.id()).map(SupportAgent::getId);
        }
        if (user.isCustomer()) {
            return customers.findIdByKeycloakId(user.id());
        }
        return Optional.empty();
    }

    private UUID requireCustomerId(AuthenticatedUser user) {
        return customers.findIdByKeycloakId(user.id()).orElseThrow(ConversationException::profileNotFound);
    }

    private UUID requireAgentId(AuthenticatedUser user) {
        return agents.findByKeycloakId(user.id()).map(SupportAgent::getId)
                .orElseThrow(ConversationException::profileNotFound);
    }

    private Conversation findAsParticipant(AuthenticatedUser user, UUID conversationId) {
        return findAsParticipant(participantIdOf(user), conversationId);
    }

    private Conversation findAsParticipant(UUID participantId, UUID conversationId) {
        return conversations.findById(conversationId)
                .filter(conversation -> conversation.isParticipant(participantId))
                .orElseThrow(() -> ConversationException.notFound(conversationId));
    }

    private ConversationView publishChange(Conversation conversation) {
        ConversationView view = ConversationView.of(conversation);
        events.publishEvent(new ConversationChanged(view));
        return view;
    }
}
