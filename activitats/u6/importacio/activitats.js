/* Tema 6 · Activitats 6 · Importació de dades (apartat 6.6)
 * Vint activitats de dificultat creixent. Les pràctiques es fan al laboratori d'exportació i importació (activitats/export):
 * un terminal, MySQL Workbench i un explorador de fitxers simulats dins del navegador de cada alumne, amb una mostra
 * de la base de dades cadena. Cada alumne té el seu servidor simulat: es poden fer càrregues, esborrats i errors sense por.
 * Passos 'lab': comprova(estat, ExportSim) valida el que ha fet l'alumne (taules resultants i registre d'accions).
 * fes(lab, estat) aplica la solució; .pla la descriu per a les proves automàtiques (test/act6).
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const X = () => self.ExportSim;
  const HOME = '/home/alumne', SRV = '/var/lib/mysql-files/';
  const FX = self.IMPORT_FITXERS || {};
  const ko = msg => ({ ok: false, msg }), buit = msg => ({ buit: true, msg });
  const pre = s => '<pre>' + String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>';
  const vis = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\ufeff/g, '<span class="inv">[BOM]</span>').replace(/\r\n/g, '<span class="inv">␍¶</span>\n').replace(/\t/g, '<span class="inv">→</span>');
  const mostraFitxer = (n, max) => '<pre class="lab-csv">' + vis((FX[n] ? FX[n].text : '').split('\n').slice(0, max || 99).join('\n')) + '</pre>';
  const fx = x => FX[x] || { text: '', enc: 'utf8' }; // (la pàgina del professor no carrega els fitxers)
  const cli = (...n) => n.map(x => ({ path: '~/Baixades/' + x, text: fx(x).text, enc: fx(x).enc }));
  const srv = (...n) => n.map(x => ({ path: SRV + x, text: fx(x).text, enc: fx(x).enc }));
  // sentència al servidor simulat com a root, sense deixar rastre al registre de l'alumne
  const sql = (st, s, db) => X().sentencia(st, s, { usuari: 'root', db: db === undefined ? 'cadena' : db, on: 'prep' });
  function prep(st, clau, db, sents, extra) { st.__prep = st.__prep || {}; if (st.__prep[clau]) return; st.__prep[clau] = true; sents.forEach(s => { const r = sql(st, s, db); if (r.err) console.warn('prep', clau, s, r.err); }); if (extra) extra(st); }
  const dbE = (st, d) => X().resolDb(st, d);
  const taula = (st, d, t) => { const db = dbE(st, d); if (!db) return null; const n = X()._.resolTaula(db, t); return n ? { db, t: n, T: db.taules[n] } : null; };
  const files = (st, d, t) => { const x = taula(st, d, t); return x ? X()._.filesTaula(x.db, x.t) : null; };
  const colsDe = (st, d, t) => { const x = taula(st, d, t); return x ? x.T.cols : null; };
  const fila = (st, d, t, k, v) => { const x = taula(st, d, t); if (!x) return null; const i = x.T.cols.findIndex(c => c.c.toLowerCase() === k.toLowerCase()); return (files(st, d, t) || []).find(r => String(r[i]) === String(v)) || null; };
  const val = (st, d, t, fk, fv, col) => { const x = taula(st, d, t); const r = fila(st, d, t, fk, fv); if (!r) return undefined; return r[x.T.cols.findIndex(c => c.c.toLowerCase() === col.toLowerCase())]; };
  const reg = (st, f) => st.log.filter(f);
  const darrer = (st, f) => X().darrer(st, f);
  const cnt = (st, d, t) => { const r = files(st, d, t); return r ? r.length : -1; };
  const nAv = e => e && e.avisos || 0;
  // solucions: pla executable al laboratori (i a les proves)
  function F(...pla) {
    const f = (lab, st) => {
      pla.forEach(p => {
        if (p.term !== undefined) { lab.mostra('terminal'); lab.term.executa(p.term, { password: 'root' }); }
        else if (p.wb !== undefined) { lab.mostra('workbench'); lab.wb.executa(p.wb); }
        else if (p.wbimp) { lab.mostra('workbench'); lab.wb.importa(p.wbimp); }
        else if (p.wbcon !== undefined) { lab.mostra('workbench'); lab.wb.connexio(p.wbcon); }
        else if (p.wbscript) { lab.mostra('workbench'); lab.wb.restaura(p.wbscript); }
        else if (p.fn) p.fn(st);
      });
    };
    f.pla = pla; return f;
  }
  const T = l => ({ term: l }), WB = s => ({ wb: s });
  const MYSQL = (db, ...ss) => [T('mysql --local-infile=1 -u root -p' + (db ? ' ' + db : '')), ...ss.map(T), T('exit')];

  const LAB = { eines: ['terminal', 'workbench', 'fitxers'], inici: 'terminal', wb: ['sql', 'tableimport', 'dataimport', 'script'] };
  const LAB_T = { eines: ['terminal', 'fitxers'], inici: 'terminal' };
  const LAB_WB = { eines: ['workbench', 'fitxers'], inici: 'workbench', wb: ['sql', 'tableimport'], wbInici: 'tableimport' };

  // taules de partida
  const CRM = 'CREATE TABLE Client_CRM (codi CHAR(4) PRIMARY KEY, nom VARCHAR(60) NOT NULL, cognoms VARCHAR(100) NOT NULL, email VARCHAR(120) NOT NULL, data_alta DATE NULL, saldo DECIMAL(10,2) NOT NULL, telefon VARCHAR(15) NULL, vip BOOLEAN NOT NULL)';
  const CRM_SET = "(codi, nom, cognoms, @email, @data_alta, @saldo, @telefon, @vip)\nSET email     = LOWER(TRIM(@email)),\n    data_alta = STR_TO_DATE(NULLIF(@data_alta, ''), '%d/%m/%Y'),\n    saldo     = REPLACE(REPLACE(@saldo, '.', ''), ',', '.'),\n    telefon   = NULLIF(NULLIF(@telefon, ''), 'NULL'),\n    vip       = (@vip = 'Sí')";
  const CRM_LOAD = "LOAD DATA LOCAL INFILE '~/Baixades/clients_crm.csv'\nINTO TABLE Client_CRM\nCHARACTER SET utf8mb4\nFIELDS TERMINATED BY ';' OPTIONALLY ENCLOSED BY '\"'\nLINES TERMINATED BY '\\r\\n'\nIGNORE 1 LINES";
  const crmBo = (st, t) => { // comprova Client_CRM (o una altra taula amb la mateixa estructura) carregada i transformada
    const r = files(st, 'cadena', t || 'Client_CRM'); if (!r) return buit('Encara no existeix la taula ' + (t || 'Client_CRM') + '.');
    if (!r.length) return buit('La taula és buida.');
    if (r.length !== 8) return ko('Hi ha d\'haver els 8 clients del fitxer (n\'hi ha ' + r.length + ').');
    const g = (c, k) => val(st, 'cadena', t || 'Client_CRM', 'codi', c, k);
    if (g('C001', 'data_alta') !== '2025-02-03') return ko('La data d\'alta de C001 hauria de ser 2025-02-03 (és ' + g('C001', 'data_alta') + '). Converteix-la amb STR_TO_DATE i el format %d/%m/%Y.');
    if (g('C005', 'data_alta') !== null) return ko('C005 no té data d\'alta: hauria de quedar NULL, no ' + g('C005', 'data_alta') + '.');
    if (g('C001', 'saldo') !== '1234.50') return ko('El saldo de C001 hauria de ser 1234.50 (és ' + g('C001', 'saldo') + '): cal treure el punt de milers i canviar la coma per un punt.');
    if (g('C004', 'saldo') !== '12500.00') return ko('El saldo de C004 hauria de ser 12500.00 (és ' + g('C004', 'saldo') + ').');
    if (g('C002', 'telefon') !== null || g('C005', 'telefon') !== null) return ko('Els telèfons buits i el text «NULL» han de quedar com a NULL.');
    if (g('C008', 'email') !== 'joan.vila@exemple.cat') return ko('El correu de C008 té espais: ha de quedar «joan.vila@exemple.cat» (amb TRIM i LOWER).');
    const vip = r.filter(x => x[7] === '1').length; if (vip !== 3) return ko('Hi ha 3 clients VIP (els que tenen «Sí»), però n\'hi ha ' + vip + ' amb vip = 1.');
    if (r.some(x => /^"|"$/.test(x[1]) || /^"|"$/.test(x[2]))) return ko('Hi ha noms amb cometes: falta OPTIONALLY ENCLOSED BY \'"\'.');
    return true;
  };

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'i1', titol: 'Quina eina faig servir?', icona: '🧰', xp: 30, resum: 'Tria l\'eina d\'importació adequada per a cada cas.',
      intro: 'Importar és portar dades d\'un fitxer o d\'un altre sistema a la base de dades. Segons la forma del fitxer, d\'on és i quantes vegades s\'ha de fer, l\'eina adequada canvia.',
      passos: [
        { tipus: 'match',
          enunciat: 'Quina eina faries servir en cada cas?',
          elements: ['Restaurar la còpia de seguretat d\'anit (un fitxer .sql)', 'Carregar cada nit un CSV de 200.000 línies que envia l\'ERP', 'Una administrativa ha d\'importar un CSV de 20 files, una sola vegada', 'Una agència envia un document JSON amb arrays dins de cada reserva', 'Crear les taules d\'un projecte a partir d\'un script del repositori'],
          opcions: ['Client mysql o SOURCE', 'LOAD DATA INFILE', 'Assistent de Workbench', 'JSON_TABLE', 'mysqldump', 'SELECT ... INTO OUTFILE'],
          ok: [0, 1, 2, 3, 0],
          pista: 'mysqldump i INTO OUTFILE són d\'exportació, no d\'importació.',
          explica: 'Un fitxer SQL s\'executa amb el client. Per a CSV grans o repetits, LOAD DATA, que és molt més ràpid i permet transformar. L\'assistent va bé per a fitxers petits i puntuals. Un JSON amb estructura s\'ha de convertir en files amb JSON_TABLE.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'El fitxer és al teu portàtil i el servidor MySQL és una altra màquina. Quina forma de LOAD DATA has de fer servir?',
          ops: ['LOAD DATA LOCAL INFILE: el client envia el fitxer', 'LOAD DATA INFILE: el servidor llegeix el fitxer local', 'SELECT ... INTO OUTFILE amb el camí del portàtil', 'LOAD DATA INFILE amb el camí sencer del portàtil'],
          pista: 'Sense LOCAL, qui obre el fitxer és el servidor, al seu propi disc.',
          explica: 'Amb <code>LOCAL</code>, el client llegeix el fitxer del teu ordinador i l\'envia al servidor. Sense <code>LOCAL</code>, el servidor el busca al seu disc, i només a la carpeta de <code>secure_file_priv</code>.' },
        { tipus: 'tria', opcions: ['Al servidor', 'Al client (portàtil)'],
          enunciat: 'On ha de ser el fitxer en cada cas?',
          elements: ['LOAD DATA INFILE \'/var/lib/mysql-files/x.csv\'', 'LOAD DATA LOCAL INFILE \'~/Baixades/x.csv\'', 'mysql -u root -p cadena &lt; script.sql', 'SELECT LOAD_FILE(\'/var/lib/mysql-files/x.json\')', 'Assistent d\'importació de Workbench', 'SOURCE script.sql dins del client mysql'],
          ok: [0, 1, 1, 0, 1, 1],
          pista: 'Qui llegeix el fitxer: el programa client o el servidor MySQL?',
          explica: '<code>LOAD DATA INFILE</code> i <code>LOAD_FILE()</code> els llegeix el servidor. La redirecció, <code>SOURCE</code>, <code>LOCAL</code> i l\'assistent llegeixen el fitxer al client i n\'envien el contingut.' }
      ] },
    /* 2 ------------------------------------------------------------------ */
    { id: 'i2', titol: 'Restaurar una còpia comprimida', icona: '♻️', xp: 35, resum: 'Restaura un .sql.gz en una base de dades nova sense descomprimir-lo al disc.',
      intro: 'A <code>~/copies</code> hi ha la còpia d\'anit, comprimida amb gzip. Es va fer <b>sense</b> <code>--databases</code>: no porta <code>CREATE DATABASE</code> ni <code>USE</code>.',
      lab: LAB_T,
      passos: [
        { tipus: 'ordena',
          enunciat: 'Ordena els passos per restaurar la còpia en una base de dades nova i saber que ha anat bé.',
          elements: ['Mirar si el fitxer porta CREATE DATABASE o USE', 'Crear la base de dades de destinació', 'Descomprimir i passar el fitxer al client mysql amb una canonada', 'Comptar les files de les taules i comparar-les amb l\'original'],
          ok: [0, 1, 2, 3],
          pista: 'Si el fitxer no diu a quina base de dades va, l\'has de crear i indicar tu.',
          explica: 'Primer es mira el fitxer (amb <code>zcat ... | head</code>), després es crea la base de dades, es restaura i, finalment, es verifica.' },
        { tipus: 'lab',
          prepara(lab, st) { if (!st.client.fs[HOME + '/copies/cadena_anit.sql.gz']) { const r = X().genDump(st, { dbs: ['cadena'], extended: true, dropTable: true, triggers: true, comments: true }); st.client.fs[HOME + '/copies/cadena_anit.sql.gz'] = { text: r.text, enc: 'utf8', gz: true, owner: 'alumne', t: '03:00' }; lab.refresca(); } },
          enunciat: 'Crea la base de dades <code>cadena_prova</code> i restaura-hi <code>~/copies/cadena_anit.sql.gz</code> <b>sense descomprimir-lo al disc</b>. Usuari <code>root</code>, contrasenya <code>root</code>.',
          comprova(st) {
            const d = dbE(st, 'cadena_prova');
            if (!d) return buit('Encara no existeix la base de dades cadena_prova.');
            const n = cnt(st, 'cadena_prova', 'Reserves');
            if (n < 0) { const e = darrer(st, x => x.tipus === 'restaura'); return e && e.err ? ko('La restauració ha fallat: ' + e.err) : buit('cadena_prova encara no té les taules de la còpia.'); }
            if (n !== 52) return ko('A cadena_prova.Reserves hi ha ' + n + ' files i n\'hi ha d\'haver 52.');
            if (st.client.fs[HOME + '/copies/cadena_anit.sql']) return ko('Has descomprimit el fitxer al disc. Es pot fer sense: zcat envia el contingut directament al client mysql.');
            return true;
          },
          pista: 'Primer <code>mysql -u root -p -e "CREATE DATABASE cadena_prova"</code>. Després, <code>zcat</code> treu el contingut descomprimit per la sortida i una canonada <code>|</code> el passa a <code>mysql</code>.',
          solucio: pre('mysql -u root -p -e "CREATE DATABASE cadena_prova"\nzcat ~/copies/cadena_anit.sql.gz | mysql -u root -p cadena_prova'),
          fes: F(T('mysql -u root -p -e "CREATE DATABASE cadena_prova"'), T('zcat ~/copies/cadena_anit.sql.gz | mysql -u root -p cadena_prova')),
          explica: 'Amb fitxers grans, no descomprimir al disc estalvia espai i temps. Com que la còpia no porta <code>USE</code>, la base de dades de destinació la decideix el paràmetre del client.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Què hauria passat si haguessis executat <code>zcat ... | mysql -u root -p</code>, sense dir cap base de dades?',
          ops: ['ERROR 1046 (No database selected) al primer CREATE', 'Les taules s\'haurien creat a la base de dades cadena', 'Les taules s\'haurien creat a la base de dades mysql', 'El client hauria demanat el nom de la base de dades'],
          pista: 'El fitxer no porta cap USE.',
          explica: 'Sense <code>USE</code> al fitxer ni base de dades al client, el servidor no sap on crear les taules i s\'atura al primer <code>CREATE TABLE</code>.' }
      ] },
    /* 3 ------------------------------------------------------------------ */
    { id: 'i3', titol: 'Scripts: redirecció, SOURCE i Workbench', icona: '📜', xp: 40, resum: 'Executa un script SQL de tres maneres diferents.',
      intro: 'L\'equip de màrqueting ha preparat <code>~/Baixades/promocio_estiu.sql</code>: crea la taula <code>Promocio_estiu</code> i hi insereix les ofertes.',
      lab: LAB,
      escenari: { client: [{ path: '~/Baixades/promocio_estiu.sql', text: '-- Ofertes d\'estiu (màrqueting)\nCREATE TABLE IF NOT EXISTS Promocio_estiu (\n  codi_hotel INT NOT NULL,\n  descompte  DECIMAL(4,1) NOT NULL,\n  fins_a     DATE NOT NULL,\n  PRIMARY KEY (codi_hotel),\n  FOREIGN KEY (codi_hotel) REFERENCES Hotels (codi_hotel)\n);\nINSERT INTO Promocio_estiu VALUES\n  (12, 10.0, \'2027-06-30\'),\n  (25, 15.0, \'2027-06-15\'),\n  (45, 7.5, \'2027-07-10\');\nSELECT COUNT(*) AS ofertes FROM Promocio_estiu;\n' }] },
      passos: [
        { tipus: 'buits',
          enunciat: 'Completa les dues maneres d\'executar l\'script des del terminal.',
          plantilla: '# 1) Redirigint el fitxer a l\'entrada del client\nmysql -u root -p cadena {0} ~/Baixades/promocio_estiu.sql\n\n# 2) Des de dins del client\nmysql -u root -p cadena\nmysql> {1} ~/Baixades/promocio_estiu.sql',
          opcions: [['<', '>', '|', '-e'], ['source', 'LOAD', 'RUN', 'EXEC']],
          ok: [0, 0],
          pista: '<code>&gt;</code> escriu en un fitxer; <code>&lt;</code> el llegeix com a entrada.',
          explica: 'Amb <code>&lt;</code>, el shell passa el fitxer al client. Dins del client, <code>source fitxer</code> (o <code>\\. fitxer</code>) fa el mateix, i mostra el resultat de cada sentència.' },
        { tipus: 'lab',
          enunciat: 'Executa l\'script amb <code>source</code>, des de dins del client <code>mysql</code>, a la base de dades <code>cadena</code>.',
          comprova(st) {
            if (!reg(st, x => x.tipus === 'source').length) { if (cnt(st, 'cadena', 'Promocio_estiu') > 0) return ko('La taula hi és, però no l\'has creada amb source des de dins del client.'); return buit('Encara no has executat l\'script amb source.'); }
            const n = cnt(st, 'cadena', 'Promocio_estiu');
            if (n < 0) return ko('L\'script no ha creat Promocio_estiu a cadena. Has triat la base de dades en entrar al client?');
            if (n !== 3) return ko('Promocio_estiu hauria de tenir 3 ofertes (en té ' + n + ').');
            return true;
          },
          pista: 'Entra amb <code>mysql -u root -p cadena</code> i, al prompt <code>mysql&gt;</code>, escriu <code>source ~/Baixades/promocio_estiu.sql</code> (no cal el punt i coma).',
          solucio: pre('mysql -u root -p cadena\nmysql> source ~/Baixades/promocio_estiu.sql\nmysql> exit'),
          fes: F(...MYSQL('cadena', 'source ~/Baixades/promocio_estiu.sql')),
          explica: 'El client va executant les sentències una per una i en mostra els resultats: el darrer <code>SELECT</code> confirma que hi ha 3 ofertes.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'i3b', 'cadena', ['DROP TABLE IF EXISTS Promocio_estiu']); lab.refresca(); },
          enunciat: 'Hem esborrat la taula. Ara executa el mateix script amb <b>MySQL Workbench</b>: <i>File › Run SQL Script</i>, amb <code>cadena</code> com a esquema per defecte.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'wbscript');
            if (!e) return buit('Encara no has fet servir File › Run SQL Script de Workbench.');
            if (e.err) return ko('L\'script ha fallat: ' + e.err + (/1046/.test(e.err) ? ' Tria cadena com a Default Schema Name.' : ''));
            if (cnt(st, 'cadena', 'Promocio_estiu') !== 3) return ko('Promocio_estiu no té les 3 ofertes a cadena.');
            return true;
          },
          pista: 'Pestanya <b>File › Run SQL Script</b> del Workbench: tria el fitxer i, a <i>Default Schema Name</i>, <code>cadena</code>.',
          solucio: '<p>Workbench › File › Run SQL Script › <code>~/Baixades/promocio_estiu.sql</code> · Default Schema Name: <code>cadena</code> › Run.</p>',
          fes: F({ wbscript: { path: '~/Baixades/promocio_estiu.sql', db: 'cadena', tipus: 'script' } }),
          explica: 'Si no tries l\'esquema per defecte, l\'script falla amb <code>Error 1046: No database selected</code>, com al terminal.' }
      ] },
    /* 4 ------------------------------------------------------------------ */
    { id: 'i4', titol: 'Una restauració que diu que ha anat bé', icona: '🔍', xp: 45, resum: 'Restaura una còpia i descobreix, comptant, que li falten dades.',
      intro: 'Aquesta nit el disc del servidor de còpies s\'ha omplert mentre es feia la còpia de <code>cadena_nit</code>. El fitxer <code>~/copies/cadena_nit.sql</code> existeix i es pot restaurar sense cap error. Però és sencer?',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { if (!st.client.fs[HOME + '/copies/cadena_nit.sql']) { const r = X().genDump(st, { dbs: ['cadena'], extended: true, dropTable: true, triggers: true, comments: true, databases: true }); const t = r.text.replace(/`cadena`/g, '`cadena_nit`').replace(/Database: cadena\b/, 'Database: cadena_nit'); const tall = t.indexOf('-- Dumping data for table `Reserves`'); st.client.fs[HOME + '/copies/cadena_nit.sql'] = { text: t.slice(0, tall).replace(/\n*$/, '\n') + '--\n', enc: 'utf8', owner: 'alumne', t: '02:17' }; lab.refresca(); } },
          enunciat: 'La còpia és de la base de dades <code>cadena_nit</code> i es va fer amb <code>--databases</code>: porta el seu <code>CREATE DATABASE</code> i el seu <code>USE</code>. Restaura-la i comprova que el client no dona cap error.',
          comprova(st) {
            if (!dbE(st, 'cadena_nit')) return buit('Encara no has restaurat la còpia: no existeix cadena_nit.');
            const e = darrer(st, x => x.tipus === 'restaura');
            if (!e) return buit('Encara no has restaurat la còpia amb el client mysql.');
            if (e.err) return ko('La restauració ha donat un error: ' + e.err);
            return true;
          },
          pista: '<code>mysql -u root -p &lt; ~/copies/cadena_nit.sql</code>. Com que porta <code>CREATE DATABASE</code> i <code>USE</code>, no cal dir la base de dades.',
          solucio: pre('mysql -u root -p < ~/copies/cadena_nit.sql'),
          fes: F(T('mysql -u root -p < ~/copies/cadena_nit.sql')),
          explica: 'Cap error. Però que el client acabi bé només vol dir que les sentències que hi havia eren correctes, no que hi fossin totes.' },
        { tipus: 'number',
          enunciat: 'Fes servir el laboratori del pas anterior per mirar-ho: quantes taules té ara <code>cadena_nit</code>?',
          ok: 3, unitat: 'taules',
          pista: 'Al pas anterior, <code>mysql -u root -p cadena_nit -e "SHOW TABLES"</code>. L\'original en tenia 4.',
          explica: 'Només 3: hi són <code>Clients</code>, <code>Hotels</code> i l\'estructura de <code>Reserves</code>, però no hi ha ni les dades de <code>Reserves</code> ni la taula <code>Serveis</code>.' },
        { tipus: 'lab',
          enunciat: 'Fes la consulta que ho demostra: compta les files de <code>cadena_nit.Reserves</code> amb <code>SELECT COUNT(*)</code>, des del client mysql.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'sql' && /COUNT\s*\(/i.test(x.sql) && /Reserves/i.test(x.sql) && !x.err && (x.dbUs === 'cadena_nit' || /cadena_nit\s*\.\s*`?Reserves/i.test(x.sql)));
            if (!e) return buit('Encara no has comptat les reserves amb SELECT COUNT(*).');
            return true;
          },
          pista: '<code>mysql -u root -p cadena_nit -e "SELECT COUNT(*) FROM Reserves"</code>.',
          solucio: pre('mysql -u root -p cadena_nit -e "SELECT COUNT(*) FROM Reserves"\nmysql -u root -p cadena_nit -e "CHECKSUM TABLE Clients, Hotels, Reserves, Serveis"\ntail -n 3 ~/copies/cadena_nit.sql'),
          fes: F(T('mysql -u root -p cadena_nit -e "SELECT COUNT(*) FROM Reserves"'), T('mysql -u root -p cadena_nit -e "CHECKSUM TABLE Clients, Hotels, Reserves, Serveis"'), T('tail -n 3 ~/copies/cadena_nit.sql')),
          explica: '0 reserves, i <code>CHECKSUM TABLE Serveis</code> diu que la taula no existeix. Mira també <code>tail -n 3</code> del fitxer: no acaba amb la línia <code>-- Dump completed on …</code> que mysqldump escriu en acabar bé.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Quina és la manera més ràpida de sospitar, <b>abans de restaurar</b>, que un fitxer de mysqldump està tallat?',
          ops: ['Mirar si acaba amb la línia «-- Dump completed»', 'Mirar si la primera línia és «-- MySQL dump 10.13»', 'Comprovar que el fitxer ocupa més d\'1 MB al disc', 'Comprovar que no conté cap sentència DROP TABLE'],
          pista: 'mysqldump escriu una cosa al final, només si arriba al final.',
          explica: 'mysqldump escriu <code>-- Dump completed on …</code> en acabar (si no s\'ha fet amb <code>--skip-comments</code>). Si no hi és, la còpia s\'ha interromput. Tot i així, l\'única prova definitiva és restaurar i comptar.' }
      ] },
    /* 5 ------------------------------------------------------------------ */
    { id: 'i5', titol: 'L\'assistent d\'importació de Workbench', icona: '🐬', xp: 45, resum: 'Importa un CSV amb el Table Data Import Wizard, a una taula existent i a una de nova.',
      intro: 'A <code>~/Baixades/serveis_nous.csv</code> hi ha sis serveis nous. El fitxer té una columna, <code>descripcio</code>, que la taula <code>Serveis</code> no té.',
      lab: LAB_WB, escenari: { client: cli('serveis_nous.csv') },
      passos: [
        { tipus: 'lab', html: mostraFitxer('serveis_nous.csv', 4),
          enunciat: 'Amb el <b>Table Data Import Wizard</b>, afegeix els sis serveis a la taula existent <code>cadena.Serveis</code>. La columna <code>descripcio</code> no s\'ha d\'importar.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'wbimport');
            if (!e) return buit('Encara no has fet servir l\'assistent d\'importació.');
            if (e.taula.toLowerCase() !== 'serveis' || e.desti !== 'existent') return ko('Has importat a ' + e.taula + ': s\'havia d\'importar a la taula existent Serveis.');
            const n = cnt(st, 'cadena', 'Serveis');
            if (n !== 21) return ko('Serveis hauria de tenir 15 + 6 = 21 serveis (en té ' + n + ').' + (n > 21 ? ' Has importat el fitxer més d\'una vegada?' : ''));
            if (val(st, 'cadena', 'Serveis', 'nom', 'Bany de vapor privat', 'preu') !== '40.00') return ko('El preu del bany de vapor no és 40.00: revisa la correspondència de columnes.');
            return true;
          },
          pista: 'A l\'esquerra, fes clic a la taula <b>Serveis</b> i tria <i>Table Data Import Wizard</i> (o obre la pestanya). A la configuració, deixa <code>descripcio</code> com a <i>(no importar)</i>.',
          solucio: '<p>Table Data Import Wizard › <code>~/Baixades/serveis_nous.csv</code> › Use existing table: <code>cadena.Serveis</code> › <code>descripcio</code>: (no importar) › Next.</p>',
          fes: F({ wbimp: { path: '~/Baixades/serveis_nous.csv', desti: 'existent', db: 'cadena', taula: 'Serveis', mapa: ['nom', null, 'preu', 'tipus', 'categoria'] } }),
          explica: 'L\'assistent ha assignat les columnes pel nom, i el <code>codi_servei</code>, que no és al fitxer, l\'ha posat l\'<code>AUTO_INCREMENT</code> (16 a 21).' },
        { tipus: 'lab',
          enunciat: 'Ara importa el mateix fitxer a una <b>taula nova</b>, <code>cadena.serveis_proposats</code>, amb totes les columnes, i deixa que l\'assistent triï els tipus.',
          comprova(st) {
            const c = colsDe(st, 'cadena', 'serveis_proposats'); if (!c) return buit('Encara no existeix la taula serveis_proposats.');
            if (cnt(st, 'cadena', 'serveis_proposats') !== 6) return ko('serveis_proposats hauria de tenir les 6 files del fitxer.');
            if (c.length !== 5) return ko('La taula hauria de tenir les 5 columnes del fitxer.');
            return true;
          },
          pista: 'Al segon pas de l\'assistent, tria <i>Create new table</i> i escriu-hi el nom.',
          solucio: '<p>Table Data Import Wizard › <code>~/Baixades/serveis_nous.csv</code> › Create new table: <code>cadena.serveis_proposats</code> › Next.</p>',
          fes: F({ wbimp: { path: '~/Baixades/serveis_nous.csv', desti: 'nova', db: 'cadena', taula: 'serveis_proposats' } }),
          explica: 'Fes <code>DESCRIBE serveis_proposats</code> a l\'editor SQL: l\'assistent ha creat <code>preu</code> com a <code>double</code> i els textos com a <code>text</code>, sense clau primària.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Per què no és bona idea deixar la taula nova tal com l\'ha creada l\'assistent?',
          ops: ['No té clau primària i fa servir double per a un preu', 'Els noms de les columnes no coincideixen amb el fitxer', 'Ha convertit tots els textos a majúscules', 'Ha ordenat les files de manera alfabètica'],
          pista: 'Mira el DESCRIBE: quina columna identifica cada fila? Quin tipus té el preu?',
          explica: 'L\'assistent endevina els tipus amb unes poques files: <code>double</code> per als imports (arrodoniments de coma flotant), <code>text</code> per a tot i cap clau. Per a dades de veritat, crea abans la taula amb els tipus bons.' }
      ] },
    /* 6 ------------------------------------------------------------------ */
    { id: 'i6', titol: 'L\'assistent que es deixa files', icona: '🕳️', xp: 50, resum: 'Comprova com l\'assistent salta les files que no pot convertir, i carrega-les a una taula provisional.',
      intro: 'El CRM ha exportat els clients a <code>~/Baixades/clients_crm.csv</code>, amb el format d\'un full de càlcul en català. A <code>cadena</code> ja hi ha la taula <code>Client_CRM</code>, amb tipus <code>DATE</code> i <code>DECIMAL</code>.',
      lab: LAB_WB, escenari: { client: cli('clients_crm.csv') },
      passos: [
        { tipus: 'lab', html: mostraFitxer('clients_crm.csv', 4),
          prepara(lab, st) { prep(st, 'crm', 'cadena', [CRM]); lab.refresca(); },
          enunciat: 'Importa el fitxer a la taula existent <code>Client_CRM</code> amb el <b>Table Data Import Wizard</b> i mira el resultat.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'wbimport');
            if (!e) return buit('Encara no has fet servir l\'assistent d\'importació.');
            if (e.taula.toLowerCase() !== 'client_crm') return ko('Has d\'importar-lo a la taula existent Client_CRM.');
            return true;
          },
          pista: 'Fes clic a <b>Client_CRM</b> i tria <i>Table Data Import Wizard</i>.',
          solucio: '<p>Table Data Import Wizard › <code>~/Baixades/clients_crm.csv</code> › Use existing table: <code>cadena.Client_CRM</code> › Next.</p>',
          fes: F({ wbimp: { path: '~/Baixades/clients_crm.csv', desti: 'existent', db: 'cadena', taula: 'Client_CRM' } }),
          explica: 'Mira el resultat de l\'assistent i obre el registre de files que han fallat.' },
        { tipus: 'number',
          enunciat: 'Quants clients ha importat l\'assistent?',
          ok: 0, unitat: 'clients',
          pista: 'És el que diu el missatge final: «… records imported».',
          explica: 'Cap. Totes les files tenen una data <code>dd/mm/aaaa</code> o un saldo amb coma decimal, i en mode estricte cada <code>INSERT</code> falla. L\'assistent salta les files que fallen i continua: si no mires el registre, ni te n\'adones.' },
        { tipus: 'lab',
          enunciat: 'Fes servir l\'assistent per carregar el fitxer <b>tal com és</b> a una taula provisional nova, <code>stg_crm</code>, amb totes les columnes de tipus <code>text</code>.',
          comprova(st) {
            const c = colsDe(st, 'cadena', 'stg_crm'); if (!c) return buit('Encara no existeix la taula stg_crm.');
            const n = cnt(st, 'cadena', 'stg_crm');
            if (n !== 8) return ko('stg_crm hauria de tenir els 8 clients (en té ' + n + '). Si alguna columna no és text, l\'assistent salta files.');
            if (c.some(x => x.k !== 'str')) return ko('Totes les columnes de la taula provisional han de ser de text (ara ' + c.filter(x => x.k !== 'str').map(x => x.c).join(', ') + ' no ho és).');
            return true;
          },
          pista: 'Al pas <i>Configure Import Settings</i>, canvia el <i>Field Type</i> de totes les columnes a <code>text</code>.',
          solucio: '<p>Table Data Import Wizard › Create new table: <code>cadena.stg_crm</code> › a la configuració, totes les columnes com a <code>text</code> › Next.</p>',
          fes: F({ wbimp: { path: '~/Baixades/clients_crm.csv', desti: 'nova', db: 'cadena', taula: 'stg_crm', tipus: ['text', 'text', 'text', 'text', 'text', 'text', 'text', 'text'] } }),
          explica: 'Amb columnes de text no falla res: les dades arriben tal com són. Ara es poden mirar i transformar amb SQL (ho faràs a l\'activitat 14). És l\'estratègia de la taula provisional de l\'apartat 6.4.' }
      ] },
    /* 7 ------------------------------------------------------------------ */
    { id: 'i7', titol: 'El primer LOAD DATA', icona: '🚛', xp: 55, resum: 'Carrega un CSV amb LOAD DATA LOCAL i salta una columna amb una variable.',
      intro: 'Tornem a <code>~/Baixades/serveis_nous.csv</code>, ara amb SQL. L\'administrador ja ha activat <code>local_infile</code> al servidor; al client, l\'has d\'activar tu.',
      lab: LAB, escenari: { client: cli('serveis_nous.csv') },
      passos: [
        { tipus: 'buits', html: mostraFitxer('serveis_nous.csv', 3),
          enunciat: 'Completa la sentència per carregar el fitxer a <code>Serveis</code> sense la descripció.',
          plantilla: 'LOAD DATA {0} INFILE \'~/Baixades/serveis_nous.csv\'\nINTO TABLE Serveis\nFIELDS TERMINATED BY \';\' OPTIONALLY ENCLOSED BY {1}\nIGNORE {2} LINES\n(nom, {3}, preu, tipus, categoria);',
          opcions: [['LOCAL', 'REMOTE', 'CLIENT', 'FILE'], ['\'"\'', '\';\'', '\'\\n\'', '\'\\\\\''], ['1', '0', '6', '2'], ['@descripcio', 'descripcio', 'NULL', 'DEFAULT']],
          ok: [0, 0, 0, 0],
          pista: 'La primera línia del fitxer són els noms. Una columna del fitxer que no vols es llegeix en una variable d\'usuari.',
          explica: 'La llista final diu on va cada camp del fitxer, en ordre. <code>@descripcio</code> és una variable: el valor es llegeix però no es desa enlloc.' },
        { tipus: 'lab',
          prepara(lab, st) { st.server.localInfile = true; lab.refresca(); },
          enunciat: 'Executa-la des del client <code>mysql</code> (a la base de dades <code>cadena</code>). Recorda que el client també ha de permetre <code>LOCAL</code>.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'load');
            if (!e) { const er = darrer(st, x => x.tipus === 'sql' && x.err && /LOAD/i.test(x.sql)); return er ? ko('El LOAD DATA ha fallat: ERROR ' + er.err.codi + ': ' + er.err.msg + (er.err.codi === 2068 ? ' Entra al client amb --local-infile=1.' : '')) : buit('Encara no has executat cap LOAD DATA.'); }
            const n = cnt(st, 'cadena', 'Serveis');
            if (n !== 21) return ko('Serveis hauria de tenir 21 serveis (en té ' + n + ').' + (n === 22 ? ' Has carregat també la línia de capçalera?' : n > 22 ? ' Has carregat el fitxer més d\'una vegada?' : ''));
            if ((files(st, 'cadena', 'Serveis') || []).some(r => /"/.test(r[1]))) return ko('Hi ha noms amb cometes: falta OPTIONALLY ENCLOSED BY \'"\'.');
            if (val(st, 'cadena', 'Serveis', 'nom', 'Pícnic per a excursions', 'preu') !== '14.50') return ko('El pícnic hauria de costar 14.50: la descripció ha anat a parar a la columna equivocada?');
            if (nAv(e)) return ko('La càrrega ha donat ' + e.avisos + ' avisos. Mira-los amb SHOW WARNINGS.');
            return true;
          },
          pista: '<code>mysql --local-infile=1 -u root -p cadena</code> i, a dins, la sentència del pas anterior.',
          solucio: pre('mysql --local-infile=1 -u root -p cadena\nmysql> LOAD DATA LOCAL INFILE \'~/Baixades/serveis_nous.csv\'\n    -> INTO TABLE Serveis\n    -> FIELDS TERMINATED BY \';\' OPTIONALLY ENCLOSED BY \'"\'\n    -> IGNORE 1 LINES\n    -> (nom, @descripcio, preu, tipus, categoria);'),
          fes: F(...MYSQL('cadena', 'LOAD DATA LOCAL INFILE \'~/Baixades/serveis_nous.csv\' INTO TABLE Serveis FIELDS TERMINATED BY \';\' OPTIONALLY ENCLOSED BY \'"\' IGNORE 1 LINES (nom, @descripcio, preu, tipus, categoria);')),
          explica: 'El missatge <code>Records: 6  Deleted: 0  Skipped: 0  Warnings: 0</code> és el que has de buscar sempre: totes les files llegides, cap saltada i cap avís.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Si t\'haguessis descuidat <code>IGNORE 1 LINES</code>, què hauria passat amb la primera línia?',
          ops: ['S\'hauria inserit com un servei, amb preu 0 i avisos', 'MySQL l\'hauria detectada com a capçalera i saltada', 'La càrrega s\'hauria aturat a la primera línia amb un error', 'S\'hauria desat a la taula com a fila de capçalera'],
          pista: 'Amb LOCAL, els valors que no es poden convertir no aturen la càrrega.',
          explica: 'LOAD DATA no sap què és una capçalera. Hauria inserit un servei anomenat «nom» amb el preu convertit a 0.00 i un avís <code>1366 Incorrect decimal value</code>.' }
      ] },
    /* 8 ------------------------------------------------------------------ */
    { id: 'i8', titol: 'INFILE o LOCAL INFILE?', icona: '🔐', xp: 55, resum: 'Interpreta els errors de permisos i activa LOCAL al servidor, al client i a Workbench.',
      intro: '<code>hotels_nous.csv</code> és a dos llocs: al teu portàtil (<code>~/Baixades</code>) i al servidor (<code>' + SRV + '</code>). Aquest servidor té <code>local_infile</code> desactivat, com ve per defecte a MySQL 8.0.',
      lab: LAB, escenari: { client: cli('hotels_nous.csv'), server: srv('hotels_nous.csv') },
      passos: [
        { tipus: 'match',
          enunciat: 'Relaciona cada error amb la seva causa.',
          elements: ['ERROR 3948: Loading local data is disabled; this must be enabled on both the client and server sides', 'ERROR 2068: LOAD DATA LOCAL INFILE file request rejected due to restrictions on access', 'ERROR 1290: The MySQL server is running with the --secure-file-priv option', 'ERROR 13: Can\'t get stat of \'/var/lib/mysql-files/hotel.csv\'', 'ERROR 1045: Access denied for user \'copies\'@\'portatil\''],
          opcions: ['El servidor té local_infile = OFF', 'El client no s\'ha engegat amb --local-infile=1', 'El fitxer no és a la carpeta permesa del servidor', 'El fitxer no existeix al servidor', 'L\'usuari no té el privilegi FILE', 'La taula de destinació no existeix'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Els errors de LOCAL parlen del client i del servidor; els d\'INFILE, de la carpeta i del privilegi FILE.',
          explica: 'Per a <code>LOCAL</code> cal permís als dos costats: <code>SET GLOBAL local_infile = 1</code> al servidor i l\'opció del client. Per a <code>INFILE</code>, el fitxer ha de ser a <code>secure_file_priv</code> i l\'usuari ha de tenir <code>FILE</code>.' },
        { tipus: 'lab',
          enunciat: 'Carrega el fitxer <b>del portàtil</b> a <code>cadena.Hotels</code> amb <code>LOAD DATA LOCAL</code>. Abans hauràs d\'activar <code>local_infile</code> al servidor (com a <code>root</code>) i al client.',
          comprova(st) {
            if (!st.server.localInfile) return buit('El servidor encara té local_infile = OFF. Activa-ho amb SET GLOBAL.');
            const e = darrer(st, x => x.tipus === 'load' && x.local);
            if (!e) return buit('Encara no has carregat el fitxer amb LOAD DATA LOCAL.');
            if (!fila(st, 'cadena', 'Hotels', 'codi_hotel', 103)) return ko('No trobo l\'hotel 103 a Hotels.');
            if (cnt(st, 'cadena', 'Hotels') !== 9) return ko('Hotels hauria de tenir 6 + 3 = 9 hotels (en té ' + cnt(st, 'cadena', 'Hotels') + ').');
            return true;
          },
          pista: '<code>mysql -u root -p -e "SET GLOBAL local_infile = 1"</code> i, després, <code>mysql --local-infile=1 -u root -p cadena</code> amb el LOAD DATA (separador <code>;</code> i <code>IGNORE 1 LINES</code>).',
          solucio: pre('mysql -u root -p -e "SET GLOBAL local_infile = 1"\nmysql --local-infile=1 -u root -p cadena\nmysql> LOAD DATA LOCAL INFILE \'~/Baixades/hotels_nous.csv\'\n    -> INTO TABLE Hotels FIELDS TERMINATED BY \';\' IGNORE 1 LINES;'),
          fes: F(T('mysql -u root -p -e "SET GLOBAL local_infile = 1"'), ...MYSQL('cadena', 'LOAD DATA LOCAL INFILE \'~/Baixades/hotels_nous.csv\' INTO TABLE Hotels FIELDS TERMINATED BY \';\' IGNORE 1 LINES;')),
          explica: '<code>SET GLOBAL</code> dura fins que es reinicia el servidor. Per fer-ho permanent, s\'escriu <code>local_infile = 1</code> al fitxer de configuració (<code>my.cnf</code>).' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'i8c', 'cadena', ['CREATE TABLE IF NOT EXISTS hotels_copia LIKE Hotels']); lab.refresca(); },
          enunciat: 'Ara carrega <b>la còpia del servidor</b> (<code>' + SRV + 'hotels_nous.csv</code>) a la taula buida <code>hotels_copia</code>, aquesta vegada <b>sense</b> <code>LOCAL</code>.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'load' && !x.local && /hotels_copia/i.test(x.taula));
            if (!e) return buit('Encara no has carregat hotels_copia amb LOAD DATA INFILE (sense LOCAL).');
            if (cnt(st, 'cadena', 'hotels_copia') !== 3) return ko('hotels_copia hauria de tenir 3 hotels.');
            return true;
          },
          pista: 'Amb <code>LOAD DATA INFILE</code> el camí és el del disc del servidor: <code>\'' + SRV + 'hotels_nous.csv\'</code>.',
          solucio: pre('LOAD DATA INFILE \'' + SRV + 'hotels_nous.csv\'\nINTO TABLE hotels_copia FIELDS TERMINATED BY \';\' IGNORE 1 LINES;'),
          fes: F(...MYSQL('cadena', 'LOAD DATA INFILE \'' + SRV + 'hotels_nous.csv\' INTO TABLE hotels_copia FIELDS TERMINATED BY \';\' IGNORE 1 LINES;')),
          explica: 'Sense <code>LOCAL</code> no cal <code>local_infile</code>, però sí que el fitxer sigui a <code>secure_file_priv</code> i que l\'usuari tingui el privilegi <code>FILE</code>.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'i8d', 'cadena', ['TRUNCATE TABLE hotels_copia']); lab.refresca(); },
          enunciat: 'Hem buidat <code>hotels_copia</code>. Torna-la a omplir amb el fitxer <b>del portàtil</b>, ara des de l\'editor SQL de <b>Workbench</b>.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'load' && x.local && x.on === 'wb' && /hotels_copia/i.test(x.taula));
            if (!e) { const er = darrer(st, x => x.tipus === 'sql' && x.on === 'wb' && x.err && /LOAD/i.test(x.sql)); return er ? ko('Workbench ha donat l\'error ' + er.err.codi + '.' + (er.err.codi === 2068 ? ' A Workbench, l\'opció del client es posa a la connexió: ⚙ Connexió › Advanced › Others: OPT_LOCAL_INFILE=1.' : '')) : buit('Encara no has fet el LOAD DATA LOCAL des de Workbench.'); }
            if (cnt(st, 'cadena', 'hotels_copia') !== 3) return ko('hotels_copia hauria de tenir 3 hotels.');
            return true;
          },
          pista: 'Workbench també és un client: a la connexió (⚙ Connexió › Advanced › Others) cal <code>OPT_LOCAL_INFILE=1</code>.',
          solucio: '<p>⚙ Connexió › Others: <code>OPT_LOCAL_INFILE=1</code> › Close &amp; reconnect. Després, a l\'editor SQL:</p>' + pre('LOAD DATA LOCAL INFILE \'/home/alumne/Baixades/hotels_nous.csv\'\nINTO TABLE hotels_copia FIELDS TERMINATED BY \';\' IGNORE 1 LINES;'),
          fes: F({ wbcon: 'OPT_LOCAL_INFILE=1' }, WB('LOAD DATA LOCAL INFILE \'/home/alumne/Baixades/hotels_nous.csv\' INTO TABLE hotels_copia FIELDS TERMINATED BY \';\' IGNORE 1 LINES;')),
          explica: 'És el mateix permís que <code>--local-infile=1</code> del client de terminal: Workbench el demana en l\'opció de connexió <code>OPT_LOCAL_INFILE=1</code>.' }
      ] },
    /* 9 ------------------------------------------------------------------ */
    { id: 'i9', titol: 'Una càrrega que no avisa en veu alta', icona: '⚠️', xp: 60, resum: 'Carrega un CSV sense transformar-lo i descobreix-ne els danys amb SHOW WARNINGS.',
      intro: 'Tornem al fitxer del CRM. Algú ha fet la càrrega a corre-cuita, sense mirar el format de les dates ni dels imports.',
      lab: LAB_T, escenari: { client: cli('clients_crm.csv') },
      passos: [
        { tipus: 'lab', html: mostraFitxer('clients_crm.csv', 9),
          prepara(lab, st) { st.server.localInfile = true; prep(st, 'crm', 'cadena', [CRM]); lab.refresca(); },
          enunciat: 'Carrega el fitxer a <code>Client_CRM</code> amb <code>LOAD DATA LOCAL</code>, separador <code>;</code>, textos entre cometes, línies <code>\\r\\n</code> i sense la capçalera, <b>sense cap transformació</b>. Després, mira els avisos amb <code>SHOW WARNINGS</code>.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'load' && /client_crm/i.test(x.taula));
            if (!e) return buit('Encara no has carregat Client_CRM.');
            if (e.inserides !== 8) return ko('S\'han d\'haver carregat les 8 files (se n\'han carregat ' + e.inserides + ').');
            if (e.opts.set.length) return ko('En aquesta activitat la càrrega es fa sense SET: volem veure què passa.');
            if (!reg(st, x => x.tipus === 'sql' && /^SHOW\s+WARNINGS/i.test(x.sql) && x.n > e.n).length) return buit('Ara mira els avisos amb SHOW WARNINGS (dins del mateix client, just després de la càrrega).');
            return true;
          },
          pista: 'Entra amb <code>mysql --local-infile=1 -u root -p cadena</code>, fes el LOAD DATA i, tot seguit, <code>SHOW WARNINGS;</code>.',
          solucio: pre(CRM_LOAD + ';\nSHOW WARNINGS;'),
          fes: F(...MYSQL('cadena', CRM_LOAD.replace(/\n/g, ' ') + ';', 'SHOW WARNINGS;')),
          explica: 'Fixa\'t en el missatge: <code>Records: 8  Deleted: 0  Skipped: 0  Warnings: 25</code>. Amb <code>LOCAL</code>, MySQL fa com amb <code>IGNORE</code>: converteix com pot, avisa i continua.' },
        { tipus: 'number',
          enunciat: 'Fes un <code>SELECT</code> a <code>Client_CRM</code>. Quin saldo ha quedat a la Marta (C001), que al fitxer té <code>1.234,50</code>?',
          ok: 1.23, unitat: '€',
          pista: 'MySQL llegeix el número fins on pot: el punt és decimal i la coma ja no és un número.',
          explica: '<code>1.234,50</code> s\'ha llegit com a 1.234 (el punt és el separador decimal de MySQL) i s\'ha arrodonit a 1.23. Una errada de mil euros, amb una simple nota a SHOW WARNINGS.' },
        { tipus: 'match',
          enunciat: 'Relaciona cada avís amb el que ha passat a la columna.',
          elements: ['1265 Data truncated for column \'data_alta\'', 'Note 1265 Data truncated for column \'saldo\'', '1366 Incorrect integer value: \'Sí\' for column \'vip\''],
          opcions: ['La data dd/mm/aaaa ha quedat 0000-00-00', 'El saldo s\'ha tallat a la coma', '«Sí» no és un número i vip ha quedat 0', 'El telèfon «NULL» ha quedat NULL', 'El nom ha perdut les cometes'],
          ok: [0, 1, 2],
          pista: 'Mira quin valor hi ha a cada columna al SELECT.',
          explica: 'Cap d\'aquests valors és el bo, i la càrrega diu «Query OK». Per això, després d\'una importació, sempre cal mirar el nombre d\'avisos i, si n\'hi ha, <code>SHOW WARNINGS</code>.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què aquesta càrrega no s\'ha aturat, si hi ha 25 avisos?',
          ops: ['Amb LOCAL, els errors de conversió passen a ser avisos', 'Perquè la taula no té cap columna declarada NOT NULL', 'Perquè el mode estricte no s\'aplica mai a LOAD DATA', 'Perquè el fitxer és en UTF-8 i per tant no hi ha errors'],
          pista: 'Recorda la diferència entre LOCAL i sense LOCAL a l\'apartat 6.3.',
          explica: 'Amb <code>LOCAL</code> (o amb <code>IGNORE</code>), MySQL tracta els errors de conversió com a avisos. Sense <code>LOCAL</code> i en mode estricte, la mateixa càrrega s\'hauria aturat a la primera fila amb <code>ERROR 1292: Incorrect date value</code>.' }
      ] },
    /* 10 ----------------------------------------------------------------- */
    { id: 'i10', titol: 'Dates, decimals i booleans al seu lloc', icona: '🛠️', xp: 65, resum: 'Transforma les columnes mentre es carreguen amb variables i SET.',
      intro: 'La mateixa càrrega del CRM, ara ben feta: cada columna problemàtica es llegeix en una variable i es converteix amb <code>SET</code>.',
      lab: LAB_T, escenari: { client: cli('clients_crm.csv') },
      passos: [
        { tipus: 'buits',
          enunciat: 'Completa la part de transformació de la sentència.',
          plantilla: "(codi, nom, cognoms, @email, @data_alta, @saldo, @telefon, @vip)\nSET email     = LOWER({0}(@email)),\n    data_alta = STR_TO_DATE(NULLIF(@data_alta, ''), '{1}'),\n    saldo     = REPLACE(REPLACE(@saldo, '.', ''), {2}, '.'),\n    telefon   = NULLIF(NULLIF(@telefon, ''), {3}),\n    vip       = (@vip = 'Sí');",
          opcions: [['TRIM', 'UPPER', 'LEFT', 'CHAR'], ['%d/%m/%Y', '%Y-%m-%d', '%m/%d/%Y', '%d-%m-%y'], ["','", "';'", "' '", "'.'"], ["'NULL'", "''", 'NULL', "'0'"]],
          ok: [0, 0, 0, 0],
          pista: 'Les dates són <code>03/02/2025</code> (dia, mes, any de 4 xifres). El fitxer té telèfons buits i el text <code>NULL</code>.',
          explica: 'Primer es treu el punt de milers i després la coma passa a ser el punt decimal. <code>NULLIF(x, y)</code> retorna NULL si <code>x = y</code>: encadenant-ne dos, tant el buit com el text «NULL» queden NULL.' },
        { tipus: 'lab',
          prepara(lab, st) { st.server.localInfile = true; prep(st, 'crm', 'cadena', [CRM]); lab.refresca(); },
          enunciat: 'Carrega <code>~/Baixades/clients_crm.csv</code> a <code>Client_CRM</code> amb aquestes transformacions. La càrrega no ha de donar cap avís.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'load' && /client_crm/i.test(x.taula));
            if (!e) return buit('Encara no has carregat Client_CRM.');
            const r = crmBo(st); if (r !== true) return r;
            if (nAv(e)) return ko('La darrera càrrega ha donat ' + e.avisos + ' avisos. Mira-los amb SHOW WARNINGS, buida la taula (TRUNCATE) i torna-hi.');
            return true;
          },
          pista: 'Fes servir les opcions de fitxer de l\'activitat anterior i afegeix-hi la llista de columnes amb el <code>SET</code>. Si t\'equivoques, <code>TRUNCATE TABLE Client_CRM</code> i torna-hi.',
          solucio: pre(CRM_LOAD + '\n' + CRM_SET + ';'),
          fes: F(...MYSQL('cadena', 'TRUNCATE TABLE Client_CRM;', (CRM_LOAD + ' ' + CRM_SET).replace(/\n/g, ' ') + ';')),
          explica: 'Ara <code>Warnings: 0</code>. <code>(@vip = \'Sí\')</code> és una comparació: val 1 si és certa i 0 si no, que és exactament el que guarda un <code>BOOLEAN</code>.' }
      ] },
    /* 11 ----------------------------------------------------------------- */
    { id: 'i11', titol: 'Formats locals a tipus de MySQL', icona: '📅', xp: 60, resum: 'Prova STR_TO_DATE i REPLACE amb SELECT i converteix una taula de text a tipus de veritat.',
      intro: 'A <code>cadena</code> hi ha la taula <code>formats</code>, amb dates i imports copiats d\'un full de càlcul, tot com a text.',
      lab: LAB,
      passos: [
        { tipus: 'tria', opcions: ['Retorna una data', 'Retorna NULL (i un avís)'],
          enunciat: 'Què retorna cada crida? Si en dubtes, prova-ho al laboratori del pas següent.',
          elements: ["STR_TO_DATE('03/02/2025', '%d/%m/%Y')", "STR_TO_DATE('1/7/2026', '%d/%m/%Y')", "STR_TO_DATE('31/02/2026', '%d/%m/%Y')", "STR_TO_DATE('03-02-2025', '%d/%m/%Y')", "STR_TO_DATE('3/5/26', '%e/%c/%y')", "STR_TO_DATE('2025/02/03', '%d/%m/%Y')"],
          ok: [0, 0, 1, 1, 0, 1],
          pista: 'El 31 de febrer no existeix. Els separadors del format han de coincidir amb els del text.',
          explica: '<code>%d</code> i <code>%m</code> admeten una o dues xifres. Quan el text no encaixa amb el format o la data no existeix, STR_TO_DATE retorna NULL amb l\'avís <code>1411</code>; dins d\'un INSERT en mode estricte, aquest avís és un error.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'i11', 'cadena', ['CREATE TABLE formats (id INT PRIMARY KEY, data_txt VARCHAR(20), import_txt VARCHAR(20))', "INSERT INTO formats VALUES (1, '03/02/2025', '1.234,50'), (2, '15/11/2024', '89,90'), (3, '1/7/2026', '12.500,00'), (4, '28/06/2026', '0,00')"]); lab.refresca(); },
          enunciat: 'Crea la taula <code>formats_ok</code> (<code>id INT PRIMARY KEY, data DATE, import DECIMAL(10,2)</code>) i omple-la amb un <code>INSERT ... SELECT</code> des de <code>formats</code> que converteixi cada valor.',
          comprova(st) {
            const c = colsDe(st, 'cadena', 'formats_ok'); if (!c) return buit('Encara no existeix la taula formats_ok.');
            const k = n => (c.find(x => x.c.toLowerCase() === n) || {});
            if (k('data').k !== 'date') return ko('La columna data de formats_ok ha de ser de tipus DATE.');
            if (k('import').k !== 'dec' || k('import').s !== 2) return ko('La columna import ha de ser DECIMAL(10,2).');
            const r = files(st, 'cadena', 'formats_ok'); if (!r.length) return buit('formats_ok encara és buida.');
            const esp = { 1: ['2025-02-03', '1234.50'], 2: ['2024-11-15', '89.90'], 3: ['2026-07-01', '12500.00'], 4: ['2026-06-28', '0.00'] };
            const ii = c.findIndex(x => x.c.toLowerCase() === 'id'), id = c.findIndex(x => x.c.toLowerCase() === 'data'), im = c.findIndex(x => x.c.toLowerCase() === 'import');
            for (const x of r) { const e = esp[x[ii]]; if (!e) continue; if (x[id] !== e[0]) return ko('La fila ' + x[ii] + ' té la data ' + x[id] + ' i hauria de ser ' + e[0] + '.'); if (x[im] !== e[1]) return ko('La fila ' + x[ii] + ' té l\'import ' + x[im] + ' i hauria de ser ' + e[1] + '.'); }
            if (r.length !== 4) return ko('formats_ok hauria de tenir 4 files.');
            return true;
          },
          pista: '<code>STR_TO_DATE(data_txt, \'%d/%m/%Y\')</code> i <code>REPLACE(REPLACE(import_txt, \'.\', \'\'), \',\', \'.\')</code>. Primer el punt i després la coma: per què?',
          solucio: pre("CREATE TABLE formats_ok (id INT PRIMARY KEY, data DATE, import DECIMAL(10,2));\nINSERT INTO formats_ok\nSELECT id,\n       STR_TO_DATE(data_txt, '%d/%m/%Y'),\n       REPLACE(REPLACE(import_txt, '.', ''), ',', '.')\nFROM formats;"),
          fes: F(WB("CREATE TABLE formats_ok (id INT PRIMARY KEY, data DATE, import DECIMAL(10,2));\nINSERT INTO formats_ok SELECT id, STR_TO_DATE(data_txt, '%d/%m/%Y'), REPLACE(REPLACE(import_txt, '.', ''), ',', '.') FROM formats;")),
          explica: 'Si canvies primer la coma per un punt, <code>1.234,50</code> es converteix en <code>1.234.50</code>, que no és cap número. L\'ordre de les funcions importa.' }
      ] },
    /* 12 ----------------------------------------------------------------- */
    { id: 'i12', titol: 'NULL, buits i codis', icona: '🈳', xp: 65, resum: 'Distingeix els valors que falten, recupera zeros perduts i tradueix codis.',
      intro: 'L\'empresa d\'excursions ens passa els guies a <code>~/Baixades/guies.csv</code>. A <code>cadena</code> hi ha la taula <code>Guia</code>.',
      lab: LAB, escenari: { client: cli('guies.csv') },
      passos: [
        { tipus: 'match', html: mostraFitxer('guies.csv'),
          enunciat: 'Si es carrega el fitxer sense transformar, què queda a la base de dades per a cada valor del fitxer?',
          elements: ['Un telèfon buit (;;)', 'El text NULL', 'Un guió (-)', 'El codi postal 7001', 'El tipus I en una columna ENUM(\'intern\',\'ocasional\',\'extern\')'],
          opcions: ['Una cadena buida', 'El text «NULL»', 'El text «-»', '7001, sense el zero', 'Una cadena buida i un avís', 'NULL'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Sense ENCLOSED BY, només <code>\\N</code> es llegeix com a NULL.',
          explica: 'Cap dels tres valors que vol dir «no en tinc» es converteix en NULL tot sol, i el codi postal ha perdut el zero perquè al full de càlcul era un número. S\'ha de fer explícit amb <code>SET</code>.' },
        { tipus: 'lab',
          prepara(lab, st) { st.server.localInfile = true; prep(st, 'i12', 'cadena', ["CREATE TABLE Guia (codi INT PRIMARY KEY, nom VARCHAR(60) NOT NULL, telefon VARCHAR(15) NULL, cp CHAR(5) NOT NULL, tipus ENUM('intern','ocasional','extern') NOT NULL, actiu BOOLEAN NOT NULL)"]); lab.refresca(); },
          enunciat: 'Carrega el fitxer a <code>Guia</code> de manera que: els noms no tinguin espais al principi ni al final; els telèfons buits, «NULL» o «-» siguin <code>NULL</code>; el codi postal tingui 5 xifres; <code>I</code>, <code>O</code> i <code>P</code> siguin <code>intern</code>, <code>ocasional</code> i <code>extern</code>; i <code>actiu</code> sigui 1 per a «Sí» i «S».',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'load' && /guia/i.test(x.taula)); if (!e) return buit('Encara no has carregat Guia.');
            const r = files(st, 'cadena', 'Guia'); if (r.length !== 5) return ko('Guia hauria de tenir els 5 guies (en té ' + r.length + ').');
            const g = (c, k) => val(st, 'cadena', 'Guia', 'codi', c, k);
            if (g(1, 'nom') !== 'Xavier Coll Mir' || g(4, 'nom') !== 'Bel Alemany Mas') return ko('Hi ha noms amb espais al principi o al final.');
            if ([2, 3, 4].some(c => g(c, 'telefon') !== null)) return ko('Els telèfons dels guies 2, 3 i 4 han de ser NULL.');
            if (g(1, 'telefon') !== '611200301') return ko('El telèfon del guia 1 s\'ha perdut.');
            if (r.some(x => !/^\d{5}$/.test(x[3])) || g(1, 'cp') !== '07001') return ko('Els codis postals han de tenir 5 xifres (07001, no 7001).');
            if (g(1, 'tipus') !== 'intern' || g(2, 'tipus') !== 'ocasional' || g(3, 'tipus') !== 'extern') return ko('Els tipus no s\'han traduït bé: I → intern, O → ocasional, P → extern.');
            if (r.map(x => x[5]).join('') !== '10110') return ko('actiu ha de ser 1 per a «Sí» i «S», i 0 per a «No».');
            if (nAv(e)) return ko('La càrrega ha donat ' + e.avisos + ' avisos (SHOW WARNINGS). Buida la taula i torna-hi.');
            return true;
          },
          pista: '<code>NULLIF</code> encadenats per als telèfons, <code>LPAD(@cp, 5, \'0\')</code>, un <code>CASE</code> per al tipus i <code>@actiu IN (\'Sí\', \'S\')</code>.',
          solucio: pre("LOAD DATA LOCAL INFILE '~/Baixades/guies.csv'\nINTO TABLE Guia\nFIELDS TERMINATED BY ';'\nIGNORE 1 LINES\n(codi, @nom, @tel, @cp, @tipus, @actiu)\nSET nom     = TRIM(@nom),\n    telefon = NULLIF(NULLIF(NULLIF(TRIM(@tel), ''), 'NULL'), '-'),\n    cp      = LPAD(@cp, 5, '0'),\n    tipus   = CASE @tipus WHEN 'I' THEN 'intern'\n                          WHEN 'O' THEN 'ocasional'\n                          ELSE 'extern' END,\n    actiu   = (@actiu IN ('Sí', 'S'));"),
          fes: F(...MYSQL('cadena', 'TRUNCATE TABLE Guia;', "LOAD DATA LOCAL INFILE '~/Baixades/guies.csv' INTO TABLE Guia FIELDS TERMINATED BY ';' IGNORE 1 LINES (codi, @nom, @tel, @cp, @tipus, @actiu) SET nom = TRIM(@nom), telefon = NULLIF(NULLIF(NULLIF(TRIM(@tel), ''), 'NULL'), '-'), cp = LPAD(@cp, 5, '0'), tipus = CASE @tipus WHEN 'I' THEN 'intern' WHEN 'O' THEN 'ocasional' ELSE 'extern' END, actiu = (@actiu IN ('Sí', 'S'));")),
          explica: 'Un codi postal, un telèfon o un DNI són <b>codis</b>, no números: per això es guarden com a text. Si el CSV ve d\'un full de càlcul, és habitual que hagin perdut els zeros de l\'esquerra.' }
      ] },
    /* 13 ----------------------------------------------------------------- */
    { id: 'i13', titol: 'Files que ja hi són', icona: '♊', xp: 70, resum: 'Decideix què fer amb les claus duplicades: aturar-se, saltar, substituir o actualitzar.',
      intro: 'El departament comercial ha enviat <code>' + SRV + 'serveis_actualitzats.csv</code>: hi ha dos serveis que ja existeixen (2 i 3), amb el preu nou, i dos de nous (16 i 17).',
      lab: LAB, escenari: { server: srv('serveis_actualitzats.csv') },
      passos: [
        { tipus: 'match', html: mostraFitxer('serveis_actualitzats.csv'),
          enunciat: 'Què passa amb aquest fitxer segons com es carregui amb <code>LOAD DATA INFILE</code> (sense LOCAL)?',
          elements: ['Sense cap paraula clau', 'Amb IGNORE', 'Amb REPLACE'],
          opcions: ['Error 1062 i no es carrega res', 'Es carreguen el 16 i el 17; el 2 i el 3 conserven el preu antic', 'Se substitueixen el 2 i el 3 i s\'afegeixen el 16 i el 17', 'Es carreguen el 16 i el 17 i el 2 i el 3 queden repetits'],
          ok: [0, 1, 2],
          pista: 'Una clau primària no pot quedar mai repetida.',
          explica: 'Sense paraula clau, el primer duplicat atura la sentència i, com que és una sola transacció, es desfà tot. <code>IGNORE</code> salta els duplicats (amb un avís) i <code>REPLACE</code> esborra la fila antiga i insereix la nova.' },
        { tipus: 'lab',
          enunciat: 'Actualitza <code>Serveis</code> amb el fitxer: el 2 i el 3 han de quedar amb el preu nou i s\'hi han d\'afegir el 16 i el 17.',
          comprova(st) {
            const e = darrer(st, x => (x.tipus === 'load' || x.tipus === 'insert') && /serveis/i.test(x.taula)); if (!e) return buit('Encara no has carregat el fitxer.');
            if (cnt(st, 'cadena', 'Serveis') !== 17) return ko('Serveis hauria de tenir 17 serveis (en té ' + cnt(st, 'cadena', 'Serveis') + ').');
            if (val(st, 'cadena', 'Serveis', 'codi_servei', 2, 'preu') !== '17.50' || val(st, 'cadena', 'Serveis', 'codi_servei', 3, 'preu') !== '39.00') return ko('El 2 i el 3 no tenen el preu nou (17.50 i 39.00). Has fet servir IGNORE?');
            return true;
          },
          pista: '<code>LOAD DATA INFILE \'' + SRV + 'serveis_actualitzats.csv\' REPLACE INTO TABLE Serveis …</code>',
          solucio: pre("LOAD DATA INFILE '" + SRV + "serveis_actualitzats.csv'\nREPLACE INTO TABLE Serveis\nFIELDS TERMINATED BY ';'\nIGNORE 1 LINES;"),
          fes: F(...MYSQL('cadena', "LOAD DATA INFILE '" + SRV + "serveis_actualitzats.csv' REPLACE INTO TABLE Serveis FIELDS TERMINATED BY ';' IGNORE 1 LINES;")),
          explica: 'El missatge <code>Records: 4  Deleted: 2  Skipped: 0</code> diu que s\'han esborrat dues files per substituir-les. Atenció: <code>REPLACE</code> esborra la fila sencera; si la taula tingués columnes que no són al fitxer, les perdria.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'i13c', 'cadena', ["CREATE TABLE stg_serveis (codi_servei INT, nom VARCHAR(100), preu DECIMAL(8,2), tipus VARCHAR(20), categoria VARCHAR(50))", "INSERT INTO stg_serveis VALUES (5, 'Tot inclòs', 92.00, 'premium', 'Restauració'), (12, 'Circuit spa', 32.00, 'opcional', 'Benestar'), (18, 'Ruta en caiac', 35.00, 'opcional', 'Esport')"]); lab.refresca(); },
          enunciat: 'A <code>stg_serveis</code> hi ha tres preus més. Aquesta vegada, porta\'ls a <code>Serveis</code> amb un <code>INSERT ... SELECT</code> que, quan el servei ja hi sigui, <b>només n\'actualitzi el preu</b>.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'insert' && /serveis/i.test(x.taula) && /DUPLICATE/i.test(x.sql)); if (!e) return buit('Encara no has fet cap INSERT ... ON DUPLICATE KEY UPDATE a Serveis.');
            if (val(st, 'cadena', 'Serveis', 'codi_servei', 5, 'preu') !== '92.00' || val(st, 'cadena', 'Serveis', 'codi_servei', 12, 'preu') !== '32.00') return ko('Els serveis 5 i 12 no tenen el preu nou.');
            if (!fila(st, 'cadena', 'Serveis', 'codi_servei', 18)) return ko('El servei 18 és nou i s\'hauria d\'haver inserit.');
            return true;
          },
          pista: '<code>INSERT INTO Serveis SELECT * FROM stg_serveis AS s ON DUPLICATE KEY UPDATE preu = s.preu;</code> (o <code>VALUES(preu)</code>, que funciona però està en desús).',
          solucio: pre('INSERT INTO Serveis (codi_servei, nom, preu, tipus, categoria)\nSELECT codi_servei, nom, preu, tipus, categoria FROM stg_serveis\nON DUPLICATE KEY UPDATE preu = VALUES(preu);'),
          fes: F(WB('INSERT INTO Serveis (codi_servei, nom, preu, tipus, categoria)\nSELECT codi_servei, nom, preu, tipus, categoria FROM stg_serveis\nON DUPLICATE KEY UPDATE preu = VALUES(preu);')),
          explica: 'Aquesta és la manera de fer una actualització parcial: <code>Records: 3  Duplicates: 2</code>. A diferència de <code>REPLACE</code>, la resta de columnes de les files que ja hi eren no es toca.' }
      ] },
    /* 14 ----------------------------------------------------------------- */
    { id: 'i14', titol: 'Primer a la taula provisional', icona: '🧪', xp: 70, resum: 'Carrega a una taula provisional de text, comprova-la i transforma-la amb INSERT ... SELECT.',
      intro: 'Una altra manera de fer la càrrega del CRM: primer, tot el fitxer tal com és a una taula provisional; després, es mira, es neteja i es copia a la taula de veritat.',
      lab: LAB, escenari: { client: cli('clients_crm.csv') },
      passos: [
        { tipus: 'ordena',
          enunciat: 'Ordena els passos d\'una importació amb taula provisional.',
          elements: ['Crear la taula provisional, amb totes les columnes de text', 'Carregar el fitxer sense transformar', 'Revisar-ne les dades amb consultes (formats, duplicats, valors estranys)', 'Copiar-les a la taula definitiva amb INSERT ... SELECT i les conversions', 'Comparar els recomptes i esborrar la taula provisional'],
          ok: [0, 1, 2, 3, 4],
          pista: 'La transformació es fa quan ja saps com són les dades.',
          explica: 'La taula provisional permet mirar les dades amb SQL abans de decidir com convertir-les, i repetir la conversió tantes vegades com calgui sense tornar a llegir el fitxer.' },
        { tipus: 'lab',
          prepara(lab, st) { st.server.localInfile = true; prep(st, 'crm', 'cadena', [CRM, 'CREATE TABLE stg_crm (codi VARCHAR(10), nom VARCHAR(100), cognoms VARCHAR(150), email VARCHAR(150), data_alta VARCHAR(20), saldo VARCHAR(20), telefon VARCHAR(20), vip VARCHAR(10))']); lab.refresca(); },
          enunciat: 'Carrega <code>~/Baixades/clients_crm.csv</code> a la taula provisional <code>stg_crm</code> (totes les columnes són <code>VARCHAR</code>) <b>sense cap SET</b>.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'load' && /stg_crm/i.test(x.taula)); if (!e) return buit('Encara no has carregat stg_crm.');
            const r = files(st, 'cadena', 'stg_crm'); if (r.length !== 8) return ko('stg_crm ha de tenir 8 files (en té ' + r.length + ').' + (r.length === 9 ? ' Falta IGNORE 1 LINES.' : ''));
            if (r.some(x => /\r/.test(x[7] || ''))) return ko('La columna vip acaba amb \\r: el fitxer té finals de línia de Windows.');
            if (r.some(x => /^"/.test(x[1] || ''))) return ko('Els noms porten cometes: falta OPTIONALLY ENCLOSED BY \'"\'.');
            if (nAv(e)) return ko('Una càrrega a columnes de text no hauria de donar avisos (n\'hi ha ' + e.avisos + ').');
            return true;
          },
          pista: 'És el LOAD DATA de l\'activitat 9, amb <code>INTO TABLE stg_crm</code>.',
          solucio: pre(CRM_LOAD.replace('Client_CRM', 'stg_crm') + ';'),
          fes: F(...MYSQL('cadena', CRM_LOAD.replace('Client_CRM', 'stg_crm').replace(/\n/g, ' ') + ';')),
          explica: 'Cap avís: a una columna de text hi cap qualsevol cosa. Ara pots mirar, per exemple, <code>SELECT DISTINCT vip FROM stg_crm</code> abans de decidir com convertir-ho.' },
        { tipus: 'lab',
          enunciat: 'Copia els clients de <code>stg_crm</code> a <code>Client_CRM</code> amb un sol <code>INSERT ... SELECT</code> que faci totes les conversions (com a l\'activitat 10).',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'insert' && /client_crm/i.test(x.taula) && x.select); if (!e) return buit('Encara no has fet l\'INSERT ... SELECT a Client_CRM.');
            return crmBo(st);
          },
          pista: 'Les mateixes funcions de l\'activitat 10, aplicades a les columnes de <code>stg_crm</code>: <code>STR_TO_DATE(NULLIF(data_alta, \'\'), \'%d/%m/%Y\')</code>…',
          solucio: pre("INSERT INTO Client_CRM (codi, nom, cognoms, email, data_alta, saldo, telefon, vip)\nSELECT codi, nom, cognoms,\n       LOWER(TRIM(email)),\n       STR_TO_DATE(NULLIF(data_alta, ''), '%d/%m/%Y'),\n       REPLACE(REPLACE(saldo, '.', ''), ',', '.'),\n       NULLIF(NULLIF(telefon, ''), 'NULL'),\n       vip = 'Sí'\nFROM stg_crm;"),
          fes: F(WB("INSERT INTO Client_CRM (codi, nom, cognoms, email, data_alta, saldo, telefon, vip)\nSELECT codi, nom, cognoms, LOWER(TRIM(email)), STR_TO_DATE(NULLIF(data_alta, ''), '%d/%m/%Y'), REPLACE(REPLACE(saldo, '.', ''), ',', '.'), NULLIF(NULLIF(telefon, ''), 'NULL'), vip = 'Sí'\nFROM stg_crm;")),
          explica: 'En aquest cas, l\'<code>INSERT ... SELECT</code> s\'executa en mode estricte: si alguna conversió falla, la sentència s\'atura i no s\'insereix res. És més segur que la càrrega directa amb <code>LOCAL</code>, que avisa i continua.' }
      ] },
    /* 15 ----------------------------------------------------------------- */
    { id: 'i15', titol: 'Accents trencats', icona: '🔤', xp: 70, resum: 'Diagnostica i resol els problemes de codificació (UTF-8 i ISO-8859-1).',
      intro: 'El CRM antic exporta en ISO-8859-1 (<code>~/Baixades/clients_crm_latin1.csv</code>); el nou, en UTF-8 (<code>~/Baixades/clients_crm.csv</code>). Ara tens una taula provisional buida, <code>stg_crm</code>.',
      lab: LAB, escenari: { client: cli('clients_crm.csv', 'clients_crm_latin1.csv') },
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { st.server.localInfile = true; prep(st, 'stgcrm', 'cadena', ['CREATE TABLE stg_crm (codi VARCHAR(10), nom VARCHAR(100), cognoms VARCHAR(150), email VARCHAR(150), data_alta VARCHAR(20), saldo VARCHAR(20), telefon VARCHAR(20), vip VARCHAR(10))']); lab.refresca(); },
          enunciat: 'Obre els dos fitxers a la pestanya <b>Fitxers</b> amb les dues codificacions. Després, intenta carregar el fitxer <b>latin1</b> a <code>stg_crm</code> amb <code>CHARACTER SET utf8mb4</code>.',
          comprova(st) {
            const e = darrer(st, x => (x.tipus === 'sql') && /LOAD\s+DATA/i.test(x.sql) && /latin1\.csv/i.test(x.sql));
            if (!e) return buit('Encara no has provat de carregar clients_crm_latin1.csv.');
            if (!e.err || e.err.codi !== 1300) return ko('Prova-ho amb CHARACTER SET utf8mb4: s\'ha de veure l\'error que dona.');
            return true;
          },
          pista: 'Copia el LOAD DATA de l\'activitat 14 i canvia el nom del fitxer.',
          solucio: pre(CRM_LOAD.replace('clients_crm.csv', 'clients_crm_latin1.csv').replace('Client_CRM', 'stg_crm') + ';'),
          fes: F(...MYSQL('cadena', CRM_LOAD.replace('clients_crm.csv', 'clients_crm_latin1.csv').replace('Client_CRM', 'stg_crm').replace(/\n/g, ' ') + ';')),
          explica: '<code>ERROR 1300: Invalid utf8mb4 character string</code>. La <code>À</code> d\'<b>Àngela</b> és un sol byte (<code>C0</code>) en ISO-8859-1, que no és UTF-8 vàlid, i MySQL atura la càrrega. Fins a la tercera fila tot era ASCII i per això no ha fallat abans.' },
        { tipus: 'lab',
          enunciat: 'Carrega bé el fitxer <b>latin1</b> a <code>stg_crm</code>: els noms han de quedar amb els accents correctes (Àngela, Lluís, Núria).',
          comprova(st) {
            const r = files(st, 'cadena', 'stg_crm'); if (!r || !r.length) return buit('stg_crm encara és buida.');
            if (r.length !== 8) return ko('stg_crm ha de tenir 8 files (en té ' + r.length + '). Si l\'has carregat dues vegades, fes TRUNCATE.');
            const a = r.find(x => x[0] === 'C003'); if (!a) return ko('No trobo C003.');
            if (a[1] !== 'Àngela') return ko('El nom de C003 ha quedat «' + a[1] + '»: la codificació no és la bona.');
            return true;
          },
          pista: 'El joc de caràcters del fitxer es diu a <code>CHARACTER SET</code>: per a ISO-8859-1, <code>latin1</code>.',
          solucio: pre(CRM_LOAD.replace('clients_crm.csv', 'clients_crm_latin1.csv').replace('Client_CRM', 'stg_crm').replace('utf8mb4', 'latin1') + ';'),
          fes: F(...MYSQL('cadena', 'TRUNCATE TABLE stg_crm;', CRM_LOAD.replace('clients_crm.csv', 'clients_crm_latin1.csv').replace('Client_CRM', 'stg_crm').replace('utf8mb4', 'latin1').replace(/\n/g, ' ') + ';')),
          explica: '<code>CHARACTER SET</code> diu en quina codificació és el <b>fitxer</b>. MySQL el converteix a la de la taula (<code>utf8mb4</code>). La taula sempre en UTF-8; el que s\'adapta és la lectura.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'I a la inversa: si carregues el fitxer <b>UTF-8</b> amb <code>CHARACTER SET latin1</code>, què passa?',
          ops: ['Sense cap error, els noms queden com «Ã€ngela»', 'Dona l\'error 1300, com en el cas del fitxer latin1', 'Els accents desapareixen i el nom queda «Angela»', 'MySQL detecta la codificació i ho corregeix sol'],
          pista: 'En latin1 tots els bytes són vàlids: cada byte és un caràcter.',
          explica: 'És el problema més traïdor: no hi ha cap error ni cap avís. Cada caràcter accentuat d\'UTF-8 ocupa dos bytes, i en latin1 es llegeixen com dos caràcters. Se\'n diu <i>mojibake</i>, i només es veu mirant les dades.' }
      ] },
    /* 16 ----------------------------------------------------------------- */
    { id: 'i16', titol: 'Caràcters que no es veuen', icona: '👻', xp: 75, resum: 'Detecta el BOM i els finals de línia \\r\\n amb HEX i LENGTH, i corregeix la càrrega.',
      intro: 'Màrqueting ha exportat els codis de promoció des d\'un programa de Windows a <code>~/Baixades/promocions.txt</code>. A simple vista, el fitxer sembla perfecte.',
      lab: LAB, escenari: { client: cli('promocions.txt') },
      passos: [
        { tipus: 'lab', html: '<pre class="lab-csv">PRIM10;10;S\nESTIU15;15;S\nHIVERN5;5;N\nFAMILIA20;20;S</pre>',
          prepara(lab, st) { st.server.localInfile = true; prep(st, 'i16', 'cadena', ['CREATE TABLE Promocio (codi VARCHAR(12) PRIMARY KEY, descompte INT NOT NULL, actiu VARCHAR(3) NOT NULL)']); lab.refresca(); },
          enunciat: 'Carrega el fitxer a <code>Promocio</code> només amb <code>FIELDS TERMINATED BY \';\'</code> (no té capçalera). Després, fes <code>SELECT codi, HEX(codi), actiu, LENGTH(actiu) FROM Promocio;</code>',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'load' && /promocio/i.test(x.taula)); if (!e) return buit('Encara no has carregat Promocio.');
            if (!reg(st, x => x.tipus === 'sql' && /HEX\s*\(/i.test(x.sql) && !x.err && x.n > e.n).length) return buit('Ara fes el SELECT amb HEX i LENGTH.');
            return true;
          },
          pista: '<code>LOAD DATA LOCAL INFILE \'~/Baixades/promocions.txt\' INTO TABLE Promocio FIELDS TERMINATED BY \';\';</code>',
          solucio: pre("LOAD DATA LOCAL INFILE '~/Baixades/promocions.txt'\nINTO TABLE Promocio FIELDS TERMINATED BY ';';\nSELECT codi, HEX(codi), actiu, LENGTH(actiu) FROM Promocio;"),
          fes: F(...MYSQL('cadena', "LOAD DATA LOCAL INFILE '~/Baixades/promocions.txt' INTO TABLE Promocio FIELDS TERMINATED BY ';';", 'SELECT codi, HEX(codi), actiu, LENGTH(actiu) FROM Promocio;')),
          explica: 'La càrrega no ha donat cap avís, però mira el resultat.' },
        { tipus: 'number',
          enunciat: 'Quin valor dona <code>LENGTH(actiu)</code>, si <code>actiu</code> sembla una sola lletra?',
          ok: 2, unitat: 'bytes',
          pista: 'Mira la columna actiu: on acaba cada línia del fitxer?',
          explica: 'Hi ha la <code>S</code> i el <code>\\r</code> del final de línia de Windows, perquè la línia s\'ha tallat al <code>\\n</code>. Una consulta <code>WHERE actiu = \'S\'</code> no trobaria cap promoció.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'El <code>HEX(codi)</code> de la primera promoció comença per <code>EFBBBF</code>. Què és?',
          ops: ['El BOM d\'UTF-8, que alguns programes posen a l\'inici', 'Un espai de no separació que ve del full de càlcul', 'La marca de fi de línia de Windows, el retorn de carro', 'Els bytes de l\'inici d\'un caràcter accentuat'],
          pista: 'Només hi és a la primera fila. Obre el fitxer a la pestanya Fitxers amb «Caràcters invisibles».',
          explica: 'El <i>Byte Order Mark</i> són tres bytes (<code>EF BB BF</code>) que alguns programes de Windows afegeixen al principi d\'un fitxer UTF-8. No es veu, però el primer codi és «\\uFEFFPRIM10», que no és igual a «PRIM10».' },
        { tipus: 'lab',
          enunciat: 'Buida <code>Promocio</code> i torna-la a carregar bé: sense el BOM al primer codi i amb finals de línia <code>\\r\\n</code>.',
          comprova(st) {
            const r = files(st, 'cadena', 'Promocio'); if (!r || !r.length) return buit('Promocio és buida.');
            if (r.length !== 4) return ko('Promocio ha de tenir 4 promocions (en té ' + r.length + ').');
            if (r.some(x => /\ufeff/.test(x[0]))) return ko('Encara hi ha el BOM al codi de la primera promoció: treu-lo amb TRIM(LEADING 0xEFBBBF FROM @codi).');
            if (r.some(x => /\r/.test(x[2]))) return ko('actiu encara acaba amb \\r: falta LINES TERMINATED BY \'\\r\\n\'.');
            if (!fila(st, 'cadena', 'Promocio', 'codi', 'PRIM10')) return ko('No trobo la promoció PRIM10.');
            return true;
          },
          pista: '<code>LINES TERMINATED BY \'\\r\\n\'</code> i <code>(@codi, descompte, actiu) SET codi = TRIM(LEADING 0xEFBBBF FROM @codi)</code>.',
          solucio: pre("TRUNCATE TABLE Promocio;\nLOAD DATA LOCAL INFILE '~/Baixades/promocions.txt'\nINTO TABLE Promocio\nFIELDS TERMINATED BY ';'\nLINES TERMINATED BY '\\r\\n'\n(@codi, descompte, actiu)\nSET codi = TRIM(LEADING 0xEFBBBF FROM @codi);"),
          fes: F(...MYSQL('cadena', 'TRUNCATE TABLE Promocio;', "LOAD DATA LOCAL INFILE '~/Baixades/promocions.txt' INTO TABLE Promocio FIELDS TERMINATED BY ';' LINES TERMINATED BY '\\r\\n' (@codi, descompte, actiu) SET codi = TRIM(LEADING 0xEFBBBF FROM @codi);")),
          explica: 'Els caràcters invisibles es detecten amb <code>HEX()</code> i <code>LENGTH()</code>, o mirant el fitxer amb un editor que els mostri. Abans d\'importar, comprova sempre la codificació i el final de línia.' }
      ] },
    /* 17 ----------------------------------------------------------------- */
    { id: 'i17', titol: 'Comes dins dels textos', icona: '✂️', xp: 75, resum: 'Carrega un CSV separat per comes amb textos que també tenen comes i cometes.',
      intro: 'Un proveïdor d\'activitats d\'oci envia <code>~/Baixades/activitats_oci.csv</code>, separat per <b>comes</b>.',
      lab: LAB, escenari: { client: cli('activitats_oci.csv') },
      passos: [
        { tipus: 'choice', pos: 1, html: mostraFitxer('activitats_oci.csv'),
          enunciat: 'Si el carregues amb <code>FIELDS TERMINATED BY \',\'</code> i res més, què passa amb la primera activitat?',
          ops: ['La descripció es parteix a la coma i el preu queda 0.00', 'Es carrega bé, perquè MySQL ignora les cometes dobles', 'La càrrega s\'atura a la primera línia amb un error 1262', 'El preu queda 35.00 i la descripció perd les cometes'],
          pista: 'Sense ENCLOSED BY, una cometa és un caràcter més i la coma sempre separa.',
          explica: 'La descripció es parteix en dos camps: la segona meitat va al preu (que queda 0.00) i el preu real sobra (<code>1262 Row 1 was truncated</code>). Amb LOCAL només en surten avisos.' },
        { tipus: 'lab',
          prepara(lab, st) { st.server.localInfile = true; prep(st, 'i17', 'cadena', ['CREATE TABLE Activitat (id INT PRIMARY KEY, nom VARCHAR(60) NOT NULL, descripcio VARCHAR(200), preu DECIMAL(6,2) NOT NULL)']); lab.refresca(); },
          enunciat: 'Carrega el fitxer a <code>Activitat</code> de manera que cada camp vagi a la seva columna, amb les comes i les cometes dels textos intactes.',
          comprova(st) {
            const e = darrer(st, x => x.tipus === 'load' && /activitat/i.test(x.taula)); if (!e) return buit('Encara no has carregat Activitat.');
            const r = files(st, 'cadena', 'Activitat'); if (r.length !== 4) return ko('Activitat ha de tenir 4 activitats (en té ' + r.length + ').');
            const g = (i, k) => val(st, 'cadena', 'Activitat', 'id', i, k);
            if (g(1, 'descripcio') !== 'Sortida guiada, amb material inclòs') return ko('La descripció de la 1 ha quedat «' + g(1, 'descripcio') + '».');
            if (g(3, 'descripcio') !== 'Pel·lícula "a la carta" a la terrassa') return ko('La descripció de la 3 ha de tenir les cometes: Pel·lícula "a la carta" a la terrassa (ha quedat «' + g(3, 'descripcio') + '»).');
            if (g(1, 'preu') !== '35.00' || g(4, 'preu') !== '42.00') return ko('Els preus no són correctes.');
            if (nAv(e)) return ko('La darrera càrrega ha donat ' + e.avisos + ' avisos. Buida la taula i torna-hi.');
            return true;
          },
          pista: 'Falta dir quin caràcter tanca els textos. Una cometa doble dins d\'un text entre cometes s\'escriu doblada (<code>""</code>).',
          solucio: pre("LOAD DATA LOCAL INFILE '~/Baixades/activitats_oci.csv'\nINTO TABLE Activitat\nFIELDS TERMINATED BY ',' ENCLOSED BY '\"'\nIGNORE 1 LINES;"),
          fes: F(...MYSQL('cadena', 'TRUNCATE TABLE Activitat;', "LOAD DATA LOCAL INFILE '~/Baixades/activitats_oci.csv' INTO TABLE Activitat FIELDS TERMINATED BY ',' ENCLOSED BY '\"' IGNORE 1 LINES;")),
          explica: 'Amb <code>ENCLOSED BY \'"\'</code>, dins de les cometes la coma ja no separa, i <code>""</code> es llegeix com una cometa. És el format CSV estàndard (RFC 4180).' }
      ] },
    /* 18 ----------------------------------------------------------------- */
    { id: 'i18', titol: 'L\'ordre de les claus foranes', icona: '🔗', xp: 80, resum: 'Carrega tres taules relacionades en l\'ordre correcte i decideix què fer amb una fila òrfena.',
      intro: 'Hem creat una base de dades nova, <code>cadena_nova</code>, amb <code>Hotels</code>, <code>Clients</code> i <code>Reserves</code> buides. <code>Reserves</code> té claus foranes cap a les altres dues. Els fitxers són al servidor, a <code>' + SRV + '</code>.',
      lab: LAB, escenari: { server: srv('hotels_nous.csv', 'clients_nous.csv', 'reserves_noves.csv') },
      passos: [
        { tipus: 'tria', opcions: ['Primer', 'Després'],
          enunciat: 'Una taula s\'ha de carregar <b>abans</b> o <b>després</b> que una altra quan…',
          elements: ['… és la taula a la qual apunta una clau forana (pare)', '… té una clau forana cap a l\'altra (filla)', '… Hotels, respecte de Reserves', '… Reserves, respecte de Clients'],
          ok: [0, 1, 0, 1],
          pista: 'Una reserva no pot apuntar a un client que encara no existeix.',
          explica: 'Primer els pares (Hotels i Clients, en qualsevol ordre entre ells) i després els fills (Reserves). Per esborrar, l\'ordre és l\'invers.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'i18', null, ['CREATE DATABASE cadena_nova', 'CREATE TABLE cadena_nova.Hotels (codi_hotel INT NOT NULL, nom VARCHAR(100) NOT NULL, ciutat VARCHAR(100) NOT NULL, categoria TINYINT DEFAULT NULL, nombre_habitacions INT NOT NULL, PRIMARY KEY (codi_hotel))', "CREATE TABLE cadena_nova.Clients (codi_client INT NOT NULL, nom VARCHAR(100) NOT NULL, cognoms VARCHAR(150) DEFAULT NULL, email VARCHAR(100) NOT NULL, pais VARCHAR(100) DEFAULT 'Espanya', PRIMARY KEY (codi_client), UNIQUE KEY email (email))", "CREATE TABLE cadena_nova.Reserves (codi_reserva INT NOT NULL, codi_client INT NOT NULL, codi_hotel INT NOT NULL, data_entrada DATE NOT NULL, data_sortida DATE NOT NULL, import_final DECIMAL(10,2) DEFAULT NULL, estat ENUM('pendent','confirmada','check_in','check_out','cancelada','no_show') DEFAULT 'pendent', PRIMARY KEY (codi_reserva), CONSTRAINT fk_res_cli FOREIGN KEY (codi_client) REFERENCES Clients (codi_client), CONSTRAINT fk_res_hot FOREIGN KEY (codi_hotel) REFERENCES Hotels (codi_hotel))"]); lab.refresca(); },
          enunciat: 'Carrega els tres fitxers del servidor a <code>cadena_nova</code> amb <code>LOAD DATA INFILE</code> (sense LOCAL). Totes les reserves que tinguin client i hotel han de quedar carregades.',
          comprova(st) {
            if (cnt(st, 'cadena_nova', 'Hotels') !== 3) return buit('Hotels ha de tenir els 3 hotels del fitxer.');
            if (cnt(st, 'cadena_nova', 'Clients') !== 4) return buit('Clients ha de tenir els 4 clients del fitxer.');
            const n = cnt(st, 'cadena_nova', 'Reserves');
            if (n === 0) { const er = darrer(st, x => x.tipus === 'sql' && x.err && /reserves_noves/i.test(x.sql)); return er ? ko('La càrrega de reserves ha fallat: ERROR ' + er.err.codi + '. ' + (er.err.codi === 1452 ? 'Una reserva apunta a un client que no existeix: amb aquest error no se\'n carrega cap. Com pots saltar només aquella fila?' : er.err.msg)) : buit('Encara no has carregat les reserves.'); }
            if (fila(st, 'cadena_nova', 'Reserves', 'codi_reserva', 9005)) return ko('La reserva 9005 és del client 507, que no existeix: no s\'havia de carregar. Has desactivat les claus foranes?');
            if (n !== 5) return ko('Hi ha d\'haver 5 reserves (en té ' + n + ').');
            return true;
          },
          pista: 'Primer Hotels i Clients. Per a les reserves, <code>IGNORE</code> salta les files que no compleixen la clau forana (amb un avís).',
          solucio: pre("USE cadena_nova;\nLOAD DATA INFILE '" + SRV + "hotels_nous.csv' INTO TABLE Hotels FIELDS TERMINATED BY ';' IGNORE 1 LINES;\nLOAD DATA INFILE '" + SRV + "clients_nous.csv' INTO TABLE Clients FIELDS TERMINATED BY ';' IGNORE 1 LINES;\nLOAD DATA INFILE '" + SRV + "reserves_noves.csv' IGNORE INTO TABLE Reserves FIELDS TERMINATED BY ';' IGNORE 1 LINES;\nSHOW WARNINGS;"),
          fes: F(...MYSQL('cadena_nova', "LOAD DATA INFILE '" + SRV + "hotels_nous.csv' INTO TABLE Hotels FIELDS TERMINATED BY ';' IGNORE 1 LINES;", "LOAD DATA INFILE '" + SRV + "clients_nous.csv' INTO TABLE Clients FIELDS TERMINATED BY ';' IGNORE 1 LINES;", "LOAD DATA INFILE '" + SRV + "reserves_noves.csv' IGNORE INTO TABLE Reserves FIELDS TERMINATED BY ';' IGNORE 1 LINES;", 'SHOW WARNINGS;')),
          explica: '<code>Records: 6  Deleted: 0  Skipped: 1  Warnings: 1</code>, i l\'avís <code>1452 Cannot add or update a child row</code> diu quina fila s\'ha saltat. Aquella reserva s\'ha de revisar amb qui ha enviat el fitxer.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Un company proposa <code>SET FOREIGN_KEY_CHECKS = 0</code> abans de carregar les reserves «perquè no doni problemes». Què passaria?',
          ops: ['La 9005 entraria: una reserva d\'un client inexistent', 'MySQL revisaria les claus en tornar-les a activar a 1', 'La 9005 es carregaria amb el codi de client a NULL', 'No canviaria res, perquè la columna és NOT NULL'],
          pista: 'Quan es tornen a activar les comprovacions, MySQL no revisa les files que ja hi són.',
          explica: 'Desactivar les comprovacions és útil per restaurar una còpia que ja és coherent (mysqldump ho fa), però en una importació de dades noves deixa entrar files òrfenes sense cap avís.' },
        { tipus: 'number',
          enunciat: 'Comprova-ho: quantes reserves de <code>cadena_nova</code> no tenen client? Fes la consulta al laboratori del pas anterior (<code>LEFT JOIN</code> de <code>Reserves</code> amb <code>Clients</code>, filtrant els que no casen).',
          ok: 0, unitat: 'reserves',
          pista: '<code>SELECT COUNT(*) FROM Reserves r LEFT JOIN Clients c ON c.codi_client = r.codi_client WHERE c.codi_client IS NULL;</code>',
          explica: 'Cap, perquè la clau forana ha fet la seva feina. Aquesta consulta és la manera de comprovar la integritat després d\'una càrrega feta amb les comprovacions desactivades.' }
      ] },
    /* 19 ----------------------------------------------------------------- */
    { id: 'i19', titol: 'Del JSON a les taules', icona: '🧾', xp: 90, resum: 'Llegeix un document JSON amb LOAD_FILE, carrega un JSON Lines i reparteix-lo en taules normalitzades amb JSON_TABLE.',
      intro: 'L\'agència envia les reserves de dues maneres: <code>' + SRV + 'reserves_agencia.json</code> (un document amb un array) i <code>' + SRV + 'reserves_agencia.jsonl</code> (JSON Lines, una reserva per línia). Fes-ho tot dins d\'una mateixa sessió del client <code>mysql</code> o de Workbench: les variables d\'usuari (<code>@doc</code>) només duren mentre dura la sessió.',
      lab: LAB, escenari: { server: srv('reserves_agencia.json', 'reserves_agencia.jsonl') },
      passos: [
        { tipus: 'lab',
          enunciat: 'Desa el document a la variable <code>@doc</code> amb <code>LOAD_FILE</code> i comprova amb <code>JSON_VALID</code> i <code>JSON_LENGTH</code> que és vàlid i quantes reserves té.',
          comprova(st) {
            if (!reg(st, x => x.tipus === 'sql' && /LOAD_FILE/i.test(x.sql) && !x.err).length) return buit('Encara no has fet servir LOAD_FILE.');
            const e = darrer(st, x => x.tipus === 'sql' && /JSON_(LENGTH|VALID)\s*\(\s*@doc/i.test(x.sql));
            if (!e) return buit('Ara fes el SELECT amb JSON_VALID(@doc) i JSON_LENGTH(@doc).');
            if (e.err && e.err.codi === 3144) return ko('ERROR 3144: LOAD_FILE retorna una cadena binària. Converteix-la: CONVERT(LOAD_FILE(…) USING utf8mb4).');
            if (e.err) return ko('El SELECT ha donat l\'error ' + e.err.codi + ': ' + e.err.msg);
            return true;
          },
          pista: '<code>SET @doc = CONVERT(LOAD_FILE(\'' + SRV + 'reserves_agencia.json\') USING utf8mb4);</code>',
          solucio: pre("SET @doc = CONVERT(LOAD_FILE('" + SRV + "reserves_agencia.json') USING utf8mb4);\nSELECT JSON_VALID(@doc), JSON_TYPE(@doc), JSON_LENGTH(@doc);"),
          fes: F(...MYSQL('cadena', "SET @doc = CONVERT(LOAD_FILE('" + SRV + "reserves_agencia.json') USING utf8mb4);", 'SELECT JSON_VALID(@doc), JSON_TYPE(@doc), JSON_LENGTH(@doc);')),
          explica: 'És un <code>ARRAY</code> de 5 reserves. Sense el <code>CONVERT</code>, qualsevol funció JSON dona l\'error 3144; i si el camí no és bo, <code>LOAD_FILE</code> no avisa: retorna <code>NULL</code>.' },
        { tipus: 'match',
          enunciat: 'Què fa cada part d\'una definició de columna de <code>JSON_TABLE</code>?',
          elements: ['fila FOR ORDINALITY', 'nom VARCHAR(100) PATH \'$.client.nom\'', 'te_obs INT EXISTS PATH \'$.observacions\'', 'obs VARCHAR(200) PATH \'$.obs\' DEFAULT \'"cap"\' ON EMPTY', 'NESTED PATH \'$.habitacions[*]\' COLUMNS (…)'],
          opcions: ['Numera les files que surten del camí', 'Llegeix un valor d\'un objecte de dins', 'Val 1 si la clau hi és i 0 si no', 'Posa un valor quan la clau no hi és', 'Fa una fila per a cada element d\'un array de dins', 'Converteix tot l\'objecte en text'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Repassa l\'exemple de JSON_TABLE de l\'apartat 6.6.',
          explica: 'Amb aquestes peces, <code>JSON_TABLE</code> converteix l\'arbre del document en una taula: el camí principal diu quins elements són files, i cada columna diu d\'on es treu i de quin tipus és.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'i19', 'cadena', ['CREATE TABLE stg_reserves (id INT AUTO_INCREMENT PRIMARY KEY, doc JSON NOT NULL)']); lab.refresca(); },
          enunciat: 'Ara el JSON Lines: carrega <code>' + SRV + 'reserves_agencia.jsonl</code> a la taula provisional <code>stg_reserves</code> (<code>id</code>, <code>doc JSON</code>), una reserva per fila.',
          comprova(st) {
            const r = files(st, 'cadena', 'stg_reserves'); if (!r || !r.length) { const er = darrer(st, x => x.tipus === 'sql' && x.err && /jsonl/i.test(x.sql)); return er ? ko('ERROR ' + er.err.codi + ': ' + er.err.msg + (er.err.codi === 3140 ? ' Per defecte, LOAD DATA treu les barres inverses de \\" i trenca les cadenes JSON.' : '')) : buit('stg_reserves encara és buida.'); }
            if (r.length !== 5) return ko('stg_reserves ha de tenir 5 reserves (en té ' + r.length + ').');
            return true;
          },
          pista: 'La columna <code>doc</code> és l\'única: <code>(doc)</code>. Per no perdre les barres inverses dels <code>\\"</code>, <code>FIELDS TERMINATED BY \'\\t\' ESCAPED BY \'\'</code>.',
          solucio: pre("LOAD DATA INFILE '" + SRV + "reserves_agencia.jsonl'\nINTO TABLE stg_reserves\nCHARACTER SET utf8mb4\nFIELDS TERMINATED BY '\\t' ESCAPED BY ''\nLINES TERMINATED BY '\\n'\n(doc);"),
          fes: F(...MYSQL('cadena', "LOAD DATA INFILE '" + SRV + "reserves_agencia.jsonl' INTO TABLE stg_reserves CHARACTER SET utf8mb4 FIELDS TERMINATED BY '\\t' ESCAPED BY '' LINES TERMINATED BY '\\n' (doc);")),
          explica: 'Com que la columna és de tipus <code>JSON</code>, cada línia es valida en carregar-la: si n\'hi ha cap de mal formada, l\'error 3140 diu a quina posició. És una validació gratuïta.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'i19b', 'cadena', ['CREATE TABLE Client_ag (email VARCHAR(100) PRIMARY KEY, nom VARCHAR(100) NOT NULL, pais CHAR(2) NOT NULL)', 'CREATE TABLE Reserva_ag (localitzador VARCHAR(12) PRIMARY KEY, email VARCHAR(100) NOT NULL, hotel CHAR(5) NOT NULL, entrada DATE NOT NULL, sortida DATE NOT NULL, preu_total DECIMAL(8,2) NOT NULL, pagat BOOLEAN NOT NULL, observacions VARCHAR(200) NULL, FOREIGN KEY (email) REFERENCES Client_ag (email), CHECK (sortida > entrada))', 'CREATE TABLE Habitacio_ag (localitzador VARCHAR(12), num TINYINT, tipus VARCHAR(20) NOT NULL, adults TINYINT NOT NULL, nens TINYINT NOT NULL DEFAULT 0, PRIMARY KEY (localitzador, num), FOREIGN KEY (localitzador) REFERENCES Reserva_ag (localitzador))']); lab.refresca(); },
          enunciat: 'Omple les taules normalitzades <code>Client_ag</code>, <code>Reserva_ag</code> i <code>Habitacio_ag</code> a partir de <code>stg_reserves</code>, amb <code>INSERT ... SELECT</code> i <code>JSON_TABLE</code>, en l\'ordre que demanen les claus foranes. Fes <code>DESCRIBE</code> per veure les columnes.',
          comprova(st) {
            const c = cnt(st, 'cadena', 'Client_ag'), r = cnt(st, 'cadena', 'Reserva_ag'), h = cnt(st, 'cadena', 'Habitacio_ag');
            if (!c && !r && !h) return buit('Les taules encara són buides.');
            if (c !== 4) return ko('Client_ag ha de tenir 4 clients diferents (en té ' + c + '). L\'Emma Schulz surt a dues reserves.');
            if (r !== 5) return ko('Reserva_ag ha de tenir 5 reserves (en té ' + r + ').');
            if (h !== 6) return ko('Habitacio_ag ha de tenir 6 habitacions (en té ' + h + ').');
            if (val(st, 'cadena', 'Reserva_ag', 'localitzador', 'BK-7F3A25', 'preu_total') !== '540.00') return ko('El preu de BK-7F3A25 hauria de ser 540.00.');
            if (val(st, 'cadena', 'Reserva_ag', 'localitzador', 'BK-7F3A21', 'observacions') !== null) return ko('Les observacions que són null al JSON han de quedar NULL, no el text «null». Fes servir JSON_TABLE (o JSON_VALUE), no ->>.');
            const hab = files(st, 'cadena', 'Habitacio_ag').filter(x => x[0] === 'BK-7F3A23'); if (hab.length !== 2) return ko('La reserva BK-7F3A23 té dues habitacions (numerades 1 i 2).');
            return true;
          },
          pista: 'Per als clients, <code>SELECT DISTINCT</code> sobre <code>JSON_TABLE(s.doc, \'$.client\' COLUMNS (…))</code>. Per a les habitacions, <code>JSON_TABLE(s.doc, \'$.habitacions[*]\' COLUMNS (num FOR ORDINALITY, …))</code> i el localitzador amb <code>s.doc-&gt;&gt;\'$.localitzador\'</code>.',
          solucio: pre("INSERT INTO Client_ag (email, nom, pais)\nSELECT DISTINCT c.email, c.nom, c.pais\nFROM stg_reserves s,\n     JSON_TABLE(s.doc, '$.client' COLUMNS (email VARCHAR(100) PATH '$.email', nom VARCHAR(100) PATH '$.nom', pais CHAR(2) PATH '$.pais')) AS c;\n\nINSERT INTO Reserva_ag\nSELECT r.*\nFROM stg_reserves s,\n     JSON_TABLE(s.doc, '$' COLUMNS (localitzador VARCHAR(12) PATH '$.localitzador', email VARCHAR(100) PATH '$.client.email', hotel CHAR(5) PATH '$.hotel', entrada DATE PATH '$.entrada', sortida DATE PATH '$.sortida', preu_total DECIMAL(8,2) PATH '$.preu_total', pagat BOOLEAN PATH '$.pagat', observacions VARCHAR(200) PATH '$.observacions')) AS r;\n\nINSERT INTO Habitacio_ag (localitzador, num, tipus, adults, nens)\nSELECT s.doc->>'$.localitzador', h.num, h.tipus, h.adults, h.nens\nFROM stg_reserves s,\n     JSON_TABLE(s.doc, '$.habitacions[*]' COLUMNS (num FOR ORDINALITY, tipus VARCHAR(20) PATH '$.tipus', adults TINYINT PATH '$.adults', nens TINYINT PATH '$.nens' DEFAULT '0' ON EMPTY)) AS h;"),
          fes: F(WB("INSERT INTO Client_ag (email, nom, pais) SELECT DISTINCT c.email, c.nom, c.pais FROM stg_reserves s, JSON_TABLE(s.doc, '$.client' COLUMNS (email VARCHAR(100) PATH '$.email', nom VARCHAR(100) PATH '$.nom', pais CHAR(2) PATH '$.pais')) AS c;\nINSERT INTO Reserva_ag SELECT r.* FROM stg_reserves s, JSON_TABLE(s.doc, '$' COLUMNS (localitzador VARCHAR(12) PATH '$.localitzador', email VARCHAR(100) PATH '$.client.email', hotel CHAR(5) PATH '$.hotel', entrada DATE PATH '$.entrada', sortida DATE PATH '$.sortida', preu_total DECIMAL(8,2) PATH '$.preu_total', pagat BOOLEAN PATH '$.pagat', observacions VARCHAR(200) PATH '$.observacions')) AS r;\nINSERT INTO Habitacio_ag (localitzador, num, tipus, adults, nens) SELECT s.doc->>'$.localitzador', h.num, h.tipus, h.adults, h.nens FROM stg_reserves s, JSON_TABLE(s.doc, '$.habitacions[*]' COLUMNS (num FOR ORDINALITY, tipus VARCHAR(20) PATH '$.tipus', adults TINYINT PATH '$.adults', nens TINYINT PATH '$.nens' DEFAULT '0' ON EMPTY)) AS h;")),
          explica: 'Cinc reserves, sis habitacions i quatre clients. Importar JSON és normalitzar: els objectes d\'una altra entitat van a la seva taula, els arrays a taules filles i els valors simples són columnes.' }
      ] },
    /* 20 ----------------------------------------------------------------- */
    { id: 'i20', titol: 'Repte final: les ressenyes del portal', icona: '🏆', xp: 110, resum: 'Importa un fitxer real amb tots els problemes junts i deixa la taula neta i coherent.',
      intro: 'Un portal de viatges ens envia les ressenyes dels clients a <code>~/Baixades/ressenyes_portal.csv</code>. A <code>cadena</code> hi ha la taula definitiva <code>Ressenyes</code>, buida. Usuari <code>root</code>, contrasenya <code>root</code>. Fes servir el mètode que vulguis.',
      lab: LAB, escenari: { client: cli('ressenyes_portal.csv') },
      passos: [
        { tipus: 'tria', opcions: ['És un problema', 'No és cap problema'], html: '<p class="xl-nota">Obre el fitxer a la pestanya Fitxers del pas següent, amb les dues codificacions i amb «Caràcters invisibles».</p>',
          enunciat: 'Abans de fer res, què cal tenir en compte d\'aquest fitxer? (Si no ho saps, mira\'l primer al laboratori del pas següent.)',
          elements: ['És en ISO-8859-1, no en UTF-8', 'Les línies acaben amb \\r\\n', 'Les dates són dd/mm/aaaa hh:mm', 'Les puntuacions tenen coma decimal', 'Hi ha una ressenya repetida', 'Els correus tenen espais i majúscules', 'Una ressenya és d\'un correu que no és cap client', 'Una ressenya és d\'un hotel que no existeix', 'Els textos van entre cometes dobles'],
          ok: [0, 0, 0, 0, 0, 0, 0, 0, 1],
          pista: 'Totes les característiques del fitxer s\'han de tractar, però algunes LOAD DATA ja les sap llegir amb l\'opció adequada.',
          explica: 'Les cometes no són cap problema: és el format CSV estàndard, amb <code>OPTIONALLY ENCLOSED BY \'"\'</code>. Tota la resta s\'ha de resoldre: codificació, final de línia, formats, duplicats, correus a netejar i files que no tenen pare.' },
        { tipus: 'lab',
          prepara(lab, st) { st.server.localInfile = true; prep(st, 'i20', 'cadena', ['CREATE TABLE Ressenyes (codi INT PRIMARY KEY, codi_hotel INT NOT NULL, codi_client INT NOT NULL, data DATETIME NOT NULL, puntuacio DECIMAL(2,1) NOT NULL, comentari VARCHAR(300) NULL, recomana BOOLEAN NOT NULL, CONSTRAINT fk_res_hotel FOREIGN KEY (codi_hotel) REFERENCES Hotels (codi_hotel), CONSTRAINT fk_res_client FOREIGN KEY (codi_client) REFERENCES Clients (codi_client), CHECK (puntuacio BETWEEN 0 AND 5))']); lab.refresca(); },
          enunciat: 'Omple <code>Ressenyes</code>. El client es troba pel correu (a <code>Clients</code>), els comentaris buits han de quedar <code>NULL</code> i <code>recomana</code> ha de ser 1 per a «Sí». Les ressenyes que no es poden vincular a un hotel i a un client existents no s\'han de carregar, i cap ressenya ha de quedar repetida.',
          comprova(st) {
            const r = files(st, 'cadena', 'Ressenyes'); if (!r) return buit('No trobo la taula Ressenyes.');
            if (!r.length) return buit('Ressenyes encara és buida.');
            const codis = r.map(x => +x[0]).sort((a, b) => a - b).join(',');
            if (codis.includes('7004')) return ko('La 7004 és d\'un correu que no és de cap client: no s\'havia de carregar.');
            if (codis.includes('7007')) return ko('La 7007 és de l\'hotel 99, que no existeix: no s\'havia de carregar.');
            if (codis !== '7001,7002,7003,7005,7006') return ko('Hi ha d\'haver les ressenyes 7001, 7002, 7003, 7005 i 7006 (hi ha ' + codis + ').');
            const g = (c, k) => val(st, 'cadena', 'Ressenyes', 'codi', c, k);
            if (g(7001, 'data') !== '2026-05-03 10:15:00') return ko('La data de la 7001 hauria de ser 2026-05-03 10:15:00 (és ' + g(7001, 'data') + ').');
            if (g(7001, 'puntuacio') !== '4.5') return ko('La puntuació de la 7001 hauria de ser 4.5 (és ' + g(7001, 'puntuacio') + ').');
            if (g(7002, 'codi_client') !== '4') return ko('La 7002 és de lea.dupont@free.fr, que és el client 4 (al fitxer el correu té espais i majúscules).');
            if (g(7003, 'comentari') !== null) return ko('El comentari buit de la 7003 ha de quedar NULL.');
            if (g(7005, 'comentari') !== 'Piscina "infinita", tal com deien') return ko('El comentari de la 7005 hauria de ser: Piscina "infinita", tal com deien (és «' + g(7005, 'comentari') + '»).');
            if (g(7001, 'recomana') !== '1' || g(7003, 'recomana') !== '0') return ko('recomana ha de ser 1 per a «Sí» i 0 per a «No».');
            if (g(7006, 'comentari') !== 'Esmorzar excel·lent') return ko('El comentari de la 7006 té els accents trencats («' + g(7006, 'comentari') + '»): revisa la codificació.');
            return true;
          },
          pista: 'Una manera: una taula provisional de text, un <code>LOAD DATA LOCAL</code> amb <code>CHARACTER SET latin1</code> i <code>\\r\\n</code>, i un <code>INSERT ... SELECT DISTINCT</code> amb <code>JOIN Clients ON email = LOWER(TRIM(…))</code> i <code>JOIN Hotels</code>, que ja deixa fora les files òrfenes.',
          solucio: pre("CREATE TABLE stg_ressenyes (id VARCHAR(20), hotel VARCHAR(20), email VARCHAR(200), data VARCHAR(40),\n  puntuacio VARCHAR(10), comentari VARCHAR(400), recomana VARCHAR(10));\n\nLOAD DATA LOCAL INFILE '~/Baixades/ressenyes_portal.csv'\nINTO TABLE stg_ressenyes\nCHARACTER SET latin1\nFIELDS TERMINATED BY ';' OPTIONALLY ENCLOSED BY '\"'\nLINES TERMINATED BY '\\r\\n'\nIGNORE 1 LINES;\n\nINSERT INTO Ressenyes (codi, codi_hotel, codi_client, data, puntuacio, comentari, recomana)\nSELECT DISTINCT s.id, h.codi_hotel, c.codi_client,\n       STR_TO_DATE(s.data, '%d/%m/%Y %H:%i'),\n       REPLACE(s.puntuacio, ',', '.'),\n       NULLIF(s.comentari, ''),\n       s.recomana = 'Sí'\nFROM stg_ressenyes s\nJOIN Clients c ON c.email = LOWER(TRIM(s.email))\nJOIN Hotels  h ON h.codi_hotel = s.hotel;"),
          fes: F(...MYSQL('cadena', 'CREATE TABLE stg_ressenyes (id VARCHAR(20), hotel VARCHAR(20), email VARCHAR(200), data VARCHAR(40), puntuacio VARCHAR(10), comentari VARCHAR(400), recomana VARCHAR(10));', "LOAD DATA LOCAL INFILE '~/Baixades/ressenyes_portal.csv' INTO TABLE stg_ressenyes CHARACTER SET latin1 FIELDS TERMINATED BY ';' OPTIONALLY ENCLOSED BY '\"' LINES TERMINATED BY '\\r\\n' IGNORE 1 LINES;", "INSERT INTO Ressenyes (codi, codi_hotel, codi_client, data, puntuacio, comentari, recomana) SELECT DISTINCT s.id, h.codi_hotel, c.codi_client, STR_TO_DATE(s.data, '%d/%m/%Y %H:%i'), REPLACE(s.puntuacio, ',', '.'), NULLIF(s.comentari, ''), s.recomana = 'Sí' FROM stg_ressenyes s JOIN Clients c ON c.email = LOWER(TRIM(s.email)) JOIN Hotels h ON h.codi_hotel = s.hotel;")),
          explica: 'Cinc ressenyes de vuit. Les tres que falten tenen una explicació: una de repetida, una d\'un client desconegut i una d\'un hotel inexistent. En una importació de veritat, aquestes dues últimes es retornen al proveïdor perquè les revisi.' },
        { tipus: 'number',
          enunciat: 'Per acabar, verifica: quantes files del fitxer (sense la capçalera) <b>no</b> han acabat a <code>Ressenyes</code>?',
          ok: 3, unitat: 'files',
          pista: 'Compara el nombre de línies de dades del fitxer amb <code>SELECT COUNT(*) FROM Ressenyes</code>.',
          explica: '8 − 5 = 3. Una importació no s\'acaba fins que es pot explicar cada fila que no ha entrat.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primera importació', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '10', nom: 'A mig camí', desc: 'Completa 10 activitats', p: s => [s.n, 10] },
    { id: 'totes', ab: '20', nom: 'Mestre/a de la importació', desc: 'Completa les 20 activitats', p: s => [s.n, 20] },
    { id: 'restaurador', ab: '♻', nom: 'Restaurador/a', desc: 'Completa les activitats de scripts i restauracions (2 a 4)', p: s => [['i2', 'i3', 'i4'].filter(x => s.fet(x)).length, 3] },
    { id: 'desconfiat', ab: '🔍', nom: 'Desconfiat/da', desc: 'Les activitats 4 i 6 sense cap errada', p: s => [['i4', 'i6'].filter(x => s.perfecta(x)).length, 2] },
    { id: 'dofi', ab: '🐬', nom: 'Dofí importador', desc: 'Completa les activitats de l\'assistent de Workbench (5 i 6)', p: s => [['i5', 'i6'].filter(x => s.fet(x)).length, 2] },
    { id: 'carregador', ab: '🚛', nom: 'Carregador/a', desc: 'Completa les activitats 7 i 8 de LOAD DATA', p: s => [['i7', 'i8'].filter(x => s.fet(x)).length, 2] },
    { id: 'avisos', ab: '⚠', nom: 'Llegeix els avisos', desc: 'L\'activitat 9 sense cap errada', p: s => [s.perfecta('i9') ? 1 : 0, 1] },
    { id: 'transformador', ab: '🛠', nom: 'Transformador/a', desc: 'Completa les activitats de transformació (10 a 12)', p: s => [['i10', 'i11', 'i12'].filter(x => s.fet(x)).length, 3] },
    { id: 'provisional', ab: '🧪', nom: 'Taula provisional', desc: 'Completa les activitats 13 i 14', p: s => [['i13', 'i14'].filter(x => s.fet(x)).length, 2] },
    { id: 'invisible', ab: '👻', nom: 'Caçador/a d\'invisibles', desc: 'Completa les activitats de codificació, BOM i separadors (15 a 17)', p: s => [['i15', 'i16', 'i17'].filter(x => s.fet(x)).length, 3] },
    { id: 'integritat', ab: '🔗', nom: 'Integritat referencial', desc: 'L\'activitat 18 sense cap errada', p: s => [s.perfecta('i18') ? 1 : 0, 1] },
    { id: 'json', ab: '🧾', nom: 'Domador/a de JSON', desc: 'Completa l\'activitat 19', p: s => [s.fet('i19') ? 1 : 0, 1] },
    { id: 'repte', ab: '🏆', nom: 'Importació impecable', desc: 'Completa el repte final', p: s => [s.fet('i20') ? 1 : 0, 1] },
    { id: 'ull', ab: '👁', nom: 'Ull de falcó', desc: '6 activitats sense cap errada', p: s => [s.perfectes, 6] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 20 activitats sense cap errada', p: s => [s.perfectes, 20] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];

  self.ACTIVITATS = { id: 'u6-importacio', titol: 'Tema 6 · Activitats 6 · Importació de dades', nom: 'Activitats 6 · Importació de dades',
    subtitol: 'Vint activitats, de més fàcil a més difícil, per importar amb scripts, l\'assistent de Workbench, LOAD DATA, transformacions i JSON_TABLE en un laboratori simulat (apartat 6.6).', tema: 'Tema 6 · Normalització i importació / exportació · Activitats',
    curs: ['u6', 'activitats', 'importacio'], A, INSIGNIES, XP_INSIGNIA: 20 };
})();
