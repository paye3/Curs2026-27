/* Procediments emmagatzemats al laboratori (Tema 7 · 7.4): CREATE/DROP/ALTER PROCEDURE, CALL amb paràmetres IN, OUT i INOUT,
 * conjunts de resultats, SHOW CREATE PROCEDURE, SHOW PROCEDURE STATUS, information_schema.ROUTINES i PARAMETERS,
 * GRANT EXECUTE ON PROCEDURE, crides niuades i recursives (max_sp_recursion_depth), ROW_COUNT(), GET DIAGNOSTICS
 * i el text de mysqldump --routines. El cos l'executa l'intèrpret de sim-triggers.js (handlers, SIGNAL, RESIGNAL…).
 * Errors i missatges contrastats amb MySQL 8.0 real. Va després de sim.js, sim-import.js, sim-vistes.js i sim-triggers.js. */
(function (root) {
  'use strict';
  const S = root.ExportSim, _ = S && S._;
  if (!S || !_ || !S._ext || !S._prog) throw new Error('sim-rutines.js necessita sim.js, sim-import.js i sim-triggers.js');
  const PREV = S._ext, P = S._prog, E = P.E, ErrMy = P.ErrMy;
  const amaga = _.amagaLiterals, CLI = S.CLI;
  const low = x => String(x).toLowerCase();
  const qn = P.qn, unq = P.unq, RE_ID = P.RE_ID;
  const MAX_PILA = 80;

  /* ================= emmagatzematge ================= */
  const rutinesDe = db => db.rutines || (db.rutines = []);
  const troba = (db, nom) => rutinesDe(db).find(r => low(r.nom) === low(nom));
  const ara = st => (st.avui || S.avuiISO()) + ' ' + _.hora();
  const limitat = (st, u) => !!(st.users[u] && st.users[u].creat);
  function dbDe(st, ctx, q) { const d = S.resolDb(st, q || ctx.db); if (!d) { if (q) throw E(1049, '42000', 'Unknown database \'' + q + '\''); throw E(1046, '3D000', 'No database selected'); } return d; }
  // permisos: EXECUTE / ALTER ROUTINE sobre el procediment o sobre la base de dades; CREATE ROUTINE sobre la base de dades
  function tePriv(st, u, db, nom, priv) {
    if (!limitat(st, u)) return true;
    return (st.users[u].grants || []).some(g => {
      const okDb = g.db === '*' || low(g.db) === low(db);
      const okPriv = g.privs.includes('ALL') || g.privs.includes(priv);
      if (g.tipus === 'PROCEDURE') return nom && okDb && low(g.obj) === low(nom) && okPriv;
      return !g.tipus && okDb && g.obj === '*' && okPriv;
    });
  }
  const veuRutina = (st, u, db, R) => !limitat(st, u) || tePriv(st, u, db.nom, R.nom, 'EXECUTE') || tePriv(st, u, db.nom, R.nom, 'ALTER ROUTINE');
  function textCreate(R) {
    const c = R.carac, l = [];
    if (c.dades !== 'CONTAINS SQL') l.push(c.dades);
    if (c.determ) l.push('DETERMINISTIC');
    if (c.security === 'INVOKER') l.push('SQL SECURITY INVOKER');
    if (c.comment) l.push('COMMENT ' + P.escLit(c.comment));
    return 'CREATE DEFINER=' + qn(R.definer.u) + '@' + qn(R.definer.h) + ' PROCEDURE ' + qn(R.nom) + '(' + R.paramsText + ')\n' + l.map(x => '    ' + x + '\n').join('') + R.cos;
  }
  function sincronitza(db) { // text de mysqldump --routines
    db.routines = rutinesDe(db).slice().sort((a, b) => low(a.nom) < low(b.nom) ? -1 : 1).map(R => '/*!50003 DROP PROCEDURE IF EXISTS ' + qn(R.nom) + ' */;\n' +
      '/*!50003 SET @saved_cs_client      = @@character_set_client */ ;\n/*!50003 SET @saved_cs_results     = @@character_set_results */ ;\n/*!50003 SET @saved_col_connection = @@collation_connection */ ;\n/*!50003 SET character_set_client  = utf8mb4 */ ;\n/*!50003 SET character_set_results = utf8mb4 */ ;\n/*!50003 SET collation_connection  = utf8mb4_0900_ai_ci */ ;\n/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;\n/*!50003 SET sql_mode              = \'' + R.sqlMode + '\' */ ;\nDELIMITER ;;\n' +
      textCreate(R) + ' ;;\nDELIMITER ;\n/*!50003 SET sql_mode              = @saved_sql_mode */ ;\n/*!50003 SET character_set_client  = @saved_cs_client */ ;\n/*!50003 SET character_set_results = @saved_cs_results */ ;\n/*!50003 SET collation_connection  = @saved_col_connection */ ;').join('\n');
  }

  /* ================= CREATE PROCEDURE ================= */
  function tancament(h, ini) { let d = 0; for (let k = ini; k < h.length; k++) { if (h[k] === '(') d++; else if (h[k] === ')') { d--; if (!d) return k; } } return -1; }
  function divideix(txt) { // per comes al nivell 0 (fora de literals i parèntesis)
    const h = amaga(txt), out = []; let d = 0, a = 0;
    for (let k = 0; k < h.length; k++) { const c = h[k]; if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && !d) { out.push(txt.slice(a, k)); a = k + 1; } }
    out.push(txt.slice(a)); return out;
  }
  const liniaDe = (s, pos) => (s.slice(0, pos).match(/\n/g) || []).length + 1;
  function parseParams(s, a, b) {
    const txt = s.slice(a, b);
    if (!txt.trim()) return [];
    const out = []; let pos = a;
    for (const x of divideix(txt)) {
      const m = x.match(/^\s*(?:(IN|OUT|INOUT)\s+)?(`(?:[^`]|``)+`|[\w$\u0080-\uffff]+)\s+([\s\S]+?)\s*$/i);
      if (!m) throw P.sintaxi(s.slice(pos).trim(), liniaDe(s, pos));
      const tipus = m[3];
      const tc = _.tipusCol(tipus.replace(/\s+(CHARACTER\s+SET|CHARSET|COLLATE)\s+\S+/gi, ''));
      if (!tc || /\bNOT\s+NULL\b|\bDEFAULT\b/i.test(tipus)) throw P.sintaxi(s.slice(pos + x.indexOf(tipus)).trim(), liniaDe(s, pos));
      const nom = unq(m[2]);
      if (out.some(p => low(p.nom) === low(nom))) throw E(1330, '42000', 'Duplicate parameter: ' + nom);
      out.push({ mode: (m[1] || 'IN').toUpperCase(), nom, tipus: tipus.trim(), tc });
      pos += x.length + 1;
    }
    return out;
  }
  // característiques: COMMENT, LANGUAGE SQL, [NOT] DETERMINISTIC, CONTAINS SQL | NO SQL | READS SQL DATA | MODIFIES SQL DATA, SQL SECURITY
  function caracteristiques(s, k, carac, alter) {
    const REs = [
      [/\s*COMMENT\s+('(?:[^'\\]|\\.|'')*'|"(?:[^"\\]|\\.)*")/iy, m => { carac.comment = _.llegeixLit(m[1], 0)[0]; }],
      [/\s*LANGUAGE\s+SQL\b/iy, () => {}],
      [/\s*NOT\s+DETERMINISTIC\b/iy, () => { if (alter) return false; carac.determ = false; }],
      [/\s*DETERMINISTIC\b/iy, () => { if (alter) return false; carac.determ = true; }],
      [/\s*CONTAINS\s+SQL\b/iy, () => { carac.dades = 'CONTAINS SQL'; }],
      [/\s*NO\s+SQL\b/iy, () => { carac.dades = 'NO SQL'; }],
      [/\s*READS\s+SQL\s+DATA\b/iy, () => { carac.dades = 'READS SQL DATA'; }],
      [/\s*MODIFIES\s+SQL\s+DATA\b/iy, () => { carac.dades = 'MODIFIES SQL DATA'; }],
      [/\s*SQL\s+SECURITY\s+(DEFINER|INVOKER)\b/iy, m => { carac.security = m[1].toUpperCase(); }]
    ];
    for (;;) {
      let fet = false;
      for (const [re, f] of REs) { re.lastIndex = k; const m = re.exec(s); if (m && f(m) !== false) { k = re.lastIndex; fet = true; break; } }
      if (!fet) return k;
    }
  }
  function createProcedure(st, s, ctx, av) {
    const h = amaga(s);
    const re = new RegExp('^CREATE\\s+(?:DEFINER\\s*=\\s*(CURRENT_USER(?:\\s*\\(\\s*\\))?|(?:\'[^\']*\'|' + RE_ID + ')(?:\\s*@\\s*(?:\'[^\']*\'|`[^`]*`|[\\w.%-]+))?)\\s+)?PROCEDURE\\s+(IF\\s+NOT\\s+EXISTS\\s+)?(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s*\\(', 'i');
    const m = h.match(re);
    if (!m) { const m2 = h.match(/^CREATE\s+(?:DEFINER\s*=\s*\S+\s+)?PROCEDURE\s+(?:IF\s+NOT\s+EXISTS\s+)?/i); const p = m2 ? m2[0].length : 0; throw P.sintaxi(s.slice(p).trim(), liniaDe(s, p)); }
    const a = m[0].length - 1, b = tancament(h, a);
    if (b < 0) throw P.sintaxi('', liniaDe(s, s.length));
    const params = parseParams(s, a + 1, b);
    const carac = { comment: '', security: 'DEFINER', dades: 'CONTAINS SQL', determ: false };
    const k = caracteristiques(s, b + 1, carac, false);
    const off = k + (s.slice(k).length - s.slice(k).trimStart().length);
    let cos = s.slice(off).trim();
    if (!cos) throw P.sintaxi('', liniaDe(s, s.length));
    let Pr = P.parser(cos, { text: s, off, multi: ctx.on === 'mysql', rutina: true });
    if (Pr.resta !== undefined) { const resta = Pr.resta; cos = cos.slice(0, Pr.fi).trim(); Pr = P.parser(cos, { text: s, off, rutina: true }); ctx.__resta = resta; }
    P.valida(Pr, { rutina: true, params: params.map(p => p.nom) });
    const db = dbDe(st, ctx, m[3] ? unq(m[3]) : null);
    const nom = unq(m[4]);
    if (limitat(st, ctx.usuari) && !tePriv(st, ctx.usuari, db.nom, null, 'CREATE ROUTINE')) throw E(1044, '42000', 'Access denied for user \'' + ctx.usuari + '\'@\'%\' to database \'' + db.nom + '\'');
    if (troba(db, nom)) { if (m[2]) { av.push(['Note', 1304, 'PROCEDURE ' + nom + ' already exists']); return { afectades: 0 }; } throw E(1304, '42000', 'PROCEDURE ' + nom + ' already exists'); }
    let definer = { u: ctx.usuariReal || ctx.usuari, h: '%' };
    if (m[1] && !/^CURRENT_USER/i.test(m[1])) { const dm = s.slice(h.indexOf(m[1]), h.indexOf(m[1]) + m[1].length).match(/^(?:'([^']*)'|`([^`]*)`|([\w$]+))(?:\s*@\s*(?:'([^']*)'|`([^`]*)`|([\w.%-]+)))?$/); if (dm) definer = { u: dm[1] || dm[2] || dm[3], h: dm[4] || dm[5] || dm[6] || '%' }; }
    const moment = ara(st);
    const R = { nom, params, paramsText: s.slice(a + 1, b), carac, cos, prog: Pr.prog, tk: Pr.tk, definer, sqlMode: P.SQL_MODE, creat: moment, modif: moment };
    rutinesDe(db).push(R); sincronitza(db);
    _.registra(st, { tipus: 'rutina', accio: 'create', db: db.nom, nom, params: params.map(p => p.mode + ' ' + p.nom + ' ' + p.tc.t), sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }

  /* ================= DROP, ALTER, SHOW ================= */
  function nomRutina(st, ctx, txt, ordre) {
    const m = amaga(txt).match(new RegExp('^(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')', 'i'));
    if (!m) throw P.sintaxi(txt);
    const db = dbDe(st, ctx, m[1] ? unq(txt.slice(0, m[1].length)) : null);
    return { db, nom: unq(txt.slice(m[0].length - m[2].length, m[0].length)), resta: txt.slice(m[0].length) };
  }
  function dropProcedure(st, s, ctx, av) {
    const m = s.match(/^DROP\s+PROCEDURE\s+(IF\s+EXISTS\s+)?/i);
    const x = nomRutina(st, ctx, s.slice(m[0].length), 'DROP');
    if (x.resta.trim()) throw P.sintaxi(x.resta.trim());
    const R = troba(x.db, x.nom);
    if (!R) { if (m[1]) { av.push(['Note', 1305, 'PROCEDURE ' + x.db.nom + '.' + x.nom + ' does not exist']); return { afectades: 0 }; } throw E(1305, '42000', 'PROCEDURE ' + x.db.nom + '.' + x.nom + ' does not exist'); }
    if (!tePriv(st, ctx.usuari, x.db.nom, R.nom, 'ALTER ROUTINE')) throw E(1370, '42000', 'alter routine command denied to user \'' + ctx.usuari + '\'@\'%\' for routine \'' + x.db.nom + '.' + R.nom + '\'');
    const L = rutinesDe(x.db); L.splice(L.indexOf(R), 1); sincronitza(x.db);
    // els permisos sobre el procediment desapareixen amb ell
    Object.values(st.users).forEach(U => { if (U.grants) U.grants = U.grants.filter(g => !(g.tipus === 'PROCEDURE' && low(g.db) === low(x.db.nom) && low(g.obj) === low(R.nom))); });
    _.registra(st, { tipus: 'rutina', accio: 'drop', db: x.db.nom, nom: R.nom, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }
  function alterProcedure(st, s, ctx) {
    const m = s.match(/^ALTER\s+PROCEDURE\s+/i);
    const x = nomRutina(st, ctx, s.slice(m[0].length));
    const R = troba(x.db, x.nom);
    const carac = R ? Object.assign({}, R.carac) : { comment: '', security: 'DEFINER', dades: 'CONTAINS SQL', determ: false };
    const k = caracteristiques(x.resta, 0, carac, true);
    if (x.resta.slice(k).trim()) throw P.sintaxi(x.resta.slice(k).trim());
    if (!R) throw E(1305, '42000', 'PROCEDURE ' + x.db.nom + '.' + x.nom + ' does not exist');
    if (!tePriv(st, ctx.usuari, x.db.nom, R.nom, 'ALTER ROUTINE')) throw E(1370, '42000', 'alter routine command denied to user \'' + ctx.usuari + '\'@\'%\' for routine \'' + x.db.nom + '.' + R.nom + '\'');
    R.carac = carac; R.modif = ara(st); sincronitza(x.db);
    _.registra(st, { tipus: 'rutina', accio: 'alter', db: x.db.nom, nom: R.nom, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }
  function showCreate(st, s, ctx) {
    const m = s.match(/^SHOW\s+CREATE\s+PROCEDURE\s+/i);
    const x = nomRutina(st, ctx, s.slice(m[0].length));
    if (x.resta.trim()) throw P.sintaxi(x.resta.trim());
    const R = troba(x.db, x.nom);
    if (!R || !veuRutina(st, ctx.usuari, x.db, R)) throw E(1305, '42000', 'PROCEDURE ' + x.nom + ' does not exist');
    const text = limitat(st, ctx.usuari) && !tePriv(st, ctx.usuari, x.db.nom, R.nom, 'ALTER ROUTINE') ? null : textCreate(R);
    return _.taulaSimple(['Procedure', 'sql_mode', 'Create Procedure', 'character_set_client', 'collation_connection', 'Database Collation'], [[R.nom, R.sqlMode, text, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci']]);
  }
  const COLS_STATUS = ['Db', 'Name', 'Type', 'Definer', 'Modified', 'Created', 'Security_type', 'Comment', 'character_set_client', 'collation_connection', 'Database Collation'];
  function totes(st, ctx) { return Object.values(st.dbs).sort((a, b) => a.nom < b.nom ? -1 : 1).flatMap(db => rutinesDe(db).slice().sort((a, b) => low(a.nom) < low(b.nom) ? -1 : 1).filter(R => veuRutina(st, ctx.usuari, db, R)).map(R => ({ db, R }))); }
  function likeRe(p) { return new RegExp('^' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'is'); }
  function filtraTemp(st, ctx, cols, rows, where, base) {
    const db = Object.values(st.dbs).find(d => d.sql); const nom = '__show_tmp';
    db.sql.run('DROP TABLE IF EXISTS "' + nom + '"');
    db.sql.run('CREATE TEMP TABLE "' + nom + '" (' + cols.map(c => '"' + c + '" TEXT COLLATE NOCASE').join(', ') + ')');
    rows.forEach(r => db.sql.run('INSERT INTO "' + nom + '" VALUES (' + r.map(() => '?').join(',') + ')', r));
    try {
      const r = PREV.sentencia(st, 'SELECT * FROM ' + nom + ' WHERE ' + where, Object.assign({}, ctx, { db: db.nom, usuari: 'root', avisos: [] }), base);
      if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg.replace(/__show_tmp/g, 'ROUTINES'));
      return r.rows;
    } finally { try { db.sql.run('DROP TABLE IF EXISTS "' + nom + '"'); } catch (e) { /* res */ } }
  }
  function showStatus(st, s, ctx, base) {
    const m = s.match(/^SHOW\s+(PROCEDURE|FUNCTION)\s+STATUS(?:\s+(?:LIKE\s+('(?:[^'\\]|\\.|'')*')|WHERE\s+([\s\S]+)))?$/i);
    if (!m) throw P.sintaxi(s.replace(/^SHOW\s+\w+\s+STATUS\s*/i, ''));
    let rows = /FUNCTION/i.test(m[1]) ? [] : totes(st, ctx).map(({ db, R }) => [db.nom, R.nom, 'PROCEDURE', R.definer.u + '@' + R.definer.h, R.modif, R.creat, R.carac.security, R.carac.comment, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci']);
    if (m[2]) { const re = likeRe(_.llegeixLit(m[2], 0)[0]); rows = rows.filter(r => re.test(r[1])); }
    if (m[3] && rows.length) rows = filtraTemp(st, ctx, COLS_STATUS, rows, m[3], base);
    return _.taulaSimple(COLS_STATUS, rows);
  }
  // information_schema.ROUTINES i PARAMETERS (a través de la capa de vistes)
  function infoTipus(tc) {
    const t = tc.t, b = t.replace(/\(.*$/, '').replace(/ unsigned$/, '');
    const PREC = { tinyint: 3, smallint: 5, mediumint: 7, int: 10, bigint: 19 };
    if (PREC[b] !== undefined) return [b, null, null, PREC[b] + (/unsigned/.test(t) && b === 'bigint' ? 1 : 0), 0, null, null, null];
    if (b === 'decimal') return [b, null, null, tc.p, tc.s, null, null, null];
    if (b === 'float' || b === 'double') return [b, null, null, b === 'float' ? 12 : 22, null, null, null, null];
    if (b === 'date') return [b, null, null, null, null, null, null, null];
    if (b === 'datetime' || b === 'timestamp') return [b, null, null, null, null, 0, null, null];
    if (b === 'year') return [b, null, null, null, null, null, null, null];
    if (b === 'json') return [b, null, null, null, null, null, null, null];
    const len = tc.len || (tc.enumv ? Math.max(1, ...tc.enumv.map(v => [...v].length)) : 255);
    return [b, len, len * 4, null, null, null, 'utf8mb4', 'utf8mb4_0900_ai_ci'];
  }
  if (S.vistes && S.vistes.IS && S.vistes.IS_EXTRA) {
    S.vistes.IS.routines = ['SPECIFIC_NAME', 'ROUTINE_CATALOG', 'ROUTINE_SCHEMA', 'ROUTINE_NAME', 'ROUTINE_TYPE', 'DATA_TYPE', 'CHARACTER_MAXIMUM_LENGTH', 'CHARACTER_OCTET_LENGTH', 'NUMERIC_PRECISION', 'NUMERIC_SCALE', 'DATETIME_PRECISION', 'CHARACTER_SET_NAME', 'COLLATION_NAME', 'DTD_IDENTIFIER', 'ROUTINE_BODY', 'ROUTINE_DEFINITION', 'EXTERNAL_NAME', 'EXTERNAL_LANGUAGE', 'PARAMETER_STYLE', 'IS_DETERMINISTIC', 'SQL_DATA_ACCESS', 'SQL_PATH', 'SECURITY_TYPE', 'CREATED', 'LAST_ALTERED', 'SQL_MODE', 'ROUTINE_COMMENT', 'DEFINER', 'CHARACTER_SET_CLIENT', 'COLLATION_CONNECTION', 'DATABASE_COLLATION'];
    S.vistes.IS_EXTRA.routines = (st, ctx) => totes(st, ctx).map(({ db, R }) => [R.nom, 'def', db.nom, R.nom, 'PROCEDURE', '', null, null, null, null, null, null, null, null, 'SQL', limitat(st, ctx.usuari) && !tePriv(st, ctx.usuari, db.nom, R.nom, 'ALTER ROUTINE') ? null : R.cos, null, 'SQL', 'SQL', R.carac.determ ? 'YES' : 'NO', R.carac.dades, null, R.carac.security, R.creat, R.modif, R.sqlMode, R.carac.comment, R.definer.u + '@' + R.definer.h, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci']);
    S.vistes.IS.parameters = ['SPECIFIC_CATALOG', 'SPECIFIC_SCHEMA', 'SPECIFIC_NAME', 'ORDINAL_POSITION', 'PARAMETER_MODE', 'PARAMETER_NAME', 'DATA_TYPE', 'CHARACTER_MAXIMUM_LENGTH', 'CHARACTER_OCTET_LENGTH', 'NUMERIC_PRECISION', 'NUMERIC_SCALE', 'DATETIME_PRECISION', 'CHARACTER_SET_NAME', 'COLLATION_NAME', 'DTD_IDENTIFIER', 'ROUTINE_TYPE'];
    S.vistes.IS_EXTRA.parameters = (st, ctx) => totes(st, ctx).flatMap(({ db, R }) => R.params.map((p, k) => { const i = infoTipus(p.tc); return ['def', db.nom, R.nom, k + 1, p.mode, p.nom, i[0], i[1], i[2], i[3], i[4], i[5], i[6], i[7], p.tc.t, 'PROCEDURE']; }));
  }

  /* ================= GRANT … ON PROCEDURE ================= */
  const usuariHost = x => { const m = x.trim().match(/^('[^']*'|`[^`]*`|"[^"]*"|[\w.$-]+)(?:\s*@\s*('[^']*'|`[^`]*`|"[^"]*"|[\w.%$-]+))?$/); if (!m) return null; const t = y => y.replace(/^['`"]|['`"]$/g, ''); return { u: t(m[1]), h: m[2] ? t(m[2]) : '%' }; };
  function grantProc(st, s, ctx) {
    const m = s.match(new RegExp('^(GRANT|REVOKE)\\s+([\\w\\s,]+?)\\s+ON\\s+PROCEDURE\\s+(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s+(TO|FROM)\\s+([\\s\\S]+)$', 'i'));
    if (!m) throw P.sintaxi(s.replace(/^\S+\s+/, ''));
    const grant = /GRANT/i.test(m[1]);
    if ((grant && !/TO/i.test(m[5])) || (!grant && !/FROM/i.test(m[5]))) throw P.sintaxi(m[5]);
    if (ctx.usuari !== 'root') throw E(1227, '42000', 'Access denied; you need (at least one of) the GRANT OPTION privilege(s) for this operation');
    let privs = m[2].split(',').map(x => x.trim().toUpperCase().replace(/\s+/g, ' ')).map(x => x === 'ALL PRIVILEGES' ? 'ALL' : x);
    if (privs.some(p => !['ALL', 'EXECUTE', 'ALTER ROUTINE'].includes(p))) throw E(1144, '42000', 'Illegal GRANT/REVOKE command; please consult the manual to see which privileges can be used');
    if (privs.includes('ALL')) privs = ['EXECUTE', 'ALTER ROUTINE'];
    const db = dbDe(st, ctx, m[3] ? unq(m[3]) : null);
    const R = troba(db, unq(m[4]));
    if (!R) throw E(1305, '42000', 'PROCEDURE ' + unq(m[4]) + ' does not exist');
    for (const x of m[6].split(',')) {
      const uh = usuariHost(x); if (!uh) throw P.sintaxi(x);
      const U = st.users[uh.u];
      if (!U || low(U.host || '%') !== low(uh.h)) throw grant ? E(1410, '42000', 'You are not allowed to create a user with GRANT') : E(1141, '42000', 'There is no such grant defined for user \'' + uh.u + '\' on host \'' + uh.h + '\'');
      if (!U.creat) throw E(1227, '42000', 'Access denied; (laboratori: els permisos dels usuaris root, copies i app no es poden canviar)');
      U.grants = U.grants || [];
      let g = U.grants.find(y => y.tipus === 'PROCEDURE' && low(y.db) === low(db.nom) && low(y.obj) === low(R.nom));
      if (grant) { if (!g) { g = { db: db.nom, obj: R.nom, privs: [], tipus: 'PROCEDURE' }; U.grants.push(g); } privs.forEach(p => { if (!g.privs.includes(p)) g.privs.push(p); }); }
      else {
        if (!g || !privs.some(p => g.privs.includes(p))) throw E(1403, '42000', 'There is no such grant defined for user \'' + uh.u + '\' on host \'' + uh.h + '\' on routine \'' + R.nom + '\'');
        g.privs = g.privs.filter(p => !privs.includes(p)); if (!g.privs.length) U.grants.splice(U.grants.indexOf(g), 1);
      }
      _.registra(st, { tipus: grant ? 'grant' : 'revoke', usuari: uh.u, privs, db: db.nom, obj: R.nom, objTipus: 'PROCEDURE', per: ctx.usuari });
    }
    return { afectades: 0 };
  }

  /* ================= execució ================= */
  const maxRec = ctx => ctx.maxRec === undefined ? 0 : ctx.maxRec;
  // executa R amb els valors vals[k] = { v, num } dels paràmetres; out: { resultats, pila, rc, dinsTrigger } compartit per tota la crida
  function executaProc(st, ctx, db, R, vals, out) {
    const clau = low(db.nom + '.' + R.nom);
    const nivell = out.pila.filter(x => x === clau).length;
    if (nivell > maxRec(ctx)) throw E(1456, 'HY000', 'Recursive limit ' + maxRec(ctx) + ' (as set by the max_sp_recursion_depth variable) was exceeded for routine ' + R.nom);
    if (out.pila.length >= MAX_PILA) throw E(1436, 'HY000', 'Thread stack overrun (laboratori: massa crides niuades)');
    const scope = new Map();
    R.params.forEach(p => scope.set(low(p.nom), { nom: p.nom, tc: p.tc, num: P.NUM.has(p.tc.k), v: null }));
    const invocador = (ctx.usuariReal || ctx.usuari || 'root');
    const env = { st, db, tk: R.tk, src: R.cos, scopes: [scope], passos: 0, frames: [], hstack: [], da: [], rc: out.rc, resultats: out.resultats, invocador: invocador + '@' + (ctx.hostReal || CLI), definer: R.definer.u + '@' + R.definer.h, c2: ctx, rutina: R, out, dinsTrigger: out.dinsTrigger };
    R.params.forEach((p, k) => { if (p.mode !== 'OUT' && vals[k] && vals[k].v !== null && vals[k].v !== undefined) P.assignaVar(env, p.nom, vals[k]); });
    const desat = { usuari: ctx.usuari, db: ctx.db, sqlMode: ctx.sqlMode, usuariReal: ctx.usuariReal };
    ctx.usuariReal = invocador;
    ctx.usuari = R.carac.security === 'INVOKER' ? invocador : R.definer.u;
    ctx.db = db.nom; ctx.sqlMode = R.sqlMode;
    out.pila.push(clau);
    try { P.run(env, R.prog); }
    catch (e) { if (e instanceof P.Salt) throw E(1308, '42000', 'LEAVE with no matching label: ' + e.label); throw e; }
    finally { out.pila.pop(); Object.assign(ctx, desat); if (desat.usuariReal === undefined) delete ctx.usuariReal; out.rc = env.rc; out.da = env.da; }
    return R.params.map(p => { const v = scope.get(low(p.nom)); return { v: v.v, num: v.num }; });
  }
  const esVarSessio = a => /^@(`[^`]+`|'[^']+'|"[^"]+"|[\w$.]+)$/.test(a.trim());
  // CALL des del client (terminal o Workbench)
  function callClient(st, s, ctx) {
    const h = amaga(s);
    const m = h.match(new RegExp('^CALL\\s+(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s*', 'i'));
    if (!m) throw P.sintaxi(s.replace(/^CALL\s*/i, ''));
    let argsText = '';
    const resta = h.slice(m[0].length);
    if (resta.length) {
      if (resta[0] !== '(') throw P.sintaxi(s.slice(m[0].length));
      const b = tancament(h, m[0].length);
      if (b < 0) throw P.sintaxi('', liniaDe(s, s.length));
      if (h.slice(b + 1).trim()) throw P.sintaxi(s.slice(b + 1).trim());
      argsText = s.slice(m[0].length + 1, b);
    }
    const db = dbDe(st, ctx, m[1] ? unq(m[1]) : null);
    const nom = unq(m[2]);
    const R = troba(db, nom);
    if (!R) throw E(1305, '42000', 'PROCEDURE ' + db.nom + '.' + nom + ' does not exist');
    if (!tePriv(st, ctx.usuari, db.nom, R.nom, 'EXECUTE')) throw E(1370, '42000', 'execute command denied to user \'' + ctx.usuari + '\'@\'%\' for routine \'' + db.nom + '.' + R.nom + '\'');
    const args = argsText.trim() ? divideix(argsText) : [];
    if (args.length !== R.params.length) throw E(1318, '42000', 'Incorrect number of arguments for PROCEDURE ' + db.nom + '.' + R.nom + '; expected ' + R.params.length + ', got ' + args.length);
    const valorText = t => { const r = S.sentencia(st, 'SELECT ' + t, ctx); if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg); return { v: r.rows[0][0], num: r.kinds && r.kinds[0] && P.NUM.has(r.kinds[0].k) }; };
    const vals = R.params.map((p, k) => {
      const a = args[k].trim();
      if (p.mode !== 'IN') {
        if (!esVarSessio(a)) throw E(1414, '42000', 'OUT or INOUT argument ' + (k + 1) + ' for routine ' + db.nom + '.' + R.nom + ' is not a variable or NEW pseudo-variable in BEFORE trigger');
        return p.mode === 'INOUT' ? valorText(a) : { v: null };
      }
      return valorText(a);
    });
    const out = { resultats: [], pila: [], rc: ctx.rc === undefined ? 0 : ctx.rc, dinsTrigger: false };
    let surt, err = null;
    try { surt = executaProc(st, ctx, db, R, vals, out); }
    catch (e) { if (!(e instanceof ErrMy)) throw e; err = e.my; }
    if (!err) R.params.forEach((p, k) => { if (p.mode !== 'IN') S.sentencia(st, 'SET ' + args[k].trim() + ' = ' + P.lit(surt[k].v, surt[k].num), ctx); });
    _.registra(st, { tipus: 'call', db: db.nom, nom: R.nom, args: args.map(x => x.trim()), err: err || null, resultats: out.resultats.length, usuari: ctx.usuari, on: ctx.on });
    const avisos = err ? [] : (out.da || []).filter(c => c.nivell === 'Warning' || c.nivell === 'Note').map(c => [c.nivell, c.codi, c.msg]);
    const r = err ? { err } : { afectades: Math.max(0, out.rc === undefined ? 0 : out.rc) };
    if (out.resultats.length) r.multi = out.resultats;
    r.__avisos = avisos;
    ctx.rc = err ? -1 : out.rc;
    return r;
  }
  // CALL dins d'un procediment o d'un trigger (node de l'intèrpret)
  function cridaNode(env, n) {
    const tk = env.tk; let k = n.r.a + 1;
    const esP = (j, v) => tk[j] && tk[j].k === 'p' && tk[j].v === v;
    if (!tk[k] || tk[k].k !== 'w') throw P.sintaxi(env.src.slice(tk[k] ? tk[k].a : env.src.length));
    let dbNom = null, nom = tk[k].v; k++;
    if (esP(k, '.') && tk[k + 1] && tk[k + 1].k === 'w') { dbNom = nom; nom = tk[k + 1].v; k += 2; }
    const rangs = [];
    if (esP(k, '(')) {
      let d = 0, a = k + 1;
      for (let j = k; j < n.r.b; j++) {
        if (esP(j, '(')) d++;
        else if (esP(j, ')')) { d--; if (!d) { if (j > a) rangs.push({ a, b: j }); k = j + 1; break; } }
        else if (esP(j, ',') && d === 1) { rangs.push({ a, b: j }); a = j + 1; }
      }
    }
    if (k < n.r.b) throw P.sintaxi(env.src.slice(tk[k].a));
    const db = dbNom ? dbDe(env.st, env.c2, dbNom) : env.db;
    const R = troba(db, nom);
    if (!R) throw E(1305, '42000', 'PROCEDURE ' + db.nom + '.' + nom + ' does not exist');
    if (!tePriv(env.st, env.c2.usuari, db.nom, R.nom, 'EXECUTE')) throw E(1370, '42000', 'execute command denied to user \'' + env.c2.usuari + '\'@\'%\' for routine \'' + db.nom + '.' + R.nom + '\'');
    if (rangs.length !== R.params.length) throw E(1318, '42000', 'Incorrect number of arguments for PROCEDURE ' + db.nom + '.' + R.nom + '; expected ' + R.params.length + ', got ' + rangs.length);
    const dest = [];
    const vals = R.params.map((p, i) => {
      const r = rangs[i];
      if (p.mode === 'IN') return P.valor(env, r);
      const t = tk[r.a];
      let d = null;
      if (r.b - r.a === 1 && t.k === '@') d = t;
      else if (r.b - r.a === 1 && t.k === 'w' && P.cercaVar(env, t.v)) d = t;
      else if (r.b - r.a === 3 && env.NEW && env.tr && env.tr.moment === 'BEFORE' && t.k === 'w' && /^NEW$/i.test(t.v) && esP(r.a + 1, '.')) d = { k: 'new', v: tk[r.a + 2].v };
      if (!d) throw E(1414, '42000', 'OUT or INOUT argument ' + (i + 1) + ' for routine ' + db.nom + '.' + R.nom + ' is not a variable or NEW pseudo-variable in BEFORE trigger');
      dest[i] = d;
      return p.mode === 'INOUT' ? P.valor(env, r) : { v: null };
    });
    const out = env.out || { resultats: env.resultats, pila: [], dinsTrigger: !!env.dinsTrigger };
    out.rc = env.rc;
    const surt = executaProc(env.st, env.c2, db, R, vals, out);
    env.rc = out.rc; env.da = out.da || [];
    R.params.forEach((p, i) => {
      if (p.mode === 'IN') return;
      const d = dest[i];
      if (d.k === 'new') { const c = env.T.cols.findIndex(x => low(x.c) === low(d.v)); if (c < 0) throw E(1054, '42S22', 'Unknown column \'' + d.v + '\' in \'NEW\''); env.NEW[c] = surt[i].v; return; }
      P.desa(env, d, surt[i]);
    });
  }

  /* ================= despatx ================= */
  function fet(ctx, r, av) {
    ctx.avisosAnt = ctx.avisos || [];
    ctx.avisos = av.slice();
    if (r.err) ctx.avisos.push(['Error', r.err.codi, r.err.msg]);
    else if (av.length) { r.avisos = av.length; r.llistaAvisos = av.slice(); }
    return r;
  }
  const estatAvis = P.estatAvis;
  const NOMS_COL = [];
  function substitueix(s, h, re, valor, alies) {
    let out = '', cur = 0, m; re.lastIndex = 0;
    while ((m = re.exec(h))) {
      // el nom de la columna (amb @@) es posa després: les capes de sota no han de veure @@ dins de l'àlies
      let al = '';
      if (/^\s*SELECT\b/i.test(h) && /^\s*(,|FROM\b|$)/i.test(h.slice(m.index + m[0].length)) && /(SELECT|,)\s*$/i.test(h.slice(0, m.index))) { NOMS_COL.push(alies || s.slice(m.index, m.index + m[0].length)); al = ' AS `__col' + (NOMS_COL.length - 1) + '`'; }
      out += s.slice(cur, m.index) + valor + al; cur = m.index + m[0].length;
    }
    return out + s.slice(cur);
  }
  function getDiagClient(st, s, ctx) { // GET DIAGNOSTICS al client: l'àrea de diagnòstic de la sentència anterior
    const Pr = P.parser(s, { text: s, off: 0, rutina: true });
    if (Pr.prog.t !== 'getdiag') throw P.sintaxi(s);
    const env = { st, db: null, tk: Pr.tk, src: s, scopes: [], passos: 0, frames: null, hstack: [], da: ctx.da || [], rc: ctx.rc, c2: ctx };
    P.valida(Pr, { rutina: true, params: [] });
    P.run(env, Pr.prog);
    return { afectades: 0 };
  }
  let baseActual = null;
  function sentencia(st, sql, ctx, base) {
    ctx = ctx || {};
    baseActual = base || baseActual;
    const s = String(sql).trim().replace(/;\s*$/, '').trim();
    if (!s) return PREV.sentencia(st, sql, ctx, base);
    if (/^SHOW\s+(COUNT\s*\(\s*\*\s*\)\s+)?(WARNINGS|ERRORS)\b/i.test(s)) return PREV.sentencia(st, sql, ctx, base);
    const h = amaga(s);
    const av = [];
    let r = null, m;
    try {
      if (/^CREATE\s+(DEFINER\s*=\s*[\s\S]+?\s+)?PROCEDURE\b/i.test(h)) {
        if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx);
        ctx.__resta = null;
        r = fet(ctx, createProcedure(st, s, ctx, av), av);
        if (ctx.__resta) { const x = ctx.__resta; ctx.__resta = null; return S.sentencia(st, x, ctx); }
      }
      else if (/^CREATE\s+OR\s+REPLACE\s+PROCEDURE\b/i.test(h)) throw P.sintaxi(s.replace(/^CREATE\s+OR\s+REPLACE\s+/i, '').replace(/^/, ''), 1);
      else if (/^DROP\s+PROCEDURE\b/i.test(h)) { if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx); r = fet(ctx, dropProcedure(st, s, ctx, av), av); }
      else if (/^ALTER\s+PROCEDURE\b/i.test(h)) { if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx); r = fet(ctx, alterProcedure(st, s, ctx), av); }
      else if (/^SHOW\s+CREATE\s+PROCEDURE\b/i.test(h)) r = fet(ctx, showCreate(st, s, ctx), av);
      else if (/^SHOW\s+(PROCEDURE|FUNCTION)\s+STATUS\b/i.test(h)) r = fet(ctx, showStatus(st, s, ctx, baseActual), av);
      else if (/^SHOW\s+(PROCEDURE|FUNCTION)\s+CODE\b/i.test(h)) throw E(1289, 'HY000', 'The \'SHOW PROCEDURE|FUNCTION CODE\' feature is disabled; you need MySQL built with \'--with-debug\' to have it working');
      else if (/^(GRANT|REVOKE)\b[\s\S]*\bON\s+PROCEDURE\b/i.test(h)) r = fet(ctx, grantProc(st, s, ctx), av);
      else if (/^GET\s+((CURRENT|STACKED)\s+)?DIAGNOSTICS\b/i.test(h)) { if (/^GET\s+STACKED/i.test(h)) throw E(1887, '0Z002', 'GET STACKED DIAGNOSTICS when handler not active'); getDiagClient(st, s, ctx); return { afectades: 0 }; }
      else if ((m = s.match(/^SET\s+(?:(GLOBAL|PERSIST)\s+|SESSION\s+|LOCAL\s+|@@(?:(GLOBAL)\.|SESSION\.|LOCAL\.)?)?max_sp_recursion_depth\s*(?::=|=)\s*(\S+)$/i))) {
        const v = m[3].replace(/^'|'$/g, '');
        if (!/^-?\d+$/.test(v)) throw E(1232, '42000', 'Incorrect argument type to variable \'max_sp_recursion_depth\'');
        let n = +v; if (n < 0 || n > 255) { av.push(['Warning', 1292, 'Truncated incorrect max_sp_recursion_depth value: \'' + v + '\'']); n = Math.max(0, Math.min(255, n)); }
        if (m[1] || m[2]) st.maxRecGlobal = n; else ctx.maxRec = n;
        r = fet(ctx, { afectades: 0 }, av);
      }
      else if (/^CALL\b/i.test(h)) {
        r = callClient(st, s, ctx);
        const avs = r.__avisos; delete r.__avisos;
        fet(ctx, r, avs || []);
        ctx.da = r.err ? [{ codi: r.err.codi, estat: r.err.estat, msg: r.err.msg, nivell: 'Error' }] : (avs || []).map(a => ({ codi: a[1], estat: estatAvis(a[1]), msg: a[2], nivell: a[0] }));
        return r;
      }
    } catch (e) {
      if (e instanceof ErrMy) { r = fet(ctx, { err: e.my }, av); ctx.rc = -1; ctx.da = [{ codi: e.my.codi, estat: e.my.estat, msg: e.my.msg, nivell: 'Error' }]; return r; }
      throw e;
    }
    if (r) { ctx.rc = r.err ? -1 : 0; ctx.da = r.err ? [{ codi: r.err.codi, estat: r.err.estat, msg: r.err.msg, nivell: 'Error' }] : (r.llistaAvisos || []).map(a => ({ codi: a[1], estat: estatAvis(a[1]), msg: a[2], nivell: a[0] })); return r; }
    // @@max_sp_recursion_depth i ROW_COUNT() a les consultes del client
    let s2 = s;
    if (/@@(?:SESSION\.|LOCAL\.|GLOBAL\.)?max_sp_recursion_depth\b/i.test(h)) s2 = substitueix(s2, amaga(s2), /@@(?:SESSION\.|LOCAL\.|(GLOBAL)\.)?max_sp_recursion_depth\b/gi, String(maxRec(ctx)));
    if (/\bROW_COUNT\s*\(\s*\)/i.test(h) && !ctx.dinsTrigger) s2 = substitueix(s2, amaga(s2), /\bROW_COUNT\s*\(\s*\)/gi, String(ctx.rc === undefined ? -1 : ctx.rc), 'ROW_COUNT()');
    const nc0 = NOMS_COL.length;
    r = PREV.sentencia(st, s2, ctx, base);
    if (r.cols && NOMS_COL.length) r.cols = r.cols.map(c => { const mm = /^__col(\d+)$/.exec(c); return mm ? NOMS_COL[+mm[1]] : c; });
    NOMS_COL.length = 0; void nc0;
    if (!ctx.dinsTrigger) {
      ctx.rc = r.err ? -1 : r.afectades !== undefined ? r.afectades : r.rows ? -1 : 0;
      ctx.da = r.err ? [{ codi: r.err.codi, estat: r.err.estat, msg: r.err.msg, nivell: 'Error' }] : (r.llistaAvisos || []).map(a => ({ codi: a[1], estat: estatAvis(a[1]), msg: a[2], nivell: a[0] }));
    }
    return r;
  }

  S._ext = Object.assign({}, PREV, { sentencia });
  S._rutines = { cridaNode, troba, rutinesDe, textCreate, sincronitza, executaProc, tePriv };
})(typeof self !== 'undefined' ? self : this);
