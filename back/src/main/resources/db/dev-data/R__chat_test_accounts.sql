-- DONNÉES DE DÉVELOPPEMENT — jamais chargées en production.
-- Chargé uniquement avec le profil Spring « dev » (voir application-dev.yaml).
--
-- Profils applicatifs des comptes de test du realm Keycloak (infra/keycloak/ycyw-realm.json),
-- nécessaires pour utiliser le tchat en local. Rien d'autre : ni catalogue, ni réservation.
--
-- keycloak_id = identifiant fixé dans le realm (claim « sub » du jeton).
-- id          = identifiant applicatif, référencé par conversation.customer_id / conversation.agent_id.
--
-- Migration répétable (préfixe R__) : Flyway la rejoue si son contenu change.
-- « on conflict do nothing » : la rejouer ne crée pas de doublon.

insert into customer (id, keycloak_id, email, first_name, last_name, preferred_language, created_at)
values ('c0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'client1@ycyw.local', 'Camille', 'Client', 'fr', now()),
       ('c0000000-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'client2@ycyw.local', 'Dominique', 'Client', 'fr', now())
on conflict (keycloak_id) do nothing;

insert into support_agent (id, keycloak_id, display_name)
values ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Alex Agent')
on conflict (keycloak_id) do nothing;
