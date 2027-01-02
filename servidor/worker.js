/*
 * Hotel SQL · servidor d'usuaris i progrés (Cloudflare Worker)
 *
 * Guarda el token de GitHub en secret i és l'únic que llegeix i escriu el repositori privat:
 *   usuaris.json          alumnes (contrasenyes xifrades amb PBKDF2)
 *   progres/<usuari>.json estat complet de cada alumne
 *   resum/<usuari>.json   resum petit per al panell del professor
 *   curs.json             què ha obert el professor (mòduls, temes, subapartats i activitats):
 *                         en general, per grup i per alumne (vegeu llegeixCurs)
 *   activitats/<id>/progres/<usuari>.json  i  activitats/<id>/resum/<usuari>.json
 *                         progrés i resum de les altres activitats del curs (per exemple, les del tema 6)
 *
 * Variables i secrets del Worker (Settings → Variables and Secrets):
 *   GITHUB_TOKEN    secret · token "fine-grained" amb Contents: Read and write només sobre el repo privat
 *   ADMIN_PASSWORD  secret · contrasenya del panell del professor
 *   SESSION_SECRET  secret · text llarg i aleatori (signa les sessions i reforça les contrasenyes)
 *   REPO            text   · per exemple paye3/Curs2026-27-dades
 *   BRANCH          text   · opcional, per defecte main
 */

const VERSION = '2.0';
const SESSION_DAYS = 30;
const PBKDF2_ITER = 5000;
const MAX_STATE = 900000; // bytes de JSON per alumne
// el que està obert mentre el professor no hagi desat res: només Hotel SQL (mòdul Bases de dades, apartat 5, Activitats)
const OBERT_PER_DEFECTE = { 'bd': true, 'u5': true, 'u5/activitats': true, 'u5/activitats/hotel-sql': true };
const ACT_ID = /^[a-z0-9][a-z0-9-]{1,40}$/;
// claus del curs: un mòdul ('bd', 'lm') o un tema ('u6', 'lm1') amb el subapartat i l'element
const CLAU_CURS = /^([a-z]{2,4}|[a-z]{1,4}\d{1,2}(\/(teoria|activitats)(\/[a-z0-9][a-z0-9-]{0,59})?)?)$/;
const GRUP = /^[A-Za-z0-9][A-Za-z0-9._-]{0,29}$/;

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });
    try {
      return await route(request, env);
    } catch (e) {
      const status = e.status || 500;
      return json(env, { error: e.status ? e.message : 'Error intern del servidor: ' + e.message }, status);
    }
  }
};

/* ---------------- encaminament ---------------- */
async function route(req, env) {
  const url = new URL(req.url);
  const p = url.pathname.replace(/\/+$/, '');
  const m = req.method;
  if (p === '/api/ping') return json(env, { ok: true, versio: VERSION, configurat: !!(env.GITHUB_TOKEN && env.REPO && env.SESSION_SECRET && env.ADMIN_PASSWORD) });
  checkConfig(env);

  if (p === '/api/login' && m === 'POST') {
    const { usuari, contrasenya } = await body(req);
    const u = normUser(usuari);
    const { data } = await readUsers(env);
    const rec = data.usuaris[u];
    if (!rec || !rec.actiu || !(await verifyPassword(env, contrasenya, rec))) throw err(401, 'Usuari o contrasenya incorrectes.');
    return json(env, { token: await sign(env, { u, r: 'alumne' }), usuari: u, nom: rec.nom, grup: rec.grup || null });
  }
  if (p === '/api/progres' && m === 'GET') {
    const s = await auth(req, env, 'alumne');
    const f = await ghGetFile(env, `progres/${s.u}.json`);
    return json(env, { estat: f ? JSON.parse(f.text) : null, sha: f ? f.sha : null });
  }
  if (p === '/api/progres' && m === 'PUT') {
    const s = await auth(req, env, 'alumne');
    const raw = await req.text();
    if (raw.length > MAX_STATE + 20000) throw err(413, 'El progrés és massa gran per desar-lo.');
    const { estat, resum, sha } = JSON.parse(raw || '{}');
    if (!estat || typeof estat !== 'object') throw err(400, 'Falta l\'estat.');
    const text = JSON.stringify(estat);
    const nouSha = await ghPutFile(env, `progres/${s.u}.json`, text, sha, `progrés: ${s.u}`);
    if (resum && typeof resum === 'object') {
      const prev = await ghGetFile(env, `resum/${s.u}.json`);
      await ghPutFile(env, `resum/${s.u}.json`, JSON.stringify(Object.assign({}, resum, { actualitzat: new Date().toISOString() })), prev && prev.sha, `resum: ${s.u}`);
    }
    return json(env, { ok: true, sha: nouSha });
  }
  if (p === '/api/contrasenya' && m === 'POST') {
    const s = await auth(req, env, 'alumne');
    const { actual, nova } = await body(req);
    checkNewPassword(nova);
    const { data, sha } = await readUsers(env);
    const rec = data.usuaris[s.u];
    if (!rec || !(await verifyPassword(env, actual, rec))) throw err(401, 'La contrasenya actual no és correcta.');
    Object.assign(rec, await hashPassword(env, nova), { canviat: new Date().toISOString() });
    await ghPutFile(env, 'usuaris.json', JSON.stringify(data, null, 2), sha, `contrasenya: ${s.u}`);
    return json(env, { ok: true });
  }

  /* ---- altres activitats del curs: progrés per alumne i activitat ---- */
  let ma = p.match(/^\/api\/act\/([^/]+)$/);
  if (ma) {
    const id = actId(ma[1]);
    const s = await auth(req, env, 'alumne');
    if (m === 'GET') {
      const f = await ghGetFile(env, `activitats/${id}/progres/${s.u}.json`);
      return json(env, { estat: f ? JSON.parse(f.text) : null, sha: f ? f.sha : null });
    }
    if (m === 'PUT') {
      const raw = await req.text();
      if (raw.length > MAX_STATE + 20000) throw err(413, 'El progrés és massa gran per desar-lo.');
      const { estat, resum, sha } = JSON.parse(raw || '{}');
      if (!estat || typeof estat !== 'object') throw err(400, 'Falta l\'estat.');
      const nouSha = await ghPutFile(env, `activitats/${id}/progres/${s.u}.json`, JSON.stringify(estat), sha, `${id}: ${s.u}`);
      if (resum && typeof resum === 'object') {
        const prev = await ghGetFile(env, `activitats/${id}/resum/${s.u}.json`);
        await ghPutFile(env, `activitats/${id}/resum/${s.u}.json`, JSON.stringify(Object.assign({}, resum, { actualitzat: new Date().toISOString() })), prev && prev.sha, `${id} resum: ${s.u}`);
      }
      return json(env, { ok: true, sha: nouSha });
    }
  }
  // experiència de l'alumne a cada activitat (per al rang comú del curs)
  if (p === '/api/xp' && m === 'GET') {
    const s = await auth(req, env, 'alumne');
    // xp: experiència per sèrie; det: el que cal per a les insígnies del mòdul (comu/joc.js)
    const out = { 'hotel-sql': 0 }, det = { 'hotel-sql': { resolts: 0 } };
    const h = await ghGetFile(env, `resum/${s.u}.json`);
    if (h) { try { const j = JSON.parse(h.text); out['hotel-sql'] = +j.xp || 0; det['hotel-sql'] = { resolts: +j.resolts || 0 }; } catch (e) { /* res */ } }
    for (const id of await llistaActivitats(env)) {
      const f = await ghGetFile(env, `activitats/${id}/resum/${s.u}.json`);
      if (f) {
        try {
          const j = JSON.parse(f.text);
          out[id] = +j.xp || 0;
          det[id] = { fets: +j.fets || 0, perfectes: +j.perfectes || 0, solucions: Object.values(j.act || {}).filter(x => Array.isArray(x) && x[3]).length };
        } catch (e) { /* res */ }
      }
    }
    return json(env, { xp: out, det });
  }

  /* ---- portal del curs: què està obert (alumnes i professor) ---- */
  if (p === '/api/curs' && m === 'GET') {
    const s = await auth(req, env, ['alumne', 'admin']);
    const c = await llegeixCurs(env);
    if (s.r === 'alumne') {
      // l'alumne només rep el que té obert ell (general + el seu grup + el que té ell), no la configuració dels altres
      const { data } = await readUsers(env);
      const grup = (data.usuaris[s.u] && data.usuaris[s.u].grup) || null;
      return json(env, { obert: efectiu(c.config, grup, s.u), grup, actualitzat: c.actualitzat });
    }
    const { data } = await readUsers(env);
    const grups = new Set(Object.keys(c.config.grups));
    for (const r of Object.values(data.usuaris)) if (r.grup) grups.add(r.grup);
    return json(env, { obert: Object.assign({ _versio: 2 }, c.config.general), config: c.config, grups: [...grups].sort(), actualitzat: c.actualitzat, perDefecte: c.perDefecte });
  }

  /* ---- professor ---- */
  if (p === '/api/admin/curs' && m === 'PUT') {
    await auth(req, env, 'admin');
    const b = await body(req);
    const ant = await llegeixCurs(env);
    // format antic ({ obert }, d'un panell 1.x): només coneix els temes de Bases de dades;
    // els mòduls i els temes dels altres mòduls es conserven com estaven
    let entrada = b;
    if (!b.general) {
      if (!b.obert || typeof b.obert !== 'object') throw err(400, 'Falta l\'estat del curs.');
      const resta = Object.fromEntries(Object.entries(ant.config.general).filter(([k]) => !/^u\d/.test(k)));
      entrada = { general: Object.assign(resta, b.obert), grups: null, alumnes: null };
    }
    const config = {
      general: netejaMapa(entrada.general, false),
      grups: entrada.grups == null ? ant.config.grups : {},
      alumnes: entrada.alumnes == null ? ant.config.alumnes : {}
    };
    if (entrada.grups != null) {
      if (typeof entrada.grups !== 'object' || Array.isArray(entrada.grups)) throw err(400, 'Els grups no tenen el format correcte.');
      for (const [g, mapa] of Object.entries(entrada.grups)) {
        if (!GRUP.test(g)) throw err(400, `Nom de grup no vàlid: ${String(g).slice(0, 40)}`);
        config.grups[g] = netejaMapa(mapa, true);   // un grup es conserva encara que no tingui res propi
      }
    }
    if (entrada.alumnes != null) {
      if (typeof entrada.alumnes !== 'object' || Array.isArray(entrada.alumnes)) throw err(400, 'Els alumnes no tenen el format correcte.');
      for (const [u, mapa] of Object.entries(entrada.alumnes)) {
        const nu = normUser(u), net = netejaMapa(mapa, true);
        if (Object.keys(net).length) config.alumnes[nu] = net;
      }
    }
    const n = Object.keys(config.general).length + [...Object.values(config.grups), ...Object.values(config.alumnes)].reduce((a, x) => a + Object.keys(x).length, 0);
    if (n > 20000 || Object.keys(config.grups).length > 50) throw err(400, 'Massa elements.');
    const actualitzat = new Date().toISOString();
    // «obert» és el general, perquè un Worker antic (1.x) encara ho entengui
    await ghPutFile(env, 'curs.json', JSON.stringify({ versio: 2, general: config.general, grups: config.grups, alumnes: config.alumnes, obert: config.general, actualitzat }, null, 2), ant.sha, 'curs: elements oberts');
    return json(env, { ok: true, obert: Object.assign({ _versio: 2 }, config.general), config, actualitzat });
  }
  if (p === '/api/admin/login' && m === 'POST') {
    const { contrasenya } = await body(req);
    if (!safeEqual(String(contrasenya || ''), env.ADMIN_PASSWORD)) throw err(401, 'Contrasenya de professor incorrecta.');
    await readUsers(env); // comprova que el token i el repositori funcionen
    return json(env, { token: await sign(env, { u: '_professor', r: 'admin' }) });
  }
  if (p === '/api/admin/classe' && m === 'GET') {
    await auth(req, env, 'admin');
    const { data } = await readUsers(env);
    const resums = await readResums(env);
    const usuaris = Object.entries(data.usuaris).map(([usuari, r]) => ({ usuari, nom: r.nom, grup: r.grup || null, actiu: r.actiu, creat: r.creat, resum: resums[usuari] || null }));
    return json(env, { usuaris });
  }
  if (p === '/api/admin/usuaris' && m === 'POST') {
    await auth(req, env, 'admin');
    const { usuaris } = await body(req);
    if (!Array.isArray(usuaris) || !usuaris.length) throw err(400, 'No hi ha cap alumne a desar.');
    // amb contrasenya, com a màxim 5 per petició (el xifratge costa); només canvis de grup o d'estat, fins a 200
    if (usuaris.length > (usuaris.some(x => x && x.contrasenya) ? 5 : 200)) throw err(400, 'Massa alumnes en una sola petició (el panell els envia per lots).');
    const { data, sha } = await readUsers(env);
    const fets = [];
    for (const x of usuaris) {
      const u = normUser(x.usuari);
      const rec = data.usuaris[u] || { creat: new Date().toISOString(), actiu: true };
      if (x.nom != null) rec.nom = String(x.nom).trim().slice(0, 120);
      if (!rec.nom) rec.nom = u;
      if (x.contrasenya) { checkNewPassword(x.contrasenya); Object.assign(rec, await hashPassword(env, String(x.contrasenya)), { canviat: new Date().toISOString() }); }
      else if (!rec.hash) throw err(400, `L'alumne ${u} necessita una contrasenya.`);
      if (x.actiu != null) rec.actiu = !!x.actiu;
      if (x.grup !== undefined) {
        if (x.grup === null || x.grup === '') delete rec.grup;
        else if (!GRUP.test(String(x.grup))) throw err(400, `Nom de grup no vàlid: ${String(x.grup).slice(0, 40)}`);
        else rec.grup = String(x.grup);
      }
      data.usuaris[u] = rec;
      fets.push(u);
    }
    await ghPutFile(env, 'usuaris.json', JSON.stringify(data, null, 2), sha, `usuaris: ${fets.join(', ')}`.slice(0, 200));
    return json(env, { ok: true, usuaris: fets });
  }
  ma = p.match(/^\/api\/admin\/act\/([^/]+)\/(classe|progres)$/);
  if (ma && m === 'GET') {
    await auth(req, env, 'admin');
    const id = actId(ma[1]);
    if (ma[2] === 'progres') {
      const u = normUser(url.searchParams.get('usuari'));
      const f = await ghGetFile(env, `activitats/${id}/progres/${u}.json`);
      return json(env, { estat: f ? JSON.parse(f.text) : null });
    }
    const { data } = await readUsers(env);
    const resums = await readResums(env, `activitats/${id}/resum`);
    const usuaris = Object.entries(data.usuaris).map(([usuari, r]) => ({ usuari, nom: r.nom, grup: r.grup || null, actiu: r.actiu, creat: r.creat, resum: resums[usuari] || null }));
    return json(env, { usuaris });
  }
  // esborra un alumne i totes les seves dades (compte, progrés i resums de totes les activitats)
  if (p === '/api/admin/usuaris/esborra' && m === 'POST') {
    await auth(req, env, 'admin');
    const u = normUser((await body(req)).usuari);
    const { data, sha } = await readUsers(env);
    if (!data.usuaris[u]) throw err(404, `No hi ha cap alumne ${u}.`);
    const fitxers = [`progres/${u}.json`, `resum/${u}.json`];
    for (const id of await llistaActivitats(env)) fitxers.push(`activitats/${id}/progres/${u}.json`, `activitats/${id}/resum/${u}.json`);
    const esborrats = [];
    for (const f of fitxers) if (await ghDeleteFile(env, f, `esborra alumne: ${u}`)) esborrats.push(f);
    delete data.usuaris[u];
    await ghPutFile(env, 'usuaris.json', JSON.stringify(data, null, 2), sha, `esborra alumne: ${u}`);
    const c = await llegeixCurs(env);
    if (c.config.alumnes[u]) {
      delete c.config.alumnes[u];
      await ghPutFile(env, 'curs.json', JSON.stringify({ versio: 2, general: c.config.general, grups: c.config.grups, alumnes: c.config.alumnes, obert: c.config.general, actualitzat: c.actualitzat }, null, 2), c.sha, `esborra alumne del curs: ${u}`);
    }
    return json(env, { ok: true, usuari: u, fitxers: esborrats });
  }
  if (p === '/api/admin/progres' && m === 'GET') {
    await auth(req, env, 'admin');
    const u = normUser(url.searchParams.get('usuari'));
    const f = await ghGetFile(env, `progres/${u}.json`);
    return json(env, { estat: f ? JSON.parse(f.text) : null });
  }
  throw err(404, 'Ruta desconeguda.');
}

/* ---------------- utilitats HTTP ---------------- */
function cors(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
}
function json(env, obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, cors(env)) });
}
function err(status, message) { const e = new Error(message); e.status = status; return e; }
async function body(req) { try { return await req.json(); } catch (e) { throw err(400, 'Petició mal formada.'); } }
function checkConfig(env) {
  const falta = ['GITHUB_TOKEN', 'REPO', 'SESSION_SECRET', 'ADMIN_PASSWORD'].filter(k => !env[k]);
  if (falta.length) throw err(500, 'Falta configurar al Worker: ' + falta.join(', '));
}
function normUser(u) {
  const s = String(u || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._@-]{1,79}$/.test(s)) throw err(400, 'Nom d\'usuari no vàlid: només lletres sense accents, números, punt, guió, guió baix i @ (2-80 caràcters).');
  return s;
}
function checkNewPassword(p) { if (typeof p !== 'string' || p.length < 4 || p.length > 100) throw err(400, 'La contrasenya ha de tenir entre 4 i 100 caràcters.'); }

/* ---------------- criptografia ---------------- */
const enc = new TextEncoder();
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
function safeEqual(a, b) {
  a = String(a); b = String(b || '');
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0 && a.length > 0;
}
async function hmac(env, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
async function sign(env, payload) {
  const p = b64u(enc.encode(JSON.stringify(Object.assign({}, payload, { exp: Date.now() + SESSION_DAYS * 86400000 }))));
  return 'v1.' + p + '.' + await hmac(env, p);
}
async function auth(req, env, role) {
  const h = req.headers.get('Authorization') || '';
  const t = h.replace(/^Bearer\s+/i, '');
  const parts = t.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1' || !safeEqual(await hmac(env, parts[1]), parts[2])) throw err(401, 'Cal tornar a iniciar sessió.');
  let s;
  try { s = JSON.parse(new TextDecoder().decode(fromB64u(parts[1]))); } catch (e) { throw err(401, 'Cal tornar a iniciar sessió.'); }
  if (!s.exp || s.exp < Date.now()) throw err(401, 'La sessió ha caducat: torna a iniciar sessió.');
  if (!(Array.isArray(role) ? role.includes(s.r) : s.r === role)) throw err(403, 'No tens permís per fer això.');
  return s;
}
async function derive(env, password, saltB64, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(String(password) + '\u0000' + env.SESSION_SECRET), 'PBKDF2', false, ['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64u(saltB64), iterations: iter }, key, 256));
}
async function hashPassword(env, password) {
  const salt = b64u(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, iter: PBKDF2_ITER, hash: await derive(env, password, salt, PBKDF2_ITER) };
}
async function verifyPassword(env, password, rec) {
  if (!rec.salt || !rec.hash || typeof password !== 'string') return false;
  return safeEqual(await derive(env, password, rec.salt, rec.iter || PBKDF2_ITER), rec.hash);
}

/* ---------------- GitHub ---------------- */
const API = env => env.GITHUB_API || 'https://api.github.com';
const branch = env => env.BRANCH || 'main';
function gh(env, path, opts = {}) {
  return fetch(API(env) + path, Object.assign({}, opts, {
    headers: Object.assign({
      'Authorization': 'Bearer ' + env.GITHUB_TOKEN,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'hotel-sql-worker'
    }, opts.headers || {})
  }));
}
function b64ToText(b64) { const bin = atob(b64.replace(/\s/g, '')); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); }
function textToB64(text) {
  const bytes = enc.encode(text); let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  return btoa(s);
}
async function ghError(r, what) {
  let msg = ''; try { msg = (await r.json()).message || ''; } catch (e) { /* res */ }
  if (r.status === 401) return err(500, 'GitHub rebutja el token (GITHUB_TOKEN caducat o incorrecte).');
  if (r.status === 403 || r.status === 404) return err(500, `GitHub no deixa ${what}: comprova REPO i que el token tingui Contents: Read and write sobre el repositori privat. (${r.status} ${msg})`);
  return err(502, `Error de GitHub en ${what}: ${r.status} ${msg}`);
}
const repoPath = env => '/repos/' + env.REPO.replace(/^\/+|\/+$/g, '');
async function ghGetFile(env, path) {
  const r = await gh(env, `${repoPath(env)}/contents/${path}?ref=${encodeURIComponent(branch(env))}`);
  if (r.status === 404) return null;
  if (!r.ok) throw await ghError(r, 'llegir ' + path);
  const j = await r.json();
  if (j.content) return { text: b64ToText(j.content), sha: j.sha };
  // fitxers grans (> 1 MB): es llegeix el blob
  const b = await gh(env, `${repoPath(env)}/git/blobs/${j.sha}`);
  if (!b.ok) throw await ghError(b, 'llegir ' + path);
  return { text: b64ToText((await b.json()).content), sha: j.sha };
}
async function ghPutFile(env, path, text, sha, message, retry = true) {
  const r = await gh(env, `${repoPath(env)}/contents/${path}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ message, content: textToB64(text), branch: branch(env) }, sha ? { sha } : {}))
  });
  if ((r.status === 409 || r.status === 422) && retry) {
    // el sha no coincideix (o el fitxer ja existeix): es torna a llegir i es reintenta una vegada
    const cur = await ghGetFile(env, path);
    return ghPutFile(env, path, text, cur && cur.sha, message, false);
  }
  if (!r.ok) throw await ghError(r, 'desar ' + path);
  return (await r.json()).content.sha;
}
/* ---------------- què està obert ----------------
 * curs.json (versió 2):
 *   { versio: 2, general: { clau: true }, grups: { NOM: { clau: true|false } }, alumnes: { usuari: { clau: true|false } },
 *     obert: <còpia del general, per als Workers 1.x>, actualitzat }
 * Una clau és un mòdul ('bd'), un tema ('u6'), un subapartat ('u6/teoria') o un element ('u6/teoria/normalitzar').
 * El general només guarda el que està obert. Un grup o un alumne guarden el que canvien respecte del nivell de sobre:
 * true = obert, false = tancat; si no hi és, hereta (alumne → grup → general).
 * Un curs.json antic ({ obert }) era només de Bases de dades: es llegeix com a general, amb el mòdul 'bd' obert.
 */
async function llegeixCurs(env) {
  const f = await ghGetFile(env, 'curs.json');
  let d = null;
  if (f) { try { d = JSON.parse(f.text); } catch (e) { d = null; } }
  if (!d) return { config: { general: Object.assign({}, OBERT_PER_DEFECTE), grups: {}, alumnes: {} }, actualitzat: null, perDefecte: true, sha: f && f.sha };
  if (d.versio >= 2) return { config: { general: d.general || {}, grups: d.grups || {}, alumnes: d.alumnes || {} }, actualitzat: d.actualitzat || null, perDefecte: false, sha: f.sha };
  return { config: { general: Object.assign({ bd: true }, d.obert || {}), grups: {}, alumnes: {} }, actualitzat: d.actualitzat || null, perDefecte: false, sha: f.sha };
}
function netejaMapa(mapa, ambTancats) {
  if (mapa == null) return {};
  if (typeof mapa !== 'object' || Array.isArray(mapa)) throw err(400, 'L\'estat del curs no té el format correcte.');
  const net = {};
  for (const [k, v] of Object.entries(mapa)) {
    if (!CLAU_CURS.test(k)) throw err(400, `Element del curs no vàlid: ${String(k).slice(0, 80)}`);
    if (v === true) net[k] = true;
    else if (v === false && ambTancats) net[k] = false;
  }
  if (Object.keys(net).length > 3000) throw err(400, 'Massa elements.');
  return net;
}
function efectiu(config, grup, usuari) {
  const g = config.general || {}, gr = (grup && config.grups[grup]) || {}, al = config.alumnes[usuari] || {};
  const out = { _versio: 2 };
  for (const k of new Set([...Object.keys(g), ...Object.keys(gr), ...Object.keys(al)])) {
    const v = k in al ? al[k] : k in gr ? gr[k] : g[k];
    if (v === true) out[k] = true;
  }
  return out;
}

async function readUsers(env) {
  const f = await ghGetFile(env, 'usuaris.json');
  if (!f) return { data: { usuaris: {} }, sha: null };
  const data = JSON.parse(f.text);
  data.usuaris = data.usuaris || {};
  return { data, sha: f.sha };
}
function actId(x) {
  const id = String(x || '').toLowerCase();
  if (!ACT_ID.test(id) || id === 'hotel-sql') throw err(400, 'Activitat no vàlida.');
  return id;
}
async function llistaActivitats(env) {
  const r = await gh(env, `${repoPath(env)}/contents/activitats?ref=${encodeURIComponent(branch(env))}`);
  if (r.status === 404) return [];
  if (!r.ok) throw await ghError(r, 'llegir la llista d\'activitats');
  return (await r.json()).filter(e => e.type === 'dir' && ACT_ID.test(e.name)).map(e => e.name);
}
async function ghDeleteFile(env, path, message) {
  const r0 = await gh(env, `${repoPath(env)}/contents/${path}?ref=${encodeURIComponent(branch(env))}`);
  if (r0.status === 404) return false;
  if (!r0.ok) throw await ghError(r0, 'llegir ' + path);
  const { sha } = await r0.json();
  const r = await gh(env, `${repoPath(env)}/contents/${path}`, {
    method: 'DELETE', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sha, branch: branch(env) })
  });
  if (r.status === 404) return false;
  if (!r.ok) throw await ghError(r, 'esborrar ' + path);
  return true;
}
async function readResums(env, dir = 'resum') {
  const [owner, name] = env.REPO.split('/');
  const q = 'query($o:String!,$n:String!,$e:String!){repository(owner:$o,name:$n){object(expression:$e){... on Tree{entries{name object{... on Blob{text}}}}}}}';
  const r = await gh(env, '/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q, variables: { o: owner, n: name, e: branch(env) + ':' + dir } }) });
  if (!r.ok) throw await ghError(r, 'llegir els resums');
  const j = await r.json();
  const out = {};
  const entries = j && j.data && j.data.repository && j.data.repository.object && j.data.repository.object.entries || [];
  for (const e of entries) {
    if (!e.name.endsWith('.json') || !e.object || e.object.text == null) continue;
    try { out[e.name.slice(0, -5)] = JSON.parse(e.object.text); } catch (x) { /* fitxer malmès: s'ignora */ }
  }
  return out;
}
