package com.yourcaryourway.support.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/**
 * Conversation entre un client et le service client.
 * <p>
 * Les règles du cycle de vie sont portées par l'entité elle-même :
 * on ne modifie jamais son statut directement, on appelle {@link #assignTo}, {@link #close}…
 */
@Entity
@Table(name = "conversation")
public class Conversation {

    public static final int SUBJECT_MAX_LENGTH = 200;

    @Id
    private UUID id;

    /** Client propriétaire ({@code customer.id}). */
    @Column(name = "customer_id", nullable = false, updatable = false)
    private UUID customerId;

    /** Agent assigné ({@code support_agent.id}) ; vide tant que la conversation est en attente. */
    @Column(name = "agent_id")
    private UUID agentId;

    /** Réservation concernée ({@code reservation.id}), facultative. */
    @Column(name = "reservation_id", updatable = false)
    private UUID reservationId;

    @Column(nullable = false, length = SUBJECT_MAX_LENGTH)
    private String subject;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ConversationStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "assigned_at")
    private Instant assignedAt;

    @Column(name = "closed_at")
    private Instant closedAt;

    /** Verrou optimiste : empêche deux agents de prendre la même conversation en même temps. */
    @Version
    private int version;

    protected Conversation() {
        // requis par JPA
    }

    private Conversation(UUID customerId, String subject, UUID reservationId, Instant now) {
        this.id = UUID.randomUUID();
        this.customerId = Objects.requireNonNull(customerId);
        this.subject = Objects.requireNonNull(subject);
        this.reservationId = reservationId;
        this.status = ConversationStatus.WAITING;
        this.createdAt = now;
    }

    /** Un client ouvre une conversation : elle entre dans la file d'attente des agents. */
    public static Conversation open(UUID customerId, String subject, UUID reservationId, Instant now) {
        return new Conversation(customerId, subject, reservationId, now);
    }

    /** Un agent prend en charge la conversation. Impossible si elle est déjà prise ou close. */
    public void assignTo(UUID agentId, Instant now) {
        switch (status) {
            case CLOSED -> throw ConversationException.closed(id);
            case ASSIGNED -> throw ConversationException.alreadyAssigned(id);
            case WAITING -> {
                this.agentId = Objects.requireNonNull(agentId);
                this.assignedAt = now;
                this.status = ConversationStatus.ASSIGNED;
            }
        }
    }

    /** Le client ou l'agent clôt la conversation. Plus aucun message n'est alors accepté. */
    public void close(Instant now) {
        if (status == ConversationStatus.CLOSED) {
            throw ConversationException.closed(id);
        }
        this.closedAt = now;
        this.status = ConversationStatus.CLOSED;
    }

    /**
     * Un participant écrit un message. Le client peut écrire dès l'ouverture
     * (l'agent lira le message à la prise en charge) ; l'agent, une fois assigné.
     */
    public Message write(UUID senderId, String content, Instant now) {
        if (status == ConversationStatus.CLOSED) {
            throw ConversationException.closed(id);
        }
        SenderRole role = roleOf(senderId);
        return Message.create(id, senderId, role, content, now);
    }

    /**
     * Seuls le client propriétaire et l'agent assigné participent à la conversation (RG-15).
     */
    public boolean isParticipant(UUID userId) {
        return customerId.equals(userId) || (agentId != null && agentId.equals(userId));
    }

    private SenderRole roleOf(UUID userId) {
        if (customerId.equals(userId)) {
            return SenderRole.CUSTOMER;
        }
        if (agentId != null && agentId.equals(userId)) {
            return SenderRole.AGENT;
        }
        throw ConversationException.notFound(id);
    }

    public UUID getId() {
        return id;
    }

    public UUID getCustomerId() {
        return customerId;
    }

    public UUID getAgentId() {
        return agentId;
    }

    public UUID getReservationId() {
        return reservationId;
    }

    public String getSubject() {
        return subject;
    }

    public ConversationStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getAssignedAt() {
        return assignedAt;
    }

    public Instant getClosedAt() {
        return closedAt;
    }
}
