package com.yourcaryourway.support.api;

import java.net.URI;
import java.security.Principal;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.yourcaryourway.shared.security.AuthenticatedUser;
import com.yourcaryourway.support.application.ConversationService;
import com.yourcaryourway.support.application.ConversationView;
import com.yourcaryourway.support.application.MessageView;

/**
 * API REST du tchat (spécification technique 5.1).
 * <p>
 * Les messages, eux, sont envoyés par WebSocket ({@link ChatMessageController}) ;
 * l'API REST sert à ouvrir, lister, prendre en charge, clore, et à recharger l'historique.
 */
@RestController
@RequestMapping("/api/v1/conversations")
class ConversationController {

    private final ConversationService service;

    ConversationController(ConversationService service) {
        this.service = service;
    }

    /** Client : ses conversations. Agent : file d'attente + conversations prises en charge. */
    @GetMapping
    List<ConversationView> list(Principal principal) {
        return service.listFor(AuthenticatedUser.from(principal));
    }

    @PostMapping
    ResponseEntity<ConversationView> open(@Valid @RequestBody OpenConversationRequest request, Principal principal) {
        ConversationView created = service.open(AuthenticatedUser.from(principal), request.subject(), request.reservationId());
        return ResponseEntity.created(URI.create("/api/v1/conversations/" + created.id())).body(created);
    }

    @GetMapping("/{id}")
    ConversationView get(@PathVariable UUID id, Principal principal) {
        return service.get(AuthenticatedUser.from(principal), id);
    }

    /** Historique, rechargé à l'ouverture et après une reconnexion du WebSocket. */
    @GetMapping("/{id}/messages")
    List<MessageView> history(@PathVariable UUID id, Principal principal) {
        return service.history(AuthenticatedUser.from(principal), id);
    }

    @PostMapping("/{id}/assignment")
    ConversationView assign(@PathVariable UUID id, Principal principal) {
        return service.assign(AuthenticatedUser.from(principal), id);
    }

    @PostMapping("/{id}/closure")
    ConversationView close(@PathVariable UUID id, Principal principal) {
        return service.close(AuthenticatedUser.from(principal), id);
    }
}
