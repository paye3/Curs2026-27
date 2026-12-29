/* Tema 7 · Activitats 5 · Ampliació: cursors i esdeveniments (apartat 7.6)
 * Trenta-cinc activitats de dificultat creixent, totes amb laboratori: un terminal (client mysql) i MySQL Workbench
 * connectats a un servidor MySQL simulat amb una mostra de la base de dades cadena (activitats/export/mostra-procediments.js).
 * sim-triggers.js executa els cursors (DECLARE … CURSOR, OPEN, FETCH, CLOSE) i sim-esdeveniments.js té un rellotge simulat
 * (avança amb SLEEP() i amb els botons del laboratori), el planificador i CREATE/ALTER/DROP EVENT.
 * Passos 'lab': comprova(estat, ExportSim) mira el que ha fet l'alumne i en prova el comportament amb crides i avanços del
 * rellotge que després es desfan (prova()); fes(lab, estat) aplica la solució i .pla la descriu per a les proves
 * (test/act75_test.js). En els passos choice, la primera opció és la correcta (pos diu on es mostra, començant per 0). */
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
  const vs = x => x == null ? 'NULL' : x;
  const db0 = st => st.dbs.cadena;
  const proc = (st, nom) => { const d = db0(st); return d && X()._rutines ? X()._rutines.troba(d, nom, 'PROCEDURE') : null; };
  const fun = (st, nom) => { const d = db0(st); return d && X()._rutines ? X()._rutines.troba(d, nom, 'FUNCTION') : null; };
  const ev = (st, nom) => { const d = db0(st); return d && X()._esd ? X()._esd.troba(d, nom) : null; };
  const sensComentaris = t => String(t || '').replace(/--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\//g, ' ');
  const cosP = (st, nom) => { const R = proc(st, nom); return R ? sensComentaris(R.cos) : ''; };
  const cosF = (st, nom) => { const R = fun(st, nom); return R ? sensComentaris(R.cos) : ''; };
  const ambCursor = t => /\bCURSOR\s+FOR\b/i.test(t) && /\bFETCH\b/i.test(t);
  function exigeixP(st, nom, modes) {
    const R = proc(st, nom);
    if (!R) return buit('Encara no existeix el procediment ' + nom + '.');
    if (modes && R.params.map(p => p.mode).join(',') !== modes.join(',')) return ko(nom + ' ha de tenir ' + (modes.length ? 'els paràmetres ' + modes.join(', ') : 'cap paràmetre') + '. Esborra\'l (DROP PROCEDURE) i torna\'l a crear.');
    return null;
  }
  function exigeixE(st, nom) { return ev(st, nom) ? null : buit('Encara no existeix l\'esdeveniment ' + nom + '.'); }
  // executa sentències de prova i les desfà totes: dades, comptadors AUTO_INCREMENT, taules temporals, rellotge, esdeveniments i registre
  function prova(st, sents, fn) {
    const dbs = Object.values(st.dbs).filter(d => d.sql);
    const ai = dbs.map(d => Object.entries(d.taules).map(([k, T]) => [k, T.autoinc]));
    const taules = dbs.map(d => Object.assign({}, d.taules));
    const nlog = st.log.length;
    const esd = X()._esd ? X()._esd.desa(st) : null;
    dbs.forEach(d => d.sql.run('SAVEPOINT chk'));
    const c = ROOT();
    try { const res = sents.map(s => typeof s === 'function' ? s(c, st) : q(st, s, c)); return fn(res, c); }
    finally {
      if (c.tx) c.tx = null;
      dbs.forEach(d => { try { d.sql.run('ROLLBACK TO chk'); d.sql.run('RELEASE chk'); } catch (e) { /* res */ } });
      dbs.forEach((d, k) => { Object.keys(d.taules).forEach(t => { if (!(t in taules[k])) delete d.taules[t]; }); Object.assign(d.taules, taules[k]); ai[k].forEach(([t, a]) => { if (d.taules[t]) d.taules[t].autoinc = a; }); });
      if (esd) X()._esd.restaura(st, esd);
      st.log.length = nlog; st.__pilaTrig = [];
    }
  }
  const avança = ms => (c, st) => ({ n: X()._esd.avanca(st, ms) });   // pas de prova: fa córrer el rellotge
  const H = 3600000, D = 86400000;
  const fila = r => r && r.rows && r.rows[0] ? r.rows[0] : null;
  const res = r => (r && r.multi) || [];
  const fet = (st, f) => X().darrer(st, e => e.on !== 'prep' && f(e));
  const sqlFet = (st, re, f) => fet(st, e => e.tipus === 'sql' && re.test(e.sql) && (!f || f(e)));
  const errFet = (st, re, codi) => fet(st, e => e.tipus === 'sql' && re.test(e.sql) && e.err && e.err.codi === codi);
  const msgErr = e => 'ERROR ' + e.codi + ' (' + e.estat + '): ' + e.msg;
  const errEsperat = (r, codi, msg) => r && r.err && r.err.codi === codi && (!msg || r.err.msg === msg);
  const nombres = (a, b) => a !== null && a !== undefined && Math.abs(parseFloat(a) - parseFloat(b)) < 0.005;
  const consulta = (st, re, f) => sqlFet(st, re, e => !e.err && e.res && (!f || f(e)));
  const torna = (st, sql) => prova(st, [sql], ([r]) => r);
  const val = (st, s) => { const r = q(st, s); return r.err || !r.rows || !r.rows.length ? undefined : r.rows[0][0]; };
  const files = (st, s) => { const r = q(st, s); return r.err ? [] : r.rows; };
  const ara = st => X()._esd.ara(st);
  const avançat = st => fet(st, e => e.tipus === 'rellotge') || sqlFet(st, /\bSLEEP\s*\(/i, x => !x.err);
  // solucions
  function F(...pla) {
    const f = (lab, st) => {
      pla.forEach(p => {
        if (p.term !== undefined) { if ((p.fora && st.mysql) || (p.dins && !st.mysql)) return; lab.mostra('terminal'); lab.term.executa(p.term, { password: p.pw || 'root' }); }
        else if (p.wb !== undefined) { lab.mostra('workbench'); lab.wb.executa(p.wb); }
        else if (p.rellotge !== undefined) { X()._esd.avanca(st, p.rellotge); X()._.registra(st, { tipus: 'rellotge', on: 'lab' }); if (lab.refresca) lab.refresca(); }
        else if (p.fn) p.fn(st);
      });
    };
    f.pla = pla; return f;
  }
  const T = (l, pw) => ({ term: l, pw }), WB = s => ({ wb: s }), REL = ms => ({ rellotge: ms });
  const ROOTM = { term: 'mysql -u root -p cadena', fora: true }, SURT = { term: 'exit', dins: true };
  const TS = text => [ROOTM].concat(text.split('\n').map(l => T(l)));   // script línia a línia al client mysql
  const LAB = { eines: ['workbench', 'terminal'], inici: 'workbench', wb: ['sql'] };
  const LAB_T = { eines: ['terminal', 'workbench'], inici: 'terminal', wb: ['sql'] };
  const DL = cos => 'DELIMITER //\n' + cos + ' //\nDELIMITER ;';
  const SI = s => s.replace(/^CREATE (PROCEDURE|FUNCTION) /, 'CREATE $1 IF NOT EXISTS ');
  const TASQUES = 'CREATE TABLE IF NOT EXISTS Registre_Tasques (id INT AUTO_INCREMENT PRIMARY KEY, tasca VARCHAR(100), files INT, moment DATETIME DEFAULT CURRENT_TIMESTAMP)';
  const tasques = (st, nom) => files(st, "SELECT files, moment FROM Registre_Tasques WHERE tasca = '" + nom + "' ORDER BY id");

  /* ---------- procediments i taules de partida ---------- */
  const P_RESUM = `CREATE PROCEDURE resum_hotels(IN p_ciutat VARCHAR(100))
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_hotel INT;
  DECLARE v_nom VARCHAR(100);
  DECLARE v_reserves INT;
  DECLARE v_text TEXT DEFAULT '';
  DECLARE c_hotels CURSOR FOR
    SELECT codi_hotel, nom FROM Hotels WHERE ciutat = p_ciutat ORDER BY codi_hotel;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  OPEN c_hotels;
  bucle: LOOP
    FETCH c_hotels INTO v_hotel, v_nom;
    IF v_fi THEN
      LEAVE bucle;
    END IF;
    SELECT COUNT(*) INTO v_reserves FROM Reserves WHERE codi_hotel = v_hotel;
    SET v_text = CONCAT(v_text, v_nom, ': ', v_reserves, ' reserves. ');
  END LOOP bucle;
  CLOSE c_hotels;
  SELECT v_text AS resum;
END`;
  const S_PREMIUM = `CREATE PROCEDURE llista_premium()
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_nom VARCHAR(100);
  DECLARE v_text TEXT DEFAULT '';
  DECLARE c_serveis CURSOR FOR
    SELECT nom FROM Serveis WHERE tipus = 'premium' AND actiu = 1 ORDER BY codi_servei;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  OPEN c_serveis;
  bucle: LOOP
    FETCH c_serveis INTO v_nom;
    IF v_fi THEN
      LEAVE bucle;
    END IF;
    IF v_text = '' THEN
      SET v_text = v_nom;
    ELSE
      SET v_text = CONCAT(v_text, ', ', v_nom);
    END IF;
  END LOOP bucle;
  CLOSE c_serveis;
  SELECT v_text AS serveis;
END`;
  const PREMIUM = 'Tot inclòs, Massatge relaxant 50 min, Tractament facial, Entrenador personal, Llit balinès a la piscina, Ampolla de cava de benvinguda, Servei de majordom';
  const P_PLACES_MAL = `CREATE PROCEDURE places_ciutat(IN p_ciutat VARCHAR(100), OUT p_places INT)
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_n INT;
  DECLARE c CURSOR FOR SELECT nombre_habitacions FROM Hotels WHERE ciutat = p_ciutat;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  SET p_places = 0;
  OPEN c;
  REPEAT
    FETCH c INTO v_n;
    SET p_places = p_places + v_n;
  UNTIL v_fi END REPEAT;
  CLOSE c;
END`;
  const S_PLACES = `CREATE PROCEDURE places_ciutat(IN p_ciutat VARCHAR(100), OUT p_places INT)
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_n INT;
  DECLARE c CURSOR FOR SELECT nombre_habitacions FROM Hotels WHERE ciutat = p_ciutat;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  SET p_places = 0;
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_n;
    IF v_fi THEN
      LEAVE bucle;
    END IF;
    SET p_places = p_places + v_n;
  END LOOP bucle;
  CLOSE c;
END`;
  const S_PRIMER_ULTIM = `CREATE PROCEDURE primer_ultim(IN p_ciutat VARCHAR(100), OUT p_primer VARCHAR(100), OUT p_ultim VARCHAR(100))
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_nom VARCHAR(100);
  DECLARE c CURSOR FOR SELECT nom FROM Hotels WHERE ciutat = p_ciutat ORDER BY codi_hotel;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  SET p_primer = NULL, p_ultim = NULL;
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_nom;
    IF v_fi THEN
      LEAVE bucle;
    END IF;
    IF p_primer IS NULL THEN
      SET p_primer = v_nom;
    END IF;
    SET p_ultim = v_nom;
  END LOOP bucle;
  CLOSE c;
END`;
  const S_CLIENTS_PAIS = `CREATE PROCEDURE clients_pais(IN p_pais VARCHAR(100))
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_nom VARCHAR(100);
  DECLARE v_text TEXT DEFAULT '';
  DECLARE c CURSOR FOR SELECT nom FROM Clients WHERE pais = p_pais ORDER BY codi_client;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_nom;
    IF v_fi THEN
      LEAVE bucle;
    END IF;
    SET v_text = IF(v_text = '', v_nom, CONCAT(v_text, ', ', v_nom));
  END LOOP bucle;
  CLOSE c;
  SELECT v_text AS clients;
END`;
  const S_HAB_PREU = `CREATE PROCEDURE habitacions_fins(IN p_hotel INT, IN p_max DECIMAL(8,2), OUT p_n INT, OUT p_suma DECIMAL(10,2))
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_preu DECIMAL(8,2);
  DECLARE c CURSOR FOR
    SELECT preu_base FROM Habitacions WHERE codi_hotel = p_hotel AND preu_base <= p_max;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  SET p_n = 0, p_suma = 0;
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_preu;
    IF v_fi THEN
      LEAVE bucle;
    END IF;
    SET p_n = p_n + 1;
    SET p_suma = p_suma + v_preu;
  END LOOP bucle;
  CLOSE c;
END`;
  const P_NOSHOW_MAL = `CREATE PROCEDURE noshow_palma()
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_hotel INT;
  DECLARE v_nom VARCHAR(100);
  DECLARE v_codi VARCHAR(20);
  DECLARE c_hotels CURSOR FOR
    SELECT codi_hotel, nom FROM Hotels WHERE ciutat = 'Palma' ORDER BY codi_hotel;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  DROP TEMPORARY TABLE IF EXISTS tmp_noshow;
  CREATE TEMPORARY TABLE tmp_noshow (hotel VARCHAR(100), reserva VARCHAR(20));
  OPEN c_hotels;
  bucle: LOOP
    FETCH c_hotels INTO v_hotel, v_nom;
    IF v_fi THEN LEAVE bucle; END IF;
    SET v_codi = NULL;
    SELECT codi INTO v_codi FROM Reserves
    WHERE codi_hotel = v_hotel AND estat = 'no_show'
    ORDER BY codi LIMIT 1;
    INSERT INTO tmp_noshow VALUES (v_nom, COALESCE(v_codi, '(cap)'));
  END LOOP bucle;
  CLOSE c_hotels;
  SELECT * FROM tmp_noshow;
END`;
  const S_NOSHOW = P_NOSHOW_MAL.replace(`    SET v_codi = NULL;
    SELECT codi INTO v_codi FROM Reserves
    WHERE codi_hotel = v_hotel AND estat = 'no_show'
    ORDER BY codi LIMIT 1;`, `    BEGIN
      DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_codi = NULL;   -- handler local
      SET v_codi = NULL;
      SELECT codi INTO v_codi FROM Reserves
      WHERE codi_hotel = v_hotel AND estat = 'no_show'
      ORDER BY codi LIMIT 1;
    END;`);
  const S_NOSHOW_CIUTAT = `CREATE PROCEDURE noshow_ciutat(IN p_ciutat VARCHAR(100))
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_hotel INT;
  DECLARE v_nom VARCHAR(100);
  DECLARE v_codi VARCHAR(20);
  DECLARE c_hotels CURSOR FOR
    SELECT codi_hotel, nom FROM Hotels WHERE ciutat = p_ciutat ORDER BY codi_hotel;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  DROP TEMPORARY TABLE IF EXISTS tmp_noshow;
  CREATE TEMPORARY TABLE tmp_noshow (hotel VARCHAR(100), reserva VARCHAR(20));
  OPEN c_hotels;
  bucle: LOOP
    FETCH c_hotels INTO v_hotel, v_nom;
    IF v_fi THEN LEAVE bucle; END IF;
    SET v_codi = (SELECT codi FROM Reserves
                  WHERE codi_hotel = v_hotel AND estat = 'no_show'
                  ORDER BY codi LIMIT 1);
    INSERT INTO tmp_noshow VALUES (v_nom, COALESCE(v_codi, '(cap)'));
  END LOOP bucle;
  CLOSE c_hotels;
  SELECT * FROM tmp_noshow;
END`;
  const S_MITJANA = `CREATE PROCEDURE per_sobre_mitjana(IN p_hotel INT, OUT p_mitjana DECIMAL(10,2), OUT p_per_sobre INT)
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_preu DECIMAL(8,2);
  DECLARE v_suma DECIMAL(12,2) DEFAULT 0;
  DECLARE v_n INT DEFAULT 0;
  DECLARE c CURSOR FOR SELECT preu_base FROM Habitacions WHERE codi_hotel = p_hotel;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  -- primera passada: la mitjana
  OPEN c;
  bucle1: LOOP
    FETCH c INTO v_preu;
    IF v_fi THEN LEAVE bucle1; END IF;
    SET v_suma = v_suma + v_preu, v_n = v_n + 1;
  END LOOP bucle1;
  CLOSE c;
  SET p_mitjana = IF(v_n = 0, NULL, v_suma / v_n);
  -- segona passada: quantes en passen
  SET v_fi = FALSE, p_per_sobre = 0;
  OPEN c;
  bucle2: LOOP
    FETCH c INTO v_preu;
    IF v_fi THEN LEAVE bucle2; END IF;
    IF v_preu > p_mitjana THEN
      SET p_per_sobre = p_per_sobre + 1;
    END IF;
  END LOOP bucle2;
  CLOSE c;
END`;
  const S_INFORME = `CREATE PROCEDURE informe_hotels(IN p_ciutat VARCHAR(100))
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_hotel INT;
  DECLARE v_nom VARCHAR(100);
  DECLARE v_n INT;
  DECLARE v_import DECIMAL(12,2);
  DECLARE c CURSOR FOR SELECT codi_hotel, nom FROM Hotels WHERE ciutat = p_ciutat ORDER BY codi_hotel;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  DROP TEMPORARY TABLE IF EXISTS tmp_informe;
  CREATE TEMPORARY TABLE tmp_informe (hotel VARCHAR(100), reserves INT, ingressos DECIMAL(12,2));
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_hotel, v_nom;
    IF v_fi THEN LEAVE bucle; END IF;
    SELECT COUNT(*), COALESCE(SUM(import_final), 0) INTO v_n, v_import
    FROM Reserves WHERE codi_hotel = v_hotel AND estat <> 'cancelada';
    INSERT INTO tmp_informe VALUES (v_nom, v_n, v_import);
  END LOOP bucle;
  CLOSE c;
  SELECT * FROM tmp_informe;
END`;
  const INFORME_SQL = c => "SELECT h.nom AS hotel, COUNT(r.codi_reserva) AS reserves, COALESCE(SUM(r.import_final), 0) AS ingressos FROM Hotels h LEFT JOIN Reserves r ON r.codi_hotel = h.codi_hotel AND r.estat <> 'cancelada' WHERE h.ciutat = '" + c + "' GROUP BY h.codi_hotel, h.nom ORDER BY h.codi_hotel";
  const S_HOTELS_CIUTAT = `CREATE FUNCTION hotels_ciutat(p_ciutat VARCHAR(100)) RETURNS VARCHAR(1000)
READS SQL DATA
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_nom VARCHAR(100);
  DECLARE v_text VARCHAR(1000) DEFAULT '';
  DECLARE c CURSOR FOR SELECT nom FROM Hotels WHERE ciutat = p_ciutat ORDER BY nom;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_nom;
    IF v_fi THEN LEAVE bucle; END IF;
    SET v_text = IF(v_text = '', v_nom, CONCAT(v_text, ' · ', v_nom));
  END LOOP bucle;
  CLOSE c;
  RETURN NULLIF(v_text, '');
END`;
  const S_BUIT = `CREATE FUNCTION buit_maxim(p_habitacio INT) RETURNS INT
READS SQL DATA
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_entrada, v_sortida DATE;
  DECLARE v_anterior DATE DEFAULT NULL;   -- sortida de l'estada anterior
  DECLARE v_max INT DEFAULT NULL;
  DECLARE c CURSOR FOR
    SELECT rh.data_entrada, rh.data_sortida
    FROM Reserves_Habitacions rh JOIN Reserves r ON r.codi_reserva = rh.codi_reserva
    WHERE rh.codi_habitacio = p_habitacio AND r.estat NOT IN ('cancelada', 'no_show')
    ORDER BY rh.data_entrada;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_entrada, v_sortida;
    IF v_fi THEN LEAVE bucle; END IF;
    IF v_anterior IS NOT NULL AND (v_max IS NULL OR DATEDIFF(v_entrada, v_anterior) > v_max) THEN
      SET v_max = DATEDIFF(v_entrada, v_anterior);
    END IF;
    SET v_anterior = v_sortida;
  END LOOP bucle;
  CLOSE c;
  RETURN v_max;
END`;
  const S_ACUMULAT = `CREATE PROCEDURE acumulat_hotel(IN p_hotel INT)
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_data DATE;
  DECLARE v_codi VARCHAR(20);
  DECLARE v_import DECIMAL(10,2);
  DECLARE v_acumulat DECIMAL(12,2) DEFAULT 0;
  DECLARE c CURSOR FOR
    SELECT data_entrada, codi, import_final FROM Reserves
    WHERE codi_hotel = p_hotel AND estat <> 'cancelada'
    ORDER BY data_entrada, codi;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  DROP TEMPORARY TABLE IF EXISTS tmp_acumulat;
  CREATE TEMPORARY TABLE tmp_acumulat (data_entrada DATE, codi VARCHAR(20), import_final DECIMAL(10,2), acumulat DECIMAL(12,2));
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_data, v_codi, v_import;
    IF v_fi THEN LEAVE bucle; END IF;
    SET v_acumulat = v_acumulat + v_import;
    INSERT INTO tmp_acumulat VALUES (v_data, v_codi, v_import, v_acumulat);
  END LOOP bucle;
  CLOSE c;
  SELECT * FROM tmp_acumulat;
END`;
  const S_CARTELL = `CREATE PROCEDURE cartell_ciutat(IN p_ciutat VARCHAR(100))
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_hotel INT;
  DECLARE v_nom VARCHAR(100);
  DECLARE v_text TEXT DEFAULT '';
  DECLARE c_hotels CURSOR FOR
    SELECT codi_hotel, nom FROM Hotels WHERE ciutat = p_ciutat ORDER BY codi_hotel;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  OPEN c_hotels;
  hotels: LOOP
    FETCH c_hotels INTO v_hotel, v_nom;
    IF v_fi THEN LEAVE hotels; END IF;
    BEGIN
      DECLARE v_fi2 BOOLEAN DEFAULT FALSE;
      DECLARE v_numero VARCHAR(10);
      DECLARE v_llista VARCHAR(100) DEFAULT '';
      DECLARE c_hab CURSOR FOR
        SELECT numero FROM Habitacions WHERE codi_hotel = v_hotel
        ORDER BY preu_base DESC, numero LIMIT 2;
      DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi2 = TRUE;
      OPEN c_hab;
      habs: LOOP
        FETCH c_hab INTO v_numero;
        IF v_fi2 THEN LEAVE habs; END IF;
        SET v_llista = IF(v_llista = '', v_numero, CONCAT(v_llista, ', ', v_numero));
      END LOOP habs;
      CLOSE c_hab;
      SET v_text = IF(v_text = '', CONCAT(v_nom, ': ', v_llista), CONCAT(v_text, ' | ', v_nom, ': ', v_llista));
    END;
  END LOOP hotels;
  CLOSE c_hotels;
  SELECT v_text AS cartell;
END`;
  const T_AVISOS = 'CREATE TABLE IF NOT EXISTS Avisos (codi_avis INT AUTO_INCREMENT PRIMARY KEY, codi_reserva INT NOT NULL, missatge VARCHAR(200), creat DATETIME DEFAULT CURRENT_TIMESTAMP)';
  const P_AVISA = `CREATE PROCEDURE avisa_client(IN p_reserva INT)
BEGIN
  INSERT INTO Avisos (codi_reserva, missatge)
  SELECT codi_reserva, CONCAT('Recordatori: la reserva ', codi, ' comença el ', data_entrada)
  FROM Reserves WHERE codi_reserva = p_reserva;
END`;
  const S_RECORDATORIS = `CREATE PROCEDURE recordatoris(IN p_data DATE, OUT p_n INT)
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_reserva INT;
  DECLARE c CURSOR FOR
    SELECT codi_reserva FROM Reserves
    WHERE estat = 'confirmada' AND data_entrada = p_data + INTERVAL 2 DAY
    ORDER BY codi_reserva;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;
  SET p_n = 0;
  START TRANSACTION;
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_reserva;
    IF v_fi THEN LEAVE bucle; END IF;
    CALL avisa_client(v_reserva);
    SET p_n = p_n + 1;
  END LOOP bucle;
  CLOSE c;
  COMMIT;
END`;
  const P_VIP_CURSOR = `CREATE PROCEDURE marca_vip_cursor()
BEGIN
  DECLARE v_fi BOOLEAN DEFAULT FALSE;
  DECLARE v_client INT;
  DECLARE v_gastat DECIMAL(12,2);
  DECLARE c CURSOR FOR
    SELECT codi_client, SUM(import_final) FROM Reserves
    WHERE estat = 'check_out' GROUP BY codi_client;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;
  OPEN c;
  bucle: LOOP
    FETCH c INTO v_client, v_gastat;
    IF v_fi THEN LEAVE bucle; END IF;
    IF v_gastat >= 500 THEN
      UPDATE Clients SET vip = 1 WHERE codi_client = v_client;
    END IF;
  END LOOP bucle;
  CLOSE c;
END`;
  const S_VIP_CONJUNT = `CREATE PROCEDURE marca_vip_conjunt()
BEGIN
  UPDATE Clients c
  JOIN (SELECT codi_client, SUM(import_final) AS gastat
        FROM Reserves
        WHERE estat = 'check_out'
        GROUP BY codi_client) t ON t.codi_client = c.codi_client
  SET c.vip = 1
  WHERE t.gastat >= 500;
END`;

  const A = [
    /* ===================== Bloc 1 · Primers cursors (6.1) ===================== */
    /* 1 */
    { id: 'c1', titol: 'Fila a fila', icona: '👉', xp: 30, resum: 'Què és un cursor i quan el necessita un procediment.',
      intro: 'Un company ha deixat un procediment que fa un resum dels hotels d\'una ciutat. Per fer-lo, ha de tractar els hotels un a un: és la feina d\'un cursor.',
      lab: LAB_T,
      passos: [
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què un procediment necessita un cursor per tractar les files d\'una consulta una a una?',
          ops: ['SELECT … INTO només admet una fila i, sense INTO, el resultat va al client', 'Perquè els procediments no poden executar cap SELECT que retorni més d\'una fila', 'Perquè els cursors són més ràpids que qualsevol SELECT amb GROUP BY', 'Perquè sense cursor les dades no es poden llegir des del Workbench'],
          pista: 'Recorda l\'error 1172.',
          explica: 'Amb més d\'una fila, <code>SELECT … INTO</code> dona l\'error 1172. Un <code>SELECT</code> sense <code>INTO</code> envia el resultat a qui ha fet el <code>CALL</code>, però el procediment no el pot llegir. El cursor és l\'apuntador que permet llegir el resultat fila a fila.' },
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c1', [SI(P_RESUM)]); lab.refresca(); },
          enunciat: 'Al client mysql, mira el codi del procediment amb <code>SHOW CREATE PROCEDURE resum_hotels\\G</code> i crida\'l per a <code>Sóller</code> i per a <code>Barcelona</code>.',
          comprova(st) {
            if (!sqlFet(st, /^\s*SHOW\s+CREATE\s+PROCEDURE\s+resum_hotels\b/i, x => !x.err)) return buit('Mira primer el codi amb SHOW CREATE PROCEDURE resum_hotels\\G');
            if (!sqlFet(st, /^\s*CALL\s+resum_hotels\s*\(\s*'Sóller'\s*\)/i, x => !x.err)) return buit('Crida\'l per a Sóller: CALL resum_hotels(\'Sóller\');');
            if (!sqlFet(st, /^\s*CALL\s+resum_hotels\s*\(\s*'Barcelona'\s*\)/i, x => !x.err)) return buit('Ara crida\'l per a Barcelona.');
            return true;
          },
          pista: "<code>CALL resum_hotels('Sóller');</code>",
          solucio: pre("SHOW CREATE PROCEDURE resum_hotels\\G\nCALL resum_hotels('Sóller');\nCALL resum_hotels('Barcelona');"),
          fes: F(ROOTM, T('SHOW CREATE PROCEDURE resum_hotels\\G'), T("CALL resum_hotels('Sóller');"), T("CALL resum_hotels('Barcelona');")),
          explica: 'Identifica les cinc peces: <code>DECLARE … CURSOR FOR</code> (la consulta), el <code>HANDLER FOR NOT FOUND</code> (el final), <code>OPEN</code>, <code>FETCH</code> dins del bucle i <code>CLOSE</code>.' },
        { tipus: 'number',
          enunciat: 'Quantes reserves té l\'hotel <i>Urban Stay Barcelona Sants</i>, segons el resum?',
          ok: 17, unitat: 'reserves',
          pista: 'És el tercer hotel del resum de Barcelona.',
          explica: 'El procediment ha fet un <code>SELECT COUNT(*) INTO</code> per a cada hotel que ha llegit el cursor.' }
      ] },
    /* 2 */
    { id: 'c2', titol: 'El primer cursor', icona: '🧵', xp: 35, resum: 'DECLARE CURSOR, HANDLER NOT FOUND, OPEN, FETCH i CLOSE.',
      intro: 'La web vol una línia amb els noms de tots els serveis <i>premium</i> que es poden contractar.',
      lab: LAB,
      passos: [
        { tipus: 'ordena',
          enunciat: 'Ordena les parts d\'un procediment amb cursor.',
          elements: ['DECLARE de les variables', 'DECLARE … CURSOR FOR SELECT …', 'DECLARE CONTINUE HANDLER FOR NOT FOUND …', 'OPEN', 'FETCH … INTO dins d\'un bucle', 'CLOSE'],
          ok: [0, 1, 2, 3, 4, 5],
          pista: 'Primer les declaracions (variables, cursors, handlers) i després les sentències.',
          explica: 'L\'ordre de les declaracions és obligatori: variables, cursors i handlers. Després s\'obre el cursor, es llegeix en un bucle i es tanca.' },
        { tipus: 'lab',
          enunciat: 'Crea el procediment <code>llista_premium()</code> que, amb un cursor, recorri els noms dels serveis de tipus <code>premium</code> actius (<code>actiu = 1</code>) per ordre de <code>codi_servei</code> i torni una sola columna <code>serveis</code> amb els noms separats per una coma i un espai.',
          comprova(st) {
            const e = exigeixP(st, 'llista_premium', []); if (e) return e;
            if (!ambCursor(cosP(st, 'llista_premium'))) return ko('Fes-ho amb un cursor (DECLARE … CURSOR FOR, OPEN, FETCH, CLOSE).');
            return prova(st, ['CALL llista_premium()'], ([r]) => {
              if (r.err) return ko('La crida falla: ' + msgErr(r.err));
              const R = res(r); if (R.length !== 1) return ko('La crida ha de tornar un sol resultat i en torna ' + R.length + '.');
              if (R[0].cols.join(',') !== 'serveis') return ko('La columna s\'ha de dir serveis.');
              const v = fila(R[0])[0];
              if (v !== PREMIUM) return ko('El text ha de ser «' + PREMIUM + '» i és «' + vs(v) + '». Compte amb la coma del principi o del final i amb els serveis inactius.');
              return true;
            });
          },
          pista: 'Per no posar una coma al davant: <code>IF v_text = \'\' THEN SET v_text = v_nom; ELSE SET v_text = CONCAT(v_text, \', \', v_nom); END IF;</code>',
          solucio: pre(DL(S_PREMIUM) + '\n\nCALL llista_premium();'),
          fes: F(WB(DL(S_PREMIUM))),
          explica: 'La comprovació <code>IF v_fi THEN LEAVE bucle; END IF;</code> va just després del <code>FETCH</code>: quan ja no queden files, el <code>FETCH</code> activa el handler i no canvia <code>v_nom</code>.' }
      ] },
    /* 3 */
    { id: 'c3', titol: 'L\'última fila, dues vegades', icona: '🔁', xp: 40, resum: 'On s\'ha de comprovar el final del cursor.',
      intro: 'Un procediment suma les habitacions dels hotels d\'una ciutat. Sóller té 68 + 16 = 84 habitacions, però el procediment diu una altra cosa.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c3', [P_PLACES_MAL]); lab.refresca(); },
          enunciat: 'Prova <code>CALL places_ciutat(\'Sóller\', @p); SELECT @p;</code> i també amb una ciutat sense hotels (<code>\'Girona\'</code>). Corregeix el procediment (mateix nom i paràmetres) perquè doni 84 per a Sóller i 0 si no hi ha cap hotel.',
          comprova(st) {
            if (!sqlFet(st, /^\s*CALL\s+places_ciutat\b/i, x => !x.err)) return buit('Prova primer el procediment tal com és.');
            const e = exigeixP(st, 'places_ciutat', ['IN', 'OUT']); if (e) return e;
            return prova(st, ["CALL places_ciutat('Sóller', @a)", "CALL places_ciutat('Barcelona', @b)", "CALL places_ciutat('Girona', @c)", 'SELECT @a, @b, @c'], r => {
              const [a, b, c] = fila(r[3]);
              if (+a === 100) return ko('Per a Sóller encara dona 100: l\'últim hotel es compta dues vegades. Comprova el final just després del FETCH.');
              if (+a !== 84) return ko('Per a Sóller ha de donar 84 i dona ' + vs(a) + '.');
              if (+b !== 232) return ko('Per a Barcelona ha de donar 232 i dona ' + vs(b) + '.');
              if (c === null || +c !== 0) return ko('Per a una ciutat sense hotels ha de donar 0 i dona ' + vs(c) + '.');
              return true;
            });
          },
          pista: 'Amb <code>REPEAT … UNTIL v_fi</code>, la suma es fa abans de comprovar el final. Canvia-ho per un <code>LOOP</code> amb <code>IF v_fi THEN LEAVE …</code> just després del <code>FETCH</code>.',
          solucio: pre("CALL places_ciutat('Sóller', @p); SELECT @p;   -- 100\nCALL places_ciutat('Girona', @p); SELECT @p;   -- NULL\n\nDROP PROCEDURE places_ciutat;\n" + DL(S_PLACES)),
          fes: F(...TS("CALL places_ciutat('Sóller', @p);\nSELECT @p;\nCALL places_ciutat('Girona', @p);\nSELECT @p;\nDROP PROCEDURE places_ciutat;\n" + DL(S_PLACES))),
          explica: 'L\'últim <code>FETCH</code> no troba fila: activa el handler però <code>v_n</code> conserva el valor anterior, i la suma el torna a afegir. Sense hotels, <code>v_n</code> és NULL i <code>0 + NULL</code> dona NULL. Comprovar just després del <code>FETCH</code> resol els dos problemes.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Què passa amb les variables del <code>FETCH</code> quan ja no queden files?',
          ops: ['Conserven el valor de la fila anterior', 'Es posen a NULL automàticament', 'Es posen a 0 si són numèriques', 'Prenen el valor de la primera fila del cursor'],
          pista: 'És la causa del problema d\'aquesta activitat.',
          explica: 'El <code>FETCH</code> sense fila no toca les variables: per això cal sortir del bucle abans de fer-les servir.' }
      ] },
    /* 4 */
    { id: 'c4', titol: 'Errors 1329 i 1328', icona: '🧯', xp: 40, resum: 'FETCH sense handler i FETCH amb un nombre de variables incorrecte.',
      intro: 'Dos procediments d\'un company fallen. Abans d\'escriure el teu, mira per què.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c4', ['CREATE PROCEDURE prova_sense_handler() BEGIN DECLARE v INT; DECLARE c CURSOR FOR SELECT codi_hotel FROM Hotels WHERE codi_hotel <= 2; OPEN c; FETCH c INTO v; FETCH c INTO v; FETCH c INTO v; CLOSE c; END', 'CREATE PROCEDURE prova_variables() BEGIN DECLARE v INT; DECLARE c CURSOR FOR SELECT codi_hotel, nom FROM Hotels; OPEN c; FETCH c INTO v; CLOSE c; END']); lab.refresca(); },
          enunciat: 'Crida <code>prova_sense_handler()</code> i <code>prova_variables()</code> i mira els errors. Després crea <code>primer_ultim(IN p_ciutat VARCHAR(100), OUT p_primer VARCHAR(100), OUT p_ultim VARCHAR(100))</code> que, amb un cursor sobre els hotels de la ciutat per ordre de <code>codi_hotel</code>, torni el nom del primer i el de l\'últim (NULL i NULL si no n\'hi ha cap).',
          comprova(st) {
            if (!errFet(st, /prova_sense_handler/i, 1329)) return buit('Crida primer prova_sense_handler() i mira l\'error 1329.');
            if (!errFet(st, /prova_variables/i, 1328)) return buit('Crida també prova_variables() i mira l\'error 1328.');
            const e = exigeixP(st, 'primer_ultim', ['IN', 'OUT', 'OUT']); if (e) return e;
            if (!ambCursor(cosP(st, 'primer_ultim'))) return ko('Fes-ho amb un cursor.');
            return prova(st, ["CALL primer_ultim('Palma', @a, @b)", 'SELECT @a, @b', "CALL primer_ultim('Sóller', @c, @d)", 'SELECT @c, @d', "CALL primer_ultim('Girona', @e, @f)", 'SELECT @e, @f'], r => {
              for (const k of [0, 2, 4]) if (r[k].err) return ko('La crida falla: ' + msgErr(r[k].err));
              const [a, b] = fila(r[1]), [c, d] = fila(r[3]), [e2, f] = fila(r[5]);
              if (a !== 'Tramuntana Palma Born' || b !== 'Tramuntana Palma Platja de Palma') return ko('Per a Palma ha de tornar «Tramuntana Palma Born» i «Tramuntana Palma Platja de Palma», i torna «' + vs(a) + '» i «' + vs(b) + '».');
              if (c !== 'Tramuntana Centre històric' || d !== 'Mirador Port de Sóller') return ko('Per a Sóller ha de tornar «Tramuntana Centre històric» i «Mirador Port de Sóller».');
              if (e2 !== null || f !== null) return ko('Per a una ciutat sense hotels ha de tornar NULL i NULL (torna ' + vs(e2) + ' i ' + vs(f) + '). Posa-los a NULL al principi.');
              return true;
            });
          },
          pista: 'Al principi, <code>SET p_primer = NULL, p_ultim = NULL;</code>. Dins del bucle: si <code>p_primer IS NULL</code>, és el primer; i cada fila passa a ser l\'última.',
          solucio: pre('CALL prova_sense_handler();\n-- ERROR 1329 (02000): No data - zero rows fetched, selected, or processed\nCALL prova_variables();\n-- ERROR 1328 (HY000): Incorrect number of FETCH variables\n\n' + DL(S_PRIMER_ULTIM)),
          fes: F(...TS('CALL prova_sense_handler();\nCALL prova_variables();\n' + DL(S_PRIMER_ULTIM))),
          explica: 'Sense handler, el <code>FETCH</code> que no troba fila és l\'error 1329 (SQLSTATE 02000, la classe NOT FOUND). I el <code>FETCH</code> ha de tenir tantes variables com columnes té el <code>SELECT</code> del cursor (1328).' }
      ] },
    /* 5 */
    { id: 'c5', titol: 'L\'ordre de les declaracions', icona: '📚', xp: 45, resum: 'Variables, cursors i handlers: errors 1337 i 1338.',
      intro: 'Màrqueting vol la llista de clients d\'un país en una sola línia, per a una campanya.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>clients_pais(IN p_pais VARCHAR(100))</code> que, amb un cursor, torni una columna <code>clients</code> amb el nom (només <code>nom</code>) dels clients del país per ordre de <code>codi_client</code>, separats per <code>, </code> (text buit si no n\'hi ha cap). Primer prova d\'escriure el <code>DECLARE</code> d\'una variable <b>després</b> del cursor, per veure l\'error.',
          comprova(st) {
            if (!fet(st, e => e.tipus === 'sql' && /CREATE\s+PROCEDURE/i.test(e.sql) && e.err && (e.err.codi === 1337 || e.err.codi === 1338))) return buit('Prova primer de declarar una variable després del cursor (o el cursor després del handler) per veure l\'error.');
            const e = exigeixP(st, 'clients_pais', ['IN']); if (e) return e;
            if (!ambCursor(cosP(st, 'clients_pais'))) return ko('Fes-ho amb un cursor.');
            const esp = files(st, "SELECT nom FROM Clients WHERE pais = 'Portugal' ORDER BY codi_client").map(x => x[0]).join(', ');
            return prova(st, ["CALL clients_pais('Portugal')", "CALL clients_pais('Islàndia')"], ([a, b]) => {
              if (a.err) return ko('La crida falla: ' + msgErr(a.err));
              const R = res(a); if (R.length !== 1 || R[0].cols.join(',') !== 'clients') return ko('Ha de tornar un sol resultat amb la columna clients.');
              if (fila(R[0])[0] !== esp) return ko('Per a Portugal ha de tornar «' + esp + '» i torna «' + vs(fila(R[0])[0]) + '».');
              const R2 = res(b); if (b.err || !R2.length || fila(R2[0])[0] !== '') return ko('Per a un país sense clients ha de tornar un text buit.');
              return true;
            });
          },
          pista: 'L\'ordre és: <code>DECLARE</code> de variables, <code>DECLARE … CURSOR</code> i, finalment, <code>DECLARE … HANDLER</code>.',
          solucio: pre(DL("CREATE PROCEDURE clients_pais(IN p_pais VARCHAR(100))\nBEGIN\n  DECLARE c CURSOR FOR SELECT nom FROM Clients WHERE pais = p_pais ORDER BY codi_client;\n  DECLARE v_nom VARCHAR(100);\nEND") + '\n-- ERROR 1337 (42000): Variable or condition declaration after cursor or handler declaration\n\n' + DL(S_CLIENTS_PAIS)),
          fes: F(WB(DL("CREATE PROCEDURE clients_pais(IN p_pais VARCHAR(100))\nBEGIN\n  DECLARE c CURSOR FOR SELECT nom FROM Clients WHERE pais = p_pais ORDER BY codi_client;\n  DECLARE v_nom VARCHAR(100);\nEND")), WB(DL(S_CLIENTS_PAIS))),
          explica: 'Una variable després d\'un cursor o d\'un handler és l\'error 1337, i un cursor després d\'un handler, el 1338. L\'error surt en crear el procediment, no en executar-lo.' },
        { tipus: 'match',
          enunciat: 'Relaciona cada error amb la causa.',
          elements: ['1329 No data - zero rows fetched', '1328 Incorrect number of FETCH variables', '1337 Variable … declaration after cursor or handler', '1338 Cursor declaration after handler', '1324 Undefined CURSOR'],
          opcions: ['Un FETCH sense handler quan ja no queden files', 'El FETCH no té tantes variables com columnes el cursor', 'Un DECLARE de variable després d\'un cursor', 'Un DECLARE … CURSOR després d\'un handler', 'OPEN o FETCH d\'un cursor que no s\'ha declarat', 'Un FETCH abans de l\'OPEN'],
          ok: [0, 1, 2, 3, 4],
          pista: 'L\'opció que sobra és un altre error: 1326, <i>Cursor is not open</i>.',
          explica: 'Fer <code>FETCH</code> o <code>CLOSE</code> d\'un cursor que no s\'ha obert és l\'error 1326, i obrir-lo dues vegades, el 1325.' }
      ] },
    /* 6 */
    { id: 'c6', titol: 'Paràmetres a la consulta', icona: '🎛', xp: 45, resum: 'La consulta del cursor fa servir paràmetres i s\'executa en fer OPEN.',
      intro: 'Revenue management vol saber quantes habitacions d\'un hotel tenen un preu base fins a un màxim, i quant sumen.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>habitacions_fins(IN p_hotel INT, IN p_max DECIMAL(8,2), OUT p_n INT, OUT p_suma DECIMAL(10,2))</code>: amb un cursor sobre les habitacions de l\'hotel amb <code>preu_base &lt;= p_max</code>, compta-les i suma\'n el preu (0 i 0 si no n\'hi ha cap).',
          comprova(st) {
            const e = exigeixP(st, 'habitacions_fins', ['IN', 'IN', 'OUT', 'OUT']); if (e) return e;
            if (!ambCursor(cosP(st, 'habitacions_fins'))) return ko('Fes-ho amb un cursor.');
            const casos = [[2, 100], [19, 300], [36, 50]];
            return prova(st, casos.flatMap(([h, m], k) => ['CALL habitacions_fins(' + h + ', ' + m + ', @n' + k + ', @s' + k + ')', 'SELECT @n' + k + ', @s' + k + ', (SELECT COUNT(*) FROM Habitacions WHERE codi_hotel = ' + h + ' AND preu_base <= ' + m + '), (SELECT COALESCE(SUM(preu_base), 0) FROM Habitacions WHERE codi_hotel = ' + h + ' AND preu_base <= ' + m + ')']), r => {
              for (let k = 0; k < casos.length; k++) {
                if (r[2 * k].err) return ko('La crida falla: ' + msgErr(r[2 * k].err));
                const [n, s, en, es] = fila(r[2 * k + 1]);
                if (+n !== +en || !nombres(s, es)) return ko('Per a l\'hotel ' + casos[k][0] + ' fins a ' + casos[k][1] + ' € havia de tornar ' + en + ' habitacions i ' + (+es).toFixed(2) + ' €, i torna ' + vs(n) + ' i ' + vs(s) + '.');
              }
              return true;
            });
          },
          pista: 'El <code>SELECT</code> del cursor pot fer servir els paràmetres: <code>… WHERE codi_hotel = p_hotel AND preu_base &lt;= p_max</code>. Posa <code>SET p_n = 0, p_suma = 0;</code> abans del bucle.',
          solucio: pre(DL(S_HAB_PREU)),
          fes: F(WB(DL(S_HAB_PREU))),
          explica: 'La consulta del cursor s\'executa en fer <code>OPEN</code>, amb el valor que tenen en aquell moment els paràmetres i les variables que fa servir.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Un cursor fa servir la variable <code>v_min</code> al <code>WHERE</code>. Si després de l\'<code>OPEN</code> fas <code>SET v_min = 1000</code>, què llegeixen els <code>FETCH</code> següents?',
          ops: ['Les files calculades amb el valor que tenia v_min en fer OPEN', 'Les files tornades a calcular amb el valor nou de v_min, que és 1000', 'Res: canviar una variable del cursor el tanca automàticament', 'Un error 1325, perquè el cursor ja estava obert'],
          pista: 'Quan s\'executa la consulta del cursor?',
          explica: 'El resultat es calcula en fer <code>OPEN</code>. Per tornar-lo a calcular amb valors nous, cal <code>CLOSE</code> i un altre <code>OPEN</code>.' }
      ] },

    /* ===================== Bloc 2 · El parany del NOT FOUND (6.1) ===================== */
    /* 7 */
    { id: 'c7', titol: 'Un resultat incomplet', icona: '🕳', xp: 50, resum: 'El NOT FOUND compartit i el bloc amb un handler propi.',
      intro: 'Per a cada hotel de Palma, volem la primera reserva amb estat <code>no_show</code> (el client no es va presentar). Hi ha nou hotels a Palma.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c7', [P_NOSHOW_MAL]); lab.refresca(); },
          enunciat: 'Crida <code>noshow_palma()</code> i compta quantes files torna. Després corregeix-lo (mateix nom) posant el <code>SELECT … INTO</code> en un bloc <code>BEGIN … END</code> amb un handler <code>NOT FOUND</code> propi, perquè surtin els nou hotels.',
          comprova(st) {
            if (!sqlFet(st, /^\s*CALL\s+noshow_palma\b/i, x => !x.err)) return buit('Crida primer noshow_palma() tal com és.');
            const e = exigeixP(st, 'noshow_palma', []); if (e) return e;
            return prova(st, ['CALL noshow_palma()'], ([r]) => {
              if (r.err) return ko('La crida falla: ' + msgErr(r.err));
              const R = res(r); const f = R.length ? R[R.length - 1].rows : [];
              if (f.length !== 9) return ko('Han de sortir els 9 hotels de Palma i en surten ' + f.length + '. El SELECT … INTO que no troba res activa el handler del cursor.');
              if (f[0][1] !== 'RES-2026-002692' || f.slice(1).some(x => x[1] !== '(cap)')) return ko('El primer hotel ha de tenir RES-2026-002692 i la resta, (cap).');
              return true;
            });
          },
          pista: 'Dins del bucle: <code>BEGIN DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_codi = NULL; SET v_codi = NULL; SELECT codi INTO v_codi … LIMIT 1; END;</code>. Els handlers del bloc intern tenen prioritat.',
          solucio: pre('CALL noshow_palma();   -- només 2 files\n\nDROP PROCEDURE noshow_palma;\n' + DL(S_NOSHOW)),
          fes: F(...TS('CALL noshow_palma();\nDROP PROCEDURE noshow_palma;\n' + DL(S_NOSHOW))),
          explica: 'El segon hotel no té cap <i>no-show</i>: el <code>SELECT … INTO</code> no troba res, activa el handler del cursor, <code>v_fi</code> passa a TRUE i el bucle s\'acaba, sense cap error. És el parany més traïdor dels cursors.' },
        { tipus: 'number',
          enunciat: 'Quantes files tornava el procediment abans de corregir-lo?',
          ok: 2, unitat: 'files',
          pista: 'La del primer hotel i la del segon.',
          explica: 'El primer hotel té un <i>no-show</i>; el segon no en té, i a la volta següent el bucle s\'acaba.' }
      ] },
    /* 8 */
    { id: 'c8', titol: 'Subconsulta escalar', icona: '🎯', xp: 55, resum: 'Una altra solució: SET v = (SELECT … LIMIT 1) no activa NOT FOUND.',
      intro: 'Hi ha una segona manera d\'evitar el parany, més curta: una subconsulta escalar retorna NULL si no troba res, sense activar cap handler.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>noshow_ciutat(IN p_ciutat VARCHAR(100))</code>, com <code>noshow_palma</code> però per a qualsevol ciutat (taula temporal <code>tmp_noshow</code> amb <code>hotel</code> i <code>reserva</code>), sense cap <code>SELECT … INTO</code> dins del bucle: fes servir <code>SET v_codi = (SELECT …)</code>.',
          comprova(st) {
            const e = exigeixP(st, 'noshow_ciutat', ['IN']); if (e) return e;
            const c0 = cosP(st, 'noshow_ciutat');
            if (!ambCursor(c0)) return ko('Recorre els hotels amb un cursor.');
            const bucle = c0.slice(c0.search(/\bOPEN\b/i));
            if (/\bSELECT\b[^;]*\bINTO\b/i.test(bucle)) return ko('Dins del bucle no hi ha d\'haver cap SELECT … INTO: fes servir SET v_codi = (SELECT … LIMIT 1).');
            return prova(st, ["CALL noshow_ciutat('Barcelona')", "CALL noshow_ciutat('Palma')"], ([a, b]) => {
              if (a.err) return ko('La crida falla: ' + msgErr(a.err));
              const fa = res(a).length ? res(a)[res(a).length - 1].rows : [], fb = res(b).length ? res(b)[res(b).length - 1].rows : [];
              if (fa.length !== 6) return ko('Per a Barcelona han de sortir 6 hotels i en surten ' + fa.length + '.');
              if (fa.filter(x => x[1] !== '(cap)').map(x => x[1]).join(',') !== 'RES-2026-002262') return ko('A Barcelona només el Mediterrània Blava Barcelona Barceloneta té un no-show (RES-2026-002262).');
              if (fb.length !== 9) return ko('Per a Palma han de sortir 9 hotels i en surten ' + fb.length + '.');
              return true;
            });
          },
          pista: '<code>SET v_codi = (SELECT codi FROM Reserves WHERE codi_hotel = v_hotel AND estat = \'no_show\' ORDER BY codi LIMIT 1);</code>',
          solucio: pre(DL(S_NOSHOW_CIUTAT)),
          fes: F(WB(DL(S_NOSHOW_CIUTAT))),
          explica: 'Una subconsulta escalar sense files val NULL i no genera cap condició. La regla: dins del bucle d\'un cursor, qualsevol <code>SELECT … INTO</code> que pugui no trobar files ha d\'anar en un bloc amb handler propi o s\'ha de canviar per una subconsulta escalar.' }
      ] },
    /* 9 */
    { id: 'c9', titol: 'Dues passades', icona: '🔂', xp: 55, resum: 'CLOSE i tornar a obrir un cursor; errors 1325 i 1326.',
      intro: 'Volem el preu mitjà de les habitacions d\'un hotel i quantes el superen. Amb un cursor calen dues passades: una per calcular la mitjana i una altra per comparar.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>per_sobre_mitjana(IN p_hotel INT, OUT p_mitjana DECIMAL(10,2), OUT p_per_sobre INT)</code> amb <b>un sol cursor</b> que obris dues vegades: a la primera passada calcula la mitjana del preu base; a la segona compta les habitacions amb un preu més alt que <code>p_mitjana</code> (ja arrodonida a 2 decimals).',
          comprova(st) {
            const e = exigeixP(st, 'per_sobre_mitjana', ['IN', 'OUT', 'OUT']); if (e) return e;
            const c0 = cosP(st, 'per_sobre_mitjana');
            if (!ambCursor(c0)) return ko('Fes-ho amb un cursor.');
            if ((c0.match(/\bCURSOR\s+FOR\b/gi) || []).length !== 1 || (c0.match(/\bOPEN\b/gi) || []).length < 2) return ko('Declara un sol cursor i obre\'l dues vegades (CLOSE entre les dues passades).');
            const hs = [2, 19, 36];
            return prova(st, hs.flatMap((h, k) => ['CALL per_sobre_mitjana(' + h + ', @m' + k + ', @p' + k + ')', 'SELECT @m' + k + ', @p' + k + ', (SELECT ROUND(AVG(preu_base), 2) FROM Habitacions WHERE codi_hotel = ' + h + '), (SELECT COUNT(*) FROM Habitacions WHERE codi_hotel = ' + h + ' AND preu_base > (SELECT ROUND(AVG(preu_base), 2) FROM Habitacions WHERE codi_hotel = ' + h + '))']), r => {
              for (let k = 0; k < hs.length; k++) {
                if (r[2 * k].err) return ko('La crida falla: ' + msgErr(r[2 * k].err) + (r[2 * k].err.codi === 1325 ? ' Tanca el cursor abans de tornar-lo a obrir.' : ''));
                const [m, p, em, ep] = fila(r[2 * k + 1]);
                if (!nombres(m, em)) return ko('Per a l\'hotel ' + hs[k] + ' la mitjana ha de ser ' + em + ' i és ' + vs(m) + '.');
                if (+p !== +ep) return ko('Per a l\'hotel ' + hs[k] + ' n\'hi ha ' + ep + ' per sobre de la mitjana i el procediment en diu ' + vs(p) + '. Recorda tornar a posar la variable de final a FALSE abans de la segona passada.');
              }
              return true;
            });
          },
          pista: 'Entre les dues passades: <code>CLOSE c; SET v_fi = FALSE; OPEN c;</code>. Si oblides tornar <code>v_fi</code> a FALSE, la segona passada s\'acaba al primer <code>FETCH</code>.',
          solucio: pre(DL(S_MITJANA)),
          fes: F(WB(DL(S_MITJANA))),
          explica: 'Tornar a obrir un cursor torna a executar la consulta des del principi. Obrir-lo sense haver-lo tancat és l\'error 1325 (<i>Cursor is already open</i>); fer FETCH o CLOSE d\'un cursor tancat, el 1326. Amb SQL de conjunts, tot això és una subconsulta: <code>… WHERE preu_base &gt; (SELECT AVG(preu_base) …)</code>.' }
      ] },
    /* 10 */
    { id: 'c10', titol: 'Una taula de resultats', icona: '🗃', xp: 55, resum: 'El cursor omple una taula temporal i el procediment la torna.',
      intro: 'Direcció vol, per a cada hotel d\'una ciutat, el nombre de reserves no cancel·lades i els ingressos, en files i columnes (no en un text).',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>informe_hotels(IN p_ciutat VARCHAR(100))</code>: amb un cursor sobre els hotels de la ciutat (per <code>codi_hotel</code>), omple una taula temporal <code>tmp_informe(hotel, reserves, ingressos)</code> amb el nom, les reserves no cancel·lades i la suma de <code>import_final</code> (0 si no en té), i al final torna-la amb <code>SELECT * FROM tmp_informe</code>.',
          comprova(st) {
            const e = exigeixP(st, 'informe_hotels', ['IN']); if (e) return e;
            if (!ambCursor(cosP(st, 'informe_hotels'))) return ko('Fes-ho amb un cursor.');
            for (const ciutat of ['Palma', 'Barcelona']) {
              const esp = files(st, INFORME_SQL(ciutat));
              const r = prova(st, ["CALL informe_hotels('" + ciutat + "')", "CALL informe_hotels('" + ciutat + "')"], ([a, b]) => {
                if (a.err) return ko('La crida falla: ' + msgErr(a.err));
                if (b.err) return ko('La segona crida seguida falla: ' + msgErr(b.err) + '. Esborra la taula temporal al principi (DROP TEMPORARY TABLE IF EXISTS).');
                const R = res(a); const f = R.length ? R[R.length - 1] : null;
                if (!f || f.cols.join(',') !== 'hotel,reserves,ingressos') return ko('El resultat ha de tenir les columnes hotel, reserves i ingressos.');
                const t1 = f.rows.map(x => x[0] + ':' + x[1] + ':' + (+x[2]).toFixed(2)).join(' | '), t2 = esp.map(x => x[0] + ':' + x[1] + ':' + (+x[2]).toFixed(2)).join(' | ');
                if (t1 !== t2) return ko('Per a ' + ciutat + ' el resultat havia de ser ' + t2 + ' i és ' + t1 + '.');
                return true;
              });
              if (r !== true) return r;
            }
            return true;
          },
          pista: 'Al principi: <code>DROP TEMPORARY TABLE IF EXISTS tmp_informe; CREATE TEMPORARY TABLE tmp_informe (…);</code>. Dins del bucle, un <code>SELECT COUNT(*), COALESCE(SUM(import_final), 0) INTO …</code> (que sempre troba una fila) i un <code>INSERT</code>.',
          solucio: pre(DL(S_INFORME)),
          fes: F(WB(DL(S_INFORME))),
          explica: 'Una taula temporal només la veu la sessió que l\'ha creada i desapareix en desconnectar. Fixa\'t que aquí el <code>SELECT … INTO</code> del bucle no té perill: una consulta amb <code>COUNT</code> i <code>SUM</code> sense <code>GROUP BY</code> sempre torna una fila.' }
      ] },
    /* 11 */
    { id: 'c11', titol: 'Un cursor dins d\'una funció', icona: '🧩', xp: 55, resum: 'Els cursors també funcionen dins de funcions.',
      intro: 'El peu de pàgina de la web d\'una ciutat ha de llistar els seus hotels en una sola línia: <i>Hotel A · Hotel B · …</i>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea la funció <code>hotels_ciutat(p_ciutat VARCHAR(100))</code> que retorni un <code>VARCHAR(1000)</code> amb els noms dels hotels de la ciutat per ordre alfabètic, separats per <code> · </code>, fent servir un cursor. Si no n\'hi ha cap, <code>NULL</code>.',
          comprova(st) {
            const R = fun(st, 'hotels_ciutat');
            if (!R) return buit('Encara no existeix la funció hotels_ciutat.');
            if (!ambCursor(cosF(st, 'hotels_ciutat'))) return ko('Fes-ho amb un cursor.');
            const esp = c => files(st, "SELECT nom FROM Hotels WHERE ciutat = '" + c + "' ORDER BY nom").map(x => x[0]).join(' · ');
            return prova(st, ["SELECT hotels_ciutat('Sóller')", "SELECT hotels_ciutat('Barcelona')", "SELECT hotels_ciutat('Girona')"], ([a, b, c]) => {
              for (const x of [a, b, c]) if (x.err) return ko('La funció falla: ' + msgErr(x.err));
              if (fila(a)[0] !== esp('Sóller')) return ko('Per a Sóller ha de retornar «' + esp('Sóller') + '» i retorna «' + vs(fila(a)[0]) + '».');
              if (fila(b)[0] !== esp('Barcelona')) return ko('Per a Barcelona no quadra: ha de retornar «' + esp('Barcelona') + '».');
              if (fila(c)[0] !== null) return ko('Per a una ciutat sense hotels ha de retornar NULL (pots fer RETURN NULLIF(v_text, \'\')).');
              return true;
            });
          },
          pista: 'Com en un procediment, però al final <code>RETURN NULLIF(v_text, \'\');</code> i la funció ha de ser <code>READS SQL DATA</code>.',
          solucio: pre(DL(S_HOTELS_CIUTAT)),
          fes: F(WB(DL(S_HOTELS_CIUTAT))),
          explica: 'Funcions, procediments, triggers i esdeveniments poden fer servir cursors. Però aquest cas concret es fa millor sense cursor: <code>GROUP_CONCAT(nom ORDER BY nom SEPARATOR \' · \')</code>. Ho veurem al bloc següent.' }
      ] },

    /* ===================== Bloc 3 · Cursors més complexos ===================== */
    /* 12 */
    { id: 'c12', titol: 'La fila anterior', icona: '⏮', xp: 60, resum: 'Recordar valors de la fila anterior per comparar files consecutives.',
      intro: 'Manteniment vol aprofitar els dies que una habitació queda buida entre dues estades. Per a una habitació, quin és el forat més llarg entre la sortida d\'una estada i l\'entrada de la següent?',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea la funció <code>buit_maxim(p_habitacio INT)</code> que retorni un <code>INT</code>: recorrent amb un cursor les estades de l\'habitació (<code>Reserves_Habitacions</code>, sense les reserves <code>cancelada</code> ni <code>no_show</code>) per data d\'entrada, el màxim de dies entre la sortida d\'una estada i l\'entrada de la següent. Si té menys de dues estades, <code>NULL</code>.',
          comprova(st) {
            if (!fun(st, 'buit_maxim')) return buit('Encara no existeix la funció buit_maxim.');
            if (!ambCursor(cosF(st, 'buit_maxim'))) return ko('Fes-ho amb un cursor.');
            return prova(st, ['SELECT buit_maxim(278)', 'SELECT buit_maxim(271)', 'SELECT buit_maxim(222)', 'SELECT buit_maxim(274)'], r => {
              for (const x of r) if (x.err) return ko('La funció falla: ' + msgErr(x.err));
              const v = r.map(x => fila(x)[0]);
              if (+v[0] !== 58) return ko('Per a l\'habitació 278 ha de retornar 58 (del 22 de desembre al 18 de febrer) i retorna ' + vs(v[0]) + '.');
              if (+v[1] !== 38) return ko('Per a l\'habitació 271 ha de retornar 38 i retorna ' + vs(v[1]) + '.');
              if (+v[2] !== 37) return ko('Per a l\'habitació 222 ha de retornar 37 i retorna ' + vs(v[2]) + '.');
              if (v[3] !== null) return ko('L\'habitació 274 només té una estada vàlida (l\'altra reserva és cancel·lada o no_show) i ha de retornar NULL, però retorna ' + vs(v[3]) + '.');
              return true;
            });
          },
          pista: 'Guarda la sortida de cada fila en una variable <code>v_anterior</code>; a la fila següent, <code>DATEDIFF(v_entrada, v_anterior)</code> és el forat. A la primera fila, <code>v_anterior</code> encara és NULL.',
          solucio: pre(DL(S_BUIT)),
          fes: F(WB(DL(S_BUIT))),
          explica: 'Comparar cada fila amb l\'anterior és un dels casos clàssics de cursor. Amb MySQL 8 també es pot fer amb una funció de finestra (<code>LAG(data_sortida) OVER (ORDER BY data_entrada)</code>), que encara no hem vist.' }
      ] },
    /* 13 */
    { id: 'c13', titol: 'Acumulats', icona: '📈', xp: 60, resum: 'Un total acumulat fila a fila.',
      intro: 'Comptabilitat vol veure com creixen els ingressos d\'un hotel reserva a reserva, per data d\'entrada.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>acumulat_hotel(IN p_hotel INT)</code> que torni les reserves no cancel·lades de l\'hotel per <code>data_entrada</code> i <code>codi</code>, amb les columnes <code>data_entrada</code>, <code>codi</code>, <code>import_final</code> i <code>acumulat</code> (la suma dels imports fins a aquella fila inclosa). Fes-ho amb un cursor i una taula temporal <code>tmp_acumulat</code>.',
          comprova(st) {
            const e = exigeixP(st, 'acumulat_hotel', ['IN']); if (e) return e;
            if (!ambCursor(cosP(st, 'acumulat_hotel'))) return ko('Fes-ho amb un cursor.');
            for (const h of [2, 19]) {
              const base = files(st, "SELECT data_entrada, codi, import_final FROM Reserves WHERE codi_hotel = " + h + " AND estat <> 'cancelada' ORDER BY data_entrada, codi");
              let s = 0; const esp = base.map(x => { s += +x[2]; return x[1] + ':' + s.toFixed(2); }).join(', ');
              const r = prova(st, ['CALL acumulat_hotel(' + h + ')'], ([a]) => {
                if (a.err) return ko('La crida falla: ' + msgErr(a.err));
                const R = res(a); const f = R.length ? R[R.length - 1] : null;
                if (!f || f.cols.join(',') !== 'data_entrada,codi,import_final,acumulat') return ko('Les columnes han de ser data_entrada, codi, import_final i acumulat.');
                const t = f.rows.map(x => x[1] + ':' + (+x[3]).toFixed(2)).join(', ');
                if (t !== esp) return ko('Per a l\'hotel ' + h + ' els acumulats havien de ser ' + esp + ' i són ' + t + '.');
                return true;
              });
              if (r !== true) return r;
            }
            return true;
          },
          pista: 'Una variable <code>v_acumulat DECIMAL(12,2) DEFAULT 0</code>; a cada fila, <code>SET v_acumulat = v_acumulat + v_import;</code> i un <code>INSERT</code> a la taula temporal.',
          solucio: pre(DL(S_ACUMULAT)),
          fes: F(WB(DL(S_ACUMULAT))),
          explica: 'L\'ordre del cursor (<code>ORDER BY data_entrada, codi</code>) és essencial: l\'acumulat depèn de l\'ordre en què es llegeixen les files. També es pot fer amb una funció de finestra: <code>SUM(import_final) OVER (ORDER BY data_entrada, codi)</code>.' }
      ] },
    /* 14 */
    { id: 'c14', titol: 'Cursors niuats', icona: '🪆', xp: 65, resum: 'Un cursor dins del bucle d\'un altre, en un bloc propi.',
      intro: 'El cartell de cada ciutat mostra, per a cada hotel, els números de les seves dues habitacions més cares.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea <code>cartell_ciutat(IN p_ciutat VARCHAR(100))</code> que torni una columna <code>cartell</code> amb el format <code>Hotel A: 304, 303 | Hotel B: …</code>: els hotels per <code>codi_hotel</code> i, de cada un, els números de les dues habitacions de preu base més alt (en empat, per número). Fes-ho amb dos cursors: el de les habitacions, dins d\'un bloc <code>BEGIN … END</code> dins del bucle dels hotels, amb el seu propi handler i la seva pròpia variable de final.',
          comprova(st) {
            const e = exigeixP(st, 'cartell_ciutat', ['IN']); if (e) return e;
            const c0 = cosP(st, 'cartell_ciutat');
            if ((c0.match(/\bCURSOR\s+FOR\b/gi) || []).length < 2) return ko('Fes servir dos cursors: un per als hotels i un altre, dins del bucle, per a les habitacions.');
            for (const ciutat of ['Sóller', 'Barcelona']) {
              const hs = files(st, "SELECT codi_hotel, nom FROM Hotels WHERE ciutat = '" + ciutat + "' ORDER BY codi_hotel");
              const esp = hs.map(([h, n]) => n + ': ' + files(st, 'SELECT numero FROM Habitacions WHERE codi_hotel = ' + h + ' ORDER BY preu_base DESC, numero LIMIT 2').map(x => x[0]).join(', ')).join(' | ');
              const r = prova(st, ["CALL cartell_ciutat('" + ciutat + "')"], ([a]) => {
                if (a.err) return ko('La crida falla: ' + msgErr(a.err));
                const R = res(a); if (!R.length || R[0].cols.join(',') !== 'cartell') return ko('Ha de tornar una columna cartell.');
                if (fila(R[0])[0] !== esp) return ko('Per a ' + ciutat + ' ha de tornar «' + esp + '» i torna «' + vs(fila(R[0])[0]) + '».');
                return true;
              });
              if (r !== true) return r;
            }
            return true;
          },
          pista: 'Si el cursor intern fes servir la mateixa variable <code>v_fi</code> que l\'extern, en acabar el primer hotel s\'aturaria tot. Per això el bloc intern declara <code>v_fi2</code> i el seu handler.',
          solucio: pre(DL(S_CARTELL)),
          fes: F(WB(DL(S_CARTELL))),
          explica: 'El cursor intern es declara dins del bloc, i com que el bloc s\'executa una vegada per hotel, la seva consulta es torna a calcular amb el <code>v_hotel</code> de cada volta. En sortir del bloc, el cursor intern es tanca sol.' }
      ] },
    /* 15 */
    { id: 'c15', titol: 'Un procediment per a cada fila', icona: '📨', xp: 65, resum: 'L\'ús legítim d\'un cursor: cridar un procediment per fila, dins d\'una transacció.',
      intro: 'Dos dies abans de l\'entrada, cada client rep un recordatori. Ja hi ha un procediment, <code>avisa_client(p_reserva)</code>, que el desa a la taula <code>Avisos</code>.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c15', [T_AVISOS, SI(P_AVISA)]); lab.refresca(); },
          enunciat: 'Crea <code>recordatoris(IN p_data DATE, OUT p_n INT)</code>: amb un cursor sobre les reserves <code>confirmada</code> que entren el dia <code>p_data + 2 dies</code> (per <code>codi_reserva</code>), crida <code>avisa_client</code> per a cada una i compta-les a <code>p_n</code>. Tot dins d\'una transacció, amb un <code>EXIT HANDLER FOR SQLEXCEPTION</code> que desfaci i torni l\'error.',
          comprova(st) {
            const e = exigeixP(st, 'recordatoris', ['IN', 'OUT']); if (e) return e;
            const c0 = cosP(st, 'recordatoris');
            if (!ambCursor(c0)) return ko('Recorre les reserves amb un cursor.');
            if (!/\bCALL\s+avisa_client\b/i.test(c0)) return ko('Per a cada reserva, crida el procediment avisa_client.');
            if (!/\bSTART\s+TRANSACTION\b/i.test(c0) || !/\bEXIT\s+HANDLER\s+FOR\s+SQLEXCEPTION\b/i.test(c0)) return ko('Fes-ho dins d\'una transacció amb un EXIT HANDLER FOR SQLEXCEPTION que faci ROLLBACK i RESIGNAL.');
            const n4 = +val(st, "SELECT COUNT(*) FROM Reserves WHERE estat = 'confirmada' AND data_entrada = '2026-12-06'"), n6 = +val(st, "SELECT COUNT(*) FROM Reserves WHERE estat = 'confirmada' AND data_entrada = '2026-12-08'");
            return prova(st, ['SELECT COUNT(*) FROM Avisos', "CALL recordatoris('2026-12-04', @a)", "CALL recordatoris('2026-12-06', @b)", 'SELECT @a, @b, (SELECT COUNT(*) FROM Avisos)'], r => {
              if (r[1].err) return ko('La crida falla: ' + msgErr(r[1].err));
              const [a, b, tot] = fila(r[3]);
              if (+a !== n4 || +b !== n6) return ko('Per al 4 de desembre ha de comptar ' + n4 + ' reserves i per al 6, ' + n6 + ' (compta ' + vs(a) + ' i ' + vs(b) + ').');
              if (+tot !== +fila(r[0])[0] + n4 + n6) return ko('Ha de desar un avís per a cada reserva.');
              return true;
            });
          },
          pista: 'Les declaracions: variables, cursor, <code>CONTINUE HANDLER FOR NOT FOUND</code> i <code>EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;</code>. Després <code>START TRANSACTION</code>, el bucle i <code>COMMIT</code>.',
          solucio: pre(DL(S_RECORDATORIS) + "\n\nCALL recordatoris('2026-12-04', @n);\nSELECT @n;"),
          fes: F(WB(DL(S_RECORDATORIS))),
          explica: 'Aquest és el cas en què un cursor sí que té sentit: per a cada fila s\'ha de fer una operació que ja tenim en un procediment. <code>avisa_client</code> no obre cap transacció pròpia: forma part de la de <code>recordatoris</code>, i si un avís falla no se\'n desa cap.' }
      ] },
    /* 16 */
    { id: 'c16', titol: 'Cursor o conjunt?', icona: '⚖', xp: 65, resum: 'El mateix canvi amb un sol UPDATE … JOIN.',
      intro: 'Hi ha un procediment que marca com a VIP els clients que han gastat 500 € o més en estades acabades. Ho fa amb un cursor i un UPDATE per client.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c16', [SI(P_VIP_CURSOR)]); lab.refresca(); },
          enunciat: 'Crea <code>marca_vip_conjunt()</code>, que faci exactament el mateix que <code>marca_vip_cursor()</code> però <b>sense cursor</b>: un sol <code>UPDATE</code> amb un <code>JOIN</code> a una subconsulta agregada.',
          comprova(st) {
            const e = exigeixP(st, 'marca_vip_conjunt', []); if (e) return e;
            const c0 = cosP(st, 'marca_vip_conjunt');
            if (/\bCURSOR\b/i.test(c0)) return ko('La idea és fer-ho sense cursor.');
            if ((c0.match(/\bUPDATE\b/gi) || []).length !== 1) return ko('Fes-ho amb un sol UPDATE.');
            const vip = () => files(st, 'SELECT codi_client FROM Clients WHERE vip = 1 ORDER BY codi_client').map(x => x[0]).join(',');
            const a = prova(st, ['CALL marca_vip_cursor()', 'SELECT GROUP_CONCAT(codi_client ORDER BY codi_client) FROM Clients WHERE vip = 1'], r => r[0].err ? null : fila(r[1])[0]);
            return prova(st, ['CALL marca_vip_conjunt()', 'SELECT GROUP_CONCAT(codi_client ORDER BY codi_client) FROM Clients WHERE vip = 1'], r => {
              if (r[0].err) return ko('La crida falla: ' + msgErr(r[0].err));
              if (fila(r[1])[0] !== a) return ko('Després de cridar-lo, els clients VIP haurien de ser els mateixos que amb el cursor (' + a + ') i són ' + vs(fila(r[1])[0]) + '.');
              void vip; return true;
            });
          },
          pista: '<code>UPDATE Clients c JOIN (SELECT codi_client, SUM(import_final) AS gastat FROM Reserves WHERE estat = \'check_out\' GROUP BY codi_client) t ON t.codi_client = c.codi_client SET c.vip = 1 WHERE t.gastat &gt;= 500;</code>',
          solucio: pre(DL(S_VIP_CONJUNT)),
          fes: F(WB(DL(S_VIP_CONJUNT))),
          explica: 'La versió de conjunt és més curta, és una sola sentència (atòmica) i el servidor la pot optimitzar sencera. La versió amb cursor fa un UPDATE per client. Abans d\'escriure un cursor, pensa en conjunts.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'En quin d\'aquests casos té sentit un cursor?',
          ops: ['Per a cada fila cal cridar un procediment que fa diverses operacions', 'Cal posar un 10 % de descompte a totes les reserves pendents d\'un hotel', 'Cal comptar les reserves de cada hotel', 'Cal fer un text amb els noms dels serveis separats per comes'],
          pista: 'Les altres tres tenen una sentència SQL que les fa d\'un cop.',
          explica: 'Un UPDATE, un GROUP BY i un GROUP_CONCAT fan les altres tres feines en una sola sentència. El cursor és per quan el tractament de cada fila és un procés de diversos passos, o depèn de la fila anterior.' }
      ] },
    /* 17 */
    { id: 'c17', titol: 'GROUP_CONCAT', icona: '🧷', xp: 60, resum: 'Construir un text sense cursor.',
      intro: 'La línia dels serveis <i>premium</i> que vas fer amb un cursor a l\'activitat 2 es pot fer amb una sola consulta.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Escriu una consulta (sense procediment) que torni una sola columna <code>serveis</code> amb el mateix text que <code>llista_premium()</code>: els noms dels serveis premium actius per <code>codi_servei</code>, separats per <code>, </code>.',
          comprova(st) {
            const e = consulta(st, /\bGROUP_CONCAT\s*\(/i, x => /\bFROM\s+Serveis\b/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta a Serveis amb GROUP_CONCAT.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            if (r.cols.join(',') !== 'serveis') return ko('La columna s\'ha de dir serveis.');
            if (fila(r)[0] !== PREMIUM) return ko('El text ha de ser «' + PREMIUM + '» i és «' + vs(fila(r)[0]) + '». Recorda ORDER BY i SEPARATOR dins del GROUP_CONCAT.');
            return true;
          },
          pista: "<code>SELECT GROUP_CONCAT(nom ORDER BY codi_servei SEPARATOR ', ') AS serveis FROM Serveis WHERE tipus = 'premium' AND actiu = 1;</code>",
          solucio: pre("SELECT GROUP_CONCAT(nom ORDER BY codi_servei SEPARATOR ', ') AS serveis\nFROM Serveis\nWHERE tipus = 'premium' AND actiu = 1;"),
          fes: F(WB("SELECT GROUP_CONCAT(nom ORDER BY codi_servei SEPARATOR ', ') AS serveis\nFROM Serveis\nWHERE tipus = 'premium' AND actiu = 1;")),
          explica: 'Quinze línies de cursor en una sola consulta. <code>GROUP_CONCAT</code> té el seu propi <code>ORDER BY</code> i el seu <code>SEPARATOR</code> (per defecte, una coma sense espai).' }
      ] },
    /* 18 */
    { id: 'c18', titol: 'L\'informe sense cursor', icona: '🧹', xp: 65, resum: 'LEFT JOIN i GROUP BY en lloc d\'un cursor i una taula temporal.',
      intro: 'L\'informe d\'hotels de l\'activitat 10 (un cursor, una taula temporal i una consulta per hotel) també es pot fer amb una sola consulta.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Escriu una sola consulta que torni, per als hotels de Palma per <code>codi_hotel</code>, les columnes <code>hotel</code>, <code>reserves</code> (no cancel·lades) i <code>ingressos</code> (0 si no en té), igual que <code>informe_hotels(\'Palma\')</code>.',
          comprova(st) {
            const e = consulta(st, /\bGROUP\s+BY\b/i, x => /\bJOIN\b/i.test(x.sql) && /\bHotels\b/i.test(x.sql) && /Palma/i.test(x.sql));
            if (!e) return buit('Encara no has fet la consulta amb JOIN i GROUP BY sobre els hotels de Palma.');
            const r = torna(st, e.sql);
            if (r.err) return ko('La consulta falla: ' + msgErr(r.err));
            if (r.cols.join(',') !== 'hotel,reserves,ingressos') return ko('Les columnes han de ser hotel, reserves i ingressos.');
            const esp = files(st, INFORME_SQL('Palma'));
            const a = r.rows.map(x => x[0] + ':' + x[1] + ':' + (+x[2]).toFixed(2)).join(' | '), b = esp.map(x => x[0] + ':' + x[1] + ':' + (+x[2]).toFixed(2)).join(' | ');
            if (a !== b) return ko('El resultat ha de ser ' + b + ' i és ' + a + '. Posa la condició de l\'estat a l\'ON del LEFT JOIN i fes COALESCE de la suma.');
            return true;
          },
          pista: "<code>SELECT h.nom AS hotel, COUNT(r.codi_reserva) AS reserves, COALESCE(SUM(r.import_final), 0) AS ingressos FROM Hotels h LEFT JOIN Reserves r ON r.codi_hotel = h.codi_hotel AND r.estat &lt;&gt; 'cancelada' WHERE h.ciutat = 'Palma' GROUP BY h.codi_hotel, h.nom ORDER BY h.codi_hotel;</code>",
          solucio: pre("SELECT h.nom AS hotel, COUNT(r.codi_reserva) AS reserves,\n       COALESCE(SUM(r.import_final), 0) AS ingressos\nFROM Hotels h\nLEFT JOIN Reserves r ON r.codi_hotel = h.codi_hotel AND r.estat <> 'cancelada'\nWHERE h.ciutat = 'Palma'\nGROUP BY h.codi_hotel, h.nom\nORDER BY h.codi_hotel;"),
          fes: F(WB("SELECT h.nom AS hotel, COUNT(r.codi_reserva) AS reserves,\n       COALESCE(SUM(r.import_final), 0) AS ingressos\nFROM Hotels h\nLEFT JOIN Reserves r ON r.codi_hotel = h.codi_hotel AND r.estat <> 'cancelada'\nWHERE h.ciutat = 'Palma'\nGROUP BY h.codi_hotel, h.nom\nORDER BY h.codi_hotel;")),
          explica: 'Una consulta en lloc de deu (la del cursor i una per hotel), i sense taula temporal. Si l\'informe s\'ha de cridar amb un paràmetre, el procediment pot fer directament aquest SELECT.' },
        { tipus: 'match',
          enunciat: 'Quina sentència substitueix cada cursor?',
          elements: ['Un cursor que fa un UPDATE per a cada client', 'Un cursor que construeix un text amb els noms', 'Un cursor que compta files per grup i les desa en una taula', 'Un cursor que copia files d\'una taula a una altra'],
          opcions: ['UPDATE … JOIN (subconsulta agregada)', 'GROUP_CONCAT', 'INSERT … SELECT … GROUP BY', 'INSERT … SELECT', 'Un trigger AFTER INSERT'],
          ok: [0, 1, 2, 3],
          pista: 'Un trigger no substitueix cap recorregut: s\'executa quan canvia una fila.',
          explica: 'Totes les opcions de conjunt fan la feina en una sola sentència, atòmica i optimitzable pel servidor.' }
      ] },

    /* ===================== Bloc 4 · Primers esdeveniments (6.2) ===================== */
    /* 19 */
    { id: 'c19', titol: 'El planificador', icona: '⏰', xp: 40, resum: 'event_scheduler, SHOW EVENTS i el rellotge del laboratori.',
      intro: 'Al servidor de la cadena hi ha tasques que s\'executen soles. Abans de crear-ne cap, mira qui les executa i quines n\'hi ha. <b>Al laboratori, el rellotge del servidor (🕒, a dalt) només avança amb <code>SELECT SLEEP(n)</code> o amb els seus botons.</b>',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c19', [TASQUES, "CREATE EVENT IF NOT EXISTS ev_neteja_tasques ON SCHEDULE EVERY 1 DAY STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 4 HOUR COMMENT 'Esborra els registres de fa més de 30 dies' DO DELETE FROM Registre_Tasques WHERE moment < NOW() - INTERVAL 30 DAY", 'CREATE EVENT IF NOT EXISTS ev_resum_antic ON SCHEDULE EVERY 1 HOUR DISABLE DO SELECT 1']); lab.refresca(); },
          enunciat: 'Al client mysql, comprova si el planificador d\'esdeveniments està engegat (<code>SHOW VARIABLES LIKE \'event_scheduler\'</code>) i mostra els esdeveniments de la base de dades <code>cadena</code> amb <code>SHOW EVENTS</code>.',
          comprova(st) {
            if (!sqlFet(st, /^\s*SHOW\s+(GLOBAL\s+)?VARIABLES\s+LIKE\s+'event_scheduler'|@@(GLOBAL\.)?event_scheduler/i, x => !x.err)) return buit('Encara no has consultat la variable event_scheduler.');
            if (!sqlFet(st, /^\s*SHOW\s+EVENTS\b/i, x => !x.err)) return buit('Ara mostra els esdeveniments amb SHOW EVENTS.');
            return true;
          },
          pista: '<code>SHOW VARIABLES LIKE \'event_scheduler\';</code> i <code>SHOW EVENTS\\G</code>',
          solucio: pre("SHOW VARIABLES LIKE 'event_scheduler';\nSHOW EVENTS\\G"),
          fes: F(ROOTM, T("SHOW VARIABLES LIKE 'event_scheduler';"), T('SHOW EVENTS\\G')),
          explica: 'Els esdeveniments els executa un fil del servidor, el planificador. A MySQL 8.0 està engegat per defecte (<code>ON</code>). <code>SHOW EVENTS</code> en mostra el tipus (<code>RECURRING</code> o <code>ONE TIME</code>), l\'horari i l\'estat.' },
        { tipus: 'number',
          enunciat: 'Quants d\'aquests esdeveniments estan actius (<code>ENABLED</code>)?',
          ok: 1, unitat: 'esdeveniments',
          pista: 'Mira la columna Status.',
          explica: '<code>ev_neteja_tasques</code> és actiu i <code>ev_resum_antic</code> està desactivat (<code>DISABLED</code>): existeix, però no s\'executa.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Si <code>event_scheduler</code> valgués <code>OFF</code>, què passaria amb <code>ev_neteja_tasques</code>?',
          ops: ['Existiria, però no s\'executaria mai', 'S\'esborraria automàticament', 'S\'executaria igualment cada dia a les 4.00', 'S\'executaria quan algú es connectés amb el client mysql'],
          pista: 'Qui executa els esdeveniments?',
          explica: 'Sense el planificador no s\'executa cap esdeveniment, encara que estiguin <code>ENABLED</code>. Les execucions que es perden no es recuperen totes: en engegar-lo, cada esdeveniment pendent s\'executa una vegada i continua amb el seu horari.' }
      ] },
    /* 20 */
    { id: 'c20', titol: 'Una sola vegada: AT', icona: '1️⃣', xp: 45, resum: 'Un esdeveniment d\'una execució, que s\'esborra sol.',
      intro: 'Per provar el planificador, una tasca que s\'executa una sola vegada al cap de 30 segons i deixa constància a <code>Registre_Tasques</code>.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'tasques', [TASQUES]); lab.refresca(); },
          enunciat: 'Crea <code>ev_prova_unica</code>, que s\'executi una vegada d\'aquí a 30 segons (<code>AT CURRENT_TIMESTAMP + INTERVAL 30 SECOND</code>) i insereixi a <code>Registre_Tasques</code> una fila amb <code>tasca = \'prova única\'</code> i <code>files = 0</code>. Mira-la amb <code>SHOW EVENTS</code>, fes passar el temps (<code>SELECT SLEEP(40);</code> o el rellotge) i comprova la taula i <code>SHOW EVENTS</code>.',
          comprova(st) {
            const c = fet(st, e => e.tipus === 'event' && e.accio === 'create' && low(e.nom) === 'ev_prova_unica');
            if (!c) return buit('Encara no has creat ev_prova_unica.');
            if (!/\bAT\b/i.test(c.sql) || /\bEVERY\b/i.test(c.sql)) return ko('Ha de ser d\'una sola vegada: ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 30 SECOND.');
            if (ev(st, 'ev_prova_unica')) return buit('L\'esdeveniment encara no s\'ha executat. Fes passar el temps: SELECT SLEEP(40); o el botó del rellotge.');
            if (!tasques(st, 'prova única').length) return ko('No hi ha cap fila «prova única» a Registre_Tasques: revisa el cos de l\'esdeveniment.');
            return true;
          },
          pista: "<code>CREATE EVENT ev_prova_unica ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 30 SECOND DO INSERT INTO Registre_Tasques (tasca, files) VALUES ('prova única', 0);</code>",
          solucio: pre("CREATE EVENT ev_prova_unica\n  ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 30 SECOND\n  DO INSERT INTO Registre_Tasques (tasca, files) VALUES ('prova única', 0);\nSHOW EVENTS;\nSELECT SLEEP(40);\nSELECT * FROM Registre_Tasques;\nSHOW EVENTS;"),
          fes: F(ROOTM, T("CREATE EVENT ev_prova_unica ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 30 SECOND DO INSERT INTO Registre_Tasques (tasca, files) VALUES ('prova única', 0);"), T('SHOW EVENTS;'), T('SELECT SLEEP(40);'), T('SELECT * FROM Registre_Tasques;'), T('SHOW EVENTS;')),
          explica: 'Un esdeveniment <code>AT</code> s\'executa una vegada i, per defecte (<code>ON COMPLETION NOT PRESERVE</code>), s\'esborra sol: per això ja no surt a <code>SHOW EVENTS</code>. La columna <code>moment</code> és l\'hora del servidor en què s\'ha executat.' }
      ] },
    /* 21 */
    { id: 'c21', titol: 'ON COMPLETION PRESERVE', icona: '📌', xp: 50, resum: 'Conservar un esdeveniment AT per tornar-lo a fer servir.',
      intro: 'Un recordatori puntual que volem conservar per reprogramar-lo quan calgui, sense haver d\'escriure\'l de nou.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'tasques', [TASQUES]); lab.refresca(); },
          enunciat: '1) Crea <code>ev_recordatori</code>: d\'aquí a 1 hora, una sola vegada, insereix <code>(\'recordatori\', 0)</code> a <code>Registre_Tasques</code>, i que es conservi en acabar. 2) Fes passar més d\'una hora (rellotge) i mira l\'estat amb <code>information_schema.events</code>. 3) Torna\'l a programar amb <code>ALTER EVENT</code> per d\'aquí a 10 minuts i activa\'l. 4) Fes passar el temps.',
          comprova(st) {
            const c = fet(st, e => e.tipus === 'event' && e.accio === 'create' && low(e.nom) === 'ev_recordatori');
            if (!c) return buit('Encara no has creat ev_recordatori.');
            const E2 = ev(st, 'ev_recordatori');
            if (!E2) return ko('L\'esdeveniment ha desaparegut: cal ON COMPLETION PRESERVE perquè es conservi.');
            if (!E2.preserve) return ko('Ha de tenir ON COMPLETION PRESERVE.');
            if (E2.tipus !== 'ONE TIME') return ko('Ha de ser un esdeveniment AT (d\'una sola vegada).');
            const n = tasques(st, 'recordatori').length;
            if (!n) return buit('Encara no s\'ha executat. Fes passar més d\'una hora amb el rellotge.');
            if (!fet(st, e => e.tipus === 'event' && e.accio === 'alter' && low(e.nom) === 'ev_recordatori')) return buit('S\'ha executat i ara està DISABLED. Reprograma\'l amb ALTER EVENT ev_recordatori ON SCHEDULE AT … ENABLE.');
            if (n < 2) return buit('Ja l\'has reprogramat. Fes passar el temps perquè s\'executi una altra vegada.');
            return true;
          },
          pista: "<code>CREATE EVENT ev_recordatori ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 1 HOUR ON COMPLETION PRESERVE DO …;</code> i després <code>ALTER EVENT ev_recordatori ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 10 MINUTE ENABLE;</code>",
          solucio: pre("CREATE EVENT ev_recordatori\n  ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 1 HOUR\n  ON COMPLETION PRESERVE\n  DO INSERT INTO Registre_Tasques (tasca, files) VALUES ('recordatori', 0);\n-- (rellotge: +1 dia)\nSELECT event_name, status, last_executed FROM information_schema.events\nWHERE event_name = 'ev_recordatori';            -- DISABLED\nALTER EVENT ev_recordatori\n  ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 10 MINUTE ENABLE;\n-- (rellotge: +1 hora)"),
          fes: F(WB("CREATE EVENT ev_recordatori\n  ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 1 HOUR\n  ON COMPLETION PRESERVE\n  DO INSERT INTO Registre_Tasques (tasca, files) VALUES ('recordatori', 0);"), REL(D), WB("SELECT event_name, status, last_executed FROM information_schema.events WHERE event_name = 'ev_recordatori';"), WB('ALTER EVENT ev_recordatori ON SCHEDULE AT CURRENT_TIMESTAMP + INTERVAL 10 MINUTE ENABLE;'), REL(H)),
          explica: 'Amb <code>PRESERVE</code>, un esdeveniment <code>AT</code> no desapareix: queda <code>DISABLED</code> després d\'executar-se. Amb <code>ALTER EVENT … ON SCHEDULE AT … ENABLE</code> es reprograma sense tornar a escriure el cos.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Crees un esdeveniment <code>AT \'2020-01-01 00:00:00\'</code> sense <code>ON COMPLETION</code>. Què passa?',
          ops: ['Es crea i s\'esborra de seguida, amb la nota 1588', 'Dona l\'error 1543 i no es crea', 'S\'executa immediatament una vegada i després queda DISABLED', 'S\'executarà l\'1 de gener del 2027'],
          pista: 'El moment ja ha passat i NOT PRESERVE és el valor per defecte.',
          explica: 'Nota 1588: <i>Event execution time is in the past and ON COMPLETION NOT PRESERVE is set. The event was dropped immediately after creation.</i> Amb <code>PRESERVE</code> es crearia <code>DISABLED</code> (nota 1544).' }
      ] },
    /* 22 */
    { id: 'c22', titol: 'Cada nit a les 3', icona: '🌙', xp: 50, resum: 'EVERY 1 DAY amb STARTS: el dia i l\'hora de les execucions.',
      intro: 'Cada nit, a les 3.00, volem deixar apuntat quantes estades hi ha en curs (reserves en <code>check_in</code>), per veure\'n l\'evolució.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'tasques', [TASQUES]); lab.refresca(); },
          enunciat: 'Crea <code>ev_ocupacio_nit</code>: cada dia a partir de demà a les 3.00 (<code>STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 3 HOUR</code>), insereix a <code>Registre_Tasques</code> la tasca <code>ocupació</code> amb el nombre de reserves en <code>check_in</code> a <code>files</code>. Després fes avançar el rellotge uns quants dies i mira els registres.',
          comprova(st) {
            const e = exigeixE(st, 'ev_ocupacio_nit'); if (e) return e;
            const E2 = ev(st, 'ev_ocupacio_nit'), f = X()._esd.fmt;
            if (E2.tipus !== 'RECURRING' || E2.every.n !== 1 || E2.every.unitat !== 'DAY') return ko('Ha de ser EVERY 1 DAY.');
            if (f(E2.starts).slice(11) !== '03:00:00') return ko('Ha de començar a les 3.00 (STARTS … + INTERVAL 3 HOUR); ara comença ' + f(E2.starts) + '.');
            if (E2.starts <= E2.creat || E2.starts > E2.creat + 2 * D) return ko('La primera execució ha de ser demà a les 3.00.');
            const r = prova(st, ["SELECT COUNT(*) FROM Registre_Tasques WHERE tasca = 'ocupació'", avança(3 * D), "SELECT COUNT(*), MAX(files) FROM Registre_Tasques WHERE tasca = 'ocupació'"], ([a, , b]) => {
              if (+fila(b)[0] !== +fila(a)[0] + 3) return ko('En tres dies s\'hauria d\'executar 3 vegades i ha afegit ' + (fila(b)[0] - fila(a)[0]) + ' files «ocupació».');
              if (fila(b)[1] === null) return ko('La columna files ha de tenir el nombre de reserves en check_in.');
              return true;
            });
            if (r !== true) return r;
            if (!tasques(st, 'ocupació').length) return buit('L\'esdeveniment és correcte. Fes avançar el rellotge per veure com s\'executa.');
            return true;
          },
          pista: "<code>CREATE EVENT ev_ocupacio_nit ON SCHEDULE EVERY 1 DAY STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 3 HOUR DO INSERT INTO Registre_Tasques (tasca, files) SELECT 'ocupació', COUNT(*) FROM Reserves WHERE estat = 'check_in';</code>",
          solucio: pre("CREATE EVENT ev_ocupacio_nit\n  ON SCHEDULE EVERY 1 DAY\n  STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 3 HOUR\n  DO INSERT INTO Registre_Tasques (tasca, files)\n     SELECT 'ocupació', COUNT(*) FROM Reserves WHERE estat = 'check_in';\n-- (rellotge: +1 dia, +1 dia…)\nSELECT * FROM Registre_Tasques WHERE tasca = 'ocupació';"),
          fes: F(WB("CREATE EVENT ev_ocupacio_nit\n  ON SCHEDULE EVERY 1 DAY\n  STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 3 HOUR\n  DO INSERT INTO Registre_Tasques (tasca, files)\n     SELECT 'ocupació', COUNT(*) FROM Reserves WHERE estat = 'check_in';"), REL(2 * D), WB("SELECT * FROM Registre_Tasques WHERE tasca = 'ocupació';")),
          explica: '<code>STARTS</code> fixa la primera execució i, amb ella, l\'hora de totes les següents (cada dia a les 3.00). Sense <code>STARTS</code>, l\'esdeveniment començaria en el moment de crear-lo, a l\'hora que fos. Fixa\'t en la columna <code>moment</code>: sempre les 3.00.' }
      ] },
    /* 23 */
    { id: 'c23', titol: 'Del principi al final', icona: '🏁', xp: 55, resum: 'EVERY amb STARTS i ENDS.',
      intro: 'Demà al matí hi ha una campanya de vendes de les 9.00 a les 12.00: cada hora cal apuntar quantes reserves pendents hi ha. Després, la tasca ha de desaparèixer sola.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'tasques', [TASQUES]); lab.refresca(); },
          enunciat: 'Crea <code>ev_campanya</code>: cada hora des de demà a les 9.00 fins a demà a les 12.00 (totes dues incloses), insereix la tasca <code>campanya</code> amb el nombre de reserves <code>pendent</code>. Fes passar el rellotge fins passat el migdia de demà i comprova que s\'ha executat 4 vegades i ja no existeix.',
          comprova(st) {
            const c = fet(st, e => e.tipus === 'event' && e.accio === 'create' && low(e.nom) === 'ev_campanya');
            if (!c) return buit('Encara no has creat ev_campanya.');
            const E2 = ev(st, 'ev_campanya'), f = X()._esd.fmt;
            if (E2) {
              if (E2.tipus !== 'RECURRING' || E2.every.n !== 1 || E2.every.unitat !== 'HOUR') return ko('Ha de ser EVERY 1 HOUR.');
              if (E2.ends === null) return ko('Falta ENDS: si no, s\'executaria cada hora per sempre.');
              if (f(E2.starts).slice(11) !== '09:00:00' || E2.ends - E2.starts !== 3 * H) return ko('Ha de començar a les 9.00 (' + f(E2.starts) + ') i acabar a les 12.00 del mateix dia (' + f(E2.ends) + ').');
              return prova(st, ["SELECT COUNT(*) FROM Registre_Tasques WHERE tasca = 'campanya'", avança(2 * D), "SELECT COUNT(*) FROM Registre_Tasques WHERE tasca = 'campanya'", (c2, st2) => ({ existeix: !!ev(st2, 'ev_campanya') })], ([a, , b, x]) => {
                if (+fila(b)[0] - +fila(a)[0] !== 4) return ko('Hauria de fer 4 execucions (9, 10, 11 i 12 h) i en fa ' + (fila(b)[0] - fila(a)[0]) + '.');
                if (x.existeix) return ko('En acabar l\'horari s\'hauria d\'esborrar sol (ON COMPLETION NOT PRESERVE, el valor per defecte).');
                return buit('L\'esdeveniment és correcte. Fes passar el rellotge fins passat el migdia de demà.');
              });
            }
            const n = tasques(st, 'campanya').length;
            if (n !== 4) return ko('L\'esdeveniment ja no existeix, però s\'ha executat ' + n + ' vegades en lloc de 4. Torna\'l a crear.');
            return true;
          },
          pista: '<code>ON SCHEDULE EVERY 1 HOUR STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 9 HOUR ENDS CURDATE() + INTERVAL 1 DAY + INTERVAL 12 HOUR</code>',
          solucio: pre("CREATE EVENT ev_campanya\n  ON SCHEDULE EVERY 1 HOUR\n  STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 9 HOUR\n  ENDS   CURDATE() + INTERVAL 1 DAY + INTERVAL 12 HOUR\n  DO INSERT INTO Registre_Tasques (tasca, files)\n     SELECT 'campanya', COUNT(*) FROM Reserves WHERE estat = 'pendent';\n-- (rellotge: +1 dia, +1 dia)\nSELECT * FROM Registre_Tasques WHERE tasca = 'campanya';\nSHOW EVENTS;"),
          fes: F(WB("CREATE EVENT ev_campanya\n  ON SCHEDULE EVERY 1 HOUR\n  STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 9 HOUR\n  ENDS   CURDATE() + INTERVAL 1 DAY + INTERVAL 12 HOUR\n  DO INSERT INTO Registre_Tasques (tasca, files)\n     SELECT 'campanya', COUNT(*) FROM Reserves WHERE estat = 'pendent';"), REL(2 * D), WB("SELECT * FROM Registre_Tasques WHERE tasca = 'campanya';")),
          explica: 'Si l\'última execució cau just a <code>ENDS</code>, també es fa: 9, 10, 11 i 12. Quan s\'acaba l\'horari, un esdeveniment <code>NOT PRESERVE</code> s\'esborra; amb <code>PRESERVE</code> quedaria <code>DISABLED</code>.' }
      ] },
    /* 24 */
    { id: 'c24', titol: 'Modificar esdeveniments', icona: '🛠', xp: 55, resum: 'information_schema.EVENTS, ALTER EVENT (DISABLE, RENAME TO, ON SCHEDULE, COMMENT) i DROP EVENT.',
      intro: 'Una tasca de proves s\'executa cada 5 minuts i omple <code>Registre_Tasques</code>. Cal aturar-la, canviar-la i documentar-la.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c24', [TASQUES, "CREATE EVENT IF NOT EXISTS ev_cada_5min ON SCHEDULE EVERY 5 MINUTE DO INSERT INTO Registre_Tasques (tasca, files) VALUES ('cada 5 min', 0)"]); lab.refresca(); },
          enunciat: '1) Mira a <code>information_schema.events</code> quan s\'ha executat <code>ev_cada_5min</code> per última vegada (<code>last_executed</code>). 2) Desactiva\'l. 3) Canvia-li el nom a <code>ev_cada_10min</code> i fes que s\'executi cada 10 minuts. 4) Posa-li el comentari <code>Comprovació periòdica</code>. Ha de quedar desactivat. 5) Esborra (si existeix) un esdeveniment <code>ev_vell</code> sense que doni error.',
          comprova(st) {
            if (!consulta(st, /information_schema\s*\.\s*events/i, x => /last_executed/i.test(x.sql))) return buit('Mira primer last_executed a information_schema.events.');
            if (ev(st, 'ev_cada_5min')) return buit('Encara existeix ev_cada_5min: desactiva\'l i canvia-li el nom amb ALTER EVENT … RENAME TO ev_cada_10min.');
            const E2 = ev(st, 'ev_cada_10min');
            if (!E2) return ko('No existeix ev_cada_10min. Si l\'has esborrat, torna\'l a crear.');
            if (!E2.every || E2.every.n !== 10 || E2.every.unitat !== 'MINUTE') return ko('ev_cada_10min s\'ha d\'executar cada 10 minuts (ON SCHEDULE EVERY 10 MINUTE).');
            if (E2.status !== 'DISABLED') return ko('Ha de quedar desactivat (DISABLE).');
            if (E2.comment !== 'Comprovació periòdica') return ko('Posa-li el comentari «Comprovació periòdica».');
            if (!sqlFet(st, /^\s*DROP\s+EVENT\s+IF\s+EXISTS\s+ev_vell\b/i, x => !x.err)) return buit('Falta l\'últim pas: DROP EVENT IF EXISTS ev_vell;');
            return true;
          },
          pista: "<code>ALTER EVENT ev_cada_5min DISABLE;</code> · <code>ALTER EVENT ev_cada_5min RENAME TO ev_cada_10min;</code> · <code>ALTER EVENT ev_cada_10min ON SCHEDULE EVERY 10 MINUTE COMMENT 'Comprovació periòdica';</code> · <code>DROP EVENT IF EXISTS ev_vell;</code>",
          solucio: pre("SELECT event_name, status, last_executed FROM information_schema.events\nWHERE event_schema = 'cadena';\nALTER EVENT ev_cada_5min DISABLE;\nALTER EVENT ev_cada_5min RENAME TO ev_cada_10min;\nALTER EVENT ev_cada_10min ON SCHEDULE EVERY 10 MINUTE COMMENT 'Comprovació periòdica';\nDROP EVENT IF EXISTS ev_vell;"),
          fes: F(ROOTM, T("SELECT event_name, status, last_executed FROM information_schema.events WHERE event_schema = 'cadena';"), T('ALTER EVENT ev_cada_5min DISABLE;'), T('ALTER EVENT ev_cada_5min RENAME TO ev_cada_10min;'), T("ALTER EVENT ev_cada_10min ON SCHEDULE EVERY 10 MINUTE COMMENT 'Comprovació periòdica';"), T('DROP EVENT IF EXISTS ev_vell;')),
          explica: 'A diferència dels triggers i les rutines, un esdeveniment es pot canviar sencer amb <code>ALTER EVENT</code>: l\'horari, l\'estat, el nom, el comentari i fins i tot el cos (<code>DO …</code>). Canviar l\'horari no el torna a activar: segueix <code>DISABLED</code> fins que algú faci <code>ENABLE</code>.' }
      ] },

    /* ===================== Bloc 5 · Esdeveniments que treballen ===================== */
    /* 25 */
    { id: 'c25', titol: 'Una taula de resum', icona: '📊', xp: 60, resum: 'Un esdeveniment que crida un procediment: una vista materialitzada.',
      intro: 'L\'informe d\'ocupació és lent si es calcula cada vegada. Farem una taula de resum que es recalcula sola cada hora.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: 'Crea la taula <code>Resum_Ocupacio (codi_hotel INT PRIMARY KEY, hotel VARCHAR(100), reserves_actives INT, actualitzat DATETIME)</code>, el procediment <code>refresca_resum_ocupacio()</code> que la buidi i la torni a omplir (per a cada hotel, el nombre de reserves <code>confirmada</code> o <code>check_in</code> i <code>NOW()</code>) i l\'esdeveniment <code>ev_refresca_resum</code> que el cridi cada hora, començant ara.',
          comprova(st) {
            if (!db0(st).taules.Resum_Ocupacio) return buit('Encara no existeix la taula Resum_Ocupacio.');
            const e = exigeixP(st, 'refresca_resum_ocupacio', []); if (e) return e;
            const e2 = exigeixE(st, 'ev_refresca_resum'); if (e2) return e2;
            const E2 = ev(st, 'ev_refresca_resum');
            if (!E2.every || E2.every.n !== 1 || E2.every.unitat !== 'HOUR') return ko('L\'esdeveniment s\'ha d\'executar cada hora (EVERY 1 HOUR).');
            if (!/^\s*CALL\s+refresca_resum_ocupacio\b/i.test(E2.cos)) return ko('El cos de l\'esdeveniment només ha de cridar el procediment: DO CALL refresca_resum_ocupacio();');
            const esp = "SELECT h.codi_hotel, COUNT(r.codi_reserva) FROM Hotels h LEFT JOIN Reserves r ON r.codi_hotel = h.codi_hotel AND r.estat IN ('confirmada', 'check_in') GROUP BY h.codi_hotel ORDER BY h.codi_hotel";
            const ok = rs => rs.map(x => x.join(':')).join(',');
            const r0 = files(st, 'SELECT codi_hotel, reserves_actives FROM Resum_Ocupacio ORDER BY codi_hotel');
            if (ok(r0) !== ok(files(st, esp))) return ko('La taula Resum_Ocupacio no té els valors d\'ara: ' + (r0.length ? 'revisa el procediment' : 'és buida. Si l\'esdeveniment comença ara, s\'hauria d\'haver executat en crear-lo (STARTS CURRENT_TIMESTAMP)') + '.');
            return prova(st, ["UPDATE Reserves SET estat = 'confirmada' WHERE codi_reserva = 5352", avança(H), 'SELECT reserves_actives, actualitzat FROM Resum_Ocupacio WHERE codi_hotel = 2', 'SELECT NOW()'], r => {
              const esp2 = files(st, "SELECT COUNT(*) FROM Reserves WHERE codi_hotel = 2 AND estat IN ('confirmada', 'check_in')")[0][0];
              if (+fila(r[2])[0] !== +esp2) return ko('Una hora després d\'un canvi a les reserves, el resum s\'hauria d\'haver recalculat (l\'hotel 2 havia de passar a ' + esp2 + ').');
              return true;
            });
          },
          pista: 'Al procediment: <code>DELETE FROM Resum_Ocupacio;</code> i <code>INSERT INTO Resum_Ocupacio SELECT h.codi_hotel, h.nom, COUNT(r.codi_reserva), NOW() FROM Hotels h LEFT JOIN Reserves r ON … GROUP BY h.codi_hotel, h.nom;</code>. L\'esdeveniment: <code>EVERY 1 HOUR STARTS CURRENT_TIMESTAMP DO CALL refresca_resum_ocupacio();</code>',
          solucio: pre("CREATE TABLE Resum_Ocupacio (\n  codi_hotel INT PRIMARY KEY,\n  hotel VARCHAR(100),\n  reserves_actives INT,\n  actualitzat DATETIME\n);\n" + DL("CREATE PROCEDURE refresca_resum_ocupacio()\nBEGIN\n  DELETE FROM Resum_Ocupacio;\n  INSERT INTO Resum_Ocupacio\n  SELECT h.codi_hotel, h.nom, COUNT(r.codi_reserva), NOW()\n  FROM Hotels h\n  LEFT JOIN Reserves r ON r.codi_hotel = h.codi_hotel\n                      AND r.estat IN ('confirmada', 'check_in')\n  GROUP BY h.codi_hotel, h.nom;\nEND") + "\nCREATE EVENT ev_refresca_resum\n  ON SCHEDULE EVERY 1 HOUR\n  STARTS CURRENT_TIMESTAMP\n  DO CALL refresca_resum_ocupacio();\n\nSELECT * FROM Resum_Ocupacio ORDER BY reserves_actives DESC LIMIT 3;"),
          fes: F(WB("CREATE TABLE Resum_Ocupacio (\n  codi_hotel INT PRIMARY KEY,\n  hotel VARCHAR(100),\n  reserves_actives INT,\n  actualitzat DATETIME\n);\n" + DL("CREATE PROCEDURE refresca_resum_ocupacio()\nBEGIN\n  DELETE FROM Resum_Ocupacio;\n  INSERT INTO Resum_Ocupacio\n  SELECT h.codi_hotel, h.nom, COUNT(r.codi_reserva), NOW()\n  FROM Hotels h\n  LEFT JOIN Reserves r ON r.codi_hotel = h.codi_hotel\n                      AND r.estat IN ('confirmada', 'check_in')\n  GROUP BY h.codi_hotel, h.nom;\nEND") + "\nCREATE EVENT ev_refresca_resum\n  ON SCHEDULE EVERY 1 HOUR\n  STARTS CURRENT_TIMESTAMP\n  DO CALL refresca_resum_ocupacio();")),
          explica: 'Com que <code>STARTS</code> és ara, la primera execució es fa en crear-lo i la taula ja té dades. Els informes llegeixen <code>Resum_Ocupacio</code>, que és instantani, sabent que pot tenir fins a una hora de retard (per això hi ha <code>actualitzat</code>). La feina és en un procediment: també es pot executar a mà.' }
      ] },
    /* 26 */
    { id: 'c26', titol: 'Caducar les pendents', icona: '⌛', xp: 60, resum: 'Una tasca de manteniment nocturna que deixa rastre amb ROW_COUNT().',
      intro: 'Les reserves que segueixen <code>pendent</code> quan ja ha passat la data d\'entrada s\'han de cancel·lar. Ho farà una tasca cada nit.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'tasques', [TASQUES]); lab.refresca(); },
          enunciat: 'Crea <code>ev_caduca_pendents</code>: cada dia a les 3.00 a partir de demà, posa <code>estat = \'cancelada\'</code> a les reserves <code>pendent</code> amb <code>data_entrada</code> anterior a avui (<code>CURDATE()</code>) i insereix a <code>Registre_Tasques</code> la tasca <code>caduca pendents</code> amb el nombre de reserves cancel·lades (<code>ROW_COUNT()</code>).',
          comprova(st) {
            const e = exigeixE(st, 'ev_caduca_pendents'); if (e) return e;
            const E2 = ev(st, 'ev_caduca_pendents'), f = X()._esd.fmt;
            if (!E2.every || E2.every.n !== 1 || E2.every.unitat !== 'DAY' || f(E2.starts).slice(11) !== '03:00:00') return ko('Ha de ser EVERY 1 DAY a les 3.00 (STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 3 HOUR).');
            if (!/\bROW_COUNT\s*\(\s*\)/i.test(E2.cos)) return ko('Apunta quantes n\'ha cancel·lat amb ROW_COUNT() just després de l\'UPDATE.');
            const pendents = () => "SELECT COUNT(*) FROM Reserves WHERE estat = 'pendent' AND data_entrada < CURDATE()";
            // es fa córrer fins a la primera execució i fins a la següent; es comparen amb el que hi havia per cancel·lar
            const t1 = E2.seguent; if (t1 === null) return ko('L\'esdeveniment no té cap execució pendent: revisa l\'horari.');
            return prova(st, [(c, s) => ({ n: X()._esd.fins(s, t1 - 1000) }), "SELECT COUNT(*) FROM Reserves WHERE estat = 'pendent' AND data_entrada < DATE(NOW() + INTERVAL 1 SECOND)", "SELECT COUNT(*) FROM Registre_Tasques WHERE tasca = 'caduca pendents'", avança(2000), "SELECT files FROM Registre_Tasques WHERE tasca = 'caduca pendents' ORDER BY id DESC LIMIT 1", pendents(), "SELECT COUNT(*) FROM Registre_Tasques WHERE tasca = 'caduca pendents'"], r => {
              const esp = +fila(r[1])[0];
              if (+fila(r[6])[0] !== +fila(r[2])[0] + 1) return ko('A les 3.00 de demà l\'esdeveniment s\'hauria d\'executar i deixar una fila «caduca pendents».');
              if (+fila(r[5])[0] !== 0) return ko('Després d\'executar-se, no hauria de quedar cap reserva pendent amb la data d\'entrada passada.');
              if (+fila(r[4])[0] !== esp) return ko('Havia de cancel·lar ' + esp + ' reserves i la fila de Registre_Tasques en diu ' + vs(fila(r[4])[0]) + '. ROW_COUNT() ha d\'anar just després de l\'UPDATE.');
              return true;
            });
          },
          pista: 'El cos és un bloc: <code>BEGIN UPDATE Reserves SET estat = \'cancelada\' WHERE estat = \'pendent\' AND data_entrada &lt; CURDATE(); INSERT INTO Registre_Tasques (tasca, files) VALUES (\'caduca pendents\', ROW_COUNT()); END</code> (amb DELIMITER).',
          solucio: pre(DL("CREATE EVENT ev_caduca_pendents\n  ON SCHEDULE EVERY 1 DAY\n  STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 3 HOUR\n  COMMENT 'Cancel·la les reserves pendents amb l''entrada passada'\n  DO\n  BEGIN\n    UPDATE Reserves SET estat = 'cancelada'\n    WHERE estat = 'pendent' AND data_entrada < CURDATE();\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('caduca pendents', ROW_COUNT());\n  END")),
          fes: F(WB(DL("CREATE EVENT ev_caduca_pendents\n  ON SCHEDULE EVERY 1 DAY\n  STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 3 HOUR\n  COMMENT 'Cancel·la les reserves pendents amb l''entrada passada'\n  DO\n  BEGIN\n    UPDATE Reserves SET estat = 'cancelada'\n    WHERE estat = 'pendent' AND data_entrada < CURDATE();\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('caduca pendents', ROW_COUNT());\n  END"))),
          explica: 'Dins de l\'esdeveniment, <code>CURDATE()</code> és la data en què s\'executa. La reserva RES-2026-003096 (entrada el 3 de desembre) es cancel·larà la matinada del 4. Si una tasca no deixa rastre, ningú no sap si s\'ha fet.' }
      ] },
    /* 27 */
    { id: 'c27', titol: 'Purgar registres antics', icona: '🧽', xp: 60, resum: 'EVERY 1 MONTH i el primer dia de cada mes.',
      intro: '<code>Registre_Tasques</code> creix cada dia. Una vegada al mes cal esborrar-ne les files de fa més de 30 dies.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'tasques', [TASQUES]); lab.refresca(); },
          enunciat: 'Crea <code>ev_purga_tasques</code>: el dia 1 de cada mes a les 4.00, començant el mes que ve, esborra les files de <code>Registre_Tasques</code> amb <code>moment</code> de fa més de 30 dies (<code>NOW() - INTERVAL 30 DAY</code>) i deixa una fila <code>purga</code> amb quantes n\'ha esborrat.',
          comprova(st) {
            const e = exigeixE(st, 'ev_purga_tasques'); if (e) return e;
            const E2 = ev(st, 'ev_purga_tasques'), f = X()._esd.fmt;
            if (!E2.every || E2.every.n !== 1 || E2.every.unitat !== 'MONTH') return ko('Ha de ser EVERY 1 MONTH.');
            if (f(E2.starts).slice(8) !== '01 04:00:00') return ko('Ha de començar el dia 1 a les 4.00 i ara comença ' + f(E2.starts) + '. Pots fer servir DATE_FORMAT(CURDATE() + INTERVAL 1 MONTH, \'%Y-%m-01\') + INTERVAL 4 HOUR.');
            if (E2.starts <= E2.creat || E2.starts > E2.creat + 32 * D) return ko('Ha de començar l\'1 del mes que ve.');
            const t1 = E2.seguent;
            return prova(st, ["INSERT INTO Registre_Tasques (tasca, files, moment) VALUES ('antiga', 0, '2020-01-01 00:00:00'), ('antiga', 0, '2020-02-01 00:00:00')", (c, s) => ({ n: X()._esd.fins(s, t1 - 1000) }), "INSERT INTO Registre_Tasques (tasca, files, moment) VALUES ('recent', 0, NOW() - INTERVAL 2 DAY)", "SELECT COUNT(*) FROM Registre_Tasques WHERE moment < NOW() + INTERVAL 2 SECOND - INTERVAL 30 DAY", avança(2000), "SELECT files FROM Registre_Tasques WHERE tasca = 'purga' ORDER BY id DESC LIMIT 1", "SELECT COUNT(*) FROM Registre_Tasques WHERE tasca IN ('antiga', 'recent')"], r => {
              if (!fila(r[5])) return ko('L\'1 a les 4.00 s\'hauria d\'executar i deixar una fila «purga».');
              if (+fila(r[5])[0] !== +fila(r[3])[0]) return ko('Havia d\'esborrar ' + fila(r[3])[0] + ' files antigues i la fila «purga» en diu ' + fila(r[5])[0] + '.');
              if (+fila(r[6])[0] !== 1) return ko('Han de desaparèixer les files de fa més de 30 dies i quedar les recents.');
              return true;
            });
          },
          pista: "<code>STARTS DATE_FORMAT(CURDATE() + INTERVAL 1 MONTH, '%Y-%m-01') + INTERVAL 4 HOUR</code>; al cos, <code>DELETE … WHERE moment &lt; NOW() - INTERVAL 30 DAY;</code> i l'<code>INSERT</code> amb <code>ROW_COUNT()</code>.",
          solucio: pre(DL("CREATE EVENT ev_purga_tasques\n  ON SCHEDULE EVERY 1 MONTH\n  STARTS DATE_FORMAT(CURDATE() + INTERVAL 1 MONTH, '%Y-%m-01') + INTERVAL 4 HOUR\n  DO\n  BEGIN\n    DELETE FROM Registre_Tasques WHERE moment < NOW() - INTERVAL 30 DAY;\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('purga', ROW_COUNT());\n  END")),
          fes: F(WB(DL("CREATE EVENT ev_purga_tasques\n  ON SCHEDULE EVERY 1 MONTH\n  STARTS DATE_FORMAT(CURDATE() + INTERVAL 1 MONTH, '%Y-%m-01') + INTERVAL 4 HOUR\n  DO\n  BEGIN\n    DELETE FROM Registre_Tasques WHERE moment < NOW() - INTERVAL 30 DAY;\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('purga', ROW_COUNT());\n  END"))),
          explica: 'Amb <code>EVERY 1 MONTH</code>, MySQL suma mesos de calendari a <code>STARTS</code>: sempre el dia 1. (Si comencés el 31, als mesos curts passaria a l\'últim dia del mes.) La pròpia fila «purga» és recent, i no s\'esborrarà fins d\'aquí a dos mesos.' }
      ] },
    /* 28 */
    { id: 'c28', titol: 'Un esdeveniment amb cursor', icona: '📬', xp: 65, resum: 'L\'esdeveniment crida cada dia el procediment del cursor de recordatoris.',
      intro: 'El procediment <code>recordatoris</code> (activitat 15) ja sap enviar els recordatoris d\'un dia. Ara ha de passar cada matí sense que ningú el cridi.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c28', [TASQUES, T_AVISOS, SI(P_AVISA), SI(S_RECORDATORIS)]); lab.refresca(); },
          enunciat: 'Crea <code>ev_recordatoris</code>: cada dia a les 9.00 a partir de demà, crida <code>recordatoris(CURDATE(), @n)</code> i insereix a <code>Registre_Tasques</code> la tasca <code>recordatoris</code> amb el valor de <code>@n</code>. Fes córrer el rellotge una setmana i mira <code>Avisos</code>.',
          comprova(st) {
            const e = exigeixE(st, 'ev_recordatoris'); if (e) return e;
            const E2 = ev(st, 'ev_recordatoris'), f = X()._esd.fmt;
            if (!E2.every || E2.every.n !== 1 || E2.every.unitat !== 'DAY' || f(E2.starts).slice(11) !== '09:00:00') return ko('Ha de ser EVERY 1 DAY a les 9.00.');
            if (!/\bCALL\s+recordatoris\s*\(/i.test(E2.cos)) return ko('L\'esdeveniment ha de cridar el procediment recordatoris.');
            const t1 = E2.seguent, d1 = f(t1).slice(0, 10);
            const esp = [0, 1, 2].map(k => +val(st, "SELECT COUNT(*) FROM Reserves WHERE estat = 'confirmada' AND data_entrada = '" + d1 + "' + INTERVAL " + (k + 2) + ' DAY'));
            return prova(st, ['SELECT COUNT(*) FROM Avisos', (c, s) => ({ n: X()._esd.fins(s, t1 + 2 * D + 1000) }), 'SELECT COUNT(*) FROM Avisos', "SELECT files FROM Registre_Tasques WHERE tasca = 'recordatoris' ORDER BY id DESC LIMIT 3"], r => {
              const nou = +fila(r[2])[0] - +fila(r[0])[0], tot = esp.reduce((a, b) => a + b, 0);
              if (nou !== tot) return ko('En tres dies havia de desar ' + tot + ' avisos (' + esp.join(' + ') + ') i n\'ha desat ' + nou + '.');
              const reg = r[3].rows.map(x => +x[0]).reverse();
              if (reg.join(',') !== esp.join(',')) return ko('Les files «recordatoris» haurien de dir ' + esp.join(', ') + ' i diuen ' + reg.join(', ') + '.');
              return true;
            });
          },
          pista: 'El cos, amb DELIMITER: <code>BEGIN CALL recordatoris(CURDATE(), @n); INSERT INTO Registre_Tasques (tasca, files) VALUES (\'recordatoris\', @n); END</code>',
          solucio: pre(DL("CREATE EVENT ev_recordatoris\n  ON SCHEDULE EVERY 1 DAY\n  STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 9 HOUR\n  DO\n  BEGIN\n    CALL recordatoris(CURDATE(), @n);\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('recordatoris', @n);\n  END") + '\n-- (rellotge: +1 setmana)\nSELECT * FROM Avisos;'),
          fes: F(WB(DL("CREATE EVENT ev_recordatoris\n  ON SCHEDULE EVERY 1 DAY\n  STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 9 HOUR\n  DO\n  BEGIN\n    CALL recordatoris(CURDATE(), @n);\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('recordatoris', @n);\n  END")), REL(7 * D), WB('SELECT * FROM Avisos;')),
          explica: 'Cada execució d\'un esdeveniment té la seva pròpia sessió: <code>@n</code> és una variable d\'aquella sessió, no de la teva. La feina és al procediment (que també es pot cridar a mà) i l\'esdeveniment només decideix quan.' }
      ] },

    /* ===================== Bloc 6 · Esdeveniments robustos ===================== */
    /* 29 */
    { id: 'c29', titol: 'Errors que ningú no veu', icona: '🔦', xp: 65, resum: 'performance_schema.error_log i ALTER EVENT … DO.',
      intro: 'L\'informe diari no apareix mai a <code>Registre_Tasques</code>. L\'esdeveniment existeix i està actiu… però quan falla no hi ha ningú connectat per veure l\'error.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c29', [TASQUES, "CREATE EVENT IF NOT EXISTS ev_informe_diari ON SCHEDULE EVERY 1 DAY STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 6 HOUR DO INSERT INTO Registre_Tasques (tasca, files) SELECT 'informe diari', COUNT(*) FROM Reserves WHERE estat_reserva = 'confirmada'"]); lab.refresca(); },
          enunciat: 'Fes passar el rellotge fins que l\'esdeveniment s\'hagi executat (demà a les 6.00). Busca l\'error a <code>performance_schema.error_log</code>, corregeix el cos de <code>ev_informe_diari</code> amb <code>ALTER EVENT … DO</code> i fes passar un altre dia per comprovar que ara funciona.',
          comprova(st) {
            if (!consulta(st, /performance_schema\s*\.\s*error_log/i)) return buit('Consulta primer performance_schema.error_log per trobar l\'error.');
            const e = exigeixE(st, 'ev_informe_diari'); if (e) return ko('No esborris l\'esdeveniment: corregeix-lo amb ALTER EVENT ev_informe_diari DO …');
            const E2 = ev(st, 'ev_informe_diari');
            if (/estat_reserva/i.test(E2.cos)) return buit('Encara té la columna estat_reserva, que no existeix. Corregeix el cos amb ALTER EVENT ev_informe_diari DO …');
            const r = prova(st, ["SELECT COUNT(*) FROM Registre_Tasques WHERE tasca = 'informe diari'", avança(D + 1000), "SELECT COUNT(*), MAX(files) FROM Registre_Tasques WHERE tasca = 'informe diari'", "SELECT COUNT(*) FROM Reserves WHERE estat = 'confirmada'"], r0 => {
              if (+fila(r0[2])[0] !== +fila(r0[0])[0] + 1) return ko('En un dia s\'hauria d\'executar i deixar una fila «informe diari». Mira si ha tornat a fallar a error_log.');
              if (+fila(r0[2])[1] !== +fila(r0[3])[0] && +fila(r0[2])[1] < 1) return ko('La fila «informe diari» ha de tenir el nombre de reserves confirmades.');
              return true;
            });
            if (r !== true) return r;
            if (!tasques(st, 'informe diari').length) return buit('Ja està corregit. Fes passar un dia per veure\'l funcionar.');
            return true;
          },
          pista: "<code>SELECT LOGGED, PRIO, DATA FROM performance_schema.error_log WHERE DATA LIKE 'Event Scheduler%' ORDER BY LOGGED DESC;</code> La columna correcta és <code>estat</code>.",
          solucio: pre("-- (rellotge: +1 dia)\nSELECT LOGGED, PRIO, ERROR_CODE, DATA\nFROM performance_schema.error_log\nWHERE DATA LIKE 'Event Scheduler%'\nORDER BY LOGGED DESC;\nALTER EVENT ev_informe_diari\n  DO INSERT INTO Registre_Tasques (tasca, files)\n     SELECT 'informe diari', COUNT(*) FROM Reserves WHERE estat = 'confirmada';\n-- (rellotge: +1 dia)"),
          fes: F(REL(D + H), WB("SELECT LOGGED, PRIO, ERROR_CODE, DATA\nFROM performance_schema.error_log\nWHERE DATA LIKE 'Event Scheduler%'\nORDER BY LOGGED DESC;"), WB("ALTER EVENT ev_informe_diari\n  DO INSERT INTO Registre_Tasques (tasca, files)\n     SELECT 'informe diari', COUNT(*) FROM Reserves WHERE estat = 'confirmada';"), REL(D)),
          explica: 'Els errors dels esdeveniments van al registre d\'errors del servidor (a MySQL 8 també es poden consultar amb <code>performance_schema.error_log</code>): <i>Event Scheduler: [root@%][cadena.ev_informe_diari] Unknown column…</i>. L\'esdeveniment no es desactiva: tornaria a fallar cada dia. Un esdeveniment, a diferència d\'un trigger o d\'una rutina, es pot corregir amb <code>ALTER EVENT … DO</code>.' }
      ] },
    /* 30 */
    { id: 'c30', titol: 'Deixar rastre també dels errors', icona: '🧾', xp: 70, resum: 'Un handler dins de l\'esdeveniment que anota l\'error a una taula.',
      intro: 'Cada 12 hores es desa un històric dels preus dels serveis. La taula <code>Historic_Preus</code> té clau primària (servei, data): la segona execució del dia fallarà, i volem que quedi apuntat a <code>Registre_Tasques</code>, no només al registre del servidor.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c30', [TASQUES, 'CREATE TABLE IF NOT EXISTS Historic_Preus (codi_servei INT, data DATE, preu DECIMAL(8,2), PRIMARY KEY (codi_servei, data))']); lab.refresca(); },
          enunciat: 'Crea <code>ev_historic_preus</code>: cada 12 hores a partir de demà a les 0.00, copia <code>codi_servei</code>, <code>CURDATE()</code> i <code>preu</code> de tots els serveis a <code>Historic_Preus</code> i apunta <code>(\'historic preus\', ROW_COUNT())</code>. Amb un <code>EXIT HANDLER FOR SQLEXCEPTION</code> que, si falla, apunti a <code>Registre_Tasques</code> la tasca <code>ERROR historic: </code> seguida del missatge (<code>GET DIAGNOSTICS</code>) i <code>files = -1</code>.',
          comprova(st) {
            const e = exigeixE(st, 'ev_historic_preus'); if (e) return e;
            const E2 = ev(st, 'ev_historic_preus'), f = X()._esd.fmt;
            if (!E2.every || E2.every.n !== 12 || E2.every.unitat !== 'HOUR' || f(E2.starts).slice(11) !== '00:00:00') return ko('Ha de ser EVERY 12 HOUR, començant demà a les 0.00 (STARTS CURDATE() + INTERVAL 1 DAY).');
            if (!/\bHANDLER\s+FOR\s+SQLEXCEPTION\b/i.test(E2.cos) || !/\bGET\s+(CURRENT\s+)?DIAGNOSTICS\b/i.test(E2.cos)) return ko('Falta l\'EXIT HANDLER FOR SQLEXCEPTION amb GET DIAGNOSTICS.');
            const t1 = E2.seguent;
            return prova(st, ["SELECT COUNT(*) FROM Serveis", (c, s) => ({ n: X()._esd.fins(s, t1 + D + 1000) }), "SELECT files FROM Registre_Tasques WHERE tasca = 'historic preus' ORDER BY id DESC LIMIT 2", "SELECT tasca, files FROM Registre_Tasques WHERE tasca LIKE 'ERROR historic:%' ORDER BY id DESC LIMIT 1"], r => {
              const ns = +fila(r[0])[0];
              if (r[2].rows.length !== 2 || r[2].rows.some(x => +x[0] !== ns)) return ko('Les execucions de mitjanit haurien de copiar els ' + ns + ' serveis i apuntar-ho (historic preus, ' + ns + ').');
              const er = fila(r[3]);
              if (!er) return ko('L\'execució de les 12.00 falla (clau duplicada): el handler l\'hauria d\'apuntar com a «ERROR historic: …».');
              if (!/^ERROR historic: Duplicate entry/.test(er[0]) || +er[1] !== -1) return ko('La fila de l\'error ha de ser «ERROR historic: Duplicate entry …» amb files = -1, i és «' + er[0] + '», ' + er[1] + '.');
              return true;
            });
          },
          pista: 'Declara <code>v_msg VARCHAR(255)</code> al bloc principal (no dins del handler: un DECLARE abans del GET DIAGNOSTICS buidaria l\'àrea de diagnòstic). Al handler: <code>GET DIAGNOSTICS CONDITION 1 v_msg = MESSAGE_TEXT;</code> i l\'<code>INSERT</code>.',
          solucio: pre(DL("CREATE EVENT ev_historic_preus\n  ON SCHEDULE EVERY 12 HOUR\n  STARTS CURDATE() + INTERVAL 1 DAY\n  DO\n  BEGIN\n    DECLARE v_msg VARCHAR(255);\n    DECLARE EXIT HANDLER FOR SQLEXCEPTION\n    BEGIN\n      GET DIAGNOSTICS CONDITION 1 v_msg = MESSAGE_TEXT;\n      INSERT INTO Registre_Tasques (tasca, files) VALUES (CONCAT('ERROR historic: ', v_msg), -1);\n    END;\n    INSERT INTO Historic_Preus (codi_servei, data, preu)\n    SELECT codi_servei, CURDATE(), preu FROM Serveis;\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('historic preus', ROW_COUNT());\n  END")),
          fes: F(WB(DL("CREATE EVENT ev_historic_preus\n  ON SCHEDULE EVERY 12 HOUR\n  STARTS CURDATE() + INTERVAL 1 DAY\n  DO\n  BEGIN\n    DECLARE v_msg VARCHAR(255);\n    DECLARE EXIT HANDLER FOR SQLEXCEPTION\n    BEGIN\n      GET DIAGNOSTICS CONDITION 1 v_msg = MESSAGE_TEXT;\n      INSERT INTO Registre_Tasques (tasca, files) VALUES (CONCAT('ERROR historic: ', v_msg), -1);\n    END;\n    INSERT INTO Historic_Preus (codi_servei, data, preu)\n    SELECT codi_servei, CURDATE(), preu FROM Serveis;\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('historic preus', ROW_COUNT());\n  END"))),
          explica: 'Ara l\'error queda en una taula que es pot consultar amb un SELECT qualsevol, i no només al registre del servidor. Fixa\'t que el handler s\'empassa l\'error: si vols que també surti a <code>error_log</code>, hi pots afegir un <code>RESIGNAL</code> al final. (I el disseny correcte seria executar-lo cada 24 hores, o fer servir <code>INSERT IGNORE</code>.)' }
      ] },
    /* 31 */
    { id: 'c31', titol: 'El planificador aturat', icona: '🛑', xp: 70, resum: 'LAST_EXECUTED, event_scheduler i SET GLOBAL.',
      intro: 'Després d\'una actualització del servidor, l\'informe horari no es fa. L\'esdeveniment és <code>ENABLED</code> i no hi ha cap error al registre.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c31', [TASQUES, 'SET GLOBAL event_scheduler = OFF', "CREATE EVENT IF NOT EXISTS ev_informe_hores ON SCHEDULE EVERY 1 HOUR STARTS CURRENT_TIMESTAMP + INTERVAL 10 MINUTE DO INSERT INTO Registre_Tasques (tasca, files) SELECT 'informe hores', COUNT(*) FROM Reserves WHERE estat = 'check_in'"]); lab.refresca(); },
          enunciat: 'Fes passar un parell d\'hores. Comprova <code>last_executed</code> de <code>ev_informe_hores</code> a <code>information_schema.events</code> i la variable <code>event_scheduler</code>. Engega el planificador (<code>SET GLOBAL</code>) i comprova que l\'esdeveniment torna a funcionar.',
          comprova(st) {
            if (!consulta(st, /information_schema\s*\.\s*events/i, x => /last_executed/i.test(x.sql))) return buit('Mira primer last_executed a information_schema.events.');
            if (!sqlFet(st, /event_scheduler/i, x => !x.err && /^\s*(SHOW|SELECT)\b/i.test(x.sql))) return buit('Comprova també el valor de la variable event_scheduler.');
            if (!X()._esd.actiu(st)) return buit('El planificador encara està aturat: SET GLOBAL event_scheduler = ON;');
            const E2 = ev(st, 'ev_informe_hores');
            if (!E2) return ko('No esborris ev_informe_hores.');
            if (E2.darrera === null) return buit('Ja està engegat. Fes passar el temps (o mira-ho ara: en engegar-lo, el que s\'havia d\'executar s\'executa una vegada).');
            return true;
          },
          pista: "<code>SELECT event_name, status, last_executed FROM information_schema.events WHERE event_schema = 'cadena';</code> · <code>SHOW VARIABLES LIKE 'event_scheduler';</code> · <code>SET GLOBAL event_scheduler = ON;</code>",
          solucio: pre("-- (rellotge: +1 hora, +1 hora)\nSELECT event_name, status, last_executed\nFROM information_schema.events WHERE event_schema = 'cadena';   -- NULL\nSHOW VARIABLES LIKE 'event_scheduler';                            -- OFF\nSET GLOBAL event_scheduler = ON;\nSELECT event_name, last_executed\nFROM information_schema.events WHERE event_name = 'ev_informe_hores';"),
          fes: F(REL(2 * H), ROOTM, T("SELECT event_name, status, last_executed FROM information_schema.events WHERE event_schema = 'cadena';"), T("SHOW VARIABLES LIKE 'event_scheduler';"), T('SET GLOBAL event_scheduler = ON;'), T("SELECT event_name, last_executed FROM information_schema.events WHERE event_name = 'ev_informe_hores';")),
          explica: 'Si <code>LAST_EXECUTED</code> segueix a NULL quan ja hauria d\'haver-se executat, el primer que cal mirar és el planificador. Al servidor real, per fer-ho permanent cal posar <code>event_scheduler = ON</code> al fitxer de configuració; si no, tornaria a quedar aturat en reiniciar.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Un usuari normal (sense privilegis d\'administració) prova <code>SET GLOBAL event_scheduler = ON</code>. Què passa?',
          ops: ['Error 1227: cal SUPER o SYSTEM_VARIABLES_ADMIN', 'Funciona, però només per a la seva sessió', 'Error 1229: s\'ha de fer amb SET GLOBAL', 'Funciona per a tothom, però només fins que es desconnecti'],
          pista: 'És una variable global del servidor.',
          explica: 'Canviar una variable global és cosa d\'administradors. L\'error 1229 és el que surt si oblides el <code>GLOBAL</code> (<code>SET event_scheduler = ON</code>).' }
      ] },
    /* 32 */
    { id: 'c32', titol: 'Permisos i DEFINER', icona: '🔐', xp: 70, resum: 'El privilegi EVENT i els permisos del DEFINER en executar-se.',
      intro: 'L\'usuari <code>tasques</code> (contrasenya <code>tasques</code>) s\'encarrega de les tasques programades. Té <code>SELECT</code> i <code>EVENT</code> sobre <code>cadena</code>.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c32', [TASQUES, "CREATE USER IF NOT EXISTS 'tasques'@'%' IDENTIFIED BY 'tasques'", "GRANT SELECT, EVENT ON cadena.* TO 'tasques'@'%'"]); lab.refresca(); },
          enunciat: '1) Connecta\'t com a <code>tasques</code> (<code>mysql -u tasques -p cadena</code>) i crea <code>ev_comptatge</code>: cada hora, començant ara, insereix <code>(\'comptatge\', nombre de reserves)</code> a <code>Registre_Tasques</code>. 2) Surt, entra com a <code>root</code> i mira a <code>performance_schema.error_log</code> per què falla. 3) Dona a <code>tasques</code> el permís que li falta, <b>només sobre la taula <code>Registre_Tasques</code></b>, i fes passar una hora.',
          comprova(st) {
            const e = exigeixE(st, 'ev_comptatge'); if (e) return e;
            const E2 = ev(st, 'ev_comptatge');
            if (E2.definer.u !== 'tasques') return ko('L\'esdeveniment l\'ha de crear l\'usuari tasques (ara el DEFINER és ' + E2.definer.u + ').');
            if (!consulta(st, /performance_schema\s*\.\s*error_log/i)) return buit('Com a root, mira a performance_schema.error_log per què falla.');
            const U = st.users.tasques, g = (U && U.grants || []).find(x => !x.tipus && low(x.db) === 'cadena' && low(x.obj) === 'registre_tasques');
            if (!g || !g.privs.includes('INSERT')) return buit('Dona-li INSERT només sobre la taula: GRANT INSERT ON cadena.Registre_Tasques TO \'tasques\'@\'%\';');
            if ((U.grants || []).some(x => !x.tipus && x.obj === '*' && (x.privs.includes('INSERT') || x.privs.includes('ALL')))) return ko('No li donis INSERT sobre tota la base de dades: només sobre Registre_Tasques.');
            return prova(st, ["SELECT COUNT(*) FROM Registre_Tasques WHERE tasca = 'comptatge'", avança(H + 1000), "SELECT COUNT(*) FROM Registre_Tasques WHERE tasca = 'comptatge'"], ([a, , b]) => +fila(b)[0] === +fila(a)[0] + 1 ? true : ko('Amb el permís, l\'esdeveniment hauria d\'afegir una fila «comptatge» cada hora.'));
          },
          pista: "Com a tasques: <code>CREATE EVENT ev_comptatge ON SCHEDULE EVERY 1 HOUR DO INSERT INTO Registre_Tasques (tasca, files) SELECT 'comptatge', COUNT(*) FROM Reserves;</code> Com a root: <code>GRANT INSERT ON cadena.Registre_Tasques TO 'tasques'@'%';</code>",
          solucio: pre("mysql -u tasques -p cadena\nCREATE EVENT ev_comptatge ON SCHEDULE EVERY 1 HOUR\n  DO INSERT INTO Registre_Tasques (tasca, files)\n     SELECT 'comptatge', COUNT(*) FROM Reserves;\nexit\nmysql -u root -p cadena\nSELECT LOGGED, DATA FROM performance_schema.error_log ORDER BY LOGGED DESC LIMIT 3;\n-- Event Scheduler: [tasques@%][cadena.ev_comptatge] INSERT command denied to user 'tasques'@'%' for table 'Registre_Tasques'\nGRANT INSERT ON cadena.Registre_Tasques TO 'tasques'@'%';\n-- (rellotge: +1 hora)"),
          fes: F({ term: 'mysql -u tasques -p cadena', pw: 'tasques', fora: true }, T("CREATE EVENT ev_comptatge ON SCHEDULE EVERY 1 HOUR DO INSERT INTO Registre_Tasques (tasca, files) SELECT 'comptatge', COUNT(*) FROM Reserves;"), SURT, ROOTM, T('SELECT LOGGED, DATA FROM performance_schema.error_log ORDER BY LOGGED DESC LIMIT 3;'), T("GRANT INSERT ON cadena.Registre_Tasques TO 'tasques'@'%';"), REL(H + 1000)),
          explica: 'Per crear l\'esdeveniment n\'hi ha prou amb el privilegi <code>EVENT</code>, però quan s\'executa ho fa amb els permisos del seu <code>DEFINER</code>. Si al DEFINER li falta un permís (o l\'usuari desapareix), l\'esdeveniment falla cada vegada, en silenci.' }
      ] },
    /* 33 */
    { id: 'c33', titol: 'Còpies amb --events', icona: '💾', xp: 70, resum: 'mysqldump només desa els esdeveniments si s\'hi afegeix --events.',
      intro: 'Abans de migrar el servidor cal una còpia de l\'estructura amb els esdeveniments, per comprovar que es poden restaurar en una altra base de dades.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c19', [TASQUES, "CREATE EVENT IF NOT EXISTS ev_neteja_tasques ON SCHEDULE EVERY 1 DAY STARTS CURDATE() + INTERVAL 1 DAY + INTERVAL 4 HOUR COMMENT 'Esborra els registres de fa més de 30 dies' DO DELETE FROM Registre_Tasques WHERE moment < NOW() - INTERVAL 30 DAY", 'CREATE EVENT IF NOT EXISTS ev_resum_antic ON SCHEDULE EVERY 1 HOUR DISABLE DO SELECT 1']); lab.refresca(); },
          enunciat: 'Des del terminal (fora del client mysql): 1) fes <code>mysqldump</code> de l\'estructura de <code>cadena</code> (sense dades) amb els esdeveniments al fitxer <code>estructura.sql</code>; 2) crea la base de dades <code>proves_ev</code>; 3) restaura-hi el fitxer; 4) comprova amb <code>SHOW EVENTS FROM proves_ev</code> que hi són.',
          comprova(st) {
            const f = Object.keys(st.client.fs).find(p => /\/estructura\.sql$/.test(p));
            if (!f) return buit('Encara no hi ha cap fitxer estructura.sql.');
            const t = st.client.fs[f].text || '';
            if (!/EVENT `ev_neteja_tasques`/.test(t)) return ko('El fitxer no té els esdeveniments: cal l\'opció --events.');
            if (/INSERT INTO `Reserves`/.test(t)) return ko('Només cal l\'estructura: afegeix --no-data.');
            const d = X().resolDb(st, 'proves_ev');
            if (!d) return buit('Ara crea la base de dades proves_ev.');
            if (!X()._esd.troba(d, 'ev_neteja_tasques')) return buit('Restaura el fitxer a proves_ev: mysql -u root -p proves_ev &lt; estructura.sql');
            if (!sqlFet(st, /^\s*SHOW\s+EVENTS\s+(FROM|IN)\s+proves_ev\b/i, x => !x.err) && !sqlFet(st, /^\s*SHOW\s+EVENTS\b/i, x => !x.err && x.dbUs === 'proves_ev')) return buit('Comprova-ho amb SHOW EVENTS FROM proves_ev;');
            return true;
          },
          pista: '<code>mysqldump -u root -p --no-data --events cadena &gt; estructura.sql</code> · <code>mysql -u root -p -e "CREATE DATABASE proves_ev"</code> · <code>mysql -u root -p proves_ev &lt; estructura.sql</code>',
          solucio: pre('mysqldump -u root -p --no-data --events cadena > estructura.sql\nmysql -u root -p -e "CREATE DATABASE proves_ev"\nmysql -u root -p proves_ev < estructura.sql\nmysql -u root -p -e "SHOW EVENTS FROM proves_ev"'),
          fes: F({ term: 'mysqldump -u root -p --no-data --events cadena > estructura.sql' }, { term: 'mysql -u root -p -e "CREATE DATABASE proves_ev"' }, { term: 'mysql -u root -p proves_ev < estructura.sql' }, { term: 'mysql -u root -p -e "SHOW EVENTS FROM proves_ev"' }),
          explica: 'Sense <code>--events</code>, mysqldump no desa els esdeveniments i la migració els perdria sense avisar. Fixa\'t que els esdeveniments restaurats s\'executaran a <code>proves_ev</code>: en una còpia de proves pot ser convenient desactivar-los (<code>ALTER EVENT … DISABLE</code>).' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Restaures a un servidor nou una còpia feta amb <code>mysqldump --routines</code> però sense <code>--events</code>. Què passa amb les tasques programades?',
          ops: ['No hi són: s\'han de tornar a crear', 'Hi són, però desactivades', 'Hi són i s\'executen, perquè formen part de les rutines', 'Hi són, però amb el DEFINER root'],
          pista: 'Les rutines (procediments i funcions) i els esdeveniments són opcions diferents.',
          explica: '<code>--routines</code> desa procediments i funcions; <code>--events</code>, els esdeveniments; i els triggers van amb les taules (per defecte). Una còpia completa de la lògica necessita les dues opcions.' }
      ] },

    /* ===================== Bloc 7 · Reptes ===================== */
    /* 34 */
    { id: 'c34', titol: 'Tancament diari', icona: '🌃', xp: 110, resum: 'Cursor, procediment per fila, transacció i esdeveniment.',
      intro: 'Cada nit a les 23.00 cal tancar les estades que acaben aquell dia: passar-les a <code>check_out</code> i emetre la factura amb el procediment <code>crea_factura(p_reserva)</code>, que ja existeix.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { prep(st, 'c34', [TASQUES, 'CREATE TABLE IF NOT EXISTS Factures (codi_factura INT AUTO_INCREMENT PRIMARY KEY, codi_reserva INT NOT NULL UNIQUE, numero_factura VARCHAR(20) NOT NULL, data_emissio DATE NOT NULL, import_total DECIMAL(10,2) NOT NULL)', "CREATE PROCEDURE IF NOT EXISTS crea_factura(IN p_reserva INT) BEGIN DECLARE v_seguent INT; SELECT COUNT(*) + 1 INTO v_seguent FROM Factures; INSERT INTO Factures (codi_reserva, numero_factura, data_emissio, import_total) SELECT codi_reserva, CONCAT('F', YEAR(CURDATE()), '/', LPAD(v_seguent, 6, '0')), CURDATE(), import_final FROM Reserves WHERE codi_reserva = p_reserva; END"]); lab.refresca(); },
          enunciat: '1) Crea <code>tanca_estades(IN p_data DATE, OUT p_n INT)</code>: amb un cursor sobre les reserves <code>check_in</code> amb <code>data_sortida &lt;= p_data</code> (per sortida i codi), per a cada una canvia l\'estat a <code>check_out</code> i crida <code>crea_factura</code>; compta-les a <code>p_n</code>; tot en una transacció amb <code>EXIT HANDLER</code> (ROLLBACK i RESIGNAL). 2) Crea <code>ev_tancament</code>: cada dia a les 23.00, començant avui, crida <code>tanca_estades(CURDATE(), @n)</code> i apunta <code>(\'tancament\', @n)</code> a <code>Registre_Tasques</code>.',
          comprova(st) {
            const e = exigeixP(st, 'tanca_estades', ['IN', 'OUT']); if (e) return e;
            const c0 = cosP(st, 'tanca_estades');
            if (!ambCursor(c0)) return ko('tanca_estades ha de recórrer les reserves amb un cursor.');
            if (!/\bCALL\s+crea_factura\b/i.test(c0)) return ko('Per a cada reserva, crida crea_factura.');
            if (!/\bSTART\s+TRANSACTION\b/i.test(c0) || !/\bEXIT\s+HANDLER\b/i.test(c0)) return ko('Fes-ho en una transacció amb un EXIT HANDLER que desfaci (ROLLBACK) i torni l\'error (RESIGNAL).');
            const n = +val(st, "SELECT COUNT(*) FROM Reserves WHERE estat = 'check_in' AND data_sortida <= '2026-12-04'");
            const r = prova(st, ['SELECT COUNT(*) FROM Factures', "CALL tanca_estades('2026-12-04', @n)", "SELECT @n, (SELECT COUNT(*) FROM Factures), (SELECT COUNT(*) FROM Reserves WHERE estat = 'check_in' AND data_sortida <= '2026-12-04')"], rr => {
              if (rr[1].err) return ko('CALL tanca_estades(\'2026-12-04\', @n) falla: ' + msgErr(rr[1].err));
              const [p, nf, queden] = fila(rr[2]);
              if (+p !== n) return ko('Per al 4 de desembre havia de tancar ' + n + ' estades i @n val ' + vs(p) + '.');
              if (+nf !== +fila(rr[0])[0] + n) return ko('Havia de crear ' + n + ' factures.');
              if (+queden) return ko('Encara queden estades en check_in que acaben el 4 de desembre o abans.');
              return true;
            });
            if (r !== true) return r;
            const e2 = exigeixE(st, 'ev_tancament'); if (e2) return e2.buit ? buit('El procediment és correcte. Ara crea l\'esdeveniment ev_tancament.') : e2;
            const E2 = ev(st, 'ev_tancament'), f = X()._esd.fmt;
            if (!E2.every || E2.every.n !== 1 || E2.every.unitat !== 'DAY' || f(E2.starts).slice(11) !== '23:00:00') return ko('L\'esdeveniment ha de ser EVERY 1 DAY a les 23.00 (STARTS CURDATE() + INTERVAL 23 HOUR).');
            if (!/\bCALL\s+tanca_estades\s*\(/i.test(E2.cos)) return ko('L\'esdeveniment ha de cridar tanca_estades.');
            const t1 = E2.seguent;
            return prova(st, [(c, s) => ({ n: X()._esd.fins(s, t1 + 2 * D + 1000) }), "SELECT COUNT(*) FROM Reserves WHERE estat = 'check_in' AND data_sortida <= CURDATE() - INTERVAL 1 DAY", "SELECT COUNT(*) FROM Registre_Tasques WHERE tasca = 'tancament' AND moment >= '" + f(t1) + "'"], rr => {
              if (+fila(rr[1])[0]) return ko('Després de tres nits, no hauria de quedar cap estada en check_in que hagi acabat.');
              if (!fila(rr[2]) || +fila(rr[2])[0] !== 3) return ko('En tres nits s\'hauria d\'executar tres vegades i apuntar-ho a Registre_Tasques (tancament).');
              return true;
            });
          },
          pista: 'Copia l\'estructura de <code>recordatoris</code> (activitat 15): cursor, <code>CONTINUE HANDLER FOR NOT FOUND</code>, <code>EXIT HANDLER FOR SQLEXCEPTION</code>, <code>START TRANSACTION</code>, bucle i <code>COMMIT</code>. L\'esdeveniment, com el de l\'activitat 28.',
          solucio: pre(DL("CREATE PROCEDURE tanca_estades(IN p_data DATE, OUT p_n INT)\nBEGIN\n  DECLARE v_fi BOOLEAN DEFAULT FALSE;\n  DECLARE v_reserva INT;\n  DECLARE c CURSOR FOR\n    SELECT codi_reserva FROM Reserves\n    WHERE estat = 'check_in' AND data_sortida <= p_data\n    ORDER BY data_sortida, codi_reserva;\n  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    ROLLBACK;\n    RESIGNAL;\n  END;\n  SET p_n = 0;\n  START TRANSACTION;\n  OPEN c;\n  bucle: LOOP\n    FETCH c INTO v_reserva;\n    IF v_fi THEN LEAVE bucle; END IF;\n    UPDATE Reserves SET estat = 'check_out' WHERE codi_reserva = v_reserva;\n    CALL crea_factura(v_reserva);\n    SET p_n = p_n + 1;\n  END LOOP bucle;\n  CLOSE c;\n  COMMIT;\nEND") + '\n' + DL("CREATE EVENT ev_tancament\n  ON SCHEDULE EVERY 1 DAY\n  STARTS CURDATE() + INTERVAL 23 HOUR\n  DO\n  BEGIN\n    CALL tanca_estades(CURDATE(), @n);\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('tancament', @n);\n  END")),
          fes: F(WB(DL("CREATE PROCEDURE tanca_estades(IN p_data DATE, OUT p_n INT)\nBEGIN\n  DECLARE v_fi BOOLEAN DEFAULT FALSE;\n  DECLARE v_reserva INT;\n  DECLARE c CURSOR FOR\n    SELECT codi_reserva FROM Reserves\n    WHERE estat = 'check_in' AND data_sortida <= p_data\n    ORDER BY data_sortida, codi_reserva;\n  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;\n  DECLARE EXIT HANDLER FOR SQLEXCEPTION\n  BEGIN\n    ROLLBACK;\n    RESIGNAL;\n  END;\n  SET p_n = 0;\n  START TRANSACTION;\n  OPEN c;\n  bucle: LOOP\n    FETCH c INTO v_reserva;\n    IF v_fi THEN LEAVE bucle; END IF;\n    UPDATE Reserves SET estat = 'check_out' WHERE codi_reserva = v_reserva;\n    CALL crea_factura(v_reserva);\n    SET p_n = p_n + 1;\n  END LOOP bucle;\n  CLOSE c;\n  COMMIT;\nEND") + '\n' + DL("CREATE EVENT ev_tancament\n  ON SCHEDULE EVERY 1 DAY\n  STARTS CURDATE() + INTERVAL 23 HOUR\n  DO\n  BEGIN\n    CALL tanca_estades(CURDATE(), @n);\n    INSERT INTO Registre_Tasques (tasca, files) VALUES ('tancament', @n);\n  END"))),
          explica: 'És el patró de la teoria: el procediment fa la feina (i es pot cridar a mà si cal tancar un dia endarrerit) i l\'esdeveniment decideix quan. Com que tot és una transacció, si una factura falla no es tanca cap estada d\'aquell dia i l\'error queda a <code>error_log</code>.' }
      ] },
    /* 35 */
    { id: 'c35', titol: 'Repte final: el resum setmanal', icona: '🏆', xp: 130, resum: 'Un procediment amb cursor, idempotent, cridat cada dilluns per un esdeveniment.',
      intro: 'Direcció vol, cada dilluns a les 6.00, una taula amb les arribades de la setmana anterior a cada hotel. Si algú torna a executar el càlcul d\'una setmana, no s\'han de duplicar files.',
      lab: LAB,
      passos: [
        { tipus: 'lab',
          enunciat: '1) Crea la taula <code>Resum_Setmanal (setmana DATE, codi_hotel INT, arribades INT, PRIMARY KEY (setmana, codi_hotel))</code>. 2) Crea <code>resum_setmanal(IN p_dilluns DATE)</code>: esborra les files d\'aquella setmana i, amb un cursor sobre <b>tots</b> els hotels (per codi), insereix per a cada un el nombre de reserves no cancel·lades amb <code>data_entrada</code> entre <code>p_dilluns</code> (inclòs) i <code>p_dilluns + 7 dies</code> (exclòs). 3) Crea <code>ev_resum_setmanal</code>: cada setmana, el proper dilluns a les 6.00, crida <code>resum_setmanal</code> amb el dilluns de la setmana anterior.',
          comprova(st) {
            if (!db0(st).taules.Resum_Setmanal) return buit('Encara no existeix la taula Resum_Setmanal.');
            const e = exigeixP(st, 'resum_setmanal', ['IN']); if (e) return e;
            if (!ambCursor(cosP(st, 'resum_setmanal'))) return ko('Recorre els hotels amb un cursor.');
            const esp = d => files(st, "SELECT h.codi_hotel, (SELECT COUNT(*) FROM Reserves r WHERE r.codi_hotel = h.codi_hotel AND r.estat <> 'cancelada' AND r.data_entrada >= '" + d + "' AND r.data_entrada < '" + d + "' + INTERVAL 7 DAY) FROM Hotels h ORDER BY h.codi_hotel").map(x => x.join(':')).join(',');
            const r = prova(st, ["CALL resum_setmanal('2026-11-30')", "CALL resum_setmanal('2026-11-30')", "SELECT codi_hotel, arribades FROM Resum_Setmanal WHERE setmana = '2026-11-30' ORDER BY codi_hotel"], rr => {
              if (rr[0].err) return ko('CALL resum_setmanal(\'2026-11-30\') falla: ' + msgErr(rr[0].err));
              if (rr[1].err) return ko('Cridar-lo dues vegades per a la mateixa setmana dona ' + msgErr(rr[1].err) + '. Esborra primer les files d\'aquella setmana.');
              const t = rr[2].rows.map(x => x.join(':')).join(',');
              if (t !== esp('2026-11-30')) return ko('Per a la setmana del 30 de novembre havia de desar ' + esp('2026-11-30') + ' i ha desat ' + t + '.');
              return true;
            });
            if (r !== true) return r;
            const e2 = exigeixE(st, 'ev_resum_setmanal'); if (e2) return e2.buit ? buit('El procediment és correcte. Ara crea l\'esdeveniment ev_resum_setmanal.') : e2;
            const E2 = ev(st, 'ev_resum_setmanal'), f = X()._esd.fmt;
            if (!E2.every || !((E2.every.n === 1 && E2.every.unitat === 'WEEK') || (E2.every.n === 7 && E2.every.unitat === 'DAY'))) return ko('L\'esdeveniment ha de ser setmanal (EVERY 1 WEEK).');
            if (new Date(E2.starts).getUTCDay() !== 1 || f(E2.starts).slice(11) !== '06:00:00' || E2.starts <= E2.creat || E2.starts > E2.creat + 7 * D) return ko('Ha de començar el proper dilluns a les 6.00 (ara comença ' + f(E2.starts) + '). Pots fer servir CURDATE() + INTERVAL (7 - WEEKDAY(CURDATE())) DAY + INTERVAL 6 HOUR.');
            const t1 = E2.seguent, d1 = f(t1 - 7 * D).slice(0, 10), d2 = f(t1).slice(0, 10);
            return prova(st, [(c, s) => ({ n: X()._esd.fins(s, t1 + 7 * D + 1000) }), "SELECT codi_hotel, arribades FROM Resum_Setmanal WHERE setmana = '" + d1 + "' ORDER BY codi_hotel", "SELECT codi_hotel, arribades FROM Resum_Setmanal WHERE setmana = '" + d2 + "' ORDER BY codi_hotel"], rr => {
              const a = rr[1].rows.map(x => x.join(':')).join(','), b = rr[2].rows.map(x => x.join(':')).join(',');
              if (a !== esp(d1)) return ko('El dilluns ' + d2 + ' a les 6.00 havia de desar la setmana del ' + d1 + ' i no quadra.');
              if (b !== esp(d2)) return ko('Una setmana després havia de desar la setmana del ' + d2 + ' i no quadra.');
              return true;
            });
          },
          pista: 'Al procediment: <code>DELETE FROM Resum_Setmanal WHERE setmana = p_dilluns;</code> abans del bucle. A l\'esdeveniment: <code>EVERY 1 WEEK STARTS CURDATE() + INTERVAL (7 - WEEKDAY(CURDATE())) DAY + INTERVAL 6 HOUR DO CALL resum_setmanal(CURDATE() - INTERVAL 7 DAY);</code>',
          solucio: pre("CREATE TABLE Resum_Setmanal (\n  setmana DATE,\n  codi_hotel INT,\n  arribades INT,\n  PRIMARY KEY (setmana, codi_hotel)\n);\n" + DL("CREATE PROCEDURE resum_setmanal(IN p_dilluns DATE)\nBEGIN\n  DECLARE v_fi BOOLEAN DEFAULT FALSE;\n  DECLARE v_hotel INT;\n  DECLARE c CURSOR FOR SELECT codi_hotel FROM Hotels ORDER BY codi_hotel;\n  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;\n  DELETE FROM Resum_Setmanal WHERE setmana = p_dilluns;\n  OPEN c;\n  bucle: LOOP\n    FETCH c INTO v_hotel;\n    IF v_fi THEN LEAVE bucle; END IF;\n    INSERT INTO Resum_Setmanal (setmana, codi_hotel, arribades)\n    SELECT p_dilluns, v_hotel, COUNT(*) FROM Reserves\n    WHERE codi_hotel = v_hotel AND estat <> 'cancelada'\n      AND data_entrada >= p_dilluns AND data_entrada < p_dilluns + INTERVAL 7 DAY;\n  END LOOP bucle;\n  CLOSE c;\nEND") + "\nCREATE EVENT ev_resum_setmanal\n  ON SCHEDULE EVERY 1 WEEK\n  STARTS CURDATE() + INTERVAL (7 - WEEKDAY(CURDATE())) DAY + INTERVAL 6 HOUR\n  DO CALL resum_setmanal(CURDATE() - INTERVAL 7 DAY);"),
          fes: F(WB("CREATE TABLE Resum_Setmanal (\n  setmana DATE,\n  codi_hotel INT,\n  arribades INT,\n  PRIMARY KEY (setmana, codi_hotel)\n);\n" + DL("CREATE PROCEDURE resum_setmanal(IN p_dilluns DATE)\nBEGIN\n  DECLARE v_fi BOOLEAN DEFAULT FALSE;\n  DECLARE v_hotel INT;\n  DECLARE c CURSOR FOR SELECT codi_hotel FROM Hotels ORDER BY codi_hotel;\n  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_fi = TRUE;\n  DELETE FROM Resum_Setmanal WHERE setmana = p_dilluns;\n  OPEN c;\n  bucle: LOOP\n    FETCH c INTO v_hotel;\n    IF v_fi THEN LEAVE bucle; END IF;\n    INSERT INTO Resum_Setmanal (setmana, codi_hotel, arribades)\n    SELECT p_dilluns, v_hotel, COUNT(*) FROM Reserves\n    WHERE codi_hotel = v_hotel AND estat <> 'cancelada'\n      AND data_entrada >= p_dilluns AND data_entrada < p_dilluns + INTERVAL 7 DAY;\n  END LOOP bucle;\n  CLOSE c;\nEND") + "\nCREATE EVENT ev_resum_setmanal\n  ON SCHEDULE EVERY 1 WEEK\n  STARTS CURDATE() + INTERVAL (7 - WEEKDAY(CURDATE())) DAY + INTERVAL 6 HOUR\n  DO CALL resum_setmanal(CURDATE() - INTERVAL 7 DAY);")),
          explica: 'Una tasca programada ha de ser <i>idempotent</i>: si s\'executa dues vegades per al mateix període (un reinici, una execució manual), el resultat ha de ser el mateix. L\'<code>INSERT … SELECT COUNT(*)</code> dins del bucle sempre insereix una fila per hotel, també amb 0 arribades. I sí: tot el procediment es podria fer amb un sol <code>INSERT … SELECT … GROUP BY</code>.' }
      ] }
  ];

  const sèrie = ids => s => [ids.filter(x => s.fet(x)).length, ids.length];
  const rang = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => 'c' + (a + k));
  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primer FETCH', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'deu', ab: '10', nom: 'Deu voltes', desc: 'Completa 10 activitats', p: s => [s.n, 10] },
    { id: 'vint', ab: '20', nom: 'Vint execucions', desc: 'Completa 20 activitats', p: s => [s.n, 20] },
    { id: 'totes', ab: '35', nom: 'Mestre/a del temps', desc: 'Completa les 35 activitats', p: s => [s.n, 35] },
    { id: 'cursors', ab: '👉', nom: 'Fila a fila', desc: 'Completa el bloc 1: primers cursors (1 a 6)', p: sèrie(rang(1, 6)) },
    { id: 'parany', ab: '🕳', nom: 'Parany desactivat', desc: 'Completa el bloc 2: el NOT FOUND compartit i altres trampes (7 a 11)', p: sèrie(rang(7, 11)) },
    { id: 'complexos', ab: '🪆', nom: 'Cursors dins de cursors', desc: 'Completa el bloc 3: cursors complexos i alternatives de conjunt (12 a 18)', p: sèrie(rang(12, 18)) },
    { id: 'esdeveniments', ab: '⏰', nom: 'Rellotge en marxa', desc: 'Completa el bloc 4: primers esdeveniments (19 a 24)', p: sèrie(rang(19, 24)) },
    { id: 'treball', ab: '🛎', nom: 'Feina automàtica', desc: 'Completa el bloc 5: esdeveniments que treballen (25 a 28)', p: sèrie(rang(25, 28)) },
    { id: 'robustos', ab: '🔦', nom: 'A prova d\'errors', desc: 'Completa el bloc 6: esdeveniments robustos (29 a 33)', p: sèrie(rang(29, 33)) },
    { id: 'conjunts', ab: '⚖', nom: 'Pensa en conjunts', desc: 'Les activitats 16, 17 i 18 (sense cursor) sense cap errada', p: s => [rang(16, 18).filter(x => s.perfecta(x)).length, 3] },
    { id: 'ull', ab: '👁', nom: 'Ull de falcó', desc: '10 activitats sense cap errada', p: s => [s.perfectes, 10] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: '25 activitats sense cap errada', p: s => [s.perfectes, 25] },
    { id: 'repte', ab: '🏆', nom: 'Dilluns a les 6', desc: 'Completa el repte final', p: s => [s.fet('c35') ? 1 : 0, 1] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];

  self.ACTIVITATS = { id: 'u7-ampliacio', titol: 'Tema 7 · Activitats 5 · Ampliació: cursors i esdeveniments', nom: 'Activitats 5 · Cursors i esdeveniments',
    subtitol: 'Trenta-cinc activitats, de més fàcil a més difícil, totes amb laboratori: cursors (OPEN, FETCH, CLOSE, el final amb NOT FOUND i els seus paranys), cursors niuats, amb la fila anterior i dins de funcions, quan és millor una sentència de conjunt, i esdeveniments programats amb un rellotge simulat: AT, EVERY, STARTS, ENDS, ON COMPLETION, ALTER EVENT, el planificador, errors, permisos i còpies (apartat 7.6).', tema: 'Tema 7 · Programació de bases de dades relacionals · Activitats',
    curs: ['u7', 'activitats', 'ampliacio'], A, INSIGNIES, XP_INSIGNIA: 20 };
})();
