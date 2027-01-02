/* Comportament comú de les pàgines de teoria:
 *  - ressaltat de SQL als blocs <pre class="sql">
 *  - diagrames de dependències funcionals (<div class="dfd" data-at=".." data-k=".." data-df="..">)
 *  - índex lateral i enllaços a l'apartat anterior i següent
 *  - accés: cal haver entrat al curs i que el professor hagi obert l'apartat
 */
(function () {
  const B = document.body.dataset;
  const ROOT = B.root || '../../';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- ressaltat SQL ---------- */
  const KW = new Set(('select from where group by having order asc desc limit offset join inner left right outer full cross natural on using as and or not in is null like between exists all any distinct ' +
    'insert into values update set delete create table view index unique primary key foreign references constraint check default auto_increment drop alter add modify change column rename to ' +
    'database schema use show describe explain if case when then else end union intersect except with recursive cascade restrict no action ' +
    'begin commit rollback start transaction lock unlock tables grant revoke load data local infile outfile dumpfile fields terminated enclosed optionally escaped lines starting ignore rows character ' +
    'source truncate replace engine charset collate int integer varchar char text date datetime timestamp decimal numeric float double boolean tinyint smallint bigint enum year time json ' +
    'true false over partition row_number rank ' +
    'procedure function trigger before after each for returns return declare handler continue exit signal resignal sqlstate message_text mysql_errno ' +
    'while do repeat until loop leave iterate cursor open fetch close call out inout deterministic reads modifies contains sql definer invoker security ' +
    'event events schedule every at starts ends enable disable delimiter elseif new old algorithm merge temptable undefined option cascaded condition found ' +
    'sqlexception sqlwarning get diagnostics comment routine routines triggers status preserve completion follows precedes interval hour minute second week').split(' '));
  const FN = new Set('count sum avg min max concat concat_ws coalesce ifnull nullif round floor ceil trim upper lower substring substring_index left right length char_length str_to_date date_format year month day now curdate datediff cast convert replace group_concat if lpad rpad md5 sha2 uuid last_insert_id row_count json_object json_array current_user user timestampdiff date_add date_sub greatest least abs mod truncate weekday dayofweek monthname datediff format'.split(' '));
  function hl(code) {
    const re = /(--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|([\s\S])/g;
    let out = '', m;
    while ((m = re.exec(code))) {
      if (m[1]) out += '<span class="c">' + esc(m[1]) + '</span>';
      else if (m[2]) out += '<span class="s">' + esc(m[2]) + '</span>';
      else if (m[3]) out += '<span class="n">' + m[3] + '</span>';
      else if (m[4]) { const w = m[4].toLowerCase(); out += KW.has(w) ? '<span class="k">' + m[4] + '</span>' : FN.has(w) ? '<span class="f">' + m[4] + '</span>' : esc(m[4]); }
      else out += esc(m[5]);
    }
    return out;
  }
  document.querySelectorAll('pre.sql').forEach(p => { p.innerHTML = hl(p.textContent); });

  /* ---------- ressaltat de JavaScript, mongosh i JSON: <pre class="js"> ---------- */
  const JSKW = new Set(('const let var function return if else for of in while do break continue switch case default try catch finally throw new class extends ' +
    'import from export async await typeof instanceof delete this null undefined true false use show db').split(' '));
  function hljs(code) {
    const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|(\$\$?[A-Za-z_][A-Za-z0-9_]*)|([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|([A-Za-z_][A-Za-z0-9_]*)|([\s\S])/g;
    let out = '', m;
    while ((m = re.exec(code))) {
      if (m[1]) out += '<span class="c">' + esc(m[1]) + '</span>';
      else if (m[2]) out += '<span class="s">' + esc(m[2]) + '</span>';
      else if (m[3]) out += '<span class="n">' + m[3] + '</span>';
      else if (m[4]) out += '<span class="k">' + esc(m[4]) + '</span>';
      else if (m[5]) out += JSKW.has(m[5]) ? '<span class="k">' + m[5] + '</span>' : '<span class="f">' + m[5] + '</span>';
      else if (m[6]) out += JSKW.has(m[6]) ? '<span class="k">' + m[6] + '</span>' : esc(m[6]);
      else out += esc(m[7]);
    }
    return out;
  }
  document.querySelectorAll('pre.js').forEach(p => { p.innerHTML = hljs(p.textContent); });

  /* ---------- ressaltat d'HTML i CSS: <pre class="html"> i <pre class="css"> ---------- */
  function hlcss(code) {
    return code.replace(/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|([^{}]+)(?=\{)|([\w-]+)(?=\s*:)|(#[0-9a-fA-F]{3,8}\b|-?\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s)?)|([\s\S])/g,
      (m, c, s, sel, prop, num, x) => c ? '<span class="c">' + esc(c) + '</span>' : s ? '<span class="s">' + esc(s) + '</span>' : sel ? '<span class="k">' + esc(sel) + '</span>' :
        prop ? '<span class="f">' + esc(prop) + '</span>' : num ? '<span class="n">' + esc(num) + '</span>' : esc(x));
  }
  function hlhtml(code) {
    let out = '', re = /(<!--[\s\S]*?-->)|(<script\b[^>]*>)([\s\S]*?)(<\/script>)|(<style\b[^>]*>)([\s\S]*?)(<\/style>)|(<\/?[A-Za-z!][^>]*>)|([^<]+|<)/g, m;
    const tag = x => x.replace(/^(<\/?)([\w!-]+)([\s\S]*?)(\/?>)$/, (q, a, n, at, z) => esc(a) + '<span class="k">' + esc(n) + '</span>' +
      at.replace(/([\w-]+)(=)("[^"]*"|'[^']*')|([^]+?)/g, (r, an, eq, v, o) => an ? '<span class="f">' + esc(an) + '</span>' + eq + '<span class="s">' + esc(v) + '</span>' : esc(o)) + esc(z));
    while ((m = re.exec(code))) {
      if (m[1]) out += '<span class="c">' + esc(m[1]) + '</span>';
      else if (m[2]) out += tag(m[2]) + hljs(m[3]) + tag(m[4]);
      else if (m[5]) out += tag(m[5]) + hlcss(m[6]) + tag(m[7]);
      else if (m[8]) out += tag(m[8]);
      else out += esc(m[9]);
    }
    return out;
  }
  document.querySelectorAll('pre.html').forEach(p => { p.innerHTML = hlhtml(p.textContent); });
  document.querySelectorAll('pre.css').forEach(p => { p.innerHTML = hlcss(p.textContent); });

  /* ---------- diagrames de dependències ---------- */
  const NOM = { c: 'completa', p: 'parcial', t: 'transitiva', a: 'dependència' };
  function dfd(el) {
    const at = el.dataset.at.split(',').map(s => s.trim());
    const key = new Set((el.dataset.k || '').split(',').map(s => s.trim()).filter(Boolean));
    const deps = el.dataset.df.split(';').map(s => s.trim()).filter(Boolean).map(s => {
      const [lr, ty] = s.split(':');
      const [l, r] = lr.split('>');
      return { l: l.split(',').map(x => x.trim()), r: r.split(',').map(x => x.trim()), t: (ty || 'a').trim() };
    });
    const W = at.map(a => Math.max(64, a.length * 8.2 + 22)), GAP = 12, H = 34, Y0 = 8;
    const X = []; let x = 8; W.forEach((w, i) => { X.push(x); x += w + GAP; });
    // cada dependència té el seu propi punt de sortida (i d'arribada) dins de la caixa, perquè les línies no se superposin
    const outs = at.map(() => []), ins = at.map(() => []);
    deps.forEach((d, j) => { d.l.forEach(a => outs[at.indexOf(a)].push(j)); d.r.forEach(a => ins[at.indexOf(a)].push(j)); });
    const slot = (list, a, j) => { const i = at.indexOf(a), k = list[i].indexOf(j), n = list[i].length; return X[i] + W[i] * (k + 1) / (n + 1); };
    const width = x - GAP + 8, base = Y0 + H;
    let svg = '';
    at.forEach((a, i) => { svg += '<rect class="at' + (key.has(a) ? ' k' : '') + '" x="' + X[i] + '" y="' + Y0 + '" width="' + W[i] + '" height="' + H + '" rx="6"/>' +
      '<text x="' + (X[i] + W[i] / 2) + '" y="' + (Y0 + 22) + '" text-anchor="middle"' + (key.has(a) ? ' text-decoration="underline"' : '') + '>' + esc(a) + '</text>'; });
    deps.forEach((d, j) => {
      const y = base + 18 + j * 22, ls = d.l.map(a => slot(outs, a, j)), lmin = Math.min(...ls), lmax = Math.max(...ls);
      const from = d.l.length > 1 ? (lmin + lmax) / 2 : ls[0];
      let p = '', dots = '';
      ls.forEach(lx => { p += 'M' + lx + ' ' + base + 'V' + y; });
      if (d.l.length > 1) { p += 'M' + lmin + ' ' + y + 'H' + lmax; ls.forEach(lx => { dots += '<circle class="h' + d.t + '" cx="' + lx + '" cy="' + y + '" r="2.6"/>'; }); }
      d.r.forEach(r => {
        const rx = slot(ins, r, j);
        p += 'M' + from + ' ' + y + 'H' + rx + 'V' + (base + 7);
        dots += '<path class="h' + d.t + '" d="M' + (rx - 5) + ' ' + (base + 9) + 'L' + rx + ' ' + (base + 1) + 'L' + (rx + 5) + ' ' + (base + 9) + 'Z" style="stroke:none"/>';
      });
      svg = '<path class="' + d.t + '" d="' + p + '"/>' + svg + dots;
    });
    const types = [...new Set(deps.map(d => d.t))].filter(t => t !== 'a');
    let h = base + 18 + deps.length * 22;
    if (types.length) {
      let lx = 8; svg += '<g class="lg">';
      types.forEach(t => { svg += '<path class="' + t + '" d="M' + lx + ' ' + (h + 6) + 'H' + (lx + 22) + '"/><text x="' + (lx + 28) + '" y="' + (h + 10) + '">' + NOM[t] + '</text>'; lx += 120; });
      svg += '</g>'; h += 18;
    }
    const label = deps.map(d => d.l.join(', ') + ' → ' + d.r.join(', ') + (d.t !== 'a' ? ' (' + NOM[d.t] + ')' : '')).join('; ');
    el.innerHTML = '<svg viewBox="0 0 ' + Math.max(width, 260) + ' ' + h + '" width="' + Math.max(width, 260) + '" role="img" aria-label="Dependències: ' + esc(label) + '">' + svg + '</svg>';
  }
  document.querySelectorAll('.dfd').forEach(dfd);

  /* ---------- preguntes tipus test (autocorrecció, no es desa res) ---------- */
  const tests = [...document.querySelectorAll('.test')];
  tests.forEach((t, n) => {
    const ops = [...t.querySelectorAll('ol.op > li')];
    const ok = ((parseInt(t.dataset.k, 36) - n * 7) % ops.length + ops.length) % ops.length;
    const q = t.querySelector('.q'), exp = t.querySelector('.exp');
    const name = 'tq' + n, L = 'ABCDEF';
    const head = document.createElement('div'); head.className = 'tq-h';
    head.innerHTML = '<span class="tq-t">' + (t.dataset.tipus === 'practica' ? 'Cas pràctic' : 'Comprova què has entès') + '</span><span class="tq-k">Pregunta ' + (n + 1) + ' de ' + tests.length + ' · tria una resposta</span>';
    t.insertBefore(head, t.firstChild);
    const fs = document.createElement('fieldset');
    fs.innerHTML = '<legend>' + esc(q ? q.textContent : 'Pregunta') + '</legend>' + ops.map((li, i) =>
      '<label><input type="radio" name="' + name + '" value="' + i + '"><span class="ll">' + L[i] + '</span><span>' + li.innerHTML + '</span></label>').join('');
    t.querySelector('ol.op').replaceWith(fs);
    if (exp) exp.hidden = true;
    const bar = document.createElement('div'); bar.className = 'tq-b';
    bar.innerHTML = '<button type="button" class="tq-c" disabled>Comprova</button><button type="button" class="sec tq-x" hidden>Torna-ho a provar</button><button type="button" class="sec tq-s" hidden>Mostra la resposta</button><span class="tq-r" aria-live="polite"></span>';
    t.appendChild(bar);
    if (exp) t.appendChild(exp);
    const labels = [...fs.querySelectorAll('label')], radios = labels.map(l => l.querySelector('input'));
    const [bc, bx, bs] = ['.tq-c', '.tq-x', '.tq-s'].map(c => bar.querySelector(c)), res = bar.querySelector('.tq-r');
    let fallades = 0;
    radios.forEach(r => r.addEventListener('change', () => { labels.forEach(l => l.classList.toggle('sel', l.querySelector('input').checked)); bc.disabled = false; }));
    const tanca = () => { radios.forEach(r => { r.disabled = true; }); bc.hidden = true; bx.hidden = true; bs.hidden = true; if (exp) exp.hidden = false; };
    bc.onclick = () => {
      const r = radios.find(x => x.checked); if (!r) return;
      const i = +r.value;
      if (i === ok) { labels[i].classList.add('bo'); res.className = 'tq-r bo'; res.textContent = 'Correcte!'; tanca(); }
      else {
        fallades++; labels[i].classList.add('mal'); res.className = 'tq-r mal'; res.textContent = 'No és aquesta. Torna-ho a provar.';
        radios.forEach(x => { x.disabled = true; }); bc.hidden = true; bx.hidden = false; bs.hidden = false;
      }
    };
    bx.onclick = () => { labels.forEach(l => l.classList.remove('mal', 'sel')); radios.forEach(x => { x.disabled = false; x.checked = false; }); bc.hidden = false; bc.disabled = true; bx.hidden = true; bs.hidden = true; res.textContent = ''; radios[0].focus(); };
    bs.onclick = () => { labels.forEach(l => l.classList.remove('mal', 'sel')); labels[ok].classList.add('bo'); res.className = 'tq-r'; res.textContent = 'La resposta correcta és la ' + L[ok] + '.'; tanca(); };
  });

  /* ---------- índex lateral ---------- */
  const art = document.querySelector('article'), toc = document.getElementById('toc');
  if (art && toc) {
    const hs = [...art.querySelectorAll('h2, h3')].filter(h => !h.closest('.obj,.ex,.box,.test'));
    const slug = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    toc.innerHTML = '<h2>En aquest apartat</h2><ol>' + hs.map(h => { if (!h.id) h.id = slug(h.textContent); return '<li class="' + h.tagName.toLowerCase() + '"><a href="#' + h.id + '">' + esc(h.textContent) + '</a></li>'; }).join('') + '</ol>';
    const links = new Map([...toc.querySelectorAll('a')].map(a => [a.getAttribute('href').slice(1), a]));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => {
        es.forEach(e => { if (e.isIntersecting) { links.forEach(a => a.classList.remove('on')); const a = links.get(e.target.id); if (a) a.classList.add('on'); } });
      }, { rootMargin: '0px 0px -75% 0px' });
      hs.forEach(h => io.observe(h));
    }
  }

  /* ---------- anterior / següent ---------- */
  const C = self.CURS, ap = C && C.apartats.find(a => a.id === B.apartat);
  const list = ap ? (ap[B.sub] || []) : [];
  const i = list.findIndex(e => e.id === B.element);
  const pg = document.getElementById('pager');
  if (pg && i >= 0) {
    const a = list[i - 1], b = list[i + 1];
    pg.innerHTML = (a ? '<a href="' + ROOT + esc(a.url) + '"><small>← Anterior</small>' + esc(a.titol) + '</a>' : '<span></span>') +
      (b ? '<a class="nx" href="' + ROOT + esc(b.url) + '"><small>Següent →</small>' + esc(b.titol) + '</a>' : '');
  }

  /* ---------- l'enllaç «← Curs» porta al mòdul del tema ---------- */
  const M = self.CURS_MODUL && self.CURS_MODUL(B.apartat);
  if (M) document.querySelectorAll('.crumbs a').forEach(a => { if (/^(\.\.\/)+$/.test(a.getAttribute('href') || '')) { a.href = a.getAttribute('href') + '#' + M.id; a.textContent = '← ' + M.titol; } });

  /* ---------- accés ---------- */
  // El professor (sessió del panell en aquesta pestanya) ho pot veure tot, obert o tancat.
  // Els alumnes només hi entren si han iniciat sessió i el professor ho ha obert.
  const API = String(self.HOTEL_API || '').replace(/\/+$/, '');
  if (!API) return;
  let alumne = null, prof = null;
  try { const s = JSON.parse(localStorage.getItem('hotelsql.sessio') || 'null'); alumne = s && s.token; } catch (e) { /* res */ }
  try { prof = sessionStorage.getItem('hotelsql.prof'); } catch (e) { /* res */ }
  const gate = (t, p) => {
    const g = document.createElement('div'); g.className = 'gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true');
    g.innerHTML = '<div><h2>' + t + '</h2><p>' + p + '</p><a href="' + ROOT + '">Ves al curs</a></div>';
    document.body.appendChild(g); document.querySelectorAll('.wrap,.top').forEach(e => e.setAttribute('inert', ''));
  };
  const curs = tok => fetch(API + '/api/curs', { headers: { Authorization: 'Bearer ' + tok } })
    .then(r => r.status === 401 || r.status === 403 ? { caducat: true } : r.ok ? r.json() : null);
  const avisProfessor = j => {
    const art = document.querySelector('article'); if (!art) return;
    const obert = j && j.obert, OB = (o) => self.CURS_OBERT(o, B.apartat, B.sub, B.element);
    const ok = obert && self.CURS_OBERT ? OB(obert) : null;
    // amb grups: per a quins grups o alumnes és obert, si no ho és per a tothom
    let altres = '';
    if (!ok && j && j.config && self.CURS_EFECTIU) {
      const gs = (j.grups || []).filter(g => OB(self.CURS_EFECTIU(j.config, g, null)));
      const nal = Object.keys(j.config.alumnes || {}).length;
      if (gs.length) altres += ' És obert per al grup ' + gs.join(', ') + '.';
      if (nal) altres += ' Hi ha alumnes amb canvis propis: ho pots comprovar a la vista prèvia del portal.';
    }
    const d = document.createElement('div'); d.className = 'box noprint ' + (ok ? 'ok' : 'idea');
    d.innerHTML = '<b>Vista del professor</b><p>' + (ok === null ? 'No s\'ha pogut consultar si aquest apartat és obert per als alumnes.'
      : ok ? 'Aquest apartat és <strong>obert</strong> per a tots els alumnes.'
      : 'Aquest apartat és <strong>tancat</strong> en general: només el veu qui tu hagis triat al panell del curs.' + altres) + '</p>';
    art.insertBefore(d, art.firstChild);
  };
  const comAlumne = () => {
    if (!alumne) { gate('Cal entrar al curs', 'Entra al portal del curs amb el teu usuari i després obre aquest apartat des de la Teoria.'); return; }
    curs(alumne).then(j => {
      if (!j) return;
      if (j.caducat) { gate('Cal tornar a entrar', 'La sessió ha caducat. Entra de nou al portal del curs.'); return; }
      if (self.CURS_OBERT && !self.CURS_OBERT(j.obert, B.apartat, B.sub, B.element)) gate('Encara no està obert', 'El professorat encara no ha obert aquest apartat. Quan l\'obri, el trobaràs a la Teoria del curs.');
    }).catch(() => { /* sense connexió: no es bloqueja */ });
  };
  if (prof) {
    curs(prof).then(j => {
      if (j && j.caducat) { try { sessionStorage.removeItem('hotelsql.prof'); } catch (e) { /* res */ } comAlumne(); return; }
      avisProfessor(j);
    }).catch(() => avisProfessor(null));
  } else comAlumne();
})();
