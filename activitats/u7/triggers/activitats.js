/* Tema 7 · Activitats 2 · Triggers (apartat 7.3)
 * Cinquanta activitats de dificultat creixent, totes amb laboratori: un terminal (client mysql) i MySQL Workbench
 * connectats a un servidor MySQL simulat amb una mostra de la base de dades cadena (activitats/export/mostra-triggers.js).
 * La capa sim-triggers.js executa els triggers fila a fila, com MySQL 8.0 (BEFORE/AFTER, OLD/NEW, SIGNAL, DELIMITER…).
 * Passos 'lab': comprova(estat, ExportSim) mira els triggers creats i en prova el comportament amb sentències que
 * després es desfan (prova()); fes(lab, estat) aplica la solució i .pla la descriu per a les proves (test/act72_test.js).
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra, començant per 0). */
(function () {
  const X = () => self.ExportSim;
  const ko = msg => ({ ok: false, msg }), buit = msg => ({ buit: true, msg });
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const pre = s => '<pre>' + esc(s) + '</pre>';
  const low = x => String(x).toLowerCase();
  // sentència al servidor simulat com a root, sense deixar rastre al registre de l'alumne
  const ROOT = () => ({ usuari: 'root', db: 'cadena', on: 'prep', vars: {} });
  const q = (st, s, c) => X().sentencia(st, s, c || ROOT());
  function prep(st, clau, sents) { st.__prep = st.__prep || {}; if (st.__prep[clau]) return; st.__prep[clau] = true; const c = ROOT(); sents.forEach(s => { const r = q(st, s, c); if (r.err) console.warn('prep', clau, s.slice(0, 60), r.err); }); }
  const vs = x => x == null ? 'NULL' : x;   // valor per als missatges
  const val = (st, s) => { const r = q(st, s); return r.err || !r.rows || !r.rows.length ? undefined : r.rows[0][0]; };
  const db0 = st => st.dbs.cadena;
  // triggers de la base de dades cadena
  const trs = st => { const T = X()._trig; return T && db0(st) ? T.triggers(db0(st)) : []; };
  const trig = (st, nom) => trs(st).find(t => low(t.nom) === low(nom));
  const deTipus = (st, taula, moment, event) => trs(st).filter(t => low(t.taula) === low(taula) && t.moment === moment && t.event === event);
  // exigeix un trigger concret: retorna null si existeix i és del tipus correcte
  function exigeix(st, nom, taula, moment, event) {
    const t = trig(st, nom);
    if (!t) {
      const alt = deTipus(st, taula, moment, event);
      if (alt.length) return ko('Hi ha un trigger ' + moment + ' ' + event + ' a ' + taula + ' (' + alt.map(x => x.nom).join(', ') + '), però s\'ha de dir ' + nom + '.');
      return buit('Encara no existeix el trigger ' + nom + '.');
    }
    if (low(t.taula) !== low(taula) || t.moment !== moment || t.event !== event) return ko(nom + ' ha de ser ' + moment + ' ' + event + ' ON ' + taula + ', però és ' + t.moment + ' ' + t.event + ' ON ' + t.taula + '. Esborra\'l i torna\'l a crear.');
    return null;
  }
  // executa sentències de prova i les desfà totes (dades, comptadors AUTO_INCREMENT i registre)
  function prova(st, sents, fn) {
    const dbs = Object.values(st.dbs).filter(d => d.sql);
    const ai = dbs.map(d => Object.entries(d.taules).map(([k, T]) => [k, T.autoinc]));
    const nlog = st.log.length;
    dbs.forEach(d => d.sql.run('SAVEPOINT chk'));
    const c = ROOT();
    try { const res = sents.map(s => typeof s === 'function' ? s(c) : q(st, s, c)); return fn(res, c); }
    finally {
      dbs.forEach(d => { try { d.sql.run('ROLLBACK TO chk'); d.sql.run('RELEASE chk'); } catch (e) { /* res */ } });
      dbs.forEach((d, k) => ai[k].forEach(([t, a]) => { if (d.taules[t]) d.taules[t].autoinc = a; }));
      st.log.length = nlog; st.__pilaTrig = [];
    }
  }
  const fila = r => r && r.rows && r.rows[0] ? r.rows[0] : null;
  const errDe = r => r && r.err ? r.err : null;
  const fet = (st, f) => X().darrer(st, e => e.on !== 'prep' && f(e));
  const sqlFet = (st, re, f) => fet(st, e => e.tipus === 'sql' && re.test(e.sql) && (!f || f(e)));
  const msgErr = e => 'ERROR ' + e.codi + ' (' + e.estat + '): ' + e.msg;
  // solucions
  function F(...pla) {
    const f = (lab, st) => {
      pla.forEach(p => {
        if (p.term !== undefined) { if ((p.fora && st.mysql) || (p.dins && !st.mysql)) return; lab.mostra('terminal'); lab.term.executa(p.term, { password: p.pw || 'root' }); }
        else if (p.wb !== undefined) { lab.mostra('workbench'); lab.wb.executa(p.wb); }
        else if (p.fn) p.fn(st);
      });
    };
    f.pla = pla; return f;
  }
  const T = (l, pw) => ({ term: l, pw }), WB = s => ({ wb: s });
  const ROOTM = { term: 'mysql -u root -p cadena', fora: true }, SURT = { term: 'exit', dins: true };
  const TS = text => [ROOTM].concat(text.split('\n').map(l => T(l)));   // script línia a línia al client mysql
  const LAB = { eines: ['workbench', 'terminal'], inici: 'workbench', wb: ['sql'] };
  const LAB_T = { eines: ['terminal', 'workbench'], inici: 'terminal', wb: ['sql'] };
  const DL = cos => 'DELIMITER //\n' + cos + ' //\nDELIMITER ;';   // envolta un CREATE TRIGGER amb DELIMITER

  // objectes de partida reutilitzats
  const TRG_EMAIL = 'CREATE TRIGGER trg_clients_email BEFORE INSERT ON Clients FOR EACH ROW SET NEW.email = LOWER(TRIM(NEW.email))';
  const TRG_RES_BI = "CREATE TRIGGER trg_reserves_bi BEFORE INSERT ON Reserves FOR EACH ROW\nBEGIN\n  IF NEW.data_sortida <= NEW.data_entrada THEN\n    SIGNAL SQLSTATE '45000'\n      SET MESSAGE_TEXT = 'La data de sortida ha de ser posterior a la d''entrada';\n  END IF;\nEND";
  const RES_NOVA = (codi, extra) => "INSERT INTO Reserves (codi, codi_client, codi_hotel, data_entrada, data_sortida, nombre_adults, canal_reserva, import_habitacions" + (extra ? ', ' + extra[0] : '') + ") VALUES ('" + codi + "', 6, 2, '2027-07-10', '2027-07-12', 2, 'web', 300" + (extra ? ', ' + extra[1] : '') + ')';
  const NOU_CLIENT = (email, extra) => "INSERT INTO Clients (tipus, nom, cognoms, email" + (extra ? ', ' + extra[0] : '') + ") VALUES ('particular', 'Prova', 'Proves', '" + email + "'" + (extra ? ', ' + extra[1] : '') + ')';

  const A = [
    /* ===================== Bloc 1 · Concepte i primers triggers (3.1 i 3.2) ===================== */
    /* 1 */
    { id: 't1', titol: 'Codi que reacciona sol', icona: '⚡', xp: 25, resum: 'Entén què és un trigger i descobreix els que hi ha a la base de dades.',
      intro: 'Un company ha deixat preparats alguns triggers a la base de dades <code>cadena</code>. Abans de crear-ne cap, mira què són i quins n\'hi ha.',
      lab: LAB_T,
      passos: [
        { tipus: 'choice', pos: 1,
          enunciat: 'Què és un trigger?',
          ops: ['Codi lligat a una taula que s\'executa sol per a cada fila modificada', 'Un procediment que l\'aplicació ha de cridar amb CALL després de cada canvi', 'Una restricció CHECK que es pot escriure amb diverses instruccions', 'Una vista que es recalcula cada vegada que canvia la taula base'],
          pista: 'Ningú no el crida: el servidor l\'executa quan passa alguna cosa a la taula.',
          explica: 'Un trigger (disparador) és un objecte de la base de dades associat a una taula. S\'executa automàticament, abans o després de cada fila inserida, modificada o esborrada.' },
        { tipus: 'tria', opcions: ['INSERT', 'UPDATE', 'DELETE', 'Cap'],
          enunciat: 'Quins triggers activa cada sentència?',
          elements: ['INSERT INTO Clients … SELECT …', 'LOAD DATA INFILE … INTO TABLE Clients', 'UPDATE Reserves SET estat = …', 'DELETE FROM Ressenyes WHERE …', 'TRUNCATE TABLE Auditoria'],
          ok: [0, 0, 1, 2, 3],
          pista: 'L\'esdeveniment és el que li passa a cada fila, no la paraula de la sentència. TRUNCATE no esborra fila a fila.',
          explica: '<code>INSERT … SELECT</code> i <code>LOAD DATA</code> insereixen files: activen els triggers d\'INSERT. <code>TRUNCATE</code> buida la taula de cop i no n\'activa cap.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't1', [TRG_EMAIL, TRG_RES_BI, 'CREATE TRIGGER trg_reserves_ad AFTER DELETE ON Reserves FOR EACH ROW SET @esborrades = IFNULL(@esborrades, 0) + 1']); lab.refresca(); },
          enunciat: 'Entra al client (<code>mysql -u root -p cadena</code>, contrasenya <code>root</code>) i mostra <b>tots</b> els triggers de la base de dades.',
          comprova(st) {
            const e = sqlFet(st, /^\s*SHOW\s+TRIGGERS\b/i, x => !x.err);
            if (!e) return buit('Encara no has executat SHOW TRIGGERS.');
            if (/\bLIKE\b|\bWHERE\b/i.test(e.sql)) return ko('Has filtrat el resultat. Ara els volem veure tots: SHOW TRIGGERS sense LIKE.');
            return true;
          },
          pista: 'La sentència és <code>SHOW TRIGGERS;</code>. Si la sortida és massa ampla, acaba-la amb <code>\\G</code> en lloc de <code>;</code>.',
          solucio: pre('mysql -u root -p cadena\nSHOW TRIGGERS\\G'),
          fes: F(ROOTM, T('SHOW TRIGGERS\\G')),
          explica: 'Cada fila és un trigger: el nom, l\'esdeveniment (<code>Event</code>), la taula, el codi (<code>Statement</code>) i el moment (<code>Timing</code>).' },
        { tipus: 'number',
          enunciat: 'Quants triggers té la taula <code>Reserves</code>?',
          ok: 2, unitat: 'triggers',
          pista: 'Mira la columna Table del resultat.',
          explica: '<code>trg_reserves_bi</code> (BEFORE INSERT) i <code>trg_reserves_ad</code> (AFTER DELETE). Una taula pot tenir diversos triggers.' }
      ] },
    /* 2 */
    { id: 't2', titol: 'Per a cada fila', icona: '🔁', xp: 30, resum: 'Comprova que un trigger s\'executa una vegada per fila, no per sentència.',
      intro: 'A la base de dades hi ha la taula <code>Copia_Hotels</code>, buida, amb un trigger <code>trg_copia</code> AFTER INSERT que anota a <code>Log_Prova</code> el codi de cada hotel inserit.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 2,
          enunciat: 'Copies tots els hotels de Barcelona (n\'hi ha 6) amb un sol <code>INSERT INTO Copia_Hotels SELECT …</code>. Quantes vegades s\'executarà <code>trg_copia</code>?',
          ops: ['Sis vegades, una per fila inserida', 'Una sola vegada, perquè només hi ha un INSERT', 'Cap: els triggers no s\'activen amb INSERT … SELECT', 'Dues vegades: abans i després de la sentència'],
          pista: 'A MySQL tots els triggers són FOR EACH ROW.',
          explica: 'MySQL només té triggers de fila. Un <code>INSERT</code> que insereix sis files executa el trigger sis vegades, cada una amb el <code>NEW</code> de la seva fila.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't2', ['CREATE TABLE Log_Prova (n INT AUTO_INCREMENT PRIMARY KEY, codi INT)', 'CREATE TABLE Copia_Hotels (codi_hotel INT PRIMARY KEY, nom VARCHAR(100))', 'CREATE TRIGGER trg_copia AFTER INSERT ON Copia_Hotels FOR EACH ROW INSERT INTO Log_Prova (codi) VALUES (NEW.codi_hotel)']); lab.refresca(); },
          enunciat: 'Copia a <code>Copia_Hotels</code> el codi i el nom de tots els hotels de Barcelona amb <b>una sola sentència</b>. Després consulta <code>Log_Prova</code>.',
          comprova(st) {
            const n = +val(st, 'SELECT COUNT(*) FROM Copia_Hotels');
            if (!n) return buit('Copia_Hotels encara és buida.');
            const bcn = +val(st, "SELECT COUNT(*) FROM Hotels WHERE ciutat = 'Barcelona'");
            if (n !== bcn || +val(st, "SELECT COUNT(*) FROM Copia_Hotels c JOIN Hotels h ON h.codi_hotel = c.codi_hotel AND h.ciutat = 'Barcelona'") !== bcn) return ko('A Copia_Hotels hi ha d\'haver exactament els ' + bcn + ' hotels de Barcelona (ara n\'hi ha ' + n + '). Buida-la amb DELETE i torna-ho a provar.');
            const ins = st.log.filter(e => e.on !== 'prep' && e.tipus === 'insert' && low(e.taula) === 'copia_hotels' && !e.err);
            if (!ins.some(e => e.select)) return ko('Les has inserit, però no amb un INSERT … SELECT. Fes-ho amb una sola sentència.');
            if (!sqlFet(st, /\bLog_Prova\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err)) return buit('Ara consulta la taula Log_Prova.');
            return true;
          },
          pista: '<code>INSERT INTO Copia_Hotels SELECT codi_hotel, nom FROM Hotels WHERE ciutat = \'Barcelona\';</code>',
          solucio: pre("INSERT INTO Copia_Hotels\nSELECT codi_hotel, nom FROM Hotels WHERE ciutat = 'Barcelona';\n\nSELECT * FROM Log_Prova;"),
          fes: F(WB("INSERT INTO Copia_Hotels SELECT codi_hotel, nom FROM Hotels WHERE ciutat = 'Barcelona';\nSELECT * FROM Log_Prova;")),
          explica: 'Una sola sentència, sis files inserides i sis files a <code>Log_Prova</code>: el trigger s\'ha executat per a cada fila.' },
        { tipus: 'number',
          enunciat: 'Ara executes <code>UPDATE Copia_Hotels SET nom = UPPER(nom);</code>. Quantes files noves apareixen a <code>Log_Prova</code>?',
          ok: 0, unitat: 'files',
          pista: 'Quin esdeveniment activa trg_copia?',
          explica: 'Cap: <code>trg_copia</code> és <code>AFTER INSERT</code>, i un <code>UPDATE</code> només activa els triggers d\'UPDATE.' }
      ] },
    /* 3 */
    { id: 't3', titol: 'El primer trigger', icona: '✉', xp: 35, resum: 'Crea un trigger d\'una sola instrucció que normalitza els correus.',
      intro: 'Els correus no distingeixen majúscules i minúscules, però si es desen tal com arriben, <i>Aina.Riera@Exemple.CAT</i> i <i>aina.riera@exemple.cat</i> semblen dos clients diferents.',
      lab: LAB,
      passos: [
        { tipus: 'buits',
          enunciat: 'Completa el trigger que desa els correus en minúscules i sense espais als extrems.',
          plantilla: 'CREATE TRIGGER trg_clients_email\n  {0} INSERT ON Clients\n  FOR EACH {1}\n  SET {2}.email = LOWER(TRIM({3}.email));',
          opcions: [['BEFORE', 'AFTER', 'INSTEAD OF', 'ON'], ['ROW', 'STATEMENT', 'INSERT', 'TABLE'], ['NEW', 'OLD', 'Clients', 'ROW'], ['NEW', 'OLD', 'Clients', 'email']],
          ok: [0, 0, 0, 0],
          pista: 'Per canviar el valor que es desarà, cal fer-ho abans de desar-lo, i a la fila nova.',
          explica: '<code>BEFORE INSERT</code> s\'executa abans de desar cada fila. <code>NEW</code> és la fila que s\'està a punt d\'inserir i, com que encara no s\'ha desat, se\'n poden canviar els valors.' },
        { tipus: 'lab',
          enunciat: 'Crea el trigger <code>trg_clients_email</code> del pas anterior.',
          comprova(st) {
            const e = exigeix(st, 'trg_clients_email', 'Clients', 'BEFORE', 'INSERT'); if (e) return e;
            return prova(st, [NOU_CLIENT('  Aina.Riera@Exemple.CAT '), "SELECT email FROM Clients WHERE nom = 'Prova'"], r => {
              if (errDe(r[0])) return ko('En provar el trigger, l\'INSERT falla: ' + msgErr(r[0].err));
              const em = fila(r[1]) && fila(r[1])[0];
              if (em !== 'aina.riera@exemple.cat') return ko('Hem provat d\'inserir «  Aina.Riera@Exemple.CAT » i s\'ha desat «' + em + '». Ha de quedar «aina.riera@exemple.cat».');
              return true;
            });
          },
          pista: 'Com que és una sola instrucció, no cal <code>DELIMITER</code> ni <code>BEGIN … END</code>.',
          solucio: pre(TRG_EMAIL + ';'),
          fes: F(WB(TRG_EMAIL + ';')),
          explica: 'A partir d\'ara, qualsevol programa o persona que insereixi un client passa pel trigger: no es pot saltar.' },
        { tipus: 'lab',
          enunciat: 'Prova-ho: insereix el client particular <b>Aina Riera Vich</b> amb el correu <code>\'  Aina.Riera@Exemple.CAT \'</code> (amb els espais) i consulta com s\'ha desat.',
          comprova(st) {
            const em = val(st, "SELECT email FROM Clients WHERE nom = 'Aina' AND cognoms = 'Riera Vich'");
            if (em === undefined) return buit('Encara no hi ha la clienta Aina Riera Vich.');
            if (em !== 'aina.riera@exemple.cat') return ko('El correu s\'ha desat com «' + em + '». Revisa el trigger.');
            if (!sqlFet(st, /^\s*SELECT[\s\S]*\bClients\b/i, x => !x.err)) return buit('Consulta la taula Clients per veure com s\'ha desat.');
            return true;
          },
          pista: 'Les columnes obligatòries són <code>tipus</code>, <code>nom</code> i <code>email</code>.',
          solucio: pre("INSERT INTO Clients (tipus, nom, cognoms, email)\nVALUES ('particular', 'Aina', 'Riera Vich', '  Aina.Riera@Exemple.CAT ');\n\nSELECT codi_client, nom, email FROM Clients\nWHERE codi_client = LAST_INSERT_ID();"),
          fes: F(WB("INSERT INTO Clients (tipus, nom, cognoms, email) VALUES ('particular', 'Aina', 'Riera Vich', '  Aina.Riera@Exemple.CAT ');\nSELECT codi_client, nom, email FROM Clients WHERE nom = 'Aina' AND cognoms = 'Riera Vich';")),
          explica: 'L\'<code>INSERT</code> portava el correu amb majúscules i espais, i s\'ha desat net.' }
      ] },
    /* 4 */
    { id: 't4', titol: 'Consultar els triggers', icona: '🔎', xp: 35, resum: 'SHOW TRIGGERS amb LIKE, SHOW CREATE TRIGGER i information_schema.TRIGGERS.',
      intro: 'Quan una base de dades té molts triggers, cal saber trobar-los: per taula, per nom o per moment.',
      lab: LAB_T,
      passos: [
        { tipus: 'choice', pos: 3,
          enunciat: 'Què mostra <code>SHOW TRIGGERS LIKE \'Res%\';</code>?',
          ops: ['Els triggers de les taules que comencen per Res', 'Els triggers que tenen un nom que comença per Res', 'Els triggers que contenen Res dins del codi', 'Un error, perquè SHOW TRIGGERS no admet LIKE'],
          pista: 'És una de les confusions més habituals.',
          explica: 'El <code>LIKE</code> de <code>SHOW TRIGGERS</code> filtra pel nom de la <b>taula</b>, no pel del trigger. Per filtrar per altres criteris hi ha <code>WHERE</code> o <code>information_schema.TRIGGERS</code>.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't4', [TRG_EMAIL, TRG_RES_BI, 'CREATE TRIGGER trg_reserves_ad AFTER DELETE ON Reserves FOR EACH ROW SET @esborrades = IFNULL(@esborrades, 0) + 1', 'CREATE TRIGGER trg_ressenyes_ai AFTER INSERT ON Ressenyes FOR EACH ROW UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1 WHERE codi_hotel = NEW.codi_hotel']); lab.refresca(); },
          enunciat: 'Mostra només els triggers de les taules <code>Reserves</code> i <code>Ressenyes</code> amb <b>una sola</b> sentència <code>SHOW TRIGGERS</code>.',
          comprova(st) {
            const e = sqlFet(st, /^\s*SHOW\s+TRIGGERS\b[\s\S]*\bLIKE\b/i, x => !x.err);
            if (!e) return buit('Encara no has fet cap SHOW TRIGGERS LIKE.');
            const p = (e.sql.match(/LIKE\s+'([^']*)'/i) || [])[1] || '';
            if (!/^Res+%?$|^Res%$/i.test(p) || e.res && e.res.n !== 3) return ko('El patró «' + p + '» no retorna exactament els 3 triggers de Reserves i Ressenyes.');
            return true;
          },
          pista: 'Les dues taules comencen igual.',
          solucio: pre("mysql -u root -p cadena\nSHOW TRIGGERS LIKE 'Res%'\\G"),
          fes: F(ROOTM, T("SHOW TRIGGERS LIKE 'Res%'\\G")),
          explica: 'El patró <code>\'Res%\'</code> agafa <code>Reserves</code> i <code>Ressenyes</code>.' },
        { tipus: 'lab',
          enunciat: 'Mostra el codi complet amb què es va crear <code>trg_reserves_bi</code>.',
          comprova: st => sqlFet(st, /^\s*SHOW\s+CREATE\s+TRIGGER\s+`?trg_reserves_bi`?/i, x => !x.err) ? true : buit('Encara no has consultat la definició de trg_reserves_bi.'),
          pista: 'Com <code>SHOW CREATE TABLE</code> o <code>SHOW CREATE VIEW</code>.',
          solucio: pre('SHOW CREATE TRIGGER trg_reserves_bi\\G'),
          fes: F(ROOTM, T('SHOW CREATE TRIGGER trg_reserves_bi\\G')),
          explica: 'La columna <code>SQL Original Statement</code> conté el <code>CREATE TRIGGER</code> amb el <code>DEFINER</code>.' },
        { tipus: 'lab',
          enunciat: 'Amb <code>information_schema.TRIGGERS</code>, llista el nom, la taula, el moment i l\'esdeveniment dels triggers <b>AFTER</b> de la base de dades <code>cadena</code>.',
          comprova(st) {
            const e = sqlFet(st, /\binformation_schema\s*\.\s*triggers\b/i, x => !x.err && x.res);
            if (!e) return buit('Encara no has consultat information_schema.TRIGGERS.');
            if (!/ACTION_TIMING\s*=\s*'AFTER'/i.test(e.sql)) return ko('Falta filtrar els triggers AFTER (ACTION_TIMING = \'AFTER\').');
            if (e.res.n !== 2) return ko('La consulta hauria de retornar els 2 triggers AFTER, però en retorna ' + e.res.n + '.');
            const c = e.res.cols.map(x => x.toUpperCase());
            if (!['TRIGGER_NAME', 'EVENT_OBJECT_TABLE', 'ACTION_TIMING', 'EVENT_MANIPULATION'].every(x => c.includes(x))) return ko('Falten columnes: TRIGGER_NAME, EVENT_OBJECT_TABLE, ACTION_TIMING i EVENT_MANIPULATION.');
            return true;
          },
          pista: 'Les columnes es diuen <code>TRIGGER_NAME</code>, <code>EVENT_OBJECT_TABLE</code>, <code>ACTION_TIMING</code> i <code>EVENT_MANIPULATION</code>. La base de dades és a <code>TRIGGER_SCHEMA</code>.',
          solucio: pre("SELECT TRIGGER_NAME, EVENT_OBJECT_TABLE, ACTION_TIMING, EVENT_MANIPULATION\nFROM information_schema.TRIGGERS\nWHERE TRIGGER_SCHEMA = 'cadena' AND ACTION_TIMING = 'AFTER';"),
          fes: F(ROOTM, T("SELECT TRIGGER_NAME, EVENT_OBJECT_TABLE, ACTION_TIMING, EVENT_MANIPULATION FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = 'cadena' AND ACTION_TIMING = 'AFTER';")),
          explica: '<code>information_schema.TRIGGERS</code> és una taula: s\'hi pot filtrar, ordenar i combinar com en qualsevol consulta.' }
      ] },
    /* 5 */
    { id: 't5', titol: 'Errors en crear triggers', icona: '🚫', xp: 40, resum: 'Reconeix els errors de CREATE TRIGGER i fes servir IF NOT EXISTS.',
      intro: 'Crear un trigger pot fallar per motius molt diferents. Saber llegir el número d\'error estalvia molta estona.',
      lab: LAB,
      passos: [
        { tipus: 'match',
          enunciat: 'Relaciona cada missatge amb la causa.',
          elements: ['ERROR 1359: Trigger already exists', 'ERROR 1347: \'cadena.v_hotels\' is not BASE TABLE', 'ERROR 1146: Table \'cadena.Reserva\' doesn\'t exist', 'ERROR 1360: Trigger does not exist', 'Note 4099: Trigger \'trg_x\' already exists on the table …'],
          opcions: ['Ja hi ha un trigger amb aquest nom a la base de dades', 'S\'ha intentat crear un trigger sobre una vista', 'La taula del ON no existeix', 'DROP TRIGGER d\'un trigger que no existeix', 'CREATE TRIGGER IF NOT EXISTS d\'un trigger que ja hi és', 'El trigger té un error de sintaxi'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Les notes no són errors: la sentència no falla.',
          explica: 'Els noms dels triggers són únics a cada base de dades. Només es poden crear sobre taules permanents. <code>IF NOT EXISTS</code> converteix l\'error 1359 en la nota 4099, i <code>DROP TRIGGER IF EXISTS</code> converteix l\'1360 en una nota.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't5', ['CREATE VIEW v_hotels AS SELECT codi_hotel, nom, ciutat FROM Hotels', TRG_EMAIL]); lab.refresca(); },
          enunciat: 'Prova de crear sobre la vista <code>v_hotels</code> un trigger <code>trg_vista</code> BEFORE INSERT que posi el nom en majúscules. Ha de fallar: comprova quin error dona.',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && /^\s*CREATE\s+TRIGGER\s+`?trg_vista`?/i.test(x.sql));
            if (!e) return buit('Encara no has intentat crear trg_vista.');
            if (!e.err) return ko('S\'ha creat?! Revisa que el trigger sigui sobre la vista v_hotels.');
            if (e.err.codi !== 1347) return ko('Ha fallat amb ' + msgErr(e.err) + '. Revisa la sintaxi: ha de fallar perquè v_hotels és una vista.');
            return true;
          },
          pista: '<code>CREATE TRIGGER trg_vista BEFORE INSERT ON v_hotels FOR EACH ROW SET NEW.nom = UPPER(NEW.nom);</code>',
          solucio: pre("CREATE TRIGGER trg_vista BEFORE INSERT ON v_hotels\nFOR EACH ROW SET NEW.nom = UPPER(NEW.nom);\n-- ERROR 1347 (HY000): 'cadena.v_hotels' is not BASE TABLE"),
          fes: F(WB('CREATE TRIGGER trg_vista BEFORE INSERT ON v_hotels FOR EACH ROW SET NEW.nom = UPPER(NEW.nom);')),
          explica: 'Els triggers només es poden posar sobre taules permanents. Si cal reaccionar als canvis fets a través d\'una vista, el trigger va a la taula base.' },
        { tipus: 'lab',
          enunciat: 'Ja existeix <code>trg_clients_email</code>. Escriu un <code>CREATE TRIGGER</code> amb el mateix nom (el mateix cos que ja té) que <b>no doni error</b> encara que existeixi, i després mira l\'avís que deixa.',
          comprova(st) {
            const i = st.log.findIndex(x => x.on !== 'prep' && x.tipus === 'sql' && /^\s*CREATE\s+TRIGGER\s+IF\s+NOT\s+EXISTS\s+`?trg_clients_email`?/i.test(x.sql) && !x.err);
            if (i < 0) { if (fet(st, x => x.tipus === 'sql' && /^\s*CREATE\s+TRIGGER\s+`?trg_clients_email`?/i.test(x.sql) && x.err)) return ko('Ha donat l\'error 1359. Afegeix l\'opció que evita l\'error si el trigger ja existeix.'); return buit('Encara no has creat (de nou) trg_clients_email sense error.'); }
            if (!st.log.slice(i + 1).some(x => x.tipus === 'sql' && /^\s*SHOW\s+WARNINGS/i.test(x.sql))) return buit('Ara mira la nota amb SHOW WARNINGS.');
            return true;
          },
          pista: 'Entre <code>TRIGGER</code> i el nom hi va <code>IF NOT EXISTS</code>.',
          solucio: pre(TRG_EMAIL.replace('TRIGGER trg', 'TRIGGER IF NOT EXISTS trg') + ';\nSHOW WARNINGS;'),
          fes: F(WB(TRG_EMAIL.replace('TRIGGER trg', 'TRIGGER IF NOT EXISTS trg') + ';\nSHOW WARNINGS;')),
          explica: 'La nota 4099 avisa que el trigger ja existia. Compte: si el codi nou fos diferent, <b>no</b> s\'aplicaria. <code>IF NOT EXISTS</code> no actualitza.' }
      ] },
    /* 6 */
    { id: 't6', titol: 'Canviar un trigger', icona: '♻', xp: 40, resum: 'Modifica un trigger: no hi ha ALTER TRIGGER ni CREATE OR REPLACE.',
      intro: 'El trigger <code>trg_clients_email</code> que hi ha a la base de dades passa els correus a minúscules, però s\'ha oblidat de treure els espais.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 0,
          enunciat: 'Com es modifica el codi d\'un trigger a MySQL?',
          ops: ['DROP TRIGGER i tornar-lo a crear amb el codi nou', 'ALTER TRIGGER amb el nom i el cos nou del trigger', 'CREATE OR REPLACE TRIGGER amb el codi nou', 'CREATE TRIGGER IF NOT EXISTS amb el codi nou'],
          pista: 'Dues d\'aquestes sentències no existeixen a MySQL, i una no fa res si el trigger ja hi és.',
          explica: 'MySQL no té <code>ALTER TRIGGER</code> ni <code>CREATE OR REPLACE TRIGGER</code>. <code>IF NOT EXISTS</code> deixaria el trigger vell. Cal esborrar-lo i tornar-lo a crear.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't6', ['CREATE TRIGGER trg_clients_email BEFORE INSERT ON Clients FOR EACH ROW SET NEW.email = LOWER(NEW.email)']); lab.refresca(); },
          enunciat: 'Canvia <code>trg_clients_email</code> perquè, a més de passar el correu a minúscules, en tregui els espais dels extrems.',
          comprova(st) {
            const e = exigeix(st, 'trg_clients_email', 'Clients', 'BEFORE', 'INSERT'); if (e) return e;
            return prova(st, [NOU_CLIENT('  Pere.Mas@Exemple.CAT  '), "SELECT email FROM Clients WHERE nom = 'Prova'"], r => {
              if (errDe(r[0])) return ko('En provar el trigger, l\'INSERT falla: ' + msgErr(r[0].err));
              const em = fila(r[1])[0];
              return em === 'pere.mas@exemple.cat' ? true : (/^\s|\s$/.test(em) ? buit('El trigger encara no treu els espais (hem obtingut «' + em + '»).') : ko('Hem obtingut «' + em + '» i hauria de ser «pere.mas@exemple.cat».'));
            });
          },
          pista: 'Primer <code>DROP TRIGGER trg_clients_email;</code> i després el <code>CREATE TRIGGER</code> amb <code>LOWER(TRIM(NEW.email))</code>.',
          solucio: pre('DROP TRIGGER trg_clients_email;\n' + TRG_EMAIL + ';'),
          fes: F(WB('DROP TRIGGER trg_clients_email;\n' + TRG_EMAIL + ';')),
          explica: 'Entre el <code>DROP</code> i el <code>CREATE</code> hi ha un moment sense trigger. En un servidor amb usuaris treballant, es fa en un moment tranquil (o dins d\'un script que ho faci tot seguit).' },
        { tipus: 'lab',
          enunciat: 'Fes un script que es pugui executar <b>diverses vegades</b> sense errors: que esborri <code>trg_clients_email</code> només si existeix i el torni a crear. Executa\'l dues vegades.',
          comprova(st) {
            const ds = st.log.filter(x => x.on !== 'prep' && x.tipus === 'sql' && /^\s*DROP\s+TRIGGER\s+IF\s+EXISTS\s+`?trg_clients_email`?/i.test(x.sql) && !x.err);
            if (ds.length < 2) return buit(ds.length ? 'Ja l\'has executat una vegada. Torna-ho a fer.' : 'Encara no has fet DROP TRIGGER IF EXISTS trg_clients_email.');
            const e = exigeix(st, 'trg_clients_email', 'Clients', 'BEFORE', 'INSERT'); if (e) return e.ok === false ? e : buit('Després del DROP, torna a crear el trigger.');
            return true;
          },
          pista: '<code>DROP TRIGGER IF EXISTS …;</code> seguit del <code>CREATE TRIGGER …;</code>',
          solucio: pre('DROP TRIGGER IF EXISTS trg_clients_email;\n' + TRG_EMAIL + ';'),
          fes: F(WB('DROP TRIGGER IF EXISTS trg_clients_email;\n' + TRG_EMAIL + ';'), WB('DROP TRIGGER IF EXISTS trg_clients_email;\n' + TRG_EMAIL + ';')),
          explica: 'És el patró habitual dels fitxers <code>.sql</code> que creen triggers: es poden tornar a executar sempre que calgui.' }
      ] },
    /* 7 */
    { id: 't7', titol: 'Esborrar triggers', icona: '🗑', xp: 40, resum: 'DROP TRIGGER, IF EXISTS i què passa amb els triggers en esborrar la taula.',
      intro: 'A la base de dades hi ha triggers de proves que ja no calen, i una taula de proves amb el seu trigger.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't7', ['CREATE TRIGGER trg_prova1 BEFORE INSERT ON Serveis FOR EACH ROW SET NEW.nom = TRIM(NEW.nom)', 'CREATE TRIGGER trg_prova2 BEFORE UPDATE ON Serveis FOR EACH ROW SET NEW.nom = TRIM(NEW.nom)', TRG_EMAIL, 'CREATE TABLE Copia_Hotels (codi_hotel INT PRIMARY KEY, nom VARCHAR(100))', 'CREATE TRIGGER trg_copia BEFORE INSERT ON Copia_Hotels FOR EACH ROW SET NEW.nom = UPPER(NEW.nom)']); lab.refresca(); },
          enunciat: 'Esborra els triggers <code>trg_prova1</code> i <code>trg_prova2</code>. No toquis els altres.',
          comprova(st) {
            if (trig(st, 'trg_prova1') || trig(st, 'trg_prova2')) return buit('Encara hi ha ' + ['trg_prova1', 'trg_prova2'].filter(n => trig(st, n)).join(' i ') + '.');
            if (!trig(st, 'trg_clients_email') || !trig(st, 'trg_copia')) return ko('Has esborrat un trigger que no tocava. Torna\'l a crear.');
            return true;
          },
          pista: '<code>DROP TRIGGER</code> esborra un trigger cada vegada i no cal dir de quina taula és.',
          solucio: pre('DROP TRIGGER trg_prova1;\nDROP TRIGGER trg_prova2;'),
          fes: F(WB('DROP TRIGGER trg_prova1;\nDROP TRIGGER trg_prova2;')),
          explica: 'El nom d\'un trigger és únic dins de la base de dades, per això <code>DROP TRIGGER</code> no necessita el nom de la taula.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Què passa amb <code>trg_copia</code> si executes <code>DROP TABLE Copia_Hotels;</code>?',
          ops: ['S\'esborra amb la taula, sense cap avís', 'Continua existint, però queda sense taula', 'El DROP TABLE falla perquè la taula té triggers', 'Es mou a una taula de paperera de la base de dades'],
          pista: 'Els triggers pertanyen a la taula.',
          explica: 'En esborrar una taula s\'esborren els seus triggers. En canvi, <code>ALTER TABLE</code> no els toca: si esborres una columna que un trigger fa servir, el trigger fallarà la propera vegada que s\'executi.' },
        { tipus: 'lab',
          enunciat: 'Esborra la taula <code>Copia_Hotels</code> i comprova amb <code>information_schema.TRIGGERS</code> que el seu trigger també ha desaparegut.',
          comprova(st) {
            if (db0(st) && X()._.resolTaula(db0(st), 'Copia_Hotels')) return buit('La taula Copia_Hotels encara existeix.');
            if (!sqlFet(st, /\binformation_schema\s*\.\s*triggers\b/i, x => !x.err)) return buit('Ara consulta information_schema.TRIGGERS.');
            return true;
          },
          pista: '<code>SELECT TRIGGER_NAME, EVENT_OBJECT_TABLE FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = \'cadena\';</code>',
          solucio: pre("DROP TABLE Copia_Hotels;\nSELECT TRIGGER_NAME, EVENT_OBJECT_TABLE\nFROM information_schema.TRIGGERS\nWHERE TRIGGER_SCHEMA = 'cadena';"),
          fes: F(WB("DROP TABLE Copia_Hotels;\nSELECT TRIGGER_NAME, EVENT_OBJECT_TABLE FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = 'cadena';")),
          explica: 'Només queda <code>trg_clients_email</code>. Si tornes a crear la taula, el trigger no tornarà.' }
      ] },
    /* 8 */
    { id: 't8', titol: 'Noms que expliquen', icona: '🏷', xp: 35, resum: 'Fes servir la convenció trg_taula_moment i crea un trigger de BEFORE UPDATE.',
      intro: 'En aquest tema fem servir noms com <code>trg_reserves_bu</code>: la taula i el moment abreujat (bi, ai, bu, au, bd, ad).',
      lab: LAB,
      passos: [
        { tipus: 'match',
          enunciat: 'Què és cada trigger, segons el nom?',
          elements: ['trg_reserves_bu', 'trg_clients_ai', 'trg_ressenyes_bd', 'trg_serveis_au', 'trg_hotels_bi'],
          opcions: ['BEFORE UPDATE ON Reserves', 'AFTER INSERT ON Clients', 'BEFORE DELETE ON Ressenyes', 'AFTER UPDATE ON Serveis', 'BEFORE INSERT ON Hotels', 'AFTER DELETE ON Reserves'],
          ok: [0, 1, 2, 3, 4],
          pista: 'b = before, a = after; i = insert, u = update, d = delete.',
          explica: 'No és obligatori, però quan una taula té diversos triggers, un nom que diu el moment i l\'esdeveniment ajuda molt.' },
        { tipus: 'lab',
          enunciat: 'Els noms dels serveis arriben sovint amb espais sobrants. Ja tenen un trigger per a les insercions; falta el de les modificacions. Crea el trigger que, en <b>modificar</b> un servei, en desi el nom sense espais als extrems. Fes servir la convenció de noms.',
          prepara(lab, st) { prep(st, 't8', ['CREATE TRIGGER trg_serveis_bi BEFORE INSERT ON Serveis FOR EACH ROW SET NEW.nom = TRIM(NEW.nom)']); lab.refresca(); },
          comprova(st) {
            const e = exigeix(st, 'trg_serveis_bu', 'Serveis', 'BEFORE', 'UPDATE'); if (e) return e;
            return prova(st, ["UPDATE Serveis SET nom = '  Circuit spa  ' WHERE codi_servei = 12", 'SELECT nom FROM Serveis WHERE codi_servei = 12'], r => {
              if (errDe(r[0])) return ko('En provar-lo, l\'UPDATE falla: ' + msgErr(r[0].err));
              return fila(r[1])[0] === 'Circuit spa' ? true : ko('Hem canviat el nom a «  Circuit spa  » i ha quedat «' + fila(r[1])[0] + '».');
            });
          },
          pista: 'És com <code>trg_serveis_bi</code>, però amb un altre esdeveniment i un altre nom.',
          solucio: pre('CREATE TRIGGER trg_serveis_bu BEFORE UPDATE ON Serveis\nFOR EACH ROW SET NEW.nom = TRIM(NEW.nom);'),
          fes: F(WB('CREATE TRIGGER trg_serveis_bu BEFORE UPDATE ON Serveis FOR EACH ROW SET NEW.nom = TRIM(NEW.nom);')),
          explica: 'Una mateixa regla («els noms van nets») sovint necessita dos triggers: un per a les insercions i un per a les modificacions.' }
      ] },

    /* ===================== Bloc 2 · Els valors OLD i NEW (3.3) ===================== */
    /* 9 */
    { id: 't9', titol: 'OLD i NEW', icona: '🔀', xp: 40, resum: 'Saber quan existeixen OLD i NEW i fer-los servir.',
      intro: 'Dins d\'un trigger, <code>OLD</code> és la fila tal com era i <code>NEW</code>, tal com serà. No sempre hi són totes dues.',
      lab: LAB,
      passos: [
        { tipus: 'tria', opcions: ['Només OLD', 'Només NEW', 'OLD i NEW'],
          enunciat: 'Quines files virtuals hi ha en cada trigger?',
          elements: ['BEFORE INSERT', 'AFTER INSERT', 'BEFORE UPDATE', 'AFTER UPDATE', 'BEFORE DELETE', 'AFTER DELETE'],
          ok: [1, 1, 2, 2, 0, 0],
          pista: 'En un INSERT la fila és nova; en un DELETE no en queda cap.',
          explica: 'INSERT: només <code>NEW</code>. DELETE: només <code>OLD</code>. UPDATE: totes dues. No depèn del moment (BEFORE o AFTER), sinó de l\'esdeveniment.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_clients_bd</code>: cada vegada que s\'esborri un client, ha de desar el seu correu a la variable de sessió <code>@darrer_esborrat</code>.',
          comprova(st) {
            const e = exigeix(st, 'trg_clients_bd', 'Clients', 'BEFORE', 'DELETE'); if (e) return e;
            return prova(st, [NOU_CLIENT('esborrar.me@exemple.cat'), "DELETE FROM Clients WHERE email = 'esborrar.me@exemple.cat'", 'SELECT @darrer_esborrat'], r => {
              if (errDe(r[1])) return ko('En provar-lo, el DELETE falla: ' + msgErr(r[1].err));
              const v = fila(r[2])[0];
              return v === 'esborrar.me@exemple.cat' ? true : ko('Hem esborrat el client esborrar.me@exemple.cat i @darrer_esborrat val «' + v + '». Quina fila virtual tens en un DELETE?');
            });
          },
          pista: 'En un DELETE només hi ha <code>OLD</code>. Una variable de sessió s\'assigna amb <code>SET @variable = …</code>.',
          solucio: pre('CREATE TRIGGER trg_clients_bd BEFORE DELETE ON Clients\nFOR EACH ROW SET @darrer_esborrat = OLD.email;'),
          fes: F(WB('CREATE TRIGGER trg_clients_bd BEFORE DELETE ON Clients FOR EACH ROW SET @darrer_esborrat = OLD.email;')),
          explica: '<code>OLD.email</code> és el correu de la fila que s\'està esborrant. (També funcionaria amb AFTER DELETE: <code>OLD</code> hi és igualment.)' },
        { tipus: 'lab',
          enunciat: 'Prova-ho: esborra el client <b>Jaume Vila Delgado</b> (codi 78, no té reserves) i consulta <code>@darrer_esborrat</code> a la mateixa sessió.',
          comprova(st) {
            if (val(st, 'SELECT COUNT(*) FROM Clients WHERE codi_client = 78') !== '0') return buit('El client 78 encara existeix.');
            const e = sqlFet(st, /@darrer_esborrat/i, x => /^\s*SELECT/i.test(x.sql) && !x.err);
            if (!e) return buit('Consulta @darrer_esborrat amb un SELECT.');
            return true;
          },
          pista: 'Les variables de sessió només les veu la mateixa connexió: fes el DELETE i el SELECT des del mateix lloc (Workbench o terminal).',
          solucio: pre('DELETE FROM Clients WHERE codi_client = 78;\nSELECT @darrer_esborrat;'),
          fes: F(WB('DELETE FROM Clients WHERE codi_client = 78;\nSELECT @darrer_esborrat;')),
          explica: 'El trigger ha desat <code>jaume.delgado@telefonica.net</code>. Les variables amb <code>@</code> són de sessió: el trigger les escriu a la sessió que ha fet el DELETE.' }
      ] },
    /* 10 */
    { id: 't10', titol: 'El passat no es pot canviar', icona: '🔒', xp: 45, resum: 'Errors 1362 i 1363, i fer servir OLD per desfer un canvi.',
      intro: 'MySQL comprova en crear el trigger si fa servir bé <code>OLD</code> i <code>NEW</code>.',
      lab: LAB,
      passos: [
        { tipus: 'match',
          enunciat: 'Quin error dona cada trigger en crear-lo?',
          elements: ['BEFORE INSERT … SET NEW.email = OLD.email', 'AFTER INSERT … SET NEW.email = \'x\'', 'BEFORE UPDATE … SET OLD.email = \'x\'', 'BEFORE DELETE … SET @a = NEW.email', 'BEFORE UPDATE … SET NEW.correu = \'x\''],
          opcions: ['1363: There is no OLD row in on INSERT trigger', '1362: Updating of NEW row is not allowed in after trigger', '1362: Updating of OLD row is not allowed in trigger', '1363: There is no NEW row in on DELETE trigger', '1054: Unknown column \'correu\' in \'NEW\'', 'Cap: es crea bé'],
          ok: [0, 1, 2, 3, 4],
          pista: 'La taula Clients no té cap columna correu.',
          explica: '<code>OLD</code> no es pot modificar mai; <code>NEW</code> només en un BEFORE. A més, MySQL comprova que les columnes de <code>NEW</code> i <code>OLD</code> existeixin.' },
        { tipus: 'lab',
          enunciat: 'A recepció algú canvia sovint el correu dels clients per error. Crea <code>trg_clients_bu</code> perquè, si un <code>UPDATE</code> canvia el correu, el correu <b>es quedi com estava</b> (la resta de canvis s\'han de fer igualment).',
          comprova(st) {
            const e = exigeix(st, 'trg_clients_bu', 'Clients', 'BEFORE', 'UPDATE'); if (e) return e;
            return prova(st, ["UPDATE Clients SET email = 'nou@exemple.cat', telefon = '600111222' WHERE codi_client = 6", 'SELECT email, telefon FROM Clients WHERE codi_client = 6'], r => {
              if (errDe(r[0])) return ko('En provar-lo, l\'UPDATE falla: ' + msgErr(r[0].err) + '. El trigger no ha de donar error: ha de mantenir el correu.');
              const f = fila(r[1]);
              if (f[0] !== 'celine.martin@orange.fr') return ko('Hem canviat el correu del client 6 i ha quedat «' + f[0] + '».');
              if (f[1] !== '600111222') return ko('El telèfon s\'havia de canviar igualment.');
              return true;
            });
          },
          pista: 'A <code>NEW.email</code> hi pots tornar a posar el valor que hi havia, que és a <code>OLD</code>.',
          solucio: pre('CREATE TRIGGER trg_clients_bu BEFORE UPDATE ON Clients\nFOR EACH ROW SET NEW.email = OLD.email;'),
          fes: F(WB('CREATE TRIGGER trg_clients_bu BEFORE UPDATE ON Clients FOR EACH ROW SET NEW.email = OLD.email;')),
          explica: 'Es llegeix <code>OLD</code> i es modifica <code>NEW</code>. Si l\'UPDATE no tocava el correu, <code>NEW.email</code> ja era igual que <code>OLD.email</code> i no canvia res.' }
      ] },
    /* 11 */
    { id: 't11', titol: 'L\'hora del check-in', icona: '🕒', xp: 45, resum: 'NEW conté tota la fila en un UPDATE: anota una data quan canvia l\'estat.',
      intro: 'Recepció vol que <code>data_check_in</code> s\'ompli sola quan una reserva passa a l\'estat <code>check_in</code>, sense dependre del programa.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 2,
          enunciat: 'Un <code>UPDATE Reserves SET estat = \'check_in\' …</code> activa un trigger BEFORE UPDATE. Quin valor hi ha a <code>NEW.data_entrada</code>?',
          ops: ['El mateix que OLD.data_entrada, perquè no ha canviat', 'NULL, perquè la columna no apareix al SET', 'No es pot llegir: dona error si no és al SET de l\'UPDATE', 'La data d\'avui, perquè l\'UPDATE la reinicia'],
          pista: 'NEW és la fila sencera tal com quedarà.',
          explica: '<code>NEW</code> té totes les columnes. Les que l\'UPDATE no toca tenen el mateix valor que a <code>OLD</code>.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_reserves_bu</code> (d\'una sola instrucció) que posi <code>data_check_in = NOW()</code> quan l\'estat passa a <code>check_in</code> i abans no ho era. En qualsevol altre cas, <code>data_check_in</code> no ha de canviar.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_bu', 'Reserves', 'BEFORE', 'UPDATE'); if (e) return e;
            return prova(st, ["UPDATE Reserves SET estat = 'check_in' WHERE codi_reserva = 4088", 'SELECT data_check_in FROM Reserves WHERE codi_reserva = 4088',
              "UPDATE Reserves SET data_check_in = '2026-12-01 16:00:00' WHERE codi_reserva = 5492", "UPDATE Reserves SET peticions_especials = 'Bressol' WHERE codi_reserva = 5492", 'SELECT data_check_in FROM Reserves WHERE codi_reserva = 5492',
              "UPDATE Reserves SET peticions_especials = 'Planta alta' WHERE codi_reserva = 3539", 'SELECT data_check_in FROM Reserves WHERE codi_reserva = 3539'], r => {
              const err = r.find(errDe); if (err) return ko('En provar-lo, un UPDATE falla: ' + msgErr(err.err));
              if (fila(r[1])[0] === null) return ko('Hem passat la reserva 4088 de confirmada a check_in i data_check_in ha quedat NULL.');
              if (fila(r[4])[0] !== '2026-12-01 16:00:00') return ko('La reserva 5492 ja era check_in i en canviar-ne les peticions especials ha canviat data_check_in. Cal mirar també OLD.estat.');
              if (fila(r[6])[0] !== null) return ko('La reserva 3539 és confirmada: canviar-ne les peticions especials no ha d\'omplir data_check_in.');
              return true;
            });
          },
          pista: 'Amb la funció <code>IF(condició, valor_si, valor_no)</code>: si es compleix, <code>NOW()</code>; si no, el valor que ja tenia (<code>NEW.data_check_in</code>).',
          solucio: pre("CREATE TRIGGER trg_reserves_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nSET NEW.data_check_in = IF(NEW.estat = 'check_in' AND OLD.estat <> 'check_in',\n                           NOW(), NEW.data_check_in);"),
          fes: F(WB("CREATE TRIGGER trg_reserves_bu BEFORE UPDATE ON Reserves FOR EACH ROW SET NEW.data_check_in = IF(NEW.estat = 'check_in' AND OLD.estat <> 'check_in', NOW(), NEW.data_check_in);")),
          explica: 'Sense <code>OLD.estat &lt;&gt; \'check_in\'</code>, qualsevol altre canvi en una reserva que ja era check_in tornaria a canviar l\'hora. Al bloc 4 ho escriuràs més clar amb <code>IF … END IF</code>.' }
      ] },
    /* 12 */
    { id: 't12', titol: 'NULL i <=>', icona: '≟', xp: 45, resum: 'Detecta canvis també quan hi ha NULL amb l\'operador <=>.',
      intro: 'Per saber si una columna ha canviat es compara <code>OLD</code> amb <code>NEW</code>. Però amb <code>NULL</code>, <code>&lt;&gt;</code> no funciona com esperem.',
      lab: LAB,
      passos: [
        { tipus: 'tria', opcions: ['1 (cert)', '0 (fals)', 'NULL'],
          enunciat: 'Quin valor dona <code>NOT (OLD.telefon &lt;=&gt; NEW.telefon)</code>?',
          elements: ['OLD = \'600\', NEW = \'601\'', 'OLD = \'600\', NEW = \'600\'', 'OLD = NULL, NEW = \'601\'', 'OLD = NULL, NEW = NULL'],
          ok: [0, 1, 0, 1],
          pista: '<=> és la igualtat «segura»: NULL <=> NULL és 1, i NULL <=> \'x\' és 0.',
          explica: 'Amb <code>&lt;&gt;</code>, el tercer cas donaria <code>NULL</code> i un <code>IF</code> no hi entraria. Amb <code>NOT (… &lt;=&gt; …)</code> es detecten tots els canvis.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_clients_telefon_bu</code>: cada vegada que un <code>UPDATE</code> <b>canviï de veritat</b> el telèfon d\'un client (també si abans era NULL o passa a NULL), ha de sumar 1 a la variable de sessió <code>@canvis_telefon</code> (que pot començar sent NULL).',
          comprova(st) {
            const e = exigeix(st, 'trg_clients_telefon_bu', 'Clients', 'BEFORE', 'UPDATE'); if (e) return e;
            return prova(st, ['SET @canvis_telefon = NULL', 'UPDATE Clients SET telefon = NULL WHERE codi_client = 6', "UPDATE Clients SET telefon = '600000001' WHERE codi_client = 6", "UPDATE Clients SET telefon = '600000001' WHERE codi_client = 6", 'UPDATE Clients SET vip = vip WHERE codi_client = 28', 'SELECT @canvis_telefon'], r => {
              const err = r.find(errDe); if (err) return ko('En provar-lo falla: ' + msgErr(err.err));
              const v = fila(r[5])[0];
              if (v === '2') return true;
              if (v === null) return ko('Després de quatre UPDATE, @canvis_telefon encara és NULL. Recorda que NULL + 1 és NULL: fes servir IFNULL.');
              if (v === '0') return ko('No has comptat el canvi de NULL a un valor, ni el de passar a NULL. Fes servir <=>.');
              return ko('Hem fet 2 canvis reals de telèfon (passar a NULL i passar de NULL a un número) i 2 UPDATE que no el canvien. @canvis_telefon val ' + v + ' i hauria de valer 2.');
            });
          },
          pista: '<code>SET @canvis_telefon = IFNULL(@canvis_telefon, 0) + NOT (OLD.telefon &lt;=&gt; NEW.telefon)</code>: una comparació val 1 o 0 i es pot sumar.',
          solucio: pre('CREATE TRIGGER trg_clients_telefon_bu BEFORE UPDATE ON Clients\nFOR EACH ROW\nSET @canvis_telefon = IFNULL(@canvis_telefon, 0)\n                    + NOT (OLD.telefon <=> NEW.telefon);'),
          fes: F(WB('CREATE TRIGGER trg_clients_telefon_bu BEFORE UPDATE ON Clients FOR EACH ROW SET @canvis_telefon = IFNULL(@canvis_telefon, 0) + NOT (OLD.telefon <=> NEW.telefon);')),
          explica: 'Recorda la taula: <code>NOT (OLD &lt;=&gt; NEW)</code> és 1 quan el valor canvia, també si un dels dos és NULL. És el que faràs servir a l\'auditoria.' }
      ] },
    /* 13 */
    { id: 't13', titol: 'AUTO_INCREMENT abans i després', icona: '🔢', xp: 45, resum: 'Comprova què val la clau autoincremental a BEFORE i a AFTER INSERT.',
      intro: 'El valor d\'una columna <code>AUTO_INCREMENT</code> s\'assigna en desar la fila. Què veu cada trigger?',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea dos triggers sobre <code>Clients</code>: <code>trg_clients_bi_codi</code> (BEFORE INSERT) que desi <code>NEW.codi_client</code> a <code>@codi_abans</code>, i <code>trg_clients_ai</code> (AFTER INSERT) que el desi a <code>@codi_despres</code>.',
          comprova(st) {
            let e = exigeix(st, 'trg_clients_bi_codi', 'Clients', 'BEFORE', 'INSERT'); if (e) return e;
            e = exigeix(st, 'trg_clients_ai', 'Clients', 'AFTER', 'INSERT'); if (e) return e;
            return prova(st, [NOU_CLIENT('codis@exemple.cat'), 'SELECT @codi_abans, @codi_despres, LAST_INSERT_ID()'], r => {
              if (errDe(r[0])) return ko('En provar-los falla l\'INSERT: ' + msgErr(r[0].err));
              const f = fila(r[1]);
              if (f[0] !== '0') return ko('@codi_abans hauria de valer 0 i val ' + f[0] + '. Desa-hi NEW.codi_client.');
              if (f[1] === null || f[1] === '0') return ko('@codi_despres hauria de tenir el codi nou del client.');
              return true;
            });
          },
          pista: 'Dos <code>CREATE TRIGGER</code> d\'una instrucció: <code>SET @codi_abans = NEW.codi_client</code> i <code>SET @codi_despres = NEW.codi_client</code>.',
          solucio: pre('CREATE TRIGGER trg_clients_bi_codi BEFORE INSERT ON Clients\nFOR EACH ROW SET @codi_abans = NEW.codi_client;\n\nCREATE TRIGGER trg_clients_ai AFTER INSERT ON Clients\nFOR EACH ROW SET @codi_despres = NEW.codi_client;'),
          fes: F(WB('CREATE TRIGGER trg_clients_bi_codi BEFORE INSERT ON Clients FOR EACH ROW SET @codi_abans = NEW.codi_client;\nCREATE TRIGGER trg_clients_ai AFTER INSERT ON Clients FOR EACH ROW SET @codi_despres = NEW.codi_client;')),
          explica: 'Fixa\'t que AFTER sí que pot llegir <code>NEW</code> (el que no pot és modificar-lo).' },
        { tipus: 'lab',
          enunciat: 'Insereix un client nou (el que vulguis) i consulta, a la mateixa sessió, <code>@codi_abans</code>, <code>@codi_despres</code> i <code>LAST_INSERT_ID()</code>.',
          comprova(st) {
            if (!fet(st, x => x.tipus === 'insert' && low(x.taula) === 'clients' && x.inserides > 0)) return buit('Encara no has inserit cap client.');
            if (!sqlFet(st, /@codi_abans/i, x => /^\s*SELECT/i.test(x.sql) && /@codi_despres/i.test(x.sql) && !x.err)) return buit('Consulta les dues variables en un SELECT.');
            return true;
          },
          pista: 'Recorda que el correu no es pot repetir.',
          solucio: pre("INSERT INTO Clients (tipus, nom, email) VALUES ('particular', 'Marta', 'marta.prova@exemple.cat');\nSELECT @codi_abans, @codi_despres, LAST_INSERT_ID();"),
          fes: F(WB("INSERT INTO Clients (tipus, nom, email) VALUES ('particular', 'Marta', 'marta.prova@exemple.cat');\nSELECT @codi_abans, @codi_despres, LAST_INSERT_ID();")),
          explica: 'Al BEFORE INSERT el codi encara val 0; a l\'AFTER INSERT ja té el valor definitiu, el mateix que <code>LAST_INSERT_ID()</code>.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Vols afegir una fila a <code>Auditoria</code> amb el <code>codi_client</code> de cada client nou. Quin trigger cal?',
          ops: ['AFTER INSERT, perquè ja es coneix el codi autoincremental', 'BEFORE INSERT, perquè així s\'audita abans de desar res', 'BEFORE UPDATE, perquè el codi s\'assigna amb un UPDATE intern', 'AFTER DELETE, quan ja s\'ha processat tota la fila'],
          pista: 'Recorda el valor de @codi_abans.',
          explica: 'Al BEFORE INSERT encara valdria 0. A més, escriure en una altra taula és feina típica d\'un AFTER: només s\'executa si la fila s\'ha desat.' }
      ] },
    /* 14 */
    { id: 't14', titol: 'Completar la fila', icona: '🧩', xp: 50, resum: 'Omple valors que falten abans de desar, amb diverses assignacions en un sol SET.',
      intro: 'Les reserves que entren per la web a vegades no porten <code>nombre_nens</code> ni <code>import_final</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_reserves_bi</code> (una sola instrucció <code>SET</code>, sense BEGIN … END) que, en inserir una reserva: si <code>nombre_nens</code> és NULL, hi posi 0; i si <code>import_final</code> és NULL, hi posi <code>import_habitacions + import_serveis</code>.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_bi', 'Reserves', 'BEFORE', 'INSERT'); if (e) return e;
            return prova(st, [RES_NOVA('RES-PROVA-1', ['nombre_nens, import_serveis', 'NULL, 40']), RES_NOVA('RES-PROVA-2', ['nombre_nens, import_final', '2, 250']), "SELECT codi, nombre_nens, import_final FROM Reserves WHERE codi LIKE 'RES-PROVA-%' ORDER BY codi"], r => {
              const err = r.find(errDe); if (err) return ko('En provar-lo falla: ' + msgErr(err.err));
              const a = r[2].rows[0], b = r[2].rows[1];
              if (a[1] !== '0') return ko('Una reserva amb nombre_nens NULL ha quedat amb ' + vs(a[1]) + ' infants; hauria de ser 0.');
              if (a[2] !== '340.00') return ko('Una reserva amb import_habitacions 300, import_serveis 40 i sense import_final ha quedat amb import_final ' + vs(a[2]) + '; hauria de ser 340.00.');
              if (b[1] !== '2' || b[2] !== '250.00') return ko('Si la reserva ja porta valors (2 infants, 250 €), no s\'han de canviar.');
              return true;
            });
          },
          pista: 'Un sol <code>SET</code> pot fer diverses assignacions separades per comes: <code>SET NEW.a = …, NEW.b = …</code>. Fes servir <code>IFNULL</code>.',
          solucio: pre('CREATE TRIGGER trg_reserves_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nSET NEW.nombre_nens  = IFNULL(NEW.nombre_nens, 0),\n    NEW.import_final = IFNULL(NEW.import_final,\n                              NEW.import_habitacions + NEW.import_serveis);'),
          fes: F(WB('CREATE TRIGGER trg_reserves_bi BEFORE INSERT ON Reserves FOR EACH ROW SET NEW.nombre_nens = IFNULL(NEW.nombre_nens, 0), NEW.import_final = IFNULL(NEW.import_final, NEW.import_habitacions + NEW.import_serveis);')),
          explica: 'És un ús molt típic dels BEFORE: completar valors per defecte que depenen d\'altres columnes, cosa que un <code>DEFAULT</code> no pot fer.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'La columna <code>email</code> de Clients és NOT NULL. Un BEFORE INSERT fa <code>SET NEW.email = IFNULL(NEW.email, \'sense@correu\')</code>. Què passa amb <code>INSERT INTO Clients (tipus, nom, email) VALUES (\'particular\', \'Ona\', NULL)</code>?',
          ops: ['S\'insereix amb el correu sense@correu', 'ERROR 1048: el NOT NULL es comprova abans del trigger', 'ERROR 1364: el camp email no té valor per defecte', 'S\'insereix amb un correu buit i un avís'],
          pista: 'Recorda l\'ordre: triggers BEFORE, comprovació de les restriccions, desar.',
          explica: 'Les restriccions (també <code>NOT NULL</code>) es comproven <b>després</b> dels triggers BEFORE, amb els valors finals de <code>NEW</code>. El trigger arriba a temps.' }
      ] },
    /* 15 */
    { id: 't15', titol: 'Estoc esgotat', icona: '📦', xp: 50, resum: 'Mantén l\'estat d\'un article a partir de l\'estoc, amb OLD i NEW.',
      intro: 'A <code>Inventari</code>, l\'estat d\'un article hauria de ser <code>esgotat</code> quan l\'estoc arriba a 0, i tornar a <code>disponible</code> quan es reposa.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_inventari_bu</code> (una sola instrucció) perquè, en modificar un article: si <code>stock_actual</code> passa a 0, l\'estat sigui <code>esgotat</code>; si l\'article <b>estava</b> esgotat i ara té estoc, torni a <code>disponible</code>; en qualsevol altre cas, l\'estat no canviï.',
          comprova(st) {
            const e = exigeix(st, 'trg_inventari_bu', 'Inventari', 'BEFORE', 'UPDATE'); if (e) return e;
            return prova(st, ['UPDATE Inventari SET stock_actual = 0 WHERE codi_inventari = 11', 'SELECT estat FROM Inventari WHERE codi_inventari = 11',
              'UPDATE Inventari SET stock_actual = 20 WHERE codi_inventari = 11', 'SELECT estat FROM Inventari WHERE codi_inventari = 11',
              "UPDATE Inventari SET estat = 'descatalogat' WHERE codi_inventari = 12", 'UPDATE Inventari SET stock_actual = 5 WHERE codi_inventari = 12', 'SELECT estat FROM Inventari WHERE codi_inventari = 12'], r => {
              const err = r.find(errDe); if (err) return ko('En provar-lo falla: ' + msgErr(err.err));
              if (fila(r[1])[0] !== 'esgotat') return ko('Hem deixat l\'article 11 sense estoc i l\'estat és «' + fila(r[1])[0] + '».');
              if (fila(r[3])[0] !== 'disponible') return ko('Hem reposat l\'article 11 (estava esgotat) i l\'estat és «' + fila(r[3])[0] + '».');
              if (fila(r[6])[0] !== 'descatalogat') return ko('Un article descatalogat no ha de passar a disponible quan en canvia l\'estoc. Només el que estava esgotat.');
              return true;
            });
          },
          pista: 'Dues funcions <code>IF</code> niades: <code>IF(NEW.stock_actual = 0, \'esgotat\', IF(OLD.estat = \'esgotat\' AND NEW.stock_actual &gt; 0, \'disponible\', NEW.estat))</code>.',
          solucio: pre("CREATE TRIGGER trg_inventari_bu BEFORE UPDATE ON Inventari\nFOR EACH ROW\nSET NEW.estat = IF(NEW.stock_actual = 0, 'esgotat',\n                  IF(OLD.estat = 'esgotat' AND NEW.stock_actual > 0,\n                     'disponible', NEW.estat));"),
          fes: F(WB("CREATE TRIGGER trg_inventari_bu BEFORE UPDATE ON Inventari FOR EACH ROW SET NEW.estat = IF(NEW.stock_actual = 0, 'esgotat', IF(OLD.estat = 'esgotat' AND NEW.stock_actual > 0, 'disponible', NEW.estat));")),
          explica: 'El darrer cas (<code>NEW.estat</code>) respecta qualsevol canvi d\'estat que porti el mateix UPDATE. Quan la lògica creix, una sola expressió es torna difícil de llegir: ho arreglarem amb <code>BEGIN … END</code>.' },
        { tipus: 'number',
          enunciat: 'Amb el trigger creat, executa <code>UPDATE Inventari SET stock_actual = 0 WHERE codi_hotel = 18;</code>. Quants articles de l\'hotel 18 queden en estat <code>esgotat</code>?',
          ok: 10, unitat: 'articles',
          pista: 'Compta-ho amb un SELECT … WHERE codi_hotel = 18 AND estat = \'esgotat\'.',
          explica: 'Un sol UPDATE ha modificat les 10 files de l\'hotel 18 i el trigger s\'ha executat per a cadascuna.' }
      ] },

    /* ===================== Bloc 3 · BEFORE i AFTER (3.4) ===================== */
    /* 16 */
    { id: 't16', titol: 'Quin ordre segueix MySQL', icona: '🧭', xp: 45, resum: 'Observa l\'ordre: triggers BEFORE, restriccions, desar i triggers AFTER.',
      intro: 'Per a cada fila, MySQL fa les coses en un ordre fix. Ho veuràs amb una taula de registre.',
      lab: LAB,
      passos: [
        { tipus: 'ordena',
          enunciat: 'Ordena el que fa MySQL per a cada fila d\'un INSERT en una taula amb triggers.',
          elements: ['S\'executen els triggers BEFORE INSERT', 'Es comproven NOT NULL, CHECK i les claus', 'Es desa la fila i s\'assigna l\'AUTO_INCREMENT', 'S\'executen els triggers AFTER INSERT'],
          ok: [0, 1, 2, 3],
          pista: 'Les restriccions es comproven amb els valors finals de NEW.',
          explica: 'Si qualsevol pas falla, es desfà tota la sentència: també el que hagin escrit els triggers.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't16', ['CREATE TABLE Log_Ordre (n INT AUTO_INCREMENT PRIMARY KEY, pas VARCHAR(50))']); lab.refresca(); },
          enunciat: 'Crea dos triggers sobre <code>Ressenyes</code> que anotin a <code>Log_Ordre(pas)</code> el text <code>BI &lt;codi_ressenya&gt;</code> i <code>AI &lt;codi_ressenya&gt;</code>: <code>trg_ressenyes_bi_log</code> (BEFORE INSERT) i <code>trg_ressenyes_ai_log</code> (AFTER INSERT). Després insereix una ressenya qualsevol de l\'hotel 2 i consulta <code>Log_Ordre</code>.',
          comprova(st) {
            let e = exigeix(st, 'trg_ressenyes_bi_log', 'Ressenyes', 'BEFORE', 'INSERT'); if (e) return e;
            e = exigeix(st, 'trg_ressenyes_ai_log', 'Ressenyes', 'AFTER', 'INSERT'); if (e) return e;
            const r = q(st, 'SELECT pas FROM Log_Ordre ORDER BY n');
            if (!r.rows || r.rows.length < 2) return buit('Insereix una ressenya per veure què s\'anota a Log_Ordre.');
            const [a, b] = r.rows.slice(-2).map(x => x[0]);
            if (!/^BI\s+0$/.test(a) || !/^AI\s+\d+$/.test(b) || /^AI\s+0$/.test(b)) return ko('Les dues darreres files de Log_Ordre són «' + a + '» i «' + b + '». Esperàvem «BI 0» i «AI» seguit del codi nou.');
            if (!sqlFet(st, /\bLog_Ordre\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err)) return buit('Consulta Log_Ordre.');
            return true;
          },
          pista: '<code>INSERT INTO Log_Ordre (pas) VALUES (CONCAT(\'BI \', NEW.codi_ressenya))</code>. Per a la ressenya: <code>INSERT INTO Ressenyes (codi_client, codi_hotel, valoracio, titol) VALUES (6, 2, 5, \'Molt bé\');</code>',
          solucio: pre("CREATE TRIGGER trg_ressenyes_bi_log BEFORE INSERT ON Ressenyes\nFOR EACH ROW INSERT INTO Log_Ordre (pas) VALUES (CONCAT('BI ', NEW.codi_ressenya));\n\nCREATE TRIGGER trg_ressenyes_ai_log AFTER INSERT ON Ressenyes\nFOR EACH ROW INSERT INTO Log_Ordre (pas) VALUES (CONCAT('AI ', NEW.codi_ressenya));\n\nINSERT INTO Ressenyes (codi_client, codi_hotel, valoracio, titol)\nVALUES (6, 2, 5, 'Molt bé');\nSELECT * FROM Log_Ordre;"),
          fes: F(WB("CREATE TRIGGER trg_ressenyes_bi_log BEFORE INSERT ON Ressenyes FOR EACH ROW INSERT INTO Log_Ordre (pas) VALUES (CONCAT('BI ', NEW.codi_ressenya));\nCREATE TRIGGER trg_ressenyes_ai_log AFTER INSERT ON Ressenyes FOR EACH ROW INSERT INTO Log_Ordre (pas) VALUES (CONCAT('AI ', NEW.codi_ressenya));\nINSERT INTO Ressenyes (codi_client, codi_hotel, valoracio, titol) VALUES (6, 2, 5, 'Molt bé');\nSELECT * FROM Log_Ordre;")),
          explica: 'Primer el BEFORE (el codi encara és 0) i després l\'AFTER (ja amb el codi definitiu).' },
        { tipus: 'lab',
          enunciat: 'Ara insereix una ressenya amb <code>valoracio = 9</code> (la taula té un <code>CHECK</code> entre 1 i 5). Ha de fallar. Què queda a <code>Log_Ordre</code>?',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && /^\s*INSERT\s+INTO\s+`?Ressenyes`?/i.test(x.sql) && x.err && x.err.codi === 3819);
            if (!e) return buit('Encara no has provat d\'inserir una ressenya amb valoració 9.');
            if (!sqlFet(st, /\bLog_Ordre\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err && x.n > e.n)) return buit('Consulta Log_Ordre després de l\'error.');
            return true;
          },
          pista: 'Mira quantes files té Log_Ordre abans i després.',
          solucio: pre("INSERT INTO Ressenyes (codi_client, codi_hotel, valoracio, titol)\nVALUES (6, 2, 9, 'Increïble');\n-- ERROR 3819 (HY000): Check constraint 'Ressenyes_chk_1' is violated.\nSELECT * FROM Log_Ordre;"),
          fes: F(WB("INSERT INTO Ressenyes (codi_client, codi_hotel, valoracio, titol) VALUES (6, 2, 9, 'Increïble');"), WB('SELECT * FROM Log_Ordre;')),
          explica: 'El trigger BEFORE s\'havia executat i havia escrit a Log_Ordre, però el CHECK ha fallat i MySQL ha desfet tota la sentència: també l\'escriptura del trigger. L\'AFTER no ha arribat a executar-se.' }
      ] },
    /* 17 */
    { id: 't17', titol: 'BEFORE o AFTER?', icona: '⚖', xp: 45, resum: 'Tria el moment segons el que ha de fer el trigger.',
      intro: 'Regla pràctica: <b>BEFORE per a la fila mateixa</b> (validar-la o completar-la), <b>AFTER per a la resta del món</b> (altres taules).',
      lab: LAB,
      passos: [
        { tipus: 'tria', opcions: ['BEFORE', 'AFTER'],
          enunciat: 'Quin moment faries servir?',
          elements: ['Passar a majúscules el codi d\'un hotel nou', 'Sumar 1 al comptador de ressenyes de l\'hotel', 'Desar una còpia de cada client esborrat', 'Impedir una valoració fora de rang', 'Anotar a Auditoria el codi_reserva d\'una reserva nova', 'Posar la data del check-in quan canvia l\'estat'],
          ok: [0, 1, 1, 0, 1, 0],
          pista: 'Modificar NEW només es pot fer a BEFORE. Escriure en una altra taula és més segur a AFTER.',
          explica: 'Validar i completar la fila: BEFORE. Escriure en altres taules: AFTER, que només s\'executa si la fila s\'ha desat i ja coneix l\'AUTO_INCREMENT.' },
        { tipus: 'lab',
          enunciat: 'La taula <code>Hotels</code> té <code>nombre_ressenyes</code>. Crea <code>trg_ressenyes_ai</code> perquè cada ressenya nova sumi 1 al comptador del seu hotel.',
          comprova(st) {
            const e = exigeix(st, 'trg_ressenyes_ai', 'Ressenyes', 'AFTER', 'INSERT'); if (e) return e;
            return prova(st, ['SELECT nombre_ressenyes FROM Hotels WHERE codi_hotel = 37', "INSERT INTO Ressenyes (codi_client, codi_hotel, valoracio, titol) VALUES (6, 37, 4, 'Bé'), (28, 37, 5, 'Molt bé')", 'SELECT nombre_ressenyes FROM Hotels WHERE codi_hotel = 37', 'SELECT nombre_ressenyes FROM Hotels WHERE codi_hotel = 2'], r => {
              if (errDe(r[1])) return ko('En provar-lo falla: ' + msgErr(r[1].err));
              const a = +fila(r[0])[0], b = +fila(r[2])[0];
              if (b !== a + 2) return ko('Hem inserit 2 ressenyes de l\'hotel 37 (tenia ' + a + ') i el comptador ha quedat a ' + b + '.');
              if (fila(r[3])[0] !== '6') return ko('El comptador d\'un altre hotel ha canviat. Filtra per NEW.codi_hotel.');
              return true;
            });
          },
          pista: '<code>UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1 WHERE codi_hotel = NEW.codi_hotel</code>',
          solucio: pre('CREATE TRIGGER trg_ressenyes_ai AFTER INSERT ON Ressenyes\nFOR EACH ROW\nUPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1\nWHERE codi_hotel = NEW.codi_hotel;'),
          fes: F(WB('CREATE TRIGGER trg_ressenyes_ai AFTER INSERT ON Ressenyes FOR EACH ROW UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1 WHERE codi_hotel = NEW.codi_hotel;')),
          explica: 'És un primer valor calculat mantingut per un trigger. Al bloc 6 hi afegiràs els esborrats i els canvis d\'hotel.' }
      ] },
    /* 18 */
    { id: 't18', titol: 'Un AFTER també ho desfà', icona: '↩', xp: 50, resum: 'Un error en un trigger AFTER desfà la fila i tot el que s\'hagi escrit.',
      intro: 'A <code>Copia_Hotels</code> hi ha dos triggers: <code>trg_copia</code> (AFTER INSERT, anota a <code>Log_Prova</code>) i <code>trg_after_falla</code> (AFTER INSERT, dona un error si el codi és més gran que 900).',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 1,
          enunciat: 'Executes <code>INSERT INTO Copia_Hotels VALUES (901, \'Prova\')</code>. La fila ja s\'ha desat quan <code>trg_after_falla</code> dona l\'error. Què queda?',
          ops: ['Res: es desfà la fila i l\'anotació de Log_Prova', 'La fila de Copia_Hotels, però no l\'anotació', 'La fila i l\'anotació, perquè ja s\'havien desat abans de l\'error', 'L\'anotació de Log_Prova, però no la fila'],
          pista: 'Tot o res, amb taules InnoDB.',
          explica: 'Un error en qualsevol trigger, BEFORE o AFTER, desfà tota la sentència.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't18', ['CREATE TABLE Log_Prova (n INT AUTO_INCREMENT PRIMARY KEY, codi INT)', 'CREATE TABLE Copia_Hotels (codi_hotel INT PRIMARY KEY, nom VARCHAR(100))', 'CREATE TRIGGER trg_copia AFTER INSERT ON Copia_Hotels FOR EACH ROW INSERT INTO Log_Prova (codi) VALUES (NEW.codi_hotel)', "CREATE TRIGGER trg_after_falla AFTER INSERT ON Copia_Hotels FOR EACH ROW BEGIN IF NEW.codi_hotel > 900 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Codi massa gran'; END IF; END"]); lab.refresca(); },
          enunciat: 'Comprova-ho: amb <b>un sol INSERT</b>, insereix a <code>Copia_Hotels</code> les files <code>(1, \'Primer\')</code>, <code>(901, \'Prova\')</code> i <code>(2, \'Segon\')</code>. Després compta les files de <code>Copia_Hotels</code> i de <code>Log_Prova</code>.',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && /^\s*INSERT\s+INTO\s+`?Copia_Hotels`?/i.test(x.sql) && x.err && /901/.test(x.sql) && /\(\s*1\s*,/.test(x.sql));
            if (!e) return buit('Encara no has fet l\'INSERT de les tres files.');
            if (+val(st, 'SELECT COUNT(*) FROM Copia_Hotels') !== 0) return ko('Copia_Hotels no és buida: hi has inserit alguna fila amb un altre INSERT. Buida-la i repeteix-ho.');
            if (!sqlFet(st, /\bLog_Prova\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err && x.n > e.n)) return buit('Compta les files de Log_Prova.');
            return true;
          },
          pista: '<code>INSERT INTO Copia_Hotels VALUES (1, \'Primer\'), (901, \'Prova\'), (2, \'Segon\');</code>',
          solucio: pre("INSERT INTO Copia_Hotels VALUES (1, 'Primer'), (901, 'Prova'), (2, 'Segon');\n-- ERROR 1644 (45000): Codi massa gran\nSELECT COUNT(*) FROM Copia_Hotels;\nSELECT COUNT(*) FROM Log_Prova;"),
          fes: F(WB("INSERT INTO Copia_Hotels VALUES (1, 'Primer'), (901, 'Prova'), (2, 'Segon');"), WB('SELECT COUNT(*) FROM Copia_Hotels;\nSELECT COUNT(*) FROM Log_Prova;')),
          explica: 'La primera fila ja s\'havia desat i anotat, però l\'error de la segona ha desfet la sentència sencera: zero files a les dues taules.' }
      ] },
    /* 19 */
    { id: 't19', titol: 'Diversos triggers, un ordre', icona: '🔢', xp: 55, resum: 'Diversos triggers per al mateix esdeveniment: PRECEDES i ACTION_ORDER.',
      intro: 'A <code>Prova_T</code> hi ha <code>trg_p1</code> (treu els espais) i <code>trg_p2</code> (passa a majúscules), tots dos BEFORE INSERT.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't19', ['CREATE TABLE Prova_T (id INT PRIMARY KEY, nom VARCHAR(30))', 'CREATE TRIGGER trg_p1 BEFORE INSERT ON Prova_T FOR EACH ROW SET NEW.nom = TRIM(NEW.nom)', 'CREATE TRIGGER trg_p2 BEFORE INSERT ON Prova_T FOR EACH ROW FOLLOWS trg_p1 SET NEW.nom = UPPER(NEW.nom)']); lab.refresca(); },
          enunciat: 'Crea <code>trg_p0</code>, BEFORE INSERT, que envolti el nom entre claudàtors (<code>CONCAT(\'[\', NEW.nom, \']\')</code>) i que s\'executi <b>abans</b> de <code>trg_p1</code>. Després insereix <code>(1, \'  aina  \')</code> i consulta la taula.',
          comprova(st) {
            const e = exigeix(st, 'trg_p0', 'Prova_T', 'BEFORE', 'INSERT'); if (e) return e;
            const t = trig(st, 'trg_p0');
            if (t.ordre !== 1) return ko('trg_p0 s\'executa en la posició ' + t.ordre + '. Ha de ser el primer: fes servir PRECEDES trg_p1.');
            const n = val(st, 'SELECT nom FROM Prova_T WHERE id = 1');
            if (n === undefined) return buit('Insereix la fila (1, \'  aina  \').');
            if (n !== '[  AINA  ]') return ko('El nom ha quedat «' + n + '».');
            return true;
          },
          pista: 'Entre <code>FOR EACH ROW</code> i el cos: <code>PRECEDES trg_p1</code>.',
          solucio: pre("CREATE TRIGGER trg_p0 BEFORE INSERT ON Prova_T\nFOR EACH ROW PRECEDES trg_p1\nSET NEW.nom = CONCAT('[', NEW.nom, ']');\n\nINSERT INTO Prova_T VALUES (1, '  aina  ');\nSELECT * FROM Prova_T;"),
          fes: F(WB("CREATE TRIGGER trg_p0 BEFORE INSERT ON Prova_T FOR EACH ROW PRECEDES trg_p1 SET NEW.nom = CONCAT('[', NEW.nom, ']');\nINSERT INTO Prova_T VALUES (1, '  aina  ');\nSELECT * FROM Prova_T;")),
          explica: 'Com que els claudàtors s\'han posat primer, quan <code>trg_p1</code> fa el <code>TRIM</code> els espais ja no són als extrems: el resultat és <code>[  AINA  ]</code>.' },
        { tipus: 'number',
          enunciat: 'Consulta <code>information_schema.TRIGGERS</code>: quin <code>ACTION_ORDER</code> té ara <code>trg_p2</code>?',
          ok: 3, unitat: '',
          pista: 'SELECT TRIGGER_NAME, ACTION_ORDER FROM information_schema.TRIGGERS WHERE EVENT_OBJECT_TABLE = \'Prova_T\';',
          explica: 'trg_p0 és l\'1, trg_p1 el 2 i trg_p2 el 3. Si la lògica està relacionada, és més clar un sol trigger amb BEGIN … END que tres que depenen de l\'ordre.' }
      ] },
    /* 20 */
    { id: 't20', titol: 'FOLLOWS al lloc just', icona: '🪜', xp: 55, resum: 'Insereix un trigger entre dos que ja existeixen.',
      intro: 'A <code>Clients</code> hi ha dos triggers BEFORE INSERT: <code>trg_clients_email</code> (correu en minúscules i sense espais) i <code>trg_clients_domini</code>, que posa el client com a <code>empresa</code> si el correu acaba en <code>.com</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't20', [TRG_EMAIL, "CREATE TRIGGER trg_clients_domini BEFORE INSERT ON Clients FOR EACH ROW FOLLOWS trg_clients_email SET NEW.tipus = IF(NEW.email LIKE '%.com', 'empresa', NEW.tipus)"]); lab.refresca(); },
          enunciat: 'Alguns correus arriben amb una coma en lloc d\'un punt (<code>info@hotelers,com</code>). Crea <code>trg_clients_coma</code>, BEFORE INSERT, que canviï les comes del correu per punts (<code>REPLACE</code>), i fes que s\'executi <b>després</b> de <code>trg_clients_email</code> i <b>abans</b> de <code>trg_clients_domini</code>.',
          comprova(st) {
            const e = exigeix(st, 'trg_clients_coma', 'Clients', 'BEFORE', 'INSERT'); if (e) return e;
            const o = n => (trig(st, n) || {}).ordre;
            if (!(o('trg_clients_email') < o('trg_clients_coma') && o('trg_clients_coma') < o('trg_clients_domini'))) return ko('L\'ordre és: ' + deTipus(st, 'Clients', 'BEFORE', 'INSERT').sort((a, b) => a.ordre - b.ordre).map(x => x.nom).join(', ') + '. trg_clients_coma ha d\'anar entre els altres dos.');
            return prova(st, ["INSERT INTO Clients (tipus, nom, email) VALUES ('particular', 'Hotelers', ' INFO@Hotelers,COM ')", "SELECT email, tipus FROM Clients WHERE nom = 'Hotelers'"], r => {
              if (errDe(r[0])) return ko('En provar-lo falla: ' + msgErr(r[0].err));
              const f = fila(r[1]);
              return f[0] === 'info@hotelers.com' && f[1] === 'empresa' ? true : ko('Hem inserit « INFO@Hotelers,COM » i ha quedat «' + f[0] + '», tipus ' + f[1] + '.');
            });
          },
          pista: '<code>FOLLOWS trg_clients_email</code> el posa just després; el que hi havia després es desplaça.',
          solucio: pre("CREATE TRIGGER trg_clients_coma BEFORE INSERT ON Clients\nFOR EACH ROW FOLLOWS trg_clients_email\nSET NEW.email = REPLACE(NEW.email, ',', '.');"),
          fes: F(WB("CREATE TRIGGER trg_clients_coma BEFORE INSERT ON Clients FOR EACH ROW FOLLOWS trg_clients_email SET NEW.email = REPLACE(NEW.email, ',', '.');")),
          explica: 'També hauria funcionat <code>PRECEDES trg_clients_domini</code>. Si s\'executés després de <code>trg_clients_domini</code>, el client quedaria com a particular.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Què passa si escrius <code>FOLLOWS trg_reserves_bi</code> en un trigger BEFORE INSERT de <code>Clients</code>?',
          ops: ['ERROR 3011: el trigger de referència no és del mateix tipus', 'Es crea, i s\'executa després dels triggers de Reserves', 'Es crea, i MySQL ignora el FOLLOWS perquè apunta a una altra taula', 'ERROR 1359: el trigger ja existeix'],
          pista: 'L\'ordre només té sentit entre triggers que s\'activen alhora.',
          explica: 'Error 3011: <i>Referenced trigger … for the given action time and event type does not exist</i>.' }
      ] },
    /* 21 */
    { id: 't21', titol: 'Una regla, dos triggers', icona: '✌', xp: 55, resum: 'Combina un BEFORE que completa la fila amb un AFTER que actualitza una altra taula.',
      intro: 'La cadena vol que totes les ressenyes noves entrin <b>sense verificar</b> (encara que el programa digui el contrari) i que el comptador de l\'hotel s\'actualitzi.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_ressenyes_bi</code>, que forci <code>verificada = 0</code> a les ressenyes noves, i <code>trg_ressenyes_ai</code>, que sumi 1 a <code>Hotels.nombre_ressenyes</code>.',
          comprova(st) {
            let e = exigeix(st, 'trg_ressenyes_bi', 'Ressenyes', 'BEFORE', 'INSERT'); if (e) return e;
            e = exigeix(st, 'trg_ressenyes_ai', 'Ressenyes', 'AFTER', 'INSERT'); if (e) return e;
            return prova(st, ["INSERT INTO Ressenyes (codi_client, codi_hotel, valoracio, titol, verificada) VALUES (6, 37, 4, 'Bé', 1)", 'SELECT verificada FROM Ressenyes WHERE codi_ressenya = LAST_INSERT_ID()', 'SELECT nombre_ressenyes FROM Hotels WHERE codi_hotel = 37'], r => {
              const err = r.find(errDe); if (err) return ko('En provar-los falla: ' + msgErr(err.err));
              if (fila(r[1])[0] !== '0') return ko('Hem inserit una ressenya amb verificada = 1 i s\'ha desat amb ' + fila(r[1])[0] + '.');
              if (fila(r[2])[0] !== '2') return ko('L\'hotel 37 tenia 1 ressenya i ara el comptador val ' + fila(r[2])[0] + '.');
              return true;
            });
          },
          pista: 'El BEFORE: <code>SET NEW.verificada = 0</code>. L\'AFTER: l\'UPDATE de Hotels de l\'activitat 17.',
          solucio: pre('CREATE TRIGGER trg_ressenyes_bi BEFORE INSERT ON Ressenyes\nFOR EACH ROW SET NEW.verificada = 0;\n\nCREATE TRIGGER trg_ressenyes_ai AFTER INSERT ON Ressenyes\nFOR EACH ROW\nUPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1\nWHERE codi_hotel = NEW.codi_hotel;'),
          fes: F(WB('CREATE TRIGGER trg_ressenyes_bi BEFORE INSERT ON Ressenyes FOR EACH ROW SET NEW.verificada = 0;\nCREATE TRIGGER trg_ressenyes_ai AFTER INSERT ON Ressenyes FOR EACH ROW UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1 WHERE codi_hotel = NEW.codi_hotel;')),
          explica: 'Cada trigger fa la feina del seu moment: el BEFORE retoca la fila, l\'AFTER toca una altra taula.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Si el comptador l\'actualitzés un trigger <b>BEFORE</b> INSERT i després la ressenya fallés pel <code>CHECK</code> de la valoració, què passaria?',
          ops: ['Res d\'estrany: l\'error desfaria també l\'UPDATE del comptador', 'El comptador quedaria sumat però la ressenya no existiria', 'El CHECK no es comprovaria perquè el trigger ja s\'ha executat', 'MySQL no deixa fer UPDATE d\'altres taules en un BEFORE'],
          pista: 'Recorda el que has vist a les activitats 16 i 18.',
          explica: 'La sentència sencera es desfà. Tot i així, AFTER és el lloc natural: s\'executa només si la fila s\'ha desat i no cal fer i desfer feina.' }
      ] },
    /* 22 */
    { id: 't22', titol: 'Ressenyes esborrades', icona: '🗂', xp: 60, resum: 'Un BEFORE DELETE que impedeix i un AFTER DELETE que en desa una còpia.',
      intro: 'Les ressenyes verificades no es poden esborrar mai (ja hi ha el trigger <code>trg_ressenyes_bd</code> que ho impedeix). De les altres, cal guardar una còpia a <code>Ressenyes_Esborrades</code> quan s\'esborren.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't22', ['CREATE TABLE Ressenyes_Esborrades (codi_ressenya INT PRIMARY KEY, codi_hotel INT, valoracio INT, titol VARCHAR(200), esborrada_per VARCHAR(100), data_esborrat DATETIME)', "CREATE TRIGGER trg_ressenyes_bd BEFORE DELETE ON Ressenyes FOR EACH ROW BEGIN IF OLD.verificada = 1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No es pot esborrar una ressenya verificada'; END IF; END"]); lab.refresca(); },
          enunciat: 'Crea <code>trg_ressenyes_ad</code> que, per a cada ressenya esborrada, desi a <code>Ressenyes_Esborrades</code> el codi, l\'hotel, la valoració, el títol, l\'usuari connectat (<code>USER()</code>) i la data i hora (<code>NOW()</code>).',
          comprova(st) {
            const e = exigeix(st, 'trg_ressenyes_ad', 'Ressenyes', 'AFTER', 'DELETE'); if (e) return e;
            return prova(st, ['DELETE FROM Ressenyes WHERE codi_ressenya = 1207', 'SELECT codi_hotel, valoracio, titol, esborrada_per, data_esborrat FROM Ressenyes_Esborrades WHERE codi_ressenya = 1207', 'SELECT titol FROM Ressenyes WHERE codi_ressenya = 1207'], r => {
              if (errDe(r[0])) return ko('En provar-lo falla: ' + msgErr(r[0].err));
              const f = fila(r[1]); if (!f) return ko('Hem esborrat la ressenya 1207 i no se n\'ha desat cap còpia.');
              if (f[0] !== '2' || f[1] !== '3') return ko('La còpia de la ressenya 1207 té hotel ' + f[0] + ' i valoració ' + f[1] + ' (havien de ser 2 i 3). Revisa l\'ordre de les columnes.');
              if (!f[3] || !/@/.test(f[3])) return ko('esborrada_per hauria de tenir l\'usuari connectat (USER()), i té «' + f[3] + '».');
              if (!f[4]) return ko('Falta la data de l\'esborrat (NOW()).');
              return true;
            });
          },
          pista: '<code>INSERT INTO Ressenyes_Esborrades VALUES (OLD.codi_ressenya, OLD.codi_hotel, OLD.valoracio, OLD.titol, USER(), NOW())</code>',
          solucio: pre('CREATE TRIGGER trg_ressenyes_ad AFTER DELETE ON Ressenyes\nFOR EACH ROW\nINSERT INTO Ressenyes_Esborrades\nVALUES (OLD.codi_ressenya, OLD.codi_hotel, OLD.valoracio, OLD.titol,\n        USER(), NOW());'),
          fes: F(WB('CREATE TRIGGER trg_ressenyes_ad AFTER DELETE ON Ressenyes FOR EACH ROW INSERT INTO Ressenyes_Esborrades VALUES (OLD.codi_ressenya, OLD.codi_hotel, OLD.valoracio, OLD.titol, USER(), NOW());')),
          explica: 'Dues regles diferents, dos triggers: el BEFORE valida, l\'AFTER escriu en una altra taula.' },
        { tipus: 'lab',
          enunciat: 'L\'hotel 2 té sis ressenyes: cinc de verificades i una que no. Executa <code>DELETE FROM Ressenyes WHERE codi_hotel = 2;</code> i després comprova quantes ressenyes té l\'hotel 2 i quantes còpies hi ha a <code>Ressenyes_Esborrades</code>.',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && /^\s*DELETE\s+FROM\s+`?Ressenyes`?\s+WHERE\s+codi_hotel\s*=\s*2\s*$/i.test(x.sql));
            if (!e) return buit('Encara no has executat el DELETE de les ressenyes de l\'hotel 2.');
            if (!e.err) return ko('El DELETE no ha fallat: el trigger trg_ressenyes_bd no hi és o no funciona.');
            if (!sqlFet(st, /\bRessenyes_Esborrades\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err && x.n > e.n)) return buit('Compta les còpies de Ressenyes_Esborrades.');
            return true;
          },
          pista: 'L\'error del BEFORE DELETE apareix a la primera ressenya verificada.',
          solucio: pre('DELETE FROM Ressenyes WHERE codi_hotel = 2;\n-- ERROR 1644 (45000): No es pot esborrar una ressenya verificada\nSELECT COUNT(*) FROM Ressenyes WHERE codi_hotel = 2;\nSELECT COUNT(*) FROM Ressenyes_Esborrades;'),
          fes: F(WB('DELETE FROM Ressenyes WHERE codi_hotel = 2;'), WB('SELECT COUNT(*) FROM Ressenyes WHERE codi_hotel = 2;\nSELECT COUNT(*) FROM Ressenyes_Esborrades;')),
          explica: 'No se n\'ha esborrat cap, ni tan sols la no verificada, i no hi ha cap còpia: la sentència s\'ha desfet sencera.' }
      ] },

    /* ===================== Bloc 4 · DELIMITER i BEGIN … END (3.5) ===================== */
    /* 23 */
    { id: 't23', titol: 'El problema del punt i coma', icona: ';', xp: 50, resum: 'Comprova per què cal DELIMITER per escriure BEGIN … END al client mysql.',
      intro: 'Vols fer el trigger del check-in amb dos <code>IF</code> (check-in i check-out). Això necessita un bloc <code>BEGIN … END</code> amb diverses instruccions.',
      lab: LAB_T,
      passos: [
        { tipus: 'choice', pos: 2,
          enunciat: 'Què passa si al client mysql escrius un trigger amb <code>BEGIN … END</code> sense canviar el delimitador?',
          ops: ['El client l\'envia tallat al primer ; i el servidor dona l\'error 1064', 'El servidor rep tot el bloc i el crea sense cap problema', 'El client detecta el BEGIN i espera l\'END abans d\'enviar tot el trigger', 'Es crea el trigger només amb la primera instrucció del bloc'],
          pista: 'Qui decideix on s\'acaba una sentència és el client, i ho fa amb el ;.',
          explica: 'El client envia el text en trobar el primer <code>;</code>, enmig del bloc. El servidor rep un <code>CREATE TRIGGER</code> incomplet: error de sintaxi.' },
        { tipus: 'lab',
          enunciat: 'Comprova-ho al terminal: entra a <code>mysql -u root -p cadena</code> i escriu, línia a línia i <b>sense DELIMITER</b>:' + pre("CREATE TRIGGER trg_reserves_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NEW.estat = 'check_in' AND OLD.estat <> 'check_in' THEN\n    SET NEW.data_check_in = NOW();") + 'Llegeix l\'error.',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && x.on === 'mysql' && /^\s*CREATE\s+TRIGGER\s+`?trg_reserves_bu`?/i.test(x.sql) && x.err && x.err.codi === 1064);
            return e ? true : buit('Encara no has provocat l\'error 1064 amb el trigger sense DELIMITER (al terminal).');
          },
          pista: 'Copia les línies tal com són. En arribar al <code>;</code> de <code>NOW();</code> veuràs l\'error.',
          solucio: pre("mysql -u root -p cadena\nCREATE TRIGGER trg_reserves_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NEW.estat = 'check_in' AND OLD.estat <> 'check_in' THEN\n    SET NEW.data_check_in = NOW();\n-- ERROR 1064 (42000): … near '' at line 5"),
          fes: F(...TS("CREATE TRIGGER trg_reserves_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NEW.estat = 'check_in' AND OLD.estat <> 'check_in' THEN\n    SET NEW.data_check_in = NOW();")),
          explica: 'El servidor només ha rebut fins al primer <code>;</code>. Les línies que escriguis després s\'enviaran com a sentències separades (i també fallaran).' },
        { tipus: 'lab',
          enunciat: 'Ara fes-ho bé al mateix terminal: amb <code>DELIMITER //</code>, crea <code>trg_reserves_bu</code> amb dos <code>IF</code>: <code>data_check_in = NOW()</code> quan l\'estat passa a <code>check_in</code>, i <code>data_check_out = NOW()</code> quan passa a <code>check_out</code>. Torna a posar <code>DELIMITER ;</code> al final.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_bu', 'Reserves', 'BEFORE', 'UPDATE'); if (e) return e;
            const r = prova(st, ["UPDATE Reserves SET estat = 'check_out' WHERE codi_reserva = 5492", "UPDATE Reserves SET estat = 'check_in' WHERE codi_reserva = 4088", 'SELECT data_check_in, data_check_out FROM Reserves WHERE codi_reserva IN (5492, 4088) ORDER BY codi_reserva DESC'], rr => {
              const err = rr.find(errDe); if (err) return ko('En provar-lo falla: ' + msgErr(err.err));
              const [a, b] = rr[2].rows;
              if (!a[1]) return ko('Hem fet check_out de la reserva 5492 i data_check_out ha quedat NULL.');
              if (!b[0]) return ko('Hem fet check_in de la reserva 4088 i data_check_in ha quedat NULL.');
              return true;
            });
            if (r !== true) return r;
            if (!st.mysql || (st.mysql.delim && st.mysql.delim !== ';')) return buit('Recorda tornar a posar DELIMITER ; al final.');
            return true;
          },
          pista: 'El patró: <code>DELIMITER //</code>, el <code>CREATE TRIGGER … END //</code> i <code>DELIMITER ;</code>. Dins del bloc, cada instrucció acaba amb <code>;</code>.',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NEW.estat = 'check_in' AND OLD.estat <> 'check_in' THEN\n    SET NEW.data_check_in = NOW();\n  END IF;\n  IF NEW.estat = 'check_out' AND OLD.estat <> 'check_out' THEN\n    SET NEW.data_check_out = NOW();\n  END IF;\nEND")),
          fes: F(...TS(DL("CREATE TRIGGER trg_reserves_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NEW.estat = 'check_in' AND OLD.estat <> 'check_in' THEN\n    SET NEW.data_check_in = NOW();\n  END IF;\n  IF NEW.estat = 'check_out' AND OLD.estat <> 'check_out' THEN\n    SET NEW.data_check_out = NOW();\n  END IF;\nEND"))),
          explica: 'Entre <code>DELIMITER //</code> i <code>DELIMITER ;</code>, els <code>;</code> no tallen: el client envia tot el bloc quan troba <code>//</code>. El servidor sí que entén els <code>;</code> de dins.' }
      ] },
    /* 24 */
    { id: 't24', titol: 'Un script ben format', icona: '📜', xp: 50, resum: 'Ordena les línies d\'un script amb DELIMITER i escriu un BEGIN … END.',
      intro: 'Els triggers amb diverses instruccions es guarden en fitxers <code>.sql</code> amb un patró fix.',
      lab: LAB,
      passos: [
        { tipus: 'ordena',
          enunciat: 'Ordena les línies de l\'script.',
          elements: ['DROP TRIGGER IF EXISTS trg_reserves_bi;', 'DELIMITER //', 'CREATE TRIGGER trg_reserves_bi BEFORE INSERT ON Reserves FOR EACH ROW', 'BEGIN', '  SET NEW.nombre_nens = IFNULL(NEW.nombre_nens, 0);', 'END //', 'DELIMITER ;'],
          ok: [0, 1, 2, 3, 4, 5, 6],
          pista: 'El DROP és una sentència normal: va abans de canviar el delimitador.',
          explica: 'El <code>DROP</code> acaba amb <code>;</code> perquè encara no s\'ha canviat el delimitador. El <code>CREATE</code> acaba amb <code>//</code>.' },
        { tipus: 'lab',
          enunciat: 'Al Workbench, amb un bloc <code>BEGIN … END</code>, crea <code>trg_reserves_bi</code> que, en inserir una reserva: posi <code>nombre_nens = 0</code> si és NULL, posi <code>import_serveis = 0</code> si és NULL i calculi <code>import_final = import_habitacions + import_serveis</code> si <code>import_final</code> és NULL. Cada regla, en una instrucció <code>SET</code> separada.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_bi', 'Reserves', 'BEFORE', 'INSERT'); if (e) return e;
            if (!/^\s*BEGIN\b/i.test(trig(st, 'trg_reserves_bi').cos)) return ko('Fes-lo amb un bloc BEGIN … END i una instrucció per regla.');
            return prova(st, [RES_NOVA('RES-PROVA-1', ['nombre_nens, import_serveis', 'NULL, NULL']), RES_NOVA('RES-PROVA-2', ['import_serveis', '25']), "SELECT nombre_nens, import_serveis, import_final FROM Reserves WHERE codi LIKE 'RES-PROVA-%' ORDER BY codi"], r => {
              const err = r.find(errDe); if (err) return ko('En provar-lo falla: ' + msgErr(err.err));
              const [a, b] = r[2].rows;
              if (a[0] !== '0' || a[1] !== '0.00' || a[2] !== '300.00') return ko('Una reserva amb infants i serveis NULL ha quedat amb ' + a.map(vs).join(', ') + ' (esperàvem 0, 0.00 i 300.00). Compte amb l\'ordre: primer cal completar import_serveis.');
              if (b[2] !== '325.00') return ko('Una reserva de 300 € d\'habitacions i 25 € de serveis ha quedat amb import_final ' + vs(b[2]) + '.');
              return true;
            });
          },
          pista: 'L\'ordre de les instruccions importa: calcula <code>import_final</code> quan <code>import_serveis</code> ja no pot ser NULL.',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  SET NEW.nombre_nens = IFNULL(NEW.nombre_nens, 0);\n  SET NEW.import_serveis = IFNULL(NEW.import_serveis, 0);\n  SET NEW.import_final = IFNULL(NEW.import_final,\n                                NEW.import_habitacions + NEW.import_serveis);\nEND")),
          fes: F(WB(DL("CREATE TRIGGER trg_reserves_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  SET NEW.nombre_nens = IFNULL(NEW.nombre_nens, 0);\n  SET NEW.import_serveis = IFNULL(NEW.import_serveis, 0);\n  SET NEW.import_final = IFNULL(NEW.import_final, NEW.import_habitacions + NEW.import_serveis);\nEND"))),
          explica: 'Les instruccions d\'un bloc s\'executen en ordre i cada una veu el <code>NEW</code> que ha deixat l\'anterior. Al Workbench també cal <code>DELIMITER</code> per executar el bloc com una sola sentència.' }
      ] },
    /* 25 */
    { id: 't25', titol: 'Errors amb DELIMITER', icona: '🧯', xp: 50, resum: 'Reconeix els errors habituals amb DELIMITER i els comentaris.',
      intro: 'Amb <code>DELIMITER</code> hi ha uns quants errors típics: saber-los reconèixer estalvia molta estona davant d\'un client que «no respon».',
      lab: LAB_T,
      passos: [
        { tipus: 'match',
          enunciat: 'Què passa en cada cas?',
          elements: ['Oblidar DELIMITER ; al final', 'Escriure END; en lloc d\'END //', 'Fer servir // dins d\'un text del trigger', 'Escriure un trigger d\'una sola instrucció sense DELIMITER'],
          opcions: ['Les sentències següents no s\'executen fins que escrius //', 'El client continua esperant més text (->)', 'El client talla el trigger en aquell punt', 'Funciona: no hi ha cap ; intern', 'El servidor desa el trigger sense el BEGIN'],
          ok: [0, 1, 2, 3],
          pista: 'Si el delimitador és //, el ; ja no acaba res.',
          explica: 'Si el client sembla penjat, segurament espera el delimitador. Si dins del codi hi ha <code>//</code>, tria un altre delimitador, com <code>$$</code>.' },
        { tipus: 'lab',
          prepara(lab, st) { st.client.fs[X().HOME + '/Baixades/ressenyes.sql'] = { text: "-- Normalitza les ressenyes noves\nDELIMITER $$\nCREATE TRIGGER trg_ressenyes_titol BEFORE INSERT ON Ressenyes\nFOR EACH ROW\nBEGIN\n  -- títol sense espais i, si és buit, 'Sense títol'\n  SET NEW.titol = NULLIF(TRIM(NEW.titol), '');\n  SET NEW.titol = IFNULL(NEW.titol, 'Sense títol');   /* per defecte */\nEND $$\nDELIMITER ;\n", enc: 'utf8', owner: 'alumne', t: '09:00' }; lab.refresca(); },
          enunciat: 'Un company t\'ha deixat <code>~/Baixades/ressenyes.sql</code> (el pots mirar amb <code>cat</code>). Executa\'l amb el client mysql i comprova amb <code>SHOW CREATE TRIGGER</code> com ha quedat el codi desat.',
          comprova(st) {
            const e = exigeix(st, 'trg_ressenyes_titol', 'Ressenyes', 'BEFORE', 'INSERT'); if (e) return e.ok === false ? e : buit('Executa el fitxer amb el client mysql (amb < o amb source).');
            if (!sqlFet(st, /^\s*SHOW\s+CREATE\s+TRIGGER\s+`?trg_ressenyes_titol`?/i, x => !x.err)) return buit('Ara mira el codi desat amb SHOW CREATE TRIGGER trg_ressenyes_titol.');
            return true;
          },
          pista: '<code>mysql -u root -p cadena &lt; ~/Baixades/ressenyes.sql</code>, o des de dins del client: <code>source ~/Baixades/ressenyes.sql</code>.',
          solucio: pre('cat ~/Baixades/ressenyes.sql\nmysql -u root -p cadena < ~/Baixades/ressenyes.sql\nmysql -u root -p cadena\nSHOW CREATE TRIGGER trg_ressenyes_titol\\G'),
          fes: F(SURT, T('mysql -u root -p cadena < ~/Baixades/ressenyes.sql'), ROOTM, T('SHOW CREATE TRIGGER trg_ressenyes_titol\\G')),
          explica: 'El fitxer fa servir <code>$$</code> com a delimitador: també és habitual. Fixa\'t que el client mysql ha tret els comentaris abans d\'enviar el codi al servidor: el lloc segur per als comentaris és el fitxer .sql.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'On s\'han de guardar els comentaris importants d\'un trigger?',
          ops: ['Al fitxer .sql original, que és on es mantenen', 'Dins del cos del trigger, perquè el servidor els conserva sempre', 'A la columna Statement de SHOW TRIGGERS', 'En una taula de comentaris dins la base de dades'],
          pista: 'Mira el resultat del SHOW CREATE TRIGGER.',
          explica: 'El client mysql, per defecte, treu els comentaris abans d\'enviar la sentència. El fitxer .sql (en un repositori) és la font de veritat del codi.' }
      ] },
    /* 26 */
    { id: 't26', titol: 'Variables locals', icona: '📦', xp: 55, resum: 'DECLARE al principi del bloc i variables amb tipus.',
      intro: 'Dins d\'un <code>BEGIN … END</code> es poden declarar variables locals amb <code>DECLARE</code>, sempre al principi del bloc.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 3,
          html: pre("BEGIN\n  SET NEW.nom = TRIM(NEW.nom);\n  DECLARE v_inicial CHAR(1);\n  ...\nEND"),
          enunciat: 'Què passa amb aquest bloc en crear el trigger?',
          ops: ['ERROR 1064: els DECLARE han d\'anar al principi del bloc', 'Es crea bé: DECLARE pot anar a qualsevol lloc del bloc', 'Es crea, però la variable no es pot fer servir fins al final', 'ERROR 1193: la variable v_inicial no existeix encara'],
          pista: 'Ordre dins d\'un bloc: primer les declaracions.',
          explica: 'Les variables es declaren just després del <code>BEGIN</code>. Si hi ha alguna instrucció abans, és un error de sintaxi.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_clients_nom_bi</code>, BEFORE INSERT a <code>Clients</code>, que desi el nom amb la primera lletra en majúscula i la resta en minúscules (<i>  aNNA </i> → <i>Anna</i>). Fes servir una variable local <code>v_nom VARCHAR(100)</code> amb el nom ja sense espais.',
          comprova(st) {
            const e = exigeix(st, 'trg_clients_nom_bi', 'Clients', 'BEFORE', 'INSERT'); if (e) return e;
            if (!/\bDECLARE\s+v_nom\b/i.test(trig(st, 'trg_clients_nom_bi').cos)) return ko('Fes servir la variable local v_nom (DECLARE v_nom VARCHAR(100);).');
            return prova(st, ["INSERT INTO Clients (tipus, nom, email) VALUES ('particular', '  aNNA ', 'anna.nom@exemple.cat')", "SELECT nom FROM Clients WHERE email = 'anna.nom@exemple.cat'"], r => {
              if (errDe(r[0])) return ko('En provar-lo falla: ' + msgErr(r[0].err));
              return fila(r[1])[0] === 'Anna' ? true : ko('Hem inserit «  aNNA » i ha quedat «' + fila(r[1])[0] + '».');
            });
          },
          pista: '<code>SET v_nom = TRIM(NEW.nom);</code> i després <code>CONCAT(UPPER(LEFT(v_nom, 1)), LOWER(SUBSTRING(v_nom, 2)))</code>.',
          solucio: pre(DL('CREATE TRIGGER trg_clients_nom_bi BEFORE INSERT ON Clients\nFOR EACH ROW\nBEGIN\n  DECLARE v_nom VARCHAR(100);\n  SET v_nom = TRIM(NEW.nom);\n  SET NEW.nom = CONCAT(UPPER(LEFT(v_nom, 1)), LOWER(SUBSTRING(v_nom, 2)));\nEND')),
          fes: F(WB(DL('CREATE TRIGGER trg_clients_nom_bi BEFORE INSERT ON Clients\nFOR EACH ROW\nBEGIN\n  DECLARE v_nom VARCHAR(100);\n  SET v_nom = TRIM(NEW.nom);\n  SET NEW.nom = CONCAT(UPPER(LEFT(v_nom, 1)), LOWER(SUBSTRING(v_nom, 2)));\nEND'))),
          explica: 'Una variable local evita repetir <code>TRIM(NEW.nom)</code> tres vegades i fa el codi més llegible.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Un trigger declara <code>DECLARE codi_hotel INT DEFAULT 999;</code> i després fa <code>SELECT COUNT(*) INTO v FROM Reserves WHERE codi_hotel = 2;</code>. Què compta?',
          ops: ['Zero: codi_hotel és la variable, que val 999', 'Les reserves de l\'hotel 2, com sembla a primera vista', 'Res: MySQL dona un error pels noms ambigus', 'Les reserves de l\'hotel 999, el valor de la variable'],
          pista: 'Dins d\'un trigger, una variable local amb el nom d\'una columna la tapa.',
          explica: 'La condició es converteix en <code>999 = 2</code>, que és falsa: compta 0. Per evitar-ho, les variables es diuen amb un prefix (<code>v_</code>) que no coincideixi mai amb una columna.' }
      ] },
    /* 27 */
    { id: 't27', titol: 'IF … END IF de debò', icona: '🔀', xp: 55, resum: 'Reescriu amb IF … ELSEIF … ELSE un trigger que era una sola expressió.',
      intro: 'El trigger d\'estoc de l\'activitat 15 era una expressió amb <code>IF()</code> niats. Amb la sentència <code>IF … END IF</code> s\'entén millor i se n\'hi poden afegir casos.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 1,
          enunciat: 'Quina diferència hi ha entre <code>IF(c, a, b)</code> i <code>IF c THEN … END IF;</code>?',
          ops: ['La funció retorna un valor; la sentència tria quines instruccions fer', 'Cap: són dues maneres d\'escriure el mateix', 'La sentència només es pot fer servir als triggers AFTER', 'La funció és més ràpida i és la que s\'ha de fer servir dins dels triggers'],
          pista: 'Una va dins d\'una expressió; l\'altra és una instrucció.',
          explica: 'La funció <code>IF()</code> s\'usa dins d\'expressions. La sentència <code>IF … ELSEIF … ELSE … END IF</code> controla el flux dins d\'un bloc.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't27', ["CREATE TRIGGER trg_inventari_bu BEFORE UPDATE ON Inventari FOR EACH ROW SET NEW.estat = IF(NEW.stock_actual = 0, 'esgotat', IF(OLD.estat = 'esgotat' AND NEW.stock_actual > 0, 'disponible', NEW.estat))"]); lab.refresca(); },
          enunciat: 'Substitueix <code>trg_inventari_bu</code> per una versió amb <code>BEGIN … END</code> i <code>IF … ELSEIF … END IF</code> que, a més, no deixi mai l\'estoc en negatiu: si <code>NEW.stock_actual</code> és negatiu, que el posi a 0 (i, per tant, l\'article quedi esgotat).',
          comprova(st) {
            const e = exigeix(st, 'trg_inventari_bu', 'Inventari', 'BEFORE', 'UPDATE'); if (e) return e;
            if (!/\bEND\s+IF\b/i.test(trig(st, 'trg_inventari_bu').cos)) return buit('El trigger encara és la versió d\'una sola expressió. Torna\'l a fer amb IF … END IF.');
            return prova(st, ['UPDATE Inventari SET stock_actual = stock_actual - 100 WHERE codi_inventari = 12', 'SELECT stock_actual, estat FROM Inventari WHERE codi_inventari = 12',
              'UPDATE Inventari SET stock_actual = 8 WHERE codi_inventari = 12', 'SELECT stock_actual, estat FROM Inventari WHERE codi_inventari = 12',
              "UPDATE Inventari SET estat = 'descatalogat', stock_actual = 3 WHERE codi_inventari = 13", 'SELECT estat FROM Inventari WHERE codi_inventari = 13'], r => {
              const err = r.find(errDe); if (err) return ko('En provar-lo falla: ' + msgErr(err.err));
              const a = fila(r[1]), b = fila(r[3]);
              if (a[0] !== '0' || a[1] !== 'esgotat') return ko('Hem restat 100 unitats a un article que en tenia 19: ha quedat amb ' + vs(a[0]) + ' i estat ' + vs(a[1]) + ' (esperàvem 0 i esgotat).');
              if (b[1] !== 'disponible') return ko('Hem reposat un article esgotat i l\'estat és ' + vs(b[1]) + '.');
              if (fila(r[5])[0] !== 'descatalogat') return ko('Un canvi d\'estat explícit (descatalogat) s\'ha de respectar.');
              return true;
            });
          },
          pista: 'Primer el cas de l\'estoc negatiu (posa\'l a 0), després <code>IF NEW.stock_actual = 0 THEN … ELSEIF OLD.estat = \'esgotat\' THEN … END IF;</code>',
          solucio: pre('DROP TRIGGER trg_inventari_bu;\n' + DL("CREATE TRIGGER trg_inventari_bu BEFORE UPDATE ON Inventari\nFOR EACH ROW\nBEGIN\n  IF NEW.stock_actual < 0 THEN\n    SET NEW.stock_actual = 0;\n  END IF;\n  IF NEW.stock_actual = 0 THEN\n    SET NEW.estat = 'esgotat';\n  ELSEIF OLD.estat = 'esgotat' THEN\n    SET NEW.estat = 'disponible';\n  END IF;\nEND")),
          fes: F(WB('DROP TRIGGER trg_inventari_bu;\n' + DL("CREATE TRIGGER trg_inventari_bu BEFORE UPDATE ON Inventari\nFOR EACH ROW\nBEGIN\n  IF NEW.stock_actual < 0 THEN\n    SET NEW.stock_actual = 0;\n  END IF;\n  IF NEW.stock_actual = 0 THEN\n    SET NEW.estat = 'esgotat';\n  ELSEIF OLD.estat = 'esgotat' THEN\n    SET NEW.estat = 'disponible';\n  END IF;\nEND"))),
          explica: 'Amb <code>IF … END IF</code> cada cas és una línia i se\'n poden afegir de nous sense niar funcions.' }
      ] },

    /* ===================== Bloc 5 · Validar amb IF i SIGNAL (3.6) ===================== */
    /* 28 */
    { id: 't28', titol: 'Aturar una operació', icona: '✋', xp: 55, resum: 'Valida les dates d\'una reserva amb IF i SIGNAL.',
      intro: 'Un trigger pot rebutjar una fila amb <code>SIGNAL</code>: l\'operació s\'atura i el client rep un error amb el missatge que tu decideixes.',
      lab: LAB,
      passos: [
        { tipus: 'buits',
          enunciat: 'Completa la validació.',
          plantilla: "IF NEW.data_sortida <= NEW.data_entrada THEN\n  {0} SQLSTATE '{1}'\n    SET {2} = 'La data de sortida ha de ser posterior a la d''entrada';\nEND IF;",
          opcions: [['SIGNAL', 'RAISE', 'THROW', 'ERROR'], ['45000', '00000', '01000', '23000'], ['MESSAGE_TEXT', 'MESSAGE', 'TEXT', 'MYSQL_ERRNO']],
          ok: [0, 0, 0],
          pista: '45000 és l\'estat genèric per als errors definits per l\'usuari.',
          explica: '<code>SIGNAL SQLSTATE \'45000\' SET MESSAGE_TEXT = …</code>. Sense <code>MYSQL_ERRNO</code>, el número d\'error és el 1644.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_reserves_bi</code> que rebutgi les reserves amb la data de sortida igual o anterior a la d\'entrada, amb el missatge <i>La data de sortida ha de ser posterior a la d\'entrada</i>.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_bi', 'Reserves', 'BEFORE', 'INSERT'); if (e) return e;
            return prova(st, ["INSERT INTO Reserves (codi, codi_client, codi_hotel, data_entrada, data_sortida, nombre_adults, canal_reserva, import_habitacions) VALUES ('RES-PROVA-1', 6, 2, '2027-07-12', '2027-07-10', 2, 'web', 300)", RES_NOVA('RES-PROVA-2')], r => {
              const a = errDe(r[0]);
              if (!a) return ko('Hem inserit una reserva que surt abans d\'entrar i no ha donat cap error.');
              if (a.codi !== 1644 || a.estat !== '45000') return ko('L\'error hauria de ser 1644 (45000) i és ' + msgErr(a) + '.');
              if (a.msg !== 'La data de sortida ha de ser posterior a la d\'entrada') return ko('El missatge és «' + a.msg + '». Ha de ser exactament: La data de sortida ha de ser posterior a la d\'entrada');
              if (errDe(r[1])) return ko('Una reserva correcta també dona error: ' + msgErr(r[1].err));
              return true;
            });
          },
          pista: 'Recorda doblar l\'apòstrof dins del text: <code>d\'\'entrada</code>.',
          solucio: pre(DL(TRG_RES_BI)),
          fes: F(WB(DL(TRG_RES_BI))),
          explica: 'Per a l\'aplicació, un <code>SIGNAL</code> és un error de base de dades com qualsevol altre: rep l\'estat, el número i el missatge.' },
        { tipus: 'lab',
          enunciat: 'Prova-ho: intenta inserir la reserva <code>RES-PROVA-9</code> del client 6 a l\'hotel 2, del <code>2027-08-05</code> al <code>2027-08-05</code>, 2 adults, canal web, 200 €.',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && /^\s*INSERT\s+INTO\s+`?Reserves`?/i.test(x.sql) && /RES-PROVA-9/.test(x.sql));
            if (!e) return buit('Encara no has intentat inserir RES-PROVA-9.');
            return e.err && e.err.codi === 1644 ? true : ko('L\'INSERT no ha donat l\'error esperat (' + (e.err ? msgErr(e.err) : 'sense error') + ').');
          },
          pista: 'Les columnes obligatòries: codi, codi_client, codi_hotel, data_entrada, data_sortida, nombre_adults, canal_reserva i import_habitacions.',
          solucio: pre("INSERT INTO Reserves (codi, codi_client, codi_hotel, data_entrada, data_sortida,\n                      nombre_adults, canal_reserva, import_habitacions)\nVALUES ('RES-PROVA-9', 6, 2, '2027-08-05', '2027-08-05', 2, 'web', 200);"),
          fes: F(WB("INSERT INTO Reserves (codi, codi_client, codi_hotel, data_entrada, data_sortida, nombre_adults, canal_reserva, import_habitacions) VALUES ('RES-PROVA-9', 6, 2, '2027-08-05', '2027-08-05', 2, 'web', 200);")),
          explica: 'Al Workbench l\'error surt al panell <b>Output</b>: <i>Error Code: 1644. La data de sortida…</i>' }
      ] },
    /* 29 */
    { id: 't29', titol: 'Errors amb número propi', icona: '#', xp: 55, resum: 'MYSQL_ERRNO i diverses validacions en un mateix trigger.',
      intro: 'Un programa pot distingir els errors pel número. <code>MYSQL_ERRNO</code> permet donar-ne un de propi a cada validació.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't29', [TRG_RES_BI]); lab.refresca(); },
          enunciat: 'Amplia <code>trg_reserves_bi</code> (el pots esborrar i tornar a crear): a més de les dates, ha de rebutjar les reserves amb menys d\'1 adult amb el missatge <i>Una reserva ha de tenir almenys un adult</i> i el número <b>5001</b>, i les que tinguin més de 4 infants amb el missatge <i>Massa infants</i> i el número <b>5002</b>.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_bi', 'Reserves', 'BEFORE', 'INSERT'); if (e) return e;
            return prova(st, [RES_NOVA('RES-PROVA-1').replace(', 2, \'web\'', ', 0, \'web\''), RES_NOVA('RES-PROVA-2', ['nombre_nens', '5']), "INSERT INTO Reserves (codi, codi_client, codi_hotel, data_entrada, data_sortida, nombre_adults, canal_reserva, import_habitacions) VALUES ('RES-PROVA-3', 6, 2, '2027-07-12', '2027-07-10', 2, 'web', 300)", RES_NOVA('RES-PROVA-4', ['nombre_nens', '4'])], r => {
              const [a, b, c, d] = r.map(errDe);
              if (!a || a.codi !== 5001) return ko('Una reserva amb 0 adults hauria de donar l\'error 5001 i dona ' + (a ? msgErr(a) : 'cap error') + '.');
              if (a.msg !== 'Una reserva ha de tenir almenys un adult') return ko('El missatge de l\'error 5001 és «' + a.msg + '».');
              if (!b || b.codi !== 5002 || b.msg !== 'Massa infants') return ko('Una reserva amb 5 infants hauria de donar l\'error 5002 (Massa infants) i dona ' + (b ? msgErr(b) : 'cap error') + '.');
              if (!c || c.codi !== 1644) return ko('La validació de les dates s\'ha de mantenir (error 1644).');
              if (d) return ko('Una reserva amb 4 infants és correcta, però dona ' + msgErr(d) + '.');
              return true;
            });
          },
          pista: '<code>SIGNAL SQLSTATE \'45000\' SET MESSAGE_TEXT = \'…\', MYSQL_ERRNO = 5001;</code> Cada validació, en un <code>IF</code> propi.',
          solucio: pre('DROP TRIGGER trg_reserves_bi;\n' + DL("CREATE TRIGGER trg_reserves_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NEW.data_sortida <= NEW.data_entrada THEN\n    SIGNAL SQLSTATE '45000'\n      SET MESSAGE_TEXT = 'La data de sortida ha de ser posterior a la d''entrada';\n  END IF;\n  IF NEW.nombre_adults < 1 THEN\n    SIGNAL SQLSTATE '45000'\n      SET MESSAGE_TEXT = 'Una reserva ha de tenir almenys un adult', MYSQL_ERRNO = 5001;\n  END IF;\n  IF NEW.nombre_nens > 4 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Massa infants', MYSQL_ERRNO = 5002;\n  END IF;\nEND")),
          fes: F(WB('DROP TRIGGER trg_reserves_bi;\n' + DL("CREATE TRIGGER trg_reserves_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NEW.data_sortida <= NEW.data_entrada THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La data de sortida ha de ser posterior a la d''entrada';\n  END IF;\n  IF NEW.nombre_adults < 1 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Una reserva ha de tenir almenys un adult', MYSQL_ERRNO = 5001;\n  END IF;\n  IF NEW.nombre_nens > 4 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Massa infants', MYSQL_ERRNO = 5002;\n  END IF;\nEND"))),
          explica: 'El primer <code>SIGNAL</code> que s\'executa atura el trigger: si una reserva té dues coses malament, només se n\'informa una.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Què fa <code>SIGNAL SQLSTATE \'01000\' SET MESSAGE_TEXT = \'Compte\';</code> dins d\'un trigger?',
          ops: ['No atura res: és un avís i la fila es desa', 'Atura l\'operació amb l\'error 1644 i el missatge', 'Retorna el missatge com un resultat de consulta', 'Desfà només la fila, però continua amb les altres'],
          pista: 'La classe 01 són avisos.',
          explica: 'Els SQLSTATE que comencen per <code>01</code> són avisos: no aturen res. Per rebutjar una fila cal un error, com el <code>45000</code>.' }
      ] },
    /* 30 */
    { id: 't30', titol: 'Missatges amb dades', icona: '💬', xp: 60, resum: 'Construeix el MESSAGE_TEXT en una variable amb CONCAT.',
      intro: 'Un missatge com <i>Massa infants</i> no diu quina reserva falla. Si es carreguen 200 reserves d\'un fitxer, cal saber-ho.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 0,
          enunciat: 'Per què no es pot escriure <code>SET MESSAGE_TEXT = CONCAT(\'Error a \', NEW.codi)</code>?',
          ops: ['MESSAGE_TEXT només admet un literal o una variable, no una expressió', 'Perquè CONCAT no es pot fer servir dins d\'un trigger', 'Perquè NEW no es pot llegir dins d\'un SIGNAL, només dins d\'un SET normal', 'Sí que es pot: és la forma recomanada'],
          pista: 'Recorda la teoria del 3.6.',
          explica: 'Cal construir el text abans: <code>SET v_missatge = CONCAT(…);</code> i després <code>SET MESSAGE_TEXT = v_missatge</code>.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_reserves_nens_bi</code> que rebutgi les reserves amb més de 4 infants amb un missatge com <i>Massa infants a la reserva RES-PROVA-3: 5 (màxim 4)</i>. Fes servir una variable <code>v_missatge VARCHAR(128)</code>.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_nens_bi', 'Reserves', 'BEFORE', 'INSERT'); if (e) return e;
            return prova(st, [RES_NOVA('RES-PROVA-3', ['nombre_nens', '5']), RES_NOVA('RES-PROVA-4', ['nombre_nens', '7']), RES_NOVA('RES-PROVA-5', ['nombre_nens', '4'])], r => {
              const [a, b, c] = r.map(errDe);
              if (!a) return ko('Una reserva amb 5 infants no ha donat cap error.');
              if (a.msg !== 'Massa infants a la reserva RES-PROVA-3: 5 (màxim 4)') return ko('El missatge per a RES-PROVA-3 amb 5 infants és «' + a.msg + '». Ha de ser: Massa infants a la reserva RES-PROVA-3: 5 (màxim 4)');
              if (!b || b.msg !== 'Massa infants a la reserva RES-PROVA-4: 7 (màxim 4)') return ko('El missatge ha de canviar amb el codi i el nombre d\'infants de cada reserva.');
              if (c) return ko('Una reserva amb 4 infants és correcta, però dona ' + msgErr(c) + '.');
              return true;
            });
          },
          pista: '<code>SET v_missatge = CONCAT(\'Massa infants a la reserva \', NEW.codi, \': \', NEW.nombre_nens, \' (màxim 4)\');</code>',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_nens_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  DECLARE v_missatge VARCHAR(128);\n  IF NEW.nombre_nens > 4 THEN\n    SET v_missatge = CONCAT('Massa infants a la reserva ', NEW.codi,\n                            ': ', NEW.nombre_nens, ' (màxim 4)');\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_missatge;\n  END IF;\nEND")),
          fes: F(WB(DL("CREATE TRIGGER trg_reserves_nens_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  DECLARE v_missatge VARCHAR(128);\n  IF NEW.nombre_nens > 4 THEN\n    SET v_missatge = CONCAT('Massa infants a la reserva ', NEW.codi, ': ', NEW.nombre_nens, ' (màxim 4)');\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_missatge;\n  END IF;\nEND"))),
          explica: 'El <code>MESSAGE_TEXT</code> pot tenir com a màxim 128 caràcters. Per això la variable és <code>VARCHAR(128)</code>.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Si <code>v_missatge</code> fos <code>VARCHAR(128)</code> i el <code>CONCAT</code> produís 140 caràcters, quin error veuria l\'usuari?',
          ops: ['ERROR 1406: Data too long for column \'v_missatge\'', 'ERROR 1644 amb el missatge tallat a 128 caràcters', 'ERROR 1648: Data too long for condition item MESSAGE_TEXT', 'Cap: el missatge s\'escurçaria i la fila es desaria'],
          pista: 'L\'error passa abans d\'arribar al SIGNAL.',
          explica: 'L\'assignació a la variable ja falla, amb l\'error 1406. Si la variable fos més llarga, el <code>SIGNAL</code> fallaria amb el 1648. En cap cas no arriba el teu missatge: compte amb els textos llargs.' }
      ] },
    /* 31 */
    { id: 't31', titol: 'Consultar altres taules', icona: '🏨', xp: 60, resum: 'SELECT … INTO per validar contra una altra taula.',
      intro: 'Aquí un trigger supera un <code>CHECK</code>: pot fer consultes. No es poden fer reserves en hotels que no estiguin actius (el 7 és en renovació i el 39, en manteniment).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_reserves_hotel_bi</code> que rebutgi les reserves d\'hotels amb un estat diferent d\'<code>actiu</code>. El missatge ha de dir l\'estat: <i>L\'hotel 7 no admet reserves (estat: renovació)</i>.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_hotel_bi', 'Reserves', 'BEFORE', 'INSERT'); if (e) return e;
            return prova(st, [RES_NOVA('RES-PROVA-1').replace(', 6, 2,', ', 6, 7,'), RES_NOVA('RES-PROVA-2').replace(', 6, 2,', ', 6, 39,'), RES_NOVA('RES-PROVA-3')], r => {
              const [a, b, c] = r.map(errDe);
              if (!a) return ko('Hem fet una reserva a l\'hotel 7 (renovació) i no ha donat cap error.');
              if (a.msg !== 'L\'hotel 7 no admet reserves (estat: renovació)') return ko('El missatge per a l\'hotel 7 és «' + a.msg + '».');
              if (!b || b.msg !== 'L\'hotel 39 no admet reserves (estat: manteniment)') return ko('Per a l\'hotel 39 el missatge hauria de ser: L\'hotel 39 no admet reserves (estat: manteniment).');
              if (c) return ko('Una reserva a l\'hotel 2 (actiu) dona ' + msgErr(c) + '.');
              return true;
            });
          },
          pista: '<code>DECLARE v_estat VARCHAR(20); … SELECT estat INTO v_estat FROM Hotels WHERE codi_hotel = NEW.codi_hotel;</code>',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_hotel_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  DECLARE v_estat VARCHAR(20);\n  DECLARE v_missatge VARCHAR(128);\n  SELECT estat INTO v_estat FROM Hotels WHERE codi_hotel = NEW.codi_hotel;\n  IF v_estat <> 'actiu' THEN\n    SET v_missatge = CONCAT('L''hotel ', NEW.codi_hotel, ' no admet reserves (estat: ', v_estat, ')');\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_missatge;\n  END IF;\nEND")),
          fes: F(WB(DL("CREATE TRIGGER trg_reserves_hotel_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  DECLARE v_estat VARCHAR(20);\n  DECLARE v_missatge VARCHAR(128);\n  SELECT estat INTO v_estat FROM Hotels WHERE codi_hotel = NEW.codi_hotel;\n  IF v_estat <> 'actiu' THEN\n    SET v_missatge = CONCAT('L''hotel ', NEW.codi_hotel, ' no admet reserves (estat: ', v_estat, ')');\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_missatge;\n  END IF;\nEND"))),
          explica: '<code>SELECT … INTO</code> desa el resultat d\'una consulta en variables. Si la consulta no retorna cap fila, la variable es queda com estava (aquí, NULL).' },
        { tipus: 'choice', pos: 1,
          enunciat: 'I si la reserva és d\'un hotel que no existeix (<code>codi_hotel = 999</code>)?',
          ops: ['L\'IF no entra (la comparació dona NULL) i la clau forana dona el 1452', 'El trigger dona l\'error amb estat NULL al missatge', 'SELECT … INTO dona l\'error 1172 perquè la consulta no retorna cap fila', 'La reserva es desa amb codi_hotel NULL'],
          pista: 'Sense files, v_estat continua sent NULL.',
          explica: 'La comparació amb NULL dona NULL i l\'<code>IF</code> no s\'executa. Després del trigger, la clau forana atura la reserva. Si volguessis un missatge propi, caldria <code>IF v_estat IS NULL OR v_estat &lt;&gt; \'actiu\'</code>.' }
      ] },
    /* 32 */
    { id: 't32', titol: 'Clients bloquejats', icona: '⛔', xp: 60, resum: 'Valida amb una consulta que retorna diversos valors.',
      intro: 'La cadena bloqueja alguns clients per impagament. Un client bloquejat no pot fer reserves noves.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't32', ["UPDATE Clients SET estat = 'bloquejat' WHERE codi_client IN (28, 38)"]); lab.refresca(); },
          enunciat: 'Crea <code>trg_reserves_client_bi</code> que rebutgi les reserves de clients bloquejats amb un missatge amb el nom complet: <i>El client Diogo Oliveira està bloquejat</i>. Obtén el nom i l\'estat amb un sol <code>SELECT … INTO</code> de dues variables.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_client_bi', 'Reserves', 'BEFORE', 'INSERT'); if (e) return e;
            return prova(st, [RES_NOVA('RES-PROVA-1').replace(', 6, 2,', ', 28, 2,'), RES_NOVA('RES-PROVA-2').replace(', 6, 2,', ', 38, 2,'), RES_NOVA('RES-PROVA-3')], r => {
              const [a, b, c] = r.map(errDe);
              if (!a || a.msg !== 'El client Diogo Oliveira està bloquejat') return ko('Una reserva del client 28 hauria de donar el missatge «El client Diogo Oliveira està bloquejat» i dona ' + (a ? '«' + a.msg + '»' : 'cap error') + '.');
              if (!b || b.msg !== 'El client Andrea Hernández Gil està bloquejat') return ko('Per al client 38 el missatge hauria de ser «El client Andrea Hernández Gil està bloquejat».');
              if (c) return ko('Un client actiu (6) no pot fer la reserva: ' + msgErr(c) + '.');
              return true;
            });
          },
          pista: '<code>SELECT CONCAT(nom, \' \', cognoms), estat INTO v_nom, v_estat FROM Clients WHERE codi_client = NEW.codi_client;</code>',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_client_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  DECLARE v_nom VARCHAR(250);\n  DECLARE v_estat VARCHAR(20);\n  DECLARE v_missatge VARCHAR(128);\n  SELECT CONCAT(nom, ' ', cognoms), estat INTO v_nom, v_estat\n  FROM Clients WHERE codi_client = NEW.codi_client;\n  IF v_estat = 'bloquejat' THEN\n    SET v_missatge = CONCAT('El client ', v_nom, ' està bloquejat');\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_missatge;\n  END IF;\nEND")),
          fes: F(WB(DL("CREATE TRIGGER trg_reserves_client_bi BEFORE INSERT ON Reserves\nFOR EACH ROW\nBEGIN\n  DECLARE v_nom VARCHAR(250);\n  DECLARE v_estat VARCHAR(20);\n  DECLARE v_missatge VARCHAR(128);\n  SELECT CONCAT(nom, ' ', cognoms), estat INTO v_nom, v_estat FROM Clients WHERE codi_client = NEW.codi_client;\n  IF v_estat = 'bloquejat' THEN\n    SET v_missatge = CONCAT('El client ', v_nom, ' està bloquejat');\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_missatge;\n  END IF;\nEND"))),
          explica: 'Un sol <code>SELECT … INTO</code> pot omplir diverses variables: tantes com columnes.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Què passaria si el <code>SELECT … INTO</code> retornés més d\'una fila (per exemple, si oblidessis el <code>WHERE</code>)?',
          ops: ['ERROR 1172: Result consisted of more than one row', 'Agafaria la primera fila i continuaria', 'Agafaria l\'última fila i continuaria normalment', 'Les variables quedarien a NULL i hi hauria un avís 1329'],
          pista: 'Una variable només pot tenir un valor.',
          explica: 'Amb més d\'una fila, <code>SELECT … INTO</code> dona l\'error 1172 i, com qualsevol error dins d\'un trigger, atura l\'operació.' }
      ] },
    /* 33 */
    { id: 't33', titol: 'Canvis d\'estat permesos', icona: '🚦', xp: 65, resum: 'Valida les transicions d\'estat d\'una reserva amb CASE.',
      intro: 'L\'estat d\'una reserva no pot canviar de qualsevol manera: una reserva cancel·lada ja no es pot reactivar, i només es pot fer check-out si abans s\'ha fet check-in.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_reserves_estat_bu</code> amb una sentència <code>CASE OLD.estat … END CASE</code> que rebutgi: (1) qualsevol canvi d\'estat d\'una reserva <code>cancelada</code> (<i>Una reserva cancel·lada no es pot modificar</i>) i (2) passar a <code>check_out</code> des d\'un estat que no sigui <code>check_in</code> (<i>Cal fer el check-in abans del check-out</i>). Si l\'estat no canvia, no ha de fer res.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_estat_bu', 'Reserves', 'BEFORE', 'UPDATE'); if (e) return e;
            if (!/\bEND\s+CASE\b/i.test(trig(st, 'trg_reserves_estat_bu').cos)) return ko('Fes servir la sentència CASE … END CASE.');
            return prova(st, ["UPDATE Reserves SET estat = 'confirmada' WHERE codi_reserva = 4897", "UPDATE Reserves SET estat = 'check_out' WHERE codi_reserva = 4088", "UPDATE Reserves SET estat = 'check_out' WHERE codi_reserva = 5492", "UPDATE Reserves SET estat = 'confirmada' WHERE codi_reserva = 5778", "UPDATE Reserves SET peticions_especials = 'Bressol' WHERE codi_reserva = 4897"], r => {
              const [a, b, c, d, f] = r.map(errDe);
              if (!a || a.msg !== 'Una reserva cancel·lada no es pot modificar') return ko('Reactivar una reserva cancel·lada (4897) hauria de donar «Una reserva cancel·lada no es pot modificar» i dona ' + (a ? '«' + a.msg + '»' : 'cap error') + '.');
              if (!b || b.msg !== 'Cal fer el check-in abans del check-out') return ko('Fer check-out d\'una reserva confirmada (4088) hauria de donar «Cal fer el check-in abans del check-out».');
              if (c) return ko('Fer check-out d\'una reserva en check_in (5492) és correcte, però dona ' + msgErr(c) + '.');
              if (d) return ko('Confirmar una reserva pendent (5778) és correcte, però dona ' + msgErr(d) + '.');
              if (f) return ko('Si l\'estat no canvia (només les peticions especials d\'una reserva cancel·lada), no ha de donar error: ' + msgErr(f) + '.');
              return true;
            });
          },
          pista: 'Envolta-ho tot amb <code>IF NOT (OLD.estat &lt;=&gt; NEW.estat) THEN … END IF;</code>. Dins: <code>CASE OLD.estat WHEN \'cancelada\' THEN … WHEN … ELSE BEGIN END; END CASE;</code> (un CASE sense ELSE dona error si cap WHEN coincideix).',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_estat_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.estat <=> NEW.estat) THEN\n    CASE\n      WHEN OLD.estat = 'cancelada' THEN\n        SIGNAL SQLSTATE '45000'\n          SET MESSAGE_TEXT = 'Una reserva cancel·lada no es pot modificar';\n      WHEN NEW.estat = 'check_out' AND OLD.estat <> 'check_in' THEN\n        SIGNAL SQLSTATE '45000'\n          SET MESSAGE_TEXT = 'Cal fer el check-in abans del check-out';\n      ELSE BEGIN END;\n    END CASE;\n  END IF;\nEND")),
          fes: F(WB(DL("CREATE TRIGGER trg_reserves_estat_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.estat <=> NEW.estat) THEN\n    CASE\n      WHEN OLD.estat = 'cancelada' THEN\n        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Una reserva cancel·lada no es pot modificar';\n      WHEN NEW.estat = 'check_out' AND OLD.estat <> 'check_in' THEN\n        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cal fer el check-in abans del check-out';\n      ELSE BEGIN END;\n    END CASE;\n  END IF;\nEND"))),
          explica: 'La sentència <code>CASE</code> sense cap <code>WHEN</code> que coincideixi i sense <code>ELSE</code> dona l\'error 1339 (<i>Case not found</i>). Per això cal un <code>ELSE</code>, encara que sigui buit.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Per què el trigger comença comprovant que l\'estat ha canviat?',
          ops: ['Perquè un BEFORE UPDATE s\'executa en tot UPDATE, encara que no toqui l\'estat', 'Perquè MySQL només executa el trigger si l\'estat ha canviat', 'Perquè sense aquesta comprovació prèvia no es pot llegir el valor d\'OLD.estat', 'Perquè el CASE no admet comparacions amb NEW'],
          pista: 'Pensa en un UPDATE que només canvia les peticions especials.',
          explica: 'Un BEFORE UPDATE s\'executa per a cada fila que l\'UPDATE toca, canviï el que canviï. Sense la comprovació, no es podria ni corregir una dada d\'una reserva cancel·lada.' }
      ] },
    /* 34 */
    { id: 't34', titol: 'Qui pot esborrar', icona: '🧹', xp: 60, resum: 'Un BEFORE DELETE que valida, i el «tot o res» en esborrats massius.',
      intro: 'Només es poden esborrar reserves pendents o cancel·lades. Les altres s\'han de cancel·lar, no esborrar.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_reserves_bd</code> que rebutgi l\'esborrat de les reserves que no estiguin en estat <code>pendent</code> o <code>cancelada</code>, amb un missatge com <i>No es pot esborrar la reserva RES-2026-001320 (confirmada)</i>.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_bd', 'Reserves', 'BEFORE', 'DELETE'); if (e) return e;
            return prova(st, ['DELETE FROM Reserves WHERE codi_reserva = 4088', 'DELETE FROM Reserves WHERE codi_reserva = 4897', 'SELECT COUNT(*) FROM Reserves WHERE codi_reserva IN (4088, 4897)'], r => {
              const [a, b] = r.map(errDe);
              if (!a || a.msg !== 'No es pot esborrar la reserva RES-2026-001320 (confirmada)') return ko('Esborrar la reserva 4088 (confirmada) hauria de donar «No es pot esborrar la reserva RES-2026-001320 (confirmada)» i dona ' + (a ? '«' + a.msg + '»' : 'cap error') + '.');
              if (b) return ko('Esborrar una reserva cancel·lada (4897) és correcte, però dona ' + msgErr(b) + '.');
              return fila(r[2])[0] === '1' ? true : ko('Després de les proves haurien de quedar 1 de les 2 reserves.');
            });
          },
          pista: '<code>IF OLD.estat NOT IN (\'pendent\', \'cancelada\') THEN … END IF;</code>',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_bd BEFORE DELETE ON Reserves\nFOR EACH ROW\nBEGIN\n  DECLARE v_missatge VARCHAR(128);\n  IF OLD.estat NOT IN ('pendent', 'cancelada') THEN\n    SET v_missatge = CONCAT('No es pot esborrar la reserva ', OLD.codi, ' (', OLD.estat, ')');\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_missatge;\n  END IF;\nEND")),
          fes: F(WB(DL("CREATE TRIGGER trg_reserves_bd BEFORE DELETE ON Reserves\nFOR EACH ROW\nBEGIN\n  DECLARE v_missatge VARCHAR(128);\n  IF OLD.estat NOT IN ('pendent', 'cancelada') THEN\n    SET v_missatge = CONCAT('No es pot esborrar la reserva ', OLD.codi, ' (', OLD.estat, ')');\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_missatge;\n  END IF;\nEND"))),
          explica: 'Validar un esborrat és feina d\'un BEFORE DELETE: s\'atura abans de tocar res.' },
        { tipus: 'lab',
          enunciat: 'Prova d\'esborrar totes les reserves de l\'hotel 3 amb un sol <code>DELETE</code> (n\'hi ha de pendents, de confirmades i en check-in). Després compta quantes en queden.',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && /^\s*DELETE\s+FROM\s+`?Reserves`?\s+WHERE\s+codi_hotel\s*=\s*3\s*$/i.test(x.sql));
            if (!e) return buit('Encara no has executat DELETE FROM Reserves WHERE codi_hotel = 3.');
            if (!e.err) return ko('El DELETE no ha fallat: revisa trg_reserves_bd.');
            if (!sqlFet(st, /COUNT\s*\(/i, x => /^\s*SELECT/i.test(x.sql) && /\bReserves\b/i.test(x.sql) && !x.err && x.n > e.n)) return buit('Compta les reserves que queden a l\'hotel 3.');
            return true;
          },
          pista: 'El primer error atura tota la sentència.',
          solucio: pre('DELETE FROM Reserves WHERE codi_hotel = 3;\n-- ERROR 1644 (45000): No es pot esborrar la reserva …\nSELECT COUNT(*) FROM Reserves WHERE codi_hotel = 3;'),
          fes: F(WB('DELETE FROM Reserves WHERE codi_hotel = 3;'), WB('SELECT COUNT(*) FROM Reserves WHERE codi_hotel = 3;')),
          explica: 'No se n\'esborra cap: ni la pendent. Si vols esborrar només les permeses, cal dir-ho al <code>WHERE</code> (<code>AND estat IN (\'pendent\', \'cancelada\')</code>).' }
      ] },
    /* 35 */
    { id: 't35', titol: 'Validar en modificar', icona: '✏', xp: 65, resum: 'La mateixa regla per a INSERT i UPDATE, i un tros de codi compartit.',
      intro: 'Si una regla es valida només en inserir, algú la pot trencar amb un <code>UPDATE</code>. Les dates d\'una reserva s\'han de validar en tots dos casos.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't35', [TRG_RES_BI]); lab.refresca(); },
          enunciat: 'Ja tens <code>trg_reserves_bi</code>. Crea <code>trg_reserves_dates_bu</code> perquè la mateixa regla de les dates es compleixi en modificar una reserva, però <b>només</b> si l\'UPDATE canvia alguna de les dues dates.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_dates_bu', 'Reserves', 'BEFORE', 'UPDATE'); if (e) return e;
            return prova(st, ["UPDATE Reserves SET data_sortida = data_entrada WHERE codi_reserva = 4088", "UPDATE Reserves SET data_sortida = DATE_ADD(data_entrada, INTERVAL 5 DAY) WHERE codi_reserva = 4088", "UPDATE Reserves SET data_entrada = '2026-12-10', data_sortida = '2026-12-01' WHERE codi_reserva = 4726"], r => {
              const [a, b, c] = r.map(errDe);
              if (!a || a.codi !== 1644) return ko('Posar la sortida el mateix dia que l\'entrada hauria de donar l\'error 1644 i dona ' + (a ? msgErr(a) : 'cap error') + '.');
              if (b) return ko('Allargar una reserva és correcte, però dona ' + msgErr(b) + '.');
              if (!c) return ko('Canviar les dues dates i deixar-les al revés no ha donat cap error.');
              return true;
            });
          },
          pista: '<code>IF (NEW.data_entrada &lt;&gt; OLD.data_entrada OR NEW.data_sortida &lt;&gt; OLD.data_sortida) AND NEW.data_sortida &lt;= NEW.data_entrada THEN …</code>',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_dates_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF (NEW.data_entrada <> OLD.data_entrada OR NEW.data_sortida <> OLD.data_sortida)\n     AND NEW.data_sortida <= NEW.data_entrada THEN\n    SIGNAL SQLSTATE '45000'\n      SET MESSAGE_TEXT = 'La data de sortida ha de ser posterior a la d''entrada';\n  END IF;\nEND")),
          fes: F(WB(DL("CREATE TRIGGER trg_reserves_dates_bu BEFORE UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF (NEW.data_entrada <> OLD.data_entrada OR NEW.data_sortida <> OLD.data_sortida) AND NEW.data_sortida <= NEW.data_entrada THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La data de sortida ha de ser posterior a la d''entrada';\n  END IF;\nEND"))),
          explica: 'Les dates no poden ser NULL (són NOT NULL), per això aquí <code>&lt;&gt;</code> és suficient. A l\'apartat 4 veuràs com posar la validació en un procediment i cridar-lo des dels dos triggers.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què és millor no validar sempre, sinó només si canvien les dates?',
          ops: ['Perquè dades antigues incorrectes no impedirien altres canvis de la reserva', 'Perquè MySQL no deixa llegir les dates en un BEFORE UPDATE', 'Perquè un UPDATE que no canvia les dates no arriba a activar mai cap trigger', 'Perquè la validació només es pot fer una vegada per fila'],
          pista: 'Imagina una reserva antiga que ja té les dates malament.',
          explica: 'Si ja hi ha dades antigues que no compleixen la regla, validar-les sempre faria impossible, per exemple, cancel·lar-les. Validar només el que canvia és més segur.' }
      ] },

    /* ===================== Bloc 6 · Auditoria i dades calculades (3.7) ===================== */
    /* 36 */
    { id: 't36', titol: 'Auditar els canvis importants', icona: '🕵', xp: 65, resum: 'Un AFTER UPDATE que deixa constància a Auditoria amb JSON_OBJECT.',
      intro: 'La taula <code>Auditoria</code> (buida) té les columnes <code>taula</code>, <code>operacio</code>, <code>codi_registre</code>, <code>valors_anteriors</code> i <code>valors_nous</code> (text JSON vàlid), <code>usuari</code> i <code>data_operacio</code> (s\'omple sola).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_reserves_auditoria</code>: quan un <code>UPDATE</code> canviï l\'<code>estat</code> o l\'<code>import_final</code> d\'una reserva (també des de NULL o cap a NULL), ha d\'afegir una fila a <code>Auditoria</code> amb taula <code>Reserves</code>, operació <code>UPDATE</code>, el codi de la reserva, un JSON amb l\'estat i l\'import d\'abans, un altre amb els de després i l\'usuari connectat. Altres canvis no s\'han d\'auditar.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_auditoria', 'Reserves', 'AFTER', 'UPDATE'); if (e) return e;
            return prova(st, ["UPDATE Reserves SET estat = 'cancelada' WHERE codi_reserva = 4088", "UPDATE Reserves SET peticions_especials = 'Planta alta' WHERE codi_reserva = 4088", 'UPDATE Reserves SET import_final = NULL WHERE codi_reserva = 4726', 'SELECT taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari FROM Auditoria ORDER BY codi_auditoria'], r => {
              const err = r.find(errDe); if (err) return ko('En provar-lo falla: ' + msgErr(err.err));
              const f = r[3].rows;
              if (f.length !== 2) return ko('Hem fet un canvi d\'estat, un canvi de peticions especials i un canvi d\'import (a NULL): hi hauria d\'haver 2 files a Auditoria i n\'hi ha ' + f.length + '.');
              const [a, b] = f;
              if (a[0] !== 'Reserves' || a[1] !== 'UPDATE' || a[2] !== '4088') return ko('La primera fila d\'auditoria és ' + a.slice(0, 3).join(', ') + ' i hauria de ser Reserves, UPDATE, 4088.');
              if (!/"estat": "confirmada"/.test(a[3]) || !/"estat": "cancelada"/.test(a[4])) return ko('Els JSON han de tenir l\'estat d\'abans i el de després: ' + vs(a[3]) + ' / ' + a[4]);
              if (!/"import_final"/.test(a[3])) return ko('Els JSON han de portar també import_final.');
              if (!a[5] || !/@/.test(a[5])) return ko('Falta l\'usuari (USER()).');
              if (b[2] !== '4726' || !/"import_final": null/.test(b[4])) return ko('El canvi d\'import a NULL de la reserva 4726 s\'havia d\'auditar (fes servir <=>).');
              return true;
            });
          },
          pista: '<code>IF NOT (OLD.estat &lt;=&gt; NEW.estat) OR NOT (OLD.import_final &lt;=&gt; NEW.import_final) THEN INSERT INTO Auditoria (…) VALUES (\'Reserves\', \'UPDATE\', NEW.codi_reserva, JSON_OBJECT(\'estat\', OLD.estat, \'import_final\', OLD.import_final), JSON_OBJECT(…), USER()); END IF;</code>',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_auditoria AFTER UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.estat <=> NEW.estat) OR NOT (OLD.import_final <=> NEW.import_final) THEN\n    INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari)\n    VALUES ('Reserves', 'UPDATE', NEW.codi_reserva,\n            JSON_OBJECT('estat', OLD.estat, 'import_final', OLD.import_final),\n            JSON_OBJECT('estat', NEW.estat, 'import_final', NEW.import_final),\n            USER());\n  END IF;\nEND")),
          fes: F(WB(DL("CREATE TRIGGER trg_reserves_auditoria AFTER UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.estat <=> NEW.estat) OR NOT (OLD.import_final <=> NEW.import_final) THEN\n    INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari)\n    VALUES ('Reserves', 'UPDATE', NEW.codi_reserva, JSON_OBJECT('estat', OLD.estat, 'import_final', OLD.import_final), JSON_OBJECT('estat', NEW.estat, 'import_final', NEW.import_final), USER());\n  END IF;\nEND"))),
          explica: 'El filtre evita que l\'auditoria s\'ompli de canvis irrellevants. <code>JSON_OBJECT</code> construeix un JSON vàlid encara que els valors tinguin cometes o siguin NULL.' },
        { tipus: 'lab',
          enunciat: 'Cancel·la la reserva <code>RES-2026-001958</code> i consulta l\'última fila d\'<code>Auditoria</code>.',
          comprova(st) {
            if (val(st, "SELECT estat FROM Reserves WHERE codi = 'RES-2026-001958'") !== 'cancelada') return buit('La reserva RES-2026-001958 encara no està cancel·lada.');
            if (+val(st, "SELECT COUNT(*) FROM Auditoria WHERE codi_registre = 4726") < 1) return ko('No s\'ha auditat la cancel·lació. Revisa trg_reserves_auditoria.');
            if (!sqlFet(st, /\bAuditoria\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err)) return buit('Consulta Auditoria.');
            return true;
          },
          pista: '<code>SELECT * FROM Auditoria ORDER BY codi_auditoria DESC LIMIT 1;</code>',
          solucio: pre("UPDATE Reserves SET estat = 'cancelada' WHERE codi = 'RES-2026-001958';\nSELECT * FROM Auditoria ORDER BY codi_auditoria DESC LIMIT 1;"),
          fes: F(WB("UPDATE Reserves SET estat = 'cancelada' WHERE codi = 'RES-2026-001958';\nSELECT * FROM Auditoria ORDER BY codi_auditoria DESC LIMIT 1;")),
          explica: 'Cap canvi a Reserves pot escapar-se de l\'auditoria, el faci qui el faci i des d\'on el faci (tret dels casos del bloc 7).' }
      ] },
    /* 37 */
    { id: 't37', titol: 'Qui ha fet el canvi?', icona: '👤', xp: 65, resum: 'USER() o CURRENT_USER() dins d\'un trigger, amb un usuari sense permisos sobre Auditoria.',
      intro: 'Un trigger s\'executa amb els permisos del seu <code>DEFINER</code>. Dins del trigger, <code>CURRENT_USER()</code> és aquest propietari; <code>USER()</code> és qui s\'ha connectat.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't37', ["CREATE TRIGGER trg_reserves_auditoria AFTER UPDATE ON Reserves FOR EACH ROW BEGIN IF NOT (OLD.estat <=> NEW.estat) THEN INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari) VALUES ('Reserves', 'UPDATE', NEW.codi_reserva, JSON_OBJECT('estat', OLD.estat), JSON_OBJECT('estat', NEW.estat), CURRENT_USER()); END IF; END"]); lab.refresca(); },
          enunciat: 'Com a <code>root</code>, crea l\'usuari <code>\'recepcio\'@\'%\'</code> amb la contrasenya <code>Recepcio2027!</code> i dona-li <b>només</b> <code>SELECT</code> i <code>UPDATE</code> sobre <code>cadena.Reserves</code>.',
          comprova(st) {
            const U = st.users.recepcio; if (!U || !U.creat) return buit('Encara no existeix l\'usuari recepcio.');
            if (U.pass !== 'Recepcio2027!') return ko('La contrasenya no és Recepcio2027!.');
            const g = U.grants || [];
            if (g.some(x => x.db === '*' || x.obj === '*' || low(x.obj) !== 'reserves')) return ko('recepcio només ha de tenir permisos sobre cadena.Reserves.');
            const p = g.flatMap(x => x.privs);
            if (!p.includes('SELECT') || !p.includes('UPDATE')) return buit('Falten els permisos SELECT i UPDATE sobre cadena.Reserves.');
            if (p.some(x => x !== 'SELECT' && x !== 'UPDATE')) return ko('Només SELECT i UPDATE.');
            return true;
          },
          pista: '<code>CREATE USER \'recepcio\'@\'%\' IDENTIFIED BY \'Recepcio2027!\';</code> i <code>GRANT SELECT, UPDATE ON cadena.Reserves TO \'recepcio\'@\'%\';</code>',
          solucio: pre("mysql -u root -p cadena\nCREATE USER 'recepcio'@'%' IDENTIFIED BY 'Recepcio2027!';\nGRANT SELECT, UPDATE ON cadena.Reserves TO 'recepcio'@'%';"),
          fes: F(ROOTM, T("CREATE USER 'recepcio'@'%' IDENTIFIED BY 'Recepcio2027!';"), T("GRANT SELECT, UPDATE ON cadena.Reserves TO 'recepcio'@'%';")),
          explica: 'recepcio no té cap permís sobre <code>Auditoria</code>.' },
        { tipus: 'lab',
          enunciat: 'Surt, entra com a <code>recepcio</code> i confirma la reserva pendent <code>5778</code> (<code>estat = \'confirmada\'</code>). Després, com a root, mira què s\'ha desat a la columna <code>usuari</code> d\'Auditoria.',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && x.usuari === 'recepcio' && /^\s*UPDATE\s+`?Reserves`?/i.test(x.sql) && !x.err);
            if (!e) return buit('Encara no has fet cap UPDATE de Reserves com a recepcio.');
            if (!sqlFet(st, /\bAuditoria\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err && x.usuari === 'root' && x.n > e.n)) return buit('Ara, com a root, consulta Auditoria.');
            return true;
          },
          pista: '<code>exit</code>, <code>mysql -u recepcio -p cadena</code>, l\'UPDATE, <code>exit</code> i <code>mysql -u root -p cadena</code>.',
          solucio: pre("exit\nmysql -u recepcio -p cadena\nUPDATE Reserves SET estat = 'confirmada' WHERE codi_reserva = 5778;\nexit\nmysql -u root -p cadena\nSELECT codi_registre, usuari FROM Auditoria;"),
          fes: F(SURT, T('mysql -u recepcio -p cadena', 'Recepcio2027!'), T("UPDATE Reserves SET estat = 'confirmada' WHERE codi_reserva = 5778;"), T('exit'), ROOTM, T('SELECT codi_registre, usuari FROM Auditoria;')),
          explica: 'recepcio no podia escriure a Auditoria, però el trigger sí: s\'executa amb els permisos del seu DEFINER (root). I l\'usuari desat és… root, perquè el trigger fa servir <code>CURRENT_USER()</code>.' },
        { tipus: 'lab',
          enunciat: 'Corregeix <code>trg_reserves_auditoria</code> perquè desi qui s\'ha connectat de veritat (no el propietari del trigger), i comprova-ho repetint el canvi com a recepcio amb la reserva pendent <code>5864</code>.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_auditoria', 'Reserves', 'AFTER', 'UPDATE'); if (e) return e;
            if (/CURRENT_USER/i.test(trig(st, 'trg_reserves_auditoria').cos)) return buit('El trigger encara fa servir CURRENT_USER().');
            const u = val(st, 'SELECT usuari FROM Auditoria WHERE codi_registre = 5864 ORDER BY codi_auditoria DESC LIMIT 1');
            if (u === undefined) return buit('Ara, com a recepcio, canvia l\'estat de la reserva 5864.');
            return /^recepcio@/.test(u) ? true : ko('L\'última auditoria de la reserva 5864 té l\'usuari «' + u + '».');
          },
          pista: 'Esborra el trigger i torna\'l a crear amb <code>USER()</code> en lloc de <code>CURRENT_USER()</code> (ho has de fer com a root).',
          solucio: pre('-- com a root\nDROP TRIGGER trg_reserves_auditoria;\n' + DL("CREATE TRIGGER trg_reserves_auditoria AFTER UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.estat <=> NEW.estat) THEN\n    INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari)\n    VALUES ('Reserves', 'UPDATE', NEW.codi_reserva, JSON_OBJECT('estat', OLD.estat),\n            JSON_OBJECT('estat', NEW.estat), USER());\n  END IF;\nEND") + "\nexit\n-- com a recepcio\nmysql -u recepcio -p cadena\nUPDATE Reserves SET estat = 'confirmada' WHERE codi_reserva = 5864;"),
          fes: F(...TS('DROP TRIGGER trg_reserves_auditoria;\n' + DL("CREATE TRIGGER trg_reserves_auditoria AFTER UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.estat <=> NEW.estat) THEN\n    INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari)\n    VALUES ('Reserves', 'UPDATE', NEW.codi_reserva, JSON_OBJECT('estat', OLD.estat), JSON_OBJECT('estat', NEW.estat), USER());\n  END IF;\nEND")), T('exit'), T('mysql -u recepcio -p cadena', 'Recepcio2027!'), T("UPDATE Reserves SET estat = 'confirmada' WHERE codi_reserva = 5864;"), T('exit')),
          explica: 'Amb <code>USER()</code> queda <code>recepcio@…</code> (l\'usuari i l\'ordinador des d\'on s\'ha connectat). Per auditar, sempre <code>USER()</code>.' }
      ] },
    /* 38 */
    { id: 't38', titol: 'Altes i baixes', icona: '📋', xp: 65, resum: 'Audita les insercions i els esborrats de clients amb la fila sencera.',
      intro: 'De les altes i baixes de clients també en volem rastre: a les altes no hi ha valors anteriors, i a les baixes no n\'hi ha de nous.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_clients_ai_aud</code> i <code>trg_clients_ad_aud</code> que afegeixin a <code>Auditoria</code> una fila per a cada client nou (operació <code>INSERT</code>, <code>valors_anteriors</code> NULL i un JSON amb <code>nom</code>, <code>cognoms</code> i <code>email</code> a <code>valors_nous</code>) i per a cada client esborrat (operació <code>DELETE</code>, el JSON a <code>valors_anteriors</code> i <code>valors_nous</code> NULL). Usuari: <code>USER()</code>.',
          comprova(st) {
            let e = exigeix(st, 'trg_clients_ai_aud', 'Clients', 'AFTER', 'INSERT'); if (e) return e;
            e = exigeix(st, 'trg_clients_ad_aud', 'Clients', 'AFTER', 'DELETE'); if (e) return e;
            return prova(st, [NOU_CLIENT('alta@exemple.cat'), "DELETE FROM Clients WHERE email = 'alta@exemple.cat'", "SELECT operacio, codi_registre, valors_anteriors, valors_nous, usuari FROM Auditoria WHERE taula = 'Clients' ORDER BY codi_auditoria"], r => {
              const err = r.find(errDe); if (err) return ko('En provar-los falla: ' + msgErr(err.err));
              const f = r[2].rows;
              if (f.length !== 2) return ko('Una alta i una baixa haurien de deixar 2 files a Auditoria amb taula = \'Clients\', i n\'hi ha ' + f.length + '.');
              const [a, b] = f;
              if (a[0] !== 'INSERT' || a[2] !== null || !/"email": "alta@exemple.cat"/.test(a[3] || '')) return ko('La fila de l\'alta hauria de ser INSERT, amb valors_anteriors NULL i el JSON a valors_nous. Hi ha: ' + a.slice(0, 4).join(' | '));
              if (b[0] !== 'DELETE' || b[3] !== null || !/"nom": "Prova"/.test(b[2] || '')) return ko('La fila de la baixa hauria de ser DELETE, amb el JSON a valors_anteriors i valors_nous NULL.');
              if (a[1] !== b[1] || a[1] === '0') return ko('codi_registre ha de ser el codi del client (el mateix a l\'alta i a la baixa).');
              return true;
            });
          },
          pista: 'L\'alta fa servir <code>NEW</code> i la baixa <code>OLD</code>. <code>JSON_OBJECT(\'nom\', NEW.nom, \'cognoms\', NEW.cognoms, \'email\', NEW.email)</code>.',
          solucio: pre("CREATE TRIGGER trg_clients_ai_aud AFTER INSERT ON Clients\nFOR EACH ROW\nINSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari)\nVALUES ('Clients', 'INSERT', NEW.codi_client, NULL,\n        JSON_OBJECT('nom', NEW.nom, 'cognoms', NEW.cognoms, 'email', NEW.email), USER());\n\nCREATE TRIGGER trg_clients_ad_aud AFTER DELETE ON Clients\nFOR EACH ROW\nINSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari)\nVALUES ('Clients', 'DELETE', OLD.codi_client,\n        JSON_OBJECT('nom', OLD.nom, 'cognoms', OLD.cognoms, 'email', OLD.email), NULL, USER());"),
          fes: F(WB("CREATE TRIGGER trg_clients_ai_aud AFTER INSERT ON Clients FOR EACH ROW INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari) VALUES ('Clients', 'INSERT', NEW.codi_client, NULL, JSON_OBJECT('nom', NEW.nom, 'cognoms', NEW.cognoms, 'email', NEW.email), USER());\nCREATE TRIGGER trg_clients_ad_aud AFTER DELETE ON Clients FOR EACH ROW INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari) VALUES ('Clients', 'DELETE', OLD.codi_client, JSON_OBJECT('nom', OLD.nom, 'cognoms', OLD.cognoms, 'email', OLD.email), NULL, USER());")),
          explica: 'La restricció <code>CHECK (json_valid(…))</code> d\'Auditoria accepta NULL (un CHECK que dona NULL no falla).' },
        { tipus: 'number',
          enunciat: 'Executa <code>INSERT INTO Clients (tipus, nom, email) SELECT \'particular\', nom, CONCAT(LOWER(REPLACE(nom, \' \', \'.\')), \'@hotels.cat\') FROM Hotels WHERE ciutat = \'Sóller\';</code>. Quantes files noves té <code>Auditoria</code>?',
          ok: 2, unitat: 'files',
          pista: 'Quants hotels hi ha a Sóller?',
          explica: 'Un trigger de fila: una fila d\'auditoria per client inserit.' }
      ] },
    /* 39 */
    { id: 't39', titol: 'Històric de preus', icona: '📈', xp: 65, resum: 'Una taula d\'historial alimentada per un trigger.',
      intro: 'Comptabilitat vol saber com han canviat els preus dels serveis al llarg del temps.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea la taula <code>Historic_Preus</code> (<code>codi INT AUTO_INCREMENT PRIMARY KEY</code>, <code>codi_servei INT NOT NULL</code>, <code>preu_anterior DECIMAL(8,2)</code>, <code>preu_nou DECIMAL(8,2)</code>, <code>usuari VARCHAR(100)</code>, <code>data_canvi DATETIME</code>) i el trigger <code>trg_serveis_preu_au</code> que hi afegeixi una fila cada vegada que el preu d\'un servei canviï de veritat.',
          comprova(st) {
            if (!X()._.resolTaula(db0(st), 'Historic_Preus')) return buit('Encara no existeix la taula Historic_Preus.');
            const e = exigeix(st, 'trg_serveis_preu_au', 'Serveis', 'AFTER', 'UPDATE'); if (e) return e;
            return prova(st, ['UPDATE Serveis SET preu = 17.50 WHERE codi_servei = 2', "UPDATE Serveis SET nom = 'Esmorzar bufet complet' WHERE codi_servei = 2", 'UPDATE Serveis SET preu = preu * 1.10 WHERE codi_servei IN (7, 12)', 'SELECT codi_servei, preu_anterior, preu_nou FROM Historic_Preus ORDER BY codi'], r => {
              const err = r.find(errDe); if (err) return ko('En provar-lo falla: ' + msgErr(err.err));
              const f = r[3].rows;
              if (f.length !== 3) return ko('Hem fet 3 canvis de preu i un canvi de nom: hi hauria d\'haver 3 files a l\'historial i n\'hi ha ' + f.length + '.');
              if (f[0][1] !== '16.00' || f[0][2] !== '17.50') return ko('El primer canvi (servei 2) hauria de ser de 16.00 a 17.50, i és de ' + f[0][1] + ' a ' + f[0][2] + '.');
              return true;
            });
          },
          pista: 'AFTER UPDATE, amb <code>IF NOT (OLD.preu &lt;=&gt; NEW.preu) THEN INSERT INTO Historic_Preus (codi_servei, preu_anterior, preu_nou, usuari, data_canvi) VALUES (…); END IF;</code>',
          solucio: pre('CREATE TABLE Historic_Preus (\n  codi INT AUTO_INCREMENT PRIMARY KEY,\n  codi_servei INT NOT NULL,\n  preu_anterior DECIMAL(8,2),\n  preu_nou DECIMAL(8,2),\n  usuari VARCHAR(100),\n  data_canvi DATETIME\n);\n' + DL('CREATE TRIGGER trg_serveis_preu_au AFTER UPDATE ON Serveis\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.preu <=> NEW.preu) THEN\n    INSERT INTO Historic_Preus (codi_servei, preu_anterior, preu_nou, usuari, data_canvi)\n    VALUES (NEW.codi_servei, OLD.preu, NEW.preu, USER(), NOW());\n  END IF;\nEND')),
          fes: F(WB('CREATE TABLE Historic_Preus (codi INT AUTO_INCREMENT PRIMARY KEY, codi_servei INT NOT NULL, preu_anterior DECIMAL(8,2), preu_nou DECIMAL(8,2), usuari VARCHAR(100), data_canvi DATETIME);\n' + DL('CREATE TRIGGER trg_serveis_preu_au AFTER UPDATE ON Serveis\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.preu <=> NEW.preu) THEN\n    INSERT INTO Historic_Preus (codi_servei, preu_anterior, preu_nou, usuari, data_canvi) VALUES (NEW.codi_servei, OLD.preu, NEW.preu, USER(), NOW());\n  END IF;\nEND'))),
          explica: 'Un historial permet respondre preguntes com «quant costava l\'esmorzar el desembre passat?», que la taula Serveis sola no pot respondre.' },
        { tipus: 'lab',
          enunciat: 'Puja un 3 % el preu de tots els serveis de la categoria <code>Transport</code> (arrodonit a 2 decimals) i compta quantes files noves té l\'historial.',
          comprova(st) {
            const n = +val(st, 'SELECT COUNT(*) FROM Historic_Preus');
            if (!n) return buit('L\'historial encara és buit.');
            const t = +val(st, "SELECT COUNT(*) FROM Serveis WHERE categoria = 'Transport' AND preu > 0");
            if (+val(st, "SELECT COUNT(*) FROM Historic_Preus h JOIN Serveis s USING (codi_servei) WHERE s.categoria = 'Transport'") < t) return ko('Hi hauria d\'haver un canvi a l\'historial per a cada servei de transport (' + t + ').');
            if (!sqlFet(st, /\bHistoric_Preus\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err)) return buit('Compta les files de Historic_Preus.');
            return true;
          },
          pista: '<code>UPDATE Serveis SET preu = ROUND(preu * 1.03, 2) WHERE categoria = \'Transport\';</code> (al Workbench, si dona l\'error 1175, fes-ho al terminal o afegeix <code>AND codi_servei &gt; 0</code>).',
          solucio: pre("UPDATE Serveis SET preu = ROUND(preu * 1.03, 2)\nWHERE categoria = 'Transport' AND codi_servei > 0;\nSELECT COUNT(*) FROM Historic_Preus;"),
          fes: F(WB("UPDATE Serveis SET preu = ROUND(preu * 1.03, 2) WHERE categoria = 'Transport' AND codi_servei > 0;\nSELECT COUNT(*) FROM Historic_Preus;")),
          explica: 'Un sol UPDATE, una fila d\'historial per servei. Els serveis de preu 0 no canvien i no es registren.' }
      ] },
    /* 40 */
    { id: 't40', titol: 'Un comptador que quadra', icona: '🧮', xp: 70, resum: 'Mantén nombre_ressenyes amb els triggers d\'INSERT, DELETE i UPDATE.',
      intro: 'Un valor derivat s\'ha de mantenir per <b>tots</b> els camins pels quals pot canviar. Si en falta un, el total es desquadra sense que ningú se n\'adoni.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 2,
          enunciat: 'Quins triggers calen com a mínim per mantenir <code>Hotels.nombre_ressenyes</code>?',
          ops: ['AFTER INSERT, AFTER DELETE i AFTER UPDATE (per si canvia l\'hotel)', 'Només AFTER INSERT, perquè les ressenyes no s\'esborren mai', 'Només BEFORE INSERT, perquè compti abans de desar la fila', 'AFTER DELETE i BEFORE UPDATE, perquè els INSERT ja els compta l\'hotel'],
          pista: 'Una ressenya pot aparèixer, desaparèixer o canviar d\'hotel.',
          explica: 'Inserir suma, esborrar resta, i canviar l\'hotel resta a un i suma a l\'altre.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't40', ['CREATE TRIGGER trg_ressenyes_ai AFTER INSERT ON Ressenyes FOR EACH ROW UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1 WHERE codi_hotel = NEW.codi_hotel']); lab.refresca(); },
          enunciat: 'Ja tens <code>trg_ressenyes_ai</code>. Crea <code>trg_ressenyes_ad</code> i <code>trg_ressenyes_au</code> perquè el comptador sigui correcte també quan s\'esborra una ressenya i quan una ressenya canvia d\'hotel.',
          comprova(st) {
            let e = exigeix(st, 'trg_ressenyes_ad', 'Ressenyes', 'AFTER', 'DELETE'); if (e) return e;
            e = exigeix(st, 'trg_ressenyes_au', 'Ressenyes', 'AFTER', 'UPDATE'); if (e) return e;
            const quadra = "SELECT COUNT(*) FROM Hotels h WHERE h.nombre_ressenyes <> (SELECT COUNT(*) FROM Ressenyes x WHERE x.codi_hotel = h.codi_hotel)";
            return prova(st, ['DELETE FROM Ressenyes WHERE codi_ressenya = 1207', 'UPDATE Ressenyes SET codi_hotel = 37 WHERE codi_hotel = 40', 'UPDATE Ressenyes SET valoracio = 5 WHERE codi_hotel = 9', "INSERT INTO Ressenyes (codi_client, codi_hotel, valoracio, titol) VALUES (6, 8, 4, 'Bé')", quadra], r => {
              const err = r.find(errDe); if (err) return ko('En provar-los falla: ' + msgErr(err.err));
              const n = fila(r[4])[0];
              return n === '0' ? true : ko('Després d\'esborrar una ressenya, moure les de l\'hotel 40 al 37, canviar valoracions i inserir-ne una, hi ha ' + n + ' hotels amb el comptador desquadrat.');
            });
          },
          pista: 'A l\'AFTER UPDATE, només si <code>OLD.codi_hotel &lt;&gt; NEW.codi_hotel</code>: resta 1 a <code>OLD.codi_hotel</code> i suma 1 a <code>NEW.codi_hotel</code>.',
          solucio: pre('CREATE TRIGGER trg_ressenyes_ad AFTER DELETE ON Ressenyes\nFOR EACH ROW\nUPDATE Hotels SET nombre_ressenyes = nombre_ressenyes - 1\nWHERE codi_hotel = OLD.codi_hotel;\n\n' + DL('CREATE TRIGGER trg_ressenyes_au AFTER UPDATE ON Ressenyes\nFOR EACH ROW\nBEGIN\n  IF OLD.codi_hotel <> NEW.codi_hotel THEN\n    UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes - 1 WHERE codi_hotel = OLD.codi_hotel;\n    UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1 WHERE codi_hotel = NEW.codi_hotel;\n  END IF;\nEND')),
          fes: F(WB('CREATE TRIGGER trg_ressenyes_ad AFTER DELETE ON Ressenyes FOR EACH ROW UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes - 1 WHERE codi_hotel = OLD.codi_hotel;\n' + DL('CREATE TRIGGER trg_ressenyes_au AFTER UPDATE ON Ressenyes\nFOR EACH ROW\nBEGIN\n  IF OLD.codi_hotel <> NEW.codi_hotel THEN\n    UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes - 1 WHERE codi_hotel = OLD.codi_hotel;\n    UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1 WHERE codi_hotel = NEW.codi_hotel;\n  END IF;\nEND'))),
          explica: 'La consulta de comprovació (comptador diferent del recompte real) és una bona eina per detectar desquadres: val la pena guardar-la.' }
      ] },
    /* 41 */
    { id: 't41', titol: 'La mitjana de valoracions', icona: '⭐', xp: 75, resum: 'Recalcula una mitjana amb una consulta dins del trigger.',
      intro: 'Una mitjana no es pot actualitzar sumant i restant: cal recalcular-la. <code>Hotels.valoracio_mitjana</code> és <code>DECIMAL(3,2)</code> i val 0 si l\'hotel no té ressenyes.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_ressenyes_mitjana_ai</code>, <code>trg_ressenyes_mitjana_ad</code> i <code>trg_ressenyes_mitjana_au</code> que recalculin <code>valoracio_mitjana</code> de l\'hotel afectat (amb <code>ROUND(AVG(valoracio), 2)</code>, o 0 si no en té cap). A l\'UPDATE, si canvia l\'hotel, cal recalcular els dos.',
          comprova(st) {
            for (const [n, ev] of [['trg_ressenyes_mitjana_ai', 'INSERT'], ['trg_ressenyes_mitjana_ad', 'DELETE'], ['trg_ressenyes_mitjana_au', 'UPDATE']]) { const e = exigeix(st, n, 'Ressenyes', 'AFTER', ev); if (e) return e; }
            const quadra = "SELECT COUNT(*) FROM Hotels h WHERE h.valoracio_mitjana <> IFNULL((SELECT ROUND(AVG(valoracio), 2) FROM Ressenyes x WHERE x.codi_hotel = h.codi_hotel), 0)";
            return prova(st, ["INSERT INTO Ressenyes (codi_client, codi_hotel, valoracio, titol) VALUES (6, 37, 1, 'Malament')", 'UPDATE Ressenyes SET valoracio = 1 WHERE codi_hotel = 8', 'DELETE FROM Ressenyes WHERE codi_hotel = 3 AND verificada = 0', 'UPDATE Ressenyes SET codi_hotel = 2 WHERE codi_hotel = 40', 'SELECT valoracio_mitjana FROM Hotels WHERE codi_hotel = 40', quadra], r => {
              const err = r.find(errDe); if (err) return ko('En provar-los falla: ' + msgErr(err.err));
              if (fila(r[4])[0] !== '0.00') return ko('Hem mogut totes les ressenyes de l\'hotel 40 a un altre: la seva mitjana hauria de ser 0.00 i és ' + fila(r[4])[0] + '.');
              const n = fila(r[5])[0];
              return n === '0' ? true : ko('Després de les proves hi ha ' + n + ' hotels amb la mitjana desquadrada.');
            });
          },
          pista: '<code>UPDATE Hotels SET valoracio_mitjana = (SELECT IFNULL(ROUND(AVG(valoracio), 2), 0) FROM Ressenyes WHERE codi_hotel = NEW.codi_hotel) WHERE codi_hotel = NEW.codi_hotel;</code>',
          solucio: pre("CREATE TRIGGER trg_ressenyes_mitjana_ai AFTER INSERT ON Ressenyes\nFOR EACH ROW\nUPDATE Hotels\nSET valoracio_mitjana = (SELECT IFNULL(ROUND(AVG(valoracio), 2), 0)\n                         FROM Ressenyes WHERE codi_hotel = NEW.codi_hotel)\nWHERE codi_hotel = NEW.codi_hotel;\n\nCREATE TRIGGER trg_ressenyes_mitjana_ad AFTER DELETE ON Ressenyes\nFOR EACH ROW\nUPDATE Hotels\nSET valoracio_mitjana = (SELECT IFNULL(ROUND(AVG(valoracio), 2), 0)\n                         FROM Ressenyes WHERE codi_hotel = OLD.codi_hotel)\nWHERE codi_hotel = OLD.codi_hotel;\n\n" + DL('CREATE TRIGGER trg_ressenyes_mitjana_au AFTER UPDATE ON Ressenyes\nFOR EACH ROW\nBEGIN\n  UPDATE Hotels\n  SET valoracio_mitjana = (SELECT IFNULL(ROUND(AVG(valoracio), 2), 0)\n                           FROM Ressenyes WHERE codi_hotel = NEW.codi_hotel)\n  WHERE codi_hotel = NEW.codi_hotel;\n  IF OLD.codi_hotel <> NEW.codi_hotel THEN\n    UPDATE Hotels\n    SET valoracio_mitjana = (SELECT IFNULL(ROUND(AVG(valoracio), 2), 0)\n                             FROM Ressenyes WHERE codi_hotel = OLD.codi_hotel)\n    WHERE codi_hotel = OLD.codi_hotel;\n  END IF;\nEND')),
          fes: F(WB("CREATE TRIGGER trg_ressenyes_mitjana_ai AFTER INSERT ON Ressenyes FOR EACH ROW UPDATE Hotels SET valoracio_mitjana = (SELECT IFNULL(ROUND(AVG(valoracio), 2), 0) FROM Ressenyes WHERE codi_hotel = NEW.codi_hotel) WHERE codi_hotel = NEW.codi_hotel;\nCREATE TRIGGER trg_ressenyes_mitjana_ad AFTER DELETE ON Ressenyes FOR EACH ROW UPDATE Hotels SET valoracio_mitjana = (SELECT IFNULL(ROUND(AVG(valoracio), 2), 0) FROM Ressenyes WHERE codi_hotel = OLD.codi_hotel) WHERE codi_hotel = OLD.codi_hotel;\n" + DL('CREATE TRIGGER trg_ressenyes_mitjana_au AFTER UPDATE ON Ressenyes\nFOR EACH ROW\nBEGIN\n  UPDATE Hotels SET valoracio_mitjana = (SELECT IFNULL(ROUND(AVG(valoracio), 2), 0) FROM Ressenyes WHERE codi_hotel = NEW.codi_hotel) WHERE codi_hotel = NEW.codi_hotel;\n  IF OLD.codi_hotel <> NEW.codi_hotel THEN\n    UPDATE Hotels SET valoracio_mitjana = (SELECT IFNULL(ROUND(AVG(valoracio), 2), 0) FROM Ressenyes WHERE codi_hotel = OLD.codi_hotel) WHERE codi_hotel = OLD.codi_hotel;\n  END IF;\nEND'))),
          explica: 'Dins d\'un trigger de Ressenyes es pot <b>llegir</b> la mateixa taula (el que no es pot és modificar-la). En un AFTER, la fila ja hi és (o ja no hi és), i la mitjana surt bé.' }
      ] },
    /* 42 */
    { id: 't42', titol: 'Imports que quadren', icona: '💶', xp: 75, resum: 'Mantén import_serveis i import_final de Reserves des de Reserves_Serveis.',
      intro: 'A <code>Reserves</code>, <code>import_serveis</code> és la suma dels serveis contractats (<code>Reserves_Serveis.import_total</code>) i <code>import_final = import_habitacions + import_serveis</code>. Ara mateix quadren.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>trg_rs_ai</code>, <code>trg_rs_ad</code> i <code>trg_rs_au</code> sobre <code>Reserves_Serveis</code> perquè <code>import_serveis</code> i <code>import_final</code> de la reserva s\'actualitzin quan s\'afegeix, s\'esborra o es modifica un servei contractat.',
          comprova(st) {
            for (const [n, ev] of [['trg_rs_ai', 'INSERT'], ['trg_rs_ad', 'DELETE'], ['trg_rs_au', 'UPDATE']]) { const e = exigeix(st, n, 'Reserves_Serveis', 'AFTER', ev); if (e) return e; }
            const quadra = 'SELECT COUNT(*) FROM Reserves r WHERE ABS(r.import_serveis - IFNULL((SELECT SUM(import_total) FROM Reserves_Serveis s WHERE s.codi_reserva = r.codi_reserva), 0)) > 0.005 OR ABS(r.import_final - r.import_habitacions - r.import_serveis) > 0.005';
            return prova(st, ['INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total) VALUES (4088, 2, 2, 16, 32)', 'UPDATE Reserves_Serveis SET quantitat = 3, import_total = 48 WHERE codi_reserva = 4088 AND codi_servei = 2', 'DELETE FROM Reserves_Serveis WHERE codi_reserva = 3539 AND codi_servei = 19', 'UPDATE Reserves_Serveis SET quantitat = quantitat WHERE codi_reserva = 4726', 'SELECT import_serveis, import_final FROM Reserves WHERE codi_reserva = 4088', quadra], r => {
              const err = r.find(errDe); if (err) return ko('En provar-los falla: ' + msgErr(err.err));
              const f = fila(r[4]);
              if (f[0] !== '137.60' || f[1] !== '1089.60') return ko('La reserva 4088 tenia 89.60 € de serveis; després d\'afegir 2 esmorzars (32 €) i passar-los a 3 (48 €), hauria de tenir 137.60 i 1089.60, i té ' + f.join(' i ') + '.');
              return fila(r[5])[0] === '0' ? true : ko('Després de les proves hi ha ' + fila(r[5])[0] + ' reserves amb els imports desquadrats.');
            });
          },
          pista: 'Mira la teoria (3.7, «Mantenir dades calculades»). A l\'AFTER UPDATE, només si <code>NOT (OLD.import_total &lt;=&gt; NEW.import_total)</code>.',
          solucio: pre(DL('CREATE TRIGGER trg_rs_ai AFTER INSERT ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  UPDATE Reserves\n  SET import_serveis = import_serveis + NEW.import_total,\n      import_final   = import_final   + NEW.import_total\n  WHERE codi_reserva = NEW.codi_reserva;\nEND //\nCREATE TRIGGER trg_rs_ad AFTER DELETE ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  UPDATE Reserves\n  SET import_serveis = import_serveis - OLD.import_total,\n      import_final   = import_final   - OLD.import_total\n  WHERE codi_reserva = OLD.codi_reserva;\nEND //\nCREATE TRIGGER trg_rs_au AFTER UPDATE ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.import_total <=> NEW.import_total) THEN\n    UPDATE Reserves\n    SET import_serveis = import_serveis - OLD.import_total + NEW.import_total,\n        import_final   = import_final   - OLD.import_total + NEW.import_total\n    WHERE codi_reserva = NEW.codi_reserva;\n  END IF;\nEND')),
          fes: F(WB(DL('CREATE TRIGGER trg_rs_ai AFTER INSERT ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  UPDATE Reserves SET import_serveis = import_serveis + NEW.import_total, import_final = import_final + NEW.import_total WHERE codi_reserva = NEW.codi_reserva;\nEND //\nCREATE TRIGGER trg_rs_ad AFTER DELETE ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  UPDATE Reserves SET import_serveis = import_serveis - OLD.import_total, import_final = import_final - OLD.import_total WHERE codi_reserva = OLD.codi_reserva;\nEND //\nCREATE TRIGGER trg_rs_au AFTER UPDATE ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.import_total <=> NEW.import_total) THEN\n    UPDATE Reserves SET import_serveis = import_serveis - OLD.import_total + NEW.import_total, import_final = import_final - OLD.import_total + NEW.import_total WHERE codi_reserva = NEW.codi_reserva;\n  END IF;\nEND'))),
          explica: 'Desar <code>import_serveis</code> és una redundància controlada: es podria calcular, però els triggers la mantenen sempre al dia.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Un servei contractat canvia de reserva (<code>UPDATE Reserves_Serveis SET codi_reserva = 4088 WHERE …</code>). El teu <code>trg_rs_au</code> ho resol?',
          ops: ['No: només actua si l\'import canvia, i llavors només toca la reserva nova', 'Sí: l\'UPDATE recalcula totes les reserves de la taula', 'Sí: MySQL mou l\'import automàticament per la clau forana entre les dues reserves', 'No es pot canviar codi_reserva perquè forma part de la clau'],
          pista: 'Mira quina reserva actualitza el trigger.',
          explica: 'Com al comptador de ressenyes, caldria restar a <code>OLD.codi_reserva</code> i sumar a <code>NEW.codi_reserva</code>. Un valor derivat ha de cobrir tots els camins.' }
      ] },
    /* 43 */
    { id: 't43', titol: 'Calcular abans de desar', icona: '🧾', xp: 75, resum: 'Un BEFORE que calcula l\'import i un AFTER que el propaga: l\'ordre dels triggers entre taules.',
      intro: 'Si el programa s\'oblida d\'omplir <code>import_total</code> o <code>preu_unitari</code> a <code>Reserves_Serveis</code>, els imports de la reserva es desquadren. Ja tens els tres triggers AFTER de l\'activitat anterior.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't43', ['CREATE TRIGGER trg_rs_ai AFTER INSERT ON Reserves_Serveis FOR EACH ROW UPDATE Reserves SET import_serveis = import_serveis + NEW.import_total, import_final = import_final + NEW.import_total WHERE codi_reserva = NEW.codi_reserva', 'CREATE TRIGGER trg_rs_ad AFTER DELETE ON Reserves_Serveis FOR EACH ROW UPDATE Reserves SET import_serveis = import_serveis - OLD.import_total, import_final = import_final - OLD.import_total WHERE codi_reserva = OLD.codi_reserva', 'CREATE TRIGGER trg_rs_au AFTER UPDATE ON Reserves_Serveis FOR EACH ROW BEGIN IF NOT (OLD.import_total <=> NEW.import_total) THEN UPDATE Reserves SET import_serveis = import_serveis - OLD.import_total + NEW.import_total, import_final = import_final - OLD.import_total + NEW.import_total WHERE codi_reserva = NEW.codi_reserva; END IF; END']); lab.refresca(); },
          enunciat: 'Crea <code>trg_rs_bi</code> i <code>trg_rs_bu</code> (BEFORE) perquè: si <code>preu_unitari</code> és NULL, s\'agafi el preu actual del servei (taula <code>Serveis</code>), i <code>import_total</code> sigui sempre <code>quantitat * preu_unitari</code>, el porti o no l\'INSERT o l\'UPDATE.',
          comprova(st) {
            let e = exigeix(st, 'trg_rs_bi', 'Reserves_Serveis', 'BEFORE', 'INSERT'); if (e) return e;
            e = exigeix(st, 'trg_rs_bu', 'Reserves_Serveis', 'BEFORE', 'UPDATE'); if (e) return e;
            return prova(st, ['INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat) VALUES (4088, 7, 3)', 'SELECT preu_unitari, import_total FROM Reserves_Serveis WHERE codi_reserva = 4088 AND codi_servei = 7', 'UPDATE Reserves_Serveis SET quantitat = 5 WHERE codi_reserva = 4088 AND codi_servei = 7', 'SELECT import_total FROM Reserves_Serveis WHERE codi_reserva = 4088 AND codi_servei = 7', 'SELECT import_serveis FROM Reserves WHERE codi_reserva = 4088', 'INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total) VALUES (4088, 12, 2, 25, 999)', 'SELECT import_total FROM Reserves_Serveis WHERE codi_reserva = 4088 AND codi_servei = 12'], r => {
              const err = r.find(errDe); if (err) return ko('En provar-los falla: ' + msgErr(err.err));
              const a = fila(r[1]);
              if (a[0] !== '18.00' || a[1] !== '54.00') return ko('3 aparcaments sense preu haurien de quedar a 18.00 € la unitat i 54.00 € en total, i han quedat ' + a.map(vs).join(' / ') + '.');
              if (fila(r[3])[0] !== '90.00') return ko('En passar a 5 aparcaments, import_total hauria de ser 90.00 i és ' + fila(r[3])[0] + '.');
              if (fila(r[4])[0] !== '179.60') return ko('import_serveis de la reserva hauria de ser 179.60 (89.60 + 90) i és ' + fila(r[4])[0] + '. L\'AFTER ha de rebre l\'import ja calculat.');
              if (fila(r[6])[0] !== '50.00') return ko('Si l\'INSERT porta un import_total incorrecte (999), s\'ha de recalcular: 2 × 25 = 50.00.');
              return true;
            });
          },
          pista: 'A <code>trg_rs_bi</code>: <code>IF NEW.preu_unitari IS NULL THEN SELECT preu INTO … FROM Serveis WHERE codi_servei = NEW.codi_servei; END IF; SET NEW.import_total = NEW.quantitat * NEW.preu_unitari;</code>',
          solucio: pre(DL('CREATE TRIGGER trg_rs_bi BEFORE INSERT ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  IF NEW.preu_unitari IS NULL THEN\n    SELECT preu INTO v_preu FROM Serveis WHERE codi_servei = NEW.codi_servei;\n    SET NEW.preu_unitari = v_preu;\n  END IF;\n  SET NEW.import_total = NEW.quantitat * NEW.preu_unitari;\nEND //\nCREATE TRIGGER trg_rs_bu BEFORE UPDATE ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  SET NEW.import_total = NEW.quantitat * NEW.preu_unitari;\nEND')),
          fes: F(WB(DL('CREATE TRIGGER trg_rs_bi BEFORE INSERT ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  IF NEW.preu_unitari IS NULL THEN\n    SELECT preu INTO v_preu FROM Serveis WHERE codi_servei = NEW.codi_servei;\n    SET NEW.preu_unitari = v_preu;\n  END IF;\n  SET NEW.import_total = NEW.quantitat * NEW.preu_unitari;\nEND //\nCREATE TRIGGER trg_rs_bu BEFORE UPDATE ON Reserves_Serveis\nFOR EACH ROW\nBEGIN\n  SET NEW.import_total = NEW.quantitat * NEW.preu_unitari;\nEND'))),
          explica: 'El BEFORE calcula la fila i l\'AFTER propaga el resultat a la reserva: <code>NEW.import_total</code> que veu l\'AFTER ja és el calculat. Junts, els imports no es poden desquadrar per un programa descuidat.' }
      ] },

    /* ===================== Bloc 7 · Limitacions, casos especials i còpies (3.8 i ampliació) ===================== */
    /* 44 */
    { id: 't44', titol: 'La seva pròpia taula: error 1442', icona: '🔁', xp: 70, resum: 'Un trigger no pot modificar la taula que l\'ha activat: corregeix-lo amb un BEFORE.',
      intro: 'Un company ha fet <code>trg_inventari_au</code>: un AFTER UPDATE que, quan l\'estoc arriba a 0, fa <code>UPDATE Inventari SET estat = \'esgotat\' …</code> sobre la mateixa fila.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't44', ["CREATE TRIGGER trg_inventari_au AFTER UPDATE ON Inventari FOR EACH ROW BEGIN IF NEW.stock_actual = 0 THEN UPDATE Inventari SET estat = 'esgotat' WHERE codi_inventari = NEW.codi_inventari; END IF; END"]); lab.refresca(); },
          enunciat: 'Prova\'l: deixa sense estoc l\'article 23 (<code>stock_actual = 0</code>). Llegeix l\'error.',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && /^\s*UPDATE\s+`?Inventari`?/i.test(x.sql) && x.err && x.err.codi === 1442);
            return e ? true : buit('Encara no has provocat l\'error 1442 actualitzant Inventari.');
          },
          pista: '<code>UPDATE Inventari SET stock_actual = 0 WHERE codi_inventari = 23;</code>',
          solucio: pre("UPDATE Inventari SET stock_actual = 0 WHERE codi_inventari = 23;\n-- ERROR 1442 (HY000): Can't update table 'Inventari' in stored function/trigger\n--   because it is already used by statement which invoked this stored function/trigger."),
          fes: F(WB('UPDATE Inventari SET stock_actual = 0 WHERE codi_inventari = 23;')),
          explica: 'MySQL no deixa que un trigger modifiqui la taula que l\'ha activat (podria fer un bucle infinit). L\'error surt en executar-lo, no en crear-lo.' },
        { tipus: 'lab',
          enunciat: 'Esborra <code>trg_inventari_au</code> i resol-ho bé: crea <code>trg_inventari_bu</code> que posi <code>estat = \'esgotat\'</code> quan l\'estoc arribi a 0, sense cap <code>UPDATE</code>.',
          comprova(st) {
            if (trig(st, 'trg_inventari_au')) return buit('trg_inventari_au encara existeix.');
            const e = exigeix(st, 'trg_inventari_bu', 'Inventari', 'BEFORE', 'UPDATE'); if (e) return e;
            if (/\bUPDATE\b/i.test(trig(st, 'trg_inventari_bu').cos)) return ko('El trigger no ha de fer cap UPDATE: modifica NEW.');
            return prova(st, ['UPDATE Inventari SET stock_actual = 0 WHERE codi_inventari = 23', 'SELECT estat FROM Inventari WHERE codi_inventari = 23'], r => {
              if (errDe(r[0])) return ko('En provar-lo falla: ' + msgErr(r[0].err));
              return fila(r[1])[0] === 'esgotat' ? true : ko('L\'article 23 sense estoc ha quedat en estat ' + fila(r[1])[0] + '.');
            });
          },
          pista: '<code>SET NEW.estat = IF(NEW.stock_actual = 0, \'esgotat\', NEW.estat)</code>',
          solucio: pre("DROP TRIGGER trg_inventari_au;\nCREATE TRIGGER trg_inventari_bu BEFORE UPDATE ON Inventari\nFOR EACH ROW SET NEW.estat = IF(NEW.stock_actual = 0, 'esgotat', NEW.estat);"),
          fes: F(WB("DROP TRIGGER trg_inventari_au;\nCREATE TRIGGER trg_inventari_bu BEFORE UPDATE ON Inventari FOR EACH ROW SET NEW.estat = IF(NEW.stock_actual = 0, 'esgotat', NEW.estat);")),
          explica: 'Per canviar valors de la mateixa fila: BEFORE i <code>SET NEW.columna</code>. És més senzill i no necessita cap UPDATE.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'I llegir la mateixa taula des d\'un trigger (per exemple, <code>SELECT COUNT(*) FROM Inventari …</code>)?',
          ops: ['Sí que es pot: el que no es pot és modificar-la', 'Tampoc: dona el mateix error 1442 que en modificar-la', 'Només es pot en un trigger AFTER', 'Només si la consulta té un LIMIT 1'],
          pista: 'Recorda la mitjana de valoracions de l\'activitat 41.',
          explica: 'Llegir sí; inserir, modificar o esborrar la taula que ha activat el trigger, no.' }
      ] },
    /* 45 */
    { id: 't45', titol: 'Cadenes de triggers', icona: '⛓', xp: 75, resum: 'Un trigger en dispara un altre en una altra taula, i on es trenca la cadena.',
      intro: 'A la base de dades hi ha els triggers d\'imports de <code>Reserves_Serveis</code> (activitat 42) i l\'auditoria de <code>Reserves</code> (activitat 36). Un sol INSERT pot posar-los tots en marxa.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't45', ['CREATE TRIGGER trg_rs_ai AFTER INSERT ON Reserves_Serveis FOR EACH ROW UPDATE Reserves SET import_serveis = import_serveis + NEW.import_total, import_final = import_final + NEW.import_total WHERE codi_reserva = NEW.codi_reserva', 'CREATE TRIGGER trg_rs_ad AFTER DELETE ON Reserves_Serveis FOR EACH ROW UPDATE Reserves SET import_serveis = import_serveis - OLD.import_total, import_final = import_final - OLD.import_total WHERE codi_reserva = OLD.codi_reserva', "CREATE TRIGGER trg_reserves_auditoria AFTER UPDATE ON Reserves FOR EACH ROW BEGIN IF NOT (OLD.estat <=> NEW.estat) OR NOT (OLD.import_final <=> NEW.import_final) THEN INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari) VALUES ('Reserves', 'UPDATE', NEW.codi_reserva, JSON_OBJECT('estat', OLD.estat, 'import_final', OLD.import_final), JSON_OBJECT('estat', NEW.estat, 'import_final', NEW.import_final), USER()); END IF; END"]); lab.refresca(); },
          enunciat: 'Afegeix a la reserva <code>4088</code> dos serveis amb <b>un sol INSERT</b>: 2 esmorzars (servei 2, 16 €) i 1 circuit spa (servei 12, 30 €). Després consulta <code>Auditoria</code>.',
          comprova(st) {
            const n = +val(st, 'SELECT COUNT(*) FROM Reserves_Serveis WHERE codi_reserva = 4088 AND codi_servei IN (2, 12)');
            if (n < 2) return buit('Encara no hi ha els dos serveis a la reserva 4088.');
            if (+val(st, "SELECT COUNT(*) FROM Auditoria WHERE codi_registre = 4088") < 2) return ko('Hi hauria d\'haver 2 files d\'auditoria de la reserva 4088 (una per servei).');
            if (!sqlFet(st, /\bAuditoria\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err)) return buit('Consulta Auditoria.');
            return true;
          },
          pista: '<code>INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total) VALUES (4088, 2, 2, 16, 32), (4088, 12, 1, 30, 30);</code>',
          solucio: pre('INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\nVALUES (4088, 2, 2, 16, 32), (4088, 12, 1, 30, 30);\nSELECT codi_registre, valors_anteriors, valors_nous FROM Auditoria;'),
          fes: F(WB('INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total) VALUES (4088, 2, 2, 16, 32), (4088, 12, 1, 30, 30);\nSELECT codi_registre, valors_anteriors, valors_nous FROM Auditoria;')),
          explica: 'INSERT a Reserves_Serveis → <code>trg_rs_ai</code> fa un UPDATE a Reserves → <code>trg_reserves_auditoria</code> fa un INSERT a Auditoria. Dues files, dos nivells de cadena per fila.' },
        { tipus: 'lab',
          enunciat: 'Un company vol que, en cancel·lar una reserva, se n\'esborrin els serveis. Crea <code>trg_reserves_cancel_au</code>, AFTER UPDATE a <code>Reserves</code>, que faci <code>DELETE FROM Reserves_Serveis WHERE codi_reserva = NEW.codi_reserva</code> quan l\'estat passi a <code>cancelada</code>. Després prova de cancel·lar la reserva 4088.',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_cancel_au', 'Reserves', 'AFTER', 'UPDATE'); if (e) return e;
            const x = fet(st, y => y.tipus === 'sql' && /^\s*UPDATE\s+`?Reserves`?/i.test(y.sql) && /cancelada/i.test(y.sql) && y.err && y.err.codi === 1442);
            if (!x) return buit('Cancel·la la reserva 4088 i observa què passa.');
            return true;
          },
          pista: 'L\'esborrat de Reserves_Serveis activa <code>trg_rs_ad</code>, que vol actualitzar Reserves…',
          solucio: pre(DL("CREATE TRIGGER trg_reserves_cancel_au AFTER UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NEW.estat = 'cancelada' AND OLD.estat <> 'cancelada' THEN\n    DELETE FROM Reserves_Serveis WHERE codi_reserva = NEW.codi_reserva;\n  END IF;\nEND") + "\nUPDATE Reserves SET estat = 'cancelada' WHERE codi_reserva = 4088;\n-- ERROR 1442 (HY000): Can't update table 'Reserves' …"),
          fes: F(WB(DL("CREATE TRIGGER trg_reserves_cancel_au AFTER UPDATE ON Reserves\nFOR EACH ROW\nBEGIN\n  IF NEW.estat = 'cancelada' AND OLD.estat <> 'cancelada' THEN\n    DELETE FROM Reserves_Serveis WHERE codi_reserva = NEW.codi_reserva;\n  END IF;\nEND")), WB("UPDATE Reserves SET estat = 'cancelada' WHERE codi_reserva = 4088;")),
          explica: 'La cadena torna a la taula d\'on ha sortit (Reserves → Reserves_Serveis → Reserves) i MySQL ho atura amb el 1442. Les cadenes s\'han de mantenir curtes i sense cercles.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Com ho resoldries?',
          ops: ['Esborrant els serveis amb una sentència separada abans de cancel·lar', 'Canviant trg_reserves_cancel_au perquè sigui BEFORE UPDATE en lloc d\'AFTER', 'Fent l\'UPDATE de Reserves amb LIMIT 1', 'Afegint IF NOT EXISTS al trigger que esborra'],
          pista: 'El problema és el cercle, no el moment.',
          explica: 'Amb BEFORE passaria el mateix: Reserves continua en ús. Ho ha de fer l\'aplicació (o, al tema 4, un procediment): esborrar els serveis i després cancel·lar.' }
      ] },
    /* 46 */
    { id: 't46', titol: 'Camins que s\'escapen', icona: '🕳', xp: 75, resum: 'TRUNCATE i les claus foranes en cascada no activen els triggers.',
      intro: 'Hi ha el trigger <code>trg_rs_ad_aud</code>: AFTER DELETE a <code>Reserves_Serveis</code> que anota a <code>Auditoria</code> cada servei esborrat. La clau forana de Reserves_Serveis cap a Reserves és <code>ON DELETE CASCADE</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't46', ["CREATE TRIGGER trg_rs_ad_aud AFTER DELETE ON Reserves_Serveis FOR EACH ROW INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, usuari) VALUES ('Reserves_Serveis', 'DELETE', OLD.codi_reserva, JSON_OBJECT('codi_servei', OLD.codi_servei, 'import_total', OLD.import_total), USER())"]); lab.refresca(); },
          enunciat: 'La reserva <code>4088</code> té 2 serveis. Esborra la reserva i comprova quants serveis en queden i quantes files té <code>Auditoria</code>.',
          comprova(st) {
            if (val(st, 'SELECT COUNT(*) FROM Reserves WHERE codi_reserva = 4088') !== '0') return buit('La reserva 4088 encara existeix.');
            if (!sqlFet(st, /\bAuditoria\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err)) return buit('Compta les files d\'Auditoria.');
            return true;
          },
          pista: '<code>DELETE FROM Reserves WHERE codi_reserva = 4088;</code>',
          solucio: pre('DELETE FROM Reserves WHERE codi_reserva = 4088;\nSELECT COUNT(*) FROM Reserves_Serveis WHERE codi_reserva = 4088;\nSELECT COUNT(*) FROM Auditoria;'),
          fes: F(WB('DELETE FROM Reserves WHERE codi_reserva = 4088;\nSELECT COUNT(*) FROM Reserves_Serveis WHERE codi_reserva = 4088;\nSELECT COUNT(*) FROM Auditoria;')),
          explica: 'Els serveis s\'han esborrat en cascada, però l\'auditoria és buida: les accions de les claus foranes no activen triggers.' },
        { tipus: 'lab',
          enunciat: 'Fes que els serveis esborrats per culpa d\'un esborrat de reserva també s\'auditin: crea <code>trg_reserves_bd</code>, BEFORE DELETE a <code>Reserves</code>, que esborri explícitament els serveis de la reserva. Prova-ho amb la reserva <code>3539</code> (té 3 serveis).',
          comprova(st) {
            const e = exigeix(st, 'trg_reserves_bd', 'Reserves', 'BEFORE', 'DELETE'); if (e) return e;
            if (val(st, 'SELECT COUNT(*) FROM Reserves WHERE codi_reserva = 3539') !== '0') return buit('Esborra la reserva 3539.');
            const n = +val(st, "SELECT COUNT(*) FROM Auditoria WHERE taula = 'Reserves_Serveis' AND codi_registre = 3539");
            return n === 3 ? true : ko('Hi hauria d\'haver 3 files d\'auditoria de la reserva 3539 i n\'hi ha ' + n + '.');
          },
          pista: '<code>CREATE TRIGGER trg_reserves_bd BEFORE DELETE ON Reserves FOR EACH ROW DELETE FROM Reserves_Serveis WHERE codi_reserva = OLD.codi_reserva;</code>',
          solucio: pre('CREATE TRIGGER trg_reserves_bd BEFORE DELETE ON Reserves\nFOR EACH ROW\nDELETE FROM Reserves_Serveis WHERE codi_reserva = OLD.codi_reserva;\n\nDELETE FROM Reserves WHERE codi_reserva = 3539;\nSELECT * FROM Auditoria;'),
          fes: F(WB('CREATE TRIGGER trg_reserves_bd BEFORE DELETE ON Reserves FOR EACH ROW DELETE FROM Reserves_Serveis WHERE codi_reserva = OLD.codi_reserva;\nDELETE FROM Reserves WHERE codi_reserva = 3539;\nSELECT * FROM Auditoria;')),
          explica: 'Ara els serveis s\'esborren amb un DELETE normal, que sí que activa <code>trg_rs_ad_aud</code>. Compte: si el trigger de Reserves_Serveis volgués actualitzar Reserves, tornaria a sortir el 1442.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Un administrador executa <code>TRUNCATE TABLE Reserves_Serveis;</code>. Què queda a l\'auditoria?',
          ops: ['Res: TRUNCATE buida la taula de cop i no activa triggers', 'Una fila per a cada servei esborrat', 'Una sola fila que diu que s\'ha buidat la taula', 'Res, perquè MySQL no permet fer TRUNCATE de taules que tenen triggers'],
          pista: 'TRUNCATE no esborra fila a fila.',
          explica: 'TRUNCATE, DROP TABLE i les accions en cascada no passen pels triggers. Una auditoria basada en triggers ha de tenir en compte aquests camins.' }
      ] },
    /* 47 */
    { id: 't47', titol: 'REPLACE i ON DUPLICATE KEY', icona: '♊', xp: 80, resum: 'Quins triggers activen REPLACE i INSERT … ON DUPLICATE KEY UPDATE.',
      intro: 'A <code>Serveis</code> hi ha sis triggers (BEFORE i AFTER de cada esdeveniment) que anoten a <code>Log_Serveis</code> qui s\'ha executat: <code>BI</code>, <code>AI</code>, <code>BU</code>, <code>AU</code>, <code>BD</code> i <code>AD</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't47', ['CREATE TABLE Log_Serveis (n INT AUTO_INCREMENT PRIMARY KEY, pas VARCHAR(20))'].concat(['BEFORE INSERT bi', 'AFTER INSERT ai', 'BEFORE UPDATE bu', 'AFTER UPDATE au', 'BEFORE DELETE bd', 'AFTER DELETE ad'].map(x => { const [m, e, c] = x.split(' '); return 'CREATE TRIGGER trg_serveis_' + c + ' ' + m + ' ' + e + " ON Serveis FOR EACH ROW INSERT INTO Log_Serveis (pas) VALUES ('" + c.toUpperCase() + "')"; }))); lab.refresca(); },
          enunciat: 'Executa <code>REPLACE INTO Serveis (codi_servei, nom, preu, tipus, categoria) VALUES (22, \'Early check-in\', 30, \'opcional\', \'Recepció\');</code> (el servei 22 ja existeix) i consulta <code>Log_Serveis</code>.',
          comprova(st) {
            const r = q(st, 'SELECT pas FROM Log_Serveis ORDER BY n');
            if (!r.rows || !r.rows.length) return buit('Log_Serveis encara és buida.');
            if (!fet(st, x => x.tipus === 'sql' && /^\s*REPLACE\b/i.test(x.sql) && !x.err)) return buit('Executa el REPLACE.');
            if (!sqlFet(st, /\bLog_Serveis\b/i, x => /^\s*SELECT/i.test(x.sql) && !x.err)) return buit('Consulta Log_Serveis.');
            return true;
          },
          pista: 'Copia el REPLACE de l\'enunciat.',
          solucio: pre("REPLACE INTO Serveis (codi_servei, nom, preu, tipus, categoria)\nVALUES (22, 'Early check-in', 30, 'opcional', 'Recepció');\nSELECT * FROM Log_Serveis;"),
          fes: F(WB("REPLACE INTO Serveis (codi_servei, nom, preu, tipus, categoria) VALUES (22, 'Early check-in', 30, 'opcional', 'Recepció');\nSELECT * FROM Log_Serveis;")),
          explica: 'Si la clau ja existeix, REPLACE esborra la fila vella i n\'insereix una de nova: <code>BI, BD, AD, AI</code>. Cap trigger d\'UPDATE. (Amb el servei 2, que té reserves, REPLACE fallaria per la clau forana: esborrar la fila vella deixaria fills orfes.)' },
        { tipus: 'ordena',
          enunciat: 'En quin ordre s\'han executat els triggers amb el REPLACE?',
          elements: ['BI', 'BD', 'AD', 'AI'],
          ok: [0, 1, 2, 3],
          pista: 'Mira Log_Serveis.',
          explica: 'Primer el BEFORE INSERT; en detectar el duplicat, es fa l\'esborrat (BD i AD) i després la inserció acaba (AI).' },
        { tipus: 'lab',
          enunciat: 'Buida <code>Log_Serveis</code> i ara executa <code>INSERT INTO Serveis (codi_servei, nom, preu) VALUES (7, \'Aparcament\', 20) ON DUPLICATE KEY UPDATE preu = 20;</code>. Consulta el registre.',
          comprova(st) {
            if (!fet(st, x => x.tipus === 'sql' && /ON\s+DUPLICATE\s+KEY\s+UPDATE/i.test(x.sql) && !x.err)) return buit('Executa l\'INSERT … ON DUPLICATE KEY UPDATE.');
            const r = q(st, 'SELECT pas FROM Log_Serveis ORDER BY n').rows.map(x => x[0]).join(',');
            if (r !== 'BI,BU,AU') return ko('Log_Serveis conté «' + r + '». Buida-la (DELETE FROM Log_Serveis) abans de l\'INSERT, perquè només hi hagi el que fa aquesta sentència.');
            return true;
          },
          pista: '<code>DELETE FROM Log_Serveis;</code> i després l\'INSERT. (Al Workbench, el mode d\'actualitzacions segures demana un WHERE amb la clau: <code>DELETE FROM Log_Serveis WHERE n &gt; 0;</code>)',
          solucio: pre("DELETE FROM Log_Serveis;\nINSERT INTO Serveis (codi_servei, nom, preu) VALUES (7, 'Aparcament', 20)\nON DUPLICATE KEY UPDATE preu = 20;\nSELECT * FROM Log_Serveis;"),
          fes: F(WB("DELETE FROM Log_Serveis WHERE n > 0;\nINSERT INTO Serveis (codi_servei, nom, preu) VALUES (7, 'Aparcament', 20) ON DUPLICATE KEY UPDATE preu = 20;\nSELECT * FROM Log_Serveis;")),
          explica: 'Primer s\'intenta inserir (BI). En trobar el duplicat, es converteix en un UPDATE: BU i AU. Cap AFTER INSERT. Si els triggers d\'INSERT i d\'UPDATE fan coses diferents, cal tenir-ho present.' }
      ] },
    /* 48 */
    { id: 't48', titol: 'Triggers i transaccions', icona: '🔐', xp: 80, resum: 'Un error de trigger desfà la sentència, no la transacció.',
      intro: 'Hi ha <code>trg_reserves_bi</code>, que rebutja les reserves amb dates impossibles. Què passa si una de les sentències d\'una transacció falla per culpa d\'un trigger?',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't48', [TRG_RES_BI]); lab.refresca(); },
          enunciat: 'Al terminal, dins d\'una transacció (<code>START TRANSACTION</code>): insereix la reserva <code>RES-T1</code> (correcta), intenta inserir <code>RES-T2</code> amb la sortida abans de l\'entrada (fallarà), insereix <code>RES-T3</code> (correcta) i fes <code>COMMIT</code>. Totes del client 6 a l\'hotel 2, 2 adults, canal web, 300 €.',
          comprova(st) {
            const c = +val(st, "SELECT COUNT(*) FROM Reserves WHERE codi IN ('RES-T1', 'RES-T3')"), t2 = +val(st, "SELECT COUNT(*) FROM Reserves WHERE codi = 'RES-T2'");
            const b = fet(st, x => x.tipus === 'begin'), cm = fet(st, x => x.tipus === 'commit');
            if (!b) return buit('Comença amb START TRANSACTION.');
            if (!fet(st, x => x.tipus === 'sql' && /RES-T2/.test(x.sql) && x.err && x.err.codi === 1644)) return buit('Falta l\'intent d\'inserir RES-T2 (que ha de fallar pel trigger).');
            if (!cm || cm.n < b.n) return buit('Acaba la transacció amb COMMIT.');
            if (t2) return ko('RES-T2 no hauria d\'existir.');
            return c === 2 ? true : ko('Després del COMMIT hi haurien de ser RES-T1 i RES-T3, i n\'hi ha ' + c + '.');
          },
          pista: 'Les dates de RES-T2: entrada <code>2027-07-12</code> i sortida <code>2027-07-10</code>.',
          solucio: pre("mysql -u root -p cadena\nSTART TRANSACTION;\n" + RES_NOVA('RES-T1') + ";\nINSERT INTO Reserves (codi, codi_client, codi_hotel, data_entrada, data_sortida, nombre_adults, canal_reserva, import_habitacions)\nVALUES ('RES-T2', 6, 2, '2027-07-12', '2027-07-10', 2, 'web', 300);   -- ERROR 1644\n" + RES_NOVA('RES-T3') + ";\nCOMMIT;"),
          fes: F(ROOTM, T('START TRANSACTION;'), T(RES_NOVA('RES-T1') + ';'), T("INSERT INTO Reserves (codi, codi_client, codi_hotel, data_entrada, data_sortida, nombre_adults, canal_reserva, import_habitacions) VALUES ('RES-T2', 6, 2, '2027-07-12', '2027-07-10', 2, 'web', 300);"), T(RES_NOVA('RES-T3') + ';'), T('COMMIT;')),
          explica: 'L\'error del trigger només ha desfet la seva sentència. La transacció continua oberta i el <code>COMMIT</code> ha confirmat RES-T1 i RES-T3. Decidir si cal fer <code>ROLLBACK</code> és cosa de qui controla la transacció (l\'aplicació, o un procediment al tema 4).' },
        { tipus: 'choice', pos: 1,
          enunciat: 'I si un trigger intentés fer <code>ROLLBACK</code> per desfer tota la transacció?',
          ops: ['No es pot: ERROR 1422 en crear el trigger', 'Desfaria tota la transacció i continuaria', 'Només desfaria les files del mateix INSERT', 'Faria un ROLLBACK quan acabés la sentència'],
          pista: 'El trigger forma part de la sentència que l\'activa.',
          explica: 'Un trigger no pot fer <code>COMMIT</code>, <code>ROLLBACK</code> ni <code>START TRANSACTION</code> (ni sentències que en facin implícitament, com <code>CREATE</code>): error 1422.' }
      ] },
    /* 49 */
    { id: 't49', titol: 'Permisos i DEFINER', icona: '🛂', xp: 85, resum: 'El privilegi TRIGGER, el DEFINER i els permisos amb què s\'executa el cos.',
      intro: 'L\'usuari <code>auditor</code> (contrasenya <code>Auditor2027!</code>) ha de mantenir l\'historial de preus. Ja existeix la taula <code>Historic_Preus</code>.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't49', ['CREATE TABLE Historic_Preus (codi INT AUTO_INCREMENT PRIMARY KEY, codi_servei INT NOT NULL, preu_anterior DECIMAL(8,2), preu_nou DECIMAL(8,2), usuari VARCHAR(100), data_canvi DATETIME)', "CREATE USER 'auditor'@'%' IDENTIFIED BY 'Auditor2027!'"]); lab.refresca(); },
          enunciat: 'Com a root, dona a <code>auditor</code> el privilegi <b>TRIGGER</b> sobre <code>cadena.Serveis</code>. Després entra com a <code>auditor</code> i crea <code>trg_serveis_preu_au</code>: AFTER UPDATE a Serveis que, si el preu canvia, desi a <code>Historic_Preus</code> el servei, el preu d\'abans, el de després, <code>USER()</code> i <code>NOW()</code>.',
          comprova(st) {
            const U = st.users.auditor;
            if (!U || !(U.grants || []).some(g => low(g.obj) === 'serveis' && g.privs.includes('TRIGGER'))) return buit('auditor encara no té el privilegi TRIGGER sobre cadena.Serveis.');
            const e = exigeix(st, 'trg_serveis_preu_au', 'Serveis', 'AFTER', 'UPDATE'); if (e) return e;
            if (trig(st, 'trg_serveis_preu_au').definer.u !== 'auditor') return ko('El trigger l\'ha de crear l\'usuari auditor (ara el DEFINER és ' + trig(st, 'trg_serveis_preu_au').definer.u + ').');
            return true;
          },
          pista: '<code>GRANT TRIGGER ON cadena.Serveis TO \'auditor\'@\'%\';</code>, <code>exit</code>, <code>mysql -u auditor -p cadena</code> i el <code>CREATE TRIGGER</code> (amb DELIMITER).',
          solucio: pre("mysql -u root -p cadena\nGRANT TRIGGER ON cadena.Serveis TO 'auditor'@'%';\nexit\nmysql -u auditor -p cadena\n" + DL('CREATE TRIGGER trg_serveis_preu_au AFTER UPDATE ON Serveis\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.preu <=> NEW.preu) THEN\n    INSERT INTO Historic_Preus (codi_servei, preu_anterior, preu_nou, usuari, data_canvi)\n    VALUES (NEW.codi_servei, OLD.preu, NEW.preu, USER(), NOW());\n  END IF;\nEND')),
          fes: F(ROOTM, T("GRANT TRIGGER ON cadena.Serveis TO 'auditor'@'%';"), T('exit'), T('mysql -u auditor -p cadena', 'Auditor2027!'), ...DL('CREATE TRIGGER trg_serveis_preu_au AFTER UPDATE ON Serveis\nFOR EACH ROW\nBEGIN\n  IF NOT (OLD.preu <=> NEW.preu) THEN\n    INSERT INTO Historic_Preus (codi_servei, preu_anterior, preu_nou, usuari, data_canvi) VALUES (NEW.codi_servei, OLD.preu, NEW.preu, USER(), NOW());\n  END IF;\nEND').split('\n').map(l => T(l)), T('exit')),
          explica: 'Per crear (i esborrar) triggers d\'una taula cal el privilegi <code>TRIGGER</code> sobre la taula. El <code>DEFINER</code> del trigger és auditor.' },
        { tipus: 'lab',
          enunciat: 'Ara, com a <b>root</b>, canvia el preu del servei 2 a 17 €. Llegeix l\'error i arregla-ho donant a <code>auditor</code> el permís que li falta (només el necessari). Després torna a fer el canvi.',
          comprova(st) {
            const e = fet(st, x => x.tipus === 'sql' && /^\s*UPDATE\s+`?Serveis`?/i.test(x.sql) && x.err && x.err.codi === 1142);
            if (!e) return buit('Encara no has vist l\'error en canviar el preu com a root.');
            const U = st.users.auditor, g = (U.grants || []).find(x => low(x.obj) === 'historic_preus');
            if (!g || !g.privs.includes('INSERT')) return buit('auditor necessita INSERT sobre cadena.Historic_Preus.');
            if (g.privs.some(p => p !== 'INSERT')) return ko('Dona-li només INSERT sobre Historic_Preus.');
            if (val(st, 'SELECT preu FROM Serveis WHERE codi_servei = 2') !== '17.00') return buit('Torna a canviar el preu del servei 2 a 17.');
            return +val(st, 'SELECT COUNT(*) FROM Historic_Preus WHERE codi_servei = 2') === 1 ? true : ko('Hi hauria d\'haver una fila a Historic_Preus per al servei 2.');
          },
          pista: 'El cos del trigger s\'executa amb els permisos del DEFINER, encara que l\'UPDATE el faci root.',
          solucio: pre("mysql -u root -p cadena\nUPDATE Serveis SET preu = 17 WHERE codi_servei = 2;\n-- ERROR 1142 (42000): INSERT command denied to user 'auditor'@… for table 'Historic_Preus'\nGRANT INSERT ON cadena.Historic_Preus TO 'auditor'@'%';\nUPDATE Serveis SET preu = 17 WHERE codi_servei = 2;"),
          fes: F(SURT, ROOTM, T('UPDATE Serveis SET preu = 17 WHERE codi_servei = 2;'), T("GRANT INSERT ON cadena.Historic_Preus TO 'auditor'@'%';"), T('UPDATE Serveis SET preu = 17 WHERE codi_servei = 2;')),
          explica: 'Ni root no pot fer l\'UPDATE: el trigger s\'executa com a auditor, que no podia escriure a l\'historial. Per això el DEFINER d\'un trigger ha de tenir els permisos de tot el que fa el cos.' }
      ] },
    /* 50 */
    { id: 't50', titol: 'Repte final: còpies amb triggers', icona: '🏆', xp: 100, resum: 'Fes una còpia amb mysqldump que inclogui els triggers, restaura-la i comprova que funcionen.',
      intro: 'La base de dades té els triggers de validació, d\'auditoria i d\'imports que has fet durant les activitats. Una còpia de seguretat que no els inclogui no serveix per tornar a posar en marxa el sistema.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 't50', [TRG_EMAIL, TRG_RES_BI, "CREATE TRIGGER trg_reserves_auditoria AFTER UPDATE ON Reserves FOR EACH ROW BEGIN IF NOT (OLD.estat <=> NEW.estat) OR NOT (OLD.import_final <=> NEW.import_final) THEN INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari) VALUES ('Reserves', 'UPDATE', NEW.codi_reserva, JSON_OBJECT('estat', OLD.estat, 'import_final', OLD.import_final), JSON_OBJECT('estat', NEW.estat, 'import_final', NEW.import_final), USER()); END IF; END", 'CREATE TRIGGER trg_rs_ai AFTER INSERT ON Reserves_Serveis FOR EACH ROW UPDATE Reserves SET import_serveis = import_serveis + NEW.import_total, import_final = import_final + NEW.import_total WHERE codi_reserva = NEW.codi_reserva', 'CREATE TRIGGER trg_ressenyes_ai AFTER INSERT ON Ressenyes FOR EACH ROW UPDATE Hotels SET nombre_ressenyes = nombre_ressenyes + 1 WHERE codi_hotel = NEW.codi_hotel']); lab.refresca(); },
          enunciat: 'Fes una còpia de <b>tota</b> la base de dades <code>cadena</code> a <code>~/copies/cadena_triggers.sql</code> amb <code>mysqldump</code> i comprova (amb <code>grep</code>) que hi ha els 5 triggers.',
          comprova(st) {
            const f = st.client.fs[X().HOME + '/copies/cadena_triggers.sql'];
            if (!f) return buit('Encara no existeix ~/copies/cadena_triggers.sql.');
            const n = (f.text.match(/\/\*!50003 TRIGGER `/g) || []).length;
            if (n !== 5) return ko('La còpia conté ' + n + ' triggers i n\'hi ha 5. ' + (n ? 'Has copiat només algunes taules?' : 'L\'has fet amb --skip-triggers?'));
            if (!(st.hist || []).some(l => /^\s*grep\b[\s\S]*TRIGGER/i.test(l))) return buit('Comprova-ho amb grep (per exemple, grep -c "TRIGGER \\`" ~/copies/cadena_triggers.sql).');
            return true;
          },
          pista: '<code>mysqldump -u root -p cadena &gt; ~/copies/cadena_triggers.sql</code> i <code>grep -c "50003 TRIGGER" ~/copies/cadena_triggers.sql</code>.',
          solucio: pre('mysqldump -u root -p cadena > ~/copies/cadena_triggers.sql\ngrep -c "50003 TRIGGER" ~/copies/cadena_triggers.sql'),
          fes: F(SURT, T('mysqldump -u root -p cadena > ~/copies/cadena_triggers.sql'), T('grep -c "50003 TRIGGER" ~/copies/cadena_triggers.sql')),
          explica: 'Per defecte, <code>mysqldump</code> inclou els triggers de cada taula just després de les seves dades (l\'opció <code>--triggers</code> és activa). Amb <code>--skip-triggers</code> no hi serien.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Per què mysqldump escriu cada trigger entre <code>DELIMITER ;;</code> i <code>DELIMITER ;</code>?',
          ops: ['Perquè el client mysql pugui enviar els BEGIN … END sencers en restaurar', 'Perquè el servidor MySQL necessita ;; per saber on acaba cada trigger del fitxer', 'Perquè així els triggers es creen abans que les taules', 'Perquè els triggers no es puguin restaurar en una altra base de dades'],
          pista: 'Qui llegeix el fitxer en restaurar és el client mysql.',
          explica: 'És el mateix problema del punt i coma de l\'activitat 23: el fitxer l\'executarà el client mysql.' },
        { tipus: 'lab',
          enunciat: 'Restaura la còpia en una base de dades nova, <code>cadena_proves</code>, i comprova-hi que els triggers funcionen: insereix-hi una reserva amb les dates al revés (ha de fallar) i un client amb el correu <code>\'  PROVA@Copia.CAT \'</code> (s\'ha de desar en minúscules i sense espais).',
          comprova(st) {
            const d = S0().resolDb(st, 'cadena_proves');
            if (!d) return buit('Encara no existeix la base de dades cadena_proves.');
            const tr = X()._trig.triggers(d);
            if (tr.length !== 5) return ko('A cadena_proves hi ha ' + tr.length + ' triggers i n\'hi hauria d\'haver 5.');
            const c = q(st, "SELECT email FROM cadena_proves.Clients WHERE email LIKE '%copia.cat%'");
            if (!fet(st, x => x.tipus === 'sql' && /^\s*INSERT\s+INTO\s+(`?cadena_proves`?\.)?`?Reserves`?/i.test(x.sql) && x.err && x.err.codi === 1644 && (x.dbUs === 'cadena_proves' || /cadena_proves/i.test(x.sql)))) return buit('Prova d\'inserir a cadena_proves una reserva amb les dates al revés.');
            if (!c.rows || !c.rows.length) return buit('Insereix a cadena_proves el client amb el correu \'  PROVA@Copia.CAT \'.');
            return c.rows[0][0] === 'prova@copia.cat' ? true : ko('El correu s\'ha desat com «' + c.rows[0][0] + '».');
          },
          pista: '<code>mysql -u root -p -e "CREATE DATABASE cadena_proves"</code>, <code>mysql -u root -p cadena_proves &lt; ~/copies/cadena_triggers.sql</code> i després entra a <code>mysql -u root -p cadena_proves</code>.',
          solucio: pre("mysql -u root -p -e \"CREATE DATABASE cadena_proves\"\nmysql -u root -p cadena_proves < ~/copies/cadena_triggers.sql\nmysql -u root -p cadena_proves\nSHOW TRIGGERS;\nINSERT INTO Reserves (codi, codi_client, codi_hotel, data_entrada, data_sortida, nombre_adults, canal_reserva, import_habitacions)\nVALUES ('RES-COPIA', 6, 2, '2027-07-12', '2027-07-10', 2, 'web', 300);   -- ERROR 1644\nINSERT INTO Clients (tipus, nom, email) VALUES ('particular', 'Prova', '  PROVA@Copia.CAT ');\nSELECT email FROM Clients WHERE email LIKE '%copia%';"),
          fes: F(SURT, T('mysql -u root -p -e "CREATE DATABASE cadena_proves"'), T('mysql -u root -p cadena_proves < ~/copies/cadena_triggers.sql'), T('mysql -u root -p cadena_proves'), T('SHOW TRIGGERS;'), T("INSERT INTO Reserves (codi, codi_client, codi_hotel, data_entrada, data_sortida, nombre_adults, canal_reserva, import_habitacions) VALUES ('RES-COPIA', 6, 2, '2027-07-12', '2027-07-10', 2, 'web', 300);"), T("INSERT INTO Clients (tipus, nom, email) VALUES ('particular', 'Prova', '  PROVA@Copia.CAT ');"), T("SELECT email FROM Clients WHERE email LIKE '%copia%';"), T('exit')),
          explica: 'La còpia porta l\'estructura, les dades i la lògica. Els triggers s\'han creat a la base de dades on s\'ha restaurat (el bolcat d\'una sola base de dades no porta <code>USE</code>). Ja tens un sistema complet de validacions, auditoria i valors calculats, i saps com protegir-lo.' }
      ] }
  ];
  function S0() { return X(); }

  const sèrie = ids => s => [ids.filter(x => s.fet(x)).length, ids.length];
  const rang = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => 't' + (a + k));
  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primer gallet', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'deu', ab: '10', nom: 'Deu disparadors', desc: 'Completa 10 activitats', p: s => [s.n, 10] },
    { id: 'meitat', ab: '25', nom: 'A mig camí', desc: 'Completa 25 activitats', p: s => [s.n, 25] },
    { id: 'totes', ab: '50', nom: 'Mestre/a dels triggers', desc: 'Completa les 50 activitats', p: s => [s.n, 50] },
    { id: 'fonaments', ab: '⚡', nom: 'Fonaments', desc: 'Completa el bloc 1: concepte, CREATE, SHOW i DROP (1 a 8)', p: sèrie(rang(1, 8)) },
    { id: 'old-new', ab: '🔀', nom: 'Passat i futur', desc: 'Completa el bloc 2: OLD i NEW (9 a 15)', p: sèrie(rang(9, 15)) },
    { id: 'moment', ab: '⚖', nom: 'El moment just', desc: 'Completa el bloc 3: BEFORE i AFTER (16 a 22)', p: sèrie(rang(16, 22)) },
    { id: 'delimiter', ab: ';', nom: 'Domador/a del punt i coma', desc: 'Completa el bloc 4: DELIMITER i BEGIN … END (23 a 27)', p: sèrie(rang(23, 27)) },
    { id: 'validador', ab: '✋', nom: 'Validador/a', desc: 'Completa el bloc 5: IF i SIGNAL (28 a 35)', p: sèrie(rang(28, 35)) },
    { id: 'auditor', ab: '🕵', nom: 'Auditor/a', desc: 'Completa el bloc 6: auditoria i dades calculades (36 a 43)', p: sèrie(rang(36, 43)) },
    { id: 'expert', ab: '🧠', nom: 'Expert/a en límits', desc: 'Completa el bloc 7: limitacions, casos especials i còpies (44 a 50)', p: sèrie(rang(44, 50)) },
    { id: 'quadrat', ab: '🧮', nom: 'Tot quadra', desc: 'Les activitats 40 a 43 (valors calculats) sense cap errada', p: s => [['t40', 't41', 't42', 't43'].filter(x => s.perfecta(x)).length, 4] },
    { id: 'ull', ab: '👁', nom: 'Ull de falcó', desc: '10 activitats sense cap errada', p: s => [s.perfectes, 10] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: '30 activitats sense cap errada', p: s => [s.perfectes, 30] },
    { id: 'repte', ab: '🏆', nom: 'Còpia completa', desc: 'Completa el repte final', p: s => [s.fet('t50') ? 1 : 0, 1] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];

  self.ACTIVITATS = { id: 'u7-triggers', titol: 'Tema 7 · Activitats 2 · Triggers', nom: 'Activitats 2 · Triggers',
    subtitol: 'Cinquanta activitats, de més fàcil a més difícil, totes amb laboratori: crear i gestionar triggers, OLD i NEW, BEFORE i AFTER, DELIMITER, validacions amb SIGNAL, auditoria, valors calculats, limitacions, permisos i còpies (apartat 7.3).', tema: 'Tema 7 · Programació de bases de dades relacionals · Activitats',
    curs: ['u7', 'activitats', 'triggers'], A, INSIGNIES, XP_INSIGNIA: 20 };
})();
