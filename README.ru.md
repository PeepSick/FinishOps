<div align="center">

# FinishOps — Закончите всё. Отправьте всё.

**Каждый проект доходит до 90%. FinishOps довесёт его до 100%.**

*Автономный инженер-релизмейкер*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://www.postgresql.org)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-CCFF00)](https://orm.drizzle.team)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](#license)

[Features](#features) · [Screenshots](#screenshots) · [Quick Start](#quick-start) · [API](#api) · [CLI](#cli) · [MCP](#mcp-tools) · [Platform Support](#platform-support)

**Языки:** Английский · [Турецкий](README.tr.md) · [Немецкий](README.de.md) · [Французский](README.fr.md) · [Испанский](README.es.md) · [Португальский](README.pt.md) · [Русский](README.ru.md) · [Китайский](README.zh.md) · [Японский](README.ja.md) · [Арабский](README.ar.md)

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

---

</div>

## Что такое FinishOps?

Вы закончили писать код. После 143 коммитов — нет релиза, нет журнала изменений, README устарело.

FinishOps — это **консоль операций по выпуску**, которая берёт на себя работу, когда разработчик останавливается. Она сканирует ваш репозиторий, выявляет недостающие элементы и систематически завершает подготовку вашего проекта к релизу.

> *«Новый функционал не будет добавляться до тех пор, пока текущий маилстоун не достигнет Definition of Done».*

Режим Builder выключен. Мы не добавляем функции — мы заканчиваем то, что вы начали.

---

## Особенности

| Feature | Что он делает | Status |
|---------|-------------|--------|
| **Finish Timeline™** | Визуальный путь от репозитория к релизу. 7 этапов, каждый из которых становится зелёным при завершении. | ✅ Live |
| **Repo Health Badge™** | Динамические SVG-значки для вашего README (готовность, DoD, задачи, shipped). Публичный endpoint — можно встраивать напрямую в любой репозиторий. | ✅ Live |
| **Ship Doctor™** | Проверка здоровья релиза. Коммиты с последнего релиза, недостающие файлы, оценка от 0 до 100. | ✅ Live |
| **Forgotten Work™** | Сканирует забытые документы, пробелы в тестах, пункты чек-листа релиза. | ✅ Live |
| **Audit Engine** | Сканирует весь репозиторий. Оценивает по 6 категориям. Отслеживает технический долг за спринт. | ✅ Live |
| **Finish Queue** | Список задач с приоритетами. Автоматически создаёт недостающие файлы. Завершение в один клик. | ✅ Live |
| **Definition of Done** | Жёсткий контрольный пункт: нет релиза, пока не пройдены все 10 проверок: Функциональность, Тесты, Документы, Бенчмаркинг, Безопасность, Обзор безопасности, Сводка по выпуску, Незашифрованный код, Доверие к навыкам/MCP (USB+), Валидация. | ✅ Live |
| **Release Generator** | Обновление SemVer, сводка релиза, журнал изменений, публикация на нескольких платформах. | ✅ Live |
| **Technical Debt Monitor** | Отслеживание технического долга по спринтам с визуальными графиками трендов. | ✅ Live |
| **Release Trust** | Оценочный рейтинг с точки зрения клиента. Расчёт доверия на основе сигналов. | ✅ Live || **Миграционный советник** | Опциональный модуль разведданных о миграции технологий только для чтения: свободная форма текущих/целевых технологий, оценки на основе доказательств, покрытие и уверенность, рекомендации `STAY`/optimize/partial/incremental/full/`INSUFFICIENT_EVIDENCE`, схемы (blueprints) и экспорт в Markdown/JSON. Никогда не является причиной остановки выпуска. | ✅ Live |
| **Ревизия безопасности** | Многомоделный ИИ-ревизор безопасности (локальный Ollama или облачные ревизоры) плюс детерминированный USB+ Trust Layer; поддерживает разрешение рисков для находок или принятие их. | ✅ Live |
| **Слой доверия USB+** | Верификатор контрактов Skill/MCP: обнаруживает неподтверждённые возможности (P101) и анализирует права доступа в конфигурации MCP. Работает детерминированно при каждой ревизии безопасности; также является проверкой `skill-trust` DoD. | ✅ Live |
| **mock-detector** | Находит пустые кнопки, нерабочие формы, экраны со статичными данными, заглатываемые ошибки и сиротские API-эндпоинты. Поставляет данные для проверки `unwired-code` DoD (`mock-high` / `mock-medium`) с выходным форматом базовой строки и SARIF. | ✅ Live |
| **Отчёт PDF** | Самодостаточный HTML-отчёт с режимом печати/PDF (`/api/report`, `?format=pdf`, `?download=1`). Браузер создаёт PDF; сервер не включает Chromium в пакетную сборку. | ✅ Live |
| **Источник проекта** | Привлекайте FinishOps к любому репозиторию: вставьте публичный URL Git (автоматически клонируется в `.workspaces/`), **загрузите папку с вашего компьютера**, просмотрите и выберите **локальное на сервере директорию** (только администратор; требуется `FINISHOPS_LOCAL_ROOTS`) или клонируйте **частный** репозиторий с серверной стороны `GITHUB_TOKEN`/`GITLAB_TOKEN`; сохранение токена GitHub/GitLab из панели управления (**Доступ к частным репозиториям**) — функция **Pro**. | ✅ Live |
| **Интерфейс на 10 языках** | Турецкий (по умолчанию), английский, немецкий, французский, испанский, португальский, русский, китайский, японский и арабский (RTL). Выбор сохраняется в файле куки `fo_lang`; `?lang=` работает при первом визите. Отсутствующие ключи падают на английский, затем турецкий. | ✅ Live |
| **Учётная запись** | Смена пароля в приложении для подключившегося администратора — командная строка не требуется. | ✅ Live |
| **Планирование и биллинг** | Подписка Stripe Pro (Checkout, Billing Portal, статус, вебхуки). Сайт продолжает работать на Базовом плане без ключей Stripe. | ✅ Live |

---

## Миграционный советник

**Не переписывайте то, что уже работает. Мигрируйте только то, что действительно важно.**

Миграционный советник — это опциональный модуль только для чтения, который помогает определить, необходима ли миграция технологий, является ли она экономически целесообразной, безопасной и технически выполнимой — вместо предположения, что переписывание всегда лучше.

- **Анализ свободной формы:** выберите любую текущую и целевую технологии (или оставьте цель пустой); поддерживает языки, десктоп/мобильное приложение, фреймворки, базы данных, среды выполнения, API, архитектуру и развёртывание.- **Движок принятия решений на основе доказательств:** сравнивает `STAY`, `STAY_AND_OPTIMIZE`, `PARTIAL_MIGRATION`, `INCREMENTAL_MIGRATION` и `FULL_MIGRATION` по 14 взвешенным критериям; возвращает `INSUFFICIENT_EVIDENCE`, если покрытие недостаточно низкое. Бальные оценки выявляют `discoveryCoverage`, `decisionEvidenceCoverage`, `confidence`, блокирующие факторы и затронутые компоненты.
- **План чертежей и эталонов:** при предложении миграции предоставляет поэтапный план, стратегию отката, контрольный список паритета и план эталона/PoC; при решении остаться — план оптимизации. Выполнение эталона требует явного одобрения и использует существующий безопасный исполняемый файл, который измеряет сам хост FinishOps (не подключенный репозиторий или целевую технологию); измеренные и оценочные значения остаются раздельными.
- **Выходные данные:** 9 экранов дашборда, экспорт в Markdown и JSON (`/api/migration/export?format=...`), таблица совместимости с опорой на исходный код, маркеры верификации и удаление секретов.
- **Граница безопасности:** по умолчанию только для чтения; никогда не редактирует файлы репозитория, не устанавливает зависимости, не выполняет команды репозитория или не отправляет исходный код во внешние системы. Рекомендация является факультативной и **никогда не блокирует релиз**.

См. [docs/migration-advisor.md](docs/migration-advisor.md) для архитектуры, весовых коэффициентов оценки, API и известных ограничений.

---

## Скриншоты

### Демо (GIF)

![FinishOps demo: switching interface language and opening the report](docs/screenshots/demo.gif)

*Скомпоновано из реальных скриншотов браузера работающего приложения: English → Turkish → Arabic (RTL) и превью отчёта в `/api/report`.*

### Обзор дашборда

![Обзор дашборда с Release Readiness, Completion Engine и Project Auditor](docs/screenshots/dashboard-overview.png)

*Release Readiness, категории оценок в Completion Engine и live-лог Project Auditor.*

### Бадж здоровья проекта и репозитория

![Панели Project Source и Repo Health Badge](docs/screenshots/project-source.png)

*Подключение Git URL, директории сервера или загруженной папки; хранение токенов дашборда Pro; копирование Markdown баджа.*

### Определение готовности (Definition of Done)

![Finish Queue и контрольный список Definition of Done на 10 пунктов](docs/screenshots/definition-of-done.png)

*Слева очередь Finish, справа — шлюз Definition of Done на 10 пунктов.*

### Обзор безопасности

![Security Review, Technical Debt Monitor и панели AI Rules](docs/screenshots/security-review.png)

*Обзор безопасности с выбором рецензента, плюс монитор технического долга и правила ИИ с персонификацией.*

### Переключатель языков (English / Turkish / Arabic)

![Сравнение интерфейса English, Turkish и Arabic RTL](docs/screenshots/language-switcher.png)

*Одна и та же консоль на английском, турецком и арабском. Арабский язык переключает страницу на `dir="rtl"`; непереведённые клавиши возвращаются к английскому.*

### Превью отчёта PDF

![Превью отчёта по адресу /api/report](docs/screenshots/pdf-report.png)*Отчет, генерируемый `/api/report`: общий рейтинг, рейтинги по категориям, таблица DoD из 10 пунктов и полное аудиторское дробление. Используйте диалог печати браузера или `?format=pdf`, чтобы сохранить его в формате PDF.*

### Migration Advisor

![Экран обнаружения технологий в Migration Advisor](docs/screenshots/migration-discovery.png)

![Экран сравнения миграции в Migration Advisor](docs/screenshots/migration-comparison.png)

![Экран финальной рекомендации в Migration Advisor](docs/screenshots/migration-recommendation.png)

*Обнаружение технологий, Сравнение миграции и Финальная рекомендация из работающего приложения. Остальные экраны находятся в `docs/screenshots/migration-*.png`; детали — в [docs/migration-advisor.md](docs/migration-advisor.md).*

---

## Быстрый старт

### Требования

- Node.js 22+
- PostgreSQL 16+
- Git
- CLI платформы (опционально): `gh`, `glab`, `bb`, `az` или `tea`

### Установка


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


Сгенерируйте настоящий секрет сеанса (сервер отказывается запускаться в режиме производства с слабым или заполнителем значение):


```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```


Откройте [http://localhost:3000](http://localhost:3000)

> **Аутентификация:** FinishOps требует входа. Создайте учетную запись администратора перед первым запуском:
> 
```bash
> npm run create-user <username> <password>
> ```

>
> **Фоновый воркер:** `POST /api/audit` из консоли, проверки безопасности и рабочие задания бенчмарка находятся в очереди в PostgreSQL и обрабатываются отдельным процессом рабочего задания. Запустите `npm run worker` во втором терминале с тем же `.env`; без него эти задания останутся `pending` (`POST /api/audit?sync=true` — это только локальный синхронный устаревший путь).

### Установка CLI


```bash
cd cli
npm link

finish audit      # Scan repository
finish doctor     # Health check
finish ship       # Pre-ship validation
finish release    # Create release
finish status     # Project status
```


### Переменные окружения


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


### USB+ Trust Layer и mock-detector

Два независимых проверки внедрены в аудит FinishOps и проход DoD:

- **USB+ Trust Layer (`src/lib/security/usbplus.ts`)** — [PeepSick/usbplus](https://github.com/PeepSick/usbplus) детерминированная порция на TypeScript двигателя `usb secscan` (MIT). Он сканирует
  `.claude/skills/*/SKILL.md`, `skills/**`, `.cursor/rules/*.mdc` и конфигурации MCP
  (`.mcp.json`, `.cursor/mcp.json`, ...) в репозитории. Он сравнивает заявленную цель
  с фактическим поведением: например, навык, который утверждает "скачать погоду", но читает
  `.ssh/id_rsa` выдает результат **P101 (необъявленная способность)** находку. Находки записываются
  в `security_findings` с `reportedBy: ["usb-plus"]` и **запускаются автоматически при каждом
  аудите безопасности** (даже без AI-рецензента). Аудиторский элемент **`skill-trust`** равен 100, когда
  репозиторий не имеет определений навыков/MCP (вне диапазона, указано в примечании), снижается на
  нарушениях, и блокирует выпуск через элемент DoD **`skill-trust`**. Он детерминирован
  и бесплатен (не Pro).
- **mock-detector (`src/lib/mock-detector.ts` + `tools/mock-detector.mjs`)** — находит
  "написанный, но не подключенный" код (пустые кнопки, мертвые формы, экраны со статическими данными, поглощенныеошибки, поддельное поведение, «сиротские» конечные точки API и т.д.). Она работает как дочерний процесс вместе с `--json --all` и отображает два элемента аудита: **`mock-high`** (высокая серьёзность) и **`mock-medium`** (средняя/низкая). Она закрывает два известных пробела в охвате `unwired-detector` (экспорт только для тестов, клиент → отсутствующий маршрут), обеспечивая при этом более широкое покрытие. Элемент DoD `unwired-code` теперь также требует `mock-high` >= 100. Если движок не работает, значение элемента равно **0 (нет доказательств)** и не пропускается молча. Свойство CLI самого движка поддерживает `--baseline=FILE` / `--write-baseline` (приём известных находок; только НОВЫЕ высококритичные находки проваливают `--strict`), `--sarif=FILE` (SARIF 2.1.0 для GitHub Code Scanning), `--summary` (`byKind` в JSON). Каждая находка имеет стабильный `id` (отпечаток), независимый от номеров строк.

---

### Проверка DoD подтверждения

При конфигурации `VERIFICATION_ENGINE_URL` + `VERIFICATION_ENGINE_TOKEN`
`POST /api/audit` (реальный путь задания «scan» — `src/lib/jobs/handlers-scan.ts`)
отправляет реальный запрос `POST /v1/verify` отдельному независимому
сервису Verification Engine (его собственный репозиторий) (`src/lib/verification-client.ts`;
между проектами нет импорта, только HTTP). Ответ (`VerificationResult` + `Evidence[]`, соответствующий контракту и проверенный локальной схемой в `src/lib/contract.ts`) сохраняется в таблице `verification_runs` (`src/lib/verification-store.ts`) — существующую ранее неизвлекаемую таблицу `securityVerifications` намеренно не использовали (см. комментарий в `src/db/schema.ts`: разные поля/структура, не подключены).

Проверка `verification`, добавленная в Definition of Done (`computeDod`,
`src/lib/ops.ts`), имеет три состояния:

- **Не настроено** (нет среды): проверка отображает `done: true` с заметкой "не настроено" — она **не блокирует релиз** (осознанное решение, чтобы сохранить работу существующих self-hosted развертываний).
- **Настроено, последний запуск `passed`:** `done: true`.
- **Настроено, но не запускалось / последний запуск не `passed` / VE недоступен или истёк срок ожидания:** `done: false` с явной заметкой об ошибке — она не пропускается молча, и релиз остаётся заблокированным.

Доказательство сквозного характера: `tests/verification-engine-integration.test.ts` — запускает реальный сервер verification-engine (`node src/server.ts`) как отдельный процесс (`child_process.spawn`, реальный TCP-порт) и выполняет реальный путь задания (`POST /api/audit` → задание "scan" → `handlers-scan.ts`) против реальной тестовой базы Postgres (`TEST_DATABASE_URL`, имя должно заканчиваться на `_test`). Нет мок-сервера VE. Без `TEST_DATABASE_URL` набор явно пропускается с `[SKIP]` (та же схема, что и в `release-db-integration.test.ts`).

---

## Архитектура

FinishOps — это приложение Next.js 16 App Router, работающее на базе PostgreSQL через Drizzle ORM.- **Маршруты сервера** (`src/app/api/**`) отвечают за сканирование репозиториев, привязку проектов, обработку задач, генерацию отчетов, проверку безопасности, биллинг и операции с GitHub/GitLab. Сканы сохраняются как снимок состояния и передаются на дашборд через `/api/state`.
- **Сканировщик** (`src/lib/scanner.ts`, `scanner-i18n.ts`) оценивает документацию, тесты, безопасность, релизы, архитектуру и элементы некодируемого кода. Проверки документации являются многоязычными (10 регионов), а требования к ключевым словам в документации остаются совместимыми как с английскими, так и с турецкими терминами.
- **Определение готовности** (`computeDod`, `src/lib/ops.ts`) включает 10 проверок для гейтинга `/api/release`; дополнительные проверки движка верификации и USB+ доверия включены без нарушения использования в самохостинге.
- **Рабочие процессы и задачи** (`src/worker.ts`, `src/lib/jobs/**`) обрабатывают длительные сканирования, обзоры безопасности и бенчмарки. Изоляция рабочего пространства по пользователю обеспечивает разделение целей, клонов и учетных данных.
- **Фронтенд** (`src/components/**`) рендерит консоль, очередь, чеклист определения готовности, панель безопасности, отчеты и переключатель языка. Рендерер отчетов (`src/lib/report.ts`) создает автономный HTML-документ; PDF формируется через диалог печати браузера, а не через хостинг Chromium на сервере.
- **Международизация** (i18n) (`src/i18n/`) не зависит от сторонних библиотек: JSON-словари под `src/i18n/locales/`, серверный ридер `cookies()` для `<html lang dir>` и клиентский провайдер, обновляющий язык/направление документа и cookie `fo_lang` без перезагрузки страницы.
- **MCP пока не реализован** — отсутствуют зависимость `@modelcontextprotocol` и регистрация сервера MCP в `src`/`cli`; см. ниже [Инструменты MCP](#mcp-tools).

---

## Дашборд

| Панель | Описание |
|-------|-------------|
| **Готовность релиза™** | Циферблат, показывающий общий процент выполнения. Цель: 100%. |
| **Движок завершения** | Столбчатая диаграмма по 6 категориям: Архитектура (15%), Тесты (20%), Документация (15%), Безопасность (15%), Релиз (15%), Некодируемый код (20%). |
| **Аудитор проекта** | Лог в стиле терминала, показывающий результаты сканирования в реальном времени. |
| **Доска следующих действий™** | Наиболее важные задачи для выполнения. |
| **Очередь завершения™** | Полный список задач с бейджами приоритета (Критичный → Низкий), однокликаемое завершение и автоматическая генерация недостающих файлов. |
| **Определение готовности™** | Чек-лист из 10 пунктов, гейтирующий релизы: Функционал, Тесты, Документация, Бенчмарк, Безопасность, Обзор безопасности, Примечания к релизу, Некодируемый код, Доверие навыка/MCP (USB+), Верификация. |
| **Генератор релиза** | Статус Заблокировано / Разблокировано / Отправлен, увеличение SemVer, примечания к релизу, журнал изменений и обновление версии. |
| **Git-платформа** | Статус веток, коммиты, пуши, проблемы, релизы — поддерживаются все платформы. || **Источник проекта** | Подключение репозитория по ссылке, серверному пути или загруженной папки; хранилище токенов приватных репозиториев для панели управления — тариф Pro (токены из окружения служат запасным решением при самодостроительной установке); перенаправляет сканирование. |
| **Знак качества репозитория™** | Живые SVG-значки и готовый к копированию Markdown. |
| **Безопасность-обзор™** | Многомодельный AI-анализ (Ollama локально, облачные обозреватели при конфигурации), результаты USB+ Trust Layer, разрешение или принятие рисков. |
| **Монитор технического долга™** | Тенденции накопления долга со спринта и целевые показатели по открытому долгу. |
| **Ship Doctor™ / Forgotten Work™** | Проверки состояния релизов и обнаружение забытых работ. |
| **PDF-отчёт** | Открытие/скачивание самодостаточного отчёта через `/api/report`. |
| **Консультант миграции** | Опциональный анализ технологии переноса в режиме только для чтения: 9 экранов (Открытие технологий → Плана миграции), инспектор доказательств, экспорт в Markdown/JSON и план бенчмаркинга/PoC. |
| **AI-правила и Персоны** | Матрица разрешений агента, клиентские правила, симулятор запросов для создателя. |
| **Переключатель языка** | Выпадающий список в заголовке для 10 локалей; обновляет UI в реальном времени и устанавливает `fo_lang`. |
| **Аккаунт** | Изменение пароля администратора. |
| **План и биллинг** | Текущий план, обновление до Pro, портал Stripe, статус подписки. |

---

## API

| Метод | Endpoint | Описание |
|-------|----------|----------|
| `GET` | `/api/state` | Полный снимок проекта |
| `GET` | `/api/health` | Проверка состояния здоровья |
| `POST` | `/api/audit` | Сканирование репозитория |
| `POST` | `/api/finish` | Выполнение следующей или выбранной задачи |
| `GET` | `/api/readiness` | Баланс готовности и DoD |
| `GET` | `/api/technical-debt` | Данные о тенденции долга |
| `GET` | `/api/release` | Статус релиза |
| `POST` | `/api/release` | Создание релиза (требуется DoD) |
| `GET` | `/api/report` | Самодостаточный HTML-отчёт (`?format=pdf`, `?download=1`; требуется сеанс) |
| `POST` | `/api/deny` | Фиксация отказа от области |
| `POST` | `/api/reset` | Сброс рабочей области |
| `GET` | `/api/github` | Статус Git + обнаружение платформы |
| `POST` | `/api/github` | Операции с Git/платформой |
| `POST` | `/api/ship-doctor` | Проверка состояния релиза |
| `POST` | `/api/forgotten` | Сканирование забытых работ |
| `POST` | `/api/auth/login` | Аутентификация, установка cookie сеанса |
| `POST` | `/api/auth/register` | Создание бесплатного аккаунта |
| `POST` | `/api/auth/logout` | Очистка сеанса |
| `POST` | `/api/auth/change-password` | Изменение пароля (требуется сеанс) |
| `GET` | `/api/project` | Текущий корень цели сканирования |
| `POST` | `/api/project` | Установка цели сканирования — URL Git (клонировано) или локальный путь| `GET` | `/api/project/ls` | Поддержка подкаталогов на пути сервера (требуется сессия) |
| `POST` | `/api/project/upload` | Загрузка папки проекта из браузера |
| `POST` | `/api/project/token` | Хранение токена GitHub/GitLab для приватных репозиториев (Pro write; статус `GET` остаётся свободным) |
| `GET` | `/api/badge` | SVG-бейдж состояния репозитория (public, без аутентификации). Типы: `readiness`, `dod`, `tasks`, `shipped` |
| `GET` / `POST` | `/api/jobs`, `/api/jobs/poll`, `/api/jobs/[id]` | Очередь фоновых задач и их статус |
| `GET` | `/api/migration/discovery` | Интеллектуальный анализ репозитория Migration Advisor (read-only, требуется сессия) |
| `POST` / `GET` | `/api/migration/analyze` | Запуск анализа решений Migration Advisor (тело JSON или параметры запроса) |
| `POST` / `GET` | `/api/migration/export` | Экспорт анализа Migration Advisor в JSON или Markdown (`?format=json\|markdown`) |
| `?format=json\|markdown` | `POST`, `/api/migration/benchmark` | Добавление существующей задачи безопасного бенчмарка в очередь только если тело запроса содержит `approve: true` |
| `GET` | `/api/security` | Состояние и результаты анализа безопасности |
| `POST` | `/api/security/review` | Запуск анализа безопасности |
| `POST` | `/api/security/verify` | Сравнительная проверка результата с запрограммированным рецензентом |
| `POST` | `/api/security/resolve`, `/api/security/accept-risk` | Устранение или принятие риска для результата анализа |
| `POST` | `/api/billing/checkout`, `/api/billing/portal` | Запуск Stripe Checkout или Billing Portal (требуется сессия) |
| `GET` | `/api/billing/status` | Статус биллинга (требуется сессия) |
| `POST` | `/api/billing/webhook` | Webhook Stripe (public, подпись проверена) |

### POST /api/github

Единый API для всех платформ git.


```json
{
  "action": "commit-and-push",
  "message": "fix: resolve timeout issue",
  "platform": "github"
}
```


**Действия:** `status`, `commit`, `push`, `commit-and-push`, `create-issue`, `list-issues`, `create-release`, `list-releases`, `add-tag`, `detect-platform`, `list-platforms`

**Платформы:** `github`, `gitlab`, `bitbucket`, `azure`, `gitea`, `forgejo`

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

## Инструменты MCP

> **Примечание по честности (FO-1):** Приведённая ниже таблица **не** описывает настоящий сервер MCP (Model Context Protocol) — отсутствует зависимость `@modelcontextprotocol` и нет регистрации сервера MCP в `src`/`cli` (а также в `package.json`). Эти инструменты **планируются**; сегодня эквивалентная функциональность доступна через REST API и CLI (см. [API](#api) и [CLI](#cli) — `finish audit`, `finish release`, `/api/github`, `/api/ship-doctor` и др.). До добавления сервера MCP данная таблица **не является вызываемой** как интерфейс интеграции с "AI agent".FinishOps планирует предоставлять инструменты через MCP (Model Context Protocol) для интеграции с AI-агентами — пока не реализовано, см. примечание выше:

| Инструмент (планируется) | Описание |
|------|-------------|
| `audit_repository()` | Сканирование репозитория, перечисление отсутствующих элементов |
| `finish_project()` | Выполнение всех задач в очереди |
| `check_definition_of_done()` | Отчёт о статусе достижения критериев готовности (DoD) этапа |
| `technical_debt()` | Измерение технического долга на основе спринтов |
| `generate_release()` | Генерация Release Notes + Changelog |
| `prepare_v1()` | Подготовительный релиз-кандидат версии 1.0.0 |
| `git_status()` | Ветвление, состояние с негарячими файлами, этажные/изменённые файлы |
| `git_commit_push()` | Коммит и пуш всех изменений |
| `platform_create_issue()` | Создание задачи на обнаруженной платформе |
| `platform_create_release()` | Создание релиза на обнаруженной платформе |

---

## Поддержка платформ

| Платформа | CLI | Статус | Проблемы | Релизы |
|----------|-----|--------|--------|----------|
| GitHub | `gh` | ✅ Полноценно | ✅ | ✅ |
| GitLab | `glab` | ✅ Полноценно | ✅ | ✅ |
| Bitbucket | `bb` | ⚠️ Частично | ✅ | ❌ |
| Azure DevOps | `az` | ⚠️ Частично | ✅ | ❌ |
| Gitea | `tea` | ✅ Полноценно | ✅ | ✅ |
| Forgejo | `tea` | ✅ Полноценно | ✅ | ✅ |

Платформа автоматически определяется по удалённому URL. Ручной выбор доступен.

---

## Тестирование


```bash
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```


Свежий `npx vitest run` с `TEST_DATABASE_URL` отчитывается о **55 прошёл файлов (55)** и **862 прошло тестов (862), 0 пропущено** — это включает интеграционные наборы для реальной базы данных и движка верификации. Свежий `npx vitest run` **без** `TEST_DATABASE_URL` отчитывается о **50 прошёл файлов, 5 пропущено (55)** и **853 прошло тестов, 12 пропущено (865)**; 5 пропущенных файлов — это наборы интеграции базы данных/движка верификации. Покрытие включает бизнес-логику, граничные случаи, оценку доверия, генерацию файлов, клиентов платформ, сканирование, проверки здоровья, обнаружение устаревшей работы, поведение закрытия сессии при неудаче секретов, заширенное хранение учётных данных git, устойчивость к инъекциям команд git, изоляцию рабочего пространства, биллинг, PDF-отчёты, USB + Trust Layer, mock-detector, словари i18n и движок Migration Advisor, API, UI и сценарии приемки. Покрытие браузером E2E фиксируется в отчёте готовности к релизу.

---

## Структура проекта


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

## Технологический стек

| Слой | Технология |
|-------|------------|
| Frontend | Next.js 16, React 19, Tailwind CSS 4 |
| Backend | API-маршруты Next.js |
| База данных | PostgreSQL 16, Drizzle ORM |
| Git | CLI для конкретных платформ (`gh`, `glab`, `bb`, `az`, `tea`) |
| Язык | TypeScript 5.9 |
| i18n | Независимые от зависимостей JSON-словари (`src/i18n/locales/*.json`) с выбором локали через cookie/запрос и поддержкой RTL |
| Тестирование | Vitest |

---## Скрипты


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

## Документация

Документация:

- [docs/BILLING.md](docs/BILLING.md) — инфраструктура подписок Stripe
- [docs/migration-advisor.md](docs/migration-advisor.md) — архитектура Migration Advisor, система оценки, API и известные ограничения
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — лицензии сторонних пакетов и упоминания
- [docs/RELEASE-READINESS.md](docs/RELEASE-READINESS.md) — тестовое окружение для кандидатов к выпуску, вопросы безопасности и доказательства использования продукта внутренне командой (dogfood)
- [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) — аудит безопасности перед выпуском и оставшиеся риски
- [docs/BACKLOG.md](docs/BACKLOG.md) — документированный backlog версий после 1.1.0
- [docs/LICENSING.md](docs/LICENSING.md) — решение относительно лицензии и модели доходов
- [docs/FEATURES-AUDIT.md](docs/FEATURES-AUDIT.md) — снимок аудита функций
- [docs/api/README.md](docs/api/README.md) — справочная информация по API
- [docs/guides/](docs/guides/) — установка, самохостинг, устранение неполадок
- [docs/examples/](docs/examples/) — примеры запросов для API/CLI/отчётности
- [docs/adr/](docs/adr/), [docs/rfc/](docs/rfc/), [docs/spec/](docs/spec/) — архитектурные решения, RFC и спецификации

Переводы README размещены в начале. Вся остальная документация доступна только на английском языке.

---

## Вклад

Принципы работы изложены в файле [CONTRIBUTING.md](CONTRIBUTING.md).

## Безопасность

Отчётность об уязвимостях по адресу [SECURITY.md](SECURITY.md).

## Ядро с открытым исходным кодом против FinishOps Pro

Этот репозиторий содержит **ядро с лицензией MIT**: движок аудита, Определение выполнения (Definition of Done), очередь завершения задач, локальный генератор релизов, Ship Doctor, забытые задачи, отслеживание технического долга, значок здоровья репозитория, отчёт в формате PDF, USB+ Trust Layer, mock-detector, интерфейс на 10 языках, CLI и локальный **Ollama** для проверки безопасности.

**FinishOps Pro** (15 долларов/месяц, размещение в облаке) добавляет облачный слой, которого нет в этом репозитории: размещаемые и запланированные сканирования, облачные ИИ-ревьюеры (Claude, Codex, Gemini, OpenRouter, совместимые с OpenAI), управляемая верификация, хранение токенов для приватных репозиториев через дашборд и приоритетную поддержку. Переменные окружения `GITHUB_TOKEN`/`GITLAB_TOKEN` для серверной стороны остаются доступными для самохостинга приватного клонирования. См. [docs/LICENSING.md](docs/LICENSING.md) и [docs/BILLING.md](docs/BILLING.md).

## Лицензия

Код распространяется под лицензией **MIT** — используйте его, размещайте самостоятельно, меняйте. См. [LICENSE](LICENSE) и [NOTICE](NOTICE) для условий упоминания, а также [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) для лицензий сторонних компонентов (включая LGPL для sharp/libvips и CC-BY-4.0 для caniuse-lite).

**Название и бренд не входят в грант MIT**. Форки должны публиковаться под другим названием, могут указывать «на базе FinishOps» со ссылкой, но не могут подразумевать одобрение. См. [TRADEMARK.md](TRADEMARK.md).Модель бизнеса и разделение на публичные/приватные репозитории: [docs/LICENSING.md](docs/LICENSING.md).

---

<div align="center">

**Создано с заботой от FinishOps**

*"Идеи необязательны. Релизы обязательны."*

</div>