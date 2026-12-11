package com.yourcaryourway;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.docs.Documenter;

/**
 * Vérifie les règles du monolithe modulaire (ADR-01, ADR-03) :
 * pas de dépendance circulaire, et aucun module n'utilise les paquets internes d'un autre.
 * <p>
 * Génère aussi la documentation des modules (diagrammes) dans {@code target/spring-modulith-docs}.
 */
class ModularityTests {

    private final ApplicationModules modules = ApplicationModules.of(YcywBackApplication.class);

    @Test
    void les_modules_respectent_leurs_dependances() {
        modules.verify();
    }

    @Test
    void genere_la_documentation_des_modules() {
        new Documenter(modules).writeDocumentation();
    }
}
