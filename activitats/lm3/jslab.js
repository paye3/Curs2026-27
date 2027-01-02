/* Laboratori de JavaScript per a les activitats de Llenguatge de marques.
 * L'alumne veu l'HTML i el CSS de la pàgina (només lectura) i escriu el JavaScript de js/script.js.
 *   ▶ Executa: carrega la pàgina en un iframe aïllat (sandbox sense allow-same-origin), amb alert i prompt de veritat,
 *              i copia a la consola del laboratori el que fa l'script (console.log, alert, prompt i errors amb la línia).
 *   Comprova:  executa el codi de l'alumne i la solució en un Web Worker, amb les mateixes respostes als prompt,
 *              i compara el que mostren (alert i console.log). El worker s'atura si el codi no acaba (2 s).
 * Ús: passos amb { tipus: 'custom', crea: JSLAB({ html, css, inici, solucio, proves, cal }) }
 *   proves: [[resposta1, resposta2, …], …]   (una llista de respostes als prompt per a cada prova; [] si no n'hi ha)
 *   cal:    [{ re, msg, brut, n, max }]      (expressions que el codi ha de complir; brut: sobre el codi amb comentaris i textos; n: mínim de vegades; max: màxim)
 *   no:     [{ re, msg, brut }]              (expressions que el codi no pot tenir)
 *   docWrite: true                          (permet document.write, avisant a la consola que és una mala pràctica)
 *   avui:   [any, mes, dia, hora, minut]     (data simulada: new Date() i Date.now() tornen aquest moment; mes de 1 a 12)
 *           una prova també pot ser { e: [respostes], avui: [...] } per provar amb una altra data
 *   crides: [[nom, [arguments], veure?], …]  (crida directament les funcions de l'alumne i compara el que retornen i mostren;
 *                                             amb veure, comprova també com queden els arguments després de la crida) */
(function () {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- ressaltat ---------- */
  const KW = new Set('const let var if else switch case default break return function for while do new typeof true false null undefined NaN Infinity of in'.split(' '));
  function hlJs(code) {
    const re = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|`(?:[^`\\]|\\.)*`?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|([\s\S])/g;
    let out = '', m;
    while ((m = re.exec(code))) {
      if (m[1]) out += '<span class="c">' + esc(m[1]) + '</span>';
      else if (m[2]) out += '<span class="s">' + esc(m[2]) + '</span>';
      else if (m[3]) out += '<span class="n">' + m[3] + '</span>';
      else if (m[4]) out += KW.has(m[4]) ? '<span class="k">' + m[4] + '</span>' : '<span class="f">' + esc(m[4]) + '</span>';
      else if (m[5]) out += KW.has(m[5]) ? '<span class="k">' + m[5] + '</span>' : esc(m[5]);
      else out += esc(m[6]);
    }
    return out;
  }
  function hlCss(code) {
    return code.replace(/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|([^{}]+)(?=\{)|([\w-]+)(?=\s*:)|(#[0-9a-fA-F]{3,8}\b|-?\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|fr)?)|([\s\S])/g,
      (m, c, s, sel, prop, num, x) => c ? '<span class="c">' + esc(c) + '</span>' : s ? '<span class="s">' + esc(s) + '</span>' : sel ? '<span class="k">' + esc(sel) + '</span>' :
        prop ? '<span class="f">' + esc(prop) + '</span>' : num ? '<span class="n">' + esc(num) + '</span>' : esc(x));
  }
  function hlHtml(code) {
    const tag = x => x.replace(/^(<\/?)([\w!-]+)([\s\S]*?)(\/?>)$/, (q, a, n, at, z) => esc(a) + '<span class="k">' + esc(n) + '</span>' +
      at.replace(/([\w-]+)(=)("[^"]*"|'[^']*')|([^]+?)/g, (r, an, eq, v, o) => an ? '<span class="f">' + esc(an) + '</span>' + eq + '<span class="s">' + esc(v) + '</span>' : esc(o)) + esc(z));
    let out = '', m; const re = /(<!--[\s\S]*?-->)|(<\/?[A-Za-z!][^>]*>)|([^<]+|<)/g;
    while ((m = re.exec(code))) out += m[1] ? '<span class="c">' + esc(m[1]) + '</span>' : m[2] ? tag(m[2]) : esc(m[3]);
    return out;
  }

  /* ---------- codi sense comentaris i amb els textos buidats (per a les comprovacions de cal i no) ---------- */
  function senseComentaris(code) {
    return code.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, (m, s) => !s ? ' ' : s[0] !== '`' ? s[0] + s[0]
      : '`' + (s.match(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g) || []).join('') + '`');   // de les plantilles es conserven les expressions ${…}
  }

  /* ---------- protecció contra bucles infinits a ▶ Executa (a la vista no es pot aturar un script) ---------- */
  // Afegeix un comptador a l'inici del cos de cada for, while i do { }: no canvia els números de línia.
  function protegeix(code) {
    const G = 'if(++__jlVoltes>10000000){throw new Error("Bucle infinit: s\'ha aturat després de 10 milions de voltes")}';
    let out = '', i = 0; const n = code.length;
    const salta = j => {   // si a la posició j comença un comentari o un text, torna on acaba
      const c = code[j], d = code[j + 1];
      if (c === '/' && d === '/') { const k = code.indexOf('\n', j); return k < 0 ? n : k; }
      if (c === '/' && d === '*') { const k = code.indexOf('*/', j + 2); return k < 0 ? n : k + 2; }
      if (c === '"' || c === "'" || c === '`') { let k = j + 1; while (k < n && code[k] !== c && !(c !== '`' && code[k] === '\n')) k += code[k] === '\\' ? 2 : 1; return k + 1; }
      return -1;
    };
    while (i < n) {
      const s = salta(i);
      if (s > i) { out += code.slice(i, s); i = s; continue; }
      const m = /^(for|while)\s*\(/.exec(code.slice(i, i + 12)), dm = /^do\s*\{/.exec(code.slice(i, i + 12));
      const abans = i ? code[i - 1] : ' ';
      if ((m || dm) && !/[\w$.]/.test(abans)) {
        if (dm) { out += dm[0] + G; i += dm[0].length; continue; }
        let j = i + m[0].length, prof = 1;
        while (j < n && prof) { const s2 = salta(j); if (s2 > j) { j = s2; continue; } if (code[j] === '(') prof++; else if (code[j] === ')') prof--; j++; }
        let k = j; while (k < n && /\s/.test(code[k])) k++;
        if (code[k] === '{') { out += code.slice(i, k + 1) + G; i = k + 1; continue; }
        out += code.slice(i, j); i = j; continue;
      }
      out += code[i]; i++;
    }
    return 'let __jlVoltes=0;' + out;
  }

  /* ---------- format dels valors com la consola del navegador: (3) ['Aina', 'Biel', 'Carla'] ---------- */
  // Es fa servir tal qual (amb toString) dins el worker i dins la pàgina de ▶ Executa.
  function fmtValor(v, top, prof) {
    prof = prof || 0;
    if (typeof v === 'string') return top ? v : (v.indexOf("'") >= 0 && v.indexOf('"') < 0 ? '"' + v + '"' : "'" + v.replace(/'/g, "\\'") + "'");
    if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
    if (typeof v === 'bigint') return v + 'n';
    if (typeof v === 'function') return 'ƒ ' + (v.name || 'anonymous') + '()';
    if (v === null || typeof v !== 'object') return String(v);
    if (v instanceof Date) return String(v);
    if (prof > 4) return Array.isArray(v) ? 'Array(' + v.length + ')' : '{…}';
    if (Array.isArray(v)) {
      const parts = []; let buits = 0;
      const posa = () => { if (buits) { parts.push(buits === 1 ? 'empty' : 'empty × ' + buits); buits = 0; } };
      for (let i = 0; i < v.length && parts.length < 100; i++) { if (!(i in v)) { buits++; continue; } posa(); parts.push(fmtValor(v[i], false, prof + 1)); }
      posa();
      if (v.length > 100 && parts.length >= 100) parts.push('…');
      return (top && v.length ? '(' + v.length + ') ' : '') + '[' + parts.join(', ') + ']';
    }
    try { return '{' + Object.keys(v).map(k => k + ': ' + fmtValor(v[k], false, prof + 1)).join(', ') + '}'; } catch (e) { return String(v); }
  }

  /* ---------- execució per comprovar: Web Worker amb alert, prompt i console simulats ---------- */
  const WORKER = `
${fmtValor.toString()}
const fmt = v => fmtValor(v, true);
self.onmessage = e => {
  const { codi, entrades, crides, avui } = e.data, ev = []; let k = 0;
  const AV = avui ? new Date(avui[0], avui[1] - 1, avui[2], avui[3] || 0, avui[4] || 0).getTime() : null;
  const D = AV === null ? Date : class extends Date { constructor(...a) { if (a.length === 0) { super(AV); } else { super(...a); } } static now() { return AV; } };
  const push = x => { if (ev.length < 300) ev.push(x); };
  const alert = (...a) => { push({ t: 'alert', v: a.length ? String(a[0]) : '' }); };
  const prompt = (m, d) => { const r = k < entrades.length ? entrades[k] : null; k++; push({ t: 'prompt', v: m === undefined ? '' : String(m), r }); return r; };
  const confirm = m => { push({ t: 'alert', v: String(m) }); return true; };
  const escriuDoc = (...a) => push({ t: 'doc', v: a.map(String).join('') });
  const document = { write: escriuDoc, writeln: escriuDoc };
  const log = t => (...a) => push({ t: 'log', v: a.map(fmt).join(' '), n: t });
  const console = { log: log('log'), info: log('info'), warn: log('warn'), error: log('error'), debug: log('debug'), table: log('table') };
  const noms = crides ? [...new Set(crides.map(c => c[0]))] : [];
  const sufix = noms.length ? '\\n;return {' + noms.map(n => JSON.stringify(n) + ': (typeof ' + n + ' === "function" ? ' + n + ' : undefined)').join(', ') + '};' : '';
  try {
    const f = new Function('console', 'alert', 'prompt', 'confirm', 'Date', 'document', '"use strict";\\n' + codi + sufix);
    const fs = f(console, alert, prompt, confirm, D, document) || {};
    const rets = [];
    if (crides) {
      const n0 = ev.length;
      for (const [nom, args, veure] of crides) {
        const fn = fs[nom], desc = nom + '(' + args.map(a => fmtValor(a, false)).join(', ') + ')';
        if (typeof fn !== 'function') { rets.push({ nom, desc, falta: true }); continue; }
        const copia = structuredClone(args), ini = ev.length;
        try {
          const r = fn(...copia);
          rets.push({ nom, desc, v: fmtValor(r, false), sortida: ev.slice(ini).filter(x => x.t === 'alert' || x.t === 'log' || x.t === 'doc').map(x => (x.t === 'alert' ? 'alert → ' : x.t === 'doc' ? 'document.write → ' : 'console.log → ') + x.v), desp: veure ? copia.map(a => fmtValor(a, false)).join(', ') : null });
        } catch (err) { rets.push({ nom, desc, err: (err && err.name || 'Error') + ': ' + (err && err.message || err) }); }
      }
      ev.length = n0;
    }
    postMessage({ ev, rets });
  } catch (err) {
    const m = String(err && err.stack || '').match(/<anonymous>:(\\d+):(\\d+)/);
    postMessage({ ev, err: { nom: err && err.name || 'Error', msg: err && err.message || String(err), linia: m ? +m[1] - 3 : null } });
  }
};`;
  let URL_W = null;
  function executa(codi, entrades, crides, avui) {
    return new Promise(res => {
      if (!URL_W) URL_W = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
      const w = new Worker(URL_W);
      const t = setTimeout(() => { w.terminate(); res({ ev: [], temps: true }); }, 2000);
      w.onmessage = e => { clearTimeout(t); w.terminate(); res(e.data); };
      w.onerror = e => { clearTimeout(t); w.terminate(); e.preventDefault(); res({ ev: [], err: { nom: 'Error', msg: e.message || 'Error', linia: null } }); };
      w.postMessage({ codi, entrades, crides: crides || null, avui: avui || null });
    });
  }
  self.JSLAB_EXECUTA = executa;

  /* ---------- text de cada esdeveniment ---------- */
  const sortida = ev => ev.filter(x => x.t === 'alert' || x.t === 'log' || x.t === 'doc');
  const NOM_T = { alert: 'alert', log: 'console.log', doc: 'document.write' };
  const linia = x => NOM_T[x.t] + ' → ' + x.v;
  const lliste = v => v.map(x => x === null ? 'Cancel·la' : '«' + x + '»').join(', ');
  const dos = n => (n < 10 ? '0' : '') + n;
  const textAvui = a => dos(a[2]) + '/' + dos(a[1]) + '/' + a[0] + (a.length > 3 ? ' a les ' + dos(a[3] || 0) + ':' + dos(a[4] || 0) : '');

  /* ---------- muntatge ---------- */
  function JSLAB(o) {
    return (el, H, ctx) => {
      const clau = 'jslab:' + (H.usuari || 'anonim') + ':' + ctx.a.id + ':' + ctx.n;
      let desat = null; try { desat = localStorage.getItem(clau); } catch (e) { /* res */ }
      const uid = 'jl' + Math.random().toString(36).slice(2, 8);
      el.innerHTML = '<div class="jl">' +
        '<div class="jl-ed-col"><div class="jl-tabs" role="tablist">' +
          '<button type="button" role="tab" data-f="html" aria-selected="false">🔒 index.html</button>' +
          '<button type="button" role="tab" data-f="css" aria-selected="false">🔒 css/estils.css</button>' +
          '<button type="button" role="tab" data-f="js" aria-selected="true">✏️ js/script.js</button></div>' +
          '<div class="jl-pane" data-p="html" hidden><div class="jl-ro"><pre class="jl-gut" aria-hidden="true"></pre><pre class="jl-code"></pre></div><p class="jl-nota">Aquest fitxer no es pot modificar.</p></div>' +
          '<div class="jl-pane" data-p="css" hidden><div class="jl-ro"><pre class="jl-gut" aria-hidden="true"></pre><pre class="jl-code"></pre></div><p class="jl-nota">Aquest fitxer no es pot modificar.</p></div>' +
          '<div class="jl-pane" data-p="js"><div class="jl-ed"><pre class="jl-gut" aria-hidden="true"></pre><div class="jl-area"><pre class="jl-hl" aria-hidden="true"></pre>' +
            '<textarea id="' + uid + '" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Codi de js/script.js"></textarea></div></div></div>' +
          '<div class="jl-bar"><button type="button" class="btn pri" data-a="run">▶ Executa</button><button type="button" class="btn" data-a="reset">↺ Torna a començar</button>' +
          '<span class="jl-estat" aria-live="polite"></span></div>' + (o.avui ? '<p class="jl-avui">🕒 En aquest laboratori, <code>new Date()</code> sempre és el ' + esc(textAvui(o.avui)) + ', perquè els resultats es puguin comprovar.</p>' : '') + '</div>' +
        '<div class="jl-out-col"><div class="jl-h">Vista de la pàgina</div><iframe class="jl-view" title="Vista de la pàgina" sandbox="allow-scripts allow-modals"></iframe>' +
          '<div class="jl-h">Consola <button type="button" class="jl-net" data-a="net">Neteja</button></div><div class="jl-con" role="log" aria-live="polite"><div class="jl-buida">Prem ▶ Executa per provar el teu codi.</div></div></div>' +
        '</div>';
      const $ = s => el.querySelector(s);
      const ta = $('textarea'), hl = $('.jl-hl'), gutJs = $('[data-p=js] .jl-gut'), con = $('.jl-con'), view = $('.jl-view'), estat = $('.jl-estat');
      const posa = (pane, code, fn) => { el.querySelector('[data-p=' + pane + '] .jl-code').innerHTML = fn(code) + '\n'; el.querySelector('[data-p=' + pane + '] .jl-gut').textContent = code.split('\n').map((x, i) => i + 1).join('\n'); };
      posa('html', o.html, hlHtml); posa('css', o.css, hlCss);
      el.querySelectorAll('[role=tab]').forEach(b => b.onclick = () => {
        el.querySelectorAll('[role=tab]').forEach(x => x.setAttribute('aria-selected', x === b ? 'true' : 'false'));
        el.querySelectorAll('.jl-pane').forEach(p => { p.hidden = p.dataset.p !== b.dataset.f; });
        if (b.dataset.f === 'js') ta.focus();
      });
      let bloquejat = false;
      function pinta() {
        hl.innerHTML = hlJs(ta.value) + '\n';
        const n = ta.value.split('\n').length;
        gutJs.textContent = Array.from({ length: n }, (x, i) => i + 1).join('\n');
      }
      let tDesa = null;
      function desa() { if (bloquejat) return; clearTimeout(tDesa); tDesa = setTimeout(() => { try { localStorage.setItem(clau, ta.value); } catch (e) { /* res */ } }, 300); }
      ta.value = desat !== null && desat !== '' ? desat : o.inici;
      pinta();
      ta.addEventListener('input', () => { pinta(); desa(); });
      ta.addEventListener('scroll', () => { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; gutJs.scrollTop = ta.scrollTop; });
      ta.addEventListener('keydown', e => {
        if (ta.readOnly) return;
        const s = ta.selectionStart, f = ta.selectionEnd, v = ta.value;
        if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault(); ta.setRangeText('  ', s, f, 'end'); pinta(); desa();
        } else if (e.key === 'Enter' && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          const ini = v.lastIndexOf('\n', s - 1) + 1, sag = (v.slice(ini, s).match(/^[ \t]*/) || [''])[0];
          const obre = /[{(\[]\s*$/.test(v.slice(ini, s)), extra = obre ? '  ' : '';
          e.preventDefault();
          if (obre && /^\s*[}\])]/.test(v.slice(f))) { ta.setRangeText('\n' + sag + extra + '\n' + sag, s, f, 'start'); ta.selectionStart = ta.selectionEnd = s + 1 + sag.length + extra.length; }
          else ta.setRangeText('\n' + sag + extra, s, f, 'end');
          pinta(); desa();
        } else if (e.key === '}' && s === f && /^[ \t]+$/.test(v.slice(v.lastIndexOf('\n', s - 1) + 1, s))) {
          const ini = v.lastIndexOf('\n', s - 1) + 1, sag = v.slice(ini, s);
          if (sag.length >= 2) { e.preventDefault(); ta.setRangeText(sag.slice(2) + '}', ini, s, 'end'); pinta(); desa(); }
        }
      });

      /* ---- consola ---- */
      const netejaCon = () => { con.innerHTML = ''; };
      function escriu(cls, html) { const b = con.querySelector('.jl-buida'); if (b) b.remove(); const d = document.createElement('div'); d.className = 'jl-l ' + cls; d.innerHTML = html; con.appendChild(d); con.scrollTop = con.scrollHeight; }
      $('[data-a=net]').onclick = netejaCon;

      /* ---- ▶ Executa: la pàgina de veritat en un iframe aïllat ---- */
      let run = 0, avisDoc = false;
      window.addEventListener('message', e => {
        if (e.source !== view.contentWindow || !e.data || e.data.jl !== uid + ':' + run) return;
        const d = e.data;
        if (d.t === 'log') escriu('log' + (d.n === 'error' ? ' err' : d.n === 'warn' ? ' warn' : ''), esc(d.v));
        else if (d.t === 'alert') escriu('alert', '<b>alert</b> ' + esc(d.v));
        else if (d.t === 'prompt') escriu('prompt', '<b>prompt</b> ' + esc(d.v) + ' <span class="jl-r">→ ' + (d.r === null ? 'Cancel·la (null)' : '«' + esc(d.r) + '»') + '</span>');
        else if (d.t === 'err') escriu('err', 'Uncaught ' + esc(d.msg) + (d.linia > 0 ? ' <span class="jl-r">(js/script.js, línia ' + d.linia + ')</span>' : ''));
        else if (d.t === 'doc') {
          if (!avisDoc) { avisDoc = true; escriu('warn', '⚠ document.write és una mala pràctica: atura la càrrega de la pàgina, l\'esborra sencera si s\'executa quan ja s\'ha carregat i no funciona amb scripts defer o async. Fes servir console.log o alert (i, més endavant, el DOM).'); }
          escriu('dw', '<b>document.write</b> ' + esc(d.v));
        }
        else if (d.t === 'fi') escriu('fi', 'Fi de l\'script');
      });
      function prelude(id) {
        const av = o.avui ? 'var R=Date,AV=new R(' + [o.avui[0], o.avui[1] - 1, o.avui[2], o.avui[3] || 0, o.avui[4] || 0].join(',') + ').getTime();window.Date=class extends R{constructor(...a){if(a.length===0){super(AV)}else{super(...a)}}static now(){return AV}};' : '';
        return '<script>(function(){' + av + 'var P=function(o){o.jl=' + JSON.stringify(id) + ';try{parent.postMessage(o,"*")}catch(e){}};' +
          fmtValor.toString().replace(/\n\s*/g, ' ').replace(/<\/script/gi, '<\\/script') + ';var F=function(v){return fmtValor(v,true)};' +
          '["write","writeln"].forEach(function(n){var w=document[n];document[n]=function(){var a=[].slice.call(arguments);P({t:"doc",v:a.map(String).join("")});return w.apply(document,a)}});' +
          '["log","info","warn","error","debug","table"].forEach(function(n){var o=console[n];console[n]=function(){var a=[].slice.call(arguments);P({t:"log",n:n,v:a.map(F).join(" ")});try{o.apply(console,a)}catch(e){}}});' +
          'var A=window.alert,Q=window.prompt;window.alert=function(m){P({t:"alert",v:arguments.length?String(m):""});return A.call(window,m)};' +
          'window.prompt=function(m,d){var r=d===undefined?Q.call(window,m):Q.call(window,m,d);P({t:"prompt",v:m===undefined?"":String(m),r:r});return r};' +
          'window.onerror=function(msg,src,l){P({t:"err",msg:String(msg).replace(/^Uncaught /,""),linia:l-window.__jlOff});return false};' +
          '})();<\/script>';
      }
      function executaVista() {
        run++; const id = uid + ':' + run; avisDoc = false;
        netejaCon();
        if (o.avui) escriu('fi', '🕒 Al laboratori, «avui» és ' + esc(textAvui(o.avui)));
        const codi = protegeix(ta.value).replace(/<\/script/gi, '<\\/script');
        let pag = o.html.replace(/<link[^>]*href="css\/estils\.css"[^>]*>/, '<style>\n' + o.css + '\n</style>');
        const marca = /<script\s+src="js\/script\.js"([^>]*)><\/script>/, mm = pag.match(marca);
        // amb defer, el navegador executa l'script quan ja ha llegit tota la pàgina: el posam al final del body
        if (mm && /\bdefer\b/.test(mm[1])) pag = pag.replace(marca, '').replace(/<\/body>/i, '<script src="js/script.js"></script>\n</body>');
        const abans = pag.split(marca)[0];
        const off = abans.split('\n').length;   // la primera línia de l'script de l'alumne és la línia off+1 del document
        const scr = prelude(id).replace('window.__jlOff', String(off)) + '<script>\n' + codi + '\n<\/script><script>parent.postMessage({jl:' + JSON.stringify(id) + ',t:"fi"},"*")<\/script>';
        pag = pag.replace(marca, () => scr);
        view.srcdoc = pag;
        estat.textContent = '';
      }
      $('[data-a=run]').onclick = executaVista;
      $('[data-a=reset]').onclick = () => {
        if (bloquejat) return;
        if (ta.value !== o.inici && !confirm('Es perdrà el codi que has escrit i tornarà el codi inicial. Vols continuar?')) return;
        ta.value = o.inici; pinta(); desa(); ta.focus();
      };
      // la vista comença amb la pàgina sense executar l'script
      view.srcdoc = o.html.replace(/<link[^>]*href="css\/estils\.css"[^>]*>/, '<style>\n' + o.css + '\n</style>').replace(/<script\s+src="js\/script\.js"[^>]*><\/script>/, '');

      /* ---- Comprova ---- */
      const cache = {};
      async function esperat(entr, av) { const k = JSON.stringify([entr, av]); if (!cache[k]) cache[k] = executa(o.solucio, entr, null, av); return cache[k]; }
      async function check() {
        const code = ta.value, net = senseComentaris(code);
        if (code.trim() === o.inici.trim() && senseComentaris(o.inici).trim()) return { buit: true, msg: 'Encara no has modificat el codi inicial. Fes-hi els canvis que demana l\'enunciat i prova\'l amb ▶ Executa.' };
        if (!net.trim() || code.trim() === o.inici.trim()) return { buit: true, msg: 'Escriu el teu codi a js/script.js i, abans de comprovar-lo, prova\'l amb ▶ Executa.' };
        for (const c of o.no || []) if (c.re.test(c.brut ? code : net)) return { ok: false, msg: c.msg };
        if (/\bvar\s+[A-Za-z_$]/.test(net)) return { ok: false, msg: 'No facis servir var: declara les variables amb let i les constants amb const.' };
        if ((o.docWrite ? /\bwindow\s*\.|\bdocument\s*\.(?!write(ln)?\s*\()/ : /\b(document|window)\s*\./).test(net)) return { ok: false, msg: 'En aquestes activitats només fem servir console.log, alert i prompt' + (o.docWrite ? ' (i document.write, per veure per què no s\'ha de fer servir)' : '') + ': no cal tocar document ni window.' };
        // primer es proven les funcions (missatges més precisos) i després el programa sencer
        if (o.crides && o.crides.length) {
          if (!cache.crides) cache.crides = executa(o.solucio, [], o.crides, o.avui);
          const [bo, r] = await Promise.all([cache.crides, executa(code, [], o.crides, o.avui)]);
          if (r.temps) return { ok: false, msg: 'En provar les funcions, el codi no acaba mai: s\'ha aturat després de 2 segons.' };
          if (r.err) return { ok: false, msg: 'En provar les funcions, el codi s\'atura amb un error: ' + r.err.nom + ': ' + r.err.msg + '.' };
          for (let k = 0; k < bo.rets.length; k++) {
            const x = bo.rets[k], y = r.rets[k];
            if (y.falta) return { ok: false, msg: 'No trobo la funció ' + x.nom + '. Comprova que l\'has declarada amb aquest nom exacte (majúscules incloses) i fora de qualsevol bloc.' };
            if (y.err && !x.err) return { ok: false, msg: 'En cridar ' + x.desc + ', la funció s\'atura amb un error: ' + y.err + '.' };
            if (x.err && !y.err) return { ok: false, msg: 'En cridar ' + x.desc + ', la funció hauria de llançar l\'error «' + x.err + '», però retorna ' + y.v + '.' };
            if (x.err && y.err && x.err !== y.err) return { ok: false, msg: 'En cridar ' + x.desc + ', la funció hauria de llançar l\'error «' + x.err + '» i llança «' + y.err + '».' };
            if (x.err) continue;
            const sx = (x.sortida || []).join('\n'), sy = (y.sortida || []).join('\n');
            if (x.v !== y.v) return { ok: false, msg: x.desc + ' hauria de retornar ' + x.v + ' i retorna ' + y.v + '.' + (y.v === 'undefined' ? ((y.sortida || []).length && !(x.sortida || []).length ? ' La funció mostra el resultat en lloc de retornar-lo: fes servir return.' : ' Potser hi falta el return.') : '') };
            if (sx !== sy) {
              const html = '<p>' + esc('En cridar ' + x.desc + ', la funció no mostra el que s\'esperava.') + '</p><div class="jl-cmp"><div><b>S\'esperava</b><pre>' + (esc(sx) || '(res)') + '</pre></div><div><b>La teva funció mostra</b><pre>' + (esc(sy) || '(res)') + '</pre></div></div>';
              return { ok: false, msg: 'En cridar ' + x.desc + ', la funció no mostra el que s\'esperava.', html };
            }
            if (x.desp !== null && x.desp !== y.desp) return { ok: false, msg: 'Després de cridar ' + x.desc + ', l\'argument hauria de quedar ' + x.desp + ' i queda ' + y.desp + '. La funció no ha de modificar l\'array que rep.' };
          }
        }
        const proves = o.proves && o.proves.length ? o.proves : [[]];
        for (const pr of proves) {
          const entr = Array.isArray(pr) ? pr : (pr.e || []), av = (!Array.isArray(pr) && pr.avui) || o.avui || null;
          const [bo, r] = await Promise.all([esperat(entr, av), executa(code, entr, null, av)]);
          const ambD = !Array.isArray(pr) && pr.avui ? 'si avui fos ' + textAvui(pr.avui) : '';
          const amb = entr.length || ambD ? ' ' + (ambD ? (entr.length ? 'Amb les respostes ' + lliste(entr) + ' als prompt i ' + ambD : 'Si avui fos ' + textAvui(pr.avui)) : 'Amb les respostes ' + lliste(entr) + ' als prompt') : '';
          if (r.temps) return { ok: false, msg: (amb ? amb.trim() + ', el' : 'El') + ' codi no acaba mai: s\'ha aturat després de 2 segons.' };
          if (r.err) {
            const l = r.err.linia > 0 ? ' a la línia ' + r.err.linia : '';
            const pista = r.err.nom === 'SyntaxError' ? ' És un error d\'escriptura: prem ▶ Executa i la consola et dirà a quina línia és.' : r.err.nom === 'ReferenceError' ? ' Revisa que el nom estigui ben escrit (majúscules i minúscules) i que la variable estigui declarada.' : '';
            return { ok: false, msg: (amb ? amb.trim() + ', el' : 'El') + ' codi s\'atura amb un error' + l + ': ' + r.err.nom + ': ' + r.err.msg + '.' + pista };
          }
          const a = sortida(bo.ev), b = sortida(r.ev);
          const np = r.ev.filter(x => x.t === 'prompt').length, npb = bo.ev.filter(x => x.t === 'prompt').length;
          if (np !== npb) return { ok: false, msg: 'El programa ha de demanar ' + npb + (npb === 1 ? ' dada' : ' dades') + ' amb prompt i el teu en demana ' + np + '.' };
          const igual = (x, y) => x.t === y.t && x.v.trim().replace(/\s+/g, ' ') === y.v.trim().replace(/\s+/g, ' ');
          const resta = (x, y) => x.length === y.length && x.every((e, k) => igual(e, y[k]));
          let i = 0; while (i < a.length && i < b.length && igual(a[i], b[i])) i++;
          if (i < a.length || i < b.length) {
            let msg;
            if (i >= b.length) msg = 'Falta mostrar: ' + linia(a[i]) + '.';
            else if (i >= a.length || resta(a.slice(i), b.slice(i + 1))) msg = 'Mostres una cosa de més: ' + linia(b[i]) + '.';
            else if (resta(a.slice(i + 1), b.slice(i))) msg = 'Falta mostrar: ' + linia(a[i]) + '.';
            else if (a[i].t !== b[i].t && a[i].v.trim() === b[i].v.trim()) msg = 'Aquest missatge s\'havia de mostrar amb ' + NOM_T[a[i].t] + ' i l\'has mostrat amb ' + NOM_T[b[i].t] + '.';
            else if (a[i].t === b[i].t) msg = 'S\'esperava «' + a[i].v + '» i el teu codi mostra «' + b[i].v + '».';
            else msg = 'S\'esperava ' + linia(a[i]) + ' i el teu codi mostra ' + linia(b[i]) + '.';
            const html = '<p>' + esc((amb ? amb.trim() + ': ' : '') + msg) + '</p><div class="jl-cmp"><div><b>S\'esperava</b><pre>' + (a.map(linia).map(esc).join('\n') || '(res)') + '</pre></div><div><b>El teu codi mostra</b><pre>' + (b.map(linia).map(esc).join('\n') || '(res)') + '</pre></div></div>';
            return { ok: false, msg, html };
          }
        }
        for (const c of o.cal || []) {
          const txt = c.brut ? code : net, compte = () => (txt.match(new RegExp(c.re.source, 'g' + c.re.flags.replace('g', ''))) || []).length;
          const bo = c.max !== undefined ? compte() <= c.max : c.n ? compte() >= c.n : c.re.test(txt);
          if (!bo) return { ok: false, msg: 'El resultat és correcte, però ' + c.msg };
        }
        return true;
      }
      function mostraSolucio() { bloquejat = true; ta.value = o.solucio; pinta(); ta.readOnly = true; el.querySelector('[data-f=js]').click(); }
      return {
        focus: ta,
        check,
        solucio: mostraSolucio,
        fes() { ta.value = o.solucio; pinta(); },
        bloqueja() { bloquejat = true; ta.readOnly = true; el.querySelector('.jl').classList.add('fet'); $('[data-a=reset]').disabled = true; try { localStorage.removeItem(clau); } catch (e) { /* res */ } }
      };
    };
  }
  self.JSLAB = JSLAB;
})();
