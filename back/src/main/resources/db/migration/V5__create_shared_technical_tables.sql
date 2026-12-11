-- Module shared : tables techniques.

-- Valeurs des règles de gestion réglables sans nouvelle version (RG-13).
-- Si une clé est absente, l'application applique la valeur par défaut de sa configuration.
-- Clés prévues : booking.modification.min-hours-before-start (RG-01), booking.cancellation.full-refund-min-days (RG-03),
-- booking.cancellation.late-refund-percent (RG-04), payment.checkout.expiration-minutes, support.message.max-length.
create table business_rule_setting (
    key         varchar(100) primary key,
    value       varchar(255) not null,
    description varchar(255),
    updated_at  timestamptz  not null
);

-- Journal des créations, modifications et suppressions (ENF-API05), y compris des paramètres de règles.
create table audit_log (
    id          bigint       generated always as identity primary key,
    occurred_at timestamptz  not null,
    actor_type  varchar(20)  not null check (actor_type in ('CUSTOMER', 'AGENT', 'AGENCY_APP', 'SYSTEM')),
    actor_id    varchar(100),
    action      varchar(10)  not null check (action in ('CREATE', 'UPDATE', 'DELETE')),
    entity_type varchar(50)  not null,
    entity_id   varchar(100) not null,
    changes     jsonb                                                        -- valeurs avant / après
);

create index idx_audit_log_entity on audit_log (entity_type, entity_id);
-- Purge des entrées anciennes.
create index idx_audit_log_occurred_at on audit_log (occurred_at);

-- Événements entre modules en attente de traitement : republiés en cas d'échec.
-- Schéma officiel de Spring Modulith 2.2 (spring-modulith-events-jdbc, schemas/v2/schema-postgresql.sql).
create table event_publication (
    id                     uuid                     not null primary key,
    listener_id            text                     not null,
    event_type             text                     not null,
    serialized_event       text                     not null,
    publication_date       timestamp with time zone not null,
    completion_date        timestamp with time zone,
    status                 text,
    completion_attempts    int,
    last_resubmission_date timestamp with time zone
);

create index event_publication_serialized_event_hash_idx on event_publication using hash (serialized_event);
create index event_publication_by_completion_date_idx on event_publication (completion_date);
