/* Llenguatge de marques · Tema 3 (JavaScript) · Activitats 5 · L'objecte Date
 * Quinze activitats sobre l'apartat 5 amb el laboratori (../jslab.js). Perquè els resultats es puguin comprovar,
 * el laboratori fixa «avui» (new Date() sense arguments i Date.now()) al dijous 14/01/2027 a les 10:30, i algunes
 * proves el canvien per comprovar el codi amb altres dates ({ e: [respostes], avui: [any, mes, dia, hora, minut] }).
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const LAB = o => (el, H, ctx) => self.JSLAB(Object.assign({ avui: AVUI }, o))(el, H, ctx);
  const AVUI = [2027, 1, 14, 10, 30];

  const pagina = (titol, cos) => '<!DOCTYPE html>\n<html lang="ca">\n<head>\n  <meta charset="utf-8">\n  <title>' + titol + '</title>\n  <link rel="stylesheet" href="css/estils.css">\n</head>\n<body>\n' + cos + '\n  <script src="js/script.js"></script>\n</body>\n</html>';
  const estils = (color, extra) => 'body {\n  font-family: Arial, Helvetica, sans-serif;\n  background-color: #f4f6fb;\n  color: #1d2433;\n  max-width: 640px;\n  margin: 30px auto;\n  padding: 0 20px;\n}\n\nh1 {\n  color: ' + color + ';\n  border-bottom: 3px solid ' + color + ';\n  padding-bottom: 6px;\n}\n\n.nota {\n  background-color: #ffffff;\n  border-left: 5px solid ' + color + ';\n  padding: 10px 14px;\n}' + (extra ? '\n\n' + extra : '');
  const D = (a, m, d, h, mi) => new Date(a, m - 1, d, h || 0, mi || 0);   // per a les crides: mes de 1 a 12
  const MS = 'const MS_DIA = 1000 * 60 * 60 * 24;\n';

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'Crear dates', icona: '📅', xp: 60,
      resum: 'Crea dates amb números i recorda que els mesos comencen per 0.',
      intro: 'Per crear una data concreta, <code>new Date(any, mes, dia, hores, minuts)</code>. El mes va de 0 (gener) a 11 (desembre).',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'Quina instrucció crea el 5 de març de 2027?',
          ops: ['<code>new Date(2027, 2, 5)</code>', '<code>new Date(2027, 3, 5)</code>', '<code>new Date(2027, 5, 3)</code>', '<code>new Date(5, 3, 2027)</code>'],
          pista: 'Any, mes, dia; i gener és el mes 0.',
          explica: 'Març és el mes 2 (gener 0, febrer 1, març 2). <code>new Date(2027, 3, 5)</code> seria el 5 d\'abril.' },
        { tipus: 'custom', enunciat: 'Crea la data <code>examen</code>, el <b>20 de gener de 2027 a les 9:00</b>, i la data <code>vacances</code>, el <b>23 de desembre de 2027</b>, totes dues amb números. Mostra per la <b>consola</b>: <code>examen.toLocaleDateString("ca-ES")</code>, l\'hora de l\'examen amb <code>getHours()</code> i el mes de les vacances amb <code>getMonth()</code>.',
          crea: LAB({
            html: pagina('Calendari', '  <h1>Dates importants</h1>\n  <ul class="nota">\n    <li>Examen de JavaScript: 20 de gener, a les 9:00</li>\n    <li>Vacances de Nadal: a partir del 23 de desembre</li>\n  </ul>'),
            css: estils('#2f4ea3'),
            inici: '',
            solucio: 'let examen = new Date(2027, 0, 20, 9, 0);\nlet vacances = new Date(2027, 11, 23);\n\nconsole.log(examen.toLocaleDateString("ca-ES"));\nconsole.log(examen.getHours());\nconsole.log(vacances.getMonth());\n',
            proves: [[]],
            cal: [{ re: /new\s+Date\(\s*2027\s*,\s*0\s*,\s*20\s*,\s*9/, msg: 'l\'examen s\'ha de crear amb números: new Date(2027, 0, 20, 9, 0).' },
                  { re: /new\s+Date\(\s*2027\s*,\s*11\s*,\s*23\s*\)/, msg: 'les vacances s\'han de crear amb números: new Date(2027, 11, 23).' }] }),
          pista: 'Gener és el mes 0 i desembre, l\'11. Si no poses hores ni minuts, valen 0.',
          explica: '<code>getMonth()</code> de les vacances dona 11, no 12: el desembre és l\'últim mes començant a comptar per 0.' }
      ] },

    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'Les parts d\'una data', icona: '🔍', xp: 60,
      resum: 'Obtén l\'any, el mes, el dia i l\'hora d\'ara amb els mètodes get….',
      intro: 'Els mètodes <code>get…</code> retornen cada part d\'una data. Al laboratori, «avui» és el dijous 14 de gener de 2027 a les 10:30.',
      passos: [
        { tipus: 'match', enunciat: 'Amb la data del dijous 14 de gener de 2027 a les 10:30, què retorna cada mètode?',
          elements: ['<code>getFullYear()</code>', '<code>getMonth()</code>', '<code>getDate()</code>', '<code>getDay()</code>', '<code>getHours()</code>'],
          opcions: ['2027', '0 (gener)', '14', '4 (dijous)', '10'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Recorda: el mes comença per 0 i la setmana, en diumenge.',
          explica: '<code>getMonth()</code> dona 0 (gener) i <code>getDay()</code> dona 4, perquè el dijous és el cinquè dia començant per diumenge = 0.' },
        { tipus: 'custom', enunciat: 'Crea una data amb el moment actual i mostra per la <b>consola</b>, en quatre línies: <code>Any: 2027</code>, <code>Mes: 1</code> (el número com el diem nosaltres, de 1 a 12), <code>Dia: 14</code> i <code>Hora: 10 h 30 min</code>. Tot s\'ha de treure de la data.',
          crea: LAB({
            html: pagina('Ara', '  <h1>Quin moment és?</h1>\n  <p class="nota">La data i l\'hora d\'aquest moment, peça a peça.</p>'),
            css: estils('#1e8a5a'),
            inici: '',
            solucio: 'let ara = new Date();\n\nconsole.log(`Any: ${ara.getFullYear()}`);\nconsole.log(`Mes: ${ara.getMonth() + 1}`);\nconsole.log(`Dia: ${ara.getDate()}`);\nconsole.log(`Hora: ${ara.getHours()} h ${ara.getMinutes()} min`);\n',
            proves: [[], { e: [], avui: [2027, 4, 1, 9, 5] }, { e: [], avui: [2026, 12, 31, 23, 59] }],
            cal: [{ re: /getMonth\s*\(\s*\)\s*\+\s*1/, msg: 'el mes s\'ha de calcular amb getMonth() + 1.' }] }),
          pista: 'Una sola data, <code>let ara = new Date();</code>, i un <code>get…</code> per a cada part. Al mes, suma-hi 1.',
          explica: 'El laboratori ha provat el codi amb altres «avui» (l\'1 d\'abril a les 9:05 i el 31 de desembre a les 23:59), per comprovar que res no estava escrit a mà.' }
      ] },

    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'La data en text', icona: '🗓️', xp: 70,
      resum: 'Fes servir getDay i getMonth com a índexs d\'arrays de noms per escriure la data en català.',
      intro: 'El mes (0–11) i el dia de la setmana (0–6) són perfectes com a índexs d\'un array de noms.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Per què l\'array dels dies de la setmana ha de començar per <code>"diumenge"</code>?',
          ops: ['Perquè getDay() retorna 0 per al diumenge',
                'Perquè en català la setmana comença en diumenge',
                'Perquè els arrays sempre comencen pel dia festiu',
                'Perquè getDate() retorna 0 per al diumenge'],
          pista: 'Quin número retorna <code>getDay()</code> per a cada dia?',
          explica: '<code>getDay()</code> compta des del diumenge (0) fins al dissabte (6). Si l\'array comencés en dilluns, tots els noms sortirien desplaçats un dia.' },
        { tipus: 'custom', enunciat: 'L\'array <code>MESOS</code> ja porta la preposició (<code>"de gener"</code>, <code>"d\'abril"</code>…). Declara l\'array <code>DIES</code>, començant per diumenge, i la funció <code>dataEnText(data)</code>, que retorna un text com <code>dijous, 14 de gener de 2027</code>. Mostra per la <b>consola</b> la data d\'avui en text.',
          crea: LAB({
            html: pagina('Data en text', '  <h1>Quin dia és avui?</h1>\n  <p class="nota">Les dates, escrites com les diem.</p>'),
            css: estils('#d35400'),
            inici: 'const MESOS = ["de gener", "de febrer", "de març", "d\'abril", "de maig", "de juny",\n  "de juliol", "d\'agost", "de setembre", "d\'octubre", "de novembre", "de desembre"];\n\n',
            solucio: 'const MESOS = ["de gener", "de febrer", "de març", "d\'abril", "de maig", "de juny",\n  "de juliol", "d\'agost", "de setembre", "d\'octubre", "de novembre", "de desembre"];\nconst DIES = ["diumenge", "dilluns", "dimarts", "dimecres", "dijous", "divendres", "dissabte"];\n\nfunction dataEnText(data) {\n  return `${DIES[data.getDay()]}, ${data.getDate()} ${MESOS[data.getMonth()]} de ${data.getFullYear()}`;\n}\n\nconsole.log(dataEnText(new Date()));\n',
            proves: [[], { e: [], avui: [2027, 4, 11, 8, 0] }],
            crides: [['dataEnText', [D(2027, 8, 1)]], ['dataEnText', [D(2027, 12, 25)]], ['dataEnText', [D(2026, 10, 12)]], ['dataEnText', [D(2028, 2, 29)]]],
            cal: [{ re: /getDay\s*\(\s*\)/, msg: 'el nom del dia s\'ha d\'obtenir amb getDay().' }] }),
          pista: '<code>DIES[data.getDay()]</code> és el nom del dia i <code>MESOS[data.getMonth()]</code>, el del mes amb la preposició.',
          explica: 'Fent servir els números com a índexs, no cal cap <code>if</code> ni cap <code>switch</code> per traduir-los. El laboratori ha provat també l\'1 d\'agost i l\'11 d\'abril, que porten apòstrof.' }
      ] },

    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'Sumar dies', icona: '➕', xp: 70,
      resum: 'Suma dies a una data aprofitant la correcció automàtica, sense modificar l\'original.',
      intro: 'Si un valor surt del seu rang, Date el corregeix: el 32 de gener és l\'1 de febrer. Per això sumar dies és tan fàcil com fer <code>setDate(getDate() + n)</code>.',
      passos: [
        { tipus: 'choice', pos: 3, enunciat: 'Què és <code>new Date(2027, 1, 30)</code>?',
          ops: ['El 2 de març de 2027', 'Un error: el 30 de febrer no existeix', 'Una data no vàlida (Invalid Date)', 'El 28 de febrer de 2027'],
          pista: 'Date no dona error: corregeix la data.',
          explica: 'El febrer de 2027 té 28 dies, i el «30 de febrer» són dos dies més tard: el 2 de març.' },
        { tipus: 'custom', enunciat: 'Declara <code>sumarDies(data, dies)</code>, que retorna una data <b>nova</b> <code>dies</code> dies més tard (o abans, si és negatiu), <b>sense modificar</b> la data que rep. Després, mostra un <b>avís</b> amb <code>Termini d\'entrega: 13/2/2027</code>: la data d\'avui més 30 dies, amb <code>toLocaleDateString("ca-ES")</code>.',
          crea: LAB({
            html: pagina('Termini', '  <h1>Termini d\'entrega</h1>\n  <p class="nota">La pràctica s\'ha de lliurar 30 dies després de l\'enunciat.</p>'),
            css: estils('#8e44ad'),
            inici: '',
            solucio: 'function sumarDies(data, dies) {\n  let resultat = new Date(data);\n  resultat.setDate(resultat.getDate() + dies);\n  return resultat;\n}\n\nlet termini = sumarDies(new Date(), 30);\nalert(`Termini d\'entrega: ${termini.toLocaleDateString("ca-ES")}`);\n',
            proves: [[], { e: [], avui: [2027, 12, 15, 12, 0] }],
            crides: [['sumarDies', [D(2027, 1, 31), 1], true], ['sumarDies', [D(2027, 2, 28), 1], true], ['sumarDies', [D(2028, 2, 28), 1], true], ['sumarDies', [D(2027, 12, 20), 15], true], ['sumarDies', [D(2027, 3, 1), -1], true], ['sumarDies', [D(2027, 5, 5), 0], true]] }),
          pista: 'Dins la funció, fes primer una còpia: <code>let resultat = new Date(data);</code>. Després, <code>resultat.setDate(resultat.getDate() + dies)</code> i retorna-la.',
          explica: 'La correcció automàtica fa que funcioni en canvis de mes i d\'any, i en anys de traspàs. I com que treballa amb una còpia, la data original queda igual.' }
      ] },

    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'Quants dies té el mes?', icona: '📆', xp: 70,
      resum: 'Fes servir el dia 0 d\'un mes per saber quants dies té el mes anterior i detecta els anys de traspàs.',
      intro: 'El dia 0 d\'un mes és l\'últim dia del mes anterior. Amb aquest truc no cal recordar quants dies té cada mes.',
      passos: [
        { tipus: 'number', enunciat: 'Quant val <code>new Date(2028, 2, 0).getDate()</code>?', ok: 29,
          pista: 'El dia 0 del març és l\'últim dia del febrer. El 2028 és de traspàs?',
          explica: 'El 2028 és de traspàs (divisible per 4): el febrer té 29 dies.' },
        { tipus: 'custom', enunciat: 'Declara <code>diesDelMes(any, mes)</code>, amb el mes <b>de 1 a 12</b>, que retorna quants dies té aquell mes, fent servir el truc del dia 0. Declara també <code>esTraspas(any)</code>, que retorna <code>true</code> si el febrer d\'aquell any té 29 dies, <b>fent servir diesDelMes</b>. Mostra per la <b>consola</b> <code>El mes actual té 31 dies</code>.',
          crea: LAB({
            html: pagina('Dies del mes', '  <h1>Trenta dies té el setembre…</h1>\n  <p class="nota">…amb l\'abril, el juny i el novembre. Els altres en tenen trenta-un, menys el febrer.</p>'),
            css: estils('#16a085'),
            inici: '',
            solucio: 'function diesDelMes(any, mes) {\n  return new Date(any, mes, 0).getDate();\n}\n\nfunction esTraspas(any) {\n  return diesDelMes(any, 2) === 29;\n}\n\nlet avui = new Date();\nconsole.log(`El mes actual té ${diesDelMes(avui.getFullYear(), avui.getMonth() + 1)} dies`);\n',
            proves: [[], { e: [], avui: [2028, 2, 10, 10, 0] }, { e: [], avui: [2027, 11, 3, 10, 0] }],
            crides: [['diesDelMes', [2027, 1]], ['diesDelMes', [2027, 2]], ['diesDelMes', [2028, 2]], ['diesDelMes', [2027, 4]], ['diesDelMes', [2027, 12]], ['esTraspas', [2028]], ['esTraspas', [2027]], ['esTraspas', [2000]], ['esTraspas', [2100]]],
            cal: [{ re: /function\s+esTraspas[\s\S]*?diesDelMes\s*\(/, msg: 'esTraspas ha de fer servir diesDelMes.' }] }),
          pista: 'Amb el mes de 1 a 12, <code>new Date(any, mes, 0)</code> és el dia 0 del mes <b>següent</b>: l\'últim dia del mes que vols.',
          explica: 'Fixa\'t que el laboratori ha provat el 2000 (de traspàs) i el 2100 (no ho és): les regles dels anys de traspàs tenen excepcions, però Date ja les coneix.' }
      ] },

    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'Còpies de dates', icona: '🪞', xp: 70,
      resum: 'Descobreix que una assignació no copia una data i arregla-ho amb new Date(data).',
      intro: 'Les dates són objectes, com els arrays: <code>let b = a</code> no en fa una còpia, i un <code>set…</code> a <code>b</code> també canvia <code>a</code>.',
      passos: [
        { tipus: 'choice', pos: 0, enunciat: 'Què mostra <code>let a = new Date(2027, 0, 14); let b = a; b.setDate(20); console.log(a.getDate());</code>?',
          ops: ['<code>20</code>: a i b són la mateixa data', '<code>14</code>, perquè b és una còpia', 'Un error, perquè a no es pot modificar', '<code>34</code>, perquè setDate suma'],
          pista: 'Quantes dates hi ha en aquest codi?',
          explica: 'Només n\'hi ha una: <code>b</code> és un altre nom per a la mateixa data, i el <code>setDate</code> es veu des de <code>a</code>.' },
        { tipus: 'custom', enunciat: 'Aquest script vol mostrar l\'inici i el final d\'una setmana de pràctiques, però les dues dates surten iguals. Arregla-ho fent que <code>fi</code> sigui una <b>còpia</b> de <code>inici</code>. Després, afegeix al final un <b>avís</b> que digui si les dues variables són el mateix moment, comparant les marques de temps: <code>Mateix moment? false</code>.',
          crea: LAB({
            html: pagina('Pràctiques', '  <h1>Setmana de pràctiques</h1>\n  <p class="nota">Les pràctiques duren una setmana a partir del dia d\'inici.</p>'),
            css: estils('#2980b9'),
            inici: 'let inici = new Date(2027, 0, 18);\nlet fi = inici;\nfi.setDate(fi.getDate() + 7);\n\nconsole.log(`Inici: ${inici.toLocaleDateString("ca-ES")}`);\nconsole.log(`Fi: ${fi.toLocaleDateString("ca-ES")}`);\n',
            solucio: 'let inici = new Date(2027, 0, 18);\nlet fi = new Date(inici);\nfi.setDate(fi.getDate() + 7);\n\nconsole.log(`Inici: ${inici.toLocaleDateString("ca-ES")}`);\nconsole.log(`Fi: ${fi.toLocaleDateString("ca-ES")}`);\nalert(`Mateix moment? ${inici.getTime() === fi.getTime()}`);\n',
            proves: [[]],
            cal: [{ re: /new\s+Date\(\s*inici\s*(\.getTime\(\s*\))?\s*\)/, msg: 'la còpia s\'ha de fer amb new Date(inici).' },
                  { re: /getTime\s*\(\s*\)[^;]*===|===[^;]*getTime\s*\(\s*\)/, msg: 'has de comparar les marques de temps amb getTime() i ===.' }] }),
          pista: '<code>let fi = new Date(inici);</code> crea una data nova amb el mateix moment. Per comparar, <code>inici.getTime() === fi.getTime()</code>, entre parèntesis o dins <code>${…}</code>.',
          explica: 'Amb la còpia, l\'inici continua sent el 18 i el final és el 25. I recorda: per saber si dues dates són el mateix moment, no compares les dates amb <code>===</code>, sinó les seves marques de temps.' }
      ] },

    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'En català, si us plau', icona: '🗣️', xp: 70,
      resum: 'Mostra dates i hores en català amb toLocaleDateString i toLocaleTimeString.',
      intro: '<code>toLocaleDateString("ca-ES")</code> i <code>toLocaleTimeString("ca-ES")</code> mostren la data i l\'hora en el format habitual en català. Amb opcions, es pot triar quines parts surten.',
      passos: [
        { tipus: 'match', enunciat: 'Amb el 14 de gener de 2027 a les 10:30, què dona cada mètode?',
          elements: ['<code>toLocaleDateString("ca-ES")</code>', '<code>toLocaleTimeString("ca-ES")</code>', '<code>toISOString()</code>', '<code>toDateString()</code>', '<code>toLocaleDateString("ca-ES", { day: "2-digit", month: "2-digit", year: "numeric" })</code>'],
          opcions: ['14/1/2027', '10:30:00', '2027-01-14T09:30:00.000Z', 'Thu Jan 14 2027', '14/01/2027'],
          ok: [0, 1, 2, 3, 4],
          pista: 'L\'ISO està en hora UTC i <code>toDateString</code> és en anglès.',
          explica: 'Fixa\'t en l\'ISO: 09:30 i una <code>Z</code>, perquè és l\'hora de Greenwich. I les opcions <code>"2-digit"</code> afegeixen el zero davant del dia i del mes.' },
        { tipus: 'custom', enunciat: 'Mostra per la <b>consola</b>, en tres línies, el moment actual: la data curta (<code>14/1/2027</code>), la data llarga amb el dia de la setmana i el mes en lletres (<code>dijous, 14 de gener del 2027</code>) i l\'hora (<code>10:30:00</code>).',
          crea: LAB({
            html: pagina('Rellotge', '  <h1>Data i hora</h1>\n  <p class="nota">En català, com les escriuríem a mà.</p>'),
            css: estils('#c0392b'),
            inici: 'let ara = new Date();\n\n',
            solucio: 'let ara = new Date();\n\nconsole.log(ara.toLocaleDateString("ca-ES"));\nconsole.log(ara.toLocaleDateString("ca-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));\nconsole.log(ara.toLocaleTimeString("ca-ES"));\n',
            proves: [[], { e: [], avui: [2027, 8, 1, 9, 5] }],
            cal: [{ re: /toLocaleDateString\s*\(/, n: 2, msg: 'les dues dates s\'han de mostrar amb toLocaleDateString.' },
                  { re: /toLocaleTimeString\s*\(/, msg: 'l\'hora s\'ha de mostrar amb toLocaleTimeString.' },
                  { re: /weekday/, msg: 'la data llarga necessita l\'opció weekday: "long".' }] }),
          pista: 'Per a la data llarga, les opcions <code>{ weekday: "long", day: "numeric", month: "long", year: "numeric" }</code>.',
          explica: 'El navegador s\'encarrega de la gramàtica: «del 2027», «d\'agost»… Per això, quan es pot, és millor fer servir <code>toLocale…</code> que construir-ho a mà.' }
      ] },

    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'Un format propi', icona: '🖋️', xp: 80,
      resum: 'Construeix el format dd/mm/aaaa i hh:mm amb funcions pròpies.',
      intro: 'Quan el format ha de ser exactament un, el podem construir amb els <code>get…</code> i una funció que posa un zero davant dels números d\'una xifra.',
      passos: [
        { tipus: 'tria', opcions: ['Retorna amb dues xifres', 'No ho fa bé'],
          enunciat: 'Quines d\'aquestes implementacions de <code>dosXifres(n)</code> funcionen bé amb 0, 5, 10 i 31?',
          elements: ['<code>return n &lt; 10 ? "0" + n : String(n);</code>', '<code>return "0" + n;</code>', '<code>return n &lt;= 10 ? "0" + n : String(n);</code>', '<code>if (n &lt; 10) { return "0" + n; } return "" + n;</code>', '<code>return n &lt; 10 ? 0 + n : n;</code>'],
          ok: [0, 1, 1, 0, 1],
          pista: 'Prova mentalment cada una amb el 5 i amb el 10.',
          explica: '<code>"0" + n</code> sempre posaria el zero (<samp>031</samp>); amb <code>&lt;= 10</code>, el 10 seria <samp>010</samp>; i <code>0 + n</code> és una suma, no una concatenació.' },
        { tipus: 'custom', enunciat: 'Declara <code>dosXifres(n)</code>, que retorna el número com a text amb un zero davant si té una sola xifra; <code>formatData(data)</code>, que retorna <code>05/01/2027</code>; i <code>formatHora(data)</code>, que retorna <code>09:05</code>. Les dues últimes han de fer servir <code>dosXifres</code>. Mostra per la <b>consola</b> <code>Avui és 14/01/2027 i són les 10:30</code>.',
          crea: LAB({
            html: pagina('Format', '  <h1>Registre d\'entrades</h1>\n  <p class="nota">Format de les dates: dd/mm/aaaa. Format de les hores: hh:mm.</p>'),
            css: estils('#c2185b'),
            inici: '',
            solucio: 'function dosXifres(n) {\n  return n < 10 ? "0" + n : String(n);\n}\n\nfunction formatData(data) {\n  return `${dosXifres(data.getDate())}/${dosXifres(data.getMonth() + 1)}/${data.getFullYear()}`;\n}\n\nfunction formatHora(data) {\n  return `${dosXifres(data.getHours())}:${dosXifres(data.getMinutes())}`;\n}\n\nlet ara = new Date();\nconsole.log(`Avui és ${formatData(ara)} i són les ${formatHora(ara)}`);\n',
            proves: [[], { e: [], avui: [2027, 4, 5, 9, 5] }, { e: [], avui: [2027, 12, 31, 23, 59] }],
            crides: [['dosXifres', [0]], ['dosXifres', [5]], ['dosXifres', [10]], ['dosXifres', [31]], ['formatData', [D(2027, 1, 5)]], ['formatData', [D(2027, 10, 12)]], ['formatHora', [D(2027, 1, 5, 0, 0)]], ['formatHora', [D(2027, 1, 5, 14, 7)]]],
            cal: [{ re: /function\s+formatData[\s\S]*?dosXifres\s*\(/, msg: 'formatData ha de fer servir dosXifres.' },
                  { re: /function\s+formatHora[\s\S]*?dosXifres\s*\(/, msg: 'formatHora ha de fer servir dosXifres.' }] }),
          pista: '<code>dosXifres</code> ha de retornar sempre un text: <code>n &lt; 10 ? "0" + n : String(n)</code>. No oblidis el <code>+ 1</code> del mes.',
          explica: 'Fixa\'t que <code>dosXifres(10)</code> retorna el text <code>"10"</code> i no el número 10: el laboratori ho distingeix (<code>\'10\'</code>). Una funció ha de retornar sempre el mateix tipus.' }
      ] },

    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'Comparar dates', icona: '⚖️', xp: 70,
      resum: 'Compara dates amb < i >, comprova si són el mateix dia i classifica exàmens en fets i pendents.',
      intro: 'Les dates es comparen amb <code>&lt;</code> i <code>&gt;</code>. Per saber si són el mateix dia, s\'han de comparar l\'any, el mes i el dia.',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'Amb <code>let a = new Date(2027, 0, 1); let b = new Date(2027, 0, 1);</code>, quina expressió dona <code>true</code>?',
          ops: ['<code>a.getTime() === b.getTime()</code>', '<code>a === b</code>', '<code>a &lt; b</code>', '<code>a.toString() === b.getTime()</code>'],
          pista: 'Dos objectes diferents mai no són <code>===</code>.',
          explica: 'Són dues dates diferents del mateix moment: cal comparar-ne les marques de temps. <code>a &lt; b</code> és fals perquè són iguals.' },
        { tipus: 'custom', enunciat: 'Declara <code>mateixDia(a, b)</code>, que retorna <code>true</code> si les dues dates són el mateix dia (encara que l\'hora sigui diferent), i <code>estatExamen(data)</code>, que retorna <code>avui</code> si l\'examen és avui, <code>fet</code> si ja ha passat i <code>pendent</code> si encara ha de venir. Fes servir <code>mateixDia</code>. Després, mostra per la <b>consola</b> cada examen de <code>EXAMENS</code> amb el format <code>12/1/2027: fet</code>.',
          crea: LAB({
            html: pagina('Exàmens', '  <h1>Calendari d\'exàmens</h1>\n  <p class="nota">Exàmens del segon trimestre de Llenguatge de marques.</p>'),
            css: estils('#34495e'),
            inici: 'const EXAMENS = [new Date(2027, 0, 12, 9, 0), new Date(2027, 0, 14, 12, 0), new Date(2027, 0, 28, 9, 0), new Date(2027, 1, 18, 9, 0)];\n\n',
            solucio: 'const EXAMENS = [new Date(2027, 0, 12, 9, 0), new Date(2027, 0, 14, 12, 0), new Date(2027, 0, 28, 9, 0), new Date(2027, 1, 18, 9, 0)];\n\nfunction mateixDia(a, b) {\n  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();\n}\n\nfunction estatExamen(data) {\n  let avui = new Date();\n  if (mateixDia(data, avui)) {\n    return "avui";\n  }\n  return data < avui ? "fet" : "pendent";\n}\n\nfor (let examen of EXAMENS) {\n  console.log(`${examen.toLocaleDateString("ca-ES")}: ${estatExamen(examen)}`);\n}\n',
            proves: [[], { e: [], avui: [2027, 1, 28, 8, 0] }, { e: [], avui: [2027, 3, 1, 10, 0] }, { e: [], avui: [2027, 1, 1, 10, 0] }],
            crides: [['mateixDia', [D(2027, 1, 14, 0, 0), D(2027, 1, 14, 23, 59)]], ['mateixDia', [D(2027, 1, 14), D(2027, 1, 15)]], ['mateixDia', [D(2027, 1, 14), D(2028, 1, 14)]], ['mateixDia', [D(2027, 1, 14), D(2027, 2, 14)]], ['estatExamen', [D(2027, 1, 14, 18, 0)]], ['estatExamen', [D(2027, 1, 13, 18, 0)]], ['estatExamen', [D(2027, 1, 15, 8, 0)]]],
            cal: [{ re: /function\s+estatExamen[\s\S]*?mateixDia\s*\(/, msg: 'estatExamen ha de fer servir mateixDia.' }] }),
          pista: 'Primer comprova si és el mateix dia; si no, n\'hi ha prou de comparar <code>data &lt; avui</code>. Així, l\'examen d\'avui a les 12:00 no surt com a «pendent» ni com a «fet».',
          explica: 'Comprovar primer el mateix dia resol el cas de l\'examen d\'avui: a les 10:30 encara no s\'ha fet, però tampoc no és un examen futur qualsevol.' }
      ] },

    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'Arrodonir', icona: '🔢', xp: 60,
      resum: 'Fes servir Math.round, floor i ceil, i toFixed per mostrar decimals.',
      intro: 'Abans de comptar dies, cal saber arrodonir: <code>Math.round</code> (al més proper), <code>Math.floor</code> (avall), <code>Math.ceil</code> (amunt) i <code>toFixed</code> (per mostrar decimals).',
      passos: [
        { tipus: 'match', enunciat: 'Què dona cada expressió?',
          elements: ['<code>Math.round(6.5)</code>', '<code>Math.floor(6.9)</code>', '<code>Math.ceil(6.1)</code>', '<code>Math.floor(-6.1)</code>', '<code>(6.456).toFixed(2)</code>'],
          opcions: ['7', '6', '7 (amunt)', '-7', '"6.46"'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Amb els negatius, «avall» vol dir cap al número més petit.',
          explica: '<code>Math.floor(-6.1)</code> dona -7, perquè -7 és més petit que -6.1. I <code>toFixed</code> retorna un text, no un número.' },
        { tipus: 'custom', enunciat: 'Declara <code>arrodonirMig(nota)</code>, que arrodoneix al mig punt més proper (6.3 → 6.5, 6.2 → 6); <code>notaActa(nota)</code>, que arrodoneix a l\'enter més proper <b>però</b> sense que un suspès passi a aprovat (4.9 → 4, 7.5 → 8); i <code>mitjanaText(notes)</code>, que retorna la mitjana d\'un array com a text amb <b>dos decimals</b>. Mostra per la <b>consola</b> la nota d\'acta i la mitjana amb dos decimals de <code>NOTES</code>.',
          crea: LAB({
            html: pagina('Acta', '  <h1>Notes de l\'acta</h1>\n  <p class="nota">A l\'acta només hi van notes enteres. Un 4,9 continua sent un suspès.</p>'),
            css: estils('#27ae60'),
            inici: 'const NOTES = [6.3, 4.9, 7.5, 8.25];\n\n',
            solucio: 'const NOTES = [6.3, 4.9, 7.5, 8.25];\n\nfunction arrodonirMig(nota) {\n  return Math.round(nota * 2) / 2;\n}\n\nfunction notaActa(nota) {\n  return nota < 5 ? Math.floor(nota) : Math.round(nota);\n}\n\nfunction mitjanaText(notes) {\n  let suma = 0;\n  for (let n of notes) {\n    suma += n;\n  }\n  return (suma / notes.length).toFixed(2);\n}\n\nfor (let nota of NOTES) {\n  console.log(`${nota} → acta: ${notaActa(nota)}`);\n}\nconsole.log(`Mitjana: ${mitjanaText(NOTES)}`);\n',
            proves: [[]],
            crides: [['arrodonirMig', [6.3]], ['arrodonirMig', [6.2]], ['arrodonirMig', [6.75]], ['arrodonirMig', [9.9]], ['notaActa', [4.9]], ['notaActa', [4.4]], ['notaActa', [5.4]], ['notaActa', [7.5]], ['notaActa', [10]], ['mitjanaText', [[6, 7]]], ['mitjanaText', [[5, 6, 6]]]],
            cal: [{ re: /Math\.round\s*\(/, msg: 'has de fer servir Math.round.' }, { re: /Math\.floor\s*\(/, msg: 'notaActa ha de fer servir Math.floor per als suspesos.' }, { re: /\.toFixed\s*\(\s*2\s*\)/, msg: 'la mitjana s\'ha de mostrar amb toFixed(2).' }] }),
          pista: 'Arrodonir al mig punt: multiplica per 2, arrodoneix i divideix per 2. Per a l\'acta, un ternari: si és menor que 5, <code>Math.floor</code>; si no, <code>Math.round</code>.',
          explica: '<code>toFixed(2)</code> retorna un text: el laboratori ho mostra entre cometes (<code>\'6.50\'</code>). Si el necessitessis per fer càlculs, l\'hauries de tornar a convertir amb <code>Number</code>.' }
      ] },

    /* 11 ----------------------------------------------------------------- */
    { id: 'a11', titol: 'Quants dies falten?', icona: '⏳', xp: 80,
      resum: 'Calcula la diferència en dies entre dues dates i arrodoneix per l\'horari d\'estiu.',
      intro: 'Restar dues dates dona mil·lisegons. Dividits per <code>1000 * 60 * 60 * 24</code>, són dies; i <code>Math.round</code> corregeix el dia de 23 o 25 hores del canvi d\'hora.',
      passos: [
        { tipus: 'number', enunciat: 'Quants dies hi ha del 14 de gener de 2027 al 1 de febrer de 2027?', ok: 18,
          pista: 'Del 14 al 31 de gener n\'hi ha 17, i un més fins a l\'1 de febrer.',
          explica: '31 - 14 = 17 dies fins al 31 de gener, i un més fins a l\'1 de febrer: 18.' },
        { tipus: 'custom', enunciat: 'Declara <code>diesEntre(a, b)</code>, que retorna quants dies hi ha de <code>a</code> fins a <code>b</code> (negatiu si <code>b</code> és anterior), arrodonit amb <code>Math.round</code>. Fes servir la constant <code>MS_DIA</code>. Després, calcula els dies que falten per a l\'<code>EXAMEN</code> des d\'avui <b>a mitjanit</b> i mostra un <b>avís</b>: <code>Falten 6 dies per a l\'examen</code>, <code>L\'examen és avui</code> o <code>L\'examen ja ha passat</code>.',
          crea: LAB({
            html: pagina('Compte enrere', '  <h1>Compte enrere</h1>\n  <p class="nota">Examen final: 20 de gener de 2027.</p>'),
            css: estils('#d35400'),
            inici: MS + 'const EXAMEN = new Date(2027, 0, 20);\n\n',
            solucio: MS + 'const EXAMEN = new Date(2027, 0, 20);\n\nfunction diesEntre(a, b) {\n  return Math.round((b - a) / MS_DIA);\n}\n\nlet avui = new Date();\navui.setHours(0, 0, 0, 0);\nlet dies = diesEntre(avui, EXAMEN);\n\nif (dies > 0) {\n  alert(`Falten ${dies} dies per a l\'examen`);\n} else if (dies === 0) {\n  alert("L\'examen és avui");\n} else {\n  alert("L\'examen ja ha passat");\n}\n',
            proves: [[], { e: [], avui: [2027, 1, 20, 18, 0] }, { e: [], avui: [2027, 1, 21, 0, 5] }, { e: [], avui: [2026, 12, 20, 23, 59] }],
            crides: [['diesEntre', [D(2027, 1, 14), D(2027, 2, 1)]], ['diesEntre', [D(2027, 2, 1), D(2027, 1, 14)]], ['diesEntre', [D(2027, 3, 1), D(2027, 4, 1)]], ['diesEntre', [D(2027, 10, 1), D(2027, 11, 1)]], ['diesEntre', [D(2026, 12, 31), D(2027, 1, 1)]], ['diesEntre', [D(2027, 5, 5), D(2027, 5, 5)]]],
            cal: [{ re: /Math\.round\s*\(/, msg: 'la diferència s\'ha d\'arrodonir amb Math.round.' }, { re: /setHours\s*\(\s*0/, msg: 'avui s\'ha de posar a mitjanit amb setHours(0, 0, 0, 0).' }] }),
          pista: 'Sense posar <code>avui</code> a mitjanit, a les 10:30 faltarien 5,56 dies i, arrodonint, en sortirien 6 o 5 segons l\'hora.',
          explica: 'El laboratori ha provat l\'1 d\'abril menys l\'1 de març (31 dies, amb un dia de 23 hores pel canvi a l\'horari d\'estiu) i el cas de l\'examen el mateix dia a les 18:00.' }
      ] },

    /* 12 ----------------------------------------------------------------- */
    { id: 'a12', titol: 'El teu aniversari', icona: '🎂', xp: 90,
      resum: 'Calcula els dies que falten per al pròxim aniversari, també quan ja ha passat aquest any o és avui.',
      intro: 'És l\'exemple de la teoria, amb un parell de casos a vigilar: si l\'aniversari ja ha passat aquest any, el següent és l\'any que ve; i si és avui, falten 0 dies.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Per què, a <code>diesFinsAniversari</code>, es posa <code>avui</code> a mitjanit abans de comparar?',
          ops: ['Perquè el mateix dia doni 0 i no l\'any següent',
                'Perquè new Date() sempre dona una hora equivocada',
                'Perquè getFullYear() necessita la data a mitjanit',
                'Perquè les dates no es poden comparar si tenen hora'],
          pista: 'L\'aniversari es crea a les 00:00. Què passa el mateix dia, a les 10:30?',
          explica: 'Si <code>avui</code> conservés les 10:30, el mateix dia de l\'aniversari seria posterior a l\'aniversari de les 00:00, i semblaria que ja ha passat.' },
        { tipus: 'custom', enunciat: 'Declara <code>diesFinsAniversari(dia, mes)</code>, amb el mes de 1 a 12, que retorna els dies que falten per al pròxim aniversari. Després, demana el dia i el mes (<b>primer el dia</b>) i mostra un <b>avís</b> amb <code>Falten 162 dies per al teu aniversari!</code>, o amb <code>Per molts anys!</code> si és avui.',
          crea: LAB({
            html: pagina('Aniversari', '  <h1>Quant falta per al teu aniversari?</h1>\n  <p class="nota">Escriu el dia i el mes en què vas néixer.</p>'),
            css: estils('#c2185b'),
            inici: MS + '\n',
            solucio: MS + '\nfunction diesFinsAniversari(dia, mes) {\n  let avui = new Date();\n  avui.setHours(0, 0, 0, 0);\n  let aniversari = new Date(avui.getFullYear(), mes - 1, dia);\n  if (aniversari < avui) {\n    aniversari.setFullYear(avui.getFullYear() + 1);\n  }\n  return Math.round((aniversari - avui) / MS_DIA);\n}\n\nlet dia = Number(prompt("Quin dia vas néixer?"));\nlet mes = Number(prompt("De quin mes (1-12)?"));\nlet dies = diesFinsAniversari(dia, mes);\n\nif (dies === 0) {\n  alert("Per molts anys!");\n} else {\n  alert(`Falten ${dies} dies per al teu aniversari!`);\n}\n',
            proves: [['25', '6'], ['14', '1'], ['13', '1'], ['15', '1'], { e: ['1', '1'], avui: [2027, 12, 31, 22, 0] }, { e: ['31', '12'], avui: [2027, 1, 1, 0, 30] }],
            crides: [['diesFinsAniversari', [25, 6]], ['diesFinsAniversari', [14, 1]], ['diesFinsAniversari', [13, 1]], ['diesFinsAniversari', [15, 1]], ['diesFinsAniversari', [1, 4]]] }),
          pista: 'Crea l\'aniversari d\'aquest any amb <code>new Date(avui.getFullYear(), mes - 1, dia)</code>. Si és anterior a avui, suma-li un any amb <code>setFullYear</code>.',
          explica: 'El laboratori ha provat l\'aniversari avui (0 dies), ahir (364 dies, el de l\'any que ve) i demà, i també els canvis d\'any: l\'1 de gener vist des del 31 de desembre.' }
      ] },

    /* 13 ----------------------------------------------------------------- */
    { id: 'a13', titol: 'Quina edat tens?', icona: '🎓', xp: 90,
      resum: 'Calcula l\'edat correctament, tenint en compte si ja ha arribat l\'aniversari.',
      intro: 'L\'edat no és la diferència en dies entre 365: hi ha anys de traspàs. Es resten els anys i, si aquest any encara no ha arribat l\'aniversari, se\'n resta un.',
      passos: [
        { tipus: 'tria', opcions: ['Té 18 anys', 'Encara en té 17'],
          enunciat: 'Avui és el 14 de gener de 2027. Quins alumnes, nascuts el 2008, ja han fet els 18 anys?',
          elements: ['Nascut el 3 de gener de 2008', 'Nascuda el 14 de gener de 2008', 'Nascut el 15 de gener de 2008', 'Nascuda el 25 de juny de 2008', 'Nascut l\'1 de gener de 2008'],
          ok: [0, 0, 1, 1, 0],
          pista: 'Compara el dia i el mes de naixement amb el 14 de gener.',
          explica: 'Qui fa anys avui ja els ha fet. Qui els fa demà o més endavant, aquest any encara en té 17.' },
        { tipus: 'custom', enunciat: 'Declara <code>calcularEdat(naixement, avui = new Date())</code>, que retorna l\'edat en anys, i <code>esMajorDEdat(naixement)</code>, que retorna <code>true</code> si té 18 anys o més, fent servir <code>calcularEdat</code>. Després demana l\'any, el mes (1–12) i el dia de naixement, en aquest ordre, i mostra un <b>avís</b> com <code>Tens 18 anys i ets major d\'edat</code> o <code>Tens 17 anys i no ets major d\'edat</code>.',
          crea: LAB({
            html: pagina('Edat', '  <h1>Quina edat tens?</h1>\n  <p class="nota">Per fer algunes gestions de la matrícula cal ser major d\'edat.</p>'),
            css: estils('#2f4ea3'),
            inici: '',
            solucio: 'function calcularEdat(naixement, avui = new Date()) {\n  let edat = avui.getFullYear() - naixement.getFullYear();\n  let aniversari = new Date(avui.getFullYear(), naixement.getMonth(), naixement.getDate());\n  if (avui < aniversari) {\n    edat--;\n  }\n  return edat;\n}\n\nfunction esMajorDEdat(naixement) {\n  return calcularEdat(naixement) >= 18;\n}\n\nlet any = Number(prompt("Any de naixement:"));\nlet mes = Number(prompt("Mes de naixement (1-12):"));\nlet dia = Number(prompt("Dia de naixement:"));\nlet naixement = new Date(any, mes - 1, dia);\n\nif (esMajorDEdat(naixement)) {\n  alert(`Tens ${calcularEdat(naixement)} anys i ets major d\'edat`);\n} else {\n  alert(`Tens ${calcularEdat(naixement)} anys i no ets major d\'edat`);\n}\n',
            proves: [['2008', '1', '14'], ['2008', '1', '15'], ['2000', '6', '25'], ['2010', '12', '31'], { e: ['2008', '12', '31'], avui: [2026, 12, 31, 8, 0] }],
            crides: [['calcularEdat', [D(2008, 6, 25), D(2027, 1, 14)]], ['calcularEdat', [D(2008, 1, 14), D(2027, 1, 14)]], ['calcularEdat', [D(2008, 1, 15), D(2027, 1, 14)]], ['calcularEdat', [D(2008, 2, 29), D(2026, 2, 28)]], ['calcularEdat', [D(2008, 2, 29), D(2026, 3, 1)]], ['calcularEdat', [D(1990, 1, 1)]], ['esMajorDEdat', [D(2009, 1, 14)]], ['esMajorDEdat', [D(2009, 1, 13)]], ['esMajorDEdat', [D(2009, 1, 15)]]],
            cal: [{ re: /function\s+esMajorDEdat[\s\S]*?calcularEdat\s*\(/, msg: 'esMajorDEdat ha de fer servir calcularEdat.' }, { re: /avui\s*=\s*new\s+Date\s*\(\s*\)/, msg: 'el paràmetre avui ha de tenir new Date() com a valor per defecte.' }] }),
          pista: 'Resta els anys i crea l\'aniversari d\'aquest any amb el mes i el dia del naixement. Si <code>avui</code> és anterior a aquest aniversari, resta\'n un.',
          explica: 'El paràmetre <code>avui</code> amb valor per defecte permet provar la funció amb qualsevol data, com ha fet el laboratori (fins i tot amb algú nascut el 29 de febrer).' }
      ] },

    /* 14 ----------------------------------------------------------------- */
    { id: 'a14', titol: 'Dies lectius', icona: '🏫', xp: 90,
      resum: 'Recorre dies amb un bucle i compta els que no són de cap de setmana.',
      intro: 'Per recórrer dies es pot fer un bucle amb una data que avança d\'un en un amb <code>setDate(getDate() + 1)</code>.',
      passos: [
        { tipus: 'number', enunciat: 'Què retorna <code>new Date(2027, 0, 17).getDay()</code>, si el 17 de gener de 2027 és diumenge?', ok: 0,
          pista: 'La setmana de <code>getDay()</code> comença en diumenge.',
          explica: 'Diumenge és el 0 i dissabte, el 6. Els caps de setmana són, doncs, els dies amb <code>getDay()</code> 0 o 6.' },
        { tipus: 'custom', enunciat: 'Declara <code>esCapDeSetmana(data)</code>, que retorna <code>true</code> si és dissabte o diumenge, i <code>diesLectius(inici, fi)</code>, que retorna quants dies de dilluns a divendres hi ha de <code>inici</code> a <code>fi</code>, <b>tots dos inclosos</b>, recorrent els dies amb un bucle i <b>sense modificar</b> les dates que rep. Mostra per la <b>consola</b> <code>Dies lectius fins a les vacances: 5</code>, des d\'avui (a mitjanit) fins a <code>VACANCES</code>.',
          crea: LAB({
            html: pagina('Dies lectius', '  <h1>Quants dies de classe queden?</h1>\n  <p class="nota">Comptem de dilluns a divendres, sense festius.</p>'),
            css: estils('#16a085'),
            inici: 'const VACANCES = new Date(2027, 0, 20);\n\n',
            solucio: 'const VACANCES = new Date(2027, 0, 20);\n\nfunction esCapDeSetmana(data) {\n  return data.getDay() === 0 || data.getDay() === 6;\n}\n\nfunction diesLectius(inici, fi) {\n  let dia = new Date(inici);\n  let compte = 0;\n  for (; dia <= fi; dia.setDate(dia.getDate() + 1)) {\n    if (!esCapDeSetmana(dia)) {\n      compte++;\n    }\n  }\n  return compte;\n}\n\nlet avui = new Date();\navui.setHours(0, 0, 0, 0);\nconsole.log(`Dies lectius fins a les vacances: ${diesLectius(avui, VACANCES)}`);\n',
            proves: [[], { e: [], avui: [2027, 1, 18, 9, 0] }, { e: [], avui: [2027, 1, 23, 9, 0] }],
            crides: [['esCapDeSetmana', [D(2027, 1, 16)]], ['esCapDeSetmana', [D(2027, 1, 17)]], ['esCapDeSetmana', [D(2027, 1, 18)]], ['diesLectius', [D(2027, 1, 18), D(2027, 1, 24)], true], ['diesLectius', [D(2027, 1, 16), D(2027, 1, 17)], true], ['diesLectius', [D(2027, 1, 1), D(2027, 1, 31)], true], ['diesLectius', [D(2027, 3, 1), D(2027, 4, 30)], true], ['diesLectius', [D(2027, 1, 20), D(2027, 1, 14)], true]],
            cal: [{ re: /function\s+diesLectius[\s\S]*?esCapDeSetmana\s*\(/, msg: 'diesLectius ha de fer servir esCapDeSetmana.' }] }),
          pista: 'Dins <code>diesLectius</code>, copia l\'inici (<code>let dia = new Date(inici)</code>) i fes un <code>for</code> sense inici: <code>for (; dia &lt;= fi; dia.setDate(dia.getDate() + 1))</code>. A cada volta, compta si no és cap de setmana.',
          explica: 'Un <code>for</code> pot tenir qualsevol condició i qualsevol pas, no només un comptador: aquí el pas avança la data un dia. Com que treballes amb una còpia, les dates que reps no canvien.' }
      ] },

    /* 15 ----------------------------------------------------------------- */
    { id: 'a15', titol: 'Repte: el calendari del mes', icona: '🏆', xp: 110,
      resum: 'Construeix el calendari d\'un mes com una matriu de setmanes i mostra\'l a la consola.',
      intro: 'Darrer repte, que ajunta els apartats 4 i 5: el calendari d\'un mes és una matriu amb una fila per setmana i set columnes, de dilluns a diumenge.',
      passos: [
        { tipus: 'choice', pos: 3, enunciat: 'Amb la setmana de dilluns (0) a diumenge (6), quina expressió converteix <code>getDay()</code> en la columna correcta?',
          ops: ['<code>(data.getDay() + 6) % 7</code>', '<code>(data.getDay() - 1) % 7</code>', '<code>(data.getDay() + 1) % 7</code>', '<code>(7 - data.getDay()) % 7</code>'],
          pista: 'El diumenge (0) ha d\'anar a la columna 6 i el dilluns (1), a la 0.',
          explica: 'Amb <code>(getDay() + 6) % 7</code>: el diumenge dona (0 + 6) % 7 = 6 i el dilluns, (1 + 6) % 7 = 0. <code>(getDay() - 1) % 7</code> donaria -1 per al diumenge.' },
        { tipus: 'custom', enunciat: 'Declara <code>calendari(any, mes)</code>, amb el mes de 1 a 12, que retorna una matriu amb una fila per setmana i 7 columnes (de dilluns a diumenge), amb el número de cada dia o <code>null</code> a les caselles buides. Declara <code>mostrarCalendari(any, mes)</code>, que mostra per la <b>consola</b> la capçalera <code>dl dt dc dj dv ds dg</code> i cada setmana en una línia, amb cada casella de dos caràcters (<code>" 5"</code>, <code>"14"</code> o <code>"  "</code>) separades per un espai. Crida <code>mostrarCalendari</code> amb el mes actual.',
          crea: LAB({
            html: pagina('Calendari', '  <h1>Calendari del mes</h1>\n  <p class="nota">Les setmanes comencen en dilluns.</p>'),
            css: estils('#c0392b'),
            inici: '',
            solucio: 'function calendari(any, mes) {\n  let primer = new Date(any, mes - 1, 1);\n  let dies = new Date(any, mes, 0).getDate();\n  let setmanes = [];\n  let setmana = [];\n  for (let i = 0; i < (primer.getDay() + 6) % 7; i++) {\n    setmana.push(null);\n  }\n  for (let dia = 1; dia <= dies; dia++) {\n    setmana.push(dia);\n    if (setmana.length === 7) {\n      setmanes.push(setmana);\n      setmana = [];\n    }\n  }\n  if (setmana.length > 0) {\n    for (let i = setmana.length; i < 7; i++) {\n      setmana.push(null);\n    }\n    setmanes.push(setmana);\n  }\n  return setmanes;\n}\n\nfunction casella(dia) {\n  if (dia === null) {\n    return "  ";\n  }\n  return dia < 10 ? " " + dia : String(dia);\n}\n\nfunction mostrarCalendari(any, mes) {\n  console.log("dl dt dc dj dv ds dg");\n  for (let setmana of calendari(any, mes)) {\n    let caselles = [];\n    for (let dia of setmana) {\n      caselles.push(casella(dia));\n    }\n    console.log(caselles.join(" "));\n  }\n}\n\nlet avui = new Date();\nmostrarCalendari(avui.getFullYear(), avui.getMonth() + 1);\n',
            proves: [[], { e: [], avui: [2027, 2, 10, 10, 0] }, { e: [], avui: [2027, 8, 1, 10, 0] }],
            crides: [['calendari', [2027, 1]], ['calendari', [2027, 2]], ['calendari', [2026, 2]], ['calendari', [2027, 3]], ['mostrarCalendari', [2027, 11]]],
            cal: [{ re: /function\s+mostrarCalendari[\s\S]*?calendari\s*\(/, msg: 'mostrarCalendari ha de fer servir calendari.' }] }),
          pista: 'Comença la primera setmana amb tantes caselles <code>null</code> com la columna del dia 1. Després afegeix els dies i, cada vegada que la setmana en té 7, posa-la a la matriu i comença\'n una de nova. Al final, omple l\'última setmana amb <code>null</code>.',
          explica: 'El laboratori ha provat mesos que comencen en dilluns (febrer de 2027, que cap just en quatre setmanes) i en diumenge (agost de 2027), que són els casos límit.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primer dia', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '8', nom: 'Mig calendari', desc: 'Completa 8 activitats', p: s => [s.n, 8] },
    { id: 'totes', ab: '15', nom: 'Any complet', desc: 'Completa les 15 activitats', p: s => [s.n, 15] },
    { id: 'mes0', ab: '0️⃣', nom: 'Gener és el zero', desc: 'Les activitats 1, 2 i 3 sense cap errada', p: s => [['a1', 'a2', 'a3'].filter(x => s.perfecta(x)).length, 3] },
    { id: 'copies', ab: '🪞', nom: 'Còpia de seguretat', desc: 'Les activitats 4 i 6 (còpies de dates) sense cap errada', p: s => [['a4', 'a6'].filter(x => s.perfecta(x)).length, 2] },
    { id: 'format', ab: '🖋️', nom: 'Dos zeros', desc: 'L\'activitat 8 (format propi) sense cap errada', p: s => [s.perfecta('a8') ? 1 : 0, 1] },
    { id: 'compte', ab: '⏳', nom: 'Compte enrere', desc: 'Completa les activitats 11 i 12 (dies que falten)', p: s => [['a11', 'a12'].filter(x => s.fet(x)).length, 2] },
    { id: 'repte', ab: '🏆', nom: 'Calendari perfecte', desc: 'El repte final sense cap errada', p: s => [s.perfecta('a15') ? 1 : 0, 1] },
    { id: 'net', ab: '🧼', nom: 'Puntual', desc: '8 activitats sense cap errada', p: s => [s.perfectes, 8] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 15 activitats sense cap errada', p: s => [s.perfectes, 15] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'lm3-date', titol: 'JavaScript · Activitats 5 · L\'objecte Date', nom: 'Activitats 5 · L\'objecte Date',
    subtitol: 'Quinze activitats per practicar l\'apartat 5. Al laboratori, «avui» és sempre el dijous 14 de gener de 2027 a les 10:30.',
    tema: 'Llenguatge de marques · Tema 3 · JavaScript', curs: ['lm3', 'activitats', 'date'], A, INSIGNIES, XP_INSIGNIA };
})();
