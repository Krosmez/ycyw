import { ConversationStatus, SenderRole } from '../chat.models';

export function statusLabel(status: ConversationStatus): string {
  switch (status) {
    case 'WAITING':
      return $localize`:@@chat.status.waiting:En attente d'un conseiller`;
    case 'ASSIGNED':
      return $localize`:@@chat.status.assigned:Prise en charge`;
    case 'CLOSED':
      return $localize`:@@chat.status.closed:Close`;
  }
}

export function senderLabel(sender: SenderRole, viewer: SenderRole): string {
  if (sender === viewer) {
    return $localize`:@@chat.sender.me:Vous`;
  }
  return sender === 'AGENT'
    ? $localize`:@@chat.sender.agent:Conseiller`
    : $localize`:@@chat.sender.customer:Client`;
}

/** Phrase lue par les lecteurs d'écran à la réception d'un message. */
export function incomingMessageAnnouncement(sender: SenderRole, content: string): string {
  return sender === 'AGENT'
    ? $localize`:@@chat.announce.fromAgent:Nouveau message du conseiller : ${content}:content:`
    : $localize`:@@chat.announce.fromCustomer:Nouveau message du client : ${content}:content:`;
}

/** Phrase lue quand le statut change sans action de la personne (ex. prise en charge par un agent). */
export function statusAnnouncement(status: ConversationStatus): string {
  switch (status) {
    case 'WAITING':
      return $localize`:@@chat.announce.waiting:Votre demande est en attente d'un conseiller.`;
    case 'ASSIGNED':
      return $localize`:@@chat.announce.assigned:Un conseiller a pris en charge la conversation.`;
    case 'CLOSED':
      return $localize`:@@chat.announce.closed:La conversation a été close.`;
  }
}

/** Traduit un code d'erreur du serveur en message compréhensible par l'utilisateur. */
export function errorMessage(code: string | null | undefined): string {
  switch (code) {
    case 'CONVERSATION_NOT_FOUND':
      return $localize`:@@chat.error.notFound:Cette conversation n'existe pas ou ne vous est pas accessible.`;
    case 'CONVERSATION_ALREADY_ASSIGNED':
      return $localize`:@@chat.error.alreadyAssigned:Cette conversation vient d'être prise en charge par un autre conseiller.`;
    case 'CONVERSATION_CLOSED':
      return $localize`:@@chat.error.closed:Cette conversation est close : vous ne pouvez plus y écrire.`;
    case 'VALIDATION_ERROR':
    case 'INVALID_MESSAGE':
      return $localize`:@@chat.error.invalid:Le texte est vide ou trop long.`;
    case 'PROFILE_NOT_FOUND':
      return $localize`:@@chat.error.profile:Votre compte n'est pas encore activé pour le service client.`;
    case 'CONCURRENT_MODIFICATION':
      return $localize`:@@chat.error.concurrent:La conversation a été modifiée entre-temps. Réessayez.`;
    default:
      return $localize`:@@chat.error.unknown:Une erreur est survenue. Réessayez dans quelques instants.`;
  }
}
