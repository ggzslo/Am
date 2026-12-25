import * as THREE from 'three';
import { BAU_EBENEN, KACHEL, L } from './layers.js';

const _c = new THREE.Color();
const KA = BAU_EBENEN.map((n) => KACHEL[n]);

/**
 * Baukasten für statische und bewegte Geometrie. Alle Formen landen in einem
 * einzigen Puffer (ein Draw-Call); Kollisionskörper werden auf Wunsch miterfasst.
 * Höhenangabe y = Unterkante der Form.
 */
export class Kit {
  constructor() { this.p = []; this.n = []; this.u = []; this.t = []; this.d = []; this.i = []; this.kollider = []; this.stapel = [new THREE.Matrix4()]; this.gier = [0]; this.vorgabe = {}; }
  get m() { return this.stapel[this.stapel.length - 1]; }
  /** Verschachteltes Koordinatensystem */
  in(x, y, z, ry, fn, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
    this.stapel.push(this.m.clone().multiply(m)); this.gier.push(this.gier.at(-1) + ry); fn(this); this.stapel.pop(); this.gier.pop(); return this;
  }
  _daten(ebene, o) {
    const e = typeof ebene === 'number' ? ebene : L[ebene];
    if (e === undefined) throw new Error('Unbekannte Ebene ' + ebene);
    o = { ...this.vorgabe, ...o };
    _c.set(o.farbe ?? 0xffffff);
    return { e, o, t: [_c.r * 255, _c.g * 255, _c.b * 255, (o.ao ?? 1) * 255], d: [e, o.glut ?? 0, (o.sonne ?? 1) * 255, (o.glanz ?? 1) * 128], ks: (o.uv ?? 1) / KA[e] };
  }
  _vert(m, nm, x, y, z, nx, ny, nz, u, v, D) {
    const e = m.elements;
    this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    let a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, c = e[2] * nx + e[6] * ny + e[10] * nz;
    const l = Math.hypot(a, b, c) || 1; this.n.push(a / l, b / l, c / l);
    this.u.push(u, v); this.t.push(...D.t); this.d.push(...D.d);
    if (D.o.lampe) (this.lo ||= []).push([this.p.length / 3 - 1, D.o.lampe[0], D.o.lampe[1]]);
    return this.p.length / 3 - 1;
  }
  _mat(x, y, z, o) { return (o.rx || o.ry || o.rz || x || y || z) ? this.m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')).setPosition(x, y, z)) : this.m; }
  _kbox(m, w, h, d, y0, o) { // Kollisionsbox (nur Gierdrehung)
    const c = new THREE.Vector3(0, y0 + h / 2, 0).applyMatrix4(m);
    this.kollider.push({ typ: 'box', x: c.x, y: c.y, z: c.z, hx: w / 2, hy: h / 2, hz: d / 2, ry: this.gier.at(-1) + (o.ry || 0), marke: o.marke });
  }
  box(ebene, w, h, d, x = 0, y = 0, z = 0, opt = {}) {
    const D = this._daten(ebene, opt), o = D.o, m = this._mat(x, y, z, o), s = D.ks, T = o.teile || 0;
    const hx = w / 2, hz = d / 2;
    const F = [ // Name, Ursprung, u-Achse, v-Achse, Normale, Breite, Höhe
      ['px', [hx, 0, hz], [0, 0, -1], [0, 1, 0], [1, 0, 0], d, h], ['nx', [-hx, 0, -hz], [0, 0, 1], [0, 1, 0], [-1, 0, 0], d, h],
      ['py', [-hx, h, hz], [1, 0, 0], [0, 0, -1], [0, 1, 0], w, d], ['ny', [-hx, 0, -hz], [1, 0, 0], [0, 0, 1], [0, -1, 0], w, d],
      ['pz', [-hx, 0, hz], [1, 0, 0], [0, 1, 0], [0, 0, 1], w, h], ['nz', [hx, 0, -hz], [-1, 0, 0], [0, 1, 0], [0, 0, -1], w, h]
    ];
    for (const [name, O, ax, ay, n, b, hh] of F) {
      if (o.ohne?.includes(name)) continue;
      const nu = T ? Math.max(1, Math.round(b / T)) : 1, nv = T ? Math.max(1, Math.round(hh / T)) : 1, start = this.p.length / 3;
      const uo = o.uvo ? o.uvo[0] : (n[0] ? 0.31 : 0), quer = o.quer;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const a = (i / nu) * b, c = (j / nv) * hh;
        this._vert(m, null, O[0] + ax[0] * a + ay[0] * c, O[1] + ax[1] * a + ay[1] * c, O[2] + ax[2] * a + ay[2] * c, ...n, quer ? c * s : a * s + uo, quer ? a * s : c * s, D);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = start + j * (nu + 1) + i; this.i.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); }
    }
    if (o.k) this._kbox(m, w, h, d, 0, o);
    return this;
  }
  /** Zylinder/Kegelstumpf, Achse standardmäßig y; achse:'x'|'z' möglich */
  zyl(ebene, ru, ro, h, x = 0, y = 0, z = 0, opt = {}) {
    const D = this._daten(ebene, opt), o = D.o, s = D.ks, seg = o.seg || 12;
    const oo = { ...o }; if (o.achse === 'x') oo.rz = -Math.PI / 2; if (o.achse === 'z') oo.rx = Math.PI / 2;
    const m = this._mat(x, y, z, oo), start = this.p.length / 3, ny = (ru - ro) / h, T = o.teile ? Math.max(1, Math.round(h / o.teile)) : 1;
    const y0 = o.achse ? -h / 2 : 0;
    for (let j = 0; j <= T; j++) for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, r = ru + (ro - ru) * j / T, cx = Math.cos(a), cz = Math.sin(a);
      this._vert(m, null, cx * r, y0 + h * j / T, cz * r, cx, ny, cz, (o.uvr ?? Math.max(1, Math.round((Math.PI * 2 * Math.max(ru, ro)) * s))) * i / seg, h * j / T * s, D);
    }
    for (let j = 0; j < T; j++) for (let i = 0; i < seg; i++) { const q = start + j * (seg + 1) + i, r = q + seg + 1; this.i.push(q, r, r + 1, q, r + 1, q + 1); }
    if (!o.offen) for (const [yy, r, nn] of [[y0 + h, ro, 1], [y0, ru, -1]]) {
      if (r < 0.001) continue; const c = this._vert(m, null, 0, yy, 0, 0, nn, 0, 0, 0, D);
      for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; this._vert(m, null, Math.cos(a) * r, yy, Math.sin(a) * r, 0, nn, 0, Math.cos(a) * r * s, Math.sin(a) * r * s, D); if (i) nn > 0 ? this.i.push(c, c + i + 1, c + i) : this.i.push(c, c + i, c + i + 1); }
    }
    if (o.k) { if (!o.achse && !o.rx && !o.rz) { const c = new THREE.Vector3(0, 0, 0).applyMatrix4(m); this.kollider.push({ typ: 'zyl', x: c.x, y: c.y, z: c.z, r: Math.max(ru, ro), h, marke: o.marke }); } else { const R = Math.max(ru, ro) * 2; const c = new THREE.Vector3(0, y0 + h / 2, 0).applyMatrix4(m); this.kollider.push({ typ: 'box', x: c.x, y: c.y, z: c.z, hx: o.achse === 'x' ? h / 2 : R / 2, hy: R / 2, hz: o.achse === 'z' ? h / 2 : R / 2, ry: this.gier.at(-1) + (o.ry || 0) }); } }
    return this;
  }
  kugel(ebene, r, x, y, z, opt = {}) {
    const D = this._daten(ebene, opt), o = D.o, g = new THREE.SphereGeometry(r, o.seg || 14, o.ring || 9, 0, 6.2832, o.t0 || 0, o.tl || Math.PI);
    if (o.sk) g.scale(...o.sk); this.netz(ebene, g, x, y, z, opt); if (o.k) { const c = new THREE.Vector3(x, y, z).applyMatrix4(this.m); this.kollider.push({ typ: 'kugel', x: c.x, y: c.y, z: c.z, r }); } return this;
  }
  /** Rohr entlang eines Linienzugs */
  rohr(ebene, punkte, r, opt = {}) {
    const D = this._daten(ebene, opt), o = D.o, s = D.ks, seg = o.seg || 8, P = punkte.map((q) => new THREE.Vector3(...q)), nP = P.length, start = this.p.length / 3; let lang = 0;
    let auf = new THREE.Vector3(0, 1, 0);
    P.forEach((q, j) => {
      const t = new THREE.Vector3(); if (j < nP - 1) t.add(P[j + 1].clone().sub(q).normalize()); if (j > 0) { t.add(q.clone().sub(P[j - 1]).normalize()); lang += q.distanceTo(P[j - 1]); } t.normalize();
      if (Math.abs(auf.dot(t)) > 0.95) auf.set(1, 0, 0); const a = auf.clone().cross(t).normalize(), b = t.clone().cross(a).normalize(); auf = b.clone();
      const R = Array.isArray(r) ? r[j] : r;
      for (let i = 0; i <= seg; i++) { const w = (i / seg) * Math.PI * 2, n = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); this._vert(this.m, null, q.x + n.x * R, q.y + n.y * R, q.z + n.z * R, n.x, n.y, n.z, (i / seg) * Math.max(1, Math.round(6.28 * R * s)), lang * s, D); }
      if (j) for (let i = 0; i < seg; i++) { const q0 = start + (j - 1) * (seg + 1) + i, r0 = q0 + seg + 1; this.i.push(q0, r0 + 1, r0, q0, q0 + 1, r0 + 1); }
    });
    if (!o.offen) for (const j of [0, nP - 1]) { const t = j ? P[j].clone().sub(P[j - 1]).normalize() : P[0].clone().sub(P[1]).normalize(); const c = this._vert(this.m, null, P[j].x, P[j].y, P[j].z, t.x, t.y, t.z, 0, 0, D); for (let i = 0; i <= seg; i++) { const q = (start + j * (seg + 1) + i) * 3, mi = this.m; void mi; this.p.push(this.p[q], this.p[q + 1], this.p[q + 2]); this.n.push(this.n[c * 3], this.n[c * 3 + 1], this.n[c * 3 + 2]); this.u.push(0, 0); this.t.push(...D.t); this.d.push(...D.d); if (i) j ? this.i.push(c, c + i, c + i + 1) : this.i.push(c, c + i + 1, c + i); } }
    return this;
  }
  /** Profil (x,y-Punkte gegen den Uhrzeigersinn) entlang z ausgezogen */
  profil(ebene, pts, tiefe, x = 0, y = 0, z = 0, opt = {}) {
    const D = this._daten(ebene, opt), o = D.o, s = D.ks, m = this._mat(x, y, z, o), hz = tiefe / 2; let lauf = 0;
    if (!o.nurFlanken) { const sh = THREE.ShapeUtils.triangulateShape(pts.map((q) => new THREE.Vector2(...q)), []);
      for (const [zz, nn] of [[hz, 1], [-hz, -1]]) { const st = this.p.length / 3; for (const q of pts) this._vert(m, null, q[0], q[1], zz, 0, 0, nn, q[0] * s, q[1] * s, D); for (const f of sh) nn > 0 ? this.i.push(st + f[0], st + f[1], st + f[2]) : this.i.push(st + f[0], st + f[2], st + f[1]); } }
    const n = pts.length;
    for (let i = 0; i < (o.offen ? n - 1 : n); i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-5) continue; const nx = dy / l, ny = -dx / l;
      const va = (q, zz, uu) => this._vert(m, null, q[0], q[1], zz, nx, ny, 0, uu * s, zz * s, D); const q0 = va(a, hz, lauf), q1 = va(b, hz, lauf + l), q2 = va(b, -hz, lauf + l), q3 = va(a, -hz, lauf); this.i.push(q0, q3, q2, q0, q2, q1);
      if (o.quer) { for (const [q, uu, zz] of [[q0, lauf, hz], [q1, lauf + l, hz], [q2, lauf + l, -hz], [q3, lauf, -hz]]) { this.u[q * 2] = zz * s; this.u[q * 2 + 1] = uu * s; } } lauf += l; }
    return this;
  }
  /** Rotationskörper: Profil [[r,y],...] von unten nach oben */
  dreh(ebene, pts, x = 0, y = 0, z = 0, opt = {}) {
    const g = new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), opt.seg || 16); return this.netz(ebene, g, x, y, z, opt);
  }
  viereck(ebene, a, b, c, d, opt = {}) { // gegen den Uhrzeigersinn
    const D = this._daten(ebene, opt), s = D.ks, A = new THREE.Vector3(...a), u = new THREE.Vector3(...b).sub(A), v = new THREE.Vector3(...d).sub(A), n = u.clone().cross(v).normalize(), lu = u.length(), lv = v.length();
    const UV = opt.voll ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [lu * s, 0], [lu * s, lv * s], [0, lv * s]];
    const q = [a, b, c, d].map((p, i) => this._vert(this.m, null, ...p, n.x, n.y, n.z, ...UV[i], D)); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    if (opt.beidseitig) { const r = [a, b, c, d].map((p, i) => this._vert(this.m, null, ...p, -n.x, -n.y, -n.z, ...UV[i], D)); this.i.push(r[0], r[2], r[1], r[0], r[3], r[2]); } return this;
  }
  /** Beliebige Geometrie übernehmen; UV per Kastenprojektion in Metern */
  netz(ebene, g, x = 0, y = 0, z = 0, opt = {}) {
    const D = this._daten(ebene, opt), m = this._mat(x, y, z, D.o), P = g.attributes.position, N = g.attributes.normal, s = D.ks, st = this.p.length / 3, uv0 = opt.eigeneUv && g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
      let u, v; if (uv0) { u = uv0.getX(i) * uv0Skala(opt); v = uv0.getY(i) * uv0Skala(opt); } else if (ay > ax && ay > az) { u = px * s; v = pz * s; } else if (ax > az) { u = pz * s; v = py * s; } else { u = px * s; v = py * s; }
      this._vert(m, null, px, py, pz, nx, ny, nz, u, v, D); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(st + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(st + i);
    return this;
  }
  /** Lampenlicht einrechnen: lampen = [{x,y,z,g:Gruppe 0-3,s:Stärke,r:Reichweite, richt?:[x,y,z], winkel?}], hindernisse = Kollisionsboxen */
  backe(lampen, hindernisse = [], von = 0) {
    const n = this.p.length / 3; this.l ||= []; while (this.l.length < n * 4) this.l.push(0);
    const boxen = hindernisse.filter((q) => q.typ === 'box').map((q) => ({ ...q, c: Math.cos(q.ry), s: Math.sin(q.ry) }));
    const frei = (x, y, z, X, Y, Z) => { for (const b of boxen) { const f = (px, pz) => { const dx = px - b.x, dz = pz - b.z; return [dx * b.c - dz * b.s, dx * b.s + dz * b.c]; }; const [ax, az] = f(x, z), [bx, bz] = f(X, Z), ay = y - b.y, by = Y - b.y; let t0 = 0.03, t1 = 0.97, ok = true;
        for (const [p, q, h] of [[ax, bx, b.hx], [ay, by, b.hy], [az, bz, b.hz]]) { const d = q - p, hh = h - 0.02; if (Math.abs(d) < 1e-6) { if (Math.abs(p) > hh) { ok = false; break; } } else { let u = (-hh - p) / d, v = (hh - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { ok = false; break; } } } if (ok) return false; } return true; };
    for (let i = von; i < n; i++) { const x = this.p[i * 3], y = this.p[i * 3 + 1], z = this.p[i * 3 + 2], nx = this.n[i * 3], ny = this.n[i * 3 + 1], nz = this.n[i * 3 + 2];
      for (const L0 of lampen) { const dx = L0.x - x, dy = L0.y - y, dz = L0.z - z, d2 = dx * dx + dy * dy + dz * dz, R = L0.r || 12; if (d2 > R * R) continue; const d = Math.sqrt(d2) || 0.01, nl = (dx * nx + dy * ny + dz * nz) / d; let aus = 1 - d2 / (R * R); aus *= aus;
        let kegel = 1; if (L0.richt) { const c = -(dx * L0.richt[0] + dy * L0.richt[1] + dz * L0.richt[2]) / d; kegel = Math.max(0, Math.min(1, (c - (L0.winkel ?? 0.3)) * 3)); }
        const hell = L0.s * aus / (1 + d2 * 0.2); let e = hell * 0.22; if (nl > 0 && kegel > 0 && (!boxen.length || frei(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03, L0.x, L0.y, L0.z))) e += hell * (nl * 0.85 + 0.15) * kegel;
        this.l[i * 4 + L0.g] += e; } }
    return this;
  }
  /** Bodennahe Abdunklung für Wände (einfache Umgebungsverdeckung) */
  bodenAo(y0 = 0, h = 1, min = 0.6) { for (let i = 0; i < this.p.length / 3; i++) { const y = this.p[i * 3 + 1] - y0, f = Math.min(1, Math.max(0, y / h)); this.t[i * 4 + 3] *= min + (1 - min) * f; } return this; }
  /** Bereich unter Dach merken (örtliche Maße): dort gibt es weder Nässe noch Schnee */
  drinnen(hx, hz, h) { (this.hallen ||= []).push({ m: this.m.clone().invert(), hx, hz, h }); return this; }
  _trocken() { if (!this.hallen) return; const v = new THREE.Vector3(); for (let i = 0; i < this.p.length / 3; i++) { if (this.n[i * 3 + 1] < 0.5) continue; for (const r of this.hallen) { v.set(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]).applyMatrix4(r.m); if (Math.abs(v.x) < r.hx && Math.abs(v.z) < r.hz && v.y > -0.5 && v.y < r.h) { this.d[i * 4 + 2] *= 0.12; break; } } } this.hallen = null; }
  geometrie() { this._trocken();
    const g = new THREE.BufferGeometry(), n = this.p.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    const N8 = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N8[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127);
    const nb = new THREE.InterleavedBuffer(N8, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('aTint', new THREE.BufferAttribute(Uint8Array.from(this.t, (v) => Math.max(0, Math.min(255, Math.round(v)))), 4, true));
    g.setAttribute('aDat', new THREE.BufferAttribute(Uint8Array.from(this.d, (v) => Math.max(0, Math.min(255, Math.round(v)))), 4, false));
    const l = new Uint8Array(n * 4); if (this.l) for (let i = 0; i < n * 4; i++) l[i] = Math.min(255, Math.round((this.l[i] || 0) / 4 * 255));
    if (this.lo) for (const [i, q, v] of this.lo) l[i * 4 + q] = Math.min(255, v / 4 * 255);
    g.setAttribute('aLamp', new THREE.BufferAttribute(l, 4, true));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    return g;
  }
  baue(material, name = '') { const m = new THREE.Mesh(this.geometrie(), material); m.name = name; m.matrixAutoUpdate = true; return m; }
  get leer() { return !this.p.length; }
  get dreiecke() { return this.i.length / 3; }
}
const uv0Skala = (o) => o.uvSkala || 1;
