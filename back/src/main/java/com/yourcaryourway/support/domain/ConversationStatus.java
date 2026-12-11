package com.yourcaryourway.support.domain;

/**
 * Cycle de vie d'une conversation :
 * {@code WAITING} (en file d'attente) → {@code ASSIGNED} (prise en charge par un agent) → {@code CLOSED}.
 * <p>
 * Une conversation peut aussi être close directement depuis la file d'attente.
 */
public enum ConversationStatus {
    WAITING,
    ASSIGNED,
    CLOSED
}
