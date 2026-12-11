package com.yourcaryourway.shared.security;

import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;

import org.springframework.core.convert.converter.Converter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;

/**
 * Traduit les rôles Keycloak du jeton en autorités Spring Security.
 * <p>
 * Keycloak place les rôles du realm dans {@code realm_access.roles}
 * (ex. {@code "support_agent"}) ; Spring Security attend {@code ROLE_SUPPORT_AGENT}.
 * Les rôles inconnus de l'application sont ignorés.
 */
public final class KeycloakRolesConverter implements Converter<Jwt, Collection<GrantedAuthority>> {

    /** Convertisseur complet : rôles + identifiant de l'utilisateur ({@code sub}) comme nom. */
    public static JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(new KeycloakRolesConverter());
        return converter;
    }

    @Override
    public Collection<GrantedAuthority> convert(Jwt jwt) {
        Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
        if (realmAccess == null || !(realmAccess.get("roles") instanceof List<?> keycloakRoles)) {
            return List.of();
        }
        return keycloakRoles.stream()
                .flatMap(keycloakRole -> Arrays.stream(Role.values())
                        .filter(role -> role.keycloakName().equals(keycloakRole)))
                .<GrantedAuthority>map(role -> new SimpleGrantedAuthority(role.authority()))
                .toList();
    }
}
