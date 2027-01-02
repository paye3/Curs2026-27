/* Tema 8 · Activitats 3 · Com funcionen per dins (apartat 8.3)
 * Vint activitats amb quatre simuladors que es fan servir clicant:
 *   escala     atendre una càrrega escalant en vertical (un servidor més gran) o en horitzontal (més servidors)
 *   repliques  un conjunt de rèpliques: fer caure servidors, elecció del primari, majoria i retard de replicació
 *   fragments  repartir reserves entre tres fragments segons la clau de fragmentació (hash o rangs)
 *   cap        dues recepcions amb una llibreta cadascuna: tallar la línia i vendre l'última habitació (CP o AP)
 * Cada simulador és un pas 'custom': p.crea(element, ajudes) -> { check, solucio, fes, bloqueja }.
 * En els passos choice, la primera opció és la correcta (pos diu on es mostra). */
(function () {
  const ko = msg => ({ ok: false, msg }), buit = msg => ({ buit: true, msg });
  const fmtN = n => Math.round(n).toLocaleString('ca-ES');
  const logHtml = (box, txt, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; d.textContent = txt; box.appendChild(d); box.scrollTop = box.scrollHeight; };

  /* =========================================================== simulador 1: escalar */
  const MIDES = [['S', 2000, 150], ['M', 5000, 400], ['L', 10000, 1000], ['XL', 20000, 2600], ['XXL', 35000, 6500]];
  const EFIC = 0.9;   // repartir la feina entre diversos servidors té un cost de coordinació
  function escala(o) {
    return (el, H) => {
      const st = { mode: 'v', mida: 1, n: 1 }, nom = 'em' + (escala.k = (escala.k || 0) + 1);
      el.innerHTML = '<div class="sim"><div class="sim-ctl"><b>Com escales?</b>' +
        '<label><input type="radio" name="' + nom + '" value="v" checked> En vertical: un sol servidor</label><label><input type="radio" name="' + nom + '" value="h"> En horitzontal: servidors M iguals</label></div>' +
        '<div class="sim-ctl" data-v><label>Mida del servidor <select data-mida>' + MIDES.map((m, i) => '<option value="' + i + '">' + m[0] + ' · ' + fmtN(m[1]) + ' peticions/s · ' + fmtN(m[2]) + ' €/mes</option>').join('') + '</select></label></div>' +
        '<div class="sim-ctl" data-h hidden><label>Nombre de servidors M (' + fmtN(5000) + ' peticions/s i 400 €/mes cadascun) <input type="number" min="1" max="20" value="1" data-n style="width:80px"></label></div>' +
        '<div class="sim-indic"></div><p style="margin:8px 0 0;font-size:13px;color:var(--mute)">Repartir la feina entre diversos servidors té un cost de coordinació: cada servidor en aprofita el ' + (EFIC * 100) + ' %. El servidor més gran que es pot comprar és l\'XXL.</p></div>';
      const ind = el.querySelector('.sim-indic'), sel = el.querySelector('[data-mida]'), inN = el.querySelector('[data-n]');
      const calc = () => {
        if (st.mode === 'v') { const m = MIDES[st.mida]; return { cap: m[1], cost: m[2], caiguda: 0, servidors: 1 }; }
        const cap = st.n === 1 ? 5000 : st.n * 5000 * EFIC;
        return { cap, cost: st.n * 400, caiguda: st.n === 1 ? 0 : (st.n - 1) * 5000 * (st.n - 1 === 1 ? 1 : EFIC), servidors: st.n };
      };
      const pinta = () => {
        el.querySelector('[data-v]').hidden = st.mode !== 'v'; el.querySelector('[data-h]').hidden = st.mode !== 'h';
        const r = calc(), okCap = r.cap >= o.objectiu, okCost = r.cost <= o.pressupost, okDisp = !o.caiguda || r.caiguda >= o.caiguda;
        ind.innerHTML = '<span class="' + (okCap ? 'ok' : 'ko') + '">Capacitat: ' + fmtN(r.cap) + ' / ' + fmtN(o.objectiu) + ' peticions/s</span>' +
          '<span class="' + (okCost ? 'ok' : 'ko') + '">Cost: ' + fmtN(r.cost) + ' / ' + fmtN(o.pressupost) + ' €/mes</span>' +
          (o.caiguda ? '<span class="' + (okDisp ? 'ok' : 'ko') + '">Si cau un servidor: ' + fmtN(r.caiguda) + ' / ' + fmtN(o.caiguda) + ' peticions/s</span>' : '');
      };
      el.querySelectorAll('input[type=radio]').forEach(r => r.onchange = () => { st.mode = r.value; st.tocat = true; pinta(); });
      sel.onchange = () => { st.mida = +sel.value; st.tocat = true; pinta(); };
      inN.oninput = () => { st.n = Math.max(1, Math.min(20, parseInt(inN.value, 10) || 1)); st.tocat = true; pinta(); };
      pinta();
      const aplica = s => { st.tocat = true; st.mode = s.mode; st.mida = s.mida || 0; st.n = s.n || 1; el.querySelectorAll('input[type=radio]').forEach(r => { r.checked = r.value === st.mode; }); sel.value = st.mida; inN.value = st.n; pinta(); };
      return {
        check() {
          if (!st.tocat) return buit('Canvia la configuració del simulador fins que compleixi totes les condicions.');
          const r = calc();
          if (r.cap < o.objectiu) return ko('La capacitat (' + fmtN(r.cap) + ') no arriba a les ' + fmtN(o.objectiu) + ' peticions per segon.' + (st.mode === 'v' && st.mida === MIDES.length - 1 ? ' I no hi ha cap servidor més gran.' : ''));
          if (r.cost > o.pressupost) return ko('Arribes a la capacitat, però et passes del pressupost (' + fmtN(r.cost) + ' €).');
          if (o.caiguda && r.caiguda < o.caiguda) return ko(r.servidors === 1 ? 'Amb un sol servidor, si cau, el servei s\'atura del tot.' : 'Si cau un servidor, els altres només poden atendre ' + fmtN(r.caiguda) + ' peticions per segon.');
          return true;
        },
        solucio() { aplica(o.sol); }, fes() { aplica(o.sol); },
        bloqueja() { el.querySelectorAll('input,select').forEach(x => { x.disabled = true; }); }
      };
    };
  }

  /* =========================================================== simulador 2: conjunt de rèpliques */
  // o.n: nombre de servidors; o.retard: els secundaris no copien fins que es prem «Replica»; o.objectiu(st, log) -> true | msg
  function repliques(o) {
    return (el, H) => {
      const N = o.n || 3;
      const st = { nodes: [...Array(N)].map((_, i) => ({ id: 'S' + (i + 1), viu: true, rol: i === 0 ? 'primari' : 'secundari', dades: 3 })), escrit: 3, log: [], primari0: 'S1', retard: !!o.retard };
      const maj = Math.floor(N / 2) + 1;
      const W = N === 3 ? 640 : 760, pos = i => W / 2 + (i - (N - 1) / 2) * 130;
      el.innerHTML = '<div class="sim"><svg class="sim-svg" viewBox="0 0 ' + W + ' 230" role="img" aria-label="Conjunt de rèpliques"></svg>' +
        '<div class="sim-ctl" data-nodes></div><div class="sim-ctl"><button type="button" class="btn" data-a="escriu">✍️ Escriu una reserva</button>' +
        '<button type="button" class="btn" data-a="llegeixP">📖 Llegeix del primari</button>' +
        '<label>Llegeix de <select data-sec>' + st.nodes.map(n => '<option>' + n.id + '</option>').join('') + '</select></label><button type="button" class="btn" data-a="llegeixS">📖 Llegeix d\'aquest</button>' +
        (st.retard ? '<button type="button" class="btn" data-a="replica">⏩ Deixa passar uns mil·lisegons (replica)</button>' : '') + '</div><div class="sim-log" aria-live="polite"></div></div>';
      const svg = el.querySelector('svg'), box = el.querySelector('.sim-log'), nodesBox = el.querySelector('[data-nodes]');
      const apunta = (txt, cls, dades) => { st.log.push(Object.assign({ txt, cls }, dades || {})); logHtml(box, txt, cls); };
      const vius = () => st.nodes.filter(n => n.viu);
      const primari = () => st.nodes.find(n => n.viu && n.rol === 'primari');
      function eleccio() {
        const p = primari();
        if (p && vius().length < maj) { p.rol = 'secundari'; apunta(p.id + ' només veu ' + vius().length + ' de ' + N + ' servidors: no té la majoria i deixa de ser primari.', 'ko', { ev: 'baixa' }); }
        if (!primari() && vius().length >= maj) {
          const nou = vius().slice().sort((a, b) => b.dades - a.dades || a.id.localeCompare(b.id))[0];
          nou.rol = 'primari'; apunta('Elecció: ' + vius().map(n => n.id).join(', ') + ' voten i ' + nou.id + ' passa a ser el primari.', 'ok', { ev: 'eleccio', nou: nou.id });
        }
        if (!primari() && vius().length < maj && vius().length) apunta('Sense majoria (' + vius().length + ' de ' + N + ', en calen ' + maj + '): no es pot triar cap primari.', 'ko', { ev: 'senseMaj' });
      }
      function pinta() {
        svg.innerHTML = st.nodes.map((n, i) => {
          const x = pos(i), c = !n.viu ? 'var(--line)' : n.rol === 'primari' ? 'var(--gold)' : 'var(--sky)', f = !n.viu ? 'var(--tint)' : n.rol === 'primari' ? 'var(--goldbg)' : 'var(--card)';
          return '<g><rect x="' + (x - 52) + '" y="60" width="104" height="96" rx="12" style="fill:' + f + ';stroke:' + c + ';stroke-width:3' + (n.viu ? '' : ';stroke-dasharray:6 4') + '"/>' +
            '<text x="' + x + '" y="88" text-anchor="middle" font-weight="700">' + n.id + '</text><text x="' + x + '" y="110" text-anchor="middle" class="pet">' + (n.viu ? n.rol : 'caigut') + '</text>' +
            '<text x="' + x + '" y="136" text-anchor="middle">' + (n.viu ? n.dades + ' reserves' : '—') + '</text></g>';
        }).join('') + '<text x="20" y="30" class="pet">Majoria: ' + maj + ' de ' + N + ' · servidors encesos: ' + vius().length + ' · primari: ' + (primari() ? primari().id : 'cap') + '</text>' +
          '<text x="20" y="200" class="pet">Reserves escrites pel client: ' + st.escrit + '</text>';
        nodesBox.innerHTML = '<b>Servidors:</b>' + st.nodes.map(n => '<button type="button" class="btn" data-n="' + n.id + '">' + (n.viu ? '💥 Fes caure ' : '🔌 Engega ') + n.id + '</button>').join('');
        nodesBox.querySelectorAll('[data-n]').forEach(b => b.onclick = () => commuta(b.dataset.n));
      }
      function commuta(id) {
        const n = st.nodes.find(x => x.id === id);
        if (n.viu) { const eraP = n.rol === 'primari'; n.viu = false; n.rol = 'secundari'; apunta(id + ' ha caigut' + (eraP ? ' (era el primari).' : '.'), 'ko', { ev: 'cau', id, eraP }); }
        else { n.viu = true; n.rol = 'secundari'; apunta(id + ' torna a funcionar com a secundari i es posa al dia.', '', { ev: 'engega', id }); const p = primari(); if (p && !st.retard) n.dades = p.dades; }
        eleccio(); pinta();
      }
      function escriu() {
        const p = primari();
        if (!p) { apunta('Escriptura rebutjada: no hi ha cap primari.', 'ko', { ev: 'escriu', ok: false }); pinta(); return; }
        p.dades++; st.escrit++;
        if (!st.retard) vius().forEach(n => { n.dades = p.dades; });
        apunta('Reserva escrita a ' + p.id + (st.retard ? '. Els secundaris encara no la tenen.' : ' i copiada als secundaris.'), 'ok', { ev: 'escriu', ok: true, a: p.id });
        pinta();
      }
      function llegeix(id) {
        const n = st.nodes.find(x => x.id === id);
        if (!n || !n.viu) { apunta('No es pot llegir de ' + id + ': està caigut.', 'ko', { ev: 'llegeix', ok: false }); return; }
        const p = primari(), antic = n.dades < st.escrit;
        apunta('Lectura de ' + n.id + ' (' + n.rol + '): ' + n.dades + ' reserves' + (antic ? ' · dada antiga: el client n\'ha escrit ' + st.escrit + '.' : '.'), antic ? 'ko' : 'ok', { ev: 'llegeix', ok: true, id: n.id, rol: n.rol, antic, primari: !!p && p.id === n.id });
      }
      el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'escriu') escriu();
        if (a === 'llegeixP') { const p = primari(); if (p) llegeix(p.id); else apunta('No hi ha cap primari per llegir-ne.', 'ko', { ev: 'llegeix', ok: false }); }
        if (a === 'llegeixS') llegeix(el.querySelector('[data-sec]').value);
        if (a === 'replica') { const p = primari(); if (p) vius().forEach(n => { n.dades = p.dades; }); apunta('Els secundaris han copiat els canvis del primari.', '', { ev: 'replica' }); pinta(); }
      });
      pinta();
      const api = { commuta, escriu, llegeix, replica: () => el.querySelector('[data-a=replica]').click(), st };
      return {
        check() { const r = o.objectiu(st, api); return r === true ? true : typeof r === 'string' ? ko(r) : r; },
        solucio() { o.fes(api); }, fes() { o.fes(api); },
        bloqueja() { el.querySelectorAll('button,select').forEach(x => { x.disabled = true; }); }
      };
    };
  }

  /* =========================================================== simulador 3: fragments */
  const RESERVES = [
    ['RES-01', 309, 'Palma', '2025-02-11', 'check_out'], ['RES-02', 412, 'Sóller', '2025-04-03', 'check_out'], ['RES-03', 309, 'Barcelona', '2025-06-19', 'cancelada'],
    ['RES-04', 87, 'Palma', '2025-08-02', 'check_out'], ['RES-05', 533, 'Eivissa', '2025-09-27', 'check_out'], ['RES-06', 1201, 'Palma', '2025-11-14', 'no_show'],
    ['RES-07', 412, 'Salou', '2026-01-08', 'check_out'], ['RES-08', 76, 'Sóller', '2026-03-21', 'check_in'], ['RES-09', 309, 'Palma', '2026-05-30', 'confirmada'],
    ['RES-10', 2210, 'Barcelona', '2026-07-12', 'confirmada'], ['RES-11', 918, 'Eivissa', '2026-09-03', 'pendent'], ['RES-12', 650, 'Palma', '2026-11-25', 'confirmada']
  ].map(([codi, client, ciutat, data, estat]) => ({ codi, client, ciutat, data, estat }));
  const CLAUS = {
    client: { nom: 'codi_client (hash)', de: r => ['A', 'B', 'C'][hashN(String(r.client)) % 3] },
    data: { nom: 'data_creacio (rangs)', de: r => r.data < '2025-09-01' ? 'A' : r.data < '2026-05-01' ? 'B' : 'C' },
    ciutat: { nom: 'ciutat (rangs alfabètics)', de: r => r.ciutat < 'E' ? 'A' : r.ciutat < 'Q' ? 'B' : 'C' },
    estat: { nom: 'estat (rangs alfabètics)', de: r => r.estat < 'check_z' ? 'A' : r.estat < 'no_t' ? 'B' : 'C' }
  };
  function hashN(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
  function fragments(o) {
    return (el, H) => {
      const st = { clau: null, docs: RESERVES.map(r => Object.assign({}, r)), nous: 0, consultes: [] };
      el.innerHTML = '<div class="sim"><div class="sim-ctl"><label><b>Clau de fragmentació</b> <select data-clau><option value="">— tria-la —</option>' + Object.entries(CLAUS).map(([k, c]) => '<option value="' + k + '">' + c.nom + '</option>').join('') + '</select></label></div>' +
        '<div class="sim-dades"></div>' +
        '<div class="sim-ctl">' + (o.nous ? '<button type="button" class="btn" data-a="nous">➕ Arriben 5 reserves noves (d\'avui, de clients diferents)</button>' : '') +
        '<button type="button" class="btn" data-a="qClient">🔍 Reserves del client 309</button><button type="button" class="btn" data-a="qCiutat">🔍 Reserves de Palma</button></div><div class="sim-log" aria-live="polite"></div></div>';
      const box = el.querySelector('.sim-dades'), lg = el.querySelector('.sim-log'), sel = el.querySelector('[data-clau]');
      const compta = () => { const c = { A: 0, B: 0, C: 0 }; st.docs.forEach(d => { c[d.frag]++; }); return c; };
      function reparteix() { st.docs.forEach(d => { d.frag = st.clau ? CLAUS[st.clau].de(d) : 'A'; }); }
      function pinta() {
        if (!st.clau) { box.innerHTML = '<div class="caixa">Tria una clau per repartir les ' + st.docs.length + ' reserves entre els fragments A, B i C.</div>'; return; }
        const c = compta(), max = Math.max(...Object.values(c));
        box.innerHTML = ['A', 'B', 'C'].map(f => '<div class="caixa"><b>Fragment ' + f + ' · ' + c[f] + ' reserves</b>' +
          '<div class="barra' + (c[f] === max && max > st.docs.length * 0.5 ? ' calenta' : '') + '"><i style="width:' + (100 * c[f] / st.docs.length) + '%"></i></div>' +
          st.docs.filter(d => d.frag === f).map(d => '<span class="sim-xip' + (d.nou ? ' nou' : '') + '" title="client ' + d.client + ', ' + d.ciutat + ', ' + d.data + ', ' + d.estat + '">' + d.codi + '</span>').join('') + '</div>').join('');
      }
      sel.onchange = () => { st.clau = sel.value || null; reparteix(); pinta(); logHtml(lg, st.clau ? 'Clau: ' + CLAUS[st.clau].nom + '. Distribució: ' + Object.entries(compta()).map(([f, n]) => f + '=' + n).join(', ') + '.' : 'Cap clau.'); };
      function nous() {
        if (!st.clau) { logHtml(lg, 'Primer tria una clau.', 'ko'); return; }
        const clients = [1402, 77, 915, 2350, 63];
        clients.forEach((c, i) => { st.nous++; const r = { codi: 'NOU-' + st.nous, client: c, ciutat: ['Palma', 'Sóller', 'Salou', 'Eivissa', 'Barcelona'][i], data: '2026-12-02', estat: 'pendent', nou: true }; r.frag = CLAUS[st.clau].de(r); st.docs.push(r); });
        const on = {}; st.docs.filter(d => d.nou).slice(-5).forEach(d => { on[d.frag] = (on[d.frag] || 0) + 1; });
        logHtml(lg, '5 reserves noves → ' + Object.entries(on).map(([f, n]) => 'fragment ' + f + ': ' + n).join(', ') + '.', Object.keys(on).length === 1 ? 'ko' : 'ok');
        st.consultes.push({ tipus: 'nous', clau: st.clau, on }); pinta();
      }
      function consulta(q) {
        if (!st.clau) { logHtml(lg, 'Primer tria una clau.', 'ko'); return; }
        const filt = q === 'qClient' ? d => d.client === 309 : d => d.ciutat === 'Palma';
        const dirigida = (q === 'qClient' && st.clau === 'client') || (q === 'qCiutat' && st.clau === 'ciutat');
        const frags = dirigida ? [...new Set(st.docs.filter(filt).map(d => d.frag))] : ['A', 'B', 'C'];
        logHtml(lg, (q === 'qClient' ? 'Reserves del client 309' : 'Reserves de Palma') + ': ' + st.docs.filter(filt).length + ' trobades · l\'enrutador pregunta a ' + (frags.length === 1 ? '1 fragment (' + frags[0] + ')' : frags.length + ' fragments (' + frags.join(', ') + ')') + '.', frags.length === 1 ? 'ok' : '');
        st.consultes.push({ tipus: q, clau: st.clau, frags: frags.length });
      }
      el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => b.dataset.a === 'nous' ? nous() : consulta(b.dataset.a));
      pinta();
      const api = { tria: k => { sel.value = k; sel.onchange(); }, nous, consulta, st, compta };
      return {
        check() { const r = o.objectiu(st, api); return r === true ? true : typeof r === 'string' ? ko(r) : r; },
        solucio() { o.fes(api); }, fes() { o.fes(api); },
        bloqueja() { el.querySelectorAll('button,select').forEach(x => { x.disabled = true; }); }
      };
    };
  }

  /* =========================================================== simulador 4: CAP (les dues recepcions) */
  function cap(o) {
    return (el, H) => {
      const st = { mode: o.mode, tallat: false, A: { lliures: 1, venudes: [] }, B: { lliures: 1, venudes: [] }, log: [], conflicte: false, reconnectat: false };
      el.innerHTML = '<div class="sim"><svg class="sim-svg" viewBox="0 0 640 200" role="img" aria-label="Dues recepcions connectades per una línia telefònica"></svg>' +
        '<div class="sim-ctl"><b>Sistema ' + o.mode + '</b> <span style="color:var(--mute);font-size:13px">' + (o.mode === 'CP' ? '(abans de vendre, la recepció ha de confirmar-ho amb l\'altra)' : '(cada recepció ven amb la seva llibreta i després es posen d\'acord)') + '</span></div>' +
        '<div class="sim-ctl"><button type="button" class="btn" data-a="linia">✂️ Talla la línia</button><button type="button" class="btn" data-a="A">🛎 Un client demana l\'habitació a A</button><button type="button" class="btn" data-a="B">🛎 Un client demana l\'habitació a B</button></div><div class="sim-log" aria-live="polite"></div></div>';
      const svg = el.querySelector('svg'), lg = el.querySelector('.sim-log');
      const apunta = (txt, cls, d) => { st.log.push(Object.assign({ txt, cls }, d)); logHtml(lg, txt, cls); };
      function pinta() {
        const caixa = (x, id) => '<rect x="' + x + '" y="40" width="200" height="110" rx="12" style="fill:var(--card);stroke:var(--violet);stroke-width:2"/><text x="' + (x + 100) + '" y="70" text-anchor="middle" font-weight="700">Recepció ' + id + '</text>' +
          '<text x="' + (x + 100) + '" y="98" text-anchor="middle">Lliures a la llibreta: ' + st[id].lliures + '</text><text x="' + (x + 100) + '" y="124" text-anchor="middle" class="pet">Venudes aquí: ' + st[id].venudes.length + '</text>';
        svg.innerHTML = caixa(30, 'A') + caixa(410, 'B') + '<line x1="230" y1="95" x2="410" y2="95" style="stroke:' + (st.tallat ? 'var(--pink)' : 'var(--green)') + ';stroke-width:4' + (st.tallat ? ';stroke-dasharray:10 8' : '') + '"/>' +
          '<text x="320" y="84" text-anchor="middle" class="pet">' + (st.tallat ? '✂ línia tallada (partició)' : '☎ línia funcionant') + '</text>' +
          (st.conflicte ? '<text x="320" y="185" text-anchor="middle" style="fill:var(--pink);font-weight:700">Conflicte: s\'ha venut ' + (st.A.venudes.length + st.B.venudes.length) + ' vegades una sola habitació</text>' : '');
        el.querySelector('[data-a=linia]').textContent = st.tallat ? '☎ Arregla la línia' : '✂️ Talla la línia';
      }
      function linia() {
        st.tallat = !st.tallat;
        if (st.tallat) apunta('S\'ha tallat la línia entre les recepcions: hi ha una partició.', 'ko', { ev: 'talla' });
        else {
          st.reconnectat = true;
          const total = st.A.venudes.length + st.B.venudes.length;
          if (total > 1) { st.conflicte = true; apunta('Línia arreglada. En comparar les llibretes: l\'habitació s\'ha venut ' + total + ' vegades. Cal anul·lar una venda i disculpar-se amb un client.', 'ko', { ev: 'reconnecta', conflicte: true }); }
          else { const l = Math.min(st.A.lliures, st.B.lliures); st.A.lliures = st.B.lliures = l; apunta('Línia arreglada. Les llibretes es posen d\'acord: queden ' + l + ' habitacions lliures.', 'ok', { ev: 'reconnecta', conflicte: false }); }
        }
        pinta();
      }
      function demana(id) {
        const r = st[id], altre = st[id === 'A' ? 'B' : 'A'];
        if (r.lliures < 1) { apunta('Recepció ' + id + ': ja no hi ha habitacions lliures.', 'ko', { ev: 'venda', id, ok: false, motiu: 'esgotat' }); pinta(); return; }
        if (st.tallat && st.mode === 'CP') { apunta('Recepció ' + id + ': no pot confirmar-ho amb l\'altra recepció i no ven l\'habitació (no està disponible, però no es contradiu).', 'ko', { ev: 'venda', id, ok: false, motiu: 'particio' }); pinta(); return; }
        r.lliures--; r.venudes.push(1);
        if (!st.tallat) altre.lliures = r.lliures;
        apunta('Recepció ' + id + ': ven l\'habitació' + (st.tallat ? ' sense poder avisar l\'altra recepció.' : ' i avisa l\'altra recepció.'), 'ok', { ev: 'venda', id, ok: true, tallat: st.tallat });
        pinta();
      }
      el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => b.dataset.a === 'linia' ? linia() : demana(b.dataset.a));
      pinta();
      const api = { linia, demana, st };
      return {
        check() { const r = o.objectiu(st, api); return r === true ? true : typeof r === 'string' ? ko(r) : r; },
        solucio() { o.fes(api); }, fes() { o.fes(api); },
        bloqueja() { el.querySelectorAll('button').forEach(x => { x.disabled = true; }); }
      };
    };
  }

  const evs = (st, ev, f) => st.log.filter(e => e.ev === ev && (!f || f(e)));

  const A = [
    /* 1 ------------------------------------------------------------------ */
    { id: 'a1', titol: 'Vertical o horitzontal', icona: '📏', xp: 40,
      resum: 'Distingeix les dues maneres d\'escalar i els seus avantatges i límits.',
      intro: 'La base de dades de la cadena comença a anar lenta. Hi ha dues maneres de fer-hi front: un servidor més potent (vertical) o més servidors (horitzontal).',
      passos: [
        { tipus: 'buckets', grups: ['Escalar en vertical', 'Escalar en horitzontal'],
          enunciat: 'Classifica cada afirmació segons la manera d\'escalar a què es refereix.',
          cartes: [['Posar més memòria i més processadors', 0], ['El programa no ha de canviar gens', 0], ['Hi ha un màxim que es pot comprar', 0], ['Si el servidor s\'espatlla, tot s\'atura', 0],
                   ['Afegir màquines normals al grup', 1], ['Cal decidir quines dades van a cada lloc', 1], ['Si en cau una, les altres continuen', 1], ['És com creixen Cassandra i MongoDB', 1]],
          pista: 'Vertical: una sola màquina cada vegada més gran. Horitzontal: cada vegada més màquines.',
          explica: 'L\'escalat vertical és senzill però té límits (físic, de preu i de disponibilitat). L\'horitzontal no té sostre, però afegeix complexitat: cal replicar i fragmentar.' },
        { tipus: 'choice', pos: 1,
          enunciat: 'La base de dades de MySQL de la cadena va lenta. Què és el primer que convé provar?',
          ops: ['Un servidor més potent, perquè no cal canviar res',
                'Passar totes les dades a Cassandra de seguida',
                'Repartir les taules entre cinc servidors diferents',
                'Esborrar les dades antigues de totes les taules'],
          pista: 'Recorda quina és la solució més senzilla de l\'apartat 3.1.',
          explica: 'Escalar en vertical és sempre el primer que s\'ha de provar: el programa i la base de dades no canvien gens. L\'horitzontal arriba quan el vertical ja no n\'hi ha prou.' }
      ] },
    /* 2 ------------------------------------------------------------------ */
    { id: 'a2', titol: 'Simulador d\'escalat', icona: '🖥️', xp: 70,
      resum: 'Fes créixer un servei amb un simulador: capacitat, cost i què passa si cau un servidor.',
      intro: 'Al simulador pots triar un sol servidor d\'una mida o diversos servidors M iguals. Mira la capacitat (peticions per segon), el cost mensual i, quan calgui, què queda si cau un servidor.',
      passos: [
        { tipus: 'custom', enunciat: 'La web de la cadena necessita atendre <b>9.000</b> peticions per segon amb un pressupost de <b>1.000 €</b> al mes. Troba una configuració que ho compleixi.',
          crea: escala({ objectiu: 9000, pressupost: 1000, sol: { mode: 'v', mida: 2 } }),
          pista: 'Prova el servidor L en vertical. En horitzontal, quants servidors M de 5.000 (amb el 90 % d\'aprofitament) en calen?',
          explica: 'Funcionen tant un servidor L (10.000 peticions/s per 1.000 €) com dos servidors M (9.000 per 800 €). Amb càrregues petites, les dues opcions són possibles.' },
        { tipus: 'custom', enunciat: 'Amb la campanya de Nadal, cal atendre <b>60.000</b> peticions per segon amb un màxim de <b>8.000 €</b> al mes.',
          crea: escala({ objectiu: 60000, pressupost: 8000, sol: { mode: 'h', n: 14 } }),
          pista: 'El servidor més gran només arriba a 35.000. Cada servidor M, en un grup, n\'aporta 4.500.',
          explica: 'En vertical és impossible: cap servidor no arriba a 60.000. En horitzontal, 14 servidors M donen 63.000 peticions per segon per 5.600 €: és el límit físic de l\'escalat vertical.' },
        { tipus: 'custom', enunciat: 'Ara la cadena vol que, <b>si cau un servidor</b>, el servei continuï atenent almenys <b>10.000</b> peticions per segon, amb un màxim de <b>3.000 €</b> al mes.',
          crea: escala({ objectiu: 10000, pressupost: 3000, caiguda: 10000, sol: { mode: 'h', n: 4 } }),
          pista: 'Amb un sol servidor, si cau, no queda res. Quants servidors M calen perquè, sense un d\'ells, la resta arribi a 10.000?',
          explica: 'Amb 4 servidors M (1.600 €), si en cau un els altres tres n\'atenen 13.500. Un sol servidor, per gran que sigui, és un punt únic de fallada: el tercer límit de l\'escalat vertical.' }
      ] },
    /* 3 ------------------------------------------------------------------ */
    { id: 'a3', titol: 'El preu de créixer', icona: '💶', xp: 50,
      resum: 'Calcula amb els preus del simulador per què els servidors grans surten tan cars.',
      intro: 'Preus del simulador (al mes): S 2.000 peticions/s per 150 €; M 5.000 per 400 €; L 10.000 per 1.000 €; XL 20.000 per 2.600 €; XXL 35.000 per 6.500 €.',
      passos: [
        { tipus: 'number', unitat: 'vegades', enunciat: 'El servidor L té el doble de capacitat que el M. Quantes vegades més car és?',
          ok: 2.5, pista: 'Divideix el preu de l\'L pel del M.', explica: '1.000 / 400 = 2,5: el doble de potència costa 2,5 vegades més. I com més gran, pitjor.' },
        { tipus: 'number', unitat: '€', enunciat: 'Quant costa cada 1.000 peticions per segon amb el servidor XXL? Arrodoneix a l\'euro.',
          ok: 186, pista: 'Preu dividit per les milers de peticions: 6.500 / 35.', explica: '6.500 / 35 ≈ 186 € per cada 1.000 peticions per segon, davant dels 80 € del servidor M (400 / 5).' },
        { tipus: 'tria', opcions: ['Límit de l\'escalat vertical', 'No és un límit'],
          enunciat: 'Quines d\'aquestes coses són límits de l\'escalat vertical?',
          elements: ['Hi ha un servidor més gran que es pot comprar, i no n\'hi ha cap més', 'Una màquina el doble de potent costa més del doble', 'Si aquell únic servidor s\'espatlla, la base de dades s\'atura', 'Cal canviar el programa per fer servir el servidor nou', 'MySQL no funciona en màquines amb molta memòria'],
          ok: [0, 0, 0, 1, 1],
          pista: 'L\'apartat 3.1 en diu tres: físic, de preu i de disponibilitat.',
          explica: 'Els tres límits són el màxim físic, el preu i la disponibilitat. En canvi, l\'avantatge principal és que el programa no ha de canviar, i MySQL funciona igual en una màquina petita que en una de gran.' }
      ] },
    /* 4 ------------------------------------------------------------------ */
    { id: 'a4', titol: 'Com funciona un conjunt de rèpliques', icona: '🔁', xp: 50,
      resum: 'Relaciona els conceptes de la replicació i ordena què passa quan cau el primari.',
      intro: 'A MongoDB, un grup de servidors amb les mateixes dades és un conjunt de rèpliques (<i>replica set</i>).',
      passos: [
        { tipus: 'match', enunciat: 'Què és cada cosa?',
          elements: ['Primari', 'Secundari', 'Elecció', 'Replication lag', 'Conjunt de rèpliques'],
          opcions: ['L\'únic servidor que accepta escriptures', 'Copia en ordre els canvis del primari', 'Votació per triar un primari nou', 'El retard dels secundaris a copiar els canvis', 'Grup de servidors amb les mateixes dades'],
          ok: [0, 1, 2, 3, 4], pista: 'Recorda la figura de l\'apartat 3.2.',
          explica: 'Un primari que escriu, secundaris que copien, una elecció si el primari cau, i un petit retard en la còpia: són les peces de la replicació.' },
        { tipus: 'ordena', enunciat: 'Ordena què passa quan cau el primari.',
          elements: ['El primari deixa de funcionar', 'Els secundaris detecten que no respon', 'Els secundaris voten entre ells', 'Un secundari passa a ser el primari', 'L\'aplicació torna a escriure, ara al primari nou'],
          ok: [0, 1, 2, 3, 4], pista: 'Primer la fallada, al final l\'aplicació continua.',
          explica: 'Tot passa en pocs segons i sense que ningú intervingui: l\'aplicació només nota una petita pausa. Ho veuràs al simulador a l\'activitat següent.' }
      ] },
    /* 5 ------------------------------------------------------------------ */
    { id: 'a5', titol: 'Fes caure el primari', icona: '💥', xp: 70,
      resum: 'Fes caure el primari d\'un conjunt de tres rèpliques i comprova que el servei continua.',
      intro: 'El simulador té tres servidors: S1 és el primari. Cada servidor mostra quantes reserves té. Pots fer caure i engegar servidors, escriure reserves i llegir-les.',
      passos: [
        { tipus: 'custom', enunciat: 'Escriu una reserva. Després fes caure el primari, espera l\'elecció i torna a escriure una reserva.',
          crea: repliques({ n: 3,
            objectiu(st) {
              const esc = evs(st, 'escriu', e => e.ok), cau = evs(st, 'cau', e => e.eraP), el = evs(st, 'eleccio');
              if (!esc.length) return buit('Primer escriu una reserva amb el primari S1.');
              if (!cau.length) return buit('Ara fes caure el primari (S1).');
              const iCau = st.log.indexOf(cau[0]);
              if (!esc.some(e => st.log.indexOf(e) < iCau)) return 'Has de fer una escriptura abans de fer caure el primari.';
              if (!el.length) return 'Encara no s\'ha triat cap primari nou.';
              if (!esc.some(e => st.log.indexOf(e) > st.log.indexOf(el[el.length - 1]))) return buit('Hi ha un primari nou. Torna a escriure una reserva.');
              return true;
            },
            fes(a) { a.escriu(); a.commuta('S1'); a.escriu(); } }),
          pista: 'Botó «Escriu una reserva», després «Fes caure S1» i una altra vegada «Escriu una reserva».',
          explica: 'Quan S1 cau, S2 i S3 són majoria (2 de 3) i trien S2 com a primari nou. L\'escriptura següent va a S2: l\'aplicació continua funcionant.' },
        { tipus: 'choice', pos: 2, enunciat: 'Torna a engegar S1. Quin paper té ara?',
          ops: ['Torna com a secundari i es posa al dia amb el primari nou',
                'Torna com a primari, perquè era el primari original',
                'Es queda aturat fins que un administrador el torni a reactivar',
                'Torna com a segon primari i accepta escriptures'],
          pista: 'Només hi pot haver un primari, i ara ja n\'hi ha un.',
          explica: 'Un servidor que torna s\'incorpora com a secundari i copia els canvis que s\'ha perdut. Només hi ha un primari alhora.' }
      ] },
    /* 6 ------------------------------------------------------------------ */
    { id: 'a6', titol: 'La majoria mana', icona: '🗳️', xp: 70,
      resum: 'Descobreix per què un conjunt de rèpliques necessita la majoria per tenir primari.',
      intro: 'Per triar un primari (i per continuar sent-ho) cal que el voti la <b>majoria</b> dels servidors del conjunt: 2 de 3, 3 de 5… Així mai no hi pot haver dos primaris alhora.',
      passos: [
        { tipus: 'custom', enunciat: 'Aconsegueix que el conjunt de tres servidors <b>no accepti escriptures</b> encara que hi hagi <b>algun servidor encès</b>, i comprova-ho intentant escriure.',
          crea: repliques({ n: 3,
            objectiu(st) {
              const vius = st.nodes.filter(n => n.viu).length;
              if (!vius) return 'Has fet caure tots els servidors: així, evidentment, no s\'hi pot escriure. N\'ha de quedar algun d\'encès.';
              if (st.nodes.some(n => n.viu && n.rol === 'primari')) return buit('Encara hi ha un primari: encara s\'hi pot escriure.');
              if (!evs(st, 'escriu', e => !e.ok).length) return buit('No hi ha primari. Comprova-ho intentant escriure una reserva.');
              return true;
            },
            fes(a) { a.commuta('S2'); a.commuta('S3'); a.escriu(); } }),
          pista: 'Què passa si el primari es queda sol?',
          explica: 'Amb dos servidors caiguts, el que queda no té la majoria (1 de 3): si era primari, deixa de ser-ho, i no se\'n pot triar cap altre. Millor no acceptar escriptures que arriscar-se a tenir dues versions de les dades.' },
        { tipus: 'number', unitat: 'servidors', enunciat: 'En un conjunt de <b>5</b> servidors, quants en poden caure com a màxim perquè encara es pugui triar un primari?',
          ok: 2, pista: 'La majoria de 5 és 3.', explica: 'Amb 5 servidors, la majoria és 3: en poden caure 2.' },
        { tipus: 'number', unitat: 'servidors', enunciat: 'I en un conjunt de <b>4</b> servidors?',
          ok: 1, pista: 'La majoria de 4 és 3, no 2.', explica: 'Amb 4, la majoria és 3, i només en pot caure 1: el mateix que amb 3. Per això els conjunts de rèpliques es fan amb un nombre senar de servidors.' }
      ] },
    /* 7 ------------------------------------------------------------------ */
    { id: 'a7', titol: 'Llegir d\'un secundari', icona: '⏱️', xp: 70,
      resum: 'Fes una lectura d\'un secundari abans que es repliqui i veuràs una dada antiga.',
      intro: 'Ara el simulador té <b>retard de replicació</b>: quan escrius al primari, els secundaris no copien el canvi fins que prems «Deixa passar uns mil·lisegons». A la realitat, aquest temps és molt curt, però existeix.',
      passos: [
        { tipus: 'custom', enunciat: 'Escriu una reserva i llegeix-la tot seguit d\'un <b>secundari</b> abans que es repliqui. Després deixa passar el temps i torna a llegir del mateix secundari.',
          crea: repliques({ n: 3, retard: true,
            objectiu(st) {
              const lect = evs(st, 'llegeix', e => e.ok && e.rol === 'secundari');
              if (!evs(st, 'escriu', e => e.ok).length) return buit('Primer escriu una reserva.');
              const antiga = lect.find(e => e.antic);
              if (!antiga) return buit('Llegeix d\'un secundari (S2 o S3) abans de prémer «Deixa passar uns mil·lisegons».');
              const rep = evs(st, 'replica').find(e => st.log.indexOf(e) > st.log.indexOf(antiga));
              if (!rep) return buit('Has llegit una dada antiga. Ara deixa passar el temps perquè es repliqui.');
              if (!lect.some(e => !e.antic && st.log.indexOf(e) > st.log.indexOf(rep))) return buit('Torna a llegir del secundari: ara ja hauria de tenir la reserva.');
              return true;
            },
            fes(a) { a.escriu(); a.llegeix('S2'); a.replica(); a.llegeix('S2'); } }),
          pista: 'Tria S2 a «Llegeix de», escriu, llegeix, prem «Deixa passar uns mil·lisegons» i torna a llegir.',
          explica: 'Just després d\'escriure, el secundari encara no té la reserva: has llegit una dada antiga. Al cap d\'un moment la té. Això és la consistència eventual.' },
        { tipus: 'tria', opcions: ['Pot llegir d\'un secundari', 'Ha de llegir del primari'],
          enunciat: 'Per a cada lectura, es pot fer des d\'un secundari (una mica endarrerit) o ha de ser del primari?',
          elements: ['El client que acaba de pagar vol veure la seva reserva confirmada', 'L\'informe mensual de reserves per hotel', 'Comprovar si queda l\'última habitació abans de vendre-la', 'Les ressenyes que es mostren a la fitxa d\'un hotel', 'Un panell amb el nombre de visites de la web'],
          ok: [1, 0, 1, 0, 0],
          pista: 'Si una dada d\'uns mil·lisegons enrere pot causar un problema, cal el primari.',
          explica: 'Informes, ressenyes i comptadors toleren un petit retard i descarreguen el primari. El que un usuari acaba d\'escriure, o les decisions sobre places limitades, s\'han de llegir del primari.' }
      ] },
    /* 8 ------------------------------------------------------------------ */
    { id: 'a8', titol: 'Replicar no és fer còpies de seguretat', icona: '🗑️', xp: 50,
      resum: 'Descobreix què protegeix la replicació i què no.',
      intro: 'Un divendres a la tarda, algú executa per error <code>db.reserves.deleteMany({})</code> al primari d\'un conjunt de tres rèpliques.',
      passos: [
        { tipus: 'choice', pos: 0, enunciat: 'Què passa amb les reserves als secundaris?',
          ops: ['També s\'esborren, perquè copien tots els canvis',
                'Es conserven, perquè els secundaris no copien esborrats',
                'Es conserven fins que un administrador ho confirmi',
                'Es recuperen soles i tornen al primari en uns segons'],
          pista: 'Els secundaris copien, en ordre, tots els canvis del primari.',
          explica: 'L\'esborrat és un canvi com qualsevol altre i es copia a totes les rèpliques. Per recuperar-se d\'aquest error cal una còpia de seguretat (<code>mongodump</code>, apartat 10).' },
        { tipus: 'tria', opcions: ['La replicació hi ajuda', 'Cal una còpia de seguretat'],
          enunciat: 'Per a cada problema, què hi ajuda?',
          elements: ['El disc d\'un servidor es mor', 'Un programa amb un error modifica malament milers de documents', 'El primari es queda sense corrent', 'Cal tornar a l\'estat de les dades de dilluns passat', 'Algú esborra una col·lecció per error'],
          ok: [0, 1, 0, 1, 1],
          pista: 'La replicació protegeix de les fallades de màquines; no dels errors que es copien.',
          explica: 'La replicació dona disponibilitat davant de fallades de maquinari. Els errors humans i de programa es copien a totes les rèpliques: per a això calen còpies de seguretat.' }
      ] },
    /* 9 ------------------------------------------------------------------ */
    { id: 'a9', titol: 'Repartir en fragments', icona: '🧱', xp: 70,
      resum: 'Tria una clau de fragmentació que reparteixi bé les reserves i que porti les consultes a un sol fragment.',
      intro: 'El simulador té 12 reserves i tres fragments (A, B i C). Segons la clau de fragmentació, cada reserva va a un fragment o a un altre. L\'enrutador envia cada consulta al fragment que toca o, si no ho sap, a tots.',
      passos: [
        { tipus: 'custom', enunciat: 'Prova les claus. Deixa la que reparteixi les reserves <b>sense que cap fragment en tingui més de 5</b> i faci que la consulta «reserves del client 309» vagi a <b>un sol fragment</b>. Fes la consulta per comprovar-ho.',
          crea: fragments({
            objectiu(st, a) {
              if (!st.clau) return buit('Tria una clau de fragmentació.');
              const c = a.compta(), max = Math.max(...Object.values(c));
              if (max > 5) return 'Amb aquesta clau, un fragment té ' + max + ' reserves: la distribució no és equilibrada.';
              const q = [...st.consultes].reverse().find(x => x.tipus === 'qClient');
              if (!q || q.clau !== st.clau) return buit('Ara fes la consulta «Reserves del client 309» amb aquesta clau.');
              if (q.frags !== 1) return 'La consulta ha hagut d\'anar a ' + q.frags + ' fragments. Busca una clau que la dirigeixi a un de sol.';
              return true;
            },
            fes(a) { a.tria('client'); a.consulta('qClient'); } }),
          pista: 'La clau ha d\'aparèixer a la consulta que vols dirigir. El hash reparteix els valors a l\'atzar però sempre igual.',
          explica: 'Amb <code>codi_client</code> (hash), cap fragment no en té més de cinc (3, 5 i 4) i totes les d\'un client són al mateix fragment: la consulta per client va directa. La de Palma, en canvi, ha d\'anar als tres.' },
        { tipus: 'choice', pos: 3, enunciat: 'Amb aquesta clau, per què la consulta «reserves de Palma» ha d\'anar als tres fragments?',
          ops: ['Perquè la ciutat no és la clau i pot ser a qualsevol fragment',
                'Perquè Palma té moltes més reserves que la resta de ciutats juntes',
                'Perquè l\'enrutador sempre pregunta a tots els fragments',
                'Perquè les reserves de Palma estan duplicades als tres'],
          pista: 'L\'enrutador només sap on és cada document segons la clau de fragmentació.',
          explica: 'Si la consulta no inclou la clau, l\'enrutador no sap on són els documents i ha de preguntar a tots, que és molt més lent. És el mateix problema que la clau de partició de Cassandra.' }
      ] },
    /* 10 ----------------------------------------------------------------- */
    { id: 'a10', titol: 'El punt calent', icona: '🔥', xp: 70,
      resum: 'Fragmenta per data i observa on van totes les reserves noves.',
      intro: 'Algú proposa fragmentar les reserves per <code>data_creacio</code> amb rangs: les més antigues a A, les intermèdies a B i les més recents a C. Sembla lògic…',
      passos: [
        { tipus: 'custom', enunciat: 'Tria la clau <code>data_creacio</code> (rangs) i fes arribar <b>5 reserves noves</b>.',
          crea: fragments({ nous: true,
            objectiu(st) {
              const n = [...st.consultes].reverse().find(x => x.tipus === 'nous');
              if (!n) return buit(st.clau === 'data' ? 'Ara fes arribar les 5 reserves noves.' : 'Tria data_creacio (rangs) i fes arribar 5 reserves noves.');
              if (n.clau !== 'data') return 'Les reserves noves han arribat amb una altra clau. Tria data_creacio (rangs) i torna-ho a provar.';
              return true;
            },
            fes(a) { a.tria('data'); a.nous(); } }),
          pista: 'Tria la clau i prem «Arriben 5 reserves noves».',
          explica: 'Totes les reserves noves tenen la data d\'avui i van al mateix fragment, l\'últim.' },
        { tipus: 'number', unitat: 'reserves', enunciat: 'Quantes de les 5 reserves noves han anat al fragment C?',
          ok: 5, pista: 'Mira el registre del simulador o els codis NOU- destacats.', explica: 'Totes cinc. El fragment C rep totes les escriptures i els altres no fan res: tenim tres servidors però treballem com si en tinguéssim un. És un <b>punt calent</b>.' },
        { tipus: 'choice', pos: 1, enunciat: 'Com s\'evita aquest problema?',
          ops: ['Amb un hash de la clau, que reparteix les reserves a l\'atzar',
                'Amb més fragments, perquè així n\'hi ha més on escriure',
                'Amb fragments més grans, perquè hi càpiguen moltes més reserves',
                'Amb una còpia de seguretat diària del fragment C'],
          pista: 'Recorda el quadre «Un mal exemple: fragmentar per data» de l\'apartat 3.2.',
          explica: 'Un hash reparteix els documents de manera uniforme i previsible. Afegir fragments no ajuda: les reserves d\'avui continuarien anant totes a l\'últim.' }
      ] },
    /* 11 ----------------------------------------------------------------- */
    { id: 'a11', titol: 'Triar la clau de fragmentació', icona: '🔑', xp: 60,
      resum: 'Avalua candidates a clau de fragmentació amb els tres criteris de l\'apartat 3.2.',
      intro: 'Una bona clau de fragmentació reparteix les dades i la feina de manera equilibrada, apareix a les consultes més habituals i té molts valors diferents.',
      passos: [
        { tipus: 'tria', opcions: ['Bona clau', 'Mala clau'],
          enunciat: 'La col·lecció de reserves es consulta gairebé sempre per client. Què en penses de cada clau?',
          elements: ['<code>codi_client</code> amb hash', '<code>estat</code> (sis valors possibles)', '<code>data_creacio</code> amb rangs', '<code>hotel.ciutat</code>, quan la meitat de les reserves són de Palma', '<code>_id</code> amb hash, si mai no es consulta per codi'],
          ok: [0, 1, 1, 1, 1],
          pista: 'Aplica els tres criteris a cada una: equilibri, consultes habituals i nombre de valors.',
          explica: 'Només <code>codi_client</code> (hash) compleix les tres coses. <code>estat</code> té pocs valors; la data crea un punt calent; la ciutat desequilibra; i l\'<code>_id</code> reparteix bé, però cap consulta per client aniria a un sol fragment.' },
        { tipus: 'number', unitat: 'fragments', enunciat: 'Si es fragmenta per <code>estat</code>, que només té sis valors, quants fragments com a màxim poden tenir dades?',
          ok: 6, pista: 'Tots els documents amb el mateix valor de la clau van junts.', explica: 'Com a molt 6: per molts servidors que hi posis, la resta no tindran res. Per això la clau ha de tenir molts valors diferents.' }
      ] },
    /* 12 ----------------------------------------------------------------- */
    { id: 'a12', titol: 'Consultes dirigides o a tots', icona: '📨', xp: 50,
      resum: 'Decideix si cada consulta va a un sol fragment o a tots.',
      intro: 'La col·lecció <code>reserves</code> està fragmentada per <code>codi_client</code> (hash) en deu fragments.',
      passos: [
        { tipus: 'tria', opcions: ['Un sol fragment', 'Tots els fragments'],
          enunciat: 'A quants fragments ha de preguntar l\'enrutador?',
          elements: ['<code>find({ codi_client: 309 })</code>', '<code>find({ "hotel._id": 2 })</code>', '<code>find({ codi_client: 309, estat: "check_out" })</code>', '<code>countDocuments({})</code>', '<code>find({ entrada: { $gte: ISODate("2026-12-01") } })</code>', '<code>updateOne({ codi_client: 412, _id: "RES-2026-000118" }, …)</code>'],
          ok: [0, 1, 0, 1, 1, 0],
          pista: 'Només va a un fragment la consulta que inclou el valor exacte de la clau.',
          explica: 'Les consultes que porten el <code>codi_client</code> van directes. La resta (per hotel, per data, comptar-ho tot) han d\'anar a tots deu i ajuntar els resultats.' }
      ] },
    /* 13 ----------------------------------------------------------------- */
    { id: 'a13', titol: 'Replicació i fragmentació juntes', icona: '🏗️', xp: 50,
      resum: 'Calcula els servidors d\'un clúster i compara replicació i fragmentació.',
      intro: 'En un clúster real, cada fragment és un conjunt de rèpliques: així es reparteixen les dades i no es perd cap fragment si cau un servidor.',
      passos: [
        { tipus: 'number', unitat: 'servidors de dades', enunciat: 'Un clúster de MongoDB té 3 fragments i cada fragment és un conjunt de 3 rèpliques. Quants servidors de dades té?',
          ok: 9, pista: 'Fragments × rèpliques de cada fragment.', explica: '3 × 3 = 9 servidors de dades, més els enrutadors i els servidors de configuració.' },
        { tipus: 'number', unitat: 'servidors', enunciat: 'Volen passar a 4 fragments i que cada un aguanti la caiguda de 2 servidors. Quants servidors de dades calen com a mínim?',
          ok: 20, pista: 'Per aguantar 2 caigudes, la majoria ha de ser 3: quants servidors té cada conjunt?', explica: 'Cada conjunt necessita 5 rèpliques (majoria 3, en poden caure 2). 4 × 5 = 20 servidors.' },
        { tipus: 'tria', opcions: ['Replicació', 'Fragmentació'],
          enunciat: 'A quina de les dues tècniques correspon cada característica?',
          elements: ['Copia totes les dades a cada servidor', 'Reparteix una part de les dades a cada servidor', 'Serveix perquè el sistema no caigui', 'Serveix per guardar més dades i repartir escriptures', 'El risc és llegir una dada una mica antiga', 'El risc són consultes a tots els servidors i punts calents'],
          ok: [0, 1, 0, 1, 0, 1],
          pista: 'És la taula final de l\'apartat 3.2.',
          explica: 'La replicació dona disponibilitat i reparteix lectures; la fragmentació dona capacitat i reparteix escriptures. Juntes fan un clúster.' }
      ] },
    /* 14 ----------------------------------------------------------------- */
    { id: 'a14', titol: 'ACID i BASE', icona: '⚖️', xp: 50,
      resum: 'Distingeix les garanties ACID de la filosofia BASE i les dues «consistències».',
      intro: 'En un sol servidor, MySQL garanteix ACID. En un sistema distribuït, garantir-ho és lent i fràgil, i molts sistemes opten per la consistència eventual (BASE).',
      passos: [
        { tipus: 'match', enunciat: 'Què vol dir cada lletra de BASE?',
          elements: ['BA (Basically Available)', 'S (Soft state)', 'E (Eventually consistent)'],
          opcions: ['Respon sempre, encara que no del tot actual', 'L\'estat pot canviar sol mentre es posa al dia', 'Al final, totes les còpies coincideixen'],
          ok: [0, 1, 2], pista: 'És un joc de paraules amb ACID: en química, àcid i base són oposats.', explica: 'BASE prioritza respondre de seguida i deixa que les rèpliques es posin al dia després.' },
        { tipus: 'tria', opcions: ['La C d\'ACID', 'La C de CAP'],
          enunciat: 'La paraula consistència té dos significats. A quin es refereix cada frase?',
          elements: ['Cap reserva no queda amb un codi_hotel inexistent', 'Qualsevol rèplica retorna l\'última escriptura', 'Es compleixen totes les restriccions i claus foranes', 'Dos servidors no diuen coses diferents sobre la mateixa dada'],
          ok: [0, 1, 0, 1], pista: 'ACID parla de regles; CAP parla de còpies.', explica: 'A ACID, consistència vol dir que les dades compleixen les regles. En sistemes distribuïts, que totes les còpies diuen el mateix.' }
      ] },
    /* 15 ----------------------------------------------------------------- */
    { id: 'a15', titol: 'Quan n\'hi ha prou amb «al final»', icona: '⌛', xp: 50,
      resum: 'Decideix en quins casos és acceptable llegir un valor uns segons endarrerit.',
      intro: 'La pregunta clau és: què passa si algú llegeix un valor antic durant uns segons?',
      passos: [
        { tipus: 'tria', opcions: ['Acceptable', 'No acceptable'],
          enunciat: 'És acceptable la consistència eventual en cada cas?',
          elements: ['El comptador de visites d\'un hotel diu 1.532 en lloc de 1.535', 'Dos clients reserven la mateixa última habitació', 'Una ressenya nova triga dos segons a aparèixer', 'Es cobra dues vegades el mateix pagament', 'El rànquing d\'hotels més reservats té un minut de retard', 'El saldo de punts de fidelitat permet gastar-los dues vegades', 'Un sensor mostra la temperatura d\'abans', 'Una factura apareix sense la seva línia de pagament'],
          ok: [0, 1, 0, 1, 0, 1, 0, 1],
          pista: 'Tot el que té diners o places limitades no pot esperar «al final».',
          explica: 'Els casos acceptables són els usos típics de les bases de dades no relacionals (apartat 2). Els no acceptables són el cor del negoci, que vam deixar a MySQL.' }
      ] },
    /* 16 ----------------------------------------------------------------- */
    { id: 'a16', titol: 'Els dos recepcionistes', icona: '☎️', xp: 80,
      resum: 'Reprodueix l\'exemple del teorema CAP: talla la línia i intenta vendre l\'última habitació.',
      intro: 'L\'hotel té dos edificis i una recepció a cada un, amb una llibreta de reserves cadascuna. Quan venen una habitació, es truquen perquè l\'altra ho apunti. Queda <b>una sola habitació</b> lliure.',
      passos: [
        { tipus: 'custom', enunciat: 'El sistema és <b>AP</b>: cada recepció continua venent encara que no pugui avisar l\'altra. Talla la línia, ven l\'habitació a <b>totes dues</b> recepcions i després arregla la línia.',
          crea: cap({ mode: 'AP',
            objectiu(st) {
              const v = evs(st, 'venda', e => e.ok && e.tallat);
              if (!evs(st, 'talla').length) return buit('Primer talla la línia.');
              if (new Set(v.map(e => e.id)).size < 2) return buit('Amb la línia tallada, ven l\'habitació a la recepció A i a la B.');
              if (!evs(st, 'reconnecta', e => e.conflicte).length) return buit('Ara arregla la línia i mira què passa quan es comparen les llibretes.');
              return true;
            },
            fes(a) { a.linia(); a.demana('A'); a.demana('B'); a.linia(); } }),
          pista: '«Talla la línia», «demana a A», «demana a B» i «Arregla la línia».',
          explica: 'Les dues recepcions han atès el client (disponibilitat), però les llibretes s\'han contradit: una habitació venuda dues vegades. En arreglar la línia, cal resoldre el conflicte.' },
        { tipus: 'custom', nou: true, enunciat: 'Ara el sistema és <b>CP</b>: abans de vendre, la recepció ho ha de confirmar amb l\'altra. Talla la línia i intenta vendre l\'habitació a la recepció A.',
          crea: cap({ mode: 'CP',
            objectiu(st) {
              if (!evs(st, 'talla').length) return buit('Primer talla la línia.');
              if (!evs(st, 'venda', e => !e.ok && e.motiu === 'particio').length) return buit('Amb la línia tallada, intenta vendre l\'habitació a la recepció A.');
              return true;
            },
            fes(a) { a.linia(); a.demana('A'); } }),
          pista: '«Talla la línia» i «Un client demana l\'habitació a A».',
          explica: 'La recepció no ven: prefereix no respondre (no està disponible) abans que arriscar-se a contradir l\'altra llibreta. No hi ha una tercera opció.' },
        { tipus: 'choice', pos: 2, enunciat: 'Què diu, doncs, el teorema CAP?',
          ops: ['Amb una partició, cal triar entre consistència i disponibilitat',
                'Un sistema distribuït mai no pot ser alhora consistent ni disponible',
                'Quan la xarxa funciona, no es pot tenir C i A alhora',
                'Cal triar dues de les tres propietats quan es dissenya'],
          pista: 'La tria només apareix quan la línia està tallada.',
          explica: 'Quan hi ha una partició, no es poden garantir totes dues coses. Com que les particions passen, P no és opcional: la tria real és què fas quan n\'hi ha una. Amb la xarxa bé, es poden tenir C i A.' }
      ] },
    /* 17 ----------------------------------------------------------------- */
    { id: 'a17', titol: 'CP o AP', icona: '🔀', xp: 60,
      resum: 'Classifica sistemes i decisions com a CP o AP.',
      intro: 'Un sistema CP prefereix no respondre abans que donar dades contradictòries. Un sistema AP respon sempre i reconcilia les diferències després.',
      passos: [
        { tipus: 'tria', opcions: ['CP', 'AP'],
          enunciat: 'Cada comportament durant una partició, és propi d\'un sistema CP o AP?',
          elements: ['Un primari de MongoDB aïllat de la majoria deixa d\'acceptar escriptures', 'Qualsevol rèplica de Cassandra accepta escriptures i després es posen d\'acord', 'El carro de la compra d\'Amazon (Dynamo) sempre deixa afegir productes', 'El caixer no dona diners si no pot confirmar el saldo amb el banc', 'Una xarxa social mostra els «m\'agrada» encara que no estiguin al dia'],
          ok: [0, 1, 1, 0, 1],
          pista: 'Si es nega a respondre per no contradir-se, és CP. Si respon igualment, és AP.',
          explica: 'MongoDB per defecte i un caixer automàtic són CP; Cassandra, Dynamo i els comptadors d\'una xarxa social són AP. Molts sistemes permeten ajustar aquesta tria operació per operació.' },
        { tipus: 'choice', pos: 0, enunciat: 'Per què es diu que la P de CAP no és opcional?',
          ops: ['Perquè les fallades de xarxa passen i no es poden evitar',
                'Perquè tots els sistemes moderns ja són tolerants a particions',
                'Perquè sense la P no es poden tenir ni la C ni l\'A',
                'Perquè la P és l\'única propietat que es pot garantir'],
          pista: 'Cables, xarxes i servidors fallen.',
          explica: 'No pots decidir que no hi haurà particions. Per això la versió «tria dues de tres» és enganyosa: la decisió real és entre C i A quan hi ha una partició.' }
      ] },
    /* 18 ----------------------------------------------------------------- */
    { id: 'a18', titol: 'I sense particions? PACELC', icona: '🐢', xp: 50,
      resum: 'Aplica l\'ampliació PACELC: fins i tot amb la xarxa bé, la consistència té un preu.',
      intro: 'El 2010, Daniel Abadi va completar CAP: si hi ha partició (P), tria entre disponibilitat (A) i consistència (C); si no (E, <i>else</i>), tria entre rapidesa (L, latència) i consistència (C).',
      passos: [
        { tipus: 'tria', opcions: ['Prioritza la rapidesa (L)', 'Prioritza la consistència (C)'],
          enunciat: 'Amb la xarxa funcionant bé, què prioritza cada configuració?',
          elements: ['Una escriptura es confirma quan l\'ha guardada un sol servidor', 'Una escriptura espera que la confirmi la majoria de rèpliques', 'Les lectures es fan de qualsevol rèplica, la més propera', 'Les lectures només es fan del primari'],
          ok: [0, 1, 0, 1],
          pista: 'Esperar altres servidors fa l\'operació més lenta però més segura.',
          explica: 'A MongoDB, <code>{ w: "majority" }</code> i llegir del primari són més consistents i més lents; confirmar amb un sol servidor o llegir de qualsevol rèplica és més ràpid. Ho veuràs a l\'apartat 10.3.' },
        { tipus: 'choice', pos: 3, enunciat: 'Per a la confirmació d\'un pagament, quina opció triaries?',
          ops: ['Esperar la majoria de rèpliques, encara que sigui més lent',
                'Confirmar amb un sol servidor, perquè el client no hagi d\'esperar',
                'No confirmar-lo fins l\'endemà, quan es facin les còpies',
                'Confirmar-lo al client abans d\'escriure\'l enlloc'],
          pista: 'Perdre un pagament és molt pitjor que esperar uns mil·lisegons.',
          explica: 'Per als diners es prioritza la consistència. Uns mil·lisegons més d\'espera són un preu petit comparat amb perdre un pagament confirmat.' }
      ] },
    /* 19 ----------------------------------------------------------------- */
    { id: 'a19', titol: 'Persistència políglota', icona: '🧰', xp: 60,
      resum: 'Reparteix les dades de la cadena entre diverses bases de dades i valora els costos.',
      intro: 'Fer servir diverses bases de dades, cada una per al que fa millor, s\'anomena persistència políglota.',
      passos: [
        { tipus: 'grid', capFila: 'Dades', taules: ['MySQL', 'MongoDB', 'Redis', 'Cassandra', 'Neo4j'],
          enunciat: 'On posaries cada conjunt de dades de la cadena? Marca una sola base de dades per fila.',
          files: ['reserves i factures', 'fitxes dels hotels', 'sessions de la web', 'lectures dels termòmetres', 'recomanacions d\'hotels', 'comptadors de places lliures', 'ressenyes dels clients'],
          ok: { 'reserves i factures': [0], 'fitxes dels hotels': [1], 'sessions de la web': [2], 'lectures dels termòmetres': [3], 'recomanacions d\'hotels': [4], 'comptadors de places lliures': [2], 'ressenyes dels clients': [1] },
          pista: 'Diners a MySQL; fitxes variables a MongoDB; claus ràpides i efímeres a Redis; sèries temporals a Cassandra; camins a Neo4j.',
          explica: 'És l\'arquitectura de la figura de l\'apartat 3.5. Les ressenyes, documents independents amb estructura variable, van a MongoDB: és el que farem a la pràctica de l\'apartat 12.' },
        { tipus: 'tria', opcions: ['És un cost real', 'No és cap cost'],
          enunciat: 'Quins d\'aquests són costos reals de la persistència políglota?',
          elements: ['Cada sistema s\'ha d\'instal·lar, vigilar, protegir i copiar', 'Cap sistema no pot garantir una referència a un altre sistema', 'No es pot fer un COMMIT que inclogui MySQL i MongoDB alhora', 'Les dades de MySQL deixen de poder-se consultar amb SQL', 'Redis no es pot fer servir si la cadena té MySQL'],
          ok: [0, 0, 0, 1, 1],
          pista: 'Pensa en manteniment, en integritat i en transaccions.',
          explica: 'Més sistemes per mantenir, referències que ningú no comprova i cap transacció comuna. Per això el consell és començar pel més senzill i afegir sistemes només per a problemes concrets.' }
      ] },
    /* 20 ----------------------------------------------------------------- */
    { id: 'a20', titol: 'Repte: el clúster de la cadena', icona: '🏨', xp: 90,
      resum: 'Pren decisions d\'arquitectura per a un cas complet: rèpliques, fragments, consistència i models.',
      intro: 'La cadena llança una aplicació mòbil. Els clients hi consulten hotels, reserven, escriuen ressenyes i reben recomanacions. S\'esperen molts usuaris i no es pot aturar mai.',
      passos: [
        { tipus: 'choice', pos: 1, enunciat: 'Les ressenyes es guardaran a MongoDB. Per no aturar-se mai si cau un servidor, què cal com a mínim?',
          ops: ['Un conjunt de rèpliques de tres servidors',
                'Un sol servidor molt gran amb discos ràpids',
                'Tres fragments d\'un servidor cadascun',
                'Una còpia de seguretat cada nit a un altre disc'],
          pista: 'La disponibilitat ve de la replicació, i la majoria de 2 servidors no aguanta cap caiguda.',
          explica: 'Amb tres rèpliques, si en cau una les altres dues són majoria i trien un primari. Tres fragments d\'un servidor cadascun no aguanten la caiguda de cap: es perdria un terç de les dades.' },
        { tipus: 'choice', pos: 2, enunciat: 'Les ressenyes es consulten gairebé sempre per hotel. Si algun dia cal fragmentar-les, quina clau triaries?',
          ops: ['L\'identificador de l\'hotel (hotel._id) amb hash',
                'La data de la ressenya, amb rangs per mesos i anys',
                'La valoració de l\'1 al 5 de cada ressenya',
                'El país del client que ha escrit la ressenya'],
          pista: 'La clau ha de ser a les consultes habituals, repartir bé i tenir molts valors.',
          explica: 'Amb l\'hotel (hash), les ressenyes d\'un hotel són juntes i la consulta habitual va a un sol fragment. La data crearia un punt calent i la valoració només té cinc valors.' },
        { tipus: 'tria', opcions: ['Consistència immediata', 'Consistència eventual'],
          enunciat: 'Quina consistència necessita cada funció de l\'aplicació?',
          elements: ['Pagar una reserva', 'Veure el nombre de ressenyes d\'un hotel', 'Comprovar si queda l\'última habitació', 'Mostrar els hotels recomanats', 'Bescanviar punts de fidelitat'],
          ok: [0, 1, 0, 1, 0],
          pista: 'Diners i places limitades, immediata. La resta pot esperar uns segons.',
          explica: 'Pagaments, places i punts són al cor del negoci i es queden a MySQL amb transaccions. Comptadors i recomanacions toleren un petit retard.' },
        { tipus: 'number', unitat: 'servidors de dades', enunciat: 'Si les ressenyes es reparteixen en 2 fragments, cada un amb un conjunt de 3 rèpliques, quants servidors de dades de MongoDB caldran?',
          ok: 6, pista: 'Fragments × rèpliques.', explica: '2 × 3 = 6, més els enrutadors i els servidors de configuració. Però recorda el consell: primer, el més senzill que resolgui el problema.' }
      ] }
  ];

  const INSIGNIES = [
    { id: 'primera', ab: '1', nom: 'Primer servidor', desc: 'Completa la primera activitat', p: s => [s.n, 1] },
    { id: 'meitat', ab: '10', nom: 'A mig clúster', desc: 'Completa 10 activitats', p: s => [s.n, 10] },
    { id: 'totes', ab: '20', nom: 'Arquitecte/a de sistemes distribuïts', desc: 'Completa les 20 activitats', p: s => [s.n, 20] },
    { id: 'escala', ab: '🖥️', nom: 'Sense sostre', desc: 'L\'activitat 2 (simulador d\'escalat) sense cap errada', p: s => [s.perfecta('a2') ? 1 : 0, 1] },
    { id: 'repliques', ab: '🔁', nom: 'Supervivent', desc: 'Completa les activitats de rèpliques (4 a 8)', p: s => [['a4', 'a5', 'a6', 'a7', 'a8'].filter(x => s.fet(x)).length, 5] },
    { id: 'majoria', ab: '🗳️', nom: 'Sempre majoria', desc: 'L\'activitat 6 sense cap errada', p: s => [s.perfecta('a6') ? 1 : 0, 1] },
    { id: 'fragments', ab: '🧱', nom: 'Sense punts calents', desc: 'Completa les activitats de fragmentació (9 a 13)', p: s => [['a9', 'a10', 'a11', 'a12', 'a13'].filter(x => s.fet(x)).length, 5] },
    { id: 'cap', ab: '☎️', nom: 'Teorema CAP', desc: 'Les activitats 16 i 17 sense cap errada', p: s => [['a16', 'a17'].filter(x => s.perfecta(x)).length, 2] },
    { id: 'ull', ab: '👁', nom: 'Ull de sistemes', desc: '7 activitats sense cap errada', p: s => [s.perfectes, 7] },
    { id: 'impecable', ab: '★', nom: 'Impecable', desc: 'Les 20 activitats sense cap errada', p: s => [s.perfectes, 20] },
    { id: 'llamp', ab: '⚡', nom: 'Llamp', desc: 'Una activitat sense errades en menys de 90 segons', p: s => [s.llamp ? 1 : 0, 1] },
    { id: 'tenacitat', ab: '💪', nom: 'Tenacitat', desc: 'Acaba una activitat després de 3 errades, sense mirar la solució', p: s => [s.tenac ? 1 : 0, 1] }
  ];
  const XP_INSIGNIA = 20;

  self.ACTIVITATS = { id: 'u8-per-dins', titol: 'Tema 8 · Activitats 3 · Com funcionen per dins', nom: 'Activitats 3 · Com funcionen per dins',
    subtitol: 'Vint activitats amb simuladors per entendre l\'escalat, la replicació, la fragmentació, la consistència i el teorema CAP (apartat 8.3).',
    tema: 'Tema 8 · Bases de dades no relacionals · Activitats', curs: ['u8', 'activitats', 'per-dins'], A, INSIGNIES, XP_INSIGNIA };
})();
