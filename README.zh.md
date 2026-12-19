<div align="center">

# FinishOps — 完成任何事，交付每一件产品。

**每个项目都只做到 90%，FinishOps 让它达到 100%。**

*自主发布工程师*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://www.postgresql.org)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-CCFF00)](https://orm.drizzle.team)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](#license)

[特性](#features) · [截图](#screenshots) · [快速开始](#quick-start) · [API](#api) · [CLI](#cli) · [MCP](#mcp-tools) · [平台支持](#platform-support)

**语言：** 英语 · [土耳其语](README.tr.md) · [德语](README.de.md) · [法语](README.fr.md) · [西班牙语](README.es.md) · [葡萄牙语](README.pt.md) · [俄语](README.ru.md) · [中文](README.zh.md) · [日语](README.ja.md) · [阿拉伯语](README.ar.md)

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

---

</div>

## FinishOps 是什么？

你已经完成了编码。143 次提交之后——没有发布，没有变更日志，README 已过时。

FinishOps 是一款**发布运维控制台**，在构建者停止工作后接管任务。它会扫描你的仓库，识别缺失的部分，并系统地完善项目，使其达到生产就绪状态。

> *“在当前里程碑达到完成定义之前，不添加任何新功能。”*

构建模式已关闭。我们不增加功能——我们专注于完成你已开始的工作。

---

## 特性

| 特性 | 功能说明 | 状态 |
|---------|-------------|--------|
| **Finish Timeline™** | 从仓库到发布的可视化旅程。共 7 个阶段，每个阶段完成后转为绿色。 | ✅ 已上线 |
| **Repo Health Badge™** | 为 README 提供动态 SVG 徽章（就绪状态、完成定义、任务、已发布）。公共端点——可直接嵌入任何仓库。 | ✅ 已上线 |
| **Ship Doctor™** | 发布健康检查。自上次发布以来的提交次数、缺失文件、0-100 评分。 | ✅ 已上线 |
| **Forgotten Work™** | 扫描被遗忘的文档、测试缺口以及发布清单项目。 | ✅ 已上线 |
| **Audit Engine** | 扫描整个仓库。跨 6 个类别进行评分，跟踪每个迭代周期的技术债务。 | ✅ 已上线 |
| **Finish Queue** | 基于优先级的任务列表。自动生成缺失文件，一键完成。 | ✅ 已上线 |
| **Definition of Done** | 硬性关卡：所有 10 项检查通过前不发布：功能、测试、文档、基准测试、安全、安全审查、发布说明、未连接代码、技能/MCP 信任（USB+）、验证。 | ✅ 已上线 |
| **Release Generator** | SemVer 版本升级、发布说明、变更日志、多平台发布。 | ✅ 已上线 |
| **Technical Debt Monitor** | 基于迭代周期的技术债务跟踪，配有可视化趋势图表。 | ✅ 已上线 |
| **Release Trust** | 客户视角评分。基于信号的计算信任度。 | ✅ 已上线 || **迁移顾问** | 可选的只读技术迁移情报：自由输入当前/目标技术，基于证据的评分、覆盖范围与置信度，`STAY`/optimize/partial/incremental/full/`INSUFFICIENT_EVIDENCE` 推荐建议，蓝图及 Markdown/JSON 导出。绝不会成为发布阻塞项。 | ✅ 已上线 |
| **安全审查** | 多模型 AI 安全审查（本地 Ollama 或云端评审器）加上确定性的 USB+ 信任层；支持解决风险或接受审查发现的风险。 | ✅ 已上线 |
| **USB+ 信任层** | 技能/MCP 合约验证器：检测未声明的能力（P101）并分析 MCP 配置权限。每次安全审查均确定性地运行；同时也是 DoD `skill-trust` 检查。 | ✅ 已上线 |
| **mock-detector** | 发现空按钮、死表单、静态数据屏幕、被吞没的错误和孤立的 API 端点。向 DoD `unwired-code` 检查（`mock-high` / `mock-medium`）提供数据，并输出基线和 SARIF 格式结果。 | ✅ 已上线 |
| **PDF 报告** | 自包含的 HTML 报告，支持打印/PDF 模式（`/api/report`, `?format=pdf`, `?download=1`）。由浏览器生成 PDF；服务器不打包 Chromium。 | ✅ 已上线 |
| **项目源** | 指向 FinishOps 的任何仓库——粘贴公共 Git URL（自动克隆至 `.workspaces/`），**从您自己的计算机上传文件夹**，浏览并选择**服务器本地目录**（仅限管理员；需要 `FINISHOPS_LOCAL_ROOTS`），或通过服务器端 `GITHUB_TOKEN`/`GITLAB_TOKEN` 克隆**私有**仓库；从仪表板保存 GitHub/GitLab Token (**私有仓库访问**) 是 **Pro** 功能。 | ✅ 已上线 |
| **十语言界面** | 土耳其语（默认）、英语、德语、法语、西班牙语、葡萄牙语、俄语、中文、日语和 Arabic（RTL）。选择存储在 `fo_lang` Cookie 中；`?lang=` 在首次访问时生效。缺失的键回退为英语，然后土耳其语。 | ✅ 已上线 |
| **账户** | 已登录管理员可更改应用内密码——无需 CLI。 | ✅ 已上线 |
| **计划与计费** | Stripe Pro 订阅（结账、计费门户、状态、Webhook）。即使没有 Stripe 密钥，站点也可在免费版上继续运行。 | ✅ 已上线 |

---

## 迁移顾问

**不要重写已经能运行的内容，只迁移真正重要的部分。**

迁移顾问是一个可选的只读模块，可帮助决策技术迁移是否必要、经济、安全且技术上可行——而不是默认假设重写总是更好。

- **自由分析：** 任意选择当前技术和目标技术（也可留空目标）；支持语言、桌面/移动、框架、数据库、运行时、API、架构和部署。- **基于证据的决策引擎**：对照 14 项加权标准比较 `STAY`、`STAY_AND_OPTIMIZE`、`PARTIAL_MIGRATION`、`INCREMENTAL_MIGRATION` 和 `FULL_MIGRATION`；当覆盖率不足时返回 `INSUFFICIENT_EVIDENCE`。评分结果将揭示 `discoveryCoverage`、`decisionEvidenceCoverage`、`confidence` 中的阻碍因素及受影响的组件。
- **蓝图与基准计划**：在建议迁移时提供分阶段计划、回滚策略、对等性检查清单和基准/概念验证（PoC）计划；在保持现状时则提供优化方案。执行基准测试需经明确批准，并采用现有的安全运行器，该运行器用于测量 FinishOps 主机自身（而非所连接的仓库或目标技术）；实测值与估计值始终保持分离。
- **输出内容**：9 个仪表板屏幕、Markdown 和 JSON 导出（`/api/migration/export?format=...`）、具有源码依据的兼容性表、验证标记以及敏感信息脱敏。
- **安全边界**：默认只读；绝不编辑仓库文件、安装依赖项、执行仓库指令或将源代码发送至外部。该建议为可选项，且**绝不会成为发布阻塞因素**。

有关架构、评分权重、API 及已知限制，请参阅 [docs/migration-advisor.md](docs/migration-advisor.md)。

---

## 截图示例

### 演示（GIF）

![FinishOps 演示：切换界面语言并打开报告](docs/screenshots/demo.gif)

*由运行中应用程序的真实浏览器截图拼接而成：从英语 → 土耳其语 → 阿拉伯语（RTL），以及在 `/api/report` 处显示的报告预览。*

### 仪表板概览

![带有发布就绪、完成引擎和项目审计器的仪表板概览](docs/screenshots/dashboard-overview.png)

*发布就绪状态、完成引擎中的类别评分，以及实时项目审计器日志。*

### 项目源码与仓库健康徽章

![项目源码与仓库健康徽章面板](docs/screenshots/project-source.png)

*连接 Git URL、服务器目录或上传文件夹；Pro 仪表板令牌存储；复制徽章 Markdown。*

### “完成定义”（Definition of Done）

![Finish Queue 以及 10 项“完成定义”检查清单](docs/screenshots/definition-of-done.png)

*左侧为 Finish Queue，右侧为包含 10 项的“完成定义”门禁。*

### 安全审查

![安全审查、技术债务监控器与 AI 规则面板](docs/screenshots/security-review.png)

*支持选择审查人的安全审查功能，外加技术债务监控器以及 AI 规则与人设（Personas）。*

### 语言切换器（英语 / 土耳其语 / 阿拉伯语）

![英语、土耳其语和阿拉伯语 RTL 界面对比](docs/screenshots/language-switcher.png)

*同一控制台在英语、土耳其语和阿拉伯语环境下的显示效果。阿拉伯语会将页面切换至 `dir="rtl"`；尚未翻译的键将回退至英语。*

### PDF 报告预览

![/api/report 处的报告预览](docs/screenshots/pdf-report.png)*由 `/api/report` 生成的报告：总体分数、类别分数、10 项完成度（DoD）表和完整的审计明细。使用浏览器打印对话框或 `?format=pdf` 将其保存为 PDF。*

### 迁移顾问

![迁移顾问中的技术发现屏幕](docs/screenshots/migration-discovery.png)

![迁移顾问中的迁移比较屏幕](docs/screenshots/migration-comparison.png)

![迁移顾问中的最终建议屏幕](docs/screenshots/migration-recommendation.png)

*来自运行中应用程序的技术发现、迁移比较和最终建议。其余屏幕在 `docs/screenshots/migration-*.png` 中；详情见 [docs/migration-advisor.md](docs/migration-advisor.md)。*

---

## 快速开始

### 先决条件

- Node.js 22+
- PostgreSQL 16+
- Git
- 平台 CLI（可选）：`gh`、`glab`、`bb`、`az` 或 `tea`

### 安装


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


生成一个真实的会话密钥（服务器在生产环境拒绝使用弱值或占位符值启动）：


```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```


打开 [http://localhost:3000](http://localhost:3000)

> **认证：** FinishOps 需要登录。首次运行前需创建管理员账户：
> 
```bash
> npm run create-user <username> <password>
> ```

>
> **后台工作进程：** 在控制台运行 `POST /api/audit`，安全审查和基准测试作业会排队存储在 PostgreSQL 中，并由独立的工作进程处理。请在第二个终端中以相同的 `.env` 运行 `npm run worker`；若无此设置，这些作业将保持 `pending`。（`POST /api/audit?sync=true` 仅为本地同步的遗留路径。）
>

### CLI 安装


```bash
cd cli
npm link

finish audit      # Scan repository
finish doctor     # Health check
finish ship       # Pre-ship validation
finish release    # Create release
finish status     # Project status
```


### 环境变量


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


### USB+ 信任层与 mock-detector（模拟检测器）

两项独立的检查已接入 FinishOps 审计和完成度（DoD）网关：

- **USB+ 信任层（`src/lib/security/usbplus.ts`）** — [PeepSick/usbplus](https://github.com/PeepSick/usbplus)
  `usb secscan` 引擎的确定性 TypeScript 移植版本（MIT）。它会扫描
  `.claude/skills/*/SKILL.md`、`skills/**`、`.cursor/rules/*.mdc` 以及 MCP 配置
  （`.mcp.json`、`.cursor/mcp.json`，……）等仓库内容。它将声明的目的与实际行为进行比较：例如，一个声称能“获取天气”的技能却读取了
  `.ssh/id_rsa`，则会生成 **P101（未声明的能力）** 发现项。发现结果写入
  `security_findings`，并使用 `reportedBy: ["usb-plus"]`，**在每次安全审查时自动运行**（即使没有 AI 审核员）。审计项 **`skill-trust`** 的值为 100（当仓库中没有技能/MCP 定义时，属于范围外内容，已在注释中说明），发现违规时该值下降，并通过 **`skill-trust`** 完成度项目阻止发布。它是确定性的且免费的（非 Pro 版）。
- **mock-detector（`src/lib/mock-detector.ts` + `tools/mock-detector.mjs`）** — 查找“已编写但未连接”的代码（空按钮、死表单、静态数据屏幕、被吞没的错误、虚假行为、孤立的 API 端点等）。它作为子进程与 `--json --all` 一同运行，并映射到两个审计项目：**`mock-high`**（高严重性）和 **`mock-medium`**（中/低严重性）。它关闭了 `unwired-detector` 的两个已知盲点（仅限测试的导出、客户端 → 缺失的路由），同时提供更广泛的覆盖范围。`unwired-code` 定义完成（DoD）项目现在要求 `mock-high` >= 100。如果引擎失败，该项目标记为 **0（无证据）**，并且不会静默通过。
引擎自身的 CLI 支持 `--baseline=FILE` / `--write-baseline`（接受已知问题；仅新的高严重性问题会导致 `--strict` 失败）、`--sarif=FILE`（SARIF 2.1.0，用于 GitHub Code Scanning）、`--summary`（JSON 中的 `byKind`）。每个问题都有稳定的 `id`（指纹），独立于行号。

---

### 验证 DoD 检查

当配置 `VERIFICATION_ENGINE_URL` + `VERIFICATION_ENGINE_TOKEN` 时，`POST /api/audit`（实际的"扫描”作业路径 — `src/lib/jobs/handlers-scan.ts`）会向独立的 Verification Engine 服务（其自有仓库）发送真实的 `POST /v1/verify` 请求（`src/lib/verification-client.ts`；项目之间没有导入关系，仅使用 HTTP）。响应（包含匹配合同且已通过本地 schema（位于 `src/lib/contract.ts`）验证的 `VerificationResult` + `Evidence[]`）被持久化存储到 `verification_runs` 表（`src/lib/verification-store.ts`）中——现有的、从未被读取的 `securityVerifications` 表刻意未被复用（参见 `src/db/schema.ts` 中的注释：字段/形状不同，尚未连接）。

添加到 Definition of Done（完成定义）(`computeDod`, `src/lib/ops.ts`) 的 `verification` 检查有三种状态：

- **未配置**（无环境变量）：该检查的状态为 `done: true`，附带注释“未配置”——它**不会阻塞发布**（这是一项 deliberate 决策，以确保现有的自托管使用方式仍可继续运行）。
- **已配置，上次运行结果为 `passed`：** `done: true`。
- **已配置但未运行 / 上次运行结果非 `passed` / VE 无法访问或超时：** `done: false` 并附有明确的错误注释——它不会静默通过，且发布将被锁定。

端到端证据：`tests/verification-engine-integration.test.ts` —— 启动真实的 verification-engine 服务器（`node src/server.ts`）作为独立进程（`child_process.spawn`，真实 TCP 端口），并对真实的测试 Postgres（`TEST_DATABASE_URL`，名称必须以 `_test` 结尾）运行实际的作业路径 (`POST /api/audit` → "scan" 作业 → `handlers-scan.ts`)。不存在模拟的 VE。若无 `TEST_DATABASE_URL`，套件将明确跳过并标记为 `[SKIP]`（遵循与 `release-db-integration.test.ts` 相同的模式）。

---

## 架构

FinishOps 是一个基于 PostgreSQL（通过 Drizzle ORM）的 Next.js 16 App Router 应用程序。- **服务器路由** (`src/app/api/**`) 负责仓库扫描、项目绑定、任务处理、报告生成、安全审查、计费以及 GitHub/GitLab 操作。扫描结果以快照形式持久化，并通过 `/api/state` 提供给仪表板。
- **扫描器** (`src/lib/scanner.ts`, `scanner-i18n.ts`) 评估文档、测试、安全、发布、架构及未布线代码项目。文档检查支持多语言（10 种区域设置），且文档关键词要求同时匹配英文和土耳其文术语。
- **完成定义** (`computeDod`, `src/lib/ops.ts`) 对 `/api/release` 实施基于 10 项检查的关卡；可选的验证引擎和 USB+ 信任层检查已集成，且不会破坏自托管使用场景。
- **工作节点与任务** (`src/worker.ts`, `src/lib/jobs/**`) 处理长时运行扫描、安全审查和基准测试。每个用户的工作空间隔离确保目标、克隆副本和凭证彼此独立。
- **前端** (`src/components/**`) 渲染控制台、队列、完成定义检查表、安全面板、报告及语言切换器。报告渲染器 (`src/lib/report.ts`) 生成独立的 HTML 文档；PDF 由浏览器的打印对话框创建，而非服务端 Chromium。
- **国际化 (i18n)** (`src/i18n/`) 无外部依赖：`src/i18n/locales/` 下的 JSON 词库、用于 `<html lang dir>` 的服务端 `cookies()` 读取器，以及客户端提供者（在不刷新页面的情况下更新文档语言和方向，并设置 `fo_lang` Cookie）。
- **MCP 尚未实现** —— `@modelcontextprotocol` 无依赖项，`src`/`cli` 中未注册 MCP 服务器；详见下方的 [MCP 工具](#mcp-tools)。

---

## 仪表板

| 面板 | 描述 |
|-------|-------------|
| **发布就绪™** | 环形仪表盘，显示整体完成百分比。目标：100%。 |
| **完成引擎** | 跨 6 个类别的柱状图：架构 (15%)、测试 (20%)、文档 (15%)、安全 (15%)、发布 (15%)、未布线代码 (20%)。 |
| **项目审计员** | 终端风格的日志，实时显示扫描结果。 |
| **下一步行动板™** | 接下来最具影响力的待完成任务。 |
| **完成队列™** | 包含优先级徽章（关键 → 低）的全任务列表、一键完成和自动生成的缺失文件。 |
| **完成定义™** | 10 项检查清单，作为发布的关卡：特性、测试、文档、基准、安全、安全审查、发布说明、未布线代码、技能/MCP 信任 (USB+)、验证。 |
| **发布生成器** | 锁定/解锁/已发货状态、SemVer 版本升级、发布说明、变更日志和版本号更新。 |
| **Git 平台** | 分支状态、提交、推送、问题、发布 —— 支持所有平台。 || **项目来源** | 通过 URL、服务器路径或上传的文件夹连接代码库；仪表板私有仓库令牌存储为 Pro 版（环境令牌为自托管的备用方案）；重新定位扫描目标。 |
| **仓库健康徽章™** | 实时 SVG 徽章和可复制的 Markdown 格式。 |
| **安全审查™** | 多模型 AI 审查（Ollama 本地模式，配置时可切换至云端评审器），USB+ 信任层发现项，解决或接受风险。 |
| **技术债务监控™** | 基于冲刺周期的债务趋势及未结债务目标。 |
| **发布医生™ / 遗忘工作™** | 发布健康检查与遗忘工作检测功能。 |
| **PDF 报告** | 通过 `/api/report` 打开/下载自包含的报告。 |
| **迁移顾问** | 可选的只读技术迁移分析：9 个屏幕（技术发现 → 迁移蓝图）、证据检查器、Markdown/JSON 导出以及基准测试/PoC 计划。 |
| **AI 规则与角色** | 代理权限矩阵、客户规则、构建者请求模拟器。 |
| **语言切换器** | 头部下拉菜单支持 10 种区域设置；实时更新 UI 并设置 `fo_lang`。 |
| **账户** | 更改管理员密码。 |
| **计划与账单** | 当前订阅计划、升级至 Pro、Stripe 门户、订阅状态。 |

---

## API

| 方法 | 端点 | 描述 |
|--------|----------|-------------|
| `GET` | `/api/state` | 完整项目快照 |
| `GET` | `/api/health` | 健康检查 |
| `POST` | `/api/audit` | 扫描代码库 |
| `POST` | `/api/finish` | 完成下一个或选定的任务 |
| `GET` | `/api/readiness` | 就绪度评分与完成定义（DoD） |
| `GET` | `/api/technical-debt` | 债务趋势数据 |
| `GET` | `/api/release` | 发布状态 |
| `POST` | `/api/release` | 创建发布（需满足 DoD） |
| `GET` | `/api/report` | 自包含 HTML 报告（`?format=pdf`, `?download=1`；需要会话） |
| `POST` | `/api/deny` | 记录范围拒绝 |
| `POST` | `/api/reset` | 重置工作区 |
| `GET` | `/api/github` | Git 状态 + 平台检测 |
| `POST` | `/api/github` | Git/平台操作 |
| `POST` | `/api/ship-doctor` | 发布健康检查 |
| `POST` | `/api/forgotten` | 遗忘工作扫描 |
| `POST` | `/api/auth/login` | 身份验证并设置会话 Cookie |
| `POST` | `/api/auth/register` | 创建免费账户 |
| `POST` | `/api/auth/logout` | 清除会话 |
| `POST` | `/api/auth/change-password` | 更改密码（需要会话） |
| `GET` | `/api/project` | 当前扫描目标根目录 |
| `POST` | `/api/project` | 设置扫描目标——Git URL（已克隆）或本地路径 || `GET` | `/api/project/ls` | 列出服务器路径下的子目录（需要会话） |
| `POST` | `/api/project/upload` | 从浏览器上传项目文件夹 |
| `POST` | `/api/project/token` | 为私有仓库存储 GitHub/GitLab 令牌（专业版写入；`GET` 状态保持空闲） |
| `GET` | `/api/badge` | 仓库健康徽章 SVG（公开，无需身份验证）。类型：`readiness`、`dod`、`tasks`、`shipped` |
| `GET` / `POST` | `/api/jobs`、`/api/jobs/poll`、`/api/jobs/[id]` | 后台作业队列和状态 |
| `GET` | `/api/migration/discovery` | Migration Advisor 仓库情报（只读，需要会话） |
| `POST` / `GET` | `/api/migration/analyze` | 执行 Migration Advisor 决策分析（JSON 主体或查询参数） |
| `POST` / `GET` | `/api/migration/export` | 导出 Migration Advisor 分析结果（JSON 或 Markdown，[`?format=json\|markdown`]） |
| `POST` | `/api/migration/benchmark` | 仅在主体包含 `approve: true` 时排队现有的安全基准作业 |
| `GET` | `/api/security` | 安全审查状态和发现项 |
| `POST` | `/api/security/review` | 执行安全审查 |
| `POST` | `/api/security/verify` | 与配置的检查员交叉验证发现项 |
| `POST` | `/api/security/resolve`、`/api/security/accept-risk` | 解决或接受发现项的风险 |
| `POST` | `/api/billing/checkout`、`/api/billing/portal` | 启动 Stripe Checkout 或计费门户（需要会话） |
| `GET` | `/api/billing/status` | 计费状态（需要会话） |
| `POST` | `/api/billing/webhook` | Stripe webhook（公开，签名已验证） |

### POST /api/github

统一用于所有 Git 平台的 API。


```json
{
  "action": "commit-and-push",
  "message": "fix: resolve timeout issue",
  "platform": "github"
}
```


**操作：** `status`、`commit`、`push`、`commit-and-push`、`create-issue`、`list-issues`、`create-release`、`list-releases`、`add-tag`、`detect-platform`、`list-platforms`

**平台：** `github`、`gitlab`、`bitbucket`、`azure`、`gitea`、`forgejo`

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

## MCP 工具

> **诚实说明（FO-1）：** 下表**并未**描述一个真实的 MCP（模型上下文协议）服务器——目前不存在 `@modelcontextprotocol` 依赖项，且在 `src`/`cli`（以及
> `package.json`）中也没有 MCP 服务器注册。这些工具**已计划**；今天等效功能可通过 REST API 和 CLI 使用（请参阅 [API](#api) 和 [CLI](#cli) —
> `finish audit`、`finish release`、`/api/github`、`/api/ship-doctor` 等）。
> 直到添加 MCP 服务器之前，该表**不可调用**作为“AI 代理集成”接口。FinishOps 计划通过 MCP（模型上下文协议）暴露工具以支持 AI 代理集成——目前尚未实施，请参阅上文注释：

| 工具（计划中） | 描述 |
|------|-------------|
| `audit_repository()` | 扫描仓库，列出缺失项 |
| `finish_project()` | 完成所有队列任务 |
| `check_definition_of_done()` | 报告里程碑 DoD 状态 |
| `technical_debt()` | 基于冲刺的技术债度量 |
| `generate_release()` | 生成发布说明 + 变更日志 |
| `prepare_v1()` | 准备 v1.0.0 候选版本 |
| `git_status()` | 分支、脏状态、暂存/修改的文件 |
| `git_commit_push()` | 提交并推送所有更改 |
| `platform_create_issue()` | 在检测到平台上创建问题 |
| `platform_create_release()` | 在检测到平台上创建发布版本 |

---

## 平台支持

| 平台 | CLI | 状态 | 问题 | 发布版本 |
|----------|-----|--------|--------|----------|
| GitHub | `gh` | ✅ 完整 | ✅ | ✅ |
| GitLab | `glab` | ✅ 完整 | ✅ | ✅ |
| Bitbucket | `bb` | ⚠️ 部分 | ✅ | ❌ |
| Azure DevOps | `az` | ⚠️ 部分 | ✅ | ❌ |
| Gitea | `tea` | ✅ 完整 | ✅ | ✅ |
| Forgejo | `tea` | ✅ 完整 | ✅ | ✅ |

平台可通过远程 URL 自动检测，也支持手动选择。

---

## 测试


```bash
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```


新的 `npx vitest run` 设置 `TEST_DATABASE_URL` 后报告 **通过的文件数为 55 (共 55)** 和 **通过的测试数为 862 (共 862)，跳过 0**——这包括真实的数据库及验证引擎集成套件。新的 `npx vitest run` **未启用** `TEST_DATABASE_URL` 的报告则为 **通过的文件数 50，跳过 5（共 55）** 和 **通过的测试数 853，跳过 12（共 865）**；其中被跳过的 5 个文件即为数据库/验证引擎集成套件。覆盖范围包括业务逻辑、边界情况、信任评分、文件生成、平台客户端、扫描、健康检查、遗忘工作检测、会话密钥失效关闭行为、加密的 Git 凭据存储、Git 命令注入防御、工作空间隔离、计费、PDF 报告、USB+信任层、模拟探测器、i18n 词典以及迁移顾问引擎、API、UI 和验收场景。浏览器端到端（E2E）覆盖率记录于发布准备报告中。

---

## 项目结构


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

## 技术栈

| 层级 | 技术 |
|-------|------------|
| 前端 | Next.js 16, React 19, Tailwind CSS 4 |
| 后端 | Next.js API 路由 |
| 数据库 | PostgreSQL 16, Drizzle ORM |
| Git | 各平台专用 CLI（`gh`, `glab`, `bb`, `az`, `tea`） |
| 语言 | TypeScript 5.9 |
| i18n | 无依赖的 JSON 词典（`src/i18n/locales/*.json`），支持通过 cookie/query 选择区域设置及 RTL（从右向左）支持 |
| 测试 | Vitest |

---## 脚本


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

## 文档

文档：

- [docs/BILLING.md](docs/BILLING.md) — Stripe 订阅基础设施
- [docs/migration-advisor.md](docs/migration-advisor.md) — 迁移顾问架构、评分、API 及已知限制
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — 第三方包许可证和归属说明
- [docs/RELEASE-READINESS.md](docs/RELEASE-READINESS.md) — 发布候选测试、安全性和内部试用证据
- [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) — 发布前安全审计及剩余风险
- [docs/BACKLOG.md](docs/BACKLOG.md) — 1.1.0 之后已记录的待办事项清单
- [docs/LICENSING.md](docs/LICENSING.md) — 许可证与收入模型决策
- [docs/FEATURES-AUDIT.md](docs/FEATURES-AUDIT.md) — 功能审计快照
- [docs/api/README.md](docs/api/README.md) — API 参考
- [docs/guides/](docs/guides/) — 安装、自托管及故障排除指南
- [docs/examples/](docs/examples/) — API/CLI/报告请求示例
- [docs/adr/](docs/adr/)、[docs/rfc/](docs/rfc/)、[docs/spec/](docs/spec/) — 架构决策、RFC 及规范

README 的翻译链接位于顶部。其余所有文档仅限英文。

---

## 贡献

参见 [CONTRIBUTING.md](CONTRIBUTING.md) 获取贡献指南。

## 安全

有关漏洞报告，请查看 [SECURITY.md](SECURITY.md)。

## Open Source 核心版与 FinishOps Pro 的区别

本仓库为 **MIT 协议许可的核心版本**：包含审计引擎、完成定义（Definition of Done）、完成队列、本地发布生成器、Ship Doctor、遗留工作处理、技术债务追踪、仓库健康徽章、PDF 报告、USB+ 信任层、模拟检测器、10 语言界面、CLI 以及本地 **Ollama** 安全审查器。

**FinishOps Pro**（每月 $15，托管服务）添加了不在本仓库中的云端功能：托管和定时扫描、云 AI 审查器（Claude、Codex、Gemini、OpenRouter、兼容 OpenAI 接口）、托管验证、由仪表板管理的私有仓库令牌存储及优先支持。服务器端环境变量 `GITHUB_TOKEN`/`GITLAB_TOKEN` 仍可用于自托管私有克隆。详见 [docs/LICENSING.md](docs/LICENSING.md) 和 [docs/BILLING.md](docs/BILLING.md)。

## 许可证

代码采用 **MIT 协议**——可自由使用、自托管或修改。关于归属条款，请查看 [LICENSE](LICENSE) 和 [NOTICE](NOTICE)；有关第三方许可证（包括 sharp/libvips 的 LGPL 和 caniuse-lite 的 CC-BY-4.0），请参阅 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

**名称和品牌不属于 MIT 许可的授予范围**。分叉版本必须使用不同名称发布，可注明“基于 FinishOps"并附上链接，但不得暗示得到官方认可。详见 [TRADEMARK.md](TRADEMARK.md)。商业模式与公共/私有仓库的分割：[docs/LICENSING.md](docs/LICENSING.md)。

---

<div align="center">

**由 FinishOps 精心打造**

*"理念可选项，发布必选项。"*

</div>