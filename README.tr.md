<div align="center">

# FinishOps — Her şeyi bitirin. Herşeyi Gönderin.

**Her proje %90'a ulaşır. FinishOps bunu %100'e çıkarır.**

*Otonom Yayın Mühendisi*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://www.postgresql.org)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-CCFF00)](https://orm.drizzle.team)
[![Lisans](https://img.shields.io/badge/License-MIT-green.svg)](#license)

[Özellikler](#features) · [Ekran görüntüleri](#screenshots) · [Hızlı Başlangıç](#quick-start) · [API](#api) · [CLI](#cli) · [MCP](#mcp-tools) · [Platform Desteği](#platform-support)

**Diller:** İngilizce · [Türkçe](README.tr.md) · [Almanca](README.de.md) · [Fransızca](README.fr.md) · [İspanyolca](README.es.md) · [Portekizce](README.pt.md) · [Rusça](README.ru.md) · [Çince](README.zh.md) · [Japonca](README.ja.md) · [Arapça](README.ar.md)

[Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

---

</div>

## FinishOps nedir?

Kodlamayı bitirdiniz. 143 daha sonra işleme alınır - yayın yok, değişiklik günlüğü yok, README güncel değil.

FinishOps, inşaatçı durduğunda görevi devralan bir **serbest bırakma işlemleri konsolu**'dur. Deponuzu tarar, eksik parçaları tespit eder ve projenizi sistematik olarak üretime hazır hale getirir.

> *"Geçerli aşama Bitti Tanımına ulaşana kadar yeni özellik yok."*

Oluşturucu modu kapalı. Özellik eklemiyoruz; başladığınız işi bitiriyoruz.

---

## Özellikler

| Özellik | Ne işe yarar | Durum |
|---------|-------------|--------|
| **Zaman Çizelgesini Bitir™** | Repo'dan sürüme görsel yolculuk. 7 aşama, tamamlandığında her biri yeşile döner. | ✅ Canlı |
| **Repo Sağlık Rozeti™** | README'niz için dinamik SVG rozetleri (hazır olma, DoD, görevler, gönderildi). Genel uç nokta — doğrudan herhangi bir depoya yerleştirin. | ✅ Canlı |
| **Gemi Doktoru™** | Durum kontrolünü serbest bırakın. Son sürümden bu yana yapılan işlemler, eksik dosyalar, 0-100 puan. | ✅ Canlı |
| **Unutulmuş Çalışma™** | Unutulan dokümanları tarar, boşlukları test eder, kontrol listesi öğelerini yayınlar. | ✅ Canlı |
| **Denetim Motoru** | Deponun tamamını tarar. 6 kategoride puanlar. Sprint başına borcu takip eder. | ✅ Canlı |
| **Sırayı Bitir** | Öncelik bazlı görev listesi. Eksik dosyaları otomatik olarak oluşturur. Tek tıklamayla tamamlama. | ✅ Canlı |
| **Bitti Tanımı** | Zorunlu geçit: 10 kontrolün tamamı geçilinceye kadar sürüm yok: Özellik, Testler, Dokümanlar, Karşılaştırma, Güvenlik, Güvenlik İncelemesi, Sürüm Notları, Kablosuz Kod, Beceri/MCP Güveni (USB+), Doğrulama. | ✅ Canlı |
| **Yayın Oluşturucu** | SemVer yükseltme, sürüm notları, değişiklik günlüğü, çoklu platform yayınlama. | ✅ Canlı |
| **Teknik Borç Takibi** | Görsel trend grafikleriyle Sprint tabanlı borç takibi. | ✅ Canlı |
| **Güven'i Serbest Bırakın** | Müşteri perspektifi puanlaması. Sinyal tabanlı güven hesaplaması. | ✅ Canlı |
| **Göç Danışmanı** | İsteğe bağlı, salt okunur teknoloji geçişi zekası: serbest biçimli güncel/hedef teknolojiler, kanıta dayalı puanlar, kapsam ve güven, `STAY`/optimize/kısmi/artımlı/tam/`INSUFFICIENT_EVIDENCE` önerileri, planlar ve Markdown/JSON dışa aktarımı. Asla yayın engelleyici değildir. | ✅ Canlı |
| **Güvenlik İncelemesi** | Çok modelli yapay zeka güvenlik incelemesi (yerel Ollama veya bulut incelemecileri) artı deterministik USB+ Güven Katmanı; Bulgulara ilişkin risklerin çözümlenmesini veya kabul edilmesini destekler. | ✅ Canlı |
| **USB+ Güven Katmanı** | Beceri/MCP sözleşme doğrulayıcı: bildirilmemiş yeteneği (P101) algılar ve MCP yapılandırma izinlerini analiz eder. Her güvenlik incelemesinde belirleyici bir şekilde çalışır; ayrıca bir DoD `skill-trust` kontrolü. | ✅ Canlı |
| **sahte dedektör** | Boş düğmeleri, ölü formları, statik veri ekranlarını, yutulmuş hataları ve yetim API uç noktalarını bulur. DoD `unwired-code` kontrolünü (`mock-high` / `mock-medium`) temel ve SARIF çıkışıyla besler. | ✅ Canlı |
| **PDF Raporu** | Yazdırma/PDF moduyla bağımsız HTML raporu (`/api/report`, `?format=pdf`, `?download=1`). Tarayıcı PDF'yi oluşturur; sunucu Chromium'u paketlemiyor. | ✅ Canlı |
| **Proje Kaynağı** | FinishOps'u herhangi bir depoya yönlendirin — herkese açık bir Git URL'si yapıştırın (`.workspaces/`'e otomatik olarak klonlanmıştır), **kendi bilgisayarınızdan bir klasör yükleyin**, bir **sunucu-yerel dizine** göz atın ve seçin (yalnızca yönetici; `FINISHOPS_LOCAL_ROOTS` gerektirir) veya sunucu tarafı `GITHUB_TOKEN`/`GITLAB_TOKEN` ile **özel** bir depoyu kopyalayın; GitHub/GitLab jetonunu kontrol panelinden kaydetmek (**Özel Repo Erişimi**) bir **Pro** özelliğidir. | ✅ Canlı |
| **10 dilli kullanıcı arayüzü** | Türkçe (varsayılan), İngilizce, Almanca, Fransızca, İspanyolca, Portekizce, Rusça, Çince, Japonca ve Arapça (RTL). Seçim `fo_lang` çerezinde saklanır; `?lang=` ilk ziyarette çalışır. Eksik anahtarlar İngilizceye, ardından Türkçeye düşüyor. | ✅ Canlı |
| **Hesap** | Oturum açan yönetici için uygulama içi şifre değişikliği — CLI gerekmez. | ✅ Canlı |
| **Plan ve Faturalandırma** | Stripe Pro aboneliği (Ödeme, Faturalandırma Portalı, durum, web kancası). Site, Şerit anahtarları olmadan Ücretsiz plan üzerinde çalışmaya devam ediyor. | ✅ Canlı |

---

## Göç Danışmanı

** Zaten işe yarayan şeyleri yeniden yazmayın. Gerçekten önemli olanı taşıyın.**

Geçiş Danışmanı, yeniden yazmanın her zaman daha iyi olduğunu varsaymak yerine, teknoloji geçişinin gerekli, ekonomik, güvenli ve teknik olarak uygulanabilir olup olmadığına karar vermeye yardımcı olan isteğe bağlı, salt okunur bir modüldür.

- **Serbest biçimli analiz:** mevcut ve hedef teknolojilerden herhangi birini seçin (veya hedefi boş bırakın); dilleri, masaüstü/mobil, çerçeveleri, veritabanlarını, çalışma zamanlarını, API'leri, mimariyi ve dağıtımı destekler.
- **Kanıta dayalı karar motoru:** `STAY`, `STAY_AND_OPTIMIZE`, `PARTIAL_MIGRATION`, `INCREMENTAL_MIGRATION` ve `FULL_MIGRATION`'i 14 ağırlıklı kritere göre karşılaştırır; Kapsam çok düşük olduğunda `INSUFFICIENT_EVIDENCE` değerini döndürür. Puanlar `discoveryCoverage`, `decisionEvidenceCoverage`, `confidence`, engelleyicileri ve etkilenen bileşenleri gösterir.
- **Taslak ve karşılaştırma planı:** geçiş önerildiğinde aşamalı bir plan, geri alma stratejisi, eşlik kontrol listesi ve karşılaştırma/PoC planı veya kalırken bir optimizasyon planı verir. Karşılaştırmanın yürütülmesi açık onay gerektirir ve FinishOps ana bilgisayarının kendisini ölçen (bağlı repo veya hedef teknolojiyi değil) mevcut güvenli çalıştırıcıyı kullanır; Ölçülen ve tahmin edilen değerler ayrı kalır.
- **Çıktılar:** 9 kontrol paneli ekranı, Markdown ve JSON dışa aktarımı (`/api/migration/export?format=...`), kaynak destekli uyumluluk tablosu, doğrulama işaretleri ve gizli düzeltme.
- **Güvenlik sınırı:** varsayılan olarak salt okunurdur; asla depo dosyalarını düzenlemez, bağımlılıkları yüklemez, depo talimatlarını yürütmez veya kaynak kodunu harici olarak göndermez. Öneri isteğe bağlıdır ve **asla bir yayın engelleyici değildir**.

Mimari, puanlama ağırlıkları, API ve bilinen sınırlamalar için [docs/migration-advisor.md](docs/migration-advisor.md) adresine bakın.

---

## Ekran görüntüleri

### Demo (GIF)

![FinishOps demosu: arayüz dilini değiştirme ve raporu açma](docs/screenshots/demo.gif)

*Çalışan uygulamanın gerçek tarayıcı ekran görüntülerinden derlenmiştir: İngilizce → Türkçe → Arapça (RTL) ve `/api/report`'teki rapor ön izlemesi.*

### Kontrol paneline genel bakış

![Sürüm Hazırlığı, Tamamlama Motoru ve Proje Denetçisi ile kontrol paneline genel bakış](docs/screenshots/dashboard-overview.png)

*Sürüm Hazırlığı, Tamamlama Motorundaki kategori puanları ve canlı Proje Denetçisi günlüğü.*

### Proje Kaynağı ve Repo Durumu Rozeti

![Proje Kaynağı ve Repo Durumu Rozeti panelleri](docs/screenshots/project-source.png)

*Git URL'sini, sunucu dizinini veya yüklenen klasörü bağlayın; Profesyonel kontrol paneli token depolama alanı; Rozet Markdown'ı kopyalayın.*

### Bitti'nin tanımı

![Bitirme Kuyruğu ve 10 Maddelik Tamamlandı Tanımı kontrol listesi](docs/screenshots/definition-of-done.png)

*Solda Bitirme Kuyruğu ve sağda 10 maddelik Bitti Tanımı kapısı.*

### Güvenlik İncelemesi

![Güvenlik İncelemesi, Teknik Borç Monitörü ve Yapay Zeka Kuralları panelleri](docs/screenshots/security-review.png)

*İnceleyen seçiminin yanı sıra Teknik Borç Monitörü ve Yapay Zeka Kuralları ve Kişiler ile Güvenlik İncelemesi.*

### Dil değiştirici (İngilizce / Türkçe / Arapça)

![İngilizce, Türkçe ve Arapça RTL arayüz karşılaştırması](docs/screenshots/language-switcher.png)

*İngilizce, Türkçe ve Arapça aynı konsol. Arapça sayfayı `dir="rtl"` olarak değiştirir; henüz çevrilmemiş anahtarlar İngilizce'ye geri döner.*

### PDF rapor önizlemesi

![Rapor önizlemesini /api/report adresinde bulabilirsiniz](docs/screenshots/pdf-report.png)

*`/api/report` tarafından oluşturulan rapor: genel puan, kategori puanları, 10 maddelik Savunma Bakanlığı tablosu ve tam denetim dökümü. PDF olarak kaydetmek için tarayıcının yazdırma iletişim kutusunu veya `?format=pdf`'i kullanın.*

### Göç Danışmanı

![Geçiş Danışmanı'ndaki Teknoloji Keşfi ekranı](docs/screenshots/migration-discovery.png)

![Geçiş Danışmanı'ndaki Göç Karşılaştırma ekranı](docs/screenshots/migration-comparison.png)

![Geçiş Danışmanı'ndaki Son Öneri ekranı](docs/screenshots/migration-recommendation.png)

*Çalışan uygulamadan Teknoloji Keşfi, Geçiş Karşılaştırması ve Nihai Öneri. Geri kalan ekranlar `docs/screenshots/migration-*.png` formatındadır; Ayrıntılar için [docs/migration-advisor.md](docs/migration-advisor.md).*

---

## Hızlı Başlangıç

### Önkoşullar

- Node.js 22+
-PostgreSQL 16+
- Git
- Platform CLI (isteğe bağlı): `gh`, `glab`, `bb`, `az` veya `tea`

### Yükle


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


Gerçek bir oturum sırrı oluşturun (sunucu, üretime zayıf veya yer tutucu bir değerle başlamayı reddeder):


```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```


[http://localhost:3000](http://localhost:3000)'u açın

> **Kimlik Doğrulama:** FinishOps oturum açmayı gerektirir. İlk çalıştırmadan önce bir yönetici hesabı oluşturun:
> 
```bash
> npm run create-user <username> <password>
> ```

>
> **Arka plan çalışanı:** Konsoldaki `POST /api/audit`, güvenlik incelemeleri ve kıyaslama işleri PostgreSQL'de sıraya alınır ve ayrı bir çalışan süreci tarafından işlenir. `npm run worker`'i aynı `.env` ile ikinci bir terminalde çalıştırın; o olmadan bu işler `pending` olarak kalır. (`POST /api/audit?sync=true` yalnızca yerel eşzamanlı eski bir yoldur.)
>

### CLI Kurulumu


```bash
cd cli
npm link

finish audit      # Scan repository
finish doctor     # Health check
finish ship       # Pre-ship validation
finish release    # Create release
finish status     # Project status
```


### Ortam Değişkenleri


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


### USB+ Güven Katmanı ve sahte dedektör

FinishOps denetimine ve Tamamlandı Tanımı kapısına iki bağımsız kontrol bağlanır:

- **USB+ Güven Katmanı (`src/lib/security/usbplus.ts`)** — [PeepSick/usbplus](https://github.com/PeepSick/usbplus)
  `usb secscan` motorunun (MIT) deterministik TypeScript bağlantı noktası. Tarar
  `.claude/skills/*/SKILL.md`, `skills/**`, `.cursor/rules/*.mdc` ve MCP yapılandırmaları
  (`.mcp.json`, `.cursor/mcp.json`, ...) depoda. Beyan edilen amacı karşılaştırır
  gerçek davranışla: örneğin, "hava durumunu getirdiğini" iddia eden ancak şunu okuyan bir beceri:
  `.ssh/id_rsa` bir **P101 (beyan edilmemiş yetenek)** bulgusu üretir. Bulgular yazılıyor
  `reportedBy: ["usb-plus"]` ile `security_findings`'e aktarın ve **her seferinde otomatik olarak çalıştırın
  güvenlik incelemesi** (bir yapay zeka incelemecisi olmasa bile). Denetim öğesi **`skill-trust`** şu durumlarda 100'dür:
  depoda beceri/MCP tanımı yok (notta belirtilen kapsam dışı), düşüyor
  ihlalleri ortadan kaldırır ve **`skill-trust`** DoD öğesi aracılığıyla serbest bırakmayı engeller. Bu deterministiktir
  ve ücretsiz (Pro değil).
- **sahte dedektör (`src/lib/mock-detector.ts` + `tools/mock-detector.mjs`)** — bulur
  "yazılı ama kablolu olmayan" kod (boş düğmeler, ölü formlar, statik veri ekranları, yutulmuş
  hatalar, sahte davranışlar, yetim API uç noktaları, ...). Bir alt süreç olarak çalışır
  `--json --all` ve iki denetim öğesiyle eşleşir: **`mock-high`** (yüksek önem derecesi) ve
  **`mock-medium`** (orta/düşük). `unwired-detector`'in bilinen iki kör noktasını kapatır
  (yalnızca test amaçlı dışa aktarma, istemci → eksik rota) ve daha geniş kapsam sağlar.
  `unwired-code` DoD öğesi artık `mock-high` >= 100 gerektiriyor. Motor arızalanırsa,
  madde **0 (kanıt yok)** ve sessizce iletilmiyor.
  Motorun kendi CLI'si `--baseline=FILE` / `--write-baseline`'i destekler (bilinenleri kabul edin)
  bulgular; yalnızca YENİ yüksek bulgular başarısız `--strict`), `--sarif=FILE` (GitHub için SARIF 2.1.0)
  Kod Tarama), `--summary` (JSON'da `byKind`). Her bulgunun kararlı bir `id`'i vardır
  (parmak izi) satır numaralarından bağımsızdır.

---

### Doğrulama Savunma Bakanlığı kontrolü

`VERIFICATION_ENGINE_URL` + `VERIFICATION_ENGINE_TOKEN` yapılandırıldığında,
`POST /api/audit` (gerçek "tarama" iş yolu — `src/lib/jobs/handlers-scan.ts`)
ayrı, bağımsız bir bilgisayara gerçek bir `POST /v1/verify` isteği gönderir
Doğrulama Motoru hizmeti (kendi deposu) (`src/lib/verification-client.ts`;
projeler arasında içe aktarma yoktur, yalnızca HTTP). Yanıt (bir
Sözleşmeyle eşleşen `VerificationResult` + `Evidence[]`, aşağıdakilerle doğrulanmıştır:
`src/lib/contract.ts`'teki yerel şema) `verification_runs`'te kalıcıdır
tablo (`src/lib/verification-store.ts`) — mevcut, hiç okunmamış
`securityVerifications` tablosu kasıtlı olarak yeniden kullanılmadı (yoruma bakın)
`src/db/schema.ts`: farklı alanlar/şekil, kablolu değil).

Bitti Tanımına `verification` kontrolü eklendi (`computeDod`,
`src/lib/ops.ts`) üç duruma sahiptir:

- **Yapılandırılmadı** (env yok): kontrol, notla birlikte `done: true`'tir
  "yapılandırılmadı" — **serbest bırakılmasını engellemez** (kasıtlı bir karar olduğundan
  mevcut kendi kendine barındırılan kullanım çalışmaya devam eder).
- **Yapılandırılmış, son çalıştırma `passed`:** `done: true`.
- **Yapılandırılmış ancak hiçbir zaman çalıştırılmamış / son çalıştırma `passed` / VE'ye erişilemiyor veya
  zaman aşımına uğradı:** Açık bir hata notuyla `done: false` — sessizce değil
  geçer ve serbest bırakma kilitli kalır.

Uçtan uca kanıt: `tests/verification-engine-integration.test.ts` — başlar
gerçek doğrulama motoru sunucusunu (`node src/server.ts`) ayrı bir
işlemi (`child_process.spawn`, gerçek TCP bağlantı noktası) ve gerçek iş yolunu çalıştırır
(`POST /api/audit` → "tarama" işi → `handlers-scan.ts`) gerçek bir teste karşı
Postgres (`TEST_DATABASE_URL`, adın `_test` ile bitmesi gerekir). Sahte VE yok.
`TEST_DATABASE_URL` olmadan paket `[SKIP]` ile açıkça atlanır
(`release-db-integration.test.ts` ile aynı model).

---

## Mimarlık

FinishOps, Drizzle ORM aracılığıyla PostgreSQL tarafından desteklenen bir Next.js 16 Uygulama Yönlendirici uygulamasıdır.

- **Sunucu rotaları** (`src/app/api/**`) depo taramalarını, proje bağlamayı, işleri, raporları, güvenlik incelemesini, faturalandırmayı ve GitHub/GitLab işlemlerini yönetir. Taramalar anlık görüntü olarak kalıcı hale getirilir ve `/api/state` aracılığıyla kontrol paneline sunulur.
- **Tarayıcı** (`src/lib/scanner.ts`, `scanner-i18n.ts`) belgeleri, testleri, güvenliği, sürümü, mimariyi ve kablosuz kod öğelerini değerlendirir. Dokümantasyon kontrolleri çok dillidir (10 yerel ayar) ve dokümantasyon anahtar kelime gereksinimleri hem İngilizce hem de Türkçe terimlerle eşleşmeye devam etmektedir.
- **Bitti tanımı** (`computeDod`, `src/lib/ops.ts`) 10 kontrolde `/api/release` kapılarını; isteğe bağlı Doğrulama Motoru ve USB+ Güven Katmanı kontrolleri, kendi kendine barındırılan kullanımı bozmadan bağlanır.
- **Çalışan ve işler** (`src/worker.ts`, `src/lib/jobs/**`) uzun süren taramaları, güvenlik incelemelerini ve karşılaştırmaları işler. Kullanıcı başına çalışma alanı izolasyonu hedefleri, klonları ve kimlik bilgilerini ayrı tutar.
- **Ön uç** (`src/components/**`) konsolu, kuyruğu, DoD kontrol listesini, güvenlik panelini, raporları ve dil değiştiriciyi işler. Rapor oluşturucu (`src/lib/report.ts`) bağımsız bir HTML belgesi oluşturur; PDF, sunucu tarafı Chromium tarafından değil, tarayıcının yazdırma iletişim kutusu tarafından oluşturulur.
- **i18n** (`src/i18n/`) bağımlılıktan muaftır: `src/i18n/locales/` altındaki JSON sözlükleri, `<html lang dir>` için sunucu tarafı bir `cookies()` okuyucu ve belge dilini/yönünü ve `fo_lang` çerezini sayfayı yeniden yüklemeden güncelleyen bir istemci sağlayıcı.
- **MCP henüz uygulanmadı** — `@modelcontextprotocol` bağımlılığı veya `src`/`cli`'te MCP sunucu kaydı yoktur; aşağıdaki [MCP Araçları](#mcp-tools) bölümüne bakın.

---

## Kontrol Paneli

| Paneli | Açıklama |
|----------|-----------------|
| **Sürüm Hazırlığı™** | Genel tamamlanma yüzdesini gösteren dairesel kadran. Hedef: %100. |
| **Tamamlama Motoru** | 6 kategoriden oluşan çubuk grafik: Mimari (%15), Testler (%20), Dokümantasyon (%15), Güvenlik (%15), Sürüm (%15), Kablosuz Kod (%20). |
| **Proje Denetçisi** | Tarama sonuçlarını gerçek zamanlı olarak gösteren terminal tarzı günlük. |
| **Sonraki Eylem Panosu™** | Bundan sonra tamamlanacak en etkili görevler. |
| **Kuyruğu Bitir™** | Öncelik işaretlerini (Kritik → Düşük), tek tıklamayla tamamlamayı ve otomatik olarak oluşturulan eksik dosyaları içeren tam görev listesi. |
| **Done™'un Tanımı** | 10 maddelik kontrol listesi geçiş sürümleri: Özellik, Testler, Dokümanlar, Karşılaştırma, Güvenlik, Güvenlik İncelemesi, Sürüm Notları, Kablosuz Kod, Beceri/MCP Güveni (USB+), Doğrulama. |
| **Yayın Oluşturucu** | Kilitli / Kilitsiz / Sevk edildi durumu, SemVer artışı, sürüm notları, değişiklik günlüğü ve sürüm artışı. |
| **Git Platformu** | Şube durumu, taahhüt, aktarma, sorunlar, sürümler — desteklenen tüm platformlar. |
| **Proje Kaynağı** | Bir repoyu URL'ye, sunucu yoluna veya yüklenen klasöre bağlayın; kontrol paneli özel repo belirteci depolaması Pro'dur (env belirteçleri, kendi kendine ana makineye yönelik geri dönüştür); taramayı yeniden hedefler. |
| **Repo Sağlık Rozeti™** | Canlı SVG rozetleri ve kopyalamaya hazır Markdown. |
| **Güvenlik İncelemesi™** | Çok modelli yapay zeka incelemesi (yerel Ollama, yapılandırıldığında bulut incelemeciler), USB+ Güven Katmanı bulguları, riski çözer veya kabul eder. |
| **Teknik Borç Monitörü™** | Sprint bazlı borç eğilimi ve açık borç hedefi. |
| **Gemi Doktoru™ / Unutulan İş™** | Durum kontrollerini ve unutulan iş tespitini serbest bırakın. |
| **PDF Raporu** | `/api/report` aracılığıyla bağımsız bir rapor açın/indirin. |
| **Göç Danışmanı** | İsteğe bağlı salt okunur teknoloji geçiş analizi: 9 ekran (Teknoloji Keşfi → Geçiş Planı), kanıt denetçisi, Markdown/JSON dışa aktarımı ve kıyaslama/PoC planı. |
| **Yapay Zeka Kuralları ve Kişiler** | Temsilci izin matrisi, müşteri kuralları, oluşturucu istek simülatörü. |
| **Dil değiştirici** | 10 yerel ayar için başlık açılır menüsü; kullanıcı arayüzünü canlı olarak günceller ve `fo_lang`'i ayarlar. |
| **Hesap** | Yönetici şifresini değiştirin. |
| **Plan ve Faturalandırma** | Mevcut plan, Pro'ya yükseltme, Stripe portalı, abonelik durumu. |

---

## API

| Yöntem | Uç nokta | Açıklama |
|----------|----------|----------------|
| `GET` | `/api/state` | Tam proje anlık görüntüsü |
| `GET` | `/api/health` | Sağlık kontrolü |
| `POST` | `/api/audit` | Depoyu tarayın |
| `POST` | `/api/finish` | Sonraki veya seçilen görevi tamamlayın |
| `GET` | `/api/readiness` | Hazırlık puanı ve Savunma Bakanlığı |
| `GET` | `/api/technical-debt` | Borç eğilim verileri |
| `GET` | `/api/release` | Sürüm durumu |
| `POST` | `/api/release` | Sürüm oluştur (DoD gerekli) |
| `GET` | `/api/report` | Bağımsız HTML raporu (`?format=pdf`, `?download=1`; oturum gerekli) |
| `POST` | `/api/deny` | Kayıt kapsamı reddi |
| `POST` | `/api/reset` | Çalışma alanını sıfırla |
| `GET` | `/api/github` | Git durumu + platform algılama |
| `POST` | `/api/github` | Git/platform işlemleri |
| `POST` | `/api/ship-doctor` | Durum denetimini yayınla |
| `POST` | `/api/forgotten` | Unutulan iş taraması |
| `POST` | `/api/auth/login` | Kimlik doğrulaması yapın, oturum çerezini ayarlayın |
| `POST` | `/api/auth/register` | Ücretsiz bir hesap oluşturun |
| `POST` | `/api/auth/logout` | Oturumu temizle |
| `POST` | `/api/auth/change-password` | Şifreyi değiştir (oturum gerektirir) |
| `GET` | `/api/project` | Geçerli tarama hedefi kökü |
| `POST` | `/api/project` | Tarama hedefini ayarlayın — Git URL'si (klonlanmış) veya yerel yol |
| `GET` | `/api/project/ls` | Sunucu yolunun alt dizinlerini listeleyin (oturum gereklidir) |
| `POST` | `/api/project/upload` | Tarayıcıdan bir proje klasörü yükleyin |
| `POST` | `/api/project/token` | Özel depolar için GitHub/GitLab belirtecini saklayın (Pro yazma; `GET` durumu ücretsiz kalır) |
| `GET` | `/api/badge` | Repo Sağlık Rozeti SVG (genel, kimlik doğrulama yok). Türler: `readiness`, `dod`, `tasks`, `shipped` |
| `GET` / `POST` | `/api/jobs`, `/api/jobs/poll`, `/api/jobs/[id]` | Arka plan iş kuyruğu ve durumu |
| `GET` | `/api/migration/discovery` | Geçiş Danışmanı veri havuzu bilgileri (salt okunur, oturum gereklidir) |
| `POST` / `GET` | `/api/migration/analyze` | Geçiş Danışmanı karar analizini çalıştırın (JSON gövdesi veya sorgu parametreleri) |
| `POST` / `GET` | `/api/migration/export` | Geçiş Danışmanı analizini JSON veya Markdown (`?format=json\|markdown`) olarak dışa aktar |
| `POST` | `/api/migration/benchmark` | Mevcut güvenli kıyaslama işini yalnızca gövdede `approve: true` |
| `GET` | `/api/security` | Güvenlik incelemesi durumu ve bulgular |
| `POST` | `/api/security/review` | Güvenlik incelemesini çalıştırın |
| `POST` | `/api/security/verify` | Yapılandırılmış bir incelemeciyle bir bulguyu çapraz kontrol edin |
| `POST` | `/api/security/resolve`, `/api/security/accept-risk` | Bir bulguya ilişkin riski çözün veya kabul edin |
| `POST` | `/api/billing/checkout`, `/api/billing/portal` | Stripe Checkout veya Faturalandırma Portalını başlatın (oturum gerekli) |
| `GET` | `/api/billing/status` | Faturalandırma durumu (oturum gerekli) |
| `POST` | `/api/billing/webhook` | Stripe webhook (herkese açık, imzası doğrulandı) |

### POST /api/github

Tüm git platformları için birleşik API.


```json
{
  "action": "commit-and-push",
  "message": "fix: resolve timeout issue",
  "platform": "github"
}
```


**Eylemler:** `status`, `commit`, `push`, `commit-and-push`, `create-issue`, `list-issues`, `create-release`, `list-releases`, `add-tag`, `detect-platform`, `list-platforms`

**Platformlar:** `github`, `gitlab`, `bitbucket`, `azure`, `gitea`, `forgejo`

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

## MCP Araçları

> **Dürüstlük notu (FO-1):** Aşağıdaki tablo gerçek bir MCP'yi **açıklamamaktadır**
> (Model Bağlam Protokolü) sunucusu henüz — `@modelcontextprotocol` yok
> bağımlılık ve `src`/`cli`'te (veya
> `package.json`). Bu araçlar **planlanmıştır**; bugün eşdeğer işlevsellik
> REST API ve CLI aracılığıyla kullanılabilir (bkz. [API](#api) ve [CLI](#cli) —
> `finish audit`, `finish release`, `/api/github`, `/api/ship-doctor`, vb.).
> Bir MCP sunucusu eklenene kadar bu tablo bir çağrı olarak **çağrılamaz**
> "Yapay zeka aracı entegrasyonu" arayüzü.

FinishOps, yapay zeka aracısı entegrasyonu için MCP (Model Bağlam Protokolü) aracılığıyla araçları kullanıma sunmayı planlıyor - henüz uygulanmadı, yukarıdaki nota bakın:

| Araç (planlanan) | Açıklama |
|------|-----------------|
| `audit_repository()` | Depoyu tarayın, eksik öğeleri listeleyin |
| `finish_project()` | Sıraya alınmış tüm görevleri tamamlayın |
| `check_definition_of_done()` | Dönüm noktası Savunma Bakanlığı durumunu bildir |
| `technical_debt()` | Sprint tabanlı borç ölçümü |
| `generate_release()` | Sürüm Notları + Değişiklik Günlüğü Oluşturun |
| `prepare_v1()` | V1.0.0 sürüm adayını hazırlayın |
| `git_status()` | Şube, kirli durum, aşamalı/değiştirilmiş dosyalar |
| `git_commit_push()` | Tüm değişiklikleri taahhüt edin ve iletin |
| `platform_create_issue()` | Algılanan platformda sorun oluşturun |
| `platform_create_release()` | Algılanan platformda sürüm oluştur |

---

## Platform Desteği

| Platformu | CLI | Durum | Sorunlar | Sürümler |
|----------|-----|--------|-----------|----------|
| GitHub | `gh` | ✅ Tam | ✅ | ✅ |
| GitLab | `glab` | ✅ Tam | ✅ | ✅ |
| Bit kovası | `bb` | ⚠️ Kısmi | ✅ | ❌ |
| Azure DevOps | `az` | ⚠️ Kısmi | ✅ | ❌ |
| Gitea | `tea` | ✅ Tam | ✅ | ✅ |
| Forgejo | `tea` | ✅ Tam | ✅ | ✅ |

Platform uzak URL'den otomatik olarak algılandı. Manuel seçim mevcut.

---

## Test etme


```bash
npm run test          # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```


`TEST_DATABASE_URL` setine sahip yeni bir `npx vitest run`, **55 başarılı dosya (55)** ve **862 başarılı test (862), 0 atlanmış** raporunu bildirir — buna gerçek veritabanı ve Verification Engine entegrasyon paketleri dahildir. Yeni bir `npx vitest run` **olmayan** `TEST_DATABASE_URL` **50 başarılı dosya, 5'i atlanmış (55)** ve **853 başarılı test, 12'si atlanmış (865)** rapor eder; atlanan 5 dosya veritabanı/Doğrulama Motoru entegrasyon paketleridir. Kapsam, iş mantığını, uç vakaları, güven puanlamayı, dosya oluşturmayı, platform istemcilerini, taramayı, sağlık kontrollerini, unutulan işleri algılamayı, oturum gizli arıza kapatma davranışını, şifrelenmiş git kimlik bilgisi depolamasını, git-komut enjeksiyon direncini, çalışma alanı izolasyonunu, faturalamayı, PDF raporlarını, USB+ Güven Katmanını, sahte dedektörü, i18n sözlüklerini ve Geçiş Danışmanı motorunu, API'yi, kullanıcı arayüzünü ve kabul senaryolarını içerir. Tarayıcı E2E kapsamı sürüme hazırlık raporuna kaydedilir.

---

## Proje Yapısı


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

## Teknoloji Yığını

| Katman | Teknoloji |
|----------|---------------|
| Ön Uç | Next.js 16, React 19, Tailwind CSS 4 |
| Arka uç | Next.js API Yolları |
| Veritabanı | PostgreSQL 16, Çiseleme ORM |
| Git | Platforma özel CLI'ler (`gh`, `glab`, `bb`, `az`, `tea`) |
| Dil | TypeScript 5.9 |
| i18n | Çerez/sorgu yerel ayarı seçimi ve RTL desteği ile bağımlılık içermeyen JSON sözlükleri (`src/i18n/locales/*.json`) |
| Test | Beğen |

---

## Komut Dosyaları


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

## Belgeler

Belgeler:

- [docs/BILLING.md](docs/BILLING.md) — Stripe abonelik altyapısı
- [docs/migration-advisor.md](docs/migration-advisor.md) — Geçiş Danışmanı mimarisi, puanlama, API ve bilinen sınırlamalar
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — üçüncü taraf paket lisansları ve atıfları
- [docs/RELEASE-READINESS.md](docs/RELEASE-READINESS.md) — aday testi, güvenlik ve test sürümü kanıtlarını yayınlayın
- [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md) — yayın öncesi güvenlik denetimi ve kalan riskler
- [docs/BACKLOG.md](docs/BACKLOG.md) — 1.1.0 sonrası belgelenmiş birikim
- [docs/LICENSING.md](docs/LICENSING.md) — lisans ve gelir modeli kararı
- [docs/FEATURES-AUDIT.md](docs/FEATURES-AUDIT.md) — özellik denetimi anlık görüntüsü
- [docs/api/README.md](docs/api/README.md) — API referansı
- [belgeler/rehberler/](docs/guides/) — kurulum, kendi kendine barındırma, sorun giderme
- [belgeler/örnekler/](docs/examples/) — API/CLI/rapor isteği örnekleri
- [docs/adr/](docs/adr/), [docs/rfc/](docs/rfc/), [docs/spec/](docs/spec/) — mimari kararları, RFC'ler ve teknik özellikler

README çevirileri üst kısımda bağlantılıdır. Diğer tüm belgeler yalnızca İngilizcedir.

---

## Katkıda Bulunmak

Yönergeler için [CONTRIBUTING.md](CONTRIBUTING.md) adresine bakın.

## Güvenlik

Güvenlik açığı raporlaması için [SECURITY.md](SECURITY.md) adresine bakın.

## Açık Kaynak çekirdeği vs FinishOps Pro

Bu depo **MIT lisanslı çekirdek**'tir: denetim motoru, Bitti Tanımı, bitiş kuyruğu, yerel sürüm oluşturucu, Gemi Doktoru, unutulan iş, teknik borç takibi, repo sağlık rozeti, PDF raporu, USB+ Güven Katmanı, sahte dedektör, 10 dilli kullanıcı arayüzü, CLI ve yerel **Ollama** güvenlik incelemecisi.

**FinishOps Pro** (aylık 15 ABD doları, barındırılan) bu depoda olmayan bulut tarafını ekler: barındırılan ve planlanmış taramalar, bulut AI incelemecileri (Claude, Codex, Gemini, OpenRouter, OpenAI uyumlu), yönetilen doğrulama, kontrol paneli tarafından yönetilen özel depo belirteci depolama ve öncelikli destek. Sunucu tarafı `GITHUB_TOKEN`/`GITLAB_TOKEN` ortam değişkenleri, kendi kendine ana bilgisayar özel klonlama için kullanılabilir durumda kalır. Bkz. [docs/LICENSING.md](docs/LICENSING.md) ve [docs/BILLING.md](docs/BILLING.md).

## Lisans

Kod **MIT**'dir — kullanın, kendiniz barındırın, değiştirin. Atıf koşulları için [LICENSE](LICENSE) ve [NOTICE](NOTICE)'a ve üçüncü taraf lisansları (keskin/libvips LGPL ve caniuse-lite CC-BY-4.0 dahil) için [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) bakın.

**İsim ve marka MIT bağışının bir parçası değildir**. Çatallar farklı bir adla gönderilmeli, bir bağlantıyla birlikte "FinishOps'a dayalı" diyebilir ve onay anlamına gelmemelidir. Bkz. [TİCARİ MARKA.md](TRADEMARK.md).

İş modeli ve genel/özel depo ayrımı: [docs/LICENSING.md](docs/LICENSING.md).

---

<div align="center">

**FinishOps tarafından özenle oluşturulmuştur**

*"Fikirler isteğe bağlıdır. Yayınlanması zorunludur."*

</div>
