<div align="center">

# FinishOps — 何でも完了します。すべてを出荷します。

**すべてのプロジェクトが 90% に達します。 FinishOps はそれを 100% にします。**

*自律リリースエンジニア*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://www.postgresql.org)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-CCFF00)](https://orm.drizzle.team)
[![ライセンス](https://img.shields.io/badge/License-MIT-green.svg)](#license)

[機能](#features) · [スクリーンショット](#screenshots) · [クイックスタート](#quick-start) · [API](#api) · [CLI](#cli) · [MCP](#mcp-tools) · [プラットフォームサポート](#platform-support)

**言語:** 英語 · [トルコ語](README.tr.md) · [ドイツ語](README.de.md) · [フランス語](README.fr.md) · [スペイン語](README.es.md) · [ポルトガル語](README.pt.md) · [ロシア語](README.ru.md) · [中国語](README.zh.md) · [日本語](README.ja.md) · [アラビア語](README.ar.md)

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

---

</div>

## FinishOps とは何ですか?

コーディングが完了しました。 143 件のコミット後 - リリースなし、変更ログなし、README が古い。

FinishOps は、ビルダーが停止したときに引き継ぐ **リリース オペレーション コンソール** です。リポジトリをスキャンし、不足している部分を特定し、プロジェクトを体系的に完了させて運用準備を整えます。

> *「現在のマイルストーンが完了の定義に達するまで、新機能はありません。」*

ビルダーモードはオフです。私たちは機能を追加しているのではなく、あなたが始めたことを完成させているのです。

---

## 特徴

|特集 |何をするのか |ステータス |
|----------|---------------|----------|
| **タイムラインを終了™** |リポジトリからリリースまでの視覚的な旅。 7 つのステージがあり、完了すると各ステージが緑色に変わります。 | ✅ ライブ |
| **Repo Health Badge™** | README の動的な SVG バッジ (準備状況、DoD、タスク、出荷済み)。パブリック エンドポイント — 任意のリポジトリに直接埋め込みます。 | ✅ ライブ |
| **Ship Doctor™** |ヘルスチェックをリリースします。前回のリリース以降のコミット、欠落しているファイル、0 ～ 100 のスコア。 | ✅ ライブ |
| **忘れられた仕事™** |忘れたドキュメント、テストギャップ、リリースチェックリスト項目をスキャンします。 | ✅ ライブ |
| **監査エンジン** |リポジトリ全体をスキャンします。 6 つのカテゴリーにわたるスコア。スプリントごとの負債を追跡します。 | ✅ ライブ |
| **キューを終了** |優先順位に基づいたタスクのリスト。不足しているファイルを自動生成します。ワンクリックで完了。 | ✅ ライブ |
| **完了の定義** |ハード ゲート: 機能、テスト、ドキュメント、ベンチマーク、セキュリティ、セキュリティ レビュー、リリース ノート、未接続コード、スキル/MCP トラスト (USB+)、検証の 10 個のチェックすべてに合格するまでリリースされません。 | ✅ ライブ |
| **リリース ジェネレーター** | SemVer バンピング、リリース ノート、変更ログ、マルチプラットフォーム公開。 | ✅ ライブ |
| **技術的負債モニター** |視覚的な傾向グラフを使用したスプリントベースの債務追跡。 | ✅ ライブ |
| **信頼を解放** |顧客視点のスコアリング。信号ベースの信頼計算。 | ✅ ライブ |
| **移行アドバイザー** |オプションの読み取り専用テクノロジー移行インテリジェンス: 自由形式の現在/ターゲット テクノロジー、証拠に基づくスコア、カバレッジと信頼度、`STAY`/最適化/部分/増分/完全/`INSUFFICIENT_EVIDENCE` 推奨事項、ブループリント、マークダウン/JSON エクスポート。決してリリースブロッカーではありません。 | ✅ ライブ |
| **セキュリティレビュー** |マルチモデル AI セキュリティ レビュー (ローカル Ollama またはクラウド レビュー担当者) と決定論的な USB+ トラスト レイヤー。調査結果に対するリスクの解決または受け入れをサポートします。 | ✅ ライブ |
| **USB+ トラストレイヤー** |スキル/MCP コントラクト検証者: 未宣言の機能 (P101) を検出し、MCP 構成権限を分析します。すべてのセキュリティレビューで決定的に実行されます。国防総省 `skill-trust` チェックも行います。 | ✅ ライブ |
| **モック検出器** |空のボタン、無効なフォーム、静的データ画面、飲み込まれたエラー、孤立した API エンドポイントを検索します。ベースラインと SARIF 出力を DoD `unwired-code` チェック (`mock-high` / `mock-medium`) にフィードします。 | ✅ ライブ |
| **PDF レポート** |印刷/PDF モードを備えた自己完結型 HTML レポート (`/api/report`、`?format=pdf`、`?download=1`)。ブラウザは PDF を生成します。サーバーには Chromium がバンドルされていません。 | ✅ ライブ |
| **プロジェクト ソース** | FinishOps を任意のリポジトリに指定します。パブリック Git URL を貼り付け (`.workspaces/` に自動クローン化されます)、**自分のコンピューターからフォルダーをアップロード**、**サーバー ローカル ディレクトリ** を参照して選択します (管理者のみ。`FINISHOPS_LOCAL_ROOTS` が必要)、またはサーバー側 `GITHUB_TOKEN`/`GITLAB_TOKEN` を使用して **プライベート** リポジトリをクローンします。ダッシュボードから GitHub/GitLab トークンを保存する (**プライベート リポジトリ アクセス**) は **Pro** 機能です。 | ✅ ライブ |
| **10 言語の UI** |トルコ語 (デフォルト)、英語、ドイツ語、フランス語、スペイン語、ポルトガル語、ロシア語、中国語、日本語、アラビア語 (RTL)。選択は `fo_lang` Cookie に保存されます。 `?lang=` は初回訪問時に動作します。キーが見つからない場合は、英語、次にトルコ語に戻ります。 | ✅ ライブ |
| **アカウント** |サインインしている管理者のアプリ内パスワード変更 - CLI は必要ありません。 | ✅ ライブ |
| **プランと請求** | Stripe Pro サブスクリプション (チェックアウト、請求ポータル、ステータス、Webhook)。サイトは、Stripe キーなしの無料プランで動作し続けます。 | ✅ ライブ |

---

## 移行アドバイザー

**すでに機能しているものを書き換えないでください。本当に重要なものを移行します。**

Migration Advisor はオプションの読み取り専用モジュールで、書き換えが常に良いと考えるのではなく、テクノロジーの移行が必要か、経済的か、安全か、技術的に実現可能かどうかを判断するのに役立ちます。

- **自由形式分析:** 現在およびターゲットのテクノロジを選択します (またはターゲットを空白のままにします)。言語、デスクトップ/モバイル、フレームワーク、データベース、ランタイム、API、アーキテクチャ、および展開をサポートします。
- **証拠に基づく意思決定エンジン:** 14 の加重基準にわたって `STAY`、`STAY_AND_OPTIMIZE`、`PARTIAL_MIGRATION`、`INCREMENTAL_MIGRATION`、および `FULL_MIGRATION` を比較します。カバレッジが低すぎる場合は、`INSUFFICIENT_EVIDENCE` を返します。スコアにより、`discoveryCoverage`、`decisionEvidenceCoverage`、`confidence`、ブロッカー、および影響を受けるコンポーネントが明らかになります。
- **ブループリントとベンチマーク計画:** は、移行が提案された場合の段階的な計画、ロールバック戦略、パリティ チェックリストおよびベンチマーク/PoC 計画、または移行が提案された場合の最適化計画を提供します。ベンチマークの実行には明示的な承認が必要で、既存のセーフ ランナーを使用します。これにより、(接続されたリポジトリやターゲット テクノロジではなく) FinishOps ホスト自体が測定されます。測定値と推定値は分離されたままになります。
- **出力:** 9 つのダッシュボード画面、Markdown および JSON エクスポート (`/api/migration/export?format=...`)、ソースに裏付けされた互換性テーブル、検証マーカー、およびシークレットの編集。
- **セキュリティ境界:** デフォルトでは読み取り専用。リポジトリ ファイルの編集、依存関係のインストール、リポジトリ命令の実行、またはソース コードの外部への送信は決して行いません。この推奨事項はオプションであり、**リリースを阻害するものではありません**。

アーキテクチャ、スコアリングの重み、API、既知の制限については、[docs/migration-advisor.md](docs/migration-advisor.md) を参照してください。

---

## スクリーンショット

### デモ (GIF)

![FinishOps デモ: インターフェイス言語を切り替えてレポートを開く](docs/screenshots/demo.gif)

*実行中のアプリの実際のブラウザー スクリーンショットから組み立てられています:英語→トルコ語→アラビア語 (RTL)、および `/api/report` でのレポート プレビュー。*

### ダッシュボードの概要

![リリース準備、完了エンジン、プロジェクト監査を含むダッシュボードの概要](docs/screenshots/dashboard-overview.png)

*リリース準備状況、Completion Engine のカテゴリ スコア、およびライブ プロジェクト監査ログ。*

### プロジェクト ソースとリポジトリの健全性バッジ

![プロジェクト ソースとリポジトリの健全性バッジ パネル](docs/screenshots/project-source.png)

*Git URL、サーバー ディレクトリ、またはアップロードされたフォルダーを接続します。プロ ダッシュボードのトークン ストレージ。バッジのマークダウンをコピーします。*

### 完了の定義

![終了キューと 10 項目の完了定義チェックリスト](docs/screenshots/definition-of-done.png)

*左側は終了キュー、右側は 10 項目の完了ゲートの定義です。*

### セキュリティのレビュー

![セキュリティレビュー、技術的負債モニター、および AI ルールパネル](docs/screenshots/security-review.png)

*レビュー担当者の選択によるセキュリティ レビューに加え、技術的負債モニターと AI ルールとペルソナ。*

### 言語スイッチャー (英語/トルコ語/アラビア語)

![英語、トルコ語、アラビア語の RTL インターフェイスの比較](docs/screenshots/language-switcher.png)

*同じコンソールを英語、トルコ語、アラビア語で使用できます。アラビア語ではページが `dir="rtl"` に切り替わります。まだ翻訳されていないキーは英語に戻ります。*

### PDF レポートのプレビュー

![レポートのプレビューは /api/report にあります](docs/screenshots/pdf-report.png)

*`/api/report` によって生成されたレポート: 全体スコア、カテゴリ スコア、10 項目の DoD テーブル、および完全な監査の内訳。ブラウザの印刷ダイアログまたは `?format=pdf` を使用して PDF として保存します。*

### 移行アドバイザー

![移行アドバイザーのテクノロジー検出画面](docs/screenshots/migration-discovery.png)

![移行アドバイザーの移行比較画面](docs/screenshots/migration-comparison.png)

![移行アドバイザーの最終推奨画面](docs/screenshots/migration-recommendation.png)

*実行中のアプリからのテクノロジーの発見、移行の比較、および最終的な推奨事項。残りの画面は `docs/screenshots/migration-*.png` にあります。詳細については、[docs/migration-advisor.md](docs/migration-advisor.md) を参照してください。*

---

## クイックスタート

### 前提条件

- Node.js 22+
- PostgreSQL 16+
- Git
- プラットフォーム CLI (オプション): `gh`、`glab`、`bb`、`az`、または `tea`

### インストール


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


実際のセッション シークレットを生成します (サーバーは、弱い値またはプレースホルダー値を使用して本番環境での起動を拒否します)。


```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```


[http://localhost:3000](http://localhost:3000) を開きます

> **認証:** FinishOps にはログインが必要です。最初の実行前に管理者アカウントを作成します。
> 
```bash
> npm run create-user <username> <password>
> ```

>
> **バックグラウンド ワーカー:** コンソールからの `POST /api/audit`、セキュリティ レビューおよびベンチマーク ジョブは PostgreSQL のキューに入れられ、別のワーカー プロセスによって処理されます。同じ `.env` を使用して 2 番目の端末で `npm run worker` を実行します。これがないと、これらのジョブは `pending` のままになります。 (`POST /api/audit?sync=true` はローカル同期レガシー パスにすぎません。)
>

### CLI のインストール


```bash
cd cli
npm link

finish audit      # Scan repository
finish doctor     # Health check
finish ship       # Pre-ship validation
finish release    # Create release
finish status     # Project status
```


### 環境変数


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


### USB+ トラストレイヤーとモック検出器

2 つの独立したチェックが FinishOps 監査と Done ゲートの定義に関連付けられています。

- **USB+ トラスト レイヤー (`src/lib/security/usbplus.ts`)** — [PeepSick/usbplus](https://github.com/PeepSick/usbplus)
  `usb secscan` エンジン (MIT) の決定的 TypeScript ポート。スキャンします
  `.claude/skills/*/SKILL.md`、`skills/**`、`.cursor/rules/*.mdc`、および MCP 構成
  (`.mcp.json`、`.cursor/mcp.json`、...) リポジトリ内。宣言された目的を比較します
  実際の動作: たとえば、「天気を取得する」と主張するスキルですが、次のようになります。
  `.ssh/id_rsa` は **P101 (未申告の機能)** の結果を生成します。調査結果が書かれています
  `reportedBy: ["usb-plus"]` を使用して `security_findings` に変換され、**毎回自動的に実行されます。
  セキュリティレビュー** (AI レビュー担当者がいない場合でも)。監査項目 **`skill-trust`** が 100 の場合
  リポジトリにはスキル/MCP 定義がありません (範囲外、メモに記載されています)。
  違反、および**`skill-trust`**国防総省項目を通じてリリースをブロックします。それは決定論的です
  しかも無料（プロではありません）。
- **モック検出器 (`src/lib/mock-detector.ts` + `tools/mock-detector.mjs`)** — 検出
  「書かれているが配線されていない」コード (空のボタン、無効なフォーム、静的データ画面、飲み込まれたコード)
  エラー、偽の動作、孤立した API エンドポイントなど)。子プロセスとして実行されます
  `--json --all` は、**`mock-high`** (高重大度) と 2 つの監査項目にマップされます。
  **`mock-medium`** (中/低)。 `unwired-detector` の既知の 2 つの盲点を解消します。
  (テストのみのエクスポート、クライアント → 欠落ルート) ながら、より広範囲のカバレッジを提供します。の
  `unwired-code` DoD アイテムには、`mock-high` >= 100 も必要になりました。エンジンが故障した場合、
  項目は **0 (証拠なし)** であり、黙って渡されません。
  エンジン独自の CLI は `--baseline=FILE` / `--write-baseline` をサポートします (既知のものを受け入れます)
  調査結果。新しい高い検出結果のみが失敗します `--strict`)、`--sarif=FILE` (GitHub 用 SARIF 2.1.0)
  コード スキャン)、`--summary` (JSON では `byKind`)。すべての結果には安定した `id` が含まれています
  (フィンガープリント) 行番号とは独立しています。

---

### 検証国防総省チェック

`VERIFICATION_ENGINE_URL` + `VERIFICATION_ENGINE_TOKEN` 構成の場合、
`POST /api/audit` (実際の「スキャン」ジョブ パス — `src/lib/jobs/handlers-scan.ts`)
実際の `POST /v1/verify` リクエストを別の独立したサーバーに送信します。
検証エンジン サービス (独自のリポジトリ) (`src/lib/verification-client.ts`;
プロジェクト間のインポートはありません (HTTP のみ)。応答 (a
`VerificationResult` + `Evidence[]` は契約に一致し、
`src/lib/contract.ts` のローカル スキーマ) は `verification_runs` に永続化されます。
テーブル (`src/lib/verification-store.ts`) — 既存の、決して読まれないテーブル
`securityVerifications` テーブルは意図的に再利用されませんでした (次のコメントを参照)
`src/db/schema.ts`: 異なるフィールド/形状、有線ではありません)。

`verification` チェックが完了の定義に追加されました (`computeDod`、
`src/lib/ops.ts`) には 3 つの状態があります。

- **未構成** (環境なし): チェックは `done: true` であり、注記が付いています
  「構成されていません」 - **リリースをブロックしません** (意図的な決定であるため、
  既存のセルフホストの使用は引き続き機能します)。
- **構成済み、最終実行 `passed`:** `done: true`。
- **設定されているが実行されていない / 前回の実行が `passed` ではない / VE が到達不能である、または
  タイムアウト:** `done: false` 明示的なエラーメモ付き — サイレントではありません
  パスするとリリースはロックされたままになります。

エンドツーエンドの証拠: `tests/verification-engine-integration.test.ts` — 開始
実際の検証エンジン サーバー (`node src/server.ts`) を別個に
プロセス (`child_process.spawn`、実際の TCP ポート) を実行し、実際のジョブ パスを実行します
(`POST /api/audit` → 「スキャン」ジョブ → `handlers-scan.ts`) 実際のテストとの比較
Postgres (`TEST_DATABASE_URL`、名前は `_test` で終わる必要があります)。模擬VEはありません。
`TEST_DATABASE_URL` がない場合、スイートは `[SKIP]` で明示的にスキップされます。
(`release-db-integration.test.ts`と同じパターン)。

---

## アーキテクチャ

FinishOps は、Drizzle ORM を介して PostgreSQL によってサポートされる Next.js 16 App Router アプリケーションです。

- **サーバー ルート** (`src/app/api/**`) は、リポジトリ スキャン、プロジェクト バインド、ジョブ、レポート、セキュリティ レビュー、請求、GitHub/GitLab 操作を処理します。スキャンはスナップショットとして保存され、`/api/state` を通じてダッシュボードに提供されます。
- **スキャナ** (`src/lib/scanner.ts`、`scanner-i18n.ts`) は、ドキュメント、テスト、セキュリティ、リリース、アーキテクチャ、および未接続のコード項目を評価します。ドキュメントのチェックは多言語 (10 ロケール) で行われ、ドキュメントのキーワード要件は英語とトルコ語の両方の用語に一致します。
- **完了の定義** (`computeDod`、`src/lib/ops.ts`) は 10 個のチェックで `/api/release` をゲートします。オプションの検証エンジンと USB+ トラスト レイヤ チェックは、セルフホストの使用を損なうことなく組み込まれています。
- **ワーカーとジョブ** (`src/worker.ts`、`src/lib/jobs/**`) は、長時間実行されるスキャン、セキュリティ レビュー、ベンチマークを処理します。ユーザーごとのワークスペース分離により、ターゲット、クローン、資格情報が分離されます。
- **フロントエンド** (`src/components/**`) は、コンソール、キュー、DoD チェックリスト、セキュリティ パネル、レポート、および言語スイッチャーをレンダリングします。レポート レンダラ (`src/lib/report.ts`) は、自己完結型の HTML ドキュメントを生成します。 PDF は、サーバー側の Chromium ではなく、ブラウザーの印刷ダイアログによって作成されます。
- **i18n** (`src/i18n/`) は依存関係がありません。`src/i18n/locales/` の JSON 辞書、`<html lang dir>` 用のサーバー側 `cookies()` リーダー、およびページをリロードせずにドキュメントの言語/方向と `fo_lang` Cookie を更新するクライアント プロバイダーです。
- **MCP はまだ実装されていません** - `@modelcontextprotocol` の依存関係や `src`/`cli` には MCP サーバーの登録はありません。以下の [MCP ツール](#mcp-tools) を参照してください。

---

## ダッシュボード

|パネル |説明 |
|------|---------------|
| **リリース準備™** |全体の完了率を示す円形のダイヤル。目標: 100%。 |
| **完了エンジン** | 6 つのカテゴリにわたる棒グラフ: アーキテクチャ (15%)、テスト (20%)、ドキュメント (15%)、セキュリティ (15%)、リリース (15%)、未接続コード (20%)。 |
| **プロジェクト監査人** |スキャン結果をリアルタイムで表示するターミナル スタイルのログ。 |
| **Next Action Board™** |次に完了する最も影響力のあるタスク。 |
| **フィニッシュキュー™** |優先度バッジ (重要→低) を備えた完全なタスク リスト、ワンクリックで完了、不足ファイルが自動生成されます。 |
| **Done™ の定義** |リリースをゲートする 10 項目のチェックリスト: 機能、テスト、ドキュメント、ベンチマーク、セキュリティ、セキュリティ レビュー、リリース ノート、非有線コード、スキル/MCP トラスト (USB+)、検証。 |
| **リリース ジェネレーター** |ロック/ロック解除/出荷ステータス、SemVer バンプ、リリース ノート、変更ログ、バージョン バンプ。 |
| **Git プラットフォーム** |ブランチのステータス、コミット、プッシュ、問題、リリース — サポートされているすべてのプラットフォーム。 |
| **プロジェクト ソース** | URL、サーバー パス、またはアップロードされたフォルダーによってリポジトリに接続します。ダッシュボードのプライベート リポジトリ トークン ストレージは Pro です (環境トークンはセルフホスト フォールバックです)。スキャンの対象を変更します。 |
| **Repo Health Badge™** |ライブ SVG バッジとコピー可能なマークダウン。 |
| **セキュリティ レビュー™** |マルチモデル AI レビュー (Ollama ローカル、構成されている場合はクラウド レビュー担当者)、USB+ Trust Layer の調査結果、リスクの解決または受け入れ。 |
| **技術的負債モニター™** |スプリントベースの負債の傾向と未処理の負債の目標。 |
| **Ship Doctor™ / Forgotten Work™** |ヘルスチェックと作業忘れ検出をリリースします。 |
| **PDF レポート** | `/api/report` 経由で自己完結型レポートを開く/ダウンロードします。 |
| **移行アドバイザー** |オプションの読み取り専用テクノロジー移行分析: 9 つの画面 (テクノロジー検出 → 移行ブループリント)、証拠インスペクター、マークダウン/JSON エクスポート、ベンチマーク/PoC 計画。 |
| **AI ルールとペルソナ** |エージェント権限マトリックス、顧客ルール、ビルダーリクエストシミュレータ。 |
| **言語スイッチャー** | 10 ロケールのヘッダー ドロップダウン。 UI をライブで更新し、`fo_lang` を設定します。 |
| **アカウント** |管理者パスワードを変更します。 |
| **プランと請求** |現在のプラン、Pro へのアップグレード、Stripe ポータル、サブスクリプションのステータス。 |

---

## API

|方法 |エンドポイント |説明 |
|----------|----------|---------------|
| `GET` | `/api/state` |プロジェクト全体のスナップショット |
| `GET` | `/api/health` |健康診断 |
| `POST` | `/api/audit` |スキャンリポジトリ |
| `POST` | `/api/finish` |次のタスクまたは選択したタスクを完了する |
| `GET` | `/api/readiness` |準備スコアと国防総省 |
| `GET` | `/api/technical-debt` |負債動向データ |
| `GET` | `/api/release` |リリースステータス |
| `POST` | `/api/release` |リリースの作成 (国防総省が必要) |
| `GET` | `/api/report` |自己完結型 HTML レポート (`?format=pdf`、`?download=1`; セッションが必要) |
| `POST` | `/api/deny` |レコードスコープの拒否 |
| `POST` | `/api/reset` |ワークスペースをリセット |
| `GET` | `/api/github` | Git ステータス + プラットフォーム検出 |
| `POST` | `/api/github` | Git/プラットフォームの操作 |
| `POST` | `/api/ship-doctor` |リリースヘルスチェック |
| `POST` | `/api/forgotten` |忘れ物スキャン |
| `POST` | `/api/auth/login` |認証、セッション Cookie の設定 |
| `POST` | `/api/auth/register` |無料アカウントを作成する |
| `POST` | `/api/auth/logout` |セッションをクリア |
| `POST` | `/api/auth/change-password` |パスワードを変更します (セッションが必要です) |
| `GET` | `/api/project` |現在のスキャンターゲットのルート |
| `POST` | `/api/project` |スキャン ターゲットの設定 — Git URL (クローン) またはローカル パス |
| `GET` | `/api/project/ls` |サーバー パスのサブディレクトリを一覧表示します (セッションが必要です)。
| `POST` | `/api/project/upload` |ブラウザからプロジェクトフォルダーをアップロード |
| `POST` | `/api/project/token` | GitHub/GitLab トークンをプライベート リポジトリに保存 (Pro 書き込み、`GET` ステータスは無料のまま) |
| `GET` | `/api/badge` | Repo Health Badge SVG (パブリック、認証なし)。タイプ: `readiness`、`dod`、`tasks`、`shipped` |
| `GET` / `POST` | `/api/jobs`、`/api/jobs/poll`、`/api/jobs/[id]` |バックグラウンド ジョブ キューとステータス |
| `GET` | `/api/migration/discovery` | Migration Advisor リポジトリ インテリジェンス (読み取り専用、セッションが必要) |
| `POST` / `GET` | `/api/migration/analyze` |移行アドバイザーの意思決定分析を実行する (JSON 本文またはクエリ パラメーター) |
| `POST` / `GET` | `/api/migration/export` |移行アドバイザー分析を JSON またはマークダウンとしてエクスポートする (`?format=json\|markdown`) |
| `POST` | `/api/migration/benchmark` |本体に `approve: true` がある場合にのみ、既存の安全なベンチマーク ジョブをキューに入れます。
| `GET` | `/api/security` |セキュリティレビューの状態と結果 |
| `POST` | `/api/security/review` |セキュリティレビューを実行する |
| `POST` | `/api/security/verify` |設定されたレビュー担当者と結果をクロスチェックする |
| `POST` | `/api/security/resolve`、`/api/security/accept-risk` |結果に対するリスクを解決または受け入れる |
| `POST` | `/api/billing/checkout`、`/api/billing/portal` | Stripe Checkout または Billing Portal を開始します (セッションが必要です) |
| `GET` | `/api/billing/status` |請求ステータス (セッションが必要) |
| `POST` | `/api/billing/webhook` | Stripe Webhook (パブリック、署名検証済み) |

### POST /api/github

すべての Git プラットフォーム用の統合 API。


```json
{
  "action": "commit-and-push",
  "message": "fix: resolve timeout issue",
  "platform": "github"
}
```


**アクション:** `status`、`commit`、`push`、`commit-and-push`、`create-issue`、`list-issues`、`create-release`、`list-releases`、`add-tag`、`detect-platform`、`list-platforms`

**プラットフォーム:** `github`、`gitlab`、`bitbucket`、`azure`、`gitea`、`forgejo`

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

## MCP ツール

> **正直な注意 (FO-1):** 以下の表は実際の MCP を説明したものではありません**
> (モデル コンテキスト プロトコル) サーバーはまだありません — `@modelcontextprotocol` はありません
> 依存関係があり、`src`/`cli` に MCP サーバーが登録されていません (また
> `package.json`）。これらのツールは**計画中**です。現在の同等の機能
> は、REST API および CLI を通じて利用できます ([API](#api) および [CLI](#cli) を参照してください)
> `finish audit`、`finish release`、`/api/github`、`/api/ship-doctor` など）。
> MCP サーバーが追加されるまで、このテーブルは ** として呼び出すことはできません**。
> 「AI エージェント統合」インターフェイス。

FinishOps は、AI エージェント統合用のツールを MCP (Model Context Protocol) 経由で公開する予定です。まだ実装されていません。上記の注を参照してください。

|ツール（予定） |説明 |
|------|---------------|
| `audit_repository()` |リポジトリをスキャンし、不足しているアイテムをリストする |
| `finish_project()` |キューに入れられたすべてのタスクを完了する |
| `check_definition_of_done()` |マイルストーン国防総省のステータスを報告する |
| `technical_debt()` |スプリントベースの負債測定 |
| `generate_release()` |リリースノートと変更ログを生成 |
| `prepare_v1()` | v1.0.0 リリース候補を準備する |
| `git_status()` |ブランチ、ダーティ状態、ステージング/変更されたファイル |
| `git_commit_push()` |すべての変更をコミットしてプッシュする |
| `platform_create_issue()` |検出されたプラットフォームで問題を作成する |
| `platform_create_release()` |検出されたプラットフォームでリリースを作成 |

---

## プラットフォームのサポート

|プラットフォーム | CLI |ステータス |問題点 |リリース |
|----------|-----|----------|----------|----------|
|ギットハブ | `gh` | ✅ フル | ✅ | ✅ |
|ギットラボ | `glab` | ✅ フル | ✅ | ✅ |
|ビットバケット | `bb` | ⚠️ 部分的 | ✅ | ❌ |
| Azure DevOps | `az` | ⚠️ 部分的 | ✅ | ❌ |
|ギテア | `tea` | ✅ フル | ✅ | ✅ |
|フォルゲホ | `tea` | ✅ フル | ✅ | ✅ |

プラットフォームはリモート URL から自動検出されます。手動選択が可能です。

---

## テスト


```bash
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```


`TEST_DATABASE_URL` セットを備えた新しい `npx vitest run` は、**55 合格ファイル (55)** および **862 合格テスト (862)、0 スキップ** を報告します。これには、実際のデータベースと検証エンジン統合スイートが含まれます。新しい `npx vitest run` **`TEST_DATABASE_URL` なし**では、**50 が合格したファイル、5 がスキップ (55)**、**853 のテストが合格、12 がスキップ (865)** と報告されます。スキップされた 5 つのファイルは、データベースと検証エンジンの統合スイートです。対象範囲には、ビジネス ロジック、エッジ ケース、信頼スコアリング、ファイル生成、プラットフォーム クライアント、スキャン、ヘルス チェック、作業忘れの検出、セッション シークレットのフェールクローズ動作、暗号化された git 資格情報ストレージ、git コマンド インジェクション耐性、ワークスペースの分離、請求、PDF レポート、USB+ トラスト レイヤー、モック検出器、i18n 辞書、移行アドバイザー エンジン、API、UI、および受け入れシナリオが含まれます。ブラウザ E2E の対象範囲は、リリース準備レポートに記録されます。

---

## プロジェクトの構造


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

## 技術スタック

|レイヤー |テクノロジー |
|------|-----------|
|フロントエンド | Next.js 16、React 19、Tailwind CSS 4 |
|バックエンド | Next.js API ルート |
|データベース | PostgreSQL 16、Drizzle ORM |
|ギット |プラットフォーム固有の CLI (`gh`、`glab`、`bb`、`az`、`tea`) |
|言語 | TypeScript 5.9 |
| i18n | Cookie/クエリ ロケール選択と RTL サポートを備えた依存関係のない JSON 辞書 (`src/i18n/locales/*.json`) |
|テスト |ヴィテスト |

---

## スクリプト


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

## ドキュメント

ドキュメント:

- [docs/BILLING.md](docs/BILLING.md) — Stripe サブスクリプション インフラストラクチャ
- [docs/migration-advisor.md](docs/migration-advisor.md) — 移行アドバイザーのアーキテクチャ、スコアリング、API、および既知の制限事項
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — サードパーティのパッケージのライセンスと帰属
- [docs/RELEASE-READINESS.md](docs/RELEASE-READINESS.md) — リリース候補テスト、セキュリティおよびドッグフードの証拠
- [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) — リリース前のセキュリティ監査と残りのリスク
- [docs/BACKLOG.md](docs/BACKLOG.md) — 1.1.0 以降のバックログを文書化
- [docs/LICENSING.md](docs/LICENSING.md) — ライセンスと収益モデルの決定
- [docs/FEATURES-AUDIT.md](docs/FEATURES-AUDIT.md) — 機能監査スナップショット
- [docs/api/README.md](docs/api/README.md) — API リファレンス
- [docs/guides/](docs/guides/) — インストール、セルフホスティング、トラブルシューティング
- [docs/examples/](docs/examples/) — API/CLI/レポートリクエストの例
- [docs/adr/](docs/adr/)、[docs/rfc/](docs/rfc/)、[docs/spec/](docs/spec/) — アーキテクチャの決定、RFC および仕様

README の翻訳は上部にリンクされています。その他のドキュメントはすべて英語のみです。

---

## 貢献する

ガイドラインについては、[CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

## セキュリティ

脆弱性レポートについては、[SECURITY.md](SECURITY.md) を参照してください。

## オープンソースコアと FinishOps Pro の比較

このリポジトリは **MIT ライセンスのコア**です。監査エンジン、完了の定義、終了キュー、ローカル リリース ジェネレーター、Ship Doctor、忘れられた作業、技術的負債の追跡、リポジトリの健全性バッジ、PDF レポート、USB+ トラスト レイヤー、モック検出器、10 言語の UI、CLI、およびローカルの **Ollama** セキュリティ レビュアーです。

**FinishOps Pro** (月額 15 ドル、ホスト型) は、このリポジトリにはないクラウド側を追加します。ホスト型およびスケジュールされたスキャン、クラウド AI レビュー担当者 (Claude、Codex、Gemini、OpenRouter、OpenAI 互換)、マネージド検証、ダッシュボード管理のプライベート リポジトリ トークン ストレージ、および優先サポートです。サーバー側の `GITHUB_TOKEN`/`GITLAB_TOKEN` 環境変数は、引き続きセルフホストのプライベート クローン作成に使用できます。 [docs/LICENSING.md](docs/LICENSING.md) および [docs/BILLING.md](docs/BILLING.md) を参照してください。

## ライセンス

コードは **MIT** です。これを使用し、自己ホストし、変更します。帰属条件については [LICENSE](LICENSE) および [NOTICE](NOTICE) を、サードパーティ ライセンス (sharp/libvips LGPL および caniuse-lite CC-BY-4.0 を含む) については [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照してください。

**名前とブランドは MIT 助成金の一部ではありません**。フォークは別の名前で出荷する必要があり、リンクとともに「FinishOps に基づく」と表示することもできますが、承認を暗示してはなりません。 [TRADEMARK.md](TRADEMARK.md)を参照してください。

ビジネス モデルとパブリック/プライベート リポジトリの分割: [docs/LICENSING.md](docs/LICENSING.md)。

---

<div align="center">

**FinishOps によって慎重に構築されました**

*「アイデアはオプションです。リリースは必須です。」*

</div>
