-- =====================================================================
--  Tema 7 · Pràctica resolta: CadenaHotelera
--  Vista d'ocupació, triggers contra encavalcaments i d'auditoria,
--  funció import_estada i procediment fer_reserva.
--  MySQL 8.0. Executa-ho sobre una còpia de CadenaHotelera:
--      mysql CadenaHotelera < cadena_programacio.sql
--  o, des del client:  SOURCE cadena_programacio.sql
-- =====================================================================

USE CadenaHotelera;

-- Si l'script ja s'havia executat, esborrem els objectes per tornar-los a crear
DROP TRIGGER   IF EXISTS trg_rh_disponibilitat_ins;
DROP TRIGGER   IF EXISTS trg_rh_disponibilitat_upd;
DROP TRIGGER   IF EXISTS trg_reserves_audit_ins;
DROP TRIGGER   IF EXISTS trg_reserves_audit_upd;
DROP PROCEDURE IF EXISTS fer_reserva;
DROP PROCEDURE IF EXISTS comprova_disponibilitat;
DROP FUNCTION  IF EXISTS import_estada;

-- ---------------------------------------------------------------------
-- 7.2 Vista amb l'ocupació per hotel i any
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_ocupacio_hotel AS
SELECT h.codi_hotel,
       h.nom AS hotel,
       h.ciutat,
       YEAR(rh.data_entrada) AS any_estada,
       hab.habitacions,
       COUNT(DISTINCT r.codi_reserva) AS reserves,
       SUM(DATEDIFF(rh.data_sortida, rh.data_entrada)) AS nits_venudes,
       ROUND(100 * SUM(DATEDIFF(rh.data_sortida, rh.data_entrada)) / (hab.habitacions * 365), 1) AS ocupacio_pct
FROM Hotels h
JOIN (SELECT codi_hotel, COUNT(*) AS habitacions FROM Habitacions GROUP BY codi_hotel) AS hab
     ON hab.codi_hotel = h.codi_hotel
JOIN Reserves r ON r.codi_hotel = h.codi_hotel
JOIN Reserves_Habitacions rh ON rh.codi_reserva = r.codi_reserva
WHERE r.estat NOT IN ('cancelada', 'no_show')
GROUP BY h.codi_hotel, h.nom, h.ciutat, YEAR(rh.data_entrada), hab.habitacions;
-- ---------------------------------------------------------------------
-- 7.3 Disponibilitat (procediment comú) i triggers
-- ---------------------------------------------------------------------
DELIMITER //
CREATE PROCEDURE comprova_disponibilitat(
  IN p_habitacio INT, IN p_entrada DATE, IN p_sortida DATE, IN p_reserva INT)
BEGIN
  DECLARE v_conflicte VARCHAR(20);
  DECLARE v_missatge VARCHAR(255);
  IF p_sortida <= p_entrada THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'La data de sortida ha de ser posterior a la d''entrada';
  END IF;
  SELECT r.codi INTO v_conflicte
  FROM Reserves_Habitacions rh
  JOIN Reserves r ON r.codi_reserva = rh.codi_reserva
  WHERE rh.codi_habitacio = p_habitacio
    AND rh.codi_reserva <> p_reserva
    AND r.estat NOT IN ('cancelada', 'no_show')
    AND rh.data_entrada < p_sortida
    AND rh.data_sortida > p_entrada
  LIMIT 1;
  IF v_conflicte IS NOT NULL THEN
    SET v_missatge = CONCAT('Habitació ocupada en aquestes dates (reserva ', v_conflicte, ')');
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_missatge;
  END IF;
END //
CREATE TRIGGER trg_rh_disponibilitat_ins BEFORE INSERT ON Reserves_Habitacions
FOR EACH ROW
BEGIN
  CALL comprova_disponibilitat(NEW.codi_habitacio, NEW.data_entrada, NEW.data_sortida, NEW.codi_reserva);
END //
CREATE TRIGGER trg_rh_disponibilitat_upd BEFORE UPDATE ON Reserves_Habitacions
FOR EACH ROW
BEGIN
  IF NEW.codi_habitacio <> OLD.codi_habitacio
     OR NEW.data_entrada <> OLD.data_entrada
     OR NEW.data_sortida <> OLD.data_sortida THEN
    CALL comprova_disponibilitat(NEW.codi_habitacio, NEW.data_entrada, NEW.data_sortida, NEW.codi_reserva);
  END IF;
END //
-- Auditoria de Reserves
CREATE TRIGGER trg_reserves_audit_ins AFTER INSERT ON Reserves
FOR EACH ROW
BEGIN
  INSERT INTO Auditoria (taula, operacio, codi_registre, valors_nous, usuari)
  VALUES ('Reserves', 'INSERT', NEW.codi_reserva,
          JSON_OBJECT('codi', NEW.codi, 'codi_client', NEW.codi_client,
                      'data_entrada', NEW.data_entrada, 'data_sortida', NEW.data_sortida,
                      'estat', NEW.estat, 'import_final', NEW.import_final),
          USER());
END //
CREATE TRIGGER trg_reserves_audit_upd AFTER UPDATE ON Reserves
FOR EACH ROW
BEGIN
  IF NOT (OLD.estat <=> NEW.estat)
     OR NOT (OLD.data_entrada <=> NEW.data_entrada)
     OR NOT (OLD.data_sortida <=> NEW.data_sortida)
     OR NOT (OLD.import_final <=> NEW.import_final) THEN
    INSERT INTO Auditoria (taula, operacio, codi_registre, valors_anteriors, valors_nous, usuari)
    VALUES ('Reserves', 'UPDATE', NEW.codi_reserva,
            JSON_OBJECT('estat', OLD.estat, 'data_entrada', OLD.data_entrada,
                        'data_sortida', OLD.data_sortida, 'import_final', OLD.import_final),
            JSON_OBJECT('estat', NEW.estat, 'data_entrada', NEW.data_entrada,
                        'data_sortida', NEW.data_sortida, 'import_final', NEW.import_final),
            USER());
  END IF;
END //
-- ---------------------------------------------------------------------
-- 7.5 Funció: import de l'allotjament d'una estada
-- ---------------------------------------------------------------------
CREATE FUNCTION import_estada(p_habitacio INT, p_entrada DATE, p_sortida DATE)
RETURNS DECIMAL(10,2)
READS SQL DATA
BEGIN
  DECLARE v_preu DECIMAL(8,2);
  DECLARE v_nits INT DEFAULT DATEDIFF(p_sortida, p_entrada);
  DECLARE v_import DECIMAL(10,2);
  SELECT preu_base INTO v_preu FROM Habitacions WHERE codi_habitacio = p_habitacio;
  IF v_preu IS NULL OR v_nits <= 0 THEN
    RETURN NULL;
  END IF;
  SET v_import = v_preu * v_nits;
  IF v_nits >= 7 THEN
    SET v_import = v_import * 0.90;
  END IF;
  RETURN ROUND(v_import, 2);
END //
-- ---------------------------------------------------------------------
-- 7.4 Procediment: fer una reserva amb validacions i transacció
-- ---------------------------------------------------------------------
CREATE PROCEDURE fer_reserva(
  IN  p_client     INT,
  IN  p_habitacio  INT,
  IN  p_entrada    DATE,
  IN  p_sortida    DATE,
  IN  p_adults     INT,
  IN  p_nens       INT,
  IN  p_canal      VARCHAR(20),
  OUT p_codi       VARCHAR(20))
BEGIN
  DECLARE v_hotel INT;
  DECLARE v_categoria INT;
  DECLARE v_cap_adults INT;
  DECLARE v_cap_nens INT;
  DECLARE v_estat_hab VARCHAR(20);
  DECLARE v_estat_client VARCHAR(20);
  DECLARE v_nits INT;
  DECLARE v_import DECIMAL(10,2);
  DECLARE v_taxa DECIMAL(5,2);
  DECLARE v_seguent INT;
  DECLARE v_reserva INT;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    SET p_codi = NULL;
    RESIGNAL;
  END;

  SET p_codi = NULL;
  SET v_nits = DATEDIFF(p_sortida, p_entrada);
  IF p_entrada IS NULL OR p_sortida IS NULL OR v_nits <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Dates incorrectes';
  END IF;
  IF p_entrada < CURDATE() THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No es poden fer reserves en dates passades';
  END IF;
  IF p_canal IS NULL OR p_canal NOT IN ('directa', 'web', 'telefon', 'email', 'agencia', 'booking', 'expedia') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Canal de reserva desconegut';
  END IF;

  SELECT estat INTO v_estat_client FROM Clients WHERE codi_client = p_client;
  IF v_estat_client IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El client no existeix';
  ELSEIF v_estat_client <> 'actiu' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El client no està actiu';
  END IF;

  SELECT h.codi_hotel, ho.categoria, h.capacitat_adults, h.capacitat_nens, h.estat
    INTO v_hotel, v_categoria, v_cap_adults, v_cap_nens, v_estat_hab
  FROM Habitacions h JOIN Hotels ho ON ho.codi_hotel = h.codi_hotel
  WHERE h.codi_habitacio = p_habitacio;
  IF v_hotel IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'L''habitació no existeix';
  ELSEIF v_estat_hab = 'fora_servei' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'L''habitació està fora de servei';
  END IF;
  IF p_adults < 1 OR p_adults > v_cap_adults
     OR p_nens < 0 OR p_adults + p_nens > v_cap_adults + v_cap_nens THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El nombre de persones supera la capacitat de l''habitació';
  END IF;

  SET v_import = import_estada(p_habitacio, p_entrada, p_sortida);
  SET v_taxa = CASE
                 WHEN v_categoria >= 5 THEN 4.00
                 WHEN v_categoria = 4 THEN 3.00
                 WHEN v_categoria = 3 THEN 2.00
                 ELSE 1.00
               END;

  START TRANSACTION;
    SELECT COALESCE(MAX(CAST(SUBSTRING(codi, 10) AS UNSIGNED)), 0) + 1 INTO v_seguent
    FROM Reserves
    WHERE codi LIKE CONCAT('RES-', YEAR(CURDATE()), '-%')
    FOR UPDATE;
    SET p_codi = CONCAT('RES-', YEAR(CURDATE()), '-', LPAD(v_seguent, 6, '0'));

    INSERT INTO Reserves (codi_client, codi_hotel, codi, data_entrada, data_sortida,
                          nombre_adults, nombre_nens, nombre_habitacions, estat, canal_reserva,
                          import_habitacions, import_taxes, import_final)
    VALUES (p_client, v_hotel, p_codi, p_entrada, p_sortida,
            p_adults, p_nens, 1, 'confirmada', p_canal,
            v_import, p_adults * v_nits * v_taxa, v_import + p_adults * v_nits * v_taxa);
    SET v_reserva = LAST_INSERT_ID();

    INSERT INTO Reserves_Habitacions (codi_reserva, codi_habitacio, data_entrada, data_sortida, preu_nit)
    VALUES (v_reserva, p_habitacio, p_entrada, p_sortida, ROUND(v_import / v_nits, 2));
  COMMIT;
END //
DELIMITER ;
