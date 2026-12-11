-- Module customer : profil client.
-- L'identifiant de connexion et le mot de passe sont dans Keycloak ; la base ne stocke aucun mot de passe.
-- Suppression de compte = anonymisation (RG-12) : les champs personnels sont vidés, deleted_at est renseigné,
-- la ligne reste pour les réservations et paiements conservés (obligations comptables).

create table customer (
    id                 uuid         primary key,
    keycloak_id        uuid         not null unique,                         -- claim « sub » du jeton
    email              varchar(254) unique,
    first_name         varchar(100),
    last_name          varchar(100),
    birth_date         date,
    address            jsonb,                                                -- adresse postale
    driver_license     jsonb,                                                -- numéro, pays de délivrance, date
    preferred_language varchar(5)   not null default 'fr' check (preferred_language in ('fr', 'en', 'de', 'es', 'it')),
    created_at         timestamptz  not null,
    deleted_at         timestamptz,
    -- Un compte actif a toujours une adresse e-mail ; un compte anonymisé n'en a plus.
    constraint ck_customer_email_unless_deleted check (deleted_at is not null or email is not null)
);
