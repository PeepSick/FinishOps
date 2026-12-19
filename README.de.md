<div align="center">

# FinishOps – Alles zu Ende bringen. Alles versenden.

**Jedes Projekt erreicht 90 %. FinishOps erreicht 100 %.**

*Autonomer Release-Ingenieur*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://www.postgresql.org)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-CCFF00)](https://orm.drizzle.team)
[![Lizenz](https://img.shields.io/badge/License-MIT-green.svg)](#license)

[Funktionen](#features) · [Screenshots](#screenshots) · [Schnellstart](#quick-start) · [API](#api) · [CLI](#cli) · [MCP](#mcp-tools) · [Plattformunterstützung](#platform-support)

**Sprachen:** Englisch · [Türkisch](README.tr.md) · [Deutsch](README.de.md) · [Französisch](README.fr.md) · [Spanisch](README.es.md) · [Portugiesisch](README.pt.md) · [Russisch](README.ru.md) · [Chinesisch](README.zh.md) · [Japanisch](README.ja.md) · [Arabisch](README.ar.md)

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

---

</div>

## Was ist FinishOps?

Sie sind mit dem Codieren fertig. 143 Commits später – kein Release, kein Changelog, README veraltet.

FinishOps ist eine **Release-Betriebskonsole**, die übernimmt, wenn der Builder stoppt. Es scannt Ihr Repo, identifiziert fehlende Teile und schließt Ihr Projekt systematisch bis zur Produktionsreife ab.

> *„Keine neue Funktion, bis der aktuelle Meilenstein die Definition of Done erreicht.“*

Der Builder-Modus ist deaktiviert. Wir fügen keine Funktionen hinzu – wir beenden, was Sie begonnen haben.

---

## Funktionen

| Funktion | Was es tut | Status |
|---------|-------------|--------|
| **Timeline™ beenden** | Visuelle Reise vom Repo bis zur Veröffentlichung. 7 Stufen, jede wird grün, wenn sie abgeschlossen ist. | ✅ Live |
| **Repo Health Badge™** | Dynamische SVG-Abzeichen für Ihre README-Datei (Bereitschaft, DoD, Aufgaben, versendet). Öffentlicher Endpunkt – direkt in jedes Repo einbetten. | ✅ Live |
| **Schiffsdoktor™** | Gesundheitscheck freigeben. Commits seit der letzten Veröffentlichung, fehlende Dateien, 0–100 Punkte. | ✅ Live |
| **Forgotten Work™** | Sucht nach vergessenen Dokumenten, Testlücken und Release-Checklistenelementen. | ✅ Live |
| **Audit Engine** | Scannt das gesamte Repo. Punkte in 6 Kategorien. Verfolgt die Schulden pro Sprint. | ✅ Live |
| **Warteschlange beenden** | Prioritätsbasierte Aufgabenliste. Fehlende Dateien werden automatisch generiert. Fertigstellung mit nur einem Klick. | ✅ Live |
| **Definition von „Fertig“** | Hard Gate: Keine Freigabe, bis alle 10 Prüfungen bestanden wurden: Funktion, Tests, Dokumente, Benchmark, Sicherheit, Sicherheitsüberprüfung, Versionshinweise, Unwired Code, Skill/MCP Trust (USB+), Verifizierung. | ✅ Live |
| **Release-Generator** | SemVer-Bumping, Versionshinweise, Änderungsprotokoll, Veröffentlichung auf mehreren Plattformen. | ✅ Live |
| **Technischer Schuldenmonitor** | Sprintbasierte Schuldenverfolgung mit visuellen Trenddiagrammen. | ✅ Live |
| **Vertrauen freigeben** | Bewertung der Kundenperspektive. Signalbasierte Vertrauensberechnung. | ✅ Live |
| **Migrationsberater** | Optionale, schreibgeschützte Informationen zur Technologiemigration: aktuelle/Zieltechnologien in freier Form, evidenzbasierte Bewertungen, Abdeckung und Vertrauen, `STAY`/optimize/partial/incremental/full/`INSUFFICIENT_EVIDENCE`-Empfehlungen, Blueprints und Markdown/JSON-Export. Niemals ein Release-Blocker. | ✅ Live |
| **Sicherheitsüberprüfung** | Multi-Modell-KI-Sicherheitsüberprüfung (lokale Ollama- oder Cloud-Prüfer) plus die deterministische USB+ Trust Layer; unterstützt das Lösen oder Akzeptieren von Risiken für Erkenntnisse. | ✅ Live |
| **USB+ Trust Layer** | Skill-/MCP-Vertragsprüfer: Erkennt nicht deklarierte Fähigkeiten (P101) und analysiert MCP-Konfigurationsberechtigungen. Wird bei jeder Sicherheitsüberprüfung deterministisch ausgeführt; auch eine DoD `skill-trust`-Prüfung. | ✅ Live |
| **Scheindetektor** | Findet leere Schaltflächen, tote Formulare, statische Datenbildschirme, verschluckte Fehler und verwaiste API-Endpunkte. Füttert die DoD-`unwired-code`-Prüfung (`mock-high` / `mock-medium`) mit Baseline- und SARIF-Ausgabe. | ✅ Live |
| **PDF-Bericht** | Eigenständiger HTML-Bericht mit Druck-/PDF-Modus (`/api/report`, `?format=pdf`, `?download=1`). Der Browser erzeugt das PDF; Der Server bündelt Chromium nicht. | ✅ Live |
| **Projektquelle** | Zeigen Sie FinishOps auf ein beliebiges Repository – fügen Sie eine öffentliche Git-URL ein (automatisch auf `.workspaces/` geklont), **laden Sie einen Ordner von Ihrem eigenen Computer hoch**, durchsuchen und wählen Sie ein **lokales Serververzeichnis** (nur für Administratoren; erfordert `FINISHOPS_LOCAL_ROOTS`) oder klonen Sie ein **privates** Repo mit serverseitigem `GITHUB_TOKEN`/`GITLAB_TOKEN`; Das Speichern eines GitHub/GitLab-Tokens über das Dashboard (**Privater Repo-Zugriff**) ist eine **Pro-Funktion**. | ✅ Live |
| **10-sprachige Benutzeroberfläche** | Türkisch (Standard), Englisch, Deutsch, Französisch, Spanisch, Portugiesisch, Russisch, Chinesisch, Japanisch und Arabisch (RTL). Die Auswahl wird im Cookie `fo_lang` gespeichert; `?lang=` funktioniert beim ersten Besuch. Fehlende Schlüssel fallen auf Englisch und dann auf Türkisch zurück. | ✅ Live |
| **Konto** | In-App-Passwortänderung für den angemeldeten Administrator – keine CLI erforderlich. | ✅ Live |
| **Plan und Abrechnung** | Stripe Pro-Abonnement (Checkout, Abrechnungsportal, Status, Webhook). Die Website arbeitet weiterhin am kostenlosen Plan ohne Stripe-Schlüssel. | ✅ Live |

---

## Migrationsberater

**Schreiben Sie nicht um, was bereits funktioniert. Migrieren Sie, worauf es wirklich ankommt.**

Migration Advisor ist ein optionales, schreibgeschütztes Modul, das bei der Entscheidung hilft, ob eine Technologiemigration notwendig, wirtschaftlich, sicher und technisch machbar ist – anstatt davon auszugehen, dass eine Neufassung immer besser ist.

- **Freiformanalyse:** Wählen Sie eine beliebige aktuelle und Zieltechnologie (oder lassen Sie das Ziel leer); unterstützt Sprachen, Desktop/Mobilgeräte, Frameworks, Datenbanken, Laufzeiten, APIs, Architektur und Bereitstellung.
- **Evidenzbasierte Entscheidungsmaschine:** vergleicht `STAY`, `STAY_AND_OPTIMIZE`, `PARTIAL_MIGRATION`, `INCREMENTAL_MIGRATION` und `FULL_MIGRATION` anhand von 14 gewichteten Kriterien; gibt `INSUFFICIENT_EVIDENCE` zurück, wenn die Abdeckung zu gering ist. Die Bewertungen enthüllen `discoveryCoverage`, `decisionEvidenceCoverage`, `confidence`, Blocker und betroffene Komponenten.
- **Blueprint und Benchmark-Plan:** bietet einen Stufenplan, eine Rollback-Strategie, eine Paritäts-Checkliste und einen Benchmark-/PoC-Plan, wenn eine Migration vorgeschlagen wird, oder einen Optimierungsplan, wenn die Migration vorgeschlagen wird. Die Benchmark-Ausführung erfordert eine ausdrückliche Genehmigung und nutzt den vorhandenen Safe Runner, der den FinishOps-Host selbst misst (nicht das verbundene Repo oder die Zieltechnologie); gemessene und geschätzte Werte bleiben getrennt.
- **Ausgaben:** 9 Dashboard-Bildschirme, Markdown- und JSON-Export (`/api/migration/export?format=...`), eine quellgestützte Kompatibilitätstabelle, Überprüfungsmarkierungen und geheime Schwärzung.
- **Sicherheitsgrenze:** standardmäßig schreibgeschützt; Bearbeitet niemals Repository-Dateien, installiert niemals Abhängigkeiten, führt Repository-Anweisungen aus oder sendet Quellcode extern. Die Empfehlung ist optional und **niemals ein Release-Blocker**.

Informationen zu Architektur, Bewertungsgewichtungen, API und bekannten Einschränkungen finden Sie unter [docs/migration-advisor.md](docs/migration-advisor.md).

---

## Screenshots

### Demo (GIF)

![FinishOps-Demo: Sprache der Benutzeroberfläche wechseln und Bericht öffnen](docs/screenshots/demo.gif)

*Zusammengestellt aus echten Browser-Screenshots der laufenden App: Englisch → Türkisch → Arabisch (RTL) und der Berichtsvorschau bei `/api/report`.*

### Dashboard-Übersicht

![Dashboard-Übersicht mit Release Readiness, Completion Engine und Project Auditor](docs/screenshots/dashboard-overview.png)

*Veröffentlichungsbereitschaft, Kategoriebewertungen in Completion Engine und das Live-Project-Auditor-Protokoll.*

### Projektquelle und Repo-Gesundheitsabzeichen

![Project Source- und Repo Health Badge-Panels](docs/screenshots/project-source.png)

*Verbinden Sie eine Git-URL, ein Serververzeichnis oder einen hochgeladenen Ordner; Pro-Dashboard-Token-Speicher; Abzeichen kopieren Markdown.*

### Definition von „Fertig“.

![Fertigstellungswarteschlange und die 10-Punkte-Checkliste „Definition of Done“](docs/screenshots/definition-of-done.png)

*Fertigstellungswarteschlange auf der linken Seite und das 10-Punkte-Definition-of-Done-Tor auf der rechten Seite.*

### Sicherheitsüberprüfung

![Security Review, Technical Debt Monitor und AI Rules Panels](docs/screenshots/security-review.png)

*Sicherheitsüberprüfung mit Prüferauswahl, plus Technical Debt Monitor und AI Rules & Personas.*

### Sprachumschalter (Englisch / Türkisch / Arabisch)

![Vergleich der englischen, türkischen und arabischen RTL-Schnittstellen](docs/screenshots/language-switcher.png)

*Die gleiche Konsole in Englisch, Türkisch und Arabisch. Arabisch schaltet die Seite auf `dir="rtl"` um; Noch nicht übersetzte Schlüssel werden auf Englisch zurückgesetzt.*

### Vorschau des PDF-Berichts

![Berichtsvorschau unter /api/report](docs/screenshots/pdf-report.png)

*Der von `/api/report` erstellte Bericht: Gesamtbewertung, Kategoriebewertungen, 10-Punkte-DoD-Tabelle und die vollständige Audit-Aufschlüsselung. Verwenden Sie den Druckdialog des Browsers oder `?format=pdf`, um es als PDF zu speichern.*

### Migrationsberater

![Technology Discovery-Bildschirm im Migration Advisor](docs/screenshots/migration-discovery.png)

![Migrationsvergleichsbildschirm im Migrationsratgeber](docs/screenshots/migration-comparison.png)

![Bildschirm „Endgültige Empfehlung“ im Migrationsratgeber](docs/screenshots/migration-recommendation.png)

*Technologieerkennung, Migrationsvergleich und abschließende Empfehlung der laufenden App. Die restlichen Bildschirme sind in `docs/screenshots/migration-*.png`; Details in [docs/migration-advisor.md](docs/migration-advisor.md).*

---

## Schnellstart

### Voraussetzungen

- Node.js 22+
- PostgreSQL 16+
- Git
- Plattform-CLI (optional): `gh`, `glab`, `bb`, `az` oder `tea`

### Installieren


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


Generieren Sie ein echtes Sitzungsgeheimnis (der Server weigert sich, mit einem schwachen Wert oder einem Platzhalterwert in der Produktion zu starten):


```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```


Öffnen Sie [http://localhost:3000](http://localhost:3000)

> **Authentifizierung:** Für FinishOps ist eine Anmeldung erforderlich. Erstellen Sie vor der ersten Ausführung ein Administratorkonto:
> 
```bash
> npm run create-user <username> <password>
> ```

>
> **Hintergrund-Worker:** `POST /api/audit` Von der Konsole aus werden Sicherheitsüberprüfungen und Benchmark-Jobs in PostgreSQL in die Warteschlange gestellt und von einem separaten Worker-Prozess verarbeitet. Führen Sie `npm run worker` in einem zweiten Terminal mit demselben `.env` aus. Ohne sie bleiben diese Jobs `pending`. (`POST /api/audit?sync=true` ist nur ein lokaler synchroner Legacy-Pfad.)
>

### CLI-Installation


```bash
cd cli
npm link

finish audit      # Scan repository
finish doctor     # Health check
finish ship       # Pre-ship validation
finish release    # Create release
finish status     # Project status
```


### Umgebungsvariablen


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


### USB+ Trust Layer und Scheindetektor

Zwei unabhängige Prüfungen sind in das FinishOps-Audit und das „Definition of Done“-Gate integriert:

- **USB+ Trust Layer (`src/lib/security/usbplus.ts`)** – [PeepSick/usbplus](https://github.com/PeepSick/usbplus)
  deterministischer TypeScript-Port der `usb secscan`-Engine (MIT). Es scannt
  `.claude/skills/*/SKILL.md`-, `skills/**`-, `.cursor/rules/*.mdc`- und MCP-Konfigurationen
  (`.mcp.json`, `.cursor/mcp.json`, ...) im Repository. Es vergleicht den erklärten Zweck
  mit tatsächlichem Verhalten: zum Beispiel eine Fähigkeit, die vorgibt, „Wetter abzurufen“, aber liest
  `.ssh/id_rsa` führt zu einem **P101 (nicht deklarierte Fähigkeit)**-Ergebnis. Befunde werden schriftlich festgehalten
  zu `security_findings` mit `reportedBy: ["usb-plus"]` und **läuft automatisch bei jedem
  Sicherheitsüberprüfung** (auch ohne KI-Prüfer). Prüfelement **`skill-trust`** ist 100, wenn
  Das Repo hat keine Skill-/MCP-Definitionen (außerhalb des Geltungsbereichs, wie im Hinweis angegeben), fällt auf
  Verstöße und blockiert die Freigabe durch das DoD-Element **`skill-trust`**. Es ist deterministisch
  und kostenlos (nicht Pro).
- **Mock-Detektor (`src/lib/mock-detector.ts` + `tools/mock-detector.mjs`)** – findet
  „geschriebener, aber nicht verdrahteter“ Code (leere Schaltflächen, tote Formulare, statische Datenbildschirme, verschluckt).
  Fehler, falsches Verhalten, verwaiste API-Endpunkte, ...). Es läuft als untergeordneter Prozess mit
  `--json --all` und ist zwei Prüfelementen zugeordnet: **`mock-high`** (hoher Schweregrad) und
  **`mock-medium`** (mittel/niedrig). Es schließt die beiden bekannten blinden Flecken von `unwired-detector`
  (Nur-Test-Export, Client → fehlende Route) bei gleichzeitiger Bereitstellung einer breiteren Abdeckung. Die
  `unwired-code` DoD-Gegenstand erfordert jetzt auch `mock-high` >= 100. Wenn die Engine ausfällt, wird die
  Das Element ist **0 (kein Beweis)** und wird nicht stillschweigend übergeben.
  Die eigene CLI der Engine unterstützt `--baseline=FILE` / `--write-baseline` (akzeptieren bekannt).
  Erkenntnisse; nur NEUE hohe Ergebnisse schlagen fehl `--strict`), `--sarif=FILE` (SARIF 2.1.0 für GitHub
  Code-Scannen), `--summary` (`byKind` in JSON). Jeder Befund hat einen stabilen `id`
  (Fingerabdruck) unabhängig von Zeilennummern.

---

### Verifizierung DoD-Überprüfung

Wenn `VERIFICATION_ENGINE_URL` + `VERIFICATION_ENGINE_TOKEN` konfiguriert sind,
`POST /api/audit` (der eigentliche „Scan“-Auftragspfad – `src/lib/jobs/handlers-scan.ts`)
sendet eine echte `POST /v1/verify`-Anfrage an den separaten, unabhängigen
Verification Engine-Dienst (eigenes Repository) (`src/lib/verification-client.ts`;
es findet kein Import zwischen den Projekten statt, nur HTTP). Die Antwort (a
`VerificationResult` + `Evidence[]` passend zum Vertrag, validiert mit dem
lokales Schema in `src/lib/contract.ts`) wird im `verification_runs` beibehalten
Tabelle (`src/lib/verification-store.ts`) – die vorhandene, nie gelesene Tabelle
Die Tabelle `securityVerifications` wurde bewusst nicht wiederverwendet (siehe Kommentar in
`src/db/schema.ts`: andere Felder/Form, nicht verkabelt).

Die `verification`-Prüfung wurde zur Definition of Done hinzugefügt (`computeDod`,
`src/lib/ops.ts`) hat drei Zustände:

- **Nicht konfiguriert** (keine Umgebung): Die Prüfung lautet `done: true` mit dem Hinweis
  „nicht konfiguriert“ – es **blockiert die Freigabe nicht** (eine bewusste Entscheidung).
  bestehende selbstgehostete Nutzung funktioniert weiterhin).
- **Konfiguriert, letzter Lauf `passed`:** `done: true`.
- **Konfiguriert, aber nie ausgeführt / letzte Ausführung nicht `passed` / VE nicht erreichbar oder
  Zeitüberschreitung:** `done: false` mit einem expliziten Fehlerhinweis – es ist nicht stillschweigend
  bestanden und die Freigabe bleibt gesperrt.

End-to-End-Beweis: `tests/verification-engine-integration.test.ts` – beginnt
der echte Verifizierungs-Engine-Server (`node src/server.ts`) als separater Server
Prozess (`child_process.spawn`, echter TCP-Port) und führt den echten Jobpfad aus
(`POST /api/audit` → „Scan“-Auftrag → `handlers-scan.ts`) gegen einen echten Test
Postgres (`TEST_DATABASE_URL`, Name muss mit `_test` enden). Keine Schein-VE.
Ohne `TEST_DATABASE_URL` wird die Suite mit `[SKIP]` explizit übersprungen
(gleiches Muster wie `release-db-integration.test.ts`).

---

## Architektur

FinishOps ist eine Next.js 16 App Router-Anwendung, die von PostgreSQL über Drizzle ORM unterstützt wird.

- **Serverrouten** (`src/app/api/**`) verarbeiten Repository-Scans, Projektbindung, Jobs, Berichte, Sicherheitsüberprüfung, Abrechnung und GitHub/GitLab-Vorgänge. Scans werden als Snapshot gespeichert und über `/api/state` an das Dashboard bereitgestellt.
- **Scanner** (`src/lib/scanner.ts`, `scanner-i18n.ts`) wertet Dokumentation, Tests, Sicherheit, Release, Architektur und Unwired-Code-Elemente aus. Dokumentationsprüfungen sind mehrsprachig (10 Gebietsschemas) und die Anforderungen an Dokumentationsschlüsselwörter werden weiterhin sowohl von englischen als auch von türkischen Begriffen erfüllt.
- **Definition von „Fertig“** (`computeDod`, `src/lib/ops.ts`) sperrt `/api/release` bei 10 Prüfungen; Optionale Verification Engine- und USB+ Trust Layer-Prüfungen sind integriert, ohne die selbst gehostete Nutzung zu unterbrechen.
- **Worker und Jobs** (`src/worker.ts`, `src/lib/jobs/**`) verarbeiten lang laufende Scans, Sicherheitsüberprüfungen und Benchmarks. Durch die Isolierung des Arbeitsbereichs pro Benutzer bleiben Ziele, Klone und Anmeldeinformationen getrennt.
- **Frontend** (`src/components/**`) rendert die Konsole, die Warteschlange, die DoD-Checkliste, das Sicherheitspanel, Berichte und den Sprachumschalter. Der Berichtsrenderer (`src/lib/report.ts`) erzeugt ein eigenständiges HTML-Dokument; PDF wird durch den Druckdialog des Browsers erstellt, nicht durch serverseitiges Chromium.
- **i18n** (`src/i18n/`) ist abhängigkeitsfrei: JSON-Wörterbücher unter `src/i18n/locales/`, ein serverseitiger `cookies()`-Reader für `<html lang dir>` und ein Client-Anbieter, der die Dokumentsprache/-richtung und das `fo_lang`-Cookie ohne ein Neuladen der Seite aktualisiert.
- **MCP ist noch nicht implementiert** – es gibt keine `@modelcontextprotocol`-Abhängigkeit oder MCP-Serverregistrierung in `src`/`cli`; siehe [MCP Tools](#mcp-tools) unten.

---

## Dashboard

| Panel | Beschreibung |
|-------|-------------|
| **Release Readiness™** | Kreisförmiges Zifferblatt, das den Gesamtabschluss in % anzeigt. Ziel: 100 %. |
| **Completion Engine** | Balkendiagramm über 6 Kategorien: Architektur (15 %), Tests (20 %), Dokumentation (15 %), Sicherheit (15 %), Release (15 %), Unwired Code (20 %). |
| **Projektprüfer** | Protokoll im Terminal-Stil, das die Scan-Ergebnisse in Echtzeit anzeigt. |
| **Next Action Board™** | Die wichtigsten Aufgaben, die als Nächstes erledigt werden müssen. |
| **Queue beenden™** | Vollständige Aufgabenliste mit Prioritätsausweisen (Kritisch → Niedrig), Erledigung mit einem Klick und automatisch generierten fehlenden Dateien. |
| **Definition von Done™** | 10-Punkte-Checkliste für Gating-Releases: Funktion, Tests, Dokumente, Benchmark, Sicherheit, Sicherheitsüberprüfung, Versionshinweise, Unwired Code, Skill/MCP Trust (USB+), Verifizierung. |
| **Release-Generator** | Status „Gesperrt/Entsperrt/Ausgeliefert“, SemVer-Bump, Versionshinweise, Änderungsprotokoll und Versionsbump. |
| **Git-Plattform** | Branch-Status, Commit, Push, Issues, Releases – alle unterstützten Plattformen. |
| **Projektquelle** | Verbinden Sie ein Repo über URL, Serverpfad oder hochgeladenen Ordner; Der private Repo-Token-Speicher des Dashboards ist Pro (Env-Tokens sind der Self-Host-Fallback); richtet den Scan erneut aus. |
| **Repo Health Badge™** | Live-SVG-Abzeichen und kopierfertiger Markdown. |
| **Sicherheitsüberprüfung™** | Multi-Modell-KI-Überprüfung (Ollama lokal, Cloud-Prüfer bei Konfiguration), USB+ Trust Layer-Ergebnisse, Beheben oder Akzeptieren von Risiken. |
| **Technischer Schuldenmonitor™** | Sprintbasierter Schuldentrend und offenes Schuldenziel. |
| **Ship Doctor™ / Forgotten Work™** | Geben Sie Gesundheitsprüfungen und die Erkennung vergessener Arbeiten frei. |
| **PDF-Bericht** | Öffnen/laden Sie einen eigenständigen Bericht über `/api/report` herunter. |
| **Migrationsberater** | Optionale schreibgeschützte Technologiemigrationsanalyse: 9 Bildschirme (Technology Discovery → Migration Blueprint), Evidence Inspector, Markdown/JSON-Export und Benchmark/PoC-Plan. |
| **KI-Regeln und Personas** | Agentenberechtigungsmatrix, Kundenregeln, Builder-Anforderungssimulator. |
| **Sprachumschalter** | Header-Dropdown für 10 Gebietsschemas; Aktualisiert die Benutzeroberfläche live und legt `fo_lang` fest. |
| **Konto** | Ändern Sie das Admin-Passwort. |
| **Plan und Abrechnung** | Aktueller Plan, Upgrade auf Pro, Stripe-Portal, Abonnementstatus. |

---

## API

| Methode | Endpunkt | Beschreibung |
|--------|----------|-------------|
| `GET` | `/api/state` | Vollständiger Projekt-Snapshot |
| `GET` | `/api/health` | Gesundheitscheck |
| `POST` | `/api/audit` | Repository scannen |
| `POST` | `/api/finish` | Nächste oder ausgewählte Aufgabe abschließen |
| `GET` | `/api/readiness` | Readiness Score und DoD |
| `GET` | `/api/technical-debt` | Daten zur Schuldenentwicklung |
| `GET` | `/api/release` | Release-Status |
| `POST` | `/api/release` | Release erstellen (DoD erforderlich) |
| `GET` | `/api/report` | Eigenständiger HTML-Bericht (`?format=pdf`, `?download=1`; Sitzung erforderlich) |
| `POST` | `/api/deny` | Ablehnung des Datensatzbereichs |
| `POST` | `/api/reset` | Arbeitsbereich zurücksetzen |
| `GET` | `/api/github` | Git-Status + Plattformerkennung |
| `POST` | `/api/github` | Git-/Plattform-Operationen |
| `POST` | `/api/ship-doctor` | Release-Gesundheitscheck |
| `POST` | `/api/forgotten` | Scan vergessener Arbeiten |
| `POST` | `/api/auth/login` | Authentifizieren, Sitzungscookie setzen |
| `POST` | `/api/auth/register` | Erstellen Sie ein kostenloses Konto |
| `POST` | `/api/auth/logout` | Sitzung löschen |
| `POST` | `/api/auth/change-password` | Passwort ändern (Sitzung erforderlich) |
| `GET` | `/api/project` | Stammverzeichnis des aktuellen Scanziels |
| `POST` | `/api/project` | Scanziel festlegen – Git-URL (geklont) oder lokaler Pfad |
| `GET` | `/api/project/ls` | Unterverzeichnisse eines Serverpfads auflisten (Sitzung erforderlich) |
| `POST` | `/api/project/upload` | Laden Sie einen Projektordner aus dem Browser hoch |
| `POST` | `/api/project/token` | Speichern Sie GitHub/GitLab-Token für private Repos (Pro Write; `GET`-Status bleibt kostenlos) |
| `GET` | `/api/badge` | Repo Health Badge SVG (öffentlich, keine Authentifizierung). Typen: `readiness`, `dod`, `tasks`, `shipped` |
| `GET` / `POST` | `/api/jobs`, `/api/jobs/poll`, `/api/jobs/[id]` | Hintergrundjobwarteschlange und Status |
| `GET` | `/api/migration/discovery` | Informationen zum Migration Advisor-Repository (schreibgeschützt, Sitzung erforderlich) |
| `POST` / `GET` | `/api/migration/analyze` | Führen Sie die Entscheidungsanalyse des Migration Advisor aus (JSON-Körper oder Abfrageparameter) |
| `POST` / `GET` | `/api/migration/export` | Migration Advisor-Analyse als JSON oder Markdown exportieren (`?format=json\|markdown`) |
| `POST` | `/api/migration/benchmark` | Stellen Sie den vorhandenen sicheren Benchmark-Job nur dann in die Warteschlange, wenn der Körper `approve: true` | hat
| `GET` | `/api/security` | Stand und Ergebnisse der Sicherheitsüberprüfung |
| `POST` | `/api/security/review` | Sicherheitsüberprüfung durchführen |
| `POST` | `/api/security/verify` | Überprüfen Sie ein Ergebnis mit einem konfigurierten Prüfer |
| `POST` | `/api/security/resolve`, `/api/security/accept-risk` | Lösen oder akzeptieren Sie das Risiko für einen Befund |
| `POST` | `/api/billing/checkout`, `/api/billing/portal` | Starten Sie Stripe Checkout oder Billing Portal (Sitzung erforderlich) |
| `GET` | `/api/billing/status` | Abrechnungsstatus (Sitzung erforderlich) |
| `POST` | `/api/billing/webhook` | Stripe-Webhook (öffentlich, Signatur überprüft) |

### POST /api/github

Einheitliche API für alle Git-Plattformen.


```json
{
  "action": "commit-and-push",
  "message": "fix: resolve timeout issue",
  "platform": "github"
}
```


**Actions:** `status`, `commit`, `push`, `commit-and-push`, `create-issue`, `list-issues`, `create-release`, `list-releases`, `add-tag`, `detect-platform`, `list-platforms`

**Plattformen:** `github`, `gitlab`, `bitbucket`, `azure`, `gitea`, `forgejo`

---

## CLI


```bash
finish audit      # Scan repository structure
finish doctor     # Health check with diagnosis
finish ship       # Pre-ship validation
finish release    # Create release (requires DoD)
finish status     # Show project status
```


---

## MCP-Tools

> **Ehrlichkeitshinweis (FO-1):** Die folgende Tabelle beschreibt **keinen** echten MCP
> (Model Context Protocol) Server noch – es gibt keinen `@modelcontextprotocol`
> Abhängigkeit und keine MCP-Serverregistrierung in `src`/`cli` (noch in
> `package.json`). Diese Tools sind **geplant**; heute gleichwertige Funktionalität
> ist über die REST-API und CLI verfügbar (siehe [API](#api) und [CLI](#cli) —
> `finish audit`, `finish release`, `/api/github`, `/api/ship-doctor` usw.).
> Bis ein MCP-Server hinzugefügt wird, ist diese Tabelle als **nicht aufrufbar**
> Schnittstelle „AI-Agent-Integration“.

FinishOps plant, Tools über MCP (Model Context Protocol) für die KI-Agenten-Integration bereitzustellen – noch nicht implementiert, siehe Hinweis oben:

| Werkzeug (geplant) | Beschreibung |
|------|-------------|
| `audit_repository()` | Repository scannen, fehlende Elemente auflisten |
| `finish_project()` | Alle Aufgaben in der Warteschlange abschließen |
| `check_definition_of_done()` | Meilenstein-DoD-Status melden |
| `technical_debt()` | Sprintbasierte Schuldenmessung |
| `generate_release()` | Versionshinweise + Änderungsprotokoll generieren |
| `prepare_v1()` | Bereiten Sie den Release Candidate für Version 1.0.0 vor |
| `git_status()` | Zweig, Dirty-Status, bereitgestellte/geänderte Dateien |
| `git_commit_push()` | Alle Änderungen festschreiben und übertragen |
| `platform_create_issue()` | Problem auf erkannter Plattform erstellen |
| `platform_create_release()` | Release auf erkannter Plattform erstellen |

---

## Plattformunterstützung

| Plattform | CLI | Status | Probleme | Veröffentlichungen |
|----------|-----|--------|--------|----------|
| GitHub | `gh` | ✅ Voll | ✅ | ✅ |
| GitLab | `glab` | ✅ Voll | ✅ | ✅ |
| Bitbucket | `bb` | ⚠️ Teilweise | ✅ | ❌ |
| Azure DevOps | `az` | ⚠️ Teilweise | ✅ | ❌ |
| Gitea | `tea` | ✅ Voll | ✅ | ✅ |
| Forgejo | `tea` | ✅ Voll | ✅ | ✅ |

Plattform wird automatisch anhand der Remote-URL erkannt. Manuelle Auswahl verfügbar.

---

## Testen


```bash
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```


Ein neuer `npx vitest run` mit `TEST_DATABASE_URL`-Set meldet **55 bestandene Dateien (55)** und **862 bestandene Tests (862), 0 übersprungen** – dazu gehören die echten Datenbank- und Verification Engine-Integrationssuiten. Ein neuer `npx vitest run` **ohne** `TEST_DATABASE_URL` meldet **50 bestandene Dateien, 5 übersprungen (55)** und **853 bestandene Tests, 12 übersprungen (865)**; Bei den 5 übersprungenen Dateien handelt es sich um die Datenbank-/Verification Engine-Integrationspakete. Die Abdeckung umfasst Geschäftslogik, Randfälle, Vertrauensbewertung, Dateigenerierung, Plattform-Clients, Scannen, Gesundheitsprüfungen, Erkennung vergessener Arbeit, Verhalten beim Schließen von Sitzungsgeheimnissen, verschlüsselte Speicherung von Git-Anmeldeinformationen, Widerstand gegen Git-Befehlsinjektion, Arbeitsbereichsisolierung, Abrechnung, PDF-Berichte, USB+ Trust Layer, Mock-Detector, i18n-Wörterbücher und die Migration Advisor-Engine, API, Benutzeroberfläche und Akzeptanzszenarien. Die Browser-E2E-Abdeckung wird im Veröffentlichungsbereitschaftsbericht aufgezeichnet.

---

## Projektstruktur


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

## Tech-Stack

| Schicht | Technologie |
|-------|------------|
| Frontend | Next.js 16, React 19, Tailwind CSS 4 |
| Backend | Next.js API-Routen |
| Datenbank | PostgreSQL 16, Drizzle ORM |
| Git | Plattformspezifische CLIs (`gh`, `glab`, `bb`, `az`, `tea`) |
| Sprache | TypeScript 5.9 |
| i18n | Abhängigkeitsfreie JSON-Wörterbücher (`src/i18n/locales/*.json`) mit Cookie-/Abfragegebietsschemaauswahl und RTL-Unterstützung |
| Testen | Vitest |

---

## Skripte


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

## Dokumentation

Dokumentation:

– [docs/BILLING.md](docs/BILLING.md) – Stripe-Abonnement-Infrastruktur
– [docs/migration-advisor.md](docs/migration-advisor.md) – Migration Advisor-Architektur, Bewertung, API und bekannte Einschränkungen
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) – Paketlizenzen und Namensnennung von Drittanbietern
- [docs/RELEASE-READINESS.md](docs/RELEASE-READINESS.md) – Release-Kandidatentest, Sicherheits- und Dogfood-Beweise
- [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) – Sicherheitsüberprüfung vor der Veröffentlichung und verbleibende Risiken
– [docs/BACKLOG.md](docs/BACKLOG.md) – dokumentierter Rückstand nach 1.1.0
- [docs/LICENSING.md](docs/LICENSING.md) – Entscheidung über Lizenz und Erlösmodell
– [docs/FEATURES-AUDIT.md](docs/FEATURES-AUDIT.md) – Snapshot der Funktionsprüfung
– [docs/api/README.md](docs/api/README.md) – API-Referenz
- [docs/guides/](docs/guides/) – Installation, Selbsthosting, Fehlerbehebung
– [docs/examples/](docs/examples/) – API/CLI/Berichtsanforderungsbeispiele
- [docs/adr/](docs/adr/), [docs/rfc/](docs/rfc/), [docs/spec/](docs/spec/) – Architekturentscheidungen, RFCs und Spezifikationen

README-Übersetzungen sind oben verlinkt. Die gesamte andere Dokumentation ist nur auf Englisch verfügbar.

---

## Mitwirken

Richtlinien finden Sie unter [CONTRIBUTING.md](CONTRIBUTING.md).

## Sicherheit

Informationen zu Schwachstellenberichten finden Sie unter [SECURITY.md](SECURITY.md).

## Open Source Core vs. FinishOps Pro

Dieses Repository ist der **MIT-lizenzierte Kern**: Audit-Engine, Definition of Done, Finish-Warteschlange, lokaler Release-Generator, Ship Doctor, vergessene Arbeit, Nachverfolgung technischer Schulden, Repo-Gesundheitsabzeichen, PDF-Bericht, USB+ Trust Layer, Mock-Detector, 10-sprachige Benutzeroberfläche, CLI und der lokale **Ollama**-Sicherheitsprüfer.

**FinishOps Pro** (15 $/Monat, gehostet) fügt die Cloud-Seite hinzu, die nicht in diesem Repository enthalten ist: gehostete und geplante Scans, Cloud-KI-Prüfer (Claude, Codex, Gemini, OpenRouter, OpenAI-kompatibel), verwaltete Überprüfung, über das Dashboard verwaltete private Repository-Token-Speicherung und Prioritätsunterstützung. Serverseitige `GITHUB_TOKEN`/`GITLAB_TOKEN`-Umgebungsvariablen bleiben für das private Klonen auf dem Selbsthost verfügbar. Siehe [docs/LICENSING.md](docs/LICENSING.md) und [docs/BILLING.md](docs/BILLING.md).

## Lizenz

Der Code lautet **MIT** – verwenden Sie ihn, hosten Sie ihn selbst, ändern Sie ihn. Siehe [LICENSE](LICENSE) und [NOTICE](NOTICE) für die Namensnennungsbedingungen und [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) für Lizenzen von Drittanbietern (einschließlich Sharp/Libvips LGPL und Caniuse-Lite CC-BY-4.0).

Der **Name und die Marke sind nicht Teil des MIT-Stipendiums**. Forks müssen unter einem anderen Namen ausgeliefert werden, dürfen mit einem Link „basierend auf FinishOps“ sagen und dürfen keine Billigung implizieren. Siehe [TRADEMARK.md](TRADEMARK.md).

Geschäftsmodell und die öffentliche/private Repo-Aufteilung: [docs/LICENSING.md](docs/LICENSING.md).

---

<div align="center">

**Mit Sorgfalt von FinishOps gebaut**

*„Ideen sind optional. Veröffentlichungen sind obligatorisch.“*

</div>
