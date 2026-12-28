/* Tema 6 · Activitats 1 · Per què normalitzar (apartat 6.1)
 * Cada activitat té uns quants passos. Tipus de pas:
 *   cells   clicar cel·les (mode 'cell'), columnes ('col') o files ('row') d'una taula; vista 'form' per a una fila en vertical
 *   edit    clicar les cel·les que s'han de canviar d'un valor a un altre
 *   number  respondre un número (amb una taula o un gràfic al costat)
 *   choice  triar una resposta (les opcions es barregen; la primera és la correcta)
 *   buckets classificar targetes en grups (arrossegant o clicant)
 *   grid    marcar a quines taules va cada columna
 *   match   triar què esdevé cada element d'un diagrama
 * Totes les dades són inventades. */
(function () {
  // ---------- conjunts de dades ----------
  const PRESTECS = {
    nom: 'PRESTECS', clau: [0, 3],
    cols: ['num_soci', 'soci', 'telefon', 'codi_llibre', 'titol', 'autor', 'editorial', 'data_prestec'],
    rows: [
      ['S01', 'Sílvia Ramis', '971100200', 'L10', 'Mecanoscrit del segon origen', 'Manuel de Pedrolo', 'Edicions 62', '2026-10-02'],
      ['S01', 'Sílvia Ramis', '971100200', 'L22', 'Bearn', 'Llorenç Villalonga', 'Proa', '2026-10-09'],
      ['S02', 'Toni Mir', '971300400', 'L10', 'Mecanoscrit del segon origen', 'Manuel de Pedrolo', 'Edicions 62', '2026-10-11'],
      ['S03', 'Joana Pons', '971500600', 'L35', 'La plaça del Diamant', 'Mercè Rodoreda', 'Club Editor', '2026-10-14'],
      ['S01', 'Sílvia Ramis', '971100200', 'L35', 'La plaça del Diamant', 'Mercè Rodoreda', 'Club Editor', '2026-10-20'],
      ['S02', 'Toni Mir', '971300400', 'L48', 'Solitud', 'Víctor Català', 'Club Editor', '2026-10-22'],
      ['S04', 'Pere Coll', '971700800', 'L22', 'Bearn', 'Llorenç Villalonga', 'Proa', '2026-10-27'],
      ['S01', 'Sílvia Ramis', '971100200', 'L48', 'Solitud', 'Víctor Català', 'Club Editor', '2026-11-03'],
      ['S04', 'Pere Coll', '971700800', 'L10', 'Mecanoscrit del segon origen', 'Manuel de Pedrolo', 'Edicions 62', '2026-11-05'],
      ['S03', 'Joana Pons', '971500600', 'L57', 'Incerta glòria', 'Joan Sales', 'Club Editor', '2026-11-10']
    ]
  };
  const INSCRIPCIONS = {
    nom: 'INSCRIPCIONS', clau: [0, 3],
    cols: ['dni', 'soci', 'quota', 'codi_act', 'activitat', 'monitor', 'tel_monitor', 'dia', 'data_alta'],
    rows: [
      ['11111111A', 'Anna Vich', '30', 'A1', 'Ioga', 'Lluc Font', '600123123', 'dilluns', '2026-09-10'],
      ['11111111A', 'Anna Vich', '30', 'A2', 'Natació', 'Maria Bosch', '600456456', 'dimecres', '2026-09-15'],
      ['22222222B', 'Biel Riera', '25', 'A1', 'Ioga', 'Lluc Font', '600123123', 'dilluns', '2026-09-12'],
      ['33333333C', 'Carla Mas', '30', 'A3', 'Spinning', 'Lluc Font', '600123123', 'divendres', '2026-10-01'],
      ['22222222B', 'Biel Riera', '25', 'A3', 'Spinning', 'Lluc Font', '600123123', 'divendres', '2026-10-03'],
      ['44444444D', 'Dani Puig', '35', 'A2', 'Natació', 'Maria Bosch', '600456456', 'dimecres', '2026-09-20'],
      ['33333333C', 'Carla Mas', '30', 'A2', 'Natació', 'Maria Bosch', '600456456', 'dimecres', '2026-10-05'],
      ['44444444D', 'Dani Puig', '35', 'A1', 'Ioga', 'Lluc Font', '600123123', 'dilluns', '2026-10-08']
    ]
  };
  // la taula de l'apartat 1.1 de la teoria
  const MATRICULES = {
    nom: 'MATRICULES', clau: [0, 4],
    cols: ['dni', 'alumne', 'telefon', 'cicle', 'codi_modul', 'modul', 'hores', 'professor', 'despatx', 'nota'],
    rows: [
      ['43111222A', 'Pau Serra Mas', '600111222', 'DAW', '0484', 'Bases de dades', '198', 'Marta Vidal', 'D-04', '7.50'],
      ['43111222A', 'Pau Serra Mas', '600111222', 'DAW', '0485', 'Programació', '264', 'Joan Ferrer', 'D-09', '6.00'],
      ['43111222A', 'Pau Serra Mas', '600111222', 'DAW', '0373', 'Llenguatges de marques', '132', 'Marta Vidal', 'D-04', '8.00'],
      ['43999888K', 'Laia Coll Pons', '611333444', 'DAW', '0484', 'Bases de dades', '198', 'Marta Vidal', 'D-04', '9.00'],
      ['43999888K', 'Laia Coll Pons', '611333444', 'DAW', '0485', 'Programació', '264', 'Joan Ferrer', 'D-09', '8.50'],
      ['43999888K', 'Laia Coll Pons', '611333444', 'DAW', '0487', 'Entorns de desenvolupament', '99', 'Aina Roig', 'D-02', '7.00'],
      ['41555666P', 'Marc Torres Bauzà', '622555666', 'DAM', '0484', 'Bases de dades', '198', 'Marta Vidal', 'D-04', '5.00'],
      ['41555666P', 'Marc Torres Bauzà', '622555666', 'DAM', '0485', 'Programació', '264', 'Joan Ferrer', 'D-09', '6.50'],
      ['41555666P', 'Marc Torres Bauzà', '622555666', 'DAM', '0483', 'Sistemes informàtics', '198', 'Biel Mas', 'D-07', '7.00'],
      ['45222333M', 'Núria Pujol Riera', '633777888', 'DAM', '0484', 'Bases de dades', '198', 'Marta Vidal', 'D-04', '6.00'],
      ['45222333M', 'Núria Pujol Riera', '633777888', 'DAM', '0483', 'Sistemes informàtics', '198', 'Biel Mas', 'D-07', '8.00'],
      ['45222333M', 'Núria Pujol Riera', '633777888', 'DAM', '0373', 'Llenguatges de marques', '132', 'Marta Vidal', 'D-04', '9.50']
    ]
  };
  const col = (t, nom) => t.cols.indexOf(nom);
  const on = (t, cname, pred) => t.rows.map((r, i) => pred(r) ? [i, col(t, cname)] : null).filter(Boolean);
  // MATRICULES amb el despatx de la Marta mal canviat (UPDATE ... WHERE codi_modul = '0484')
  const MAT_MAL = { nom: 'MATRICULES', clau: [0, 4], cols: MATRICULES.cols,
    rows: MATRICULES.rows.map(r => r.map((v, j) => j === 8 && r[7] === 'Marta Vidal' && r[4] === '0484' ? 'D-11' : v)) };
  // una còpia més amb contradiccions per a l'activitat del detectiu
  const DETECTIU = { nom: 'MATRICULES (curs passat)', clau: [0, 3],
    cols: ['dni', 'alumne', 'telefon', 'codi_modul', 'modul', 'hores', 'professor', 'despatx'],
    rows: [
      ['43999888K', 'Laia Coll Pons', '611333444', '0484', 'Bases de dades', '198', 'Marta Vidal', 'D-04'],
      ['43999888K', 'Laia Coll Pons', '611333445', '0485', 'Programació', '264', 'Joan Ferrer', 'D-09'],
      ['43999888K', 'Laia Coll Pons', '611333444', '0373', 'Llenguatges de marques', '132', 'Marta Vidal', 'D-04'],
      ['41555666P', 'Marc Torres Bauzà', '622555666', '0485', 'Programació', '246', 'Joan Ferrer', 'D-09'],
      ['41555666P', 'Marc Torres Bauzà', '622555666', '0373', 'Llenguatge de marques', '132', 'Marta Vidal', 'D-04'],
      ['41555666P', 'Marc Torres Bauzà', '622555666', '0484', 'Bases de dades', '198', 'Marta Vidal', 'D-04'],
      ['45222333M', 'Núria Pujol Riera', '633777888', '0485', 'Programació', '264', 'Joan Ferrer', 'D-90'],
      ['45222333M', 'Núria Pujol Riera', '633777888', '0373', 'Llenguatges de marques', '132', 'Marta Vidal', 'D-04'],
      ['46333444T', 'Pol Garcia Vila', '644999000', '0485', 'Programació', '264', 'Joan Ferrer', 'D-09'],
      ['46333444T', 'Pol Garcia Vila', '644999000', '0484', 'Bases de dades', '198', 'Marta Vidal', 'D-04']
    ]
  };

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'Tot en un sol full', icona: '📚', xp: 30, resum: 'Explora una taula de préstecs i descobreix quantes vegades s\'escriu el mateix.',
      intro: 'La biblioteca de l\'institut apunta els préstecs en un únic full: a cada fila hi ha el soci, el llibre i la data del préstec.',
      passos: [
        { tipus: 'cells', taula: PRESTECS, mode: 'cell',
          enunciat: 'Fes clic a totes les cel·les on la biblioteca ha escrit el telèfon de la Sílvia Ramis.',
          ok: on(PRESTECS, 'telefon', r => r[1] === 'Sílvia Ramis'),
          pista: 'Cerca la Sílvia a la columna soci: a cada fila seva hi ha també el seu telèfon.',
          explica: 'La Sílvia té quatre préstecs i el seu telèfon s\'ha escrit quatre vegades. És un sol fet («el telèfon de la Sílvia és 971100200») guardat quatre cops.' },
        { tipus: 'number', taula: PRESTECS,
          enunciat: 'Quantes cel·les ocupen, en total, el títol, l\'autor i l\'editorial del llibre L10 (Mecanoscrit del segon origen)?',
          ok: 9, unitat: 'cel·les',
          pista: 'Compta les files del llibre L10 i multiplica-les per les tres columnes.',
          explica: 'El llibre L10 surt en 3 préstecs, i a cadascun s\'hi repeteixen 3 dades: 9 cel·les per guardar una informació que cabria en una sola fila.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Per què el telèfon de la Sílvia apareix tantes vegades?',
          ops: ['Perquè es torna a escriure a cada préstec seu',
                'Perquè la Sílvia té diversos telèfons diferents',
                'Perquè la biblioteca en vol tenir còpia de seguretat',
                'Perquè el telèfon forma part de la clau de la taula'],
          pista: 'Mira què representa cada fila de la taula.',
          explica: 'Cada fila és un préstec. Com que el telèfon és a la mateixa taula, s\'ha de copiar a cada préstec: aquesta repetició és la <b>redundància</b>.' }
      ] },
    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'Caça la redundància', icona: '🔍', xp: 30, resum: 'Troba quines columnes guarden dades d\'un altre tema i classifica-les.',
      intro: 'Un club esportiu guarda les inscripcions a les activitats en aquesta taula. Cada soci paga una quota fixa i cada activitat es fa un sol dia, amb un sol monitor.',
      passos: [
        { tipus: 'cells', taula: INSCRIPCIONS, mode: 'col', bloq: [0, 3],
          enunciat: 'Fes clic a les capçaleres de les columnes que no descriuen la inscripció en si, sinó el soci, l\'activitat o el monitor. Les dues columnes de la clau (dni i codi_act) no compten.',
          ok: [1, 2, 4, 5, 6, 7],
          pista: 'Pregunta\'t per a cada columna: si el soci s\'apunta a una altra activitat, aquest valor canvia o es repeteix?',
          explica: 'Només <code>data_alta</code> és pròpia de la inscripció (depèn del soci i de l\'activitat alhora). Totes les altres es repeteixen perquè són d\'un altre tema.' },
        { tipus: 'buckets',
          enunciat: 'Arrossega cada columna (o clica-la i després clica el grup) cap al tema que descriu.',
          grups: ['Soci', 'Activitat', 'Monitor', 'Inscripció'],
          cartes: [['soci', 0], ['quota', 0], ['activitat', 1], ['dia', 1], ['tel_monitor', 2], ['data_alta', 3]],
          pista: 'La quota la paga el soci, el dia és de l\'activitat i el telèfon és de la persona que fa de monitor.',
          explica: 'Cada tema hauria de tenir la seva taula. El nom del monitor fa d\'enllaç entre l\'activitat i el monitor.' },
        { tipus: 'number', taula: INSCRIPCIONS,
          enunciat: 'El Lluc Font canvia de telèfon. Quantes cel·les cal modificar perquè la taula quedi bé?',
          ok: 5, unitat: 'cel·les',
          pista: 'El Lluc fa dues activitats; compta totes les inscripcions d\'aquestes dues activitats.',
          explica: 'El Lluc fa Ioga (3 inscripcions) i Spinning (2): 5 cel·les. Si se n\'oblida una, la taula queda amb dos telèfons diferents per a la mateixa persona.' }
      ] },
    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'El factor de repetició', icona: '📊', xp: 30, resum: 'Mesura la redundància amb un número i compara-la amb un gràfic.',
      intro: 'El factor de repetició d\'una columna és el nombre de files dividit pel nombre de valors diferents. Si val 1, no es repeteix res; com més alt, més redundància.',
      passos: [
        { tipus: 'number', taula: MATRICULES,
          enunciat: 'Quants professors diferents hi ha a la taula MATRICULES?',
          ok: 4, unitat: 'professors',
          pista: 'Recorre la columna professor i apunta cada nom només la primera vegada.',
          explica: 'Marta Vidal, Joan Ferrer, Aina Roig i Biel Mas: 4 professors.' },
        { tipus: 'number', taula: MATRICULES,
          enunciat: 'Quin és el factor de repetició de la columna professor?',
          ok: 3, unitat: '',
          pista: 'Divideix el nombre de files de la taula entre els 4 professors.',
          explica: '12 files / 4 professors = 3. De mitjana, cada professor s\'escriu tres vegades.' },
        { tipus: 'choice', pos: 1, grafic: { taula: MATRICULES, cols: ['cicle', 'alumne', 'professor', 'nota'] },
          enunciat: 'Mira el gràfic dels valors diferents de cada columna. Quina té el factor de repetició més alt?',
          ops: ['cicle', 'alumne', 'professor', 'nota'],
          pista: 'Com menys valors diferents, més vegades es repeteix cadascun.',
          explica: 'La columna <code>cicle</code> només té 2 valors en 12 files: factor 6. La nota, en canvi, és pròpia de cada matrícula i gairebé no es repeteix.' }
      ] },
    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'El despatx de la Marta', icona: '✏️', xp: 40, resum: 'Fes un canvi a la taula i descobreix l\'anomalia de modificació.',
      intro: 'La professora Marta Vidal es trasllada del despatx D-04 al D-11. Cal reflectir-ho a la taula de matrícules.',
      passos: [
        { tipus: 'edit', taula: MATRICULES, columna: 'despatx', nou: 'D-11',
          enunciat: 'Clica cada cel·la que s\'ha de canviar al despatx nou (D-11). No en toquis cap altra.',
          ok: on(MATRICULES, 'despatx', r => r[7] === 'Marta Vidal'),
          pista: 'La Marta fa dos mòduls: Bases de dades i Llenguatges de marques. Revisa totes les files de tots dos.',
          explica: 'Calia canviar 6 cel·les per a un sol fet. Si el canvi el fa una persona o un programa i se n\'oblida una, la taula ja no és coherent.' },
        { tipus: 'cells', taula: MAT_MAL, mode: 'cell',
          enunciat: 'Un company ha fet el canvi amb <code>UPDATE MATRICULES SET despatx = \'D-11\' WHERE codi_modul = \'0484\';</code> Marca les cel·les on la Marta ha quedat amb el despatx antic.',
          ok: on(MAT_MAL, 'despatx', r => r[7] === 'Marta Vidal' && r[8] === 'D-04'),
          pista: 'El WHERE només ha triat les files de Bases de dades. La Marta també fa un altre mòdul.',
          explica: 'Les files de Llenguatges de marques s\'han quedat amb D-04: ara la taula diu que la Marta és alhora al D-11 i al D-04.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Com s\'anomena el problema que acabes de veure?',
          ops: ['Anomalia de modificació', 'Anomalia d\'inserció', 'Anomalia d\'eliminació', 'Error de la clau forana'],
          pista: 'L\'operació que ha fallat era un UPDATE.',
          explica: 'Una <b>anomalia de modificació</b>: com que el fet és guardat moltes vegades, canviar-lo obliga a tocar moltes files i és fàcil deixar-ne alguna.' }
      ] },
    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'Una activitat sense socis', icona: '📝', xp: 40, resum: 'Intenta donar d\'alta una activitat nova i topa amb l\'anomalia d\'inserció.',
      intro: 'El club obre l\'activitat A4, Pilates, que farà la Maria Bosch (600456456) els dijous. Encara no s\'hi ha apuntat ningú, però la volen tenir registrada a la taula INSCRIPCIONS.',
      passos: [
        { tipus: 'cells', vista: 'form', taula: { nom: 'Fila nova a INSCRIPCIONS', clau: [0, 3], cols: INSCRIPCIONS.cols,
            rows: [['?', '?', '?', 'A4', 'Pilates', 'Maria Bosch', '600456456', 'dijous', '?']] }, mode: 'cell',
          enunciat: 'Aquest és el formulari de la fila nova. Marca els camps que hauries de deixar buits perquè no tens cap dada per posar-hi.',
          ok: [[0, 0], [0, 1], [0, 2], [0, 8]],
          pista: 'Tens totes les dades de l\'activitat. Quines són d\'un soci o de la seva inscripció?',
          explica: 'El dni, el nom, la quota i la data d\'alta són del soci i de la inscripció, i encara no n\'hi ha cap.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Prems «Desa» amb aquests camps buits. Què passa?',
          ops: ['Falla, perquè el dni forma part de la clau',
                'Es desa i el club ja té l\'activitat Pilates',
                'Es desa, però la Maria Bosch queda esborrada',
                'Falla, perquè el dia de la setmana és repetit'],
          pista: 'Mira quines columnes formen la clau primària de la taula (en daurat).',
          explica: 'La clau és (dni, codi_act) i cap part de la clau primària pot ser <code>NULL</code>. No es pot guardar l\'activitat sense un soci.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Com es podria registrar Pilates si el disseny tingués una taula Activitat a part?',
          ops: ['Afegint una fila a Activitat, sense cap soci',
                'Inventant un soci fictici apuntat a Pilates',
                'Esperant que algú s\'hi apunti per primer cop',
                'Deixant el dni amb el valor «pendent» a la fila'],
          pista: 'Si l\'activitat té la seva pròpia taula, de què depèn la seva clau?',
          explica: 'Amb <code>Activitat(<u>codi_act</u>, nom, monitor, dia)</code> l\'activitat existeix pel seu compte. Inventar un soci o posar «pendent» seria guardar dades falses: és l\'<b>anomalia d\'inserció</b>.' }
      ] },
    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'La baixa de la Joana', icona: '🗑️', xp: 40, resum: 'Esborra les files d\'una sòcia i comprova què més es perd.',
      intro: 'La Joana Pons es dona de baixa de la biblioteca i, per protecció de dades, s\'han d\'esborrar totes les seves files de la taula PRESTECS.',
      passos: [
        { tipus: 'cells', taula: PRESTECS, mode: 'row',
          enunciat: 'Fes clic a les files que s\'esborraran.',
          ok: [3, 9],
          pista: 'Busca la Joana a la columna soci.',
          explica: 'La Joana té dos préstecs: les files 4 i 10.' },
        { tipus: 'cells', taula: PRESTECS, mode: 'cell', esborrades: [3, 9],
          enunciat: 'Les files ratllades ja no hi són. Marca les dades que han desaparegut del tot de la base de dades i que no eren de la Joana.',
          ok: [[9, 3], [9, 4], [9, 5]],
          pista: 'Per a cada dada de les files ratllades, mira si encara surt en alguna altra fila. Les del soci no compten.',
          explica: 'El llibre L10 continua, i La plaça del Diamant i Club Editor surten en altres préstecs. Però «Incerta glòria» de Joan Sales (L57) només l\'havia demanat la Joana: la biblioteca ja no sap que té aquest llibre.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Què ha passat en esborrar les files de la Joana?',
          ops: ['Hem perdut dades d\'un llibre que no eren seves',
                'Hem perdut les dades de la resta de socis',
                'S\'han esborrat tots els llibres de Club Editor',
                'No s\'ha perdut res més que les dades de la sòcia'],
          pista: 'Recorda la cel·la que acabes de marcar.',
          explica: 'És una <b>anomalia d\'eliminació</b>: en esborrar un fet (els préstecs de la Joana) n\'hem perdut un altre (que la biblioteca té el llibre L57).' }
      ] },
    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'Classifica les anomalies', icona: '🗂️', xp: 40, resum: 'Reconeix el tipus d\'anomalia en situacions de bases de dades reals.',
      intro: 'Totes aquestes situacions passen en bases de dades amb redundància. Cadascuna és un tipus d\'anomalia.',
      passos: [
        { tipus: 'buckets',
          enunciat: 'Arrossega cada situació (o clica-la i després el grup) cap al tipus d\'anomalia que és.',
          grups: ['Inserció', 'Modificació', 'Eliminació'],
          cartes: [
            ['No es pot guardar un client nou fins que no faci la primera comanda.', 0],
            ['Es canvia el preu d\'un producte en tres files, però una es queda amb el preu antic.', 1],
            ['En anul·lar l\'única reserva d\'una habitació, se\'n perd el preu per nit.', 2],
            ['Per donar d\'alta un professor nou, cal inventar-se una matrícula fictícia.', 0],
            ['Un alumne canvia de telèfon i a la meitat de les files surt encara el vell.', 1],
            ['S\'esborra l\'últim préstec d\'un llibre i ja no se\'n sap l\'autor.', 2],
            ['Un hotel nou no es pot registrar perquè encara no té cap reserva.', 0],
            ['Un departament canvia de nom i cal retocar la fitxa de cada empleat.', 1],
            ['Es dona de baixa l\'últim soci d\'una activitat i se\'n perd el monitor.', 2]
          ],
          pista: 'No es pot afegir → inserció. Canviar obliga a tocar moltes files → modificació. Esborrar fa perdre una altra cosa → eliminació.',
          explica: 'Les tres anomalies tenen la mateixa causa: guardar fets de temes diferents a la mateixa taula.' }
      ] },
    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'Detectiu de dades', icona: '🕵️', xp: 50, resum: 'Troba les contradiccions que la redundància ha deixat a la taula.',
      intro: 'Aquesta és la taula de matrícules del curs passat. Durant l\'any, diverses persones l\'han anat retocant a mà.',
      passos: [
        { tipus: 'cells', taula: DETECTIU, mode: 'cell',
          enunciat: 'Hi ha quatre cel·les que contradiuen el que diuen les altres files sobre el mateix alumne, mòdul o professor. Marca-les.',
          ok: [[1, 2], [3, 5], [4, 4], [6, 7]],
          pista: 'Revisa columna per columna: un mateix alumne sempre té el mateix telèfon, un mòdul sempre té el mateix nom i hores, i un professor sempre el mateix despatx.',
          explica: 'Un telèfon de la Laia (…445), les hores de Programació (246), el nom de Llenguatges de marques i el despatx del Joan Ferrer (D-90). Amb la taula així, no sabem quin valor és el bo.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Quina és la causa de fons d\'aquestes contradiccions?',
          ops: ['Cada dada s\'escriu moltes vegades a mà',
                'La taula no té cap columna de tipus data',
                'Els alumnes es poden matricular de diversos mòduls',
                'Les columnes de text admeten valors massa llargs'],
          pista: 'Si cada dada s\'escrivís una sola vegada, podria contradir-se?',
          explica: 'Quan un fet es guarda moltes vegades, n\'hi ha prou amb un error en una còpia per tenir dades <b>inconsistents</b>. La normalització fa que cada fet es guardi un sol cop.' }
      ] },
    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'Parteix el full', icona: '✂️', xp: 60, resum: 'Reparteix les columnes en taules i comprova que les anomalies desapareixen.',
      intro: 'Volem substituir la taula MATRICULES per quatre taules: Alumne, Mòdul, Professor i Matrícula. Cada mòdul el fa un sol professor.',
      passos: [
        { tipus: 'grid', files: MATRICULES.cols, taules: ['Alumne', 'Mòdul', 'Professor', 'Matrícula'],
          enunciat: 'Marca a quina taula (o taules) va cada columna. Les columnes que serveixen per enllaçar dues taules han d\'anar a totes dues.',
          ok: { dni: [0, 3], alumne: [0], telefon: [0], cicle: [0], codi_modul: [1, 3], modul: [1], hores: [1], professor: [1, 2], despatx: [2], nota: [3] },
          pista: 'La nota depèn de l\'alumne i del mòdul alhora. El despatx és del professor. El mòdul ha de saber quin professor el fa.',
          explica: 'Queda <code>Alumne(dni, alumne, telefon, cicle)</code>, <code>Modul(codi_modul, modul, hores, professor)</code>, <code>Professor(professor, despatx)</code> i <code>Matricula(dni, codi_modul, nota)</code>. A la teoria, el professor s\'identifica amb un codi en lloc del nom.' },
        { tipus: 'number',
          enunciat: 'Amb les taules noves, la Marta Vidal canvia de despatx. Quantes cel·les cal modificar ara?',
          ok: 1, unitat: 'cel·la',
          pista: 'A quina taula és ara el despatx, i quantes files hi té la Marta?',
          explica: 'Només una: la fila de la Marta a Professor. Abans en calien 6. L\'anomalia de modificació ha desaparegut.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'I ara, es pot donar d\'alta el mòdul nou «Ciberseguretat», que encara no té alumnes?',
          ops: ['Sí, amb una fila nova a la taula Mòdul',
                'No, perquè cal una matrícula amb una nota',
                'Sí, però cal inventar un alumne provisional',
                'No, perquè la taula Mòdul no té clau pròpia'],
          pista: 'Quina és la clau de la taula Mòdul?',
          explica: 'La clau de Mòdul és <code>codi_modul</code>: no necessita cap alumne. L\'anomalia d\'inserció també ha desaparegut.' }
      ] },
    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'Del model E-R a les taules', icona: '🧩', xp: 60, resum: 'Relaciona el diagrama E-R amb les taules i tanca el cercle.',
      intro: 'Aquest és el model E-R de les matrícules (simplificat). Si s\'hagués dissenyat així des del principi, no hauríem tingut la taula MATRICULES.',
      diagrama: true,
      passos: [
        { tipus: 'match', diagrama: true,
          enunciat: 'Tria què esdevé cada element del diagrama en passar-lo a taules.',
          elements: ['Entitat ALUMNE', 'Entitat PROFESSOR', 'Relació MATRÍCULA (N:M)', 'Relació IMPARTEIX (N:1)', 'Atribut nota'],
          opcions: ['Una taula amb el seu identificador com a clau', 'Una taula nova amb les dues claus com a clau', 'Una clau forana a la banda N (Mòdul)', 'Una columna de la taula Matricula'],
          ok: [0, 0, 1, 2, 3],
          pista: 'Recorda les regles del tema 2: les entitats són taules, les N:M són taules noves i les 1:N passen la clau a la banda N.',
          explica: 'Són les regles de transformació del model E-R. La nota va a Matricula perquè depèn alhora de l\'alumne i del mòdul.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Quina consulta torna a construir la taula MATRICULES original a partir de les taules noves?',
          ops: ['Un JOIN de Matricula amb Alumne, Modul i Professor',
                'Un UNION de les files de totes quatre taules noves',
                'Un SELECT * de la taula Matricula, sense JOIN',
                'Un GROUP BY professor de la taula Modul sola'],
          pista: 'Cal tornar a posar al costat de cada matrícula les dades de l\'alumne, del mòdul i del professor.',
          explica: 'Amb <code>JOIN</code> es recupera la taula plana, normalment com a vista. Normalitzar no perd informació: només la guarda un sol cop.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Si un bon model E-R ja dona aquestes taules, per a què serveix normalitzar?',
          ops: ['Per revisar el disseny i ordenar dades existents',
                'Per substituir del tot el model entitat-relació',
                'Per fer que les consultes ja no necessitin cap JOIN',
                'Per afegir més columnes a cada taula del model'],
          pista: 'Pensa en un full de càlcul que ja existeix i que ningú no ha dissenyat.',
          explica: 'La normalització és el control de qualitat del disseny i l\'eina per convertir dades que ja existeixen (fulls, CSV) en un esquema ben fet.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primera pàgina', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '5', nom: 'A mig camí', desc: 'Completa 5 activitats', p: s => [s.n, 5] },
    { id: 'totes', ab: '10', nom: 'Normalitzador/a en pràctiques', desc: 'Completa les 10 activitats', p: s => [s.n, 10] },
    { id: 'anomalies', ab: 'AN', nom: 'Caçador/a d\'anomalies', desc: 'Completa les activitats 4, 5, 6 i 7', p: s => [['a4', 'a5', 'a6', 'a7'].filter(x => s.fet(x)).length, 4] },
    { id: 'ull', ab: '👁', nom: 'Ull de falcó', desc: '3 activitats sense cap errada', p: s => [s.perfectes, 3] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 10 activitats sense cap errada', p: s => [s.perfectes, 10] },
    { id: 'detectiu', ab: '🕵', nom: 'Detectiu de dades', desc: 'L\'activitat 8 sense cap errada', p: s => [s.perfecta('a8') ? 1 : 0, 1] },
    { id: 'arquitecte', ab: 'AR', nom: 'Arquitecte/a de taules', desc: 'Completa les activitats 9 i 10', p: s => [['a9', 'a10'].filter(x => s.fet(x)).length, 2] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'u6-normalitzar', titol: 'Tema 6 · Activitats 1 · Per què normalitzar', nom: 'Activitats 1 · Per què normalitzar',
    subtitol: 'Deu activitats per veure, tocar i entendre la redundància i les anomalies (apartat 6.1).', tema: 'Tema 6 · Normalització i importació / exportació · Activitats', curs: ['u6', 'activitats', 'normalitzar'], A, INSIGNIES, XP_INSIGNIA };
})();
