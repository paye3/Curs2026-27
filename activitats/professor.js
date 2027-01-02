/* Anàlisi comuna de les sèries d'activitats: la pàgina professor.html de cada sèrie carrega activitats.js i aquest fitxer */
{
const D = self.ACTIVITATS, A = D.A;
const API = String(self.HOTEL_API || '').replace(/\/+$/, '');
const $ = id => document.getElementById(id);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let TOKEN = sessionStorage.getItem('hotelsql.prof'), CLASSE = [];
document.title = 'Anàlisi · ' + D.titol; $('lnom').textContent = D.titol; $('ptit').textContent = (D.nom || D.titol) + ' · Anàlisi dels alumnes';
const fmtS = s => !s ? '—' : s < 60 ? Math.round(s) + ' s' : Math.round(s / 60) + ' min';
const fmtD = s => { if (!s) return '—'; const d = new Date(s); return d.toLocaleDateString('ca', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('ca', { hour: '2-digit', minute: '2-digit' }); };
async function api(path, opts) {
  const r = await fetch(API + path, Object.assign({}, opts, { headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Authorization: 'Bearer ' + TOKEN } : {}) } }));
  let j = {}; try { j = await r.json(); } catch (e) { /* res */ }
  if (r.status === 401 && path !== '/api/admin/login') { TOKEN = null; sessionStorage.removeItem('hotelsql.prof'); mostraLogin('La sessió ha caducat.'); }
  if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
  return j;
}
function mostraLogin(m) { $('app').hidden = true; $('loginView').hidden = false; $('loginMsg').textContent = m || ''; }
$('loginForm').onsubmit = async e => {
  e.preventDefault();
  try { TOKEN = (await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ contrasenya: $('pw').value }) })).token; sessionStorage.setItem('hotelsql.prof', TOKEN); inici(); }
  catch (x) { $('loginMsg').textContent = x.message; }
};
// filtre per grup (Worker 2.0): un desplegable al costat del botó d'actualitzar
const GSEL = document.createElement('select');
GSEL.setAttribute('aria-label', 'Filtra per grup'); GSEL.hidden = true;
GSEL.style.cssText = 'font:inherit;font-size:15px;padding:8px 10px;border:1px solid #d9e2ec;border-radius:10px;margin-right:8px';
$('refresh').before(GSEL);
GSEL.onchange = () => render();
const cl = () => !GSEL.value ? CLASSE : CLASSE.filter(u => (u.grup || '-') === GSEL.value);
async function carrega() {
  try {
    CLASSE = (await api('/api/admin/act/' + D.id + '/classe')).usuaris.filter(u => u.actiu);
    const gs = [...new Set(CLASSE.map(u => u.grup || '-'))].sort(), v = GSEL.value;
    GSEL.innerHTML = '<option value="">Tots els grups</option>' + gs.map(g => '<option value="' + esc(g) + '">' + (g === '-' ? 'Sense grup' : 'Grup ' + esc(g)) + '</option>').join('');
    GSEL.value = gs.includes(v) ? v : ''; GSEL.hidden = gs.length < 2 && !gs.some(g => g !== '-');
    render();
  }
  catch (e) { $('perAl').innerHTML = '<tr><td class="msg">' + esc(/Ruta desconeguda/.test(e.message) ? 'El servidor és la versió anterior: actualitza el Worker (servidor/worker.js, versió 1.2).' : e.message) + '</td></tr>'; }
}
function render() {
  const amb = cl().filter(u => u.resum);
  const R = u => u.resum || { act: {} };
  $('stats').innerHTML = [[cl().length, 'alumnes actius'], [amb.length, 'han començat'], [cl().filter(u => R(u).fets === A.length).length, 'les han acabat totes'],
    [amb.length ? (amb.reduce((s, u) => s + (R(u).fets || 0), 0) / amb.length).toFixed(1).replace('.', ',') : '—', 'activitats fetes de mitjana (dels que han començat)']]
    .map(([v, t]) => '<div class="stat"><b>' + v + '</b><small>' + t + '</small></div>').join('');
  $('perAct').innerHTML = A.map((a, i) => {
    const xs = amb.map(u => (R(u).act || {})[a.id]).filter(Boolean), fets = xs.filter(x => x[0]);
    const mitj = (arr, k) => arr.length ? arr.reduce((s, x) => s + x[k], 0) / arr.length : null;
    return '<tr><td><b>' + (i + 1) + '. ' + esc(a.titol) + '</b></td><td class="num">' + fets.length + '</td><td class="num">' + fets.filter(x => x[4]).length + '</td><td class="num">' + fets.filter(x => x[3]).length + '</td>' +
      '<td class="num">' + (fets.length ? mitj(fets, 1).toFixed(1).replace('.', ',') : '—') + '</td><td class="num">' + fmtS(mitj(fets, 2)) + '</td><td class="num">' + (xs.length - fets.length) + '</td></tr>';
  }).join('');
  $('headAl').innerHTML = '<th>Alumne</th><th class="num">Fetes</th><th class="num">XP</th><th class="num">Insígnies</th><th class="num">Temps</th>' + A.map((a, i) => '<th title="' + esc(a.titol) + '">' + (i + 1) + '</th>').join('') + '<th>Última activitat</th>';
  const rows = cl().slice().sort((a, b) => a.nom.localeCompare(b.nom, 'ca'));
  $('perAl').innerHTML = rows.map(u => {
    const r = R(u), act = r.act || {};
    return '<tr><td><b>' + esc(u.nom) + '</b></td><td class="num">' + (r.fets || 0) + '</td><td class="num">' + (r.xp || 0) + '</td><td class="num">' + (r.insignies || 0) + '</td><td class="num">' + fmtS(r.temps) + '</td>' +
      A.map(a => { const x = act[a.id]; if (!x) return '<td class="a mute">·</td>';
        const t = 'Errades: ' + x[1] + ' · temps: ' + fmtS(x[2]);
        if (!x[0]) return '<td class="a st-curs" title="Començada. ' + t + '">…</td>';
        if (x[4]) return '<td class="a st-perf" title="Sense errades. ' + t + '">★</td>';
        if (x[3]) return '<td class="a st-sol" title="Amb solució. ' + t + '">S' + x[1] + '</td>';
        return '<td class="a st-fet" title="' + t + '">✓' + x[1] + '</td>'; }).join('') +
      '<td>' + fmtD(r.actualitzat) + '</td></tr>';
  }).join('') || '<tr><td class="mute">Encara no hi ha alumnes.</td></tr>';
}
$('refresh').onclick = carrega;
$('csv').onclick = () => {
  const cell = v => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = ['usuari', 'nom', 'fetes', 'perfectes', 'xp', 'insignies', 'temps_min'].concat(A.flatMap((a, i) => ['a' + (i + 1) + '_estat', 'a' + (i + 1) + '_errades']));
  const lines = cl().map(u => { const r = u.resum || {}, act = r.act || {};
    return [u.usuari, u.nom, r.fets || 0, r.perfectes || 0, r.xp || 0, r.insignies || 0, Math.round((r.temps || 0) / 60)].concat(A.flatMap(a => { const x = act[a.id]; return x ? [x[0] ? (x[4] ? 'perfecta' : x[3] ? 'amb solució' : 'feta') : 'començada', x[1]] : ['', '']; })).map(cell).join(';'); });
  const blob = new Blob(['\ufeff' + [head.join(';')].concat(lines).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = D.id + '.csv'; a.click();
};
function inici() { $('loginView').hidden = true; $('app').hidden = false; carrega(); }
if (!API) mostraLogin('Falta l\'adreça del servidor a hotel-sql/config.js.'); else if (TOKEN) inici(); else mostraLogin();
}
