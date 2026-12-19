<div align="center">

# FinishOps — Terminez n'importe quoi. Expédiez tout.

**Chaque projet atteint 90 %. FinishOps l'atteint à 100 %.**

*Ingénieur de versions autonome*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://www.postgresql.org)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-CCFF00)](https://orm.drizzle.team)
[![Licence](https://img.shields.io/badge/License-MIT-green.svg)](#license)

[Fonctionnalités](#features) · [Captures d'écran](#screenshots) · [Démarrage rapide](#quick-start) · [API](#api) · [CLI](#cli) · [MCP](#mcp-tools) · [Prise en charge de la plateforme](#platform-support)

**Langues :** Anglais · [Turc](README.tr.md) · [Allemand](README.de.md) · [Français](README.fr.md) · [Espagnol](README.es.md) · [Portugais](README.pt.md) · [Russe](README.ru.md) · [Chinois](README.zh.md) · [Japonais](README.ja.md) · [Arabe](README.ar.md)

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

---

</div>

## Qu'est-ce que FinishOps ?

Vous avez fini de coder. 143 commits plus tard – pas de version, pas de journal des modifications, README obsolète.

FinishOps est une **console d'opérations de publication** qui prend le relais lorsque le générateur s'arrête. Il analyse votre dépôt, identifie les pièces manquantes et termine systématiquement votre projet jusqu'à ce qu'il soit prêt à la production.

> *"Aucune nouvelle fonctionnalité jusqu'à ce que le jalon actuel atteigne la définition de terminé."*

Le mode constructeur est désactivé. Nous n'ajoutons pas de fonctionnalités, nous terminons ce que vous avez commencé.

---

## Fonctionnalités

| Fonctionnalité | Ce qu'il fait | Statut |
|---------|-------------|--------|
| **Terminer la Chronologie™** | Voyage visuel du dépôt à la sortie. 7 étapes, chacune devient verte une fois terminée. | ✅En direct |
| **Badge de santé Repo™** | Badges SVG dynamiques pour votre README (préparation, DoD, tâches, expédiés). Point de terminaison public : intégrez-le directement dans n'importe quel dépôt. | ✅En direct |
| **Ship Doctor™** | Libérez le bilan de santé. Commits depuis la dernière version, fichiers manquants, score de 0 à 100. | ✅En direct |
| **Travail oublié™** | Analyse les documents oubliés, teste les lacunes et publie les éléments de la liste de contrôle. | ✅En direct |
| **Moteur d'audit** | Analyse l'intégralité du dépôt. Scores dans 6 catégories. Suit la dette par sprint. | ✅En direct |
| **Fin de la file d'attente** | Liste de tâches basée sur la priorité. Génère automatiquement les fichiers manquants. Achèvement en un clic. | ✅En direct |
| **Définition de Terminé** | Hard gate : aucune version tant que les 10 vérifications n'ont pas été réussies : fonctionnalité, tests, documents, référence, sécurité, examen de sécurité, notes de version, code non câblé, compétence/confiance MCP (USB+), vérification. | ✅En direct |
| **Générateur de versions** | SemVer bumping, notes de version, journal des modifications, publication multiplateforme. | ✅En direct |
| **Moniteur technique de la dette** | Suivi de la dette basé sur un sprint avec des graphiques de tendances visuels. | ✅En direct |
| **Libérez la confiance** | Notation du point de vue du client. Calcul de confiance basé sur le signal. | ✅En direct |
| **Conseiller en migration** | Informations facultatives sur la migration technologique en lecture seule : technologies actuelles/cibles de forme libre, scores basés sur des preuves, couverture et confiance, recommandations `STAY`/optimize/partial/incremental/full/`INSUFFICIENT_EVIDENCE`, plans et exportation Markdown/JSON. Jamais un bloqueur de version. | ✅En direct |
| **Examen de sécurité** | Examen de la sécurité de l'IA multimodèle (Ollama local ou évaluateurs cloud) plus la couche de confiance déterministe USB+ ; soutient la résolution ou l’acceptation du risque pour les résultats. | ✅En direct |
| **Couche de confiance USB+** | Vérificateur de contrat de compétence/MCP : détecte les capacités non déclarées (P101) et analyse les autorisations de configuration MCP. Fonctionne de manière déterministe à chaque examen de sécurité ; également une vérification DoD `skill-trust`. | ✅En direct |
| **détecteur de simulation** | Recherche les boutons vides, les formulaires morts, les écrans de données statiques, les erreurs avalées et les points de terminaison d'API orphelins. Alimente le contrôle DoD `unwired-code` (`mock-high` / `mock-medium`), avec ligne de base et sortie SARIF. | ✅En direct |
| **Rapport PDF** | Rapport HTML autonome avec mode impression/PDF (`/api/report`, `?format=pdf`, `?download=1`). Le navigateur produit le PDF ; le serveur ne regroupe pas Chromium. | ✅En direct |
| **Source du projet** | Pointez FinishOps sur n'importe quel référentiel : collez une URL Git publique (clonée automatiquement sur `.workspaces/`), **téléchargez un dossier depuis votre propre ordinateur**, parcourez et sélectionnez un **répertoire local du serveur** (administrateur uniquement ; nécessite `FINISHOPS_LOCAL_ROOTS`) ou clonez un dépôt **privé** avec `GITHUB_TOKEN`/`GITLAB_TOKEN` côté serveur ; l'enregistrement d'un jeton GitHub/GitLab à partir du tableau de bord (**Private Repo Access**) est une fonctionnalité **Pro**. | ✅En direct |
| **Interface utilisateur en 10 langues** | Turc (par défaut), anglais, allemand, français, espagnol, portugais, russe, chinois, japonais et arabe (RTL). Le choix est stocké dans le cookie `fo_lang` ; `?lang=` fonctionne dès la première visite. Les clés manquantes reviennent à l'anglais, puis au turc. | ✅En direct |
| **Compte** | Changement de mot de passe dans l'application pour l'administrateur connecté – aucune CLI requise. | ✅En direct |
| **Forfait et facturation** | Abonnement Stripe Pro (Commandement, Portail de facturation, statut, webhook). Le site continue de fonctionner sur le plan Free sans clés Stripe. | ✅En direct |

---

## Conseiller en migration

**Ne réécrivez pas ce qui fonctionne déjà. Migrez ce qui compte vraiment.**

Migration Advisor est un module facultatif en lecture seule qui aide à décider si une migration technologique est nécessaire, économique, sûre et techniquement réalisable, au lieu de supposer qu'une réécriture est toujours préférable.

- **Analyse de forme libre :** choisissez n'importe quelle technologie actuelle et cible (ou laissez la cible vide) ; prend en charge les langages, les ordinateurs de bureau/mobiles, les frameworks, les bases de données, les environnements d'exécution, les API, l'architecture et le déploiement.
- **Moteur de décision fondé sur des preuves :** compare `STAY`, `STAY_AND_OPTIMIZE`, `PARTIAL_MIGRATION`, `INCREMENTAL_MIGRATION` et `FULL_MIGRATION` sur 14 critères pondérés ; renvoie `INSUFFICIENT_EVIDENCE` lorsque la couverture est trop faible. Les scores exposent `discoveryCoverage`, `decisionEvidenceCoverage`, `confidence`, les bloqueurs et les composants concernés.
- **Plan directeur et plan de référence :** donne un plan par étapes, une stratégie de restauration, une liste de contrôle de parité et un plan de référence/PoC lorsque la migration est suggérée, ou un plan d'optimisation en cas de séjour. L'exécution du benchmark nécessite une approbation explicite et utilise le programme d'exécution sécurisé existant, qui mesure l'hôte FinishOps lui-même (et non le dépôt connecté ou la technologie cible) ; les valeurs mesurées et estimées restent séparées.
- **Sorties :** 9 écrans de tableau de bord, exportation Markdown et JSON (`/api/migration/export?format=...`), un tableau de compatibilité basé sur la source, des marqueurs de vérification et une rédaction secrète.
- **Limite de sécurité :** en lecture seule par défaut ; ne modifie jamais les fichiers du référentiel, n'installe jamais de dépendances, n'exécute jamais les instructions du référentiel ou n'envoie jamais de code source en externe. La recommandation est facultative et **ne constitue jamais un bloqueur de version**.

Voir [docs/migration-advisor.md](docs/migration-advisor.md) pour connaître l'architecture, les pondérations de notation, l'API et les limitations connues.

---

## Captures d'écran

### Démo (GIF)

![Démo FinishOps : changer la langue de l'interface et ouvrir le rapport](docs/screenshots/demo.gif)

*Assemblé à partir de captures d'écran réelles du navigateur de l'application en cours d'exécution : anglais → turc → arabe (RTL) et de l'aperçu du rapport sur `/api/report`.*

### Présentation du tableau de bord

![Présentation du tableau de bord avec préparation à la publication, moteur d'achèvement et auditeur de projet](docs/screenshots/dashboard-overview.png)

*Préparation à la version, scores des catégories dans le moteur d'achèvement et journal de l'auditeur de projet en direct.*

### Source du projet et badge de santé du dépôt

![Panneaux Source du projet et Badge de santé du dépôt](docs/screenshots/project-source.png)

*Connectez une URL Git, un répertoire de serveur ou un dossier téléchargé ; Stockage des jetons du tableau de bord Pro ; copier le badge Markdown.*

### Définition de Terminé

![Finish Queue et la liste de contrôle de définition de Terminé en 10 éléments](docs/screenshots/definition-of-done.png)

*La file d'attente d'arrivée à gauche et la définition en 10 éléments de la porte terminée à droite.*

### Examen de sécurité

![Panneaux d'examen de la sécurité, de surveillance technique de la dette et de règles d'IA](docs/screenshots/security-review.png)

*Examen de sécurité avec sélection d'évaluateurs, plus moniteur de dette technique et règles et personnalités d'IA.*

### Sélecteur de langue (anglais/turc/arabe)

![Comparaison des interfaces RTL en anglais, turc et arabe](docs/screenshots/language-switcher.png)

*La même console en anglais, turc et arabe. L'arabe fait passer la page à `dir="rtl"` ; les clés non encore traduites reviennent à l'anglais.*

### Aperçu du rapport PDF

![Aperçu du rapport dans /api/report](docs/screenshots/pdf-report.png)

*Le rapport généré par `/api/report` : score global, scores des catégories, tableau DoD en 10 éléments et répartition complète de l'audit. Utilisez la boîte de dialogue d'impression du navigateur ou `?format=pdf` pour l'enregistrer au format PDF.*

### Conseiller en migration

![Écran Découverte technologique dans Migration Advisor](docs/screenshots/migration-discovery.png)

![Écran de comparaison de migration dans Migration Advisor](docs/screenshots/migration-comparison.png)

![Écran de recommandation finale dans Migration Advisor](docs/screenshots/migration-recommendation.png)

*Découverte de technologies, comparaison de migration et recommandation finale à partir de l'application en cours d'exécution. Les écrans restants se trouvent dans `docs/screenshots/migration-*.png` ; détails dans [docs/migration-advisor.md](docs/migration-advisor.md).*

---

## Démarrage rapide

### Prérequis

- Node.js 22+
- PostgreSQL 16+
-Git
- Plate-forme CLI (facultatif) : `gh`, `glab`, `bb`, `az` ou `tea`

### Installer


```bash
git clone https://github.com/PeepSick/FinishOps.git
cd FinishOps
npm ci

cp .env.example .env
# Edit .env: set DATABASE_URL and SESSION_SECRET (see below)

# Option A — apply the SQL migrations in order (idempotent, recommended):
#   psql "$DATABASE_URL" -f drizzle/0000_initial/migration.sql
#   psql "$DATABASE_URL" -f drizzle/0001_stripe_billing.sql
#   psql "$DATABASE_URL" -f drizzle/0002_session_version.sql
#   psql "$DATABASE_URL" -f drizzle/0003_per_user_workspace.sql
#   psql "$DATABASE_URL" -f drizzle/0004_user_profile_plan.sql

# Option B — let drizzle-kit create the schema:
#   npx drizzle-kit push

npm run create-user admin <password>
npm run dev
# In a second terminal — required for queued jobs (audits, security reviews, benchmarks):
npm run worker
```


Générer un vrai secret de session (le serveur refuse de démarrer en production avec une valeur faible ou placeholder) :


```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```


Ouvrez [http://localhost:3000](http://localhost:3000)

> **Authentification :** FinishOps nécessite une connexion. Créez un compte administrateur avant la première exécution :
> 
```bash
> npm run create-user <username> <password>
> ```

>
> **Travailleur en arrière-plan :** `POST /api/audit` à partir de la console, les examens de sécurité et les tâches de référence sont mis en file d'attente dans PostgreSQL et traités par un processus de travail distinct. Exécutez `npm run worker` dans un deuxième terminal avec le même `.env` ; sans cela, ces tâches restent `pending`. (`POST /api/audit?sync=true` est uniquement un chemin hérité synchrone local.)
>

### Installation CLI


```bash
cd cli
npm link

finish audit      # Scan repository
finish doctor     # Health check
finish ship       # Pre-ship validation
finish release    # Create release
finish status     # Project status
```


### Variables d'environnement


```env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/finishops
SESSION_SECRET=<64 hex characters>   # required — signs session cookies (generate with the command above)
GITHUB_TOKEN=ghp_xxxxxxxxxxxx    # optional — self-host private GitHub clone fallback
GITLAB_TOKEN=glpat-xxxxxxxxxxxx  # optional — self-host private GitLab clone fallback
# Saving tokens from the dashboard (Project Source → Private Repo Access) is a Pro feature;
# npm run create-user creates a Free account. Pro access comes ONLY from an active server-side
# Stripe subscription or a verified signed FINISHOPS_LICENSE token; environment variables never grant a tier.

# Optional self-host controls
FINISHOPS_LOCAL_ROOTS=/home/me/projects;/srv/repos   # optional — allowlist for server-local folder selection (off when unset)
FINISHOPS_LICENSE=<signed license token>             # optional — signed self-host Pro license (Ed25519); the only non-DB source of Pro
# On self-hosted installs the signed FINISHOPS_LICENSE is instance-wide and also applies to signed-in users.
# On the hosted deployment do NOT set FINISHOPS_LICENSE: Pro comes only from a server-verified Stripe subscription.
# Server GITHUB_TOKEN/GITLAB_TOKEN are never shared with users by default; to allow explicitly listed Pro user IDs:
# FINISHOPS_SHARE_GIT_TOKEN=1
# FINISHOPS_SHARE_GIT_TOKEN_USERS=<comma-separated numeric user IDs>

# Optional Stripe billing (Pro checkout/portal/webhook stay disabled when unset)
STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxxxxxxxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxxxxxxxxxxxxx
STRIPE_PRICE_PRO_MONTHLY=price_xxxxxxxxxxxxxxxxxxxxxxxx
APP_URL=http://localhost:3000

# Optional local Ollama security reviewer (cloud reviewers require Pro)
OLLAMA_MODEL=qwen3.5:9b
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_NUM_CTX=65536
OLLAMA_THINK=false
FINISHOPS_REVIEW_TIMEOUT_MS=300000
FINISHOPS_REVIEW_BATCH_CHARS=150000

# Optional Verification Engine integration (separate, independent repo/service).
# If both URL and token are unset, audit jobs never call VE and the DoD "verification" check
# does not block release (see "Verification DoD check" below).
VERIFICATION_ENGINE_URL=http://localhost:8787       # optional
VERIFICATION_ENGINE_TOKEN=<same value as verification-engine's VE_API_TOKEN>
VERIFICATION_ENGINE_TIMEOUT_MS=30000                 # optional, default 30000

# Optional — enables database and Verification Engine integration tests in Vitest
# (database name must end in _test; without it those 5 files are skipped)
TEST_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/finishops_test
```


### USB+ Trust Layer et détecteur de simulation

Deux contrôles indépendants sont intégrés à l'audit FinishOps et à la porte Définition de Terminé :

- **Couche de confiance USB+ (`src/lib/security/usbplus.ts`)** — [PeepSick/usbplus](https://github.com/PeepSick/usbplus)
  port TypeScript déterministe du moteur `usb secscan` (MIT). Il scanne
  Configurations `.claude/skills/*/SKILL.md`, `skills/**`, `.cursor/rules/*.mdc` et MCP
  (`.mcp.json`, `.cursor/mcp.json`, ...) dans le référentiel. Il compare le but déclaré
  avec un comportement réel : par exemple, une compétence qui prétend "récupérer la météo" mais lit
  `.ssh/id_rsa` produit un résultat **P101 (capacité non déclarée)**. Les résultats sont écrits
  à `security_findings` avec `reportedBy: ["usb-plus"]` et ** s'exécute automatiquement à chaque
  examen de sécurité** (même sans évaluateur IA). L'élément d'audit **`skill-trust`** est 100 lorsque
  le dépôt n'a pas de définitions de compétences/MCP (hors de portée, indiqué dans la note), tombe sur
  violations et bloque la publication via l'élément DoD **`skill-trust`**. C'est déterministe
  et gratuit (pas Pro).
- **détecteur de simulation (`src/lib/mock-detector.ts` + `tools/mock-detector.mjs`)** — trouve
  code "écrit mais non câblé" (boutons vides, formulaires morts, écrans de données statiques, avalés
  erreurs, faux comportements, points de terminaison d'API orphelins, ...). Il s'exécute comme un processus enfant avec
  `--json --all` et mappé à deux éléments d'audit : **`mock-high`** (gravité élevée) et
  **`mock-medium`** (moyen/faible). Il ferme les deux angles morts connus du `unwired-detector`
  (export test uniquement, client → itinéraire manquant) tout en offrant une couverture plus large. Le
  L'élément `unwired-code` DoD nécessite désormais également `mock-high` >= 100. Si le moteur tombe en panne, le
  l'élément est **0 (aucune preuve)** et n'est pas transmis silencieusement.
  La propre CLI du moteur prend en charge `--baseline=FILE` / `--write-baseline` (accepter les
  les conclusions ; seuls les NOUVEAUX résultats élevés échouent `--strict`), `--sarif=FILE` (SARIF 2.1.0 pour GitHub
  Analyse de code), `--summary` (`byKind` en JSON). Chaque résultat a un `id` stable
  (empreinte digitale) indépendante des numéros de ligne.

---

### Vérification Contrôle DoD

Lorsque `VERIFICATION_ENGINE_URL` + `VERIFICATION_ENGINE_TOKEN` sont configurés,
`POST /api/audit` (le véritable chemin de travail de « numérisation » — `src/lib/jobs/handlers-scan.ts`)
envoie une véritable requête `POST /v1/verify` au serveur distinct et indépendant
Service de moteur de vérification (son propre référentiel) (`src/lib/verification-client.ts` ;
il n'y a pas d'import entre les projets, HTTP uniquement). La réponse (une
`VerificationResult` + `Evidence[]` correspondant au contrat, validé auprès du
schéma local dans `src/lib/contract.ts`) est conservé dans `verification_runs`
table (`src/lib/verification-store.ts`) — la table existante, jamais lue
La table `securityVerifications` n'a volontairement pas été réutilisée (voir le commentaire dans
`src/db/schema.ts` : champs/forme différents, non câblé).

Le contrôle `verification` ajouté à la définition de terminé (`computeDod`,
`src/lib/ops.ts`) a trois états :

- **Non configuré** (pas d'env) : le chèque est `done: true` avec la note
  "non configuré" — il **ne bloque pas la version** (une décision délibérée donc
  l'utilisation auto-hébergée existante continue de fonctionner).
- **Configuré, dernière exécution `passed` :** `done: true`.
- **Configuré mais jamais exécuté / dernière exécution non `passed` / VE inaccessible ou
  délai expiré :** `done: false` avec une note d'erreur explicite — ce n'est pas silencieux
  passé et la libération reste verrouillée.

Preuve de bout en bout : `tests/verification-engine-integration.test.ts` — démarre
le véritable serveur du moteur de vérification (`node src/server.ts`) en tant que serveur distinct
processus (`child_process.spawn`, port TCP réel) et exécute le chemin de travail réel
(`POST /api/audit` → tâche "scan" → `handlers-scan.ts`) contre un test réel
Postgres (`TEST_DATABASE_URL`, le nom doit se terminer par `_test`). Pas de simulation de VE.
Sans `TEST_DATABASE_URL`, la suite est explicitement ignorée avec `[SKIP]`
(même motif que `release-db-integration.test.ts`).

---

##Architecture

FinishOps est une application Next.js 16 App Router soutenue par PostgreSQL via Drizzle ORM.

- **Les routes de serveur** (`src/app/api/**`) gèrent les analyses de référentiel, la liaison de projet, les tâches, les rapports, l'examen de sécurité, la facturation et les opérations GitHub/GitLab. Les analyses sont conservées sous forme d'instantané et diffusées sur le tableau de bord via `/api/state`.
- **Scanner** (`src/lib/scanner.ts`, `scanner-i18n.ts`) évalue la documentation, les tests, la sécurité, la version, l'architecture et les éléments de code non câblé. Les contrôles de documentation sont multilingues (10 paramètres régionaux) et les exigences en matière de mots-clés de documentation restent adaptées aux termes anglais et turcs.
- **Définition de Terminé** (`computeDod`, `src/lib/ops.ts`) portes `/api/release` sur 10 contrôles ; Le moteur de vérification en option et les contrôles USB+ Trust Layer sont intégrés sans interrompre l'utilisation auto-hébergée.
- **Les travailleurs et les tâches** (`src/worker.ts`, `src/lib/jobs/**`) traitent des analyses de longue durée, des examens de sécurité et des tests de référence. L'isolation de l'espace de travail par utilisateur permet de séparer les cibles, les clones et les informations d'identification.
- **Frontend** (`src/components/**`) affiche la console, la file d'attente, la liste de contrôle DoD, le panneau de sécurité, les rapports et le sélecteur de langue. Le moteur de rendu de rapport (`src/lib/report.ts`) produit un document HTML autonome ; Le PDF est créé par la boîte de dialogue d'impression du navigateur, et non par Chromium côté serveur.
- **i18n** (`src/i18n/`) est sans dépendance : dictionnaires JSON sous `src/i18n/locales/`, un lecteur `cookies()` côté serveur pour `<html lang dir>` et un fournisseur client qui met à jour la langue/direction du document et le cookie `fo_lang` sans rechargement de page.
- **MCP n'est pas encore implémenté** — il n'y a pas de dépendance `@modelcontextprotocol` ni d'enregistrement de serveur MCP dans `src`/`cli` ; voir [Outils MCP](#mcp-tools) ci-dessous.

---

## Tableau de bord

| Panneau | Descriptif |
|-------|-------------|
| **Préparation à la sortie™** | Cadran circulaire indiquant le % d’achèvement global. Objectif : 100 %. |
| **Moteur d'achèvement** | Graphique à barres réparti en 6 catégories : Architecture (15 %), Tests (20 %), Documentation (15 %), Sécurité (15 %), Release (15 %), Code non câblé (20 %). |
| **Auditeur de projet** | Journal de style terminal affichant les résultats de l'analyse en temps réel. |
| **Tableau d'action suivante™** | Tâches les plus importantes à accomplir ensuite. |
| **Terminer la file d'attente™** | Liste complète des tâches avec badges de priorité (Critique → Faible), achèvement en un clic et fichiers manquants générés automatiquement. |
| **Définition de Terminé™** | Liste de contrôle en 10 éléments pour les versions : fonctionnalité, tests, documents, référence, sécurité, examen de la sécurité, notes de version, code non câblé, compétence/confiance MCP (USB+), vérification. |
| **Générateur de versions** | Statut verrouillé / déverrouillé / expédié, changement SemVer, notes de version, journal des modifications et changement de version. |
| **Plateforme Git** | Statut de branche, commit, push, problèmes, versions — toutes les plateformes prises en charge. |
| **Source du projet** | Connectez un dépôt par URL, chemin de serveur ou dossier téléchargé ; Le stockage des jetons de dépôt privé du tableau de bord est Pro (les jetons d'environnement sont la solution de secours pour l'auto-hébergement) ; recible l'analyse. |
| **Badge de santé Repo™** | Badges SVG en direct et Markdown prêts à copier. |
| **Examen de sécurité™** | Examen de l'IA multimodèle (Ollama local, réviseurs cloud une fois configuré), résultats USB+ Trust Layer, résolution ou acceptation des risques. |
| **Moniteur technique de la dette™** | Tendance de la dette basée sur le sprint et objectif de dette ouverte. |
| **Ship Doctor™ / Forgotten Work™** | Libérez les contrôles de santé et la détection des tâches oubliées. |
| **Rapport PDF** | Ouvrez/téléchargez un rapport autonome via `/api/report`. |
| **Conseiller en migration** | Analyse facultative de migration technologique en lecture seule : 9 écrans (Découverte technologique → Plan de migration), inspecteur de preuves, exportation Markdown/JSON et plan de référence/PoC. |
| **Règles et personnages IA** | Matrice d'autorisation des agents, règles client, simulateur de demande du constructeur. |
| **Changeur de langue** | Liste déroulante d'en-tête pour 10 paramètres régionaux ; met à jour l'interface utilisateur en direct et définit `fo_lang`. |
| **Compte** | Changez le mot de passe administrateur. |
| **Forfait et facturation** | Forfait actuel, mise à niveau vers Pro, portail Stripe, statut de l'abonnement. |

---

##API

| Méthode | Point de terminaison | Descriptif |
|--------|----------|-------------|
| `GET` | `/api/state` | Aperçu complet du projet |
| `GET` | `/api/health` | Bilan de santé |
| `POST` | `/api/audit` | Dépôt de numérisation |
| `POST` | `/api/finish` | Terminer la tâche suivante ou sélectionnée |
| `GET` | `/api/readiness` | Score de préparation et DoD |
| `GET` | `/api/technical-debt` | Données sur l'évolution de la dette |
| `GET` | `/api/release` | Statut de sortie |
| `POST` | `/api/release` | Créer une version (DoD requis) |
| `GET` | `/api/report` | Rapport HTML autonome (`?format=pdf`, `?download=1` ; session requise) |
| `POST` | `/api/deny` | Rejet de la portée de l'enregistrement |
| `POST` | `/api/reset` | Réinitialiser l'espace de travail |
| `GET` | `/api/github` | Statut Git + détection de plateforme |
| `POST` | `/api/github` | Opérations Git/plateforme |
| `POST` | `/api/ship-doctor` | Publier le bilan de santé |
| `POST` | `/api/forgotten` | Analyse des travaux oubliés |
| `POST` | `/api/auth/login` | Authentifier, définir un cookie de session |
| `POST` | `/api/auth/register` | Créer un compte gratuit |
| `POST` | `/api/auth/logout` | Effacer la session |
| `POST` | `/api/auth/change-password` | Changer le mot de passe (nécessite une session) |
| `GET` | `/api/project` | Racine cible de l'analyse actuelle |
| `POST` | `/api/project` | Définir la cible de l'analyse : URL Git (clonée) ou chemin local |
| `GET` | `/api/project/ls` | Liste des sous-répertoires d'un chemin de serveur (session requise) |
| `POST` | `/api/project/upload` | Télécharger un dossier de projet depuis le navigateur |
| `POST` | `/api/project/token` | Stockez le jeton GitHub/GitLab pour les dépôts privés (écriture Pro ; le statut `GET` reste gratuit) |
| `GET` | `/api/badge` | Repo Health Badge SVG (public, pas d'authentification). Types : `readiness`, `dod`, `tasks`, `shipped` |
| `GET` / `POST` | `/api/jobs`, `/api/jobs/poll`, `/api/jobs/[id]` | File d'attente et statut des tâches en arrière-plan |
| `GET` | `/api/migration/discovery` | Intelligence du référentiel Migration Advisor (lecture seule, session requise) |
| `POST` / `GET` | `/api/migration/analyze` | Exécuter l'analyse décisionnelle de Migration Advisor (corps JSON ou paramètres de requête) |
| `POST` / `GET` | `/api/migration/export` | Exporter l’analyse de Migration Advisor au format JSON ou Markdown (`?format=json\|markdown`) |
| `POST` | `/api/migration/benchmark` | Mettez en file d'attente le travail de référence sécurisé existant uniquement lorsque le corps a `approve: true` |
| `GET` | `/api/security` | État et résultats de l'examen de sécurité |
| `POST` | `/api/security/review` | Exécuter un examen de sécurité |
| `POST` | `/api/security/verify` | Vérifier un résultat avec un réviseur configuré |
| `POST` | `/api/security/resolve`, `/api/security/accept-risk` | Résoudre ou accepter le risque d'une découverte |
| `POST` | `/api/billing/checkout`, `/api/billing/portal` | Démarrer Stripe Checkout ou le portail de facturation (session requise) |
| `GET` | `/api/billing/status` | Statut de facturation (session requise) |
| `POST` | `/api/billing/webhook` | Webhook Stripe (public, signature vérifiée) |

### POST /api/github

API unifiée pour toutes les plateformes git.


```json
{
  "action": "commit-and-push",
  "message": "fix: resolve timeout issue",
  "platform": "github"
}
```


**Actions:** `status`, `commit`, `push`, `commit-and-push`, `create-issue`, `list-issues`, `create-release`, `list-releases`, `add-tag`, `detect-platform`, `list-platforms`

**Plateformes :** `github`, `gitlab`, `bitbucket`, `azure`, `gitea`, `forgejo`

---

## CLI


```bash
finish audit      # Scan repository structure
finish doctor     # Health check with diagnosis
finish ship       # Pre-ship validation
finish release    # Create release (requires DoD)
finish status     # Show project status
```


---

## Outils MCP

> **Note d'honnêteté (FO-1) :** Le tableau ci-dessous ne décrit **pas** un véritable MCP
> Serveur (Model Context Protocol) pour l'instant — il n'y a pas de `@modelcontextprotocol`
> dépendance et pas d'enregistrement du serveur MCP dans `src`/`cli` (ni dans
> `package.json`). Ces outils sont **prévus** ; fonctionnalité équivalente aujourd'hui
> est disponible via l'API REST et la CLI (voir [API](#api) et [CLI](#cli) —
> `finish audit`, `finish release`, `/api/github`, `/api/ship-doctor`, etc.).
> Jusqu'à ce qu'un serveur MCP soit ajouté, cette table n'est **pas appelable** en tant que
> Interface "Intégration d'agent IA".

FinishOps prévoit d'exposer des outils via MCP (Model Context Protocol) pour l'intégration d'agents IA – pas encore implémentés, voir la note ci-dessus :

| Outil (prévu) | Descriptif |
|------|-------------|
| `audit_repository()` | Scanner le dépôt, lister les éléments manquants |
| `finish_project()` | Terminez toutes les tâches en file d'attente |
| `check_definition_of_done()` | Signaler l'état du DoD des jalons |
| `technical_debt()` | Mesure de la dette basée sur le sprint |
| `generate_release()` | Générer des notes de version + journal des modifications |
| `prepare_v1()` | Préparer la version candidate v1.0.0 |
| `git_status()` | Branche, état modifié, fichiers préparés/modifiés |
| `git_commit_push()` | Valider et appliquer toutes les modifications |
| `platform_create_issue()` | Créer un problème sur la plateforme détectée |
| `platform_create_release()` | Créer une version sur la plateforme détectée |

---

## Prise en charge de la plateforme

| Plateforme | CLI | Statut | Problèmes | Sorties |
|----------|-----|--------|--------|----------|
| GitHub | `gh` | ✅ Complet | ✅ | ✅ |
| GitLab | `glab` | ✅ Complet | ✅ | ✅ |
| Bitbucket | `bb` | ⚠️ Partiel | ✅ | ❌ |
| Azure DevOps | `az` | ⚠️ Partiel | ✅ | ❌ |
| Gitéa | `tea` | ✅ Complet | ✅ | ✅ |
| Forgejo | `tea` | ✅ Complet | ✅ | ✅ |

Plateforme détectée automatiquement à partir d'une URL distante. Sélection manuelle disponible.

---

## Tests


```bash
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```


Un nouveau `npx vitest run` avec l'ensemble `TEST_DATABASE_URL` signale **55 fichiers réussis (55)** et **862 tests réussis (862), 0 ignoré** — cela inclut la base de données réelle et les suites d'intégration du moteur de vérification. Un nouveau `npx vitest run` **sans** `TEST_DATABASE_URL` signale **50 fichiers réussis, 5 ignorés (55)** et **853 tests réussis, 12 ignorés (865)** ; les 5 fichiers ignorés sont les suites d'intégration de base de données/moteur de vérification. La couverture comprend la logique métier, les cas extrêmes, l'évaluation de la confiance, la génération de fichiers, les clients de la plate-forme, l'analyse, les contrôles de santé, la détection des tâches oubliées, le comportement de fermeture en cas d'échec de la session secrète, le stockage crypté des informations d'identification git, la résistance à l'injection de commandes git, l'isolation de l'espace de travail, la facturation, les rapports PDF, la couche de confiance USB+, le détecteur de simulation, les dictionnaires i18n et le moteur Migration Advisor, l'API, l'interface utilisateur et les scénarios d'acceptation. La couverture E2E du navigateur est enregistrée dans le rapport de préparation à la publication.

---

## Structure du projet


```
finishops/
├── src/
│   ├── app/                  # App Router pages and API routes
│   │   ├── api/              # audit, finish, report, security, billing, ...
│   │   ├── layout.tsx        # Locale-aware <html lang dir>
│   │   └── page.tsx
│   ├── components/           # UI panels, console, queue, charts, language switcher
│   ├── db/                   # PostgreSQL schema + connection
│   ├── i18n/                 # config, server/client helpers, locales/*.json
│   └── lib/                  # scanner, ops, trust, platform, report, jobs, security
├── cli/                      # CLI tool
├── tools/                    # mock-detector and helper tools
├── docs/                     # English docs, screenshots and licenses
├── tests/                    # Vitest suite
├── drizzle/                  # SQL migrations
├── scripts/                  # create-user and helper scripts
├── drizzle.config.ts
├── next.config.ts
└── package.json
```


---

## Pile technologique

| Couche | Technologie |
|-------|------------|
| Front-end | Next.js 16, React 19, Tailwind CSS 4 |
| Back-end | Routes API Next.js |
| Base de données | PostgreSQL 16, Drizzle ORM |
| Git | CLI spécifiques à la plate-forme (`gh`, `glab`, `bb`, `az`, `tea`) |
| Langue | TypeScript 5.9 |
| i18n | Dictionnaires JSON sans dépendance (`src/i18n/locales/*.json`) avec sélection de paramètres régionaux de cookie/requête et prise en charge RTL |
| Tests | Vitester |

---

## Scripts


```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run start        # Start production server
npm run worker       # Run background job worker
npm run create-user  # Create an admin user
npm run lint         # Run ESLint
npm run typecheck    # Type check

npx drizzle-kit push      # Push schema changes
npx drizzle-kit generate  # Generate migrations
npx drizzle-kit studio    # Open Drizzle Studio
```


---

##Documents

Documents :

- [docs/BILLING.md](docs/BILLING.md) — Infrastructure d'abonnement Stripe
- [docs/migration-advisor.md](docs/migration-advisor.md) — Architecture de Migration Advisor, notation, API et limitations connues
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — licences et attribution de packages tiers
- [docs/RELEASE-READINESS.md](docs/RELEASE-READINESS.md) — publication des tests candidats, des preuves de sécurité et de dogfood
- [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) — audit de sécurité préalable à la publication et risques restants
- [docs/BACKLOG.md](docs/BACKLOG.md) — backlog post-1.1.0 documenté
- [docs/LICENSING.md](docs/LICENSING.md) — décision relative au modèle de licence et de revenus
- [docs/FEATURES-AUDIT.md](docs/FEATURES-AUDIT.md) — instantané d'audit des fonctionnalités
- [docs/api/README.md](docs/api/README.md) — Référence API
- [docs/guides/](docs/guides/) — installation, auto-hébergement, dépannage
- [docs/examples/](docs/examples/) — Exemples de demandes d'API/CLI/de rapport
- [docs/adr/](docs/adr/), [docs/rfc/](docs/rfc/), [docs/spec/](docs/spec/) — décisions d'architecture, RFC et spécifications

Les traductions README sont liées en haut. Toute autre documentation est uniquement en anglais.

---

## Contribuer

Voir [CONTRIBUTING.md](CONTRIBUTING.md) pour les directives.

## Sécurité

Voir [SECURITY.md](SECURITY.md) pour les rapports de vulnérabilité.

## Noyau Open Source vs FinishOps Pro

Ce référentiel est le **noyau sous licence MIT** : moteur d'audit, définition de Terminé, file d'attente de fin, générateur de versions locales, Ship Doctor, travail oublié, suivi des dettes techniques, badge de santé du repo, rapport PDF, couche de confiance USB+, détecteur de simulation, interface utilisateur en 10 langues, CLI et réviseur de sécurité local **Ollama**.

**FinishOps Pro** (15 $/mois, hébergé) ajoute le côté cloud qui n'est pas dans ce dépôt : analyses hébergées et planifiées, réviseurs d'IA cloud (Claude, Codex, Gemini, OpenRouter, compatible OpenAI), vérification gérée, stockage de jetons de dépôt privé géré par tableau de bord et prise en charge prioritaire. Les variables d'environnement `GITHUB_TOKEN`/`GITLAB_TOKEN` côté serveur restent disponibles pour le clonage privé auto-hébergé. Voir [docs/LICENSING.md](docs/LICENSING.md) et [docs/BILLING.md](docs/BILLING.md).

## Licence

Le code est **MIT** — utilisez-le, auto-hébergez-le, modifiez-le. Voir [LICENSE](LICENSE) et [NOTICE](NOTICE) pour les conditions d'attribution, et [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) pour les licences tierces (y compris Sharp/libvips LGPL et caniuse-lite CC-BY-4.0).

Le **nom et la marque ne font pas partie de la subvention du MIT**. Forks doit être expédié sous un nom différent, peut indiquer « basé sur FinishOps » avec un lien, et ne doit pas impliquer une approbation. Voir [TRADEMARK.md](TRADEMARK.md).

Modèle économique et répartition des pensions public/privé : [docs/LICENSING.md](docs/LICENSING.md).

---

<div align="center">

**Construit avec soin par FinishOps**

*"Les idées sont facultatives. Les versions sont obligatoires."*

</div>
