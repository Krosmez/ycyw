package com.yourcaryourway.support.api;

import static com.yourcaryourway.support.TestUsers.AGENT1;
import static com.yourcaryourway.support.TestUsers.CLIENT1;
import static com.yourcaryourway.support.TestUsers.CLIENT2;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.BDDMockito.willReturn;
import static org.mockito.BDDMockito.willThrow;

import java.lang.reflect.Type;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.util.MimeTypeUtils;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import com.yourcaryourway.TestcontainersConfiguration;
import com.yourcaryourway.support.TestUsers;
import com.yourcaryourway.support.application.ConversationService;
import com.yourcaryourway.support.application.ConversationView;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Tchat de bout en bout par WebSocket STOMP : vrai serveur, vrais clients STOMP, vraie base.
 * Seul le décodeur de jetons est simulé (pas de Keycloak pendant les tests).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class ChatWebSocketIntegrationTest {

    private static final long TIMEOUT_SECONDS = 5;
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort
    private int port;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Autowired
    private ConversationService conversationService;

    private WebSocketStompClient stompClient;

    @BeforeEach
    void setUp() {
        // Forme willXxx().given(mock) : n'appelle pas le mock pendant la déclaration.
        willThrow(new BadJwtException("jeton inconnu")).given(jwtDecoder).decode(anyString());
        for (TestUsers user : TestUsers.values()) {
            willReturn(user.jwt()).given(jwtDecoder).decode(user.token());
        }
        stompClient = new WebSocketStompClient(new StandardWebSocketClient());
    }

    @AfterEach
    void tearDown() {
        stompClient.stop();
    }

    @Test
    void un_message_envoye_est_enregistre_puis_recu_par_le_client_et_l_agent() throws Exception {
        UUID conversationId = assignedConversation();
        FrameCollector clientInbox = new FrameCollector();
        FrameCollector agentInbox = new FrameCollector();
        StompSession client = connect(CLIENT1, new FrameCollector());
        StompSession agent = connect(AGENT1, new FrameCollector());
        client.subscribe("/topic/conversations/" + conversationId, clientInbox);
        agent.subscribe("/topic/conversations/" + conversationId, agentInbox);
        waitForSubscriptions();

        send(client, conversationId, "{\"content\": \"Bonjour, ma voiture n'est pas prête\"}");

        for (FrameCollector inbox : new FrameCollector[] {clientInbox, agentInbox}) {
            JsonNode event = inbox.next();
            assertThat(event.get("type").asString()).isEqualTo("MESSAGE");
            assertThat(event.at("/message/content").asString()).isEqualTo("Bonjour, ma voiture n'est pas prête");
            assertThat(event.at("/message/senderRole").asString()).isEqualTo("CUSTOMER");
        }
        assertThat(conversationService.history(CLIENT1.user(), conversationId))
                .extracting(message -> message.content())
                .containsExactly("Bonjour, ma voiture n'est pas prête");
    }

    @Test
    void la_prise_en_charge_est_diffusee_au_client_et_a_la_file_d_attente() throws Exception {
        ConversationView conversation = conversationService.open(CLIENT1.user(), "Franchise", null);
        FrameCollector clientInbox = new FrameCollector();
        FrameCollector queue = new FrameCollector();
        connect(CLIENT1, new FrameCollector()).subscribe("/topic/conversations/" + conversation.id(), clientInbox);
        connect(AGENT1, new FrameCollector()).subscribe("/topic/support/queue", queue);
        waitForSubscriptions();

        conversationService.assign(AGENT1.user(), conversation.id());

        JsonNode statusEvent = clientInbox.next();
        assertThat(statusEvent.get("type").asString()).isEqualTo("CONVERSATION");
        assertThat(statusEvent.at("/conversation/status").asString()).isEqualTo("ASSIGNED");
        assertThat(queue.next().get("status").asString()).isEqualTo("ASSIGNED");
    }

    @Test
    void la_connexion_sans_jeton_valide_est_refusee() {
        StompHeaders headers = new StompHeaders();
        headers.add("Authorization", "Bearer jeton-invalide");

        assertThatThrownBy(() -> stompClient
                .connectAsync(url(), new WebSocketHttpHeaders(), headers, new FrameCollector())
                .get(TIMEOUT_SECONDS, TimeUnit.SECONDS))
                .isNotNull();
    }

    @Test
    void un_client_ne_peut_pas_s_abonner_a_la_conversation_d_un_autre() throws Exception {
        UUID conversationId = assignedConversation();
        FrameCollector errors = new FrameCollector();
        StompSession intruder = connect(CLIENT2, errors);

        intruder.subscribe("/topic/conversations/" + conversationId, new FrameCollector());

        assertThat(errors.nextErrorMessage()).contains("Abonnement refusé");
    }

    @Test
    void un_client_ne_peut_pas_suivre_la_file_d_attente_des_agents() throws Exception {
        FrameCollector errors = new FrameCollector();
        StompSession client = connect(CLIENT1, errors);

        client.subscribe("/topic/support/queue", new FrameCollector());

        assertThat(errors.nextErrorMessage()).contains("réservée aux agents");
    }

    @Test
    void un_message_trop_long_est_refuse_et_seul_l_expediteur_est_prevenu() throws Exception {
        UUID conversationId = assignedConversation();
        FrameCollector errors = new FrameCollector();
        FrameCollector topic = new FrameCollector();
        StompSession client = connect(CLIENT1, new FrameCollector());
        client.subscribe("/user/queue/errors", errors);
        client.subscribe("/topic/conversations/" + conversationId, topic);
        waitForSubscriptions();

        send(client, conversationId, "{\"content\": \"" + "a".repeat(2001) + "\"}");

        assertThat(errors.next().get("code").asString()).isEqualTo("VALIDATION_ERROR");
        assertThat(topic.frames.poll(1, TimeUnit.SECONDS)).as("rien n'est diffusé").isNull();
        assertThat(conversationService.history(CLIENT1.user(), conversationId)).isEmpty();
    }

    // --- outils de test ---

    private UUID assignedConversation() {
        ConversationView conversation = conversationService.open(CLIENT1.user(), "Question", null);
        conversationService.assign(AGENT1.user(), conversation.id());
        return conversation.id();
    }

    private StompSession connect(TestUsers user, FrameCollector sessionHandler) throws Exception {
        StompHeaders headers = new StompHeaders();
        headers.add("Authorization", "Bearer " + user.token());
        return stompClient.connectAsync(url(), new WebSocketHttpHeaders(), headers, sessionHandler)
                .get(TIMEOUT_SECONDS, TimeUnit.SECONDS);
    }

    private void send(StompSession session, UUID conversationId, String json) {
        StompHeaders headers = new StompHeaders();
        headers.setDestination("/app/conversations/" + conversationId + "/messages");
        headers.setContentType(MimeTypeUtils.APPLICATION_JSON);
        session.send(headers, json.getBytes(StandardCharsets.UTF_8));
    }

    /** STOMP ne confirme pas les abonnements : on laisse au serveur le temps de les enregistrer. */
    private static void waitForSubscriptions() throws InterruptedException {
        Thread.sleep(300);
    }

    private String url() {
        return "ws://localhost:" + port + "/ws";
    }

    /** Collecte les trames reçues (messages d'un abonnement, ou trames ERROR de la session). */
    private static class FrameCollector extends StompSessionHandlerAdapter implements StompFrameHandler {

        private final BlockingQueue<String> frames = new LinkedBlockingQueue<>();
        private final BlockingQueue<String> errorMessages = new LinkedBlockingQueue<>();

        @Override
        public Type getPayloadType(StompHeaders headers) {
            return byte[].class;
        }

        @Override
        public void handleFrame(StompHeaders headers, Object payload) {
            if (payload == null) {
                // Trame ERROR sans corps : le motif du refus est dans l'en-tête « message ».
                errorMessages.add(String.valueOf(headers.getFirst("message")));
                return;
            }
            frames.add(new String((byte[]) payload, StandardCharsets.UTF_8));
        }

        @Override
        public void handleException(StompSession session, StompCommand command, StompHeaders headers,
                byte[] payload, Throwable exception) {
            errorMessages.add(String.valueOf(exception.getMessage()));
        }

        @Override
        public void handleTransportError(StompSession session, Throwable exception) {
            errorMessages.add(String.valueOf(exception.getMessage()));
        }

        JsonNode next() throws InterruptedException {
            String frame = frames.poll(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            assertThat(frame).as("trame reçue dans les %s s", TIMEOUT_SECONDS).isNotNull();
            return JSON.readTree(frame);
        }

        /** Motif de la trame ERROR envoyée par le serveur à la session. */
        String nextErrorMessage() throws InterruptedException {
            String error = errorMessages.poll(TIMEOUT_SECONDS, TimeUnit.SECONDS);
            assertThat(error).as("trame ERROR reçue dans les %s s", TIMEOUT_SECONDS).isNotNull();
            return error;
        }
    }
}
