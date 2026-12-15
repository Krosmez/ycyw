-- Modules booking et payment : réservations et paiements.
-- Le prix est recopié dans la réservation au moment de l'achat : un changement de tarif
-- ultérieur ne modifie pas une réservation existante.

create table reservation (
    id                  uuid        primary key,
    reference           varchar(20) not null unique,                         -- référence lisible communiquée au client
    customer_id         uuid        not null references customer (id),
    departure_agency_id uuid        not null references agency (id),
    return_agency_id    uuid        not null references agency (id),
    acriss_code         char(4)     not null references vehicle_category (acriss_code),
    start_at            timestamptz not null,
    end_at              timestamptz not null,
    total_amount_minor  bigint      not null check (total_amount_minor >= 0),
    currency            char(3)     not null check (currency ~ '^[A-Z]{3}$'), -- devise de l'agence de départ (RG-10)
    status              varchar(20) not null check (status in ('PENDING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    version             integer     not null default 0,                      -- verrou optimiste (client et agence)
    created_at          timestamptz not null,
    constraint ck_reservation_period check (end_at > start_at)               -- RG-09
);

-- Calcul des disponibilités lors de la recherche.
create index idx_reservation_availability on reservation (departure_agency_id, acriss_code, start_at, end_at);
-- « Mes réservations ».
create index idx_reservation_customer_id on reservation (customer_id, start_at);

create table payment (
    id             uuid         primary key,
    reservation_id uuid         not null references reservation (id),
    type           varchar(10)  not null check (type in ('CHARGE', 'REFUND')),
    amount_minor   bigint       not null check (amount_minor > 0),
    currency       char(3)      not null check (currency ~ '^[A-Z]{3}$'),
    psp_reference  varchar(255) not null unique,                             -- identifiant Stripe : un webhook reçu deux fois n'est traité qu'une fois
    status         varchar(20)  not null check (status in ('PENDING', 'SUCCEEDED', 'FAILED')),
    created_at     timestamptz  not null
);

create index idx_payment_reservation_id on payment (reservation_id);
