/* Llenguatge de marques · Tema 3 (JavaScript) · Activitats 2 · Arrays
 * Tretze activitats sobre l'apartat 2: cada una té un pas d'escalfament i un laboratori (../jslab.js) on l'alumne
 * veu l'HTML i el CSS de la pàgina (només lectura) i escriu el JavaScript.
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const LAB = o => (el, H, ctx) => self.JSLAB(o)(el, H, ctx);

  /* ---------- pàgines ---------- */
  const pagina = (titol, cos) => '<!DOCTYPE html>\n<html lang="ca">\n<head>\n  <meta charset="utf-8">\n  <title>' + titol + '</title>\n  <link rel="stylesheet" href="css/estils.css">\n</head>\n<body>\n' + cos + '\n  <script src="js/script.js"></script>\n</body>\n</html>';
  const estils = (color, extra) => 'body {\n  font-family: Arial, Helvetica, sans-serif;\n  background-color: #f4f6fb;\n  color: #1d2433;\n  max-width: 640px;\n  margin: 30px auto;\n  padding: 0 20px;\n}\n\nh1 {\n  color: ' + color + ';\n  border-bottom: 3px solid ' + color + ';\n  padding-bottom: 6px;\n}\n\n.nota {\n  background-color: #ffffff;\n  border-left: 5px solid ' + color + ';\n  padding: 10px 14px;\n}' + (extra ? '\n\n' + extra : '');
  const llista = (cls, items) => '  <ul class="' + cls + '">\n' + items.map(x => '    <li>' + x + '</li>').join('\n') + '\n  </ul>';
  const CSS_LLISTA = 'ul.llista {\n  list-style: none;\n  padding: 0;\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n\nul.llista li {\n  background-color: #ffffff;\n  border: 1px solid #cfd8e6;\n  border-radius: 20px;\n  padding: 4px 14px;\n}';

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'La llista de classe', icona: '📋', xp: 60,
      resum: 'Crea un array, llegeix-ne el primer i l\'últim element i compta\'n els elements.',
      intro: 'Un array guarda una llista ordenada de valors. Cada element té una posició, i la primera és la 0.',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'Amb <code>let a = ["Aina", "Biel", "Carla", "Dani"];</code>, quina expressió retorna <code>"Carla"</code>?',
          ops: ['<code>a[2]</code>', '<code>a[3]</code>', '<code>a.at(-3)</code>', '<code>a[a.length - 1]</code>'],
          pista: 'Els índexs comencen per 0.',
          explica: '<code>"Carla"</code> és el tercer element, a l\'índex 2. <code>a[3]</code> i <code>a[a.length - 1]</code> són la Dani, i <code>a.at(-3)</code> és el Biel.' },
        { tipus: 'custom', enunciat: 'L\'array <code>alumnes</code> ja està declarat. Mostra per la <b>consola</b> el primer alumne (amb <code>alumnes[0]</code>) i després l\'últim (amb <code>at(-1)</code>). Finalment, mostra un <b>avís</b> amb <code>La classe té 5 alumnes</code>, calculant el nombre amb <code>length</code>.',
          crea: LAB({
            html: pagina('Llista de classe', '  <h1>Llista de classe</h1>\n' + llista('llista', ['Aina', 'Biel', 'Carla', 'Dani', 'Eva'])),
            css: estils('#2f4ea3', CSS_LLISTA),
            inici: 'let alumnes = ["Aina", "Biel", "Carla", "Dani", "Eva"];\n\n',
            solucio: 'let alumnes = ["Aina", "Biel", "Carla", "Dani", "Eva"];\n\nconsole.log(alumnes[0]);\nconsole.log(alumnes.at(-1));\nalert("La classe té " + alumnes.length + " alumnes");\n',
            proves: [[]],
            cal: [{ re: /alumnes\[\s*0\s*\]/, msg: 'el primer alumne s\'ha de llegir amb alumnes[0].' },
                  { re: /alumnes\.at\(\s*-1\s*\)/, msg: 'l\'últim alumne s\'ha de llegir amb alumnes.at(-1).' },
                  { re: /alumnes\.length/, msg: 'el nombre d\'alumnes s\'ha de calcular amb alumnes.length, no escrit a mà.' }] }),
          pista: 'Per a l\'avís, concatena: <code>"La classe té " + alumnes.length + " alumnes"</code>.',
          explica: 'Així, si demà s\'afegeix un alumne a l\'array, el programa continua funcionant: <code>at(-1)</code> sempre és l\'últim i <code>length</code> sempre diu quants n\'hi ha.' }
      ] },

    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'Canvis a la llista', icona: '✏️', xp: 60,
      resum: 'Modifica elements per índex, afegeix-ne al final i retalla l\'array amb length.',
      intro: 'Els elements d\'un array es poden substituir i afegir amb els claudàtors, i <code>length</code> no només es llegeix: també es pot escriure.',
      passos: [
        { tipus: 'number', enunciat: 'Després de <code>let n = [1, 2, 3]; n[7] = 8;</code>, quant val <code>n.length</code>?', ok: 8,
          pista: '<code>length</code> és l\'índex més alt més u.',
          explica: 'L\'índex més alt és 7, i per tant <code>length</code> és 8. Les posicions de la 3 a la 6 queden buides.' },
        { tipus: 'custom', enunciat: 'El Biel es diu en realitat <b>Bernat</b>: canvia l\'element de la posició 1. Afegeix l\'<b>Eva</b> al final <b>sense fer servir push</b>, posant-la a la posició <code>alumnes.length</code>. Mostra per la <b>consola</b> l\'array sencer. Després, retalla l\'array perquè només quedin els tres primers, canviant-ne el <code>length</code>, i mostra l\'array amb un <b>avís</b>.',
          crea: LAB({
            html: pagina('Canvis a la llista', '  <h1>Canvis a la llista</h1>\n  <p class="nota">Correcció d\'un nom, una alta i la llista dels tres primers.</p>'),
            css: estils('#1e8a5a'),
            inici: 'let alumnes = ["Aina", "Biel", "Carla", "Dani"];\n\n',
            solucio: 'let alumnes = ["Aina", "Biel", "Carla", "Dani"];\n\nalumnes[1] = "Bernat";\nalumnes[alumnes.length] = "Eva";\nconsole.log(alumnes);\n\nalumnes.length = 3;\nalert(alumnes);\n',
            proves: [[]],
            no: [{ re: /\.push\s*\(/, msg: 'En aquesta activitat, l\'Eva s\'ha d\'afegir amb alumnes[alumnes.length], no amb push.' }],
            cal: [{ re: /alumnes\[\s*1\s*\]\s*=/, msg: 'el Bernat s\'ha de posar amb alumnes[1] = ….' },
                  { re: /alumnes\[\s*alumnes\.length\s*\]\s*=/, msg: 'l\'Eva s\'ha d\'afegir amb alumnes[alumnes.length] = ….' },
                  { re: /alumnes\.length\s*=\s*3\b/, msg: 'l\'array s\'ha de retallar amb alumnes.length = 3.' }] }),
          pista: 'Tres assignacions: <code>alumnes[1] = …</code>, <code>alumnes[alumnes.length] = …</code> i <code>alumnes.length = 3</code>. Un <code>alert</code> amb un array el mostra separat per comes.',
          explica: 'Com que <code>length</code> és just la primera posició lliure, <code>alumnes[alumnes.length]</code> afegeix al final, igual que <code>push</code>. Reduir <code>length</code> esborra els elements que sobren.' }
      ] },

    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'La cua de la tutoria', icona: '🚶', xp: 70,
      resum: 'Fes servir un array com una cua amb push i shift.',
      intro: 'A la tutoria, qui arriba es posa al final de la cua i s\'atén el primer. És una <b>cua</b>: el primer que entra és el primer que surt.',
      passos: [
        { tipus: 'match', enunciat: 'Què fa cada mètode i què retorna?',
          elements: ['<code>push("Eva")</code>', '<code>pop()</code>', '<code>unshift("Eva")</code>', '<code>shift()</code>'],
          opcions: ['Afegeix al final i retorna la nova longitud', 'Treu l\'últim i retorna l\'element tret', 'Afegeix al principi i retorna la nova longitud', 'Treu el primer i retorna l\'element tret'],
          ok: [0, 1, 2, 3],
          pista: '<i>push</i> i <i>pop</i> treballen pel final; <i>shift</i> i <i>unshift</i>, pel principi.',
          explica: 'Els que afegeixen retornen la nova longitud i els que treuen retornen l\'element que han tret.' },
        { tipus: 'custom', enunciat: 'Demana amb <code>prompt</code> el nom de qui arriba i afegeix-lo al <b>final</b> de la cua. Després, treu el <b>primer</b> de la cua i mostra un <b>avís</b> amb <code>Ara atenem: Aina</code> (amb el nom que hagis tret). Finalment, mostra un <b>avís</b> amb els que esperen, amb aquest format: <code>Esperen 2: Biel, Carla</code>.',
          crea: LAB({
            html: pagina('Cua de la tutoria', '  <h1>Cua de la tutoria</h1>\n  <p class="nota">Dimarts de 15 a 16 h. S\'atén per ordre d\'arribada.</p>'),
            css: estils('#d35400'),
            inici: 'let cua = ["Aina", "Biel"];\n\n',
            solucio: 'let cua = ["Aina", "Biel"];\n\nlet nou = prompt("Com et dius?");\ncua.push(nou);\n\nlet ates = cua.shift();\nalert("Ara atenem: " + ates);\n\nalert("Esperen " + cua.length + ": " + cua.join(", "));\n',
            proves: [['Carla'], ['Xisca'], ['Nil']],
            cal: [{ re: /\.push\s*\(/, msg: 'qui arriba s\'ha d\'afegir al final amb push.' },
                  { re: /\.shift\s*\(\s*\)/, msg: 'el primer de la cua s\'ha de treure amb shift().' },
                  { re: /\.join\s*\(/, msg: 'la llista dels que esperen s\'ha de construir amb join(", ").' }] }),
          pista: '<code>shift()</code> retorna l\'element que treu: guarda\'l en una variable per poder-lo mostrar. Per al darrer avís, <code>cua.length</code> i <code>cua.join(", ")</code>.',
          explica: 'Amb <code>push</code> i <code>shift</code>, l\'array es comporta com una cua. <code>join(", ")</code> posa un espai després de cada coma, cosa que l\'<code>alert</code> amb l\'array sol no fa.' }
      ] },

    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'La pila d\'exàmens', icona: '📚', xp: 70,
      resum: 'Fes servir un array com una pila amb push i pop, i afegeix pel principi amb unshift.',
      intro: 'Els exàmens es deixen un damunt l\'altre i el professor corregeix sempre el de dalt. És una <b>pila</b>: l\'últim que entra és el primer que surt.',
      passos: [
        { tipus: 'number', enunciat: 'Després de <code>let p = ["a", "b"]; let r = p.push("c", "d");</code>, quant val <code>r</code>?', ok: 4,
          pista: 'Què retorna <code>push</code>?',
          explica: '<code>push</code> retorna la nova longitud de l\'array: després d\'afegir-ne dos, en té 4.' },
        { tipus: 'custom', enunciat: 'L\'últim element de <code>pila</code> és el de dalt. Arriba l\'examen de la <b>Dani</b>: posa\'l a dalt. El professor en corregeix <b>dos</b>: per a cada un, treu el de dalt i mostra per la <b>consola</b> <code>Corregit: Dani</code> (amb el nom tret). L\'examen de l\'<b>Eva</b> arriba tard i ha d\'anar a <b>baix de tot</b>. Finalment, mostra un <b>avís</b> amb <code>Pendents: </code> seguit de la pila (un <code>alert</code> amb l\'array la mostra separada per comes).',
          crea: LAB({
            html: pagina('Pila d\'exàmens', '  <h1>Exàmens per corregir</h1>\n  <p class="nota">El de dalt de la pila és el darrer que s\'ha lliurat.</p>'),
            css: estils('#8e44ad'),
            inici: 'let pila = ["Aina", "Biel", "Carla"];   // la Carla és el de dalt\n\n',
            solucio: 'let pila = ["Aina", "Biel", "Carla"];   // la Carla és el de dalt\n\npila.push("Dani");\n\nconsole.log("Corregit: " + pila.pop());\nconsole.log("Corregit: " + pila.pop());\n\npila.unshift("Eva");\nalert("Pendents: " + pila);\n',
            proves: [[]],
            cal: [{ re: /\.push\s*\(/, msg: 'l\'examen de la Dani s\'ha de posar a dalt amb push.' },
                  { re: /\.pop\s*\(\s*\)/, msg: 'els exàmens corregits s\'han de treure amb pop().' },
                  { re: /\.unshift\s*\(/, msg: 'l\'examen de l\'Eva s\'ha de posar a baix de tot amb unshift.' }] }),
          pista: 'Dalt de la pila és el final de l\'array: <code>push</code> i <code>pop</code>. Baix de tot és el principi: <code>unshift</code>.',
          explica: 'Es corregeixen primer la Dani i la Carla, els dos últims d\'arribar. La pila acaba sent <code>["Eva", "Aina", "Biel"]</code>.' }
      ] },

    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'Recórrer les notes', icona: '🔁', xp: 70,
      resum: 'Recorre un array amb un for per mostrar cada element i comptar els que compleixen una condició.',
      intro: 'Un bucle <code>for</code> repeteix un bloc de codi. Si el comptador va de 0 a <code>length - 1</code>, a cada volta és un índex de l\'array.',
      passos: [
        { tipus: 'ordena', enunciat: 'Ordena què passa quan s\'executa <code>for (let i = 0; i &lt; notes.length; i++) { … }</code> amb un array d\'un sol element.',
          elements: ['S\'executa <code>let i = 0</code>', 'Es comprova <code>0 &lt; 1</code>: és cert', 'S\'executa el cos del bucle', 'S\'executa <code>i++</code> i <code>i</code> val 1', 'Es comprova <code>1 &lt; 1</code>: és fals i el bucle acaba'],
          ok: [0, 1, 2, 3, 4],
          pista: 'L\'inici només es fa una vegada; la condició es comprova abans de cada volta i el pas, després.',
          explica: 'Aquest és el cicle de qualsevol <code>for</code>: inici, condició, cos, pas, condició, cos, pas… fins que la condició és falsa.' },
        { tipus: 'custom', enunciat: 'Amb un bucle <code>for</code> amb índex, mostra per la <b>consola</b> cada nota amb el seu número d\'ordre: <code>Nota 1: 7</code>, <code>Nota 2: 4.5</code>… Després, compta quantes notes són de 5 o més i mostra un <b>avís</b> amb <code>Aprovats: 4 de 6</code> (el 6 també s\'ha de calcular).',
          crea: LAB({
            html: pagina('Notes de l\'examen', '  <h1>Notes de l\'examen</h1>\n  <p class="nota">Primer examen de JavaScript. Es mostren les notes per ordre de llista.</p>'),
            css: estils('#16a085'),
            inici: 'let notes = [7, 4.5, 9, 6, 3.5, 8];\n\n',
            solucio: 'let notes = [7, 4.5, 9, 6, 3.5, 8];\nlet aprovats = 0;\n\nfor (let i = 0; i < notes.length; i++) {\n  console.log("Nota " + (i + 1) + ": " + notes[i]);\n  if (notes[i] >= 5) {\n    aprovats++;\n  }\n}\n\nalert("Aprovats: " + aprovats + " de " + notes.length);\n',
            proves: [[]],
            cal: [{ re: /\bfor\s*\(\s*let\s+\w+\s*=\s*0\s*;/, msg: 'has de recórrer les notes amb un for amb índex que comenci a 0.' },
                  { re: /<\s*notes\.length/, msg: 'la condició del for ha de ser … < notes.length.' },
                  { re: /\+\+|\+=\s*1/, msg: 'has de comptar els aprovats amb un comptador (++).' }] }),
          pista: 'El número d\'ordre és <code>i + 1</code>, entre parèntesis perquè sumi i no concateni. El comptador d\'aprovats es declara <b>abans</b> del bucle.',
          explica: 'El <code>for</code> amb índex dona alhora la posició (<code>i</code>) i el valor (<code>notes[i]</code>). Si la condició fos <code>i &lt;= notes.length</code>, sortiria una <samp>Nota 7: undefined</samp> al final.' }
      ] },

    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'La mitjana del grup', icona: '📊', xp: 80,
      resum: 'Omple un array amb prompt dins un bucle i calcula la mitjana i la nota més alta amb for..of.',
      intro: 'Ara les notes no estan escrites al codi: les escriu l\'usuari. Un bucle les demana una per una i les guarda a l\'array.',
      passos: [
        { tipus: 'tria', opcions: ['Cal el for amb índex', 'N\'hi ha prou amb for..of'],
          enunciat: 'Per a cada tasca, quin bucle faries servir?',
          elements: ['Mostrar cada nom numerat: 1. Aina, 2. Biel…', 'Sumar totes les notes', 'Canviar cada nota suspesa per un 5 dins el mateix array', 'Comptar quants noms comencen per A', 'Comparar cada nota amb la de la posició següent'],
          ok: [0, 1, 0, 1, 0],
          pista: 'Necessites la posició, o només el valor?',
          explica: '<code>for..of</code> només dona el valor. Si cal la posició, per numerar, per modificar l\'element o per mirar-ne un altre, cal el <code>for</code> amb índex.' },
        { tipus: 'custom', enunciat: 'Demana primer quantes notes s\'introduiran. Després, amb un bucle, demana cada nota (<code>Nota 1:</code>, <code>Nota 2:</code>…), converteix-la en número i afegeix-la a l\'array <code>notes</code>. Quan les tinguis totes, recorre l\'array amb <code>for..of</code> per calcular la suma i la nota més alta, i mostra dos <b>avisos</b>: <code>Mitjana: 6.5</code> i <code>Nota més alta: 9</code>.',
          crea: LAB({
            html: pagina('Mitjana del grup', '  <h1>Mitjana del grup</h1>\n  <p class="nota">Introdueix les notes de l\'examen i la pàgina calcularà la mitjana i la nota més alta.</p>'),
            css: estils('#2980b9'),
            inici: 'let notes = [];\n\n',
            solucio: 'let notes = [];\n\nlet quantes = Number(prompt("Quantes notes vols introduir?"));\nfor (let i = 1; i <= quantes; i++) {\n  let nota = Number(prompt("Nota " + i + ":"));\n  notes.push(nota);\n}\n\nlet suma = 0;\nlet maxima = notes[0];\nfor (let nota of notes) {\n  suma += nota;\n  if (nota > maxima) {\n    maxima = nota;\n  }\n}\n\nalert("Mitjana: " + suma / notes.length);\nalert("Nota més alta: " + maxima);\n',
            proves: [['4', '7', '5', '9', '5'], ['3', '2', '10', '0'], ['2', '1', '3.5'], ['4', '3', '2', '4', '3'], ['1', '8']],
            cal: [{ re: /notes\.push\s*\(/, msg: 'cada nota s\'ha d\'afegir a l\'array amb notes.push(…).' },
                  { re: /for\s*\(\s*(let|const)\s+\w+\s+of\s+notes\s*\)/, msg: 'la suma i el màxim s\'han de calcular recorrent l\'array amb for..of.' }] }),
          pista: 'Són dos bucles: un <code>for</code> que demana i fa <code>push</code>, i un <code>for..of</code> que suma i busca el màxim. El màxim ha de començar amb <code>notes[0]</code>.',
          explica: 'Separar «recollir les dades» de «calcular» fa el programa més clar. I començar el màxim amb el primer element funciona amb qualsevol llista.' }
      ] },

    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'Qui hi ha a classe?', icona: '🔎', xp: 70,
      resum: 'Cerca un valor en un array amb includes i indexOf.',
      intro: '<code>includes</code> diu si un valor és a l\'array i <code>indexOf</code> diu on és, o <code>-1</code> si no hi és.',
      passos: [
        { tipus: 'choice', pos: 3, enunciat: 'Què dona <code>[7, 5, 9].includes("9")</code>?',
          ops: ['<code>false</code>: compara amb igualtat estricta',
                '<code>true</code>, perquè converteix el text en número',
                '<code>2</code>, la posició on és el 9 dins l\'array',
                '<code>-1</code>, perquè el text no és a l\'array'],
          pista: 'Com comparen <code>includes</code> i <code>indexOf</code>?',
          explica: 'Comparen amb <code>===</code>: el text <code>"9"</code> no és el número <code>9</code>. A més, <code>includes</code> retorna sempre un booleà; la posició la dona <code>indexOf</code>.' },
        { tipus: 'custom', enunciat: 'Demana el nom d\'un alumne. Si és a la llista, mostra un <b>avís</b> amb <code>Biel és a la llista, a la posició 2</code> (comptant des d\'1, com una persona). Si no hi és, mostra <code>Xisca no és a la llista</code>. Fes servir <code>indexOf</code>.',
          crea: LAB({
            html: pagina('Qui hi ha a classe?', '  <h1>Qui hi ha a classe?</h1>\n  <p class="nota">Escriu un nom tal com surt a la llista (amb la majúscula inicial).</p>'),
            css: estils('#c0392b'),
            inici: 'const ALUMNES = ["Aina", "Biel", "Carla", "Dani", "Eva"];\n\n',
            solucio: 'const ALUMNES = ["Aina", "Biel", "Carla", "Dani", "Eva"];\n\nlet nom = prompt("Qui cerques?");\nlet pos = ALUMNES.indexOf(nom);\n\nif (pos === -1) {\n  alert(nom + " no és a la llista");\n} else {\n  alert(nom + " és a la llista, a la posició " + (pos + 1));\n}\n',
            proves: [['Biel'], ['Aina'], ['Eva'], ['Xisca'], ['aina'], ['Dani']],
            cal: [{ re: /\.indexOf\s*\(/, msg: 'has de trobar la posició amb indexOf.' }] }),
          pista: 'Guarda el resultat de <code>indexOf</code> en una variable i compara\'l amb <code>-1</code>. La posició «humana» és <code>pos + 1</code>, entre parèntesis.',
          explica: 'Fixa\'t que <code>"aina"</code> no es troba: la cerca distingeix majúscules i minúscules. Més endavant veurem com convertir els textos a minúscules per comparar-los.' }
      ] },

    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'De llista a text', icona: '🔤', xp: 70,
      resum: 'Converteix arrays en text amb join i construeix una frase amb «i» abans de l\'últim element.',
      intro: 'Un array dins un text es converteix sol, amb comes. Amb <code>join</code> triam el separador, i combinant-lo amb <code>slice</code> es poden fer frases naturals.',
      passos: [
        { tipus: 'match', enunciat: 'Què dona cada expressió?',
          elements: ['<code>String(["a", "b"])</code>', '<code>["a", "b"].join(" - ")</code>', '<code>["a", "b"].join("")</code>', '<code>"X: " + ["a", "b"]</code>', '<code>[1, 2] + [3]</code>'],
          opcions: ['a,b', 'a - b', 'ab', 'X: a,b', '1,23'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Sense <code>join</code>, un array es converteix en text amb comes i sense espais.',
          explica: 'L\'últim és el més curiós: <code>[1, 2]</code> es converteix en <code>"1,2"</code>, <code>[3]</code> en <code>"3"</code>, i el <code>+</code> els concatena.' },
        { tipus: 'custom', enunciat: 'Mostra per la <b>consola</b> els mòduls separats per <code> | </code> (una barra amb un espai a cada costat). Després mostra un <b>avís</b> amb aquesta frase: <code>Aquest curs tens 4 mòduls: Llenguatge de marques, Bases de dades, Programació i Sistemes informàtics</code>. Tot s\'ha de construir a partir de l\'array: el nombre amb <code>length</code>, la llista amb <code>slice</code> i <code>join</code>, i l\'últim amb <code>at(-1)</code>.',
          crea: LAB({
            html: pagina('Mòduls del curs', '  <h1>Mòduls de primer</h1>\n  <p class="nota">Llista dels mòduls que cursaràs aquest any.</p>'),
            css: estils('#34495e'),
            inici: 'let moduls = ["Llenguatge de marques", "Bases de dades", "Programació", "Sistemes informàtics"];\n\n',
            solucio: 'let moduls = ["Llenguatge de marques", "Bases de dades", "Programació", "Sistemes informàtics"];\n\nconsole.log(moduls.join(" | "));\n\nlet primers = moduls.slice(0, -1).join(", ");\nalert("Aquest curs tens " + moduls.length + " mòduls: " + primers + " i " + moduls.at(-1));\n',
            proves: [[]],
            cal: [{ re: /\.join\s*\(/, n: 2, msg: 'has de fer servir join dues vegades: per a la consola i per a la frase.' },
                  { re: /\.slice\s*\(/, msg: 'els mòduls abans del darrer s\'han de treure amb slice.' },
                  { re: /\.at\(\s*-1\s*\)/, msg: 'el darrer mòdul s\'ha d\'obtenir amb at(-1).' },
                  { re: /moduls\.length/, msg: 'el nombre de mòduls s\'ha de calcular amb moduls.length.' }] }),
          pista: '<code>moduls.slice(0, -1)</code> dona tots els mòduls menys l\'últim. Uneix-los amb <code>", "</code> i afegeix-hi <code>" i "</code> i l\'últim.',
          explica: 'Aquesta frase funcionaria igual amb 3 o amb 10 mòduls. És la manera habitual de mostrar llistes en un text en català.' }
      ] },

    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'Dos grups, una llista', icona: '🔗', xp: 80,
      resum: 'Ajunta arrays amb concat i copia\'n trossos amb slice sense modificar els originals.',
      intro: 'Alguns mètodes modifiquen l\'array i d\'altres en retornen un de nou. Saber-ho evita molts errors.',
      passos: [
        { tipus: 'tria', opcions: ['Modifica l\'original', 'Retorna un array nou'],
          enunciat: 'Quins mètodes modifiquen l\'array sobre el qual s\'apliquen?',
          elements: ['<code>push</code>', '<code>slice</code>', '<code>splice</code>', '<code>concat</code>', '<code>shift</code>', '<code>toSpliced</code>', '<code>flat</code>', '<code>unshift</code>'],
          ok: [0, 1, 0, 1, 0, 1, 1, 0],
          pista: 'Repassa la taula de l\'apartat 2.8.',
          explica: '<code>push</code>, <code>shift</code>, <code>unshift</code> i <code>splice</code> modifiquen l\'array. <code>slice</code>, <code>concat</code>, <code>toSpliced</code> i <code>flat</code> en retornen un de nou.' },
        { tipus: 'custom', enunciat: 'Ajunta els dos grups (primer l\'A i després el B) en un array nou <code>tots</code> i mostra\'l per la <b>consola</b>. Amb <code>slice</code>, mostra un <b>avís</b> amb els tres primers de <code>tots</code>: <code>Candidats: Aina, Biel, Carla</code>, i un altre amb els dos últims fent servir un índex negatiu: <code>Últims: Fèlix, Gina</code>. Finalment, mostra per la <b>consola</b> <code>El grup A continua tenint 3 alumnes</code>, calculant el 3.',
          crea: LAB({
            html: pagina('Dos grups', '  <h1>Elecció de delegats</h1>\n  <p class="nota">Els grups A i B fan una sola votació.</p>'),
            css: estils('#27ae60'),
            inici: 'const GRUP_A = ["Aina", "Biel", "Carla"];\nconst GRUP_B = ["Dani", "Eva", "Fèlix", "Gina"];\n\n',
            solucio: 'const GRUP_A = ["Aina", "Biel", "Carla"];\nconst GRUP_B = ["Dani", "Eva", "Fèlix", "Gina"];\n\nlet tots = GRUP_A.concat(GRUP_B);\nconsole.log(tots);\n\nalert("Candidats: " + tots.slice(0, 3).join(", "));\nalert("Últims: " + tots.slice(-2).join(", "));\n\nconsole.log("El grup A continua tenint " + GRUP_A.length + " alumnes");\n',
            proves: [[]],
            cal: [{ re: /\.concat\s*\(/, msg: 'has d\'ajuntar els grups amb concat.' },
                  { re: /\.slice\s*\(/, n: 2, msg: 'has de fer servir slice per als candidats i per als últims.' },
                  { re: /\.slice\s*\(\s*-/, msg: 'els dos últims s\'han de treure amb un índex negatiu: slice(-2).' },
                  { re: /GRUP_A\.length/, msg: 'el nombre d\'alumnes del grup A s\'ha de calcular amb GRUP_A.length.' }] }),
          pista: '<code>GRUP_A.concat(GRUP_B)</code> crea l\'array nou. <code>slice(0, 3)</code> copia les posicions 0, 1 i 2, i <code>slice(-2)</code>, les dues últimes.',
          explica: 'Cap d\'aquests mètodes ha tocat els grups originals: el grup A continua tenint 3 alumnes. Per això es poden aplicar sobre constants.' }
      ] },

    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'Altes i baixes', icona: '🔀', xp: 90,
      resum: 'Treu i insereix elements en qualsevol posició amb splice, combinat amb indexOf.',
      intro: '<code>splice</code> pot treure, inserir i substituir elements en qualsevol posició. Modifica l\'array i retorna els elements que ha tret.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Amb <code>let a = ["a", "b", "c", "d", "e"];</code>, què retorna <code>a.splice(1, 3)</code>?',
          ops: ['<code>["b", "c", "d"]</code>, els que treu',
                '<code>["b", "c"]</code>, de la posició 1 a la 3',
                '<code>["a", "e"]</code>, el que queda a l\'array',
                '<code>2</code>, la nova longitud de l\'array'],
          pista: 'El segon número de <code>splice</code> no és una posició: és quants elements en treu.',
          explica: '<code>splice(1, 3)</code> treu tres elements a partir de la posició 1 i els retorna. L\'array queda com <code>["a", "e"]</code>. El que copia «de la 1 a la 3» és <code>slice(1, 3)</code>.' },
        { tipus: 'custom', enunciat: 'Demana el nom de l\'alumne que es dona de baixa. Si no és a la llista, mostra un <b>avís</b> amb <code>No hi ha cap alumne amb aquest nom</code>; si hi és, treu-lo amb <code>splice</code> i mostra <code>Baixa: Carla</code>. En tots dos casos, insereix el <b>Nil</b>, un alumne nou, a la <b>tercera</b> posició de la llista (índex 2), també amb <code>splice</code>. Finalment, mostra un <b>avís</b> amb <code>Llista: </code> i els alumnes separats per coma i espai.',
          crea: LAB({
            html: pagina('Altes i baixes', '  <h1>Altes i baixes</h1>\n  <p class="nota">Gestió de la llista de classe del primer trimestre.</p>'),
            css: estils('#c2185b'),
            inici: 'let alumnes = ["Aina", "Biel", "Carla", "Dani", "Eva"];\n\n',
            solucio: 'let alumnes = ["Aina", "Biel", "Carla", "Dani", "Eva"];\n\nlet nom = prompt("Qui es dona de baixa?");\nlet pos = alumnes.indexOf(nom);\n\nif (pos === -1) {\n  alert("No hi ha cap alumne amb aquest nom");\n} else {\n  alumnes.splice(pos, 1);\n  alert("Baixa: " + nom);\n}\n\nalumnes.splice(2, 0, "Nil");\nalert("Llista: " + alumnes.join(", "));\n',
            proves: [['Carla'], ['Aina'], ['Eva'], ['Xisca'], ['Biel']],
            cal: [{ re: /\.splice\s*\(/, n: 2, msg: 'has de fer servir splice per a la baixa i per a l\'alta.' },
                  { re: /\.indexOf\s*\(/, msg: 'has de trobar l\'alumne amb indexOf.' },
                  { re: /\.splice\s*\(\s*2\s*,\s*0\s*,/, msg: 'el Nil s\'ha d\'inserir amb splice(2, 0, …).' }] }),
          pista: 'Baixa: <code>alumnes.splice(pos, 1)</code>. Alta a la posició 2 sense treure res: <code>alumnes.splice(2, 0, "Nil")</code>. Comprova el <code>-1</code> abans de fer la baixa.',
          explica: 'Si no comprovessis el <code>-1</code>, <code>splice(-1, 1)</code> esborraria l\'<b>últim</b> alumne, perquè els índexs negatius compten des del final. És un error difícil de veure.' }
      ] },

    /* 11 ----------------------------------------------------------------- */
    { id: 'a11', titol: 'Còpies i referències', icona: '🪞', xp: 80,
      resum: 'Descobreix per què una assignació no copia un array i arregla-ho amb slice.',
      intro: 'Una variable no guarda l\'array, sinó una referència. Si en fas <code>let b = a</code>, totes dues apunten al mateix array.',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'Què mostra <code>let a = [1, 2]; let b = a; b.push(3); console.log(a);</code>?',
          ops: ['<code>(3) [1, 2, 3]</code>: és el mateix array',
                '<code>(2) [1, 2]</code>, perquè b és una còpia',
                '<code>(1) [3]</code>, perquè b comença buit',
                'Un error, perquè a no es pot modificar'],
          pista: 'Quants arrays hi ha en aquest codi?',
          explica: 'Només n\'hi ha un: <code>a</code> i <code>b</code> són dos noms per al mateix array. El <code>push</code> fet a través de <code>b</code> també es veu des de <code>a</code>.' },
        { tipus: 'custom', enunciat: 'Aquest script vol posar un 5 a les notes suspeses de la recuperació <b>sense tocar les notes originals</b>, però les originals també canvien. Arregla-ho fent que <code>notesRecuperacio</code> sigui una <b>còpia</b>. Després, afegeix al final un <b>avís</b> que digui si les dues variables són el mateix array, comparant-les amb <code>===</code>: <code>Són el mateix array? false</code>.',
          crea: LAB({
            html: pagina('Recuperació', '  <h1>Notes de la recuperació</h1>\n  <p class="nota">Qui aprova la recuperació passa a tenir un 5. Les notes originals s\'han de conservar.</p>'),
            css: estils('#2f4ea3'),
            inici: 'const NOTES_ORIGINALS = [4, 6, 3, 8];\nlet notesRecuperacio = NOTES_ORIGINALS;\n\n// Els suspesos aproven la recuperació amb un 5\nfor (let i = 0; i < notesRecuperacio.length; i++) {\n  if (notesRecuperacio[i] < 5) {\n    notesRecuperacio[i] = 5;\n  }\n}\n\nconsole.log("Originals: " + NOTES_ORIGINALS.join(", "));\nconsole.log("Després de la recuperació: " + notesRecuperacio.join(", "));\n',
            solucio: 'const NOTES_ORIGINALS = [4, 6, 3, 8];\nlet notesRecuperacio = NOTES_ORIGINALS.slice();\n\n// Els suspesos aproven la recuperació amb un 5\nfor (let i = 0; i < notesRecuperacio.length; i++) {\n  if (notesRecuperacio[i] < 5) {\n    notesRecuperacio[i] = 5;\n  }\n}\n\nconsole.log("Originals: " + NOTES_ORIGINALS.join(", "));\nconsole.log("Després de la recuperació: " + notesRecuperacio.join(", "));\nalert("Són el mateix array? " + (NOTES_ORIGINALS === notesRecuperacio));\n',
            proves: [[]],
            cal: [{ re: /NOTES_ORIGINALS\.(slice|concat)\s*\(\s*\)/, msg: 'la còpia s\'ha de fer amb NOTES_ORIGINALS.slice().' },
                  { re: /===/, msg: 'has de comparar les dues variables amb ===.' }] }),
          pista: '<code>slice()</code> sense arguments retorna un array nou amb tots els elements. A l\'avís, posa la comparació entre parèntesis.',
          explica: 'Amb <code>slice()</code> hi ha dos arrays diferents, i per això <code>===</code> dona <code>false</code>. Fixa\'t també que la constant <code>NOTES_ORIGINALS</code> es podia modificar: <code>const</code> protegeix la referència, no el contingut.' }
      ] },

    /* 12 ----------------------------------------------------------------- */
    { id: 'a12', titol: 'La taula de notes', icona: '🧮', xp: 90,
      resum: 'Treballa amb un array d\'arrays: recorre\'l amb dos bucles i aplana\'l amb flat.',
      intro: 'Cada fila de <code>NOTES</code> són les tres notes d\'un alumne. El primer índex tria l\'alumne i el segon, l\'examen.',
      passos: [
        { tipus: 'number', enunciat: 'Amb <code>let m = [[7, 8, 6], [5, 4, 3], [9, 8, 10]];</code>, quant val <code>m[2][1]</code>?', ok: 8,
          pista: 'Primer la fila (índex 2, la tercera), després la columna (índex 1, la segona).',
          explica: 'La fila 2 és <code>[9, 8, 10]</code> i el seu element 1 és el 8.' },
        { tipus: 'custom', enunciat: 'Amb un <code>for</code> per recórrer els alumnes, calcula la mitjana de cada un i mostra-la per la <b>consola</b> amb el nom: <code>Aina: 7</code>. Després, aplana les notes amb <code>flat()</code> i, recorrent l\'array aplanat, mostra dos <b>avisos</b>: <code>Nota més alta de la classe: 10</code> i <code>Notes suspeses: 2</code>.',
          crea: LAB({
            html: pagina('Taula de notes', '  <h1>Taula de notes</h1>\n  <table class="nota">\n    <tr><th></th><th>Ex. 1</th><th>Ex. 2</th><th>Ex. 3</th></tr>\n    <tr><th>Aina</th><td>7</td><td>8</td><td>6</td></tr>\n    <tr><th>Biel</th><td>5</td><td>4</td><td>3</td></tr>\n    <tr><th>Carla</th><td>9</td><td>8</td><td>10</td></tr>\n  </table>'),
            css: estils('#d35400', 'table.nota {\n  border-collapse: collapse;\n}\n\ntable.nota th,\ntable.nota td {\n  padding: 4px 14px;\n  text-align: center;\n}\n\ntable.nota th {\n  color: #d35400;\n}'),
            inici: 'const NOMS = ["Aina", "Biel", "Carla"];\nconst NOTES = [\n  [7, 8, 6],\n  [5, 4, 3],\n  [9, 8, 10]\n];\n\n',
            solucio: 'const NOMS = ["Aina", "Biel", "Carla"];\nconst NOTES = [\n  [7, 8, 6],\n  [5, 4, 3],\n  [9, 8, 10]\n];\n\nfor (let i = 0; i < NOTES.length; i++) {\n  let suma = 0;\n  for (let nota of NOTES[i]) {\n    suma += nota;\n  }\n  console.log(NOMS[i] + ": " + suma / NOTES[i].length);\n}\n\nlet totes = NOTES.flat();\nlet maxima = totes[0];\nlet suspeses = 0;\nfor (let nota of totes) {\n  if (nota > maxima) {\n    maxima = nota;\n  }\n  if (nota < 5) {\n    suspeses++;\n  }\n}\nalert("Nota més alta de la classe: " + maxima);\nalert("Notes suspeses: " + suspeses);\n',
            proves: [[]],
            cal: [{ re: /\.flat\s*\(/, msg: 'has d\'aplanar les notes amb flat().' },
                  { re: /\bfor\s*\(/, n: 2, msg: 'has de fer servir bucles per recórrer les notes.' },
                  { re: /NOMS\s*\[/, msg: 'el nom de cada alumne s\'ha de llegir de l\'array NOMS.' }] }),
          pista: 'Al primer bucle, <code>NOTES[i]</code> és la fila de l\'alumne <code>i</code>, i <code>NOMS[i]</code> el seu nom. Dins, un segon bucle en suma les notes. Després, <code>NOTES.flat()</code> dona les nou notes en un sol array.',
          explica: 'Els dos arrays <code>NOMS</code> i <code>NOTES</code> van «en paral·lel»: la mateixa posició és el mateix alumne. I <code>flat()</code> converteix la taula en una llista per fer càlculs de tota la classe.' }
      ] },

    /* 13 ----------------------------------------------------------------- */
    { id: 'a13', titol: 'Repte: el registre del grup', icona: '🏆', xp: 110,
      resum: 'Combina prompt, bucles, push, join i condicions per fer un petit registre de notes.',
      intro: 'Darrer repte: un programa complet que recull les dades d\'un grup i en fa un resum.',
      passos: [
        { tipus: 'match', enunciat: 'Quin mètode faries servir per a cada tasca?',
          elements: ['Afegir un alumne al final de la llista', 'Saber si un nom és a la llista', 'Treure l\'alumne de la posició 3', 'Copiar els tres primers de la llista', 'Ajuntar dues llistes en una', 'Convertir la llista en text amb un separador'],
          opcions: ['push', 'includes', 'splice', 'slice', 'concat', 'join'],
          ok: [0, 1, 2, 3, 4, 5],
          pista: 'Recorda la diferència entre <code>slice</code> (copia) i <code>splice</code> (treu).',
          explica: 'Són els mètodes que faràs servir més sovint. Amb ells, i amb els bucles, es poden resoldre la majoria de problemes amb llistes.' },
        { tipus: 'custom', enunciat: 'Demana quants alumnes hi ha i, per a cada un, demana <b>primer el nom i després la nota</b>. Guarda els noms a l\'array <code>noms</code> i les notes (com a números) a <code>notes</code>. Quan els tinguis tots, mostra tres <b>avisos</b>: <code>Aprovats (2): Aina, Carla</code>, <code>Suspesos (1): Biel</code> i <code>Millor nota: Carla amb un 9</code>. Si una llista queda buida, en lloc dels noms ha de dir <code>cap</code>: <code>Suspesos (0): cap</code>. Si hi ha un empat a la millor nota, surt el primer.',
          crea: LAB({
            html: pagina('Registre del grup', '  <h1>Registre del grup</h1>\n  <p class="nota">Introdueix el nom i la nota de cada alumne. Al final veuràs qui ha aprovat, qui ha suspès i qui ha tret la millor nota.</p>'),
            css: estils('#8e44ad'),
            inici: 'let noms = [];\nlet notes = [];\n\n',
            solucio: 'let noms = [];\nlet notes = [];\n\nlet quants = Number(prompt("Quants alumnes hi ha?"));\nfor (let i = 1; i <= quants; i++) {\n  noms.push(prompt("Nom de l\'alumne " + i + ":"));\n  notes.push(Number(prompt("Nota de l\'alumne " + i + ":")));\n}\n\nlet aprovats = [];\nlet suspesos = [];\nlet millor = 0;\nfor (let i = 0; i < notes.length; i++) {\n  if (notes[i] >= 5) {\n    aprovats.push(noms[i]);\n  } else {\n    suspesos.push(noms[i]);\n  }\n  if (notes[i] > notes[millor]) {\n    millor = i;\n  }\n}\n\nalert("Aprovats (" + aprovats.length + "): " + (aprovats.length > 0 ? aprovats.join(", ") : "cap"));\nalert("Suspesos (" + suspesos.length + "): " + (suspesos.length > 0 ? suspesos.join(", ") : "cap"));\nalert("Millor nota: " + noms[millor] + " amb un " + notes[millor]);\n',
            proves: [['3', 'Aina', '7', 'Biel', '4', 'Carla', '9'], ['2', 'Pau', '5', 'Rosa', '10'], ['1', 'Tomeu', '2'], ['4', 'Xisca', '6', 'Joan', '6', 'Marta', '3', 'Nil', '6'], ['3', 'Ona', '4.5', 'Lluc', '8.5', 'Maria', '8.5']],
            cal: [{ re: /\.push\s*\(/, n: 2, msg: 'has de guardar els noms i les notes amb push.' },
                  { re: /\.join\s*\(/, msg: 'les llistes d\'aprovats i suspesos s\'han de mostrar amb join(", ").' }] }),
          pista: 'Recull les dades en un primer bucle. En un segon bucle amb índex, construeix els arrays <code>aprovats</code> i <code>suspesos</code> i guarda la <b>posició</b> de la millor nota. Per al «cap», un ternari: <code>llista.length &gt; 0 ? llista.join(", ") : "cap"</code>.',
          explica: 'Guardar la posició de la millor nota, en lloc de la nota, permet saber alhora el nom i la nota. Amb <code>&gt;</code> (i no <code>&gt;=</code>), en cas d\'empat es queda el primer.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primer element', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '7', nom: 'A mitja llista', desc: 'Completa 7 activitats', p: s => [s.n, 7] },
    { id: 'totes', ab: '13', nom: 'Llista completa', desc: 'Completa les 13 activitats', p: s => [s.n, 13] },
    { id: 'bucles', ab: '🔁', nom: 'Volta a volta', desc: 'Les activitats 5 i 6 (bucles) sense cap errada', p: s => [['a5', 'a6'].filter(x => s.perfecta(x)).length, 2] },
    { id: 'splice', ab: '✂️', nom: 'Navalla suïssa', desc: 'L\'activitat 10 (splice) sense cap errada', p: s => [s.perfecta('a10') ? 1 : 0, 1] },
    { id: 'referencies', ab: '🪞', nom: 'Això no és una còpia', desc: 'L\'activitat 11 (referències) sense cap errada', p: s => [s.perfecta('a11') ? 1 : 0, 1] },
    { id: 'matrius', ab: '🧮', nom: 'Files i columnes', desc: 'Completa l\'activitat 12 (arrays d\'arrays)', p: s => [s.fet('a12') ? 1 : 0, 1] },
    { id: 'repte', ab: '🏆', nom: 'Registre impecable', desc: 'El repte final sense cap errada', p: s => [s.perfecta('a13') ? 1 : 0, 1] },
    { id: 'net', ab: '🧼', nom: 'Sense forats', desc: '6 activitats sense cap errada', p: s => [s.perfectes, 6] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 13 activitats sense cap errada', p: s => [s.perfectes, 13] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'lm3-arrays', titol: 'JavaScript · Activitats 2 · Arrays', nom: 'Activitats 2 · Arrays',
    subtitol: 'Tretze activitats per practicar l\'apartat 2: l\'HTML i el CSS de cada pàgina ja estan fets, i tu escrius el JavaScript.',
    tema: 'Llenguatge de marques · Tema 3 · JavaScript', curs: ['lm3', 'activitats', 'arrays'], A, INSIGNIES, XP_INSIGNIA };
})();
