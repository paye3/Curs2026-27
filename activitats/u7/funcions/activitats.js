/* Tema 7 · Activitats 4 · Funcions emmagatzemades (apartat 7.5)
 * Cinquanta activitats de dificultat creixent, totes amb laboratori: un terminal (client mysql) i MySQL Workbench
 * connectats a un servidor MySQL simulat amb una mostra de la base de dades cadena (activitats/export/mostra-procediments.js).
 * La capa sim-rutines.js crea les funcions com MySQL 8.0 i les fa servir dins de les expressions SQL (SELECT, WHERE, vistes,
 * triggers, procediments…), amb el registre binari actiu (error 1418) i les restriccions de MySQL (1415, 1422, 1442, 3814…).
 * Passos 'lab': comprova(estat, ExportSim) mira les funcions creades i en prova el comportament amb consultes que després
 * es desfan (prova()); fes(lab, estat) aplica la solució i .pla la descriu per a les proves (test/act74_test.js).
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
  const db0 = st => st.dbs.cadena;
  const rutina = (st, nom, tipus) => { const d = db0(st); return d && X()._rutines ? X()._rutines.troba(d, nom, tipus) : null; };
  const fun = (st, nom) => rutina(st, nom, 'FUNCTION');
  const proc = (st, nom) => rutina(st, nom, 'PROCEDURE');
  const sensComentaris = t => t.replace(/--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\//g, ' ');
  const cos = (st, nom) => { const R = fun(st, nom); return R ? sensComentaris(R.cos) : ''; };
  // exigeix una funció amb n paràmetres (i, si cal, un tipus de retorn que comenci per ret)
  function exigeix(st, nom, n, ret) {
    const R = fun(st, nom);
    if (!R) return buit('Encara no existeix la funció ' + nom + '.');
    if (n !== undefined && R.params.length !== n) return ko(nom + ' ha de tenir ' + n + ' paràmetre(s) i en té ' + R.params.length + '. Esborra-la (DROP FUNCTION) i torna-la a crear.');
    if (ret && !new RegExp('^' + ret, 'i').test(R.ret.t)) return ko(nom + ' ha de retornar ' + ret.replace(/\\/g, '') + ' i retorna ' + R.ret.t + '.');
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
  const fet = (st, f) => X().darrer(st, e => e.on !== 'prep' && f(e));
  const sqlFet = (st, re, f) => fet(st, e => e.tipus === 'sql' && re.test(e.sql) && (!f || f(e)));
  const msgErr = e => 'ERROR ' + e.codi + ' (' + e.estat + '): ' + e.msg;
  const errEsperat = (r, codi, msg) => r && r.err && r.err.codi === codi && (!msg || r.err.msg === msg);
  const nombres = (a, b) => a !== null && a !== undefined && Math.abs(parseFloat(a) - parseFloat(b)) < 0.005;
  const mostra = v => v === null || v === undefined ? 'NULL' : '«' + v + '»';
  // casos: [[expressió, esperat, (text)], …]; esperat: nombre, text, null o { err: codi }
  function casos(st, llista, abans) {
    return prova(st, (abans || []).concat(llista.map(c => 'SELECT ' + c[0])), res => {
      res = res.slice((abans || []).length);
      for (let k = 0; k < llista.length; k++) {
        const [ex, esp, què] = llista[k], r = res[k], nom = què || ex;
        if (esp && typeof esp === 'object') {
          if (!r.err) return ko(nom + ' hauria de donar l\'error ' + esp.err + (esp.msg ? ' («' + esp.msg + '»)' : '') + ' i retorna ' + mostra(fila(r) && fila(r)[0]) + '.');
          if (r.err.codi !== esp.err || (esp.msg && r.err.msg !== esp.msg)) return ko(nom + ' dona ' + msgErr(r.err) + ' i hauria de donar l\'error ' + esp.err + (esp.msg ? ' «' + esp.msg + '»' : '') + '.');
          continue;
        }
        if (r.err) return ko(nom + ' dona ' + msgErr(r.err) + '.');
        const v = fila(r) ? fila(r)[0] : null;
        const ok = esp === null ? v === null : typeof esp === 'number' ? nombres(v, esp) : v !== null && String(v) === String(esp);
        if (!ok) return ko(nom + ' ha de retornar ' + mostra(esp) + ' i retorna ' + mostra(v) + '.');
      }
      return true;
    });
  }
  // darrera consulta de l'alumne que compleix re: es torna a executar per comparar-ne el resultat
  const consulta = (st, re, f) => sqlFet(st, re, e => !e.err && e.res && (!f || f(e)));
  const torna = (st, sql) => prova(st, [sql], ([r]) => r);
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
  const ROOTM = { term: 'mysql -u root -p cadena', fora: true };
  const TS = text => [ROOTM].concat(text.split('\n').map(l => T(l)));   // script línia a línia al client mysql
  const LAB = { eines: ['workbench', 'terminal'], inici: 'workbench', wb: ['sql'] };
  const LAB_T = { eines: ['terminal', 'workbench'], inici: 'terminal', wb: ['sql'] };
  const DL = cos => 'DELIMITER //\n' + cos + ' //\nDELIMITER ;';   // envolta un CREATE FUNCTION amb DELIMITER
  const DLD = (nom, cos) => 'DROP FUNCTION IF EXISTS ' + nom + ';\n' + DL(cos);
  const SI = s => s.replace(/^CREATE FUNCTION /, 'CREATE FUNCTION IF NOT EXISTS ');   // per a prep: no trepitja la de l'alumne

  /* ---------- funcions de referència (les que fan servir les activitats posteriors) ---------- */
  const F_IVA = `CREATE FUNCTION iva(p_import DECIMAL(10,2)) RETURNS DECIMAL(10,2)
DETERMINISTIC
RETURN ROUND(p_import * 0.10, 2)`;
  const F_IMPORT_ESTADA = `CREATE FUNCTION import_estada(p_preu_nit DECIMAL(8,2), p_entrada DATE, p_sortida DATE)
RETURNS DECIMAL(10,2)
DETERMINISTIC NO SQL
BEGIN
  DECLARE v_nits INT DEFAULT DATEDIFF(p_sortida, p_entrada);
  DECLARE v_import DECIMAL(10,2);
  IF v_nits <= 0 THEN
    RETURN NULL;                     -- dates incorrectes: no hi ha import
  END IF;
  SET v_import = p_preu_nit * v_nits;
  IF v_nits >= 7 THEN
    SET v_import = v_import * 0.90;  -- descompte per estada llarga
  END IF;
  RETURN ROUND(v_import, 2);
END`;
  const F_LLETRA = `CREATE FUNCTION lletra_dni(p_numero INT) RETURNS CHAR(1)
DETERMINISTIC NO SQL
RETURN SUBSTRING('TRWAGMYFPDXBNJZSQVHLCKE', MOD(p_numero, 23) + 1, 1)`;
  const F_DNI = `CREATE FUNCTION dni_valid(p_dni VARCHAR(20)) RETURNS BOOLEAN
DETERMINISTIC NO SQL
BEGIN
  IF p_dni IS NULL OR p_dni NOT REGEXP '^[0-9]{8}[A-Z]$' THEN
    RETURN FALSE;
  END IF;
  RETURN RIGHT(p_dni, 1) = lletra_dni(CAST(LEFT(p_dni, 8) AS UNSIGNED));
END`;
  const F_TEMPORADA = `CREATE FUNCTION temporada(p_data DATE) RETURNS VARCHAR(10)
DETERMINISTIC NO SQL
RETURN CASE
         WHEN MONTH(p_data) IN (7, 8) THEN 'alta'
         WHEN MONTH(p_data) IN (5, 6, 9) THEN 'mitjana'
         ELSE 'baixa'
       END`;
  const F_NOM_ESTAT = `CREATE FUNCTION nom_estat(p_estat VARCHAR(20)) RETURNS VARCHAR(30)
DETERMINISTIC NO SQL
RETURN CASE p_estat
         WHEN 'pendent'    THEN 'Pendent de confirmar'
         WHEN 'confirmada' THEN 'Confirmada'
         WHEN 'check_in'   THEN 'Allotjat ara'
         WHEN 'check_out'  THEN 'Estada acabada'
         WHEN 'cancelada'  THEN 'Cancel·lada'
         WHEN 'no_show'    THEN 'No presentat'
         ELSE '(desconegut)'
       END`;
  const F_DURADA = `CREATE FUNCTION durada(p_nits INT) RETURNS VARCHAR(10)
DETERMINISTIC NO SQL
BEGIN
  IF p_nits IS NULL THEN
    RETURN NULL;
  ELSEIF p_nits <= 2 THEN
    RETURN 'curta';
  ELSEIF p_nits <= 6 THEN
    RETURN 'mitjana';
  END IF;
  RETURN 'llarga';
END`;
  const F_NOM_CLIENT = `CREATE FUNCTION nom_client(p_client INT) RETURNS VARCHAR(250)
READS SQL DATA
BEGIN
  DECLARE v_nom VARCHAR(250);
  SELECT CONCAT_WS(' ', nom, cognoms) INTO v_nom
  FROM Clients WHERE codi_client = p_client;
  RETURN COALESCE(v_nom, '(client desconegut)');
END`;
  const F_ESTADES = `CREATE FUNCTION nombre_estades(p_client INT) RETURNS INT
READS SQL DATA
RETURN (SELECT COUNT(*) FROM Reserves
        WHERE codi_client = p_client AND estat = 'check_out')`;

  const A = [
    /* ===================== Bloc 1 · Primeres funcions (5.1) ===================== */
    /* 1 */
    { id: 'f1', titol: 'Funcions pròpies', icona: '🧩', xp: 25, resum: 'Entén què és una funció emmagatzemada i descobreix les que ja hi ha.',
      intro: 'MySQL porta centenars de funcions (<code>ROUND</code>, <code>CONCAT</code>, <code>DATEDIFF</code>…). A la base de dades <code>cadena</code> algú n\'hi ha afegit de pròpies. Abans d\'escriure\'n cap, mira què són i quines n\'hi ha.',
      lab: LAB_T,
      passos: [
        { tipus: 'choice', pos: 2,
          enunciat: 'Què caracteritza una funció emmagatzemada?',
          ops: ['Retorna un sol valor i es fa servir dins d\'una expressió', 'S\'executa amb CALL i pot tornar diverses taules', 'S\'executa sola quan canvia una fila d\'una taula', 'Desa una consulta amb nom perquè es consulti com una taula'],
          pista: 'Pensa en com fas servir ROUND o CONCAT.',
          explica: 'Una funció rep paràmetres, fa un càlcul i retorna <b>un</b> valor, que es pot posar a qualsevol lloc on aniria una expressió: la llista del SELECT, un WHERE, un SET… Les altres opcions descriuen un procediment, un trigger i una vista.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f1', ['CREATE FUNCTION nits(p_entrada DATE, p_sortida DATE) RETURNS INT DETERMINISTIC NO SQL RETURN DATEDIFF(p_sortida, p_entrada)', 'CREATE FUNCTION preu_amb_descompte(p_preu DECIMAL(10,2), p_pct DECIMAL(5,2)) RETURNS DECIMAL(10,2) DETERMINISTIC NO SQL RETURN ROUND(p_preu * (1 - p_pct / 100), 2)', 'CREATE PROCEDURE hotels_actius() SELECT codi_hotel, nom FROM Hotels WHERE estat = \'actiu\' ORDER BY nom']); lab.refresca(); },
          enunciat: 'Entra al client (<code>mysql -u root -p cadena</code>, contrasenya <code>root</code>) i mostra les funcions de la base de dades <code>cadena</code> amb <code>SHOW FUNCTION STATUS</code>, filtrant per la base de dades.',
          comprova(st) {
            const e = sqlFet(st, /^\s*SHOW\s+FUNCTION\s+STATUS\b/i, x => !x.err);
            if (!e) return buit('Encara no has executat SHOW FUNCTION STATUS.');
            if (!/\bWHERE\b[\s\S]*\bDb\b|\bLIKE\b/i.test(e.sql)) return ko('Sense filtre surten les funcions de totes les bases de dades del servidor. Afegeix WHERE Db = \'cadena\'.');
            return true;
          },
          pista: '<code>SHOW FUNCTION STATUS WHERE Db = \'cadena\';</code> (amb <code>\\G</code> al final es llegeix millor).',
          solucio: pre("mysql -u root -p cadena\nSHOW FUNCTION STATUS WHERE Db = 'cadena'\\G"),
          fes: F(ROOTM, T("SHOW FUNCTION STATUS WHERE Db = 'cadena'\\G")),
          explica: 'És la mateixa ordre que per als procediments, canviant <code>PROCEDURE</code> per <code>FUNCTION</code>. La columna <code>Type</code> diu <code>FUNCTION</code>. El procediment <code>hotels_actius</code> no hi surt: per veure\'l cal <code>SHOW PROCEDURE STATUS</code>.' },
        { tipus: 'number',
          enunciat: 'Quantes funcions té la base de dades <code>cadena</code>?',
          ok: 2, unitat: 'funcions',
          pista: 'Compta les files del resultat.',
          explica: '<code>nits</code> i <code>preu_amb_descompte</code>. Prova <code>SELECT nits(\'2027-01-01\', \'2027-01-04\');</code>: es fa servir com qualsevol funció de MySQL.' }
      ] },
    /* 2 */
    { id: 'f2', titol: 'La primera funció', icona: '🧮', xp: 30, resum: 'CREATE FUNCTION, RETURNS, RETURN i DETERMINISTIC.',
      intro: 'L\'IVA dels serveis d\'allotjament és del 10 %. Cada vegada que algú el calcula a mà escriu <code>ROUND(x * 0.10, 2)</code>, i algun dia algú s\'equivocarà. Toca tenir-lo en un sol lloc.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea la funció <code>iva(p_import DECIMAL(10,2))</code>, que retorni un <code>DECIMAL(10,2)</code> amb el 10 % de l\'import arrodonit a 2 decimals. Declara-la <code>DETERMINISTIC</code>. Després prova-la amb <code>SELECT iva(100), iva(137.94), iva(NULL);</code>',
          comprova(st) {
            const e = exigeix(st, 'iva', 1, 'decimal\\(10,2\\)'); if (e) return e;
            if (!fun(st, 'iva').carac.determ) return ko('Declara-la DETERMINISTIC: amb el mateix import, l\'IVA sempre és el mateix.');
            const r = casos(st, [['iva(100)', '10.00'], ['iva(137.94)', '13.79'], ['iva(NULL)', null], ['iva(0.04)', '0.00']]); if (r !== true) return r;
            if (!sqlFet(st, /\biva\s*\(/i, x => !x.err && /^\s*SELECT\b/i.test(x.sql))) return buit('La funció és correcta. Ara fes-la servir en un SELECT.');
            return true;
          },
          pista: 'Una funció d\'una sola instrucció no necessita BEGIN … END: <code>CREATE FUNCTION iva(p_import DECIMAL(10,2)) RETURNS DECIMAL(10,2) DETERMINISTIC RETURN …;</code>',
          solucio: pre(F_IVA + ';\n\nSELECT iva(100), iva(137.94), iva(NULL);'),
          fes: F(WB(F_IVA + ';'), WB('SELECT iva(100), iva(137.94), iva(NULL);')),
          explica: '<code>RETURNS</code> (amb s) va a la capçalera i diu el tipus del resultat; <code>RETURN</code> (sense s) va al cos i torna el valor. Amb <code>NULL</code> l\'operació dona <code>NULL</code>, com qualsevol funció de MySQL.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Per què la funció necessita <code>DETERMINISTIC</code> (o <code>NO SQL</code> o <code>READS SQL DATA</code>) en aquest servidor?',
          ops: ['Amb el registre binari actiu, MySQL vol saber si la funció és repetible', 'Sense DETERMINISTIC la funció no es podria fer servir dins de cap SELECT ni WHERE', 'MySQL guarda el resultat de cada crida i el reutilitza sempre', 'És obligatori en totes les rutines, també als procediments'],
          pista: 'Recorda l\'error 1418 i què és el <i>binary log</i>.',
          explica: 'Amb <code>log_bin = 1</code>, els canvis es poden repetir en un altre servidor (replicació). Si una funció dona resultats diferents cada vegada, la còpia quedaria diferent. Per això MySQL exigeix que declaris com es comporta. Els procediments no tenen aquesta obligació.' }
      ] },
    /* 3 */
    { id: 'f3', titol: 'L\'error 1418', icona: '📒', xp: 35, resum: 'El registre binari i les característiques de les funcions.',
      intro: 'Comptabilitat vol els imports en cèntims (sense decimals) per a un programa antic. Aprofitem-ho per veure de prop l\'error 1418.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Al client mysql: 1) consulta <code>SELECT @@log_bin, @@log_bin_trust_function_creators;</code> 2) crea <code>en_centims(p_import DECIMAL(10,2)) RETURNS INT</code> que retorni <code>ROUND(p_import * 100)</code> <b>sense cap característica</b> i observa l\'error; 3) torna-la a crear declarant <code>DETERMINISTIC NO SQL</code>.',
          comprova(st) {
            if (!sqlFet(st, /@@log_bin\b/i, x => !x.err)) return buit('Primer consulta les dues variables amb SELECT @@log_bin, @@log_bin_trust_function_creators.');
            if (!fet(st, e => e.tipus === 'sql' && /^\s*CREATE\s+FUNCTION\b/i.test(e.sql) && e.err && e.err.codi === 1418)) return buit('Crea primer la funció sense característiques per veure l\'error 1418.');
            const e = exigeix(st, 'en_centims', 1, 'int'); if (e) return e;
            const c = fun(st, 'en_centims').carac;
            if (!c.determ || c.dades !== 'NO SQL') return ko('Declara-la DETERMINISTIC i NO SQL: només fa un càlcul amb el paràmetre.');
            return casos(st, [['en_centims(12.34)', 1234], ['en_centims(0.5)', 50], ['en_centims(NULL)', null]]);
          },
          pista: 'Les característiques van entre <code>RETURNS INT</code> i el cos: <code>RETURNS INT DETERMINISTIC NO SQL RETURN …;</code>',
          solucio: pre("SELECT @@log_bin, @@log_bin_trust_function_creators;\n\nCREATE FUNCTION en_centims(p_import DECIMAL(10,2)) RETURNS INT\nRETURN ROUND(p_import * 100);\n-- ERROR 1418 (HY000): This function has none of DETERMINISTIC, NO SQL, ...\n\nCREATE FUNCTION en_centims(p_import DECIMAL(10,2)) RETURNS INT\nDETERMINISTIC NO SQL\nRETURN ROUND(p_import * 100);"),
          fes: F(ROOTM, T('SELECT @@log_bin, @@log_bin_trust_function_creators;'), T('CREATE FUNCTION en_centims(p_import DECIMAL(10,2)) RETURNS INT RETURN ROUND(p_import * 100);'), T('CREATE FUNCTION en_centims(p_import DECIMAL(10,2)) RETURNS INT DETERMINISTIC NO SQL RETURN ROUND(p_import * 100);')),
          explica: 'Amb el registre binari actiu (<code>@@log_bin = 1</code>) i sense confiar en qui crea funcions (<code>@@log_bin_trust_function_creators = 0</code>), MySQL demana com a mínim una de <code>DETERMINISTIC</code>, <code>NO SQL</code> o <code>READS SQL DATA</code>. Aquí en posem dues perquè totes dues són certes.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Un company proposa fer <code>SET GLOBAL log_bin_trust_function_creators = 1</code> perquè no surti més l\'error. Què en penses?',
          ops: ['Funciona, però és millor declarar les característiques correctes', 'És obligatori: sense aquesta variable no es poden crear funcions', 'Desactiva el registre binari i, per tant, la replicació', 'Fa que MySQL comprovi per si mateix si cada funció és realment determinista'],
          pista: 'La variable només treu una comprovació.',
          explica: 'La variable fa que MySQL deixi de demanar les característiques, però no desactiva el registre binari ni comprova res. És un recurs de servidors de desenvolupament; declarar les característiques és millor perquè informa qui llegeix el codi. A més, MySQL avisa que la variable desapareixerà (Warning 1287).' }
      ] },
    /* 4 */
    { id: 'f4', titol: 'Diversos passos', icona: '🧱', xp: 40, resum: 'BEGIN … END, variables i diversos RETURN dins d\'una funció.',
      intro: 'El preu d\'una estada és el preu per nit per les nits, amb un 10 % de descompte a partir de set nits. Si les dates estan al revés, no hi ha import.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>import_estada(p_preu_nit DECIMAL(8,2), p_entrada DATE, p_sortida DATE)</code> que retorni un <code>DECIMAL(10,2)</code>: les nits són <code>DATEDIFF(p_sortida, p_entrada)</code>; si no n\'hi ha cap (0 o negatiu) retorna <code>NULL</code>; amb 7 nits o més aplica un 10 % de descompte; arrodoneix el resultat a 2 decimals. Declara-la <code>DETERMINISTIC NO SQL</code>.',
          comprova(st) {
            const e = exigeix(st, 'import_estada', 3, 'decimal\\(10,2\\)'); if (e) return e;
            const c = fun(st, 'import_estada').carac;
            if (!c.determ || c.dades !== 'NO SQL') return ko('Declara-la DETERMINISTIC NO SQL: només calcula a partir dels paràmetres.');
            return casos(st, [["import_estada(100, '2027-07-01', '2027-07-04')", '300.00', 'Tres nits a 100'], ["import_estada(100, '2027-07-01', '2027-07-08')", '630.00', 'Set nits a 100'], ["import_estada(100, '2027-07-01', '2027-07-07')", '600.00', 'Sis nits a 100'], ["import_estada(100, '2027-07-04', '2027-07-01')", null, 'Amb les dates al revés'], ["import_estada(100, '2027-07-01', '2027-07-01')", null, 'Amb zero nits'], ["import_estada(89.99, '2027-01-01', '2027-01-11')", '809.91', 'Deu nits a 89.99']]);
          },
          pista: 'Declara <code>v_nits INT DEFAULT DATEDIFF(p_sortida, p_entrada)</code>. Un primer <code>IF v_nits &lt;= 0 THEN RETURN NULL; END IF;</code> i, al final, <code>RETURN ROUND(v_import, 2);</code>. Calen <code>DELIMITER</code> al client mysql.',
          solucio: pre(DL(F_IMPORT_ESTADA)),
          fes: F(WB(DL(F_IMPORT_ESTADA))),
          explica: 'Hi pot haver diversos <code>RETURN</code>: el primer que s\'executa acaba la funció. El <code>DEFAULT</code> d\'una variable pot fer servir els paràmetres. Davant de dades incorrectes, la funció retorna <code>NULL</code> en lloc d\'aturar la consulta que la crida.' },
        { tipus: 'number',
          enunciat: 'Quant costen 10 nits a 75,50 € per nit? (Fes servir la funció.)',
          ok: 679.5, unitat: '€',
          pista: "<code>SELECT import_estada(75.50, '2027-02-01', '2027-02-11');</code>",
          explica: '755,00 € menys el 10 % = 679,50 €. Qui fa la consulta no ha de recordar la regla del descompte: és dins de la funció.' }
      ] },
    /* 5 */
    { id: 'f5', titol: 'Les característiques', icona: '🏷', xp: 40, resum: 'information_schema.ROUTINES i el significat de cada característica.',
      intro: 'Les característiques que declares queden desades amb la funció. Són informació útil: diuen a qui llegeix el codi què fa la funció amb les dades.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f5', [SI(F_IVA), SI(F_IMPORT_ESTADA), SI(F_NOM_CLIENT), SI(F_ESTADES), 'CREATE FUNCTION IF NOT EXISTS hora_actual() RETURNS TIME NOT DETERMINISTIC NO SQL RETURN CURTIME()']); lab.refresca(); },
          enunciat: 'Consulta <code>information_schema.routines</code> per veure, de les funcions de la base de dades <code>cadena</code>, el nom, el tipus de dada que retornen (<code>data_type</code>), <code>is_deterministic</code> i <code>sql_data_access</code>, ordenades pel nom.',
          comprova(st) {
            const e = consulta(st, /information_schema\s*\.\s*routines/i);
            if (!e) return buit('Encara no has consultat information_schema.routines.');
            const t = e.sql;
            if (!/routine_schema\s*=\s*'cadena'/i.test(t)) return ko('Filtra per la base de dades: WHERE routine_schema = \'cadena\'.');
            if (!/routine_type\s*=\s*'FUNCTION'/i.test(t)) return ko('Filtra també el tipus de rutina: routine_type = \'FUNCTION\' (els procediments també són a ROUTINES).');
            if (!['data_type', 'is_deterministic', 'sql_data_access'].every(c => new RegExp('\\b' + c + '\\b', 'i').test(t))) return ko('Mostra les columnes data_type, is_deterministic i sql_data_access.');
            return true;
          },
          pista: "<code>SELECT routine_name, data_type, is_deterministic, sql_data_access FROM information_schema.routines WHERE routine_schema = 'cadena' AND routine_type = 'FUNCTION' ORDER BY routine_name;</code>",
          solucio: pre("SELECT routine_name, data_type, is_deterministic, sql_data_access\nFROM information_schema.routines\nWHERE routine_schema = 'cadena' AND routine_type = 'FUNCTION'\nORDER BY routine_name;"),
          fes: F(WB("SELECT routine_name, data_type, is_deterministic, sql_data_access\nFROM information_schema.routines\nWHERE routine_schema = 'cadena' AND routine_type = 'FUNCTION'\nORDER BY routine_name;")),
          explica: 'Les funcions que llegeixen taules (<code>nom_client</code>, <code>nombre_estades</code>) són <code>READS SQL DATA</code> i no deterministes; les de càlcul pur, <code>DETERMINISTIC</code>. <code>hora_actual</code> no és determinista (depèn del rellotge) però és <code>NO SQL</code>, i per això MySQL l\'accepta.' },
        { tipus: 'match',
          enunciat: 'Relaciona cada característica amb el que declara.',
          elements: ['DETERMINISTIC', 'NO SQL', 'READS SQL DATA', 'MODIFIES SQL DATA', 'CONTAINS SQL'],
          opcions: ['Amb els mateixos paràmetres, sempre el mateix resultat', 'No conté cap sentència SQL, només càlculs', 'Llegeix taules però no les modifica', 'Fa INSERT, UPDATE o DELETE', 'Conté SQL que no llegeix ni modifica dades (el valor per defecte)', 'Es pot fer servir dins de CHECK'],
          ok: [0, 1, 2, 3, 4],
          pista: 'CONTAINS SQL és el que hi posa MySQL si no dius res.',
          explica: 'Cap característica permet fer servir la funció dins d\'un <code>CHECK</code>: MySQL no ho permet mai per a funcions emmagatzemades.' }
      ] },
    /* 6 */
    { id: 'f6', titol: 'Funció no és procediment', icona: '🚦', xp: 40, resum: 'Les funcions no es criden amb CALL: espais de noms separats.',
      intro: 'Un company acostumat als procediments prova de calcular l\'IVA amb <code>CALL</code>.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f6', [SI(F_IVA)]); lab.refresca(); },
          enunciat: 'Al client mysql: executa <code>CALL iva(100);</code> i observa l\'error. Després obtén el mateix valor de la manera correcta, amb la columna anomenada <code>iva</code>.',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /^\s*CALL\s+iva\b/i.test(e.sql) && e.err && e.err.codi === 1305)) return buit('Executa primer CALL iva(100) i mira quin error dona.');
            const e = consulta(st, /^\s*SELECT\s+iva\s*\(\s*100\s*\)/i);
            if (!e) return buit('Ara obtén l\'IVA de 100 amb un SELECT.');
            if (!e.res.cols.includes('iva')) return ko('Posa un àlies a la columna: SELECT iva(100) AS iva;');
            return true;
          },
          pista: '<code>SELECT iva(100) AS iva;</code>',
          solucio: pre('CALL iva(100);\n-- ERROR 1305 (42000): PROCEDURE cadena.iva does not exist\n\nSELECT iva(100) AS iva;'),
          fes: F(ROOTM, T('CALL iva(100);'), T('SELECT iva(100) AS iva;')),
          explica: '<code>CALL</code> només busca procediments, i no n\'hi ha cap que es digui <code>iva</code>. Funcions i procediments tenen espais de noms separats: hi podria haver un procediment <code>iva</code> i una funció <code>iva</code> alhora (però no és gens recomanable).' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Quina d\'aquestes sentències és correcta?',
          ops: ['UPDATE Serveis SET preu = preu + iva(preu) WHERE codi_servei = 2;', 'SELECT nom, CALL iva(preu) AS iva FROM Serveis WHERE codi_servei = 2;', 'CALL iva(preu) FROM Serveis WHERE codi_servei = 2;', 'SELECT nom FROM Serveis WITH FUNCTION iva(preu);'],
          pista: 'Una funció va on aniria una expressió.',
          explica: 'Una funció emmagatzemada es pot posar a qualsevol expressió: en un SELECT, en un WHERE, en el SET d\'un UPDATE… <code>CALL</code> és una sentència independent i només per a procediments.' }
      ] },
    /* 7 */
    { id: 'f7', titol: 'Canviar una funció', icona: '🔧', xp: 45, resum: 'ALTER FUNCTION només canvia característiques; el cos es canvia amb DROP i CREATE.',
      intro: 'Hi ha una funció de descompte per als clients fidels que aplica un 5 %. Direcció vol documentar-la i, de pas, pujar el descompte al 8 %.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f7', ['CREATE FUNCTION descompte_fidelitat(p_import DECIMAL(10,2)) RETURNS DECIMAL(10,2) DETERMINISTIC NO SQL RETURN ROUND(p_import * 0.05, 2)']); lab.refresca(); },
          enunciat: 'La funció <code>descompte_fidelitat(p_import)</code> retorna el 5 % de l\'import. 1) Afegeix-li el comentari <code>Descompte per a clients fidels</code> amb <code>ALTER FUNCTION</code>. 2) Fes que retorni el 8 % (arrodonit a 2 decimals) <b>sense perdre el comentari</b> ni les característiques.',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /^\s*ALTER\s+FUNCTION\s+descompte_fidelitat\b[\s\S]*COMMENT/i.test(e.sql) && !e.err)) return buit('Primer posa el comentari amb ALTER FUNCTION descompte_fidelitat COMMENT \'…\'.');
            const e = exigeix(st, 'descompte_fidelitat', 1); if (e) return e;
            const R = fun(st, 'descompte_fidelitat');
            const r = casos(st, [['descompte_fidelitat(100)', '8.00'], ['descompte_fidelitat(243)', '19.44']]);
            if (r !== true) return /retorna «5\.00»|retorna «12\.15»/.test(r.msg) ? ko('Encara aplica el 5 %. ALTER FUNCTION no pot canviar el cos: cal DROP FUNCTION i CREATE FUNCTION.') : r;
            if (R.carac.comment !== 'Descompte per a clients fidels') return ko('La funció nova ha perdut el comentari. En crear-la de nou, posa-hi COMMENT \'Descompte per a clients fidels\'.');
            if (!R.carac.determ || R.carac.dades !== 'NO SQL') return ko('Conserva les característiques: DETERMINISTIC NO SQL.');
            return true;
          },
          pista: 'Mira la definició actual amb <code>SHOW CREATE FUNCTION descompte_fidelitat\\G</code>. Per canviar el cos: <code>DROP FUNCTION descompte_fidelitat;</code> i <code>CREATE FUNCTION …</code> amb <code>COMMENT \'…\'</code> entre les característiques.',
          solucio: pre("ALTER FUNCTION descompte_fidelitat COMMENT 'Descompte per a clients fidels';\n\nDROP FUNCTION descompte_fidelitat;\nCREATE FUNCTION descompte_fidelitat(p_import DECIMAL(10,2)) RETURNS DECIMAL(10,2)\nDETERMINISTIC NO SQL\nCOMMENT 'Descompte per a clients fidels'\nRETURN ROUND(p_import * 0.08, 2);"),
          fes: F(WB("ALTER FUNCTION descompte_fidelitat COMMENT 'Descompte per a clients fidels';"), WB("DROP FUNCTION descompte_fidelitat;\nCREATE FUNCTION descompte_fidelitat(p_import DECIMAL(10,2)) RETURNS DECIMAL(10,2)\nDETERMINISTIC NO SQL\nCOMMENT 'Descompte per a clients fidels'\nRETURN ROUND(p_import * 0.08, 2);")),
          explica: '<code>ALTER FUNCTION</code> només canvia el comentari, <code>SQL SECURITY</code> i el tipus d\'accés a dades (<code>NO SQL</code>, <code>READS SQL DATA</code>…). Ni tan sols pot canviar <code>DETERMINISTIC</code>. Per canviar el cos o els paràmetres cal esborrar-la i tornar-la a crear, i en aquest moment es perd tot el que no tornis a escriure.' }
      ] },

    /* ===================== Bloc 2 · Càlculs purs (5.1) ===================== */
    /* 8 */
    { id: 'f8', titol: 'La lletra del DNI', icona: '🔤', xp: 45, resum: 'Una funció DETERMINISTIC NO SQL amb SUBSTRING i MOD.',
      intro: 'La lletra del DNI es calcula: és la posició <code>número MOD 23</code> (començant per 0) dins de la cadena <code>TRWAGMYFPDXBNJZSQVHLCKE</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>lletra_dni(p_numero INT)</code> que retorni un <code>CHAR(1)</code> amb la lletra que correspon al número. Declara-la <code>DETERMINISTIC NO SQL</code>.',
          comprova(st) {
            const e = exigeix(st, 'lletra_dni', 1, 'char\\(1\\)'); if (e) return e;
            const c = fun(st, 'lletra_dni').carac;
            if (!c.determ || c.dades !== 'NO SQL') return ko('Declara-la DETERMINISTIC NO SQL.');
            return casos(st, [['lletra_dni(10064271)', 'T'], ['lletra_dni(66089628)', 'W'], ['lletra_dni(0)', 'T', 'lletra_dni(0) (residu 0: primera lletra)'], ['lletra_dni(22)', 'E', 'lletra_dni(22) (residu 22: darrera lletra)'], ['lletra_dni(12345678)', 'Z']]);
          },
          pista: 'SUBSTRING compta des de 1: <code>SUBSTRING(\'TRWAG…\', MOD(p_numero, 23) + 1, 1)</code>.',
          solucio: pre(F_LLETRA + ';'),
          fes: F(WB(F_LLETRA + ';')),
          explica: 'El residu va de 0 a 22, i <code>SUBSTRING</code> comença a comptar per 1: d\'aquí el <code>+ 1</code>. És el típic error d\'una posició que només es detecta provant els extrems (0 i 22).' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Per què <code>lletra_dni</code> és <code>NO SQL</code> si fa servir <code>SUBSTRING</code> i <code>MOD</code>?',
          ops: ['Perquè no llegeix ni modifica cap taula', 'Perquè SUBSTRING i MOD no són funcions de MySQL', 'Perquè NO SQL és obligatori a les funcions DETERMINISTIC', 'Perquè les funcions d\'una sola línia no poden tenir SQL'],
          pista: 'Les característiques parlen de sentències SQL sobre les dades.',
          explica: 'Fer servir funcions de MySQL dins d\'una expressió no és «contenir SQL» en el sentit de les característiques: la funció no executa cap consulta. <code>NO SQL</code> i <code>DETERMINISTIC</code> són independents.' }
      ] },
    /* 9 */
    { id: 'f9', titol: 'Validar DNI', icona: '🪪', xp: 50, resum: 'Una funció BOOLEAN que en fa servir una altra.',
      intro: 'Recepció ha entrat a mà els DNI d\'alguns clients. Volem saber si n\'hi ha d\'incorrectes.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f9', [SI(F_LLETRA), "UPDATE Clients SET dni_nif = '12345678A' WHERE codi_client = 6", "UPDATE Clients SET dni_nif = '4321765J' WHERE codi_client = 97"]); lab.refresca(); },
          enunciat: 'Crea <code>dni_valid(p_dni VARCHAR(20))</code> que retorni un <code>BOOLEAN</code>: <code>FALSE</code> si és <code>NULL</code> o no té el format de 8 xifres i una lletra majúscula (<code>REGEXP \'^[0-9]{8}[A-Z]$\'</code>); si en té el format, si la lletra coincideix amb <code>lletra_dni</code> dels vuit números.',
          comprova(st) {
            const e = exigeix(st, 'dni_valid', 1, 'tinyint\\(1\\)'); if (e) return e.buit ? e : ko('dni_valid ha de retornar BOOLEAN (TINYINT(1)).');
            if (!/\blletra_dni\s*\(/i.test(cos(st, 'dni_valid'))) return ko('Fes servir la funció lletra_dni dins de dni_valid: no repeteixis la fórmula.');
            return casos(st, [["dni_valid('10064271T')", 1], ["dni_valid('10064271A')", 0, "dni_valid('10064271A') (lletra incorrecta)"], ["dni_valid('X1234567L')", 0, "dni_valid('X1234567L') (format d'un NIE)"], ["dni_valid('1234567Z')", 0, "dni_valid('1234567Z') (només 7 xifres)"], ['dni_valid(NULL)', 0, 'dni_valid(NULL)']]);
          },
          pista: 'Primer un <code>IF p_dni IS NULL OR p_dni NOT REGEXP \'^[0-9]{8}[A-Z]$\' THEN RETURN FALSE; END IF;</code>. Després <code>RETURN RIGHT(p_dni, 1) = lletra_dni(CAST(LEFT(p_dni, 8) AS UNSIGNED));</code>',
          solucio: pre(DL(F_DNI)),
          fes: F(WB(DL(F_DNI))),
          explica: 'El tipus <code>BOOLEAN</code> és un sinònim de <code>TINYINT(1)</code>: <code>TRUE</code> és 1 i <code>FALSE</code> és 0. Una comparació (<code>a = b</code>) ja retorna 1 o 0, i es pot tornar directament amb <code>RETURN</code>.' },
        { tipus: 'lab',
          enunciat: 'Fes servir la funció per llistar el codi, el nom i el DNI dels clients de tipus <code>particular</code> que tenen DNI però no és vàlid.',
          comprova(st) {
            const e = consulta(st, /\bdni_valid\s*\(/i, x => /\bFROM\s+Clients\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta a Clients amb dni_valid.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            const codis = r.rows.map(x => String(x[0])).sort();
            if (codis.join(',') !== '6,97') return ko('Han de sortir 2 clients (els codis 6 i 97) i en surten ' + r.rows.length + (r.rows.length ? ': ' + codis.join(', ') : '') + '. Recorda: tipus particular, DNI no nul i no vàlid.');
            return true;
          },
          pista: "<code>WHERE tipus = 'particular' AND dni_nif IS NOT NULL AND NOT dni_valid(dni_nif)</code>",
          solucio: pre("SELECT codi_client, nom, dni_nif\nFROM Clients\nWHERE tipus = 'particular' AND dni_nif IS NOT NULL AND NOT dni_valid(dni_nif);"),
          fes: F(WB("SELECT codi_client, nom, dni_nif\nFROM Clients\nWHERE tipus = 'particular' AND dni_nif IS NOT NULL AND NOT dni_valid(dni_nif);")),
          explica: 'Com que la funció retorna 1 o 0, es pot posar directament en un <code>WHERE</code>: <code>NOT dni_valid(x)</code>. El 6 té la lletra equivocada i el 97 té una xifra de menys. Provar una funció contra les dades reals és la millor manera de trobar casos així.' }
      ] },
    /* 10 */
    { id: 'f10', titol: 'Temporades', icona: '🌞', xp: 45, resum: 'RETURN d\'una expressió CASE.',
      intro: 'Els preus i les estadístiques es fan per temporades: alta (juliol i agost), mitjana (maig, juny i setembre) i baixa (la resta de l\'any).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>temporada(p_data DATE)</code> que retorni un <code>VARCHAR(10)</code> amb <code>alta</code>, <code>mitjana</code> o <code>baixa</code>. Fes-ho amb un sol <code>RETURN</code> d\'una expressió <code>CASE</code>.',
          comprova(st) {
            const e = exigeix(st, 'temporada', 1, 'varchar'); if (e) return e;
            if (!/\bCASE\b/i.test(cos(st, 'temporada'))) return ko('Fes servir una expressió CASE dins del RETURN.');
            if (!fun(st, 'temporada').carac.determ) return ko('És una funció determinista: declara-la DETERMINISTIC (i NO SQL).');
            return casos(st, [["temporada('2027-07-01')", 'alta'], ["temporada('2027-08-31')", 'alta'], ["temporada('2027-05-01')", 'mitjana'], ["temporada('2027-09-30')", 'mitjana'], ["temporada('2027-06-15')", 'mitjana'], ["temporada('2027-10-01')", 'baixa'], ["temporada('2027-04-30')", 'baixa'], ["temporada('2026-12-24')", 'baixa']]);
          },
          pista: '<code>RETURN CASE WHEN MONTH(p_data) IN (7, 8) THEN \'alta\' WHEN … ELSE \'baixa\' END;</code>',
          solucio: pre(F_TEMPORADA + ';'),
          fes: F(WB(F_TEMPORADA + ';')),
          explica: 'L\'expressió <code>CASE</code> retorna un valor i acaba amb <code>END</code> (no <code>END CASE</code>, que és la sentència). Com que tota la funció és un sol <code>RETURN</code>, no cal ni <code>BEGIN … END</code> ni <code>DELIMITER</code>.' },
        { tipus: 'buits',
          enunciat: 'Completa la versió que fa servir una variable i la sentència CASE.',
          plantilla: 'BEGIN\n  DECLARE v_t VARCHAR(10);\n  CASE\n    WHEN MONTH(p_data) IN (7, 8) THEN SET v_t = \'alta\';\n    WHEN MONTH(p_data) IN (5, 6, 9) THEN SET v_t = \'mitjana\';\n    ELSE SET v_t = \'baixa\';\n  {0};\n  {1} v_t;\nEND',
          opcions: [['END CASE', 'END', 'END IF', 'CLOSE CASE'], ['RETURN', 'RETURNS', 'SELECT', 'SET']],
          ok: [0, 0],
          pista: 'Ara el CASE és una sentència, no una expressió.',
          explica: 'La sentència CASE acaba amb <code>END CASE</code> i executa sentències (<code>SET …</code>). Després, <code>RETURN v_t</code> torna el valor. Les dues versions fan el mateix; la de l\'expressió és més curta.' }
      ] },
    /* 11 */
    { id: 'f11', titol: 'Textos per a persones', icona: '💬', xp: 50, resum: 'Una funció de traducció de codis, dins d\'un GROUP BY.',
      intro: 'L\'informe de direcció mostra els estats de les reserves tal com són a la base de dades (<code>check_out</code>, <code>no_show</code>…). Els volem en un text que s\'entengui.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>nom_estat(p_estat VARCHAR(20))</code> que retorni un <code>VARCHAR(30)</code>: <code>pendent</code> → <i>Pendent de confirmar</i>, <code>confirmada</code> → <i>Confirmada</i>, <code>check_in</code> → <i>Allotjat ara</i>, <code>check_out</code> → <i>Estada acabada</i>, <code>cancelada</code> → <i>Cancel·lada</i>, <code>no_show</code> → <i>No presentat</i>; qualsevol altre valor → <i>(desconegut)</i>.',
          comprova(st) {
            const e = exigeix(st, 'nom_estat', 1, 'varchar'); if (e) return e;
            return casos(st, [["nom_estat('pendent')", 'Pendent de confirmar'], ["nom_estat('confirmada')", 'Confirmada'], ["nom_estat('check_in')", 'Allotjat ara'], ["nom_estat('check_out')", 'Estada acabada'], ["nom_estat('cancelada')", 'Cancel·lada'], ["nom_estat('no_show')", 'No presentat'], ["nom_estat('perduda')", '(desconegut)'], ['nom_estat(NULL)', '(desconegut)']]);
          },
          pista: 'La forma simple de CASE compara un valor: <code>CASE p_estat WHEN \'pendent\' THEN … ELSE \'(desconegut)\' END</code>.',
          solucio: pre(F_NOM_ESTAT + ';'),
          fes: F(WB(F_NOM_ESTAT + ';')),
          explica: 'Amb <code>NULL</code>, cap <code>WHEN</code> és cert (comparar amb NULL no dona cert), i s\'aplica l\'<code>ELSE</code>.' },
        { tipus: 'lab',
          enunciat: 'Fes l\'informe: per a cada estat (amb el text de la funció, a una columna <code>estat</code>), el nombre de reserves (<code>reserves</code>), de més a menys reserves.',
          comprova(st) {
            const e = consulta(st, /\bnom_estat\s*\(/i, x => /\bGROUP\s+BY\b/i.test(x.sql) && /\bFROM\s+Reserves\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta a Reserves amb nom_estat i GROUP BY.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            if (r.cols.join(',') !== 'estat,reserves') return ko('Les columnes han de ser estat i reserves (fes servir àlies); són ' + r.cols.join(', ') + '.');
            const t = r.rows.map(x => x[0] + ':' + x[1]).join(', ');
            if (t !== 'Confirmada:133, Estada acabada:34, Cancel·lada:14, Allotjat ara:5, Pendent de confirmar:3, No presentat:2') return ko('El resultat no és el que esperàvem: ' + t + '. Ordena per reserves de més a menys.');
            return true;
          },
          pista: '<code>SELECT nom_estat(estat) AS estat, COUNT(*) AS reserves FROM Reserves GROUP BY estat ORDER BY reserves DESC;</code>',
          solucio: pre('SELECT nom_estat(estat) AS estat, COUNT(*) AS reserves\nFROM Reserves\nGROUP BY estat\nORDER BY reserves DESC;'),
          fes: F(WB('SELECT nom_estat(estat) AS estat, COUNT(*) AS reserves\nFROM Reserves\nGROUP BY estat\nORDER BY reserves DESC;')),
          explica: 'S\'agrupa per la columna original i la funció només tradueix el text de cada grup. Una funció així és pràctica; si els textos canviessin sovint o s\'haguessin de traduir, seria millor una taula de referència i un JOIN.' },
        { tipus: 'number',
          enunciat: 'Quants clients estan allotjats ara mateix?',
          ok: 5, unitat: 'reserves',
          pista: 'És la fila «Allotjat ara».',
          explica: 'Les reserves en estat <code>check_in</code>.' }
      ] },
    /* 12 */
    { id: 'f12', titol: 'Tots els camins, un RETURN', icona: '🛣', xp: 50, resum: 'L\'error 1321: arribar al final sense RETURN.',
      intro: 'Una funció de la web funciona per a tots els hotels… fins que algú la crida amb una categoria que no esperava.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f12', ["CREATE FUNCTION categoria_text(p_estrelles INT) RETURNS VARCHAR(20) DETERMINISTIC NO SQL BEGIN IF p_estrelles = 5 THEN RETURN 'Gran luxe'; ELSEIF p_estrelles = 4 THEN RETURN 'Superior'; ELSEIF p_estrelles = 3 THEN RETURN 'Turista'; END IF; END"]); lab.refresca(); },
          enunciat: 'Prova <code>SELECT categoria_text(4), categoria_text(2);</code> i observa l\'error. Corregeix la funció perquè qualsevol altre valor (també <code>NULL</code>) retorni <code>Sense categoria</code>, conservant els altres textos.',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /categoria_text/i.test(e.sql) && e.err && e.err.codi === 1321)) return buit('Prova primer la funció amb una categoria de 2 estrelles i mira l\'error.');
            const e = exigeix(st, 'categoria_text', 1); if (e) return e;
            return casos(st, [['categoria_text(5)', 'Gran luxe'], ['categoria_text(4)', 'Superior'], ['categoria_text(3)', 'Turista'], ['categoria_text(2)', 'Sense categoria'], ['categoria_text(NULL)', 'Sense categoria'], ['categoria_text(7)', 'Sense categoria']]);
          },
          pista: 'Afegeix un <code>RETURN \'Sense categoria\';</code> just abans de l\'<code>END</code> final (o una branca <code>ELSE</code>). Cal esborrar-la i tornar-la a crear.',
          solucio: pre("SELECT categoria_text(4), categoria_text(2);\n-- ERROR 1321 (2F005): FUNCTION categoria_text ended without RETURN\n\nDROP FUNCTION categoria_text;\n" + DL("CREATE FUNCTION categoria_text(p_estrelles INT) RETURNS VARCHAR(20)\nDETERMINISTIC NO SQL\nBEGIN\n  IF p_estrelles = 5 THEN\n    RETURN 'Gran luxe';\n  ELSEIF p_estrelles = 4 THEN\n    RETURN 'Superior';\n  ELSEIF p_estrelles = 3 THEN\n    RETURN 'Turista';\n  END IF;\n  RETURN 'Sense categoria';\nEND")),
          fes: F(...TS("SELECT categoria_text(4), categoria_text(2);\nDROP FUNCTION categoria_text;\n" + DL("CREATE FUNCTION categoria_text(p_estrelles INT) RETURNS VARCHAR(20)\nDETERMINISTIC NO SQL\nBEGIN\n  IF p_estrelles = 5 THEN\n    RETURN 'Gran luxe';\n  ELSEIF p_estrelles = 4 THEN\n    RETURN 'Superior';\n  ELSEIF p_estrelles = 3 THEN\n    RETURN 'Turista';\n  END IF;\n  RETURN 'Sense categoria';\nEND"))),
          explica: 'L\'error 1321 no surt en crear la funció, sinó en executar-la pel camí que no té <code>RETURN</code>. Amb 3, 4 o 5 estrelles tot anava bé; amb 2, la funció arribava al final. Un <code>RETURN</code> al final del bloc fa de xarxa de seguretat.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Per què MySQL no va detectar el problema quan es va crear la funció?',
          ops: ['Només comprova que hi hagi algun RETURN al cos, no que tots els camins hi arribin', 'Perquè la funció era DETERMINISTIC i MySQL no revisa mai el cos d\'aquestes funcions', 'Perquè els IF sense ELSE no es comproven mai', 'Perquè la va crear root, que no té restriccions'],
          pista: 'Recorda l\'error 1320.',
          explica: 'En crear-la, MySQL dona l\'error 1320 (<i>No RETURN found</i>) només si no n\'hi ha cap. Si n\'hi ha algun, la comprovació de cada camí es fa en temps d\'execució (error 1321).' }
      ] },
    /* 13 */
    { id: 'f13', titol: 'NULL en lloc d\'error', icona: '🫥', xp: 50, resum: 'Una funció que tolera dades dolentes dins d\'una consulta de moltes files.',
      intro: 'Volem el preu mitjà per nit de cada reserva. Algunes reserves podrien tenir <code>nombre_nits</code> a 0 o a NULL, i una divisió per zero aturaria tot l\'informe.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>preu_mitja_nit(p_import DECIMAL(10,2), p_nits INT)</code> que retorni un <code>DECIMAL(10,2)</code>: <code>NULL</code> si les nits són <code>NULL</code> o no són positives; altrament, l\'import dividit per les nits, arrodonit a 2 decimals.',
          comprova(st) {
            const e = exigeix(st, 'preu_mitja_nit', 2, 'decimal\\(10,2\\)'); if (e) return e;
            return casos(st, [['preu_mitja_nit(300, 3)', '100.00'], ['preu_mitja_nit(100, 3)', '33.33'], ['preu_mitja_nit(300, 0)', null, 'preu_mitja_nit(300, 0)'], ['preu_mitja_nit(300, -2)', null, 'preu_mitja_nit(300, -2)'], ['preu_mitja_nit(300, NULL)', null, 'preu_mitja_nit(300, NULL)']]);
          },
          pista: 'Dins d\'una funció, <code>RETURN p_import / 0</code> no torna NULL: dona l\'error 1365 (<i>Division by 0</i>) per culpa del mode estricte. Comprova les nits abans de dividir.',
          solucio: pre(DL("CREATE FUNCTION preu_mitja_nit(p_import DECIMAL(10,2), p_nits INT) RETURNS DECIMAL(10,2)\nDETERMINISTIC NO SQL\nBEGIN\n  IF p_nits IS NULL OR p_nits <= 0 THEN\n    RETURN NULL;\n  END IF;\n  RETURN ROUND(p_import / p_nits, 2);\nEND")),
          fes: F(WB(DL("CREATE FUNCTION preu_mitja_nit(p_import DECIMAL(10,2), p_nits INT) RETURNS DECIMAL(10,2)\nDETERMINISTIC NO SQL\nBEGIN\n  IF p_nits IS NULL OR p_nits <= 0 THEN\n    RETURN NULL;\n  END IF;\n  RETURN ROUND(p_import / p_nits, 2);\nEND"))),
          explica: 'En un <code>SELECT</code> normal, <code>x / 0</code> dona NULL amb un avís. Però dins d\'una rutina, assignar-ho a una variable o tornar-ho amb <code>RETURN</code> és com desar-ho en una columna: amb el mode estricte, és l\'error 1365. Per això la funció ho comprova abans.' },
        { tipus: 'number',
          enunciat: 'Quin és el preu mitjà per nit més alt de totes les reserves (<code>import_habitacions</code> entre <code>nombre_nits</code>)?',
          ok: 1900.95, unitat: '€',
          pista: '<code>SELECT MAX(preu_mitja_nit(import_habitacions, nombre_nits)) FROM Reserves;</code>',
          explica: 'Les funcions es poden niuar dins de funcions d\'agregació, com qualsevol expressió.' }
      ] },
    /* 14 */
    { id: 'f14', titol: 'El tipus del resultat', icona: '📏', xp: 55, resum: 'RETURNS converteix el valor: si no hi cap, error.',
      intro: 'La funció que calcula un import amb IVA funcionava amb els serveis, però falla amb les reserves grans.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f14', ['CREATE FUNCTION import_amb_iva(p_import DECIMAL(10,2)) RETURNS DECIMAL(5,2) DETERMINISTIC NO SQL RETURN ROUND(p_import * 1.10, 2)']); lab.refresca(); },
          enunciat: 'Prova <code>SELECT import_amb_iva(64), import_amb_iva(1041.60);</code>. Mira la definició amb <code>SHOW CREATE FUNCTION</code>, entén l\'error i corregeix la funció perquè retorni un <code>DECIMAL(10,2)</code>.',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /import_amb_iva/i.test(e.sql) && e.err && e.err.codi === 1264)) return buit('Executa primer la consulta amb 1041.60 i mira l\'error.');
            if (!sqlFet(st, /^\s*SHOW\s+CREATE\s+FUNCTION\s+import_amb_iva\b/i, x => !x.err)) return buit('Mira la definició amb SHOW CREATE FUNCTION import_amb_iva\\G');
            const e = exigeix(st, 'import_amb_iva', 1, 'decimal\\(10,2\\)'); if (e) return e;
            return casos(st, [['import_amb_iva(64)', '70.40'], ['import_amb_iva(1041.60)', '1145.76'], ['import_amb_iva(21799.23)', '23979.15']]);
          },
          pista: 'DECIMAL(5,2) vol dir 5 xifres en total, 2 de decimals: el màxim és 999.99. Esborra-la i torna-la a crear amb <code>RETURNS DECIMAL(10,2)</code>.',
          solucio: pre("SELECT import_amb_iva(64), import_amb_iva(1041.60);\n-- ERROR 1264 (22003): Out of range value for column 'import_amb_iva(1041.6)' at row 1\nSHOW CREATE FUNCTION import_amb_iva\\G\n\nDROP FUNCTION import_amb_iva;\nCREATE FUNCTION import_amb_iva(p_import DECIMAL(10,2)) RETURNS DECIMAL(10,2)\nDETERMINISTIC NO SQL\nRETURN ROUND(p_import * 1.10, 2);"),
          fes: F(ROOTM, T('SELECT import_amb_iva(64), import_amb_iva(1041.60);'), T('SHOW CREATE FUNCTION import_amb_iva\\G'), T('DROP FUNCTION import_amb_iva;'), T('CREATE FUNCTION import_amb_iva(p_import DECIMAL(10,2)) RETURNS DECIMAL(10,2) DETERMINISTIC NO SQL RETURN ROUND(p_import * 1.10, 2);')),
          explica: 'El valor del <code>RETURN</code> es converteix al tipus de <code>RETURNS</code> com si es desés en una columna. 1145,76 no hi cap en un <code>DECIMAL(5,2)</code> i, amb el mode estricte, és l\'error 1264. Amb un <code>VARCHAR</code> massa curt passaria el mateix (error 1406, <i>Data too long</i>).' }
      ] },

    /* ===================== Bloc 3 · Funcions dins de consultes (5.2) ===================== */
    /* 15 */
    { id: 'f15', titol: 'Al SELECT', icona: '📋', xp: 55, resum: 'Una funció de càlcul a la llista de columnes.',
      intro: 'Un client vol saber quant li costaria una setmana d\'agost a les habitacions més cares del Mirador Port de Sóller (hotel 19).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f15', [SI(F_IMPORT_ESTADA)]); lab.refresca(); },
          enunciat: 'Amb <code>import_estada</code>, llista el número, el preu base i l\'import d\'una estada de l\'1 al 8 d\'agost de 2027 (columna <code>setmana_agost</code>) de les 5 habitacions més cares de l\'hotel 19. Ordena per preu base de més a menys i, en cas d\'empat, per número.',
          comprova(st) {
            const e = consulta(st, /\bimport_estada\s*\(/i, x => /\bFROM\s+Habitacions\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta a Habitacions amb import_estada.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            const k = r.cols.indexOf('setmana_agost');
            if (k < 0) return ko('Anomena setmana_agost la columna de l\'import.');
            if (r.rows.length !== 5) return ko('Han de sortir 5 habitacions i en surten ' + r.rows.length + '.');
            const t = r.rows.map(x => x[0] + ':' + x[k]).join(', ');
            if (t !== '304:8607.06, 303:2477.79, 206:1934.42, 301:1934.42, 302:1934.42') return ko('El resultat no quadra: ' + t + '. Comprova l\'hotel, les dates (\'2027-08-01\' i \'2027-08-08\') i l\'ordre.');
            return true;
          },
          pista: "<code>SELECT numero, preu_base, import_estada(preu_base, '2027-08-01', '2027-08-08') AS setmana_agost FROM Habitacions WHERE codi_hotel = 19 ORDER BY preu_base DESC, numero LIMIT 5;</code>",
          solucio: pre("SELECT numero, preu_base,\n       import_estada(preu_base, '2027-08-01', '2027-08-08') AS setmana_agost\nFROM Habitacions\nWHERE codi_hotel = 19\nORDER BY preu_base DESC, numero\nLIMIT 5;"),
          fes: F(WB("SELECT numero, preu_base,\n       import_estada(preu_base, '2027-08-01', '2027-08-08') AS setmana_agost\nFROM Habitacions\nWHERE codi_hotel = 19\nORDER BY preu_base DESC, numero\nLIMIT 5;")),
          explica: 'Set nits de la suite: 1.366,20 × 7 = 9.563,40, menys el 10 % = 8.607,06. La consulta no ha de saber res del descompte: la regla és a la funció, i qualsevol informe la pot fer servir.' }
      ] },
    /* 16 */
    { id: 'f16', titol: 'Al WHERE i a l\'ORDER BY', icona: '🔎', xp: 55, resum: 'Classificar files amb una funció i filtrar-les.',
      intro: 'Màrqueting classifica les estades en curtes (fins a 2 nits), mitjanes (de 3 a 6) i llargues (7 o més).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>durada(p_nits INT)</code> que retorni un <code>VARCHAR(10)</code>: <code>NULL</code> si les nits són <code>NULL</code>, <code>curta</code> fins a 2 nits, <code>mitjana</code> de 3 a 6 i <code>llarga</code> a partir de 7. Declara-la <code>DETERMINISTIC NO SQL</code>.',
          comprova(st) {
            const e = exigeix(st, 'durada', 1, 'varchar'); if (e) return e;
            return casos(st, [['durada(1)', 'curta'], ['durada(2)', 'curta'], ['durada(3)', 'mitjana'], ['durada(6)', 'mitjana'], ['durada(7)', 'llarga'], ['durada(14)', 'llarga'], ['durada(NULL)', null]]);
          },
          pista: 'Un <code>IF … ELSEIF … END IF</code> amb un <code>RETURN</code> a cada branca i un de final.',
          solucio: pre(DL(F_DURADA)),
          fes: F(WB(DL(F_DURADA))),
          explica: 'Fixa\'t en l\'ordre de les condicions: com que la primera que es compleix fa <code>RETURN</code>, la segona ja no ha de comprovar que les nits siguin més de 2.' },
        { tipus: 'lab',
          enunciat: 'Llista el codi i les nits de les reserves <b>llargues</b> (amb la funció al <code>WHERE</code>), ordenades per nits de més a menys i per codi.',
          comprova(st) {
            const e = consulta(st, /\bWHERE\b[\s\S]*\bdurada\s*\(/i, x => /\bFROM\s+Reserves\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta a Reserves amb durada al WHERE.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            if (r.rows.length !== 17) return ko('Han de sortir 17 reserves llargues i en surten ' + r.rows.length + '.');
            if (String(r.rows[0][1]) !== '14' || String(r.rows[0][0]) !== 'RES-2026-002566') return ko('La primera fila ha de ser la reserva RES-2026-002566, de 14 nits: ordena per nombre_nits DESC i després per codi.');
            return true;
          },
          pista: "<code>SELECT codi, nombre_nits FROM Reserves WHERE durada(nombre_nits) = 'llarga' ORDER BY nombre_nits DESC, codi;</code>",
          solucio: pre("SELECT codi, nombre_nits\nFROM Reserves\nWHERE durada(nombre_nits) = 'llarga'\nORDER BY nombre_nits DESC, codi;"),
          fes: F(WB("SELECT codi, nombre_nits\nFROM Reserves\nWHERE durada(nombre_nits) = 'llarga'\nORDER BY nombre_nits DESC, codi;")),
          explica: 'Funciona i es llegeix molt bé. Però pensa que MySQL ha de cridar la funció per a cada fila de Reserves; <code>WHERE nombre_nits &gt;= 7</code> faria el mateix sense funció (ho reprendrem al bloc de rendiment).' }
      ] },
    /* 17 */
    { id: 'f17', titol: 'Agrupar per una funció', icona: '🗂', xp: 60, resum: 'GROUP BY amb el resultat d\'una funció.',
      intro: 'Quines estades deixen més diners per reserva: les curtes, les mitjanes o les llargues?',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f17', [SI(F_DURADA)]); lab.refresca(); },
          enunciat: 'Sense comptar les reserves cancel·lades, mostra per a cada durada (columna <code>durada</code>) el nombre de reserves (<code>reserves</code>) i l\'import final mitjà arrodonit a 2 decimals (<code>mitjana</code>), de més a menys import mitjà.',
          comprova(st) {
            const e = consulta(st, /\bdurada\s*\(/i, x => /\bGROUP\s+BY\b/i.test(x.sql) && /\bFROM\s+Reserves\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta agrupada per la durada.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            if (r.cols.join(',') !== 'durada,reserves,mitjana') return ko('Les columnes han de ser durada, reserves i mitjana; són ' + r.cols.join(', ') + '.');
            const t = r.rows.map(x => x.join(':')).join(', ');
            if (t !== 'llarga:13:4402.30, mitjana:71:901.20, curta:93:437.93') return ko('El resultat no quadra: ' + t + '. Recorda excloure les cancel·lades i ordenar per la mitjana.');
            return true;
          },
          pista: "<code>… WHERE estat &lt;&gt; 'cancelada' GROUP BY durada(nombre_nits) ORDER BY mitjana DESC;</code>",
          solucio: pre("SELECT durada(nombre_nits) AS durada, COUNT(*) AS reserves,\n       ROUND(AVG(import_final), 2) AS mitjana\nFROM Reserves\nWHERE estat <> 'cancelada'\nGROUP BY durada(nombre_nits)\nORDER BY mitjana DESC;"),
          fes: F(WB("SELECT durada(nombre_nits) AS durada, COUNT(*) AS reserves,\n       ROUND(AVG(import_final), 2) AS mitjana\nFROM Reserves\nWHERE estat <> 'cancelada'\nGROUP BY durada(nombre_nits)\nORDER BY mitjana DESC;")),
          explica: 'Aquí és on les funcions brillen: tradueixen dades a categories i permeten agrupar per elles. A <code>GROUP BY</code> també es pot posar l\'àlies (<code>GROUP BY durada</code>).' },
        { tipus: 'number',
          enunciat: 'Quantes reserves curtes no cancel·lades hi ha?',
          ok: 93, unitat: 'reserves',
          pista: 'Mira la fila «curta».',
          explica: 'Són la majoria, però les llargues, molt menys, deixen de mitjana deu vegades més.' }
      ] },
    /* 18 */
    { id: 'f18', titol: 'Funcions que llegeixen', icona: '📖', xp: 60, resum: 'READS SQL DATA, SELECT … INTO i COALESCE.',
      intro: 'Als llistats de reserves surt el codi del client i recepció sempre ha de buscar-ne el nom.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>nom_client(p_client INT)</code> que retorni un <code>VARCHAR(250)</code> amb el nom i els cognoms del client separats per un espai (<code>CONCAT_WS</code>), o <code>(client desconegut)</code> si no existeix. Declara-la <code>READS SQL DATA</code>.',
          comprova(st) {
            const e = exigeix(st, 'nom_client', 1, 'varchar'); if (e) return e;
            const c = fun(st, 'nom_client').carac;
            if (c.dades !== 'READS SQL DATA') return ko('Llegeix la taula Clients: declara-la READS SQL DATA.');
            if (c.determ) return ko('No la declaris DETERMINISTIC: si el client canvia de nom, amb el mateix codi retornarà un altre resultat.');
            return casos(st, [['nom_client(96)', 'Irene Rodríguez Iglesias'], ['nom_client(1156)', 'Telecomunicacions Xaloc S.L.', 'nom_client(1156) (una empresa sense cognoms)'], ['nom_client(0)', '(client desconegut)'], ['nom_client(NULL)', '(client desconegut)']]);
          },
          pista: 'Una variable, <code>SELECT CONCAT_WS(\' \', nom, cognoms) INTO v_nom FROM Clients WHERE codi_client = p_client;</code> i <code>RETURN COALESCE(v_nom, \'(client desconegut)\');</code>',
          solucio: pre(DL(F_NOM_CLIENT)),
          fes: F(WB(DL(F_NOM_CLIENT))),
          explica: 'Si el <code>SELECT … INTO</code> no troba cap fila, la variable es queda com estava (aquí, NULL) i <code>COALESCE</code> posa el text alternatiu. <code>CONCAT_WS</code> se salta els NULL: les empreses no tenen cognoms i no queda cap espai sobrant.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què <code>nom_client</code> no s\'ha de declarar <code>DETERMINISTIC</code>?',
          ops: ['Perquè el resultat depèn de dades que poden canviar', 'Perquè una funció READS SQL DATA no pot ser determinista', 'Perquè retorna un text i no un nombre', 'Perquè MySQL no permet DETERMINISTIC amb COALESCE'],
          pista: 'Què passa si demà el client 96 es canvia el nom?',
          explica: 'Amb el mateix paràmetre (96) avui retorna un nom i demà en pot retornar un altre. MySQL no comprova si és veritat, però declarar-la DETERMINISTIC seria mentir, i l\'optimitzador podria reaprofitar resultats que ja no són bons.' }
      ] },
    /* 19 */
    { id: 'f19', titol: 'Una subconsulta al RETURN', icona: '🔁', xp: 60, resum: 'RETURN (SELECT …) sense variable intermèdia.',
      intro: 'Per al programa de fidelitat cal saber quantes estades ha acabat cada client.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f19', [SI(F_NOM_CLIENT)]); lab.refresca(); },
          enunciat: 'Crea <code>nombre_estades(p_client INT)</code> que retorni un <code>INT</code>: el nombre de reserves del client en estat <code>check_out</code>. Fes-ho amb un sol <code>RETURN</code> d\'una subconsulta.',
          comprova(st) {
            const e = exigeix(st, 'nombre_estades', 1, 'int'); if (e) return e;
            if (fun(st, 'nombre_estades').carac.dades !== 'READS SQL DATA') return ko('Declara-la READS SQL DATA.');
            if (!/^\s*(BEGIN\s+)?RETURN\s*\(\s*SELECT\b/i.test(cos(st, 'nombre_estades'))) return ko('Fes-ho amb RETURN (SELECT COUNT(*) …), sense variable.');
            return casos(st, [['nombre_estades(96)', 1], ['nombre_estades(1156)', 2], ['nombre_estades(6)', 0], ['nombre_estades(0)', 0]]);
          },
          pista: "<code>RETURN (SELECT COUNT(*) FROM Reserves WHERE codi_client = p_client AND estat = 'check_out');</code>",
          solucio: pre(F_ESTADES + ';'),
          fes: F(WB(F_ESTADES + ';')),
          explica: 'Una subconsulta escalar entre parèntesis és una expressió, i <code>RETURN</code> accepta qualsevol expressió. <code>COUNT(*)</code> sempre retorna un valor (0 si no hi ha files), així que no cal <code>COALESCE</code>.' },
        { tipus: 'lab',
          enunciat: 'Llista els 5 clients amb més estades: codi, nom (amb <code>nom_client</code>, columna <code>client</code>) i estades (<code>estades</code>), de més a menys estades i, en cas d\'empat, per codi.',
          comprova(st) {
            const e = consulta(st, /\bnombre_estades\s*\(/i, x => /\bFROM\s+Clients\b/i.test(x.sql) && /\bnom_client\s*\(/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta a Clients amb nom_client i nombre_estades.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            const t = r.rows.map(x => x[0] + ':' + x[x.length - 1]).join(', ');
            if (t !== '1156:2, 11:1, 41:1, 46:1, 58:1') return ko('El resultat no quadra (' + t + '). Ordena per estades DESC i després per codi_client, amb LIMIT 5.');
            return true;
          },
          pista: '<code>SELECT codi_client, nom_client(codi_client) AS client, nombre_estades(codi_client) AS estades FROM Clients ORDER BY estades DESC, codi_client LIMIT 5;</code>',
          solucio: pre('SELECT codi_client, nom_client(codi_client) AS client,\n       nombre_estades(codi_client) AS estades\nFROM Clients\nORDER BY estades DESC, codi_client\nLIMIT 5;'),
          fes: F(WB('SELECT codi_client, nom_client(codi_client) AS client,\n       nombre_estades(codi_client) AS estades\nFROM Clients\nORDER BY estades DESC, codi_client\nLIMIT 5;')),
          explica: 'Es llegeix molt bé, però per a cada un dels 196 clients MySQL fa dues consultes més (una per funció). Amb mil vegades més clients, aquest informe seria lent: ho mesurarem al bloc de rendiment.' }
      ] },
    /* 20 */
    { id: 'f20', titol: 'Quan no hi ha dades', icona: '🕳', xp: 60, resum: 'SELECT … INTO sense files dins d\'una funció.',
      intro: 'El preu dels serveis es consulta des de molts llocs. Un servei inactiu no s\'ha d\'oferir: per a la web, és com si no existís.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>preu_servei(p_servei INT)</code> que retorni un <code>DECIMAL(8,2)</code>: el preu del servei si existeix i és actiu (<code>actiu = 1</code>); <code>NULL</code> en qualsevol altre cas.',
          comprova(st) {
            const e = exigeix(st, 'preu_servei', 1, 'decimal\\(8,2\\)'); if (e) return e;
            if (fun(st, 'preu_servei').carac.dades !== 'READS SQL DATA') return ko('Declara-la READS SQL DATA.');
            return casos(st, [['preu_servei(2)', '16.00'], ['preu_servei(1)', '0.00', 'preu_servei(1) (un servei gratuït)'], ['preu_servei(10)', null, 'preu_servei(10) (un servei inactiu)'], ['preu_servei(999)', null, 'preu_servei(999) (un servei que no existeix)']]);
          },
          pista: 'Posa la condició <code>actiu = 1</code> al <code>WHERE</code> del <code>SELECT … INTO</code>. Si no troba res, la variable continua a NULL.',
          solucio: pre(DL("CREATE FUNCTION preu_servei(p_servei INT) RETURNS DECIMAL(8,2)\nREADS SQL DATA\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  SELECT preu INTO v_preu\n  FROM Serveis\n  WHERE codi_servei = p_servei AND actiu = 1;\n  RETURN v_preu;\nEND")),
          fes: F(WB(DL("CREATE FUNCTION preu_servei(p_servei INT) RETURNS DECIMAL(8,2)\nREADS SQL DATA\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  SELECT preu INTO v_preu\n  FROM Serveis\n  WHERE codi_servei = p_servei AND actiu = 1;\n  RETURN v_preu;\nEND"))),
          explica: 'Fixa\'t que el servei 1 val 0.00 i no és el mateix que NULL: 0.00 vol dir «gratuït» i NULL, «no es pot oferir». Dins d\'una funció, el <code>SELECT … INTO</code> sense files no dona error; la variable no canvia.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Si declares <code>DECLARE v_preu DECIMAL(8,2) DEFAULT 0;</code>, què retorna <code>preu_servei(999)</code>?',
          ops: ['0.00, perquè el SELECT … INTO no troba res i la variable conserva el DEFAULT', 'NULL, perquè quan un SELECT … INTO no troba cap fila posa totes les variables a NULL', 'L\'error 1329, perquè no hi ha cap fila', 'L\'error 1321, perquè no arriba al RETURN'],
          pista: 'Quan un SELECT … INTO no troba cap fila, toca o no la variable?',
          explica: 'Sense files, la variable no es modifica. Amb <code>DEFAULT 0</code> la funció confondria «no existeix» amb «gratuït». Per això en aquesta funció el valor inicial ha de ser NULL.' }
      ] },
    /* 21 */
    { id: 'f21', titol: 'Funcions dins d\'una vista', icona: '🪟', xp: 65, resum: 'Una vista que amaga les funcions a qui la consulta.',
      intro: 'Comptabilitat vol una «taula» amb cada reserva, el nom del client, la durada i l\'IVA, sense haver de saber res de funcions.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f21', [SI(F_IVA), SI(F_NOM_CLIENT), SI(F_DURADA)]); lab.refresca(); },
          enunciat: 'Crea la vista <code>v_reserves_resum</code> amb les columnes <code>codi</code>, <code>client</code> (<code>nom_client</code>), <code>durada</code> (<code>durada</code> de les nits), <code>import_final</code> i <code>iva</code> (<code>iva</code> de l\'import final), per a totes les reserves. Després consulta-la per a la reserva <code>RES-2026-002523</code>.',
          comprova(st) {
            const v = db0(st).vistes && Object.values(db0(st).vistes).find(x => low(x.nom) === 'v_reserves_resum');
            if (!v) return buit('Encara no existeix la vista v_reserves_resum.');
            return prova(st, ["SELECT * FROM v_reserves_resum WHERE codi = 'RES-2026-002523'", 'SELECT COUNT(*) FROM v_reserves_resum'], ([r, n]) => {
              if (r.err) return ko('La vista falla: ' + msgErr(r.err));
              if (r.cols.join(',') !== 'codi,client,durada,import_final,iva') return ko('Les columnes han de ser codi, client, durada, import_final i iva (en aquest ordre); són ' + r.cols.join(', ') + '.');
              const f = fila(r); if (!f) return ko('La reserva RES-2026-002523 no surt a la vista.');
              if (f.join('|') !== 'RES-2026-002523|Alessandro Esposito|curta|243.00|24.30') return ko('Per a RES-2026-002523 la vista dona ' + f.join(', ') + ' i hauria de donar Alessandro Esposito, curta, 243.00 i 24.30.');
              if (+fila(n)[0] !== 191) return ko('La vista ha de tenir totes les reserves (191) i en té ' + fila(n)[0] + '.');
              if (!consulta(st, /\bv_reserves_resum\b/i, x => /^\s*SELECT\b/i.test(x.sql))) return buit('La vista és correcta. Ara consulta-la per a la reserva RES-2026-002523.');
              return true;
            });
          },
          pista: 'CREATE VIEW v_reserves_resum AS SELECT codi, nom_client(codi_client) AS client, durada(nombre_nits) AS durada, import_final, iva(import_final) AS iva FROM Reserves;',
          solucio: pre("CREATE VIEW v_reserves_resum AS\nSELECT codi, nom_client(codi_client) AS client,\n       durada(nombre_nits) AS durada, import_final,\n       iva(import_final) AS iva\nFROM Reserves;\n\nSELECT * FROM v_reserves_resum WHERE codi = 'RES-2026-002523';"),
          fes: F(WB("CREATE VIEW v_reserves_resum AS\nSELECT codi, nom_client(codi_client) AS client,\n       durada(nombre_nits) AS durada, import_final,\n       iva(import_final) AS iva\nFROM Reserves;"), WB("SELECT * FROM v_reserves_resum WHERE codi = 'RES-2026-002523';")),
          explica: 'Qui consulta la vista ni tan sols sap que hi ha funcions al darrere. Si demà canvia una regla (per exemple, el tipus d\'IVA), es canvia la funció i la vista ja dona el resultat nou.' }
      ] },

    /* ===================== Bloc 4 · Restriccions (5.2) ===================== */
    /* 22 */
    { id: 'f22', titol: 'Res de resultats', icona: '🚫', xp: 60, resum: 'L\'error 1415: una funció no pot retornar files.',
      intro: 'Un company vol una funció que «retorni» les reserves confirmades d\'un hotel. MySQL no el deixa.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Prova de crear <code>reserves_hotel(p_hotel INT, p_estat VARCHAR(20)) RETURNS INT READS SQL DATA</code> amb un cos que faci <code>SELECT codi FROM Reserves WHERE …;</code> abans del <code>RETURN</code>, i observa l\'error. Després crea-la bé: que retorni <b>quantes</b> reserves té l\'hotel en aquell estat, amb una variable i <code>SELECT COUNT(*) INTO</code>.',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /CREATE\s+FUNCTION/i.test(e.sql) && e.err && e.err.codi === 1415)) return buit('Primer prova la versió amb el SELECT sense INTO per veure l\'error 1415.');
            const e = exigeix(st, 'reserves_hotel', 2, 'int'); if (e) return e;
            if (!/\bINTO\b/i.test(cos(st, 'reserves_hotel'))) return ko('Fes servir SELECT COUNT(*) INTO una variable.');
            return casos(st, [["reserves_hotel(2, 'confirmada')", 5], ["reserves_hotel(18, 'check_out')", 2], ["reserves_hotel(99, 'confirmada')", 0]]);
          },
          pista: 'DELIMITER //, després <code>DECLARE v_n INT; SELECT COUNT(*) INTO v_n FROM Reserves WHERE codi_hotel = p_hotel AND estat = p_estat; RETURN v_n;</code>',
          solucio: pre(DL("CREATE FUNCTION reserves_hotel(p_hotel INT, p_estat VARCHAR(20)) RETURNS INT\nREADS SQL DATA\nBEGIN\n  SELECT codi FROM Reserves WHERE codi_hotel = p_hotel AND estat = p_estat;\n  RETURN 0;\nEND") + "\n-- ERROR 1415 (0A000): Not allowed to return a result set from a function\n\n" + DL("CREATE FUNCTION reserves_hotel(p_hotel INT, p_estat VARCHAR(20)) RETURNS INT\nREADS SQL DATA\nBEGIN\n  DECLARE v_n INT;\n  SELECT COUNT(*) INTO v_n\n  FROM Reserves\n  WHERE codi_hotel = p_hotel AND estat = p_estat;\n  RETURN v_n;\nEND")),
          fes: F(...TS(DL("CREATE FUNCTION reserves_hotel(p_hotel INT, p_estat VARCHAR(20)) RETURNS INT\nREADS SQL DATA\nBEGIN\n  SELECT codi FROM Reserves WHERE codi_hotel = p_hotel AND estat = p_estat;\n  RETURN 0;\nEND") + '\n' + DL("CREATE FUNCTION reserves_hotel(p_hotel INT, p_estat VARCHAR(20)) RETURNS INT\nREADS SQL DATA\nBEGIN\n  DECLARE v_n INT;\n  SELECT COUNT(*) INTO v_n\n  FROM Reserves\n  WHERE codi_hotel = p_hotel AND estat = p_estat;\n  RETURN v_n;\nEND"))),
          explica: 'L\'error surt en crear la funció: dins d\'una funció només es permeten <code>SELECT … INTO</code>. Si vols una llista de files, tens dues alternatives: un procediment (que sí que pot fer SELECT) o una vista.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Necessites la llista de reserves confirmades d\'un hotel, per a un hotel que tries en cada moment. Quina eina fas servir?',
          ops: ['Un procediment amb un paràmetre IN que faci el SELECT', 'Una funció que retorni un VARCHAR amb tots els codis separats per comes', 'Una funció declarada RETURNS TABLE', 'Un trigger que la mostri quan s\'insereix una reserva'],
          pista: 'Diverses files i un paràmetre.',
          explica: 'Un procediment pot tornar conjunts de resultats i rebre paràmetres. Una funció que ajunta codis en un text és un pedaç difícil de fer servir després, i <code>RETURNS TABLE</code> no existeix a MySQL.' }
      ] },
    /* 23 */
    { id: 'f23', titol: 'Una pregunta de sí o no', icona: '❓', xp: 65, resum: 'Funcions BOOLEAN que llegeixen dades, per a un WHERE o un IF.',
      intro: 'La política de l\'empresa: una reserva es pot cancel·lar sense cost si està pendent o confirmada i falten com a mínim 2 dies per a l\'entrada.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>pot_cancelar(p_reserva INT, p_avui DATE)</code> que retorni un <code>BOOLEAN</code>: <code>TRUE</code> si la reserva existeix, està <code>pendent</code> o <code>confirmada</code> i entre <code>p_avui</code> i la data d\'entrada hi ha 2 dies o més; <code>FALSE</code> en qualsevol altre cas (també si no existeix).',
          comprova(st) {
            const e = exigeix(st, 'pot_cancelar', 2, 'tinyint\\(1\\)'); if (e) return e.buit ? e : ko('pot_cancelar ha de retornar BOOLEAN.');
            if (fun(st, 'pot_cancelar').carac.dades !== 'READS SQL DATA') return ko('Llegeix la taula Reserves: declara-la READS SQL DATA.');
            return casos(st, [["pot_cancelar(5291, '2026-12-10')", 1, 'Una reserva confirmada que comença d\'aquí a 9 dies'], ["pot_cancelar(5291, '2026-12-17')", 1, 'La mateixa, a 2 dies'], ["pot_cancelar(5291, '2026-12-18')", 0, 'La mateixa, a 1 dia'], ["pot_cancelar(5849, '2026-12-01')", 1, 'Una reserva pendent'], ["pot_cancelar(5352, '2026-12-01')", 0, 'Una reserva cancel·lada'], ["pot_cancelar(5454, '2026-11-01')", 0, 'Una reserva acabada (check_out)'], ["pot_cancelar(1, '2026-12-01')", 0, 'Una reserva que no existeix']]);
          },
          pista: 'Llegeix <code>estat</code> i <code>data_entrada</code> amb un <code>SELECT … INTO</code>. Si <code>v_estat IS NULL</code>, retorna FALSE. Al final: <code>RETURN v_estat IN (\'pendent\', \'confirmada\') AND DATEDIFF(v_entrada, p_avui) &gt;= 2;</code>',
          solucio: pre(DL("CREATE FUNCTION pot_cancelar(p_reserva INT, p_avui DATE) RETURNS BOOLEAN\nREADS SQL DATA\nBEGIN\n  DECLARE v_estat VARCHAR(20);\n  DECLARE v_entrada DATE;\n  SELECT estat, data_entrada INTO v_estat, v_entrada\n  FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_estat IS NULL THEN\n    RETURN FALSE;\n  END IF;\n  RETURN v_estat IN ('pendent', 'confirmada') AND DATEDIFF(v_entrada, p_avui) >= 2;\nEND")),
          fes: F(WB(DL("CREATE FUNCTION pot_cancelar(p_reserva INT, p_avui DATE) RETURNS BOOLEAN\nREADS SQL DATA\nBEGIN\n  DECLARE v_estat VARCHAR(20);\n  DECLARE v_entrada DATE;\n  SELECT estat, data_entrada INTO v_estat, v_entrada\n  FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_estat IS NULL THEN\n    RETURN FALSE;\n  END IF;\n  RETURN v_estat IN ('pendent', 'confirmada') AND DATEDIFF(v_entrada, p_avui) >= 2;\nEND"))),
          explica: 'La data d\'avui és un paràmetre: així la funció es pot provar amb qualsevol dia i no depèn del rellotge. Si fes servir <code>CURDATE()</code>, no seria determinista ni fàcil de provar.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Una altra persona vol que <code>pot_cancelar</code>, si dona TRUE, faci també la cancel·lació (un <code>UPDATE</code>). Què li dius?',
          ops: ['Que no: canviar dades i fer transaccions és feina d\'un procediment', 'Que sí, declarant-la MODIFIES SQL DATA i fent un COMMIT just abans del RETURN', 'Que sí, però només si la declara DETERMINISTIC', 'Que no, perquè les funcions BOOLEAN no poden fer UPDATE'],
          pista: 'Recorda el que no pot fer una funció.',
          explica: 'Una funció no pot fer <code>COMMIT</code> ni <code>ROLLBACK</code> (error 1422) i una consulta que sembla de lectura acabaria modificant dades. La funció respon; un procediment <code>cancela_reserva</code> la pot fer servir per decidir i fer el canvi dins d\'una transacció.' }
      ] },
    /* 24 */
    { id: 'f24', titol: 'Ni CHECK ni columnes generades', icona: '⛔', xp: 70, resum: 'Errors 3814 i 3763, i l\'alternativa amb un trigger.',
      intro: 'Recepció vol veure el preu amb IVA de cada servei a la mateixa taula. La primera idea és una columna generada amb la funció <code>iva</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f24', [SI(F_IVA)]); lab.refresca(); },
          enunciat: '1) Prova <code>ALTER TABLE Serveis ADD COLUMN preu_iva DECIMAL(10,2) AS (preu + iva(preu));</code> i observa l\'error. 2) Afegeix la columna <code>preu_iva DECIMAL(10,2)</code> normal i omple-la per a tots els serveis. 3) Crea dos triggers, <code>serveis_bi</code> (BEFORE INSERT) i <code>serveis_bu</code> (BEFORE UPDATE), que la calculin amb la funció <code>iva</code>.',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /ALTER\s+TABLE\s+Serveis/i.test(e.sql) && e.err && e.err.codi === 3763)) return buit('Prova primer la columna generada per veure l\'error 3763.');
            const T = db0(st).taules.Serveis;
            if (!T.cols.some(c => low(c.c) === 'preu_iva')) return buit('Encara no has afegit la columna preu_iva.');
            const tr = db0(st).triggers || [];
            const bi = tr.find(x => low(x.nom) === 'serveis_bi'), bu = tr.find(x => low(x.nom) === 'serveis_bu');
            if (!bi || !bu) return buit('Falten els triggers serveis_bi i serveis_bu.');
            if (bi.moment !== 'BEFORE' || bi.event !== 'INSERT' || bu.moment !== 'BEFORE' || bu.event !== 'UPDATE') return ko('serveis_bi ha de ser BEFORE INSERT i serveis_bu, BEFORE UPDATE.');
            if (!/\biva\s*\(/i.test(bi.cos) || !/\biva\s*\(/i.test(bu.cos)) return ko('Els triggers han de fer servir la funció iva.');
            return prova(st, ['SELECT COUNT(*) FROM Serveis WHERE preu_iva IS NULL OR preu_iva <> preu + ROUND(preu * 0.10, 2)', "INSERT INTO Serveis (nom, preu, tipus) VALUES ('Prova de servei', 40, 'opcional')", "SELECT preu_iva FROM Serveis WHERE nom = 'Prova de servei'", 'UPDATE Serveis SET preu = 20 WHERE codi_servei = 2', 'SELECT preu_iva FROM Serveis WHERE codi_servei = 2'], r => {
              if (+fila(r[0])[0]) return ko('Hi ha ' + fila(r[0])[0] + ' serveis amb preu_iva buit o incorrecte: omple la columna amb un UPDATE.');
              if (r[1].err) return ko('Inserir un servei falla: ' + msgErr(r[1].err));
              if (!nombres(fila(r[2])[0], 44)) return ko('Un servei nou de 40 € ha de tenir preu_iva 44.00 i té ' + vs(fila(r[2])[0]) + '.');
              if (r[3].err) return ko('Modificar un preu falla: ' + msgErr(r[3].err));
              if (!nombres(fila(r[4])[0], 22)) return ko('Si l\'esmorzar passa a 20 €, preu_iva ha de passar a 22.00 i és ' + vs(fila(r[4])[0]) + '.');
              return true;
            });
          },
          pista: 'Error 3763 primer. Després: <code>ALTER TABLE Serveis ADD COLUMN preu_iva DECIMAL(10,2);</code>, <code>UPDATE Serveis SET preu_iva = preu + iva(preu) WHERE codi_servei > 0;</code> (el Workbench té el <i>safe update mode</i>: vol un WHERE sobre la clau) i els dos triggers amb <code>SET NEW.preu_iva = NEW.preu + iva(NEW.preu);</code>',
          solucio: pre("ALTER TABLE Serveis ADD COLUMN preu_iva DECIMAL(10,2) AS (preu + iva(preu));\n-- ERROR 3763 (HY000): Expression of generated column 'preu_iva' contains a disallowed function: `iva`.\n\nALTER TABLE Serveis ADD COLUMN preu_iva DECIMAL(10,2);\nUPDATE Serveis SET preu_iva = preu + iva(preu) WHERE codi_servei > 0;\nCREATE TRIGGER serveis_bi BEFORE INSERT ON Serveis FOR EACH ROW\n  SET NEW.preu_iva = NEW.preu + iva(NEW.preu);\nCREATE TRIGGER serveis_bu BEFORE UPDATE ON Serveis FOR EACH ROW\n  SET NEW.preu_iva = NEW.preu + iva(NEW.preu);"),
          fes: F(WB('ALTER TABLE Serveis ADD COLUMN preu_iva DECIMAL(10,2) AS (preu + iva(preu));'), WB('ALTER TABLE Serveis ADD COLUMN preu_iva DECIMAL(10,2);\nUPDATE Serveis SET preu_iva = preu + iva(preu) WHERE codi_servei > 0;\nCREATE TRIGGER serveis_bi BEFORE INSERT ON Serveis FOR EACH ROW\n  SET NEW.preu_iva = NEW.preu + iva(NEW.preu);\nCREATE TRIGGER serveis_bu BEFORE UPDATE ON Serveis FOR EACH ROW\n  SET NEW.preu_iva = NEW.preu + iva(NEW.preu);')),
          explica: 'MySQL no deixa posar funcions emmagatzemades a les columnes generades (3763), als <code>CHECK</code> (3814) ni als <code>DEFAULT</code> (3770): no pot garantir que siguin fiables en aquests llocs. Un trigger BEFORE sí que pot cridar la funció i assignar el resultat a <code>NEW</code>.' },
        { tipus: 'match',
          enunciat: 'Relaciona cada intent amb l\'error que dona.',
          elements: ['CHECK (iva(preu) < 100)', 'preu_iva DECIMAL(10,2) AS (iva(preu))', 'p2 DECIMAL(10,2) DEFAULT (iva(10))', 'Un SELECT sense INTO dins de la funció', 'START TRANSACTION dins de la funció'],
          opcions: ['3814: disallowed function en un check', '3763: disallowed function en una columna generada', '3770: disallowed function en un valor per defecte', '1415: no es pot retornar un conjunt de resultats', '1422: no es permet COMMIT implícit ni explícit', '1418: falten les característiques'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Els tres primers parlen de definicions de taula.',
          explica: 'L\'error 1418 no té res a veure amb el contingut: surt si la funció no declara DETERMINISTIC, NO SQL o READS SQL DATA.' }
      ] },
    /* 25 */
    { id: 'f25', titol: 'Una funció que escriu', icona: '✍', xp: 70, resum: 'MODIFIES SQL DATA, l\'error 1442 i per què és feina d\'un procediment.',
      intro: 'Algú va crear una funció que suma punts de fidelitat a un client i retorna el total. Sembla còmode… fins que es fa servir en una consulta.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f25', ['CREATE FUNCTION suma_punts(p_client INT, p_punts INT) RETURNS INT DETERMINISTIC MODIFIES SQL DATA BEGIN DECLARE v_total INT; UPDATE Clients SET punts_fidelitat = punts_fidelitat + p_punts WHERE codi_client = p_client; SELECT punts_fidelitat INTO v_total FROM Clients WHERE codi_client = p_client; RETURN v_total; END']); lab.refresca(); },
          enunciat: '1) Prova <code>SELECT codi_client, suma_punts(codi_client, 10) FROM Clients WHERE codi_client = 96;</code> i mira l\'error. 2) Substitueix la funció per un procediment <code>afegeix_punts(IN p_client INT, IN p_punts INT, OUT p_total INT)</code> que faci el mateix. 3) Esborra la funció <code>suma_punts</code>.',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /suma_punts/i.test(e.sql) && e.err && e.err.codi === 1442)) return buit('Prova primer la consulta a Clients amb suma_punts i mira l\'error 1442.');
            const P = proc(st, 'afegeix_punts');
            if (!P) return buit('Encara no existeix el procediment afegeix_punts.');
            if (P.params.map(p => p.mode).join(',') !== 'IN,IN,OUT') return ko('afegeix_punts ha de tenir els paràmetres IN p_client, IN p_punts i OUT p_total.');
            if (fun(st, 'suma_punts')) return buit('El procediment ja hi és. Esborra la funció suma_punts.');
            return prova(st, ['SELECT punts_fidelitat FROM Clients WHERE codi_client = 96', 'CALL afegeix_punts(96, 25, @t)', 'SELECT @t, (SELECT punts_fidelitat FROM Clients WHERE codi_client = 96)'], ([a, c, b]) => {
              if (c.err) return ko('CALL afegeix_punts(96, 25, @t) falla: ' + msgErr(c.err));
              const p0 = +fila(a)[0], [t, p1] = fila(b);
              if (+p1 !== p0 + 25) return ko('Després de sumar 25 punts, el client 96 havia de passar de ' + p0 + ' a ' + (p0 + 25) + ' punts i en té ' + p1 + '.');
              if (+t !== p0 + 25) return ko('El paràmetre OUT ha de tornar el total nou (' + (p0 + 25) + ') i torna ' + vs(t) + '.');
              return true;
            });
          },
          pista: 'El cos del procediment és el mateix que el de la funció, però fent <code>SELECT … INTO p_total</code> en lloc del <code>RETURN</code>. Després, <code>DROP FUNCTION suma_punts;</code>',
          solucio: pre("SELECT codi_client, suma_punts(codi_client, 10) FROM Clients WHERE codi_client = 96;\n-- ERROR 1442 (HY000): Can't update table 'Clients' in stored function/trigger because it is already used by statement which invoked this stored function/trigger.\n\n" + 'DELIMITER //\nCREATE PROCEDURE afegeix_punts(IN p_client INT, IN p_punts INT, OUT p_total INT)\nBEGIN\n  UPDATE Clients SET punts_fidelitat = punts_fidelitat + p_punts\n  WHERE codi_client = p_client;\n  SELECT punts_fidelitat INTO p_total FROM Clients WHERE codi_client = p_client;\nEND //\nDELIMITER ;\n\nDROP FUNCTION suma_punts;'),
          fes: F(...TS('SELECT codi_client, suma_punts(codi_client, 10) FROM Clients WHERE codi_client = 96;\nDELIMITER //\nCREATE PROCEDURE afegeix_punts(IN p_client INT, IN p_punts INT, OUT p_total INT)\nBEGIN\n  UPDATE Clients SET punts_fidelitat = punts_fidelitat + p_punts\n  WHERE codi_client = p_client;\n  SELECT punts_fidelitat INTO p_total FROM Clients WHERE codi_client = p_client;\nEND //\nDELIMITER ;\nDROP FUNCTION suma_punts;')),
          explica: 'Com als triggers, una funció no pot modificar una taula que fa servir la sentència que l\'ha cridada (1442). I encara que <code>SELECT suma_punts(96, 10);</code> funcioni (algú la va declarar <code>DETERMINISTIC</code>, que és fals, només per evitar l\'error 1418), és molt mala idea: una consulta que sembla de lectura escriu dades, i cada vegada que algú la repeteix suma punts. Modificar dades és feina d\'un procediment.' }
      ] },
    /* 26 */
    { id: 'f26', titol: 'No menteixis a MySQL', icona: '🤥', xp: 70, resum: 'DETERMINISTIC és una promesa; ALTER FUNCTION no la pot canviar.',
      intro: 'Una funció de l\'aplicació diu quants dies falten per a una data. Està declarada <code>DETERMINISTIC</code>… i fa servir <code>CURDATE()</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f26', ["CREATE FUNCTION dies_fins(p_data DATE) RETURNS INT DETERMINISTIC NO SQL COMMENT 'Dies que falten fins a la data' RETURN DATEDIFF(p_data, CURDATE())"]); lab.refresca(); },
          enunciat: '1) Prova <code>ALTER FUNCTION dies_fins NOT DETERMINISTIC;</code> i observa l\'error. 2) Torna a crear <code>dies_fins</code> amb el mateix cos i el mateix comentari, però <code>NOT DETERMINISTIC NO SQL</code>.',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /^\s*ALTER\s+FUNCTION\s+dies_fins\b[\s\S]*DETERMINISTIC/i.test(e.sql) && e.err && e.err.codi === 1064)) return buit('Prova primer ALTER FUNCTION dies_fins NOT DETERMINISTIC.');
            const e = exigeix(st, 'dies_fins', 1, 'int'); if (e) return e;
            const R = fun(st, 'dies_fins');
            if (R.carac.determ) return ko('Encara és DETERMINISTIC: esborra-la i torna-la a crear NOT DETERMINISTIC.');
            if (R.carac.dades !== 'NO SQL') return ko('Declara-la NO SQL (si no, l\'error 1418 no et deixarà crear-la).');
            if (R.carac.comment !== 'Dies que falten fins a la data') return ko('Has perdut el comentari: COMMENT \'Dies que falten fins a la data\'.');
            return casos(st, [['dies_fins(CURDATE() + INTERVAL 3 DAY)', 3], ['dies_fins(CURDATE())', 0]]);
          },
          pista: 'ALTER FUNCTION no admet <code>[NOT] DETERMINISTIC</code>. <code>DROP FUNCTION dies_fins;</code> i <code>CREATE FUNCTION dies_fins(p_data DATE) RETURNS INT NOT DETERMINISTIC NO SQL COMMENT \'…\' RETURN …;</code>',
          solucio: pre("ALTER FUNCTION dies_fins NOT DETERMINISTIC;\n-- ERROR 1064 (42000): You have an error in your SQL syntax; ... near 'NOT DETERMINISTIC'\n\nDROP FUNCTION dies_fins;\nCREATE FUNCTION dies_fins(p_data DATE) RETURNS INT\nNOT DETERMINISTIC NO SQL\nCOMMENT 'Dies que falten fins a la data'\nRETURN DATEDIFF(p_data, CURDATE());"),
          fes: F(WB('ALTER FUNCTION dies_fins NOT DETERMINISTIC;'), WB("DROP FUNCTION dies_fins;\nCREATE FUNCTION dies_fins(p_data DATE) RETURNS INT\nNOT DETERMINISTIC NO SQL\nCOMMENT 'Dies que falten fins a la data'\nRETURN DATEDIFF(p_data, CURDATE());")),
          explica: 'Amb el mateix paràmetre, avui i demà retorna valors diferents: no és determinista. MySQL no ho comprova, però si li dius DETERMINISTIC pot reaprofitar resultats i la replicació pot quedar desquadrada. <code>NO SQL</code> és cert (no llegeix taules) i és el que permet crear-la amb el registre binari actiu.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Quina d\'aquestes funcions <b>sí</b> que es pot declarar DETERMINISTIC?',
          ops: ['La que converteix un import en cèntims multiplicant per 100', 'La que retorna l\'edat d\'un client calculada a partir de CURDATE()', 'La que retorna el preu actual d\'un servei llegint Serveis', 'La que genera un codi de reserva amb RAND()'],
          pista: 'Només depèn dels paràmetres?',
          explica: 'Només la primera depèn exclusivament dels paràmetres. Les altres depenen del rellotge, de dades que canvien o de l\'atzar.' }
      ] },
    /* 27 */
    { id: 'f27', titol: 'Aturar-ho tot amb SIGNAL', icona: '🛑', xp: 75, resum: 'SIGNAL dins d\'una funció atura tota la sentència.',
      intro: 'En lloc de retornar NULL, de vegades és millor aturar-ho tot: si unes dates són al revés, no vols que un UPDATE desi res.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>nits_reserva(p_entrada DATE, p_sortida DATE)</code> que retorni un <code>INT</code> amb les nits (<code>DATEDIFF</code>), però que, si alguna data és <code>NULL</code> o la sortida no és posterior a l\'entrada, faci <code>SIGNAL SQLSTATE \'45000\'</code> amb el missatge <code>Dates incorrectes</code>.',
          comprova(st) {
            const e = exigeix(st, 'nits_reserva', 2, 'int'); if (e) return e;
            if (!/\bSIGNAL\b/i.test(cos(st, 'nits_reserva'))) return ko('Fes servir SIGNAL SQLSTATE \'45000\' SET MESSAGE_TEXT = \'Dates incorrectes\'.');
            const r = casos(st, [["nits_reserva('2027-01-01', '2027-01-04')", 3], ["nits_reserva('2027-01-04', '2027-01-01')", { err: 1644, msg: 'Dates incorrectes' }, 'Amb les dates al revés'], ["nits_reserva('2027-01-04', '2027-01-04')", { err: 1644, msg: 'Dates incorrectes' }, 'Amb les dues dates iguals'], ["nits_reserva(NULL, '2027-01-04')", { err: 1644, msg: 'Dates incorrectes' }, 'Amb una data NULL']]);
            if (r !== true) return r;
            return prova(st, ['UPDATE Reserves SET nombre_nits = nits_reserva(data_sortida, data_entrada) WHERE codi_reserva IN (4088, 5291)', 'SELECT nombre_nits FROM Reserves WHERE codi_reserva = 4088'], ([u, s]) => {
              if (!u.err || u.err.codi !== 1644) return ko('Un UPDATE que crida la funció amb dates incorrectes hauria de fallar amb l\'error 1644.');
              if (+fila(s)[0] !== 7) return ko('Després de l\'error, cap fila hauria d\'haver canviat.');
              return true;
            });
          },
          pista: 'Un <code>IF p_entrada IS NULL OR p_sortida IS NULL OR p_sortida &lt;= p_entrada THEN SIGNAL … END IF;</code> i, després, <code>RETURN DATEDIFF(p_sortida, p_entrada);</code>',
          solucio: pre(DL("CREATE FUNCTION nits_reserva(p_entrada DATE, p_sortida DATE) RETURNS INT\nDETERMINISTIC NO SQL\nBEGIN\n  IF p_entrada IS NULL OR p_sortida IS NULL OR p_sortida <= p_entrada THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Dates incorrectes';\n  END IF;\n  RETURN DATEDIFF(p_sortida, p_entrada);\nEND")),
          fes: F(WB(DL("CREATE FUNCTION nits_reserva(p_entrada DATE, p_sortida DATE) RETURNS INT\nDETERMINISTIC NO SQL\nBEGIN\n  IF p_entrada IS NULL OR p_sortida IS NULL OR p_sortida <= p_entrada THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Dates incorrectes';\n  END IF;\n  RETURN DATEDIFF(p_sortida, p_entrada);\nEND"))),
          explica: 'Un <code>SIGNAL</code> dins d\'una funció fa fallar tota la sentència que l\'ha cridada. Com que cada sentència és atòmica, si l\'UPDATE falla a la segona fila, la primera també es desfà.' },
        { tipus: 'choice', pos: 3,
          enunciat: '<code>import_estada</code> retorna NULL amb dates incorrectes i <code>nits_reserva</code> fa SIGNAL. Quan convé cada opció?',
          ops: ['NULL en informes de moltes files; SIGNAL quan una dada dolenta no s\'ha de deixar passar', 'NULL sempre, perquè SIGNAL no es pot fer servir dins de funcions', 'SIGNAL sempre, perquè NULL fa que la funció no sigui determinista', 'Són equivalents: si hi ha un UPDATE, MySQL converteix automàticament el NULL en un error'],
          pista: 'Penseu en un SELECT de milers de files amb una fila dolenta.',
          explica: 'En un informe, un NULL a una fila és millor que no tenir informe. Quan s\'escriuen dades, aturar-ho és més segur. És una decisió de disseny de cada funció.' }
      ] },

    /* ===================== Bloc 5 · Funcions que treballen juntes ===================== */
    /* 28 */
    { id: 'f28', titol: 'Una funció en crida una altra', icona: '🤝', xp: 75, resum: 'Reaprofitar funcions dins d\'altres funcions.',
      intro: 'Facturació necessita el total amb IVA d\'una reserva a partir del seu codi. La regla de l\'IVA ja és a la funció <code>iva</code>: no l\'hem de tornar a escriure.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f28', [SI(F_IVA)]); lab.refresca(); },
          enunciat: 'Crea <code>total_amb_iva(p_reserva INT)</code> que retorni un <code>DECIMAL(10,2)</code>: l\'<code>import_final</code> de la reserva més el seu IVA, calculat <b>amb la funció <code>iva</code></b>. Si la reserva no existeix, <code>NULL</code>.',
          comprova(st) {
            const e = exigeix(st, 'total_amb_iva', 1, 'decimal\\(10,2\\)'); if (e) return e;
            if (!/\biva\s*\(/i.test(cos(st, 'total_amb_iva'))) return ko('Fes servir la funció iva: no repeteixis el 0.10.');
            if (/0\.10?\b|\b10\s*\/\s*100/.test(cos(st, 'total_amb_iva'))) return ko('El tipus d\'IVA no ha d\'aparèixer a total_amb_iva: és cosa de la funció iva.');
            return casos(st, [['total_amb_iva(5291)', '267.30'], ['total_amb_iva(4088)', '1145.76'], ['total_amb_iva(1)', null, 'total_amb_iva(1) (no existeix)']]);
          },
          pista: '<code>SELECT import_final INTO v_import FROM Reserves WHERE codi_reserva = p_reserva;</code> i <code>RETURN v_import + iva(v_import);</code>',
          solucio: pre(DL("CREATE FUNCTION total_amb_iva(p_reserva INT) RETURNS DECIMAL(10,2)\nREADS SQL DATA\nBEGIN\n  DECLARE v_import DECIMAL(10,2);\n  SELECT import_final INTO v_import FROM Reserves WHERE codi_reserva = p_reserva;\n  RETURN v_import + iva(v_import);\nEND")),
          fes: F(WB(DL("CREATE FUNCTION total_amb_iva(p_reserva INT) RETURNS DECIMAL(10,2)\nREADS SQL DATA\nBEGIN\n  DECLARE v_import DECIMAL(10,2);\n  SELECT import_final INTO v_import FROM Reserves WHERE codi_reserva = p_reserva;\n  RETURN v_import + iva(v_import);\nEND"))),
          explica: 'Si un dia l\'IVA canvia, només s\'ha de tocar <code>iva</code> i <code>total_amb_iva</code> ja dona el resultat nou. Amb NULL, <code>NULL + iva(NULL)</code> és NULL: el cas de la reserva inexistent es resol sol.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Pots esborrar la funció <code>iva</code> mentre <code>total_amb_iva</code> la fa servir?',
          ops: ['Sí: MySQL no ho impedeix, però total_amb_iva fallarà quan es cridi', 'No: MySQL ho impedeix i dona un error perquè una altra funció en depèn', 'Sí, i total_amb_iva passa a calcular l\'IVA amb el 0 %', 'No, fins que no esborris primer total_amb_iva'],
          pista: 'MySQL no guarda les dependències entre rutines.',
          explica: 'Les rutines es comproven en executar-se, no en crear-se. Si esborres <code>iva</code>, la propera crida a <code>total_amb_iva</code> donarà <i>FUNCTION cadena.iva does not exist</i> (error 1305). Per això, abans d\'esborrar una funció, cal mirar qui la fa servir.' }
      ] },
    /* 29 */
    { id: 'f29', titol: 'Funcions dins d\'un procediment', icona: '🧾', xp: 80, resum: 'Un procediment que fa servir funcions per als càlculs.',
      intro: 'El programa de factures crida un procediment que ha de tornar tres valors: la base, l\'IVA i el total.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f29', [SI(F_IVA)]); lab.refresca(); },
          enunciat: 'Crea el procediment <code>factura(IN p_reserva INT, OUT p_base DECIMAL(10,2), OUT p_iva DECIMAL(10,2), OUT p_total DECIMAL(10,2))</code>: la base és l\'<code>import_final</code>, l\'IVA el calcula la funció <code>iva</code> i el total és la suma. Si la reserva no existeix, <code>SIGNAL SQLSTATE \'45000\'</code> amb <code>La reserva no existeix</code>.',
          comprova(st) {
            const P = proc(st, 'factura');
            if (!P) return buit('Encara no existeix el procediment factura.');
            if (P.params.map(p => p.mode).join(',') !== 'IN,OUT,OUT,OUT') return ko('factura ha de tenir un paràmetre IN i tres OUT.');
            if (!/\biva\s*\(/i.test(sensComentaris(P.cos))) return ko('Calcula l\'IVA amb la funció iva.');
            return prova(st, ['CALL factura(4088, @b, @i, @t)', 'SELECT @b, @i, @t', 'CALL factura(1, @b, @i, @t)'], ([c, s, e]) => {
              if (c.err) return ko('CALL factura(4088, …) falla: ' + msgErr(c.err));
              const [b, i, t] = fila(s);
              if (!nombres(b, 1041.6) || !nombres(i, 104.16) || !nombres(t, 1145.76)) return ko('Per a la reserva 4088 ha de tornar 1041.60, 104.16 i 1145.76, i torna ' + [b, i, t].map(vs).join(', ') + '.');
              if (!errEsperat(e, 1644, 'La reserva no existeix')) return ko('Amb una reserva que no existeix ha de donar ERROR 1644 «La reserva no existeix»' + (e.err ? ' i dona ' + msgErr(e.err) : ' i no dona cap error') + '.');
              return true;
            });
          },
          pista: '<code>SELECT import_final INTO p_base …;</code> Si <code>p_base IS NULL</code>, SIGNAL. Després <code>SET p_iva = iva(p_base); SET p_total = p_base + p_iva;</code>',
          solucio: pre("DELIMITER //\nCREATE PROCEDURE factura(IN p_reserva INT, OUT p_base DECIMAL(10,2),\n                         OUT p_iva DECIMAL(10,2), OUT p_total DECIMAL(10,2))\nBEGIN\n  SET p_base = NULL;\n  SELECT import_final INTO p_base FROM Reserves WHERE codi_reserva = p_reserva;\n  IF p_base IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva no existeix';\n  END IF;\n  SET p_iva = iva(p_base);\n  SET p_total = p_base + p_iva;\nEND //\nDELIMITER ;\n\nCALL factura(4088, @base, @iva, @total);\nSELECT @base, @iva, @total;"),
          fes: F(WB("DELIMITER //\nCREATE PROCEDURE factura(IN p_reserva INT, OUT p_base DECIMAL(10,2),\n                         OUT p_iva DECIMAL(10,2), OUT p_total DECIMAL(10,2))\nBEGIN\n  SET p_base = NULL;\n  SELECT import_final INTO p_base FROM Reserves WHERE codi_reserva = p_reserva;\n  IF p_base IS NULL THEN\n    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La reserva no existeix';\n  END IF;\n  SET p_iva = iva(p_base);\n  SET p_total = p_base + p_iva;\nEND //\nDELIMITER ;"), WB('CALL factura(4088, @base, @iva, @total);\nSELECT @base, @iva, @total;')),
          explica: 'El procediment torna tres valors (una funció només en pot tornar un) i delega el càlcul de l\'IVA a la funció. La mateixa regla serveix per a la factura, per als informes i per a la vista de comptabilitat: una regla, un lloc.' }
      ] },
    /* 30 */
    { id: 'f30', titol: 'Funcions dins d\'un trigger', icona: '⚙', xp: 80, resum: 'Un trigger BEFORE que fa servir una funció per omplir una columna.',
      intro: 'A <code>Reserves_Serveis</code>, l\'<code>import_total</code> de cada línia s\'ha de calcular sempre igual, s\'insereixi des d\'on s\'insereixi.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>import_linia(p_quantitat INT, p_preu DECIMAL(8,2))</code> que retorni un <code>DECIMAL(8,2)</code> amb quantitat × preu (si la quantitat és NULL, compta 1). Després crea els triggers <code>rs_bi</code> (BEFORE INSERT) i <code>rs_bu</code> (BEFORE UPDATE) a <code>Reserves_Serveis</code> que posin <code>NEW.import_total</code> amb la funció.',
          comprova(st) {
            const e = exigeix(st, 'import_linia', 2, 'decimal\\(8,2\\)'); if (e) return e;
            const r = casos(st, [['import_linia(3, 25)', '75.00'], ['import_linia(NULL, 16)', '16.00'], ['import_linia(2, NULL)', null]]); if (r !== true) return r;
            const tr = db0(st).triggers || [];
            const bi = tr.find(x => low(x.nom) === 'rs_bi'), bu = tr.find(x => low(x.nom) === 'rs_bu');
            if (!bi || !bu) return buit('La funció és correcta. Falten els triggers rs_bi i rs_bu.');
            if (bi.moment !== 'BEFORE' || bi.event !== 'INSERT' || bu.moment !== 'BEFORE' || bu.event !== 'UPDATE') return ko('rs_bi ha de ser BEFORE INSERT i rs_bu, BEFORE UPDATE.');
            if (!/\bimport_linia\s*\(/i.test(bi.cos) || !/\bimport_linia\s*\(/i.test(bu.cos)) return ko('Els triggers han de fer servir la funció import_linia.');
            return prova(st, ['INSERT INTO Reserves_Serveis (codi_reserva, codi_servei, quantitat, preu_unitari, import_total) VALUES (5291, 22, 3, 25.00, 1)', 'SELECT import_total FROM Reserves_Serveis WHERE codi_reserva = 5291 AND codi_servei = 22', 'UPDATE Reserves_Serveis SET quantitat = 4 WHERE codi_reserva = 5291 AND codi_servei = 22', 'SELECT import_total FROM Reserves_Serveis WHERE codi_reserva = 5291 AND codi_servei = 22'], r => {
              if (r[0].err) return ko('Inserir una línia falla: ' + msgErr(r[0].err));
              if (!nombres(fila(r[1])[0], 75)) return ko('Una línia de 3 × 25.00 s\'ha de desar amb import_total 75.00 (encara que l\'INSERT digui 1) i té ' + vs(fila(r[1])[0]) + '.');
              if (!nombres(fila(r[3])[0], 100)) return ko('Si la quantitat passa a 4, l\'import ha de passar a 100.00 i és ' + vs(fila(r[3])[0]) + '.');
              return true;
            });
          },
          pista: '<code>RETURN COALESCE(p_quantitat, 1) * p_preu;</code> i, als triggers, <code>SET NEW.import_total = import_linia(NEW.quantitat, NEW.preu_unitari);</code>',
          solucio: pre("CREATE FUNCTION import_linia(p_quantitat INT, p_preu DECIMAL(8,2)) RETURNS DECIMAL(8,2)\nDETERMINISTIC NO SQL\nRETURN COALESCE(p_quantitat, 1) * p_preu;\n\nCREATE TRIGGER rs_bi BEFORE INSERT ON Reserves_Serveis FOR EACH ROW\n  SET NEW.import_total = import_linia(NEW.quantitat, NEW.preu_unitari);\nCREATE TRIGGER rs_bu BEFORE UPDATE ON Reserves_Serveis FOR EACH ROW\n  SET NEW.import_total = import_linia(NEW.quantitat, NEW.preu_unitari);"),
          fes: F(WB("CREATE FUNCTION import_linia(p_quantitat INT, p_preu DECIMAL(8,2)) RETURNS DECIMAL(8,2)\nDETERMINISTIC NO SQL\nRETURN COALESCE(p_quantitat, 1) * p_preu;\nCREATE TRIGGER rs_bi BEFORE INSERT ON Reserves_Serveis FOR EACH ROW\n  SET NEW.import_total = import_linia(NEW.quantitat, NEW.preu_unitari);\nCREATE TRIGGER rs_bu BEFORE UPDATE ON Reserves_Serveis FOR EACH ROW\n  SET NEW.import_total = import_linia(NEW.quantitat, NEW.preu_unitari);")),
          explica: 'Els dos triggers comparteixen la regla a través de la funció. És el que fa servir la «columna calculada» quan una columna generada no pot cridar funcions pròpies.' }
      ] },
    /* 31 */
    { id: 'f31', titol: 'Una regla, un lloc', icona: '📍', xp: 80, resum: 'Canviar una funció i que tot el que la fa servir s\'actualitzi.',
      intro: 'Direcció canvia la política: el descompte del 10 % per estada llarga s\'aplicarà a partir de 5 nits, no de 7. La regla és a <code>import_estada</code>, que fa servir una vista de pressupostos.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f31', [SI(F_IMPORT_ESTADA), 'CREATE OR REPLACE VIEW v_pressupostos AS SELECT codi_reserva, codi_habitacio, preu_nit, data_entrada, data_sortida, import_estada(preu_nit, data_entrada, data_sortida) AS import_teoric FROM Reserves_Habitacions']); lab.refresca(); },
          enunciat: 'Canvia <code>import_estada</code> perquè el descompte s\'apliqui a partir de 5 nits (la resta igual: NULL si no hi ha nits, arrodoniment a 2 decimals, DETERMINISTIC NO SQL). Comprova que la vista <code>v_pressupostos</code> ja dona els imports nous sense tocar-la.',
          comprova(st) {
            const e = exigeix(st, 'import_estada', 3); if (e) return e;
            const r = casos(st, [["import_estada(100, '2027-01-01', '2027-01-05')", '400.00', 'Quatre nits a 100'], ["import_estada(100, '2027-01-01', '2027-01-06')", '450.00', 'Cinc nits a 100'], ["import_estada(100, '2027-01-01', '2027-01-08')", '630.00', 'Set nits a 100'], ["import_estada(100, '2027-01-06', '2027-01-01')", null, 'Amb les dates al revés']]);
            if (r !== true) return r;
            const v = db0(st).vistes && Object.values(db0(st).vistes).find(x => low(x.nom) === 'v_pressupostos');
            if (!v) return ko('No esborris la vista v_pressupostos: la idea és que no s\'hagi de tocar.');
            if (!consulta(st, /\bv_pressupostos\b/i, x => /^\s*SELECT\b/i.test(x.sql))) return buit('La funció ja està bé. Consulta la vista v_pressupostos per veure els imports nous.');
            return casos(st, [['import_teoric FROM v_pressupostos WHERE codi_reserva = 4088', '856.80', 'La reserva 4088 (7 nits a 136.00) a la vista']]);
          },
          pista: 'Cal <code>DROP FUNCTION import_estada;</code> i tornar-la a crear amb <code>IF v_nits &gt;= 5 THEN</code>. La vista no s\'ha de tocar: <code>SELECT * FROM v_pressupostos WHERE codi_reserva = 4088;</code>',
          solucio: pre('DROP FUNCTION import_estada;\n' + DL(F_IMPORT_ESTADA.replace('v_nits >= 7', 'v_nits >= 5')) + '\n\nSELECT * FROM v_pressupostos WHERE codi_reserva = 4088;'),
          fes: F(WB('DROP FUNCTION import_estada;\n' + DL(F_IMPORT_ESTADA.replace('v_nits >= 7', 'v_nits >= 5'))), WB('SELECT * FROM v_pressupostos WHERE codi_reserva = 4088;')),
          explica: 'La vista crida la funció cada vegada que es consulta: no desa cap resultat. Per això, en canviar la funció, la vista (i qualsevol procediment, trigger o informe que la faci servir) aplica la regla nova sense tocar-la. Això és el que vol dir «una regla, un lloc».' }
      ] },
    /* 32 */
    { id: 'f32', titol: 'Sense recursivitat', icona: '🔂', xp: 85, resum: 'L\'error 1424 i com substituir la recursivitat per un bucle.',
      intro: 'Volem saber quants nivells de supervisors té un empleat per sobre. Algú ho va resoldre amb una funció que es crida a si mateixa.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f32', ['CREATE FUNCTION nivells(p_empleat INT) RETURNS INT READS SQL DATA BEGIN DECLARE v_sup INT; SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = p_empleat; IF v_sup IS NULL THEN RETURN 0; END IF; RETURN 1 + nivells(v_sup); END']); lab.refresca(); },
          enunciat: 'Prova <code>SELECT nivells(30);</code> i <code>SELECT nivells(44);</code>, i mira l\'error de la segona. Torna a escriure <code>nivells(p_empleat INT)</code> amb un bucle (sense que es cridi a si mateixa): ha de comptar quants supervisors hi ha per sobre de l\'empleat (0 si no en té o no existeix).',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /\bnivells\s*\(/i.test(e.sql) && e.err && e.err.codi === 1424)) return buit('Prova primer SELECT nivells(44) amb la versió recursiva i mira l\'error.');
            const e = exigeix(st, 'nivells', 1, 'int'); if (e) return e;
            if (/\bnivells\s*\(/i.test(cos(st, 'nivells'))) return ko('La funció encara es crida a si mateixa. Fes servir un bucle (WHILE, LOOP o REPEAT).');
            return casos(st, [['nivells(44)', 3], ['nivells(40)', 2], ['nivells(31)', 1], ['nivells(30)', 0, 'nivells(30) (el director)'], ['nivells(999)', 0, 'nivells(999) (no existeix)']]);
          },
          pista: 'Una variable amb l\'empleat actual. A cada volta: <code>SET v_sup = NULL; SELECT supervisor_id INTO v_sup …</code>; si és NULL, surt; si no, suma 1 i puja un nivell. Compte: si no poses <code>v_sup</code> a NULL abans del SELECT, quan no troba res conserva el valor anterior.',
          solucio: pre("SELECT nivells(30);\nSELECT nivells(44);\n-- ERROR 1424 (HY000): Recursive stored functions and triggers are not allowed.\n\nDROP FUNCTION nivells;\n" + DL("CREATE FUNCTION nivells(p_empleat INT) RETURNS INT\nREADS SQL DATA\nBEGIN\n  DECLARE v_actual INT DEFAULT p_empleat;\n  DECLARE v_sup INT;\n  DECLARE v_n INT DEFAULT 0;\n  bucle: LOOP\n    SET v_sup = NULL;\n    SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = v_actual;\n    IF v_sup IS NULL THEN\n      LEAVE bucle;\n    END IF;\n    SET v_n = v_n + 1;\n    SET v_actual = v_sup;\n  END LOOP;\n  RETURN v_n;\nEND")),
          fes: F(...TS("SELECT nivells(30);\nSELECT nivells(44);\nDROP FUNCTION nivells;\n" + DL("CREATE FUNCTION nivells(p_empleat INT) RETURNS INT\nREADS SQL DATA\nBEGIN\n  DECLARE v_actual INT DEFAULT p_empleat;\n  DECLARE v_sup INT;\n  DECLARE v_n INT DEFAULT 0;\n  bucle: LOOP\n    SET v_sup = NULL;\n    SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = v_actual;\n    IF v_sup IS NULL THEN\n      LEAVE bucle;\n    END IF;\n    SET v_n = v_n + 1;\n    SET v_actual = v_sup;\n  END LOOP;\n  RETURN v_n;\nEND"))),
          explica: 'Els procediments poden ser recursius (amb <code>max_sp_recursion_depth</code>), però les funcions no, mai: error 1424. Curiosament, <code>nivells(30)</code> funcionava perquè no arribava a cridar-se. Qualsevol recursivitat es pot convertir en un bucle que pugi nivell a nivell.' }
      ] },
    /* 33 */
    { id: 'f33', titol: 'El camí fins a dalt', icona: '🪜', xp: 85, resum: 'Construir un text a cada volta d\'un bucle.',
      intro: 'Recursos humans vol veure la cadena de comandament de cada empleat en una sola columna, per exemple <code>44 &gt; 40 &gt; 31 &gt; 30</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>cami_supervisors(p_empleat INT)</code> que retorni un <code>VARCHAR(255)</code> amb el codi de l\'empleat i, separats per <code> &gt; </code>, els codis de tots els seus supervisors fins a dalt. Si l\'empleat no existeix, <code>NULL</code>.',
          comprova(st) {
            const e = exigeix(st, 'cami_supervisors', 1, 'varchar'); if (e) return e;
            if (/\bcami_supervisors\s*\(/i.test(cos(st, 'cami_supervisors'))) return ko('Una funció no pot ser recursiva: fes servir un bucle.');
            return casos(st, [['cami_supervisors(44)', '44 > 40 > 31 > 30'], ['cami_supervisors(31)', '31 > 30'], ['cami_supervisors(30)', '30', 'cami_supervisors(30) (el director)'], ['cami_supervisors(999)', null, 'cami_supervisors(999) (no existeix)']]);
          },
          pista: 'Comprova primer que existeix (<code>IF NOT EXISTS (SELECT 1 FROM Empleats WHERE …) THEN RETURN NULL;</code>). Comença el text amb el codi i, a cada volta, <code>SET v_cami = CONCAT(v_cami, \' &gt; \', v_sup);</code>',
          solucio: pre(DL("CREATE FUNCTION cami_supervisors(p_empleat INT) RETURNS VARCHAR(255)\nREADS SQL DATA\nBEGIN\n  DECLARE v_cami VARCHAR(255);\n  DECLARE v_sup INT;\n  IF NOT EXISTS (SELECT 1 FROM Empleats WHERE codi_empleat = p_empleat) THEN\n    RETURN NULL;\n  END IF;\n  SET v_cami = p_empleat;\n  SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = p_empleat;\n  WHILE v_sup IS NOT NULL DO\n    SET v_cami = CONCAT(v_cami, ' > ', v_sup);\n    SET p_empleat = v_sup;\n    SET v_sup = NULL;\n    SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = p_empleat;\n  END WHILE;\n  RETURN v_cami;\nEND")),
          fes: F(WB(DL("CREATE FUNCTION cami_supervisors(p_empleat INT) RETURNS VARCHAR(255)\nREADS SQL DATA\nBEGIN\n  DECLARE v_cami VARCHAR(255);\n  DECLARE v_sup INT;\n  IF NOT EXISTS (SELECT 1 FROM Empleats WHERE codi_empleat = p_empleat) THEN\n    RETURN NULL;\n  END IF;\n  SET v_cami = p_empleat;\n  SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = p_empleat;\n  WHILE v_sup IS NOT NULL DO\n    SET v_cami = CONCAT(v_cami, ' > ', v_sup);\n    SET p_empleat = v_sup;\n    SET v_sup = NULL;\n    SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = p_empleat;\n  END WHILE;\n  RETURN v_cami;\nEND"))),
          explica: 'Els paràmetres d\'una funció es comporten com variables locals: es poden modificar (aquí <code>p_empleat</code> va pujant). La comprovació inicial distingeix «no existeix» (NULL) de «no té supervisor» (només el seu codi).' }
      ] },
    /* 34 */
    { id: 'f34', titol: 'Qui mana a dalt de tot', icona: '👑', xp: 90, resum: 'Una funció de jerarquia dins d\'un GROUP BY.',
      intro: 'A la cadena hi ha dues direccions. Volem saber quants empleats depenen, directament o indirectament, de cada director.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>director_de(p_empleat INT)</code> que retorni un <code>INT</code>: el codi del supervisor de dalt de tot de la cadena (l\'empleat mateix si no té supervisor), o <code>NULL</code> si no existeix.',
          comprova(st) {
            const e = exigeix(st, 'director_de', 1, 'int'); if (e) return e;
            if (/\bdirector_de\s*\(/i.test(cos(st, 'director_de'))) return ko('Una funció no pot ser recursiva: fes servir un bucle.');
            return casos(st, [['director_de(44)', 30], ['director_de(31)', 30], ['director_de(30)', 30, 'director_de(30) (ell mateix)'], ['director_de(545)', 545], ['director_de(999)', null, 'director_de(999) (no existeix)']]);
          },
          pista: 'Com <code>cami_supervisors</code>, però sense construir cap text: quan el supervisor és NULL, l\'empleat actual és el de dalt.',
          solucio: pre(DL("CREATE FUNCTION director_de(p_empleat INT) RETURNS INT\nREADS SQL DATA\nBEGIN\n  DECLARE v_sup INT;\n  IF NOT EXISTS (SELECT 1 FROM Empleats WHERE codi_empleat = p_empleat) THEN\n    RETURN NULL;\n  END IF;\n  SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = p_empleat;\n  WHILE v_sup IS NOT NULL DO\n    SET p_empleat = v_sup;\n    SET v_sup = NULL;\n    SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = p_empleat;\n  END WHILE;\n  RETURN p_empleat;\nEND")),
          fes: F(WB(DL("CREATE FUNCTION director_de(p_empleat INT) RETURNS INT\nREADS SQL DATA\nBEGIN\n  DECLARE v_sup INT;\n  IF NOT EXISTS (SELECT 1 FROM Empleats WHERE codi_empleat = p_empleat) THEN\n    RETURN NULL;\n  END IF;\n  SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = p_empleat;\n  WHILE v_sup IS NOT NULL DO\n    SET p_empleat = v_sup;\n    SET v_sup = NULL;\n    SELECT supervisor_id INTO v_sup FROM Empleats WHERE codi_empleat = p_empleat;\n  END WHILE;\n  RETURN p_empleat;\nEND"))),
          explica: 'Aquesta funció resol en poques línies una pregunta que amb un sol SELECT seria difícil (caldria una CTE recursiva, que veuràs més endavant).' },
        { tipus: 'lab',
          enunciat: 'Fes una consulta que mostri, per a cada director (columna <code>director</code>), quants empleats en depenen comptant-lo a ell (<code>empleats</code>), de més a menys.',
          comprova(st) {
            const e = consulta(st, /\bdirector_de\s*\(/i, x => /\bGROUP\s+BY\b/i.test(x.sql) && /\bFROM\s+Empleats\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta a Empleats agrupada per director_de.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            if (r.cols.join(',') !== 'director,empleats') return ko('Les columnes han de ser director i empleats; són ' + r.cols.join(', ') + '.');
            const t = r.rows.map(x => x.join(':')).join(', ');
            if (t !== '545:59, 30:33') return ko('El resultat no quadra: ' + t + '.');
            return true;
          },
          pista: '<code>SELECT director_de(codi_empleat) AS director, COUNT(*) AS empleats FROM Empleats GROUP BY director ORDER BY empleats DESC;</code>',
          solucio: pre('SELECT director_de(codi_empleat) AS director, COUNT(*) AS empleats\nFROM Empleats\nGROUP BY director\nORDER BY empleats DESC;'),
          fes: F(WB('SELECT director_de(codi_empleat) AS director, COUNT(*) AS empleats\nFROM Empleats\nGROUP BY director\nORDER BY empleats DESC;')),
          explica: 'Cada fila d\'Empleats crida la funció, i cada crida fa un SELECT per nivell. Amb 92 empleats no es nota; amb una plantilla de milers, valdria la pena desar el director a una columna i mantenir-la amb triggers.' },
        { tipus: 'number',
          enunciat: 'Quants empleats (comptant el director) depenen del director 30?',
          ok: 33, unitat: 'empleats',
          pista: 'Mira la fila del 30.',
          explica: 'La resta, 59, depenen del director 545.' }
      ] },

    /* ===================== Bloc 6 · Algorismes amb text i dates ===================== */
    /* 35 */
    { id: 'f35', titol: 'Codis amb format', icona: '🏷', xp: 80, resum: 'LPAD i CONCAT per generar codis, amb límits.',
      intro: 'Els codis de reserva tenen el format <code>RES-any-número</code>, amb el número de 6 xifres omplert amb zeros (<code>RES-2027-000042</code>).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>codi_reserva(p_any INT, p_num INT)</code> que retorni un <code>VARCHAR(20)</code> amb el codi. Si el número és NULL, més petit que 1 o no hi cap en 6 xifres, ha de retornar <code>NULL</code>.',
          comprova(st) {
            const e = exigeix(st, 'codi_reserva', 2, 'varchar'); if (e) return e;
            return casos(st, [['codi_reserva(2027, 42)', 'RES-2027-000042'], ['codi_reserva(2026, 2523)', 'RES-2026-002523'], ['codi_reserva(2027, 999999)', 'RES-2027-999999'], ['codi_reserva(2027, 1234567)', null, 'codi_reserva(2027, 1234567) (7 xifres)'], ['codi_reserva(2027, 0)', null], ['codi_reserva(2027, NULL)', null]]);
          },
          pista: 'Compte: <code>LPAD(1234567, 6, \'0\')</code> no dona error, retalla el text i torna <code>123456</code>. Per això cal comprovar el límit abans.',
          solucio: pre(DL("CREATE FUNCTION codi_reserva(p_any INT, p_num INT) RETURNS VARCHAR(20)\nDETERMINISTIC NO SQL\nBEGIN\n  IF p_num IS NULL OR p_num < 1 OR p_num > 999999 THEN\n    RETURN NULL;\n  END IF;\n  RETURN CONCAT('RES-', p_any, '-', LPAD(p_num, 6, '0'));\nEND")),
          fes: F(WB(DL("CREATE FUNCTION codi_reserva(p_any INT, p_num INT) RETURNS VARCHAR(20)\nDETERMINISTIC NO SQL\nBEGIN\n  IF p_num IS NULL OR p_num < 1 OR p_num > 999999 THEN\n    RETURN NULL;\n  END IF;\n  RETURN CONCAT('RES-', p_any, '-', LPAD(p_num, 6, '0'));\nEND"))),
          explica: 'Si el número no hi cap, <code>LPAD</code> el retalla en silenci i dos números diferents podrien donar el mateix codi. Una funció que genera identificadors ha de ser estricta amb els límits.' }
      ] },
    /* 36 */
    { id: 'f36', titol: 'Inicials', icona: '🔠', xp: 80, resum: 'Recórrer un text paraula a paraula amb LOCATE i SUBSTRING.',
      intro: 'Les targetes de les habitacions porten les inicials del client: <i>Maria Garcia Pons</i> → <code>M.G.P.</code>',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>inicials(p_nom VARCHAR(100), p_cognoms VARCHAR(150))</code> que retorni un <code>VARCHAR(20)</code> amb la primera lletra en majúscula de cada paraula del nom i dels cognoms, cada una seguida d\'un punt. Els cognoms poden ser NULL i hi pot haver espais de més.',
          comprova(st) {
            const e = exigeix(st, 'inicials', 2, 'varchar'); if (e) return e;
            return casos(st, [["inicials('Maria', 'Garcia Pons')", 'M.G.P.'], ["inicials('joan', NULL)", 'J.', "inicials('joan', NULL) (minúscules i sense cognoms)"], ["inicials(' Anna ', 'de  la Vall')", 'A.D.L.V.', "inicials(' Anna ', 'de  la Vall') (espais de més)"], ["inicials('Àngel', 'Ortega')", 'À.O.']]);
          },
          pista: 'Ajunta-ho amb <code>TRIM(CONCAT_WS(\' \', p_nom, p_cognoms))</code>. Mentre el text no sigui buit: agafa <code>UPPER(LEFT(v_text, 1))</code>, busca el primer espai amb <code>LOCATE</code> i queda\'t el que hi ha després (amb <code>TRIM</code>, per menjar-te els espais repetits).',
          solucio: pre(DL("CREATE FUNCTION inicials(p_nom VARCHAR(100), p_cognoms VARCHAR(150)) RETURNS VARCHAR(20)\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_text VARCHAR(255) DEFAULT TRIM(CONCAT_WS(' ', p_nom, p_cognoms));\n  DECLARE v_res VARCHAR(20) DEFAULT '';\n  DECLARE v_pos INT;\n  WHILE v_text <> '' DO\n    SET v_res = CONCAT(v_res, UPPER(LEFT(v_text, 1)), '.');\n    SET v_pos = LOCATE(' ', v_text);\n    IF v_pos = 0 THEN\n      SET v_text = '';\n    ELSE\n      SET v_text = TRIM(SUBSTRING(v_text, v_pos + 1));\n    END IF;\n  END WHILE;\n  RETURN v_res;\nEND")),
          fes: F(WB(DL("CREATE FUNCTION inicials(p_nom VARCHAR(100), p_cognoms VARCHAR(150)) RETURNS VARCHAR(20)\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_text VARCHAR(255) DEFAULT TRIM(CONCAT_WS(' ', p_nom, p_cognoms));\n  DECLARE v_res VARCHAR(20) DEFAULT '';\n  DECLARE v_pos INT;\n  WHILE v_text <> '' DO\n    SET v_res = CONCAT(v_res, UPPER(LEFT(v_text, 1)), '.');\n    SET v_pos = LOCATE(' ', v_text);\n    IF v_pos = 0 THEN\n      SET v_text = '';\n    ELSE\n      SET v_text = TRIM(SUBSTRING(v_text, v_pos + 1));\n    END IF;\n  END WHILE;\n  RETURN v_res;\nEND"))),
          explica: 'És el patró de «consumir» un text: a cada volta es tracta la primera paraula i es retalla. <code>CONCAT_WS</code> se salta el NULL dels cognoms i <code>TRIM</code> resol els espais repetits.' }
      ] },
    /* 37 */
    { id: 'f37', titol: 'NIF d\'empresa', icona: '🏢', xp: 85, resum: 'Un algorisme de dígit de control amb un bucle.',
      intro: 'Els NIF d\'empresa (A48469811) tenen una lletra, set xifres i un caràcter de control. El control es calcula: es sumen les xifres de les posicions parells (2a, 4a, 6a); les de les posicions senars (1a, 3a, 5a, 7a) es multipliquen per 2 i se sumen les xifres del resultat (14 → 1 + 4); el control és <code>(10 - suma MOD 10) MOD 10</code>, i al NIF pot aparèixer com a xifra o com la lletra d\'aquella posició dins de <code>JABCDEFGHI</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f37', ["UPDATE Clients SET dni_nif = 'B48853676' WHERE dni_nif = 'B48853675'"]); lab.refresca(); },
          enunciat: 'Crea <code>nif_empresa_valid(p_nif VARCHAR(20))</code> que retorni un <code>BOOLEAN</code>: <code>FALSE</code> si és NULL o no té el format <code>^[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J]$</code>; si en té el format, si el caràcter final coincideix amb el control (com a xifra o com a lletra).',
          comprova(st) {
            const e = exigeix(st, 'nif_empresa_valid', 1, 'tinyint\\(1\\)'); if (e) return e.buit ? e : ko('nif_empresa_valid ha de retornar BOOLEAN.');
            return casos(st, [["nif_empresa_valid('A48469811')", 1], ["nif_empresa_valid('A48469812')", 0, "nif_empresa_valid('A48469812') (control incorrecte)"], ["nif_empresa_valid('B41885625')", 1], ["nif_empresa_valid('Q2826000H')", 1, "nif_empresa_valid('Q2826000H') (control amb lletra)"], ["nif_empresa_valid('Q2826000I')", 0, "nif_empresa_valid('Q2826000I') (lletra de control incorrecta)"], ["nif_empresa_valid('12345678Z')", 0, 'Un DNI'], ['nif_empresa_valid(NULL)', 0]]);
          },
          pista: 'Un bucle de 1 a 7 sobre <code>SUBSTRING(p_nif, v_i + 1, 1)</code>. A les posicions senars: <code>SET v_d = v_d * 2; SET v_d = v_d DIV 10 + v_d % 10;</code>. Al final compara el darrer caràcter, com a text, amb <code>CAST(v_control AS CHAR)</code> i amb <code>SUBSTRING(\'JABCDEFGHI\', v_control + 1, 1)</code>, amb dues comparacions unides per <code>OR</code>.',
          solucio: pre(DL("CREATE FUNCTION nif_empresa_valid(p_nif VARCHAR(20)) RETURNS BOOLEAN\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_suma INT DEFAULT 0;\n  DECLARE v_i INT DEFAULT 1;\n  DECLARE v_d INT;\n  DECLARE v_control INT;\n  IF p_nif IS NULL OR p_nif NOT REGEXP '^[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J]$' THEN\n    RETURN FALSE;\n  END IF;\n  WHILE v_i <= 7 DO\n    SET v_d = SUBSTRING(p_nif, v_i + 1, 1);\n    IF v_i % 2 = 1 THEN\n      SET v_d = v_d * 2;\n      SET v_d = v_d DIV 10 + v_d % 10;\n    END IF;\n    SET v_suma = v_suma + v_d;\n    SET v_i = v_i + 1;\n  END WHILE;\n  SET v_control = (10 - v_suma % 10) % 10;\n  RETURN RIGHT(p_nif, 1) = CAST(v_control AS CHAR)\n      OR RIGHT(p_nif, 1) = SUBSTRING('JABCDEFGHI', v_control + 1, 1);\nEND")),
          fes: F(WB(DL("CREATE FUNCTION nif_empresa_valid(p_nif VARCHAR(20)) RETURNS BOOLEAN\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_suma INT DEFAULT 0;\n  DECLARE v_i INT DEFAULT 1;\n  DECLARE v_d INT;\n  DECLARE v_control INT;\n  IF p_nif IS NULL OR p_nif NOT REGEXP '^[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J]$' THEN\n    RETURN FALSE;\n  END IF;\n  WHILE v_i <= 7 DO\n    SET v_d = SUBSTRING(p_nif, v_i + 1, 1);\n    IF v_i % 2 = 1 THEN\n      SET v_d = v_d * 2;\n      SET v_d = v_d DIV 10 + v_d % 10;\n    END IF;\n    SET v_suma = v_suma + v_d;\n    SET v_i = v_i + 1;\n  END WHILE;\n  SET v_control = (10 - v_suma % 10) % 10;\n  RETURN RIGHT(p_nif, 1) = CAST(v_control AS CHAR)\n      OR RIGHT(p_nif, 1) = SUBSTRING('JABCDEFGHI', v_control + 1, 1);\nEND"))),
          explica: 'Assignar un caràcter (<code>\'4\'</code>) a una variable INT el converteix en nombre. Compte amb el darrer pas: si compares el darrer caràcter amb el número (<code>RIGHT(p_nif, 1) = v_control</code>) i és una lletra, MySQL ha de convertir <code>\'H\'</code> en nombre; en un SELECT seria un avís, però dins d\'una funció, amb el mode estricte, és l\'error 1292 (<i>Truncated incorrect DOUBLE value</i>). Per això el control es converteix en text amb <code>CAST(… AS CHAR)</code>.' },
        { tipus: 'lab',
          enunciat: 'Fes servir la funció per trobar els clients que no són particulars i tenen un NIF no vàlid (codi, nom i NIF).',
          comprova(st) {
            const e = consulta(st, /\bnif_empresa_valid\s*\(/i, x => /\bFROM\s+Clients\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta a Clients amb nif_empresa_valid.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            if (r.rows.length !== 1 || String(r.rows[0][0]) !== '11') return ko('Ha de sortir només el client 11 i en surten ' + r.rows.length + '. Filtra tipus <> \'particular\' i NOT nif_empresa_valid(dni_nif).');
            return true;
          },
          pista: "<code>WHERE tipus &lt;&gt; 'particular' AND NOT nif_empresa_valid(dni_nif)</code>",
          solucio: pre("SELECT codi_client, nom, dni_nif\nFROM Clients\nWHERE tipus <> 'particular' AND NOT nif_empresa_valid(dni_nif);"),
          fes: F(WB("SELECT codi_client, nom, dni_nif\nFROM Clients\nWHERE tipus <> 'particular' AND NOT nif_empresa_valid(dni_nif);")),
          explica: 'El client 11 té el NIF B48853676, però el control correcte és 5. Una xifra canviada en teclejar-lo es detecta gràcies al dígit de control: per a això existeix.' }
      ] },
    /* 38 */
    { id: 'f38', titol: 'IBAN', icona: '🏦', xp: 90, resum: 'Mòdul 97 d\'un número massa gran, xifra a xifra.',
      intro: 'Per validar un IBAN: es treuen els espais, es passen els 4 primers caràcters al final, cada lletra es converteix en un número (A = 10, B = 11… Z = 35) i el número que en surt, dividit per 97, ha de donar residu 1. El número té més de 20 xifres i no hi cap en cap enter: el residu es calcula xifra a xifra, <code>residu = (residu × 10 + xifra) MOD 97</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>iban_valid(p_iban VARCHAR(40))</code> que retorni un <code>BOOLEAN</code>. Ha de treure els espais, acceptar minúscules i retornar <code>FALSE</code> si no té el format <code>^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$</code>.',
          comprova(st) {
            const e = exigeix(st, 'iban_valid', 1, 'tinyint\\(1\\)'); if (e) return e.buit ? e : ko('iban_valid ha de retornar BOOLEAN.');
            return casos(st, [["iban_valid('ES91 2100 0418 4502 0005 1332')", 1], ["iban_valid('ES92 2100 0418 4502 0005 1332')", 0, "iban_valid('ES92 2100 …') (control incorrecte)"], ["iban_valid('es9121000418450200051332')", 1, "iban_valid('es9121…') (minúscules i sense espais)"], ["iban_valid('GB82WEST12345698765432')", 1, "iban_valid('GB82WEST…') (amb lletres al mig)"], ["iban_valid('GB82WEST12345698765433')", 0], ["iban_valid('hola')", 0], ['iban_valid(NULL)', 0]]);
          },
          pista: 'Després de reordenar, recorre el text: si el caràcter és una lletra, <code>v_resta = (v_resta * 100 + ASCII(v_c) - 55) % 97</code> (són dues xifres); si és una xifra, <code>v_resta = (v_resta * 10 + v_c) % 97</code>. Al final, <code>RETURN v_resta = 1;</code>',
          solucio: pre(DL("CREATE FUNCTION iban_valid(p_iban VARCHAR(40)) RETURNS BOOLEAN\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_s VARCHAR(40) DEFAULT UPPER(REPLACE(p_iban, ' ', ''));\n  DECLARE v_c CHAR(1);\n  DECLARE v_i INT DEFAULT 1;\n  DECLARE v_resta INT DEFAULT 0;\n  IF v_s IS NULL OR v_s NOT REGEXP '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' THEN\n    RETURN FALSE;\n  END IF;\n  SET v_s = CONCAT(SUBSTRING(v_s, 5), LEFT(v_s, 4));\n  WHILE v_i <= CHAR_LENGTH(v_s) DO\n    SET v_c = SUBSTRING(v_s, v_i, 1);\n    IF v_c BETWEEN 'A' AND 'Z' THEN\n      SET v_resta = (v_resta * 100 + ASCII(v_c) - 55) % 97;\n    ELSE\n      SET v_resta = (v_resta * 10 + v_c) % 97;\n    END IF;\n    SET v_i = v_i + 1;\n  END WHILE;\n  RETURN v_resta = 1;\nEND")),
          fes: F(WB(DL("CREATE FUNCTION iban_valid(p_iban VARCHAR(40)) RETURNS BOOLEAN\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_s VARCHAR(40) DEFAULT UPPER(REPLACE(p_iban, ' ', ''));\n  DECLARE v_c CHAR(1);\n  DECLARE v_i INT DEFAULT 1;\n  DECLARE v_resta INT DEFAULT 0;\n  IF v_s IS NULL OR v_s NOT REGEXP '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' THEN\n    RETURN FALSE;\n  END IF;\n  SET v_s = CONCAT(SUBSTRING(v_s, 5), LEFT(v_s, 4));\n  WHILE v_i <= CHAR_LENGTH(v_s) DO\n    SET v_c = SUBSTRING(v_s, v_i, 1);\n    IF v_c BETWEEN 'A' AND 'Z' THEN\n      SET v_resta = (v_resta * 100 + ASCII(v_c) - 55) % 97;\n    ELSE\n      SET v_resta = (v_resta * 10 + v_c) % 97;\n    END IF;\n    SET v_i = v_i + 1;\n  END WHILE;\n  RETURN v_resta = 1;\nEND"))),
          explica: 'La propietat que es fa servir: el residu de dividir un número per 97 es pot calcular afegint-hi les xifres d\'una en una. Així no cal mai un número més gran que 97 × 100. És el mateix truc que fas quan divideixes a mà.' }
      ] },
    /* 39 */
    { id: 'f39', titol: 'Dies laborables', icona: '📅', xp: 85, resum: 'Un bucle sobre dates amb INTERVAL i DAYOFWEEK.',
      intro: 'El servei de manteniment només treballa de dilluns a divendres. Per planificar, cal saber quants dies laborables hi ha entre dues dates.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>dies_laborables(p_inici DATE, p_fi DATE)</code> que retorni un <code>INT</code> amb quants dies de dilluns a divendres hi ha des de <code>p_inici</code> (inclòs) fins a <code>p_fi</code> (exclòs). Si alguna data és NULL, <code>NULL</code>; si <code>p_fi</code> no és posterior, 0.',
          comprova(st) {
            const e = exigeix(st, 'dies_laborables', 2, 'int'); if (e) return e;
            return casos(st, [["dies_laborables('2027-01-01', '2027-02-01')", 21, 'Gener de 2027'], ["dies_laborables('2027-01-08', '2027-01-11')", 1, 'De divendres a dilluns'], ["dies_laborables('2027-01-09', '2027-01-11')", 0, 'Un cap de setmana'], ["dies_laborables('2027-01-04', '2027-01-11')", 5, 'Una setmana sencera'], ["dies_laborables('2027-03-05', '2027-03-01')", 0, 'Amb les dates al revés'], ["dies_laborables(NULL, '2027-03-01')", null]]);
          },
          pista: 'Una variable <code>v_dia</code> que comença a <code>p_inici</code>; <code>WHILE v_dia &lt; p_fi DO</code>, si <code>DAYOFWEEK(v_dia) NOT IN (1, 7)</code> suma 1, i <code>SET v_dia = v_dia + INTERVAL 1 DAY;</code>',
          solucio: pre(DL("CREATE FUNCTION dies_laborables(p_inici DATE, p_fi DATE) RETURNS INT\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_dia DATE DEFAULT p_inici;\n  DECLARE v_n INT DEFAULT 0;\n  IF p_inici IS NULL OR p_fi IS NULL THEN\n    RETURN NULL;\n  END IF;\n  WHILE v_dia < p_fi DO\n    IF DAYOFWEEK(v_dia) NOT IN (1, 7) THEN\n      SET v_n = v_n + 1;\n    END IF;\n    SET v_dia = v_dia + INTERVAL 1 DAY;\n  END WHILE;\n  RETURN v_n;\nEND")),
          fes: F(WB(DL("CREATE FUNCTION dies_laborables(p_inici DATE, p_fi DATE) RETURNS INT\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_dia DATE DEFAULT p_inici;\n  DECLARE v_n INT DEFAULT 0;\n  IF p_inici IS NULL OR p_fi IS NULL THEN\n    RETURN NULL;\n  END IF;\n  WHILE v_dia < p_fi DO\n    IF DAYOFWEEK(v_dia) NOT IN (1, 7) THEN\n      SET v_n = v_n + 1;\n    END IF;\n    SET v_dia = v_dia + INTERVAL 1 DAY;\n  END WHILE;\n  RETURN v_n;\nEND"))),
          explica: '<code>DAYOFWEEK</code> compta des de diumenge (1) fins a dissabte (7). Amb les dates al revés el <code>WHILE</code> no fa cap volta i el resultat és 0 sense cap cas especial.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Aquesta funció fa una volta per dia. Què passa si algú la crida per a un interval de 30 anys dins d\'un SELECT de 1.000 files?',
          ops: ['Funciona, però fa uns 11 milions de voltes: es podria calcular per setmanes senceres', 'Dona un error, perquè MySQL no deixa que una funció faci més de 1.000 voltes d\'un bucle', 'MySQL la converteix automàticament en una consulta amb GROUP BY', 'Retorna NULL perquè l\'interval és massa llarg'],
          pista: '30 anys són uns 11.000 dies.',
          explica: 'No hi ha cap límit de voltes, però el cost creix amb la llargada de l\'interval i amb les files. Es podria calcular quantes setmanes senceres hi ha (5 dies cadascuna) i fer el bucle només per als dies que sobren.' }
      ] },
    /* 40 */
    { id: 'f40', titol: 'El dia de la setmana', icona: '🗓', xp: 85, resum: 'ELT i DAYOFWEEK per traduir dates, dins d\'un GROUP BY.',
      intro: 'Recepció vol saber quin dia de la setmana arriben més clients, per organitzar els torns.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>dia_setmana(p_data DATE)</code> que retorni un <code>VARCHAR(10)</code> amb el nom del dia en català i en minúscules (<code>dilluns</code>, <code>dimarts</code>…). Després fes l\'informe: per a cada dia (<code>dia</code>), quantes reserves hi arriben (<code>arribades</code>, segons <code>data_entrada</code>), de més a menys.',
          comprova(st) {
            const e = exigeix(st, 'dia_setmana', 1, 'varchar'); if (e) return e;
            const r = casos(st, [["dia_setmana('2027-01-04')", 'dilluns'], ["dia_setmana('2027-01-06')", 'dimecres'], ["dia_setmana('2027-01-09')", 'dissabte'], ["dia_setmana('2027-01-10')", 'diumenge'], ['dia_setmana(NULL)', null]]); if (r !== true) return r;
            const q2 = consulta(st, /\bdia_setmana\s*\(/i, x => /\bGROUP\s+BY\b/i.test(x.sql) && /\bFROM\s+Reserves\b/i.test(x.sql));
            if (!q2) return buit('La funció és correcta. Ara fes l\'informe d\'arribades per dia.');
            const t = torna(st, q2.sql);
            if (t.err) return ko('La consulta falla: ' + msgErr(t.err));
            if (t.cols.join(',') !== 'dia,arribades') return ko('Les columnes han de ser dia i arribades.');
            if (t.rows.length !== 7 || t.rows[0].join(':') !== 'dimarts:45') return ko('Han de sortir els 7 dies, el primer dimarts amb 45 arribades. Ordena per arribades DESC.');
            return true;
          },
          pista: "<code>RETURN ELT(DAYOFWEEK(p_data), 'diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte');</code> <code>ELT(n, a, b, …)</code> retorna l'element n de la llista.",
          solucio: pre("CREATE FUNCTION dia_setmana(p_data DATE) RETURNS VARCHAR(10)\nDETERMINISTIC NO SQL\nRETURN ELT(DAYOFWEEK(p_data), 'diumenge', 'dilluns', 'dimarts', 'dimecres',\n                              'dijous', 'divendres', 'dissabte');\n\nSELECT dia_setmana(data_entrada) AS dia, COUNT(*) AS arribades\nFROM Reserves\nGROUP BY dia\nORDER BY arribades DESC;"),
          fes: F(WB("CREATE FUNCTION dia_setmana(p_data DATE) RETURNS VARCHAR(10)\nDETERMINISTIC NO SQL\nRETURN ELT(DAYOFWEEK(p_data), 'diumenge', 'dilluns', 'dimarts', 'dimecres',\n                              'dijous', 'divendres', 'dissabte');"), WB('SELECT dia_setmana(data_entrada) AS dia, COUNT(*) AS arribades\nFROM Reserves\nGROUP BY dia\nORDER BY arribades DESC;')),
          explica: '<code>DAYNAME</code> també existeix, però retorna el nom en anglès (o en l\'idioma de <code>lc_time_names</code>). La funció pròpia fa que l\'informe no depengui de la configuració del servidor.' },
        { tipus: 'number',
          enunciat: 'Quantes reserves arriben en dissabte?',
          ok: 15, unitat: 'reserves',
          pista: 'Mira la fila del dissabte.',
          explica: 'El dissabte és el dia amb menys arribades; el dimarts, el que més.' }
      ] },
    /* 41 */
    { id: 'f41', titol: 'Data límit', icona: '⏳', xp: 90, resum: 'Aritmètica de dates amb correccions de cap de setmana.',
      intro: 'Una reserva es pot cancel·lar sense cost fins a 2 dies abans de l\'entrada. Si aquell dia cau en cap de setmana, el límit és el divendres anterior (l\'oficina no obre).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>limit_cancelacio(p_entrada DATE)</code> que retorni un <code>DATE</code>: l\'entrada menys 2 dies; si dona dissabte, un dia abans; si dona diumenge, dos dies abans.',
          comprova(st) {
            const e = exigeix(st, 'limit_cancelacio', 1, 'date'); if (e) return e;
            return casos(st, [["limit_cancelacio('2027-01-13')", '2027-01-11', 'Entrada en dimecres'], ["limit_cancelacio('2027-01-11')", '2027-01-08', 'Entrada en dilluns (−2 és dissabte)'], ["limit_cancelacio('2027-01-12')", '2027-01-08', 'Entrada en dimarts (−2 és diumenge)'], ["limit_cancelacio('2027-01-10')", '2027-01-08', 'Entrada en diumenge'], ["limit_cancelacio('2027-03-01')", '2027-02-26', 'Entrada l\'1 de març']]);
          },
          pista: '<code>DECLARE v_data DATE DEFAULT p_entrada - INTERVAL 2 DAY;</code> i després <code>IF DAYOFWEEK(v_data) = 7 THEN … ELSEIF DAYOFWEEK(v_data) = 1 THEN … END IF;</code>',
          solucio: pre(DL("CREATE FUNCTION limit_cancelacio(p_entrada DATE) RETURNS DATE\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_data DATE DEFAULT p_entrada - INTERVAL 2 DAY;\n  IF DAYOFWEEK(v_data) = 7 THEN\n    SET v_data = v_data - INTERVAL 1 DAY;\n  ELSEIF DAYOFWEEK(v_data) = 1 THEN\n    SET v_data = v_data - INTERVAL 2 DAY;\n  END IF;\n  RETURN v_data;\nEND")),
          fes: F(WB(DL("CREATE FUNCTION limit_cancelacio(p_entrada DATE) RETURNS DATE\nDETERMINISTIC NO SQL\nBEGIN\n  DECLARE v_data DATE DEFAULT p_entrada - INTERVAL 2 DAY;\n  IF DAYOFWEEK(v_data) = 7 THEN\n    SET v_data = v_data - INTERVAL 1 DAY;\n  ELSEIF DAYOFWEEK(v_data) = 1 THEN\n    SET v_data = v_data - INTERVAL 2 DAY;\n  END IF;\n  RETURN v_data;\nEND"))),
          explica: '<code>INTERVAL</code> sap travessar mesos i anys (de l\'1 de març a febrer), cosa que seria molt difícil de fer bé a mà. Una funció que retorna <code>DATE</code> es pot fer servir després en comparacions i en <code>DATEDIFF</code>.' }
      ] },
    /* 42 */
    { id: 'f42', titol: 'Telèfons nets', icona: '☎', xp: 90, resum: 'REGEXP_REPLACE per normalitzar textos.',
      intro: 'Els telèfons dels clients s\'han escrit de moltes maneres: amb espais, guions o punts. Per comparar-los, cal una forma neta: només el <code>+</code> i les xifres.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>telefon_net(p_tel VARCHAR(30))</code> que retorni un <code>VARCHAR(30)</code> amb el telèfon sense cap caràcter que no sigui una xifra o el signe <code>+</code>. Després compta quants clients tenen un telèfon net que <b>no</b> comença per <code>+34</code>.',
          comprova(st) {
            const e = exigeix(st, 'telefon_net', 1, 'varchar'); if (e) return e;
            const r = casos(st, [["telefon_net('+34 910 328 390')", '+34910328390'], ["telefon_net('971-12.34 56')", '971123456'], ["telefon_net('+44 (0) 7179 252589')", '+4407179252589'], ['telefon_net(NULL)', null]]); if (r !== true) return r;
            const q2 = consulta(st, /\btelefon_net\s*\(/i, x => /\bFROM\s+Clients\b/i.test(x.sql) && /\bCOUNT\s*\(/i.test(x.sql));
            if (!q2) return buit('La funció és correcta. Ara compta els clients amb un telèfon que no comença per +34.');
            const t = torna(st, q2.sql);
            if (t.err) return ko('La consulta falla: ' + msgErr(t.err));
            if (String(fila(t)[0]) !== '91') return ko('Han de ser 91 clients i el recompte dona ' + fila(t)[0] + '. Fes servir telefon_net(telefon) NOT LIKE \'+34%\'.');
            return true;
          },
          pista: "<code>RETURN REGEXP_REPLACE(p_tel, '[^0-9+]', '');</code> i <code>SELECT COUNT(*) FROM Clients WHERE telefon_net(telefon) NOT LIKE '+34%';</code>",
          solucio: pre("CREATE FUNCTION telefon_net(p_tel VARCHAR(30)) RETURNS VARCHAR(30)\nDETERMINISTIC NO SQL\nRETURN REGEXP_REPLACE(p_tel, '[^0-9+]', '');\n\nSELECT COUNT(*) FROM Clients WHERE telefon_net(telefon) NOT LIKE '+34%';"),
          fes: F(WB("CREATE FUNCTION telefon_net(p_tel VARCHAR(30)) RETURNS VARCHAR(30)\nDETERMINISTIC NO SQL\nRETURN REGEXP_REPLACE(p_tel, '[^0-9+]', '');"), WB("SELECT COUNT(*) FROM Clients WHERE telefon_net(telefon) NOT LIKE '+34%';")),
          explica: '<code>[^0-9+]</code> vol dir «qualsevol caràcter que no sigui una xifra ni un +». Una funció d\'una línia, però que ningú haurà de tornar a pensar: la mateixa expressió regular a tot arreu.' }
      ] },

    /* ===================== Bloc 7 · Rendiment i alternatives ===================== */
    /* 43 */
    { id: 'f43', titol: 'Comptar les crides', icona: '🔢', xp: 90, resum: 'Una variable de sessió per veure quantes vegades s\'executa una funció.',
      intro: 'Volem veure amb els nostres ulls quantes vegades MySQL crida una funció dins d\'una consulta.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>estades_compta(p_client INT)</code>, igual que <code>nombre_estades</code> (reserves en <code>check_out</code>) però que, abans de retornar, sumi 1 a la variable de sessió <code>@crides</code>. Després, al client mysql: <code>SET @crides = 0;</code>, una consulta que mostri el codi i <code>estades_compta(codi_client)</code> dels clients de Portugal i <code>SELECT @crides;</code>',
          comprova(st) {
            const e = exigeix(st, 'estades_compta', 1, 'int'); if (e) return e;
            const r = prova(st, ['SET @crides = 0', 'SELECT estades_compta(96)', 'SELECT estades_compta(1156)', 'SELECT @crides'], ([, a, b, c]) => {
              if (a.err) return ko('estades_compta(96) falla: ' + msgErr(a.err));
              if (String(fila(a)[0]) !== '1' || String(fila(b)[0]) !== '2') return ko('estades_compta ha de retornar el mateix que nombre_estades (1 per al client 96 i 2 per al 1156).');
              if (String(fila(c)[0]) !== '2') return ko('Després de dues crides, @crides hauria de valer 2 i val ' + vs(fila(c)[0]) + '. Afegeix SET @crides = @crides + 1;');
              return true;
            });
            if (r !== true) return r;
            if (!consulta(st, /\bestades_compta\s*\(/i, x => /\bFROM\s+Clients\b/i.test(x.sql) && /Portugal/i.test(x.sql))) return buit('La funció és correcta. Fes ara la consulta dels clients de Portugal.');
            if (!sqlFet(st, /^\s*SELECT\s+@crides\b/i, x => !x.err)) return buit('Mira quantes crides s\'han fet amb SELECT @crides.');
            return true;
          },
          pista: 'Dins del bloc: <code>SET @crides = @crides + 1;</code> i <code>RETURN (SELECT COUNT(*) …);</code>. Les variables amb @ són de la sessió: la funció i tu les veieu igual.',
          solucio: pre("DELIMITER //\nCREATE FUNCTION estades_compta(p_client INT) RETURNS INT\nREADS SQL DATA\nBEGIN\n  SET @crides = @crides + 1;\n  RETURN (SELECT COUNT(*) FROM Reserves\n          WHERE codi_client = p_client AND estat = 'check_out');\nEND //\nDELIMITER ;\n\nSET @crides = 0;\nSELECT codi_client, estades_compta(codi_client) AS estades\nFROM Clients WHERE pais = 'Portugal';\nSELECT @crides;"),
          fes: F(...TS("DELIMITER //\nCREATE FUNCTION estades_compta(p_client INT) RETURNS INT\nREADS SQL DATA\nBEGIN\n  SET @crides = @crides + 1;\n  RETURN (SELECT COUNT(*) FROM Reserves\n          WHERE codi_client = p_client AND estat = 'check_out');\nEND //\nDELIMITER ;\nSET @crides = 0;\nSELECT codi_client, estades_compta(codi_client) AS estades FROM Clients WHERE pais = 'Portugal';\nSELECT @crides;")),
          explica: 'Una crida per fila del resultat, i cada crida fa una consulta a Reserves. Amb 9 clients no és res; si fossin tots els clients d\'una cadena gran, serien milers de consultes petites.' },
        { tipus: 'number',
          enunciat: 'Quant val <code>@crides</code> després de la consulta?',
          ok: 9, unitat: 'crides',
          pista: 'Una per cada client de Portugal.',
          explica: 'Hi ha 9 clients de Portugal i la funció s\'ha cridat una vegada per a cadascun.' }
      ] },
    /* 44 */
    { id: 'f44', titol: 'El mateix amb un JOIN', icona: '🔗', xp: 95, resum: 'Substituir una funció que consulta per fila per una consulta agregada.',
      intro: 'L\'informe dels clients amb més estades crida <code>nombre_estades</code> per a cada client. Es pot obtenir el mateix en una sola passada.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f44', [SI(F_ESTADES)]); lab.refresca(); },
          enunciat: 'Sense fer servir cap funció pròpia, obtén el codi i les estades acabades (<code>estades</code>) dels 5 clients amb més estades, de més a menys i per codi: un <code>LEFT JOIN</code> de Clients amb Reserves i un <code>GROUP BY</code>.',
          comprova(st) {
            const e = consulta(st, /\bJOIN\b/i, x => /\bGROUP\s+BY\b/i.test(x.sql) && /\bClients\b/i.test(x.sql) && /\bReserves\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta amb JOIN i GROUP BY.');
            if (/\bnombre_estades\s*\(|\bestades_compta\s*\(/i.test(e.sql)) return ko('Ara la idea és no cridar cap funció: el recompte el fa el GROUP BY.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            const k = r.cols.indexOf('estades');
            if (k < 0) return ko('Anomena estades la columna del recompte.');
            const t = r.rows.map(x => x[0] + ':' + x[k]).join(', ');
            if (t !== '1156:2, 11:1, 41:1, 46:1, 58:1') return ko('El resultat ha de ser el mateix que amb la funció (1156:2, 11:1, 41:1, 46:1, 58:1) i és ' + t + '. Posa la condició de l\'estat a l\'ON i compta r.codi_reserva.');
            const tot = torna(st, e.sql.replace(/\s*;?\s*$/, '').replace(/\bLIMIT\s+\d+(\s*,\s*\d+)?$/i, ''));
            if (!tot.err && tot.rows.length !== 196) return ko('Els 5 primers quadren, però sense el LIMIT la consulta hauria de tornar tots els clients (196), també els que no tenen cap estada (amb 0), i en torna ' + tot.rows.length + '. La condició de l\'estat ha d\'anar a l\'ON, no al WHERE.');
            return true;
          },
          pista: "<code>FROM Clients c LEFT JOIN Reserves r ON r.codi_client = c.codi_client AND r.estat = 'check_out' GROUP BY c.codi_client ORDER BY estades DESC, c.codi_client LIMIT 5</code>, amb <code>COUNT(r.codi_reserva) AS estades</code>.",
          solucio: pre("SELECT c.codi_client, COUNT(r.codi_reserva) AS estades\nFROM Clients c\nLEFT JOIN Reserves r ON r.codi_client = c.codi_client AND r.estat = 'check_out'\nGROUP BY c.codi_client\nORDER BY estades DESC, c.codi_client\nLIMIT 5;"),
          fes: F(WB("SELECT c.codi_client, COUNT(r.codi_reserva) AS estades\nFROM Clients c\nLEFT JOIN Reserves r ON r.codi_client = c.codi_client AND r.estat = 'check_out'\nGROUP BY c.codi_client\nORDER BY estades DESC, c.codi_client\nLIMIT 5;")),
          explica: 'Una consulta, en lloc de 197 (la principal i una per client). En un servidor real, la versió amb JOIN pot ser moltes vegades més ràpida. Compte amb dos detalls: amb <code>LEFT JOIN</code> surten també els clients sense estades, i la condició de l\'estat ha d\'anar a l\'<code>ON</code> (al <code>WHERE</code>, els esborraria).' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què <code>COUNT(r.codi_reserva)</code> i no <code>COUNT(*)</code>?',
          ops: ['Un client sense estades té una fila amb NULL, i COUNT(*) la comptaria com a 1', 'Perquè COUNT(*) no es pot combinar amb un LEFT JOIN ni amb cap altre tipus de JOIN', 'Perquè COUNT(*) compta les columnes i no les files', 'No hi ha cap diferència en aquesta consulta'],
          pista: 'Què posa el LEFT JOIN a les columnes de Reserves quan no troba res?',
          explica: '<code>COUNT(columna)</code> no compta els NULL. Els clients sense estades tindrien 1 amb <code>COUNT(*)</code> i 0 amb <code>COUNT(r.codi_reserva)</code>, que és el correcte.' }
      ] },
    /* 45 */
    { id: 'f45', titol: 'Funcions al WHERE', icona: '🗝', xp: 95, resum: 'Una funció sobre una columna indexada impedeix fer servir l\'índex.',
      intro: 'L\'índex de <code>data_entrada</code> permet trobar ràpidament les reserves d\'un període. Però només si la consulta deixa la columna «neta».',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 3,
          enunciat: 'Quina d\'aquestes condicions permet que MySQL faci servir un índex sobre <code>data_entrada</code>?',
          ops: ["data_entrada >= '2027-01-01' AND data_entrada < '2028-01-01'", 'YEAR(data_entrada) = 2027', 'temporada(data_entrada) = \'baixa\'', "DATE_FORMAT(data_entrada, '%Y') = '2027' AND MONTH(data_entrada) >= 1"],
          pista: 'L\'índex està ordenat per data_entrada, no pel resultat d\'una funció.',
          explica: 'Si la columna queda dins d\'una funció, MySQL ha de calcular la funció per a cada fila (recorre tota la taula). Si la condició compara la columna tal qual amb un interval, pot anar directament al tros de l\'índex que interessa.' },
        { tipus: 'lab',
          enunciat: 'Compta les reserves que entren l\'any 2027 <b>sense aplicar cap funció a <code>data_entrada</code></b> al <code>WHERE</code>.',
          comprova(st) {
            const e = consulta(st, /\bCOUNT\s*\(/i, x => /\bFROM\s+Reserves\b/i.test(x.sql) && /\bWHERE\b[\s\S]*\bdata_entrada\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet el recompte de Reserves amb una condició sobre data_entrada.');
            if (/\w+\s*\(\s*data_entrada\b/i.test(e.sql.slice(e.sql.search(/\bWHERE\b/i)))) return ko('Al WHERE, data_entrada està dins d\'una funció. Compara-la directament amb dues dates.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            if (String(fila(r)[0]) !== '98') return ko('Han de ser 98 reserves i en dona ' + fila(r)[0] + '. Compte amb els límits: >= \'2027-01-01\' i < \'2028-01-01\'.');
            return true;
          },
          pista: "<code>WHERE data_entrada &gt;= '2027-01-01' AND data_entrada &lt; '2028-01-01'</code>",
          solucio: pre("SELECT COUNT(*)\nFROM Reserves\nWHERE data_entrada >= '2027-01-01' AND data_entrada < '2028-01-01';"),
          fes: F(WB("SELECT COUNT(*)\nFROM Reserves\nWHERE data_entrada >= '2027-01-01' AND data_entrada < '2028-01-01';")),
          explica: 'Amb <code>&lt; \'2028-01-01\'</code> el límit superior funciona igual si la columna fos un <code>DATETIME</code> (amb <code>BETWEEN … AND \'2027-12-31\'</code> es perdrien les hores del darrer dia). A MySQL real, <code>EXPLAIN</code> mostraria <code>type = range</code> en lloc de <code>ALL</code>.' }
      ] },
    /* 46 */
    { id: 'f46', titol: 'HAVING en lloc d\'una funció', icona: '📊', xp: 95, resum: 'Una funció agregada per hotel substituïda per GROUP BY i HAVING.',
      intro: 'L\'informe d\'hotels amb molts ingressos fa servir <code>WHERE ingressos_hotel(codi_hotel) &gt; 10000</code>, i la funció suma les reserves de l\'hotel. Funciona, però per a cada hotel fa una consulta.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f46', ["CREATE FUNCTION ingressos_hotel(p_hotel INT) RETURNS DECIMAL(12,2) READS SQL DATA RETURN (SELECT COALESCE(SUM(import_final), 0) FROM Reserves WHERE codi_hotel = p_hotel AND estat <> 'cancelada')"]); lab.refresca(); },
          enunciat: 'Prova <code>SELECT nom, ingressos_hotel(codi_hotel) AS ingressos FROM Hotels WHERE ingressos_hotel(codi_hotel) &gt; 10000 ORDER BY ingressos DESC;</code>. Després escriu una consulta equivalent <b>sense la funció</b>, amb <code>JOIN</code>, <code>GROUP BY</code> i <code>HAVING</code>, amb les mateixes columnes i el mateix ordre.',
          comprova(st) {
            if (!consulta(st, /\bingressos_hotel\s*\(/i)) return buit('Prova primer la consulta amb la funció ingressos_hotel.');
            const e = consulta(st, /\bHAVING\b/i, x => /\bGROUP\s+BY\b/i.test(x.sql) && /\bJOIN\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la versió amb JOIN, GROUP BY i HAVING.');
            if (/\bingressos_hotel\s*\(/i.test(e.sql)) return ko('La versió nova no ha de cridar ingressos_hotel.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            const esp = torna(st, 'SELECT nom, ingressos_hotel(codi_hotel) AS ingressos FROM Hotels WHERE ingressos_hotel(codi_hotel) > 10000 ORDER BY ingressos DESC');
            if (r.cols.join(',') !== 'nom,ingressos') return ko('Les columnes han de ser nom i ingressos; són ' + r.cols.join(', ') + '.');
            const a = r.rows.map(x => x.join(':')).join(', '), b = esp.rows.map(x => x.join(':')).join(', ');
            if (a !== b) return ko('El resultat no coincideix amb el de la funció (' + esp.rows.length + ' hotels). Recorda excloure les reserves cancel·lades a l\'ON o al WHERE.');
            return true;
          },
          pista: "<code>SELECT h.nom, SUM(r.import_final) AS ingressos FROM Hotels h JOIN Reserves r ON r.codi_hotel = h.codi_hotel AND r.estat &lt;&gt; 'cancelada' GROUP BY h.codi_hotel, h.nom HAVING ingressos &gt; 10000 ORDER BY ingressos DESC;</code>",
          solucio: pre("SELECT nom, ingressos_hotel(codi_hotel) AS ingressos\nFROM Hotels\nWHERE ingressos_hotel(codi_hotel) > 10000\nORDER BY ingressos DESC;\n\nSELECT h.nom, SUM(r.import_final) AS ingressos\nFROM Hotels h\nJOIN Reserves r ON r.codi_hotel = h.codi_hotel AND r.estat <> 'cancelada'\nGROUP BY h.codi_hotel, h.nom\nHAVING ingressos > 10000\nORDER BY ingressos DESC;"),
          fes: F(WB('SELECT nom, ingressos_hotel(codi_hotel) AS ingressos\nFROM Hotels\nWHERE ingressos_hotel(codi_hotel) > 10000\nORDER BY ingressos DESC;'), WB("SELECT h.nom, SUM(r.import_final) AS ingressos\nFROM Hotels h\nJOIN Reserves r ON r.codi_hotel = h.codi_hotel AND r.estat <> 'cancelada'\nGROUP BY h.codi_hotel, h.nom\nHAVING ingressos > 10000\nORDER BY ingressos DESC;")),
          explica: 'Fixa\'t que la versió amb funció la crida dues vegades per hotel (al WHERE i a la llista de columnes). La versió amb <code>GROUP BY</code> recorre Reserves una sola vegada. Declarar la funció DETERMINISTIC no ho arreglaria: seria mentir, perquè depèn de dades que canvien.' }
      ] },
    /* 47 */
    { id: 'f47', titol: 'Una vista en lloc d\'una funció', icona: '🪞', xp: 95, resum: 'Quan el resultat és una llista, una vista agregada és millor eina.',
      intro: 'Diversos informes necessiten les estades de cada client. En lloc de cridar <code>nombre_estades</code> a cada informe, podem tenir-les en una vista i fer-ne JOIN.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea la vista <code>v_estades_client</code> amb les columnes <code>codi_client</code> i <code>estades</code> (reserves en <code>check_out</code>), per a <b>tots</b> els clients (amb 0 si no en tenen). Després fes-la servir en un JOIN amb Clients per llistar el nom dels clients amb 2 estades o més.',
          comprova(st) {
            const v = db0(st).vistes && Object.values(db0(st).vistes).find(x => low(x.nom) === 'v_estades_client');
            if (!v) return buit('Encara no existeix la vista v_estades_client.');
            const r = prova(st, ['SELECT COUNT(*), SUM(estades) FROM v_estades_client', 'SELECT estades FROM v_estades_client WHERE codi_client = 1156', 'SELECT estades FROM v_estades_client WHERE codi_client = 6', 'SELECT * FROM v_estades_client LIMIT 1'], ([a, b, c, d]) => {
              if (a.err) return ko('La vista falla: ' + msgErr(a.err));
              if (d.cols.join(',') !== 'codi_client,estades') return ko('Les columnes han de ser codi_client i estades.');
              if (+fila(a)[0] !== 196) return ko('Hi han de sortir tots els clients (196) i n\'hi surten ' + fila(a)[0] + ': fes servir LEFT JOIN.');
              if (+fila(a)[1] !== 34) return ko('La suma de les estades hauria de ser 34 (les reserves en check_out) i és ' + fila(a)[1] + '.');
              if (String(fila(b)[0]) !== '2' || String(fila(c)[0]) !== '0') return ko('El client 1156 ha de tenir 2 estades i el 6, 0.');
              return true;
            });
            if (r !== true) return r;
            if (!consulta(st, /\bv_estades_client\b/i, x => /\bJOIN\b/i.test(x.sql))) return buit('La vista és correcta. Ara fes-la servir amb un JOIN a Clients.');
            return true;
          },
          pista: "<code>CREATE VIEW v_estades_client AS SELECT c.codi_client, COUNT(r.codi_reserva) AS estades FROM Clients c LEFT JOIN Reserves r ON r.codi_client = c.codi_client AND r.estat = 'check_out' GROUP BY c.codi_client;</code>",
          solucio: pre("CREATE VIEW v_estades_client AS\nSELECT c.codi_client, COUNT(r.codi_reserva) AS estades\nFROM Clients c\nLEFT JOIN Reserves r ON r.codi_client = c.codi_client AND r.estat = 'check_out'\nGROUP BY c.codi_client;\n\nSELECT c.nom, v.estades\nFROM Clients c JOIN v_estades_client v ON v.codi_client = c.codi_client\nWHERE v.estades >= 2;"),
          fes: F(WB("CREATE VIEW v_estades_client AS\nSELECT c.codi_client, COUNT(r.codi_reserva) AS estades\nFROM Clients c\nLEFT JOIN Reserves r ON r.codi_client = c.codi_client AND r.estat = 'check_out'\nGROUP BY c.codi_client;"), WB('SELECT c.nom, v.estades\nFROM Clients c JOIN v_estades_client v ON v.codi_client = c.codi_client\nWHERE v.estades >= 2;')),
          explica: 'La funció és bona per a un valor solt (<code>SELECT nombre_estades(96)</code>); la vista, per a llistes i informes. Totes dues tenen la regla en un sol lloc.' },
        { tipus: 'match',
          enunciat: 'Quina eina és la més adequada per a cada necessitat?',
          elements: ['El preu amb IVA d\'un import, dins de moltes consultes', 'Cancel·lar una reserva i alliberar-ne les habitacions, tot o res', 'La llista d\'estades de tots els clients per a diversos informes', 'Omplir una columna calculada amb una funció pròpia', 'Tornar la base, l\'IVA i el total d\'una factura'],
          opcions: ['Una funció DETERMINISTIC', 'Un procediment amb una transacció', 'Una vista amb GROUP BY', 'Un trigger BEFORE INSERT i BEFORE UPDATE', 'Un procediment amb paràmetres OUT', 'Una columna generada amb la funció'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Una funció torna un sol valor i no pot fer transaccions.',
          explica: 'Una columna generada no pot cridar funcions pròpies (error 3763): el trigger és l\'alternativa.' }
      ] },

    /* ===================== Bloc 8 · Reptes ===================== */
    /* 48 */
    { id: 'f48', titol: 'Línia de factura', icona: '🧾', xp: 120, resum: 'Una funció que llegeix, en fa servir una altra i dona format a un text.',
      intro: 'El correu de confirmació porta una línia de resum de cada reserva. Fins ara la feia el programa; la volem a la base de dades perquè la facin servir totes les aplicacions.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f48', [SI(F_IVA)]); lab.refresca(); },
          enunciat: 'Crea <code>linia_factura(p_reserva INT)</code> que retorni un <code>VARCHAR(200)</code> amb aquest format: <code>RES-2026-002523 · 2 nits · 243.00 € + IVA 24.30 € = 267.30 €</code>. Les nits són els dies entre l\'entrada i la sortida (amb <code>1 nit</code> en singular), l\'import és l\'<code>import_final</code> i l\'IVA el calcula la funció <code>iva</code>. Si la reserva no existeix, <code>NULL</code>.',
          comprova(st) {
            const e = exigeix(st, 'linia_factura', 1, 'varchar'); if (e) return e;
            if (!/\biva\s*\(/i.test(cos(st, 'linia_factura'))) return ko('Calcula l\'IVA amb la funció iva.');
            return casos(st, [['linia_factura(5291)', 'RES-2026-002523 · 2 nits · 243.00 € + IVA 24.30 € = 267.30 €'], ['linia_factura(4873)', 'RES-2026-002105 · 1 nit · 167.00 € + IVA 16.70 € = 183.70 €', 'linia_factura(4873) (una sola nit)'], ['linia_factura(4088)', 'RES-2026-001320 · 7 nits · 1041.60 € + IVA 104.16 € = 1145.76 €'], ['linia_factura(1)', null, 'linia_factura(1) (no existeix)']]);
          },
          pista: 'Llegeix codi, dates i import amb un <code>SELECT … INTO</code>; si el codi és NULL, retorna NULL. Desa l\'IVA en una variable i munta el text amb <code>CONCAT</code>; per al singular, <code>IF(v_nits = 1, \' nit\', \' nits\')</code>.',
          solucio: pre(DL("CREATE FUNCTION linia_factura(p_reserva INT) RETURNS VARCHAR(200)\nREADS SQL DATA\nBEGIN\n  DECLARE v_codi VARCHAR(20);\n  DECLARE v_nits INT;\n  DECLARE v_import, v_iva DECIMAL(10,2);\n  SELECT codi, DATEDIFF(data_sortida, data_entrada), import_final\n  INTO v_codi, v_nits, v_import\n  FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_codi IS NULL THEN\n    RETURN NULL;\n  END IF;\n  SET v_iva = iva(v_import);\n  RETURN CONCAT(v_codi, ' · ', v_nits, IF(v_nits = 1, ' nit', ' nits'), ' · ',\n                v_import, ' € + IVA ', v_iva, ' € = ', v_import + v_iva, ' €');\nEND")),
          fes: F(WB(DL("CREATE FUNCTION linia_factura(p_reserva INT) RETURNS VARCHAR(200)\nREADS SQL DATA\nBEGIN\n  DECLARE v_codi VARCHAR(20);\n  DECLARE v_nits INT;\n  DECLARE v_import, v_iva DECIMAL(10,2);\n  SELECT codi, DATEDIFF(data_sortida, data_entrada), import_final\n  INTO v_codi, v_nits, v_import\n  FROM Reserves WHERE codi_reserva = p_reserva;\n  IF v_codi IS NULL THEN\n    RETURN NULL;\n  END IF;\n  SET v_iva = iva(v_import);\n  RETURN CONCAT(v_codi, ' · ', v_nits, IF(v_nits = 1, ' nit', ' nits'), ' · ',\n                v_import, ' € + IVA ', v_iva, ' € = ', v_import + v_iva, ' €');\nEND"))),
          explica: 'Com que les variables són <code>DECIMAL(10,2)</code>, en convertir-les en text conserven els dos decimals (243.00 i no 243). La funció combina lectura de dades, una altra funció i format de text: el tipus de funció que fa que totes les aplicacions mostrin el mateix.' }
      ] },
    /* 49 */
    { id: 'f49', titol: 'Preu dinàmic', icona: '📈', xp: 130, resum: 'Una funció que llegeix dues taules i aplica regles en cadena.',
      intro: 'La nova política de preus: les nits de divendres i dissabte, +15 %; als hotels de 5 estrelles, +10 % més (sobre el preu que ja porti el recàrrec).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>preu_dinamic(p_habitacio INT, p_data DATE)</code> que retorni un <code>DECIMAL(8,2)</code> amb el preu d\'aquella habitació per a la nit de la data: el preu base amb els recàrrecs que toquin, guardant el preu en una variable <code>DECIMAL(10,2)</code> després de cada recàrrec. Si l\'habitació no existeix o la data és NULL, <code>NULL</code>.',
          comprova(st) {
            const e = exigeix(st, 'preu_dinamic', 2, 'decimal\\(8,2\\)'); if (e) return e;
            if (fun(st, 'preu_dinamic').carac.dades !== 'READS SQL DATA') return ko('Llegeix taules: declara-la READS SQL DATA.');
            return casos(st, [["preu_dinamic(53, '2027-01-06')", '97.00', 'Habitació 53 (hotel de 4 estrelles) un dimecres'], ["preu_dinamic(53, '2027-01-08')", '111.55', 'Habitació 53 un divendres'], ["preu_dinamic(624, '2027-01-06')", '154.77', 'Habitació 624 (hotel de 5 estrelles) un dimecres'], ["preu_dinamic(624, '2027-01-09')", '177.99', 'Habitació 624 un dissabte'], ["preu_dinamic(624, '2027-01-10')", '154.77', 'Habitació 624 un diumenge'], ["preu_dinamic(9999, '2027-01-10')", null, 'Una habitació que no existeix'], ['preu_dinamic(53, NULL)', null]]);
          },
          pista: 'Un <code>SELECT h.preu_base, ho.categoria INTO … FROM Habitacions h JOIN Hotels ho …</code>. Després <code>IF DAYOFWEEK(p_data) IN (6, 7) THEN SET v_preu = v_preu * 1.15; END IF;</code> i el mateix amb la categoria.',
          solucio: pre(DL("CREATE FUNCTION preu_dinamic(p_habitacio INT, p_data DATE) RETURNS DECIMAL(8,2)\nREADS SQL DATA\nBEGIN\n  DECLARE v_preu DECIMAL(10,2);\n  DECLARE v_categoria INT;\n  SELECT h.preu_base, ho.categoria INTO v_preu, v_categoria\n  FROM Habitacions h JOIN Hotels ho ON ho.codi_hotel = h.codi_hotel\n  WHERE h.codi_habitacio = p_habitacio;\n  IF v_preu IS NULL OR p_data IS NULL THEN\n    RETURN NULL;\n  END IF;\n  IF DAYOFWEEK(p_data) IN (6, 7) THEN\n    SET v_preu = v_preu * 1.15;\n  END IF;\n  IF v_categoria = 5 THEN\n    SET v_preu = v_preu * 1.10;\n  END IF;\n  RETURN v_preu;\nEND")),
          fes: F(WB(DL("CREATE FUNCTION preu_dinamic(p_habitacio INT, p_data DATE) RETURNS DECIMAL(8,2)\nREADS SQL DATA\nBEGIN\n  DECLARE v_preu DECIMAL(10,2);\n  DECLARE v_categoria INT;\n  SELECT h.preu_base, ho.categoria INTO v_preu, v_categoria\n  FROM Habitacions h JOIN Hotels ho ON ho.codi_hotel = h.codi_hotel\n  WHERE h.codi_habitacio = p_habitacio;\n  IF v_preu IS NULL OR p_data IS NULL THEN\n    RETURN NULL;\n  END IF;\n  IF DAYOFWEEK(p_data) IN (6, 7) THEN\n    SET v_preu = v_preu * 1.15;\n  END IF;\n  IF v_categoria = 5 THEN\n    SET v_preu = v_preu * 1.10;\n  END IF;\n  RETURN v_preu;\nEND"))),
          explica: 'Guardar el preu en una variable <code>DECIMAL(10,2)</code> arrodoneix després de cada pas (140.70 × 1.15 = 161.805 → 161.81, × 1.10 = 177.99). Si es calculés tot d\'una vegada, 140.70 × 1.15 × 1.10 = 177.9855 i també donaria 177.99, però hi ha casos on l\'ordre dels arrodoniments canvia el cèntim. Per això la regla de negoci ha de dir com s\'arrodoneix.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Es pot declarar <code>preu_dinamic</code> com a <code>DETERMINISTIC</code>?',
          ops: ['No: depèn del preu base i de la categoria, que són dades que poden canviar', 'Sí: la data és un paràmetre i, per tant, amb els mateixos paràmetres sempre dona el mateix', 'Sí, perquè no fa servir NOW() ni RAND()', 'No, perquè les funcions amb JOIN no poden ser deterministes'],
          pista: 'Amb els mateixos paràmetres, pot donar un resultat diferent la setmana que ve?',
          explica: 'Si demà s\'apuja el preu base de l\'habitació, amb els mateixos paràmetres retornarà un altre valor. La funció és <code>READS SQL DATA</code> i no determinista, encara que no faci servir el rellotge.' }
      ] },
    /* 50 */
    { id: 'f50', titol: 'Repte final: pressupost', icona: '🏆', xp: 150, resum: 'Disponibilitat, preus i funcions que en fan servir d\'altres.',
      intro: 'La web de reserves necessita una sola funció: el millor preu per a una estada en un hotel, per a un nombre d\'adults, tenint en compte quines habitacions estan lliures.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'f50', [SI(F_IMPORT_ESTADA)]); lab.refresca(); },
          enunciat: 'Crea <code>pressupost(p_hotel INT, p_adults INT, p_entrada DATE, p_sortida DATE)</code> que retorni un <code>DECIMAL(10,2)</code>: l\'import (amb <code>import_estada</code>) de l\'habitació més barata de l\'hotel que 1) admeti com a mínim aquells adults (<code>capacitat_adults</code>), 2) no estigui en <code>manteniment</code> ni <code>fora_servei</code> i 3) no tingui cap reserva de <code>Reserves_Habitacions</code> que se solapi amb l\'estada, sense comptar les reserves cancel·lades ni les <code>no_show</code>. Dues estades se solapen si cadascuna comença abans que acabi l\'altra. Si no n\'hi ha cap de lliure o les dates no són correctes, <code>NULL</code>.',
          comprova(st) {
            const e = exigeix(st, 'pressupost', 4, 'decimal\\(10,2\\)'); if (e) return e;
            if (!/\bimport_estada\s*\(/i.test(cos(st, 'pressupost'))) return ko('Calcula l\'import amb la funció import_estada.');
            return casos(st, [["pressupost(35, 2, '2026-12-04', '2026-12-06')", '216.00', 'Hotel 35, 2 adults, del 4 al 6 de desembre'], ["pressupost(38, 2, '2026-12-02', '2026-12-04')", '277.40', 'Hotel 38, 2 adults, del 2 al 4 de desembre'], ["pressupost(35, 3, '2026-12-10', '2026-12-12')", '345.00', 'Hotel 35, 3 adults, del 10 al 12 de desembre'], ["pressupost(35, 3, '2026-12-04', '2026-12-06')", null, 'Hotel 35, 3 adults, del 4 al 6 (l\'única habitació és ocupada)'], ["pressupost(35, 3, '2026-12-03', '2026-12-05')", null, 'Hotel 35, 3 adults, del 3 al 5 (se solapa amb una reserva)'], ["pressupost(35, 3, '2026-12-06', '2026-12-08')", '345.00', 'Hotel 35, 3 adults, del 6 al 8 (entra el dia que surt l\'altre client)'], ["pressupost(1, 2, '2027-02-18', '2027-02-22')", '315.40', 'Hotel 1, 2 adults, del 18 al 22 de febrer'], ["pressupost(2, 2, '2026-12-19', '2026-12-19')", null, 'Zero nits'], ["pressupost(99, 2, '2027-01-01', '2027-01-03')", null, 'Un hotel que no existeix']]);
          },
          pista: "<code>SELECT h.preu_base INTO v_preu FROM Habitacions h WHERE h.codi_hotel = p_hotel AND … AND NOT EXISTS (SELECT 1 FROM Reserves_Habitacions rh JOIN Reserves r ON r.codi_reserva = rh.codi_reserva WHERE rh.codi_habitacio = h.codi_habitacio AND r.estat NOT IN ('cancelada', 'no_show') AND rh.data_entrada &lt; p_sortida AND rh.data_sortida &gt; p_entrada) ORDER BY h.preu_base LIMIT 1;</code> i <code>RETURN import_estada(v_preu, p_entrada, p_sortida);</code>",
          solucio: pre(DL("CREATE FUNCTION pressupost(p_hotel INT, p_adults INT, p_entrada DATE, p_sortida DATE)\nRETURNS DECIMAL(10,2)\nREADS SQL DATA\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  SELECT h.preu_base INTO v_preu\n  FROM Habitacions h\n  WHERE h.codi_hotel = p_hotel\n    AND h.capacitat_adults >= p_adults\n    AND h.estat NOT IN ('manteniment', 'fora_servei')\n    AND NOT EXISTS (SELECT 1\n                    FROM Reserves_Habitacions rh\n                    JOIN Reserves r ON r.codi_reserva = rh.codi_reserva\n                    WHERE rh.codi_habitacio = h.codi_habitacio\n                      AND r.estat NOT IN ('cancelada', 'no_show')\n                      AND rh.data_entrada < p_sortida\n                      AND rh.data_sortida > p_entrada)\n  ORDER BY h.preu_base\n  LIMIT 1;\n  RETURN import_estada(v_preu, p_entrada, p_sortida);\nEND")),
          fes: F(WB(DL("CREATE FUNCTION pressupost(p_hotel INT, p_adults INT, p_entrada DATE, p_sortida DATE)\nRETURNS DECIMAL(10,2)\nREADS SQL DATA\nBEGIN\n  DECLARE v_preu DECIMAL(8,2);\n  SELECT h.preu_base INTO v_preu\n  FROM Habitacions h\n  WHERE h.codi_hotel = p_hotel\n    AND h.capacitat_adults >= p_adults\n    AND h.estat NOT IN ('manteniment', 'fora_servei')\n    AND NOT EXISTS (SELECT 1\n                    FROM Reserves_Habitacions rh\n                    JOIN Reserves r ON r.codi_reserva = rh.codi_reserva\n                    WHERE rh.codi_habitacio = h.codi_habitacio\n                      AND r.estat NOT IN ('cancelada', 'no_show')\n                      AND rh.data_entrada < p_sortida\n                      AND rh.data_sortida > p_entrada)\n  ORDER BY h.preu_base\n  LIMIT 1;\n  RETURN import_estada(v_preu, p_entrada, p_sortida);\nEND"))),
          explica: 'La condició de solapament (<code>entrada1 &lt; sortida2 AND sortida1 &gt; entrada2</code>) és la clau de qualsevol sistema de reserves: amb <code>&lt;</code> i <code>&gt;</code> estrictes, un client pot entrar el mateix dia que en surt un altre. La funció no repeteix la regla dels preus: la delega a <code>import_estada</code>, que ja sap què fer amb dates incorrectes. Si no troba cap habitació, <code>v_preu</code> queda a NULL i <code>import_estada</code> també retorna NULL.' }
      ] }
  ];

  const sèrie = ids => s => [ids.filter(x => s.fet(x)).length, ids.length];
  const rang = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => 'f' + (a + k));
  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primer RETURN', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'deu', ab: '10', nom: 'Deu funcions', desc: 'Completa 10 activitats', p: s => [s.n, 10] },
    { id: 'meitat', ab: '25', nom: 'A mig camí', desc: 'Completa 25 activitats', p: s => [s.n, 25] },
    { id: 'totes', ab: '50', nom: 'Mestre/a de les funcions', desc: 'Completa les 50 activitats', p: s => [s.n, 50] },
    { id: 'primeres', ab: '🧩', nom: 'Primeres funcions', desc: 'Completa el bloc 1: CREATE FUNCTION, característiques, ALTER i DROP (1 a 7)', p: sèrie(rang(1, 7)) },
    { id: 'purs', ab: '🧮', nom: 'Càlcul pur', desc: 'Completa el bloc 2: funcions DETERMINISTIC NO SQL (8 a 14)', p: sèrie(rang(8, 14)) },
    { id: 'consultes', ab: '📋', nom: 'Dins de les consultes', desc: 'Completa el bloc 3: funcions al SELECT, al WHERE, al GROUP BY i a les vistes (15 a 21)', p: sèrie(rang(15, 21)) },
    { id: 'limits', ab: '⛔', nom: 'Coneix els límits', desc: 'Completa el bloc 4: restriccions de les funcions (22 a 27)', p: sèrie(rang(22, 27)) },
    { id: 'equip', ab: '🤝', nom: 'Treball en equip', desc: 'Completa el bloc 5: funcions que en fan servir d\'altres, procediments i triggers (28 a 34)', p: sèrie(rang(28, 34)) },
    { id: 'algorismes', ab: '🔠', nom: 'Algorismes', desc: 'Completa el bloc 6: text i dates (35 a 42)', p: sèrie(rang(35, 42)) },
    { id: 'rendiment', ab: '⚡', nom: 'Sense pressa però sense pausa', desc: 'Completa el bloc 7: rendiment i alternatives (43 a 47)', p: sèrie(rang(43, 47)) },
    { id: 'reptes', ab: '🏔', nom: 'Reptes superats', desc: 'Completa el bloc 8: reptes (48 a 50)', p: sèrie(rang(48, 50)) },
    { id: 'control', ab: '🔐', nom: 'Dígit de control', desc: 'Les activitats 37 i 38 (NIF i IBAN) sense cap errada', p: s => [['f37', 'f38'].filter(x => s.perfecta(x)).length, 2] },
    { id: 'ull', ab: '👁', nom: 'Ull de falcó', desc: '10 activitats sense cap errada', p: s => [s.perfectes, 10] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: '30 activitats sense cap errada', p: s => [s.perfectes, 30] },
    { id: 'repte', ab: '🏆', nom: 'Pressupost a punt', desc: 'Completa el repte final', p: s => [s.fet('f50') ? 1 : 0, 1] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];

  self.ACTIVITATS = { id: 'u7-funcions', titol: 'Tema 7 · Activitats 4 · Funcions emmagatzemades', nom: 'Activitats 4 · Funcions',
    subtitol: 'Cinquanta activitats, de més fàcil a més difícil, totes amb laboratori: crear funcions amb RETURNS i RETURN, característiques i error 1418, funcions dins de SELECT, WHERE, GROUP BY i vistes, restriccions, funcions que treballen amb procediments i triggers, algorismes amb text i dates (DNI, NIF, IBAN, dies laborables) i rendiment (apartat 7.5).', tema: 'Tema 7 · Programació de bases de dades relacionals · Activitats',
    curs: ['u7', 'activitats', 'funcions'], A, INSIGNIES, XP_INSIGNIA: 20 };
})();
