/* Motor SQL del playground: sql.js + capa MySQL, en un Web Worker. */
if (!self.BUNDLED) importScripts('compat.js', 'exercicis.js', 'esquema_info.js', 'dml.js');
const C = self.MySQLCompat;
const DB_KEY = 'cadena-v1';
const DADES_BYTES = 16328672;
const MAX_ROWS = 100000;
const SHOW_ROWS = 500;
const GENERADES = `UPDATE Clients SET nom_complet = nom || ' ' || IFNULL(cognoms, '');
UPDATE Habitacions SET capacitat_total = capacitat_adults + capacitat_nens;
UPDATE Reserves SET nombre_nits = CAST(julianday(data_sortida) - julianday(data_entrada) AS INTEGER),
  nombre_total_persones = nombre_adults + nombre_nens,
  import_total = ROUND(import_habitacions + import_serveis + import_taxes, 2);`;
let SQL = null, db = null, D = null;
const refCache = new Map();
const EX = new Map(self.EXERCICIS.map(e => [e.id, e]));

const post = (m) => self.postMessage(m);
const progress = (fase, pct) => post({ type: 'progress', fase, pct });

function b64ToBytes(b64) {
  const bin = atob(b64); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function idb() {
  return new Promise((res, rej) => {
    let r; try { r = indexedDB.open('hotel-sql', 1); } catch (e) { rej(e); return; }
    r.onupgradeneeded = () => r.result.createObjectStore('db');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function cacheGet() {
  try {
    const d = await idb();
    return await new Promise(res => { const q = d.transaction('db').objectStore('db').get(DB_KEY); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
  } catch (e) { return null; }
}
async function cachePut(bytes) {
  try {
    const d = await idb();
    await new Promise(res => { const t = d.transaction('db', 'readwrite'); t.objectStore('db').put(bytes, DB_KEY); t.oncomplete = res; t.onerror = res; });
  } catch (e) { /* sense memòria cau: no passa res */ }
}
async function fetchText(url, fase, from, to) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('No s\'ha pogut descarregar ' + url + ' (' + r.status + ')');
  const total = +r.headers.get('Content-Length') || DADES_BYTES;
  if (!r.body || !r.body.getReader) return r.text();
  const reader = r.body.getReader(); const chunks = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    chunks.push(value); got += value.length;
    progress(fase + ' (' + (got / 1048576).toFixed(1) + ' MB)', from + (to - from) * Math.min(1, got / total));
  }
  const all = new Uint8Array(got); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
  return new TextDecoder('utf-8').decode(all);
}

async function init(opts) {
  progress('Engegant el motor SQL', 2);
  try {
    if (!self.BUNDLED) importScripts('sqlwasm.js', 'sql-wasm.js');
    SQL = await initSqlJs({ wasmBinary: b64ToBytes(self.SQL_WASM_B64) });
  } catch (e) {
    // si l'entorn no permet WebAssembly, es fa servir la versió JavaScript pura (més lenta)
    progress('Engegant el motor SQL (mode compatible)', 3);
    importScripts('sql-asm.js');
    SQL = await initSqlJs();
  }
  progress('Cercant una còpia desada de la base de dades', 6);
  const cached = await cacheGet();
  if (cached) {
    db = new SQL.Database(new Uint8Array(cached));
  } else {
    // obert com a fitxer local: la pàgina ja envia l'esquema i les dades
    const esquema = opts && opts.esquema ? opts.esquema : await fetchText('esquema.txt', 'Descarregant l\'esquema', 6, 8);
    const dades = opts && opts.dades ? opts.dades : await fetchText('dades.txt', 'Descarregant les dades', 8, 80);
    db = new SQL.Database();
    db.exec(esquema.replace(/CREATE INDEX[^;]*;/g, ''));
    const parts = dades.split(/\n(?=INSERT INTO )/);
    db.exec('BEGIN');
    parts.forEach((p, i) => {
      const s = p.replace(/^--[^\n]*$/gm, '');
      if (s.trim()) db.exec(s);
      if (i % 20 === 0) progress('Construint la base de dades', 80 + 15 * i / parts.length);
    });
    db.exec(GENERADES);
    db.exec('COMMIT');
    progress('Creant índexs', 96);
    db.exec((esquema.match(/CREATE INDEX[^;]*;/g) || []).join('\n'));
    cachePut(db.export());
  }
  C.install(db);
  db.exec('PRAGMA foreign_keys = ON');
  if (self.DML) D = self.DML.create(db, C, self.ESQUEMA);
  progress('Llest', 100);
}

function readOnlyCheck(sql) {
  const code = C.splitCode(sql).filter(p => p.code).map(p => p.t).join(' ');
  const m = code.match(/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|TRUNCATE|GRANT|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE)\b|\bREPLACE\s+INTO\b/i);
  if (m) throw new Error('Aquest playground és de només lectura: no es pot fer ' + m[0].toUpperCase() + '. Escriu consultes SELECT.');
  if (!code.trim()) throw new Error('No hi ha cap consulta per executar.');
}
const fixName = n => String(n).replace(/\*1\.0\//g, '/');

function special(sql) {
  const s = sql.trim().replace(/;\s*$/, '');
  if (/^SHOW\s+TABLES$/i.test(s)) {
    return { columns: ['Tables_in_cadena'], values: Object.keys(self.ESQUEMA).sort().map(t => [t]) };
  }
  const m = s.match(/^(?:DESCRIBE|DESC|SHOW\s+COLUMNS\s+FROM)\s+`?(\w+)`?$/i);
  if (m) {
    const t = Object.keys(self.ESQUEMA).find(k => k.toLowerCase() === m[1].toLowerCase());
    if (!t) throw new Error('No existeix la taula: ' + m[1]);
    const info = self.ESQUEMA[t];
    return { columns: ['Field', 'Type', 'Key', 'Referencia'], values: info.cols.map(c => [c.c, c.t, c.pk ? 'PRI' : (info.fk[c.c] ? 'MUL' : ''), info.fk[c.c] || null]) };
  }
  return null;
}

function run(sql, maxRows) {
  const sp = special(sql); if (sp) return sp;
  readOnlyCheck(sql);
  const rw = C.rewrite(sql);
  let last = null;
  const it = db.iterateStatements(rw);
  try {
    for (const st of it) {
      const cols = st.getColumnNames(); const rows = [];
      while (st.step()) {
        if (rows.length >= maxRows) throw new Error('La consulta retorna més de ' + maxRows.toLocaleString('ca') + ' files. Revisa les condicions de JOIN o afegeix filtres.');
        rows.push(st.get());
      }
      if (cols.length) last = { columns: cols.map(fixName), values: rows };
    }
  } catch (e) { try { it.finalize(); } catch (x) { /* ja tancat */ } throw e; }
  return last || { columns: [], values: [] };
}

function traduirError(msg) {
  let m = String(msg && msg.message || msg);
  m = m.replace(/^no such column: (.*)$/, 'No existeix la columna: $1')
    .replace(/^no such table: (.*)$/, 'No existeix la taula: $1')
    .replace(/^near "(.*)": syntax error$/, 'Error de sintaxi a prop de «$1»')
    .replace(/^incomplete input$/, 'La consulta està incompleta (falta tancar algun parèntesi o alguna clàusula).')
    .replace(/^ambiguous column name: (.*)$/, 'Columna ambigua: $1 (indica de quina taula és, per exemple h.$1)')
    .replace(/^no such function: (.*)$/, 'No existeix la funció: $1')
    .replace(/^misuse of aggregate: (.*)$/, 'Ús incorrecte d\'una funció d\'agregació: $1 (potser l\'has de posar al HAVING)')
    .replace(/^wrong number of arguments to function (.*)$/, 'Nombre incorrecte d\'arguments a la funció $1')
    .replace(/^a GROUP BY clause is required before HAVING$/, 'Cal un GROUP BY abans del HAVING.')
    .replace(/^SELECTs to the left and right of (.*) do not have the same number of result columns$/, 'Les consultes a banda i banda de $1 no tenen el mateix nombre de columnes.');
  return m;
}
const trim = r => ({ columns: r.columns, values: r.values.slice(0, SHOW_ROWS), total: r.values.length });

self.onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === 'init') { await init(m); post({ type: 'ready' }); return; }
    const t0 = performance.now();
    if (m.type === 'run') {
      const r = run(m.sql, MAX_ROWS);
      post({ type: 'result', reqId: m.reqId, result: trim(r), ms: performance.now() - t0 });
    } else if (m.type === 'run-dml') {
      // exercici de modificació: les consultes SELECT s'executen com sempre; les modificacions es proven i es desfan
      if (special(m.sql) || D.prepare(m.sql).op === 'SELECT') {
        const r = run(m.sql, MAX_ROWS);
        post({ type: 'result', reqId: m.reqId, result: trim(r), ms: performance.now() - t0 });
      } else {
        const pv = D.preview(m.sql);
        post({ type: 'result', reqId: m.reqId, dml: pv, ms: performance.now() - t0 });
      }
    } else if (m.type === 'check' && EX.get(m.id).tipus === 'dml') {
      const ex = EX.get(m.id);
      const r = D.check(m.sql, ex);
      post({ type: 'result', reqId: m.reqId, dml: { preview: r.preview, warn: r.warn }, checkDml: r, check: { ok: r.ok, msg: (r.tests.find(t => t.ok === false) || {}).msg || '' }, ms: performance.now() - t0 });
    } else if (m.type === 'check') {
      const ex = EX.get(m.id);
      if (!refCache.has(m.id)) refCache.set(m.id, run(ex.sql, MAX_ROWS));
      const expected = refCache.get(m.id);
      const got = run(m.sql, MAX_ROWS);
      const cmp = C.compare(expected, got, ex.ord);
      post({ type: 'result', reqId: m.reqId, result: trim(got), check: cmp, expected: { cols: expected.columns.length, rows: expected.values.length }, ms: performance.now() - t0 });
    }
  } catch (e) {
    let msg = String(e && e.message || e);
    if (D) msg = D.traduir(msg);
    post({ type: 'error', reqId: m.reqId, error: traduirError(msg), fase: m.type });
  }
};
