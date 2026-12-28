/* Experiència i rangs comuns a tot el curs.
 * Cada activitat calcula la seva XP i la desa al seu resum; el rang de l'alumne es calcula amb la suma de totes.
 * Ús: self.JOC.rankOf(xp), self.JOC.xpCurs(api, token) -> { 'hotel-sql': 1200, 'u6-normalitzar': 140 } o null */
(function () {
  const RANKS = [
    [0, 'Becari/ària'], [100, 'Mosso/a d\'equipatges'], [300, 'Recepcionista'], [700, 'Conserge'], [1200, 'Cap de recepció'],
    [2000, 'Governant/a'], [3000, 'Sotsdirector/a'], [4500, 'Director/a d\'hotel'], [6000, 'Director/a de cadena'],
    [7500, 'Director/a regional'], [9000, 'Director/a general'], [11000, 'Conseller/a delegat/da'], [13000, 'Propietari/ària de la cadena'],
    [15000, 'Magnat/ssa de l\'hoteleria'], [17500, 'Llegenda de l\'hoteleria'],
    [20000, 'Ambaixador/a del turisme'], [23000, 'Fundador/a d\'un imperi hoteler'], [26500, 'Icona mundial de l\'hostaleria'],
    [30000, 'Mite de l\'hostaleria'], [34000, 'Immortal de l\'hostaleria']
  ];
  const NOMS = { 'hotel-sql': 'Hotel SQL', 'u6-normalitzar': 'Tema 6 · Activitats 1', 'u6-dependencies': 'Tema 6 · Activitats 2', 'u6-formes-normals': 'Tema 6 · Activitats 3', 'u6-pas-a-pas': 'Tema 6 · Activitats 4', 'u6-exportacio': 'Tema 6 · Activitats 5' };
  function rankOf(xp) { let i = 0; RANKS.forEach((r, k) => { if (xp >= r[0]) i = k; }); return i; }
  function info(xp) {
    const i = rankOf(xp), next = RANKS[i + 1], lo = RANKS[i][0], hi = next ? next[0] : lo;
    return { i, nom: RANKS[i][1], seguent: next ? next[1] : null, falten: next ? next[0] - xp : 0, pct: next ? Math.min(100, 100 * (xp - lo) / (hi - lo)) : 100 };
  }
  async function xpCurs(api, token) {
    if (!api || !token) return null;
    try {
      const r = await fetch(String(api).replace(/\/+$/, '') + '/api/xp', { headers: { Authorization: 'Bearer ' + token } });
      if (!r.ok) return null;   // servidor antic (sense /api/xp) o sessió caducada
      return (await r.json()).xp || null;
    } catch (e) { return null; }
  }
  const suma = (obj, excepte) => Object.entries(obj || {}).reduce((s, [k, v]) => s + (k === excepte ? 0 : (+v || 0)), 0);
  self.JOC = { RANKS, NOMS, rankOf, info, xpCurs, suma };
})();
