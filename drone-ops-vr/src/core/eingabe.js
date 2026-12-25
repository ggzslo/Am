// Vereint Tastatur, Maus, Gamepad und Quest-Controller zu logischen Tasten.
const TASTEN = { // logische Taste -> Tastaturcodes
  aktion: ['KeyE', 'Space'], ansicht: ['KeyV'], licht: ['KeyL'], heim: ['KeyR'], turbo: ['ShiftLeft', 'ShiftRight'], scan: ['KeyQ'], foto: ['KeyF'], karte: ['KeyM'], menue: ['Escape', 'KeyP'], bestaetigen: ['Enter'], neustart: ['KeyT'], hupe: ['KeyH'], loeschen: ['Delete', 'Backspace'], groesser: ['NumpadAdd', 'BracketRight', 'KeyX'], kleiner: ['NumpadSubtract', 'Minus', 'KeyY', 'KeyZ'], drehl: ['KeyQ'], drehr: ['KeyE'], sprung: ['Space'] };
const PAD = { aktion: 0, zurueck: 1, licht: 2, ansicht: 3, scan: 4, turbo: 5, bremse: 6, foto: 7, karte: 8, menue: 9, heim: 10, neustart: 11, oben: 12, unten: 13, links: 14, rechts: 15, bestaetigen: 0 };
const tot = (v, d = 0.12) => (Math.abs(v) < d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d));

export class Eingabe {
  constructor(flaeche) {
    this.unten = new Set(); this.neu = new Set(); this.maus = { x: 0, y: 0, dx: 0, dy: 0, links: false, rechts: false, klick: false, los: false, rad: 0 }; this.gesperrt = false; this.ziehen = false; this.letztes = 'tastatur';
    this.links = { x: 0, y: 0 }; this.rechts = { x: 0, y: 0 }; this.log = {}; this.alt = {}; this.haendig = 'rechts'; this.xr = null; this.flaeche = flaeche; this.text = null; if (!flaeche) return;
    const w = window; w.addEventListener('keydown', (e) => { if (this.text && this.text(e)) { e.preventDefault(); return; } if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Backspace'].includes(e.code)) e.preventDefault(); if (e.ctrlKey || e.metaKey) return; if (!e.repeat) this.neu.add(e.code); this.unten.add(e.code); this.letztes = 'tastatur'; });
    w.addEventListener('keyup', (e) => this.unten.delete(e.code)); w.addEventListener('blur', () => { this.unten.clear(); this.maus.links = this.maus.rechts = false; });
    const ort = (e) => { this.maus.x = e.clientX; this.maus.y = e.clientY; };
    w.addEventListener('pointermove', (e) => { if (!this.gesperrt) ort(e); this.maus.dx += e.movementX || 0; this.maus.dy += e.movementY || 0; });
    w.addEventListener('pointerdown', (e) => { ort(e); if (e.button === 0) { this.maus.links = true; this.maus.klick = true; } if (e.button === 2) this.maus.rechts = true; this.letztes = 'tastatur'; });
    w.addEventListener('pointerup', (e) => { ort(e); if (e.button === 0) { this.maus.links = false; this.maus.los = true; } if (e.button === 2) this.maus.rechts = false; });
    flaeche.addEventListener('contextmenu', (e) => e.preventDefault()); w.addEventListener('wheel', (e) => { this.maus.rad += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const an = document.pointerLockElement === flaeche; if (this.gesperrt && !an && !this.freiGewollt) this.neu.add('Escape'); this.gesperrt = an; this.freiGewollt = false; });
  }
  fange() { if (!this.gesperrt && this.flaeche?.requestPointerLock) { try { const p = this.flaeche.requestPointerLock(); p?.catch?.(() => {}); } catch { /* Umgebung ohne Mausfang: Ziehen dient als Ersatz */ } } }
  frei() { if (this.gesperrt) { this.freiGewollt = true; document.exitPointerLock(); } }
  code(c) { return this.unten.has(c); }
  /** xrQuellen: {links, rechts} mit gamepad oder null */
  aktualisiere(xr) {
    const L = {}, u = (c) => (this.unten.has(c) ? 1 : 0); for (const [n, cs] of Object.entries(TASTEN)) L[n] = cs.some((c) => this.unten.has(c)); const neu = {}; for (const [n, cs] of Object.entries(TASTEN)) neu[n] = cs.some((c) => this.neu.has(c));
    const l = { x: u('KeyD') - u('KeyA'), y: u('KeyW') - u('KeyS') }, r = { x: u('ArrowRight') - u('ArrowLeft'), y: u('ArrowUp') - u('ArrowDown') }; this.pfeil = { x: (this.neu.has('ArrowRight') ? 1 : 0) - (this.neu.has('ArrowLeft') ? 1 : 0), y: (this.neu.has('ArrowDown') ? 1 : 0) - (this.neu.has('ArrowUp') ? 1 : 0) };
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []; let pad = null; for (const p of pads) if (p?.connected && p.mapping === 'standard') { pad = p; break; } this.pad = pad;
    if (pad) { const a = pad.axes; const lx = tot(a[0]), ly = -tot(a[1]), rx = tot(a[2]), ry = -tot(a[3]); if (lx || ly || rx || ry || pad.buttons.some((b) => b.pressed)) this.letztes = 'gamepad'; l.x += lx; l.y += ly; r.x += rx; r.y += ry; for (const [n, i] of Object.entries(PAD)) if (pad.buttons[i]?.pressed) L[n] = true; const k = (n) => pad.buttons[PAD[n]]?.pressed && !this.alt['p' + n]; for (const n of ['oben', 'unten', 'links', 'rechts']) { if (k(n)) { if (n === 'oben') this.pfeil.y = -1; if (n === 'unten') this.pfeil.y = 1; if (n === 'links') this.pfeil.x = -1; if (n === 'rechts') this.pfeil.x = 1; } this.alt['p' + n] = pad.buttons[PAD[n]]?.pressed; } }
    this.xr = xr; this.hand = { links: null, rechts: null };
    if (xr) for (const s of ['links', 'rechts']) { const g = xr[s]?.gamepad; if (!g) continue; const b = (i) => g.buttons[i]?.pressed || false, ax = g.axes.length >= 4 ? [g.axes[2], g.axes[3]] : [g.axes[0] || 0, g.axes[1] || 0]; const o = { trigger: b(0), triggerWert: g.buttons[0]?.value || 0, griff: b(1), stick: b(3), a: b(4), b: b(5), x: tot(ax[0]), y: -tot(ax[1]) }; const v = this.alt['h' + s] || {}; o.triggerNeu = o.trigger && !v.trigger; o.triggerLos = !o.trigger && v.trigger; o.griffNeu = o.griff && !v.griff; o.griffLos = !o.griff && v.griff; this.alt['h' + s] = o; this.hand[s] = o; const z = s === 'links' ? l : r; z.x += o.x; z.y += o.y; }
    if (xr) { const h = this.hand; this.letztes = 'xr'; const R = h.rechts || {}, K = h.links || {}; L.aktion ||= !!R.a; L.ansicht ||= !!R.b; L.licht ||= !!K.a; L.menue ||= !!K.b; L.heim ||= !!K.stick; L.karte ||= !!R.stick; L.turbo ||= !!R.griff; L.scan ||= !!K.trigger; L.foto ||= !!R.trigger; }
    if (this.haendig === 'links') { const t = { ...l }; Object.assign(l, r); Object.assign(r, t); }
    const c = (o) => { o.x = Math.max(-1, Math.min(1, o.x)); o.y = Math.max(-1, Math.min(1, o.y)); }; c(l); c(r); this.links = l; this.rechts = r;
    this.kanten = {}; for (const n of Object.keys({ ...L, ...neu })) { this.kanten[n] = neu[n] || (L[n] && !this.alt[n]); } for (const n of Object.keys(L)) this.alt[n] = L[n]; for (const n of Object.keys(this.alt)) if (!(n in L) && !n.startsWith('h') && !n.startsWith('p')) this.alt[n] = false; this.log = L;
  }
  ende() { this.neu.clear(); this.maus.dx = this.maus.dy = 0; this.maus.klick = this.maus.los = false; this.maus.rad = 0; }
  gehalten(n) { return !!this.log[n]; }
  kante(n) { return !!this.kanten?.[n]; }
  /** Der Druck, der ein Menü schließt, darf im Spiel dahinter nichts auslösen */
  schluckeAlles() { this.kanten = {}; this.maus.klick = false; for (const h of Object.values(this.hand)) if (h) h.triggerNeu = h.griffNeu = false; }
  schlucke(...n) { for (const k of n) this.kanten[k] = false; }
  /** Beschriftung einer Taste passend zum zuletzt benutzten Gerät */
  name(n) { const X = { aktion: ['E', 'A', 'A'], ansicht: ['V', 'Y', 'B'], licht: ['L', 'X', 'X'], heim: ['R', 'L-Stick drücken', 'Linker Stick drücken'], turbo: ['Umschalt', 'RB', 'Rechte Grifftaste'], scan: ['Q', 'LB', 'Linker Trigger'], foto: ['F', 'RT', 'Rechter Trigger'], menue: ['Esc', 'Start', 'Y'], karte: ['M', 'Back', 'Rechter Stick drücken'], neustart: ['T', 'R-Stick drücken', 'Menü'], hoch: ['W', 'Linker Stick hoch', 'Linker Stick hoch'], flug: ['Pfeiltasten', 'Rechter Stick', 'Rechter Stick'], gier: ['A und D', 'Linker Stick seitlich', 'Linker Stick seitlich'] }; return X[n]?.[{ tastatur: 0, gamepad: 1, xr: 2 }[this.letztes]] || n; }
}
