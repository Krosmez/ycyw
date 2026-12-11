/** Types alignés sur les réponses du serveur (`ConversationView`, `MessageView`, `ConversationTopicEvent`). */

export type ConversationStatus = 'WAITING' | 'ASSIGNED' | 'CLOSED';

export type SenderRole = 'CUSTOMER' | 'AGENT';

export interface Conversation {
  readonly id: string;
  readonly subject: string;
  readonly status: ConversationStatus;
  readonly customerId: string;
  readonly agentId: string | null;
  readonly reservationId: string | null;
  readonly createdAt: string;
  readonly assignedAt: string | null;
  readonly closedAt: string | null;
}

export interface ChatMessage {
  readonly id: string;
  readonly conversationId: string;
  readonly senderId: string;
  readonly senderRole: SenderRole;
  readonly content: string;
  readonly sentAt: string;
}

/** Ce qui arrive sur `/topic/conversations/{id}` : un nouveau message ou un changement de statut. */
export type ConversationTopicEvent =
  | { readonly type: 'MESSAGE'; readonly message: ChatMessage }
  | { readonly type: 'CONVERSATION'; readonly conversation: Conversation };

/** Erreur reçue sur `/user/queue/errors` après un envoi refusé. */
export interface ChatError {
  readonly code: string;
  readonly message: string;
}

/** Limites identiques à celles du serveur (`Conversation.SUBJECT_MAX_LENGTH`, `Message.CONTENT_MAX_LENGTH`). */
export const SUBJECT_MAX_LENGTH = 200;
export const MESSAGE_MAX_LENGTH = 2000;
