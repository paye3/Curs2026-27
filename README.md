# Curs 2026-27

Portal del curs amb dos mòduls: **Bases de dades** (8 temes) i **Llenguatge de marques** (3 temes: HTML, CSS i JavaScript, encara sense contingut). Cada tema té Teoria i Activitats. El professorat decideix què està obert, en general, per grup o per a un alumne concret. Bases de dades inclou l'activitat **Hotel SQL** (tema 5), un playground gamificat de consultes SQL sobre la base de dades d'una cadena hotelera.

- Alumnat: `https://paye3.github.io/Curs2026-27/` (un sol inici de sessió per a tot el curs)
- Professorat, què està obert i grups: `https://paye3.github.io/Curs2026-27/professor.html`
- Professorat, alumnes i progrés de Hotel SQL: `https://paye3.github.io/Curs2026-27/hotel-sql/professor.html`

## Com funciona

```
Navegador de l'alumne ──► GitHub Pages (aquest repositori, públic): la pàgina i la base de dades SQL
        │
        └─► Cloudflare Worker (servidor/worker.js) ──► repositori privat Curs2026-27-dades
              guarda el token de GitHub en secret          usuaris.json, progres/, resum/
```

Les consultes SQL s'executen al navegador de cada alumne (SQLite amb compatibilitat MySQL), així que no hi ha cap servidor de base de dades. El Worker només fa tres coses: comprovar l'usuari i la contrasenya, desar el progrés i donar al professorat la vista de la classe. El token de GitHub viu només al Worker; mai no arriba al navegador.

| Carpeta / fitxer | Què és |
|---|---|
| `index.html` | Portal de l'alumne: inici de sessió, els mòduls i, dins de cada mòdul, els temes amb Teoria i Activitats (`index.html#bd`, `index.html#lm`). |
| `professor.html` | Panell del curs: obrir i tancar mòduls, temes, subapartats i activitats (en general, per grup o per alumne) i gestionar els grups. |
| `curs.js` | Catàleg del curs: mòduls, temes i llista de teoria i activitats de cadascun, i les funcions que diuen què és obert. |
| `hotel-sql/` | L'activitat Hotel SQL (pàgina, motor SQL, exercicis i dades). |
| `teoria/` | Pàgines de teoria. `teoria/teoria.css` i `teoria/teoria.js` són comuns (estil, índex lateral, diagrames de dependències i control d'accés); `teoria/u6/` conté el tema 6 i, a `fitxers/`, els CSV d'exemple. |
| `hotel-sql/config.js` | L'adreça del Worker. És l'únic fitxer que s'ha de tocar en posar-ho en marxa. |
| `hotel-sql/professor.html` | Alumnes (altes, contrasenyes) i progrés de Hotel SQL. |
| `servidor/worker.js` | Codi del Cloudflare Worker. |

## Posada en marxa (una sola vegada, uns 20 minuts)

### 1. Activar GitHub Pages

1. En aquest repositori: **Settings → Pages**.
2. A *Build and deployment*, *Source*: **Deploy from a branch**. Branca **main**, carpeta **/ (root)**. Desa.
3. En un o dos minuts la pàgina estarà a `https://paye3.github.io/Curs2026-27/hotel-sql/`.

### 2. Crear el token de GitHub (només per al repositori privat)

1. GitHub → foto de perfil → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. *Token name*: `hotel-sql-worker`. *Expiration*: fins a final de curs (per exemple, 31/07/2027).
3. *Repository access*: **Only select repositories** → `Curs2026-27-dades`.
4. *Permissions → Repository permissions → Contents*: **Read and write**. (Metadata queda en lectura automàticament.)
5. **Generate token** i copia'l. No el posis mai en cap fitxer del repositori.

### 3. Crear el Cloudflare Worker (gratuït)

1. Crea un compte a <https://dash.cloudflare.com/sign-up> (el pla gratuït és suficient).
2. **Workers & Pages → Create → Create Worker** (plantilla *Hello World*). Nom: `hotel-sql`. **Deploy**.
3. **Edit code**: esborra-ho tot, enganxa el contingut de [`servidor/worker.js`](servidor/worker.js) i prem **Deploy**.
4. Al Worker: **Settings → Variables and Secrets → Add**:

   | Nom | Tipus | Valor |
   |---|---|---|
   | `GITHUB_TOKEN` | Secret | el token del pas 2 |
   | `ADMIN_PASSWORD` | Secret | la teva contrasenya per al panell del professorat |
   | `SESSION_SECRET` | Secret | un text llarg i aleatori (mínim 32 caràcters) que no necessites recordar |
   | `REPO` | Text | `paye3/Curs2026-27-dades` |
   | `ALLOWED_ORIGIN` | Text | `https://paye3.github.io` |

   Desa i torna a fer **Deploy** si t'ho demana.
5. Copia l'adreça del Worker (per exemple `https://hotel-sql.el-teu-subdomini.workers.dev`) i obre `…/api/ping`. Ha de respondre `"configurat":true`.

> No canviïs `SESSION_SECRET` un cop hi hagi alumnes: les contrasenyes en depenen i caldria tornar-les a posar totes.

### 4. Connectar la pàgina amb el Worker

Edita [`hotel-sql/config.js`](hotel-sql/config.js) (es pot fer des de la mateixa web de GitHub) i posa-hi l'adreça del pas 3:

```js
self.HOTEL_API = 'https://hotel-sql.el-teu-subdomini.workers.dev';
```

Si `HOTEL_API` és buit, l'aplicació funciona sense comptes: el progrés només es desa al navegador.

### 5. Donar d'alta l'alumnat

Obre `hotel-sql/professor.html` (o, des de `professor.html`, «Alumnes i progrés»), entra amb `ADMIN_PASSWORD` i escriu una línia per alumne:

```
anna.puig; Anna Puig Serra; contrasenya
biel.mas; Biel Mas Ferrer;
```

Si deixes la contrasenya en blanc, se'n genera una. Copia o descarrega les credencials en aquell moment: es desen xifrades i no es poden tornar a veure (sí que les pots restablir). Des del panell també pots desactivar alumnes, veure el progrés de cada un (exercicis resolts, on s'encallen, últimes consultes) i descarregar un CSV de la classe.

### 6. Obrir el curs

A `professor.html`, a **Què està obert**, tries primer **per a qui** (tots els alumnes, un grup o un alumne) i el **mòdul**. Hi ha un control per al mòdul, per a cada tema, per a la seva Teoria i les seves Activitats, i per a cada element. Un element és accessible només si estan oberts ell, el seu subapartat, el seu tema i el seu mòdul; la resta els alumnes ho veuen grisat amb «Properament».

- **Tots els alumnes (general)**: interruptors obert o tancat.
- **Un grup** o **un alumne**: cada control té tres posicions. **Hereta** fa el que diu el nivell de sobre (un alumne hereta del seu grup, i el grup del general); **Obert** i **Tancat** ho canvien només per a aquell grup o alumne. Un asterisc marca el que ve heretat, i «Torna-ho tot a Hereta» esborra els canvis propis.

Els canvis s'apliquen en prémer **Desa els canvis** i es guarden a `curs.json` del repositori privat. Mentre no hagis desat res, només hi ha obert Hotel SQL.

A **Grups i alumnes** es creen i s'esborren grups (un grup només es pot esborrar si no té alumnes) i es canvia el grup de cada alumne, un a un o seleccionant-ne uns quants; el canvi de grup es desa de seguida. Cada alumne és d'un sol grup; també n'hi pot haver sense grup (només els afecta el general). En donar d'alta alumnes a `hotel-sql/professor.html` es pot posar el grup com a quart camp de la línia (`usuari; Nom; contrasenya; grup`) o triar-lo per a tot el lot. Les pàgines d'anàlisi de les activitats i la de Hotel SQL es poden filtrar per grup.

«Vista prèvia de l'alumne» mostra el portal tal com el veuen els alumnes; el desplegable «Mostra-ho com ho veu» permet veure'l com un grup o un alumne concret. Si tanques Hotel SQL, un alumne que hi entri per l'adreça directa veu «Activitat tancada». Cada alumne només rep del servidor el que té obert ell: no veu la configuració dels altres grups ni alumnes.

## Hotel SQL: consultes i modificacions

Hi ha 349 exercicis: 287 consultes `SELECT` i, a partir de l'exercici 150 i mesclats amb les consultes segons la planta, 62 exercicis de modificació de dades (`UPDATE`, `DELETE` i `INSERT … SELECT`, amb subconsultes i amb `JOIN` en sintaxi MySQL). Els números dels exercicis 1-149 no han canviat; els alumnes que ja anaven més enllà no perden res, perquè el progrés es desa per exercici.

Una modificació no es desa mai: el navegador l'executa dins una transacció, mira quines files canvien i la desfà (`hotel-sql/dml.js`). «Comprovar» passa cinc proves: tipus de sentència i taula, files afectades, valors finals, que la resta de la base de dades quedi igual i una prova amagada amb dades lleugerament alterades, que fa fallar les solucions amb codis escrits a mà. Es comproven claus foranes, valors d'`ENUM`, mida dels textos, columnes JSON i columnes generades, i s'avisa quan MySQL donaria l'error 1093. Tenen pistes i insígnies pròpies.

`hotel-sql/professor.html` té dues vistes: **Per alumne** (el detall inclou, per a cada exercici, l'estat, les comprovacions, el temps actiu i les pistes) i **Per exercici** (estadístiques de la classe: quants hi han treballat, % resolt, mitjanes de comprovacions, temps i pistes, a la primera, encallats i saltats; filtrable per tipus i planta, i amb el detall de cada alumne en fer-hi clic). El temps només compta mentre l'alumne té la pestanya visible i hi ha activitat. Les estadístiques per exercici apareixen quan cada alumne torna a entrar al playground.

## Tema 6: teoria amb preguntes i Activitats 1

Les pàgines de teoria del tema 6 ja no tenen exercicis resolts: tenen preguntes tipus test intercalades (57 en total, moltes de caire pràctic) que es corregeixen al moment i no desen res. La pràctica avaluable no és a la web.

`activitats/u6/normalitzar/` són les **Activitats 1** del tema 6: deu activitats visuals sobre l'apartat 6.1 (taules on es clica, targetes que s'arrosseguen, un formulari, un diagrama E-R…). Surten tancades: les obres al panell (Tema 6 → Activitats → Activitats 1). Es desbloquegen en ordre; cada pas té una pista quan es falla i, després de tres errades, l'opció de veure la solució (amb la meitat d'XP). Donen experiència i deu insígnies pròpies. L'anàlisi per alumne i per activitat és a `activitats/u6/normalitzar/professor.html` (també enllaçada des del panell).

`activitats/u6/dependencies/` són les **Activitats 2 · Dependències funcionals** (apartat 6.2): tretze activitats de dificultat creixent, des de saber si una dependència es compleix en unes dades fins al recobriment mínim, passant per contraexemples, diagrames, regles del negoci, axiomes d'Armstrong, el càlcul del tancament, les claus i la comprovació amb SQL. També surten tancades i són independents de les Activitats 1. Anàlisi: `activitats/u6/dependencies/professor.html`.

`activitats/u6/formes-normals/` són les **Activitats 3 · Formes normals** (apartat 6.3): vint activitats de dificultat creixent (1FN, 2FN, 3FN, la prova de Zaniolo, FNBC, una idea de la 4FN i dos casos amb claus que s'encreuen). Inclouen un constructor d'esquemes on l'alumne decideix quins atributs van a cada taula i quins en formen la clau. També surten tancades i són independents. Anàlisi: `activitats/u6/formes-normals/professor.html`.

`activitats/u6/pas-a-pas/` són les **Activitats 4 · Normalització pas a pas** (apartat 6.4): vint activitats pràctiques de dificultat creixent. Ordenar el mètode, normalitzar un tiquet de restaurant pas a pas (cada forma normal es valida abans de passar a la següent), distingir dades vigents i històriques, la regla de Heath, caçar tuples espúries en el resultat d'un JOIN, comprovar-ho amb SQL, preservar dependències, la síntesi, la desnormalització (columnes generades, disparadors) i tres normalitzacions completes. Les dues normalitzacions completes que abans eren a les Activitats 3 (comandes i clínica veterinària) són ara aquí, amb el pas de la 2FN i el de la 3FN per separat. També surten tancades i són independents. Anàlisi: `activitats/u6/pas-a-pas/professor.html`.

`activitats/u6/exportacio/` són les **Activitats 5 · Exportació de dades** (apartat 6.5): quinze activitats de dificultat creixent. Les pràctiques es fan dins d'un **laboratori d'exportació** simulat (`activitats/export/`): un terminal (mysqldump, el client mysql, ls, cat, gzip, zcat…), un MySQL Workbench (editor SQL amb el límit de files i l'exportació del resultat, Server › Data Export i Table Data Export Wizard) i un explorador de fitxers amb el disc del portàtil i el del servidor (amb vista de caràcters invisibles, de codificació i de full de càlcul en català). Tot s'executa al navegador de cada alumne amb sql.js i una mostra de la base de dades `cadena` (`activitats/export/mostra.js`: Hotels, Serveis, Clients i Reserves, amb un disparador, un procediment i un esdeveniment): no es toca cap base de dades real i tots els alumnes poden treballar alhora. Els formats que genera (mysqldump, INTO OUTFILE, client mysql) i els missatges d'error s'han comparat amb MySQL 8.0 real. Cada pas de laboratori comprova els fitxers generats i les accions fetes. També surten tancades i són independents. Anàlisi: `activitats/u6/exportacio/professor.html`.

`activitats/u6/importacio/` són les **Activitats 6 · Importació de dades** (apartat 6.6): vint activitats de dificultat creixent sobre scripts i restauracions (redirecció, `source`, `zcat | mysql`, verificar una còpia tallada), l'assistent d'importació de Workbench, `LOAD DATA` amb i sense `LOCAL` (i `local_infile`, `--local-infile=1` i `OPT_LOCAL_INFILE=1`), transformacions amb variables i `SET`, `SHOW WARNINGS`, taules provisionals, duplicats (`IGNORE`, `REPLACE`, `ON DUPLICATE KEY UPDATE`), codificació, BOM i finals de línia, claus foranes, JSON (`LOAD_FILE`, JSON Lines i `JSON_TABLE`) i un repte final. Fan servir el mateix laboratori, ampliat amb un **motor d'importació** (`activitats/export/sim-import.js`): `LOAD DATA`, `INSERT`/`UPDATE`/`DELETE`, `CREATE`/`ALTER`/`DROP TABLE`, claus primàries, úniques i foranes, restriccions `CHECK`, transaccions, variables, avisos i el mode SQL estricte, funcions JSON i `JSON_TABLE`, i, al Workbench, el *Table Data Import Wizard*, *Server › Data Import*, *File › Run SQL Script* i l'opció de connexió `OPT_LOCAL_INFILE=1`. Les conversions de tipus, els avisos i els errors s'han comparat amb MySQL 8.0 real. Els fitxers d'exemple són els dels apunts (`activitats/export/fitxers-import.js`). Anàlisi: `activitats/u6/importacio/professor.html`.

`activitats/u6/exportacio/laboratori.html` és el **laboratori lliure d'exportació i importació**, sense enunciats, enllaçat des dels apartats 6.5 i 6.6 de la teoria, amb els fitxers d'exemple per importar al portàtil (`~/Baixades`) i al servidor (`/var/lib/mysql-files`). És un element del curs (Tema 6 › Activitats › Laboratori d'exportació i importació) i també surt tancat.

`activitats/u7/vistes/` són les **Activitats 1 del Tema 7 · Vistes** (apartat 7.2): deu activitats de dificultat creixent, les primeres visuals i la resta al laboratori (terminal i Workbench): crear i consultar vistes, `SHOW FULL TABLES`, noms de columnes i agregats, vistes amb `JOIN`, `CREATE OR REPLACE`, `ALTER VIEW`, `SHOW CREATE VIEW` i `DROP VIEW IF EXISTS`, `SELECT *` congelat i vistes trencades (`CHECK TABLE`), vistes sobre vistes, amagar columnes i donar permisos amb `CREATE USER` i `GRANT` (entrant com a l'usuari nou), `DEFINER` i `INVOKER`, vistes actualitzables i els seus errors, `WITH CHECK OPTION` i `LOCAL`/`CASCADED`. Fan servir una mostra més gran de `cadena` (`activitats/export/mostra-vistes.js`, amb `Empleats`) i una capa nova del simulador (`activitats/export/sim-vistes.js`): vistes (expandides com a taules derivades), `information_schema`, usuaris i permisos per objecte, i `INSERT`/`UPDATE`/`DELETE` a través de vistes amb `CHECK OPTION`. Els resultats i els errors s'han comparat amb MySQL 8.0 real. Anàlisi: `activitats/u7/vistes/professor.html`.

`activitats/u7/triggers/` són les **Activitats 2 del Tema 7 · Triggers** (apartat 7.3): cinquanta activitats de dificultat creixent, totes amb laboratori, en set blocs: primers triggers (`CREATE`, `SHOW` i `DROP TRIGGER`, `IF [NOT] EXISTS`), `OLD` i `NEW` amb `BEFORE`/`AFTER`, `DELIMITER` i `BEGIN … END` (variables, `IF`, `CASE`, bucles, `SELECT … INTO`), validacions amb `SIGNAL`, dades calculades i auditoria (amb JSON), ordre i cadenes (`FOLLOWS`/`PRECEDES`, `information_schema.TRIGGERS`, error 1442), errors i transaccions (què es desfà i què no, `AUTO_INCREMENT`), casos especials (`REPLACE`, `INSERT … ON DUPLICATE KEY UPDATE`, `INSERT IGNORE`, `TRUNCATE`, cascades, `LOAD DATA`, `DEFINER` i privilegi `TRIGGER`) i historials i còpies amb `mysqldump`. Cada activitat comprova automàticament el trigger de l'alumne (fent proves dins d'un punt de desat que després es desfà) i permet veure la solució. Fan servir `activitats/export/mostra-triggers.js` (17 hotels amb reserves, serveis contractats, ressenyes, inventari i una taula `Auditoria`) i una capa nova del simulador (`activitats/export/sim-triggers.js`): intèrpret del llenguatge dels triggers i dels hooks d'`INSERT`/`UPDATE`/`DELETE`/`REPLACE`/`LOAD DATA`. El client `mysql` simulat entén `DELIMITER` i treu els comentaris com el real. Els resultats, l'ordre d'execució i els missatges d'error s'han comparat amb MySQL 8.0 real. Anàlisi: `activitats/u7/triggers/professor.html`.

`activitats/u7/procediments/` són les **Activitats 3 del Tema 7 · Procediments emmagatzemats** (apartat 7.4): cinquanta activitats de dificultat creixent, totes amb laboratori, en set blocs: primers procediments (`CREATE`, `CALL`, `SHOW CREATE`, `information_schema.ROUTINES`, `ALTER`, `DROP` i `GRANT EXECUTE`), paràmetres `IN`, `OUT` i `INOUT` (errors 1318 i 1414, `NULL` com a paràmetre opcional), variables (`DECLARE`, `SELECT … INTO` amb zero o diverses files, noms repetits, variables de sessió), control de flux (`IF`, `CASE` i l'error 1339, `WHILE`, `REPEAT`, `LOOP` amb `LEAVE`/`ITERATE`), validacions i transaccions (`SIGNAL`, `ROW_COUNT()`, transaccions a mitges, `EXIT HANDLER` amb `ROLLBACK` i `RESIGNAL`), handlers (`CONTINUE`, `NOT FOUND`, `GET DIAGNOSTICS`, el parany de l'SQLSTATE 01000, prioritat, blocs niuats, registre d'errors, condicions amb nom) i crides niuades i recursivitat (`max_sp_recursion_depth`). Cada activitat prova el procediment de l'alumne amb diversos casos dins d'un punt de desat que després es desfà, i permet veure la solució. Fan servir `activitats/export/mostra-procediments.js` (17 hotels amb habitacions, reserves, serveis, promocions, empleats amb supervisor i `Registre_Errors`) i una capa nova del simulador (`activitats/export/sim-rutines.js`) sobre l'intèrpret de `sim-triggers.js`, que ara també té handlers, condicions, `GET DIAGNOSTICS` i `RESIGNAL`. El client `mysql` i el Workbench mostren els resultats múltiples d'un `CALL`, i `mysqldump --routines` en desa el codi. Totes les solucions i proves s'han comparat amb MySQL 8.0 real. Anàlisi: `activitats/u7/procediments/professor.html`.

`activitats/u7/funcions/` són les **Activitats 4 del Tema 7 · Funcions emmagatzemades** (apartat 7.5): cinquanta activitats de dificultat creixent, totes amb laboratori, en vuit blocs: primeres funcions (`CREATE FUNCTION`, `RETURNS` i `RETURN`, el registre binari i l'error 1418, `information_schema.ROUTINES`, `CALL` d'una funció, `ALTER` i `DROP FUNCTION`), càlculs purs `DETERMINISTIC NO SQL` (lletra i validació del DNI, temporades, `CASE`, l'error 1321, `NULL` davant de dades dolentes, el tipus de `RETURNS` i l'error 1264), funcions dins de consultes (`SELECT`, `WHERE`, `ORDER BY`, `GROUP BY`, funcions `READS SQL DATA` i vistes), restriccions (1415, 1422, 3763/3814/3770 amb l'alternativa d'un trigger, 1442 i `MODIFIES SQL DATA`, `DETERMINISTIC` mentider, `SIGNAL`), funcions que treballen juntes (funcions que en criden d'altres, dins de procediments i triggers, l'error 1424 de la recursivitat i jerarquies amb bucles), algorismes amb text i dates (codis, inicials, NIF d'empresa, IBAN amb mòdul 97, dies laborables, dates límit, `REGEXP_REPLACE`), rendiment i alternatives (comptar crides amb una variable de sessió, `JOIN` i `GROUP BY`/`HAVING` en lloc d'una funció per fila, columnes indexades al `WHERE`, vistes) i tres reptes. Fan servir la mateixa mostra que els procediments; `sim-rutines.js` ara també crea les funcions i les registra com a funcions de SQLite, de manera que es poden fer servir a qualsevol expressió (vistes, triggers i procediments inclosos), amb els errors de MySQL. Totes les solucions i proves s'han comparat amb MySQL 8.0 real. Anàlisi: `activitats/u7/funcions/professor.html`.

`activitats/u7/ampliacio/` són les **Activitats 5 del Tema 7 · Ampliació: cursors i esdeveniments** (apartat 7.6): trenta-cinc activitats de dificultat creixent, totes amb laboratori, en set blocs: primers cursors (`DECLARE … CURSOR`, `OPEN`, `FETCH`, `CLOSE`, el final amb `NOT FOUND`, els errors 1329, 1328, 1337 i 1338), els paranys (l'última fila repetida, el `NOT FOUND` compartit amb un `SELECT … INTO`, dues passades i els errors 1325/1326, taules temporals, cursors dins de funcions), cursors més complexos i alternatives de conjunt (la fila anterior, acumulats, cursors niuats, un procediment per fila dins d'una transacció, `UPDATE … JOIN`, `GROUP_CONCAT`, `LEFT JOIN … GROUP BY`), primers esdeveniments (`event_scheduler`, `AT`, `ON COMPLETION PRESERVE`, `EVERY … STARTS`, `ENDS`, `ALTER EVENT` i `DROP EVENT`), esdeveniments que treballen (taula de resum, caducar reserves, purga mensual, recordatoris amb cursor), esdeveniments robustos (`performance_schema.error_log`, un handler que anota l'error, el planificador aturat, permisos del `DEFINER`, `mysqldump --events`) i dos reptes. El nou `activitats/export/sim-esdeveniments.js` hi afegeix un rellotge simulat (comença el 2 de desembre de 2026 a les 12.00 i només avança amb `SLEEP()` o amb el botó 🕒 del laboratori), `NOW()` i companyia lligades a aquest rellotge, el planificador i `CREATE/ALTER/DROP EVENT`, `SHOW EVENTS`, `information_schema.EVENTS` i el registre d'errors; `sim-triggers.js` executa els cursors. Les solucions dels cursors s'han comparat amb MySQL 8.0 real, i la sintaxi i el comportament dels esdeveniments també. Anàlisi: `activitats/u7/ampliacio/professor.html`.

## Tema 8: activitats de bases de dades no relacionals

`activitats/u8/` té tres sèries d'activitats del Tema 8, amb dues consoles simulades i quatre simuladors que es fan servir clicant (`activitats/u8/consoles.js` i `u8.css`). No cal instal·lar res: MongoDB i Redis no s'executen de veritat, sinó que `consoles.js` en fa una imitació amb els mateixos resultats i errors que les sortides de la teoria.

- `activitats/u8/per-que/` són les **Activitats 1 · Per què existeixen** (apartat 8.1): deu activitats sobre els límits del model relacional (el desajust d'impedància, els `JOIN`, els `NULL`, l'escala), la història del NoSQL, l'esquema en escriptura i en lectura, i mites. Algunes fan servir la consola de `mongosh`.
- `activitats/u8/tipus/` són les **Activitats 2 · Els quatre grans tipus** (apartat 8.2): quinze activitats amb la consola de `mongosh` (consultes, projeccions, operadors, documents niuats, inserir), la de `redis-cli` (cadenes amb caducitat i un rellotge que es fa avançar amb botons, hashes, comptadors, conjunts i conjunts ordenats), una taula de Cassandra per completar i un graf d'hotels per recórrer clicant, amb Cypher per completar.
- `activitats/u8/per-dins/` són les **Activitats 3 · Com funcionen per dins** (apartat 8.3): vint activitats amb quatre simuladors: escalar en vertical o en horitzontal amb un pressupost, un conjunt de rèpliques (fer caure servidors, elecció del primari, majoria, retard de replicació), repartir reserves entre fragments segons la clau (punts calents, consultes dirigides) i les dues recepcions del teorema CAP (sistema AP i sistema CP). També ACID i BASE, PACELC i persistència políglota.

Les consoles i els simuladors són passos `custom` del motor: el pas porta una funció `crea(element, ajudes, context)` que retorna `check`, `solucio`, `fes` i `bloqueja`. Cada sèrie té les seves insígnies, i `comu/joc.js` n'hi afegeix tres del mòdul per al Tema 8. Anàlisi: `activitats/u8/<sèrie>/professor.html`.

Totes les sèries fan servir el mateix motor (`activitats/motor.js`, `motor.css` i `professor.js`); cada sèrie només té el seu `activitats.js` amb les dades, els passos i les insígnies. El motor té, entre d'altres, passos per classificar, ordenar una llista, calcular tancaments, construir esquemes i completar SQL. Cada alumne veu en un ordre propi els elements a classificar, les opcions dels desplegables, les targetes i les dependències del simulador de tancament, i les respostes correctes mai no segueixen l'ordre de la llista.

## Llenguatge de marques: Tema 3 · JavaScript

`teoria/lm3/1-introduccio.html` és l'**apartat 1 · Introducció a JavaScript**: on s'escriu el codi (`<script>` i fitxers `.js`), `console.log`, `alert` i `prompt`, sentències i comentaris, variables (`let`) i constants (`const`), tipus de dades i `typeof`, operacions, textos i concatenació, conversions (`Number`, `String`, `Number.isNaN`), comparacions (`===`), booleans, `if`/`else if`/`else`, operadors lògics, el ternari i `switch`, amb deu preguntes d'autocomprovació. Les pàgines de teoria ara també ressalten blocs `<pre class="html">` i `<pre class="css">`.

`activitats/lm3/introduccio/` són les **Activitats 1 · Introducció**: deu activitats, cada una amb un pas d'escalfament i un laboratori (`activitats/lm3/jslab.js` i `jslab.css`). Al laboratori, l'alumne veu `index.html` i `css/estils.css` (de només lectura) i escriu `js/script.js`:

- **▶ Executa** carrega la pàgina en un `iframe` aïllat (`sandbox` sense `allow-same-origin`, de manera que el codi de l'alumne no pot tocar la sessió), amb els `alert` i `prompt` reals del navegador. La consola del laboratori mostra els `console.log`, els avisos, les respostes als `prompt` i els errors amb la línia de `js/script.js`. Els bucles infinits s'aturen sols.
- **Comprova** executa el codi de l'alumne i la solució en un Web Worker (s'atura als 2 segons), amb diverses llistes de respostes als `prompt`, i compara el que mostren amb `alert` i `console.log`. Si no coincideix, diu amb quines respostes ha fallat i què s'esperava. Cada activitat també pot exigir que el codi faci servir una construcció concreta (una constant, `switch`, el ternari…). No es pot fer servir `var`.
- El codi que l'alumne escriu es guarda al navegador mentre no acaba el pas.

El motor ara accepta comprovacions asíncrones en els passos `custom` i missatges d'error amb format.

`teoria/lm3/2-arrays.html` és l'**apartat 2 · Arrays**: crear arrays, índexs, `length` i `at()`; `push`, `pop`, `shift` i `unshift` (cues i piles); els bucles `for` i `for..of` i les receptes habituals (sumar, comptar, màxim, construir un array nou, omplir-lo amb `prompt`); `toString` i `join`; `indexOf`, `lastIndexOf` i `includes`; `slice`, `concat`, `splice`, `toSpliced`, `delete`, `copyWithin` i `flat`; arrays d'arrays; `Array.isArray`, còpies per referència, comparacions i `const`. Té vuit preguntes d'autocomprovació.

`activitats/lm3/arrays/` són les **Activitats 2 · Arrays**: tretze activitats amb el mateix laboratori (la llista de classe, canvis per índex, la cua de la tutoria, la pila d'exàmens, recórrer notes, la mitjana del grup amb `prompt`, cerques, de llista a text, `concat` i `slice`, altes i baixes amb `splice`, còpies i referències, una taula de notes i un repte final). La consola del laboratori mostra els arrays com la del navegador (`(3) ['Aina', 'Biel', 'Carla']`), i quan la sortida no coincideix diu si hi falta o hi sobra una línia.

`teoria/lm3/3-funcions.html` és l'**apartat 3 · Funcions** (segueix javascript.info): declarar i cridar funcions, variables locals i externes, paràmetres i arguments (i què passa amb els arrays), valors per defecte (i `||` i `??`), `return` i la diferència entre retornar i mostrar, noms de funcions, dividir un problema en funcions petites i **plantilles de text** (`` `…${…}…` ``). `teoria/lm3/4-matrius.html` és l'**apartat 4 · Arrays bidimensionals** (a partir del material del professor, ampliat): accedir i modificar, recórrer per files i per columnes, `forEach` i funcions fletxa (explicats breument), afegir i eliminar files i columnes, crear matrius amb bucles, el parany de les files compartides, còpies superficials i profundes, i operacions com a funcions (sumes, cerca, diagonal, transposada). Cinc preguntes d'autocomprovació a cada apartat.

`activitats/lm3/funcions/` (**Activitats 3**) i `activitats/lm3/matrius/` (**Activitats 4**) tenen quinze activitats cadascuna. A més de comparar el que mostra el programa, el laboratori **crida directament les funcions** de l'alumne amb molts arguments (opció `crides` de `JSLAB`) i compara el que retornen i el que mostren amb la solució; si cal, comprova també que la funció no modifiqui l'array que rep. Quan una funció mostra el resultat en lloc de retornar-lo, el missatge ho diu. Les comprovacions de codi (`cal`, `no`) veuen les expressions de dins de les plantilles de text.

`teoria/lm3/5-date.html` és l'**apartat 5 · L'objecte Date** (a partir del material del professor, ampliat i corregit): crear dates amb números (mesos de 0 a 11), amb una marca de temps i amb un text (i el parany de la zona horària), els mètodes `get…` i `set…`, la correcció automàtica (sumar dies, dies del mes), les còpies, `toLocaleDateString("ca-ES")` amb opcions, un format propi, comparar, `Math.round`/`floor`/`ceil`/`trunc`/`abs` i `toFixed`, diferències en dies (i l'horari d'estiu), els dies que falten per a un aniversari i l'edat. Sis preguntes d'autocomprovació.

`activitats/lm3/date/` són les **Activitats 5**: quinze activitats. Perquè els resultats es puguin comprovar, el laboratori fixa «avui»: amb l'opció `avui: [any, mes, dia, hora, minut]`, `new Date()` i `Date.now()` retornen aquest moment tant a ▶ Executa com a Comprova (el laboratori ho indica), i cada prova pot fer servir un altre «avui» (`{ e: [respostes], avui: [...] }`) per detectar valors escrits a mà. La consola mostra les dates com el navegador.

`teoria/lm3/6-bones-practiques.html` és l'**apartat 6 · Bones pràctiques amb JavaScript** (a partir del material del professor, actualitzat i ampliat): codi en fitxers, al `<head>` amb `defer` (i per què un script dins l'HTML no espera els `defer`), codi dins i fora de les funcions, per què no `document.write`, noms, `const`/`let`, `===`, funcions curtes que retornen, números màgics, DRY, retorns anticipats, comentaris i JSDoc, format, `"use strict"`, `throw` i `try…catch…finally`, depurar amb la consola i `debugger`, i l'exemple dels primers del material antic refet pas a pas.

`activitats/lm3/bones/` són les **Activitats 6**: vint activitats, la majoria de millorar codi que ja funciona sense canviar-ne el resultat. Amb l'opció `docWrite: true` el laboratori permet `document.write` (la vista mostra el que s'hi escriu i la consola avisa que és una mala pràctica). Si l'HTML enllaça l'script amb `defer`, ▶ Executa l'executa al final de la pàgina, com el navegador. Les crides a funcions comproven també els errors que s'han de llançar, i les regles `cal` admeten un màxim d'aparicions (`max`).

Llenguatge de marques té **el seu propi rang** (27 rangs, de *Visitant* a *Immortal del web*) i les seves insígnies del mòdul, separats dels de Bases de dades. Les sèries de LM tenen ids que comencen per `lm` (`lm3-introduccio`). El portal mostra el rang del mòdul que s'està mirant.

## Experiència i rangs comuns

L'experiència de totes les activitats es suma en un sol rang per a tot el mòdul (`comu/joc.js`, 27 rangs, de *Becari/ària* a *Immortal de l'hostaleria*, a 41.000 XP). L'escala està pensada per a tot el mòdul: Hotel SQL dona fins a 8.850 XP, les sis sèries del tema 6 fins a uns 9.800 (amb les bonificacions i les insígnies) les cinc sèries del tema 7 unes 15.300, les tres sèries del tema 8 unes 4.600 i les insígnies del mòdul 6.950; queda marge per a la resta del tema 8. Amb aquesta escala, l'últim rang només s'aconsegueix amb gairebé tot el mòdul fet.

A més de les insígnies de cada sèrie, hi ha **24 insígnies del mòdul**, que es guanyen amb el conjunt (per exemple: completar les Activitats 1 a 4, completar 3 sèries sense mirar cap solució, 50 activitats perfectes, 100 exercicis de Hotel SQL i 50 activitats…). Cada una suma XP al rang (de 50 a 500) i el portal les mostra, amb el progrés de cada una, a la targeta del rang. Les calcula `comu/joc.js` a partir del detall que retorna `/api/xp` (Worker 1.3). El portal mostra a cada alumne el seu rang i l'XP de cada sèrie; Hotel SQL i les activitats mostren el rang amb l'XP total.

## Esborrar alumnes

A `hotel-sql/professor.html`, el botó **Esborra** d'un alumne elimina el compte i tots els seus fitxers del repositori privat (progrés i resums de Hotel SQL i de totes les activitats). Demana confirmació i no es pot desfer. Si només vols impedir-li l'entrada, fes servir **Desactiva**. Compte: el repositori privat guarda l'historial de commits, de manera que les versions antigues dels fitxers esborrats hi continuen sent. Si cal eliminar-les del tot, s'ha de netejar l'historial del repositori (o crear-ne un de nou a final de curs).

## Afegir teoria i activitats

El contingut es declara a `curs.js`, dins del seu mòdul: cada element de `teoria` o `activitats` és `{ id, titol, desc, url }`, amb `url` relativa a l'arrel (per exemple `teoria/u1/`). Els temes de Bases de dades tenen els ids `u1`…`u8` i els de Llenguatge de marques `lm1`, `lm2` i `lm3`; les pàgines de teoria ho indiquen amb `data-apartat` al `body`. Un element nou surt **tancat** fins que l'obris al panell. No canviïs l'`id` d'un element un cop obert, perquè el panell el reconeix per l'`id`.

Un mòdul nou és una entrada més a `moduls` (`{ id, titol, desc, apartats }`, amb un `id` de 2 a 4 lletres) i surt tancat per a tothom.

## Actualitzar el servidor

Quan canviï `servidor/worker.js`, a Cloudflare: Worker → *Edit code*, enganxa-hi el contingut de `https://raw.githubusercontent.com/paye3/Curs2026-27/main/servidor/worker.js` i prem **Deploy**. Les variables es mantenen. `…/api/ping` mostra la versió (ara `2.0`: mòduls, grups i què està obert per a cada grup i alumne). Mentre el Worker sigui l'anterior, el portal continua funcionant (Bases de dades com fins ara i Llenguatge de marques tancat), però el panell no deixa desar fins que l'actualitzis. Un `curs.json` antic es llegeix com a configuració general amb Bases de dades obert.

## Per a l'alumnat

- Entra a `https://paye3.github.io/Curs2026-27/` amb l'usuari i la contrasenya que t'ha donat el professorat. Un cop dins, les activitats ja no et tornen a demanar la contrasenya. El progrés es desa al teu compte i el recuperes des de qualsevol ordinador.
- Si ja havies començat abans amb un **codi de progrés** (`HSQL1:…` o `HSQL2:…`), ves a **Progrés → Importar** i enganxa'l: passarà al teu compte.
- Pots canviar la contrasenya des del portal (botó a dalt) o des de Hotel SQL, a **Progrés**.

## Dades, seguretat i límits

- El repositori privat té un fitxer per alumne (`progres/<usuari>.json`) i un resum petit (`resum/<usuari>.json`). Cada desat és un commit, de manera que l'historial del repositori és alhora una còpia de seguretat.
- Les contrasenyes es guarden amb PBKDF2-SHA256, sal per usuari i un secret que només té el Worker. Les sessions caduquen als 30 dies.
- Límits gratuïts: Cloudflare, 100.000 peticions al dia; GitHub, 5.000 peticions per hora amb el token. L'aplicació desa com a molt cada 40 segons (i de seguida en resoldre o saltar un exercici), així que una classe de 30 alumnes en fa servir una petita part.
- Quan caduqui el token, en crees un de nou (pas 2) i el canvies a `GITHUB_TOKEN`; no es perd res.
- Les consultes i sentències de referència són dins `hotel-sql/exercicis.js`, que és públic: un alumne amb coneixements les podria trobar.
