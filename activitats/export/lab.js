/* Laboratori d'exportació i importació: la interfície (terminal, MySQL Workbench i explorador de fitxers) sobre ExportSim.
 * ExportLab.munta(element, estat, opcions) dibuixa el laboratori dins d'un element.
 * opcions: { eines: ['terminal','workbench','fitxers'], inici: 'terminal',
 *            wb: ['sql','dataexport','tablewizard','tableimport','dataimport','script'], wbInici, alt, onCanvi }
 * Les eines d'importació necessiten sim-import.js. */
(function () {
  'use strict';
  const S = self.ExportSim;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };

  /* UTF-8 llegit com a Windows-1252 (el que fa Excel amb un CSV en UTF-8 sense BOM) */
  const CP1252 = { 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ' };
  function utf8ComCp1252(s) { const b = new TextEncoder().encode(s); let o = ''; for (const x of b) o += x < 0x80 ? String.fromCharCode(x) : (CP1252[x] || String.fromCharCode(x)); return o; }
  function visibles(s) { return esc(s).replace(/\t/g, '<span class="inv">→</span>\t').replace(/\r\n/g, '<span class="inv">␍¶</span>\n').replace(/\r/g, '<span class="inv">␍</span>').replace(/\n/g, '<span class="inv">¶</span>\n').replace(/\ufeff/g, '<span class="inv">[BOM]</span>'); }
  function parseCsv(text, sep) { // RFC 4180 bàsic
    const files = []; let f = [], c = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; continue; }
      if (ch === '"' && c === '') { q = true; continue; }
      if (ch === sep) { f.push(c); c = ''; continue; }
      if (ch === '\r') continue;
      if (ch === '\n') { f.push(c); files.push(f); f = []; c = ''; continue; }
      c += ch;
    }
    if (c !== '' || f.length) { f.push(c); files.push(f); }
    return files;
  }

  function munta(root, st, op) {
    op = Object.assign({ eines: ['terminal', 'workbench', 'fitxers'], wb: ['sql', 'dataexport', 'tablewizard'] }, op || {});
    const avisa = () => { if (op.onCanvi) op.onCanvi(); };
    root.innerHTML = '';
    const L = el('<div class="xlab"></div>');
    root.appendChild(L);
    const NOMS = { terminal: '⌨ Terminal', workbench: '🐬 MySQL Workbench', fitxers: '🗂 Fitxers' };
    L.innerHTML = '<div class="xl-bar" role="tablist" aria-label="Eines del laboratori">' + op.eines.map(e => '<button type="button" role="tab" data-e="' + e + '">' + NOMS[e] + '</button>').join('') +
      '<span class="xl-esp"></span>' + (S._esd ? '<button type="button" class="xl-rel" aria-expanded="false" title="Rellotge del servidor simulat">🕒 <span class="xl-ara"></span></button>' : '') + '<button type="button" class="xl-info" aria-expanded="false">ℹ Connexió</button></div>' +
      (S._esd ? '<div class="xl-relbox" hidden><p>El rellotge del servidor simulat només avança quan tu ho dius: amb <code>SELECT SLEEP(n);</code> o amb aquests botons. En avançar, el planificador executa, per ordre, els esdeveniments que toquen.</p><div class="xl-relbtn"><button type="button" data-ms="60000">+1 minut</button><button type="button" data-ms="3600000">+1 hora</button><button type="button" data-ms="86400000">+1 dia</button><button type="button" data-ms="604800000">+1 setmana</button><button type="button" data-ms="proper">⏭ Fins al proper esdeveniment</button></div><p class="xl-relmsg" aria-live="polite"></p></div>' : '') +
      '<div class="xl-infobox" hidden><b>Servidor MySQL:</b> <code>' + S.SRV + '</code>, port 3306 (MySQL ' + S.VER + '). <b>El teu ordinador:</b> <code>' + S.CLI + '</code>, usuari <code>alumne</code>.<br><b>Usuaris de MySQL:</b> <code>root</code> (contrasenya <code>root</code>, tots els permisos) · <code>copies</code> (<code>copies</code>, pot fer còpies però no té FILE) · <code>app</code> (<code>app</code>, només SELECT).<br>El fitxer <code>~/.my.cnf</code> ja indica el servidor: no cal posar <code>-h</code>. <code>secure_file_priv</code> = <code>' + esc(st.server.secure === null ? 'NULL' : st.server.secure) + '</code>' + (S.imp ? ' · <code>local_infile</code> del servidor: <code class="xl-li">' + (st.server.localInfile ? 'ON' : 'OFF') + '</code>' : '') + '.<br><small>Tot passa dins del teu navegador: no es modifica cap base de dades real i cada alumne té el seu propi servidor simulat.</small></div>' +
      '<div class="xl-panes"></div>';
    const panes = L.querySelector('.xl-panes');
    if (S._esd) {
      const etq = L.querySelector('.xl-ara'), box = L.querySelector('.xl-relbox'), msg = L.querySelector('.xl-relmsg');
      const pinta = () => { etq.textContent = S._esd.ara(st); const p = S._esd.properEsdeveniment(st); const b = box.querySelector('[data-ms="proper"]'); b.disabled = p === null; b.title = p === null ? (S._esd.actiu(st) ? 'No hi ha cap esdeveniment programat' : 'El planificador està aturat (event_scheduler = OFF)') : 'Proper: ' + S._esd.fmt(p); };
      pinta();
      const iv = setInterval(() => { if (!document.body.contains(L)) { clearInterval(iv); return; } pinta(); }, 800);
      L.querySelector('.xl-rel').onclick = e => { box.hidden = !box.hidden; e.currentTarget.setAttribute('aria-expanded', String(!box.hidden)); pinta(); };
      box.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => {
        const abans = S._esd.ara(st);
        const n = b.dataset.ms === 'proper' ? (S._esd.properEsdeveniment(st) === null ? 0 : S._esd.fins(st, S._esd.properEsdeveniment(st))) : S._esd.avanca(st, +b.dataset.ms);
        msg.textContent = 'Rellotge: de ' + abans + ' a ' + S._esd.ara(st) + '. ' + (n === 1 ? 'S\'ha executat 1 esdeveniment.' : n ? 'S\'han fet ' + n + ' execucions d\'esdeveniments.' : 'No s\'ha executat cap esdeveniment.');
        S._.registra(st, { tipus: 'rellotge', de: abans, a: S._esd.ara(st), execucions: n, on: 'lab' });
        pinta(); if (wb.refresca) wb.refresca(); avisa();
      });
    }
    L.querySelector('.xl-info').onclick = e => { const b = L.querySelector('.xl-infobox'); b.hidden = !b.hidden; e.target.setAttribute('aria-expanded', String(!b.hidden)); };
    const P = {};
    op.eines.forEach(e => { P[e] = el('<div class="xl-pane" role="tabpanel" data-e="' + e + '" hidden></div>'); panes.appendChild(P[e]); });
    const mostra = e => { L.querySelectorAll('.xl-bar [data-e]').forEach(b => { const on = b.dataset.e === e; b.setAttribute('aria-selected', String(on)); b.classList.toggle('on', on); }); Object.entries(P).forEach(([k, p]) => { p.hidden = k !== e; }); if (e === 'fitxers') fitxers.refresca(); if (e === 'terminal') term.focus(); };
    L.querySelectorAll('.xl-bar [data-e]').forEach(b => b.onclick = () => mostra(b.dataset.e));

    /* ---------------- terminal ---------------- */
    const term = (function () {
      if (!P.terminal) return { focus() {}, bloqueja() {}, escriu() {} };
      const p = P.terminal;
      p.innerHTML = '<div class="term" aria-label="Terminal del portàtil"><pre class="t-out" aria-live="polite"></pre><div class="t-in"><span class="t-pr"></span><textarea rows="1" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Ordre"></textarea></div></div><p class="xl-nota">Escriu <code>help</code> per veure les ordres. ↑ ↓ recorren l\'historial. Per continuar una ordre a la línia següent, acaba-la amb <code>\\</code>.</p>';
      const out = p.querySelector('.t-out'), ta = p.querySelector('textarea'), pr = p.querySelector('.t-pr');
      let pend = '', espera = null, hi = st.hist.length, bloc = false;
      const prompt = () => st.mysql ? (st.mysql.buf ? '    -> ' : 'mysql> ') : espera ? 'Enter password: ' : pend ? '> ' : 'alumne@' + S.CLI + ':' + st.client.cwd.replace(S.HOME, '~') + '$ ';
      const escriu = (t, cls) => { if (!t) return; const s = document.createElement('span'); if (cls) s.className = cls; s.textContent = t; out.appendChild(s); out.scrollTop = out.scrollHeight; };
      const refresca = () => { pr.textContent = prompt(); ta.classList.toggle('pw', !!espera); ta.value = ''; ajusta(); };
      const ajusta = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 200) + 'px'; };
      escriu(st.termText || ('Linux ' + S.CLI + ' 6.8.0 x86_64 · Laboratori d\'' + (S.imp ? 'exportació i importació' : 'exportació') + ' (simulat)\nEscriu help per veure les ordres disponibles.\n\n'));
      const executa = (linia, opts) => {
        const r = S.terminal(st, linia, opts || {});
        if (r.clear) out.textContent = '';
        if (r.demana === 'password') { espera = { line: r.line }; return; }
        if (r.cont) { pend = linia + '\n'; return; }
        pend = '';
        if (r.out) escriu(r.out);
        if (r.err) escriu(r.err.replace(/\n?$/, '\n'), 't-err');
        if (r.info) escriu('(laboratori) ' + r.info + '\n', 't-info');
        avisa();
      };
      ta.addEventListener('input', ajusta);
      ta.addEventListener('keydown', e => {
        if (bloc) { e.preventDefault(); return; }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          const v = ta.value;
          if (espera) { escriu(prompt() + '\n'); const l = espera.line; espera = null; executa(l, { password: v }); }
          else {
            escriu(prompt() + v + '\n', 't-cmd');
            if (st.mysql) executa(v, {});
            else { const tot = pend + v; if (/\\\s*$/.test(v)) { pend = tot.replace(/\\\s*$/, '') + ' '; } else executa(tot, { complet: true }); }
          }
          hi = st.hist.length; refresca(); st.termText = out.textContent; return;
        }
        if (e.key === 'ArrowUp' && !espera && ta.selectionStart === 0) { if (hi > 0) { hi--; ta.value = st.hist[hi]; ajusta(); } e.preventDefault(); }
        if (e.key === 'ArrowDown' && !espera && ta.selectionStart === ta.value.length) { if (hi < st.hist.length) { hi++; ta.value = st.hist[hi] || ''; ajusta(); } e.preventDefault(); }
        if (e.key === 'c' && e.ctrlKey) { escriu(prompt() + ta.value + '^C\n'); pend = ''; espera = null; if (st.mysql) st.mysql.buf = ''; refresca(); e.preventDefault(); }
        if (e.key === 'l' && e.ctrlKey) { out.textContent = ''; e.preventDefault(); }
      });
      p.querySelector('.term').addEventListener('click', () => { if (!window.getSelection().toString()) ta.focus(); });
      refresca();
      return { focus() { if (!bloc) ta.focus({ preventScroll: true }); }, escriu, executa: (l, o) => { escriu(prompt() + l + '\n', 't-cmd'); executa(l, Object.assign({ complet: true }, o)); refresca(); st.termText = out.textContent; }, bloqueja() { bloc = true; ta.disabled = true; } };
    })();

    /* ---------------- Workbench ---------------- */
    const wb = (function () {
      if (!P.workbench) return { bloqueja() {} };
      const p = P.workbench;
      const SUB = { sql: 'Editor SQL', dataexport: 'Server › Data Export', tablewizard: 'Table Data Export Wizard', tableimport: 'Table Data Import Wizard', dataimport: 'Server › Data Import', script: 'File › Run SQL Script' };
      op.wb = op.wb.filter(k => SUB[k] && (!/import|script/.test(k) || S.wbTableImport));
      const ambImport = op.wb.some(k => /import|script/.test(k));
      p.innerHTML = '<div class="wb"><div class="wb-top"><span class="wb-logo">🐬 MySQL Workbench</span><span class="wb-con">' + esc(st.wb.usuari) + '@' + S.SRV + ':3306</span>' + (ambImport ? '<span class="xl-esp"></span><button type="button" class="wb-cfg" title="Database › Manage Connections…">⚙ Connexió</button>' : '') + '</div>' +
        '<div class="wb-cos"><nav class="wb-nav" aria-label="Navigator"><div class="wb-h">SCHEMAS</div><ul class="wb-tree"></ul><div class="wb-h">MANAGEMENT</div><ul class="wb-man"></ul></nav>' +
        '<div class="wb-main"><div class="wb-tabs" role="tablist">' + op.wb.map(k => '<button type="button" role="tab" data-w="' + k + '">' + SUB[k] + '</button>').join('') + '</div><div class="wb-pane"></div></div></div></div>';
      const pane = p.querySelector('.wb-pane');
      let actual = null, bloc = false, res = null, wizard = null;
      const tree = p.querySelector('.wb-tree');
      const dbs = () => Object.keys(st.dbs).sort();
      const pintaTree = () => {
        tree.innerHTML = dbs().map(d => '<li><details' + (d === 'cadena' ? ' open' : '') + '><summary>🛢 ' + esc(d) + '</summary><ul>' + Object.keys(st.dbs[d].taules).filter(t => !/^__/.test(t)).sort().map(t => '<li><button type="button" class="wb-t" data-db="' + esc(d) + '" data-t="' + esc(t) + '" title="Clic: menú de la taula">▦ ' + esc(t) + '</button></li>').join('') +
          Object.values(st.dbs[d].vistes || {}).map(v => v.nom).sort().map(v => '<li><button type="button" class="wb-v" data-db="' + esc(d) + '" data-t="' + esc(v) + '" title="Vista. Clic: consulta-la">◫ ' + esc(v) + '</button></li>').join('') +
          (st.dbs[d].esdeveniments || []).map(e => e.nom).sort().map(e => '<li><button type="button" class="wb-ev" data-db="' + esc(d) + '" data-t="' + esc(e) + '" title="Esdeveniment. Clic: prepara un SHOW CREATE EVENT a l\'editor">⏰ ' + esc(e) + '</button></li>').join('') +
          (st.dbs[d].rutines || []).slice().sort((x, y) => (x.tipus === 'FUNCTION') - (y.tipus === 'FUNCTION') || (x.nom < y.nom ? -1 : 1)).map(r => r.tipus === 'FUNCTION' ? '<li><button type="button" class="wb-p" data-db="' + esc(d) + '" data-t="' + esc(r.nom) + '" data-f="1" title="Funció. Clic: prepara un SELECT a l\'editor">ƒ ' + esc(r.nom) + '</button></li>' : '<li><button type="button" class="wb-p" data-db="' + esc(d) + '" data-t="' + esc(r.nom) + '" title="Procediment. Clic: prepara un CALL a l\'editor">⚙ ' + esc(r.nom) + '</button></li>').join('') + '</ul></details></li>').join('');
        tree.querySelectorAll('.wb-ev').forEach(b => b.onclick = () => { if (!op.wb.includes('sql')) return; obre('sql'); const ta = pane.querySelector('textarea'); ta.value = 'SHOW CREATE EVENT ' + b.dataset.db + '.' + b.dataset.t + ';'; sqlText = ta.value; ta.focus(); });
        tree.querySelectorAll('.wb-p').forEach(b => b.onclick = () => { if (!op.wb.includes('sql')) return; obre('sql'); const fn = !!b.dataset.f; const R = (st.dbs[b.dataset.db].rutines || []).find(x => x.nom === b.dataset.t && (x.tipus === 'FUNCTION') === fn); const ta = pane.querySelector('textarea'); ta.value = fn ? 'SELECT ' + b.dataset.db + '.' + b.dataset.t + '(' + (R ? R.params.map(p => p.nom).join(', ') : '') + ');' : 'CALL ' + b.dataset.db + '.' + b.dataset.t + '(' + (R ? R.params.map(p => p.mode === 'IN' ? p.nom : '@' + p.nom).join(', ') : '') + ');'; sqlText = ta.value; ta.focus(); });
        tree.querySelectorAll('.wb-t').forEach(b => b.onclick = ev => menuTaula(b, ev));
        tree.querySelectorAll('.wb-v').forEach(b => b.onclick = () => { if (op.wb.includes('sql')) { obre('sql'); pane.querySelector('textarea').value = 'SELECT * FROM ' + b.dataset.db + '.' + b.dataset.t + ';'; executaSql(); } });
      };
      p.querySelector('.wb-man').innerHTML = (op.wb.includes('dataexport') ? '<li><button type="button" class="wb-m" data-w="dataexport">⇩ Data Export</button></li>' : '') + (op.wb.includes('dataimport') ? '<li><button type="button" class="wb-m" data-w="dataimport">⇧ Data Import/Restore</button></li>' : '');
      p.querySelectorAll('.wb-m').forEach(b => b.onclick = () => obre(b.dataset.w));
      const cfgB = p.querySelector('.wb-cfg'); if (cfgB) cfgB.onclick = () => dialegConnexio();
      function menuTaula(b, ev) {
        p.querySelectorAll('.wb-menu').forEach(m => m.remove());
        const m = el('<div class="wb-menu" role="menu"><button type="button" role="menuitem" data-a="sel">Select Rows - Limit 1000</button>' + (op.wb.includes('tablewizard') ? '<button type="button" role="menuitem" data-a="tw">Table Data Export Wizard</button>' : '') + (op.wb.includes('tableimport') ? '<button type="button" role="menuitem" data-a="ti">Table Data Import Wizard</button>' : '') + '<button type="button" role="menuitem" data-a="x">Tanca</button></div>');
        b.after(m);
        m.querySelector('[data-a="sel"]').onclick = () => { m.remove(); if (op.wb.includes('sql')) { obre('sql'); pane.querySelector('textarea').value = 'SELECT * FROM ' + b.dataset.db + '.' + b.dataset.t + ';'; executaSql(); } };
        const tw = m.querySelector('[data-a="tw"]'); if (tw) tw.onclick = () => { m.remove(); wizard = { db: b.dataset.db, taula: b.dataset.t, pas: 1 }; obre('tablewizard'); };
        const ti = m.querySelector('[data-a="ti"]'); if (ti) ti.onclick = () => { m.remove(); imp = novaImp({ db: b.dataset.db, taula: b.dataset.t, desti: 'existent' }); obre('tableimport'); };
        m.querySelector('[data-a="x"]').onclick = () => m.remove();
        m.querySelector('button').focus();
      }
      const obre = k => { actual = k; p.querySelectorAll('.wb-tabs [data-w]').forEach(b => { const on = b.dataset.w === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }); ({ sql: pintaSql, dataexport: pintaDE, tablewizard: pintaTW, tableimport: pintaTI, dataimport: pintaDI, script: pintaRS })[k](); if (bloc) bloquejaPane(); };
      p.querySelectorAll('.wb-tabs [data-w]').forEach(b => b.onclick = () => obre(b.dataset.w));
      /* --- editor SQL --- */
      let sqlText = op.sqlInicial || '', sortides = [];
      function pintaSql() {
        pane.innerHTML = '<div class="wb-sql"><div class="wb-tool"><button type="button" class="wb-run" title="Execute (Ctrl+Enter)">⚡ Executa</button><label>Limit to <select class="wb-lim" aria-label="Límit de files"><option value="0">Don\'t Limit</option>' + [10, 50, 100, 200, 500, 1000, 2000].map(n => '<option value="' + n + '"' + (st.wb.limit === n ? ' selected' : '') + '>' + n + ' rows</option>').join('') + '</select></label><span class="wb-db">Esquema per defecte: <select class="wb-defdb" aria-label="Esquema per defecte">' + dbs().map(d => '<option' + ((st.wb.db || 'cadena') === d ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></span></div>' +
          '<textarea class="wb-ed" spellcheck="false" aria-label="Editor SQL" placeholder="Escriu aquí la consulta i prem ⚡ (o Ctrl+Enter)"></textarea>' +
          '<div class="wb-res"><div class="wb-resbar"><b>Result Grid</b><span class="wb-nres"></span><button type="button" class="wb-exp" title="Export recordset to an external file" disabled>💾 Export…</button></div><div class="wb-grid"></div></div>' +
          '<div class="wb-out"><div class="wb-resbar"><b>Output</b> · Action Output</div><table class="wb-log"><thead><tr><th>#</th><th>Time</th><th>Action</th><th>Message</th><th>Duration</th></tr></thead><tbody></tbody></table></div></div>';
        const ta = pane.querySelector('.wb-ed'); ta.value = sqlText; ta.oninput = () => { sqlText = ta.value; };
        ta.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); executaSql(); } if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = s + 2; sqlText = ta.value; } };
        pane.querySelector('.wb-run').onclick = executaSql;
        pane.querySelector('.wb-lim').onchange = e => { st.wb.limit = +e.target.value; };
        pane.querySelector('.wb-defdb').onchange = e => { st.wb.db = e.target.value; };
        pane.querySelector('.wb-exp').onclick = dialegExport;
        pintaRes(); pintaLog();
      }
      function pintaRes() {
        const g = pane.querySelector('.wb-grid'); if (!g) return;
        const b = pane.querySelector('.wb-exp');
        if (!res) { g.innerHTML = '<p class="wb-buit">Executa una consulta per veure el resultat.</p>'; b.disabled = true; pane.querySelector('.wb-nres').textContent = ''; return; }
        b.disabled = bloc;
        if (res.multi) Object.assign(res, res.multi[res.actiu || 0]); // CALL amb diversos resultats: una pestanya per resultat
        pane.querySelector('.wb-nres').textContent = res.rows.length + ' files' + (res.limitat ? ' (amb el límit de ' + st.wb.limit + ')' : '');
        const dreta = i => res.kinds[i] && (res.kinds[i].k === 'int' || res.kinds[i].k === 'dec' || res.kinds[i].k === 'real');
        const pest = res.multi && res.multi.length > 1 ? '<div class="wb-rtabs" role="tablist">' + res.multi.map((x, i) => '<button type="button" role="tab" data-r="' + i + '" class="' + (i === (res.actiu || 0) ? 'on' : '') + '" aria-selected="' + (i === (res.actiu || 0)) + '">Result ' + (i + 1) + '</button>').join('') + '</div>' : '';
        g.innerHTML = pest + '<table><thead><tr>' + res.cols.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' + res.rows.slice(0, 300).map(r => '<tr>' + r.map((v, i) => '<td' + (v === null ? ' class="nul"' : dreta(i) ? ' class="n"' : '') + '>' + (v === null ? 'NULL' : esc(v)) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
        g.querySelectorAll('.wb-rtabs [data-r]').forEach(x => x.onclick = () => { res.actiu = +x.dataset.r; pintaRes(); });
      }
      function pintaLog() {
        const tb = pane.querySelector('.wb-log tbody'); if (!tb) return;
        tb.innerHTML = sortides.slice(-30).map(s => '<tr class="' + (s.ok ? 'ok' : 'ko') + '"><td>' + (s.ok ? '✔' : '✖') + ' ' + s.n + '</td><td>' + s.t + '</td><td><code>' + esc(s.sql.length > 90 ? s.sql.slice(0, 90) + '…' : s.sql) + '</code></td><td>' + esc(s.msg) + '</td><td>' + s.dur + '</td></tr>').join('');
        const o = pane.querySelector('.wb-out'); o.scrollTop = o.scrollHeight;
      }
      function executaSql() {
        if (bloc) return;
        const ta = pane.querySelector('.wb-ed');
        let text = ta.value; if (ta.selectionEnd > ta.selectionStart) text = ta.value.slice(ta.selectionStart, ta.selectionEnd);
        if (!text.trim()) return;
        const r = S.wbExecuta(st, text, st.wb);
        const ara = new Date().toTimeString().slice(0, 8);
        r.sortides.forEach(s => sortides.push(Object.assign({ n: sortides.length + 1, t: ara }, s)));
        if (r.res) res = r.res;
        pintaRes(); pintaLog(); pintaTree(); avisa();
      }
      function dialegExport() {
        if (!res || bloc) return;
        const nomBase = (S.darrer(st, e => e.tipus === 'sql' && e.on === 'wb' && e.res) ? 'resultat' : 'resultat');
        const d = el('<div class="wb-dlg" role="dialog" aria-modal="true" aria-label="Export Resultset"><div class="wb-dlgbox"><h4>Export Resultset</h4>' +
          '<label>File name <input class="wb-fp" value="~/Documents/' + nomBase + '.csv" spellcheck="false"></label>' +
          '<label>Format <select class="wb-ff"><option value="csv">CSV</option><option value="csv;">CSV (; separated)</option><option value="tsv">Tab separated</option><option value="json">JSON</option><option value="sql">SQL INSERT statements</option><option value="html">HTML</option><option value="xml">XML</option></select></label>' +
          '<p class="xl-nota">El fitxer es desa al teu ordinador (' + S.CLI + '), no al servidor.</p><div class="wb-dlgb"><button type="button" class="wb-cancel">Cancel·la</button><button type="button" class="wb-save prim">Save</button></div><p class="wb-dmsg" role="status"></p></div></div>');
        p.querySelector('.wb').appendChild(d);
        const ff = d.querySelector('.wb-ff'), fp = d.querySelector('.wb-fp');
        ff.onchange = () => { const ext = { csv: 'csv', 'csv;': 'csv', tsv: 'tsv', json: 'json', sql: 'sql', html: 'html', xml: 'xml' }[ff.value]; fp.value = fp.value.replace(/\.\w+$/, '.' + ext); };
        d.querySelector('.wb-cancel').onclick = () => d.remove();
        d.querySelector('.wb-save').onclick = () => { const r = S.wbRecordset(st, res, ff.value, fp.value.trim()); if (r.err) { d.querySelector('.wb-dmsg').textContent = r.err; return; } d.remove(); sortides.push({ n: sortides.length + 1, t: new Date().toTimeString().slice(0, 8), ok: true, sql: 'Export resultset', msg: 'Exported ' + res.rows.length + ' rows to ' + r.path, dur: '0.001 sec' }); pintaLog(); avisa(); };
        fp.focus();
      }
      /* --- Data Export --- */
      const de = Object.assign({ db: 'cadena', taules: null, tipus: 'tot', rutines: false, events: false, triggers: false, sortida: 'fitxer', path: '~/dumps/Dump' + st.avui.replace(/-/g, '') + '.sql', createSchema: false, single: false, dropTable: true, complete: false, extended: true, log: [] }, op.dataExport || {});
      function pintaDE() {
        const db = st.dbs[de.db] || st.dbs.cadena; if (!de.taules) de.taules = Object.keys(db.taules).sort();
        pane.innerHTML = '<div class="wb-de"><h4>Data Export</h4><div class="wb-detabs"><b>Object Selection</b></div>' +
          '<div class="wb-cols"><fieldset><legend>Tables to Export</legend><div class="wb-schemas">' + dbs().map(d => '<label><input type="radio" name="dedb" value="' + esc(d) + '"' + (d === de.db ? ' checked' : '') + '> 🛢 ' + esc(d) + '</label>').join('') + '</div></fieldset>' +
          '<fieldset><legend>Schema Objects (' + esc(de.db) + ')</legend><div class="wb-objs">' + Object.keys(db.taules).sort().map(t => '<label><input type="checkbox" class="de-t" value="' + esc(t) + '"' + (de.taules.includes(t) ? ' checked' : '') + '> ▦ ' + esc(t) + '</label>').join('') + '</div><div class="wb-mini"><button type="button" class="de-all">Select Tables</button> <button type="button" class="de-none">Unselect All</button></div></fieldset></div>' +
          '<div class="wb-row"><select class="de-tipus" aria-label="Què s\'exporta"><option value="tot">Dump Structure and Data</option><option value="dades">Dump Data Only</option><option value="estructura">Dump Structure Only</option></select></div>' +
          '<fieldset><legend>Objects to Export</legend><label><input type="checkbox" class="de-rut"> Dump Stored Procedures and Functions</label><label><input type="checkbox" class="de-ev"> Dump Events</label><label><input type="checkbox" class="de-tr"> Dump Triggers</label></fieldset>' +
          '<fieldset><legend>Export Options</legend><label><input type="radio" name="desort" value="carpeta"> Export to Dump Project Folder</label><label><input type="radio" name="desort" value="fitxer"> Export to Self-Contained File</label><label class="wb-path">Path <input class="de-path" spellcheck="false"></label><label><input type="checkbox" class="de-cs"> Include Create Schema</label></fieldset>' +
          '<details class="wb-adv"><summary>Advanced Options…</summary><label><input type="checkbox" class="de-single"> single-transaction</label><label><input type="checkbox" class="de-drop"> add-drop-table</label><label><input type="checkbox" class="de-complete"> complete-insert</label><label><input type="checkbox" class="de-ext"> extended-insert</label></details>' +
          '<div class="wb-row"><button type="button" class="prim de-go">Start Export</button></div><div class="wb-resbar"><b>Export Progress</b></div><pre class="wb-plog">' + esc(de.log.join('\n')) + '</pre></div>';
        const q = s => pane.querySelector(s);
        q('.de-tipus').value = de.tipus; q('.de-rut').checked = de.rutines; q('.de-ev').checked = de.events; q('.de-tr').checked = de.triggers;
        pane.querySelector('input[name="desort"][value="' + de.sortida + '"]').checked = true; q('.de-path').value = de.path; q('.de-cs').checked = de.createSchema; q('.de-cs').disabled = de.sortida !== 'fitxer';
        q('.de-single').checked = de.single; q('.de-drop').checked = de.dropTable; q('.de-complete').checked = de.complete; q('.de-ext').checked = de.extended;
        pane.querySelectorAll('input[name="dedb"]').forEach(r => r.onchange = () => { de.db = r.value; de.taules = Object.keys(st.dbs[de.db].taules).sort(); pintaDE(); });
        pane.querySelectorAll('.de-t').forEach(c => c.onchange = () => { de.taules = [...pane.querySelectorAll('.de-t:checked')].map(x => x.value); });
        q('.de-all').onclick = () => { de.taules = Object.keys(db.taules).sort(); pintaDE(); }; q('.de-none').onclick = () => { de.taules = []; pintaDE(); };
        q('.de-tipus').onchange = e => { de.tipus = e.target.value; };
        q('.de-rut').onchange = e => { de.rutines = e.target.checked; }; q('.de-ev').onchange = e => { de.events = e.target.checked; }; q('.de-tr').onchange = e => { de.triggers = e.target.checked; };
        pane.querySelectorAll('input[name="desort"]').forEach(r => r.onchange = () => { de.sortida = r.value; de.path = r.value === 'carpeta' ? de.path.replace(/\.sql$/, '') : (/\.sql$/.test(de.path) ? de.path : de.path + '.sql'); pintaDE(); });
        q('.de-path').oninput = e => { de.path = e.target.value; };
        q('.de-cs').onchange = e => { de.createSchema = e.target.checked; };
        q('.de-single').onchange = e => { de.single = e.target.checked; }; q('.de-drop').onchange = e => { de.dropTable = e.target.checked; }; q('.de-complete').onchange = e => { de.complete = e.target.checked; }; q('.de-ext').onchange = e => { de.extended = e.target.checked; };
        q('.de-go').onclick = () => { if (bloc) return; const r = S.wbDataExport(st, Object.assign({}, de, { createSchema: de.sortida === 'fitxer' && de.createSchema })); de.log = (r.log || []).concat(r.err ? ['ERROR: ' + r.err] : []); pintaDE(); avisa(); };
      }
      /* --- Table Data Export Wizard --- */
      function pintaTW() {
        if (!wizard) { pane.innerHTML = '<div class="wb-tw"><h4>Table Data Export Wizard</h4><p>Per obrir l\'assistent, fes clic a una taula del panell <b>SCHEMAS</b> (a l\'esquerra) i tria <b>Table Data Export Wizard</b>, com faries amb el botó dret a Workbench.</p></div>'; return; }
        const db = st.dbs[wizard.db], T = db.taules[wizard.taula];
        if (!wizard.cols) Object.assign(wizard, { cols: T.cols.map(c => c.c), offset: '', limit: '', format: 'csv', path: '~/Documents/' + wizard.taula + '.csv', sep: ';', enclose: '"', eol: 'LF', capcalera: true });
        if (wizard.pas === 1) {
          pane.innerHTML = '<div class="wb-tw"><h4>Table Data Export · Select data for export</h4><p>Taula: <b>' + esc(wizard.db + '.' + wizard.taula) + '</b></p><fieldset><legend>Columns</legend>' + T.cols.map(c => '<label><input type="checkbox" class="tw-c" value="' + esc(c.c) + '"' + (wizard.cols.includes(c.c) ? ' checked' : '') + '> ' + esc(c.c) + '</label>').join('') + '</fieldset>' +
            '<div class="wb-row"><label>Row Offset <input class="tw-off" inputmode="numeric" size="6" value="' + esc(wizard.offset) + '"></label> <label>Count (LIMIT) <input class="tw-lim" inputmode="numeric" size="6" value="' + esc(wizard.limit) + '"></label></div><div class="wb-row"><button type="button" class="prim tw-next">Next ›</button></div></div>';
          pane.querySelectorAll('.tw-c').forEach(c => c.onchange = () => { wizard.cols = [...pane.querySelectorAll('.tw-c:checked')].map(x => x.value); });
          pane.querySelector('.tw-off').oninput = e => { wizard.offset = e.target.value; }; pane.querySelector('.tw-lim').oninput = e => { wizard.limit = e.target.value; };
          pane.querySelector('.tw-next').onclick = () => { if (!wizard.cols.length) return; wizard.pas = 2; pintaTW(); };
        } else if (wizard.pas === 2) {
          pane.innerHTML = '<div class="wb-tw"><h4>Table Data Export · Select output file location</h4><label class="wb-path">File Path <input class="tw-path" spellcheck="false" value="' + esc(wizard.path) + '"></label>' +
            '<fieldset><legend>Format</legend><label><input type="radio" name="twf" value="csv"' + (wizard.format === 'csv' ? ' checked' : '') + '> csv</label><label><input type="radio" name="twf" value="json"' + (wizard.format === 'json' ? ' checked' : '') + '> json</label></fieldset>' +
            '<fieldset class="tw-csv"' + (wizard.format === 'json' ? ' disabled' : '') + '><legend>Options</legend><label>Field Separator <select class="tw-sep"><option value=";">;</option><option value=",">,</option><option value="tab">tab</option><option value="|">|</option></select></label><label>Line Separator <select class="tw-eol"><option>LF</option><option>CR LF</option><option>CR</option></select></label><label>Enclose Strings in <select class="tw-enc"><option value=\'"\'>"</option><option value="\'">\'</option><option value="">(cap)</option></select></label><label><input type="checkbox" class="tw-cap"' + (wizard.capcalera ? ' checked' : '') + '> Header (noms de les columnes a la primera fila)</label></fieldset>' +
            '<div class="wb-row"><button type="button" class="tw-back">‹ Back</button> <button type="button" class="prim tw-next">Next ›</button></div></div>';
          const q = s => pane.querySelector(s);
          q('.tw-sep').value = wizard.sep; q('.tw-eol').value = wizard.eol === 'CRLF' ? 'CR LF' : wizard.eol; q('.tw-enc').value = wizard.enclose;
          q('.tw-path').oninput = e => { wizard.path = e.target.value; };
          pane.querySelectorAll('input[name="twf"]').forEach(r => r.onchange = () => { wizard.format = r.value; wizard.path = wizard.path.replace(/\.\w+$/, '.' + r.value); pintaTW(); });
          q('.tw-sep').onchange = e => { wizard.sep = e.target.value; }; q('.tw-eol').onchange = e => { wizard.eol = e.target.value.replace(' ', ''); }; q('.tw-enc').onchange = e => { wizard.enclose = e.target.value; }; q('.tw-cap').onchange = e => { wizard.capcalera = e.target.checked; };
          q('.tw-back').onclick = () => { wizard.pas = 1; pintaTW(); };
          q('.tw-next').onclick = () => { if (bloc) return; const r = S.wbTableExport(st, Object.assign({ db: wizard.db, taula: wizard.taula }, wizard)); wizard.pas = 3; wizard.r = r; pintaTW(); avisa(); };
        } else {
          const r = wizard.r || {};
          pane.innerHTML = '<div class="wb-tw"><h4>Table Data Export · Export Results</h4>' + (r.err ? '<p class="ko">✖ ' + esc(r.err) + '</p>' : '<p class="ok">✔ ' + esc(wizard.db + '.' + wizard.taula) + ' was exported into ' + esc(r.path) + ' (' + r.files + ' records).</p>') + '<div class="wb-row"><button type="button" class="tw-again">Torna a començar</button> <button type="button" class="tw-fin">Finish</button></div></div>';
          pane.querySelector('.tw-again').onclick = () => { wizard.pas = 1; pintaTW(); };
          pane.querySelector('.tw-fin').onclick = () => { wizard = null; pintaTW(); };
        }
      }
      /* --- connexió: Advanced › Others (OPT_LOCAL_INFILE=1) --- */
      function dialegConnexio() {
        if (bloc) return;
        const d = el('<div class="wb-dlg" role="dialog" aria-modal="true" aria-label="Manage Server Connections"><div class="wb-dlgbox"><h4>Manage Server Connections · Laboratori</h4>' +
          '<div class="wb-cfgtabs"><b>Parameters</b></div><label>Hostname <input value="' + S.SRV + '" readonly></label><label>Port <input value="3306" readonly size="6"></label><label>Username <select class="wb-cu">' + Object.keys(st.users).map(u => '<option' + (u === st.wb.usuari ? ' selected' : '') + '>' + esc(u) + '</option>') .join('') + '</select></label>' +
          '<div class="wb-cfgtabs"><b>Advanced</b></div><label class="wb-others">Others: <textarea class="wb-co" rows="3" spellcheck="false" placeholder="una opció per línia">' + esc(st.wb.others || '') + '</textarea></label>' +
          '<p class="xl-nota">Aquí s\'hi escriuen opcions de la connexió, una per línia (per exemple <code>OPT_LOCAL_INFILE=1</code>). En desar, Workbench es torna a connectar.</p><div class="wb-dlgb"><button type="button" class="wb-cancel">Cancel·la</button><button type="button" class="wb-save prim">Close &amp; reconnect</button></div></div></div>');
        p.querySelector('.wb').appendChild(d);
        d.querySelector('.wb-cancel').onclick = () => d.remove();
        d.querySelector('.wb-save').onclick = () => {
          st.wb.others = d.querySelector('.wb-co').value;
          st.wb.localInfile = /^\s*OPT_LOCAL_INFILE\s*=\s*1\s*$/im.test(st.wb.others);
          st.wb.usuari = d.querySelector('.wb-cu').value;
          if (S._ext && S._ext.tanca && st.wb.sessio) S._ext.tanca(st, st.wb.sessio);
          st.wb.sessio = null;
          S._.registra(st, { tipus: 'wbconnexio', localInfile: st.wb.localInfile, others: st.wb.others, usuari: st.wb.usuari });
          p.querySelector('.wb-con').textContent = st.wb.usuari + '@' + S.SRV + ':3306' + (st.wb.localInfile ? ' · OPT_LOCAL_INFILE=1' : '');
          d.remove(); sortides.push({ n: sortides.length + 1, t: new Date().toTimeString().slice(0, 8), ok: true, sql: 'Reconnect', msg: 'Connected to ' + S.SRV + ' as ' + st.wb.usuari + (st.wb.localInfile ? ' (OPT_LOCAL_INFILE=1)' : ''), dur: '0.010 sec' }); if (actual === 'sql') pintaLog(); avisa();
        };
        d.querySelector('.wb-co').focus();
      }
      /* --- Table Data Import Wizard --- */
      let imp = null;
      const fitxersClient = filtre => Object.keys(st.client.fs).filter(x => !x.endsWith('/.my.cnf') && (!filtre || filtre.test(x))).sort();
      function novaImp(x) { return Object.assign({ pas: 1, path: '', desti: 'existent', db: st.wb.db || 'cadena', taula: '', truncar: false, esborrar: false, encoding: 'utf-8', nullKw: true, mapa: null, tipus: null }, x || {}); }
      function pintaTI() {
        if (!imp) imp = novaImp();
        const q = s => pane.querySelector(s);
        const fx = fitxersClient(/\.(csv|tsv|txt|json)$/i);
        if (imp.pas === 1) {
          pane.innerHTML = '<div class="wb-tw"><h4>Table Data Import · Select File to Import</h4><p>Tria el fitxer CSV o JSON <b>del teu ordinador</b> (' + S.CLI + ') que vols importar.</p>' +
            '<label class="wb-path">File Path <input class="ti-path" list="ti-fx" spellcheck="false" value="' + esc(imp.path) + '" placeholder="~/Baixades/fitxer.csv"></label><datalist id="ti-fx">' + fx.map(f => '<option value="' + esc(f.replace(S.HOME, '~')) + '">').join('') + '</datalist>' +
            (fx.length ? '<div class="ti-fx">' + fx.map(f => '<button type="button" data-p="' + esc(f.replace(S.HOME, '~')) + '">📄 ' + esc(f.replace(S.HOME, '~')) + '</button>').join('') + '</div>' : '<p class="xl-nota">No hi ha cap fitxer CSV ni JSON al portàtil.</p>') +
            '<p class="wb-dmsg" role="status">' + esc(imp.msg || '') + '</p><div class="wb-row"><button type="button" class="prim ti-next">Next ›</button></div></div>';
          q('.ti-path').oninput = e => { imp.path = e.target.value; };
          pane.querySelectorAll('.ti-fx button').forEach(b => b.onclick = () => { imp.path = b.dataset.p; q('.ti-path').value = imp.path; });
          q('.ti-next').onclick = () => { if (!imp.path.trim()) return; const L = S.wbLlegeix(st, { path: imp.path.trim(), encoding: imp.encoding }); if (L.err) { imp.msg = L.err; pintaTI(); return; } imp.msg = ''; imp.pas = 2; pintaTI(); };
        } else if (imp.pas === 2) {
          const tdb = Object.keys((st.dbs[imp.db] || st.dbs.cadena).taules).filter(t => !/^__jt/.test(t)).sort();
          if (!imp.nomNova) imp.nomNova = imp.path.split('/').pop().replace(/\.\w+$/, '').replace(/\W+/g, '_');
          pane.innerHTML = '<div class="wb-tw"><h4>Table Data Import · Select Destination</h4><p>Fitxer: <code>' + esc(imp.path) + '</code></p>' +
            '<fieldset><legend><label><input type="radio" name="tid" value="existent"' + (imp.desti === 'existent' ? ' checked' : '') + '> Use existing table</label></legend><label>Esquema <select class="ti-db">' + dbs().map(d => '<option' + (d === imp.db ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></label> <label>Taula <select class="ti-t"><option value="">(tria)</option>' + tdb.map(t => '<option' + (t === imp.taula ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label><label><input type="checkbox" class="ti-trunc"' + (imp.truncar ? ' checked' : '') + '> Truncate table before import</label></fieldset>' +
            '<fieldset><legend><label><input type="radio" name="tid" value="nova"' + (imp.desti === 'nova' ? ' checked' : '') + '> Create new table</label></legend><label>Esquema <select class="ti-db2">' + dbs().map(d => '<option' + (d === imp.db ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></label> <label>Nom <input class="ti-nova" spellcheck="false" value="' + esc(imp.nomNova) + '"></label><label><input type="checkbox" class="ti-drop"' + (imp.esborrar ? ' checked' : '') + '> Drop table if exists</label></fieldset>' +
            '<p class="wb-dmsg" role="status">' + esc(imp.msg || '') + '</p><div class="wb-row"><button type="button" class="ti-back">‹ Back</button> <button type="button" class="prim ti-next">Next ›</button></div></div>';
          pane.querySelectorAll('input[name="tid"]').forEach(r => r.onchange = () => { imp.desti = r.value; });
          q('.ti-db').onchange = e => { imp.db = e.target.value; imp.taula = ''; pintaTI(); }; q('.ti-db2').onchange = e => { imp.db = e.target.value; };
          q('.ti-t').onchange = e => { imp.taula = e.target.value; imp.desti = 'existent'; pane.querySelector('input[name="tid"][value="existent"]').checked = true; };
          q('.ti-trunc').onchange = e => { imp.truncar = e.target.checked; }; q('.ti-nova').oninput = e => { imp.nomNova = e.target.value; }; q('.ti-drop').onchange = e => { imp.esborrar = e.target.checked; };
          q('.ti-back').onclick = () => { imp.pas = 1; imp.msg = ''; pintaTI(); };
          q('.ti-next').onclick = () => { if (imp.desti === 'existent' && !imp.taula) { imp.msg = 'Tria la taula de destinació.'; pintaTI(); return; } if (imp.desti === 'nova' && !/^\w+$/.test(imp.nomNova || '')) { imp.msg = 'Escriu un nom de taula vàlid (lletres, xifres i _).'; pintaTI(); return; } imp.msg = ''; imp.mapa = null; imp.tipus = null; imp.pas = 3; pintaTI(); };
        } else if (imp.pas === 3) {
          const L = S.wbLlegeix(st, { path: imp.path, encoding: imp.encoding });
          if (L.err) { pane.innerHTML = '<div class="wb-tw"><p class="ko">✖ ' + esc(L.err) + '</p><button type="button" class="ti-back">‹ Back</button></div>'; q('.ti-back').onclick = () => { imp.pas = 2; pintaTI(); }; return; }
          const T = imp.desti === 'existent' ? st.dbs[imp.db].taules[imp.taula] : null;
          if (!imp.mapa) imp.mapa = L.cols.map(c => T ? ((T.cols.find(x => x.c.toLowerCase() === c.toLowerCase()) || {}).c || null) : c);
          if (!imp.tipus) imp.tipus = L.cols.map((c, i) => S.imp.tipusWb(L.rows.map(r => r[i])));
          const TIPUS = ['int', 'double', 'text', 'json', 'datetime'];
          pane.innerHTML = '<div class="wb-tw"><h4>Table Data Import · Configure Import Settings</h4>' +
            '<div class="wb-row"><label>Encoding <select class="ti-enc"><option value="utf-8">utf-8</option><option value="latin1">latin1 (Windows-1252)</option></select></label></div>' +
            (L.json ? '<p class="xl-nota">Format detectat: JSON (llista d\'objectes).</p>' : '<p class="xl-nota">Format detectat: CSV · Field Separator <code>' + esc(L.sep === '\t' ? 'TAB' : L.sep) + '</code> · Line Separator <code>' + (/\r\n/.test(L.text || '') ? 'CR LF' : 'LF') + '</code> · Enclose Strings in <code>"</code></p>') +
            '<table class="ti-map"><thead><tr><th>Source Column</th><th>Dest Column</th>' + (T ? '' : '<th>Field Type</th>') + '</tr></thead><tbody>' + L.cols.map((c, i) => '<tr><td>' + esc(c) + '</td><td>' + (T ? '<select class="ti-m" data-i="' + i + '"><option value="">(no importar)</option>' + T.cols.map(x => '<option' + (imp.mapa[i] === x.c ? ' selected' : '') + '>' + esc(x.c) + '</option>').join('') + '</select>' : '<code>' + esc(c) + '</code>') + '</td>' + (T ? '' : '<td><select class="ti-ty" data-i="' + i + '">' + TIPUS.map(t => '<option' + (imp.tipus[i] === t ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></td>') + '</tr>').join('') + '</tbody></table>' +
            '<div class="wb-resbar"><b>Previsualització</b> (primeres files, tal com les llegeix l\'assistent)</div><div class="wb-grid"><table><thead><tr>' + L.cols.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' + L.rows.slice(0, 8).map(r => '<tr>' + L.cols.map((c, i) => '<td>' + (r[i] === null || r[i] === undefined ? '<i>NULL</i>' : esc(r[i])) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
            '<div class="wb-row"><button type="button" class="ti-back">‹ Back</button> <button type="button" class="prim ti-next">Next ›</button></div></div>';
          q('.ti-enc').value = imp.encoding; q('.ti-enc').onchange = e => { imp.encoding = e.target.value; pintaTI(); };
          pane.querySelectorAll('.ti-m').forEach(x => x.onchange = () => { imp.mapa[+x.dataset.i] = x.value || null; });
          pane.querySelectorAll('.ti-ty').forEach(x => x.onchange = () => { imp.tipus[+x.dataset.i] = x.value; });
          q('.ti-back').onclick = () => { imp.pas = 2; pintaTI(); };
          q('.ti-next').onclick = () => {
            if (bloc) return;
            const r = S.wbTableImport(st, { path: imp.path, encoding: imp.encoding, desti: imp.desti, db: imp.db, taula: imp.desti === 'nova' ? imp.nomNova : imp.taula, truncar: imp.truncar, esborrarSiExisteix: imp.esborrar, mapa: imp.desti === 'nova' ? null : imp.mapa, tipus: imp.desti === 'nova' ? imp.tipus : null });
            imp.r = r; imp.pas = 4; pintaTI(); pintaTree(); avisa();
          };
        } else {
          const r = imp.r || {};
          const errs = (r.errors || []);
          pane.innerHTML = '<div class="wb-tw"><h4>Table Data Import · Import Results</h4>' + (r.err ? '<p class="ko">✖ ' + esc(r.err) + '</p>' :
            '<p class="' + (errs.length ? 'ko' : 'ok') + '">' + (errs.length ? '⚠ ' : '✔ ') + 'File ' + esc(imp.path) + ' was imported. Table ' + esc(imp.db + '.' + r.taula) + ' has been used. <b>' + r.importades + ' records imported</b>' + (errs.length ? ' (de ' + r.total + ' files del fitxer)' : '') + '.</p>' +
            (errs.length ? '<details open><summary>' + errs.length + ' files no s\'han importat (Show Logs)</summary><pre class="wb-plog">' + esc(errs.slice(0, 40).map(e => 'Row import failed with error: ("' + e.msg + '") · fila ' + e.fila).join('\n')) + (errs.length > 40 ? '\n…' : '') + '</pre></details>' : '')) +
            '<div class="wb-row"><button type="button" class="ti-again">Torna a començar</button> <button type="button" class="ti-fin">Finish</button></div></div>';
          q('.ti-again').onclick = () => { imp = novaImp({ path: imp.path, db: imp.db }); pintaTI(); };
          q('.ti-fin').onclick = () => { imp = null; pintaTI(); };
        }
      }
      /* --- Server › Data Import/Restore --- */
      const di = { path: '', db: '', nova: '', log: [] };
      function pintaDI() {
        const fx = fitxersClient(/\.sql$/i);
        pane.innerHTML = '<div class="wb-de"><h4>Data Import</h4><fieldset><legend>Import Options</legend><label><input type="radio" disabled> Import from Dump Project Folder</label><label><input type="radio" checked> Import from Self-Contained File</label><label class="wb-path">Fitxer <input class="di-path" list="di-fx" spellcheck="false" value="' + esc(di.path) + '" placeholder="~/copies/fitxer.sql"></label><datalist id="di-fx">' + fx.map(f => '<option value="' + esc(f.replace(S.HOME, '~')) + '">').join('') + '</datalist>' +
          '<label>Default Target Schema <select class="di-db"><option value="">(el que digui el fitxer)</option>' + dbs().map(d => '<option' + (d === di.db ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></label> <label>o New… <input class="di-nova" size="14" spellcheck="false" value="' + esc(di.nova) + '" placeholder="nom de l\'esquema nou"></label></fieldset>' +
          '<p class="xl-nota">Si el fitxer porta <code>CREATE DATABASE</code> i <code>USE</code> (opció <i>Include Create Schema</i>), l\'esquema de destinació no té cap efecte: mana el fitxer.</p><div class="wb-row"><button type="button" class="prim di-go">Start Import</button></div><div class="wb-resbar"><b>Import Progress</b></div><pre class="wb-plog">' + esc(di.log.join('\n')) + '</pre></div>';
        const q = s => pane.querySelector(s);
        q('.di-path').oninput = e => { di.path = e.target.value; }; q('.di-db').onchange = e => { di.db = e.target.value; }; q('.di-nova').oninput = e => { di.nova = e.target.value; };
        q('.di-go').onclick = () => {
          if (bloc || !di.path.trim()) return;
          const ara = new Date().toTimeString().slice(0, 8);
          const r = S.wbScript(st, { path: di.path.trim(), db: di.nova.trim() ? null : di.db || null, novaDb: di.nova.trim() || null, tipus: 'restore' });
          di.log = [ara + ' Restoring ' + di.path.trim(), ara + ' Running: mysql.exe --defaults-file="…" --host=' + S.SRV + ' --user=' + st.wb.usuari + ' --port=3306 --default-character-set=utf8 --comments' + (di.nova.trim() || di.db ? ' --database=' + (di.nova.trim() || di.db) : '') + ' < "' + di.path.trim() + '"'];
          if (r.err) di.log.push('ERROR: ' + r.err, ara + ' Operation failed with exitcode 1');
          else di.log.push(ara + ' Import of ' + di.path.trim() + ' has finished' + (r.n ? ' (' + r.n.taules + ' taules, ' + r.n.files + ' files' + (r.db ? ', esquema ' + r.db : '') + ')' : ''));
          pintaDI(); pintaTree(); avisa();
        };
      }
      /* --- File › Run SQL Script --- */
      const rs = { path: '', db: '', log: [] };
      function pintaRS() {
        const fx = fitxersClient(/\.sql$/i);
        pane.innerHTML = '<div class="wb-de"><h4>Run SQL Script</h4><label class="wb-path">SQL script file <input class="rs-path" list="rs-fx" spellcheck="false" value="' + esc(rs.path) + '" placeholder="~/Baixades/script.sql"></label><datalist id="rs-fx">' + fx.map(f => '<option value="' + esc(f.replace(S.HOME, '~')) + '">').join('') + '</datalist>' +
          '<div class="wb-row"><label>Default Schema Name <select class="rs-db"><option value="">(cap)</option>' + dbs().map(d => '<option' + (d === rs.db ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></label> <label>Default Character Set <select disabled><option>utf8</option></select></label></div>' +
          '<div class="wb-row"><button type="button" class="prim rs-go">Run</button></div><div class="wb-resbar"><b>Output</b></div><pre class="wb-plog">' + esc(rs.log.join('\n')) + '</pre></div>';
        const q = s => pane.querySelector(s);
        q('.rs-path').oninput = e => { rs.path = e.target.value; }; q('.rs-db').onchange = e => { rs.db = e.target.value; };
        q('.rs-go').onclick = () => {
          if (bloc || !rs.path.trim()) return;
          const r = S.wbScript(st, { path: rs.path.trim(), db: rs.db || null, tipus: 'script' });
          rs.log = ['Preparing...', 'Executing ' + rs.path.trim() + '...'];
          if (r.err) rs.log.push(r.err, 'Operation failed with exitcode 1'); else rs.log.push('Finished executing script' + (r.n ? ' (' + ((r.n.altres || 0) + r.n.taules + (r.n.files ? 1 : 0)) + ' sentències)' : ''), 'Operation completed successfully');
          pintaRS(); pintaTree(); avisa();
        };
      }
      function bloquejaPane() { pane.querySelectorAll('button,input,select,textarea').forEach(x => { x.disabled = true; }); }
      pintaTree();
      obre(op.wbInici && op.wb.includes(op.wbInici) ? op.wbInici : op.wb[0]);
      return { bloqueja() { bloc = true; bloquejaPane(); p.querySelectorAll('.wb-nav button, .wb-cfg').forEach(x => { x.disabled = true; }); }, refresca: () => { pintaTree(); }, obre, executa: (text) => { obre('sql'); pane.querySelector('.wb-ed').value = sqlText = text; executaSql(); }, de, setWizard: w => { wizard = Object.assign({ pas: 1 }, w); obre('tablewizard'); }, wizard: () => wizard, res: () => res,
        importa: cfg => { const r = S.wbTableImport(st, cfg); imp = novaImp(Object.assign({}, cfg, { pas: 4, r, nomNova: cfg.taula })); obre('tableimport'); pintaTree(); return r; },
        connexio: others => { st.wb.others = others; st.wb.localInfile = /^\s*OPT_LOCAL_INFILE\s*=\s*1\s*$/im.test(others); st.wb.sessio = null; S._.registra(st, { tipus: 'wbconnexio', localInfile: st.wb.localInfile, others, usuari: st.wb.usuari }); p.querySelector('.wb-con').textContent = st.wb.usuari + '@' + S.SRV + ':3306' + (st.wb.localInfile ? ' · OPT_LOCAL_INFILE=1' : ''); },
        restaura: cfg => { const r = S.wbScript(st, cfg); pintaTree(); return r; } };
    })();

    /* ---------------- explorador de fitxers ---------------- */
    const fitxers = (function () {
      if (!P.fitxers) return { refresca() {} };
      const p = P.fitxers;
      let sel = null, mode = 'text', inv = false;
      p.innerHTML = '<div class="fx"><div class="fx-maqs"><section><h5>💻 El teu ordinador · ' + S.CLI + '</h5><ul class="fx-l" data-m="client"></ul></section><section><h5>🗄 Servidor MySQL · ' + S.SRV + '</h5><p class="fx-n">Només hi pots mirar: és el disc del servidor, no el teu.</p><ul class="fx-l" data-m="server"></ul></section></div>' +
        '<div class="fx-view" hidden><div class="fx-tool"><b class="fx-nom"></b><span class="fx-info"></span><span class="xl-esp"></span><label>Obre amb <select class="fx-mode"><option value="text">Editor de text (UTF-8)</option><option value="latin1">Editor de text (ISO-8859-1)</option><option value="excel">Full de càlcul en català (doble clic)</option><option value="excel8">Full de càlcul en català (Dades › Des de text/CSV, UTF-8)</option></select></label><label><input type="checkbox" class="fx-inv"> Caràcters invisibles</label></div><div class="fx-cont"></div></div></div>';
      const refresca = () => {
        const fsC = st.client.fs, fsS = st.server.fs;
        const item = (m, path, f) => '<li><button type="button" data-m="' + m + '" data-p="' + esc(path) + '"' + (sel && sel.m === m && sel.p === path ? ' class="on"' : '') + '>' + (f.gz ? '🗜' : /\.(csv|tsv|txt)$/.test(path) ? '📄' : /\.sql$/.test(path) ? '📜' : /\.json$/.test(path) ? '🧾' : '📄') + ' <span>' + esc(path.replace(S.HOME, '~')) + '</span><small>' + S.midaFitxer(f).toLocaleString('ca') + ' B</small></button></li>';
        const lc = Object.keys(fsC).filter(x => !x.endsWith('/.my.cnf')).sort(), ls = Object.keys(fsS).sort();
        p.querySelector('[data-m="client"]').innerHTML = lc.length ? lc.map(x => item('client', x, fsC[x])).join('') : '<li class="fx-buit">' + (S.imp ? 'Cap fitxer.' : 'Encara no hi ha cap fitxer exportat.') + '</li>';
        p.querySelector('[data-m="server"]').innerHTML = '<li class="fx-dir">📁 ' + esc(st.server.secure || '(secure_file_priv: ' + (st.server.secure === null ? 'NULL' : 'buit') + ')') + '</li>' + (ls.length ? ls.map(x => item('server', x, fsS[x])).join('') : '<li class="fx-buit">Cap fitxer.</li>');
        p.querySelectorAll('.fx-l button').forEach(b => b.onclick = () => { sel = { m: b.dataset.m, p: b.dataset.p }; mode = 'text'; refresca(); });
        mostraSel();
      };
      function mostraSel() {
        const v = p.querySelector('.fx-view');
        const f = sel && (sel.m === 'client' ? st.client.fs[sel.p] : st.server.fs[sel.p]);
        if (!f) { v.hidden = true; return; }
        v.hidden = false;
        p.querySelector('.fx-nom').textContent = sel.p.replace(S.HOME, '~');
        p.querySelector('.fx-info').textContent = ' · ' + S.midaFitxer(f).toLocaleString('ca') + ' bytes · ' + (f.gz ? 'gzip' : f.enc === 'latin1' ? 'ISO-8859-1' : f.enc === 'utf8bom' ? 'UTF-8 amb BOM' : 'UTF-8') + ' · propietari ' + f.owner;
        const ms = p.querySelector('.fx-mode'); ms.value = mode; ms.onchange = () => { mode = ms.value; mostraSel(); };
        const ic = p.querySelector('.fx-inv'); ic.checked = inv; ic.onchange = () => { inv = ic.checked; mostraSel(); };
        const c = p.querySelector('.fx-cont');
        if (f.gz) { c.innerHTML = '<p class="fx-n">Fitxer comprimit amb gzip (' + S.midaFitxer(f).toLocaleString('ca') + ' bytes; descomprimit en faria ' + new TextEncoder().encode(f.text).length.toLocaleString('ca') + '). Per llegir-lo: <code>zcat ' + esc(sel.p.replace(S.HOME, '~')) + ' | head -n 30</code></p>'; return; }
        let text = (f.enc === 'utf8bom' ? '\ufeff' : '') + f.text;
        if (mode === 'text' && f.enc === 'latin1') text = S.mojibakeLatin1(text);
        if (mode === 'latin1' && f.enc !== 'latin1') text = utf8ComCp1252(text);
        if (mode === 'excel' || mode === 'excel8') { c.innerHTML = vistaExcel(f, mode === 'excel8'); return; }
        const MAX = 60000; const tall = text.length > MAX;
        c.innerHTML = '<pre class="fx-pre">' + (inv ? visibles(text.slice(0, MAX)) : esc(text.slice(0, MAX))) + '</pre>' + (tall ? '<p class="fx-n">… (fitxer retallat a la vista)</p>' : '');
      }
      function vistaExcel(f, importat) {
        // Excel en català: separador de llista ';', coma decimal; amb doble clic, un CSV en UTF-8 sense BOM es llegeix com a Windows-1252
        let text = f.enc === 'utf8' && !importat ? utf8ComCp1252(f.text) : f.text;
        const files = parseCsv(text, ';').slice(0, 200);
        const n = Math.max(1, ...files.map(r => r.length));
        const cel = v => { if (/^-?\d+(,\d+)?$/.test(v)) return '<td class="n">' + esc(v) + '</td>'; let m; if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return '<td class="n">' + m[3] + '/' + m[2] + '/' + m[1] + '</td>'; if (/^-?\d+\.\d+$/.test(v)) return '<td class="txt" title="Excel no ho reconeix com a número: amb la configuració catalana el punt no és el separador decimal">' + esc(v) + ' ⚠</td>'; return '<td>' + esc(v) + '</td>'; };
        return '<p class="fx-n">Simulació aproximada de com obriria aquest fitxer un full de càlcul configurat en català (separador <code>;</code>, coma decimal' + (f.enc === 'utf8' && !importat ? ', i com que és UTF-8 <b>sense BOM</b> i l\'obres amb doble clic, el llegeix com a Windows-1252' : importat ? ', important-lo amb la codificació UTF-8' : '') + ').</p><div class="fx-xl"><table><thead><tr><th></th>' + Array.from({ length: n }, (x, i) => '<th>' + String.fromCharCode(65 + i % 26) + '</th>').join('') + '</tr></thead><tbody>' + files.map((r, i) => '<tr><th>' + (i + 1) + '</th>' + Array.from({ length: n }, (x, j) => r[j] === undefined ? '<td></td>' : cel(r[j])).join('') + '</tr>').join('') + '</tbody></table></div>';
      }
      return { refresca, obre: (m, path) => { sel = { m, p: path }; refresca(); mostra('fitxers'); } };
    })();

    mostra(op.inici && op.eines.includes(op.inici) ? op.inici : op.eines[0]);
    return {
      estat: st, term, wb, fitxers, mostra,
      bloqueja() { term.bloqueja(); wb.bloqueja(); L.classList.add('bloc'); },
      refresca() { fitxers.refresca(); if (wb.refresca) wb.refresca(); const li = L.querySelector('.xl-li'); if (li) li.textContent = st.server.localInfile ? 'ON' : 'OFF'; }
    };
  }

  self.ExportLab = { munta };
})();
