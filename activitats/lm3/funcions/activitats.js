/* Llenguatge de marques · Tema 3 (JavaScript) · Activitats 3 · Funcions
 * Quinze activitats sobre l'apartat 3: pas d'escalfament i laboratori (../jslab.js). El laboratori, a més de comparar
 * el que mostra el programa, crida directament les funcions de l'alumne amb molts arguments (crides) i compara el que
 * retornen amb la solució.
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const LAB = o => (el, H, ctx) => self.JSLAB(o)(el, H, ctx);

  const pagina = (titol, cos) => '<!DOCTYPE html>\n<html lang="ca">\n<head>\n  <meta charset="utf-8">\n  <title>' + titol + '</title>\n  <link rel="stylesheet" href="css/estils.css">\n</head>\n<body>\n' + cos + '\n  <script src="js/script.js"></script>\n</body>\n</html>';
  const estils = (color, extra) => 'body {\n  font-family: Arial, Helvetica, sans-serif;\n  background-color: #f4f6fb;\n  color: #1d2433;\n  max-width: 640px;\n  margin: 30px auto;\n  padding: 0 20px;\n}\n\nh1 {\n  color: ' + color + ';\n  border-bottom: 3px solid ' + color + ';\n  padding-bottom: 6px;\n}\n\n.nota {\n  background-color: #ffffff;\n  border-left: 5px solid ' + color + ';\n  padding: 10px 14px;\n}' + (extra ? '\n\n' + extra : '');

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'La primera funció', icona: '👋', xp: 60,
      resum: 'Declara funcions sense paràmetres i crida-les diverses vegades.',
      intro: 'Una funció s\'escriu una vegada i es fa servir tantes vegades com calgui. Declarar-la no l\'executa: l\'has de cridar.',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'Quina d\'aquestes és una declaració de funció correcta?',
          ops: ['<code>function saludar() { … }</code>', '<code>function saludar { … }</code>', '<code>saludar() function { … }</code>', '<code>func saludar() { … }</code>'],
          pista: 'La paraula clau, el nom, els parèntesis (encara que siguin buits) i el cos entre claus.',
          explica: 'Primer <code>function</code>, després el nom i els parèntesis, que són obligatoris encara que no hi hagi paràmetres.' },
        { tipus: 'custom', enunciat: 'Declara la funció <code>mostrarBenvinguda</code>, que mostra un <b>avís</b> amb <code>Benvinguts a DAW!</code>, i la funció <code>mostrarFi</code>, que mostra per la <b>consola</b> <code>Fi de la presentació</code>. Després, crida <code>mostrarBenvinguda</code> <b>dues</b> vegades i <code>mostrarFi</code> una vegada.',
          crea: LAB({
            html: pagina('Presentació', '  <h1>Presentació del curs</h1>\n  <p class="nota">Primer dia de classe de Llenguatge de marques.</p>'),
            css: estils('#2f4ea3'),
            inici: '// Declara les funcions\n\n// Crida-les\n',
            solucio: '// Declara les funcions\nfunction mostrarBenvinguda() {\n  alert("Benvinguts a DAW!");\n}\n\nfunction mostrarFi() {\n  console.log("Fi de la presentació");\n}\n\n// Crida-les\nmostrarBenvinguda();\nmostrarBenvinguda();\nmostrarFi();\n',
            proves: [[]],
            crides: [['mostrarBenvinguda', []], ['mostrarFi', []]],
            cal: [{ re: /function\s+mostrarBenvinguda\s*\(\s*\)/, msg: 'has de declarar mostrarBenvinguda amb function.' }] }),
          pista: 'Cada funció és <code>function nom() { … }</code>. Per cridar-la, <code>nom();</code>: els parèntesis són imprescindibles.',
          explica: 'El text de l\'avís només s\'escriu una vegada, dins la funció, encara que surti dues vegades. Si s\'ha de canviar, es canvia en un sol lloc.' }
      ] },

    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'Paràmetres', icona: '🎁', xp: 60,
      resum: 'Passa dades a una funció amb paràmetres.',
      intro: 'Els paràmetres permeten que una mateixa funció treballi amb dades diferents a cada crida.',
      passos: [
        { tipus: 'match', enunciat: 'Amb <code>function saludar(nom) { … }</code> i la crida <code>saludar("Aina")</code>, què és cada cosa?',
          elements: ['<code>nom</code>', '<code>"Aina"</code>', 'El valor de <code>nom</code> si es crida <code>saludar()</code>', 'Un segon argument a <code>saludar("Aina", 7)</code>'],
          opcions: ['Un paràmetre', 'Un argument', 'undefined', 'S\'ignora'],
          ok: [0, 1, 2, 3],
          pista: 'El paràmetre és a la declaració; l\'argument, a la crida.',
          explica: 'Els arguments es copien als paràmetres en ordre. Si en falten, els paràmetres queden <code>undefined</code>; si en sobren, s\'ignoren.' },
        { tipus: 'custom', enunciat: 'Declara la funció <code>saludar(nom, curs)</code>, que mostra per la <b>consola</b> <code>Hola, Aina! Benvinguda a 1r DAW.</code> amb el nom i el curs rebuts. Crida-la amb <code>"Aina"</code> i <code>"1r DAW"</code>, i després amb <code>"Biel"</code> i <code>"2n DAW"</code>.',
          crea: LAB({
            html: pagina('Benvinguda', '  <h1>Benvinguda</h1>\n  <p class="nota">Cada alumne rep un missatge amb el seu nom i el seu curs.</p>'),
            css: estils('#1e8a5a'),
            inici: '',
            solucio: 'function saludar(nom, curs) {\n  console.log("Hola, " + nom + "! Benvinguda a " + curs + ".");\n}\n\nsaludar("Aina", "1r DAW");\nsaludar("Biel", "2n DAW");\n',
            proves: [[]],
            crides: [['saludar', ['Pau', '1r DAM']], ['saludar', ['Xisca', '2n ASIX']]],
            cal: [{ re: /function\s+saludar\s*\(\s*nom\s*,\s*curs\s*\)/, msg: 'la funció s\'ha de declarar com saludar(nom, curs).' }] }),
          pista: 'Dins la funció, <code>nom</code> i <code>curs</code> són com variables. Vigila els espais i el punt final del missatge.',
          explica: 'La mateixa funció produeix missatges diferents segons els arguments. El laboratori també l\'ha cridada amb altres noms per comprovar que no deixa res escrit a mà.' }
      ] },

    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'Retornar un resultat', icona: '🔙', xp: 70,
      resum: 'Fes una funció que calcula i retorna un valor, i mostra\'l des de fora.',
      intro: 'Les funcions que calculen no mostren res: <b>retornen</b> el resultat amb <code>return</code>, i qui les crida decideix què en fa.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Què retorna una funció que no té cap <code>return</code>?',
          ops: ['<code>undefined</code>', '<code>null</code>', 'L\'últim valor que ha calculat', 'Un error en cridar-la'],
          pista: 'Recorda l\'apartat 3.6.',
          explica: 'Sense <code>return</code>, o amb un <code>return;</code> buit, una funció retorna <code>undefined</code>.' },
        { tipus: 'custom', enunciat: 'Declara la funció <code>calcularMitjana(a, b, c)</code>, que <b>retorna</b> la mitjana de les tres notes (sense mostrar res). Després, demana tres notes amb <code>prompt</code> i mostra un <b>avís</b> amb <code>La mitjana és 7</code>, fent servir la funció.',
          crea: LAB({
            html: pagina('Mitjana', '  <h1>Mitjana de tres notes</h1>\n  <p class="nota">Introdueix les notes dels tres trimestres.</p>'),
            css: estils('#d35400'),
            inici: '',
            solucio: 'function calcularMitjana(a, b, c) {\n  return (a + b + c) / 3;\n}\n\nlet nota1 = Number(prompt("Nota del primer trimestre:"));\nlet nota2 = Number(prompt("Nota del segon trimestre:"));\nlet nota3 = Number(prompt("Nota del tercer trimestre:"));\n\nalert(`La mitjana és ${calcularMitjana(nota1, nota2, nota3)}`);\n',
            proves: [['6', '7', '8'], ['5', '5', '6.5'], ['10', '10', '10']],
            crides: [['calcularMitjana', [6, 7, 8]], ['calcularMitjana', [0, 0, 0]], ['calcularMitjana', [10, 9, 8.5]], ['calcularMitjana', [4, 5, 3]]],
            cal: [{ re: /\breturn\b/, msg: 'la funció ha de retornar la mitjana amb return.' }] }),
          pista: 'Dins la funció, només <code>return (a + b + c) / 3;</code>. Els <code>prompt</code> i l\'<code>alert</code> van fora, i no oblidis <code>Number</code>.',
          explica: 'Com que la funció només calcula, es pot fer servir en qualsevol altre lloc: per mostrar la mitjana, per comparar-la amb 5 o per guardar-la en un array.' }
      ] },

    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'Locals i externes', icona: '🌍', xp: 70,
      resum: 'Descobreix per què un comptador no compta i arregla-ho.',
      intro: 'Les variables declarades dins una funció són locals: es creen a cada crida i tapen les de fora amb el mateix nom.',
      passos: [
        { tipus: 'tria', opcions: ['Cert', 'Fals'],
          enunciat: 'Amb <code>let a = 1; function f() { let b = 2; a = 3; } f();</code>, què és cert?',
          elements: ['Després de <code>f()</code>, <code>a</code> val 3', '<code>b</code> es pot fer servir fora de <code>f</code>', 'Cada crida a <code>f</code> crea una <code>b</code> nova', 'Si dins <code>f</code> hi hagués <code>let a = 3;</code>, la <code>a</code> de fora valdria 3', '<code>f</code> pot llegir la variable <code>a</code>'],
          ok: [0, 1, 0, 1, 0],
          pista: 'Una funció pot llegir i canviar les variables de fora, llevat que en declari una de local amb el mateix nom.',
          explica: '<code>a = 3</code> (sense <code>let</code>) canvia la variable externa. <code>b</code> és local. Si la funció declarés <code>let a</code>, seria una variable nova que taparia la de fora.' },
        { tipus: 'custom', enunciat: 'La funció <code>registrarVisita</code> hauria de comptar les visites a la tutoria, però sempre diu <code>visita número 1</code> i el total final és 0. Arregla-la perquè mostri <code>1</code>, <code>2</code> i <code>3</code> i el total sigui <code>3</code>. No canviïs el programa de sota.',
          crea: LAB({
            html: pagina('Tutoria', '  <h1>Registre de la tutoria</h1>\n  <p class="nota">Cada alumne que ve a la tutoria queda apuntat amb un número.</p>'),
            css: estils('#8e44ad'),
            inici: 'let visites = 0;\n\nfunction registrarVisita(nom) {\n  let visites = 0;\n  visites++;\n  console.log(`${nom} és la visita número ${visites}`);\n}\n\nregistrarVisita("Aina");\nregistrarVisita("Biel");\nregistrarVisita("Carla");\nconsole.log(`Total de visites: ${visites}`);\n',
            solucio: 'let visites = 0;\n\nfunction registrarVisita(nom) {\n  visites++;\n  console.log(`${nom} és la visita número ${visites}`);\n}\n\nregistrarVisita("Aina");\nregistrarVisita("Biel");\nregistrarVisita("Carla");\nconsole.log(`Total de visites: ${visites}`);\n',
            proves: [[]],
            crides: [['registrarVisita', ['Dani']], ['registrarVisita', ['Eva']]] }),
          pista: 'Dins la funció hi ha una segona variable <code>visites</code>. Quina de les dues s\'incrementa?',
          explica: 'El <code>let visites = 0</code> de dins creava una variable local nova a cada crida, que tapava la de fora. Sense aquesta línia, la funció fa servir la variable externa, que conserva el valor entre crides.' }
      ] },

    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'Valors per defecte', icona: '🧩', xp: 70,
      resum: 'Dona valors per defecte als paràmetres i descobreix quan s\'apliquen.',
      intro: 'Un paràmetre amb <code>= valor</code> pren aquest valor quan l\'argument no es passa o és <code>undefined</code>.',
      passos: [
        { tipus: 'tria', opcions: ['S\'aplica el valor per defecte', 'No s\'aplica'],
          enunciat: 'Amb <code>function crearEtiqueta(nom, curs = "1r DAW") { … }</code>, en quines crides <code>curs</code> val <code>"1r DAW"</code>?',
          elements: ['<code>crearEtiqueta("Aina")</code>', '<code>crearEtiqueta("Aina", undefined)</code>', '<code>crearEtiqueta("Aina", null)</code>', '<code>crearEtiqueta("Aina", "")</code>', '<code>crearEtiqueta("Aina", "2n DAW")</code>'],
          ok: [0, 0, 1, 1, 1],
          pista: 'Només compten com a «no passat» l\'argument que falta i <code>undefined</code>.',
          explica: '<code>null</code> i el text buit són valors que s\'han passat a propòsit: el valor per defecte no s\'aplica.' },
        { tipus: 'custom', enunciat: 'Declara la funció <code>crearFitxa(nom, curs, grup)</code>, que <b>retorna</b> un text com <code>Aina · 1r DAW A</code>. Si no es passa el curs, ha de ser <code>1r DAW</code>, i si no es passa el grup, <code>A</code>: fes-ho amb <b>valors per defecte</b> a la declaració. Mostra per la <b>consola</b> el resultat de <code>crearFitxa("Aina")</code> i de <code>crearFitxa("Biel", "2n DAW", "B")</code>.',
          crea: LAB({
            html: pagina('Fitxes', '  <h1>Fitxes de l\'alumnat</h1>\n  <p class="nota">Si no es diu res, l\'alumne és de 1r DAW, grup A.</p>'),
            css: estils('#16a085'),
            inici: '',
            solucio: 'function crearFitxa(nom, curs = "1r DAW", grup = "A") {\n  return `${nom} · ${curs} ${grup}`;\n}\n\nconsole.log(crearFitxa("Aina"));\nconsole.log(crearFitxa("Biel", "2n DAW", "B"));\n',
            proves: [[]],
            crides: [['crearFitxa', ['Carla']], ['crearFitxa', ['Dani', '2n DAW']], ['crearFitxa', ['Eva', '1r DAM', 'C']], ['crearFitxa', ['Fèlix', undefined, 'B']], ['crearFitxa', ['Gina', null]]],
            cal: [{ re: /curs\s*=\s*["'`]1r DAW["'`]/, brut: true, msg: 'el curs ha de tenir el valor per defecte "1r DAW" a la declaració.' },
                  { re: /grup\s*=\s*["'`]A["'`]/, brut: true, msg: 'el grup ha de tenir el valor per defecte "A" a la declaració.' }] }),
          pista: 'Declaració: <code>function crearFitxa(nom, curs = "1r DAW", grup = "A")</code>. El punt volat (·) el pots copiar de l\'enunciat.',
          explica: 'Fixa\'t en la crida amb <code>null</code> que ha fet el laboratori: surt <samp>Gina · null A</samp>, perquè <code>null</code> no activa el valor per defecte.' }
      ] },

    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'Diversos return', icona: '🎓', xp: 80,
      resum: 'Fes servir diversos return perquè cada cas acabi la funció, sense else.',
      intro: 'Com que <code>return</code> acaba la funció, cada condició pot retornar el seu resultat i no calen els <code>else</code>.',
      passos: [
        { tipus: 'choice', pos: 0, enunciat: 'Aquestes dues funcions, fan el mateix?<br><code>function f(n) { if (n &gt; 5) { return "gran"; } else { return "petit"; } }</code><br><code>function g(n) { if (n &gt; 5) { return "gran"; } return "petit"; }</code>',
          ops: ['Sí: el return ja acaba la funció',
                'No: g sempre retorna "petit"',
                'No: g retorna "gran" i després "petit"',
                'No: sense else, g dona un error'],
          pista: 'Què passa quan s\'executa el primer <code>return</code>?',
          explica: 'Si <code>n &gt; 5</code>, el primer <code>return</code> acaba la funció i la resta no s\'executa. Per tant, l\'<code>else</code> no és necessari.' },
        { tipus: 'custom', enunciat: 'Declara la funció <code>qualificacio(nota)</code>, que <b>retorna</b> <code>NO VÀLIDA</code> si la nota no és un número o és fora de 0–10, i si no, <code>INSUFICIENT</code> (menys de 5), <code>SUFICIENT</code> (menys de 6), <code>BÉ</code> (menys de 7), <code>NOTABLE</code> (menys de 9) o <code>EXCEL·LENT</code>. Fes-ho <b>sense cap else</b>, amb un <code>return</code> per cas. Després, demana una nota i mostra un <b>avís</b> amb <code>Qualificació: NOTABLE</code>.',
          crea: LAB({
            html: pagina('Qualificació', '  <h1>Qualificació</h1>\n  <p class="nota">De 0 a 10, amb decimals amb punt.</p>'),
            css: estils('#27ae60'),
            inici: '',
            solucio: 'function qualificacio(nota) {\n  if (Number.isNaN(nota) || nota < 0 || nota > 10) {\n    return "NO VÀLIDA";\n  }\n  if (nota < 5) {\n    return "INSUFICIENT";\n  }\n  if (nota < 6) {\n    return "SUFICIENT";\n  }\n  if (nota < 7) {\n    return "BÉ";\n  }\n  if (nota < 9) {\n    return "NOTABLE";\n  }\n  return "EXCEL·LENT";\n}\n\nlet nota = Number(prompt("Quina nota has tret?"));\nalert(`Qualificació: ${qualificacio(nota)}`);\n',
            proves: [['7.5'], ['abc'], ['3']],
            crides: [['qualificacio', [NaN]], ['qualificacio', [-1]], ['qualificacio', [10.5]], ['qualificacio', [0]], ['qualificacio', [4.99]], ['qualificacio', [5]], ['qualificacio', [5.99]], ['qualificacio', [6]], ['qualificacio', [7]], ['qualificacio', [8.99]], ['qualificacio', [9]], ['qualificacio', [10]]],
            no: [{ re: /\belse\b/, msg: 'En aquesta activitat, fes-ho sense else: cada cas amb el seu if i el seu return.' }] }),
          pista: 'Un <code>if</code> per cas, cada un amb el seu <code>return</code>, i l\'últim cas (<code>EXCEL·LENT</code>) sense <code>if</code>: si s\'hi arriba, és que no s\'ha complert cap condició.',
          explica: 'Aquesta forma és molt llegible: cada línia resol un cas i, quan s\'arriba al final, ja sabem que la nota és de 9 o més.' }
      ] },

    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'Mínim, màxim i límits', icona: '⚖️', xp: 70,
      resum: 'Escriu funcions d\'una sola línia amb el ternari i fes que una funció en faci servir d\'altres.',
      intro: 'Moltes funcions petites caben en un sol <code>return</code> amb l\'operador ternari.',
      passos: [
        { tipus: 'choice', pos: 3, enunciat: 'Quin <code>return</code> és equivalent a <code>if (a &lt; b) { return a; } else { return b; }</code>?',
          ops: ['<code>return a &lt; b ? a : b;</code>', '<code>return a &lt; b ? b : a;</code>', '<code>return a || b;</code>', '<code>return (a &lt; b, a, b);</code>'],
          pista: '<code>condició ? siEsCert : siEsFals</code>.',
          explica: 'El ternari retorna <code>a</code> quan <code>a &lt; b</code> és cert i <code>b</code> en cas contrari: el mínim dels dos.' },
        { tipus: 'custom', enunciat: 'Declara <code>minim(a, b)</code> i <code>maxim(a, b)</code>, que retornen el menor i el major de dos números, cada una amb <b>un sol return amb el ternari</b>. Després declara <code>limitar(valor, min, max)</code>, que retorna el valor però sense baixar de <code>min</code> ni passar de <code>max</code>, <b>fent servir minim i maxim</b>. Per exemple, <code>limitar(12, 0, 10)</code> retorna <code>10</code> i <code>limitar(-3, 0, 10)</code> retorna <code>0</code>.',
          crea: LAB({
            html: pagina('Límits', '  <h1>Notes dins dels límits</h1>\n  <p class="nota">Cap nota pot ser menor que 0 ni major que 10.</p>'),
            css: estils('#2980b9'),
            inici: '',
            solucio: 'function minim(a, b) {\n  return a < b ? a : b;\n}\n\nfunction maxim(a, b) {\n  return a > b ? a : b;\n}\n\nfunction limitar(valor, min, max) {\n  return maxim(min, minim(valor, max));\n}\n\nconsole.log(limitar(12, 0, 10));\nconsole.log(limitar(-3, 0, 10));\nconsole.log(limitar(7.5, 0, 10));\n',
            proves: [[]],
            crides: [['minim', [3, 8]], ['minim', [8, 3]], ['minim', [-2, -5]], ['minim', [4, 4]], ['maxim', [3, 8]], ['maxim', [8, 3]], ['maxim', [-2, -5]], ['limitar', [12, 0, 10]], ['limitar', [-3, 0, 10]], ['limitar', [5, 0, 10]], ['limitar', [0, 1, 5]], ['limitar', [6, 1, 5]]],
            cal: [{ re: /function\s+limitar[\s\S]*?(minim|maxim)\s*\(/, msg: 'limitar ha de fer servir les funcions minim i maxim.' },
                  { re: /\?[^;]*:/, n: 2, msg: 'minim i maxim s\'han de fer amb l\'operador ternari.' }] }),
          pista: 'Primer limita per dalt amb <code>minim(valor, max)</code> i després per baix amb <code>maxim(min, …)</code>.',
          explica: 'Reutilitzar funcions petites fa que <code>limitar</code> sigui una sola línia fàcil de llegir. Aquesta operació és molt habitual, per exemple per evitar notes de més de 10.' }
      ] },

    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'La potència', icona: '🔢', xp: 80,
      resum: 'Calcula una potència amb un bucle dins una funció i valida l\'exponent.',
      intro: 'Una funció pot contenir bucles i variables locals. Aquí calcularem <code>x</code> elevat a <code>n</code> multiplicant <code>x</code> per ell mateix <code>n</code> vegades.',
      passos: [
        { tipus: 'number', enunciat: 'Quant retorna <code>f(5)</code>? <code>function f(n) { let r = 1; for (let i = 0; i &lt; n; i++) { r *= 2; } return r; }</code>', ok: 32,
          pista: 'Multiplica per 2 cinc vegades, començant per 1.',
          explica: '1 × 2 × 2 × 2 × 2 × 2 = 32: la funció calcula 2 elevat a <code>n</code>.' },
        { tipus: 'custom', enunciat: 'Declara <code>potencia(x, n)</code>, que retorna <code>x</code> elevat a <code>n</code> per a un <code>n</code> natural (0, 1, 2…), amb un bucle <code>for</code> i <b>sense</b> fer servir <code>**</code> ni <code>Math.pow</code>. Recorda que qualsevol número elevat a 0 és 1. Després, demana <code>x</code> i <code>n</code>: si <code>n</code> és negatiu o té decimals, mostra un <b>avís</b> amb <code>Només treballem amb exponents naturals</code>; si no, <code>2 elevat a 10 és 1024</code>.',
          crea: LAB({
            html: pagina('Potències', '  <h1>Calculadora de potències</h1>\n  <p class="nota">x<sup>n</sup> = x · x · … · x (n vegades)</p>'),
            css: estils('#c0392b'),
            inici: '',
            solucio: 'function potencia(x, n) {\n  let resultat = 1;\n  for (let i = 0; i < n; i++) {\n    resultat *= x;\n  }\n  return resultat;\n}\n\nlet x = Number(prompt("Base (x):"));\nlet n = Number(prompt("Exponent (n):"));\n\nif (n < 0 || n % 1 !== 0) {\n  alert("Només treballem amb exponents naturals");\n} else {\n  alert(`${x} elevat a ${n} és ${potencia(x, n)}`);\n}\n',
            proves: [['2', '10'], ['3', '0'], ['5', '-1'], ['2', '1.5'], ['10', '3']],
            crides: [['potencia', [2, 10]], ['potencia', [3, 0]], ['potencia', [-2, 3]], ['potencia', [1.5, 2]], ['potencia', [7, 1]], ['potencia', [0, 4]]],
            no: [{ re: /\*\*|Math\.pow/, msg: 'En aquesta activitat, la potència s\'ha de calcular amb un bucle, sense ** ni Math.pow.' }],
            cal: [{ re: /\bfor\s*\(/, msg: 'has de fer la potència amb un bucle for.' }] }),
          pista: 'El resultat comença a 1 (no a 0!) i es multiplica per <code>x</code> a cada volta. Per saber si <code>n</code> té decimals, <code>n % 1</code> dona 0 només si és enter.',
          explica: 'Si el resultat comencés a 0, qualsevol multiplicació donaria 0. I començant a 1, amb <code>n = 0</code> el bucle no fa cap volta i la funció retorna 1, que és el resultat correcte.' }
      ] },

    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'Funcions amb arrays', icona: '➕', xp: 80,
      resum: 'Passa arrays a funcions que sumen, fan la mitjana i troben el màxim, i reutilitza les funcions.',
      intro: 'Una funció pot rebre un array sencer com a argument i recórrer-lo.',
      passos: [
        { tipus: 'choice', pos: 2, enunciat: 'Què mostra <code>function afegir(l) { l.push(9); } let notes = [5]; afegir(notes); console.log(notes);</code>?',
          ops: ['<code>(2) [5, 9]</code>: és el mateix array',
                '<code>(1) [5]</code>, perquè l és una còpia',
                '<code>(1) [9]</code>, perquè l substitueix notes',
                'Un error, perquè l no està declarada'],
          pista: 'Què es copia al paràmetre quan l\'argument és un array?',
          explica: 'Es copia la referència: <code>l</code> i <code>notes</code> són el mateix array, i el <code>push</code> es veu des de fora.' },
        { tipus: 'custom', enunciat: 'Declara <code>sumarLlista(nums)</code>, que retorna la suma dels números de l\'array; <code>calcularMitjana(nums)</code>, que retorna la mitjana <b>fent servir sumarLlista</b> (o 0 si l\'array és buit); i <code>notaMaxima(nums)</code>, que retorna el número més gran. Cap de les tres pot modificar l\'array. Després, amb les notes de l\'array <code>NOTES</code>, mostra per la <b>consola</b> <code>Suma: 40</code>, <code>Mitjana: 6.666666666666667</code> i <code>Màxima: 9</code>.',
          crea: LAB({
            html: pagina('Estadística', '  <h1>Estadística de l\'examen</h1>\n  <p class="nota">Suma, mitjana i nota màxima del grup.</p>'),
            css: estils('#34495e'),
            inici: 'const NOTES = [7, 4, 9, 6, 8, 6];\n\n',
            solucio: 'const NOTES = [7, 4, 9, 6, 8, 6];\n\nfunction sumarLlista(nums) {\n  let suma = 0;\n  for (let n of nums) {\n    suma += n;\n  }\n  return suma;\n}\n\nfunction calcularMitjana(nums) {\n  if (nums.length === 0) {\n    return 0;\n  }\n  return sumarLlista(nums) / nums.length;\n}\n\nfunction notaMaxima(nums) {\n  let maxima = nums[0];\n  for (let n of nums) {\n    if (n > maxima) {\n      maxima = n;\n    }\n  }\n  return maxima;\n}\n\nconsole.log(`Suma: ${sumarLlista(NOTES)}`);\nconsole.log(`Mitjana: ${calcularMitjana(NOTES)}`);\nconsole.log(`Màxima: ${notaMaxima(NOTES)}`);\n',
            proves: [[]],
            crides: [['sumarLlista', [[1, 2, 3]], true], ['sumarLlista', [[]], true], ['calcularMitjana', [[6, 8]], true], ['calcularMitjana', [[]], true], ['calcularMitjana', [[5]], true], ['notaMaxima', [[3, 9, 2]], true], ['notaMaxima', [[-4, -2, -7]], true], ['notaMaxima', [[5]], true]],
            cal: [{ re: /function\s+calcularMitjana[\s\S]*?sumarLlista\s*\(/, msg: 'calcularMitjana ha de fer servir sumarLlista.' }] }),
          pista: 'Recorda les receptes de l\'apartat 2.5. La mitjana és <code>sumarLlista(nums) / nums.length</code>, però primer comprova si l\'array és buit. El màxim comença amb <code>nums[0]</code>.',
          explica: 'Cada funció fa una sola cosa i <code>calcularMitjana</code> aprofita <code>sumarLlista</code>. El laboratori ha comprovat també els casos límit: un array buit i un array de números negatius.' }
      ] },

    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'Nombres primers', icona: '🔍', xp: 90,
      resum: 'Divideix un problema en funcions petites amb noms que s\'expliquen sols.',
      intro: 'Un nombre primer només es pot dividir per 1 i per ell mateix. Farem tres funcions: una que comprova, una que construeix i una que mostra.',
      passos: [
        { tipus: 'match', enunciat: 'Què indica cada prefix en el nom d\'una funció?',
          elements: ['<code>mostrar…</code>', '<code>calcular…</code>', '<code>crear…</code>', '<code>es…</code>', '<code>obtenir…</code>'],
          opcions: ['Mostra alguna cosa', 'Calcula i retorna un resultat', 'Crea i retorna una cosa nova', 'Retorna true o false', 'Retorna un valor que ja existeix'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Recorda la taula de l\'apartat 3.7.',
          explica: 'Fer servir els prefixos sempre amb el mateix sentit fa que el codi es pugui llegir sense mirar dins les funcions.' },
        { tipus: 'custom', enunciat: 'Declara tres funcions: <code>esPrimer(n)</code>, que retorna <code>true</code> si <code>n</code> és primer (el 0 i l\'1 no ho són); <code>crearLlistaPrimers(n)</code>, que retorna un array amb els primers de 2 a <code>n</code>, fent servir <code>esPrimer</code>; i <code>mostrarPrimers(n)</code>, que mostra per la <b>consola</b> <code>Primers fins a 20: 2, 3, 5, 7, 11, 13, 17, 19</code>, fent servir <code>crearLlistaPrimers</code>. Crida <code>mostrarPrimers(20)</code>.',
          crea: LAB({
            html: pagina('Nombres primers', '  <h1>Nombres primers</h1>\n  <p class="nota">Un nombre primer és més gran que 1 i només es pot dividir per 1 i per ell mateix.</p>'),
            css: estils('#c2185b'),
            inici: '',
            solucio: 'function esPrimer(n) {\n  if (n < 2) {\n    return false;\n  }\n  for (let d = 2; d < n; d++) {\n    if (n % d === 0) {\n      return false;\n    }\n  }\n  return true;\n}\n\nfunction crearLlistaPrimers(n) {\n  let primers = [];\n  for (let i = 2; i <= n; i++) {\n    if (esPrimer(i)) {\n      primers.push(i);\n    }\n  }\n  return primers;\n}\n\nfunction mostrarPrimers(n) {\n  console.log(`Primers fins a ${n}: ${crearLlistaPrimers(n).join(", ")}`);\n}\n\nmostrarPrimers(20);\n',
            proves: [[]],
            crides: [['esPrimer', [0]], ['esPrimer', [1]], ['esPrimer', [2]], ['esPrimer', [9]], ['esPrimer', [13]], ['esPrimer', [25]], ['esPrimer', [97]], ['crearLlistaPrimers', [10]], ['crearLlistaPrimers', [1]], ['crearLlistaPrimers', [2]], ['mostrarPrimers', [12]]],
            cal: [{ re: /function\s+crearLlistaPrimers[\s\S]*?esPrimer\s*\(/, msg: 'crearLlistaPrimers ha de fer servir esPrimer.' },
                  { re: /function\s+mostrarPrimers[\s\S]*?crearLlistaPrimers\s*\(/, msg: 'mostrarPrimers ha de fer servir crearLlistaPrimers.' }] }),
          pista: 'A <code>esPrimer</code>, prova tots els divisors de 2 a <code>n - 1</code> i retorna <code>false</code> en trobar-ne un. Si el bucle acaba sense trobar-ne cap, retorna <code>true</code>.',
          explica: 'Cada funció és curta i té un nom que diu què fa: <code>mostrarPrimers</code> es llegeix gairebé com una frase. I <code>esPrimer</code> es pot provar per separat, com ha fet el laboratori.' }
      ] },

    /* 11 ----------------------------------------------------------------- */
    { id: 'a11', titol: 'Plantilles de text', icona: '✍️', xp: 70,
      resum: 'Reescriu concatenacions amb plantilles de text, també de diverses línies.',
      intro: 'Amb les plantilles de text (<code>`…${…}…`</code>) els textos amb moltes variables es llegeixen i s\'escriuen molt millor.',
      passos: [
        { tipus: 'match', enunciat: 'Amb <code>let n = "Pau"; let x = 4;</code>, què dona cada plantilla?',
          elements: ['<code>`Hola, ${n}`</code>', '<code>`${x + 1} punts`</code>', '<code>`x + 1 = ${x}1`</code>', '<code>`${x >= 5 ? "apte" : "no apte"}`</code>', '<code>`${n}${n}`</code>'],
          opcions: ['Hola, Pau', '5 punts', 'x + 1 = 41', 'no apte', 'PauPau'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Només es calcula el que hi ha dins de <code>${…}</code>.',
          explica: 'Fora de <code>${…}</code> tot es copia tal qual. Dins hi pot anar qualsevol expressió, fins i tot un ternari.' },
        { tipus: 'custom', enunciat: 'Reescriu les dues funcions amb <b>plantilles de text</b>, sense fer servir <code>+</code> per concatenar. A <code>capcalera</code>, fes servir una plantilla de <b>dues línies</b> en lloc de <code>"\\n"</code>. El resultat ha de ser exactament el mateix.',
          crea: LAB({
            html: pagina('Fitxes', '  <h1>Fitxes de notes</h1>\n  <p class="nota">Format de les fitxes que s\'envien a les famílies.</p>'),
            css: estils('#2f4ea3'),
            inici: 'function fitxa(nom, curs, nota) {\n  return "Alumne: " + nom + " | Curs: " + curs + " | Nota: " + nota + " (" + (nota >= 5 ? "aprovat" : "suspès") + ")";\n}\n\nfunction capcalera(titol, data) {\n  return "== " + titol + " ==\\n" + "Data: " + data;\n}\n\nconsole.log(capcalera("Notes del primer trimestre", "22/12/2026"));\nconsole.log(fitxa("Aina", "1r DAW", 7.5));\nconsole.log(fitxa("Biel", "1r DAW", 4));\n',
            solucio: 'function fitxa(nom, curs, nota) {\n  return `Alumne: ${nom} | Curs: ${curs} | Nota: ${nota} (${nota >= 5 ? "aprovat" : "suspès"})`;\n}\n\nfunction capcalera(titol, data) {\n  return `== ${titol} ==\nData: ${data}`;\n}\n\nconsole.log(capcalera("Notes del primer trimestre", "22/12/2026"));\nconsole.log(fitxa("Aina", "1r DAW", 7.5));\nconsole.log(fitxa("Biel", "1r DAW", 4));\n',
            proves: [[]],
            crides: [['fitxa', ['Carla', '2n DAW', 9]], ['fitxa', ['Dani', '1r DAM', 5]], ['fitxa', ['Eva', '1r DAW', 4.99]], ['capcalera', ['Notes finals', '20/06/2027']]],
            no: [{ re: /["'`]\s*\+|\+\s*["'`]/, msg: 'Encara hi ha concatenacions amb +. Fes servir plantilles de text: `…${…}…`.' },
                 { re: /\\n/, brut: true, msg: 'A capcalera, fes el salt de línia escrivint la plantilla en dues línies, sense "\\n".' }],
            cal: [{ re: /`[^`]*\$\{[^`]*`/, n: 2, brut: true, msg: 'totes dues funcions han de retornar una plantilla de text amb ${…}.' },
                  { re: /function\s+capcalera[\s\S]*?return\s*`[^`]*\n[^`]*`/, brut: true, msg: 'la capçalera ha de ser una plantilla de dues línies.' }] }),
          pista: 'Obre i tanca la plantilla amb <code>`</code>. Per a la capçalera, prem <kbd>Retorn</kbd> dins la plantilla: el salt de línia forma part del text.',
          explica: 'Les plantilles eviten oblidar espais i fan visible la forma final del text. I un salt de línia real dins la plantilla és més clar que un <code>\\n</code>.' }
      ] },

    /* 12 ----------------------------------------------------------------- */
    { id: 'a12', titol: 'No toquis l\'original', icona: '🪞', xp: 80,
      resum: 'Escriu funcions que treballen amb una còpia de l\'array i en retornen un de nou.',
      intro: 'Si una funció modifica l\'array que rep, també canvia el de fora. Quan no és el que volem, la funció ha de treballar amb una còpia.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Una funció rep un array de notes i n\'ha de retornar un altre amb totes les notes suspeses canviades per 5, sense tocar l\'original. Què ha de fer primer?',
          ops: ['Fer-ne una còpia amb slice()',
                'Declarar el paràmetre amb const',
                'Assignar-lo a una variable nova',
                'Buidar-lo amb length = 0 al final'],
          pista: 'Una assignació no copia un array.',
          explica: '<code>let copia = notes.slice();</code> crea un array nou. Una variable nova amb <code>= notes</code> apuntaria al mateix array, i <code>const</code> no impedeix modificar-ne el contingut.' },
        { tipus: 'custom', enunciat: 'Declara <code>aprovarTots(notes)</code>, que <b>retorna un array nou</b> amb les notes de menys de 5 canviades per 5, <b>sense modificar</b> l\'array que rep. Declara també <code>comptarSuspesos(notes)</code>, que retorna quantes notes són de menys de 5. Després mostra per la <b>consola</b>: <code>Suspesos: 2</code>, <code>Originals: 7, 4, 9, 3</code> i <code>Recuperació: 7, 5, 9, 5</code>.',
          crea: LAB({
            html: pagina('Recuperació', '  <h1>Simulació de la recuperació</h1>\n  <p class="nota">Què passaria si tothom aprovés la recuperació amb un 5?</p>'),
            css: estils('#d35400'),
            inici: 'const NOTES = [7, 4, 9, 3];\n\n',
            solucio: 'const NOTES = [7, 4, 9, 3];\n\nfunction aprovarTots(notes) {\n  let copia = notes.slice();\n  for (let i = 0; i < copia.length; i++) {\n    if (copia[i] < 5) {\n      copia[i] = 5;\n    }\n  }\n  return copia;\n}\n\nfunction comptarSuspesos(notes) {\n  let suspesos = 0;\n  for (let nota of notes) {\n    if (nota < 5) {\n      suspesos++;\n    }\n  }\n  return suspesos;\n}\n\nlet recuperacio = aprovarTots(NOTES);\nconsole.log(`Suspesos: ${comptarSuspesos(NOTES)}`);\nconsole.log(`Originals: ${NOTES.join(", ")}`);\nconsole.log(`Recuperació: ${recuperacio.join(", ")}`);\n',
            proves: [[]],
            crides: [['aprovarTots', [[7, 4, 9, 3]], true], ['aprovarTots', [[1, 2]], true], ['aprovarTots', [[]], true], ['aprovarTots', [[5, 10]], true], ['comptarSuspesos', [[7, 4, 9, 3]], true], ['comptarSuspesos', [[]], true], ['comptarSuspesos', [[4.99, 5]], true]] }),
          pista: 'Dins <code>aprovarTots</code>, fes <code>let copia = notes.slice();</code> i modifica i retorna <code>copia</code>.',
          explica: 'El laboratori ha comprovat que, després de cada crida, l\'array que s\'ha passat queda igual. Les funcions que no modifiquen els seus arguments són més fàcils de fer servir i de provar.' }
      ] },

    /* 13 ----------------------------------------------------------------- */
    { id: 'a13', titol: 'Validar dades', icona: '✅', xp: 80,
      resum: 'Escriu una funció que comprova si un text és una nota vàlida i retorna true o false.',
      intro: 'Les funcions que comencen per <code>es…</code> responen una pregunta amb <code>true</code> o <code>false</code>. Són molt útils per validar el que escriu l\'usuari.',
      passos: [
        { tipus: 'tria', opcions: ['Vàlida', 'No vàlida'],
          enunciat: 'Una nota vàlida és un número de 0 a 10. Quins textos d\'un <code>prompt</code> són notes vàlides?',
          elements: ['<code>"7.5"</code>', '<code>"7,5"</code>', '<code>""</code> (l\'usuari prem D\'acord sense escriure)', '<code>null</code> (l\'usuari cancel·la)', '<code>"0"</code>', '<code>" 8 "</code>', '<code>"10.5"</code>'],
          ok: [0, 1, 1, 1, 0, 0, 1],
          pista: 'Vigila els dos casos en què <code>Number</code> dona 0 sense que l\'usuari hagi escrit cap número.',
          explica: '<code>Number("")</code> i <code>Number(null)</code> donen 0, però l\'usuari no ha escrit cap nota: s\'han de rebutjar abans de convertir. <code>" 8 "</code> és vàlid perquè <code>Number</code> ignora els espais.' },
        { tipus: 'custom', enunciat: 'Declara <code>esNotaValida(text)</code>, que rep el que retorna un <code>prompt</code> i <b>retorna</b> <code>true</code> si és una nota de 0 a 10 i <code>false</code> si no ho és (també si és <code>null</code> o el text buit). Després, demana una nota i mostra un <b>avís</b>: <code>Nota vàlida: 7.5</code> (amb el número) o <code>Nota no vàlida</code>.',
          crea: LAB({
            html: pagina('Validar', '  <h1>Introdueix una nota</h1>\n  <p class="nota">Un número de 0 a 10. Els decimals, amb punt.</p>'),
            css: estils('#16a085'),
            inici: '',
            solucio: 'function esNotaValida(text) {\n  if (text === null || text === "") {\n    return false;\n  }\n  let nota = Number(text);\n  return !Number.isNaN(nota) && nota >= 0 && nota <= 10;\n}\n\nlet text = prompt("Quina nota has tret?");\nif (esNotaValida(text)) {\n  alert(`Nota vàlida: ${Number(text)}`);\n} else {\n  alert("Nota no vàlida");\n}\n',
            proves: [['7.5'], ['abc'], [''], [null], ['0'], ['11']],
            crides: [['esNotaValida', ['7']], ['esNotaValida', ['7.5']], ['esNotaValida', ['']], ['esNotaValida', [null]], ['esNotaValida', ['abc']], ['esNotaValida', ['11']], ['esNotaValida', ['-1']], ['esNotaValida', ['0']], ['esNotaValida', ['10']], ['esNotaValida', ['7,5']], ['esNotaValida', [' 8 ']]] }),
          pista: 'Primer descarta <code>null</code> i <code>""</code>. Després converteix amb <code>Number</code> i retorna directament la condició: <code>return !Number.isNaN(nota) &amp;&amp; nota &gt;= 0 &amp;&amp; nota &lt;= 10;</code>',
          explica: 'Una condició ja és <code>true</code> o <code>false</code>, així que es pot retornar directament, sense <code>if (…) { return true; } else { return false; }</code>.' }
      ] },

    /* 14 ----------------------------------------------------------------- */
    { id: 'a14', titol: 'La calculadora', icona: '🧮', xp: 90,
      resum: 'Fes una funció amb switch que calcula segons l\'operació i tracta els casos especials.',
      intro: 'Una funció pot retornar valors de tipus diferents segons el cas: un número quan pot calcular i un missatge quan no.',
      passos: [
        { tipus: 'choice', pos: 0, enunciat: 'Dins una funció, quan fas servir <code>return</code> dins un <code>case</code> d\'un <code>switch</code>, cal posar <code>break</code> després?',
          ops: ['No: el return acaba tota la funció',
                'Sí: si no, s\'executa el case següent',
                'Sí: el return només acaba el switch',
                'No: el switch no accepta mai break'],
          pista: 'Què fa <code>return</code>, exactament?',
          explica: '<code>return</code> acaba la funció sencera, i per tant també el <code>switch</code>. Un <code>break</code> després d\'un <code>return</code> no s\'arribaria a executar mai.' },
        { tipus: 'custom', enunciat: 'Declara <code>calcular(a, operacio, b)</code> amb un <code>switch</code>: per a <code>"+"</code>, <code>"-"</code>, <code>"*"</code> i <code>"/"</code> retorna el resultat; si és una divisió per 0, retorna <code>No es pot dividir per 0</code>; i per a qualsevol altra operació, <code>Operació no vàlida</code>. Després, demana el primer número, l\'operació i el segon número, i mostra un <b>avís</b> com <code>6 / 4 = 1.5</code>.',
          crea: LAB({
            html: pagina('Calculadora', '  <h1>Calculadora</h1>\n  <p class="nota">Operacions permeses: + - * /</p>'),
            css: estils('#8e44ad'),
            inici: '',
            solucio: 'function calcular(a, operacio, b) {\n  switch (operacio) {\n    case "+":\n      return a + b;\n    case "-":\n      return a - b;\n    case "*":\n      return a * b;\n    case "/":\n      if (b === 0) {\n        return "No es pot dividir per 0";\n      }\n      return a / b;\n    default:\n      return "Operació no vàlida";\n  }\n}\n\nlet a = Number(prompt("Primer número:"));\nlet operacio = prompt("Operació (+ - * /):");\nlet b = Number(prompt("Segon número:"));\nalert(`${a} ${operacio} ${b} = ${calcular(a, operacio, b)}`);\n',
            proves: [['6', '/', '4'], ['2', '+', '3'], ['5', '/', '0'], ['7', '%', '2'], ['1.5', '*', '4']],
            crides: [['calcular', [6, '+', 3]], ['calcular', [6, '-', 9]], ['calcular', [2, '*', 2.5]], ['calcular', [7, '/', 2]], ['calcular', [5, '/', 0]], ['calcular', [0, '/', 5]], ['calcular', [1, '%', 2]], ['calcular', [3, 'x', 3]]],
            cal: [{ re: /\bswitch\s*\(/, msg: 'has de triar l\'operació amb un switch.' }] }),
          pista: 'Cada <code>case</code> pot fer directament <code>return a + b;</code>. Dins el cas de la divisió, comprova primer si <code>b === 0</code>.',
          explica: 'Fixa\'t que l\'operació no es converteix amb <code>Number</code>: és un text, i el <code>switch</code> la compara amb els textos <code>"+"</code>, <code>"-"</code>…' }
      ] },

    /* 15 ----------------------------------------------------------------- */
    { id: 'a15', titol: 'Repte: el butlletí', icona: '🏆', xp: 110,
      resum: 'Construeix un butlletí de notes combinant funcions petites que es criden entre elles.',
      intro: 'Darrer repte: un programa complet dividit en funcions, cada una amb una sola feina.',
      passos: [
        { tipus: 'ordena', enunciat: 'Ordena les funcions de la més senzilla a la que les fa servir totes.',
          elements: ['<code>mitjana(notes)</code>: calcula la mitjana d\'un array', '<code>qualificacio(nota)</code>: tradueix una nota en text', '<code>linia(nom, notes)</code>: fa servir les dues anteriors', '<code>mostrarButlleti(noms, notes)</code>: crida <code>linia</code> per a cada alumne'],
          ok: [0, 1, 2, 3],
          pista: 'Cada funció només pot dependre de les que ja estan fetes.',
          explica: 'Primer les peces bàsiques, després les que les combinen. És la manera habitual de construir un programa: de baix a dalt.' },
        { tipus: 'custom', enunciat: 'Declara: <code>mitjana(notes)</code>, que retorna la mitjana d\'un array; <code>qualificacio(nota)</code>, que retorna <code>INSUFICIENT</code> (menys de 5), <code>SUFICIENT</code> (menys de 6), <code>BÉ</code> (menys de 7), <code>NOTABLE</code> (menys de 9) o <code>EXCEL·LENT</code>; <code>linia(nom, notes)</code>, que retorna <code>Aina: 7 (NOTABLE)</code>; i <code>mostrarButlleti(noms, notes)</code>, on <code>notes</code> és un array amb l\'array de notes de cada alumne, que mostra per la <b>consola</b> <code>Butlletí del grup</code>, una línia per alumne i, al final, <code>Mitjana del grup: 7</code> (la mitjana de les mitjanes). Crida <code>mostrarButlleti(NOMS, NOTES)</code>.',
          crea: LAB({
            html: pagina('Butlletí', '  <h1>Butlletí del grup</h1>\n  <p class="nota">Notes dels tres exàmens del trimestre.</p>'),
            css: estils('#27ae60'),
            inici: 'const NOMS = ["Aina", "Biel", "Carla"];\nconst NOTES = [[7, 8, 6], [5, 4, 3], [9, 8, 10]];\n\n',
            solucio: 'const NOMS = ["Aina", "Biel", "Carla"];\nconst NOTES = [[7, 8, 6], [5, 4, 3], [9, 8, 10]];\n\nfunction mitjana(notes) {\n  let suma = 0;\n  for (let n of notes) {\n    suma += n;\n  }\n  return suma / notes.length;\n}\n\nfunction qualificacio(nota) {\n  if (nota < 5) {\n    return "INSUFICIENT";\n  }\n  if (nota < 6) {\n    return "SUFICIENT";\n  }\n  if (nota < 7) {\n    return "BÉ";\n  }\n  if (nota < 9) {\n    return "NOTABLE";\n  }\n  return "EXCEL·LENT";\n}\n\nfunction linia(nom, notes) {\n  let m = mitjana(notes);\n  return `${nom}: ${m} (${qualificacio(m)})`;\n}\n\nfunction mostrarButlleti(noms, notes) {\n  console.log("Butlletí del grup");\n  let mitjanes = [];\n  for (let i = 0; i < noms.length; i++) {\n    console.log(linia(noms[i], notes[i]));\n    mitjanes.push(mitjana(notes[i]));\n  }\n  console.log(`Mitjana del grup: ${mitjana(mitjanes)}`);\n}\n\nmostrarButlleti(NOMS, NOTES);\n',
            proves: [[]],
            crides: [['mitjana', [[7, 8, 9]]], ['mitjana', [[5]]], ['qualificacio', [4.99]], ['qualificacio', [5]], ['qualificacio', [6.5]], ['qualificacio', [8.99]], ['qualificacio', [9]], ['linia', ['Dani', [6, 6, 6]]], ['linia', ['Eva', [10, 9]]], ['mostrarButlleti', [['Pau', 'Rosa'], [[5, 5], [9, 10]]]]],
            cal: [{ re: /function\s+linia[\s\S]*?(mitjana|qualificacio)\s*\(/, msg: 'linia ha de fer servir mitjana i qualificacio.' },
                  { re: /function\s+mostrarButlleti[\s\S]*?linia\s*\(/, msg: 'mostrarButlleti ha de fer servir linia.' }] }),
          pista: 'A <code>mostrarButlleti</code>, recorre els alumnes amb un <code>for</code> amb índex: <code>noms[i]</code> i <code>notes[i]</code> són el nom i les notes del mateix alumne. Guarda cada mitjana en un array per calcular la del grup amb la mateixa funció <code>mitjana</code>.',
          explica: 'Cada funció és curta i es pot provar per separat, com ha fet el laboratori. La funció <code>mitjana</code> s\'ha fet servir per a cada alumne i també per al grup.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primera crida', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '8', nom: 'A mitja funció', desc: 'Completa 8 activitats', p: s => [s.n, 8] },
    { id: 'totes', ab: '15', nom: 'Funcions a punt', desc: 'Completa les 15 activitats', p: s => [s.n, 15] },
    { id: 'return', ab: '🔙', nom: 'Retornar, no mostrar', desc: 'Les activitats 3 i 6 sense cap errada', p: s => [['a3', 'a6'].filter(x => s.perfecta(x)).length, 2] },
    { id: 'ambits', ab: '🌍', nom: 'Cada variable al seu lloc', desc: 'L\'activitat 4 (locals i externes) sense cap errada', p: s => [s.perfecta('a4') ? 1 : 0, 1] },
    { id: 'primers', ab: '🔍', nom: 'Divideix i venceràs', desc: 'L\'activitat 10 (nombres primers) sense cap errada', p: s => [s.perfecta('a10') ? 1 : 0, 1] },
    { id: 'plantilles', ab: '✍️', nom: 'Sense concatenar', desc: 'Completa l\'activitat 11 (plantilles de text)', p: s => [s.fet('a11') ? 1 : 0, 1] },
    { id: 'repte', ab: '🏆', nom: 'Butlletí impecable', desc: 'El repte final sense cap errada', p: s => [s.perfecta('a15') ? 1 : 0, 1] },
    { id: 'net', ab: '🧼', nom: 'Funcions netes', desc: '8 activitats sense cap errada', p: s => [s.perfectes, 8] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 15 activitats sense cap errada', p: s => [s.perfectes, 15] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'lm3-funcions', titol: 'JavaScript · Activitats 3 · Funcions', nom: 'Activitats 3 · Funcions',
    subtitol: 'Quinze activitats per practicar l\'apartat 3: el laboratori crida les teves funcions amb molts valors i comprova què retornen.',
    tema: 'Llenguatge de marques · Tema 3 · JavaScript', curs: ['lm3', 'activitats', 'funcions'], A, INSIGNIES, XP_INSIGNIA };
})();
