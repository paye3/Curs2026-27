/*
 * Catàleg del curs: mòduls, temes (apartats), teoria i activitats.
 *
 * Aquí només es diu QUÈ hi ha. Què està obert ho decideix el professor des de professor.html,
 * en general, per grup o per alumne (es desa al repositori privat). Un element nou surt tancat fins que l'obris.
 *
 * Cada mòdul: { id, titol, desc, apartats: [...] }
 *   id del mòdul: 2-4 lletres minúscules ('bd', 'lm'). Els ids dels temes han de ser únics a tot el curs:
 *   Bases de dades fa servir 'u1'…'u8' i Llenguatge de marques 'lm1', 'lm2'… (lletres i un número).
 * Cada tema: { id, titol, teoria: [...], activitats: [...] }
 * Cada element de teoria o d'activitats:
 *   { id: 'nom-curt', titol: '...', desc: '...', url: 'carpeta/' }
 *   id: minúscules, números i guions; únic dins del seu subapartat. No el canviïs un cop obert.
 *   url: relativa a l'arrel del lloc (per exemple 'hotel-sql/' o 'teoria/u1/index.html').
 *   analisi: (opcional) pàgina del professorat amb el progrés dels alumnes en aquella activitat.
 */
self.CURS = {
  titol: 'Curs 2026-27',
  subtitol: 'Desenvolupament d\'aplicacions web · 1r curs',
  moduls: [
    {
      id: 'bd', titol: 'Bases de dades',
      desc: 'Model entitat-relació i relacional, SQL, normalització, programació de bases de dades i bases de dades no relacionals.',
      apartats: [
        { id: 'u1', titol: 'Introducció a les bases de dades i model entitat-relació', teoria: [], activitats: [] },
        { id: 'u2', titol: 'Model relacional. Transformació del model entitat-relació a relacional', teoria: [], activitats: [] },
        { id: 'u3', titol: 'Llenguatge SQL per a la definició de dades', teoria: [], activitats: [] },
        { id: 'u4', titol: 'Llenguatge SQL per a la manipulació de dades', teoria: [], activitats: [] },
        {
          id: 'u5', titol: 'Llenguatge SQL, consultes i manipulació amb consultes', teoria: [],
          activitats: [
            { id: 'hotel-sql', titol: 'Hotel SQL', desc: '287 consultes SELECT i 62 exercicis de modificació de dades (UPDATE, DELETE, INSERT … SELECT) sobre la base de dades d\'una cadena hotelera, amb pistes, rangs i insígnies.', url: 'hotel-sql/', analisi: 'hotel-sql/professor.html' }
          ]
        },
        {
          id: 'u6', titol: 'Normalització i importació / exportació',
          teoria: [
            { id: 'normalitzar', titol: '1. Per què normalitzar', desc: 'Taules mal dissenyades, redundància i anomalies; relació amb el model E-R.', url: 'teoria/u6/1-per-que-normalitzar.html' },
            { id: 'dependencies', titol: '2. Dependències funcionals', desc: 'Notació, dependències completes, parcials i transitives, claus i com detectar-les amb GROUP BY i HAVING.', url: 'teoria/u6/2-dependencies-funcionals.html' },
            { id: 'formes-normals', titol: '3. Formes normals', desc: '1FN, 2FN, 3FN i FNBC; idea de la 4FN i la 5FN.', url: 'teoria/u6/3-formes-normals.html' },
            { id: 'pas-a-pas', titol: '4. Normalització pas a pas', desc: 'Mètode de treball, una factura normalitzada, descomposició sense pèrdua i desnormalització.', url: 'teoria/u6/4-normalitzacio-pas-a-pas.html' },
            { id: 'exportacio', titol: '5. Exportació de dades', desc: 'Còpia lògica o CSV, MySQL Workbench, mysqldump i SELECT ... INTO OUTFILE.', url: 'teoria/u6/5-exportacio.html' },
            { id: 'importacio', titol: '6. Importació de dades', desc: 'SOURCE, assistent de Workbench, LOAD DATA, problemes típics i importació de JSON amb JSON_TABLE.', url: 'teoria/u6/6-importacio.html' },
            { id: 'cas-practic', titol: '7. Cas pràctic integrador: del CSV a la 3FN', desc: 'Importar, analitzar, normalitzar, repartir les dades i exportar el resultat.', url: 'teoria/u6/7-cas-practic.html' },
            { id: 'repas', titol: '8. Repàs i avaluació', desc: 'Resum de les formes normals, esquemes de consulta ràpida i preguntes de repàs de tot el tema.', url: 'teoria/u6/8-repas-i-avaluacio.html' }
          ],
          activitats: [
            { id: 'normalitzar', titol: 'Activitats 1 · Per què normalitzar', desc: '10 activitats visuals sobre la redundància i les anomalies (apartat 6.1), amb experiència i insígnies.', url: 'activitats/u6/normalitzar/', analisi: 'activitats/u6/normalitzar/professor.html' },
            { id: 'dependencies', titol: 'Activitats 2 · Dependències funcionals', desc: '13 activitats visuals, de dificultat creixent, sobre les dependències funcionals (apartat 6.2), amb experiència i insígnies.', url: 'activitats/u6/dependencies/', analisi: 'activitats/u6/dependencies/professor.html' },
            { id: 'formes-normals', titol: 'Activitats 3 · Formes normals', desc: '20 activitats visuals, de dificultat creixent, sobre la 1FN, la 2FN, la 3FN i la FNBC (apartat 6.3), amb experiència i insígnies.', url: 'activitats/u6/formes-normals/', analisi: 'activitats/u6/formes-normals/professor.html' },
            { id: 'pas-a-pas', titol: 'Activitats 4 · Normalització pas a pas', desc: '20 activitats pràctiques, de dificultat creixent, sobre el mètode de normalització, la descomposició sense pèrdua i la desnormalització (apartat 6.4), amb experiència i insígnies.', url: 'activitats/u6/pas-a-pas/', analisi: 'activitats/u6/pas-a-pas/professor.html' },
            { id: 'exportacio', titol: 'Activitats 5 · Exportació de dades', desc: '15 activitats de dificultat creixent sobre l\'exportació (apartat 6.5), amb un laboratori simulat de Workbench, mysqldump i INTO OUTFILE, experiència i insígnies.', url: 'activitats/u6/exportacio/', analisi: 'activitats/u6/exportacio/professor.html' },
            { id: 'importacio', titol: 'Activitats 6 · Importació de dades', desc: '20 activitats de dificultat creixent sobre la importació (apartat 6.6): scripts i restauracions, l\'assistent de Workbench, LOAD DATA, transformacions, codificacions, claus foranes i JSON, amb el laboratori simulat, experiència i insígnies.', url: 'activitats/u6/importacio/', analisi: 'activitats/u6/importacio/professor.html' },
            { id: 'laboratori-exportacio', titol: 'Laboratori d\'exportació i importació', desc: 'Pràctica lliure amb un terminal, MySQL Workbench i un servidor MySQL simulats al navegador, amb els fitxers d\'exemple per importar. No modifica cap base de dades real.', url: 'activitats/u6/exportacio/laboratori.html' }
          ]
        },
        {
          id: 'u7', titol: 'Programació de bases de dades relacionals',
          teoria: [
            { id: 'per-que', titol: '1. Per què programar dins la base de dades', desc: 'Què va a la base de dades i què a l\'aplicació; vista, trigger, procediment i funció; avantatges i inconvenients.', url: 'teoria/u7/1-per-que-programar.html' },
            { id: 'vistes', titol: '2. Vistes', desc: 'CREATE, ALTER i DROP VIEW; simplificar JOIN, amagar columnes i donar permisos; vistes actualitzables i WITH CHECK OPTION.', url: 'teoria/u7/2-vistes.html' },
            { id: 'triggers', titol: '3. Triggers', desc: 'Esdeveniment, moment i FOR EACH ROW; OLD i NEW; BEFORE i AFTER; DELIMITER; validar amb SIGNAL; auditoria i dades calculades; limitacions.', url: 'teoria/u7/3-triggers.html' },
            { id: 'procediments', titol: '4. Procediments emmagatzemats', desc: 'CALL, paràmetres IN/OUT/INOUT, variables, condicionals i bucles, transaccions i gestió d\'errors amb HANDLER.', url: 'teoria/u7/4-procediments.html' },
            { id: 'funcions', titol: '5. Funcions emmagatzemades', desc: 'CREATE FUNCTION, RETURNS i DETERMINISTIC; funcions pròpies dins de consultes; funció o procediment.', url: 'teoria/u7/5-funcions.html' },
            { id: 'ampliacio', titol: '6. Ampliació: cursors i esdeveniments', desc: 'Recórrer resultats fila a fila amb cursors i programar tasques amb CREATE EVENT.', url: 'teoria/u7/6-ampliacio.html' },
            { id: 'practica', titol: '7. Pràctica resolta: CadenaHotelera', desc: 'Vista d\'ocupació, triggers contra encavalcaments i d\'auditoria, procediment de reserva, funció d\'import, proves i mysqldump --routines.', url: 'teoria/u7/7-practica-resolta.html' },
            { id: 'repas', titol: '8. Repàs', desc: 'Taula comparativa dels objectes programables, errors habituals i exercicis de consolidació.', url: 'teoria/u7/8-repas.html' }
          ],
          activitats: [
            { id: 'vistes', titol: 'Activitats 1 · Vistes', desc: '10 activitats de dificultat creixent sobre les vistes (apartat 7.2): crear-les i consultar-les, noms de columnes, JOIN, ALTER i DROP, vistes trencades, permisos amb GRANT, vistes actualitzables i WITH CHECK OPTION, amb el laboratori simulat, experiència i insígnies.', url: 'activitats/u7/vistes/', analisi: 'activitats/u7/vistes/professor.html' },
            { id: 'triggers', titol: 'Activitats 2 · Triggers', desc: '50 activitats de dificultat creixent sobre els triggers (apartat 7.3), totes al laboratori: crear-los, OLD i NEW, BEFORE i AFTER, DELIMITER, SIGNAL, validacions, dades calculades i auditoria; i, per aprofundir, l\'ordre i les cadenes de triggers, errors i transaccions, casos especials (REPLACE, INSERT … ON DUPLICATE KEY, TRUNCATE, cascades) i historials i còpies amb mysqldump. Amb comprovació automàtica, experiència i insígnies.', url: 'activitats/u7/triggers/', analisi: 'activitats/u7/triggers/professor.html' },
            { id: 'procediments', titol: 'Activitats 3 · Procediments emmagatzemats', desc: '50 activitats de dificultat creixent sobre els procediments emmagatzemats (apartat 7.4), totes al laboratori: CREATE, CALL, ALTER i DROP PROCEDURE, permisos amb GRANT EXECUTE, paràmetres IN, OUT i INOUT, variables, IF, CASE i bucles, validacions i transaccions, handlers, GET DIAGNOSTICS i RESIGNAL; i, per aprofundir, handlers avançats, crides niuades i recursivitat. Amb comprovació automàtica, experiència i insígnies.', url: 'activitats/u7/procediments/', analisi: 'activitats/u7/procediments/professor.html' },
            { id: 'funcions', titol: 'Activitats 4 · Funcions emmagatzemades', desc: '50 activitats de dificultat creixent sobre les funcions emmagatzemades (apartat 7.5), totes al laboratori: CREATE FUNCTION, RETURNS i RETURN, DETERMINISTIC i l\'error 1418, funcions dins de SELECT, WHERE, GROUP BY i vistes, i les seves restriccions; i, per aprofundir, funcions que treballen amb altres funcions, procediments i triggers, algorismes amb text i dates (DNI, NIF, IBAN, dies laborables) i rendiment (JOIN i GROUP BY en lloc d\'una funció per fila). Amb comprovació automàtica, experiència i insígnies.', url: 'activitats/u7/funcions/', analisi: 'activitats/u7/funcions/professor.html' },
            { id: 'ampliacio', titol: 'Activitats 5 · Ampliació: cursors i esdeveniments', desc: '35 activitats de dificultat creixent sobre l\'apartat 7.6, totes al laboratori: cursors (DECLARE … CURSOR, OPEN, FETCH, CLOSE i el final amb NOT FOUND), els seus paranys i errors, cursors niuats, dins de funcions i amb la fila anterior, quan és millor una sola sentència de conjunt, i esdeveniments programats amb un rellotge simulat (AT, EVERY, STARTS, ENDS, ON COMPLETION, ALTER EVENT, el planificador, errors a error_log, permisos i còpies amb --events). Amb comprovació automàtica, experiència i insígnies.', url: 'activitats/u7/ampliacio/', analisi: 'activitats/u7/ampliacio/professor.html' }
          ]
        },
        {
          id: 'u8', titol: 'Bases de dades no relacionals',
          teoria: [
            { id: 'per-que', titol: '1. Per què existeixen', desc: 'Què fa bé el model relacional i on es complica (estructura variable, molts JOIN, volums grans); què vol dir NoSQL; característiques generals i mites habituals.', url: 'teoria/u8/1-per-que-existeixen.html' },
            { id: 'tipus', titol: '2. Els quatre grans tipus', desc: 'Les mateixes dades d\'un hotel en una base de dades documental (MongoDB), clau-valor (Redis), de columnes (Cassandra) i de grafs (Neo4j); taula comparativa i activitat.', url: 'teoria/u8/2-quatre-tipus.html' },
            { id: 'per-dins', titol: '3. Com funcionen per dins', desc: 'Escalar en vertical i en horitzontal, replicació i fragmentació, ACID i consistència eventual, el teorema CAP i quan combinar relacional i no relacional.', url: 'teoria/u8/3-per-dins.html' },
            { id: 'document', titol: '4. Del registre al document', desc: 'JSON i BSON (ObjectId, Date, Decimal128), equivalències amb taules, files i columnes, el camp _id i documents niuats i arrays.', url: 'teoria/u8/4-registre-document.html' },
            { id: 'entorn', titol: '5. Preparar l\'entorn', desc: 'Instal·lació, MongoDB Compass, primeres ordres de mongosh, usuaris i cadena de connexió, importar i exportar JSON i CSV.', url: 'teoria/u8/5-entorn.html' },
            { id: 'crud', titol: '6. Operacions bàsiques (CRUD)', desc: 'insertOne i insertMany, find i findOne, updateOne i updateMany amb $set, $inc, $unset, $push, $pull i $addToSet, deleteOne i deleteMany, i els errors perillosos.', url: 'teoria/u8/6-crud.html' },
            { id: 'consultes', titol: '7. Consultes amb més detall', desc: 'Operadors de comparació i lògics, projecció, sort, limit, skip i countDocuments, subdocuments i arrays amb $elemMatch, camps absents, nuls i expressions regulars.', url: 'teoria/u8/7-consultes.html' },
            { id: 'disseny', titol: '8. Dissenyar una base de dades documental', desc: 'Dissenyar segons les consultes, incrustar o referenciar, relacions 1:1, 1:N i N:M, duplicació controlada, errors típics, $jsonSchema i CadenaHotelera en documents.', url: 'teoria/u8/8-disseny.html' },
            { id: 'agregacions', titol: '9. Agregacions', desc: 'La canonada d\'etapes: $match, $project, $sort, $limit, $group (GROUP BY), $unwind i $lookup (JOIN).', url: 'teoria/u8/9-agregacions.html' },
            { id: 'rendiment', titol: '10. Rendiment i seguretat de les dades', desc: 'Índexs, explain, atomicitat d\'un document i transaccions, i còpies amb mongodump i mongorestore.', url: 'teoria/u8/10-rendiment-seguretat.html' },
            { id: 'javascript', titol: '11. MongoDB i JavaScript', desc: 'filter, map i reduce, JavaScript dins de mongosh, una pàgina amb dades exportades sense servidor i, després, un servidor amb Node.js sense frameworks, el driver oficial, fetch i contrasenyes fora del codi.', url: 'teoria/u8/11-mongodb-javascript.html' },
            { id: 'practica', titol: '12. Pràctica resolta: opinions i reserves', desc: 'Què queda a MySQL i què passa a MongoDB, disseny dels documents, càrrega i consultes, API i pàgina web, proves i errors freqüents.', url: 'teoria/u8/12-practica-resolta.html' },
            { id: 'repas', titol: '13. Repàs', desc: 'Equivalències entre SQL i MongoDB, guia per triar una base de dades, exercicis de consolidació i glossari.', url: 'teoria/u8/13-repas.html' }
          ],
          activitats: [
            { id: 'per-que', titol: 'Activitats 1 · Per què existeixen', desc: '10 activitats sobre l\'apartat 8.1: les garanties del model relacional, el JOIN de vuit taules, l\'estructura variable, els volums, la història de NoSQL, els mites i l\'esquema flexible, amb una consola de MongoDB simulada, experiència i insígnies.', url: 'activitats/u8/per-que/', analisi: 'activitats/u8/per-que/professor.html' },
            { id: 'tipus', titol: 'Activitats 2 · Els quatre grans tipus', desc: '15 activitats sobre l\'apartat 8.2: documents amb una consola de MongoDB, claus, caducitat, comptadors i rànquings amb una consola de Redis, particions de Cassandra, patrons de Neo4j i com triar el tipus, amb experiència i insígnies.', url: 'activitats/u8/tipus/', analisi: 'activitats/u8/tipus/professor.html' },
            { id: 'per-dins', titol: 'Activitats 3 · Com funcionen per dins', desc: '20 activitats sobre l\'apartat 8.3 amb simuladors: escalar un servei, fer caure el primari d\'un conjunt de rèpliques, llegir d\'un secundari endarrerit, repartir dades entre fragments, una partició de xarxa (CAP) i una arquitectura políglota, amb experiència i insígnies.', url: 'activitats/u8/per-dins/', analisi: 'activitats/u8/per-dins/professor.html' }
          ]
        }
      ]
    },
    {
      id: 'lm', titol: 'Llenguatge de marques',
      desc: 'HTML, CSS i JavaScript: estructura, presentació i comportament de les pàgines web.',
      apartats: [
        { id: 'lm1', titol: 'HTML', teoria: [], activitats: [] },
        { id: 'lm2', titol: 'CSS', teoria: [], activitats: [] },
        { id: 'lm3', titol: 'JavaScript',
          teoria: [
            { id: 'introduccio', titol: '1. Introducció a JavaScript', desc: 'On s\'escriu el codi, console.log, alert i prompt, variables i constants, tipus de dades, operacions, textos i conversions, comparacions, if, else if, operadors lògics, el ternari i switch.', url: 'teoria/lm3/1-introduccio.html' },
            { id: 'arrays', titol: '2. Arrays', desc: 'Crear arrays, índexs, length i at(); push, pop, shift i unshift; recórrer-los amb for i for..of; join, indexOf, includes, slice, splice, concat, flat; arrays d\'arrays, còpies per referència i const.', url: 'teoria/lm3/2-arrays.html' },
            { id: 'funcions', titol: '3. Funcions', desc: 'Declarar i cridar funcions, variables locals i externes, paràmetres i arguments, valors per defecte, return, noms de funcions, dividir un problema en funcions i plantilles de text.', url: 'teoria/lm3/3-funcions.html' },
            { id: 'matrius', titol: '4. Arrays bidimensionals', desc: 'Matrius: accedir i modificar, recórrer per files i per columnes, forEach, afegir i eliminar files i columnes, crear-les amb bucles, còpies i operacions com a funcions.', url: 'teoria/lm3/4-matrius.html' },
            { id: 'date', titol: '5. L\'objecte Date', desc: 'Crear dates (els mesos comencen per 0), obtenir-ne i modificar-ne les parts, mostrar-les en català, comparar-les, calcular dies entre dates i arrodonir amb Math; aniversaris i edats.', url: 'teoria/lm3/5-date.html' },
            { id: 'bones-practiques', titol: '6. Bones pràctiques amb JavaScript', desc: 'On es posa el codi (defer), per què no document.write, noms, const i let, ===, funcions curtes, constants, DRY, retorns anticipats, comentaris i JSDoc, format, "use strict", throw i try…catch, i depurar amb la consola.', url: 'teoria/lm3/6-bones-practiques.html' }
          ],
          activitats: [
            { id: 'introduccio', titol: 'Activitats 1 · Introducció', desc: '10 activitats sobre l\'apartat 1: l\'HTML i el CSS de cada pàgina ja estan fets i l\'alumne escriu el JavaScript, amb comprovació automàtica, pistes, experiència i insígnies.', url: 'activitats/lm3/introduccio/', analisi: 'activitats/lm3/introduccio/professor.html' },
            { id: 'arrays', titol: 'Activitats 2 · Arrays', desc: '13 activitats sobre l\'apartat 2: llistes, cues i piles, bucles, cerques, slice, splice i concat, còpies i arrays d\'arrays, amb el laboratori de JavaScript, experiència i insígnies.', url: 'activitats/lm3/arrays/', analisi: 'activitats/lm3/arrays/professor.html' },
            { id: 'funcions', titol: 'Activitats 3 · Funcions', desc: '15 activitats sobre l\'apartat 3: paràmetres, return, àmbits, valors per defecte, funcions amb arrays, plantilles de text i un butlletí final; el laboratori crida les funcions amb molts valors.', url: 'activitats/lm3/funcions/', analisi: 'activitats/lm3/funcions/professor.html' },
            { id: 'matrius', titol: 'Activitats 4 · Arrays bidimensionals', desc: '15 activitats sobre l\'apartat 4: taules de notes, recorreguts per files i columnes, forEach, files i columnes noves, còpies, cerques, el pla de l\'aula i el tres en ratlla.', url: 'activitats/lm3/matrius/', analisi: 'activitats/lm3/matrius/professor.html' },
            { id: 'date', titol: 'Activitats 5 · L\'objecte Date', desc: '15 activitats sobre l\'apartat 5: crear i llegir dates, noms de mesos i dies, sumar dies, còpies, formats en català, comparar, arrodonir, compte enrere, aniversaris, edats, dies lectius i un calendari; amb «avui» fixat perquè es puguin comprovar.', url: 'activitats/lm3/date/', analisi: 'activitats/lm3/date/professor.html' },
            { id: 'bones', titol: 'Activitats 6 · Bones pràctiques', desc: '20 activitats sobre l\'apartat 6: on va l\'script, adeu document.write, noms, const i let, ===, funcions, números màgics, DRY, retorns anticipats, comentaris, format, mode estricte, errors, depurar i un repte final amb el programa antic.', url: 'activitats/lm3/bones/', analisi: 'activitats/lm3/bones/professor.html' }
          ] }
      ]
    }
  ]
};

// Llista plana de tots els temes, cadascun amb el seu mòdul (a.modul), per a les pàgines que no miren els mòduls.
self.CURS.apartats = [].concat(...self.CURS.moduls.map(m => m.apartats.map(a => Object.assign(a, { modul: m.id }))));
self.CURS_MODUL = function (apartat) {
  return self.CURS.moduls.find(m => m.id === apartat || m.apartats.some(a => a.id === apartat)) || null;
};

// Un mòdul és obert si ho diu el mapa. Un servidor antic (sense «_versio») no coneix els mòduls:
// aleshores Bases de dades es considera obert i la resta, tancat.
self.CURS_MODUL_OBERT = function (obert, modul) {
  if (!obert) return false;
  return obert._versio >= 2 ? !!obert[modul] : modul === 'bd';
};

// Un element és accessible només si ho estan ell, el seu subapartat, el seu tema i el seu mòdul.
self.CURS_OBERT = function (obert, apartat, sub, element) {
  if (!obert || !obert[apartat]) return false;
  const m = self.CURS_MODUL(apartat);
  if (m && m.id !== apartat && !self.CURS_MODUL_OBERT(obert, m.id)) return false;
  if (sub && !obert[apartat + '/' + sub]) return false;
  if (element && !obert[apartat + '/' + sub + '/' + element]) return false;
  return true;
};

// Què té obert un alumne: el que diu el seu alumne, si no el seu grup, si no el general.
// config = { general: {clau: true}, grups: {NOM: {clau: true|false}}, alumnes: {usuari: {clau: true|false}} }
self.CURS_EFECTIU = function (config, grup, usuari) {
  const g = (config && config.general) || {}, gr = (config && config.grups && grup && config.grups[grup]) || {};
  const al = (config && config.alumnes && usuari && config.alumnes[usuari]) || {};
  const out = { _versio: 2 };
  for (const k of new Set([...Object.keys(g), ...Object.keys(gr), ...Object.keys(al)])) {
    const v = k in al ? al[k] : k in gr ? gr[k] : g[k];
    if (v === true) out[k] = true;
  }
  return out;
};
