import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { BAU_EBENEN, BODEN_EBENEN } from './layers.js';

export const TEX = {};

// Fügt einzelne KTX2-Texturen gleicher Größe zu einem Textur-Array zusammen.
// So kommt fast die gesamte Welt mit einem einzigen Material aus.
function zuArray(texturen, srgb) {
  const t0 = texturen[0], tiefe = texturen.length;
  const mips = t0.mipmaps.map((m, i) => {
    const groesse = m.data.byteLength, data = new Uint8Array(groesse * tiefe);
    texturen.forEach((t, k) => data.set(new Uint8Array(t.mipmaps[i].data.buffer, t.mipmaps[i].data.byteOffset, groesse), k * groesse));
    return { data, width: m.width, height: m.height };
  });
  const a = new THREE.CompressedArrayTexture(mips, t0.image.width, t0.image.height, tiefe, t0.format, t0.type);
  a.wrapS = a.wrapT = THREE.RepeatWrapping;
  a.minFilter = THREE.LinearMipmapLinearFilter; a.magFilter = THREE.LinearFilter;
  a.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  a.needsUpdate = true;
  return a;
}

export function erzeugeLader(renderer) {
  const l = new KTX2Loader().setTranscoderPath('./basis/').detectSupport(renderer);
  l.setWorkerLimit(3);
  return l;
}

export async function ladeTexturen(lader, melde = () => {}) {
  const namen = [...BAU_EBENEN.map((n) => 'bau_' + n), ...BODEN_EBENEN.map((n) => 'boden_' + n), 'laub', 'rauschen'];
  let fertig = 0;
  const hole = (n) => lader.loadAsync(`./assets/tex/${n}.ktx2`).then((t) => { melde(++fertig / namen.length); return t; });
  const alle = await Promise.all(namen.map(hole));
  const nb = BAU_EBENEN.length, nd = BODEN_EBENEN.length;
  TEX.bau = zuArray(alle.slice(0, nb), true); TEX.bau.anisotropy = 4;
  TEX.boden = zuArray(alle.slice(nb, nb + nd), true); TEX.boden.anisotropy = 4;
  TEX.laub = alle[nb + nd]; TEX.laub.colorSpace = THREE.SRGBColorSpace; TEX.laub.anisotropy = 2;
  TEX.rauschen = alle[nb + nd + 1]; TEX.rauschen.wrapS = TEX.rauschen.wrapT = THREE.RepeatWrapping; TEX.rauschen.colorSpace = THREE.NoColorSpace; TEX.rauschen.needsUpdate = true;
  return TEX;
}

/** Leinwandtextur für Schilder, Bildschirme, Aufkleber */
export function leinwandTextur(b, h, zeichne) {
  if (typeof document === 'undefined') return new THREE.Texture();
  const c = document.createElement('canvas'); c.width = b; c.height = h;
  const g = c.getContext('2d'); zeichne(g, b, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData = { c, g, neu: (fn) => { fn(g, b, h); t.needsUpdate = true; } };
  return t;
}
