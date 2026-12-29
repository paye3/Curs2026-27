/* Triggers al laboratori (Tema 7 · 7.3): CREATE/DROP TRIGGER, SHOW TRIGGERS, SHOW CREATE TRIGGER, information_schema.TRIGGERS,
 * i un intèrpret de programes emmagatzemats (BEGIN … END, DECLARE, SET, IF, CASE, WHILE, REPEAT, LOOP, LEAVE, ITERATE,
 * SIGNAL, SELECT … INTO i sentències SQL) que s'executa fila a fila des del motor d'importació (sim-import.js):
 * BEFORE/AFTER de INSERT, UPDATE i DELETE, també amb INSERT … SELECT, LOAD DATA, REPLACE i ON DUPLICATE KEY UPDATE.
 * Errors i missatges contrastats amb MySQL 8.0 real (test/trig_cmp.py). Va després de sim.js, sim-import.js i sim-vistes.js. */
(function (root) {
  'use strict';
  const S = root.ExportSim, _ = S && S._;
  if (!S || !_ || !S._ext || !S.imp) throw new Error('sim-triggers.js necessita sim.js i sim-import.js');
  const PREV = S._ext, I = S.imp, ErrMy = I.ErrMy;
  const E = (codi, estat, msg) => new ErrMy(codi, estat, msg);
  const amaga = _.amagaLiterals, CLI = S.CLI;
  const low = x => String(x).toLowerCase();
  const qn = x => '`' + String(x).replace(/`/g, '``') + '`';
  const SQL_MODE = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';
  const ESTATS = { 1292: '22007', 1366: 'HY000', 1265: '01000', 1406: '22001', 1264: '22003', 1048: '23000', 1062: '23000', 1452: '23000', 1451: '23000' };
  const sintaxi = (near, linia) => E(1064, '42000', 'You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near \'' + String(near).slice(0, 80) + '\' at line ' + (linia || 1));
  let nTid = 0;

  /* ================= lèxic ================= */
  function lex(src) {
    const T = []; let i = 0; const n = src.length;
    while (i < n) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '#' || (c === '-' && src[i + 1] === '-' && (i + 2 >= n || /\s/.test(src[i + 2])))) { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }
      if (c === '\'' || c === '"') {
        let j = i + 1;
        while (j < n) { if (src[j] === '\\') { j += 2; continue; } if (src[j] === c) { if (src[j + 1] === c) { j += 2; continue; } break; } j++; }
        T.push({ k: 's', a: i, b: Math.min(j + 1, n) }); i = j + 1; continue;
      }
      if (c === '`') {
        let j = i + 1, v = '';
        while (j < n) { if (src[j] === '`') { if (src[j + 1] === '`') { v += '`'; j += 2; continue; } break; } v += src[j]; j++; }
        T.push({ k: 'w', q: true, v, u: v.toUpperCase(), a: i, b: Math.min(j + 1, n) }); i = j + 1; continue;
      }
      if (c === '@') {
        let j = i + 1; if (src[j] === '@') j++;
        if (src[j] === '`' || src[j] === '\'' || src[j] === '"') { const q = src[j]; const k = src.indexOf(q, j + 1); j = k < 0 ? n : k + 1; }
        else while (j < n && /[\w$.\u0080-\uffff]/.test(src[j])) j++;
        T.push({ k: '@', v: src.slice(i, j), a: i, b: j }); i = j; continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        const m = src.slice(i).match(/^(\d*\.?\d+(?:[eE][+-]?\d+)?|\d+\.)/);
        T.push({ k: 'n', v: m[0], a: i, b: i + m[0].length }); i += m[0].length; continue;
      }
      if (/[A-Za-z_$\u0080-\uffff]/.test(c)) {
        let j = i + 1; while (j < n && /[\w$\u0080-\uffff]/.test(src[j])) j++;
        const v = src.slice(i, j); T.push({ k: 'w', v, u: v.toUpperCase(), a: i, b: j }); i = j; continue;
      }
      const op = ['<=>', '->>'].find(o => src.startsWith(o, i)) || ['<=', '>=', '<>', '!=', ':=', '||', '&&', '->', '<<', '>>'].find(o => src.startsWith(o, i)) || c;
      T.push({ k: 'p', v: op, a: i, b: i + op.length }); i += op.length;
    }
    return T;
  }

  /* ================= sintàctic ================= */
  // nodes: bloc, decl, set, if, case, while, repeat, loop, leave, iterate, signal, sql, nul
  const PARAULES_FI = new Set(['END', 'ELSE', 'ELSEIF', 'WHEN', 'UNTIL']);
  const ATURA_EXPR = new Set(['END', 'ELSE', 'ELSEIF', 'WHEN', 'UNTIL', 'THEN', 'DO']);
  function parser(src, base) {
    const tk = lex(src);
    let i = 0;
    const liniaDe = pos => (base.text.slice(0, base.off + pos).match(/\n/g) || []).length + 1;
    const errAt = k => { const t = tk[k]; if (!t) return sintaxi('', liniaDe(src.length)); return sintaxi(src.slice(t.a).replace(/\s+$/, ''), liniaDe(t.a)); };
    const esW = (k, u) => tk[k] && tk[k].k === 'w' && !tk[k].q && (u === undefined ? true : (Array.isArray(u) ? u.includes(tk[k].u) : tk[k].u === u));
    const esP = (k, v) => tk[k] && tk[k].k === 'p' && tk[k].v === v;
    const espera = u => { if (!esW(i, u)) throw errAt(i); i++; };
    const esperaP = v => { if (!esP(i, v)) throw errAt(i); i++; };
    // rang d'una expressió: fins a un token aturador al nivell 0 (parèntesis i CASE … END)
    function expr(atura) {
      const a = i; let d = 0, cs = 0;
      while (i < tk.length) {
        const t = tk[i];
        if (d === 0 && cs === 0 && (atura(i) || (esW(i) && ATURA_EXPR.has(t.u)))) break;
        if (t.k === 'p' && t.v === '(') d++;
        else if (t.k === 'p' && t.v === ')') { if (!d) break; d--; }
        else if (esW(i, 'CASE')) cs++;
        else if (esW(i, 'END') && cs) cs--;
        i++;
      }
      if (i === a) throw errAt(i);
      return { a, b: i };
    }
    const fiSent = k => esP(k, ';');
    function etiqueta() { if (tk[i] && tk[i].k === 'w' && esP(i + 1, ':') && esW(i + 2, ['BEGIN', 'LOOP', 'WHILE', 'REPEAT'])) { const l = tk[i].v; i += 2; return l; } return null; }
    function etiquetaFi(l) { if (tk[i] && tk[i].k === 'w' && !esP(i, ';') && !(esW(i) && PARAULES_FI.has(tk[i].u))) { const v = tk[i].v; if (!l || low(v) !== low(l)) throw E(1310, '42000', 'End-label ' + v + ' without match'); i++; } }
    function llista(atura) { // sentències separades per ; fins a una paraula final
      const out = [];
      while (i < tk.length && !atura()) { out.push(sentencia()); if (!fiSent(i)) throw errAt(i); i++; }
      return out;
    }
    function sentencia() {
      const ini = i;
      const label = etiqueta();
      if (esW(i, 'BEGIN')) {
        i++;
        const n = { t: 'bloc', label, decls: [], cos: [], ini };
        let ambCos = false;
        while (i < tk.length && !esW(i, 'END')) {
          if (esW(i, 'DECLARE')) {
            if (ambCos) throw errAt(i);
            n.decls.push(declare());
          } else { ambCos = true; n.cos.push(sentencia()); }
          if (!fiSent(i)) throw errAt(i);
          i++;
        }
        espera('END'); etiquetaFi(label);
        return n;
      }
      if (esW(i, 'LOOP')) { i++; const cos = llista(() => esW(i, 'END')); espera('END'); espera('LOOP'); etiquetaFi(label); return { t: 'loop', label, cos, ini }; }
      if (esW(i, 'WHILE')) { i++; const c = expr(k => esW(k, 'DO')); espera('DO'); const cos = llista(() => esW(i, 'END')); espera('END'); espera('WHILE'); etiquetaFi(label); return { t: 'while', label, c, cos, ini }; }
      if (esW(i, 'REPEAT')) { i++; const cos = llista(() => esW(i, 'UNTIL')); espera('UNTIL'); const c = expr(k => esW(k, 'END')); espera('END'); espera('REPEAT'); etiquetaFi(label); return { t: 'repeat', label, c, cos, ini }; }
      if (label) throw errAt(i);
      if (esW(i, 'DECLARE')) throw errAt(i);
      if (esW(i, 'IF')) {
        i++; const n = { t: 'if', branques: [], sino: null, ini };
        let c = expr(k => esW(k, 'THEN')); espera('THEN');
        n.branques.push({ c, cos: llista(() => esW(i, ['ELSEIF', 'ELSE', 'END'])) });
        while (esW(i, 'ELSEIF')) { i++; c = expr(k => esW(k, 'THEN')); espera('THEN'); n.branques.push({ c, cos: llista(() => esW(i, ['ELSEIF', 'ELSE', 'END'])) }); }
        if (esW(i, 'ELSE')) { i++; n.sino = llista(() => esW(i, 'END')); }
        espera('END'); espera('IF');
        return n;
      }
      if (esW(i, 'CASE')) {
        i++; const n = { t: 'case', op: null, whens: [], sino: null, ini };
        if (!esW(i, 'WHEN')) n.op = expr(k => esW(k, 'WHEN'));
        while (esW(i, 'WHEN')) { i++; const c = expr(k => esW(k, 'THEN')); espera('THEN'); n.whens.push({ c, cos: llista(() => esW(i, ['WHEN', 'ELSE', 'END'])) }); }
        if (!n.whens.length) throw errAt(i);
        if (esW(i, 'ELSE')) { i++; n.sino = llista(() => esW(i, 'END')); }
        espera('END'); espera('CASE');
        return n;
      }
      if (esW(i, ['LEAVE', 'ITERATE'])) { const t = tk[i].u === 'LEAVE' ? 'leave' : 'iterate'; i++; if (!tk[i] || tk[i].k !== 'w') throw errAt(i); const l = tk[i].v; i++; return { t, label: l, ini }; }
      if (esW(i, 'SET') && !esW(i + 1, ['TRANSACTION', 'PASSWORD', 'ROLE', 'NAMES', 'CHARACTER'])) return setN();
      if (esW(i, 'SIGNAL')) return signal();
      if (esW(i, 'RESIGNAL')) { const a = i; expr(fiSent); return { t: 'resignal', ini: a }; }
      if (esW(i, 'RETURN')) throw E(1313, '42000', 'RETURN is only allowed in a FUNCTION');
      // sentència SQL fins al ;
      const r = expr(k => fiSent(k) || (esW(k) && PARAULES_FI.has(tk[k].u) && !esW(k, 'END') && false));
      return classifica(r);
    }
    function declare() {
      const ini = i; i++;
      if (esW(i + 1, ['CONDITION', 'CURSOR']) || esW(i, ['CONTINUE', 'EXIT', 'UNDO'])) throw E(1235, '42000', 'This version of MySQL doesn\'t yet support \'DECLARE ' + tk[i].v.toUpperCase() + ' ' + (tk[i + 1] ? tk[i + 1].v.toUpperCase() : '') + '\' (laboratori: als triggers només variables)');
      const noms = [];
      for (;;) { if (!tk[i] || tk[i].k !== 'w') throw errAt(i); noms.push(tk[i].v); i++; if (esP(i, ',')) { i++; continue; } break; }
      const tA = i; while (i < tk.length && !fiSent(i) && !esW(i, 'DEFAULT')) i++;
      if (i === tA) throw errAt(i);
      const tipus = src.slice(tk[tA].a, tk[i - 1].b);
      const tc = _.tipusCol(tipus.replace(/\s+(CHARACTER\s+SET|CHARSET|COLLATE)\s+\S+/gi, ''));
      if (!tc) throw errAt(tA);
      let def = null;
      if (esW(i, 'DEFAULT')) { i++; def = expr(fiSent); }
      return { t: 'decl', noms, tipus, tc, def, ini };
    }
    function setN() {
      const ini = i; i++;
      const assigns = [];
      for (;;) {
        let dest;
        if (esW(i, ['NEW', 'OLD']) && esP(i + 1, '.') && tk[i + 2] && tk[i + 2].k === 'w') { dest = { k: low(tk[i].u), nom: tk[i + 2].v, tok: i }; i += 3; }
        else if (tk[i] && tk[i].k === '@') { dest = { k: /^@@/.test(tk[i].v) ? 'sys' : 'user', nom: tk[i].v, tok: i }; i++; }
        else if (esW(i, ['GLOBAL', 'SESSION', 'LOCAL', 'PERSIST']) && tk[i + 1] && tk[i + 1].k === 'w') { dest = { k: 'sys', nom: tk[i + 1].v, tok: i }; i += 2; }
        else if (tk[i] && tk[i].k === 'w') { dest = { k: 'local', nom: tk[i].v, tok: i }; i++; }
        else throw errAt(i);
        if (!esP(i, '=') && !esP(i, ':=')) throw errAt(i);
        i++;
        const e = expr(k => fiSent(k) || esP(k, ','));
        assigns.push({ dest, e });
        if (esP(i, ',')) { i++; continue; }
        break;
      }
      return { t: 'set', assigns, ini };
    }
    function simple() { // valor simple de SIGNAL: literal, variable local o @variable
      const t = tk[i]; if (!t) throw errAt(i);
      if (t.k === 's' || t.k === 'n' || t.k === '@' || (t.k === 'w' && !['NULL'].includes(t.u))) { i++; if (tk[i] && !esP(i, ',') && !fiSent(i)) throw errAt(i); return t; }
      throw errAt(i);
    }
    function signal() {
      const ini = i; i++;
      const n = { t: 'signal', estat: null, items: {}, ini };
      if (esW(i, 'SQLSTATE')) { i++; if (esW(i, 'VALUE')) i++; if (!tk[i] || tk[i].k !== 's') throw errAt(i); n.estat = I.valSql(_.llegeixLit(src.slice(tk[i].a, tk[i].b), 0)[0]); i++; }
      else throw E(1319, '42000', 'Undefined CONDITION: ' + (tk[i] ? tk[i].v : ''));
      if (esW(i, 'SET')) {
        i++;
        for (;;) {
          if (!esW(i, ['MESSAGE_TEXT', 'MYSQL_ERRNO', 'CLASS_ORIGIN', 'SUBCLASS_ORIGIN', 'CONSTRAINT_CATALOG', 'CONSTRAINT_SCHEMA', 'CONSTRAINT_NAME', 'CATALOG_NAME', 'SCHEMA_NAME', 'TABLE_NAME', 'COLUMN_NAME', 'CURSOR_NAME'])) throw errAt(i);
          const nom = tk[i].u; i++;
          if (n.items[nom]) throw E(1641, '42000', 'Duplicate condition information item \'' + nom + '\'');
          esperaP('=');
          n.items[nom] = simple();
          if (esP(i, ',')) { i++; continue; }
          break;
        }
      }
      return n;
    }
    function classifica(r) {
      const p = tk[r.a], u = p.k === 'w' && !p.q ? p.u : '';
      const n = { t: 'sql', r, ini: r.a, cap: u };
      if (u === 'SELECT' || u === 'WITH' || (p.k === 'p' && p.v === '(')) {
        // SELECT … INTO
        let d = 0, into = -1;
        for (let k = r.a; k < r.b; k++) { const t = tk[k]; if (t.k === 'p' && t.v === '(') d++; else if (t.k === 'p' && t.v === ')') d--; else if (!d && esW(k, 'INTO') && !esW(k + 1, ['OUTFILE', 'DUMPFILE'])) { into = k; break; } }
        if (into < 0) throw E(1415, '0A000', 'Not allowed to return a result set from a trigger');
        const vars = []; let k = into + 1;
        for (;;) { const t = tk[k]; if (!t || (t.k !== 'w' && t.k !== '@')) throw errAt(k); vars.push(t); k++; if (esP(k, ',')) { k++; continue; } break; }
        n.t = 'selinto'; n.into = { a: into, b: k }; n.vars = vars;
        return n;
      }
      if (['INSERT', 'REPLACE', 'UPDATE', 'DELETE', 'DO'].includes(u)) return n;
      if (u === 'CALL') { n.t = 'call'; return n; }
      if (['COMMIT', 'ROLLBACK', 'START', 'SAVEPOINT', 'RELEASE', 'LOCK', 'UNLOCK', 'CREATE', 'ALTER', 'DROP', 'TRUNCATE', 'RENAME', 'GRANT', 'REVOKE', 'FLUSH', 'ANALYZE', 'OPTIMIZE', 'REPAIR', 'XA'].includes(u)) throw E(1422, 'HY000', 'Explicit or implicit commit is not allowed in stored function or trigger.');
      if (['PREPARE', 'EXECUTE', 'DEALLOCATE'].includes(u)) throw E(1336, '0A000', 'Dynamic SQL is not allowed in stored function or trigger');
      if (['SHOW', 'DESCRIBE', 'DESC', 'EXPLAIN', 'CHECK', 'CHECKSUM', 'TABLE', 'VALUES', 'HELP'].includes(u)) throw E(1415, '0A000', 'Not allowed to return a result set from a trigger');
      if (u === 'LOAD') throw E(1314, '0A000', 'LOAD DATA is not allowed in stored procedures');
      if (u === 'USE') throw E(1314, '0A000', 'USE is not allowed in stored procedures');
      throw errAt(r.a);
    }
    const prog = sentencia();
    // el client mysql envia diverses sentències separades per ; (multi-statements): el trigger acaba aquí
    if (i < tk.length && esP(i, ';') && base.multi) return { prog, tk, resta: src.slice(tk[i].b).trim(), fi: tk[i].a };
    if (i < tk.length) throw errAt(i);
    return { prog, tk };
  }

  /* ================= emmagatzematge ================= */
  const triggersDe = db => db.triggers || (db.triggers = []);
  function taulaDeTr(db, tr) { // nom actual de la taula del trigger (segueix RENAME i ALTER), o null si s'ha esborrat
    if (db.taules[tr.taula] && db.taules[tr.taula].__tid === tr.tid) return tr.taula;
    const k = Object.keys(db.taules).find(x => db.taules[x].__tid === tr.tid);
    return k || null;
  }
  const ORD_EV = { INSERT: 0, UPDATE: 1, DELETE: 2 }, ORD_MO = { BEFORE: 0, AFTER: 1 };
  function sincronitza(db) {
    const L = triggersDe(db); if (!L.length && !db.__trigTaules) return;
    const toques = new Set(db.__trigTaules || []);
    for (let k = L.length - 1; k >= 0; k--) { const t = taulaDeTr(db, L[k]); if (!t) { L.splice(k, 1); continue; } if (t !== L[k].taula) { toques.add(L[k].taula); L[k].taula = t; } toques.add(t); }
    // text de mysqldump de cada taula amb triggers
    for (const t of toques) { const T = db.taules[t]; if (!T || !T.__tid) continue; T.trigger = textDump(db, t); }
    db.__trigTaules = [...new Set(L.map(x => x.taula))];
  }
  const ordenats = (db, t) => triggersDe(db).filter(x => taulaDeTr(db, x) === t).sort((a, b) => ORD_EV[a.event] - ORD_EV[b.event] || ORD_MO[a.moment] - ORD_MO[b.moment] || a.ordre - b.ordre);
  function renumera(db) { // ordre d'acció dins de cada (taula, esdeveniment, moment)
    const grups = {}; triggersDe(db).forEach(x => { const k = x.tid + x.event + x.moment; (grups[k] = grups[k] || []).push(x); });
    Object.values(grups).forEach(g => g.sort((a, b) => a.ordre - b.ordre).forEach((x, k) => { x.ordre = k + 1; }));
  }
  function textDump(db, t) {
    return ordenats(db, t).map(x => '/*!50003 SET @saved_cs_client      = @@character_set_client */ ;\n/*!50003 SET @saved_cs_results     = @@character_set_results */ ;\n/*!50003 SET @saved_col_connection = @@collation_connection */ ;\n/*!50003 SET character_set_client  = utf8mb4 */ ;\n/*!50003 SET character_set_results = utf8mb4 */ ;\n/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;\n/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;\n/*!50003 SET sql_mode              = \'' + x.sqlMode + '\' */ ;\nDELIMITER ;;\n' +
      '/*!50003 CREATE*/ /*!50017 DEFINER=' + qn(x.definer.u) + '@' + qn(x.definer.h) + '*/ /*!50003 TRIGGER ' + qn(x.nom) + ' ' + x.moment + ' ' + x.event + ' ON ' + qn(x.taula) + ' FOR EACH ROW ' + x.cos + ' */;;\nDELIMITER ;\n/*!50003 SET sql_mode              = @saved_sql_mode */ ;\n/*!50003 SET character_set_client  = @saved_cs_client */ ;\n/*!50003 SET character_set_results = @saved_cs_results */ ;\n/*!50003 SET collation_connection  = @saved_col_connection */ ;').join('\n');
  }
  const trobaTr = (db, nom) => triggersDe(db).find(x => low(x.nom) === low(nom) && taulaDeTr(db, x));
  function dbDe(st, ctx, q) { const d = S.resolDb(st, q || ctx.db); if (!d) { if (q) throw E(1049, '42000', 'Unknown database \'' + q + '\''); throw E(1046, '3D000', 'No database selected'); } return d; }
  const limitat = (st, u) => !!(st.users[u] && st.users[u].creat);
  const teTrigger = (st, ctx, db, t) => !limitat(st, ctx.usuari) || (S.vistes && S.vistes.teGrant ? S.vistes.teGrant(st, ctx.usuari, db.nom, t, 'TRIGGER') : false);

  /* ================= CREATE TRIGGER ================= */
  const RE_ID = '(?:`(?:[^`]|``)+`|[\\w$\\u0080-\\uffff]+)';
  const unq = x => { x = String(x).trim(); return /^`/.test(x) ? x.slice(1, -1).replace(/``/g, '`') : x; };
  function createTrigger(st, s, ctx, av) {
    const h = amaga(s);
    const re = new RegExp('^CREATE\\s+(?:DEFINER\\s*=\\s*(CURRENT_USER(?:\\s*\\(\\s*\\))?|(?:\'[^\']*\'|' + RE_ID + ')(?:\\s*@\\s*(?:\'[^\']*\'|`[^`]*`|[\\w.%-]+))?)\\s+)?TRIGGER\\s+(IF\\s+NOT\\s+EXISTS\\s+)?(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s+(BEFORE|AFTER)\\s+(INSERT|UPDATE|DELETE)\\s+ON\\s+(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s+FOR\\s+EACH\\s+ROW\\s+(?:(FOLLOWS|PRECEDES)\\s+(' + RE_ID + ')\\s+)?', 'i');
    const m = h.match(re);
    if (!m) {
      const m2 = h.match(new RegExp('^CREATE\\s+(?:DEFINER\\s*=\\s*\\S+\\s+)?TRIGGER\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(?:' + RE_ID + '\\s*\\.\\s*)?' + RE_ID + '\\s+', 'i'));
      const p = m2 ? m2[0].length : 0; throw sintaxi(s.slice(p).trim(), (s.slice(0, p).match(/\n/g) || []).length + 1);
    }
    let cos = s.slice(m[0].length).trim();
    if (!cos) throw sintaxi('', (s.match(/\n/g) || []).length + 1);
    const nom = unq(m[4]), moment = m[5].toUpperCase(), event = m[6].toUpperCase();
    // anàlisi del cos (errors de sintaxi i de context, com fa MySQL en crear-lo)
    let P = parser(cos, { text: s, off: m[0].length, multi: ctx.on === 'mysql' });
    if (P.resta !== undefined) { const resta = P.resta; cos = cos.slice(0, P.fi).trim(); P = parser(cos, { text: s, off: m[0].length }); ctx.__resta = resta; }
    const refs = valida(P, { moment, event });
    // taula
    const db = dbDe(st, ctx, m[7] ? unq(m[7]) : (m[3] ? unq(m[3]) : null));
    if (m[3] && low(unq(m[3])) !== low(db.nom)) throw E(1435, 'HY000', 'Trigger in wrong schema');
    const tn = unq(m[8]);
    const t = _.resolTaula(db, tn);
    if (!t) { if (S.vistes && S.vistes.vistaDe && S.vistes.vistaDe(db, tn)) throw E(1347, 'HY000', '\'' + db.nom + '.' + S.vistes.vistaDe(db, tn).nom + '\' is not BASE TABLE'); throw E(1146, '42S02', 'Table \'' + db.nom + '.' + tn + '\' doesn\'t exist'); }
    sincronitza(db);
    const ja = trobaTr(db, nom);
    if (ja) { if (m[2]) { av.push(['Note', 4099, 'Trigger \'' + ja.nom + '\' already exists on the table \'' + db.nom + '\'.\'' + ja.taula + '\'.']); return { afectades: 0 }; } throw E(1359, 'HY000', 'Trigger already exists'); }
    if (!teTrigger(st, ctx, db, t)) throw E(1142, '42000', 'TRIGGER command denied to user \'' + ctx.usuari + '\'@\'' + CLI + '\' for table \'' + t + '\'');
    const T = db.taules[t];
    // columnes de NEW i OLD
    for (const r of refs) if (!T.cols.some(c => low(c.c) === low(r.col))) throw E(1054, '42S22', 'Unknown column \'' + r.col + '\' in \'' + r.k.toUpperCase() + '\'');
    // FOLLOWS / PRECEDES
    const germans = triggersDe(db).filter(x => taulaDeTr(db, x) === t && x.event === event && x.moment === moment);
    let ordre = germans.length + 1;
    if (m[9]) {
      const ref = germans.find(x => low(x.nom) === low(unq(m[10])));
      if (!ref) throw E(3011, 'HY000', 'Referenced trigger \'' + unq(m[10]) + '\' for the given action time and event type does not exist.');
      const pos = /FOLLOWS/i.test(m[9]) ? ref.ordre + 1 : ref.ordre;
      germans.forEach(x => { if (x.ordre >= pos) x.ordre++; });
      ordre = pos;
    }
    if (!T.__tid) T.__tid = 'T' + (++nTid) + '_' + Math.random().toString(36).slice(2, 8);
    let definer = { u: ctx.usuariReal || ctx.usuari, h: '%' };
    if (m[1] && !/^CURRENT_USER/i.test(m[1])) { const dm = s.slice(h.indexOf(m[1]), h.indexOf(m[1]) + m[1].length).match(/^(?:'([^']*)'|`([^`]*)`|([\w$]+))(?:\s*@\s*(?:'([^']*)'|`([^`]*)`|([\w.%-]+)))?$/); if (dm) definer = { u: dm[1] || dm[2] || dm[3], h: dm[4] || dm[5] || dm[6] || '%' }; }
    const tr = { nom, taula: t, tid: T.__tid, moment, event, ordre, cos, prog: P.prog, tk: P.tk, refs, definer, sqlMode: SQL_MODE, creat: (st.avui || S.avuiISO()) + ' ' + _.hora() + '.' + String(Math.floor(Math.random() * 90) + 10) };
    triggersDe(db).push(tr);
    renumera(db);
    db.__trigTaules = [...new Set((db.__trigTaules || []).concat([t]))];
    sincronitza(db);
    _.registra(st, { tipus: 'trigger', accio: 'create', db: db.nom, nom, taula: t, moment, event, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }
  // comprovacions de context del cos: OLD/NEW, assignacions, variables, etiquetes
  function valida(P, o) {
    const tk = P.tk, refs = [];
    const esW = (k, u) => tk[k] && tk[k].k === 'w' && !tk[k].q && tk[k].u === u;
    function rang(r) {
      for (let k = r.a; k < r.b; k++) {
        if ((esW(k, 'NEW') || esW(k, 'OLD')) && tk[k + 1] && tk[k + 1].k === 'p' && tk[k + 1].v === '.' && tk[k + 2] && tk[k + 2].k === 'w' && !(tk[k - 1] && tk[k - 1].k === 'p' && tk[k - 1].v === '.')) {
          const nw = tk[k].u;
          if (nw === 'OLD' && o.event === 'INSERT') throw E(1363, 'HY000', 'There is no OLD row in on INSERT trigger');
          if (nw === 'NEW' && o.event === 'DELETE') throw E(1363, 'HY000', 'There is no NEW row in on DELETE trigger');
          refs.push({ k: low(nw), col: tk[k + 2].v });
        }
      }
    }
    function nodes(L, scope, labels) { L.forEach(n => node(n, scope, labels)); }
    function node(n, scope, labels) {
      switch (n.t) {
        case 'bloc': {
          const sc = { pare: scope, noms: new Set() };
          const lb = n.label ? labels.concat([{ l: n.label, bucle: false }]) : labels;
          n.decls.forEach(d => { if (d.def) rang(d.def); d.noms.forEach(x => { if (sc.noms.has(low(x))) throw E(1331, '42000', 'Duplicate variable: ' + x); sc.noms.add(low(x)); }); });
          nodes(n.cos, sc, lb); break;
        }
        case 'set': n.assigns.forEach(a => {
          const d = a.dest;
          if (d.k === 'new') { if (o.event === 'DELETE') throw E(1363, 'HY000', 'There is no NEW row in on DELETE trigger'); if (o.moment === 'AFTER') throw E(1362, 'HY000', 'Updating of NEW row is not allowed in after trigger'); refs.push({ k: 'new', col: d.nom }); }
          if (d.k === 'old') { if (o.event === 'INSERT') throw E(1363, 'HY000', 'There is no OLD row in on INSERT trigger'); throw E(1362, 'HY000', 'Updating of OLD row is not allowed in trigger'); }
          if (d.k === 'local' && !declarada(scope, d.nom)) throw E(1193, 'HY000', 'Unknown system variable \'' + d.nom + '\'');
          rang(a.e);
        }); break;
        case 'if': n.branques.forEach(b => { rang(b.c); nodes(b.cos, scope, labels); }); if (n.sino) nodes(n.sino, scope, labels); break;
        case 'case': if (n.op) rang(n.op); n.whens.forEach(w => { rang(w.c); nodes(w.cos, scope, labels); }); if (n.sino) nodes(n.sino, scope, labels); break;
        case 'while': case 'repeat': { rang(n.c); nodes(n.cos, scope, labels.concat(n.label ? [{ l: n.label, bucle: true }] : [])); break; }
        case 'loop': nodes(n.cos, scope, labels.concat(n.label ? [{ l: n.label, bucle: true }] : [])); break;
        case 'leave': case 'iterate': {
          const x = labels.slice().reverse().find(y => low(y.l) === low(n.label));
          if (!x || (n.t === 'iterate' && !x.bucle)) throw E(1308, '42000', n.t.toUpperCase() + ' with no matching label: ' + n.label);
          break;
        }
        case 'signal': {
          const mt = n.items.MESSAGE_TEXT, ne = n.items.MYSQL_ERRNO;
          if (!/^[0-9A-Z]{5}$/.test(n.estat || '') || /^00/.test(n.estat)) throw E(1407, '42000', 'Bad SQLSTATE: \'' + n.estat + '\'');
          break;
        }
        case 'selinto': rang(n.r); n.vars.forEach(v => { if (v.k === 'w' && !declarada(scope, v.v)) throw E(1327, '42000', 'Undeclared variable: ' + v.v); }); break;
        default: if (n.r) rang(n.r);
      }
    }
    function declarada(sc, nom) { for (let x = sc; x; x = x.pare) if (x.noms.has(low(nom))) return true; return false; }
    node(P.prog, null, []);
    return refs;
  }

  /* ================= DROP, SHOW ================= */
  function dropTrigger(st, s, ctx, av) {
    const m = amaga(s).match(new RegExp('^DROP\\s+TRIGGER\\s+(IF\\s+EXISTS\\s+)?(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')$', 'i'));
    if (!m) throw sintaxi(s.replace(/^DROP\s+TRIGGER\s*/i, ''));
    const db = dbDe(st, ctx, m[2] ? unq(m[2]) : null);
    sincronitza(db);
    const tr = trobaTr(db, unq(m[3]));
    if (!tr) { if (m[1]) { av.push(['Note', 1360, 'Trigger does not exist']); return { afectades: 0 }; } throw E(1360, 'HY000', 'Trigger does not exist'); }
    const t = taulaDeTr(db, tr);
    if (!teTrigger(st, ctx, db, t)) throw E(1142, '42000', 'TRIGGER command denied to user \'' + ctx.usuari + '\'@\'' + CLI + '\' for table \'' + t + '\'');
    const L = triggersDe(db); L.splice(L.indexOf(tr), 1);
    renumera(db); sincronitza(db);
    if (!L.some(x => taulaDeTr(db, x) === t) && db.taules[t]) db.taules[t].trigger = '';
    _.registra(st, { tipus: 'trigger', accio: 'drop', db: db.nom, nom: tr.nom, taula: t, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }
  const COLS_SHOW = ['Trigger', 'Event', 'Table', 'Statement', 'Timing', 'Created', 'sql_mode', 'Definer', 'character_set_client', 'collation_connection', 'Database Collation'];
  const filaShow = tr => [tr.nom, tr.event, tr.taula, tr.cos, tr.moment, tr.creat, tr.sqlMode, tr.definer.u + '@' + tr.definer.h, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci'];
  function visibles(st, ctx, db) { sincronitza(db); return Object.keys(db.taules).sort().flatMap(t => ordenats(db, t)).filter(tr => teTrigger(st, ctx, db, tr.taula)); }
  function likeRe(p) { return new RegExp('^' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'is'); }
  function filtraTemp(st, ctx, db, cols, rows, where) {
    const nom = '__show_tmp';
    db.sql.run('DROP TABLE IF EXISTS "' + nom + '"');
    db.sql.run('CREATE TEMP TABLE "' + nom + '" (' + cols.map(c => '"' + c + '" TEXT COLLATE NOCASE').join(', ') + ')');
    rows.forEach(r => db.sql.run('INSERT INTO "' + nom + '" VALUES (' + r.map(() => '?').join(',') + ')', r));
    try {
      const r = PREV.sentencia(st, 'SELECT * FROM ' + nom + ' WHERE ' + where, Object.assign({}, ctx, { db: db.nom, usuari: 'root', avisos: [] }), baseActual);
      if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg.replace(/__show_tmp/g, 'TRIGGERS'));
      return r.rows;
    } finally { try { db.sql.run('DROP TABLE IF EXISTS "' + nom + '"'); } catch (e) { /* res */ } }
  }
  function showTriggers(st, s, ctx) {
    const m = s.match(new RegExp('^SHOW\\s+TRIGGERS(?:\\s+(?:FROM|IN)\\s+(' + RE_ID + '))?(?:\\s+(?:LIKE\\s+(\'(?:[^\'\\\\]|\\\\.|\'\')*\')|WHERE\\s+([\\s\\S]+)))?$', 'i'));
    if (!m) throw sintaxi(s.replace(/^SHOW\s+TRIGGERS\s*/i, ''));
    const db = dbDe(st, ctx, m[1] ? unq(m[1]) : null);
    let rows = visibles(st, ctx, db).map(filaShow);
    if (m[2]) { const re = likeRe(_.llegeixLit(m[2], 0)[0]); rows = rows.filter(r => re.test(r[2])); }
    if (m[3]) rows = filtraTemp(st, ctx, db, COLS_SHOW, rows, m[3]);
    return _.taulaSimple(COLS_SHOW, rows);
  }
  function showCreateTrigger(st, s, ctx) {
    const m = s.match(new RegExp('^SHOW\\s+CREATE\\s+TRIGGER\\s+(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')$', 'i'));
    if (!m) throw sintaxi(s.replace(/^SHOW\s+CREATE\s+TRIGGER\s*/i, ''));
    const db = dbDe(st, ctx, m[1] ? unq(m[1]) : null);
    sincronitza(db);
    const tr = trobaTr(db, unq(m[2]));
    if (!tr || !teTrigger(st, ctx, db, tr.taula)) throw E(1360, 'HY000', 'Trigger does not exist');
    return _.taulaSimple(['Trigger', 'sql_mode', 'SQL Original Statement', 'character_set_client', 'collation_connection', 'Database Collation', 'Created'],
      [[tr.nom, tr.sqlMode, 'CREATE DEFINER=' + qn(tr.definer.u) + '@' + qn(tr.definer.h) + ' TRIGGER ' + qn(tr.nom) + ' ' + tr.moment + ' ' + tr.event + ' ON ' + qn(tr.taula) + ' FOR EACH ROW ' + tr.cos, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci', tr.creat]]);
  }
  // information_schema.TRIGGERS (a través de la capa de vistes)
  if (S.vistes && S.vistes.IS && S.vistes.IS_EXTRA) {
    S.vistes.IS.triggers = ['TRIGGER_CATALOG', 'TRIGGER_SCHEMA', 'TRIGGER_NAME', 'EVENT_MANIPULATION', 'EVENT_OBJECT_CATALOG', 'EVENT_OBJECT_SCHEMA', 'EVENT_OBJECT_TABLE', 'ACTION_ORDER', 'ACTION_CONDITION', 'ACTION_STATEMENT', 'ACTION_ORIENTATION', 'ACTION_TIMING', 'ACTION_REFERENCE_OLD_TABLE', 'ACTION_REFERENCE_NEW_TABLE', 'ACTION_REFERENCE_OLD_ROW', 'ACTION_REFERENCE_NEW_ROW', 'CREATED', 'SQL_MODE', 'DEFINER', 'CHARACTER_SET_CLIENT', 'COLLATION_CONNECTION', 'DATABASE_COLLATION'];
    S.vistes.IS_EXTRA.triggers = (st, ctx) => Object.values(st.dbs).sort((a, b) => a.nom < b.nom ? -1 : 1).flatMap(db => visibles(st, ctx, db).map(tr => ['def', db.nom, tr.nom, tr.event, 'def', db.nom, tr.taula, tr.ordre, null, tr.cos, 'ROW', tr.moment, null, null, 'OLD', 'NEW', tr.creat, tr.sqlMode, tr.definer.u + '@' + tr.definer.h, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci']));
  }

  /* ================= execució ================= */
  const NUM = new Set(['int', 'dec', 'real', 'num', 'float', 'double', 'bool', 'bit', 'year']);
  const escLit = v => '\'' + String(v).replace(/\\/g, '\\\\').replace(/'/g, '\'\'') + '\'';
  function lit(v, num, cond) {
    if (v === null || v === undefined) return 'NULL';
    if (num && /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(String(v))) return String(v);
    return cond ? '(' + escLit(v) + ' COLLATE NOCASE)' : escLit(v);
  }
  class Salt { constructor(tipus, label) { this.tipus = tipus; this.label = label; } }
  const MAX_ITER = 20000;
  function cercaVar(env, nom) { for (let k = env.scopes.length - 1; k >= 0; k--) { const v = env.scopes[k].get(low(nom)); if (v) return v; } return null; }
  // text d'un rang de tokens amb NEW.x, OLD.x, variables locals i USER()/CURRENT_USER() substituïts per valors
  function subst(env, r, cond, excloure) {
    const { tk, src } = env;
    let out = '', cur = tk[r.a].a;
    const colNum = (fila, col) => { const c = env.T.cols.find(x => low(x.c) === low(col)); return c && NUM.has(c.k); };
    for (let k = r.a; k < r.b; k++) {
      if (excloure && k >= excloure.a && k < excloure.b) { out += src.slice(cur, tk[k].a); cur = tk[excloure.b - 1].b; k = excloure.b - 1; continue; }
      const t = tk[k];
      const prev = tk[k - 1], next = tk[k + 1];
      const desprésPunt = prev && prev.k === 'p' && prev.v === '.' && k > r.a;
      if (t.k === 'w' && !t.q && (t.u === 'NEW' || t.u === 'OLD') && next && next.k === 'p' && next.v === '.' && tk[k + 2] && tk[k + 2].k === 'w' && !desprésPunt) {
        const fila = t.u === 'NEW' ? env.NEW : env.OLD; const col = tk[k + 2].v;
        const i = env.T.cols.findIndex(c => low(c.c) === low(col));
        if (i < 0) throw E(1054, '42S22', 'Unknown column \'' + col + '\' in \'' + t.u + '\'');
        out += src.slice(cur, t.a) + lit(fila[i], colNum(fila, col), cond); cur = tk[k + 2].b; k += 2; continue;
      }
      if (t.k === 'w' && !desprésPunt && !(next && next.k === 'p' && (next.v === '.' || next.v === '('))) {
        const v = cercaVar(env, t.v);
        if (v) { out += src.slice(cur, t.a) + lit(v.v, v.num, cond); cur = t.b; continue; }
        if (!t.q && t.u === 'CURRENT_USER') { out += src.slice(cur, t.a) + escLit(env.definer); cur = t.b; continue; }
      }
      if (t.k === 'w' && !t.q && ['USER', 'SESSION_USER', 'SYSTEM_USER', 'CURRENT_USER'].includes(t.u) && next && next.k === 'p' && next.v === '(' && tk[k + 2] && tk[k + 2].k === 'p' && tk[k + 2].v === ')') {
        out += src.slice(cur, t.a) + escLit(t.u === 'CURRENT_USER' ? env.definer : env.invocador); cur = tk[k + 2].b; k += 2; continue;
      }
      out += src.slice(cur, t.b); cur = t.b;
    }
    return out;
  }
  function sql(env, text) {
    const r = S.sentencia(env.st, text, env.c2);
    if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg);
    return r;
  }
  function valor(env, r, cond) {
    const res = sql(env, 'SELECT ' + subst(env, r, cond));
    const v = res.rows && res.rows[0] ? res.rows[0][0] : null;
    const k = res.kinds && res.kinds[0] ? res.kinds[0].k : 'str';
    return { v, num: NUM.has(k) };
  }
  const cert = x => x.v !== null && (parseFloat(x.v) || 0) !== 0;
  function assignaVar(env, nom, x) {
    const v = cercaVar(env, nom); if (!v) throw E(1193, 'HY000', 'Unknown system variable \'' + nom + '\'');
    if (x.v === null) { v.v = null; return; }
    const cv = I.converteix(Object.assign({}, v.tc, { c: v.nom }), String(x.v), 1, 'E', '');
    const e = cv.av.find(a => a[0] === 'Error'); if (e) throw E(e[1], ESTATS[e[1]] || 'HY000', e[2]);
    v.v = cv.v;
  }
  function assignaNew(env, col, x) {
    const i = env.T.cols.findIndex(c => low(c.c) === low(col));
    if (i < 0) throw E(1054, '42S22', 'Unknown column \'' + col + '\' in \'NEW\'');
    const c = env.T.cols[i];
    if (x.v === null) { env.NEW[i] = null; env.posatsNull.add(i); return; }
    const cv = I.converteix(c, String(x.v), env.nf || 1, 'E', env.taula);
    const e = cv.av.find(a => a[0] === 'Error'); if (e) throw E(e[1], ESTATS[e[1]] || 'HY000', e[2]);
    env.NEW[i] = cv.v; env.posatsNull.delete(i);
  }
  function simpleVal(env, t) {
    if (t.k === 's') return _.llegeixLit(env.src.slice(t.a, t.b), 0)[0];
    if (t.k === 'n') return t.v;
    if (t.k === '@') { const r = sql(env, 'SELECT ' + t.v); return r.rows[0][0]; }
    const v = cercaVar(env, t.v); if (!v) throw E(1054, '42S22', 'Unknown column \'' + t.v + '\' in \'field list\'');
    return v.v;
  }
  function run(env, n) {
    if (++env.passos > 200000) throw E(1235, 'HY000', 'El trigger fa massa operacions (laboratori: possible bucle infinit)');
    switch (n.t) {
      case 'bloc': {
        const sc = new Map(); env.scopes.push(sc);
        try {
          for (const d of n.decls) {
            const x = d.def ? valor(env, d.def) : { v: null };
            d.noms.forEach(nom => { sc.set(low(nom), { nom, tc: d.tc, num: NUM.has(d.tc.k), v: null }); if (x.v !== null) assignaVar(env, nom, x); });
          }
          for (const s of n.cos) run(env, s);
        } catch (e) { if (e instanceof Salt && e.tipus === 'leave' && n.label && low(e.label) === low(n.label)) return; throw e; }
        finally { env.scopes.pop(); }
        return;
      }
      case 'set':
        for (const a of n.assigns) {
          const d = a.dest;
          if (d.k === 'local') {
            const v = cercaVar(env, d.nom);
            if (v) {
              const camp = a.e.b - a.e.a === 3 && /^(NEW|OLD)$/i.test(env.tk[a.e.a].v) && env.tk[a.e.a + 1].v === '.';
              try { assignaVar(env, d.nom, valor(env, a.e)); }
              catch (e) { if (camp && e.my && e.my.codi === 1406) throw E(1265, '01000', 'Data truncated for column \'' + v.nom + '\' at row 1'); throw e; }
              continue;
            }
          }
          if (d.k === 'new') { assignaNew(env, d.nom, valor(env, a.e)); continue; }
          // @variables i variables de sistema: les gestiona el motor
          sql(env, 'SET ' + env.src.slice(env.tk[d.tok].a, env.tk[d.tok + (d.k === 'sys' && /^(GLOBAL|SESSION|LOCAL|PERSIST)$/i.test(env.tk[d.tok].v) ? 1 : 0)].b) + ' = ' + subst(env, a.e));
        }
        return;
      case 'if': {
        for (const b of n.branques) if (cert(valor(env, b.c, true))) { b.cos.forEach(s => run(env, s)); return; }
        if (n.sino) n.sino.forEach(s => run(env, s));
        return;
      }
      case 'case': {
        const op = n.op ? valor(env, n.op, true) : null;
        for (const w of n.whens) {
          let ok;
          if (op) { const x = valor(env, w.c, true); ok = op.v !== null && x.v !== null && cert(avaluaText(env, lit(op.v, op.num, true) + ' = ' + lit(x.v, x.num, true))); }
          else ok = cert(valor(env, w.c, true));
          if (ok) { w.cos.forEach(s => run(env, s)); return; }
        }
        if (n.sino) { n.sino.forEach(s => run(env, s)); return; }
        throw E(1339, '20000', 'Case not found for CASE statement');
      }
      case 'while': case 'repeat': case 'loop': {
        let it = 0;
        for (;;) {
          if (n.t === 'while' && !cert(valor(env, n.c, true))) return;
          if (++it > MAX_ITER) throw E(1235, 'HY000', 'Massa iteracions (laboratori: possible bucle infinit)');
          try { n.cos.forEach(s => run(env, s)); }
          catch (e) {
            if (e instanceof Salt && n.label && low(e.label) === low(n.label)) { if (e.tipus === 'leave') return; continue; }
            throw e;
          }
          if (n.t === 'repeat' && cert(valor(env, n.c, true))) return;
        }
      }
      case 'leave': case 'iterate': throw new Salt(n.t, n.label);
      case 'signal': {
        const estat = n.estat;
        let msg = n.items.MESSAGE_TEXT ? simpleVal(env, n.items.MESSAGE_TEXT) : null;
        let errno = n.items.MYSQL_ERRNO ? simpleVal(env, n.items.MYSQL_ERRNO) : null;
        if (/^01/.test(estat)) return; // avís: la fila continua (els avisos d'un trigger no arriben al client)
        const nf = /^02/.test(estat);
        if (msg === null) msg = nf ? 'Unhandled user-defined not found condition' : 'Unhandled user-defined exception condition';
        if ([...String(msg)].length > 128) throw E(1648, 'HY000', 'Data too long for condition item \'MESSAGE_TEXT\'');
        errno = errno === null ? (nf ? 1643 : 1644) : +errno;
        if (!(errno >= 1 && errno <= 65535)) throw E(1231, '42000', 'Variable \'MYSQL_ERRNO\' can\'t be set to the value of \'' + errno + '\'');
        throw E(errno, estat, String(msg));
      }
      case 'resignal': throw E(1645, '0K000', 'RESIGNAL when handler not active');
      case 'selinto': {
        const res = sql(env, subst(env, n.r, false, n.into));
        if (res.cols.length !== n.vars.length) throw E(1222, '21000', 'The used SELECT statements have a different number of columns');
        if (res.rows.length > 1) throw E(1172, '42000', 'Result consisted of more than one row');
        if (!res.rows.length) return; // sense files: avís 1329 i les variables no canvien
        n.vars.forEach((t, k) => {
          const x = { v: res.rows[0][k], num: res.kinds && res.kinds[k] && NUM.has(res.kinds[k].k) };
          if (t.k === '@') sql(env, 'SET ' + t.v + ' = ' + lit(x.v, x.num)); else assignaVar(env, t.v, x);
        });
        return;
      }
      case 'call': {
        const m = env.src.slice(env.tk[n.r.a].a, env.tk[n.r.b - 1].b).match(/^CALL\s+(?:`?(\w+)`?\.)?`?(\w+)`?/i);
        if (S._rutines && S._rutines.crida) return S._rutines.crida(env, subst(env, n.r));
        throw E(1305, '42000', 'PROCEDURE ' + env.db.nom + '.' + (m ? m[2] : '?') + ' does not exist');
      }
      case 'sql': { if (n.cap === 'DO') { valor(env, { a: n.r.a + 1, b: n.r.b }); return; } sql(env, subst(env, n.r)); return; }
      default: return;
    }
  }
  function avaluaText(env, text) { const res = sql(env, 'SELECT ' + text); return { v: res.rows[0][0], num: true }; }

  function executa(st, ctx, db, t, tr, vell, nou, nf) {
    const T = db.taules[t];
    for (const r of tr.refs) if (!T.cols.some(c => low(c.c) === low(r.col))) throw E(1054, '42S22', 'Unknown column \'' + r.col + '\' in \'' + r.k.toUpperCase() + '\'');
    const invocador = (ctx.usuariReal || ctx.usuari || 'root') + '@' + (ctx.hostReal || CLI);
    const env = {
      st, db, T, taula: t, tr, tk: tr.tk, src: tr.cos, NEW: nou, OLD: vell, nf, scopes: [], passos: 0, posatsNull: new Set(),
      invocador, definer: tr.definer.u + '@' + tr.definer.h,
      c2: { usuari: tr.definer.u, usuariReal: ctx.usuariReal || ctx.usuari, hostReal: ctx.hostReal, db: db.nom, on: 'trigger', vars: ctx.vars || (ctx.vars = {}), fkc: ctx.fkc, dinsTrigger: tr.nom, sqlMode: tr.sqlMode, localInfile: ctx.localInfile }
    };
    const pila = st.__pilaTrig || (st.__pilaTrig = []);
    pila.push(low(db.nom + '.' + t));
    try { run(env, tr.prog); }
    catch (e) { if (e instanceof Salt) throw E(1308, '42000', 'LEAVE with no matching label: ' + e.label); throw e; }
    finally { pila.pop(); }
    return env;
  }
  function llista(db, t, moment, event) {
    const L = db.triggers; if (!L || !L.length) return [];
    return L.filter(x => x.moment === moment && x.event === event && taulaDeTr(db, x) === t).sort((a, b) => a.ordre - b.ordre);
  }
  const TRIG = {
    te(db, t, moment, event) { return llista(db, t, moment, event).length > 0; },
    comprovaUs(st, ctx, db, t) {
      if (!ctx.dinsTrigger || !st.__pilaTrig) return;
      if (st.__pilaTrig.includes(low(db.nom + '.' + t))) throw E(1442, 'HY000', 'Can\'t update table \'' + t + '\' in stored function/trigger because it is already used by statement which invoked this stored function/trigger.');
    },
    abans(st, ctx, db, t, event, vell, nou, nf) {
      const L = llista(db, t, 'BEFORE', event); if (!L.length) return nou;
      const arr = nou ? nou.slice() : null;
      // a un BEFORE INSERT la columna AUTO_INCREMENT encara val 0
      const T = db.taules[t];
      if (event === 'INSERT') T.cols.forEach((c, i) => { if (c.ai && (arr[i] === null || arr[i] === undefined)) arr[i] = '0'; });
      const nuls = new Set();
      for (const tr of L) { const env = executa(st, ctx, db, t, tr, vell, arr, nf); env.posatsNull.forEach(i => nuls.add(i)); }
      if (event === 'INSERT') T.cols.forEach((c, i) => { if (c.ai && arr[i] === '0' && !(nou[i] === '0')) arr[i] = null; });
      for (const i of nuls) if (arr[i] === null && T.cols[i].nn && !T.cols[i].ai) throw E(1048, '23000', 'Column \'' + T.cols[i].c + '\' cannot be null');
      return arr;
    },
    despres(st, ctx, db, t, event, vell, nou, nf) {
      const L = llista(db, t, 'AFTER', event); if (!L.length) return;
      try { for (const tr of L) executa(st, ctx, db, t, tr, vell, nou ? nou.slice() : null, nf); }
      catch (e) { if (event === 'INSERT' && e && typeof e === 'object') e.mantenirAI = true; throw e; } // la fila ja tenia el valor AUTO_INCREMENT
    },
    triggers: (db) => { sincronitza(db); return triggersDe(db); },
    parser, lex
  };

  /* ================= despatx ================= */
  function fet(ctx, r, av) {
    ctx.avisosAnt = ctx.avisos || [];
    ctx.avisos = av.slice();
    if (r.err) ctx.avisos.push(['Error', r.err.codi, r.err.msg]);
    else if (av.length) { r.avisos = av.length; r.llistaAvisos = av.slice(); }
    return r;
  }
  // USER() i CURRENT_USER() dins d'expressions (fora dels triggers)
  function funcionsUsuari(s, ctx) {
    const h = amaga(s);
    if (!/\b(USER|SESSION_USER|SYSTEM_USER|CURRENT_USER)\b/i.test(h)) return s;
    if (/^SELECT\s+(USER|CURRENT_USER)\s*\(\s*\)\s*$/i.test(h)) return s;
    const usuari = (ctx.usuariReal || ctx.usuari || 'root');
    let out = '', cur = 0; const re = /\b(USER|SESSION_USER|SYSTEM_USER|CURRENT_USER)\b(\s*\(\s*\))?/gi; let m;
    while ((m = re.exec(h))) {
      if (m.index && /[.\w`@]/.test(h[m.index - 1])) continue;
      if (!m[2] && m[1].toUpperCase() !== 'CURRENT_USER') continue;
      const v = m[1].toUpperCase() === 'CURRENT_USER' ? usuari + '@' + (st0(ctx) || '%') : usuari + '@' + CLI;
      const al = /^\s*SELECT\b/i.test(h) && /^\s*(,|FROM\b|$)/i.test(h.slice(m.index + m[0].length)) && /(SELECT|,)\s*$/i.test(h.slice(0, m.index)) ? ' AS ' + qn(s.slice(m.index, m.index + m[0].length)) : '';
      out += s.slice(cur, m.index) + escLit(v) + al; cur = m.index + m[0].length;
    }
    return out + s.slice(cur);
  }
  function st0() { return '%'; }
  function ultimId(s, ctx) { // LAST_INSERT_ID(): el primer valor AUTO_INCREMENT de l'últim INSERT de la sessió
    const h = amaga(s); let out = '', cur = 0; const re = /\bLAST_INSERT_ID\s*\(\s*\)/gi; let m;
    while ((m = re.exec(h))) {
      const al = /^\s*SELECT\b/i.test(h) && /^\s*(,|FROM\b|$)/i.test(h.slice(m.index + m[0].length)) && /(SELECT|,)\s*$/i.test(h.slice(0, m.index)) ? ' AS `LAST_INSERT_ID()`' : '';
      out += s.slice(cur, m.index) + String(ctx.lastId || 0) + al; cur = m.index + m[0].length;
    }
    return out + s.slice(cur);
  }
  let baseActual = null;
  function sentencia(st, sql, ctx, base) {
    ctx = ctx || {};
    baseActual = base || baseActual;
    const s = String(sql).trim().replace(/;\s*$/, '').trim();
    if (!s) return PREV.sentencia(st, sql, ctx, base);
    if (/^SHOW\s+(COUNT\s*\(\s*\*\s*\)\s+)?(WARNINGS|ERRORS)\b/i.test(s)) return PREV.sentencia(st, sql, ctx, base);
    for (const d of Object.values(st.dbs)) if (d.triggers && d.triggers.length) sincronitza(d);
    const h = amaga(s);
    const av = [];
    try {
      if (/^CREATE\s+(DEFINER\s*=\s*[\s\S]+?\s+)?TRIGGER\b/i.test(h)) {
        if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx);
        ctx.__resta = null;
        const r = fet(ctx, createTrigger(st, s, ctx, av), av);
        if (ctx.__resta) { const x = ctx.__resta; ctx.__resta = null; return S.sentencia(st, x, ctx); }
        return r;
      }
      if (/^DROP\s+TRIGGER\b/i.test(h)) { if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx); return fet(ctx, dropTrigger(st, s, ctx, av), av); }
      if (/^SHOW\s+TRIGGERS\b/i.test(h)) return fet(ctx, showTriggers(st, s, ctx), av);
      if (/^SHOW\s+CREATE\s+TRIGGER\b/i.test(h)) return fet(ctx, showCreateTrigger(st, s, ctx), av);
      if (/^(CREATE|ALTER)\s+(OR\s+REPLACE\s+)?TRIGGER\b/i.test(h)) throw sintaxi(s.replace(/^\S+\s+/, ''));
    } catch (e) {
      if (e instanceof ErrMy) return fet(ctx, { err: e.my }, av);
      throw e;
    }
    let s2 = /^(INSERT|REPLACE|UPDATE|DELETE|SET|SELECT|DO)\b/i.test(h) ? funcionsUsuari(s, ctx) : s;
    if (/\bLAST_INSERT_ID\s*\(\s*\)/i.test(h)) s2 = ultimId(s2, ctx);
    const r = PREV.sentencia(st, s2, ctx, base);
    if (!r.err && /^(DROP\s+TABLE|RENAME\s+TABLE|ALTER\s+TABLE)\b/i.test(h)) for (const d of Object.values(st.dbs)) if (d.triggers && d.triggers.length) sincronitza(d);
    return r;
  }

  S._ext = Object.assign({}, PREV, { sentencia });
  S._trig = TRIG;
})(typeof self !== 'undefined' ? self : this);
