package com.yourcaryourway.support.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.yourcaryourway.support.application.ConversationService;
import com.yourcaryourway.support.domain.ConversationException;

/** Erreurs métier renvoyées à l'expéditeur d'un message WebSocket. */
class ChatMessageControllerTest {

    private final ChatMessageController controller = new ChatMessageController(mock(ConversationService.class));

    @Test
    void une_erreur_metier_est_renvoyee_avec_son_code() {
        UUID conversationId = UUID.randomUUID();

        ChatMessageController.ChatError error = controller.handle(ConversationException.closed(conversationId));

        assertThat(error.code()).isEqualTo("CONVERSATION_CLOSED");
        assertThat(error.message()).contains(conversationId.toString());
    }
}
