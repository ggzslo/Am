// Kollisionswelt: Gelände plus Boxen (nur um y gedreht), Zylinder und Kugeln in
// einem Raumraster. Bewusst ohne Physikbibliothek: klein, schnell, vorhersehbar.
const Z = 16;
const schl = (x, z) => ((Math.floor(x / Z) + 512) << 10) | (Math.floor(z / Z) + 512);

export class Kollisionswelt {
  constructor(hoehe = () => 0) { this.hoehe = hoehe; this.raster = new Map(); this.alle = []; this.stempel = 0; }
  add(k) {
    if (k.typ === 'box') { k.c = Math.cos(k.ry || 0); k.s = Math.sin(k.ry || 0); }
    k.an = true; k._st = 0; this.alle.push(k); this._rein(k); return k;
  }
  _rand(k) { return k.typ === 'box' ? Math.abs(k.c) * k.hx + Math.abs(k.s) * k.hz : k.r; }
  _randZ(k) { return k.typ === 'box' ? Math.abs(k.s) * k.hx + Math.abs(k.c) * k.hz : k.r; }
  _rein(k) { const rx = this._rand(k), rz = this._randZ(k); k._z = []; for (let x = Math.floor((k.x - rx) / Z); x <= Math.floor((k.x + rx) / Z); x++) for (let z = Math.floor((k.z - rz) / Z); z <= Math.floor((k.z + rz) / Z); z++) { const s = ((x + 512) << 10) | (z + 512); let a = this.raster.get(s); if (!a) this.raster.set(s, a = []); a.push(k); k._z.push(s); } }
  entferne(k) { for (const s of k._z || []) { const a = this.raster.get(s), i = a.indexOf(k); if (i >= 0) a.splice(i, 1); } const i = this.alle.indexOf(k); if (i >= 0) this.alle.splice(i, 1); }
  bewege(k, x, y, z, ry) { for (const s of k._z) { const a = this.raster.get(s), i = a.indexOf(k); if (i >= 0) a.splice(i, 1); } k.x = x; k.y = y; k.z = z; if (ry !== undefined && k.typ === 'box') { k.ry = ry; k.c = Math.cos(ry); k.s = Math.sin(ry); } this._rein(k); }
  nahe(x, z, r, fn) {
    const st = ++this.stempel;
    for (let i = Math.floor((x - r) / Z); i <= Math.floor((x + r) / Z); i++) for (let j = Math.floor((z - r) / Z); j <= Math.floor((z + r) / Z); j++) { const a = this.raster.get(((i + 512) << 10) | (j + 512)); if (a) for (const k of a) if (k._st !== st && k.an) { k._st = st; fn(k); } }
  }
  /** Schiebt eine Kugel aus allen Hindernissen; liefert die stärkste Berührung {nx,ny,nz,tiefe,k} oder null */
  kugel(p, r, ausser) {
    let best = null; const merke = (nx, ny, nz, t, k) => { p.x += nx * t; p.y += ny * t; p.z += nz * t; if (!best || t > best.tiefe) best = { nx, ny, nz, tiefe: t, k }; };
    this.nahe(p.x, p.z, r, (k) => {
      if (k === ausser || k.geist) return;
      if (k.typ === 'box') {
        const dx = p.x - k.x, dy = p.y - k.y, dz = p.z - k.z, lx = dx * k.c - dz * k.s, lz = dx * k.s + dz * k.c;
        const qx = Math.max(-k.hx, Math.min(k.hx, lx)), qy = Math.max(-k.hy, Math.min(k.hy, dy)), qz = Math.max(-k.hz, Math.min(k.hz, lz));
        let ex = lx - qx, ey = dy - qy, ez = lz - qz; const d2 = ex * ex + ey * ey + ez * ez; if (d2 >= r * r) return;
        let t; if (d2 > 1e-9) { const d = Math.sqrt(d2); ex /= d; ey /= d; ez /= d; t = r - d; } else { const a = k.hx - Math.abs(lx), b = k.hy - Math.abs(dy), c = k.hz - Math.abs(lz); ex = ey = ez = 0; if (b <= a && b <= c) { ey = Math.sign(dy) || 1; t = b + r; } else if (a <= c) { ex = Math.sign(lx) || 1; t = a + r; } else { ez = Math.sign(lz) || 1; t = c + r; } }
        merke(ex * k.c + ez * k.s, ey, -ex * k.s + ez * k.c, t, k);
      } else if (k.typ === 'zyl') {
        const dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz); if (d >= k.r + r || p.y < k.y - r || p.y > k.y + k.h + r) return;
        if (p.y > k.y + k.h) { const oy = p.y - k.y - k.h, od = Math.max(0, d - k.r), l = Math.hypot(oy, od); if (l < r) merke(d ? dx / d * od / (l || 1) : 0, l ? oy / l : 1, d ? dz / d * od / (l || 1) : 0, r - l, k); }
        else merke(d ? dx / d : 1, 0, d ? dz / d : 0, k.r + r - d, k);
      } else { const dx = p.x - k.x, dy = p.y - k.y, dz = p.z - k.z, d = Math.hypot(dx, dy, dz); if (d < k.r + r) merke(d ? dx / d : 0, d ? dy / d : 1, d ? dz / d : 0, k.r + r - d, k); }
    });
    const h = this.hoehe(p.x, p.z);
    if (p.y - r < h) { const e = 0.5, nx = this.hoehe(p.x - e, p.z) - this.hoehe(p.x + e, p.z), nz = this.hoehe(p.x, p.z - e) - this.hoehe(p.x, p.z + e), l = Math.hypot(nx, 1, nz); const t = h + r - p.y; p.y = h + r; if (!best || t > best.tiefe) best = { nx: nx / l, ny: 1 / l, nz: nz / l, tiefe: t, k: null, boden: true }; }
    return best;
  }
  /** Höchste begehbare Fläche an (x,z) unterhalb yMax */
  boden(x, z, yMax = 1e9) {
    let h = this.hoehe(x, z);
    this.nahe(x, z, 0.01, (k) => { if (k.geist) return; let top; if (k.typ === 'box') { const dx = x - k.x, dz = z - k.z; if (Math.abs(dx * k.c - dz * k.s) > k.hx || Math.abs(dx * k.s + dz * k.c) > k.hz) return; top = k.y + k.hy; } else if (k.typ === 'zyl') { if (Math.hypot(x - k.x, z - k.z) > k.r) return; top = k.y + k.h; } else return; if (top <= yMax && top > h) h = top; });
    return h;
  }
  /** Schiebt eine stehende Person (Kreis r, Füße y, Größe h) aus Wänden */
  person(p, r = 0.28, h = 1.6, stufe = 0.45) {
    this.nahe(p.x, p.z, r, (k) => {
      if (k.geist) return;
      if (k.typ === 'box') {
        if (k.y + k.hy <= p.y + stufe || k.y - k.hy >= p.y + h) return;
        const dx = p.x - k.x, dz = p.z - k.z, lx = dx * k.c - dz * k.s, lz = dx * k.s + dz * k.c, qx = Math.max(-k.hx, Math.min(k.hx, lx)), qz = Math.max(-k.hz, Math.min(k.hz, lz)); let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez); if (d >= r) return; let t;
        if (d > 1e-6) { ex /= d; ez /= d; t = r - d; } else { const a = k.hx - Math.abs(lx), c = k.hz - Math.abs(lz); if (a < c) { ex = Math.sign(lx) || 1; ez = 0; t = a + r; } else { ex = 0; ez = Math.sign(lz) || 1; t = c + r; } }
        p.x += (ex * k.c + ez * k.s) * t; p.z += (-ex * k.s + ez * k.c) * t;
      } else { const yo = k.typ === 'zyl' ? k.y + k.h : k.y + k.r, yu = k.typ === 'zyl' ? k.y : k.y - k.r; if (yo <= p.y + stufe || yu >= p.y + h) return; const dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz); if (d < k.r + r) { const t = k.r + r - d; p.x += (d ? dx / d : 1) * t; p.z += (d ? dz / d : 0) * t; } }
    });
    return p;
  }
  /** Strahl; liefert {t, k|null(Gelände)} oder null */
  strahl(o, d, max = 100, ohneGelaende = false) {
    let best = max, bk; const seen = ++this.stempel; const schritte = Math.ceil(max / (Z * 0.5));
    for (let i = 0; i <= schritte; i++) { const t = i * Z * 0.5; if (t > best + Z) break; const a = this._umfeld(o.x + d.x * t, o.z + d.z * t); for (const l of a) for (const k of l) { if (k._st === seen || !k.an || k.geist) continue; k._st = seen; const h = this._schnitt(k, o, d); if (h !== null && h < best) { best = h; bk = k; } } }
    if (!ohneGelaende) { let t0 = 0; const st = 1; for (let t = 0; t < best; t += st + t * 0.02) { if (o.y + d.y * t < this.hoehe(o.x + d.x * t, o.z + d.z * t)) { let a = t0, b = t; for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (o.y + d.y * m < this.hoehe(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } if (b < best) { best = b; bk = null; } break; } t0 = t; } }
    return best < max ? { t: best, k: bk } : null;
  }
  _umfeld(x, z) { const r = []; const i = Math.floor(x / Z), j = Math.floor(z / Z); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.raster.get(((i + a + 512) << 10) | (j + b + 512)); if (l) r.push(l); } return r; }
  _schnitt(k, o, d) {
    if (k.typ === 'box') {
      const ox = o.x - k.x, oy = o.y - k.y, oz = o.z - k.z, lx = ox * k.c - oz * k.s, lz = ox * k.s + oz * k.c, dx = d.x * k.c - d.z * k.s, dz = d.x * k.s + d.z * k.c; let t0 = 0, t1 = 1e9;
      for (const [p, q, h] of [[lx, dx, k.hx], [oy, d.y, k.hy], [lz, dz, k.hz]]) { if (Math.abs(q) < 1e-9) { if (Math.abs(p) > h) return null; } else { let a = (-h - p) / q, b = (h - p) / q; if (a > b) [a, b] = [b, a]; if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return null; } } return t0;
    }
    if (k.typ === 'zyl') { const ox = o.x - k.x, oz = o.z - k.z, a = d.x * d.x + d.z * d.z; if (a < 1e-9) return null; const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - k.r * k.r, q = b * b - a * c; if (q < 0) return null; const t = (-b - Math.sqrt(q)) / a; if (t < 0) return null; const y = o.y + d.y * t; return y >= k.y && y <= k.y + k.h ? t : null; }
    const ox = o.x - k.x, oy = o.y - k.y, oz = o.z - k.z, b = ox * d.x + oy * d.y + oz * d.z, c = ox * ox + oy * oy + oz * oz - k.r * k.r, q = b * b - c; if (q < 0) return null; const t = -b - Math.sqrt(q); return t < 0 ? null : t;
  }
  sichtfrei(a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); if (l < 0.5) return true; return !this.strahl(a, { x: dx / l, y: dy / l, z: dz / l }, l - 0.4); }
}
export { schl };
