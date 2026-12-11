package com.yourcaryourway.shared.time;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Horloge de l'application, en UTC.
 * <p>
 * Le code lit l'heure via ce bean plutôt que via {@code Instant.now()} :
 * les tests peuvent ainsi fixer l'heure.
 */
@Configuration(proxyBeanMethods = false)
public class ClockConfig {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
