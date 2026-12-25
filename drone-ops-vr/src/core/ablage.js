// Größere Daten (Geisterflüge, Fotos) in IndexedDB; fällt ohne Datenbank auf den Arbeitsspeicher zurück.
const ram = new Map(); let db = null, versuch = null;
function oeffne() { return versuch ||= new Promise((ok) => { if (typeof indexedDB === 'undefined') return ok(null); try { const r = indexedDB.open('droneops', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); }; r.onsuccess = () => ok(db = r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); } catch { ok(null); } }); }
const tx = (art, fn) => new Promise((ok, no) => { const t = db.transaction('kv', art), r = fn(t.objectStore('kv')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export async function lege(k, v) { await oeffne(); ram.set(k, v); if (db) try { await tx('readwrite', (s) => s.put(v, k)); } catch { /* Speicher voll: bleibt für diese Sitzung im RAM */ } }
export async function hole(k) { await oeffne(); if (ram.has(k)) return ram.get(k); if (db) try { return await tx('readonly', (s) => s.get(k)); } catch { return undefined; } }
export async function entferne(k) { await oeffne(); ram.delete(k); if (db) try { await tx('readwrite', (s) => s.delete(k)); } catch { /* nichts zu tun */ } }
