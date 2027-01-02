/* Tema 8 · Activitats 2 · Els quatre grans tipus (apartat 8.2)
 * Quinze activitats: documents amb una consola de MongoDB simulada, claus, hashes, caducitat, comptadors, rànquings
 * i conjunts amb una consola de Redis simulada, particions i taules per pregunta de Cassandra, patrons de Neo4j
 * (amb un graf que es pot clicar) i com triar el tipus per a cada cas.
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const C = o => (el, H, ctx) => self.U8.consola(o)(el, H, ctx);
  const M = () => self.U8.M;
  const ko = msg => ({ ok: false, msg }), buit = msg => ({ buit: true, msg });
  const doc = s => '<pre class="u8-doc">' + String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>';

  /* ---------- dades de MongoDB: 8 hotels reals de la cadena, amb la forma de l'apartat 2.1 ---------- */
  const HOTELS = [
    { _id: 1, nom: 'Tramuntana Palma Born', cadena: 'Tramuntana Hotels', ciutat: 'Palma', estrelles: 3, tipus: 'urbà', serveis: ['gimnàs', 'restaurant', 'bar', 'wifi', 'mascotes', 'aire condicionat'], contacte: { telefon: '+34 971 154 576', email: 'born1@tramuntanahotels.com' }, habitacions: 40, valoracio: 3.93 },
    { _id: 2, nom: 'Urban Stay Palma Catedral', cadena: 'Urban Stay Hotels', ciutat: 'Palma', estrelles: 4, tipus: 'urbà', serveis: ['piscina', 'gimnàs', 'aparcament', 'restaurant', 'bar', 'servei d\'habitacions', 'wifi', 'aire condicionat'], contacte: { telefon: '+34 971 472 470', email: 'catedral2@urbanstayhotels.com' }, habitacions: 42, valoracio: 3.93 },
    { _id: 9, nom: 'Tramuntana Palma Platja de Palma', cadena: 'Tramuntana Hotels', ciutat: 'Palma', estrelles: 5, tipus: 'boutique', serveis: ['piscina', 'restaurant', 'bar', 'servei d\'habitacions', 'wifi', 'mascotes', 'aire condicionat'], contacte: { telefon: '+34 971 387 074', email: 'platjadepalma9@tramuntanahotels.com' }, habitacions: 12, valoracio: 4.14 },
    { _id: 18, nom: 'Tramuntana Centre històric', cadena: 'Tramuntana Hotels', ciutat: 'Sóller', estrelles: 5, tipus: 'resort', serveis: ['piscina', 'spa', 'gimnàs', 'aparcament', 'restaurant', 'bar', 'servei d\'habitacions', 'wifi', 'aire condicionat'], contacte: { telefon: '+34 971 279 424', email: 'centrehistoric18@tramuntanahotels.com' }, habitacions: 68, valoracio: 3.55 },
    { _id: 19, nom: 'Mirador Port de Sóller', cadena: 'Mirador Boutique Hotels', ciutat: 'Sóller', estrelles: 5, tipus: 'boutique', serveis: ['piscina', 'spa', 'restaurant', 'bar', 'servei d\'habitacions', 'wifi', 'mascotes', 'aire condicionat'], contacte: { telefon: '+34 971 637 265', email: 'portdesoller19@miradorhotels.com' }, habitacions: 16, valoracio: 3.7 },
    { _id: 27, nom: 'Econotel Eivissa Talamanca', cadena: 'Econotel', ciutat: 'Eivissa', estrelles: 3, tipus: 'econòmic', serveis: ['aparcament', 'restaurant', 'wifi', 'mascotes', 'aire condicionat'], contacte: { telefon: '+34 971 691 490', email: 'talamanca27@econotel.es' }, habitacions: 28, valoracio: 2.62 },
    { _id: 36, nom: 'Mediterrània Blava Barcelona Barceloneta', cadena: 'Mediterrània Blava Hotels', ciutat: 'Barcelona', estrelles: 5, tipus: 'resort', serveis: ['piscina', 'spa', 'gimnàs', 'aparcament', 'restaurant', 'bar', 'servei d\'habitacions', 'wifi', 'aire condicionat'], contacte: { telefon: '+34 939 323 304', email: 'barceloneta36@mediterraniablava.com' }, habitacions: 68, valoracio: 4.22 },
    { _id: 44, nom: 'Mediterrània Blava Platja de Llevant', cadena: 'Mediterrània Blava Hotels', ciutat: 'Salou', estrelles: 4, tipus: 'resort', serveis: ['piscina', 'gimnàs', 'aparcament', 'restaurant', 'bar', 'servei d\'habitacions', 'wifi', 'aire condicionat'], contacte: { telefon: '+34 977 095 463', email: 'platjadellevan44@mediterraniablava.com' }, habitacions: 59, valoracio: 3.6 }
  ];
  const RESERVA_210 = { _id: 'RES-2025-000210', hotel: { _id: 2, nom: 'Urban Stay Palma Catedral' }, client: { _id: 793, nom: 'Viatges Garbí S.A.' },
    entrada: 'ISO:2025-03-23T00:00:00Z', sortida: 'ISO:2025-03-28T00:00:00Z',
    habitacions: [{ numero: '402', preu_nit: 258.75 }, { numero: '403', preu_nit: 225 }],
    serveis: [{ nom: 'Esmorzar bufet', quantitat: 40 }, { nom: 'Trasllat privat VIP', quantitat: 2 }], import_final: 2663.8 };
  const DADES = () => ({ hotels: HOTELS, reserves: [RESERVA_210] });
  const MOSTRA = doc('{\n  _id: 2,\n  nom: "Urban Stay Palma Catedral",\n  cadena: "Urban Stay Hotels",\n  ciutat: "Palma",\n  estrelles: 4,\n  tipus: "urbà",\n  serveis: ["piscina", "gimnàs", "aparcament", "restaurant", "bar", …],\n  contacte: { telefon: "+34 971 472 470", email: "catedral2@urbanstayhotels.com" },\n  habitacions: 42,\n  valoracio: 3.93\n}');
  // comprovació d'un find: documents esperats (per _id), camps permesos i, opcionalment, l'ordre
  function findBo(log, ids, o) {
    o = o || {};
    const e = M().darrera(log, o.op || 'find', o.col || 'hotels');
    if (!e) return buit('Encara no has fet cap consulta a la col·lecció ' + (o.col || 'hotels') + '.');
    // si la projecció treu l'_id, els hotels es reconeixen pel nom
    const got = e.val.map(d => d && d._id !== undefined ? M().ids([d])[0] : (HOTELS.find(h => d && h.nom === d.nom) || {})._id);
    if (!M().mateixos(got, ids)) return ko('La teva última consulta ha tornat ' + got.length + (got.length === 1 ? ' document' : ' documents') + ' i n\'hauria de tornar ' + ids.length + '. Revisa el filtre.');
    if (o.ordre && got.join() !== ids.join()) return ko('Surten els documents correctes, però no en l\'ordre que es demana. Fes servir .sort().');
    if (o.camps) {
      const sobren = M().camps(e.val).filter(c => !o.camps.includes(c) && c !== '_id'), falten = o.camps.filter(c => e.val.some(d => !(c in d)));
      if (sobren.length) return ko('Els documents tenen camps que no es demanen (' + sobren.join(', ') + '). Afegeix una projecció com { ' + o.camps.map(c => c + ': 1').join(', ') + ' }.');
      if (falten.length) return ko('Als documents hi falta el camp ' + falten.join(', ') + '.');
    }
    return true;
  }

  /* ---------- dades de Redis ---------- */
  const RANKING = ['ZADD reserves:ranking 91 hotel:1 81 hotel:2 182 hotel:18 131 hotel:36'];
  const clau = (sim, k) => sim.valor(k);
  const darrerR = (log, op, f) => [...log].reverse().find(e => e.ok === true && e.op === op && (!f || f(e))) || null;

  /* ---------- graf per clicar (activitat 14) ---------- */
  const CLIENTS = ['Anna', 'Biel', 'Carla', 'Dani', 'Eva'];
  const HG = [['h19', 'Mirador Port de Sóller'], ['h2', 'Urban Stay Palma Catedral'], ['h32', 'Llevant Resort Cala Rajada'], ['h18', 'Tramuntana Centre històric'], ['h41', 'Econotel Palma Aeroport']];
  const ARESTES = [['Anna', 'h19'], ['Anna', 'h2'], ['Biel', 'h19'], ['Biel', 'h32'], ['Biel', 'h18'], ['Carla', 'h2'], ['Carla', 'h18'], ['Dani', 'h32'], ['Dani', 'h41'], ['Eva', 'h19'], ['Eva', 'h18']];
  function graf(ok) {
    return (el, H) => {
      const W = 680, Hh = 330, y = i => 40 + i * 62, pos = {};
      CLIENTS.forEach((c, i) => { pos[c] = [120, y(i)]; });
      HG.forEach(([id], i) => { pos[id] = [520, y(i)]; });
      const sel = new Set();
      el.innerHTML = '<div class="sim"><svg class="sim-svg" viewBox="0 0 ' + W + ' ' + Hh + '" role="group" aria-label="Graf de clients i hotels. Clica els hotels que recomanaries a l\'Anna.">' +
        ARESTES.map(([a, b]) => '<line x1="' + (pos[a][0] + 52) + '" y1="' + pos[a][1] + '" x2="' + (pos[b][0] - 110) + '" y2="' + pos[b][1] + '" style="stroke:' + (a === 'Anna' ? 'var(--violet)' : 'var(--mute)') + ';stroke-width:' + (a === 'Anna' ? 2.5 : 1.4) + '" marker-end="url(#gfl)"/>').join('') +
        '<text x="' + (W / 2) + '" y="18" text-anchor="middle" class="pet">HA_RESERVAT →</text>' +
        CLIENTS.map(c => '<g><circle cx="' + pos[c][0] + '" cy="' + pos[c][1] + '" r="26" style="fill:' + (c === 'Anna' ? 'var(--violetbg)' : 'var(--tint)') + ';stroke:' + (c === 'Anna' ? 'var(--violet)' : 'var(--line)') + ';stroke-width:2"/><text x="' + pos[c][0] + '" y="' + (pos[c][1] + 4) + '" text-anchor="middle" font-weight="700">' + c + '</text><text x="' + (pos[c][0] - 36) + '" y="' + (pos[c][1] + 4) + '" text-anchor="end" class="pet">:Client</text></g>').join('') +
        HG.map(([id, nom]) => '<g class="gh" data-h="' + id + '" tabindex="0" role="button" aria-pressed="false" aria-label="' + H.esc(nom) + '" style="cursor:pointer"><rect x="' + (pos[id][0] - 110) + '" y="' + (pos[id][1] - 22) + '" width="220" height="44" rx="10" style="fill:var(--card);stroke:var(--gold);stroke-width:2"/><text x="' + pos[id][0] + '" y="' + (pos[id][1] + 5) + '" text-anchor="middle" style="font-size:12.5px">' + H.esc(nom) + '</text></g>').join('') +
        '<defs><marker id="gfl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" style="fill:var(--mute)"/></marker></defs></svg>' +
        '<p class="pet" style="margin:6px 0 0;font-size:13px;color:var(--mute)">Clica un hotel per marcar-lo o desmarcar-lo. Les fletxes lila són les reserves de l\'Anna.</p></div>';
      const gs = [...el.querySelectorAll('.gh')];
      const pinta = () => gs.forEach(g => { const on = sel.has(g.dataset.h); g.setAttribute('aria-pressed', on); g.querySelector('rect').style.fill = on ? 'var(--goldbg)' : 'var(--card)'; g.querySelector('rect').style.strokeWidth = on ? 4 : 2; });
      gs.forEach(g => H.activable(g, () => { const h = g.dataset.h; sel.has(h) ? sel.delete(h) : sel.add(h); pinta(); }));
      return {
        check() {
          if (!sel.size) return buit('Encara no has marcat cap hotel.');
          const bons = [...sel].filter(h => ok.includes(h)).length, sobren = sel.size - bons, falten = ok.length - bons;
          if (!sobren && !falten) return true;
          return ko((falten ? 'En falta ' + falten + '. ' : '') + (sobren ? 'N\'hi ha ' + sobren + ' de marcat' + (sobren > 1 ? 's' : '') + ' que no ' + (sobren > 1 ? 'hi van' : 'hi va') + '.' : ''));
        },
        solucio() { sel.clear(); ok.forEach(h => sel.add(h)); pinta(); },
        fes() { this.solucio(); },
        bloqueja() { gs.forEach(g => { g.style.pointerEvents = 'none'; }); }
      };
    };
  }

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'Quin model és?', icona: '🔎', xp: 40,
      resum: 'Reconeix a quin dels quatre models pertany cada fragment de dades o de consulta.',
      intro: 'Les quatre famílies de bases de dades no relacionals guarden les dades de maneres molt diferents. Aprèn a reconèixer-les d\'un cop d\'ull.',
      passos: [
        { tipus: 'buckets', grups: ['Documental', 'Clau-valor', 'De columnes', 'De grafs'],
          enunciat: 'Classifica cada fragment segons el model de base de dades d\'on surt.',
          cartes: [['{ nom: "Hotel", serveis: ["spa", "bar"] }', 0], ['db.hotels.find({ ciutat: "Palma" })', 0], ['Una col·lecció de fitxes JSON', 0],
                   ['HGET hotel:2 nom', 1], ['sessio:7f3a9c → {"client":1234}', 1], ['ZREVRANGE reserves:ranking 0 2', 1],
                   ['PRIMARY KEY ((codi_client), data_entrada)', 2], ['Una taula per a cada pregunta', 2], ['Files juntes en una partició', 2],
                   ['(c:Client)-[:HA_RESERVAT]->(h:Hotel)', 3], ['Nodes i relacions amb propietats', 3], ['Amics d\'amics d\'amics', 3]],
          pista: 'Documental: fitxes JSON i find. Clau-valor: ordres sobre una clau amb dos punts. Columnes: clau de partició. Grafs: nodes, fletxes i camins.',
          explica: 'Cada model té el seu element bàsic: el document, el parell clau-valor, la fila dins d\'una partició, i el node amb les seves relacions.' },
        { tipus: 'match',
          enunciat: 'Quin és el sistema més conegut de cada model?',
          elements: ['Documental', 'Clau-valor', 'De columnes', 'De grafs'],
          opcions: ['MongoDB', 'Redis', 'Cassandra', 'Neo4j'],
          ok: [0, 1, 2, 3],
          pista: 'Són els quatre que fa servir l\'apartat 2 com a exemple de cada model.',
          explica: 'MongoDB, Redis, Cassandra i Neo4j. N\'hi ha molts d\'altres (Valkey, DynamoDB, HBase, ScyllaDB, Neptune…), però aquests són els més estesos de cada família.' }
      ] },
    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'L\'hotel com a document', icona: '📄', xp: 50,
      resum: 'Relaciona les taules de MySQL amb la forma que prenen dins d\'un document i fes la primera consulta.',
      intro: 'A MySQL, la fitxa d\'un hotel està repartida entre <code>Hotels</code>, <code>Hotels_Serveis</code> i <code>Cadenes_Hoteleres</code>. A MongoDB és un sol document com aquest:' + MOSTRA,
      passos: [
        { tipus: 'match',
          enunciat: 'Com ha quedat cada dada de MySQL dins del document?',
          elements: ['Les files de Hotels_Serveis de l\'hotel', 'Les columnes telefon i email de Hotels', 'El nom de la cadena (taula Cadenes_Hoteleres)', 'La clau primària codi_hotel'],
          opcions: ['Un array de textos (serveis)', 'Un document niuat (contacte)', 'Un text copiat dins de l\'hotel', 'El camp _id del document'],
          ok: [0, 1, 2, 3],
          pista: 'Una llista de valors es converteix en un array; un grup de camps relacionats, en un document niuat.',
          explica: 'El document reuneix en una sola peça el que a MySQL eren tres taules: els serveis en un array, el contacte en un document niuat i el nom de la cadena copiat. El <code>codi_hotel</code> és ara l\'<code>_id</code>.' },
        { tipus: 'custom',
          enunciat: 'A la consola hi ha la col·lecció <code>hotels</code> amb vuit hotels de la cadena. Mostra els hotels de Palma.',
          crea: C({ motor: 'mongo', dades: DADES, solucio: ['db.hotels.find({ ciutat: "Palma" })'], comprova: (sim, log) => findBo(log, [1, 2, 9]) }),
          pista: 'El filtre és un document amb el camp i el valor: <code>db.hotels.find({ ciutat: "Palma" })</code>.',
          explica: 'El filtre de <code>find</code> és un document JSON: l\'equivalent del <code>WHERE ciutat = \'Palma\'</code>. Cada hotel torna sencer, amb els serveis i el contacte, sense cap JOIN.' }
      ] },
    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'De SQL a find', icona: '🔁', xp: 60,
      resum: 'Tradueix tres consultes SQL a MongoDB: filtres, operadors de comparació, projecció, ordre i recompte.',
      intro: 'Els filtres de MongoDB són documents. Per comparar es fan servir operadors que comencen per <code>$</code>: <code>$gt</code> (&gt;), <code>$gte</code> (≥), <code>$lt</code> (&lt;), <code>$lte</code> (≤). El segon argument de <code>find</code> és la projecció: els camps que vols (<code>{ nom: 1 }</code>).',
      passos: [
        { tipus: 'custom',
          enunciat: 'Tradueix: <code>SELECT nom, estrelles FROM Hotels WHERE ciutat = \'Palma\' AND estrelles &gt;= 4;</code>',
          crea: C({ motor: 'mongo', dades: DADES, solucio: ['db.hotels.find({ ciutat: "Palma", estrelles: { $gte: 4 } }, { nom: 1, estrelles: 1 })'],
            comprova: (sim, log) => findBo(log, [2, 9], { camps: ['nom', 'estrelles'] }) }),
          pista: 'Dues condicions al mateix filtre fan un AND. La segona és <code>estrelles: { $gte: 4 }</code>, i la projecció, <code>{ nom: 1, estrelles: 1 }</code>.',
          explica: 'És la consulta de l\'apartat 2.1. L\'<code>_id</code> surt sempre si no el treus amb <code>_id: 0</code>.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Tradueix: <code>SELECT nom, ciutat FROM Hotels WHERE estrelles = 5 ORDER BY nom;</code> (pots deixar o treure l\'<code>_id</code>).',
          crea: C({ motor: 'mongo', dades: DADES, solucio: ['db.hotels.find({ estrelles: 5 }, { _id: 0, nom: 1, ciutat: 1 }).sort({ nom: 1 })'],
            comprova: (sim, log) => findBo(log, [36, 19, 18, 9], { camps: ['nom', 'ciutat'], ordre: true }) }),
          pista: 'Després del <code>find</code> s\'hi encadena <code>.sort({ nom: 1 })</code>: 1 és ascendent i -1, descendent.',
          explica: '<code>.sort()</code> fa d\'<code>ORDER BY</code>. Els quatre hotels de 5 estrelles surten ordenats pel nom.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Tradueix: <code>SELECT COUNT(*) FROM Hotels WHERE tipus = \'resort\';</code>',
          crea: C({ motor: 'mongo', dades: DADES, solucio: ['db.hotels.countDocuments({ tipus: "resort" })'],
            comprova(sim, log) {
              const e = M().darrera(log, ['countDocuments', 'find'], 'hotels');
              if (!e) return buit('Encara no has fet cap consulta.');
              if (e.op === 'find' && Array.isArray(e.val)) return ko('Així veus els documents, però no el número. Fes servir db.hotels.countDocuments({ … }).');
              if (e.val !== 3) return ko('El recompte ha donat ' + e.val + '. Revisa el filtre: tipus ha de ser "resort".');
              return true;
            } }),
          pista: 'Hi ha un mètode que torna directament el nombre de documents que compleixen el filtre: <code>countDocuments</code>.',
          explica: '<code>db.hotels.countDocuments({ tipus: "resort" })</code> torna 3. També es podria fer <code>db.hotels.find({ tipus: "resort" }).count()</code>.' }
      ] },
    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'Dins dels documents', icona: '🪆', xp: 60,
      resum: 'Consulta arrays i documents niuats: serveis, contacte i notació amb punts.',
      intro: 'Dues regles molt útils: si un camp és un array, <code>{ serveis: "spa" }</code> troba els documents on l\'array <b>conté</b> "spa". I per entrar dins d\'un document niuat s\'escriu el camí amb punts i entre cometes: <code>{ "contacte.email": "…" }</code>.',
      passos: [
        { tipus: 'custom',
          enunciat: 'Mostra el nom dels hotels que tenen <b>spa</b> (només el nom, sense <code>_id</code>).',
          crea: C({ motor: 'mongo', dades: DADES, solucio: ['db.hotels.find({ serveis: "spa" }, { _id: 0, nom: 1 })'],
            comprova: (sim, log) => {
              const e = M().darrera(log, 'find', 'hotels');
              if (!e) return buit('Encara no has fet cap consulta.');
              const noms = e.val.map(d => d.nom).sort(), ok = ['Mediterrània Blava Barcelona Barceloneta', 'Mirador Port de Sóller', 'Tramuntana Centre històric'];
              if (noms.join() !== ok.join()) return ko('La consulta ha tornat ' + e.val.length + ' documents i n\'hi ha 3 amb spa.');
              if (M().camps(e.val).join() !== 'nom') return ko('Els documents han de tenir només el camp nom: { _id: 0, nom: 1 }.');
              return true;
            } }),
          pista: '<code>db.hotels.find({ serveis: "spa" }, { _id: 0, nom: 1 })</code>',
          explica: 'Com que <code>serveis</code> és un array, la igualtat vol dir «conté». A MySQL hauria calgut un JOIN amb <code>Hotels_Serveis</code> o un <code>SUM(spa)</code> sobre una columna.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Troba l\'hotel de <b>Sóller</b> que accepta <b>mascotes</b>.',
          crea: C({ motor: 'mongo', dades: DADES, solucio: ['db.hotels.find({ ciutat: "Sóller", serveis: "mascotes" })'], comprova: (sim, log) => findBo(log, [19]) }),
          pista: 'Dues condicions al mateix filtre: la ciutat i que l\'array de serveis contingui "mascotes".',
          explica: 'Només el Mirador Port de Sóller compleix les dues condicions.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Un client ha trucat des del <b>+34 971 691 490</b>. De quin hotel és aquest telèfon? Fes la consulta per <code>contacte.telefon</code>.',
          crea: C({ motor: 'mongo', dades: DADES, solucio: ['db.hotels.find({ "contacte.telefon": "+34 971 691 490" }, { nom: 1 })'], comprova: (sim, log) => findBo(log, [27]) }),
          pista: 'El camí va entre cometes: <code>{ "contacte.telefon": "+34 971 691 490" }</code>.',
          explica: 'És l\'Econotel Eivissa Talamanca. La notació amb punts permet filtrar per qualsevol camp d\'un document niuat.' }
      ] },
    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'Una reserva sencera en un document', icona: '🧳', xp: 60,
      resum: 'Insereix una reserva amb l\'hotel, el client i les habitacions dins del mateix document i consulta-la.',
      intro: 'A la col·lecció <code>reserves</code> hi ha la reserva RES-2025-000210. Cada reserva porta dins l\'hotel i el client (un document niuat) i les habitacions (un array de documents):' + doc('{ _id: "RES-2025-000210",\n  hotel: { _id: 2, nom: "Urban Stay Palma Catedral" },\n  client: { _id: 793, nom: "Viatges Garbí S.A." },\n  entrada: ISODate("2025-03-23"), sortida: ISODate("2025-03-28"),\n  habitacions: [ { numero: "402", preu_nit: 258.75 }, { numero: "403", preu_nit: 225 } ],\n  serveis: [ … ], import_final: 2663.8 }'),
      passos: [
        { tipus: 'custom',
          enunciat: 'Insereix la reserva <code>"RES-2027-000001"</code> de l\'hotel <b>19 (Mirador Port de Sóller)</b> per al client <b>309 (Inversions Horitzó S.L.)</b>, amb una sola habitació, la <b>"101"</b> a <b>180</b> € la nit, i un <code>import_final</code> de <b>900</b>. No cal posar-hi dates ni serveis.',
          crea: C({ motor: 'mongo', dades: DADES,
            solucio: ['db.reserves.insertOne({ _id: "RES-2027-000001", hotel: { _id: 19, nom: "Mirador Port de Sóller" }, client: { _id: 309, nom: "Inversions Horitzó S.L." }, habitacions: [ { numero: "101", preu_nit: 180 } ], import_final: 900 })'],
            comprova(sim) {
              const r = (sim.dades.reserves || []).find(d => d._id === 'RES-2027-000001');
              if (!r) return buit('Encara no hi ha cap reserva amb _id "RES-2027-000001" (recorda posar-li l\'_id, entre cometes).');
              if (!r.hotel || r.hotel._id !== 19 || r.hotel.nom !== 'Mirador Port de Sóller') return ko('El camp hotel ha de ser un document: { _id: 19, nom: "Mirador Port de Sóller" }.');
              if (!r.client || r.client._id !== 309 || r.client.nom !== 'Inversions Horitzó S.L.') return ko('El camp client ha de ser un document: { _id: 309, nom: "Inversions Horitzó S.L." }.');
              if (!Array.isArray(r.habitacions)) return ko('habitacions ha de ser un array, encara que només hi hagi una habitació: [ { … } ].');
              if (r.habitacions.length !== 1 || r.habitacions[0].numero !== '101' || r.habitacions[0].preu_nit !== 180) return ko('L\'array d\'habitacions ha de tenir un sol document: { numero: "101", preu_nit: 180 }.');
              if (r.import_final !== 900) return ko('L\'import_final ha de ser el número 900.');
              return true;
            } }),
          pista: 'Fes-ho per parts: <code>_id: "RES-2027-000001", hotel: { _id: 19, nom: "…" }, client: { … }, habitacions: [ { numero: "101", preu_nit: 180 } ], import_final: 900</code>.',
          explica: 'Una reserva sencera en un sol document: el que a MySQL eren files de <code>Reserves</code> i de <code>Reserves_Habitacions</code>, amb els noms copiats de <code>Hotels</code> i <code>Clients</code>.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Ara mostra les reserves de l\'hotel 19 filtrant pel camp <code>hotel._id</code>.',
          crea: C({ motor: 'mongo', dades: DADES, solucio: ['db.reserves.find({ "hotel._id": 19 })'], comprova: (sim, log) => findBo(log, ['RES-2027-000001'], { col: 'reserves' }) }),
          pista: '<code>db.reserves.find({ "hotel._id": 19 })</code>',
          explica: 'La reserva surt sencera, amb el nom de l\'hotel i del client, sense consultar cap altra col·lecció.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Quin és el preu d\'haver copiat el nom de l\'hotel dins de cada reserva?',
          ops: ['Si l\'hotel canvia de nom, cal canviar totes les reserves',
                'Que MongoDB no deixa consultar els documents niuats',
                'Que les reserves ocupen el doble d\'espai en memòria que a MySQL',
                'Que cada reserva necessita un JOIN per llegir l\'hotel'],
          pista: 'Recorda l\'avantatge principal de la normalització a l\'apartat 1.1.',
          explica: 'Guanyem lectures d\'un sol cop i perdem el «cada fet en un sol lloc». Aquest equilibri és el centre del disseny documental (apartat 8).' }
      ] },
    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'Dissenyar les claus', icona: '🔑', xp: 50,
      resum: 'Posa nom a les claus de Redis seguint la convenció tipus:identificador:detall.',
      intro: 'A Redis només es pot buscar per clau, i per tant el nom de la clau és tot el disseny. La convenció és fer servir parts separades per dos punts: <code>tipus:identificador:detall</code>.',
      passos: [
        { tipus: 'match',
          enunciat: 'Quina clau faries servir per a cada dada?',
          elements: ['La fitxa de l\'hotel 7', 'Les habitacions lliures de l\'hotel 7 la nit del 31/12/2026', 'La sessió del visitant amb la galeta 9b21e', 'Les visites a la pàgina web de l\'hotel 7', 'Els codis dels hotels de Sóller'],
          opcions: ['hotel:7', 'lliures:7:2026-12-31', 'sessio:9b21e', 'visites:hotel:7', 'ciutat:Sóller:hotels'],
          ok: [0, 1, 2, 3, 4],
          pista: 'Primer el tipus de dada, després l\'identificador i, si cal, el detall (una data, un tipus de llista…).',
          explica: 'Són les claus de l\'apartat 2.2 aplicades a l\'hotel 7. Amb un format constant, qualsevol programa sap construir la clau que necessita.' },
        { tipus: 'choice', pos: 0,
          enunciat: 'Per què és tan important triar bé el nom de les claus a Redis?',
          ops: ['Perquè només es pot arribar a les dades a través de la clau',
                'Perquè Redis ordena les claus alfabèticament per guardar-les',
                'Perquè les claus llargues fan que Redis vagi molt més lent',
                'Perquè el nom de la clau decideix el tipus del valor guardat'],
          pista: 'Pensa en com es busca a Redis.',
          explica: 'Redis no pot buscar pel contingut dels valors: si no saps la clau, no pots arribar a la dada. Per això el format de les claus és el disseny.' }
      ] },
    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'La fitxa d\'un hotel a Redis', icona: '🧾', xp: 60,
      resum: 'Fes servir una consola de Redis per guardar i llegir un hash amb HSET, HGET, HINCRBY i HGETALL.',
      intro: 'Un <b>hash</b> de Redis és un objecte d\'un sol nivell: una clau amb diversos camps. <code>HSET clau camp valor camp valor…</code> els guarda, <code>HGET clau camp</code> en llegeix un i <code>HGETALL clau</code> els llegeix tots. Els textos amb espais van entre cometes.',
      passos: [
        { tipus: 'custom',
          enunciat: 'Guarda la fitxa de l\'hotel 18 a la clau <code>hotel:18</code> amb els camps <code>nom</code> (Tramuntana Centre històric), <code>ciutat</code> (Sóller), <code>estrelles</code> (5) i <code>habitacions</code> (68). Després llegeix-ne només la ciutat.',
          crea: C({ motor: 'redis', solucio: ['HSET hotel:18 nom "Tramuntana Centre històric" ciutat Sóller estrelles 5 habitacions 68', 'HGET hotel:18 ciutat'],
            comprova(sim, log) {
              const x = clau(sim, 'hotel:18');
              if (!x) return buit('Encara no existeix la clau hotel:18.');
              if (x.t !== 'hash') return ko('hotel:18 ha de ser un hash (creat amb HSET), i ara és de tipus ' + x.t + '. Esborra-la amb DEL hotel:18 i torna-la a crear.');
              const v = x.v, esp = { nom: 'Tramuntana Centre històric', ciutat: 'Sóller', estrelles: '5', habitacions: '68' };
              for (const [k, val] of Object.entries(esp)) if (v.get(k) !== val) return ko(v.has(k) ? 'El camp ' + k + ' val "' + v.get(k) + '" i hauria de valer "' + val + '".' : 'Al hash hi falta el camp ' + k + '.');
              if (!darrerR(log, 'HGET', e => e.args[0] === 'hotel:18' && e.args[1] === 'ciutat')) return buit('La fitxa és bé. Ara llegeix-ne la ciutat amb HGET.');
              return true;
            } }),
          pista: '<code>HSET hotel:18 nom "Tramuntana Centre històric" ciutat Sóller estrelles 5 habitacions 68</code> i després <code>HGET hotel:18 ciutat</code>.',
          explica: 'HSET ha respost <code>(integer) 4</code>: quatre camps nous. Fixa\'t que a Redis tot són textos: les estrelles es guarden com "5".' },
        { tipus: 'custom', continua: true,
          enunciat: 'L\'hotel ha obert 4 habitacions noves. Suma-les al camp <code>habitacions</code> amb <code>HINCRBY</code> i mostra tota la fitxa amb <code>HGETALL</code>.',
          crea: C({ motor: 'redis', solucio: ['HINCRBY hotel:18 habitacions 4', 'HGETALL hotel:18'],
            comprova(sim, log) {
              const x = clau(sim, 'hotel:18');
              if (!x || x.t !== 'hash') return ko('No trobo el hash hotel:18.');
              if (!darrerR(log, 'HINCRBY')) return buit('Fes servir HINCRBY hotel:18 habitacions 4.');
              if (x.v.get('habitacions') !== '72') return ko('Ara hi ha ' + x.v.get('habitacions') + ' habitacions i n\'hi hauria d\'haver 72 (68 + 4).');
              if (!darrerR(log, 'HGETALL', e => e.args[0] === 'hotel:18')) return buit('Ara mostra tota la fitxa amb HGETALL hotel:18.');
              return true;
            } }),
          pista: '<code>HINCRBY hotel:18 habitacions 4</code> i <code>HGETALL hotel:18</code>.',
          explica: 'HINCRBY suma de manera atòmica, igual que INCR per a les claus simples. HGETALL torna els camps i els valors alternats: nom, valor, nom, valor…' }
      ] },
    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'Sessions que caduquen', icona: '⏳', xp: 70,
      resum: 'Crea una sessió amb caducitat, renova-la i comprova que desapareix sola. El rellotge el controles tu.',
      intro: 'La web guarda la sessió de cada visitant a Redis amb una caducitat de 30 minuts (1.800 segons). La consola té un <b>rellotge simulat</b>: només avança quan prems els botons <b>+10 s</b>, <b>+1 min</b> o <b>+30 min</b>.',
      passos: [
        { tipus: 'custom',
          enunciat: 'Guarda la sessió <code>sessio:9b21e</code> amb el valor <code>{"client":309,"idioma":"ca"}</code> i una caducitat de <b>1800</b> segons. Comprova amb <code>TTL</code> quant li queda.',
          crea: C({ motor: 'redis', solucio: ['SET sessio:9b21e \'{"client":309,"idioma":"ca"}\' EX 1800', 'TTL sessio:9b21e'],
            comprova(sim, log) {
              const x = clau(sim, 'sessio:9b21e');
              if (!x) return buit('Encara no existeix la clau sessio:9b21e (o ja ha caducat).');
              let j = null; try { j = JSON.parse(x.v); } catch (e) { j = null; }
              if (!j || j.client !== 309 || j.idioma !== 'ca') return ko('El valor ha de ser el JSON {"client":309,"idioma":"ca"}. Posa\'l entre cometes simples perquè les dobles formin part del text.');
              if (x.exp == null) return ko('La clau no caduca mai (TTL -1). Afegeix EX 1800 al SET, o fes EXPIRE sessio:9b21e 1800.');
              if (!darrerR(log, 'TTL', e => e.args[0] === 'sessio:9b21e')) return buit('Ara comprova-ho amb TTL sessio:9b21e.');
              return true;
            } }),
          pista: '<code>SET sessio:9b21e \'{"client":309,"idioma":"ca"}\' EX 1800</code> i després <code>TTL sessio:9b21e</code>.',
          explica: 'TTL diu els segons que queden. -1 voldria dir que no caduca mai, i -2 que la clau no existeix.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Avança el rellotge <b>20 minuts</b> sense fer res (un +10 s no compta). Llavors el visitant torna a clicar: renova la caducitat a <b>1800</b> segons amb <code>EXPIRE</code> i comprova-ho amb <code>TTL</code>.',
          crea: C({ motor: 'redis', solucio: ['@1200000', 'EXPIRE sessio:9b21e 1800', 'TTL sessio:9b21e'],
            comprova(sim, log) {
              const rel = log.filter(e => e.op === 'RELLOTGE').reduce((s, e) => s + e.ms, 0);
              const x = clau(sim, 'sessio:9b21e');
              if (!x) return ko('La sessió ja no existeix: ha caducat. Torna a fer el SET del pas anterior i avança només 20 minuts.');
              if (rel < 1140000) return buit('Primer avança el rellotge uns 20 minuts amb els botons de la consola.');
              const ex = darrerR(log, 'EXPIRE', e => e.args[0] === 'sessio:9b21e');
              if (!ex) return buit('Ara renova la caducitat amb EXPIRE sessio:9b21e 1800.');
              if (Math.ceil((x.exp - sim.ara) / 1000) < 1790) return ko('La sessió no té 1800 segons de vida: renova-la just després d\'avançar el rellotge.');
              if (log.indexOf(darrerR(log, 'TTL')) < log.indexOf(ex)) return buit('Comprova amb TTL que torna a tenir 1800 segons.');
              return true;
            } }),
          pista: 'Prem +1 min vint vegades o combina els botons. Després, <code>EXPIRE sessio:9b21e 1800</code> i <code>TTL sessio:9b21e</code>.',
          explica: 'Cada vegada que l\'usuari fa alguna cosa, la web renova la caducitat. Així la sessió només desapareix després de 30 minuts <i>sense activitat</i>.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Ara el visitant se\'n va. Avança el rellotge <b>més de 30 minuts</b> i comprova amb <code>GET</code> que la sessió ha desaparegut tota sola.',
          crea: C({ motor: 'redis', solucio: ['@1800000', 'GET sessio:9b21e'],
            comprova(sim, log) {
              if (clau(sim, 'sessio:9b21e')) return buit('La sessió encara existeix: avança el rellotge fins que passin els 1800 segons.');
              const g = darrerR(log, 'GET', e => e.args[0] === 'sessio:9b21e');
              if (!g || !g.val || !g.val.nil) return buit('Comprova-ho amb GET sessio:9b21e: ha de tornar (nil).');
              return true;
            } }),
          pista: 'Prem +30 min i després <code>GET sessio:9b21e</code>.',
          explica: 'GET torna <code>(nil)</code>: Redis l\'ha esborrada sol. Ningú no ha hagut de programar cap neteja de sessions antigues.' }
      ] },
    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'L\'última habitació', icona: '🛏️', xp: 60,
      resum: 'Fes servir un comptador atòmic per a les habitacions lliures i descobreix què passa quan s\'acaben.',
      intro: 'A la consola, <code>lliures:19:2026-12-31</code> diu quantes habitacions lliures té l\'hotel 19 la nit de Cap d\'Any. <code>DECR</code> hi resta 1 i torna el valor nou, de manera atòmica: dues peticions simultànies no poden restar «a la vegada».',
      passos: [
        { tipus: 'custom',
          enunciat: 'Mira quantes habitacions lliures hi ha amb <code>GET</code>. Dues clientes en reserven una cadascuna: fes baixar el comptador amb <code>DECR</code> fins que quedi a 0.',
          crea: C({ motor: 'redis', dades: ['SET lliures:19:2026-12-31 2'], solucio: ['GET lliures:19:2026-12-31', 'DECR lliures:19:2026-12-31', 'DECR lliures:19:2026-12-31'],
            comprova(sim, log) {
              const x = clau(sim, 'lliures:19:2026-12-31');
              if (!x) return ko('La clau lliures:19:2026-12-31 ja no existeix. Torna-la a crear amb SET lliures:19:2026-12-31 2.');
              if (!log.some(e => e.op === 'DECR' && e.ok)) return buit('Fes servir DECR lliures:19:2026-12-31.');
              if (x.v !== '0') return ko('El comptador val ' + x.v + ' i ha de quedar a 0.');
              return true;
            } }),
          pista: '<code>GET lliures:19:2026-12-31</code> i després <code>DECR lliures:19:2026-12-31</code> dues vegades.',
          explica: 'Cada DECR torna el valor que queda: 1 i després 0.' },
        { tipus: 'custom', continua: true,
          enunciat: 'Una tercera clienta ho intenta: executa <code>DECR</code> una vegada més.',
          crea: C({ motor: 'redis', solucio: ['DECR lliures:19:2026-12-31'],
            comprova(sim, log) {
              if (!log.some(e => e.op === 'DECR' && e.ok)) return buit('Executa DECR lliures:19:2026-12-31 una vegada més.');
              return true;
            } }),
          pista: '<code>DECR lliures:19:2026-12-31</code>',
          explica: 'Redis no sap que un comptador d\'habitacions no pot ser negatiu: simplement resta.' },
        { tipus: 'number', unitat: '',
          enunciat: 'Quin valor ha tornat aquest tercer <code>DECR</code>?',
          ok: -1,
          pista: 'Mira la resposta de la consola, després de <code>(integer)</code>.',
          explica: 'Ha tornat -1. El programa ha de mirar el valor que torna DECR: si és negatiu, no hi havia habitació, i ha de tornar a sumar 1 (INCR) i dir-ho a la clienta.' },
        { tipus: 'choice', pos: 3,
          enunciat: 'On es guarda, en aquesta arquitectura, la reserva de debò (client, dates, import)?',
          ops: ['A MySQL: Redis només accelera la consulta de places lliures',
                'A Redis, dins del mateix comptador de la nit reservada',
                'A Redis, en una clau nova per a cada clienta que reserva',
                'Enlloc: el comptador de Redis ja és tota la informació necessària'],
          pista: 'Recorda l\'explicació del cas 1 de l\'activitat 2.6.',
          explica: 'Redis gairebé mai és l\'única base de dades: el comptador evita milers de consultes per minut a MySQL, però la reserva, amb les seves regles i els seus diners, continua a la base de dades relacional.' }
      ] },
    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'El rànquing en temps real', icona: '🏆', xp: 60,
      resum: 'Actualitza un conjunt ordenat de Redis i consulta\'n els primers amb les puntuacions.',
      intro: 'El conjunt ordenat <code>reserves:ranking</code> guarda, per a cada hotel, el nombre de reserves (la puntuació). Ja conté els quatre hotels de l\'apartat 2.2: hotel:1 (91), hotel:2 (81), hotel:18 (182) i hotel:36 (131).',
      passos: [
        { tipus: 'custom',
          enunciat: 'Una campanya de Nadal ha portat <b>55</b> reserves noves a l\'<code>hotel:36</code>. Actualitza el rànquing amb <code>ZINCRBY</code> i mostra els tres primers amb les seves puntuacions.',
          crea: C({ motor: 'redis', dades: RANKING, solucio: ['ZINCRBY reserves:ranking 55 hotel:36', 'ZREVRANGE reserves:ranking 0 2 WITHSCORES'],
            comprova(sim, log) {
              const x = clau(sim, 'reserves:ranking');
              if (!x || x.t !== 'zset') return ko('No trobo el conjunt ordenat reserves:ranking.');
              const s = x.v.get('hotel:36');
              if (s === 131) return buit('L\'hotel 36 encara té 131 reserves: fes ZINCRBY reserves:ranking 55 hotel:36.');
              if (s !== 186) return ko('L\'hotel 36 té ' + s + ' reserves i n\'hauria de tenir 186 (131 + 55).');
              const z = darrerR(log, 'ZREVRANGE');
              if (!z) return buit('Ara mostra els tres primers amb ZREVRANGE … WITHSCORES.');
              if (!z.args[3] || z.args[3].toUpperCase() !== 'WITHSCORES' || z.args[1] !== '0' || z.args[2] !== '2') return ko('Mostra exactament els tres primers (0 2) i amb les puntuacions (WITHSCORES).');
              return true;
            } }),
          pista: '<code>ZINCRBY reserves:ranking 55 hotel:36</code> i <code>ZREVRANGE reserves:ranking 0 2 WITHSCORES</code> (de 0 a 2 són les tres primeres posicions).',
          explica: 'L\'hotel 36 passa al primer lloc amb 186. ZREVRANGE ordena de més a menys; ZRANGE, de menys a més.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Per què un rànquing així és més còmode a Redis que a MySQL?',
          ops: ['Perquè el conjunt ja es manté ordenat en cada increment',
                'Perquè MySQL no pot sumar valors a una columna',
                'Perquè a MySQL un rànquing obliga a crear una vista',
                'Perquè Redis guarda el rànquing al disc dur i no a la memòria RAM'],
          pista: 'Pensa què hauria de fer MySQL cada vegada que es mostra el rànquing.',
          explica: 'A MySQL caldria un <code>UPDATE</code> i un <code>ORDER BY</code> cada vegada. El conjunt ordenat de Redis es manté sempre ordenat i respon en una fracció de mil·lisegon.' }
      ] },
    /* 11 ----------------------------------------------------------------- */
    { id: 'a11', titol: 'Buscar per valor? Fes-te un índex', icona: '🗃️', xp: 70,
      resum: 'Com que Redis no busca pel valor, crea tu mateix conjunts que facin d\'índex i creua\'ls amb SINTER.',
      intro: 'Redis no té cap ordre per demanar «els hotels de Palma que accepten mascotes». La solució és mantenir conjunts (<code>SADD</code>) amb els codis dels hotels de cada ciutat i de cada servei, i creuar-los amb <code>SINTER</code> (la intersecció). Aquestes són les dades:' +
        '<div class="tw"><table><thead><tr><th>Hotel</th><th>Ciutat</th><th>Accepta mascotes</th></tr></thead><tbody>' +
        [[1, 'Palma', 'sí'], [2, 'Palma', 'no'], [9, 'Palma', 'sí'], [18, 'Sóller', 'no'], [19, 'Sóller', 'sí'], [27, 'Eivissa', 'sí']].map(r => '<tr><td>' + r.join('</td><td>') + '</td></tr>').join('') + '</tbody></table></div>',
      passos: [
        { tipus: 'custom',
          enunciat: 'Crea el conjunt <code>ciutat:Palma:hotels</code> amb els codis dels hotels de Palma i el conjunt <code>servei:mascotes:hotels</code> amb els dels hotels que accepten mascotes. Després, fes <code>SINTER</code> dels dos.',
          crea: C({ motor: 'redis', solucio: ['SADD ciutat:Palma:hotels 1 2 9', 'SADD servei:mascotes:hotels 1 9 19 27', 'SINTER ciutat:Palma:hotels servei:mascotes:hotels'],
            comprova(sim, log) {
              const mira = (k, ok) => { const x = clau(sim, k); if (!x) return buit('Encara no existeix el conjunt ' + k + '.'); if (x.t !== 'set') return ko(k + ' ha de ser un conjunt (SADD).'); const v = x.v.slice().sort((a, b) => a - b).join(' '); return v === ok ? null : ko(k + ' conté ' + (v || 'res') + ' i hauria de contenir ' + ok + '.'); };
              const r = mira('ciutat:Palma:hotels', '1 2 9') || mira('servei:mascotes:hotels', '1 9 19 27');
              if (r) return r;
              const s = darrerR(log, 'SINTER');
              if (!s) return buit('Els conjunts són bé. Ara creua\'ls amb SINTER.');
              if (s.val.arr.map(x => x.bulk).sort().join() !== '1,9') return ko('El SINTER no ha tornat els hotels 1 i 9: posa-hi els dos conjunts.');
              return true;
            } }),
          pista: '<code>SADD ciutat:Palma:hotels 1 2 9</code>, <code>SADD servei:mascotes:hotels 1 9 19 27</code> i <code>SINTER ciutat:Palma:hotels servei:mascotes:hotels</code>.',
          explica: 'SINTER torna 1 i 9. Has construït a mà el que a MySQL faria un <code>WHERE</code> amb un índex.' },
        { tipus: 'custom', continua: true,
          enunciat: 'L\'hotel 2 comença a acceptar mascotes. Actualitza l\'índex i torna a fer la consulta.',
          crea: C({ motor: 'redis', solucio: ['SADD servei:mascotes:hotels 2', 'SINTER ciutat:Palma:hotels servei:mascotes:hotels'],
            comprova(sim, log) {
              const x = clau(sim, 'servei:mascotes:hotels');
              if (!x || !x.v.includes('2')) return buit('L\'hotel 2 encara no és al conjunt servei:mascotes:hotels.');
              const s = darrerR(log, 'SINTER');
              if (!s) return buit('Torna a fer el SINTER.');
              if (s.val.arr.map(x => x.bulk).sort().join() !== '1,2,9') return ko('L\'últim SINTER ha de tornar 1, 2 i 9.');
              return true;
            } }),
          pista: '<code>SADD servei:mascotes:hotels 2</code> i torna a fer el <code>SINTER</code>.',
          explica: 'Ara surten tres hotels. Però fixa\'t: si el programa s\'oblida d\'actualitzar el conjunt, l\'índex queda malament i Redis no ho sabrà mai.' },
        { tipus: 'choice', pos: 2,
          enunciat: 'Qui s\'encarrega de mantenir al dia aquests conjunts quan canvien les dades?',
          ops: ['El programa, cada vegada que modifica un hotel',
                'Redis, que els recalcula quan canvien els hashes',
                'Un índex que Redis crea quan fas el primer SINTER',
                'Ningú: els conjunts caduquen i es tornen a crear'],
          pista: 'Redis no sap res del contingut dels valors.',
          explica: 'És el preu de la clau-valor: tot el que no sigui llegir per clau ho ha de preparar i mantenir el programa. Per això Redis gairebé sempre acompanya una altra base de dades.' }
      ] },
    /* 12 ----------------------------------------------------------------- */
    { id: 'a12', titol: 'Cassandra: partició i ordre', icona: '📦', xp: 60,
      resum: 'Completa una taula de Cassandra i decideix quines consultes accepta i quines no.',
      intro: 'A Cassandra, la clau primària té dues parts: la <b>clau de partició</b> (entre els parèntesis interiors), que decideix a quin servidor va cada fila, i les <b>columnes d\'ordenació</b>, que decideixen l\'ordre dins de la partició. El <code>WHERE</code> només pot filtrar per la clau de partició i, dins d\'ella, per les columnes d\'ordenació.',
      passos: [
        { tipus: 'buits',
          enunciat: 'Completa la taula per a la pregunta «les reserves d\'un hotel, de la més recent a la més antiga».',
          plantilla: 'CREATE TABLE reserves_per_hotel (\n  codi_hotel    int,\n  data_entrada  date,\n  codi          text,\n  client        text,\n  import_final  decimal,\n  PRIMARY KEY (({0}), {1}, codi)\n) WITH CLUSTERING ORDER BY ({2} {3}, codi ASC);',
          opcions: [['codi_hotel', 'data_entrada', 'codi', 'client'], ['data_entrada', 'codi_hotel', 'import_final', 'client'], ['data_entrada', 'codi_hotel', 'import_final', 'client'], ['DESC', 'ASC', 'UP', 'DOWN']],
          ok: [0, 0, 0, 0],
          pista: 'La pregunta es fa sempre «per hotel»: aquesta és la partició. Dins de cada hotel, s\'ordena per data, de més recent a més antiga.',
          explica: 'Totes les reserves d\'un hotel queden juntes en una partició i ja ordenades per data descendent: la consulta només ha de llegir-les en ordre.' },
        { tipus: 'tria', opcions: ['Cassandra l\'accepta', 'Cassandra la rebutja'],
          html: doc('PRIMARY KEY ((codi_client), data_entrada, codi)   -- taula reserves_per_client'),
          enunciat: 'Aquestes consultes són sobre <code>reserves_per_client</code>. Quines accepta Cassandra?',
          elements: ['<code>WHERE codi_client = 309</code>', '<code>WHERE hotel = \'Urban Stay Palma Catedral\'</code>', '<code>WHERE codi_client = 309 AND data_entrada &gt;= \'2026-01-01\'</code>', '<code>WHERE data_entrada = \'2026-04-30\'</code>', '<code>WHERE codi_client IN (309, 412)</code>', '<code>WHERE import_final &gt; 500</code>'],
          ok: [0, 1, 0, 1, 0, 1],
          pista: 'Sense la clau de partició, Cassandra hauria de llegir tots els servidors: dona un error que recomana no fer-ho (ALLOW FILTERING).',
          explica: 'Les consultes acceptades diuen quina partició (o quines) cal llegir. Filtrar per l\'hotel, la data sola o l\'import obligaria a recórrer totes les particions de tot el clúster.' }
      ] },
    /* 13 ----------------------------------------------------------------- */
    { id: 'a13', titol: 'Una taula per a cada pregunta', icona: '🗂️', xp: 60,
      resum: 'Dissenya a partir de les preguntes i calcula el preu de duplicar les dades.',
      intro: 'A Cassandra no hi ha JOIN i es dissenya a partir de les preguntes: cada consulta important té la seva taula, i les dades es copien a totes les que les necessiten.',
      passos: [
        { tipus: 'match',
          enunciat: 'Quina taula (i clau de partició) respon cada pregunta?',
          elements: ['Les reserves d\'un client, de la més recent a la més antiga', 'Les reserves d\'un hotel en un mes', 'Les lectures d\'un termòmetre durant un dia', 'Els missatges d\'una conversa amb un client'],
          opcions: ['reserves_per_client ((codi_client), data_entrada)', 'reserves_per_hotel_mes ((codi_hotel, mes), data_entrada)', 'lectures_per_sensor ((sensor, dia), hora)', 'missatges_per_conversa ((conversa), enviat)'],
          ok: [0, 1, 2, 3],
          pista: 'La clau de partició és allò que la pregunta fixa: el client, l\'hotel i el mes, el sensor i el dia, la conversa.',
          explica: 'Cada taula porta a la clau de partició el que la pregunta concreta. Partir per hotel i mes, o per sensor i dia, evita particions enormes.' },
        { tipus: 'number', unitat: 'escriptures',
          enunciat: 'Cada reserva s\'escriu a tres taules: per client, per hotel i mes, i per data d\'entrada. Quantes escriptures calen per guardar les 5.879 reserves de la cadena?',
          ok: 17637,
          pista: 'Cada reserva es multiplica per les taules on s\'escriu.',
          explica: '5.879 × 3 = 17.637. A Cassandra les escriptures són molt ràpides, i aquesta duplicació és la manera normal de treballar.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'Un client canvia de nom i el nom és copiat a les tres taules. Què cal fer?',
          ops: ['Actualitzar-lo a les tres taules des del programa',
                'Res: Cassandra propaga el canvi amb una clau forana',
                'Esborrar el client i tornar-lo a crear amb el nom nou',
                'Fer un JOIN entre les tres taules per actualitzar-les'],
          pista: 'Cassandra no té JOIN ni claus foranes.',
          explica: 'Qui duplica les dades és responsable de mantenir-les. Per això aquest model encaixa amb dades que no canvien gaire un cop escrites: lectures, registres, missatges.' }
      ] },
    /* 14 ----------------------------------------------------------------- */
    { id: 'a14', titol: 'Neo4j: segueix les relacions', icona: '🕸️', xp: 70,
      resum: 'Fes a mà una recomanació seguint el graf i completa la consulta Cypher que la fa.',
      intro: 'Al graf hi ha cinc clients i cinc hotels, i una fletxa <code>HA_RESERVAT</code> per a cada reserva. Volem recomanar hotels a l\'<b>Anna</b> amb la idea de l\'apartat 2.4: «els clients que han estat on ha estat ella, on més han estat?».',
      passos: [
        { tipus: 'custom',
          enunciat: 'Marca els hotels que recomanaries a l\'Anna: els que han reservat els clients que comparteixen algun hotel amb ella, sense comptar els que ella ja coneix.',
          crea: graf(['h18', 'h32']),
          pista: 'Primer mira els dos hotels de l\'Anna. Després, quins clients hi han estat. Finalment, on més han estat aquests clients.',
          explica: 'Biel i Eva comparteixen el Mirador Port de Sóller amb l\'Anna, i la Carla, l\'Urban Stay Palma Catedral. Entre tots tres han estat al Tramuntana Centre històric i al Llevant Resort Cala Rajada. L\'Econotel Palma Aeroport no surt: només hi ha estat el Dani, que no comparteix cap hotel amb l\'Anna.' },
        { tipus: 'number', unitat: 'clients',
          enunciat: 'Quants clients diferents «voten» pel Tramuntana Centre històric?',
          ok: 3,
          pista: 'Compta els clients connectats amb l\'Anna a través d\'un hotel que també han reservat el Tramuntana Centre històric.',
          explica: 'Biel, Carla i Eva: 3 vots. El Llevant Resort Cala Rajada només en té 1 (el Biel). És el <code>count(DISTINCT c)</code> de la consulta de l\'apartat 2.4.' },
        { tipus: 'buits',
          enunciat: 'Completa la consulta Cypher que fa aquesta recomanació.',
          plantilla: 'MATCH (a:Client {nom: \'Anna\'})-[:{0}]->(h:Hotel)<-[:HA_RESERVAT]-(c:Client)-[:HA_RESERVAT]->(rec:Hotel)\nWHERE NOT (a)-[:HA_RESERVAT]->(rec)\nRETURN rec.nom AS hotel, {1}(DISTINCT c) AS vots\nORDER BY vots {2}',
          opcions: [['HA_RESERVAT', 'Hotel', 'Client', 'MATCH'], ['count', 'sum', 'max', 'avg'], ['DESC', 'ASC', 'UP', 'BY']],
          ok: [0, 0, 0],
          pista: 'Tot el camí fa servir la mateixa relació. Volem comptar clients i ordenar de més vots a menys.',
          explica: 'El patró es llegeix com el dibuix: l\'Anna reserva un hotel, un altre client ha reservat el mateix hotel i també un altre. A SQL serien diversos JOIN de <code>Reserves</code> amb ella mateixa.' }
      ] },
    /* 15 ----------------------------------------------------------------- */
    { id: 'a15', titol: 'Repte: quin tipus per a cada cas?', icona: '🧩', xp: 80,
      resum: 'Tria el model adequat per a vuit situacions noves i repassa la taula comparativa.',
      intro: 'Per a cada cas, pensa quina pregunta es farà més sovint i com es llegiran les dades: per clau, com a fitxa completa, en grans quantitats ordenades en el temps o seguint relacions. «Relacional» també és una resposta vàlida.',
      passos: [
        { tipus: 'tria', opcions: ['Relacional', 'Documental', 'Clau-valor', 'De columnes', 'De grafs'],
          enunciat: 'Quin model triaries per a cada cas?',
          elements: ['El carro de la compra d\'una botiga en línia, que desapareix si no es torna en 2 hores',
                     'El catàleg d\'una botiga d\'electrònica, on cada producte té característiques diferents',
                     'Els clics dels visitants de la web, consultats sempre per visitant i per dia',
                     'Detectar comptes que comparteixen telèfon, adreça o targeta amb un compte fraudulent',
                     'Els pagaments i les devolucions de les reserves',
                     'El comptador de visites en directe de la pàgina de cada hotel',
                     'Els perfils dels usuaris d\'una aplicació, amb preferències molt diferents entre ells',
                     'Rutes de transport entre l\'aeroport i els hotels, amb transbords'],
          ok: [2, 1, 3, 4, 0, 2, 1, 4],
          pista: 'Caducitat o comptador: clau-valor. Fitxa variable: documental. Moltes dades en el temps, per clau: columnes. Camins: grafs. Diners: relacional.',
          explica: 'Carro i comptador es llegeixen per clau i són ràpids i efímers; catàleg i perfils són fitxes variables; els clics són escriptures massives per visitant i dia; el frau i les rutes són camins; els pagaments necessiten transaccions i integritat.' },
        { tipus: 'match',
          enunciat: 'Quin és el punt fort de cada model segons la taula comparativa?',
          elements: ['Relacional', 'Documental', 'Clau-valor', 'De columnes', 'De grafs'],
          opcions: ['Integritat i qualsevol pregunta', 'Fitxes completes i flexibles', 'Velocitat i caducitat', 'Escriptures massives', 'Camins i connexions'],
          ok: [0, 1, 2, 3, 4],
          pista: 'És la fila «Punt fort» de la taula de l\'apartat 2.5.',
          explica: 'Cada model és molt bo en una cosa i paga un preu en les altres. Per això en una aplicació gran sovint en conviuen diversos (apartat 3.5).' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primer tipus', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '8', nom: 'A mig camí', desc: 'Completa 8 activitats', p: s => [s.n, 8] },
    { id: 'totes', ab: '15', nom: 'Quatre models, cap secret', desc: 'Completa les 15 activitats', p: s => [s.n, 15] },
    { id: 'mongo', ab: '🍃', nom: 'Documentalista', desc: 'Completa les activitats de MongoDB (2 a 5)', p: s => [['a2', 'a3', 'a4', 'a5'].filter(x => s.fet(x)).length, 4] },
    { id: 'redis', ab: '⚡', nom: 'Mestre/a de les claus', desc: 'Completa les activitats de Redis (6 a 11)', p: s => [['a6', 'a7', 'a8', 'a9', 'a10', 'a11'].filter(x => s.fet(x)).length, 6] },
    { id: 'rellotge', ab: '⏳', nom: 'Guardià/ana del temps', desc: 'L\'activitat 8 (sessions que caduquen) sense cap errada', p: s => [s.perfecta('a8') ? 1 : 0, 1] },
    { id: 'particio', ab: '📦', nom: 'Bon/a partidor/a', desc: 'Les activitats 12 i 13 (Cassandra) sense cap errada', p: s => [['a12', 'a13'].filter(x => s.perfecta(x)).length, 2] },
    { id: 'graf', ab: '🕸️', nom: 'Teixidor/a de grafs', desc: 'L\'activitat 14 (Neo4j) sense cap errada', p: s => [s.perfecta('a14') ? 1 : 0, 1] },
    { id: 'ull', ab: '👁', nom: 'Ull de consola', desc: '5 activitats sense cap errada', p: s => [s.perfectes, 5] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 15 activitats sense cap errada', p: s => [s.perfectes, 15] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'u8-tipus', titol: 'Tema 8 · Activitats 2 · Els quatre grans tipus', nom: 'Activitats 2 · Els quatre grans tipus',
    subtitol: 'Quinze activitats per treballar amb documents, claus, particions i grafs, amb consoles de MongoDB i de Redis simulades (apartat 8.2).',
    tema: 'Tema 8 · Bases de dades no relacionals · Activitats', curs: ['u8', 'activitats', 'tipus'], A, INSIGNIES, XP_INSIGNIA };
})();
