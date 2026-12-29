/* Capa de compatibilitat MySQL -> SQLite (sql.js) i comparador de resultats.
   Compartit entre l'aplicació (navegador) i el banc de proves (node). */
(function (root) {
  'use strict';
  const TODAY = '2026-12-02';
  const NOW = '2026-12-02 12:00:00';
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function parseDT(v) {
    if (v === null || v === undefined) return null;
    const s = String(v).trim();
    const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return null;
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)));
  }
  const p2 = n => String(n).padStart(2, '0');
  const fmtD = d => d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
  const fmtDT = d => fmtD(d) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ':' + p2(d.getUTCSeconds());
  const hasTime = v => /\d{1,2}:\d{2}/.test(String(v));
  const dayNum = d => Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86400000);

  function addUnit(d, n, unit) {
    const r = new Date(d.getTime());
    n = Number(n);
    switch (String(unit).toUpperCase()) {
      case 'SECOND': r.setUTCSeconds(r.getUTCSeconds() + n); break;
      case 'MINUTE': r.setUTCMinutes(r.getUTCMinutes() + n); break;
      case 'HOUR': r.setUTCHours(r.getUTCHours() + n); break;
      case 'DAY': r.setUTCDate(r.getUTCDate() + n); break;
      case 'WEEK': r.setUTCDate(r.getUTCDate() + 7 * n); break;
      case 'MONTH': case 'QUARTER': case 'YEAR': {
        const months = n * (/^Q/i.test(unit) ? 3 : /^Y/i.test(unit) ? 12 : 1);
        const day = r.getUTCDate();
        r.setUTCDate(1); r.setUTCMonth(r.getUTCMonth() + months);
        const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
        r.setUTCDate(Math.min(day, last));
        break;
      }
      default: throw new Error('Unitat no suportada: ' + unit);
    }
    return r;
  }
  function monthsBetween(a, b) {
    let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
    const ra = a.getUTCDate() * 86400 + a.getUTCHours() * 3600 + a.getUTCMinutes() * 60 + a.getUTCSeconds();
    const rb = b.getUTCDate() * 86400 + b.getUTCHours() * 3600 + b.getUTCMinutes() * 60 + b.getUTCSeconds();
    if (m > 0 && rb < ra) m--; else if (m < 0 && rb > ra) m++;
    return m;
  }
  function dateFormat(v, f) {
    const d = parseDT(v); if (!d || f == null) return null;
    const map = {
      Y: d.getUTCFullYear(), y: String(d.getUTCFullYear()).slice(2), m: p2(d.getUTCMonth() + 1), c: d.getUTCMonth() + 1,
      d: p2(d.getUTCDate()), e: d.getUTCDate(), H: p2(d.getUTCHours()), k: d.getUTCHours(), i: p2(d.getUTCMinutes()),
      s: p2(d.getUTCSeconds()), S: p2(d.getUTCSeconds()), M: MONTHS[d.getUTCMonth()], b: MONTHS[d.getUTCMonth()].slice(0, 3),
      W: DAYS[d.getUTCDay()], a: DAYS[d.getUTCDay()].slice(0, 3), w: d.getUTCDay(), j: String(dayOfYear(d)).padStart(3, '0'),
      h: p2(((d.getUTCHours() + 11) % 12) + 1), p: d.getUTCHours() < 12 ? 'AM' : 'PM', '%': '%'
    };
    return String(f).replace(/%(.)/g, (all, k) => (k in map ? String(map[k]) : k));
  }
  function dayOfYear(d) { return dayNum(d) - Math.floor(Date.UTC(d.getUTCFullYear(), 0, 1) / 86400000) + 1; }
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dn = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - dn + 3);
    const first = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    return 1 + Math.round(((t - first) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  }
  function week0(d) { // MySQL WEEK(d,0): diumenge primer dia, 0-53
    const jan1 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const firstSunday = (7 - jan1.getUTCDay()) % 7;
    const doy = dayOfYear(d) - 1;
    return doy < firstSunday ? 0 : Math.floor((doy - firstSunday) / 7) + 1;
  }
  const num = v => (v === null || v === undefined ? null : Number(v));
  const dfn = fn => v => { const d = parseDT(v); return d ? fn(d) : null; };

  const FUNCS = {
    YEAR: dfn(d => d.getUTCFullYear()), MONTH: dfn(d => d.getUTCMonth() + 1), DAY: dfn(d => d.getUTCDate()),
    DAYOFMONTH: dfn(d => d.getUTCDate()), QUARTER: dfn(d => Math.floor(d.getUTCMonth() / 3) + 1),
    HOUR: v => { if (v == null) return null; const m = String(v).match(/(\d{1,2}):(\d{2})/); return m ? +m[1] : null; },
    MINUTE: v => { if (v == null) return null; const m = String(v).match(/(\d{1,2}):(\d{2})/); return m ? +m[2] : null; },
    SECOND: v => { if (v == null) return null; const m = String(v).match(/\d{1,2}:\d{2}:(\d{2})/); return m ? +m[1] : 0; },
    DAYOFWEEK: dfn(d => d.getUTCDay() + 1), WEEKDAY: dfn(d => (d.getUTCDay() + 6) % 7),
    DAYNAME: dfn(d => DAYS[d.getUTCDay()]), MONTHNAME: dfn(d => MONTHS[d.getUTCMonth()]),
    DAYOFYEAR: dfn(dayOfYear), WEEKOFYEAR: dfn(isoWeek),
    WEEK: (v, mode) => { const d = parseDT(v); if (!d) return null; return Number(mode) === 1 || Number(mode) === 3 ? isoWeek(d) : week0(d); },
    YEARWEEK: v => { const d = parseDT(v); return d ? d.getUTCFullYear() * 100 + week0(d) : null; },
    TO_DAYS: dfn(d => dayNum(d) + 719528),
    LAST_DAY: dfn(d => fmtD(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)))),
    DATEDIFF: (a, b) => { const x = parseDT(a), y = parseDT(b); return x && y ? dayNum(x) - dayNum(y) : null; },
    TIMESTAMPDIFF: (unit, a, b) => {
      const x = parseDT(a), y = parseDT(b); if (!x || !y) return null;
      const s = (y - x) / 1000; const u = String(unit).toUpperCase();
      const tr = n => (n < 0 ? Math.ceil(n) : Math.floor(n));
      if (u === 'SECOND') return tr(s); if (u === 'MINUTE') return tr(s / 60); if (u === 'HOUR') return tr(s / 3600);
      if (u === 'DAY') return tr(s / 86400); if (u === 'WEEK') return tr(s / 604800);
      const m = monthsBetween(x, y);
      if (u === 'MONTH') return m; if (u === 'QUARTER') return tr(m / 3); if (u === 'YEAR') return tr(m / 12);
      throw new Error('Unitat no suportada: ' + unit);
    },
    DATE_ADD: (v, n, unit) => { const d = parseDT(v); if (!d || n == null) return null; const r = addUnit(d, n, unit || 'DAY'); return hasTime(v) || /HOUR|MINUTE|SECOND/i.test(unit) ? fmtDT(r) : fmtD(r); },
    DATE_SUB: (v, n, unit) => FUNCS.DATE_ADD(v, -Number(n), unit),
    CURDATE: () => TODAY, CURRENT_DATE: () => TODAY, NOW: () => NOW, SYSDATE: () => NOW, CURRENT_TIMESTAMP: () => NOW,
    LOCALTIME: () => NOW, CURTIME: () => '12:00:00', UTC_DATE: () => TODAY,
    DATE_FORMAT: dateFormat,
    STR_TO_DATE: (s, f) => {
      if (s == null) return null; const str = String(s);
      if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
      const m = str.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/); if (m) return m[3] + '-' + p2(m[2]) + '-' + p2(m[1]);
      return null;
    },
    EXTRACT: (unit, v) => {
      const u = String(unit).toUpperCase();
      const f = { YEAR: 'YEAR', MONTH: 'MONTH', DAY: 'DAY', QUARTER: 'QUARTER', HOUR: 'HOUR', MINUTE: 'MINUTE', SECOND: 'SECOND', WEEK: 'WEEK' }[u];
      if (!f) throw new Error('Unitat no suportada: ' + unit); return FUNCS[f](v);
    },
    CONCAT: (...a) => (a.some(x => x === null || x === undefined) ? null : a.map(fmtVal).join('')),
    CONCAT_WS: (sep, ...a) => (sep == null ? null : a.filter(x => x !== null && x !== undefined).map(fmtVal).join(sep)),
    LEFT: (s, n) => (s == null || n == null ? null : String(s).slice(0, Math.max(0, n))),
    RIGHT: (s, n) => (s == null || n == null ? null : (n <= 0 ? '' : String(s).slice(-n))),
    LPAD: (s, n, p) => { if (s == null) return null; s = String(s); p = p == null ? ' ' : String(p); if (s.length >= n) return s.slice(0, n); return s.padStart(n, p); },
    RPAD: (s, n, p) => { if (s == null) return null; s = String(s); p = p == null ? ' ' : String(p); if (s.length >= n) return s.slice(0, n); return s.padEnd(n, p); },
    LOCATE: (sub, s, pos) => (sub == null || s == null ? null : String(s).toLowerCase().indexOf(String(sub).toLowerCase(), (pos || 1) - 1) + 1),
    CHAR_LENGTH: s => (s == null ? null : [...String(s)].length), CHARACTER_LENGTH: s => (s == null ? null : [...String(s)].length),
    REVERSE: s => (s == null ? null : [...String(s)].reverse().join('')), REPEAT: (s, n) => (s == null ? null : String(s).repeat(Math.max(0, n))),
    SPACE: n => ' '.repeat(Math.max(0, n)), UCASE: s => (s == null ? null : String(s).toUpperCase()), LCASE: s => (s == null ? null : String(s).toLowerCase()),
    MID: (s, a, b) => (s == null ? null : b == null ? String(s).substr(a - 1) : String(s).substr(a - 1, b)),
    SUBSTRING_INDEX: (s, d, n) => { if (s == null) return null; const parts = String(s).split(d); return n > 0 ? parts.slice(0, n).join(d) : parts.slice(n).join(d); },
    FIELD: (v, ...a) => { const i = a.findIndex(x => x != null && String(x).toLowerCase() === String(v).toLowerCase()); return i + 1; },
    POW: (a, b) => (a == null || b == null ? null : Math.pow(a, b)), POWER: (a, b) => (a == null || b == null ? null : Math.pow(a, b)),
    SQRT: a => (a == null || a < 0 ? null : Math.sqrt(a)), CEIL: a => (a == null ? null : Math.ceil(a)), CEILING: a => (a == null ? null : Math.ceil(a)),
    FLOOR: a => (a == null ? null : Math.floor(a)), EXP: a => (a == null ? null : Math.exp(a)), LN: a => (a == null || a <= 0 ? null : Math.log(a)),
    LOG: (a, b) => (b === undefined ? (a > 0 ? Math.log(a) : null) : (a > 0 && b > 0 ? Math.log(b) / Math.log(a) : null)),
    LOG10: a => (a > 0 ? Math.log10(a) : null), LOG2: a => (a > 0 ? Math.log2(a) : null), PI: () => Math.PI,
    MOD: (a, b) => (a == null || b == null || Number(b) === 0 ? null : Number(a) % Number(b)),
    TRUNCATE: (a, d) => { if (a == null) return null; const f = Math.pow(10, d || 0); return Math.trunc(a * f) / f; },
    GREATEST: (...a) => (a.some(x => x == null) ? null : a.reduce((m, x) => (cmpVals(x, m) > 0 ? x : m))),
    LEAST: (...a) => (a.some(x => x == null) ? null : a.reduce((m, x) => (cmpVals(x, m) < 0 ? x : m))),
    IF: (c, a, b) => (truthy(c) ? a : b),
    FORMAT: (n, d) => { if (n == null) return null; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); },
    REGEXP: (pat, s) => (pat == null || s == null ? null : new RegExp(pat, 'i').test(String(s)) ? 1 : 0),
    REGEXP_LIKE: (s, pat, mt) => (pat == null || s == null ? null : new RegExp(pat, /c/.test(mt || '') ? '' : 'i').test(String(s)) ? 1 : 0),
    REGEXP_REPLACE: (s, pat, rep, pos, occ, mt) => { if (s == null || pat == null || rep == null) return null; s = String(s); const p0 = Math.max(1, pos || 1) - 1; const fl = /c/.test(mt || '') ? '' : 'i'; let n = 0; const tail = s.slice(p0).replace(new RegExp(pat, 'g' + fl), m => { n++; return !occ || n === +occ ? String(rep) : m; }); return s.slice(0, p0) + tail; },
    REGEXP_SUBSTR: (s, pat, pos, occ, mt) => { if (s == null || pat == null) return null; const t = String(s).slice(Math.max(1, pos || 1) - 1); const all = t.match(new RegExp(pat, 'g' + (/c/.test(mt || '') ? '' : 'i'))) || []; const k = (occ || 1) - 1; return k < all.length ? all[k] : null; },
    REGEXP_INSTR: (s, pat) => { if (s == null || pat == null) return null; const m = new RegExp(pat, 'i').exec(String(s)); return m ? m.index + 1 : 0; },
    ELT: (n, ...a) => (n == null || n < 1 || n > a.length ? null : a[Math.trunc(n) - 1]),
    RAND: () => Math.random()
  };
  function truthy(c) { if (c === null || c === undefined) return false; const n = Number(c); return isNaN(n) ? false : n !== 0; }
  function fmtVal(v) { if (typeof v === 'number' && !Number.isInteger(v)) return String(Math.round(v * 1e10) / 1e10); return String(v); }
  function cmpVals(a, b) { const na = Number(a), nb = Number(b); if (!isNaN(na) && !isNaN(nb)) return na - nb; return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0; }

  function makeVariance(sample, sqrt) {
    return {
      init: () => ({ n: 0, s: 0, q: 0 }),
      step: (st, v) => { if (v !== null && v !== undefined && !isNaN(Number(v))) { st.n++; st.s += Number(v); st.q += Number(v) * Number(v); } return st; },
      finalize: st => {
        if (!st || st.n === 0 || (sample && st.n < 2)) return null;
        const mean = st.s / st.n; let v = (st.q - st.n * mean * mean) / (sample ? st.n - 1 : st.n); if (v < 0) v = 0;
        return sqrt ? Math.sqrt(v) : v;
      }
    };
  }

  function install(db) {
    for (const [name, fn] of Object.entries(FUNCS)) {
      const wrapped = function () { return fn.apply(null, arguments); };
      Object.defineProperty(wrapped, 'length', { value: -1 });
      db.create_function(name, wrapped);
    }
    const aggs = { STDDEV: [false, true], STD: [false, true], STDDEV_POP: [false, true], STDDEV_SAMP: [true, true], VARIANCE: [false, false], VAR_POP: [false, false], VAR_SAMP: [true, false] };
    for (const [name, [s, q]] of Object.entries(aggs)) db.create_aggregate(name, makeVariance(s, q));
  }

  /* ---------- Reescriptura de sintaxi MySQL ---------- */
  // Separa el text en trossos de codi i literals/comentaris per no tocar cadenes.
  function splitCode(sql) {
    const out = []; let i = 0, buf = '';
    while (i < sql.length) {
      const c = sql[i], c2 = sql.substr(i, 2);
      if (c === "'" || c === '"') {
        if (buf) { out.push({ code: true, t: buf }); buf = ''; }
        let j = i + 1;
        while (j < sql.length) { if (sql[j] === '\\') { j += 2; continue; } if (sql[j] === c) { if (sql[j + 1] === c) { j += 2; continue; } break; } j++; }
        let lit = sql.slice(i, j + 1);
        if (c === '"') lit = "'" + lit.slice(1, -1).replace(/''/g, "'").replace(/'/g, "''") + "'"; // MySQL: "text" és una cadena
        out.push({ code: false, t: lit.replace(/\\'/g, "''") }); i = j + 1; continue;
      }
      if (c2 === '--' || c === '#') { const j = sql.indexOf('\n', i); const e = j < 0 ? sql.length : j; if (buf) { out.push({ code: true, t: buf }); buf = ''; } out.push({ code: false, t: '' }); i = e; continue; }
      if (c2 === '/*') { const j = sql.indexOf('*/', i + 2); const e = j < 0 ? sql.length : j + 2; if (buf) { out.push({ code: true, t: buf }); buf = ''; } out.push({ code: false, t: ' ' }); i = e; continue; }
      buf += c; i++;
    }
    if (buf) out.push({ code: true, t: buf });
    return out;
  }
  const UNITS = 'MICROSECOND|SECOND|MINUTE|HOUR|DAY|WEEK|MONTH|QUARTER|YEAR';
  function rewrite(sql) {
    const parts = splitCode(sql);
    // treballam amb marcadors per als literals perquè les regex puguin veure tota l'expressió
    const lits = [];
    let s = parts.map(p => (p.code ? p.t : (lits.push(p.t), '\u0001' + (lits.length - 1) + '\u0002'))).join('');
    s = s.replace(/\bFROM\s+DUAL\b/gi, '');
    s = s.replace(/\bCURRENT_DATE\b(?!\s*\()/gi, 'CURDATE()').replace(/\bCURRENT_TIMESTAMP\b(?!\s*\()/gi, 'NOW()').replace(/\bLOCALTIME\b(?!\s*\()/gi, 'NOW()');
    s = s.replace(new RegExp('\\b(TIMESTAMPDIFF|TIMESTAMPADD)\\s*\\(\\s*(' + UNITS + ')\\s*,', 'gi'), (m, f, u) => f + "('" + u.toUpperCase() + "',");
    s = s.replace(new RegExp('\\bEXTRACT\\s*\\(\\s*(' + UNITS + ')\\s+FROM\\b', 'gi'), (m, u) => "EXTRACT('" + u.toUpperCase() + "',");
    // expr +/- INTERVAL n UNITAT  ->  DATE_ADD(expr, +/-n, 'UNITAT')
    const operand = "((?:\\b\\w+\\s*\\([^()]*\\))|\\u0001\\d+\\u0002|[\\w.`]+)";
    s = s.replace(new RegExp(operand + '\\s*([+-])\\s*INTERVAL\\s+(-?\\d+(?:\\.\\d+)?|\\([^()]*\\)|[\\w.`]+)\\s+(' + UNITS + ')\\b', 'gi'),
      (m, a, sign, n, u) => 'DATE_ADD(' + a + ', ' + (sign === '-' ? '-' : '') + '(' + n + "), '" + u.toUpperCase() + "')");
    s = s.replace(new RegExp('\\bINTERVAL\\s+(-?\\d+(?:\\.\\d+)?|\\([^()]*\\)|[\\w.`]+)\\s+(' + UNITS + ')\\b', 'gi'), (m, n, u) => n + ", '" + u.toUpperCase() + "'");
    s = s.replace(/\b(ADDDATE)\s*\(/gi, 'DATE_ADD(').replace(/\b(SUBDATE)\s*\(/gi, 'DATE_SUB(');
    s = s.replace(/\bSEPARATOR\s+(\u0001\d+\u0002)/gi, ', $1');
    s = s.replace(/(\S+)\s+DIV\s+(\S+)/gi, 'CAST($1 / $2 AS INTEGER)');
    s = rewriteAllAny(s);
    // divisió decimal com MySQL: a / b  ->  a * 1.0 / b
    s = s.replace(/\//g, '*1.0/');
    return s.replace(/\u0001(\d+)\u0002/g, (m, i) => lits[+i]);
  }

  // x OP ALL (SELECT e ...)  ->  NOT EXISTS (SELECT 1 FROM (SELECT e AS _v ...) _q WHERE NOT (x OP _q._v))
  // x OP ANY|SOME (SELECT e ...)  ->  EXISTS (SELECT 1 FROM (SELECT e AS _v ...) _q WHERE x OP _q._v)
  function matchParen(s, open) {
    let d = 0;
    for (let i = open; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')') { d--; if (d === 0) return i; } }
    return -1;
  }
  function aliasFirstItem(sub) {
    const m = sub.match(/^\s*SELECT\s+(DISTINCT\s+)?/i); if (!m) return null;
    let d = 0, i = m[0].length, end = -1, comma = -1;
    for (; i < sub.length; i++) {
      const c = sub[i];
      if (c === '(') d++; else if (c === ')') d--;
      else if (d === 0 && c === ',' && comma < 0) comma = i;
      else if (d === 0 && /\bFROM\b/i.test(sub.substr(i, 5)) && /\W/.test(sub[i - 1] || ' ')) { end = i; break; }
    }
    const stop = comma >= 0 && (end < 0 || comma < end) ? comma : end < 0 ? sub.length : end;
    const item = sub.slice(m[0].length, stop).trim();
    const am = item.match(/\s(?:AS\s+)?([A-Za-z_]\w*)$/i);
    if (am && !/^(END)$/i.test(am[1]) && /\s/.test(item)) return { sub, col: am[1] };
    return { sub: sub.slice(0, stop).replace(/\s*$/, '') + ' AS _v ' + sub.slice(stop), col: '_v' };
  }
  function rewriteAllAny(s) {
    const re = /((?:\b\w+\s*\([^()]*\))|[\w.`]+)\s*(>=|<=|<>|!=|=|>|<)\s*(ALL|ANY|SOME)\s*\(/i;
    for (let guard = 0; guard < 20; guard++) {
      const m = re.exec(s); if (!m) break;
      const open = m.index + m[0].length - 1, close = matchParen(s, open); if (close < 0) break;
      const a = aliasFirstItem(s.slice(open + 1, close)); if (!a) break;
      const cond = `${m[1]} ${m[2]} _q.${a.col}`;
      const rep = /ALL/i.test(m[3]) ? `NOT EXISTS (SELECT 1 FROM (${a.sub}) _q WHERE NOT (${cond}))` : `EXISTS (SELECT 1 FROM (${a.sub}) _q WHERE ${cond})`;
      s = s.slice(0, m.index) + rep + s.slice(close + 1);
    }
    return s;
  }

  /* ---------- Comparador flexible ---------- */
  const TOL = 0.0105;
  function normCell(v) {
    if (v === null || v === undefined) return { n: null, s: '∅' };
    if (typeof v === 'number') return { n: v, s: null };
    if (v instanceof Uint8Array) return { n: null, s: '[blob]' };
    let s = String(v).trim();
    if (/^-?\d+(\.\d+)?$/.test(s)) return { n: Number(s), s: null };
    s = s.replace(/^(\d{4}-\d{2}-\d{2}) 00:00:00$/, '$1');
    return { n: null, s: s.toLowerCase() };
  }
  function cellEq(a, b) {
    if (a.n !== null && b.n !== null) return Math.abs(a.n - b.n) <= TOL + Math.abs(b.n) * 1e-9;
    if (a.n !== null || b.n !== null) return false;
    return a.s === b.s;
  }
  const cellKey = c => (c.n !== null ? 'n' + Math.round(c.n * 50) : 's' + c.s);
  const sortCells = col => col.slice().sort((x, y) => (x.n !== null && y.n !== null ? x.n - y.n : x.n !== null ? -1 : y.n !== null ? 1 : x.s < y.s ? -1 : x.s > y.s ? 1 : 0));

  // expected/got: {columns:[], values:[[]]}. ord: null | true | [colIdx...]
  function compare(expected, got, ord) {
    const E = expected.values.map(r => r.map(normCell));
    const G = got.values.map(r => r.map(normCell));
    const ec = expected.columns.length, gc = got.columns.length;
    if (gc !== ec) return { ok: false, code: 'cols', msg: `El resultat té ${gc} ${gc === 1 ? 'columna' : 'columnes'} i se n'esperen ${ec}.` };
    if (G.length !== E.length) return { ok: false, code: 'rows', msg: `El resultat té ${G.length} ${G.length === 1 ? 'fila' : 'files'} i se n'esperen ${E.length}.` };
    // assignació de columnes: per cada columna esperada, una columna de l'alumne amb els mateixos valors
    const eCols = [...Array(ec).keys()].map(j => sortCells(E.map(r => r[j])));
    const gCols = [...Array(gc).keys()].map(j => sortCells(G.map(r => r[j])));
    const candidates = eCols.map(ecol => gCols.map((gcol, k) => k).filter(k => gCols[k].every((c, i) => cellEq(c, ecol[i]))));
    const map = new Array(ec).fill(-1); const used = new Set();
    function assign(j) {
      if (j === ec) return true;
      const order = candidates[j].slice().sort((a, b) => (a === j ? -1 : b === j ? 1 : a - b));
      for (const k of order) { if (used.has(k)) continue; used.add(k); map[j] = k; if (assign(j + 1)) return true; used.delete(k); }
      return false;
    }
    if (!assign(0)) {
      const bad = candidates.findIndex(c => c.length === 0);
      return { ok: false, code: 'vals', msg: bad >= 0 ? `Cap columna teva coincideix amb els valors esperats de «${expected.columns[bad]}».` : 'Els valors de les columnes no coincideixen amb els esperats.' };
    }
    // comparació de files (multiconjunt) amb el mapatge trobat
    const reordered = G.map(r => map.map(k => r[k]));
    const key = r => r.map(cellKey).join('|');
    const pool = new Map();
    for (const r of reordered) { const k = key(r); pool.set(k, (pool.get(k) || 0) + 1); }
    for (const r of E) {
      const k = key(r); let n = pool.get(k);
      if (n) { pool.set(k, n - 1); continue; }
      // tolerància a vores d'arrodoniment: cerca lineal
      const idx = reordered.findIndex(g => g.every((c, i) => cellEq(c, r[i])) && (pool.get(key(g)) || 0) > 0);
      if (idx < 0) return { ok: false, code: 'rows-vals', msg: 'Les files no coincideixen: les columnes tenen els valors correctes però combinats de manera diferent (revisa els JOIN o l\'agrupació).' };
      pool.set(key(reordered[idx]), pool.get(key(reordered[idx])) - 1);
    }
    if (ord) {
      const cols = ord === true ? [...Array(ec).keys()] : ord;
      const keyOf = (row, j) => {
        if (typeof j === 'number') return row[j];
        const m = /^c\[(\d+)\]([+-])c\[(\d+)\]$/.exec(j);
        const a = row[+m[1]].n, b = row[+m[3]].n;
        return normCell(a === null || b === null ? null : m[2] === '+' ? a + b : a - b);
      };
      for (let i = 0; i < E.length; i++) {
        if (!cols.every(j => cellEq(keyOf(reordered[i], j), keyOf(E[i], j)))) return { ok: false, code: 'order', msg: 'Les dades són correctes però l\'ordre de les files no ho és.' };
      }
    }
    return { ok: true };
  }

  const api = { install, rewrite, compare, TODAY, splitCode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MySQLCompat = api;
})(typeof window !== 'undefined' ? window : globalThis);
