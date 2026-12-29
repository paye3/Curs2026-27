/* Tema 7 · Activitats 3 · Procediments emmagatzemats (apartat 7.4)
 * Cinquanta activitats de dificultat creixent, totes amb laboratori: un terminal (client mysql) i MySQL Workbench
 * connectats a un servidor MySQL simulat amb una mostra de la base de dades cadena (activitats/export/mostra-procediments.js).
 * La capa sim-rutines.js crea i executa els procediments com MySQL 8.0 (paràmetres, resultats, handlers, crides niuades…).
 * Passos 'lab': comprova(estat, ExportSim) mira els procediments creats i en prova el comportament amb crides que
 * després es desfan (prova()); fes(lab, estat) aplica la solució i .pla la descriu per a les proves (test/act73_test.js).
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
  // procediments de la base de dades cadena
  const rut = (st, nom) => { const d = db0(st); return d && X()._rutines ? X()._rutines.troba(d, nom) : null; };
  const cos = (st, nom) => { const R = rut(st, nom); return R ? R.cos.replace(/--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\//g, ' ') : ''; };
  // exigeix un procediment amb els modes de paràmetre indicats (p. ex. ['IN', 'OUT'])
  function exigeix(st, nom, modes) {
    const R = rut(st, nom);
    if (!R) return buit('Encara no existeix el procediment ' + nom + '.');
    if (modes) {
      if (R.params.length !== modes.length) return ko(nom + ' ha de tenir ' + modes.length + ' paràmetre(s) i en té ' + R.params.length + '. Esborra\'l (DROP PROCEDURE) i torna\'l a crear.');
      for (let k = 0; k < modes.length; k++) if (R.params[k].mode !== modes[k]) return ko('El paràmetre ' + (k + 1) + ' de ' + nom + ' (' + R.params[k].nom + ') ha de ser ' + modes[k] + ' i és ' + R.params[k].mode + '.');
    }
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
      if (c.tx) c.tx = null;
      dbs.forEach(d => { try { d.sql.run('ROLLBACK TO chk'); d.sql.run('RELEASE chk'); } catch (e) { /* res */ } });
      dbs.forEach((d, k) => ai[k].forEach(([t, a]) => { if (d.taules[t]) d.taules[t].autoinc = a; }));
      st.log.length = nlog; st.__pilaTrig = [];
    }
  }
  const fila = r => r && r.rows && r.rows[0] ? r.rows[0] : null;
  const errDe = r => r && r.err ? r.err : null;
  const res = r => (r && r.multi) || [];
  const fet = (st, f) => X().darrer(st, e => e.on !== 'prep' && f(e));
  const sqlFet = (st, re, f) => fet(st, e => e.tipus === 'sql' && re.test(e.sql) && (!f || f(e)));
  const cridaFeta = (st, nom, f) => fet(st, e => e.tipus === 'call' && low(e.nom) === low(nom) && (!f || f(e)));
  const msgErr = e => 'ERROR ' + e.codi + ' (' + e.estat + '): ' + e.msg;
  const errEsperat = (r, codi, msg) => r && r.err && r.err.codi === codi && (!msg || r.err.msg === msg);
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
  const DL = cos => 'DELIMITER //\n' + cos + ' //\nDELIMITER ;';   // envolta un CREATE PROCEDURE amb DELIMITER
  const DLD = (nom, cos) => 'DROP PROCEDURE IF EXISTS ' + nom + ';\n' + DL(cos);
  const nombres = (a, b) => Math.abs(parseFloat(a) - parseFloat(b)) < 0.005;

  // procediments de partida reutilitzats
  const P_RESERVES_AVUI = `CREATE PROCEDURE reserves_avui(IN p_hotel INT)
SQL SECURITY DEFINER
BEGIN
  SELECT r.codi, CONCAT_WS(' ', c.nom, c.cognoms) AS client, r.data_sortida
  FROM Reserves r JOIN Clients c USING (codi_client)
  WHERE r.codi_hotel = p_hotel AND r.estat = 'check_in'
  ORDER BY r.codi;
END`;
  const P_HOTELS_ACTIUS = `CREATE PROCEDURE hotels_actius()
BEGIN
  SELECT codi_hotel, nom, ciutat
  FROM Hotels
  WHERE estat = 'actiu'
  ORDER BY nom;
END`;
  const P_PREU_IVA = `CREATE PROCEDURE preu_amb_iva(IN p_preu DECIMAL(10,2), IN p_iva DECIMAL(4,2), OUT p_total DECIMAL(10,2))
BEGIN
  SET p_total = ROUND(p_preu * (1 + p_iva / 100), 2);
END`;

  const A = [
    /* ===================== Bloc 1 · Primers procediments (4.1) ===================== */
    /* 1 */
    { id: 'p1', titol: 'Programes amb nom', icona: '📦', xp: 25, resum: 'Entén què és un procediment i descobreix els que hi ha a la base de dades.',
      intro: 'Un company ha deixat alguns procediments emmagatzemats a la base de dades <code>cadena</code>. Abans de crear-ne cap, mira què són i quins n\'hi ha.',
      lab: LAB_T,
      passos: [
        { tipus: 'choice', pos: 2,
          enunciat: 'Què diferencia un procediment emmagatzemat d\'un trigger?',
          ops: ['El procediment s\'executa quan algú el crida amb CALL i pot rebre paràmetres', 'El procediment s\'executa sol, cada vegada que canvia una fila de la taula on és', 'El procediment no pot modificar dades: només pot fer consultes', 'El procediment viu a l\'aplicació i el trigger viu al servidor'],
          pista: 'Pensa en qui decideix quan s\'executa cada un.',
          explica: 'Tots dos viuen al servidor. El trigger s\'executa sol quan passa alguna cosa a una taula; el procediment s\'executa quan algú el crida amb <code>CALL</code>, i pot rebre i retornar valors.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p1', [P_RESERVES_AVUI, P_HOTELS_ACTIUS, 'CREATE PROCEDURE neteja_proves() DELETE FROM Registre_Errors WHERE procediment LIKE \'prova%\'']); lab.refresca(); },
          enunciat: 'Entra al client (<code>mysql -u root -p cadena</code>, contrasenya <code>root</code>) i mostra els procediments de la base de dades <code>cadena</code> amb <code>SHOW PROCEDURE STATUS</code>, filtrant per la base de dades.',
          comprova(st) {
            const e = sqlFet(st, /^\s*SHOW\s+PROCEDURE\s+STATUS\b/i, x => !x.err);
            if (!e) return buit('Encara no has executat SHOW PROCEDURE STATUS.');
            if (!/\bWHERE\b[\s\S]*\bDb\b|\bLIKE\b/i.test(e.sql)) return ko('Sense filtre surten els procediments de totes les bases de dades del servidor. Afegeix WHERE Db = \'cadena\'.');
            return true;
          },
          pista: '<code>SHOW PROCEDURE STATUS WHERE Db = \'cadena\';</code> (amb <code>\\G</code> al final es llegeix millor).',
          solucio: pre("mysql -u root -p cadena\nSHOW PROCEDURE STATUS WHERE Db = 'cadena'\\G"),
          fes: F(ROOTM, T("SHOW PROCEDURE STATUS WHERE Db = 'cadena'\\G")),
          explica: 'Cada fila és una rutina: la base de dades, el nom, el tipus (<code>PROCEDURE</code>), qui la va crear (<code>Definer</code>), quan i el <code>Security_type</code>.' },
        { tipus: 'number',
          enunciat: 'Quants procediments té la base de dades <code>cadena</code>?',
          ok: 3, unitat: 'procediments',
          pista: 'Compta les files del resultat.',
          explica: '<code>hotels_actius</code>, <code>neteja_proves</code> i <code>reserves_avui</code>. Els noms de les rutines són únics dins de cada base de dades.' }
      ] },
    /* 2 */
    { id: 'p2', titol: 'El primer CALL', icona: '📞', xp: 30, resum: 'Crea un procediment sense paràmetres i crida\'l.',
      intro: 'Recepció vol una manera ràpida de veure els hotels oberts al públic sense haver d\'escriure la consulta cada vegada.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea el procediment <code>hotels_actius()</code>, sense paràmetres, que mostri el codi, el nom i la ciutat dels hotels amb estat <code>actiu</code>, ordenats per nom. Després crida\'l.',
          comprova(st) {
            const e = exigeix(st, 'hotels_actius', []); if (e) return e;
            return prova(st, ['CALL hotels_actius()'], ([r]) => {
              if (r.err) return ko('En cridar-lo falla: ' + msgErr(r.err));
              const R = res(r); if (R.length !== 1) return ko('La crida ha de tornar un sol resultat, i en torna ' + R.length + '.');
              const x = R[0], n = +val(st, "SELECT COUNT(*) FROM Hotels WHERE estat = 'actiu'");
              if (x.rows.length !== n) return ko('Ha tornat ' + x.rows.length + ' hotels i n\'hi ha ' + n + ' d\'actius.');
              if (!x.cols.map(low).includes('codi_hotel') || !x.cols.map(low).includes('nom') || !x.cols.map(low).includes('ciutat')) return ko('Les columnes han de ser codi_hotel, nom i ciutat (ara: ' + x.cols.join(', ') + ').');
              const noms = x.rows.map(f => f[x.cols.map(low).indexOf('nom')]);
              if (noms.join('|') !== noms.slice().sort((a, b) => a.localeCompare(b, 'ca')).join('|')) return ko('Els hotels no surten ordenats per nom.');
              if (!cridaFeta(st, 'hotels_actius', x => !x.err)) return buit('El procediment és correcte. Ara crida\'l amb CALL.');
              return true;
            });
          },
          pista: 'Amb un sol <code>SELECT</code> no cal <code>BEGIN … END</code>, però és bo acostumar-s\'hi. Al Workbench també cal <code>DELIMITER</code> si hi ha <code>;</code> dins del cos.',
          solucio: pre(DL(P_HOTELS_ACTIUS) + '\n\nCALL hotels_actius();'),
          fes: F(WB(DL(P_HOTELS_ACTIUS)), WB('CALL hotels_actius();')),
          explica: 'Un <code>SELECT</code> sense <code>INTO</code> dins d\'un procediment envia el resultat a qui l\'ha cridat, com si l\'haguessis executat tu.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Quina d\'aquestes crides és equivalent a <code>CALL hotels_actius();</code>?',
          ops: ['CALL hotels_actius;', 'SELECT hotels_actius();', 'EXECUTE hotels_actius;', 'CALL hotels_actius(NULL);'],
          pista: 'Sense paràmetres, els parèntesis són opcionals.',
          explica: 'Si el procediment no té paràmetres, <code>CALL nom</code> i <code>CALL nom()</code> són el mateix. Un procediment no es pot fer servir dins d\'un <code>SELECT</code> (això són les funcions), i amb un argument de més MySQL dona l\'error 1318.' }
      ] },
    /* 3 */
    { id: 'p3', titol: 'Dos resultats d\'una crida', icona: '📑', xp: 35, resum: 'Un procediment pot tornar diversos conjunts de resultats.',
      intro: 'La direcció vol un resum de la cadena amb una sola crida: quants hotels hi ha a cada ciutat i quantes reserves hi ha de cada estat.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>resum_cadena()</code> amb dues consultes: la primera, <code>ciutat</code> i <code>hotels</code> (quants n\'hi ha) per ciutat, ordenat per ciutat; la segona, <code>estat</code> i <code>reserves</code> per estat de reserva, ordenat per estat. Crida\'l.',
          comprova(st) {
            const e = exigeix(st, 'resum_cadena', []); if (e) return e;
            return prova(st, ['CALL resum_cadena()'], ([r]) => {
              if (r.err) return ko('En cridar-lo falla: ' + msgErr(r.err));
              const R = res(r); if (R.length !== 2) return ko('La crida ha de tornar dos resultats, i en torna ' + R.length + '.');
              const [a, b] = R;
              const esperatA = q(st, 'SELECT ciutat, COUNT(*) FROM Hotels GROUP BY ciutat ORDER BY ciutat').rows.map(f => f.join('|'));
              if (a.rows.map(f => f.slice(0, 2).join('|')).join(';') !== esperatA.join(';')) return ko('El primer resultat no és el nombre d\'hotels per ciutat, ordenat per ciutat.');
              if (low(a.cols[1] || '') !== 'hotels') return ko('La segona columna del primer resultat s\'ha de dir hotels (fes servir AS).');
              const esperatB = q(st, 'SELECT estat, COUNT(*) FROM Reserves GROUP BY estat ORDER BY estat').rows.map(f => f.join('|'));
              if (b.rows.map(f => f.slice(0, 2).join('|')).join(';') !== esperatB.join(';')) return ko('El segon resultat no és el nombre de reserves per estat, ordenat per estat.');
              if (low(b.cols[1] || '') !== 'reserves') return ko('La segona columna del segon resultat s\'ha de dir reserves.');
              if (!cridaFeta(st, 'resum_cadena', x => !x.err)) return buit('Correcte. Ara crida\'l.');
              return true;
            });
          },
          pista: 'Dins de <code>BEGIN … END</code>, cada <code>SELECT</code> acaba amb <code>;</code> i torna el seu propi resultat.',
          solucio: pre(DL('CREATE PROCEDURE resum_cadena()\nBEGIN\n  SELECT ciutat, COUNT(*) AS hotels FROM Hotels GROUP BY ciutat ORDER BY ciutat;\n  SELECT estat, COUNT(*) AS reserves FROM Reserves GROUP BY estat ORDER BY estat;\nEND') + '\n\nCALL resum_cadena();'),
          fes: F(...TS(DL('CREATE PROCEDURE resum_cadena()\nBEGIN\n  SELECT ciutat, COUNT(*) AS hotels FROM Hotels GROUP BY ciutat ORDER BY ciutat;\n  SELECT estat, COUNT(*) AS reserves FROM Reserves GROUP BY estat ORDER BY estat;\nEND')), T('CALL resum_cadena();')),
          explica: 'El client mysql mostra els dos resultats un darrere l\'altre i, al final, <code>Query OK</code> per a la crida. Al Workbench surten en pestanyes (Result 1, Result 2).' },
        { tipus: 'number',
          enunciat: 'Segons el segon resultat, quantes reserves hi ha confirmades?',
          ok: 133, unitat: 'reserves',
          pista: 'Mira la fila confirmada.',
          explica: 'Un procediment que retorna diversos resultats és pràctic per a informes. Un trigger, en canvi, no pot retornar cap resultat (error 1415).' }
      ] },
    /* 4 */
    { id: 'p4', titol: 'Llegir el codi d\'un procediment', icona: '🔍', xp: 35, resum: 'SHOW CREATE PROCEDURE i information_schema.ROUTINES.',
      intro: 'Hi ha un procediment <code>classifica_hotels</code> que algú va crear fa temps. Abans de fer-lo servir, llegeix-ne el codi.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p4', ["CREATE PROCEDURE classifica_hotels(IN p_minim INT)\nCOMMENT 'Hotels amb almenys p_minim estrelles'\nREADS SQL DATA\nBEGIN\n  SELECT nom, categoria FROM Hotels\n  WHERE categoria >= p_minim AND estat = 'actiu'\n  ORDER BY categoria DESC, nom;\nEND"]); lab.refresca(); },
          enunciat: 'Mostra el codi complet de <code>classifica_hotels</code> amb <code>SHOW CREATE PROCEDURE</code>.',
          comprova(st) { return sqlFet(st, /^\s*SHOW\s+CREATE\s+PROCEDURE\s+(`?cadena`?\.)?`?classifica_hotels`?/i, x => !x.err) ? true : buit('Encara no has mostrat el codi de classifica_hotels.'); },
          pista: '<code>SHOW CREATE PROCEDURE classifica_hotels\\G</code>',
          solucio: pre('SHOW CREATE PROCEDURE classifica_hotels\\G'),
          fes: F(ROOTM, T('SHOW CREATE PROCEDURE classifica_hotels\\G')),
          explica: 'La columna <code>Create Procedure</code> té el codi tal com es va crear, amb el <code>DEFINER</code> i les característiques (<code>READS SQL DATA</code>, <code>COMMENT</code>).' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Què mostrarà <code>CALL classifica_hotels(5);</code>?',
          ops: ['El nom i la categoria dels hotels actius de 5 estrelles', 'Els 5 primers hotels ordenats per categoria', 'Tots els hotels, amb la categoria canviada a 5', 'Un error, perquè al paràmetre p_minim li falta el prefix IN'],
          pista: 'Llegeix el WHERE: p_minim és la categoria mínima.',
          explica: 'Amb <code>p_minim = 5</code>, només surten els hotels actius de 5 estrelles. <code>IN</code> és el mode per defecte, però és bo escriure\'l.' },
        { tipus: 'lab',
          enunciat: 'Ara consulta <code>information_schema.ROUTINES</code> per veure el nom (<code>ROUTINE_NAME</code>) i el comentari (<code>ROUTINE_COMMENT</code>) de les rutines de la base de dades <code>cadena</code>.',
          comprova(st) {
            const e = sqlFet(st, /information_schema\s*\.\s*`?routines`?/i, x => !x.err && x.files > 0);
            if (!e) return buit('Encara no has consultat information_schema.ROUTINES (amb resultats).');
            if (!/ROUTINE_COMMENT/i.test(e.sql) && !/SELECT\s+\*/i.test(e.sql)) return ko('Mostra també la columna ROUTINE_COMMENT.');
            return true;
          },
          pista: '<code>SELECT ROUTINE_NAME, ROUTINE_COMMENT FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA = \'cadena\';</code>',
          solucio: pre("SELECT ROUTINE_NAME, ROUTINE_COMMENT\nFROM information_schema.ROUTINES\nWHERE ROUTINE_SCHEMA = 'cadena';"),
          fes: F(ROOTM, T("SELECT ROUTINE_NAME, ROUTINE_COMMENT FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA = 'cadena';")),
          explica: '<code>information_schema.ROUTINES</code> té una fila per rutina, amb el codi a <code>ROUTINE_DEFINITION</code>; els paràmetres són a <code>information_schema.PARAMETERS</code>. Com que és una taula, s\'hi pot filtrar i ordenar.' }
      ] },
    /* 5 */
    { id: 'p5', titol: 'Canviar un procediment', icona: '✏️', xp: 40, resum: 'Per canviar el codi cal esborrar i tornar a crear.',
      intro: 'Recepció vol que <code>hotels_actius</code> també mostri la categoria i que els hotels surtin de més a menys estrelles.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 1,
          enunciat: 'Com canvies el codi d\'un procediment que ja existeix?',
          ops: ['DROP PROCEDURE i tornar-lo a crear amb el codi nou', 'ALTER PROCEDURE amb el codi nou entre BEGIN i END', 'CREATE OR REPLACE PROCEDURE amb el codi nou', 'UPDATE information_schema.ROUTINES SET ROUTINE_DEFINITION = …'],
          pista: 'ALTER PROCEDURE existeix, però només per a una part del procediment.',
          explica: '<code>ALTER PROCEDURE</code> només canvia les característiques (comentari, <code>SQL SECURITY</code>…). MySQL no té <code>CREATE OR REPLACE PROCEDURE</code> i <code>information_schema</code> és de només lectura.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p5', [P_HOTELS_ACTIUS]); lab.refresca(); },
          enunciat: 'Canvia <code>hotels_actius()</code> perquè mostri <code>codi_hotel</code>, <code>nom</code>, <code>ciutat</code> i <code>categoria</code>, ordenats per categoria de més a menys i, dins de cada categoria, per nom.',
          comprova(st) {
            const e = exigeix(st, 'hotels_actius', []); if (e) return e;
            return prova(st, ['CALL hotels_actius()'], ([r]) => {
              if (r.err) return ko('En cridar-lo falla: ' + msgErr(r.err));
              const x = res(r)[0]; if (!x) return ko('No torna cap resultat.');
              const cols = x.cols.map(low);
              if (!cols.includes('categoria')) return buit('Encara no mostra la categoria.');
              const esperat = q(st, "SELECT nom FROM Hotels WHERE estat = 'actiu' ORDER BY categoria DESC, nom").rows.map(f => f[0]);
              const noms = x.rows.map(f => f[cols.indexOf('nom')]);
              if (noms.join('|') !== esperat.join('|')) return ko('L\'ordre no és el demanat: primer per categoria de més a menys i després per nom.');
              return true;
            });
          },
          pista: '<code>DROP PROCEDURE IF EXISTS hotels_actius;</code> i després el <code>CREATE PROCEDURE</code> amb <code>ORDER BY categoria DESC, nom</code>.',
          solucio: pre(DLD('hotels_actius', "CREATE PROCEDURE hotels_actius()\nBEGIN\n  SELECT codi_hotel, nom, ciutat, categoria\n  FROM Hotels\n  WHERE estat = 'actiu'\n  ORDER BY categoria DESC, nom;\nEND")),
          fes: F(WB(DLD('hotels_actius', "CREATE PROCEDURE hotels_actius()\nBEGIN\n  SELECT codi_hotel, nom, ciutat, categoria\n  FROM Hotels\n  WHERE estat = 'actiu'\n  ORDER BY categoria DESC, nom;\nEND")), WB('CALL hotels_actius();')),
          explica: 'Els scripts de rutines solen començar amb <code>DROP PROCEDURE IF EXISTS</code>: així es poden executar tantes vegades com calgui.' }
      ] },
    /* 6 */
    { id: 'p6', titol: 'ALTER i DROP', icona: '🗑️', xp: 40, resum: 'Comentaris amb ALTER PROCEDURE i esborrar amb DROP PROCEDURE IF EXISTS.',
      intro: 'Toca fer neteja: documentar el que es queda i esborrar el que ja no serveix.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p6', [P_HOTELS_ACTIUS, 'CREATE PROCEDURE neteja_proves() DELETE FROM Registre_Errors WHERE procediment LIKE \'prova%\'']); lab.refresca(); },
          enunciat: 'Posa a <code>hotels_actius</code> el comentari <i>Hotels oberts al públic</i> sense tornar-lo a crear.',
          comprova(st) {
            const R = rut(st, 'hotels_actius'); if (!R) return ko('hotels_actius ha desaparegut! No cal esborrar-lo: fes servir ALTER PROCEDURE.');
            if (!R.carac.comment) return buit('hotels_actius encara no té comentari.');
            if (R.carac.comment !== 'Hotels oberts al públic') return ko('El comentari és «' + R.carac.comment + '» i ha de ser «Hotels oberts al públic».');
            if (!sqlFet(st, /^\s*ALTER\s+PROCEDURE\b/i, x => !x.err)) return ko('Té el comentari, però s\'ha de posar amb ALTER PROCEDURE.');
            return true;
          },
          pista: '<code>ALTER PROCEDURE hotels_actius COMMENT \'Hotels oberts al públic\';</code>',
          solucio: pre("ALTER PROCEDURE hotels_actius COMMENT 'Hotels oberts al públic';"),
          fes: F(ROOTM, T("ALTER PROCEDURE hotels_actius COMMENT 'Hotels oberts al públic';")),
          explica: 'El comentari surt a <code>SHOW PROCEDURE STATUS</code> i a <code>information_schema.ROUTINES</code>. És la documentació mínima d\'una rutina.' },
        { tipus: 'lab',
          enunciat: 'Esborra <code>neteja_proves</code>. Després executa <code>DROP PROCEDURE IF EXISTS prova_antiga;</code> (aquest no existeix) i mira què ha passat amb <code>SHOW WARNINGS</code>.',
          comprova(st) {
            if (rut(st, 'neteja_proves')) return buit('neteja_proves encara existeix.');
            const d = sqlFet(st, /^\s*DROP\s+PROCEDURE\s+IF\s+EXISTS\s+(`?cadena`?\.)?`?prova_antiga`?/i, x => !x.err);
            if (!d) return buit('Ara executa DROP PROCEDURE IF EXISTS prova_antiga.');
            if (!sqlFet(st, /^\s*SHOW\s+WARNINGS\b/i, x => x.n > d.n)) return buit('Mira l\'avís amb SHOW WARNINGS.');
            return true;
          },
          pista: '<code>DROP PROCEDURE neteja_proves;</code>, <code>DROP PROCEDURE IF EXISTS prova_antiga;</code> i <code>SHOW WARNINGS;</code>',
          solucio: pre('DROP PROCEDURE neteja_proves;\nDROP PROCEDURE IF EXISTS prova_antiga;\nSHOW WARNINGS;'),
          fes: F(ROOTM, T('DROP PROCEDURE neteja_proves;'), T('DROP PROCEDURE IF EXISTS prova_antiga;'), T('SHOW WARNINGS;')),
          explica: 'Sense <code>IF EXISTS</code> hauria estat l\'error 1305 (<i>PROCEDURE cadena.prova_antiga does not exist</i>); amb <code>IF EXISTS</code> és només una nota (<code>Note 1305</code>) i un script pot continuar.' }
      ] },
    /* 7 */
    { id: 'p7', titol: 'Errors en crear i cridar', icona: '🧯', xp: 45, resum: 'Reconeix els errors habituals amb CREATE PROCEDURE i CALL.',
      intro: 'Els errors de les rutines tenen números propis. Saber-los llegir estalvia molt de temps.',
      lab: LAB_T,
      passos: [
        { tipus: 'match',
          enunciat: 'Relaciona cada missatge amb la causa.',
          elements: ['ERROR 1304: PROCEDURE hotels_ciutat already exists', 'ERROR 1305: PROCEDURE cadena.hotel_ciutat does not exist', 'ERROR 1318: Incorrect number of arguments for PROCEDURE …; expected 1, got 0', 'ERROR 1064 … near \'PROCEDURE hotels_ciutat …\'', 'ERROR 1305: FUNCTION cadena.hotels_ciutat does not exist'],
          opcions: ['CREATE PROCEDURE d\'un nom que ja existeix', 'CALL amb el nom mal escrit', 'CALL sense l\'argument que espera', 'CREATE OR REPLACE PROCEDURE', 'SELECT hotels_ciutat(\'Palma\')', 'Un paràmetre OUT amb un valor fix'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Un procediment no és una funció: no es pot fer servir dins d\'un SELECT.',
          explica: 'MySQL busca una funció quan veu <code>nom(…)</code> dins d\'una consulta; per això l\'error parla de <code>FUNCTION</code>. <code>CREATE OR REPLACE</code> no existeix per a les rutines de MySQL: és un error de sintaxi.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p7', ["CREATE PROCEDURE hotels_ciutat(IN p_ciutat VARCHAR(100))\nSELECT codi_hotel, nom, categoria FROM Hotels WHERE ciutat = p_ciutat ORDER BY categoria DESC, nom"]); lab.refresca(); },
          enunciat: 'Fes servir <code>hotels_ciutat</code> per veure els hotels de <b>Sóller</b>. Si et dona algun error, llegeix-lo i corregeix la crida.',
          comprova(st) {
            const c = cridaFeta(st, 'hotels_ciutat', x => !x.err);
            if (!c) return buit('Encara no has cridat hotels_ciutat sense errors.');
            if (!/^'?s[oó]ller'?$/i.test((c.args || [])[0] || '')) return ko('L\'has cridat amb ' + (c.args || []).join(', ') + '. Ha de ser amb \'Sóller\'.');
            return true;
          },
          pista: 'Un paràmetre de text va entre cometes: <code>CALL hotels_ciutat(\'Sóller\');</code>',
          solucio: pre("CALL hotels_ciutat('Sóller');"),
          fes: F(ROOTM, T("CALL hotels_ciutat('Sóller');")),
          explica: 'MySQL no té paràmetres opcionals: cal passar-los tots, en l\'ordre de la definició.' }
      ] },
    /* 8 */
    { id: 'p8', titol: 'Només per la porta', icona: '🚪', xp: 50, resum: 'GRANT EXECUTE: un usuari que només pot fer servir un procediment.',
      intro: 'El personal de recepció ha de poder veure les reserves en curs d\'un hotel, però no ha de poder llegir les taules directament. El procediment <code>reserves_avui</code> ja existeix.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p8', [P_RESERVES_AVUI]); lab.refresca(); },
          enunciat: 'Com a root, crea l\'usuari <code>\'recepcio\'@\'%\'</code> amb la contrasenya <code>Recepcio1</code> i dona-li només el permís d\'executar <code>cadena.reserves_avui</code>.',
          comprova(st) {
            const U = st.users.recepcio; if (!U) return buit('Encara no existeix l\'usuari recepcio.');
            if (U.pass !== 'Recepcio1') return ko('La contrasenya de recepcio no és Recepcio1. Esborra l\'usuari (DROP USER) i torna\'l a crear.');
            const g = (U.grants || []);
            if (!g.some(x => x.tipus === 'PROCEDURE' && low(x.obj) === 'reserves_avui' && x.privs.includes('EXECUTE'))) return buit('recepcio encara no té EXECUTE sobre el procediment reserves_avui.');
            if (g.some(x => !x.tipus)) return ko('recepcio té permisos sobre taules o sobre la base de dades. Només ha de poder executar el procediment (REVOKE el que sobra).');
            return true;
          },
          pista: '<code>CREATE USER \'recepcio\'@\'%\' IDENTIFIED BY \'Recepcio1\';</code> i <code>GRANT EXECUTE ON PROCEDURE cadena.reserves_avui TO \'recepcio\'@\'%\';</code>',
          solucio: pre("CREATE USER 'recepcio'@'%' IDENTIFIED BY 'Recepcio1';\nGRANT EXECUTE ON PROCEDURE cadena.reserves_avui TO 'recepcio'@'%';"),
          fes: F(ROOTM, T("CREATE USER 'recepcio'@'%' IDENTIFIED BY 'Recepcio1';"), T("GRANT EXECUTE ON PROCEDURE cadena.reserves_avui TO 'recepcio'@'%';"), SURT),
          explica: '<code>ON PROCEDURE</code> diu que el permís és sobre una rutina. <code>SHOW GRANTS FOR \'recepcio\'@\'%\'</code> mostra <code>GRANT EXECUTE ON PROCEDURE `cadena`.`reserves_avui`</code>.' },
        { tipus: 'lab',
          enunciat: 'Surt i entra com a <code>recepcio</code> (<code>mysql -u recepcio -p cadena</code>). Mira les reserves en curs de l\'hotel 4 amb el procediment i després intenta llegir directament la taula <code>Reserves</code>.',
          comprova(st) {
            const c = cridaFeta(st, 'reserves_avui', x => x.usuari === 'recepcio' && !x.err);
            if (!c) return buit('Encara no has cridat reserves_avui com a recepcio.');
            const d = fet(st, x => x.tipus === 'sql' && x.usuari === 'recepcio' && /\bReserves\b/i.test(x.sql) && /^\s*SELECT/i.test(x.sql) && x.err && x.err.codi === 1142);
            if (!d) return buit('Ara prova un SELECT directe a Reserves com a recepcio: ha de donar error.');
            return true;
          },
          pista: '<code>exit</code>, <code>mysql -u recepcio -p cadena</code> (contrasenya Recepcio1), <code>CALL reserves_avui(4);</code> i <code>SELECT * FROM Reserves;</code>',
          solucio: pre('exit\nmysql -u recepcio -p cadena\nCALL reserves_avui(4);\nSELECT * FROM Reserves LIMIT 5;   -- ERROR 1142'),
          fes: F(SURT, T('mysql -u recepcio -p cadena', 'Recepcio1'), T('CALL reserves_avui(4);'), T('SELECT * FROM Reserves LIMIT 5;')),
          explica: 'El procediment és <code>SQL SECURITY DEFINER</code>: s\'executa amb els permisos de qui el va crear (root). recepcio pot fer la tasca a través del procediment, però no pot arribar a les dades per cap altre camí.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Si <code>reserves_avui</code> fos <code>SQL SECURITY INVOKER</code>, què passaria amb el <code>CALL</code> de recepcio?',
          ops: ['L\'error 1142: el SELECT de dins s\'executaria amb els permisos de recepcio', 'Funcionaria igual, perquè té EXECUTE sobre el procediment', 'L\'error 1370, perquè un procediment INVOKER no admet mai cap GRANT EXECUTE', 'Mostraria el resultat buit, sense cap error'],
          pista: 'INVOKER vol dir «amb els permisos de qui crida».',
          explica: 'Amb <code>INVOKER</code>, el codi s\'executa amb els permisos de qui crida. recepcio té <code>EXECUTE</code>, però no <code>SELECT</code> sobre les taules, i el <code>SELECT</code> de dins fallaria amb l\'error 1142.' }
      ] },

    /* ===================== Bloc 2 · Paràmetres (4.2) ===================== */
    /* 9 */
    { id: 'p9', titol: 'Un paràmetre d\'entrada', icona: '➡️', xp: 45, resum: 'Paràmetres IN: el mateix procediment per a cada ciutat.',
      intro: 'En lloc d\'un procediment per a cada ciutat, en farem un de sol que rebi la ciutat com a paràmetre.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>hotels_ciutat(IN p_ciutat VARCHAR(100))</code> que mostri <code>codi_hotel</code>, <code>nom</code> i <code>categoria</code> dels hotels de la ciutat, de més a menys estrelles i després per nom. Crida\'l per a Barcelona.',
          comprova(st) {
            const e = exigeix(st, 'hotels_ciutat', ['IN']); if (e) return e;
            return prova(st, ["CALL hotels_ciutat('Sóller')", "CALL hotels_ciutat('Barcelona')", "CALL hotels_ciutat('Lleida')"], ([a, b, c]) => {
              for (const r of [a, b, c]) if (r.err) return ko('En cridar-lo falla: ' + msgErr(r.err));
              const chk = (r, ciutat) => { const x = res(r)[0]; const esperat = q(st, "SELECT nom FROM Hotels WHERE ciutat = '" + ciutat + "' ORDER BY categoria DESC, nom").rows.map(f => f[0]); const i = x ? x.cols.map(low).indexOf('nom') : -1; return x && i >= 0 && x.rows.map(f => f[i]).join('|') === esperat.join('|'); };
              if (!chk(a, 'Sóller')) return ko('Per a Sóller no surten els 2 hotels de Sóller en l\'ordre demanat.');
              if (!chk(b, 'Barcelona')) return ko('Per a Barcelona no surten els 6 hotels de Barcelona en l\'ordre demanat.');
              if (res(c)[0] && res(c)[0].rows.length) return ko('Per a una ciutat sense hotels hauria de sortir un resultat buit.');
              if (!cridaFeta(st, 'hotels_ciutat', x => !x.err && /barcelona/i.test((x.args || [])[0] || ''))) return buit('Correcte. Ara crida\'l per a Barcelona.');
              return true;
            });
          },
          pista: 'Dins del cos, fes servir <code>p_ciutat</code> al <code>WHERE</code>.',
          solucio: pre(DL("CREATE PROCEDURE hotels_ciutat(IN p_ciutat VARCHAR(100))\nBEGIN\n  SELECT codi_hotel, nom, categoria\n  FROM Hotels\n  WHERE ciutat = p_ciutat\n  ORDER BY categoria DESC, nom;\nEND") + "\n\nCALL hotels_ciutat('Barcelona');"),
          fes: F(WB(DL("CREATE PROCEDURE hotels_ciutat(IN p_ciutat VARCHAR(100))\nBEGIN\n  SELECT codi_hotel, nom, categoria\n  FROM Hotels\n  WHERE ciutat = p_ciutat\n  ORDER BY categoria DESC, nom;\nEND")), WB("CALL hotels_ciutat('Barcelona');")),
          explica: 'El prefix <code>p_</code> no és obligatori, però evita confondre el paràmetre amb una columna (ho veurem a l\'activitat 19).' }
      ] },
    /* 10 */
    { id: 'p10', titol: 'Dos filtres', icona: '🎚️', xp: 50, resum: 'Diversos paràmetres d\'entrada, en ordre.',
      intro: 'Volem consultar les reserves d\'un hotel en un estat concret.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>reserves_hotel_estat(IN p_hotel INT, IN p_estat VARCHAR(20))</code> que mostri <code>codi</code>, <code>data_entrada</code>, <code>nombre_nits</code> i <code>import_final</code> de les reserves de l\'hotel en aquell estat, ordenades per data d\'entrada. Prova-ho amb les reserves confirmades de l\'hotel 2.',
          comprova(st) {
            const e = exigeix(st, 'reserves_hotel_estat', ['IN', 'IN']); if (e) return e;
            const R = rut(st, 'reserves_hotel_estat');
            if (R.params[0].tc.k !== 'int') return ko('El primer paràmetre ha de ser el codi de l\'hotel (INT).');
            return prova(st, ["CALL reserves_hotel_estat(2, 'confirmada')", "CALL reserves_hotel_estat(4, 'check_out')"], ([a, b]) => {
              for (const r of [a, b]) if (r.err) return ko('En cridar-lo falla: ' + msgErr(r.err));
              const chk = (r, h, e) => { const x = res(r)[0]; const esperat = q(st, "SELECT codi FROM Reserves WHERE codi_hotel = " + h + " AND estat = '" + e + "' ORDER BY data_entrada").rows.map(f => f[0]); const i = x ? x.cols.map(low).indexOf('codi') : -1; return x && i >= 0 && x.rows.map(f => f[i]).join('|') === esperat.join('|') && x.cols.length === 4; };
              if (!chk(a, 2, 'confirmada')) return ko('(2, \'confirmada\') no torna les 5 reserves confirmades de l\'hotel 2 amb les 4 columnes demanades, per ordre de data.');
              if (!chk(b, 4, 'check_out')) return ko('(4, \'check_out\') no torna les reserves acabades de l\'hotel 4.');
              if (!cridaFeta(st, 'reserves_hotel_estat', x => !x.err)) return buit('Correcte. Ara crida\'l.');
              return true;
            });
          },
          pista: '<code>WHERE codi_hotel = p_hotel AND estat = p_estat</code>',
          solucio: pre(DL("CREATE PROCEDURE reserves_hotel_estat(IN p_hotel INT, IN p_estat VARCHAR(20))\nBEGIN\n  SELECT codi, data_entrada, nombre_nits, import_final\n  FROM Reserves\n  WHERE codi_hotel = p_hotel AND estat = p_estat\n  ORDER BY data_entrada;\nEND") + "\n\nCALL reserves_hotel_estat(2, 'confirmada');"),
          fes: F(WB(DL("CREATE PROCEDURE reserves_hotel_estat(IN p_hotel INT, IN p_estat VARCHAR(20))\nBEGIN\n  SELECT codi, data_entrada, nombre_nits, import_final\n  FROM Reserves\n  WHERE codi_hotel = p_hotel AND estat = p_estat\n  ORDER BY data_entrada;\nEND")), WB("CALL reserves_hotel_estat(2, 'confirmada');")),
          explica: 'Els arguments es passen en l\'ordre de la definició. Si els canvies (<code>CALL reserves_hotel_estat(\'confirmada\', 2)</code>), MySQL intenta convertir \'confirmada\' a INT i dona l\'error 1366.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Què passa amb <code>CALL reserves_hotel_estat(\'confirmada\', 2);</code>?',
          ops: ['ERROR 1366: \'confirmada\' no és un enter vàlid per a p_hotel', 'MySQL reordena els arguments segons el tipus', 'Torna un resultat buit, sense cap error', 'ERROR 1318: el nombre d\'arguments no coincideix amb el de paràmetres'],
          pista: 'Els paràmetres van per posició, no per tipus.',
          explica: 'El primer argument va al primer paràmetre. En mode estricte, convertir \'confirmada\' a <code>INT</code> dona l\'error 1366 (<i>Incorrect integer value: \'confirmada\' for column \'p_hotel\' at row 1</i>).' }
      ] },
    /* 11 */
    { id: 'p11', titol: 'Valors de tornada', icona: '⬅️', xp: 55, resum: 'Paràmetres OUT i variables de sessió per recollir-los.',
      intro: 'Comptabilitat vol dues xifres de cada hotel per fer-les servir en altres càlculs: quantes reserves vàlides té i quant sumen.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>resum_hotel(IN p_hotel INT, OUT p_reserves INT, OUT p_ingressos DECIMAL(12,2))</code>: el nombre de reserves de l\'hotel que <b>no</b> són <code>cancelada</code> ni <code>no_show</code>, i la suma del seu <code>import_final</code> (0 si no n\'hi ha cap). Crida\'l per a l\'hotel 2 i mostra els dos valors.',
          comprova(st) {
            const e = exigeix(st, 'resum_hotel', ['IN', 'OUT', 'OUT']); if (e) return e;
            return prova(st, ['CALL resum_hotel(2, @n, @d)', 'SELECT @n, @d', 'CALL resum_hotel(99, @n2, @d2)', 'SELECT @n2, @d2'], ([a, b, c, d]) => {
              if (a.err || c.err) return ko('En cridar-lo falla: ' + msgErr(a.err || c.err));
              const esp = fila(q(st, "SELECT COUNT(*), COALESCE(SUM(import_final), 0) FROM Reserves WHERE codi_hotel = 2 AND estat NOT IN ('cancelada', 'no_show')"));
              const [n, dd] = fila(b);
              if (n === null) return ko('p_reserves val NULL després de la crida: assigna-li un valor amb SELECT … INTO o SET.');
              if (+n !== +esp[0]) return ko('Per a l\'hotel 2, p_reserves val ' + vs(n) + ' i n\'hi ha ' + esp[0] + ' de vàlides.');
              if (!nombres(dd, esp[1])) return ko('Per a l\'hotel 2, p_ingressos val ' + vs(dd) + ' i hauria de ser ' + esp[1] + '.');
              const [n2, d2] = fila(d);
              if (+n2 !== 0 || !nombres(d2, 0)) return ko('Per a un hotel sense reserves, ha de tornar 0 i 0.00 (ara ' + vs(n2) + ' i ' + vs(d2) + '). Pensa en COALESCE.');
              if (!cridaFeta(st, 'resum_hotel', x => !x.err)) return buit('Correcte. Ara crida\'l per a l\'hotel 2.');
              if (!sqlFet(st, /^\s*SELECT\s+@/i, x => !x.err)) return buit('Mostra els valors amb SELECT @… .');
              return true;
            });
          },
          pista: '<code>SELECT COUNT(*), COALESCE(SUM(import_final), 0) INTO p_reserves, p_ingressos FROM Reserves WHERE …;</code> i després <code>CALL resum_hotel(2, @n, @diners); SELECT @n, @diners;</code>',
          solucio: pre(DL("CREATE PROCEDURE resum_hotel(IN p_hotel INT, OUT p_reserves INT,\n                             OUT p_ingressos DECIMAL(12,2))\nBEGIN\n  SELECT COUNT(*), COALESCE(SUM(import_final), 0)\n  INTO p_reserves, p_ingressos\n  FROM Reserves\n  WHERE codi_hotel = p_hotel AND estat NOT IN ('cancelada', 'no_show');\nEND") + '\n\nCALL resum_hotel(2, @n, @diners);\nSELECT @n AS reserves, @diners AS ingressos;'),
          fes: F(...TS(DL("CREATE PROCEDURE resum_hotel(IN p_hotel INT, OUT p_reserves INT,\n                             OUT p_ingressos DECIMAL(12,2))\nBEGIN\n  SELECT COUNT(*), COALESCE(SUM(import_final), 0)\n  INTO p_reserves, p_ingressos\n  FROM Reserves\n  WHERE codi_hotel = p_hotel AND estat NOT IN ('cancelada', 'no_show');\nEND")), T('CALL resum_hotel(2, @n, @diners);'), T('SELECT @n AS reserves, @diners AS ingressos;')),
          explica: 'Quan el procediment acaba, MySQL copia els valors dels paràmetres OUT a les variables de sessió de la crida. Llavors es poden fer servir en altres consultes.' },
        { tipus: 'number',
          enunciat: 'Quantes reserves vàlides té l\'hotel 2?',
          ok: 6, unitat: 'reserves',
          pista: 'És el valor de @n.',
          explica: 'L\'hotel 2 té 8 reserves, i 2 estan cancel·lades.' }
      ] },
    /* 12 */
    { id: 'p12', titol: 'OUT comença a NULL', icona: '🕳️', xp: 50, resum: 'Un paràmetre OUT no porta el valor de la variable de la crida.',
      intro: 'El procediment <code>reserves_client</code> hauria de dir quantes reserves té un client, però sempre torna NULL.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p12', ["CREATE PROCEDURE reserves_client(IN p_client INT, OUT p_n INT)\nBEGIN\n  SET p_n = p_n + (SELECT COUNT(*) FROM Reserves WHERE codi_client = p_client);\nEND"]); lab.refresca(); },
          enunciat: 'Fes <code>SET @n = 0;</code>, crida <code>reserves_client(133, @n)</code> i mostra <code>@n</code>.',
          comprova(st) {
            const c = cridaFeta(st, 'reserves_client', x => !x.err);
            if (!c) return buit('Encara no has cridat reserves_client.');
            if (!sqlFet(st, /^\s*SELECT\s+@/i, x => !x.err && x.n > c.n)) return buit('Ara mostra el valor de la variable amb SELECT.');
            return true;
          },
          pista: '<code>SET @n = 0; CALL reserves_client(133, @n); SELECT @n;</code>',
          solucio: pre('SET @n = 0;\nCALL reserves_client(133, @n);\nSELECT @n;   -- NULL'),
          fes: F(ROOTM, T('SET @n = 0;'), T('CALL reserves_client(133, @n);'), T('SELECT @n;')),
          explica: 'Tot i que <code>@n</code> valia 0, dins del procediment <code>p_n</code> comença valent NULL, i <code>NULL + 3</code> és NULL.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què <code>@n</code> val NULL?',
          ops: ['Un paràmetre OUT comença a NULL, encara que la variable tingués valor', 'El client 133 no té cap reserva a la base de dades', 'Les variables de sessió no es poden passar a procediments', 'COUNT(*) dins d\'un SET d\'un procediment sempre torna NULL, sigui com sigui'],
          pista: 'OUT només viatja cap a fora.',
          explica: 'Amb <code>OUT</code>, la informació només surt del procediment. Si cal llegir el valor de la crida, el paràmetre ha de ser <code>INOUT</code>.' },
        { tipus: 'lab',
          enunciat: 'Corregeix <code>reserves_client</code> (mantenint els paràmetres <code>IN p_client INT, OUT p_n INT</code>) perquè <code>p_n</code> sigui el nombre de reserves del client.',
          comprova(st) {
            const e = exigeix(st, 'reserves_client', ['IN', 'OUT']); if (e) return e;
            return prova(st, ['SET @x = 50', 'CALL reserves_client(133, @x)', 'SELECT @x', 'CALL reserves_client(2582, @y)', 'SELECT @y'], ([, a, b, c, d]) => {
              if (a.err || c.err) return ko('En cridar-lo falla: ' + msgErr(a.err || c.err));
              const n = fila(b)[0], esp = val(st, 'SELECT COUNT(*) FROM Reserves WHERE codi_client = 133');
              if (n === null) return buit('Encara torna NULL.');
              if (+n !== +esp) return ko('Per al client 133 torna ' + n + ' i en té ' + esp + '.');
              if (+fila(d)[0] !== 0) return ko('Per a un client sense reserves ha de tornar 0.');
              return true;
            });
          },
          pista: 'No sumis res a <code>p_n</code>: assigna-li directament el resultat, amb <code>SET p_n = (SELECT COUNT(*) …)</code> o amb <code>SELECT COUNT(*) INTO p_n …</code>.',
          solucio: pre(DLD('reserves_client', "CREATE PROCEDURE reserves_client(IN p_client INT, OUT p_n INT)\nBEGIN\n  SELECT COUNT(*) INTO p_n FROM Reserves WHERE codi_client = p_client;\nEND")),
          fes: F(...TS(DLD('reserves_client', "CREATE PROCEDURE reserves_client(IN p_client INT, OUT p_n INT)\nBEGIN\n  SELECT COUNT(*) INTO p_n FROM Reserves WHERE codi_client = p_client;\nEND"))),
          explica: 'Dins d\'un procediment, un paràmetre OUT és una variable local que comença a NULL; al final, el seu valor surt cap a la variable de la crida.' }
      ] },
    /* 13 */
    { id: 'p13', titol: 'Entrada i sortida', icona: '🔄', xp: 55, resum: 'Paràmetres INOUT: un valor que el procediment transforma.',
      intro: 'Volem aplicar descomptes a un import que ja tenim en una variable, i poder-ne encadenar diversos.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>aplica_descompte(INOUT p_import DECIMAL(10,2), IN p_percentatge DECIMAL(5,2))</code> que deixi a <code>p_import</code> l\'import amb el descompte aplicat, arrodonit a 2 decimals. Prova-ho amb <code>SET @preu = 840.00;</code>, un descompte del 15 % i <code>SELECT @preu;</code>.',
          comprova(st) {
            const e = exigeix(st, 'aplica_descompte', ['INOUT', 'IN']); if (e) return e;
            return prova(st, ['SET @p = 840.00', 'CALL aplica_descompte(@p, 15)', 'SELECT @p', 'SET @q = 99.99', 'CALL aplica_descompte(@q, 10)', 'SELECT @q'], ([, a, b, , c, d]) => {
              if (a.err || c.err) return ko('En cridar-lo falla: ' + msgErr(a.err || c.err));
              const p = fila(b)[0], qq = fila(d)[0];
              if (p === null) return ko('Torna NULL: el paràmetre ha de ser INOUT i el procediment ha de fer servir el seu valor.');
              if (!nombres(p, 714)) return ko('840.00 amb un 15 % hauria de quedar en 714.00 i queda en ' + p + '.');
              if (!nombres(qq, 89.99)) return ko('99.99 amb un 10 % hauria de quedar en 89.99 (arrodonit) i queda en ' + qq + '.');
              if (!cridaFeta(st, 'aplica_descompte', x => !x.err)) return buit('Correcte. Ara prova-ho tu amb @preu.');
              return true;
            });
          },
          pista: '<code>SET p_import = ROUND(p_import * (1 - p_percentatge / 100), 2);</code>',
          solucio: pre(DL("CREATE PROCEDURE aplica_descompte(INOUT p_import DECIMAL(10,2),\n                                  IN p_percentatge DECIMAL(5,2))\nBEGIN\n  SET p_import = ROUND(p_import * (1 - p_percentatge / 100), 2);\nEND") + '\n\nSET @preu = 840.00;\nCALL aplica_descompte(@preu, 15);\nSELECT @preu;'),
          fes: F(WB(DL("CREATE PROCEDURE aplica_descompte(INOUT p_import DECIMAL(10,2),\n                                  IN p_percentatge DECIMAL(5,2))\nBEGIN\n  SET p_import = ROUND(p_import * (1 - p_percentatge / 100), 2);\nEND")), WB('SET @preu = 840.00;\nCALL aplica_descompte(@preu, 15);\nSELECT @preu;')),
          explica: 'El procediment ha llegit 840.00 de la variable i hi ha deixat 714.00.' },
        { tipus: 'number',
          enunciat: 'Amb <code>SET @x = 200;</code> crides dues vegades <code>aplica_descompte(@x, 10)</code>. Quant val <code>@x</code>?',
          ok: 162, unitat: '€', decimals: 2,
          pista: 'El segon descompte s\'aplica sobre el resultat del primer.',
          explica: '200 → 180.00 → 162.00. Amb <code>INOUT</code>, cada crida parteix del valor que ha deixat l\'anterior.' }
      ] },
    /* 14 */
    { id: 'p14', titol: 'Variables a la crida', icona: '🧩', xp: 55, resum: 'Als OUT i INOUT cal passar-hi variables (error 1414).',
      intro: 'El procediment <code>pressupost</code> calcula el preu d\'una estada en una habitació a partir del seu preu base.',
      lab: LAB_T,
      passos: [
        { tipus: 'choice', pos: 2,
          enunciat: '<code>pressupost(IN p_habitacio INT, IN p_nits INT, OUT p_total DECIMAL(10,2))</code>. Quina crida és correcta?',
          ops: ['CALL pressupost(120, 3, @total);', 'CALL pressupost(120, 3, 0);', 'CALL pressupost(@total, 120, 3);', 'SELECT pressupost(120, 3) INTO @total;'],
          pista: 'Ordre de la definició, i una variable on hi hagi un OUT.',
          explica: 'Amb un valor fix al lloc de l\'OUT, MySQL dona l\'error 1414 (<i>OUT or INOUT argument 3 … is not a variable</i>): no tindria on deixar el resultat.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p14', ["CREATE PROCEDURE pressupost(IN p_habitacio INT, IN p_nits INT, OUT p_total DECIMAL(10,2))\nBEGIN\n  SELECT preu_base * p_nits INTO p_total FROM Habitacions WHERE codi_habitacio = p_habitacio;\nEND"]); lab.refresca(); },
          enunciat: 'Calcula el pressupost de 3 nits a l\'habitació 120 i mostra\'l.',
          comprova(st) {
            const c = cridaFeta(st, 'pressupost', x => !x.err && (x.args || [])[0] === '120' && (x.args || [])[1] === '3');
            if (!c) return buit('Encara no has cridat pressupost(120, 3, @…) sense errors.');
            const v = c.args[2];
            if (!sqlFet(st, new RegExp('^\\s*SELECT[\\s\\S]*' + v.replace(/[@$]/g, '\\$&')), x => !x.err && x.n > c.n)) return buit('Ara mostra ' + v + ' amb SELECT.');
            return true;
          },
          pista: '<code>CALL pressupost(120, 3, @total); SELECT @total;</code>',
          solucio: pre('CALL pressupost(120, 3, @total);\nSELECT @total;'),
          fes: F(ROOTM, T('CALL pressupost(120, 3, @total);'), T('SELECT @total;')),
          explica: 'L\'habitació 120 (hotel 4) té un preu base de 69.00 €: 3 nits fan 207.00 €.' },
        { tipus: 'number',
          enunciat: 'Quin és el pressupost de 3 nits a l\'habitació 120?',
          ok: 207, unitat: '€', decimals: 2,
          pista: 'És el valor de la variable que has passat al tercer argument.',
          explica: '69.00 × 3 = 207.00.' }
      ] },
    /* 15 */
    { id: 'p15', titol: 'Paràmetres opcionals amb NULL', icona: '❔', xp: 60, resum: 'Sense paràmetres opcionals, NULL vol dir «qualsevol».',
      intro: 'MySQL no té paràmetres opcionals ni valors per defecte. La convenció és passar NULL quan no es vol filtrar.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>compta_reserves(IN p_hotel INT, IN p_estat VARCHAR(20), OUT p_n INT)</code>: quantes reserves hi ha de l\'hotel i de l\'estat indicats, on un NULL vol dir «qualsevol hotel» o «qualsevol estat».',
          comprova(st) {
            const e = exigeix(st, 'compta_reserves', ['IN', 'IN', 'OUT']); if (e) return e;
            const casos = [['NULL', 'NULL'], ['2', 'NULL'], ['NULL', "'cancelada'"], ['2', "'cancelada'"], ['99', 'NULL']];
            return prova(st, casos.flatMap((cs, k) => ['CALL compta_reserves(' + cs[0] + ', ' + cs[1] + ', @n' + k + ')', 'SELECT @n' + k]), r => {
              for (let k = 0; k < casos.length; k++) {
                const a = r[2 * k], b = r[2 * k + 1];
                if (a.err) return ko('Amb (' + casos[k].join(', ') + ') falla: ' + msgErr(a.err));
                const esp = val(st, 'SELECT COUNT(*) FROM Reserves WHERE (' + casos[k][0] + ' IS NULL OR codi_hotel = ' + casos[k][0] + ') AND (' + casos[k][1] + ' IS NULL OR estat = ' + casos[k][1] + ')');
                if (+fila(b)[0] !== +esp || fila(b)[0] === null) return ko('Amb (' + casos[k].join(', ') + ') torna ' + vs(fila(b)[0]) + ' i haurien de ser ' + esp + '.');
              }
              return true;
            });
          },
          pista: '<code>WHERE (p_hotel IS NULL OR codi_hotel = p_hotel) AND (p_estat IS NULL OR estat = p_estat)</code>',
          solucio: pre(DL("CREATE PROCEDURE compta_reserves(IN p_hotel INT, IN p_estat VARCHAR(20), OUT p_n INT)\nBEGIN\n  SELECT COUNT(*) INTO p_n\n  FROM Reserves\n  WHERE (p_hotel IS NULL OR codi_hotel = p_hotel)\n    AND (p_estat IS NULL OR estat = p_estat);\nEND") + "\n\nCALL compta_reserves(NULL, 'cancelada', @n);\nSELECT @n;"),
          fes: F(WB(DL("CREATE PROCEDURE compta_reserves(IN p_hotel INT, IN p_estat VARCHAR(20), OUT p_n INT)\nBEGIN\n  SELECT COUNT(*) INTO p_n\n  FROM Reserves\n  WHERE (p_hotel IS NULL OR codi_hotel = p_hotel)\n    AND (p_estat IS NULL OR estat = p_estat);\nEND")), WB("CALL compta_reserves(NULL, 'cancelada', @n);\nSELECT @n;")),
          explica: 'Si el paràmetre és NULL, la primera part de l\'OR és certa i el filtre no fa res. Amb <code>codi_hotel = NULL</code> sol, la condició seria sempre desconeguda i no sortiria cap fila.' },
        { tipus: 'number',
          enunciat: 'Quantes reserves cancel·lades hi ha en total a la cadena?',
          ok: 14, unitat: 'reserves',
          pista: 'CALL compta_reserves(NULL, \'cancelada\', @n);',
          explica: 'Amb <code>p_hotel</code> a NULL es compten totes les reserves cancel·lades de tots els hotels.' }
      ] },

    /* ===================== Bloc 3 · Variables (4.3) ===================== */
    /* 16 */
    { id: 'p16', titol: 'Variables locals', icona: '📦', xp: 55, resum: 'DECLARE, SELECT … INTO i SET per a càlculs en diversos passos.',
      intro: 'Volem saber quin percentatge de reserves d\'un hotel s\'han cancel·lat. Són dos recomptes i una divisió: un bon cas per a variables locals.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>percentatge_cancelades(IN p_hotel INT, OUT p_pct DECIMAL(5,2))</code>. Declara <code>v_total</code> i <code>v_cancelades</code> (INT), omple-les amb dues consultes i deixa a <code>p_pct</code> el percentatge arrodonit a 2 decimals; si l\'hotel no té reserves, 0.',
          comprova(st) {
            const e = exigeix(st, 'percentatge_cancelades', ['IN', 'OUT']); if (e) return e;
            if (!/\bDECLARE\b/i.test(cos(st, 'percentatge_cancelades'))) return ko('Fes-ho amb variables locals (DECLARE v_total, v_cancelades INT).');
            return prova(st, ['CALL percentatge_cancelades(2, @a)', 'CALL percentatge_cancelades(18, @b)', 'CALL percentatge_cancelades(99, @c)', 'CALL percentatge_cancelades(7, @d)', 'SELECT @a, @b, @c, @d'], r => {
              const err = r.find(errDe); if (err) return ko('En cridar-lo falla: ' + msgErr(err.err));
              const [a, b, c, d] = fila(r[4]);
              const esp = h => val(st, "SELECT IF(COUNT(*) = 0, 0, ROUND(SUM(estat = 'cancelada') * 100 / COUNT(*), 2)) FROM Reserves WHERE codi_hotel = " + h);
              if (a === null || !nombres(a, esp(2))) return ko('Per a l\'hotel 2 torna ' + vs(a) + ' i hauria de ser ' + esp(2) + ' (2 de 8).');
              if (!nombres(b, 0)) return ko('Per a l\'hotel 18 (cap cancel·lada) torna ' + vs(b) + '.');
              if (c === null || !nombres(c, 0)) return ko('Per a un hotel sense reserves ha de tornar 0, no ' + vs(c) + ' (compte amb la divisió entre 0).');
              if (!nombres(d, esp(7))) return ko('Per a l\'hotel 7 torna ' + vs(d) + ' i hauria de ser ' + esp(7) + '.');
              return true;
            });
          },
          pista: '<code>DECLARE v_total, v_cancelades INT;</code>, dos <code>SELECT COUNT(*) INTO …</code> i <code>SET p_pct = IF(v_total = 0, 0, ROUND(v_cancelades * 100 / v_total, 2));</code>',
          solucio: pre(DL("CREATE PROCEDURE percentatge_cancelades(IN p_hotel INT, OUT p_pct DECIMAL(5,2))\nBEGIN\n  DECLARE v_total, v_cancelades INT;\n  SELECT COUNT(*) INTO v_total FROM Reserves WHERE codi_hotel = p_hotel;\n  SELECT COUNT(*) INTO v_cancelades FROM Reserves\n  WHERE codi_hotel = p_hotel AND estat = 'cancelada';\n  SET p_pct = IF(v_total = 0, 0, ROUND(v_cancelades * 100 / v_total, 2));\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE percentatge_cancelades(IN p_hotel INT, OUT p_pct DECIMAL(5,2))\nBEGIN\n  DECLARE v_total, v_cancelades INT;\n  SELECT COUNT(*) INTO v_total FROM Reserves WHERE codi_hotel = p_hotel;\n  SELECT COUNT(*) INTO v_cancelades FROM Reserves\n  WHERE codi_hotel = p_hotel AND estat = 'cancelada';\n  SET p_pct = IF(v_total = 0, 0, ROUND(v_cancelades * 100 / v_total, 2));\nEND"))),
          explica: 'Les variables locals només existeixen dins del bloc on es declaren. Sense <code>IF</code>, la divisió entre 0 donaria NULL (o l\'error 1365 amb <code>ERROR_FOR_DIVISION_BY_ZERO</code> en un INSERT o UPDATE).' }
      ] },
    /* 17 */
    { id: 'p17', titol: 'Diversos valors d\'un cop', icona: '🧺', xp: 55, resum: 'SELECT … INTO amb diverses variables.',
      intro: 'La fitxa d\'un client necessita tres dades: el nom complet, quantes reserves té i quant ha gastat.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>dades_client(IN p_client INT, OUT p_nom VARCHAR(250), OUT p_reserves INT, OUT p_gastat DECIMAL(12,2))</code>: el nom i els cognoms separats per un espai (<code>CONCAT_WS</code>), el nombre de reserves i la suma de l\'<code>import_final</code> de les que no estan cancel·lades (0 si no n\'hi ha). Prova-ho amb el client 133.',
          comprova(st) {
            const e = exigeix(st, 'dades_client', ['IN', 'OUT', 'OUT', 'OUT']); if (e) return e;
            return prova(st, ['CALL dades_client(133, @a, @b, @c)', 'SELECT @a, @b, @c', 'CALL dades_client(2582, @d, @e, @f)', 'SELECT @d, @e, @f', 'CALL dades_client(96, @g, @h, @i)', 'SELECT @g'], r => {
              const err = r.find(errDe); if (err) return ko('En cridar-lo falla: ' + msgErr(err.err));
              const [a, b, c] = fila(r[1]), [d, ee, f] = fila(r[3]), g = fila(r[5])[0];
              const esp = fila(q(st, "SELECT CONCAT_WS(' ', nom, cognoms), (SELECT COUNT(*) FROM Reserves WHERE codi_client = 133), (SELECT COALESCE(SUM(import_final), 0) FROM Reserves WHERE codi_client = 133 AND estat <> 'cancelada') FROM Clients WHERE codi_client = 133"));
              if (a !== esp[0]) return ko('El nom del client 133 surt com «' + vs(a) + '» i ha de ser «' + esp[0] + '».');
              if (+b !== +esp[1]) return ko('El client 133 té ' + esp[1] + ' reserves i p_reserves val ' + vs(b) + '.');
              if (!nombres(c, esp[2])) return ko('El client 133 ha gastat ' + esp[2] + ' i p_gastat val ' + vs(c) + '.');
              if (+ee !== 0 || !nombres(f, 0)) return ko('Per al client 2582 (sense reserves) ha de tornar 0 i 0.00 (ara ' + vs(ee) + ' i ' + vs(f) + ').');
              if (g !== 'Irene Rodríguez Iglesias') return ko('El nom del client 96 hauria de ser «Irene Rodríguez Iglesias» (ara «' + vs(g) + '»).');
              if (!cridaFeta(st, 'dades_client', x => !x.err)) return buit('Correcte. Ara crida\'l per al client 133.');
              return true;
            });
          },
          pista: 'Un <code>SELECT … INTO p_nom FROM Clients …</code> i un altre amb <code>COUNT(*)</code> i <code>SUM(IF(estat &lt;&gt; \'cancelada\', import_final, 0))</code> cap a dues variables.',
          solucio: pre(DL("CREATE PROCEDURE dades_client(IN p_client INT, OUT p_nom VARCHAR(250),\n                              OUT p_reserves INT, OUT p_gastat DECIMAL(12,2))\nBEGIN\n  SELECT CONCAT_WS(' ', nom, cognoms) INTO p_nom\n  FROM Clients WHERE codi_client = p_client;\n  SELECT COUNT(*), COALESCE(SUM(IF(estat <> 'cancelada', import_final, 0)), 0)\n  INTO p_reserves, p_gastat\n  FROM Reserves WHERE codi_client = p_client;\nEND") + '\n\nCALL dades_client(133, @nom, @n, @gastat);\nSELECT @nom, @n, @gastat;'),
          fes: F(...TS(DL("CREATE PROCEDURE dades_client(IN p_client INT, OUT p_nom VARCHAR(250),\n                              OUT p_reserves INT, OUT p_gastat DECIMAL(12,2))\nBEGIN\n  SELECT CONCAT_WS(' ', nom, cognoms) INTO p_nom\n  FROM Clients WHERE codi_client = p_client;\n  SELECT COUNT(*), COALESCE(SUM(IF(estat <> 'cancelada', import_final, 0)), 0)\n  INTO p_reserves, p_gastat\n  FROM Reserves WHERE codi_client = p_client;\nEND")), T('CALL dades_client(133, @nom, @n, @gastat);'), T('SELECT @nom, @n, @gastat;')),
          explica: 'Les columnes del <code>SELECT</code> van a les variables de l\'<code>INTO</code> per ordre. Han de coincidir en nombre (si no, error 1222).' }
      ] },
    /* 18 */
    { id: 'p18', titol: 'Quan no hi ha cap fila', icona: '🫙', xp: 60, resum: 'SELECT … INTO amb zero files o amb més d\'una.',
      intro: 'El procediment <code>preu_servei</code> busca el preu d\'un servei a partir del principi del nom. A vegades funciona, a vegades no.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p18', ["CREATE PROCEDURE preu_servei(IN p_nom VARCHAR(100), OUT p_preu DECIMAL(8,2))\nBEGIN\n  SELECT preu INTO p_preu FROM Serveis WHERE nom LIKE CONCAT(p_nom, '%');\nEND"]); lab.refresca(); },
          enunciat: 'Crida <code>preu_servei</code> amb <code>\'Circuit\'</code>, amb <code>\'Lloguer\'</code> i amb <code>\'Iot\'</code>, i mira què passa en cada cas (<code>SHOW WARNINGS</code> després de l\'últim).',
          comprova(st) {
            const ok = cridaFeta(st, 'preu_servei', x => !x.err && /circuit/i.test((x.args || [])[0] || ''));
            const multi = cridaFeta(st, 'preu_servei', x => x.err && x.err.codi === 1172);
            const cap = cridaFeta(st, 'preu_servei', x => !x.err && /iot/i.test((x.args || [])[0] || ''));
            if (!ok) return buit('Encara no l\'has cridat amb \'Circuit\'.');
            if (!multi) return buit('Encara no l\'has cridat amb \'Lloguer\'.');
            if (!cap) return buit('Encara no l\'has cridat amb \'Iot\'.');
            if (!sqlFet(st, /^\s*SHOW\s+WARNINGS/i, x => x.n > cap.n)) return buit('Mira l\'avís de l\'última crida amb SHOW WARNINGS.');
            return true;
          },
          pista: '<code>CALL preu_servei(\'Circuit\', @p); SELECT @p;</code>, i el mateix amb els altres dos noms.',
          solucio: pre("CALL preu_servei('Circuit', @p);  SELECT @p;   -- 30.00\nCALL preu_servei('Lloguer', @p);                 -- ERROR 1172\nCALL preu_servei('Iot', @p);      SHOW WARNINGS; -- 1329 No data"),
          fes: F(ROOTM, T("CALL preu_servei('Circuit', @p);"), T('SELECT @p;'), T("CALL preu_servei('Lloguer', @p);"), T("CALL preu_servei('Iot', @p);"), T('SHOW WARNINGS;')),
          explica: 'Amb una fila, la variable rep el valor. Amb tres (<i>Lloguer de bicicletes, de patinet, de tovalloles</i>), error 1172. Amb cap, no hi ha error: només l\'avís 1329 i la variable no canvia.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Després de <code>CALL preu_servei(\'Iot\', @p)</code>, quant val <code>@p</code>?',
          ops: ['NULL: p_preu és OUT i el SELECT … INTO no l\'ha tocat', '30.00, el valor de la crida anterior', '0, perquè MySQL inicialitza els números a zero', 'No es pot saber: la crida s\'ha aturat amb un error abans'],
          pista: 'Recorda com comença un paràmetre OUT.',
          explica: 'p_preu comença a NULL i el <code>SELECT … INTO</code> sense files no el toca. Si fos una variable local amb un <code>DEFAULT</code>, o dins d\'un bucle, conservaria el valor anterior: per això cal comprovar si és NULL.' },
        { tipus: 'lab',
          enunciat: 'Corregeix <code>preu_servei</code> perquè, si diversos serveis comencen igual, torni el preu del primer per ordre alfabètic, i NULL si no n\'hi ha cap.',
          comprova(st) {
            const e = exigeix(st, 'preu_servei', ['IN', 'OUT']); if (e) return e;
            return prova(st, ["CALL preu_servei('Lloguer', @a)", "CALL preu_servei('Circuit', @b)", "SET @c = 5", "CALL preu_servei('Iot', @c)", 'SELECT @a, @b, @c'], r => {
              const err = r.find(errDe); if (err) return ko('En cridar-lo falla: ' + msgErr(err.err));
              const [a, b, c] = fila(r[4]);
              if (!nombres(a, 15)) return ko('Amb \'Lloguer\' ha de tornar 15.00 (Lloguer de bicicletes) i torna ' + vs(a) + '.');
              if (!nombres(b, 30)) return ko('Amb \'Circuit\' ha de tornar 30.00 i torna ' + vs(b) + '.');
              if (c !== null) return ko('Amb \'Iot\' ha de tornar NULL i torna ' + c + '.');
              return true;
            });
          },
          pista: 'Afegeix <code>ORDER BY nom LIMIT 1</code> a la consulta.',
          solucio: pre(DLD('preu_servei', "CREATE PROCEDURE preu_servei(IN p_nom VARCHAR(100), OUT p_preu DECIMAL(8,2))\nBEGIN\n  SELECT preu INTO p_preu\n  FROM Serveis\n  WHERE nom LIKE CONCAT(p_nom, '%')\n  ORDER BY nom\n  LIMIT 1;\nEND")),
          fes: F(...TS(DLD('preu_servei', "CREATE PROCEDURE preu_servei(IN p_nom VARCHAR(100), OUT p_preu DECIMAL(8,2))\nBEGIN\n  SELECT preu INTO p_preu\n  FROM Serveis\n  WHERE nom LIKE CONCAT(p_nom, '%')\n  ORDER BY nom\n  LIMIT 1;\nEND"))),
          explica: '<code>LIMIT 1</code> garanteix com a molt una fila, i <code>ORDER BY</code> decideix quina. Sense <code>ORDER BY</code>, la «primera» fila no està definida.' }
      ] },
    /* 19 */
    { id: 'p19', titol: 'El perill dels noms repetits', icona: '🪞', xp: 60, resum: 'Un paràmetre amb nom de columna canvia el sentit de la consulta.',
      intro: 'El procediment <code>habitacions_hotel</code> diu que l\'hotel 2 té massa habitacions.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p19', ["CREATE PROCEDURE habitacions_hotel(IN codi_hotel INT)\nBEGIN\n  SELECT COUNT(*) AS habitacions FROM Habitacions WHERE codi_hotel = codi_hotel;\nEND"]); lab.refresca(); },
          enunciat: 'Crida <code>habitacions_hotel(2)</code>.',
          comprova(st) { return cridaFeta(st, 'habitacions_hotel', x => !x.err) ? true : buit('Encara no l\'has cridat.'); },
          pista: '<code>CALL habitacions_hotel(2);</code>',
          solucio: pre('CALL habitacions_hotel(2);'),
          fes: F(WB('CALL habitacions_hotel(2);')),
          explica: 'Surten 597 habitacions: totes les de la mostra. No hi ha cap error ni cap avís.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Per què compta totes les habitacions?',
          ops: ['A la consulta, codi_hotel és el paràmetre als dos costats: sempre és cert', 'COUNT(*) no té en compte el WHERE dins d\'un procediment', 'El paràmetre IN no es pot fer servir en un WHERE de cap consulta', 'MySQL ignora els paràmetres de tipus INT dins de les consultes de selecció'],
          pista: 'Quan un nom pot ser una variable o una columna, quina guanya?',
          explica: 'Dins d\'un procediment, si una variable o un paràmetre es diu igual que una columna, guanya la variable. <code>codi_hotel = codi_hotel</code> compara el 2 amb ell mateix.' },
        { tipus: 'lab',
          enunciat: 'Corregeix <code>habitacions_hotel</code>: el paràmetre s\'ha de dir <code>p_hotel</code>.',
          comprova(st) {
            const e = exigeix(st, 'habitacions_hotel', ['IN']); if (e) return e;
            if (low(rut(st, 'habitacions_hotel').params[0].nom) !== 'p_hotel') return buit('El paràmetre encara es diu ' + rut(st, 'habitacions_hotel').params[0].nom + '.');
            return prova(st, ['CALL habitacions_hotel(2)', 'CALL habitacions_hotel(18)'], ([a, b]) => {
              if (a.err || b.err) return ko('En cridar-lo falla: ' + msgErr((a.err || b.err)));
              const n = x => res(x)[0] && res(x)[0].rows[0] ? +res(x)[0].rows[0][0] : null;
              if (n(a) !== 42) return ko('L\'hotel 2 té 42 habitacions i en surten ' + vs(n(a)) + '.');
              if (n(b) !== 68) return ko('L\'hotel 18 té 68 habitacions i en surten ' + vs(n(b)) + '.');
              return true;
            });
          },
          pista: '<code>CREATE PROCEDURE habitacions_hotel(IN p_hotel INT)</code> i <code>WHERE codi_hotel = p_hotel</code>.',
          solucio: pre(DLD('habitacions_hotel', "CREATE PROCEDURE habitacions_hotel(IN p_hotel INT)\nBEGIN\n  SELECT COUNT(*) AS habitacions FROM Habitacions WHERE codi_hotel = p_hotel;\nEND")),
          fes: F(WB(DLD('habitacions_hotel', "CREATE PROCEDURE habitacions_hotel(IN p_hotel INT)\nBEGIN\n  SELECT COUNT(*) AS habitacions FROM Habitacions WHERE codi_hotel = p_hotel;\nEND"))),
          explica: 'Els prefixos <code>p_</code> i <code>v_</code> no són estètica: eviten que un paràmetre s\'amagui darrere d\'una columna sense cap avís.' }
      ] },
    /* 20 */
    { id: 'p20', titol: 'Locals i de sessió', icona: '🧮', xp: 55, resum: 'Variables locals (DECLARE) i de sessió (@nom).',
      intro: 'Volem comptar quantes vegades s\'ha cridat un procediment durant la connexió.',
      lab: LAB_T,
      passos: [
        { tipus: 'choice', pos: 2,
          enunciat: '<code>SET @c = 10;</code> i <code>prova()</code> fa <code>DECLARE c INT DEFAULT 0; SET c = c + 1; SET @c = @c + 1; SELECT c, @c;</code>. Què mostra la segona crida a <code>prova()</code>?',
          ops: ['c = 1 i @c = 12', 'c = 2 i @c = 12', 'c = 1 i @c = 11', 'c = 2 i @c = NULL'],
          pista: 'La local torna a començar a cada crida; la de sessió viu tota la connexió.',
          explica: 'La variable local es crea a cada crida amb el seu <code>DEFAULT</code>. La de sessió continua comptant: 11 a la primera crida i 12 a la segona.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>compta_crides()</code>, que sumi 1 a la variable de sessió <code>@crides</code> (si encara no existeix, ha de quedar a 1) i en mostri el valor amb el nom de columna <code>crides</code>. Crida\'l tres vegades.',
          comprova(st) {
            const e = exigeix(st, 'compta_crides', []); if (e) return e;
            return prova(st, ['CALL compta_crides()', 'CALL compta_crides()', 'SELECT @crides'], ([a, b, c]) => {
              if (a.err || b.err) return ko('En cridar-lo falla: ' + msgErr(a.err || b.err));
              if (fila(c)[0] === null) return ko('Després de dues crides en una connexió nova, @crides val NULL: si encara no té valor, comença a 0 (IFNULL).');
              if (+fila(c)[0] !== 2) return ko('Després de dues crides en una connexió nova, @crides hauria de valer 2 i val ' + fila(c)[0] + '.');
              const x = res(b)[0]; if (!x || low(x.cols[0]) !== 'crides' || +x.rows[0][0] !== 2) return ko('Cada crida ha de mostrar el valor en una columna anomenada crides.');
              const n = st.log.filter(z => z.on !== 'prep' && z.tipus === 'call' && low(z.nom) === 'compta_crides' && !z.err).length;
              if (n < 3) return buit('Correcte. Ara crida\'l tres vegades (portes ' + n + ').');
              return true;
            });
          },
          pista: '<code>SET @crides = IFNULL(@crides, 0) + 1; SELECT @crides AS crides;</code>',
          solucio: pre(DL("CREATE PROCEDURE compta_crides()\nBEGIN\n  SET @crides = IFNULL(@crides, 0) + 1;\n  SELECT @crides AS crides;\nEND") + '\n\nCALL compta_crides();\nCALL compta_crides();\nCALL compta_crides();'),
          fes: F(...TS(DL("CREATE PROCEDURE compta_crides()\nBEGIN\n  SET @crides = IFNULL(@crides, 0) + 1;\n  SELECT @crides AS crides;\nEND")), T('CALL compta_crides();'), T('CALL compta_crides();'), T('CALL compta_crides();')),
          explica: 'Una variable de sessió no es declara i val NULL fins que s\'hi assigna res. És útil per a aquests comptadors o per recollir paràmetres OUT, però per als càlculs interns és millor una variable local: un error d\'escriptura (<code>@crieds</code>) no dona cap error.' }
      ] },
    /* 21 */
    { id: 'p21', titol: 'Tipus de les variables', icona: '🔢', xp: 60, resum: 'Els paràmetres i les variables tenen tipus, com les columnes.',
      intro: 'Els preus del catàleg no porten l\'IVA. Necessitem un procediment petit que el calculi i que altres procediments puguin reutilitzar.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>preu_amb_iva(IN p_preu DECIMAL(10,2), IN p_iva DECIMAL(4,2), OUT p_total DECIMAL(10,2))</code>: el preu amb el percentatge d\'IVA aplicat, arrodonit a 2 decimals.',
          comprova(st) {
            const e = exigeix(st, 'preu_amb_iva', ['IN', 'IN', 'OUT']); if (e) return e;
            const R = rut(st, 'preu_amb_iva');
            if (R.params[2].tc.k !== 'dec' || R.params[2].tc.s !== 2) return ko('p_total ha de ser DECIMAL(10,2) i és ' + R.params[2].tc.t + '.');
            return prova(st, ['CALL preu_amb_iva(100, 21, @a)', 'CALL preu_amb_iva(17.60, 10, @b)', 'CALL preu_amb_iva(38, 10, @c)', 'SELECT @a, @b, @c'], r => {
              const err = r.find(errDe); if (err) return ko('En cridar-lo falla: ' + msgErr(err.err));
              const [a, b, c] = fila(r[3]);
              if (!nombres(a, 121)) return ko('100 amb un 21 % ha de ser 121.00 i surt ' + vs(a) + '.');
              if (!nombres(b, 19.36)) return ko('17.60 amb un 10 % ha de ser 19.36 i surt ' + vs(b) + '.');
              if (!nombres(c, 41.8)) return ko('38 amb un 10 % ha de ser 41.80 i surt ' + vs(c) + '.');
              return true;
            });
          },
          pista: '<code>SET p_total = ROUND(p_preu * (1 + p_iva / 100), 2);</code>',
          solucio: pre(DL(P_PREU_IVA)),
          fes: F(WB(DL(P_PREU_IVA))),
          explica: 'Com que p_total és <code>DECIMAL(10,2)</code>, MySQL arrodoniria igualment a 2 decimals en desar-hi el valor; amb <code>ROUND</code> queda explícit.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Què passa amb <code>CALL preu_amb_iva(\'gratis\', 21, @t);</code>?',
          ops: ['ERROR 1366: \'gratis\' no és un valor vàlid per a p_preu', '@t val 0.00, perquè \'gratis\' es converteix a 0', '@t val NULL, sense cap error', 'Funciona: MySQL ignora el tipus dels paràmetres IN quan són de text'],
          pista: 'Un paràmetre es comporta com una columna del seu tipus.',
          explica: 'En mode estricte, assignar un text que no és un número a un paràmetre <code>DECIMAL</code> dona l\'error 1366 (<i>Incorrect decimal value: \'gratis\' for column \'p_preu\' at row 1</i>), com passaria en una columna.' }
      ] },

    /* ===================== Bloc 4 · Control de flux (4.4) ===================== */
    /* 22 */
    { id: 'p22', titol: 'IF … ELSEIF', icona: '🔀', xp: 60, resum: 'Classifica reserves amb una cadena de condicions.',
      intro: 'Màrqueting classifica les reserves segons el nombre de nits: escapada (fins a 2), estada curta (fins a 6) i estada llarga (7 o més).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>classifica_reserva(IN p_codi INT, OUT p_tipus VARCHAR(20))</code> que deixi a <code>p_tipus</code> <code>escapada</code>, <code>estada curta</code>, <code>estada llarga</code> o, si la reserva no existeix, <code>no existeix</code>. Fes servir <code>nombre_nits</code>.',
          comprova(st) {
            const e = exigeix(st, 'classifica_reserva', ['IN', 'OUT']); if (e) return e;
            const casos = [[5454, 'escapada'], [5291, 'escapada'], [4892, 'estada curta'], [5343, 'estada curta'], [4088, 'estada llarga'], [999999, 'no existeix']];
            return prova(st, casos.flatMap(([c], k) => ['CALL classifica_reserva(' + c + ', @t' + k + ')', 'SELECT @t' + k]), r => {
              for (let k = 0; k < casos.length; k++) {
                if (r[2 * k].err) return ko('Amb la reserva ' + casos[k][0] + ' falla: ' + msgErr(r[2 * k].err));
                const v = fila(r[2 * k + 1])[0];
                if (v !== casos[k][1]) return ko('La reserva ' + casos[k][0] + (k < 5 ? ' (' + val(st, 'SELECT nombre_nits FROM Reserves WHERE codi_reserva = ' + casos[k][0]) + ' nits)' : '') + ' surt com «' + vs(v) + '» i ha de ser «' + casos[k][1] + '».');
              }
              return true;
            });
          },
          pista: 'Primer comprova si <code>v_nits IS NULL</code> (no existeix); després <code>ELSEIF v_nits &lt;= 2</code>, <code>ELSEIF v_nits &lt;= 6</code> i <code>ELSE</code>.',
          solucio: pre(DL("CREATE PROCEDURE classifica_reserva(IN p_codi INT, OUT p_tipus VARCHAR(20))\nBEGIN\n  DECLARE v_nits INT;\n  SELECT nombre_nits INTO v_nits FROM Reserves WHERE codi_reserva = p_codi;\n  IF v_nits IS NULL THEN\n    SET p_tipus = 'no existeix';\n  ELSEIF v_nits <= 2 THEN\n    SET p_tipus = 'escapada';\n  ELSEIF v_nits <= 6 THEN\n    SET p_tipus = 'estada curta';\n  ELSE\n    SET p_tipus = 'estada llarga';\n  END IF;\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE classifica_reserva(IN p_codi INT, OUT p_tipus VARCHAR(20))\nBEGIN\n  DECLARE v_nits INT;\n  SELECT nombre_nits INTO v_nits FROM Reserves WHERE codi_reserva = p_codi;\n  IF v_nits IS NULL THEN\n    SET p_tipus = 'no existeix';\n  ELSEIF v_nits <= 2 THEN\n    SET p_tipus = 'escapada';\n  ELSEIF v_nits <= 6 THEN\n    SET p_tipus = 'estada curta';\n  ELSE\n    SET p_tipus = 'estada llarga';\n  END IF;\nEND"))),
          explica: 'Les condicions s\'avaluen en ordre i només s\'executa la primera branca certa. Que la reserva no existeixi ho sabem perquè v_nits s\'ha quedat a NULL.' }
      ] },
    /* 23 */
    { id: 'p23', titol: 'CASE de cerca', icona: '📅', xp: 60, resum: 'La sentència CASE com a alternativa a IF … ELSEIF.',
      intro: 'Els preus depenen de la temporada: alta al juliol i l\'agost, mitjana al maig, el juny i el setembre, i baixa la resta de l\'any.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>nom_temporada(IN p_data DATE, OUT p_temporada VARCHAR(10))</code> amb una sentència <code>CASE</code> que deixi <code>alta</code>, <code>mitjana</code> o <code>baixa</code>.',
          comprova(st) {
            const e = exigeix(st, 'nom_temporada', ['IN', 'OUT']); if (e) return e;
            if (!/\bCASE\b/i.test(cos(st, 'nom_temporada'))) return ko('Fes-ho amb una sentència CASE.');
            const casos = [['2027-08-15', 'alta'], ['2027-07-01', 'alta'], ['2027-05-01', 'mitjana'], ['2027-09-30', 'mitjana'], ['2027-12-01', 'baixa'], ['2027-04-30', 'baixa']];
            return prova(st, casos.flatMap(([d], k) => ["CALL nom_temporada('" + d + "', @t" + k + ')', 'SELECT @t' + k]), r => {
              for (let k = 0; k < casos.length; k++) {
                if (r[2 * k].err) return ko('Amb ' + casos[k][0] + ' falla: ' + msgErr(r[2 * k].err));
                if (fila(r[2 * k + 1])[0] !== casos[k][1]) return ko('El ' + casos[k][0] + ' surt com a temporada «' + vs(fila(r[2 * k + 1])[0]) + '» i és «' + casos[k][1] + '».');
              }
              return true;
            });
          },
          pista: '<code>CASE WHEN MONTH(p_data) IN (7, 8) THEN SET p_temporada = \'alta\'; WHEN … ELSE … END CASE;</code>',
          solucio: pre(DL("CREATE PROCEDURE nom_temporada(IN p_data DATE, OUT p_temporada VARCHAR(10))\nBEGIN\n  CASE\n    WHEN MONTH(p_data) IN (7, 8) THEN SET p_temporada = 'alta';\n    WHEN MONTH(p_data) IN (5, 6, 9) THEN SET p_temporada = 'mitjana';\n    ELSE SET p_temporada = 'baixa';\n  END CASE;\nEND")),
          fes: F(...TS(DL("CREATE PROCEDURE nom_temporada(IN p_data DATE, OUT p_temporada VARCHAR(10))\nBEGIN\n  CASE\n    WHEN MONTH(p_data) IN (7, 8) THEN SET p_temporada = 'alta';\n    WHEN MONTH(p_data) IN (5, 6, 9) THEN SET p_temporada = 'mitjana';\n    ELSE SET p_temporada = 'baixa';\n  END CASE;\nEND"))),
          explica: 'La forma de cerca (<code>CASE WHEN condició</code>) equival a un IF … ELSEIF. La sentència acaba amb <code>END CASE</code>, no amb <code>END</code>.' },
        { tipus: 'buits',
          enunciat: 'Completa la versió amb l\'expressió CASE, en una sola assignació.',
          plantilla: 'SET p_temporada = {0}\n  WHEN MONTH(p_data) IN (7, 8) THEN \'alta\'\n  WHEN MONTH(p_data) IN (5, 6, 9) THEN \'mitjana\'\n  {1} \'baixa\'\n{2};',
          opcions: [['CASE', 'IF', 'WHEN', 'SWITCH'], ['ELSE', 'THEN', 'DEFAULT', 'OTHERWISE'], ['END', 'END CASE', 'END IF', ';']],
          ok: [0, 0, 0],
          pista: 'L\'expressió CASE retorna un valor i acaba amb END.',
          explica: 'L\'expressió CASE (dins d\'un SET o d\'un SELECT) acaba amb <code>END</code>; la sentència CASE, amb <code>END CASE</code>.' }
      ] },
    /* 24 */
    { id: 'p24', titol: 'CASE sense ELSE', icona: '🕳️', xp: 65, resum: 'Una sentència CASE sense ELSE pot donar l\'error 1339.',
      intro: 'El procediment <code>descripcio_canal</code> tradueix el canal d\'una reserva a un text per als informes.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p24', ["CREATE PROCEDURE descripcio_canal(IN p_canal VARCHAR(20), OUT p_desc VARCHAR(40))\nBEGIN\n  CASE p_canal\n    WHEN 'web' THEN SET p_desc = 'Web pròpia';\n    WHEN 'booking' THEN SET p_desc = 'Portal extern';\n    WHEN 'expedia' THEN SET p_desc = 'Portal extern';\n  END CASE;\nEND"]); lab.refresca(); },
          enunciat: 'Crida <code>descripcio_canal</code> amb <code>\'web\'</code> i amb <code>\'telefon\'</code>.',
          comprova(st) {
            if (!cridaFeta(st, 'descripcio_canal', x => !x.err && /web/i.test((x.args || [])[0] || ''))) return buit('Encara no l\'has cridat amb \'web\'.');
            if (!cridaFeta(st, 'descripcio_canal', x => x.err && x.err.codi === 1339)) return buit('Ara crida\'l amb \'telefon\'.');
            return true;
          },
          pista: '<code>CALL descripcio_canal(\'telefon\', @d);</code>',
          solucio: pre("CALL descripcio_canal('web', @d);\nCALL descripcio_canal('telefon', @d);   -- ERROR 1339"),
          fes: F(ROOTM, T("CALL descripcio_canal('web', @d);"), T("CALL descripcio_canal('telefon', @d);")),
          explica: 'ERROR 1339 (20000): <i>Case not found for CASE statement</i>. Cap WHEN coincideix i no hi ha ELSE.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'I si fos l\'expressió CASE dins d\'un SELECT, sense ELSE i sense cap WHEN que coincideixi?',
          ops: ['Retornaria NULL, sense error', 'Donaria el mateix error 1339', 'Retornaria el valor del primer WHEN', 'Retornaria una cadena buida'],
          pista: 'L\'expressió i la sentència es comporten diferent.',
          explica: 'L\'expressió CASE sense ELSE retorna NULL. La sentència CASE executa instruccions, i si cap branca no s\'aplica, MySQL ho considera un error.' },
        { tipus: 'lab',
          enunciat: 'Corregeix <code>descripcio_canal</code> perquè qualsevol altre canal tingui la descripció <code>Altres canals</code>.',
          comprova(st) {
            const e = exigeix(st, 'descripcio_canal', ['IN', 'OUT']); if (e) return e;
            return prova(st, ["CALL descripcio_canal('telefon', @a)", "CALL descripcio_canal('web', @b)", "CALL descripcio_canal('expedia', @c)", 'SELECT @a, @b, @c'], r => {
              const err = r.find(errDe); if (err) return ko('En cridar-lo falla: ' + msgErr(err.err));
              const [a, b, c] = fila(r[3]);
              if (a !== 'Altres canals') return ko('Amb \'telefon\' surt «' + vs(a) + '» i ha de ser «Altres canals».');
              if (b !== 'Web pròpia' || c !== 'Portal extern') return ko('Els canals que ja funcionaven han de continuar igual.');
              return true;
            });
          },
          pista: 'Afegeix <code>ELSE SET p_desc = \'Altres canals\';</code> abans de <code>END CASE</code>.',
          solucio: pre(DLD('descripcio_canal', "CREATE PROCEDURE descripcio_canal(IN p_canal VARCHAR(20), OUT p_desc VARCHAR(40))\nBEGIN\n  CASE p_canal\n    WHEN 'web' THEN SET p_desc = 'Web pròpia';\n    WHEN 'booking' THEN SET p_desc = 'Portal extern';\n    WHEN 'expedia' THEN SET p_desc = 'Portal extern';\n    ELSE SET p_desc = 'Altres canals';\n  END CASE;\nEND")),
          fes: F(...TS(DLD('descripcio_canal', "CREATE PROCEDURE descripcio_canal(IN p_canal VARCHAR(20), OUT p_desc VARCHAR(40))\nBEGIN\n  CASE p_canal\n    WHEN 'web' THEN SET p_desc = 'Web pròpia';\n    WHEN 'booking' THEN SET p_desc = 'Portal extern';\n    WHEN 'expedia' THEN SET p_desc = 'Portal extern';\n    ELSE SET p_desc = 'Altres canals';\n  END CASE;\nEND"))),
          explica: 'Una sentència CASE ha de tenir sempre un ELSE, encara que sigui per fer res (<code>ELSE BEGIN END;</code>).' }
      ] },
    /* 25 */
    { id: 'p25', titol: 'WHILE dia a dia', icona: '📆', xp: 70, resum: 'Un bucle WHILE i una taula temporal per construir un informe.',
      intro: 'Recepció vol saber, per a cada dia d\'una setmana, quantes reserves comencen en un hotel.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>entrades_setmana(IN p_hotel INT, IN p_inici DATE)</code>. Amb un <code>WHILE</code> que vagi de <code>p_inici</code> fins a 6 dies després, desa a una taula temporal <code>tmp_entrades(dia DATE, entrades INT)</code> quantes reserves no cancel·lades de l\'hotel tenen aquella <code>data_entrada</code>. Al final, mostra la taula ordenada per dia.',
          comprova(st) {
            const e = exigeix(st, 'entrades_setmana', ['IN', 'IN']); if (e) return e;
            if (!/\bWHILE\b/i.test(cos(st, 'entrades_setmana'))) return ko('Fes-ho amb un bucle WHILE.');
            return prova(st, ["CALL entrades_setmana(4, '2027-03-01')", "CALL entrades_setmana(4, '2027-03-01')", "CALL entrades_setmana(37, '2026-12-28')"], ([a, b, c]) => {
              if (a.err) return ko('En cridar-lo falla: ' + msgErr(a.err));
              if (b.err) return ko('La segona crida falla (' + msgErr(b.err) + '): esborra la taula temporal al principi amb DROP TEMPORARY TABLE IF EXISTS.');
              const chk = (r, h, ini) => {
                const x = res(r)[res(r).length - 1]; if (!x) return 'no torna cap resultat';
                if (x.rows.length !== 7) return 'torna ' + x.rows.length + ' dies en lloc de 7';
                for (let k = 0; k < 7; k++) {
                  const dia = val(st, "SELECT DATE_ADD('" + ini + "', INTERVAL " + k + ' DAY)');
                  const n = val(st, 'SELECT COUNT(*) FROM Reserves WHERE codi_hotel = ' + h + " AND data_entrada = '" + dia + "' AND estat <> 'cancelada'");
                  if (String(x.rows[k][0]) !== String(dia) || +x.rows[k][1] !== +n) return 'el dia ' + dia + ' hauria de tenir ' + n + ' entrades (surt ' + x.rows[k].join(' · ') + ')';
                }
                return null;
              };
              const m1 = chk(a, 4, '2027-03-01'); if (m1) return ko('Hotel 4 des del 2027-03-01: ' + m1 + '.');
              const m2 = chk(c, 37, '2026-12-28'); if (m2) return ko('Hotel 37 des del 2026-12-28: ' + m2 + '.');
              return true;
            });
          },
          pista: 'Declara <code>v_dia DATE DEFAULT p_inici</code>; <code>WHILE v_dia &lt; p_inici + INTERVAL 7 DAY DO … SET v_dia = v_dia + INTERVAL 1 DAY; END WHILE;</code>',
          solucio: pre(DL("CREATE PROCEDURE entrades_setmana(IN p_hotel INT, IN p_inici DATE)\nBEGIN\n  DECLARE v_dia DATE DEFAULT p_inici;\n  DROP TEMPORARY TABLE IF EXISTS tmp_entrades;\n  CREATE TEMPORARY TABLE tmp_entrades (dia DATE, entrades INT);\n  WHILE v_dia < p_inici + INTERVAL 7 DAY DO\n    INSERT INTO tmp_entrades\n    SELECT v_dia, COUNT(*) FROM Reserves\n    WHERE codi_hotel = p_hotel AND data_entrada = v_dia AND estat <> 'cancelada';\n    SET v_dia = v_dia + INTERVAL 1 DAY;\n  END WHILE;\n  SELECT dia, entrades FROM tmp_entrades ORDER BY dia;\nEND") + "\n\nCALL entrades_setmana(4, '2027-03-01');"),
          fes: F(WB(DL("CREATE PROCEDURE entrades_setmana(IN p_hotel INT, IN p_inici DATE)\nBEGIN\n  DECLARE v_dia DATE DEFAULT p_inici;\n  DROP TEMPORARY TABLE IF EXISTS tmp_entrades;\n  CREATE TEMPORARY TABLE tmp_entrades (dia DATE, entrades INT);\n  WHILE v_dia < p_inici + INTERVAL 7 DAY DO\n    INSERT INTO tmp_entrades\n    SELECT v_dia, COUNT(*) FROM Reserves\n    WHERE codi_hotel = p_hotel AND data_entrada = v_dia AND estat <> 'cancelada';\n    SET v_dia = v_dia + INTERVAL 1 DAY;\n  END WHILE;\n  SELECT dia, entrades FROM tmp_entrades ORDER BY dia;\nEND")), WB("CALL entrades_setmana(4, '2027-03-01');")),
          explica: 'Una taula temporal només la veu la teva connexió i desapareix quan es tanca. <code>CREATE TEMPORARY TABLE</code> no fa COMMIT implícit, a diferència de <code>CREATE TABLE</code>.' }
      ] },
    /* 26 */
    { id: 'p26', titol: 'REPEAT i el seu defecte', icona: '🔁', xp: 65, resum: 'REPEAT s\'executa almenys una vegada; WHILE pot no entrar-hi mai.',
      intro: 'El procediment <code>nits_fins_a_import</code> calcula quantes nits es poden pagar amb un pressupost.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p26', ["CREATE PROCEDURE nits_fins_a_import(IN p_preu DECIMAL(8,2), IN p_pressupost DECIMAL(10,2))\nBEGIN\n  DECLARE v_nits INT DEFAULT 0;\n  DECLARE v_total DECIMAL(10,2) DEFAULT 0;\n  REPEAT\n    SET v_nits = v_nits + 1;\n    SET v_total = v_total + p_preu;\n  UNTIL v_total + p_preu > p_pressupost END REPEAT;\n  SELECT v_nits AS nits, v_total AS cost;\nEND"]); lab.refresca(); },
          enunciat: 'Prova <code>nits_fins_a_import(95, 500)</code> i <code>nits_fins_a_import(95, 50)</code>.',
          comprova(st) {
            if (!cridaFeta(st, 'nits_fins_a_import', x => !x.err && (x.args || [])[1] === '500')) return buit('Encara no l\'has cridat amb un pressupost de 500.');
            if (!cridaFeta(st, 'nits_fins_a_import', x => !x.err && (x.args || [])[1] === '50')) return buit('Ara prova-ho amb un pressupost de 50.');
            return true;
          },
          pista: '<code>CALL nits_fins_a_import(95, 50);</code>',
          solucio: pre('CALL nits_fins_a_import(95, 500);   -- 5 nits, 475.00\nCALL nits_fins_a_import(95, 50);    -- 1 nit, 95.00 (!)'),
          fes: F(ROOTM, T('CALL nits_fins_a_import(95, 500);'), T('CALL nits_fins_a_import(95, 50);')),
          explica: 'Amb 50 € diu que hi cap una nit de 95 €: el cos d\'un REPEAT s\'executa sempre una primera vegada abans de comprovar la condició.' },
        { tipus: 'lab',
          enunciat: 'Torna a crear <code>nits_fins_a_import</code> amb un <code>WHILE</code> perquè, si el pressupost no arriba per a cap nit, torni 0 nits i 0.00.',
          comprova(st) {
            const e = exigeix(st, 'nits_fins_a_import', ['IN', 'IN']); if (e) return e;
            if (!/\bWHILE\b/i.test(cos(st, 'nits_fins_a_import'))) return buit('Encara fa servir REPEAT: canvia\'l per un WHILE.');
            return prova(st, ['CALL nits_fins_a_import(95, 500)', 'CALL nits_fins_a_import(95, 50)', 'CALL nits_fins_a_import(100, 300)'], r => {
              const err = r.find(errDe); if (err) return ko('En cridar-lo falla: ' + msgErr(err.err));
              const v = x => { const y = res(x)[0]; return y && y.rows[0] ? y.rows[0] : [null, null]; };
              const [a, b, c] = r.map(v);
              if (+a[0] !== 5 || !nombres(a[1], 475)) return ko('Amb 95 i 500 han de sortir 5 nits i 475.00 (surt ' + a.join(' i ') + ').');
              if (+b[0] !== 0 || !nombres(b[1], 0)) return ko('Amb 95 i 50 han de sortir 0 nits i 0.00 (surt ' + b.join(' i ') + ').');
              if (+c[0] !== 3 || !nombres(c[1], 300)) return ko('Amb 100 i 300 han de sortir 3 nits i 300.00 (surt ' + c.join(' i ') + '): una nit que costa exactament el que queda també hi cap.');
              return true;
            });
          },
          pista: '<code>WHILE v_total + p_preu &lt;= p_pressupost DO … END WHILE;</code>',
          solucio: pre(DLD('nits_fins_a_import', "CREATE PROCEDURE nits_fins_a_import(IN p_preu DECIMAL(8,2), IN p_pressupost DECIMAL(10,2))\nBEGIN\n  DECLARE v_nits INT DEFAULT 0;\n  DECLARE v_total DECIMAL(10,2) DEFAULT 0;\n  WHILE v_total + p_preu <= p_pressupost DO\n    SET v_nits = v_nits + 1;\n    SET v_total = v_total + p_preu;\n  END WHILE;\n  SELECT v_nits AS nits, v_total AS cost;\nEND")),
          fes: F(...TS(DLD('nits_fins_a_import', "CREATE PROCEDURE nits_fins_a_import(IN p_preu DECIMAL(8,2), IN p_pressupost DECIMAL(10,2))\nBEGIN\n  DECLARE v_nits INT DEFAULT 0;\n  DECLARE v_total DECIMAL(10,2) DEFAULT 0;\n  WHILE v_total + p_preu <= p_pressupost DO\n    SET v_nits = v_nits + 1;\n    SET v_total = v_total + p_preu;\n  END WHILE;\n  SELECT v_nits AS nits, v_total AS cost;\nEND"))),
          explica: 'WHILE comprova abans de cada volta. Tria REPEAT només si el cos s\'ha d\'executar sempre almenys una vegada (com quan es demana una dada fins que és vàlida).' }
      ] },
    /* 27 */
    { id: 'p27', titol: 'LOOP, LEAVE i ITERATE', icona: '➰', xp: 75, resum: 'Buscar codis lliures amb un bucle etiquetat.',
      intro: 'Els codis dels hotels tenen un prefix i tres xifres (TRM-001, TRM-003…). Per obrir hotels nous cal trobar els primers codis lliures de cada marca.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>codis_lliures(IN p_prefix VARCHAR(10), IN p_quants INT)</code> que, amb un <code>LOOP</code> etiquetat, <code>ITERATE</code> per saltar els codis ocupats i <code>LEAVE</code> per sortir, mostri en una sola fila i columna (<code>codis_disponibles</code>) els primers <code>p_quants</code> codis lliures separats per <code>, </code>.',
          comprova(st) {
            const e = exigeix(st, 'codis_lliures', ['IN', 'IN']); if (e) return e;
            const c = cos(st, 'codis_lliures');
            if (!/\bLOOP\b/i.test(c) || !/\bITERATE\b/i.test(c) || !/\bLEAVE\b/i.test(c)) return ko('Fes-ho amb LOOP, ITERATE i LEAVE.');
            const casos = [["'TRM'", 3, 'TRM-002, TRM-004, TRM-006'], ["'UST'", 2, 'UST-001, UST-003'], ["'MIR'", 4, 'MIR-001, MIR-002, MIR-003, MIR-004'], ["'NOU'", 1, 'NOU-001']];
            return prova(st, casos.map(x => 'CALL codis_lliures(' + x[0] + ', ' + x[1] + ')'), r => {
              for (let k = 0; k < casos.length; k++) {
                if (r[k].err) return ko('Amb ' + casos[k][0] + ' falla: ' + msgErr(r[k].err));
                const x = res(r[k])[res(r[k]).length - 1];
                const v = x && x.rows[0] ? x.rows[0][0] : null;
                if (v !== casos[k][2]) return ko('codis_lliures(' + casos[k][0] + ', ' + casos[k][1] + ') ha de mostrar «' + casos[k][2] + '» i mostra «' + vs(v) + '».');
              }
              return true;
            });
          },
          pista: 'Cada volta: <code>SET v_n = v_n + 1;</code>, <code>IF EXISTS (SELECT 1 FROM Hotels WHERE codi = CONCAT(p_prefix, \'-\', LPAD(v_n, 3, \'0\'))) THEN ITERATE bucle; END IF;</code>, afegeix el codi a la llista i <code>LEAVE bucle</code> quan ja en tinguis prou.',
          solucio: pre(DL("CREATE PROCEDURE codis_lliures(IN p_prefix VARCHAR(10), IN p_quants INT)\nBEGIN\n  DECLARE v_n INT DEFAULT 0;\n  DECLARE v_trobats INT DEFAULT 0;\n  DECLARE v_llista TEXT DEFAULT '';\n  bucle: LOOP\n    SET v_n = v_n + 1;\n    IF v_n > 999 THEN\n      LEAVE bucle;\n    END IF;\n    IF EXISTS (SELECT 1 FROM Hotels\n               WHERE codi = CONCAT(p_prefix, '-', LPAD(v_n, 3, '0'))) THEN\n      ITERATE bucle;\n    END IF;\n    SET v_llista = CONCAT_WS(', ', NULLIF(v_llista, ''),\n                             CONCAT(p_prefix, '-', LPAD(v_n, 3, '0')));\n    SET v_trobats = v_trobats + 1;\n    IF v_trobats = p_quants THEN\n      LEAVE bucle;\n    END IF;\n  END LOOP bucle;\n  SELECT v_llista AS codis_disponibles;\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE codis_lliures(IN p_prefix VARCHAR(10), IN p_quants INT)\nBEGIN\n  DECLARE v_n INT DEFAULT 0;\n  DECLARE v_trobats INT DEFAULT 0;\n  DECLARE v_llista TEXT DEFAULT '';\n  bucle: LOOP\n    SET v_n = v_n + 1;\n    IF v_n > 999 THEN\n      LEAVE bucle;\n    END IF;\n    IF EXISTS (SELECT 1 FROM Hotels\n               WHERE codi = CONCAT(p_prefix, '-', LPAD(v_n, 3, '0'))) THEN\n      ITERATE bucle;\n    END IF;\n    SET v_llista = CONCAT_WS(', ', NULLIF(v_llista, ''),\n                             CONCAT(p_prefix, '-', LPAD(v_n, 3, '0')));\n    SET v_trobats = v_trobats + 1;\n    IF v_trobats = p_quants THEN\n      LEAVE bucle;\n    END IF;\n  END LOOP bucle;\n  SELECT v_llista AS codis_disponibles;\nEND")), WB("CALL codis_lliures('TRM', 3);")),
          explica: '<code>ITERATE</code> salta a la volta següent (com <code>continue</code>) i <code>LEAVE</code> surt del bucle (com <code>break</code>). La protecció <code>v_n &gt; 999</code> evita un bucle infinit.' }
      ] },
    /* 28 */
    { id: 'p28', titol: 'Sortir abans d\'hora', icona: '🚪', xp: 70, resum: 'LEAVE d\'un bloc BEGIN … END etiquetat.',
      intro: 'Abans de donar d\'alta un client, el formulari web vol saber si el correu té un format raonable i si ja és d\'algú.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>valida_email(IN p_email VARCHAR(100), OUT p_resultat VARCHAR(40))</code> amb el bloc principal etiquetat (<code>proc: BEGIN … END proc</code>): si el correu no és com <code>\'%_@_%._%\'</code>, <code>format incorrecte</code> i surt amb <code>LEAVE proc</code>; si ja és d\'un client, <code>ja existeix</code> i surt; si no, <code>disponible</code>.',
          comprova(st) {
            const e = exigeix(st, 'valida_email', ['IN', 'OUT']); if (e) return e;
            if (!/\bLEAVE\b/i.test(cos(st, 'valida_email'))) return ko('Fes servir LEAVE per sortir del bloc tan bon punt tinguis el resultat.');
            const casos = [["'sense-arroba.com'", 'format incorrecte'], ["'celine.martin@orange.fr'", 'ja existeix'], ["'nova.clienta@exemple.cat'", 'disponible'], ["'a@b'", 'format incorrecte']];
            return prova(st, casos.flatMap((x, k) => ['CALL valida_email(' + x[0] + ', @r' + k + ')', 'SELECT @r' + k]), r => {
              for (let k = 0; k < casos.length; k++) {
                if (r[2 * k].err) return ko('Amb ' + casos[k][0] + ' falla: ' + msgErr(r[2 * k].err));
                if (fila(r[2 * k + 1])[0] !== casos[k][1]) return ko('Amb ' + casos[k][0] + ' surt «' + vs(fila(r[2 * k + 1])[0]) + '» i ha de sortir «' + casos[k][1] + '».');
              }
              return true;
            });
          },
          pista: '<code>proc: BEGIN IF p_email NOT LIKE \'%_@_%._%\' THEN SET p_resultat = \'format incorrecte\'; LEAVE proc; END IF; … END proc</code>',
          solucio: pre(DL("CREATE PROCEDURE valida_email(IN p_email VARCHAR(100), OUT p_resultat VARCHAR(40))\nproc: BEGIN\n  IF p_email NOT LIKE '%_@_%._%' THEN\n    SET p_resultat = 'format incorrecte';\n    LEAVE proc;\n  END IF;\n  IF EXISTS (SELECT 1 FROM Clients WHERE email = p_email) THEN\n    SET p_resultat = 'ja existeix';\n    LEAVE proc;\n  END IF;\n  SET p_resultat = 'disponible';\nEND proc")),
          fes: F(...TS(DL("CREATE PROCEDURE valida_email(IN p_email VARCHAR(100), OUT p_resultat VARCHAR(40))\nproc: BEGIN\n  IF p_email NOT LIKE '%_@_%._%' THEN\n    SET p_resultat = 'format incorrecte';\n    LEAVE proc;\n  END IF;\n  IF EXISTS (SELECT 1 FROM Clients WHERE email = p_email) THEN\n    SET p_resultat = 'ja existeix';\n    LEAVE proc;\n  END IF;\n  SET p_resultat = 'disponible';\nEND proc"))),
          explica: '<code>LEAVE</code> també serveix per a blocs <code>BEGIN … END</code> etiquetats: és la manera d\'acabar un procediment abans d\'hora sense cap error. <code>ITERATE</code>, en canvi, només val per als bucles.' }
      ] },
    /* 29 */
    { id: 'p29', titol: 'Bucles amb consultes', icona: '🛏️', xp: 75, resum: 'Quan un bucle està justificat, i quan no.',
      intro: 'Recepció vol saber quin és el primer dia, a partir d\'una data, en què una habitació està lliure.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 2,
          enunciat: 'Vols saber quantes reserves té cada hotel. Quina és la millor opció?',
          ops: ['Una sola consulta amb GROUP BY codi_hotel', 'Un bucle que faci un COUNT(*) per a cada hotel', 'Un procediment recursiu, un nivell per hotel', 'Un trigger que compti les reserves'],
          pista: 'SQL treballa amb conjunts.',
          explica: 'Una consulta que treballa amb tot el conjunt és gairebé sempre més simple i més ràpida que un bucle amb una consulta per volta. Els bucles tenen sentit quan cada pas depèn del resultat de l\'anterior.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>primer_dia_lliure(IN p_habitacio INT, IN p_des_de DATE, OUT p_dia DATE)</code>. Amb un bucle, comença a <code>p_des_de</code> i avança dia a dia mentre l\'habitació estigui ocupada (hi ha una fila a <code>Reserves_Habitacions</code> amb <code>data_entrada &lt;= dia</code> i <code>data_sortida &gt; dia</code> d\'una reserva que no està <code>cancelada</code> ni <code>no_show</code>). No miris més enllà de 365 dies.',
          comprova(st) {
            const e = exigeix(st, 'primer_dia_lliure', ['IN', 'IN', 'OUT']); if (e) return e;
            const casos = [[271, '2026-12-19', '2026-12-24'], [271, '2026-12-22', '2026-12-24'], [271, '2027-02-17', '2027-02-18'], [271, '2027-02-24', '2027-02-24'], [271, '2026-12-25', '2026-12-25']];
            return prova(st, casos.flatMap((x, k) => ['CALL primer_dia_lliure(' + x[0] + ", '" + x[1] + "', @d" + k + ')', 'SELECT @d' + k]), r => {
              for (let k = 0; k < casos.length; k++) {
                if (r[2 * k].err) return ko('Des del ' + casos[k][1] + ' falla: ' + msgErr(r[2 * k].err));
                const v = fila(r[2 * k + 1])[0];
                if (String(v) !== casos[k][2]) return ko('Per a l\'habitació 271 des del ' + casos[k][1] + ' surt ' + vs(v) + ' i hauria de ser ' + casos[k][2] + (k === 3 ? ' (la reserva que la ocupa està cancel·lada)' : '') + '.');
              }
              return true;
            });
          },
          pista: '<code>SET p_dia = p_des_de; WHILE v_dies &lt; 365 AND EXISTS (SELECT 1 FROM Reserves_Habitacions rh JOIN Reserves r USING (codi_reserva) WHERE …) DO SET p_dia = p_dia + INTERVAL 1 DAY; …</code>',
          solucio: pre(DL("CREATE PROCEDURE primer_dia_lliure(IN p_habitacio INT, IN p_des_de DATE, OUT p_dia DATE)\nBEGIN\n  DECLARE v_dies INT DEFAULT 0;\n  SET p_dia = p_des_de;\n  WHILE v_dies < 365 AND EXISTS (\n      SELECT 1 FROM Reserves_Habitacions rh\n      JOIN Reserves r ON r.codi_reserva = rh.codi_reserva\n      WHERE rh.codi_habitacio = p_habitacio\n        AND rh.data_entrada <= p_dia AND rh.data_sortida > p_dia\n        AND r.estat NOT IN ('cancelada', 'no_show')) DO\n    SET p_dia = p_dia + INTERVAL 1 DAY;\n    SET v_dies = v_dies + 1;\n  END WHILE;\nEND") + "\n\nCALL primer_dia_lliure(271, '2026-12-19', @d);\nSELECT @d;"),
          fes: F(WB(DL("CREATE PROCEDURE primer_dia_lliure(IN p_habitacio INT, IN p_des_de DATE, OUT p_dia DATE)\nBEGIN\n  DECLARE v_dies INT DEFAULT 0;\n  SET p_dia = p_des_de;\n  WHILE v_dies < 365 AND EXISTS (\n      SELECT 1 FROM Reserves_Habitacions rh\n      JOIN Reserves r ON r.codi_reserva = rh.codi_reserva\n      WHERE rh.codi_habitacio = p_habitacio\n        AND rh.data_entrada <= p_dia AND rh.data_sortida > p_dia\n        AND r.estat NOT IN ('cancelada', 'no_show')) DO\n    SET p_dia = p_dia + INTERVAL 1 DAY;\n    SET v_dies = v_dies + 1;\n  END WHILE;\nEND")), WB("CALL primer_dia_lliure(271, '2026-12-19', @d);\nSELECT @d;")),
          explica: 'Aquí el bucle té sentit: cada pas depèn de si el dia anterior estava ocupat. El límit de 365 dies evita un bucle infinit si les dades fossin estranyes.' }
      ] },

    /* ===================== Bloc 5 · Modificar dades: validacions i transaccions (4.5) ===================== */
    /* 30 */
    { id: 'p30', titol: 'Donar d\'alta amb un procediment', icona: '🆕', xp: 70, resum: 'INSERT dins d\'un procediment i LAST_INSERT_ID().',
      intro: 'L\'aplicació de recepció ha de donar d\'alta clients particulars i saber quin codi han rebut.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>nou_client(IN p_nom VARCHAR(100), IN p_cognoms VARCHAR(150), IN p_email VARCHAR(100), OUT p_codi INT)</code> que insereixi el client (de tipus <code>particular</code>, amb el correu en minúscules) i deixi a <code>p_codi</code> el codi que li ha donat MySQL. Dona d\'alta <i>Aina Riera Vich</i>, <code>Aina.Riera@Exemple.cat</code>.',
          comprova(st) {
            const e = exigeix(st, 'nou_client', ['IN', 'IN', 'IN', 'OUT']); if (e) return e;
            return prova(st, ["CALL nou_client('Pere', 'Prova Prova', 'Pere.Prova@Exemple.CAT', @c)", 'SELECT @c', "SELECT nom, cognoms, email, tipus FROM Clients WHERE email LIKE 'pere.prova%'"], ([a, b, c]) => {
              if (a.err) return ko('En cridar-lo falla: ' + msgErr(a.err));
              const f = fila(c); if (!f) return ko('Després de la crida, el client no és a la taula Clients.');
              if (f[2] !== 'pere.prova@exemple.cat') return ko('El correu s\'ha desat com «' + f[2] + '»: ha d\'anar en minúscules (LOWER).');
              const codi = fila(b)[0], esp = val(st, "SELECT codi_client FROM Clients WHERE email = 'pere.prova@exemple.cat'");
              if (codi === null || +codi !== +esp) return ko('p_codi val ' + vs(codi) + ' i el client nou té el codi ' + esp + '. Fes servir LAST_INSERT_ID().');
              if (!val(st, "SELECT codi_client FROM Clients WHERE email = 'aina.riera@exemple.cat' AND nom = 'Aina'")) return buit('El procediment funciona. Ara dona d\'alta l\'Aina.');
              return true;
            });
          },
          pista: '<code>INSERT INTO Clients (tipus, nom, cognoms, email) VALUES (\'particular\', p_nom, p_cognoms, LOWER(p_email)); SET p_codi = LAST_INSERT_ID();</code>',
          solucio: pre(DL("CREATE PROCEDURE nou_client(IN p_nom VARCHAR(100), IN p_cognoms VARCHAR(150),\n                            IN p_email VARCHAR(100), OUT p_codi INT)\nBEGIN\n  INSERT INTO Clients (tipus, nom, cognoms, email)\n  VALUES ('particular', p_nom, p_cognoms, LOWER(p_email));\n  SET p_codi = LAST_INSERT_ID();\nEND") + "\n\nCALL nou_client('Aina', 'Riera Vich', 'Aina.Riera@Exemple.cat', @codi);\nSELECT @codi;"),
          fes: F(...TS(DL("CREATE PROCEDURE nou_client(IN p_nom VARCHAR(100), IN p_cognoms VARCHAR(150),\n                            IN p_email VARCHAR(100), OUT p_codi INT)\nBEGIN\n  INSERT INTO Clients (tipus, nom, cognoms, email)\n  VALUES ('particular', p_nom, p_cognoms, LOWER(p_email));\n  SET p_codi = LAST_INSERT_ID();\nEND")), T("CALL nou_client('Aina', 'Riera Vich', 'Aina.Riera@Exemple.cat', @codi);"), T('SELECT @codi;')),
          explica: '<code>LAST_INSERT_ID()</code> retorna el primer valor AUTO_INCREMENT de l\'últim INSERT de la connexió, encara que mentrestant un altre usuari n\'hagi inserit d\'altres.' }
      ] },
    /* 31 */
    { id: 'p31', titol: 'Validar abans de tocar res', icona: '🛡️', xp: 75, resum: 'Comprovacions amb SIGNAL abans de modificar dades.',
      intro: 'La categoria d\'un hotel només pot anar de 1 a 5 estrelles, i no té sentit canviar la d\'un hotel que no existeix.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>canvia_categoria(IN p_hotel INT, IN p_categoria INT)</code>. Si la categoria no és entre 1 i 5, atura\'l amb <code>SIGNAL SQLSTATE \'45000\'</code> i el missatge <i>La categoria ha de ser entre 1 i 5</i>; si l\'hotel no existeix, amb <i>L\'hotel no existeix</i>. Si tot és correcte, canvia la categoria.',
          comprova(st) {
            const e = exigeix(st, 'canvia_categoria', ['IN', 'IN']); if (e) return e;
            return prova(st, ['CALL canvia_categoria(2, 6)', 'CALL canvia_categoria(2, 0)', 'CALL canvia_categoria(99, 3)', 'CALL canvia_categoria(2, NULL)', 'SELECT categoria FROM Hotels WHERE codi_hotel = 2', 'CALL canvia_categoria(2, 5)', 'SELECT categoria FROM Hotels WHERE codi_hotel = 2'], ([a, b, c, d, e1, f, g]) => {
              if (!errEsperat(a, 1644, 'La categoria ha de ser entre 1 i 5')) return ko('Amb la categoria 6 ha de donar ERROR 1644 «La categoria ha de ser entre 1 i 5»' + (a.err ? ' i dona ' + msgErr(a.err) : ' i no dona cap error') + '.');
              if (!errEsperat(b, 1644, 'La categoria ha de ser entre 1 i 5')) return ko('Amb la categoria 0 també ha de donar l\'error de la categoria.');
              if (!errEsperat(c, 1644, 'L\'hotel no existeix')) return ko('Amb l\'hotel 99 ha de donar ERROR 1644 «L\'hotel no existeix»' + (c.err ? ' i dona ' + msgErr(c.err) : '') + '.');
              if (!errEsperat(d, 1644, 'La categoria ha de ser entre 1 i 5')) return ko('Amb una categoria NULL ha de donar l\'error de la categoria (compte: NULL NOT BETWEEN 1 AND 5 és NULL, no cert).');
              if (+fila(e1)[0] !== 4) return ko('Els errors no haurien de canviar res, i la categoria de l\'hotel 2 ha canviat.');
              if (f.err) return ko('Amb dades correctes falla: ' + msgErr(f.err));
              if (+fila(g)[0] !== 5) return ko('canvia_categoria(2, 5) no ha canviat la categoria.');
              return true;
            });
          },
          pista: '<code>IF p_categoria IS NULL OR p_categoria NOT BETWEEN 1 AND 5 THEN SIGNAL …; END IF;</code> i <code>IF NOT EXISTS (SELECT 1 FROM Hotels WHERE codi_hotel = p_hotel) THEN SIGNAL …; END IF;</code>',
          solucio: pre(DL("CREATE PROCEDURE canvia_categoria(IN p_hotel INT, IN p_categoria INT)\nBEGIN\n  IF p_categoria IS NULL OR p_categoria NOT BETWEEN 1 AND 5 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La categoria ha de ser entre 1 i 5';\n  END IF;\n  IF NOT EXISTS (SELECT 1 FROM Hotels WHERE codi_hotel = p_hotel) THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'L''hotel no existeix';\n  END IF;\n  UPDATE Hotels SET categoria = p_categoria WHERE codi_hotel = p_hotel;\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE canvia_categoria(IN p_hotel INT, IN p_categoria INT)\nBEGIN\n  IF p_categoria IS NULL OR p_categoria NOT BETWEEN 1 AND 5 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La categoria ha de ser entre 1 i 5';\n  END IF;\n  IF NOT EXISTS (SELECT 1 FROM Hotels WHERE codi_hotel = p_hotel) THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'L''hotel no existeix';\n  END IF;\n  UPDATE Hotels SET categoria = p_categoria WHERE codi_hotel = p_hotel;\nEND"))),
          explica: 'Un <code>SIGNAL</code> d\'error atura el procediment allà mateix. Validar abans de modificar vol dir que, si alguna cosa no quadra, no hi ha res a desfer.' }
      ] },
    /* 32 */
    { id: 'p32', titol: 'Dues escriptures, una operació', icona: '🧾', xp: 80, resum: 'Validar, calcular i modificar dins d\'una transacció.',
      intro: 'Afegir un servei a una reserva vol dir dues escriptures: una fila a <code>Reserves_Serveis</code> i els imports de <code>Reserves</code>. Totes dues han de passar, o cap.',
      lab: LAB,
      passos: [
        { tipus: 'ordena',
          enunciat: 'Ordena les parts del procediment segons el patró de l\'apartat 4.5.',
          elements: ['Validar els paràmetres i l\'estat de les dades (SIGNAL si alguna cosa no quadra)', 'Calcular els valors que s\'han de desar', 'START TRANSACTION', 'Les escriptures (INSERT, UPDATE…)', 'COMMIT'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Les comprovacions que només llegeixen van abans d\'obrir la transacció.',
          explica: 'Si una validació falla abans de <code>START TRANSACTION</code>, no hi ha res a desfer i la transacció és tan curta com és possible.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>afegeix_servei(IN p_reserva INT, IN p_servei INT, IN p_quantitat INT)</code>. Validacions (SIGNAL 45000): <i>La quantitat ha de ser 1 o més</i>; <i>La reserva no existeix</i>; <i>No es poden afegir serveis a una reserva tancada</i> (cancelada, no_show o check_out); <i>El servei no existeix o no està actiu</i>. Després, dins d\'una transacció, insereix la fila a <code>Reserves_Serveis</code> (amb el preu del servei i l\'import total) i suma l\'import a <code>import_serveis</code> i a <code>import_final</code>.',
          comprova(st) {
            const e = exigeix(st, 'afegeix_servei', ['IN', 'IN', 'IN']); if (e) return e;
            const c0 = cos(st, 'afegeix_servei');
            if (!/\bSTART\s+TRANSACTION\b/i.test(c0) || !/\bCOMMIT\b/i.test(c0)) return ko('Les dues escriptures han d\'anar dins d\'una transacció (START TRANSACTION … COMMIT).');
            return prova(st, ['CALL afegeix_servei(5291, 7, 0)', 'CALL afegeix_servei(999999, 7, 1)', 'CALL afegeix_servei(5454, 7, 1)', 'CALL afegeix_servei(5291, 10, 1)', 'CALL afegeix_servei(5291, 999, 1)',
              'CALL afegeix_servei(5291, 7, 2)', 'SELECT import_serveis, import_final FROM Reserves WHERE codi_reserva = 5291', 'SELECT quantitat, preu_unitari, import_total FROM Reserves_Serveis WHERE codi_reserva = 5291 AND codi_servei = 7'], ([a, b, c, d, e2, f, g, h]) => {
              if (!errEsperat(a, 1644, 'La quantitat ha de ser 1 o més')) return ko('Amb quantitat 0 ha de donar «La quantitat ha de ser 1 o més»' + (a.err ? ' (dona ' + msgErr(a.err) + ')' : ' (no dona cap error)') + '.');
              if (!errEsperat(b, 1644, 'La reserva no existeix')) return ko('Amb la reserva 999999 ha de donar «La reserva no existeix»' + (b.err ? ' (dona ' + msgErr(b.err) + ')' : '') + '.');
              if (!errEsperat(c, 1644, 'No es poden afegir serveis a una reserva tancada')) return ko('Amb la reserva 5454 (check_out) ha de donar «No es poden afegir serveis a una reserva tancada»' + (c.err ? ' (dona ' + msgErr(c.err) + ')' : '') + '.');
              if (!errEsperat(d, 1644, 'El servei no existeix o no està actiu')) return ko('Amb el servei 10 (inactiu) ha de donar «El servei no existeix o no està actiu»' + (d.err ? ' (dona ' + msgErr(d.err) + ')' : '') + '.');
              if (!errEsperat(e2, 1644, 'El servei no existeix o no està actiu')) return ko('Amb el servei 999 ha de donar «El servei no existeix o no està actiu».');
              if (f.err) return ko('afegeix_servei(5291, 7, 2) falla: ' + msgErr(f.err));
              if (!fila(h)) return ko('Després d\'afegir 2 aparcaments a la reserva 5291, no hi ha la fila a Reserves_Serveis.');
              if (+fila(h)[0] !== 2 || !nombres(fila(h)[1], 18) || !nombres(fila(h)[2], 36)) return ko('La fila de Reserves_Serveis ha de tenir quantitat 2, preu_unitari 18.00 i import_total 36.00 (té ' + fila(h).join(', ') + ').');
              if (!nombres(fila(g)[0], 100) || !nombres(fila(g)[1], 279)) return ko('La reserva 5291 hauria de quedar amb import_serveis 100.00 i import_final 279.00 (té ' + fila(g).join(' i ') + ').');
              return true;
            });
          },
          pista: 'Mira l\'exemple de l\'apartat 4.5. Si no vols un handler encara, deixa\'l per a l\'activitat 34.',
          solucio: pre(DL("CREATE PROCEDURE afegeix_servei(IN p_reserva INT, IN p_servei INT, IN p_quantitat INT)\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  DECLARE v_estat VARCHAR(20);\n  IF p_quantitat IS NULL OR p_quantitat < 1 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La quantitat ha de ser 1 o més';\n  END IF;\n  SELECT estat INTO v_estat FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_estat IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva no existeix';\n  ELSEIF v_estat IN ('cancelada', 'no_show', 'check_out') THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No es poden afegir serveis a una reserva tancada';\n  END IF;\n  SELECT preu INTO v_preu FROM Serveis WHERE codi_servei = p_servei AND actiu = 1;\n  IF v_preu IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El servei no existeix o no està actiu';\n  END IF;\n  START TRANSACTION;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    VALUES (p_reserva, p_servei, p_quantitat, v_preu, v_preu * p_quantitat);\n    UPDATE Reserves\n    SET import_serveis = import_serveis + v_preu * p_quantitat,\n        import_final   = import_final   + v_preu * p_quantitat\n    WHERE codi_reserva = p_reserva;\n  COMMIT;\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE afegeix_servei(IN p_reserva INT, IN p_servei INT, IN p_quantitat INT)\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  DECLARE v_estat VARCHAR(20);\n  IF p_quantitat IS NULL OR p_quantitat < 1 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La quantitat ha de ser 1 o més';\n  END IF;\n  SELECT estat INTO v_estat FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_estat IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva no existeix';\n  ELSEIF v_estat IN ('cancelada', 'no_show', 'check_out') THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No es poden afegir serveis a una reserva tancada';\n  END IF;\n  SELECT preu INTO v_preu FROM Serveis WHERE codi_servei = p_servei AND actiu = 1;\n  IF v_preu IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El servei no existeix o no està actiu';\n  END IF;\n  START TRANSACTION;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    VALUES (p_reserva, p_servei, p_quantitat, v_preu, v_preu * p_quantitat);\n    UPDATE Reserves\n    SET import_serveis = import_serveis + v_preu * p_quantitat,\n        import_final   = import_final   + v_preu * p_quantitat\n    WHERE codi_reserva = p_reserva;\n  COMMIT;\nEND"))),
          explica: 'Totes les validacions que només llegeixen van abans de <code>START TRANSACTION</code>. Encara falta una peça: què passa si l\'INSERT falla? Ho veurem a les dues activitats següents.' }
      ] },
    /* 33 */
    { id: 'p33', titol: 'Una transacció a mitges', icona: '⚠️', xp: 75, resum: 'Sense handler, un error deixa la transacció oberta.',
      intro: 'Aquest procediment fa l\'UPDATE abans de l\'INSERT i no té cap handler. Mira què passa quan l\'INSERT falla.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p33', ["CREATE PROCEDURE afegeix_esmorzar(IN p_reserva INT)\nBEGIN\n  START TRANSACTION;\n  UPDATE Reserves SET import_serveis = import_serveis + 16.00,\n                      import_final = import_final + 16.00\n  WHERE codi_reserva = p_reserva;\n  INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n  VALUES (p_reserva, 2, 1, 16.00, 16.00);\n  COMMIT;\nEND"]); lab.refresca(); },
          enunciat: 'La reserva 5291 ja té l\'esmorzar (servei 2). Crida <code>afegeix_esmorzar(5291)</code>, mira l\'<code>import_serveis</code> de la reserva 5291 i, finalment, fes <code>ROLLBACK</code> i torna a mirar l\'import.',
          comprova(st) {
            const c = cridaFeta(st, 'afegeix_esmorzar', x => x.err && x.err.codi === 1062);
            if (!c) return buit('Encara no has cridat afegeix_esmorzar(5291).');
            const L = st.log.filter(x => x.on !== 'prep' && x.tipus === 'sql' && x.n > c.n);
            const s1 = L.find(x => /import_serveis/i.test(x.sql) && /^\s*SELECT/i.test(x.sql) && !x.err);
            if (!s1) return buit('Mira l\'import_serveis de la reserva 5291 després de l\'error.');
            const rb = L.find(x => /^\s*ROLLBACK\s*;?\s*$/i.test(x.sql) && x.n > s1.n);
            if (!rb) return buit('Ara fes ROLLBACK.');
            if (!sqlFet(st, /import_serveis/i, x => x.n > rb.n && /^\s*SELECT/i.test(x.sql) && !x.err)) return buit('Torna a mirar l\'import després del ROLLBACK.');
            if (!nombres(val(st, 'SELECT import_serveis FROM Reserves WHERE codi_reserva = 5291'), 64)) return ko('L\'import de la reserva 5291 hauria de tornar a ser 64.00.');
            return true;
          },
          pista: '<code>CALL afegeix_esmorzar(5291);</code>, <code>SELECT import_serveis FROM Reserves WHERE codi_reserva = 5291;</code>, <code>ROLLBACK;</code> i el mateix SELECT.',
          solucio: pre('CALL afegeix_esmorzar(5291);   -- ERROR 1062\nSELECT import_serveis FROM Reserves WHERE codi_reserva = 5291;   -- 80.00 (!)\nROLLBACK;\nSELECT import_serveis FROM Reserves WHERE codi_reserva = 5291;   -- 64.00'),
          fes: F(ROOTM, T('CALL afegeix_esmorzar(5291);'), T('SELECT import_serveis FROM Reserves WHERE codi_reserva = 5291;'), T('ROLLBACK;'), T('SELECT import_serveis FROM Reserves WHERE codi_reserva = 5291;')),
          explica: 'L\'import ha passat de 64.00 a 80.00 encara que l\'operació ha fallat. L\'error ha aturat el procediment abans del COMMIT, però ningú no ha fet ROLLBACK: la transacció ha quedat oberta amb l\'UPDATE fet.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Si, després de l\'error i sense ROLLBACK, la connexió hagués fet un <code>CREATE TABLE</code>, què hauria passat amb l\'UPDATE?',
          ops: ['S\'hauria confirmat: CREATE TABLE fa un COMMIT implícit', 'S\'hauria desfet: CREATE TABLE fa un ROLLBACK implícit', 'Res: un UPDATE d\'un procediment no es pot confirmar fora del procediment', 'El CREATE TABLE hauria donat error per la transacció oberta'],
          pista: 'Recorda les sentències que tanquen la transacció en curs.',
          explica: 'Les sentències DDL (CREATE TABLE, ALTER, DROP, TRUNCATE…) fan un COMMIT implícit. L\'error quedaria desat sense que ningú ho decidís. Per això tot procediment que obre una transacció necessita un handler que faci ROLLBACK.' }
      ] },
    /* 34 */
    { id: 'p34', titol: 'EXIT HANDLER, ROLLBACK i RESIGNAL', icona: '🛟', xp: 85, resum: 'Desfer i tornar l\'error a qui ha cridat.',
      intro: 'Completem <code>afegeix_servei</code> amb la peça que li faltava: si alguna sentència falla dins de la transacció, s\'ha de desfer i qui ha cridat ha de rebre l\'error.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p34', ["CREATE PROCEDURE afegeix_servei(IN p_reserva INT, IN p_servei INT, IN p_quantitat INT)\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  SELECT preu INTO v_preu FROM Serveis WHERE codi_servei = p_servei AND actiu = 1;\n  IF v_preu IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El servei no existeix o no està actiu';\n  END IF;\n  START TRANSACTION;\n    UPDATE Reserves\n    SET import_serveis = import_serveis + v_preu * p_quantitat,\n        import_final   = import_final   + v_preu * p_quantitat\n    WHERE codi_reserva = p_reserva;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    VALUES (p_reserva, p_servei, p_quantitat, v_preu, v_preu * p_quantitat);\n  COMMIT;\nEND"]); lab.refresca(); },
          enunciat: 'Torna a crear <code>afegeix_servei</code> (mateixos paràmetres i el mateix cos) amb un <code>EXIT HANDLER FOR SQLEXCEPTION</code> que faci <code>ROLLBACK</code> i <code>RESIGNAL</code>.',
          comprova(st) {
            const e = exigeix(st, 'afegeix_servei', ['IN', 'IN', 'IN']); if (e) return e;
            if (!/\bHANDLER\b/i.test(cos(st, 'afegeix_servei'))) return buit('afegeix_servei encara no té cap handler.');
            return prova(st, ['CALL afegeix_servei(5291, 2, 1)', c => ({ tx: !!c.tx }), 'SELECT import_serveis FROM Reserves WHERE codi_reserva = 5291', 'CALL afegeix_servei(5291, 7, 1)', 'SELECT import_serveis FROM Reserves WHERE codi_reserva = 5291', 'CALL afegeix_servei(5291, 999, 1)'], ([a, tx, b, c, d, f]) => {
              if (!a.err) return ko('Afegir un servei que la reserva ja té no dona cap error: el handler l\'ha amagat. Afegeix RESIGNAL.');
              if (a.err.codi !== 1062) return ko('Afegir l\'esmorzar a la 5291 hauria de tornar l\'error original 1062 i torna ' + msgErr(a.err) + '.');
              if (tx.tx) return ko('Després de l\'error, la transacció continua oberta: el handler ha de fer ROLLBACK.');
              if (!nombres(fila(b)[0], 64)) return ko('Després de l\'error, l\'import de la reserva 5291 ha quedat en ' + fila(b)[0] + ' i hauria de continuar sent 64.00.');
              if (c.err) return ko('Afegir l\'aparcament (servei 7) a la 5291 falla: ' + msgErr(c.err));
              if (!nombres(fila(d)[0], 82)) return ko('Amb l\'aparcament, l\'import de la 5291 hauria de ser 82.00 i és ' + fila(d)[0] + '.');
              if (!errEsperat(f, 1644, 'El servei no existeix o no està actiu')) return ko('La validació del servei ha de continuar funcionant.');
              return true;
            });
          },
          pista: 'Just després dels DECLARE de variables: <code>DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;</code>',
          solucio: pre(DLD('afegeix_servei', "CREATE PROCEDURE afegeix_servei(IN p_reserva INT, IN p_servei INT, IN p_quantitat INT)\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    ROLLBACK;\n    RESIGNAL;\n  END;\n  SELECT preu INTO v_preu FROM Serveis WHERE codi_servei = p_servei AND actiu = 1;\n  IF v_preu IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El servei no existeix o no està actiu';\n  END IF;\n  START TRANSACTION;\n    UPDATE Reserves\n    SET import_serveis = import_serveis + v_preu * p_quantitat,\n        import_final   = import_final   + v_preu * p_quantitat\n    WHERE codi_reserva = p_reserva;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    VALUES (p_reserva, p_servei, p_quantitat, v_preu, v_preu * p_quantitat);\n  COMMIT;\nEND")),
          fes: F(WB(DLD('afegeix_servei', "CREATE PROCEDURE afegeix_servei(IN p_reserva INT, IN p_servei INT, IN p_quantitat INT)\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    ROLLBACK;\n    RESIGNAL;\n  END;\n  SELECT preu INTO v_preu FROM Serveis WHERE codi_servei = p_servei AND actiu = 1;\n  IF v_preu IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El servei no existeix o no està actiu';\n  END IF;\n  START TRANSACTION;\n    UPDATE Reserves\n    SET import_serveis = import_serveis + v_preu * p_quantitat,\n        import_final   = import_final   + v_preu * p_quantitat\n    WHERE codi_reserva = p_reserva;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    VALUES (p_reserva, p_servei, p_quantitat, v_preu, v_preu * p_quantitat);\n  COMMIT;\nEND"))),
          explica: 'El handler captura qualsevol error, fins i tot el SIGNAL de la validació (fer ROLLBACK sense transacció oberta no fa res). Sense <code>RESIGNAL</code>, el handler «s\'empassaria» l\'error i qui ha cridat creuria que tot ha anat bé.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què el handler és <code>EXIT</code> i no <code>CONTINUE</code>?',
          ops: ['Després del ROLLBACK no té sentit continuar amb la sentència següent', 'Perquè un handler CONTINUE no permet fer ROLLBACK', 'Perquè els handlers CONTINUE només capturen avisos', 'És igual: tots dos tipus de handler acaben sempre el procediment sencer'],
          pista: 'Què faria el procediment després del ROLLBACK, amb CONTINUE?',
          explica: 'Amb CONTINUE, després del handler s\'executaria la sentència següent a la que ha fallat (el COMMIT, o l\'UPDATE si falla l\'INSERT): faria feina a mitges fora de la transacció. Amb EXIT, el procediment acaba.' }
      ] },
    /* 35 */
    { id: 'p35', titol: 'Quantes files ha tocat?', icona: '🎯', xp: 80, resum: 'ROW_COUNT() per saber si un UPDATE ha trobat la fila.',
      intro: 'Volem un procediment per canviar l\'estat d\'una reserva que avisi si el codi no existeix i que no deixi posar estats inventats.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>canvia_estat_reserva(IN p_reserva INT, IN p_estat VARCHAR(20))</code>. Si l\'estat no és un dels sis de la columna, SIGNAL amb <i>Estat no vàlid</i>. Després fes l\'UPDATE i, si <code>ROW_COUNT()</code> és 0, SIGNAL amb <i>Cap reserva canviada</i>.',
          comprova(st) {
            const e = exigeix(st, 'canvia_estat_reserva', ['IN', 'IN']); if (e) return e;
            if (!/\bROW_COUNT\s*\(/i.test(cos(st, 'canvia_estat_reserva'))) return ko('Fes servir ROW_COUNT() després de l\'UPDATE.');
            return prova(st, ["CALL canvia_estat_reserva(5291, 'perduda')", "CALL canvia_estat_reserva(999999, 'cancelada')", "CALL canvia_estat_reserva(5291, 'confirmada')", "CALL canvia_estat_reserva(5291, 'check_in')", 'SELECT estat FROM Reserves WHERE codi_reserva = 5291'], ([a, b, c, d, f]) => {
              if (!errEsperat(a, 1644, 'Estat no vàlid')) return ko('Amb l\'estat \'perduda\' ha de donar ERROR 1644 «Estat no vàlid»' + (a.err ? ' i dona ' + msgErr(a.err) : '') + '. Valida-ho abans de l\'UPDATE.');
              if (!errEsperat(b, 1644, 'Cap reserva canviada')) return ko('Amb la reserva 999999 ha de donar «Cap reserva canviada»' + (b.err ? ' i dona ' + msgErr(b.err) : ' i no dona cap error') + '.');
              if (!errEsperat(c, 1644, 'Cap reserva canviada')) return ko('Si la reserva ja té aquest estat, l\'UPDATE no canvia cap fila: també ha de donar «Cap reserva canviada».');
              if (d.err) return ko('Amb dades correctes falla: ' + msgErr(d.err));
              if (fila(f)[0] !== 'check_in') return ko('La reserva 5291 no ha quedat en check_in.');
              return true;
            });
          },
          pista: '<code>IF p_estat IS NULL OR p_estat NOT IN (\'pendent\', \'confirmada\', \'check_in\', \'check_out\', \'cancelada\', \'no_show\') THEN SIGNAL …</code>; després <code>UPDATE …; IF ROW_COUNT() = 0 THEN SIGNAL …</code>',
          solucio: pre(DL("CREATE PROCEDURE canvia_estat_reserva(IN p_reserva INT, IN p_estat VARCHAR(20))\nBEGIN\n  IF p_estat IS NULL OR p_estat NOT IN ('pendent', 'confirmada', 'check_in',\n                                        'check_out', 'cancelada', 'no_show') THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Estat no vàlid';\n  END IF;\n  UPDATE Reserves SET estat = p_estat WHERE codi_reserva = p_reserva;\n  IF ROW_COUNT() = 0 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cap reserva canviada';\n  END IF;\nEND")),
          fes: F(...TS(DL("CREATE PROCEDURE canvia_estat_reserva(IN p_reserva INT, IN p_estat VARCHAR(20))\nBEGIN\n  IF p_estat IS NULL OR p_estat NOT IN ('pendent', 'confirmada', 'check_in',\n                                        'check_out', 'cancelada', 'no_show') THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Estat no vàlid';\n  END IF;\n  UPDATE Reserves SET estat = p_estat WHERE codi_reserva = p_reserva;\n  IF ROW_COUNT() = 0 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cap reserva canviada';\n  END IF;\nEND"))),
          explica: '<code>ROW_COUNT()</code> retorna les files que ha <b>canviat</b> la sentència anterior. Un UPDATE que no troba la fila, o que hi posa el mateix valor que ja tenia, dona 0.' },
        { tipus: 'number',
          enunciat: 'Fas <code>UPDATE Hotels SET categoria = categoria WHERE codi_hotel &lt; 10;</code> i després <code>SELECT ROW_COUNT();</code>. Què surt?',
          ok: 0, unitat: 'files',
          pista: 'Quantes files han canviat de valor?',
          explica: 'L\'UPDATE troba 9 files (<i>Rows matched: 9</i>) però no en canvia cap (<i>Changed: 0</i>), i <code>ROW_COUNT()</code> compta les canviades.' }
      ] },
    /* 36 */
    { id: 'p36', titol: 'Repte: cancel·lar una reserva', icona: '🏁', xp: 100, resum: 'Validacions, transacció i handler en un sol procediment.',
      intro: 'Repte del bloc. Cancel·lar una reserva vol dir treure\'n els serveis contractats, deixar-ne els imports al dia i canviar-ne l\'estat, tot alhora.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>cancela_reserva(IN p_reserva INT)</code>. Validacions: <i>La reserva no existeix</i> i, si no està <code>pendent</code> ni <code>confirmada</code>, <i>Només es poden cancel·lar reserves pendents o confirmades</i>. Dins d\'una transacció: esborra els seus serveis de <code>Reserves_Serveis</code>, posa <code>import_serveis = 0</code>, <code>import_final = import_habitacions - descompte</code> i l\'estat <code>cancelada</code>. Amb un <code>EXIT HANDLER</code> que desfaci i torni l\'error.',
          comprova(st) {
            const e = exigeix(st, 'cancela_reserva', ['IN']); if (e) return e;
            const c0 = cos(st, 'cancela_reserva');
            if (!/\bHANDLER\b/i.test(c0) || !/\bROLLBACK\b/i.test(c0) || !/\bRESIGNAL\b/i.test(c0)) return ko('Falta l\'EXIT HANDLER amb ROLLBACK i RESIGNAL.');
            if (!/\bSTART\s+TRANSACTION\b/i.test(c0)) return ko('Les escriptures han d\'anar dins d\'una transacció.');
            return prova(st, ['CALL cancela_reserva(999999)', 'CALL cancela_reserva(5454)', 'CALL cancela_reserva(5352)', 'CALL cancela_reserva(4088)', 'SELECT estat, import_serveis, import_final FROM Reserves WHERE codi_reserva = 4088', 'SELECT COUNT(*) FROM Reserves_Serveis WHERE codi_reserva = 4088', 'CALL cancela_reserva(5849)', 'SELECT estat FROM Reserves WHERE codi_reserva = 5849'], ([a, b, c, d, f, g, h, i]) => {
              if (!errEsperat(a, 1644, 'La reserva no existeix')) return ko('Amb la reserva 999999 ha de donar «La reserva no existeix»' + (a.err ? ' i dona ' + msgErr(a.err) : '') + '.');
              if (!errEsperat(b, 1644, 'Només es poden cancel·lar reserves pendents o confirmades')) return ko('Amb la reserva 5454 (check_out) ha de donar «Només es poden cancel·lar reserves pendents o confirmades»' + (b.err ? ' i dona ' + msgErr(b.err) : '') + '.');
              if (!errEsperat(c, 1644, 'Només es poden cancel·lar reserves pendents o confirmades')) return ko('Una reserva ja cancel·lada (5352) no es pot tornar a cancel·lar.');
              if (d.err) return ko('Cancel·lar la reserva 4088 falla: ' + msgErr(d.err));
              const [es, isv, ifin] = fila(f);
              if (es !== 'cancelada') return ko('La reserva 4088 no ha quedat cancel·lada.');
              if (!nombres(isv, 0) || !nombres(ifin, 952)) return ko('La reserva 4088 ha de quedar amb import_serveis 0.00 i import_final 952.00 (té ' + isv + ' i ' + ifin + ').');
              if (+fila(g)[0] !== 0) return ko('La reserva 4088 encara té serveis a Reserves_Serveis.');
              if (h.err || fila(i)[0] !== 'cancelada') return ko('Una reserva pendent (5849) també s\'ha de poder cancel·lar.');
              return true;
            });
          },
          pista: 'Segueix el patró de l\'activitat 34: variables, handler, validacions, <code>START TRANSACTION</code>, <code>DELETE</code>, <code>UPDATE</code> i <code>COMMIT</code>.',
          solucio: pre(DL("CREATE PROCEDURE cancela_reserva(IN p_reserva INT)\nBEGIN\n  DECLARE v_estat VARCHAR(20);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    ROLLBACK;\n    RESIGNAL;\n  END;\n  SELECT estat INTO v_estat FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_estat IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva no existeix';\n  ELSEIF v_estat NOT IN ('pendent', 'confirmada') THEN\n    SIGNAL SQLSTATE '45000'\n      SET MESSAGE_TEXT = 'Només es poden cancel·lar reserves pendents o confirmades';\n  END IF;\n  START TRANSACTION;\n    DELETE FROM Reserves_Serveis WHERE codi_reserva = p_reserva;\n    UPDATE Reserves\n    SET import_serveis = 0,\n        import_final = import_habitacions - descompte,\n        estat = 'cancelada'\n    WHERE codi_reserva = p_reserva;\n  COMMIT;\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE cancela_reserva(IN p_reserva INT)\nBEGIN\n  DECLARE v_estat VARCHAR(20);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    ROLLBACK;\n    RESIGNAL;\n  END;\n  SELECT estat INTO v_estat FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_estat IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva no existeix';\n  ELSEIF v_estat NOT IN ('pendent', 'confirmada') THEN\n    SIGNAL SQLSTATE '45000'\n      SET MESSAGE_TEXT = 'Només es poden cancel·lar reserves pendents o confirmades';\n  END IF;\n  START TRANSACTION;\n    DELETE FROM Reserves_Serveis WHERE codi_reserva = p_reserva;\n    UPDATE Reserves\n    SET import_serveis = 0,\n        import_final = import_habitacions - descompte,\n        estat = 'cancelada'\n    WHERE codi_reserva = p_reserva;\n  COMMIT;\nEND"))),
          explica: 'Aquest és el patró complet de l\'apartat 4.5: validar, obrir la transacció, escriure i confirmar, amb un handler que garanteix que, si res falla, no queda res a mitges.' }
      ] },

    /* ===================== Bloc 6 · Gestió d'errors amb handlers (4.6 i més) ===================== */
    /* 37 */
    { id: 'p37', titol: 'Un error previst', icona: '🪤', xp: 80, resum: 'CONTINUE HANDLER per a un error concret.',
      intro: 'Al formulari d\'alta, un correu o un DNI repetit no és cap desastre: n\'hi ha prou d\'informar-ne.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>afegeix_client_segur(IN p_nom VARCHAR(100), IN p_email VARCHAR(100), IN p_dni VARCHAR(20), OUT p_resultat VARCHAR(100))</code> amb un <code>CONTINUE HANDLER FOR 1062</code> que activi una variable. Si l\'INSERT ha fallat per duplicat, <code>p_resultat</code> ha de ser <code>duplicat</code>; si no, <code>creat &lt;codi&gt;</code> (per exemple <code>creat 2601</code>).',
          comprova(st) {
            const e = exigeix(st, 'afegeix_client_segur', ['IN', 'IN', 'IN', 'OUT']); if (e) return e;
            if (!/\bCONTINUE\s+HANDLER\s+FOR\s+1062\b/i.test(cos(st, 'afegeix_client_segur'))) return ko('Fes-ho amb DECLARE CONTINUE HANDLER FOR 1062.');
            return prova(st, ["CALL afegeix_client_segur('Aina', 'aina.nova@exemple.cat', '43123456K', @a)", 'SELECT @a', "CALL afegeix_client_segur('Aina', 'aina.altra@exemple.cat', '43123456K', @b)", "CALL afegeix_client_segur('Irene', 'irene.iglesias@telefonica.net', '11111111H', @c)", 'SELECT @b, @c', "SELECT codi_client FROM Clients WHERE email = 'aina.nova@exemple.cat'"], ([a, b, c, d, f, g]) => {
              const err = [a, c, d].find(errDe); if (err) return ko('Una crida dona error (' + msgErr(err.err) + '): el handler l\'hauria d\'haver capturat.');
              const codi = fila(g) && fila(g)[0];
              if (!codi) return ko('El client nou no s\'ha inserit.');
              if (fila(b)[0] !== 'creat ' + codi) return ko('Per al client nou, p_resultat val «' + vs(fila(b)[0]) + '» i hauria de ser «creat ' + codi + '».');
              if (fila(f)[0] !== 'duplicat') return ko('Amb un DNI repetit, p_resultat val «' + vs(fila(f)[0]) + '» i hauria de ser «duplicat».');
              if (fila(f)[1] !== 'duplicat') return ko('Amb un correu repetit, p_resultat val «' + vs(fila(f)[1]) + '» i hauria de ser «duplicat».');
              return true;
            });
          },
          pista: '<code>DECLARE v_duplicat BOOLEAN DEFAULT FALSE; DECLARE CONTINUE HANDLER FOR 1062 SET v_duplicat = TRUE;</code>, l\'INSERT i un IF amb <code>CONCAT(\'creat \', LAST_INSERT_ID())</code>.',
          solucio: pre(DL("CREATE PROCEDURE afegeix_client_segur(IN p_nom VARCHAR(100), IN p_email VARCHAR(100),\n                                      IN p_dni VARCHAR(20), OUT p_resultat VARCHAR(100))\nBEGIN\n  DECLARE v_duplicat BOOLEAN DEFAULT FALSE;\n  DECLARE CONTINUE HANDLER FOR 1062 SET v_duplicat = TRUE;\n  INSERT INTO Clients (tipus, nom, email, dni_nif)\n  VALUES ('particular', p_nom, p_email, p_dni);\n  IF v_duplicat THEN\n    SET p_resultat = 'duplicat';\n  ELSE\n    SET p_resultat = CONCAT('creat ', LAST_INSERT_ID());\n  END IF;\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE afegeix_client_segur(IN p_nom VARCHAR(100), IN p_email VARCHAR(100),\n                                      IN p_dni VARCHAR(20), OUT p_resultat VARCHAR(100))\nBEGIN\n  DECLARE v_duplicat BOOLEAN DEFAULT FALSE;\n  DECLARE CONTINUE HANDLER FOR 1062 SET v_duplicat = TRUE;\n  INSERT INTO Clients (tipus, nom, email, dni_nif)\n  VALUES ('particular', p_nom, p_email, p_dni);\n  IF v_duplicat THEN\n    SET p_resultat = 'duplicat';\n  ELSE\n    SET p_resultat = CONCAT('creat ', LAST_INSERT_ID());\n  END IF;\nEND"))),
          explica: 'Quan l\'INSERT falla amb l\'error 1062, el handler posa la variable a TRUE i l\'execució continua amb l\'IF. El handler no distingeix si el que es repeteix és el correu o el DNI: per saber-ho caldria llegir el missatge amb GET DIAGNOSTICS.' }
      ] },
    /* 38 */
    { id: 'p38', titol: 'NOT FOUND', icona: '🔎', xp: 80, resum: 'Un handler per al cas «no hi ha cap fila».',
      intro: 'L\'aplicació de la carta de serveis vol rebre -1 quan el servei no existeix, en lloc de NULL.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>preu_o_menys_u(IN p_servei INT, OUT p_preu DECIMAL(8,2))</code> amb un <code>CONTINUE HANDLER FOR NOT FOUND</code> que posi <code>p_preu</code> a -1 si el <code>SELECT … INTO</code> no troba el servei.',
          comprova(st) {
            const e = exigeix(st, 'preu_o_menys_u', ['IN', 'OUT']); if (e) return e;
            if (!/\bHANDLER\s+FOR\s+NOT\s+FOUND\b/i.test(cos(st, 'preu_o_menys_u'))) return ko('Fes-ho amb un handler FOR NOT FOUND.');
            return prova(st, ['CALL preu_o_menys_u(2, @a)', 'CALL preu_o_menys_u(999, @b)', 'CALL preu_o_menys_u(1, @c)', 'SELECT @a, @b, @c'], r => {
              const err = r.find(errDe); if (err) return ko('En cridar-lo falla: ' + msgErr(err.err));
              const [a, b, c] = fila(r[3]);
              if (!nombres(a, 16)) return ko('El servei 2 val 16.00 i surt ' + vs(a) + '.');
              if (!nombres(b, -1)) return ko('Per al servei 999 ha de sortir -1.00 i surt ' + vs(b) + '.');
              if (!nombres(c, 0)) return ko('El servei 1 és gratuït (0.00) i surt ' + vs(c) + '.');
              return true;
            });
          },
          pista: '<code>DECLARE CONTINUE HANDLER FOR NOT FOUND SET p_preu = -1;</code> i després <code>SELECT preu INTO p_preu FROM Serveis WHERE codi_servei = p_servei;</code>',
          solucio: pre(DL("CREATE PROCEDURE preu_o_menys_u(IN p_servei INT, OUT p_preu DECIMAL(8,2))\nBEGIN\n  DECLARE CONTINUE HANDLER FOR NOT FOUND SET p_preu = -1;\n  SELECT preu INTO p_preu FROM Serveis WHERE codi_servei = p_servei;\nEND")),
          fes: F(...TS(DL("CREATE PROCEDURE preu_o_menys_u(IN p_servei INT, OUT p_preu DECIMAL(8,2))\nBEGIN\n  DECLARE CONTINUE HANDLER FOR NOT FOUND SET p_preu = -1;\n  SELECT preu INTO p_preu FROM Serveis WHERE codi_servei = p_servei;\nEND"))),
          explica: '<code>NOT FOUND</code> captura les condicions amb SQLSTATE 02 (l\'avís 1329 d\'un <code>SELECT … INTO</code> sense files, i el final d\'un cursor). Fixa\'t que el servei 1 no és «no trobat»: existeix i val 0.' }
      ] },
    /* 39 */
    { id: 'p39', titol: 'Saber quin error ha passat', icona: '🩺', xp: 85, resum: 'GET DIAGNOSTICS dins d\'un handler general.',
      intro: 'L\'aplicació de recepció no vol rebre errors: vol un missatge en un paràmetre per mostrar-lo a la pantalla.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>canvia_estat_missatge(IN p_reserva INT, IN p_estat VARCHAR(20), OUT p_missatge VARCHAR(255))</code>. Dins d\'una transacció, fa l\'UPDATE de l\'estat i, si <code>ROW_COUNT()</code> és 0, SIGNAL amb <i>Cap reserva amb aquest codi</i>; si tot va bé, <code>p_missatge</code> = <code>Estat canviat</code>. Un <code>EXIT HANDLER FOR SQLEXCEPTION</code> ha de llegir l\'error amb <code>GET DIAGNOSTICS</code>, fer ROLLBACK i deixar a <code>p_missatge</code> el text <code>Error &lt;número&gt; (&lt;SQLSTATE&gt;): &lt;missatge&gt;</code>.',
          comprova(st) {
            const e = exigeix(st, 'canvia_estat_missatge', ['IN', 'IN', 'OUT']); if (e) return e;
            if (!/\bGET\s+(CURRENT\s+|STACKED\s+)?DIAGNOSTICS\b/i.test(cos(st, 'canvia_estat_missatge'))) return ko('Fes servir GET DIAGNOSTICS al handler.');
            return prova(st, ["CALL canvia_estat_missatge(999999, 'cancelada', @a)", c => ({ tx: !!c.tx }), "CALL canvia_estat_missatge(5291, 'check_in', @b)", 'SELECT @a, @b', 'SELECT estat FROM Reserves WHERE codi_reserva = 5291'], ([a, tx, b, c, d]) => {
              if (a.err || b.err) return ko('Les crides no haurien de donar cap error, i donen ' + msgErr((a.err || b.err)) + '.');
              const [m1, m2] = fila(c);
              if (m1 !== 'Error 1644 (45000): Cap reserva amb aquest codi') return ko('Amb la reserva 999999, p_missatge ha de ser «Error 1644 (45000): Cap reserva amb aquest codi» i és «' + vs(m1) + '»' + (m1 === null ? ' (si és NULL, GET DIAGNOSTICS no ha estat la primera sentència del handler?)' : '') + '.');
              if (tx.tx) return ko('Després de l\'error, la transacció continua oberta: fes ROLLBACK al handler.');
              if (m2 !== 'Estat canviat' || fila(d)[0] !== 'check_in') return ko('Amb dades correctes ha de canviar l\'estat i posar «Estat canviat» (ara «' + vs(m2) + '»).');
              return true;
            });
          },
          pista: 'Declara <code>v_codi CHAR(5)</code>, <code>v_num INT</code> i <code>v_text VARCHAR(255)</code> al bloc principal; al handler, primer <code>GET DIAGNOSTICS CONDITION 1 v_codi = RETURNED_SQLSTATE, v_num = MYSQL_ERRNO, v_text = MESSAGE_TEXT;</code>, després ROLLBACK i el CONCAT.',
          solucio: pre(DL("CREATE PROCEDURE canvia_estat_missatge(IN p_reserva INT, IN p_estat VARCHAR(20),\n                                       OUT p_missatge VARCHAR(255))\nBEGIN\n  DECLARE v_codi CHAR(5);\n  DECLARE v_num INT;\n  DECLARE v_text VARCHAR(255);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    GET DIAGNOSTICS CONDITION 1\n      v_codi = RETURNED_SQLSTATE, v_num = MYSQL_ERRNO, v_text = MESSAGE_TEXT;\n    ROLLBACK;\n    SET p_missatge = CONCAT('Error ', v_num, ' (', v_codi, '): ', v_text);\n  END;\n  START TRANSACTION;\n  UPDATE Reserves SET estat = p_estat WHERE codi_reserva = p_reserva;\n  IF ROW_COUNT() = 0 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cap reserva amb aquest codi';\n  END IF;\n  COMMIT;\n  SET p_missatge = 'Estat canviat';\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE canvia_estat_missatge(IN p_reserva INT, IN p_estat VARCHAR(20),\n                                       OUT p_missatge VARCHAR(255))\nBEGIN\n  DECLARE v_codi CHAR(5);\n  DECLARE v_num INT;\n  DECLARE v_text VARCHAR(255);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    GET DIAGNOSTICS CONDITION 1\n      v_codi = RETURNED_SQLSTATE, v_num = MYSQL_ERRNO, v_text = MESSAGE_TEXT;\n    ROLLBACK;\n    SET p_missatge = CONCAT('Error ', v_num, ' (', v_codi, '): ', v_text);\n  END;\n  START TRANSACTION;\n  UPDATE Reserves SET estat = p_estat WHERE codi_reserva = p_reserva;\n  IF ROW_COUNT() = 0 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cap reserva amb aquest codi';\n  END IF;\n  COMMIT;\n  SET p_missatge = 'Estat canviat';\nEND"))),
          explica: 'El SIGNAL activa el mateix handler que un error de MySQL. <code>GET DIAGNOSTICS</code> llegeix l\'àrea de diagnòstic de la sentència anterior: si abans fas qualsevol altra cosa (fins i tot ROLLBACK), l\'àrea queda buida i les variables no canvien.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Al handler, poses <code>ROLLBACK;</code> abans de <code>GET DIAGNOSTICS CONDITION 1 …</code>. Què obtens?',
          ops: ['Res: el ROLLBACK ha buidat l\'àrea de diagnòstic', 'El mateix error, perquè GET DIAGNOSTICS el recorda tot el handler', 'L\'error 1758 (Invalid condition number), que atura el procediment', 'Les dades del ROLLBACK: «0 rows affected»'],
          pista: 'Cada sentència (menys GET DIAGNOSTICS) substitueix el contingut de l\'àrea de diagnòstic.',
          explica: 'Després del ROLLBACK, l\'àrea de diagnòstic actual no té cap condició: <code>CONDITION 1</code> no existeix i les variables no canvien. Si necessites fer abans altres coses, fes servir <code>GET STACKED DIAGNOSTICS</code>, que conserva l\'error que ha activat el handler.' }
      ] },
    /* 40 */
    { id: 'p40', titol: 'El parany del 01000', icona: '🪤', xp: 85, resum: 'Errors que no són SQLEXCEPTION: els avisos convertits en error.',
      intro: 'El procediment de l\'activitat anterior ja és a la base de dades. Prova\'l amb un estat que no existeix.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p40', ["CREATE PROCEDURE canvia_estat_missatge(IN p_reserva INT, IN p_estat VARCHAR(20), OUT p_missatge VARCHAR(255))\nBEGIN\n  DECLARE v_codi CHAR(5);\n  DECLARE v_num INT;\n  DECLARE v_text VARCHAR(255);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    GET DIAGNOSTICS CONDITION 1 v_codi = RETURNED_SQLSTATE, v_num = MYSQL_ERRNO, v_text = MESSAGE_TEXT;\n    ROLLBACK;\n    SET p_missatge = CONCAT('Error ', v_num, ' (', v_codi, '): ', v_text);\n  END;\n  START TRANSACTION;\n  UPDATE Reserves SET estat = p_estat WHERE codi_reserva = p_reserva;\n  IF ROW_COUNT() = 0 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cap reserva amb aquest codi';\n  END IF;\n  COMMIT;\n  SET p_missatge = 'Estat canviat';\nEND"]); lab.refresca(); },
          enunciat: 'Crida <code>canvia_estat_missatge(5291, \'perduda\', @m)</code> i mostra <code>@m</code>. Després fes <code>ROLLBACK;</code>.',
          comprova(st) {
            const c = cridaFeta(st, 'canvia_estat_missatge', x => x.err && x.err.codi === 1265);
            if (!c) return buit('Encara no has cridat canvia_estat_missatge amb l\'estat \'perduda\'.');
            const L = st.log.filter(x => x.on !== 'prep' && x.tipus === 'sql' && x.n > c.n);
            const s = L.find(x => /^\s*SELECT\s+@/i.test(x.sql) && !x.err);
            if (!s) return buit('Mostra la variable amb SELECT.');
            if (!L.find(x => /^\s*ROLLBACK\s*;?\s*$/i.test(x.sql))) return buit('Ara fes ROLLBACK: la transacció ha quedat oberta.');
            return true;
          },
          pista: '<code>CALL canvia_estat_missatge(5291, \'perduda\', @m); SELECT @m; ROLLBACK;</code>',
          solucio: pre("CALL canvia_estat_missatge(5291, 'perduda', @m);   -- ERROR 1265 (01000)\nSELECT @m;   -- NULL\nROLLBACK;"),
          fes: F(ROOTM, T("CALL canvia_estat_missatge(5291, 'perduda', @m);"), T('SELECT @m;'), T('ROLLBACK;')),
          explica: 'El handler no s\'ha executat: l\'error 1265 té l\'SQLSTATE 01000, de la classe dels avisos. En mode estricte atura la sentència, però <code>SQLEXCEPTION</code> no el captura. El procediment s\'ha aturat amb la transacció oberta.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Quines condicions captura <code>SQLEXCEPTION</code>?',
          ops: ['Les que tenen un SQLSTATE que no comença per 00, 01 ni 02', 'Tots els errors que el client mostra com a ERROR', 'Només els errors llançats amb una sentència SIGNAL', 'Tots els errors i els avisos, però no les condicions NOT FOUND'],
          pista: 'Es decideix per la classe de l\'SQLSTATE, no pel fet que la sentència falli.',
          explica: '00 és èxit, 01 avís (<code>SQLWARNING</code>) i 02 «no trobat» (<code>NOT FOUND</code>). L\'1265 en mode estricte és un error amb SQLSTATE d\'avís: només el captura un handler per a <code>SQLWARNING</code>, per a 1265 o per a \'01000\'.' },
        { tipus: 'lab',
          enunciat: 'Corregeix <code>canvia_estat_missatge</code> perquè l\'estat \'perduda\' també doni un missatge a <code>p_missatge</code> i desfaci la transacció, sense donar error.',
          comprova(st) {
            const e = exigeix(st, 'canvia_estat_missatge', ['IN', 'IN', 'OUT']); if (e) return e;
            return prova(st, ["CALL canvia_estat_missatge(5291, 'perduda', @a)", c => ({ tx: !!c.tx }), "CALL canvia_estat_missatge(999999, 'cancelada', @b)", "CALL canvia_estat_missatge(5291, 'check_in', @c)", 'SELECT @a, @b, @c'], ([a, tx, b, c, d]) => {
              if (a.err) return buit('Amb \'perduda\' encara dona ' + msgErr(a.err) + '.');
              if (tx.tx) return ko('Amb \'perduda\' la transacció queda oberta: el handler ha de fer ROLLBACK.');
              const [m1, m2, m3] = fila(d);
              if (m1 !== 'Error 1265 (01000): Data truncated for column \'estat\' at row 1' && !/estat/i.test(m1 || '')) return ko('Amb \'perduda\', p_missatge val «' + vs(m1) + '».');
              if (b.err || m2 !== 'Error 1644 (45000): Cap reserva amb aquest codi') return ko('Amb la reserva 999999 ha de continuar dient «Error 1644 (45000): Cap reserva amb aquest codi».');
              if (c.err || m3 !== 'Estat canviat') return ko('Amb dades correctes ha de continuar dient «Estat canviat».');
              return true;
            });
          },
          pista: 'Dues solucions, que convé combinar: afegir <code>SQLWARNING</code> al handler (<code>FOR SQLEXCEPTION, SQLWARNING</code>) i validar l\'estat abans de l\'UPDATE.',
          solucio: pre("-- canvi mínim: el handler també captura SQLWARNING\nDECLARE EXIT HANDLER FOR SQLEXCEPTION, SQLWARNING\n\n" + DLD('canvia_estat_missatge', "CREATE PROCEDURE canvia_estat_missatge(IN p_reserva INT, IN p_estat VARCHAR(20),\n                                       OUT p_missatge VARCHAR(255))\nBEGIN\n  DECLARE v_codi CHAR(5);\n  DECLARE v_num INT;\n  DECLARE v_text VARCHAR(255);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION, SQLWARNING\n  BEGIN\n    GET DIAGNOSTICS CONDITION 1\n      v_codi = RETURNED_SQLSTATE, v_num = MYSQL_ERRNO, v_text = MESSAGE_TEXT;\n    ROLLBACK;\n    SET p_missatge = CONCAT('Error ', v_num, ' (', v_codi, '): ', v_text);\n  END;\n  START TRANSACTION;\n  UPDATE Reserves SET estat = p_estat WHERE codi_reserva = p_reserva;\n  IF ROW_COUNT() = 0 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cap reserva amb aquest codi';\n  END IF;\n  COMMIT;\n  SET p_missatge = 'Estat canviat';\nEND")),
          fes: F(...TS(DLD('canvia_estat_missatge', "CREATE PROCEDURE canvia_estat_missatge(IN p_reserva INT, IN p_estat VARCHAR(20),\n                                       OUT p_missatge VARCHAR(255))\nBEGIN\n  DECLARE v_codi CHAR(5);\n  DECLARE v_num INT;\n  DECLARE v_text VARCHAR(255);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION, SQLWARNING\n  BEGIN\n    GET DIAGNOSTICS CONDITION 1\n      v_codi = RETURNED_SQLSTATE, v_num = MYSQL_ERRNO, v_text = MESSAGE_TEXT;\n    ROLLBACK;\n    SET p_missatge = CONCAT('Error ', v_num, ' (', v_codi, '): ', v_text);\n  END;\n  START TRANSACTION;\n  UPDATE Reserves SET estat = p_estat WHERE codi_reserva = p_reserva;\n  IF ROW_COUNT() = 0 THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cap reserva amb aquest codi';\n  END IF;\n  COMMIT;\n  SET p_missatge = 'Estat canviat';\nEND"))),
          explica: 'Compte: un handler per a <code>SQLWARNING</code> també captura l\'avís 1329 d\'un <code>SELECT … INTO</code> sense files (si no hi ha cap handler <code>NOT FOUND</code>). Si el procediment depèn de comprovar si una variable ha quedat a NULL, valida abans els valors i deixa el handler només amb <code>SQLEXCEPTION</code>.' }
      ] },
    /* 41 */
    { id: 'p41', titol: 'Quin handler guanya?', icona: '🥇', xp: 85, resum: 'Diversos handlers al mateix bloc: guanya el més específic.',
      intro: 'Volem missatges diferents per a cada tipus d\'error en afegir un servei a una reserva.',
      lab: LAB,
      passos: [
        { tipus: 'ordena',
          enunciat: 'Ordena els handlers del mateix bloc de més prioritari a menys, per a un error que tots poden capturar.',
          elements: ['DECLARE … HANDLER FOR 1062', 'DECLARE … HANDLER FOR SQLSTATE \'23000\'', 'DECLARE … HANDLER FOR SQLEXCEPTION'],
          ok: [0, 1, 2],
          pista: 'Del més concret al més general.',
          explica: 'MySQL tria el handler més específic: primer el del número d\'error, després el de l\'SQLSTATE i, finalment, els generals. L\'ordre en què els declares no importa.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>alta_servei(IN p_reserva INT, IN p_servei INT, OUT p_resultat VARCHAR(50))</code> que insereixi a <code>Reserves_Serveis</code> una unitat del servei amb el seu preu (<code>INSERT … SELECT</code> des de <code>Serveis</code>) i posi <code>afegit</code>. Amb tres EXIT HANDLER: 1062 → <code>ja contractat</code>; 1452 → <code>reserva o servei inexistent</code>; qualsevol altre error → <code>error</code>.',
          comprova(st) {
            const e = exigeix(st, 'alta_servei', ['IN', 'IN', 'OUT']); if (e) return e;
            return prova(st, ['CALL alta_servei(5291, 2, @a)', 'CALL alta_servei(999999, 7, @b)', 'CALL alta_servei(5291, 7, @c)', 'CALL alta_servei(NULL, 7, @d)', 'SELECT @a, @b, @c, @d', 'SELECT quantitat, preu_unitari FROM Reserves_Serveis WHERE codi_reserva = 5291 AND codi_servei = 7'], r => {
              const err = r.slice(0, 4).find(errDe); if (err) return ko('Una crida dona error (' + msgErr(err.err) + '): els handlers l\'haurien de capturar.');
              const [a, b, c, d] = fila(r[4]);
              if (a !== 'ja contractat') return ko('Amb un servei que la reserva ja té, p_resultat ha de ser «ja contractat» i és «' + vs(a) + '».');
              if (b !== 'reserva o servei inexistent') return ko('Amb la reserva 999999, p_resultat ha de ser «reserva o servei inexistent» i és «' + vs(b) + '».');
              if (c !== 'afegit') return ko('Amb dades correctes, p_resultat ha de ser «afegit» i és «' + vs(c) + '».');
              if (d !== 'error') return ko('Amb la reserva NULL (error 1048), p_resultat ha de ser «error» i és «' + vs(d) + '».');
              const f = fila(r[5]); if (!f || +f[0] !== 1 || !nombres(f[1], 18)) return ko('La fila afegida ha de tenir quantitat 1 i el preu del servei (18.00).');
              return true;
            });
          },
          pista: '<code>DECLARE EXIT HANDLER FOR 1062 SET p_resultat = \'ja contractat\';</code> i els altres dos. L\'INSERT: <code>INSERT INTO Reserves_Serveis (…) SELECT p_reserva, p_servei, 1, preu, preu FROM Serveis WHERE codi_servei = p_servei;</code>',
          solucio: pre(DL("CREATE PROCEDURE alta_servei(IN p_reserva INT, IN p_servei INT, OUT p_resultat VARCHAR(50))\nBEGIN\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION SET p_resultat = 'error';\n  DECLARE EXIT HANDLER FOR 1452 SET p_resultat = 'reserva o servei inexistent';\n  DECLARE EXIT HANDLER FOR 1062 SET p_resultat = 'ja contractat';\n  INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n  SELECT p_reserva, p_servei, 1, preu, preu FROM Serveis WHERE codi_servei = p_servei;\n  SET p_resultat = 'afegit';\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE alta_servei(IN p_reserva INT, IN p_servei INT, OUT p_resultat VARCHAR(50))\nBEGIN\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION SET p_resultat = 'error';\n  DECLARE EXIT HANDLER FOR 1452 SET p_resultat = 'reserva o servei inexistent';\n  DECLARE EXIT HANDLER FOR 1062 SET p_resultat = 'ja contractat';\n  INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n  SELECT p_reserva, p_servei, 1, preu, preu FROM Serveis WHERE codi_servei = p_servei;\n  SET p_resultat = 'afegit';\nEND"))),
          explica: 'L\'1062 i l\'1452 tenen tots dos SQLSTATE 23000, i SQLEXCEPTION també els podria capturar, però guanya el handler del número concret. L\'1048 (NULL a una columna NOT NULL) no té handler propi i va al general.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Si el servei no existís (per exemple, el 999), què passaria amb aquest INSERT … SELECT?',
          ops: ['No insereix cap fila i p_resultat queda en «afegit»', 'Error 1452 i p_resultat «reserva o servei inexistent»', 'Error 1048 i p_resultat «error»', 'Error 1329 i p_resultat queda a NULL'],
          pista: 'Un INSERT … SELECT que no troba cap fila no és un error.',
          explica: 'El <code>SELECT</code> no torna cap fila i l\'<code>INSERT</code> n\'insereix 0, sense error. Si cal detectar-ho, comprova <code>ROW_COUNT()</code> o valida abans que el servei existeixi.' }
      ] },
    /* 42 */
    { id: 'p42', titol: 'Handlers en blocs niuats', icona: '🪆', xp: 90, resum: 'Un EXIT handler d\'un bloc interior només surt d\'aquell bloc.',
      intro: 'Volem afegir un paquet de tres serveis (esmorzar, aparcament i early check-in) a una reserva. Si algun ja hi és, s\'ha de saltar i continuar amb els altres.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 1,
          enunciat: 'Un EXIT HANDLER declarat en un bloc <code>BEGIN … END</code> de dins del procediment captura un error. Què passa després?',
          ops: ['S\'executa el handler i continua després d\'aquell bloc interior', 'S\'executa el handler i s\'acaba tot el procediment', 'Continua amb la sentència següent a la que ha fallat dins del bloc', 'L\'error arriba igualment a qui ha cridat'],
          pista: 'EXIT surt del bloc on es va declarar el handler.',
          explica: 'Un EXIT handler abandona el bloc on està declarat. Si és un bloc interior, l\'execució continua amb el que hi ha després d\'aquell bloc.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>paquet_benvinguda(IN p_reserva INT, OUT p_afegits INT, OUT p_saltats INT)</code> que intenti afegir a <code>Reserves_Serveis</code> els serveis 2, 7 i 22 (una unitat, amb el seu preu). Cada intent en un bloc <code>BEGIN … END</code> amb el seu EXIT HANDLER per a l\'error 1062 que sumi 1 a <code>p_saltats</code>; si l\'INSERT va bé, suma 1 a <code>p_afegits</code>.',
          comprova(st) {
            const e = exigeix(st, 'paquet_benvinguda', ['IN', 'OUT', 'OUT']); if (e) return e;
            return prova(st, ['CALL paquet_benvinguda(5291, @a, @s)', 'SELECT @a, @s', 'SELECT COUNT(*) FROM Reserves_Serveis WHERE codi_reserva = 5291', 'CALL paquet_benvinguda(5233, @a2, @s2)', 'SELECT @a2, @s2', 'CALL paquet_benvinguda(5233, @a3, @s3)', 'SELECT @a3, @s3'], ([a, b, c, d, f, g, h]) => {
              const err = [a, d, g].find(errDe); if (err) return ko('Una crida dona error (' + msgErr(err.err) + ').');
              const [x, y] = fila(b);
              if (x === null || y === null) return ko('p_afegits i p_saltats han de començar a 0 (són OUT: comencen a NULL).');
              if (+x !== 2 || +y !== 1) return ko('La reserva 5291 ja té l\'esmorzar: han de sortir 2 afegits i 1 saltat (surten ' + x + ' i ' + y + ').');
              if (+fila(c)[0] !== 3) return ko('La reserva 5291 hauria de quedar amb 3 serveis.');
              if (+fila(f)[0] !== 3 || +fila(f)[1] !== 0) return ko('La reserva 5233 no té cap servei: han de sortir 3 afegits i 0 saltats.');
              if (+fila(h)[0] !== 0 || +fila(h)[1] !== 3) return ko('Si es torna a cridar per a la 5233, han de sortir 0 afegits i 3 saltats.');
              return true;
            });
          },
          pista: '<code>SET p_afegits = 0, p_saltats = 0;</code> i, per a cada servei: <code>BEGIN DECLARE EXIT HANDLER FOR 1062 SET p_saltats = p_saltats + 1; INSERT …; SET p_afegits = p_afegits + 1; END;</code>',
          solucio: pre(DL("CREATE PROCEDURE paquet_benvinguda(IN p_reserva INT, OUT p_afegits INT, OUT p_saltats INT)\nBEGIN\n  SET p_afegits = 0, p_saltats = 0;\n  BEGIN\n    DECLARE EXIT HANDLER FOR 1062 SET p_saltats = p_saltats + 1;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    SELECT p_reserva, codi_servei, 1, preu, preu FROM Serveis WHERE codi_servei = 2;\n    SET p_afegits = p_afegits + 1;\n  END;\n  BEGIN\n    DECLARE EXIT HANDLER FOR 1062 SET p_saltats = p_saltats + 1;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    SELECT p_reserva, codi_servei, 1, preu, preu FROM Serveis WHERE codi_servei = 7;\n    SET p_afegits = p_afegits + 1;\n  END;\n  BEGIN\n    DECLARE EXIT HANDLER FOR 1062 SET p_saltats = p_saltats + 1;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    SELECT p_reserva, codi_servei, 1, preu, preu FROM Serveis WHERE codi_servei = 22;\n    SET p_afegits = p_afegits + 1;\n  END;\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE paquet_benvinguda(IN p_reserva INT, OUT p_afegits INT, OUT p_saltats INT)\nBEGIN\n  SET p_afegits = 0, p_saltats = 0;\n  BEGIN\n    DECLARE EXIT HANDLER FOR 1062 SET p_saltats = p_saltats + 1;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    SELECT p_reserva, codi_servei, 1, preu, preu FROM Serveis WHERE codi_servei = 2;\n    SET p_afegits = p_afegits + 1;\n  END;\n  BEGIN\n    DECLARE EXIT HANDLER FOR 1062 SET p_saltats = p_saltats + 1;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    SELECT p_reserva, codi_servei, 1, preu, preu FROM Serveis WHERE codi_servei = 7;\n    SET p_afegits = p_afegits + 1;\n  END;\n  BEGIN\n    DECLARE EXIT HANDLER FOR 1062 SET p_saltats = p_saltats + 1;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    SELECT p_reserva, codi_servei, 1, preu, preu FROM Serveis WHERE codi_servei = 22;\n    SET p_afegits = p_afegits + 1;\n  END;\nEND"))),
          explica: 'Cada bloc té el seu handler: quan un INSERT falla, el handler compta el salt i s\'abandona només aquell bloc (no s\'executa el <code>SET p_afegits</code> de dins). Un error diferent de l\'1062 no el capturaria cap handler i arribaria a qui ha cridat.' }
      ] },
    /* 43 */
    { id: 'p43', titol: 'Un registre d\'errors', icona: '📓', xp: 95, resum: 'Anotar l\'error en una taula i tornar-lo igualment a qui ha cridat.',
      intro: 'Volem saber quins errors donen els procediments a producció. La taula <code>Registre_Errors</code> és buida i està preparada per a això.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>afegeix_servei_log(IN p_reserva INT, IN p_servei INT, IN p_quantitat INT)</code>: agafa el preu del servei i, dins d\'una transacció, suma l\'import a <code>import_serveis</code> i insereix la fila a <code>Reserves_Serveis</code>. L\'EXIT HANDLER FOR SQLEXCEPTION ha de llegir l\'error (GET DIAGNOSTICS), fer ROLLBACK, inserir a <code>Registre_Errors</code> (<code>procediment</code> = \'afegeix_servei_log\', <code>codi_error</code>, <code>estat_sql</code>, <code>missatge</code>) i fer RESIGNAL.',
          comprova(st) {
            const e = exigeix(st, 'afegeix_servei_log', ['IN', 'IN', 'IN']); if (e) return e;
            return prova(st, ['CALL afegeix_servei_log(5291, 2, 1)', 'SELECT procediment, codi_error, estat_sql, missatge FROM Registre_Errors', 'SELECT import_serveis FROM Reserves WHERE codi_reserva = 5291', 'CALL afegeix_servei_log(5291, 7, 1)', 'SELECT import_serveis FROM Reserves WHERE codi_reserva = 5291', 'SELECT COUNT(*) FROM Registre_Errors'], ([a, b, c, d, f, g]) => {
              if (!a.err) return ko('Afegir un servei repetit ha de tornar l\'error a qui crida (RESIGNAL).');
              if (a.err.codi !== 1062) return ko('L\'error que arriba a qui crida ha de ser l\'original (1062) i és ' + msgErr(a.err) + '.');
              const r0 = b.rows && b.rows[0];
              if (!r0) return ko('L\'error no ha quedat anotat a Registre_Errors. Compte: si el ROLLBACK va després de l\'INSERT del registre, també desfà l\'anotació.');
              if (r0[0] !== 'afegeix_servei_log' || +r0[1] !== 1062 || r0[2] !== '23000' || !/Duplicate entry '5291-2'/.test(r0[3] || '')) return ko('L\'anotació ha de tenir afegeix_servei_log, 1062, 23000 i el missatge de l\'error (té ' + r0.map(vs).join(', ') + '). Si el codi o el missatge són NULL, GET DIAGNOSTICS no és la primera sentència del handler.');
              if (!nombres(fila(c)[0], 64)) return ko('Després de l\'error, l\'import de la 5291 hauria de continuar sent 64.00 (és ' + fila(c)[0] + ').');
              if (d.err) return ko('Afegir l\'aparcament falla: ' + msgErr(d.err));
              if (!nombres(fila(f)[0], 82) || +fila(g)[0] !== 1) return ko('Amb dades correctes, l\'import ha de pujar a 82.00 i no s\'ha d\'anotar res.');
              return true;
            });
          },
          pista: 'Ordre dins del handler: <code>GET DIAGNOSTICS …;</code> <code>ROLLBACK;</code> <code>INSERT INTO Registre_Errors …;</code> <code>RESIGNAL;</code>. Declara les variables al bloc principal, no dins del handler.',
          solucio: pre(DL("CREATE PROCEDURE afegeix_servei_log(IN p_reserva INT, IN p_servei INT, IN p_quantitat INT)\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  DECLARE v_estat CHAR(5);\n  DECLARE v_num INT;\n  DECLARE v_text VARCHAR(255);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    GET DIAGNOSTICS CONDITION 1\n      v_estat = RETURNED_SQLSTATE, v_num = MYSQL_ERRNO, v_text = MESSAGE_TEXT;\n    ROLLBACK;\n    INSERT INTO Registre_Errors (procediment, codi_error, estat_sql, missatge)\n    VALUES ('afegeix_servei_log', v_num, v_estat, v_text);\n    RESIGNAL;\n  END;\n  SELECT preu INTO v_preu FROM Serveis WHERE codi_servei = p_servei;\n  START TRANSACTION;\n    UPDATE Reserves SET import_serveis = import_serveis + v_preu * p_quantitat\n    WHERE codi_reserva = p_reserva;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    VALUES (p_reserva, p_servei, p_quantitat, v_preu, v_preu * p_quantitat);\n  COMMIT;\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE afegeix_servei_log(IN p_reserva INT, IN p_servei INT, IN p_quantitat INT)\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  DECLARE v_estat CHAR(5);\n  DECLARE v_num INT;\n  DECLARE v_text VARCHAR(255);\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    GET DIAGNOSTICS CONDITION 1\n      v_estat = RETURNED_SQLSTATE, v_num = MYSQL_ERRNO, v_text = MESSAGE_TEXT;\n    ROLLBACK;\n    INSERT INTO Registre_Errors (procediment, codi_error, estat_sql, missatge)\n    VALUES ('afegeix_servei_log', v_num, v_estat, v_text);\n    RESIGNAL;\n  END;\n  SELECT preu INTO v_preu FROM Serveis WHERE codi_servei = p_servei;\n  START TRANSACTION;\n    UPDATE Reserves SET import_serveis = import_serveis + v_preu * p_quantitat\n    WHERE codi_reserva = p_reserva;\n    INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total)\n    VALUES (p_reserva, p_servei, p_quantitat, v_preu, v_preu * p_quantitat);\n  COMMIT;\nEND"))),
          explica: 'L\'anotació es fa després del ROLLBACK, fora de la transacció desfeta: amb <code>autocommit</code> es confirma sola. <code>RESIGNAL</code> continua tornant l\'error original encara que entremig s\'hagin executat altres sentències: treballa amb l\'error que ha activat el handler.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Un company declara les variables dins del handler: <code>BEGIN DECLARE v_text TEXT; GET DIAGNOSTICS CONDITION 1 v_text = MESSAGE_TEXT; …</code>. Què hi troba?',
          ops: ['NULL: les declaracions del bloc han buidat l\'àrea de diagnòstic', 'El missatge de l\'error, com sempre', 'Un error 1327, perquè v_text encara no existeix en aquell moment', 'El text «DECLARE»'],
          pista: 'Ho hem comprovat a MySQL 8.0: entrar en un bloc amb declaracions compta com una sentència.',
          explica: 'En entrar al bloc del handler, les declaracions netegen l\'àrea de diagnòstic actual i <code>GET DIAGNOSTICS CONDITION 1</code> ja no troba res. Declara les variables al bloc principal o fes servir <code>GET STACKED DIAGNOSTICS</code>.' }
      ] },
    /* 44 */
    { id: 'p44', titol: 'Condicions amb nom', icona: '🏷️', xp: 90, resum: 'DECLARE … CONDITION, SIGNAL d\'una condició i RESIGNAL amb un missatge nou.',
      intro: 'Els números d\'error no expliquen gaire. Amb condicions amb nom, el codi es llegeix millor i els missatges poden ser més clars.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>nou_client_dni(IN p_nom VARCHAR(100), IN p_email VARCHAR(100), IN p_dni VARCHAR(20))</code> amb dues condicions: <code>clau_duplicada</code> (error 1062) i <code>dni_incorrecte</code> (SQLSTATE \'45000\'). Si el DNI no té 9 caràcters, <code>SIGNAL dni_incorrecte</code> amb <i>El DNI ha de tenir 9 caràcters</i>. Un EXIT HANDLER per a <code>clau_duplicada</code> ha de fer <code>RESIGNAL</code> amb el missatge <i>Ja hi ha un client amb aquest DNI o correu</i>. Si tot va bé, insereix el client.',
          comprova(st) {
            const e = exigeix(st, 'nou_client_dni', ['IN', 'IN', 'IN']); if (e) return e;
            const c0 = cos(st, 'nou_client_dni');
            if (!/\bCONDITION\s+FOR\s+1062\b/i.test(c0) || !/\bCONDITION\s+FOR\s+SQLSTATE\b/i.test(c0)) return ko('Declara les dues condicions amb nom (CONDITION FOR 1062 i CONDITION FOR SQLSTATE \'45000\').');
            if (!/\bSIGNAL\s+dni_incorrecte\b/i.test(c0)) return ko('Llança l\'error del DNI amb SIGNAL dni_incorrecte.');
            return prova(st, ["CALL nou_client_dni('A', 'a@prova.cat', '123')", "CALL nou_client_dni('A', 'a@prova.cat', '66089628W')", "CALL nou_client_dni('A', 'celine.martin@orange.fr', '12345678Z')", "CALL nou_client_dni('A', 'a@prova.cat', '12345678Z')", "SELECT COUNT(*) FROM Clients WHERE dni_nif = '12345678Z'"], ([a, b, c, d, f]) => {
              if (!errEsperat(a, 1644, 'El DNI ha de tenir 9 caràcters')) return ko('Amb el DNI \'123\' ha de donar ERROR 1644 (45000) «El DNI ha de tenir 9 caràcters»' + (a.err ? ' i dona ' + msgErr(a.err) : '') + '.');
              if (!errEsperat(b, 1062, 'Ja hi ha un client amb aquest DNI o correu')) return ko('Amb un DNI repetit ha de donar ERROR 1062 (23000) amb el missatge nou' + (b.err ? ' i dona ' + msgErr(b.err) : '') + '.');
              if (!errEsperat(c, 1062, 'Ja hi ha un client amb aquest DNI o correu')) return ko('Amb un correu repetit també ha de donar l\'error 1062 amb el missatge nou.');
              if (d.err) return ko('Amb dades correctes falla: ' + msgErr(d.err));
              if (+fila(f)[0] !== 1) return ko('El client nou no s\'ha inserit.');
              return true;
            });
          },
          pista: '<code>DECLARE clau_duplicada CONDITION FOR 1062; DECLARE dni_incorrecte CONDITION FOR SQLSTATE \'45000\'; DECLARE EXIT HANDLER FOR clau_duplicada RESIGNAL SET MESSAGE_TEXT = \'…\';</code>',
          solucio: pre(DL("CREATE PROCEDURE nou_client_dni(IN p_nom VARCHAR(100), IN p_email VARCHAR(100),\n                                IN p_dni VARCHAR(20))\nBEGIN\n  DECLARE clau_duplicada CONDITION FOR 1062;\n  DECLARE dni_incorrecte CONDITION FOR SQLSTATE '45000';\n  DECLARE EXIT HANDLER FOR clau_duplicada\n    RESIGNAL SET MESSAGE_TEXT = 'Ja hi ha un client amb aquest DNI o correu';\n  IF CHAR_LENGTH(p_dni) <> 9 THEN\n    SIGNAL dni_incorrecte SET MESSAGE_TEXT = 'El DNI ha de tenir 9 caràcters';\n  END IF;\n  INSERT INTO Clients (nom, email, dni_nif) VALUES (p_nom, p_email, p_dni);\nEND")),
          fes: F(...TS(DL("CREATE PROCEDURE nou_client_dni(IN p_nom VARCHAR(100), IN p_email VARCHAR(100),\n                                IN p_dni VARCHAR(20))\nBEGIN\n  DECLARE clau_duplicada CONDITION FOR 1062;\n  DECLARE dni_incorrecte CONDITION FOR SQLSTATE '45000';\n  DECLARE EXIT HANDLER FOR clau_duplicada\n    RESIGNAL SET MESSAGE_TEXT = 'Ja hi ha un client amb aquest DNI o correu';\n  IF CHAR_LENGTH(p_dni) <> 9 THEN\n    SIGNAL dni_incorrecte SET MESSAGE_TEXT = 'El DNI ha de tenir 9 caràcters';\n  END IF;\n  INSERT INTO Clients (nom, email, dni_nif) VALUES (p_nom, p_email, p_dni);\nEND"))),
          explica: '<code>RESIGNAL SET MESSAGE_TEXT</code> conserva el número (1062) i l\'SQLSTATE (23000) de l\'error original i en canvia el missatge. <code>SIGNAL</code> crea un error nou; <code>RESIGNAL</code> torna a llançar el que s\'està gestionant.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Què passa si escrius <code>SIGNAL clau_duplicada;</code> (la condició definida amb el número 1062)?',
          ops: ['ERROR 1646 en crear-lo: SIGNAL vol condicions amb SQLSTATE', 'Llança l\'error 1062 amb el missatge original de MySQL', 'Llança l\'error 1644 amb l\'SQLSTATE 45000', 'Res: SIGNAL ignora sempre les condicions amb nom declarades al bloc'],
          pista: 'Un número d\'error de MySQL no diu quin SQLSTATE hauria de tenir.',
          explica: 'MySQL no deixa crear el procediment: <i>SIGNAL/RESIGNAL can only use a CONDITION defined with SQLSTATE</i>. Una condició amb número només serveix per als handlers.' }
      ] },

    /* ===================== Bloc 7 · Crides niuades i recursivitat ===================== */
    /* 45 */
    { id: 'p45', titol: 'Un procediment en crida un altre', icona: '🔗', xp: 90, resum: 'Reutilitzar procediments: CALL amb variables locals com a OUT.',
      intro: 'El procediment <code>preu_amb_iva</code> ja existeix. En lloc de tornar a escriure el càlcul de l\'IVA, la factura el farà servir.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p45', [P_PREU_IVA]); lab.refresca(); },
          enunciat: 'Crea <code>factura_reserva(IN p_reserva INT)</code>: desa l\'<code>import_final</code> de la reserva en una variable local, crida <code>preu_amb_iva</code> amb un 10 % i una altra variable local com a OUT, i mostra <code>reserva</code>, <code>base</code> i <code>total_amb_iva</code>. Prova-ho amb la reserva 5291.',
          comprova(st) {
            const e = exigeix(st, 'factura_reserva', ['IN']); if (e) return e;
            if (!/\bCALL\s+(`?cadena`?\.)?`?preu_amb_iva`?\s*\(/i.test(cos(st, 'factura_reserva'))) return ko('El càlcul de l\'IVA s\'ha de fer cridant preu_amb_iva, no tornant-lo a escriure.');
            return prova(st, ['CALL factura_reserva(5291)', 'CALL factura_reserva(4088)'], ([a, b]) => {
              if (a.err || b.err) return ko('En cridar-lo falla: ' + msgErr((a.err || b.err)));
              const chk = (r, base, total) => { const x = res(r)[res(r).length - 1]; if (!x) return false; const c = x.cols.map(low); const f = x.rows[0] || []; return c.includes('base') && c.includes('total_amb_iva') && nombres(f[c.indexOf('base')], base) && nombres(f[c.indexOf('total_amb_iva')], total); };
              if (!chk(a, 243, 267.3)) return ko('Per a la reserva 5291 ha de mostrar base 243.00 i total_amb_iva 267.30.');
              if (!chk(b, 1041.6, 1145.76)) return ko('Per a la reserva 4088 ha de mostrar base 1041.60 i total_amb_iva 1145.76.');
              if (!cridaFeta(st, 'factura_reserva', x => !x.err)) return buit('Correcte. Ara crida\'l per a la reserva 5291.');
              return true;
            });
          },
          pista: '<code>DECLARE v_base, v_total DECIMAL(10,2); SELECT import_final INTO v_base …; CALL preu_amb_iva(v_base, 10, v_total); SELECT p_reserva AS reserva, v_base AS base, v_total AS total_amb_iva;</code>',
          solucio: pre(DL("CREATE PROCEDURE factura_reserva(IN p_reserva INT)\nBEGIN\n  DECLARE v_base, v_total DECIMAL(10,2);\n  SELECT import_final INTO v_base FROM Reserves WHERE codi_reserva = p_reserva;\n  CALL preu_amb_iva(v_base, 10, v_total);\n  SELECT p_reserva AS reserva, v_base AS base, v_total AS total_amb_iva;\nEND") + '\n\nCALL factura_reserva(5291);'),
          fes: F(WB(DL("CREATE PROCEDURE factura_reserva(IN p_reserva INT)\nBEGIN\n  DECLARE v_base, v_total DECIMAL(10,2);\n  SELECT import_final INTO v_base FROM Reserves WHERE codi_reserva = p_reserva;\n  CALL preu_amb_iva(v_base, 10, v_total);\n  SELECT p_reserva AS reserva, v_base AS base, v_total AS total_amb_iva;\nEND")), WB('CALL factura_reserva(5291);')),
          explica: 'Dins d\'un procediment, als paràmetres OUT d\'un altre s\'hi pot passar una variable local (o un paràmetre del procediment que crida). Si el càlcul de l\'IVA canvia, només cal canviar <code>preu_amb_iva</code>.' }
      ] },
    /* 46 */
    { id: 'p46', titol: 'Errors que travessen crides', icona: '🌊', xp: 95, resum: 'Un handler de qui crida captura els errors del procediment cridat.',
      intro: 'La comprovació de si una reserva està oberta es fa servir a molts llocs, i per això està en un procediment a part: <code>valida_reserva_oberta</code>.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 0,
          enunciat: '<code>a()</code> té un EXIT HANDLER FOR SQLEXCEPTION i crida <code>b()</code>, que fa un SIGNAL i no té cap handler. Qui gestiona l\'error?',
          ops: ['El handler d\'a(): l\'error surt de b() per la sentència CALL', 'Ningú: els handlers no veuen els errors d\'altres procediments', 'El client, perquè b() no el gestiona', 'b() torna NULL i a() continua'],
          pista: 'Per a a(), el CALL és una sentència més que pot fallar.',
          explica: 'Si b() no gestiona l\'error, aquest surt per la sentència <code>CALL b()</code> d\'a(), i els handlers d\'a() el poden capturar com qualsevol altre.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p46', ["CREATE PROCEDURE valida_reserva_oberta(IN p_reserva INT)\nBEGIN\n  IF NOT EXISTS (SELECT 1 FROM Reserves WHERE codi_reserva = p_reserva\n                 AND estat IN ('pendent', 'confirmada')) THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva no està pendent ni confirmada';\n  END IF;\nEND"]); lab.refresca(); },
          enunciat: 'Crea <code>intenta_checkin(IN p_reserva INT, OUT p_resultat VARCHAR(100))</code>: crida <code>valida_reserva_oberta</code>, posa la reserva en <code>check_in</code> i <code>p_resultat</code> = <code>Fet</code>. Amb un EXIT HANDLER FOR SQLEXCEPTION que, amb GET DIAGNOSTICS, deixi a <code>p_resultat</code> <code>No: </code> seguit del missatge de l\'error.',
          comprova(st) {
            const e = exigeix(st, 'intenta_checkin', ['IN', 'OUT']); if (e) return e;
            if (!/\bCALL\s+(`?cadena`?\.)?`?valida_reserva_oberta`?/i.test(cos(st, 'intenta_checkin'))) return ko('La validació s\'ha de fer cridant valida_reserva_oberta.');
            return prova(st, ['CALL intenta_checkin(5454, @a)', 'CALL intenta_checkin(999999, @b)', 'CALL intenta_checkin(5291, @c)', 'SELECT @a, @b, @c', 'SELECT estat FROM Reserves WHERE codi_reserva IN (5454, 5291) ORDER BY codi_reserva'], ([a, b, c, d, f]) => {
              const err = [a, b, c].find(errDe); if (err) return ko('Una crida dona error (' + msgErr(err.err) + '): el handler l\'hauria de capturar.');
              const [x, y, z] = fila(d);
              if (x !== 'No: La reserva no està pendent ni confirmada') return ko('Amb la reserva 5454, p_resultat ha de ser «No: La reserva no està pendent ni confirmada» i és «' + vs(x) + '».');
              if (y !== 'No: La reserva no està pendent ni confirmada') return ko('Amb una reserva que no existeix, p_resultat també ha de començar per «No: ».');
              if (z !== 'Fet') return ko('Amb la reserva 5291, p_resultat ha de ser «Fet» i és «' + vs(z) + '».');
              if (f.rows.map(r => r[0]).join(',') !== 'check_in,check_out') return ko('Només la reserva 5291 ha de passar a check_in.');
              return true;
            });
          },
          pista: 'Al handler: <code>GET DIAGNOSTICS CONDITION 1 p_resultat = MESSAGE_TEXT; SET p_resultat = CONCAT(\'No: \', p_resultat);</code>',
          solucio: pre(DL("CREATE PROCEDURE intenta_checkin(IN p_reserva INT, OUT p_resultat VARCHAR(100))\nBEGIN\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    GET DIAGNOSTICS CONDITION 1 p_resultat = MESSAGE_TEXT;\n    SET p_resultat = CONCAT('No: ', p_resultat);\n  END;\n  CALL valida_reserva_oberta(p_reserva);\n  UPDATE Reserves SET estat = 'check_in' WHERE codi_reserva = p_reserva;\n  SET p_resultat = 'Fet';\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE intenta_checkin(IN p_reserva INT, OUT p_resultat VARCHAR(100))\nBEGIN\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    GET DIAGNOSTICS CONDITION 1 p_resultat = MESSAGE_TEXT;\n    SET p_resultat = CONCAT('No: ', p_resultat);\n  END;\n  CALL valida_reserva_oberta(p_reserva);\n  UPDATE Reserves SET estat = 'check_in' WHERE codi_reserva = p_reserva;\n  SET p_resultat = 'Fet';\nEND"))),
          explica: 'El SIGNAL de <code>valida_reserva_oberta</code> atura aquell procediment i surt per la sentència CALL, on l\'agafa el handler d\'<code>intenta_checkin</code>. Així, les validacions comunes es poden escriure una sola vegada.' }
      ] },
    /* 47 */
    { id: 'p47', titol: 'Resultats de procediments niuats', icona: '📚', xp: 90, resum: 'Els SELECT dels procediments cridats també arriben al client.',
      intro: 'Ja hi ha dos procediments d\'informe: <code>dades_hotel</code> i <code>reserves_per_estat</code>. Volem un informe que els ajunti.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'p47', ["CREATE PROCEDURE dades_hotel(IN p_hotel INT)\nSELECT nom, ciutat, categoria FROM Hotels WHERE codi_hotel = p_hotel", "CREATE PROCEDURE reserves_per_estat(IN p_hotel INT)\nSELECT estat, COUNT(*) AS reserves FROM Reserves WHERE codi_hotel = p_hotel GROUP BY estat ORDER BY estat"]); lab.refresca(); },
          enunciat: 'Crea <code>informe_hotel(IN p_hotel INT)</code> que cridi <code>dades_hotel</code> i <code>reserves_per_estat</code> i, al final, mostri <code>ingressos</code>: la suma de l\'<code>import_final</code> de les reserves no cancel·lades de l\'hotel. Crida\'l per a l\'hotel 4.',
          comprova(st) {
            const e = exigeix(st, 'informe_hotel', ['IN']); if (e) return e;
            const c0 = cos(st, 'informe_hotel');
            if (!/\bCALL\s+(`?cadena`?\.)?`?dades_hotel`?/i.test(c0) || !/\bCALL\s+(`?cadena`?\.)?`?reserves_per_estat`?/i.test(c0)) return ko('informe_hotel ha de cridar dades_hotel i reserves_per_estat.');
            return prova(st, ['CALL informe_hotel(4)'], ([a]) => {
              if (a.err) return ko('En cridar-lo falla: ' + msgErr(a.err));
              const R = res(a);
              if (R.length !== 3) return ko('La crida ha de tornar 3 resultats (dades, reserves per estat i ingressos) i en torna ' + R.length + '.');
              if (low(R[0].cols[0]) !== 'nom' || low(R[1].cols[0]) !== 'estat') return ko('L\'ordre dels resultats ha de ser: dades_hotel, reserves_per_estat i els ingressos.');
              const esp = val(st, "SELECT SUM(import_final) FROM Reserves WHERE codi_hotel = 4 AND estat <> 'cancelada'");
              if (low(R[2].cols[0]) !== 'ingressos' || !nombres(R[2].rows[0][0], esp)) return ko('L\'últim resultat ha de ser la columna ingressos amb ' + esp + '.');
              if (!cridaFeta(st, 'informe_hotel', x => !x.err)) return buit('Correcte. Ara crida\'l per a l\'hotel 4.');
              return true;
            });
          },
          pista: '<code>CALL dades_hotel(p_hotel); CALL reserves_per_estat(p_hotel); SELECT SUM(import_final) AS ingressos FROM …;</code>',
          solucio: pre(DL("CREATE PROCEDURE informe_hotel(IN p_hotel INT)\nBEGIN\n  CALL dades_hotel(p_hotel);\n  CALL reserves_per_estat(p_hotel);\n  SELECT SUM(import_final) AS ingressos\n  FROM Reserves WHERE codi_hotel = p_hotel AND estat <> 'cancelada';\nEND") + '\n\nCALL informe_hotel(4);'),
          fes: F(...TS(DL("CREATE PROCEDURE informe_hotel(IN p_hotel INT)\nBEGIN\n  CALL dades_hotel(p_hotel);\n  CALL reserves_per_estat(p_hotel);\n  SELECT SUM(import_final) AS ingressos\n  FROM Reserves WHERE codi_hotel = p_hotel AND estat <> 'cancelada';\nEND")), T('CALL informe_hotel(4);')),
          explica: 'Tots els resultats de la cadena de crides arriben al client, en l\'ordre en què s\'executen. Per al client és una sola crida amb tres resultats.' }
      ] },
    /* 48 */
    { id: 'p48', titol: 'Recursivitat: la cadena de comandament', icona: '🪜', xp: 100, resum: 'Un procediment que es crida a si mateix i max_sp_recursion_depth.',
      intro: 'Cada empleat té un supervisor (<code>supervisor_id</code>), que té el seu supervisor, i així fins al director. Volem veure tota la cadena d\'un empleat.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>cadena_comandament(IN p_empleat INT)</code> que mostri <code>codi_empleat</code>, <code>nom</code> i <code>carrec</code> de l\'empleat i, si té supervisor, es cridi a si mateix amb el supervisor. Crida\'l per a l\'empleat 44: llegeix l\'error, canvia <code>max_sp_recursion_depth</code> a 10 per a la teva sessió i torna-ho a provar.',
          comprova(st) {
            const e = exigeix(st, 'cadena_comandament', ['IN']); if (e) return e;
            if (!/\bCALL\s+(`?cadena`?\.)?`?cadena_comandament`?/i.test(cos(st, 'cadena_comandament'))) return ko('Ha de ser recursiu: cadena_comandament s\'ha de cridar a si mateix.');
            return prova(st, ['SET max_sp_recursion_depth = 10', 'CALL cadena_comandament(44)', 'CALL cadena_comandament(30)'], ([, a, b]) => {
              if (a.err) return ko('Amb max_sp_recursion_depth = 10 falla: ' + msgErr(a.err));
              const R = res(a);
              const codis = R.map(x => x.rows[0] ? +x.rows[0][0] : null);
              if (codis.join(',') !== '44,40,31,30') return ko('Per a l\'empleat 44 han de sortir els empleats 44, 40, 31 i 30, un resultat per nivell (surten ' + codis.join(', ') + ').');
              if (res(b).length !== 1) return ko('Per al director (30) ha de sortir només ell.');
              if (!cridaFeta(st, 'cadena_comandament', x => x.err && x.err.codi === 1456)) return buit('El procediment és correcte. Crida\'l amb el valor per defecte de max_sp_recursion_depth per veure l\'error.');
              if (!cridaFeta(st, 'cadena_comandament', x => !x.err)) return buit('Ara canvia max_sp_recursion_depth i torna\'l a cridar.');
              return true;
            });
          },
          pista: '<code>SELECT supervisor_id INTO v_cap …; IF v_cap IS NOT NULL THEN CALL cadena_comandament(v_cap); END IF;</code>. Després: <code>SET max_sp_recursion_depth = 10;</code>',
          solucio: pre(DL("CREATE PROCEDURE cadena_comandament(IN p_empleat INT)\nBEGIN\n  DECLARE v_cap INT;\n  SELECT codi_empleat, nom, carrec FROM Empleats WHERE codi_empleat = p_empleat;\n  SELECT supervisor_id INTO v_cap FROM Empleats WHERE codi_empleat = p_empleat;\n  IF v_cap IS NOT NULL THEN\n    CALL cadena_comandament(v_cap);\n  END IF;\nEND") + '\n\nCALL cadena_comandament(44);   -- ERROR 1456\nSET max_sp_recursion_depth = 10;\nCALL cadena_comandament(44);'),
          fes: F(...TS(DL("CREATE PROCEDURE cadena_comandament(IN p_empleat INT)\nBEGIN\n  DECLARE v_cap INT;\n  SELECT codi_empleat, nom, carrec FROM Empleats WHERE codi_empleat = p_empleat;\n  SELECT supervisor_id INTO v_cap FROM Empleats WHERE codi_empleat = p_empleat;\n  IF v_cap IS NOT NULL THEN\n    CALL cadena_comandament(v_cap);\n  END IF;\nEND")), T('CALL cadena_comandament(44);'), T('SET max_sp_recursion_depth = 10;'), T('CALL cadena_comandament(44);')),
          explica: 'Per defecte <code>max_sp_recursion_depth</code> val 0: MySQL no deixa que un procediment es cridi a si mateix (error 1456). El màxim és 255. Cada nivell de recursivitat consumeix memòria del servidor: posa-hi el límit que necessitis i prou.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Amb <code>max_sp_recursion_depth = 2</code>, què passa amb <code>CALL cadena_comandament(44)</code>?',
          ops: ['Mostra els empleats 44, 40 i 31 i després l\'error 1456', 'Mostra només l\'empleat 44 i acaba sense cap error ni avís', 'Funciona: la cadena de l\'empleat 44 té 2 nivells', 'Dona l\'error 1456 abans de mostrar res'],
          pista: 'El límit compta les crides recursives (sense la primera).',
          explica: 'La primera crida (44) no compta; la del 40 és la recursió 1, la del 31 la 2 i la del 30 en seria la 3. Els resultats ja enviats arriben al client, i després surt l\'error 1456.' }
      ] },
    /* 49 */
    { id: 'p49', titol: 'Recursivitat amb OUT', icona: '🧗', xp: 100, resum: 'Un resultat que es construeix de baix a dalt.',
      intro: 'Recursos humans vol saber quants nivells de comandament té cada empleat per sobre.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>nivells_per_sobre(IN p_empleat INT, OUT p_n INT)</code>: si l\'empleat no té supervisor, 0; si en té, 1 més els nivells del supervisor (calculats amb una crida recursiva). Prova-ho amb l\'empleat 44 (recorda <code>max_sp_recursion_depth</code>).',
          comprova(st) {
            const e = exigeix(st, 'nivells_per_sobre', ['IN', 'OUT']); if (e) return e;
            if (!/\bCALL\s+(`?cadena`?\.)?`?nivells_per_sobre`?/i.test(cos(st, 'nivells_per_sobre'))) return ko('Ha de ser recursiu: nivells_per_sobre s\'ha de cridar a si mateix.');
            return prova(st, ['SET max_sp_recursion_depth = 10', 'CALL nivells_per_sobre(44, @a)', 'CALL nivells_per_sobre(30, @b)', 'CALL nivells_per_sobre(40, @c)', 'SELECT @a, @b, @c'], ([, a, b, c, d]) => {
              const err = [a, b, c].find(errDe); if (err) return ko('En cridar-lo falla: ' + msgErr(err.err));
              const [x, y, z] = fila(d);
              if (+x !== 3 || x === null) return ko('L\'empleat 44 té 3 nivells per sobre i surt ' + vs(x) + '.');
              if (+y !== 0 || y === null) return ko('El director (30) té 0 nivells per sobre i surt ' + vs(y) + '.');
              if (+z !== 2) return ko('L\'empleat 40 té 2 nivells per sobre i surt ' + vs(z) + '.');
              if (!cridaFeta(st, 'nivells_per_sobre', x2 => !x2.err)) return buit('Correcte. Ara prova-ho tu amb l\'empleat 44.');
              return true;
            });
          },
          pista: '<code>IF v_cap IS NULL THEN SET p_n = 0; ELSE CALL nivells_per_sobre(v_cap, p_n); SET p_n = p_n + 1; END IF;</code>',
          solucio: pre(DL("CREATE PROCEDURE nivells_per_sobre(IN p_empleat INT, OUT p_n INT)\nBEGIN\n  DECLARE v_cap INT;\n  SELECT supervisor_id INTO v_cap FROM Empleats WHERE codi_empleat = p_empleat;\n  IF v_cap IS NULL THEN\n    SET p_n = 0;\n  ELSE\n    CALL nivells_per_sobre(v_cap, p_n);\n    SET p_n = p_n + 1;\n  END IF;\nEND") + '\n\nSET max_sp_recursion_depth = 10;\nCALL nivells_per_sobre(44, @n);\nSELECT @n;'),
          fes: F(...TS(DL("CREATE PROCEDURE nivells_per_sobre(IN p_empleat INT, OUT p_n INT)\nBEGIN\n  DECLARE v_cap INT;\n  SELECT supervisor_id INTO v_cap FROM Empleats WHERE codi_empleat = p_empleat;\n  IF v_cap IS NULL THEN\n    SET p_n = 0;\n  ELSE\n    CALL nivells_per_sobre(v_cap, p_n);\n    SET p_n = p_n + 1;\n  END IF;\nEND")), T('SET max_sp_recursion_depth = 10;'), T('CALL nivells_per_sobre(44, @n);'), T('SELECT @n;')),
          explica: 'Cada crida passa el seu propi <code>p_n</code> com a OUT de la crida següent: quan la més profunda acaba (0), cada nivell hi suma 1 en tornar. És el mateix esquema que un factorial.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Aquesta consulta es podria fer sense procediments. Com?',
          ops: ['Amb una CTE recursiva: WITH RECURSIVE … SELECT', 'Amb un JOIN de la taula amb ella mateixa, una sola vegada', 'No es pot: les jerarquies només es poden recórrer amb procediments', 'Amb un GROUP BY supervisor_id'],
          pista: 'MySQL 8.0 té consultes recursives.',
          explica: 'Una CTE recursiva (<code>WITH RECURSIVE</code>) recorre la jerarquia en una sola consulta, sense límits de recursivitat de procediments. Un sol autoJOIN només arriba a un nivell.' }
      ] },
    /* 50 */
    { id: 'p50', titol: 'Repte final: aplicar una promoció', icona: '🏆', xp: 150, resum: 'Validacions, CASE, transacció, handler i dues taules alhora.',
      intro: 'Repte final. Aplicar un codi promocional a una reserva té moltes condicions i toca dues taules: la reserva (descompte i import final) i la promoció (comptador d\'usos).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>aplica_promocio(IN p_reserva INT, IN p_codi VARCHAR(50))</code>.<br>1) Si la reserva no existeix o no està <code>pendent</code> o <code>confirmada</code>: <i>La reserva no admet promocions</i>. 2) Si ja té <code>codi_promocio</code>: <i>La reserva ja té una promoció</i>. 3) Si la promoció no existeix, no està activa, la data d\'entrada de la reserva no és entre <code>data_inici</code> i <code>data_fi</code> o ja s\'han esgotat els usos (<code>usos_actuals &gt;= usos_maxims</code>, si no és NULL): <i>Promoció no vàlida</i>. 4) Descompte: <code>descompte_percentatge</code> → el percentatge de l\'<code>import_habitacions</code> (arrodonit a 2 decimals); <code>descompte_fix</code> → el valor, però mai més que l\'<code>import_habitacions</code>; altres tipus: <i>Aquesta promoció s\'aplica a recepció</i>. 5) En una transacció: a la reserva, <code>descompte</code>, <code>import_final = import_habitacions + import_serveis - descompte</code> i <code>codi_promocio</code>; a la promoció, <code>usos_actuals + 1</code>. Amb un EXIT HANDLER que desfaci i torni l\'error. (Tots els SIGNAL amb SQLSTATE \'45000\'.)',
          comprova(st) {
            const e = exigeix(st, 'aplica_promocio', ['IN', 'IN']); if (e) return e;
            const c0 = cos(st, 'aplica_promocio');
            if (!/\bSTART\s+TRANSACTION\b/i.test(c0) || !/\bHANDLER\b/i.test(c0)) return ko('Les dues escriptures han d\'anar en una transacció, amb un EXIT HANDLER que faci ROLLBACK i RESIGNAL.');
            const M = { res: 'La reserva no admet promocions', ja: 'La reserva ja té una promoció', inv: 'Promoció no vàlida', rec: 'Aquesta promoció s\'aplica a recepció' };
            return prova(st, [
              "CALL aplica_promocio(999999, 'HIVERN10')", "CALL aplica_promocio(5454, 'HIVERN10')", "CALL aplica_promocio(5291, 'NOEXISTEIX')", "CALL aplica_promocio(5291, 'CAPDANY')",
              "CALL aplica_promocio(5291, 'GENER25')", "CALL aplica_promocio(5214, 'PRIMAVERA15')", "CALL aplica_promocio(5291, 'NITREGAL')",
              "CALL aplica_promocio(5291, 'HIVERN10')", 'SELECT descompte, import_final, codi_promocio FROM Reserves WHERE codi_reserva = 5291', "SELECT usos_actuals FROM Promocions WHERE codi = 'HIVERN10'",
              "CALL aplica_promocio(5291, 'HIVERN10')", "CALL aplica_promocio(4873, 'GENER25')", 'SELECT descompte, import_final FROM Reserves WHERE codi_reserva = 4873', "SELECT usos_actuals FROM Promocions WHERE codi = 'GENER25'"], r => {
              const exp = [[0, M.res, 'una reserva que no existeix'], [1, M.res, 'una reserva acabada (5454)'], [2, M.inv, 'un codi que no existeix'], [3, M.inv, 'una promoció inactiva (CAPDANY)'], [4, M.inv, 'GENER25 en una reserva de desembre (5291)'], [5, M.inv, 'PRIMAVERA15, que ja ha esgotat els usos'], [6, M.rec, 'una promoció de nits gratis (NITREGAL)'], [10, M.ja, 'una reserva que ja té promoció']];
              for (const [k, m, què] of exp) if (!errEsperat(r[k], 1644, m)) return ko('Amb ' + què + ' ha de donar ERROR 1644 «' + m + '»' + (r[k].err ? ' i dona ' + msgErr(r[k].err) : ' i no dona cap error') + '.');
              if (r[7].err) return ko('aplica_promocio(5291, \'HIVERN10\') falla: ' + msgErr(r[7].err));
              const [d1, f1, c1] = fila(r[8]);
              if (!nombres(d1, 17.9) || !nombres(f1, 225.1) || c1 !== 'HIVERN10') return ko('Amb HIVERN10 (10 % de 179.00), la reserva 5291 ha de quedar amb descompte 17.90, import_final 225.10 i codi_promocio HIVERN10 (té ' + [d1, f1, c1].map(vs).join(', ') + ').');
              if (+fila(r[9])[0] !== 13) return ko('Els usos d\'HIVERN10 havien de passar de 12 a 13 i són ' + fila(r[9])[0] + '.');
              if (r[11].err) return ko('aplica_promocio(4873, \'GENER25\') falla: ' + msgErr(r[11].err));
              const [d2, f2] = fila(r[12]);
              if (!nombres(d2, 25) || !nombres(f2, 142)) return ko('Amb GENER25 (25 € fixos), la reserva 4873 ha de quedar amb descompte 25.00 i import_final 142.00 (té ' + d2 + ' i ' + f2 + ').');
              if (+fila(r[13])[0] !== 4) return ko('Els usos de GENER25 havien de passar de 3 a 4.');
              return true;
            });
          },
          pista: 'Llegeix la reserva (estat, data_entrada, imports, codi_promocio) i la promoció (tipus, valor, dates, activa, usos) amb dos <code>SELECT … INTO</code>. Valida en l\'ordre de l\'enunciat i calcula el descompte amb una sentència CASE.',
          solucio: pre(DL("CREATE PROCEDURE aplica_promocio(IN p_reserva INT, IN p_codi VARCHAR(50))\nBEGIN\n  DECLARE v_estat VARCHAR(20);\n  DECLARE v_entrada DATE;\n  DECLARE v_hab DECIMAL(10,2);\n  DECLARE v_promo_actual VARCHAR(50);\n  DECLARE v_tipus VARCHAR(30);\n  DECLARE v_valor, v_descompte DECIMAL(10,2);\n  DECLARE v_inici, v_fi DATE;\n  DECLARE v_activa TINYINT;\n  DECLARE v_usos, v_maxims INT;\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    ROLLBACK;\n    RESIGNAL;\n  END;\n  SELECT estat, data_entrada, import_habitacions, codi_promocio\n  INTO v_estat, v_entrada, v_hab, v_promo_actual\n  FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_estat IS NULL OR v_estat NOT IN ('pendent', 'confirmada') THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva no admet promocions';\n  END IF;\n  IF v_promo_actual IS NOT NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva ja té una promoció';\n  END IF;\n  SELECT tipus, valor, data_inici, data_fi, activa, usos_actuals, usos_maxims\n  INTO v_tipus, v_valor, v_inici, v_fi, v_activa, v_usos, v_maxims\n  FROM Promocions WHERE codi = p_codi;\n  IF v_tipus IS NULL OR v_activa <> 1 OR v_entrada NOT BETWEEN v_inici AND v_fi\n     OR (v_maxims IS NOT NULL AND v_usos >= v_maxims) THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Promoció no vàlida';\n  END IF;\n  CASE v_tipus\n    WHEN 'descompte_percentatge' THEN SET v_descompte = ROUND(v_hab * v_valor / 100, 2);\n    WHEN 'descompte_fix' THEN SET v_descompte = LEAST(v_valor, v_hab);\n    ELSE SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Aquesta promoció s''aplica a recepció';\n  END CASE;\n  START TRANSACTION;\n    UPDATE Reserves\n    SET descompte = v_descompte,\n        import_final = import_habitacions + import_serveis - v_descompte,\n        codi_promocio = p_codi\n    WHERE codi_reserva = p_reserva;\n    UPDATE Promocions SET usos_actuals = usos_actuals + 1 WHERE codi = p_codi;\n  COMMIT;\nEND")),
          fes: F(WB(DL("CREATE PROCEDURE aplica_promocio(IN p_reserva INT, IN p_codi VARCHAR(50))\nBEGIN\n  DECLARE v_estat VARCHAR(20);\n  DECLARE v_entrada DATE;\n  DECLARE v_hab DECIMAL(10,2);\n  DECLARE v_promo_actual VARCHAR(50);\n  DECLARE v_tipus VARCHAR(30);\n  DECLARE v_valor, v_descompte DECIMAL(10,2);\n  DECLARE v_inici, v_fi DATE;\n  DECLARE v_activa TINYINT;\n  DECLARE v_usos, v_maxims INT;\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    ROLLBACK;\n    RESIGNAL;\n  END;\n  SELECT estat, data_entrada, import_habitacions, codi_promocio\n  INTO v_estat, v_entrada, v_hab, v_promo_actual\n  FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_estat IS NULL OR v_estat NOT IN ('pendent', 'confirmada') THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva no admet promocions';\n  END IF;\n  IF v_promo_actual IS NOT NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva ja té una promoció';\n  END IF;\n  SELECT tipus, valor, data_inici, data_fi, activa, usos_actuals, usos_maxims\n  INTO v_tipus, v_valor, v_inici, v_fi, v_activa, v_usos, v_maxims\n  FROM Promocions WHERE codi = p_codi;\n  IF v_tipus IS NULL OR v_activa <> 1 OR v_entrada NOT BETWEEN v_inici AND v_fi\n     OR (v_maxims IS NOT NULL AND v_usos >= v_maxims) THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Promoció no vàlida';\n  END IF;\n  CASE v_tipus\n    WHEN 'descompte_percentatge' THEN SET v_descompte = ROUND(v_hab * v_valor / 100, 2);\n    WHEN 'descompte_fix' THEN SET v_descompte = LEAST(v_valor, v_hab);\n    ELSE SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Aquesta promoció s''aplica a recepció';\n  END CASE;\n  START TRANSACTION;\n    UPDATE Reserves\n    SET descompte = v_descompte,\n        import_final = import_habitacions + import_serveis - v_descompte,\n        codi_promocio = p_codi\n    WHERE codi_reserva = p_reserva;\n    UPDATE Promocions SET usos_actuals = usos_actuals + 1 WHERE codi = p_codi;\n  COMMIT;\nEND"))),
          explica: 'Tot el que hem vist en un procediment: variables, <code>SELECT … INTO</code>, validacions amb SIGNAL, una sentència CASE, una transacció que toca dues taules i un handler que garanteix que no queda res a mitges. Aquest és el tipus de procediment que justifica posar lògica dins de la base de dades.' }
      ] }
  ];

  const sèrie = ids => s => [ids.filter(x => s.fet(x)).length, ids.length];
  const rang = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => 'p' + (a + k));
  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primera crida', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'deu', ab: '10', nom: 'Deu CALL', desc: 'Completa 10 activitats', p: s => [s.n, 10] },
    { id: 'meitat', ab: '25', nom: 'A mig camí', desc: 'Completa 25 activitats', p: s => [s.n, 25] },
    { id: 'totes', ab: '50', nom: 'Mestre/a dels procediments', desc: 'Completa les 50 activitats', p: s => [s.n, 50] },
    { id: 'primers', ab: '📦', nom: 'Primers procediments', desc: 'Completa el bloc 1: CREATE, CALL, SHOW, ALTER, DROP i permisos (1 a 8)', p: sèrie(rang(1, 8)) },
    { id: 'parametres', ab: '🔄', nom: 'Entrada i sortida', desc: 'Completa el bloc 2: paràmetres IN, OUT i INOUT (9 a 15)', p: sèrie(rang(9, 15)) },
    { id: 'variables', ab: '🧮', nom: 'Variables a punt', desc: 'Completa el bloc 3: variables locals i de sessió (16 a 21)', p: sèrie(rang(16, 21)) },
    { id: 'flux', ab: '🔀', nom: 'Control de flux', desc: 'Completa el bloc 4: IF, CASE i bucles (22 a 29)', p: sèrie(rang(22, 29)) },
    { id: 'transaccions', ab: '🧾', nom: 'Tot o res', desc: 'Completa el bloc 5: validacions i transaccions (30 a 36)', p: sèrie(rang(30, 36)) },
    { id: 'handlers', ab: '🛟', nom: 'Domador/a d\'errors', desc: 'Completa el bloc 6: handlers, GET DIAGNOSTICS i RESIGNAL (37 a 44)', p: sèrie(rang(37, 44)) },
    { id: 'recursiu', ab: '🪜', nom: 'Crida dins de crida', desc: 'Completa el bloc 7: crides niuades i recursivitat (45 a 50)', p: sèrie(rang(45, 50)) },
    { id: 'sense-mitges', ab: '⚖', nom: 'Res a mitges', desc: 'Les activitats 32 a 36 (transaccions) sense cap errada', p: s => [rang(32, 36).filter(x => s.perfecta(x)).length, 5] },
    { id: 'ull', ab: '👁', nom: 'Ull de falcó', desc: '10 activitats sense cap errada', p: s => [s.perfectes, 10] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: '30 activitats sense cap errada', p: s => [s.perfectes, 30] },
    { id: 'repte', ab: '🏆', nom: 'Promoció aplicada', desc: 'Completa el repte final', p: s => [s.fet('p50') ? 1 : 0, 1] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];

  self.ACTIVITATS = { id: 'u7-procediments', titol: 'Tema 7 · Activitats 3 · Procediments emmagatzemats', nom: 'Activitats 3 · Procediments',
    subtitol: 'Cinquanta activitats, de més fàcil a més difícil, totes amb laboratori: crear i cridar procediments, paràmetres IN, OUT i INOUT, variables, IF, CASE i bucles, validacions i transaccions, handlers, GET DIAGNOSTICS i RESIGNAL, crides niuades i recursivitat (apartat 7.4).', tema: 'Tema 7 · Programació de bases de dades relacionals · Activitats',
    curs: ['u7', 'activitats', 'procediments'], A, INSIGNIES, XP_INSIGNIA: 20 };
})();
