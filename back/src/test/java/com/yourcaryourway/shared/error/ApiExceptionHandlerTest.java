package com.yourcaryourway.shared.error;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;

/** Traduction des erreurs en réponses « Problem Details », sans démarrer Spring. */
class ApiExceptionHandlerTest {

    private final ApiExceptionHandler handler = new ApiExceptionHandler();

    @Test
    void chaque_categorie_d_erreur_metier_a_son_statut_http() {
        assertStatus(BusinessException.ErrorKind.INVALID, HttpStatus.BAD_REQUEST);
        assertStatus(BusinessException.ErrorKind.NOT_FOUND, HttpStatus.NOT_FOUND);
        assertStatus(BusinessException.ErrorKind.FORBIDDEN, HttpStatus.FORBIDDEN);
        assertStatus(BusinessException.ErrorKind.CONFLICT, HttpStatus.CONFLICT);
    }

    @Test
    void une_modification_concurrente_renvoie_un_conflit() {
        ProblemDetail problem = handler.handleConcurrentModification(
                new OptimisticLockingFailureException("version obsolète"));

        assertThat(problem.getStatus()).isEqualTo(HttpStatus.CONFLICT.value());
        assertThat(problem.getProperties()).containsEntry("code", "CONCURRENT_MODIFICATION");
    }

    private void assertStatus(BusinessException.ErrorKind kind, HttpStatus expected) {
        ProblemDetail problem = handler.handleBusinessException(new TestException(kind));

        assertThat(problem.getStatus()).isEqualTo(expected.value());
        assertThat(problem.getDetail()).isEqualTo("détail");
        assertThat(problem.getProperties()).containsEntry("code", "TEST_" + kind);
    }

    private static final class TestException extends BusinessException {
        TestException(ErrorKind kind) {
            super(kind, "TEST_" + kind, "détail");
        }
    }
}
