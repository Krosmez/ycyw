package com.yourcaryourway.shared.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

/** Traduction des rôles Keycloak en autorités Spring Security. */
class KeycloakRolesConverterTest {

    private final KeycloakRolesConverter converter = new KeycloakRolesConverter();

    @Test
    void les_roles_du_realm_sont_traduits_et_les_roles_inconnus_ignores() {
        Jwt jwt = jwt().claim("realm_access",
                Map.of("roles", List.of("support_agent", "default-roles-ycyw"))).build();

        assertThat(converter.convert(jwt))
                .extracting(GrantedAuthority::getAuthority)
                .containsExactly("ROLE_SUPPORT_AGENT");
    }

    @Test
    void sans_claim_realm_access_aucune_autorite() {
        assertThat(converter.convert(jwt().claim("name", "Sans rôle").build())).isEmpty();
    }

    @Test
    void des_roles_mal_formes_ne_donnent_aucune_autorite() {
        Jwt jwt = jwt().claim("realm_access", Map.of("roles", "customer")).build();

        assertThat(converter.convert(jwt)).isEmpty();
    }

    private static Jwt.Builder jwt() {
        return Jwt.withTokenValue("jeton").header("alg", "none").subject("sujet");
    }
}
