package com.yourcaryourway.shared.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/** Construction de l'utilisateur connecté à partir de l'authentification Spring Security. */
class AuthenticatedUserTest {

    private static final UUID ID = UUID.fromString("11111111-1111-4111-8111-111111111111");

    @Test
    void un_principal_qui_n_est_pas_un_jeton_keycloak_est_refuse() {
        Principal principal = () -> "anonyme";

        assertThatThrownBy(() -> AuthenticatedUser.from(principal))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void les_roles_connus_sont_retenus_et_les_autres_ignores() {
        Jwt jwt = jwt().claim("name", "Camille Client").build();
        JwtAuthenticationToken token = new JwtAuthenticationToken(jwt, List.of(
                new SimpleGrantedAuthority(Role.CUSTOMER.authority()),
                new SimpleGrantedAuthority("ROLE_INCONNU")));

        AuthenticatedUser user = AuthenticatedUser.from(token);

        assertThat(user.id()).isEqualTo(ID);
        assertThat(user.displayName()).isEqualTo("Camille Client");
        assertThat(user.roles()).containsExactly(Role.CUSTOMER);
        assertThat(user.isCustomer()).isTrue();
        assertThat(user.isSupportAgent()).isFalse();
    }

    @Test
    void sans_claim_name_le_nom_d_utilisateur_keycloak_est_utilise() {
        Jwt jwt = jwt().claim("preferred_username", "alex.agent").build();
        JwtAuthenticationToken token = new JwtAuthenticationToken(jwt, List.of(
                new SimpleGrantedAuthority(Role.SUPPORT_AGENT.authority())));

        AuthenticatedUser user = AuthenticatedUser.from(token);

        assertThat(user.displayName()).isEqualTo("alex.agent");
        assertThat(user.isSupportAgent()).isTrue();
    }

    private static Jwt.Builder jwt() {
        return Jwt.withTokenValue("jeton").header("alg", "none").subject(ID.toString());
    }
}
