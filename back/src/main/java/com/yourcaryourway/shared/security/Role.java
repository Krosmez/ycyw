package com.yourcaryourway.shared.security;

/**
 * Rôles applicatifs, définis dans Keycloak (realm « ycyw »).
 */
public enum Role {

    CUSTOMER("customer"),
    SUPPORT_AGENT("support_agent");

    private final String keycloakName;

    Role(String keycloakName) {
        this.keycloakName = keycloakName;
    }

    /** Nom du rôle tel qu'il apparaît dans le jeton Keycloak ({@code realm_access.roles}). */
    public String keycloakName() {
        return keycloakName;
    }

    /** Autorité Spring Security correspondante, utilisable dans {@code hasRole(...)}. */
    public String authority() {
        return "ROLE_" + name();
    }
}
