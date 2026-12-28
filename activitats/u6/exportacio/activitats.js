/* Tema 6 · Activitats 5 · Exportació de dades (apartat 6.5)
 * Quinze activitats de dificultat creixent. Les pràctiques es fan al laboratori d'exportació (activitats/export):
 * un terminal, MySQL Workbench i un explorador de fitxers simulats dins del navegador de cada alumne, amb una mostra
 * de la base de dades cadena. No es toca cap base de dades real: tots els alumnes poden treballar alhora.
 * Passos 'lab': comprova(estat, ExportSim) valida el que ha fet l'alumne (fitxers generats i registre d'accions).
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const X = () => self.ExportSim;
  const HOME = '/home/alumne';
  const ko = msg => ({ ok: false, msg }), buit = msg => ({ buit: true, msg });
  const fc = (st, p) => X().fitxerClient(st, p);
  const fsv = (st, p) => X().fitxerServidor(st, p);
  const dump = f => X().analitzaDump(f ? f.text : '');
  const linies = f => X().liniesDe(f);
  const AVUI = st => st.avui;
  // fitxer que generaria una consulta canònica amb INTO OUTFILE, en un servidor nou
  function esperatOutfile(sql) { const r = X().nouEstat({}); const o = X().sentencia(r, sql, { usuari: 'root', db: 'cadena' }); return o.outfile ? r.server.fs[o.outfile].text : null; }
  function resultat(sql) { const r = X().nouEstat({}); return X().sentencia(r, sql, { usuari: 'root', db: 'cadena' }); }
  const cap = (st, f) => X().darrer(st, f);
  const pre = s => '<pre>' + String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>';
  // executa ordres al terminal del laboratori (per a «Mostra la solució»)
  const ordres = (...ls) => lab => { lab.mostra('terminal'); ls.forEach(l => lab.term.executa(l, { password: 'root' })); };
  const COMPROVA_DUMP = (a, msg) => a.esDump ? null : msg;

  const CSV_AGENCIA = 'codi_client;nom;cognoms;pais;telefon_alternatiu;data_naixement\r\n2;"Alberto";"Romero López";"Espanya";\\N;1994-08-27\r\n3;"Lieke";"de Boer";"Països Baixos";\\N;1971-10-09\r\n18;"Karl";"Andersson";"Suècia";"+46 79 644 97 09";1972-04-27\r\n';
  const vis = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\r\n/g, '<span class="inv">␍¶</span>\n');

  const LAB_T = { eines: ['terminal', 'fitxers'], inici: 'terminal' };

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'x1', titol: 'SQL o CSV?', icona: '🧭', xp: 30, resum: 'Tria el format adequat per a cada necessitat d\'exportació.',
      intro: 'Exportar és treure dades d\'una base de dades cap a un fitxer o un altre sistema. Abans de triar l\'eina, cal triar el format: una còpia lògica en SQL o un fitxer de dades com el CSV.',
      passos: [
        { tipus: 'tria', opcions: ['SQL (mysqldump)', 'CSV o JSON'],
          enunciat: 'Quin format faries servir en cada cas?',
          elements: ['La còpia de seguretat de cada nit de la base de dades', 'Passar la base de dades a un servidor nou amb MySQL 8.0', 'Enviar el llistat de clients a una empresa de màrqueting',
                     'Obrir les vendes del mes amb un full de càlcul', 'Guardar el CREATE TABLE de cada taula al repositori Git', 'Servir les reserves a una aplicació web a través d\'una API'],
          ok: [0, 0, 1, 1, 0, 1],
          pista: 'Si el destinatari és un altre MySQL, SQL. Si és una persona o un altre programa, CSV o JSON.',
          explica: 'Còpies, migracions i esquemes van en SQL perquè conserven l\'estructura i es restauren amb una ordre. Persones, fulls de càlcul i altres programes reben CSV o JSON.' },
        { tipus: 'tria', opcions: ['Fitxer SQL', 'Fitxer CSV'],
          enunciat: 'De quin tipus de fitxer és cada característica?',
          elements: ['Conté els CREATE TABLE amb les claus i els índexs', 'Tot és text: qui el rep ha d\'interpretar els tipus', 'Es restaura executant-lo amb una sola ordre', 'S\'obre directament amb un full de càlcul', 'Pot tenir totes les taules en un sol fitxer', 'Els NULL poden ser \\N, una cel·la buida o «NULL»'],
          ok: [0, 1, 0, 1, 0, 1],
          pista: 'Repassa la taula comparativa de l\'apartat 5.1.',
          explica: 'El fitxer SQL és un programa que reconstrueix la base de dades; el CSV és només una taula de text que no diu ni els tipus ni com es representen els NULL.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Quina d\'aquestes és una còpia <b>lògica</b>?',
          ops: ['Un fitxer .sql generat amb mysqldump', 'Els fitxers .ibd copiats de la carpeta de dades', 'Una còpia feta amb Percona XtraBackup', 'Una imatge del disc sencer del servidor'],
          pista: 'Lògica: descriu les dades amb un format independent dels fitxers interns.',
          explica: 'mysqldump escriu sentències SQL: és més lent que una còpia física, però és llegible, portable entre versions i permet copiar només una part.' }
      ] },
    /* 2 ------------------------------------------------------------------ */
    { id: 'x2', titol: 'Un CSV no porta el manual', icona: '📄', xp: 35, resum: 'Llegeix un CSV caràcter a caràcter i dedueix-ne totes les decisions.',
      intro: 'Una agència ens ha enviat aquest fitxer. Els símbols <code>␍¶</code> marquen el final de cada línia.',
      passos: [
        { tipus: 'match', html: '<pre class="lab-csv">' + vis(CSV_AGENCIA) + '</pre>',
          enunciat: 'Per a cada decisió del format, tria quin valor té aquest fitxer.',
          elements: ['Separador de camps', 'Delimitador de text', 'Fi de línia', 'Representació dels NULL', 'Format de les dates', 'Capçalera'],
          opcions: ['; (punt i coma)', '" (cometa doble), només en els textos', '\\r\\n (Windows)', '\\N (convenció de MySQL)', 'ISO 8601 (AAAA-MM-DD)', 'Sí, a la primera fila', ', (coma)', '\\n (Linux i macOS)', 'Cel·la buida', 'dd/mm/aaaa'],
          ok: [0, 1, 2, 3, 4, 5],
          pista: 'Mira la línia de Karl Andersson: és l\'única amb telèfon.',
          explica: 'Totes aquestes decisions s\'han d\'acordar entre qui exporta i qui importa. Aquí els NULL surten com a <code>\\N</code> i les dates en format ISO, que és el que fa MySQL per defecte.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'L\'agència obrirà el fitxer amb un full de càlcul en català. Què veurà a la cel·la del telèfon de l\'Alberto?',
          ops: ['El text \\N, tal com és al fitxer', 'Una cel·la buida, perquè és NULL', 'El text NULL, en majúscules', 'Un error de format a tota la fila'],
          pista: 'Els fulls de càlcul no coneixen les convencions de MySQL.',
          explica: '<code>\\N</code> només el torna a llegir com a NULL un <code>LOAD DATA</code> de MySQL. Per a un altre programa, s\'ha de decidir i documentar una altra representació.' },
        { tipus: 'tria', opcions: ['Cal documentar-ho', 'Ja ho diu el CSV'],
          enunciat: 'Què ha d\'acompanyar el fitxer perquè l\'altra empresa el pugui fer servir sense equivocar-se?',
          elements: ['Quin separador i quin delimitador fa servir', 'La codificació (UTF-8, ISO-8859-1…)', 'Com es representen els NULL', 'El tipus de dades de cada columna', 'Els noms de les columnes'],
          ok: [0, 0, 0, 0, 1],
          pista: 'Un CSV només porta, com a molt, una fila amb els noms.',
          explica: 'Una bona exportació a CSV deixa per escrit separador, delimitador, codificació, decimals, dates, NULL i tipus. Els noms ja hi són si hi ha capçalera.' }
      ] },
    /* 3 ------------------------------------------------------------------ */
    { id: 'x3', titol: 'Workbench: Data Export', icona: '🐬', xp: 40, resum: 'Fes una còpia completa de la base de dades amb l\'assistent de Workbench.',
      intro: 'A MySQL Workbench, el menú <b>Server › Data Export</b> genera còpies en SQL. Fa servir mysqldump per sota.',
      lab: { eines: ['workbench', 'fitxers'], wb: ['dataexport'] },
      passos: [
        { tipus: 'lab',
          enunciat: 'Fes una còpia de <b>tota</b> la base de dades <code>cadena</code> en <b>un sol fitxer</b>, <code>~/copies/cadena_completa.sql</code>, que es pugui restaurar sola (amb el <code>CREATE DATABASE</code>) i que inclogui els procediments, els esdeveniments i els disparadors.',
          comprova(st) {
            const f = fc(st, '~/copies/cadena_completa.sql');
            if (!f) { const e = cap(st, x => x.tipus === 'wbexport'); return e ? ko(e.cfg.sortida === 'carpeta' ? 'Has exportat a una carpeta (Dump Project Folder): es demana un sol fitxer (Self-Contained File).' : 'No trobo ~/copies/cadena_completa.sql. Revisa el camí (Path) del fitxer.') : buit('Encara no has fet cap exportació. Obre Server › Data Export i prem Start Export.'); }
            const a = dump(f);
            if (a.taules.length < 4 || a.dadesDe.length < 4) return ko('Al fitxer hi falten taules o dades: n\'hi ha d\'haver quatre, amb estructura i dades.');
            if (!a.creaDb.includes('cadena')) return ko('El fitxer no té el CREATE DATABASE: no es podria restaurar sol. Busca l\'opció que l\'hi afegeix.');
            const falta = [!a.rutines && 'els procediments', !a.events && 'els esdeveniments', !a.triggers && 'els disparadors'].filter(Boolean);
            if (falta.length) return ko('Al fitxer hi falten ' + falta.join(', ') + '. Per defecte no s\'exporten.');
            return true;
          },
          pista: 'Self-Contained File, <b>Include Create Schema</b> i les tres caselles d\'<b>Objects to Export</b>.',
          solucio: '<ul><li>Schema <code>cadena</code>, totes les taules, <i>Dump Structure and Data</i>.</li><li>Marca <i>Dump Stored Procedures and Functions</i>, <i>Dump Events</i> i <i>Dump Triggers</i>.</li><li><i>Export to Self-Contained File</i>: <code>~/copies/cadena_completa.sql</code>, amb <i>Include Create Schema</i>.</li><li><i>Start Export</i>.</li></ul>',
          fes(lab, st) { X().wbDataExport(st, { db: 'cadena', taules: ['Clients', 'Hotels', 'Reserves', 'Serveis'], tipus: 'tot', rutines: true, events: true, triggers: true, sortida: 'fitxer', path: '~/copies/cadena_completa.sql', createSchema: true }); },
          explica: 'La línia <code>Running: mysqldump …</code> del registre mostra l\'ordre equivalent: <code>--routines --events --databases "cadena"</code>, i sense <code>--skip-triggers</code>.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Quan triaries <i>Export to Dump Project Folder</i> en lloc d\'un sol fitxer?',
          ops: ['Si vull poder restaurar les taules d\'una en una', 'Si vull que el fitxer tingui el CREATE DATABASE', 'Si la base de dades té procediments i disparadors', 'Si vull una còpia que ocupi menys espai al disc'],
          pista: 'Mira què genera cada opció.',
          explica: 'La carpeta té un fitxer .sql per taula, útil per restaurar-ne només una. El fitxer únic és més còmode per a una còpia completa.' },
        { tipus: 'match',
          enunciat: 'Workbench mostra aquests problemes a <i>Export Progress</i>. Quina n\'és la causa?',
          elements: ['Unknown table \'COLUMN_STATISTICS\' in information_schema', 'La còpia restaurada no té el procediment sp_reserves_hotel', 'you need (at least one of) the PROCESS privilege(s)', 'El fitxer no té el CREATE DATABASE ni el USE'],
          opcions: ['Versions diferents de mysqldump i del servidor', 'No s\'ha marcat Dump Stored Procedures', 'Permisos insuficients de l\'usuari', 'No s\'ha marcat Include Create Schema', 'El disc del servidor és ple'],
          ok: [0, 1, 2, 3],
          pista: 'Repassa el quadre «Problemes freqüents amb Data Export».',
          explica: 'L\'error de COLUMN_STATISTICS es resol desactivant l\'opció <code>column-statistics</code> a les opcions avançades; els altres, marcant les opcions o donant els permisos que calen.' }
      ] },
    /* 4 ------------------------------------------------------------------ */
    { id: 'x4', titol: 'Table Data Export Wizard', icona: '🧙', xp: 45, resum: 'Exporta una taula a CSV i a JSON amb l\'assistent de Workbench.',
      intro: 'Per exportar una sola taula a CSV o JSON, Workbench té l\'assistent <b>Table Data Export Wizard</b>: s\'obre amb el botó dret sobre la taula, al navegador d\'esquemes.',
      lab: { eines: ['workbench', 'fitxers'], wb: ['tablewizard'] },
      passos: [
        { tipus: 'lab',
          enunciat: 'Exporta les columnes <code>codi_servei</code>, <code>nom</code> i <code>preu</code> de <b>tots</b> els serveis a <code>~/Documents/tarifa.csv</code>, separades per punt i coma i amb la fila de capçalera.',
          comprova(st) {
            const e = cap(st, x => x.tipus === 'wbtable' && x.path === HOME + '/Documents/tarifa.csv');
            if (!e) return cap(st, x => x.tipus === 'wbtable') ? ko('L\'exportació no s\'ha desat a ~/Documents/tarifa.csv.') : buit('Encara no has exportat res. Fes clic a la taula Serveis i tria Table Data Export Wizard.');
            if (e.cfg.taula !== 'Serveis') return ko('Has exportat la taula ' + e.cfg.taula + ', no Serveis.');
            if (e.cfg.format !== 'csv') return ko('Ha de ser un CSV.');
            if (e.cols.join(',') !== 'codi_servei,nom,preu') return ko('Les columnes no són les demanades: has exportat ' + e.cols.join(', ') + '.');
            if (e.files !== 15) return ko('El fitxer té ' + e.files + ' files de dades i n\'hi ha d\'haver 15: revisa l\'offset i el límit.');
            if (e.cfg.sep !== ';') return ko('El separador no és el punt i coma.');
            if (!e.cfg.capcalera) return ko('Falta la fila de capçalera.');
            return true;
          },
          pista: 'Al primer pas de l\'assistent es trien les columnes; al segon, el camí, el format i el separador.',
          solucio: '<ul><li>Clic a <code>Serveis</code> › <i>Table Data Export Wizard</i>. Deixa marcades només <code>codi_servei</code>, <code>nom</code> i <code>preu</code>, sense offset ni límit.</li><li>File Path <code>~/Documents/tarifa.csv</code>, format csv, Field Separator <code>;</code>, amb capçalera.</li></ul>',
          fes(lab, st) { X().wbTableExport(st, { db: 'cadena', taula: 'Serveis', cols: ['codi_servei', 'nom', 'preu'], format: 'csv', path: '~/Documents/tarifa.csv', sep: ';', enclose: '"', eol: 'LF', capcalera: true }); },
          explica: 'Obre el fitxer a la pestanya Fitxers per veure com ha quedat: els textos entre cometes, els números sense.' },
        { tipus: 'lab',
          enunciat: 'Ara exporta <b>tots</b> els hotels (totes les columnes) en format <b>JSON</b> a <code>~/Documents/hotels.json</code>.',
          comprova(st) {
            const e = cap(st, x => x.tipus === 'wbtable' && x.path === HOME + '/Documents/hotels.json');
            if (!e) return buit('No trobo ~/Documents/hotels.json.');
            if (e.cfg.taula !== 'Hotels') return ko('Has exportat la taula ' + e.cfg.taula + ', no Hotels.');
            if (e.cfg.format !== 'json') return ko('El format ha de ser JSON.');
            if (e.cols.length !== 5 || e.files !== 6) return ko('Hi han de ser les 5 columnes i els 6 hotels.');
            return true;
          },
          pista: 'Torna a obrir l\'assistent des de la taula Hotels i tria el format json.',
          solucio: '<p>Clic a <code>Hotels</code> › <i>Table Data Export Wizard</i> › totes les columnes › File Path <code>~/Documents/hotels.json</code>, format <i>json</i>.</p>',
          fes(lab, st) { X().wbTableExport(st, { db: 'cadena', taula: 'Hotels', format: 'json', path: '~/Documents/hotels.json' }); },
          explica: 'Cada fila és un objecte amb els noms de les columnes com a claus. Els números no porten cometes: el JSON conserva millor els tipus que el CSV.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'On s\'escriuen els fitxers d\'aquest assistent?',
          ops: ['A l\'ordinador on s\'executa Workbench', 'Al servidor, a la carpeta de secure_file_priv', 'Al servidor, a la carpeta de dades de MySQL', 'A la carpeta temporal /tmp del servidor'],
          pista: 'Mira la pestanya Fitxers.',
          explica: 'Workbench llegeix les dades i escriu el fitxer al client. Per això no cal el privilegi FILE ni accés al disc del servidor.' }
      ] },
    /* 5 ------------------------------------------------------------------ */
    { id: 'x5', titol: 'Exporta el resultat d\'una consulta', icona: '💾', xp: 50, resum: 'Exporta el resultat d\'una consulta i compte amb el límit de files.',
      intro: 'La manera més flexible d\'exportar dades filtrades és fer la consulta a l\'editor de Workbench i desar-ne el resultat amb el botó <b>💾 Export…</b> de la graella. Un company ha fet servir aquest ordinador abans que tu.',
      escenari: { wb: { limit: 10 } },
      lab: { eines: ['workbench', 'fitxers'], wb: ['sql'] },
      passos: [
        { tipus: 'lab',
          enunciat: 'Exporta <b>totes</b> les reserves amb data d\'entrada de <b>2026</b> (<code>codi_reserva</code>, <code>codi_hotel</code>, <code>data_entrada</code> i <code>import_final</code>, per ordre de data) a <code>~/Documents/reserves_2026.csv</code>, en format <i>CSV (; separated)</i>.',
          comprova(st) {
            const e = cap(st, x => x.tipus === 'recordset' && x.path === HOME + '/Documents/reserves_2026.csv');
            if (!e) return cap(st, x => x.tipus === 'recordset') ? ko('El resultat no s\'ha desat a ~/Documents/reserves_2026.csv.') : buit('Encara no has exportat cap resultat. Executa la consulta i prem 💾 Export….');
            if (e.fmt !== 'csv;') return ko('El format ha de ser CSV (; separated).');
            if (e.cols.length !== 4 || !['codi_reserva', 'codi_hotel', 'data_entrada', 'import_final'].every(c => e.cols.includes(c))) return ko('Les columnes del resultat no són les quatre demanades.');
            if (e.limitat && e.files < 20) return ko('El fitxer només té ' + e.files + ' files. Mira el desplegable «Limit to» de l\'editor: Workbench ha afegit un LIMIT a la consulta.');
            if (e.files !== 20) return ko('El fitxer té ' + e.files + ' files i n\'hi ha d\'haver 20 (les reserves que comencen el 2026). Revisa el WHERE.');
            const f = fc(st, e.path); const ls = linies(f).slice(1).map(l => l.split(';')[2]);
            if (ls.some((d, i) => i && d < ls[i - 1])) return ko('Les reserves no estan ordenades per data d\'entrada.');
            return true;
          },
          pista: 'Si el fitxer té menys files de les que esperes, mira el desplegable <b>Limit to</b> de l\'editor.',
          solucio: pre('SELECT codi_reserva, codi_hotel, data_entrada, import_final\nFROM Reserves\nWHERE YEAR(data_entrada) = 2026\nORDER BY data_entrada;') + '<p>Amb <i>Limit to: Don\'t Limit</i>. Després 💾 Export… › <code>~/Documents/reserves_2026.csv</code> › <i>CSV (; separated)</i>.</p>',
          fes(lab, st) { st.wb.limit = 0; const r = X().wbExecuta(st, 'SELECT codi_reserva, codi_hotel, data_entrada, import_final FROM Reserves WHERE YEAR(data_entrada) = 2026 ORDER BY data_entrada;', st.wb); X().wbRecordset(st, r.res, 'csv;', '~/Documents/reserves_2026.csv'); },
          explica: 'Workbench afegeix <code>LIMIT 0, N</code> a les consultes de l\'editor. Si no t\'hi fixes, exportes només les primeres N files sense cap avís.' },
        { tipus: 'lab',
          enunciat: 'Una aplicació web vol els serveis <b>premium</b> en JSON. Desa a <code>~/Documents/premium.json</code> el resultat d\'una consulta amb <code>codi_servei</code>, <code>nom</code> i <code>preu</code> dels serveis de tipus <code>premium</code>, amb el format <i>JSON</i>.',
          comprova(st) {
            const e = cap(st, x => x.tipus === 'recordset' && x.path === HOME + '/Documents/premium.json');
            if (!e) return buit('No trobo ~/Documents/premium.json.');
            if (e.fmt !== 'json') return ko('El format ha de ser JSON.');
            if (e.files !== 4) return ko('Hi ha d\'haver 4 serveis premium i n\'has exportat ' + e.files + '.');
            if (e.cols.length !== 3) return ko('Han de ser tres columnes: codi_servei, nom i preu.');
            return true;
          },
          pista: '<code>WHERE tipus = \'premium\'</code>, i al desar tria el format JSON.',
          solucio: pre('SELECT codi_servei, nom, preu FROM Serveis WHERE tipus = \'premium\';') + '<p>💾 Export… › <code>~/Documents/premium.json</code> › JSON.</p>',
          fes(lab, st) { const r = X().wbExecuta(st, 'SELECT codi_servei, nom, preu FROM Serveis WHERE tipus = \'premium\';', st.wb); X().wbRecordset(st, r.res, 'json', '~/Documents/premium.json'); },
          explica: 'També es pot generar el JSON directament amb SQL: <code>SELECT JSON_ARRAYAGG(JSON_OBJECT(\'codi\', codi_servei, \'nom\', nom, \'preu\', preu)) FROM Serveis WHERE tipus = \'premium\';</code> Prova-ho a l\'editor.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Has d\'exportar un milió de files. Què és millor?',
          ops: ['INTO OUTFILE o el client mysql per terminal', 'La graella de Workbench amb Limit to 1000', 'Copiar la graella i enganxar-la en un fitxer', 'Fer mil consultes amb LIMIT i OFFSET'],
          pista: 'La graella de Workbench carrega totes les files a la memòria del client.',
          explica: 'Per a exportacions grans, desactiva el límit o, millor, fes servir <code>INTO OUTFILE</code> o el client de línia d\'ordres.' }
      ] },
    /* 6 ------------------------------------------------------------------ */
    { id: 'x6', titol: 'Primeres ordres de mysqldump', icona: '⌨️', xp: 55, resum: 'Fes còpies amb mysqldump des del terminal.',
      intro: 'mysqldump és el programa de línia d\'ordres que genera còpies en SQL. Escriu el resultat per la sortida estàndard: per desar-lo, es redirigeix a un fitxer amb <code>&gt;</code>. L\'usuari és <code>root</code> i la contrasenya, <code>root</code> (la demana <code>-p</code>).',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Fes una còpia de la base de dades <code>cadena</code> (estructura i dades de totes les taules) al fitxer <code>~/cadena.sql</code>.',
          comprova(st) {
            const f = fc(st, '~/cadena.sql');
            if (!f) { const e = cap(st, x => x.tipus === 'mysqldump'); return e ? ko(e.stdout ? 'L\'ordre ha escrit la còpia a la pantalla: redirigeix-la al fitxer amb > cadena.sql.' : 'No trobo ~/cadena.sql.') : buit('Encara no has executat mysqldump.'); }
            const a = dump(f);
            if (!a.esDump || !a.taules.length) return ko('~/cadena.sql no sembla una còpia de mysqldump.');
            if (a.taules.length !== 4 || a.dadesDe.length !== 4) return ko('La còpia ha de tenir l\'estructura i les dades de les quatre taules.');
            return true;
          },
          pista: '<code>mysqldump -u usuari -p base_de_dades &gt; fitxer.sql</code>',
          solucio: pre('mysqldump -u root -p cadena > cadena.sql'),
          fes: ordres('mysqldump -u root -p cadena > cadena.sql'),
          explica: 'Mira el fitxer a la pestanya Fitxers o amb <code>head -n 30 cadena.sql</code>.' },
        { tipus: 'lab',
          enunciat: 'Ara fes una còpia que es pugui restaurar sola, amb <code>CREATE DATABASE</code> i <code>USE</code>, a <code>~/cadena_db.sql</code>.',
          comprova(st) {
            const f = fc(st, '~/cadena_db.sql'); if (!f) return buit('No trobo ~/cadena_db.sql.');
            const a = dump(f);
            if (!a.creaDb.includes('cadena') || !a.use) return ko('El fitxer no té el CREATE DATABASE i el USE. Quina opció de mysqldump els afegeix?');
            if (a.taules.length !== 4) return ko('Hi han de ser les quatre taules.');
            return true;
          },
          pista: 'Hi ha una opció que fa que els noms que hi ha darrere siguin bases de dades senceres.',
          solucio: pre('mysqldump -u root -p --databases cadena > cadena_db.sql'),
          fes: ordres('mysqldump -u root -p --databases cadena > cadena_db.sql'),
          explica: 'Amb <code>--databases</code>, el fitxer crea la base de dades si no existeix i hi entra amb <code>USE</code>.' },
        { tipus: 'lab',
          enunciat: 'Exporta només les taules <code>Hotels</code> i <code>Serveis</code> a <code>~/hotels_serveis.sql</code>.',
          comprova(st) {
            const f = fc(st, '~/hotels_serveis.sql'); if (!f) return buit('No trobo ~/hotels_serveis.sql.');
            const a = dump(f);
            if (a.taules.slice().sort().join(',') !== 'Hotels,Serveis') return ko('El fitxer conté les taules ' + (a.taules.join(', ') || 'cap') + ': n\'hi ha d\'haver només Hotels i Serveis.');
            return true;
          },
          pista: 'Les taules s\'escriuen darrere del nom de la base de dades, separades per espais.',
          solucio: pre('mysqldump -u root -p cadena Hotels Serveis > hotels_serveis.sql'),
          fes: ordres('mysqldump -u root -p cadena Hotels Serveis > hotels_serveis.sql'),
          explica: 'Els noms que hi ha després de la base de dades són taules (sense <code>--databases</code>).' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Vols restaurar la còpia amb un altre nom, <code>cadena_proves</code>. Quin fitxer pots fer servir?',
          ops: ['cadena.sql, creant abans la base de dades', 'cadena_db.sql, sense haver de crear res abans', 'Tots dos funcionen igual de bé, sense fer res', 'Cap: mysqldump no permet canviar el nom'],
          pista: 'Què fa el USE `cadena` de cadena_db.sql?',
          explica: '<code>cadena.sql</code> no diu en quina base de dades va: es restaura amb <code>mysql cadena_proves &lt; cadena.sql</code>. <code>cadena_db.sql</code> sempre torna a <code>cadena</code>.' }
      ] },
    /* 7 ------------------------------------------------------------------ */
    { id: 'x7', titol: 'Anatomia d\'un fitxer de mysqldump', icona: '🔬', xp: 55, resum: 'Entén cada part del fitxer que genera mysqldump.',
      intro: 'Val la pena obrir un fitxer de mysqldump i entendre\'l. Aquest és un fragment real de la còpia de la taula Serveis, feta amb MySQL 8.0.',
      passos: [
        { tipus: 'match',
          html: '<pre class="lab-csv">/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;\n/*!50503 SET NAMES utf8mb4 */;\n/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;\nDROP TABLE IF EXISTS `Serveis`;\nCREATE TABLE `Serveis` ( … ) ENGINE=InnoDB AUTO_INCREMENT=16 …;\nLOCK TABLES `Serveis` WRITE;\nINSERT INTO `Serveis` VALUES (1,\'Wi-Fi d\\\'alta velocitat\',0.00,…),(2,\'Esmorzar bufet\',16.00,…),…;\nUNLOCK TABLES;</pre>',
          enunciat: 'Per a què serveix cada part?',
          elements: ['/*!40101 … */', 'SET NAMES utf8mb4', 'FOREIGN_KEY_CHECKS=0', 'DROP TABLE IF EXISTS', 'LOCK TABLES … WRITE', 'INSERT … VALUES (…),(…)'],
          opcions: ['Comentari condicional: MySQL l\'executa segons la versió', 'Que els accents arribin bé en restaurar', 'Crear les taules en qualsevol ordre sense errors de claus foranes', 'Esborrar la taula si ja existeix al destí', 'Bloquejar la taula mentre s\'insereix', 'Inserció estesa: moltes files en una sentència', 'Comprovar que no hi ha files duplicades'],
          ok: [0, 1, 2, 3, 4, 5],
          pista: 'Repassa la taula de l\'apartat 5.3, «Anatomia del fitxer generat».',
          explica: 'Cada part prepara la restauració perquè sigui ràpida i no falli. Al final, el fitxer torna a deixar les variables com estaven.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Restaures aquesta còpia en un servidor on la taula <code>Serveis</code> ja té 40 serveis. Què passa?',
          ops: ['La taula es reemplaça: queden només els 15 de la còpia', 'S\'afegeixen els 15 serveis als 40 que ja hi havia abans', 'Dona error perquè la taula ja existeix al servidor', 'Només s\'insereixen els serveis que encara no hi eren'],
          pista: 'Quina és la primera sentència de la taula?',
          explica: '<code>DROP TABLE IF EXISTS</code> esborra la taula abans de crear-la. Per evitar-ho existeix <code>--skip-add-drop-table</code>.' },
        { tipus: 'number',
          enunciat: 'La taula Serveis té 15 files. Amb les opcions per defecte, quantes sentències <code>INSERT</code> hi ha al fitxer?',
          ok: 1, unitat: 'INSERT',
          pista: '<code>--extended-insert</code> és actiu per defecte.',
          explica: 'Una sola sentència amb les 15 files. Amb <code>--skip-extended-insert</code> n\'hi hauria 15, una per fila.' }
      ] },
    /* 8 ------------------------------------------------------------------ */
    { id: 'x8', titol: 'Les opcions de mysqldump', icona: '🎛️', xp: 60, resum: 'Combina opcions per exportar només el que cal.',
      intro: 'Les opcions de mysqldump permeten triar què s\'exporta i com s\'escriu. Usuari <code>root</code>, contrasenya <code>root</code>.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Exporta <b>només l\'estructura</b> (cap dada) de tota la base de dades <code>cadena</code> a <code>~/estructura.sql</code>, per guardar-la al repositori Git.',
          comprova(st) {
            const f = fc(st, '~/estructura.sql'); if (!f) return buit('No trobo ~/estructura.sql.');
            const a = dump(f);
            if (a.dadesDe.length) return ko('El fitxer té dades (INSERT). Es demana només l\'estructura.');
            if (a.taules.length !== 4) return ko('Hi han de ser els CREATE TABLE de les quatre taules.');
            return true;
          },
          pista: 'Mira la taula d\'opcions importants: n\'hi ha una que treu les dades.',
          solucio: pre('mysqldump -u root -p --no-data cadena > estructura.sql'),
          fes: ordres('mysqldump -u root -p --no-data cadena > estructura.sql'),
          explica: '<code>--no-data</code> (o <code>-d</code>). L\'oposada és <code>--no-create-info</code> (<code>-t</code>): només dades.' },
        { tipus: 'lab',
          enunciat: 'Exporta només les <b>dades</b> dels serveis de més de 80 € a <code>~/serveis_cars.sql</code>, amb <b>una sentència INSERT per fila</b> i amb els <b>noms de les columnes</b> a cada INSERT.',
          comprova(st) {
            const f = fc(st, '~/serveis_cars.sql'); if (!f) return buit('No trobo ~/serveis_cars.sql.');
            const a = dump(f);
            if (a.taules.length) return ko('El fitxer té CREATE TABLE: es demanen només les dades.');
            if (a.dadesDe.join() !== 'Serveis') return ko('Hi han de ser només les dades de la taula Serveis.');
            if (a.files.Serveis !== 3) return ko('Hi ha ' + (a.files.Serveis || 0) + ' serveis i n\'hi ha d\'haver 3 (els de més de 80 €). Revisa la condició.');
            if ((f.text.match(/^INSERT INTO/gm) || []).length !== 3) return ko('Ha d\'haver-hi una sentència INSERT per fila.');
            if (!a.complete) return ko('Els INSERT no porten els noms de les columnes.');
            return true;
          },
          pista: 'Necessites quatre opcions: només dades, filtre de files, una sentència per fila i noms de columnes.',
          solucio: pre('mysqldump -u root -p --no-create-info --skip-extended-insert --complete-insert \\\n          --where="preu > 80" cadena Serveis > serveis_cars.sql'),
          fes: ordres('mysqldump -u root -p --no-create-info --skip-extended-insert --complete-insert --where="preu > 80" cadena Serveis > serveis_cars.sql'),
          explica: 'És l\'exemple dels apunts: <code>--no-create-info --skip-extended-insert --complete-insert --where="preu &gt; 80"</code>.' },
        { tipus: 'lab',
          enunciat: 'Per a un entorn de proves, exporta l\'estructura i les dades de la taula <code>Reserves</code>, però només les reserves amb data d\'entrada de <b>2026</b>, a <code>~/reserves_2026.sql</code>.',
          comprova(st) {
            const f = fc(st, '~/reserves_2026.sql'); if (!f) return buit('No trobo ~/reserves_2026.sql.');
            const a = dump(f);
            if (a.taules.join() !== 'Reserves') return ko('Hi ha de ser l\'estructura de la taula Reserves (i cap altra).');
            if (a.files.Reserves !== 20) return ko('Hi ha ' + (a.files.Reserves || 0) + ' reserves i n\'hi ha d\'haver 20. Revisa la condició del --where.');
            return true;
          },
          pista: '<code>--where</code> admet qualsevol condició SQL, per exemple amb <code>YEAR()</code>.',
          solucio: pre('mysqldump -u root -p cadena Reserves --where="YEAR(data_entrada)=2026" > reserves_2026.sql'),
          fes: ordres('mysqldump -u root -p cadena Reserves --where="YEAR(data_entrada)=2026" > reserves_2026.sql'),
          explica: 'La condició s\'aplica a totes les taules exportades. Per això es fa servir amb una sola taula o amb columnes que tinguin totes.' },
        { tipus: 'tria', opcions: ['Bona idea', 'Mala idea'],
          enunciat: 'Opcions per a una còpia d\'un servidor en ús amb taules InnoDB:',
          elements: ['--single-transaction', '--skip-add-drop-table per no destruir dades per error', '--where="1=1 LIMIT 100" per fer-la més ràpida', '--default-character-set=utf8mb4', '--no-data, perquè ocupa menys'],
          ok: [0, 0, 1, 0, 1],
          pista: 'Una còpia de seguretat ha de tenir totes les dades.',
          explica: '<code>--single-transaction</code> fa una còpia coherent sense bloquejar. Una còpia sense dades o amb files retallades no és una còpia de seguretat.' }
      ] },
    /* 9 ------------------------------------------------------------------ */
    { id: 'x9', titol: 'Una còpia de seguretat com cal', icona: '🛡️', xp: 70, resum: 'Una còpia completa, coherent, comprimida i amb la data al nom.',
      intro: 'Les còpies automàtiques les fa un usuari amb només els permisos necessaris: <code>copies</code> (contrasenya <code>copies</code>). Pots escriure la data d\'avui amb <code>$(date +%F)</code>.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          enunciat: 'Amb l\'usuari <code>copies</code>, fes una còpia de seguretat de <code>cadena</code> que: es restauri sola; sigui coherent sense bloquejar les taules; inclogui procediments, disparadors i esdeveniments; faci servir <code>utf8mb4</code>; i quedi <b>comprimida amb gzip</b> a <code>~/copies/cadena_AAAA-MM-DD.sql.gz</code> amb la data d\'avui. No escriguis la contrasenya a l\'ordre.',
          comprova(st) {
            const p = '~/copies/cadena_' + AVUI(st) + '.sql.gz', f = fc(st, p);
            if (!f) { const g = Object.keys(st.client.fs).find(k => /\.sql\.gz$/.test(k)); return g ? ko('Hi ha ' + g.replace(HOME, '~') + ', però el fitxer s\'ha de dir ' + p + ' (amb la data d\'avui).') : buit('No trobo ' + p + '.'); }
            if (!f.gz) return ko('El fitxer no està comprimit: passa la sortida per gzip (| gzip > …).');
            const a = dump(f);
            const e = cap(st, x => x.tipus === 'mysqldump' && x.ok);
            if (e && e.usuari !== 'copies') return ko('La còpia l\'ha de fer l\'usuari copies, no ' + e.usuari + '.');
            if (e && e.passEnLinia) return ko('Has escrit la contrasenya a l\'ordre: queda a l\'historial. Fes servir -p sol i escriu-la quan te la demani.');
            if (!a.creaDb.includes('cadena')) return ko('La còpia no es pot restaurar sola: falta el CREATE DATABASE (--databases).');
            if (a.lock) return ko('La còpia bloqueja les taules (LOCK TABLES). Quina opció fa una còpia coherent dins d\'una transacció?');
            const falta = [!a.rutines && 'procediments (--routines)', !a.events && 'esdeveniments (--events)', !a.triggers && 'disparadors'].filter(Boolean);
            if (falta.length) return ko('Hi falten ' + falta.join(', ') + '.');
            if (a.setNames !== 'utf8mb4') return ko('La còpia no fa servir utf8mb4.');
            if (a.taules.length !== 4 || a.dadesDe.length !== 4) return ko('Hi han de ser les quatre taules amb les dades.');
            return true;
          },
          pista: 'És l\'ordre de l\'apartat «Una còpia de seguretat com cal». Recorda <code>-u copies -p</code>, i que la sortida va a <code>gzip</code> amb una canonada (<code>|</code>).',
          solucio: pre('mysqldump -u copies -p \\\n  --single-transaction --routines --triggers --events \\\n  --default-character-set=utf8mb4 \\\n  --databases cadena | gzip > ~/copies/cadena_$(date +%F).sql.gz'),
          fes(lab) { lab.mostra('terminal'); lab.term.executa('mysqldump -u copies -p --single-transaction --routines --triggers --events --default-character-set=utf8mb4 --databases cadena | gzip > ~/copies/cadena_$(date +%F).sql.gz', { password: 'copies' }); },
          explica: 'Comprova-la amb <code>ls -l copies</code> i <code>zcat copies/cadena_$(date +%F).sql.gz | head -n 40</code>. Fixa\'t en la mida: el text SQL es comprimeix molt.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Per què no és bona idea escriure <code>-pcopies</code> en un script de còpies?',
          ops: ['Queda a l\'historial i altres usuaris la veuen amb ps', 'Perquè mysqldump no accepta la contrasenya enganxada', 'Perquè la còpia queda xifrada amb aquella contrasenya', 'Perquè cada còpia demanaria canviar la contrasenya'],
          pista: 'Recorda l\'avís que surt: <i>Using a password on the command line interface can be insecure</i>.',
          explica: 'Les credencials es guarden en un fitxer d\'opcions protegit (<code>~/.my.cnf</code> amb permisos 600, secció <code>[mysqldump]</code>) o amb <code>mysql_config_editor</code>, que les desa xifrades.' },
        { tipus: 'tria', opcions: ['Ho necessita', 'No ho necessita'],
          enunciat: 'L\'usuari <code>copies</code> ha de poder fer còpies, i res més. Quins permisos necessita?',
          elements: ['SELECT sobre les taules', 'TRIGGER, per copiar els disparadors', 'EVENT, per copiar els esdeveniments', 'PROCESS, a MySQL 8 amb --single-transaction', 'INSERT, UPDATE i DELETE', 'FILE, per escriure al disc del servidor'],
          ok: [0, 0, 0, 0, 1, 1],
          pista: 'mysqldump només llegeix, i el fitxer l\'escriu el client.',
          explica: 'Només lectura i accés als objectes que copia. Ni modificar dades ni escriure fitxers al servidor.' }
      ] },
    /* 10 ----------------------------------------------------------------- */
    { id: 'x10', titol: 'Prova de restaurar la còpia', icona: '♻️', xp: 70, resum: 'Una còpia que no s\'ha restaurat mai no és una còpia.',
      intro: 'A <code>~/copies/cadena.sql</code> hi ha la còpia d\'ahir, feta amb <code>mysqldump -u root -p cadena</code>. L\'única manera de saber que funciona és restaurar-la en una altra base de dades i comprovar-ne les dades.',
      lab: LAB_T,
      passos: [
        { tipus: 'lab',
          prepara(lab, st) { if (!fc(st, '~/copies/cadena.sql')) { const r = X().genDump(st, { dbs: ['cadena'] }); st.client.fs[HOME + '/copies/cadena.sql'] = { text: r.text, enc: 'utf8', owner: 'alumne', t: '03:00' }; lab.refresca(); } },
          enunciat: 'Crea la base de dades <code>cadena_copia</code> i restaura-hi el fitxer <code>~/copies/cadena.sql</code>.',
          comprova(st) {
            const d = X().resolDb(st, 'cadena_copia');
            if (!d) return cap(st, x => x.tipus === 'restaura' && x.err) ? ko('La restauració ha fallat: llegeix el missatge d\'error del terminal.') : buit('Encara no existeix la base de dades cadena_copia.');
            const t = Object.keys(d.taules);
            if (t.length !== 4) return ko('cadena_copia té ' + t.length + ' taules i n\'hi ha d\'haver 4. Hi has restaurat el fitxer?');
            if (d.taules.Reserves.rows.length !== 52) return ko('A cadena_copia.Reserves hi ha ' + d.taules.Reserves.rows.length + ' files.');
            return true;
          },
          pista: 'Primer <code>mysql -u root -p -e "CREATE DATABASE cadena_copia"</code>. Després, el client <code>mysql</code> llegeix el fitxer per l\'entrada estàndard (<code>&lt;</code>).',
          solucio: pre('mysql -u root -p -e "CREATE DATABASE cadena_copia"\nmysql -u root -p cadena_copia < ~/copies/cadena.sql'),
          fes: ordres('mysql -u root -p -e "CREATE DATABASE cadena_copia"', 'mysql -u root -p cadena_copia < ~/copies/cadena.sql'),
          explica: 'Com que la còpia es va fer sense <code>--databases</code>, es pot restaurar amb qualsevol nom.' },
        { tipus: 'lab',
          enunciat: 'Comprova la còpia: compta quants clients hi ha a <code>cadena_copia.Clients</code> i quantes reserves hi ha a <code>cadena_copia.Reserves</code>.',
          comprova(st) {
            const ok = t => st.log.some(x => x.tipus === 'sql' && !x.err && /\bCOUNT\s*\(/i.test(x.sql) && new RegExp('\\b' + t + '\\b', 'i').test(x.sql) && (/cadena_copia/i.test(x.sql) || x.dbUs === 'cadena_copia'));
            if (!ok('Clients') && !ok('Reserves')) return buit('Fes les consultes amb COUNT(*) sobre les taules de cadena_copia.');
            if (!ok('Clients')) return ko('Falta comptar els clients de cadena_copia.');
            if (!ok('Reserves')) return ko('Falta comptar les reserves de cadena_copia.');
            return true;
          },
          pista: '<code>mysql -u root -p cadena_copia -e "SELECT COUNT(*) FROM Clients; SELECT COUNT(*) FROM Reserves"</code>',
          solucio: pre('mysql -u root -p cadena_copia -e "SELECT COUNT(*) FROM Clients; SELECT COUNT(*) FROM Reserves"'),
          fes: ordres('mysql -u root -p cadena_copia -e "SELECT COUNT(*) FROM Clients; SELECT COUNT(*) FROM Reserves"'),
          explica: '24 clients i 52 reserves, els mateixos que a l\'original. Comparar els recomptes de l\'original i de la còpia és la comprovació mínima.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Si la còpia s\'hagués fet amb <code>--databases cadena</code> i la restauressis amb <code>mysql cadena_copia &lt; còpia.sql</code>, on anirien les dades?',
          ops: ['A cadena: el fitxer fa USE `cadena` i n\'esborra les taules', 'A cadena_copia, perquè és la que indiques a l\'ordre', 'Enlloc: dona error perquè les bases de dades no coincideixen', 'A totes dues, una còpia de les dades a cadascuna'],
          pista: 'Mira què hi ha al principi d\'un fitxer fet amb --databases.',
          explica: 'El <code>USE</code> del fitxer guanya: restauraries sobre l\'original (amb els <code>DROP TABLE</code>). Per això les proves de restauració es fan amb còpies sense <code>--databases</code> o en un altre servidor.' }
      ] },
    /* 11 ----------------------------------------------------------------- */
    { id: 'x11', titol: 'SELECT ... INTO OUTFILE', icona: '📤', xp: 75, resum: 'Exporta a CSV des d\'SQL, controlant separadors i cometes.',
      intro: '<code>SELECT ... INTO OUTFILE</code> escriu el resultat d\'una consulta en un fitxer de text. Ho fa el servidor. A l\'editor de Workbench estàs connectat com a <code>root</code>.',
      escenari: { server: [{ path: '/var/lib/mysql-files/serveis.csv', text: '1\tWi-Fi d\'alta velocitat\t0.00\n2\tEsmorzar bufet\t16.00\n' }] },
      lab: { eines: ['workbench', 'fitxers'], wb: ['sql'] },
      passos: [
        { tipus: 'lab',
          enunciat: 'Consulta en quina carpeta permet escriure fitxers el servidor (la variable <code>secure_file_priv</code>).',
          comprova(st) { return cap(st, x => x.tipus === 'sql' && /secure_file_priv/i.test(x.sql) && !x.err) ? true : buit('Executa una consulta que mostri el valor de secure_file_priv.'); },
          pista: 'Les variables del servidor es consulten amb <code>SELECT @@nom_variable;</code>',
          solucio: pre('SELECT @@secure_file_priv;'),
          fes(lab) { lab.wb.executa('SELECT @@secure_file_priv;'); },
          explica: 'Només es pot escriure dins de <code>/var/lib/mysql-files/</code>. Si fos <code>NULL</code>, les exportacions amb fitxers estarien desactivades.' },
        { tipus: 'lab',
          enunciat: 'Exporta <code>codi_servei</code>, <code>nom</code>, <code>preu</code>, <code>tipus</code> i <code>categoria</code> de tots els serveis, per ordre de codi, a <code>/var/lib/mysql-files/serveis.csv</code>, separats per punt i coma, amb els <b>textos</b> entre cometes dobles (els números, sense) i en UTF-8. Si no ho pots desar amb aquest nom, fes servir <code>serveis_carta.csv</code>.',
          comprova(st) {
            const f = fsv(st, '/var/lib/mysql-files/serveis_carta.csv');
            if (!f) { const e = cap(st, x => x.tipus === 'sql' && /INTO\s+OUTFILE/i.test(x.sql)); return e ? ko(e.err ? 'Error ' + e.err.codi + ': ' + e.err.msg : 'No trobo /var/lib/mysql-files/serveis_carta.csv.') : buit('Encara no has executat cap SELECT ... INTO OUTFILE.'); }
            const esperat = esperatOutfile('SELECT codi_servei, nom, preu, tipus, categoria INTO OUTFILE \'/var/lib/mysql-files/x.csv\' CHARACTER SET utf8mb4 FIELDS TERMINATED BY \';\' OPTIONALLY ENCLOSED BY \'"\' LINES TERMINATED BY \'\\n\' FROM Serveis ORDER BY codi_servei');
            if (f.text === esperat) return true;
            const L = linies(f);
            if (L.length !== 15) return ko('El fitxer té ' + L.length + ' línies i n\'hi ha d\'haver 15.');
            if (!L[0].includes(';')) return ko('Els camps no estan separats per punt i coma.');
            if (!L[0].includes('"')) return ko('Els textos no estan entre cometes.');
            if (/^"/.test(L[0])) return ko('Els números també han sortit entre cometes. Quina paraula fa que només s\'envoltin els textos?');
            if (f.enc !== 'utf8') return ko('El fitxer no és en UTF-8.');
            if (!/^1;/.test(L[0]) || !/^15;/.test(L[14])) return ko('Les files no estan ordenades per codi_servei.');
            return ko('El fitxer no coincideix amb el demanat: revisa les columnes i l\'ordre.');
          },
          pista: 'Primer prova-ho amb <code>serveis.csv</code> i llegeix l\'error. Després: <code>FIELDS TERMINATED BY \';\' OPTIONALLY ENCLOSED BY \'"\'</code>.',
          solucio: pre('SELECT codi_servei, nom, preu, tipus, categoria\nINTO OUTFILE \'/var/lib/mysql-files/serveis_carta.csv\'\n  CHARACTER SET utf8mb4\n  FIELDS TERMINATED BY \';\' OPTIONALLY ENCLOSED BY \'"\' ESCAPED BY \'\\\\\'\n  LINES TERMINATED BY \'\\n\'\nFROM Serveis\nORDER BY codi_servei;'),
          fes(lab) { lab.wb.executa('SELECT codi_servei, nom, preu, tipus, categoria\nINTO OUTFILE \'/var/lib/mysql-files/serveis_carta.csv\'\n  CHARACTER SET utf8mb4\n  FIELDS TERMINATED BY \';\' OPTIONALLY ENCLOSED BY \'"\' ESCAPED BY \'\\\\\'\n  LINES TERMINATED BY \'\\n\'\nFROM Serveis\nORDER BY codi_servei;'); },
          explica: 'MySQL no sobreescriu mai un fitxer (error 1086): és una protecció perquè no es puguin trepitjar fitxers del sistema. Obre el resultat a la pestanya Fitxers, al disc del servidor.' },
        { tipus: 'match',
          enunciat: 'Quin valor té cada clàusula si no l\'escrius?',
          elements: ['FIELDS TERMINATED BY', 'ENCLOSED BY', 'ESCAPED BY', 'LINES TERMINATED BY'],
          opcions: ['Tabulador (\\t)', 'Cap', 'Barra inversa (\\\\)', 'Salt de línia (\\n)', 'Punt i coma (;)', 'Cometa doble (")'],
          ok: [0, 1, 2, 3],
          pista: 'Per defecte, INTO OUTFILE genera un fitxer separat per tabuladors.',
          explica: 'Sense opcions, el fitxer és un TSV amb els NULL escrits com a <code>\\N</code>: el que espera <code>LOAD DATA</code> per defecte.' }
      ] },
    /* 12 ----------------------------------------------------------------- */
    { id: 'x12', titol: 'On és el fitxer?', icona: '🗺️', xp: 80, resum: 'INTO OUTFILE escriu al servidor; el client mysql, al teu ordinador.',
      intro: 'Treballes des del terminal del portàtil. El servidor MySQL és una altra màquina, <code>srv-bd</code>.',
      lab: { eines: ['terminal', 'fitxers'], inici: 'terminal' },
      passos: [
        { tipus: 'lab',
          enunciat: 'Connecta\'t amb el client <code>mysql</code> i exporta tots els hotels (<code>codi_hotel</code>, <code>nom</code>, <code>ciutat</code>) amb <code>INTO OUTFILE</code> a <code>/var/lib/mysql-files/hotels.tsv</code> (format per defecte). Després busca el fitxer amb <code>ls</code> al portàtil.',
          comprova(st) {
            const f = fsv(st, '/var/lib/mysql-files/hotels.tsv');
            if (!f) { const e = cap(st, x => x.tipus === 'sql' && /INTO\s+OUTFILE/i.test(x.sql)); return e && e.err ? ko('Error ' + e.err.codi + ': ' + e.err.msg) : buit('No trobo /var/lib/mysql-files/hotels.tsv al servidor.'); }
            if (linies(f).length !== 6) return ko('El fitxer ha de tenir els 6 hotels.');
            if (linies(f)[0].split('\t').length !== 3) return ko('Hi han de ser tres columnes separades per tabuladors.');
            return true;
          },
          pista: '<code>mysql -u root -p cadena</code> i, dins, <code>SELECT codi_hotel, nom, ciutat FROM Hotels INTO OUTFILE \'/var/lib/mysql-files/hotels.tsv\';</code>',
          solucio: pre('mysql -u root -p cadena -e "SELECT codi_hotel, nom, ciutat FROM Hotels INTO OUTFILE \'/var/lib/mysql-files/hotels.tsv\'"\nls'),
          fes: ordres('mysql -u root -p cadena -e "SELECT codi_hotel, nom, ciutat FROM Hotels INTO OUTFILE \'/var/lib/mysql-files/hotels.tsv\'"', 'ls'),
          explica: '<code>ls</code> no el troba: el fitxer és al disc de <code>srv-bd</code> i és propietat de l\'usuari <code>mysql</code>. Mira-ho a la pestanya Fitxers.' },
        { tipus: 'lab',
          enunciat: 'Aconsegueix les mateixes dades en un fitxer <b>al teu ordinador</b>, <code>~/hotels.tsv</code>, amb la fila de capçalera, fent servir el client <code>mysql</code> en mode lot.',
          comprova(st) {
            const f = fc(st, '~/hotels.tsv'); if (!f) return buit('No trobo ~/hotels.tsv al portàtil.');
            const L = linies(f);
            if (L[0] !== 'codi_hotel\tnom\tciutat') return ko(L[0] && L[0].includes('+--') ? 'El fitxer té el format de taula amb vores: fes servir --batch.' : 'La primera línia ha de ser la capçalera: codi_hotel, nom i ciutat separats per tabuladors.');
            if (L.length !== 7) return ko('Hi ha d\'haver la capçalera i els 6 hotels.');
            return true;
          },
          pista: '<code>mysql -u usuari -p --batch base_de_dades -e "consulta" &gt; fitxer</code>',
          solucio: pre('mysql -u root -p --batch cadena -e "SELECT codi_hotel, nom, ciutat FROM Hotels" > hotels.tsv'),
          fes: ordres('mysql -u root -p --batch cadena -e "SELECT codi_hotel, nom, ciutat FROM Hotels" > hotels.tsv'),
          explica: 'El resultat viatja pel protocol de MySQL fins al client, que l\'escriu al teu ordinador. No cal el privilegi FILE.' },
        { tipus: 'tria', opcions: ['Al client', 'Al servidor'],
          enunciat: 'On queda el fitxer que genera cada eina?',
          elements: ['Workbench · Data Export', 'Workbench · Table Data Export Wizard', 'mysqldump executat al portàtil', 'SELECT ... INTO OUTFILE (des de Workbench)', 'mysql --batch -e "…" > fitxer', 'SELECT ... INTO OUTFILE (des del terminal)'],
          ok: [0, 0, 0, 1, 0, 1],
          pista: 'INTO OUTFILE l\'executa sempre el servidor, el llancis des d\'on el llancis.',
          explica: 'Només <code>INTO OUTFILE</code> escriu al servidor. Totes les altres eines reben les dades i les escriuen on s\'executen.' }
      ] },
    /* 13 ----------------------------------------------------------------- */
    { id: 'x13', titol: 'Errors i permisos', icona: '🚧', xp: 85, resum: 'Interpreta els errors d\'INTO OUTFILE i troba una alternativa.',
      intro: 'L\'aplicació de reserves es connecta amb l\'usuari <code>app</code> (contrasenya <code>app</code>), que només té permís SELECT. Workbench està connectat amb aquest usuari.',
      escenari: { wb: { usuari: 'app' } },
      lab: { eines: ['workbench', 'terminal', 'fitxers'], wb: ['sql'] },
      passos: [
        { tipus: 'match',
          enunciat: 'Quina és la causa de cada error?',
          elements: ['ERROR 1290: The MySQL server is running with the --secure-file-priv option', 'ERROR 1086: File \'/var/lib/mysql-files/serveis.csv\' already exists', 'ERROR 1227: Access denied; you need … the FILE privilege(s)', 'ERROR 1054: Unknown column \'preus\' in \'field list\''],
          opcions: ['La ruta és fora de la carpeta permesa', 'El fitxer ja existeix i MySQL no el sobreescriu', 'L\'usuari no té el privilegi FILE', 'Error a la consulta: una columna que no existeix', 'El disc del client és ple'],
          ok: [0, 1, 2, 3],
          pista: 'Repassa les restriccions de seguretat d\'INTO OUTFILE.',
          explica: 'Els tres primers són proteccions del servidor: escriure fitxers al seu disc és una operació delicada.' },
        { tipus: 'lab',
          enunciat: 'Prova d\'exportar els serveis (<code>codi_servei</code>, <code>nom</code>) amb <code>INTO OUTFILE</code> a <code>/var/lib/mysql-files/serveis_app.csv</code> des de Workbench (usuari <code>app</code>).',
          comprova(st) {
            const e = cap(st, x => x.tipus === 'sql' && x.on === 'wb' && /INTO\s+OUTFILE/i.test(x.sql));
            if (!e) return buit('Executa el SELECT ... INTO OUTFILE a l\'editor de Workbench.');
            if (!e.err || e.err.codi !== 1227) return ko(e.err ? 'Has obtingut l\'error ' + e.err.codi + ': corregeix-lo i torna-ho a provar.' : 'Inesperat: ha funcionat.');
            return true;
          },
          pista: 'Escriu la consulta tal com es demana i executa-la.',
          solucio: pre('SELECT codi_servei, nom FROM Serveis\nINTO OUTFILE \'/var/lib/mysql-files/serveis_app.csv\';'),
          fes(lab) { lab.wb.executa('SELECT codi_servei, nom FROM Serveis INTO OUTFILE \'/var/lib/mysql-files/serveis_app.csv\';'); },
          explica: 'Error 1227: <code>app</code> no té el privilegi FILE, i no se li hauria de donar mai a un usuari d\'aplicació.' },
        { tipus: 'lab',
          enunciat: 'Sense canviar els permisos, aconsegueix les mateixes dades com a <code>app</code> en un fitxer del teu ordinador, <code>~/serveis_app.tsv</code> (amb capçalera), des del terminal.',
          comprova(st) {
            const f = fc(st, '~/serveis_app.tsv'); if (!f) return buit('No trobo ~/serveis_app.tsv.');
            const e = cap(st, x => x.tipus === 'sql' && x.on === 'mysql' && x.redirigit && !x.err);
            if (e && e.usuari !== 'app') return ko('Ho has fet amb l\'usuari ' + e.usuari + ': es demana fer-ho com a app.');
            const L = linies(f);
            if (L[0] !== 'codi_servei\tnom' || L.length !== 16) return ko('El fitxer ha de tenir la capçalera (codi_servei, nom) i els 15 serveis separats per tabuladors.');
            return true;
          },
          pista: 'El client <code>mysql</code> en mode lot no necessita el privilegi FILE.',
          solucio: pre('mysql -u app -p --batch cadena -e "SELECT codi_servei, nom FROM Serveis" > serveis_app.tsv'),
          fes(lab) { lab.mostra('terminal'); lab.term.executa('mysql -u app -p --batch cadena -e "SELECT codi_servei, nom FROM Serveis" > serveis_app.tsv', { password: 'app' }); },
          explica: 'És la solució habitual quan no es té el privilegi FILE o quan el servidor és remot.' }
      ] },
    /* 14 ----------------------------------------------------------------- */
    { id: 'x14', titol: 'Capçaleres, NULL i fulls de càlcul', icona: '📊', xp: 90, resum: 'Prepara fitxers per a programes i per a persones.',
      intro: 'INTO OUTFILE no escriu els noms de les columnes, escriu els NULL com a <code>\\N</code> i fa servir el format «de màquina» per a dates i decimals. Treballes a l\'editor de Workbench com a <code>root</code>.',
      lab: { eines: ['workbench', 'fitxers'], wb: ['sql'] },
      passos: [
        { tipus: 'lab',
          enunciat: 'Exporta <code>codi_servei</code>, <code>nom</code> i <code>preu</code> de tots els serveis (per ordre de codi) a <code>/var/lib/mysql-files/serveis_capcalera.csv</code>, separats per comes, amb els textos entre cometes i <b>amb una primera fila amb els noms de les columnes</b>.',
          comprova(st) {
            const f = fsv(st, '/var/lib/mysql-files/serveis_capcalera.csv'); if (!f) return buit('No trobo /var/lib/mysql-files/serveis_capcalera.csv.');
            const L = linies(f);
            if (!/^"?codi_servei"?,"?nom"?,"?preu"?$/.test(L[0])) return ko('La primera línia ha de ser la capçalera amb codi_servei, nom i preu.');
            if (L.length !== 16) return ko('Hi ha d\'haver la capçalera i els 15 serveis (n\'hi ha ' + (L.length - 1) + ').');
            if (!/^"?1"?,/.test(L[1]) || !/^"?15"?,/.test(L[15])) return ko('Les files han d\'anar per ordre de codi_servei, i la capçalera al principi.');
            return true;
          },
          pista: '<code>SELECT \'codi_servei\', \'nom\', \'preu\' UNION ALL (SELECT … ORDER BY codi_servei) INTO OUTFILE …</code>',
          solucio: pre('SELECT \'codi_servei\', \'nom\', \'preu\'\nUNION ALL\n(SELECT codi_servei, nom, preu FROM Serveis ORDER BY codi_servei)\nINTO OUTFILE \'/var/lib/mysql-files/serveis_capcalera.csv\'\n  FIELDS TERMINATED BY \',\' OPTIONALLY ENCLOSED BY \'"\'\n  LINES TERMINATED BY \'\\n\';'),
          fes(lab) { lab.wb.executa('SELECT \'codi_servei\', \'nom\', \'preu\'\nUNION ALL\n(SELECT codi_servei, nom, preu FROM Serveis ORDER BY codi_servei)\nINTO OUTFILE \'/var/lib/mysql-files/serveis_capcalera.csv\'\n  FIELDS TERMINATED BY \',\' OPTIONALLY ENCLOSED BY \'"\'\n  LINES TERMINATED BY \'\\n\';'); },
          explica: 'Obre el fitxer: ara també els números surten entre cometes. El UNION converteix totes les columnes a text, i OPTIONALLY ENCLOSED BY envolta tots els textos.' },
        { tipus: 'lab',
          enunciat: 'Un programa de màrqueting vol <code>codi_client</code>, <code>nom</code> i <code>telefon_alternatiu</code> de tots els clients, separats per punt i coma, a <code>/var/lib/mysql-files/telefons.csv</code>. Els telèfons que no hi són han de sortir com una <b>cel·la buida</b>, no com a <code>\\N</code>.',
          comprova(st) {
            const f = fsv(st, '/var/lib/mysql-files/telefons.csv'); if (!f) return buit('No trobo /var/lib/mysql-files/telefons.csv.');
            const L = linies(f);
            if (L.length !== 24) return ko('Hi ha d\'haver els 24 clients (n\'hi ha ' + L.length + ').');
            if (L.some(l => l.includes('\\N'))) return ko('Encara hi ha \\N al fitxer. Substitueix els NULL a la consulta.');
            if (L.some(l => /;NULL"?$/.test(l))) return ko('Els NULL han sortit com a «NULL». Han de ser una cel·la buida.');
            if (!L.every(l => l.split(';').length === 3)) return ko('Cada línia ha de tenir tres camps separats per punt i coma.');
            const buides = L.filter(l => /;"?"?$/.test(l)).length;
            if (buides !== 22) return ko('Hi ha d\'haver 22 telèfons buits i en trobo ' + buides + '.');
            return true;
          },
          pista: '<code>COALESCE(telefon_alternatiu, \'\')</code>',
          solucio: pre('SELECT codi_client, nom, COALESCE(telefon_alternatiu, \'\')\nFROM Clients\nINTO OUTFILE \'/var/lib/mysql-files/telefons.csv\'\n  FIELDS TERMINATED BY \';\';'),
          fes(lab) { lab.wb.executa('SELECT codi_client, nom, COALESCE(telefon_alternatiu, \'\')\nFROM Clients\nINTO OUTFILE \'/var/lib/mysql-files/telefons.csv\'\n  FIELDS TERMINATED BY \';\';'); },
          explica: 'Si algun dia es torna a importar, ja no es podrà distingir un NULL d\'un text buit. És una decisió que cal acordar i documentar.' },
        { tipus: 'lab',
          enunciat: 'Per a la gerència, que fa servir un full de càlcul en català: exporta <code>codi_reserva</code>, la data d\'entrada en format <b>dd/mm/aaaa</b> i l\'<code>import_final</code> amb <b>coma decimal</b> de totes les reserves a <code>/var/lib/mysql-files/reserves_gerencia.csv</code>, separats per punt i coma.',
          comprova(st) {
            const f = fsv(st, '/var/lib/mysql-files/reserves_gerencia.csv'); if (!f) return buit('No trobo /var/lib/mysql-files/reserves_gerencia.csv.');
            const L = linies(f);
            if (L.length !== 52) return ko('Hi ha d\'haver les 52 reserves (n\'hi ha ' + L.length + ').');
            const c = L.map(l => l.split(';').map(x => x.replace(/^"|"$/g, '')));
            if (c.some(r => r.length !== 3)) return ko('Cada línia ha de tenir tres camps.');
            if (!c.every(r => /^\d{2}\/\d{2}\/\d{4}$/.test(r[1]))) return ko('Les dates han de tenir el format dd/mm/aaaa (per exemple 23/06/2025).');
            if (!c.every(r => /^\d+,\d{2}$/.test(r[2]))) return ko('Els imports han de tenir la coma decimal i dues xifres (per exemple 5975,36), sense separador de milers.');
            return true;
          },
          pista: '<code>DATE_FORMAT(data_entrada, \'%d/%m/%Y\')</code> i <code>REPLACE(import_final, \'.\', \',\')</code>.',
          solucio: pre('SELECT codi_reserva,\n       DATE_FORMAT(data_entrada, \'%d/%m/%Y\'),\n       REPLACE(import_final, \'.\', \',\')\nFROM Reserves\nINTO OUTFILE \'/var/lib/mysql-files/reserves_gerencia.csv\'\n  FIELDS TERMINATED BY \';\';'),
          fes(lab) { lab.wb.executa('SELECT codi_reserva, DATE_FORMAT(data_entrada, \'%d/%m/%Y\'), REPLACE(import_final, \'.\', \',\')\nFROM Reserves\nINTO OUTFILE \'/var/lib/mysql-files/reserves_gerencia.csv\'\n  FIELDS TERMINATED BY \';\';'); },
          explica: 'Obre el fitxer amb la vista de full de càlcul i compara-la amb el CSV de serveis: aquí els imports sí que són números. Aquest format és per a persones; per a un programa, millor ISO i punt decimal.' }
      ] },
    /* 15 ----------------------------------------------------------------- */
    { id: 'x15', titol: 'Repte final: el trasllat', icona: '🚚', xp: 100, resum: 'Prepara una migració i un lliurament de dades a una empresa externa.',
      intro: 'La cadena canvia de servidor i, alhora, ha contractat una agència de màrqueting. Has de preparar dues entregues a la carpeta <code>~/entrega</code> (crea-la amb <code>mkdir</code>). Usuari <code>root</code>, contrasenya <code>root</code>. Pots fer servir l\'eina que vulguis.',
      lab: { eines: ['terminal', 'workbench', 'fitxers'], inici: 'terminal' },
      passos: [
        { tipus: 'lab',
          enunciat: '<b>Migració.</b> Una còpia de <code>cadena</code> que es restauri sola al servidor nou, coherent sense bloquejar, amb procediments, esdeveniments i disparadors, a <code>~/entrega/cadena_migracio.sql</code> (sense comprimir).',
          comprova(st) {
            const f = fc(st, '~/entrega/cadena_migracio.sql'); if (!f) return buit('No trobo ~/entrega/cadena_migracio.sql.' + (X().dirsClient(st).has(HOME + '/entrega') ? '' : ' Recorda crear la carpeta.'));
            if (f.gz) return ko('Es demana el fitxer sense comprimir.');
            const a = dump(f);
            if (!a.creaDb.includes('cadena')) return ko('No es restaura sola: falta el CREATE DATABASE.');
            if (a.taules.length !== 4 || a.dadesDe.length !== 4) return ko('Hi han de ser les quatre taules amb totes les dades.');
            if (Object.values(a.files).reduce((x, y) => x + y, 0) !== 97) return ko('Hi falten files: no ha de tenir cap filtre.');
            if (a.lock) return ko('La còpia bloqueja les taules: cal una transacció.');
            const falta = [!a.rutines && 'els procediments', !a.events && 'els esdeveniments', !a.triggers && 'els disparadors'].filter(Boolean);
            if (falta.length) return ko('Hi falten ' + falta.join(', ') + '.');
            return true;
          },
          pista: 'Recorda les opcions de la còpia de seguretat com cal, sense el gzip.',
          solucio: pre('mkdir ~/entrega\nmysqldump -u root -p --single-transaction --routines --triggers --events \\\n  --default-character-set=utf8mb4 --databases cadena > ~/entrega/cadena_migracio.sql'),
          fes: ordres('mkdir ~/entrega', 'mysqldump -u root -p --single-transaction --routines --triggers --events --default-character-set=utf8mb4 --databases cadena > ~/entrega/cadena_migracio.sql'),
          explica: 'Abans de donar per bona la migració, s\'hauria de restaurar al servidor nou i comparar els recomptes.' },
        { tipus: 'lab',
          enunciat: '<b>Agència.</b> Un CSV <b>al teu ordinador</b>, <code>~/entrega/clients_agencia.csv</code>, amb els clients particulars (els que tenen <code>cognoms</code>): <code>codi_client</code>, <code>nom</code>, <code>cognoms</code>, <code>email</code> i <code>pais</code>, per ordre de codi. Separador punt i coma, una primera fila amb els noms de les columnes, cap <code>\\N</code> i cap <code>NULL</code>.',
          comprova(st) {
            const f = fc(st, '~/entrega/clients_agencia.csv'); if (!f) return buit('No trobo ~/entrega/clients_agencia.csv al teu ordinador.');
            const L = linies(f), C = L.map(l => l.split(';').map(x => x.replace(/^"|"$/g, '')));
            if (C[0].join(';') !== 'codi_client;nom;cognoms;email;pais') return ko('La primera línia ha de ser la capçalera: codi_client;nom;cognoms;email;pais.');
            if (L.length !== 16) return ko('Hi ha d\'haver la capçalera i els 15 clients particulars (n\'hi ha ' + (L.length - 1) + ').');
            if (C.some(r => r.length !== 5)) return ko('Cada línia ha de tenir cinc camps separats per punt i coma.');
            if (L.some(l => l.includes('\\N') || /(^|;)"?NULL"?(;|$)/.test(l))) return ko('Hi ha NULL al fitxer.');
            const codis = C.slice(1).map(r => +r[0]);
            if (codis.some((x, i) => i && x < codis[i - 1])) return ko('Les files no van per ordre de codi.');
            return true;
          },
          pista: 'Workbench (consulta + 💾 Export… en CSV amb punt i coma) o el client mysql en mode lot. Filtra amb <code>cognoms IS NOT NULL</code>.',
          solucio: pre('SELECT codi_client, nom, cognoms, email, pais\nFROM Clients\nWHERE cognoms IS NOT NULL\nORDER BY codi_client;') + '<p>A Workbench, amb <i>Limit to: Don\'t Limit</i>: 💾 Export… › <code>~/entrega/clients_agencia.csv</code> › <i>CSV (; separated)</i>.</p>',
          fes(lab, st) { st.client.dirs = (st.client.dirs || []).concat(HOME + '/entrega'); const r = X().wbExecuta(st, 'SELECT codi_client, nom, cognoms, email, pais FROM Clients WHERE cognoms IS NOT NULL ORDER BY codi_client;', Object.assign(st.wb, { limit: 0 })); X().wbRecordset(st, r.res, 'csv;', '~/entrega/clients_agencia.csv'); lab.mostra('fitxers'); },
          explica: 'Hi ha diverses maneres de fer-ho bé. El que importa és el resultat: el fitxer al client, amb capçalera i sense convencions de MySQL que l\'agència no entendria.' },
        { tipus: 'tria', opcions: ['L\'hi envio', 'No l\'hi envio'],
          enunciat: 'Què ha d\'acompanyar el CSV que reb l\'agència?',
          elements: ['Una descripció de cada columna', 'El separador, la codificació i com van les dates', 'Com s\'han representat els valors que falten', 'El fitxer cadena_migracio.sql, per si de cas', 'L\'usuari i la contrasenya del servidor'],
          ok: [0, 0, 0, 1, 1],
          pista: 'Una empresa externa només ha de rebre les dades que necessita.',
          explica: 'Un CSV no porta el seu manual: s\'acompanya de la descripció de les columnes i de les decisions de format. Mai credencials ni més dades de les necessàries.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primera exportació', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '8', nom: 'A mig camí', desc: 'Completa 8 activitats', p: s => [s.n, 8] },
    { id: 'totes', ab: '15', nom: 'Mestre/a de l\'exportació', desc: 'Completa les 15 activitats', p: s => [s.n, 15] },
    { id: 'formats', ab: '🧭', nom: 'Bon criteri', desc: 'Les activitats 1 i 2 sense cap errada', p: s => [['x1', 'x2'].filter(x => s.perfecta(x)).length, 2] },
    { id: 'workbench', ab: '🐬', nom: 'Dofí', desc: 'Completa les activitats de Workbench (3 a 5)', p: s => [['x3', 'x4', 'x5'].filter(x => s.fet(x)).length, 3] },
    { id: 'limit', ab: '🔟', nom: 'Sense límits', desc: 'L\'activitat 5 sense cap errada', p: s => [s.perfecta('x5') ? 1 : 0, 1] },
    { id: 'dump', ab: '⌨', nom: 'Mà de terminal', desc: 'Completa les activitats de mysqldump (6 a 8)', p: s => [['x6', 'x7', 'x8'].filter(x => s.fet(x)).length, 3] },
    { id: 'backup', ab: '🛡', nom: 'Còpia com cal', desc: 'L\'activitat 9 sense cap errada', p: s => [s.perfecta('x9') ? 1 : 0, 1] },
    { id: 'restaura', ab: '♻', nom: 'Còpia provada', desc: 'Completa l\'activitat 10', p: s => [s.fet('x10') ? 1 : 0, 1] },
    { id: 'outfile', ab: '📤', nom: 'Al disc del servidor', desc: 'Completa les activitats d\'INTO OUTFILE (11 a 14)', p: s => [['x11', 'x12', 'x13', 'x14'].filter(x => s.fet(x)).length, 4] },
    { id: 'repte', ab: '🚚', nom: 'Trasllat fet', desc: 'Completa el repte final', p: s => [s.fet('x15') ? 1 : 0, 1] },
    { id: 'ull', ab: '👁', nom: 'Ull de falcó', desc: '5 activitats sense cap errada', p: s => [s.perfectes, 5] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 15 activitats sense cap errada', p: s => [s.perfectes, 15] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];

  self.ACTIVITATS = { id: 'u6-exportacio', titol: 'Tema 6 · Activitats 5 · Exportació de dades', nom: 'Activitats 5 · Exportació de dades',
    subtitol: 'Quinze activitats, de més fàcil a més difícil, per exportar amb Workbench, mysqldump, el client mysql i SELECT ... INTO OUTFILE en un laboratori simulat (apartat 6.5).', tema: 'Tema 6 · Normalització i importació / exportació · Activitats',
    curs: ['u6', 'activitats', 'exportacio'], A, INSIGNIES, XP_INSIGNIA: 20 };
})();
