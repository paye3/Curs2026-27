/* Motor dels exercicis de modificació (UPDATE, DELETE, INSERT ... SELECT).
 *
 * La sentència de l'alumne no canvia mai les dades: s'executa dins d'un SAVEPOINT, es registra quines files
 * ha tocat (updateHook de sql.js), es llegeixen els valors i es desfà tot. Després es compara amb l'efecte
 * de la sentència de referència amb una sèrie de tests:
 *   1. Tipus i taula        mateixa operació sobre la mateixa taula
 *   2. Files afectades      mateix nombre de files modificades, inserides o esborrades
 *   3. Valors               les mateixes files i amb els mateixos valors finals
 *   4. Resta intacta        cap altra taula modificada
 *   5. Dades alterades      (amagat) es repeteix amb unes dades lleugerament diferents
 * També tradueix la sintaxi de MySQL que SQLite no té: UPDATE/DELETE amb JOIN, ORDER BY ... LIMIT,
 * INSERT IGNORE.
 */
(function (root) {
  const IGNORA = new Set(['data_creacio', 'data_modificacio']);   // valors per defecte amb l'hora actual
  const PROHIBIDES = /\b(DROP|ALTER|CREATE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|TRUNCATE|GRANT|REVOKE|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE|LOCK|UNLOCK|RENAME)\b|\bREPLACE\s+INTO\b/i;
  const err = m => new Error(m);

  function create(db, C, ESQUEMA) {
    const TAULES = Object.keys(ESQUEMA);
    const nomTaula = n => { const t = TAULES.find(k => k.toLowerCase() === String(n).replace(/`/g, '').toLowerCase()); if (!t) throw err('No existeix la taula: ' + n); return t; };

    /* ---------- anàlisi del text: literals amagats i profunditat de parèntesis ---------- */
    function mask(sql) {
      const lits = [];
      const s = C.splitCode(sql).map(p => (p.code ? p.t : (lits.push(p.t), '\u0001' + (lits.length - 1) + '\u0002'))).join('');
      return { s, unmask: t => t.replace(/\u0001(\d+)\u0002/g, (m, i) => lits[+i]) };
    }
    function depths(s) { const d = new Array(s.length); let k = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '(') { d[i] = k; k++; } else if (s[i] === ')') { k--; d[i] = k; } else d[i] = k; } return d; }
    function topMatches(s, re) {
      const d = depths(s), out = []; const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); let m;
      while ((m = g.exec(s))) { if (d[m.index] === 0) out.push(m); if (m[0] === '') g.lastIndex++; }
      return out;
    }
    const topFirst = (s, re, from) => topMatches(s, re).find(m => m.index >= (from || 0));
    function splitTop(s, re) { const parts = []; let last = 0; for (const m of topMatches(s, re)) { parts.push(s.slice(last, m.index)); last = m.index + m[0].length; } parts.push(s.slice(last)); return parts; }

    let U = x => x;   // restaura els literals per als missatges d'error
    // «Taula [AS] alias» -> {t, a}; «(SELECT ...) [AS] alias» -> {d, a} (taula derivada)
    function tableRef(txt) {
      const s = String(txt).trim();
      if (s[0] === '(') {
        let k = 0, close = -1;
        for (let i = 0; i < s.length; i++) { if (s[i] === '(') k++; else if (s[i] === ')') { k--; if (k === 0) { close = i; break; } } }
        const am = close > 0 ? s.slice(close + 1).match(/^\s*(?:AS\s+)?`?(\w+)`?\s*$/i) : null;
        if (!am) throw err('Una taula derivada necessita un àlies: (SELECT ...) AS nom.');
        return { t: null, d: s.slice(0, close + 1), a: am[1] };
      }
      const m = s.match(/^`?(\w+)`?(?:\s+(?:AS\s+)?`?(\w+)`?)?$/i);
      if (!m) throw err('No entenc la taula «' + U(s) + '».');
      return { t: nomTaula(m[1]), a: m[2] || null };
    }
    // FROM/JOIN de MySQL -> llista de taules i condicions (només JOIN interns)
    function parseRefs(txt) {
      if (topFirst(txt, /\b(LEFT|RIGHT|FULL|NATURAL)\b/i)) throw err('En aquesta mena de sentència només es poden fer servir JOIN interns.');
      const segs = splitTop(txt, /\b(?:INNER\s+|CROSS\s+)?JOIN\b/i);
      const refs = [], conds = [];
      segs.forEach((seg, i) => {
        let part = seg, on = null;
        const mOn = topFirst(seg, /\bON\b/i);
        if (mOn) { part = seg.slice(0, mOn.index); on = seg.slice(mOn.index + 2).trim(); }
        if (topFirst(seg, /\bUSING\b/i)) throw err('Fes servir JOIN ... ON en lloc de USING en aquesta sentència.');
        splitTop(part, /,/).forEach(p => { if (p.trim()) refs.push(tableRef(p)); });
        if (i > 0 && !on && !/CROSS/i.test(seg)) throw err('Falta la condició ON d\'un JOIN.');
        if (on) conds.push('(' + on + ')');
      });
      return { refs, conds };
    }

    /* ---------- MySQL -> SQLite ---------- */
    function prepare(sql) {
      const { s: raw, unmask } = mask(sql); U = unmask;
      const stmts = splitTop(raw, /;/).filter(x => x.trim());
      if (!stmts.length) throw err('No hi ha cap sentència per executar.');
      if (stmts.length > 1) throw err('Escriu una sola sentència (n\'hi ha ' + stmts.length + ').');
      let s = stmts[0].trim();
      const pm = s.match(PROHIBIDES); if (pm) throw err('En aquests exercicis no es pot fer ' + pm[0].toUpperCase() + '.');
      const first = topFirst(s, /\b(UPDATE|DELETE|INSERT|SELECT|VALUES)\b/i);
      if (!first) throw err('Escriu una sentència UPDATE, DELETE o INSERT.');
      const op = first[1].toUpperCase();
      if (op === 'SELECT' || op === 'VALUES') return { op: 'SELECT' };
      const prefix = s.slice(0, first.index);                // WITH ... (CTE) si n'hi ha
      let body = s.slice(first.index + first[0].length);
      let out, table, warn = [];
      if (op === 'UPDATE') {
        body = body.replace(/^\s*(LOW_PRIORITY\s+)?/i, '');
        let orIgnore = ''; body = body.replace(/^\s*IGNORE\b/i, () => { orIgnore = ' OR IGNORE'; return ''; });
        const mSet = topFirst(body, /\bSET\b/i); if (!mSet) throw err('Falta la clàusula SET.');
        const refsTxt = body.slice(0, mSet.index); let rest = body.slice(mSet.index + 3);
        const mWhere = topFirst(rest, /\bWHERE\b/i), mOrder = topFirst(rest, /\bORDER\s+BY\b/i), mLimit = topFirst(rest, /\bLIMIT\b/i);
        const cut = [mWhere, mOrder, mLimit].filter(Boolean).map(m => m.index); const setEnd = cut.length ? Math.min(...cut) : rest.length;
        const setTxt = rest.slice(0, setEnd);
        const whereTxt = mWhere ? rest.slice(mWhere.index + 5, mOrder ? mOrder.index : mLimit ? mLimit.index : rest.length) : '';
        const orderTxt = mOrder ? rest.slice(mOrder.index, mLimit ? mLimit.index : rest.length) : '';
        const limitTxt = mLimit ? rest.slice(mLimit.index) : '';
        const { refs, conds } = parseRefs(refsTxt);
        const target = refs[0]; if (!target.t) throw err('La primera taula de l\'UPDATE ha de ser la taula que es modifica.'); table = target.t;
        const names = new Set([target.t.toLowerCase(), (target.a || '').toLowerCase()]);
        const sets = splitTop(setTxt, /,/).map(a => {
          const m = a.match(/^\s*(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?\s*=([\s\S]*)$/);
          if (!m) throw err('No entenc l\'assignació «' + U(a.trim()) + '».');
          if (m[1] && !names.has(m[1].toLowerCase())) throw err('Només es pot modificar una taula: «' + m[1] + '.' + m[2] + '» no és de ' + target.t + '.');
          return m[2] + ' =' + m[3];
        }).join(', ');
        const alias = target.a ? ' AS ' + target.a : '';
        if (refs.length > 1) {
          if (orderTxt || limitTxt) throw err('MySQL no admet ORDER BY ni LIMIT en un UPDATE amb diverses taules.');
          const where = conds.concat(whereTxt.trim() ? ['(' + whereTxt + ')'] : []);
          out = 'UPDATE' + orIgnore + ' ' + target.t + alias + ' SET ' + sets + ' FROM ' + refs.slice(1).map(r => (r.d || r.t) + (r.a ? ' AS ' + r.a : '')).join(', ') + (where.length ? ' WHERE ' + where.join(' AND ') : '');
        } else if (limitTxt) {
          const q = target.a || target.t;
          out = 'UPDATE' + orIgnore + ' ' + target.t + alias + ' SET ' + sets + ' WHERE ' + q + '.rowid IN (SELECT ' + q + '.rowid FROM ' + target.t + alias + (whereTxt.trim() ? ' WHERE ' + whereTxt : '') + ' ' + orderTxt + ' ' + limitTxt + ')';
        } else {
          out = 'UPDATE' + orIgnore + ' ' + target.t + alias + ' SET ' + sets + (whereTxt.trim() ? ' WHERE ' + whereTxt : '') + (orderTxt ? ' ' : '');
        }
      } else if (op === 'DELETE') {
        body = body.replace(/^\s*(LOW_PRIORITY\s+|QUICK\s+|IGNORE\s+)*/i, '');
        const mFrom = topFirst(body, /\bFROM\b/i); if (!mFrom) throw err('Falta FROM al DELETE.');
        const targetsTxt = body.slice(0, mFrom.index).trim();
        let rest = body.slice(mFrom.index + 4);
        if (topFirst(rest, /\bUSING\b/i)) throw err('Fes servir la forma DELETE alias FROM taula JOIN ... en lloc de USING.');
        const mWhere = topFirst(rest, /\bWHERE\b/i), mOrder = topFirst(rest, /\bORDER\s+BY\b/i), mLimit = topFirst(rest, /\bLIMIT\b/i);
        const cut = [mWhere, mOrder, mLimit].filter(Boolean).map(m => m.index); const refEnd = cut.length ? Math.min(...cut) : rest.length;
        const refsTxt = rest.slice(0, refEnd), tail = rest.slice(refEnd);
        if (!targetsTxt) {
          const { refs } = parseRefs(refsTxt);
          if (refs.length > 1) throw err('Per esborrar amb un JOIN fes servir la forma DELETE alias FROM taula alias JOIN ...');
          const t = refs[0]; table = t.t;
          if (!t.a && !mOrder && !mLimit) out = 'DELETE FROM ' + t.t + ' ' + tail;
          else { const q = t.a || t.t; out = 'DELETE FROM ' + t.t + ' WHERE rowid IN (SELECT ' + q + '.rowid FROM ' + t.t + (t.a ? ' AS ' + t.a : '') + ' ' + tail + ')'; }
        } else {
          const targets = splitTop(targetsTxt, /,/).map(x => x.trim().replace(/\.\*$/, '').replace(/`/g, ''));
          if (targets.length > 1) throw err('Esborra d\'una sola taula a cada sentència.');
          if (mOrder || mLimit) throw err('MySQL no admet ORDER BY ni LIMIT en un DELETE amb diverses taules.');
          // la taula objectiu és la que té aquest alias (o aquest nom) a la llista de taules
          const allRefs = splitTop(refsTxt, /\b(?:INNER\s+|LEFT\s+(?:OUTER\s+)?|RIGHT\s+(?:OUTER\s+)?|CROSS\s+)?JOIN\b/i)
            .map(seg => { const mOn = topFirst(seg, /\bON\b/i); return mOn ? seg.slice(0, mOn.index) : seg; })
            .flatMap(p => splitTop(p, /,/)).filter(p => p.trim()).map(tableRef);
          const tg = allRefs.find(r => r.t && ((r.a || r.t).toLowerCase() === targets[0].toLowerCase() || (!r.a && r.t.toLowerCase() === targets[0].toLowerCase())));
          if (!tg) throw err('No trobo la taula «' + targets[0] + '» a la llista del FROM.');
          table = tg.t;
          out = 'DELETE FROM ' + tg.t + ' WHERE rowid IN (SELECT ' + (tg.a || tg.t) + '.rowid FROM ' + refsTxt + ' ' + tail + ')';
        }
      } else {  // INSERT
        if (topFirst(body, /\bON\s+DUPLICATE\s+KEY\b/i)) throw err('ON DUPLICATE KEY UPDATE no es fa servir en aquests exercicis.');
        let orIgnore = ''; body = body.replace(/^\s*(LOW_PRIORITY\s+|HIGH_PRIORITY\s+|DELAYED\s+)?(IGNORE\s+)?/i, (m, a, b) => { if (b) orIgnore = ' OR IGNORE'; return ' '; });
        const m = body.match(/^\s*(?:INTO\s+)?`?(\w+)`?/i); if (!m) throw err('Falta la taula de l\'INSERT.');
        table = nomTaula(m[1]);
        out = 'INSERT' + orIgnore + ' INTO ' + table + body.slice(m[0].length);
      }
      // MySQL error 1093: la taula modificada no pot aparèixer en una subconsulta (excepte dins d'una taula derivada)
      if (op !== 'INSERT') {
        const d = depths(s); const re = new RegExp('\\b(?:FROM|JOIN)\\s+`?' + table + '`?\\b', 'ig'); let m;
        while ((m = re.exec(s))) {
          if (d[m.index] === 0) continue;
          let k = m.index, depth = d[m.index]; while (k > 0 && !(s[k] === '(' && d[k] === depth - 1)) k--;
          if (!/\b(FROM|JOIN)\s*$/i.test(s.slice(0, k))) { warn.push('En MySQL aquesta sentència donaria l\'error 1093: no es pot modificar una taula i consultar-la alhora en una subconsulta. Fes servir una taula derivada (SELECT ... FROM (SELECT ...) AS t) o una altra estratègia.'); break; }
        }
      }
      return { op, table, sql: C.rewrite(unmask(prefix + out)), warn };
    }

    /* ---------- execució amb registre de canvis ---------- */
    function cols(t) { return ESQUEMA[t].cols.map(c => c.c); }
    // columnes que no es comparen: les que prenen l'hora actual per defecte
    const ignoraCache = new Map();
    function ignora(t) {
      if (!ignoraCache.has(t)) {
        const r = db.exec('PRAGMA table_info(' + t + ')');
        const set = new Set(IGNORA);
        if (r[0]) r[0].values.forEach(v => { if (/CURRENT_TIMESTAMP|now\(/i.test(String(v[4] || ''))) set.add(v[1]); });
        ignoraCache.set(t, set);
      }
      return ignoraCache.get(t);
    }
    function pkOf(t) { return ESQUEMA[t].cols.filter(c => c.pk).map(c => c.c); }
    function readRows(t, rowids) {
      const out = new Map(); const ids = [...rowids];
      for (let i = 0; i < ids.length; i += 500) {
        const part = ids.slice(i, i + 500);
        const r = db.exec('SELECT rowid, * FROM ' + t + ' WHERE rowid IN (' + part.join(',') + ')');
        if (r[0]) r[0].values.forEach(v => out.set(v[0], v.slice(1)));
      }
      return out;
    }
    let sp = 0;
    function execDiff(prep) {
      const touched = new Map();
      db.updateHook((opn, dbn, tbl, rowid) => {
        if (!touched.has(tbl)) touched.set(tbl, { insert: new Set(), update: new Set(), delete: new Set() });
        touched.get(tbl)[opn].add(rowid);
      });
      const name = 'dml' + (++sp);
      let afterRows, t = prep.table;
      db.exec('SAVEPOINT ' + name);
      try {
        db.run(prep.sql);
        const tt = touched.get(t) || { insert: new Set(), update: new Set(), delete: new Set() };
        afterRows = readRows(t, new Set([...tt.insert, ...tt.update]));
      } finally { db.updateHook(null); db.exec('ROLLBACK TO ' + name + '; RELEASE ' + name); }
      const tt = touched.get(t) || { insert: new Set(), update: new Set(), delete: new Set() };
      const beforeRows = readRows(t, new Set([...tt.update, ...tt.delete]));
      const columnes = cols(t), pk = pkOf(t), pki = pk.map(c => columnes.indexOf(c));
      const keyOf = row => pki.map(i => String(row[i])).join('|');
      const ign = ignora(t); const comparables = columnes.map((c, i) => i).filter(i => !ign.has(columnes[i]));
      const autoinc = pk.length === 1 && /INT/i.test((ESQUEMA[t].cols.find(c => c.c === pk[0]) || {}).t || '');
      const upd = new Map(), del = new Map(), ins = [];
      for (const id of tt.update) {
        if (tt.delete.has(id) || tt.insert.has(id)) continue;
        const b = beforeRows.get(id), a = afterRows.get(id); if (!b || !a) continue;
        const changed = comparables.filter(i => !same(b[i], a[i]));
        if (changed.length) upd.set(keyOf(b), { b, a, changed });
      }
      for (const id of tt.delete) { if (tt.insert.has(id)) continue; const b = beforeRows.get(id); if (b) del.set(keyOf(b), b); }
      for (const id of tt.insert) { const a = afterRows.get(id); if (a) ins.push(a); }
      const altres = [...touched.keys()].filter(x => x !== t && [...Object.values(touched.get(x))].some(s => s.size));
      let invalid = null;
      for (const x of upd.values()) { invalid = invalid || valida(t, x.a, x.changed); }
      for (const a of ins) { invalid = invalid || valida(t, a, null); }
      return { table: t, columnes, pk, comparables, autoinc, upd, del, ins, altres, invalid, n: upd.size + del.size + ins.length };
    }

    // SQLite no coneix els ENUM ni la mida dels VARCHAR: es comprova com ho faria MySQL en mode estricte
    const tipusCache = new Map();
    function tipusDe(t) {
      if (!tipusCache.has(t)) tipusCache.set(t, ESQUEMA[t].cols.map(c => {
        const ty = c.t || '', e = ty.match(/^ENUM\s*\((.*)\)$/i), v = ty.match(/^(?:VAR)?CHAR\s*\((\d+)\)/i);
        return { c: c.c, en: e ? [...e[1].matchAll(/'((?:[^']|'')*)'/g)].map(m => m[1].replace(/''/g, "'")) : null,
                 len: v ? +v[1] : null, json: /^JSON$/i.test(ty), gen: !!c.gen, num: /^(TINYINT|SMALLINT|MEDIUMINT|INT|INTEGER|BIGINT|DECIMAL|NUMERIC|FLOAT|DOUBLE)/i.test(ty) };
      }));
      return tipusCache.get(t);
    }
    function valida(t, row, idxs) {
      const ty = tipusDe(t);
      for (const i of (idxs || ty.map((x, k) => k))) {
        const v = row[i], d = ty[i]; if (v === null || v === undefined || !d) continue;
        if (d.gen) return 'La columna «' + d.c + '» és generada: el seu valor el calcula la base de dades i no es pot assignar (a MySQL, error 3105).';
        if (d.en && !d.en.some(x => x.toLowerCase() === String(v).toLowerCase()))
          return 'El valor «' + v + '» no és permès a la columna «' + d.c + '». Valors possibles: ' + d.en.map(x => "'" + x + "'").join(', ') + ' (a MySQL, error 1265).';
        if (d.len && typeof v === 'string' && [...v].length > d.len)
          return 'El valor de la columna «' + d.c + '» és massa llarg: té ' + [...v].length + ' caràcters i el màxim és ' + d.len + ' (a MySQL, error 1406).';
        if (d.json && typeof v === 'string') { try { JSON.parse(v); } catch (e) { return 'La columna «' + d.c + '» és de tipus JSON i el valor «' + v + '» no és un JSON vàlid (a MySQL, error 3140).'; } }
        if (d.num && typeof v === 'string' && !/^\s*-?\d+(\.\d+)?\s*$/.test(v))
          return 'La columna «' + d.c + '» és numèrica i hi poses el text «' + v + '» (a MySQL, error 1366).';
      }
      return null;
    }

    /* ---------- comparació de valors ---------- */
    function norm(v) { if (v === null || v === undefined) return null; if (typeof v === 'number') return v; const s = String(v).trim(); if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s); return s.replace(/^(\d{4}-\d{2}-\d{2}) 00:00:00$/, '$1').toLowerCase(); }
    function same(a, b) { const x = norm(a), y = norm(b); if (x === null || y === null) return x === y; if (typeof x === 'number' && typeof y === 'number') return Math.abs(x - y) <= 0.0105 + Math.abs(y) * 1e-9; return x === y; }
    const fmt = v => v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(Math.round(v * 10000) / 10000) : String(v);
    function descKey(d, key) { return d.pk.map((c, i) => c + ' = ' + key.split('|')[i]).join(', '); }

    function compareDiff(ref, got) {
      if (got.n !== ref.n) {
        const verb = ref.ins.length ? 'insereix' : ref.del.size ? 'esborra' : 'modifica';
        return { files: false, valors: false, msg: 'La teva sentència ' + verb + ' ' + got.n + (got.n === 1 ? ' fila' : ' files') + ' i se n\'esperen ' + ref.n + '.' };
      }
      // actualitzacions
      for (const [k, r] of ref.upd) {
        const g = got.upd.get(k);
        if (!g) return { files: true, valors: false, msg: 'La fila amb ' + descKey(ref, k) + ' s\'hauria de modificar i la teva sentència no la canvia (o en canvia una altra).' };
        for (const i of ref.comparables) if (!same(g.a[i], r.a[i])) return { files: true, valors: false, msg: 'A la fila amb ' + descKey(ref, k) + ', «' + ref.columnes[i] + '» queda amb ' + fmt(g.a[i]) + ' i s\'esperava ' + fmt(r.a[i]) + '.' };
      }
      for (const [k] of got.upd) if (!ref.upd.has(k)) return { files: true, valors: false, msg: 'La teva sentència modifica la fila amb ' + descKey(ref, k) + ', que no s\'hauria de tocar.' };
      // esborraments
      for (const k of ref.del.keys()) if (!got.del.has(k)) return { files: true, valors: false, msg: 'La fila amb ' + descKey(ref, k) + ' s\'hauria d\'esborrar i no l\'esborres.' };
      for (const k of got.del.keys()) if (!ref.del.has(k)) return { files: true, valors: false, msg: 'Esborres la fila amb ' + descKey(ref, k) + ', que s\'hauria de conservar.' };
      // insercions: multiconjunt de files, sense la clau autonumèrica
      if (ref.ins.length) {
        const skip = new Set(ref.autoinc ? [ref.columnes.indexOf(ref.pk[0])] : []);
        const idx = ref.comparables.filter(i => !skip.has(i));
        const pool = got.ins.slice();
        for (const r of ref.ins) {
          const j = pool.findIndex(g => idx.every(i => same(g[i], r[i])));
          if (j < 0) {
            const prox = got.ins.map(g => idx.filter(i => !same(g[i], r[i])).length);
            const best = prox.length ? prox.indexOf(Math.min(...prox)) : -1;
            const bad = best >= 0 ? idx.find(i => !same(got.ins[best][i], r[i])) : null;
            return { files: true, valors: false, msg: 'Falta inserir una fila com aquesta: ' + idx.filter(i => r[i] !== null).slice(0, 5).map(i => ref.columnes[i] + ' = ' + fmt(r[i])).join(', ') + (bad != null ? '. La més semblant que insereixes té «' + ref.columnes[bad] + '» = ' + fmt(got.ins[best][bad]) + '.' : '.') };
          }
          pool.splice(j, 1);
        }
      }
      return { files: true, valors: true };
    }

    /* ---------- API ---------- */
    const refCache = new Map();
    function refDiff(ex) { if (!refCache.has(ex.id)) refCache.set(ex.id, execDiff(prepare(ex.sql))); return refCache.get(ex.id); }

    function check(sql, ex) {
      const tests = [
        { id: 'tipus', nom: 'Tipus de sentència i taula' },
        { id: 'files', nom: 'Files afectades' },
        { id: 'valors', nom: 'Valors finals' },
        { id: 'resta', nom: 'La resta de la base de dades queda intacta' },
        { id: 'alterades', nom: 'Funciona també amb dades diferents' }
      ];
      const set = (id, ok, msg) => { const t = tests.find(x => x.id === id); t.ok = ok; if (msg) t.msg = msg; };
      const refPrep = prepare(ex.sql), ref = refDiff(ex);
      const p = prepare(sql);
      if (p.op === 'SELECT') throw err('Aquest exercici demana una sentència ' + refPrep.op + ', no una consulta SELECT. Pots fer servir «Executa» per provar consultes.');
      if (p.op !== refPrep.op || p.table !== refPrep.table) {
        set('tipus', false, 'S\'espera un ' + refPrep.op + (refPrep.op === 'INSERT' ? ' a ' : ' de ') + refPrep.table + ' i has escrit un ' + p.op + (p.op === 'INSERT' ? ' a ' : ' de ') + p.table + '.');
        return { ok: false, tests, warn: p.warn, esperat: ref.n };
      }
      set('tipus', true);
      const got = execDiff(p);
      if (got.invalid) throw err(got.invalid);
      const c = compareDiff(ref, got);
      set('files', c.files, c.files ? null : c.msg);
      set('valors', c.files ? c.valors : null, c.files && !c.valors ? c.msg : null);
      set('resta', !got.altres.length, got.altres.length ? 'També modifica la taula ' + got.altres.join(', ') + '.' : null);
      if (tests.slice(1, 4).every(t => t.ok) && ex.alt) {
        const name = 'alt' + (++sp);
        db.exec('SAVEPOINT ' + name);
        try {
          db.exec(C.rewrite(ex.alt));
          const r2 = execDiff(refPrep), g2 = execDiff(p);
          const c2 = compareDiff(r2, g2);
          set('alterades', c2.valors, c2.valors ? null : 'Amb les dades actuals és correcta, però no amb unes dades lleugerament diferents: ' + c2.msg.charAt(0).toLowerCase() + c2.msg.slice(1) + ' Comprova que no hagis escrit a mà codis o valors que s\'haurien d\'obtenir amb una consulta.');
        } finally { db.exec('ROLLBACK TO ' + name + '; RELEASE ' + name); }
      } else if (!ex.alt) set('alterades', true);
      const ok = tests.every(t => t.ok === true);
      return { ok, tests, warn: p.warn, esperat: ref.n, n: got.n, preview: previewOf(got) };
    }

    function previewOf(d, max) {
      max = max || 200;
      const rows = [];
      for (const [k, x] of d.upd) rows.push({ k: 'upd', b: x.b, a: x.a, ch: x.changed });
      for (const [k, b] of d.del) rows.push({ k: 'del', b });
      for (const a of d.ins) rows.push({ k: 'ins', a });
      let colsIdx;
      if (d.upd.size && !d.del.size && !d.ins.length) {
        const ch = new Set(); d.upd.forEach(x => x.changed.forEach(i => ch.add(i)));
        colsIdx = [...new Set([...d.pk.map(c => d.columnes.indexOf(c)), ...[...ch].sort((a, b) => a - b)])];
      } else colsIdx = d.comparables;
      return { taula: d.table, n: d.n, upd: d.upd.size, del: d.del.size, ins: d.ins.length, cols: colsIdx.map(i => d.columnes[i]), rows: rows.slice(0, max).map(r => ({ k: r.k, b: r.b ? colsIdx.map(i => r.b[i]) : null, a: r.a ? colsIdx.map(i => r.a[i]) : null, ch: r.ch ? r.ch.map(i => colsIdx.indexOf(i)).filter(i => i >= 0) : [] })), mes: Math.max(0, rows.length - max) };
    }

    function preview(sql) {
      const p = prepare(sql);
      if (p.op === 'SELECT') return { select: true };
      const d = execDiff(p);
      if (d.invalid) throw err(d.invalid);
      return { select: false, warn: p.warn, preview: previewOf(d), altres: d.altres };
    }

    function traduir(msg) {
      return String(msg)
        .replace(/^FOREIGN KEY constraint failed$/, 'Error de clau forana: hi ha files d\'altres taules que fan referència a les que vols esborrar o modificar, o el valor no existeix a la taula referenciada (a MySQL, error 1451 o 1452).')
        .replace(/^NOT NULL constraint failed: \w+\.(\w+)$/, 'La columna «$1» no pot quedar buida (NOT NULL).')
        .replace(/^UNIQUE constraint failed: (.*)$/, 'Valor duplicat en una clau primària o única ($1).')
        .replace(/^CHECK constraint failed: (.*)$/, 'La sentència no compleix una restricció CHECK ($1).')
        .replace(/^(\d+) values for (\d+) columns$/, 'Hi ha $1 valors per a $2 columnes.')
        .replace(/^table (\w+) has (\d+) columns but (\d+) values were supplied$/, 'La taula $1 té $2 columnes però n\'hi passes $3 valors (indica la llista de columnes).');
    }

    return { prepare, execDiff, check, preview, traduir, refDiff };
  }

  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DML = api;
})(typeof self !== 'undefined' ? self : this);
