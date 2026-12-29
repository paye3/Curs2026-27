/* Procediments i funcions emmagatzemades al laboratori (Tema 7 · 7.4 i 7.5): CREATE FUNCTION (RETURNS, RETURN, error 1418, funcions dins de les expressions SQL com a funcions de SQLite), CREATE/DROP/ALTER PROCEDURE, CALL amb paràmetres IN, OUT i INOUT,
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
  const tipusDe = R => R.tipus || 'PROCEDURE';
  const troba = (db, nom, tipus) => rutinesDe(db).find(r => low(r.nom) === low(nom) && tipusDe(r) === (tipus || 'PROCEDURE'));
  const ara = st => (st.avui || S.avuiISO()) + ' ' + _.hora();
  const limitat = (st, u) => !!(st.users[u] && st.users[u].creat);
  function dbDe(st, ctx, q) { const d = S.resolDb(st, q || ctx.db); if (!d) { if (q) throw E(1049, '42000', 'Unknown database \'' + q + '\''); throw E(1046, '3D000', 'No database selected'); } return d; }
  // permisos: EXECUTE / ALTER ROUTINE sobre el procediment o sobre la base de dades; CREATE ROUTINE sobre la base de dades
  function tePriv(st, u, db, nom, priv, tipus) {
    if (!limitat(st, u)) return true;
    return (st.users[u].grants || []).some(g => {
      const okDb = g.db === '*' || low(g.db) === low(db);
      const okPriv = g.privs.includes('ALL') || g.privs.includes(priv);
      if (g.tipus === 'PROCEDURE' || g.tipus === 'FUNCTION') return nom && okDb && g.tipus === (tipus || 'PROCEDURE') && low(g.obj) === low(nom) && okPriv;
      return !g.tipus && okDb && g.obj === '*' && okPriv;
    });
  }
  const veuRutina = (st, u, db, R) => !limitat(st, u) || tePriv(st, u, db.nom, R.nom, 'EXECUTE', tipusDe(R)) || tePriv(st, u, db.nom, R.nom, 'ALTER ROUTINE', tipusDe(R));
  const textRet = tc => tc.t + (tc.k === 'str' || tc.k === 'enum' || tc.k === 'set' ? ' CHARSET utf8mb4' : '');
  function textCreate(R) {
    const c = R.carac, l = [];
    if (c.dades !== 'CONTAINS SQL') l.push(c.dades);
    if (c.determ) l.push('DETERMINISTIC');
    if (c.security === 'INVOKER') l.push('SQL SECURITY INVOKER');
    if (c.comment) l.push('COMMENT ' + P.escLit(c.comment));
    return 'CREATE DEFINER=' + qn(R.definer.u) + '@' + qn(R.definer.h) + ' ' + tipusDe(R) + ' ' + qn(R.nom) + '(' + R.paramsText + ')' + (R.ret ? ' RETURNS ' + textRet(R.ret) : '') + '\n' + l.map(x => '    ' + x + '\n').join('') + R.cos;
  }
  function sincronitza(db) { // text de mysqldump --routines
    // mysqldump: primer les funcions i després els procediments, cada grup per ordre alfabètic
    db.routines = rutinesDe(db).slice().sort((a, b) => tipusDe(a) !== tipusDe(b) ? (tipusDe(a) === 'FUNCTION' ? -1 : 1) : low(a.nom) < low(b.nom) ? -1 : 1).map(R => '/*!50003 DROP ' + tipusDe(R) + ' IF EXISTS ' + qn(R.nom) + ' */;\n' +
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
  function parseParams(s, a, b, funcio) {
    const txt = s.slice(a, b);
    if (!txt.trim()) return [];
    const out = []; let pos = a;
    for (const x of divideix(txt)) {
      const m = x.match(/^\s*(?:(IN|OUT|INOUT)\s+)?(`(?:[^`]|``)+`|[\w$\u0080-\uffff]+)\s+([\s\S]+?)\s*$/i);
      if (!m || (funcio && m[1])) { const q = pos + x.length - x.trimStart().length; throw P.sintaxi(s.slice(q).trim(), liniaDe(s, q)); }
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
  const RE_RETURNS = /\s*RETURNS\s+([A-Za-z]+(?:\s+PRECISION)?(?:\s*\((?:[^()']|'(?:[^'\\]|\\.|'')*')*\))?(?:\s+(?:UNSIGNED|SIGNED|ZEROFILL))*(?:\s+(?:CHARACTER\s+SET|CHARSET|COLLATE)\s+\w+)*)/iy;
  function createProcedure(st, s, ctx, av, tipus) {
    tipus = tipus || 'PROCEDURE';
    const funcio = tipus === 'FUNCTION';
    const h = amaga(s);
    const re = new RegExp('^CREATE\\s+(?:DEFINER\\s*=\\s*(CURRENT_USER(?:\\s*\\(\\s*\\))?|(?:\'[^\']*\'|' + RE_ID + ')(?:\\s*@\\s*(?:\'[^\']*\'|`[^`]*`|[\\w.%-]+))?)\\s+)?' + tipus + '\\s+(IF\\s+NOT\\s+EXISTS\\s+)?(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s*\\(', 'i');
    const m = h.match(re);
    if (!m) { const m2 = h.match(new RegExp('^CREATE\\s+(?:DEFINER\\s*=\\s*\\S+\\s+)?' + tipus + '\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?', 'i')); const p = m2 ? m2[0].length : 0; throw P.sintaxi(s.slice(p).trim(), liniaDe(s, p)); }
    const a = m[0].length - 1, b = tancament(h, a);
    if (b < 0) throw P.sintaxi('', liniaDe(s, s.length));
    const params = parseParams(s, a + 1, b, funcio);
    let ret = null, k0 = b + 1;
    if (funcio) {
      RE_RETURNS.lastIndex = k0; const mr = RE_RETURNS.exec(s);
      const tc = mr && _.tipusCol(mr[1].replace(/\s+(CHARACTER\s+SET|CHARSET|COLLATE)\s+\S+/gi, ''));
      if (!mr || !tc) { const q = k0 + (s.slice(k0).length - s.slice(k0).trimStart().length); throw P.sintaxi(s.slice(q).trim(), liniaDe(s, q)); }
      ret = tc; k0 = RE_RETURNS.lastIndex;
    }
    const carac = { comment: '', security: 'DEFINER', dades: 'CONTAINS SQL', determ: false };
    const k = caracteristiques(s, k0, carac, false);
    const off = k + (s.slice(k).length - s.slice(k).trimStart().length);
    let cos = s.slice(off).trim();
    if (!cos) throw P.sintaxi('', liniaDe(s, s.length));
    let Pr = P.parser(cos, { text: s, off, multi: ctx.on === 'mysql', rutina: true, funcio });
    if (Pr.resta !== undefined) { const resta = Pr.resta; cos = cos.slice(0, Pr.fi).trim(); Pr = P.parser(cos, { text: s, off, rutina: true, funcio }); ctx.__resta = resta; }
    const ov = { rutina: true, funcio, params: params.map(p => p.nom) };
    P.valida(Pr, ov);
    const db = dbDe(st, ctx, m[3] ? unq(m[3]) : null);
    const nom = unq(m[4]);
    if (funcio && !ov.teReturn) throw E(1320, '42000', 'No RETURN found in FUNCTION ' + db.nom + '.' + nom);
    if (limitat(st, ctx.usuari) && !tePriv(st, ctx.usuari, db.nom, null, 'CREATE ROUTINE')) throw E(1044, '42000', 'Access denied for user \'' + ctx.usuari + '\'@\'%\' to database \'' + db.nom + '\'');
    if (troba(db, nom, tipus)) { if (m[2]) { av.push(['Note', 1304, tipus + ' ' + nom + ' already exists']); return { afectades: 0 }; } throw E(1304, '42000', tipus + ' ' + nom + ' already exists'); }
    if (funcio && !carac.determ && carac.dades !== 'NO SQL' && carac.dades !== 'READS SQL DATA' && !st.confiaFuncions) throw E(1418, 'HY000', 'This function has none of DETERMINISTIC, NO SQL, or READS SQL DATA in its declaration and binary logging is enabled (you *might* want to use the less safe log_bin_trust_function_creators variable)');
    let definer = { u: ctx.usuariReal || ctx.usuari, h: '%' };
    if (m[1] && !/^CURRENT_USER/i.test(m[1])) { const dm = s.slice(h.indexOf(m[1]), h.indexOf(m[1]) + m[1].length).match(/^(?:'([^']*)'|`([^`]*)`|([\w$]+))(?:\s*@\s*(?:'([^']*)'|`([^`]*)`|([\w.%-]+)))?$/); if (dm) definer = { u: dm[1] || dm[2] || dm[3], h: dm[4] || dm[5] || dm[6] || '%' }; }
    const moment = ara(st);
    const R = { tipus, nom, params, paramsText: s.slice(a + 1, b), ret, carac, cos, prog: Pr.prog, tk: Pr.tk, definer, sqlMode: P.SQL_MODE, creat: moment, modif: moment };
    rutinesDe(db).push(R); sincronitza(db);
    if (funcio) instalUna(db, R);
    _.registra(st, { tipus: 'rutina', rutina: tipus, accio: 'create', db: db.nom, nom, params: params.map(p => (funcio ? '' : p.mode + ' ') + p.nom + ' ' + p.tc.t), ret: ret && ret.t, sql: s, usuari: ctx.usuari, on: ctx.on });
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
    const m = s.match(/^DROP\s+(PROCEDURE|FUNCTION)\s+(IF\s+EXISTS\s+)?/i);
    const tipus = m[1].toUpperCase();
    const x = nomRutina(st, ctx, s.slice(m[0].length), 'DROP');
    if (x.resta.trim()) throw P.sintaxi(x.resta.trim());
    const R = troba(x.db, x.nom, tipus);
    if (!R) { if (m[2]) { av.push(['Note', 1305, tipus + ' ' + x.db.nom + '.' + x.nom + ' does not exist']); return { afectades: 0 }; } throw E(1305, '42000', tipus + ' ' + x.db.nom + '.' + x.nom + ' does not exist'); }
    if (!tePriv(st, ctx.usuari, x.db.nom, R.nom, 'ALTER ROUTINE', tipus)) throw E(1370, '42000', 'alter routine command denied to user \'' + ctx.usuari + '\'@\'%\' for routine \'' + x.db.nom + '.' + R.nom + '\'');
    const L = rutinesDe(x.db); L.splice(L.indexOf(R), 1); sincronitza(x.db);
    if (tipus === 'FUNCTION') instalUna(x.db, R, true);
    // els permisos sobre la rutina desapareixen amb ella
    Object.values(st.users).forEach(U => { if (U.grants) U.grants = U.grants.filter(g => !(g.tipus === tipus && low(g.db) === low(x.db.nom) && low(g.obj) === low(R.nom))); });
    _.registra(st, { tipus: 'rutina', rutina: tipus, accio: 'drop', db: x.db.nom, nom: R.nom, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }
  function alterProcedure(st, s, ctx) {
    const m = s.match(/^ALTER\s+(PROCEDURE|FUNCTION)\s+/i);
    const tipus = m[1].toUpperCase();
    const x = nomRutina(st, ctx, s.slice(m[0].length));
    const R = troba(x.db, x.nom, tipus);
    const carac = R ? Object.assign({}, R.carac) : { comment: '', security: 'DEFINER', dades: 'CONTAINS SQL', determ: false };
    const k = caracteristiques(x.resta, 0, carac, true);
    if (x.resta.slice(k).trim()) throw P.sintaxi(x.resta.slice(k).trim());
    if (!R) throw E(1305, '42000', tipus + ' ' + x.db.nom + '.' + x.nom + ' does not exist');
    if (!tePriv(st, ctx.usuari, x.db.nom, R.nom, 'ALTER ROUTINE', tipus)) throw E(1370, '42000', 'alter routine command denied to user \'' + ctx.usuari + '\'@\'%\' for routine \'' + x.db.nom + '.' + R.nom + '\'');
    R.carac = carac; R.modif = ara(st); sincronitza(x.db);
    _.registra(st, { tipus: 'rutina', rutina: tipus, accio: 'alter', db: x.db.nom, nom: R.nom, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }
  function showCreate(st, s, ctx) {
    const m = s.match(/^SHOW\s+CREATE\s+(PROCEDURE|FUNCTION)\s+/i);
    const tipus = m[1].toUpperCase(), Tn = tipus === 'FUNCTION' ? 'Function' : 'Procedure';
    const x = nomRutina(st, ctx, s.slice(m[0].length));
    if (x.resta.trim()) throw P.sintaxi(x.resta.trim());
    const R = troba(x.db, x.nom, tipus);
    if (!R || !veuRutina(st, ctx.usuari, x.db, R)) throw E(1305, '42000', tipus + ' ' + x.nom + ' does not exist');
    const text = limitat(st, ctx.usuari) && !tePriv(st, ctx.usuari, x.db.nom, R.nom, 'ALTER ROUTINE', tipus) ? null : textCreate(R);
    return _.taulaSimple([Tn, 'sql_mode', 'Create ' + Tn, 'character_set_client', 'collation_connection', 'Database Collation'], [[R.nom, R.sqlMode, text, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci']]);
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
    const tipus = m[1].toUpperCase();
    let rows = totes(st, ctx).filter(({ R }) => tipusDe(R) === tipus).map(({ db, R }) => [db.nom, R.nom, tipus, R.definer.u + '@' + R.definer.h, R.modif, R.creat, R.carac.security, R.carac.comment, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci']);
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
    S.vistes.IS_EXTRA.routines = (st, ctx) => totes(st, ctx).map(({ db, R }) => [R.nom, 'def', db.nom, R.nom, tipusDe(R)].concat(R.ret ? infoTipus(R.ret).concat([R.ret.t]) : ['', null, null, null, null, null, null, null, null]).concat(['SQL', limitat(st, ctx.usuari) && !tePriv(st, ctx.usuari, db.nom, R.nom, 'ALTER ROUTINE', tipusDe(R)) ? null : R.cos, null, 'SQL', 'SQL', R.carac.determ ? 'YES' : 'NO', R.carac.dades, null, R.carac.security, R.creat, R.modif, R.sqlMode, R.carac.comment, R.definer.u + '@' + R.definer.h, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci']));
    S.vistes.IS.parameters = ['SPECIFIC_CATALOG', 'SPECIFIC_SCHEMA', 'SPECIFIC_NAME', 'ORDINAL_POSITION', 'PARAMETER_MODE', 'PARAMETER_NAME', 'DATA_TYPE', 'CHARACTER_MAXIMUM_LENGTH', 'CHARACTER_OCTET_LENGTH', 'NUMERIC_PRECISION', 'NUMERIC_SCALE', 'DATETIME_PRECISION', 'CHARACTER_SET_NAME', 'COLLATION_NAME', 'DTD_IDENTIFIER', 'ROUTINE_TYPE'];
    S.vistes.IS_EXTRA.parameters = (st, ctx) => totes(st, ctx).flatMap(({ db, R }) => {
      const files = R.params.map((p, k) => { const i = infoTipus(p.tc); return ['def', db.nom, R.nom, k + 1, p.mode, p.nom, i[0], i[1], i[2], i[3], i[4], i[5], i[6], i[7], p.tc.t, tipusDe(R)]; });
      if (R.ret) { const i = infoTipus(R.ret); files.unshift(['def', db.nom, R.nom, 0, null, null, i[0], i[1], i[2], i[3], i[4], i[5], i[6], i[7], R.ret.t, 'FUNCTION']); } // la fila 0 és el valor de retorn
      return files;
    });
  }

  /* ================= GRANT … ON PROCEDURE ================= */
  const usuariHost = x => { const m = x.trim().match(/^('[^']*'|`[^`]*`|"[^"]*"|[\w.$-]+)(?:\s*@\s*('[^']*'|`[^`]*`|"[^"]*"|[\w.%$-]+))?$/); if (!m) return null; const t = y => y.replace(/^['`"]|['`"]$/g, ''); return { u: t(m[1]), h: m[2] ? t(m[2]) : '%' }; };
  function grantProc(st, s, ctx) {
    const m0 = s.match(new RegExp('^(GRANT|REVOKE)\\s+([\\w\\s,]+?)\\s+ON\\s+(PROCEDURE|FUNCTION)\\s+(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s+(TO|FROM)\\s+([\\s\\S]+)$', 'i'));
    if (!m0) throw P.sintaxi(s.replace(/^\S+\s+/, ''));
    const tipus = m0[3].toUpperCase(); const m = [m0[0], m0[1], m0[2], m0[4], m0[5], m0[6], m0[7]];
    const grant = /GRANT/i.test(m[1]);
    if ((grant && !/TO/i.test(m[5])) || (!grant && !/FROM/i.test(m[5]))) throw P.sintaxi(m[5]);
    if (ctx.usuari !== 'root') throw E(1227, '42000', 'Access denied; you need (at least one of) the GRANT OPTION privilege(s) for this operation');
    let privs = m[2].split(',').map(x => x.trim().toUpperCase().replace(/\s+/g, ' ')).map(x => x === 'ALL PRIVILEGES' ? 'ALL' : x);
    if (privs.some(p => !['ALL', 'EXECUTE', 'ALTER ROUTINE'].includes(p))) throw E(1144, '42000', 'Illegal GRANT/REVOKE command; please consult the manual to see which privileges can be used');
    if (privs.includes('ALL')) privs = ['EXECUTE', 'ALTER ROUTINE'];
    const db = dbDe(st, ctx, m[3] ? unq(m[3]) : null);
    const R = troba(db, unq(m[4]), tipus);
    if (!R) throw E(1305, '42000', tipus + ' ' + unq(m[4]) + ' does not exist');
    for (const x of m[6].split(',')) {
      const uh = usuariHost(x); if (!uh) throw P.sintaxi(x);
      const U = st.users[uh.u];
      if (!U || low(U.host || '%') !== low(uh.h)) throw grant ? E(1410, '42000', 'You are not allowed to create a user with GRANT') : E(1141, '42000', 'There is no such grant defined for user \'' + uh.u + '\' on host \'' + uh.h + '\'');
      if (!U.creat) throw E(1227, '42000', 'Access denied; (laboratori: els permisos dels usuaris root, copies i app no es poden canviar)');
      U.grants = U.grants || [];
      let g = U.grants.find(y => y.tipus === tipus && low(y.db) === low(db.nom) && low(y.obj) === low(R.nom));
      if (grant) { if (!g) { g = { db: db.nom, obj: R.nom, privs: [], tipus }; U.grants.push(g); } privs.forEach(p => { if (!g.privs.includes(p)) g.privs.push(p); }); }
      else {
        if (!g || !privs.some(p => g.privs.includes(p))) throw E(1403, '42000', 'There is no such grant defined for user \'' + uh.u + '\' on host \'' + uh.h + '\' on routine \'' + R.nom + '\'');
        g.privs = g.privs.filter(p => !privs.includes(p)); if (!g.privs.length) U.grants.splice(U.grants.indexOf(g), 1);
      }
      _.registra(st, { tipus: grant ? 'grant' : 'revoke', usuari: uh.u, privs, db: db.nom, obj: R.nom, objTipus: tipus, per: ctx.usuari });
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

  /* ================= funcions: s'executen des de les expressions SQL (funcions de SQLite) ================= */
  const pilaSent = [];   // sentències en curs: { st, ctx, text, avisos }
  const pilaFn = [];     // funcions en execució (db.nom)
  let darrera = null;
  // noms de funcions natives de MySQL: una funció amb el mateix nom no substitueix la natiua (Note 1585)
  const NATIVES = new Set(('abs acos adddate addtime aes_decrypt aes_encrypt ascii asin atan atan2 avg benchmark bin bit_and bit_count bit_length bit_or bit_xor cast ceil ceiling char char_length character_length charset coalesce collation compress concat concat_ws connection_id conv convert convert_tz cos cot count crc32 curdate current_date current_time current_timestamp current_user curtime database date date_add date_format date_sub datediff day dayname dayofmonth dayofweek dayofyear degrees elt exp export_set extract field find_in_set floor format found_rows from_base64 from_days from_unixtime greatest group_concat hex hour if ifnull inet_aton inet_ntoa insert instr interval isnull json_array json_arrayagg json_extract json_object json_objectagg last_day last_insert_id lcase least left length ln locate log log10 log2 lower lpad ltrim make_set makedate maketime max md5 microsecond mid min minute mod month monthname now nullif oct octet_length ord period_add period_diff pi position pow power quarter quote radians rand regexp_instr regexp_like regexp_replace regexp_substr repeat replace reverse right round row_count rpad rtrim schema sec_to_time second session_user sha sha1 sha2 sign sin sleep soundex space sqrt std stddev str_to_date strcmp subdate substr substring substring_index subtime sum sysdate system_user tan time time_format time_to_sec timediff timestamp timestampadd timestampdiff to_base64 to_days to_seconds trim truncate ucase unhex unix_timestamp upper user utc_date utc_time utc_timestamp uuid values var_pop var_samp variance version week weekday weekofyear year yearweek').split(' '));
  const fmtNum = x => Number.isInteger(x) ? String(x) : String(+x.toPrecision(15));
  function instalUna(db, R) {
    if (!db.sql || NATIVES.has(low(R.nom))) return;
    const reg = db.sql.__udf || (db.sql.__udf = new Set());
    if (reg.has(low(R.nom))) return;
    reg.add(low(R.nom));
    const nom = R.nom;
    const fn = function () {
      const args = Array.prototype.slice.call(arguments);
      try {
        const F = troba(db, nom, 'FUNCTION');
        if (!F) throw E(1305, '42000', 'FUNCTION ' + db.nom + '.' + nom + ' does not exist');
        return cridaFuncio(db, F, args);
      } catch (e) {
        const my = e instanceof ErrMy ? e.my : { codi: 1105, estat: 'HY000', msg: 'Unknown error (laboratori: ' + String(e && e.message || e) + ')' };
        _.errUdf = my;
        throw 'MYSQLERR|' + my.codi + '|' + my.msg; // sql.js conserva el text d'un error llançat com a cadena
      }
    };
    Object.defineProperty(fn, 'length', { value: -1 }); // nombre variable d'arguments: l'error 1318 el dona la funció
    db.sql.create_function(low(nom), fn);
  }
  function instalTotes(st) { Object.values(st.dbs).forEach(db => { if (db.rutines && db.sql) db.rutines.forEach(R => { if (tipusDe(R) === 'FUNCTION') instalUna(db, R); }); }); }
  // taules que fa servir la sentència que crida la funció (per a l'error 1442)
  function taulesSent(db, text) {
    const noms = new Set(Object.keys(db.taules || {}).map(low));
    const out = new Set(); const re = /`([^`]+)`|\b([A-Za-z_][\w$]*)\b/g; let m; const h = amaga(text);
    while ((m = re.exec(h))) { const n = low(m[1] || m[2]); if (noms.has(n) && h[re.lastIndex] !== '(') out.add(low(db.nom + '.' + n)); }
    return [...out];
  }
  // el text de la crida tal com és a la sentència (MySQL l'usa com a nom de la «columna» als errors 1264 i 1406)
  function textCrida(text, nom, vals) {
    const h = amaga(text), re = new RegExp('(^|[^\\w$.])`?' + nom.replace(/\$/g, '\\$') + '`?\\s*\\(', 'gi'); let m; const cands = [];
    while ((m = re.exec(h))) {
      const ob = m.index + m[0].length - 1; let d = 0, fi = -1;
      for (let j = ob; j < h.length; j++) { if (h[j] === '(') d++; else if (h[j] === ')') { d--; if (!d) { fi = j; break; } } }
      if (fi < 0) continue;
      const inner = text.slice(ob + 1, fi), parts = inner.trim() ? divideix(inner).map(x => x.trim()) : [];
      if (parts.length !== vals.length) continue;
      cands.push(text.slice(m.index + m[1].length, fi + 1).replace(/^`|`(?=\s*\()/g, ''));
      const ok = parts.every((t, k) => { const v = vals[k]; if (/^NULL$/i.test(t)) return v === null || v === undefined; if (/^-?\d+(\.\d+)?$/.test(t)) return v !== null && +t === +v; if (/^'(?:[^'\\]|\\.|'')*'$/.test(t)) return v !== null && _.llegeixLit(t, 0)[0] === String(v); return false; });
      if (ok) return text.slice(m.index + m[1].length, fi + 1).replace(/^`|`(?=\s*\()/g, '');
    }
    return cands.length === 1 ? cands[0] : null;
  }
  function cridaFuncio(db, R, args) {
    const top = pilaSent[pilaSent.length - 1] || darrera;
    if (!top) throw E(1305, '42000', 'FUNCTION ' + db.nom + '.' + R.nom + ' does not exist');
    const st = top.st, ctx = top.ctx;
    if (!tePriv(st, ctx.usuari, db.nom, R.nom, 'EXECUTE', 'FUNCTION')) throw E(1370, '42000', 'execute command denied to user \'' + ctx.usuari + '\'@\'%\' for routine \'' + db.nom + '.' + R.nom + '\'');
    if (args.length !== R.params.length) throw E(1318, '42000', 'Incorrect number of arguments for FUNCTION ' + db.nom + '.' + R.nom + '; expected ' + R.params.length + ', got ' + args.length);
    const clau = low(db.nom + '.' + R.nom);
    if (pilaFn.includes(clau)) throw E(1424, 'HY000', 'Recursive stored functions and triggers are not allowed.');
    if (pilaFn.length >= MAX_PILA) throw E(1436, 'HY000', 'Thread stack overrun (laboratori: massa crides niuades)');
    const scope = new Map();
    R.params.forEach(p => scope.set(low(p.nom), { nom: p.nom, tc: p.tc, num: P.NUM.has(p.tc.k), v: null }));
    const invocador = ctx.usuariReal || ctx.usuari || 'root';
    const c2 = { usuari: R.carac.security === 'INVOKER' ? invocador : R.definer.u, usuariReal: invocador, hostReal: ctx.hostReal, db: db.nom, on: 'funcio', vars: ctx.vars || (ctx.vars = {}), fkc: ctx.fkc, dinsTrigger: 'fn:' + R.nom, dinsFuncio: R.nom, sqlMode: R.sqlMode, localInfile: ctx.localInfile, maxRec: ctx.maxRec };
    const out = { resultats: [], pila: [], rc: -1, dinsTrigger: true, funcio: R.nom };
    const avisos = top.avisos || (top.avisos = []);
    const env = { st, db, tk: R.tk, src: R.cos, scopes: [scope], passos: 0, frames: [], hstack: [], da: [], rc: -1, resultats: out.resultats, invocador: invocador + '@' + (ctx.hostReal || CLI), definer: R.definer.u + '@' + R.definer.h, c2, rutina: R, out, dinsTrigger: true, avisConv: avisos };
    const val = a => a instanceof Uint8Array ? new TextDecoder().decode(a) : typeof a === 'number' ? fmtNum(a) : a;
    args.forEach((a, k) => { if (a !== null && a !== undefined) P.assignaVar(env, R.params[k].nom, { v: val(a), num: typeof a === 'number' }); });
    delete env.avisConv;
    // el valor de retorn es converteix al tipus de RETURNS (la «columna» és la crida: f(5))
    const nomCol = textCrida(top.text, R.nom, args.map(val)) || R.nom + '(' + args.map(a => a === null || a === undefined ? 'NULL' : typeof a === 'number' ? fmtNum(a) : P.escLit(val(a))).join(', ') + ')';
    env.retorna = x => {
      const sc = new Map(); sc.set(low(nomCol), { nom: nomCol, tc: R.ret, num: P.NUM.has(R.ret.k), v: null });
      P.assignaVar({ scopes: [sc], avisConv: avisos, c2 }, nomCol, x || { v: null });
      return sc.get(low(nomCol)).v;
    };
    const taules = taulesSent(db, top.text);
    const pila = st.__pilaTrig || (st.__pilaTrig = []);
    pilaFn.push(clau); pila.push(...taules);
    let ret = null, acabat = false;
    try { P.run(env, R.prog); }
    catch (e) {
      if (e instanceof P.Retorn) { ret = e.x; acabat = true; }
      else if (e instanceof P.Salt) throw E(1308, '42000', 'LEAVE with no matching label: ' + e.label);
      else throw e;
    } finally { pilaFn.pop(); pila.splice(pila.length - taules.length, taules.length); }
    if (!acabat) throw E(1321, '2F005', 'FUNCTION ' + R.nom + ' ended without RETURN');
    const v = ret;
    if (v === null || v === undefined) return null;
    if (['int', 'dec', 'real', 'float', 'double'].includes(R.ret.k)) { const n = +v; return isNaN(n) ? v : n; }
    return String(v);
  }
  function kindRet(tc) {
    if (tc.k === 'dec') return { k: 'dec', s: tc.s || 0 };
    if (tc.k === 'int' || tc.k === 'date' || tc.k === 'datetime' || tc.k === 'real') return { k: tc.k };
    return { k: 'str' };
  }
  _.kindFn = (F, db) => { const R = db && db.rutines && troba(db, F, 'FUNCTION'); return R ? kindRet(R.ret) : null; };
  // una funció emmagatzemada no pot anar dins un CHECK, una columna generada ni un DEFAULT
  function comprovaDdl(st, s, ctx) {
    const db = S.resolDb(st, ctx.db); if (!db || !db.rutines) return;
    const fns = db.rutines.filter(R => tipusDe(R) === 'FUNCTION' && !NATIVES.has(low(R.nom)));
    if (!fns.length) return;
    const h = amaga(s);
    const usaFn = txt => { for (const R of fns) if (new RegExp('(^|[^\\w$.`])`?' + R.nom.replace(/\$/g, '\\$') + '`?\\s*\\(', 'i').test(txt)) return R; return null; };
    const parent = k => { let d = 0; for (let j = k; j < h.length; j++) { if (h[j] === '(') d++; else if (h[j] === ')') { d--; if (!d) return j; } } return h.length - 1; };
    const mT = h.match(/^(?:CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?|ALTER\s+TABLE\s+)(?:`?\w+`?\s*\.\s*)?`?(\w+)`?\s*/i);
    if (!mT) return;
    const taula = mT[1];
    let items;
    if (/^CREATE/i.test(h)) { const a = h.indexOf('(', mT[0].length - 1); if (a < 0) return; const b = parent(a); items = divideix(s.slice(a + 1, b)); }
    else items = divideix(s.slice(mT[0].length)).map(x => x.replace(/^\s*(?:ADD|MODIFY)\s+(?:COLUMN\s+)?|^\s*CHANGE\s+(?:COLUMN\s+)?(?:`[^`]+`|\w+)\s+/i, ''));
    let nChk = 0;
    for (const it of items) {
      const hi = amaga(it).trim(), ti = it.trim();
      const mC = hi.match(/^(?:CONSTRAINT\s+(`[^`]+`|\w+)\s+)?CHECK\s*\(/i);
      if (mC) { nChk++; const R = usaFn(ti.slice(mC[0].length - 1)); if (R) throw E(3814, 'HY000', 'An expression of a check constraint \'' + (mC[1] ? unq(mC[1]) : taula + '_chk_' + nChk) + '\' contains disallowed function: `' + R.nom + '`.'); continue; }
      if (/^(PRIMARY|UNIQUE|KEY|INDEX|FOREIGN|CONSTRAINT|FULLTEXT|SPATIAL)\b/i.test(hi)) continue;
      const mc = ti.match(/^(`[^`]+`|[\w$]+)/); if (!mc) continue;
      const col = unq(mc[1]);
      let mm;
      if ((mm = hi.match(/\bAS\s*\(/i))) { const R = usaFn(ti.slice(mm.index)); if (R) throw E(3763, 'HY000', 'Expression of generated column \'' + col + '\' contains a disallowed function: `' + R.nom + '`.'); }
      if ((mm = hi.match(/\bDEFAULT\s*\(/i))) { const R = usaFn(ti.slice(mm.index)); if (R) throw E(3770, 'HY000', 'Default value expression of column \'' + col + '\' contains a disallowed function: `' + R.nom + '`.'); }
      if ((mm = hi.match(/\bCHECK\s*\(/i))) { nChk++; const R = usaFn(ti.slice(mm.index)); if (R) throw E(3814, 'HY000', 'An expression of a check constraint \'' + taula + '_chk_' + nChk + '\' contains disallowed function: `' + R.nom + '`.'); }
    }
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
    if (!pilaSent.length) _.errUdf = null;
    instalTotes(st);
    const ent = { st, ctx, text: String(sql), avisos: null };
    pilaSent.push(ent); darrera = ent;
    let r;
    try { r = sentencia0(st, sql, ctx, base); }
    finally { pilaSent.pop(); }
    // avisos de la conversió dels arguments i del valor de retorn de les funcions (Note 1265…)
    if (ent.avisos && ent.avisos.length && r && !r.err) {
      r.llistaAvisos = (r.llistaAvisos || []).concat(ent.avisos); r.avisos = r.llistaAvisos.length;
      ctx.avisos = (ctx.avisos || []).concat(ent.avisos);
      if (!ctx.dinsTrigger) ctx.da = (ctx.da || []).concat(ent.avisos.map(a => ({ codi: a[1], estat: estatAvis(a[1]), msg: a[2], nivell: a[0] })));
    }
    return r;
  }
  function sentencia0(st, sql, ctx, base) {
    baseActual = base || baseActual;
    const s = String(sql).trim().replace(/;\s*$/, '').trim();
    if (!s) return PREV.sentencia(st, sql, ctx, base);
    if (/^SHOW\s+(COUNT\s*\(\s*\*\s*\)\s+)?(WARNINGS|ERRORS)\b/i.test(s)) return PREV.sentencia(st, sql, ctx, base);
    const h = amaga(s);
    const av = [];
    let r = null, m;
    try {
      if ((m = h.match(/^CREATE\s+(?:DEFINER\s*=\s*(?:'[^']*'|`[^`]*`|[^\s@]+)(?:\s*@\s*(?:'[^']*'|`[^`]*`|\S+))?\s+)?(PROCEDURE|FUNCTION)\b/i))) {
        if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx);
        ctx.__resta = null;
        r = fet(ctx, createProcedure(st, s, ctx, av, m[1].toUpperCase()), av);
        if (ctx.__resta) { const x = ctx.__resta; ctx.__resta = null; return S.sentencia(st, x, ctx); }
      }
      else if (/^CREATE\s+OR\s+REPLACE\s+(PROCEDURE|FUNCTION)\b/i.test(h)) throw P.sintaxi(s.replace(/^CREATE\s+OR\s+REPLACE\s+/i, '').replace(/^/, ''), 1);
      else if (/^DROP\s+(PROCEDURE|FUNCTION)\b/i.test(h)) { if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx); r = fet(ctx, dropProcedure(st, s, ctx, av), av); }
      else if (/^ALTER\s+(PROCEDURE|FUNCTION)\b/i.test(h)) { if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx); r = fet(ctx, alterProcedure(st, s, ctx), av); }
      else if (/^SHOW\s+CREATE\s+(PROCEDURE|FUNCTION)\b/i.test(h)) r = fet(ctx, showCreate(st, s, ctx), av);
      else if (/^SHOW\s+(PROCEDURE|FUNCTION)\s+STATUS\b/i.test(h)) r = fet(ctx, showStatus(st, s, ctx, baseActual), av);
      else if (/^SHOW\s+(PROCEDURE|FUNCTION)\s+CODE\b/i.test(h)) throw E(1289, 'HY000', 'The \'SHOW PROCEDURE|FUNCTION CODE\' feature is disabled; you need MySQL built with \'--with-debug\' to have it working');
      else if (/^(GRANT|REVOKE)\b[\s\S]*\bON\s+(PROCEDURE|FUNCTION)\b/i.test(h)) r = fet(ctx, grantProc(st, s, ctx), av);
      else if (/^GET\s+((CURRENT|STACKED)\s+)?DIAGNOSTICS\b/i.test(h)) { if (/^GET\s+STACKED/i.test(h)) throw E(1887, '0Z002', 'GET STACKED DIAGNOSTICS when handler not active'); getDiagClient(st, s, ctx); return { afectades: 0 }; }
      else if ((m = s.match(/^SET\s+(?:(GLOBAL|PERSIST)\s+|SESSION\s+|LOCAL\s+|@@(?:(GLOBAL)\.|SESSION\.|LOCAL\.)?)?max_sp_recursion_depth\s*(?::=|=)\s*(\S+)$/i))) {
        const v = m[3].replace(/^'|'$/g, '');
        if (!/^-?\d+$/.test(v)) throw E(1232, '42000', 'Incorrect argument type to variable \'max_sp_recursion_depth\'');
        let n = +v; if (n < 0 || n > 255) { av.push(['Warning', 1292, 'Truncated incorrect max_sp_recursion_depth value: \'' + v + '\'']); n = Math.max(0, Math.min(255, n)); }
        if (m[1] || m[2]) st.maxRecGlobal = n; else ctx.maxRec = n;
        r = fet(ctx, { afectades: 0 }, av);
      }
      else if ((m = s.match(/^SET\s+(?:(GLOBAL|PERSIST)\s+|SESSION\s+|LOCAL\s+|@@(?:(GLOBAL)\.|SESSION\.|LOCAL\.)?)?log_bin_trust_function_creators\s*(?::=|=)\s*(\S+)$/i))) {
        if (!m[1] && !m[2]) throw E(1229, 'HY000', 'Variable \'log_bin_trust_function_creators\' is a GLOBAL variable and should be set with SET GLOBAL');
        if (ctx.usuari !== 'root') throw E(1227, '42000', 'Access denied; you need (at least one of) the SUPER or SYSTEM_VARIABLES_ADMIN privilege(s) for this operation');
        const v = m[3].replace(/^'|'$/g, '').toUpperCase();
        if (!['0', '1', 'ON', 'OFF', 'TRUE', 'FALSE'].includes(v)) throw E(1231, '42000', 'Variable \'log_bin_trust_function_creators\' can\'t be set to the value of \'' + m[3].replace(/^'|'$/g, '') + '\'');
        st.confiaFuncions = ['1', 'ON', 'TRUE'].includes(v);
        av.push(['Warning', 1287, '\'@@log_bin_trust_function_creators\' is deprecated and will be removed in a future release.']);
        r = fet(ctx, { afectades: 0 }, av);
      }
      else if (/^(CREATE|ALTER)\s+(TEMPORARY\s+)?TABLE\b/i.test(h)) comprovaDdl(st, s, ctx);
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
    const nc0 = NOMS_COL.length; // les sentències niuades (dins una funció) no toquen els noms de la sentència externa
    if (/@@(?:SESSION\.|LOCAL\.|GLOBAL\.)?max_sp_recursion_depth\b/i.test(h)) s2 = substitueix(s2, amaga(s2), /@@(?:SESSION\.|LOCAL\.|(GLOBAL)\.)?max_sp_recursion_depth\b/gi, String(maxRec(ctx)));
    if (/\bROW_COUNT\s*\(\s*\)/i.test(h) && !ctx.dinsTrigger) s2 = substitueix(s2, amaga(s2), /\bROW_COUNT\s*\(\s*\)/gi, String(ctx.rc === undefined ? -1 : ctx.rc), 'ROW_COUNT()');
    let avisVar = false;
    if (/@@(?:SESSION\.|LOCAL\.|GLOBAL\.)?log_bin_trust_function_creators\b/i.test(h)) { s2 = substitueix(s2, amaga(s2), /@@(?:SESSION\.|LOCAL\.|GLOBAL\.)?log_bin_trust_function_creators\b/gi, st.confiaFuncions ? '1' : '0'); avisVar = true; }
    if (/@@(?:SESSION\.|LOCAL\.|GLOBAL\.)?log_bin\b(?!_)/i.test(h)) s2 = substitueix(s2, amaga(s2), /@@(?:SESSION\.|LOCAL\.|GLOBAL\.)?log_bin\b(?!_)/gi, '1');
    // db.funcio(…) de la base de dades on s'executa: la funció de SQLite no porta el nom de la base de dades
    const dbAct = ctx.db && S.resolDb(st, ctx.db);
    if (dbAct && dbAct.rutines && dbAct.rutines.some(R => tipusDe(R) === 'FUNCTION')) {
      const h2 = amaga(s2), ed = []; let mq; const reQ2 = /(`?)(\w+)\1\s*\.\s*(`?)([\w$]+)\3(?=\s*\()/g;
      while ((mq = reQ2.exec(h2))) {
        if (low(mq[2]) !== low(dbAct.nom) || !troba(dbAct, mq[4], 'FUNCTION') || /[\w$.`]$/.test(h2.slice(0, mq.index))) continue;
        ed.push({ a: mq.index, b: mq.index + mq[0].length, t: s2.slice(mq.index + mq[0].length - mq[4].length - (mq[3] ? 2 : 0), mq.index + mq[0].length) });
        // si la crida és tot un element del SELECT, la columna conserva el nom original (db.f(…))
        const ob = h2.indexOf('(', mq.index + mq[0].length); let d = 0, fi = -1;
        for (let j = ob; j < h2.length; j++) { if (h2[j] === '(') d++; else if (h2[j] === ')') { d--; if (!d) { fi = j; break; } } }
        if (fi > 0 && /^\s*SELECT\b/i.test(h2) && /^\s*(,|FROM\b|$)/i.test(h2.slice(fi + 1)) && /(SELECT|,)\s*$/i.test(h2.slice(0, mq.index))) { NOMS_COL.push(s2.slice(mq.index, fi + 1)); ed.push({ a: fi + 1, b: fi + 1, t: ' AS `__col' + (NOMS_COL.length - 1) + '`' }); }
      }
      ed.sort((x, y) => y.a - x.a).forEach(x => { s2 = s2.slice(0, x.a) + x.t + s2.slice(x.b); });
    }
    r = PREV.sentencia(st, s2, ctx, base);
    // divisió per un zero literal en un SELECT sense FROM (com els que fa l'intèrpret amb els valors de les variables): Warning 1365
    if (!r.err && r.rows && r.rows.length === 1 && r.rows[0].some(x => x === null) && /^\s*SELECT\b/i.test(h) && !/\bFROM\b/i.test(h) && /(?:\/|\bDIV\b|%)\s*\(?\s*-?0+(?:\.0+)?\s*(?=[)\s,;]|$)|\bMOD\s*\([^()]*,\s*-?0+(?:\.0+)?\s*\)/i.test(amaga(s2))) {
      const a = ['Warning', 1365, 'Division by 0']; r.llistaAvisos = (r.llistaAvisos || []).concat([a]); r.avisos = r.llistaAvisos.length; ctx.avisos = (ctx.avisos || []).concat([a]);
    }
    if (avisVar && !r.err) { const a = ['Warning', 1287, '\'@@log_bin_trust_function_creators\' is deprecated and will be removed in a future release.']; r.llistaAvisos = (r.llistaAvisos || []).concat([a]); r.avisos = r.llistaAvisos.length; ctx.avisos = (ctx.avisos || []).concat([a]); }
    if (r.cols && NOMS_COL.length) r.cols = r.cols.map(c => { const mm = /^__col(\d+)$/.exec(c); return mm ? NOMS_COL[+mm[1]] : c; });
    NOMS_COL.length = nc0;
    if (!ctx.dinsTrigger) {
      ctx.rc = r.err ? -1 : r.afectades !== undefined ? r.afectades : r.rows ? -1 : 0;
      ctx.da = r.err ? [{ codi: r.err.codi, estat: r.err.estat, msg: r.err.msg, nivell: 'Error' }] : (r.llistaAvisos || []).map(a => ({ codi: a[1], estat: estatAvis(a[1]), msg: a[2], nivell: a[0] }));
    }
    return r;
  }

  S._ext = Object.assign({}, PREV, { sentencia });
  S._rutines = { cridaNode, troba, rutinesDe, textCreate, sincronitza, executaProc, tePriv, cridaFuncio, tipusDe };
})(typeof self !== 'undefined' ? self : this);
