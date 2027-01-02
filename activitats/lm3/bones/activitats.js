/* Llenguatge de marques · Tema 3 (JavaScript) · Activitats 6 · Bones pràctiques
 * Vint activitats sobre l'apartat 6. En la majoria, l'alumne ha de millorar un codi que ja funciona (o gairebé) sense
 * canviar-ne el resultat: el laboratori (../jslab.js) comprova que el que mostra i el que retornen les funcions és el
 * mateix que la solució, i les regles cal/no comproven la bona pràctica concreta.
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const LAB = o => (el, H, ctx) => self.JSLAB(o)(el, H, ctx);

  // Les pàgines segueixen la bona pràctica: l'script al head amb defer (menys la de document.write)
  const pagina = (titol, cos, final) => '<!DOCTYPE html>\n<html lang="ca">\n<head>\n  <meta charset="utf-8">\n  <title>' + titol + '</title>\n  <link rel="stylesheet" href="css/estils.css">\n' + (final ? '' : '  <script src="js/script.js" defer></script>\n') + '</head>\n<body>\n' + cos + (final ? '\n  <script src="js/script.js"></script>' : '') + '\n</body>\n</html>';
  const estils = (color, extra) => 'body {\n  font-family: Arial, Helvetica, sans-serif;\n  background-color: #f4f6fb;\n  color: #1d2433;\n  max-width: 640px;\n  margin: 30px auto;\n  padding: 0 20px;\n}\n\nh1 {\n  color: ' + color + ';\n  border-bottom: 3px solid ' + color + ';\n  padding-bottom: 6px;\n}\n\n.nota {\n  background-color: #ffffff;\n  border-left: 5px solid ' + color + ';\n  padding: 10px 14px;\n}' + (extra ? '\n\n' + extra : '');
  const NO_IGUAL = { re: /[^=!<>]==(?!=)|!=(?!=)/, msg: 'Encara hi ha comparacions amb == o !=. Fes servir === i !==.' };

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'On va l\'script?', icona: '🧭', xp: 50,
      resum: 'Decideix on s\'ha de posar el JavaScript d\'una pàgina i què fan defer i async.',
      intro: 'Un script normal atura la lectura de la pàgina. <code>defer</code> el descarrega sense aturar-la i l\'executa en acabar, en ordre; <code>async</code> l\'executa tan aviat com es descarrega.',
      passos: [
        { tipus: 'match', enunciat: 'Què passa amb cada manera d\'enllaçar <code>js/main.js</code>?',
          elements: ['<code>&lt;script src="js/main.js"&gt;</code> al <code>&lt;head&gt;</code>', '<code>&lt;script src="js/main.js"&gt;</code> al final del <code>&lt;body&gt;</code>', '<code>&lt;script src="js/main.js" defer&gt;</code> al <code>&lt;head&gt;</code>', '<code>&lt;script src="js/main.js" async&gt;</code> al <code>&lt;head&gt;</code>'],
          opcions: ['Atura la pàgina fins que s\'ha executat', 'S\'executa quan la pàgina ja està llegida', 'Es descarrega en paral·lel i s\'executa en acabar, en ordre', 'S\'executa en descarregar-se, sense ordre'],
          ok: [0, 1, 2, 3],
          pista: 'Recorda la taula de l\'apartat 6.1.',
          explica: 'L\'opció recomanada és la tercera: al <code>&lt;head&gt;</code> amb <code>defer</code>. Es comença a descarregar de seguida i s\'executa quan la pàgina ja existeix.' },
        { tipus: 'tria', opcions: ['Bona pràctica', 'Mala pràctica'],
          enunciat: 'Classifica cada decisió.',
          elements: ['Tenir el codi en fitxers <code>.js</code> a part', 'Enllaçar els scripts amb <code>src="/static/js/main.js"</code>', 'Posar <code>defer</code> als scripts del <code>&lt;head&gt;</code>', 'Un <code>&lt;script&gt;</code> dins el <code>&lt;body&gt;</code> que crida funcions d\'un fitxer amb <code>defer</code>', 'Posar <code>funcions.js</code> abans de <code>main.js</code>, tots dos amb <code>defer</code>', 'Fer servir <code>async</code> per al codi principal de l\'aplicació'],
          ok: [0, 1, 0, 1, 0, 1],
          pista: 'Pensa en les rutes relatives, en l\'ordre d\'execució i en el parany dels scripts de dins l\'HTML.',
          explica: 'Un script de dins l\'HTML no espera els <code>defer</code> i no trobaria les funcions; les rutes que comencen per <code>/</code> es trenquen si la web canvia de carpeta; i <code>async</code> no respecta l\'ordre.' }
      ] },

    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'Una sola crida', icona: '🚀', xp: 60,
      resum: 'Posa tot el codi dins de funcions i deixa una sola crida que engega el programa.',
      intro: 'El codi de fora de les funcions s\'executa en carregar-se. Una bona organització és que només n\'hi hagi una línia: la crida que engega el programa.',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'En carregar un fitxer amb <code>function saludar() { alert("Hola"); }</code> i res més, què passa?',
          ops: ['Res: es prepara, però ningú no la crida',
                'Surt l\'avís, perquè el fitxer s\'executa sencer',
                'Surt un error, perquè la funció no es fa servir',
                'Surt l\'avís quan l\'usuari fa clic a la pàgina'],
          pista: 'Declarar una funció no l\'executa.',
          explica: 'Declarar una funció només la prepara. El codi de dins s\'executa quan algú la crida.' },
        { tipus: 'custom', enunciat: 'Reorganitza aquest script perquè <b>tot</b> el codi sigui dins de funcions: les dues que hi ha i una nova funció <code>iniciar()</code> amb el programa principal. Fora de les funcions només hi pot haver la crida <code>iniciar();</code> (i, si en vols, constants en majúscules). El resultat ha de ser el mateix.',
          crea: LAB({
            html: pagina('Benvinguda', '  <h1>Benvinguda</h1>\n  <p class="nota">Escriu el teu nom i el teu curs.</p>'),
            css: estils('#2f4ea3'),
            inici: 'let nom = prompt("Com et dius?");\n\nfunction saludar(nom) {\n  return `Hola, ${nom}!`;\n}\n\nlet curs = prompt("De quin curs ets?");\nalert(saludar(nom));\n\nfunction descriure(curs) {\n  return `Ets de ${curs}.`;\n}\n\nconsole.log(descriure(curs));\n',
            solucio: 'function saludar(nom) {\n  return `Hola, ${nom}!`;\n}\n\nfunction descriure(curs) {\n  return `Ets de ${curs}.`;\n}\n\nfunction iniciar() {\n  const nom = prompt("Com et dius?");\n  const curs = prompt("De quin curs ets?");\n  alert(saludar(nom));\n  console.log(descriure(curs));\n}\n\niniciar();\n',
            proves: [['Aina', '1r DAW'], ['Biel', '2n DAM']],
            crides: [['saludar', ['Pau']], ['descriure', ['1r ASIX']]],
            no: [{ re: /^(let|const)\s+[a-z]/m, msg: 'Encara hi ha variables declarades fora de les funcions. Posa-les dins d\'iniciar().' }],
            cal: [{ re: /function\s+iniciar\s*\(\s*\)/, msg: 'has de declarar la funció iniciar().' },
                  { re: /^iniciar\s*\(\s*\)\s*;/m, msg: 'fora de les funcions hi ha d\'haver la crida iniciar();.' },
                  { re: /^[a-z]\w*\s*\(/m, max: 1, msg: 'fora de les funcions només hi pot haver una crida: iniciar();.' }] }),
          pista: 'Mou els dos <code>prompt</code>, l\'<code>alert</code> i el <code>console.log</code> dins d\'<code>iniciar</code>, en el mateix ordre. Les funcions <code>saludar</code> i <code>descriure</code> no canvien.',
          explica: 'Ara el fitxer es llegeix de dalt a baix com un índex: primer les peces i, al final, el programa. I res no s\'executa fins a la darrera línia.' }
      ] },

    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'Adeu, document.write', icona: '📝', xp: 60,
      resum: 'Comprova per què document.write és una mala pràctica i substitueix-lo per console.log.',
      intro: 'A molts exemples antics es fa servir <code>document.write</code>. Prem ▶ Executa amb el codi inicial: veuràs el que escriu a la pàgina i l\'avís de la consola.',
      passos: [
        { tipus: 'tria', opcions: ['Cert', 'Fals'],
          enunciat: 'Què és cert sobre <code>document.write</code>?',
          elements: ['Si s\'executa quan la pàgina ja està carregada, l\'esborra sencera', 'En un script amb <code>defer</code>, el navegador l\'ignora', 'És la manera recomanada d\'escriure resultats a la pàgina', 'Atura la càrrega de la pàgina mentre s\'executa', 'Funciona igual en qualsevol moment'],
          ok: [0, 0, 1, 0, 1],
          pista: 'Repassa l\'apartat 6.2.',
          explica: 'Només funciona mentre la pàgina s\'està llegint, i fins i tot llavors té inconvenients. Més endavant escriurem a la pàgina amb el DOM.' },
        { tipus: 'custom', enunciat: 'Substitueix tots els <code>document.write</code> per <code>console.log</code>, de manera que per la consola surti una línia per missatge: <code>Primers menors que 10:</code> i després <code>El 2 és primer</code>, <code>El 3 és primer</code>…',
          crea: LAB({
            docWrite: true,
            html: pagina('Primers', '  <h1>Nombres primers</h1>', true),
            css: estils('#c0392b'),
            inici: 'function esPrimer(n) {\n  if (n < 2) {\n    return false;\n  }\n  for (let d = 2; d < n; d++) {\n    if (n % d === 0) {\n      return false;\n    }\n  }\n  return true;\n}\n\nconst LIMIT = 10;\ndocument.write(`Primers menors que ${LIMIT}:`);\nfor (let j = 2; j < LIMIT; j++) {\n  if (esPrimer(j)) {\n    document.write(`<p>El ${j} és primer</p>`);\n  }\n}\n',
            solucio: 'function esPrimer(n) {\n  if (n < 2) {\n    return false;\n  }\n  for (let d = 2; d < n; d++) {\n    if (n % d === 0) {\n      return false;\n    }\n  }\n  return true;\n}\n\nconst LIMIT = 10;\nconsole.log(`Primers menors que ${LIMIT}:`);\nfor (let j = 2; j < LIMIT; j++) {\n  if (esPrimer(j)) {\n    console.log(`El ${j} és primer`);\n  }\n}\n',
            proves: [[]],
            no: [{ re: /document\s*\.\s*write/, msg: 'Encara hi ha algun document.write.' }, { re: /<p>/, brut: true, msg: 'Amb console.log no calen les etiquetes <p>: treu-les del text.' }] }),
          pista: 'Canvia <code>document.write</code> per <code>console.log</code> i treu les etiquetes <code>&lt;p&gt;</code> del text.',
          explica: 'La consola és el lloc per mostrar resultats mentre no sabem modificar la pàgina amb el DOM. I el codi queda net de fragments d\'HTML dins de textos.' }
      ] },

    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'Noms que s\'expliquen', icona: '🏷️', xp: 70,
      resum: 'Canvia noms d\'una lletra per noms descriptius sense canviar què fa el programa.',
      intro: 'Un bon nom diu què és una variable o què fa una funció. Així el codi s\'entén sense comentaris.',
      passos: [
        { tipus: 'tria', opcions: ['Bon nom', 'Mal nom'],
          enunciat: 'Quins noms són bons?',
          elements: ['<code>notaMitjana</code> (una variable)', '<code>x2</code> (el total de la compra)', '<code>esMajorDEdat</code> (una funció que retorna true o false)', '<code>dades</code> (un array de notes)', '<code>calcularIVA</code> (una funció que calcula l\'IVA)', '<code>MAX_ALUMNES</code> (una constant)', '<code>f1</code> (una funció que mostra el menú)'],
          ok: [0, 1, 0, 1, 0, 0, 1],
          pista: 'Un nom genèric com <code>dades</code> tampoc no diu què hi ha.',
          explica: '<code>dades</code> podria ser qualsevol cosa: <code>notes</code> és molt més clar. <code>x2</code> i <code>f1</code> obliguen a llegir el codi per saber què són.' },
        { tipus: 'custom', enunciat: 'Canvia els noms: la funció <code>f</code> ha de dir-se <code>calcularPreuFinal</code>, amb els paràmetres <code>preu</code> i <code>descompte</code> (en lloc d\'<code>a</code> i <code>b</code>); la funció <code>g</code>, <code>esGratuit</code>, amb el paràmetre <code>preu</code>; i les variables <code>x</code>, <code>y</code> i <code>z</code>, <code>preuEntrada</code>, <code>descompteCarnet</code> i <code>preuFinal</code>. El programa ha de fer el mateix.',
          crea: LAB({
            html: pagina('Entrades', '  <h1>Entrades del museu</h1>\n  <p class="nota">Amb el carnet d\'estudiant, descompte.</p>'),
            css: estils('#1e8a5a'),
            inici: 'function f(a, b) {\n  return a - a * b / 100;\n}\n\nfunction g(a) {\n  return a === 0;\n}\n\nconst x = 12;\nconst y = 25;\nconst z = f(x, y);\nconsole.log(`Preu final: ${z} €`);\nconsole.log(`És gratuït? ${g(z)}`);\n',
            solucio: 'function calcularPreuFinal(preu, descompte) {\n  return preu - preu * descompte / 100;\n}\n\nfunction esGratuit(preu) {\n  return preu === 0;\n}\n\nconst preuEntrada = 12;\nconst descompteCarnet = 25;\nconst preuFinal = calcularPreuFinal(preuEntrada, descompteCarnet);\nconsole.log(`Preu final: ${preuFinal} €`);\nconsole.log(`És gratuït? ${esGratuit(preuFinal)}`);\n',
            proves: [[]],
            crides: [['calcularPreuFinal', [20, 50]], ['calcularPreuFinal', [10, 0]], ['calcularPreuFinal', [8, 100]], ['esGratuit', [0]], ['esGratuit', [3]]],
            no: [{ re: /\b(function\s+[fg]\s*\(|const\s+[xyz]\s*=|\(\s*a\s*,\s*b\s*\)|\(\s*a\s*\))/, msg: 'Encara queda algun nom antic (f, g, a, b, x, y o z).' }],
            cal: [{ re: /function\s+calcularPreuFinal\s*\(\s*preu\s*,\s*descompte\s*\)/, msg: 'la funció ha de ser calcularPreuFinal(preu, descompte).' },
                  { re: /function\s+esGratuit\s*\(\s*preu\s*\)/, msg: 'la funció ha de ser esGratuit(preu).' },
                  { re: /const\s+preuFinal\s*=/, msg: 'la variable del resultat s\'ha de dir preuFinal.' }] }),
          pista: 'Canvia cada nom a tots els llocs on apareix: a la declaració i a cada ús. Vigila que el paràmetre <code>a</code> de <code>f</code> i el de <code>g</code> passen a dir-se <code>preu</code>.',
          explica: 'Ara el codi es llegeix sol: <code>calcularPreuFinal(preuEntrada, descompteCarnet)</code> no necessita cap comentari. Als editors, la tecla <kbd>F2</kbd> canvia un nom a tot arreu alhora.' }
      ] },

    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'const, let i adeu var', icona: '🔒', xp: 60,
      resum: 'Substitueix var per const o let segons si el valor canvia o no.',
      intro: '<code>const</code> per a tot el que no es torna a assignar, <code>let</code> per al que canvia, i mai <code>var</code>.',
      passos: [
        { tipus: 'tria', opcions: ['const', 'let'],
          enunciat: 'Amb què declararies cada variable?',
          elements: ['L\'IVA, que sempre és 0.21', 'Un comptador d\'aprovats dins un bucle', 'Un array de notes al qual s\'afegeixen notes amb push', 'La suma que es va acumulant', 'El nom que l\'usuari escriu amb prompt i que no es canvia', 'La variable d\'un for..of'],
          ok: [0, 1, 0, 1, 0, 0],
          pista: 'La pregunta és si la variable es torna a <b>assignar</b> amb <code>=</code>. Afegir elements a un array no és reassignar-lo.',
          explica: 'Un array declarat amb <code>const</code> es pot modificar; el que no es pot fer és assignar-li un altre array. I a <code>for (const nota of notes)</code>, cada volta és una variable nova que no canvia.' },
        { tipus: 'custom', enunciat: 'Aquest codi fa servir <code>var</code>, i el laboratori no l\'accepta. Canvia cada <code>var</code> per <code>const</code> si la variable no es torna a assignar mai, o per <code>let</code> si es torna a assignar.',
          crea: LAB({
            html: pagina('Cistella', '  <h1>La teva cistella</h1>\n  <p class="nota">Preus amb IVA inclòs.</p>'),
            css: estils('#d35400'),
            inici: 'var IVA = 0.21;\nvar preus = [10, 25, 40];\nvar total = 0;\n\nfor (var i = 0; i < preus.length; i++) {\n  var preuAmbIva = preus[i] * (1 + IVA);\n  total = total + preuAmbIva;\n}\n\nvar missatge = `Total: ${total} €`;\nconsole.log(missatge);\n',
            solucio: 'const IVA = 0.21;\nconst preus = [10, 25, 40];\nlet total = 0;\n\nfor (let i = 0; i < preus.length; i++) {\n  const preuAmbIva = preus[i] * (1 + IVA);\n  total = total + preuAmbIva;\n}\n\nconst missatge = `Total: ${total} €`;\nconsole.log(missatge);\n',
            proves: [[]],
            no: [{ re: /\blet\s+(IVA|preus|missatge|preuAmbIva)\b/, msg: 'Hi ha una variable amb let que no es torna a assignar mai: declara-la amb const.' },
                 { re: /\bconst\s+(total|i)\b/, msg: 'total i el comptador i es tornen a assignar: s\'han de declarar amb let.' }],
            cal: [{ re: /\bconst\s+IVA\b/, msg: 'IVA s\'ha de declarar amb const.' }, { re: /\blet\s+total\b/, msg: 'total s\'ha de declarar amb let.' }] }),
          pista: 'Mira quines variables apareixen a l\'esquerra d\'un <code>=</code> després de declarar-les (o amb <code>++</code>): aquestes van amb <code>let</code>.',
          explica: '<code>preuAmbIva</code> pot ser <code>const</code> perquè, a cada volta del bucle, se\'n crea una de nova. Si algú intentés canviar l\'IVA per error, ara el navegador l\'avisaria.' }
      ] },

    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'Sempre ===', icona: '⚖️', xp: 70,
      resum: 'Arregla un error causat per == i converteix les dades de manera explícita.',
      intro: '<code>==</code> converteix els tipus abans de comparar, i <code>"" == 0</code> és <code>true</code>. Amb <code>===</code> i conversions explícites, no hi ha sorpreses.',
      passos: [
        { tipus: 'tria', opcions: ['true', 'false'],
          enunciat: 'Què dona cada comparació?',
          elements: ['<code>"" == 0</code>', '<code>"" === 0</code>', '<code>"0" == false</code>', '<code>null == undefined</code>', '<code>null === undefined</code>', '<code>"5" === 5</code>'],
          ok: [0, 1, 0, 0, 1, 1],
          pista: '<code>==</code> converteix; <code>===</code> exigeix el mateix tipus.',
          explica: 'Totes les que donen <code>true</code> amb <code>==</code> i <code>false</code> amb <code>===</code> són conversions amagades. Per això fem servir sempre <code>===</code>.' },
        { tipus: 'custom', enunciat: 'Aquest programa pregunta quants germans tens. Si l\'usuari prem <i>D\'acord</i> sense escriure res, diu <code>Ets fill únic</code>, quan hauria de dir <code>No has contestat</code>. Arregla\'l: fes servir <b>només</b> <code>===</code> i <code>!==</code>, converteix la resposta amb <code>Number</code> i comprova el text buit (i <code>null</code>) abans.',
          crea: LAB({
            html: pagina('Germans', '  <h1>Família</h1>\n  <p class="nota">Quants germans tens?</p>'),
            css: estils('#8e44ad'),
            inici: 'const resposta = prompt("Quants germans tens?");\n\nif (resposta == 0) {\n  alert("Ets fill únic");\n} else if (resposta == null) {\n  alert("No has contestat");\n} else {\n  alert(`Tens ${resposta} germans`);\n}\n',
            solucio: 'const resposta = prompt("Quants germans tens?");\n\nif (resposta === null || resposta === "") {\n  alert("No has contestat");\n} else {\n  const germans = Number(resposta);\n  if (germans === 0) {\n    alert("Ets fill únic");\n  } else {\n    alert(`Tens ${germans} germans`);\n  }\n}\n',
            proves: [[''], [null], ['0'], ['2'], ['3']],
            no: [NO_IGUAL],
            cal: [{ re: /Number\s*\(/, msg: 'has de convertir la resposta amb Number.' }] }),
          pista: 'Comprova primer els casos sense resposta (<code>null</code> o <code>""</code>). Després converteix amb <code>Number</code> i compara amb <code>=== 0</code>.',
          explica: 'Amb <code>==</code>, el text buit es convertia en 0 i semblava un «fill únic». Amb <code>===</code>, un text mai no és igual a un número: per això cal convertir, de manera explícita i en un sol lloc.' }
      ] },

    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'Una funció, una tasca', icona: '🔙', xp: 80,
      resum: 'Millora la funció calculaSiPrimer del material antic perquè retorni un booleà i no mostri res.',
      intro: 'La funció <code>calculaSiPrimer</code> retorna 0 o el número, mostra missatges de depuració i diu que l\'1 és primer. La farem bé.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Què hauria de retornar una funció que respon «aquest número és primer?»',
          ops: ['<code>true</code> o <code>false</code>', '<code>0</code> o el mateix número', 'Un text: <code>"és primer"</code> o <code>"no és primer"</code>', 'Res: ha de mostrar-ho amb <code>console.log</code>'],
          pista: 'És una pregunta de sí o no.',
          explica: 'Una pregunta es respon amb un booleà, i el nom de la funció comença per <code>es…</code>. Així es pot fer servir directament en un <code>if</code>.' },
        { tipus: 'custom', enunciat: 'Substitueix <code>calculaSiPrimer</code> per una funció <code>esPrimer(n)</code> que retorni <code>true</code> o <code>false</code>, <b>sense mostrar res</b>, amb <code>===</code>, i que tingui en compte que els números menors que 2 no són primers. Adapta el bucle del programa perquè la faci servir: ha de mostrar el mateix.',
          crea: LAB({
            html: pagina('Primers', '  <h1>Nombres primers</h1>\n  <p class="nota">Els primers menors que 15.</p>'),
            css: estils('#16a085'),
            inici: 'function calculaSiPrimer(n){\n  for (let i = 2; i<= n -1; i++){\n    console.log(" i = ", i );\n    if (n%i==0){\n      console.log(n ,"no és primer");\n      return 0;\n    }\n  }\n  return n;\n}\n\nconst primers = [];\nfor (let j = 2; j < 15; j++) {\n  if (calculaSiPrimer(j) != 0) {\n    primers.push(j);\n  }\n}\nalert(`Primers: ${primers.join(", ")}`);\n',
            solucio: 'function esPrimer(n) {\n  if (n < 2) {\n    return false;\n  }\n  for (let divisor = 2; divisor < n; divisor++) {\n    if (n % divisor === 0) {\n      return false;\n    }\n  }\n  return true;\n}\n\nconst primers = [];\nfor (let j = 2; j < 15; j++) {\n  if (esPrimer(j)) {\n    primers.push(j);\n  }\n}\nalert(`Primers: ${primers.join(", ")}`);\n',
            proves: [[]],
            crides: [['esPrimer', [0]], ['esPrimer', [1]], ['esPrimer', [2]], ['esPrimer', [4]], ['esPrimer', [13]], ['esPrimer', [49]], ['esPrimer', [97]]],
            no: [NO_IGUAL, { re: /calculaSiPrimer/, msg: 'Encara queda el nom antic calculaSiPrimer.' }] }),
          pista: 'Treu els <code>console.log</code>. Retorna <code>false</code> si troba un divisor i <code>true</code> al final. Afegeix al principi el cas <code>n &lt; 2</code>. Al programa, <code>if (esPrimer(j))</code>.',
          explica: 'Ara la funció es pot fer servir en qualsevol lloc, fins i tot en un bucle de mil voltes, sense omplir la consola. El laboratori l\'ha provada amb el 0 i l\'1, que la versió antiga deia que eren primers.' }
      ] },

    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'Números màgics', icona: '✨', xp: 70,
      resum: 'Substitueix els números sense explicació per constants amb nom.',
      intro: 'Un número que apareix al codi sense explicació és un número màgic. Amb una constant, s\'entén d\'on surt i es canvia en un sol lloc.',
      passos: [
        { tipus: 'tria', opcions: ['Número màgic', 'No cal constant'],
          enunciat: 'En quins casos caldria una constant?',
          elements: ['<code>preu * 1.21</code>', '<code>for (let i = 0; i &lt; notes.length; i++)</code>', '<code>if (edat &gt;= 18)</code>', '<code>ms / 86400000</code>', '<code>suma / notes.length</code>', '<code>if (notes.length &gt; 30)</code>'],
          ok: [0, 1, 0, 0, 1, 0],
          pista: 'El 0 d\'un bucle i els càlculs amb <code>length</code> s\'entenen sols. Els valors de normes (IVA, majoria d\'edat, màxim d\'alumnes) no.',
          explica: 'L\'IVA, la majoria d\'edat, els mil·lisegons d\'un dia i el màxim d\'alumnes per grup són valors amb significat que poden canviar o que cal explicar.' },
        { tipus: 'custom', enunciat: 'Declara al principi les constants <code>IVA</code> (0.21), <code>NOTA_APROVAT</code> (5) i <code>MS_DIA</code> (com a multiplicació: <code>1000 * 60 * 60 * 24</code>), i fes-les servir a les funcions en lloc dels números. El resultat ha de ser el mateix.',
          crea: LAB({
            html: pagina('Constants', '  <h1>Càlculs del curs</h1>\n  <p class="nota">Preu del material, notes i terminis.</p>'),
            css: estils('#2980b9'),
            inici: 'function preuAmbIva(preu) {\n  return preu * 1.21;\n}\n\nfunction esAprovat(nota) {\n  return nota >= 5;\n}\n\nfunction diesEntre(a, b) {\n  return Math.round((b - a) / 86400000);\n}\n\nconsole.log(`Llibre: ${preuAmbIva(20)} €`);\nconsole.log(`Aprovat amb un 4.9? ${esAprovat(4.9)}`);\nconsole.log(`Dies fins a l\'examen: ${diesEntre(new Date(2027, 0, 14), new Date(2027, 0, 20))}`);\n',
            solucio: 'const IVA = 0.21;\nconst NOTA_APROVAT = 5;\nconst MS_DIA = 1000 * 60 * 60 * 24;\n\nfunction preuAmbIva(preu) {\n  return preu * (1 + IVA);\n}\n\nfunction esAprovat(nota) {\n  return nota >= NOTA_APROVAT;\n}\n\nfunction diesEntre(a, b) {\n  return Math.round((b - a) / MS_DIA);\n}\n\nconsole.log(`Llibre: ${preuAmbIva(20)} €`);\nconsole.log(`Aprovat amb un 4.9? ${esAprovat(4.9)}`);\nconsole.log(`Dies fins a l\'examen: ${diesEntre(new Date(2027, 0, 14), new Date(2027, 0, 20))}`);\n',
            proves: [[]],
            crides: [['preuAmbIva', [100]], ['esAprovat', [5]], ['esAprovat', [4.99]]],
            no: [{ re: /1\.21|86400000|>=\s*5\b/, msg: 'Encara hi ha algun número màgic (1.21, 86400000 o el 5) dins les funcions.' }],
            cal: [{ re: /const\s+IVA\s*=\s*0\.21/, msg: 'declara const IVA = 0.21.' }, { re: /const\s+NOTA_APROVAT\s*=\s*5\b/, msg: 'declara const NOTA_APROVAT = 5.' },
                  { re: /const\s+MS_DIA\s*=\s*1000\s*\*\s*60\s*\*\s*60\s*\*\s*24/, msg: 'declara MS_DIA com a multiplicació: 1000 * 60 * 60 * 24.' }] }),
          pista: 'El preu amb IVA és <code>preu * (1 + IVA)</code>. Comprova amb ▶ Executa que el resultat no canvia.',
          explica: 'Si l\'any que ve l\'IVA canvia, només cal tocar una línia. I <code>1000 * 60 * 60 * 24</code> explica sol què és el número.' }
      ] },

    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'No et repeteixis', icona: '🔁', xp: 80,
      resum: 'Converteix codi copiat i enganxat en una funció i un bucle.',
      intro: 'Si un tros de codi es repeteix amb petits canvis, és el moment de fer-ne una funció i recórrer les dades amb un bucle.',
      passos: [
        { tipus: 'choice', pos: 3, enunciat: 'Quin és el principal avantatge d\'eliminar el codi repetit?',
          ops: ['Un canvi només s\'ha de fer en un lloc',
                'El programa sempre s\'executa més de pressa',
                'El fitxer sempre ocupa menys línies que abans',
                'El navegador no necessita carregar tant de codi'],
          pista: 'Pensa en què passa quan s\'ha de corregir un error en codi copiat cinc vegades.',
          explica: 'Amb el codi repetit, un canvi s\'ha de fer a tots els llocs, i és fàcil oblidar-ne un. Amb una funció, es fa una vegada.' },
        { tipus: 'custom', enunciat: 'Aquest codi calcula la mitjana de cada alumne copiant el mateix càlcul tres vegades. Reescriu-lo amb les dades en dos arrays (<code>NOMS</code> i <code>NOTES</code>), una funció <code>mitjana(notes)</code> i un bucle. Només hi pot haver <b>un</b> <code>console.log</code>. El resultat ha de ser el mateix.',
          crea: LAB({
            html: pagina('Mitjanes', '  <h1>Mitjanes del grup</h1>\n  <p class="nota">Tres exàmens per alumne.</p>'),
            css: estils('#34495e'),
            inici: 'const mitjanaAina = (7 + 8 + 6) / 3;\nconsole.log(`Aina: ${mitjanaAina}`);\nconst mitjanaBiel = (5 + 4 + 6) / 3;\nconsole.log(`Biel: ${mitjanaBiel}`);\nconst mitjanaCarla = (9 + 8 + 10) / 3;\nconsole.log(`Carla: ${mitjanaCarla}`);\n',
            solucio: 'const NOMS = ["Aina", "Biel", "Carla"];\nconst NOTES = [[7, 8, 6], [5, 4, 6], [9, 8, 10]];\n\nfunction mitjana(notes) {\n  let suma = 0;\n  for (const nota of notes) {\n    suma += nota;\n  }\n  return suma / notes.length;\n}\n\nfor (let i = 0; i < NOMS.length; i++) {\n  console.log(`${NOMS[i]}: ${mitjana(NOTES[i])}`);\n}\n',
            proves: [[]],
            crides: [['mitjana', [[4, 6]], true], ['mitjana', [[10]], true], ['mitjana', [[1, 2, 3, 4]], true]],
            cal: [{ re: /const\s+NOMS\s*=/, msg: 'posa els noms a l\'array NOMS.' }, { re: /const\s+NOTES\s*=/, msg: 'posa les notes a l\'array NOTES.' },
                  { re: /console\.log\s*\(/, max: 1, msg: 'només hi pot haver un console.log, dins el bucle.' },
                  { re: /\/\s*3\b/, max: 0, msg: 'no divideixis per 3 a mà: divideix per notes.length.' }] }),
          pista: 'La funció <code>mitjana</code> suma les notes que rep i divideix per <code>notes.length</code>. El bucle recorre els índexs: <code>NOMS[i]</code> i <code>NOTES[i]</code> són el mateix alumne.',
          explica: 'Ara afegir un alumne és afegir-lo als arrays, i si la mitjana s\'hagués de calcular d\'una altra manera, es canviaria només a la funció.' }
      ] },

    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'Retorns anticipats', icona: '🚪', xp: 80,
      resum: 'Aplana una funció plena d\'if niuats amb clàusules de guarda.',
      intro: 'Tractar primer els casos especials i sortir de seguida amb <code>return</code> evita els <code>if</code> niuats i fa el codi més fàcil de seguir.',
      passos: [
        { tipus: 'ordena', enunciat: 'Ordena les comprovacions d\'una funció que calcula el preu d\'una entrada, amb clàusules de guarda.',
          elements: ['Si l\'edat no és un número vàlid, retorna -1', 'Si l\'edat és menor de 4, retorna 0', 'Si l\'edat és de 65 o més, retorna 5', 'Retorna el preu normal, 10'],
          ok: [0, 1, 2, 3],
          pista: 'Primer els errors, després els casos especials i al final el cas normal.',
          explica: 'Cada condició que es compleix acaba la funció. Quan s\'arriba a l\'últim <code>return</code>, ja se sap que l\'edat és normal.' },
        { tipus: 'custom', enunciat: 'Reescriu <code>preuEntrada(edat)</code> amb clàusules de guarda: una sèrie d\'<code>if</code> amb <code>return</code>, <b>sense cap else</b> i sense <code>if</code> dins d\'un altre <code>if</code>. Ha de retornar exactament el mateix per a qualsevol edat.',
          crea: LAB({
            html: pagina('Entrades', '  <h1>Preus</h1>\n  <ul class="nota">\n    <li>Menors de 4 anys: gratuït</li>\n    <li>65 anys o més: 5 €</li>\n    <li>General: 10 €</li>\n  </ul>'),
            css: estils('#c0392b'),
            inici: 'function preuEntrada(edat) {\n  if (edat >= 0) {\n    if (edat < 4) {\n      return 0;\n    } else {\n      if (edat >= 65) {\n        return 5;\n      } else {\n        return 10;\n      }\n    }\n  } else {\n    return -1;\n  }\n}\n\nconsole.log(preuEntrada(2));\nconsole.log(preuEntrada(30));\nconsole.log(preuEntrada(70));\n',
            solucio: 'function preuEntrada(edat) {\n  if (edat < 0) {\n    return -1;\n  }\n  if (edat < 4) {\n    return 0;\n  }\n  if (edat >= 65) {\n    return 5;\n  }\n  return 10;\n}\n\nconsole.log(preuEntrada(2));\nconsole.log(preuEntrada(30));\nconsole.log(preuEntrada(70));\n',
            proves: [[]],
            crides: [['preuEntrada', [-1]], ['preuEntrada', [0]], ['preuEntrada', [3]], ['preuEntrada', [4]], ['preuEntrada', [64]], ['preuEntrada', [65]], ['preuEntrada', [99]]],
            no: [{ re: /\belse\b/, msg: 'Encara hi ha algun else. Fes-ho amb if i return.' },
                 { re: /\bif\s*\([^)]*\)\s*\{[^{}]*\bif\s*\(/, msg: 'Encara hi ha algun if dins d\'un altre if.' }] }),
          pista: 'Comença pel cas d\'error (<code>edat &lt; 0</code>). Vigila: la condició original era <code>edat &gt;= 0</code>, i ara cal la contrària.',
          explica: 'La funció té les mateixes respostes, però ara es llegeix de dalt a baix com una llista de regles, sense haver de comptar claus.' }
      ] },

    /* 11 ----------------------------------------------------------------- */
    { id: 'a11', titol: 'Paràmetres, no globals', icona: '🌐', xp: 80,
      resum: 'Fes que una funció rebi per paràmetre les dades que llegia de variables globals.',
      intro: 'Una funció que depèn de variables globals només funciona amb aquelles dades, i qualsevol altre tros de codi les pot canviar. Amb paràmetres, es pot fer servir amb qualsevol dada.',
      passos: [
        { tipus: 'choice', pos: 0, enunciat: 'Per què és millor <code>function mitjana(notes)</code> que una funció <code>mitjana()</code> que llegeix una variable global <code>notes</code>?',
          ops: ['Perquè es pot fer servir amb qualsevol array',
                'Perquè les variables globals no es poden llegir',
                'Perquè les funcions sense paràmetres són més lentes',
                'Perquè una funció no pot tenir el mateix nom'],
          pista: 'Què passa si vols la mitjana de dos grups diferents?',
          explica: 'Amb el paràmetre, <code>mitjana(grupA)</code> i <code>mitjana(grupB)</code> funcionen igual. La funció ja no depèn de com es diguin les variables de fora.' },
        { tipus: 'custom', enunciat: 'Les funcions <code>calcularTotal</code> i <code>aplicarDescompte</code> llegeixen variables globals. Fes que rebin el que necessiten per paràmetre: <code>calcularTotal(preus)</code> i <code>aplicarDescompte(total, percentatge)</code>, sense fer servir cap variable de fora. El programa ha de mostrar el mateix.',
          crea: LAB({
            html: pagina('Botiga', '  <h1>Botiga del centre</h1>\n  <p class="nota">Dessuadores, samarretes i motxilles.</p>'),
            css: estils('#c2185b'),
            inici: 'let preus = [25, 15, 30];\nlet descompte = 10;\nlet total = 0;\n\nfunction calcularTotal() {\n  total = 0;\n  for (const preu of preus) {\n    total += preu;\n  }\n}\n\nfunction aplicarDescompte() {\n  total = total - total * descompte / 100;\n}\n\ncalcularTotal();\naplicarDescompte();\nconsole.log(`Total amb descompte: ${total} €`);\n',
            solucio: 'function calcularTotal(preus) {\n  let total = 0;\n  for (const preu of preus) {\n    total += preu;\n  }\n  return total;\n}\n\nfunction aplicarDescompte(total, percentatge) {\n  return total - total * percentatge / 100;\n}\n\nconst preus = [25, 15, 30];\nconst descompte = 10;\nconst total = aplicarDescompte(calcularTotal(preus), descompte);\nconsole.log(`Total amb descompte: ${total} €`);\n',
            proves: [[]],
            crides: [['calcularTotal', [[1, 2, 3]], true], ['calcularTotal', [[]], true], ['aplicarDescompte', [200, 25]], ['aplicarDescompte', [50, 0]]],
            cal: [{ re: /function\s+calcularTotal\s*\(\s*preus\s*\)/, msg: 'la funció ha de ser calcularTotal(preus).' }, { re: /function\s+aplicarDescompte\s*\(\s*total\s*,\s*percentatge\s*\)/, msg: 'la funció ha de ser aplicarDescompte(total, percentatge).' }] }),
          pista: 'Cada funció ha de <b>retornar</b> el resultat en lloc de modificar <code>total</code>. Al programa: <code>const total = aplicarDescompte(calcularTotal(preus), descompte);</code>.',
          explica: 'El laboratori ha cridat les funcions amb altres preus i descomptes: abans només podien treballar amb les variables globals.' }
      ] },

    /* 12 ----------------------------------------------------------------- */
    { id: 'a12', titol: 'Comentaris útils', icona: '💬', xp: 70,
      resum: 'Esborra comentaris inútils i codi mort, i documenta les funcions amb JSDoc.',
      intro: 'Un bon comentari explica el perquè. Els comentaris que repeteixen el codi i el codi comentat que ja no es fa servir s\'esborren. Les funcions es documenten amb JSDoc.',
      passos: [
        { tipus: 'tria', opcions: ['Útil', 'Inútil o perjudicial'],
          enunciat: 'Quins comentaris són útils?',
          elements: ['<code>i++; // incrementa i</code>', '<code>avui.setHours(0, 0, 0, 0); // a mitjanit, perquè la resta doni dies sencers</code>', '<code>// console.log("prova");</code>', '<code>/** Retorna true si n és primer. @param {number} n */</code>', '<code>let x = 5; // x val 5</code>', '<code>// La nota mínima la fixa el decret, no es pot canviar</code>'],
          ok: [1, 0, 1, 0, 1, 0],
          pista: 'Si el comentari diu el mateix que el codi, sobra.',
          explica: 'Els útils expliquen una decisió o documenten una funció. El codi comentat s\'esborra: si el necessites, el sistema de versions el guarda.' },
        { tipus: 'custom', enunciat: 'Esborra els comentaris que repeteixen el codi i el codi comentat que ja no es fa servir. Afegeix un comentari <b>JSDoc</b> (<code>/** … */</code>) just abans de cada funció, amb una descripció, un <code>@param</code> per a cada paràmetre i un <code>@returns</code>. El programa ha de fer el mateix.',
          crea: LAB({
            html: pagina('Preus', '  <h1>Preus del menjador</h1>\n  <p class="nota">Tiquets de menú amb descompte per als alumnes becats.</p>'),
            css: estils('#27ae60'),
            inici: '// funció que calcula el preu\nfunction calcularPreu(menus, preuMenu) {\n  // multiplica\n  return menus * preuMenu;\n}\n\n// funció\nfunction aplicarBeca(preu, percentatge) {\n  // console.log("provant", preu);\n  return preu - preu * percentatge / 100; // resta\n}\n\nconst total = aplicarBeca(calcularPreu(20, 6), 50);\n// console.log(total * 2);\nconsole.log(`Total del mes: ${total} €`);\n',
            solucio: '/**\n * Calcula el preu d\'un nombre de menús.\n * @param {number} menus Nombre de menús.\n * @param {number} preuMenu Preu d\'un menú, en euros.\n * @returns {number} El preu total.\n */\nfunction calcularPreu(menus, preuMenu) {\n  return menus * preuMenu;\n}\n\n/**\n * Aplica el descompte de la beca a un preu.\n * @param {number} preu Preu sense descompte.\n * @param {number} percentatge Percentatge de descompte, de 0 a 100.\n * @returns {number} El preu amb el descompte aplicat.\n */\nfunction aplicarBeca(preu, percentatge) {\n  return preu - preu * percentatge / 100;\n}\n\nconst total = aplicarBeca(calcularPreu(20, 6), 50);\nconsole.log(`Total del mes: ${total} €`);\n',
            proves: [[]],
            crides: [['calcularPreu', [3, 5]], ['aplicarBeca', [100, 25]]],
            no: [{ re: /\/\/\s*(funció|multiplica|resta)(?![\wàèéíòóúç])/, brut: true, msg: 'Encara queda algun comentari que només repeteix el codi («funció», «multiplica», «resta»).' },
                 { re: /\/\/\s*console\.log/, brut: true, msg: 'Encara queda codi comentat (console.log): esborra\'l.' }],
            cal: [{ re: /\/\*\*[\s\S]*?@param[\s\S]*?@param[\s\S]*?@returns[\s\S]*?\*\/\s*function\s+calcularPreu/, brut: true, msg: 'calcularPreu ha de tenir un comentari JSDoc amb dos @param i un @returns.' },
                  { re: /\/\*\*[\s\S]*?@param[\s\S]*?@param[\s\S]*?@returns[\s\S]*?\*\/\s*function\s+aplicarBeca/, brut: true, msg: 'aplicarBeca ha de tenir un comentari JSDoc amb dos @param i un @returns.' }] }),
          pista: 'El format és: <code>/**</code>, una línia de descripció, una línia <code> * @param {number} nom Descripció</code> per paràmetre, una línia <code> * @returns {number} Descripció</code> i <code> */</code>.',
          explica: 'Si obres aquest codi a Visual Studio Code i escrius <code>aplicarBeca(</code>, l\'editor mostrarà la descripció i els paràmetres que has escrit al JSDoc.' }
      ] },

    /* 13 ----------------------------------------------------------------- */
    { id: 'a13', titol: 'Claus sempre', icona: '🧹', xp: 70,
      resum: 'Troba l\'error que amaga un if sense claus i posa claus a tots els blocs.',
      intro: 'Sense claus, un <code>if</code> només afecta la primera sentència, encara que el sagnat faci pensar el contrari.',
      passos: [
        { tipus: 'number', enunciat: 'Quants suspesos compta aquest codi? <code>let s = 0; for (const n of [7, 3, 8]) { if (n &lt; 5) s++; console.log("x"); }</code> — quants <code>"x"</code> es mostren?', ok: 3,
          pista: 'El <code>console.log</code> no és dins l\'<code>if</code>.',
          explica: 'L\'<code>if</code> sense claus només afecta <code>s++</code>. El <code>console.log</code> s\'executa a cada volta: tres vegades.' },
        { tipus: 'custom', enunciat: 'Aquest programa hauria de mostrar només els suspesos, però els mostra tots. Corregeix-lo posant <b>claus a tots els <code>if</code></b> i deixant el sagnat coherent. Ha de mostrar <code>Suspès: Biel (3)</code>, <code>Suspès: Dani (4.5)</code> i, al final, <code>Suspesos: 2</code>.',
          crea: LAB({
            html: pagina('Suspesos', '  <h1>Llista de suspesos</h1>\n  <p class="nota">Per enviar a les famílies.</p>'),
            css: estils('#2f4ea3'),
            inici: 'const NOMS = ["Aina", "Biel", "Carla", "Dani"];\nconst NOTES = [7, 3, 8, 4.5];\nlet suspesos = 0;\n\nfor (let i = 0; i < NOMS.length; i++) {\n  if (NOTES[i] < 5)\n    suspesos++;\n    console.log(`Suspès: ${NOMS[i]} (${NOTES[i]})`);\n}\nif (suspesos > 0) console.log(`Suspesos: ${suspesos}`);\n',
            solucio: 'const NOMS = ["Aina", "Biel", "Carla", "Dani"];\nconst NOTES = [7, 3, 8, 4.5];\nlet suspesos = 0;\n\nfor (let i = 0; i < NOMS.length; i++) {\n  if (NOTES[i] < 5) {\n    suspesos++;\n    console.log(`Suspès: ${NOMS[i]} (${NOTES[i]})`);\n  }\n}\nif (suspesos > 0) {\n  console.log(`Suspesos: ${suspesos}`);\n}\n',
            proves: [[]],
            no: [{ re: /\bif\s*\((?:[^()]|\([^()]*\))*\)\s*(?!\{)\S/, msg: 'Encara hi ha algun if sense claus.' }] }),
          pista: 'Posa <code>{</code> després de la condició i <code>}</code> on acaba el bloc. Hi ha dos <code>if</code>.',
          explica: 'El sagnat no canvia el que fa el codi: només les claus decideixen què és dins l\'<code>if</code>. Posant-les sempre, aquest error no pot passar.' }
      ] },

    /* 14 ----------------------------------------------------------------- */
    { id: 'a14', titol: 'El mode estricte', icona: '🛡️', xp: 70,
      resum: 'Activa "use strict" i descobreix l\'error d\'escriptura que feia fallar el càlcul.',
      intro: 'Sense mode estricte, assignar a una variable no declarada en crea una de nova sense avisar. Amb <code>"use strict";</code>, és un error.',
      passos: [
        { tipus: 'tria', opcions: ['Error en mode estricte', 'Permès igualment'],
          enunciat: 'Amb <code>"use strict";</code>, què passa amb cada línia?',
          elements: ['<code>totl = 5;</code> sense haver declarat <code>totl</code>', '<code>let total = 5;</code>', '<code>function f(a, a) { }</code>', '<code>const notes = []; notes.push(7);</code>', '<code>let let = 3;</code>'],
          ok: [0, 1, 0, 1, 0],
          pista: 'El mode estricte no canvia el codi correcte: només converteix descuits en errors.',
          explica: 'Assignar a una variable no declarada i repetir un paràmetre són errors en mode estricte. Declarar bé les variables i modificar un array, no.' },
        { tipus: 'custom', enunciat: 'Aquest programa hauria de mostrar <code>Total: 40</code>, però al navegador mostra <code>Total: 0</code>. Afegeix <code>"use strict";</code> a la <b>primera línia</b>, prem ▶ Executa per veure l\'error que ara apareix i corregeix-lo.',
          crea: LAB({
            html: pagina('Total', '  <h1>Total de punts</h1>\n  <p class="nota">Suma dels punts de les tres proves.</p>'),
            css: estils('#d35400'),
            inici: 'const PUNTS = [10, 20, 10];\nlet total = 0;\n\nfor (const punts of PUNTS) {\n  totl = total + punts;\n  total = totl;\n  totl = 0;\n}\ntotal = totl;\n\nconsole.log(`Total: ${total}`);\n',
            solucio: '"use strict";\n\nconst PUNTS = [10, 20, 10];\nlet total = 0;\n\nfor (const punts of PUNTS) {\n  total = total + punts;\n}\n\nconsole.log(`Total: ${total}`);\n',
            proves: [[]],
            no: [{ re: /\btotl\b/, msg: 'Encara hi ha la variable mal escrita totl.' }],
            cal: [{ re: /^\s*(["'])use strict\1\s*;/, brut: true, msg: 'la primera línia ha de ser "use strict";.' }] }),
          pista: 'Amb el mode estricte, l\'error diu <code>ReferenceError: totl is not defined</code>. Qui volia escriure <code>totl</code>? Simplifica el bucle a <code>total = total + punts;</code>.',
          explica: 'Sense mode estricte, l\'error d\'escriptura creava una variable global i el programa fallava en silenci. Amb <code>"use strict"</code>, el navegador et porta directament a la línia.' }
      ] },

    /* 15 ----------------------------------------------------------------- */
    { id: 'a15', titol: 'Llançar errors', icona: '🚨', xp: 80,
      resum: 'Fes que les funcions llancin un Error quan reben dades que no poden tractar.',
      intro: 'En lloc de retornar un valor inventat (<code>-1</code>, <code>0</code>, <code>NaN</code>), una funció que rep dades incorrectes ha de llançar un error amb <code>throw new Error("…")</code>.',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'Què fa <code>throw new Error("Nota fora de rang")</code> dins una funció?',
          ops: ['Atura la funció i llança l\'error enfora',
                'Mostra l\'error a la consola i la funció continua',
                'Retorna el text "Nota fora de rang" com a resultat',
                'Tanca la pàgina i mostra el missatge a l\'usuari'],
          pista: 'És semblant a un <code>return</code>, però amb un error.',
          explica: '<code>throw</code> acaba la funció immediatament i l\'error puja fins que algú el recull amb <code>catch</code>. Si ningú no el recull, el programa s\'atura.' },
        { tipus: 'custom', enunciat: 'Modifica les funcions perquè, en lloc de retornar <code>-1</code> o <code>NaN</code>, llancin un error: <code>dividir(a, b)</code> ha de llançar <code>No es pot dividir per 0</code> si <code>b</code> és 0, i <code>mitjana(notes)</code> ha de llançar <code>No hi ha cap nota</code> si l\'array és buit.',
          crea: LAB({
            html: pagina('Errors', '  <h1>Calculadora de notes</h1>\n  <p class="nota">Les funcions avisen quan reben dades impossibles.</p>'),
            css: estils('#8e44ad'),
            inici: 'function dividir(a, b) {\n  if (b === 0) {\n    return -1;\n  }\n  return a / b;\n}\n\nfunction mitjana(notes) {\n  let suma = 0;\n  for (const nota of notes) {\n    suma += nota;\n  }\n  return dividir(suma, notes.length);\n}\n\nconsole.log(mitjana([6, 8, 7]));\n',
            solucio: 'function dividir(a, b) {\n  if (b === 0) {\n    throw new Error("No es pot dividir per 0");\n  }\n  return a / b;\n}\n\nfunction mitjana(notes) {\n  if (notes.length === 0) {\n    throw new Error("No hi ha cap nota");\n  }\n  let suma = 0;\n  for (const nota of notes) {\n    suma += nota;\n  }\n  return dividir(suma, notes.length);\n}\n\nconsole.log(mitjana([6, 8, 7]));\n',
            proves: [[]],
            crides: [['dividir', [10, 4]], ['dividir', [5, 0]], ['dividir', [0, 5]], ['mitjana', [[4, 6]]], ['mitjana', [[]]]],
            cal: [{ re: /throw\s+new\s+Error\s*\(/, n: 2, msg: 'cada funció ha de llançar el seu error amb throw new Error(…).' }] }),
          pista: 'A <code>mitjana</code>, comprova <code>notes.length === 0</code> al principi i llança l\'error abans de dividir. El missatge ha de ser exactament el de l\'enunciat.',
          explica: 'Si <code>mitjana([])</code> no comprovés l\'array buit, l\'error que arribaria seria el de la divisió, que no explica bé què ha passat. Cada funció ha d\'avisar del seu problema.' }
      ] },

    /* 16 ----------------------------------------------------------------- */
    { id: 'a16', titol: 'try…catch', icona: '🧯', xp: 90,
      resum: 'Valida el que escriu l\'usuari amb una funció que llança errors i gestiona\'ls amb try…catch.',
      intro: 'El codi que pot fallar va dins <code>try</code>; si es llança un error, el programa salta al <code>catch</code>, que el rep en una variable.',
      passos: [
        { tipus: 'ordena', enunciat: 'Ordena què s\'executa en aquest codi: <code>try { a(); b(); } catch (e) { c(); } finally { d(); }</code>, si <code>a()</code> llança un error.',
          elements: ['<code>a()</code>, que llança l\'error', '<code>c()</code>, al catch', '<code>d()</code>, al finally'],
          ok: [0, 1, 2],
          pista: 'Després d\'un error, la resta del <code>try</code> no s\'executa.',
          explica: '<code>b()</code> no s\'executa mai: en llançar-se l\'error es salta directament al <code>catch</code>. El <code>finally</code> s\'executa sempre.' },
        { tipus: 'custom', enunciat: 'Declara <code>llegirNota(text)</code>, que rep el que retorna un <code>prompt</code> i retorna la nota com a número, o llança un error: <code>No has escrit cap nota</code> (si és <code>null</code> o buit), <code>«abc» no és un número</code> (amb el text escrit) o <code>La nota ha de ser de 0 a 10</code>. Després, dins un <code>try</code>, demana la nota i mostra un <b>avís</b> amb <code>Nota correcta: 7.5</code>; al <code>catch</code>, mostra un <b>avís</b> amb el missatge de l\'error.',
          crea: LAB({
            html: pagina('Nota', '  <h1>Introdueix la nota</h1>\n  <p class="nota">De 0 a 10, amb decimals amb punt.</p>'),
            css: estils('#16a085'),
            inici: '',
            solucio: 'function llegirNota(text) {\n  if (text === null || text === "") {\n    throw new Error("No has escrit cap nota");\n  }\n  const nota = Number(text);\n  if (Number.isNaN(nota)) {\n    throw new Error(`«${text}» no és un número`);\n  }\n  if (nota < 0 || nota > 10) {\n    throw new Error("La nota ha de ser de 0 a 10");\n  }\n  return nota;\n}\n\ntry {\n  const nota = llegirNota(prompt("Quina nota has tret?"));\n  alert(`Nota correcta: ${nota}`);\n} catch (error) {\n  alert(error.message);\n}\n',
            proves: [['7.5'], [''], [null], ['abc'], ['11'], ['-2'], ['0']],
            crides: [['llegirNota', ['8']], ['llegirNota', ['']], ['llegirNota', [null]], ['llegirNota', ['set']], ['llegirNota', ['10.5']], ['llegirNota', ['10']]],
            cal: [{ re: /\btry\s*\{/, msg: 'has de fer servir un bloc try.' }, { re: /\bcatch\s*\(/, msg: 'has de recollir l\'error amb catch.' }, { re: /\.message\b/, msg: 'al catch, mostra error.message.' }] }),
          pista: 'Tres <code>if</code> amb <code>throw</code> i un <code>return</code> al final. Al <code>catch (error)</code>, el text és a <code>error.message</code>.',
          explica: 'La funció s\'encarrega de decidir si la dada és bona, i el programa principal, de què fer quan no ho és. Cada peça té una sola feina.' }
      ] },

    /* 17 ----------------------------------------------------------------- */
    { id: 'a17', titol: 'No t\'empassis els errors', icona: '🤐', xp: 80,
      resum: 'Arregla un catch buit que amaga els errors i informa de cada dada incorrecta.',
      intro: 'Un <code>catch</code> buit fa que el programa no falli, però amaga què ha passat. Com a mínim, s\'ha d\'informar de l\'error.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Què passa si un programa té <code>catch (error) { }</code> i es produeix un error?',
          ops: ['Continua sense avisar de res',
                'El navegador mostra l\'error igualment a la consola',
                'L\'error es torna a llançar al final del programa',
                'El programa s\'atura i mostra un avís a l\'usuari'],
          pista: 'Un bloc buit no fa res.',
          explica: 'L\'error queda recollit i el bloc buit no en fa res: el programa continua com si res, potser amb dades equivocades.' },
        { tipus: 'custom', enunciat: 'El programa suma les notes vàlides de la llista, però descarta les incorrectes sense dir res. Omple el <code>catch</code> perquè mostri, amb <code>console.error</code>, el missatge de cada error. La resta del programa no ha de canviar.',
          crea: LAB({
            html: pagina('Importar notes', '  <h1>Importar notes</h1>\n  <p class="nota">Notes copiades d\'un full de càlcul. Algunes tenen errors.</p>'),
            css: estils('#34495e'),
            inici: 'function convertirNota(text) {\n  const nota = Number(text);\n  if (text === "" || Number.isNaN(nota)) {\n    throw new Error(`«${text}» no és una nota`);\n  }\n  return nota;\n}\n\nconst TEXTOS = ["7", "8,5", "6", "", "nou", "9"];\nlet suma = 0;\nlet valides = 0;\n\nfor (const text of TEXTOS) {\n  try {\n    suma += convertirNota(text);\n    valides++;\n  } catch (error) {\n  }\n}\n\nconsole.log(`Notes vàlides: ${valides}, mitjana: ${suma / valides}`);\n',
            solucio: 'function convertirNota(text) {\n  const nota = Number(text);\n  if (text === "" || Number.isNaN(nota)) {\n    throw new Error(`«${text}» no és una nota`);\n  }\n  return nota;\n}\n\nconst TEXTOS = ["7", "8,5", "6", "", "nou", "9"];\nlet suma = 0;\nlet valides = 0;\n\nfor (const text of TEXTOS) {\n  try {\n    suma += convertirNota(text);\n    valides++;\n  } catch (error) {\n    console.error(error.message);\n  }\n}\n\nconsole.log(`Notes vàlides: ${valides}, mitjana: ${suma / valides}`);\n',
            proves: [[]],
            no: [{ re: /catch\s*\(\s*\w+\s*\)\s*\{\s*\}/, msg: 'El catch encara és buit.' }],
            cal: [{ re: /console\.error\s*\(/, msg: 'al catch, mostra l\'error amb console.error.' }] }),
          pista: 'Dins el <code>catch</code>, <code>console.error(error.message);</code>.',
          explica: 'Ara qui fa servir el programa veu quines notes s\'han descartat (<samp>«8,5» no és una nota</samp>, amb coma) i les pot corregir. A la consola del navegador, <code>console.error</code> surt en vermell.' }
      ] },

    /* 18 ----------------------------------------------------------------- */
    { id: 'a18', titol: 'Depura amb la consola', icona: '🐛', xp: 80,
      resum: 'Fes servir la consola per trobar i corregir dos errors en una funció que no dona el resultat esperat.',
      intro: 'Quan no hi ha cap error però el resultat és equivocat, cal mirar què valen les variables. <code>console.log</code> amb etiquetes i <code>console.table</code> hi ajuden.',
      passos: [
        { tipus: 'match', enunciat: 'Per a què serveix cada eina?',
          elements: ['<code>console.log("suma:", suma)</code>', '<code>console.table(notes)</code>', '<code>console.error("…")</code>', '<code>debugger;</code>', 'Un punt d\'aturada a la pestanya Fonts'],
          opcions: ['Veure el valor d\'una variable amb una etiqueta', 'Veure un array o una matriu com una taula', 'Mostrar un missatge d\'error en vermell', 'Aturar el programa en aquella línia del codi', 'Aturar el programa sense modificar el codi'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Repassa l\'apartat 6.14.',
          explica: 'Amb el programa aturat (amb <code>debugger</code> o amb un punt d\'aturada) es pot avançar línia a línia i veure com canvien les variables.' },
        { tipus: 'custom', enunciat: 'La funció <code>mitjanaAprovats(notes)</code> hauria de retornar la mitjana de les notes de 5 o més, però no ho fa. Afegeix <code>console.log</code> dins el bucle per veure què passa, troba els <b>dos errors</b> i corregeix-los. Quan funcioni, treu els <code>console.log</code> de depuració: només ha de quedar el del programa.',
          crea: LAB({
            html: pagina('Depurar', '  <h1>Mitjana dels aprovats</h1>\n  <p class="nota">Només compten les notes de 5 o més.</p>'),
            css: estils('#c0392b'),
            inici: 'function mitjanaAprovats(notes) {\n  let aprovats = 0;\n  for (let i = 0; i <= notes.length; i++) {\n    let suma = 0;\n    if (notes[i] >= 5) {\n      suma += notes[i];\n      aprovats++;\n    }\n  }\n  return suma / aprovats;\n}\n\nconsole.log(`Mitjana dels aprovats: ${mitjanaAprovats([7, 3, 9, 5, 4])}`);\n',
            solucio: 'function mitjanaAprovats(notes) {\n  let aprovats = 0;\n  let suma = 0;\n  for (let i = 0; i < notes.length; i++) {\n    if (notes[i] >= 5) {\n      suma += notes[i];\n      aprovats++;\n    }\n  }\n  return suma / aprovats;\n}\n\nconsole.log(`Mitjana dels aprovats: ${mitjanaAprovats([7, 3, 9, 5, 4])}`);\n',
            proves: [[]],
            crides: [['mitjanaAprovats', [[6, 8]], true], ['mitjanaAprovats', [[10, 2, 5]], true], ['mitjanaAprovats', [[5]], true]],
            cal: [{ re: /console\.log\s*\(/, max: 1, msg: 'treu els console.log de depuració: només ha de quedar el del programa.' }] }),
          pista: 'Mira on es declara <code>suma</code> (i on en fa falta el valor) i quantes voltes fa el bucle. Amb <code>console.log("i:", i, "nota:", notes[i])</code> dins el bucle, veuràs una volta de més.',
          explica: 'Els errors eren <code>suma</code> declarada dins el bucle (es tornava a posar a 0 a cada volta i, a més, fora no existia) i <code>&lt;=</code> en lloc de <code>&lt;</code>, que feia una volta amb <code>undefined</code>.' }
      ] },

    /* 19 ----------------------------------------------------------------- */
    { id: 'a19', titol: 'Llegeix l\'error', icona: '🔎', xp: 80,
      resum: 'Interpreta els missatges d\'error de la consola i corregeix tres errors d\'execució.',
      intro: 'Un missatge d\'error diu el tipus, la causa i la línia. Llegir-lo sencer és el primer pas per corregir-lo.',
      passos: [
        { tipus: 'match', enunciat: 'Quina és la causa més probable de cada error?',
          elements: ['<code>ReferenceError: notaFinal is not defined</code>', '<code>TypeError: total is not a function</code>', '<code>TypeError: Cannot read properties of undefined (reading \'length\')</code>', '<code>TypeError: Assignment to constant variable.</code>', '<code>SyntaxError: Unexpected token \'}\'</code>'],
          opcions: ['Una variable mal escrita o no declarada', 'Es crida amb () una cosa que no és una funció', 'Es fa .length d\'un valor que és undefined', 'S\'intenta canviar el valor d\'una const', 'Hi ha una clau que sobra o que no s\'ha obert'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Repassa la taula de l\'apartat 6.14.',
          explica: 'Cada tipus d\'error apunta a una família de causes. La línia que indica la consola diu on buscar.' },
        { tipus: 'custom', enunciat: 'Aquest programa té tres errors que l\'aturen. Prem ▶ Executa, llegeix cada error, corregeix-lo i torna a executar fins que mostri <code>Aina: 3 notes, total 21</code>, <code>Biel: 2 notes, total 9</code> i <code>Grup: 30 punts</code>.',
          crea: LAB({
            html: pagina('Errors', '  <h1>Resum de notes</h1>\n  <p class="nota">Nombre de notes i total de cada alumne.</p>'),
            css: estils('#c2185b'),
            inici: 'const NOMS = ["Aina", "Biel"];\nconst NOTES = [[7, 8, 6], [5, 4]];\n\nfunction total(notes) {\n  let suma = 0;\n  for (const nota of notes) {\n    suma += nota;\n  }\n  return suma;\n}\n\nconst punts = 0;\nfor (let i = 0; i <= NOMS.length; i++) {\n  const total = total(NOTES[i]);\n  console.log(`${NOMS[i]}: ${NOTES[i].length} notes, total ${total}`);\n  punts += total;\n}\nconsole.log(`Grup: ${punts} punts`);\n',
            solucio: 'const NOMS = ["Aina", "Biel"];\nconst NOTES = [[7, 8, 6], [5, 4]];\n\nfunction total(notes) {\n  let suma = 0;\n  for (const nota of notes) {\n    suma += nota;\n  }\n  return suma;\n}\n\nlet punts = 0;\nfor (let i = 0; i < NOMS.length; i++) {\n  const totalAlumne = total(NOTES[i]);\n  console.log(`${NOMS[i]}: ${NOTES[i].length} notes, total ${totalAlumne}`);\n  punts += totalAlumne;\n}\nconsole.log(`Grup: ${punts} punts`);\n',
            proves: [[]],
            crides: [['total', [[1, 2, 3]]]] }),
          pista: 'El primer error és del tipus «Cannot access \'total\' before initialization»: una variable del bucle té el mateix nom que la funció. Després vindran una volta de més i una constant que canvia.',
          explica: 'Tres errors clàssics: una variable que tapa la funció amb el mateix nom, un <code>&lt;=</code> que fa una volta de més (i <code>NOTES[2]</code> és <code>undefined</code>) i un acumulador declarat amb <code>const</code>.' }
      ] },

    /* 20 ----------------------------------------------------------------- */
    { id: 'a20', titol: 'Repte: el programa antic', icona: '🏆', xp: 130,
      resum: 'Aplica totes les bones pràctiques a l\'exemple dels nombres primers del material antic.',
      intro: 'Darrer repte: el programa dels nombres primers del principi de l\'apartat, tal com era. Funciona, però té gairebé tots els problemes que hem vist. Prem ▶ Executa per veure\'l funcionar.',
      passos: [
        { tipus: 'tria', opcions: ['S\'ha de millorar', 'Està bé així'],
          enunciat: 'Quines d\'aquestes coses del programa antic s\'han de millorar?',
          elements: ['Escriu els resultats amb <code>document.write</code>', 'Compara amb <code>==</code> i <code>!=</code>', '<code>calculaSiPrimer</code> retorna 0 o el número', 'Fa servir <code>Number</code> per convertir el que retorna <code>prompt</code>', 'No comprova si l\'usuari ha escrit un número', 'La funció mostra missatges de depuració'],
          ok: [0, 0, 0, 1, 0, 0],
          pista: 'Només una de les coses és correcta.',
          explica: 'Convertir amb <code>Number</code> és correcte. Tota la resta es pot millorar, i és el que faràs ara.' },
        { tipus: 'custom', enunciat: 'Reescriu el programa aplicant les bones pràctiques: <code>"use strict";</code> a la primera línia; <code>esPrimer(n)</code> que retorna un booleà; <code>primersMenorsQue(limit)</code> que retorna un array; <code>llegirEnterPositiu(text)</code> que retorna el número o llança l\'error <code>Cal escriure un número enter positiu</code>; i <code>iniciar()</code>, que amb <code>try…catch</code> demana el número i mostra per la <b>consola</b> <code>Primers menors que 20: 2, 3, 5, 7, 11, 13, 17, 19</code> o, si hi ha un error, un <b>avís</b> amb el missatge. Sense <code>document.write</code> ni <code>==</code>, i amb una sola crida, <code>iniciar();</code>, fora de les funcions.',
          crea: LAB({
            docWrite: true,
            html: pagina('Primers', '  <h1>Nombres primers</h1>', true),
            css: estils('#27ae60'),
            inici: 'function calculaSiPrimer(n){\n  for (let i = 2; i<= n -1; i++){\n    console.log(" i = ", i );\n    if (n%i==0){\n      console.log(n ,"no és primer");\n      return 0;\n    }\n  }\n  return n;\n}\n\nlet num = Number(prompt(\'escriu un número\'  ));\ndocument.write("Números anteriors a ", num," que són primers ");\nfor (let j = 2; j<= num - 1; j++){\n  if (calculaSiPrimer(j)!=0){\n    document.write("<p>");\n    document.write("El ",j," és primer");\n  }\n}\n',
            solucio: '"use strict";\n\nfunction esPrimer(n) {\n  if (n < 2) {\n    return false;\n  }\n  for (let divisor = 2; divisor < n; divisor++) {\n    if (n % divisor === 0) {\n      return false;\n    }\n  }\n  return true;\n}\n\nfunction primersMenorsQue(limit) {\n  const primers = [];\n  for (let n = 2; n < limit; n++) {\n    if (esPrimer(n)) {\n      primers.push(n);\n    }\n  }\n  return primers;\n}\n\nfunction llegirEnterPositiu(text) {\n  const num = Number(text);\n  if (text === null || text === "" || !Number.isInteger(num) || num < 1) {\n    throw new Error("Cal escriure un número enter positiu");\n  }\n  return num;\n}\n\nfunction iniciar() {\n  try {\n    const limit = llegirEnterPositiu(prompt("Escriu un número"));\n    console.log(`Primers menors que ${limit}: ${primersMenorsQue(limit).join(", ")}`);\n  } catch (error) {\n    alert(error.message);\n  }\n}\n\niniciar();\n',
            proves: [['20'], ['3'], ['2'], ['abc'], [''], [null], ['-3'], ['7.5']],
            crides: [['esPrimer', [1]], ['esPrimer', [2]], ['esPrimer', [21]], ['esPrimer', [23]], ['primersMenorsQue', [10]], ['primersMenorsQue', [2]], ['llegirEnterPositiu', ['12']], ['llegirEnterPositiu', ['0']], ['llegirEnterPositiu', ['4.5']], ['llegirEnterPositiu', [null]]],
            no: [NO_IGUAL, { re: /document\s*\.\s*write/, msg: 'Encara hi ha algun document.write.' }, { re: /calculaSiPrimer/, msg: 'Encara queda la funció antiga calculaSiPrimer.' }, { re: /^(let|const)\s+[a-z]/m, msg: 'Encara hi ha variables fora de les funcions: posa el programa dins d\'iniciar().' }],
            cal: [{ re: /^\s*(["'])use strict\1\s*;/, brut: true, msg: 'la primera línia ha de ser "use strict";.' },
                  { re: /^iniciar\s*\(\s*\)\s*;/m, msg: 'fora de les funcions hi ha d\'haver la crida iniciar();.' },
                  { re: /\btry\s*\{[\s\S]*\bcatch\s*\(/, msg: 'iniciar ha de fer servir try…catch.' },
                  { re: /throw\s+new\s+Error/, msg: 'llegirEnterPositiu ha de llançar un Error.' }] }),
          pista: 'Pots aprofitar el codi de l\'apartat 6.15 com a guia, però escriu-lo tu. Per saber si un número és enter, <code>Number.isInteger(num)</code>.',
          explica: 'El programa fa el mateix que el del material antic, però ara cada funció s\'entén i es pot provar per separat, l\'usuari rep un missatge clar quan s\'equivoca i no depèn de <code>document.write</code>.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Bon començament', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '10', nom: 'A mig camí', desc: 'Completa 10 activitats', p: s => [s.n, 10] },
    { id: 'totes', ab: '20', nom: 'Codi net', desc: 'Completa les 20 activitats', p: s => [s.n, 20] },
    { id: 'organitzacio', ab: '🧭', nom: 'Cada cosa al seu lloc', desc: 'Les activitats 1, 2 i 3 (on va el codi) sense cap errada', p: s => [['a1', 'a2', 'a3'].filter(x => s.perfecta(x)).length, 3] },
    { id: 'llegible', ab: '🏷️', nom: 'Es llegeix sol', desc: 'Completa les activitats 4 a 13 (codi llegible)', p: s => [['a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'a10', 'a11', 'a12', 'a13'].filter(x => s.fet(x)).length, 10] },
    { id: 'estricte', ab: '🛡️', nom: 'Mode estricte', desc: 'L\'activitat 14 sense cap errada', p: s => [s.perfecta('a14') ? 1 : 0, 1] },
    { id: 'errors', ab: '🧯', nom: 'Errors sota control', desc: 'Les activitats 15, 16 i 17 (errors) sense cap errada', p: s => [['a15', 'a16', 'a17'].filter(x => s.perfecta(x)).length, 3] },
    { id: 'depurador', ab: '🐛', nom: 'Caçador/a d\'errors', desc: 'Completa les activitats 18 i 19 (depurar)', p: s => [['a18', 'a19'].filter(x => s.fet(x)).length, 2] },
    { id: 'repte', ab: '🏆', nom: 'Programa renovat', desc: 'El repte final sense cap errada', p: s => [s.perfecta('a20') ? 1 : 0, 1] },
    { id: 'net', ab: '🧼', nom: 'Sense taques', desc: '10 activitats sense cap errada', p: s => [s.perfectes, 10] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 20 activitats sense cap errada', p: s => [s.perfectes, 20] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'lm3-bones', titol: 'JavaScript · Activitats 6 · Bones pràctiques', nom: 'Activitats 6 · Bones pràctiques',
    subtitol: 'Vint activitats per practicar l\'apartat 6: en moltes has de millorar un codi que ja funciona, sense canviar el que fa.',
    tema: 'Llenguatge de marques · Tema 3 · JavaScript', curs: ['lm3', 'activitats', 'bones'], A, INSIGNIES, XP_INSIGNIA };
})();
