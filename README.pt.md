<div align="center">

# FinishOps — Termine Tudo. Envie Tudo.

**Todo projeto atinge 90%. O FinishOps leva ao 100%.**

*Engenheiro de Liberação Autônomo*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://www.postgresql.org)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-CCFF00)](https://orm.drizzle.team)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](#license)

[Recursos](#features) · [Capturas de Tela](#screenshots) · [Início Rápido](#quick-start) · [API](#api) · [CLI](#cli) · [MCP](#mcp-tools) · [Suporte à Plataforma](#platform-support)

**Idiomas:** Inglês · [Turco](README.tr.md) · [Alemão](README.de.md) · [Francês](README.fr.md) · [Espanhol](README.es.md) · [Português](README.pt.md) · [Russo](README.ru.md) · [Chinês](README.zh.md) · [Japonês](README.ja.md) · [Árabe](README.ar.md)

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

---

</div>

## O que é o FinishOps?

Você terminou de codar. Depois de 143 commits — sem liberação, sem changelog, README desatualizado.

O FinishOps é um **console de operações de liberação** que assume quando o construtor para. Ele varre seu repositório, identifica as peças faltantes e completa sistematicamente o projeto até a prontidão para produção.

> *"Nenhuma nova funcionalidade até que o marco atual atinja a Definição de Concluído."*

O modo Construtor está desligado. Não estamos adicionando recursos — estamos concluindo o que você começou.

---

## Recursos

| Recurso | O que faz | Status |
|---------|-------------|--------|
| **Finish Timeline™** | Jornada visual do repositório até a liberação. 7 etapas, cada uma fica verde ao ser concluída. | ✅ Ativo |
| **Emblema de Saúde do Repositório™** | Emblemas SVG dinâmicos para seu README (prontidão, DoD, tarefas, enviados). Endpoint público — incruste diretamente em qualquer repositório. | ✅ Ativo |
| **Ship Doctor™** | Verificação de saúde da liberação. Commits desde a última liberação, arquivos faltantes, nota de 0-100. | ✅ Ativo |
| **Trabalho Esquecido™** | Varre documentos esquecidos, lacunas em testes e itens da lista de verificação de liberação. | ✅ Ativo |
| **Motor de Auditoria** | Varre o repositório inteiro. Avalua pontuação em 6 categorias. Rastreia dívida técnica por sprint. | ✅ Ativo |
| **Fila de Finalização** | Lista de tarefas baseada em prioridade. Gera automaticamente arquivos faltantes. Conclusão com um clique. | ✅ Ativo |
| **Definição de Concluído** | Bloqueio rígido: sem liberação até que passem todos os 10 verificados: Funcionalidade, Testes, Documentos, Benchmark, Segurança, Revisão de Segurança, Notas de Liberação, Código Desconectado, Confiança Skill/MCP (USB+), Verificação. | ✅ Ativo |
| **Gerador de Liberação** | Incremento de SemVer, notas de liberação, changelog, publicação em múltiplas plataformas. | ✅ Ativo |
| **Monitor de Dívida Técnica** | Rastreamento de dívida técnica baseado em sprints com gráficos de tendência visuais. | ✅ Ativo |
| **Confiança na Liberação** | Pontuação da perspectiva do cliente. Cálculo de confiança baseado em sinais. | ✅ Ativo || **Consultor de Migração** | Inteligência sobre migração tecnológica opcional e somente leitura: tecnologias atuais/alvo livres, pontuações baseadas em evidências, cobertura e confiança, recomendações `STAY`/optimize/partial/incremental/full/`INSUFFICIENT_EVIDENCE`, blueprints e exportação Markdown/JSON. Nunca um bloqueador de lançamento. | ✅ Ativo |
| **Revisão de Segurança** | Revisão de segurança com IA multi-modelo (Ollama local ou revisores em nuvem) mais a camada determinística USB+ Trust; suporta resolver ou aceitar riscos para achados. | ✅ Ativo |
| **Camada de Confiança USB+** | Verificador de contrato Skill/MCP: detecta capacidades não declaradas (P101) e analisa permissões de configuração MCP. Executa deterministicamente em toda revisão de segurança; também é uma verificação `skill-trust` da DoD. | ✅ Ativo |
| **mock-detector** | Identifica botões vazios, formulários mortos, telas com dados estáticos, erros engolidos e endpoints API órfãos. Alimenta a verificação `unwired-code` da DoD (`mock-high` / `mock-medium`), com saída de baseline e SARIF. | ✅ Ativo |
| **Relatório PDF** | Relatório HTML autocontido com modo impressão/PDF (`/api/report`, `?format=pdf`, `?download=1`). O navegador gera o PDF; o servidor não empacota Chromium. | ✅ Ativo |
| **Fonte do Projeto** | Aponte o FinishOps para qualquer repositório — cole uma URL Git pública (clonada automaticamente para `.workspaces/`), **carregue uma pasta do seu próprio computador**, navegue e selecione um **diretório local no servidor** (somente admin; requer `FINISHOPS_LOCAL_ROOTS`), ou clone um repositório **privado** com suporte lato da `GITHUB_TOKEN`/`GITLAB_TOKEN` do servidor; salvar um token GitHub/GitLab no painel (**Acesso a Repositórios Privados**) é um recurso **Pro**. | ✅ Ativo |
| **UI de 10 Idiomas** | Turco (padrão), Inglês, Alemão, Francês, Espanhol, Português, Russo, Chinês, Japonês e Árabe (RTL). A escolha é armazenada no cookie `fo_lang`; `?lang=` funciona na primeira visita. Chaves ausentes retornam para Inglês, depois Turco. | ✅ Ativo |
| **Conta** | Troca de senha dentro do app para o administrador conectado — sem necessidade de CLI. | ✅ Ativo |
| **Plano e Cobrança** | Assinatura Stripe Pro (Checkout, Portal de Cobrança, status, webhook). O site continua funcionando no plano Grátis sem chaves do Stripe. | ✅ Ativo |

---

## Consultor de Migração

**Não reescreva o que já funciona. Migre o que realmente importa.**

O Consultor de Migração é um módulo opcional e somente leitura que auxilia a decidir se uma migração tecnológica é necessária, econômica, segura e tecnicamente viável — ao invés de assumir que uma reescrita sempre é melhor.

- **Análise livre:** escolha qualquer tecnologia atual e alvo (ou deixe o alvo em branco); suporta linguagens, desktop/mobile, frameworks, bancos de dados, runtimes, APIs, arquitetura e deploy.- **Motor de decisão baseado em evidências:** compara `STAY`, `STAY_AND_OPTIMIZE`, `PARTIAL_MIGRATION`, `INCREMENTAL_MIGRATION` e `FULL_MIGRATION` ao longo de 14 critérios ponderados; retorna `INSUFFICIENT_EVIDENCE` quando a cobertura é insuficiente. Os escores revelam `discoveryCoverage`, `decisionEvidenceCoverage`, `confidence`, bloqueadores e componentes afetados.
- **Plano de blueprint e benchmark:** oferece um plano faseado, estratégia de rollback, checklist de paridade e plano de benchmark/PoC quando a migração é sugerida, ou um plano de otimização caso permaneça no atual. A execução do benchmark exige aprovação explícita e utiliza o executável seguro existente, que mede o próprio host FinishOps (não o repositório conectado nem a tecnologia-alvo); valores medidos e estimados permanecem separados.
- **Saídas:** 9 telas de painel, exportação em Markdown e JSON (`/api/migration/export?format=...`), tabela de compatibilidade suportada por código-fonte, marcadores de verificação e redação de segredos.
- **Limite de segurança:** leitura somente por padrão; nunca edita arquivos do repositório, instala dependências, executa instruções do repositório ou envia código-fonte externamente. A recomendação é opcional e **nunca um impedimento para a versão**.

Veja [docs/migration-advisor.md](docs/migration-advisor.md) para arquitetura, pesos de pontuação, API e limitações conhecidas.

---

## Capturas de Tela

### Demo (GIF)

![FinishOps demo: alternando idioma da interface e abrindo o relatório](docs/screenshots/demo.gif)

*Montado a partir de capturas de tela reais do navegador com o aplicativo em execução: Inglês → Turco → Árabe (RTL) e pré-visualização do relatório em `/api/report`.*

### Visão geral do painel

![Visão geral do dashboard com Prontidão de Lançamento, Motor de Conclusão e Auditor de Projetos](docs/screenshots/dashboard-overview.png)

*Prontidão de Lançamento, escores por categoria no Motor de Conclusão e o log de auditoria ao vivo do Projeto.*

### Badges de Saúde do Fonte do Projeto e do Repositório

![Painéis de Badge de Saúde do Fonte do Projeto e do Repositório](docs/screenshots/project-source.png)

*Conecte uma URL Git, diretório de servidor ou pasta carregada; armazenamento de token do dashboard Pro; copie o Markdown do badge.*

### Definição de Concluído

![Fila de Conclusão e a lista de verificação de 10 itens da Definição de Concluído](docs/screenshots/definition-of-done.png)

*Fila de Conclusão à esquerda e o portão de 10 itens da Definição de Concluído à direita.*

### Revisão de Segurança

![Painéis de Revisão de Segurança, Monitorador de Dívida Técnica e Regras de IA](docs/screenshots/security-review.png)

*Revisão de Segurança com seleção do revisor, além do Monitorador de Dívida Técnica e Regras & Personalidades de IA.*

### Alternador de idioma (Inglês / Turco / Árabe)

![Comparação da interface em Inglês, Turco e Árabe RTL](docs/screenshots/language-switcher.png)

*O mesmo console em Inglês, Turco e Árabe. O árabe alterna a página para `dir="rtl"`; chaves ainda não traduzidas retornam ao Inglês.*

### Pré-visualização do relatório PDF

![Pré-visualização do relatório em /api/report](docs/screenshots/pdf-report.png)*O relatório gerado por `/api/report`: pontuação geral, pontuações por categoria, tabela de DoD de 10 itens e o breakdown completo da auditoria. Use o diálogo de impressão do navegador ou `?format=pdf` para salvá-lo como PDF.*

### Migration Advisor

![Tela de Technology Discovery no Migration Advisor](docs/screenshots/migration-discovery.png)

![Tela de Migration Comparison no Migration Advisor](docs/screenshots/migration-comparison.png)

![Tela de Final Recommendation no Migration Advisor](docs/screenshots/migration-recommendation.png)

*Descoberta de Tecnologia, Comparação de Migração e Recomendação Final do aplicativo em execução. As telas restantes estão em `docs/screenshots/migration-*.png`; detalhes em [docs/migration-advisor.md](docs/migration-advisor.md).*

---

## Quick Start

### Pré-requisitos

- Node.js 22+
- PostgreSQL 16+
- Git
- CLI da Platform (opcional): `gh`, `glab`, `bb`, `az` ou `tea`

### Instalação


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


Gere um segredo de sessão real (o servidor se recusa a iniciar na produção com um valor fraco ou fictício):


```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```


Abra [http://localhost:3000](http://localhost:3000)

> **Autenticação:** O FinishOps requer login. Crie uma conta de administrador antes da primeira execução:
> 
```bash
> npm run create-user <username> <password>
> ```

>
> **Trabalhador de plano de fundo:** `POST /api/audit` a partir do console, revisões de segurança e trabalhos de benchmark são enfileirados no PostgreSQL e processados por um processo de trabalhador separado. Execute `npm run worker` em um segundo terminal com o mesmo `.env`; sem isso, aqueles trabalhos permanecem `pending`. (`POST /api/audit?sync=true` é apenas um caminho legado síncrono local.)
>

### Instalação da CLI


```bash
cd cli
npm link

finish audit      # Scan repository
finish doctor     # Health check
finish ship       # Pre-ship validation
finish release    # Create release
finish status     # Project status
```


### Variáveis de Ambiente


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


### USB+ Trust Layer e mock-detector

Duas verificações independentes são integradas à auditoria e ao gate de Definição de Feito (DoD) do FinishOps:

- **USB+ Trust Layer (`src/lib/security/usbplus.ts`)** — [PeepSick/usbplus](https://github.com/PeepSick/usbplus)
  porta determinística em TypeScript da engine `usb secscan` (MIT). Ele varre
  `.claude/skills/*/SKILL.md`, `skills/**`, `.cursor/rules/*.mdc` e configurações MCP
  (`.mcp.json`, `.cursor/mcp.json`, ...) no repositório. Ele compara o propósito declarado
  com o comportamento real: por exemplo, uma habilidade que afirma "buscar clima" mas lê
  `.ssh/id_rsa` produz uma constatação **P101 (capacidade não declarada)**. As constatações são escritas
  em `security_findings` com `reportedBy: ["usb-plus"]` e **executadas automaticamente em cada
  revisão de segurança** (mesmo sem revisor de IA). O item de auditoria **`skill-trust`** vale 100 quando
  o repositório não possui definições de habilidade/MCP (fora do escopo, declarado na nota), diminui em violações e bloqueia o lançamento através do item DoD **`skill-trust`**. Ele é determinístico e gratuito (não Pro).
- **mock-detector (`src/lib/mock-detector.ts` + `tools/mock-detector.mjs`)** — encontra
  código "escrito mas não conectado" (botões vazios, formulários mortos, telas com dados estáticos, formulários engolidoserros, comportamentos falsos, endpoints da API órfãos, etc.). Ele executa como um processo filho com
`--json --all` e mapeia para dois itens de auditoria: **`mock-high`** (alta gravidade) e
**`mock-medium`** (médio/baixo). Ele fecha os dois pontos cegos conhecidos do `unwired-detector`
(test-export exclusivo, cliente → rota ausente) enquanto oferece uma cobertura mais ampla. O
`unwired-code` o item do DOD também agora exige `mock-high` >= 100. Se o motor falhar, o
item é **0 (nenhuma evidência)** e não é silenciosamente passado.
O próprio CLI do motor suporta `--baseline=FILE`/`--write-baseline` (aceite conhecidos
resultados; apenas os resultados novos elevados falham em `--strict`, `--sarif=FILE` (SARIF 2.1.0 para o GitHub
Varredura de Código), `--summary` (`byKind` em JSON). Cada achado possui um `id` estável.
(dedo-da-mão) independente dos números das linhas.

---

### Verificação de conclusão da verificação

Quando `VERIFICATION_ENGINE_URL` + `VERIFICATION_ENGINE_TOKEN` são configurados,
`POST /api/audit` (o caminho real do trabalho "varrer" — `src/lib/jobs/handlers-scan.ts`)
envia uma solicitação `POST /v1/verify` real para o sistema separado e independente
Serviço de Verificação de Motorização (seu próprio repositório) (`src/lib/verification-client.ts`;
não existe importação entre os projetos, apenas HTTP). A resposta (a
`VerificationResult` + `Evidence[]` correspondendo ao contrato, validado com o
esquema local em `src/lib/contract.ts`) é persistido no `verification_runs`
tabela (`src/lib/verification-store.ts`) — a existente, nunca lida
A tabela `securityVerifications` foi deliberadamente não reutilizada (veja o comentário em
`src/db/schema.ts`: diferentes campos/forma, não cabos).

O check `verification` adicionado à Definição de Conclusão (`computeDod`,
`src/lib/ops.ts`) tem três estados:

- **Não configurado** (sem env): a verificação é `done: true` com a nota
"não configurado"—ele **não bloqueia o lançamento** (uma decisão deliberada para
uso auto-hospedado existente continua funcionando)).
- Configurado, última execução `passed`: `done: true`.
- Configurado mas nunca executado / última execução não é `passed` / VE inacessível ou
tempo esgotado:** `done: false` com uma nota de erro explícita — não é silencioso
passado e a retenção permanece bloqueada.

Evidência do início ao fim: `tests/verification-engine-integration.test.ts` — começa
o verdadeiro servidor de verificação-engine (`node src/server.ts`) como um separado
processo (`child_process.spawn`, porta TCP real) e executa o caminho do trabalho real
(`POST /api/audit` → "scan" job → `handlers-scan.ts`) contra um teste real
Postgres (`TEST_DATABASE_URL`, o nome deve terminar com `_test`). Sem VE de teste.
Sem `TEST_DATABASE_URL` a suíte é explicitamente ignorada com `[SKIP]`
(mesmo padrão que `release-db-integration.test.ts`).

---

## Arquitetura

O FinishOps é uma aplicação no Next.js 16 com App Router, suportada pelo PostgreSQL através do Drizzle ORM.

- **Rotas do servidor** (`src/app/api/**`) tratam varreduras de repositórios, vinculação de projetos, trabalhos, relatórios, revisão de segurança, faturamento e operações com GitHub/GitLab. As varreduras são persistidas como um snapshot e servidas ao painel por meio de `/api/state`.
- **Scanner** (`src/lib/scanner.ts`, `scanner-i18n.ts`) avalia documentação, testes, segurança, lançamento, arquitetura e itens de código não conectado. As verificações de documentação são multilíngues (10 localidades) e os requisitos de palavras-chave da documentação permanecem correspondidos tanto por termos em inglês quanto em turco.
- **Definição de Pronto** (`computeDod`, `src/lib/ops.ts`) bloqueia o avanço de `/api/release` em 10 verificações; verificações opcionais do Motor de Verificação e da Camada USB+ Trust são configuradas sem quebrar o uso auto-hospedado.
- **Trabalhador e trabalhos** (`src/worker.ts`, `src/lib/jobs/**`) processam varreduras de longa duração, revisões de segurança e benchmarks. O isolamento do workspace por usuário mantém alvos, clones e credenciais separados.
- **Frontend** (`src/components/**`) renderiza o console, fila, checklist DoD, painel de segurança, relatórios e alternador de idioma. O renderizador de relatório (`src/lib/report.ts`) produz um documento HTML autocontido; o PDF é criado pelo diálogo de impressão do navegador, não por um Chromium lado do servidor.
- **i18n** (`src/i18n/`) é livre de dependências: dicionários JSON em `src/i18n/locales/`, um leitor lado do servidor `cookies()` para `<html lang dir>` e um provedor do cliente que atualiza o idioma/orientação do documento e o cookie `fo_lang` sem recarregar a página.
- **MCP ainda não foi implementado** — não há dependência `@modelcontextprotocol` ou registro de servidor MCP em `src`/`cli`; veja [Ferramentas MCP](#mcp-tools) abaixo.

---

## Painel de Controle

| Painel | Descrição |
|--------|-----------|
| **Prontidão de Lançamento™** | Medidor circular mostrando a porcentagem geral de conclusão. Meta: 100%. |
| **Motor de Conclusão** | Gráfico de barras ao longo de 6 categorias: Arquitetura (15%), Testes (20%), Documentação (15%), Segurança (15%), Lançamento (15%), Código Não Conectado (20%). |
| **Auditor de Projeto** | Log estilo terminal mostrando resultados da varredura em tempo real. |
| **Quadro de Próxima Ação™** | Tarefas mais impactantes para concluir a seguir. |
| **Fila Finalização™** | Lista completa de tarefas com etiquetas de prioridade (Crítico → Baixo), conclusão em um clique e arquivos ausentes automaticamente gerados. |
| **Definição de Pronto™** | Checklist de 10 itens que bloqueia lançamentos: Funcionalidade, Testes, Docs, Benchmark, Segurança, Revisão de Segurança, Notas de Lançamento, Código Não Conectado, Skill/Confiança MCP (USB+), Verificação. |
| **Gerador de Lançamento** | Status Bloqueado / Desbloqueado / Enviado, aumento da SemVer, notas de lançamento, changelog e aumento de versão. |
| **Plataforma Git** | Status de ramo, commit, push, problemas, lançamentos — todas as plataformas suportadas. || **Fonte do Projeto** | Conecte um repositório por URL, caminho de servidor ou pasta carregada; armazenamento de token de repositório privado no dashboard é Pro (tokens de ambiente são a fallback para auto-hospedagem); redireciona a verificação de segurança. |
| **Emblema de Saúde do Repositório™** | Emblemas SVG ao vivo e Markdown pronto para cópia. |
| **Revisão de Segurança™** | Revisão por IA multissistema (Ollama local, revisores na nuvem quando configurados), achados da camada USB+ Trust Layer, resolva ou aceite o risco. |
| **Monitor de Dívida Técnica™** | Tendência de dívida baseada em sprints e meta de dívida aberta. |
| **Ship Doctor™ / Forgotten Work™** | Verificações de saúde do release e detecção de trabalho esquecido. |
| **Relatório PDF** | Abra/baixe um relatório autocontido via `/api/report`. |
| **Consultor de Migração** | Análise opcional de migração tecnológica somente leitura: 9 telas (Descoberta de Tecnologia → Blueprint de Migração), inspetor de evidências, exportação em Markdown/JSON e plano de benchmark/PoC. |
| **Regras e Personas de IA** | Matriz de permissões do agente, regras do cliente, simulador de solicitação do construtor. |
| **Alternador de idioma** | Dropdown no cabeçalho para 10 idiomas; atualiza a interface ao vivo e configura `fo_lang`. |
| **Conta** | Altere a senha de administrador. |
| **Plano e Cobrança** | Plano atual, upgrade para Pro, portal da Stripe, status da assinatura. |

---

## API

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| `GET` | `/api/state` | Snapshot completo do projeto |
| `GET` | `/api/health` | Verificação de saúde |
| `POST` | `/api/audit` | Verificar repositório |
| `POST` | `/api/finish` | Concluir próxima ou tarefa selecionada |
| `GET` | `/api/readiness` | Pontuação de prontidão e DoD (Definition of Done) |
| `GET` | `/api/technical-debt` | Dados de tendência de dívida |
| `GET` | `/api/release` | Status do release |
| `POST` | `/api/release` | Criar release (DoD obrigatório) |
| `GET` | `/api/report` | Relatório HTML autocontido (`?format=pdf`, `?download=1`; sessão necessária) |
| `POST` | `/api/deny` | Registrar recusa de escopo |
| `POST` | `/api/reset` | Redefinir área de trabalho |
| `GET` | `/api/github` | Status Git + detecção da plataforma |
| `POST` | `/api/github` | Operações Git/plataforma |
| `POST` | `/api/ship-doctor` | Verificação de saúde do release |
| `POST` | `/api/forgotten` | Varredura de trabalho esquecido |
| `POST` | `/api/auth/login` | Autenticar, definir cookie de sessão |
| `POST` | `/api/auth/register` | Criar conta Free |
| `POST` | `/api/auth/logout` | Limpar sessão |
| `POST` | `/api/auth/change-password` | Alterar senha (requer sessão) |
| `GET` | `/api/project` | Raiz do alvo de verificação atual |
| `POST` | `/api/project` | Definir alvo de verificação — URL Git (clonado) ou caminho local || `GET` | `/api/project/ls` | Listar subdiretórios de um caminho do servidor (sessão necessária) |
| `POST` | `/api/project/upload` | Carregar uma pasta de projeto a partir do navegador |
| `POST` | `/api/project/token` | Armazenar token GitHub/GitLab para repositórios privados (escrita Pro; o status de `GET` permanece gratuito) |
| `GET` | `/api/badge` | Emblema SVG de saúde do repositório (público, sem autenticação). Tipos: `readiness`, `dod`, `tasks`, `shipped` |
| `GET` / `POST` | `/api/jobs`, `/api/jobs/poll`, `/api/jobs/[id]` | Fila de processos em segundo plano e status |
| `GET` | `/api/migration/discovery` | Inteligência do repositório do Migration Advisor (somente leitura, sessão necessária) |
| `POST` / `GET` | `/api/migration/analyze` | Executar análise de decisão do Migration Advisor (corpo JSON ou parâmetros de consulta) |
| `POST` / `GET` | `/api/migration/export` | Exportar análise do Migration Advisor como JSON ou Markdown (`?format=json\|markdown`) |
| `POST` | `/api/migration/benchmark` | Agendar a tarefa de benchmark segura existente apenas quando o corpo tiver `approve: true` |
| `GET` | `/api/security` | Estado e descobertas da revisão de segurança |
| `POST` | `/api/security/review` | Executar revisão de segurança |
| `POST` | `/api/security/verify` | Verificar cruzadamente uma descoberta com um revisor configurado |
| `POST` | `/api/security/resolve`, `/api/security/accept-risk` | Resolver ou aceitar risco para uma descoberta |
| `POST` | `/api/billing/checkout`, `/api/billing/portal` | Iniciar Stripe Checkout ou Portal de Faturamento (sessão necessária) |
| `GET` | `/api/billing/status` | Status de faturamento (sessão necessária) |
| `POST` | `/api/billing/webhook` | Webhook Stripe (público, assinatura verificada) |

### POST /api/github

API unificada para todas as plataformas Git.


```json
{
  "action": "commit-and-push",
  "message": "fix: resolve timeout issue",
  "platform": "github"
}
```


**Ações:** `status`, `commit`, `push`, `commit-and-push`, `create-issue`, `list-issues`, `create-release`, `list-releases`, `add-tag`, `detect-platform`, `list-platforms`

**Plataformas:** `github`, `gitlab`, `bitbucket`, `azure`, `gitea`, `forgejo`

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

## Ferramentas MCP

> **Observação de honestidade (FO-1):** A tabela abaixo **não** descreve um servidor MCP
> (Protocolo de Contexto do Modelo) real ainda — não há dependência `@modelcontextprotocol`
> e não há registro de servidor MCP em `src`/`cli` (nem em
> `package.json`). Essas ferramentas estão **planejadas**; atualmente, a funcionalidade equivalente
> está disponível através da API REST e do CLI (veja [API](#api) e [CLI](#cli) —
> `finish audit`, `finish release`, `/api/github`, `/api/ship-doctor`, etc.).
> Até que um servidor MCP seja adicionado, esta tabela **não é invocável** como uma
> interface de "integração de agente IA".FinishOps planeja expor ferramentas via MCP (Protocolo de Contexto de Modelo) para integração com agentes de IA — ainda não implementado, veja a nota acima:

| Ferramenta (planejada) | Descrição |
|------|-------------|
| `audit_repository()` | Escanear repositório, listar itens faltantes |
| `finish_project()` | Concluir todas as tarefas em fila |
| `check_definition_of_done()` | Relatar status DoD do marco |
| `technical_debt()` | Medição de dívida baseada em sprints |
| `generate_release()` | Gerar Notas de Lançamento + Registro de Alterações |
| `prepare_v1()` | Preparar candidata a lançamento v1.0.0 |
| `git_status()` | Branch, estado sujo, arquivos em staging/modificados |
| `git_commit_push()` | Commit e push de todas as alterações |
| `platform_create_issue()` | Criar issue na plataforma detectada |
| `platform_create_release()` | Criar lançamento na plataforma detectada |

---

## Suporte a Plataformas

| Plataforma | CLI | Status | Issues | Lançamentos |
|----------|-----|--------|--------|----------|
| GitHub | `gh` | ✅ Completo | ✅ | ✅ |
| GitLab | `glab` | ✅ Completo | ✅ | ✅ |
| Bitbucket | `bb` | ⚠️ Parcial | ✅ | ❌ |
| Azure DevOps | `az` | ⚠️ Parcial | ✅ | ❌ |
| Gitea | `tea` | ✅ Completo | ✅ | ✅ |
| Forgejo | `tea` | ✅ Completo | ✅ | ✅ |

Plataforma detectada automaticamente da URL remota. Seleção manual disponível.

---

## Testes


```bash
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```


Um novo `npx vitest run` com `TEST_DATABASE_URL` definido relata **55 arquivos passados (55)** e **862 testes passados (862), 0 ignorados** — isto inclui os conjuntos de integração do banco de dados real e da Verificação Engine. Um novo `npx vitest run` **sem** `TEST_DATABASE_URL` relata **50 arquivos passados, 5 ignorados (55)** e **853 testes passados, 12 ignorados (865)**; os 5 arquivos ignorados são os conjuntos de integração do banco de dados/Verificação Engine. A cobertura inclui lógica de negócios, casos extremos, pontuação de confiança, geração de arquivos, clientes da plataforma, varredura, verificações de saúde, detecção de trabalho esquecido, comportamento fail-closed com segredo de sessão, armazenamento criptografado de credenciais git, resistência à injeção de comando git, isolamento do espaço de trabalho, faturamento, relatórios PDF, camada USB + Trust Layer, mock-detector, dicionários i18n e o motor Migration Advisor, API, UI e cenários de aceitação. A cobertura E2E do navegador está registrada no relatório de prontidão do lançamento.

---

## Estrutura do Projeto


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

## Stack Tecnológica

| Camada | Tecnologia |
|-------|------------|
| Frontend | Next.js 16, React 19, Tailwind CSS 4 |
| Backend | Rotas de API do Next.js |
| Banco de Dados | PostgreSQL 16, Drizzle ORM |
| Git | CLIs específicos da plataforma (`gh`, `glab`, `bb`, `az`, `tea`) |
| Linguagem | TypeScript 5.9 |
| i18n | Dicionários JSON livres de dependência (`src/i18n/locales/*.json`) com seleção de localidade via cookie/query e suporte a RTL |
| Testes | Vitest |

---## Scripts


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

## Documentação

Documentação:

- [docs/BILLING.md](docs/BILLING.md) — infraestrutura de assinatura Stripe
- [docs/migration-advisor.md](docs/migration-advisor.md) — arquitetura, pontuação, API e limitações conhecidas do Migration Advisor
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — licenças de pacotes de terceiros e atribuição
- [docs/RELEASE-READINESS.md](docs/RELEASE-READINESS.md) — testes para candidatos a lançamento, segurança e evidências de "dogfooding"
- [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) — auditoria de segurança pré-lançamento e riscos remanescentes
- [docs/BACKLOG.md](docs/BACKLOG.md) — backlog documentado pós-1.1.0
- [docs/LICENSING.md](docs/LICENSING.md) — decisão sobre modelo de licença e receita
- [docs/FEATURES-AUDIT.md](docs/FEATURES-AUDIT.md) — snapshot da auditoria de recursos
- [docs/api/README.md](docs/api/README.md) — referência à API
- [docs/guides/](docs/guides/) — instalação, auto-hospedagem e solução de problemas
- [docs/examples/](docs/examples/) — exemplos de solicitações da API/CLI/reports
- [docs/adr/](docs/adr/), [docs/rfc/](docs/rfc/), [docs/spec/](docs/spec/) — decisões de arquitetura, RFCs e especificações

As traduções do README estão vinculadas no topo. Toda a outra documentação está apenas em inglês.

---

## Contribuindo

Veja [CONTRIBUTING.md](CONTRIBUTING.md) para as diretrizes.

## Segurança

Veja [SECURITY.md](SECURITY.md) para relatar vulnerabilidades.

## Nucleo de Código Aberto vs FinishOps Pro

Este repositório é o **núcleo com licença MIT**: motor de auditoria, Definição de Concluído, fila final, gerador local de releases, Ship Doctor, trabalhos esquecidos, rastreamento de dívida técnica, emblema de saúde do repositório, relatório PDF, camada USB + Trust, detetor simulado, interface de usuário com 10 idiomas, CLI e revisor de segurança local **Ollama**.

**FinishOps Pro** ($15/mês, hospedado) adiciona o lado da nuvem que não está neste repositório: varreduras hospedadas e agendadas, revisores de IA na nuvem (Claude, Codex, Gemini, OpenRouter, compatíveis com OpenAI), verificação gerenciada, armazenamento de tokens de repositórios privados gerenciado pelo painel e suporte prioritário. As variáveis de ambiente `GITHUB_TOKEN`/`GITLAB_TOKEN` do lado do servidor permanecem disponíveis para clonagem privada auto-hospedada. Veja [docs/LICENSING.md](docs/LICENSING.md) e [docs/BILLING.md](docs/BILLING.md).

## Licença

O código é **MIT** — use-o, hospede-o, mude-o. Veja [LICENSE](LICENSE) e [NOTICE](NOTICE) para os termos de atribuição, e [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) para licenças de terceiros (incluindo sharp/libvips LGPL e caniuse-lite CC-BY-4.0).

**O nome e a marca não fazem parte da concessão MIT**. As forks devem ser distribuídas sob um nome diferente, podem dizer "baseado em FinishOps" com um link e não devem implicar endosso. Veja [TRADEMARK.md](TRADEMARK.md).Modelo de negócio e separação do repositório público/privado: [docs/LICENSING.md](docs/LICENSING.md).

---

<div align="center">

**Feito com carinho pela FinishOps**

*"Ideias são opcionais. Lançamentos são obrigatórios."*

</div>