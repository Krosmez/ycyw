package com.yourcaryourway.shared.error;

/**
 * Erreur métier prévue, avec un code stable.
 * <p>
 * Le code (ex. {@code CONVERSATION_NOT_FOUND}) est renvoyé à l'interface,
 * qui l'utilise pour afficher un message traduit. Le texte de l'exception
 * sert uniquement aux journaux.
 */
public abstract class BusinessException extends RuntimeException {

    private final String code;
    private final ErrorKind kind;

    protected BusinessException(ErrorKind kind, String code, String message) {
        super(message);
        this.kind = kind;
        this.code = code;
    }

    public String code() {
        return code;
    }

    public ErrorKind kind() {
        return kind;
    }

    /** Catégorie de l'erreur, traduite en statut HTTP par {@link ApiExceptionHandler}. */
    public enum ErrorKind {
        /** Les données reçues ne respectent pas une règle (ex. message trop long). */
        INVALID,
        /** La ressource n'existe pas (ou l'utilisateur n'a pas le droit de savoir qu'elle existe). */
        NOT_FOUND,
        /** L'utilisateur est identifié mais n'a pas le droit d'effectuer l'action. */
        FORBIDDEN,
        /** L'action est impossible dans l'état actuel (ex. conversation déjà close). */
        CONFLICT
    }
}
