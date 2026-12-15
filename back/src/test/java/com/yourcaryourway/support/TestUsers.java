package com.yourcaryourway.support;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.yourcaryourway.shared.security.AuthenticatedUser;
import com.yourcaryourway.shared.security.Role;

/**
 * Utilisateurs de test, identiques aux comptes du realm Keycloak local
 * et aux profils de {@code db/dev-data/R__chat_test_accounts.sql}.
 */
public enum TestUsers {

    CLIENT1("11111111-1111-4111-8111-111111111111", "c0000000-0000-4000-8000-000000000001", "Camille Client", Role.CUSTOMER),
    CLIENT2("22222222-2222-4222-8222-222222222222", "c0000000-0000-4000-8000-000000000002", "Dominique Client", Role.CUSTOMER),
    AGENT1("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "a0000000-0000-4000-8000-000000000001", "Alex Agent", Role.SUPPORT_AGENT),
    /** Compte Keycloak valide, mais sans profil client en base. */
    NO_PROFILE("99999999-9999-4999-8999-999999999999", null, "Sans Profil", Role.CUSTOMER);

    private final UUID id;
    private final UUID profileId;
    private final String displayName;
    private final Role role;

    TestUsers(String id, String profileId, String displayName, Role role) {
        this.id = UUID.fromString(id);
        this.profileId = profileId != null ? UUID.fromString(profileId) : null;
        this.displayName = displayName;
        this.role = role;
    }

    /** Identifiant Keycloak (claim « sub »). */
    public UUID id() {
        return id;
    }

    /** Identifiant applicatif en base : customer.id ou support_agent.id. */
    public UUID profileId() {
        return profileId;
    }

    public AuthenticatedUser user() {
        return new AuthenticatedUser(id, displayName, Set.of(role));
    }

    /** Requête HTTP authentifiée comme cet utilisateur (MockMvc). */
    public RequestPostProcessor authentication() {
        return SecurityMockMvcRequestPostProcessors.jwt().jwt(builder -> builder.subject(id.toString()).claim("name", displayName))
                .authorities(new SimpleGrantedAuthority(role.authority()));
    }

    /** Jeton tel que Keycloak le produirait (pour simuler le décodeur dans les tests WebSocket). */
    public Jwt jwt() {
        return Jwt.withTokenValue(token())
                .header("alg", "RS256")
                .subject(id.toString())
                .claim("name", displayName)
                .claim("realm_access", Map.of("roles", List.of(role.keycloakName(), "default-roles-ycyw")))
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }

    /** Valeur de jeton factice, reconnue par le décodeur simulé. */
    public String token() {
        return name().toLowerCase() + "-token";
    }
}
