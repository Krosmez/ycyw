-- Module catalog : pays, villes, agences, catégories de véhicules (ACRISS), tarifs, capacités.

create table country (
    code     char(2)      primary key check (code ~ '^[A-Z]{2}$'),          -- ISO 3166-1 alpha-2
    name     varchar(100) not null,
    currency char(3)      not null check (currency ~ '^[A-Z]{3}$')          -- ISO 4217 (RG-10)
);

create table city (
    id           uuid         primary key,
    country_code char(2)      not null references country (code),
    name         varchar(100) not null,
    constraint uq_city_country_name unique (country_code, name)
);

create table agency (
    id            uuid         primary key,
    city_id       uuid         not null references city (id),
    name          varchar(150) not null,
    address_line  varchar(255) not null,
    postal_code   varchar(20)  not null,
    time_zone     varchar(64)  not null,                                     -- ex. Europe/Paris (RG-02)
    opening_hours jsonb        not null default '{}'::jsonb,                 -- horaires par jour de la semaine
    phone         varchar(30)
);

create index idx_agency_city_id on agency (city_id);

-- Catégorie de véhicule : on réserve une catégorie, pas un véhicule précis (RG-08).
create table vehicle_category (
    acriss_code char(4)      primary key check (acriss_code ~ '^[A-Z]{4}$'),
    label_key   varchar(100) not null,                                       -- clé de traduction du libellé (ENF-I01)
    seats       smallint     not null check (seats > 0)
);

create table tariff (
    id               uuid    primary key,
    agency_id        uuid    not null references agency (id),
    acriss_code      char(4) not null references vehicle_category (acriss_code),
    daily_rate_minor bigint  not null check (daily_rate_minor > 0),          -- montant en centimes
    currency         char(3) not null check (currency ~ '^[A-Z]{3}$'),
    valid_from       date    not null,
    valid_to         date,                                                   -- vide : sans date de fin
    constraint ck_tariff_validity check (valid_to is null or valid_to >= valid_from)
);

-- Recherche du tarif applicable à une agence, une catégorie et une date.
create index idx_tariff_agency_category_validity on tariff (agency_id, acriss_code, valid_from);

-- Nombre de véhicules d'une catégorie disponibles dans une agence (calcul des disponibilités).
create table agency_category_capacity (
    agency_id   uuid    not null references agency (id),
    acriss_code char(4) not null references vehicle_category (acriss_code),
    capacity    integer not null check (capacity >= 0),
    primary key (agency_id, acriss_code)
);
