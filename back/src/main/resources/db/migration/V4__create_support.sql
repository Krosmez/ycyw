-- Module support : agents du service client, conversations et messages du tchat.

create table support_agent (
    id           uuid         primary key,
    keycloak_id  uuid         not null unique,                               -- claim « sub » du jeton
    display_name varchar(100) not null
);

create table conversation (
    id             uuid         primary key,
    customer_id    uuid         not null references customer (id),
    agent_id       uuid         references support_agent (id),               -- vide tant que la conversation est en attente
    reservation_id uuid         references reservation (id),                 -- facultatif : réservation concernée
    subject        varchar(200) not null,
    status         varchar(20)  not null check (status in ('WAITING', 'ASSIGNED', 'CLOSED')),
    created_at     timestamptz  not null,
    assigned_at    timestamptz,
    closed_at      timestamptz,
    version        integer      not null default 0,                          -- verrou optimiste : une seule prise en charge
    constraint ck_conversation_assigned_has_agent check (status <> 'ASSIGNED' or agent_id is not null),
    constraint ck_conversation_closed_has_date check (status <> 'CLOSED' or closed_at is not null)
);

-- File d'attente des agents : de la plus ancienne à la plus récente (US-28).
create index idx_conversation_status_created_at on conversation (status, created_at);
-- Historique d'un client (US-25).
create index idx_conversation_customer_id_created_at on conversation (customer_id, created_at);
-- Conversations prises en charge par un agent.
create index idx_conversation_agent_id on conversation (agent_id);

create table message (
    id              uuid          primary key,
    conversation_id uuid          not null references conversation (id),
    sender_id       uuid          not null,                                  -- customer.id ou support_agent.id selon sender_role
    sender_role     varchar(20)   not null check (sender_role in ('CUSTOMER', 'AGENT')),
    content         varchar(2000) not null,                                  -- texte brut, 2 000 caractères maximum
    sent_at         timestamptz   not null
);

-- Chargement chronologique d'une conversation.
create index idx_message_conversation_id_sent_at on message (conversation_id, sent_at);
