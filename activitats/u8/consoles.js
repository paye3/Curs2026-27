/* Tema 8 · Consoles simulades de MongoDB (mongosh) i Redis (redis-cli) per a les activitats.
 * S'executen al navegador: no hi ha cap servidor de MongoDB ni de Redis. Els formats de sortida i els missatges
 * d'error són els de mongosh 2 (MongoDB 9.0) i redis-cli 7.
 *
 * Ús des d'una sèrie (pas de tipus 'custom'):
 *   { tipus: 'custom', enunciat, crea: U8.consola({ motor: 'mongo', dades: () => ({ hotels: [...] }),
 *       comprova: sim => true | { ok:false, msg } | { buit:true, msg }, solucio: ['db.hotels.find(...)'] }) }
 * Tots els passos 'custom' d'una activitat comparteixen la mateixa consola (p.nou: true en comença una de nova).
 * sim.log: [{ cmd, ok, out, op, col, val }] · sim.dades (mongo) · sim.claus (redis) */
(function () {
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* =================================================================== MongoDB */
  class ObjectId {
    constructor(h) { this.h = h || ObjectId.nou(); }
    static nou() { ObjectId.n = (ObjectId.n || 0) + 1; return '6b38' + (Date.now() / 1000 | 0).toString(16).slice(-4) + 'a1f3b8' + ('000000000' + ObjectId.n.toString(16)).slice(-10); }
    toString() { return this.h; }
  }
  const esData = v => v instanceof Date, esOid = v => v instanceof ObjectId;
  const esObj = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !esData(v) && !esOid(v);
  const copia = v => Array.isArray(v) ? v.map(copia) : esData(v) ? new Date(v.getTime()) : esOid(v) ? v : esObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copia(x)])) : v;

  class ErrM extends Error { constructor(m) { super(m); } }
  const errSrv = (m, codi) => new ErrM('MongoServerError' + (codi ? '[' + codi + ']' : '') + ': ' + m);

  // ---------- analitzador d'expressions (subconjunt de JavaScript) ----------
  function tokens(src) {
    const t = []; let i = 0, lin = 1, col0 = 0;
    const push = (tipus, v, ini) => t.push({ tipus, v, pos: ini, lin, col: ini - col0 + 1 });
    while (i < src.length) {
      const c = src[i];
      if (c === '\n') { lin++; i++; col0 = i; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '"' || c === "'" || c === '`') {
        const ini = i; let s = ''; i++;
        while (i < src.length && src[i] !== c) {
          if (src[i] === '\\') { const n = src[i + 1]; s += n === 'n' ? '\n' : n === 't' ? '\t' : n; i += 2; } else if (src[i] === '\n' && c !== '`') throw sintaxi(lin, i - col0 + 1); else s += src[i++];
        }
        if (i >= src.length) throw sintaxi(lin, ini - col0 + 1, 'Unterminated string constant');
        i++; push('str', s, ini); continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        const ini = i; while (i < src.length && /[0-9._eE]/.test(src[i])) i++;
        push('num', Number(src.slice(ini, i).replace(/_/g, '')), ini); continue;
      }
      if (/[A-Za-z_$À-ÿ]/.test(c)) { const ini = i; while (i < src.length && /[\w$À-ÿ]/.test(src[i])) i++; push('id', src.slice(ini, i), ini); continue; }
      if ('{}[](),:.;-'.includes(c)) { push('p', c, i); i++; continue; }
      throw sintaxi(lin, i - col0 + 1);
    }
    push('fi', null, src.length);
    return t;
  }
  function sintaxi(lin, col, m) { const e = new ErrM('SyntaxError: ' + (m || 'Unexpected token') + ' (' + lin + ':' + (col - 1) + ')'); e.sintaxi = true; return e; }
  function parse(src) {
    const t = tokens(src); let k = 0;
    const mira = () => t[k], pren = () => t[k++];
    const es = (tipus, v) => t[k].tipus === tipus && (v === undefined || t[k].v === v);
    const espera = (tipus, v) => { if (!es(tipus, v)) { const x = t[k]; throw sintaxi(x.lin, x.col); } return pren(); };
    function primari() {
      const x = mira();
      if (es('p', '-')) { pren(); const n = espera('num'); return { t: 'lit', v: -n.v }; }
      if (es('num') || es('str')) { pren(); return { t: 'lit', v: x.v }; }
      if (es('p', '{')) {
        pren(); const props = [];
        while (!es('p', '}')) {
          const kk = mira(); let clau;
          if (es('id') || es('str')) clau = pren().v; else if (es('num')) clau = String(pren().v); else throw sintaxi(kk.lin, kk.col);
          espera('p', ':'); props.push([clau, expr()]);
          if (!es('p', '}')) espera('p', ',');
        }
        pren(); return { t: 'obj', props };
      }
      if (es('p', '[')) {
        pren(); const els = [];
        while (!es('p', ']')) { els.push(expr()); if (!es('p', ']')) espera('p', ','); }
        pren(); return { t: 'arr', els };
      }
      if (es('p', '(')) { pren(); const e = expr(); espera('p', ')'); return e; }
      if (es('id', 'new')) { pren(); const n = espera('id').v; espera('p', '('); const args = arguments_(); return { t: 'new', n, args }; }
      if (es('id')) {
        const v = pren().v;
        if (v === 'true') return { t: 'lit', v: true }; if (v === 'false') return { t: 'lit', v: false };
        if (v === 'null') return { t: 'lit', v: null }; if (v === 'undefined') return { t: 'lit', v: undefined };
        return { t: 'id', n: v, pos: x.pos };
      }
      throw sintaxi(x.lin, x.col);
    }
    function arguments_() { const a = []; while (!es('p', ')')) { a.push(expr()); if (!es('p', ')')) espera('p', ','); } pren(); return a; }
    function expr() {
      let e = primari();
      for (;;) {
        if (es('p', '.')) { pren(); const n = espera('id').v; e = { t: 'get', o: e, n }; }
        else if (es('p', '(')) { pren(); e = { t: 'call', f: e, args: arguments_() }; }
        else if (es('p', '[')) { pren(); const i = expr(); espera('p', ']'); e = { t: 'idx', o: e, i }; }
        else break;
      }
      return e;
    }
    const e = expr();
    while (es('p', ';')) pren();
    if (!es('fi')) { const x = mira(); throw sintaxi(x.lin, x.col); }
    return e;
  }
  const nomExpr = e => e.t === 'id' ? e.n : e.t === 'get' ? nomExpr(e.o) + '.' + e.n : e.t === 'call' ? nomExpr(e.f) + '(...)' : '…';

  // ---------- consultes ----------
  const camins = (doc, cami) => {        // tots els valors d'un camí amb punts (entrant dins dels arrays)
    let vals = [doc];
    for (const p of cami.split('.')) {
      const nous = [];
      for (const v of vals) {
        if (Array.isArray(v)) { if (/^\d+$/.test(p) && p < v.length) nous.push(v[+p]); v.forEach(x => { if (esObj(x) && p in x) nous.push(x[p]); }); }
        else if (esObj(v) && p in v) nous.push(v[p]);
      }
      vals = nous;
    }
    return vals;
  };
  const tipusOrdre = v => v === null || v === undefined ? 1 : typeof v === 'number' ? 2 : typeof v === 'string' ? 3 : esObj(v) ? 4 : Array.isArray(v) ? 5 : esOid(v) ? 7 : typeof v === 'boolean' ? 8 : esData(v) ? 9 : 10;
  function cmp(a, b) {
    const ta = tipusOrdre(a), tb = tipusOrdre(b);
    if (ta !== tb) return ta - tb;
    if (ta === 2) return a - b; if (ta === 3) return a < b ? -1 : a > b ? 1 : 0;
    if (ta === 9) return a.getTime() - b.getTime(); if (ta === 7) return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
    if (ta === 8) return (a ? 1 : 0) - (b ? 1 : 0);
    return igual(a, b) ? 0 : JSON.stringify(a) < JSON.stringify(b) ? -1 : 1;
  }
  function igual(a, b) {
    if (esData(a) || esData(b)) return esData(a) && esData(b) && a.getTime() === b.getTime();
    if (esOid(a) || esOid(b)) return esOid(a) && esOid(b) && a.h === b.h;
    if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => igual(x, b[i]));
    if (esObj(a) && esObj(b)) { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((k, i) => k === kb[i] && igual(a[k], b[k])); }
    return a === b;
  }
  const comparable = (a, b) => tipusOrdre(a) === tipusOrdre(b);
  const OPS = {
    $eq: (vals, x) => vals.some(v => igual(v, x)) || vals.some(v => Array.isArray(v) && v.some(y => igual(y, x))) || (x === null && !vals.length),
    $ne: (vals, x) => !OPS.$eq(vals, x),
    $gt: (vals, x) => plans(vals).some(v => comparable(v, x) && cmp(v, x) > 0),
    $gte: (vals, x) => plans(vals).some(v => comparable(v, x) && cmp(v, x) >= 0),
    $lt: (vals, x) => plans(vals).some(v => comparable(v, x) && cmp(v, x) < 0),
    $lte: (vals, x) => plans(vals).some(v => comparable(v, x) && cmp(v, x) <= 0),
    $in: (vals, x) => { if (!Array.isArray(x)) throw errSrv('$in needs an array', 'BadValue'); return x.some(y => OPS.$eq(vals, y)); },
    $nin: (vals, x) => { if (!Array.isArray(x)) throw errSrv('$nin needs an array', 'BadValue'); return !x.some(y => OPS.$eq(vals, y)); },
    $exists: (vals, x) => x ? vals.length > 0 : vals.length === 0,
    $all: (vals, x) => Array.isArray(x) && x.length > 0 && x.every(y => OPS.$eq(vals, y)),
    $size: (vals, x) => vals.some(v => Array.isArray(v) && v.length === x),
    $regex: (vals, x, f) => { const re = new RegExp(x, (f && f.$options) || ''); return plans(vals).some(v => typeof v === 'string' && re.test(v)); },
    $options: () => true,
    $elemMatch: (vals, x) => vals.some(v => Array.isArray(v) && v.some(y => esObj(y) ? coincideix(y, x) : Object.entries(x).every(([op, val]) => aplicaOp([y], op, val, x))))
  };
  const plans = vals => vals.flatMap(v => Array.isArray(v) ? [v, ...v] : [v]);
  function aplicaOp(vals, op, val, f) { if (!OPS[op]) throw errSrv('unknown operator: ' + op, 'BadValue'); return OPS[op](vals, val, f); }
  function coincideix(doc, filtre) {
    if (!esObj(filtre)) throw errSrv('Expected field filter to be an object', 'BadValue');
    for (const [k, v] of Object.entries(filtre)) {
      if (k === '$and' || k === '$or' || k === '$nor') {
        if (!Array.isArray(v) || !v.length) throw errSrv(k + ' argument must be a non-empty array', 'BadValue');
        const r = v.map(f => coincideix(doc, f));
        if (k === '$and' && !r.every(Boolean)) return false;
        if (k === '$or' && !r.some(Boolean)) return false;
        if (k === '$nor' && r.some(Boolean)) return false;
        continue;
      }
      if (k.startsWith('$')) throw errSrv('unknown top level operator: ' + k, 'BadValue');
      const vals = camins(doc, k);
      if (esObj(v) && Object.keys(v).length && Object.keys(v).every(o => o.startsWith('$'))) {
        for (const [op, val] of Object.entries(v)) if (!aplicaOp(vals, op, val, v)) return false;
      } else if (!OPS.$eq(vals, v)) return false;
    }
    return true;
  }
  function projecta(doc, proj) {
    if (!proj || !Object.keys(proj).length) return copia(doc);
    const ent = Object.entries(proj), inc = ent.filter(([k, v]) => k !== '_id' && v), exc = ent.filter(([k, v]) => k !== '_id' && !v);
    if (inc.length && exc.length) {
      const primer = ent.find(([k]) => k !== '_id');
      throw errSrv(primer[1] ? 'Cannot do exclusion on field ' + exc[0][0] + ' in inclusion projection' : 'Cannot do inclusion on field ' + inc[0][0] + ' in exclusion projection', 'Location31254');
    }
    const treuId = proj._id === 0 || proj._id === false;
    if (inc.length) {
      const out = {};
      if (!treuId && '_id' in doc) out._id = copia(doc._id);
      for (const [k] of inc) {
        const parts = k.split('.');
        const posa = (src, dst, i) => {
          if (src === undefined) return;
          if (i === parts.length) return;
          const p = parts[i];
          if (Array.isArray(src)) return;   // (cas no necessari a les activitats)
          if (!esObj(src) || !(p in src)) return;
          if (i === parts.length - 1) { dst[p] = copia(src[p]); return; }
          if (Array.isArray(src[p])) { dst[p] = src[p].filter(esObj).map(x => { const o = {}; posa(x, o, i + 1); return o; }); return; }
          dst[p] = dst[p] || {}; posa(src[p], dst[p], i + 1);
        };
        posa(doc, out, 0);
      }
      return out;
    }
    const out = copia(doc);
    if (treuId) delete out._id;
    for (const [k] of exc) { const parts = k.split('.'); let o = out; for (let i = 0; i < parts.length - 1 && esObj(o); i++) o = o[parts[i]]; if (esObj(o)) delete o[parts[parts.length - 1]]; }
    return out;
  }
  const valorCami = (doc, k) => { const v = camins(doc, k); return v.length ? v[0] : undefined; };
  function ordena(docs, spec) {
    const ks = Object.entries(spec || {});
    return docs.slice().sort((a, b) => { for (const [k, d] of ks) { const c = cmp(valorCami(a, k), valorCami(b, k)); if (c) return d < 0 ? -c : c; } return 0; });
  }
  function actualitza(doc, upd) {
    if (!esObj(upd) || !Object.keys(upd).length) throw errSrv('Update document requires atomic operators', 'FailedToParse');
    if (!Object.keys(upd).every(k => k.startsWith('$'))) throw new ErrM('MongoInvalidArgumentError: Update document requires atomic operators');
    const abans = JSON.stringify(doc, (k, v) => v);
    for (const [op, camps] of Object.entries(upd)) {
      for (const [k, v] of Object.entries(camps)) {
        const parts = k.split('.'); let o = doc;
        for (let i = 0; i < parts.length - 1; i++) { if (!esObj(o[parts[i]])) { if (op === '$unset') { o = null; break; } o[parts[i]] = {}; } o = o[parts[i]]; }
        if (!o) continue;
        const f = parts[parts.length - 1];
        if (k === '_id' && op !== '$unset' && !igual(doc._id, v)) throw errSrv("Performing an update on the path '_id' would modify the immutable field '_id'", 'ImmutableField');
        if (op === '$set') o[f] = copia(v);
        else if (op === '$unset') delete o[f];
        else if (op === '$inc') { if (o[f] !== undefined && typeof o[f] !== 'number') throw errSrv('Cannot apply $inc to a value of non-numeric type', 'TypeMismatch'); o[f] = (o[f] || 0) + v; }
        else if (op === '$push') { if (o[f] === undefined) o[f] = []; if (!Array.isArray(o[f])) throw errSrv("The field '" + k + "' must be an array", 'BadValue'); if (esObj(v) && Array.isArray(v.$each)) o[f].push(...v.$each.map(copia)); else o[f].push(copia(v)); }
        else if (op === '$addToSet') { if (o[f] === undefined) o[f] = []; if (!Array.isArray(o[f])) throw errSrv("Cannot apply $addToSet to non-array field", 'BadValue'); const xs = esObj(v) && Array.isArray(v.$each) ? v.$each : [v]; xs.forEach(x => { if (!o[f].some(y => igual(y, x))) o[f].push(copia(x)); }); }
        else if (op === '$pull') { if (Array.isArray(o[f])) o[f] = o[f].filter(y => esObj(v) && esObj(y) ? !coincideix(y, v) : !igual(y, v)); }
        else throw errSrv("Unknown modifier: " + op + '. Expected a valid update modifier or pipeline-style update specified as an array', 'FailedToParse');
      }
    }
    return JSON.stringify(doc) !== abans;
  }

  // ---------- format de sortida (com util.inspect de mongosh) ----------
  const claueta = k => /^[A-Za-z_$][\w$]*$/.test(k) ? k : "'" + k.replace(/'/g, "\\'") + "'";
  const cadena = s => s.includes("'") && !s.includes('"') ? '"' + s + '"' : "'" + s.replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
  function fmt(v, ind) {
    ind = ind || 0;
    if (v === null) return 'null'; if (v === undefined) return 'undefined';
    if (typeof v === 'string') return cadena(v);
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (esData(v)) return "ISODate('" + v.toISOString() + "')";
    if (esOid(v)) return "ObjectId('" + v.h + "')";
    const arr = Array.isArray(v);
    const parts = arr ? v.map(x => fmt(x, ind + 2)) : Object.entries(v).map(([k, x]) => claueta(k) + ': ' + fmt(x, ind + 2));
    if (!parts.length) return arr ? '[]' : '{}';
    const [o, t] = arr ? ['[', ']'] : ['{', '}'];
    const total = parts.reduce((s, p) => s + p.length, 0) + parts.length + parts.length + ind + 11;
    if (!parts.some(p => p.includes('\n')) && total <= 80) return o + ' ' + parts.join(', ') + ' ' + t;
    return o + '\n' + parts.map(p => ' '.repeat(ind + 2) + p).join(',\n') + '\n' + ' '.repeat(ind) + t;
  }

  // ---------- la base de dades ----------
  class Cursor {
    constructor(db, col, filtre, proj) { this.db = db; this.col = col; this.filtre = filtre || {}; this.proj = proj; this.s = null; this.l = 0; this.k = 0; }
    docs() {
      let d = (this.db.dades[this.col] || []).filter(x => coincideix(x, this.filtre));
      if (this.s) d = ordena(d, this.s);
      if (this.k) d = d.slice(this.k);
      if (this.l) d = d.slice(0, this.l);
      return d.map(x => projecta(x, this.proj));
    }
  }
  class MongoSim {
    constructor(dades, nomDb) {
      this.nomDb = nomDb || 'cadena';
      this.dades = {};
      for (const [c, docs] of Object.entries(dades || {})) this.dades[c] = docs.map(revive);
      this.log = [];
      this.prompt = this.nomDb + '> ';
    }
    exec(cmd) {
      const e = { cmd, ok: true, out: '', op: null, col: null, val: undefined };
      try {
        const net = cmd.trim().replace(/;+\s*$/, '');
        if (!net) { e.ok = null; return e; }
        let m;
        if ((m = net.match(/^show\s+(collections|tables)$/))) { e.op = 'show'; e.val = Object.keys(this.dades).sort(); e.out = e.val.join('\n'); }
        else if ((m = net.match(/^show\s+dbs$/))) { e.op = 'show'; e.out = 'admin   40.00 KiB\n' + this.nomDb.padEnd(8) + ' 72.00 KiB\nconfig  72.00 KiB\nlocal   40.00 KiB'; }
        else if ((m = net.match(/^use\s+(\w+)$/))) { e.op = 'use'; e.out = m[1] === this.nomDb ? 'already on db ' + this.nomDb : 'switched to db ' + m[1] + '\n(en aquesta activitat només hi ha la base de dades ' + this.nomDb + ')'; }
        else if (net === 'it') { e.out = 'no cursor'; }
        else {
          const v = this.avalua(parse(net), e);
          e.val = v instanceof Cursor ? v.docs() : v;
          if (v instanceof Cursor) { e.out = e.val.length ? fmt(e.val) : ''; }
          else if (v && v.__db) e.out = this.nomDb;
          else if (v && v.__col !== undefined && !v.__colm) e.out = this.nomDb + '.' + v.__col;
          else if (v && (v.__colm || v.__dbm || v.__curm)) e.out = '[Function: ' + (v.__colm || v.__dbm || v.__curm) + ']';
          else e.out = v === undefined ? '' : fmt(v);
        }
      } catch (x) {
        e.ok = false;
        e.out = x instanceof ErrM ? (x.sintaxi ? 'Uncaught:\n' + x.message : 'Uncaught ' + x.message) : 'Uncaught Error: ' + (x.message || x);
      }
      if (e.ok !== null) this.log.push(e);
      return e;
    }
    avalua(n, e) {
      const av = x => this.avalua(x, e);
      if (n.t === 'lit') return n.v;
      if (n.t === 'obj') { const o = {}; n.props.forEach(([k, x]) => { o[k] = av(x); }); return o; }
      if (n.t === 'arr') return n.els.map(av);
      if (n.t === 'new') {
        if (n.n === 'Date') return n.args.length ? new Date(av(n.args[0])) : new Date('2026-12-02T12:00:00Z');
        if (n.n === 'ObjectId') return new ObjectId(n.args.length ? av(n.args[0]) : undefined);
        throw new ErrM('ReferenceError: ' + n.n + ' is not defined');
      }
      if (n.t === 'id') {
        if (n.n === 'db') return { __db: true };
        throw new ErrM('ReferenceError: ' + n.n + ' is not defined');
      }
      if (n.t === 'call') {
        if (n.f.t === 'id' && (n.f.n === 'ISODate' || n.f.n === 'Date')) { const d = new Date(n.args.length ? av(n.args[0]) : '2026-12-02T12:00:00Z'); if (isNaN(d)) throw new ErrM('Error: invalid ISO date'); return d; }
        if (n.f.t === 'id' && n.f.n === 'ObjectId') return new ObjectId(n.args.length ? av(n.args[0]) : undefined);
        if (n.f.t !== 'get') throw new ErrM('TypeError: ' + nomExpr(n.f) + ' is not a function');
        const obj = av(n.f.o), met = n.f.n, args = n.args.map(av);
        return this.metode(obj, met, args, nomExpr(n.f), e);
      }
      if (n.t === 'get') {
        const o = av(n.o);
        if (o && o.__db) {
          if (['getCollectionNames', 'getName', 'createCollection', 'dropDatabase'].includes(n.n)) return { __dbm: n.n };
          return { __col: n.n };
        }
        if (o && o.__col) return { __colm: n.n, col: o.__col };
        if (o instanceof Cursor) return { __curm: n.n, cur: o };
        if (o == null) throw new ErrM("TypeError: Cannot read properties of " + o + " (reading '" + n.n + "')");
        return Array.isArray(o) && n.n === 'length' ? o.length : o[n.n];
      }
      if (n.t === 'idx') { const o = av(n.o), i = av(n.i); if (o == null) throw new ErrM('TypeError: Cannot read properties of ' + o); return o[i]; }
      throw new ErrM('SyntaxError: expressió no admesa');
    }
    metode(obj, met, args, nom, e) {
      const noFn = () => new ErrM('TypeError: ' + nom + ' is not a function');
      if (obj && obj.__db) throw noFn();
      if (obj && obj.__dbm !== undefined) throw noFn();
      // db.getCollectionNames() arriba com a crida sobre { __db }.getCollectionNames
      if (obj && obj.__col !== undefined && !obj.__colm) {
        // db.col és una col·lecció; db.col.find(...) arriba aquí amb obj = { __col }
        const col = obj.__col, D = this.dades, docs = () => D[col] || [];
        e.col = col; e.op = met;
        switch (met) {
          case 'find': return new Cursor(this, col, args[0], args[1]);
          case 'findOne': { const c = new Cursor(this, col, args[0], args[1]); c.l = 1; const r = c.docs(); return r.length ? r[0] : null; }
          case 'countDocuments': return docs().filter(x => coincideix(x, args[0] || {})).length;
          case 'estimatedDocumentCount': return docs().length;
          case 'distinct': { const out = []; docs().filter(x => coincideix(x, args[1] || {})).forEach(x => camins(x, args[0]).forEach(v => (Array.isArray(v) ? v : [v]).forEach(y => { if (!out.some(z => igual(z, y))) out.push(y); }))); return out.sort(cmp); }
          case 'insertOne': {
            const d = args[0]; if (!esObj(d)) throw new ErrM('MongoInvalidArgumentError: Document must be an object');
            const nou = '_id' in d ? copia(d) : Object.assign({ _id: new ObjectId() }, copia(d));
            if (docs().some(x => igual(x._id, nou._id))) throw errSrv('E11000 duplicate key error collection: ' + this.nomDb + '.' + col + ' index: _id_ dup key: { _id: ' + fmt(nou._id) + ' }');
            (D[col] = D[col] || []).push(nou); return { acknowledged: true, insertedId: nou._id };
          }
          case 'insertMany': {
            if (!Array.isArray(args[0])) throw new ErrM('MongoInvalidArgumentError: Argument "docs" must be an array of documents');
            const ids = {};
            args[0].forEach((d, i) => { const r = this.metode(obj, 'insertOne', [d], nom, e); ids[i] = r.insertedId; });
            e.op = 'insertMany'; return { acknowledged: true, insertedIds: ids };
          }
          case 'updateOne': case 'updateMany': {
            const trobats = docs().filter(x => coincideix(x, args[0] || {})), tocats = met === 'updateOne' ? trobats.slice(0, 1) : trobats;
            let mod = 0; tocats.forEach(x => { if (actualitza(x, args[1])) mod++; });
            return { acknowledged: true, insertedId: null, matchedCount: tocats.length, modifiedCount: mod, upsertedCount: 0 };
          }
          case 'deleteOne': case 'deleteMany': {
            const tots = docs(), trobats = tots.filter(x => coincideix(x, args[0] || {})), fora = met === 'deleteOne' ? trobats.slice(0, 1) : trobats;
            D[col] = tots.filter(x => !fora.includes(x)); return { acknowledged: true, deletedCount: fora.length };
          }
          case 'drop': { const hi = col in D; delete D[col]; return hi; }
          default: throw noFn();
        }
      }
      if (obj && obj.__colm) throw noFn();
      if (obj instanceof Cursor) {
        e.op = e.op || 'find';
        switch (met) {
          case 'sort': obj.s = args[0]; return obj;
          case 'limit': obj.l = args[0]; return obj;
          case 'skip': obj.k = args[0]; return obj;
          case 'toArray': case 'pretty': return obj.docs();
          case 'count': return obj.docs().length;
          default: throw noFn();
        }
      }
      if (obj && obj.__curm) throw noFn();
      throw noFn();
    }
  }
  // getCollectionNames: cas especial (db.getCollectionNames())
  const execOrig = MongoSim.prototype.metode;
  MongoSim.prototype.metode = function (obj, met, args, nom, e) {
    if (obj && obj.__db && met === 'getCollectionNames') return Object.keys(this.dades).sort();
    if (obj && obj.__db && met === 'getName') return this.nomDb;
    return execOrig.call(this, obj, met, args, nom, e);
  };
  // les dades de les sèries poden portar dates com a text ISO amb el prefix «ISO:»
  function revive(v) {
    if (typeof v === 'string' && v.startsWith('ISO:')) return new Date(v.slice(4));
    if (typeof v === 'string' && v.startsWith('OID:')) return new ObjectId(v.slice(4));
    if (Array.isArray(v)) return v.map(revive);
    if (esObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, revive(x)]));
    return v;
  }

  /* =================================================================== Redis */
  class RedisSim {
    constructor(inici) {
      this.claus = new Map();   // clau -> { t: 'string'|'hash'|'list'|'set'|'zset', v, exp }
      this.ara = 0;             // rellotge simulat (ms)
      this.log = [];
      this.prompt = '127.0.0.1:6379> ';
      (inici || []).forEach(c => this.exec(c, true));
      this.log = [];
    }
    viva(k) { const x = this.claus.get(k); if (x && x.exp != null && x.exp <= this.ara) { this.claus.delete(k); return null; } return x || null; }
    avança(ms) { this.ara += ms; for (const k of [...this.claus.keys()]) this.viva(k); }
    exec(cmd, silenci) {
      const e = { cmd, ok: true, out: '', op: null, val: undefined };
      let a;
      try { a = trossos(cmd); } catch (x) { e.ok = false; e.out = 'Invalid argument(s)'; this.log.push(e); return e; }
      if (!a.length) { e.ok = null; return e; }
      const op = a[0].toUpperCase(); e.op = op; e.args = a.slice(1);
      try { const r = this.ordre(op, a.slice(1)); e.val = r; e.out = fmtR(r); }
      catch (x) { e.ok = false; e.out = '(error) ' + x.message; }
      if (!silenci) this.log.push(e);
      return e;
    }
    ordre(op, a) {
      const ar = (min, max) => { if (a.length < min || (max != null && a.length > max)) throw new Error("ERR wrong number of arguments for '" + op.toLowerCase() + "' command"); };
      const tipus = (k, t) => { const x = this.viva(k); if (x && x.t !== t) throw new Error('WRONGTYPE Operation against a key holding the wrong kind of value'); return x; };
      const crea = (k, t, v) => { let x = tipus(k, t); if (!x) { x = { t, v, exp: null }; this.claus.set(k, x); } return x; };
      const enter = s => { if (!/^-?\d+$/.test(String(s))) throw new Error('ERR value is not an integer or out of range'); return parseInt(s, 10); };
      const num = s => { const n = Number(s); if (s === '' || isNaN(n)) throw new Error('ERR value is not a valid float'); return n; };
      const bulk = v => ({ bulk: v }), int = n => ({ int: n }), arr = x => ({ arr: x }), ok = { status: 'OK' }, nil = { nil: true };
      const ordZ = x => [...x.v.entries()].sort((p, q) => p[1] - q[1] || (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0));
      const rang = (n, i, j) => { i = enter(i); j = enter(j); if (i < 0) i = Math.max(0, n + i); if (j < 0) j = n + j; j = Math.min(j, n - 1); return i > j ? [0, -1] : [i, j]; };
      const numStr = n => String(Number.isInteger(n) ? n : +n.toPrecision(17));
      switch (op) {
        case 'PING': return a.length ? bulk(a[0]) : { status: 'PONG' };
        case 'SET': {
          ar(2); let exp = null, nx = false, xx = false;
          for (let i = 2; i < a.length; i++) {
            const o = a[i].toUpperCase();
            if (o === 'EX' || o === 'PX') { const n = enter(a[++i] === undefined ? 'x' : a[i]); if (n <= 0) throw new Error("ERR invalid expire time in 'set' command"); exp = this.ara + (o === 'EX' ? n * 1000 : n); }
            else if (o === 'NX') nx = true; else if (o === 'XX') xx = true;
            else throw new Error('ERR syntax error');
          }
          const hi = !!this.viva(a[0]);
          if ((nx && hi) || (xx && !hi)) return nil;
          this.claus.set(a[0], { t: 'string', v: a[1], exp }); return ok;
        }
        case 'GET': { ar(1, 1); const x = tipus(a[0], 'string'); return x ? bulk(x.v) : nil; }
        case 'MGET': { ar(1); return arr(a.map(k => { const x = this.viva(k); return x && x.t === 'string' ? bulk(x.v) : nil; })); }
        case 'DEL': { ar(1); let n = 0; a.forEach(k => { if (this.viva(k)) { this.claus.delete(k); n++; } }); return int(n); }
        case 'EXISTS': { ar(1); return int(a.filter(k => this.viva(k)).length); }
        case 'TYPE': { ar(1, 1); const x = this.viva(a[0]); return { status: x ? x.t : 'none' }; }
        case 'KEYS': { ar(1, 1); const re = new RegExp('^' + a[0].replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$'); return arr([...this.claus.keys()].filter(k => this.viva(k) && re.test(k)).map(bulk)); }
        case 'DBSIZE': { ar(0, 0); return int([...this.claus.keys()].filter(k => this.viva(k)).length); }
        case 'FLUSHDB': case 'FLUSHALL': this.claus.clear(); return ok;
        case 'INCR': case 'DECR': case 'INCRBY': case 'DECRBY': {
          ar(op.endsWith('BY') ? 2 : 1, op.endsWith('BY') ? 2 : 1);
          const d = op === 'INCR' ? 1 : op === 'DECR' ? -1 : op === 'INCRBY' ? enter(a[1]) : -enter(a[1]);
          const x = tipus(a[0], 'string'); const v = x ? enter(x.v) : 0;
          if (x) x.v = String(v + d); else this.claus.set(a[0], { t: 'string', v: String(v + d), exp: null });
          return int(v + d);
        }
        case 'EXPIRE': { ar(2, 2); const x = this.viva(a[0]); const n = enter(a[1]); if (!x) return int(0); if (n <= 0) { this.claus.delete(a[0]); return int(1); } x.exp = this.ara + n * 1000; return int(1); }
        case 'PERSIST': { ar(1, 1); const x = this.viva(a[0]); if (!x || x.exp == null) return int(0); x.exp = null; return int(1); }
        case 'TTL': { ar(1, 1); const x = this.viva(a[0]); if (!x) return int(-2); if (x.exp == null) return int(-1); return int(Math.ceil((x.exp - this.ara) / 1000)); }
        case 'HSET': {
          if (a.length < 3 || a.length % 2 === 0) throw new Error("ERR wrong number of arguments for 'hset' command");
          const x = crea(a[0], 'hash', new Map()); let n = 0;
          for (let i = 1; i < a.length; i += 2) { if (!x.v.has(a[i])) n++; x.v.set(a[i], a[i + 1]); }
          return int(n);
        }
        case 'HGET': { ar(2, 2); const x = tipus(a[0], 'hash'); return x && x.v.has(a[1]) ? bulk(x.v.get(a[1])) : nil; }
        case 'HMGET': { ar(2); const x = tipus(a[0], 'hash'); return arr(a.slice(1).map(f => x && x.v.has(f) ? bulk(x.v.get(f)) : nil)); }
        case 'HGETALL': { ar(1, 1); const x = tipus(a[0], 'hash'); return arr(x ? [...x.v].flatMap(([k, v]) => [bulk(k), bulk(v)]) : []); }
        case 'HKEYS': { ar(1, 1); const x = tipus(a[0], 'hash'); return arr(x ? [...x.v.keys()].map(bulk) : []); }
        case 'HVALS': { ar(1, 1); const x = tipus(a[0], 'hash'); return arr(x ? [...x.v.values()].map(bulk) : []); }
        case 'HLEN': { ar(1, 1); const x = tipus(a[0], 'hash'); return int(x ? x.v.size : 0); }
        case 'HDEL': { ar(2); const x = tipus(a[0], 'hash'); if (!x) return int(0); let n = 0; a.slice(1).forEach(f => { if (x.v.delete(f)) n++; }); if (!x.v.size) this.claus.delete(a[0]); return int(n); }
        case 'HEXISTS': { ar(2, 2); const x = tipus(a[0], 'hash'); return int(x && x.v.has(a[1]) ? 1 : 0); }
        case 'HINCRBY': { ar(3, 3); const x = crea(a[0], 'hash', new Map()); const v = x.v.has(a[1]) ? enter(x.v.get(a[1])) : 0; const n = v + enter(a[2]); x.v.set(a[1], String(n)); return int(n); }
        case 'LPUSH': case 'RPUSH': { ar(2); const x = crea(a[0], 'list', []); a.slice(1).forEach(v => op === 'LPUSH' ? x.v.unshift(v) : x.v.push(v)); return int(x.v.length); }
        case 'LPOP': case 'RPOP': { ar(1, 1); const x = tipus(a[0], 'list'); if (!x) return nil; const v = op === 'LPOP' ? x.v.shift() : x.v.pop(); if (!x.v.length) this.claus.delete(a[0]); return bulk(v); }
        case 'LLEN': { ar(1, 1); const x = tipus(a[0], 'list'); return int(x ? x.v.length : 0); }
        case 'LRANGE': { ar(3, 3); const x = tipus(a[0], 'list'); if (!x) return arr([]); const [i, j] = rang(x.v.length, a[1], a[2]); return arr(x.v.slice(i, j + 1).map(bulk)); }
        case 'LTRIM': { ar(3, 3); const x = tipus(a[0], 'list'); if (!x) return ok; const [i, j] = rang(x.v.length, a[1], a[2]); x.v = x.v.slice(i, j + 1); if (!x.v.length) this.claus.delete(a[0]); return ok; }
        case 'SADD': { ar(2); const x = crea(a[0], 'set', []); let n = 0; a.slice(1).forEach(v => { if (!x.v.includes(v)) { x.v.push(v); n++; } }); return int(n); }
        case 'SREM': { ar(2); const x = tipus(a[0], 'set'); if (!x) return int(0); let n = 0; a.slice(1).forEach(v => { const i = x.v.indexOf(v); if (i >= 0) { x.v.splice(i, 1); n++; } }); if (!x.v.length) this.claus.delete(a[0]); return int(n); }
        case 'SMEMBERS': { ar(1, 1); const x = tipus(a[0], 'set'); return arr(x ? ordSet(x.v).map(bulk) : []); }
        case 'SISMEMBER': { ar(2, 2); const x = tipus(a[0], 'set'); return int(x && x.v.includes(a[1]) ? 1 : 0); }
        case 'SCARD': { ar(1, 1); const x = tipus(a[0], 'set'); return int(x ? x.v.length : 0); }
        case 'SINTER': case 'SUNION': {
          ar(1); const sets = a.map(k => { const x = tipus(k, 'set'); return x ? x.v : []; });
          const r = op === 'SINTER' ? sets[0].filter(v => sets.every(s => s.includes(v))) : [...new Set(sets.flat())];
          return arr(ordSet(r).map(bulk));
        }
        case 'ZADD': {
          if (a.length < 3 || a.length % 2 === 0) throw new Error('ERR syntax error');
          const x = crea(a[0], 'zset', new Map()); let n = 0;
          for (let i = 1; i < a.length; i += 2) { const s = num(a[i]); if (!x.v.has(a[i + 1])) n++; x.v.set(a[i + 1], s); }
          return int(n);
        }
        case 'ZINCRBY': { ar(3, 3); const x = crea(a[0], 'zset', new Map()); const n = (x.v.get(a[2]) || 0) + num(a[1]); x.v.set(a[2], n); return bulk(numStr(n)); }
        case 'ZSCORE': { ar(2, 2); const x = tipus(a[0], 'zset'); return x && x.v.has(a[1]) ? bulk(numStr(x.v.get(a[1]))) : nil; }
        case 'ZCARD': { ar(1, 1); const x = tipus(a[0], 'zset'); return int(x ? x.v.size : 0); }
        case 'ZRANGE': case 'ZREVRANGE': {
          ar(3, 4); if (a[3] && a[3].toUpperCase() !== 'WITHSCORES') throw new Error('ERR syntax error');
          const x = tipus(a[0], 'zset'); if (!x) return arr([]);
          let l = ordZ(x); if (op === 'ZREVRANGE') l = l.reverse();
          const [i, j] = rang(l.length, a[1], a[2]);
          return arr(l.slice(i, j + 1).flatMap(([m, s]) => a[3] ? [bulk(m), bulk(numStr(s))] : [bulk(m)]));
        }
        case 'ZRANK': case 'ZREVRANK': { ar(2, 2); const x = tipus(a[0], 'zset'); if (!x || !x.v.has(a[1])) return nil; let l = ordZ(x); if (op === 'ZREVRANK') l = l.reverse(); return int(l.findIndex(p => p[0] === a[1])); }
        default: throw new Error("ERR unknown command '" + op.toLowerCase() + "', with args beginning with: " + a.slice(0, 3).map(x => "'" + x + "' ").join(''));
      }
    }
    // utilitats per a les comprovacions
    valor(k) { const x = this.viva(k); return x ? x : null; }
  }
  const ordSet = v => v.every(x => /^-?\d+$/.test(x)) ? v.slice().sort((p, q) => p - q) : v.slice();
  function trossos(s) {
    const out = []; let i = 0;
    while (i < s.length) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (i >= s.length) break;
      let t = '';
      if (s[i] === '"' || s[i] === "'") {
        const q = s[i++];
        while (i < s.length && s[i] !== q) { if (s[i] === '\\' && q === '"') { const n = s[i + 1]; t += n === 'n' ? '\n' : n; i += 2; } else t += s[i++]; }
        if (i >= s.length) throw new Error('cometes');
        i++;
        if (i < s.length && !/\s/.test(s[i])) throw new Error('cometes');
      } else while (i < s.length && !/\s/.test(s[i])) t += s[i++];
      out.push(t);
    }
    return out;
  }
  const qR = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
  function fmtR(r) {
    if (r.nil) return '(nil)';
    if (r.status) return r.status;
    if (r.int !== undefined) return '(integer) ' + r.int;
    if (r.bulk !== undefined) return qR(r.bulk);
    if (r.arr) {
      if (!r.arr.length) return '(empty array)';
      const w = String(r.arr.length).length;
      return r.arr.map((x, i) => (String(i + 1).padStart(w) + ') ') + (x.nil ? '(nil)' : qR(x.bulk))).join('\n');
    }
    return '';
  }

  /* =================================================================== consola (interfície) */
  function munta(el, sim, opt) {
    opt = opt || {};
    const redis = sim instanceof RedisSim;
    el.innerHTML = '<div class="u8c' + (redis ? ' redis' : '') + '"><div class="u8c-bar"><span class="u8c-nom">' + (redis ? 'redis-cli · 127.0.0.1:6379' : 'mongosh · ' + esc(sim.nomDb)) + '</span>' +
      (redis ? '<span class="u8c-rel" title="Rellotge simulat: només avança amb aquests botons">🕒 <b>+0 s</b></span><button type="button" data-ms="10000">+10 s</button><button type="button" data-ms="60000">+1 min</button><button type="button" data-ms="1800000">+30 min</button>' : '') +
      '<button type="button" class="u8c-neteja" title="Esborra la pantalla (no les dades)">Neteja</button></div>' +
      '<div class="u8c-out" role="log" aria-live="polite"></div>' +
      '<div class="u8c-in"><label class="u8c-pr" for="u8cIn' + (munta.n = (munta.n || 0) + 1) + '">' + esc(sim.prompt) + '</label><textarea id="u8cIn' + munta.n + '" rows="1" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Ordre"></textarea></div>' +
      '<p class="u8c-ajuda">Escriu una ordre i prem <kbd>Retorn</kbd>. <kbd>Maj</kbd>+<kbd>Retorn</kbd> fa un salt de línia; <kbd>↑</kbd> i <kbd>↓</kbd> recuperen les ordres anteriors.</p></div>';
    const out = el.querySelector('.u8c-out'), ta = el.querySelector('textarea'), rel = el.querySelector('.u8c-rel b');
    const hist = sim.__hist = sim.__hist || []; let hi = hist.length;
    const mostra = e => {
      const d = document.createElement('div'); d.className = 'u8c-l';
      d.innerHTML = '<span class="u8c-pr">' + esc(sim.prompt) + '</span><span class="u8c-cmd">' + esc(e.cmd) + '</span>' + (e.out ? '<pre class="' + (e.ok === false ? 'err' : '') + '">' + esc(e.out) + '</pre>' : '');
      out.appendChild(d); out.scrollTop = out.scrollHeight;
    };
    (sim.__trans = sim.__trans || []).forEach(mostra);
    const exec = cmd => {
      const e = sim.exec(cmd); sim.__trans.push(e); mostra(e);
      if (cmd.trim()) { hist.push(cmd); hi = hist.length; }
      if (opt.onExec) opt.onExec(e);
      return e;
    };
    const ajusta = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 220) + 'px'; };
    ta.addEventListener('input', ajusta);
    ta.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); const c = ta.value; ta.value = ''; ajusta(); exec(c); }
      else if (ev.key === 'ArrowUp' && !ta.value.includes('\n') && hi > 0) { ev.preventDefault(); ta.value = hist[--hi]; ajusta(); }
      else if (ev.key === 'ArrowDown' && !ta.value.includes('\n')) { ev.preventDefault(); hi = Math.min(hist.length, hi + 1); ta.value = hist[hi] || ''; ajusta(); }
    });
    el.querySelector('.u8c-neteja').onclick = () => { out.innerHTML = ''; sim.__trans = []; ta.focus(); };
    const pintaRel = () => { if (rel) { const s = Math.round(sim.ara / 1000); rel.textContent = '+' + (s < 60 ? s + ' s' : s < 3600 ? Math.floor(s / 60) + ' min ' + (s % 60 ? s % 60 + ' s' : '') : Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min'); } };
    el.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => {
      sim.avança(+b.dataset.ms); pintaRel();
      const d = document.createElement('div'); d.className = 'u8c-l u8c-nota'; d.textContent = '🕒 Han passat ' + b.textContent.slice(1) + '.'; out.appendChild(d); out.scrollTop = out.scrollHeight;
      sim.log.push({ cmd: '', ok: null, op: 'RELLOTGE', ms: +b.dataset.ms });
      if (opt.onExec) opt.onExec(null);
    });
    pintaRel();
    out.addEventListener('click', () => { if (!window.getSelection().toString()) ta.focus(); });
    return { exec, focus: ta, bloqueja() { ta.disabled = true; el.querySelectorAll('button').forEach(b => { b.disabled = true; }); }, pintaRel };
  }

  /* =================================================================== pas d'activitat */
  self.__u8c = self.__u8c || {};
  function consola(o) {
    return function crea(el, H, ctx) {
      const clau = ctx.a.id + ':' + o.motor;
      let sim = self.__u8c[clau];
      if (!sim || (ctx.primer && !ctx.p.continua) || ctx.p.nou) {
        sim = o.motor === 'redis' ? new RedisSim(typeof o.dades === 'function' ? o.dades() : o.dades) : new MongoSim(typeof o.dades === 'function' ? o.dades() : o.dades, o.db);
        self.__u8c[clau] = sim;
      }
      const inici = sim.log.length;   // el que compta per a aquest pas és el que s'escriu a partir d'ara
      const cos = document.createElement('div'); el.appendChild(cos);
      const solBox = document.createElement('div'); solBox.className = 'lab-sol u8c-sol'; solBox.hidden = true; el.appendChild(solBox);
      const ui = munta(cos, sim, {});
      const nous = () => sim.log.slice(inici);
      const fes = () => { (o.solucio || []).forEach(c => { if (c.startsWith('@')) { sim.avança(+c.slice(1)); ui.pintaRel(); sim.log.push({ cmd: '', ok: null, op: 'RELLOTGE', ms: +c.slice(1) }); } else ui.exec(c); }); };
      return { focus: ui.focus,
        check() {
          const r = o.comprova(sim, nous(), H);
          if (r === true || (r && r.ok)) return r;
          if (r && r.buit && !nous().some(e => e.ok !== null && e.cmd)) return { buit: true, msg: r.msg };
          return r;
        },
        solucio() {
          solBox.hidden = false;
          solBox.innerHTML = '<div class="lab-solbox"><b>Solució</b>' + (o.explicaSol || '') + '<pre>' + esc((o.solucio || []).map(c => c.startsWith('@') ? '(avança el rellotge ' + (+c.slice(1) / 1000) + ' s)' : c).join('\n')) + '</pre></div>';
          fes();
        },
        fes,
        bloqueja() { ui.bloqueja(); },
        sim };
    };
  }

  // utilitats per a les comprovacions de les sèries
  const M = {
    // última execució correcta (opcionalment amb una operació i col·lecció concretes)
    darrera: (log, op, col) => [...log].reverse().find(e => e.ok === true && (!op || (Array.isArray(op) ? op.includes(e.op) : e.op === op)) && (!col || e.col === col)) || null,
    ids: docs => (docs || []).map(d => d && d._id).map(x => x instanceof ObjectId ? x.h : x),
    mateixos: (a, b) => a.length === b.length && a.every(x => b.includes(x)),
    camps: docs => [...new Set((docs || []).flatMap(d => Object.keys(d || {})))],
    errors: log => log.filter(e => e.ok === false)
  };
  self.U8 = { consola, MongoSim, RedisSim, ObjectId, fmt, fmtR, M, coincideix, esc };
})();
