// webhafen – 3D logo intro (5 s, 24 fps)
// Deterministic renderer: window.renderFrame(t) draws the frame at time t (seconds).
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const Q = new URLSearchParams(location.search);
const W = +(Q.get('w') || 3840);
const H = +(Q.get('h') || 2160);
const MSAA = +(Q.get('msaa') ?? 4);

// ---------------------------------------------------------------------------
// helpers
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const sstep = (x) => x * x * (3 - 2 * x);
const inOutSine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
const outCubic = (x) => 1 - Math.pow(1 - x, 3);
const inOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, x) => a + (b - a) * x;

// ---------------------------------------------------------------------------
// renderer
const canvas = document.getElementById('c');
canvas.width = W; canvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, alpha: false });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.transmissionResolutionScale = 0.5;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 6000);
const LOOK = new THREE.Vector3(0, 2.783, 0);

// ---------------------------------------------------------------------------
// shared sky function (linear HDR)
const SKY_GLSL = /* glsl */`
uniform float uGlow;
vec3 skyColor(vec3 d){
  float e = d.y;
  float az = atan(d.x, -d.z);
  vec3 top = vec3(0.0012, 0.0024, 0.0085);
  vec3 mid = vec3(0.0030, 0.0062, 0.0210);
  vec3 hor = vec3(0.0060, 0.0120, 0.0400);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.10, e));
  c = mix(c, top, smoothstep(0.08, 0.55, e));
  c = mix(c, hor * 0.6, smoothstep(0.0, -0.02, e));
  float g = uGlow;
  // broad blue haze on the horizon, strongest in the centre
  float band = exp(-abs(e) * 22.0);
  float spot = exp(-az * az * 2.2);
  c += g * vec3(0.0035, 0.0110, 0.0520) * band * (0.30 + 1.5 * spot);
  // tight luminous horizon line
  c += g * vec3(0.040, 0.110, 0.520) * exp(-abs(e) * 320.0) * exp(-az * az * 7.0);
  // soft halo above the horizon (behind the logo)
  c += g * vec3(0.0030, 0.0080, 0.0320) * exp(-(az * az * 3.0 + e * e * 40.0));
  return c;
}`;

// sky dome
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: { uGlow: { value: 0 } },
  vertexShader: /* glsl */`
    varying vec3 vDir;
    void main(){
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vDir = normalize(wp.xyz - vec3(0.0, 0.0, 0.0));
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: /* glsl */`
    ${SKY_GLSL}
    varying vec3 vDir;
    void main(){ gl_FragColor = vec4(skyColor(normalize(vDir)), 1.0); }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 64, 48), skyMat);
sky.renderOrder = -100;
scene.add(sky);

// ---------------------------------------------------------------------------
// environment map for metal / glass reflections (custom studio, navy + blue)
function buildEnvironment() {
  const s = new THREE.Scene();
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `varying vec3 vP; void main(){
      vec3 d = normalize(vP);
      float e = d.y;
      vec3 c = mix(vec3(0.010,0.018,0.050), vec3(0.002,0.004,0.014), smoothstep(0.0,0.8,e));
      c = mix(c, vec3(0.001,0.002,0.006), smoothstep(0.0,-0.5,e));
      // blue horizon behind the logo
      c += vec3(0.02,0.07,0.36) * exp(-abs(e)*16.0) * smoothstep(0.1,-0.8,d.z);
      // studio wall behind the camera: bright upper softbox with a crisp lower edge,
      // softer silver band below it (gives chrome its horizon line and silver its body)
      float az = atan(d.x, d.z);
      float azF = exp(-az*az*1.1);
      float front = smoothstep(-0.1, 0.5, d.z);
      c += front * azF * vec3(0.86,0.90,1.0) * 1.05 * smoothstep(0.095,0.105,e) * (1.0 - smoothstep(0.30,0.60,e));
      c += front * azF * vec3(0.10,0.13,0.22) * smoothstep(-0.01,0.01,e) * (1.0 - smoothstep(0.095,0.105,e));
      float lowB = smoothstep(-0.40,-0.02,e) * (1.0 - smoothstep(-0.01,0.01,e));
      c += front * azF * vec3(0.50,0.52,0.57) * 0.75 * lowB;
      c += front * exp(-az*az*0.6) * vec3(0.95,0.97,1.0) * 1.7 * exp(-pow((e + 0.060) / 0.016, 2.0));
      c += front * exp(-az*az*0.6) * vec3(0.60,0.70,1.0) * 0.5 * exp(-pow((e + 0.135) / 0.010, 2.0));
      gl_FragColor = vec4(c,1.0);} `,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(60, 128, 64), domeMat));
  const panel = (w, h, pos, col, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); return m;
  };
  // overhead key
  panel(40, 10, [0, 40, 12], [0.92, 0.95, 1.0], 2.0);
  // tall white strips left / right (chrome streaks)
  panel(2.4, 40, [-32, 4, 14], [1, 1, 1], 6.0);
  panel(2.4, 40, [32, 4, 14], [1, 1, 1], 6.0);
  panel(1.2, 40, [-20, 4, 36], [0.85, 0.9, 1.0], 3.0);
  panel(1.2, 40, [20, 4, 36], [0.85, 0.9, 1.0], 3.0);
  // electric blue rims from behind
  panel(4, 36, [-26, 3, -26], [0.12, 0.32, 1.0], 8.0);
  panel(4, 36, [26, 3, -26], [0.12, 0.32, 1.0], 8.0);
  panel(90, 2.0, [0, 0.5, -48], [0.10, 0.30, 1.0], 5.0);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.0, 0.1, 200).texture;
  pm.dispose();
  return tex;
}
scene.environment = buildEnvironment();
scene.environmentIntensity = 1.0;

// ---------------------------------------------------------------------------
// logo geometry (traced from the original artwork, coordinates in source px)
const PX = 0.01;          // 1 source px = 0.01 world units
const AX = 604.45;        // vertical symmetry axis of the logo
const BASE = 846;         // bottom of the wordmark (source px)
const LIFT = 0.22;        // wordmark floats this high above the water
const wx = (x) => (x - AX) * PX;
const wy = (y) => (BASE - y) * PX + LIFT;

function roundedPolygon(pts, offset, segs = 14) {
  // pts: [x, y, r] in source px (y down). offset: outward edge offset (px)
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area > 0 ? 1 : -1;
  // offset vertices
  const P = pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const d1 = new THREE.Vector2(p[0] - a[0], p[1] - a[1]).normalize();
    const d2 = new THREE.Vector2(b[0] - p[0], b[1] - p[1]).normalize();
    const n1 = new THREE.Vector2(d1.y, -d1.x).multiplyScalar(sgn);
    const n2 = new THREE.Vector2(d2.y, -d2.x).multiplyScalar(sgn);
    // intersection of the two offset lines
    const p1 = new THREE.Vector2(p[0], p[1]).addScaledVector(n1, offset);
    const p2 = new THREE.Vector2(p[0], p[1]).addScaledVector(n2, offset);
    const cross = d1.x * d2.y - d1.y * d2.x;
    const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / cross;
    return [p1.x + d1.x * t, p1.y + d1.y * t, p[2]];
  });
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i - 1 + n) % n], p = P[i], b = P[(i + 1) % n], r = p[2];
    const V = new THREE.Vector2(p[0], p[1]);
    const u1 = new THREE.Vector2(a[0] - p[0], a[1] - p[1]).normalize();
    const u2 = new THREE.Vector2(b[0] - p[0], b[1] - p[1]).normalize();
    const ang = Math.acos(THREE.MathUtils.clamp(u1.dot(u2), -1, 1));
    const td = r / Math.tan(ang / 2);
    const T1 = V.clone().addScaledVector(u1, td);
    const T2 = V.clone().addScaledVector(u2, td);
    const bis = u1.clone().add(u2).normalize();
    const C = V.clone().addScaledVector(bis, r / Math.sin(ang / 2));
    let a1 = Math.atan2(T1.y - C.y, T1.x - C.x), a2 = Math.atan2(T2.y - C.y, T2.x - C.x);
    let da = a2 - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= segs; k++) {
      const aa = a1 + da * (k / segs);
      out.push(new THREE.Vector2(C.x + r * Math.cos(aa), C.y + r * Math.sin(aa)));
    }
  }
  return out;
}

function dedupe(pts) {
  const o = [];
  for (const p of pts) if (!o.length || o[o.length - 1].distanceTo(p) > 1e-5) o.push(p);
  if (o.length > 2 && o[0].distanceTo(o[o.length - 1]) < 1e-5) o.pop();
  return o;
}
const toWorldPts = (pts) => dedupe(pts.map((p) => new THREE.Vector2(wx(p.x), wy(p.y))));

function extrude(shapes, opt) {
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth: opt.depth, bevelEnabled: true, bevelThickness: opt.bt, bevelSize: opt.bs,
    bevelOffset: -opt.bs, bevelSegments: opt.segs, curveSegments: 1, steps: 1,
  });
  g.translate(0, 0, -opt.depth / 2);
  const c = toCreasedNormals(g, THREE.MathUtils.degToRad(opt.crease ?? 35));
  g.dispose();
  // keep the flat front/back caps perfectly flat (no smoothing into the bevel)
  const pos = c.attributes.position, nor = c.attributes.normal;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), fn = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); d.fromBufferAttribute(pos, i + 2);
    fn.subVectors(d, b).cross(a.clone().sub(b)).normalize();
    if (Math.abs(fn.z) > 0.99999) for (let k = 0; k < 3; k++) nor.setXYZ(i + k, 0, 0, Math.sign(fn.z));
  }
  nor.needsUpdate = true;
  return c;
}

function shapesFromSvgPath(d) {
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" fill="#fff" d="${d}"/></svg>`);
  const shapes = [];
  for (const path of data.paths) {
    for (const s of SVGLoader.createShapes(path)) {
      const ex = s.extractPoints(10);
      const sh = new THREE.Shape(toWorldPts(ex.shape));
      for (const h of ex.holes) sh.holes.push(new THREE.Path(toWorldPts(h)));
      shapes.push(sh);
    }
  }
  return shapes;
}

const logoPaths = await (await fetch('logo_paths2.json')).json();

// brackets: clean geometric reconstruction of the traced outline
const BR_L = [[479.0, 333.4, 2.0], [516.4, 365.6, 2.5], [419.5, 457.8, 2.5], [502.0, 561.4, 2.0], [494.0, 569.5, 2.0], [390.2, 458.4, 13.7]];
const BR_R = BR_L.map(([x, y, r]) => [2 * AX - x, y, r]).reverse();
const BR_OPT = { depth: 0.22, bt: 0.024, bs: 0.019, segs: 6, crease: 40 };

function bracketShape(poly) {
  const pts = roundedPolygon(poly, 0.45).map((p) => new THREE.Vector2(wx(p.x), wy(p.y)));
  return new THREE.Shape(dedupe(pts));
}

// ---------------------------------------------------------------------------
// materials
function brushedTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, 1024, 1024);
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 14000; i++) {
    const y = rnd() * 1024, x = rnd() * 1024, len = 80 + rnd() * 700;
    const v = Math.floor(70 + rnd() * 185);
    g.strokeStyle = `rgba(${v},${v},${v},${0.12 + rnd() * 0.30})`;
    g.lineWidth = 0.6 + rnd() * 1.4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rnd() - 0.5) * 1.5); g.stroke();
    if (x + len > 1024) { g.beginPath(); g.moveTo(x - 1024, y); g.lineTo(x + len - 1024, y); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.35, 2.2);
  t.anisotropy = 8;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
const brushTex = brushedTexture();

const chromeMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(0.93, 0.95, 0.99), metalness: 1.0, roughness: 0.09,
  clearcoat: 0.4, clearcoatRoughness: 0.04, envMapIntensity: 1.15,
  transparent: true, opacity: 0,
});

const silverMatBase = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(0.93, 0.935, 0.95), metalness: 1.0, roughness: 0.20,
  roughnessMap: brushTex, bumpMap: brushTex, bumpScale: 0.06,

  envMapIntensity: 1.3, transparent: true, opacity: 0,
});

// glass wave with reveal wipe + energy pulse
const waveUniforms = {
  uReveal: { value: -0.3 }, uPulse: { value: -1 }, uPulseAmp: { value: 0 },
  uGlowAmt: { value: 0 }, uMinX: { value: 0 }, uMaxX: { value: 1 },
};
const waveMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(0.40, 0.55, 1.0), metalness: 0.0, roughness: 0.06,
  transmission: 0.65, thickness: 0.35, ior: 1.46,
  attenuationColor: new THREE.Color(0.12, 0.32, 1.0), attenuationDistance: 0.35,
  clearcoat: 1.0, clearcoatRoughness: 0.03,
  emissive: new THREE.Color(0.16, 0.34, 1.0), emissiveIntensity: 0.0,
  specularIntensity: 1.0, envMapIntensity: 1.4,
  transparent: true,
});
waveMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, waveUniforms);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uMinX; uniform float uMaxX; varying float vNX; varying vec3 vVw; varying vec3 vNw;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNX = (position.x - uMinX) / (uMaxX - uMinX);')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 wpp = modelMatrix * vec4(transformed,1.0); vVw = normalize(cameraPosition - wpp.xyz); vNw = normalize(mat3(modelMatrix) * objectNormal);');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uReveal; uniform float uPulse; uniform float uPulseAmp; uniform float uGlowAmt; varying float vNX; varying vec3 vVw; varying vec3 vNw;')
    .replace('#include <dithering_fragment>', `
      float mask = 1.0 - smoothstep(uReveal - 0.16, uReveal, vNX);
      float edge = exp(-pow((vNX - (uReveal - 0.06)) / 0.045, 2.0)) * (1.0 - smoothstep(1.0, 1.15, uReveal));
      float fres = pow(1.0 - abs(dot(normalize(vNw), normalize(vVw))), 2.0);
      float pulse = exp(-pow((vNX - uPulse) / 0.07, 2.0)) * uPulseAmp;
      vec3 eblue = vec3(0.16, 0.42, 1.0);
      gl_FragColor.rgb += eblue * (edge * 5.0 * mask + pulse * (2.2 + 4.0 * fres)) + vec3(0.55,0.7,1.0) * pulse * 1.2 + eblue * fres * uGlowAmt * 0.9;
      gl_FragColor.a *= mask;
      #include <dithering_fragment>`);
};

// trail (afterimage) material for the rotating brackets
const trailMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0.10, 0.34, 1.0) } },
  vertexShader: `varying vec3 vN; varying vec3 vV;
    void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
  fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying vec3 vN; varying vec3 vV;
    void main(){ float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.6); gl_FragColor = vec4(uColor*uOpacity*(0.25+1.2*f),1.0); }`,
});

// ---------------------------------------------------------------------------
// build logo
const logo = new THREE.Group();
scene.add(logo);

function makeBracket(poly) {
  const geo = extrude([bracketShape(poly)], BR_OPT);
  geo.computeBoundingBox();
  const bb = geo.boundingBox; const cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2;
  geo.translate(-cx, -cy, 0);
  const pivot = new THREE.Group(); pivot.position.set(cx, cy, 0);
  const mesh = new THREE.Mesh(geo, chromeMat); pivot.add(mesh);
  logo.add(pivot);
  // edge-only geometry (bevels + side walls) for the light trails
  const P = geo.attributes.position, Nn = geo.attributes.normal, keep = [], keepN = [];
  for (let i = 0; i < P.count; i += 3) {
    const nz = (Math.abs(Nn.getZ(i)) + Math.abs(Nn.getZ(i + 1)) + Math.abs(Nn.getZ(i + 2))) / 3;
    if (nz < 0.6) for (let k = 0; k < 3; k++) { keep.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k)); keepN.push(Nn.getX(i + k), Nn.getY(i + k), Nn.getZ(i + k)); }
  }
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  edgeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(keepN, 3));
  const trails = [];
  for (let k = 0; k < 8; k++) {
    const tp = new THREE.Group(); tp.position.copy(pivot.position);
    const tm = new THREE.Mesh(edgeGeo, trailMat()); tm.renderOrder = 20; tm.visible = false; tp.add(tm);
    logo.add(tp); trails.push(tp);
  }
  return { pivot, trails };
}
const bracketL = makeBracket(BR_L);
const bracketR = makeBracket(BR_R);

// wave
const waveShapes = shapesFromSvgPath(logoPaths.wave.join(' '));
const waveGeo = extrude(waveShapes, { depth: 0.08, bt: 0.05, bs: 0.024, segs: 10, crease: 50 });
waveGeo.computeBoundingBox();
waveUniforms.uMinX.value = waveGeo.boundingBox.min.x;
waveUniforms.uMaxX.value = waveGeo.boundingBox.max.x;
const wave = new THREE.Mesh(waveGeo, waveMat);
wave.renderOrder = 5;
logo.add(wave);

// wordmark, one mesh per letter (sorted left → right)
const wordShapes = shapesFromSvgPath(logoPaths.word.join(' '));
const letterShapes = wordShapes.map((s) => {
  const xs = s.getPoints().map((p) => p.x); return { s, x: Math.min(...xs) };
}).sort((a, b) => a.x - b.x);
const letters = letterShapes.map(({ s }, i) => {
  const geo = extrude([s], { depth: 0.13, bt: 0.02, bs: 0.016, segs: 6, crease: 40 });
  const m = new THREE.Mesh(geo, silverMatBase.clone());
  logo.add(m);
  return m;
});
console.log('letters', letters.length);

// ---------------------------------------------------------------------------
// lights (punctual accents on top of the environment)
const key = new THREE.DirectionalLight(0xffffff, 0.8); key.position.set(4, 10, 12); scene.add(key);
const rimL = new THREE.PointLight(0x3a66ff, 9, 0, 2); rimL.position.set(-6.5, 4.5, -3.5); scene.add(rimL);
const rimR = new THREE.PointLight(0x3a66ff, 9, 0, 2); rimR.position.set(6.5, 4.5, -3.5); scene.add(rimR);
const sweep = new THREE.PointLight(0x6f95ff, 0, 0, 2); sweep.position.set(-6, 1.3, 1.6); scene.add(sweep);

// ---------------------------------------------------------------------------
// water
const waterShader = {
  name: 'WebhafenWater',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uTime: { value: 0 }, uGlow: { value: 0 }, uLines: { value: 0 }, uReflStr: { value: 0.34 },
    uBeamX: { value: -40 }, uBeamZ: { value: -3 }, uBeamI: { value: 0 }, uTail: { value: 4 },
    uCam: { value: new THREE.Vector3() },
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vUv; varying vec3 vWorld;
    void main(){
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec3 color;
    uniform float uTime, uLines, uReflStr, uBeamX, uBeamZ, uBeamI, uTail;
    uniform vec3 uCam;
    varying vec4 vUv; varying vec3 vWorld;
    ${SKY_GLSL}
    float phaseF(vec2 p){
      return p.y * 5.6 + 0.85 * sin(p.x * 0.13 + p.y * 0.21 + 0.7) + 0.5 * sin(p.x * 0.29 - p.y * 0.11 + 2.1) + 2.4 * sin(p.y * 0.37 + 0.4) + uTime * 0.55;
    }
    void main(){
      vec2 p = vWorld.xz;
      vec3 toCam = uCam - vWorld; float dist = length(toCam); vec3 V = toCam / dist;
      // gentle height field -> normal
      float ph = phaseF(p);
      vec2 dph = vec2(0.85*0.13*cos(p.x*0.13+p.y*0.21+0.7) + 0.5*0.29*cos(p.x*0.29-p.y*0.11+2.1),
                      5.6 + 0.85*0.21*cos(p.x*0.13+p.y*0.21+0.7) - 0.5*0.11*cos(p.x*0.29-p.y*0.11+2.1) + 2.4*0.37*cos(p.y*0.37+0.4));
      vec2 grad = 0.0045 * cos(ph) * dph;
      vec2 k1 = vec2(1.7, 2.3), k2 = vec2(-2.3, 3.1), k3 = vec2(3.3, -1.1), k4 = vec2(0.6, 4.4);
      grad += 0.0030 * k1 * cos(dot(k1, p) + uTime * 1.3);
      grad += 0.0024 * k2 * cos(dot(k2, p) - uTime * 1.1 + 1.0);
      grad += 0.0018 * k3 * cos(dot(k3, p) + uTime * 1.6 + 2.0);
      grad += 0.0016 * k4 * cos(dot(k4, p) + uTime * 1.2 + 4.0);
      vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
      float fade = 1.0 - smoothstep(60.0, 400.0, dist);   // calm far away
      N = normalize(mix(vec3(0.0, 1.0, 0.0), N, fade));
      // reflection (soft, vertically smeared like real water)
      vec2 ruv = vUv.xy / vUv.w;
      vec2 off = N.xz * (0.55 / max(dist, 2.0));
      vec3 refl = vec3(0.0); float wsum = 0.0;
      for (int i = -3; i <= 3; i++) {
        float fi = float(i);
        float w = exp(-fi * fi / 6.0);
        refl += textureLod(tDiffuse, ruv + off + vec2(0.0, fi * 0.0024), 2.1).rgb * w;
        wsum += w;
      }
      refl /= wsum;
      float cosT = clamp(dot(N, V), 0.0, 1.0);
      float F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
      vec3 base = vec3(0.0010, 0.0022, 0.0075);
      vec3 col = mix(base, refl * mix(uReflStr, 0.9, smoothstep(30.0, 220.0, dist)), F);
      // silk lines: luminous crests of the long swell (brand signature)
      float q = ph / 6.2831853;
      float fw = fwidth(q);
      float d = abs(fract(q) - 0.5);
      float lw = 0.030;
      float wdt = max(lw, fw);
      float core = (1.0 - smoothstep(wdt * 0.5 - fw * 0.5, wdt * 0.5 + fw * 0.5, d)) * (lw / wdt);
      float halo = exp(-d / 0.05) * 0.18;
      float dens = 1.0 - smoothstep(0.10, 0.40, fw);
      float li = floor(q);
      float rl = fract(sin(li * 12.9898) * 43758.5453);
      float m = pow(0.5 + 0.5 * sin(vWorld.x * (0.10 + 0.08 * rl) + li * 1.7 + 2.0 * sin(vWorld.x * 0.05 + li * 0.9)), 4.0);
      m *= 0.25 + 0.75 * step(0.35, rl);
      float column = exp(-pow(vWorld.x / (6.0 + 0.12 * dist), 2.0));
      float near = smoothstep(14.0, 26.0, dist);
      vec3 lineCol = vec3(0.36, 0.50, 1.0) * (core + halo) * dens * m * (0.030 + 0.16 * column) * uLines * near;
      // travelling light beam skimming the surface
      float dz = vWorld.z - uBeamZ;
      float fwz = max(fwidth(vWorld.z), 1e-4);
      float bw = max(0.03, fwz * 0.9);
      float coreB = exp(-dz * dz / (bw * bw)) * (0.03 / bw);
      float behind = uBeamX - vWorld.x;
      float tail = behind >= 0.0 ? exp(-behind / uTail) : exp(behind / 0.18);
      float glowB = exp(-abs(dz) / 0.35) * 0.30 + exp(-abs(dz) / 2.0) * 0.05;
      float head = exp(-(behind * behind) / 0.6 - dz * dz / 0.06);
      vec3 eblue = vec3(0.12, 0.36, 1.0);
      vec3 beam = eblue * uBeamI * ((coreB * 26.0 + glowB) * tail + head * 16.0) + vec3(0.6, 0.8, 1.0) * uBeamI * head * coreB * 30.0;
      float boost = uBeamI * exp(-abs(dz) / 5.0) * (behind >= 0.0 ? exp(-behind / 7.0) : exp(behind / 0.8));
      lineCol += eblue * (core + halo) * dens * boost * 2.2;
      col += lineCol + beam;
      gl_FragColor = vec4(col, 1.0);
    }`,
};
const water = new Reflector(new THREE.PlaneGeometry(6000, 6000), {
  textureWidth: Math.round(W / 2), textureHeight: Math.round(H / 2), clipBias: 0.002,
  shader: waterShader, multisample: 0,
});
water.rotation.x = -Math.PI / 2;
{
  const rt = water.getRenderTarget();
  rt.texture.generateMipmaps = true;
  rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
}
water.material.transparent = true;
water.material.extensions = { derivatives: true };
water.renderOrder = -50;
scene.add(water);
const WU = water.material.uniforms;

// ---------------------------------------------------------------------------
// post: render -> bloom (linear HDR) -> accumulate (motion blur / AA) -> grade + tonemap
const rtOpts = { type: THREE.HalfFloatType, samples: MSAA };
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, rtOpts));
composer.setPixelRatio(1);
composer.setSize(W, H);
composer.renderToScreen = false;
composer.addPass(new RenderPass(scene, camera));
// guard against stray NaN/Inf samples before bloom
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (!(c.r < 1e4) || !(c.g < 1e4) || !(c.b < 1e4) || !(c.r >= 0.0) || !(c.g >= 0.0) || !(c.b >= 0.0)) c = vec3(0.0);
      gl_FragColor = vec4(min(c, vec3(40.0)), 1.0); }`,
}));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.45, 1.25);
composer.addPass(bloom);

const accRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType });
const accQuad = new FullScreenQuad(new THREE.ShaderMaterial({
  uniforms: { tSrc: { value: null }, uW: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: 'uniform sampler2D tSrc; uniform float uW; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tSrc, vUv).rgb * uW, 1.0); }',
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  depthTest: false, depthWrite: false, toneMapped: false,
}));
const finalQuad = new FullScreenQuad(new THREE.ShaderMaterial({
  uniforms: { tSrc: { value: null }, uMaster: { value: 1 }, uFrame: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tSrc; uniform float uMaster; uniform float uFrame; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main(){
      vec3 c = texture2D(tSrc, vUv).rgb;
      vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
      float vig = 1.0 - 0.32 * pow(length(q * vec2(0.78, 1.0)), 2.4);
      c *= vig * uMaster;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float g = hash(gl_FragCoord.xy + uFrame * 17.31) + hash(gl_FragCoord.xy * 1.37 + uFrame * 3.1) - 1.0;
      gl_FragColor.rgb += g * 0.011;
    }`,
  depthTest: false, depthWrite: false,
}));
finalQuad.material.toneMapped = true;

// ---------------------------------------------------------------------------
// timeline
const ROT_A = THREE.MathUtils.degToRad(58);
function bracketAngle(t) {
  const u = seg(t, 3.5, 4.5);
  if (u <= 0 || u >= 1) return 0;
  return ROT_A * Math.sin(2 * Math.PI * inOutSine(u));
}

function setTime(t) {
  // camera: slow, steady push-in that settles before the logo is complete
  const dolly = outCubic(seg(t, 0, 3.0));
  camera.position.set(0, 2.2, lerp(20.6, 19.5, dolly));
  camera.lookAt(LOOK);
  camera.updateMatrixWorld();

  // horizon light
  const glow = lerp(0.0, 1.0, inOutSine(seg(t, 0.12, 1.15))) * lerp(1.0, 0.9, inOutSine(seg(t, 4.4, 5.0)));
  skyMat.uniforms.uGlow.value = glow;
  WU.uGlow.value = glow;
  WU.uTime.value = t;
  WU.uCam.value.copy(camera.position);
  WU.uLines.value = inOutSine(seg(t, 0.25, 1.4)) * lerp(1.0, 0.85, inOutSine(seg(t, 4.4, 5.0)));

  // light beam across the water
  const bu = seg(t, 0.18, 1.22);
  WU.uBeamX.value = lerp(-24, 26, bu * 0.75 + inOutSine(bu) * 0.25);
  WU.uBeamI.value = sstep(seg(t, 0.15, 0.35)) * (1 - sstep(seg(t, 1.05, 1.75)));
  WU.uTail.value = lerp(5.0, 14.0, seg(t, 0.2, 1.4));

  // environment intensity + slow light sweep over the metal, calm at the end
  scene.environmentIntensity = lerp(0.15, 1.0, inOutSine(seg(t, 0.6, 2.2)));
  scene.environmentRotation.set(0, lerp(0.22, 0.0, inOutCubic(seg(t, 0.9, 3.4))), 0);

  // wave symbol: wipe reveal, then energy pulse
  waveUniforms.uReveal.value = lerp(-0.05, 1.2, inOutSine(seg(t, 1.0, 1.85)));
  waveMat.emissiveIntensity = 0.75 * inOutSine(seg(t, 1.0, 1.9)) + 0.45 * Math.exp(-Math.pow((t - 1.95) / 0.22, 2));
  waveUniforms.uGlowAmt.value = inOutSine(seg(t, 1.1, 2.0));
  waveUniforms.uPulse.value = lerp(-0.15, 1.15, seg(t, 1.6, 2.25));
  waveUniforms.uPulseAmp.value = Math.sin(Math.PI * seg(t, 1.6, 2.25)) * 1.0;
  wave.visible = t > 0.95;

  // brackets: materialise out of the dark
  chromeMat.opacity = inOutSine(seg(t, 1.2, 2.0));
  const a = bracketAngle(t);
  bracketL.pivot.rotation.y = a;
  bracketR.pivot.rotation.y = a;
  // electric light trails during the rotation (lagging afterimages)
  for (const b of [bracketL, bracketR]) {
    b.trails.forEach((tp, k) => {
      const lag = (k + 1) * 0.018;
      const at = bracketAngle(t - lag);
      tp.rotation.y = at;
      const speed = Math.abs(a - at);
      const op = Math.min(1, speed / 0.30) * 0.45 * Math.pow(1 - k / b.trails.length, 1.4);
      tp.children[0].material.uniforms.uOpacity.value = op;
      tp.children[0].visible = op > 0.002;
    });
  }

  // wordmark: letters rise gently out of the dark, left to right
  letters.forEach((m, i) => {
    const p = seg(t, 2.0 + i * 0.075, 2.0 + i * 0.075 + 0.75);
    const e = outCubic(p);
    m.position.y = (1 - e) * -0.2;
    m.material.opacity = inOutSine(clamp01(p * 1.4));
  });
  // blue edge-light sweep across the wordmark
  const sp = seg(t, 2.05, 3.3);
  sweep.position.set(lerp(-6.5, 6.5, inOutSine(sp)), 1.05, 1.5);
  sweep.intensity = 3.5 * Math.sin(Math.PI * sp);

  finalQuad.material.uniforms.uMaster.value = inOutSine(seg(t, 0.0, 0.6));
}

// ---------------------------------------------------------------------------
// frame rendering with optional sub-frame accumulation (motion blur + AA)
function renderComposite(t) {
  setTime(t);
  composer.render();
  return composer.readBuffer.texture;
}

const jitter = [[0.25, -0.25], [-0.25, 0.25], [0.375, 0.125], [-0.125, -0.375], [0.125, 0.375], [-0.375, -0.125], [0.0, 0.0], [0.5, -0.5]];

window.renderFrame = (t, frameIndex = 0, sub = 1, shutter = 0.5 / 24) => {
  finalQuad.material.uniforms.uFrame.value = frameIndex;
  let src;
  if (sub <= 1) {
    camera.clearViewOffset();
    src = renderComposite(t);
  } else {
    renderer.setRenderTarget(accRT); renderer.setClearColor(0x000000, 1); renderer.clear();
    for (let s = 0; s < sub; s++) {
      const ts = t + ((s + 0.5) / sub - 0.5) * shutter;
      const j = jitter[s % jitter.length];
      camera.setViewOffset(W, H, j[0], j[1], W, H);
      const tex = renderComposite(ts);
      accQuad.material.uniforms.tSrc.value = tex;
      accQuad.material.uniforms.uW.value = 1 / sub;
      renderer.setRenderTarget(accRT);
      const ac = renderer.autoClear; renderer.autoClear = false;
      accQuad.render(renderer);
      renderer.autoClear = ac;
    }
    camera.clearViewOffset();
    src = accRT.texture;
  }
  finalQuad.material.uniforms.tSrc.value = src;
  renderer.setRenderTarget(null);
  finalQuad.render(renderer);
  return true;
};

window.ready = true;
