<div align="center">

# FinishOps: terminar cualquier cosa. Enviar todo.

**Cada proyecto alcanza el 90%. FinishOps lo lleva al 100 %.**

*Ingeniero de lanzamiento autónomo*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://www.postgresql.org)
[![Llovizna ORM](https://img.shields.io/badge/Drizzle-ORM-CCFF00)](https://orm.drizzle.team)
[![Licencia](https://img.shields.io/badge/License-MIT-green.svg)](#license)

[Características](#features) · [Capturas de pantalla](#screenshots) · [Inicio rápido](#quick-start) · [API](#api) · [CLI](#cli) · [MCP](#mcp-tools) · [Soporte de plataforma](#platform-support)

**Idiomas:** Inglés · [Turco](README.tr.md) · [Alemán](README.de.md) · [Francés](README.fr.md) · [Español](README.es.md) · [Portugués](README.pt.md) · [Ruso](README.ru.md) · [Chino](README.zh.md) · [Japonés](README.ja.md) · [Árabe](README.ar.md)

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

---

</div>

## ¿Qué es FinishOps?

Terminaste de codificar. 143 confirmaciones posteriores: sin lanzamiento, sin registro de cambios, README desactualizado.

FinishOps es una **consola de operaciones de lanzamiento** que asume el control cuando el constructor se detiene. Escanea su repositorio, identifica las piezas faltantes y completa sistemáticamente su proyecto hasta que esté listo para producción.

> *"No habrá funciones nuevas hasta que el hito actual alcance la Definición de Listo".*

El modo constructor está desactivado. No agregamos funciones, estamos terminando lo que usted comenzó.

---

## Características

| Característica | Qué hace | Estado |
|---------|-------------|--------|
| **Finalizar línea de tiempo™** | Viaje visual desde el repositorio hasta el lanzamiento. 7 etapas, cada una se vuelve verde cuando se completa. | ✅ En vivo |
| **Insignia de salud de Repo™** | Insignias SVG dinámicas para su README (preparación, DoD, tareas, enviado). Punto final público: insértelo directamente en cualquier repositorio. | ✅ En vivo |
| **Ship Doctor™** | Liberar control de salud. Confirmaciones desde la última versión, archivos faltantes, puntuación de 0 a 100. | ✅ En vivo |
| **Trabajo olvidado™** | Busca documentos olvidados, lagunas en las pruebas y elementos de la lista de verificación de versiones. | ✅ En vivo |
| **Motor de auditoría** | Escanea todo el repositorio. Puntuaciones en 6 categorías. Realiza un seguimiento de la deuda por sprint. | ✅ En vivo |
| **Finalizar cola** | Lista de tareas basada en prioridades. Genera automáticamente archivos faltantes. Finalización con un solo clic. | ✅ En vivo |
| **Definición de Hecho** | Puerta dura: no se puede liberar hasta que se pasen las 10 comprobaciones: función, pruebas, documentos, punto de referencia, seguridad, revisión de seguridad, notas de la versión, código no cableado, confianza en habilidades/MCP (USB+), verificación. | ✅ En vivo |
| **Generador de liberación** | Mejoras en SemVer, notas de la versión, registro de cambios, publicación multiplataforma. | ✅ En vivo |
| **Monitor Técnico de Deuda** | Seguimiento de deuda basado en Sprint con gráficos de tendencias visuales. | ✅ En vivo |
| **Liberar confianza** | Puntuación de la perspectiva del cliente. Cálculo de confianza basado en señales. | ✅ En vivo |
| **Asesor de Migración** | Inteligencia de migración de tecnología opcional y de solo lectura: tecnologías actuales/objetivo de formato libre, puntuaciones basadas en evidencia, cobertura y confianza, recomendaciones `STAY`/optimize/partial/incremental/full/`INSUFFICIENT_EVIDENCE`, planos y exportación Markdown/JSON. Nunca un bloqueador de liberación. | ✅ En vivo |
| **Revisión de seguridad** | Revisión de seguridad de IA multimodelo (Ollama local o revisores en la nube) más la capa de confianza USB+ determinista; apoya la resolución o la aceptación del riesgo de los hallazgos. | ✅ En vivo |
| **Capa de confianza USB+** | Verificador de contrato de habilidad/MCP: detecta capacidad no declarada (P101) y analiza los permisos de configuración de MCP. Se ejecuta de forma determinista en cada revisión de seguridad; también una verificación DoD `skill-trust`. | ✅ En vivo |
| **detector simulado** | Encuentra botones vacíos, formularios inactivos, pantallas de datos estáticos, errores tragados y puntos finales de API huérfanos. Alimenta la verificación DoD `unwired-code` (`mock-high` / `mock-medium`), con línea base y salida SARIF. | ✅ En vivo |
| **Informe en PDF** | Informe HTML autónomo con modo de impresión/PDF (`/api/report`, `?format=pdf`, `?download=1`). El navegador produce el PDF; el servidor no incluye Chromium. | ✅ En vivo |
| **Fuente del proyecto** | Apunte FinishOps a cualquier repositorio: pegue una URL pública de Git (clonada automáticamente en `.workspaces/`), **cargue una carpeta desde su propia computadora**, busque y seleccione un **directorio local del servidor** (solo administrador; requiere `FINISHOPS_LOCAL_ROOTS`), o clone un repositorio **privado** con `GITHUB_TOKEN`/`GITLAB_TOKEN` del lado del servidor; guardar un token de GitHub/GitLab desde el panel (**Acceso privado al repositorio**) es una característica **Pro**. | ✅ En vivo |
| **IU en 10 idiomas** | Turco (predeterminado), inglés, alemán, francés, español, portugués, ruso, chino, japonés y árabe (RTL). La elección se almacena en la cookie `fo_lang`; `?lang=` funciona en la primera visita. Las claves que faltan vuelven al inglés y luego al turco. | ✅ En vivo |
| **Cuenta** | Cambio de contraseña en la aplicación para el administrador que inició sesión: no se requiere CLI. | ✅ En vivo |
| **Plan y facturación** | Suscripción Stripe Pro (pago, portal de facturación, estado, webhook). El sitio sigue funcionando en el plan gratuito sin claves de Stripe. | ✅ En vivo |

---

## Asesor de Migración

**No reescribas lo que ya funciona. Migra lo que realmente importa.**

Migration Advisor es un módulo opcional de solo lectura que ayuda a decidir si una migración de tecnología es necesaria, económica, segura y técnicamente factible, en lugar de asumir que siempre es mejor reescribirla.

- **Análisis de forma libre:** elija cualquier tecnología actual y objetivo (o deje el objetivo en blanco); admite idiomas, escritorio/móvil, marcos, bases de datos, tiempos de ejecución, API, arquitectura e implementación.
- **Motor de decisiones basado en evidencia:** compara `STAY`, `STAY_AND_OPTIMIZE`, `PARTIAL_MIGRATION`, `INCREMENTAL_MIGRATION` y `FULL_MIGRATION` según 14 criterios ponderados; devuelve `INSUFFICIENT_EVIDENCE` cuando la cobertura es demasiado baja. Las puntuaciones exponen `discoveryCoverage`, `decisionEvidenceCoverage`, `confidence`, bloqueadores y componentes afectados.
- **Plan de referencia y punto de referencia:** ofrece un plan por fases, una estrategia de reversión, una lista de verificación de paridad y un plan de punto de referencia/PoC cuando se sugiere la migración, o un plan de optimización cuando se queda. La ejecución comparativa requiere aprobación explícita y utiliza el corredor seguro existente, que mide el host FinishOps en sí (no el repositorio conectado ni la tecnología de destino); Los valores medidos y estimados permanecen separados.
- **Resultados:** 9 pantallas de panel, Markdown y exportación JSON (`/api/migration/export?format=...`), una tabla de compatibilidad respaldada por el código fuente, marcadores de verificación y redacción secreta.
- **Límite de seguridad:** solo lectura de forma predeterminada; nunca edita archivos del repositorio, instala dependencias, ejecuta instrucciones del repositorio ni envía código fuente externamente. La recomendación es opcional y **nunca bloquea la liberación**.

Consulte [docs/migration-advisor.md](docs/migration-advisor.md) para conocer la arquitectura, las ponderaciones de puntuación, la API y las limitaciones conocidas.

---

## Capturas de pantalla

### Demostración (GIF)

![Demostración de FinishOps: cambiar el idioma de la interfaz y abrir el informe](docs/screenshots/demo.gif)

*Compilado a partir de capturas de pantalla reales del navegador de la aplicación en ejecución: inglés → turco → árabe (RTL) y la vista previa del informe en `/api/report`.*

### Descripción general del panel

![Descripción general del panel con preparación para el lanzamiento, motor de finalización y auditor de proyectos](docs/screenshots/dashboard-overview.png)

*Preparación para el lanzamiento, puntuaciones de categorías en Completion Engine y el registro en vivo del Auditor del Proyecto.*

### Insignia de salud del repositorio y fuente del proyecto

![Paneles Insignia de estado del repositorio y fuente del proyecto](docs/screenshots/project-source.png)

*Conecte una URL de Git, un directorio de servidor o una carpeta cargada; Almacenamiento de tokens en el panel profesional; copiar insignia Markdown.*

### Definición de hecho

![Cola de finalización y lista de verificación de 10 elementos de Definición de hecho](docs/screenshots/definition-of-done.png)

*Finalizar cola a la izquierda y la puerta Definición de finalización de 10 elementos a la derecha.*

### Revisión de seguridad

![Paneles de revisión de seguridad, monitor de deuda técnica y reglas de IA](docs/screenshots/security-review.png)

*Revisión de seguridad con selección de revisores, además de Monitor de deuda técnica y reglas y personas de IA.*

### Selector de idioma (inglés / turco / árabe)

![Comparación de interfaces RTL en inglés, turco y árabe](docs/screenshots/language-switcher.png)

*La misma consola en inglés, turco y árabe. El árabe cambia la página a `dir="rtl"`; las claves aún no traducidas vuelven al inglés.*

### Vista previa del informe en PDF

![Vista previa del informe en /api/report](docs/screenshots/pdf-report.png)

*El informe generado por `/api/report`: puntuación general, puntuaciones de categoría, tabla del Departamento de Defensa de 10 elementos y el desglose completo de la auditoría. Utilice el cuadro de diálogo de impresión del navegador o `?format=pdf` para guardarlo como PDF.*

### Asesor de Migración

![Pantalla de descubrimiento de tecnología en Migration Advisor](docs/screenshots/migration-discovery.png)

![Pantalla de comparación de migración en Migration Advisor](docs/screenshots/migration-comparison.png)

![Pantalla de recomendación final en Migration Advisor](docs/screenshots/migration-recommendation.png)

*Descubrimiento de tecnología, comparación de migración y recomendación final desde la aplicación en ejecución. Las pantallas restantes están en `docs/screenshots/migration-*.png`; detalles en [docs/migration-advisor.md](docs/migration-advisor.md).*

---

## Inicio rápido

### Requisitos previos

- Nodo.js 22+
-PostgreSQL 16+
-Git
- Plataforma CLI (opcional): `gh`, `glab`, `bb`, `az` o `tea`

### Instalar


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


Genere un secreto de sesión real (el servidor se niega a iniciar la producción con un valor débil o de marcador de posición):


```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```


Abra [http://localhost:3000](http://localhost:3000)

> **Autenticación:** FinishOps requiere iniciar sesión. Cree una cuenta de administrador antes de la primera ejecución:
> 
```bash
> npm run create-user <username> <password>
> ```

>
> **Trabajador en segundo plano:** `POST /api/audit` desde la consola, las revisiones de seguridad y los trabajos de referencia se ponen en cola en PostgreSQL y se procesan mediante un proceso de trabajo independiente. Ejecute `npm run worker` en una segunda terminal con el mismo `.env`; sin él, esos trabajos permanecen `pending`. (`POST /api/audit?sync=true` es solo una ruta heredada síncrona local).
>

### Instalación CLI


```bash
cd cli
npm link

finish audit      # Scan repository
finish doctor     # Health check
finish ship       # Pre-ship validation
finish release    # Create release
finish status     # Project status
```


### Variables de entorno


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


### USB+ Capa de confianza y detector simulado

Dos comprobaciones independientes están conectadas a la auditoría FinishOps y a la puerta de Definición de finalización:

- **Capa de confianza USB+ (`src/lib/security/usbplus.ts`)** — [PeepSick/usbplus](https://github.com/PeepSick/usbplus)
  Puerto TypeScript determinista del motor `usb secscan` (MIT). escanea
  Configuraciones `.claude/skills/*/SKILL.md`, `skills/**`, `.cursor/rules/*.mdc` y MCP
  (`.mcp.json`, `.cursor/mcp.json`, ...) en el repositorio. Compara el propósito declarado
  con comportamiento real: por ejemplo, una habilidad que dice "buscar el clima" pero dice
  `.ssh/id_rsa` genera un hallazgo **P101 (capacidad no declarada)**. Los hallazgos están escritos.
  a `security_findings` con `reportedBy: ["usb-plus"]` y **ejecutar automáticamente en cada
  revisión de seguridad** (incluso sin un revisor de IA). El elemento de auditoría **`skill-trust`** es 100 cuando
  el repositorio no tiene definiciones de habilidad/MCP (fuera de alcance, indicado en la nota), cae en
  infracciones y bloquea la liberación a través del elemento **`skill-trust`** del Departamento de Defensa. es determinista
  y gratis (no Pro).
- **detector simulado (`src/lib/mock-detector.ts` + `tools/mock-detector.mjs`)** — busca
  Código "escrito pero no cableado" (botones vacíos, formularios inactivos, pantallas de datos estáticos, ingeridos).
  errores, comportamiento falso, puntos finales de API huérfanos, ...). Se ejecuta como un proceso hijo con
  `--json --all` y se asigna a dos elementos de auditoría: **`mock-high`** (alta gravedad) y
  **`mock-medium`** (medio/bajo). Cierra los dos puntos ciegos conocidos de `unwired-detector`
  (exportación solo de prueba, cliente → ruta perdida) al tiempo que proporciona una cobertura más amplia. el
  El elemento `unwired-code` DoD ahora también requiere `mock-high` >= 100. Si el motor falla, el
  El elemento es **0 (sin evidencia)** y no se aprueba silenciosamente.
  La propia CLI del motor admite `--baseline=FILE` / `--write-baseline` (aceptar conocidos
  hallazgos; solo los NUEVOS resultados altos fallan `--strict`), `--sarif=FILE` (SARIF 2.1.0 para GitHub
  Escaneo de código), `--summary` (`byKind` en JSON). Cada hallazgo tiene un `id` estable.
  (huella digital) independiente de los números de línea.

---

### Verificación Verificación del Departamento de Defensa

Cuando `VERIFICATION_ENGINE_URL` + `VERIFICATION_ENGINE_TOKEN` están configurados,
`POST /api/audit` (la ruta real del trabajo de "escaneo": `src/lib/jobs/handlers-scan.ts`)
envía una solicitud `POST /v1/verify` real a la unidad separada e independiente
Servicio Verification Engine (su propio repositorio) (`src/lib/verification-client.ts`;
no hay importación entre los proyectos, solo HTTP). La respuesta (una
`VerificationResult` + `Evidence[]` coincidentes con el contrato, validado con el
esquema local en `src/lib/contract.ts`) persiste en `verification_runs`
tabla (`src/lib/verification-store.ts`): la tabla existente, nunca leída
La tabla `securityVerifications` no se reutilizó deliberadamente (consulte el comentario en
`src/db/schema.ts`: diferentes campos/forma, no cableado).

La verificación `verification` se agregó a la Definición de Hecho (`computeDod`,
`src/lib/ops.ts`) tiene tres estados:

- **No configurado** (sin env): el cheque es `done: true` con la nota
  "no configurado": **no bloquea la liberación** (una decisión deliberada para
  el uso autohospedado existente sigue funcionando).
- **Configurado, última ejecución `passed`:** `done: true`.
- **Configurado pero nunca ejecutado/la última ejecución no es `passed`/VE inalcanzable o
  se agotó el tiempo de espera:** `done: false` con una nota de error explícita: no es silencioso
  pasa y la liberación permanece bloqueada.

Evidencia de un extremo a otro: `tests/verification-engine-integration.test.ts`: comienza
el servidor del motor de verificación real (`node src/server.ts`) como un servidor separado
proceso (`child_process.spawn`, puerto TCP real) y ejecuta la ruta de trabajo real
(`POST /api/audit` → trabajo de "escaneo" → `handlers-scan.ts`) frente a una prueba real
Postgres (`TEST_DATABASE_URL`, el nombre debe terminar en `_test`). Sin VE simulado.
Sin `TEST_DATABASE_URL`, la suite se omite explícitamente con `[SKIP]`
(mismo patrón que `release-db-integration.test.ts`).

---

## Arquitectura

FinishOps es una aplicación de enrutador de aplicaciones Next.js 16 respaldada por PostgreSQL a través de Drizzle ORM.

- **Rutas del servidor** (`src/app/api/**`) manejan escaneos de repositorios, vinculación de proyectos, trabajos, informes, revisión de seguridad, facturación y operaciones de GitHub/GitLab. Los escaneos se conservan como una instantánea y se envían al tablero a través de `/api/state`.
- **Escáner** (`src/lib/scanner.ts`, `scanner-i18n.ts`) evalúa documentación, pruebas, seguridad, lanzamiento, arquitectura y elementos de código no cableado. Las verificaciones de la documentación son multilingües (10 idiomas) y los requisitos de palabras clave de la documentación coinciden con los términos en inglés y turco.
- **Definición de Listo** (`computeDod`, `src/lib/ops.ts`) puertas `/api/release` en 10 controles; Las comprobaciones opcionales de Verification Engine y USB+ Trust Layer están conectadas sin interrumpir el uso autohospedado.
- **Trabajadores y trabajos** (`src/worker.ts`, `src/lib/jobs/**`) procesan análisis de larga duración, revisiones de seguridad y evaluaciones comparativas. El aislamiento del espacio de trabajo por usuario mantiene separados los objetivos, los clones y las credenciales.
- **Frontend** (`src/components/**`) muestra la consola, la cola, la lista de verificación del Departamento de Defensa, el panel de seguridad, los informes y el selector de idiomas. El procesador de informes (`src/lib/report.ts`) genera un documento HTML autónomo; El PDF se crea mediante el cuadro de diálogo de impresión del navegador, no mediante Chromium del lado del servidor.
- **i18n** (`src/i18n/`) no tiene dependencias: diccionarios JSON en `src/i18n/locales/`, un lector `cookies()` del lado del servidor para `<html lang dir>` y un proveedor de cliente que actualiza el idioma/dirección del documento y la cookie `fo_lang` sin recargar la página.
- **MCP aún no está implementado**: no hay dependencia de `@modelcontextprotocol` ni registro del servidor MCP en `src`/`cli`; consulte [Herramientas MCP](#mcp-tools) a continuación.

---

## Panel de control

| Paneles | Descripción |
|-------|-------------|
| **Preparación para la liberación™** | Esfera circular que muestra el porcentaje de finalización general. Objetivo: 100%. |
| **Motor de finalización** | Gráfico de barras en 6 categorías: Arquitectura (15%), Pruebas (20%), Documentación (15%), Seguridad (15%), Versión (15%), Código no cableado (20%). |
| **Auditor de Proyecto** | Registro estilo terminal que muestra los resultados del análisis en tiempo real. |
| **Tablero de Próxima Acción™** | Tareas más impactantes para completar a continuación. |
| **Finalizar cola™** | Lista de tareas completa con insignias de prioridad (Crítica → Baja), finalización con un clic y archivos faltantes generados automáticamente. |
| **Definición de Listo™** | Lista de verificación de lanzamientos de control de 10 elementos: función, pruebas, documentos, punto de referencia, seguridad, revisión de seguridad, notas de la versión, código no cableado, confianza en habilidades/MCP (USB+), verificación. |
| **Generador de liberación** | Estado bloqueado/desbloqueado/enviado, aumento de SemVer, notas de la versión, registro de cambios y aumento de versión. |
| **Plataforma Git** | Estado de sucursal, confirmación, envío, problemas, lanzamientos: todas las plataformas compatibles. |
| **Fuente del proyecto** | Conecte un repositorio por URL, ruta del servidor o carpeta cargada; el almacenamiento de tokens de repositorio privado en el panel de control es Pro (los tokens env son el recurso de autohospedaje); reorienta el escaneo. |
| **Insignia de salud de Repo™** | Insignias SVG en vivo y Markdown listo para copiar. |
| **Revisión de seguridad™** | Revisión de IA multimodelo (Ollama local, revisores en la nube cuando están configurados), hallazgos de USB+ Trust Layer, resolución o aceptación de riesgos. |
| **Monitor Técnico de Deuda™** | Tendencia de deuda basada en Sprint y objetivo de deuda abierta. |
| **Ship Doctor™ / Trabajo olvidado™** | Libere controles de estado y detección de trabajos olvidados. |
| **Informe en PDF** | Abra/descargue un informe autónomo a través de `/api/report`. |
| **Asesor de Migración** | Análisis de migración de tecnología de solo lectura opcional: 9 pantallas (Descubrimiento de tecnología → Plan de migración), inspector de evidencia, exportación Markdown/JSON y plan de referencia/PoC. |
| **Reglas y personas de IA** | Matriz de permisos de agentes, reglas de clientes, simulador de solicitudes de constructores. |
| **Cambiador de idiomas** | Menú desplegable de encabezado para 10 configuraciones regionales; actualiza la interfaz de usuario en vivo y configura `fo_lang`. |
| **Cuenta** | Cambie la contraseña de administrador. |
| **Plan y facturación** | Plan actual, actualización a Pro, portal Stripe, estado de suscripción. |

---

##API

| Método | Punto final | Descripción |
|--------|----------|-------------|
| `GET` | `/api/state` | Instantánea completa del proyecto |
| `GET` | `/api/health` | Control de salud |
| `POST` | `/api/audit` | Repositorio de escaneo |
| `POST` | `/api/finish` | Completar la tarea siguiente o seleccionada |
| `GET` | `/api/readiness` | Puntuación de preparación y Departamento de Defensa |
| `GET` | `/api/technical-debt` | Datos de tendencia de la deuda |
| `GET` | `/api/release` | Estado de lanzamiento |
| `POST` | `/api/release` | Crear versión (se requiere DoD) |
| `GET` | `/api/report` | Informe HTML autónomo (`?format=pdf`, `?download=1`; se requiere sesión) |
| `POST` | `/api/deny` | Rechazo de alcance récord |
| `POST` | `/api/reset` | Restablecer espacio de trabajo |
| `GET` | `/api/github` | Estado de Git + detección de plataforma |
| `POST` | `/api/github` | Operaciones de plataforma/Git |
| `POST` | `/api/ship-doctor` | Liberar control de salud |
| `POST` | `/api/forgotten` | Escaneo de trabajos olvidados |
| `POST` | `/api/auth/login` | Autenticar, configurar cookie de sesión |
| `POST` | `/api/auth/register` | Crear una cuenta gratuita |
| `POST` | `/api/auth/logout` | Borrar sesión |
| `POST` | `/api/auth/change-password` | Cambiar contraseña (requiere sesión) |
| `GET` | `/api/project` | Raíz de destino de escaneo actual |
| `POST` | `/api/project` | Establecer objetivo de escaneo: URL de Git (clonada) o ruta local |
| `GET` | `/api/project/ls` | Listar subdirectorios de una ruta de servidor (se requiere sesión) |
| `POST` | `/api/project/upload` | Cargar una carpeta de proyecto desde el navegador |
| `POST` | `/api/project/token` | Almacene el token de GitHub/GitLab para repositorios privados (escritura profesional; el estado `GET` permanece gratuito) |
| `GET` | `/api/badge` | Repo Health Badge SVG (público, sin autenticación). Tipos: `readiness`, `dod`, `tasks`, `shipped` |
| `GET` / `POST` | `/api/jobs`, `/api/jobs/poll`, `/api/jobs/[id]` | Cola de trabajos en segundo plano y estado |
| `GET` | `/api/migration/discovery` | Inteligencia del repositorio de Migration Advisor (solo lectura, se requiere sesión) |
| `POST` / `GET` | `/api/migration/analyze` | Ejecutar análisis de decisiones de Migration Advisor (cuerpo JSON o parámetros de consulta) |
| `POST` / `GET` | `/api/migration/export` | Exportar análisis de Migration Advisor como JSON o Markdown (`?format=json\|markdown`) |
| `POST` | `/api/migration/benchmark` | Ponga en cola el trabajo de referencia seguro existente solo cuando el cuerpo tenga `approve: true` |
| `GET` | `/api/security` | Estado y resultados de la revisión de seguridad |
| `POST` | `/api/security/review` | Ejecutar revisión de seguridad |
| `POST` | `/api/security/verify` | Verificar un hallazgo con un revisor configurado |
| `POST` | `/api/security/resolve`, `/api/security/accept-risk` | Resolver o aceptar riesgo por un hallazgo |
| `POST` | `/api/billing/checkout`, `/api/billing/portal` | Inicie el portal de facturación o pago de Stripe (se requiere sesión) |
| `GET` | `/api/billing/status` | Estado de facturación (se requiere sesión) |
| `POST` | `/api/billing/webhook` | Webhook de Stripe (público, firma verificada) |

### ENVIAR /api/github

API unificada para todas las plataformas git.


```json
{
  "action": "commit-and-push",
  "message": "fix: resolve timeout issue",
  "platform": "github"
}
```


**Acciones:** `status`, `commit`, `push`, `commit-and-push`, `create-issue`, `list-issues`, `create-release`, `list-releases`, `add-tag`, `detect-platform`, `list-platforms`

**Plataformas:** `github`, `gitlab`, `bitbucket`, `azure`, `gitea`, `forgejo`

---

##CLI


```bash
finish audit      # Scan repository structure
finish doctor     # Health check with diagnosis
finish ship       # Pre-ship validation
finish release    # Create release (requires DoD)
finish status     # Show project status
```


---

## Herramientas MCP

> **Nota de honestidad (FO-1):** La siguiente tabla **no** describe un MCP real.
> Servidor (Protocolo de contexto modelo) todavía: no hay ningún `@modelcontextprotocol`
> dependencia y ningún registro del servidor MCP en `src`/`cli` (ni en
> `package.json`). Estas herramientas están **planificadas**; funcionalidad equivalente hoy
> está disponible a través de la API REST y la CLI (consulte [API](#api) y [CLI](#cli) —
> `finish audit`, `finish release`, `/api/github`, `/api/ship-doctor`, etc.).
> Hasta que se agregue un servidor MCP, esta tabla **no se puede llamar** como
> Interfaz de "integración de agentes de IA".

FinishOps planea exponer herramientas a través de MCP (Protocolo de contexto modelo) para la integración de agentes de IA; aún no implementado, consulte la nota anterior:

| Herramienta (planificada) | Descripción |
|------|-------------|
| `audit_repository()` | Escanear repositorio, enumerar elementos faltantes |
| `finish_project()` | Completa todas las tareas en cola |
| `check_definition_of_done()` | Informar el estado del hito del Departamento de Defensa |
| `technical_debt()` | Medición de deuda basada en Sprint |
| `generate_release()` | Generar notas de la versión + registro de cambios |
| `prepare_v1()` | Preparar candidato de lanzamiento v1.0.0 |
| `git_status()` | Rama, estado sucio, archivos preparados/modificados |
| `git_commit_push()` | Confirmar e impulsar todos los cambios |
| `platform_create_issue()` | Crear problema en la plataforma detectada |
| `platform_create_release()` | Crear lanzamiento en la plataforma detectada |

---

## Soporte de plataforma

| Plataforma | CLI | Estado | Problemas | Lanzamientos |
|----------|-----|--------|--------|----------|
| GitHub | `gh` | ✅ Completo | ✅ | ✅ |
| GitLab | `glab` | ✅ Completo | ✅ | ✅ |
| Bitbucket | `bb` | ⚠️ Parcial | ✅ | ❌ |
| Azure DevOps | `az` | ⚠️ Parcial | ✅ | ❌ |
| Casa rural | `tea` | ✅ Completo | ✅ | ✅ |
| Forgejo | `tea` | ✅ Completo | ✅ | ✅ |

Plataforma detectada automáticamente desde una URL remota. Selección manual disponible.

---

## Pruebas


```bash
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```


Un `npx vitest run` nuevo con el conjunto `TEST_DATABASE_URL` informa **55 archivos aprobados (55)** y **862 pruebas aprobadas (862), 0 omitidas**; esto incluye la base de datos real y los conjuntos de integración de Verification Engine. Un `npx vitest run` nuevo **sin** `TEST_DATABASE_URL` informa **50 archivos aprobados, 5 omitidos (55)** y **853 pruebas aprobadas, 12 omitidos (865)**; los 5 archivos omitidos son los conjuntos de integración de base de datos/motor de verificación. La cobertura incluye lógica empresarial, casos extremos, puntuación de confianza, generación de archivos, clientes de plataforma, escaneo, comprobaciones de estado, detección de trabajo olvidado, comportamiento de cierre fallido de secreto de sesión, almacenamiento cifrado de credenciales git, resistencia a la inyección de comandos git, aislamiento del espacio de trabajo, facturación, informes PDF, USB+ Trust Layer, detector simulado, diccionarios i18n y el motor Migration Advisor, API, UI y escenarios de aceptación. La cobertura E2E del navegador se registra en el informe de preparación para el lanzamiento.

---

## Estructura del proyecto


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

## Pila de tecnología

| Capa | Tecnología |
|-------|------------|
| Interfaz | Next.js 16, React 19, Tailwind CSS 4 |
| Servidor | Rutas API de Next.js |
| Base de datos | PostgreSQL 16, llovizna ORM |
| Git | CLI específicas de plataforma (`gh`, `glab`, `bb`, `az`, `tea`) |
| Idioma | Mecanografiado 5.9 |
| i18n | Diccionarios JSON sin dependencia (`src/i18n/locales/*.json`) con selección de configuración regional de consultas/cookies y compatibilidad con RTL |
| Pruebas | Vitest |

---

## Guiones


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

## Documentación

Documentación:

- [docs/BILLING.md](docs/BILLING.md) — Infraestructura de suscripción de Stripe
- [docs/migration-advisor.md](docs/migration-advisor.md): arquitectura, puntuación, API y limitaciones conocidas del Asesor de Migración
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — licencias y atribución de paquetes de terceros
- [docs/RELEASE-READINESS.md](docs/RELEASE-READINESS.md) — prueba de lanzamiento del candidato, seguridad y evidencia de prueba interna
- [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) — auditoría de seguridad previa al lanzamiento y riesgos restantes
- [docs/BACKLOG.md](docs/BACKLOG.md) — trabajo pendiente documentado posterior a 1.1.0
- [docs/LICENSING.md](docs/LICENSING.md) — decisión sobre el modelo de licencia e ingresos
- [docs/FEATURES-AUDIT.md](docs/FEATURES-AUDIT.md) — instantánea de auditoría de funciones
- [docs/api/README.md](docs/api/README.md) — Referencia de API
- [docs/guides/](docs/guides/): instalación, autohospedaje, solución de problemas
- [docs/examples/](docs/examples/) — Ejemplos de API/CLI/solicitud de informes
- [docs/adr/](docs/adr/), [docs/rfc/](docs/rfc/), [docs/spec/](docs/spec/) — decisiones de arquitectura, RFC y especificaciones

Las traducciones README están vinculadas en la parte superior. El resto de la documentación está disponible únicamente en inglés.

---

## Contribuyendo

Consulte [CONTRIBUTING.md](CONTRIBUTING.md) para obtener pautas.

## Seguridad

Consulte [SECURITY.md](SECURITY.md) para obtener informes de vulnerabilidad.

## Núcleo de código abierto frente a FinishOps Pro

Este repositorio es el **núcleo con licencia MIT**: motor de auditoría, definición de hecho, cola de finalización, generador de versiones local, Ship Doctor, trabajo olvidado, seguimiento de deuda técnica, insignia de estado del repositorio, informe en PDF, capa de confianza USB+, detector simulado, interfaz de usuario en 10 idiomas, CLI y el revisor de seguridad local **Ollama**.

**FinishOps Pro** ($15/mes, alojado) agrega el lado de la nube que no está en este repositorio: escaneos alojados y programados, revisores de IA en la nube (Claude, Codex, Gemini, OpenRouter, compatible con OpenAI), verificación administrada, almacenamiento de tokens de repositorio privado administrado por panel y soporte prioritario. Las variables de entorno `GITHUB_TOKEN`/`GITLAB_TOKEN` del lado del servidor permanecen disponibles para la clonación privada de autohospedaje. Consulte [docs/LICENSING.md](docs/LICENSING.md) y [docs/BILLING.md](docs/BILLING.md).

## Licencia

El código es **MIT**: úselo, hospédelo usted mismo, cámbielo. Consulte [LICENCIA](LICENSE) y [AVISO](NOTICE) para conocer los términos de atribución, y [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) para licencias de terceros (incluidas Sharp/libvips LGPL y caniuse-lite CC-BY-4.0).

El **nombre y la marca no forman parte de la subvención del MIT**. Las bifurcaciones deben enviarse con un nombre diferente, pueden decir "basado en FinishOps" con un enlace y no deben implicar respaldo. Consulte [MARCA COMERCIAL.md](TRADEMARK.md).

Modelo de negocio y división de repositorios público/privado: [docs/LICENSING.md](docs/LICENSING.md).

---

<div align="center">

**Construido con cuidado por FinishOps**

*"Las ideas son opcionales. Las autorizaciones son obligatorias."*

</div>
