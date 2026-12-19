import { UNKNOWN, type CompatibilityStatus, type KnownOrUnknown, type TechnologyCategory } from "./types";

/**
 * Source-backed technology knowledge used by the Decision Engine.
 *
 * Rules for this table:
 *  - No popularity or trend claims; every entry links to primary documentation.
 *  - Compatibility statements are narrow and specific. When a mapping is not
 *    in this table the engine returns UNKNOWN rather than guessing.
 *  - The table is intentionally small and auditable; extend it only with a
 *    documented source URL and a clear reason.
 */
export interface TechnologyKnowledge {
  id: string;
  name: string;
  aliases: string[];
  category: TechnologyCategory;
  ecosystem: "js" | "rust" | "go" | "c" | "python" | "jvm" | "apple" | "dart" | "web" | "data" | "architecture" | "unknown";
  summary: string;
  sources: string[];
}

export const TECHNOLOGY_KNOWLEDGE: TechnologyKnowledge[] = [
  {
    id: "rust",
    name: "Rust",
    aliases: ["rust", "rustlang", "cargo"],
    category: "language",
    ecosystem: "rust",
    summary: "Memory-safe systems language with compile-time ownership checks and no garbage collector.",
    sources: ["https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html"],
  },
  {
    id: "go",
    name: "Go",
    aliases: ["go", "golang"],
    category: "language",
    ecosystem: "go",
    summary: "Statically typed compiled language with goroutines and a garbage collector.",
    sources: ["https://go.dev/doc/effective_go"],
  },
  {
    id: "c",
    name: "C",
    aliases: ["c", "c language", "clang", "ansi c"],
    category: "language",
    ecosystem: "c",
    summary: "Low-level procedural language with manual memory management.",
    sources: ["https://www.iso.org/standard/82075.html", "https://en.cppreference.com/w/c"],
  },
  {
    id: "cpp",
    name: "C++",
    aliases: ["c++", "cpp", "cplusplus"],
    category: "language",
    ecosystem: "c",
    summary: "Systems language with RAII and both manual and smart-pointer memory management.",
    sources: ["https://isocpp.org/faq"],
  },
  {
    id: "python",
    name: "Python",
    aliases: ["python", "python3"],
    category: "language",
    ecosystem: "python",
    summary: "Dynamically typed interpreted language with a large standard library.",
    sources: ["https://docs.python.org/3/"],
  },
  {
    id: "typescript",
    name: "TypeScript",
    aliases: ["typescript", "ts"],
    category: "language",
    ecosystem: "js",
    summary: "Typed superset of JavaScript that compiles to JavaScript.",
    sources: ["https://www.typescriptlang.org/docs/handbook/intro.html"],
  },
  {
    id: "javascript",
    name: "JavaScript",
    aliases: ["javascript", "js", "node", "nodejs"],
    category: "language",
    ecosystem: "js",
    summary: "Dynamic language run by browsers and Node.js.",
    sources: ["https://developer.mozilla.org/en-US/docs/Web/JavaScript"],
  },
  {
    id: "electron",
    name: "Electron",
    aliases: ["electron", "electronjs"],
    category: "desktop",
    ecosystem: "js",
    summary: "Desktop applications built from Chromium and Node.js; native Node modules are loaded into the Node/Electron runtime.",
    sources: ["https://www.electronjs.org/docs/latest/tutorial/using-native-node-modules"],
  },
  {
    id: "tauri",
    name: "Tauri",
    aliases: ["tauri", "tauri v2", "tauri 2"],
    category: "desktop",
    ecosystem: "rust",
    summary: "Desktop apps with a Rust backend, a system webview frontend, and optional sidecars or plugins.",
    sources: ["https://v2.tauri.app/start/", "https://v2.tauri.app/develop/sidecar/"],
  },
  {
    id: "qt",
    name: "Qt",
    aliases: ["qt", "qt6", "qt5"],
    category: "desktop",
    ecosystem: "unknown",
    summary: "Cross-platform C++ (and QML) application framework.",
    sources: ["https://doc.qt.io/"],
  },
  {
    id: "react-native",
    name: "React Native",
    aliases: ["react native", "react-native", "rn"],
    category: "mobile",
    ecosystem: "js",
    summary: "JavaScript UI framework that renders through native platform components and native modules.",
    sources: ["https://reactnative.dev/docs/getting-started", "https://reactnative.dev/docs/native-modules-intro"],
  },
  {
    id: "flutter",
    name: "Flutter",
    aliases: ["flutter", "dart"],
    category: "mobile",
    ecosystem: "dart",
    summary: "Cross-platform UI toolkit written in Dart with platform channels for native APIs.",
    sources: ["https://docs.flutter.dev/"],
  },
  {
    id: "swift",
    name: "Swift",
    aliases: ["swift", "swiftui"],
    category: "mobile",
    ecosystem: "apple",
    summary: "Apple platform language and UI frameworks for iOS/macOS applications.",
    sources: ["https://www.swift.org/documentation/", "https://developer.apple.com/documentation/swiftui"],
  },
  {
    id: "kotlin",
    name: "Kotlin",
    aliases: ["kotlin", "android", "jetpack compose"],
    category: "mobile",
    ecosystem: "jvm",
    summary: "JVM language and Android native UI toolkit ecosystem.",
    sources: ["https://kotlinlang.org/docs/home.html", "https://developer.android.com/develop/ui/compose"],
  },
  {
    id: "react",
    name: "React",
    aliases: ["react", "reactjs", "react.js"],
    category: "frontend",
    ecosystem: "js",
    summary: "Component-based JavaScript UI library.",
    sources: ["https://react.dev/learn"],
  },
  {
    id: "nextjs",
    name: "Next.js",
    aliases: ["next", "nextjs", "next.js"],
    category: "frontend",
    ecosystem: "js",
    summary: "React framework with server rendering and API routes.",
    sources: ["https://nextjs.org/docs"],
  },
  {
    id: "angular",
    name: "Angular",
    aliases: ["angular"],
    category: "frontend",
    ecosystem: "js",
    summary: "TypeScript web application framework.",
    sources: ["https://angular.dev/overview"],
  },
  {
    id: "vue",
    name: "Vue",
    aliases: ["vue", "vuejs", "vue.js"],
    category: "frontend",
    ecosystem: "js",
    summary: "JavaScript UI framework.",
    sources: ["https://vuejs.org/guide/introduction.html"],
  },
  {
    id: "nodejs",
    name: "Node.js",
    aliases: ["node.js", "nodejs", "node runtime"],
    category: "runtime",
    ecosystem: "js",
    summary: "JavaScript runtime with built-in modules such as fs and child_process.",
    sources: ["https://nodejs.org/api/"],
  },
  {
    id: "sqlite",
    name: "SQLite",
    aliases: ["sqlite", "sqlite3"],
    category: "database",
    ecosystem: "data",
    summary: "Embedded single-file relational database with in-process access.",
    sources: ["https://www.sqlite.org/about.html", "https://www.sqlite.org/whentouse.html"],
  },
  {
    id: "postgresql",
    name: "PostgreSQL",
    aliases: ["postgres", "postgresql", "pg"],
    category: "database",
    ecosystem: "data",
    summary: "Client-server relational database with concurrent multi-client access and its own SQL dialect.",
    sources: ["https://www.postgresql.org/docs/", "https://www.postgresql.org/about/"],
  },
  {
    id: "mysql",
    name: "MySQL",
    aliases: ["mysql", "mariadb"],
    category: "database",
    ecosystem: "data",
    summary: "Client-server relational database.",
    sources: ["https://dev.mysql.com/doc/"],
  },
  {
    id: "mongodb",
    name: "MongoDB",
    aliases: ["mongodb", "mongo"],
    category: "database",
    ecosystem: "data",
    summary: "Document-oriented database.",
    sources: ["https://www.mongodb.com/docs/"],
  },
  {
    id: "rest",
    name: "REST",
    aliases: ["rest", "rest api", "http api"],
    category: "api-protocol",
    ecosystem: "web",
    summary: "HTTP resource-style API protocol.",
    sources: ["https://developer.mozilla.org/en-US/docs/Glossary/REST"],
  },
  {
    id: "graphql",
    name: "GraphQL",
    aliases: ["graphql"],
    category: "api-protocol",
    ecosystem: "web",
    summary: "Query language and runtime for APIs.",
    sources: ["https://graphql.org/learn/"],
  },
  {
    id: "grpc",
    name: "gRPC",
    aliases: ["grpc", "protobuf"],
    category: "api-protocol",
    ecosystem: "unknown",
    summary: "RPC framework using protocol buffers and HTTP/2.",
    sources: ["https://grpc.io/docs/"],
  },
  {
    id: "monolith",
    name: "Monolith",
    aliases: ["monolith", "monolithic", "modular monolith"],
    category: "architecture",
    ecosystem: "architecture",
    summary: "Single deployable application with internal module boundaries.",
    sources: ["https://martinfowler.com/bliki/MonolithFirst.html", "https://microservices.io/patterns/monolithic.html"],
  },
  {
    id: "microservices",
    name: "Microservices",
    aliases: ["microservices", "microservice", "service mesh"],
    category: "architecture",
    ecosystem: "architecture",
    summary: "Independently deployable services communicating over a network; introduces distributed-system and operational costs.",
    sources: ["https://martinfowler.com/articles/microservices.html", "https://microservices.io/patterns/microservices.html"],
  },
];

export function normalizeTechnologyName(input: string | null | undefined): string {
  return (input ?? "")
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function technologyTokens(entry: TechnologyKnowledge): string[] {
  return [entry.id, entry.name, ...entry.aliases].map(normalizeTechnologyName).filter(Boolean);
}

function exactTechnology(normalized: string): TechnologyKnowledge | null {
  return (
    TECHNOLOGY_KNOWLEDGE.find((entry) =>
      technologyTokens(entry).some((token) => token === normalized),
    ) ?? null
  );
}

export function resolveTechnology(input: string | null | undefined): TechnologyKnowledge | null {
  const normalized = normalizeTechnologyName(input);
  if (!normalized) return null;
  const exact = exactTechnology(normalized);
  if (exact) return exact;
  // Free-text fallback is token/phrase bounded. A substring such as "rust"
  // inside "trust" or "react" inside "Preact" must never resolve a real
  // technology. Prefer the longest matching phrase; single-letter aliases
  // ("c") only match exactly.
  let best: { entry: TechnologyKnowledge; length: number } | null = null;
  for (const entry of TECHNOLOGY_KNOWLEDGE) {
    for (const token of technologyTokens(entry)) {
      if (token.length < 2) continue;
      const bounded = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(token)}(?:$|[^a-z0-9])`);
      const match = bounded.exec(normalized);
      if (!match) continue;
      // "js" is a JavaScript alias, not a file extension: unknown framework
      // names such as "Nuxt.js"/"Express.js"/"Three.js" must stay UNKNOWN
      // rather than resolving to JavaScript via the ".js" suffix.
      if (token === "js") {
        const matchedAt = match.index + match[0].indexOf(token);
        if (matchedAt > 0 && normalized[matchedAt - 1] === ".") continue;
      }
      if (!best || token.length > best.length) best = { entry, length: token.length };
    }
  }
  return best?.entry ?? null;
}

export function resolveTargetId(input: string | null | undefined): string | null {
  const normalized = normalizeTechnologyName(input);
  if (!normalized) return null;
  // "native" means native mobile only as a complete target phrase, never as a
  // token inside free text such as "Cloud-native Go".
  if (
    /^(?:native|native (?:mobile|app|apps|ios|android|ios android|android ios))$/.test(normalized) ||
    /^(?:native ios|native android)\b/.test(normalized) ||
    /^(?:swift\s+(?:and|\/|&|,)\s+kotlin|kotlin\s+(?:and|\/|&|,)\s+swift|ios\s+(?:and|\/|&|,)\s+android|android\s+(?:and|\/|&|,)\s+ios)(?:\b|$)/.test(normalized)
  ) {
    return "native";
  }
  return resolveTechnology(normalized)?.id ?? normalized;
}

export function inferTargetCategory(input: string | null | undefined): TechnologyCategory | null {
  const id = resolveTargetId(input);
  if (id === "native") return "mobile";
  if (id === "react-native" || id === "flutter") return "mobile";
  return resolveTechnology(input)?.category ?? null;
}

export interface DependencyCompatibilityRule {
  target: string;
  dependency: string;
  status: CompatibilityStatus;
  equivalent: KnownOrUnknown<string>;
  reason: string;
  source: string;
  native?: boolean;
  blocking?: boolean;
}

/**
 * Explicit compatibility mappings. A missing entry means UNKNOWN, not compatible.
 */
export const DEPENDENCY_COMPATIBILITY_RULES: DependencyCompatibilityRule[] = [
  {
    target: "tauri",
    dependency: "electron",
    status: "incompatible",
    equivalent: "Tauri desktop runtime (Rust backend + system webview)",
    reason: "Electron's main-process APIs (BrowserWindow, ipcMain) are not provided by Tauri; desktop shell code must be rewritten against Tauri commands/events.",
    source: "https://v2.tauri.app/develop/calling-rust/",
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "electron-builder",
    status: "incompatible",
    equivalent: "Tauri bundler (tauri build)",
    reason: "Tauri uses its own CLI bundler rather than electron-builder.",
    source: "https://v2.tauri.app/distribute/",
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "better-sqlite3",
    status: "partial",
    equivalent: "tauri-plugin-sql (SQLite) or rusqlite in Rust commands",
    reason: "The synchronous Node native addon cannot load in Tauri's Rust process; SQL access must move to a Tauri SQL plugin or Rust commands and browser-side callers adapted.",
    source: "https://v2.tauri.app/plugin/sql/",
    native: true,
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "sqlite3",
    status: "partial",
    equivalent: "tauri-plugin-sql (SQLite) or rusqlite in Rust commands",
    reason: "Node native SQLite bindings do not run in Tauri's Rust backend; replace with the SQL plugin or Rust commands.",
    source: "https://v2.tauri.app/plugin/sql/",
    native: true,
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "node-pty",
    status: "partial",
    equivalent: "portable-pty crate or a Tauri sidecar",
    reason: "node-pty's native addon requires the Node runtime; terminal functionality needs a Rust crate or isolated sidecar process.",
    source: "https://docs.rs/portable-pty/latest/portable_pty/",
    native: true,
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "serialport",
    status: "partial",
    equivalent: "Rust serialport crate via Tauri commands",
    reason: "The native Node serialport binding is not available in the Tauri process; move serial I/O into Rust commands.",
    source: "https://docs.rs/serialport/latest/serialport/",
    native: true,
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "sharp",
    status: "partial",
    equivalent: "Rust image crate or libvips bindings in Rust",
    reason: "sharp ships native platform binaries for Node/libvips and needs a Rust-side implementation or sidecar.",
    source: "https://sharp.pixelplumbing.com/install",
    native: true,
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "canvas",
    status: "unknown",
    equivalent: UNKNOWN,
    reason: "Node canvas bindings depend on native Cairo/Pango builds; no direct Tauri equivalent is documented in the source-backed table.",
    source: "https://github.com/Automattic/node-canvas#compiling",
    native: true,
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "bcrypt",
    status: "partial",
    equivalent: "Rust bcrypt/argon2 crate via Tauri commands",
    reason: "native Node password hashing bindings must move to Rust commands or a pure-JS implementation.",
    source: "https://docs.rs/bcrypt/latest/bcrypt/",
    native: true,
  },
  {
    target: "tauri",
    dependency: "ffi-napi",
    status: "partial",
    equivalent: "Rust FFI or a Tauri sidecar",
    reason: "FFI bindings written for Node cannot be called from Tauri's Rust process without rewriting the bindings.",
    source: "https://doc.rust-lang.org/nomicon/ffi.html",
    native: true,
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "koffi",
    status: "partial",
    equivalent: "Rust FFI or a Tauri sidecar",
    reason: "koffi is a Node FFI binding; Tauri needs Rust FFI or a sidecar process.",
    source: "https://doc.rust-lang.org/nomicon/ffi.html",
    native: true,
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "node-gyp",
    status: "partial",
    equivalent: "Rust crates / Tauri plugins or sidecar",
    reason: "node-gyp builds Node native addons (.node), which Tauri's Rust process does not load.",
    source: "https://github.com/nodejs/node-gyp",
    native: true,
    blocking: true,
  },
  {
    target: "tauri",
    dependency: "react",
    status: "compatible",
    equivalent: "Keep React in the Tauri webview frontend",
    reason: "Tauri can serve a JavaScript/React frontend in the system webview.",
    source: "https://v2.tauri.app/start/frontend/",
  },
  {
    target: "tauri",
    dependency: "react-dom",
    status: "compatible",
    equivalent: "Keep React DOM in the Tauri webview frontend",
    reason: "Tauri can serve a React DOM frontend in the system webview.",
    source: "https://v2.tauri.app/start/frontend/",
  },
  {
    target: "tauri",
    dependency: "vite",
    status: "compatible",
    equivalent: "Keep Vite frontend build",
    reason: "Tauri supports frontend build tools such as Vite.",
    source: "https://v2.tauri.app/start/frontend/vite/",
  },
  {
    target: "postgresql",
    dependency: "sqlite3",
    status: "partial",
    equivalent: "pg (node-postgres) or sqlx/tokio-postgres",
    reason: "SQLite embedded SQL and PostgreSQL client-server SQL differ; queries, schema, and connection handling need migration.",
    source: "https://www.postgresql.org/docs/current/sql.html",
    blocking: true,
  },
  {
    target: "postgresql",
    dependency: "better-sqlite3",
    status: "partial",
    equivalent: "pg (node-postgres) or sqlx/tokio-postgres",
    reason: "better-sqlite3 is a synchronous embedded SQLite binding; PostgreSQL requires a client-server driver and async connection handling.",
    source: "https://node-postgres.com/",
    blocking: true,
  },
  {
    target: "postgresql",
    dependency: "pg",
    status: "compatible",
    equivalent: "Keep pg",
    reason: "pg is the PostgreSQL client for Node.js.",
    source: "https://node-postgres.com/",
  },
  {
    target: "postgresql",
    dependency: "prisma",
    status: "partial",
    equivalent: "Prisma with PostgreSQL datasource adapter",
    reason: "Prisma schema provider and migrations must switch from sqlite to postgresql and generated client refreshed.",
    source: "https://www.prisma.io/docs/orm/overview/databases/postgresql",
  },
  {
    target: "postgresql",
    dependency: "sequelize",
    status: "partial",
    equivalent: "Sequelize with pg dialect",
    reason: "Sequelize needs the pg driver and dialect-specific SQL/migration review.",
    source: "https://sequelize.org/docs/v6/other-topics/dialect-specific-things/",
  },
  {
    target: "native",
    dependency: "react-native",
    status: "incompatible",
    equivalent: "Swift/SwiftUI on iOS and Kotlin/Jetpack Compose on Android",
    reason: "React Native components and navigation are replaced by platform UI frameworks; no direct drop-in runtime equivalent exists.",
    source: "https://reactnative.dev/docs/native-platform",
    blocking: true,
  },
  {
    target: "native",
    dependency: "react",
    status: "partial",
    equivalent: "Platform UI equivalents (SwiftUI/Compose)",
    reason: "React component trees must be rewritten as platform UI; state and business logic can be ported.",
    source: "https://developer.apple.com/documentation/swiftui",
    blocking: true,
  },
  {
    target: "native",
    dependency: "react-native-navigation",
    status: "incompatible",
    equivalent: "UINavigationController / Navigation Compose",
    reason: "Navigation stacks are platform-specific in a native app.",
    source: "https://developer.android.com/develop/ui/compose/navigation",
    blocking: true,
  },
  {
    target: "native",
    dependency: "react-native-maps",
    status: "partial",
    equivalent: "MapKit on iOS / Google Maps SDK for Android",
    reason: "Map views use platform SDKs with separate API keys and billing setup.",
    source: "https://developer.apple.com/documentation/mapkit",
    blocking: true,
  },
  {
    target: "native",
    dependency: "react-native-camera",
    status: "partial",
    equivalent: "AVFoundation on iOS / CameraX on Android",
    reason: "Camera permissions and capture pipelines must be implemented separately per platform.",
    source: "https://developer.android.com/media/camera/camerax",
    blocking: true,
  },
  {
    target: "native",
    dependency: "react-native-vision-camera",
    status: "partial",
    equivalent: "AVFoundation barcode/camera scanning on iOS / CameraX on Android",
    reason: "Camera and barcode scanning need native AVFoundation/CameraX implementations and separate permissions.",
    source: "https://react-native-vision-camera.com/docs/guides",
    blocking: true,
  },
  {
    target: "native",
    dependency: "react-native-keychain",
    status: "partial",
    equivalent: "iOS Keychain Services / Android Keystore secure storage",
    reason: "Secure keystore storage must be implemented with each platform's native keychain/keystore APIs.",
    source: "https://developer.apple.com/documentation/security/keychain_services",
    blocking: true,
  },
  {
    target: "native",
    dependency: "react-native-biometrics",
    status: "partial",
    equivalent: "LocalAuthentication biometric login on iOS / BiometricPrompt on Android",
    reason: "Biometric authentication flows and fallback handling must be implemented separately on iOS and Android.",
    source: "https://developer.android.com/identity/sign-in/biometric-auth",
    blocking: true,
  },
  {
    target: "native",
    dependency: "@react-native-firebase/messaging",
    status: "partial",
    equivalent: "Push notifications via APNs on iOS / Firebase Cloud Messaging on Android",
    reason: "Push notification registration, permissions and background handling require platform-specific implementations.",
    source: "https://firebase.google.com/docs/cloud-messaging",
    blocking: true,
  },
  {
    target: "native",
    dependency: "@react-native-firebase/app",
    status: "partial",
    equivalent: "Native Firebase SDKs / platform notification services",
    reason: "Firebase app initialization and platform service configuration must be reimplemented per platform.",
    source: "https://firebase.google.com/docs/android/setup",
    blocking: true,
  },
  {
    target: "native",
    dependency: "react-native-fs",
    status: "partial",
    equivalent: "Offline file storage via iOS FileManager / Android app storage",
    reason: "File-system and offline storage APIs differ between iOS and Android and must be rewritten per platform.",
    source: "https://developer.apple.com/documentation/foundation/filemanager",
    blocking: true,
  },
  {
    target: "native",
    dependency: "react-native-reanimated",
    status: "partial",
    equivalent: "Native animation APIs (Core Animation on iOS / Android animators)",
    reason: "Animation pipelines and worklet behavior are React Native-specific and need platform-native animation rewrites.",
    source: "https://docs.swmansion.com/react-native-reanimated/docs/fundamentals/architecture",
    blocking: true,
  },
];

export function compatibilityRuleFor(
  targetId: string | null,
  dependencyName: string,
): DependencyCompatibilityRule | null {
  if (!targetId) return null;
  const normalized = dependencyName.toLowerCase();
  return (
    DEPENDENCY_COMPATIBILITY_RULES.find(
      (rule) => rule.target === targetId && (rule.dependency === normalized || normalized.startsWith(`${rule.dependency}/`) || normalized.startsWith(`${rule.dependency}@`)),
    ) ?? null
  );
}

export function isKnownNativeDependency(name: string): boolean {
  const normalized = name.toLowerCase();
  return (
    DEPENDENCY_COMPATIBILITY_RULES.some((rule) => rule.native && rule.dependency === normalized) ||
    /^(node-gyp|node-pre-gyp|nan|node-addon-api|ffi-napi|koffi|ref-napi|bindings)$/.test(normalized) ||
    /(?:^|\/)(?:better-sqlite3|sqlite3|node-pty|serialport|sharp|canvas|bcrypt|sqlite)$/.test(normalized)
  );
}

