package com.yourcaryourway.shared.security;

import java.security.Principal;
import java.util.EnumSet;
import java.util.Set;
import java.util.UUID;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/**
 * Utilisateur connecté, extrait du jeton Keycloak.
 * <p>
 * Le code métier manipule cet objet plutôt que le jeton lui-même :
 * il ne dépend ainsi ni de Keycloak ni de Spring Security.
 *
 * @param id          identifiant Keycloak de l'utilisateur (claim {@code sub})
 * @param displayName nom affichable (claim {@code name})
 * @param roles       rôles applicatifs
 */
public record AuthenticatedUser(UUID id, String displayName, Set<Role> roles) {

    public boolean isCustomer() {
        return roles.contains(Role.CUSTOMER);
    }

    public boolean isSupportAgent() {
        return roles.contains(Role.SUPPORT_AGENT);
    }

    /**
     * Construit l'utilisateur à partir de l'authentification Spring Security
     * (requête HTTP ou session WebSocket).
     */
    public static AuthenticatedUser from(Principal principal) {
        if (!(principal instanceof JwtAuthenticationToken token)) {
            throw new IllegalStateException("Utilisateur non authentifié par un jeton Keycloak");
        }
        Jwt jwt = token.getToken();
        Set<Role> roles = EnumSet.noneOf(Role.class);
        for (GrantedAuthority authority : token.getAuthorities()) {
            for (Role role : Role.values()) {
                if (role.authority().equals(authority.getAuthority())) {
                    roles.add(role);
                }
            }
        }
        String name = jwt.getClaimAsString("name");
        return new AuthenticatedUser(
                UUID.fromString(jwt.getSubject()),
                name != null ? name : jwt.getClaimAsString("preferred_username"),
                Set.copyOf(roles));
    }
}
