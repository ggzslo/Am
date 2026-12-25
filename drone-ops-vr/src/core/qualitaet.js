// Grafikstufen. "auto" wählt auf dem Headset 'mittel', am Desktop 'hoch'.
export const STUFEN = {
  niedrig: { name: 'Niedrig', baumNah: 38, kraut: 36, krautAbstand: 1.5, regen: 500, schatten: 0, relief: false, sichtNah: 130, aufloesung: 0.8, foveation: 1, spiegel: false },
  mittel: { name: 'Mittel', baumNah: 55, kraut: 52, krautAbstand: 1.15, regen: 900, schatten: 1024, schattenReich: 38, relief: false, sichtNah: 170, aufloesung: 1, foveation: 0.8, spiegel: true },
  hoch: { name: 'Hoch', baumNah: 95, kraut: 84, krautAbstand: 0.85, regen: 1800, schatten: 2048, schattenReich: 60, schattenLive: true, relief: true, sichtNah: 330, aufloesung: 1.15, foveation: 0.4, spiegel: true }
};
export const istHeadset = () => typeof navigator !== 'undefined' && /OculusBrowser|Quest/i.test(navigator.userAgent);
export function waehleStufe(name) { return STUFEN[name] || STUFEN[istHeadset() ? 'mittel' : 'hoch']; }
