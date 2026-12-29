/* Tema 7 · Activitats 1 · Vistes (apartat 7.2)
 * Deu activitats de dificultat creixent. Les primeres són visuals; a partir de la segona, les pràctiques es fan al
 * laboratori simulat (terminal i MySQL Workbench) amb una mostra de la base de dades cadena (activitats/export/mostra-vistes.js).
 * La capa sim-vistes.js hi afegeix les vistes, els usuaris i els permisos (GRANT), i les modificacions a través de vistes.
 * Passos 'lab': comprova(estat, ExportSim) valida el que ha fet l'alumne (vistes, dades resultants i registre d'accions).
 * fes(lab, estat) aplica la solució; .pla la descriu per a les proves automàtiques (test/act71_test.js).
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const X = () => self.ExportSim;
  const ko = msg => ({ ok: false, msg }), buit = msg => ({ buit: true, msg });
  const pre = s => '<pre>' + String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>';
  // sentència al servidor simulat com a root, sense deixar rastre de consultes al registre de l'alumne
  const q = (st, s) => X().sentencia(st, s, { usuari: 'root', db: 'cadena', on: 'prep' });
  function prep(st, clau, sents) { st.__prep = st.__prep || {}; if (st.__prep[clau]) return; st.__prep[clau] = true; sents.forEach(s => { const r = q(st, s); if (r.err) console.warn('prep', clau, s, r.err); }); }
  const vista = (st, n) => { const db = st.dbs.cadena; return db && db.vistes ? db.vistes[n.toLowerCase()] || null : null; };
  const existeixTaula = (st, n) => { const db = st.dbs.cadena; return !!(db && X()._.resolTaula(db, n)); };
  const valor = (st, s) => { const r = q(st, s); return r.err || !r.rows || !r.rows.length ? undefined : r.rows[0][0]; };
  const norm = rows => rows.map(r => JSON.stringify(r.map(v => v === null ? null : String(v)))).sort();
  const mateixes = (a, b) => { const x = norm(a), y = norm(b); return x.length === y.length && x.every((v, i) => v === y[i]); };
  const meu = e => e.on !== 'prep';
  const sqlOk = (st, re, f) => X().darrer(st, e => meu(e) && e.tipus === 'sql' && !e.err && re.test(e.sql) && (!f || f(e)));
  const dml = (st, nomVista, f) => st.log.filter(e => meu(e) && e.tipus === 'dmlvista' && e.vista.toLowerCase() === nomVista.toLowerCase() && (!f || f(e)));
  // comprova que la vista existeix, té aquestes columnes (en aquest ordre) i retorna les mateixes files que la consulta de referència
  function vistaBona(st, nom, cols, ref, extra) {
    const v = vista(st, nom);
    if (!v) { if (existeixTaula(st, nom)) return ko(nom + ' és una taula, no una vista. Esborra-la amb DROP TABLE i crea la vista amb CREATE VIEW.'); return buit('Encara no existeix la vista ' + nom + '.'); }
    const r = q(st, 'SELECT * FROM `' + v.nom + '`');
    if (r.err) return ko('La vista ' + nom + ' dona un error en consultar-la: ' + r.err.msg);
    if (cols) {
      const c = r.cols.map(x => x.toLowerCase());
      if (c.join(',') !== cols.join(',')) return ko('La vista ha de tenir les columnes ' + cols.join(', ') + ' (en aquest ordre), però té ' + r.cols.join(', ') + '.');
    }
    const e = q(st, ref);
    if (e.err) return ko('No s\'ha pogut comprovar: ' + e.err.msg);
    if (!mateixes(r.rows, e.rows)) return ko(r.rows.length === e.rows.length ? 'La vista retorna ' + r.rows.length + ' files, que és el nombre esperat, però el contingut no coincideix. Revisa les columnes i les condicions.' : 'La vista retorna ' + r.rows.length + ' files i n\'hauria de retornar ' + e.rows.length + '. Revisa el WHERE i els JOIN.');
    return extra ? extra(v) : true;
  }
  // solucions: pla executable al laboratori (i a les proves)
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
  // entra com a root al client mysql si encara no hi és; surt del client si hi és
  const ROOT = { term: 'mysql -u root -p cadena', fora: true }, SURT = { term: 'exit', dins: true };

  const LAB = { eines: ['workbench', 'terminal'], inici: 'workbench', wb: ['sql'] };
  const LAB_T = { eines: ['terminal', 'workbench'], inici: 'terminal', wb: ['sql'] };

  // vistes de partida (les mateixes que fa l'alumne a les activitats anteriors)
  const V_ACTIUS = "CREATE VIEW v_hotels_actius AS SELECT codi_hotel, nom, ciutat, categoria FROM Hotels WHERE estat = 'actiu'";
  const V_DETALL_SQL = 'SELECT r.codi, c.nom AS client, c.cognoms, h.nom AS hotel, h.ciutat,\n       r.data_entrada, r.data_sortida, r.estat, r.import_final\nFROM Reserves r\nJOIN Clients c ON c.codi_client = r.codi_client\nJOIN Hotels h ON h.codi_hotel = r.codi_hotel';
  const V_DETALL = 'CREATE VIEW v_reserves_detall AS\n' + V_DETALL_SQL;
  const DETALL_COLS = ['codi', 'client', 'cognoms', 'hotel', 'ciutat', 'data_entrada', 'data_sortida', 'estat', 'import_final'];
  const FACT_REF = "SELECT h.nom, COUNT(*), SUM(r.import_final) FROM Reserves r JOIN Hotels h ON h.codi_hotel = r.codi_hotel WHERE r.estat <> 'cancelada' GROUP BY h.codi_hotel, h.nom";
  const FACT = "CREATE VIEW v_facturacio_hotel (hotel, reserves, ingressos) AS\nSELECT h.nom, COUNT(*), SUM(r.import_final)\nFROM Reserves r\nJOIN Hotels h ON h.codi_hotel = r.codi_hotel\nWHERE r.estat <> 'cancelada'\nGROUP BY h.codi_hotel, h.nom;";
  const RECEPCIO_COLS = ['codi_empleat', 'codi_hotel', 'nom', 'cognoms', 'carrec', 'email', 'telefon'];
  const V_RECEPCIO = 'CREATE VIEW v_empleats_recepcio AS\nSELECT codi_empleat, codi_hotel, nom, cognoms, carrec, email, telefon\nFROM Empleats;';
  const PW_REC = 'Recepcio2027!', PW_COM = 'Comercial2027!';
  const RES_DESC = 'RES-2026-002044', RES_CANC = 'RES-2026-002954';

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'v1', titol: 'Una consulta amb nom', icona: '🪟', xp: 30, resum: 'Entén què és una vista i què la diferencia d\'una taula i d\'una còpia.',
      intro: 'La recepció de la cadena repeteix cada dia les mateixes consultes. Abans de crear-ne cap vista, cal tenir clar què és (i què no és) una vista.',
      passos: [
        { tipus: 'choice', pos: 1,
          enunciat: 'Què desa el servidor quan executes <code>CREATE VIEW v_serveis_actius AS SELECT nom, preu FROM Serveis WHERE actiu = 1</code>?',
          ops: ['La consulta SELECT, amb un nom i les opcions', 'Una còpia de les files que retorna la consulta', 'Un índex nou sobre les columnes nom i preu', 'Una taula temporal que s\'esborra en sortir'],
          pista: 'Pensa què passa si demà algú desactiva un servei: la vista ho ha de veure sense fer res.',
          explica: 'Una vista és una consulta desada amb un nom. No guarda dades: cada vegada que la consultes, el servidor executa el <code>SELECT</code> sobre les taules base.' },
        { tipus: 'buckets',
          enunciat: 'Classifica cada característica segons a què correspon.',
          grups: ['Vista', 'Taula base', 'Còpia (CREATE TABLE … AS SELECT)'],
          cartes: [['Es crea amb CREATE VIEW', 0], ['Només ocupa la definició, no les dades', 0], ['Sempre mostra l\'estat actual de les dades', 0], ['És on l\'aplicació insereix les reserves', 1], ['Té la clau primària i l\'AUTO_INCREMENT', 1], ['És una foto: no veu els canvis posteriors', 2], ['Duplica les dades i s\'ha de tornar a generar', 2]],
          pista: 'Una còpia feta amb CREATE TABLE … AS SELECT és una taula nova, però les dades són les del moment en què es va fer.',
          explica: 'La taula base guarda les dades de veritat. La còpia és una taula nova amb les dades d\'un moment concret, sense clau primària ni índexs. La vista és només la consulta: no duplica res i sempre està al dia.' },
        { tipus: 'choice', pos: 2,
          html: pre("CREATE VIEW v_serveis_actius AS\nSELECT nom, preu FROM Serveis WHERE actiu = 1;\n\nUPDATE Serveis SET preu = 18 WHERE nom = 'Esmorzar bufet';\n\nSELECT * FROM v_serveis_actius WHERE nom = 'Esmorzar bufet';"),
          enunciat: 'L\'esmorzar costava 16 €. Què retorna l\'últim <code>SELECT</code>?',
          ops: ['L\'esmorzar a 18 €, el preu nou', 'L\'esmorzar a 16 € fins que es refaci la vista', 'Un error, perquè la taula base ha canviat', 'Cap fila: la vista ja no reconeix el servei'],
          pista: 'La vista no té cap còpia del preu.',
          explica: 'El <code>SELECT</code> sobre la vista torna a executar la consulta sobre <code>Serveis</code>, i hi troba el preu nou. Una vista mai no queda desactualitzada.' },
        { tipus: 'tria', opcions: ['Sí', 'No'],
          enunciat: 'Es pot fer amb una vista?',
          elements: ['Consultar-la amb WHERE, ORDER BY i LIMIT', 'Fer-ne un JOIN amb una taula', 'Donar-hi permís sense donar-ne a les taules base', 'Amagar columnes com el salari o el DNI', 'Guardar-hi dades que no siguin a cap taula', 'Guardar el resultat per no haver de tornar a calcular-lo'],
          ok: [0, 0, 0, 0, 1, 1],
          pista: 'Una vista es fa servir com una taula en un SELECT, però no té dades pròpies.',
          explica: 'Una vista es consulta com una taula: amb filtres, ordenació, JOIN… També serveix per amagar columnes i per donar permisos. El que no fa és guardar dades: ni pròpies ni el resultat calculat (MySQL no té vistes materialitzades).' },
        { tipus: 'choice', pos: 0,
          enunciat: 'On «viu» la vista <code>v_serveis_actius</code>?',
          ops: ['Dins la base de dades cadena, com les taules', 'Al client que la va crear, en un fitxer local', 'A la base de dades mysql, la del sistema', 'A la memòria del servidor, fins que reinicia'],
          pista: 'Després de crear-la, apareix a SHOW TABLES de cadena.',
          explica: 'Una vista és un objecte de la base de dades on es crea, com una taula. Per això surt a <code>SHOW TABLES</code>, es pot consultar des de qualsevol client i es guarda a les còpies de seguretat.' }
      ] },
    /* 2 ------------------------------------------------------------------ */
    { id: 'v2', titol: 'La primera vista', icona: '🛠', xp: 40, resum: 'Crea una vista, consulta-la i reconeix-la a SHOW FULL TABLES.',
      intro: 'A recepció volen una llista dels hotels oberts (els que tenen <code>estat = \'actiu\'</code>) amb el codi, el nom, la ciutat i la categoria, sense haver d\'escriure cada vegada el filtre.',
      lab: LAB,
      passos: [
        { tipus: 'buits',
          enunciat: 'Completa la sentència que crea la vista.',
          plantilla: "CREATE {0} v_hotels_actius {1}\nSELECT codi_hotel, nom, ciutat, categoria\nFROM Hotels\n{2} estat = 'actiu';",
          opcions: [['VIEW', 'TABLE', 'QUERY', 'INDEX'], ['AS', 'IS', 'FROM', 'WITH'], ['WHERE', 'HAVING', 'WHEN', 'IF']],
          ok: [0, 0, 0],
          pista: 'És com un CREATE TABLE … AS SELECT, però amb una altra paraula per a l\'objecte.',
          explica: 'La sintaxi és <code>CREATE VIEW nom AS SELECT …</code>. Tot el que va després de <code>AS</code> és una consulta normal.' },
        { tipus: 'lab',
          enunciat: 'Crea la vista <code>v_hotels_actius</code> amb les columnes <code>codi_hotel</code>, <code>nom</code>, <code>ciutat</code> i <code>categoria</code> dels hotels actius. Pots fer servir el Workbench (pestanya SQL) o el terminal (<code>mysql -u root -p cadena</code>, contrasenya <code>root</code>).',
          comprova: st => vistaBona(st, 'v_hotels_actius', ['codi_hotel', 'nom', 'ciutat', 'categoria'], "SELECT codi_hotel, nom, ciutat, categoria FROM Hotels WHERE estat = 'actiu'"),
          pista: 'És la sentència del pas anterior. Si t\'equivoques, <code>DROP VIEW v_hotels_actius;</code> i torna-la a crear.',
          solucio: pre(V_ACTIUS + ';'),
          fes: F(WB(V_ACTIUS + ';')),
          explica: 'La vista ja existeix i surt a l\'arbre <b>SCHEMAS</b> del Workbench amb una icona diferent de la de les taules.' },
        { tipus: 'lab',
          enunciat: 'Fes servir la vista: mostra els hotels actius de <b>Palma</b>, ordenats per categoria de més a menys.',
          comprova(st) {
            const n = +valor(st, "SELECT COUNT(*) FROM Hotels WHERE estat = 'actiu' AND ciutat = 'Palma'");
            const e = sqlOk(st, /^\s*SELECT[\s\S]*\bFROM\s+`?v_hotels_actius\b/i);
            if (!e) return buit('Encara no has fet cap SELECT sobre la vista v_hotels_actius.');
            if (!/palma/i.test(e.sql)) return ko('Falta filtrar per la ciutat de Palma.');
            if (!/ORDER\s+BY\s+`?categoria`?\s+DESC/i.test(e.sql)) return ko('Falta ordenar per categoria de més a menys (ORDER BY categoria DESC).');
            if (e.res && e.res.n !== n) return ko('La consulta retorna ' + e.res.n + ' files i n\'hi ha d\'haver ' + n + '.');
            return true;
          },
          pista: 'Escriu la consulta com si v_hotels_actius fos una taula: <code>SELECT … FROM v_hotels_actius WHERE … ORDER BY …</code>.',
          solucio: pre("SELECT * FROM v_hotels_actius\nWHERE ciutat = 'Palma'\nORDER BY categoria DESC;"),
          fes: F(WB("SELECT * FROM v_hotels_actius WHERE ciutat = 'Palma' ORDER BY categoria DESC;")),
          explica: 'No has hagut de repetir <code>estat = \'actiu\'</code>: el filtre és dins la vista, i el teu <code>WHERE</code> s\'hi afegeix.' },
        { tipus: 'lab',
          enunciat: 'Fes una llista de <b>només les vistes</b> de la base de dades <code>cadena</code> (no les taules).',
          comprova(st) {
            const e = sqlOk(st, /^\s*SHOW\s+FULL\s+TABLES\b/i);
            if (!e) { if (sqlOk(st, /^\s*SHOW\s+TABLES\b/i)) return ko('SHOW TABLES no diu de quin tipus és cada objecte. Afegeix-hi FULL.'); return buit('Encara no has fet SHOW FULL TABLES.'); }
            if (!/Table_type\s*=\s*'VIEW'/i.test(e.sql) && !/LIKE\s+'v_%'/i.test(e.sql)) return ko('Surten totes les taules. Filtra pel tipus: WHERE Table_type = \'VIEW\'.');
            if (!/Table_type\s*=\s*'VIEW'/i.test(e.sql)) return ko('Filtrar pel nom només funciona si totes les vistes comencen per v_. És millor filtrar pel tipus: WHERE Table_type = \'VIEW\'.');
            return true;
          },
          pista: '<code>SHOW FULL TABLES</code> afegeix la columna <code>Table_type</code>, que es pot fer servir en un <code>WHERE</code>.',
          solucio: pre("SHOW FULL TABLES WHERE Table_type = 'VIEW';"),
          fes: F(WB("SHOW FULL TABLES WHERE Table_type = 'VIEW';")),
          explica: 'Les taules tenen <code>BASE TABLE</code> i les vistes, <code>VIEW</code>. També ho pots consultar a <code>information_schema.VIEWS</code>.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Demà l\'hotel Urban Stay Palma Portixol tanca per reformes (<code>UPDATE Hotels SET estat = \'renovació\' WHERE codi_hotel = 6</code>). Què cal fer amb <code>v_hotels_actius</code>?',
          ops: ['Res: deixarà de sortir-hi tot sol', 'Tornar-la a crear amb CREATE OR REPLACE', 'Esborrar-ne la fila amb DELETE', 'Executar ALTER VIEW per actualitzar-la'],
          pista: 'La vista és la consulta, no el resultat.',
          explica: 'Cada consulta sobre la vista torna a aplicar el filtre <code>estat = \'actiu\'</code>. Quan l\'hotel canviï d\'estat, deixarà de sortir-hi sense fer res.' }
      ] },
    /* 3 ------------------------------------------------------------------ */
    { id: 'v3', titol: 'Posar nom a les columnes', icona: '🏷', xp: 45, resum: 'Controla els noms de les columnes d\'una vista i crea\'n una amb agregats.',
      intro: 'Direcció vol consultar la facturació de cada hotel sense escriure cada vegada el <code>JOIN</code> i el <code>GROUP BY</code>. Les columnes d\'una vista han de tenir noms clars i sense repetir.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 2,
          html: pre('CREATE VIEW v_reserves_noms AS\nSELECT r.codi, c.nom, h.nom\nFROM Reserves r\nJOIN Clients c ON c.codi_client = r.codi_client\nJOIN Hotels h ON h.codi_hotel = r.codi_hotel;'),
          enunciat: 'Què passa en executar aquesta sentència?',
          ops: ['ERROR 1060: hi ha dues columnes que es diuen nom', 'Es crea, i la segona columna es diu nom_1', 'Es crea, i les dues columnes es diuen c.nom i h.nom', 'ERROR 1052: la columna nom és ambigua'],
          pista: 'El prefix c. o h. serveix per trobar la columna, però no forma part del nom de la columna resultant.',
          explica: 'Totes dues columnes es diuen <code>nom</code>, i en una vista (com en una taula) no hi pot haver dos noms iguals. Cal posar àlies: <code>c.nom AS client, h.nom AS hotel</code>.' },
        { tipus: 'match',
          enunciat: 'Com es diuen les columnes de cada vista?',
          elements: ['CREATE VIEW v AS SELECT h.nom, COUNT(*) FROM …', 'CREATE VIEW v AS SELECT h.nom AS hotel, COUNT(*) AS reserves FROM …', 'CREATE VIEW v (hotel, reserves) AS SELECT h.nom, COUNT(*) FROM …', 'CREATE VIEW v (a, b) AS SELECT h.nom AS hotel, COUNT(*) AS reserves FROM …', 'CREATE VIEW v (hotel) AS SELECT h.nom, COUNT(*) FROM …'],
          opcions: ['nom i COUNT(*)', 'hotel i reserves', 'a i b', 'ERROR 1353: el nombre de columnes no coincideix', 'h.nom i COUNT(*)', 'ERROR 1060: columna duplicada'],
          ok: [0, 1, 1, 2, 3],
          pista: 'Si hi ha llista de columnes després del nom de la vista, mana la llista.',
          explica: 'Sense àlies, la columna pren el nom de l\'expressió (<code>COUNT(*)</code>), que és incòmode de fer servir. Els àlies o la llista de columnes ho resolen; si hi ha totes dues coses, guanya la llista, i ha de tenir tantes columnes com el <code>SELECT</code>.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>v_facturacio_hotel</code> amb les columnes <code>hotel</code>, <code>reserves</code> i <code>ingressos</code>: per a cada hotel que té reserves, el nom, el nombre de reserves que <b>no</b> estan cancel·lades i la suma de <code>import_final</code> d\'aquestes reserves.',
          comprova: st => vistaBona(st, 'v_facturacio_hotel', ['hotel', 'reserves', 'ingressos'], FACT_REF),
          pista: 'JOIN de Reserves amb Hotels, <code>WHERE r.estat &lt;&gt; \'cancelada\'</code> i <code>GROUP BY h.codi_hotel, h.nom</code>. Posa els noms amb àlies o amb una llista de columnes.',
          solucio: pre(FACT),
          fes: F(WB(FACT)),
          explica: 'Agrupar pel codi i pel nom evita barrejar dos hotels que es diguessin igual. Amb la llista de columnes, el <code>SELECT</code> pot quedar sense àlies.' },
        { tipus: 'lab',
          enunciat: 'Amb la vista, mostra els <b>3 hotels que més ingressen</b>.',
          comprova(st) {
            const e = sqlOk(st, /^\s*SELECT[\s\S]*\bFROM\s+`?v_facturacio_hotel\b/i);
            if (!e) return buit('Encara no has fet cap SELECT sobre la vista v_facturacio_hotel.');
            if (!/ORDER\s+BY\s+(`?ingressos`?|3)\s+DESC/i.test(e.sql)) return ko('Cal ordenar per ingressos de més a menys.');
            if (!/LIMIT\s+3\b/i.test(e.sql)) return ko('Cal quedar-se només amb els 3 primers (LIMIT 3).');
            if (/GROUP\s+BY|SUM\s*\(/i.test(e.sql)) return ko('No cal tornar a agrupar ni sumar: la vista ja ho fa.');
            return true;
          },
          pista: 'La columna ingressos ja és a la vista: només cal ordenar-la i limitar.',
          solucio: pre('SELECT hotel, ingressos\nFROM v_facturacio_hotel\nORDER BY ingressos DESC\nLIMIT 3;'),
          fes: F(WB('SELECT hotel, ingressos FROM v_facturacio_hotel ORDER BY ingressos DESC LIMIT 3;')),
          explica: 'Una consulta de cinc línies amb <code>JOIN</code>, <code>WHERE</code> i <code>GROUP BY</code> ha quedat en un <code>SELECT</code> senzill. Per això els noms clars de les columnes són tan importants.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què és millor que la columna es digui <code>ingressos</code> i no <code>SUM(r.import_final)</code>?',
          ops: ['Perquè es pugui fer servir còmodament fora de la vista', 'Perquè MySQL no admet parèntesis en el nom d\'una columna', 'Perquè així la suma es calcula una sola vegada i es desa', 'Perquè els noms llargs fan la vista més lenta de consultar'],
          pista: 'Pensa en l\'ORDER BY del pas anterior.',
          explica: 'Amb el nom automàtic hauries d\'escriure <code>ORDER BY `SUM(r.import_final)` DESC</code>, amb accents greus. Un nom clar fa la vista fàcil d\'usar. La suma es continua calculant cada vegada.' }
      ] },
    /* 4 ------------------------------------------------------------------ */
    { id: 'v4', titol: 'Amagar els JOIN', icona: '🔗', xp: 50, resum: 'Crea una vista que simplifiqui una consulta de tres taules.',
      intro: 'Per veure una reserva amb el nom del client i de l\'hotel, a recepció han d\'unir <code>Reserves</code>, <code>Clients</code> i <code>Hotels</code>. Una vista els estalviarà els <code>JOIN</code>.',
      lab: LAB,
      passos: [
        { tipus: 'buits',
          enunciat: 'Completa les condicions dels JOIN.',
          plantilla: 'CREATE VIEW v_reserves_detall AS\nSELECT r.codi, c.nom AS client, c.cognoms, h.nom AS hotel, h.ciutat,\n       r.data_entrada, r.data_sortida, r.estat, r.import_final\nFROM Reserves r\nJOIN Clients c ON {0}\nJOIN Hotels h ON {1};',
          opcions: [['c.codi_client = r.codi_client', 'c.codi_client = r.codi_reserva', 'c.codi_client = h.codi_hotel', 'c.nom = r.codi'], ['h.codi_hotel = r.codi_hotel', 'h.codi_hotel = c.codi_client', 'h.codi_hotel = r.codi_reserva', 'h.nom = r.codi']],
          ok: [0, 0],
          pista: 'Cada reserva té la clau forana del client i la de l\'hotel.',
          explica: 'Les claus foranes <code>codi_client</code> i <code>codi_hotel</code> de <code>Reserves</code> enllacen amb les claus primàries de <code>Clients</code> i <code>Hotels</code>.' },
        { tipus: 'lab',
          enunciat: 'Crea la vista <code>v_reserves_detall</code> amb les columnes <code>codi</code>, <code>client</code>, <code>cognoms</code>, <code>hotel</code>, <code>ciutat</code>, <code>data_entrada</code>, <code>data_sortida</code>, <code>estat</code> i <code>import_final</code>.',
          comprova: st => vistaBona(st, 'v_reserves_detall', DETALL_COLS, V_DETALL_SQL),
          pista: 'És la sentència del pas anterior. Recorda els àlies <code>client</code> i <code>hotel</code>: sense ells, hi hauria dues columnes <code>nom</code>.',
          solucio: pre(V_DETALL + ';'),
          fes: F(WB(V_DETALL + ';')),
          explica: 'Ara una reserva amb tots els noms es consulta amb un sol <code>SELECT</code> sobre la vista.' },
        { tipus: 'lab',
          enunciat: 'Amb la vista, compta quantes reserves <b>confirmades</b> hi ha a cada ciutat.',
          comprova(st) {
            const n = +valor(st, "SELECT COUNT(DISTINCT h.ciutat) FROM Reserves r JOIN Hotels h ON h.codi_hotel = r.codi_hotel WHERE r.estat = 'confirmada'");
            const e = sqlOk(st, /^\s*SELECT[\s\S]*\bFROM\s+`?v_reserves_detall\b/i);
            if (!e) return buit('Encara no has fet cap SELECT sobre la vista v_reserves_detall.');
            if (/\bJOIN\b/i.test(e.sql)) return ko('No cal cap JOIN: la vista ja té la ciutat.');
            if (!/confirmada/i.test(e.sql)) return ko('Falta quedar-te només amb les reserves confirmades.');
            if (!/GROUP\s+BY\s+`?ciutat`?/i.test(e.sql)) return ko('Cal agrupar per ciutat.');
            if (e.res && e.res.n !== n) return ko('La consulta hauria de retornar ' + n + ' files, una per ciutat.');
            return true;
          },
          pista: '<code>SELECT ciutat, COUNT(*) FROM v_reserves_detall WHERE … GROUP BY ciutat</code>',
          solucio: pre("SELECT ciutat, COUNT(*) AS confirmades\nFROM v_reserves_detall\nWHERE estat = 'confirmada'\nGROUP BY ciutat;"),
          fes: F(WB("SELECT ciutat, COUNT(*) AS confirmades FROM v_reserves_detall WHERE estat = 'confirmada' GROUP BY ciutat;")),
          explica: 'Sobre una vista es pot filtrar, agrupar i ordenar com sobre una taula.' },
        { tipus: 'lab',
          enunciat: 'Mostra la reserva <code>' + RES_CANC + '</code> amb el nom del client i de l\'hotel.',
          comprova(st) {
            const e = sqlOk(st, /^\s*SELECT[\s\S]*\bFROM\s+`?v_reserves_detall\b/i, x => x.sql.includes(RES_CANC));
            if (!e) return buit('Encara no has consultat aquesta reserva a la vista v_reserves_detall.');
            if (e.res && e.res.n !== 1) return ko('La consulta ha de retornar exactament una fila.');
            return true;
          },
          pista: 'Filtra per la columna <code>codi</code> de la vista.',
          solucio: pre("SELECT * FROM v_reserves_detall WHERE codi = '" + RES_CANC + "';"),
          fes: F(WB("SELECT * FROM v_reserves_detall WHERE codi = '" + RES_CANC + "';")),
          explica: 'Sense la vista hauries hagut d\'escriure els dos <code>JOIN</code> per a una consulta tan senzilla.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'La consulta anterior sobre la vista, és més lenta que escriure els JOIN a mà amb el mateix WHERE?',
          ops: ['No: el servidor combina el WHERE amb la consulta de la vista', 'Sí: primer calcula totes les files de la vista i després filtra', 'Sí: les vistes no poden fer servir els índexs de les taules', 'No: la vista guarda el resultat i no ha de fer els JOIN'],
          pista: 'Recorda l\'algorisme MERGE.',
          explica: 'Amb <code>MERGE</code> (el que tria normalment el servidor), la vista es fusiona amb la teva consulta i el <code>WHERE</code> s\'aplica directament a les taules, fent servir els índexs. La vista no guarda cap resultat.' }
      ] },
    /* 5 ------------------------------------------------------------------ */
    { id: 'v5', titol: 'Modificar, inspeccionar i esborrar', icona: '🔧', xp: 50, resum: 'Fes servir CREATE OR REPLACE, ALTER VIEW, SHOW CREATE VIEW i DROP VIEW.',
      intro: 'A la base de dades ja hi ha la vista <code>v_hotels_actius</code> de l\'activitat 2 i una vista antiga, <code>v_prova_antiga</code>, que ja no fa servir ningú. Recepció vol afegir la valoració a la llista d\'hotels.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'v5', [V_ACTIUS, 'CREATE VIEW v_prova_antiga AS SELECT codi_hotel, nom FROM Hotels WHERE categoria = 5']); lab.refresca(); },
          enunciat: 'Modifica <code>v_hotels_actius</code> perquè, al final, també mostri la columna <code>valoracio_mitjana</code>. <b>No</b> l\'esborris: fes-ho amb una sola sentència.',
          comprova(st) {
            if (st.log.some(e => meu(e) && e.tipus === 'vista' && e.accio === 'drop' && e.nom.toLowerCase() === 'v_hotels_actius')) return ko('Has esborrat la vista. Es pot canviar sense fer DROP, amb CREATE OR REPLACE VIEW o ALTER VIEW. Torna a provar-ho.');
            if (!vista(st, 'v_hotels_actius')) return ko('La vista v_hotels_actius ja no existeix.');
            if (!st.log.some(e => meu(e) && e.tipus === 'vista' && /replace|alter/.test(e.accio) && e.nom.toLowerCase() === 'v_hotels_actius')) return buit('Encara no has modificat la vista v_hotels_actius.');
            return vistaBona(st, 'v_hotels_actius', ['codi_hotel', 'nom', 'ciutat', 'categoria', 'valoracio_mitjana'], "SELECT codi_hotel, nom, ciutat, categoria, valoracio_mitjana FROM Hotels WHERE estat = 'actiu'");
          },
          pista: 'Si la vista existeix, <code>CREATE VIEW</code> dona error. Prova <code>CREATE OR REPLACE VIEW</code> o <code>ALTER VIEW</code> amb la consulta sencera.',
          solucio: pre("CREATE OR REPLACE VIEW v_hotels_actius AS\nSELECT codi_hotel, nom, ciutat, categoria, valoracio_mitjana\nFROM Hotels\nWHERE estat = 'actiu';\n\n-- o bé\nALTER VIEW v_hotels_actius AS\nSELECT codi_hotel, nom, ciutat, categoria, valoracio_mitjana\nFROM Hotels\nWHERE estat = 'actiu';"),
          fes: F(WB("CREATE OR REPLACE VIEW v_hotels_actius AS SELECT codi_hotel, nom, ciutat, categoria, valoracio_mitjana FROM Hotels WHERE estat = 'actiu';")),
          explica: 'Tant <code>CREATE OR REPLACE</code> com <code>ALTER VIEW</code> substitueixen la consulta sencera: no es pot «afegir una columna» a una vista, s\'ha de tornar a escriure. Com que no s\'esborra, els permisos que tenia es conserven.' },
        { tipus: 'buits',
          enunciat: 'Completa cada sentència segons la situació.',
          plantilla: '-- No saps si la vista existeix i la vols deixar amb aquesta definició:\nCREATE {0} VIEW v_x AS SELECT …;\n\n-- Saps segur que existeix i la vols canviar:\n{1} VIEW v_x AS SELECT …;\n\n-- La vols esborrar sense error si no hi és:\nDROP VIEW {2} v_x;',
          opcions: [['OR REPLACE', 'IF NOT EXISTS', 'OR ALTER', 'FORCE'], ['ALTER', 'MODIFY', 'UPDATE', 'CHANGE'], ['IF EXISTS', 'IF FOUND', 'CASCADE', 'FORCE']],
          ok: [0, 0, 0],
          pista: 'MySQL 8.0 no té CREATE VIEW IF NOT EXISTS.',
          explica: '<code>CREATE OR REPLACE</code> crea o substitueix; <code>ALTER VIEW</code> només funciona si la vista ja existeix (si no, ERROR 1146); <code>DROP VIEW IF EXISTS</code> converteix l\'error en una nota.' },
        { tipus: 'lab',
          enunciat: 'Mostra la definició que el servidor ha desat per a <code>v_hotels_actius</code>.',
          comprova(st) {
            if (sqlOk(st, /^\s*SHOW\s+CREATE\s+VIEW\s+`?(cadena`?\.`?)?v_hotels_actius\b/i)) return true;
            if (sqlOk(st, /^\s*SHOW\s+CREATE\s+TABLE\s+`?(cadena`?\.`?)?v_hotels_actius\b/i)) return ko('Funciona, però per a una vista és més clar SHOW CREATE VIEW.');
            return buit('Encara no has consultat la definició de la vista.');
          },
          pista: 'Com <code>SHOW CREATE TABLE</code>, però per a vistes. Al terminal, acaba-la amb <code>\\G</code> per llegir-la millor.',
          solucio: pre('SHOW CREATE VIEW v_hotels_actius;\n-- al terminal, millor:\nSHOW CREATE VIEW v_hotels_actius\\G'),
          fes: F(WB('SHOW CREATE VIEW v_hotels_actius;')),
          explica: 'El servidor desa la consulta reescrita: amb el nom de cada columna entre accents greus, amb <code>AS</code> i amb les opcions <code>ALGORITHM</code>, <code>DEFINER</code> i <code>SQL SECURITY</code>, encara que tu no les escrivissis.' },
        { tipus: 'choice', pos: 1,
          html: pre('CREATE ALGORITHM=UNDEFINED DEFINER=`root`@`%` SQL SECURITY DEFINER VIEW `v_hotels_actius` AS select …'),
          enunciat: 'Què vol dir <code>SQL SECURITY DEFINER</code>?',
          ops: ['Que s\'executa amb els permisos de qui va crear la vista', 'Que només l\'usuari que la va definir la pot consultar', 'Que la vista només es pot modificar des de l\'usuari root', 'Que la consulta es fa amb els permisos de qui la consulta'],
          pista: 'DEFINER és qui la va crear; INVOKER és qui l\'està consultant.',
          explica: 'Amb <code>DEFINER</code>, quan algú consulta la vista, l\'accés a les taules base es comprova amb els permisos del creador (aquí, <code>root</code>). Ho aprofitaràs a l\'activitat 7 per donar accés a una vista sense donar-ne a la taula.' },
        { tipus: 'match',
          enunciat: 'Què fa cada valor d\'<code>ALGORITHM</code>?',
          elements: ['MERGE', 'TEMPTABLE', 'UNDEFINED'],
          opcions: ['Combina la vista amb la consulta que la fa servir', 'Calcula el resultat sencer en una taula temporal', 'Deixa triar el servidor, que prefereix MERGE', 'Copia les dades en una taula permanent'],
          ok: [0, 1, 2],
          pista: 'Cap algorisme guarda les dades de manera permanent.',
          explica: '<code>MERGE</code> és el més eficient i permet modificar dades a través de la vista. <code>TEMPTABLE</code> calcula primer tot el resultat; la vista no és actualitzable. Si la vista té <code>GROUP BY</code> o <code>DISTINCT</code>, no es pot fusionar i el servidor fa servir una taula temporal.' },
        { tipus: 'lab',
          enunciat: 'Amb <b>una sola sentència</b>, esborra la vista <code>v_prova_antiga</code> i també <code>v_no_existeix</code>, que no hi és, sense que doni cap error.',
          comprova(st) {
            const e = X().darrer(st, x => meu(x) && x.tipus === 'sql' && /^\s*DROP\s+VIEW\b/i.test(x.sql));
            if (!e) return buit('Encara no has executat cap DROP VIEW.');
            if (vista(st, 'v_prova_antiga')) return e.err ? ko('El DROP VIEW ha fallat: ' + e.err.msg + '. Amb IF EXISTS, la vista que no existeix no provoca error.') : buit('La vista v_prova_antiga encara existeix.');
            if (!sqlOk(st, /^\s*DROP\s+VIEW\s+IF\s+EXISTS\b[\s\S]*v_prova_antiga[\s\S]*v_no_existeix|^\s*DROP\s+VIEW\s+IF\s+EXISTS\b[\s\S]*v_no_existeix[\s\S]*v_prova_antiga/i)) return ko('Has esborrat v_prova_antiga, però s\'havia de fer en una sola sentència amb totes dues vistes i sense error.');
            if (!vista(st, 'v_hotels_actius')) return ko('Has esborrat també v_hotels_actius! Torna-la a crear.');
            return true;
          },
          pista: '<code>DROP VIEW</code> admet diverses vistes separades per comes. Hi falta l\'opció que evita l\'error.',
          solucio: pre('DROP VIEW IF EXISTS v_prova_antiga, v_no_existeix;\nSHOW WARNINGS;'),
          fes: F(WB('DROP VIEW IF EXISTS v_prova_antiga, v_no_existeix;')),
          explica: 'Amb <code>IF EXISTS</code>, la vista que no existeix genera una nota (1051) en lloc d\'un error, i la resta s\'esborren igualment. És el que fan els scripts que s\'han de poder executar més d\'una vegada.' }
      ] },
    /* 6 ------------------------------------------------------------------ */
    { id: 'v6', titol: 'Vistes que es trenquen', icona: '💥', xp: 55, resum: 'SELECT * congelat, taules esborrades, vistes sobre vistes i ORDER BY.',
      intro: 'Les vistes depenen de les taules (i de les vistes) que fan servir. Quan aquestes canvien, una vista pot quedar desfasada o trencada.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 2,
          html: pre("CREATE VIEW v_serveis AS SELECT * FROM Serveis;\n\nALTER TABLE Serveis ADD COLUMN durada_min INT NULL;\n\nSELECT * FROM v_serveis;"),
          enunciat: 'Què mostra l\'últim <code>SELECT</code>?',
          ops: ['Les columnes d\'abans, sense durada_min', 'Totes les columnes, també durada_min', 'Un error, perquè la vista ha quedat trencada', 'Només la columna nova, durada_min'],
          pista: 'Mira què desa SHOW CREATE VIEW quan la vista es crea amb un asterisc.',
          explica: 'En crear la vista, l\'asterisc es converteix en la llista de columnes que hi havia en aquell moment. Les columnes noves de la taula no hi surten fins que la vista es torna a definir.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'v6', ['CREATE VIEW v_serveis AS SELECT * FROM Serveis', 'ALTER TABLE Serveis ADD COLUMN durada_min INT NULL', 'UPDATE Serveis SET durada_min = 60 WHERE codi_servei = 12']); lab.refresca(); },
          enunciat: 'A la base de dades ja ha passat: la vista <code>v_serveis</code> es va crear amb <code>SELECT *</code> i després s\'hi va afegir <code>durada_min</code>. Fes que <code>v_serveis</code> mostri totes les columnes actuals de <code>Serveis</code>.',
          comprova(st) {
            const v = vista(st, 'v_serveis'); if (!v) return ko('La vista v_serveis ja no existeix. Torna-la a crear.');
            const r = q(st, 'SELECT * FROM v_serveis LIMIT 1');
            if (r.err) return ko('La vista dona error: ' + r.err.msg);
            if (!r.cols.map(c => c.toLowerCase()).includes('durada_min')) return buit('La vista encara no mostra la columna durada_min.');
            return vistaBona(st, 'v_serveis', ['codi_servei', 'nom', 'preu', 'tipus', 'categoria', 'actiu', 'durada_min'], 'SELECT * FROM Serveis');
          },
          pista: 'Torna a definir la vista amb la mateixa consulta: l\'asterisc s\'expandirà de nou.',
          solucio: pre('CREATE OR REPLACE VIEW v_serveis AS SELECT * FROM Serveis;'),
          fes: F(WB('CREATE OR REPLACE VIEW v_serveis AS SELECT * FROM Serveis;')),
          explica: 'Per això és millor escriure les columnes una per una: queda clar què mostra la vista i, si la taula canvia, la vista no canvia sense voler.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'v6b', [V_DETALL, 'CREATE TABLE Ofertes (codi_oferta INT PRIMARY KEY, codi_hotel INT NOT NULL, descompte DECIMAL(4,1) NOT NULL)', 'INSERT INTO Ofertes VALUES (1, 2, 10.0), (2, 18, 15.0)', 'CREATE VIEW v_ofertes_actives AS SELECT codi_oferta, codi_hotel, descompte FROM Ofertes', 'DROP TABLE Ofertes']); lab.refresca(); },
          enunciat: 'Un company ha fet neteja i una de les vistes de <code>cadena</code> ha quedat <b>trencada</b>. Troba quina és i esborra-la. No toquis les altres.',
          comprova(st) {
            if (vista(st, 'v_ofertes_actives')) return buit('La vista trencada encara hi és.');
            if (!vista(st, 'v_serveis') || !vista(st, 'v_reserves_detall')) return ko('Has esborrat una vista que funcionava. Només s\'havia d\'esborrar la trencada.');
            return true;
          },
          pista: 'Llista les vistes amb <code>SHOW FULL TABLES WHERE Table_type = \'VIEW\'</code> i prova cada una amb <code>CHECK TABLE nom_vista;</code>. La trencada dona l\'error 1356.',
          solucio: pre("SHOW FULL TABLES WHERE Table_type = 'VIEW';\nCHECK TABLE v_ofertes_actives, v_reserves_detall, v_serveis;\nDROP VIEW v_ofertes_actives;"),
          fes: F(WB("SHOW FULL TABLES WHERE Table_type = 'VIEW';"), WB('CHECK TABLE v_ofertes_actives, v_reserves_detall, v_serveis;'), WB('DROP VIEW v_ofertes_actives;')),
          explica: 'MySQL deixa esborrar una taula encara que hi hagi vistes que la facin servir. La vista continua existint, però qualsevol consulta dona l\'error 1356. <code>CHECK TABLE</code> permet trobar-les.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>v_reserves_soller</code> <b>a partir de</b> <code>v_reserves_detall</code>: les mateixes columnes, però només les reserves dels hotels de Sóller.',
          comprova: st => vistaBona(st, 'v_reserves_soller', DETALL_COLS, V_DETALL_SQL + " WHERE h.ciutat = 'Sóller'", v => v.refs.some(r => r.nom.toLowerCase() === 'v_reserves_detall') ? true : ko('El resultat és correcte, però la vista s\'havia de fer sobre v_reserves_detall, no sobre les taules.')),
          pista: 'Una vista es pot fer servir al FROM d\'una altra vista.',
          solucio: pre("CREATE VIEW v_reserves_soller AS\nSELECT * FROM v_reserves_detall\nWHERE ciutat = 'Sóller';"),
          fes: F(WB("CREATE VIEW v_reserves_soller AS SELECT * FROM v_reserves_detall WHERE ciutat = 'Sóller';")),
          explica: 'Les vistes sobre vistes permeten construir per capes: una vista general i, a sobre, vistes més concretes. Si canvies la de sota, les de sobre ho noten.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Si ara executes <code>DROP VIEW v_reserves_detall</code>, què passa amb <code>v_reserves_soller</code>?',
          ops: ['Queda trencada: en consultar-la dona l\'error 1356', 'S\'esborra també ella, automàticament, en cascada', 'Continua funcionant, perquè té les seves dades copiades', 'MySQL no deixa esborrar v_reserves_detall'],
          pista: 'És el mateix cas que la taula Ofertes, però amb una vista.',
          explica: 'MySQL no comprova les dependències en esborrar: <code>v_reserves_soller</code> continua existint, però apunta a un objecte que ja no hi és. Abans d\'esborrar una vista, cal mirar si n\'hi ha d\'altres que la fan servir.' },
        { tipus: 'choice', pos: 3,
          html: pre('CREATE VIEW v_top AS\nSELECT nom, valoracio_mitjana\nFROM Hotels\nORDER BY valoracio_mitjana DESC\nLIMIT 3;\n\nSELECT * FROM v_top ORDER BY nom;'),
          enunciat: 'Què retorna l\'últim <code>SELECT</code>?',
          ops: ['Els 3 hotels més ben valorats, ordenats per nom', 'Els 3 primers hotels segons l\'ordre alfabètic del nom', 'Tots els hotels, ordenats per nom', 'Un error: una vista no pot tenir ORDER BY'],
          pista: 'El LIMIT forma part de la vista; l\'ORDER BY de fora només ordena el que la vista retorna.',
          explica: 'La vista sempre retorna els 3 més ben valorats. L\'<code>ORDER BY</code> exterior torna a ordenar aquestes 3 files. En general, és millor no posar <code>ORDER BY</code> dins les vistes i ordenar quan es consulten; amb <code>LIMIT</code>, en canvi, és necessari.' }
      ] },
    /* 7 ------------------------------------------------------------------ */
    { id: 'v7', titol: 'Amagar columnes i donar permisos', icona: '🔐', xp: 60, resum: 'Crea una vista sense dades sensibles i dona-hi accés a un usuari.',
      intro: 'Recepció ha de poder consultar el personal per saber qui és qui i com contactar-hi, però no ha de veure dades personals sensibles ni el salari. Ho faràs amb una vista i un usuari nou que només tingui permís sobre la vista.',
      lab: LAB_T,
      passos: [
        { tipus: 'tria', opcions: ['Es veu a la vista', 'S\'amaga'],
          enunciat: 'Quines columnes d\'<code>Empleats</code> ha de mostrar la vista per a recepció?',
          elements: ['codi_empleat', 'codi_hotel', 'nom i cognoms', 'dni', 'num_seguretat_social', 'carrec', 'email i telefon', 'salari_base'],
          ok: [0, 0, 0, 1, 1, 0, 0, 1],
          pista: 'Identificar i contactar, sí. Documents personals i diners, no.',
          explica: 'El DNI, el número de la Seguretat Social i el salari són dades sensibles que recepció no necessita. La resta serveix per saber qui és qui, on treballa i com trobar-lo.' },
        { tipus: 'lab',
          enunciat: 'Crea la vista <code>v_empleats_recepcio</code> amb les columnes <code>codi_empleat</code>, <code>codi_hotel</code>, <code>nom</code>, <code>cognoms</code>, <code>carrec</code>, <code>email</code> i <code>telefon</code> de tots els empleats. Entra amb <code>mysql -u root -p cadena</code> (contrasenya <code>root</code>) o fes-ho al Workbench.',
          comprova: st => vistaBona(st, 'v_empleats_recepcio', RECEPCIO_COLS, 'SELECT codi_empleat, codi_hotel, nom, cognoms, carrec, email, telefon FROM Empleats'),
          pista: 'Un SELECT de les set columnes de la taula Empleats, sense WHERE.',
          solucio: pre(V_RECEPCIO),
          fes: F(ROOT, T(V_RECEPCIO.replace(/\n/g, ' '))),
          explica: 'La vista té les mateixes files que la taula, però només les columnes que recepció pot veure.' },
        { tipus: 'lab',
          enunciat: 'Crea l\'usuari <code>\'recepcio\'@\'%\'</code> amb la contrasenya <code>' + PW_REC + '</code> i dona-li permís <b>només</b> per consultar la vista <code>v_empleats_recepcio</code>. (Fem servir <code>%</code> perquè al laboratori es connecta des de l\'ordinador <code>portatil</code>.)',
          comprova(st) {
            const U = st.users.recepcio;
            if (!U || !U.creat) return buit('Encara no existeix l\'usuari recepcio.');
            if (U.pass !== PW_REC) return ko('La contrasenya de recepcio no és ' + PW_REC + '. Esborra l\'usuari (DROP USER) i torna\'l a crear.');
            const g = U.grants || [];
            if (g.some(x => x.db === '*' || x.obj === '*')) return ko('Has donat permís sobre tota una base de dades (o totes). Només ha de tenir permís sobre la vista. Treu-lo amb REVOKE.');
            if (g.some(x => x.obj.toLowerCase() === 'empleats')) return ko('Recepcio té permís sobre la taula Empleats: així pot veure els salaris. Treu-lo amb REVOKE.');
            const v = g.find(x => x.obj.toLowerCase() === 'v_empleats_recepcio' && x.db.toLowerCase() === 'cadena');
            if (!v || !v.privs.includes('SELECT')) return buit('Encara falta el GRANT SELECT sobre cadena.v_empleats_recepcio.');
            if (v.privs.some(p => p !== 'SELECT')) return ko('Recepcio només ha de poder consultar (SELECT). Treu-li la resta de permisos amb REVOKE.');
            return true;
          },
          pista: '<code>CREATE USER \'recepcio\'@\'%\' IDENTIFIED BY \'…\';</code> i després <code>GRANT SELECT ON cadena.v_empleats_recepcio TO \'recepcio\'@\'%\';</code>',
          solucio: pre("CREATE USER 'recepcio'@'%' IDENTIFIED BY '" + PW_REC + "';\nGRANT SELECT ON cadena.v_empleats_recepcio TO 'recepcio'@'%';\nSHOW GRANTS FOR 'recepcio'@'%';"),
          fes: F(ROOT, T("CREATE USER 'recepcio'@'%' IDENTIFIED BY '" + PW_REC + "';"), T("GRANT SELECT ON cadena.v_empleats_recepcio TO 'recepcio'@'%';")),
          explica: 'El <code>GRANT</code> es pot fer sobre un objecte concret (<code>base_de_dades.objecte</code>), i una vista és un objecte com una taula.' },
        { tipus: 'lab',
          enunciat: 'Surt del client, torna a entrar com a <code>recepcio</code> i comprova que pots consultar la vista però <b>no</b> la taula <code>Empleats</code>.',
          comprova(st) {
            const des = st.log.filter(e => meu(e) && e.tipus === 'sql' && e.usuari === 'recepcio');
            if (!des.length) return buit('Encara no has executat res com a usuari recepcio. Surt amb exit i entra amb mysql -u recepcio -p cadena.');
            if (!des.some(e => !e.err && /^\s*SELECT[\s\S]*\bv_empleats_recepcio\b/i.test(e.sql))) return buit('Com a recepcio, consulta la vista v_empleats_recepcio.');
            if (!des.some(e => e.err && e.err.codi === 1142 && /\bEmpleats\b/i.test(e.sql))) return buit('Ara, com a recepcio, intenta consultar la taula Empleats: ha de donar l\'error 1142.');
            return true;
          },
          pista: '<code>exit</code>, <code>mysql -u recepcio -p cadena</code> i la contrasenya. Prova un <code>SELECT</code> sobre cada objecte.',
          solucio: pre("exit\nmysql -u recepcio -p cadena\nSELECT nom, cognoms, carrec FROM v_empleats_recepcio LIMIT 5;\nSELECT nom, salari_base FROM Empleats;   -- ERROR 1142"),
          fes: F(SURT, T('mysql -u recepcio -p cadena', PW_REC), T('SELECT nom, cognoms, carrec FROM v_empleats_recepcio LIMIT 5;'), T('SELECT nom, salari_base FROM Empleats;'), T('exit')),
          explica: 'Recepcio veu la vista, però el servidor li denega la taula. Fixa\'t també que <code>SHOW TABLES</code> només li mostra la vista: no sap ni que existeix <code>Empleats</code>.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Recepcio no té cap permís sobre <code>Empleats</code>. Per què pot consultar la vista, que llegeix aquesta taula?',
          ops: ['Per SQL SECURITY DEFINER: s\'usen els permisos de root', 'Les vistes no necessiten permisos sobre les taules base', 'Perquè el GRANT sobre la vista també dona SELECT sobre Empleats', 'Perquè recepcio és al mateix ordinador que el servidor'],
          pista: 'Mira el SHOW CREATE VIEW de la vista.',
          explica: 'Per defecte, una vista és <code>SQL SECURITY DEFINER</code>: el servidor comprova que recepcio pugui llegir la vista, i després accedeix a <code>Empleats</code> amb els permisos del creador. Recepcio no rep cap permís sobre la taula.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Si la vista s\'hagués creat amb <code>CREATE SQL SECURITY INVOKER VIEW …</code>, què passaria quan recepcio la consultàs?',
          ops: ['Error 1356: recepcio no té permís sobre Empleats', 'Funcionaria igual, perquè té el GRANT sobre la vista', 'Veuria totes les columnes d\'Empleats, també el salari', 'La vista no es podria crear si recepcio no existeix'],
          pista: 'INVOKER vol dir que es fan servir els permisos de qui la invoca, és a dir, de qui la consulta.',
          explica: 'Amb <code>INVOKER</code>, el servidor comprova els permisos de recepcio sobre <code>Empleats</code>, i no en té: la consulta falla amb l\'error 1356. Per amagar columnes amb una vista, cal <code>DEFINER</code>.' }
      ] },
    /* 8 ------------------------------------------------------------------ */
    { id: 'v8', titol: 'Modificar dades a través d\'una vista', icona: '✏', xp: 60, resum: 'Distingeix les vistes actualitzables i fes UPDATE a través d\'una vista.',
      intro: 'Una vista senzilla no només serveix per consultar: també es poden fer <code>UPDATE</code>, <code>INSERT</code> i <code>DELETE</code> a través seu, i el servidor els aplica a la taula base. Però no totes les vistes ho permeten.',
      lab: LAB_T,
      passos: [
        { tipus: 'tria', opcions: ['Actualitzable', 'No actualitzable'],
          enunciat: 'Quines d\'aquestes vistes deixen fer <code>UPDATE</code>?',
          elements: ["SELECT codi_hotel, nom, categoria FROM Hotels WHERE ciutat = 'Palma'", 'SELECT ciutat, COUNT(*) AS hotels FROM Hotels GROUP BY ciutat', 'SELECT DISTINCT ciutat FROM Hotels', 'SELECT codi_servei, nom, preu * 1.21 AS preu_iva FROM Serveis', 'SELECT nom, valoracio_mitjana FROM Hotels ORDER BY valoracio_mitjana DESC LIMIT 5', 'SELECT r.codi, r.estat, h.nom FROM Reserves r JOIN Hotels h ON h.codi_hotel = r.codi_hotel', 'SELECT h.nom, r.codi FROM Hotels h LEFT JOIN Reserves r ON r.codi_hotel = h.codi_hotel', 'CREATE ALGORITHM = TEMPTABLE VIEW … AS SELECT codi_hotel, nom FROM Hotels'],
          ok: [0, 1, 1, 0, 1, 0, 1, 1],
          pista: 'Cada fila de la vista ha de correspondre a una sola fila d\'una taula. Una columna calculada no impedeix modificar les altres.',
          explica: 'No són actualitzables les vistes amb agregats, <code>GROUP BY</code>, <code>DISTINCT</code>, <code>LIMIT</code>, <code>UNION</code>, subconsultes al <code>SELECT</code>, <code>LEFT JOIN</code> o <code>TEMPTABLE</code>. A la vista de <code>preu_iva</code> es pot canviar el nom, però no <code>preu_iva</code>. A la del <code>JOIN</code>, es pot canviar una de les dues taules a cada sentència.' },
        { tipus: 'lab',
          prepara(lab, st) {
            prep(st, 'v8', ["CREATE VIEW v_serveis_opcionals AS SELECT codi_servei, nom, preu, tipus FROM Serveis WHERE tipus = 'opcional'", V_DETALL]);
            if (!st.__preus) st.__preus = q(st, 'SELECT codi_servei, preu, tipus FROM Serveis').rows;
            lab.refresca();
          },
          enunciat: 'Hi ha la vista <code>v_serveis_opcionals</code> (<code>codi_servei</code>, <code>nom</code>, <code>preu</code> i <code>tipus</code> dels serveis opcionals). <b>A través de la vista</b>, puja un 5 % el preu de tots els serveis opcionals. Executa l\'<code>UPDATE</code> només una vegada. Fes-ho al terminal (<code>mysql -u root -p cadena</code>): al Workbench, el mode d\'actualitzacions segures bloqueja els <code>UPDATE</code> que no filtren per una clau, i caldria desactivar-lo abans amb <code>SET SQL_SAFE_UPDATES = 0;</code>',
          comprova(st) {
            const ups = dml(st, 'v_serveis_opcionals', e => e.op === 'UPDATE' && !e.err);
            const ara = {}; q(st, 'SELECT codi_servei, preu FROM Serveis').rows.forEach(r => { ara[r[0]] = +r[1]; });
            const base = st.__preus || [];
            const canviats = base.filter(r => Math.abs(ara[r[0]] - +r[1]) > 0.001);
            if (!canviats.length) return buit('Encara no ha canviat cap preu.');
            if (!ups.length) return ko('Els preus han canviat, però no a través de la vista v_serveis_opcionals. Fes l\'UPDATE sobre la vista.');
            if (canviats.some(r => r[2] !== 'opcional')) return ko('Has canviat el preu de serveis que no són opcionals.');
            const dos = base.filter(r => r[2] === 'opcional').every(r => Math.abs(ara[r[0]] - r[1] * 1.1025) <= 0.011);
            if (dos && base.some(r => r[2] === 'opcional' && +r[1] > 0)) return ko('Sembla que has pujat els preus dues vegades (un 10,25 %). Desfés-ho amb UPDATE v_serveis_opcionals SET preu = ROUND(preu / 1.1025 * 1.05, 2).');
            const mal = base.filter(r => r[2] === 'opcional' && Math.abs(ara[r[0]] - r[1] * 1.05) > 0.006);
            if (mal.length) return ko(mal.length + ' serveis opcionals no tenen el preu pujat un 5 % (per exemple, el ' + mal[0][0] + ': abans ' + mal[0][1] + ', ara ' + ara[mal[0][0]].toFixed(2) + ').');
            return true;
          },
          pista: 'Tracta la vista com una taula: <code>UPDATE v_serveis_opcionals SET preu = …</code>. No cal cap WHERE: la vista ja només té els opcionals.',
          solucio: pre('UPDATE v_serveis_opcionals\nSET preu = ROUND(preu * 1.05, 2);'),
          fes: F(ROOT, T('UPDATE v_serveis_opcionals SET preu = ROUND(preu * 1.05, 2);')),
          explica: 'El servidor afegeix la condició de la vista (<code>tipus = \'opcional\'</code>) a l\'<code>UPDATE</code> i el fa sobre <code>Serveis</code>. Els serveis inclosos i premium no s\'han tocat.' },
        { tipus: 'lab',
          enunciat: 'Ara, també a través de <code>v_serveis_opcionals</code>, canvia el tipus del servei <code>Late check-out</code> a <code>premium</code>. Després consulta la vista.',
          comprova(st) {
            const t = valor(st, "SELECT tipus FROM Serveis WHERE nom = 'Late check-out'");
            if (t !== 'premium') return buit('El servei Late check-out encara no és premium.');
            if (!dml(st, 'v_serveis_opcionals', e => e.op === 'UPDATE' && !e.err && /premium/i.test(e.sql)).length) return ko('El canvi s\'havia de fer a través de la vista v_serveis_opcionals.');
            return true;
          },
          pista: '<code>UPDATE v_serveis_opcionals SET tipus = … WHERE nom = …;</code>',
          solucio: pre("UPDATE v_serveis_opcionals SET tipus = 'premium' WHERE nom = 'Late check-out';\nSELECT * FROM v_serveis_opcionals;"),
          fes: F(ROOT, T("UPDATE v_serveis_opcionals SET tipus = 'premium' WHERE nom = 'Late check-out';"), T('SELECT * FROM v_serveis_opcionals;')),
          explica: 'L\'<code>UPDATE</code> ha funcionat… i el servei ja no surt a la vista.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'On és ara el <i>Late check-out</i>?',
          ops: ['A Serveis, com a premium: ja no compleix el WHERE de la vista', 'Enlloc: en sortir de la vista, s\'ha esborrat de Serveis', 'A Serveis, però encara com a opcional: el canvi no s\'ha guardat', 'Només a la vista, perquè té una còpia del servei'],
          pista: 'La vista no té dades: el canvi s\'ha fet a la taula.',
          explica: 'La fila de <code>Serveis</code> s\'ha modificat i ara és premium; com que la vista només mostra els opcionals, ja no hi surt. És el problema de les files que «desapareixen», que resoldràs a l\'activitat següent amb <code>WITH CHECK OPTION</code>.' },
        { tipus: 'lab',
          enunciat: 'La clienta de la reserva <code>' + RES_CANC + '</code> l\'ha anul·lada. A través de <code>v_reserves_detall</code> (la vista amb dos JOIN), canvia\'n l\'estat a <code>cancelada</code>.',
          comprova(st) {
            const e = valor(st, "SELECT estat FROM Reserves WHERE codi = '" + RES_CANC + "'");
            if (e !== 'cancelada') { const f = X().darrer(st, x => meu(x) && x.tipus === 'sql' && x.err && /^\s*UPDATE\s+`?v_reserves_detall\b/i.test(x.sql)); return f ? ko('L\'UPDATE ha fallat: ' + f.err.msg + (f.err.codi === 1393 ? '. Canvia només columnes d\'una de les taules.' : '')) : buit('La reserva encara no està cancel·lada.'); }
            if (!dml(st, 'v_reserves_detall', x => x.op === 'UPDATE' && !x.err).length) return ko('El canvi s\'havia de fer a través de la vista v_reserves_detall.');
            return true;
          },
          pista: 'Només canvies una columna de <code>Reserves</code>: es pot fer encara que la vista tingui JOIN.',
          solucio: pre("UPDATE v_reserves_detall\nSET estat = 'cancelada'\nWHERE codi = '" + RES_CANC + "';"),
          fes: F(ROOT, T("UPDATE v_reserves_detall SET estat = 'cancelada' WHERE codi = '" + RES_CANC + "';")),
          explica: 'En una vista amb <code>JOIN</code> (interns), un <code>UPDATE</code> funciona si totes les columnes que canvia són d\'una mateixa taula. El que no es pot fer és un <code>DELETE</code> (error 1395).' },
        { tipus: 'match',
          enunciat: 'Relaciona cada error amb la causa.',
          elements: ['ERROR 1288: The target table v_hotels_ciutat of the UPDATE is not updatable', 'ERROR 1393: Can not modify more than one base table through a join view', 'ERROR 1395: Can not delete from join view', "ERROR 1423: Field of view 'cadena.v_hotels_palma' underlying table doesn't have a default value", "ERROR 1348: Column 'preu_iva' is not updatable"],
          opcions: ['La vista té GROUP BY, DISTINCT, LIMIT o agregats', 'L\'UPDATE canvia columnes de dues taules alhora', 'S\'ha fet un DELETE sobre una vista amb JOIN', 'L\'INSERT no dona valor a una columna obligatòria que la vista no té', 'Es vol modificar una columna calculada', 'L\'usuari no té permís d\'UPDATE sobre la vista'],
          ok: [0, 1, 2, 3, 4],
          pista: 'L\'error 1423 sortiria amb un INSERT a una vista sense la columna adreca, que és NOT NULL i no té valor per defecte.',
          explica: 'Cada error correspon a una de les regles de les vistes actualitzables. La falta de permís seria l\'error 1142, que ja coneixes.' }
      ] },
    /* 9 ------------------------------------------------------------------ */
    { id: 'v9', titol: 'WITH CHECK OPTION', icona: '🛡', xp: 65, resum: 'Impedeix que una modificació deixi files fora de la vista.',
      intro: 'L\'equip de reserves ha de mantenir els serveis actius des d\'una vista, però no vol que, per error, algú en desactivi cap o n\'afegeixi un d\'inactiu. <code>WITH CHECK OPTION</code> fa que la vista només accepti canvis que la vista pugui continuar mostrant.',
      lab: LAB,
      passos: [
        { tipus: 'choice', pos: 3,
          html: pre("CREATE VIEW v_hotels_palma AS\nSELECT codi_hotel, nom, categoria, ciutat FROM Hotels\nWHERE ciutat = 'Palma';\n\nUPDATE v_hotels_palma SET ciutat = 'Sóller' WHERE codi_hotel = 1;"),
          enunciat: 'La vista no té <code>WITH CHECK OPTION</code>. Què fa l\'<code>UPDATE</code>?',
          ops: ['S\'executa, i l\'hotel 1 deixa de sortir a la vista', 'Dona error, perquè Sóller no compleix el WHERE', 'S\'executa, però l\'hotel 1 continua sortint a Palma', 'No fa res: 0 files, perquè la vista no té Sóller'],
          pista: 'És el mateix que va passar amb el Late check-out.',
          explica: 'Sense <code>CHECK OPTION</code>, una vista deixa fer canvis que treuen la fila del seu propi <code>WHERE</code>. Si la vista serveix per limitar què pot tocar algú, això és un forat.' },
        { tipus: 'lab',
          enunciat: 'Crea <code>v_serveis_actius</code> amb <code>codi_servei</code>, <code>nom</code>, <code>preu</code> i <code>actiu</code> dels serveis actius (<code>actiu = 1</code>), de manera que no accepti cap canvi que deixi un servei fora de la vista.',
          comprova: st => vistaBona(st, 'v_serveis_actius', ['codi_servei', 'nom', 'preu', 'actiu'], 'SELECT codi_servei, nom, preu, actiu FROM Serveis WHERE actiu = 1', v => v.check ? true : ko('La vista és correcta, però li falta WITH CHECK OPTION. Torna-la a definir amb CREATE OR REPLACE.')),
          pista: '<code>WITH CHECK OPTION</code> va al final, després del <code>WHERE</code>.',
          solucio: pre('CREATE VIEW v_serveis_actius AS\nSELECT codi_servei, nom, preu, actiu\nFROM Serveis\nWHERE actiu = 1\nWITH CHECK OPTION;'),
          fes: F(WB('CREATE VIEW v_serveis_actius AS SELECT codi_servei, nom, preu, actiu FROM Serveis WHERE actiu = 1 WITH CHECK OPTION;')),
          explica: 'Si no hi escrius <code>LOCAL</code> ni <code>CASCADED</code>, MySQL hi posa <code>CASCADED</code>. Ho pots veure amb <code>SHOW CREATE VIEW</code>.' },
        { tipus: 'lab',
          enunciat: 'Posa a prova la vista: intenta <b>desactivar</b> l\'esmorzar bufet (<code>codi_servei = 2</code>) a través de <code>v_serveis_actius</code>. Ha de fallar.',
          comprova(st) {
            if (valor(st, 'SELECT actiu FROM Serveis WHERE codi_servei = 2') !== '1') return ko('L\'esmorzar s\'ha desactivat! La vista no té WITH CHECK OPTION o el canvi s\'ha fet sobre la taula. Torna\'l a activar amb UPDATE Serveis SET actiu = 1 WHERE codi_servei = 2 i revisa la vista.');
            if (!dml(st, 'v_serveis_actius', e => e.err && e.err.codi === 1369).length) return buit('Encara no has provat de desactivar el servei 2 a través de la vista.');
            return true;
          },
          pista: '<code>UPDATE v_serveis_actius SET actiu = 0 WHERE codi_servei = 2;</code>',
          solucio: pre('UPDATE v_serveis_actius SET actiu = 0 WHERE codi_servei = 2;\n-- ERROR 1369 (HY000): CHECK OPTION failed \'cadena.v_serveis_actius\''),
          fes: F(WB('UPDATE v_serveis_actius SET actiu = 0 WHERE codi_servei = 2;')),
          explica: 'Després del canvi, la fila ja no compliria <code>actiu = 1</code>, i la vista el rebutja amb l\'error 1369. Canviar el preu sí que es pot, perquè el servei continua sent actiu.' },
        { tipus: 'lab',
          enunciat: 'A través de la vista, afegeix el servei <code>Cistella de fruita</code>, a 12 €, actiu. Fes-ho una sola vegada.',
          comprova(st) {
            const n = +valor(st, "SELECT COUNT(*) FROM Serveis WHERE nom = 'Cistella de fruita'");
            if (!n) { const f = X().darrer(st, x => meu(x) && x.tipus === 'sql' && x.err && /^\s*INSERT\s+INTO\s+`?v_serveis_actius\b/i.test(x.sql)); return f ? ko('L\'INSERT ha fallat: ' + f.err.msg + (f.err.codi === 1369 ? '. El servei ha de quedar actiu.' : '')) : buit('Encara no hi ha el servei Cistella de fruita.'); }
            if (n > 1) return ko('Hi ha ' + n + ' serveis Cistella de fruita. Esborra els que sobren amb DELETE FROM v_serveis_actius WHERE codi_servei = …');
            if (!dml(st, 'v_serveis_actius', e => e.op === 'INSERT' && !e.err).length) return ko('L\'has afegit directament a Serveis. Esborra\'l i fes l\'INSERT a través de la vista.');
            const r = q(st, "SELECT preu, actiu FROM Serveis WHERE nom = 'Cistella de fruita'").rows[0];
            if (+r[0] !== 12) return ko('El preu ha de ser 12 (és ' + r[0] + ').');
            if (r[1] !== '1') return ko('El servei ha de quedar actiu.');
            return true;
          },
          pista: 'L\'INSERT només pot donar valor a les columnes de la vista. <code>codi_servei</code> és AUTO_INCREMENT.',
          solucio: pre("INSERT INTO v_serveis_actius (nom, preu, actiu)\nVALUES ('Cistella de fruita', 12, 1);"),
          fes: F(WB("INSERT INTO v_serveis_actius (nom, preu, actiu) VALUES ('Cistella de fruita', 12, 1);")),
          explica: 'La fila nova es guarda a <code>Serveis</code>. Les columnes que la vista no té (<code>tipus</code>, <code>categoria</code>) queden amb el valor per defecte, <code>NULL</code>.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'I si haguessis executat <code>INSERT INTO v_serveis_actius (nom, preu, actiu) VALUES (\'Sabatilles\', 5, 0)</code>?',
          ops: ['ERROR 1369: la fila nova no compliria el WHERE', 'S\'insereix a Serveis, però no surt a la vista', 'ERROR 1423: falta el valor de la columna tipus', 'S\'insereix amb actiu = 1, perquè la vista l\'imposa'],
          pista: 'CHECK OPTION també s\'aplica als INSERT.',
          explica: 'Una fila nova també ha de complir la condició de la vista. Sense <code>CHECK OPTION</code>, s\'hauria inserit i hauria «desaparegut» a l\'instant.' },
        { tipus: 'number',
          enunciat: 'Consulta-ho al laboratori: quantes files té ara <code>v_serveis_actius</code>?',
          ok: 38, unitat: 'files',
          pista: '<code>SELECT COUNT(*) FROM v_serveis_actius;</code>',
          explica: 'Hi havia 37 serveis actius (n\'hi ha 3 d\'inactius dels 40) i n\'has afegit un.' }
      ] },
    /* 10 ----------------------------------------------------------------- */
    { id: 'v10', titol: 'LOCAL o CASCADED: el repte final', icona: '🧱', xp: 90, resum: 'Vistes sobre vistes amb CHECK OPTION, i un usuari que només treballa a través d\'una vista.',
      intro: 'Quan una vista es fa sobre una altra, <code>WITH LOCAL CHECK OPTION</code> només comprova la condició de la vista on la poses, i <code>WITH CASCADED CHECK OPTION</code> comprova també les de totes les vistes de sota. Al repte final ho faràs servir per donar a l\'equip comercial accés controlat a les reserves.',
      lab: LAB_T,
      passos: [
        { tipus: 'choice', pos: 2,
          html: pre("CREATE VIEW v_hotels_palma AS\nSELECT codi_hotel, nom, categoria, ciutat FROM Hotels\nWHERE ciutat = 'Palma';                       -- sense CHECK OPTION\n\nCREATE VIEW v_hotels_palma_bons AS\nSELECT * FROM v_hotels_palma\nWHERE categoria >= 4\nWITH LOCAL CHECK OPTION;\n\n-- l'hotel 2 és de Palma i de 4 estrelles\nUPDATE v_hotels_palma_bons SET ciutat = 'Inca' WHERE codi_hotel = 2;"),
          enunciat: 'Què fa l\'<code>UPDATE</code>?',
          ops: ['S\'executa: LOCAL només comprova categoria >= 4', 'ERROR 1369: Inca no compleix ciutat = \'Palma\'', 'ERROR 1369: les dues vistes comproven les condicions', 'No canvia res, perquè l\'hotel 2 no hi surt'],
          pista: 'La condició de la ciutat és a v_hotels_palma, que no té CHECK OPTION.',
          explica: 'Amb <code>LOCAL</code>, només es comprova <code>categoria &gt;= 4</code>, que es continua complint. La condició de la ciutat no la comprova ningú, i l\'hotel desapareix de totes dues vistes.' },
        { tipus: 'tria', opcions: ['S\'executa', 'ERROR 1369'],
          enunciat: 'Ara la vista <code>v_hotels_palma_bons</code> es defineix primer amb <code>LOCAL</code> i després amb <code>CASCADED</code> (<code>v_hotels_palma</code> continua sense CHECK OPTION). Què passa amb cada <code>UPDATE … WHERE codi_hotel = 2</code>?',
          elements: ['LOCAL · SET categoria = 3', "LOCAL · SET ciutat = 'Inca'", 'LOCAL · SET categoria = 5', 'CASCADED · SET categoria = 3', "CASCADED · SET ciutat = 'Inca'", 'CASCADED · SET categoria = 5'],
          ok: [1, 0, 0, 1, 1, 0],
          pista: 'CASCADED comprova les condicions de totes les vistes de sota, encara que no tinguin CHECK OPTION.',
          explica: 'Amb <code>CASCADED</code>, la fila ha de continuar complint <code>categoria &gt;= 4</code> i també <code>ciutat = \'Palma\'</code>. Amb <code>LOCAL</code>, només la primera. Passar a 5 estrelles no treu l\'hotel de cap vista.' },
        { tipus: 'lab',
          enunciat: 'L\'equip comercial gestiona les reserves fetes pel canal <code>directa</code>. Crea:<br>1) <code>v_reserves_directes</code>: totes les columnes de <code>Reserves</code>, només les del canal <code>directa</code>, <b>sense</b> CHECK OPTION.<br>2) <code>v_directes_confirmades</code>, <b>sobre</b> <code>v_reserves_directes</code>: només les confirmades, i que comprovi també la condició del canal. Entra amb <code>mysql -u root -p cadena</code>.',
          comprova(st) {
            const a = vistaBona(st, 'v_reserves_directes', null, "SELECT * FROM Reserves WHERE canal_reserva = 'directa'");
            if (a !== true) return a;
            const v = vista(st, 'v_reserves_directes');
            if (v.check) return ko('v_reserves_directes no ha de tenir CHECK OPTION: la comprovació l\'ha de fer la vista de sobre.');
            const b = vistaBona(st, 'v_directes_confirmades', null, "SELECT * FROM Reserves WHERE canal_reserva = 'directa' AND estat = 'confirmada'");
            if (b !== true) return b;
            const w = vista(st, 'v_directes_confirmades');
            if (!w.refs.some(r => r.nom.toLowerCase() === 'v_reserves_directes')) return ko('v_directes_confirmades s\'ha de fer sobre v_reserves_directes, no sobre Reserves.');
            if (!w.check) return ko('A v_directes_confirmades li falta CHECK OPTION.');
            if (w.check !== 'CASCADED') return ko('Amb LOCAL, la vista no comprova el canal, que és la condició de v_reserves_directes. Ha de ser CASCADED.');
            return true;
          },
          pista: 'La segona vista: <code>SELECT * FROM v_reserves_directes WHERE estat = \'confirmada\' WITH CASCADED CHECK OPTION</code>.',
          solucio: pre("CREATE VIEW v_reserves_directes AS\nSELECT * FROM Reserves\nWHERE canal_reserva = 'directa';\n\nCREATE VIEW v_directes_confirmades AS\nSELECT * FROM v_reserves_directes\nWHERE estat = 'confirmada'\nWITH CASCADED CHECK OPTION;"),
          fes: F(ROOT, T("CREATE VIEW v_reserves_directes AS SELECT * FROM Reserves WHERE canal_reserva = 'directa';"), T("CREATE VIEW v_directes_confirmades AS SELECT * FROM v_reserves_directes WHERE estat = 'confirmada' WITH CASCADED CHECK OPTION;")),
          explica: '<code>CASCADED</code> (que també és el valor per defecte de <code>WITH CHECK OPTION</code>) fa que la vista de sobre protegeixi les condicions de les de sota.' },
        { tipus: 'lab',
          enunciat: 'Comprova la protecció: a través de <code>v_directes_confirmades</code>, intenta canviar el canal de la reserva <code>' + RES_DESC + '</code> a <code>web</code>. Ha de fallar.',
          comprova(st) {
            if (valor(st, "SELECT canal_reserva FROM Reserves WHERE codi = '" + RES_DESC + "'") !== 'directa') return ko('El canal s\'ha canviat: la vista no està ben protegida. Torna-ho a deixar amb UPDATE Reserves SET canal_reserva = \'directa\' WHERE codi = \'' + RES_DESC + '\' i revisa la vista.');
            if (!dml(st, 'v_directes_confirmades', e => e.err && e.err.codi === 1369 && /canal_reserva/i.test(e.sql)).length) return buit('Encara no has provat de canviar el canal a través de la vista.');
            return true;
          },
          pista: '<code>UPDATE v_directes_confirmades SET canal_reserva = \'web\' WHERE codi = \'…\';</code>',
          solucio: pre("UPDATE v_directes_confirmades\nSET canal_reserva = 'web'\nWHERE codi = '" + RES_DESC + "';\n-- ERROR 1369 (HY000): CHECK OPTION failed 'cadena.v_directes_confirmades'"),
          fes: F(ROOT, T("UPDATE v_directes_confirmades SET canal_reserva = 'web' WHERE codi = '" + RES_DESC + "';")),
          explica: 'La condició <code>canal_reserva = \'directa\'</code> és de la vista de sota, i <code>CASCADED</code> l\'ha comprovada.' },
        { tipus: 'lab',
          enunciat: 'Repte final: crea l\'usuari <code>\'comercial\'@\'%\'</code> (contrasenya <code>' + PW_COM + '</code>) amb permís per <b>consultar i modificar</b> només <code>v_directes_confirmades</code>. Després entra com a <code>comercial</code> i, a través de la vista, aplica un 10 % de descompte a l\'<code>import_final</code> de la reserva <code>' + RES_DESC + '</code>, arrodonit a dos decimals.',
          comprova(st) {
            const U = st.users.comercial;
            if (!U || !U.creat) return buit('Encara no existeix l\'usuari comercial.');
            if (U.pass !== PW_COM) return ko('La contrasenya de comercial no és ' + PW_COM + '.');
            const g = U.grants || [];
            if (g.some(x => x.db === '*' || x.obj === '*' || !/^v_directes_confirmades$/i.test(x.obj))) return ko('Comercial només ha de tenir permisos sobre v_directes_confirmades. Treu la resta amb REVOKE.');
            const p = g.flatMap(x => x.privs);
            if (!p.includes('SELECT') || !p.includes('UPDATE')) return buit('Comercial necessita SELECT i UPDATE sobre la vista.');
            if (p.some(x => x !== 'SELECT' && x !== 'UPDATE')) return ko('Comercial només ha de poder consultar i modificar (SELECT i UPDATE).');
            const imp = valor(st, "SELECT import_final FROM Reserves WHERE codi = '" + RES_DESC + "'");
            const ups = dml(st, 'v_directes_confirmades', e => e.op === 'UPDATE' && !e.err && e.usuari === 'comercial');
            if (imp === '1404.30') return buit('L\'import de la reserva encara és 1404.30.');
            if (!ups.length) return ko('L\'import ha canviat, però no l\'ha modificat l\'usuari comercial a través de la vista. Torna a posar 1404.30 (com a root, UPDATE Reserves …) i fes-ho com a comercial.');
            if (imp !== '1263.87') return ko('L\'import hauria de ser 1263.87 (1404.30 menys un 10 %), però és ' + imp + '. Com a root, torna a posar 1404.30 i repeteix el descompte.');
            return true;
          },
          pista: '<code>GRANT SELECT, UPDATE ON cadena.v_directes_confirmades TO \'comercial\'@\'%\';</code> Després <code>exit</code>, <code>mysql -u comercial -p cadena</code> i <code>UPDATE … SET import_final = ROUND(import_final * 0.9, 2) WHERE codi = …</code>.',
          solucio: pre("CREATE USER 'comercial'@'%' IDENTIFIED BY '" + PW_COM + "';\nGRANT SELECT, UPDATE ON cadena.v_directes_confirmades TO 'comercial'@'%';\nexit\n\nmysql -u comercial -p cadena\nUPDATE v_directes_confirmades\nSET import_final = ROUND(import_final * 0.9, 2)\nWHERE codi = '" + RES_DESC + "';"),
          fes: F(ROOT, T("CREATE USER 'comercial'@'%' IDENTIFIED BY '" + PW_COM + "';"), T("GRANT SELECT, UPDATE ON cadena.v_directes_confirmades TO 'comercial'@'%';"), T('exit'), T('mysql -u comercial -p cadena', PW_COM), T("UPDATE v_directes_confirmades SET import_final = ROUND(import_final * 0.9, 2) WHERE codi = '" + RES_DESC + "';"), T('exit')),
          explica: 'Comercial pot modificar reserves directes confirmades, però no en pot veure cap altra, ni treure-les del seu àmbit (canviar-ne el canal o l\'estat), ni tocar la taula <code>Reserves</code> directament. La vista fa de capa de seguretat.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què <code>CASCADED</code> és el valor per defecte de <code>WITH CHECK OPTION</code>?',
          ops: ['Perquè així no queda cap condició de sota sense comprovar', 'Perquè LOCAL només funciona si les vistes de sota tenen TEMPTABLE', 'Perquè CASCADED és més ràpid: només comprova una condició', 'Perquè LOCAL no deixa crear vistes sobre altres vistes'],
          pista: 'Pensa què ha passat amb el canal de la reserva al pas 4.',
          explica: 'Amb <code>CASCADED</code>, qui fa servir la vista no pot treure una fila de cap de les vistes de les quals depèn. <code>LOCAL</code> és útil només quan expressament vols que les condicions de sota no es comprovin.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primera finestra', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '5', nom: 'A mig camí', desc: 'Completa 5 activitats', p: s => [s.n, 5] },
    { id: 'totes', ab: '10', nom: 'Arquitecte/a de vistes', desc: 'Completa les 10 activitats', p: s => [s.n, 10] },
    { id: 'simplificador', ab: '🔗', nom: 'Simplificador/a', desc: 'Completa les activitats 3 i 4 (agregats i JOIN)', p: s => [['v3', 'v4'].filter(x => s.fet(x)).length, 2] },
    { id: 'mantenidor', ab: '🔧', nom: 'Mantenidor/a', desc: 'Completa les activitats 5 i 6 (modificar, esborrar i reparar vistes)', p: s => [['v5', 'v6'].filter(x => s.fet(x)).length, 2] },
    { id: 'guardia', ab: '🔐', nom: 'Guardià de les dades', desc: 'L\'activitat 7 sense cap errada', p: s => [s.perfecta('v7') ? 1 : 0, 1] },
    { id: 'actualitzador', ab: '✏', nom: 'Actualitzador/a', desc: 'Completa les activitats 8 i 9 (modificar dades i CHECK OPTION)', p: s => [['v8', 'v9'].filter(x => s.fet(x)).length, 2] },
    { id: 'cascada', ab: '🧱', nom: 'En cascada', desc: 'El repte final sense cap errada', p: s => [s.perfecta('v10') ? 1 : 0, 1] },
    { id: 'ull', ab: '👁', nom: 'Ull de falcó', desc: '4 activitats sense cap errada', p: s => [s.perfectes, 4] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 10 activitats sense cap errada', p: s => [s.perfectes, 10] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];

  self.ACTIVITATS = { id: 'u7-vistes', titol: 'Tema 7 · Activitats 1 · Vistes', nom: 'Activitats 1 · Vistes',
    subtitol: 'Deu activitats, de més fàcil a més difícil, per crear, consultar, mantenir i protegir vistes, donar-hi permisos i modificar dades a través seu, en un laboratori simulat (apartat 7.2).', tema: 'Tema 7 · Programació de bases de dades relacionals · Activitats',
    curs: ['u7', 'activitats', 'vistes'], A, INSIGNIES, XP_INSIGNIA: 20 };
})();
