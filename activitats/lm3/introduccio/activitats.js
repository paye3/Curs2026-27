/* Llenguatge de marques · Tema 3 (JavaScript) · Activitats 1 · Introducció
 * Deu activitats sobre l'apartat 1: cada una té un pas d'escalfament i un laboratori on l'alumne veu l'HTML i el CSS
 * de la pàgina (només lectura) i escriu el JavaScript. El laboratori (../jslab.js) comprova el codi executant-lo
 * amb diverses respostes als prompt i comparant el que mostra amb el que mostra la solució.
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const LAB = o => (el, H, ctx) => self.JSLAB(o)(el, H, ctx);

  /* ---------- pàgines ---------- */
  const pagina = (titol, cos) => '<!DOCTYPE html>\n<html lang="ca">\n<head>\n  <meta charset="utf-8">\n  <title>' + titol + '</title>\n  <link rel="stylesheet" href="css/estils.css">\n</head>\n<body>\n' + cos + '\n  <script src="js/script.js"></script>\n</body>\n</html>';
  const estils = (color, extra) => 'body {\n  font-family: Arial, Helvetica, sans-serif;\n  background-color: #f4f6fb;\n  color: #1d2433;\n  max-width: 640px;\n  margin: 30px auto;\n  padding: 0 20px;\n}\n\nh1 {\n  color: ' + color + ';\n  border-bottom: 3px solid ' + color + ';\n  padding-bottom: 6px;\n}\n\n.nota {\n  background-color: #ffffff;\n  border-left: 5px solid ' + color + ';\n  padding: 10px 14px;\n}' + (extra ? '\n\n' + extra : '');

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'Hola, JavaScript', icona: '👋', xp: 50,
      resum: 'Enllaça bé un script i escriu les primeres sentències amb console.log i alert.',
      intro: 'Comencem pel principi: on va el codi JavaScript d\'una pàgina i com es mostren els resultats.',
      passos: [
        { tipus: 'tria', opcions: ['Correcte', 'Incorrecte'],
          enunciat: 'Quines d\'aquestes maneres d\'afegir JavaScript a una pàgina són correctes?',
          elements: ['Un <code>&lt;script&gt;</code> amb el codi a dins, al <code>&lt;head&gt;</code>', 'Un <code>&lt;script&gt;</code> amb el codi a dins, al final del <code>&lt;body&gt;</code>', '<code>&lt;script src="js/script.js"&gt;&lt;/script&gt;</code>', '<code>&lt;link rel="stylesheet" href="js/script.js"&gt;</code>', '<code>&lt;script src="js/script.js" /&gt;</code>', 'Un fitxer <code>script.js</code> que comença amb <code>&lt;script&gt;</code>'],
          ok: [0, 0, 0, 1, 1, 1],
          pista: 'Recorda l\'apartat 1.2: l\'etiqueta sempre és <code>&lt;script&gt;</code>, es tanca amb <code>&lt;/script&gt;</code> i el fitxer .js només conté JavaScript.',
          explica: 'El codi pot anar dins un <code>&lt;script&gt;</code>, al <code>&lt;head&gt;</code> o al <code>&lt;body&gt;</code>, o en un fitxer a part enllaçat amb <code>src</code>. L\'etiqueta <code>&lt;link&gt;</code> és per als fulls d\'estils, un <code>&lt;script&gt;</code> no es pot tancar amb <code>/&gt;</code> i el fitxer .js no porta etiquetes HTML.' },
        { tipus: 'custom', enunciat: 'La pàgina de benvinguda ja enllaça <code>js/script.js</code>. Escriu-hi dues sentències: la primera ha de mostrar per la <b>consola</b> el text <code>Benvinguts a primer de DAW</code> i la segona ha de mostrar un <b>avís</b> amb el text <code>Comencem amb JavaScript!</code>',
          crea: LAB({
            html: pagina('Benvinguda', '  <h1>Primer dia de curs</h1>\n  <p class="nota">Obre la consola amb F12 per veure el missatge de benvinguda.</p>'),
            css: estils('#2f4ea3'),
            inici: '// Escriu aquí el teu codi\n',
            solucio: 'console.log("Benvinguts a primer de DAW");\nalert("Comencem amb JavaScript!");\n',
            proves: [[]] }),
          pista: 'Fes servir <code>console.log("…");</code> i <code>alert("…");</code>, amb el text entre cometes i un punt i coma al final de cada sentència.',
          explica: 'Les sentències s\'executen en ordre: primer surt el missatge a la consola i després l\'avís. La consola és per a qui programa; l\'avís, per a l\'usuari de la pàgina.' }
      ] },

    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'Caça els errors', icona: '🐞', xp: 60,
      resum: 'Interpreta els missatges d\'error de la consola i corregeix un script que no funciona.',
      intro: 'Quan un script té un error, el navegador s\'atura i ho diu a la consola. Aprendre a llegir aquests missatges estalvia molta estona.',
      passos: [
        { tipus: 'match', enunciat: 'Quin error dona cada línia?',
          elements: ['<code>Console.log("Hola");</code>', '<code>let nom-alumne = "Pau";</code>', '<code>console.log(nota);</code> sense haver declarat <code>nota</code>', '<code>const CURS = 1; CURS = 2;</code>', '<code>alert("Hola);</code>'],
          opcions: ['ReferenceError: Console is not defined', 'SyntaxError: Unexpected token \'-\'', 'ReferenceError: nota is not defined', 'TypeError: Assignment to constant variable.', 'SyntaxError: Invalid or unexpected token'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Un <i>ReferenceError</i> vol dir que un nom no existeix; un <i>SyntaxError</i>, que el codi està mal escrit; un <i>TypeError</i>, que una operació no es pot fer.',
          explica: 'JavaScript distingeix majúscules (<code>Console</code> no existeix), el guió és l\'operador de restar, una variable s\'ha de declarar abans de fer-la servir, una constant no es pot canviar i un text s\'ha de tancar amb les mateixes cometes.' },
        { tipus: 'custom', enunciat: 'Aquest script té <b>tres errors</b>. Corregeix-los perquè mostri per la consola <code>Comença el programa</code>, després un avís amb <code>Hola, Pau</code> i, al final, per la consola <code>Fi del programa</code>. L\'avís <code>Aquest avís no ha de sortir</code> no s\'ha d\'executar: <b>comenta</b> aquella línia amb <code>//</code>, no l\'esborris. La variable s\'ha de dir <code>nomAlumne</code>.',
          crea: LAB({
            html: pagina('Caça els errors', '  <h1>Caça els errors</h1>\n  <p class="nota">Si l\'script funciona, la consola mostrarà tres missatges i sortirà un avís.</p>'),
            css: estils('#c0392b'),
            inici: '// Aquest script té tres errors. Corregeix-los!\nConsole.log("Comença el programa");\nlet nom-alumne = "Pau";\nalert("Hola, " + nom-alumne);\nalert("Aquest avís no ha de sortir);\nconsole.log("Fi del programa");\n',
            solucio: '// Aquest script tenia tres errors\nconsole.log("Comença el programa");\nlet nomAlumne = "Pau";\nalert("Hola, " + nomAlumne);\n// alert("Aquest avís no ha de sortir");\nconsole.log("Fi del programa");\n',
            proves: [[]],
            cal: [{ re: /(\/\/|\/\*)[^\n]*Aquest avís no ha de sortir/, brut: true, msg: 'la línia de l\'avís «Aquest avís no ha de sortir» ha de quedar comentada, no esborrada.' },
                  { re: /\bnomAlumne\b/, msg: 'la variable s\'ha de dir nomAlumne (en camelCase).' }] }),
          pista: 'Prem ▶ Executa: la consola diu quin és el primer error i a quina línia. Corregeix-lo i torna a executar fins que no en quedi cap.',
          explica: 'Els tres errors eren <code>Console</code> amb majúscula, el guió del nom de la variable (que s\'havia de canviar a les dues línies) i les cometes sense tancar. En comentar la línia de l\'avís, el navegador la ignora, encara que estigui mal escrita.' }
      ] },

    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'Variables i constants', icona: '📦', xp: 60,
      resum: 'Tria noms vàlids i declara variables i constants per fer la fitxa d\'un grup.',
      intro: 'Les variables guarden les dades del programa. Cal donar-los noms vàlids i clars, i fer servir <code>const</code> per als valors que no han de canviar.',
      passos: [
        { tipus: 'tria', opcions: ['Vàlid', 'No vàlid'],
          enunciat: 'Quins d\'aquests noms de variable són vàlids en JavaScript?',
          elements: ['<code>notaFinal</code>', '<code>_total</code>', '<code>$preu</code>', '<code>alumnes2</code>', '<code>2alumnes</code>', '<code>nota final</code>', '<code>nota-final</code>', '<code>switch</code>'],
          ok: [0, 0, 0, 0, 1, 1, 1, 1],
          pista: 'Només lletres, dígits, <code>$</code> i <code>_</code>; no pot començar amb un dígit ni ser una paraula reservada.',
          explica: 'No poden començar amb un dígit, no hi pot haver espais ni guions, i <code>switch</code> és una paraula reservada. <code>$</code> i <code>_</code> sí que són permesos.' },
        { tipus: 'custom', enunciat: 'Declara la constant <code>NOM_CICLE</code> amb el valor <code>Desenvolupament d\'Aplicacions Web</code>, la constant <code>MAX_ALUMNES</code> amb el valor <code>32</code> i la variable <code>alumnes</code> amb el valor <code>28</code>. Arriben dos alumnes nous: suma\'ls a <code>alumnes</code> amb l\'operador <code>+=</code>. Després mostra per la <b>consola</b> <code>Desenvolupament d\'Aplicacions Web: 30 alumnes</code> (fent servir les variables) i, amb un <b>avís</b>, <code>Places lliures: 2</code>, calculant-ho.',
          crea: LAB({
            html: pagina('Fitxa del grup', '  <h1>Fitxa del grup</h1>\n  <p class="nota">Cicle, nombre d\'alumnes i places lliures del grup de primer.</p>'),
            css: estils('#1e8a5a'),
            inici: '// Constants i variables\n\n',
            solucio: '// Constants i variables\nconst NOM_CICLE = "Desenvolupament d\'Aplicacions Web";\nconst MAX_ALUMNES = 32;\nlet alumnes = 28;\n\n// Arriben dos alumnes nous\nalumnes += 2;\n\nconsole.log(NOM_CICLE + ": " + alumnes + " alumnes");\nalert("Places lliures: " + (MAX_ALUMNES - alumnes));\n',
            proves: [[]],
            cal: [{ re: /\bconst\s+NOM_CICLE\s*=/, msg: 'NOM_CICLE s\'ha de declarar amb const.' },
                  { re: /\bconst\s+MAX_ALUMNES\s*=\s*32\b/, msg: 'MAX_ALUMNES s\'ha de declarar amb const i el valor 32.' },
                  { re: /\blet\s+alumnes\s*=\s*28\b/, msg: 'la variable alumnes s\'ha de declarar amb let i el valor 28.' },
                  { re: /\balumnes\s*\+=\s*2\b/, msg: 'els alumnes nous s\'han de sumar amb alumnes += 2.' },
                  { re: /MAX_ALUMNES\s*-\s*alumnes/, msg: 'les places lliures s\'han de calcular amb MAX_ALUMNES - alumnes.' },
                  { re: /console\.log\([^)]*NOM_CICLE[^)]*alumnes/, msg: 'el missatge de la consola s\'ha de construir amb NOM_CICLE i alumnes, no escrit a mà.' }] }),
          pista: 'Per al missatge, concatena: <code>NOM_CICLE + ": " + alumnes + " alumnes"</code>. Per a les places, posa la resta entre parèntesis: fora de parèntesis, el <code>+</code> s\'aplicaria abans que el <code>-</code>.',
          explica: 'Sense els parèntesis, <code>"Places lliures: " + MAX_ALUMNES - alumnes</code> primer concatena el text amb 32 i després intenta restar 30 a un text: dona <code>NaN</code>. Els parèntesis fan la resta abans.' }
      ] },

    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'Tipus de dades', icona: '🏷️', xp: 60,
      resum: 'Identifica el tipus de cada valor i comprova-ho amb typeof.',
      intro: 'A JavaScript no es declara el tipus d\'una variable: el decideix el valor. Amb <code>typeof</code> el podem consultar.',
      passos: [
        { tipus: 'match', enunciat: 'Què retorna <code>typeof</code> per a cada valor?',
          elements: ['<code>7.5</code>', '<code>"7.5"</code>', '<code>false</code>', '<code>undefined</code>', '<code>null</code>', '<code>NaN</code>'],
          opcions: ['"number"', '"string"', '"boolean"', '"undefined"', '"object"'],
          ok: [0, 1, 2, 3, 4, 0],
          pista: 'Recorda les dues sorpreses de l\'apartat 1.8: el tipus de <code>null</code> i el de <code>NaN</code>.',
          explica: 'Un número entre cometes és un text. <code>typeof null</code> retorna <code>"object"</code> per un error antic del llenguatge, i <code>NaN</code>, tot i el nom, és del tipus <code>number</code>.' },
        { tipus: 'custom', enunciat: 'L\'script ja declara cinc variables. Mostra per la <b>consola</b> el tipus de cada una amb <code>typeof</code>, una per línia i en l\'ordre en què estan declarades. Finalment, converteix <code>nota</code> en text amb <code>String()</code> i mostra amb un <b>avís</b> el tipus del resultat.',
          crea: LAB({
            html: pagina('Fitxa de l\'alumna', '  <h1>Fitxa de l\'alumna</h1>\n  <ul class="nota">\n    <li>Nom: Aina</li>\n    <li>Nota: 8.25</li>\n    <li>Repetidora: no</li>\n    <li>Telèfon: (pendent)</li>\n    <li>Delegada: (cap)</li>\n  </ul>'),
            css: estils('#8e44ad', 'ul.nota {\n  list-style: none;\n  line-height: 1.8;\n}'),
            inici: 'let nom = "Aina";\nlet nota = 8.25;\nlet repetidora = false;\nlet telefon;\nlet delegada = null;\n\n// Mostra per la consola el tipus de cada variable\n\n',
            solucio: 'let nom = "Aina";\nlet nota = 8.25;\nlet repetidora = false;\nlet telefon;\nlet delegada = null;\n\n// Mostra per la consola el tipus de cada variable\nconsole.log(typeof nom);\nconsole.log(typeof nota);\nconsole.log(typeof repetidora);\nconsole.log(typeof telefon);\nconsole.log(typeof delegada);\n\nlet notaText = String(nota);\nalert(typeof notaText);\n',
            proves: [[]],
            cal: [{ re: /\btypeof\b/, n: 6, msg: 'has de fer servir typeof per a cada variable i per al resultat de String(): no escriguis els tipus a mà.' },
                  { re: /String\(\s*nota\s*\)/, msg: 'has de convertir nota en text amb String(nota).' }] }),
          pista: 'Cada línia és <code>console.log(typeof nomVariable);</code>. Per a l\'últim pas, guarda <code>String(nota)</code> en una variable nova, o posa-ho directament dins el <code>typeof</code>.',
          explica: 'Els tipus són <code>string</code>, <code>number</code>, <code>boolean</code>, <code>undefined</code> (la variable no té valor) i <code>object</code> (el cas especial de <code>null</code>). <code>String(8.25)</code> retorna el text <code>"8.25"</code>, del tipus <code>string</code>.' }
      ] },

    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'Fer grups', icona: '➗', xp: 70,
      resum: 'Fes servir la divisió i el mòdul per repartir els alumnes d\'una classe en grups.',
      intro: 'L\'operador mòdul (<code>%</code>) calcula el que sobra d\'una divisió entera. És just el que necessitem per fer grups de feina.',
      passos: [
        { tipus: 'number', enunciat: 'Quant val <code>23 % 5</code>?', ok: 3,
          pista: 'Quants grups de 5 es poden fer amb 23 alumnes, i quants en sobren?',
          explica: 'Amb 23 alumnes es fan 4 grups de 5 (20 alumnes) i en sobren 3: <code>23 % 5</code> és <code>3</code>.' },
        { tipus: 'number', enunciat: 'Quant val <code>(6 + 8 + 7) / 3 * 2</code>?', ok: 14,
          pista: 'Primer el parèntesi; després la divisió i la multiplicació, d\'esquerra a dreta.',
          explica: '6 + 8 + 7 = 21; 21 / 3 = 7; 7 × 2 = 14.' },
        { tipus: 'custom', enunciat: 'Demana amb <code>prompt</code> <b>primer</b> quants alumnes hi ha i <b>després</b> de quants alumnes han de ser els grups. Calcula quants grups complets es poden fer i quants alumnes sobren, i mostra-ho amb un <b>avís</b> amb aquest format exacte: <code>Es poden fer 6 grups de 4 i en sobren 2</code>.',
          crea: LAB({
            html: pagina('Fer grups', '  <h1>Fer grups de feina</h1>\n  <p class="nota">Aquesta pàgina reparteix els alumnes d\'una classe en grups iguals i diu quants en sobren.</p>'),
            css: estils('#d35400'),
            inici: '// 1. Demana el nombre d\'alumnes i la mida dels grups\n\n// 2. Calcula els grups i els alumnes que sobren\n\n// 3. Mostra el resultat\n',
            solucio: '// 1. Demana el nombre d\'alumnes i la mida dels grups\nlet alumnes = Number(prompt("Quants alumnes hi ha a classe?"));\nlet mida = Number(prompt("De quants alumnes han de ser els grups?"));\n\n// 2. Calcula els grups i els alumnes que sobren\nlet sobren = alumnes % mida;\nlet grups = (alumnes - sobren) / mida;\n\n// 3. Mostra el resultat\nalert("Es poden fer " + grups + " grups de " + mida + " i en sobren " + sobren);\n',
            proves: [['26', '4'], ['28', '4'], ['10', '3'], ['31', '5']],
            cal: [{ re: /%/, msg: 'has de calcular els alumnes que sobren amb l\'operador mòdul (%).' }] }),
          pista: 'Els que sobren són <code>alumnes % mida</code>. Si als alumnes els treus els que sobren, la divisió entre la mida ja és exacta.',
          explica: 'Amb 26 alumnes i grups de 4, sobren <code>26 % 4 = 2</code> i es fan <code>(26 - 2) / 4 = 6</code> grups. Més endavant veurem <code>Math.floor</code>, que arrodoneix cap avall, però amb el mòdul ja n\'hi ha prou.' }
      ] },

    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'La suma que dona 43', icona: '➕', xp: 70,
      resum: 'Descobreix per què dues notes sumen 43 i arregla-ho convertint els textos en números.',
      intro: 'Un alumne ha fet una pàgina per sumar les notes dels dos trimestres, però amb un 4 i un 3 li dona 43. Què ha passat?',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'Què mostra <code>console.log("4" + "3");</code>?',
          ops: ['<code>43</code>, perquè concatena els dos textos',
                '<code>7</code>, perquè converteix els textos en números',
                '<code>NaN</code>, perquè no es poden sumar dos textos',
                '<code>4 3</code>, perquè hi afegeix un espai entremig'],
          pista: 'Si algun dels dos valors d\'un <code>+</code> és un text, no suma.',
          explica: 'Amb dos textos, <code>+</code> concatena. És exactament el que passa amb les dades d\'un <code>prompt</code>, que sempre són textos.' },
        { tipus: 'custom', enunciat: 'Arregla l\'script perquè les notes se sumin de veritat. Després, afegeix un segon <b>avís</b> amb la mitjana de les dues notes, amb aquest format: <code>La mitjana és 3.5</code>.',
          crea: LAB({
            html: pagina('Notes del curs', '  <h1>Notes del curs</h1>\n  <p class="nota">Introdueix les notes del primer i del segon trimestre per saber-ne la suma i la mitjana.</p>'),
            css: estils('#16a085'),
            inici: 'let nota1 = prompt("Nota del primer trimestre:");\nlet nota2 = prompt("Nota del segon trimestre:");\nlet suma = nota1 + nota2;\nalert("La suma de les notes és " + suma);\n',
            solucio: 'let nota1 = Number(prompt("Nota del primer trimestre:"));\nlet nota2 = Number(prompt("Nota del segon trimestre:"));\nlet suma = nota1 + nota2;\nalert("La suma de les notes és " + suma);\nalert("La mitjana és " + suma / 2);\n',
            proves: [['4', '3'], ['6.5', '8'], ['10', '10'], ['0', '5']],
            cal: [{ re: /\bNumber\s*\(/, msg: 'has de convertir les notes en números amb Number().' }] }),
          pista: 'Converteix el que retorna cada <code>prompt</code> amb <code>Number(…)</code>. Per a la mitjana, recorda que la divisió es fa abans que la concatenació.',
          explica: 'Amb <code>Number(prompt(…))</code>, les notes arriben com a números i <code>+</code> suma. A <code>"La mitjana és " + suma / 2</code>, la divisió es fa primer perquè té més prioritat que el <code>+</code>.' }
      ] },

    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'Aprovat o suspès', icona: '✅', xp: 70,
      resum: 'Fes comparacions i pren la primera decisió amb if i else.',
      intro: 'Tota decisió comença amb una comparació que dona <code>true</code> o <code>false</code>.',
      passos: [
        { tipus: 'tria', opcions: ['true', 'false'],
          enunciat: 'Què dona cada comparació?',
          elements: ['<code>5 &gt;= 5</code>', '<code>4.99 &gt;= 5</code>', '<code>"5" === 5</code>', '<code>"5" == 5</code>', '<code>Number("7") === 7</code>', '<code>"10" &lt; "9"</code>', '<code>5 !== 5</code>'],
          ok: [0, 1, 1, 0, 0, 0, 1],
          pista: '<code>===</code> també compara el tipus; <code>==</code> converteix abans de comparar; dos textos es comparen lletra a lletra.',
          explica: '<code>"10" &lt; "9"</code> és <code>true</code> perquè compara els textos caràcter a caràcter i el <code>"1"</code> va abans que el <code>"9"</code>. Per això convertim sempre el que arriba d\'un <code>prompt</code>.' },
        { tipus: 'custom', enunciat: 'Declara la constant <code>NOTA_APROVAT</code> amb el valor <code>5</code>. Demana la nota de l\'examen amb <code>prompt</code> i, amb <code>if</code> i <code>else</code>, mostra un <b>avís</b>: <code>Has aprovat amb un 7.5</code> si la nota és igual o més gran que la nota per aprovar, o <code>Has suspès amb un 4.99</code> si no ho és (amb la nota que s\'hagi escrit).',
          crea: LAB({
            html: pagina('Resultat de l\'examen', '  <h1>Resultat de l\'examen</h1>\n  <p class="nota">Escriu la nota de l\'examen i la pàgina et dirà si has aprovat.</p>'),
            css: estils('#2980b9'),
            inici: '// Constant amb la nota per aprovar\n\n// Demana la nota\n\n// Aprovat o suspès?\n',
            solucio: '// Constant amb la nota per aprovar\nconst NOTA_APROVAT = 5;\n\n// Demana la nota\nlet nota = Number(prompt("Quina nota has tret a l\'examen?"));\n\n// Aprovat o suspès?\nif (nota >= NOTA_APROVAT) {\n  alert("Has aprovat amb un " + nota);\n} else {\n  alert("Has suspès amb un " + nota);\n}\n',
            proves: [['5'], ['4.99'], ['10'], ['0'], ['7.5']],
            cal: [{ re: /\bconst\s+NOTA_APROVAT\s*=\s*5\b/, msg: 'has de declarar la constant NOTA_APROVAT amb el valor 5.' },
                  { re: /\bif\s*\([^)]*NOTA_APROVAT/, msg: 'la condició de l\'if ha de fer servir la constant NOTA_APROVAT.' },
                  { re: /\belse\b/, msg: 'has de fer servir else per al cas contrari.' }] }),
          pista: 'La condició és <code>nota &gt;= NOTA_APROVAT</code>. No oblidis convertir la nota amb <code>Number</code>: si no, compararies un text.',
          explica: 'Amb <code>if … else</code> sempre s\'executa un dels dos blocs. Fer servir una constant per a la nota d\'aprovat fa el codi més clar i, si algun dia canvia, només s\'ha de tocar en un lloc.' }
      ] },

    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'La qualificació', icona: '🎓', xp: 80,
      resum: 'Valida la nota amb || i tradueix-la en una qualificació amb una cadena d\'else if.',
      intro: 'Les qualificacions van per trams: insuficient, suficient, bé, notable i excel·lent. I abans de res, cal comprovar que la nota té sentit.',
      passos: [
        { tipus: 'ordena', enunciat: 'Ordena les condicions de la cadena d\'<code>else if</code> perquè cada nota surti amb la qualificació correcta.',
          elements: ['<code>nota &lt; 5</code> → INSUFICIENT', '<code>nota &lt; 6</code> → SUFICIENT', '<code>nota &lt; 7</code> → BÉ', '<code>nota &lt; 9</code> → NOTABLE', '<code>else</code> → EXCEL·LENT'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Les condicions es proven en ordre i s\'atura a la primera que es compleix.',
          explica: 'Amb «menor que», l\'ordre ha d\'anar de la nota més baixa a la més alta. Si la primera fos <code>nota &lt; 9</code>, un 3 ja sortiria com a notable.' },
        { tipus: 'custom', enunciat: 'Demana una nota amb <code>prompt</code>. Si no és un número, o és menor que 0 o major que 10, mostra un <b>avís</b> amb <code>La nota no és vàlida</code>. Si és vàlida, mostra un <b>avís</b> amb la qualificació: <code>Qualificació: INSUFICIENT</code> (menys de 5), <code>SUFICIENT</code> (de 5 a menys de 6), <code>BÉ</code> (de 6 a menys de 7), <code>NOTABLE</code> (de 7 a menys de 9) o <code>EXCEL·LENT</code> (de 9 a 10).',
          crea: LAB({
            html: pagina('Qualificació', '  <h1>Quina qualificació he tret?</h1>\n  <table class="nota">\n    <tr><td>0 – 4,99</td><td>Insuficient</td></tr>\n    <tr><td>5 – 5,99</td><td>Suficient</td></tr>\n    <tr><td>6 – 6,99</td><td>Bé</td></tr>\n    <tr><td>7 – 8,99</td><td>Notable</td></tr>\n    <tr><td>9 – 10</td><td>Excel·lent</td></tr>\n  </table>'),
            css: estils('#27ae60', 'table.nota {\n  border-collapse: collapse;\n}\n\ntable.nota td {\n  padding: 4px 18px 4px 0;\n}'),
            inici: 'let nota = Number(prompt("Quina nota has tret?"));\n\n',
            solucio: 'let nota = Number(prompt("Quina nota has tret?"));\n\nif (Number.isNaN(nota) || nota < 0 || nota > 10) {\n  alert("La nota no és vàlida");\n} else if (nota < 5) {\n  alert("Qualificació: INSUFICIENT");\n} else if (nota < 6) {\n  alert("Qualificació: SUFICIENT");\n} else if (nota < 7) {\n  alert("Qualificació: BÉ");\n} else if (nota < 9) {\n  alert("Qualificació: NOTABLE");\n} else {\n  alert("Qualificació: EXCEL·LENT");\n}\n',
            proves: [['7'], ['abc'], ['-1'], ['11'], ['0'], ['4.99'], ['5'], ['5.5'], ['6'], ['6.99'], ['8.99'], ['9'], ['10'], ['7,5']],
            cal: [{ re: /\|\|/, msg: 'la validació s\'ha de fer en una sola condició amb l\'operador ||.' },
                  { re: /else\s+if/, msg: 'has de fer servir una cadena d\'else if.' }] }),
          pista: 'Primer la validació: <code>Number.isNaN(nota) || nota &lt; 0 || nota &gt; 10</code>. Després, la cadena d\'<code>else if</code> de l\'activitat anterior. Prova amb notes límit com 5, 6.99 o 10, i amb un text.',
          explica: 'Posar la validació al principi fa que la resta de condicions ja només rebin notes correctes. Fixa\'t que <code>7,5</code> amb coma no és un número vàlid: <code>Number("7,5")</code> dona <code>NaN</code>.' }
      ] },

    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'Examen i pràctiques', icona: '🤝', xp: 80,
      resum: 'Combina condicions amb && i ! per decidir què ha de recuperar un alumne.',
      intro: 'Per aprovar el mòdul s\'han d\'aprovar l\'examen <b>i</b> les pràctiques. Si no, cal saber què s\'ha de recuperar.',
      passos: [
        { tipus: 'tria', opcions: ['true', 'false'],
          enunciat: 'Amb <code>let examen = 6;</code> i <code>let practiques = 4;</code>, què dona cada expressió?',
          elements: ['<code>examen &gt;= 5 &amp;&amp; practiques &gt;= 5</code>', '<code>examen &gt;= 5 || practiques &gt;= 5</code>', '<code>!(practiques &gt;= 5)</code>', '<code>examen &lt; 5 &amp;&amp; practiques &lt; 5</code>', '<code>!(examen &gt;= 5 &amp;&amp; practiques &gt;= 5)</code>', '<code>examen &gt;= 0 &amp;&amp; examen &lt;= 10</code>'],
          ok: [1, 0, 0, 1, 0, 0],
          pista: '<code>&amp;&amp;</code> necessita que totes dues siguin certes; <code>||</code>, que ho sigui alguna; <code>!</code> inverteix.',
          explica: 'L\'examen està aprovat i les pràctiques no: l\'AND és fals, l\'OR és cert i les negacions inverteixen el resultat de dins el parèntesi.' },
        { tipus: 'custom', enunciat: 'Demana <b>primer</b> la nota de l\'examen i <b>després</b> la de les pràctiques. Mostra un <b>avís</b> amb un d\'aquests missatges: <code>Has aprovat el mòdul amb un 7</code> (amb la mitjana de les dues notes) si totes dues són de 5 o més; <code>Has de recuperar l\'examen i les pràctiques</code> si totes dues són de menys de 5; i, si només n\'hi ha una de suspesa, <code>Has de recuperar l\'examen</code> o <code>Has de recuperar les pràctiques</code>.',
          crea: LAB({
            html: pagina('Nota del mòdul', '  <h1>Nota del mòdul</h1>\n  <p class="nota">Per aprovar el mòdul cal treure un 5 o més a l\'examen <strong>i</strong> a les pràctiques. La nota final és la mitjana de les dues.</p>'),
            css: estils('#c2185b'),
            inici: 'let examen = Number(prompt("Nota de l\'examen:"));\nlet practiques = Number(prompt("Nota de les pràctiques:"));\n\n',
            solucio: 'let examen = Number(prompt("Nota de l\'examen:"));\nlet practiques = Number(prompt("Nota de les pràctiques:"));\n\nif (examen >= 5 && practiques >= 5) {\n  alert("Has aprovat el mòdul amb un " + (examen + practiques) / 2);\n} else if (examen < 5 && practiques < 5) {\n  alert("Has de recuperar l\'examen i les pràctiques");\n} else if (examen < 5) {\n  alert("Has de recuperar l\'examen");\n} else {\n  alert("Has de recuperar les pràctiques");\n}\n',
            proves: [['6', '8'], ['5', '5'], ['4', '8'], ['7', '3'], ['2', '4'], ['10', '9'], ['4.9', '5']],
            cal: [{ re: /&&/, msg: 'has de combinar les condicions amb l\'operador &&.' }] }),
          pista: 'Comença pel cas en què s\'aproven totes dues (<code>&amp;&amp;</code>), després el cas en què se suspenen totes dues, i al final els dos casos d\'una sola. La mitjana és <code>(examen + practiques) / 2</code>.',
          explica: 'L\'ordre de les condicions evita repeticions: quan arribam al tercer <code>else if</code>, ja sabem que no estan aprovades totes dues ni suspeses totes dues, així que n\'hi ha prou de mirar l\'examen.' }
      ] },

    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'Els dies de la setmana', icona: '📅', xp: 90,
      resum: 'Tradueix un número en el nom del dia amb switch i decideix amb el ternari si és lectiu.',
      intro: 'Quan una variable es compara amb molts valors concrets, <code>switch</code> és més llegible que una cadena d\'<code>else if</code>. I per triar entre dos valors, el ternari és el més curt.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Amb <code>let dia = prompt("Dia?");</code> l\'usuari escriu <samp>3</samp>. Per què <code>switch (dia)</code> no entra mai al <code>case 3:</code>?',
          ops: ['Perquè dia és el text "3" i switch compara amb ===',
                'Perquè switch només funciona amb textos, no amb números',
                'Perquè falta el break al final del case 3 del switch',
                'Perquè el default sempre s\'executa abans que els case'],
          pista: 'Quin tipus té el que retorna <code>prompt</code>? I com compara <code>switch</code>?',
          explica: '<code>switch</code> compara amb igualtat estricta, i el text <code>"3"</code> no és igual al número <code>3</code>. S\'ha de convertir amb <code>Number</code> abans.' },
        { tipus: 'custom', enunciat: 'Demana el número del dia de la setmana (de 1 a 7) amb <code>prompt</code>. Amb un <code>switch</code>, troba\'n el nom (<code>dilluns</code>, <code>dimarts</code>… <code>diumenge</code>). Amb l\'<b>operador ternari</b>, decideix si és <code>cap de setmana</code> (6 i 7) o <code>dia lectiu</code>. Mostra un <b>avís</b> amb aquest format: <code>El dia 3 és dimecres (dia lectiu)</code>. Si el número no és de 1 a 7, mostra només un <b>avís</b> amb <code>Dia no vàlid</code>.',
          crea: LAB({
            html: pagina('Dies de la setmana', '  <h1>Quin dia és?</h1>\n  <ol class="nota">\n    <li>dilluns</li>\n    <li>dimarts</li>\n    <li>dimecres</li>\n    <li>dijous</li>\n    <li>divendres</li>\n    <li>dissabte</li>\n    <li>diumenge</li>\n  </ol>'),
            css: estils('#34495e', 'ol.nota {\n  padding-left: 40px;\n  line-height: 1.7;\n}\n\nol.nota li:nth-child(n+6) {\n  color: #c0392b;\n  font-weight: bold;\n}'),
            inici: 'let dia = Number(prompt("Quin dia de la setmana és (1-7)?"));\nlet nomDia;\n\n',
            solucio: 'let dia = Number(prompt("Quin dia de la setmana és (1-7)?"));\nlet nomDia;\n\nswitch (dia) {\n  case 1:\n    nomDia = "dilluns";\n    break;\n  case 2:\n    nomDia = "dimarts";\n    break;\n  case 3:\n    nomDia = "dimecres";\n    break;\n  case 4:\n    nomDia = "dijous";\n    break;\n  case 5:\n    nomDia = "divendres";\n    break;\n  case 6:\n    nomDia = "dissabte";\n    break;\n  case 7:\n    nomDia = "diumenge";\n    break;\n  default:\n    nomDia = "";\n}\n\nif (nomDia === "") {\n  alert("Dia no vàlid");\n} else {\n  let tipus = dia >= 6 ? "cap de setmana" : "dia lectiu";\n  alert("El dia " + dia + " és " + nomDia + " (" + tipus + ")");\n}\n',
            proves: [['3'], ['1'], ['2'], ['4'], ['5'], ['6'], ['7'], ['0'], ['8'], ['dos']],
            cal: [{ re: /\bswitch\s*\(/, msg: 'has de trobar el nom del dia amb un switch.' },
                  { re: /\bbreak\b/, msg: 'cada case del switch ha d\'acabar amb break.' },
                  { re: /\?[^;]*:/, msg: 'has de triar entre «cap de setmana» i «dia lectiu» amb l\'operador ternari (condició ? valor1 : valor2).' }] }),
          pista: 'Dins cada <code>case</code>, guarda el nom a <code>nomDia</code> i acaba amb <code>break</code>. Al <code>default</code> pots deixar-hi un valor que indiqui que el dia no és vàlid i, després del <code>switch</code>, decidir què mostres amb un <code>if</code>.',
          explica: 'El <code>switch</code> tradueix el número en un nom; el ternari tria entre dos textos segons <code>dia &gt;= 6</code>. Si t\'hagués faltat un <code>break</code>, el dia es quedaria amb el nom del següent.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Hola, món', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '5', nom: 'A mig script', desc: 'Completa 5 activitats', p: s => [s.n, 5] },
    { id: 'totes', ab: '10', nom: 'Primeres passes en JavaScript', desc: 'Completa les 10 activitats', p: s => [s.n, 10] },
    { id: 'errors', ab: '🐞', nom: 'Caçador/a d\'errors', desc: 'L\'activitat 2 (caça els errors) sense cap errada', p: s => [s.perfecta('a2') ? 1 : 0, 1] },
    { id: 'tipus', ab: '🏷️', nom: 'Ull per als tipus', desc: 'Les activitats 4 i 6 (tipus i conversions) sense cap errada', p: s => [['a4', 'a6'].filter(x => s.perfecta(x)).length, 2] },
    { id: 'decisions', ab: '🔀', nom: 'Bones decisions', desc: 'Completa les activitats 7 a 10 (if, else if, operadors lògics i switch)', p: s => [['a7', 'a8', 'a9', 'a10'].filter(x => s.fet(x)).length, 4] },
    { id: 'qualificador', ab: '🎓', nom: 'Qualificador/a', desc: 'L\'activitat 8 (la qualificació) sense cap errada', p: s => [s.perfecta('a8') ? 1 : 0, 1] },
    { id: 'net', ab: '🧼', nom: 'Codi net', desc: '5 activitats sense cap errada', p: s => [s.perfectes, 5] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 10 activitats sense cap errada', p: s => [s.perfectes, 10] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'lm3-introduccio', titol: 'JavaScript · Activitats 1 · Introducció', nom: 'Activitats 1 · Introducció a JavaScript',
    subtitol: 'Deu activitats per practicar l\'apartat 1: l\'HTML i el CSS de cada pàgina ja estan fets, i tu escrius el JavaScript.',
    tema: 'Llenguatge de marques · Tema 3 · JavaScript', curs: ['lm3', 'activitats', 'introduccio'], A, INSIGNIES, XP_INSIGNIA };
})();
