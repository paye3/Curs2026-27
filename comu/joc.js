/* Experiència, rangs i insígnies comuns a tot el mòdul de Bases de Dades.
 * Cada sèrie (Hotel SQL i cada grup d'activitats) calcula la seva XP i la desa al seu resum.
 * El rang de l'alumne es calcula amb la suma de totes, més l'XP de les insígnies del mòdul.
 *
 * Pressupost d'experiència (màxims, per dimensionar l'escala de rangs):
 *   Hotel SQL (349 exercicis) ................................ 8.850 XP
 *   Tema 6: Activitats 1 a 6 (98 activitats, amb insígnies) .. ~9.800 XP
 *   Tema 7: Activitats 1 (10 activitats, amb insígnies) ....... ~1.060 XP
 *   Tema 7: Activitats 2 (50 activitats de triggers) .......... ~3.160 XP
 *   Tema 7: Activitats 3 (50 activitats de procediments) ...... ~3.780 XP
 *   Tema 7: Activitats 4 (50 activitats de funcions) .......... ~3.920 XP
 *   Tema 7: Activitats 5 (35 de cursors i esdeveniments) ...... ~3.420 XP
 *   Tema 8: Activitats 1 a 3 (45 activitats, amb insígnies) .. ~4.640 XP
 *   Insígnies del mòdul (24) ................................. 6.950 XP
 *   Resta del Tema 8 (prevista) .............................. ~4.000 XP
 * L'últim rang (41.000 XP) només s'assoleix amb gairebé tot el mòdul fet.
 *
 * Cada mòdul té el seu rang: Bases de dades (bd) i Llenguatge de marques (lm). Les sèries de LM tenen ids que
 * comencen per «lm» (lm3-introduccio…). Les funcions accepten el mòdul com a últim paràmetre (per defecte, bd).
 *
 * Ús: self.JOC.rankOf(xp), self.JOC.info(xp)
 *     self.JOC.xpCurs(api, token) -> { 'hotel-sql': 1200, 'u6-normalitzar': 140, ..., modul: 200 } o null
 *     self.JOC.estatCurs(api, token) -> { xp, det, insignies: [{ id, ab, nom, desc, xp, ok, prog: [actual, objectiu] }] } o null */
(function () {
  const RANKS = [
    [0, 'Becari/ària'], [100, 'Mosso/a d\'equipatges'], [250, 'Grum'], [500, 'Recepcionista'], [800, 'Recepcionista sènior'],
    [1200, 'Conserge'], [1700, 'Cap de recepció'], [2300, 'Governant/a'], [3000, 'Maître'], [3800, 'Cap de departament'],
    [4700, 'Sotsdirector/a'], [5700, 'Director/a d\'hotel'], [6800, 'Director/a de resort'], [8000, 'Director/a de cadena'],
    [9500, 'Director/a regional'], [11000, 'Director/a d\'operacions'], [13000, 'Director/a general'], [15000, 'Conseller/a delegat/da'],
    [17500, 'Membre del consell d\'administració'], [20000, 'Propietari/ària de la cadena'], [23000, 'Magnat/ssa de l\'hoteleria'],
    [26000, 'Llegenda de l\'hoteleria'], [29000, 'Ambaixador/a del turisme'], [32000, 'Fundador/a d\'un imperi hoteler'],
    [35000, 'Icona mundial de l\'hostaleria'], [38000, 'Mite de l\'hostaleria'], [41000, 'Immortal de l\'hostaleria']
  ];
  const RANKS_LM = [
    [0, 'Visitant'], [100, 'Aprenent d\'HTML'], [250, 'Maquetador/a en pràctiques'], [500, 'Maquetador/a'], [800, 'Estilista CSS'],
    [1200, 'Dissenyador/a web júnior'], [1700, 'Programador/a JavaScript júnior'], [2300, 'Desenvolupador/a front-end júnior'], [3000, 'Desenvolupador/a front-end'],
    [3800, 'Especialista en accessibilitat'], [4700, 'Desenvolupador/a front-end sènior'], [5700, 'Integrador/a web'], [6800, 'Enginyer/a d\'interfícies'],
    [8000, 'Arquitecte/a front-end'], [9500, 'Cap de desenvolupament web'], [11000, 'Consultor/a web'], [13000, 'Director/a tècnic/a'],
    [15000, 'Referent del front-end'], [17500, 'Ponent de congressos web'], [20000, 'Autor/a de llibreries'], [23000, 'Mestre/a del web'],
    [26000, 'Llegenda del front-end'], [29000, 'Arquitecte/a de la web'], [32000, 'Icona del web'], [35000, 'Mite del web'],
    [38000, 'Pioner/a del web'], [41000, 'Immortal del web']
  ];
  const NOMS = { 'hotel-sql': 'Hotel SQL', 'u6-normalitzar': 'Tema 6 · Activitats 1', 'u6-dependencies': 'Tema 6 · Activitats 2', 'u6-formes-normals': 'Tema 6 · Activitats 3', 'u6-pas-a-pas': 'Tema 6 · Activitats 4', 'u6-exportacio': 'Tema 6 · Activitats 5', 'u6-importacio': 'Tema 6 · Activitats 6', 'u7-vistes': 'Tema 7 · Activitats 1', 'u7-triggers': 'Tema 7 · Activitats 2', 'u7-procediments': 'Tema 7 · Activitats 3', 'u7-funcions': 'Tema 7 · Activitats 4', 'u7-ampliacio': 'Tema 7 · Activitats 5', 'u8-per-que': 'Tema 8 · Activitats 1', 'u8-tipus': 'Tema 8 · Activitats 2', 'u8-per-dins': 'Tema 8 · Activitats 3', 'lm3-introduccio': 'JavaScript · Activitats 1', 'lm3-arrays': 'JavaScript · Activitats 2', 'lm3-funcions': 'JavaScript · Activitats 3', 'lm3-matrius': 'JavaScript · Activitats 4', 'lm3-date': 'JavaScript · Activitats 5', 'lm3-bones': 'JavaScript · Activitats 6', modul: 'Insígnies del mòdul', 'modul-lm': 'Insígnies del mòdul' };
  // a quin mòdul pertany cada clau de l'XP
  const MODUL = k => k === 'modul-lm' || /^lm/.test(k) ? 'lm' : 'bd';
  // nombre d'exercicis o activitats de cada sèrie (per saber si està completa)
  const SERIES = { 'hotel-sql': 349, 'u6-normalitzar': 10, 'u6-dependencies': 13, 'u6-formes-normals': 20, 'u6-pas-a-pas': 20, 'u6-exportacio': 15, 'u6-importacio': 20, 'u7-vistes': 10, 'u7-triggers': 50, 'u7-procediments': 50, 'u7-funcions': 50, 'u7-ampliacio': 35, 'u8-per-que': 10, 'u8-tipus': 15, 'u8-per-dins': 20, 'lm3-introduccio': 10, 'lm3-arrays': 13, 'lm3-funcions': 15, 'lm3-matrius': 15, 'lm3-date': 15, 'lm3-bones': 20 };
  const U6 = ['u6-normalitzar', 'u6-dependencies', 'u6-formes-normals', 'u6-pas-a-pas', 'u6-exportacio', 'u6-importacio'];
  const U7 = ['u7-vistes', 'u7-triggers', 'u7-procediments', 'u7-funcions', 'u7-ampliacio'];
  const U8 = ['u8-per-que', 'u8-tipus', 'u8-per-dins'];
  const ACTS = Object.keys(SERIES).filter(k => k !== 'hotel-sql' && MODUL(k) === 'bd');   // totes les sèries d'activitats de BD
  const LM = Object.keys(SERIES).filter(k => MODUL(k) === 'lm');
  const fets = (d, id) => { const x = d && d[id]; return x ? +(id === 'hotel-sql' ? x.resolts : x.fets) || 0 : 0; };
  const complet = (d, id) => fets(d, id) >= SERIES[id];
  const sumaDe = (llista, d, camp) => llista.reduce((s, k) => s + (+(d && d[k] && d[k][camp]) || 0), 0);
  const sumaU6 = (d, camp) => sumaDe(U6, d, camp), sumaActs = (d, camp) => sumaDe(ACTS, d, camp);
  const INSIGNIES_MODUL = [
    { id: 'primer-pas', ab: '👣', nom: 'Primer pas', desc: 'Resol el primer exercici o la primera activitat del mòdul', xp: 50, p: d => [Object.keys(SERIES).some(k => MODUL(k) === 'bd' && fets(d, k) > 0) ? 1 : 0, 1] },
    { id: 'hotel100', ab: '🛎', nom: 'Hoste habitual', desc: 'Resol 100 exercicis de Hotel SQL', xp: 150, p: d => [Math.min(fets(d, 'hotel-sql'), 100), 100] },
    { id: 'hotel-complet', ab: '🏨', nom: 'Hotel ple', desc: 'Resol tots els exercicis de Hotel SQL', xp: 500, p: d => [fets(d, 'hotel-sql'), SERIES['hotel-sql']] },
    { id: 'normalitzador', ab: '📐', nom: 'Normalitzador/a', desc: 'Completa les Activitats 1 a 4 del Tema 6 (normalització)', xp: 400, p: d => [U6.slice(0, 4).filter(k => complet(d, k)).length, 4] },
    { id: 'dades-viatgeres', ab: '🚚', nom: 'Dades viatgeres', desc: 'Completa les Activitats 5 i 6 del Tema 6 (exportació i importació)', xp: 300, p: d => [U6.slice(4).filter(k => complet(d, k)).length, 2] },
    { id: 'tema6', ab: '6️⃣', nom: 'Tema 6 superat', desc: 'Completa totes les activitats del Tema 6', xp: 500, p: d => [U6.filter(k => complet(d, k)).length, U6.length] },
    { id: 'finestres', ab: '🪟', nom: 'Finestres a les dades', desc: 'Completa les Activitats 1 del Tema 7 (vistes)', xp: 250, p: d => [complet(d, 'u7-vistes') ? 1 : 0, 1] },
    { id: 'vista-d-aguila', ab: '🦅', nom: 'Vista d\'àguila', desc: 'Les 10 activitats de vistes sense cap errada', xp: 200, p: d => [Math.min(+(d && d['u7-vistes'] && d['u7-vistes'].perfectes) || 0, 10), 10] },
    { id: 'efecte-domino', ab: '⚡', nom: 'Efecte dominó', desc: 'Completa les Activitats 2 del Tema 7 (triggers)', xp: 400, p: d => [Math.min(fets(d, 'u7-triggers'), 50), 50] },
    { id: 'gallet-fi', ab: '🎯', nom: 'Gallet fi', desc: '35 activitats de triggers sense cap errada', xp: 250, p: d => [Math.min(+(d && d['u7-triggers'] && d['u7-triggers'].perfectes) || 0, 35), 35] },
    { id: 'a-la-carta', ab: '📞', nom: 'A la carta', desc: 'Completa les Activitats 3 del Tema 7 (procediments emmagatzemats)', xp: 400, p: d => [Math.min(fets(d, 'u7-procediments'), 50), 50] },
    { id: 'sense-esquerdes', ab: '🧱', nom: 'Sense esquerdes', desc: '35 activitats de procediments sense cap errada', xp: 250, p: d => [Math.min(+(d && d['u7-procediments'] && d['u7-procediments'].perfectes) || 0, 35), 35] },
    { id: 'una-regla', ab: '📍', nom: 'Una regla, un lloc', desc: 'Completa les Activitats 4 del Tema 7 (funcions emmagatzemades)', xp: 400, p: d => [Math.min(fets(d, 'u7-funcions'), 50), 50] },
    { id: 'calcul-exacte', ab: '🧮', nom: 'Càlcul exacte', desc: '35 activitats de funcions sense cap errada', xp: 250, p: d => [Math.min(+(d && d['u7-funcions'] && d['u7-funcions'].perfectes) || 0, 35), 35] },
    { id: 'rellotger', ab: '⏰', nom: 'Rellotger/a', desc: 'Completa les Activitats 5 del Tema 7 (cursors i esdeveniments)', xp: 300, p: d => [Math.min(fets(d, 'u7-ampliacio'), 35), 35] },
    { id: 'fila-a-fila', ab: '👉', nom: 'Cap fila perduda', desc: '25 activitats de cursors i esdeveniments sense cap errada', xp: 200, p: d => [Math.min(+(d && d['u7-ampliacio'] && d['u7-ampliacio'].perfectes) || 0, 25), 25] },
    { id: 'mes-enlla', ab: '🍃', nom: 'Més enllà de SQL', desc: 'Completa les Activitats 1 i 2 del Tema 8 (per què existeixen i els quatre tipus)', xp: 300, p: d => [U8.slice(0, 2).filter(k => complet(d, k)).length, 2] },
    { id: 'cluster', ab: '🖧', nom: 'Dins del clúster', desc: 'Completa les Activitats 3 del Tema 8 (replicació, fragmentació i CAP)', xp: 300, p: d => [Math.min(fets(d, 'u8-per-dins'), 20), 20] },
    { id: 'sense-particions', ab: '🔗', nom: 'Sense particions', desc: '30 activitats del Tema 8 sense cap errada', xp: 300, p: d => [Math.min(sumaDe(U8, d, 'perfectes'), 30), 30] },
    { id: 'sense-xuleta', ab: '🙈', nom: 'Sense xuleta', desc: 'Completa 3 sèries d\'activitats sense mirar cap solució', xp: 300, p: d => [ACTS.filter(k => complet(d, k) && !(+(d[k] && d[k].solucions) || 0)).length, 3] },
    { id: 'perfeccionista', ab: '💎', nom: 'Perfeccionista', desc: '50 activitats sense cap errada, sumant totes les sèries', xp: 300, p: d => [Math.min(sumaActs(d, 'perfectes'), 50), 50] },
    { id: 'centenari', ab: '💯', nom: 'Centenari/ària', desc: '100 activitats completades, sumant totes les sèries', xp: 300, p: d => [Math.min(sumaActs(d, 'fets'), 100), 100] },
    { id: 'polivalent', ab: '🧭', nom: 'Polivalent', desc: 'Comença 5 sèries diferents (Hotel SQL hi compta)', xp: 150, p: d => [Math.min(Object.keys(SERIES).filter(k => MODUL(k) === 'bd' && fets(d, k) > 0).length, 5), 5] },
    { id: 'equilibri', ab: '⚖️', nom: 'Equilibri', desc: '100 exercicis de Hotel SQL i 50 activitats del Tema 6', xp: 200, p: d => [(fets(d, 'hotel-sql') >= 100 ? 1 : 0) + (sumaU6(d, 'fets') >= 50 ? 1 : 0), 2] }
  ];
  const INSIGNIES_LM = [
    { id: 'primer-script', ab: '📜', nom: 'Primer script', desc: 'Completa la primera activitat del mòdul', xp: 50, p: d => [LM.some(k => fets(d, k) > 0) ? 1 : 0, 1] },
    { id: 'js-intro', ab: '🟨', nom: 'Hola, JavaScript', desc: 'Completa les Activitats 1 de JavaScript (introducció)', xp: 250, p: d => [Math.min(fets(d, 'lm3-introduccio'), 10), 10] },
    { id: 'js-net', ab: '🧼', nom: 'Consola neta', desc: '8 activitats de JavaScript sense cap errada', xp: 200, p: d => [Math.min(+(d && d['lm3-introduccio'] && d['lm3-introduccio'].perfectes) || 0, 8), 8] },
    { id: 'js-arrays', ab: '📚', nom: 'Llistes a punt', desc: 'Completa les Activitats 2 de JavaScript (arrays)', xp: 300, p: d => [Math.min(fets(d, 'lm3-arrays'), 13), 13] },
    { id: 'js-bucles', ab: '🔁', nom: 'Bucles sense forats', desc: '10 activitats d\'arrays sense cap errada', xp: 250, p: d => [Math.min(+(d && d['lm3-arrays'] && d['lm3-arrays'].perfectes) || 0, 10), 10] },
    { id: 'js-funcions', ab: '🧩', nom: 'Peça a peça', desc: 'Completa les Activitats 3 de JavaScript (funcions)', xp: 300, p: d => [Math.min(fets(d, 'lm3-funcions'), 15), 15] },
    { id: 'js-return', ab: '🔙', nom: 'Sempre retorna', desc: '12 activitats de funcions sense cap errada', xp: 250, p: d => [Math.min(+(d && d['lm3-funcions'] && d['lm3-funcions'].perfectes) || 0, 12), 12] },
    { id: 'js-matrius', ab: '🔲', nom: 'Files i columnes', desc: 'Completa les Activitats 4 de JavaScript (arrays bidimensionals)', xp: 300, p: d => [Math.min(fets(d, 'lm3-matrius'), 15), 15] },
    { id: 'js-taulers', ab: '♟️', nom: 'Mestre/a dels taulers', desc: '12 activitats d\'arrays bidimensionals sense cap errada', xp: 250, p: d => [Math.min(+(d && d['lm3-matrius'] && d['lm3-matrius'].perfectes) || 0, 12), 12] },
    { id: 'js-date', ab: '📅', nom: 'Sempre a temps', desc: 'Completa les Activitats 5 de JavaScript (l\'objecte Date)', xp: 300, p: d => [Math.min(fets(d, 'lm3-date'), 15), 15] },
    { id: 'js-calendari', ab: '🗓️', nom: 'Rellotge suís', desc: '12 activitats de dates sense cap errada', xp: 250, p: d => [Math.min(+(d && d['lm3-date'] && d['lm3-date'].perfectes) || 0, 12), 12] },
    { id: 'js-bones', ab: '✨', nom: 'Codi de professional', desc: 'Completa les Activitats 6 de JavaScript (bones pràctiques)', xp: 400, p: d => [Math.min(fets(d, 'lm3-bones'), 20), 20] },
    { id: 'js-net-total', ab: '🧽', nom: 'Net de principi a fi', desc: '16 activitats de bones pràctiques sense cap errada', xp: 300, p: d => [Math.min(+(d && d['lm3-bones'] && d['lm3-bones'].perfectes) || 0, 16), 16] }
  ];
  const RANKS_DE = m => m === 'lm' ? RANKS_LM : RANKS;
  function rankOf(xp, m) { const R = RANKS_DE(m); let i = 0; R.forEach((r, k) => { if (xp >= r[0]) i = k; }); return i; }
  function info(xp, m) {
    const R = RANKS_DE(m), i = rankOf(xp, m), next = R[i + 1], lo = R[i][0], hi = next ? next[0] : lo;
    return { i, nom: R[i][1], seguent: next ? next[1] : null, falten: next ? next[0] - xp : 0, pct: next ? Math.min(100, 100 * (xp - lo) / (hi - lo)) : 100 };
  }
  function insignies(det, m) {
    return (m === 'lm' ? INSIGNIES_LM : INSIGNIES_MODUL).map(b => { const [c, t] = b.p(det || {}); return { id: b.id, ab: b.ab, nom: b.nom, desc: b.desc, xp: b.xp, ok: c >= t, prog: [Math.min(c, t), t] }; });
  }
  let cache = null;
  async function estatCurs(api, token) {
    if (!api || !token) return null;
    if (cache && cache.token === token && Date.now() - cache.t < 4000) return cache.p;
    const p = (async () => {
      try {
        const r = await fetch(String(api).replace(/\/+$/, '') + '/api/xp', { headers: { Authorization: 'Bearer ' + token } });
        if (!r.ok) return null;   // servidor antic (sense /api/xp) o sessió caducada
        const j = await r.json(); if (!j.xp) return null;
        const xp = Object.assign({}, j.xp);
        const ins = j.det ? insignies(j.det) : [], insLm = j.det ? insignies(j.det, 'lm') : [];   // servidor 1.2: sense detall, sense insígnies del mòdul
        const m = ins.filter(b => b.ok).reduce((s, b) => s + b.xp, 0), mLm = insLm.filter(b => b.ok).reduce((s, b) => s + b.xp, 0);
        if (m) xp.modul = m;
        if (mLm) xp['modul-lm'] = mLm;
        return { xp, det: j.det || null, insignies: ins, ins: { bd: ins, lm: insLm } };
      } catch (e) { return null; }
    })();
    cache = { token, t: Date.now(), p };
    return p;
  }
  async function xpCurs(api, token) { const e = await estatCurs(api, token); return e ? e.xp : null; }
  // suma l'XP d'un mòdul (per defecte, bd), sense la clau «excepte»
  const suma = (obj, excepte, m) => Object.entries(obj || {}).reduce((s, [k, v]) => s + (k === excepte || MODUL(k) !== (m || 'bd') ? 0 : (+v || 0)), 0);
  self.JOC = { RANKS, RANKS_LM, RANKS_DE, NOMS, SERIES, MODUL, INSIGNIES_MODUL, INSIGNIES_LM, rankOf, info, xpCurs, estatCurs, insignies, suma };
})();
