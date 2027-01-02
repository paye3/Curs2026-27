
{
const D = self.ACTIVITATS, A = D.A, INS = D.INSIGNIES;
const ARREL = D.arrel || '../../../';
document.title = D.titol;
{ // l'enllaç «← Curs» porta al mòdul de la sèrie
  const M = self.CURS_MODUL && D.curs && self.CURS_MODUL(D.curs[0]);
  const a = document.querySelector('.crumbs a');
  if (M && a) { a.href = ARREL + '#' + M.id; a.textContent = '← ' + M.titol; }
}
if (document.getElementById('titol')) { document.getElementById('titol').textContent = D.nom || D.titol; document.getElementById('subtitol').textContent = D.subtitol || ''; document.getElementById('tema').textContent = D.tema || ''; }
const API = String(self.HOTEL_API || '').replace(/\/+$/, '');
const $ = id => document.getElementById(id);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const L = 'ABCDEF';

/* ---------- sessió i mode ---------- */
let SES = null, PROF = null;
try { SES = JSON.parse(localStorage.getItem('hotelsql.sessio') || 'null'); } catch (e) { /* res */ }
try { PROF = sessionStorage.getItem('hotelsql.prof'); } catch (e) { /* res */ }
// en una pestanya amb la sessió del professor, mana la del professor (encara que hi hagi un alumne desat al navegador)
if (PROF) SES = null;
const MODE = SES && SES.token ? 'alumne' : PROF ? 'prof' : 'cap';
const KEY = 'act.' + D.id + ':' + (SES ? SES.usuari : 'prof');
const blank = () => ({ v: 1, fets: {}, errors: {}, temps: {}, badges: {}, flags: {}, mod: 0 });
let S = blank();
try { const raw = MODE === 'alumne' && localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch (e) { /* res */ }
let XP_ALTRES = 0;

/* ---------- càlculs ---------- */
const fet = id => !!S.fets[id];
const nFets = () => A.filter(a => fet(a.id)).length;
const perfectes = () => A.filter(a => S.fets[a.id] && S.fets[a.id].perfecte).length;
const ctx = () => ({ n: nFets(), fet, perfectes: perfectes(), perfecta: id => !!(S.fets[id] && S.fets[id].perfecte), llamp: !!S.flags.llamp, tenac: !!S.flags.tenac });
const xpAct = () => A.reduce((s, a) => s + (S.fets[a.id] ? S.fets[a.id].xp : 0), 0) + Object.keys(S.badges).length * D.XP_INSIGNIA;
const xpTotal = () => xpAct() + XP_ALTRES;
const desbloquejada = i => MODE === 'prof' || i === 0 || fet(A[i - 1].id) || fet(A[i].id);

/* ---------- desar ---------- */
const sync = { sha: null, t: null, busy: false, again: false };
function resum() {
  const act = {};
  A.forEach(a => { const f = S.fets[a.id]; const e = S.errors[a.id] || 0, t = S.temps[a.id] || 0; if (f || e || t) act[a.id] = [f ? 1 : 0, f ? f.errors : e, t, f && f.solucio ? 1 : 0, f && f.perfecte ? 1 : 0]; });
  return { nom: SES && SES.nom, xp: xpAct(), fets: nFets(), perfectes: perfectes(), insignies: Object.keys(S.badges).length, temps: Object.values(S.temps).reduce((x, y) => x + y, 0), act };
}
function save(urgent) {
  if (MODE !== 'alumne') return;
  S.mod = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* res */ }
  clearTimeout(sync.t); sync.t = setTimeout(push, urgent ? 300 : 4000);
}
// si l'alumne surt de la pàgina amb canvis per enviar, s'envien igualment (keepalive)
function pushAraMateix() {
  if (MODE !== 'alumne' || !sync.t) return;
  clearTimeout(sync.t); sync.t = null;
  try { fetch(API + '/api/act/' + D.id, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + SES.token }, body: JSON.stringify({ estat: S, resum: resum(), sha: sync.sha }) }); } catch (e) { /* res */ }
}
addEventListener('pagehide', pushAraMateix);
document.addEventListener('visibilitychange', () => { if (document.hidden) pushAraMateix(); });
async function push() {
  sync.t = null;
  if (sync.busy) { sync.again = true; return; }
  sync.busy = true;
  try {
    const r = await fetch(API + '/api/act/' + D.id, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + SES.token }, body: JSON.stringify({ estat: S, resum: resum(), sha: sync.sha }) });
    if (r.ok) sync.sha = (await r.json()).sha;
  } catch (e) { /* es tornarà a provar al proper desat */ }
  sync.busy = false;
  if (sync.again) { sync.again = false; push(); }
}
async function carrega() {
  try {
    const r = await fetch(API + '/api/act/' + D.id, { headers: { Authorization: 'Bearer ' + SES.token } });
    if (r.status === 401) { gate('Cal tornar a entrar', 'La sessió ha caducat. Entra de nou al portal del curs.'); return; }
    if (r.status === 404 || r.status === 400) banner('El servidor encara no desa aquestes activitats: el progrés es guarda només en aquest navegador fins que el professorat l\'actualitzi.');
    if (!r.ok) return;
    const j = await r.json(); sync.sha = j.sha;
    if (j.estat && (j.estat.mod || 0) > (S.mod || 0)) { S = Object.assign(blank(), j.estat); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* res */ } }
    else if (S.mod && (!j.estat || S.mod > (j.estat.mod || 0))) push();
  } catch (e) { banner('Sense connexió: el progrés es desa en aquest navegador i s\'enviarà més tard.'); }
}

/* ---------- capçalera i mapa ---------- */
function banner(html) { $('banners').insertAdjacentHTML('beforeend', '<div class="banner">' + html + '</div>'); }
function gate(t, p) {
  const g = document.createElement('div'); g.className = 'gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true');
  g.innerHTML = '<div><h2>' + esc(t) + '</h2><p>' + esc(p) + '</p><a class="btn pri" href="' + ARREL + '">Ves al curs</a></div>';
  document.body.appendChild(g); document.querySelectorAll('main,header').forEach(e => e.setAttribute('inert', ''));
}
const MOD = /^lm/.test(D.id) ? 'lm' : 'bd';   // mòdul de la sèrie: cada mòdul té el seu rang
function renderTop() {
  const xp = xpTotal(), r = self.JOC ? self.JOC.info(xp, MOD) : { i: 0, nom: '', falten: 0, pct: 0, seguent: null };
  $('rkN').textContent = r.i + 1; $('rkNom').textContent = r.nom;
  $('rkXp').textContent = xp + ' XP del mòdul' + (r.seguent ? ' · ' + r.falten + ' per a ' + r.seguent : '');
  $('rkBar').style.width = r.pct + '%';
}
function renderMapa() {
  renderTop();
  $('stats').innerHTML = '<div class="stat"><b>' + nFets() + '/' + A.length + '</b><small>activitats fetes</small></div><div class="stat"><b>' + perfectes() + '</b><small>sense cap errada</small></div>' +
    '<div class="stat"><b>' + xpAct() + '</b><small>XP en aquestes activitats</small></div><div class="stat"><b>' + Object.keys(S.badges).length + '/' + INS.length + '</b><small>insígnies</small><br><button class="btn" id="insBtn">Veure-les</button></div>';
  $('insBtn').onclick = mostraInsignies;
  $('cami').innerHTML = A.map((a, i) => {
    const f = S.fets[a.id], ok = desbloquejada(i);
    const estat = f ? (f.perfecte ? '★ Perfecta' : '✓ Feta') : ok ? 'Pendent' : '🔒 Fes l\'anterior';
    return '<button class="ac' + (f ? ' fet' : '') + (f && f.perfecte ? ' perf' : '') + '" data-i="' + i + '"' + (ok ? '' : ' disabled') + '>' +
      '<span class="n">Activitat ' + (i + 1) + '</span><span class="ico" aria-hidden="true">' + a.icona + '</span><h3>' + esc(a.titol) + '</h3><p>' + esc(a.resum) + '</p>' +
      '<span class="peu"><span class="estat">' + estat + '</span><span class="xp">' + (f ? f.xp + ' XP' : 'fins a ' + Math.floor(a.xp * 1.5) + ' XP') + '</span></span></button>';
  }).join('');
  $('cami').querySelectorAll('.ac').forEach(b => b.onclick = () => obre(+b.dataset.i));
}
function medalla(b, mida) {
  mida = mida || 56;
  return '<svg width="' + mida + '" height="' + mida + '" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27" fill="#6b5bd6"/><circle cx="30" cy="30" r="21" fill="#ffc94d"/><text x="30" y="36" text-anchor="middle" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="16" fill="#0a2540">' + esc(b.ab) + '</text></svg>';
}
function mostraInsignies() {
  const c = ctx();
  modal('<h2>Insígnies</h2><p>Cada insígnia dona ' + D.XP_INSIGNIA + ' XP més, que compten per al teu rang del curs.</p><div class="ins-grid">' + INS.map(b => {
    const got = !!S.badges[b.id], [v, t] = b.p(c);
    return '<div class="medalla' + (got ? '' : ' off') + '">' + medalla(b) + '<b>' + esc(b.nom) + '</b><small>' + esc(b.desc) + '</small><small>' + (got ? 'Aconseguida' : Math.min(v, t) + '/' + t) + '</small></div>';
  }).join('') + '</div><div class="accions" style="justify-content:flex-end"><button class="btn" id="mTanca">Tanca</button></div>');
  $('mTanca').onclick = tancaModal;
}
function modal(html) { $('modalBox').innerHTML = html; $('modal').classList.add('open'); }
function tancaModal() { $('modal').classList.remove('open'); }
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') tancaModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') tancaModal(); });
function toast(t, p) { const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = '<b>' + esc(t) + '</b>' + esc(p || ''); $('toasts').appendChild(d); setTimeout(() => d.remove(), 4200); }

/* ---------- utilitats de dibuix ---------- */
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function barreja(arr, seed) { const a = arr.slice(); let x = seed || 1; for (let i = a.length - 1; i > 0; i--) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const k2 = (r, c) => r + ',' + c;
// cada alumne veu els elements i les opcions en un ordre propi (sempre el mateix per a ell)
const USR = SES && SES.usuari ? SES.usuari : 'prof';
const llavor = (a, n, x) => hash(a.id + ':' + n + ':' + x + ':' + USR);
// ordre de les opcions tal que les respostes correctes, llegides de dalt a baix, no segueixin cap seqüència (1a, 2a, 3a…)
function ordreOpcions(nOps, respostes, seed) {
  let millor = null, pitjor = Infinity;
  for (let k = 0; k < 400; k++) {
    const ord = barreja([...Array(nOps).keys()], seed + k * 7919), pos = respostes.map(r => ord.indexOf(r));
    let pen = 0;
    for (let i = 0; i < pos.length; i++) { if (pos[i] === i) pen += 2; if (i && Math.abs(pos[i] - pos[i - 1]) === 1) pen += 3; if (i && pos[i] === pos[i - 1] && respostes[i] !== respostes[i - 1]) pen += 1; }
    if (pen < pitjor) { pitjor = pen; millor = ord; if (!pen) break; }
  }
  return millor;
}
function taulaHtml(t, opt) {
  opt = opt || {};
  const clau = new Set(t.clau || []), esb = new Set(opt.esborrades || []), bloq = new Set(opt.bloq || []);
  const mode = opt.mode;
  let h = '<div class="tw' + (mode ? ' clic' : '') + '"><table aria-label="Taula ' + esc(t.nom) + '"><thead><tr><th class="rn">#</th>' + t.cols.map((c, j) =>
    '<th class="' + (clau.has(j) ? 'key ' : '') + (mode === 'col' ? (bloq.has(j) ? 'bloq' : 'c') : '') + '" data-c="' + j + '"' + (mode === 'col' && !bloq.has(j) ? ' tabindex="0" role="button" aria-pressed="false"' : '') + '>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>';
  t.rows.forEach((r, i) => {
    h += '<tr class="' + (mode === 'row' ? 'r' : '') + (esb.has(i) ? ' esb' : '') + '" data-r="' + i + '"' + (mode === 'row' ? ' tabindex="0" role="button" aria-pressed="false"' : '') + '><td class="rn">' + (i + 1) + '</td>' +
      r.map((v, j) => { const cl = (mode === 'cell' || (mode === 'edit' && j === opt.ecol)) ? 'c' : ''; return '<td class="' + cl + (cl && mode === 'edit' ? ' ed' : '') + '" data-r="' + i + '" data-c="' + j + '"' + (cl ? ' tabindex="0" role="button" aria-pressed="false"' : '') + '>' + esc(v) + '</td>'; }).join('') + '</tr>';
  });
  return h + '</tbody></table></div>';
}
function activable(el, fn) { el.addEventListener('click', fn); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } }); }
function grafic(g) {
  const t = g.taula, vals = g.cols.map(c => new Set(t.rows.map(r => r[t.cols.indexOf(c)])).size), max = Math.max(...vals, t.rows.length);
  const W = 520, bh = 30, H = g.cols.length * (bh + 12) + 30;
  let s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Valors diferents per columna: ' + g.cols.map((c, i) => c + ' ' + vals[i]).join(', ') + '">';
  g.cols.forEach((c, i) => {
    const y = 10 + i * (bh + 12), w = (W - 200) * vals[i] / max;
    s += '<text x="0" y="' + (y + 20) + '">' + esc(c) + '</text><rect class="b" x="110" y="' + y + '" width="' + w + '" height="' + bh + '" rx="6"/><text x="' + (118 + w) + '" y="' + (y + 20) + '">' + vals[i] + ' valors diferents</text>';
  });
  return s + '<text x="0" y="' + (H - 4) + '" style="fill:var(--mute)">La taula té ' + t.rows.length + ' files.</text></svg>';
}
function diagramaER() {
  return '<svg class="er" viewBox="0 0 760 230" role="img" aria-label="Model E-R: ALUMNE relació MATRÍCULA N a M amb MÒDUL, amb l\'atribut nota; MÒDUL relació IMPARTEIX N a 1 amb PROFESSOR">' +
    '<path class="l" d="M140 70H215M325 70H410M520 70H550M610 70V120M610 180V150"/>' +
    '<rect class="e" x="20" y="40" width="120" height="60" rx="6"/><text x="80" y="76" text-anchor="middle">ALUMNE</text><text class="at" x="80" y="122" text-anchor="middle">dni, nom, telèfon</text>' +
    '<polygon class="r" points="270,30 325,70 270,110 215,70"/><text x="270" y="74" text-anchor="middle" style="font-size:12px">MATRÍCULA</text><text class="at" x="270" y="130" text-anchor="middle">nota</text>' +
    '<text class="at" x="185" y="62">N</text><text class="at" x="350" y="62">M</text>' +
    '<rect class="e" x="410" y="40" width="110" height="60" rx="6"/><text x="465" y="76" text-anchor="middle">MÒDUL</text><text class="at" x="465" y="122" text-anchor="middle">codi, nom, hores</text>' +
    '<path class="l" d="M520 70H560"/><polygon class="r" points="610,30 660,70 610,110 560,70"/><text x="610" y="74" text-anchor="middle" style="font-size:12px">IMPARTEIX</text>' +
    '<text class="at" x="532" y="62">N</text><text class="at" x="618" y="138">1</text>' +
    '<path class="l" d="M610 110V150"/><rect class="e" x="550" y="150" width="120" height="56" rx="6"/><text x="610" y="183" text-anchor="middle">PROFESSOR</text><text class="at" x="610" y="222" text-anchor="middle">nom, despatx</text></svg>';
}

/* ---------- diagrama de dependències (el mateix dibuix que a la teoria) ---------- */
const NOMDF = { c: 'completa', p: 'parcial', t: 'transitiva', a: 'dependència' };
function dfdSvg(d) {
  const at = d.at, key = new Set(d.k || []);
  const deps = d.df.split(';').map(x => x.trim()).filter(Boolean).map(x => { const [lr, ty] = x.split(':'); const [l, r] = lr.split('>'); return { l: l.split(',').map(y => y.trim()), r: r.split(',').map(y => y.trim()), t: (ty || 'a').trim() }; });
  const W = at.map(a => Math.max(64, a.length * 8.2 + 22)), GAP = 12, H = 34, Y0 = 8;
  const X = []; let x = 8; W.forEach(w => { X.push(x); x += w + GAP; });
  const outs = at.map(() => []), ins = at.map(() => []);
  deps.forEach((dd, j) => { dd.l.forEach(a => outs[at.indexOf(a)].push(j)); dd.r.forEach(a => ins[at.indexOf(a)].push(j)); });
  const slot = (list, a, j) => { const i = at.indexOf(a), k = list[i].indexOf(j), n = list[i].length; return X[i] + W[i] * (k + 1) / (n + 1); };
  const width = x - GAP + 8, base = Y0 + H;
  let svg = '';
  at.forEach((a, i) => { svg += '<rect class="at' + (key.has(a) ? ' k' : '') + '" x="' + X[i] + '" y="' + Y0 + '" width="' + W[i] + '" height="' + H + '" rx="6"/><text x="' + (X[i] + W[i] / 2) + '" y="' + (Y0 + 22) + '" text-anchor="middle"' + (key.has(a) ? ' text-decoration="underline"' : '') + '>' + esc(a) + '</text>'; });
  deps.forEach((dd, j) => {
    const y = base + 18 + j * 22, ls = dd.l.map(a => slot(outs, a, j)), lmin = Math.min(...ls), lmax = Math.max(...ls), from = dd.l.length > 1 ? (lmin + lmax) / 2 : ls[0];
    let p = '', dots = '';
    ls.forEach(lx => { p += 'M' + lx + ' ' + base + 'V' + y; });
    if (dd.l.length > 1) { p += 'M' + lmin + ' ' + y + 'H' + lmax; ls.forEach(lx => { dots += '<circle class="h' + dd.t + '" cx="' + lx + '" cy="' + y + '" r="2.6"/>'; }); }
    dd.r.forEach(r => { const rx = slot(ins, r, j); p += 'M' + from + ' ' + y + 'H' + rx + 'V' + (base + 7); dots += '<path class="h' + dd.t + '" d="M' + (rx - 5) + ' ' + (base + 9) + 'L' + rx + ' ' + (base + 1) + 'L' + (rx + 5) + ' ' + (base + 9) + 'Z" style="stroke:none"/>'; });
    svg = '<path class="' + dd.t + '" d="' + p + '"/>' + svg + dots;
  });
  const types = [...new Set(deps.map(dd => dd.t))].filter(t => t !== 'a');
  let h = base + 18 + deps.length * 22;
  if (types.length) { let lx = 8; svg += '<g class="lg">'; types.forEach(t => { svg += '<path class="' + t + '" d="M' + lx + ' ' + (h + 6) + 'H' + (lx + 22) + '"/><text x="' + (lx + 28) + '" y="' + (h + 10) + '">' + NOMDF[t] + '</text>'; lx += 120; }); svg += '</g>'; h += 18; }
  const label = deps.map(dd => dd.l.join(', ') + ' → ' + dd.r.join(', ')).join('; ');
  return '<div class="dfd"><svg viewBox="0 0 ' + Math.max(width, 260) + ' ' + h + '" width="' + Math.max(width, 260) + '" role="img" aria-label="Dependències: ' + esc(label) + '">' + svg + '</svg></div>';
}
// el que s'ensenya damunt d'un pas de resposta: una taula, un diagrama E-R, un diagrama de dependències o un gràfic
function visual(p) {
  return (p.html || '') + (p.mostra ? '<div class="tws">' + p.mostra.map(t => '<div class="tw-n"><p class="tnom">' + esc(t.nom) + '</p>' + taulaHtml(t, {}) + '</div>').join('') + '</div>' : '') + (p.taula ? taulaHtml(p.taula, {}) : '') + (p.dfd ? dfdSvg(p.dfd) : '') + (p.diagrama ? diagramaER() : '') + (p.grafic ? grafic(p.grafic) : '') + (p.esquema ? '<p class="df" style="margin:0 0 12px">' + p.esquema + '</p>' : '');
}

/* ---------- tipus de pas: cada un retorna { el, check() -> {ok, msg, buit}, solucio() } ---------- */
const PASSOS = {
  cells(p) {
    const el = document.createElement('div'), sel = new Set();
    const okSet = new Set(p.mode === 'cell' ? p.ok.map(x => k2(x[0], x[1])) : p.ok.map(String));
    if (p.vista === 'form') {
      const r = p.taula.rows[0], clau = new Set(p.taula.clau);
      el.innerHTML = '<p class="pasn" style="margin:0 0 6px">' + esc(p.taula.nom) + '</p><div class="form">' + p.taula.cols.map((c, j) =>
        '<button type="button" class="camp' + (clau.has(j) ? ' key' : '') + '" data-k="' + k2(0, j) + '" aria-pressed="false"><small>' + esc(c) + '</small><span>' + esc(r[j] === '?' ? '—' : r[j]) + '</span></button>').join('') + '</div>';
      el.querySelectorAll('.camp').forEach(b => b.onclick = () => { const k = b.dataset.k; sel.has(k) ? sel.delete(k) : sel.add(k); b.classList.toggle('sel', sel.has(k)); b.setAttribute('aria-pressed', sel.has(k)); });
    } else {
      el.innerHTML = (p.dfd ? dfdSvg(p.dfd) : '') + taulaHtml(p.taula, { mode: p.mode, bloq: p.bloq, esborrades: p.esborrades });
      const items = p.mode === 'cell' ? el.querySelectorAll('td.c') : p.mode === 'col' ? el.querySelectorAll('th.c') : el.querySelectorAll('tr.r');
      items.forEach(x => activable(x, () => {
        const k = p.mode === 'cell' ? k2(x.dataset.r, x.dataset.c) : p.mode === 'col' ? x.dataset.c : x.dataset.r;
        sel.has(k) ? sel.delete(k) : sel.add(k); x.classList.toggle('sel', sel.has(k)); x.setAttribute('aria-pressed', sel.has(k));
      }));
    }
    const nom = p.mode === 'col' ? ['columna', 'columnes'] : p.mode === 'row' ? ['fila', 'files'] : p.vista === 'form' ? ['camp', 'camps'] : ['cel·la', 'cel·les'];
    return { el,
      check() {
        if (!sel.size) return { buit: true, msg: 'Encara no has marcat cap ' + nom[0] + '.' };
        const bons = [...sel].filter(k => okSet.has(k)).length, sobren = sel.size - bons, falten = okSet.size - bons;
        if (!sobren && !falten) return { ok: true };
        const parts = []; if (sobren) parts.push('n\'hi ha ' + sobren + ' de marcada' + (sobren > 1 ? 'es' : '') + ' que no ' + (sobren > 1 ? 'hi van' : 'hi va'));
        if (falten) parts.push('en falt' + (falten > 1 ? 'en ' + falten : 'a 1'));
        return { ok: false, msg: 'Tens ' + bons + ' ' + nom[bons === 1 ? 0 : 1] + ' bé, però ' + parts.join(' i ') + '.' };
      },
      solucio() {
        const all = p.vista === 'form' ? el.querySelectorAll('.camp') : p.mode === 'cell' ? el.querySelectorAll('td.c') : p.mode === 'col' ? el.querySelectorAll('th.c') : el.querySelectorAll('tr.r');
        all.forEach(x => { const k = p.vista === 'form' ? x.dataset.k : p.mode === 'cell' ? k2(x.dataset.r, x.dataset.c) : p.mode === 'col' ? x.dataset.c : x.dataset.r; x.classList.toggle('sol', okSet.has(k)); });
      },
      bloqueja() { el.style.pointerEvents = 'none'; } };
  },
  edit(p) {
    const el = document.createElement('div'), sel = new Set(), ec = p.taula.cols.indexOf(p.columna);
    const okSet = new Set(p.ok.map(x => k2(x[0], x[1])));
    el.innerHTML = taulaHtml(p.taula, { mode: 'edit', ecol: ec });
    el.querySelectorAll('td.c').forEach(x => activable(x, () => {
      const k = k2(x.dataset.r, x.dataset.c), v = p.taula.rows[+x.dataset.r][ec];
      if (sel.has(k)) { sel.delete(k); x.textContent = v; } else { sel.add(k); x.innerHTML = '<s>' + esc(v) + '</s> <b>' + esc(p.nou) + '</b>'; }
      x.classList.toggle('sel', sel.has(k)); x.setAttribute('aria-pressed', sel.has(k));
    }));
    return { el,
      check() {
        if (!sel.size) return { buit: true, msg: 'Encara no has canviat cap cel·la.' };
        const bons = [...sel].filter(k => okSet.has(k)).length, sobren = sel.size - bons, falten = okSet.size - bons;
        if (!sobren && !falten) return { ok: true };
        return { ok: false, msg: (falten ? 'Encara en falten ' + falten + ' per canviar' : '') + (falten && sobren ? ' i ' : '') + (sobren ? 'n\'has canviat ' + sobren + ' que no eren de la Marta' : '') + '.' };
      },
      solucio() { el.querySelectorAll('td.c').forEach(x => x.classList.toggle('sol', okSet.has(k2(x.dataset.r, x.dataset.c)))); },
      bloqueja() { el.style.pointerEvents = 'none'; } };
  },
  number(p) {
    const el = document.createElement('div');
    el.innerHTML = visual(p) + '<div class="num-in"><label for="numIn"><b>Resposta:</b></label><input type="number" id="numIn" inputmode="decimal" step="any"><span>' + esc(p.unitat || '') + '</span></div>';
    const inp = el.querySelector('input');
    return { el, focus: inp,
      check() {
        if (inp.value.trim() === '') return { buit: true, msg: 'Escriu un número.' };
        const v = Number(inp.value.replace(',', '.'));
        if (Math.abs(v - p.ok) < 0.01) return { ok: true };
        return { ok: false, msg: 'No és ' + inp.value + ': ' + (v > p.ok ? 'és massa alt.' : 'és massa baix.') };
      },
      solucio() { inp.value = p.ok; inp.style.borderColor = 'var(--green)'; },
      bloqueja() { inp.disabled = true; } };
  },
  choice(p, a, n) {
    const el = document.createElement('div');
    // p.pos fixa a quina posició (0 = A) va la resposta correcta; si no, es barregen totes
    let ordre = barreja(p.ops.map((o, i) => i), hash(a.id + ':' + n));
    if (p.pos != null) { ordre = ordre.filter(i => i !== 0); ordre.splice(Math.min(p.pos, ordre.length), 0, 0); }
    el.innerHTML = visual(p) + '<fieldset class="ops" style="border:0;padding:0;margin:0"><legend class="sr" style="position:absolute;left:-9999px">' + esc(p.enunciat) + '</legend>' +
      ordre.map((i, k) => '<label data-i="' + i + '"><input type="radio" name="op' + n + '" value="' + i + '"><span class="ll">' + L[k] + '</span><span>' + p.ops[i] + '</span></label>').join('') + '</fieldset>';
    const labels = [...el.querySelectorAll('label')];
    return { el,
      check() {
        const r = el.querySelector('input:checked'); if (!r) return { buit: true, msg: 'Tria una resposta.' };
        labels.forEach(l => l.classList.remove('mal'));
        if (+r.value === 0) { r.closest('label').classList.add('bo'); return { ok: true }; }
        r.closest('label').classList.add('mal'); return { ok: false, msg: 'Aquesta no és la resposta correcta.' };
      },
      solucio() { labels.forEach(l => { l.classList.remove('mal'); if (l.dataset.i === '0') { l.classList.add('bo'); l.querySelector('input').checked = true; } }); },
      bloqueja() { el.querySelectorAll('input').forEach(i => { i.disabled = true; }); } };
  },
  buckets(p, a, n) {
    const el = document.createElement('div'), lloc = p.cartes.map(() => -1);
    const curt = p.cartes.every(c => c[0].length < 16);
    let sel = null;
    el.innerHTML = visual(p) + '<div class="bk"><div class="pool" data-g="-1" aria-label="Targetes per col·locar"></div><div class="grups">' + p.grups.map((g, i) => '<div class="grup" data-g="' + i + '" tabindex="0" role="button" aria-label="Grup ' + esc(g) + '"><h4>' + esc(g) + '</h4></div>').join('') + '</div></div>';
    const zones = [...el.querySelectorAll('[data-g]')];
    const ordre = barreja(p.cartes.map((c, i) => i), llavor(a, n, 'c'));
    const cartes = p.cartes.map((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'carta' + (curt ? ' mono' : ''); b.draggable = true; b.textContent = c[0]; b.dataset.i = i; return b; });
    const pinta = () => { zones.forEach(z => { z.querySelectorAll('.carta').forEach(c => c.remove()); }); ordre.forEach(i => { zones.find(z => +z.dataset.g === lloc[i]).appendChild(cartes[i]); }); };
    const mou = (i, g) => { lloc[i] = g; cartes[i].classList.remove('sel', 'mal', 'bo'); sel = null; pinta(); };
    cartes.forEach((b, i) => {
      b.onclick = e => { e.stopPropagation(); if (sel === i) { sel = null; b.classList.remove('sel'); return; } cartes.forEach(c => c.classList.remove('sel')); sel = i; b.classList.add('sel'); };
      b.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', String(i)); });
    });
    zones.forEach(z => {
      const g = +z.dataset.g;
      activable(z, () => { if (sel !== null) mou(sel, g); });
      z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('over'); });
      z.addEventListener('dragleave', () => z.classList.remove('over'));
      z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('over'); const i = +e.dataTransfer.getData('text/plain'); if (!isNaN(i)) mou(i, g); });
    });
    pinta();
    return { el,
      check() {
        if (lloc.some(x => x < 0)) return { buit: true, msg: 'Encara queden targetes per col·locar.' };
        let mal = 0; p.cartes.forEach((c, i) => { const ok = lloc[i] === c[1]; cartes[i].classList.toggle('mal', !ok); if (!ok) mal++; });
        return mal ? { ok: false, msg: mal + (mal === 1 ? ' targeta és en un grup equivocat (marcada en vermell).' : ' targetes són en un grup equivocat (marcades en vermell).') } : { ok: true };
      },
      solucio() { p.cartes.forEach((c, i) => { lloc[i] = c[1]; }); pinta(); cartes.forEach(c => { c.classList.remove('mal'); c.classList.add('bo'); }); },
      bloqueja() { el.style.pointerEvents = 'none'; } };
  },
  grid(p, a, n) {
    const el = document.createElement('div'), st = {};
    p.files.forEach(f => { st[f] = new Set(); });
    el.innerHTML = visual(p) + '<div class="tw"><table class="grid"><thead><tr><th>' + esc(p.capFila || 'Columna') + '</th>' + p.taules.map(t => '<th>' + esc(t) + '</th>').join('') + '</tr></thead><tbody>' +
      barreja(p.files, llavor(a, n, 'g')).map(f => '<tr data-f="' + esc(f) + '"><td><code>' + esc(f) + '</code></td>' + p.taules.map((t, j) => '<td><button type="button" aria-pressed="false" data-j="' + j + '" aria-label="' + esc(f) + ' a ' + esc(t) + '"></button></td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    el.querySelectorAll('button').forEach(b => b.onclick = () => {
      const f = b.closest('tr').dataset.f, j = +b.dataset.j, s = st[f];
      s.has(j) ? s.delete(j) : s.add(j); b.setAttribute('aria-pressed', s.has(j)); b.textContent = s.has(j) ? '✓' : ''; b.closest('tr').classList.remove('mal');
    });
    const igual = f => { const o = p.ok[f]; return o.length === st[f].size && o.every(j => st[f].has(j)); };
    return { el,
      check() {
        const buides = p.files.filter(f => !st[f].size);
        if (buides.length) return { buit: true, msg: (p.capFila ? 'Cada fila ha de tenir alguna opció marcada. Falten: ' : 'Totes les columnes han d\'anar com a mínim a una taula. Falten: ') + buides.join(', ') + '.' };
        const mal = p.files.filter(f => !igual(f));
        el.querySelectorAll('tr[data-f]').forEach(tr => tr.classList.toggle('mal', mal.includes(tr.dataset.f)));
        return mal.length ? { ok: false, msg: mal.length + (p.capFila ? (mal.length === 1 ? ' fila no és correcta (en vermell).' : ' files no són correctes (en vermell).') : (mal.length === 1 ? ' columna no està ben repartida (en vermell).' : ' columnes no estan ben repartides (en vermell).')) } : { ok: true };
      },
      solucio() {
        el.querySelectorAll('tr[data-f]').forEach(tr => { const f = tr.dataset.f; st[f] = new Set(p.ok[f]); tr.classList.remove('mal'); tr.querySelectorAll('button').forEach(b => { const on = st[f].has(+b.dataset.j); b.setAttribute('aria-pressed', on); b.textContent = on ? '✓' : ''; }); });
      },
      bloqueja() { el.style.pointerEvents = 'none'; } };
  },
  // una resposta (botons) per a cada element: «es compleix / no es compleix», «trivial / no trivial»…
  tria(p, a, n) {
    const el = document.createElement('div'), tria = p.elements.map(() => -1);
    const eo = p.fixa ? p.elements.map((e, i) => i) : barreja(p.elements.map((e, i) => i), llavor(a, n, 't'));
    // amb més de dues opcions (i si no tenen un ordre natural), també es barregen perquè les respostes no facin seqüència
    const oo = p.opcions.length > 2 && !p.fixaOpcions ? ordreOpcions(p.opcions.length, eo.map(i => p.ok[i]), llavor(a, n, 'p')) : p.opcions.map((o, j) => j);
    el.innerHTML = visual(p) + '<div class="tria">' + eo.map(i => '<div class="t" data-i="' + i + '"><span class="df">' + p.elements[i] + '</span><span class="seg" role="group">' +
      oo.map(j => [p.opcions[j], j]).map(([o, j]) => '<button type="button" aria-pressed="false" data-j="' + j + '">' + esc(o) + '</button>').join('') + '</span></div>').join('') + '</div>';
    const files = [];
    el.querySelectorAll('.t').forEach(f => { files[+f.dataset.i] = f; });
    files.forEach((f, i) => f.querySelectorAll('button').forEach(b => b.onclick = () => { tria[i] = +b.dataset.j; f.classList.remove('mal'); f.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
    return { el,
      check() {
        if (tria.some(x => x < 0)) return { buit: true, msg: 'Tria una resposta per a cada fila.' };
        let mal = 0; files.forEach((f, i) => { const ok = tria[i] === p.ok[i]; f.classList.toggle('mal', !ok); if (!ok) mal++; });
        return mal ? { ok: false, msg: mal + (mal === 1 ? ' resposta no és correcta (marcada en vermell).' : ' respostes no són correctes (marcades en vermell).') } : { ok: true };
      },
      solucio() { files.forEach((f, i) => { tria[i] = p.ok[i]; f.classList.remove('mal'); f.classList.add('bo'); f.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.j === p.ok[i])); }); },
      bloqueja() { el.querySelectorAll('button').forEach(b => { b.disabled = true; }); } };
  },
  // tria dues files que coincideixen en X i difereixen en Y (contraexemple d'X → Y)
  contra(p) {
    const el = document.createElement('div'), sel = [], t = p.taula;
    const xi = p.x.map(c => t.cols.indexOf(c)), yi = p.y.map(c => t.cols.indexOf(c));
    el.innerHTML = taulaHtml(t, { mode: 'row' });
    const trs = [...el.querySelectorAll('tr.r')];
    trs.forEach(tr => activable(tr, () => {
      const r = +tr.dataset.r, k = sel.indexOf(r);
      if (k >= 0) sel.splice(k, 1); else { if (sel.length === 2) { const v = sel.shift(); trs[v].classList.remove('sel'); trs[v].setAttribute('aria-pressed', false); } sel.push(r); }
      tr.classList.toggle('sel', sel.includes(r)); tr.setAttribute('aria-pressed', sel.includes(r));
    }));
    const igual = (a, b, idx) => idx.every(i => t.rows[a][i] === t.rows[b][i]);
    return { el,
      check() {
        if (sel.length < 2) return { buit: true, msg: 'Tria dues files.' };
        const [a, b] = sel;
        if (!igual(a, b, xi)) return { ok: false, msg: 'Aquestes dues files no tenen el mateix ' + p.x.join(', ') + ': no poden contradir la dependència.' };
        if (igual(a, b, yi)) return { ok: false, msg: 'Tenen el mateix ' + p.x.join(', ') + ', però també el mateix ' + p.y.join(', ') + ': compleixen la dependència.' };
        return { ok: true };
      },
      solucio() {
        for (let a = 0; a < t.rows.length; a++) for (let b = a + 1; b < t.rows.length; b++) if (igual(a, b, xi) && !igual(a, b, yi)) { trs.forEach((tr, i) => tr.classList.toggle('sol', i === a || i === b)); return; }
      },
      bloqueja() { el.style.pointerEvents = 'none'; } };
  },
  // calcular el tancament d'un conjunt d'atributs aplicant dependències
  tancament(p, a, n) {
    const el = document.createElement('div'), cur = new Set(p.inici), usades = new Set();
    const dfs = p.dfs.map(x => { const [l, r] = x.split('>'); return { l: l.split(',').map(y => y.trim()), r: r.split(',').map(y => y.trim()) }; });
    const aplicable = d => d.l.every(a => cur.has(a)) && d.r.some(a => !cur.has(a));
    el.innerHTML = visual(p) + '<div class="tanc"><div class="conj"><h4>{' + esc(p.inici.join(', ')) + '}⁺</h4><div class="atrs">' + p.atributs.map(a => '<span class="atr' + (cur.has(a) ? ' on' : '') + '" data-a="' + esc(a) + '">' + esc(a) + '</span>').join('') + '</div><div class="log" id="tlog">Comences amb els atributs en lila.</div></div>' +
      '<div class="dfs"><h4>Dependències: clica la que puguis aplicar</h4>' + barreja(dfs.map((d, i) => i), llavor(a, n, 'd')).map(i => '<button type="button" class="dfb" data-i="' + i + '">' + esc(dfs[i].l.join(', ') + ' → ' + dfs[i].r.join(', ')) + '</button>').join('') + '</div></div>';
    const bs = [], log = el.querySelector('#tlog');
    el.querySelectorAll('.dfb').forEach(b => { bs[+b.dataset.i] = b; });
    const pinta = nous => el.querySelectorAll('.atr').forEach(s => { s.classList.toggle('on', cur.has(s.dataset.a)); if (nous && nous.includes(s.dataset.a)) { s.classList.remove('nou'); void s.offsetWidth; s.classList.add('nou'); } });
    let errSim = 0;
    bs.forEach((b, i) => b.onclick = () => {
      const d = dfs[i]; bs.forEach(x => x.classList.remove('mal'));
      if (usades.has(i)) return;
      if (!d.l.every(a => cur.has(a))) { b.classList.add('mal'); errSim++; log.textContent = 'Encara no la pots aplicar: et falta ' + d.l.filter(a => !cur.has(a)).join(', ') + ' al conjunt.'; return; }
      const nous = d.r.filter(a => !cur.has(a)); nous.forEach(a => cur.add(a)); usades.add(i); b.classList.add('usada'); b.disabled = true;
      log.textContent = nous.length ? 'Afegits: ' + nous.join(', ') + '.' : 'Aquesta no hi afegeix res de nou.'; pinta(nous);
    });
    return { el, errorsPropis: () => { const e = errSim; errSim = 0; return e; },
      check() {
        if (dfs.some(aplicable)) return { ok: false, msg: 'Encara pots aplicar alguna dependència que afegeix atributs al conjunt.' };
        return { ok: true };
      },
      solucio() { let canvi = true; while (canvi) { canvi = false; dfs.forEach((d, i) => { if (aplicable(d)) { d.r.forEach(a => cur.add(a)); usades.add(i); bs[i].classList.add('usada'); canvi = true; } }); } pinta(); log.textContent = 'Tancament: {' + p.atributs.filter(a => cur.has(a)).join(', ') + '}'; },
      bloqueja() { bs.forEach(b => { b.disabled = true; }); } };
  },
  // completar una sentència triant cada buit
  buits(p, a, n) {
    const el = document.createElement('div');
    const html = esc(p.plantilla).replace(/\{(\d+)\}/g, (m, i) => '<select data-i="' + i + '" aria-label="Buit ' + (+i + 1) + '"><option value="">···</option>' + barreja(p.opcions[+i].map((o, j) => j), llavor(a, n, 'b' + i)).map(j => '<option value="' + j + '">' + esc(p.opcions[+i][j]) + '</option>').join('') + '</select>');
    el.innerHTML = visual(p) + '<div class="buits">' + html + '</div>';
    const sels = [...el.querySelectorAll('select')];
    sels.forEach(s => s.onchange = () => s.classList.remove('mal'));
    return { el,
      check() {
        if (sels.some(s => s.value === '')) return { buit: true, msg: 'Omple tots els buits.' };
        let mal = 0; sels.forEach(s => { const ok = +s.value === p.ok[+s.dataset.i]; s.classList.toggle('mal', !ok); if (!ok) mal++; });
        return mal ? { ok: false, msg: mal + (mal === 1 ? ' buit no és correcte (marcat en vermell).' : ' buits no són correctes (marcats en vermell).') } : { ok: true };
      },
      solucio() { sels.forEach(s => { s.value = p.ok[+s.dataset.i]; s.classList.remove('mal'); s.classList.add('bo'); }); },
      bloqueja() { sels.forEach(s => { s.disabled = true; }); } };
  },
  // construir un esquema: per a cada taula, quins atributs hi van i quins en formen la clau
  esquema(p, a, n) {
    const el = document.createElement('div'), st = p.taules.map(() => new Map());   // atribut -> 1 (hi és) o 2 (clau)
    el.innerHTML = visual(p) + '<p class="esq-ajuda">Clica un atribut <b>una vegada</b> per posar-lo a la taula i <b class="k">dues vegades</b> per fer-lo part de la clau primària (🔑). Una tercera vegada el treu.</p><div class="esqs">' +
      p.taules.map((t, i) => '<div class="esqt" data-t="' + i + '"><h4>' + esc(t.nom) + '</h4><div class="chips">' + p.atributs.map(x => '<button type="button" class="ch" data-a="' + esc(x) + '" aria-label="' + esc(x) + ' a ' + esc(t.nom) + ': fora">' + esc(x) + '</button>').join('') + '</div><div class="res" aria-live="polite"></div></div>').join('') + '</div>';
    const cards = [...el.querySelectorAll('.esqt')];
    const pinta = i => {
      const c = cards[i], m = st[i];
      c.querySelectorAll('.ch').forEach(b => { const v = m.get(b.dataset.a) || 0; b.className = 'ch' + (v === 1 ? ' in' : v === 2 ? ' key' : ''); b.setAttribute('aria-label', b.dataset.a + ' a ' + p.taules[i].nom + ': ' + ['fora', 'hi és', 'clau'][v]); });
      const ks = p.atributs.filter(x => m.get(x) === 2), rs = p.atributs.filter(x => m.get(x) === 1);
      c.querySelector('.res').innerHTML = ks.length || rs.length ? esc(p.taules[i].nom) + '(' + ks.map(x => '<u>' + esc(x) + '</u>').concat(rs.map(esc)).join(', ') + ')' : '<span style="color:var(--mute)">Encara buida</span>';
    };
    cards.forEach((c, i) => { pinta(i); c.querySelectorAll('.ch').forEach(b => b.onclick = () => { const m = st[i], v = ((m.get(b.dataset.a) || 0) + 1) % 3; if (v) m.set(b.dataset.a, v); else m.delete(b.dataset.a); c.classList.remove('mal'); pinta(i); }); });
    const igual = (x, y) => x.length === y.length && x.every(v => y.includes(v));
    return { el,
      check() {
        if (st.some(m => !m.size)) return { buit: true, msg: 'Totes les taules han de tenir algun atribut.' };
        if (st.some(m => ![...m.values()].includes(2))) return { buit: true, msg: 'Cada taula ha de tenir una clau primària: clica dues vegades els atributs que la formen.' };
        let malAt = 0, malClau = 0;
        p.taules.forEach((t, i) => {
          const tots = [...st[i].keys()], clau = tots.filter(x => st[i].get(x) === 2);
          const okAt = igual(tots, t.at), okClau = okAt && igual(clau, t.clau);
          cards[i].classList.toggle('mal', !okClau); if (!okAt) malAt++; else if (!okClau) malClau++;
        });
        if (!malAt && !malClau) return { ok: true };
        const parts = [];
        if (malAt) parts.push(malAt + (malAt === 1 ? ' taula té atributs que no hi van o n\'hi falten' : ' taules tenen atributs que no hi van o n\'hi falten'));
        if (malClau) parts.push(malClau + (malClau === 1 ? ' taula té els atributs bé però la clau no' : ' taules tenen els atributs bé però la clau no'));
        return { ok: false, msg: parts.join('; ') + ' (en vermell).' };
      },
      solucio() { p.taules.forEach((t, i) => { st[i] = new Map(t.at.map(x => [x, t.clau.includes(x) ? 2 : 1])); cards[i].classList.remove('mal'); cards[i].classList.add('bo'); pinta(i); }); },
      bloqueja() { el.querySelectorAll('.ch').forEach(b => { b.disabled = true; }); } };
  },
  // laboratori d'exportació (activitats/export): terminal, Workbench i fitxers simulats al navegador.
  // p.comprova(estat, ExportSim) -> true | { ok, msg, buit }; p.solucio: HTML amb la solució; p.fes(lab): l'executa.
  // Tots els passos 'lab' d'una activitat comparteixen el mateix estat; el primer el crea de nou (p.escenari o a.escenari).
  lab(p, a, n) {
    const el = document.createElement('div');
    el.innerHTML = visual(p) + '<div class="lab-host"><p class="xl-nota">Engegant el servidor simulat…</p></div><div class="lab-sol" hidden></div>';
    const host = el.querySelector('.lab-host');
    self.__labs = self.__labs || {};
    const primer = a.passos.findIndex(x => x.tipus === 'lab') === n;
    let api = null, st = null;
    const munta = () => {
      st = (!primer && !p.nou && self.__labs[a.id]) || self.ExportSim.nouEstat(p.escenari || a.escenari);
      self.__labs[a.id] = st;
      api = self.ExportLab.munta(host, st, Object.assign({}, a.lab || {}, p.lab || {}));
      self.__labApi = api;
      if (p.prepara) p.prepara(api, st);
    };
    if (!self.ExportSim) host.innerHTML = '<p>No s\'ha pogut carregar el laboratori.</p>';
    else if (self.ExportSim.llest()) munta(); else self.ExportSim.prepara().then(munta).catch(e => { host.innerHTML = '<p>No s\'ha pogut engegar el laboratori: ' + esc(e.message || e) + '</p>'; });
    return { el,
      check() {
        if (!api) return { buit: true, msg: 'Espera un moment: el laboratori encara s\'està engegant.' };
        let r; try { r = p.comprova(st, self.ExportSim); } catch (e) { r = { ok: false, msg: 'No s\'ha pogut comprovar: ' + (e.message || e) }; }
        return r === true ? { ok: true } : r;
      },
      solucio() { const b = el.querySelector('.lab-sol'); b.hidden = false; b.innerHTML = '<div class="lab-solbox"><b>Solució</b>' + (p.solucio || '') + '</div>'; if (p.fes && api) try { p.fes(api, st); api.refresca(); } catch (e) { /* res */ } },
      bloqueja() { if (api) api.bloqueja(); } };
  },
  // posar en ordre una llista (amb botons ↑ ↓ o arrossegant): ok és l'ordre correcte dels elements tal com estan escrits
  ordena(p, a, n) {
    const el = document.createElement('div'), N = p.elements.length;
    let ord = barreja([...Array(N).keys()], llavor(a, n, 'o'));
    for (let k = 1; ord.every((x, i) => x === i) && k < 50; k++) ord = barreja([...Array(N).keys()], llavor(a, n, 'o') + k);
    el.innerHTML = visual(p) + '<ol class="ordena" aria-label="Llista per ordenar"></ol>';
    const ol = el.querySelector('ol');
    let arr = null;
    const pinta = focus => {
      ol.innerHTML = ord.map((i, k) => '<li draggable="true" data-i="' + i + '"><span class="num">' + (k + 1) + '</span><span class="tx">' + p.elements[i] + '</span><span class="mv"><button type="button" data-d="-1" aria-label="Puja"' + (k ? '' : ' disabled') + '>↑</button><button type="button" data-d="1" aria-label="Baixa"' + (k < N - 1 ? '' : ' disabled') + '>↓</button></span></li>').join('');
      ol.querySelectorAll('li').forEach((li, k) => {
        li.querySelectorAll('button').forEach(b => b.onclick = () => { const d = +b.dataset.d, j = k + d; [ord[k], ord[j]] = [ord[j], ord[k]]; pinta({ i: ord[j], d }); });
        li.addEventListener('dragstart', e => { arr = k; e.dataTransfer.setData('text/plain', String(k)); });
        li.addEventListener('dragover', e => { e.preventDefault(); li.classList.add('over'); });
        li.addEventListener('dragleave', () => li.classList.remove('over'));
        li.addEventListener('drop', e => { e.preventDefault(); const de = arr; arr = null; if (de == null || de === k) { li.classList.remove('over'); return; } const [x] = ord.splice(de, 1); ord.splice(k, 0, x); pinta(); });
      });
      if (focus) { const li = ol.querySelector('li[data-i="' + focus.i + '"]'), b = li && li.querySelector('button[data-d="' + focus.d + '"]:not([disabled])') || li && li.querySelector('button:not([disabled])'); if (b) b.focus(); }
    };
    pinta();
    return { el,
      check() {
        let mal = 0; ol.querySelectorAll('li').forEach((li, k) => { const ok = ord[k] === p.ok[k]; li.classList.toggle('mal', !ok); if (!ok) mal++; });
        return mal ? { ok: false, msg: mal + (mal === 1 ? ' element no és al seu lloc (marcat en vermell).' : ' elements no són al seu lloc (marcats en vermell).') } : { ok: true };
      },
      solucio() { ord = p.ok.slice(); pinta(); ol.querySelectorAll('li').forEach(li => li.classList.add('bo')); },
      bloqueja() { ol.querySelectorAll('button').forEach(b => { b.disabled = true; }); ol.querySelectorAll('li').forEach(li => { li.draggable = false; }); ol.style.pointerEvents = 'none'; } };
  },
  // pas a mida: la sèrie el construeix amb p.crea(element, ajudes, context) i retorna { check, solucio, bloqueja, fes?, focus? }.
  // check torna true o { ok, msg } o { buit, msg }. fes() aplica la solució (per a les proves automàtiques).
  custom(p, a, n) {
    const el = document.createElement('div');
    el.innerHTML = visual(p);
    const cos = document.createElement('div'); el.appendChild(cos);
    const H = { esc, barreja, activable, ordreOpcions, hash, llavor: x => llavor(a, n, x), usuari: USR, mode: MODE };
    const primer = a.passos.findIndex(x => x.tipus === 'custom' && (x.grup || '') === (p.grup || '')) === n;
    const c = p.crea(cos, H, { a, n, p, primer });
    self.__pas = c;
    return { el, focus: c.focus,
      check() {
        let r; try { r = c.check(); } catch (e) { r = { ok: false, msg: 'No s\'ha pogut comprovar: ' + (e.message || e) }; }
        if (r && typeof r.then === 'function') return r.then(x => x === true ? { ok: true } : x, e => ({ ok: false, msg: 'No s\'ha pogut comprovar: ' + (e && e.message || e) }));
        return r === true ? { ok: true } : r;
      },
      solucio() { c.solucio(); },
      bloqueja() { if (c.bloqueja) c.bloqueja(); } };
  },
  match(p, a, n) {
    const el = document.createElement('div');
    const eo = p.fixa ? p.elements.map((e, i) => i) : barreja(p.elements.map((e, i) => i), llavor(a, n, 'e'));
    const oo = ordreOpcions(p.opcions.length, eo.map(i => p.ok[i]), llavor(a, n, 'o'));
    el.innerHTML = visual(p) + '<div class="match">' + eo.map((i, k) => '<div class="m"><label for="mt' + k + '"><b>' + esc(p.elements[i]) + '</b></label><select id="mt' + k + '" data-e="' + i + '"><option value="">Tria una opció…</option>' + oo.map(j => '<option value="' + j + '">' + esc(p.opcions[j]) + '</option>').join('') + '</select></div>').join('') + '</div>';
    const sels = [...el.querySelectorAll('select')];
    sels.forEach(s => s.onchange = () => s.closest('.m').classList.remove('mal'));
    return { el,
      check() {
        if (sels.some(s => s.value === '')) return { buit: true, msg: 'Tria una opció per a cada element.' };
        let mal = 0; sels.forEach(s => { const ok = +s.value === p.ok[+s.dataset.e]; s.closest('.m').classList.toggle('mal', !ok); if (!ok) mal++; });
        return mal ? { ok: false, msg: mal + (mal === 1 ? ' element no és correcte (marcat en vermell).' : ' elements no són correctes (marcats en vermell).') } : { ok: true };
      },
      solucio() { sels.forEach(s => { s.value = p.ok[+s.dataset.e]; s.closest('.m').classList.remove('mal'); s.closest('.m').classList.add('bo'); }); },
      bloqueja() { sels.forEach(s => { s.disabled = true; }); } };
  }
};

/* ---------- desenvolupament d'una activitat ---------- */
let RUN = null;   // { a, i, pas, errors, errPas, maxErrPas, solucio, secs }
function obre(i) {
  const a = A[i]; if (!desbloquejada(i)) return;
  RUN = { a, i, pas: 0, errors: 0, errPas: 0, maxErrPas: 0, solucio: false, secs: 0 };
  $('mapa').hidden = true; $('vista').hidden = false;
  pintaPas(); window.scrollTo({ top: 0 });
}
function tornaMapa() { RUN = null; $('vista').hidden = true; $('mapa').hidden = false; renderMapa(); window.scrollTo({ top: 0 }); }
function pintaPas() {
  const { a, pas } = RUN, p = a.passos[pas], v = $('vista');
  RUN.errPas = 0;
  v.innerHTML = '<div class="vhead"><span class="ico" aria-hidden="true">' + a.icona + '</span><h2>' + (RUN.i + 1) + '. ' + esc(a.titol) + '</h2>' +
    '<div class="passos" aria-label="Pas ' + (pas + 1) + ' de ' + a.passos.length + '">' + a.passos.map((x, k) => '<i class="' + (k < pas ? 'ok' : k === pas ? 'on' : '') + '"></i>').join('') + '</div>' +
    '<button class="btn" id="surt">Torna al mapa</button></div>' +
    '<p class="intro">' + a.intro + '</p><p class="pasn">Pas ' + (pas + 1) + ' de ' + a.passos.length + '</p><p class="enunciat">' + p.enunciat + '</p><div id="pasCos"></div>' +
    '<div class="accions"><button class="btn pri" id="comprova">Comprova</button><button class="btn" id="veureSol" hidden>Mostra la solució</button><button class="btn gold" id="continua" hidden>' + (pas + 1 < a.passos.length ? 'Continua' : 'Acaba l\'activitat') + '</button></div><div id="fb"></div>';
  const st = PASSOS[p.tipus](p, a, pas);
  RUN.st = st; $('pasCos').appendChild(st.el);
  $('surt').onclick = () => { if (!S.fets[a.id] && (RUN.errors || RUN.pas)) { if (!confirm('Si surts ara, hauràs de tornar a començar aquesta activitat. Vols sortir?')) return; } tornaMapa(); };
  $('comprova').onclick = comprova; $('veureSol').onclick = veureSolucio; $('continua').onclick = continua;
  if (st.focus) st.focus.focus();
}
function fb(tipus, titol, html) { $('fb').innerHTML = '<div class="fb ' + tipus + '" role="status"><b class="t">' + esc(titol) + '</b>' + (html || '') + '</div>'; }
async function comprova() {
  const p = RUN.a.passos[RUN.pas], run = RUN, pas = RUN.pas;
  let r = RUN.st.check();
  if (r && typeof r.then === 'function') {
    const b = $('comprova'); b.disabled = true; b.textContent = 'Comprovant…';
    try { r = await r; } finally { b.disabled = false; b.textContent = 'Comprova'; }
    if (RUN !== run || RUN.pas !== pas) return;
  }
  const extra = RUN.st.errorsPropis ? RUN.st.errorsPropis() : 0;
  if (extra) { RUN.errors += extra; RUN.errPas += extra; RUN.maxErrPas = Math.max(RUN.maxErrPas, RUN.errPas); S.errors[RUN.a.id] = (S.errors[RUN.a.id] || 0) + extra; }
  if (r.buit) { fb('info', 'Falta alguna cosa', r.html || '<p>' + esc(r.msg) + '</p>'); return; }
  if (r.ok) {
    RUN.st.bloqueja(); $('comprova').hidden = true; $('veureSol').hidden = true; $('continua').hidden = false; $('continua').focus();
    fb('bo', RUN.errPas ? 'Correcte!' : 'Correcte a la primera!', '<p>' + p.explica + '</p>');
    return;
  }
  RUN.errors++; RUN.errPas++; RUN.maxErrPas = Math.max(RUN.maxErrPas, RUN.errPas);
  S.errors[RUN.a.id] = (S.errors[RUN.a.id] || 0) + 1; save();
  fb('mal', 'Encara no', (r.html || '<p>' + esc(r.msg) + '</p>') + '<p><b>Pista:</b> ' + p.pista + '</p>' + (RUN.errPas >= 3 ? '<p>Si t\'has encallat, pots veure la solució, però l\'activitat donarà la meitat d\'XP.</p>' : ''));
  if (RUN.errPas >= 3) $('veureSol').hidden = false;
}
function veureSolucio() {
  const p = RUN.a.passos[RUN.pas];
  RUN.solucio = true; RUN.st.solucio(); RUN.st.bloqueja();
  $('comprova').hidden = true; $('veureSol').hidden = true; $('continua').hidden = false; $('continua').focus();
  fb('info', 'Aquesta és la solució', '<p>' + p.explica + '</p>');
}
function continua() {
  if (RUN.pas + 1 < RUN.a.passos.length) { RUN.pas++; pintaPas(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  acaba();
}
function acaba() {
  const { a } = RUN, prev = S.fets[a.id];
  const perfecte = !RUN.errors && !RUN.solucio;
  const xp = RUN.solucio ? Math.floor(a.xp / 2) : a.xp + (perfecte ? Math.floor(a.xp / 2) : 0);
  const xpAbans = xpTotal(), rAbans = self.JOC ? self.JOC.rankOf(xpAbans, MOD) : 0;
  if (perfecte && RUN.secs < 90) S.flags.llamp = 1;
  if (!RUN.solucio && RUN.maxErrPas >= 3) S.flags.tenac = 1;
  let guany = 0;
  if (!prev || xp > prev.xp) {
    guany = xp - (prev ? prev.xp : 0);
    S.fets[a.id] = { t: Date.now(), xp, errors: RUN.errors, solucio: RUN.solucio, perfecte: perfecte || !!(prev && prev.perfecte), secs: S.temps[a.id] || 0 };
  }
  const c = ctx(), noves = INS.filter(b => !S.badges[b.id] && (([v, t]) => v >= t)(b.p(c)));
  noves.forEach(b => { S.badges[b.id] = Date.now(); });
  guany += noves.length * D.XP_INSIGNIA;
  save(true);
  const rDespres = self.JOC ? self.JOC.rankOf(xpTotal(), MOD) : 0;
  const seg = A[RUN.i + 1];
  $('vista').innerHTML = '<div class="final"><div style="font-size:48px" aria-hidden="true">' + (perfecte ? '🏆' : '🎉') + '</div><h2>' + (perfecte ? 'Perfecte! Sense cap errada' : 'Activitat completada') + '</h2>' +
    '<p>' + esc(a.titol) + (RUN.errors ? ' · ' + RUN.errors + (RUN.errors === 1 ? ' errada' : ' errades') : '') + (RUN.solucio ? ' · has mirat alguna solució' : '') + '</p>' +
    '<div class="gran">+' + guany + ' XP</div>' +
    (guany === 0 && prev ? '<p>Ja l\'havies feta amb el mateix resultat o millor: l\'XP no es torna a sumar.</p>' : '') +
    (perfecte && guany ? '<p>Inclou ' + Math.floor(a.xp / 2) + ' XP de bonificació per no fallar cap pas.</p>' : '') +
    (rDespres > rAbans ? '<p><b>Has pujat de rang: ' + esc(self.JOC.RANKS_DE(MOD)[rDespres][1]) + '!</b></p>' : '') +
    (noves.length ? '<p><b>Insígnies noves</b></p><div class="ins">' + noves.map(b => '<div class="medalla">' + medalla(b, 64) + '<b>' + esc(b.nom) + '</b></div>').join('') + '</div>' : '') +
    '<div class="accions"><button class="btn" id="fMapa">Torna al mapa</button>' + (seg ? '<button class="btn gold" id="fSeg">Activitat ' + (RUN.i + 2) + ': ' + esc(seg.titol) + '</button>' : '') + '</div></div>';
  $('fMapa').onclick = tornaMapa;
  if (seg) $('fSeg').onclick = () => obre(RUN.i + 1);
  renderTop();
  if (rDespres > rAbans) toast('Nou rang', self.JOC.RANKS_DE(MOD)[rDespres][1]);
  noves.forEach(b => toast('Insígnia: ' + b.nom, b.desc));
}

/* temps actiu: compta mentre hi ha una activitat oberta, la pestanya és visible i hi ha hagut moviment recent */
let darrer = Date.now();
['keydown', 'mousedown', 'touchstart', 'wheel', 'input'].forEach(t => document.addEventListener(t, () => { darrer = Date.now(); }, { passive: true, capture: true }));
setInterval(() => {
  if (!RUN || document.hidden || Date.now() - darrer > 90000) return;
  RUN.secs += 5; S.temps[RUN.a.id] = (S.temps[RUN.a.id] || 0) + 5;
  if (MODE === 'alumne') try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* res */ }
}, 5000);
setInterval(() => { if (MODE === 'alumne' && RUN) save(); }, 60000);

/* ---------- inici ---------- */
async function inici() {
  if (!API || MODE === 'cap') {
    if (!API) banner('Mode sense servidor: el progrés no es desa.');
    else { gate('Cal entrar al curs', 'Entra al portal del curs amb el teu usuari i després obre aquestes activitats des del portal.'); return; }
  }
  if (MODE === 'prof') banner('<b>Vista del professor.</b> Pots provar totes les activitats, però no es desa res. L\'anàlisi dels alumnes és a <a href="professor.html">professor.html</a>. <a href="' + ARREL + 'professor.html">Torna al panell del curs</a>.');
  renderMapa();
  if (MODE !== 'alumne' || !API) return;
  try {
    const r = await fetch(API + '/api/curs', { headers: { Authorization: 'Bearer ' + SES.token } });
    if (r.status === 401) { gate('Cal tornar a entrar', 'La sessió ha caducat. Entra de nou al portal del curs.'); return; }
    if (r.ok) { const j = await r.json(); if (self.CURS_OBERT && !self.CURS_OBERT(j.obert, ...D.curs)) { gate('Encara no està obert', 'El professorat encara no ha obert aquestes activitats.'); return; } }
  } catch (e) { /* sense connexió: no es bloqueja */ }
  await carrega();
  if (self.JOC) { const x = await self.JOC.xpCurs(API, SES.token); if (x) XP_ALTRES = self.JOC.suma(x, D.id, MOD); }
  renderMapa();
}
inici();
}
