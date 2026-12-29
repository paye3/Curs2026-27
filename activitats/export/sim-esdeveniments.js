/* Esdeveniments programats al laboratori (Tema 7 · 7.6): rellotge simulat del servidor, planificador d'esdeveniments,
 * CREATE/ALTER/DROP EVENT, SHOW EVENTS, SHOW CREATE EVENT, information_schema.EVENTS (LAST_EXECUTED), event_scheduler,
 * performance_schema.error_log (els errors dels esdeveniments), SLEEP() i mysqldump --events.
 * El temps del servidor no corre sol: avança amb SELECT SLEEP(n) i amb els botons del rellotge del laboratori
 * (S._esd.avanca), i en avançar s'executen, en ordre, els esdeveniments que toquen. NOW(), CURDATE()… i els
 * DEFAULT CURRENT_TIMESTAMP fan servir aquest rellotge. Missatges i errors contrastats amb MySQL 8.0 real.
 * Va després de sim.js, sim-import.js, sim-vistes.js, sim-triggers.js i sim-rutines.js. */
(function (root) {
  'use strict';
  const S = root.ExportSim, _ = S && S._;
  if (!S || !_ || !S._ext || !S._prog || !S._rutines) throw new Error('sim-esdeveniments.js necessita sim.js, sim-import.js, sim-triggers.js i sim-rutines.js');
  const PREV = S._ext, P = S._prog, E = P.E, ErrMy = P.ErrMy, R = S._rutines;
  const amaga = _.amagaLiterals;
  const low = x => String(x).toLowerCase();
  const qn = P.qn, unq = P.unq, RE_ID = P.RE_ID;
  const MAX_EXEC = 2000;   // execucions com a màxim en un sol avanç del rellotge

  /* ================= rellotge ================= */
  const INICI = Date.UTC(2026, 11, 2, 12, 0, 0);
  const dos = n => String(n).padStart(2, '0');
  const fmt = ms => { const d = new Date(ms); return d.getUTCFullYear() + '-' + dos(d.getUTCMonth() + 1) + '-' + dos(d.getUTCDate()) + ' ' + dos(d.getUTCHours()) + ':' + dos(d.getUTCMinutes()) + ':' + dos(d.getUTCSeconds()); };
  function llegeix(t) { // 'YYYY-MM-DD[ HH:MM[:SS[.ffffff]]]' → ms
    const m = String(t).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.\d+)?)?)?$/);
    if (!m) return null;
    const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    return isNaN(ms) || new Date(ms).getUTCDate() !== +m[3] ? null : ms;
  }
  const ara = st => (st.rellotge === undefined ? (st.rellotge = INICI) : st.rellotge);
  let stAct = null, sleepPendent = 0, profunditat = 0, executant = false;
  // funcions de data i hora de SQLite que miren el rellotge simulat
  function instalRellotge(db) {
    if (!db.sql || db.sql.__rellotge) return;
    db.sql.__rellotge = true;
    const reg = (nom, fn, n) => { Object.defineProperty(fn, 'length', { value: n }); db.sql.create_function(nom, fn); };
    const ms = () => stAct ? ara(stAct) : INICI;
    ['NOW', 'SYSDATE', 'LOCALTIME', 'LOCALTIMESTAMP', 'CURRENT_TIMESTAMP'].forEach(n => reg(n, function () { return fmt(ms()); }, 0));
    ['CURDATE', 'CURRENT_DATE', 'UTC_DATE'].forEach(n => reg(n, function () { return fmt(ms()).slice(0, 10); }, 0));
    ['CURTIME', 'CURRENT_TIME', 'UTC_TIME'].forEach(n => reg(n, function () { return fmt(ms()).slice(11); }, 0));
    reg('UTC_TIMESTAMP', function () { return fmt(ms()); }, 0);
    reg('UNIX_TIMESTAMP', function (x) { if (x === undefined) return Math.floor(ms() / 1000); const t = llegeix(x); return t === null ? null : Math.floor(t / 1000); }, -1);
    reg('SLEEP', function (n) { const v = +n; if (!isNaN(v) && v > 0) sleepPendent += v; return 0; }, 1);
  }
  const kfAnt = _.kindFn;   // SLEEP i UNIX_TIMESTAMP són enters (s'alineen a la dreta)
  _.kindFn = (f, db) => f === 'SLEEP' || f === 'UNIX_TIMESTAMP' ? { k: 'int' } : kfAnt ? kfAnt(f, db) : null;
  S.araServidor = () => fmt(stAct ? ara(stAct) : INICI);   // per als DEFAULT CURRENT_TIMESTAMP (sim-import.js)

  /* ================= registre d'errors (performance_schema.error_log) ================= */
  function logErr(st, prio, codi, data) {
    const L = st.errorLog || (st.errorLog = inicialLog(st));
    st.fil = (st.fil || 40) + 1;
    L.push({ t: ara(st), us: L.length, fil: st.fil, prio, codi, data });
    if (L.length > 500) L.splice(2, L.length - 500);
  }
  function inicialLog(st) {
    const t = ara(st) - 3 * 3600000;
    return [{ t, us: 1, fil: 0, prio: 'System', codi: 'MY-010116', data: '/usr/sbin/mysqld (mysqld ' + S.VER + ') starting as process 1' },
      { t: t + 2000, us: 2, fil: 0, prio: 'System', codi: 'MY-010931', data: '/usr/sbin/mysqld: ready for connections. Version: \'' + S.VER + '\'  socket: \'/var/run/mysqld/mysqld.sock\'  port: 3306  MySQL Community Server - GPL.' }];
  }

  /* ================= emmagatzematge ================= */
  const evDe = db => db.esdeveniments || (db.esdeveniments = []);
  const troba = (db, nom) => evDe(db).find(e => low(e.nom) === low(nom));
  const UNITATS = { SECOND: 1000, MINUTE: 60000, HOUR: 3600000, DAY: 86400000, WEEK: 604800000 };
  const MESOS = { MONTH: 1, QUARTER: 3, YEAR: 12 };
  function afegeix(ms, n, unitat) {
    if (UNITATS[unitat]) return ms + n * UNITATS[unitat];
    const d = new Date(ms); let y = d.getUTCFullYear(), m = d.getUTCMonth() + n * MESOS[unitat];
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    const ult = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return Date.UTC(y, m, Math.min(d.getUTCDate(), ult), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
  }
  // primera execució a partir de desDe (inclosa si inclou), o null si l'horari ja s'ha acabat
  function proper(ev, desDe, inclou) {
    if (ev.tipus === 'ONE TIME') { if (ev.fet) return null; return (inclou ? ev.at >= desDe : ev.at > desDe) ? ev.at : null; }
    const n = ev.every.n, u = ev.every.unitat; let t;
    if (UNITATS[u]) {
      const pas = n * UNITATS[u];
      let k = desDe <= ev.starts ? 0 : Math.ceil((desDe - ev.starts) / pas);
      t = ev.starts + k * pas;
      if (!inclou && t <= desDe) t += pas;
    } else {
      let k = Math.max(0, Math.floor(((new Date(desDe).getUTCFullYear() - new Date(ev.starts).getUTCFullYear()) * 12 + new Date(desDe).getUTCMonth() - new Date(ev.starts).getUTCMonth()) / (n * MESOS[u])) - 1);
      for (let g = 0; g < 100000; g++, k++) { t = afegeix(ev.starts, k * n, u); if (inclou ? t >= desDe : t > desDe) break; }
    }
    return ev.ends !== null && t > ev.ends ? null : t;
  }
  const textHorari = ev => ev.tipus === 'ONE TIME' ? 'AT \'' + fmt(ev.at) + '\'' : 'EVERY ' + ev.every.n + ' ' + ev.every.unitat + ' STARTS \'' + fmt(ev.starts) + '\'' + (ev.ends !== null ? ' ENDS \'' + fmt(ev.ends) + '\'' : '');
  const estatText = ev => ev.status === 'SLAVESIDE_DISABLED' ? 'DISABLE ON SLAVE' : ev.status === 'ENABLED' ? 'ENABLE' : 'DISABLE';
  function textCreate(ev) {
    return 'CREATE DEFINER=' + qn(ev.definer.u) + '@' + qn(ev.definer.h) + ' EVENT ' + qn(ev.nom) + ' ON SCHEDULE ' + textHorari(ev) + ' ON COMPLETION ' + (ev.preserve ? '' : 'NOT ') + 'PRESERVE ' + estatText(ev) + (ev.comment ? ' COMMENT ' + P.escLit(ev.comment) : '') + ' DO ' + ev.cos;
  }
  const SETS = ['@saved_cs_client      = @@character_set_client', '@saved_cs_results     = @@character_set_results', '@saved_col_connection = @@collation_connection', 'character_set_client  = utf8mb4', 'character_set_results = utf8mb4', 'collation_connection  = utf8mb4_0900_ai_ci', '@saved_sql_mode       = @@sql_mode'];
  function sincronitza(db) { // text de mysqldump --events
    const L = evDe(db).slice().sort((a, b) => low(a.nom) < low(b.nom) ? -1 : 1);
    if (!L.length) { db.events = ''; return; }
    db.events = '/*!50106 SET @save_time_zone= @@TIME_ZONE */ ;\n' + L.map((ev, k) => '/*!50106 DROP EVENT IF EXISTS ' + qn(ev.nom) + ' */;' + (k ? ';' : '') + '\nDELIMITER ;;\n' +
      SETS.map(x => '/*!50003 SET ' + x + ' */ ;;\n').join('') + '/*!50003 SET sql_mode              = \'' + ev.sqlMode + '\' */ ;;\n/*!50003 SET @saved_time_zone      = @@time_zone */ ;;\n/*!50003 SET time_zone             = \'SYSTEM\' */ ;;\n' +
      '/*!50106 CREATE*/ /*!50117 DEFINER=' + qn(ev.definer.u) + '@' + qn(ev.definer.h) + '*/ /*!50106 EVENT ' + qn(ev.nom) + ' ON SCHEDULE ' + textHorari(ev) + ' ON COMPLETION ' + (ev.preserve ? '' : 'NOT ') + 'PRESERVE ' + estatText(ev) + (ev.comment ? ' COMMENT ' + P.escLit(ev.comment) : '') + ' DO ' + ev.cos + ' */ ;;\n' +
      '/*!50003 SET time_zone             = @saved_time_zone */ ;;\n/*!50003 SET sql_mode              = @saved_sql_mode */ ;;\n/*!50003 SET character_set_client  = @saved_cs_client */ ;;\n/*!50003 SET character_set_results = @saved_cs_results */ ;;\n/*!50003 SET collation_connection  = @saved_col_connection */ ;;').join('\n') +
      '\nDELIMITER ;\n/*!50106 SET TIME_ZONE= @save_time_zone */ ;';
  }

  /* ================= anàlisi de CREATE / ALTER EVENT ================= */
  const liniaDe = (s, pos) => (s.slice(0, pos).match(/\n/g) || []).length + 1;
  const sintaxiA = (s, pos) => P.sintaxi(s.slice(pos).trim(), liniaDe(s, pos));
  // posició (al nivell 0 de parèntesis) de la primera paraula clau de la llista a partir de k
  function cerca(h, k, paraules) {
    const re = new RegExp('\\b(' + paraules.join('|') + ')\\b', 'gi'); re.lastIndex = k; let m;
    while ((m = re.exec(h))) { let d = 0; for (let j = k; j < m.index; j++) { if (h[j] === '(') d++; else if (h[j] === ')') d--; } if (!d) return { i: m.index, w: m[1].toUpperCase().replace(/\s+/g, ' ') }; }
    return null;
  }
  function moment(st, ctx, txt, quin) { // avalua l'expressió d'un moment (AT, STARTS, ENDS) amb el rellotge simulat
    const r = S.sentencia(st, 'SELECT ' + txt, Object.assign({}, ctx, { avisos: [] }));
    if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg);
    const v = r.rows && r.rows[0] ? r.rows[0][0] : null;
    const t = v === null ? null : llegeix(v);
    if (t === null) throw E(quin === 'AT' ? 1525 : 1525, 'HY000', 'Incorrect ' + quin + ' value: \'' + (v === null ? 'NULL' : v) + '\'');
    return t;
  }
  const FINS_HORARI = ['ON\\s+COMPLETION', 'ENABLE', 'DISABLE', 'COMMENT', 'RENAME', 'DO'];
  function horari(st, ctx, s, h, a, b) { // ON SCHEDULE … entre a i b
    const t = s.slice(a, b), ht = h.slice(a, b);
    let m;
    if ((m = ht.match(/^\s*AT\b/i))) return { tipus: 'ONE TIME', at: moment(st, ctx, t.slice(m[0].length).trim(), 'AT') };
    if (!(m = ht.match(/^\s*EVERY\b/i))) throw sintaxiA(s, a + (ht.length - ht.trimStart().length));
    const ini = m[0].length;
    const mu = ht.slice(ini).match(/^([\s\S]+?)\s+(SECOND|MINUTE|HOUR|DAY|WEEK|MONTH|QUARTER|YEAR|MINUTE_SECOND|HOUR_MINUTE|HOUR_SECOND|DAY_HOUR|DAY_MINUTE|DAY_SECOND|YEAR_MONTH)\b/i);
    if (!mu) { const w = ht.slice(ini).trim().split(/\s+/); throw sintaxiA(s, a + ht.indexOf(w[1] || w[0] || '', ini)); }
    const unitat = mu[2].toUpperCase();
    if (/_/.test(unitat)) throw E(1235, '42000', 'This version of MySQL doesn\'t yet support \'EVERY … ' + unitat + '\' (laboratori: fes servir una unitat simple: SECOND, MINUTE, HOUR, DAY, WEEK, MONTH, QUARTER o YEAR)');
    const r = S.sentencia(st, 'SELECT ' + t.slice(ini, ini + mu[1].length), Object.assign({}, ctx, { avisos: [] }));
    if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg);
    const n = r.rows && r.rows[0] ? Number(r.rows[0][0]) : NaN;
    if (!(n > 0) || n !== Math.floor(n) || n > 1000000) throw E(1542, 'HY000', 'INTERVAL is either not positive or too big');
    const resta = ini + mu[0].length;
    const ps = cerca(ht, resta, ['STARTS']), pe = cerca(ht, resta, ['ENDS']);
    if (ht.slice(resta, ps ? ps.i : pe ? pe.i : ht.length).trim()) throw sintaxiA(s, a + resta + (ht.slice(resta).length - ht.slice(resta).trimStart().length));
    let starts = null, ends = null;
    if (ps) starts = moment(st, ctx, t.slice(ps.i + 6, pe && pe.i > ps.i ? pe.i : t.length).trim(), 'STARTS');
    if (pe) ends = moment(st, ctx, t.slice(pe.i + 4, ps && ps.i > pe.i ? ps.i : t.length).trim(), 'ENDS');
    return { tipus: 'RECURRING', every: { n, unitat }, starts, ends };
  }
  function opcions(s, h, k, fins, o, alter) { // ON COMPLETION, RENAME TO, ENABLE/DISABLE, COMMENT entre k i fins
    const REs = [
      [/\s*ON\s+COMPLETION\s+(NOT\s+)?PRESERVE\b/iy, m => { o.preserve = !m[1]; }],
      [/\s*RENAME\s+TO\s+(?:(`(?:[^`]|``)+`|[\w$]+)\s*\.\s*)?(`(?:[^`]|``)+`|[\w$]+)/iy, m => { if (!alter) return false; o.rename = unq(m[2]); }],
      [/\s*ENABLE\b/iy, () => { o.status = 'ENABLED'; }],
      [/\s*DISABLE\s+ON\s+SLAVE\b/iy, () => { o.status = 'SLAVESIDE_DISABLED'; }],
      [/\s*DISABLE\b/iy, () => { o.status = 'DISABLED'; }],
      [/\s*COMMENT\s+('(?:[^'\\]|\\.|'')*'|"(?:[^"\\]|\\.)*")/iy, m => { o.comment = _.llegeixLit(m[1], 0)[0]; }]
    ];
    for (;;) {
      if (!s.slice(k, fins).trim()) return;
      let fet = false;
      for (const [re, f] of REs) { re.lastIndex = k; const m = re.exec(s); if (m && m.index + m[0].length <= fins && f(m) !== false) { k = re.lastIndex; fet = true; break; } }
      if (!fet) throw sintaxiA(s, k + (s.slice(k).length - s.slice(k).trimStart().length));
    }
  }
  function cos(st, ctx, s, i) { // el cos després de DO
    const off = i + (s.slice(i).length - s.slice(i).trimStart().length);
    let text = s.slice(off).trim();
    if (!text) throw P.sintaxi('', liniaDe(s, s.length));
    let Pr = P.parser(text, { text: s, off, multi: ctx.on === 'mysql', rutina: true });
    if (Pr.resta !== undefined) { const resta = Pr.resta; text = text.slice(0, Pr.fi).trim(); Pr = P.parser(text, { text: s, off, rutina: true }); ctx.__resta = resta; }
    P.valida(Pr, { rutina: true, params: [] });
    return { cos: text, prog: Pr.prog, tk: Pr.tk };
  }
  function dbDe(st, ctx, q) { const d = S.resolDb(st, q || ctx.db); if (!d) { if (q) throw E(1049, '42000', 'Unknown database \'' + q + '\''); throw E(1046, '3D000', 'No database selected'); } return d; }
  const potEvent = (st, ctx, db) => R.tePriv(st, ctx.usuari, db.nom, null, 'EVENT');
  const denegat = (ctx, db) => E(1044, '42000', 'Access denied for user \'' + ctx.usuari + '\'@\'%\' to database \'' + db.nom + '\'');
  const RE_DEF = '(?:DEFINER\\s*=\\s*(CURRENT_USER(?:\\s*\\(\\s*\\))?|(?:\'[^\']*\'|' + RE_ID + ')(?:\\s*@\\s*(?:\'[^\']*\'|`[^`]*`|[\\w.%-]+))?)\\s+)?';
  function definerDe(s, h, txt, ctx) {
    let def = { u: ctx.usuariReal || ctx.usuari, h: '%' };
    if (txt && !/^CURRENT_USER/i.test(txt)) { const p = h.indexOf(txt); const dm = s.slice(p, p + txt.length).match(/^(?:'([^']*)'|`([^`]*)`|([\w$]+))(?:\s*@\s*(?:'([^']*)'|`([^`]*)`|([\w.%-]+)))?$/); if (dm) def = { u: dm[1] || dm[2] || dm[3], h: dm[4] || dm[5] || dm[6] || '%' }; }
    return def;
  }
  function createEvent(st, s, ctx, av) {
    const h = amaga(s);
    const m = h.match(new RegExp('^CREATE\\s+' + RE_DEF + 'EVENT\\s+(IF\\s+NOT\\s+EXISTS\\s+)?(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s+ON\\s+SCHEDULE\\s+', 'i'));
    if (!m) { const m2 = h.match(/^CREATE\s+(?:DEFINER\s*=\s*\S+\s+)?EVENT\s+(?:IF\s+NOT\s+EXISTS\s+)?/i); throw sintaxiA(s, m2 ? m2[0].length : 0); }
    const db = dbDe(st, ctx, m[3] ? unq(m[3]) : null), nom = unq(m[4]);
    const a = m[0].length;
    const fh = cerca(h, a, FINS_HORARI);
    if (!fh) throw P.sintaxi('', liniaDe(s, s.length));
    const pdo = fh.w === 'DO' ? fh : cerca(h, fh.i, ['DO']);
    if (!pdo) throw P.sintaxi('', liniaDe(s, s.length));
    if (!potEvent(st, ctx, db)) throw denegat(ctx, db);
    if (troba(db, nom)) { if (m[2]) { av.push(['Note', 1537, 'Event \'' + nom + '\' already exists']); return { afectades: 0 }; } throw E(1537, 'HY000', 'Event \'' + nom + '\' already exists'); }
    const hz = horari(st, ctx, s, h, a, fh.i);
    const o = { preserve: false, status: 'ENABLED', comment: '' };
    opcions(s, h, fh.i, pdo.i, o, false);
    const c = cos(st, ctx, s, pdo.i + 2);
    const ara0 = ara(st);
    const ev = Object.assign({ nom, definer: definerDe(s, h, m[1], ctx), at: null, every: null, starts: null, ends: null, sqlMode: P.SQL_MODE, creat: ara0, modif: ara0, darrera: null, seguent: null, fet: false }, hz, o, c);
    if (ev.tipus === 'RECURRING') {
      if (ev.starts === null) ev.starts = ara0;
      if (ev.ends !== null && (ev.ends < ev.starts || ev.ends < ara0)) throw E(1543, 'HY000', 'ENDS is either invalid or before STARTS');
    }
    if (ev.tipus === 'ONE TIME' && ev.at < ara0) {
      if (!ev.preserve) { av.push(['Note', 1588, 'Event execution time is in the past and ON COMPLETION NOT PRESERVE is set. The event was dropped immediately after creation.']); return { afectades: 0 }; }
      ev.status = 'DISABLED'; ev.fet = true; av.push(['Note', 1544, 'Event execution time is in the past. Event has been disabled']);
    }
    ev.seguent = proper(ev, ara0, true);
    evDe(db).push(ev); sincronitza(db);
    _.registra(st, { tipus: 'event', accio: 'create', db: db.nom, nom, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0, pendent: true };
  }
  function alterEvent(st, s, ctx, av) {
    const h = amaga(s);
    const m = h.match(new RegExp('^ALTER\\s+' + RE_DEF + 'EVENT\\s+(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')', 'i'));
    if (!m) throw sintaxiA(s, (h.match(/^ALTER\s+(?:DEFINER\s*=\s*\S+\s+)?EVENT\s*/i) || [''])[0].length);
    const db = dbDe(st, ctx, m[2] ? unq(m[2]) : null), nom = unq(m[3]);
    let k = m[0].length;
    if (!s.slice(k).trim()) throw P.sintaxi('', 1);
    let hz = null, c = null;
    const ps = h.slice(k).match(/^\s*ON\s+SCHEDULE\s+/i);
    const pdo = cerca(h, k, ['DO']);
    const fins = pdo ? pdo.i : s.length;
    if (ps) { const a = k + ps[0].length; const fh = cerca(h, a, FINS_HORARI); const b = fh ? fh.i : s.length; hz = { a, b }; k = b; }
    const o = {};
    opcions(s, h, k, fins, o, true);
    const ev = troba(db, nom);
    if (!ev) throw E(1539, 'HY000', 'Unknown event \'' + nom + '\'');
    if (!potEvent(st, ctx, db)) throw denegat(ctx, db);
    if (o.rename && low(o.rename) !== low(ev.nom) && troba(db, o.rename)) throw E(1537, 'HY000', 'Event \'' + o.rename + '\' already exists');
    if (hz) hz = horari(st, ctx, s, h, hz.a, hz.b);
    if (pdo) c = cos(st, ctx, s, pdo.i + 2);
    const ara0 = ara(st);
    if (hz) {
      Object.assign(ev, { at: null, every: null, starts: null, ends: null, fet: false }, hz);
      if (ev.tipus === 'RECURRING' && ev.starts === null) ev.starts = ara0;
      if (ev.tipus === 'RECURRING' && ev.ends !== null && (ev.ends < ev.starts || ev.ends < ara0)) throw E(1543, 'HY000', 'ENDS is either invalid or before STARTS');
    }
    if (o.preserve !== undefined) ev.preserve = o.preserve;
    if (o.status) ev.status = o.status;
    if (o.comment !== undefined) ev.comment = o.comment;
    if (c) Object.assign(ev, c);
    if (o.rename) ev.nom = o.rename;
    if (ev.tipus === 'ONE TIME' && hz && ev.at < ara0) {
      if (!ev.preserve) { evDe(db).splice(evDe(db).indexOf(ev), 1); sincronitza(db); av.push(['Note', 1588, 'Event execution time is in the past and ON COMPLETION NOT PRESERVE is set. The event was dropped immediately after creation.']); return { afectades: 0 }; }
      ev.status = 'DISABLED'; ev.fet = true; av.push(['Note', 1544, 'Event execution time is in the past. Event has been disabled']);
    }
    ev.modif = ara0;
    ev.seguent = proper(ev, ara0, true);
    sincronitza(db);
    _.registra(st, { tipus: 'event', accio: 'alter', db: db.nom, nom: ev.nom, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0, pendent: true };
  }
  function dropEvent(st, s, ctx, av) {
    const h = amaga(s);
    const m = h.match(new RegExp('^DROP\\s+EVENT\\s+(IF\\s+EXISTS\\s+)?(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s*$', 'i'));
    if (!m) throw sintaxiA(s, (h.match(/^DROP\s+EVENT\s+(IF\s+EXISTS\s+)?/i) || [''])[0].length);
    const db = dbDe(st, ctx, m[2] ? unq(m[2]) : null), nom = unq(m[3]);
    const ev = troba(db, nom);
    if (!ev) { if (m[1]) { av.push(['Note', 1305, 'Event ' + nom + ' does not exist']); return { afectades: 0 }; } throw E(1539, 'HY000', 'Unknown event \'' + nom + '\''); }
    if (!potEvent(st, ctx, db)) throw denegat(ctx, db);
    evDe(db).splice(evDe(db).indexOf(ev), 1); sincronitza(db);
    _.registra(st, { tipus: 'event', accio: 'drop', db: db.nom, nom: ev.nom, sql: s, usuari: ctx.usuari, on: ctx.on });
    return { afectades: 0 };
  }

  /* ================= consultes ================= */
  const COLS_SHOW = ['Db', 'Name', 'Definer', 'Time zone', 'Type', 'Execute at', 'Interval value', 'Interval field', 'Starts', 'Ends', 'Status', 'Originator', 'character_set_client', 'collation_connection', 'Database Collation'];
  const filaShow = (db, ev) => [db.nom, ev.nom, ev.definer.u + '@' + ev.definer.h, 'SYSTEM', ev.tipus, ev.tipus === 'ONE TIME' ? fmt(ev.at) : null, ev.every ? String(ev.every.n) : null, ev.every ? ev.every.unitat : null, ev.starts !== null && ev.tipus === 'RECURRING' ? fmt(ev.starts) : null, ev.ends !== null ? fmt(ev.ends) : null, ev.status, 1, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci'];
  function filtraTemp(st, ctx, cols, rows, where) {
    const db = Object.values(st.dbs).find(d => d.sql); const nom = '__ev_tmp';
    db.sql.run('DROP TABLE IF EXISTS "' + nom + '"');
    db.sql.run('CREATE TEMP TABLE "' + nom + '" (' + cols.map(c => '"' + c + '" TEXT COLLATE NOCASE').join(', ') + ')');
    rows.forEach(r => db.sql.run('INSERT INTO "' + nom + '" VALUES (' + r.map(() => '?').join(',') + ')', r));
    try {
      const r = S.sentencia(st, 'SELECT * FROM ' + nom + ' WHERE ' + where, Object.assign({}, ctx, { db: db.nom, usuari: 'root', avisos: [] }));
      if (r.err) throw E(r.err.codi, r.err.estat, r.err.msg.replace(/__ev_tmp/g, 'EVENTS'));
      return r.rows;
    } finally { try { db.sql.run('DROP TABLE IF EXISTS "' + nom + '"'); } catch (e) { /* res */ } }
  }
  function showEvents(st, s, ctx) {
    const m = s.match(new RegExp('^SHOW\\s+EVENTS(?:\\s+(?:FROM|IN)\\s+(' + RE_ID + '))?(?:\\s+(?:LIKE\\s+(\'(?:[^\'\\\\]|\\\\.|\'\')*\')|WHERE\\s+([\\s\\S]+)))?$', 'i'));
    if (!m) throw P.sintaxi(s.replace(/^SHOW\s+EVENTS\s*/i, ''));
    const db = dbDe(st, ctx, m[1] ? unq(m[1]) : null);
    if (!potEvent(st, ctx, db)) throw denegat(ctx, db);
    let rows = evDe(db).slice().sort((a, b) => low(a.nom) < low(b.nom) ? -1 : 1).map(ev => filaShow(db, ev));
    if (m[2]) { const pat = _.llegeixLit(m[2], 0)[0]; const re = new RegExp('^' + pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'is'); rows = rows.filter(r => re.test(r[1])); }
    if (m[3] && rows.length) rows = filtraTemp(st, ctx, COLS_SHOW, rows, m[3]);
    return _.taulaSimple(COLS_SHOW, rows);
  }
  function showCreate(st, s, ctx) {
    const m = s.match(new RegExp('^SHOW\\s+CREATE\\s+EVENT\\s+(?:(' + RE_ID + ')\\s*\\.\\s*)?(' + RE_ID + ')\\s*$', 'i'));
    if (!m) throw P.sintaxi(s.replace(/^SHOW\s+CREATE\s+EVENT\s*/i, ''));
    const db = dbDe(st, ctx, m[1] ? unq(m[1]) : null), ev = troba(db, unq(m[2]));
    if (!ev) throw E(1539, 'HY000', 'Unknown event \'' + unq(m[2]) + '\'');
    if (!potEvent(st, ctx, db)) throw denegat(ctx, db);
    return _.taulaSimple(['Event', 'sql_mode', 'time_zone', 'Create Event', 'character_set_client', 'collation_connection', 'Database Collation'], [[ev.nom, ev.sqlMode, 'SYSTEM', textCreate(ev), 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci']]);
  }
  if (S.vistes && S.vistes.IS && S.vistes.IS_EXTRA) {
    S.vistes.IS.events = ['EVENT_CATALOG', 'EVENT_SCHEMA', 'EVENT_NAME', 'DEFINER', 'TIME_ZONE', 'EVENT_BODY', 'EVENT_DEFINITION', 'EVENT_TYPE', 'EXECUTE_AT', 'INTERVAL_VALUE', 'INTERVAL_FIELD', 'SQL_MODE', 'STARTS', 'ENDS', 'STATUS', 'ON_COMPLETION', 'CREATED', 'LAST_ALTERED', 'LAST_EXECUTED', 'EVENT_COMMENT', 'ORIGINATOR', 'CHARACTER_SET_CLIENT', 'COLLATION_CONNECTION', 'DATABASE_COLLATION'];
    S.vistes.IS_EXTRA.events = (st, ctx) => Object.values(st.dbs).sort((a, b) => a.nom < b.nom ? -1 : 1).filter(db => potEvent(st, ctx, db)).flatMap(db => evDe(db).map(ev => ['def', db.nom, ev.nom, ev.definer.u + '@' + ev.definer.h, 'SYSTEM', 'SQL', ev.cos, ev.tipus, ev.tipus === 'ONE TIME' ? fmt(ev.at) : null, ev.every ? String(ev.every.n) : null, ev.every ? ev.every.unitat : null, ev.sqlMode, ev.tipus === 'RECURRING' ? fmt(ev.starts) : null, ev.ends !== null ? fmt(ev.ends) : null, ev.status, ev.preserve ? 'PRESERVE' : 'NOT PRESERVE', fmt(ev.creat), fmt(ev.modif), ev.darrera !== null ? fmt(ev.darrera) : null, ev.comment, 1, 'utf8mb4', 'utf8mb4_0900_ai_ci', 'utf8mb4_0900_ai_ci']));
  }

  /* ================= planificador ================= */
  const actiu = st => st.eventScheduler !== false;
  function executa(st, db, ev) {
    const c2 = { usuari: ev.definer.u, usuariReal: ev.definer.u, hostReal: ev.definer.h, db: db.nom, on: 'event', vars: {}, sqlMode: ev.sqlMode, esdeveniment: ev.nom };
    const out = { resultats: [], pila: [], rc: -1, dinsTrigger: false };
    const env = { st, db, tk: ev.tk, src: ev.cos, scopes: [new Map()], passos: 0, frames: [], hstack: [], da: [], rc: -1, resultats: out.resultats, invocador: ev.definer.u + '@' + ev.definer.h, definer: ev.definer.u + '@' + ev.definer.h, c2, out, dinsTrigger: false };
    ev.darrera = ara(st);
    let err = null;
    try { P.run(env, ev.prog); }
    catch (e) { if (e instanceof ErrMy) err = e.my; else if (e instanceof P.Salt) err = { codi: 1308, estat: '42000', msg: 'LEAVE with no matching label: ' + e.label }; else throw e; }
    if (c2.tx) { try { S.sentencia(st, 'ROLLBACK', c2); } catch (e) { /* res */ } }
    if (err) logErr(st, 'Error', 'MY-010045', 'Event Scheduler: [' + ev.definer.u + '@' + ev.definer.h + '][' + db.nom + '.' + ev.nom + '] ' + err.msg);
    (st.execucions || (st.execucions = [])).push({ db: db.nom, nom: ev.nom, t: ev.darrera, err });
    if (st.execucions.length > 1000) st.execucions.splice(0, st.execucions.length - 1000);
  }
  // fa córrer el rellotge fins a fins i executa, en ordre, els esdeveniments que toquen; retorna quants s'han executat
  function avanca(st, fins) {
    const ini = ara(st); if (fins < ini) fins = ini;
    let n = 0;
    executant = true;
    const ant = stAct; stAct = st;
    try {
      for (;;) {
        let millor = null;
        Object.values(st.dbs).forEach(db => evDe(db).forEach(ev => { if (ev.status === 'ENABLED' && ev.seguent !== null && ev.seguent <= fins && (!millor || ev.seguent < millor.ev.seguent)) millor = { db, ev }; }));
        if (!millor || !actiu(st)) break;
        const { db, ev } = millor;
        if (n >= MAX_EXEC) { // massa execucions: les que falten es salten
          Object.values(st.dbs).forEach(d => evDe(d).forEach(e => { if (e.status === 'ENABLED' && e.seguent !== null && e.seguent <= fins) { e.seguent = proper(e, fins, false); if (e.seguent === null) completa(d, e); } }));
          logErr(st, 'Warning', 'MY-000000', 'Event Scheduler: (laboratori) s\'han omès execucions per no fer-ne més de ' + MAX_EXEC + ' de cop');
          break;
        }
        st.rellotge = ev.seguent;
        if (ev.tipus === 'ONE TIME') ev.fet = true;
        executa(st, db, ev); n++;
        if (troba(db, ev.nom) !== ev) continue;   // el cos l'ha esborrat
        ev.seguent = proper(ev, st.rellotge, false);
        if (ev.seguent === null) completa(db, ev);
      }
      st.rellotge = Math.max(ara(st), fins);
    } finally { executant = false; stAct = ant; }
    return n;
  }
  function completa(db, ev) { // s'ha acabat l'horari: NOT PRESERVE l'esborra; PRESERVE el desactiva
    if (ev.preserve) { ev.status = 'DISABLED'; ev.seguent = null; }
    else { const L = evDe(db); const k = L.indexOf(ev); if (k >= 0) L.splice(k, 1); }
    sincronitza(db);
  }
  const properEsdeveniment = st => { let t = null; if (!actiu(st)) return null; Object.values(st.dbs).forEach(db => evDe(db).forEach(ev => { if (ev.status === 'ENABLED' && ev.seguent !== null && (t === null || ev.seguent < t)) t = ev.seguent; })); return t; };
  function schedulerOn(st, on) {
    const era = actiu(st); st.eventScheduler = on;
    if (on && !era) { // en engegar-lo, el que s'havia d'haver executat s'executa una vegada ara mateix
      const t = ara(st);
      Object.values(st.dbs).forEach(db => evDe(db).forEach(ev => { if (ev.status === 'ENABLED' && ev.seguent !== null && ev.seguent < t) ev.seguent = t; }));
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
  const NOMS_COL = [];
  function substitueix(s, re, valor) {
    const h = amaga(s); let out = '', cur = 0, m; re.lastIndex = 0;
    while ((m = re.exec(h))) {
      let al = '';
      if (/^\s*SELECT\b/i.test(h) && /^\s*(,|FROM\b|$)/i.test(h.slice(m.index + m[0].length)) && /(SELECT|,)\s*$/i.test(h.slice(0, m.index))) { NOMS_COL.push(s.slice(m.index, m.index + m[0].length)); al = ' AS `__ev' + (NOMS_COL.length - 1) + '`'; }
      out += s.slice(cur, m.index) + valor + al; cur = m.index + m[0].length;
    }
    return out + s.slice(cur);
  }
  function errorLogTemp(st, ctx) { // performance_schema.error_log com a taula temporal
    const db = S.resolDb(st, ctx.db) || Object.values(st.dbs).find(d => d.sql);
    const L = st.errorLog || (st.errorLog = inicialLog(st));
    db.sql.run('DROP TABLE IF EXISTS "__error_log"');
    db.sql.run('CREATE TEMP TABLE "__error_log" ("LOGGED" TEXT, "THREAD_ID" INTEGER, "PRIO" TEXT COLLATE NOCASE, "ERROR_CODE" TEXT COLLATE NOCASE, "SUBSYSTEM" TEXT COLLATE NOCASE, "DATA" TEXT COLLATE NOCASE)');
    L.forEach((x, k) => db.sql.run('INSERT INTO "__error_log" VALUES (?,?,?,?,?,?)', [fmt(x.t) + '.' + String(100000 + (x.us * 7919 + k * 104729) % 900000).padStart(6, '0'), x.fil, x.prio, x.codi, 'Server', x.data]));
    return db;
  }
  function sentencia0(st, sql, ctx, base) {
    const s = String(sql).trim().replace(/;\s*$/, '').trim();
    if (!s) return PREV.sentencia(st, sql, ctx, base);
    if (/^SHOW\s+(COUNT\s*\(\s*\*\s*\)\s+)?(WARNINGS|ERRORS)\b/i.test(s)) return PREV.sentencia(st, sql, ctx, base);
    const h = amaga(s), av = [];
    let r = null, m;
    try {
      if (/^CREATE\s+(DEFINER\s*=\s*(?:'[^']*'|`[^`]*`|[^\s@]+)(?:\s*@\s*(?:'[^']*'|`[^`]*`|\S+))?\s+)?EVENT\b/i.test(h)) {
        if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx);
        ctx.__resta = null;
        r = fet(ctx, createEvent(st, s, ctx, av), av);
        if (ctx.__resta) { const x = ctx.__resta; ctx.__resta = null; const r1 = r; const r2 = S.sentencia(st, x, ctx); return r2 || r1; }
      }
      else if (/^ALTER\s+(DEFINER\s*=\s*\S+\s+)?EVENT\b/i.test(h)) { if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx); ctx.__resta = null; r = fet(ctx, alterEvent(st, s, ctx, av), av); if (ctx.__resta) { const x = ctx.__resta; ctx.__resta = null; return S.sentencia(st, x, ctx); } }
      else if (/^DROP\s+EVENT\b/i.test(h)) { if (ctx.tx && PREV.tanca) PREV.tanca(st, ctx); r = fet(ctx, dropEvent(st, s, ctx, av), av); }
      else if (/^SHOW\s+EVENTS\b/i.test(h)) r = fet(ctx, showEvents(st, s, ctx), av);
      else if (/^SHOW\s+CREATE\s+EVENT\b/i.test(h)) r = fet(ctx, showCreate(st, s, ctx), av);
      else if ((m = s.match(/^SET\s+(?:(GLOBAL|PERSIST)\s+|SESSION\s+|LOCAL\s+|@@(?:(GLOBAL|PERSIST)\.|SESSION\.|LOCAL\.)?)?event_scheduler\s*(?::=|=)\s*(\S+)$/i))) {
        if (!m[1] && !m[2]) throw E(1229, 'HY000', 'Variable \'event_scheduler\' is a GLOBAL variable and should be set with SET GLOBAL');
        if (ctx.usuari !== 'root') throw E(1227, '42000', 'Access denied; you need (at least one of) the SUPER or SYSTEM_VARIABLES_ADMIN privilege(s) for this operation');
        const v = m[3].replace(/^'|'$/g, '').toUpperCase();
        if (!['ON', 'OFF', '1', '0', 'TRUE', 'FALSE'].includes(v)) throw E(1231, '42000', 'Variable \'event_scheduler\' can\'t be set to the value of \'' + m[3].replace(/^'|'$/g, '') + '\'');
        schedulerOn(st, ['ON', '1', 'TRUE'].includes(v));
        _.registra(st, { tipus: 'setglobal', nom: 'event_scheduler', valor: actiu(st), usuari: ctx.usuari, on: ctx.on });
        r = fet(ctx, { afectades: 0, pendent: true }, av);
      }
    } catch (e) {
      if (e instanceof ErrMy) { r = fet(ctx, { err: e.my }, av); ctx.rc = -1; ctx.da = [{ codi: e.my.codi, estat: e.my.estat, msg: e.my.msg, nivell: 'Error' }]; return r; }
      throw e;
    }
    if (r) { ctx.rc = r.err ? -1 : 0; ctx.da = r.err ? [{ codi: r.err.codi, estat: r.err.estat, msg: r.err.msg, nivell: 'Error' }] : (r.llistaAvisos || []).map(a => ({ codi: a[1], estat: P.estatAvis(a[1]), msg: a[2], nivell: a[0] })); return r; }
    // SHOW VARIABLES: hi afegeix event_scheduler
    if ((m = s.match(/^SHOW\s+(?:GLOBAL\s+|SESSION\s+)?VARIABLES(?:\s+LIKE\s+('(?:[^'\\]|\\.)*'|"[^"]*"))?\s*$/i))) {
      const r0 = PREV.sentencia(st, sql, ctx, base);
      const pat = m[1] ? _.llegeixLit(m[1], 0)[0] : '%';
      if (!r0.err && r0.rows && new RegExp('^' + pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i').test('event_scheduler')) { r0.rows.push(['event_scheduler', actiu(st) ? 'ON' : 'OFF']); r0.rows.sort((a, b) => a[0] < b[0] ? -1 : 1); }
      return r0;
    }
    let s2 = s;
    const nc0 = NOMS_COL.length;
    if (/@@(?:GLOBAL\.|SESSION\.|LOCAL\.)?event_scheduler\b/i.test(h)) s2 = substitueix(s2, /@@(?:GLOBAL\.|SESSION\.|LOCAL\.)?event_scheduler\b/gi, actiu(st) ? '\'ON\'' : '\'OFF\'');
    if (/\bperformance_schema\s*\.\s*error_log\b/i.test(h)) { errorLogTemp(st, ctx); s2 = s2.replace(/`?performance_schema`?\s*\.\s*`?error_log`?/gi, '__error_log'); }
    if (s2 === s) return PREV.sentencia(st, sql, ctx, base);
    try {
      r = PREV.sentencia(st, s2, ctx, base);
      if (r.err) r.err.msg = r.err.msg.replace(/__error_log/g, 'error_log');
      if (r.cols && NOMS_COL.length > nc0) r.cols = r.cols.map(c => { const mm = /^__ev(\d+)$/.exec(c); return mm ? NOMS_COL[+mm[1]] : c; });
    } finally { NOMS_COL.length = nc0; }
    return r;
  }
  function sentencia(st, sql, ctx, base) {
    ctx = ctx || {};
    Object.values(st.dbs).forEach(instalRellotge);
    if (!st.errorLog) st.errorLog = inicialLog(st);
    const ant = stAct; stAct = st;
    const nivell0 = profunditat === 0 && !executant;
    if (nivell0) sleepPendent = 0;
    profunditat++;
    let r;
    try { r = sentencia0(st, sql, ctx, base); }
    finally { profunditat--; stAct = ant; }
    // a la sentència de primer nivell: el temps de SLEEP passa i s'executen els esdeveniments que toquen
    if (nivell0) {
      const sl = sleepPendent; sleepPendent = 0;
      if ((r && r.pendent) || sl > 0) avanca(st, ara(st) + Math.round(sl * 1000));
      if (r) delete r.pendent;
    }
    return r;
  }
  // un bolcat amb esdeveniments: /*!50106 CREATE*/ /*!50117 DEFINER=…*/ /*!50106 EVENT … */
  function desBolcat(s) { return s.replace(/^\/\*!50106 CREATE\*\/\s*\/\*!50117 (DEFINER=\S+)\*\/\s*\/\*!50106 ([\s\S]*?)\s*\*\/$/, 'CREATE $1 $2'); }

  // còpia i recuperació de l'estat dels esdeveniments (per a les comprovacions de les activitats)
  function desa(st) {
    return { rellotge: ara(st), sch: st.eventScheduler, log: (st.errorLog || []).length, exe: (st.execucions || []).length, fil: st.fil,
      evs: Object.values(st.dbs).map(db => [db, evDe(db).map(ev => Object.assign({}, ev)), db.events]) };
  }
  function restaura(st, x) {
    st.rellotge = x.rellotge; st.eventScheduler = x.sch; st.fil = x.fil;
    if (st.errorLog) st.errorLog.length = Math.min(st.errorLog.length, x.log);
    if (st.execucions) st.execucions.length = Math.min(st.execucions.length, x.exe);
    x.evs.forEach(([db, L, txt]) => { const vells = evDe(db); vells.length = 0; L.forEach(ev => vells.push(ev)); db.events = txt; });
  }

  S._ext = Object.assign({}, PREV, { sentencia });
  S._esd = { avanca: (st, ms) => { const r = avanca(st, ara(st) + ms); return r; }, fins: (st, t) => avanca(st, t), ara: st => fmt(ara(st)), araMs: ara, properEsdeveniment, fmt, llegeix, troba, evDe, desa, restaura, actiu, desBolcat, textCreate, logErr };
})(typeof self !== 'undefined' ? self : this);
