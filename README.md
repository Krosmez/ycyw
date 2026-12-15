# Your Car Your Way — Preuve de concept du tchat

Preuve de concept (PoC) du tchat entre les clients et le service client de Your Car Your Way :
un client ouvre une conversation, un agent la prend en charge, et les deux échangent des messages en temps réel.

## Sommaire

1. [Prérequis](#1-prérequis)
2. [Démarrer l'infrastructure](#2-démarrer-linfrastructure)
3. [Comptes de test](#3-comptes-de-test)
4. [Serveur (back)](#4-serveur-back)
5. [Interface (front)](#5-interface-front)
6. [Organisation du dépôt](#6-organisation-du-dépôt)
7. [Versions](#7-versions)

## 1. Prérequis

Installer ces outils avant de cloner le projet :

| Outil          | Version                                           | Vérifier avec            |
| -------------- | ------------------------------------------------- | ------------------------ |
| Git            | récente                                           | `git --version`          |
| JDK            | **25** (LTS)                                      | `java -version`          |
| Node.js        | **26** (LTS)                                      | `node -v`                |
| Docker Desktop | récente, **démarré**                              | `docker compose version` |
| IDE            | IntelliJ IDEA (back), VS Code ou WebStorm (front) | -                        |

**Pas** besoin d'installer Maven ni Angular CLI : le projet utilise le _Maven Wrapper_ (`./mvnw`) et la CLI Angular installée localement dans `front/` (`npx ng`).

## 2. Démarrer l'infrastructure

Attention : les valeurs par défaut suffisent en local. Pour changer un port ou un mot de passe, copier `.env.example` en `.env` et modifier-le (le fichier `.env` n'est jamais versionné).

L'infrastructure (base de données et serveur d'identification) tourne dans Docker :

```bash
git clone https://github.com/Krosmez/ycyw.git
cd ycyw
docker compose up -d --wait
```

`--wait` rend la main quand tous les services sont prêts (environ 30 secondes au premier démarrage, le temps de télécharger les images).

| Service    | Rôle                                             | Adresse                                                                 |
| ---------- | ------------------------------------------------ | ----------------------------------------------------------------------- |
| PostgreSQL | Base de données (conversations, messages)        | `localhost:5432`, base `ycyw`, utilisateur `ycyw` / mot de passe `ycyw` |
| Keycloak   | Identification des utilisateurs (OpenID Connect) | http://localhost:8180 — console d'administration : `admin` / `admin`    |

Commandes utiles :

| Besoin                                    | Commande                          |
| ----------------------------------------- | --------------------------------- |
| Voir l'état des services                  | `docker compose ps`               |
| Lire les journaux de Keycloak             | `docker compose logs -f keycloak` |
| Arrêter (les données sont conservées)     | `docker compose down`             |
| Tout remettre à zéro (**efface la base**) | `docker compose down -v`          |

## 3. Comptes de test

Attention : Ces comptes n'existent que dans l'environnement local.

Le _realm_ Keycloak `ycyw` est importé automatiquement au démarrage depuis [infra/keycloak/ycyw-realm.json](infra/keycloak/ycyw-realm.json).

| Identifiant | Mot de passe | Rôle            | Identifiant technique (`sub` du jeton) | Usage                                                                         |
| ----------- | ------------ | --------------- | -------------------------------------- | ----------------------------------------------------------------------------- |
| `client1`   | `client1`    | `customer`      | `11111111-1111-4111-8111-111111111111` | Client qui ouvre une conversation                                             |
| `client2`   | `client2`    | `customer`      | `22222222-2222-4222-8222-222222222222` | Second client, pour vérifier qu'il ne voit pas les conversations de `client1` |
| `agent1`    | `agent1`     | `support_agent` | `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa` | Agent du service client                                                       |

L'identifiant technique est fixé dans le fichier du _realm_ : il reste le même après chaque redémarrage de Keycloak.

Chaque compte Keycloak est relié à un **profil en base** par la colonne `keycloak_id` : une ligne de `customer` pour un client, une ligne de `support_agent` pour un agent. Ce sont ces profils, et non les comptes Keycloak, que référencent les conversations et les messages. Les profils des trois comptes de test sont créés au démarrage du serveur :

| Compte    | Table           | `id` en base                           |
| --------- | --------------- | -------------------------------------- |
| `client1` | `customer`      | `c0000000-0000-4000-8000-000000000001` |
| `client2` | `customer`      | `c0000000-0000-4000-8000-000000000002` |
| `agent1`  | `support_agent` | `a0000000-0000-4000-8000-000000000001` |

Un compte ajouté dans Keycloak sans profil en base est refusé par le tchat (erreur `403`, code `PROFILE_NOT_FOUND`).

## 4. Serveur (back)

### 4.1 Démarrer le serveur

L'infrastructure doit être démarrée. Puis, depuis le dossier `back/` :

```bash
./mvnw spring-boot:run        # Windows (cmd / PowerShell) : mvnw.cmd spring-boot:run
```

Au premier lancement, Flyway crée les tables dans PostgreSQL. Le serveur est prêt quand le journal affiche `Started YcywBackApplication`.

| Adresse                               | Contenu                                           |
| ------------------------------------- | ------------------------------------------------- |
| http://localhost:8080/actuator/health | État du serveur (`UP`)                            |
| http://localhost:8080/swagger-ui.html | Documentation interactive de l'API REST (OpenAPI) |
| `ws://localhost:8080/ws`              | WebSocket STOMP du tchat                          |

Toutes les valeurs de [application.yaml](back/src/main/resources/application.yaml) ont une valeur par défaut adaptée au poste local, modifiable par variable d'environnement (`DB_HOST`, `KEYCLOAK_ISSUER_URI`, `CORS_ALLOWED_ORIGINS`…).

### 4.2 Lancer les tests

```bash
./mvnw test
```

Docker doit être démarré : les tests d'intégration lancent leur propre PostgreSQL jetable (Testcontainers). Ils n'ont pas besoin de Keycloak : les jetons sont simulés.

| Classe de test                   | Ce qu'elle vérifie                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| `ConversationTest`               | Règles métier de la conversation, sans Spring ni base (rapide)                                      |
| `ConversationApiIntegrationTest` | API REST : droits par rôle, codes d'erreur, cycle ouverture → prise en charge → clôture             |
| `ChatWebSocketIntegrationTest`   | WebSocket de bout en bout : jeton à la connexion, abonnements refusés, message enregistré puis reçu |
| `ModularityTests`                | Règles entre modules (Spring Modulith) ; génère des diagrammes dans `target/spring-modulith-docs`   |
| `DevDataProfileTest`             | Les comptes de test sont chargés avec le profil `dev`, et jamais avec le profil `prod`              |

### 4.3 Organisation du code

Le serveur est un **monolithe modulaire** : un seul déploiement, découpé en modules métier indépendants. Chaque dossier directement sous `com.yourcaryourway` est un module.

```
back/src/main/java/com/yourcaryourway/
├── YcywBackApplication.java     point d'entrée
├── shared/                      module transverse, utilisable par tous
│   ├── security/                vérification des jetons Keycloak, rôles, CORS
│   ├── error/                   format des erreurs (Problem Details + code stable)
│   └── time/                    horloge (remplaçable dans les tests)
├── customer/                    module client (PoC : lecture seule)
│   ├── CustomerDirectory.java   interface publique : retrouver un client à partir de son compte Keycloak
│   ├── domain/                  entité Customer
│   └── infrastructure/          accès à la table customer
└── support/                     module du tchat
    ├── api/                     points d'entrée : REST (ConversationController), WebSocket (ChatMessageController)
    ├── application/             cas d'usage et droits d'accès (ConversationService)
    ├── domain/                  entités et règles métier (Conversation, Message, SupportAgent)
    └── infrastructure/          base de données (persistence/), configuration et sécurité STOMP (websocket/)
```

Règles à respecter (vérifiées par `ModularityTests`) :

- un module n'utilise **jamais** les sous-dossiers d'un autre module : seulement son interface publique, à la racine du module (ex. `CustomerDirectory`). `shared` est ouvert à tous ;
- `support` ne peut dépendre que de `shared` et `customer` (déclaré dans `support/package-info.java`) ;
- les règles métier vont dans `domain/` : on ne change pas un statut à la main, on appelle `conversation.assignTo(...)`, `conversation.close(...)`.

### 4.4 Base de données

Le schéma est géré **uniquement** par Flyway : Hibernate vérifie au démarrage que les entités correspondent aux tables, mais ne les modifie jamais.

| Dossier (`back/src/main/resources/`) | Contenu                                                    | Chargé                  |
| ------------------------------------ | ---------------------------------------------------------- | ----------------------- |
| `db/migration/`                      | Schéma complet de l'application : une migration par module | Toujours                |
| `db/dev-data/`                       | Profils des comptes de test du tchat, et rien d'autre      | Profil `dev` uniquement |

| Migration                                | Tables                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------- |
| `V1__create_catalog.sql`                 | `country`, `city`, `agency`, `vehicle_category`, `tariff`, `agency_category_capacity` |
| `V2__create_customer.sql`                | `customer`                                                                            |
| `V3__create_booking_and_payment.sql`     | `reservation`, `payment`                                                              |
| `V4__create_support.sql`                 | `support_agent`, `conversation`, `message`                                            |
| `V5__create_shared_technical_tables.sql` | `business_rule_setting`, `audit_log`, `event_publication`                             |

La PoC n'utilise que les tables du tchat (`customer`, `support_agent`, `conversation`, `message`). Les autres tables existent pour poser le modèle de données complet ; elles restent vides.

Le profil `dev` est actif par défaut (`spring.profiles.default` dans `application.yaml`). En production, on active un autre profil : les comptes de test ne sont alors jamais chargés.

Pour faire évoluer le schéma :

- ajoute un **nouveau** fichier dans `db/migration/`, avec le numéro suivant (`V6__ajoute_xxx.sql`) ;
- ne modifie **jamais** une migration déjà appliquée : Flyway refuserait de démarrer (somme de contrôle différente) ;
- si la base locale est dans un état incohérent : `docker compose down -v` puis `docker compose up -d --wait` (**efface toutes les données locales**).

### 4.5 Parcours d'un message

1. Le navigateur ouvre le WebSocket `/ws` et envoie la trame `CONNECT` avec l'en-tête `Authorization: Bearer <jeton Keycloak>`. `StompAuthChannelInterceptor` vérifie le jeton ; sans jeton valide, la connexion est refusée.
2. Le navigateur s'abonne à `/topic/conversations/{id}`. L'abonnement n'est accepté que pour le client propriétaire ou l'agent assigné.
3. Il envoie le message sur `/app/conversations/{id}/messages`. `ChatMessageController` le transmet à `ConversationService`, qui vérifie les droits et **enregistre le message en base**.
4. Une fois la transaction validée, `StompChatBroadcaster` diffuse le message sur `/topic/conversations/{id}`. Un message n'est donc jamais diffusé s'il n'a pas été enregistré.
5. En cas d'erreur (message vide, trop long, conversation close), seul l'expéditeur est prévenu, sur `/user/queue/errors`.

| Adresse STOMP                      | Sens                 | Contenu                                                                                      |
| ---------------------------------- | -------------------- | -------------------------------------------------------------------------------------------- |
| `/app/conversations/{id}/messages` | navigateur → serveur | `{"content": "..."}` (2 000 caractères maximum)                                              |
| `/topic/conversations/{id}`        | serveur → navigateur | `{"type": "MESSAGE", "message": {...}}` ou `{"type": "CONVERSATION", "conversation": {...}}` |
| `/topic/support/queue`             | serveur → agents     | conversation ouverte, prise en charge ou close                                               |
| `/user/queue/errors`               | serveur → expéditeur | `{"code": "...", "message": "..."}`                                                          |

Après une coupure, le navigateur se reconnecte puis recharge l'historique avec `GET /api/v1/conversations/{id}/messages`.

### 4.6 Limites connues de la PoC

| Limite                                                                                                                    | En production                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Le broker STOMP est celui intégré à Spring : il ne fonctionne que sur **une seule instance** du serveur                   | Remplacer `enableSimpleBroker(...)` par `enableStompBrokerRelay(...)` vers RabbitMQ (plugin STOMP) dans `WebSocketConfig`, et ajouter la dépendance `reactor-netty` |
| Le jeton est vérifié à la connexion WebSocket, pas pendant la session                                                     | Fermer la session à l'expiration du jeton, ou demander au navigateur de se reconnecter avec un jeton rafraîchi                                                      |
| Les profils client et agent ne sont pas créés par l'application : seuls ceux des comptes de test existent (`db/dev-data`) | Profil client créé à l'inscription (module customer, US-06) ; agents déclarés par l'entreprise                                                                      |

## 5. Interface (front)

### 5.1 Démarrer l'interface

L'infrastructure et le serveur doivent tourner. Puis, depuis le dossier `front/` :

```bash
npm ci        # première fois seulement : installe les dépendances exactes du package-lock.json
npm start     # lance ng serve
```

Ouvre http://localhost:4200. La page se recharge toute seule à chaque modification du code.

En local, `ng serve` sert de **proxy** ([proxy.conf.json](front/src/proxy.conf.json)) : les appels vers `/api` et le WebSocket `/ws` sont transmis au serveur sur le port 8080. Pour le navigateur, tout vient de la même adresse (`localhost:4200`) : pas de problème de CORS en développement.

Les adresses du serveur et de Keycloak sont dans [environment.ts](front/src/environments/environment.ts).

### 5.2 Essayer le tchat

Ouvre **deux fenêtres séparées** (par exemple une fenêtre normale et une fenêtre de navigation privée) : une même session Keycloak ne peut pas être connectée avec deux comptes à la fois.

1. Fenêtre A : « Se connecter » avec `agent1` → la console agent s'affiche.
2. Fenêtre B : « Se connecter » avec `client1` → créer une demande. Elle apparaît aussitôt dans la file de l'agent.
3. Fenêtre A : « Prendre en charge » → le statut change côté client.
4. Échanger des messages : Entrée envoie, Maj + Entrée passe à la ligne.
5. Arrêter puis relancer le serveur : les deux écrans affichent un bandeau, se reconnectent seuls et récupèrent les messages manqués.
6. « Clore la conversation » d'un côté → l'autre côté voit la conversation close.

Après la connexion, chaque compte est envoyé vers son écran : `/chat` pour un client, `/agent` pour un agent. Une page réservée à l'autre rôle affiche « Accès refusé ».

### 5.3 Lancer les vérifications

| Commande               | Ce qu'elle vérifie                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `npm run test:ci`      | Tests unitaires (Vitest), dont les analyses d'accessibilité axe-core                 |
| `npm test`             | Les mêmes tests, relancés à chaque modification (pendant le développement)           |
| `npm run lint`         | Règles de code (ESLint), dont les règles d'accessibilité des templates               |
| `npm run build`        | Compilation de production ; **échoue** si le bundle initial dépasse 500 kB (budgets) |
| `npm run format:check` | Mise en forme (Prettier) ; `npm run format` la corrige                               |
| `npm run extract-i18n` | Extrait les textes à traduire dans `src/locale/messages.xlf`                         |

Les tests n'ont besoin ni du serveur, ni de Keycloak, ni de Docker : les appels REST et le WebSocket sont simulés.

### 5.4 Organisation du code

```
front/src/
├── environments/environment.ts   adresses de l'API, du WebSocket et de Keycloak
├── proxy.conf.json               proxy de développement vers le serveur
├── testing/axe.ts                analyse d'accessibilité utilisée par les tests
└── app/
    ├── app.ts / app.html         structure commune : lien d'évitement, en-tête, contenu principal
    ├── app.routes.ts             routes ; chaque écran est chargé à la demande
    ├── core/
    │   ├── auth/                 connexion Keycloak (PKCE), jeton ajouté aux appels, gardes par rôle
    │   └── config/               configuration injectable (APP_CONFIG)
    ├── shared/chat/              commun au client et à l'agent
    │   ├── chat.models.ts        types identiques aux réponses du serveur
    │   ├── conversation-api.ts   appels REST
    │   ├── chat-socket.ts        connexion STOMP : jeton, reconnexion automatique, état de connexion
    │   ├── conversation-thread.ts état d'une conversation ouverte : historique + temps réel + annonces
    │   └── ui/                   fil des messages, zone de saisie, bandeau de connexion, libellés
    └── features/                 un dossier par écran
        ├── home/                 accueil (visiteur non connecté)
        ├── chat/                 écran client : demandes, conversation
        ├── agent-console/        console agent : file d'attente, conversations, panneau d'échange
        └── forbidden/            accès refusé
```

Principes à respecter :

- **composants autonomes** et état dans des _signals_ ; les composants ne parlent pas au serveur directement, ils passent par `ConversationApi`, `ChatSocket` ou `ConversationThread` ;
- un message n'est **jamais** ajouté à l'écran au moment de l'envoi : il s'affiche quand le serveur le renvoie, c'est-à-dire une fois enregistré en base ;
- un texte affiché à l'utilisateur porte un identifiant de traduction : `i18n="@@identifiant"` dans un template, `` $localize`:@@identifiant:texte` `` dans le code ;
- les gardes de route servent au confort de navigation ; **la sécurité est assurée par le serveur**.

### 5.5 Où modifier quoi

| Je veux…                                    | Fichier                                                                                  |
| ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Changer l'adresse du serveur ou de Keycloak | [environment.ts](front/src/environments/environment.ts)                                  |
| Ajouter un écran                            | un dossier dans `features/`, une route dans [app.routes.ts](front/src/app/app.routes.ts) |
| Changer un message d'erreur ou un libellé   | [chat-labels.ts](front/src/app/shared/chat/ui/chat-labels.ts)                            |
| Ajouter un appel REST du tchat              | [conversation-api.ts](front/src/app/shared/chat/conversation-api.ts)                     |
| Modifier les couleurs                       | le thème dans [styles.scss](front/src/styles.scss) (vérifier ensuite les contrastes)     |

### 5.6 Accessibilité et sobriété

Le tchat suit le RGAA 4.1 (WCAG 2.1 AA). Pour chaque nouvel écran :

- libellé visible sur chaque champ, erreurs affichées sous le champ ou en `role="alert"` ;
- tout se fait **au clavier** ; le focus reste visible ;
- ce qui change sans action de l'utilisateur (nouveau message, statut, connexion) est **annoncé** avec `LiveAnnouncer`, sans déplacer le focus ;
- un test « respecte les règles d'accessibilité (axe-core) » dans le fichier `.spec.ts` de l'écran ;
- axe-core ne vérifie pas les contrastes ni le rendu réel : un passage au clavier, avec un lecteur d'écran (NVDA sous Windows) et avec un zoom à 200 % reste nécessaire.

Sobriété : chaque écran est chargé à la demande, les polices sont celles du système (aucun téléchargement), et la compilation échoue au-delà des budgets de taille.

### 5.7 Limites connues

| Limite                                                             | En production                                                                   |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Les adresses (API, Keycloak) sont fixées à la compilation          | Les lire au démarrage dans un fichier de configuration servi avec l'application |
| Les jetons sont conservés dans le `sessionStorage` du navigateur   | Politique de sécurité du contenu (CSP) stricte contre l'injection de script     |
| Une seule langue livrée (français), la structure i18n est en place | Fichiers de traduction et une compilation par langue (`/fr/`, `/en/`…)          |

## 6. Organisation du dépôt

| Dossier / fichier    | Contenu                                                                              |
| -------------------- | ------------------------------------------------------------------------------------ |
| `back/`              | Serveur Spring Boot (API REST + WebSocket STOMP)                                     |
| `front/`             | Interface Angular (écran client + console agent), voir section 5                     |
| `infra/keycloak/`    | Configuration Keycloak importée au démarrage (realm, client, rôles, comptes de test) |
| `docker-compose.yml` | Infrastructure locale                                                                |
| `.env.example`       | Variables modifiables de l'infrastructure                                            |

## 7. Versions

| Composant           | Version  |
| ------------------- | -------- |
| Java                | 25 (LTS) |
| Spring Boot         | 4.2.0    |
| Spring Modulith     | 2.2.0    |
| Node.js             | 26 (LTS) |
| Angular             | 22.3     |
| Angular Material    | 22.3     |
| angular-oauth2-oidc | 22.0.2   |
| @stomp/rx-stomp     | 2.4.0    |
| PostgreSQL          | 18.7     |
| Keycloak            | 26.8.2   |
