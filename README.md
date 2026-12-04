# Your Car Your Way — Preuve de concept du tchat

Preuve de concept (PoC) du tchat entre les clients et le service client de Your Car Your Way :
un client ouvre une conversation, un agent la prend en charge, et les deux échangent des messages en temps réel.

## Sommaire

1. [Prérequis](#1-prérequis)
2. [Démarrer l'infrastructure](#2-démarrer-linfrastructure)
3. [Comptes de test](#3-comptes-de-test)
4. [Organisation du dépôt](#4-organisation-du-dépôt)
5. [Versions](#5-versions)

## 1. Prérequis

Installe ces outils avant de cloner le projet :

| Outil          | Version                                           | Vérifier avec            |
| -------------- | ------------------------------------------------- | ------------------------ |
| Git            | récente                                           | `git --version`          |
| JDK            | **25** (LTS)                                      | `java -version`          |
| Node.js        | **26** (LTS)                                      | `node -v`                |
| Docker Desktop | récente, **démarré**                              | `docker compose version` |
| IDE            | IntelliJ IDEA (back), VS Code ou WebStorm (front) | -                        |

**Pas** besoin d'installer Maven ni Angular CLI : le projet utilise le _Maven Wrapper_ (`./mvnw`) et la CLI Angular installée localement dans `front/` (`npx ng`).

La variable d'environnement `JAVA_HOME` doit pointer vers le JDK 25 (par exemple `C:\Program Files\Java\jdk-25.0.5.1`). Sinon, le Maven Wrapper refusera de démarrer.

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

L'identifiant technique est fixé dans le fichier du _realm_ : il reste le même après chaque redémarrage de Keycloak. C'est lui qui est enregistré en base comme auteur d'une conversation ou d'un message.

## 4. Organisation du dépôt

| Dossier / fichier    | Contenu                                                                              |
| -------------------- | ------------------------------------------------------------------------------------ |
| `back/`              | Serveur Spring Boot (API REST + WebSocket STOMP)                                     |
| `front/`             | Interface Angular (écran client + console agent)                                     |
| `infra/keycloak/`    | Configuration Keycloak importée au démarrage (realm, client, rôles, comptes de test) |
| `docker-compose.yml` | Infrastructure locale                                                                |
| `.env.example`       | Variables modifiables de l'infrastructure                                            |

## 5. Versions

| Composant   | Version  |
| ----------- | -------- |
| Java        | 25 (LTS) |
| Spring Boot | 4.2.0    |
| Node.js     | 26 (LTS) |
| Angular     | 22.3     |
| PostgreSQL  | 18.7     |
| Keycloak    | 26.8.2   |
