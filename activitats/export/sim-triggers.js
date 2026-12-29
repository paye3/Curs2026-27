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
        const n = { t: 'bloc', label, decls: [], conds: [], cursors: [], handlers: [], cos: [], ini };
        let ambCos = false, fase = 0; // 0: variables i condicions, 1: cursors, 2: handlers
        while (i < tk.length && !esW(i, 'END')) {
          if (esW(i, 'DECLARE')) {
            if (ambCos) throw errAt(i);
            const d = declare();
            if (d.t === 'handler') { fase = 2; n.handlers.push(d); }
            else if (d.t === 'cursor') { if (fase === 2) throw E(1338, '42000', 'Cursor declaration after handler declaration'); fase = 1; n.cursors.push(d); }
            else { if (fase) throw E(1337, '42000', 'Variable or condition declaration after cursor or handler declaration'); (d.t === 'cond' ? n.conds : n.decls).push(d); }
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
      if (esW(i, 'SIGNAL')) return signal(false);
      if (esW(i, 'RESIGNAL')) return signal(true);
      if (esW(i, 'GET') && (esW(i + 1, 'DIAGNOSTICS') || (esW(i + 1, ['CURRENT', 'STACKED']) && esW(i + 2, 'DIAGNOSTICS')))) return getdiag();
      if (esW(i, ['OPEN', 'CLOSE']) && tk[i + 1] && tk[i + 1].k === 'w' && (!tk[i + 2] || esP(i + 2, ';'))) { const t = tk[i].u === 'OPEN' ? 'open' : 'close'; i++; const nom = tk[i].v; i++; return { t, nom, ini }; }
      if (esW(i, 'FETCH')) {
        i++; if (esW(i, 'NEXT')) { i++; espera('FROM'); } else if (esW(i, 'FROM')) i++;
        if (!tk[i] || tk[i].k !== 'w') throw errAt(i);
        const nom = tk[i].v; i++; espera('INTO');
        const vars = [];
        for (;;) { const t = tk[i]; if (!t || t.k !== 'w') throw errAt(i); vars.push(t); i++; if (esP(i, ',')) { i++; continue; } break; }
        return { t: 'fetch', nom, vars, ini };
      }
      if (esW(i, 'RETURN')) { if (!base.funcio) throw E(1313, '42000', 'RETURN is only allowed in a FUNCTION'); i++; return { t: 'return', e: expr(fiSent), ini }; }
      // sentència SQL fins al ;
      const r = expr(k => fiSent(k) || (esW(k) && PARAULES_FI.has(tk[k].u) && !esW(k, 'END') && false));
      return classifica(r);
    }
    // valor d'una condició: número d'error, SQLSTATE 'xxxxx' i, als handlers, SQLWARNING, NOT FOUND, SQLEXCEPTION o un nom
    function condValor(handler) {
      if (tk[i] && tk[i].k === 'n') { const v = tk[i].v; i++; return { k: 'errno', v: +v }; }
      if (esW(i, 'SQLSTATE')) { i++; if (esW(i, 'VALUE')) i++; if (!tk[i] || tk[i].k !== 's') throw errAt(i); const v = I.valSql(_.llegeixLit(src.slice(tk[i].a, tk[i].b), 0)[0]); i++; return { k: 'estat', v }; }
      if (handler) {
        if (esW(i, 'SQLWARNING')) { i++; return { k: 'warning' }; }
        if (esW(i, 'SQLEXCEPTION')) { i++; return { k: 'exception' }; }
        if (esW(i, 'NOT') && esW(i + 1, 'FOUND')) { i += 2; return { k: 'notfound' }; }
        if (tk[i] && tk[i].k === 'w') { const v = tk[i].v; i++; return { k: 'nom', v }; }
      }
      throw errAt(i);
    }
    function declare() {
      const ini = i; i++;
      if (esW(i, ['CONTINUE', 'EXIT']) && esW(i + 1, 'HANDLER')) {
        const tipus = tk[i].u; i += 2; espera('FOR');
        const conds = [];
        for (;;) { conds.push(condValor(true)); if (esP(i, ',')) { i++; continue; } break; }
        return { t: 'handler', tipus, conds, cos: sentencia(), ini };
      }
      if (tk[i] && tk[i].k === 'w' && esW(i + 1, 'CONDITION')) { const nom = tk[i].v; i += 2; espera('FOR'); return { t: 'cond', nom, c: condValor(false), ini }; }
      if (tk[i] && tk[i].k === 'w' && esW(i + 1, 'CURSOR')) {
        const nom = tk[i].v; i += 2; espera('FOR');
        if (!esW(i, ['SELECT', 'WITH']) && !esP(i, '(')) throw errAt(i);
        const r = expr(fiSent);
        let d = 0; for (let k = r.a; k < r.b; k++) { if (esP(k, '(')) d++; else if (esP(k, ')')) d--; else if (!d && esW(k, 'INTO') && !esW(k + 1, ['OUTFILE', 'DUMPFILE'])) throw E(1323, '42000', 'Cursor SELECT must not have INTO'); }
        return { t: 'cursor', nom, r, ini };
      }
      if (esW(i, 'UNDO')) throw errAt(i);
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
    function signal(re) {
      const ini = i; i++;
      const n = { t: re ? 'resignal' : 'signal', estat: null, cond: null, items: {}, ini };
      if (esW(i, 'SQLSTATE')) { i++; if (esW(i, 'VALUE')) i++; if (!tk[i] || tk[i].k !== 's') throw errAt(i); n.estat = I.valSql(_.llegeixLit(src.slice(tk[i].a, tk[i].b), 0)[0]); i++; }
      else if (tk[i] && tk[i].k === 'w' && !esW(i, 'SET')) { n.cond = tk[i].v; i++; }
      else if (!re) throw errAt(i);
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
    const ITEMS_SENT = ['NUMBER', 'ROW_COUNT'];
    const ITEMS_COND = ['RETURNED_SQLSTATE', 'MYSQL_ERRNO', 'MESSAGE_TEXT', 'CLASS_ORIGIN', 'SUBCLASS_ORIGIN', 'CONSTRAINT_CATALOG', 'CONSTRAINT_SCHEMA', 'CONSTRAINT_NAME', 'CATALOG_NAME', 'SCHEMA_NAME', 'TABLE_NAME', 'COLUMN_NAME', 'CURSOR_NAME'];
    function getdiag() {
      const ini = i; i++;
      let area = 'CURRENT'; if (esW(i, ['CURRENT', 'STACKED'])) { area = tk[i].u; i++; }
      espera('DIAGNOSTICS');
      const n = { t: 'getdiag', area, cond: null, items: [], ini };
      if (esW(i, 'CONDITION')) { i++; const t = tk[i]; if (!t || !(t.k === 'n' || t.k === '@' || t.k === 'w')) throw errAt(i); n.cond = t; i++; }
      for (;;) {
        const t = tk[i]; if (!t || (t.k !== '@' && t.k !== 'w')) throw errAt(i);
        i++; esperaP('=');
        if (!esW(i, n.cond ? ITEMS_COND : ITEMS_SENT)) throw errAt(i);
        n.items.push({ dest: t, item: tk[i].u }); i++;
        if (esP(i, ',')) { i++; continue; }
        break;
      }
      return n;
    }
    function classifica(r) {
      const p = tk[r.a], u = p.k === 'w' && !p.q ? p.u : '';
      const n = { t: 'sql', r, ini: r.a, cap: u };
      if (u === 'SELECT' || u === 'WITH' || (p.k === 'p' && p.v === '(')) {
        // SELECT … INTO
        let d = 0, into = -1;
        let fitxer = false;
        for (let k = r.a; k < r.b; k++) { const t = tk[k]; if (t.k === 'p' && t.v === '(') d++; else if (t.k === 'p' && t.v === ')') d--; else if (!d && esW(k, 'INTO')) { if (esW(k + 1, ['OUTFILE', 'DUMPFILE'])) { fitxer = true; continue; } into = k; break; } }
        if (into < 0 && base.funcio && !fitxer) throw E(1415, '0A000', 'Not allowed to return a result set from a function');
        if (into < 0 && base.rutina) { n.t = fitxer ? 'sql' : 'result'; return n; }
        if (into < 0) throw E(1415, '0A000', 'Not allowed to return a result set from a trigger');
        const vars = []; let k = into + 1;
        for (;;) { const t = tk[k]; if (!t || (t.k !== 'w' && t.k !== '@')) throw errAt(k); vars.push(t); k++; if (esP(k, ',')) { k++; continue; } break; }
        n.t = 'selinto'; n.into = { a: into, b: k }; n.vars = vars;
        return n;
      }
      if (['INSERT', 'REPLACE', 'UPDATE', 'DELETE', 'DO', 'SET'].includes(u)) return n;
      if (u === 'CALL') { n.t = 'call'; return n; }
      if (['COMMIT', 'ROLLBACK', 'START', 'SAVEPOINT', 'RELEASE', 'LOCK', 'UNLOCK', 'CREATE', 'ALTER', 'DROP', 'TRUNCATE', 'RENAME', 'GRANT', 'REVOKE', 'FLUSH', 'ANALYZE', 'OPTIMIZE', 'REPAIR', 'XA'].includes(u)) {
        if (!base.rutina) throw E(1422, 'HY000', 'Explicit or implicit commit is not allowed in stored function or trigger.');
        let k = r.a + 1; if (u === 'CREATE' && esW(k, 'DEFINER')) { while (k < r.b && !esW(k, ['PROCEDURE', 'FUNCTION', 'TRIGGER', 'EVENT'])) k++; }
        if (['CREATE', 'ALTER', 'DROP'].includes(u) && esW(k, ['PROCEDURE', 'FUNCTION', 'TRIGGER', 'EVENT'])) {
          if (tk[k].u === 'EVENT' && u === 'CREATE') throw E(1576, 'HY000', 'Recursion of EVENT DDL statements is forbidden when body is present');
          if (tk[k].u === 'EVENT' && !base.funcio && base.rutina) return n; // ALTER i DROP EVENT dins d'un procediment
          if (u === 'CREATE') throw E(1303, '2F003', 'Can\'t create a ' + tk[k].u + ' from within another stored routine');
          throw E(1357, 'HY000', 'Can\'t drop or alter a ' + tk[k].u + ' from within another stored routine');
        }
        if (base.funcio && !(['CREATE', 'DROP'].includes(u) && esW(r.a + 1, 'TEMPORARY'))) throw E(1422, 'HY000', 'Explicit or implicit commit is not allowed in stored function or trigger.');
        return n;
      }
      if (['PREPARE', 'EXECUTE', 'DEALLOCATE'].includes(u)) { if (base.rutina && !base.funcio) throw E(1235, '42000', 'This version of MySQL doesn\'t yet support \'' + u + '\' (laboratori: el SQL dinàmic no forma part d\'aquestes activitats)'); throw E(1336, '0A000', 'Dynamic SQL is not allowed in stored function or trigger'); }
      if (['SHOW', 'DESCRIBE', 'DESC', 'EXPLAIN', 'CHECK', 'CHECKSUM', 'TABLE', 'VALUES', 'HELP'].includes(u)) { if (base.funcio) throw E(1415, '0A000', 'Not allowed to return a result set from a function'); if (base.rutina) { n.t = 'result'; return n; } throw E(1415, '0A000', 'Not allowed to return a result set from a trigger'); }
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
  // comprovacions de context del cos: OLD/NEW, assignacions, variables, condicions, handlers i etiquetes
  // o: { moment, event } per a un trigger | { rutina: true, params: [noms] } per a un procediment
  function valida(P, o) {
    const tk = P.tk, refs = [], trig = !!o.event;
    const esW = (k, u) => tk[k] && tk[k].k === 'w' && !tk[k].q && tk[k].u === u;
    function rang(r) {
      if (!trig) return;
      for (let k = r.a; k < r.b; k++) {
        if ((esW(k, 'NEW') || esW(k, 'OLD')) && tk[k + 1] && tk[k + 1].k === 'p' && tk[k + 1].v === '.' && tk[k + 2] && tk[k + 2].k === 'w' && !(tk[k - 1] && tk[k - 1].k === 'p' && tk[k - 1].v === '.')) {
          const nw = tk[k].u;
          if (nw === 'OLD' && o.event === 'INSERT') throw E(1363, 'HY000', 'There is no OLD row in on INSERT trigger');
          if (nw === 'NEW' && o.event === 'DELETE') throw E(1363, 'HY000', 'There is no NEW row in on DELETE trigger');
          refs.push({ k: low(nw), col: tk[k + 2].v });
        }
      }
    }
    const estatOk = e => /^[0-9A-Z]{5}$/.test(e || '') && !/^00/.test(e);
    function cercaCond(sc, nom) { for (let x = sc; x; x = x.pare) if (x.conds && x.conds.has(low(nom))) return x.conds.get(low(nom)); return null; }
    function nodes(L, scope, labels) { L.forEach(n => node(n, scope, labels)); }
    function node(n, scope, labels) {
      switch (n.t) {
        case 'bloc': {
          const sc = { pare: scope, noms: new Set(), conds: new Map(), cursors: new Set() };
          (n.cursors || []).forEach(c => { if (sc.cursors.has(low(c.nom))) throw E(1333, '42000', 'Duplicate cursor: ' + c.nom); sc.cursors.add(low(c.nom)); rang(c.r); });
          const lb = n.label ? labels.concat([{ l: n.label, bucle: false }]) : labels;
          n.decls.forEach(d => { if (d.def) rang(d.def); d.noms.forEach(x => { if (sc.noms.has(low(x))) throw E(1331, '42000', 'Duplicate variable: ' + x); sc.noms.add(low(x)); }); });
          (n.conds || []).forEach(c => {
            if (sc.conds.has(low(c.nom))) throw E(1332, '42000', 'Duplicate condition: ' + c.nom);
            if (c.c.k === 'estat' && !estatOk(c.c.v)) throw E(1407, '42000', 'Bad SQLSTATE: \'' + c.c.v + '\'');
            sc.conds.set(low(c.nom), c.c);
          });
          const vists = new Set();
          (n.handlers || []).forEach(h => {
            h.condsRes = h.conds.map(c => {
              if (c.k === 'nom') { const r = cercaCond(sc, c.v); if (!r) throw E(1319, '42000', 'Undefined CONDITION: ' + c.v); return r; }
              if (c.k === 'estat' && !estatOk(c.v)) throw E(1407, '42000', 'Bad SQLSTATE: \'' + c.v + '\'');
              return c;
            });
            h.condsRes.forEach(c => { const k = c.k + ':' + (c.v === undefined ? '' : c.v); if (vists.has(k)) throw E(1413, '42000', 'Duplicate handler declared in the same block'); vists.add(k); });
            node(h.cos, sc, []);
          });
          nodes(n.cos, sc, lb); break;
        }
        case 'set': n.assigns.forEach(a => {
          const d = a.dest;
          if (d.k === 'new') { if (!trig) throw E(1193, 'HY000', 'Unknown system variable \'' + d.nom + '\''); if (o.event === 'DELETE') throw E(1363, 'HY000', 'There is no NEW row in on DELETE trigger'); if (o.moment === 'AFTER') throw E(1362, 'HY000', 'Updating of NEW row is not allowed in after trigger'); refs.push({ k: 'new', col: d.nom }); }
          if (d.k === 'old') { if (!trig) throw E(1193, 'HY000', 'Unknown system variable \'' + d.nom + '\''); if (o.event === 'INSERT') throw E(1363, 'HY000', 'There is no OLD row in on INSERT trigger'); throw E(1362, 'HY000', 'Updating of OLD row is not allowed in trigger'); }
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
        case 'signal': case 'resignal': {
          if (n.cond) {
            const c = cercaCond(scope, n.cond); if (!c) throw E(1319, '42000', 'Undefined CONDITION: ' + n.cond);
            if (c.k !== 'estat') throw E(1646, 'HY000', 'SIGNAL/RESIGNAL can only use a CONDITION defined with SQLSTATE');
            n.condRes = c;
          }
          if (n.estat !== null && !estatOk(n.estat)) throw E(1407, '42000', 'Bad SQLSTATE: \'' + n.estat + '\'');
          break;
        }
        case 'getdiag': {
          n.items.forEach(x => { if (x.dest.k === 'w' && !declarada(scope, x.dest.v)) throw E(1327, '42000', 'Undeclared variable: ' + x.dest.v); });
          if (n.cond && n.cond.k === 'w' && !declarada(scope, n.cond.v)) throw E(1327, '42000', 'Undeclared variable: ' + n.cond.v);
          break;
        }
        case 'return': o.teReturn = true; rang(n.e); break;
        case 'open': case 'close': case 'fetch': {
          let x = scope; while (x && !(x.cursors && x.cursors.has(low(n.nom)))) x = x.pare;
          if (!x) throw E(1324, '42000', 'Undefined CURSOR: ' + n.nom);
          if (n.t === 'fetch') n.vars.forEach(v => { if (!declarada(scope, v.v)) throw E(1327, '42000', 'Undeclared variable: ' + v.v); });
          break;
        }
        case 'selinto': rang(n.r); n.vars.forEach(v => { if (v.k === 'w' && !declarada(scope, v.v)) throw E(1327, '42000', 'Undeclared variable: ' + v.v); }); break;
        default: if (n.r) rang(n.r);
      }
    }
    function declarada(sc, nom) { for (let x = sc; x; x = x.pare) if (x.noms.has(low(nom))) return true; return false; }
    const arrel = o.rutina ? { pare: null, noms: new Set((o.params || []).map(low)), conds: new Map() } : null;
    node(P.prog, arrel, []);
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
    return cond && !/^\d{4}-\d\d-\d\d( \d\d:\d\d:\d\d(\.\d+)?)?$/.test(String(v)) ? '(' + escLit(v) + ' COLLATE NOCASE)' : escLit(v); // les dates no necessiten la col·lació (i així funciona + INTERVAL)
  }
  class Salt { constructor(tipus, label) { this.tipus = tipus; this.label = label; } }
  class SaltExit { constructor(frame) { this.frame = frame; } }
  class Retorn { constructor(x) { this.x = x; } }   // RETURN d'una funció   // un handler EXIT surt del bloc on es va declarar
  const MAX_ITER = 20000;
  function cercaVar(env, nom) { for (let k = env.scopes.length - 1; k >= 0; k--) { const v = env.scopes[k].get(low(nom)); if (v) return v; } return null; }
  const PREV_NO_VAR = new Set(['AS', 'FROM', 'JOIN', 'INTO', 'UPDATE', 'TABLE', 'EXISTS']);
  // text d'un rang de tokens amb NEW.x, OLD.x, variables locals, ROW_COUNT() i USER()/CURRENT_USER() substituïts per valors
  function subst(env, r, cond, excloure, cap) {
    const { tk, src } = env;
    let out = '', cur = tk[r.a].a;
    const colNum = (fila, col) => { const c = env.T.cols.find(x => low(x.c) === low(col)); return c && NUM.has(c.k); };
    // noms de columna que no són expressions: llista de columnes d'un INSERT i part esquerra dels SET d'un UPDATE
    const noVar = new Set();
    if (cap === 'INSERT' || cap === 'REPLACE') {
      let k = r.a; while (k < r.b && !(tk[k].k === 'w' && !tk[k].q && tk[k].u === 'INTO')) k++;
      if (k >= r.b) k = r.a; // INSERT taula (…)
      k++; if (tk[k] && tk[k].k === 'w') { k++; if (tk[k] && tk[k].k === 'p' && tk[k].v === '.') k += 2; }
      if (tk[k] && tk[k].k === 'p' && tk[k].v === '(' && !(tk[k + 1] && tk[k + 1].k === 'w' && tk[k + 1].u === 'SELECT')) { k++; while (k < r.b && !(tk[k].k === 'p' && tk[k].v === ')')) { noVar.add(k); k++; } }
    }
    if (cap === 'UPDATE' || cap === 'INSERT' || cap === 'REPLACE') for (let k = r.a; k < r.b; k++) { const nx = tk[k + 1], pv = tk[k - 1]; if (tk[k].k === 'w' && nx && nx.k === 'p' && nx.v === '=' && pv && ((pv.k === 'p' && pv.v === ',') || (pv.k === 'w' && !pv.q && (pv.u === 'SET' || pv.u === 'UPDATE')))) noVar.add(k); }
    const alies = env.__alies; env.__alies = null;
    for (let k = r.a; k < r.b; k++) {
      if (alies && alies.has(k - 1)) out += ' AS ' + qn(alies.get(k - 1));
      if (excloure && k >= excloure.a && k < excloure.b) { out += src.slice(cur, tk[k].a); cur = tk[excloure.b - 1].b; k = excloure.b - 1; continue; }
      const t = tk[k];
      const prev = tk[k - 1], next = tk[k + 1];
      const desprésPunt = prev && prev.k === 'p' && prev.v === '.' && k > r.a;
      if (env.NEW !== undefined && t.k === 'w' && !t.q && (t.u === 'NEW' || t.u === 'OLD') && next && next.k === 'p' && next.v === '.' && tk[k + 2] && tk[k + 2].k === 'w' && !desprésPunt) {
        const fila = t.u === 'NEW' ? env.NEW : env.OLD; const col = tk[k + 2].v;
        const i = env.T.cols.findIndex(c => low(c.c) === low(col));
        if (i < 0) throw E(1054, '42S22', 'Unknown column \'' + col + '\' in \'' + t.u + '\'');
        out += src.slice(cur, t.a) + lit(fila[i], colNum(fila, col), cond); cur = tk[k + 2].b; k += 2; continue;
      }
      if (t.k === 'w' && !desprésPunt && !(next && next.k === 'p' && (next.v === '.' || next.v === '(')) && !noVar.has(k) && !(prev && prev.k === 'w' && !prev.q && PREV_NO_VAR.has(prev.u) && k > r.a)) {
        const v = cercaVar(env, t.v);
        if (v) { out += src.slice(cur, t.a) + lit(v.v, v.num, cond); cur = t.b; continue; }
        if (!t.q && t.u === 'CURRENT_USER') { out += src.slice(cur, t.a) + escLit(env.definer); cur = t.b; continue; }
      }
      if (t.k === 'w' && !t.q && ['USER', 'SESSION_USER', 'SYSTEM_USER', 'CURRENT_USER'].includes(t.u) && next && next.k === 'p' && next.v === '(' && tk[k + 2] && tk[k + 2].k === 'p' && tk[k + 2].v === ')') {
        out += src.slice(cur, t.a) + escLit(t.u === 'CURRENT_USER' ? env.definer : env.invocador); cur = tk[k + 2].b; k += 2; continue;
      }
      if (t.k === 'w' && !t.q && t.u === 'ROW_COUNT' && next && next.k === 'p' && next.v === '(' && tk[k + 2] && tk[k + 2].k === 'p' && tk[k + 2].v === ')' && !desprésPunt) {
        out += src.slice(cur, t.a) + String(env.rc === undefined ? -1 : env.rc); cur = tk[k + 2].b; k += 2; continue;
      }
      out += src.slice(cur, t.b); cur = t.b;
    }
    if (alies && alies.has(r.b - 1)) out += ' AS ' + qn(alies.get(r.b - 1));
    return out;
  }
  // àlies dels elements d'un SELECT que fan servir variables: MySQL anomena la columna amb el text original (SELECT v_nom -> v_nom)
  const FI_ITEMS = new Set(['FROM', 'INTO', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'UNION', 'WINDOW', 'FOR', 'LOCK']);
  function aliesSelect(env, r) {
    const { tk, src } = env; const map = new Map();
    let k = r.a; if (!(tk[k] && tk[k].k === 'w' && tk[k].u === 'SELECT')) return map;
    k++; while (tk[k] && tk[k].k === 'w' && ['DISTINCT', 'ALL', 'SQL_NO_CACHE', 'STRAIGHT_JOIN'].includes(tk[k].u)) k++;
    let a = k, d = 0;
    const tanca = (x, y) => {
      if (y <= x) return;
      const last = tk[y - 1], pen = tk[y - 2];
      const teAlies = y - x > 1 && (last.k === 'w' || last.k === 's') && pen && ((pen.k === 'w' && pen.u === 'AS') || pen.k === 'w' || pen.k === 'n' || pen.k === 's' || (pen.k === 'p' && pen.v === ')'));
      if (teAlies) return;
      let usaVar = false;
      for (let j = x; j < y; j++) { const t = tk[j], p = tk[j - 1], nx = tk[j + 1]; if (t.k === 'w' && !(p && p.k === 'p' && p.v === '.' && j > x) && !(nx && nx.k === 'p' && (nx.v === '.' || nx.v === '(')) && cercaVar(env, t.v)) { usaVar = true; break; } }
      if (usaVar) map.set(y - 1, src.slice(tk[x].a, tk[y - 1].b));
    };
    for (; k < r.b; k++) {
      const t = tk[k];
      if (t.k === 'p' && t.v === '(') d++;
      else if (t.k === 'p' && t.v === ')') d--;
      else if (!d && t.k === 'p' && t.v === ',') { tanca(a, k); a = k + 1; }
      else if (!d && t.k === 'w' && !t.q && FI_ITEMS.has(t.u)) break;
    }
    tanca(a, k);
    return map;
  }
  const estatAvis = codi => +codi === 1329 ? '02000' : '01000';
  function sql(env, text) {
    const r = S.sentencia(env.st, text, env.c2);
    if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg);
    env.da = (r.llistaAvisos || []).map(a => ({ codi: +a[1], estat: estatAvis(a[1]), msg: a[2], nivell: a[0] }));
    return r;
  }
  // una subconsulta escalar (no correlacionada) que retorna més d'una fila dona l'error 1242, com a MySQL
  function subconsultes(env, text) {
    const h = amaga(text); const re = /\(\s*SELECT\b/gi; let m;
    while ((m = re.exec(h))) {
      const abans = h.slice(0, m.index).trimEnd();
      if (/\b(IN|EXISTS|ANY|ALL|SOME|FROM|JOIN)$/i.test(abans)) continue;
      let d = 0, fi = -1; for (let j = m.index; j < h.length; j++) { if (h[j] === '(') d++; else if (h[j] === ')') { d--; if (!d) { fi = j; break; } } }
      if (fi < 0) continue;
      const r = S.sentencia(env.st, 'SELECT COUNT(*) FROM (' + text.slice(m.index + 1, fi) + ') AS __subc', Object.assign({}, env.c2, { avisos: [] }));
      if (!r.err && r.rows && +r.rows[0][0] > 1) throw E(1242, '21000', 'Subquery returns more than 1 row');
    }
  }
  function valor(env, r, cond) {
    const txt = subst(env, r, cond);
    if (/\(\s*SELECT\b/i.test(txt)) subconsultes(env, txt);
    const res = sql(env, 'SELECT ' + txt);
    const v = res.rows && res.rows[0] ? res.rows[0][0] : null;
    const k = res.kinds && res.kinds[0] ? res.kinds[0].k : 'str';
    const x = { v, num: NUM.has(k) };
    if (div0(env)) x.div0 = true;
    return x;
  }
  // una divisió per zero en una assignació dins d'una rutina és un error amb el mode estricte (no ho és en un IF)
  const div0 = env => !!(env.da && env.da.some(c => +c.codi === 1365));
  const estricteDiv = env => { const m = (env.c2 && env.c2.sqlMode) || SQL_MODE; return /STRICT_(TRANS|ALL)_TABLES/.test(m) && /ERROR_FOR_DIVISION_BY_ZERO/.test(m); };
  const cert = x => x.v !== null && (parseFloat(x.v) || 0) !== 0;
  function assignaVar(env, nom, x) {
    const v = cercaVar(env, nom); if (!v) throw E(1193, 'HY000', 'Unknown system variable \'' + nom + '\'');
    if (x.div0 && estricteDiv(env)) throw E(1365, '22012', 'Division by 0');
    if (x.v === null) { v.v = null; return; }
    const cv = I.converteix(Object.assign({}, v.tc, { c: v.nom }), String(x.v), 1, 'E', '');
    const e = cv.av.find(a => a[0] === 'Error'); if (e) throw E(e[1], ESTATS[e[1]] || 'HY000', e[2]);
    if (env.avisConv) cv.av.forEach(a => env.avisConv.push(a)); // arguments i valor de retorn d'una funció
    v.v = cv.v;
    if (v.tc.k === 'dec' && v.v !== null && v.v !== '' && !isNaN(+v.v)) v.v = (+v.v).toFixed(v.tc.s || 0); // DECIMAL: conserva l'escala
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
    if (t.k === '@') { const da = env.da; const r = sql(env, 'SELECT ' + t.v); env.da = da; return r.rows[0][0]; }
    const v = cercaVar(env, t.v); if (!v) throw E(1054, '42S22', 'Unknown column \'' + t.v + '\' in \'field list\'');
    return v.v;
  }
  // desa un valor en una variable local o de sessió (sense tocar l'àrea de diagnòstic)
  function desa(env, t, x) {
    if (t.k === '@') { const da = env.da; sql(env, 'SET ' + t.v + ' = ' + lit(x.v, x.num)); env.da = da; return; }
    assignaVar(env, t.v, x);
  }
  /* --- condicions i handlers --- */
  const classe = e => String(e || '').slice(0, 2);
  function cercaHandler(env, c) {
    if (!env.frames) return null;
    for (let k = env.frames.length - 1; k >= 0; k--) {
      const f = env.frames[k]; if (!f.actiu || !f.handlers.length) continue;
      const cl = classe(c.estat); let best = null, bp = 0;
      for (const h of f.handlers) for (const x of (h.condsRes || [])) {
        let p = 0;
        if (x.k === 'errno' && +x.v === +c.codi) p = 5;
        else if (x.k === 'estat' && x.v === c.estat) p = 4;
        else if (x.k === 'notfound' && cl === '02') p = 3;
        else if (x.k === 'exception' && !['00', '01', '02'].includes(cl)) p = 2;
        else if (x.k === 'warning' && cl === '01') p = 2;
        else if (x.k === 'warning' && cl === '02') p = 1;
        if (p > bp) { bp = p; best = h; }
      }
      if (best) return { h: best, k };
    }
    return null;
  }
  function executaHandler(env, hk, conds) {
    const parats = env.frames.slice(hk.k).filter(f => f.actiu);
    parats.forEach(f => { f.actiu = false; }); // els handlers del mateix bloc no gestionen els errors del handler
    env.hstack.push(conds); env.da = conds.slice();
    try { pas(env, hk.h.cos); }
    finally { parats.forEach(f => { f.actiu = true; }); env.hstack.pop(); }
    if (hk.h.tipus === 'EXIT') throw new SaltExit(env.frames[hk.k]);
  }
  // executa una sentència d'un bloc: si falla (o deixa un avís) i hi ha un handler que ho captura, l'executa
  function pas(env, s) {
    try { run(env, s); }
    catch (e) {
      if (!(e instanceof ErrMy) || e.__senseHandler === env || !env.frames) throw e;
      const c = { codi: e.my.codi, estat: e.my.estat, msg: e.my.msg, nivell: 'Error' };
      const hk = cercaHandler(env, c);
      if (!hk) { e.__senseHandler = env; throw e; }
      env.rc = -1;
      executaHandler(env, hk, [c]);
      return;
    }
    const da = env.da;
    if (env.frames && da && da.length && !da.__vist) {
      da.__vist = true;
      for (const c of da) { if (c.nivell === 'Note') continue; const hk = cercaHandler(env, c); if (hk) { executaHandler(env, hk, da.slice()); break; } }
    }
  }
  const llistaPas = (env, L) => { for (const s of L) pas(env, s); };
  function run(env, n) {
    if (++env.passos > 200000) throw E(1235, 'HY000', 'El programa fa massa operacions (laboratori: possible bucle infinit)');
    switch (n.t) {
      case 'bloc': {
        const sc = new Map(); env.scopes.push(sc); let cursorsBloc = null;
        const fr = { handlers: [], actiu: true };
        if (env.frames) env.frames.push(fr);
        try {
          if (n.decls.length || (n.conds && n.conds.length) || (n.handlers && n.handlers.length)) env.da = [];
          for (const d of n.decls) {
            const x = d.def ? valor(env, d.def) : { v: null };
            d.noms.forEach(nom => { sc.set(low(nom), { nom, tc: d.tc, num: NUM.has(d.tc.k), v: null }); if (x.v !== null) assignaVar(env, nom, x); });
          }
          fr.handlers = n.handlers || [];
          if (n.cursors && n.cursors.length) { const cm = new Map(); n.cursors.forEach(c => cm.set(low(c.nom), { decl: c, obert: false, files: null, pos: 0 })); (env.cursors || (env.cursors = [])).push(cm); cursorsBloc = cm; }
          llistaPas(env, n.cos);
        } catch (e) {
          if (e instanceof SaltExit && e.frame === fr) return;
          if (e instanceof Salt && e.tipus === 'leave' && n.label && low(e.label) === low(n.label)) return;
          throw e;
        }
        finally { env.scopes.pop(); if (env.frames) env.frames.pop(); if (cursorsBloc) env.cursors.splice(env.cursors.indexOf(cursorsBloc), 1); } // els cursors es tanquen en sortir del bloc
        return;
      }
      case 'open': case 'close': case 'fetch': {
        let c = null; for (let k = (env.cursors || []).length - 1; k >= 0 && !c; k--) c = env.cursors[k].get(low(n.nom)) || null;
        if (!c) throw E(1324, '42000', 'Undefined CURSOR: ' + n.nom);
        if (n.t === 'open') {
          if (c.obert) throw E(1325, '24000', 'Cursor is already open');
          const res = sql(env, subst(env, c.decl.r)); // la consulta s'avalua en obrir-lo (amb els valors de les variables d'aquell moment)
          c.files = res.rows || []; c.nums = (res.cols || []).map((x, k) => !!(res.kinds && res.kinds[k] && NUM.has(res.kinds[k].k))); c.ncols = (res.cols || []).length; c.pos = 0; c.obert = true;
          return;
        }
        if (!c.obert) throw E(1326, '24000', 'Cursor is not open');
        if (n.t === 'close') { c.obert = false; c.files = null; return; }
        if (n.vars.length !== c.ncols) throw E(1328, 'HY000', 'Incorrect number of FETCH variables');
        if (c.pos >= c.files.length) throw E(1329, '02000', 'No data - zero rows fetched, selected, or processed');
        const f = c.files[c.pos++];
        n.vars.forEach((t, k) => desa(env, t, { v: f[k], num: c.nums[k] }));
        env.da = [];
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
        for (const b of n.branques) if (cert(valor(env, b.c, true))) { llistaPas(env, b.cos); return; }
        if (n.sino) llistaPas(env, n.sino);
        return;
      }
      case 'case': {
        const op = n.op ? valor(env, n.op, true) : null;
        for (const w of n.whens) {
          let ok;
          if (op) { const x = valor(env, w.c, true); ok = op.v !== null && x.v !== null && cert(avaluaText(env, lit(op.v, op.num, true) + ' = ' + lit(x.v, x.num, true))); }
          else ok = cert(valor(env, w.c, true));
          if (ok) { llistaPas(env, w.cos); return; }
        }
        if (n.sino) { llistaPas(env, n.sino); return; }
        throw E(1339, '20000', 'Case not found for CASE statement');
      }
      case 'while': case 'repeat': case 'loop': {
        let it = 0;
        for (;;) {
          if (n.t === 'while' && !cert(valor(env, n.c, true))) return;
          if (++it > MAX_ITER) throw E(1235, 'HY000', 'Massa iteracions (laboratori: possible bucle infinit)');
          try { llistaPas(env, n.cos); }
          catch (e) {
            if (e instanceof Salt && n.label && low(e.label) === low(n.label)) { if (e.tipus === 'leave') return; continue; }
            throw e;
          }
          if (n.t === 'repeat' && cert(valor(env, n.c, true))) return;
        }
      }
      case 'return': { const x = valor(env, n.e); throw new Retorn(env.retorna ? env.retorna(x) : x); } // la conversió al tipus de RETURNS pot fallar dins de l'abast dels handlers
      case 'leave': case 'iterate': throw new Salt(n.t, n.label);
      case 'signal': case 'resignal': {
        let estat, errno, msg;
        if (n.t === 'resignal') {
          const top = env.hstack && env.hstack[env.hstack.length - 1];
          if (!top) throw E(1645, '0K000', 'RESIGNAL when handler not active');
          const c0 = top[0]; estat = c0.estat; errno = c0.codi; msg = c0.msg;
          const nou = n.estat || (n.condRes && n.condRes.v);
          if (nou) { estat = nou; errno = /^01/.test(nou) ? 1642 : /^02/.test(nou) ? 1643 : 1644; }
        } else {
          estat = n.estat || n.condRes.v;
          errno = null; msg = null;
        }
        if (n.items.MESSAGE_TEXT) msg = simpleVal(env, n.items.MESSAGE_TEXT);
        if (n.items.MYSQL_ERRNO) errno = simpleVal(env, n.items.MYSQL_ERRNO);
        const cl = classe(estat);
        if (msg === null) msg = cl === '01' ? 'Unhandled user-defined warning condition' : cl === '02' ? 'Unhandled user-defined not found condition' : 'Unhandled user-defined exception condition';
        if ([...String(msg)].length > 128) throw E(1648, 'HY000', 'Data too long for condition item \'MESSAGE_TEXT\'');
        errno = errno === null ? (cl === '01' ? 1642 : cl === '02' ? 1643 : 1644) : +errno;
        if (!(errno >= 1 && errno <= 65535)) throw E(1231, '42000', 'Variable \'MYSQL_ERRNO\' can\'t be set to the value of \'' + errno + '\'');
        if (cl === '01') { env.da = [{ codi: errno, estat, msg: String(msg), nivell: 'Warning' }]; return; } // avís: l'execució continua
        throw E(errno, estat, String(msg));
      }
      case 'getdiag': {
        const area = n.area === 'STACKED' ? (env.hstack && env.hstack[env.hstack.length - 1]) : (env.da || []);
        if (!area) throw E(1887, '0Z002', 'GET STACKED DIAGNOSTICS when handler not active');
        if (n.cond) {
          const num = +simpleVal(env, n.cond);
          const c = area[num - 1];
          if (!c) return; // número de condició fora de rang: les variables no canvien
          const val = { RETURNED_SQLSTATE: c.estat, MYSQL_ERRNO: c.codi, MESSAGE_TEXT: c.msg, CLASS_ORIGIN: /^(0[0-9A-H]|[1-4][0-9A-H])/.test(c.estat) ? 'ISO 9075' : 'MySQL', SUBCLASS_ORIGIN: /000$/.test(c.estat) ? 'ISO 9075' : 'MySQL' };
          n.items.forEach(x => desa(env, x.dest, { v: val[x.item] === undefined ? '' : val[x.item], num: x.item === 'MYSQL_ERRNO' }));
        } else n.items.forEach(x => desa(env, x.dest, { v: x.item === 'NUMBER' ? area.length : (env.rc === undefined ? -1 : env.rc), num: true }));
        return;
      }
      case 'selinto': {
        const res = sql(env, subst(env, n.r, false, n.into));
        if (res.cols.length !== n.vars.length) throw E(1222, '21000', 'The used SELECT statements have a different number of columns');
        if (res.rows.length > 1) throw E(1172, '42000', 'Result consisted of more than one row');
        if (!res.rows.length) { env.rc = 0; env.da = [{ codi: 1329, estat: '02000', msg: 'No data - zero rows fetched, selected, or processed', nivell: 'Warning' }]; return; } // les variables no canvien
        const d0 = div0(env);
        n.vars.forEach((t, k) => desa(env, t, { v: res.rows[0][k], num: res.kinds && res.kinds[k] && NUM.has(res.kinds[k].k), div0: d0 && t.k !== '@' }));
        env.rc = 1;
        return;
      }
      case 'call': {
        if (S._rutines && S._rutines.cridaNode) return S._rutines.cridaNode(env, n);
        const m = env.src.slice(env.tk[n.r.a].a, env.tk[n.r.b - 1].b).match(/^CALL\s+(?:`?(\w+)`?\.)?`?(\w+)`?/i);
        throw E(1305, '42000', 'PROCEDURE ' + env.db.nom + '.' + (m ? m[2] : '?') + ' does not exist');
      }
      case 'result': {
        if (!env.resultats) throw E(1415, '0A000', 'Not allowed to return a result set from a trigger');
        env.__alies = aliesSelect(env, n.r);
        const r = sql(env, subst(env, n.r, false, null, n.cap));
        if (r.rows) env.resultats.push({ cols: r.cols, kinds: r.kinds, rows: r.rows });
        env.rc = -1;
        return;
      }
      case 'sql': {
        if (n.cap === 'DO') { valor(env, { a: n.r.a + 1, b: n.r.b }); return; }
        if (env.dinsTrigger && ['COMMIT', 'ROLLBACK', 'START', 'SAVEPOINT', 'RELEASE', 'LOCK', 'UNLOCK', 'CREATE', 'ALTER', 'DROP', 'TRUNCATE', 'RENAME', 'GRANT', 'REVOKE'].includes(n.cap)) throw E(1422, 'HY000', 'Explicit or implicit commit is not allowed in stored function or trigger.');
        const r = sql(env, subst(env, n.r, false, null, n.cap));
        if (r.afectades !== undefined) env.rc = r.afectades;
        return;
      }
      default: return;
    }
  }
  function avaluaText(env, text) { const res = sql(env, 'SELECT ' + text); return { v: res.rows[0][0], num: true }; }

  function executa(st, ctx, db, t, tr, vell, nou, nf) {
    const T = db.taules[t];
    for (const r of tr.refs) if (!T.cols.some(c => low(c.c) === low(r.col))) throw E(1054, '42S22', 'Unknown column \'' + r.col + '\' in \'' + r.k.toUpperCase() + '\'');
    const invocador = (ctx.usuariReal || ctx.usuari || 'root') + '@' + (ctx.hostReal || CLI);
    const env = {
      st, db, T, taula: t, tr, tk: tr.tk, src: tr.cos, NEW: nou, OLD: vell, nf, scopes: [], passos: 0, posatsNull: new Set(), frames: [], hstack: [], da: [], rc: -1, dinsTrigger: true,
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
  // l'intèrpret, per als procediments (sim-rutines.js)
  S._prog = { parser, valida, run, pas, Salt, SaltExit, Retorn, E, ErrMy, NUM, lit, escLit, subst, sql, valor, assignaVar, cercaVar, cert, simpleVal, desa, sintaxi, SQL_MODE, ESTATS, qn, unq, RE_ID, dbDe, estatAvis };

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
