/* Tema 8 · Activitats 1 · Per què existeixen (apartat 8.1)
 * Deu activitats: les garanties del model relacional, on es complica (JOIN, estructura variable, volums),
 * l'origen de NoSQL, l'esquema flexible (amb una consola de MongoDB simulada), els mites i quan triar cada model.
 * Tipus de pas: els del motor (choice, tria, buckets, match, number, cells, ordena, buits) i 'custom' per a la consola.
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const C = o => (el, H, ctx) => self.U8.consola(o)(el, H, ctx);   // consola de ../consoles.js (només a la pàgina de l'alumne)
  const M = () => self.U8.M;
  const ko = msg => ({ ok: false, msg }), buit = msg => ({ buit: true, msg });
  const doc = s => '<pre class="u8-doc">' + String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>';

  // el JOIN de la reserva RES-2025-000210 (apartat 1.2): 2 habitacions × 3 serveis = 6 files
  const JOIN = { nom: 'Resultat del JOIN de la reserva RES-2025-000210', clau: [],
    cols: ['codi', 'entrada', 'client', 'hotel', 'numero', 'preu_nit', 'servei', 'quantitat'],
    rows: [
      ['RES-2025-000210', '2025-03-23', 'Viatges Garbí S.A.', 'Urban Stay Palma Catedral', '402', '258.75', 'Esmorzar bufet', '40'],
      ['RES-2025-000210', '2025-03-23', 'Viatges Garbí S.A.', 'Urban Stay Palma Catedral', '402', '258.75', 'Trasllat privat VIP', '2'],
      ['RES-2025-000210', '2025-03-23', 'Viatges Garbí S.A.', 'Urban Stay Palma Catedral', '402', '258.75', 'Servei de cangur', '4'],
      ['RES-2025-000210', '2025-03-23', 'Viatges Garbí S.A.', 'Urban Stay Palma Catedral', '403', '225.00', 'Esmorzar bufet', '40'],
      ['RES-2025-000210', '2025-03-23', 'Viatges Garbí S.A.', 'Urban Stay Palma Catedral', '403', '225.00', 'Trasllat privat VIP', '2'],
      ['RES-2025-000210', '2025-03-23', 'Viatges Garbí S.A.', 'Urban Stay Palma Catedral', '403', '225.00', 'Servei de cangur', '4']
    ] };
  // hotels amb els detalls dels serveis en columnes (apartat 1.2, primera situació)
  const SERVEIS = { nom: 'Hotels (columnes de detall dels serveis)', clau: [0],
    cols: ['codi', 'nom', 'golf_forats', 'golf_preu_green', 'port_amarradors', 'spa_horari', 'padel_pistes'],
    rows: [
      ['1', 'Tramuntana Palma Born', 'NULL', 'NULL', 'NULL', 'NULL', 'NULL'],
      ['2', 'Urban Stay Palma Catedral', 'NULL', 'NULL', 'NULL', 'NULL', 'NULL'],
      ['9', 'Tramuntana Palma Platja de Palma', 'NULL', 'NULL', 'NULL', '09:00-21:00', 'NULL'],
      ['18', 'Tramuntana Centre històric', 'NULL', 'NULL', 'NULL', '09:00-21:00', 'NULL'],
      ['65', 'Son Vent Rural', '18', '65', 'NULL', 'NULL', '2'],
      ['66', 'Mirador Port d\'Andratx', 'NULL', 'NULL', '40', 'NULL', 'NULL']
    ] };
  const plens = (t, c0) => t.rows.flatMap((r, i) => r.map((v, j) => j >= c0 && v !== 'NULL' ? [i, j] : null).filter(Boolean));

  // dades de la col·lecció hotels per a les consoles
  const H2 = { _id: 2, nom: 'Urban Stay Palma Catedral', ciutat: 'Palma', estrelles: 4, serveis: ['piscina', 'gimnàs'] };
  const H18 = { _id: 18, nom: 'Tramuntana Centre històric', ciutat: 'Sóller', estrelles: 5, serveis: ['piscina', 'spa', 'gimnàs'],
    spa: { obertura: '09:00', tancament: '21:00', circuits: ['termal', 'sal'] } };
  const DESORDRE = () => ({ hotels: [
    { _id: 1, nom: 'Tramuntana Palma Born', ciutat: 'Palma', estrelles: 3 },
    { _id: 2, nom: 'Urban Stay Palma Catedral', ciutat: 'Palma', estrelles: 4 },
    { _id: 9, nom: 'Tramuntana Palma Platja de Palma', ciutat: 'Palma', estrelles: 5 },
    { _id: 18, nom: 'Tramuntana Centre històric', ciutat: 'Sóller', estrelles: 5 },
    { _id: 40, nom: 'Urban Stay Palma Santa Catalina', Ciutat: 'Palma', estrelles: 4 },
    { _id: 41, nom: 'Econotel Palma Aeroport', poblacio: 'Palma', estrelles: 2 }
  ] });

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'El que fa bé el model relacional', icona: '🏛️', xp: 40,
      resum: 'Relaciona situacions de CadenaHotelera amb les propietats ACID i els avantatges de la normalització.',
      intro: 'Abans de buscar alternatives, recordem què ens garanteix MySQL. Cada situació és un cas real de la cadena hotelera.',
      passos: [
        { tipus: 'tria', opcions: ['Atomicitat', 'Consistència', 'Aïllament', 'Durabilitat'],
          enunciat: 'Quina propietat de les transaccions ACID garanteix cada cosa?',
          elements: ['Falla la inserció de la segona habitació i la reserva no queda a mitges.',
                     'Després del <code>COMMIT</code>, un tall de llum no fa perdre la reserva.',
                     'Dos recepcionistes no poden vendre la mateixa habitació alhora.',
                     'No pot quedar cap reserva amb un <code>codi_hotel</code> que no existeix.',
                     'Un error a meitat d\'un canvi de preus no deixa 20 habitacions canviades i 20 sense canviar.',
                     'Una transacció no veu els canvis a mig fer d\'una altra transacció simultània.'],
          ok: [0, 3, 2, 1, 0, 2],
          pista: 'Atomicitat és «tot o res»; consistència, «es compleixen les regles»; aïllament, «les transaccions no es trepitgen»; durabilitat, «el que s\'ha confirmat no es perd».',
          explica: 'Són les quatre garanties que donen les transaccions relacionals. Quan una operació toca diverses taules (una reserva i les seves habitacions), MySQL les manté totes.' },
        { tipus: 'number', unitat: 'fila',
          enunciat: 'La cadena canvia el nom de l\'hotel 2, que té 81 reserves i 14 ressenyes. En l\'esquema normalitzat de MySQL, quantes files s\'han de modificar?',
          ok: 1,
          pista: 'On es guarda el nom d\'un hotel? Les reserves i les ressenyes en guarden el nom o el codi?',
          explica: 'El nom només és a la taula <code>Hotels</code>: es canvia una fila i totes les reserves i ressenyes «veuen» el nom nou, perquè només en guarden el <code>codi_hotel</code>. És el gran avantatge de la normalització.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Per què amb SQL es poden respondre preguntes que ningú no havia previst en dissenyar la base de dades?',
          ops: ['Perquè les taules normalitzades es poden combinar i agrupar',
                'Perquè el servidor guarda el resultat de totes les consultes',
                'Perquè cada taula ja té totes les columnes que es demanen',
                'Perquè SQL només respon les preguntes fixades en crear-la'],
          pista: 'Pensa en <code>JOIN</code> i <code>GROUP BY</code>.',
          explica: 'Com que cada fet és en un sol lloc, qualsevol pregunta es pot construir combinant taules amb <code>JOIN</code> i agrupant amb <code>GROUP BY</code>. Veurem que moltes bases de dades no relacionals no tenen aquesta llibertat: cal saber les preguntes abans.' }
      ] },
    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'Una reserva, vuit taules', icona: '🧩', xp: 50,
      resum: 'Analitza el resultat d\'un JOIN de set taules i descobreix per què es multipliquen les files.',
      intro: 'Per mostrar una reserva a recepció, MySQL ha d\'ajuntar vuit taules. Aquest és el resultat (simplificat) de la consulta de l\'apartat 1.2 per a la reserva RES-2025-000210, amb 2 habitacions i 3 serveis.',
      passos: [
        { tipus: 'cells', taula: JOIN, mode: 'col',
          enunciat: 'Marca les columnes que tenen exactament el mateix valor a les sis files.',
          ok: [0, 1, 2, 3],
          pista: 'Mira columna a columna: quines no canvien mai d\'una fila a l\'altra?',
          explica: 'El codi, la data, el client i l\'hotel es repeteixen sis vegades. El programa els ha de llegir sis cops per acabar-los fent servir una sola vegada.' },
        { tipus: 'number', taula: JOIN, unitat: 'files',
          enunciat: 'Si la reserva tingués 3 habitacions i 4 serveis contractats, quantes files tornaria aquest mateix JOIN?',
          ok: 12,
          pista: 'Les habitacions i els serveis no tenen res a veure entre ells: el JOIN combina cada habitació amb cada servei.',
          explica: '3 × 4 = 12 files. És un producte: com més habitacions i serveis, més files repetides per llegir una sola reserva.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Com s\'anomena la diferència entre com guarda les dades MySQL (taules) i com les fa servir el programa (objectes niuats)?',
          ops: ['Desajust d\'impedància objecte-relacional',
                'Anomalia d\'actualització de les dades',
                'Dependència funcional transitiva entre camps',
                'Consistència eventual de les rèpliques'],
          pista: 'És un terme que ve de l\'electrònica: dues peces que no encaixen.',
          explica: 'En anglès, <i>object-relational impedance mismatch</i>. Els ORM tradueixen taules a objectes; les bases de dades documentals proposen guardar directament l\'objecte.' }
      ] },
    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'Serveis que no encaixen', icona: '⛳', xp: 50,
      resum: 'Descobreix quantes cel·les buides genera guardar en columnes els detalls de serveis molt diferents.',
      intro: 'La cadena ha comprat un hotel rural amb golf i pàdel i un hotel amb port esportiu. Algú ha proposat afegir una columna a <code>Hotels</code> per a cada detall de cada servei.',
      passos: [
        { tipus: 'cells', taula: SERVEIS, mode: 'cell',
          enunciat: 'Marca totes les cel·les de les columnes de detall (de <code>golf_forats</code> a <code>padel_pistes</code>) que guarden una dada real, és a dir, que no són NULL.',
          ok: plens(SERVEIS, 2),
          pista: 'Recorre les cinc columnes de detall i marca només les cel·les on no hi diu NULL.',
          explica: 'Només 6 de les 30 cel·les de detall tenen dades. I cada servei nou que compri la cadena voldrà dir un <code>ALTER TABLE</code> i més columnes gairebé sempre buides.' },
        { tipus: 'number', taula: SERVEIS, unitat: '%',
          enunciat: 'Quin percentatge de les cel·les de detall (les 30 de les cinc columnes de serveis) són NULL?',
          ok: 80,
          pista: 'Ja saps quantes n\'hi ha de plenes. Resta-les de 30 i calcula el percentatge.',
          explica: '24 de 30 són NULL: un 80 %. Amb 64 hotels i desenes de serveis possibles, la proporció encara seria pitjor.' },
        { tipus: 'match',
          enunciat: 'Al model relacional hi ha tres maneres de guardar aquests detalls. Tria l\'inconvenient principal de cadascuna.',
          elements: ['Una columna per a cada detall', 'Una taula per a cada tipus de servei', 'Una taula genèrica (hotel, atribut, valor)'],
          opcions: ['Moltes columnes quasi sempre NULL i un ALTER per novetat', 'Moltes taules petites i un JOIN per a cada una', 'Tots els valors són text, sense tipus ni restriccions'],
          ok: [0, 1, 2],
          pista: 'Pensa què passa en cada cas quan arriba un servei nou i quan vols la fitxa sencera d\'un hotel.',
          explica: 'Cap de les tres és bona: totes lluiten contra una estructura fixa de columnes. És la primera situació on el model relacional es complica: dades amb estructura variable.' }
      ] },
    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'Un hotel amb golf, sense ALTER', icona: '🍃', xp: 60,
      resum: 'Fes servir una consola de MongoDB per guardar un hotel amb camps que els altres no tenen.',
      intro: 'A MongoDB els hotels són documents d\'una col·lecció i cada document pot tenir els seus camps. La col·lecció <code>hotels</code> ja té els dos hotels de l\'apartat 1.4: un sense spa i un amb el detall del spa. Tot el que facis aquí passa dins del navegador.',
      passos: [
        { tipus: 'custom',
          enunciat: 'Fes servir <code>db.hotels.insertOne({ … })</code> per afegir l\'hotel rural <b>Son Vent</b>, a la ciutat <b>Llucmajor</b>, amb <b>3</b> estrelles i un camp <code>golf</code> que sigui un document amb <code>forats: 18</code> i <code>preu_green: 65</code>.',
          html: '<p>Els dos documents que ja hi ha:</p>' + doc('{ _id: 2, nom: "Urban Stay Palma Catedral", ciutat: "Palma", estrelles: 4,\n  serveis: ["piscina", "gimnàs"] }\n{ _id: 18, nom: "Tramuntana Centre històric", ciutat: "Sóller", estrelles: 5,\n  serveis: ["piscina", "spa", "gimnàs"],\n  spa: { obertura: "09:00", tancament: "21:00", circuits: ["termal", "sal"] } }'),
          crea: C({ motor: 'mongo', dades: () => ({ hotels: [H2, H18] }),
            solucio: ['db.hotels.insertOne({ nom: "Son Vent", ciutat: "Llucmajor", estrelles: 3, golf: { forats: 18, preu_green: 65 } })'],
            comprova(sim) {
              const hs = (sim.dades.hotels || []).filter(h => String(h.nom || '').trim().toLowerCase() === 'son vent');
              if (!hs.length) return buit('Encara no hi ha cap hotel amb el nom «Son Vent» a la col·lecció hotels.');
              if (hs.length > 1) return ko('Has inserit Son Vent ' + hs.length + ' vegades. Esborra els que sobren amb db.hotels.deleteOne({ _id: … }) i deixa\'n un.');
              const h = hs[0];
              if (h.ciutat !== 'Llucmajor') return ko('El camp ciutat ha de ser "Llucmajor" (ara és ' + JSON.stringify(h.ciutat) + ').');
              if (h.estrelles !== 3) return ko(typeof h.estrelles === 'string' ? 'Les estrelles han de ser el número 3, sense cometes.' : 'Les estrelles han de ser 3.');
              if (!h.golf || typeof h.golf !== 'object' || Array.isArray(h.golf)) return ko('El camp golf ha de ser un document: golf: { forats: 18, preu_green: 65 }.');
              if (h.golf.forats !== 18 || h.golf.preu_green !== 65) return ko('Dins de golf hi ha d\'haver forats: 18 i preu_green: 65 (números, sense cometes).');
              return true;
            } }),
          pista: 'L\'ordre té aquesta forma: <code>db.hotels.insertOne({ nom: "…", ciutat: "…", estrelles: 3, golf: { forats: 18, preu_green: 65 } })</code>. Els números van sense cometes.',
          explica: 'MongoDB ha acceptat el document sense cap <code>CREATE TABLE</code> ni <code>ALTER TABLE</code>, i li ha posat un <code>_id</code> (un <code>ObjectId</code>) perquè no n\'hi has donat cap. Els altres hotels no tenen camp <code>golf</code> i no hi ha cap NULL.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Ara mostra tots els hotels de la col·lecció amb <code>db.hotels.find()</code> i observa quins camps té cadascun.',
          crea: C({ motor: 'mongo', dades: () => ({ hotels: [H2, H18] }),
            solucio: ['db.hotels.find()'],
            comprova(sim, log) {
              const e = M().darrera(log, 'find', 'hotels');
              if (!e) return buit('Encara no has executat db.hotels.find().');
              if (e.val.length !== sim.dades.hotels.length) return ko('Aquesta consulta només ha tornat ' + e.val.length + ' hotels. Fes-la sense cap filtre per veure\'ls tots.');
              return true;
            } }),
          pista: 'Escriu <code>db.hotels.find()</code>, sense res entre els parèntesis.',
          explica: 'Tres documents a la mateixa col·lecció i cap amb els mateixos camps: un sense spa, un amb <code>spa</code> i un amb <code>golf</code>. És l\'<b>esquema flexible</b>.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Qui decideix, en aquest cas, quina estructura té un hotel?',
          ops: ['El programa que escriu i llegeix els documents',
                'El servidor, amb el CREATE TABLE de la col·lecció',
                'MongoDB, que copia els camps del primer document',
                'Ningú: els documents no tenen cap estructura'],
          pista: 'No has declarat res abans d\'inserir. Però els documents sí que tenen camps amb nom i tipus.',
          explica: 'És l\'esquema en lectura (<i>schema-on-read</i>): l\'estructura existeix, però la decideix i la interpreta el programa. Els documents sí que en tenen: dir que «no tenen estructura» és un mite.' }
      ] },
    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'Números que no caben', icona: '📈', xp: 50,
      resum: 'Fes els càlculs de volum de l\'apartat 1.2 i descobreix per què un sol servidor no n\'hi ha prou.',
      intro: 'La web de la cadena vol desar cada clic dels visitants, i els termòmetres de les habitacions envien lectures contínuament. Fes els càlculs amb la calculadora si cal.',
      passos: [
        { tipus: 'number', unitat: 'files al dia',
          enunciat: 'La web té 200.000 visites al dia i cada visita fa, de mitjana, 25 clics. Quantes files de clics es desen cada dia?',
          ok: 5000000,
          pista: 'Multiplica les visites pels clics de cada visita.',
          explica: '200.000 × 25 = 5.000.000 de files cada dia: més de 1.800 milions l\'any.' },
        { tipus: 'number', unitat: 'insercions per segon',
          enunciat: 'Si aquests clics es repartissin igual durant les 24 hores, quantes insercions per segon hauria de fer la base de dades? Arrodoneix a l\'enter més proper.',
          ok: 58,
          pista: 'Un dia té 24 × 60 × 60 = 86.400 segons.',
          explica: '5.000.000 / 86.400 ≈ 57,9. I això és la mitjana: a les hores de més visites en serien moltes més.' },
        { tipus: 'number', unitat: 'files al dia',
          enunciat: 'Els termòmetres de les 2.300 habitacions envien una lectura cada minut. Quantes files de lectures es desen cada dia?',
          ok: 3312000,
          pista: 'Lectures per minut × minuts d\'una hora × hores d\'un dia.',
          explica: '2.300 × 60 × 24 = 3.312.000 files més cada dia.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Amb aquests volums, quina és la solució que acaba sent necessària?',
          ops: ['Repartir les dades i les escriptures entre molts servidors',
                'Normalitzar més les taules per ocupar menys espai',
                'Afegir molts més índexs perquè les insercions vagin més de pressa',
                'Esborrar cada nit les dades del dia anterior'],
          pista: 'Arriba un moment que cap servidor, per gran que sigui, no pot amb tot.',
          explica: 'Quan un sol servidor no pot guardar ni escriure prou de pressa, cal repartir les dades entre molts. Les bases de dades relacionals clàssiques es van dissenyar per a un sol servidor; moltes de no relacionals, per a molts (apartat 3). Els índexs, per cert, fan les insercions <i>més</i> lentes.' }
      ] },
    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'D\'on surt NoSQL', icona: '🕰️', xp: 40,
      resum: 'Ordena la història de les bases de dades no relacionals i relaciona cada fita amb el que va inspirar.',
      intro: 'El nom NoSQL ha tingut dues vides, i les bases de dades no relacionals actuals surten de problemes molt concrets de les grans empreses d\'Internet.',
      passos: [
        { tipus: 'ordena',
          enunciat: 'Ordena aquests fets del més antic al més recent.',
          elements: ['Edgar F. Codd proposa el model relacional',
                     'Carlo Strozzi fa servir el nom NoSQL per a una base de dades relacional sense SQL',
                     'Google publica l\'article de Bigtable',
                     'Amazon publica l\'article de Dynamo',
                     'Facebook allibera Cassandra',
                     'Apareixen MongoDB i Redis i es fa la trobada #nosql',
                     'Surt la versió 1.0 de Neo4j'],
          ok: [0, 1, 2, 3, 4, 5, 6],
          pista: 'El model relacional és de 1970 i el primer ús del nom NoSQL, de 1998. Després ve una fita per any, del 2006 al 2010.',
          explica: '1970 (Codd), 1998 (Strozzi), 2006 (Bigtable), 2007 (Dynamo), 2008 (Cassandra), 2009 (MongoDB, Redis i #nosql) i 2010 (Neo4j 1.0).' },
        { tipus: 'match',
          enunciat: 'Què va aportar o inspirar cada fita?',
          elements: ['Bigtable (Google)', 'Dynamo (Amazon)', 'Cassandra (Facebook)', 'La trobada #nosql del 2009'],
          opcions: ['Les bases de dades de columnes', 'Prioritzar que el servei no caigui mai', 'Combinar les idees de Bigtable i de Dynamo', 'Un nom curt per a un moviment sencer'],
          ok: [0, 1, 2, 3],
          pista: 'Dynamo era el magatzem del carro de la compra: calia que funcionés sempre.',
          explica: 'Bigtable inspira les bases de dades de columnes; Dynamo, la idea de donar servei encara que les dades no estiguin sincronitzades; Cassandra combina les dues, i #nosql va donar nom al moviment.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Com s\'interpreta avui la paraula NoSQL?',
          ops: ['«Not only SQL»: altres eines a més de les relacionals',
                '«No SQL»: cal abandonar les bases de dades relacionals',
                '«New SQL»: una versió nova del llenguatge SQL',
                '«Non-standard SQL»: SQL amb extensions pròpies'],
          pista: 'La mateixa comunitat va canviar el sentit del nom al cap de poc.',
          explica: 'Not only SQL: la idea no és substituir les bases de dades relacionals, sinó tenir eines per als casos en què no són la millor opció.' }
      ] },
    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'Flexible no vol dir sense control', icona: '⚠️', xp: 60,
      resum: 'Descobreix, amb la consola de MongoDB, què passa quan cada programa escriu els camps a la seva manera.',
      intro: 'Diverses persones han anat afegint hotels a la col·lecció <code>hotels</code> sense posar-se d\'acord en el nom dels camps. Vegem-ne les conseqüències.',
      passos: [
        { tipus: 'buckets', grups: ['Esquema en escriptura (MySQL)', 'Esquema en lectura (MongoDB)'],
          enunciat: 'Classifica cada característica segons el tipus d\'esquema.',
          cartes: [['Cal fer CREATE TABLE abans d\'inserir', 0], ['Una fila que no encaixa es rebutja', 0], ['Afegir un camp obliga a fer ALTER TABLE', 0], ['El servidor comprova el tipus de cada columna', 0],
                   ['Cada element pot tenir camps diferents', 1], ['El programa interpreta l\'estructura en llegir', 1], ['Un camp sense valor simplement no hi és', 1], ['Un error al nom d\'un camp passa desapercebut', 1]],
          pista: 'A l\'esquema en escriptura, l\'estructura es comprova quan escrius; a l\'esquema en lectura, la interpreta qui llegeix.',
          explica: 'L\'esquema en lectura dona flexibilitat, però el control que feia el servidor passa al programa. La darrera targeta és la que veuràs ara a la consola.' },
        { tipus: 'custom',
          enunciat: 'Mostra tots els documents de la col·lecció amb <code>db.hotels.find()</code>.',
          crea: C({ motor: 'mongo', dades: DESORDRE, solucio: ['db.hotels.find()'],
            comprova(sim, log) {
              const e = M().darrera(log, 'find', 'hotels');
              if (!e) return buit('Encara no has executat db.hotels.find().');
              if (e.val.length !== 6) return ko('La consulta ha tornat ' + e.val.length + ' documents: fes-la sense filtre.');
              return true;
            } }),
          pista: '<code>db.hotels.find()</code> sense cap filtre.',
          explica: 'Mira bé els camps: tres hotels tenen <code>ciutat</code>, un té <code>Ciutat</code> (amb majúscula) i un altre té <code>poblacio</code>. Per a MongoDB són tres camps diferents.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Ara cerca només els hotels de Palma amb el filtre <code>{ ciutat: "Palma" }</code>.',
          crea: C({ motor: 'mongo', dades: DESORDRE, solucio: ['db.hotels.find({ ciutat: "Palma" })'],
            comprova(sim, log) {
              const e = M().darrera(log, 'find', 'hotels');
              if (!e) return buit('Encara no has fet cap consulta a hotels.');
              if (!M().mateixos(M().ids(e.val), [1, 2, 9])) return ko('Aquesta consulta no és la de l\'enunciat: filtra exactament per { ciutat: "Palma" }.');
              return true;
            } }),
          pista: '<code>db.hotels.find({ ciutat: "Palma" })</code>',
          explica: 'Només surten tres hotels, tot i que a la col·lecció n\'hi ha cinc de Palma.' },
        { tipus: 'number', unitat: 'hotels',
          enunciat: 'Quants hotels de Palma s\'ha deixat la consulta?',
          ok: 2,
          pista: 'Compta els hotels de Palma del primer <code>find()</code> i resta\'n els que ha trobat el segon.',
          explica: 'En falten dos: el que té <code>Ciutat</code> i el que té <code>poblacio</code>. Cap error, cap avís: simplement no surten. Per això MongoDB permet definir regles de validació (apartat 8.6).' }
      ] },
    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'Cada sistema, el seu llenguatge', icona: '🗣️', xp: 50,
      resum: 'Reconeix com es consulta cada sistema i què sacrifiquen per poder repartir les dades.',
      intro: 'No hi ha un llenguatge comú com SQL: cada base de dades no relacional té la seva manera de consultar. Totes aquestes consultes busquen els hotels de Palma.',
      passos: [
        { tipus: 'match',
          enunciat: 'A quin sistema pertany cada consulta?',
          elements: ['SELECT * FROM Hotels WHERE ciutat = \'Palma\'', 'db.hotels.find({ ciutat: "Palma" })', 'SMEMBERS ciutat:Palma:hotels', 'SELECT * FROM hotels_per_ciutat WHERE ciutat = \'Palma\'', 'MATCH (h:Hotel {ciutat: \'Palma\'}) RETURN h'],
          opcions: ['MySQL (SQL)', 'MongoDB (mètodes de JavaScript)', 'Redis (ordres sobre una clau)', 'Cassandra (CQL)', 'Neo4j (Cypher)'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Dues s\'assemblen molt: la de Cassandra consulta una taula pensada per a aquesta pregunta (hotels_per_ciutat). Cypher dibuixa patrons amb parèntesis.',
          explica: 'Cada sistema té el seu llenguatge. CQL s\'assembla a SQL, però és molt més limitat (apartat 2.3). El que aprens d\'un no et serveix directament per als altres.' },
        { tipus: 'tria', opcions: ['Sovint hi renuncien', 'Hi aposten'],
          enunciat: 'Per funcionar en molts servidors, les bases de dades no relacionals sovint renuncien a algunes coses i n\'aposten per unes altres. Què fan amb cadascuna?',
          elements: ['Els JOIN entre col·leccions', 'Guardar les dades en blocs que es llegeixen junts', 'Les transaccions que toquen moltes dades alhora', 'Copiar les dades en diversos servidors', 'Repartir les dades entre màquines', 'Comprovar claus foranes entre col·leccions'],
          ok: [0, 1, 0, 1, 1, 0],
          pista: 'El que és difícil de fer entre màquines diferents s\'acostuma a deixar de banda.',
          explica: 'Un JOIN o una transacció entre dades de servidors diferents són lents i delicats. A canvi, s\'organitzen les dades en blocs (un document, un valor, una partició) que es reparteixen i es copien.' }
      ] },
    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'Mites i realitats', icona: '🧐', xp: 50,
      resum: 'Separa els mites de la realitat i comprova que MySQL també sap treballar amb JSON.',
      intro: 'Al voltant de NoSQL circulen moltes mitges veritats. Aprèn a distingir-les, i recorda que MySQL 8 també té un tipus JSON.',
      passos: [
        { tipus: 'tria', opcions: ['Mite', 'Realitat'],
          enunciat: 'Cada afirmació, és un mite o és realitat?',
          elements: ['Les bases de dades no relacionals no tenen cap estructura.', 'Un document de MongoDB té camps amb nom i amb tipus.', 'MongoDB sempre és més ràpid que MySQL.', 'Llegir una reserva guardada en un sol document pot ser més ràpid que fer set JOIN.', 'SQL ha quedat antic i ja no es demana a les ofertes de feina.', 'MySQL 8 té un tipus JSON on cada fila pot tenir una estructura diferent.', 'MongoDB no té cap manera de combinar dades de dues col·leccions.', 'Dissenyar bé una base de dades documental depèn de com es consultarà.'],
          ok: [0, 1, 0, 1, 0, 1, 0, 1],
          pista: 'Desconfia de les afirmacions amb «sempre», «cap» o «ja no».',
          explica: 'Les bases de dades no relacionals tenen estructura (no la imposa tant el servidor), són ràpides per a allò per a què s\'han dissenyat, i SQL continua sent imprescindible. MongoDB té <code>$lookup</code> (apartat 9) i transaccions.' },
        { tipus: 'buits',
          html: doc("CREATE TABLE Preferencies (codi_client INT PRIMARY KEY, dades JSON);\nINSERT INTO Preferencies VALUES\n  (12, '{\"coixi\": \"ferm\", \"planta\": \"alta\", \"idiomes\": [\"ca\", \"en\"]}'),\n  (47, '{\"bressol\": true}');"),
          enunciat: 'Completa la consulta de MySQL que treu el coixí de cada client (com a text) i si parla anglès.',
          plantilla: 'SELECT codi_client,\n       dades{0}\'$.coixi\' AS coixi,\n       JSON_CONTAINS(dades->\'$.idiomes\', {1}) AS parla_angles\nFROM Preferencies;',
          opcions: [['->>', '->', '::', '=>'], ['\'"en"\'', '\'en\'', '"en"', '[en]']],
          ok: [0, 0],
          pista: '<code>-&gt;&gt;</code> treu el valor com a text (sense cometes). JSON_CONTAINS vol un valor JSON dins d\'un text: una cadena JSON porta les seves cometes dobles.',
          explica: '<code>dades-&gt;&gt;\'$.coixi\'</code> torna <code>ferm</code> i <code>JSON_CONTAINS(…, \'"en"\')</code> comprova si l\'array conté la cadena "en".' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Què torna aquesta consulta a la columna <code>coixi</code> per al client 47?',
          ops: ['NULL, perquè el seu JSON no té cap camp coixi',
                'Un error, perquè les files han de tenir els mateixos camps',
                'Un text buit, perquè el camp no s\'ha omplert',
                'false, perquè el client 47 no té preferència de coixí'],
          pista: 'El client 47 només té el camp bressol.',
          explica: 'Si el camí no existeix, MySQL torna NULL. Cada fila pot tenir un JSON diferent: és l\'esquema flexible dins d\'una base de dades relacional.' }
      ] },
    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'Repte: quan cal anar més enllà', icona: '🧭', xp: 70,
      resum: 'Decideix, per a cada conjunt de dades de la cadena, si un model relacional és suficient.',
      intro: 'Recapitula les tres situacions on el model relacional es complica i aplica-les a casos concrets.',
      passos: [
        { tipus: 'tria', opcions: ['Relacional, sense dubte', 'Val la pena mirar un altre model'],
          enunciat: 'Per a cada conjunt de dades, n\'hi ha prou amb el model relacional o val la pena considerar-ne un altre?',
          elements: ['La facturació de la cadena, amb IVA, pagaments i devolucions', 'Cada clic de les 200.000 visites diàries a la web', 'Les fitxes d\'hotels amb serveis molt diferents (golf, port, spa…)', 'Les reserves i les habitacions lliures per data', 'Les lectures de temperatura de 2.300 habitacions cada minut', 'Els 20 socis i les quotes d\'un club de lectura', 'Els comptes i els permisos del personal dels hotels', 'La sessió de cada visitant de la web, que caduca al cap de 30 minuts'],
          ok: [0, 1, 1, 0, 1, 0, 0, 1],
          pista: 'Busca les tres situacions: estructura variable, lectures d\'un bloc que hem repartit en moltes taules, i volums enormes. Tot el que té diners o places limitades, i tot el que és petit, es queda a MySQL.',
          explica: 'Facturació, reserves, socis i personal són dades estructurades, relacionades i amb regles crítiques. Els clics i les lectures són volums enormes; les fitxes, estructura variable; les sessions, dades que es llegeixen per una clau i caduquen.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'Quina és la frase que resumeix millor l\'apartat?',
          ops: ['El relacional primer; les altres, per a casos concrets',
                'El relacional ha quedat antic i s\'ha de substituir',
                'Les no relacionals són millors perquè no tenen esquema',
                'Cal triar un sol model i fer-lo servir per a totes les dades'],
          pista: 'Recorda el quadre «Per això és la primera opció» de l\'apartat 1.1 i el sentit de «Not only SQL».',
          explica: 'Si les dades tenen una estructura clara, moltes relacions i regles importants, el relacional és gairebé sempre la millor elecció. Les altres eines resolen casos concrets, i sovint conviuen amb MySQL.' },
        { tipus: 'ordena',
          enunciat: 'Ordena les tres situacions en què es complica el model relacional tal com les ha presentat l\'apartat, i acaba amb la conseqüència.',
          elements: ['Dades amb estructura variable', 'Molts JOIN per llegir una sola cosa', 'Volums molt grans', 'Cal repartir les dades entre molts servidors'],
          ok: [0, 1, 2, 3],
          pista: 'Primer, els serveis dels hotels; després, la reserva de vuit taules; després, els clics. La conseqüència va al final.',
          explica: 'Estructura variable, lectures d\'un bloc repartit en moltes taules i volums enormes. L\'última situació obliga a repartir les dades, que és el tema de l\'apartat 3.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primer pas fora de SQL', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '5', nom: 'A mig camí', desc: 'Completa 5 activitats', p: s => [s.n, 5] },
    { id: 'totes', ab: '10', nom: 'Sé per què existeixen', desc: 'Completa les 10 activitats', p: s => [s.n, 10] },
    { id: 'mongosh', ab: '🍃', nom: 'Primeres ordres a mongosh', desc: 'Completa les activitats 4 i 7, amb la consola de MongoDB', p: s => [['a4', 'a7'].filter(x => s.fet(x)).length, 2] },
    { id: 'calcul', ab: '🧮', nom: 'Calculadora de volums', desc: 'L\'activitat 5 sense cap errada', p: s => [s.perfecta('a5') ? 1 : 0, 1] },
    { id: 'historia', ab: '📜', nom: 'Arqueòleg/òloga del NoSQL', desc: 'L\'activitat 6 sense cap errada', p: s => [s.perfecta('a6') ? 1 : 0, 1] },
    { id: 'ull', ab: '👁', nom: 'Ull crític', desc: '3 activitats sense cap errada', p: s => [s.perfectes, 3] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 10 activitats sense cap errada', p: s => [s.perfectes, 10] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'u8-per-que', titol: 'Tema 8 · Activitats 1 · Per què existeixen', nom: 'Activitats 1 · Per què existeixen',
    subtitol: 'Deu activitats per entendre què fa bé el model relacional, on es complica i d\'on surten les bases de dades no relacionals (apartat 8.1).',
    tema: 'Tema 8 · Bases de dades no relacionals · Activitats', curs: ['u8', 'activitats', 'per-que'], A, INSIGNIES, XP_INSIGNIA };
})();
