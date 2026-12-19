#!/usr/bin/env node
// mock-detector:self  (bu isaret aracin kendi kopyalarini taramadan cikarir)
/**
 * mock-detector v2 — "yazilmis ama baglanmamis" kodu bulur.
 *
 * NEDEN VAR:
 * Modeller cogu zaman calisir GORUNEN ama hicbir seye bagli OLMAYAN kod uretir.
 * Sabit sifir donduren dashboard, onClick'i olmayan dugme, hic cagrilmayan
 * fonksiyon, hicbir yerden istek gitmeyen API ucu. Bunlarin hepsinin
 * taranabilir bir imzasi var — bu script o imzalari arar.
 *
 * v2'DE NE DEGISTI (v1'in kacirdiklari / yanlis alarm verdikleri):
 *  - Yorum ve string'ler ayristiriliyor. Yorumda adi gecen fonksiyon artik "kullaniliyor"
 *    sayilmiyor; placeholder="..." attribute'u mock isareti sanilmiyor.
 *  - Test / story / __mocks__ dosyalari taranmiyor (en buyuk yanlis alarm kaynagiydi),
 *    ama "sadece testte kullanilan, uygulamaya baglanmamis" kod ayrica raporlaniyor.
 *  - Import grafigi: hicbir yerden import edilmeyen dosya = mount edilmemis bilesen.
 *    tsconfig paths (@/...), monorepo paketleri, import.meta.glob destekleniyor.
 *  - Import edilip hic kullanilmayan semboller, sadece barrel'da kalan re-export'lar.
 *  - <Button> (shadcn vb.) da kontrol ediliyor; form icindeki dugme (varsayilan submit),
 *    DialogTrigger asChild / Link sarmalari, onClick'li ebeveyn dogru ele aliniyor.
 *  - Bos handler: onClick={() => {}}, onClick={() => console.log(...)}, alert("yakinda").
 *  - onSubmit'i ve action'i olmayan form; href="#" olu link.
 *  - Govde analizi artik cok satirli, tip imzali fonksiyonlarda, ok fonksiyonlarinda,
 *    sinif metotlarinda calisiyor. Ek desenler: {success:true}, Promise.resolve([]),
 *    throw "not implemented", sadece console.log.
 *  - Yutulan hata: catch {}, .catch(() => {}), catch { return [] } (dashboard'un 0 gostermesinin
 *    en sik sebebi: istek patliyor, hata sessizce bos veriye donuyor).
 *  - Donmus state: setter'i hic cagrilmayan useState.
 *  - Elle yazilmis kayit dizileri, simule gecikme (setTimeout'lu Promise), Math.random verisi.
 *  - API uclari: dinamik segment ([id] -> `${id}`), pages/api, Express/Hono rotalari.
 *  - Kodda okunan ama hicbir .env dosyasinda tanimli olmayan ortam degiskenleri.
 *  - Satir/dosya bazli bastirma, --strict (CI), --md rapor, en supheli dosyalar listesi.
 *
 * KULLANIM:
 *   node mock-detector.mjs [proje-dizini] [--json|--md] [--min=orta] [--strict]
 *   node mock-detector.mjs --help
 *
 * Hicbir seyi DEGISTIRMEZ. Sadece okur ve raporlar.
 * Cikti bir SUPHE listesidir, kanit degil — her bulguyu acip dogrula.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/* ================================================================ */
/*  ARGUMANLAR                                                      */
/* ================================================================ */
const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const opt = (n, d) => {
  const a = argv.find((x) => x.startsWith('--' + n + '='));
  return a ? a.slice(n.length + 3) : d;
};

const HELP = `
mock-detector v2 — yazilmis ama baglanmamis kodu bulur

  node mock-detector.mjs [dizin] [secenekler]

  --json              makineyle okunur cikti
  --md                markdown rapor (issue'ya / bir AI'a yapistirmak icin)
  --min=orta          sadece bu seviye ve ustu (yuksek | orta | dusuk)
  --only=a,b          sadece bu turler (ornek: --only=islevsiz-dugme,bos-handler)
  --limit=N           tur basina gosterilecek bulgu (varsayilan 25); --all hepsi
  --include-tests     test / story / mock dosyalarini da tara
  --entry=a.ts,b.ts   giris noktasi elle ekle (yetim dosya analizi icin)
  --strict            yuksek bulgu varsa exit 1 (CI / pre-commit icin)
  --baseline=FILE     bu dosyada tanimli (kabul edilmis) bulgular yeni sayilmaz; sadece YENI bulgular strict'te exit 1 yapar
  --write-baseline    mevcut bulgulari .mockdetector-baseline.json'a yazar (bilineni kabul et), exit 0
  --sarif=FILE        bulgulari SARIF 2.1.0 olarak yaz (GitHub Code Scanning / VS Code)
  --summary           JSON ozetinde tur bazli kirilim (byKind) ekler

Bastirma:
  // mock-detector-ignore          o satir (veya hemen alt satir) atlanir
  // mock-detector-ignore-file     tum dosya atlanir
  .mockdetectorignore             proje kokunde, satir basina bir glob
`;
if (flag('help') || flag('h')) { console.log(HELP); process.exit(0); }

const ROOT = path.resolve(argv.find((a) => !a.startsWith('--')) || '.');
const AS_JSON = flag('json');
const AS_MD = flag('md');
const STRICT = flag('strict');
const INCLUDE_TESTS = flag('include-tests');
const LIMIT = flag('all') ? Infinity : Math.max(1, Number(opt('limit', 25)) || 25);
const SEV = { yuksek: 0, orta: 1, dusuk: 2 };
const MIN = opt('min', 'dusuk');
if (!(MIN in SEV)) { console.error('--min yuksek | orta | dusuk olmali'); process.exit(2); }
const ONLY = opt('only', '').split(',').map((s) => s.trim()).filter(Boolean);
const EXTRA_ENTRIES = opt('entry', '').split(',').map((s) => s.trim()).filter(Boolean);
const BASELINE_PATH = opt('baseline', '');
const WRITE_BASELINE = flag('write-baseline');
const SARIF_PATH = opt('sarif', '');
const WITH_SUMMARY = flag('summary');
const DEFAULT_BASELINE = path.join(ROOT, '.mockdetector-baseline.json');

const SELF_MARK = 'mock-detector' + ':self';
const IGNORE_MARK = 'mock-detector-ignore';

/* ================================================================ */
/*  SOZCUK AYRISTIRICI                                              */
/*  Her dosyanin 3 hali uretilir, hepsi AYNI uzunlukta (indeksler   */
/*  ortak):                                                         */
/*    code — yorumlar bosluk, gerisi aynen                          */
/*    com  — sadece yorumlar, gerisi bosluk                         */
/*    bare — yorumlar ve string icerikleri bosluk (yapi taramasi)   */
/* ================================================================ */
function lex(src) {
  const n = src.length;
  const code = new Array(n), com = new Array(n), bare = new Array(n);
  let i = 0, prevSig = '', depth = 0;
  const tpl = [];
  const put = (k, c, isCom = false, isStr = false) => {
    const nl = c === '\n';
    code[k] = isCom ? (nl ? '\n' : ' ') : c;
    com[k] = isCom ? c : (nl ? '\n' : ' ');
    bare[k] = isCom || isStr ? (nl ? '\n' : ' ') : c;
  };
  const REGEX_PREV = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '~', '^', '>']);
  const isRegexStart = () => {
    const d = src[i + 1];
    if (d === '>' && prevSig !== '(' && prevSig !== ',' && prevSig !== '=') return false; // JSX "/>"
    if (REGEX_PREV.has(prevSig)) return true;
    if (/[\w$]/.test(prevSig)) {
      let k = i - 1;
      while (k >= 0 && /\s/.test(src[k])) k--;
      const e = k;
      while (k >= 0 && /[\w$]/.test(src[k])) k--;
      return /^(return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/.test(src.slice(k + 1, e + 1));
    }
    return false;
  };
  const readTemplate = () => {
    while (i < n) {
      const c = src[i];
      if (c === '\\') { put(i, c, false, true); if (i + 1 < n) put(i + 1, src[i + 1], false, true); i += 2; continue; }
      if (c === '`') { put(i, c); i++; prevSig = '`'; return; }
      if (c === '$' && src[i + 1] === '{') { put(i, '$'); put(i + 1, '{'); i += 2; tpl.push(depth); depth++; prevSig = '{'; return; }
      put(i, c, false, true); i++;
    }
  };
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') { put(i, src[i], true); i++; } continue; }
    if (c === '/' && d === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? n : end + 2;
      for (; i < stop; i++) put(i, src[i], true);
      continue;
    }
    if (c === '"' || c === "'") {
      put(i, c); i++;
      while (i < n && src[i] !== c && src[i] !== '\n') {
        if (src[i] === '\\' && i + 1 < n && src[i + 1] !== '\n') { put(i, src[i], false, true); put(i + 1, src[i + 1], false, true); i += 2; continue; }
        put(i, src[i], false, true); i++;
      }
      if (i < n && src[i] === c) { put(i, c); i++; }
      prevSig = c;
      continue;
    }
    if (c === '`') { put(i, c); i++; readTemplate(); continue; }
    if (c === '/' && isRegexStart()) {
      put(i, c); i++;
      let inClass = false;
      while (i < n && src[i] !== '\n') {
        const ch = src[i];
        if (ch === '\\') { put(i, ch); if (i + 1 < n && src[i + 1] !== '\n') put(i + 1, src[i + 1]); i += 2; continue; }
        if (ch === '[') inClass = true;
        else if (ch === ']') inClass = false;
        else if (ch === '/' && !inClass) break;
        put(i, ch); i++;
      }
      if (i < n && src[i] === '/') { put(i, '/'); i++; }
      prevSig = ')';
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (tpl.length && depth === tpl[tpl.length - 1]) { tpl.pop(); put(i, c); i++; readTemplate(); continue; }
    }
    put(i, c);
    if (!/\s/.test(c)) prevSig = c;
    i++;
  }
  return { code: code.join(''), com: com.join(''), bare: bare.join('') };
}

/* ---------- yapi yardimcilari ---------- */
function skipStr(s, k) {
  const q = s[k];
  k++;
  while (k < s.length && s[k] !== q) {
    if (s[k] === '\\') k++;
    else if (q !== '`' && s[k] === '\n') return k;
    k++;
  }
  return k;
}
function matchClose(s, i) {
  const close = { '(': ')', '[': ']', '{': '}' }[s[i]];
  if (!close) return -1;
  let d = 0;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (c === '"' || c === "'" || c === '`') { k = skipStr(s, k); continue; }
    if (c === '(' || c === '[' || c === '{') d++;
    else if (c === ')' || c === ']' || c === '}') { d--; if (d === 0) return c === close ? k : -1; }
  }
  return -1;
}
/* ok fonksiyonu ifade govdesinin sonu */
function exprEnd(b, j) {
  let d = 0;
  for (let k = j; k < b.length; k++) {
    const c = b[k];
    if (c === '"' || c === "'" || c === '`') { k = skipStr(b, k); continue; }
    if (c === '(' || c === '[' || c === '{') d++;
    else if (c === ')' || c === ']' || c === '}') { if (d === 0) return k; d--; }
    else if (d === 0 && (c === ',' || c === ';')) return k;
    else if (d === 0 && c === '\n') {
      const rest = b.slice(k + 1, k + 40).trimStart();
      if (!/^(\.|\?|:|\+|-|\*|\/|&&|\|\||\?\?)/.test(rest)) return k;
    }
  }
  return b.length;
}
/* ")" sonrasi donus tipini atla, govdenin "{" konumunu dondur */
function skipReturnType(b, k) {
  let j = k + 1, expect = true, guard = 0;
  while (j < b.length && guard++ < 300) {
    while (j < b.length && /\s/.test(b[j])) j++;
    const c = b[j];
    if (c === '{') {
      if (expect) { const e = matchClose(b, j); if (e < 0) return -1; j = e + 1; expect = false; continue; }
      return j;
    }
    if (c === '(' || c === '[') { const e = matchClose(b, j); if (e < 0) return -1; j = e + 1; expect = false; continue; }
    if (c === '<') {
      let d = 0;
      for (; j < b.length; j++) {
        if (b[j] === '<') d++;
        else if (b[j] === '>' && b[j - 1] !== '=') { d--; if (d === 0) break; }
      }
      j++; expect = false; continue;
    }
    if (c === '|' || c === '&' || c === ',' || c === '?' || c === ':') { j++; expect = true; continue; }
    if (c === '=' && b[j + 1] === '>') { j += 2; expect = true; continue; }
    if (c === '"' || c === "'" || c === '`') { j = skipStr(b, j) + 1; expect = false; continue; }
    if (c === '.') { j++; continue; }
    const m = /^[A-Za-z_$][\w$]*|^\d+/.exec(b.slice(j, j + 60));
    if (m) { j += m[0].length; expect = /^(is|keyof|typeof|infer|extends|readonly|unique|asserts|new)$/.test(m[0]); continue; }
    return -1;
  }
  return -1;
}
/* ok fonksiyonunda donus tipinden sonra gelen "=>" */
function findArrow(b, k) {
  let d = 0, angle = 0;
  for (let j = k; j < b.length && j < k + 400; j++) {
    const c = b[j];
    if (c === '=' && b[j + 1] === '>' && d === 0 && angle === 0) return j;
    if (c === '(' || c === '[' || c === '{') d++;
    else if (c === ')' || c === ']' || c === '}') { d--; if (d < 0) return -1; }
    else if (c === '<') angle++;
    else if (c === '>' && b[j - 1] !== '=') angle = Math.max(0, angle - 1);
    else if (c === ';' && d === 0) return -1;
  }
  return -1;
}
function splitTop(s) {
  const out = [];
  let d = 0, start = 0;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === '"' || c === "'" || c === '`') { k = skipStr(s, k); continue; }
    if (c === '(' || c === '[' || c === '{') d++;
    else if (c === ')' || c === ']' || c === '}') d--;
    else if (d === 0 && (c === ';' || c === '\n')) { out.push(s.slice(start, k)); start = k + 1; }
  }
  out.push(s.slice(start));
  return out.map((x) => x.trim()).filter(Boolean);
}
function stripParens(e) {
  e = e.trim();
  while (e.startsWith('(') && matchClose(e, 0) === e.length - 1) e = e.slice(1, -1).trim();
  return e;
}

/* ---------- govde siniflandirici ---------- */
const CONST_RE = /^(?:true|false|null|undefined|void 0|\[\s*\]|\{\s*\}|0|""|''|``)$/;
const YAKINDA_RE = /yak[ıi]nda|coming soon|not implemented|unimplemented|not yet implemented|\btodo\b|hen[uü]z|eklenecek|under construction|work in progress/i;

function classifyExpr(e) {
  e = stripParens(e.replace(/;\s*$/, ''));
  if (!e) return null;
  if (CONST_RE.test(e)) return { k: 'sabit', v: e };
  const pr = /^(?:await\s+)?Promise\.resolve\(\s*([\s\S]*?)\s*\)$/.exec(e);
  if (pr && (pr[1] === '' || CONST_RE.test(pr[1]))) return { k: 'sabit', v: e };
  if (/^\{\s*(?:success|ok)\s*:\s*true\s*,?\s*\}$/.test(e)) return { k: 'sahte-basari', v: e };
  if (/^console\.\w+\([\s\S]*\)$/.test(e) && splitTop(e).length === 1) return { k: 'sadece-log' };
  if (/^(?:window\.)?alert\(|^toast(?:\.\w+)?\(/.test(e) && YAKINDA_RE.test(e)) return { k: 'yakinda' };
  if (/^\w+\.preventDefault\(\)$/.test(e)) return { k: 'sadece-preventDefault' };
  return null;
}
function classifyBlock(body) {
  const st = splitTop(body);
  if (!st.length) return { k: 'bos' };
  if (st.every((x) => /^(console\.\w+\(|debugger\b)/.test(x))) return { k: 'sadece-log' };
  if (st.length === 1) {
    const s = st[0];
    if (/^return\b/.test(s)) {
      const r = s.slice(6).trim().replace(/;$/, '');
      return r ? classifyExpr(r) : { k: 'bos' };
    }
    if (/^throw\s+new\s+\w*Error\s*\(/.test(s) && YAKINDA_RE.test(s)) return { k: 'uygulanmamis' };
    const x = classifyExpr(s);
    if (x && (x.k === 'yakinda' || x.k === 'sadece-preventDefault')) return x;
  }
  if (st.length === 2 && /^\w+\.preventDefault\(\)/.test(st[0])) {
    const x = classifyExpr(st[1]);
    if (x && (x.k === 'sadece-log' || x.k === 'yakinda')) return x;
    if (/^return\b/.test(st[1]) && !st[1].slice(6).trim()) return { k: 'sadece-preventDefault' };
  }
  return null;
}
/* bir fonksiyon literalinin (handler / .catch argumani) govdesini cikar */
function fnBody(s) {
  s = s.trim().replace(/^async\s+/, '');
  let rest;
  if (/^function\b/.test(s)) {
    const p = s.indexOf('(');
    if (p < 0) return null;
    const q = matchClose(s, p);
    if (q < 0) return null;
    rest = s.slice(q + 1).trim();
    if (!rest.startsWith('{')) return null;
    const e = matchClose(rest, 0);
    return { block: true, body: rest.slice(1, e < 0 ? rest.length : e) };
  }
  if (s.startsWith('(')) {
    const q = matchClose(s, 0);
    if (q < 0) return null;
    rest = s.slice(q + 1).trim();
    if (rest.startsWith(':')) { const a = rest.indexOf('=>'); if (a < 0) return null; rest = rest.slice(a); }
  } else {
    const m = /^[A-Za-z_$][\w$.]*/.exec(s);
    if (!m) return null;
    rest = s.slice(m[0].length).trim();
    if (!rest.startsWith('=>')) return rest ? null : { ident: m[0] };
  }
  if (!rest.startsWith('=>')) return null;
  rest = rest.slice(2).trim();
  if (rest.startsWith('{')) { const q = matchClose(rest, 0); return { block: true, body: rest.slice(1, q < 0 ? rest.length : q) }; }
  return { block: false, body: rest };
}
function classifyFn(fb) {
  if (!fb) return null;
  if (fb.ident) return /^(noop|undefined|null|_noop|NOOP)$/.test(fb.ident) ? { k: 'bos' } : null;
  return fb.block ? classifyBlock(fb.body) : classifyExpr(fb.body);
}
const STUB_TEXT = {
  bos: 'govdesi bos',
  sabit: (v) => 'hep ' + v + ' donduruyor',
  'sahte-basari': 'hicbir is yapmadan {success:true} donduruyor',
  uygulanmamis: '"not implemented" hatasi firlatiyor',
  'sadece-log': 'sadece console.log atiyor',
  yakinda: '"yakinda" uyarisi gosteriyor',
  'sadece-preventDefault': 'sadece preventDefault — veri islenmiyor',
};
const stubText = (c) => (typeof STUB_TEXT[c.k] === 'function' ? STUB_TEXT[c.k](c.v) : STUB_TEXT[c.k]);

/* ================================================================ */
/*  DOSYALARI TOPLA                                                 */
/* ================================================================ */
const SKIP_DIRS = new Set([
  'node_modules', '.git', '.next', 'dist', 'build', 'out', 'coverage', '.turbo', '.cache',
  'vendor', '__pycache__', '.venv', 'android', 'ios', '.expo', '.svelte-kit', '.nuxt',
  '.output', '.vercel', '.netlify', 'storybook-static', 'generated', '__generated__', 'tmp', 'temp',
]);
const CODE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts']);
const EXTS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts'];
const TEST_RE = /(^|\/)(__tests__|__mocks__|__fixtures__|__snapshots__|tests?|e2e|cypress|playwright|fixtures?|mocks?|stories|storybook)\/|\.(test|spec|stories|story|e2e|cy|fixture|mock)\.[mc]?[jt]sx?$|(^|\/)(vitest|jest|playwright|cypress)\.(config|setup)[\w.-]*$|(^|\/)setupTests\.[jt]sx?$/;
// Test/fixture/check/bench harness betikleri: beklenen stub, catch ve bekleme yardimcilari uretim hatasi sayilmaz.
const HARNESS_PATH_RE = /(?:^|\/)(?:tests?|__tests__|__mocks__|__fixtures__|fixtures?|specs?|bench(?:marks?)?)\/|(?:^|\/)(?:check-|bench-|benchmark-)[^/]*\.[mc]?[jt]sx?$|(?:^|\/)(?:run|record)-[^/]*(?:evidence|soak|adversarial|check|test)[^/]*\.[mc]?[jt]sx?$|(?:^|\/)[^/]*\.(?:test|spec|bench)\.[mc]?[jt]sx?$|(?:^|\/)(?:render-fixture|stub-catalog)[^/]*\.[mc]?[jt]sx?$/i;
const isHarnessPath = (rel) => TEST_RE.test(rel) || HARNESS_PATH_RE.test(rel);

const relOf = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');

function globRe(g, anchored) {
  const s = g.replace(/^\.?\//, '').replace(/\/$/, '/**');
  let re = '';
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === '*') {
      if (s[k + 1] === '*') { re += '.*'; k++; if (s[k + 1] === '/') k++; } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else if (c === '{') {
      const e = s.indexOf('}', k);
      if (e > k) { re += '(?:' + s.slice(k + 1, e).split(',').map((x) => x.replace(/[.+^$()|[\]\\]/g, '\\$&')).join('|') + ')'; k = e; }
      else re += '\\{';
    } else re += c.replace(/[.+^$()|[\]\\}]/g, '\\$&');
  }
  return new RegExp((anchored ? '^' : '(^|/)') + re + '($|/)');
}
let IGNORE = [];
try {
  IGNORE = fs.readFileSync(path.join(ROOT, '.mockdetectorignore'), 'utf8')
    .split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#')).map((g) => globRe(g, false));
} catch { /* yok */ }
const ignored = (r) => IGNORE.some((re) => re.test(r));

const codeFiles = [], pkgFiles = [], htmlFiles = [], tsconfigFiles = [], envFiles = [], wranglerFiles = [];
(function walk(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name.startsWith('.') || SKIP_DIRS.has(e.name) || ignored(relOf(full))) continue;
      walk(full);
    } else if (e.isFile()) {
      const name = e.name;
      if (/^\.env(\..+)?$|^\.dev\.vars(\..+)?$/.test(name)) { envFiles.push(full); continue; }
      if (name.startsWith('.') || ignored(relOf(full))) continue;
      if (name === 'package.json') pkgFiles.push(full);
      else if (/^[jt]sconfig(\.[\w-]+)?\.json$/.test(name)) tsconfigFiles.push(full);
      else if (/^wrangler\.(toml|jsonc?)$/.test(name)) wranglerFiles.push(full);
      else if (name.endsWith('.html')) htmlFiles.push(full);
      else if (CODE_EXT.has(path.extname(name)) && !/\.min\.[cm]?js$/.test(name) && !/\.d\.[mc]?ts$/.test(name)) codeFiles.push(full);
    }
  }
})(ROOT);

const recs = [];
for (const abs of codeFiles) {
  let raw;
  try {
    if (fs.statSync(abs).size > 1_000_000) continue;
    raw = fs.readFileSync(abs, 'utf8').replace(/\r\n?/g, '\n');
  } catch { continue; }
  if (raw.includes(SELF_MARK)) continue;
  const r = relOf(abs);
  const { code, com, bare } = lex(raw);
  const lineStarts = [0];
  for (let k = 0; k < raw.length; k++) if (raw[k] === '\n') lineStarts.push(k + 1);
  recs.push({
    abs, rel: r, raw, code, com, bare, lineStarts, rawLines: raw.split('\n'),
    isTest: TEST_RE.test(r),
    isJsx: /\.[jt]sx$/.test(abs),
    generated: /@generated|auto-?generated|do not edit/i.test(raw.slice(0, 600)),
    ignoreFile: raw.includes(IGNORE_MARK + '-file'),
    importers: new Set(), imports: new Set(), specs: [], exports: [],
  });
}
const byAbs = new Map(recs.map((r) => [r.abs, r]));
const checked = recs.filter((r) => (INCLUDE_TESTS || !r.isTest) && !r.generated && !r.ignoreFile);

/* ================================================================ */
/*  BULGU KAYDI                                                     */
/* ================================================================ */
const findings = [];
const seen = new Set();
function lineAt(r, idx) {
  const a = r.lineStarts;
  let lo = 0, hi = a.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (a[mid] <= idx) lo = mid; else hi = mid - 1; }
  return lo + 1;
}
function add(sev, kind, r, idx, detail, opts = {}) {
  if (SEV[sev] > SEV[MIN]) return;
  if (ONLY.length && !ONLY.includes(kind)) return;
  const line = opts.line ?? lineAt(r, idx);
  const cur = r.rawLines[line - 1] || '', prev = r.rawLines[line - 2] || '';
  if (cur.includes(IGNORE_MARK) || prev.includes(IGNORE_MARK)) return;
  detail = String(detail).replace(/\s+/g, ' ').trim().slice(0, 140);
  const key = r.rel + ':' + line + ':' + kind + ':' + detail;
  if (seen.has(key)) return;
  seen.add(key);
  // Stabil parmak izi: dosya yolu + tur (satir ve detay metni dahil DEGIL) —
  // satir kaymasi ya da metin duzeltmesi bilinen bulguyu "yeni" yapmaz.
  const id = fingerprint(r.rel, kind);
  findings.push({ severity: sev, kind, file: r.rel, line, detail, id });
}

/** Satir/detaydan bagimsiz saglam kimlik (baseline + SARIF fingerprint icin). */
function fingerprint(file, kind) {
  return crypto.createHash('sha1').update(file + '\u0000' + kind).digest('hex').slice(0, 16);
}

/** Baseline: {ids:[...]} ya da dizi biçimi; bozuk dosya yok sayilir (fail-open degil, bos kabul). */
function readBaseline(file) {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    const ids = Array.isArray(j) ? j : Array.isArray(j.ids) ? j.ids : [];
    return new Set(ids.filter((x) => typeof x === 'string'));
  } catch { return new Set(); }
}

/* ================================================================ */
/*  PAKETLER, TSCONFIG, IMPORT COZUMLEME                            */
/* ================================================================ */
function readJsonLoose(f) {
  try { return JSON.parse(lex(fs.readFileSync(f, 'utf8')).code.replace(/,(\s*[}\]])/g, '$1')); } catch { return null; }
}
const pkgs = [];
for (const f of pkgFiles) { const j = readJsonLoose(f); if (j) pkgs.push({ dir: path.dirname(f), json: j }); }
const allDeps = new Set();
for (const p of pkgs) for (const k of ['dependencies', 'devDependencies', 'peerDependencies']) Object.keys(p.json[k] || {}).forEach((d) => allDeps.add(d));
const HAS_NEXT = allDeps.has('next');
const HAS_EXPO_ROUTER = allDeps.has('expo-router');
const HAS_REMIX = [...allDeps].some((d) => d.startsWith('@remix-run/') || d === '@react-router/dev');

function nearestPkgDir(abs) {
  let best = null;
  for (const p of pkgs) if (abs.startsWith(p.dir + path.sep) && (!best || p.dir.length > best.length)) best = p.dir;
  return best || ROOT;
}
function loadTs(f, seenSet = new Set()) {
  if (seenSet.has(f)) return {};
  seenSet.add(f);
  const j = readJsonLoose(f);
  if (!j) return {};
  let out = {};
  for (const e of [].concat(j.extends || [])) {
    if (typeof e === 'string' && e.startsWith('.')) {
      let p = path.resolve(path.dirname(f), e);
      if (!p.endsWith('.json')) p += '.json';
      out = { ...out, ...loadTs(p, seenSet) };
    }
  }
  const co = j.compilerOptions || {};
  if (co.baseUrl) out.baseUrl = path.resolve(path.dirname(f), co.baseUrl);
  if (co.paths) { out.paths = Object.entries(co.paths); out.pathsBase = out.baseUrl || path.dirname(f); }
  return out;
}
const tsconfigs = tsconfigFiles.map((f) => ({ dir: path.dirname(f), ...loadTs(f) })).filter((c) => c.paths || c.baseUrl);
const aliasPrefixes = new Set();
for (const c of tsconfigs) for (const [pat] of c.paths || []) aliasPrefixes.add(pat.split('*')[0]);
const wsPkgs = pkgs.filter((p) => typeof p.json.name === 'string').map((p) => ({ name: p.json.name, dir: p.dir }));

function tryResolve(base) {
  const cands = [base];
  for (const e of EXTS) cands.push(base + e);
  for (const e of EXTS) cands.push(path.join(base, 'index' + e));
  const ext = path.extname(base);
  if (['.js', '.jsx', '.mjs', '.cjs'].includes(ext)) {
    const b = base.slice(0, -ext.length);
    for (const e of ['.ts', '.tsx', '.mts', '.cts']) cands.push(b + e);
  }
  for (const c of cands) if (byAbs.has(c)) return byAbs.get(c);
  return null;
}
function resolveSpec(spec, fromAbs) {
  spec = spec.split('?')[0];
  if (spec.startsWith('.')) return tryResolve(path.resolve(path.dirname(fromAbs), spec));
  if (spec.startsWith('/')) return tryResolve(path.join(nearestPkgDir(fromAbs), spec));
  const cfgs = tsconfigs.filter((c) => fromAbs.startsWith(c.dir + path.sep)).sort((a, b) => b.dir.length - a.dir.length);
  for (const cfg of cfgs) {
    for (const [pat, targets] of cfg.paths || []) {
      const star = pat.indexOf('*');
      let rest = null;
      if (star < 0) { if (spec === pat) rest = ''; }
      else {
        const pre = pat.slice(0, star), post = pat.slice(star + 1);
        if (spec.startsWith(pre) && spec.endsWith(post) && spec.length >= pre.length + post.length) rest = spec.slice(pre.length, spec.length - post.length);
      }
      if (rest === null) continue;
      for (const t of targets) { const r = tryResolve(path.resolve(cfg.pathsBase, t.replace('*', rest))); if (r) return r; }
    }
    if (cfg.baseUrl) { const r = tryResolve(path.resolve(cfg.baseUrl, spec)); if (r) return r; }
  }
  const al = /^[@~#]\/(.*)$/.exec(spec);
  if (al) {
    const root = nearestPkgDir(fromAbs);
    for (const d of ['src', '.', 'app']) { const r = tryResolve(path.resolve(root, d, al[1])); if (r) return r; }
  }
  for (const w of wsPkgs) {
    if (spec === w.name) return tryResolve(path.join(w.dir, 'src', 'index')) || tryResolve(path.join(w.dir, 'index'));
    if (spec.startsWith(w.name + '/')) {
      const rest = spec.slice(w.name.length + 1);
      return tryResolve(path.join(w.dir, rest)) || tryResolve(path.join(w.dir, 'src', rest));
    }
  }
  return null;
}
const looksLocal = (s) => /^(\.|\/|[@~#]\/)/.test(s) || [...aliasPrefixes].some((p) => p && s.startsWith(p));
const specStem = (s) => {
  const seg = s.split('?')[0].split('/').filter(Boolean);
  let last = (seg.pop() || '').replace(/\.[mc]?[jt]sx?$/, '');
  if (last === 'index') last = seg.pop() || '';
  return last;
};
const fileStem = (r) => {
  const b = path.basename(r.abs).replace(/\.[^.]+$/, '');
  return b === 'index' ? path.basename(path.dirname(r.abs)) : b;
};

const IMPORT_SPEC_RE = /(?:\bimport\s+(?:type\s+)?(?:[\w$*\s{},]+?\s+from\s*)?|\bexport\s+(?:type\s+)?(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s*from\s*|\brequire\s*\(\s*|\bimport\s*\(\s*|\b(?:jest|vi)\.mock\s*\(\s*|\bnew\s+URL\s*\(\s*)(['"`])([^'"`\n]+)\1/g;
const unresolvedStems = new Set();
for (const r of recs) {
  for (const m of r.code.matchAll(IMPORT_SPEC_RE)) {
    const spec = m[2];
    const s = { spec, idx: m.index, target: null };
    r.specs.push(s);
    if (spec.includes('${')) continue;
    const t = resolveSpec(spec, r.abs);
    s.target = t;
    if (t && t !== r) { t.importers.add(r); r.imports.add(t); }
    else if (!t && looksLocal(spec)) unresolvedStems.add(specStem(spec));
  }
  // import.meta.glob('./modules/*.ts') ve require.context ile toplu yuklenenler
  for (const m of r.code.matchAll(/import\.meta\.glob(?:Eager)?\s*(?:<[^>]*>)?\s*\(\s*(\[[^\]]*\]|(['"`])[^'"`]+\2)/g)) {
    for (const g of m[1].match(/(['"`])([^'"`]+)\1/g) || []) {
      const pat = g.slice(1, -1);
      if (pat.startsWith('!')) continue;
      const baseDir = pat.startsWith('/') ? nearestPkgDir(r.abs) : path.dirname(r.abs);
      const re = globRe(relOf(path.resolve(baseDir, pat.replace(/^\//, ''))), true);
      for (const t of recs) if (t !== r && re.test(t.rel)) { t.importers.add(r); r.imports.add(t); }
    }
  }
  for (const m of r.code.matchAll(/require\.context\s*\(\s*(['"`])([^'"`]+)\1/g)) {
    const d = relOf(path.resolve(path.dirname(r.abs), m[2]));
    for (const t of recs) if (t !== r && t.rel.startsWith(d + '/')) { t.importers.add(r); r.imports.add(t); }
  }
}

/* ---------- giris noktalari ---------- */
const entrySet = new Set();
const markEntry = (abs) => { const t = tryResolve(abs); if (t) entrySet.add(t); };
const ENTRY_RE = [
  /(^|\/)(middleware|instrumentation|instrumentation-client|proxy)\.[mc]?[jt]s$/,
  /(^|\/)[^/]+\.config\.[mc]?[jt]sx?$/,
  /(^|\/)(scripts|bin|tools|seeds?|migrations?|cron|jobs)\//,
  /(^|\/)(prisma|drizzle)\/[^/]+\.[mc]?[jt]s$/,
  /(^|\/)(supabase|netlify|firebase)\/functions\//, /^functions\//, /^api\//,
  /(^|\/)(sw|service-worker|serviceWorker)\.[mc]?[jt]s$/, /\.worker\.[mc]?[jt]s$/,
  /(^|\/)(electron|preload|background|content-script|popup|options)\.[mc]?[jt]sx?$/,
  /(^|\/)src\/routes\//,
];
function isEntryPath(r) {
  if (HAS_NEXT && /(^|\/)app\/(?:.*\/)?(?:page|layout|loading|error|global-error|not-found|template|default|route|opengraph-image|twitter-image|icon|apple-icon|sitemap|robots|manifest|forbidden|unauthorized)\.[mc]?[jt]sx?$/.test(r)) return true;
  if (HAS_NEXT && /(^|\/)pages\//.test(r)) return true;
  if (HAS_EXPO_ROUTER && /(^|\/)app\//.test(r)) return true;
  if (HAS_REMIX && /(^|\/)app\/(routes\/|root\.|entry\.)/.test(r)) return true;
  return ENTRY_RE.some((re) => re.test(r));
}
for (const p of pkgs) {
  const j = p.json, strs = [];
  const collect = (v) => { if (typeof v === 'string') strs.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(collect); };
  [j.main, j.module, j.browser, j.bin, j.exports, j['react-native'], j.source].forEach(collect);
  for (const s of strs) {
    if (!/\.[mc]?[jt]sx?$|^\.\/|^[\w-]+$/.test(s)) continue;
    markEntry(path.resolve(p.dir, s));
    markEntry(path.resolve(p.dir, s.replace(/^\.?\/?(dist|build|lib|out|esm|cjs|es)\//, 'src/').replace(/\.d\.[mc]?ts$|\.[mc]?[jt]sx?$/, '')));
  }
  for (const sc of Object.values(j.scripts || {})) for (const m of String(sc).matchAll(/[\w@./-]+\.[mc]?[jt]sx?\b/g)) markEntry(path.resolve(p.dir, m[0]));
  for (const b of ['index', 'main', 'server', 'app', 'App', 'cli', 'worker', 'src/index', 'src/main', 'src/server', 'src/app', 'src/cli', 'src/worker', 'src/entry']) markEntry(path.resolve(p.dir, b));
}
for (const h of htmlFiles) {
  let t = '';
  try { t = fs.readFileSync(h, 'utf8'); } catch { continue; }
  for (const m of t.matchAll(/<script[^>]*\ssrc=["']([^"']+)["']/g)) {
    if (/^(https?:)?\/\//.test(m[1])) continue;
    const rel = m[1].replace(/^\//, '');
    markEntry(path.resolve(path.dirname(h), rel));
    // "/src/main.tsx" gibi koke gore (Vite) yollar paket kokune gore cozulur, html'in dizinine gore degil
    if (m[1].startsWith('/')) markEntry(path.resolve(nearestPkgDir(h), rel));
  }
}
for (const w of wranglerFiles) {
  try { const m = /["']?main["']?\s*[=:]\s*["']([^"']+)["']/.exec(fs.readFileSync(w, 'utf8')); if (m) markEntry(path.resolve(path.dirname(w), m[1])); } catch { /* */ }
}
for (const e of EXTRA_ENTRIES) markEntry(path.resolve(ROOT, e));
for (const r of recs) if (isEntryPath(r.rel)) entrySet.add(r);

/* ---------- paket public API'si (olu-ihracat istisnasi) ---------- */
const REEXPORT_FROM_RE = /\bexport\s+(?:type\s+)?(\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s*from\s*(['"])([^'"]+)\2/g;
function packagePublicEntries(pkg) {
  const j = pkg.json, out = new Set(), strs = [];
  const collect = (v) => { if (typeof v === 'string') strs.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(collect); };
  [j.main, j.module, j.browser, j.types, j.exports, j.bin, j.source].forEach(collect);
  for (const s of strs) {
    if (typeof s !== 'string') continue;
    for (const cand of [s, s.replace(/^\.?\/?(dist|build|lib|out|esm|cjs|es)\//, 'src/').replace(/\.d\.[mc]?ts$|\.[mc]?[jt]sx?$/, '')]) {
      const abs = path.resolve(pkg.dir, cand);
      const t = byAbs.get(abs) || tryResolve(abs);
      if (t) out.add(t);
    }
  }
  return out;
}
const publicRoots = new Set();
for (const p of pkgs) for (const t of packagePublicEntries(p)) publicRoots.add(t);
for (const r of recs) {
  if (!/(?:^|\/)index\.[mc]?[jt]sx?$/.test(r.rel)) continue;
  REEXPORT_FROM_RE.lastIndex = 0;
  // Paket kokundeki index dosyalari ve re-export yapan barrel'lar public API'dir.
  if (/^packages\//.test(r.rel) || /(?:^|\/)packages\/[^/]+\//.test(r.rel) || REEXPORT_FROM_RE.test(r.code)) publicRoots.add(r);
}
const fullPublic = new Set(publicRoots);
const namedPublic = new Map();
let publicChanged = true;
while (publicChanged) {
  publicChanged = false;
  for (const r of new Set([...fullPublic, ...namedPublic.keys()])) {
    const namesForFile = fullPublic.has(r) ? null : namedPublic.get(r);
    REEXPORT_FROM_RE.lastIndex = 0;
    for (const m of r.code.matchAll(REEXPORT_FROM_RE)) {
      const clause = m[1], spec = m[3];
      if (spec.includes('${')) continue;
      const t = resolveSpec(spec, r.abs);
      if (!t) continue;
      if (clause.startsWith('*')) {
        if (fullPublic.has(t)) continue;
        if (namesForFile === null) { fullPublic.add(t); publicChanged = true; }
        else {
          const set = namedPublic.get(t) || new Set();
          let ch = false;
          for (const n of namesForFile) if (!set.has(n)) { set.add(n); ch = true; }
          if (ch) { namedPublic.set(t, set); publicChanged = true; }
        }
      } else {
        const inner = clause.slice(1, -1), wanted = [];
        for (const part of inner.split(',')) {
          const p = part.trim().replace(/^type\s+/, '');
          const nm = p.split(/\s+as\s+/)[0].trim();
          if (nm && nm !== 'default' && /^[A-Za-z_$][\w$]*$/.test(nm)) wanted.push(nm);
        }
        const set = namedPublic.get(t) || new Set();
        let ch = false;
        for (const n of wanted) {
          if (namesForFile === null || namesForFile.has(n)) { if (!set.has(n)) { set.add(n); ch = true; } }
        }
        if (ch) { namedPublic.set(t, set); publicChanged = true; }
      }
    }
  }
}

/* ================================================================ */
/*  KULLANIM INDEKSI                                                */
/*  Her dosya icin: normal kullanim / import satirinda / re-export  */
/*  satirinda gecen tanimlayicilar ayri ayri sayilir.               */
/* ================================================================ */
const IMPORT_STMT_RE = /\bimport\s+(?:type\s+)?[\w$*\s{},]+?\s*from\s*['"][^'"\n]*['"]\s*;?/g;
const REEXPORT_RE = /\bexport\s+(?:type\s+)?(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\})\s*from\s*['"][^'"\n]*['"]\s*;?/g;
const VOID_RE = /^[ \t]*void\s+[A-Za-z_$][\w$]*\s*;?[ \t]*$(?!\n\s*\??\.)/gm;
const IDENT_RE = /[A-Za-z_$][\w$]*/g;
function countIdents(s, map) { for (const m of s.matchAll(IDENT_RE)) map.set(m[0], (map.get(m[0]) || 0) + 1); }
for (const r of recs) {
  r.useTok = new Map(); r.impTok = new Map(); r.reTok = new Map();
  let body = r.bare;
  body = body.replace(REEXPORT_RE, (m) => { countIdents(m.replace(/\bfrom\s*['"][^'"]*['"]/, ''), r.reTok); return ' '; });
  body = body.replace(IMPORT_STMT_RE, (m) => { countIdents(m.replace(/\bfrom\s*['"][^'"]*['"]/, ''), r.impTok); return ' '; });
  body = body.replace(VOID_RE, ' ');
  countIdents(body, r.useTok);
}
function usage(name, owner) {
  const u = { prod: 0, test: 0, imp: 0, re: 0, impFiles: [] };
  for (const g of recs) {
    if (g === owner) continue;
    const a = g.useTok.get(name) || 0, i = g.impTok.get(name) || 0, x = g.reTok.get(name) || 0;
    if (g.isTest) u.test += a + i;
    else { u.prod += a; u.imp += i; u.re += x; if (i && !a) u.impFiles.push(g.rel); }
  }
  return u;
}

/** Sahip dosyanin kendi icindeki kullanimi: export listesi ve tek tanim sayilmaz. */
function sameFileUses(r, name) {
  const esc = name.replace(/\$/g, '\\$');
  const re = new RegExp('\\b' + esc + '\\b', 'g');
  let n = (r.bare.match(re) || []).length;
  for (const m of r.bare.matchAll(EXPORT_LIST_RE)) {
    if (new RegExp('\\b' + esc + '\\b').test(m[1])) n--;
  }
  return n;
}

/* exportlari topla */
const EXPORT_DECL_RE = /\bexport\s+(?:declare\s+)?(default\s+)?(?:async\s+)?(function\s*\*?|const|let|var|class|abstract\s+class|interface|type|enum|namespace)\s+([A-Za-z_$][\w$]*)/g;
const EXPORT_LIST_RE = /\bexport\s*(?:type\s*)?\{([^}]*)\}(?!\s*from)/g;
for (const r of recs) {
  for (const m of r.bare.matchAll(EXPORT_DECL_RE)) {
    r.exports.push({ name: m[3], kind: m[2].replace(/\s.*/, ''), idx: m.index, isDefault: !!m[1] });
  }
  for (const m of r.bare.matchAll(EXPORT_LIST_RE)) {
    for (const part of m[1].split(',')) {
      const p = part.trim().replace(/^type\s+/, '');
      if (!p) continue;
      const nm = (p.split(/\s+as\s+/)[1] || p).trim();
      if (nm && nm !== 'default' && /^[A-Za-z_$][\w$]*$/.test(nm)) r.exports.push({ name: nm, kind: 'list', idx: m.index, isDefault: false });
    }
  }
}

/* ================================================================ */
/*  1. YETIM DOSYA (+ gecisli yetim)                                */
/*  Gercek vaka: yukleyici bileseni yazilmis, panele hic            */
/*  baglanmamis. Hicbir yerden import edilmeyen dosya.              */
/* ================================================================ */
const FRAMEWORK_NAMES = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|default|metadata|generateMetadata|generateStaticParams|generateViewport|viewport|middleware|config|dynamic|dynamicParams|revalidate|runtime|preferredRegion|maxDuration|fetchCache|loader|action|handler|meta|links|headers|ErrorBoundary|HydrateFallback|clientLoader|clientAction|shouldRevalidate|getServerSideProps|getStaticProps|getStaticPaths|reportWebVitals|register|onRequestError|unstable_settings)$/;
const reached = new Set();
const queue = [];
const seed = (r) => { if (!reached.has(r)) { reached.add(r); queue.push(r); } };
entrySet.forEach(seed);
const exportsUsedElsewhere = (r) => r.exports.some((e) => { const u = usage(e.name, r); return u.prod > 0 || u.imp > 0; });

for (const r of recs) {
  if (r.isTest || entrySet.has(r)) continue;
  const prodImporters = [...r.importers].filter((i) => !i.isTest);
  if (prodImporters.length) continue;
  // import yolu cozulemediyse yanlis alarm vermeyelim
  if (unresolvedStems.has(fileStem(r)) || exportsUsedElsewhere(r)) { seed(r); continue; }
  r.orphan = r.importers.size ? 'test' : 'yok';
}
while (queue.length) { const r = queue.pop(); for (const t of r.imports) if (!t.isTest) seed(t); }

const prodRecs = recs.filter((r) => !r.isTest);
const transitive = prodRecs.filter((r) => !r.orphan && !reached.has(r) && !entrySet.has(r));
const TRANSITIVE_OK = entrySet.size > 0 && transitive.length <= Math.max(5, prodRecs.length * 0.4);

for (const r of checked) {
  if (r.isTest) continue;
  if (r.orphan === 'yok') {
    add(r.isJsx ? 'yuksek' : 'orta', 'yetim-dosya', r, 0,
      (r.isJsx ? 'bilesen hicbir yerde import/render edilmiyor' : 'modul hicbir yerden import edilmiyor'), { line: 1 });
  } else if (r.orphan === 'test') {
    add('orta', 'yetim-dosya', r, 0, 'sadece testlerden import ediliyor — uygulamaya baglanmamis', { line: 1 });
  } else if (TRANSITIVE_OK && transitive.includes(r)) {
    const by = [...r.importers].filter((i) => !i.isTest).map((i) => i.rel).slice(0, 2).join(', ');
    add('orta', 'yetim-dosya', r, 0, 'sadece yetim dosyalardan import ediliyor (' + by + ')', { line: 1 });
  }
}

/* ================================================================ */
/*  2. OLU IHRACAT + KULLANILMAYAN IMPORT                           */
/*  Gercek vaka: pushReport() yazilmis, 173 rapor Brain'e hic       */
/*  gitmemis.                                                       */
/* ================================================================ */
for (const r of checked) {
  if (entrySet.has(r) || r.orphan) continue; // yetim dosya zaten dosya olarak raporlandi
  if (fullPublic.has(r)) continue; // paket public API'si / barrel export'lari olu degil
  const namedPub = namedPublic.get(r);
  for (const e of r.exports) {
    if (e.isDefault || e.name.length < 2 || FRAMEWORK_NAMES.test(e.name)) continue;
    if (namedPub?.has(e.name)) continue; // bu isim barrel uzerinden disa aciliyor
    const u = usage(e.name, r);
    if (u.prod > 0) continue;
    // Ayni dosyada kullanilan export "sadece testlerde" / "hic kullanilmiyor" degildir.
    if (sameFileUses(r, e.name) > 1) continue;
    const isType = e.kind === 'interface' || e.kind === 'type';
    const label = e.name + (isType ? ' (tip)' : /^[A-Z]/.test(e.name) && r.isJsx ? ' <bilesen>' : '()');
    if (u.imp > 0) {
      add(isType ? 'dusuk' : 'yuksek', 'kullanilmayan-import', r, e.idx,
        label + ' — ' + u.impFiles.slice(0, 2).join(', ') + ' import ediyor ama hic kullanmiyor');
    } else if (u.test > 0) {
      add('orta', 'olu-ihracat', r, e.idx, label + ' — sadece testlerde kullaniliyor, uygulamaya baglanmamis');
    } else if (u.re > 0) {
      add('orta', 'olu-ihracat', r, e.idx, label + ' — sadece barrel/index\'te re-export ediliyor, kimse kullanmiyor');
    } else {
      add(isType ? 'dusuk' : 'orta', 'olu-ihracat', r, e.idx, label + ' — export edilmis, projede hic kullanilmiyor');
    }
  }
}

/* ================================================================ */
/*  3. JSX: ISLEVSIZ DUGME, BOS HANDLER, OLU FORM, OLU LINK          */
/*  Gercek vaka: dashboard cikis dugmesi — basiliyordu, hicbir sey  */
/*  olmuyordu.                                                      */
/* ================================================================ */
function tagEnd(b, i) {
  for (let k = i + 1; k < b.length; k++) {
    const c = b[k];
    if (c === '{') { const e = matchClose(b, k); if (e < 0) return -1; k = e; continue; }
    if (c === '"' || c === "'") { const e = b.indexOf(c, k + 1); if (e < 0) return -1; k = e; continue; }
    if (c === '>') return k;
    if (c === '<') return -1;
  }
  return -1;
}
function parseAttrs(c, b) {
  const attrs = {};
  let spread = false, k = 0;
  while (k < b.length) {
    const ch = b[k];
    if (/\s/.test(ch) || ch === '/') { k++; continue; }
    if (ch === '{') {
      const e = matchClose(b, k);
      if (/^\{\s*\.\.\./.test(b.slice(k, k + 12))) spread = true;
      k = e < 0 ? b.length : e + 1;
      continue;
    }
    const m = /^[A-Za-z_$][\w$:.-]*/.exec(b.slice(k, k + 80));
    if (!m) { k++; continue; }
    const name = m[0];
    k += name.length;
    while (k < b.length && /\s/.test(b[k])) k++;
    if (b[k] === '=') {
      k++;
      while (k < b.length && /\s/.test(b[k])) k++;
      if (b[k] === '"' || b[k] === "'") {
        const e = b.indexOf(b[k], k + 1), end = e < 0 ? b.length - 1 : e;
        attrs[name] = c.slice(k, end + 1); k = end + 1;
      } else if (b[k] === '{') {
        const e = matchClose(b, k), end = e < 0 ? b.length - 1 : e;
        attrs[name] = c.slice(k, end + 1); k = end + 1;
      } else attrs[name] = '';
    } else attrs[name] = true;
  }
  return { attrs, spread };
}
const attrVal = (v) => (typeof v === 'string' ? v.replace(/^\{\s*|\s*\}$/g, '').replace(/^['"`]|['"`]$/g, '').trim() : v);
const WRAPPER_BEFORE = [
  /<(?:Link|a|NavLink|RouterLink|[\w.]*(?:Trigger|Close|Action|Cancel|Link))\b[^<]*>\s*$/,
  /\basChild\b[^<]*>\s*$/,
  /<[\w.]+\b[^<]*\bon(?:Click|Press|PointerDown|MouseDown)\b[^<]*>\s*$/,
];

for (const r of checked) {
  if (!r.isJsx) continue;
  const { code, bare } = r;

  // form araliklari: icindeki tipsiz dugme varsayilan olarak submit'tir
  const formRanges = [];
  for (const m of bare.matchAll(/<(form|Form)\b/g)) {
    const close = bare.indexOf('</' + m[1] + '>', m.index);
    formRanges.push([m.index, close < 0 ? bare.length : close]);
  }
  const inForm = (i) => formRanges.some(([s, e]) => i > s && i < e);

  // OLU FORM
  for (const m of bare.matchAll(/<form\b/g)) {
    const end = tagEnd(bare, m.index);
    if (end < 0) continue;
    const { attrs, spread } = parseAttrs(code.slice(m.index + 5, end), bare.slice(m.index + 5, end));
    if (spread || attrs.onSubmit || attrs.action || attrs.onsubmit) continue;
    add('yuksek', 'olu-form', r, m.index, '<form> — onSubmit de action da yok: submit sayfayi yeniler, veri hicbir yere gitmez');
  }

  // ISLEVSIZ DUGME
  for (const m of bare.matchAll(/<(button|Button|IconButton|LoadingButton)\b/g)) {
    const start = m.index, nameEnd = start + 1 + m[1].length;
    const end = tagEnd(bare, start);
    if (end < 0) continue;
    const { attrs, spread } = parseAttrs(code.slice(nameEnd, end), bare.slice(nameEnd, end));
    if (spread) continue;
    const keys = Object.keys(attrs);
    if (keys.some((k) => /^on[A-Z]/.test(k))) continue;
    if (keys.some((k) => ['asChild', 'as', 'href', 'to', 'form', 'formAction', 'component', 'LinkComponent', 'render'].includes(k))) continue;
    const t = attrs.type === undefined ? null : String(attrVal(attrs.type));
    if (t !== null && t !== 'button') continue; // submit / reset / ifade
    if (t === null && inForm(start)) continue;
    const before = code.slice(Math.max(0, start - 300), start);
    if (WRAPPER_BEFORE.some((re) => re.test(before))) continue;
    const label = code.slice(end + 1, end + 80).split('</')[0].replace(/[{}\s]+/g, ' ').trim().slice(0, 30);
    add('yuksek', 'islevsiz-dugme', r, start, '<' + m[1] + '>' + (label ? ' "' + label + '"' : '') +
      (attrs.disabled === true ? ' — kalici disabled' : '') + ' — onClick yok, submit degil, bir tetikleyicinin icinde degil');
  }

  // OLU LINK
  for (const m of bare.matchAll(/<(a|Link|NavLink)\b/g)) {
    const end = tagEnd(bare, m.index);
    if (end < 0) continue;
    const nameEnd = m.index + 1 + m[1].length;
    const { attrs, spread } = parseAttrs(code.slice(nameEnd, end), bare.slice(nameEnd, end));
    if (spread || Object.keys(attrs).some((k) => /^on[A-Z]/.test(k)) || attrs.href === undefined) continue;
    const h = String(attrVal(attrs.href));
    if (['#', '', 'javascript:void(0)', 'javascript:;', 'javascript:void(0);'].includes(h)) {
      add('orta', 'olu-link', r, m.index, '<' + m[1] + ' href="' + h + '"> — tiklaninca hicbir yere gitmiyor');
    }
  }
}

/* BOS HANDLER — JSX ve TSX/JS'teki tum onXxx={...} atamalari */
for (const r of checked) {
  for (const m of r.bare.matchAll(/\b(on[A-Z]\w*)\s*=\s*\{/g)) {
    const open = m.index + m[0].length - 1;
    const e = matchClose(r.bare, open);
    if (e < 0) continue;
    const inner = r.code.slice(open + 1, e).trim();
    const c = classifyFn(fnBody(inner)) || (/^(undefined|null)$/.test(inner) ? { k: 'bos' } : null);
    if (!c) continue;
    if (c.k === 'sadece-preventDefault' && m[1] !== 'onSubmit') continue;
    add('yuksek', 'bos-handler', r, m.index, m[1] + '={' + inner.replace(/\s+/g, ' ').slice(0, 50) + '} — ' + stubText(c));
  }
}

/* ================================================================ */
/*  4. BOS GOVDE                                                    */
/*  Gercek vaka: requireAdmin() — rol kontrolu yapmadan session     */
/*  donduruyordu. Ve kayit cagrisina gecirilen handler nesneleri:   */
/*    webmcp.commerce({ getCart: () => [], checkout: async () => true }) */
/* ================================================================ */
const FN_DECL_RE = /\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*(?:<[^>()]*>)?\s*\(/g;
const METHOD_RE = /^[ \t]*(?:(?:public|private|protected|static|async|override|get|set)\s+)*([A-Za-z_$][\w$]*)\s*(?:<[^>()]*>)?\s*\(/gm;
const ARROW_RE = /(?:\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?=\s*|(?:^|[,{])[ \t]*([A-Za-z_$][\w$]*)\s*:\s*|^[ \t]*(?:(?:public|private|protected|static|readonly)\s+)*([A-Za-z_$][\w$]*)\s*=\s*)(?:async\s+)?(?=\(|[A-Za-z_$][\w$]*\s*=>)/gm;
const NOT_METHOD = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'with', 'super', 'import', 'typeof', 'await', 'new', 'delete', 'void', 'yield', 'else', 'do', 'try', 'throw', 'constructor', 'require', 'export', 'case']);
const SKIP_STUB_NAME = /^(noop|_+|constructor|toString|valueOf|toJSON)$/i;
// CLI log/help yardimcilari yalniz console.log cagirmak zorundadir; stub degildir.
const LOG_HELPER_NAME = /^(?:log|logger|info|success|warn|warning|error|err|debug|trace|cmd|header|step|print|help|cmdHelp|showHelp|usage|version|formatLog|logLine)$/i;
const STUB_SEV = { sabit: 'yuksek', 'sahte-basari': 'yuksek', uygulanmamis: 'yuksek', 'sadece-log': 'yuksek', yakinda: 'yuksek', bos: 'orta', 'sadece-preventDefault': 'orta' };

for (const r of checked) {
  const { code, bare } = r;
  const done = new Set();
  const harnessFile = isHarnessPath(r.rel);
  const report = (name, at, bodyStart, c, rawBody = '') => {
    if (!c || done.has(bodyStart) || SKIP_STUB_NAME.test(name)) return;
    if (c.k === 'sadece-log' && LOG_HELPER_NAME.test(name)) return;
    // Subclass override / optional lifecycle hook gibi belgelenmis bos govdeler stub degil.
    if (c.k === 'bos' && /\/\*[\s\S]*?\*\/|\/\/[^\n]*/.test(rawBody) && /\b(?:subclass|override|optional|no-?op|hook)\b/i.test(rawBody)) return;
    done.add(bodyStart);
    let sev = STUB_SEV[c.k] || 'orta';
    let detail = name + '() — ' + stubText(c);
    if (harnessFile) {
      sev = 'dusuk';
      detail += ' — test/fixture/harness dosyasi (yuksek degil)';
    } else if ((c.k === 'sabit' && c.v === 'true') || c.k === 'sahte-basari') {
      detail += ' — güvenlik açısı: yetki/dogrulama her zaman sabit basarili sonuc donduruyor';
    }
    add(sev, 'bos-govde', r, at, detail);
  };
  const blockAfterParams = (open) => {
    const q = matchClose(bare, open);
    if (q < 0) return -1;
    let k = q + 1;
    while (k < bare.length && /\s/.test(bare[k])) k++;
    if (bare[k] === ':') return skipReturnType(bare, k);
    return bare[k] === '{' ? k : -1;
  };
  const checkBlock = (name, at, bs) => {
    if (bs < 0) return;
    const be = matchClose(bare, bs);
    if (be < 0) return;
    report(name, at, bs, classifyBlock(code.slice(bs + 1, be)), r.raw.slice(bs + 1, be));
  };

  for (const m of bare.matchAll(FN_DECL_RE)) checkBlock(m[1], m.index, blockAfterParams(m.index + m[0].length - 1));
  for (const m of bare.matchAll(METHOD_RE)) {
    if (NOT_METHOD.has(m[1])) continue;
    checkBlock(m[1], m.index, blockAfterParams(m.index + m[0].length - 1));
  }
  for (const m of bare.matchAll(ARROW_RE)) {
    const name = m[1] || m[2] || m[3];
    if (!name || NOT_METHOD.has(name)) continue;
    const p = m.index + m[0].length;
    let q;
    if (bare[p] === '(') { q = matchClose(bare, p); if (q < 0) continue; }
    else { const id = /^[A-Za-z_$][\w$]*/.exec(bare.slice(p, p + 80)); if (!id) continue; q = p + id[0].length - 1; }
    let k = q + 1;
    while (k < bare.length && /\s/.test(bare[k])) k++;
    let a;
    if (bare.startsWith('=>', k)) a = k;
    else if (bare[k] === ':') { a = findArrow(bare, k + 1); if (a < 0) continue; }
    else continue;
    let j = a + 2;
    while (j < bare.length && /\s/.test(bare[j])) j++;
    if (bare[j] === '{') {
      const be = matchClose(bare, j);
      if (be < 0) continue;
      report(name, m.index, j, classifyBlock(code.slice(j + 1, be)), r.raw.slice(j + 1, be));
    } else {
      const ee = exprEnd(bare, j);
      report(name, m.index, j, classifyExpr(code.slice(j, ee)));
    }
  }
}

/* ================================================================ */
/*  5. YUTULAN HATA                                                 */
/*  Dashboard'un 0 gostermesinin en sik sebebi: istek patlar, catch */
/*  hatayi yutar, ekrana bos/sifir veri gider.                      */
/* ================================================================ */
function surroundingTryText(bare, code, idx) {
  let last = null;
  for (const tm of bare.slice(0, idx).matchAll(/(?<![.\w$])try\s*\{/g)) last = tm;
  if (!last) return '';
  const ts = last.index + last[0].length - 1;
  const te = matchClose(bare, ts);
  if (te < 0 || te > idx) return '';
  return code.slice(ts + 1, te);
}
/** Opsiyonel istek govdesi ayristirma: gecersiz/bos govde beklenen durumdur. */
function isOptionalBodyParse(tryText) {
  return /\b(?:req|request|body|payload)\b[^;\n]{0,40}\.json\s*\(/.test(tryText);
}
/** Salt-okuma / dogrulama toleransi: fs okuma, JSON dogrulama, base64 decode, hata govdesi. */
function isToleranceCatch(tryText) {
  return /\b(?:readdir|readdirSync|readFile|readFileSync|access|accessSync|stat|statSync|lstatSync|realpath|realpathSync|existsSync|chmod|chmodSync)\s*\(/.test(tryText)
    || /\bJSON\.parse\s*\(/.test(tryText)
    || /\bBuffer\.from\s*\(/.test(tryText)
    || /\.text\s*\(\s*\)/.test(tryText);
}
/** Best-effort temizlik/kapanis cagrilari: hata zaten beklenir, is mantigi degildir. */
const CLEANUP_ACTION_RE = /\b(?:rmdirSync|rmdir|rmSync|unlinkSync|unlink|removeAllListeners|removeListener|terminate|closeSync|close|destroy|disconnect|abort|cancel|kill|chmodSync|chmod|chown|fchmod|utimes\w*|unref|unrefSync|stop|shutdown|unlock|beatLoop|fsyncSync|fsync|sync|flush|releaseLock|release)\s*\(/;
/** catch govdesindeki yorumun belgelenmis gerekce olup olmadigini dondurur. */
function catchComment(rawBody) {
  const parts = [];
  for (const m of rawBody.matchAll(/\/\*([\s\S]*?)\*\/|\/\/([^\n]*)/g)) {
    const text = (m[1] || m[2] || '').trim();
    if (text) parts.push(text);
  }
  return parts.join(' ');
}
const DOCUMENTED_REASON_RE = /(?:already|best[\s-]?effort|ignore|ignored|not empty|gone|closed|closing|optional|never (?:blocks?|blocked|take|cuts?|break|cause|stops?)|must not (?:stop|crash|fail|block|kill|break|take|mask)|cannot (?:break|fail|cause|stop|kill)|must never|tolerat|absent|monorepo layout|last known|derived|durable|informational|idempotent|malformed|non-json|unparseable|unsupported|not supported|may fail|failed (?:read|tick|write|sweep)|retry path|tick failure|sweep failure|handler|listener|platform|stdin may|socket already|keep the (?:last|original)|clear is best|leaves? (?:the )?(?:counts|events|data)|a failed (?:tick|read)|harmless|safe to|fall[\s-]?back|not fatal|ba[ğg]lam|çerezden)/i;
const STRONG_TOLERANCE_RE = /(?:best[\s-]?effort|must (?:not|never) (?:stop|crash|fail|block|kill|break|take|mask)|cannot (?:break|fail|cause|stop|kill)|never (?:blocks?|blocked|take|cuts?|break|cause|stops?)|already (?:gone|closed|reclaimed|failing|durable)|shutdown|release resources|derived|durable|informational|retry path|tick failure|sweep failure|handler|listener|platform|not supported|fall[\s-]?back|not fatal)/i;
const RISKY_TRY_RE = /\b(?:writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|fetch\s*\(|api\s*\(|db\.|sql|query|insert|update|delete|save|persist|send\s*\(|writeSnapshot|writeIndexes|writeJson|store\.|audit\.|\.append\s*\()/i;
function isDocumentedCatch(rawBody) {
  const c = catchComment(rawBody);
  return c.length >= 3 && DOCUMENTED_REASON_RE.test(c) && !/\b(?:TODO|FIXME|XXX)\b/i.test(c);
}
/** Zararsiz zincirler: close/cleanup, opsiyonel govde parse'i, handled-promise. */
function isBestEffortCatchChain(bare, code, idx, endIdx) {
  const before = code.slice(Math.max(0, idx - 180), idx);
  if (CLEANUP_ACTION_RE.test(before)) return 'cleanup';
  if (/\b(?:req|request)\b[^;\n]{0,60}\.json\s*\(\s*\)\s*$/.test(before.trim())) return 'body-parse';
  const idm = /([A-Za-z_$][\w$]*)\s*$/.exec(before.trim());
  if (idm && new RegExp('\\breturn\\s+' + idm[1].replace(/\$/g, '\\$') + '\\b').test(code.slice(endIdx, endIdx + 220))) return 'handled-promise';
  return '';
}
for (const r of checked) {
  const { code, bare } = r;
  const isRouteOrCli = /(?:^|\/)(?:app\/api|pages\/api|cli|tools)\//.test(r.rel) || /(?:^|\/)route\.[mc]?[jt]s$/.test(r.rel);
  const isUiFile = /\.tsx$/.test(r.rel) || /(?:^|\/)components\//.test(r.rel);
  const harnessFile = isHarnessPath(r.rel);
  const emit = (sev, idx, detail) => {
    if (harnessFile) {
      // Test/harness dosyasindaki catch'ler uretim hata kaybi degildir; yuksek raporlanmaz.
      add('dusuk', 'yutulan-hata', r, idx, detail + ' — test/fixture/harness dosyasi (yuksek degil)');
      return;
    }
    add(sev, 'yutulan-hata', r, idx, detail);
  };
  for (const m of bare.matchAll(/(?<![.\w$])catch\s*(?:\([^)]*\))?\s*\{/g)) {
    const bs = m.index + m[0].length - 1, be = matchClose(bare, bs);
    if (be < 0) continue;
    const c = classifyBlock(code.slice(bs + 1, be));
    if (!c) continue;
    const tryText = surroundingTryText(bare, code, m.index);
    if (isOptionalBodyParse(tryText)) continue;
    const hasRiskWork = RISKY_TRY_RE.test(tryText);
    if (CLEANUP_ACTION_RE.test(tryText) && !hasRiskWork) continue; // temizlik/kapanis: best-effort
    if ((!isRouteOrCli || harnessFile) && isToleranceCatch(tryText)) continue;
    const rawBody = r.raw.slice(bs + 1, be);
    const comment = catchComment(rawBody);
    // Is mantigi/veri/HTTP/dosya yazma iceren try'da genel "ignore" yorumu yuksek bulguyu dusurmez.
    const documented = isDocumentedCatch(rawBody) && (!hasRiskWork || STRONG_TOLERANCE_RE.test(comment));
    if (harnessFile) {
      emit('dusuk', m.index, c.k === 'bos' ? 'catch {} — hata tamamen yutuluyor' : 'catch { return ' + (c.v || 'deger') + ' } — hata sessizce bos/sabit veriye donusuyor');
      continue;
    }
    if (c.k === 'bos') {
      if (documented) add('dusuk', 'yutulan-hata', r, m.index, 'catch {} — belgelenmis best-effort/tolerans: ' + catchComment(rawBody).slice(0, 80) + ' (yuksek degil)');
      else add('yuksek', 'yutulan-hata', r, m.index, 'catch {} — hata tamamen yutuluyor');
    } else if (c.k === 'sabit') {
      if (documented) add('dusuk', 'yutulan-hata', r, m.index, 'catch { return ' + c.v + ' } — belgelenmis tolerans: ' + catchComment(rawBody).slice(0, 80) + ' (yuksek degil)');
      else add('orta', 'yutulan-hata', r, m.index, 'catch { return ' + c.v + ' } — hata sessizce bos/sabit veriye donusuyor');
    } else if (c.k === 'sadece-log') add('dusuk', 'yutulan-hata', r, m.index, 'catch sadece logluyor — hata cagirana / kullaniciya ulasmiyor');
  }
  for (const m of bare.matchAll(/\.catch\s*\(/g)) {
    const open = m.index + m[0].length - 1, e = matchClose(bare, open);
    if (e < 0) continue;
    const inner = code.slice(open + 1, e).trim();
    if (/^console\.\w+$/.test(inner)) { add('dusuk', 'yutulan-hata', r, m.index, '.catch(' + inner + ') — hata sadece loglaniyor'); continue; }
    const c = classifyFn(fnBody(inner));
    if (!c) continue;
    const chainKind = isBestEffortCatchChain(bare, code, m.index, e);
    if (chainKind) continue; // cleanup / opsiyonel govde / rejection handler — gercek hata kaybi degil
    if (isToleranceCatch(inner)) continue;
    const rawBody = r.raw.slice(open + 1, e);
    const chainBefore = code.slice(Math.max(0, m.index - 180), m.index);
    const chainRisky = RISKY_TRY_RE.test(chainBefore);
    const comment = catchComment(rawBody);
    // Guvenli zincirde belgelenmis tolerans dusuk; veri/HTTP yazma zincirinde genel yorum yetmez.
    const documented = isDocumentedCatch(rawBody) && (!chainRisky || STRONG_TOLERANCE_RE.test(comment));
    if (harnessFile) {
      emit('dusuk', m.index, '.catch(' + (c.k === 'bos' ? '() => {}' : '() => ' + (c.v || 'deger')) + ') — hata sessizce yutuluyor');
      continue;
    }
    if (c.k === 'bos') {
      const chain = code.slice(Math.max(0, m.index - 600), m.index);
      if (documented) add('dusuk', 'yutulan-hata', r, m.index, '.catch(() => {}) — belgelenmis best-effort: ' + catchComment(rawBody).slice(0, 80) + ' (yuksek degil)');
      else if (isUiFile && /\bfetch\s*\(/.test(chain)) add('orta', 'yutulan-hata', r, m.index, '.catch(() => {}) — UI istegi hatasi sessizce yutuluyor');
      else add('yuksek', 'yutulan-hata', r, m.index, '.catch(() => {}) — hata tamamen yutuluyor');
    }
    else if (c.k === 'sabit') {
      if (documented) add('dusuk', 'yutulan-hata', r, m.index, '.catch(() => ' + c.v + ') — belgelenmis tolerans: ' + catchComment(rawBody).slice(0, 80) + ' (yuksek degil)');
      else add('orta', 'yutulan-hata', r, m.index, '.catch(() => ' + c.v + ') — hata sessizce bos/sabit veriye donusuyor');
    }
    else if (c.k === 'sadece-log') add('dusuk', 'yutulan-hata', r, m.index, '.catch(...) — hata sadece loglaniyor');
  }
}

/* ================================================================ */
/*  6. SAHTE VERI EKRANI, DONMUS STATE, SABIT VERI DIZISI           */
/*  Gercek vaka: dashboard 4 kutu — Toplam Uygulama 0, Toplam       */
/*  Indirme 0... hepsi kodda sabit yaziliydi, hic sorgu yoktu.      */
/* ================================================================ */
const DATA_ACCESS = /\b(db\.|prisma\.|drizzle|fetch\s*\(|axios|ky\s*\(|ofetch|\$fetch|useQuery|useSuspenseQuery|useInfiniteQuery|useSWR|useMutation|trpc|getServerSideProps|getStaticProps|createClient|supabase|firebase|firestore|getDocs|onSnapshot|sqlite|knex|mongoose|sequelize|kysely|redis|useLoaderData|useActionData|graphql|gql`|useFetch|useAsyncData|useLiveQuery|useConvex|useSelector|useStore|useContext|useAtom|use\(\s*\w)/;
const DATA_SPEC = /(^|\/)(api|apis|services?|queries|query|hooks|actions|data|db|server|store|stores|trpc|client|lib\/api|repositor(y|ies)|models?|context|contexts|providers?)(\/|$)/;
const CLAIMS_DATA = /\b(Toplam|Total|Count|Say[ıi]|[İI]statistik|Stats?|Dashboard|Analytics|Analitik|Liste|Listing|Revenue|Gelir|Kullan[ıi]c[ıi]|Users?|Orders?|Sipari[sş]|[İI]ndirme|Downloads?|Metrics?|KPI)\b/i;
const DATAISH = /data|items|list|rows|results|stats|users|orders|products|records|entries|count|total|metrics|posts|messages|notifications|apps|downloads|revenue|balance|transactions|customers|invoices|reports|leads|deals|tasks|projects/i;
const MOCKNAME = /mock|fake|dummy|sample|seed|fixture|example|demo|placeholder|test/i;
const STRONG_MOCKNAME = /mock|fake|dummy|sample|fixture|demo|placeholder/i; // seed/example/test tek basina zayif isaret
const NAVISH =/nav|menu|link|route|column|option|tab|step|field|header|breadcrumb|social|feature|faq|plan|tier|pricing|config|setting|filter|sort|categor|color|theme|icon|font|lang|locale|countr|currenc|slide|testimonial|team|partner|skill|service/i;

for (const r of checked) {
  const { code, bare } = r;

  // 6a. sabit sayili veri ekrani
  if (r.isJsx && CLAIMS_DATA.test(code)) {
    const hasAccess = DATA_ACCESS.test(bare) ||
      r.specs.some((s) => DATA_SPEC.test(s.spec)) ||
      /import\s*\{[^}]*\buse[A-Z]\w*[^}]*\}\s*from\s*['"](\.|@\/|~\/)/.test(code) ||
      /(?:function\s+[A-Z]\w*|=)\s*\(\s*(?:\{|props\b)/.test(bare);
    if (!hasAccess) {
      const nums = [];
      for (const m of code.matchAll(/>\s*([+-]?\d[\d.,]*\s*[%KkMm₺$€]?)\s*</g)) {
        if (/^(19|20)\d\d$/.test(m[1].trim())) continue;
        if (/^(404|500|403|401)$/.test(m[1].trim())) continue;
        nums.push(m);
      }
      for (const m of code.matchAll(/\b(value|count|total|amount|stat|revenue|downloads|users|sales)\s*=\s*(?:\{\s*([\d.]+)\s*\}|"([\d.,%]+)")/gi)) nums.push(m);
      if (nums.length >= 2) {
        add('yuksek', 'sahte-veri-ekrani', r, nums[0].index, nums.length + ' sabit sayi, hicbir veri kaynagi (fetch/db/hook/props) yok');
      }
    }
  }

  // 6b. donmus state
  for (const m of bare.matchAll(/const\s*\[\s*([A-Za-z_$][\w$]*)\s*(?:,\s*([A-Za-z_$][\w$]*)\s*)?\]\s*=\s*(?:React\.)?useState\s*(?:<[^>]*>)?\s*\(/g)) {
    const [, val, setter] = m;
    const open = m.index + m[0].length - 1, close = matchClose(bare, open);
    const init = close > 0 ? code.slice(open + 1, close).trim() : '';
    const emptyInit = !init || CONST_RE.test(init) || MOCKNAME.test(init);
    if (!setter) {
      add('orta', 'donmus-state', r, m.index, val + ' — setter alinmamis, state hic degismez (init: ' + (init || 'yok') + ')');
      continue;
    }
    const uses = (bare.match(new RegExp('\\b' + setter.replace(/\$/g, '\\$') + '\\b', 'g')) || []).length;
    if (uses <= 1) {
      add(DATAISH.test(val) && emptyInit ? 'yuksek' : 'orta', 'donmus-state', r, m.index,
        val + ' — ' + setter + ' hic cagrilmiyor, deger hep ' + (init || 'undefined') + ' kalir' + (DATAISH.test(val) && emptyInit ? ' (veri hic yuklenmiyor)' : ''));
    }
  }

  // 6c. elle yazilmis kayit dizileri
  for (const m of bare.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?=\s*\[/g)) {
    const name = m[1];
    const mock = STRONG_MOCKNAME.test(name);
    if (!mock && !MOCKNAME.test(name) && (!DATAISH.test(name) || NAVISH.test(name))) continue;
    const open = m.index + m[0].length - 1, close = matchClose(bare, open);
    if (close < 0) continue;
    // i18n / konsol animasyonu mesaj listeleri veri ekrani kaydi degildir.
    const bodyCode = code.slice(open + 1, close);
    const keys = new Set([...bodyCode.matchAll(/\b([A-Za-z_$][\w$]*)\s*:/g)].map((x) => x[1]));
    const logLineKeys = new Set(['level', 'key', 'text', 'message', 'line', 'delay', 'ms', 'type', 'tone', 'color', 'icon', 'prefix', 'time', 'timestamp']);
    const uiMessageName = /(?:^|_)(?:BOOT|LOG|CONSOLE|TERMINAL|TICKER|ANIM(?:ATION)?|I18N)(?:_|$)|MESSAGE_KEYS?$|_KEYS$/i.test(name);
    if (uiMessageName && keys.size > 0 && [...keys].every((k) => logLineKeys.has(k))) continue;
    let d = 0, objs = 0;
    for (let k = open + 1; k < close; k++) {
      const ch = bare[k];
      if (ch === '{' || ch === '[' || ch === '(') { if (d === 0 && ch === '{') objs++; d++; }
      else if (ch === '}' || ch === ']' || ch === ')') d--;
    }
    if (objs >= 3) {
      add(mock ? 'yuksek' : 'orta', 'sabit-veri', r, m.index, name + ' — ' + objs + ' kayit kodda elle yazilmis' + (mock ? ' (adi da mock oldugunu soyluyor)' : ', gercek kaynak yerine mi kullaniliyor?'));
    }
  }
}

/* ================================================================ */
/*  7. SAHTE DAVRANIS: simule gecikme, Math.random verisi           */
/* ================================================================ */
const RANDOM_OK = /\b(id|uuid|key|nonce|token|salt|jitter|backoff|retry|shuffle|colou?r|hue|avatar|anim\w*|particle|confetti|seed)\b|toString\(\s*36\s*\)|crypto|random[A-Z]\w*\s*[=(]|function\s+random/i;
for (const r of checked) {
  const { code, bare } = r;
  const access = DATA_ACCESS.test(bare);
  const harnessFile = isHarnessPath(r.rel);

  // 7a. Sabit pass listesi: hicbir kontrol calistirilmadan basari listesi.
  for (const m of bare.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?=\s*\[/g)) {
    const open = m.index + m[0].length - 1, close = matchClose(bare, open);
    if (close < 0) continue;
    const arrCode = code.slice(open + 1, close);
    const passCount = (arrCode.match(/\bstatus\s*:\s*['"](?:pass|passed|ok|success|verified)['"]/g) || []).length;
    if (passCount >= 2 && !/\bif\s*\(|\?|&&|\|\|/.test(arrCode)) {
      add(harnessFile ? 'dusuk' : 'yuksek', 'sahte-davranis', r, m.index,
        m[1] + ' — ' + passCount + " sabit 'pass' sonucu: hicbir kontrol calistirilmadan basarili yazilmis" + (harnessFile ? ' — test/harness dosyasi (yuksek degil)' : ''));
    }
  }

  for (const m of bare.matchAll(/new\s+Promise\s*(?:<[^>]*>)?\s*\(\s*\(?\s*[\w$]+(?:\s*,\s*[\w$]+)?\s*\)?\s*=>\s*\{?\s*setTimeout\s*\(/g)) {
    if (harnessFile) continue; // test/harness bekleme yardimcilari sahte API degil
    const ctx = code.slice(Math.max(0, m.index - 300), m.index + 300);
    if (/(?<![A-Za-z])(?:retry|backoff|poll|debounce|throttle|sleep|delay|wait|heartbeat|tick|interval|timeout|ackDelay)|rate.?limit/i.test(ctx)) continue;
    const after = code.slice(m.index, m.index + 500);
    const claimsDone = /\b(?:complete[ds]?|completed|verified|passed|finished|tamamland[ıi])\b/i.test(after);
    if (claimsDone && !access) {
      add('yuksek', 'sahte-davranis', r, m.index,
        'setTimeout sonrasi tamamlandi diyor — gercek istek/dogrulama yok (simulasyon)');
    } else {
      add(access ? 'dusuk' : 'orta', 'sahte-davranis', r, m.index,
        'setTimeout ile simule gecikme' + (access ? '' : ' — dosyada gercek veri kaynagi yok, sahte API olabilir'));
    }
  }
  if (!access && !harnessFile) {
    for (const m of bare.matchAll(/\bawait\s+(?:sleep|delay|wait|timeout)\s*\(\s*\d+/g)) {
      const before = code.slice(Math.max(0, m.index - 1200), m.index);
      // Retry/backoff/lock/poll dongusundeki bekleme sahte API degil.
      if (/\b(?:for\s*\(\s*;;|while\s*\()|retry|backoff|poll|deadline|lock|acquire|backoff\b/i.test(before)) continue;
      add('orta', 'sahte-davranis', r, m.index, 'await ' + m[0].split(/\s+/)[1] + '(...) — gercek istek yok, sadece bekleme');
    }
  }
  r.rawLines.forEach((_, i) => {
    const ln = code.slice(r.lineStarts[i], r.lineStarts[i + 1] ?? code.length);
    if (!/Math\.random\s*\(/.test(ln) || RANDOM_OK.test(ln)) return;
    add(r.isJsx || /\/(api|services?|hooks)\//.test(r.rel) ? 'orta' : 'dusuk', 'sahte-davranis', r, 0,
      'Math.random() veri uretiyor: ' + ln.trim().slice(0, 70), { line: i + 1 });
  });
}

/* ================================================================ */
/*  8. MOCK IMPORT — uretim kodu mock/fake kaynak kullaniyor        */
/* ================================================================ */
const MOCK_SPEC = /(^|\/)(__mocks__|mocks?|fixtures?|__fixtures__|stubs?|fakes?|dummy|sample-?data|mock-?data|fake-?data|seed-?data|dummy-?data)(\/|\.|$)|^(@faker-js\/faker|faker|msw|msw\/.*|@mswjs\/.*|miragejs|json-server|casual|chance)$/i;
for (const r of checked) {
  if (r.isTest) continue;
  for (const s of r.specs) {
    if (!MOCK_SPEC.test(s.spec) && !(s.target && s.target.isTest)) continue;
    const around = r.code.slice(Math.max(0, s.idx - 250), s.idx);
    const devOnly = /\bDEV\b|development|NODE_ENV|__DEV__|import\.meta\.env\.MODE/.test(around);
    add(devOnly ? 'orta' : 'yuksek', 'mock-import', r, s.idx,
      "'" + s.spec + "' — uretim kodu mock/test kaynagindan besleniyor" + (devOnly ? ' (DEV kosuluna bagli gorunuyor, kontrol et)' : ''));
  }
}

/* ================================================================ */
/*  9. SUSTURULMUS UYARI                                            */
/*  Gercek vaka: void z / totalsFor / env / getRegistry             */
/* ================================================================ */
for (const r of checked) {
  r.rawLines.forEach((_, i) => {
    const s = r.lineStarts[i], e = r.lineStarts[i + 1] ?? r.code.length;
    const cl = r.code.slice(s, e), cm = r.com.slice(s, e);
    const v = cl.match(/^\s*void\s+([A-Za-z_$][\w$]*)\s*;?\s*$/);
    // "void client\n  .status()" : fire-and-forget zincirinin ilk satiri, susturulmus uyari degil
    const chained = v && /^\s*\??\./.test(r.code.slice(e));
    if (v && !chained) add('dusuk', 'susturulmus-uyari', r, 0, 'void ' + v[1] + ' — bilincli TS kullanilmama isareti (yuksek degil)', { line: i + 1 });
    if (/eslint-disable(?:-next-line|-line)?[^\n]*no-unused-vars/.test(cm)) add('orta', 'susturulmus-uyari', r, 0, 'no-unused-vars bastirilmis — bagli olmayan kod olabilir', { line: i + 1 });
    if (/@ts-nocheck/.test(cm)) add('orta', 'susturulmus-uyari', r, 0, '@ts-nocheck — tum dosyada tip kontrolu kapali', { line: i + 1 });
    else if (/@ts-(ignore|expect-error)/.test(cm)) add('dusuk', 'susturulmus-uyari', r, 0, cm.trim().slice(0, 70) + ' — arayuz uyusmuyor olabilir', { line: i + 1 });
  });
}

/* ================================================================ */
/*  10. OKSUZ API UCU                                               */
/*  Gercek vaka: yukleyici bileseni vardi, panele hic baglanmamisti. */
/* ================================================================ */
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DYN = "(?:\\$\\{[^}]*\\}|[^/'\"`\\s?#]+)";
const EXTERNAL_ROUTE = /webhook|cron|callback|oauth|nextauth|\bauth\b|health|status|stripe|\bog\b|sitemap|robots|rss|feed|trpc|inngest|uploadthing|ping|well-known|revalidate|graphql|clerk|svix|github|slack|discord|telegram|twilio|paddle|iyzico|lemon/i;
function routeRes(segs) {
  const parts = [];
  let catchAll = false;
  for (const s of segs) {
    if (/^\[\[?\.\.\./.test(s) || s === '*') { catchAll = true; break; }
    parts.push(/^\[.+\]$/.test(s) || s.startsWith(':') ? DYN : esc(s));
  }
  if (!parts.length) return [];
  const end = catchAll ? '' : "(?=[/'\"`?#\\s)]|\\$\\{|$)";
  const res = [new RegExp("[/'\"`]" + parts.join('/') + end)];
  const fd = parts.indexOf(DYN);
  if (fd > 0) res.push(new RegExp("[/'\"`]" + parts.slice(0, fd).join('/') + "/?['\"`]"));
  if (parts.length > 1 && parts[0] === 'api') res.push(new RegExp("['\"`]/" + parts.slice(1).join('/') + end));
  return res;
}
const referencedElsewhere = (res, owner) => recs.some((g) => g !== owner && !g.isTest && res.some((re) => re.test(g.code)));

for (const r of checked) {
  let m = r.rel.match(/(?:^|\/)app\/(.+?)\/route\.[mc]?[jt]s$/) || r.rel.match(/(?:^|\/)pages\/(api\/.+?)\.[mc]?[jt]s$/);
  if (!m) continue;
  const segs = m[1].replace(/\/index$/, '').split('/').filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith('@'));
  if (!segs.length || EXTERNAL_ROUTE.test(segs.join('/'))) continue;
  const res = routeRes(segs);
  if (res.length && !referencedElsewhere(res, r)) add('orta', 'oksuz-uc', r, 0, '/' + segs.join('/') + ' — bu adrese istek atan hicbir kod yok', { line: 1 });
}
const hasFrontend = recs.some((r) => !r.isTest && r.isJsx);
if (hasFrontend) {
  for (const r of checked) {
    for (const m of r.bare.matchAll(/\b(?:app|router|server|api|route|r|fastify|hono|routes)\.(get|post|put|patch|delete|all)\s*\(\s*(['"`])/g)) {
      const q = m.index + m[0].length - 1;
      const close = r.code.indexOf(m[2], q + 1);
      if (close < 0) continue;
      const p = r.code.slice(q + 1, close);
      if (!p.startsWith('/') || p === '/' || p === '*' || EXTERNAL_ROUTE.test(p)) continue;
      const res = routeRes(p.split('/').filter(Boolean));
      if (res.length && !referencedElsewhere(res, r)) add('dusuk', 'oksuz-uc', r, m.index, m[1].toUpperCase() + ' ' + p + ' — frontend\'de bu adrese istek yok (dis istemci olabilir)');
    }
  }
}

/* ================================================================ */
/*  11. EKSIK ENV                                                   */
/* ================================================================ */
const envDefined = new Set();
for (const f of envFiles) {
  try {
    const base = path.basename(f).toLowerCase();
    // .env.example / .env.sample / .env.template icinde "# KEY=..." yorumu belgeli degiskendir.
    const documented = /(?:example|sample|template)$/.test(base);
    const re = documented
      ? /^\s*(?:#\s*)?(?:export\s+)?([A-Za-z_][\w]*)\s*=/gm
      : /^\s*(?:export\s+)?([A-Za-z_][\w]*)\s*=/gm;
    for (const m of fs.readFileSync(f, 'utf8').matchAll(re)) envDefined.add(m[1]);
  } catch { /* */ }
}
for (const f of wranglerFiles) {
  try {
    const t = fs.readFileSync(f, 'utf8');
    const vars = /\[vars\]([\s\S]*?)(\n\[|$)/.exec(t);
    if (vars) for (const m of vars[1].matchAll(/^\s*([A-Za-z_]\w*)\s*=/gm)) envDefined.add(m[1]);
  } catch { /* */ }
}
const BUILTIN_ENV = /^(NODE_ENV|PORT|HOST|HOSTNAME|CI|TZ|PWD|HOME|PATH|DEBUG|MODE|DEV|PROD|SSR|BASE_URL|NEXT_RUNTIME|NEXT_PHASE|NEXT_PUBLIC_VERCEL_\w+|VERCEL\w*|NETLIFY\w*|CF_PAGES\w*|RENDER\w*|RAILWAY_\w+|FLY_\w+|GITHUB_\w+|npm_\w+|EXPO_OS|JEST_WORKER_ID|VITEST\w*|ANALYZE|USER|USERNAME|USERPROFILE|USERDOMAIN|LOGNAME|SHELL|LANG|LC_\w+|APPDATA|LOCALAPPDATA|PROGRAMFILES|PROGRAMFILES\(X86\)|TEMP|TMP|TMPDIR|SYSTEMROOT|WINDIR|COMSPEC|XDG_\w+|SSH_AUTH_SOCK|DISPLAY|TERM|NO_COLOR|FORCE_COLOR|SOURCE_DATE_EPOCH|__\w+)$/;
const envUses = new Map();
for (const r of checked) {
  if (r.isTest) continue;
  const ENV_RE = /\bprocess\.env\.([A-Z_][A-Z0-9_]*)\b|\bprocess\.env\[\s*['"]([A-Z_][A-Z0-9_]*)['"]\s*\]|\bimport\.meta\.env\.([A-Z_][A-Z0-9_]*)\b|\bDeno\.env\.get\(\s*['"]([A-Z_][A-Z0-9_]*)['"]/g;
  for (const m of r.code.matchAll(ENV_RE)) {
    const name = m[1] || m[2] || m[3] || m[4];
    if (BUILTIN_ENV.test(name) || envUses.has(name)) continue;
    const after = r.code.slice(m.index + m[0].length, m.index + m[0].length + 60);
    const fb = /^\s*(?:\|\||\?\?)\s*(['"`][^'"`\n]*['"`]|\d+)/.exec(after);
    envUses.set(name, { r, idx: m.index, fallback: fb ? fb[1] : null });
  }
  for (const m of r.code.matchAll(/\{([^}]*)\}\s*=\s*process\.env\b/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/[:=\s]/)[0];
      if (/^[A-Z_][A-Z0-9_]*$/.test(name) && !BUILTIN_ENV.test(name) && !envUses.has(name)) envUses.set(name, { r, idx: m.index, fallback: null });
    }
  }
}
if (envUses.size) {
  if (!envFiles.length) {
    const [first] = envUses.values();
    const names = [...envUses.keys()];
    add('orta', 'eksik-env', first.r, first.idx, 'projede hic .env / .env.example yok, ama ' + names.length + ' degisken okunuyor: ' + names.slice(0, 10).join(', ') + (names.length > 10 ? ' ...' : ''));
  } else {
    for (const [name, u] of envUses) {
      if (envDefined.has(name)) continue;
      const harnessEnv = isHarnessPath(u.r.rel);
      add(harnessEnv ? 'dusuk' : 'orta', 'eksik-env', u.r, u.idx,
        name + ' hicbir .env dosyasinda tanimli degil' + (u.fallback ? ' — eksikse sessizce ' + u.fallback + ' degerine dusuyor' : '') + (harnessEnv ? ' — test/harness ortami (yuksek degil)' : ''));
    }
  }
}

/* ================================================================ */
/*  12. MOCK ISARETI, ORNEK VERI, YARIM IS                          */
/* ================================================================ */
const MARK_COMMENT = /\b(mocked|dummy|fake|stub(?:bed)?|placeholder|not implemented|unimplemented|coming soon|yak[ıi]nda|ge[cç]ici\s+(?:[çc][oö]z[uü]m|fix|yama)|temporary\s+(?:fix|workaround|hack)|sahte\s+(?:veri|api|yan[ıi]t|response|davran[ıi][sş]|servis|sunucu|sonu[çc]))\b/i;
const MOCK_WORD_COMMENT = /\bmock(?:ed|s)?\b/i;
const MOCK_WORD_EXCLUDE = /mock[\s_-]?(?:detector|high|medium|low)\b|\b(?:not|no|never|without)\s+(?:a\s+|an\s+|any\s+)?mock\b/i;
const TODO_COMMENT = /\b(TODO|FIXME|HACK|XXX)\b/;
const MOCK_IDENT = /\b(?:mock|fake|dummy|stub)[A-Z_]\w*|\b(?:MOCK|FAKE|DUMMY|STUB)(?:_\w+)?\b|\b[a-z]\w*(?:Mock|Fake|Dummy|Stub)(?:[A-Z]\w*)?\b/;
const MOCK_IDENT_G = new RegExp(MOCK_IDENT.source, 'g');
// mock-detector urununun kendi entegrasyon sembolleri mock veri isareti degildir.
const TOOL_IDENT_RE = /mock[\s_-]?detector|mockdetector|(?:parse|run|build|format|render|extract)mock|mock(?:audit|findings|report|scan)/i;
const SAMPLE_RE = /lorem ipsum|\bjohn doe\b|\bjane doe\b|\bacme (?:inc|corp|co)\b|test@test\.|foo@bar\.|@example\.(?:com|org)\b|\b555-\d{4}\b|123 main st/i;
for (const r of checked) {
  if (r.isTest) continue;
  r.rawLines.forEach((_, i) => {
    const s = r.lineStarts[i], e = r.lineStarts[i + 1] ?? r.code.length;
    const cm = r.com.slice(s, e), bl = r.bare.slice(s, e);
    const cl = r.code.slice(s, e).replace(/\bplaceholder\s*=\s*(?:(["'])[^"'\n]*\1|\{[^}\n]*\})/g, '');
    if (TODO_COMMENT.test(cm)) add('dusuk', 'yarim-is', r, 0, cm.trim().slice(0, 90), { line: i + 1 });
    else if (MARK_COMMENT.test(cm) || (MOCK_WORD_COMMENT.test(cm) && !MOCK_WORD_EXCLUDE.test(cm))) add('dusuk', 'mock-isareti', r, 0, cm.trim().slice(0, 90), { line: i + 1 });
    let ident = null;
    for (const idm of bl.matchAll(MOCK_IDENT_G)) {
      if (TOOL_IDENT_RE.test(idm[0])) continue;
      ident = idm[0];
      break;
    }
    if (ident) {
      if (isHarnessPath(r.rel)) add('dusuk', 'mock-isareti', r, 0, ident + ' — test/harness dosyasinda stub/fake kimligi (yuksek degil): ' + cl.trim().slice(0, 50), { line: i + 1 });
      else add('orta', 'mock-isareti', r, 0, ident + ' — uretim kodunda mock/fake adli sembol: ' + cl.trim().slice(0, 60), { line: i + 1 });
    }
    const smp = cl.match(SAMPLE_RE);
    if (smp) add(/lorem/i.test(smp[0]) ? 'orta' : 'dusuk', 'ornek-veri', r, 0, '"' + smp[0] + '" — ' + cl.trim().slice(0, 60), { line: i + 1 });
  });
}

/* ================================================================ */
/*  RAPOR                                                           */
/* ================================================================ */
const KINDS = {
  'sahte-veri-ekrani':    'SAHTE VERI EKRANI — sayilar kodda sabit',
  'islevsiz-dugme':       'ISLEVSIZ DUGME — basildiginda hicbir sey olmaz',
  'bos-handler':          'BOS HANDLER — olay bagli ama hicbir sey yapmiyor',
  'olu-form':             'OLU FORM — submit edilince veri hicbir yere gitmez',
  'bos-govde':            'BOS GOVDE — sabit donen / bos / sadece log atan fonksiyon',
  'yutulan-hata':         'YUTULAN HATA — hata sessizce kayboluyor',
  'donmus-state':         'DONMUS STATE — state hic guncellenmiyor',
  'mock-import':          'MOCK IMPORT — uretim kodu mock/fake kaynak kullaniyor',
  'yetim-dosya':          'YETIM DOSYA — hicbir yerden import edilmiyor',
  'kullanilmayan-import': 'KULLANILMAYAN IMPORT — iceri alinmis, hic cagrilmamis',
  'olu-ihracat':          'OLU IHRACAT — export edilmis, kullanilmiyor',
  'susturulmus-uyari':    'SUSTURULMUS UYARI — linter/tip hatasi bastirilmis',
  'sabit-veri':           'SABIT VERI — gercek kaynak yerine elle yazilmis kayitlar',
  'sahte-davranis':       'SAHTE DAVRANIS — simule gecikme / rastgele veri',
  'oksuz-uc':             'OKSUZ API UCU — bu adrese istek atan yok',
  'eksik-env':            'EKSIK ENV — okunan degisken hicbir .env dosyasinda yok',
  'olu-link':             'OLU LINK — href="#" ve tiklama yok',
  'ornek-veri':           'ORNEK VERI — lorem ipsum / example.com / John Doe',
  'mock-isareti':         'MOCK ISARETI — mock/fake/placeholder notu',
  'yarim-is':             'YARIM IS — TODO / FIXME',
};
const ORDER = Object.keys(KINDS);
findings.sort((a, b) => SEV[a.severity] - SEV[b.severity] || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.file.localeCompare(b.file) || a.line - b.line);

// --write-baseline: mevcut parmak izlerini yaz ve temiz cik.
if (WRITE_BASELINE) {
  const target = BASELINE_PATH || DEFAULT_BASELINE;
  const ids = [...new Set(findings.map((f) => f.id))].sort();
  try {
    fs.writeFileSync(target, JSON.stringify({
      tool: 'mock-detector', version: 2, createdAt: new Date().toISOString(), note: 'Bu dosyadaki bulgular bilinen/kabul edilmis sayilir; --baseline=' + path.basename(target) + ' ile yalnizca YENI bulgular raporlanir.', ids,
    }, null, 2) + '\n', 'utf8');
  } catch (e) { console.error('mock-detector: baseline yazilamadi: ' + e.message); process.exit(2); }
  console.log('Baseline yazildi: ' + target + ' (' + ids.length + ' bulgu kabul edildi)');
  process.exit(0);
}

const baselineFile = BASELINE_PATH || (fs.existsSync(DEFAULT_BASELINE) ? DEFAULT_BASELINE : '');
const baseline = baselineFile ? readBaseline(baselineFile) : new Set();
const baselineHits = baseline.size ? findings.filter((f) => baseline.has(f.id)) : [];
if (baseline.size) {
  for (let i = findings.length - 1; i >= 0; i--) if (baseline.has(findings[i].id)) findings.splice(i, 1);
}

const high = findings.filter((f) => f.severity === 'yuksek').length;
const mid = findings.filter((f) => f.severity === 'orta').length;
const low = findings.length - high - mid;
// --strict: baseline'da olmayan (YENI) yuksek bulgu varsa 1.
const exitCode = STRICT && high > 0 ? 1 : 0;

if (SARIF_PATH) {
  const levelOf = (s) => (s === 'yuksek' ? 'error' : s === 'orta' ? 'warning' : 'note');
  const sarif = {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'mock-detector', version: '2.0.0', informationUri: 'https://github.com/PeepSick/FinishOps', rules: ORDER.map((k) => ({ id: k, name: KINDS[k], shortDescription: { text: KINDS[k] } })) } },
      results: findings.map((f) => ({
        ruleId: f.kind, level: levelOf(f.severity),
        message: { text: f.detail },
        locations: [{ physicalLocation: { artifactLocation: { uri: f.file }, region: { startLine: f.line || 1 } } }],
        partialFingerprints: { 'mock-detector/v1': f.id },
      })),
    }],
  };
  try {
    fs.mkdirSync(path.dirname(SARIF_PATH), { recursive: true });
    fs.writeFileSync(SARIF_PATH, JSON.stringify(sarif, null, 2) + '\n', 'utf8');
  } catch (e) { console.error('mock-detector: SARIF yazilamadi: ' + e.message); process.exit(2); }
}

const score = new Map();
for (const f of findings) score.set(f.file, (score.get(f.file) || 0) + [3, 2, 1][SEV[f.severity]]);
const hot = [...score].sort((a, b) => b[1] - a[1]).slice(0, 10);

const notes = [];
if (!entrySet.size) notes.push('Giris noktasi bulunamadi; yetim-dosya analizi zayif. --entry=src/main.ts ile belirtebilirsin.');
else if (!TRANSITIVE_OK && transitive.length) notes.push(transitive.length + ' dosyaya giris noktasindan ulasilamadi ama bu cok fazla — giris noktasi kacmis olabilir, gecisli yetim raporu atlandi. --entry ile ekle.');

if (AS_JSON) {
  const byKindCounts = {};
  for (const f of findings) byKindCounts[f.kind] = (byKindCounts[f.kind] || 0) + 1;
  const out = {
    root: ROOT, scanned: recs.length, checked: checked.length, entries: entrySet.size,
    summary: { yuksek: high, orta: mid, dusuk: low, acknowledged: baselineHits.length },
    notes, findings,
  };
  if (WITH_SUMMARY) out.byKind = byKindCounts;
  await new Promise(resolve => process.stdout.write(JSON.stringify(out, null, 2) + '\n', resolve));
  process.exit(exitCode);
}

const byKind = {};
for (const f of findings) (byKind[f.kind] ||= []).push(f);

if (AS_MD) {
  const out = [];
  out.push('# mock-detector raporu', '');
  out.push('`' + ROOT + '` — ' + checked.length + ' dosya tarandi, **' + findings.length + ' bulgu** (' + high + ' yuksek, ' + mid + ' orta, ' + low + ' dusuk)' + (baselineHits.length ? ' · ' + baselineHits.length + ' bilinen (baseline) bulgu gizlendi' : ''), '');
  for (const n of notes) out.push('> ' + n, '');
  for (const kind of ORDER) {
    const list = byKind[kind];
    if (!list) continue;
    out.push('## ' + KINDS[kind] + ' (' + list.length + ')', '');
    for (const f of list.slice(0, LIMIT)) out.push('- [ ] **' + f.severity + '** `' + f.file + ':' + f.line + '` — ' + f.detail);
    if (list.length > LIMIT) out.push('- ... ve ' + (list.length - LIMIT) + ' tane daha');
    out.push('');
  }
  if (hot.length) {
    out.push('## En supheli dosyalar', '');
    for (const [f, s] of hot) out.push('- `' + f + '` — skor ' + s);
    out.push('');
  }
  out.push('_Bu bir SUPHE listesidir, kanit degil. Her bulguyu acip dogrula._');
  console.log(out.join('\n'));
  process.exit(exitCode);
}

const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const col = (c, s) => (tty ? '\x1b[' + c + 'm' + s + '\x1b[0m' : s);
const SEVCOL = { yuksek: '31', orta: '33', dusuk: '90' };

console.log('\n' + col('1', 'mock-detector v2') + ' — ' + ROOT + '  (' + checked.length + ' dosya tarandi, ' + entrySet.size + ' giris noktasi)');
for (const n of notes) console.log(col('33', '! ' + n));
if (!findings.length) { console.log('\nSupheli bir sey bulunmadi.\n'); process.exit(0); }

for (const kind of ORDER) {
  const list = byKind[kind];
  if (!list) continue;
  console.log('\n' + col('1', '### ' + KINDS[kind]) + '  (' + list.length + ')');
  for (const f of list.slice(0, LIMIT)) {
    console.log('  ' + col(SEVCOL[f.severity], f.severity.padEnd(6)) + ' ' + f.file + ':' + f.line + '  ' + f.detail);
  }
  if (list.length > LIMIT) console.log('  ... ve ' + (list.length - LIMIT) + ' tane daha  (--all ile hepsi)');
}

console.log('\n' + col('1', 'En supheli dosyalar:'));
for (const [f, s] of hot) console.log('  ' + String(s).padStart(4) + '  ' + f);

console.log('\n---');
console.log('Toplam ' + findings.length + ' bulgu: ' + col('31', high + ' yuksek') + ', ' + col('33', mid + ' orta') + ', ' + low + ' dusuk.');
console.log('Bu bir SUPHE listesidir, kanit degil. Her bulguyu acip dogrula.\n');
process.exit(exitCode);
