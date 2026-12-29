/* Simulador d'exportació de MySQL (nucli, sense interfície).
 * Tot passa a la memòria del navegador de cada alumne: un "servidor" (srv-bd) amb les bases de dades de mostra
 * en sql.js i el seu sistema de fitxers, i un "portàtil" (el client) amb el seu. Cap acció no surt del navegador,
 * de manera que tots els alumnes poden treballar alhora sense tocar cap base de dades compartida.
 * Imita els formats reals de mysqldump 8.0, del client mysql i de SELECT ... INTO OUTFILE (comprovats amb MySQL 8.0).
 * Funciona al navegador i a node (per a les proves). Depèn de self.EXPORT_MOSTRA, self.MySQLCompat i initSqlJs. */
(function (root) {
  'use strict';
  const VER = '8.0.40';
  const SRV = 'srv-bd', CLI = 'portatil', HOME = '/home/alumne', SECURE = '/var/lib/mysql-files/';
  let SQL = null, prep = null;

  /* ---------- preparació de sql.js ---------- */
  function prepara(opts) {
    if (prep) return prep;
    prep = (async () => {
      if (opts && opts.SQL) { SQL = opts.SQL; return; }
      const b64 = root.SQL_WASM_B64;
      if (b64) {
        const bin = typeof atob === 'function' ? Uint8Array.from(atob(b64), c => c.charCodeAt(0)) : Buffer.from(b64, 'base64');
        SQL = await root.initSqlJs({ wasmBinary: bin });
      } else SQL = await root.initSqlJs();
    })();
    return prep;
  }
  const llest = () => !!SQL;

  /* ---------- utilitats ---------- */
  const avuiISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const hora = () => { const d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, '0')).join(':'); };
  const clone = o => JSON.parse(JSON.stringify(o));
  const bytesUtf8 = s => typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : Buffer.byteLength(s, 'utf8');
  const midaFitxer = f => f.gz ? Math.max(120, Math.round(bytesUtf8(f.text) * 0.16)) : (f.enc === 'latin1' ? f.text.length : bytesUtf8(f.text)) + (f.enc === 'utf8bom' ? 3 : 0);

  /* ---------- estat d'un laboratori ---------- */
  function nouEstat(esc) {
    esc = esc || {};
    const M = root.EXPORT_MOSTRA;
    const st = {
      avui: esc.avui || avuiISO(),
      client: { cwd: HOME, fs: {} },
      server: { fs: {}, secure: 'secure' in esc ? esc.secure : SECURE },
      users: { root: { pass: 'root', file: true, process: true }, copies: { pass: 'copies', file: false, process: true }, app: { pass: 'app', file: false, process: false } },
      dbs: {}, log: [], hist: [], mysql: null, espera: null, wb: Object.assign({ usuari: 'root', limit: 1000 }, esc.wb || {})
    };
    st.client.fs[HOME + '/.my.cnf'] = { text: '[client]\nhost=' + SRV + '\nport=3306\n', enc: 'utf8', owner: 'alumne', t: '09:00' };
    for (const [nom, db] of Object.entries(M.dbs)) st.dbs[nom] = nouDb(nom, clone(db));
    (esc.client || []).forEach(f => { st.client.fs[abs(f.path, HOME)] = { text: f.text, enc: f.enc || 'utf8', gz: !!f.gz, owner: 'alumne', t: '09:00' }; });
    (esc.server || []).forEach(f => { st.server.fs[f.path] = { text: f.text, enc: f.enc || 'utf8', owner: 'mysql', t: '09:00' }; });
    return st;
  }
  function nouDb(nom, def) {
    const db = { nom, def, sql: SQL ? new SQL.Database() : null, taules: {}, events: def.events || '', routines: def.routines || '', createDb: def.createDb || ('CREATE DATABASE /*!32312 IF NOT EXISTS*/ `' + nom + '` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION=\'N\' */;') };
    if (db.sql && root.MySQLCompat) root.MySQLCompat.install(db.sql);
    for (const [t, td] of Object.entries(def.taules || {})) creaTaula(db, t, td);
    return db;
  }
  /* ---------- esquema de les taules (tipus de MySQL) ---------- */
  // analitza un CREATE TABLE de MySQL: { nom, cols:[{c,k,s,p,len,fix,nn,def,ai,enumv,t,min,max}], pk:[], uniq:[{nom,cols}], keys:[], fks:[{nom,cols,ref,rcols,od}], ifne }
  function separaDefs(txt) { return trossos(txt); }
  const unq = x => String(x).trim().replace(/^`|`$/g, '');
  const llistaCols = x => x.replace(/^\(|\)$/g, '').split(',').map(c => unq(c.trim().replace(/\(\d+\)$/, '').replace(/\s+(ASC|DESC)$/i, '')));
  function tipusCol(ty) {
    const t = ty.trim(), m = t.match(/^(\w+)\s*(?:\(([^)]*)\))?\s*(UNSIGNED)?/i); if (!m) return null;
    const b = m[1].toLowerCase(), a = m[2], uns = !!m[3];
    const R = { tinyint: [-128, 127], smallint: [-32768, 32767], mediumint: [-8388608, 8388607], int: [-2147483648, 2147483647], integer: [-2147483648, 2147483647], bigint: [-9223372036854775808, 9223372036854775807] };
    if (b === 'bool' || b === 'boolean') return { k: 'int', t: 'tinyint(1)', min: -128, max: 127 };
    if (R[b]) { let [mn, mx] = R[b]; if (uns) { mx = mx * 2 + 1; mn = 0; } const nb = b === 'integer' ? 'int' : b; return { k: 'int', t: nb + (b === 'tinyint' && a === '1' ? '(1)' : '') + (uns ? ' unsigned' : ''), min: mn, max: mx }; }
    if (b === 'decimal' || b === 'numeric' || b === 'dec') { const [p, sc] = (a || '10,0').split(',').map(x => +x.trim()); return { k: 'dec', p: p || 10, s: sc || 0, t: 'decimal(' + (p || 10) + ',' + (sc || 0) + ')' }; }
    if (b === 'float' || b === 'double' || b === 'real') return { k: 'real', t: b === 'real' ? 'double' : b };
    if (b === 'date') return { k: 'date', t: 'date' };
    if (b === 'datetime' || b === 'timestamp') return { k: 'datetime', t: b };
    if (b === 'time') return { k: 'str', t: 'time', len: 10 };
    if (b === 'year') return { k: 'int', t: 'year', min: 1901, max: 2155 };
    if (b === 'char') return { k: 'str', fix: true, len: a ? +a : 1, t: 'char(' + (a || 1) + ')' };
    if (b === 'varchar') return { k: 'str', len: +a, t: 'varchar(' + a + ')' };
    if (/^(tiny|medium|long)?text$/.test(b)) return { k: 'str', len: b === 'tinytext' ? 255 : b === 'text' ? 65535 : 16777215, t: b };
    if (b === 'enum' || b === 'set') { const vals = []; (a || '').replace(/'((?:[^'\\]|\\.|'')*)'/g, (x, v) => { vals.push(v.replace(/''/g, "'")); return x; }); return { k: 'enum', enumv: vals, t: b + '(' + vals.map(v => "'" + v.replace(/'/g, "''") + "'").join(',') + ')' }; }
    if (b === 'json') return { k: 'json', t: 'json' };
    if (/blob|binary/.test(b)) return { k: 'str', t: b + (a ? '(' + a + ')' : ''), len: a ? +a : 65535 };
    return null;
  }
  function parseCreate(sql) {
    const h = amagaLiterals(sql);
    const m = h.match(/^\s*CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(IF\s+NOT\s+EXISTS\s+)?`?(?:(\w+)`?\.`?)?(\w+)`?\s*/i);
    if (!m) return { err: 'sintaxi' };
    const nom = m[3], db = m[2] || null, ini = h.indexOf('(', m[0].length - 1);
    if (/^\s*LIKE\b/i.test(h.slice(m[0].length))) return { nom, db, like: unq(h.slice(m[0].length).replace(/^\s*LIKE\s+/i, '').replace(/[;\s]+$/, '')), ifne: !!m[1] };
    if (ini < 0) return { err: 'sintaxi' };
    let d = 0, fi = -1; for (let i = ini; i < h.length; i++) { if (h[i] === '(') d++; else if (h[i] === ')') { d--; if (!d) { fi = i; break; } } }
    if (fi < 0) return { err: 'sintaxi' };
    const T = { nom, db, ifne: !!m[1], cols: [], pk: [], uniq: [], keys: [], fks: [], checks: [] };
    let nfk = 0, nck = 0;
    const ckExpr = txt => { const k = txt.indexOf('('); let d = 0; for (let j = k; j < txt.length; j++) { if (txt[j] === '(') d++; else if (txt[j] === ')') { d--; if (!d) return txt.slice(k + 1, j).trim(); } } return txt.slice(k + 1).trim(); };
    for (const def of separaDefs(sql.slice(ini + 1, fi))) {
      const dh = amagaLiterals(def); let mm;
      if ((mm = dh.match(/^PRIMARY\s+KEY\s*(\([^)]*\))/i))) { T.pk = llistaCols(def.slice(dh.indexOf('('), dh.indexOf(')') + 1)); continue; }
      if ((mm = dh.match(/^UNIQUE\s+(?:KEY|INDEX)?\s*`?(\w+)?`?\s*\(/i))) { const cols = llistaCols(def.slice(dh.indexOf('('), dh.lastIndexOf(')') + 1)); T.uniq.push({ nom: mm[1] || cols[0], cols }); continue; }
      if ((mm = dh.match(/^(?:KEY|INDEX)\s+`?(\w+)?`?\s*\(/i))) { T.keys.push({ nom: mm[1], cols: llistaCols(def.slice(dh.indexOf('('), dh.lastIndexOf(')') + 1)) }); continue; }
      if ((mm = dh.match(/^(?:CONSTRAINT\s+`?(\w+)`?\s+)?FOREIGN\s+KEY\s*(?:`?\w+`?\s*)?\(([^)]*)\)\s*REFERENCES\s+`?(\w+)`?\s*\(([^)]*)\)(.*)$/i))) { nfk++; const od = (mm[5].match(/ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION)/i) || [])[1]; T.fks.push({ nom: mm[1] || (nom + '_ibfk_' + nfk), cols: llistaCols(mm[2]), ref: mm[3], rcols: llistaCols(mm[4]), od: od ? od.toUpperCase().replace(/\s+/, ' ') : null, explicit: !!mm[1] }); continue; }
      if ((mm = dh.match(/^(?:CONSTRAINT\s+`?(\w+)`?\s+)?CHECK\s*\(/i))) { T.checks.push({ nom: mm[1] || (nom + '_chk_' + (++nck)), expr: ckExpr(def.slice(dh.indexOf('(', mm[0].length - 1))) }); continue; }
      mm = dh.match(/^`?(\w+)`?\s+(.*)$/s); if (!mm) return { err: 'sintaxi', def };
      const cn = mm[1]; const resta = def.slice(def.length - mm[2].length);
      const rh = amagaLiterals(resta);
      const tm = rh.match(/^(\w+\s*(?:\([^)]*\))?(?:\s+UNSIGNED)?)/i);
      const tc = tipusCol(resta.slice(0, tm ? tm[0].length : 0)); if (!tc) return { err: 'tipus', col: cn, def };
      const col = Object.assign({ c: cn }, tc);
      const mods = rh.slice(tm[0].length);
      col.nn = /\bNOT\s+NULL\b/i.test(mods) || /\bPRIMARY\s+KEY\b/i.test(mods);
      col.ai = /\bAUTO_INCREMENT\b/i.test(mods);
      const dm = mods.match(/\bDEFAULT\s+('(?:[^'\\]|\\.|'')*'|-?[\d.]+|NULL|TRUE|FALSE|CURRENT_TIMESTAMP(?:\(\))?|\(.*?\))/i);
      if (dm) { const raw = resta.slice(tm[0].length).substr(dm.index + dm[0].length - dm[1].length, dm[1].length); col.def = /^NULL$/i.test(raw) ? null : /^'/.test(raw) ? llegeixLit(raw, 0)[0] : /^TRUE$/i.test(raw) ? '1' : /^FALSE$/i.test(raw) ? '0' : /^CURRENT_TIMESTAMP/i.test(raw) ? 'CURRENT_TIMESTAMP' : raw.replace(/^\(|\)$/g, ''); col.teDef = true; }
      if (/\bGENERATED\s+ALWAYS\b|\bAS\s*\(/i.test(mods)) col.gen = true;
      if (/\bPRIMARY\s+KEY\b/i.test(mods)) T.pk = [cn];
      else if (/\bUNIQUE\b/i.test(mods)) T.uniq.push({ nom: cn, cols: [cn] });
      const ci = mods.search(/\bCHECK\s*\(/i); if (ci >= 0) { const tx = resta.slice(tm[0].length).slice(ci); T.checks.push({ nom: nom + '_chk_' + (++nck), expr: ckExpr(tx) }); }
      const rf = mods.match(/\bREFERENCES\s+`?(\w+)`?\s*\(([^)]*)\)/i); if (rf) { nfk++; T.fks.push({ nom: nom + '_ibfk_' + nfk, cols: [cn], ref: rf[1], rcols: llistaCols(rf[2]) }); }
      T.cols.push(col);
    }
    T.pk.forEach(c => { const x = T.cols.find(y => y.c.toLowerCase() === c.toLowerCase()); if (x) x.nn = true; });
    if (!T.cols.length) return { err: 'sintaxi' };
    return T;
  }
  const qv = v => "'" + String(v).replace(/'/g, "''") + "'";
  function genCreate(T, autoinc) { // el text que retornaria SHOW CREATE TABLE a MySQL 8
    const L = T.meta.cols.map(c => '  `' + c.c + '` ' + c.t + (c.nn ? ' NOT NULL' : '') + (c.teDef ? (c.def === null ? ' DEFAULT NULL' : c.def === 'CURRENT_TIMESTAMP' ? ' DEFAULT CURRENT_TIMESTAMP' : ' DEFAULT ' + qv(c.def)) : (!c.nn && !c.ai && !c.gen ? ' DEFAULT NULL' : '')) + (c.ai ? ' AUTO_INCREMENT' : ''));
    if (T.meta.pk.length) L.push('  PRIMARY KEY (' + T.meta.pk.map(c => '`' + c + '`').join(',') + ')');
    T.meta.uniq.forEach(u => L.push('  UNIQUE KEY `' + u.nom + '` (' + u.cols.map(c => '`' + c + '`').join(',') + ')'));
    const indexades = [T.meta.pk].concat(T.meta.uniq.map(u => u.cols), T.meta.keys.map(k => k.cols)).filter(x => x.length).map(x => x[0].toLowerCase());
    T.meta.keys.forEach(k => L.push('  KEY `' + k.nom + '` (' + k.cols.map(c => '`' + c + '`').join(',') + ')'));
    T.meta.fks.forEach(f => { if (!indexades.includes(f.cols[0].toLowerCase())) { L.push('  KEY `' + f.nom + '` (' + f.cols.map(c => '`' + c + '`').join(',') + ')'); indexades.push(f.cols[0].toLowerCase()); } });
    T.meta.fks.forEach(f => L.push('  CONSTRAINT `' + f.nom + '` FOREIGN KEY (' + f.cols.map(c => '`' + c + '`').join(', ') + ') REFERENCES `' + f.ref + '` (' + f.rcols.map(c => '`' + c + '`').join(', ') + ')' + (f.od ? ' ON DELETE ' + f.od : '')));
    (T.meta.checks || []).slice().sort((a, b) => a.nom.toLowerCase() < b.nom.toLowerCase() ? -1 : 1).forEach(c => { const noms = T.meta.cols.map(x => x.c.toLowerCase()); const h = amagaLiterals(c.expr); let e = '', k = 0; h.replace(/`?\b([A-Za-z_]\w*)\b`?/g, (x, n, off) => { if (noms.includes(n.toLowerCase()) && !/\(\s*$/.test('') && h[off + x.length] !== '(') { e += c.expr.slice(k, off) + '`' + T.meta.cols[noms.indexOf(n.toLowerCase())].c + '`'; k = off + x.length; } return x; }); e += c.expr.slice(k); L.push('  CONSTRAINT `' + c.nom + '` CHECK ((' + e + '))'); });
    return 'CREATE TABLE `' + T.nom + '` (\n' + L.join(',\n') + '\n) ENGINE=InnoDB ' + (autoinc > 1 ? 'AUTO_INCREMENT=' + autoinc + ' ' : '') + 'DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci';
  }
  function createText(T) { // el CREATE TABLE actual de la taula (amb el comptador AUTO_INCREMENT al dia)
    const ai = T.meta.cols.some(c => c.ai) ? T.autoinc : 0;
    if (T.create) return T.create.replace(/ AUTO_INCREMENT=\d+/, ai > 1 ? ' AUTO_INCREMENT=' + ai : '').replace(/;$/, '') + ';';
    return genCreate(T, ai) + ';';
  }
  const sqliteTipus = k => k === 'int' ? 'INTEGER' : (k === 'dec' || k === 'real') ? 'REAL' : 'TEXT';
  function creaTaula(db, t, td) {
    let meta = td.meta;
    if (!meta && td.create) { meta = parseCreate(td.create); if (meta.err) meta = null; }
    if (!meta) meta = { nom: t, cols: td.cols.map(c => Object.assign({}, c)), pk: [td.cols[0].c], uniq: [], keys: [], fks: [] };
    meta.nom = t;
    db.taules[t] = { nom: t, create: td.create && td.verbatim !== false ? td.create.replace(/;$/, '') : null, trigger: td.trigger || '', meta, cols: meta.cols, autoinc: 1 };
    db.sql.run('DROP TABLE IF EXISTS "' + t + '"');
    db.sql.run('CREATE TABLE "' + t + '" (' + meta.cols.map(c => '"' + c.c + '" ' + sqliteTipus(c.k) + (c.k !== 'int' && c.k !== 'dec' && c.k !== 'real' ? ' COLLATE NOCASE' : '')).join(', ') + ')');
    (td.rows || []).forEach(r => insereix(db, t, r));
    const m = (td.create || '').match(/AUTO_INCREMENT=(\d+)/); if (m) db.taules[t].autoinc = Math.max(db.taules[t].autoinc, +m[1]);
  }
  function insereix(db, t, r) { // insereix una fila ja convertida (cadenes o null), sense comprovacions
    const T = db.taules[t];
    const v = r.map((x, i) => x === null || x === undefined ? null : (T.cols[i].k === 'int' || T.cols[i].k === 'dec' || T.cols[i].k === 'real') ? Number(x) : x);
    db.sql.run('INSERT INTO "' + t + '" VALUES (' + v.map(() => '?').join(',') + ')', v);
    T.cols.forEach((c, i) => { if (c.ai && v[i] !== null && +v[i] >= T.autoinc) T.autoinc = +v[i] + 1; });
  }
  const ordrePk = T => T.meta.pk.length ? T.meta.pk.map(c => '"' + c + '"').join(', ') : 'rowid';
  function filesTaula(db, t, where) { // files com a cadenes (format de MySQL), per ordre de clau primària; amb where opcional (SQL ja traduït)
    const T = db.taules[t];
    const r = db.sql.exec('SELECT rowid, * FROM "' + t + '"' + (where ? ' WHERE ' + where : '') + ' ORDER BY ' + ordrePk(T));
    if (!r.length) return [];
    return r[0].values.map(row => row.slice(1).map((v, i) => formataCol(v, T.cols[i])));
  }
  function formataCol(v, c) {
    if (v === null || v === undefined) return null;
    if (c.k === 'dec') return Number(v).toFixed(c.s || 0);
    if (c.k === 'int') return String(Math.round(Number(v)));
    if (c.k === 'real') return String(+Number(v).toPrecision(15));
    return String(v);
  }
  const nFiles = (db, t) => { const r = db.sql.exec('SELECT COUNT(*) FROM "' + t + '"'); return r[0].values[0][0]; };
  const resolDb = (st, nom) => { if (!nom) return null; const k = Object.keys(st.dbs).find(d => d.toLowerCase() === String(nom).toLowerCase()); return k ? st.dbs[k] : null; };
  const resolTaula = (db, nom) => Object.keys(db.taules).find(t => t.toLowerCase() === String(nom).toLowerCase());

  /* ---------- camins ---------- */
  function abs(p, cwd) {
    if (!p) return cwd;
    if (p === '~') p = HOME; else if (p.startsWith('~/')) p = HOME + p.slice(1);
    if (!p.startsWith('/')) p = (cwd.endsWith('/') ? cwd : cwd + '/') + p;
    const out = [];
    p.split('/').forEach(x => { if (!x || x === '.') return; if (x === '..') out.pop(); else out.push(x); });
    return '/' + out.join('/');
  }
  const dirDe = p => p.slice(0, p.lastIndexOf('/')) || '/';
  const nomDe = p => p.slice(p.lastIndexOf('/') + 1);
  const DIRS_CLIENT = [HOME, HOME + '/Documents', HOME + '/copies', '/tmp'];
  const DIRS_SERVER = ['/var/lib/mysql-files', '/tmp', '/var/lib/mysql'];
  function dirsClient(st) { const s = new Set(DIRS_CLIENT); Object.keys(st.client.fs).forEach(p => { let d = dirDe(p); while (d.length > 1) { s.add(d); d = dirDe(d); } }); (st.client.dirs || []).forEach(d => s.add(d)); return s; }
  const esDirClient = (st, p) => dirsClient(st).has(p) || p === '/';

  /* ---------- literals SQL i valors ---------- */
  function escMysql(s) { // com mysql_real_escape_string
    return String(s).replace(/[\0\n\r\\'"\x1a]/g, c => ({ '\0': '\\0', '\n': '\\n', '\r': '\\r', '\\': '\\\\', '\'': '\\\'', '"': '\\"', '\x1a': '\\Z' }[c]));
  }
  const litDump = (v, k) => v === null ? 'NULL' : (k === 'int' || k === 'dec' || k === 'real') ? String(v) : k === 'json' ? '\'' + escMysql(v) + '\'' : '\'' + escMysql(v) + '\'';

  /* ---------- mysqldump ---------- */
  const SETS_INICI = (cs) => '/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;\n/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;\n/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;\n/*!50503 SET NAMES ' + cs + ' */;\n/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;\n/*!40103 SET TIME_ZONE=\'+00:00\' */;\n/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;\n/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;\n/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE=\'NO_AUTO_VALUE_ON_ZERO\' */;\n/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;\n';
  const SETS_FI = '/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;\n\n/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;\n/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;\n/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;\n/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;\n/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;\n/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;\n/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;\n';

  // o: { dbs:[noms], taules:{db:[taules]|null}, databases(bool: CREATE DATABASE + USE), noData, noCreate, where, extended, complete, dropTable, dropDb, routines, events, triggers, single, cs, comments, compact }
  // retorna { text, err } ; err ja té el format de mysqldump
  function genDump(st, o) {
    const cs = o.cs === 'utf8' ? 'utf8mb3' : (o.cs || 'utf8mb4');
    const com = o.comments !== false && !o.compact;
    let out = '';
    const dbLabel = o.all ? '' : o.dbs[0];
    if (com) out += '-- MySQL dump 10.13  Distrib ' + VER + ', for Linux (x86_64)\n--\n-- Host: ' + SRV + '    Database: ' + dbLabel + '\n-- ------------------------------------------------------\n-- Server version\t' + VER + '\n\n';
    if (!o.compact) out += SETS_INICI(cs);
    for (const dn of o.dbs) {
      const db = resolDb(st, dn);
      if (o.databases) {
        if (com) out += '\n--\n-- Current Database: `' + db.nom + '`\n--\n';
        out += '\n' + (o.dropDb ? '/*!40000 DROP DATABASE IF EXISTS `' + db.nom + '`*/;\n\n' : '') + db.createDb + '\n\nUSE `' + db.nom + '`;\n';
      }
      const llista = (o.taules && o.taules[dn]) || Object.keys(db.taules).sort((a, b) => a < b ? -1 : 1);
      for (const tn of llista) {
        const t = resolTaula(db, tn), T = db.taules[t];
        if (!o.noCreate) {
          if (com) out += '\n--\n-- Table structure for table `' + t + '`\n--\n\n'; else out += o.compact ? '' : '\n';
          if (o.dropTable !== false && !o.compact) out += 'DROP TABLE IF EXISTS `' + t + '`;\n';
          let create = createText(T).replace(/;$/, '');
          out += '/*!40101 SET @saved_cs_client     = @@character_set_client */;\n/*!50503 SET character_set_client = ' + cs + ' */;\n' + create + ';\n/*!40101 SET character_set_client = @saved_cs_client */;\n';
        }
        if (!o.noData) {
          let rows;
          try { rows = filesTaula(db, t, o.where ? root.MySQLCompat.rewrite(o.where) : null); }
          catch (e) { const m = String(e.message || e).match(/no such column: (?:\w+\.)?(\w+)/); return { text: out, err: 'mysqldump: Couldn\'t execute \'SELECT /*!40001 SQL_NO_CACHE */ * FROM `' + t + '` WHERE ' + o.where + '\': ' + (m ? 'Unknown column \'' + m[1] + '\' in \'where clause\' (1054)' : 'You have an error in your SQL syntax (1064)') }; }
          if (com) out += '\n--\n-- Dumping data for table `' + t + '`\n--\n' + (o.where ? '-- WHERE:  ' + o.where + '\n' : '') + '\n';
          if (!o.single && !o.compact) out += 'LOCK TABLES `' + t + '` WRITE;\n';
          if (!o.compact) out += '/*!40000 ALTER TABLE `' + t + '` DISABLE KEYS */;\n';
          if (rows.length) {
            const head = 'INSERT INTO `' + t + '` ' + (o.complete ? '(' + T.cols.map(c => '`' + c.c + '`').join(', ') + ') ' : '') + 'VALUES ';
            const tup = r => '(' + r.map((v, i) => litDump(v, T.cols[i].k)).join(',') + ')';
            if (o.extended === false) out += rows.map(r => head + tup(r) + ';\n').join('');
            else out += head + rows.map(tup).join(',') + ';\n';
          }
          if (!o.compact) out += '/*!40000 ALTER TABLE `' + t + '` ENABLE KEYS */;\n';
          if (!o.single && !o.compact) out += 'UNLOCK TABLES;\n';
        }
        if (o.triggers !== false && T.trigger) out += T.trigger + '\n';
      }
      if (o.events && o.databases !== undefined) {
        if (com) out += '\n--\n-- Dumping events for database \'' + db.nom + '\'\n--\n';
        if (db.events) out += db.events + '\n';
      }
      if (o.routines) {
        if (com) out += '\n--\n-- Dumping routines for database \'' + db.nom + '\'\n--\n';
        if (db.routines) out += db.routines + '\n';
      }
    }
    if (!o.compact) out += SETS_FI;
    if (com) out += '\n-- Dump completed on ' + st.avui + ' ' + hora() + '\n';
    return { text: out };
  }

  /* ---------- tipus de les columnes d'un SELECT ---------- */
  function trossos(sql) { // separa a nivell 0 per comes
    const out = []; let d = 0, q = null, b = '';
    for (let i = 0; i < sql.length; i++) {
      const c = sql[i];
      if (q) { b += c; if (c === '\\') { b += sql[++i] || ''; continue; } if (c === q) q = null; continue; }
      if (c === '\'' || c === '"' || c === '`') { q = c; b += c; continue; }
      if (c === '(') d++; else if (c === ')') d--;
      if (c === ',' && d === 0) { out.push(b.trim()); b = ''; continue; }
      b += c;
    }
    if (b.trim()) out.push(b.trim());
    return out;
  }
  function amagaLiterals(sql) { return sql.replace(/'(?:[^'\\]|\\.|'')*'|"(?:[^"\\]|\\.)*"/g, m => m.replace(/[^'"]/g, '_')); }
  function posNivell0(sql, re) { // primera coincidència de re a nivell de parèntesis 0, fora de literals
    const h = amagaLiterals(sql); let d = 0;
    for (let i = 0; i < h.length; i++) {
      const c = h[i]; if (c === '(') d++; else if (c === ')') d--;
      else if (d === 0) { const m = h.slice(i).match(re); if (m && m.index === 0 && (i === 0 || /[\s)]/.test(h[i - 1]))) return i; }
    }
    return -1;
  }
  function taulesFrom(sql, db) {
    const h = amagaLiterals(sql), map = {};
    const re = /\b(?:FROM|JOIN)\s+`?(\w+)`?(?:\.`?(\w+)`?)?(?:\s+(?:AS\s+)?(?!ON\b|WHERE\b|JOIN\b|INNER\b|LEFT\b|RIGHT\b|GROUP\b|ORDER\b|LIMIT\b|USING\b|INTO\b|UNION\b|HAVING\b)(\w+))?/gi;
    let m;
    while ((m = re.exec(h))) {
      const nom = m[2] || m[1];
      const t = db && resolTaula(db, nom); if (!t) continue;
      map[t.toLowerCase()] = t; if (m[3]) map[m[3].toLowerCase()] = t;
    }
    // FROM a, b
    return map;
  }
  function kindExpr(e, db, alies) {
    e = e.trim();
    const col = n => { for (const t of new Set(Object.values(alies))) { const c = db.taules[t].cols.find(x => x.c.toLowerCase() === n.toLowerCase()); if (c) return { k: c.k, s: c.s }; } return null; };
    let m;
    if ((m = e.match(/^-?\d+\.(\d+)$/))) return { k: 'dec', s: m[1].length }; // literal decimal (no és taula.columna)
    if ((m = e.match(/^`?(\w+)`?\.`?(\w+)`?$/))) { const t = alies[m[1].toLowerCase()]; const c = t && db.taules[t].cols.find(x => x.c.toLowerCase() === m[2].toLowerCase()); return c ? { k: c.k, s: c.s } : null; }
    if ((m = e.match(/^`?(\w+)`?$/)) && !/^\d+$/.test(e)) return col(m[1]);
    if (/^'(?:[^'\\]|\\.|'')*'$|^"(?:[^"\\]|\\.)*"$/.test(e)) return { k: 'str' };
    if (/^-?\d+$/.test(e)) return { k: 'int' };
    if ((m = e.match(/^-?\d+\.(\d+)$/))) return { k: 'dec', s: m[1].length };
    if (/^NULL$/i.test(e)) return { k: 'null' };
    if ((m = e.match(/^(\w+)\s*\(([\s\S]*)\)$/))) {
      const f = m[1].toUpperCase(), args = trossos(m[2]);
      const ka = i => args[i] !== undefined ? kindExpr(args[i].replace(/^DISTINCT\s+/i, ''), db, alies) : null;
      switch (f) {
        case 'COUNT': case 'YEAR': case 'MONTH': case 'DAY': case 'DAYOFMONTH': case 'DAYOFWEEK': case 'DATEDIFF': case 'CHAR_LENGTH': case 'LENGTH': case 'QUARTER': case 'WEEK': case 'HOUR': return { k: 'int' };
        case 'SUM': { const a = ka(0); return a && a.k === 'dec' ? a : { k: 'int' }; }
        case 'AVG': { const a = ka(0); return { k: 'dec', s: (a && a.k === 'dec' ? a.s : 0) + 4 }; }
        case 'ROUND': case 'TRUNCATE': { const n = args[1] ? parseInt(args[1], 10) : 0; return n > 0 ? { k: 'dec', s: n } : { k: 'int' }; }
        case 'MIN': case 'MAX': case 'ANY_VALUE': return ka(0);
        case 'ABS': return ka(0);
        case 'DATE': case 'CURDATE': case 'LAST_DAY': case 'DATE_ADD': case 'DATE_SUB': return { k: 'date' };
        case 'IFNULL': case 'COALESCE': { const ks = args.map((x, i) => ka(i)).filter(Boolean).filter(x => x.k !== 'null'); return ks.some(x => x.k === 'str' || x.k === 'date') ? { k: 'str' } : (ks[0] || null); }
        case 'IF': { const a = ka(1), b = ka(2); return a && b && a.k === b.k ? a : { k: 'str' }; }
        case 'JSON_OBJECT': { const claus = {}; for (let i = 0; i + 1 < args.length; i += 2) { const kk = args[i].match(/^'([^']*)'$|^"([^"]*)"$/); if (kk) claus[kk[1] !== undefined ? kk[1] : kk[2]] = ka(i + 1); } return { k: 'json', claus }; }
        case 'JSON_ARRAYAGG': { const a = ka(0); return { k: 'json', claus: a && a.claus, arr: true }; }
        case 'JSON_ARRAY': return { k: 'json' };
        default: { const kf = root.ExportSim._ && root.ExportSim._.kindFn; return (kf && kf(f, db)) || { k: 'str' }; } // funció emmagatzemada: el tipus de RETURNS
      }
    }
    if (/^CAST\s*\(/i.test(e)) return /AS\s+(SIGNED|UNSIGNED|INTEGER)\b/i.test(e) ? { k: 'int' } : /AS\s+DECIMAL\s*\(\s*\d+\s*,\s*(\d+)/i.test(e) ? { k: 'dec', s: +e.match(/AS\s+DECIMAL\s*\(\s*\d+\s*,\s*(\d+)/i)[1] } : { k: 'str' };
    if (/^CASE\b/i.test(e)) return { k: 'str' };
    if (/[-+*/]/.test(amagaLiterals(e))) { // aritmètica: escala màxima de les columnes decimals que hi surten
      let s = -1, suma = 0; amagaLiterals(e).replace(/`?(\w+)`?(?:\.`?(\w+)`?)?/g, (x, a, b) => { const k = b ? kindExpr(a + '.' + b, db, alies) : kindExpr(a, db, alies); if (k && k.k === 'dec') { s = Math.max(s, k.s); suma += k.s; } return x; });
      if (/\//.test(e)) return { k: 'dec', s: Math.max(s, 0) + 4 };
      if (s >= 0 && /\*/.test(e)) { // escala de MySQL: la suma als productes i el màxim a les sumes (preu * 2 → 2; preu * 1.10 → 4; preu + preu * 2 → 2)
        const he = amagaLiterals(e); const termes = []; let d = 0, a0 = 0;
        for (let j = 0; j < he.length; j++) { const ch = he[j]; if (ch === '(') d++; else if (ch === ')') d--; else if (!d && (ch === '+' || (ch === '-' && j > 0 && /[\w)\s]/.test(he[j - 1])))) { termes.push(e.slice(a0, j)); a0 = j + 1; } }
        termes.push(e.slice(a0));
        let mx = 0; for (const t of termes) { let sm = 0; amagaLiterals(t).replace(/`?(\w+)`?(?:\.`?(\w+)`?)?/g, (x, a, b) => { const k = b ? kindExpr(a + '.' + b, db, alies) : kindExpr(a, db, alies); if (k && k.k === 'dec') sm += k.s; return x; }); mx = Math.max(mx, sm); }
        return { k: 'dec', s: mx };
      }
      return s >= 0 ? { k: 'dec', s: /\*/.test(e) ? s * 2 : s } : { k: 'int' };
    }
    return null;
  }
  function itemsSelect(sel) { // retorna llista d'expressions (sense àlies) de la primera branca d'un SELECT
    const h = amagaLiterals(sel);
    const ini = h.search(/\bSELECT\b/i); if (ini < 0) return [];
    let rest = sel.slice(ini + 6).replace(/^\s+(DISTINCT|ALL)\b/i, '');
    const f = posNivell0(rest, /FROM\b/i), u = posNivell0(rest, /UNION\b/i);
    const fi = [f, u].filter(x => x >= 0); if (fi.length) rest = rest.slice(0, Math.min(...fi));
    return trossos(rest).map(it => {
      const m = amagaLiterals(it).match(/\s+(?:AS\s+)?(`[^`]+`|\w+|'[^']*'|"[^"]*")$/i);
      return m && !/^(END)$/i.test(m[1]) && !/^\w+\s*$/.test(amagaLiterals(it).slice(0, m.index).trim() === '' ? 'x' : 'x x') ? it.slice(0, m.index).trim() : it;
    });
  }
  function tipusResultat(sql, db, ncol) {
    const branques = [];
    let s = sql, guard = 0;
    while (guard++ < 10) {
      const u = posNivell0(s, /UNION\b/i);
      branques.push(u < 0 ? s : s.slice(0, u));
      if (u < 0) break;
      s = s.slice(u).replace(/^UNION\s+(ALL\s+|DISTINCT\s+)?/i, '').trim();
      if (s.startsWith('(')) s = s.slice(1, s.lastIndexOf(')'));
    }
    const per = branques.map(b => { const b0 = b.trim(); const b2 = /^\(/.test(b0) && /\)$/.test(b0) ? b0.slice(1, -1) : b0; const al = taulesFrom(b2, db); let its = itemsSelect(b2); const out = []; its.forEach(it => { const m = it.match(/^(?:`?(\w+)`?\.)?\*$/); if (m) { const ts = m[1] ? [al[m[1].toLowerCase()]] : [...new Set(Object.values(al))]; ts.forEach(t => db.taules[t].cols.forEach(c => out.push({ k: c.k, s: c.s }))); } else out.push(kindExpr(it, db, al)); }); return out; });
    const res = [];
    for (let i = 0; i < ncol; i++) {
      const ks = per.map(p => p[i]).filter(Boolean).filter(k => k.k !== 'null');
      let k = ks[0] || null;
      if (ks.length > 1 && ks.some(x => x.k !== ks[0].k)) k = { k: 'str', s: Math.max(...ks.map(x => x.k === 'dec' ? x.s : 0)) };
      if (k && k.k === 'str' && ks.some(x => x.k === 'dec')) k.s = Math.max(...ks.map(x => x.k === 'dec' ? x.s : 0));
      res.push(k);
    }
    return res;
  }
  function jsonMysql(txt, claus) { // reescriu un JSON de SQLite amb l'ordre de claus i el format de MySQL (i l'escala dels decimals)
    let v; try { v = JSON.parse(txt); } catch (e) { return txt; }
    const f = (x, kd) => Array.isArray(x) ? '[' + x.map(y => f(y, kd)).join(', ') + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)).map(k => JSON.stringify(k) + ': ' + f(x[k], claus && claus[k])).join(', ') + '}' : (typeof x === 'number' && kd && kd.k === 'dec') ? x.toFixed(kd.s) : JSON.stringify(x);
    return f(v);
  }
  function formata(v, k) {
    if (v === null || v === undefined) return null;
    if (v instanceof Uint8Array) return '[BLOB]';
    if (k && k.k === 'json') return root.ExportSim && root.ExportSim._ext ? root.ExportSim._ext.jsonNorm(String(v), k.claus) : jsonMysql(String(v), k.claus);
    if (typeof v === 'number') {
      if (k && (k.k === 'dec' || (k.k === 'str' && k.s))) return v.toFixed(k.s || 0);
      if (k && k.k === 'int') return Number.isInteger(v) ? String(v) : String(+v.toPrecision(15));
      return Number.isInteger(v) ? String(v) : String(+v.toPrecision(15));
    }
    return String(v);
  }

  /* ---------- execució d'SQL al servidor simulat ---------- */
  const SOLS_LECTURA = /^\s*(INSERT|UPDATE|DELETE|REPLACE|ALTER|CREATE\s+(TABLE|INDEX|VIEW|TRIGGER|PROCEDURE|FUNCTION|EVENT|USER)|DROP\s+(TABLE|INDEX|VIEW|TRIGGER|PROCEDURE|FUNCTION|EVENT|USER)|TRUNCATE|GRANT|REVOKE|RENAME|LOAD\s+DATA)\b/i;
  function llegeixLit(s, i) { // literal MySQL a partir de la posició i (cometa); retorna [valor, posició final]
    const q = s[i]; let j = i + 1, v = '';
    while (j < s.length) {
      const c = s[j];
      if (c === '\\') { const n = s[j + 1]; v += ({ n: '\n', t: '\t', r: '\r', '0': '\0', b: '\b', Z: '\x1a', '\\': '\\', '\'': '\'', '"': '"' })[n] !== undefined ? ({ n: '\n', t: '\t', r: '\r', '0': '\0', b: '\b', Z: '\x1a', '\\': '\\', '\'': '\'', '"': '"' })[n] : n; j += 2; continue; }
      if (c === q) { if (s[j + 1] === q) { v += q; j += 2; continue; } return [v, j + 1]; }
      v += c; j++;
    }
    return [v, j];
  }
  function extreuOutfile(sql) { // separa la clàusula INTO OUTFILE/DUMPFILE ... de la consulta
    const h = amagaLiterals(sql);
    const m = /\bINTO\s+(OUTFILE|DUMPFILE)\s+(?=['"])/i.exec(h);
    if (!m) return null;
    const o = { tipus: m[1].toUpperCase(), cs: null, ft: '\t', fe: '', fopt: false, fesc: '\\', ls: '', lt: '\n' };
    let i = m.index + m[0].length;
    let r = llegeixLit(sql, i); o.path = r[0]; i = r[1];
    const kw = re => { const mm = re.exec(h.slice(i)); if (mm && mm.index === h.slice(i).search(/\S|$/)) { i += mm.index + mm[0].length; return mm; } return null; };
    const lit = () => { const k = h.slice(i).search(/\S/); if (k < 0 || !/['"]/.test(sql[i + k])) throw new Error('sintaxi'); const rr = llegeixLit(sql, i + k); i = rr[1]; return rr[0]; };
    let mm;
    if ((mm = kw(/CHARACTER\s+SET\s+(\w+)|CHARSET\s+(\w+)/i))) o.cs = (mm[1] || mm[2]).toLowerCase();
    if (kw(/(FIELDS|COLUMNS)\b/i)) {
      for (let g = 0; g < 4; g++) {
        if (kw(/TERMINATED\s+BY\b/i)) o.ft = lit();
        else if ((mm = kw(/(OPTIONALLY\s+)?ENCLOSED\s+BY\b/i))) { o.fe = lit(); o.fopt = !!mm[1]; }
        else if (kw(/ESCAPED\s+BY\b/i)) o.fesc = lit();
      }
    }
    if (kw(/LINES\b/i)) {
      for (let g = 0; g < 2; g++) { if (kw(/STARTING\s+BY\b/i)) o.ls = lit(); else if (kw(/TERMINATED\s+BY\b/i)) o.lt = lit(); }
    }
    o.sense = sql.slice(0, m.index) + ' ' + sql.slice(i);
    return o;
  }
  function textOutfile(res, o) {
    const esc = o.fesc, enc = o.fe;
    const specials = new Set([esc, enc, enc ? '' : o.ft[0], enc ? '' : o.lt[0]].filter(Boolean));
    const linies = res.rows.map(r => o.ls + r.map((v, i) => {
      if (v === null) return esc ? esc + 'N' : 'NULL';
      let s = String(v);
      if (esc) s = s.replace(/[\s\S]/g, c => c === '\0' ? esc + '0' : specials.has(c) ? esc + c : c);
      const k = res.kinds[i];
      const tanca = enc && (!o.fopt || !k || !(k.k === 'int' || k.k === 'dec' || k.k === 'real'));
      return tanca ? enc + s + enc : s;
    }).join(o.ft) + o.lt);
    return linies.join('');
  }
  function preparaSqlite(sql) {
    let s = sql.trim().replace(/;\s*$/, '');
    s = s.replace(/\bJSON_ARRAYAGG\s*\(/gi, 'json_group_array(');
    // (SELECT ... ORDER BY ...) dins d'un UNION: SQLite no admet parèntesis
    let guard = 0;
    while (guard++ < 5) {
      const h = amagaLiterals(s); const m = /\bUNION\s+(ALL\s+)?\(/i.exec(h); if (!m) break;
      const ini = m.index + m[0].length - 1; let d = 0, fi = -1;
      for (let i = ini; i < h.length; i++) { if (h[i] === '(') d++; else if (h[i] === ')') { d--; if (!d) { fi = i; break; } } }
      if (fi < 0) break;
      s = s.slice(0, ini) + 'SELECT * FROM (' + s.slice(ini + 1, fi) + ')' + s.slice(fi + 1);
    }
    s = s.replace(/\bLIMIT\s+(\d+)\s*,\s*(\d+)/gi, 'LIMIT $2 OFFSET $1');
    return root.MySQLCompat ? root.MySQLCompat.rewrite(s) : s;
  }
  // MySQL ordena les columnes ENUM per la posició del valor a la definició, no alfabèticament
  function enumsOrdre(sql, db) {
    const h = amagaLiterals(sql);
    const o = posNivell0(h, /ORDER\s+BY\b/i); if (o < 0) return sql;
    const al = taulesFrom(sql, db), enums = {};
    for (const t of new Set(Object.values(al))) db.taules[t].cols.forEach(c => { if (c.k === 'enum' && c.enumv && !enums[c.c.toLowerCase()]) enums[c.c.toLowerCase()] = c.enumv; });
    if (!Object.keys(enums).length) return sql;
    const ini = o + h.slice(o).match(/^ORDER\s+BY\s*/i)[0].length;
    const fiRel = h.slice(ini).search(/\b(LIMIT|FOR|LOCK|INTO)\b|\)\s*$/i);
    const fi = fiRel < 0 ? sql.length : ini + fiRel;
    const items = trossos(sql.slice(ini, fi)).map(it => {
      const m = it.match(/^(?:`?(\w+)`?\.)?`?(\w+)`?(\s+(?:ASC|DESC))?$/i);
      if (!m || !enums[m[2].toLowerCase()] || (m[1] && !al[m[1].toLowerCase()])) return it;
      const col = (m[1] ? m[1] + '.' : '') + m[2];
      return 'CASE ' + col + ' ' + enums[m[2].toLowerCase()].map((v, k) => 'WHEN \'' + v.replace(/'/g, '\'\'') + '\' THEN ' + (k + 1)).join(' ') + ' ELSE 0 END' + (m[3] || '');
    });
    return sql.slice(0, ini) + items.join(', ') + ' ' + sql.slice(fi);
  }
  // MySQL converteix un DECIMAL a text amb totes les xifres (16.00); SQLite el guarda com a REAL (16).
  // Dins de funcions de text, les columnes decimals s'embolcallen amb printf perquè el resultat sigui el de MySQL.
  function decimalsEnText(sql, db) {
    const al = taulesFrom(sql, db), decs = {};
    for (const t of new Set(Object.values(al))) db.taules[t].cols.forEach(c => { if (c.k === 'dec') decs[c.c.toLowerCase()] = c.s; });
    const kf = root.ExportSim._ && root.ExportSim._.kindFn;
    const fnDec = kf && db.rutines && db.rutines.some(R => R.tipus === 'FUNCTION' && R.ret && R.ret.k === 'dec');
    if (!Object.keys(decs).length && !fnDec && !/\d\.\d/.test(amagaLiterals(sql))) return sql;
    const h = amagaLiterals(sql); let out = '', i = 0;
    const re = /\b(REPLACE|CONCAT|CONCAT_WS|LEFT|RIGHT|SUBSTRING|SUBSTR|MID|LPAD|RPAD|LENGTH|CHAR_LENGTH|TRIM|LOCATE|INSTR)\s*\(/gi;
    let m;
    while ((m = re.exec(h))) {
      const ini = m.index + m[0].length - 1; let d = 0, fi = -1;
      for (let j = ini; j < h.length; j++) { if (h[j] === '(') d++; else if (h[j] === ')') { d--; if (!d) { fi = j; break; } } }
      if (fi < 0 || ini < i) continue;
      const tros = sql.slice(ini, fi + 1), htros = h.slice(ini, fi + 1);
      let nou = '', k = 0, w; const reW = /(?:`?(\w+)`?\.)?`?(\w+)`?/g;
      // arguments amb aritmètica decimal (243.00 + 24.30, preu * 2): el text conserva l'escala del resultat
      const wraps = []; { let d = 0, a0 = 1;
        const tanca = (x, y) => { const ht = htros.slice(x, y), t = tros.slice(x, y); const ini = ht.length - ht.trimStart().length, fiA = ht.trimEnd().length; const hc = ht.slice(ini, fiA); let dd = 0, op = false; for (let j = 1; j < hc.length; j++) { const ch = hc[j]; if (ch === '(') dd++; else if (ch === ')') dd--; else if (!dd && /[+*\/]/.test(ch)) op = true; else if (!dd && ch === '-' && /[\w)\s]/.test(hc[j - 1]) && !/[eE]/.test(hc[j - 1])) op = true; } if (!op) return; let kd = null; try { kd = kindExpr(t.slice(ini, fiA), db, al); } catch (e) { kd = null; } if (kd && kd.k === 'dec') wraps.push({ a: x + ini, b: x + fiA, s: kd.s || 0 }); };
        for (let j = 1; j < htros.length - 1; j++) { const ch = htros[j]; if (ch === '(') d++; else if (ch === ')') d--; else if (ch === ',' && !d) { tanca(a0, j); a0 = j + 1; } }
        tanca(a0, htros.length - 1); }
      while ((w = reW.exec(htros))) {
        const x = w[0], a2 = w[1], c = w[2], off = w.index, fiW = off + x.length;
        const wr = wraps.find(z => off >= z.a && off < z.b);
        if (wr) { nou += tros.slice(k, wr.a) + "printf('%." + wr.s + "f', " + tros.slice(wr.a, wr.b) + ')'; k = wr.b; reW.lastIndex = wr.b; continue; }
        if (/^\s*\(/.test(htros.slice(fiW))) {
          // crida a una funció emmagatzemada que retorna DECIMAL: dins d'un text conserva els decimals (15.00)
          const kd = fnDec && !a2 && kf(c.toUpperCase(), db);
          if (kd && kd.k === 'dec') {
            const ob = htros.indexOf('(', fiW); let dd = 0, tanca = -1;
            for (let j = ob; j < htros.length; j++) { if (htros[j] === '(') dd++; else if (htros[j] === ')') { dd--; if (!dd) { tanca = j; break; } } }
            if (tanca > 0) { nou += tros.slice(k, off) + "printf('%." + (kd.s || 0) + "f', " + tros.slice(off, tanca + 1) + ')'; k = tanca + 1; reW.lastIndex = tanca + 1; }
          }
          continue;
        }
        // literal decimal (243.00): dins d'un text, MySQL en conserva els decimals
        if (a2 && /^\d+$/.test(a2) && /^\d+$/.test(c) && !/[\w$.`]$/.test(htros.slice(0, off))) { nou += tros.slice(k, off) + "printf('%." + c.length + "f', " + tros.slice(off, fiW) + ')'; k = fiW; continue; }
        const sc = decs[c.toLowerCase()];
        if (sc !== undefined && (!a2 || al[a2.toLowerCase()])) { nou += tros.slice(k, off) + "printf('%." + sc + "f', " + tros.slice(off, fiW) + ')'; k = fiW; }
      }
      nou += tros.slice(k);
      out += sql.slice(i, ini) + nou; i = fi + 1; re.lastIndex = fi + 1;
    }
    return out + sql.slice(i);
  }
  // MySQL compara un text amb un nombre com a nombres ('1' = 1 és cert); SQLite no, si el text no ve d'una columna numèrica.
  // Amb CAST(n AS NUMERIC) el literal té afinitat numèrica i SQLite converteix l'altre operand.
  function numComparacions(sql) {
    const h = amagaLiterals(sql); const ed = [];
    const reD = /(<=|>=|<>|!=|=|<|>)(\s*)(-?\d+(?:\.\d+)?)(?![\w.])/g; let m;
    while ((m = reD.exec(h))) { const ant = h[m.index - 1]; if (m[1] === '=' && (ant === ':' || ant === '<' || ant === '>' || ant === '!')) continue; if ((m[1] === '<' || m[1] === '>') && h[m.index + 1] === '=') continue; if (m[1] === '<' && h[m.index + 1] === '>') continue; const a = m.index + m[1].length + m[2].length; ed.push([a, a + m[3].length]); }
    const reE = /(^|[^\w.])(-?\d+(?:\.\d+)?)(\s*)(<=|>=|<>|!=|=|<|>)(?![=>])/g;
    while ((m = reE.exec(h))) { if (m[4] === '<' && h[m.index + m[0].length] === '=') continue; const a = m.index + m[1].length; if (!ed.some(x => x[0] === a)) ed.push([a, a + m[2].length]); reE.lastIndex = a + m[2].length; }
    if (!ed.length) return sql;
    ed.sort((x, y) => y[0] - x[0]).forEach(([a, b]) => { sql = sql.slice(0, a) + 'CAST(' + sql.slice(a, b) + ' AS NUMERIC)' + sql.slice(b); });
    return sql;
  }
  function errSqlite(e, db) {
    const m = String(e && e.message || e);
    let r;
    // error d'una funció emmagatzemada (sim-rutines.js): el codi i el missatge viatgen dins el text de l'error de SQLite
    if ((r = m.match(/MYSQLERR\|(\d+)\|([\s\S]*)$/))) { const u = root.ExportSim._ && root.ExportSim._.errUdf; return { codi: +r[1], estat: u && +u.codi === +r[1] ? u.estat : 'HY000', msg: r[2] }; }
    if ((r = m.match(/^no such column: (.*)$/))) return { codi: 1054, estat: '42S22', msg: 'Unknown column \'' + r[1].replace(/^\w+\./, '') + '\' in \'field list\'' };
    if ((r = m.match(/^no such table: (?:\w+\.)?(.*)$/))) return { codi: 1146, estat: '42S02', msg: 'Table \'' + (db ? db.nom : 'cadena') + '.' + r[1] + '\' doesn\'t exist' };
    if ((r = m.match(/^no such function: (.*)$/))) return { codi: 1305, estat: '42000', msg: 'FUNCTION ' + (db ? db.nom : 'cadena') + '.' + r[1] + ' does not exist' };
    if (/syntax error|incomplete input/.test(m)) return { codi: 1064, estat: '42000', msg: 'You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use' };
    if (/do not have the same number of result columns/.test(m)) return { codi: 1222, estat: '21000', msg: 'The used SELECT statements have a different number of columns' };
    if (/ambiguous column name: (.*)/.test(m)) return { codi: 1052, estat: '23000', msg: 'Column \'' + m.match(/ambiguous column name: (?:\w+\.)?(.*)/)[1] + '\' in field list is ambiguous' };
    return { codi: 1064, estat: '42000', msg: m };
  }
  // executa una sentència. ctx: { usuari, db (nom per defecte), on: 'wb'|'mysql' }
  // retorna { cols, kinds, rows } | { afectades, msg } | { err:{codi,estat,msg} } ; i pot escriure fitxers al servidor
  // si s'ha carregat el motor d'importació (sim-import.js), és ell qui rep la sentència i decideix si crida la base
  function sentencia(st, sql, ctx) {
    const ext = root.ExportSim && root.ExportSim._ext;
    return ext ? ext.sentencia(st, sql, ctx, sentenciaBase) : sentenciaBase(st, sql, ctx);
  }
  function sentenciaBase(st, sql, ctx) {
    let s = sql.trim().replace(/;\s*$/, '').trim();
    if (!s) return { buit: true };
    if (/^SELECT\s+(@@|VERSION\(|DATABASE\(|SCHEMA\(|USER\(|CURRENT_USER)/i.test(s) && !/\bFROM\b/i.test(amagaLiterals(s))) s = s.replace(/\s+LIMIT\s+0\s*,\s*\d+$/i, '');
    let m;
    if ((m = s.match(/^USE\s+`?(\w+)`?$/i))) { const d = resolDb(st, m[1]); if (!d) return { err: { codi: 1049, estat: '42000', msg: 'Unknown database \'' + m[1] + '\'' } }; ctx.db = d.nom; return { msg: 'Database changed', use: d.nom }; }
    if (/^SHOW\s+DATABASES$/i.test(s)) return taulaSimple(['Database'], [['information_schema'], ...Object.keys(st.dbs).sort().map(x => [x]), ['mysql'], ['performance_schema'], ['sys']]);
    if ((m = s.match(/^SHOW\s+TABLES(?:\s+(?:FROM|IN)\s+`?(\w+)`?)?$/i))) { const d = resolDb(st, m[1] || ctx.db); if (!d) return { err: errNoDb() }; return taulaSimple(['Tables_in_' + d.nom], Object.keys(d.taules).sort().map(x => [x])); }
    if ((m = s.match(/^SHOW\s+GRANTS(?:\s+FOR\s+CURRENT_USER(?:\(\))?)?$/i))) { const u = st.users[ctx.usuari]; const h = '`' + ctx.usuari + '`@`%`'; const g = ctx.usuari === 'root' ? ['GRANT ALL PRIVILEGES ON *.* TO ' + h + ' WITH GRANT OPTION'] : u.process ? ['GRANT SELECT, LOCK TABLES, SHOW VIEW, EVENT, TRIGGER, PROCESS ON *.* TO ' + h] : ['GRANT USAGE ON *.* TO ' + h, 'GRANT SELECT ON `cadena`.* TO ' + h]; return taulaSimple(['Grants for ' + ctx.usuari + '@%'], g.map(x => [x])); }
    if (/^SELECT\s+@@(GLOBAL\.)?secure_file_priv$/i.test(s)) return taulaSimple(['@@' + (/GLOBAL/i.test(s) ? 'GLOBAL.' : '') + 'secure_file_priv'], [[st.server.secure]]);
    if ((m = s.match(/^SHOW\s+(?:GLOBAL\s+)?VARIABLES\s+LIKE\s+'(%?secure_file_priv%?)'$/i))) return taulaSimple(['Variable_name', 'Value'], [['secure_file_priv', st.server.secure === null ? '' : st.server.secure]]);
    if ((m = s.match(/^SELECT\s+(?:VERSION\(\)|@@version)$/i))) return taulaSimple([s.replace(/^SELECT\s+/i, '')], [[VER]]);
    if ((m = s.match(/^SELECT\s+(?:DATABASE\(\)|SCHEMA\(\))$/i))) return taulaSimple(['DATABASE()'], [[ctx.db || null]]);
    if ((m = s.match(/^SELECT\s+(?:USER\(\)|CURRENT_USER\(\))$/i))) return taulaSimple([s.replace(/^SELECT\s+/i, '')], [[ctx.usuari + '@' + CLI]]);
    if ((m = s.match(/^CREATE\s+(DATABASE|SCHEMA)\s+(IF\s+NOT\s+EXISTS\s+)?`?(\w+)`?/i))) {
      if (ctx.usuari !== 'root') return { err: { codi: 1044, estat: '42000', msg: 'Access denied for user \'' + ctx.usuari + '\'@\'%\' to database \'' + m[3] + '\'' } };
      if (resolDb(st, m[3])) return m[2] ? { afectades: 0, msg: 'Query OK, 1 row affected, 1 warning' } : { err: { codi: 1007, estat: 'HY000', msg: 'Can\'t create database \'' + m[3] + '\'; database exists' } };
      st.dbs[m[3]] = nouDb(m[3], { taules: {} }); st.dbs[m[3]].creadaPerAlumne = true; registra(st, { tipus: 'createdb', db: m[3] });
      return { afectades: 1 };
    }
    if ((m = s.match(/^DROP\s+(DATABASE|SCHEMA)\s+(IF\s+EXISTS\s+)?`?(\w+)`?$/i))) {
      const d = resolDb(st, m[3]);
      if (!d) return m[2] ? { afectades: 0 } : { err: { codi: 1008, estat: 'HY000', msg: 'Can\'t drop database \'' + m[3] + '\'; database doesn\'t exist' } };
      if (!d.creadaPerAlumne) return { err: { codi: 1044, estat: '42000', msg: 'Access denied for user \'' + ctx.usuari + '\'@\'%\' to database \'' + d.nom + '\' (laboratori: només pots esborrar les bases de dades que has creat tu)' } };
      delete st.dbs[d.nom]; if (ctx.db === d.nom) ctx.db = null; return { afectades: Object.keys(d.taules).length };
    }
    if (SOLS_LECTURA.test(s)) return { err: { codi: 1142, estat: '42000', msg: s.split(/\s+/)[0].toUpperCase() + ' command denied: aquest laboratori és de només lectura (aquí es practica l\'exportació, no es modifiquen dades)' } };
    if (!/^(SELECT|WITH|\(?\s*SELECT|TABLE|VALUES)\b/i.test(s) && !/^\(\s*SELECT/i.test(s)) return { err: { codi: 1064, estat: '42000', msg: 'You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near \'' + s.slice(0, 30) + '\' at line 1' } };
    let of = null;
    try { of = extreuOutfile(s); } catch (e) { return { err: { codi: 1064, estat: '42000', msg: 'You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near \'INTO OUTFILE\' at line 1' } }; }
    const consulta = of ? of.sense : s;
    // base de dades: la per defecte o la qualificada a la consulta (db.taula)
    let db = resolDb(st, ctx.db), cons = consulta;
    const q = amagaLiterals(consulta).match(/\b(?:FROM|JOIN)\s+`?(\w+)`?\.`?\w+`?/i);
    if (q && resolDb(st, q[1])) { db = resolDb(st, q[1]); const re = new RegExp('`?' + db.nom + '`?\\.', 'gi'); cons = consulta.replace(re, ''); }
    else if (q && !resolDb(st, q[1])) return { err: { codi: 1146, estat: '42S02', msg: 'Table \'' + q[1] + '.' + amagaLiterals(consulta).match(new RegExp(q[1] + '`?\\.`?(\\w+)', 'i'))[1] + '\' doesn\'t exist' } };
    if (!db && /\bFROM\b/i.test(amagaLiterals(cons))) return { err: errNoDb() };
    if (!db) db = st.dbs.cadena;
    if (of) {
      const u = st.users[ctx.usuari];
      if (!u.file) return { err: { codi: 1227, estat: '42000', msg: 'Access denied; you need (at least one of) the FILE privilege(s) for this operation' } };
      if (st.server.secure === null || (st.server.secure && !abs(of.path, '/var/lib/mysql/' + db.nom).startsWith(st.server.secure))) return { err: { codi: 1290, estat: 'HY000', msg: 'The MySQL server is running with the --secure-file-priv option so it cannot execute this statement' } };
    }
    let r;
    try {
      const sq = preparaSqlite(numComparacions(enumsOrdre(decimalsEnText(cons, db), db)));
      const rr = db.sql.exec(sq);
      if (!rr.length) { const cols = []; r = { cols, rows: [] }; try { const stt = db.sql.prepare(sq); r.cols = stt.getColumnNames(); stt.free(); } catch (e) { /* res */ } }
      else r = { cols: rr[rr.length - 1].columns, rows: rr[rr.length - 1].values };
    } catch (e) { return { err: errSqlite(e, db) }; }
    const kinds = tipusResultat(cons, db, r.cols.length).map((k, i) => k || (r.rows.length ? (typeof r.rows[0][i] === 'number' ? (Number.isInteger(r.rows[0][i]) ? { k: 'int' } : { k: 'real' }) : { k: 'str' }) : { k: 'str' }));
    const res = { cols: r.cols.map(c => (root.MySQLCompat && root.MySQLCompat.undoInterval ? root.MySQLCompat.undoInterval(c) : c).replace(/CAST\((-?\d+(?:\.\d+)?) AS NUMERIC\)/g, '$1').replace(/\*1\.0\//g, '/').replace(/printf\('%\.\d+f', ([^()]*)\)/g, '$1')).map(c => /^'(?:[^']|'')*'$/.test(c) ? c.slice(1, -1).replace(/''/g, '\'') : /^"(?:[^"]|"")*"$/.test(c) ? c.slice(1, -1) : c), kinds, rows: r.rows.map(row => row.map((v, i) => formata(v, kinds[i]))) };
    if (!of) return res;
    // escriure el fitxer al servidor
    const path = abs(of.path, '/var/lib/mysql/' + db.nom);
    if (st.server.fs[path] || DIRS_SERVER.includes(path)) return { err: { codi: 1086, estat: 'HY000', msg: 'File \'' + of.path + '\' already exists' } };
    if (!DIRS_SERVER.includes(dirDe(path))) return { err: { codi: 1, estat: 'HY000', msg: 'Can\'t create/write to file \'' + path + '\' (OS errno 2 - No such file or directory)' } };
    let text;
    if (of.tipus === 'DUMPFILE') { if (res.rows.length > 1) return { err: { codi: 1172, estat: '42000', msg: 'Result consisted of more than one row' } }; text = res.rows.length ? res.rows[0].map(v => v === null ? '' : v).join('') : ''; }
    else text = textOutfile(res, of);
    const enc = of.cs === 'latin1' ? 'latin1' : 'utf8';
    st.server.fs[path] = { text, enc, owner: 'mysql', t: hora().slice(0, 5) };
    registra(st, { tipus: 'outfile', path, sql: s, opts: { ft: of.ft, fe: of.fe, fopt: of.fopt, fesc: of.fesc, lt: of.lt, ls: of.ls, cs: of.cs }, files: res.rows.length, usuari: ctx.usuari, on: ctx.on });
    return { afectades: res.rows.length, outfile: path };
  }
  const errNoDb = () => ({ codi: 1046, estat: '3D000', msg: 'No database selected' });
  const taulaSimple = (cols, rows) => ({ cols, kinds: cols.map(() => ({ k: 'str' })), rows });
  function registra(st, e) { e.n = st.log.length + 1; st.log.push(e); if (st.onLog) st.onLog(e); }

  /* ---------- sortides del client mysql ---------- */
  const amplada = s => [...String(s)].length;
  function taulaText(res) {
    const w = res.cols.map((c, i) => Math.max(amplada(c), ...res.rows.map(r => amplada(r[i] === null ? 'NULL' : r[i]))));
    const sep = '+' + w.map(x => '-'.repeat(x + 2)).join('+') + '+';
    const dreta = i => res.kinds[i] && (res.kinds[i].k === 'int' || res.kinds[i].k === 'dec' || res.kinds[i].k === 'real');
    const fila = (r, cap) => '|' + r.map((v, i) => { const s = v === null ? 'NULL' : String(v); const p = ' '.repeat(w[i] - amplada(s)); return ' ' + (!cap && dreta(i) ? p + s : s + p) + ' '; }).join('|') + '|';
    return [sep, fila(res.cols, true), sep, ...res.rows.map(r => fila(r)), sep].join('\n');
  }
  const escBatch = s => String(s).replace(/[\\\t\n\0]/g, c => ({ '\\': '\\\\', '\t': '\\t', '\n': '\\n', '\0': '\\0' }[c]));
  function batchText(res, cap) { return (cap ? res.cols.join('\t') + '\n' : '') + res.rows.map(r => r.map(v => v === null ? 'NULL' : escBatch(v)).join('\t') + '\n').join(''); }

  /* ---------- restauració d'un fitxer SQL amb el client mysql ---------- */
  function divideixSql(text, delim0) { // sentències, respectant DELIMITER, literals i comentaris (diverses per línia)
    const out = []; let delim = delim0 || ';', b = '', linia = 1, liniaIni = 1;
    let q = null, com = null; // estat: dins d'un literal ('"`) o d'un comentari ('--' | '/*')
    for (const L of text.split('\n')) {
      const m = L.match(/^\s*DELIMITER\s+(\S+)\s*$/i);
      if (m && !q && com !== '/*' && !b.replace(/(^|\n)[ \t]*(--|#)[^\n]*/g, '').replace(/\/\*(?!!)[\s\S]*?\*\//g, '').trim()) { delim = m[1]; b = ''; com = null; linia++; continue; }
      if (!b.trim()) liniaIni = linia;
      const ini = b.length; b += L + '\n';
      if (com === '--') com = null;
      let k = ini, tall = 0;
      while (k < b.length) {
        const c = b[k];
        if (com === '--') { if (c === '\n') com = null; k++; continue; }
        if (com === '/*') { if (c === '*' && b[k + 1] === '/') { com = null; k += 2; continue; } k++; continue; }
        if (q) { if (c === '\\' && q !== '`') { k += 2; continue; } if (c === q) { if (b[k + 1] === q) { k += 2; continue; } q = null; } k++; continue; }
        if (c === '\'' || c === '"' || c === '`') { q = c; k++; continue; }
        if (c === '#' || (c === '-' && b[k + 1] === '-' && /[\s]/.test(b[k + 2] || ' '))) { com = '--'; k++; continue; }
        if (c === '/' && b[k + 1] === '*' && b[k + 2] !== '!') { com = '/*'; k += 2; continue; }
        if (b.startsWith(delim, k)) { out.push({ s: b.slice(tall, k).trim(), l: liniaIni }); tall = k + delim.length; k = tall; liniaIni = linia; continue; }
        k++;
      }
      if (tall) b = b.slice(tall);
      linia++;
    }
    if (b.trim()) out.push({ s: b.trim(), l: liniaIni });
    const senseComent = x => x.replace(/^(\s*(--[^\n]*|#[^\n]*)(\n|$))+/, '').replace(/^\s*\/\*(?!!)[\s\S]*?\*\/\s*/, '').trim();
    return out.map(x => ({ s: senseComent(x.s), l: x.l })).filter(x => x.s && !/^(--|#)/.test(x.s));
  }
  function parseValors(txt) { // (1,'a',NULL),(2,...) -> [[...],...]
    const files = []; let i = 0, fila = null, v = '', enLit = false;
    while (i < txt.length) {
      const c = txt[i];
      if (fila === null) { if (c === '(') { fila = []; v = ''; } i++; continue; }
      if (c === '\'') { const r = llegeixLit(txt, i); fila.push({ s: r[0] }); i = r[1]; v = null; continue; }
      if (c === ',' || c === ')') { if (v !== null) { const t = v.trim(); fila.push(t.toUpperCase() === 'NULL' ? null : t); } v = ''; if (c === ')') { files.push(fila.map(x => x && typeof x === 'object' ? x.s : x)); fila = null; } i++; continue; }
      if (v !== null) v += c; i++;
    }
    return files;
  }
  function restaura(st, text, ctx) { // retorna { out, err }
    const sents = divideixSql(text); let db = resolDb(st, ctx.db), n = { taules: 0, files: 0, triggers: 0, rutines: 0, events: 0 }, avis = [];
    const usats = new Set();
    for (const { s, l } of sents) {
      const net = s.replace(/^\/\*!\d+\s*/, '').replace(/\*\/$/, '').trim();
      let m;
      if (/^\/\*!/.test(s) && !/CREATE\*\/|CREATE DATABASE|DROP DATABASE/i.test(s)) {
        if (/TRIGGER/i.test(s) && /CREATE/i.test(s)) n.triggers++;
        if (/^DROP\s+(PROCEDURE|FUNCTION)\b/i.test(net) && root.ExportSim._rutines && root.ExportSim._ext) { ctx.db = db ? db.nom : null; sentencia(st, net, ctx); continue; }
        if (/^DROP\s+EVENT\b/i.test(net) && root.ExportSim._esd && root.ExportSim._ext) { ctx.db = db ? db.nom : null; sentencia(st, net, ctx); continue; }
        if (/DROP EVENT/i.test(s)) continue;
        continue; // SET ... condicionals
      }
      if (/^(LOCK TABLES|UNLOCK TABLES)\b/i.test(s) || /^SET\b/i.test(s) && (!root.ExportSim._ext || /^SET\s+(@saved_|character_set_client|NAMES|TIME_ZONE|SQL_MODE\s*=\s*@OLD|FOREIGN_KEY_CHECKS\s*=\s*@OLD|UNIQUE_CHECKS|SQL_NOTES|@OLD_)/i.test(s))) continue;
      if ((m = s.match(/^\/\*!40000 DROP DATABASE IF EXISTS `(\w+)`\*\/$/i))) { const d = resolDb(st, m[1]); if (d && !d.creadaPerAlumne) { /* es reemplaça */ } continue; }
      if ((m = s.match(/^CREATE DATABASE (?:\/\*!32312 IF NOT EXISTS\*\/ )?`(\w+)`/i))) { if (!resolDb(st, m[1])) { st.dbs[m[1]] = nouDb(m[1], { taules: {} }); st.dbs[m[1]].creadaPerAlumne = true; } continue; }
      if ((m = s.match(/^USE `?(\w+)`?$/i))) { const d = resolDb(st, m[1]); if (!d) return { err: 'ERROR 1049 (42000) at line ' + l + ': Unknown database \'' + m[1] + '\'' }; db = d; ctx.db = d.nom; continue; }
      if ((m = s.match(/^DROP TABLE IF EXISTS `(\w+)`$/i))) { if (!db) return { err: 'ERROR 1046 (3D000) at line ' + l + ': No database selected' }; const t = resolTaula(db, m[1]); if (t) { delete db.taules[t]; db.sql.run('DROP TABLE IF EXISTS "' + t + '"'); } continue; }
      if ((m = s.match(/^CREATE TABLE `(\w+)` \(([\s\S]*)\)[^)]*$/i))) {
        if (!db) return { err: 'ERROR 1046 (3D000) at line ' + l + ': No database selected' };
        if (resolTaula(db, m[1])) return { err: 'ERROR 1050 (42S01) at line ' + l + ': Table \'' + m[1] + '\' already exists' };
        const meta = parseCreate(s); if (meta.err) return { err: 'ERROR 1064 (42000) at line ' + l + ': You have an error in your SQL syntax' };
        creaTaula(db, m[1], { create: s, meta, rows: [] }); n.taules++; usats.add(m[1]); continue;
      }
      if ((m = s.match(/^INSERT INTO `(\w+)`(?:\s*\(([^)]*)\))?\s*VALUES\s*([\s\S]*)$/i))) {
        if (!db) return { err: 'ERROR 1046 (3D000) at line ' + l + ': No database selected' };
        const t = resolTaula(db, m[1]); if (!t) return { err: 'ERROR 1146 (42S02) at line ' + l + ': Table \'' + db.nom + '.' + m[1] + '\' doesn\'t exist' };
        const files = parseValors(m[3]); const T = db.taules[t];
        for (const f of files) {
          const pcs = T.meta.pk.length ? T.meta.pk : [T.cols[0].c];
          const idx = pcs.map(c => Math.max(0, T.cols.findIndex(x => x.c.toLowerCase() === c.toLowerCase())));
          const pk = idx.map(i => f[i]);
          if (db.sql.exec('SELECT 1 FROM "' + t + '" WHERE ' + pcs.map(c => '"' + c + '" = ?').join(' AND '), pk).length) return { err: 'ERROR 1062 (23000) at line ' + l + ': Duplicate entry \'' + pk.join('-') + '\' for key \'' + t + '.PRIMARY\'' };
          insereix(db, t, f); n.files++;
        }
        continue;
      }
      if (/^CREATE DEFINER=.* (PROCEDURE|FUNCTION)/i.test(s) || /^(\/\*!\d+\s*)?CREATE\s+(DEFINER\s*=\s*\S+\s+)?(PROCEDURE|FUNCTION)\b/i.test(s) || /PROCEDURE/i.test(s) && /CREATE/i.test(s) && /^(\/\*!\d+\s*)?CREATE\b/i.test(s)) {
        n.rutines++;
        if (root.ExportSim._rutines && root.ExportSim._ext) {
          ctx.db = db ? db.nom : null; ctx.on = ctx.on || 'mysql';
          const r = sentencia(st, s, ctx);
          if (r.err) { if (ctx.force) { (ctx.errors = ctx.errors || []).push('ERROR ' + r.err.codi + ' (' + r.err.estat + ') at line ' + l + ': ' + r.err.msg); continue; } return { err: 'ERROR ' + r.err.codi + ' (' + r.err.estat + ') at line ' + l + ': ' + r.err.msg, n, db: db && db.nom }; }
        }
        continue;
      }
      if (/EVENT/i.test(s) && /CREATE/i.test(s)) {
        n.events++;
        if (root.ExportSim._esd && root.ExportSim._ext) { // sim-esdeveniments.js: es crea l'esdeveniment
          ctx.db = db ? db.nom : null; ctx.on = ctx.on || 'mysql';
          const r = sentencia(st, root.ExportSim._esd.desBolcat(s), ctx);
          if (r.err) { if (ctx.force) { (ctx.errors = ctx.errors || []).push('ERROR ' + r.err.codi + ' (' + r.err.estat + ') at line ' + l + ': ' + r.err.msg); continue; } return { err: 'ERROR ' + r.err.codi + ' (' + r.err.estat + ') at line ' + l + ': ' + r.err.msg, n, db: db && db.nom }; }
        }
        continue;
      }
      if (/TRIGGER/i.test(s) && /CREATE/i.test(s) && /^(\/\*!\d+\s*)?CREATE\b/i.test(s)) {
        n.triggers++;
        if (root.ExportSim._trig && root.ExportSim._ext) {
          const net2 = s.replace(/^\/\*!50003 CREATE\*\/ \/\*!50017 (DEFINER=\S+)\*\/ \/\*!50003 ([\s\S]*) \*\/$/, 'CREATE $1 $2');
          ctx.db = db ? db.nom : null; ctx.on = ctx.on || 'mysql';
          const r = sentencia(st, net2, ctx);
          if (r.err) { if (ctx.force) { (ctx.errors = ctx.errors || []).push('ERROR ' + r.err.codi + ' (' + r.err.estat + ') at line ' + l + ': ' + r.err.msg); continue; } return { err: 'ERROR ' + r.err.codi + ' (' + r.err.estat + ') at line ' + l + ': ' + r.err.msg, n, db: db && db.nom }; }
        }
        continue;
      }
      if (/^\/\*!|^ALTER TABLE|^DROP PROCEDURE|^DROP FUNCTION|^DROP EVENT/i.test(s)) continue;
      if (root.ExportSim._ext) { // un script SQL qualsevol (no un bolcat): cada sentència al servidor
        ctx.db = db ? db.nom : null; ctx.on = ctx.on || 'mysql';
        const r = sentencia(st, s, ctx);
        if (r.err && r.multi) (n.sortida = n.sortida || []).push(...r.multi);
        if (ctx.db !== (db && db.nom)) db = resolDb(st, ctx.db);
        if (r.err) { if (ctx.force) { (ctx.errors = ctx.errors || []).push('ERROR ' + r.err.codi + ' (' + r.err.estat + ') at line ' + l + ': ' + r.err.msg); continue; } return { err: 'ERROR ' + r.err.codi + ' (' + r.err.estat + ') at line ' + l + ': ' + r.err.msg, n, db: db && db.nom }; }
        n.altres = (n.altres || 0) + 1; if (r.multi) (n.sortida = n.sortida || []).push(...r.multi); if (r.rows) (n.sortida = n.sortida || []).push(r);
      }
    }
    return { n, db: db && db.nom, errs: ctx.errors };
  }

  /* ---------- intèrpret d'ordres (terminal del portàtil) ---------- */
  function tokens(line, st) {
    // substitucions $(date +%F) i `date +%F`
    line = line.replace(/\$\(\s*date\s+\+%F\s*\)|`\s*date\s+\+%F\s*`/g, st.avui).replace(/\$\(\s*date\s+\+%Y%m%d\s*\)/g, st.avui.replace(/-/g, ''));
    line = line.replace(/\$HOME\b/g, HOME);
    const out = []; let b = null, i = 0;
    const push = () => { if (b !== null) out.push(b); b = null; };
    while (i < line.length) {
      const c = line[i];
      if (c === '\\' && line[i + 1] === '\n') { i += 2; continue; }
      if (/\s/.test(c)) { push(); i++; continue; }
      if (c === '|' && line[i + 1] === '|') { push(); out.push({ op: '||' }); i += 2; continue; }
      if (c === '&' && line[i + 1] === '&') { push(); out.push({ op: '&&' }); i += 2; continue; }
      if (c === '|' || c === ';') { push(); out.push({ op: c }); i++; continue; }
      if (c === '>' || c === '<') { push(); if (c === '>' && line[i + 1] === '>') { out.push({ op: '>>' }); i += 2; } else { out.push({ op: c }); i++; } continue; }
      if (c === '2' && line[i + 1] === '>' && b === null) { out.push({ op: '2>' }); i += 2; continue; }
      if (c === '\'') { const j = line.indexOf('\'', i + 1); if (j < 0) return { err: 'error de sintaxi: falta tancar una cometa simple' }; b = (b || '') + line.slice(i + 1, j); i = j + 1; continue; }
      if (c === '"') { let j = i + 1, s = ''; while (j < line.length && line[j] !== '"') { if (line[j] === '\\' && /["\\$`]/.test(line[j + 1])) { s += line[j + 1]; j += 2; continue; } s += line[j++]; } if (j >= line.length) return { err: 'error de sintaxi: falta tancar una cometa doble' }; b = (b || '') + s; i = j + 1; continue; }
      if (c === '\\') { b = (b || '') + (line[i + 1] || ''); i += 2; continue; }
      b = (b || '') + c; i++;
    }
    push();
    return { t: out };
  }
  function divideixPipeline(toks) {
    const seqs = []; let cur = [], cmd = { argv: [], out: null, app: false, inp: null, err2: null };
    const fin = () => { if (cmd.argv.length || cmd.out || cmd.inp) cur.push(cmd); cmd = { argv: [], out: null, app: false, inp: null, err2: null }; };
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (typeof t === 'object') {
        if (t.op === '|') { fin(); continue; }
        if (t.op === ';' || t.op === '&&' || t.op === '||') { fin(); seqs.push({ cmds: cur, op: t.op }); cur = []; continue; }
        const nxt = toks[++i]; if (typeof nxt !== 'string') return { err: 'error de sintaxi a prop de «' + (nxt && nxt.op || 'fi de línia') + '»' };
        if (t.op === '>' || t.op === '>>') { cmd.out = nxt; cmd.app = t.op === '>>'; } else if (t.op === '<') cmd.inp = nxt; else cmd.err2 = nxt;
        continue;
      }
      cmd.argv.push(t);
    }
    fin(); if (cur.length) seqs.push({ cmds: cur, op: null });
    return { seqs };
  }
  // opcions llargues i curtes de mysqldump i mysql
  function parseOpcions(argv, prog) {
    const o = { pos: [], opts: {}, err: null, pass: undefined };
    const curtes = prog === 'mysqldump'
      ? { u: 'user', h: 'host', P: 'port', p: 'password', B: 'databases', A: 'all-databases', d: 'no-data', t: 'no-create-info', w: 'where', c: 'complete-insert', R: 'routines', E: 'events', r: 'result-file', X: 'xml', e: 'extended-insert', '?': 'help', V: 'version' }
      : { u: 'user', h: 'host', P: 'port', p: 'password', D: 'database', e: 'execute', B: 'batch', N: 'skip-column-names', t: 'table', s: 'silent', X: 'xml', H: 'html', '?': 'help', V: 'version' };
    const ambValor = new Set(['user', 'host', 'port', 'where', 'result-file', 'database', 'execute', 'default-character-set', 'password', 'protocol', 'column-statistics', 'set-gtid-purged', 'defaults-file', 'tables', 'ignore-table', 'socket']);
    const valides = prog === 'mysqldump'
      ? ['user', 'host', 'port', 'password', 'databases', 'all-databases', 'no-data', 'no-create-info', 'where', 'complete-insert', 'skip-complete-insert', 'routines', 'skip-routines', 'events', 'skip-events', 'triggers', 'skip-triggers', 'result-file', 'single-transaction', 'skip-extended-insert', 'extended-insert', 'add-drop-table', 'skip-add-drop-table', 'add-drop-database', 'default-character-set', 'hex-blob', 'compact', 'skip-comments', 'comments', 'lock-tables', 'skip-lock-tables', 'no-tablespaces', 'column-statistics', 'set-gtid-purged', 'protocol', 'quick', 'opt', 'skip-opt', 'xml', 'help', 'version', 'defaults-file', 'ignore-table', 'socket', 'tables', 'add-locks', 'skip-add-locks', 'flush-logs', 'master-data', 'source-data', 'verbose']
      : ['user', 'host', 'port', 'password', 'database', 'execute', 'batch', 'skip-column-names', 'column-names', 'table', 'silent', 'raw', 'default-character-set', 'protocol', 'xml', 'html', 'help', 'version', 'defaults-file', 'socket', 'vertical', 'force', 'local-infile'];
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a.startsWith('--')) {
        let [k, v] = a.slice(2).split(/=(.*)/s);
        if (k === 'password' || k === 'pass') { o.pass = v === undefined ? null : v; continue; }
        if (!valides.includes(k)) { o.err = prog + ': [ERROR] unknown option \'--' + k + '\'.'; return o; }
        if (ambValor.has(k) && v === undefined) { if (i + 1 < argv.length) v = argv[++i]; else { o.err = prog + ': [ERROR] option \'--' + k + '\' requires an argument.'; return o; } }
        o.opts[k] = v === undefined ? true : v;
      } else if (a.startsWith('-') && a.length > 1) {
        for (let j = 1; j < a.length; j++) {
          const ch = a[j], k = curtes[ch];
          if (!k) { o.err = prog + ': [ERROR] unknown option \'-' + ch + '\'.'; return o; }
          if (k === 'password') { const rest = a.slice(j + 1); o.pass = rest ? rest : null; break; }
          if (ambValor.has(k)) { let v = a.slice(j + 1); if (!v) { if (i + 1 < argv.length) v = argv[++i]; else { o.err = prog + ': [ERROR] option \'-' + ch + '\' requires an argument.'; return o; } } o.opts[k] = v; break; }
          o.opts[k] = true;
        }
      } else o.pos.push(a);
    }
    return o;
  }
  function connecta(st, prog, o, pass) { // comprova usuari, contrasenya i servidor; retorna error o null
    const host = o.opts.host || SRV;
    if (!['srv-bd', '192.168.1.20'].includes(host)) return prog + ': Got error: 2005: Unknown MySQL server host \'' + host + '\' (-2) when trying to connect';
    const u = o.opts.user || 'alumne', usr = st.users[u];
    const usant = pass !== undefined && pass !== null && pass !== '' ? 'YES' : 'NO';
    if (!usr || pass === undefined || pass !== usr.pass) return (prog === 'mysqldump' ? 'mysqldump: Got error: 1045: Access denied for user \'' + u + '\'@\'' + CLI + '\' (using password: ' + usant + ') when trying to connect' : 'ERROR 1045 (28000): Access denied for user \'' + u + '\'@\'' + CLI + '\' (using password: ' + usant + ')');
    return null;
  }
  const AVIS_PASS = p => p + ': [Warning] Using a password on the command line interface can be insecure.';

  function mysqldump(st, argv, ctx) {
    const o = parseOpcions(argv, 'mysqldump');
    const err = [];
    if (o.err) return { err: o.err, code: 7 };
    if (o.opts.help) return { out: 'mysqldump  Ver ' + VER + ' for Linux on x86_64\nUsage: mysqldump [OPTIONS] database [tables]\nOR     mysqldump [OPTIONS] --databases [OPTIONS] DB1 [DB2 DB3...]\nOR     mysqldump [OPTIONS] --all-databases [OPTIONS]\n(Al laboratori: consulta les opcions als apunts, apartat 5.3.)\n' };
    if (o.opts.version) return { out: 'mysqldump  Ver ' + VER + ' Distrib ' + VER + ', for Linux on x86_64\n' };
    if (o.opts.xml) return { err: 'mysqldump: (laboratori) l\'opció --xml no està disponible en aquest simulador.', code: 2 };
    if (typeof o.pass === 'string' && o.pass) err.push(AVIS_PASS('mysqldump'));
    const pass = o.pass === null ? ctx.password : o.pass;
    const ce = connecta(st, 'mysqldump', o, pass); if (ce) return { err: err.concat(ce).join('\n'), code: 2 };
    const u = st.users[o.opts.user];
    let dbs = [], taules = null;
    if (o.opts['all-databases']) dbs = Object.keys(st.dbs).sort();
    else if (o.opts.databases) dbs = o.pos.slice();
    else { if (!o.pos.length) return { err: err.concat('Usage: mysqldump [OPTIONS] database [tables]\nOR     mysqldump [OPTIONS] --databases [OPTIONS] DB1 [DB2 DB3...]\nOR     mysqldump [OPTIONS] --all-databases [OPTIONS]\nFor more options, use mysqldump --help').join('\n'), code: 1 }; dbs = [o.pos[0]]; if (o.pos.length > 1) taules = { [o.pos[0]]: o.pos.slice(1) }; }
    if (!dbs.length) return { err: err.concat('Usage: mysqldump [OPTIONS] database [tables]\nOR     mysqldump [OPTIONS] --databases [OPTIONS] DB1 [DB2 DB3...]\nOR     mysqldump [OPTIONS] --all-databases [OPTIONS]\nFor more options, use mysqldump --help').join('\n'), code: 1 };
    for (const d of dbs) if (!resolDb(st, d)) return { err: err.concat('mysqldump: Got error: 1049: Unknown database \'' + d + '\' when selecting the database').join('\n'), code: 2 };
    dbs = dbs.map(d => resolDb(st, d).nom);
    if (taules) { const db = resolDb(st, dbs[0]); for (const t of taules[o.pos[0]]) if (!resolTaula(db, t)) return { err: err.concat('mysqldump: Couldn\'t find table: "' + t + '"').join('\n'), code: 6 }; taules = { [dbs[0]]: taules[o.pos[0]].map(t => resolTaula(db, t)) }; }
    if (!u.process && !o.opts['no-tablespaces']) return { err: err.concat('mysqldump: Error: \'Access denied; you need (at least one of) the PROCESS privilege(s) for this operation\' when trying to dump tablespaces', 'mysqldump: Got error: 1044: Access denied for user \'' + o.opts.user + '\'@\'%\' to database \'' + dbs[0] + '\' when doing LOCK TABLES').join('\n'), code: 2 };
    const cs = o.opts['default-character-set'];
    if (cs && !['utf8mb4', 'utf8', 'utf8mb3', 'latin1'].includes(cs)) return { err: err.concat('mysqldump: Character set \'' + cs + '\' is not a compiled character set and is not specified in the \'/usr/share/mysql/charsets/Index.xml\' file').join('\n'), code: 2 };
    const g = {
      dbs, taules, all: !!o.opts['all-databases'], databases: !!(o.opts.databases || o.opts['all-databases']), noData: !!o.opts['no-data'], noCreate: !!o.opts['no-create-info'], where: o.opts.where,
      extended: !(o.opts['skip-extended-insert'] || o.opts['skip-opt']) || !!o.opts['extended-insert'] && !o.opts['skip-extended-insert'], complete: !!o.opts['complete-insert'] && !o.opts['skip-complete-insert'],
      dropTable: !o.opts['skip-add-drop-table'] && !o.opts.compact, dropDb: !!o.opts['add-drop-database'], routines: !!o.opts.routines && !o.opts['skip-routines'], events: !!o.opts.events && !o.opts['skip-events'],
      triggers: !o.opts['skip-triggers'], single: !!o.opts['single-transaction'], cs: cs === 'utf8mb3' ? 'utf8' : cs, comments: !o.opts['skip-comments'], compact: !!o.opts.compact
    };
    const r = genDump(st, g);
    const enc = cs === 'latin1' ? 'latin1' : 'utf8';
    const info = { tipus: 'mysqldump', argv: argv.slice(), opts: Object.assign({}, o.opts), g, usuari: o.opts.user, passEnLinia: typeof o.pass === 'string' && !!o.pass, ok: !r.err };
    if (r.err) { registra(st, info); return { out: r.text, err: err.concat(r.err).join('\n'), code: 2, enc }; }
    if (o.opts['result-file']) { const p = abs(o.opts['result-file'], st.client.cwd); const w = escriuClient(st, p, { text: r.text, enc }, false); if (w) return { err: err.concat('mysqldump: Can\'t create/write to file \'' + o.opts['result-file'] + '\' (OS errno 2 - No such file or directory)').join('\n'), code: 2 }; info.sortida = p; registra(st, info); return { err: err.join('\n') }; }
    info.stdout = true; registra(st, info);
    return { out: r.text, err: err.join('\n'), enc, dumpInfo: info };
  }

  function mysqlClient(st, argv, ctx) {
    const o = parseOpcions(argv, 'mysql');
    const err = [];
    if (o.err) return { err: o.err, code: 7 };
    if (o.opts.help) return { out: 'mysql  Ver ' + VER + ' for Linux on x86_64\nUsage: mysql [OPTIONS] [database]\n(Al laboratori: -u, -p, -h, -e, -B/--batch, -N/--skip-column-names, -t, --default-character-set.)\n' };
    if (o.opts.version) return { out: 'mysql  Ver ' + VER + ' for Linux on x86_64 (Ubuntu)\n' };
    if (typeof o.pass === 'string' && o.pass) err.push(AVIS_PASS('mysql'));
    const pass = o.pass === null ? ctx.password : o.pass;
    const ce = connecta(st, 'mysql', o, pass); if (ce) return { err: err.concat(ce).join('\n'), code: 1 };
    const dbn = o.opts.database || o.pos[0] || null;
    if (dbn && !resolDb(st, dbn)) return { err: err.concat('ERROR 1049 (42000): Unknown database \'' + dbn + '\'').join('\n'), code: 1 };
    const li = o.opts['local-infile'];
    const sctx = { usuari: o.opts.user, db: dbn ? resolDb(st, dbn).nom : null, on: 'mysql', localInfile: li !== undefined && li !== '0' && li !== 'OFF' && li !== 'false', force: !!o.opts.force };
    const batch = !!o.opts.batch || (!o.opts.table && (ctx.redirigit || ctx.enPipe));
    const cap = !o.opts['skip-column-names'];
    if (o.opts.execute !== undefined || ctx.stdin !== undefined) {
      const text = o.opts.execute !== undefined ? o.opts.execute : (ctx.stdin && ctx.stdin.gz ? null : ctx.stdin);
      if (text === null) return { err: err.concat('ERROR: ASCII \'\\0\' while in binary mode... (el fitxer està comprimit: fes servir zcat fitxer.gz | mysql ...)').join('\n'), code: 1 };
      if (o.opts.execute === undefined) { // restauració des d'un fitxer
        const r = restaura(st, text, sctx);
        tancaSessio(st, sctx);
        registra(st, { tipus: 'restaura', db: r.db || sctx.db, err: r.err || null, n: r.n, usuari: o.opts.user, origen: ctx.origen });
        const sort = (r.n && r.n.sortida || []).map(x => batchText(x, cap)).join('');
        if (r.err) return { out: sort, err: err.concat(r.errs || [], r.err).join('\n'), code: 1 };
        if (r.errs && r.errs.length) err.push(...r.errs);
        if (!r.n.taules && !r.n.files && r.n.altres) return { out: sort, err: err.join('\n'), info: 'Script executat: ' + r.n.altres + ' sentència(es)' + (r.db ? ' (base de dades activa: `' + r.db + '`)' : '') + '.' };
        return { out: sort, err: err.join('\n'), info: 'Restaurat a `' + r.db + '`: ' + r.n.taules + ' taules creades, ' + r.n.files + ' files inserides' + (r.n.triggers ? ', ' + r.n.triggers + ' disparador(s)' : '') + (r.n.rutines ? ', ' + r.n.rutines + ' procediment(s)' : '') + (r.n.events ? ', ' + r.n.events + ' esdeveniment(s)' : '') + '.' };
      }
      let out = '';
      const sents = divideixSql(text.endsWith(';') ? text : text + ';');
      for (const { s } of sents) {
        const r = sentencia(st, s, sctx);
        registra(st, { tipus: 'sql', on: 'mysql', sql: s, dbUs: sctx.db, err: r.err || null, files: r.rows ? r.rows.length : null, usuari: o.opts.user, batch, redirigit: !!ctx.redirigit, cap, res: r.rows ? { cols: r.cols, n: r.rows.length } : null });
        if (r.multi) for (const x of r.multi) out += batch ? batchText(x, cap) : (x.rows.length ? taulaText(x) + '\n' : '');
        if (r.err) { tancaSessio(st, sctx); return { out, err: err.concat('ERROR ' + r.err.codi + ' (' + r.err.estat + ') at line 1: ' + r.err.msg).join('\n'), code: 1 }; }
        if (r.rows) out += batch ? batchText(r, cap) : (r.rows.length ? taulaText(r) + '\n' : '');
      }
      tancaSessio(st, sctx);
      return { out, err: err.join('\n') };
    }
    // mode interactiu
    st.mysql = { ctx: sctx, buf: '' };
    return { err: err.join('\n'), out: 'Welcome to the MySQL monitor.  Commands end with ; or \\g.\nYour MySQL connection id is ' + (40 + st.log.length) + '\nServer version: ' + VER + ' MySQL Community Server - GPL\n\nType \'help;\' or \'\\h\' for help. Type \'\\c\' to clear the current input statement.\n', interactiu: true };
  }
  function mysqlLinia(st, line) { // una línia dins de mysql>
    const M = st.mysql;
    const l = line.trim();
    if (!M.buf && /^(exit|quit|\\q)\s*;?$/i.test(l)) { tancaSessio(st, M.ctx); st.mysql = null; return { out: 'Bye\n' }; }
    if (/\\c\s*$/.test(l)) { M.buf = ''; return { out: '' }; }
    let sm;
    if (!M.buf && (sm = l.match(/^(?:source|\\\.)\s+(.+?);?$/i))) { // source fitxer.sql: el llegeix el client (al portàtil)
      const p = abs(sm[1].replace(/^['"]|['"]$/g, ''), st.client.cwd), f = st.client.fs[p];
      if (!f || f.gz) return { out: 'ERROR: \nFailed to open file \'' + sm[1] + '\', error: 2\n' };
      registra(st, { tipus: 'source', path: p, usuari: M.ctx.usuari });
      return mysqlText(st, M, f.text, true);
    }
    let dm;
    if (!M.buf && (dm = l.match(/^(?:DELIMITER|\\d)\s+(\S+)\s*$/i))) { M.delim = dm[1]; return { out: '' }; }
    const delim = M.delim || ';';
    M.buf += (M.buf ? '\n' : '') + line;
    const h = amagaLiterals(M.buf).trimEnd();
    if (!h.endsWith(delim) && !h.endsWith('\\G') && !h.endsWith('\\g')) return { cont: true };
    const vert = /\\G\s*$/.test(M.buf.trimEnd());
    const text = M.buf.replace(/\\[gG]\s*$/, delim); M.buf = '';
    return mysqlText(st, M, text, false, vert, delim);
  }
  function tancaSessio(st, ctx) { const e = root.ExportSim._ext; if (e && e.tanca && ctx && ctx.tx) e.tanca(st, ctx); }
  const nAvisos = r => r.avisos ? ', ' + r.avisos + (r.avisos === 1 ? ' warning' : ' warnings') : '';
  function taulaVertical(res) { // sortida amb \\G
    const w = Math.max(...res.cols.map(c => amplada(c)));
    return res.rows.map((r, i) => '*************************** ' + (i + 1) + '. row ***************************\n' + res.cols.map((c, j) => ' '.repeat(w - amplada(c)) + c + ': ' + (r[j] === null ? 'NULL' : r[j])).join('\n')).join('\n');
  }
  // el client mysql treu els comentaris (-- # /* */) abans d'enviar cada sentència al servidor (com --skip-comments)
  function senseComentaris(x) {
    let out = '', q = null;
    for (let k = 0; k < x.length; k++) {
      const c = x[k];
      if (q) { out += c; if (c === '\\' && q !== '`') { out += x[++k] || ''; continue; } if (c === q) { if (x[k + 1] === q) { out += x[++k]; continue; } q = null; } continue; }
      if (c === '\'' || c === '"' || c === '`') { q = c; out += c; continue; }
      if (c === '#' || (c === '-' && x[k + 1] === '-' && /\s/.test(x[k + 2] || ' '))) { while (k < x.length && x[k] !== '\n') k++; out += '\n'; continue; }
      if (c === '/' && x[k + 1] === '*' && x[k + 2] !== '!') { const j = x.indexOf('*/', k + 2); k = j < 0 ? x.length : j + 1; out += ' '; continue; }
      out += c;
    }
    return out.trim();
  }
  function mysqlText(st, M, text, script, vert, delim) {
    let out = '';
    for (let { s } of divideixSql(text, delim)) {
      if (root.ExportSim._trig) s = senseComentaris(s);
      if (!s) continue;
      const t0 = Date.now();
      const r = sentencia(st, s, M.ctx);
      registra(st, { tipus: 'sql', on: 'mysql', sql: s, dbUs: M.ctx.db, err: r.err || null, files: r.rows ? r.rows.length : null, usuari: M.ctx.usuari, res: r.rows ? { cols: r.cols, n: r.rows.length } : null });
      const temps = ' (' + ((Date.now() - t0) / 1000 + 0.01).toFixed(2) + ' sec)';
      if (r.multi) for (const x of r.multi) out += x.rows.length ? (vert ? taulaVertical(x) : taulaText(x)) + '\n' + x.rows.length + (x.rows.length === 1 ? ' row' : ' rows') + ' in set' + temps + '\n\n' : 'Empty set' + temps + '\n\n'; // CALL: un resultat per cada SELECT
      if (r.err) { out += 'ERROR ' + r.err.codi + ' (' + r.err.estat + ')' + (script ? ' at line ' + 1 : '') + ': ' + r.err.msg + '\n'; continue; }
      if (r.use) { out += 'Database changed\n'; continue; }
      if (r.rows) { out += r.rows.length ? (vert ? taulaVertical(r) : taulaText(r)) + '\n' + r.rows.length + (r.rows.length === 1 ? ' row' : ' rows') + ' in set' + nAvisos(r) + temps + '\n\n' : 'Empty set' + nAvisos(r) + temps + '\n\n'; continue; }
      if (r.afectades !== undefined) out += 'Query OK, ' + r.afectades + (r.afectades === 1 ? ' row' : ' rows') + ' affected' + nAvisos(r) + temps + '\n' + (r.info ? r.info + '\n' : '') + '\n';
    }
    return { out };
  }
  function escriuClient(st, p, f, append) {
    if (!dirsClient(st).has(dirDe(p))) return 'No such file or directory';
    if (dirsClient(st).has(p)) return 'Is a directory';
    if (append && st.client.fs[p] && !f.gz) { st.client.fs[p].text += f.text; return null; }
    st.client.fs[p] = { text: f.text, enc: f.enc || 'utf8', gz: !!f.gz, owner: 'alumne', t: hora().slice(0, 5) };
    registra(st, { tipus: 'fitxer', maq: 'client', path: p, gz: !!f.gz });
    return null;
  }
  const MESOS = ['gen', 'febr', 'març', 'abr', 'maig', 'juny', 'jul', 'ag', 'set', 'oct', 'nov', 'des'];
  function lsLinia(p, f, l) {
    if (!l) return nomDe(p);
    const d = st => { const m = +st.avui.slice(5, 7) - 1; return MESOS[m].padEnd(4) + ' ' + st.avui.slice(8).replace(/^0/, ' ') + ' '; };
    return (f ? '-rw-r--r--' : 'drwxr-xr-x') + ' 1 ' + (f ? f.owner : 'alumne').padEnd(6) + ' ' + (f ? f.owner : 'alumne').padEnd(6) + ' ' + String(f ? midaFitxer(f) : 4096).padStart(7) + ' ' + d(l) + (f ? f.t : '09:00') + ' ' + nomDe(p);
  }
  // executa una línia al terminal. ctx: { password } ; retorna { out, err, cont, demana:'password', interactiu }
  function terminal(st, line, ctx) {
    ctx = ctx || {};
    if (st.mysql) { st.hist.push(line); return mysqlLinia(st, line); }
    if (/\\\s*$/.test(line) && !ctx.complet) return { cont: true };
    const net = line.replace(/\\\n/g, ' ').trim();
    if (!net) return {};
    st.hist.push(net);
    const tk = tokens(net, st); if (tk.err) return { err: 'bash: ' + tk.err };
    const dp = divideixPipeline(tk.t); if (dp.err) return { err: 'bash: ' + dp.err };
    // contrasenya: si algun mysql/mysqldump porta -p sense valor i no en tenim, cal demanar-la
    if (ctx.password === undefined) {
      for (const sq of dp.seqs) for (const c of sq.cmds) if (/^(mysqldump|mysql|mariadb-dump|mariadb)$/.test(c.argv[0] || '')) { const o = parseOpcions(c.argv.slice(1), c.argv[0].replace('mariadb-dump', 'mysqldump').replace(/^mariadb$/, 'mysql')); if (!o.err && o.pass === null) return { demana: 'password', line: net }; }
    }
    let outTotal = '', errTotal = '', code = 0, interactiu = false, info = [];
    for (const sq of dp.seqs) {
      let stdin;
      for (let k = 0; k < sq.cmds.length; k++) {
        const c = sq.cmds[k];
        const r = executaCmd(st, c, stdin, { password: ctx.password, enPipe: k < sq.cmds.length - 1, redirigit: !!c.out, origen: c.inp });
        if (r.err) errTotal += r.err.replace(/\n?$/, '\n');
        if (r.info) info.push(r.info);
        code = r.code || 0;
        if (r.interactiu) interactiu = true;
        let sortida = r.out;
        if (c.out) {
          const p = abs(c.out, st.client.cwd);
          const f = sortida && typeof sortida === 'object' ? sortida : { text: sortida || '', enc: r.enc || 'utf8' };
          const w = escriuClient(st, p, f, c.app);
          if (w) { errTotal += 'bash: ' + c.out + ': ' + (w === 'Is a directory' ? 'Is a directory' : 'No such file or directory') + '\n'; code = 1; }
          sortida = '';
        }
        stdin = sortida;
        if (k === sq.cmds.length - 1 && sortida) outTotal += typeof sortida === 'object' ? '(dades binàries comprimides: redirigeix-les a un fitxer amb > o descomprimeix-les amb zcat)\n' : sortida;
      }
      if (sq.op === '&&' && code !== 0) break;
      if (sq.op === '||' && code === 0) break;
    }
    return { out: outTotal, err: errTotal, interactiu, info: info.join('\n') };
  }
  function llegeixClient(st, p) { return st.client.fs[abs(p, st.client.cwd)]; }
  function executaCmd(st, c, stdin, ctx) {
    let [prog, ...args] = c.argv;
    if (c.inp) { const f = llegeixClient(st, c.inp); if (!f) return { err: 'bash: ' + c.inp + ': No such file or directory', code: 1 }; stdin = f.gz ? { gz: true, text: f.text } : f.text; }
    if (!prog) return { out: stdin || '' };
    if (prog === 'mariadb-dump') prog = 'mysqldump'; if (prog === 'mariadb') prog = 'mysql';
    const cwd = st.client.cwd;
    switch (prog) {
      case 'mysqldump': return mysqldump(st, args, ctx);
      case 'mysql': return mysqlClient(st, args, Object.assign({}, ctx, { stdin: stdin !== undefined && stdin !== '' ? stdin : (c.inp ? '' : undefined) }));
      case 'pwd': return { out: cwd + '\n' };
      case 'whoami': return { out: 'alumne\n' };
      case 'hostname': return { out: CLI + '\n' };
      case 'date': return { out: args[0] === '+%F' ? st.avui + '\n' : new Date().toString() + '\n' };
      case 'echo': return { out: args.join(' ') + '\n' };
      case 'clear': return { clear: true };
      case 'history': return { out: st.hist.map((h, i) => String(i + 1).padStart(5) + '  ' + h).join('\n') + '\n' };
      case 'cd': { const p = abs(args[0] || '~', cwd); if (!esDirClient(st, p)) return { err: 'bash: cd: ' + (args[0] || '') + ': No such file or directory', code: 1 }; st.client.cwd = p; return {}; }
      case 'mkdir': { const p = abs(args.filter(a => !a.startsWith('-'))[0], cwd); if (!args.length) return { err: 'mkdir: missing operand', code: 1 }; st.client.dirs = (st.client.dirs || []).concat(p); return {}; }
      case 'ls': case 'll': {
        const l = prog === 'll' || args.some(a => /^-\w*l/.test(a)); const tots = args.some(a => /^-\w*a/.test(a));
        const tgt = abs(args.filter(a => !a.startsWith('-'))[0] || '.', cwd);
        if (st.client.fs[tgt]) return { out: lsLinia(tgt, st.client.fs[tgt], l ? st : null) + '\n' };
        if (!esDirClient(st, tgt)) return { err: 'ls: cannot access \'' + (args.filter(a => !a.startsWith('-'))[0]) + '\': No such file or directory', code: 2 };
        const fills = new Set();
        Object.keys(st.client.fs).forEach(p => { if (dirDe(p) === tgt) fills.add(p); });
        dirsClient(st).forEach(d => { if (dirDe(d) === tgt && d !== tgt) fills.add(d); });
        const llista = [...fills].filter(p => tots || !nomDe(p).startsWith('.')).sort();
        if (!llista.length) return { out: '' };
        return { out: (l ? 'total ' + llista.length * 4 + '\n' + llista.map(p => lsLinia(p, st.client.fs[p], st)).join('\n') : llista.map(nomDe).join('  ')) + '\n' };
      }
      case 'cat': case 'less': case 'more': case 'head': case 'tail': case 'zcat': case 'grep': case 'wc': {
        let n = 10, files = [], pat = null, comptar = false, ign = false, gzip = prog === 'zcat';
        for (let i = 0; i < args.length; i++) {
          const a = args[i];
          if ((prog === 'head' || prog === 'tail') && a === '-n') { n = +args[++i]; continue; }
          if ((prog === 'head' || prog === 'tail') && /^-n?\d+$/.test(a)) { n = +a.replace(/\D/g, ''); continue; }
          if (prog === 'grep' && a.startsWith('-')) { if (a.includes('c')) comptar = true; if (a.includes('i')) ign = true; continue; }
          if (prog === 'wc' && a.startsWith('-')) continue;
          if (prog === 'grep' && pat === null) { pat = a; continue; }
          files.push(a);
        }
        let text;
        if (files.length) {
          const f = llegeixClient(st, files[0]);
          if (!f) { if (esDirClient(st, abs(files[0], cwd))) return { err: prog + ': ' + files[0] + ': Is a directory', code: 1 }; return { err: prog + ': ' + files[0] + ': No such file or directory', code: 1 }; }
          if (f.gz && !gzip) return { out: '\x1f\x8b\b\0 … (fitxer comprimit amb gzip: per llegir-lo fes servir zcat ' + files[0] + ')\n' };
          if (!f.gz && gzip) return { err: 'gzip: ' + files[0] + ': not in gzip format', code: 1 };
          text = (f.enc === 'utf8bom' ? '\ufeff' : '') + f.text;
          if (f.enc === 'latin1') text = mojibakeLatin1(text);
        } else { if (stdin === undefined) return { err: prog + ': cal indicar un fitxer', code: 1 }; if (stdin && stdin.gz) { if (gzip) text = stdin.text; else return { out: '(dades comprimides)\n' }; } else text = stdin || ''; }
        let L = text.split('\n'); if (L[L.length - 1] === '') L.pop();
        if (prog === 'head') L = L.slice(0, n); if (prog === 'tail') L = L.slice(-n);
        if (prog === 'grep') { const re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), ign ? 'i' : ''); L = L.filter(x => re.test(x)); if (comptar) return { out: L.length + '\n' }; if (!L.length) return { code: 1 }; }
        if (prog === 'wc') return { out: (args.includes('-l') ? String(L.length) : L.length + ' ' + text.split(/\s+/).filter(Boolean).length + ' ' + bytesUtf8(text)) + (files[0] ? ' ' + files[0] : '') + '\n' };
        return { out: L.join('\n') + (L.length ? '\n' : '') };
      }
      case 'gzip': case 'gunzip': {
        const desc = prog === 'gunzip' || args.includes('-d'); const aStdout = args.includes('-c');
        const fs = args.filter(a => !a.startsWith('-'));
        if (!fs.length) { if (stdin === undefined) return { err: 'gzip: compressed data not written to a terminal.', code: 1 }; if (desc) return stdin && stdin.gz ? { out: stdin.text } : { err: 'gzip: stdin: not in gzip format', code: 1 }; return { out: { gz: true, text: typeof stdin === 'string' ? stdin : stdin.text } }; }
        const p = abs(fs[0], cwd), f = st.client.fs[p];
        if (!f) return { err: prog + ': ' + fs[0] + ': No such file or directory', code: 1 };
        if (desc) { if (!f.gz) return { err: 'gzip: ' + fs[0] + ': not in gzip format', code: 1 }; if (aStdout) return { out: f.text }; delete st.client.fs[p]; escriuClient(st, p.replace(/\.gz$/, ''), { text: f.text, enc: 'utf8' }); return {}; }
        if (f.gz) return { err: 'gzip: ' + fs[0] + ' already has .gz suffix -- unchanged', code: 1 };
        if (aStdout) return { out: { gz: true, text: f.text } };
        delete st.client.fs[p]; escriuClient(st, p + '.gz', { text: f.text, gz: true }); return {};
      }
      case 'rm': { const fs = args.filter(a => !a.startsWith('-')); for (const a of fs) { const p = abs(a, cwd); if (!st.client.fs[p]) return { err: 'rm: cannot remove \'' + a + '\': No such file or directory', code: 1 }; if (p === HOME + '/.my.cnf') return { err: 'rm: (laboratori) aquest fitxer de configuració no es pot esborrar', code: 1 }; delete st.client.fs[p]; } return {}; }
      case 'cp': case 'mv': { const fs = args.filter(a => !a.startsWith('-')); if (fs.length < 2) return { err: prog + ': missing file operand', code: 1 }; const a = abs(fs[0], cwd); let b = abs(fs[1], cwd); if (!st.client.fs[a]) return { err: prog + ': cannot stat \'' + fs[0] + '\': No such file or directory', code: 1 }; if (esDirClient(st, b)) b = b + '/' + nomDe(a); const w = escriuClient(st, b, clone(st.client.fs[a])); if (w) return { err: prog + ': cannot create regular file \'' + fs[1] + '\': No such file or directory', code: 1 }; if (prog === 'mv') delete st.client.fs[a]; return {}; }
      case 'ssh': case 'scp': return { err: prog + ': (laboratori) no tens accés al servidor ' + SRV + ' amb ' + prog + '. Els fitxers del servidor els pots veure al panell «Fitxers».', code: 255 };
      case 'sudo': return { err: 'alumne is not in the sudoers file.  This incident will be reported.', code: 1 };
      case 'help': return { out: AJUDA + (root.ExportSim._ajudaExtra || '') };
      case 'mysql_config_editor': return { out: '(laboratori) mysql_config_editor desa les credencials xifrades a ~/.mylogin.cnf. Aquí no està disponible.\n' };
      default: return { err: prog + ': command not found', code: 127 };
    }
  }
  const AJUDA = 'Ordres disponibles al laboratori:\n  mysqldump, mysql            clients de MySQL (el servidor és srv-bd; mira ~/.my.cnf)\n  ls [-l], cd, pwd, mkdir     carpetes i fitxers del portàtil\n  cat, head [-n N], tail, less, grep [-c|-i], wc -l\n  gzip, gunzip, zcat          comprimir i descomprimir\n  cp, mv, rm, date +%F, echo, clear, history\nRedireccions i canonades: >  >>  <  |  &&    Continuació de línia: \\ al final\nUsuaris de MySQL: root (contrasenya root), copies (copies), app (app)\n';
  function mojibakeLatin1(s) { // un fitxer latin1 llegit com a UTF-8: els bytes > 127 no són UTF-8 vàlid
    return s.replace(/[\u0080-\u00ff]/g, '\ufffd');
  }

  /* ---------- MySQL Workbench ---------- */
  // Data Export: cfg { db, taules:[], tipus:'tot'|'dades'|'estructura', rutines, events, triggers, sortida:'carpeta'|'fitxer', path, createSchema, single, dropTable, complete, extended }
  function wbDataExport(st, cfg) {
    const db = resolDb(st, cfg.db);
    if (!db) return { err: 'Selecciona una base de dades.' };
    if (!cfg.taules || !cfg.taules.length) return { err: 'No hi ha cap taula seleccionada per exportar.' };
    const u = st.users[st.wb.usuari];
    const base = { dbs: [db.nom], noData: cfg.tipus === 'estructura', noCreate: cfg.tipus === 'dades', extended: cfg.extended !== false, complete: !!cfg.complete, dropTable: cfg.dropTable !== false, routines: !!cfg.rutines, events: !!cfg.events, triggers: !!cfg.triggers, single: !!cfg.single, cs: 'utf8' };
    const opcions = () => ['--host=' + SRV, '--port=3306', '--default-character-set=utf8', '--user=' + st.wb.usuari, '--protocol=tcp', cfg.single ? '--single-transaction=TRUE' : null, cfg.complete ? '--complete-insert=TRUE' : null, cfg.extended === false ? '--skip-extended-insert' : null, cfg.dropTable === false ? '--skip-add-drop-table' : null, cfg.tipus === 'estructura' ? '--no-data' : null, cfg.tipus === 'dades' ? '--no-create-info=TRUE' : null, cfg.triggers ? null : '--skip-triggers'].filter(Boolean).join(' ');
    const log = [];
    const ara = () => hora();
    log.push(ara() + ' Dumping ' + db.nom + ' (' + (cfg.taules.length === Object.keys(db.taules).length ? 'all tables' : cfg.taules.join(', ')) + ')');
    if (!u.process && !cfg.noTablespaces) { log.push('mysqldump: Error: \'Access denied; you need (at least one of) the PROCESS privilege(s) for this operation\' when trying to dump tablespaces'); log.push('Operation failed with exitcode 2'); registra(st, { tipus: 'wbexport', cfg: clone(cfg), ok: false }); return { log, err: 'L\'exportació ha fallat (mira el registre).' }; }
    const fitxers = [];
    if (cfg.sortida === 'carpeta') {
      const dir = abs(cfg.path || ('~/dumps/Dump' + st.avui.replace(/-/g, '')), HOME);
      st.client.dirs = (st.client.dirs || []).concat(dirDe(dir), dir);
      for (const t of cfg.taules) {
        log.push(ara() + ' Running: mysqldump ' + opcions() + ' "' + db.nom + '" "' + t + '"');
        const r = genDump(st, Object.assign({}, base, { taules: { [db.nom]: [t] }, routines: false, events: false }));
        const p = dir + '/' + db.nom + '_' + t + '.sql'; escriuClient(st, p, { text: r.text }); fitxers.push(p);
      }
      if (cfg.rutines || cfg.events) {
        log.push(ara() + ' Running: mysqldump ' + opcions() + ' --no-data --no-create-info' + (cfg.rutines ? ' --routines' : '') + (cfg.events ? ' --events' : '') + ' "' + db.nom + '"');
        const r = genDump(st, Object.assign({}, base, { taules: { [db.nom]: [] }, databases: undefined, noData: true, noCreate: true, events: !!cfg.events }));
        const p = dir + '/' + db.nom + '_routines.sql'; escriuClient(st, p, { text: r.text }); fitxers.push(p);
      }
    } else {
      const p = abs(cfg.path || ('~/dumps/Dump' + st.avui.replace(/-/g, '') + '.sql'), HOME);
      st.client.dirs = (st.client.dirs || []).concat(dirDe(p));
      const totes = cfg.taules.length === Object.keys(db.taules).length;
      log.push(ara() + ' Running: mysqldump ' + opcions() + (cfg.rutines ? ' --routines' : '') + (cfg.events ? ' --events' : '') + (cfg.createSchema ? ' --databases "' + db.nom + '"' : ' "' + db.nom + '"') + (totes || cfg.createSchema ? '' : ' ' + cfg.taules.map(t => '"' + t + '"').join(' ')));
      const r = genDump(st, Object.assign({}, base, { databases: !!cfg.createSchema, taules: totes ? null : { [db.nom]: cfg.taules } }));
      escriuClient(st, p, { text: r.text }); fitxers.push(p);
    }
    log.push(ara() + ' Export of ' + (cfg.sortida === 'carpeta' ? fitxers.length + ' files to ' + dirDe(fitxers[0]) : fitxers[0]) + ' has finished');
    registra(st, { tipus: 'wbexport', cfg: clone(cfg), ok: true, fitxers });
    return { log, fitxers };
  }
  // Table Data Export Wizard: cfg { db, taula, cols:[], offset, limit, path, format:'csv'|'json', sep, enclose, eol:'LF'|'CRLF'|'CR', capcalera }
  function wbTableExport(st, cfg) {
    const db = resolDb(st, cfg.db), t = db && resolTaula(db, cfg.taula);
    if (!t) return { err: 'Taula desconeguda.' };
    const T = db.taules[t];
    const idx = (cfg.cols && cfg.cols.length ? cfg.cols : T.cols.map(c => c.c)).map(c => T.cols.findIndex(x => x.c === c));
    let rows = filesTaula(db, t).slice(+cfg.offset || 0); if (cfg.limit) rows = rows.slice(0, +cfg.limit);
    const res = { cols: idx.map(i => T.cols[i].c), kinds: idx.map(i => ({ k: T.cols[i].k, s: T.cols[i].s })), rows: rows.map(r => idx.map(i => r[i])) };
    const text = cfg.format === 'json' ? jsonWb(res) : csvWb(res, cfg);
    const p = abs(cfg.path || ('~/' + t + '.' + (cfg.format || 'csv')), HOME);
    const w = escriuClient(st, p, { text }); if (w) return { err: 'No es pot escriure ' + p + ': la carpeta no existeix.' };
    registra(st, { tipus: 'wbtable', cfg: clone(cfg), path: p, files: res.rows.length, cols: res.cols });
    return { path: p, files: res.rows.length };
  }
  function csvWb(res, cfg) {
    const sep = cfg.sep === 'tab' ? '\t' : (cfg.sep || ','), q = cfg.enclose === undefined ? '"' : cfg.enclose, eol = cfg.eol === 'CRLF' ? '\r\n' : cfg.eol === 'CR' ? '\r' : '\n';
    const cel = (v, k) => { if (v === null) return ''; const s = String(v); if (!q) return s; const cal = (k && k.k !== 'int' && k.k !== 'dec' && k.k !== 'real') || s.includes(sep) || s.includes(q) || /[\r\n]/.test(s); return cal ? q + s.split(q).join(q + q) + q : s; };
    return (cfg.capcalera !== false ? res.cols.map(c => cel(c, { k: 'str' })).join(sep) + eol : '') + res.rows.map(r => r.map((v, i) => cel(v, res.kinds[i])).join(sep) + eol).join('');
  }
  function jsonWb(res) {
    const val = (v, k) => v === null ? 'null' : k && (k.k === 'int' || k.k === 'dec' || k.k === 'real') ? String(v) : JSON.stringify(String(v));
    return '[\n' + res.rows.map(r => '\t{\n' + r.map((v, i) => '\t\t' + JSON.stringify(res.cols[i]) + ' : ' + val(v, res.kinds[i])).join(',\n') + '\n\t}').join(',\n') + '\n]\n';
  }
  // Editor SQL de Workbench: executa una o més sentències amb el límit de files
  function wbExecuta(st, text, ctx) {
    ctx = ctx || st.wb;
    ctx.db = ctx.db === undefined ? 'cadena' : ctx.db;
    const sents = divideixSql(text.trim().endsWith(';') ? text : text + ';');
    const sortides = []; let darrer = null;
    for (const { s } of sents) {
      let q = s.trim(); let limitat = false;
      const esSelect = /^\(?\s*SELECT\b/i.test(q) && !/\bINTO\s+(OUTFILE|DUMPFILE)\b/i.test(amagaLiterals(q));
      if (esSelect && ctx.limit && !/\bLIMIT\s+\d+/i.test(amagaLiterals(q).replace(/\([^()]*\)/g, ''))) { q = q.replace(/;?\s*$/, '') + ' LIMIT 0, ' + ctx.limit; limitat = true; }
      const t0 = Date.now();
      const sx = ctx.sessio || (ctx.sessio = { on: 'wb', vars: {} });
      sx.usuari = ctx.usuari; sx.db = ctx.db; sx.localInfile = !!ctx.localInfile; if (sx.safe === undefined) sx.safe = ctx.safe !== false;
      const r = sentencia(st, q, sx);
      ctx.db = sx.db; if (r.use) ctx.db = r.use;
      const dur = ((Date.now() - t0) / 1000 + 0.001).toFixed(3) + ' sec';
      const ent = { sql: q, ok: !r.err, msg: r.err ? 'Error Code: ' + r.err.codi + '. ' + r.err.msg : r.multi ? r.multi[r.multi.length - 1].rows.length + ' row(s) returned' : r.rows ? r.rows.length + ' row(s) returned' : r.use ? '0 row(s) affected' : (r.afectades || 0) + ' row(s) affected' + (r.avisos ? ', ' + r.avisos + ' warning(s):' + (r.llistaAvisos || []).slice(0, 3).map(a => ' ' + a[1] + ' ' + a[2]).join('') + (r.avisos > 3 ? ' …' : '') : '') + (r.info ? ' ' + r.info : ''), dur };
      sortides.push(ent);
      registra(st, { tipus: 'sql', on: 'wb', sql: q, dbUs: ctx.db, err: r.err || null, files: r.rows ? r.rows.length : null, limitat, usuari: ctx.usuari, res: r.rows ? { cols: r.cols, n: r.rows.length } : null, outfile: r.outfile || null });
      if (r.rows) darrer = Object.assign({ sql: q, limitat }, r);
      if (r.multi) darrer = Object.assign({ sql: q, limitat: false, multi: r.multi, actiu: 0 }, r.multi[0]); // CALL: pestanyes Result 1, Result 2…
      if (r.err) break;
    }
    return { sortides, res: darrer };
  }
  // Export recordset to an external file: fmt 'csv'|'csv;'|'tsv'|'json'|'sql'|'html'|'xml'
  function wbRecordset(st, res, fmt, path, taula) {
    if (!res) return { err: 'No hi ha cap resultat per exportar.' };
    let text;
    if (fmt === 'csv' || fmt === 'csv;' || fmt === 'tsv') text = csvWb(res, { sep: fmt === 'csv;' ? ';' : fmt === 'tsv' ? 'tab' : ',', enclose: fmt === 'tsv' ? '' : '"', capcalera: true });
    else if (fmt === 'json') text = jsonWb(res);
    else if (fmt === 'sql') { const t = taula || (amagaLiterals(res.sql || '').match(/\bFROM\s+`?(\w+)`?/i) || [])[1] || 'taula'; text = res.rows.map(r => 'INSERT INTO `' + t + '` (' + res.cols.map(c => '`' + c + '`').join(',') + ') VALUES (' + r.map((v, i) => litDump(v, res.kinds[i] && res.kinds[i].k)).join(',') + ');\n').join(''); }
    else if (fmt === 'html') text = '<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>Resultat</title></head><body>\n<table border="1">\n<tr>' + res.cols.map(c => '<th>' + c + '</th>').join('') + '</tr>\n' + res.rows.map(r => '<tr>' + r.map(v => '<td>' + (v === null ? 'NULL' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;')) + '</td>').join('') + '</tr>\n').join('') + '</table>\n</body></html>\n';
    else if (fmt === 'xml') text = '<?xml version="1.0" encoding="UTF-8"?>\n<resultset>\n' + res.rows.map(r => '  <row>\n' + r.map((v, i) => '    <field name="' + res.cols[i] + '"' + (v === null ? ' xsi:nil="true" />' : '>' + String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</field>')).join('\n') + '\n  </row>\n').join('') + '</resultset>\n';
    else return { err: 'Format desconegut' };
    const p = abs(path || ('~/resultat.' + (fmt === 'csv;' ? 'csv' : fmt)), HOME);
    const w = escriuClient(st, p, { text }); if (w) return { err: 'No es pot escriure ' + p + ': la carpeta no existeix.' };
    registra(st, { tipus: 'recordset', fmt, path: p, files: res.rows.length, limitat: !!res.limitat, sql: res.sql, cols: res.cols });
    return { path: p };
  }

  /* ---------- consultes per als validadors ---------- */
  const fitxerClient = (st, p) => st.client.fs[abs(p, HOME)] || null;
  const fitxerServidor = (st, p) => st.server.fs[p] || null;
  const darrer = (st, f) => { for (let i = st.log.length - 1; i >= 0; i--) if (f(st.log[i])) return st.log[i]; return null; };
  function analitzaDump(text) { // què conté un fitxer SQL de mysqldump
    const t = text || '';
    const ins = t.match(/^INSERT INTO `(\w+)`/gm) || [];
    const files = {}; (t.match(/^INSERT INTO `(\w+)`[^\n]*$/gm) || []).forEach(l => { const n = l.match(/^INSERT INTO `(\w+)`/)[1]; files[n] = (files[n] || 0) + parseValors(l.replace(/^INSERT INTO `\w+`(?:\s*\([^)]*\))?\s*VALUES\s*/, '')).length; });
    return {
      esDump: /^-- MySQL dump/m.test(t) || /CREATE TABLE|INSERT INTO/.test(t),
      creaDb: (t.match(/^CREATE DATABASE [^`]*`(\w+)`/gm) || []).map(x => x.match(/`(\w+)`/)[1]),
      use: /^USE `/m.test(t),
      taules: (t.match(/^CREATE TABLE `(\w+)`/gm) || []).map(x => x.match(/`(\w+)`/)[1]),
      dadesDe: [...new Set(ins.map(x => x.match(/`(\w+)`/)[1]))], files,
      dropTable: /^DROP TABLE IF EXISTS/m.test(t), lock: /^LOCK TABLES/m.test(t),
      extended: ins.length > 0 && Object.keys(files).every(k => (t.match(new RegExp('^INSERT INTO `' + k + '`', 'gm')) || []).length < files[k] || files[k] === 1),
      complete: /^INSERT INTO `\w+` \(`/m.test(t), triggers: /TRIGGER `/.test(t), rutines: /(PROCEDURE|FUNCTION) `/.test(t) && /CREATE DEFINER/.test(t), events: /EVENT `\w+` ON SCHEDULE/.test(t),
      setNames: (t.match(/SET NAMES (\w+)/) || [])[1] || null, where: (t.match(/^-- WHERE:\s+(.*)$/m) || [])[1] || null
    };
  }
  // separa un fitxer de text (CSV, TSV) segons el format real que té
  function liniesDe(f) { const t = f ? f.text : ''; return t.split(/\r?\n/).filter((x, i, a) => !(i === a.length - 1 && x === '')); }

  root.ExportSim = { prepara, llest, nouEstat, terminal, sentencia, wbExecuta, wbDataExport, wbTableExport, wbRecordset, genDump, analitzaDump, fitxerClient, fitxerServidor, darrer, liniesDe, abs, midaFitxer, taulaText, batchText, textOutfile, extreuOutfile, mojibakeLatin1, HOME, SRV, CLI, SECURE, AJUDA, VER, resolDb, dirsClient, nomDe, dirDe, avuiISO };
  root.ExportSim._ = { parseCreate, creaTaula, insereix, filesTaula, formataCol, nFiles, resolTaula, registra, amagaLiterals, preparaSqlite, decimalsEnText, llegeixLit, divideixSql, tipusResultat, formata, taulaSimple, errSqlite, createText, genCreate, tipusCol, trossos, restaura, nouDb, hora, DIRS_SERVER, escriuClient, jsonMysql, sqliteTipus, ordrePk, errNoDb, taulesFrom, kindExpr, posNivell0, itemsSelect };
})(typeof self !== 'undefined' ? self : this);
