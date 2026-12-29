/* Motor d'importació del laboratori (Tema 6 · 6.6): LOAD DATA, INSERT/UPDATE/DELETE, DDL, variables,
   avisos (SHOW WARNINGS), claus forànies, JSON (validació, funcions, JSON_TABLE) i l'assistent d'importació del Workbench.
   S'endolla a ExportSim (sim.js): totes les sentències passen per aquí i, si no són d'importació, van a la base.
   El comportament s'ha contrastat amb MySQL 8.0 real (test/imp_test.js). Tot passa al navegador de cada alumne. */
(function (root) {
  'use strict';
  const S = root.ExportSim, _ = S._;
  if (!S || !_) throw new Error('sim-import.js necessita sim.js');
  const { amagaLiterals, llegeixLit, resolTaula, registra, formataCol, filesTaula, nFiles } = _;
  const resolDb = S.resolDb;
  const CLI = S.CLI;

  /* ================= errors ================= */
  class ErrMy extends Error { constructor(codi, estat, msg) { super(msg); this.my = { codi, estat, msg }; } }
  const E = (codi, estat, msg) => new ErrMy(codi, estat, msg);
  const errSintaxi = prop => E(1064, '42000', 'You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near \'' + String(prop || '').slice(0, 40) + '\' at line 1');
  const qn = x => '`' + x + '`';

  /* ================= bytes i jocs de caràcters ================= */
  const CP = [0x20AC, 0x81, 0x201A, 0x192, 0x201E, 0x2026, 0x2020, 0x2021, 0x2C6, 0x2030, 0x160, 0x2039, 0x152, 0x8D, 0x17D, 0x8F, 0x90, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x2DC, 0x2122, 0x161, 0x203A, 0x153, 0x9D, 0x17E, 0x178];
  const CP_INV = new Map(CP.map((c, i) => [c, 0x80 + i]));
  const enc8 = new TextEncoder();
  function bytesDe(f) { // fitxer del simulador {text, enc, gz} -> bytes
    let b;
    if (f.enc === 'latin1') { b = new Uint8Array(f.text.length); for (let i = 0; i < f.text.length; i++) { const c = f.text.charCodeAt(i); b[i] = c < 0x80 || (c >= 0xA0 && c <= 0xFF) ? c : CP_INV.has(c) ? CP_INV.get(c) : 0x3F; } }
    else b = enc8.encode(f.text);
    if (f.gz) { const g = new Uint8Array(b.length + 10); g.set([0x1F, 0x8B, 0x08, 0, 0, 0, 0, 0, 0, 3]); g.set(b, 10); b = g; }
    return b;
  }
  function decLatin1(b, i, j) { let s = ''; for (let k = i; k < j; k++) { const c = b[k]; s += String.fromCharCode(c >= 0x80 && c < 0xA0 ? CP[c - 0x80] : c); } return s; }
  function decUtf8(b, i, j) { // retorna { s } o { err: posició del primer byte invàlid }
    let s = '', k = i;
    while (k < j) {
      const c = b[k];
      if (c < 0x80) { s += String.fromCharCode(c); k++; continue; }
      const n = c >= 0xF0 && c <= 0xF4 ? 3 : c >= 0xE0 && c < 0xF0 ? 2 : c >= 0xC2 && c < 0xE0 ? 1 : -1;
      if (n < 0) return { err: k, s };
      let cp = c & (n === 3 ? 7 : n === 2 ? 15 : 31);
      for (let t = 1; t <= n; t++) { const x = k + t < j ? b[k + t] : undefined; if (x === undefined || (x & 0xC0) !== 0x80) return { err: k, s }; cp = cp * 64 + (x & 63); }
      if ((n === 2 && cp < 0x800) || (n === 3 && (cp < 0x10000 || cp > 0x10FFFF)) || (cp >= 0xD800 && cp <= 0xDFFF)) return { err: k, s };
      s += String.fromCodePoint(cp); k += n + 1;
    }
    return { s };
  }
  const nomCs = cs => { cs = String(cs || 'utf8mb4').toLowerCase(); return cs === 'utf8' || cs === 'utf8mb3' ? 'utf8mb3' : cs; };
  function decodifica(b, i, j, cs) { // segons el CHARACTER SET de MySQL
    cs = nomCs(cs);
    if (cs === 'latin1' || cs === 'cp1252') return { s: decLatin1(b, i, j) };
    if (cs === 'ascii') { for (let k = i; k < j; k++) if (b[k] > 127) return { err: k, s: decLatin1(b, i, k) }; return { s: decLatin1(b, i, j) }; }
    return decUtf8(b, i, j);
  }
  const decLaxe = (b, i, j) => { const r = []; let k = i; while (k < j) { const d = decUtf8(b, k, j); r.push(d.s); if (d.err === undefined) break; r.push('?'); k = d.err + 1; } return r.join(''); };
  const bytesUtf8 = s => enc8.encode(String(s)).length;

  /* ================= JSON (format de MySQL, missatges de rapidjson) ================= */
  class JNum { constructor(t, d) { this.t = t; this.d = d; } valueOf() { return Number(this.t); } }
  function jsonParse(txt) { // retorna valor o llança { msg, pos (en bytes) }
    const s = String(txt); let i = 0;
    const pos = k => bytesUtf8(s.slice(0, k));
    const fail = (msg, k) => { throw { jsonErr: true, msg, pos: pos(k === undefined ? i : k) }; };
    const ws = () => { while (i < s.length && ' \t\n\r'.includes(s[i])) i++; };
    function val() {
      ws(); const c = s[i];
      if (c === '{') {
        i++; const o = new Map(); ws();
        if (s[i] === '}') { i++; return o; }
        for (;;) {
          ws(); if (s[i] !== '"') fail('Missing a name for object member.');
          const k = str(); ws(); if (s[i] !== ':') fail('Missing a colon after a name of object member.'); i++;
          o.set(k, val()); ws();
          if (s[i] === ',') { i++; continue; }
          if (s[i] === '}') { i++; return o; }
          fail('Missing a comma or \'}\' after an object member.');
        }
      }
      if (c === '[') {
        i++; const a = []; ws();
        if (s[i] === ']') { i++; return a; }
        for (;;) {
          a.push(val()); ws();
          if (s[i] === ',') { i++; continue; }
          if (s[i] === ']') { i++; return a; }
          fail('Missing a comma or \']\' after an array element.');
        }
      }
      if (c === '"') return str();
      if (c === '-' || (c >= '0' && c <= '9')) {
        const ini = i; let d = false; if (s[i] === '-') i++;
        if (s[i] === '0') i++; else if (s[i] >= '1' && s[i] <= '9') { while (s[i] >= '0' && s[i] <= '9') i++; } else fail('Invalid value.', ini);
        if (s[i] === '.') { i++; d = true; if (!(s[i] >= '0' && s[i] <= '9')) fail('Miss fraction part in number.'); while (s[i] >= '0' && s[i] <= '9') i++; }
        if (s[i] === 'e' || s[i] === 'E') { i++; d = true; if (s[i] === '+' || s[i] === '-') i++; if (!(s[i] >= '0' && s[i] <= '9')) fail('Miss exponent in number.'); while (s[i] >= '0' && s[i] <= '9') i++; }
        const t = s.slice(ini, i);
        if (!d && Math.abs(Number(t)) > 9223372036854775807) d = true;
        return new JNum(t, d);
      }
      for (const [w, v] of [['true', true], ['false', false], ['null', null]]) if (s.startsWith(w, i)) { i += w.length; return v; }
      if (i >= s.length) fail(i === 0 || !s.trim() ? 'The document is empty.' : 'Invalid value.');
      fail('Invalid value.');
    }
    function str() {
      i++; let o = '';
      for (;;) {
        if (i >= s.length) fail('Missing a closing quotation mark in string.');
        const c = s[i];
        if (c === '"') { i++; return o; }
        if (c === '\\') {
          const n = s[i + 1]; const m = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }[n];
          if (m !== undefined) { o += m; i += 2; continue; }
          if (n === 'u') { const h = s.slice(i + 2, i + 6); if (!/^[0-9a-fA-F]{4}$/.test(h)) fail('Incorrect hex digit after \\u escape in string.', i + 2); o += String.fromCharCode(parseInt(h, 16)); i += 6; continue; }
          fail('Invalid escape character in string.', i + 1);
        }
        if (c < ' ') fail('Invalid encoding in string.');
        o += c; i++;
      }
    }
    ws(); if (i >= s.length) fail('The document is empty.');
    const v = val(); ws();
    if (i < s.length) fail('The document root must not be followed by other values.');
    return v;
  }
  const ordreClaus = (a, b) => { const la = bytesUtf8(a), lb = bytesUtf8(b); if (la !== lb) return la - lb; const ba = enc8.encode(a), bb = enc8.encode(b); for (let k = 0; k < ba.length; k++) if (ba[k] !== bb[k]) return ba[k] - bb[k]; return 0; };
  function fmtDouble(x) { if (!isFinite(x)) return String(x); if (Number.isInteger(x) && Math.abs(x) < 1e15) return x.toFixed(1); return String(x).replace('e+', 'e'); }
  function jsonStr(s) { return '"' + String(s).replace(/[\\"\u0000-\u001f]/g, c => ({ '"': '\\"', '\\': '\\\\', '\b': '\\b', '\f': '\\f', '\n': '\\n', '\r': '\\r', '\t': '\\t' })[c] || '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '"'; }
  function jsonText(v, claus) { // serialització de MySQL
    if (v === null) return 'null';
    if (v === true || v === false) return String(v);
    if (v instanceof JNum) return v.d ? fmtDouble(Number(v.t)) : String(BigInt(v.t));
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : fmtDouble(v);
    if (typeof v === 'string') return jsonStr(v);
    if (Array.isArray(v)) return '[' + v.map(x => jsonText(x, claus)).join(', ') + ']';
    if (v instanceof Map) return '{' + [...v.keys()].sort(ordreClaus).map(k => { const kd = claus && claus[k]; const x = v.get(k); return jsonStr(k) + ': ' + (kd && kd.k === 'dec' && x instanceof JNum ? Number(x.t).toFixed(kd.s) : jsonText(x, kd && kd.claus)); }).join(', ') + '}';
    return jsonStr(String(v));
  }
  const jsonNorm = (txt, claus) => { try { return jsonText(jsonParse(txt), claus); } catch (e) { return String(txt); } };
  const tipusJson = v => v === null ? 'NULL' : typeof v === 'boolean' ? 'BOOLEAN' : v instanceof JNum ? (v.d ? 'DOUBLE' : 'INTEGER') : typeof v === 'string' ? 'STRING' : Array.isArray(v) ? 'ARRAY' : 'OBJECT';
  function escalar(v) { // valor JSON -> valor SQL (per a ->> , JSON_VALUE, JSON_TABLE)
    if (v === null || v === undefined) return null;
    if (v instanceof JNum) return v.d ? Number(v.t) : (Math.abs(Number(v.t)) <= Number.MAX_SAFE_INTEGER ? Number(v.t) : v.t);
    if (typeof v === 'string') return v;
    if (typeof v === 'boolean') return String(v);
    return jsonText(v);
  }
  // camins JSON: $, .clau, ."clau", .*, [n], [*], [last], [last-n], **
  function parsePath(p) {
    const s = String(p).trim(); let i = 0; const passos = [];
    const err = () => { throw E(3143, '42000', 'Invalid JSON path expression. The error is around character position ' + (i + 1) + '.'); };
    if (s[0] !== '$') err(); i = 1;
    while (i < s.length) {
      while (s[i] === ' ') i++;
      if (i >= s.length) break;
      if (s[i] === '.') {
        i++; while (s[i] === ' ') i++;
        if (s[i] === '*') { passos.push({ t: '*' }); i++; continue; }
        if (s[i] === '"') { let k = '', j = i + 1; while (j < s.length && s[j] !== '"') { if (s[j] === '\\') j++; k += s[j]; j++; } if (j >= s.length) err(); passos.push({ t: 'k', k }); i = j + 1; continue; }
        const m = s.slice(i).match(/^[A-Za-z_$\u00C0-\uFFFF][\w$\u00C0-\uFFFF]*/); if (!m) err();
        passos.push({ t: 'k', k: m[0] }); i += m[0].length; continue;
      }
      if (s[i] === '[') {
        const j = s.indexOf(']', i); if (j < 0) err();
        const x = s.slice(i + 1, j).trim();
        if (x === '*') passos.push({ t: '[*]' });
        else if (/^\d+$/.test(x)) passos.push({ t: 'i', n: +x });
        else if (/^last(\s*-\s*\d+)?$/.test(x)) passos.push({ t: 'last', n: +(x.match(/\d+/) || [0])[0] });
        else if (/^(\d+|last(\s*-\s*\d+)?)\s+to\s+(\d+|last(\s*-\s*\d+)?)$/.test(x)) { const [a, b] = x.split(/\s+to\s+/); passos.push({ t: 'rang', a, b }); }
        else err();
        i = j + 1; continue;
      }
      if (s.startsWith('**', i)) { passos.push({ t: '**' }); i += 2; continue; }
      err();
    }
    passos.wild = passos.some(x => ['*', '[*]', '**', 'rang'].includes(x.t));
    return passos;
  }
  function avalua(doc, passos) {
    let act = [doc];
    const idx = (a, x) => x === undefined ? 0 : /^\d+$/.test(x) ? +x : a.length - 1 - +(x.match(/\d+/) || [0])[0];
    for (const p of passos) {
      const nou = [];
      for (const v of act) {
        if (p.t === 'k') { if (v instanceof Map && v.has(p.k)) nou.push(v.get(p.k)); }
        else if (p.t === '*') { if (v instanceof Map) [...v.keys()].sort(ordreClaus).forEach(k => nou.push(v.get(k))); }
        else if (p.t === '[*]') { if (Array.isArray(v)) nou.push(...v); }
        else if (p.t === 'i') { if (Array.isArray(v)) { if (p.n < v.length) nou.push(v[p.n]); } else if (p.n === 0) nou.push(v); }
        else if (p.t === 'last') { if (Array.isArray(v)) { const k = v.length - 1 - p.n; if (k >= 0) nou.push(v[k]); } else if (p.n === 0) nou.push(v); }
        else if (p.t === 'rang') { if (Array.isArray(v)) { const a = idx(v, p.a), b = Math.min(idx(v, p.b), v.length - 1); for (let k = Math.max(0, a); k <= b; k++) nou.push(v[k]); } }
        else if (p.t === '**') { const rec = x => { nou.push(x); if (x instanceof Map) [...x.values()].forEach(rec); else if (Array.isArray(x)) x.forEach(rec); }; rec(v); }
      }
      act = nou;
    }
    return act;
  }

  /* ================= dates ================= */
  const diesMes = (y, m) => [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  const p2 = n => String(n).padStart(2, '0');
  // text -> { y, m, d, h, mi, s, hora:bool, espais } | { err:'format' } ; com str_to_datetime de MySQL (prou per a classe)
  function llegeixData(txt) {
    let s = String(txt); const espais = /^\s/.test(s); s = s.trim();
    let m;
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})(?:(\d{2})(\d{2})(\d{2}))?$/))) return { y: +m[1], m: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0), hora: !!m[4], espais };
    if ((m = s.match(/^(\d{2})(\d{2})(\d{2})$/))) { const y = +m[1]; return { y: y < 70 ? 2000 + y : 1900 + y, m: +m[2], d: +m[3], h: 0, mi: 0, s: 0, hora: false, espais }; }
    m = s.match(/^(\d{4}|\d{2})[-\/.:_](\d{1,2})[-\/.:_](\d{1,2})(?:(?:\s+|T)(\d{1,2})(?:[:.](\d{1,2})(?:[:.](\d{1,2})(?:\.(\d{1,6}))?)?)?)?$/);
    if (!m) return { err: 'format' };
    let y = +m[1]; if (m[1].length === 2) y = y < 70 ? 2000 + y : 1900 + y;
    return { y, m: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0), hora: m[4] !== undefined, espais };
  }
  function validaData(o, ambHora) { // 'ok' | 'format' (mes>12...) | 'rang' (dia inexistent, data zero)
    if (o.m > 12 || o.d > 31 || o.h > 23 || o.mi > 59 || o.s > 59) return 'format';
    if (o.y === 0 && o.m === 0 && o.d === 0) return 'rang';
    if (o.m === 0 || o.d === 0) return 'rang';
    if (o.d > diesMes(o.y, o.m)) return 'rang';
    return 'ok';
  }
  const textData = o => String(o.y).padStart(4, '0') + '-' + p2(o.m) + '-' + p2(o.d);
  const textDataHora = o => textData(o) + ' ' + p2(o.h) + ':' + p2(o.mi) + ':' + p2(o.s);
  const MESOS_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  function strToDate(v, f) { // STR_TO_DATE de MySQL; retorna text o null (i avís 1411)
    if (v === null || v === undefined || f === null || f === undefined) return null;
    const s = String(v), fmt = String(f); let i = 0;
    const o = { y: 0, m: 0, d: 0, h: 0, mi: 0, s: 0, pm: null }; let hora = false, data = false;
    const num = (min, max) => { const m = s.slice(i).match(new RegExp('^\\d{' + min + ',' + max + '}')); if (!m) return null; i += m[0].length; return +m[0]; };
    for (let k = 0; k < fmt.length; k++) {
      const c = fmt[k];
      if (c !== '%') { if (/\s/.test(c)) { while (/\s/.test(s[i] || '')) i++; continue; } if (s[i] !== c) return fail(); i++; continue; }
      const t = fmt[++k]; let x;
      switch (t) {
        case 'd': case 'e': x = num(1, 2); if (x === null) return fail(); o.d = x; data = true; break;
        case 'm': case 'c': x = num(1, 2); if (x === null) return fail(); o.m = x; data = true; break;
        case 'Y': x = num(1, 4); if (x === null) return fail(); o.y = x < 100 && i <= 2 ? (x < 70 ? 2000 + x : 1900 + x) : x; data = true; break;
        case 'y': x = num(1, 2); if (x === null) return fail(); o.y = x < 70 ? 2000 + x : 1900 + x; data = true; break;
        case 'H': case 'k': case 'h': case 'I': case 'l': x = num(1, 2); if (x === null) return fail(); o.h = x; hora = true; break;
        case 'i': x = num(1, 2); if (x === null) return fail(); o.mi = x; hora = true; break;
        case 's': case 'S': x = num(1, 2); if (x === null) return fail(); o.s = x; hora = true; break;
        case 'f': x = num(1, 6); if (x === null) return fail(); break;
        case 'p': { const m = s.slice(i).match(/^(AM|PM)/i); if (!m) return fail(); o.pm = m[1].toUpperCase() === 'PM'; i += 2; break; }
        case 'T': { const m = s.slice(i).match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})/); if (!m) return fail(); o.h = +m[1]; o.mi = +m[2]; o.s = +m[3]; i += m[0].length; hora = true; break; }
        case 'b': case 'M': { const m = s.slice(i).match(/^[A-Za-z]+/); if (!m) return fail(); const w = m[0].toLowerCase(); const n = MESOS_EN.findIndex(x => t === 'b' ? x.slice(0, 3) === w : x === w); if (n < 0) return fail(); o.m = n + 1; i += m[0].length; data = true; break; }
        case 'j': x = num(1, 3); if (x === null) return fail(); break;
        case '%': if (s[i] !== '%') return fail(); i++; break;
        default: if (s[i] !== t) return fail(); i++;
      }
    }
    if (o.pm !== null) { if (o.h === 12) o.h = 0; if (o.pm) o.h += 12; }
    if (data && validaData(o) !== 'ok' && !(o.y === 0 && o.m === 0 && o.d === 0 && false)) return fail();
    if (hora && (o.h > 23 || o.mi > 59 || o.s > 59)) return fail();
    return hora && data ? textDataHora(o) : data ? textData(o) : p2(o.h) + ':' + p2(o.mi) + ':' + p2(o.s);
    function fail() { AV_FN.push(['Warning', 1411, 'Incorrect datetime value: \'' + s + '\' for function str_to_date']); return null; }
  }

  /* ================= conversió de valors a tipus de columna (com MySQL) ================= */
  // mode: 'E' (estricte: errors) o 'W' (avisos). Retorna { v, av:[[nivell, codi, msg], ...] }.
  const RE_NUM = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/;
  function decimalText(t) { // text numèric (amb exponent) -> [signe, enters, decimals] exactes
    const m = String(t).match(/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/); if (!m) return null;
    let ent = m[2] || '', dec = m[3] || '', e = +(m[4] || 0);
    if (e > 0) { const mv = dec.slice(0, e).padEnd(e, '0'); ent += mv; dec = dec.slice(e); }
    else if (e < 0) { const n = -e; const pad = ent.padStart(n, '0'); dec = pad.slice(pad.length - n) + dec; ent = pad.slice(0, pad.length - n); }
    ent = ent.replace(/^0+/, '');
    return [m[1] === '-' ? '-' : '', ent, dec];
  }
  function arrodoneix(t, sc) { // retorna { text, arrodonit:bool }
    const d = decimalText(t); if (!d) return { text: '0', arrodonit: false };
    let [sg, ent, dec] = d;
    const tall = dec.slice(sc), resta = dec.slice(0, sc).padEnd(sc, '0');
    let digits = (ent || '0') + resta;
    const arrodonit = /[1-9]/.test(tall);
    if (tall && tall[0] >= '5') { // arrodoniment a l'alça (allunyant-se del zero)
      const a = digits.split('').map(Number); let k = a.length - 1;
      while (k >= 0) { if (a[k] === 9) { a[k] = 0; k--; } else { a[k]++; break; } }
      digits = (k < 0 ? '1' : '') + a.join('');
    }
    const e2 = digits.slice(0, digits.length - sc).replace(/^0+(?=\d)/, '') || '0', d2 = digits.slice(digits.length - sc);
    let text = e2 + (sc ? '.' + d2 : '');
    if (/^0(\.0*)?$/.test(text)) sg = '';
    return { text: sg + text, arrodonit };
  }
  function implicit(c) { return c.k === 'int' || c.k === 'real' ? '0' : c.k === 'dec' ? (0).toFixed(c.s || 0) : c.k === 'date' ? '0000-00-00' : c.k === 'datetime' ? '0000-00-00 00:00:00' : c.k === 'enum' ? (c.enumv[0] || '') : c.k === 'json' ? 'null' : ''; }
  function converteix(c, v, fila, mode, T) {
    const av = [], E1 = mode === 'E';
    const W = (codiW, msgW, codiE, msgE) => av.push(E1 ? ['Error', codiE || codiW, msgE || msgW] : ['Warning', codiW, msgW]);
    const N = (codi, msg) => av.push(['Note', codi, msg]);
    const rowS = ' at row ' + fila, trunc = 'Data truncated for column \'' + c.c + '\'' + rowS, rang = 'Out of range value for column \'' + c.c + '\'' + rowS;
    if (v === null || v === undefined) return { v: null, av };
    if (typeof v === 'number') v = Number.isInteger(v) ? String(v) : String(+v.toPrecision(15));
    else if (typeof v === 'boolean') v = v ? '1' : '0';
    else v = String(v);
    const orig = v;
    switch (c.k) {
      case 'int': {
        const t = v.replace(/^[\s]+/, ''); const m = t.match(RE_NUM);
        if (!m) { W(1366, 'Incorrect integer value: \'' + orig + '\' for column \'' + c.c + '\'' + rowS); return { v: '0', av }; }
        if (t.slice(m[0].length).trim()) W(1265, trunc);
        let n = Number(m[0]); n = n < 0 ? -Math.round(-n) : Math.round(n);
        const mn = c.min !== undefined ? c.min : -2147483648, mx = c.max !== undefined ? c.max : 2147483647;
        if (n < mn || n > mx) { W(1264, rang); n = n < mn ? mn : mx; }
        return { v: String(n), av };
      }
      case 'dec': {
        const sc = c.s || 0, p = c.p || 10;
        const t = v.replace(/^\s+/, ''); const m = t.match(RE_NUM);
        if (!m) { W(1366, 'Incorrect decimal value: \'' + orig + '\' for column \'' + c.c + '\'' + rowS); return { v: (0).toFixed(sc), av }; }
        const brossa = !!t.slice(m[0].length).trim();
        if (brossa) { if (E1) { av.push(['Error', 1366, 'Incorrect decimal value: \'' + orig + '\' for column \'' + c.c + '\'' + rowS]); return { v: (0).toFixed(sc), av }; } N(1265, trunc); }
        const r = arrodoneix(m[0], sc);
        if (r.arrodonit) N(1265, trunc);
        const maxE = p - sc; const ent = r.text.replace(/^-/, '').split('.')[0];
        if (ent.replace(/^0+/, '').length > maxE) { W(1264, rang); return { v: (r.text.startsWith('-') ? '-' : '') + '9'.repeat(maxE || 1) + (sc ? '.' + '9'.repeat(sc) : ''), av }; }
        return { v: r.text, av };
      }
      case 'real': {
        const t = v.replace(/^\s+/, ''); const m = t.match(RE_NUM);
        if (!m) { W(1366, 'Incorrect double value: \'' + orig + '\' for column \'' + c.c + '\'' + rowS); return { v: '0', av }; }
        if (t.slice(m[0].length).trim()) W(1265, trunc);
        return { v: String(+Number(m[0]).toPrecision(15)), av };
      }
      case 'date': case 'datetime': {
        const dt = c.k === 'datetime';
        const o = llegeixData(v);
        if (o.espais) av.push(['Warning', 4096, 'Delimiter \' \' in position 0 in datetime value \'' + orig + '\'' + rowS + ' is superfluous and is deprecated. Please remove.']);
        const zero = dt ? '0000-00-00 00:00:00' : '0000-00-00';
        const inc = 'Incorrect ' + (dt ? 'datetime' : 'date') + ' value: \'' + orig + '\' for column \'' + c.c + '\'' + rowS;
        if (o.err) { W(1265, trunc, 1292, inc); return { v: zero, av }; }
        const vd = validaData(o);
        if (vd === 'format') { W(1265, trunc, 1292, inc); return { v: zero, av }; }
        if (vd === 'rang') { W(1264, rang, 1292, inc); return { v: zero, av }; }
        if (!dt && o.hora && (o.h || o.mi || o.s)) N(1265, trunc);
        return { v: dt ? textDataHora(o) : textData(o), av };
      }
      case 'enum': {
        const t = v.replace(/\s+$/, '');
        let x = c.enumv.find(e => e.toLowerCase() === t.toLowerCase());
        if (x === undefined && /^\d+$/.test(t) && +t >= 1 && +t <= c.enumv.length) x = c.enumv[+t - 1];
        if (x === undefined) { W(1265, trunc, 1265, trunc); return { v: '', av }; }
        return { v: x, av };
      }
      case 'json': {
        try { return { v: jsonText(jsonParse(v)), av }; }
        catch (e) { if (!e.jsonErr) throw e; throw E(3140, '22032', 'Invalid JSON text: "' + e.msg + '" at position ' + e.pos + ' in value for column \'' + (T ? T : '?') + '.' + c.c + '\'.'); }
      }
      default: { // cadenes
        let s = v; if (c.fix) s = s.replace(/ +$/, '');
        const ch = [...s];
        if (c.len && ch.length > c.len && c.t !== 'text' && !/text|blob/.test(c.t || '')) {
          const tall = ch.slice(c.len).join('');
          s = ch.slice(0, c.len).join('');
          if (/^ *$/.test(tall)) { if (!c.fix) N(1265, trunc); }
          else W(1265, trunc, 1406, 'Data too long for column \'' + c.c + '\'' + rowS);
        }
        return { v: s, av };
      }
    }
  }

  /* ================= context actual i funcions afegides a SQLite ================= */
  let ACT = { st: null, ctx: null };
  const TG = () => S._trig;   // capa de triggers (sim-triggers.js), si s'ha carregat
  let AV_FN = []; // avisos generats per funcions (STR_TO_DATE...)
  const errFn = (codi, msg) => { throw 'MYSQLERR|' + codi + '|' + msg; }; // eslint-disable-line no-throw-literal
  function docArg(v, n, fn) {
    if (v === null || v === undefined) return undefined;
    if (v instanceof Uint8Array) v = decLaxe(v, 0, v.length);
    if (typeof v === 'number') return new JNum(String(v), !Number.isInteger(v));
    try { return jsonParse(v); } catch (e) { if (!e.jsonErr) throw e; errFn(3141, 'Invalid JSON text in argument ' + n + ' to function ' + fn + ': "' + e.msg + '" at position ' + e.pos + '.'); }
  }
  const pathArg = (p) => { try { return parsePath(p); } catch (e) { if (e && e.my) errFn(e.my.codi, e.my.msg); throw e; } };
  const tornaJson = v => v === undefined ? null : (v instanceof JNum ? (v.d ? Number(v.t) : Number(v.t)) : jsonText(v));
  const FN = {
    LOWER: s => s === null ? null : String(s).toLowerCase(), LCASE: s => s === null ? null : String(s).toLowerCase(),
    UPPER: s => s === null ? null : String(s).toUpperCase(), UCASE: s => s === null ? null : String(s).toUpperCase(),
    LENGTH: s => s === null ? null : s instanceof Uint8Array ? s.length : bytesUtf8(typeof s === 'number' ? String(s) : s), OCTET_LENGTH: s => FN.LENGTH(s),
    HEX: s => { if (s === null) return null; if (typeof s === 'number') return Math.trunc(s).toString(16).toUpperCase(); const b = s instanceof Uint8Array ? s : enc8.encode(String(s)); return [...b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase(); },
    STR_TO_DATE: strToDate,
    ISNULL: x => x === null ? 1 : 0,
    ASCII: s => s === null ? null : (String(s).length ? enc8.encode(String(s))[0] : 0),
    __TRIM: (mode, rem, s) => {
      if (s === null || rem === null) return null;
      s = s instanceof Uint8Array ? decLaxe(s, 0, s.length) : String(s); rem = rem instanceof Uint8Array ? decLaxe(rem, 0, rem.length) : String(rem);
      if (!rem) return s;
      if (mode !== 'T') while (s.startsWith(rem)) s = s.slice(rem.length);
      if (mode !== 'L') while (s.endsWith(rem) && s.length) s = s.slice(0, s.length - rem.length);
      return s;
    },
    __DEC: (x, sc) => { if (x === null) return null; const t = String(typeof x === 'number' ? String(x) : x).trim().match(RE_NUM); return t ? Number(arrodoneix(t[0], sc).text) : 0; },
    __DATA: x => { if (x === null) return null; const o = llegeixData(x); if (o.err || validaData(o) !== 'ok') return null; return textData(o); },
    __DATAHORA: x => { if (x === null) return null; const o = llegeixData(x); if (o.err || validaData(o) !== 'ok') return null; return textDataHora(o); },
    __JSON: x => { if (x === null) return null; if (typeof x === 'number') return String(x); try { return jsonText(jsonParse(x)); } catch (e) { if (!e.jsonErr) throw e; errFn(3141, 'Invalid JSON text in argument 1 to function cast_as_json: "' + e.msg + '" at position ' + e.pos + '.'); } },
    JSON_EXTRACT: (doc, ...ps) => {
      const d = docArg(doc, 1, 'json_extract'); if (d === undefined) return null;
      const P = ps.map(pathArg); let res = [];
      P.forEach(p => res.push(...avalua(d, p)));
      if (!res.length) return null;
      if (P.length > 1 || P[0].wild) return jsonText(res);
      return tornaJson(res[0]);
    },
    JSON_UNQUOTE: x => { if (x === null) return null; if (typeof x === 'number') return x; const s = String(x); if (s.startsWith('"') && s.endsWith('"') && s.length > 1) { try { return jsonParse(s); } catch (e) { return s; } } return s; },
    JSON_TYPE: doc => { const d = docArg(doc, 1, 'json_type'); return d === undefined ? null : tipusJson(d); },
    JSON_LENGTH: (doc, p) => { const d = docArg(doc, 1, 'json_length'); if (d === undefined) return null; let v = d; if (p !== undefined) { const r = avalua(d, pathArg(p)); if (!r.length) return null; v = r[0]; } return Array.isArray(v) ? v.length : v instanceof Map ? v.size : 1; },
    JSON_VALID: doc => { if (doc === null) return null; try { jsonParse(doc instanceof Uint8Array ? decLaxe(doc, 0, doc.length) : doc); return 1; } catch (e) { return 0; } },
    JSON_KEYS: (doc, p) => { const d = docArg(doc, 1, 'json_keys'); if (d === undefined) return null; let v = d; if (p !== undefined) { const r = avalua(d, pathArg(p)); v = r[0]; } return v instanceof Map ? jsonText([...v.keys()].sort(ordreClaus)) : null; },
    JSON_VALUE: (doc, p) => { const d = docArg(doc, 1, 'json_value'); if (d === undefined) return null; const r = avalua(d, pathArg(p)); return r.length ? escalar(r[0]) : null; },
    JSON_CONTAINS_PATH: (doc, mode, ...ps) => { const d = docArg(doc, 1, 'json_contains_path'); if (d === undefined) return null; const t = ps.map(p => avalua(d, pathArg(p)).length > 0); return String(mode).toLowerCase() === 'all' ? (t.every(Boolean) ? 1 : 0) : (t.some(Boolean) ? 1 : 0); },
    JSON_QUOTE: s => s === null ? null : jsonStr(s),
    JSON_PRETTY: doc => { const d = docArg(doc, 1, 'json_pretty'); if (d === undefined) return null; const f = (v, ind) => v instanceof Map ? (v.size ? '{\n' + [...v.keys()].sort(ordreClaus).map(k => ind + '  ' + jsonStr(k) + ': ' + f(v.get(k), ind + '  ')).join(',\n') + '\n' + ind + '}' : '{}') : Array.isArray(v) ? (v.length ? '[\n' + v.map(x => ind + '  ' + f(x, ind + '  ')).join(',\n') + '\n' + ind + ']' : '[]') : jsonText(v); return f(d, ''); },
    LOAD_FILE: p => {
      const { st, ctx } = ACT; if (!st || p === null) return null;
      const u = st.users[ctx && ctx.usuari]; if (!u || !u.file) return null;
      const f = st.server.fs[String(p)]; if (!f) return null;
      if (st.server.secure === null || (st.server.secure && !String(p).startsWith(st.server.secure))) return null;
      return bytesDe(f);
    }
  };
  // les funcions que substitueixen funcions pròpies de SQLite s'han de registrar amb el nombre exacte d'arguments
  // (sql.js identifica cada registre pel nom exacte: per això es varien les majúscules)
  const ARITATS = { LOWER: [1], UPPER: [1], LENGTH: [1], OCTET_LENGTH: [1], HEX: [1], JSON_TYPE: [1, 2], JSON_VALID: [1], JSON_QUOTE: [1], JSON_EXTRACT: [2, 3] };
  const variant = (nom, k) => nom.split('').map((ch, i) => (k >> (i % 3)) & 1 ? ch.toLowerCase() : ch.toUpperCase()).join('');
  function instalFn(db) {
    if (!db.sql || db.sql.__imp) return;
    for (const [nom, fn] of Object.entries(FN)) {
      const ns = [-1].concat(ARITATS[nom] || []);
      ns.forEach((na, k) => {
        const w = function () { return fn.apply(null, arguments); };
        Object.defineProperty(w, 'length', { value: na });
        db.sql.create_function(k ? variant(nom, k) : nom, w);
      });
    }
    db.sql.__imp = true;
  }

  /* ================= reescriptura de l'SQL de MySQL per a SQLite ================= */
  function trossosLit(sql) { // separa codi i literals: [{c:true,t}|{lit:valor,t}|{q:'`',t}]
    const out = []; let i = 0, b = '';
    while (i < sql.length) {
      const c = sql[i];
      if (c === '\'' || c === '"') { if (b) out.push({ c: true, t: b }); b = ''; const r = llegeixLit(sql, i); out.push({ lit: r[0], t: sql.slice(i, r[1]) }); i = r[1]; continue; }
      if (c === '`') { const j = sql.indexOf('`', i + 1); const k = j < 0 ? sql.length : j + 1; b += sql.slice(i, k); i = k; continue; }
      if (c === '-' && sql[i + 1] === '-' && /\s/.test(sql[i + 2] || ' ')) { const j = sql.indexOf('\n', i); i = j < 0 ? sql.length : j; continue; }
      if (c === '#') { const j = sql.indexOf('\n', i); i = j < 0 ? sql.length : j; continue; }
      if (c === '/' && sql[i + 1] === '*' && sql[i + 2] !== '!') { const j = sql.indexOf('*/', i + 2); i = j < 0 ? sql.length : j + 2; b += ' '; continue; }
      b += c; i++;
    }
    if (b) out.push({ c: true, t: b });
    return out;
  }
  const litSqlite = v => '\'' + String(v).replace(/'/g, '\'\'') + '\'';
  function litDeValor(x) { // valor de variable -> literal SQL
    if (x === null || x === undefined) return 'NULL';
    if (typeof x === 'number') return String(x);
    return litSqlite(x);
  }
  function parenFi(h, ini) { let d = 0; for (let j = ini; j < h.length; j++) { if (h[j] === '(') d++; else if (h[j] === ')') { d--; if (!d) return j; } } return -1; }
  function partNivell0(h, re) { // posicions (al nivell 0 de parèntesis) on coincideix re
    const out = []; let d = 0;
    for (let j = 0; j < h.length; j++) {
      const c = h[j]; if (c === '(') d++; else if (c === ')') d--;
      else if (d === 0) { re.lastIndex = j; const m = re.exec(h); if (m && m.index === j) { out.push([j, m[0].length]); j += m[0].length - 1; } }
    }
    return out;
  }
  function divideix(text, sep) { // divideix per comes (o sep) al nivell 0, respectant literals
    const h = amagaLiterals(text); const out = []; let d = 0, ini = 0;
    for (let j = 0; j < h.length; j++) { const c = h[j]; if (c === '(') d++; else if (c === ')') d--; else if (d === 0 && c === (sep || ',')) { out.push(text.slice(ini, j)); ini = j + 1; } }
    out.push(text.slice(ini));
    return out.map(x => x.trim()).filter((x, k, a) => x !== '' || a.length > 1);
  }
  function varSessio(ctx, st, nom, global) {
    const n = nom.toLowerCase();
    if (n === 'local_infile') return st.server.localInfile ? 1 : 0;
    if (n === 'foreign_key_checks') return ctx.fkc === false ? 0 : 1;
    if (n === 'sql_safe_updates') return ctx.on === 'wb' && ctx.safe !== false ? 1 : 0;
    if (n === 'sql_mode') return modeSql(ctx);
    if (n === 'secure_file_priv') return st.server.secure;
    if (n === 'version') return S.VER;
    if (n === 'autocommit' || n === 'unique_checks') return 1;
    if (n === 'character_set_database' || n === 'character_set_client' || n === 'character_set_server' || n === 'character_set_connection' || n === 'character_set_results') return 'utf8mb4';
    if (n === 'collation_database' || n === 'collation_connection') return 'utf8mb4_0900_ai_ci';
    if (n === 'max_allowed_packet') return 67108864;
    if (n === 'warning_count') return (ctx.avisosAnt || []).filter(a => a[0] !== 'Error').length;
    if (n === 'error_count') return (ctx.avisosAnt || []).filter(a => a[0] === 'Error').length;
    throw E(1193, 'HY000', 'Unknown system variable \'' + nom + '\'');
  }
  const MODE_DEF = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';
  const modeSql = ctx => ctx.sqlMode === undefined ? MODE_DEF : ctx.sqlMode;
  const estricte = ctx => /STRICT_(TRANS|ALL)_TABLES/i.test(modeSql(ctx));

  // transforma un fragment d'SQL: literals, ->, ->>, TRIM(... FROM ...), CAST/CONVERT, <=>, @@vars i @vars
  // op.params: deixa les @vars com a paràmetres de SQLite (per a LOAD DATA ... SET)
  function transforma(sql, ctx, st, op) {
    op = op || {};
    const parts = trossosLit(sql);
    const lits = [];
    let s = parts.map(p => p.c ? p.t : (lits.push(litSqlite(p.lit)), '\u0001' + (lits.length - 1) + '\u0002')).join('');
    // introductors i hexadecimals
    s = s.replace(/\b_(utf8mb4|utf8|latin1|binary)\s*(?=\u0001)/gi, '').replace(/\bN(?=\u0001)/g, '');
    s = s.replace(/\b0x([0-9A-Fa-f]+)\b/g, (m, h) => 'X\'' + (h.length % 2 ? '0' + h : h) + '\'');
    // ->> i ->
    s = s.replace(/((?:`[^`]+`|\w+)(?:\.(?:`[^`]+`|\w+))*)\s*->>\s*(\u0001\d+\u0002)/g, 'JSON_UNQUOTE(JSON_EXTRACT($1, $2))');
    s = s.replace(/((?:`[^`]+`|\w+)(?:\.(?:`[^`]+`|\w+))*)\s*->\s*(\u0001\d+\u0002)/g, 'JSON_EXTRACT($1, $2)');
    s = s.replace(/<=>/g, ' IS ');
    // funcions amb sintaxi especial
    let guard = 0, re = /\b(TRIM|CAST|CONVERT)\s*\(/gi, m;
    while ((m = re.exec(s)) && guard++ < 200) {
      const ini = m.index + m[0].length - 1, fi = parenFi(s, ini); if (fi < 0) break;
      const dins = s.slice(ini + 1, fi), f = m[1].toUpperCase(); let nou = null;
      if (f === 'TRIM') {
        const mm = dins.match(/^\s*(BOTH|LEADING|TRAILING)?\s*([\s\S]*?)\s*\bFROM\b\s*([\s\S]+)$/i);
        if (mm && (mm[1] || mm[2])) nou = '__TRIM(\'' + ((mm[1] || 'BOTH')[0].toUpperCase()) + '\', ' + (mm[2].trim() || '\' \'') + ', ' + mm[3] + ')';
      } else {
        let expr, tipus;
        const using = dins.match(/^([\s\S]+?)\s+USING\s+(\w+)\s*$/i);
        if (f === 'CONVERT' && using) nou = '(' + using[1] + ')';
        else {
          const k = f === 'CAST' ? partNivell0(dins, /\s+AS\s+/gyi) : partNivell0(dins, /,/gy);
          if (k.length) { expr = dins.slice(0, k[k.length - 1][0]); tipus = dins.slice(k[k.length - 1][0] + k[k.length - 1][1]).trim(); }
          if (tipus) {
            const tt = tipus.toUpperCase(); let mt;
            if (/^(SIGNED|UNSIGNED)(\s+INT(EGER)?)?$|^INT(EGER)?$/.test(tt)) nou = 'CAST(' + expr + ' AS INTEGER)';
            else if ((mt = tt.match(/^(DECIMAL|NUMERIC)\s*(?:\(\s*\d+\s*(?:,\s*(\d+)\s*)?\))?$/))) nou = '__DEC(' + expr + ', ' + (mt[2] || 0) + ')';
            else if (tt === 'DATE') nou = '__DATA(' + expr + ')';
            else if (tt === 'DATETIME' || tt === 'TIMESTAMP') nou = '__DATAHORA(' + expr + ')';
            else if (/^(CHAR|NCHAR|VARCHAR|BINARY)/.test(tt)) nou = 'CAST(' + expr + ' AS TEXT)';
            else if (tt === 'JSON') nou = '__JSON(' + expr + ')';
            else if (/^(DOUBLE|FLOAT|REAL)/.test(tt)) nou = 'CAST(' + expr + ' AS REAL)';
            else if (tt === 'TIME') nou = '(' + expr + ')';
          }
        }
      }
      if (nou !== null) { s = s.slice(0, m.index) + nou + s.slice(fi + 1); re.lastIndex = m.index + 1; }
    }
    // variables de sistema
    s = s.replace(/@@(?:(GLOBAL|SESSION|LOCAL)\.)?(\w+)/gi, (x, g, n) => litDeValor(varSessio(ctx, st, n, !!g)));
    // variables d'usuari
    if (!op.params) s = s.replace(/(^|[^\w@])@(`[^`]+`|\w+)/g, (x, pre, n) => { const k = n.replace(/`/g, '').toLowerCase(); const v = (ctx.vars || {})[k]; if (v && v.bin && op.json && op.json.has(k)) throw E(3144, '22032', 'Cannot create a JSON value from a string with CHARACTER SET \'binary\'.'); return pre + (v && v.dec !== undefined && typeof v.v === 'number' ? v.v.toFixed(v.dec) : litDeValor(v ? v.v : null)); });
    return s.replace(/\u0001(\d+)\u0002/g, (x, i) => lits[+i]);
  }
  // variables binàries usades en funcions JSON (error 3144)
  function varsJson(sql) {
    const h = amagaLiterals(sql), set = new Set(); let m; const re = /\b(JSON_\w+)\s*\(\s*@(\w+)/gi;
    while ((m = re.exec(h))) if (!/^JSON_(VALID|QUOTE)$/i.test(m[1])) set.add(m[2].toLowerCase());
    return set;
  }
  const calTransformar = s => /@|->|\bTRIM\s*\(|\bCAST\s*\(|\bCONVERT\s*\(|<=>|\\|"|\b0x[0-9a-f]|\b_utf8|\bJSON_TABLE\b/i.test(s);

  /* ================= avaluació d'expressions ================= */
  function sqlite(db, sql, params) {
    try { return db.sql.exec(sql, params); }
    catch (e) { throw errDeSqlite(e, db); }
  }
  function errDeSqlite(e, db) {
    if (e instanceof ErrMy) return e;
    const m = String(e && e.message !== undefined ? e.message : e);
    const mm = m.match(/MYSQLERR\|(\d+)\|([\s\S]*)$/);
    if (mm) { const u = _.errUdf; return E(+mm[1], u && +u.codi === +mm[1] ? u.estat : +mm[1] === 3144 || +mm[1] === 3141 || +mm[1] === 3140 ? '22032' : 'HY000', mm[2]); }
    const r = _.errSqlite(e, db); return E(r.codi, r.estat, r.msg);
  }
  const valSql = x => x instanceof Uint8Array ? decLaxe(x, 0, x.length) : (typeof x === 'number' ? (Number.isInteger(x) ? String(x) : String(+x.toPrecision(15))) : x);
  // avalua una llista d'expressions (amb les @vars com a literals); retorna valors de SQLite
  const RE_FN_JSON = /^\s*JSON_(OBJECT|ARRAY|MERGE_PATCH|MERGE_PRESERVE|MERGE|SET|INSERT|REPLACE|REMOVE|ARRAY_APPEND|ARRAY_INSERT)\s*\(/i;
  function avaluaExprs(st, ctx, db, exprs, from) {
    const js = varsJson(exprs.join(','));
    const sql = 'SELECT ' + exprs.map(x => transforma(x, ctx, st, { json: js })).join(', ') + (from || '');
    const r = sqlite(db, _.preparaSqlite(sql));
    const out = r.length ? r[0].values : [];
    // els documents JSON que es desen com a text porten el format de MySQL ({"a": 1, "b": 2})
    exprs.forEach((x, i) => { if (RE_FN_JSON.test(x)) out.forEach(f => { if (typeof f[i] === 'string') f[i] = jsonNorm(f[i]); }); });
    return out;
  }
  const dbExpr = (st, ctx) => resolDb(st, ctx.db) || st.dbs.cadena || Object.values(st.dbs)[0];

  /* ================= taules: claus, FK, escriptura ================= */
  const nomsCol = T => T.cols.map(c => c.c);
  const colDe = (T, n) => T.cols.find(c => c.c.toLowerCase() === String(n).replace(/`/g, '').trim().toLowerCase());
  const pkCols = T => T.meta.pk;
  const valorBd = (c, v) => v === null || v === undefined ? null : (c.k === 'int' || c.k === 'dec' || c.k === 'real') ? Number(v) : v;
  function fila(db, t, rid) { const T = db.taules[t]; const r = sqlite(db, 'SELECT * FROM "' + t + '" WHERE rowid = ?', [rid]); return r.length ? r[0].values[0].map((v, i) => formataCol(v, T.cols[i])) : null; }
  function conflictes(db, t, vals, excepte) { // [{clau, valor, rids}]
    const T = db.taules[t], out = [];
    const claus = [];
    if (T.meta.pk.length) claus.push({ nom: 'PRIMARY', cols: T.meta.pk });
    T.meta.uniq.forEach(u => claus.push({ nom: u.nom, cols: u.cols }));
    for (const k of claus) {
      const idx = k.cols.map(c => T.cols.findIndex(x => x.c.toLowerCase() === c.toLowerCase()));
      if (idx.some(i => i < 0)) continue;
      const vs = idx.map(i => vals[i]);
      if (vs.some(v => v === null || v === undefined)) continue;
      const r = sqlite(db, 'SELECT rowid FROM "' + t + '" WHERE ' + idx.map(i => '"' + T.cols[i].c + '" = ?').join(' AND ') + (excepte ? ' AND rowid <> ' + excepte : ''), idx.map(i => valorBd(T.cols[i], vals[i])));
      if (r.length) out.push({ clau: t + '.' + k.nom, valor: vs.join('-'), rids: r[0].values.map(x => x[0]) });
    }
    return out;
  }
  const textFk = (db, t, f) => '(`' + db.nom + '`.`' + t + '`, CONSTRAINT `' + f.nom + '` FOREIGN KEY (' + f.cols.map(qn).join(', ') + ') REFERENCES `' + f.ref + '` (' + f.rcols.map(qn).join(', ') + ')' + (f.od ? ' ON DELETE ' + f.od : '') + ')';
  function fkFill(db, t, vals, ctx, nomesCols) { // retorna missatge 1452 o null
    if (ctx.fkc === false) return null;
    const T = db.taules[t];
    for (const f of T.meta.fks) {
      if (nomesCols && !f.cols.some(c => nomesCols.has(c.toLowerCase()))) continue;
      const vs = f.cols.map(c => vals[T.cols.findIndex(x => x.c.toLowerCase() === c.toLowerCase())]);
      if (vs.some(v => v === null || v === undefined)) continue;
      const P = resolTaula(db, f.ref);
      let ok = false;
      if (P) { const PT = db.taules[P]; const r = sqlite(db, 'SELECT 1 FROM "' + P + '" WHERE ' + f.rcols.map(c => '"' + c + '" = ?').join(' AND ') + ' LIMIT 1', f.rcols.map((c, k) => valorBd(colDe(PT, c) || { k: 'str' }, vs[k]))); ok = r.length > 0; }
      if (!ok) return 'Cannot add or update a child row: a foreign key constraint fails ' + textFk(db, t, f);
    }
    return null;
  }
  function fillsDe(db, t) { // FK d'altres taules que apunten a t
    const out = [];
    for (const [c, C] of Object.entries(db.taules)) for (const f of C.meta.fks) if (f.ref.toLowerCase() === t.toLowerCase()) out.push({ t: c, f });
    return out;
  }
  // abans d'esborrar o canviar la clau d'una fila pare: retorna missatge 1451 o null; amb esborra:true aplica CASCADE/SET NULL
  function fkPare(db, t, valsVells, ctx, esborra, colsCanviades) {
    if (ctx.fkc === false) return null;
    const T = db.taules[t];
    for (const { t: c, f } of fillsDe(db, t)) {
      if (colsCanviades && !f.rcols.some(x => colsCanviades.has(x.toLowerCase()))) continue;
      const vs = f.rcols.map(x => valsVells[T.cols.findIndex(y => y.c.toLowerCase() === x.toLowerCase())]);
      if (vs.some(v => v === null)) continue;
      const C = db.taules[c];
      const w = f.cols.map(x => '"' + x + '" = ?').join(' AND ');
      const r = sqlite(db, 'SELECT rowid FROM "' + c + '" WHERE ' + w, f.cols.map((x, k) => valorBd(colDe(C, x) || { k: 'str' }, vs[k])));
      if (!r.length) continue;
      if (esborra && f.od === 'CASCADE') { for (const [rid] of r[0].values) { const fv = fila(db, c, rid); const e = fkPare(db, c, fv, ctx, true); if (e) return e; sqlite(db, 'DELETE FROM "' + c + '" WHERE rowid = ?', [rid]); } continue; }
      if (esborra && f.od === 'SET NULL') { sqlite(db, 'UPDATE "' + c + '" SET ' + f.cols.map(x => '"' + x + '" = NULL').join(', ') + ' WHERE ' + w, f.cols.map((x, k) => valorBd(colDe(C, x) || { k: 'str' }, vs[k]))); continue; }
      return 'Cannot delete or update a parent row: a foreign key constraint fails ' + textFk(db, c, f);
    }
    return null;
  }
  function checkFila(st, ctx, db, t, vals) { // nom de la restricció CHECK que no es compleix, o null
    const T = db.taules[t]; const cks = T.meta.checks || []; if (!cks.length) return null;
    const sub = '(SELECT ' + T.cols.map((c, i) => '? AS "' + c.c + '"').join(', ') + ')';
    for (const c of cks) {
      const r = sqlite(db, _.preparaSqlite('SELECT CASE WHEN (' + transforma(c.expr, ctx, st) + ') THEN 1 WHEN (' + transforma(c.expr, ctx, st) + ') IS NULL THEN 1 ELSE 0 END FROM ' + sub + ' AS __f'), T.cols.map((c2, i) => valorBd(c2, vals[i])));
      if (r.length && r[0].values[0][0] === 0) return c.nom;
    }
    return null;
  }
  function escriu(db, t, vals) { _.insereix(db, t, vals); }
  /* transaccions de sessió (START TRANSACTION / COMMIT / ROLLBACK) amb SAVEPOINT de SQLite */
  function txInici(st, ctx) { if (ctx.tx) txFi(st, ctx, true); ctx.tx = Object.keys(st.dbs).filter(n => st.dbs[n].sql); ctx.tx.forEach(n => st.dbs[n].sql.run('SAVEPOINT tx')); }
  function txFi(st, ctx, commit) {
    if (!ctx || !ctx.tx) return;
    ctx.tx.forEach(n => { const d = st.dbs[n]; if (!d || !d.sql) return; try { if (!commit) d.sql.run('ROLLBACK TO tx'); d.sql.run('RELEASE tx'); } catch (e) { /* res */ } });
    registra(st, { tipus: commit ? 'commit' : 'rollback', usuari: ctx.usuari, on: ctx.on });
    ctx.tx = null;
  }
  function transaccio(db, fn) {
    const T0 = {}; for (const [n, T] of Object.entries(db.taules)) T0[n] = T.autoinc;
    db.sql.run('SAVEPOINT imp');
    try { const r = fn(); db.sql.run('RELEASE imp'); return r; }
    catch (e) {
      try { db.sql.run('ROLLBACK TO imp'); db.sql.run('RELEASE imp'); } catch (e2) { /* res */ }
      if (!(e && e.mantenirAI)) for (const [n, a] of Object.entries(T0)) if (db.taules[n]) db.taules[n].autoinc = a;
      throw e;
    }
  }
  function nouAI(T, vals) {
    T.cols.forEach((c, i) => { if (c.ai && (vals[i] === null || vals[i] === undefined || vals[i] === '0')) { vals[i] = String(T.autoinc); T.autoinc++; } });
  }
  const dbDe = (st, ctx, qual) => { const d = resolDb(st, qual || ctx.db); if (!d) throw qual ? E(1049, '42000', 'Unknown database \'' + qual + '\'') : E(1046, '3D000', 'No database selected'); instalFn(d); return d; };
  function taulaDe(st, ctx, nom) {
    const m = String(nom).replace(/`/g, '').trim().match(/^(?:(\w+)\.)?(\w+)$/); if (!m) throw errSintaxi(nom);
    const db = dbDe(st, ctx, m[1]);
    const t = resolTaula(db, m[2]); if (!t) throw E(1146, '42S02', 'Table \'' + db.nom + '.' + m[2] + '\' doesn\'t exist');
    return { db, t, T: db.taules[t] };
  }
  function potEscriure(st, ctx, ordre, t, db) {
    if (ctx.usuari === 'root') return;
    if (S._permis && S._permis(st, ctx, ordre, db, t)) return;
    throw E(1142, '42000', ordre + ' command denied to user \'' + ctx.usuari + '\'@\'' + CLI + '\' for table \'' + t + '\'');
  }
  const avisFn = (mode, fila) => { const a = AV_FN.map(x => [mode === 'E' ? 'Error' : x[0], x[1], x[2]]); AV_FN = []; return a; };

  // valors d'una fila nova: dins = {col(minúscula): valor-text|null}, fixades amb fila i mode; retorna { vals, av }
  function omple(T, assignats, fila, mode, ctx, opts) {
    opts = opts || {};
    const vals = new Array(T.cols.length).fill(undefined), av = [], pend = new Map();
    let parat = false;
    for (const [nom, v] of assignats) {
      const i = T.cols.findIndex(c => c.c.toLowerCase() === nom); const c = T.cols[i];
      if (parat) continue;
      if (v === null) {
        if (c.ai) { vals[i] = null; continue; }
        if (c.nn && opts.diferir) { vals[i] = null; pend.set(i, 1048); continue; }
        if (c.nn) {
          if (opts.load) { av.push([mode === 'E' ? 'Error' : 'Warning', 1263, 'Column set to default value; NULL supplied to NOT NULL column \'' + c.c + '\' at row ' + fila]); vals[i] = implicit(c); }
          else { const err = opts.nullErr; av.push([err ? 'Error' : 'Warning', 1048, 'Column \'' + c.c + '\' cannot be null']); vals[i] = implicit(c); if (err) parat = true; }
          continue;
        }
        vals[i] = null; continue;
      }
      if (v === DEF) { vals[i] = undefined; continue; }
      const r = converteix(c, v, fila, mode, T.meta.nom);
      av.push(...r.av); vals[i] = r.v;
      if (!opts.load && mode === 'E' && r.av.some(a => a[0] === 'Error')) parat = true;
    }
    // columnes sense valor
    T.cols.forEach((c, i) => {
      if (vals[i] !== undefined) return;
      if (c.ai) { vals[i] = null; return; }
      if (c.teDef) { vals[i] = c.def === null ? null : c.def === 'CURRENT_TIMESTAMP' ? (S.araServidor ? S.araServidor() : S.avuiISO() + ' 12:00:00') : converteix(c, c.def, fila, 'W').v; return; }
      if (!c.nn) { vals[i] = null; return; }
      if (opts.load && opts.falten && opts.falten.has(c.c.toLowerCase())) { av.push([mode === 'E' ? 'Error' : 'Warning', 1263, 'Column set to default value; NULL supplied to NOT NULL column \'' + c.c + '\' at row ' + fila]); vals[i] = implicit(c); return; }
      if (opts.load) { vals[i] = implicit(c); return; }
      if (opts.diferir) { vals[i] = null; pend.set(i, 1364); return; }
      av.push([mode === 'E' ? 'Error' : 'Warning', 1364, 'Field \'' + c.c + '\' doesn\'t have a default value']); vals[i] = implicit(c);
    });
    return { vals, av, pend };
  }
  const DEF = { def: true };
  // després dels triggers BEFORE INSERT: els NOT NULL que continuen buits
  function resolPend(T, vals, pend, mode, nullErr) {
    const av = [];
    pend.forEach((codi, i) => {
      if (vals[i] !== null && vals[i] !== undefined) return;
      const c = T.cols[i];
      if (codi === 1364) av.push([mode === 'E' ? 'Error' : 'Warning', 1364, 'Field \'' + c.c + '\' doesn\'t have a default value']);
      else av.push([nullErr ? 'Error' : 'Warning', 1048, 'Column \'' + c.c + '\' cannot be null']);
      vals[i] = implicit(c);
    });
    return av;
  }
  const estat = c => ({ 1292: '22007', 1366: 'HY000', 1265: '01000', 1406: '22001', 1264: '22003', 1263: '22004', 1261: '01000', 1262: '01000', 1048: '23000', 1364: 'HY000', 1411: 'HY000', 1062: '23000', 1452: '23000', 1451: '23000' })[c] || 'HY000';

  /* ================= LOAD DATA ================= */
  function tokLoad(s) { // tokens del LOAD DATA
    const h = amagaLiterals(s); const toks = []; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '\'' || c === '"') { const r = llegeixLit(s, i); toks.push({ t: 'lit', v: r[0], i, j: r[1] }); i = r[1]; continue; }
      if (c === '(' ) { const j = parenFi(h, i); if (j < 0) throw errSintaxi(s.slice(i)); toks.push({ t: 'par', v: s.slice(i + 1, j), i, j: j + 1 }); i = j + 1; continue; }
      const m = s.slice(i).match(/^(0x[0-9a-f]+|X'[0-9a-f]*'|`[^`]+`|[\w@.$]+|=|,|;)/i);
      if (!m) throw errSintaxi(s.slice(i));
      toks.push({ t: 'w', v: m[0], i, j: i + m[0].length }); i += m[0].length;
      if (/^SET$/i.test(m[0]) && !(toks.length > 1 && /^CHARACTER$/i.test(toks[toks.length - 2].v))) { toks.push({ t: 'resta', v: s.slice(i), i, j: s.length }); break; }
    }
    return toks;
  }
  const hexLit = v => { const h = v.replace(/^0x|^X'|'$/gi, ''); let o = ''; for (let k = 0; k < h.length; k += 2) o += String.fromCharCode(parseInt(h.substr(k, 2), 16)); return o; };
  function parseLoad(s) {
    const tk = tokLoad(s); let k = 0;
    const W = re => tk[k] && tk[k].t === 'w' && re.test(tk[k].v);
    const take = re => { if (W(re)) return tk[k++].v; return null; };
    const need = re => { const v = take(re); if (v === null) throw errSintaxi(tk[k] ? s.slice(tk[k].i) : ''); return v; };
    const lit = () => { const t = tk[k]; if (t && t.t === 'lit') { k++; return t.v; } if (t && t.t === 'w' && /^(0x|X')/i.test(t.v)) { k++; return hexLit(t.v); } throw errSintaxi(t ? s.slice(t.i) : ''); };
    need(/^LOAD$/i); need(/^DATA$/i);
    const o = { local: false, mode: null, cs: null, ft: '\t', fe: '', fopt: false, fesc: '\\', ls: '', lt: '\n', ignora: 0, llista: null, set: [] };
    take(/^(LOW_PRIORITY|CONCURRENT)$/i);
    if (take(/^LOCAL$/i)) o.local = true;
    need(/^INFILE$/i); o.path = lit();
    const md = take(/^(REPLACE|IGNORE)$/i); if (md) o.mode = md.toUpperCase();
    need(/^INTO$/i); need(/^TABLE$/i);
    o.taula = need(/^[\w`.$]+$/);
    if (take(/^PARTITION$/i)) k++;
    if (take(/^(CHARACTER|CHARSET)$/i)) { if (/^CHARACTER$/i.test(tk[k - 1].v)) need(/^SET$/i); o.cs = need(/^\w+$/).toLowerCase(); }
    if (take(/^(FIELDS|COLUMNS)$/i)) {
      for (let g = 0; g < 4; g++) {
        if (take(/^TERMINATED$/i)) { need(/^BY$/i); o.ft = lit(); }
        else if (take(/^OPTIONALLY$/i)) { need(/^ENCLOSED$/i); need(/^BY$/i); o.fe = lit(); o.fopt = true; }
        else if (take(/^ENCLOSED$/i)) { need(/^BY$/i); o.fe = lit(); }
        else if (take(/^ESCAPED$/i)) { need(/^BY$/i); o.fesc = lit(); }
      }
    }
    if (take(/^LINES$/i)) {
      for (let g = 0; g < 2; g++) {
        if (take(/^STARTING$/i)) { need(/^BY$/i); o.ls = lit(); }
        else if (take(/^TERMINATED$/i)) { need(/^BY$/i); o.lt = lit(); }
      }
    }
    if (take(/^IGNORE$/i)) { o.ignora = +need(/^\d+$/); need(/^(LINES|ROWS)$/i); }
    if (tk[k] && tk[k].t === 'par') { o.llista = divideix(tk[k].v).map(x => x.trim()); k++; }
    if (take(/^SET$/i)) { o.setText = (tk[k] ? tk[k].v : '').trim(); k = tk.length; o.set = divideix(o.setText).map(a => { const m = a.match(/^`?(\w+)`?\s*=\s*([\s\S]+)$/); if (!m) throw errSintaxi(a); return { c: m[1], e: m[2] }; }); }
    if (k < tk.length && !(tk[k].t === 'w' && tk[k].v === ';')) throw errSintaxi(s.slice(tk[k].i));
    if (o.fesc.length > 1) throw E(1083, '42000', 'Field separator argument is not what is expected; check the manual');
    if (o.fe.length > 1) throw E(1083, '42000', 'Field separator argument is not what is expected; check the manual');
    return o;
  }
  // llegeix les files d'un fitxer (bytes) com fa MySQL; camps: { ini, fi, b: bytes del valor | null (NULL), q }
  function llegeixFiles(b, o) {
    const ft = enc8.encode(o.ft), lt = enc8.encode(o.lt), ls = enc8.encode(o.ls);
    const fe = o.fe ? o.fe.charCodeAt(0) : -1, esc = o.fesc ? o.fesc.charCodeAt(0) : -1;
    const n = b.length; let p = 0;
    const es = (pos, x) => { if (!x.length || pos + x.length > n) return false; for (let k = 0; k < x.length; k++) if (b[pos + k] !== x[k]) return false; return true; };
    const ESC = { 0x30: 0, 0x62: 8, 0x6E: 10, 0x72: 13, 0x74: 9, 0x5A: 26 };
    // IGNORE n LINES
    for (let g = 0; g < o.ignora && p < n; g++) { while (p < n && !es(p, lt)) { if (b[p] === esc && esc >= 0) p++; p++; } if (p < n) p += lt.length; }
    const files = [];
    while (p < n) {
      if (ls.length) { let q = p; while (q < n && !es(q, ls)) q++; if (q >= n) break; p = q + ls.length; }
      const camps = []; let fiFila = false;
      while (!fiFila) {
        const ini = p, buf = []; let quoted = false, raw = true;
        if (fe >= 0 && b[p] === fe) {
          quoted = true; p++;
          for (;;) {
            if (p >= n) { fiFila = true; break; }
            const c = b[p];
            if (esc >= 0 && c === esc && esc !== fe) { const nx = b[p + 1]; if (nx === undefined) { buf.push(c); p++; continue; } buf.push(ESC[nx] !== undefined ? ESC[nx] : nx); p += 2; continue; }
            if (c === fe) {
              if (b[p + 1] === fe) { buf.push(fe); p += 2; continue; }
              if (es(p + 1, ft)) { p += 1 + ft.length; break; }
              if (es(p + 1, lt)) { p += 1 + lt.length; fiFila = true; break; }
              if (p + 1 >= n) { p++; fiFila = true; break; }
              buf.push(c); p++; continue;
            }
            buf.push(c); p++;
          }
        } else {
          for (;;) {
            if (p >= n) { fiFila = true; break; }
            const c = b[p];
            if (esc >= 0 && c === esc) { const nx = b[p + 1]; if (nx === undefined) { buf.push(c); p++; continue; } if (nx === 0x4E && buf.length === 0) raw = 'N'; buf.push(ESC[nx] !== undefined ? ESC[nx] : nx); p += 2; continue; }
            if (es(p, lt)) { p += lt.length; fiFila = true; break; }
            if (es(p, ft)) { p += ft.length; break; }
            buf.push(c); p++;
          }
        }
        const val = Uint8Array.from(buf);
        let nul = false;
        if (!quoted && raw === 'N' && val.length === 1 && val[0] === 0x4E) nul = true;
        if (!quoted && fe >= 0 && val.length === 4 && decLatin1(val, 0, 4) === 'NULL') nul = true;
        camps.push({ ini, b: nul ? null : val, q: quoted });
        if (!fiFila && p >= n) { camps.push({ ini: p, b: new Uint8Array(0), q: false }); fiFila = true; }
      }
      files.push(camps);
    }
    return files;
  }

  function loadData(st, s, ctx) {
    const o = parseLoad(s);
    const { db, t, T } = taulaDe(st, ctx, o.taula);
    potEscriure(st, ctx, 'INSERT', t, db);
    if (TG()) TG().comprovaUs(st, ctx, db, t);
    let f, origen;
    if (o.local) {
      if (!st.server.localInfile) throw E(3948, '42000', 'Loading local data is disabled; this must be enabled on both the client and server sides');
      if (!ctx.localInfile) throw E(2068, 'HY000', 'LOAD DATA LOCAL INFILE file request rejected due to restrictions on access.');
      const p = S.abs(o.path, ctx.on === 'wb' ? S.HOME : st.client.cwd); f = st.client.fs[p]; origen = { maq: 'client', path: p };
      if (!f) throw E(2, 'HY000', 'File \'' + o.path + '\' not found (OS errno 2 - No such file or directory)');
    } else {
      const u = st.users[ctx.usuari];
      if (!u || !u.file) throw E(1045, '28000', 'Access denied for user \'' + ctx.usuari + '\'@\'' + CLI + '\' (using password: YES)');
      const p = S.abs(o.path, '/var/lib/mysql/' + db.nom);
      if (st.server.secure === null || (st.server.secure && !p.startsWith(st.server.secure))) throw E(1290, 'HY000', 'The MySQL server is running with the --secure-file-priv option so it cannot execute this statement');
      f = st.server.fs[p]; origen = { maq: 'server', path: p };
      if (!f) throw E(13, 'HY000', 'Can\'t get stat of \'' + p + '\' (OS errno 2 - No such file or directory)');
    }
    // columnes i variables
    const llista = o.llista ? o.llista.map(x => x.trim()) : nomsCol(T);
    const objectius = llista.map(x => {
      if (/^@/.test(x)) return { v: x.slice(1).replace(/`/g, '').toLowerCase() };
      const c = colDe(T, x); if (!c) throw E(1054, '42S22', 'Unknown column \'' + x.replace(/`/g, '') + '\' in \'field list\'');
      return { c: c.c.toLowerCase(), col: c };
    });
    const sets = o.set.map(a => { const c = colDe(T, a.c); if (!c) throw E(1054, '42S22', 'Unknown column \'' + a.c + '\' in \'field list\''); return { c: c.c.toLowerCase(), col: c, e: a.e }; });
    const strict = estricte(ctx) && !o.local && o.mode !== 'IGNORE';
    const mode = strict ? 'E' : 'W';
    const relax = o.local || o.mode === 'IGNORE';
    // preparació del SET
    let stmt = null, paramsSet = [];
    if (sets.length) {
      const colsT = new Set(nomsCol(T).map(x => x.toLowerCase()));
      const exprs = sets.map(a => {
        let x = transforma(a.e, ctx, st, { params: true });
        const h = amagaLiterals(x);
        let out = '', i0 = 0; const re = /(^|[^\w@.`'])(`?)([A-Za-z_]\w*)\2(?!\s*\(|\w|\.)/g; let m;
        while ((m = re.exec(h))) { const nm = m[3].toLowerCase(); if (colsT.has(nm) && !/^(AND|OR|NOT|NULL|IS|IN|LIKE|CASE|WHEN|THEN|ELSE|END|TRUE|FALSE)$/i.test(m[3])) { const st0 = m.index + m[1].length; out += x.slice(i0, st0) + '@__c_' + nm; i0 = st0 + m[2].length * 2 + m[3].length; } }
        out += x.slice(i0);
        return out;
      });
      const sql = _.preparaSqlite('SELECT ' + exprs.join(', '));
      try { stmt = db.sql.prepare(sql); } catch (e) { throw errDeSqlite(e, db); }
      const pn = new Set(); (sql.match(/@\w+/g) || []).forEach(x => pn.add(x)); paramsSet = [...pn];
    }
    const b = bytesDe(f);
    const files = llegeixFiles(b, o);
    let llegides = 0, saltades = 0, esborrades = 0, inserides = 0;
    const avs = [];
    const resultat = transaccio(db, () => {
      files.forEach((camps, ix) => {
        const nf = ix + 1; llegides++;
        const rowAv = [], vars = {}, assignats = [], falten = new Set();
        AV_FN = [];
        objectius.forEach((ob, k) => {
          const cp = camps[k];
          if (!cp) {
            rowAv.push([strict ? 'Error' : 'Warning', 1261, 'Row ' + nf + ' doesn\'t contain data for all columns']);
            if (ob.v) vars[ob.v] = null; else falten.add(ob.c);
            return;
          }
          if (cp.b === null) { if (ob.v) vars[ob.v] = null; else assignats.push([ob.c, null]); return; }
          const cs = o.cs || 'utf8mb4';
          if (ob.v) { const d = decodifica(cp.b, 0, cp.b.length, cs); vars[ob.v] = d.err === undefined ? d.s : decLaxe(cp.b, 0, cp.b.length); return; }
          const d = decodifica(cp.b, 0, cp.b.length, cs);
          if (d.err !== undefined) {
            const pre = decLaxe(b, cp.ini, cp.ini + (cp.q ? 1 : 0)) + d.s;
            throw E(1300, 'HY000', 'Invalid ' + nomCs(cs) + ' character string: \'' + pre.slice(0, 64) + '\'');
          }
          assignats.push([ob.c, d.s]);
        });
        const extra = camps.length > objectius.length && !(camps.length === objectius.length + 1 && false);
        // valors convertits de les columnes assignades (per si el SET les fa servir)
        let r = omple(T, assignats, nf, mode, ctx, { load: true, falten });
        if (sets.length) {
          const p = {};
          paramsSet.forEach(n => {
            const k = n.slice(1).toLowerCase();
            if (k.startsWith('__c_')) { const i = T.cols.findIndex(c => c.c.toLowerCase() === k.slice(4)); p[n] = i >= 0 && assignats.some(a => a[0] === k.slice(4)) ? valorBd(T.cols[i], r.vals[i]) : null; }
            else if (k in vars) p[n] = vars[k];
            else { const sv = (ctx.vars || {})[k]; p[n] = sv ? (sv.v instanceof Uint8Array ? decLaxe(sv.v, 0, sv.v.length) : sv.v) : null; }
          });
          let vals;
          try { stmt.bind(p); stmt.step(); vals = stmt.get(); stmt.reset(); } catch (e) { try { stmt.reset(); } catch (e2) { /* res */ } throw errDeSqlite(e, db); }
          sets.forEach((a, k) => { const ex = assignats.findIndex(x => x[0] === a.c); const v = valSql(vals[k]); if (ex >= 0) assignats[ex] = [a.c, v]; else assignats.push([a.c, v]); falten.delete(a.c); });
          rowAv.push(...avisFn(strict ? 'E' : 'W'));
          r = omple(T, assignats, nf, mode, ctx, { load: true, falten });
        }
        rowAv.push(...r.av);
        if (!rowAv.some(a => a[0] === 'Error') && extra) rowAv.push([strict ? 'Error' : 'Warning', 1262, 'Row ' + nf + ' was truncated; it contained more data than there were input columns']);
        if (rowAv.some(a => a[0] === 'Error')) {
          const primer = rowAv.find(a => a[0] === 'Error');
          const e = E(primer[1], estat(primer[1]), primer[2]);
          e.avisos = avs.concat(rowAv);
          throw e;
        }
        let vals = r.vals;
        if (TG()) vals = TG().abans(st, ctx, db, t, 'INSERT', null, vals, nf);
        nouAI(T, vals);
        const ck = checkFila(st, ctx, db, t, vals);
        if (ck) { const msg = 'Check constraint \'' + ck + '\' is violated.'; if (relax) { avs.push(...rowAv, ['Warning', 3819, msg]); saltades++; return; } const e = E(3819, 'HY000', msg); e.avisos = avs.concat(rowAv, [['Error', 3819, msg]]); throw e; }
        // claus
        const cf = conflictes(db, t, vals);
        if (cf.length) {
          if (o.mode === 'REPLACE') {
            for (const x of cf) for (const rid of x.rids) { const fv = fila(db, t, rid); if (!fv) continue; if (TG()) TG().abans(st, ctx, db, t, 'DELETE', fv, null, nf); const e1 = fkPare(db, t, fv, ctx, true); if (e1) throw E(1451, '23000', e1); sqlite(db, 'DELETE FROM "' + t + '" WHERE rowid = ?', [rid]); esborrades++; if (TG()) TG().despres(st, ctx, db, t, 'DELETE', fv, null, nf); }
          } else if (relax) { avs.push(...rowAv, ['Warning', 1062, 'Duplicate entry \'' + cf[0].valor + '\' for key \'' + cf[0].clau + '\'']); saltades++; return; }
          else { const e = E(1062, '23000', 'Duplicate entry \'' + cf[0].valor + '\' for key \'' + cf[0].clau + '\''); e.avisos = avs.concat(rowAv, [['Error', 1062, e.my.msg]]); throw e; }
        }
        const fk = fkFill(db, t, vals, ctx);
        if (fk) { if (relax) { avs.push(...rowAv, ['Warning', 1452, fk]); saltades++; return; } const e = E(1452, '23000', fk); e.avisos = avs.concat(rowAv, [['Error', 1452, fk]]); throw e; }
        escriu(db, t, vals); inserides++;
        if (TG()) TG().despres(st, ctx, db, t, 'INSERT', null, vals, nf);
        avs.push(...rowAv);
      });
      return true;
    });
    if (stmt) stmt.free();
    ctx.avisos.push(...avs);
    registra(st, { tipus: 'load', sql: s, db: db.nom, taula: t, local: o.local, origen, opts: o, llegides, inserides, saltades, esborrades, avisos: avs.length, usuari: ctx.usuari, on: ctx.on });
    return { afectades: inserides + esborrades, info: 'Records: ' + llegides + '  Deleted: ' + esborrades + '  Skipped: ' + saltades + '  Warnings: ' + avs.length };
  }

  /* ================= INSERT / REPLACE ================= */
  function parseInsert(s) {
    const h = amagaLiterals(s);
    const m = h.match(/^(INSERT|REPLACE)\s+(?:(?:LOW_PRIORITY|DELAYED|HIGH_PRIORITY)\s+)?(IGNORE\s+)?(?:INTO\s+)?(`[^`]+`(?:\.`[^`]+`)?|[\w$]+(?:\.[\w$]+)?)\s*/i);
    if (!m) throw errSintaxi(s);
    const o = { tipus: m[1].toUpperCase(), ignore: !!m[2], taula: m[3].replace(/`/g, '') };
    let i = m[0].length;
    if (h[i] === '(') { const j = parenFi(h, i); const dins = s.slice(i + 1, j); if (!/^\s*SELECT\b/i.test(dins)) { o.cols = divideix(dins).map(x => x.replace(/`/g, '').trim()); i = j + 1; } }
    const resta = s.slice(i).trim(), hr = amagaLiterals(resta);
    // ON DUPLICATE KEY UPDATE
    const od = partNivell0(hr, /\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/gyi);
    let cos = resta;
    if (od.length) { o.odku = divideix(resta.slice(od[0][0] + od[0][1])).map(a => { const mm = a.match(/^`?(\w+)`?\s*=\s*([\s\S]+)$/); if (!mm) throw errSintaxi(a); return { c: mm[1], e: mm[2] }; }); cos = resta.slice(0, od[0][0]).trim(); }
    const hc = amagaLiterals(cos);
    let mm;
    if ((mm = hc.match(/^(VALUES|VALUE)\b/i))) {
      let k = mm[0].length; o.files = [];
      for (;;) {
        while (/\s/.test(hc[k] || '')) k++;
        if (/^ROW\s*\(/i.test(hc.slice(k))) k = hc.indexOf('(', k);
        if (hc[k] !== '(') throw errSintaxi(cos.slice(k));
        const j = parenFi(hc, k); if (j < 0) throw errSintaxi(cos.slice(k));
        o.files.push(divideix(cos.slice(k + 1, j)));
        k = j + 1; while (/\s/.test(hc[k] || '')) k++;
        if (hc[k] === ',') { k++; continue; }
        break;
      }
      const al = cos.slice(k).trim().match(/^AS\s+(\w+)(?:\s*\(([^)]*)\))?\s*$/i);
      if (al) o.alias = al[1]; else if (cos.slice(k).trim()) throw errSintaxi(cos.slice(k));
    } else if ((mm = hc.match(/^SET\b/i))) {
      const as = divideix(cos.slice(mm[0].length)).map(a => { const x = a.match(/^`?(\w+)`?\s*=\s*([\s\S]+)$/); if (!x) throw errSintaxi(a); return x; });
      o.cols = as.map(x => x[1]); o.files = [as.map(x => x[2])];
    } else if (/^(\(\s*)?(SELECT|WITH|TABLE)\b/i.test(hc)) o.select = cos;
    else throw errSintaxi(cos);
    return o;
  }
  const esLiteralSimple = x => /^(NULL|-?\d+(\.\d+)?([eE][+-]?\d+)?|'(?:[^'\\]|\\.|'')*'|"(?:[^"\\]|\\.|"")*")$/i.test(x.trim());
  const valorLiteral = x => { x = x.trim(); if (/^NULL$/i.test(x)) return null; if (/^['"]/.test(x)) return llegeixLit(x, 0)[0]; return x; };
  function insertSql(st, s, ctx) {
    const o = parseInsert(s);
    const { db, t, T } = taulaDe(st, ctx, o.taula);
    potEscriure(st, ctx, 'INSERT', t, db);
    if (o.tipus === 'REPLACE') potEscriure(st, ctx, 'DELETE', t, db);
    if (TG()) TG().comprovaUs(st, ctx, db, t);
    const cols = (o.cols || nomsCol(T)).map(x => { const c = colDe(T, x); if (!c) throw E(1054, '42S22', 'Unknown column \'' + x + '\' in \'field list\''); return c.c.toLowerCase(); });
    // files d'entrada (valors-text)
    let files;
    if (o.select) {
      const r = sentenciaImp(st, o.select, ctx);
      if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg);
      if (!r.rows) throw errSintaxi(o.select);
      const f1411 = (r.llistaAvisos || []).filter(a => a[1] === 1411);
      if (f1411.length && estricte(ctx) && !o.ignore) { const e = E(1411, 'HY000', f1411[0][2]); e.avisos = [['Error', 1411, f1411[0][2]]]; throw e; }
      files = r.rows; files.avSel = f1411;
      if (r.cols.length !== cols.length) throw E(1136, '21S01', 'Column count doesn\'t match value count at row 1');
      files = r.rows;
    } else {
      files = o.files.map((f, k) => {
        if (f.length !== cols.length) throw E(1136, '21S01', 'Column count doesn\'t match value count at row ' + (k + 1));
        if (f.every(esLiteralSimple)) return f.map(valorLiteral);
        const exprs = f.map(x => /^DEFAULT$/i.test(x.trim()) ? 'NULL' : x);
        AV_FN = [];
        const v = avaluaExprs(st, ctx, dbExpr(st, ctx), exprs)[0];
        const out = v.map((x, i) => /^DEFAULT$/i.test(f[i].trim()) ? DEF : valSql(x));
        out.avFn = AV_FN.slice(); AV_FN = [];
        return out;
      });
    }
    const strict = estricte(ctx) && !o.ignore;
    const mode = strict ? 'E' : 'W';
    const multi = o.select || files.length > 1;
    let inserides = 0, actualitzades = 0, dup = 0, afectades = 0, esborrades = 0, senseRec = 0;
    const avs = [];
    if (files.avSel) avs.push(...files.avSel);
    if (o.odku && o.odku.some(a => /\bVALUES\s*\(/i.test(amagaLiterals(a.e)))) avs.push(['Warning', 1287, '\'VALUES function\' is deprecated and will be removed in a future release. Please use an alias (INSERT INTO ... VALUES (...) AS alias) and replace VALUES(col) in the ON DUPLICATE KEY UPDATE clause with alias.col instead']);
    const ai0 = T.autoinc; let primerAI = null;
    try {
      transaccio(db, () => {
        files.forEach((f, ix) => {
          const nf = ix + 1;
          const rowAv = (f.avFn || []).map(a => [strict ? 'Error' : 'Warning', a[1], a[2]]);
          if (rowAv.some(a => a[0] === 'Error')) { const e = E(rowAv[0][1], 'HY000', rowAv[0][2]); e.avisos = avs.concat(rowAv); throw e; }
          const teBI = !!(TG() && TG().te(db, t, 'BEFORE', 'INSERT'));
          const nullErr = !o.ignore && (estricte(ctx) || !multi);
          const r = omple(T, cols.map((c, i) => [c, f[i]]), nf, mode, ctx, { nullErr, diferir: teBI });
          rowAv.push(...r.av);
          let errA = rowAv.find(a => a[0] === 'Error');
          if (errA) { const e = E(errA[1], estat(errA[1]), errA[2]); e.avisos = avs.concat(rowAv.filter(a => a[0] === 'Error')); throw e; }
          let vals = r.vals;
          if (TG()) {
            vals = TG().abans(st, ctx, db, t, 'INSERT', null, vals, nf);
            rowAv.push(...resolPend(T, vals, r.pend, mode, nullErr));
            errA = rowAv.find(a => a[0] === 'Error');
            if (errA) { const e = E(errA[1], estat(errA[1]), errA[2]); e.avisos = avs.concat(rowAv.filter(a => a[0] === 'Error')); throw e; }
          }
          const ai1 = T.autoinc; nouAI(T, vals); if (T.autoinc > ai1 && primerAI === null) primerAI = ai1;
          const ck = checkFila(st, ctx, db, t, vals);
          if (ck) { const msg = 'Check constraint \'' + ck + '\' is violated.'; if (o.ignore) { avs.push(...rowAv, ['Warning', 3819, msg]); senseRec++; return; } const e = E(3819, 'HY000', msg); e.avisos = avs.concat(rowAv, [['Error', 3819, msg]]); throw e; }
          const cf = conflictes(db, t, vals);
          if (cf.length) {
            if (o.tipus === 'REPLACE') {
              for (const x of cf) for (const rid of x.rids) { const fv = fila(db, t, rid); if (!fv) continue; if (TG()) TG().abans(st, ctx, db, t, 'DELETE', fv, null, nf); const e1 = fkPare(db, t, fv, ctx, true); if (e1) throw E(1451, '23000', e1); sqlite(db, 'DELETE FROM "' + t + '" WHERE rowid = ?', [rid]); esborrades++; if (TG()) TG().despres(st, ctx, db, t, 'DELETE', fv, null, nf); }
              dup++;
            } else if (o.odku) {
              const rid = cf[0].rids[0], vell = fila(db, t, rid);
              const nouF = vell.slice();
              const exprs = o.odku.map(a => {
                let x = a.e;
                x = x.replace(/\bVALUES\s*\(\s*`?(\w+)`?\s*\)/gi, (m0, c) => { const i = T.cols.findIndex(y => y.c.toLowerCase() === c.toLowerCase()); return i < 0 ? 'NULL' : litDeValor(vals[i] === null ? null : valorBd(T.cols[i], vals[i])); });
                if (o.alias) x = x.replace(new RegExp('\\b' + o.alias + '\\.`?(\\w+)`?', 'gi'), (m0, c) => { const i = T.cols.findIndex(y => y.c.toLowerCase() === c.toLowerCase()); return i < 0 ? 'NULL' : litDeValor(vals[i] === null ? null : valorBd(T.cols[i], vals[i])); });
                return x;
              });
              const ev = avaluaExprs(st, ctx, db, exprs, ' FROM "' + t + '" WHERE rowid = ' + rid)[0];
              o.odku.forEach((a, k) => { const i = T.cols.findIndex(y => y.c.toLowerCase() === a.c.toLowerCase()); if (i < 0) throw E(1054, '42S22', 'Unknown column \'' + a.c + '\' in \'field list\''); const cv = converteix(T.cols[i], valSql(ev[k]), nf, mode, t); rowAv.push(...cv.av); nouF[i] = cv.v; });
              dup++;
              if (TG()) { const nn = TG().abans(st, ctx, db, t, 'UPDATE', vell, nouF, nf); nn.forEach((v, i) => { nouF[i] = v; }); }
              const ferAU = () => { if (TG()) TG().despres(st, ctx, db, t, 'UPDATE', vell, nouF, nf); };
              if (!nouF.some((v, i) => v !== vell[i])) ferAU();
              if (nouF.some((v, i) => v !== vell[i])) {
                const cf2 = conflictes(db, t, nouF, rid); if (cf2.length) throw E(1062, '23000', 'Duplicate entry \'' + cf2[0].valor + '\' for key \'' + cf2[0].clau + '\'');
                const fk2 = fkFill(db, t, nouF, ctx); if (fk2) throw E(1452, '23000', fk2);
                sqlite(db, 'UPDATE "' + t + '" SET ' + T.cols.map(c => '"' + c.c + '" = ?').join(', ') + ' WHERE rowid = ?', nouF.map((v, i) => valorBd(T.cols[i], v)).concat([rid]));
                afectades += 2; actualitzades++;
                ferAU();
              }
              avs.push(...rowAv); return;
            } else if (o.ignore) { avs.push(...rowAv, ['Warning', 1062, 'Duplicate entry \'' + cf[0].valor + '\' for key \'' + cf[0].clau + '\'']); dup++; return; }
            else { const e = E(1062, '23000', 'Duplicate entry \'' + cf[0].valor + '\' for key \'' + cf[0].clau + '\''); e.avisos = avs.concat(rowAv, [['Error', 1062, e.my.msg]]); e.mantenirAI = true; throw e; } // InnoDB ja ha gastat el valor AUTO_INCREMENT
          }
          const fk = fkFill(db, t, vals, ctx);
          if (fk) { if (o.ignore) { avs.push(...rowAv, ['Warning', 1452, fk]); dup++; return; } const e = E(1452, '23000', fk); e.avisos = avs.concat(rowAv, [['Error', 1452, fk]]); e.mantenirAI = true; throw e; }
          escriu(db, t, vals); inserides++; afectades++;
          if (TG()) TG().despres(st, ctx, db, t, 'INSERT', null, vals, nf);
          avs.push(...rowAv);
        });
      });
    } catch (e) {
      if (o.files && o.files.length > 1 && T.autoinc === ai0 && T.cols.some(c => c.ai)) T.autoinc = ai0 + o.files.length;
      throw e;
    }
    ctx.avisos.push(...avs);
    if (primerAI !== null) ctx.lastId = primerAI;
    registra(st, { tipus: 'insert', sql: s, db: db.nom, taula: t, inserides, actualitzades, dup, select: !!o.select, usuari: ctx.usuari, on: ctx.on });
    const r = { afectades: afectades + esborrades };
    if (multi) r.info = 'Records: ' + (files.length - senseRec) + '  Duplicates: ' + dup + '  Warnings: ' + avs.length;
    return r;
  }

  /* ================= UPDATE / DELETE ================= */
  function clausula(h, s, re) { const p = partNivell0(h, re); return p.length ? p[0][0] : -1; }
  function parseUpdDel(s, tipus) {
    const h = amagaLiterals(s);
    const o = {};
    const iW = clausula(h, s, /\bWHERE\b/gyi), iO = clausula(h, s, /\bORDER\s+BY\b/gyi), iL = clausula(h, s, /\bLIMIT\b/gyi);
    const fins = (ini, ...seg) => { const c = seg.filter(x => x > ini); return c.length ? Math.min(...c) : s.length; };
    if (iW >= 0) o.where = s.slice(iW + 5, fins(iW, iO, iL)).trim();
    if (iO >= 0) o.order = s.slice(iO, fins(iO, iL)).trim();
    if (iL >= 0) o.limit = s.slice(iL).trim();
    const cap = s.slice(0, Math.min(...[iW, iO, iL].filter(x => x >= 0).concat([s.length])));
    if (tipus === 'UPDATE') {
      const hc = amagaLiterals(cap);
      const m = hc.match(/^UPDATE\s+(LOW_PRIORITY\s+)?(IGNORE\s+)?/i); o.ignore = !!m[2];
      const iS = partNivell0(hc, /\bSET\b/gyi); if (!iS.length) throw errSintaxi(s);
      o.refs = cap.slice(m[0].length, iS[0][0]).trim();
      o.sets = divideix(cap.slice(iS[0][0] + 3)).map(a => { const x = a.match(/^((?:`?\w+`?\.)?`?\w+`?)\s*=\s*([\s\S]+)$/); if (!x) throw errSintaxi(a); return { c: x[1].replace(/`/g, ''), e: x[2] }; });
    } else {
      const hc = amagaLiterals(cap);
      let m = hc.match(/^DELETE\s+(LOW_PRIORITY\s+)?(QUICK\s+)?(IGNORE\s+)?FROM\s+/i);
      if (m) { o.ignore = !!m[3]; o.refs = cap.slice(m[0].length).trim(); }
      else { m = hc.match(/^DELETE\s+(IGNORE\s+)?(`?\w+`?)\s+FROM\s+/i); if (!m) throw errSintaxi(s); o.ignore = !!m[1]; o.objectiu = m[2].replace(/`/g, ''); o.refs = cap.slice(m[0].length).trim(); }
    }
    return o;
  }
  function refsTaules(st, ctx, refs) { // alias -> {db,t}
    // les taules derivades (JOIN (SELECT …) t) no són taules a modificar: es tapen abans de cercar noms
    let h0 = amagaLiterals(refs), hp = '', dp = 0;
    for (const ch of h0) { if (ch === '(') { if (!dp++) hp += ' __DERIVADA__ '; } else if (ch === ')') dp--; else if (!dp) hp += ch; }
    const h = hp.replace(/\bON\b[\s\S]*?(?=\b(?:JOIN|LEFT|RIGHT|INNER|CROSS|STRAIGHT_JOIN)\b|,|$)/gi, ' ');
    const out = []; const re = /(?:^|,|\bJOIN\b)\s*((?:`?\w+`?\.)?`?\w+`?)(?:\s+(?:AS\s+)?(?!(?:JOIN|LEFT|RIGHT|INNER|CROSS|ON|USING|WHERE|SET|STRAIGHT_JOIN)\b)`?(\w+)`?)?/gi; let m;
    while ((m = re.exec(h))) { if (m[1] === '__DERIVADA__') continue; const x = taulaDe(st, ctx, m[1]); out.push(Object.assign({ alias: (m[2] || x.t) }, x)); }
    return out;
  }
  function safeUpd(ctx, T, o, tipus) {
    if (!(ctx.on === 'wb' && ctx.safe !== false)) return;
    const claus = new Set([...T.meta.pk, ...T.meta.uniq.flatMap(u => u.cols), ...T.meta.keys.flatMap(k => k.cols), ...T.meta.fks.flatMap(f => f.cols)].map(x => x.toLowerCase()));
    const usa = o.where && (amagaLiterals(o.where).match(/\b\w+\b/g) || []).some(w => claus.has(w.toLowerCase()));
    if (!usa && !o.limit) throw E(1175, 'HY000', 'You are using safe update mode and you tried to ' + (tipus === 'UPDATE' ? 'update' : 'delete from') + ' a table without a WHERE that uses a KEY column. To disable safe mode, toggle the option in Preferences -> SQL Editor and reconnect.');
  }
  const posicions = (db, t) => { const r = sqlite(db, 'SELECT rowid FROM "' + t + '" ORDER BY ' + _.ordrePk(db.taules[t])); const m = new Map(); if (r.length) r[0].values.forEach((x, k) => m.set(x[0], k + 1)); return m; };
  function updateSql(st, s, ctx) {
    const o = parseUpdDel(s, 'UPDATE');
    const refs = refsTaules(st, ctx, o.refs);
    if (!refs.length) throw errSintaxi(s);
    let obj = refs[0];
    const q = o.sets.find(a => a.c.includes('.')); if (q) { const al = q.c.split('.')[0].toLowerCase(); obj = refs.find(r => r.alias.toLowerCase() === al || r.t.toLowerCase() === al) || obj; }
    const { db, t, T } = obj;
    potEscriure(st, ctx, 'UPDATE', t, db);
    if (TG()) TG().comprovaUs(st, ctx, db, t);
    safeUpd(ctx, T, o, 'UPDATE');
    const sets = o.sets.map(a => { const c = colDe(T, a.c.split('.').pop()); if (!c) throw E(1054, '42S22', 'Unknown column \'' + a.c + '\' in \'field list\''); return { i: T.cols.indexOf(c), c, e: a.e }; });
    const sel = 'SELECT ' + qn(obj.alias) + '.rowid, ' + sets.map(a => a.e).join(', ') + ' FROM ' + o.refs + (o.where ? ' WHERE ' + o.where : '') + (o.order ? ' ' + o.order : '') + (o.limit ? ' ' + o.limit : '');
    const js = varsJson(sel);
    AV_FN = [];
    const res = sqlite(db, _.preparaSqlite(transforma(sel, ctx, st, { json: js })));
    const fnAv = AV_FN.slice(); AV_FN = [];
    const strict = estricte(ctx) && !o.ignore, mode = strict ? 'E' : 'W';
    if (fnAv.length && strict) { const e = E(fnAv[0][1], 'HY000', fnAv[0][2]); e.avisos = fnAv.map(a => ['Error', a[1], a[2]]); throw e; }
    const avs = fnAv.slice();
    // amb una cerca per clau (PRIMARY o UNIQUE d'una columna = valor, o IN), MySQL numera les files trobades; si no, les recorre totes
    const perClau = (() => { const w = (o.where || '').trim(); const m = w.match(/^(?:`?\w+`?\.)?`?(\w+)`?\s*(?:=\s*(?:'(?:[^'\\]|\\.|'')*'|-?\d+(?:\.\d+)?)|IN\s*\([^()]*\))$/i); if (!m || !T.meta) return false; const c = m[1].toLowerCase(); return (T.meta.pk.length === 1 && T.meta.pk[0].toLowerCase() === c) || T.meta.uniq.some(u => u.cols.length === 1 && u.cols[0].toLowerCase() === c); })();
    const pos = perClau ? new Map(((res.length ? res[0].values : []).map(r => r[0]).filter((x, k, L) => L.indexOf(x) === k)).map((x, k) => [x, k + 1])) : posicions(db, t);
    let coincideixen = 0, canviades = 0; const vistes = new Set();
    transaccio(db, () => {
      for (const row of (res.length ? res[0].values : [])) {
        const rid = row[0]; if (vistes.has(rid)) continue; vistes.add(rid); coincideixen++;
        const vell = fila(db, t, rid), nou = vell.slice(), nf = pos.get(rid) || 1;
        const rowAv = [];
        sets.forEach((a, k) => {
          let v = valSql(row[k + 1]);
          if (typeof v === 'string' && RE_FN_JSON.test(a.e)) v = jsonNorm(v);
          if (v === null && a.c.nn) { rowAv.push([strict ? 'Error' : 'Warning', 1048, 'Column \'' + a.c.c + '\' cannot be null']); nou[a.i] = implicit(a.c); return; }
          const cv = converteix(a.c, v, nf, mode, t); rowAv.push(...cv.av); nou[a.i] = cv.v;
        });
        const errA = rowAv.find(x => x[0] === 'Error');
        if (errA) { const e = E(errA[1], errA[1] === 1406 ? '22001' : errA[1] === 1265 ? '01000' : errA[1] === 1048 ? '23000' : 'HY000', errA[2]); e.avisos = avs.concat(rowAv.filter(x => x[0] === 'Error')); throw e; }
        avs.push(...rowAv);
        if (TG()) { const nn = TG().abans(st, ctx, db, t, 'UPDATE', vell, nou, nf); nn.forEach((v, i) => { nou[i] = v; }); }
        if (!nou.some((v, i) => v !== vell[i])) { if (TG()) TG().despres(st, ctx, db, t, 'UPDATE', vell, nou, nf); continue; }
        const canv = new Set(T.cols.filter((c, i) => nou[i] !== vell[i]).map(c => c.c.toLowerCase()));
        const ck = checkFila(st, ctx, db, t, nou); if (ck) { const msg = 'Check constraint \'' + ck + '\' is violated.'; if (o.ignore) { avs.push(['Warning', 3819, msg]); continue; } throw E(3819, 'HY000', msg); }
        const cf = conflictes(db, t, nou, rid);
        if (cf.length) { if (o.ignore) { avs.push(['Warning', 1062, 'Duplicate entry \'' + cf[0].valor + '\' for key \'' + cf[0].clau + '\'']); continue; } throw E(1062, '23000', 'Duplicate entry \'' + cf[0].valor + '\' for key \'' + cf[0].clau + '\''); }
        const fk = fkFill(db, t, nou, ctx, canv); if (fk) { if (o.ignore) { avs.push(['Warning', 1452, fk]); continue; } throw E(1452, '23000', fk); }
        const fp = fkPare(db, t, vell, ctx, false, canv); if (fp) { if (o.ignore) { avs.push(['Warning', 1451, fp]); continue; } throw E(1451, '23000', fp); }
        sqlite(db, 'UPDATE "' + t + '" SET ' + T.cols.map(c => '"' + c.c + '" = ?').join(', ') + ' WHERE rowid = ?', nou.map((v, i) => valorBd(T.cols[i], v)).concat([rid]));
        canviades++;
        if (TG()) TG().despres(st, ctx, db, t, 'UPDATE', vell, nou, nf);
      }
    });
    ctx.avisos.push(...avs);
    registra(st, { tipus: 'update', sql: s, db: db.nom, taula: t, coincideixen, canviades, usuari: ctx.usuari, on: ctx.on });
    return { afectades: canviades, info: 'Rows matched: ' + coincideixen + '  Changed: ' + canviades + '  Warnings: ' + avs.length };
  }
  function deleteSql(st, s, ctx) {
    const o = parseUpdDel(s, 'DELETE');
    const refs = refsTaules(st, ctx, o.refs);
    if (!refs.length) throw errSintaxi(s);
    const obj = o.objectiu ? refs.find(r => r.alias.toLowerCase() === o.objectiu.toLowerCase() || r.t.toLowerCase() === o.objectiu.toLowerCase()) : refs[0];
    if (!obj) throw E(1109, '42S02', 'Unknown table \'' + o.objectiu + '\' in MULTI DELETE');
    const { db, t, T } = obj;
    potEscriure(st, ctx, 'DELETE', t, db);
    if (TG()) TG().comprovaUs(st, ctx, db, t);
    safeUpd(ctx, T, o, 'DELETE');
    const sel = 'SELECT ' + qn(obj.alias) + '.rowid FROM ' + o.refs + (o.where ? ' WHERE ' + o.where : '') + (o.order ? ' ' + o.order : '') + (o.limit ? ' ' + o.limit : '');
    const res = sqlite(db, _.preparaSqlite(transforma(sel, ctx, st, { json: varsJson(sel) })));
    let n = 0; const avs = [];
    transaccio(db, () => {
      for (const [rid] of (res.length ? res[0].values : [])) {
        const v = fila(db, t, rid); if (!v) continue;
        if (TG()) TG().abans(st, ctx, db, t, 'DELETE', v, null, n + 1);
        const e1 = fkPare(db, t, v, ctx, true);
        if (e1) { if (o.ignore) { avs.push(['Warning', 1451, e1]); continue; } throw E(1451, '23000', e1); }
        sqlite(db, 'DELETE FROM "' + t + '" WHERE rowid = ?', [rid]); n++;
        if (TG()) TG().despres(st, ctx, db, t, 'DELETE', v, null, n);
      }
    });
    ctx.avisos.push(...avs);
    registra(st, { tipus: 'delete', sql: s, db: db.nom, taula: t, files: n, usuari: ctx.usuari, on: ctx.on });
    return { afectades: n };
  }

  /* ================= DDL ================= */
  function metaDeResultat(r, origens) { // columnes d'un CREATE TABLE ... SELECT
    return r.cols.map((nom, i) => {
      const o = origens && origens[i];
      if (o) { const c = Object.assign({}, o, { c: nom }); delete c.ai; if (c.nn && !c.teDef) { c.teDef = true; c.def = c.k === 'int' || c.k === 'dec' || c.k === 'real' ? '0' : c.k === 'str' || c.k === 'enum' ? '' : c.def; if (c.def === undefined) delete c.teDef; } return c; }
      const k = r.kinds[i] || { k: 'str' };
      if (k.k === 'int') return { c: nom, k: 'int', t: 'bigint', min: -9223372036854775808, max: 9223372036854775807 };
      if (k.k === 'dec') return { c: nom, k: 'dec', p: 12 + (k.s || 0), s: k.s || 0, t: 'decimal(' + (12 + (k.s || 0)) + ',' + (k.s || 0) + ')' };
      if (k.k === 'real') return { c: nom, k: 'real', t: 'double' };
      if (k.k === 'date' || k.k === 'datetime') return { c: nom, k: k.k, t: k.k };
      if (k.k === 'json') return { c: nom, k: 'json', t: 'json' };
      const mx = Math.max(1, ...r.rows.map(x => x[i] === null ? 0 : [...String(x[i])].length));
      return { c: nom, k: 'str', len: Math.max(mx, 1), t: 'varchar(' + Math.max(mx, 1) + ')' };
    });
  }
  function origensSelect(st, ctx, sel) { // si els ítems són columnes simples, en retorna la definició
    try {
      const h = amagaLiterals(sel); const m = h.match(/^\s*SELECT\s+(?:DISTINCT\s+)?([\s\S]+?)\s+FROM\s+((?:`?\w+`?\.)?`?\w+`?)(?:\s+(?:AS\s+)?`?(\w+)`?)?/i); if (!m) return null;
      const { T } = taulaDe(st, ctx, m[2]);
      const its = divideix(sel.slice(h.indexOf(m[1]), h.indexOf(m[1]) + m[1].length));
      const out = [];
      for (const it of its) { if (it.trim() === '*') { T.cols.forEach(c => out.push(c)); continue; } const x = it.trim().match(/^(?:`?\w+`?\.)?`?(\w+)`?(?:\s+(?:AS\s+)?`?\w+`?)?$/i); const c = x && colDe(T, x[1]); out.push(c || null); }
      return out;
    } catch (e) { return null; }
  }
  function createTable(st, s, ctx) {
    const h = amagaLiterals(s);
    const mm = h.match(/^\s*CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(IF\s+NOT\s+EXISTS\s+)?((?:`?\w+`?\.)?`?\w+`?)\s*/i);
    if (!mm) throw errSintaxi(s);
    const nomQ = mm[2].replace(/`/g, ''), [qdb, qt] = nomQ.includes('.') ? nomQ.split('.') : [null, nomQ];
    const db = dbDe(st, ctx, qdb);
    potEscriure(st, ctx, 'CREATE', qt);
    if (resolTaula(db, qt)) { if (mm[1]) { ctx.avisos.push(['Note', 1050, 'Table \'' + qt + '\' already exists']); return { afectades: 0 }; } throw E(1050, '42S01', 'Table \'' + qt + '\' already exists'); }
    const resta = s.slice(mm[0].length), hr = amagaLiterals(resta);
    let meta, files = null;
    const like = hr.match(/^\(?\s*LIKE\s+((?:`?\w+`?\.)?`?\w+`?)\s*\)?\s*$/i);
    if (like) {
      const o = taulaDe(st, ctx, like[1]);
      meta = JSON.parse(JSON.stringify(o.T.meta)); meta.fks = []; meta.nom = qt;
    } else {
      let defs = null, sel = null;
      if (hr.startsWith('(')) { const j = parenFi(hr, 0); defs = resta.slice(0, j + 1); const rr = resta.slice(j + 1).trim(); if (rr) sel = rr; }
      else sel = resta.trim();
      if (sel) { sel = sel.replace(/^(?:ENGINE\s*=\s*\w+\s*|DEFAULT\s+CHARSET\s*=\s*\w+\s*|CHARSET\s*=\s*\w+\s*|COLLATE\s*=\s*\w+\s*)+/i, '').replace(/^AS\s+/i, '').replace(/^(IGNORE|REPLACE)\s+/i, ''); if (!sel.trim()) sel = null; }
      if (defs) { meta = _.parseCreate('CREATE TABLE `' + qt + '` ' + defs); if (meta.err) throw meta.err === 'tipus' ? errSintaxi(meta.def) : errSintaxi(defs); }
      if (sel) {
        if (!/^\(?\s*(SELECT|WITH|TABLE)\b/i.test(sel)) throw errSintaxi(sel);
        const r = sentenciaImp(st, sel, ctx); if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg);
        const cm = metaDeResultat(r, origensSelect(st, ctx, sel));
        if (!meta) meta = { nom: qt, cols: cm, pk: [], uniq: [], keys: [], fks: [] };
        else cm.forEach(c => { if (!colDe(meta, c.c)) meta.cols.push(c); });
        files = { cols: r.cols, rows: r.rows };
      }
    }
    if (!meta || !meta.cols || !meta.cols.length) throw errSintaxi(s);
    if (ctx.fkc !== false) for (const f of meta.fks) { if (f.ref.toLowerCase() !== qt.toLowerCase() && !resolTaula(db, f.ref)) throw E(1824, 'HY000', 'Failed to open the referenced table \'' + f.ref + '\''); }
    // noms d'FK únics a la base de dades
    for (const f of meta.fks) for (const C of Object.values(db.taules)) if (C.meta.fks.some(x => x.nom.toLowerCase() === f.nom.toLowerCase())) throw E(1826, 'HY000', 'Duplicate foreign key constraint name \'' + f.nom + '\'');
    meta.nom = qt;
    _.creaTaula(db, qt, { create: null, meta, rows: [] });
    db.taules[qt].create = null;
    let n = 0;
    if (files) {
      const T = db.taules[qt];
      try {
        transaccio(db, () => { files.rows.forEach((row, k) => { const r = omple(T, files.cols.map((c, i) => [c.toLowerCase(), row[i]]), k + 1, estricte(ctx) ? 'E' : 'W', ctx, {}); const e = r.av.find(a => a[0] === 'Error'); if (e) throw E(e[1], 'HY000', e[2]); ctx.avisos.push(...r.av); nouAI(T, r.vals); escriu(db, qt, r.vals); n++; }); });
      } catch (e) { delete db.taules[qt]; db.sql.run('DROP TABLE IF EXISTS "' + qt + '"'); throw e; }
    }
    registra(st, { tipus: 'createtable', sql: s, db: db.nom, taula: qt, usuari: ctx.usuari, on: ctx.on });
    return files ? { afectades: n, info: 'Records: ' + n + '  Duplicates: 0  Warnings: ' + ctx.avisos.length } : { afectades: 0 };
  }
  function dropTable(st, s, ctx) {
    const m = s.match(/^DROP\s+(?:TEMPORARY\s+)?TABLES?\s+(IF\s+EXISTS\s+)?([\s\S]+?)(?:\s+(?:RESTRICT|CASCADE))?$/i); if (!m) throw errSintaxi(s);
    const noms = divideix(m[2]);
    const llista = [], desconegudes = [];
    for (const nm of noms) {
      const x = nm.replace(/`/g, '').trim(); const [qd, qt] = x.includes('.') ? x.split('.') : [null, x];
      const db = resolDb(st, qd || ctx.db); if (!db) { if (!qd) throw E(1046, '3D000', 'No database selected'); desconegudes.push((qd) + '.' + qt); continue; }
      const t = resolTaula(db, qt); if (!t) { desconegudes.push(db.nom + '.' + qt); continue; }
      llista.push({ db, t });
    }
    if (desconegudes.length && !m[1]) throw E(1051, '42S02', 'Unknown table \'' + desconegudes.join(',') + '\'');
    desconegudes.forEach(d => ctx.avisos.push(['Note', 1051, 'Unknown table \'' + d + '\'']));
    for (const { db, t } of llista) {
      potEscriure(st, ctx, 'DROP', t);
      if (ctx.fkc !== false) { const f = fillsDe(db, t).find(x => x.t.toLowerCase() !== t.toLowerCase() && !llista.some(l => l.db === db && l.t === x.t)); if (f) throw E(3730, 'HY000', 'Cannot drop table \'' + t + '\' referenced by a foreign key constraint \'' + f.f.nom + '\' on table \'' + f.t + '\'.'); }
    }
    for (const { db, t } of llista) { delete db.taules[t]; db.sql.run('DROP TABLE IF EXISTS "' + t + '"'); registra(st, { tipus: 'droptable', db: db.nom, taula: t, usuari: ctx.usuari }); }
    return { afectades: 0 };
  }
  function truncate(st, s, ctx) {
    const m = s.match(/^TRUNCATE\s+(?:TABLE\s+)?((?:`?\w+`?\.)?`?\w+`?)\s*$/i); if (!m) throw errSintaxi(s);
    const { db, t, T } = taulaDe(st, ctx, m[1]);
    potEscriure(st, ctx, 'DROP', t);
    if (ctx.fkc !== false) { const f = fillsDe(db, t).find(x => x.t.toLowerCase() !== t.toLowerCase()); if (f) throw E(1701, '42000', 'Cannot truncate a table referenced in a foreign key constraint (`' + db.nom + '`.`' + f.t + '`, CONSTRAINT `' + f.f.nom + '`)'); }
    db.sql.run('DELETE FROM "' + t + '"'); T.autoinc = 1;
    registra(st, { tipus: 'truncate', db: db.nom, taula: t, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }
  function reconstrueix(db, t, metaNou, mapa, ctx, mode) { // mapa: índex vell per a cada columna nova (o -1)
    const T = db.taules[t], vells = filesTaula(db, t), ai = T.autoinc;
    const rows = vells.map((r, k) => metaNou.cols.map((c, i) => {
      if (mapa[i] < 0) return c.teDef ? c.def : (c.nn ? (c.ai ? null : implicit(c)) : null);
      const v = r[mapa[i]]; if (v === null) { if (c.nn && !c.ai) { const msg = 'Invalid use of NULL value'; throw E(1138, '22004', msg); } return null; }
      const cv = converteix(c, v, k + 1, mode, t); const e = cv.av.find(a => a[0] === 'Error'); if (e) throw E(e[1], 'HY000', e[2]); ctx.avisos.push(...cv.av); return cv.v;
    }));
    const create = T.create;
    _.creaTaula(db, t, { create: null, meta: metaNou, rows: [] });
    const N = db.taules[t]; N.create = null; N.autoinc = ai;
    if (T.__tid) N.__tid = T.__tid; // els triggers continuen lligats a la taula (ALTER TABLE no els esborra)
    N.trigger = T.trigger || '';
    rows.forEach(r => { nouAI(N, r); escriu(db, t, r); });
    return rows.length;
  }
  function alterTable(st, s, ctx) {
    const m = amagaLiterals(s).match(/^ALTER\s+TABLE\s+((?:`?\w+`?\.)?`?\w+`?)\s+/i); if (!m) throw errSintaxi(s);
    const { db, t, T } = taulaDe(st, ctx, m[1]);
    potEscriure(st, ctx, 'ALTER', t);
    const accions = divideix(s.slice(m[0].length));
    let meta = JSON.parse(JSON.stringify(T.meta)); let mapa = meta.cols.map((c, i) => i); let nomNou = null, ai = null, reconstruir = false;
    const defCol = txt => { const x = _.parseCreate('CREATE TABLE `x` (' + txt + ')'); if (x.err) throw errSintaxi(txt); return x; };
    for (const a of accions) {
      const ha = amagaLiterals(a); let x;
      if ((x = ha.match(/^ADD\s+(?:CONSTRAINT\s+`?(\w+)`?\s+)?FOREIGN\s+KEY\b/i))) {
        const d = defCol(a.replace(/^ADD\s+/i, '')); const f = d.fks[0]; if (!x[1]) { let n = 1; while (meta.fks.some(y => y.nom === t + '_ibfk_' + n) || Object.values(db.taules).some(C => C.meta.fks.some(y => y.nom === t + '_ibfk_' + n))) n++; f.nom = t + '_ibfk_' + n; }
        if (ctx.fkc !== false && !resolTaula(db, f.ref)) throw E(1824, 'HY000', 'Failed to open the referenced table \'' + f.ref + '\'');
        if (ctx.fkc !== false) { const rows = filesTaula(db, t); for (const r of rows) { const tmp = { meta: { fks: [f] } }; const vals = T.cols.map((c, i) => r[i]); const e = (function () { const fk = Object.assign({}, f); const vs = fk.cols.map(c => vals[T.cols.findIndex(y => y.c.toLowerCase() === c.toLowerCase())]); if (vs.some(v => v === null)) return null; const P = resolTaula(db, fk.ref); const PT = db.taules[P]; const rr = sqlite(db, 'SELECT 1 FROM "' + P + '" WHERE ' + fk.rcols.map(c => '"' + c + '" = ?').join(' AND '), fk.rcols.map((c, k) => valorBd(colDe(PT, c) || { k: 'str' }, vs[k]))); return rr.length ? null : 'x'; })(); if (e) throw E(1452, '23000', 'Cannot add or update a child row: a foreign key constraint fails (`' + db.nom + '`.`#sql-1_2a`, CONSTRAINT `' + f.nom + '` FOREIGN KEY (' + f.cols.map(qn).join(', ') + ') REFERENCES `' + f.ref + '` (' + f.rcols.map(qn).join(', ') + '))'); void tmp; } }
        meta.fks.push(f); continue;
      }
      if ((x = ha.match(/^ADD\s+(?:CONSTRAINT\s+`?\w+`?\s+)?PRIMARY\s+KEY\s*\(/i))) {
        if (meta.pk.length) throw E(1068, '42000', 'Multiple primary key defined');
        meta.pk = a.slice(a.indexOf('(') + 1, a.lastIndexOf(')')).split(',').map(c => c.replace(/`/g, '').trim());
        meta.pk.forEach(c => { const cc = colDe(meta, c); if (!cc) throw E(1072, '42000', 'Key column \'' + c + '\' doesn\'t exist in table'); cc.nn = true; });
        const v = filesTaula(db, t); const idx = meta.pk.map(c => meta.cols.findIndex(y => y.c.toLowerCase() === c.toLowerCase())); const vist = new Set();
        for (const r of v) { const k = idx.map(i => r[mapa[i]]); if (k.some(z => z === null)) throw E(1138, '22004', 'Invalid use of NULL value'); const kk = k.join('-').toLowerCase(); if (vist.has(kk)) throw E(1062, '23000', 'Duplicate entry \'' + k.join('-') + '\' for key \'' + t + '.PRIMARY\''); vist.add(kk); }
        reconstruir = true; continue;
      }
      if ((x = ha.match(/^ADD\s+(?:CONSTRAINT\s+`?(\w+)`?\s+)?UNIQUE\s+(?:KEY|INDEX)?\s*`?(\w+)?`?\s*\(/i))) { const cols = a.slice(a.indexOf('(') + 1, a.lastIndexOf(')')).split(',').map(c => c.replace(/`/g, '').trim()); meta.uniq.push({ nom: x[2] || x[1] || cols[0], cols }); continue; }
      if ((x = ha.match(/^ADD\s+(?:KEY|INDEX)\s+`?(\w+)?`?\s*\(/i))) { const cols = a.slice(a.indexOf('(') + 1, a.lastIndexOf(')')).split(',').map(c => c.replace(/`/g, '').trim()); meta.keys.push({ nom: x[1] || cols[0], cols }); continue; }
      if ((x = ha.match(/^ADD\s+(?:COLUMN\s+)?/i))) {
        let txt = a.slice(x[0].length).trim(); let pos = null; const pm = amagaLiterals(txt).match(/\s+(FIRST|AFTER\s+`?(\w+)`?)\s*$/i); if (pm) { pos = pm[2] || 'FIRST'; txt = txt.slice(0, pm.index); }
        const d = defCol(txt); const c = d.cols[0];
        if (colDe(meta, c.c)) throw E(1060, '42S21', 'Duplicate column name \'' + c.c + '\'');
        let k = meta.cols.length; if (pos === 'FIRST') k = 0; else if (pos) k = meta.cols.findIndex(y => y.c.toLowerCase() === pos.toLowerCase()) + 1;
        meta.cols.splice(k, 0, c); mapa.splice(k, 0, -1); if (d.pk.length) meta.pk = d.pk; if (d.uniq.length) meta.uniq.push(...d.uniq); reconstruir = true; continue;
      }
      if ((x = ha.match(/^DROP\s+(?:FOREIGN\s+KEY)\s+`?(\w+)`?$/i))) { const i = meta.fks.findIndex(f => f.nom.toLowerCase() === x[1].toLowerCase()); if (i < 0) throw E(1091, '42000', 'Can\'t DROP \'' + x[1] + '\'; check that column/key exists'); meta.fks.splice(i, 1); continue; }
      if ((x = ha.match(/^DROP\s+PRIMARY\s+KEY$/i))) { meta.pk = []; continue; }
      if ((x = ha.match(/^DROP\s+(?:INDEX|KEY)\s+`?(\w+)`?$/i))) { meta.uniq = meta.uniq.filter(u => u.nom.toLowerCase() !== x[1].toLowerCase()); meta.keys = meta.keys.filter(u => u.nom.toLowerCase() !== x[1].toLowerCase()); continue; }
      if ((x = ha.match(/^DROP\s+(?:COLUMN\s+)?`?(\w+)`?$/i))) { const i = meta.cols.findIndex(c => c.c.toLowerCase() === x[1].toLowerCase()); if (i < 0) throw E(1091, '42000', 'Can\'t DROP \'' + x[1] + '\'; check that column/key exists'); meta.cols.splice(i, 1); mapa.splice(i, 1); meta.pk = meta.pk.filter(c => c.toLowerCase() !== x[1].toLowerCase()); reconstruir = true; continue; }
      if ((x = ha.match(/^(MODIFY|CHANGE)\s+(?:COLUMN\s+)?/i))) {
        let txt = a.slice(x[0].length).trim(); let vell;
        if (/^CHANGE/i.test(x[1])) { const y = txt.match(/^`?(\w+)`?\s+/); vell = y[1]; txt = txt.slice(y[0].length); }
        const pm = amagaLiterals(txt).match(/\s+(FIRST|AFTER\s+`?(\w+)`?)\s*$/i); if (pm) txt = txt.slice(0, pm.index);
        const d = defCol(txt); const c = d.cols[0]; vell = vell || c.c;
        const i = meta.cols.findIndex(y => y.c.toLowerCase() === vell.toLowerCase()); if (i < 0) throw E(1054, '42S22', 'Unknown column \'' + vell + '\' in \'' + t + '\'');
        if (meta.pk.some(p => p.toLowerCase() === vell.toLowerCase())) c.nn = true;
        meta.pk = meta.pk.map(p => p.toLowerCase() === vell.toLowerCase() ? c.c : p);
        meta.cols[i] = c; if (d.pk.length) meta.pk = [c.c]; reconstruir = true; continue;
      }
      if ((x = ha.match(/^RENAME\s+(?:TO|AS)?\s*`?(\w+)`?$/i))) { nomNou = x[1]; continue; }
      if ((x = ha.match(/^RENAME\s+COLUMN\s+`?(\w+)`?\s+TO\s+`?(\w+)`?$/i))) { const c = colDe(meta, x[1]); if (!c) throw E(1054, '42S22', 'Unknown column \'' + x[1] + '\' in \'' + t + '\''); meta.pk = meta.pk.map(p => p.toLowerCase() === c.c.toLowerCase() ? x[2] : p); c.c = x[2]; reconstruir = true; continue; }
      if ((x = ha.match(/^AUTO_INCREMENT\s*=?\s*(\d+)$/i))) { ai = +x[1]; continue; }
      if (/^(ENGINE|DEFAULT\s+CHARSET|CHARSET|COLLATE|CONVERT\s+TO)\b/i.test(ha)) continue;
      throw errSintaxi(a);
    }
    let n = 0;
    if (reconstruir) n = transaccio(db, () => reconstrueix(db, t, meta, mapa, ctx, estricte(ctx) ? 'E' : 'W'));
    else { T.meta = meta; T.cols = meta.cols; T.create = null; }
    if (ai) db.taules[t].autoinc = Math.max(ai, db.taules[t].autoinc);
    if (nomNou) renomena(db, t, nomNou);
    registra(st, { tipus: 'alter', sql: s, db: db.nom, taula: nomNou || t, usuari: ctx.usuari, on: ctx.on });
    return reconstruir ? { afectades: n, info: 'Records: ' + n + '  Duplicates: 0  Warnings: ' + ctx.avisos.length } : { afectades: 0, info: 'Records: 0  Duplicates: 0  Warnings: 0' };
  }
  function renomena(db, t, nou) {
    if (resolTaula(db, nou)) throw E(1050, '42S01', 'Table \'' + nou + '\' already exists');
    db.sql.run('ALTER TABLE "' + t + '" RENAME TO "' + nou + '"');
    db.taules[nou] = db.taules[t]; delete db.taules[t]; db.taules[nou].meta.nom = nou; db.taules[nou].nom = nou; db.taules[nou].create = null;
    Object.values(db.taules).forEach(C => C.meta.fks.forEach(f => { if (f.ref.toLowerCase() === t.toLowerCase()) f.ref = nou; }));
  }

  /* ================= SET, SHOW, DESCRIBE, CHECKSUM ================= */
  function setSql(st, s, ctx) {
    const as = divideix(s.replace(/^SET\s+/i, ''));
    for (const a of as) {
      let m;
      if ((m = a.match(/^@(`[^`]+`|\w+)\s*:?=\s*([\s\S]+)$/))) {
        const nom = m[1].replace(/`/g, '').toLowerCase(), ex = m[2].trim(); let v, bin = false, mm;
        if ((mm = ex.match(/^LOAD_FILE\s*\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")\s*\)$/i))) { ACT = { st, ctx }; v = FN.LOAD_FILE(llegeixLit(mm[1], 0)[0]); bin = v !== null; }
        else if ((mm = ex.match(/^CONVERT\s*\(\s*LOAD_FILE\s*\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")\s*\)\s+USING\s+(\w+)\s*\)$/i))) { ACT = { st, ctx }; const b = FN.LOAD_FILE(llegeixLit(mm[1], 0)[0]); v = b === null ? null : (decodifica(b, 0, b.length, mm[2]).s !== undefined && decodifica(b, 0, b.length, mm[2]).err === undefined ? decodifica(b, 0, b.length, mm[2]).s : decLaxe(b, 0, b.length)); }
        else { AV_FN = []; const dbE = dbExpr(st, ctx); const r = avaluaExprs(st, ctx, dbE, [ex]); v = r.length ? r[0][0] : null; if (v instanceof Uint8Array) { bin = true; } ctx.avisos.push(...AV_FN); AV_FN = [];
          // una variable de sessió amb un DECIMAL conserva l'escala (SET @p = 840.00; SELECT @p -> 840.00)
          if (typeof v === 'number' && dbE) { try { const kx = _.kindExpr(ex, dbE, _.taulesFrom(ex, dbE)); if (kx && kx.k === 'dec') { ctx.vars[nom] = { v, bin, dec: kx.s }; continue; } } catch (e) { /* res */ } } }
        ctx.vars[nom] = { v, bin };
        continue;
      }
      if ((m = a.match(/^NAMES\s+/i)) || /^CHARACTER\s+SET\s+/i.test(a)) continue;
      m = a.match(/^(?:(GLOBAL|SESSION|LOCAL|PERSIST)\s+|@@(?:(GLOBAL|SESSION|LOCAL|PERSIST)\.)?)?(\w+)\s*:?=\s*([\s\S]+)$/i);
      if (!m) throw errSintaxi(a);
      const ambit = (m[1] || m[2] || '').toUpperCase(), nom = m[3].toLowerCase();
      let val = m[4].trim(); if (/^['"]/.test(val)) val = llegeixLit(val, 0)[0]; else if (/^DEFAULT$/i.test(val)) val = null;
      const on = v => /^(1|ON|TRUE)$/i.test(String(v)), off = v => /^(0|OFF|FALSE)$/i.test(String(v));
      const bool = v => { if (on(v)) return true; if (off(v)) return false; throw E(1231, '42000', 'Variable \'' + nom + '\' can\'t be set to the value of \'' + v + '\''); };
      if (nom === 'local_infile') {
        if (ambit !== 'GLOBAL' && ambit !== 'PERSIST') throw E(1229, 'HY000', 'Variable \'local_infile\' is a GLOBAL variable and should be set with SET GLOBAL');
        if (ctx.usuari !== 'root') throw E(1227, '42000', 'Access denied; you need (at least one of) the SUPER or SYSTEM_VARIABLES_ADMIN privilege(s) for this operation');
        st.server.localInfile = val === null ? false : bool(val); registra(st, { tipus: 'setglobal', nom, valor: st.server.localInfile, usuari: ctx.usuari, on: ctx.on }); continue;
      }
      if (nom === 'foreign_key_checks') { ctx.fkc = val === null ? true : bool(val); registra(st, { tipus: 'set', nom, valor: ctx.fkc, usuari: ctx.usuari, on: ctx.on }); continue; }
      if (nom === 'sql_safe_updates') { ctx.safe = val === null ? true : bool(val); continue; }
      if (nom === 'sql_mode') { ctx.sqlMode = val === null ? undefined : String(val).toUpperCase(); continue; }
      if (nom === 'secure_file_priv') throw E(1238, 'HY000', 'Variable \'secure_file_priv\' is a read only variable');
      if (['autocommit', 'unique_checks', 'sql_notes', 'time_zone', 'character_set_client', 'character_set_results', 'character_set_connection', 'collation_connection', 'max_allowed_packet', 'innodb_lock_wait_timeout', 'transaction_isolation'].includes(nom)) continue;
      throw E(1193, 'HY000', 'Unknown system variable \'' + m[3] + '\'');
    }
    return { afectades: 0 };
  }
  const VARS_SHOW = ['local_infile', 'secure_file_priv', 'foreign_key_checks', 'sql_mode', 'sql_safe_updates', 'character_set_database', 'character_set_client', 'character_set_server', 'collation_database', 'max_allowed_packet', 'autocommit', 'version'];
  function showVariables(st, s, ctx) {
    const m = s.match(/^SHOW\s+(GLOBAL\s+|SESSION\s+)?VARIABLES(?:\s+LIKE\s+('(?:[^'\\]|\\.)*'|"[^"]*"))?\s*$/i); if (!m) return null;
    const pat = m[2] ? llegeixLit(m[2], 0)[0] : '%';
    const re = new RegExp('^' + pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i');
    const rows = VARS_SHOW.filter(n => re.test(n)).sort().map(n => { let v = varSessio(ctx, st, n); if (n === 'local_infile' || n === 'foreign_key_checks' || n === 'sql_safe_updates' || n === 'autocommit') v = v ? 'ON' : 'OFF'; return [n, v === null ? '' : String(v)]; });
    return _.taulaSimple(['Variable_name', 'Value'], rows);
  }
  function describe(st, s, ctx) {
    const m = s.match(/^(?:DESCRIBE|DESC|EXPLAIN|SHOW\s+(?:FULL\s+)?(?:COLUMNS|FIELDS)\s+(?:FROM|IN))\s+((?:`?\w+`?\.)?`?\w+`?)(?:\s+(?:FROM|IN)\s+`?(\w+)`?)?\s*$/i); if (!m) return null;
    const { T } = taulaDe(st, ctx, (m[2] ? m[2] + '.' : '') + m[1]);
    const uniq = new Set(T.meta.uniq.filter(u => u.cols.length === 1).map(u => u.cols[0].toLowerCase()));
    const mul = new Set([...T.meta.keys.map(k => k.cols[0]), ...T.meta.fks.map(f => f.cols[0]), ...T.meta.uniq.filter(u => u.cols.length > 1).map(u => u.cols[0])].map(x => x.toLowerCase()));
    const rows = T.cols.map(c => { const lc = c.c.toLowerCase(); return [c.c, c.t, c.nn ? 'NO' : 'YES', T.meta.pk.some(p => p.toLowerCase() === lc) ? 'PRI' : uniq.has(lc) ? 'UNI' : mul.has(lc) ? 'MUL' : '', c.teDef ? (c.def === null ? null : String(c.def)) : null, c.ai ? 'auto_increment' : c.def === 'CURRENT_TIMESTAMP' ? 'DEFAULT_GENERATED' : '']; });
    return _.taulaSimple(['Field', 'Type', 'Null', 'Key', 'Default', 'Extra'], rows);
  }
  function showCreate(st, s, ctx) {
    const m = s.match(/^SHOW\s+CREATE\s+TABLE\s+((?:`?\w+`?\.)?`?\w+`?)\s*$/i); if (!m) return null;
    const { db, t, T } = taulaDe(st, ctx, m[1]);
    const txt = _.createText(T).replace(/;$/, '');
    return _.taulaSimple(['Table', 'Create Table'], [[t, txt]]);
  }
  function crc32(str) { let c, crc = 0xFFFFFFFF; const b = enc8.encode(str); for (let n = 0; n < b.length; n++) { c = (crc ^ b[n]) & 0xFF; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xFFFFFFFF) >>> 0; }
  function checksum(st, s, ctx) {
    const m = s.match(/^CHECKSUM\s+TABLES?\s+([\s\S]+?)(?:\s+(QUICK|EXTENDED))?\s*$/i); if (!m) return null;
    const rows = divideix(m[1]).map(nm => {
      const x = nm.replace(/`/g, '').trim(); const [qd, qt] = x.includes('.') ? x.split('.') : [null, x];
      const db = resolDb(st, qd || ctx.db); const t = db && resolTaula(db, qt);
      if (!t) { ctx.avisos.push(['Error', 1146, 'Table \'' + (db ? db.nom : qd) + '.' + qt + '\' doesn\'t exist']); return [(db ? db.nom : qd) + '.' + qt, null]; }
      let sum = 0; filesTaula(db, t).forEach(r => { sum = (sum + crc32(JSON.stringify(r))) % 4294967296; });
      return [db.nom + '.' + t, String(sum)];
    });
    const r = _.taulaSimple(['Table', 'Checksum'], rows); r.kinds[1] = { k: 'int' }; return r;
  }
  function showWarnings(s, ctx) {
    const m = s.match(/^SHOW\s+(COUNT\s*\(\s*\*\s*\)\s+)?(WARNINGS|ERRORS)(?:\s+LIMIT\s+(?:(\d+)\s*,\s*)?(\d+))?\s*$/i); if (!m) return null;
    let l = (ctx.avisos || []); if (/ERRORS/i.test(m[2])) l = l.filter(a => a[0] === 'Error');
    if (m[1]) { const r = _.taulaSimple(['@@session.' + (/ERRORS/i.test(m[2]) ? 'error_count' : 'warning_count')], [[String(l.length)]]); r.kinds[0] = { k: 'int' }; return r; }
    if (m[4]) l = l.slice(+(m[3] || 0), +(m[3] || 0) + +m[4]);
    const r = _.taulaSimple(['Level', 'Code', 'Message'], l.map(a => [a[0], String(a[1]), a[2]])); r.kinds[1] = { k: 'int' }; r.avisosShow = true; return r;
  }

  /* ================= SELECT: JSON_TABLE i reescriptura ================= */
  let nJT = 0;
  function parseColsJT(txt) {
    return divideix(txt).map(d => {
      const h = amagaLiterals(d); let m;
      if ((m = h.match(/^NESTED\s+(?:PATH\s+)?/i))) { const r = llegeixLit(d, m[0].length); const rest = d.slice(r[1]).trim(); const mm = amagaLiterals(rest).match(/^COLUMNS\s*\(/i); if (!mm) throw errSintaxi(rest); const j = parenFi(amagaLiterals(rest), mm[0].length - 1); return { nested: true, path: parsePath(r[0]), cols: parseColsJT(rest.slice(mm[0].length, j)) }; }
      if ((m = h.match(/^`?(\w+)`?\s+FOR\s+ORDINALITY$/i))) return { c: m[1], ord: true, col: { c: m[1], k: 'int', t: 'int unsigned', min: 0, max: 4294967295 } };
      m = h.match(/^`?(\w+)`?\s+([\s\S]+?)\s+(EXISTS\s+)?PATH\s+(?=')/i); if (!m) throw errSintaxi(d);
      const tc = _.tipusCol(d.slice(h.indexOf(m[2]), h.indexOf(m[2]) + m[2].length)); if (!tc) throw errSintaxi(m[2]);
      const r = llegeixLit(d, m[0].length); const rest = d.slice(r[1]).trim();
      const o = { c: m[1], col: Object.assign({ c: m[1] }, tc), path: parsePath(r[0]), exists: !!m[3] };
      const de = rest.match(/(NULL|ERROR|DEFAULT\s+('(?:[^'\\]|\\.|'')*'))\s+ON\s+EMPTY/i); if (de) o.buit = de[2] ? llegeixLit(de[2], 0)[0] : de[1].toUpperCase();
      const dr = rest.match(/(NULL|ERROR|DEFAULT\s+('(?:[^'\\]|\\.|'')*'))\s+ON\s+ERROR/i); if (dr) o.error = dr[2] ? llegeixLit(dr[2], 0)[0] : dr[1].toUpperCase();
      return o;
    });
  }
  const colsPlanes = cols => cols.flatMap(c => c.nested ? colsPlanes(c.cols) : [c]);
  function valorJT(c, node) {
    if (c.exists) return avalua(node, c.path).length ? '1' : '0';
    const r = avalua(node, c.path);
    if (!r.length) { if (c.buit === 'ERROR') throw E(3665, '22035', 'Missing value for JSON_TABLE column \'' + c.c + '\''); if (c.buit !== undefined && c.buit !== 'NULL') { try { return valorJT({ col: c.col, path: [] , c: c.c }, jsonParse(c.buit)); } catch (e) { return c.buit; } } return null; }
    if (r.length > 1) { if (c.error === 'ERROR') throw E(3666, '22034', 'Can\'t store an array or an object in the scalar column \'' + c.c + '\' of JSON_TABLE \'jt\'.'); return c.error && c.error !== 'NULL' ? c.error : null; }
    const v = r[0];
    if (c.col.k === 'json') return jsonText(v);
    if (v === null) return null;
    if (v instanceof Map || Array.isArray(v)) { if (c.error === 'ERROR') throw E(3666, '22034', 'Can\'t store an array or an object in the scalar column \'' + c.c + '\' of JSON_TABLE \'jt\'.'); return c.error && c.error !== 'NULL' ? c.error : null; }
    let txt = v instanceof JNum ? v.t : typeof v === 'boolean' ? (c.col.k === 'int' || c.col.k === 'dec' || c.col.k === 'real' ? (v ? '1' : '0') : String(v)) : v;
    const cv = converteix(c.col, txt, 1, 'E');
    if (cv.av.some(a => a[0] !== 'Note')) { if (c.error === 'ERROR') throw E(3669, '22003', 'Value is out of range for JSON_TABLE\'s column \'' + c.c + '\''); return c.error && c.error !== 'NULL' ? c.error : null; }
    return cv.v;
  }
  function filesJT(node, spec) {
    const out = []; let ord = 0;
    for (const m of avalua(node, spec.path)) {
      ord++;
      const base = {};
      spec.cols.forEach(c => { if (c.nested) return; base[c.c.toLowerCase()] = c.ord ? String(ord) : valorJT(c, m); });
      const nested = spec.cols.filter(c => c.nested);
      if (!nested.length) { out.push(base); continue; }
      let alguna = false;
      for (const n of nested) { const sub = filesJT(m, n); sub.forEach(r => out.push(Object.assign({}, base, r))); if (sub.length) alguna = true; }
      if (!alguna) out.push(base);
    }
    return out;
  }
  // materialitza els JSON_TABLE d'una consulta; retorna { sql, neteja }
  function materialitzaJT(st, ctx, db, sql) {
    const temps = []; let s = sql, guard = 0;
    for (;;) {
      const h = amagaLiterals(s); const m = /\bJSON_TABLE\s*\(/i.exec(h); if (!m || guard++ > 10) break;
      const ini = m.index + m[0].length - 1, fi = parenFi(h, ini); if (fi < 0) throw errSintaxi(s.slice(m.index));
      const dins = s.slice(ini + 1, fi), hd = amagaLiterals(dins);
      const k1 = partNivell0(hd, /,/gy); if (!k1.length) throw errSintaxi(dins);
      const expr = dins.slice(0, k1[0][0]).trim();
      const r2 = hd.slice(k1[0][0] + 1).search(/\S/) + k1[0][0] + 1;
      if (!/['"]/.test(dins[r2])) throw errSintaxi(dins.slice(r2));
      const pl = llegeixLit(dins, r2); const path = parsePath(pl[0]);
      const resta = dins.slice(pl[1]).trim(); const mc = amagaLiterals(resta).match(/^COLUMNS\s*\(/i); if (!mc) throw errSintaxi(resta);
      const jc = parenFi(amagaLiterals(resta), mc[0].length - 1);
      const spec = { path, cols: parseColsJT(resta.slice(mc[0].length, jc)) };
      const planes = colsPlanes(spec.cols);
      // àlies
      const desp = s.slice(fi + 1); const ma = amagaLiterals(desp).match(/^\s*(?:AS\s+)?`?(\w+)`?/i);
      if (!ma || /^(ON|WHERE|JOIN|LEFT|INNER|CROSS|GROUP|ORDER|LIMIT)$/i.test(ma[1])) throw E(1096, 'HY000', 'Every table function must have an alias');
      const alias = ma[1];
      const tn = '__jt' + (++nJT);
      // lateral?
      const ref = amagaLiterals(expr).match(/^(?:`?(\w+)`?\.)?`?(\w+)`?$/);
      let lateral = null;
      if (ref && !/^@/.test(expr) && !/^(NULL)$/i.test(expr)) {
        const pre = s.slice(0, m.index);
        const al = _.taulesFrom(pre.replace(/,\s*$/, '').replace(/\b(LEFT|RIGHT|INNER|CROSS)?\s*(OUTER\s+)?JOIN\s*$/i, '') + ' ', db);
        let a = ref[1] ? ref[1].toLowerCase() : null, tt = a ? al[a] : null;
        if (!a) for (const [k, v] of Object.entries(al)) if (db.taules[v] && colDe(db.taules[v], ref[2])) { a = k; tt = v; break; }
        if (tt) lateral = { alias: a, t: tt, col: ref[2] };
      }
      let docs;
      if (lateral) { const r = sqlite(db, 'SELECT rowid, "' + lateral.col + '" FROM "' + lateral.t + '"'); docs = r.length ? r[0].values.map(x => [x[0], x[1]]) : []; }
      else {
        const vm = expr.match(/^@(\w+)$/); if (vm) { const v = (ctx.vars || {})[vm[1].toLowerCase()]; if (v && v.bin) throw E(3144, '22032', 'Cannot create a JSON value from a string with CHARACTER SET \'binary\'.'); }
        const v = avaluaExprs(st, ctx, db, [expr])[0][0]; docs = [[null, v]];
      }
      db.sql.run('CREATE TEMP TABLE "' + tn + '" ("__rid" INTEGER, "__n" INTEGER' + planes.map(c => ', "' + c.c + '" ' + _.sqliteTipus(c.col.k)).join('') + ')');
      db.sql.run('CREATE INDEX temp."' + tn + '_i" ON "' + tn + '" ("__rid", "__n")');
      temps.push(tn);
      let nn = 0;
      for (const [rid, d] of docs) {
        if (d === null || d === undefined) continue;
        let doc; try { doc = jsonParse(d instanceof Uint8Array ? decLaxe(d, 0, d.length) : String(d)); } catch (e) { if (!e.jsonErr) throw e; throw E(3141, '22032', 'Invalid JSON text in argument 1 to function json_table: "' + e.msg + '" at position ' + e.pos + '.'); }
        for (const r of filesJT(doc, spec)) db.sql.run('INSERT INTO "' + tn + '" VALUES (?, ?' + ',?'.repeat(planes.length) + ')', [rid, ++nn].concat(planes.map(c => { const v = r[c.c.toLowerCase()]; return v === undefined ? null : valorBd(c.col, v); })));
      }
      db.taules[tn] = { meta: { nom: tn, cols: planes.map(c => c.col), pk: [], uniq: [], keys: [], fks: [] }, cols: planes.map(c => c.col), temporal: true };
      // reescriptura de la referència
      let antes = s.slice(0, m.index), despres = desp.slice(ma[0].length);
      const hb = amagaLiterals(antes);
      const joinM = hb.match(/\b((?:LEFT|RIGHT)\s+(?:OUTER\s+)?|INNER\s+|CROSS\s+)?JOIN\s*$/i), comaM = hb.match(/,\s*$/);
      const cond = lateral ? alias + '.`__rid` = ' + qn(lateral.alias) + '.rowid' : '1';
      if (joinM) {
        const left = /^(LEFT|RIGHT)/i.test(joinM[1] || '');
        antes = antes.slice(0, joinM.index) + (left ? 'LEFT JOIN ' : 'JOIN ');
        const mo = amagaLiterals(despres).match(/^\s*ON\b/i);
        if (mo) despres = ' ON ' + cond + ' AND ' + despres.slice(mo[0].length).trimStart();
        else despres = ' ON ' + cond + despres;
        s = antes + '`' + tn + '` AS ' + alias + despres;
      } else if (comaM && lateral) {
        s = antes.slice(0, comaM.index) + ' JOIN `' + tn + '` AS ' + alias + ' ON ' + cond + despres;
      } else s = antes + '`' + tn + '` AS ' + alias + despres;
      // expansió de * perquè no surti __rid
      if (lateral || true) s = expandeixEstrella(s, db);
    }
    return { sql: s, neteja: () => temps.forEach(t => { try { db.sql.run('DROP TABLE IF EXISTS temp."' + t + '"'); } catch (e) { /* res */ } delete db.taules[t]; }) };
  }
  function expandeixEstrella(s, db) {
    const h = amagaLiterals(s); const m = h.match(/^\s*SELECT\s+(DISTINCT\s+)?/i); if (!m) return s;
    const fr = partNivell0(h, /\bFROM\b/gyi); if (!fr.length) return s;
    const llista = s.slice(m[0].length, fr[0][0]);
    const its = divideix(llista); const al = _.taulesFrom(s, db);
    const ordre = []; const re = /(?:\bFROM\b|\bJOIN\b|,)\s*`?(\w+)`?(?:\s+(?:AS\s+)?`?(\w+)`?)?/gi; let mm;
    const hh = amagaLiterals(s.slice(fr[0][0]));
    while ((mm = re.exec(hh))) { const t = resolTaula(db, mm[1]); let a = mm[2] || mm[1]; if (/^(ON|WHERE|JOIN|LEFT|INNER|CROSS|GROUP|ORDER|LIMIT|HAVING)$/i.test(a)) a = mm[1]; if (t) ordre.push({ t, a }); }
    let canvi = false;
    const nous = its.map(it => {
      const x = it.trim(); let q;
      if (x === '*') { canvi = true; return ordre.map(o => db.taules[o.t].cols.map(c => '`' + o.a + '`.`' + c.c + '`').join(', ')).join(', '); }
      if ((q = x.match(/^`?(\w+)`?\.\*$/))) { const o = ordre.find(y => y.a.toLowerCase() === q[1].toLowerCase()); if (o) { canvi = true; return db.taules[o.t].cols.map(c => '`' + o.a + '`.`' + c.c + '`').join(', '); } }
      return it;
    });
    void al;
    return canvi ? s.slice(0, m[0].length) + nous.join(', ') + ' ' + s.slice(fr[0][0]) : s;
  }
  // àlies amb el text original per als ítems que la reescriptura canvia (capçaleres com MySQL)
  function ambAlies(s, ctx, st) {
    const h = amagaLiterals(s); const m = h.match(/^\s*SELECT\s+((?:DISTINCT|ALL|SQL_\w+)\s+)*/i); if (!m) return transforma(s, ctx, st, { json: varsJson(s) });
    const fr = partNivell0(h, /\bFROM\b/gyi); const fiItems = fr.length ? fr[0][0] : (() => { const p = partNivell0(h, /\b(WHERE|GROUP|HAVING|ORDER|LIMIT|UNION|INTO)\b/gyi); return p.length ? p[0][0] : s.length; })();
    const js = varsJson(s);
    const its = divideix(s.slice(m[0].length, fiItems));
    const nous = its.map(it => {
      const t = transforma(it, ctx, st, { json: js });
      if (t === it) return it;
      const ma = amagaLiterals(it.trim()).match(/([^\s])\s+(AS\s+)?(`[^`]+`|[A-Za-z_]\w*|'[^']*'|"[^"]*")$/i);
      if (ma && (ma[2] || /[\w`)'"]/.test(ma[1])) && !/^(END|NULL|TRUE|FALSE)$/i.test(ma[3])) return t;
      return t + ' AS `' + it.trim().replace(/`/g, '``') + '`';
    });
    return s.slice(0, m[0].length) + nous.join(', ') + ' ' + transforma(s.slice(fiItems), ctx, st, { json: js });
  }

  // InnoDB retorna les files per ordre de clau primària: si a SQLite l'ordre d'inserció ja no hi coincideix
  // (REPLACE, esborrats i reinserits...), s'afegeix un ORDER BY a les consultes simples d'una sola taula
  function ordrePerDefecte(st, ctx, s) {
    const h = amagaLiterals(s);
    if (!/^SELECT\b/i.test(h) || /\b(ORDER\s+BY|GROUP\s+BY|DISTINCT|UNION|JOIN|INTO|HAVING)\b/i.test(h) || /\b(COUNT|SUM|AVG|MIN|MAX|GROUP_CONCAT|JSON_ARRAYAGG|JSON_OBJECTAGG|STD|STDDEV|VARIANCE)\s*\(/i.test(h)) return s;
    const fr = partNivell0(h, /\bFROM\b/gyi); if (fr.length !== 1) return s;
    const m = h.slice(fr[0][0]).match(/^FROM\s+((?:`?\w+`?\.)?`?\w+`?)(?:\s+(?:AS\s+)?(?!WHERE\b|LIMIT\b)`?(\w+)`?)?\s*(?=$|WHERE\b|LIMIT\b)/i);
    if (!m) return s;
    let o; try { o = taulaDe(st, ctx, m[1]); } catch (e) { return s; }
    const T = o.T; if (!T.meta || !T.meta.pk.length) return s;
    const r = sqlite(o.db, 'SELECT rowid FROM "' + o.t + '" ORDER BY ' + _.ordrePk(T));
    const ids = r.length ? r[0].values.map(x => x[0]) : [];
    if (ids.every((x, k) => !k || x > ids[k - 1])) return s;
    const pre = m[2] || m[1].replace(/`/g, '').split('.').pop();
    const ord = ' ORDER BY ' + T.meta.pk.map(c => '`' + pre + '`.`' + c + '`').join(', ');
    const li = partNivell0(h, /\bLIMIT\b/gyi);
    return li.length ? s.slice(0, li[0][0]) + ord + ' ' + s.slice(li[0][0]) : s + ord;
  }

  /* ================= despatx ================= */
  function sentenciaImp(st, sql, ctx) { const c = Object.assign({}, ctx, { avisos: [] }); const r = S.sentencia(st, sql, c); return r; }
  function despatxa(st, s, ctx, base) {
    const h = amagaLiterals(s);
    if (ctx.tx && /^(CREATE|DROP|ALTER|TRUNCATE|RENAME)\b/i.test(h) && !/^CREATE\s+TEMPORARY\b/i.test(h)) txFi(st, ctx, true); // DDL: COMMIT implícit
    if (/^LOAD\s+DATA\b/i.test(h)) return loadData(st, s, ctx);
    if (/^LOAD\s+XML\b/i.test(h)) throw E(1235, '42000', 'This version of MySQL doesn\'t yet support \'LOAD XML\' (laboratori)');
    if (/^(INSERT|REPLACE)\b/i.test(h)) return insertSql(st, s, ctx);
    if (/^UPDATE\b/i.test(h)) return updateSql(st, s, ctx);
    if (/^DELETE\b/i.test(h)) return deleteSql(st, s, ctx);
    if (/^CREATE\s+(TEMPORARY\s+)?TABLE\b/i.test(h)) return createTable(st, s, ctx);
    if (/^DROP\s+(TEMPORARY\s+)?TABLES?\b/i.test(h)) return dropTable(st, s, ctx);
    if (/^TRUNCATE\b/i.test(h)) return truncate(st, s, ctx);
    if (/^ALTER\s+TABLE\b/i.test(h)) return alterTable(st, s, ctx);
    if (/^RENAME\s+TABLES?\b/i.test(h)) { divideix(s.replace(/^RENAME\s+TABLES?\s+/i, '')).forEach(p => { const m = p.match(/^((?:`?\w+`?\.)?`?\w+`?)\s+TO\s+`?(\w+)`?$/i); if (!m) throw errSintaxi(p); const { db, t } = taulaDe(st, ctx, m[1]); potEscriure(st, ctx, 'ALTER', t); renomena(db, t, m[2]); }); return { afectades: 0 }; }
    if (/^CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(h)) { const m = s.match(/^CREATE\s+(UNIQUE\s+)?INDEX\s+`?(\w+)`?\s+ON\s+((?:`?\w+`?\.)?`?\w+`?)\s*\(([^)]*)\)/i); if (!m) throw errSintaxi(s); return alterTable(st, 'ALTER TABLE ' + m[3] + ' ADD ' + (m[1] ? 'UNIQUE ' : '') + 'INDEX `' + m[2] + '` (' + m[4] + ')', ctx); }
    if (/^SET\b/i.test(h) && !/^SET\s+(PASSWORD|ROLE|TRANSACTION)\b/i.test(h)) return setSql(st, s, ctx);
    if (/^(START\s+TRANSACTION|BEGIN)(\s+WORK)?\b/i.test(h)) { txInici(st, ctx); registra(st, { tipus: 'begin', usuari: ctx.usuari, on: ctx.on }); return { afectades: 0 }; }
    if (/^COMMIT(\s+WORK)?$/i.test(h)) { txFi(st, ctx, true); return { afectades: 0 }; }
    if (/^ROLLBACK(\s+WORK)?$/i.test(h)) { txFi(st, ctx, false); return { afectades: 0 }; }
    let r;
    if ((r = showVariables(st, s, ctx))) return r;
    if ((r = describe(st, s, ctx))) return r;
    if ((r = showCreate(st, s, ctx))) return r;
    if ((r = checksum(st, s, ctx))) return r;
    // consultes
    if (/^\(?\s*(SELECT|WITH)\b/i.test(h) && !/\bINTO\s+(OUTFILE|DUMPFILE)\b/i.test(h) && calTransformar(s)) {
      if (/^SELECT\s+(@@(GLOBAL\.)?secure_file_priv|VERSION\(\)|DATABASE\(\)|USER\(\))\s*$/i.test(s)) return base(st, s, ctx);
      const db = resolDb(st, ctx.db) || dbExpr(st, ctx);
      let x = ordrePerDefecte(st, ctx, s), neteja = null;
      if (/\bJSON_TABLE\s*\(/i.test(h)) { const mt = materialitzaJT(st, ctx, db, s); x = mt.sql; neteja = mt.neteja; }
      try {
        x = ambAlies(x, ctx, st);
        const c2 = Object.assign({}, ctx); if (neteja && !resolDb(st, ctx.db)) c2.db = db.nom;
        AV_FN = [];
        const rr = base(st, x, neteja && !resolDb(st, ctx.db) ? c2 : ctx);
        ctx.avisos.push(...AV_FN); AV_FN = [];
        return rr;
      } finally { if (neteja) neteja(); }
    }
    AV_FN = [];
    r = base(st, /^SELECT\b/i.test(h) ? ordrePerDefecte(st, ctx, s) : s, ctx);
    ctx.avisos.push(...AV_FN); AV_FN = [];
    return r;
  }
  function sentencia(st, sql, ctx, base) {
    ctx = ctx || {};
    ctx.vars = ctx.vars || {};
    if (ctx.fkc === undefined) ctx.fkc = true;
    for (const d of Object.values(st.dbs)) instalFn(d);
    const actAnt = ACT;
    ACT = { st, ctx };
    const s = String(sql).trim().replace(/;\s*$/, '').trim();
    const sw = showWarnings(s, ctx);
    if (sw) return sw;
    ctx.avisosAnt = ctx.avisos || [];
    ctx.avisos = [];
    let r;
    try { r = despatxa(st, s, ctx, base); }
    catch (e) {
      if (e instanceof ErrMy) { r = { err: e.my }; if (e.avisos) { ctx.avisos.push(...e.avisos); r.errRegistrat = true; } }
      else if (e && /MYSQLERR\|/.test(e.message || '')) { const x = errDeSqlite(e); r = { err: x.my }; }
      else { const db = resolDb(st, ctx.db); const x = _.errSqlite(e, db); r = { err: x }; }
    }
    if (ctx.dinsTrigger) ACT = actAnt;
    if (r.err) {
      const mm = String(r.err.msg || '').match(/MYSQLERR\|(\d+)\|([\s\S]*)$/);
      if (mm) r.err = { codi: +mm[1], estat: +mm[1] === 3141 || +mm[1] === 3144 ? '22032' : 'HY000', msg: mm[2] };
      if (!r.errRegistrat) ctx.avisos.push(['Error', r.err.codi, r.err.msg]);
    } else if (!r.avisosShow) {
      const n = ctx.avisos.length; if (n) { r.avisos = n; r.llistaAvisos = ctx.avisos.slice(); }
    }
    return r;
  }

  /* ================= Workbench: Table Data Import Wizard, Data Import, Run SQL Script ================= */
  function detectaCsv(text) {
    const l = text.replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '';
    const c = { ';': (l.match(/;/g) || []).length, ',': (l.match(/,/g) || []).length, '\t': (l.match(/\t/g) || []).length };
    return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
  }
  function parseCsvWb(text, sep, enc) { // CSV a la manera del Workbench: cometes dobles, separador, línia LF o CRLF
    const rows = []; let row = [], f = '', q = false, i = 0, tenia = false;
    text = text.replace(/^\uFEFF/, '');
    while (i < text.length) {
      const c = text[i];
      if (q) { if (c === enc) { if (text[i + 1] === enc) { f += enc; i += 2; continue; } q = false; i++; continue; } f += c; i++; continue; }
      if (c === enc && f === '' ) { q = true; tenia = true; i++; continue; }
      if (c === sep) { row.push(f); f = ''; tenia = false; i++; continue; }
      if (c === '\r' && text[i + 1] === '\n') { i++; continue; }
      if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; tenia = false; i++; continue; }
      f += c; i++;
    }
    if (f !== '' || row.length || tenia) { row.push(f); rows.push(row); }
    return rows;
  }
  // lectura del fitxer per a l'assistent: { cols, rows, err }
  function wbLlegeix(st, cfg) {
    const p = S.abs(cfg.path, S.HOME); const f = st.client.fs[p];
    if (!f) return { err: 'No s\'ha trobat el fitxer ' + cfg.path };
    const bytes = bytesDe(f);
    const enc = (cfg.encoding || 'utf-8').toLowerCase();
    let text;
    if (enc === 'utf-8') { const d = decUtf8(bytes, 0, bytes.length); text = d.err === undefined ? d.s : decLaxe(bytes, 0, bytes.length).replace(/\?/g, '\uFFFD'); }
    else text = decLatin1(bytes, 0, bytes.length);
    if (cfg.format === 'json' || /\.json$/i.test(p) && cfg.format !== 'csv') {
      let v; try { v = jsonParse(text); } catch (e) { return { err: 'El fitxer no és un JSON vàlid: ' + e.msg }; }
      if (!Array.isArray(v) || !v.every(x => x instanceof Map)) return { err: 'L\'assistent només importa un JSON que sigui una llista d\'objectes ([{...}, {...}]).' };
      const cols = []; v.forEach(o => [...o.keys()].forEach(k => { if (!cols.includes(k)) cols.push(k); }));
      return { cols, rows: v.map(o => cols.map(k => o.has(k) ? (o.get(k) instanceof Map || Array.isArray(o.get(k)) ? jsonText(o.get(k)) : escalar(o.get(k))) : null)), path: p, json: true };
    }
    const sep = cfg.sep && cfg.sep !== 'auto' ? cfg.sep : detectaCsv(text);
    const rows = parseCsvWb(text, sep, cfg.enclose === '' ? '\u0000' : (cfg.enclose || '"'));
    if (!rows.length) return { err: 'El fitxer és buit.' };
    const cols = rows[0].map((c, i) => c.trim() || 'col' + (i + 1));
    return { cols, rows: rows.slice(1).filter(r => !(r.length === 1 && r[0] === '')), path: p, sep, text };
  }
  function tipusWb(vals) { // tipus que proposa el Workbench per a una taula nova
    const v = vals.filter(x => x !== null && x !== '');
    if (v.length && v.every(x => /^-?\d+$/.test(String(x)) && Math.abs(+x) < 2147483648)) return 'int';
    if (v.length && v.every(x => /^-?\d+(\.\d+)?$/.test(String(x)))) return 'double';
    if (v.length && v.every(x => /^\s*[\[{]/.test(String(x)) && (() => { try { jsonParse(x); return true; } catch (e) { return false; } })())) return 'json';
    return 'text';
  }
  // cfg: { path, encoding, sep, enclose, desti:'existent'|'nova', db, taula, truncar, mapa:[nomColDesti|null per cada columna], tipus:[...] }
  function wbTableImport(st, cfg) {
    const L = wbLlegeix(st, cfg); if (L.err) return { err: L.err };
    const ctx = { usuari: st.wb.usuari || 'root', db: cfg.db, on: 'wb', vars: {}, fkc: true, avisos: [] };
    const db = resolDb(st, cfg.db); if (!db) return { err: 'No existeix la base de dades ' + cfg.db };
    instalFn(db);
    let t = cfg.taula;
    const log = [];
    if (cfg.desti === 'nova') {
      if (resolTaula(db, t)) { if (!cfg.esborrarSiExisteix) return { err: 'La taula ' + t + ' ja existeix.' }; const d = S.sentencia(st, 'DROP TABLE `' + t + '`', ctx); if (d.err) return { err: d.err.msg }; }
      const tipus = cfg.tipus || L.cols.map((c, i) => tipusWb(L.rows.map(r => r[i])));
      const sql = 'CREATE TABLE `' + t + '` (' + L.cols.map((c, i) => '`' + c + '` ' + tipus[i]).join(', ') + ')';
      const r = S.sentencia(st, sql, ctx); if (r.err) return { err: r.err.msg };
      log.push(sql);
      cfg.mapa = L.cols.slice();
    } else {
      t = resolTaula(db, t); if (!t) return { err: 'No existeix la taula ' + cfg.taula };
      if (cfg.truncar) { const r = S.sentencia(st, 'TRUNCATE TABLE `' + t + '`', ctx); if (r.err) return { err: 'No s\'ha pogut buidar la taula: ' + r.err.msg }; log.push('TRUNCATE TABLE `' + t + '`'); }
    }
    const mapa = (cfg.mapa || L.cols.map(c => { const T = db.taules[t]; const x = colDe(T, c); return x ? x.c : null; }));
    const usats = mapa.map((m, i) => m ? i : -1).filter(i => i >= 0);
    if (!usats.length) return { err: 'No hi ha cap columna del fitxer assignada a la taula.' };
    let ok = 0; const errors = [];
    L.rows.forEach((r, k) => {
      const vals = usats.map(i => { const v = r[i]; return v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : litSqlite(v); });
      const sql = 'INSERT INTO `' + t + '` (' + usats.map(i => '`' + mapa[i] + '`').join(', ') + ') VALUES (' + vals.join(', ') + ')';
      const rr = S.sentencia(st, sql, ctx);
      if (rr.err) errors.push({ fila: k + 1, msg: 'Error Code: ' + rr.err.codi + '. ' + rr.err.msg, dades: r }); else ok++;
    });
    registra(st, { tipus: 'wbimport', path: L.path, db: db.nom, taula: t, desti: cfg.desti, total: L.rows.length, importades: ok, errors: errors.length, encoding: cfg.encoding || 'utf-8', truncar: !!cfg.truncar, json: !!L.json });
    return { total: L.rows.length, importades: ok, errors, taula: t, log };
  }
  // Server > Data Import (fitxer autònom .sql) o File > Run SQL Script
  function wbScript(st, cfg) {
    const p = S.abs(cfg.path, S.HOME); const f = st.client.fs[p];
    if (!f) return { err: 'No s\'ha trobat el fitxer ' + cfg.path };
    if (f.gz) return { err: 'El fitxer està comprimit (.gz): descomprimeix-lo abans (gunzip).' };
    const ctx = { usuari: st.wb.usuari || 'root', db: cfg.db || null, on: 'wb', vars: {}, fkc: true };
    if (cfg.novaDb) { const r = S.sentencia(st, 'CREATE DATABASE `' + cfg.novaDb + '`', ctx); if (r.err && r.err.codi !== 1007) return { err: r.err.msg }; ctx.db = cfg.novaDb; }
    const r = _.restaura(st, f.text, ctx);
    registra(st, { tipus: cfg.tipus === 'script' ? 'wbscript' : 'wbrestore', path: p, db: r.db || ctx.db, err: r.err || null, n: r.n, usuari: ctx.usuari });
    return r;
  }

  S._ext = { sentencia, jsonNorm, tanca: (st, ctx) => txFi(st, ctx, false) };
  S._ajudaExtra = 'Importació:\n  mysql --local-infile=1 ...   permet LOAD DATA LOCAL des d\'aquest client\n  dins de mysql>: source fitxer.sql (o \\. fitxer.sql) executa un script del portàtil\n  zcat còpia.sql.gz | mysql -u root -p bd   restaura una còpia comprimida\nFitxers per importar: ~/Baixades (portàtil) i ' + (S.SECURE || '/var/lib/mysql-files/') + ' (servidor)\n';
  S.imp = { converteix, implicit, valSql, litDeValor, transforma, avaluaExprs, fila, sqlite, estricte, errDeSqlite, taulaDe, llegeixFiles, parseLoad, jsonParse, jsonText, jsonNorm, parsePath, avalua, strToDate, bytesDe, decodifica, wbLlegeix, wbTableImport, wbScript, tipusWb, arrodoneix, ErrMy };
  S.wbTableImport = wbTableImport; S.wbScript = wbScript; S.wbLlegeix = wbLlegeix;
})(typeof self !== 'undefined' ? self : this);
