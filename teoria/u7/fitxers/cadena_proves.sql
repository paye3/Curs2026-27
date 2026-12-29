-- =====================================================================
--  Tema 7 · Pràctica resolta: proves de cadena_programacio.sql
--  Executa-les amb el client mysql i l'opció --force perquè els casos
--  que han de fallar no aturin l'script:
--      mysql --force -t CadenaHotelera < cadena_proves.sql
--  Les dates de les proves són del 2027: si les executes més tard,
--  canvia-les per dates futures.
-- =====================================================================

USE CadenaHotelera;

-- Situació inicial
SELECT COUNT(*) AS reserves,
       (SELECT COUNT(*) FROM Reserves_Habitacions) AS linies,
       (SELECT COUNT(*) FROM Auditoria) AS auditoria
FROM Reserves;

-- Cas 1 (correcte): suite 511 de l'hotel 18, 7 nits, 2 adults i 1 infant
CALL fer_reserva(1939, 690, '2027-07-10', '2027-07-17', 2, 1, 'web', @codi);
SELECT @codi;
SELECT codi_reserva, codi, codi_hotel, data_entrada, data_sortida, nombre_nits, estat,
       import_habitacions, import_taxes, import_total, import_final
FROM Reserves WHERE codi = @codi;

-- Cas 2 (correcte): estada contigua a una altra (surt un dia i entra el mateix dia)
CALL fer_reserva(1407, 647, '2027-07-08', '2027-07-10', 2, 0, 'telefon', @codi2);
SELECT @codi2;

-- Casos que han de fallar
CALL fer_reserva(1407, 647, '2027-07-01', '2027-07-03', 2, 0, 'web', @codi3);   -- encavalcada
SELECT @codi3;
CALL fer_reserva(1407, 690, '2027-07-15', '2027-07-20', 2, 0, 'web', @c);       -- encavalcada amb el cas 1
CALL fer_reserva(1407, 691, '2027-07-20', '2027-07-15', 2, 0, 'web', @c);       -- dates al revés
CALL fer_reserva(1407, 691, '2026-01-10', '2026-01-15', 2, 0, 'web', @c);       -- dates passades
CALL fer_reserva(1407, 690, '2027-08-01', '2027-08-05', 3, 0, 'web', @c);       -- massa adults
CALL fer_reserva(1407, 690, '2027-08-01', '2027-08-05', 2, 3, 'web', @c);       -- massa persones
CALL fer_reserva(999999, 690, '2027-08-01', '2027-08-05', 2, 0, 'web', @c);     -- client inexistent
CALL fer_reserva(1407, 999999, '2027-08-01', '2027-08-05', 2, 0, 'web', @c);    -- habitació inexistent
CALL fer_reserva(1407, 690, '2027-08-01', '2027-08-05', 2, 0, 'fax', @c);       -- canal desconegut
CALL fer_reserva(7, 690, '2027-08-01', '2027-08-05', 2, 0, 'web', @c);          -- client inactiu

-- Després dels errors: només hi ha d'haver dues reserves noves
SELECT COUNT(*) AS reserves,
       (SELECT COUNT(*) FROM Reserves_Habitacions) AS linies,
       (SELECT COUNT(*) FROM Auditoria) AS auditoria
FROM Reserves;

-- Cancel·lar el cas 1 allibera l'habitació
UPDATE Reserves SET estat = 'cancelada' WHERE codi = @codi;
CALL fer_reserva(1407, 690, '2027-07-12', '2027-07-14', 2, 0, 'directa', @codi4);
SELECT @codi4;

-- Rastre a l'auditoria
SELECT codi_auditoria, operacio, codi_registre,
       valors_anteriors->>'$.estat' AS estat_abans,
       valors_nous->>'$.estat'      AS estat_nou,
       valors_nous->>'$.import_final' AS import_final
FROM Auditoria
ORDER BY codi_auditoria DESC LIMIT 4;

-- Els triggers també protegeixen les modificacions fetes sense el procediment
UPDATE Reserves_Habitacions rh JOIN Reserves r USING (codi_reserva)
SET rh.data_entrada = '2027-07-06'
WHERE r.codi = @codi2;
INSERT INTO Reserves_Habitacions (codi_reserva, codi_habitacio, data_entrada, data_sortida)
VALUES (5800, 647, '2027-07-05', '2027-07-06');
