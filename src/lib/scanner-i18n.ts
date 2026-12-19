import type { Locale } from "../i18n/config";

export type DocTerm = string | RegExp;

export interface DocRequirement {
  label: string;
  terms: DocTerm[];
}

/**
 * Flattens a concept's equivalents across all supported UI languages.
 * Because the parameter type is `Record<Locale, DocTerm[]>`, adding a new language
 * without its equivalents here causes a TypeScript compile error.
 */
function byLocale(entries: Record<Locale, DocTerm[]>): DocTerm[] {
  return Object.values(entries).flat();
}

export const README_REQUIREMENTS: DocRequirement[] = [
  {
    label: "installation",
    terms: byLocale({
      tr: ["kurulum", "kur", "yükleme"],
      en: ["install", "installation", "installing", "setup", "set up"],
      de: ["installation", "installieren", "einrichtung", "aufbau"],
      fr: ["installation", "installer", "configurer", "mise en place"],
      es: ["instalación", "instalar", "configuración", "configurar"],
      pt: ["instalação", "instalar", "configuração", "configurar"],
      ru: ["установка", "установить", "установки", "настройка", "инсталляция"],
      zh: ["安装", "安裝", "部署", "设置", "設置"],
      ja: ["インストール", "導入", "セットアップ", "設定"],
      ar: ["التثبيت", "تثبيت", "تنصيب", "التركيب", "تركيب", "الإعداد", "إعداد"],
    }),
  },
  {
    label: "usage",
    terms: byLocale({
      tr: ["kullanım", "kullanma", "nasıl kullanılır", "hızlı başlangıç"],
      en: ["usage", "quickstart", "quick start", "getting started", "how to use", "using"],
      de: ["verwendung", "nutzung", "benutzung", "bedienung", "anwendung", "schnellstart", "erste schritte"],
      fr: ["utilisation", "usage", "utiliser", "démarrage rapide", "prise en main", "comment utiliser"],
      es: ["uso", "utilización", "utilizar", "inicio rápido", "primeros pasos", "cómo usar"],
      pt: ["uso", "utilização", "utilizar", "início rápido", "primeiros passos", "como usar"],
      ru: ["использование", "использовать", "применение", "быстрый старт", "начало работы", "как использовать"],
      zh: ["使用", "用法", "快速开始", "快速入门", "快速上手", "如何使用", "使用说明"],
      ja: ["使い方", "使用法", "使用方法", "利用方法", "クイックスタート", "はじめに", "使い始め"],
      ar: ["الاستخدام", "استخدام", "الاستعمال", "استعمال", "طريقة الاستخدام", "بدء سريع", "البدء السريع", "كيفية الاستخدام"],
    }),
  },
  {
    label: "architecture",
    terms: byLocale({
      tr: ["mimari", "yapı", "tasarım", "nasıl çalışır"],
      en: ["architecture", "how it works", "structure", "design"],
      de: ["architektur", "aufbau", "struktur", "funktionsweise", "wie es funktioniert", "design"],
      fr: ["architecture", "structure", "fonctionnement", "comment ça marche", "conception"],
      es: ["arquitectura", "estructura", "cómo funciona", "diseño"],
      pt: ["arquitetura", "estrutura", "como funciona", "funcionamento", "design", "desenho"],
      ru: ["архитектура", "структура", "как это работает", "как работает", "устройство", "дизайн"],
      zh: ["架构", "架構", "体系结构", "體系結構", "结构", "結構", "工作原理", "如何运作", "如何運作", "设计", "設計"],
      ja: ["アーキテクチャ", "構成", "構造", "仕組み", "動作原理", "設計", "デザイン"],
      ar: ["الهندسة المعمارية", "هندسة معمارية", "البنية", "بنية", "الهيكل", "هيكل", "كيف يعمل", "آلية العمل", "التصميم", "تصميم"],
    }),
  },
];

export const DOC_REQUIREMENTS: Record<string, DocRequirement[]> = {
  "contributing.md": [
    {
      label: "contribution/development",
      terms: byLocale({
        tr: ["katkı", "katkıda", "geliştirme", "geliştirici"],
        en: ["contribut", "development", "develop", "getting started"],
        de: ["beitrag", "beitragen", "entwicklung", "entwickeln", "mitwirken"],
        fr: ["contribution", "contribuer", "développement", "développer", "mise en place"],
        es: ["contribución", "contribuir", "desarrollo", "desarrollar", "configuración"],
        pt: ["contribuição", "contribuir", "desenvolvimento", "desenvolver", "configuração"],
        ru: ["вклад", "участие", "участвовать", "разработка", "разработке", "разработчик", "настройка"],
        zh: ["贡献", "貢獻", "参与", "參與", "开发", "開發", "开发者", "開發者", "设置", "設置"],
        ja: ["貢献", "コントリビュート", "参加", "開発", "開発者", "セットアップ"],
        ar: ["المساهمة", "مساهمة", "المشاركة", "مشاركة", "التطوير", "تطوير", "تطويري", "الإعداد"],
      }),
    },
    {
      label: "review flow (branch/commit/PR)",
      terms: byLocale({
        tr: ["pull request", "çekme isteği", "branch", "dal", "commit", "inceleme", "kod inceleme", "fork", "çatal"],
        en: ["pull request", "branch", "commit", "fork", "review", "merge"],
        de: ["pull request", "branch", "zweig", "commit", "festschreiben", "fork", "überprüfung", "review", "zusammenführen", "merge"],
        fr: ["pull request", "demande de pull", "branche", "commit", "valider", "fork", "révision", "revue", "fusionner", "merge"],
        es: ["pull request", "solicitud de extracción", "rama", "commit", "confirmar", "fork", "revisión", "revisar", "fusionar", "merge"],
        pt: ["pull request", "solicitação de pull", "branch", "ramo", "ramificação", "commit", "fork", "revisão", "revisar", "mesclar", "merge"],
        ru: ["pull request", "запрос на слияние", "пул-реквест", "ветка", "ветку", "ветвление", "коммит", "фиксация", "форк", "ревью", "проверка кода", "слияние"],
        zh: ["pull request", "合并请求", "合併請求", "分支", "提交", "commit", "复刻", "復刻", "分叉", "审查", "審查", "代码审查", "程式碼審查", "合并", "合併"],
        ja: ["pull request", "プルリクエスト", "ブランチ", "コミット", "フォーク", "レビュー", "コードレビュー", "マージ"],
        ar: ["pull request", "طلب السحب", "طلب دمج", "فرع", "الفرع", "commit", "إيداع", "التزام", "fork", "تفرع", "مراجعة", "مراجعة الكود", "دمج"],
      }),
    },
  ],
  "security.md": [
    {
      label: "vulnerability reporting",
      terms: byLocale({
        tr: ["report", "bildir", "bildirim", "açık", "zafiyet", "güvenlik açığı", "sorun bildir", "ihbar"],
        en: ["report", "reporting", "vulnerability", "disclosure", "security issue", "bug bounty", "responsible disclosure"],
        de: ["melden", "meldung", "bericht", "berichten", "schwachstelle", "sicherheitslücke", "offenlegung", "verantwortungsvoll"],
        fr: ["signaler", "signalement", "rapport", "vulnérabilité", "divulgation", "divulgation responsable", "faille"],
        es: ["informar", "reportar", "reporte", "vulnerabilidad", "divulgación", "revelación", "fallo"],
        pt: ["relatar", "reportar", "relatório", "vulnerabilidade", "divulgação", "revelação", "falha"],
        ru: ["сообщить", "сообщение", "доклад", "уязвимость", "уязвимости", "раскрытие", "ответственное раскрытие", "ошибка безопасности"],
        zh: ["报告", "報告", "举报", "舉報", "漏洞", "披露", "安全漏洞", "负责任披露", "負責任披露", "反馈", "反饋"],
        ja: ["報告", "通報", "脆弱性", "開示", "情報開示", "責任ある開示", "バグ報告", "報告する"],
        ar: ["الإبلاغ", "إبلاغ", "ابلاغ", "تقرير", "التقرير", "ثغرة", "ثغرات", "الإفصاح", "افصاح", "الكشف", "كشف مسؤول", "الإبلاغ عن ثغرة"],
      }),
    },
    {
      label: "security policy",
      terms: byLocale({
        tr: ["security", "güvenlik", "politika", "kapsam", "sorumlu açıklama"],
        en: ["security", "policy", "scope", "responsible disclosure", "security policy"],
        de: ["sicherheit", "richtlinie", "politik", "umfang", "bereich", "sicherheitsrichtlinie"],
        fr: ["sécurité", "politique", "portée", "périmètre", "charte"],
        es: ["seguridad", "política", "alcance", "ámbito", "norma"],
        pt: ["segurança", "política", "escopo", "abrangência"],
        ru: ["безопасность", "политика", "область", "охват", "рамки", "политика безопасности"],
        zh: ["安全", "安全策略", "政策", "范围", "範圍", "漏洞赏金", "漏洞賞金", "安全政策"],
        ja: ["セキュリティ", "セキュリティポリシー", "ポリシー", "方針", "範囲", "対象範囲", "対象"],
        ar: ["الأمان", "امان", "أمن", "السياسة", "سياسة", "النطاق", "نطاق", "سياسة الأمان", "سياسة الامان"],
      }),
    },
  ],
  "changelog.md": [
    {
      label: "changelog heading",
      terms: byLocale({
        tr: ["changelog", "değişiklik günlüğü", "değişiklikler", "sürüm notları"],
        en: ["changelog", "change log", "changes", "release history", "what's new"],
        de: ["changelog", "änderung", "änderungsprotokoll", "änderungen", "versionsverlauf", "neuigkeiten"],
        fr: ["changelog", "journal des modifications", "modifications", "historique des versions", "nouveautés"],
        es: ["changelog", "registro de cambios", "cambios", "historial de versiones", "novedades"],
        pt: ["changelog", "registro de alterações", "alterações", "histórico de versões", "novidades"],
        ru: ["журнал изменений", "история изменений", "изменения", "история версий", "список изменений", "что нового", "changelog"],
        zh: ["更新日志", "更新日誌", "变更记录", "變更記錄", "更改日志", "修改记录", "修訂記錄", "更新记录", "更新記錄"],
        ja: ["変更履歴", "更新履歴", "チェンジログ", "リリースノート", "変更ログ", "更新情報"],
        ar: ["سجل التغييرات", "سجل التغيير", "التغييرات", "تغييرات", "سجل الإصدارات", "سجل الاصدارات", "ملاحظات الإصدار", "ملاحظات الاصدار"],
      }),
    },
    {
      label: "version/changelog entry",
      terms: byLocale({
        tr: ["sürüm", "eklendi", "değişti", "düzeltildi", "eklenen", "değişen", "değişiklikler", "yayın"],
        en: ["version", "added", "changed", "fixed", "release", "unreleased", "removed", "deprecated", "security"],
        de: ["version", "hinzugefügt", "geändert", "behoben", "korrigiert", "veröffentlicht", "entfernt", "verbessert"],
        fr: ["version", "ajouté", "ajoutée", "modifié", "corrigé", "publié", "supprimé", "amélioré"],
        es: ["versión", "añadido", "cambiado", "corregido", "arreglado", "publicado", "eliminado", "mejorado"],
        pt: ["versão", "adicionado", "alterado", "corrigido", "publicado", "removido", "melhorado", "lançamento"],
        ru: ["версия", "добавлено", "изменено", "исправлено", "выпущено", "удалено", "улучшено", "обновление"],
        zh: ["版本", "新增", "添加", "变更", "變更", "修复", "修復", "已更改", "发布", "發佈", "发布版", "移除", "优化", "優化"],
        ja: ["バージョン", "追加", "変更", "修正", "リリース", "公開", "削除", "改善", "更新"],
        ar: ["الإصدار", "الاصدار", "إصدار", "اصدار", "الإضافة", "أضيف", "تمت الإضافة", "تغيير", "معدل", "تم التعديل", "إصلاح", "تم الإصلاح", "نشر"],
      }),
    },
  ],
  "release_notes.md": [
    {
      label: "release heading",
      terms: byLocale({
        tr: ["release", "sürüm not", "yayın not", "sürüm notları"],
        en: ["release", "release notes", "what's new", "highlights"],
        de: ["release", "versionshinweise", "veröffentlichung", "neuigkeiten", "änderungen"],
        fr: ["release", "notes de version", "nouveautés", "version", "publication", "annonce"],
        es: ["release", "notas de la versión", "novedades", "lanzamiento", "versión"],
        pt: ["release", "notas da versão", "novidades", "lançamento", "versão"],
        ru: ["release", "выпуск", "примечания к выпуску", "заметки о релизе", "новости", "изменения", "релиз", "версия"],
        zh: ["发布说明", "發佈說明", "发布", "發佈", "更新说明", "更新說明", "版本说明", "版本說明", "新功能", "亮点", "亮點"],
        ja: ["リリースノート", "リリース", "新機能", "ハイライト", "変更点", "更新情報"],
        ar: ["ملاحظات الإصدار", "ملاحظات الاصدار", "إصدار", "اصدار", "الجديد", "ما الجديد", "أبرز", "ابرز", "التغييرات", "تغييرات"],
      }),
    },
    {
      label: "change summary",
      terms: byLocale({
        tr: ["yeni", "eklendi", "düzeltildi", "değişti", "tamamlandı", "iyileştirildi", "geliştirildi", "öne çıkanlar", "yükseltme"],
        en: ["new", "fixed", "changed", "added", "improved", "completed", "highlights", "upgrade", "what's new", "enhanced", "removed", "release"],
        de: ["neu", "neuigkeiten", "behoben", "geändert", "hinzugefügt", "verbessert", "abgeschlossen", "erweitert", "aktualisiert", "entfernt", "highlights", "upgrade"],
        fr: ["nouveau", "nouveautés", "corrigé", "modifié", "ajouté", "amélioré", "terminé", "points forts", "mise à niveau", "supprimé"],
        es: ["nuevo", "novedades", "corregido", "arreglado", "cambiado", "añadido", "mejorado", "completado", "destacados", "actualización", "mejoras", "eliminado"],
        pt: ["novo", "novidades", "corrigido", "alterado", "adicionado", "melhorado", "concluído", "destaques", "atualização", "atualizado", "removido", "melhorias"],
        ru: ["новое", "новое в", "исправлено", "изменено", "добавлено", "улучшено", "завершено", "основные моменты", "обновление", "улучшения", "удалено", "что нового"],
        zh: ["新功能", "新增", "修复", "修復", "更改", "已更改", "改进", "改進", "优化", "優化", "完成", "亮点", "亮點", "升级", "升級", "更新", "移除"],
        ja: ["新機能", "修正", "変更", "追加", "改善", "完了", "ハイライト", "アップグレード", "更新", "削除"],
        ar: ["جديد", "الجديد", "ما الجديد", "إصلاح", "تم الإصلاح", "تم إصلاحه", "تغيير", "تم التعديل", "إضافة", "تمت الإضافة", "تحسين", "تحسينات", "مكتمل", "أبرز", "ترقية", "تحديث", "إزالة"],
      }),
    },
  ],
};

export const API_DOC_REQUIREMENTS: DocRequirement[] = [
  {
    label: "API/endpoint",
    terms: byLocale({
      tr: ["api", "endpoint", "uç nokta", "uç noktaları", "rota", "rotalar"],
      en: ["api", "endpoint", "endpoints", "route", "routes"],
      de: ["api", "endpunkt", "endpunkte", "route", "schnittstelle"],
      fr: ["api", "point de terminaison", "points de terminaison", "route", "itinéraire", "interface"],
      es: ["api", "punto de acceso", "puntos de acceso", "endpoint", "ruta", "rutas", "interfaz"],
      pt: ["api", "ponto de extremidade", "pontos de extremidade", "endpoint", "rota", "rotas", "interface"],
      ru: ["api", "конечная точка", "конечные точки", "эндпоинт", "эндпоинты", "маршрут", "маршруты", "интерфейс"],
      zh: ["api", "接口", "接口文档", "端点", "端點", "路由", "应用程序接口", "應用程式介面"],
      ja: ["api", "エンドポイント", "ルート", "インターフェース", "インターフェイス"],
      ar: ["api", "نقطة النهاية", "نقاط النهاية", "نقطة نهاية", "المسار", "مسارات", "الواجهة", "واجهة برمجة التطبيقات"],
    }),
  },
  {
    label: "authentication",
    terms: byLocale({
      tr: ["kimlik doğrulama", "doğrulama", "yetkilendirme", "oturum", "giriş", "token"],
      en: ["authentication", "auth", "authorization", "session", "login", "token"],
      de: ["authentifizierung", "authentifikation", "anmeldung", "berechtigung", "autorisierung", "sitzung", "token"],
      fr: ["authentification", "autorisation", "connexion", "session", "jeton", "token"],
      es: ["autenticación", "autorización", "inicio de sesión", "sesión", "token"],
      pt: ["autenticação", "autorização", "login", "sessão", "token"],
      ru: ["аутентификация", "авторизация", "проверка подлинности", "вход", "сессия", "токен"],
      zh: ["认证", "認證", "身份验证", "身份驗證", "授权", "授權", "登录", "登錄", "会话", "會話", "令牌"],
      ja: ["認証", "認可", "ログイン", "セッション", "トークン"],
      ar: ["المصادقة", "مصادقة", "التحقق من الهوية", "التفويض", "تفويض", "تسجيل الدخول", "الجلسة", "الرمز", "رمز"],
    }),
  },
  {
    label: "errors",
    terms: byLocale({
      tr: ["hata", "hatalar", "hata kodu", "durum kodu", "istisna", "yanıt"],
      en: ["error", "errors", "status code", "response", "exception", "troubleshooting"],
      de: ["fehler", "fehlermeldung", "fehlercodes", "statuscode", "ausnahme"],
      fr: ["erreur", "erreurs", "code d'erreur", "code de statut", "exception", "réponse"],
      es: ["error", "errores", "código de error", "código de estado", "excepción", "respuesta"],
      pt: ["erro", "erros", "código de erro", "código de status", "exceção", "resposta"],
      ru: ["ошибка", "ошибки", "код ошибки", "код состояния", "исключение", "ответ"],
      zh: ["错误", "錯誤", "错误码", "錯誤碼", "状态码", "狀態碼", "异常", "異常", "响应", "響應"],
      ja: ["エラー", "エラーコード", "ステータスコード", "例外", "レスポンス", "障害"],
      ar: ["خطأ", "أخطاء", "اخطاء", "رمز الخطأ", "رمز الحالة", "استثناء", "الاستجابة", "استجابة"],
    }),
  },
];

/**
 * Language-independent comparison: lowercases, and normalizes accent/diacritic
 * differences plus the Turkish dotted/dotless I (U+0130/U+0131) and Arabic hamza/harakat differences.
 */
export function normalizeDocText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/\u0131/g, "i")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي");
}

export function termMatches(normalizedContent: string, term: DocTerm): boolean {
  return typeof term === "string"
    ? normalizedContent.includes(normalizeDocText(term))
    : term.test(normalizedContent);
}
