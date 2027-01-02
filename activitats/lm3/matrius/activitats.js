/* Llenguatge de marques · Tema 3 (JavaScript) · Activitats 4 · Arrays bidimensionals
 * Quinze activitats sobre l'apartat 4, amb el laboratori (../jslab.js). Moltes fan servir funcions (apartat 3), i el
 * laboratori les crida directament amb altres matrius per comprovar-les.
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const LAB = o => (el, H, ctx) => self.JSLAB(o)(el, H, ctx);

  const pagina = (titol, cos) => '<!DOCTYPE html>\n<html lang="ca">\n<head>\n  <meta charset="utf-8">\n  <title>' + titol + '</title>\n  <link rel="stylesheet" href="css/estils.css">\n</head>\n<body>\n' + cos + '\n  <script src="js/script.js"></script>\n</body>\n</html>';
  const estils = (color, extra) => 'body {\n  font-family: Arial, Helvetica, sans-serif;\n  background-color: #f4f6fb;\n  color: #1d2433;\n  max-width: 640px;\n  margin: 30px auto;\n  padding: 0 20px;\n}\n\nh1 {\n  color: ' + color + ';\n  border-bottom: 3px solid ' + color + ';\n  padding-bottom: 6px;\n}\n\n.nota {\n  background-color: #ffffff;\n  border-left: 5px solid ' + color + ';\n  padding: 10px 14px;\n}' + (extra ? '\n\n' + extra : '');
  const CSS_TAULA = 'table {\n  border-collapse: collapse;\n  background-color: #ffffff;\n}\n\nth,\ntd {\n  border: 1px solid #cfd8e6;\n  padding: 6px 14px;\n  text-align: center;\n}\n\nth {\n  background-color: #e8eef8;\n}';
  const taula = (cap, files) => '  <table>\n    <tr>' + cap.map(x => '<th>' + x + '</th>').join('') + '</tr>\n' + files.map(f => '    <tr>' + f.map((x, i) => (i ? '<td>' : '<th>') + x + (i ? '</td>' : '</th>')).join('') + '</tr>').join('\n') + '\n  </table>';
  const NOTES_TXT = 'const NOMS = ["Aina", "Biel", "Carla"];\nconst NOTES = [\n  [7, 8, 6, 9],\n  [5, 4, 6, 3],\n  [9, 8, 10, 9]\n];\n';
  const TAULA_NOTES = taula(['', 'Ex. 1', 'Ex. 2', 'Ex. 3', 'Ex. 4'], [['Aina', 7, 8, 6, 9], ['Biel', 5, 4, 6, 3], ['Carla', 9, 8, 10, 9]]);

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'Crear i llegir', icona: '🔢', xp: 60,
      resum: 'Llegeix elements, files i mides d\'un array bidimensional.',
      intro: 'A <code>NOTES</code>, cada fila és un alumne i cada columna, un examen. Primer la fila, després la columna.',
      passos: [
        { tipus: 'number', enunciat: 'Amb <code>let m = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];</code>, quant val <code>m[2][1]</code>?', ok: 8,
          pista: 'La fila 2 és la tercera; dins d\'ella, la posició 1 és la segona.',
          explica: '<code>m[2]</code> és <code>[7, 8, 9]</code> i el seu element 1 és el 8.' },
        { tipus: 'custom', enunciat: 'Mostra per la <b>consola</b>: la primera nota de l\'Aina (<code>7</code>), l\'última nota de la Carla (<code>9</code>) i tota la fila del Biel. Després, mostra un <b>avís</b> amb <code>La taula té 3 files i 4 columnes</code>, calculant els dos números amb <code>length</code>.',
          crea: LAB({
            html: pagina('Notes', '  <h1>Notes del trimestre</h1>\n' + TAULA_NOTES),
            css: estils('#2f4ea3', CSS_TAULA),
            inici: NOTES_TXT + '\n',
            solucio: NOTES_TXT + '\nconsole.log(NOTES[0][0]);\nconsole.log(NOTES[2][3]);\nconsole.log(NOTES[1]);\nalert(`La taula té ${NOTES.length} files i ${NOTES[0].length} columnes`);\n',
            proves: [[]],
            cal: [{ re: /NOTES\.length/, msg: 'el nombre de files s\'ha de calcular amb NOTES.length.' },
                  { re: /NOTES\[\s*0\s*\]\.length/, msg: 'el nombre de columnes s\'ha de calcular amb NOTES[0].length.' },
                  { re: /NOTES\[\s*2\s*\]\s*(\[\s*3\s*\]|\.at\(\s*-1\s*\))/, msg: 'l\'última nota de la Carla s\'ha de llegir de la matriu: NOTES[2][3].' }] }),
          pista: 'L\'Aina és la fila 0 i la Carla, la fila 2. Una fila sencera és <code>NOTES[f]</code>, sense segon índex.',
          explica: '<code>NOTES.length</code> compta les files (els arrays de dins) i <code>NOTES[0].length</code>, els elements de la primera fila, que són les columnes.' }
      ] },

    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'Tres en ratlla', icona: '✏️', xp: 60,
      resum: 'Modifica caselles d\'una matriu i mostra-la fila a fila.',
      intro: 'Un tauler de tres en ratlla és una matriu de 3 × 3. Cada casella buida conté un punt, <code>"·"</code>.',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'Quina instrucció posa una <code>"X"</code> a la casella de baix a l\'esquerra d\'un tauler de 3 × 3?',
          ops: ['<code>t[2][0] = "X";</code>', '<code>t[0][2] = "X";</code>', '<code>t[3][1] = "X";</code>', '<code>t[2] = "X";</code>'],
          pista: 'Baix és l\'última fila; esquerra, la primera columna.',
          explica: 'La fila de baix és la 2 i la columna de l\'esquerra, la 0. <code>t[0][2]</code> seria dalt a la dreta, i <code>t[2] = "X"</code> substituiria tota la fila per un text.' },
        { tipus: 'custom', enunciat: 'Posa una <code>"X"</code> al centre, una <code>"O"</code> a dalt a la dreta i una <code>"X"</code> a baix a l\'esquerra. Després, amb un bucle, mostra per la <b>consola</b> cada fila amb les caselles separades per un espai (<code>· · O</code>).',
          crea: LAB({
            html: pagina('Tres en ratlla', '  <h1>Tres en ratlla</h1>\n  <p class="nota">Juguen la X i la O per torns. Guanya qui fa tres en ratlla.</p>'),
            css: estils('#1e8a5a'),
            inici: 'let tauler = [\n  ["·", "·", "·"],\n  ["·", "·", "·"],\n  ["·", "·", "·"]\n];\n\n',
            solucio: 'let tauler = [\n  ["·", "·", "·"],\n  ["·", "·", "·"],\n  ["·", "·", "·"]\n];\n\ntauler[1][1] = "X";\ntauler[0][2] = "O";\ntauler[2][0] = "X";\n\nfor (let fila of tauler) {\n  console.log(fila.join(" "));\n}\n',
            proves: [[]],
            cal: [{ re: /tauler\[\s*1\s*\]\[\s*1\s*\]\s*=/, msg: 'la X del centre s\'ha de posar amb tauler[1][1] = "X".' },
                  { re: /\bfor\s*\(/, msg: 'has de mostrar les files amb un bucle.' },
                  { re: /\.join\s*\(/, msg: 'cada fila s\'ha de mostrar amb join(" ").' }] }),
          pista: 'Tres assignacions amb dos índexs. Per mostrar-lo, un <code>for..of</code> sobre les files i <code>fila.join(" ")</code>.',
          explica: 'La consola mostra el tauler com si fos el de veritat. Aquesta manera de mostrar una matriu fila a fila la farem servir sovint.' }
      ] },

    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'Dos bucles niuats', icona: '🔁', xp: 70,
      resum: 'Recorre tots els elements amb dos for niuats i els índexs.',
      intro: 'El bucle de fora recorre les files i, per a cada fila, el de dins en recorre les columnes.',
      passos: [
        { tipus: 'ordena', enunciat: 'Amb dos <code>for</code> niuats, en quin ordre es visiten les caselles d\'una matriu de 2 × 2?',
          elements: ['<code>[0][0]</code>', '<code>[0][1]</code>', '<code>[1][0]</code>', '<code>[1][1]</code>'],
          ok: [0, 1, 2, 3],
          pista: 'El bucle de dins fa totes les seves voltes abans que el de fora avanci.',
          explica: 'Primer tota la fila 0 i després tota la fila 1: el bucle de dins és el que canvia més de pressa.' },
        { tipus: 'custom', enunciat: 'Amb dos bucles <code>for</code> niuats amb índexs, mostra per la <b>consola</b> cada nota en el format <code>Aina, examen 1: 7</code> (el nom de <code>NOMS</code> i l\'examen comptant des d\'1). Fes servir una plantilla de text. Al final, mostra un <b>avís</b> amb <code>Total de notes: 12</code>, comptant-les dins els bucles.',
          crea: LAB({
            html: pagina('Notes', '  <h1>Totes les notes</h1>\n' + TAULA_NOTES),
            css: estils('#d35400', CSS_TAULA),
            inici: NOTES_TXT + '\n',
            solucio: NOTES_TXT + '\nlet total = 0;\nfor (let i = 0; i < NOTES.length; i++) {\n  for (let j = 0; j < NOTES[i].length; j++) {\n    console.log(`${NOMS[i]}, examen ${j + 1}: ${NOTES[i][j]}`);\n    total++;\n  }\n}\nalert(`Total de notes: ${total}`);\n',
            proves: [[]],
            cal: [{ re: /\bfor\s*\(\s*let\s+\w+\s*=\s*0/, n: 2, msg: 'has de fer servir dos for niuats amb índexs.' },
                  { re: /NOTES\[\s*\w+\s*\]\.length/, msg: 'la condició del bucle de dins ha de ser … < NOTES[i].length.' },
                  { re: /`[^`]*\$\{/, brut: true, msg: 'el missatge s\'ha de construir amb una plantilla de text.' },
                  { re: /\+\+|\+=\s*1/, msg: 'el total s\'ha de comptar dins els bucles.' }] }),
          pista: 'Dins el bucle de dins, <code>i</code> és l\'alumne i <code>j</code>, l\'examen. L\'examen «humà» és <code>j + 1</code>.',
          explica: 'Amb els dos índexs tens alhora la posició i el valor. El total, 12, és files × columnes.' }
      ] },

    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'Recórrer amb for..of', icona: '🔂', xp: 70,
      resum: 'Recorre tots els valors amb dos for..of per comptar i sumar.',
      intro: 'Quan no calen les posicions, dos <code>for..of</code> niuats són més curts: el de fora dona cada fila i el de dins, cada valor.',
      passos: [
        { tipus: 'number', enunciat: 'Quantes vegades s\'executa el cos del bucle de dins en recórrer una matriu de 4 files i 5 columnes?', ok: 20,
          pista: 'Per cada fila, tantes voltes com columnes.',
          explica: '4 × 5 = 20: tantes com elements.' },
        { tipus: 'custom', enunciat: 'Amb dos <code>for..of</code> niuats, compta les notes aprovades (5 o més) i suma-les totes. Mostra dos <b>avisos</b>: <code>Aprovades: 10 de 12</code> i <code>Mitjana general: 7</code>. Tot s\'ha de calcular.',
          crea: LAB({
            html: pagina('Resum', '  <h1>Resum del trimestre</h1>\n' + TAULA_NOTES),
            css: estils('#8e44ad', CSS_TAULA),
            inici: NOTES_TXT + '\n',
            solucio: NOTES_TXT + '\nlet aprovades = 0;\nlet suma = 0;\nlet quantes = 0;\nfor (let fila of NOTES) {\n  for (let nota of fila) {\n    if (nota >= 5) {\n      aprovades++;\n    }\n    suma += nota;\n    quantes++;\n  }\n}\nalert(`Aprovades: ${aprovades} de ${quantes}`);\nalert(`Mitjana general: ${suma / quantes}`);\n',
            proves: [[]],
            cal: [{ re: /for\s*\(\s*(let|const)\s+\w+\s+of\s+/, n: 2, msg: 'has de fer servir dos for..of niuats.' }] }),
          pista: 'Prepara els comptadors abans dels bucles. El total de notes el pots comptar dins el bucle, o calcular-lo amb les mides.',
          explica: '<code>for..of</code> és ideal per a càlculs de tota la taula en què no importa on és cada nota.' }
      ] },

    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'forEach', icona: '🌀', xp: 70,
      resum: 'Reescriu un recorregut amb forEach i funcions fletxa.',
      intro: '<code>forEach</code> crida una funció per a cada element i li passa l\'element i la posició. La funció sol ser una funció fletxa: <code>(element, index) => { … }</code>.',
      passos: [
        { tipus: 'match', enunciat: 'A <code>NOTES.forEach((fila, i) => { … });</code>, què és cada cosa?',
          elements: ['<code>forEach</code>', '<code>(fila, i) => { … }</code>', '<code>fila</code>', '<code>i</code>'],
          opcions: ['Un mètode que recorre l\'array', 'Una funció fletxa', 'L\'element de cada volta', 'La posició de l\'element'],
          ok: [0, 1, 2, 3],
          pista: 'Recorda l\'apartat 4.4.',
          explica: '<code>forEach</code> crida la funció fletxa una vegada per fila, i li passa la fila i el seu índex.' },
        { tipus: 'custom', enunciat: 'Aquest codi mostra cada fila amb dos <code>for</code>. Reescriu-lo amb <b><code>forEach</code></b> i funcions fletxa, <b>sense cap for</b>, de manera que mostri exactament el mateix.',
          crea: LAB({
            html: pagina('Notes', '  <h1>Notes per alumne</h1>\n' + TAULA_NOTES),
            css: estils('#16a085', CSS_TAULA),
            inici: NOTES_TXT + '\nfor (let i = 0; i < NOTES.length; i++) {\n  let text = "";\n  for (let j = 0; j < NOTES[i].length; j++) {\n    text += NOTES[i][j] + " ";\n  }\n  console.log(`${NOMS[i]}: ${text}`);\n}\n',
            solucio: NOTES_TXT + '\nNOTES.forEach((fila, i) => {\n  let text = "";\n  fila.forEach(nota => {\n    text += nota + " ";\n  });\n  console.log(`${NOMS[i]}: ${text}`);\n});\n',
            proves: [[]],
            no: [{ re: /\bfor\s*\(/, msg: 'En aquesta activitat no hi pot haver cap for: fes-ho amb forEach.' }],
            cal: [{ re: /\.forEach\s*\(/, n: 2, msg: 'has de fer servir forEach per a les files i per a les notes.' },
                  { re: /=>/, msg: 'fes servir funcions fletxa dins els forEach.' }] }),
          pista: 'El bucle de fora passa a ser <code>NOTES.forEach((fila, i) => { … });</code> i el de dins, <code>fila.forEach(nota => { … });</code>. Vigila el tancament: <code>});</code>.',
          explica: 'Fixa\'t que el text acaba amb un espai: el codi original també el posava. <code>forEach</code> i el <code>for</code> fan el mateix; tria el que et resulti més clar.' }
      ] },

    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'La mitjana de cada alumne', icona: '📊', xp: 80,
      resum: 'Escriu funcions que sumen i fan la mitjana d\'una fila.',
      intro: 'La fila <code>f</code> de la matriu són les notes de l\'alumne <code>f</code>. Sumar una fila és com sumar un array normal.',
      passos: [
        { tipus: 'choice', pos: 3, enunciat: 'Per mostrar la suma de cada fila amb dos bucles niuats, on s\'ha de posar <code>let suma = 0;</code>?',
          ops: ['Dins el bucle de fora, abans del de dins',
                'Abans dels dos bucles, al principi de tot',
                'Dins el bucle de dins, abans de sumar',
                'Després dels dos bucles, al final de tot'],
          pista: 'La suma ha de tornar a començar per a cada fila, però no per a cada nota.',
          explica: 'Si va abans dels dos bucles, les files s\'acumulen; si va dins el de dins, es reinicia a cada nota. Ha d\'anar al començament de cada fila.' },
        { tipus: 'custom', enunciat: 'Declara <code>sumaFila(m, f)</code>, que retorna la suma de la fila <code>f</code> de la matriu <code>m</code>, i <code>mitjanaFila(m, f)</code>, que retorna la mitjana de la fila <b>fent servir sumaFila</b>. Després, mostra per la <b>consola</b> la mitjana de cada alumne: <code>Aina: 7.5</code>.',
          crea: LAB({
            html: pagina('Mitjanes', '  <h1>Mitjana de cada alumne</h1>\n' + TAULA_NOTES),
            css: estils('#2980b9', CSS_TAULA),
            inici: NOTES_TXT + '\n',
            solucio: NOTES_TXT + '\nfunction sumaFila(m, f) {\n  let suma = 0;\n  for (let valor of m[f]) {\n    suma += valor;\n  }\n  return suma;\n}\n\nfunction mitjanaFila(m, f) {\n  return sumaFila(m, f) / m[f].length;\n}\n\nfor (let i = 0; i < NOMS.length; i++) {\n  console.log(`${NOMS[i]}: ${mitjanaFila(NOTES, i)}`);\n}\n',
            proves: [[]],
            crides: [['sumaFila', [[[1, 2, 3], [4, 5, 6]], 0], true], ['sumaFila', [[[1, 2, 3], [4, 5, 6]], 1], true], ['sumaFila', [[[10]], 0]], ['mitjanaFila', [[[1, 2, 3], [4, 5, 6]], 1], true], ['mitjanaFila', [[[7, 8], [2, 3, 4, 5]], 1]], ['mitjanaFila', [[[9]], 0]]],
            cal: [{ re: /function\s+mitjanaFila[\s\S]*?sumaFila\s*\(/, msg: 'mitjanaFila ha de fer servir sumaFila.' }] }),
          pista: '<code>m[f]</code> és un array normal: recorre\'l i suma. La mitjana és la suma entre <code>m[f].length</code>.',
          explica: 'El laboratori ha provat les funcions amb altres matrius, fins i tot amb files de mides diferents: per això la mitjana es divideix per la longitud de la fila, no per un número fix.' }
      ] },

    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'La mitjana de cada examen', icona: '📈', xp: 80,
      resum: 'Recorre una matriu per columnes.',
      intro: 'Una columna són les notes d\'un mateix examen, una de cada fila. Per recórrer-la, el bucle va per les files amb la columna fixa.',
      passos: [
        { tipus: 'choice', pos: 0, enunciat: 'Quina expressió, dins un bucle sobre les files <code>i</code>, llegeix la columna <code>c</code>?',
          ops: ['<code>m[i][c]</code>', '<code>m[c][i]</code>', '<code>m[c]</code>', '<code>m[i]</code>'],
          pista: 'Primer sempre la fila.',
          explica: 'La fila canvia a cada volta (<code>i</code>) i la columna queda fixa (<code>c</code>): <code>m[i][c]</code>.' },
        { tipus: 'custom', enunciat: 'Declara <code>sumaColumna(m, c)</code>, que retorna la suma de la columna <code>c</code>, i <code>mitjanaColumna(m, c)</code>, que en retorna la mitjana fent servir <code>sumaColumna</code>. Després, mostra per la <b>consola</b> la mitjana de cada examen: <code>Examen 1: 7</code>, <code>Examen 2: 6.666666666666667</code>…',
          crea: LAB({
            html: pagina('Exàmens', '  <h1>Mitjana de cada examen</h1>\n' + TAULA_NOTES),
            css: estils('#c0392b', CSS_TAULA),
            inici: NOTES_TXT + '\n',
            solucio: NOTES_TXT + '\nfunction sumaColumna(m, c) {\n  let suma = 0;\n  for (let fila of m) {\n    suma += fila[c];\n  }\n  return suma;\n}\n\nfunction mitjanaColumna(m, c) {\n  return sumaColumna(m, c) / m.length;\n}\n\nfor (let j = 0; j < NOTES[0].length; j++) {\n  console.log(`Examen ${j + 1}: ${mitjanaColumna(NOTES, j)}`);\n}\n',
            proves: [[]],
            crides: [['sumaColumna', [[[1, 2, 3], [4, 5, 6]], 0], true], ['sumaColumna', [[[1, 2, 3], [4, 5, 6]], 2], true], ['sumaColumna', [[[5], [6], [7]], 0]], ['mitjanaColumna', [[[1, 2, 3], [4, 5, 6]], 1], true], ['mitjanaColumna', [[[2, 0], [4, 0], [9, 0]], 0]]],
            cal: [{ re: /function\s+mitjanaColumna[\s\S]*?sumaColumna\s*\(/, msg: 'mitjanaColumna ha de fer servir sumaColumna.' }] }),
          pista: 'Recorre les files i suma <code>fila[c]</code>. La mitjana es divideix pel nombre de files, <code>m.length</code>.',
          explica: 'Per files es divideix per <code>m[f].length</code>; per columnes, per <code>m.length</code>. Confondre-ho és un error habitual.' }
      ] },

    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'Altes i baixes de files', icona: '🗂️', xp: 80,
      resum: 'Afegeix i elimina files d\'una matriu i mantén un array paral·lel al dia.',
      intro: '<code>NOMS</code> i <code>NOTES</code> van en paral·lel: la posició <code>i</code> de tots dos és el mateix alumne. Quan s\'afegeix o s\'elimina un alumne, s\'han de tocar tots dos.',
      passos: [
        { tipus: 'tria', opcions: ['Afecta una fila', 'Afecta una columna'],
          enunciat: 'Sobre una matriu <code>m</code>, què afecta cada instrucció?',
          elements: ['<code>m.push([1, 2, 3]);</code>', '<code>for (let f of m) { f.push(0); }</code>', '<code>m.splice(1, 1);</code>', '<code>for (let f of m) { f.shift(); }</code>', '<code>m.unshift([0, 0, 0]);</code>', '<code>m.forEach(f => f.pop());</code>'],
          ok: [0, 1, 0, 1, 0, 1],
          pista: 'Si s\'aplica a la matriu, toca una fila; si s\'aplica a cada fila dins un bucle, toca una columna.',
          explica: 'Una fila és un element de l\'array de fora. Una columna està repartida entre totes les files i cal un bucle.' },
        { tipus: 'custom', enunciat: 'Arriba la <b>Dani</b>, amb les notes <code>6, 7, 8, 9</code>: afegeix-la al final de <code>NOMS</code> i de <code>NOTES</code>. El <b>Biel</b> es dona de baixa: troba la seva posició amb <code>indexOf</code> i elimina\'l de tots dos arrays amb <code>splice</code>. Finalment, mostra per la <b>consola</b> <code>NOMS</code> i <code>NOTES</code>.',
          crea: LAB({
            html: pagina('Altes i baixes', '  <h1>Altes i baixes</h1>\n' + TAULA_NOTES),
            css: estils('#c2185b', CSS_TAULA),
            inici: NOTES_TXT + '\n',
            solucio: NOTES_TXT + '\nNOMS.push("Dani");\nNOTES.push([6, 7, 8, 9]);\n\nlet pos = NOMS.indexOf("Biel");\nNOMS.splice(pos, 1);\nNOTES.splice(pos, 1);\n\nconsole.log(NOMS);\nconsole.log(NOTES);\n',
            proves: [[]],
            cal: [{ re: /\.indexOf\s*\(/, msg: 'has de trobar la posició del Biel amb indexOf.' },
                  { re: /\.splice\s*\(/, n: 2, msg: 'has d\'eliminar el Biel de NOMS i de NOTES amb splice.' },
                  { re: /NOTES\.push\s*\(\s*\[/, msg: 'les notes de la Dani s\'han d\'afegir com una fila nova: NOTES.push([…]).' }] }),
          pista: 'Les notes de la Dani són una fila: <code>NOTES.push([6, 7, 8, 9])</code>. La posició del Biel serveix per als dos <code>splice</code>.',
          explica: 'Si només l\'eliminessis d\'un dels dos arrays, els noms i les notes quedarien desaparellats: la Carla tindria les notes del Biel.' }
      ] },

    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'Altes i baixes de columnes', icona: '📐', xp: 80,
      resum: 'Afegeix una columna calculada i elimina\'n una altra recorrent les files.',
      intro: 'Per afegir o treure una columna, s\'ha de tocar cada fila. La columna nova pot tenir un valor calculat a partir de la mateixa fila.',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'En una matriu de 3 × 4, què fa <code>for (let f of m) { f.splice(1, 1); }</code>?',
          ops: ['Elimina la segona columna',
                'Elimina la segona fila',
                'Elimina el segon element de la primera fila',
                'Elimina la primera i la segona columna'],
          pista: 'El <code>splice</code> s\'aplica a cada fila.',
          explica: 'Cada fila perd l\'element de la posició 1: desapareix tota la columna 1, la segona.' },
        { tipus: 'custom', enunciat: 'Afegeix a cada fila una última columna amb la <b>mitjana</b> de les seves notes. Després, elimina la <b>primera columna</b> (el primer examen es va anul·lar). Mostra per la <b>consola</b> la matriu i, amb un <b>avís</b>, <code>Ara cada fila té 4 columnes</code>, calculant el 4.',
          crea: LAB({
            html: pagina('Columnes', '  <h1>Reorganitzar la taula</h1>\n' + TAULA_NOTES),
            css: estils('#34495e', CSS_TAULA),
            inici: NOTES_TXT + '\n',
            solucio: NOTES_TXT + '\nfor (let fila of NOTES) {\n  let suma = 0;\n  for (let nota of fila) {\n    suma += nota;\n  }\n  fila.push(suma / fila.length);\n}\n\nfor (let fila of NOTES) {\n  fila.shift();\n}\n\nconsole.log(NOTES);\nalert(`Ara cada fila té ${NOTES[0].length} columnes`);\n',
            proves: [[]],
            cal: [{ re: /\.push\s*\(/, msg: 'la columna de la mitjana s\'ha d\'afegir amb push a cada fila.' },
                  { re: /\.shift\s*\(\s*\)|\.splice\s*\(\s*0\s*,\s*1\s*\)/, msg: 'la primera columna s\'ha d\'eliminar amb shift() (o splice(0, 1)) a cada fila.' },
                  { re: /NOTES\[\s*0\s*\]\.length/, msg: 'el nombre de columnes s\'ha de calcular amb NOTES[0].length.' }] }),
          pista: 'Calcula la mitjana de cada fila <b>abans</b> d\'afegir-la (si no, la columna nova entraria al càlcul). Després, un altre bucle amb <code>shift()</code>.',
          explica: 'L\'ordre importa: la mitjana inclou les quatre notes originals, perquè es calcula abans d\'eliminar la primera columna.' }
      ] },

    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'La taula de multiplicar', icona: '✖️', xp: 80,
      resum: 'Crea una matriu amb bucles dins una funció i mostra-la com una taula.',
      intro: 'Per crear una matriu, el bucle de fora crea una fila buida, el de dins l\'omple i, al final, s\'afegeix a la matriu.',
      passos: [
        { tipus: 'number', enunciat: 'A la taula de multiplicar de 1 a 5 creada com a l\'apartat 4.6 (<code>fila.push(i * j)</code> amb <code>i</code> i <code>j</code> de 1 a 5), quant val <code>taula[3][4]</code>?', ok: 20,
          pista: 'La fila 3 correspon a <code>i = 4</code>, i la columna 4 a <code>j = 5</code>.',
          explica: 'Els índexs comencen per 0 però els números, per 1: la posició [3][4] és 4 × 5 = 20.' },
        { tipus: 'custom', enunciat: 'Declara <code>crearTaula(n)</code>, que retorna la taula de multiplicar de 1 a <code>n</code> com una matriu de <code>n × n</code> (la posició <code>[i][j]</code> és <code>(i + 1) × (j + 1)</code>), i <code>mostrarTaula(taula)</code>, que mostra cada fila per la <b>consola</b> amb els números separats per un tabulador (<code>"\\t"</code>). Crida <code>mostrarTaula(crearTaula(5))</code>.',
          crea: LAB({
            html: pagina('Taula de multiplicar', '  <h1>Taula de multiplicar</h1>\n  <p class="nota">Cada casella és el producte de la seva fila per la seva columna.</p>'),
            css: estils('#d35400'),
            inici: '',
            solucio: 'function crearTaula(n) {\n  let taula = [];\n  for (let i = 1; i <= n; i++) {\n    let fila = [];\n    for (let j = 1; j <= n; j++) {\n      fila.push(i * j);\n    }\n    taula.push(fila);\n  }\n  return taula;\n}\n\nfunction mostrarTaula(taula) {\n  for (let fila of taula) {\n    console.log(fila.join("\\t"));\n  }\n}\n\nmostrarTaula(crearTaula(5));\n',
            proves: [[]],
            crides: [['crearTaula', [3]], ['crearTaula', [1]], ['crearTaula', [0]], ['crearTaula', [4]], ['mostrarTaula', [[[1, 2], [3, 4]]]]],
            cal: [{ re: /\bfor\s*\(/, n: 2, msg: 'has de crear la taula amb dos bucles niuats.' }] }),
          pista: 'És el patró de l\'apartat 4.6 dins una funció que rep <code>n</code> i retorna la matriu. Per mostrar-la, <code>fila.join("\\t")</code>.',
          explica: 'Separar «crear» i «mostrar» permet fer servir la taula per a altres coses. Fixa\'t que <code>crearTaula(0)</code> retorna una matriu buida, <code>[]</code>.' }
      ] },

    /* 11 ----------------------------------------------------------------- */
    { id: 'a11', titol: 'Files compartides', icona: '🧱', xp: 90,
      resum: 'Arregla una funció que crea files compartides i fes una còpia completa d\'una matriu.',
      intro: 'Cada fila d\'una matriu ha de ser un array diferent. Si no, canviar-ne una les canvia totes.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Amb <code>let f = [0, 0]; let m = [f, f]; m[0][0] = 5;</code>, com queda <code>m</code>?',
          ops: ['<code>[[5, 0], [5, 0]]</code>: és la mateixa fila',
                '<code>[[5, 0], [0, 0]]</code>, només canvia la primera',
                '<code>[[0, 0], [0, 0]]</code>, perquè f no canvia',
                '<code>[[5, 5], [0, 0]]</code>, tota la primera fila'],
          pista: 'Quants arrays de dos elements hi ha en aquest codi?',
          explica: 'Només n\'hi ha un: <code>m[0]</code> i <code>m[1]</code> són el mateix array <code>f</code>.' },
        { tipus: 'custom', enunciat: 'La funció <code>crearMatriu</code> té un error: quan s\'assigna un seient, s\'omple tota la columna. Arregla-la. Després declara <code>copiarMatriu(m)</code>, que retorna una <b>còpia completa</b> (copiant cada fila), de manera que canviar la còpia no canviï l\'original. No canviïs el programa de sota.',
          crea: LAB({
            html: pagina('Aula', '  <h1>Seients de l\'aula</h1>\n  <p class="nota">Dues files de tres seients. Inicialment, tots lliures.</p>'),
            css: estils('#27ae60'),
            inici: 'function crearMatriu(files, columnes, valor) {\n  let matriu = [];\n  let fila = [];\n  for (let j = 0; j < columnes; j++) {\n    fila.push(valor);\n  }\n  for (let i = 0; i < files; i++) {\n    matriu.push(fila);\n  }\n  return matriu;\n}\n\n// Declara aquí copiarMatriu\n\nlet aula = crearMatriu(2, 3, "lliure");\naula[0][1] = "Aina";\nconsole.log(aula);\n\nlet copia = copiarMatriu(aula);\ncopia[1][2] = "Biel";\nconsole.log(aula);\nconsole.log(copia);\n',
            solucio: 'function crearMatriu(files, columnes, valor) {\n  let matriu = [];\n  for (let i = 0; i < files; i++) {\n    let fila = [];\n    for (let j = 0; j < columnes; j++) {\n      fila.push(valor);\n    }\n    matriu.push(fila);\n  }\n  return matriu;\n}\n\nfunction copiarMatriu(m) {\n  let copia = [];\n  for (let fila of m) {\n    copia.push(fila.slice());\n  }\n  return copia;\n}\n\nlet aula = crearMatriu(2, 3, "lliure");\naula[0][1] = "Aina";\nconsole.log(aula);\n\nlet copia = copiarMatriu(aula);\ncopia[1][2] = "Biel";\nconsole.log(aula);\nconsole.log(copia);\n',
            proves: [[]],
            crides: [['crearMatriu', [2, 2, 0]], ['crearMatriu', [1, 3, 'x']], ['copiarMatriu', [[[1, 2], [3, 4]]], true]],
            cal: [{ re: /function\s+copiarMatriu[\s\S]*?\.slice\s*\(\s*\)/, msg: 'copiarMatriu ha de copiar cada fila amb slice().' }] }),
          pista: 'A <code>crearMatriu</code>, la fila s\'ha de crear <b>dins</b> el bucle de les files, i el bucle de les columnes també hi ha d\'anar. A <code>copiarMatriu</code>, fes <code>push(fila.slice())</code> per a cada fila.',
          explica: 'Amb una fila nova a cada volta, cada fila és un array diferent. I <code>slice()</code> de cada fila fa una còpia profunda; un <code>slice()</code> de la matriu sola hauria compartit les files.' }
      ] },

    /* 12 ----------------------------------------------------------------- */
    { id: 'a12', titol: 'Cercar a la taula', icona: '🔎', xp: 80,
      resum: 'Cerca un valor en una matriu i retorna la seva posició, aturant els bucles amb return.',
      intro: 'Per cercar, es recorre la matriu i, quan es troba el valor, la funció retorna la posició. El <code>return</code> atura els dos bucles alhora.',
      passos: [
        { tipus: 'choice', pos: 3, enunciat: 'Per què, per cercar, és millor fer servir <code>for</code> que no pas <code>forEach</code>?',
          ops: ['Perquè dins forEach el return no atura res',
                'Perquè forEach no funciona amb arrays bidimensionals',
                'Perquè forEach recorre l\'array de l\'últim al primer',
                'Perquè forEach no dona la posició de cada element'],
          pista: 'Recorda el quadre «forEach no s\'atura» de l\'apartat 4.4.',
          explica: 'Dins <code>forEach</code>, el <code>return</code> només acaba la funció fletxa d\'aquell element. Amb <code>for</code>, el <code>return</code> acaba la funció <code>cercar</code> sencera.' },
        { tipus: 'custom', enunciat: 'Declara <code>cercar(m, valor)</code>, que retorna un array <code>[fila, columna]</code> amb la <b>primera</b> posició on hi ha el valor (recorrent per files), o <code>null</code> si no hi és. Després, demana una nota i mostra un <b>avís</b> amb <code>El 10 és a la fila 3, columna 3</code> (comptant des d\'1) o <code>No hi ha cap 1</code>.',
          crea: LAB({
            html: pagina('Cercar', '  <h1>On és aquesta nota?</h1>\n' + TAULA_NOTES),
            css: estils('#2f4ea3', CSS_TAULA),
            inici: NOTES_TXT + '\n',
            solucio: NOTES_TXT + '\nfunction cercar(m, valor) {\n  for (let i = 0; i < m.length; i++) {\n    for (let j = 0; j < m[i].length; j++) {\n      if (m[i][j] === valor) {\n        return [i, j];\n      }\n    }\n  }\n  return null;\n}\n\nlet nota = Number(prompt("Quina nota cerques?"));\nlet pos = cercar(NOTES, nota);\nif (pos === null) {\n  alert(`No hi ha cap ${nota}`);\n} else {\n  alert(`El ${nota} és a la fila ${pos[0] + 1}, columna ${pos[1] + 1}`);\n}\n',
            proves: [['10'], ['1'], ['9'], ['6'], ['3']],
            crides: [['cercar', [[[1, 2], [3, 4]], 3], true], ['cercar', [[[1, 2], [3, 4]], 7], true], ['cercar', [[[5, 5], [5, 5]], 5]], ['cercar', [[], 1]], ['cercar', [[[1], [2, 3, 4]], 4]], ['cercar', [[['a', 'b']], 'b']]] }),
          pista: 'Dos <code>for</code> amb índexs i, dins, <code>if (m[i][j] === valor) return [i, j];</code>. Si els bucles acaben, és que no hi és: <code>return null;</code>.',
          explica: 'El <code>return</code> dins els bucles fa que la funció acabi en trobar la primera aparició. Fixa\'t que el 9 apareix tres vegades, i la funció retorna la primera.' }
      ] },

    /* 13 ----------------------------------------------------------------- */
    { id: 'a13', titol: 'Diagonal i transposada', icona: '🔄', xp: 90,
      resum: 'Obtén la diagonal d\'una matriu quadrada i gira files per columnes sense modificar l\'original.',
      intro: 'La diagonal principal són les caselles amb la fila igual a la columna. Transposar una matriu és convertir les files en columnes.',
      passos: [
        { tipus: 'number', enunciat: 'Si transposes una matriu de 2 files i 5 columnes, quantes files té el resultat?', ok: 5,
          pista: 'Les columnes passen a ser files.',
          explica: 'La transposada d\'una matriu de 2 × 5 és de 5 × 2.' },
        { tipus: 'custom', enunciat: 'Declara <code>diagonal(m)</code>, que retorna un array amb els elements de la diagonal principal d\'una matriu quadrada, i <code>transposar(m)</code>, que retorna una matriu <b>nova</b> on la fila <code>i</code> és la columna <code>i</code> de <code>m</code>, sense modificar <code>m</code>. Mostra per la <b>consola</b> la diagonal i la transposada de la matriu <code>M</code>.',
          crea: LAB({
            html: pagina('Matrius', '  <h1>Diagonal i transposada</h1>\n  <p class="nota">La diagonal principal va de dalt a l\'esquerra a baix a la dreta.</p>'),
            css: estils('#8e44ad'),
            inici: 'const M = [\n  [1, 2, 3],\n  [4, 5, 6],\n  [7, 8, 9]\n];\n\n',
            solucio: 'const M = [\n  [1, 2, 3],\n  [4, 5, 6],\n  [7, 8, 9]\n];\n\nfunction diagonal(m) {\n  let resultat = [];\n  for (let i = 0; i < m.length; i++) {\n    resultat.push(m[i][i]);\n  }\n  return resultat;\n}\n\nfunction transposar(m) {\n  let resultat = [];\n  for (let j = 0; j < m[0].length; j++) {\n    let fila = [];\n    for (let i = 0; i < m.length; i++) {\n      fila.push(m[i][j]);\n    }\n    resultat.push(fila);\n  }\n  return resultat;\n}\n\nconsole.log(diagonal(M));\nconsole.log(transposar(M));\n',
            proves: [[]],
            crides: [['diagonal', [[[5, 1], [2, 8]]], true], ['diagonal', [[[7]]]], ['diagonal', [[[1, 0, 0, 0], [0, 2, 0, 0], [0, 0, 3, 0], [0, 0, 0, 4]]]], ['transposar', [[[1, 2, 3], [4, 5, 6]]], true], ['transposar', [[[1], [2], [3]]], true], ['transposar', [[[9]]], true]] }),
          pista: 'Diagonal: <code>m[i][i]</code>. Transposar: el bucle de fora va per columnes <code>j</code> i, dins, es crea una fila amb <code>m[i][j]</code> per a cada fila <code>i</code>.',
          explica: 'El laboratori ha comprovat matrius que no són quadrades, com una de 2 × 3, i que la matriu original queda igual després de transposar-la.' }
      ] },

    /* 14 ----------------------------------------------------------------- */
    { id: 'a14', titol: 'El pla de l\'aula', icona: '🪑', xp: 90,
      resum: 'Gestiona els seients d\'una aula: compta els lliures, troba el primer i assigna\'l.',
      intro: 'L\'aula és una matriu de files i seients. Un seient lliure conté <code>null</code> i un d\'ocupat, el nom de l\'alumne.',
      passos: [
        { tipus: 'tria', opcions: ['Modifica la matriu', 'No la modifica'],
          enunciat: 'Quines d\'aquestes funcions de l\'aula modifiquen la matriu que reben?',
          elements: ['Comptar els seients lliures', 'Posar un alumne al primer seient lliure', 'Retornar la posició del primer seient lliure', 'Alliberar el seient d\'un alumne que se\'n va', 'Mostrar l\'aula fila a fila'],
          ok: [1, 0, 1, 0, 1],
          pista: 'Només modifiquen les funcions que canvien el contingut d\'algun seient.',
          explica: 'Comptar, cercar i mostrar només llegeixen. Assignar i alliberar canvien una casella, i aquest canvi es veu des de fora perquè la matriu es passa per referència.' },
        { tipus: 'custom', enunciat: 'Declara <code>comptarLliures(aula)</code>, que retorna quants seients són <code>null</code>; <code>primerLliure(aula)</code>, que retorna <code>[fila, seient]</code> del primer lliure (per files) o <code>null</code>; i <code>assignar(aula, nom)</code>, que posa el nom al primer seient lliure i <b>retorna</b> <code>Aina: fila 1, seient 2</code> (comptant des d\'1), o <code>No queden seients lliures</code>. Després assigna la <b>Dani</b> i l\'<b>Eva</b> a l\'<code>AULA</code>, mostrant per la <b>consola</b> el que retorna cada crida, i al final <code>Lliures: 1</code>.',
          crea: LAB({
            html: pagina('Pla de l\'aula', '  <h1>Pla de l\'aula</h1>\n' + taula(['', 'Seient 1', 'Seient 2', 'Seient 3'], [['Fila 1', 'Aina', '', 'Biel'], ['Fila 2', '', 'Carla', '']])),
            css: estils('#16a085', CSS_TAULA),
            inici: 'const AULA = [\n  ["Aina", null, "Biel"],\n  [null, "Carla", null]\n];\n\n',
            solucio: 'const AULA = [\n  ["Aina", null, "Biel"],\n  [null, "Carla", null]\n];\n\nfunction comptarLliures(aula) {\n  let lliures = 0;\n  for (let fila of aula) {\n    for (let seient of fila) {\n      if (seient === null) {\n        lliures++;\n      }\n    }\n  }\n  return lliures;\n}\n\nfunction primerLliure(aula) {\n  for (let i = 0; i < aula.length; i++) {\n    for (let j = 0; j < aula[i].length; j++) {\n      if (aula[i][j] === null) {\n        return [i, j];\n      }\n    }\n  }\n  return null;\n}\n\nfunction assignar(aula, nom) {\n  let pos = primerLliure(aula);\n  if (pos === null) {\n    return "No queden seients lliures";\n  }\n  aula[pos[0]][pos[1]] = nom;\n  return `${nom}: fila ${pos[0] + 1}, seient ${pos[1] + 1}`;\n}\n\nconsole.log(assignar(AULA, "Dani"));\nconsole.log(assignar(AULA, "Eva"));\nconsole.log(`Lliures: ${comptarLliures(AULA)}`);\n',
            proves: [[]],
            crides: [['comptarLliures', [[[null, 'A'], [null, null]]], true], ['comptarLliures', [[['A', 'B']]], true], ['primerLliure', [[['A', 'B'], ['C', null]]], true], ['primerLliure', [[['A']]], true], ['assignar', [[['A', null], [null, 'B']], 'Pau'], true], ['assignar', [[['A', 'B']], 'Pau'], true], ['assignar', [[[null]], 'Rosa'], true]],
            cal: [{ re: /function\s+assignar[\s\S]*?primerLliure\s*\(/, msg: 'assignar ha de fer servir primerLliure.' }] }),
          pista: 'Compara amb <code>=== null</code>. <code>assignar</code> crida <code>primerLliure</code>, comprova si és <code>null</code> i, si no, escriu el nom a <code>aula[pos[0]][pos[1]]</code>.',
          explica: 'El laboratori ha comprovat que <code>assignar</code> deixa el nom a la matriu que rep, i que les altres dues funcions no la modifiquen.' }
      ] },

    /* 15 ----------------------------------------------------------------- */
    { id: 'a15', titol: 'Repte: qui guanya?', icona: '🏆', xp: 110,
      resum: 'Decideix l\'estat d\'una partida de tres en ratlla revisant files, columnes i diagonals.',
      intro: 'Darrer repte: amb el tauler d\'una partida de tres en ratlla, cal saber si ha guanyat algú, si és empat o si encara es juga. Les caselles buides contenen <code>""</code>.',
      passos: [
        { tipus: 'number', enunciat: 'Quantes línies de tres caselles s\'han de revisar en un tauler de 3 × 3 per saber si algú ha fet tres en ratlla (files, columnes i diagonals)?', ok: 8,
          pista: 'Compta les files, les columnes i les diagonals.',
          explica: '3 files + 3 columnes + 2 diagonals = 8 línies.' },
        { tipus: 'custom', enunciat: 'Declara <code>guanyador(t)</code>, que retorna <code>"X"</code> o <code>"O"</code> si aquest jugador té tres iguals en una fila, una columna o una diagonal, i <code>null</code> si ningú no en té; <code>ple(t)</code>, que retorna <code>true</code> si no queda cap casella <code>""</code>; i <code>estat(t)</code>, que retorna <code>Guanya X</code>, <code>Guanya O</code>, <code>Empat</code> (ple i sense guanyador) o <code>En joc</code>. Mostra per la <b>consola</b> l\'estat de les tres partides de <code>PARTIDES</code>.',
          crea: LAB({
            html: pagina('Tres en ratlla', '  <h1>Qui guanya?</h1>\n  <p class="nota">Tres iguals en una fila, una columna o una diagonal guanyen la partida.</p>'),
            css: estils('#c0392b'),
            inici: 'const PARTIDES = [\n  [["X", "O", "X"],\n   ["O", "X", "O"],\n   ["O", "", "X"]],\n  [["X", "O", "X"],\n   ["X", "O", "O"],\n   ["O", "X", "X"]],\n  [["X", "", "O"],\n   ["", "O", ""],\n   ["X", "", ""]]\n];\n\n',
            solucio: 'const PARTIDES = [\n  [["X", "O", "X"],\n   ["O", "X", "O"],\n   ["O", "", "X"]],\n  [["X", "O", "X"],\n   ["X", "O", "O"],\n   ["O", "X", "X"]],\n  [["X", "", "O"],\n   ["", "O", ""],\n   ["X", "", ""]]\n];\n\nfunction guanyador(t) {\n  let linies = [];\n  for (let i = 0; i < 3; i++) {\n    linies.push([t[i][0], t[i][1], t[i][2]]);   // fila i\n    linies.push([t[0][i], t[1][i], t[2][i]]);   // columna i\n  }\n  linies.push([t[0][0], t[1][1], t[2][2]]);\n  linies.push([t[0][2], t[1][1], t[2][0]]);\n  for (let l of linies) {\n    if (l[0] !== "" && l[0] === l[1] && l[1] === l[2]) {\n      return l[0];\n    }\n  }\n  return null;\n}\n\nfunction ple(t) {\n  for (let fila of t) {\n    if (fila.includes("")) {\n      return false;\n    }\n  }\n  return true;\n}\n\nfunction estat(t) {\n  let g = guanyador(t);\n  if (g !== null) {\n    return `Guanya ${g}`;\n  }\n  return ple(t) ? "Empat" : "En joc";\n}\n\nfor (let partida of PARTIDES) {\n  console.log(estat(partida));\n}\n',
            proves: [[]],
            crides: [
              ['guanyador', [[['O', 'O', 'O'], ['X', 'X', ''], ['', '', '']]], true],
              ['guanyador', [[['X', 'O', ''], ['X', 'O', ''], ['X', '', '']]], true],
              ['guanyador', [[['', '', 'O'], ['X', 'O', ''], ['O', 'X', 'X']]], true],
              ['guanyador', [[['', '', ''], ['', '', ''], ['', '', '']]], true],
              ['guanyador', [[['X', 'O', 'X'], ['X', 'O', 'O'], ['O', 'X', 'X']]], true],
              ['guanyador', [[['', 'X', ''], ['', 'X', ''], ['O', 'X', 'O']]], true],
              ['ple', [[['X', 'O', 'X'], ['X', 'O', 'O'], ['O', 'X', 'X']]], true],
              ['ple', [[['X', 'O', 'X'], ['X', '', 'O'], ['O', 'X', 'X']]], true],
              ['estat', [[['O', 'X', 'X'], ['X', 'O', ''], ['', '', 'O']]], true],
              ['estat', [[['', '', ''], ['', '', ''], ['', '', '']]], true],
              ['estat', [[['X', 'O', 'X'], ['X', 'O', 'O'], ['O', 'X', 'X']]], true]],
            cal: [{ re: /function\s+estat[\s\S]*?guanyador\s*\(/, msg: 'estat ha de fer servir guanyador.' }] }),
          pista: 'Una línia guanya si la primera casella no és <code>""</code> i les tres són iguals. Pots comprovar les files i les columnes amb un bucle de 0 a 2 i les dues diagonals a part.',
          explica: 'Guardar les vuit línies en un array i revisar-les totes amb el mateix <code>if</code> evita repetir la mateixa comprovació vuit vegades. <code>estat</code> es construeix amb les altres dues funcions.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primera casella', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '8', nom: 'Mig tauler', desc: 'Completa 8 activitats', p: s => [s.n, 8] },
    { id: 'totes', ab: '15', nom: 'Taula completa', desc: 'Completa les 15 activitats', p: s => [s.n, 15] },
    { id: 'recorreguts', ab: '🔁', nom: 'Fila a fila', desc: 'Les activitats 3, 4 i 5 (recorreguts) sense cap errada', p: s => [['a3', 'a4', 'a5'].filter(x => s.perfecta(x)).length, 3] },
    { id: 'columnes', ab: '📈', nom: 'Columna a columna', desc: 'L\'activitat 7 (columnes) sense cap errada', p: s => [s.perfecta('a7') ? 1 : 0, 1] },
    { id: 'compartides', ab: '🧱', nom: 'Cada fila, la seva', desc: 'L\'activitat 11 (files compartides) sense cap errada', p: s => [s.perfecta('a11') ? 1 : 0, 1] },
    { id: 'aula', ab: '🪑', nom: 'Cap seient buit', desc: 'Completa l\'activitat 14 (el pla de l\'aula)', p: s => [s.fet('a14') ? 1 : 0, 1] },
    { id: 'repte', ab: '🏆', nom: 'Tres en ratlla', desc: 'El repte final sense cap errada', p: s => [s.perfecta('a15') ? 1 : 0, 1] },
    { id: 'net', ab: '🧼', nom: 'Matrius netes', desc: '8 activitats sense cap errada', p: s => [s.perfectes, 8] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 15 activitats sense cap errada', p: s => [s.perfectes, 15] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'lm3-matrius', titol: 'JavaScript · Activitats 4 · Arrays bidimensionals', nom: 'Activitats 4 · Arrays bidimensionals',
    subtitol: 'Quinze activitats per practicar l\'apartat 4: taules de notes, taulers i aules, recorregudes fila a fila i columna a columna.',
    tema: 'Llenguatge de marques · Tema 3 · JavaScript', curs: ['lm3', 'activitats', 'matrius'], A, INSIGNIES, XP_INSIGNIA };
})();
