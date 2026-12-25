import * as THREE from 'three';
import { BAU_EBENEN, GLANZ } from './layers.js';
import { TEX } from './texturen.js';
const BAU = { get value() { return TEX.bau; } };

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Gemeinsame Uniforms aller Weltmaterialien. Eine Änderung wirkt überall.
export const U = {
  uSonne: { value: V3(0.4, 0.7, 0.3).normalize() }, uSonnenfarbe: { value: V3(1, 0.95, 0.85) },
  uZenit: { value: V3(0.2, 0.4, 0.7) }, uHorizont: { value: V3(0.6, 0.7, 0.8) }, uBodenlicht: { value: V3(0.12, 0.11, 0.09) },
  uUmgebung: { value: V3(0.4, 0.5, 0.6) },
  uNebel: { value: 0.0016 }, uNebelTief: { value: 0 }, uNebelY: { value: 0 },
  uZeit: { value: 0 }, uNacht: { value: 0 }, uNass: { value: 0 }, uSchnee: { value: 0 }, uWind: { value: new THREE.Vector4(1, 0, 0.4, 0) },
  uWolken: { value: 0.4 },
  uSchatten: { value: null }, uSchattenM: { value: new THREE.Matrix4() }, uSchattenAn: { value: 0 }, uPass: { value: 0 },
  uKegel: { value: new THREE.Vector4() }, uKegelR: { value: V3(0, 0, -1) }, uTorlicht: { value: new THREE.Vector4() }
};

export const HIMMEL_GLSL = /* glsl */`
uniform vec3 uSonne, uSonnenfarbe, uZenit, uHorizont, uBodenlicht, uUmgebung;
uniform float uNebel, uNebelTief, uNebelY, uZeit, uNacht, uNass, uSchnee, uSchattenAn, uPass, uWolken;
vec3 himmel(vec3 d) {
  float h = max(d.y, 0.0);
  float k = 1.0 - h; k *= k * k;
  vec3 c = mix(uZenit, uHorizont, k);
  float s = max(dot(d, uSonne), 0.0);
  c += uSonnenfarbe * (pow(s, 5.0) * 0.07 + pow(s, 48.0) * 0.13) * (0.35 + 0.65 * k);
  return mix(c, uBodenlicht * 0.8, smoothstep(0.0, -0.35, d.y));
}
uniform vec4 uKegel, uTorlicht; uniform vec3 uKegelR;
vec3 nahlicht(vec3 w, vec3 n) { // Scheinwerfer der Drohne und Schein des nächsten Tores
  vec3 r = vec3(0.0);
  if (uKegel.w > 0.0) { vec3 d = w - uKegel.xyz; float l = length(d); d /= max(l, 0.01); r += vec3(1.0, 0.93, 0.8) * uKegel.w * smoothstep(0.80, 0.96, dot(d, uKegelR)) * (0.35 + 0.65 * max(dot(n, -d), 0.0)) * smoothstep(0.1, 0.9, l) / (1.0 + l * l * 0.006); }
  if (uTorlicht.w > 0.0) { vec3 d = w - uTorlicht.xyz; float q = dot(d, d); r += vec3(1.0, 0.45, 0.13) * uTorlicht.w * (0.4 + 0.6 * max(dot(n, -d / sqrt(q + 0.01)), 0.0)) / (1.0 + q * 0.05); }
  return r;
}
vec3 mitNebel(vec3 c, vec3 w) {
  vec3 v = w - cameraPosition; float d = length(v); vec3 r = v / max(d, 0.001);
  float f = 1.0 - exp(-pow(d * uNebel, 1.35));
  float tief = uNebelTief * exp(-max(w.y - uNebelY, 0.0) * 0.16);
  f = max(f, 1.0 - exp(-d * tief));
  r.y = abs(r.y) * 0.25 + 0.015;
  return mix(c, himmel(normalize(r)), clamp(f, 0.0, 1.0));
}
`;
const SCHATTEN_GLSL = /* glsl */`
uniform highp sampler2DShadow uSchatten;
uniform mat4 uSchattenM;
float schatten(vec3 w, float nl) {
  if (uSchattenAn < 0.5) return 1.0;
  vec4 p = uSchattenM * vec4(w, 1.0);
  vec3 q = p.xyz * 0.5 + 0.5;
  vec2 e = abs(p.xy);
  if (max(e.x, e.y) > 1.0 || q.z > 1.0) return 1.0;
  float s = texture(uSchatten, vec3(q.xy, q.z - 0.0012 - 0.002 * (1.0 - nl)));
  return mix(s, 1.0, smoothstep(0.82, 1.0, max(e.x, e.y)));
}
`;
const ENDE = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
const glanzTabelle = BAU_EBENEN.map((n) => V3(...GLANZ[n]));

/** Universalmaterial für alle Bauteile der Welt: Textur-Array, gebackenes Licht, Glanz. */
export function bauMaterial({ dyn = false, lampen = null, relief = false, blitz = false } = {}) {
  const u = {
    ...U, uBau: BAU, uGlanz: { value: glanzTabelle },
    uLampen: { value: lampen || [V3(), V3(), V3(), V3()] },
    uDynSonne: { value: 1 }, uDynLampe: { value: V3() }, uFarbe: { value: V3(1, 1, 1) }, uDeck: { value: 1 }, uGlut: { value: 0 }
  };
  return new THREE.ShaderMaterial({
    uniforms: u, defines: { ...(dyn ? { DYN: 1 } : {}), ...(relief ? { RELIEF: 1 } : {}), NE: BAU_EBENEN.length },
    vertexShader: /* glsl */`
      attribute vec4 aTint, aDat, aLamp;
      uniform vec3 uLampen[4];
      varying vec2 vUv; varying vec3 vN, vW, vLampe; varying vec4 vTint; varying vec4 vDat;
      #ifdef USE_INSTANCING_COLOR
      #endif
      void main() {
        vUv = uv; vTint = aTint; vDat = aDat;
        vec4 p = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vTint.rgb *= instanceColor;
        #endif
        vec4 w = modelMatrix * p; vW = w.xyz; vN = mat3(modelMatrix) * n;
        vLampe = (uLampen[0] * aLamp.x + uLampen[1] * aLamp.y + uLampen[2] * aLamp.z + uLampen[3] * aLamp.w) * 4.0;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      precision highp sampler2DArray;
      uniform sampler2DArray uBau; uniform vec3 uGlanz[NE];
      uniform float uDynSonne, uDeck, uGlut; uniform vec3 uDynLampe, uFarbe;
      varying vec2 vUv; varying vec3 vN, vW, vLampe; varying vec4 vTint; varying vec4 vDat;
      ${HIMMEL_GLSL} ${SCHATTEN_GLSL}
      void main() {
        if (uPass > 0.5) { gl_FragColor = vec4(1.0); return; }
        float eb = floor(vDat.x + 0.5);
        vec4 t = texture(uBau, vec3(vUv, eb));
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 V = normalize(cameraPosition - vW);
        #ifdef RELIEF
          vec3 dx = dFdx(vW), dy = dFdy(vW); float hx = dFdx(t.a), hy = dFdy(t.a);
          vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
          vec3 gr = sign(det) * (hx * r1 + hy * r2);
          n = normalize(abs(det) * n - gr * 0.006);
        #endif
        vec3 alb = t.rgb * vTint.rgb * uFarbe;
        float ao = vTint.a, sm = vDat.z / 255.0 * uDynSonne;
        float oben = max(n.y, 0.0);
        alb = mix(alb, vec3(0.78, 0.8, 0.85), uSchnee * smoothstep(0.55, 0.85, n.y) * sm * 0.95);
        float nass = uNass * sm; alb *= 1.0 - nass * 0.35;
        float nl = max(dot(n, uSonne), 0.0);
        float s = sm > 0.01 ? schatten(vW, nl) * sm : 0.0;
        vec3 amb = mix(uBodenlicht, uUmgebung, n.y * 0.5 + 0.5) * ao * mix(0.1, 1.0, sm);
        vec3 lampe = vLampe + uDynLampe * (0.65 + 0.35 * n.y) + nahlicht(vW, n);
        vec3 c = alb * (amb + lampe + uSonnenfarbe * nl * s);
        vec3 g = uGlanz[int(eb)]; float gm = t.a * vDat.w / 128.0;
        float fr = pow(1.0 - max(dot(n, V), 0.0), 4.0);
        vec3 R = reflect(-V, n);
        vec3 innen = lampe * mix(0.25, 1.5, smoothstep(0.0, 0.9, R.y));
        vec3 refl = mix(innen, himmel(R) * (0.45 + 0.55 * ao), sm);
        float rs = clamp((g.x + fr * 0.35 * step(0.03, g.x)) * gm + nass * oben * 0.22, 0.0, 0.95);
        c = mix(c, refl * mix(vec3(1.0), min(alb * 1.7, vec3(1.0)), step(0.45, g.x) * (1.0 - step(0.7, g.x))), rs);
        float gl = pow(max(dot(n, normalize(V + uSonne)), 0.0), g.z) * g.y * gm * s; c += uSonnenfarbe * gl;
        float glow = vDat.y; float gi = glow > 127.5 ? (glow - 128.0) / 127.0 * uNacht : glow / 127.0;
        c += vTint.rgb * uFarbe * gi * 2.6 + uGlut * uFarbe;
        gl_FragColor = vec4(mitNebel(c, vW), uDeck);
        ${ENDE}
      }`
  });
}

/** Gelände: drei bis vier Bodenschichten nach gebackener Karte (Pfad, Zweitboden, Umgebungsverdeckung). */
export function bodenMaterial({ schichten, karte, groesse, kachel = 2.6, farbton = [1, 1, 1] }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uBoden: { value: TEX.boden }, uKarte: { value: karte }, uRausch: { value: TEX.rauschen }, uSchicht: { value: new THREE.Vector4(...schichten) }, uGroesse: { value: groesse }, uKachel: { value: 1 / kachel }, uTon: { value: V3(...farbton) } },
    vertexShader: /* glsl */`
      varying vec3 vW, vN;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      precision highp sampler2DArray;
      uniform sampler2DArray uBoden; uniform sampler2D uKarte, uRausch; uniform vec4 uSchicht; uniform float uGroesse, uKachel; uniform vec3 uTon;
      varying vec3 vW, vN;
      ${HIMMEL_GLSL} ${SCHATTEN_GLSL}
      void main() {
        if (uPass > 0.5) { gl_FragColor = vec4(1.0); return; }
        vec2 k = vW.xz / uGroesse + 0.5; vec2 uv = vW.xz * uKachel;
        vec3 ka = texture2D(uKarte, k).rgb;
        vec2 aus = abs(k - 0.5); float rand = smoothstep(0.485, 0.5, max(aus.x, aus.y)); ka = mix(ka, vec3(0.0, 0.0, 1.0), rand);
        vec3 n = normalize(vN);
        float makro = texture2D(uRausch, vW.xz * 0.0061).r, mittel = texture2D(uRausch, vW.xz * 0.037 + 0.3).g;
        vec4 a = texture(uBoden, vec3(uv, uSchicht.x));
        vec4 fern = texture(uBoden, vec3(uv * 0.23 + 0.17, uSchicht.x));
        float dist = length(vW - cameraPosition);
        a = mix(a, fern, 0.12 + 0.55 * smoothstep(6.0, 60.0, dist));
        vec4 b = texture(uBoden, vec3(uv * 1.13, uSchicht.y));
        vec4 c0 = texture(uBoden, vec3(uv * 0.91 + 0.37, uSchicht.z));
        float wb = smoothstep(0.28, 0.72, ka.r + (b.a - a.a) * 0.45 * step(0.03, ka.r));
        float wc = smoothstep(0.3, 0.7, ka.g + (c0.a - a.a) * 0.4 * step(0.03, ka.g));
        vec3 alb = mix(mix(a.rgb, c0.rgb, wc), b.rgb, wb);
        float steil = smoothstep(0.80, 0.66, n.y + (mittel - 0.5) * 0.12);
        if (steil > 0.01) { vec3 an = abs(n); vec4 f = texture(uBoden, vec3((an.x > an.z ? vW.zy : vW.xy) * uKachel * 0.8, uSchicht.w)); alb = mix(alb, f.rgb, steil); }
        alb *= uTon * (0.72 + makro * 0.56) * (0.86 + mittel * 0.28);
        alb = mix(alb, vec3(0.80, 0.82, 0.87), uSchnee * smoothstep(0.5, 0.75, n.y + mittel * 0.2) * (1.0 - wb * 0.35));
        float pfuetze = uNass * smoothstep(0.5, 0.95, ka.r) * smoothstep(0.56, 0.68, texture2D(uRausch, vW.xz * 0.11).r);
        alb *= 1.0 - uNass * 0.38;
        float nl = max(dot(n, uSonne), 0.0);
        float s = schatten(vW, nl) * mix(ka.b, 1.0, 0.35 + rand);
        vec3 c = alb * (mix(uBodenlicht, uUmgebung, n.y * 0.5 + 0.5) * (ka.b * 0.75 + 0.25) + uSonnenfarbe * nl * s + nahlicht(vW, n));
        if (pfuetze > 0.01) { vec3 V = normalize(vW - cameraPosition); vec3 R = reflect(V, vec3(0.0, 1.0, 0.0)); float fr = 0.12 + 0.88 * pow(1.0 - max(R.y, 0.0), 4.0); c = mix(c, c * 0.55 + himmel(R) * fr, pfuetze); }
        gl_FragColor = vec4(mitNebel(c, vW), 1.0);
        ${ENDE}
      }`
  });
}

const WIND_GLSL = /* glsl */`
uniform vec4 uWind;
vec3 windVersatz(vec3 w, float k, float phase) {
  float t = uZeit * (1.1 + uWind.z * 0.8);
  float b = sin(t + w.x * 0.08 + w.z * 0.11 + phase) * 0.6 + sin(t * 2.3 + w.x * 0.31 + phase * 2.0) * 0.25;
  float f = sin(t * 5.1 + w.x * 1.7 + w.z * 1.3 + w.y * 2.0) * 0.12;
  return vec3(uWind.x, 0.0, uWind.y) * (b + 0.5 + f) * k * uWind.z + vec3(f, f * 0.5, f) * k * 0.3;
}
`;
const PFLANZENLICHT = /* glsl */`
vec3 pflanzenlicht(vec3 alb, vec3 n, vec3 w, float ao) {
  alb = mix(alb, vec3(0.78, 0.8, 0.84), uSchnee * smoothstep(0.1, 0.8, n.y) * 0.8);
  alb *= 1.0 - uNass * 0.22;
  vec3 V = normalize(cameraPosition - w);
  float nl = max(dot(n, uSonne) * 0.7 + 0.3, 0.0), s = schatten(w, 0.6);
  float durch = pow(max(dot(-V, uSonne), 0.0), 3.0) * 0.55;
  return alb * (mix(uBodenlicht, uUmgebung, n.y * 0.5 + 0.5) * ao + uSonnenfarbe * (nl + durch) * s * (0.35 + 0.65 * ao) + nahlicht(w, n) * 0.8);
}
`;
/** Bäume nah: Instanzen mit eigenen Attributen. aOrt = xyz + Höhe, aArt = cos, sin, Farbton, Breite */
export function baumMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...U, uLaub: { value: TEX.laub }, uBau: BAU },
    vertexShader: /* glsl */`
      attribute vec4 aOrt, aArt; attribute vec3 aDet; // aDet: Biegung, AO, Rinde(1)/Laub(0)
      varying vec2 vUv; varying vec3 vN, vW; varying vec3 vD; varying float vTon;
      ${HIMMEL_GLSL} ${WIND_GLSL}
      void main() {
        vUv = uv; vD = aDet; vTon = aArt.z;
        vec3 p = position * vec3(aArt.w, aOrt.w, aArt.w); vec3 n = normal;
        p.xz = mat2(aArt.x, -aArt.y, aArt.y, aArt.x) * p.xz; n.xz = mat2(aArt.x, -aArt.y, aArt.y, aArt.x) * n.xz;
        vec3 w = p + aOrt.xyz; w += windVersatz(aOrt.xyz + position * 3.0, aDet.x * 0.5, aArt.x * 6.0);
        vW = w; vN = n; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      precision highp sampler2DArray;
      uniform sampler2D uLaub; uniform sampler2DArray uBau;
      varying vec2 vUv; varying vec3 vN, vW; varying vec3 vD; varying float vTon;
      ${HIMMEL_GLSL} ${SCHATTEN_GLSL} ${PFLANZENLICHT}
      void main() {
        vec4 t; vec3 n = normalize(vN);
        if (vD.z > 0.5) { t = texture(uBau, vec3(vUv, 15.0)); t.a = 1.0; if (vD.z > 1.5) t.rgb = mix(vec3(0.62, 0.6, 0.56), t.rgb * 0.7, smoothstep(0.42, 0.3, t.r + 0.12)); }
        else { t = texture2D(uLaub, vUv); float d = length(vW - cameraPosition); if (t.a < mix(0.45, 0.22, smoothstep(8.0, 60.0, d))) discard; t.rgb *= mix(vec3(0.82, 0.9, 0.85), vec3(1.14, 1.06, 0.92), vTon); }
        if (uPass > 0.5) { gl_FragColor = vec4(1.0); return; }
        gl_FragColor = vec4(mitNebel(pflanzenlicht(t.rgb, n, vW, vD.y), vW), 1.0);
        ${ENDE}
      }`
  });
}
/** Bäume fern: zur Kamera gedrehte Tafeln aus zur Laufzeit gerenderten Baumbildern */
export function fernbaumMaterial(atlas, spalten) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...U, uAtlas: { value: atlas }, uSpalten: { value: spalten } },
    vertexShader: /* glsl */`
      attribute vec4 aOrt, aArt; attribute float aFeld;
      uniform float uSpalten; varying vec2 vUv; varying vec3 vW, vN; varying float vTon, vH;
      ${HIMMEL_GLSL}
      void main() {
        vec3 z = normalize(vec3(cameraPosition.x - aOrt.x, 0.0, cameraPosition.z - aOrt.z)); vec3 x = vec3(z.z, 0.0, -z.x);
        vec3 w = aOrt.xyz + x * position.x * aArt.w + vec3(0.0, position.y * aOrt.w, 0.0);
        float spiegel = aArt.x > 0.0 ? uv.x : 1.0 - uv.x;
        vUv = vec2((aFeld + spiegel) / uSpalten, uv.y); vW = w; vTon = aArt.z; vH = uv.y;
        vN = normalize(z * 0.55 + x * position.x * 1.6 + vec3(0.0, 0.5, 0.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uAtlas; varying vec2 vUv; varying vec3 vW, vN; varying float vTon, vH;
      ${HIMMEL_GLSL} ${SCHATTEN_GLSL} ${PFLANZENLICHT}
      void main() {
        vec4 t = texture2D(uAtlas, vUv); if (t.a < 0.3) discard;
        if (uPass > 0.5) { gl_FragColor = vec4(1.0); return; }
        t.rgb /= max(t.a, 0.3);
        vec3 c = t.rgb * mix(vec3(0.82, 0.9, 0.85), vec3(1.14, 1.06, 0.92), vTon);
        gl_FragColor = vec4(mitNebel(pflanzenlicht(c, normalize(vN), vW, 0.45 + 0.55 * vH), vW), 1.0);
        ${ENDE}
      }`
  });
}
/** Gras, Farn, Schilf: Büschel um die Kamera, am Rand sanft ausgeblendet */
export function krautMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...U, uLaub: { value: TEX.laub }, uReich: { value: 34 } },
    vertexShader: /* glsl */`
      attribute vec4 aOrt, aArt; attribute vec4 aFeld; // aFeld: Atlasrechteck
      uniform float uReich; varying vec2 vUv; varying vec3 vW, vN; varying float vH, vTon;
      ${HIMMEL_GLSL} ${WIND_GLSL}
      void main() {
        float d = distance(cameraPosition.xz, aOrt.xz); float k = 1.0 - smoothstep(uReich * 0.7, uReich, d);
        vec3 p = position * vec3(aArt.w, aOrt.w * k, aArt.w);
        p.xz = mat2(aArt.x, -aArt.y, aArt.y, aArt.x) * p.xz;
        vec3 w = p + aOrt.xyz; w += windVersatz(aOrt.xyz, uv.y * uv.y * aOrt.w * 0.22, aArt.x * 5.0);
        vH = uv.y; vTon = aArt.z; vUv = vec2(aFeld.x + uv.x * aFeld.z, aFeld.y + (1.0 - uv.y) * aFeld.w); vW = w; vN = vec3(0.0, 1.0, 0.0);
        gl_Position = k < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uLaub; varying vec2 vUv; varying vec3 vW, vN; varying float vH, vTon;
      ${HIMMEL_GLSL} ${SCHATTEN_GLSL} ${PFLANZENLICHT}
      void main() {
        vec4 t = texture2D(uLaub, vUv); if (t.a < 0.4) discard;
        gl_FragColor = vec4(mitNebel(pflanzenlicht(t.rgb * mix(vec3(0.85, 0.88, 0.8), vec3(1.1, 1.05, 0.9), vTon), vN, vW, 0.3 + 0.7 * vH), vW), 1.0);
        ${ENDE}
      }`
  });
}
/** Wasser mit Umgebungsspiegelung (einmal je Lichtstimmung aufgenommen) und bewegten Wellen */
export function wasserMaterial({ tief = [0.02, 0.05, 0.045], flach = [0.09, 0.13, 0.09], welle = 1, fluss = [0, 0], tiefe = null, groesse = 1024 }) {
  return new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...U, uRausch: { value: TEX.rauschen }, uSpiegel: { value: null }, uSpiegelAn: { value: 0 }, uTief: { value: V3(...tief) }, uFlach: { value: V3(...flach) }, uWelle: { value: welle }, uFluss: { value: new THREE.Vector2(...fluss) }, uTiefe: { value: tiefe }, uGroesse: { value: groesse } },
    vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uRausch, uTiefe; uniform samplerCube uSpiegel; uniform float uSpiegelAn, uWelle, uGroesse; uniform vec3 uTief, uFlach; uniform vec2 uFluss; varying vec3 vW;
      ${HIMMEL_GLSL} ${SCHATTEN_GLSL}
      void main() {
        if (uPass > 0.5) discard;
        vec2 p = vW.xz + uFluss * uZeit;
        vec2 a = texture2D(uRausch, p * 0.055 + uZeit * vec2(0.012, 0.007)).ba - 0.5, b = texture2D(uRausch, p * 0.021 - uZeit * vec2(0.006, 0.009)).ba - 0.5, f = texture2D(uRausch, p * 0.19 + uZeit * vec2(-0.03, 0.022)).ba - 0.5;
        float d = length(vW - cameraPosition), nah = exp(-d * 0.012);
        vec2 q = (a * 0.6 + b * 0.7 + f * 0.55 * nah) * 0.3 * uWelle;
        vec3 n = normalize(vec3(q.x, 1.0, q.y)), V = normalize(cameraPosition - vW);
        if (V.y < 0.0) n = -n;
        vec3 R = reflect(-V, n); R.y = abs(R.y);
        float fr = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
        vec3 sp = himmel(R); if (uSpiegelAn > 0.5) { vec4 s = textureCube(uSpiegel, vec3(-R.x, R.y, R.z)); sp = mix(sp, s.rgb, 0.92); }
        float t = texture2D(uTiefe, vW.xz / uGroesse + 0.5).r * 8.0;
        vec3 grund = mix(uFlach, uTief, clamp(t * 0.45, 0.0, 1.0)) * (uUmgebung * 1.4 + uSonnenfarbe * max(uSonne.y, 0.0));
        vec3 c = mix(grund, sp, clamp(fr * 1.05, 0.0, 1.0));
        float g = pow(max(dot(R, uSonne), 0.0), 260.0) * 2.2 + pow(max(dot(R, uSonne), 0.0), 40.0) * 0.10; c += uSonnenfarbe * g * schatten(vW, 1.0);
        float ufer = smoothstep(0.0, 0.7, t); float schaum = (1.0 - smoothstep(0.05, 0.55, t + (a.x + f.y) * 0.9)) * 0.35 * uWelle; c += schaum * (uUmgebung + uSonnenfarbe * 0.5);
        gl_FragColor = vec4(mitNebel(c, vW), mix(0.35, 0.96, ufer) + fr * 0.2);
        ${ENDE}
      }`
  });
}
export function himmelMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...U, uRausch: { value: TEX.rauschen }, uMond: { value: V3(-0.4, 0.5, -0.6).normalize() } },
    vertexShader: `varying vec3 vR; void main() { vR = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uRausch; uniform vec3 uMond; varying vec3 vR;
      ${HIMMEL_GLSL}
      float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      void main() {
        if (uPass > 0.5) discard;
        vec3 d = normalize(vR); vec3 c = himmel(d);
        float s = max(dot(d, uSonne), 0.0);
        c += uSonnenfarbe * smoothstep(0.99955, 0.99985, s) * 7.0 * (1.0 - uWolken * 0.75);
        if (uNacht > 0.02 && d.y > 0.0) {
          vec3 g = d * 210.0, z = floor(g); float r = h31(z); vec3 f = fract(g) - 0.5;
          float st = step(0.9965, r) * smoothstep(0.42, 0.05, length(f)) * (0.35 + 0.9 * h31(z + 7.0)) * (0.75 + 0.25 * sin(uZeit * 2.0 + r * 900.0));
          float mw = texture2D(uRausch, d.xz * 0.8).r * exp(-abs(dot(d, normalize(vec3(0.5, 0.35, 0.7)))) * 5.0);
          c += (vec3(0.85, 0.92, 1.0) * st + vec3(0.03, 0.035, 0.05) * mw) * uNacht * smoothstep(0.0, 0.25, d.y) * (1.0 - uWolken * 0.9);
          float m = dot(d, uMond); vec2 mk = d.xy * 30.0;
          c += vec3(0.85, 0.88, 0.92) * smoothstep(0.99965, 0.99975, m) * (0.7 + 0.5 * texture2D(uRausch, mk * 0.02).r) * uNacht * 0.9;
          c += vec3(0.1, 0.12, 0.16) * pow(max(m, 0.0), 90.0) * uNacht;
        }
        if (d.y > 0.01) {
          vec2 p = d.xz / (d.y + 0.12); vec2 v = uZeit * vec2(0.0016, 0.0009);
          float w1 = texture2D(uRausch, p * 0.11 + v).r, w2 = texture2D(uRausch, p * 0.29 + v * 2.2).g, w3 = texture2D(uRausch, p * 0.83 + v * 3.0).r;
          float w = w1 * 0.62 + w2 * 0.26 + w3 * 0.12;
          float dk = smoothstep(0.66 - uWolken * 0.5, 0.86 - uWolken * 0.42, w) * smoothstep(0.01, 0.22, d.y);
          float l = texture2D(uRausch, p * 0.11 + v + uSonne.xz * 0.018).r;
          float hell = clamp(0.62 + (w1 - l) * 2.4, 0.2, 1.25);
          vec3 wf = (uUmgebung * 0.85 + uHorizont * 0.35) * mix(0.75, 1.0, hell) + uSonnenfarbe * (0.32 * hell * (1.0 - uWolken * 0.6) + pow(s, 10.0) * 0.35);
          c = mix(c, wf, dk * (0.55 + uWolken * 0.4));
        }
        gl_FragColor = vec4(c, 1.0);
        ${ENDE}
      }`
  });
}
export function glasMaterial({ farbe = [0.5, 0.6, 0.62], deck = 0.16, innen = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uFarbe: { value: V3(...farbe) }, uDeck: { value: deck }, uInnen: { value: innen ? 1 : 0 } },
    vertexShader: `varying vec3 vN, vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uFarbe; uniform float uDeck, uInnen; varying vec3 vN, vW; ${HIMMEL_GLSL}
      void main() { if (uPass > 0.5) discard; vec3 n = normalize(vN), V = normalize(cameraPosition - vW); if (dot(n, V) < 0.0) n = -n;
        vec3 R = reflect(-V, n); float fr = 0.05 + 0.7 * pow(1.0 - dot(n, V), 4.0);
        vec3 c = uFarbe * uUmgebung * 0.6 + himmel(R) * fr * 1.2 + uSonnenfarbe * pow(max(dot(R, uSonne), 0.0), 120.0);
        gl_FragColor = vec4(mitNebel(c, vW), clamp(uDeck + fr, 0.0, 0.9)); ${ENDE} }`
  });
}
/** Selbstleuchtend mit Nebel: Tore, Markierungen, Lampenkörper */
export function leuchtMaterial({ farbe = 0xff6a13, staerke = 1.6, deck = 1, additiv = false, doppelt = false } = {}) {
  const f = new THREE.Color(farbe);
  return new THREE.ShaderMaterial({
    transparent: deck < 1 || additiv, depthWrite: deck >= 1 && !additiv, side: doppelt ? THREE.DoubleSide : THREE.FrontSide, blending: additiv ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...U, uFarbe: { value: V3(f.r, f.g, f.b) }, uStaerke: { value: staerke }, uDeck: { value: deck } },
    vertexShader: `varying vec3 vW, vN; void main() { vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      vec4 w = modelMatrix * p; vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`uniform vec3 uFarbe; uniform float uStaerke, uDeck; varying vec3 vW, vN; ${HIMMEL_GLSL}
      void main() { if (uPass > 0.5) discard; float r = 0.65 + 0.35 * abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        vec3 c = uFarbe * uStaerke * r; ${additiv ? 'float d = length(vW - cameraPosition); c *= exp(-pow(d * uNebel, 1.35));' : 'c = mitNebel(c, vW);'} gl_FragColor = vec4(c, uDeck); ${ENDE} }`
  });
}
/** Beleuchtete Tafel (Schilder, Aufkleber) */
export function tafelMaterial(tex, { leuchtet = 0, durch = false, innen = 0 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: durch, side: THREE.DoubleSide, uniforms: { ...U, uBild: { value: tex }, uLeucht: { value: leuchtet }, uInnen: { value: innen } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `varying vec2 vUv; varying vec3 vW, vN; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`uniform sampler2D uBild; uniform float uLeucht, uInnen; varying vec2 vUv; varying vec3 vW, vN; ${HIMMEL_GLSL} ${SCHATTEN_GLSL}
      void main() { if (uPass > 0.5) discard; vec4 t = texture2D(uBild, vUv); if (t.a < 0.05) discard; vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        float nl = max(dot(n, uSonne), 0.0); vec3 l = mix(uUmgebung * 0.9 + uSonnenfarbe * nl * schatten(vW, nl), vec3(uInnen), step(0.001, uInnen));
        gl_FragColor = vec4(mitNebel(t.rgb * (l + uLeucht), vW), t.a); ${ENDE} }`
  });
}
/** Regen und Schnee: reine Vertex-Animation in einem Würfel um die Kamera */
export function niederschlagMaterial(schnee) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uMenge: { value: 1 }, uDach: { value: 999 } },
    vertexShader: /* glsl */`
      attribute vec3 aZ; uniform vec4 uWind; uniform float uMenge; varying float vA; varying vec2 vQ; ${HIMMEL_GLSL}
      void main() {
        vec3 K = vec3(22.0, 16.0, 22.0); float v = ${schnee ? '1.1 + aZ.x * 0.6' : '11.0 + aZ.x * 4.0'};
        vec3 w = aZ * K; w.y -= uZeit * v; w.xz += uWind.xy * uWind.z * uZeit * ${schnee ? '1.2' : '3.0'};
        ${schnee ? 'w.x += sin(uZeit * 0.8 + aZ.z * 40.0) * 0.5; w.z += cos(uZeit * 0.7 + aZ.x * 40.0) * 0.5;' : ''}
        w = mod(w - cameraPosition + K * 0.5, K) - K * 0.5 + cameraPosition;
        vec3 z = normalize(cameraPosition - w); vec3 x = normalize(vec3(z.z, 0.0, -z.x)); vQ = uv;
        ${schnee ? 'w += (x * position.x + cross(z, x) * position.y) * 0.022;' : 'w += x * position.x * 0.006 + (vec3(0.0, 1.0, 0.0) - vec3(uWind.x, 0.0, uWind.y) * uWind.z * 0.22) * position.y * 0.38;'}
        float d = distance(w, cameraPosition); vA = smoothstep(0.35, 1.5, d) * smoothstep(11.0, 6.0, d) * step(fract(aZ.x * 71.0 + aZ.z * 13.0), uMenge);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`varying float vA; varying vec2 vQ; ${HIMMEL_GLSL}
      void main() { if (uPass > 0.5) discard; float a = vA * ${schnee ? 'smoothstep(0.5, 0.15, length(vQ - 0.5)) * 0.85' : '(1.0 - abs(vQ.y - 0.5) * 2.0) * 0.32'}; if (a < 0.01) discard; gl_FragColor = vec4((uUmgebung * 1.3 + uHorizont * 0.5) * ${schnee ? '1.2' : '1.0'}, a); ${ENDE} }`
  });
}
/** Lichtstrahlen zwischen Bäumen am Morgen und Abend */
export function strahlenMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uKraft: { value: 0 } },
    vertexShader: /* glsl */`attribute vec4 aOrt; varying vec2 vQ; varying float vA; ${HIMMEL_GLSL}
      void main() { vec3 a = uSonne; vec3 m = aOrt.xyz + a * (position.y + 0.5) * 17.0; vec3 v = normalize(cameraPosition - m); vec3 q = normalize(cross(a, v)); vec3 w = m + q * position.x * aOrt.w; vQ = uv;
        float d = distance(cameraPosition, aOrt.xyz); vA = smoothstep(2.0, 8.0, d) * smoothstep(46.0, 24.0, d) * (0.6 + 0.4 * sin(uZeit * 0.4 + aOrt.x)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: `uniform float uKraft; varying vec2 vQ; varying float vA; ${HIMMEL_GLSL} void main() { if (uPass > 0.5) discard; float q = 1.0 - abs(vQ.x - 0.5) * 2.0; float a = q * q * smoothstep(0.0, 0.25, vQ.y) * smoothstep(1.0, 0.4, vQ.y) * vA * uKraft; gl_FragColor = vec4(uSonnenfarbe * a * 0.11, 1.0); ${ENDE} }`
  });
}
export function fleckMaterial(farbe = 0x000000, deck = 0.45) {
  const f = new THREE.Color(farbe);
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { ...U, uFarbe: { value: V3(f.r, f.g, f.b) }, uDeck: { value: deck } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uFarbe; uniform float uDeck, uPass; varying vec2 vUv; void main() { if (uPass > 0.5) discard; float a = smoothstep(0.5, 0.1, length(vUv - 0.5)) * uDeck; gl_FragColor = vec4(uFarbe, a);
#include <colorspace_fragment>
}` });
}
/** Fallendes Wasser: Streckenbauteil und Wasserfälle der Berglandschaft */
let fallMat; export const fallMaterial = () => fallMat ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uR: { value: TEX.rauschen } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'uniform float uZeit; uniform vec3 uUmgebung,uSonnenfarbe; uniform sampler2D uR; varying vec2 u; void main(){float n=texture2D(uR,vec2(u.x*1.3,u.y*0.35+uZeit*0.55)).r, m=texture2D(uR,vec2(u.x*3.1+0.3,u.y*0.7+uZeit*0.9)).g; float a=smoothstep(0.25,0.85,n*0.7+m*0.5); vec3 c=(uUmgebung*1.1+uSonnenfarbe*0.14)*(0.75+0.5*m); gl_FragColor=vec4(c,(0.22+a*0.6)*smoothstep(0.0,0.05,u.x)*smoothstep(1.0,0.95,u.x));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
