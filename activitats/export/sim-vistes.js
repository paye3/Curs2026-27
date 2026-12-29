/* Vistes, usuaris i permisos per al simulador de MySQL del laboratori (Tema 7).
 * S'afegeix damunt de sim.js i sim-import.js: rep cada sentència i s'ocupa del que és seu
 * (CREATE/ALTER/DROP VIEW, SHOW, DESCRIBE, information_schema, INSERT/UPDATE/DELETE a través de vistes,
 * CREATE USER, GRANT, REVOKE i permisos); la resta la passa al motor d'importació.
 * Les vistes no existeixen a SQLite: cada vegada que una sentència en fa servir una, el seu SELECT s'hi incrusta
 * com a taula derivada (l'equivalent de l'algorisme MERGE/TEMPTABLE). Així, si una taula base desapareix o
 * perd una columna, la vista queda trencada com a MySQL (error 1356), i la llista de columnes queda fixada
 * en crear-la (un SELECT * no veu les columnes noves).
 * Els missatges i els codis d'error són els de MySQL 8.0 (comprovats amb un servidor real). */
(function (root) {
  'use strict';
  const S = root.ExportSim, _ = S._, PREV = S._ext;
  if (!S || !PREV) throw new Error('sim-vistes.js necessita sim.js i sim-import.js');
  const amaga = _.amagaLiterals;
  const CLI = S.CLI;
  const qn = x => '`' + String(x).replace(/`/g, '``') + '`';
  const unq = x => String(x).trim().replace(/^`|`$/g, '');
  const low = x => String(x).toLowerCase();
  const KW_ALIES = /^(ON|USING|WHERE|JOIN|INNER|LEFT|RIGHT|CROSS|NATURAL|STRAIGHT_JOIN|GROUP|ORDER|LIMIT|HAVING|UNION|SET|FOR|LOCK|WINDOW|INTO|VALUES|SELECT|WITH)$/i;
  const AGREGATS = /\b(COUNT|SUM|AVG|MIN|MAX|GROUP_CONCAT|STD|STDDEV|STDDEV_POP|STDDEV_SAMP|VARIANCE|VAR_POP|VAR_SAMP|BIT_AND|BIT_OR|BIT_XOR|JSON_ARRAYAGG|JSON_OBJECTAGG)\s*\(/i;
  class Err extends Error { constructor(codi, estat, msg) { super(msg); this.my = { codi, estat, msg }; } }
  const E = (codi, estat, msg) => new Err(codi, estat, msg);
  const sintaxi = prop => E(1064, '42000', 'You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near \'' + String(prop || '').slice(0, 40) + '\' at line 1');

  /* ---------- utilitats de text SQL ---------- */
  function parenFi(h, ini) { let d = 0; for (let j = ini; j < h.length; j++) { if (h[j] === '(') d++; else if (h[j] === ')') { d--; if (!d) return j; } } return -1; }
  // posició de la primera coincidència de re a nivell 0 de parèntesis (fora de literals), a partir de des
  function posTop(s, re, des) {
    const h = amaga(s); let d = 0;
    for (let i = 0; i < h.length; i++) {
      const c = h[i]; if (c === '(') { d++; continue; } if (c === ')') { d--; continue; }
      if (d || i < (des || 0)) continue;
      if (i && /\w/.test(h[i - 1])) continue;
      const m = h.slice(i).match(re); if (m && m.index === 0) return i;
    }
    return -1;
  }
  function divideix(text) { return _.trossos(text); }
  // separa un SELECT en parts: items, from, where, resta (GROUP BY ... ) ; i diu si té DISTINCT
  function partsSelect(sel) {
    const h = amaga(sel);
    const mm = h.match(/^\s*SELECT\s+((?:DISTINCT|ALL|DISTINCTROW|SQL_\w+|HIGH_PRIORITY|STRAIGHT_JOIN)\s+)*/i);
    if (!mm) return null;
    const distinct = /\bDISTINCT(ROW)?\b/i.test(mm[0]);
    const iF = posTop(sel, /FROM\b/i, mm[0].length);
    const claus = [/WHERE\b/i, /GROUP\s+BY\b/i, /HAVING\b/i, /ORDER\s+BY\b/i, /LIMIT\b/i, /UNION\b/i, /WINDOW\b/i, /FOR\s+UPDATE\b/i, /LOCK\s+IN\b/i];
    const pos = claus.map(re => posTop(sel, re, iF < 0 ? mm[0].length : iF));
    const fiItems = iF >= 0 ? iF : Math.min(...pos.filter(x => x >= 0).concat([sel.length]));
    const items = sel.slice(mm[0].length, fiItems);
    const fiFrom = Math.min(...pos.filter(x => x >= 0).concat([sel.length]));
    const from = iF >= 0 ? sel.slice(iF + 4, fiFrom).trim() : '';
    let where = '';
    if (pos[0] >= 0) { const fi = Math.min(...pos.slice(1).filter(x => x > pos[0]).concat([sel.length])); where = sel.slice(pos[0] + 5, fi).trim(); }
    return { distinct, items: divideix(items), from, where, group: pos[1] >= 0, having: pos[2] >= 0, order: pos[3] >= 0, limit: pos[4] >= 0, union: pos[5] >= 0, cap: mm[0] };
  }
  // àlies d'un ítem de la llista del SELECT: [expressió, àlies|null]
  function aliesItem(it) {
    const h = amaga(it.trim()); const t = it.trim();
    const m = h.match(/\s+(?:AS\s+)?(`[^`]+`|[A-Za-z_À-ÿ][\wÀ-ÿ]*|'[^']*'|"[^"]*")$/i);
    if (m && !/^(END|NULL|TRUE|FALSE|ASC|DESC)$/i.test(m[1])) {
      const pre = h.slice(0, m.index).trim();
      if (pre && (/\bAS$/i.test(h.slice(0, m.index + m[0].length - m[1].length).trim()) || /[\w`)'"]$/.test(pre))) return [t.slice(0, m.index).trim(), unq(m[1].replace(/^['"]|['"]$/g, ''))];
    }
    return [t, null];
  }
  // referències a taules d'un FROM (tant noms com subconsultes) amb posicions relatives al text
  function refsFrom(sql) {
    const h = amaga(sql), out = [];
    const re = /\b(FROM|JOIN)\b/gi; let m;
    while ((m = re.exec(h))) {
      let p = m.index + m[0].length;
      for (let g = 0; g < 50; g++) {
        while (/\s/.test(h[p] || '')) p++;
        if (h[p] === '(') {
          const fi = parenFi(h, p); if (fi < 0) break;
          const ini = p; p = fi + 1;
          const al = h.slice(p).match(/^\s+(?:AS\s+)?`?(\w+)`?/i);
          let alias = null; if (al && !KW_ALIES.test(al[1])) { alias = al[1]; p += al[0].length; }
          out.push({ sub: true, ini, fi: p, alias });
        } else {
          const nm = h.slice(p).match(/^(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?/);
          if (!nm || KW_ALIES.test(nm[2]) && !nm[1]) break;
          const ini = p; p += nm[0].length;
          const al = h.slice(p).match(/^\s+(?:AS\s+)?`?(\w+)`?/i);
          let alias = null, fiNom = p;
          if (al && !KW_ALIES.test(al[1])) { alias = al[1]; p += al[0].length; }
          out.push({ ini, fiNom, fi: p, db: nm[1] || null, nom: nm[2], alias });
        }
        const r = h.slice(p).match(/^\s*,/); if (!r) break; p += r[0].length;
      }
    }
    return out;
  }

  /* ---------- vistes de cada base de dades ---------- */
  const vistes = db => (db.vistes = db.vistes || {});
  const vistaDe = (db, nom) => db ? vistes(db)[low(nom)] || null : null;
  const dbDe = (st, ctx, nom) => { const d = S.resolDb(st, nom || ctx.db); return d || null; };
  const errNoDb = () => E(1046, '3D000', 'No database selected');
  function objecte(st, ctx, ref) { // { db, vista } | { db, taula } | { db } (inexistent)
    const db = dbDe(st, ctx, ref.db); if (!db) return { db: null };
    const v = vistaDe(db, ref.nom); if (v) return { db, vista: v };
    const t = _.resolTaula(db, ref.nom); if (t) return { db, taula: t };
    return { db };
  }
  // columnes (noms) d'un objecte del FROM
  function colsObjecte(o) { return o.vista ? o.vista.cols.map(c => c.c) : o.taula ? o.db.taules[o.taula].cols.map(c => c.c) : []; }
  function metaCol(o, c) { const l = low(c); return o.vista ? o.vista.cols.find(x => low(x.c) === l) : o.taula ? o.db.taules[o.taula].cols.find(x => low(x.c) === l) : null; }

  // text intern d'una vista: SELECT amb les columnes fixades, sobre el SELECT original com a taula derivada
  function intern(v) {
    return 'SELECT ' + v.cols.map((c, i) => qn('_v') + '.' + qn(v.origCols[i]) + ' AS ' + qn(c.c)).join(', ') + ' FROM (' + v.sel + ') AS ' + qn('_v');
  }
  // substitueix les vistes que apareixen als FROM/JOIN per taules derivades (recursivament)
  function expandeix(st, ctx, sql, usades, nivell) {
    nivell = nivell || 0;
    if (nivell > 20) throw E(1462, 'HY000', '`' + 'cadena' + '`.`v` contains view recursion');
    const refs = refsFrom(sql).filter(r => !r.sub);
    let out = sql, canvi = false;
    for (let k = refs.length - 1; k >= 0; k--) {
      const r = refs[k];
      const db = dbDe(st, ctx, r.db); if (!db) continue;
      const v = vistaDe(db, r.nom); if (!v) continue;
      usades.push({ db, v });
      const c2 = Object.assign({}, ctx, { db: db.nom });
      const inner = expandeix(st, c2, intern(v), usades, nivell + 1);
      out = out.slice(0, r.ini) + '(' + inner + ') AS ' + qn(r.alias || r.nom) + out.slice(r.fi);
      canvi = true;
    }
    return canvi ? out : sql;
  }
  // base de dades «falsa» amb les vistes com a taules, per calcular els tipus del resultat
  function dbTipus(db) {
    const taules = Object.assign({}, db.taules);
    Object.values(vistes(db)).forEach(v => { taules[v.nom] = { cols: v.cols }; });
    return { nom: db.nom, taules, rutines: db.rutines };
  }
  function corregeixTipus(st, ctx, sqlOrig, r) {
    const db = dbDe(st, ctx); if (!db || !r || !r.rows || !r.cols) return r;
    let ks; try { ks = _.tipusResultat(sqlOrig, dbTipus(db), r.cols.length); } catch (e) { return r; }
    ks.forEach((k, i) => {
      if (!k) return;
      if (k.k === 'dec') { r.rows.forEach(row => { const v = row[i]; if (v !== null && v !== undefined && /^-?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(String(v))) row[i] = Number(v).toFixed(k.s || 0); }); r.kinds[i] = k; }
      else if (k.k !== 'null') r.kinds[i] = k;
    });
    return r;
  }
  const errVistaTrencada = (db, v) => E(1356, 'HY000', 'View \'' + db.nom + '.' + v.nom + '\' references invalid table(s) or column(s) or function(s) or definer/invoker of view lack rights to use them');
  // comprova si una vista funciona; retorna null o l'error 1356
  function provaVista(st, db, v) {
    const c = { usuari: 'root', db: db.nom, on: 'prep', vars: {} };
    try { const sql = expandeix(st, c, intern(v), []); const r = PREV.sentencia(st, sql + ' LIMIT 0', c, baseActual); return r.err ? errVistaTrencada(db, v) : null; }
    catch (e) { return e instanceof Err && e.my.codi === 1356 ? e : errVistaTrencada(db, v); }
  }
  let baseActual = null;
  const rootCtx = (ctx, db) => ({ usuari: 'root', db: db ? db.nom : ctx.db, on: 'prep', vars: ctx.vars || {}, tx: ctx.tx, fkc: ctx.fkc, safe: false, avisos: [] });
  function exec(st, sql, ctx) { const r = PREV.sentencia(st, sql, ctx, baseActual); if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg); return r; }

  /* ---------- CREATE / ALTER VIEW ---------- */
  function parseVista(s) {
    const h = amaga(s);
    const m = h.match(/^(CREATE)\s+(OR\s+REPLACE\s+)?|^(ALTER)\s+/i); if (!m) return null;
    let p = m[0].length; const o = { alter: !!m[3], replace: !!m[2], algorithm: null, definer: null, security: null };
    for (let g = 0; g < 4; g++) {
      let mm;
      const resta = h.slice(p);
      if ((mm = resta.match(/^ALGORITHM\s*=\s*(UNDEFINED|MERGE|TEMPTABLE)\s+/i))) { o.algorithm = mm[1].toUpperCase(); p += mm[0].length; continue; }
      if ((mm = resta.match(/^DEFINER\s*=\s*(CURRENT_USER(?:\s*\(\s*\))?|('[^']*'|`[^`]*`|\w+)(?:\s*@\s*('[^']*'|`[^`]*`|[\w.%]+))?)\s+/i))) { const u = s.slice(p).match(/^DEFINER\s*=\s*(CURRENT_USER(?:\s*\(\s*\))?|('[^']*'|`[^`]*`|\w+)(?:\s*@\s*('[^']*'|`[^`]*`|[\w.%]+))?)/i); o.definer = /^CURRENT_USER/i.test(u[1]) ? 'CURRENT_USER' : { u: u[2].replace(/^['`]|['`]$/g, ''), h: (u[3] || '%').replace(/^['`]|['`]$/g, '') }; p += mm[0].length; continue; }
      if ((mm = resta.match(/^SQL\s+SECURITY\s+(DEFINER|INVOKER)\s+/i))) { o.security = mm[1].toUpperCase(); p += mm[0].length; continue; }
      break;
    }
    const mv = h.slice(p).match(/^VIEW\s+(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?\s*/i); if (!mv) return null;
    o.db = mv[1] || null; o.nom = mv[2]; p += mv[0].length;
    if (h[p] === '(') { const fi = parenFi(h, p); if (fi < 0) throw sintaxi(s.slice(p)); o.colList = s.slice(p + 1, fi).split(',').map(unq); p = fi + 1; }
    const ma = h.slice(p).match(/^\s*AS\s+/i); if (!ma) throw sintaxi(s.slice(p));
    p += ma[0].length;
    let sel = s.slice(p).trim();
    const mc = amaga(sel).match(/\s+WITH\s+(?:(CASCADED|LOCAL)\s+)?CHECK\s+OPTION\s*$/i);
    o.check = null;
    if (mc) { o.check = (mc[1] || 'CASCADED').toUpperCase(); sel = sel.slice(0, mc.index).trim(); }
    if (!/^\(?\s*(SELECT|WITH|TABLE|VALUES)\b/i.test(sel)) throw sintaxi(sel);
    o.sel = sel;
    return o;
  }
  function analitza(st, ctx, db, o) {
    const c = Object.assign(rootCtx(ctx, db), { usuari: 'root' });
    // primer, que la consulta funcioni (amb les vistes que faci servir)
    const usades = [];
    const sqlExp = expandeix(st, c, o.sel, usades);
    for (const u of usades) { const e = provaVista(st, u.db, u.v); if (e) throw e; }
    const r = PREV.sentencia(st, sqlExp, c, baseActual);
    if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg);
    const origCols = r.cols.slice();
    let noms = o.colList || origCols.slice();
    if (o.colList && o.colList.length !== origCols.length) throw E(1353, 'HY000', 'In definition of view, derived table or common table expression, SELECT list and column names list have different column counts');
    const vist = new Set();
    for (const n of noms) { if (vist.has(low(n))) throw E(1060, '42S21', 'Duplicate column name \'' + n + '\''); vist.add(low(n)); }
    if (!o.colList) { /* ja comprovat */ } else { const v2 = new Set(); for (const n of origCols) { if (v2.has(low(n))) throw E(1060, '42S21', 'Duplicate column name \'' + n + '\''); v2.add(low(n)); } }
    // tipus de cada columna
    let ks = []; try { ks = _.tipusResultat(o.sel, dbTipus(db), origCols.length); } catch (e) { ks = []; }
    const P = partsSelect(o.sel.replace(/^\(\s*/, '').replace(/\s*\)$/, ''));
    // referències del FROM i àlies
    const refs = P ? refsFrom('SELECT 1 FROM ' + P.from).map(x => Object.assign({}, x, { obj: x.sub ? null : objecte(st, Object.assign({}, ctx, { db: db.nom }), x) })) : [];
    const aliesRef = x => low(x.alias || x.nom);
    // ítems amb * expandit
    const items = [];
    if (P) P.items.forEach(it => {
      const [ex, al] = aliesItem(it);
      const mm = ex.match(/^(?:`?(\w+)`?\.)?\*$/);
      if (mm) { refs.filter(x => !x.sub && (!mm[1] || aliesRef(x) === low(mm[1]))).forEach(x => colsObjecte(x.obj).forEach(cn => items.push({ ex: qn(x.alias || x.nom) + '.' + qn(cn), ref: x, col: cn }))); return; }
      const sm = ex.match(/^(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?$/);
      let ref = null, col = null;
      if (sm && !/^\d+$/.test(sm[2]) && !/^(NULL|TRUE|FALSE)$/i.test(sm[2])) {
        const cands = refs.filter(x => !x.sub && x.obj && (sm[1] ? aliesRef(x) === low(sm[1]) : colsObjecte(x.obj).some(cn => low(cn) === low(sm[2]))));
        if (cands.length === 1 && colsObjecte(cands[0].obj).some(cn => low(cn) === low(sm[2]))) { ref = cands[0]; col = colsObjecte(ref.obj).find(cn => low(cn) === low(sm[2])); }
      }
      items.push({ ex, al, ref, col });
    });
    const cols = noms.map((n, i) => {
      const it = items[i] || {};
      const k = ks[i] || r.kinds[i] || { k: 'str' };
      const base = it.ref && it.ref.obj ? metaCol(it.ref.obj, it.col) : null;
      const tipus = base ? base.t : k.k === 'int' ? (/^\s*COUNT\s*\(/i.test(it.ex || '') ? 'bigint' : 'int') : k.k === 'dec' ? 'decimal(' + (32) + ',' + (k.s || 0) + ')' : k.k === 'real' ? 'double' : k.k === 'date' ? 'date' : 'varchar(255)';
      return Object.assign({ c: n, k: k.k === 'null' ? 'str' : k.k, s: k.s || 0, t: tipus, nn: base ? !!base.nn && !(it.ref && esCostatNull(P, it.ref)) : /^\s*COUNT\s*\(/i.test(it.ex || ''), teDef: base ? (base.teDef || !!base.ai) : false, def: base ? (base.ai ? '0' : base.def) : null });
    });
    // actualitzable?
    let motiu = null;
    if (!P) motiu = 'sintaxi';
    else if (P.distinct) motiu = 'DISTINCT';
    else if (P.group || P.having) motiu = 'GROUP BY';
    else if (P.union) motiu = 'UNION';
    else if (P.limit) motiu = 'LIMIT';
    else if (P.items.some(it => AGREGATS.test(amaga(it)))) motiu = 'agregació';
    else if (P.items.some(it => /\(\s*SELECT\b/i.test(amaga(it)))) motiu = 'subconsulta';
    else if (refs.some(x => x.sub)) motiu = 'taula derivada';
    else if (P.from && /\b(LEFT|RIGHT)\s+(OUTER\s+)?JOIN\b/i.test(amaga(P.from))) motiu = 'OUTER JOIN';
    else if (!refs.length) motiu = 'sense taules';
    else if (refs.some(x => x.obj && x.obj.vista && !x.obj.vista.upd)) motiu = 'vista no actualitzable';
    else if (refs.some(x => !x.obj || (!x.obj.vista && !x.obj.taula))) motiu = 'desconeguda';
    if ((o.algorithm || 'UNDEFINED') === 'TEMPTABLE' && !motiu) motiu = 'TEMPTABLE';
    const mergeable = P && !P.distinct && !P.group && !P.having && !P.union && !P.limit && !P.items.some(it => AGREGATS.test(amaga(it))) && !refs.some(x => x.sub);
    return { origCols, cols, items, refs, where: P ? P.where : '', from: P ? P.from : '', upd: !motiu, motiu, mergeable, usades };
  }
  function esCostatNull(P, ref) { // columnes del costat opcional d'un LEFT/RIGHT JOIN
    if (!P) return false; const h = amaga(P.from); const nom = ref.alias || ref.nom;
    const re = new RegExp('\\b(LEFT|RIGHT)\\s+(OUTER\\s+)?JOIN\\s+(`?\\w+`?\\s*\\.\\s*)?`?\\w+`?(\\s+(AS\\s+)?`?' + nom + '`?)?\\b', 'i');
    return re.test(h) && new RegExp('JOIN\\s+(`?\\w+`?\\s*\\.\\s*)?`?(' + nom + '|' + ref.nom + ')`?', 'i').test(h);
  }
  function definerDe(ctx, o, vell) {
    if (o.definer && o.definer !== 'CURRENT_USER') return o.definer;
    if (vell && !o.definer) return vell.definer;
    return { u: ctx.usuari || 'root', h: '%' };
  }
  function createView(st, s, ctx, av) {
    const o = parseVista(s); if (!o) return null;
    const db = dbDe(st, ctx, o.db); if (!db) throw o.db ? E(1049, '42000', 'Unknown database \'' + o.db + '\'') : errNoDb();
    if (ctx.usuari !== 'root' && !teGrant(st, ctx.usuari, db.nom, o.nom, 'CREATE VIEW')) throw E(1142, '42000', 'CREATE VIEW command denied to user \'' + ctx.usuari + '\'@\'' + CLI + '\' for table \'' + o.nom + '\'');
    const vell = vistaDe(db, o.nom);
    const taula = _.resolTaula(db, o.nom);
    if (o.alter) { if (!vell) throw E(1146, '42S02', 'Table \'' + db.nom + '.' + o.nom + '\' doesn\'t exist'); }
    else if (taula) throw o.replace ? E(1347, 'HY000', '\'' + db.nom + '.' + taula + '\' is not VIEW') : E(1050, '42S01', 'Table \'' + taula + '\' already exists');
    else if (vell && !o.replace) throw E(1050, '42S01', 'Table \'' + vell.nom + '\' already exists');
    if (o.alter && taula && !vell) throw E(1347, 'HY000', '\'' + db.nom + '.' + taula + '\' is not VIEW');
    const nom = vell && (o.replace || o.alter) ? vell.nom : o.nom;
    // una vista no es pot definir a partir d'ella mateixa
    if (vell && refsFrom(o.sel).some(x => !x.sub && low(x.nom) === low(nom) && (!x.db || low(x.db) === low(db.nom)))) {
      // MySQL ho detecta en reemplaçar-la (la vista encara existeix)
      throw E(1146, '42S02', 'Table \'' + db.nom + '.' + nom + '\' doesn\'t exist');
    }
    const a = analitza(st, ctx, db, o);
    let alg = o.algorithm || 'UNDEFINED';
    if (alg === 'MERGE' && !a.mergeable) { av.push(['Warning', 1354, 'View merge algorithm can\'t be used here for now (assumed undefined algorithm)']); alg = 'UNDEFINED'; }
    if (o.check && !a.upd) throw E(1368, 'HY000', 'CHECK OPTION on non-updatable view \'' + db.nom + '.' + nom + '\'');
    const v = { nom, sel: o.sel, colList: o.colList || null, origCols: a.origCols, cols: a.cols, items: a.items.map(x => ({ ex: x.ex, ref: x.ref ? { nom: x.ref.nom, db: x.ref.db, alias: x.ref.alias } : null, col: x.col })),
      refs: a.refs.map(x => ({ nom: x.nom, db: x.db, alias: x.alias, sub: !!x.sub })), from: a.from, where: a.where, upd: a.upd, motiu: a.motiu,
      algorithm: alg, definer: definerDe(ctx, o, vell), security: o.security || (o.alter && vell && !o.security ? 'DEFINER' : 'DEFINER'), check: o.check, creada: vell ? vell.creada : _.hora() };
    if (o.alter && vell && !o.security) v.security = 'DEFINER';
    vistes(db)[low(nom)] = v;
    _.registra(st, { tipus: 'vista', accio: o.alter ? 'alter' : vell ? 'replace' : 'create', db: db.nom, nom, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }
  function dropView(st, s, ctx, av) {
    const m = s.match(/^DROP\s+VIEW\s+(IF\s+EXISTS\s+)?([\s\S]+?)(\s+(RESTRICT|CASCADE))?$/i); if (!m) return null;
    const noms = divideix(m[2]).map(x => { const mm = x.match(/^(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?$/); if (!mm) throw sintaxi(x); return { db: mm[1] || null, nom: mm[2] }; });
    const falten = [], trobades = [];
    for (const n of noms) {
      const db = dbDe(st, ctx, n.db); if (!db) { if (!n.db) throw errNoDb(); falten.push((n.db) + '.' + n.nom); continue; }
      const v = vistaDe(db, n.nom);
      if (!v) { falten.push(db.nom + '.' + n.nom); continue; }
      trobades.push({ db, v });
    }
    if (falten.length && !m[1]) throw E(1051, '42S02', 'Unknown table \'' + falten.join(',') + '\'');
    falten.forEach(f => av.push(['Note', 1051, 'Unknown table \'' + f + '\'']));
    trobades.forEach(({ db, v }) => { delete vistes(db)[low(v.nom)]; _.registra(st, { tipus: 'vista', accio: 'drop', db: db.nom, nom: v.nom, usuari: ctx.usuari, on: ctx.on }); });
    return { afectades: 0 };
  }
  function textCreate(db, v) {
    const items = v.cols.map((c, i) => { const it = v.items[i]; const ex = it && it.ref ? qn(it.ref.alias || it.ref.nom) + '.' + qn(it.col) : it ? normalitza(it.ex) : qn(v.origCols[i]); return ex + ' AS ' + qn(c.c); });
    const P = partsSelect(v.sel.replace(/^\(\s*/, '').replace(/\s*\)$/, ''));
    let resta = '';
    if (P) { const h = amaga(v.sel); const iF = posTop(v.sel, /FROM\b/i, P.cap.length); resta = iF >= 0 ? ' ' + v.sel.slice(iF).replace(/^FROM\b/i, 'from').replace(/\bWHERE\b/i, 'where') : ''; void h; }
    const d = v.definer;
    return 'CREATE ALGORITHM=' + v.algorithm + ' DEFINER=' + qn(d.u) + '@' + qn(d.h) + ' SQL SECURITY ' + v.security + ' VIEW ' + qn(v.nom) + ' AS select ' + (P && P.distinct ? 'distinct ' : '') + items.join(',') + resta + (v.check ? ' WITH ' + v.check + ' CHECK OPTION' : '');
  }
  function normalitza(ex) { // `a`.`b` en lloc de a.b, per semblar-se al text que desa MySQL
    const m = ex.match(/^(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?$/);
    if (m && !/^\d+$/.test(m[2])) return (m[1] ? qn(m[1]) + '.' : '') + qn(m[2]);
    return ex;
  }

  /* ---------- SHOW, DESCRIBE, CHECK TABLE ---------- */
  function showCreate(st, s, ctx) {
    const m = s.match(/^SHOW\s+CREATE\s+(VIEW|TABLE)\s+(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?$/i); if (!m) return null;
    const db = dbDe(st, ctx, m[2]); if (!db) throw m[2] ? E(1049, '42000', 'Unknown database \'' + m[2] + '\'') : errNoDb();
    const v = vistaDe(db, m[3]);
    if (!v) { if (/VIEW/i.test(m[1])) { const t = _.resolTaula(db, m[3]); if (t) throw E(1347, 'HY000', '\'' + db.nom + '.' + t + '\' is not VIEW'); throw E(1146, '42S02', 'Table \'' + db.nom + '.' + m[3] + '\' doesn\'t exist'); } return null; }
    comprovaVeure(st, ctx, db, v.nom);
    const e = provaVista(st, db, v);
    if (e && /VIEW/i.test(m[1])) throw e;
    return _.taulaSimple(['View', 'Create View', 'character_set_client', 'collation_connection'], [[v.nom, textCreate(db, v), 'utf8mb4', 'utf8mb4_0900_ai_ci']]);
  }
  function filtraLike(noms, pat) { if (!pat) return noms; const re = new RegExp('^' + pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i'); return noms.filter(n => re.test(n)); }
  function showTables(st, s, ctx) {
    const m = s.match(/^SHOW\s+(FULL\s+)?TABLES(?:\s+(?:FROM|IN)\s+`?(\w+)`?)?(?:\s+LIKE\s+'([^']*)'|\s+WHERE\s+([\s\S]+))?$/i); if (!m) return null;
    const db = dbDe(st, ctx, m[2]); if (!db) throw m[2] ? E(1049, '42000', 'Unknown database \'' + m[2] + '\'') : errNoDb();
    let llista = Object.keys(db.taules).filter(t => !/^__/.test(t)).map(t => [t, 'BASE TABLE']).concat(Object.values(vistes(db)).map(v => [v.nom, 'VIEW']));
    if (usuariLimitat(st, ctx.usuari)) llista = llista.filter(([t]) => potVeure(st, ctx.usuari, db.nom, t));
    llista.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    const col = 'Tables_in_' + db.nom;
    if (m[3] !== undefined) { const ok = new Set(filtraLike(llista.map(x => x[0]), m[3])); llista = llista.filter(x => ok.has(x[0])); }
    if (m[4]) {
      const w = m[4].trim(); let mm;
      if ((mm = w.match(/^`?Table_type`?\s*(=|<>|!=)\s*'([^']*)'$/i))) llista = llista.filter(x => (low(x[1]) === low(mm[2])) === (mm[1] === '='));
      else if ((mm = w.match(/^`?Tables_in_\w+`?\s+LIKE\s+'([^']*)'$/i))) { const ok = new Set(filtraLike(llista.map(x => x[0]), mm[1])); llista = llista.filter(x => ok.has(x[0])); }
      else if (!/^`?Table_type`?/i.test(w)) throw E(1054, '42S22', 'Unknown column \'' + w.split(/\s/)[0].replace(/`/g, '') + '\' in \'where clause\'');
      else throw sintaxi(w);
    }
    return m[1] ? _.taulaSimple([col, 'Table_type'], llista) : _.taulaSimple([col], llista.map(x => [x[0]]));
  }
  function describe(st, s, ctx) {
    const m = s.match(/^(?:DESCRIBE|DESC|EXPLAIN|SHOW\s+(?:FULL\s+)?(?:COLUMNS|FIELDS)\s+(?:FROM|IN))\s+(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?(?:\s+(?:FROM|IN)\s+`?(\w+)`?)?\s*$/i); if (!m) return null;
    const db = dbDe(st, ctx, m[3] || m[1]); if (!db) return null;
    const v = vistaDe(db, m[2]);
    if (!v) { if (usuariLimitat(st, ctx.usuari) && _.resolTaula(db, m[2])) comprovaVeure(st, ctx, db, m[2]); return null; }
    comprovaVeure(st, ctx, db, v.nom);
    const e = provaVista(st, db, v); if (e) throw e;
    const rows = v.cols.map(c => [c.c, c.t, c.nn ? 'NO' : 'YES', '', c.teDef ? (c.def === null ? null : String(c.def)) : (c.nn ? null : null), '']);
    return _.taulaSimple(['Field', 'Type', 'Null', 'Key', 'Default', 'Extra'], rows);
  }
  function checkTable(st, s, ctx) {
    const m = s.match(/^CHECK\s+TABLES?\s+([\s\S]+?)(?:\s+(?:QUICK|FAST|MEDIUM|EXTENDED|CHANGED|FOR\s+UPGRADE))*$/i); if (!m) return null;
    const rows = [];
    divideix(m[1]).forEach(x => {
      const mm = x.match(/^(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?$/); if (!mm) throw sintaxi(x);
      const db = dbDe(st, ctx, mm[1]); const nomC = (db ? db.nom : (mm[1] || '')) + '.' + mm[2];
      if (!db) { rows.push([nomC, 'check', 'Error', 'No database selected'], [nomC, 'check', 'status', 'Operation failed']); return; }
      const v = vistaDe(db, mm[2]);
      if (v) { const e = provaVista(st, db, v); if (e) rows.push([db.nom + '.' + v.nom, 'check', 'Error', e.my.msg], [db.nom + '.' + v.nom, 'check', 'error', 'Corrupt']); else rows.push([db.nom + '.' + v.nom, 'check', 'status', 'OK']); return; }
      const t = _.resolTaula(db, mm[2]);
      if (t) rows.push([db.nom + '.' + t, 'check', 'status', 'OK']);
      else rows.push([db.nom + '.' + mm[2], 'check', 'Error', 'Table \'' + db.nom + '.' + mm[2] + '\' doesn\'t exist'], [db.nom + '.' + mm[2], 'check', 'status', 'Operation failed']);
    });
    return _.taulaSimple(['Table', 'Op', 'Msg_type', 'Msg_text'], rows);
  }

  /* ---------- information_schema (VIEWS, TABLES, COLUMNS) ---------- */
  const IS = {
    views: ['TABLE_CATALOG', 'TABLE_SCHEMA', 'TABLE_NAME', 'VIEW_DEFINITION', 'CHECK_OPTION', 'IS_UPDATABLE', 'DEFINER', 'SECURITY_TYPE', 'CHARACTER_SET_CLIENT', 'COLLATION_CONNECTION'],
    tables: ['TABLE_CATALOG', 'TABLE_SCHEMA', 'TABLE_NAME', 'TABLE_TYPE', 'ENGINE', 'TABLE_ROWS', 'TABLE_COMMENT'],
    columns: ['TABLE_CATALOG', 'TABLE_SCHEMA', 'TABLE_NAME', 'COLUMN_NAME', 'ORDINAL_POSITION', 'COLUMN_DEFAULT', 'IS_NULLABLE', 'DATA_TYPE', 'COLUMN_TYPE', 'COLUMN_KEY']
  };
  const IS_EXTRA = {};   // altres capes (triggers...) hi afegeixen taules: nom -> funció(st, ctx) que retorna les files
  function filesIS(st, ctx, taula) {
    if (IS_EXTRA[taula]) return IS_EXTRA[taula](st, ctx);
    const out = [];
    const lim = usuariLimitat(st, ctx.usuari);
    const perNom = l => l.slice().sort((a, b) => (a.nom || a) < (b.nom || b) ? -1 : (a.nom || a) > (b.nom || b) ? 1 : 0);
    for (const db of Object.values(st.dbs).sort((a, b) => a.nom < b.nom ? -1 : 1)) {
      const veu = t => !lim || potVeure(st, ctx.usuari, db.nom, t);
      if (taula === 'views') perNom(Object.values(vistes(db))).filter(v => veu(v.nom)).forEach(v => out.push(['def', db.nom, v.nom, textCreate(db, v).replace(/^[\s\S]*? VIEW `[^`]+` AS /, '').replace(/ WITH \w+ CHECK OPTION$/, ''), v.check || 'NONE', v.upd ? 'YES' : 'NO', v.definer.u + '@' + v.definer.h, v.security, 'utf8mb4', 'utf8mb4_0900_ai_ci']));
      if (taula === 'tables') {
        const tt = Object.keys(db.taules).filter(t => !/^__/.test(t) && veu(t)).map(t => ['def', db.nom, t, 'BASE TABLE', 'InnoDB', _.nFiles(db, t), '']).concat(Object.values(vistes(db)).filter(v => veu(v.nom)).map(v => ['def', db.nom, v.nom, 'VIEW', null, null, 'VIEW']));
        tt.sort((a, b) => a[2] < b[2] ? -1 : 1).forEach(x => out.push(x));
      }
      if (taula === 'columns') {
        Object.keys(db.taules).filter(t => !/^__/.test(t) && veu(t)).forEach(t => { const T = db.taules[t]; T.cols.forEach((c, i) => out.push(['def', db.nom, t, c.c, i + 1, c.teDef ? c.def : null, c.nn ? 'NO' : 'YES', c.t.split(/[( ]/)[0], c.t, T.meta.pk.some(p => low(p) === low(c.c)) ? 'PRI' : ''])); });
        Object.values(vistes(db)).filter(v => veu(v.nom)).forEach(v => v.cols.forEach((c, i) => out.push(['def', db.nom, v.nom, c.c, i + 1, c.teDef ? c.def : null, c.nn ? 'NO' : 'YES', c.t.split(/[( ]/)[0], c.t, ''])));
      }
    }
    return out;
  }
  function infoSchema(st, s, ctx) {
    const h = amaga(s);
    if (!new RegExp('\\binformation_schema\\s*\\.\\s*`?(' + Object.keys(IS).join('|') + ')\\b', 'i').test(h)) {
      if (/\binformation_schema\s*\./i.test(h)) throw E(1109, '42S02', 'Unknown table in information_schema (laboratori: només ' + Object.keys(IS).map(x => x.toUpperCase()).join(', ') + ')');
      return null;
    }
    const db = dbDe(st, ctx) || S.resolDb(st, 'cadena');
    const creades = [];
    let sql = s;
    for (const t of Object.keys(IS)) {
      const re = new RegExp('`?information_schema`?\\s*\\.\\s*`?' + t + '`?\\b', 'gi');
      if (!re.test(amaga(sql))) continue;
      const nom = '__is_' + t;
      db.sql.run('DROP TABLE IF EXISTS "' + nom + '"');
      db.sql.run('CREATE TEMP TABLE "' + nom + '" (' + IS[t].map(c => '"' + c + '" ' + (/ORDINAL|ROWS|ACTION_ORDER/.test(c) ? 'INTEGER' : 'TEXT COLLATE NOCASE')).join(', ') + ')');
      filesIS(st, ctx, t).forEach(r => db.sql.run('INSERT INTO "' + nom + '" VALUES (' + r.map(() => '?').join(',') + ')', r));
      creades.push(nom);
      sql = sql.replace(new RegExp('`?information_schema`?\\s*\\.\\s*`?' + t + '`?\\b', 'gi'), nom);
    }
    try {
      const c = Object.assign({}, ctx, { db: db.nom, usuari: 'root' });
      const r = PREV.sentencia(st, sql, c, baseActual);
      if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg.replace(/__is_(\w+)/g, 'information_schema.$1'));
      const tots = new Set([].concat(...Object.values(IS)));
      if (r.cols) r.cols = r.cols.map(c2 => tots.has(c2.toUpperCase()) ? c2.toUpperCase() : c2);
      return r;
    } finally { creades.forEach(n => { try { db.sql.run('DROP TABLE IF EXISTS "' + n + '"'); } catch (e) { /* res */ } }); }
  }

  /* ---------- usuaris i permisos ---------- */
  // st.users[nom] = { pass, host, grants:[{privs:[..], db, obj}], creat:true }   (els usuaris de fàbrica no es limiten)
  const usuariLimitat = (st, u) => !!(st.users[u] && st.users[u].creat);
  function teGrant(st, u, db, obj, priv) {
    const U = st.users[u]; if (!U) return false; if (!U.creat) return u === 'root' || priv === 'SELECT';
    return (U.grants || []).some(g => !g.tipus && (g.db === '*' || low(g.db) === low(db)) && (g.obj === '*' || low(g.obj) === low(obj)) && (g.privs.includes('ALL') || g.privs.includes(priv)));
  }
  const potVeure = (st, u, db, obj) => { const U = st.users[u]; return !U || !U.creat || (U.grants || []).some(g => !g.tipus && (g.db === '*' || low(g.db) === low(db)) && (g.obj === '*' || low(g.obj) === low(obj))); };
  function comprovaVeure(st, ctx, db, obj) {
    if (!usuariLimitat(st, ctx.usuari)) return;
    if (!teGrant(st, ctx.usuari, db.nom, obj, 'SELECT')) throw E(1142, '42000', 'SELECT command denied to user \'' + ctx.usuari + '\'@\'' + CLI + '\' for table \'' + obj + '\'');
  }
  // comprova els permisos de SELECT de totes les taules i vistes que apareixen a la sentència (també dins de subconsultes)
  function comprovaSelect(st, ctx, sql, ordre) {
    if (!usuariLimitat(st, ctx.usuari)) return;
    for (const r of refsFrom(sql)) {
      if (r.sub) continue;
      const o = objecte(st, ctx, r); if (!o.db) continue;
      const nom = o.vista ? o.vista.nom : o.taula || r.nom;
      if (!o.vista && !o.taula) continue; // l'error de taula inexistent el donarà la consulta
      if (!teGrant(st, ctx.usuari, o.db.nom, nom, ordre || 'SELECT')) throw E(1142, '42000', (ordre || 'SELECT') + ' command denied to user \'' + ctx.usuari + '\'@\'' + CLI + '\' for table \'' + nom + '\'');
      if (o.vista && o.vista.security === 'INVOKER') {
        try { comprovaSelect(st, Object.assign({}, ctx, { db: o.db.nom }), o.vista.sel, 'SELECT'); }
        catch (e) { if (e && e.my && e.my.codi === 1142) throw E(1356, 'HY000', 'View \'' + o.db.nom + '.' + o.vista.nom + '\' references invalid table(s) or column(s) or function(s) or definer/invoker of view lack rights to use them'); throw e; }
      }
    }
  }
  const usuariHost = x => { const m = x.trim().match(/^('[^']*'|`[^`]*`|"[^"]*"|[\w.$-]+)(?:\s*@\s*('[^']*'|`[^`]*`|"[^"]*"|[\w.%$-]+))?$/); if (!m) return null; const t = y => y.replace(/^['`"]|['`"]$/g, ''); return { u: t(m[1]), h: m[2] ? t(m[2]) : '%' }; };
  function nomesRoot(ctx, ordre) { if (ctx.usuari !== 'root') throw E(1227, '42000', 'Access denied; you need (at least one of) the ' + ordre + ' privilege(s) for this operation'); }
  function usuaris(st, s, ctx, av) {
    let m;
    if ((m = s.match(/^CREATE\s+USER\s+(IF\s+NOT\s+EXISTS\s+)?([\s\S]+?)\s+IDENTIFIED\s+BY\s+'([^']*)'$/i))) {
      nomesRoot(ctx, 'CREATE USER');
      const uh = usuariHost(m[2]); if (!uh) throw sintaxi(m[2]);
      if (st.users[uh.u]) { if (m[1]) { av.push(['Note', 3163, 'Authorization ID \'' + uh.u + '\'@\'' + uh.h + '\' already exists.']); return { afectades: 0 }; } throw E(1396, 'HY000', 'Operation CREATE USER failed for \'' + uh.u + '\'@\'' + uh.h + '\''); }
      st.users[uh.u] = { pass: m[3], host: uh.h, grants: [], creat: true, file: false, process: false };
      _.registra(st, { tipus: 'usuari', accio: 'create', usuari: uh.u, host: uh.h, per: ctx.usuari });
      return { afectades: 0 };
    }
    if (/^CREATE\s+USER\b/i.test(s)) throw E(1064, '42000', 'You have an error in your SQL syntax (laboratori: CREATE USER \'nom\'@\'%\' IDENTIFIED BY \'contrasenya\')');
    if ((m = s.match(/^DROP\s+USER\s+(IF\s+EXISTS\s+)?([\s\S]+)$/i))) {
      nomesRoot(ctx, 'CREATE USER');
      for (const x of divideix(m[2])) { const uh = usuariHost(x); if (!uh) throw sintaxi(x); const U = st.users[uh.u]; if (!U || !U.creat) { if (m[1]) { av.push(['Note', 3162, 'Authorization ID \'' + uh.u + '\'@\'' + uh.h + '\' does not exist.']); continue; } throw E(1396, 'HY000', 'Operation DROP USER failed for \'' + uh.u + '\'@\'' + uh.h + '\''); } delete st.users[uh.u]; _.registra(st, { tipus: 'usuari', accio: 'drop', usuari: uh.u }); }
      return { afectades: 0 };
    }
    if ((m = s.match(/^(GRANT|REVOKE)\s+([\w\s,]+?)\s+ON\s+(?:(TABLE|PROCEDURE|FUNCTION)\s+)?(\*|`?\w+`?)(?:\s*\.\s*(\*|`?\w+`?))?\s+(TO|FROM)\s+([\s\S]+?)(\s+WITH\s+GRANT\s+OPTION)?$/i))) {
      const grant = /GRANT/i.test(m[1]);
      if ((grant && !/TO/i.test(m[6])) || (!grant && !/FROM/i.test(m[6]))) throw sintaxi(m[6]);
      nomesRoot(ctx, 'GRANT OPTION');
      const privs = m[2].split(',').map(x => x.trim().toUpperCase().replace(/\s+/g, ' ')).map(x => x === 'ALL PRIVILEGES' ? 'ALL' : x);
      const valids = ['ALL', 'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'ALTER', 'INDEX', 'CREATE VIEW', 'SHOW VIEW', 'TRIGGER', 'EXECUTE', 'CREATE ROUTINE', 'ALTER ROUTINE', 'REFERENCES', 'EVENT', 'LOCK TABLES'];
      privs.forEach(p => { if (!valids.includes(p)) throw sintaxi(p); });
      let dbn, obj;
      if (m[5] === undefined) { if (m[4] === '*') { dbn = ctx.db || '*'; obj = '*'; } else { dbn = ctx.db; obj = unq(m[4]); if (!dbn) throw errNoDb(); } }
      else { dbn = unq(m[4]); obj = unq(m[5]); }
      let db = null;
      if (dbn !== '*') { db = S.resolDb(st, dbn); if (!db) { if (obj !== '*') throw E(1146, '42S02', 'Table \'' + dbn + '.' + obj + '\' doesn\'t exist'); } else dbn = db.nom; }
      if (db && obj !== '*') { const v = vistaDe(db, obj), t = _.resolTaula(db, obj); if (!v && !t) throw E(1146, '42S02', 'Table \'' + db.nom + '.' + obj + '\' doesn\'t exist'); obj = v ? v.nom : t; }
      for (const x of divideix(m[7])) {
        const uh = usuariHost(x); if (!uh) throw sintaxi(x);
        const U = st.users[uh.u];
        if (!U) throw grant ? E(1410, '42000', 'You are not allowed to create a user with GRANT') : E(1141, '42000', 'There is no such grant defined for user \'' + uh.u + '\' on host \'' + uh.h + '\'');
        if (!U.creat) throw E(1227, '42000', 'Access denied; (laboratori: els permisos dels usuaris root, copies i app no es poden canviar)');
        if (low(U.host) !== low(uh.h)) throw grant ? E(1410, '42000', 'You are not allowed to create a user with GRANT') : E(1141, '42000', 'There is no such grant defined for user \'' + uh.u + '\' on host \'' + uh.h + '\'');
        if (grant) {
          let g = U.grants.find(y => !y.tipus && low(y.db) === low(dbn) && low(y.obj) === low(obj));
          if (!g) { g = { db: dbn, obj, privs: [] }; U.grants.push(g); }
          privs.forEach(p => { if (!g.privs.includes(p)) g.privs.push(p); });
        } else {
          const g = U.grants.find(y => !y.tipus && low(y.db) === low(dbn) && low(y.obj) === low(obj));
          if (!g || !privs.some(p => p === 'ALL' || g.privs.includes(p))) throw E(1147, '42000', 'There is no such grant defined for user \'' + uh.u + '\' on host \'' + uh.h + '\' on table \'' + obj + '\'');
          g.privs = privs.includes('ALL') ? [] : g.privs.filter(p => !privs.includes(p));
          if (!g.privs.length) U.grants.splice(U.grants.indexOf(g), 1);
        }
        _.registra(st, { tipus: grant ? 'grant' : 'revoke', usuari: uh.u, privs, db: dbn, obj, per: ctx.usuari });
      }
      return { afectades: 0 };
    }
    if ((m = s.match(/^SHOW\s+GRANTS(?:\s+FOR\s+([\s\S]+))?$/i))) {
      let uh;
      if (!m[1] || /^CURRENT_USER(\s*\(\s*\))?$/i.test(m[1].trim())) { if (!usuariLimitat(st, ctx.usuari)) return null; uh = { u: ctx.usuari, h: st.users[ctx.usuari].host }; }
      else { uh = usuariHost(m[1]); if (!uh) throw sintaxi(m[1]); }
      const U = st.users[uh.u];
      if (!U || !U.creat) { if (U && uh.u === ctx.usuari) return null; if (U) { if (ctx.usuari !== 'root') throw E(1044, '42000', 'Access denied for user \'' + ctx.usuari + '\'@\'%\' to database \'mysql\''); return null; } throw E(1141, '42000', 'There is no such grant defined for user \'' + uh.u + '\' on host \'' + uh.h + '\''); }
      if (low(U.host) !== low(uh.h)) throw E(1141, '42000', 'There is no such grant defined for user \'' + uh.u + '\' on host \'' + uh.h + '\'');
      if (ctx.usuari !== 'root' && ctx.usuari !== uh.u) throw E(1044, '42000', 'Access denied for user \'' + ctx.usuari + '\'@\'%\' to database \'mysql\'');
      const qh = qn(uh.u) + '@' + qn(U.host);
      const rows = [['GRANT USAGE ON *.* TO ' + qh]].concat(U.grants.map(g => ['GRANT ' + (g.privs.includes('ALL') ? 'ALL PRIVILEGES' : g.privs.join(', ')) + ' ON ' + (g.tipus ? g.tipus + ' ' : '') + (g.db === '*' ? '*' : qn(g.db)) + '.' + (g.obj === '*' ? '*' : qn(g.obj)) + ' TO ' + qh]));
      return _.taulaSimple(['Grants for ' + uh.u + '@' + U.host], rows);
    }
    return null;
  }

  /* ---------- INSERT, UPDATE i DELETE a través de vistes ---------- */
  // substitueix les columnes de la vista (soles o amb l'àlies de la vista) per la seva expressió a la taula de sota
  function substitueix(expr, v, aliesVista) {
    if (!expr) return expr;
    const h = amaga(expr), noms = new Set(aliesVista.map(low));
    const mapa = new Map(v.cols.map((c, i) => [low(c.c), i]));
    let out = '', k = 0;
    const re = /(`[^`]+`|\b[A-Za-z_][\w$]*\b)(\s*\.\s*(`[^`]+`|\b[A-Za-z_][\w$]*\b))?/g; let m;
    while ((m = re.exec(h))) {
      if (/^\s*\(/.test(h.slice(m.index + m[0].length)) && !m[2]) continue; // funció
      if (m.index && /[.\w`]/.test(h[m.index - 1])) continue;
      let q = null, c;
      if (m[2]) { q = unq(expr.substr(m.index, m[1].length)); c = unq(expr.substr(m.index + m[0].length - m[3].length, m[3].length)); }
      else c = unq(expr.substr(m.index, m[1].length));
      if (q && !noms.has(low(q))) continue;
      if (!mapa.has(low(c))) continue;
      const it = v.items[mapa.get(low(c))];
      const rep = it && it.ref ? qn(it.ref.alias || it.ref.nom) + '.' + qn(it.col) : '(' + (it ? it.ex : qn(c)) + ')';
      out += expr.slice(k, m.index) + rep; k = m.index + m[0].length;
    }
    return out + expr.slice(k);
  }
  const refText = r => (r.db ? qn(r.db) + '.' : '') + qn(r.nom) + (r.alias && low(r.alias) !== low(r.nom) ? ' AS ' + qn(r.alias) : '');
  // fromText amb els noms de base de dades explícits si cal
  function parseDml(s) {
    const h = amaga(s); let m;
    if ((m = h.match(/^(INSERT|REPLACE)\s+(?:LOW_PRIORITY\s+|DELAYED\s+|HIGH_PRIORITY\s+)?(IGNORE\s+)?(?:INTO\s+)?(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?\s*/i))) {
      const o = { tipus: m[1].toUpperCase() === 'REPLACE' ? 'REPLACE' : 'INSERT', ignore: !!m[2], db: m[3] || null, nom: m[4] };
      let p = m[0].length;
      if (h[p] === '(' && !/^\(\s*SELECT\b/i.test(h.slice(p))) { const fi = parenFi(h, p); o.cols = s.slice(p + 1, fi).split(',').map(unq); p = fi + 1; }
      o.resta = s.slice(p).trim();
      if (/^SET\b/i.test(amaga(o.resta))) { const as = divideix(o.resta.replace(/^SET\s+/i, '')).map(a => { const x = a.match(/^`?(\w+)`?\s*=\s*([\s\S]+)$/); if (!x) throw sintaxi(a); return x; }); o.cols = as.map(x => x[1]); o.resta = 'VALUES (' + as.map(x => x[2]).join(', ') + ')'; }
      return o;
    }
    if ((m = h.match(/^UPDATE\s+(LOW_PRIORITY\s+)?(IGNORE\s+)?/i))) {
      const iS = posTop(s, /SET\b/i, m[0].length); if (iS < 0) return null;
      const refs = s.slice(m[0].length, iS).trim();
      const rr = refsFrom('FROM ' + refs);
      if (rr.length !== 1 || rr[0].sub || /\bJOIN\b/i.test(amaga(refs))) return { tipus: 'UPDATE', multi: true, refsText: refs, refs: rr };
      const iW = posTop(s, /WHERE\b/i, iS), iO = posTop(s, /ORDER\s+BY\b/i, iS), iL = posTop(s, /LIMIT\b/i, iS);
      const fiSet = Math.min(...[iW, iO, iL].filter(x => x >= 0).concat([s.length]));
      const sets = divideix(s.slice(iS + 3, fiSet)).map(a => { const x = a.match(/^((?:`?\w+`?\s*\.\s*)?`?\w+`?)\s*=\s*([\s\S]+)$/); if (!x) throw sintaxi(a); return { c: x[1].replace(/`/g, '').replace(/\s/g, ''), e: x[2] }; });
      const where = iW >= 0 ? s.slice(iW + 5, Math.min(...[iO, iL].filter(x => x > iW).concat([s.length]))).trim() : '';
      const resta = Math.min(...[iO, iL].filter(x => x >= 0).concat([s.length])) < s.length ? s.slice(Math.min(...[iO, iL].filter(x => x >= 0))).trim() : '';
      return { tipus: 'UPDATE', ignore: !!m[2], db: rr[0].db, nom: rr[0].nom, alias: rr[0].alias, sets, where, resta };
    }
    if ((m = h.match(/^DELETE\s+(LOW_PRIORITY\s+)?(QUICK\s+)?(IGNORE\s+)?FROM\s+/i))) {
      const iW = posTop(s, /WHERE\b/i, m[0].length), iO = posTop(s, /ORDER\s+BY\b/i, m[0].length), iL = posTop(s, /LIMIT\b/i, m[0].length);
      const fi = Math.min(...[iW, iO, iL].filter(x => x >= 0).concat([s.length]));
      const refs = s.slice(m[0].length, fi).trim();
      const rr = refsFrom('FROM ' + refs);
      if (rr.length !== 1 || rr[0].sub || /\bJOIN\b|,|\bUSING\b/i.test(amaga(refs))) return { tipus: 'DELETE', multi: true, refs: rr };
      const where = iW >= 0 ? s.slice(iW + 5, Math.min(...[iO, iL].filter(x => x > iW).concat([s.length]))).trim() : '';
      const resta = fi < s.length && (iO >= 0 || iL >= 0) ? s.slice(Math.min(...[iO, iL].filter(x => x >= 0))).trim() : '';
      return { tipus: 'DELETE', ignore: !!m[3], db: rr[0].db, nom: rr[0].nom, alias: rr[0].alias, where, resta };
    }
    if ((m = h.match(/^DELETE\s+(?:LOW_PRIORITY\s+|QUICK\s+|IGNORE\s+)*(`?\w+`?(?:\s*\.\s*`?\w+`?)?(?:\s*,\s*`?\w+`?(?:\s*\.\s*`?\w+`?)?)*)\s+FROM\s+/i))) return { tipus: 'DELETE', multi: true, objectius: divideix(m[1]).map(x => unq(x.split('.').pop())) };
    return null;
  }
  // l'objectiu d'una sentència INSERT/UPDATE/DELETE és una vista?
  function objectiuVista(st, ctx, o) {
    if (o.multi) {
      const refs = o.refs || [];
      for (const r of refs) { if (r.sub) continue; const ob = objecte(st, ctx, r); if (ob.vista && (!o.objectius || o.objectius.some(x => low(x) === low(r.alias || r.nom)))) return { db: ob.db, v: ob.vista, multi: true, r }; }
      return null;
    }
    const ob = objecte(st, ctx, o); return ob.vista ? { db: ob.db, v: ob.vista } : null;
  }
  const llocVista = (db, v) => '\'' + db.nom + '.' + v.nom + '\'';
  function noActualitzable(db, v, op) {
    if (op === 'INSERT' || op === 'REPLACE') return E(1471, 'HY000', 'The target table ' + v.nom + ' of the ' + op + ' is not insertable-into');
    return E(1288, 'HY000', 'The target table ' + v.nom + ' of the ' + op + ' is not updatable');
  }
  // baixa un nivell: de la vista v a la taula (o vista) de sota. Retorna la sentència nova i les condicions de comprovació
  function dmlVista(st, ctx, s, o, ob, av) {
    const top = ob.v, topDb = ob.db;
    if (ob.multi) {
      if (o.tipus === 'DELETE') throw E(1395, 'HY000', 'Can not delete from join view ' + llocVista(topDb, top));
      throw E(1288, 'HY000', 'The target table ' + top.nom + ' of the ' + o.tipus + ' is not updatable (laboratori: modifica la vista directament, sense JOIN)');
    }
    // permisos: l'usuari ha de tenir el privilegi sobre la vista; a sota, s'executa com el propietari (DEFINER)
    if (usuariLimitat(st, ctx.usuari)) {
      const priv = o.tipus === 'REPLACE' ? 'INSERT' : o.tipus;
      if (!teGrant(st, ctx.usuari, topDb.nom, top.nom, priv)) throw E(1142, '42000', priv + ' command denied to user \'' + ctx.usuari + '\'@\'' + CLI + '\' for table \'' + top.nom + '\'');
    }
    let db = topDb, v = top;
    const e0 = provaVista(st, db, v); if (e0) throw e0;
    let cur = Object.assign({}, o);
    let checks = [], forca = false;
    let aliesCur = [cur.alias || v.nom, v.nom];
    let guard = 0;
    while (v && guard++ < 20) {
      if (!v.upd) throw noActualitzable(db, v, o.tipus);
      const refs = v.refs.filter(r => !r.sub);
      const join = refs.length > 1;
      if (join && cur.tipus === 'DELETE') throw E(1395, 'HY000', 'Can not delete from join view ' + llocVista(topDb, top));
      // columnes que es modifiquen
      const idx = c => v.cols.findIndex(x => low(x.c) === low(c));
      let objectiu = null;
      if (cur.tipus === 'UPDATE') {
        const tg = cur.sets.map(a => { const parts = a.c.split('.'); const c = parts.pop(); const q = parts.pop(); if (q && !aliesCur.map(low).includes(low(q))) throw E(1054, '42S22', 'Unknown column \'' + a.c + '\' in \'field list\''); const i = idx(c); if (i < 0) throw E(1054, '42S22', 'Unknown column \'' + c + '\' in \'field list\''); const it = v.items[i]; if (!it || !it.ref) throw E(1348, 'HY000', 'Column \'' + v.cols[i].c + '\' is not updatable'); return it; });
        const rs = new Set(tg.map(it => low(it.ref.alias || it.ref.nom)));
        if (rs.size > 1) throw E(1393, 'HY000', 'Can not modify more than one base table through a join view ' + llocVista(topDb, top));
        objectiu = refs.find(r => low(r.alias || r.nom) === [...rs][0]);
      } else if (cur.tipus === 'INSERT' || cur.tipus === 'REPLACE') {
        const cs = cur.cols || v.cols.map(c => c.c);
        const tg = cs.map(c => { const i = idx(c); if (i < 0) throw E(1054, '42S22', 'Unknown column \'' + c + '\' in \'field list\''); const it = v.items[i]; if (!it || !it.ref) throw E(1348, 'HY000', 'Column \'' + v.cols[i].c + '\' is not updatable'); return it; });
        const rs = new Set(tg.map(it => low(it.ref.alias || it.ref.nom)));
        if (rs.size > 1) throw E(1393, 'HY000', 'Can not modify more than one base table through a join view ' + llocVista(topDb, top));
        objectiu = refs.find(r => low(r.alias || r.nom) === [...rs][0]) || refs[0];
        cur.colsBase = tg.map(it => it.col);
      } else objectiu = refs[0];
      // condicions a comprovar (WITH CHECK OPTION)
      const propia = !!v.check || forca;
      checks = checks.map(c => substitueix(c, v, aliesCur));
      if (propia && v.where) checks.push(v.where);
      forca = forca || v.check === 'CASCADED';
      const fromText = v.from;
      const whereVista = v.where;
      const objOb = objecte(st, Object.assign({}, ctx, { db: db.nom }), objectiu);
      // nova sentència
      if (cur.tipus === 'UPDATE') {
        const sets = cur.sets.map(a => { const c = a.c.split('.').pop(); const it = v.items[idx(c)]; return qn(it.ref.alias || it.ref.nom) + '.' + qn(it.col) + ' = ' + substitueix(a.e, v, aliesCur); });
        const w = [whereVista, substitueix(cur.where, v, aliesCur)].filter(Boolean).map(x => '(' + x + ')').join(' AND ');
        if (join) {
          cur = { tipus: 'UPDATE', multiText: fromText, sets: null, setsText: sets.join(', '), where: w, alias: objectiu.alias || objectiu.nom, refBase: objectiu, resta: cur.resta, ignore: cur.ignore };
        } else cur = { tipus: 'UPDATE', db: objectiu.db, nom: objectiu.nom, alias: objectiu.alias, setsText: sets.join(', '), sets: cur.sets.map(a => { const c = a.c.split('.').pop(); const it = v.items[idx(c)]; return { c: (objectiu.alias || objectiu.nom) + '.' + it.col, e: substitueix(a.e, v, aliesCur) }; }), where: w, resta: cur.resta, ignore: cur.ignore };
      } else if (cur.tipus === 'DELETE') {
        const w = [whereVista, substitueix(cur.where, v, aliesCur)].filter(Boolean).map(x => '(' + x + ')').join(' AND ');
        cur = { tipus: 'DELETE', db: objectiu.db, nom: objectiu.nom, alias: objectiu.alias, where: w, resta: cur.resta, ignore: cur.ignore };
      } else {
        cur = { tipus: cur.tipus, db: objectiu.db, nom: objectiu.nom, alias: objectiu.alias, cols: cur.colsBase, resta: cur.resta, ignore: cur.ignore };
      }
      aliesCur = [objectiu.alias || objectiu.nom, objectiu.nom];
      if (join) { cur.joinFrom = fromText; break; }
      if (objOb.vista) { db = objOb.db; v = objOb.vista; continue; }
      if (!objOb.taula) throw errVistaTrencada(topDb, top);
      db = objOb.db; cur.taula = objOb.taula; v = null;
    }
    // execució a la taula base, com a root (el propietari de la vista), amb comprovació de CHECK OPTION
    const ctxB = Object.assign({}, ctx, { usuari: ctx.usuari === 'root' || usuariLimitat(st, ctx.usuari) ? 'root' : ctx.usuari, avisos: [] });
    const baseDb = cur.joinFrom ? topDbDeJoin(st, ctx, cur, topDb) : S.resolDb(st, cur.db || db.nom) || db;
    const alias = cur.alias || cur.nom;
    let sql, rids = null, maxRid = null;
    const fromBase = cur.joinFrom ? cur.joinFrom : refText({ db: cur.db, nom: cur.nom, alias: cur.alias });
    if (cur.tipus === 'UPDATE') {
      sql = 'UPDATE ' + (cur.ignore ? 'IGNORE ' : '') + fromBase + ' SET ' + cur.setsText + (cur.where ? ' WHERE ' + cur.where : '') + (cur.resta ? ' ' + cur.resta : '');
      if (checks.length) { const r = exec(st, 'SELECT ' + qn(alias) + '.rowid FROM ' + fromBase + (cur.where ? ' WHERE ' + cur.where : ''), rootCtx(ctx, baseDb)); rids = r.rows.map(x => x[0]); }
    } else if (cur.tipus === 'DELETE') {
      sql = 'DELETE ' + (cur.ignore ? 'IGNORE ' : '') + (cur.alias && low(cur.alias) !== low(cur.nom) ? qn(cur.alias) + ' FROM ' + fromBase : 'FROM ' + fromBase) + (cur.where ? ' WHERE ' + cur.where : '') + (cur.resta ? ' ' + cur.resta : '');
    } else {
      const T = baseDb.taules[cur.taula];
      const donades = new Set(cur.cols.map(low));
      const falta = T.cols.find(c => !donades.has(low(c.c)) && c.nn && !c.teDef && !c.ai);
      if (falta) throw E(1423, 'HY000', 'Field of view ' + llocVista(topDb, top) + ' underlying table doesn\'t have a default value');
      sql = cur.tipus + ' ' + (cur.ignore ? 'IGNORE ' : '') + 'INTO ' + (cur.db ? qn(cur.db) + '.' : '') + qn(cur.nom) + ' (' + cur.cols.map(qn).join(', ') + ') ' + cur.resta;
      if (checks.length) { const r = baseDb.sql.exec('SELECT IFNULL(MAX(rowid), 0) FROM "' + cur.taula + '"'); maxRid = r[0].values[0][0]; }
    }
    baseDb.sql.run('SAVEPOINT vista_dml');
    let r;
    try {
      r = sentencia(st, sql, ctxB, baseActual);
      if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg);
      if (checks.length) {
        const cond = checks.map(c => '(' + c + ')').join(' AND ');
        let q = null;
        if (rids && rids.length) q = 'SELECT COUNT(*) FROM ' + fromBase + ' WHERE ' + qn(alias) + '.rowid IN (' + rids.join(',') + ') AND NOT COALESCE(' + cond + ', 0)';
        if (maxRid !== null) q = 'SELECT COUNT(*) FROM ' + refText({ db: cur.db, nom: cur.nom, alias: cur.alias }) + ' WHERE ' + qn(alias) + '.rowid > ' + maxRid + ' AND NOT COALESCE(' + cond + ', 0)';
        if (q) { const rc = exec(st, q, rootCtx(ctx, baseDb)); if (+rc.rows[0][0] > 0) throw E(1369, 'HY000', 'CHECK OPTION failed ' + llocVista(topDb, top)); }
      }
      baseDb.sql.run('RELEASE vista_dml');
    } catch (e) {
      try { baseDb.sql.run('ROLLBACK TO vista_dml'); baseDb.sql.run('RELEASE vista_dml'); } catch (e2) { /* res */ }
      _.registra(st, { tipus: 'dmlvista', op: o.tipus, db: topDb.nom, vista: top.nom, sql: s, err: e.my || { codi: 0, msg: String(e.message) }, usuari: ctx.usuari, on: ctx.on });
      throw e;
    }
    (ctxB.avisos || []).forEach(a => av.push(a));
    _.registra(st, { tipus: 'dmlvista', op: o.tipus, db: topDb.nom, vista: top.nom, sql: s, err: null, afectades: r.afectades, usuari: ctx.usuari, on: ctx.on });
    return r;
  }
  function topDbDeJoin(st, ctx, cur, topDb) { const r = cur.refBase; return S.resolDb(st, (r && r.db) || topDb.nom) || topDb; }

  /* ---------- despatx ---------- */
  function fet(ctx, r, av) {
    ctx.avisosAnt = ctx.avisos || [];
    ctx.avisos = av.slice();
    if (r.err) ctx.avisos.push(['Error', r.err.codi, r.err.msg]);
    else if (av.length) { r.avisos = av.length; r.llistaAvisos = av.slice(); }
    return r;
  }
  function propia(st, s, ctx, av) {
    const h = amaga(s);
    let r;
    if (/^(CREATE|ALTER)\b[\s\S]*?\bVIEW\b/i.test(h) && /^(CREATE\s+(OR\s+REPLACE\s+)?|ALTER\s+)(ALGORITHM\s*=\s*\w+\s+|DEFINER\s*=\s*\S+\s+|SQL\s+SECURITY\s+\w+\s+)*VIEW\b/i.test(h)) {
      if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx); // DDL: COMMIT implícit (a MySQL)
      return createView(st, s, ctx, av);
    }
    if (/^DROP\s+VIEW\b/i.test(h)) return dropView(st, s, ctx, av);
    if ((r = showCreate(st, s, ctx))) return r;
    if ((r = showTables(st, s, ctx))) return r;
    if ((r = describe(st, s, ctx))) return r;
    if (/^CHECK\s+TABLE/i.test(h)) return checkTable(st, s, ctx);
    if (/^(CREATE\s+USER|DROP\s+USER|GRANT|REVOKE|SHOW\s+GRANTS)\b/i.test(h)) { r = usuaris(st, s, ctx, av); if (r) return r; return null; }
    let m;
    // noms de vistes en sentències de taules
    if ((m = h.match(/^DROP\s+(?:TEMPORARY\s+)?TABLES?\s+(IF\s+EXISTS\s+)?([\s\S]+)$/i))) {
      const noms = divideix(s.slice(s.length - m[2].length)).map(x => x.match(/^(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?$/)).filter(Boolean);
      const vs = noms.filter(x => { const db = dbDe(st, ctx, x[1]); return db && vistaDe(db, x[2]); });
      if (vs.length && !m[1]) throw E(1051, '42S02', 'Unknown table \'' + vs.map(x => (dbDe(st, ctx, x[1]).nom) + '.' + x[2]).join(',') + '\'');
    }
    if ((m = h.match(/^(ALTER|TRUNCATE)\s+TABLE\s+(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?/i))) { const db = dbDe(st, ctx, m[2]); const v = db && vistaDe(db, m[3]); if (v) throw m[1].toUpperCase() === 'ALTER' ? E(1347, 'HY000', '\'' + db.nom + '.' + v.nom + '\' is not BASE TABLE') : E(1146, '42S02', 'Table \'' + db.nom + '.' + v.nom + '\' doesn\'t exist'); }
    if ((m = h.match(/^CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(IF\s+NOT\s+EXISTS\s+)?(?:`?(\w+)`?\s*\.\s*)?`?(\w+)`?/i))) { const db = dbDe(st, ctx, m[2]); const v = db && vistaDe(db, m[3]); if (v) { if (m[1]) { av.push(['Note', 1050, 'Table \'' + v.nom + '\' already exists']); return { afectades: 0 }; } throw E(1050, '42S01', 'Table \'' + v.nom + '\' already exists'); } }
    if ((m = h.match(/^USE\s+`?(\w+)`?$/i)) && usuariLimitat(st, ctx.usuari)) {
      const db = S.resolDb(st, m[1]); const U = st.users[ctx.usuari];
      if (db && !(U.grants || []).some(g => g.db === '*' || low(g.db) === low(db.nom))) throw E(1044, '42000', 'Access denied for user \'' + ctx.usuari + '\'@\'%\' to database \'' + db.nom + '\'');
      return null;
    }
    // DML sobre una vista
    if (/^(INSERT|REPLACE|UPDATE|DELETE)\b/i.test(h)) {
      const o = parseDml(s);
      if (o) { const ob = objectiuVista(st, ctx, o); if (ob) return dmlVista(st, ctx, s, o, ob, av); }
    }
    // information_schema
    if (/\binformation_schema\s*\./i.test(h)) { r = infoSchema(st, s, ctx); if (r) return r; }
    return null;
  }
  function sentencia(st, sql, ctx, base) {
    ctx = ctx || {};
    baseActual = base || baseActual;
    const s = String(sql).trim().replace(/;\s*$/, '').trim();
    if (!s) return PREV.sentencia(st, sql, ctx, base);
    if (/^SHOW\s+(COUNT\s*\(\s*\*\s*\)\s+)?(WARNINGS|ERRORS)\b/i.test(s)) return PREV.sentencia(st, sql, ctx, base);
    const av = [];
    let r;
    try {
      r = propia(st, s, ctx, av);
      if (r) return fet(ctx, r, av);
    } catch (e) {
      if (e instanceof Err) return fet(ctx, { err: e.my }, av);
      throw e;
    }
    // sentències que fan servir vistes (o taules sense permís): s'expandeixen i es passen al motor
    const h = amaga(s);
    try {
      if (/^(\(?\s*SELECT|WITH|INSERT|REPLACE|UPDATE|DELETE|CREATE\s+(TEMPORARY\s+)?TABLE|EXPLAIN|TABLE)\b/i.test(h)) {
        if (/^\(?\s*(SELECT|WITH|TABLE)\b/i.test(h)) comprovaSelect(st, ctx, s);
        else if (usuariLimitat(st, ctx.usuari)) comprovaSelect(st, ctx, s.replace(/^[\s\S]*?\bSELECT\b/i, 'SELECT'));
        const usades = [];
        const x = expandeix(st, ctx, s, usades);
        if (usades.length) {
          // vistes trencades: error 1356 com a MySQL
          for (const u of usades) { const e = provaVista(st, u.db, u.v); if (e) return fet(ctx, { err: e.my }, av); }
          r = PREV.sentencia(st, x, ctx, base);
          if (!r.err) corregeixTipus(st, ctx, s, r);
          if (r.err) r.err = Object.assign({}, r.err, { msg: String(r.err.msg).replace(/`_v`\./g, '') });
          return r;
        }
      }
    } catch (e) {
      if (e instanceof Err) return fet(ctx, { err: e.my }, av);
      throw e;
    }
    return PREV.sentencia(st, sql, ctx, base);
  }

  S._ext = Object.assign({}, PREV, { sentencia });
  // permisos d'escriptura dels usuaris creats sobre taules (INSERT, UPDATE, DELETE)
  S._permis = (st, ctx, ordre, db, t) => usuariLimitat(st, ctx.usuari) && teGrant(st, ctx.usuari, db ? db.nom : ctx.db, t, ordre);
  S.vistes = { IS, IS_EXTRA, usuariLimitat, vistes, vistaDe, intern, expandeix, textCreate, provaVista, teGrant, potVeure, parseVista };
})(typeof self !== 'undefined' ? self : this);
