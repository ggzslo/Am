/* Die Insel: 10 × 10 Beete, eins je Aufgabe. Zeile a (von hinten nach vorn), Spalte b (von links nach rechts).
 * Das Rechteck vom hinteren linken Eck bis zum Beet (a, b) hat genau a × b Felder. */
(function () {
  'use strict';
  const T = window.THREE, L = window.Lernen;
  const RUHIG = matchMedia('(prefers-reduced-motion: reduce)');
  const P = 1.08, HALB = 6.5, MITTE = -0.42, MEER = -0.92;
  const px = b => (b - 5.5) * P, pz = a => (a - 5.5) * P;
  const idx = (a, b) => (a - 1) * 10 + b - 1;
  const F = { gras: 0x8ccf4d, grasDunkel: 0x5fae3f, sand: 0xffdf9e, erde: 0xa9693f, erdeHell: 0xc08453, koralle: 0xff5a4e, honig: 0xffc02e, tinte: 0x12364a, weiss: 0xffffff };

  let renderer, scene, camera, uhr, sonne, wasser, beete, setzlinge, schilder, kloetze, funken, biene, W = 1, H = 1;
  const arten = [], zeilenSteine = [], spaltenSteine = [], tweens = [], uZeit = { value: 0 }, wolken = [];
  const deko = {}, rand = { l: 0, r: 0, t: 0, b: 0 };
  let modus = 'start', tippen = null, zeigSchilder = 0, aktiv = null, ok = false, bilder = [];
  const zufall = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

  /* ---------- Formen ---------- */
  const c = h => new T.Color(h);
  // Farbverlauf von unten nach oben: ersetzt weiche Umgebungsverdeckung
  function malen(g, unten, oben) {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox, p = g.attributes.position, f = new Float32Array(p.count * 3), u = c(unten), o = c(oben ?? unten), t = new T.Color();
    for (let i = 0; i < p.count; i++) { t.lerpColors(u, o, (p.getY(i) - min.y) / Math.max(1e-4, max.y - min.y)); f.set([t.r, t.g, t.b], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(f, 3)); g.deleteAttribute('uv');
    return g;
  }
  const setz = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)));
  const M = l => T.mergeGeometries(l.map(g => (g.index ? g : T.mergeVertices(g))));
  function wolke(r, d = 2, buckel = 0.09, s = 0) {
    let g = new T.IcosahedronGeometry(r, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = T.mergeVertices(g);
    const p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const n = v.clone().normalize();
      v.multiplyScalar(1 + buckel * (Math.sin(n.x * 5 + s) * Math.cos(n.y * 6 + s * 2) + Math.sin(n.z * 7 - s)));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(p.count * 2), 2));
    return g;
  }
  const rohr = (r1, r2, h, n = 8) => new T.CylinderGeometry(r1, r2, h, n).translate(0, h / 2, 0);
  const kasten = (x, y, z, r = 0.06) => T.mergeVertices(new T.RoundedBoxGeometry(x, y, z, 2, r));
  const kugel = (r, n = 10) => new T.SphereGeometry(r, n, Math.max(4, n - 2));

  // Je Etappe eine Pflanze: [Grundform, Blüten/Früchte]
  const PFLANZEN = [
    () => { // Gänseblümchen
      const b = [], e = [];
      [[-0.2, 0.05, 0.3], [0.17, -0.12, 0.4], [0.1, 0.19, 0.25], [-0.08, -0.22, 0.34]].forEach(([x, z, h], i) => {
        b.push(malen(setz(rohr(0.018, 0.026, h, 5), x, 0, z), 0x3f8f3a, 0x6fbe45));
        for (const s of [0, 2.1, 4.2]) b.push(malen(setz(kugel(0.1, 5).scale(1, 0.3, 0.45).translate(0.09, 0, 0), x, 0.04, z, 0, s + i, 0.35), 0x3f8f3a, 0x7cc94c));
        b.push(malen(setz(kugel(0.045, 7), x, h, z), 0x5aa83c, 0x9ad65a));
        for (let k = 0; k < 7; k++) e.push(malen(setz(kugel(0.062, 5).scale(1, 0.28, 0.62).translate(0.09, 0, 0), x, h + 0.02, z, 0.25, (k * Math.PI * 2) / 7, 0.12), 0xffffff));
        e.push(malen(setz(kugel(0.058, 8).scale(1, 0.7, 1), x, h + 0.04, z), 0xffa51f, 0xffd23f));
      });
      return [b, e];
    },
    () => { // Zwillingstulpen: immer zwei gleiche
      const b = [], e = [];
      for (const s of [-1, 1]) {
        b.push(malen(setz(rohr(0.028, 0.035, 0.52, 6), s * 0.1, 0, 0, 0, 0, -s * 0.16), 0x2f8a45, 0x5fbb4d));
        for (const w of [0.6, -0.6]) b.push(malen(setz(kugel(0.2, 8).scale(0.35, 1, 0.12).translate(0, 0.18, 0), s * 0.13, 0, w * 0.15, w * 0.5, s * 0.6, -s * 0.45), 0x2f8a45, 0x79c757));
        b.push(malen(setz(kugel(0.07, 8).scale(1, 1.3, 1), s * 0.185, 0.54, 0), 0x3f9a48, 0x8fd35c));
        for (let k = 0; k < 5; k++) e.push(malen(setz(kugel(0.13, 8).scale(0.55, 1.15, 0.28).translate(0, 0.09, 0.075), s * 0.185, 0.53, 0, 0, (k * Math.PI * 2) / 5, 0), 0xe8304a, 0xff8a6b));
      }
      return [b, e];
    },
    () => { // Palme mit fünf Blättern
      const b = [], e = [];
      for (let i = 0; i < 6; i++) b.push(malen(setz(rohr(0.062 - i * 0.004, 0.078 - i * 0.004, 0.17, 8), Math.sin(i * 0.28) * 0.12 - 0.04, i * 0.155, 0, 0, 0, -0.1), 0x9a6236, 0xd49a5c));
      for (let k = 0; k < 5; k++) {
        const g = kugel(0.5, 12).scale(1, 0.09, 0.27).translate(0.44, 0, 0), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) + 0.16 * Math.sin(x * 2.4) - 0.62 * x * x - Math.abs(p.getZ(i)) * 0.35); }
        g.computeVertexNormals();
        b.push(malen(setz(g, 0.09, 0.97, 0, 0, (k * Math.PI * 2) / 5 + 0.3, 0), 0x1f8f56, 0x63cf66));
      }
      for (let k = 0; k < 3; k++) e.push(malen(setz(kugel(0.085, 9), 0.09 + Math.cos(k * 2.1) * 0.12, 0.89, Math.sin(k * 2.1) * 0.12), 0xe07a1c, 0xffb93e));
      return [b, e];
    },
    () => { // Würfelbaum: Quadratzahl, quadratisch geschnitten
      const b = [malen(rohr(0.055, 0.07, 0.3), 0x7a4b2c, 0xa56c40), malen(kasten(0.6, 0.6, 0.6, 0.09).translate(0, 0.56, 0), 0x1c7f63, 0x4cc58c)], e = [];
      e.push(malen(kasten(0.34, 0.34, 0.34, 0.06).translate(0, 1.04, 0), 0x3cb383, 0xa4ecb1));
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const s of [0, 1, 3]) e.push(malen(kugel(0.052, 7).translate(x * 0.15, 0.56 + y * 0.15, 0.31).rotateY((s * Math.PI) / 2), 0xffffff));
      return [b, e];
    },
    () => { // Kirschbaum
      const b = [malen(rohr(0.05, 0.085, 0.55), 0x5a3540, 0x8a5560), malen(setz(rohr(0.028, 0.045, 0.34, 6), 0, 0.36, 0, 0, 0, -0.9), 0x6b414b, 0x8a5560), malen(setz(rohr(0.028, 0.045, 0.32, 6), 0, 0.3, 0, 0, 0, 0.9), 0x6b414b, 0x8a5560)], e = [];
      [[0, 0.82, 0, 0.32], [0.27, 0.64, 0.04, 0.23], [-0.27, 0.6, 0.02, 0.22], [0.03, 0.66, 0.23, 0.2]].forEach(([x, y, z, r], i) => {
        b.push(malen(setz(wolke(r, 2, 0.08, i), x, y, z), 0xc9527f, 0xff9fbe));
        for (let k = 0; k < 4; k++) { const w = k * 1.7 + i; e.push(malen(setz(kugel(0.06, 6), x + Math.cos(w) * r * 0.75, y + r * 0.62, z + Math.sin(w) * r * 0.75), 0xffe3ec, 0xffffff)); }
      });
      return [b, e];
    },
    () => { // Orangenbaum
      const b = [malen(rohr(0.06, 0.085, 0.45), 0x7a4b2c, 0xa56c40), malen(setz(wolke(0.4, 3, 0.06, 2), 0, 0.74, 0), 0x2c8b3c, 0x86d153), malen(setz(wolke(0.2, 2, 0.06, 5), 0.24, 0.52, 0.1), 0x2c8b3c, 0x6cbf49)], e = [];
      [[0.2, 0.72, 0.33], [-0.2, 0.86, 0.29], [0, 0.55, 0.37], [-0.33, 0.64, 0.14], [0.35, 0.88, 0.07], [0.05, 1.03, 0.25], [-0.25, 0.62, -0.28]].forEach(([x, y, z]) => e.push(malen(kugel(0.088, 9).translate(x, y, z), 0xf26a12, 0xffa62e)));
      return [b, e];
    },
    () => { // Nussbaum: breit, kupferfarben, goldene Nüsse
      const b = [malen(rohr(0.085, 0.14, 0.55, 9), 0x5a3826, 0x8d5d3b)], e = [];
      [[0, 0.98, 0, 0.36], [0.3, 0.75, 0.05, 0.27], [-0.3, 0.76, 0, 0.28], [0.02, 0.74, 0.29, 0.25], [0, 0.72, -0.28, 0.25]].forEach(([x, y, z, r], i) => b.push(malen(setz(wolke(r, 2, 0.09, i * 2), x, y, z), 0xa8431f, 0xf39a3c)));
      [[0.3, 0.72, 0.32], [-0.28, 0.75, 0.29], [0.02, 0.98, 0.37], [0.24, 1.16, 0.18], [-0.27, 1.14, 0.14], [0.55, 0.86, 0.08], [-0.56, 0.83, 0.1]].forEach(([x, y, z]) => e.push(malen(kugel(0.1, 9).scale(0.9, 1.15, 0.9).translate(x, y, z), 0xffb300, 0xfff0a0)));
      return [b, e];
    }
  ];

  function stoff(o = {}, wiegen = 0) {
    const m = new T.MeshStandardMaterial({ roughness: 0.78, metalness: 0, ...o });
    if (wiegen) m.onBeforeCompile = s => {
      s.uniforms.uZeit = uZeit;
      s.vertexShader = 'uniform float uZeit;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 wo = instanceMatrix[3].xz; float wh = max(position.y, 0.);
        transformed.x += sin(uZeit * 1.5 + wo.x * .8 + wo.y * .5) * ${wiegen.toFixed(3)} * wh * wh;
        transformed.z += cos(uZeit * 1.1 + wo.x * .5 + wo.y * .9) * ${(wiegen * 0.6).toFixed(3)} * wh * wh;`);
    };
    return m;
  }
  const netz = (g, m, sch = true) => { const x = new T.Mesh(g, m); x.castShadow = sch; x.receiveShadow = true; return x; };
  const viele = (g, m, n, sch = true) => { const x = new T.InstancedMesh(g, m, n); x.castShadow = sch; x.receiveShadow = true; x.frustumCulled = false; x.instanceMatrix.setUsage(T.DynamicDrawUsage); return x; };

  /* ---------- Insel und Meer ---------- */
  const umriss = w => { const n = 5, a = Math.abs(Math.cos(w)), b = Math.abs(Math.sin(w)); return HALB / Math.pow(a ** n + b ** n, 1 / n) + 0.13 * Math.sin(w * 3 + 1) + 0.1 * Math.sin(w * 7) + 0.05 * Math.sin(w * 13); };
  const PROFIL = [[-9, 0, F.gras], [-1.2, 0, F.gras], [-0.12, 0, F.gras], [-0.03, -0.04, 0x9bdc58], [0.04, -0.14, F.grasDunkel], [0.02, -0.3, F.grasDunkel], [-0.04, -0.34, 0x8d5532], [-0.02, -0.62, 0xb67648], [0.05, -0.64, F.sand], [0.6, -0.76, 0xffe9b8], [1.05, -0.95, 0xf3cf8c], [2.4, -1.5, 0xd8b877]];
  function eiland(radius, profil, n = 128) {
    const pos = [], col = [], ind = [], t = new T.Color(), r = profil.length;
    profil.forEach(([d, y, h]) => { t.set(h); for (let i = 0; i <= n; i++) { const w = (i / n) * Math.PI * 2, R = Math.max(0, radius(w) + d); pos.push(Math.cos(w) * R, y, Math.sin(w) * R); col.push(t.r, t.g, t.b); } });
    for (let j = 0; j < r - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ind.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(ind); g.computeVertexNormals();
    return g;
  }
  const NEBEN = { muehle: [-9.2, -4.9, 1.4], turm: [9.2, -4.8, 1.4], stock: [-9.2, 3.4, 1.3] };

  function baueMeer() {
    const m = new T.ShaderMaterial({
      transparent: true,
      uniforms: { uZeit, uNeben: { value: Object.values(NEBEN).map(n => new T.Vector3(...n)) } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uZeit; uniform vec3 uNeben[3]; varying vec3 vW;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec2 p = vW.xz, m = p - vec2(${MITTE}); float w = atan(m.y, m.x);
          float R = ${HALB.toFixed(2)} / pow(pow(abs(cos(w)),5.) + pow(abs(sin(w)),5.), .2) + .13*sin(w*3.+1.) + .1*sin(w*7.) + .05*sin(w*13.);
          float d = length(m) - R - 1.0;
          for (int i = 0; i < 3; i++) d = min(d, length(p - uNeben[i].xy) - uNeben[i].z - .55);
          float s1 = n(p * .55 + uZeit * .12), s2 = n(p * 1.7 - uZeit * .17), e = d + (s1 - .5) * .5;
          vec3 f = mix(vec3(.30,.83,.77), vec3(.045,.56,.63), smoothstep(-.2, 2.6, e));
          f = mix(f, vec3(.008,.27,.40), smoothstep(1.5, 15., e));
          f += (s1 - .5) * .035;
          // Brandungsringe laufen auf den Strand zu
          float ring = fract(e * .62 + uZeit * .13);
          float g = smoothstep(.86,.93,ring) * smoothstep(1.,.96,ring) * smoothstep(3.0,.3,e) * step(.38, s2 + .25*s1);
          g = max(g, smoothstep(.2,.06, abs(e - .02 + .1*sin(uZeit*.9))) );
          f = mix(f, vec3(1.), g * .8);
          // Sonnenglitzern
          float z = n(p * vec2(1.2, 4.2) + vec2(uZeit*.35, uZeit*.2)) * n(p * vec2(1.9, 5.7) - vec2(uZeit*.3, 0.));
          f += vec3(1.,.95,.8) * smoothstep(.62,.74,z) * .38 * smoothstep(1., 4., d);
          gl_FragColor = vec4(pow(f, vec3(2.2)), mix(.6, 1., smoothstep(-.4, 1.8, d)));
          #include <colorspace_fragment>
        }`
    });
    wasser = new T.Mesh(new T.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), m); wasser.position.y = MEER; wasser.renderOrder = 1; scene.add(wasser);
    const grund = new T.Mesh(new T.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x2aa9a6 })); grund.position.y = -1.7; scene.add(grund);
  }

  function zahlTafel(text, farbe = '#12364a', kante = '#fff') {
    const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d');
    x.font = `${text.length > 1 ? 82 : 100}px "Bagel Fat One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    if (kante) { x.lineWidth = 14; x.strokeStyle = kante; x.strokeText(text, 64, 70); }
    x.fillStyle = farbe; x.fillText(text, 64, 70);
    const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  function baueInsel() {
    const vc = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
    const haupt = netz(eiland(umriss, PROFIL, 192), vc); haupt.position.set(MITTE, 0, MITTE); scene.add(haupt);
    for (const [x, z, r] of Object.values(NEBEN)) { const m = netz(eiland(w => r - 0.25 + 0.08 * Math.sin(w * 4 + x), PROFIL.map(([d, y, h]) => [d === -9 ? -9 : d * (d > 0.5 ? 0.62 : 1), y, h]), 56), vc); m.position.set(x, 0, z); scene.add(m); }

    beete = viele(kasten(0.94, 0.2, 0.94, 0.09), stoff({ roughness: 0.9 }), 100); beete.count = 100;
    scene.add(beete);
    const pfl = stoff({ vertexColors: true }, 0.055), glanz = stoff({ vertexColors: true, roughness: 0.42 }, 0.055);
    PFLANZEN.forEach((bau, art) => {
      const [b, e] = bau();
      const x = { basis: viele(M(b), pfl, 40), extra: viele(M(e), glanz, 40, art === 3), plaetze: [] };
      for (let a = 1; a <= 10; a++) for (let q = 1; q <= 10; q++) if (L.etappeVon[L.key(a, q)] === art) x.plaetze.push(idx(a, q));
      x.basis.count = x.extra.count = x.plaetze.length;
      scene.add(x.basis, x.extra); arten.push(x);
    });
    const keim = [malen(rohr(0.018, 0.024, 0.2, 5), 0x4f9f3f, 0x9bdc58)];
    for (const s of [-1, 1]) keim.push(malen(setz(kugel(0.13, 8).scale(1, 0.25, 0.55).translate(0.12, 0, 0), 0, 0.19, 0, 0, s > 0 ? 0.3 : Math.PI + 0.3, 0.45), 0x63b844, 0xb8ec6a));
    setzlinge = viele(M(keim), pfl, 100); scene.add(setzlinge);

    // Zahlensteine am Rand
    const sg = kasten(0.72, 0.8, 0.26, 0.13);
    for (let i = 1; i <= 10; i++) for (const spalte of [true, false]) {
      const g = new T.Group(), s = netz(sg, new T.MeshStandardMaterial({ color: 0xfff6e3, roughness: 0.6 })), z = new T.Mesh(new T.PlaneGeometry(0.62, 0.62), new T.MeshBasicMaterial({ map: zahlTafel(String(i), '#12364a', null), transparent: true, toneMapped: false }));
      s.position.y = 0.36; z.position.set(0, 0.37, 0.135); g.add(s, z);
      g.position.set(spalte ? px(i) : px(0) + 0.1, 0, spalte ? pz(0) + 0.05 : pz(i)); g.rotation.x = -0.32; g.rotation.y = spalte ? 0 : 0.18;
      g.userData = { stein: s, zahl: z, an: 0, ziel: 0 }; (spalte ? spaltenSteine : zeilenSteine).push(g); scene.add(g);
    }

    // Ein Schild je Beet mit dem Ergebnis, alle aus einer Textur
    const N = 110, k = document.createElement('canvas'); k.width = k.height = N * 10; const x = k.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const cell = new Float32Array(200);
    for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) {
      const cx = (b - 0.5) * N, cy = (a - 0.5) * N, s = String(a * b); x.font = `${s.length > 2 ? 50 : 66}px "Bagel Fat One", sans-serif`;
      x.lineWidth = 15; x.strokeStyle = '#fff'; x.strokeText(s, cx, cy + 4); x.fillStyle = '#12364a'; x.fillText(s, cx, cy + 4);
      cell.set([(b - 1) / 10, 1 - a / 10], idx(a, b) * 2);
    }
    const tex = new T.CanvasTexture(k); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const pg = new T.PlaneGeometry(0.66, 0.66); pg.setAttribute('zelle', new T.InstancedBufferAttribute(cell, 2));
    schilder = viele(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: tex } },
      vertexShader: 'attribute vec2 zelle; varying vec2 u; void main(){ u = zelle + uv * .1; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor = texture2D(t, u); if (gl_FragColor.a < .02) discard;\n#include <colorspace_fragment>\n}' }), 100, false);
    schilder.receiveShadow = false; schilder.renderOrder = 3; scene.add(schilder);

    kloetze = viele(kasten(0.92, 0.46, 0.92, 0.12), stoff({ roughness: 0.35 }), 100); scene.add(kloetze);
    for (let i = 0; i < 100; i++) { beete.setColorAt(i, c(F.erde)); kloetze.setColorAt(i, c(F.koralle)); }
  }

  /* ---------- Biene ---------- */
  function baueBiene() {
    const g = new T.Group(), k = document.createElement('canvas'); k.width = 4; k.height = 128; const x = k.getContext('2d');
    x.fillStyle = '#ffc21f'; x.fillRect(0, 0, 4, 128); x.fillStyle = '#3a2417'; [[0, 14], [34, 17], [68, 17]].forEach(([y, h]) => x.fillRect(0, y, 4, h));
    const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace;
    const leib = netz(new T.SphereGeometry(0.34, 28, 20).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ map: t, roughness: 0.55 })); leib.scale.set(1, 0.95, 1.22); leib.rotation.y = Math.PI;
    const kopf = netz(kugel(0.255, 22), new T.MeshStandardMaterial({ color: 0xffcf3f, roughness: 0.55 })); kopf.position.set(0, 0.07, 0.43);
    g.add(leib, kopf);
    const dunkel = new T.MeshStandardMaterial({ color: 0x24140d, roughness: 0.18 }), hell = new T.MeshBasicMaterial({ color: 0xffffff }), rosa = new T.MeshStandardMaterial({ color: 0xff8a6b, roughness: 0.8 });
    for (const s of [-1, 1]) {
      const auge = netz(kugel(0.074, 14), dunkel, false); auge.scale.y = 1.25; auge.position.set(s * 0.105, 0.11, 0.645);
      const licht = netz(kugel(0.024, 8), hell, false); licht.position.set(s * 0.105 + 0.02, 0.145, 0.713);
      const wange = netz(kugel(0.045, 8), rosa, false); wange.scale.z = 0.4; wange.position.set(s * 0.185, 0.0, 0.6);
      const f = netz(rohr(0.014, 0.018, 0.2, 6), dunkel); f.position.set(s * 0.08, 0.28, 0.5); f.rotation.set(0.5, 0, -s * 0.35);
      const kn = netz(kugel(0.036, 8), dunkel); kn.position.set(s * 0.15, 0.46, 0.6);
      g.add(auge, licht, wange, f, kn);
    }
    const mund = new T.Mesh(new T.TorusGeometry(0.05, 0.012, 6, 14, Math.PI), dunkel); mund.position.set(0, 0.035, 0.678); mund.rotation.set(-0.15, 0, Math.PI); g.add(mund);
    const fl = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, roughness: 0.2, side: T.DoubleSide });
    const fluegel = [-1, 1].map(s => { const h = new T.Group(); for (const [r, z, w] of [[0.3, 0.02, 0.15], [0.2, -0.2, 0.55]]) { const m = new T.Mesh(kugel(r, 14).scale(1, 0.06, 0.6).translate(r * 0.95, 0, 0), fl); m.castShadow = true; m.position.z = z; m.rotation.y = w; h.add(m); } h.position.set(s * 0.1, 0.27, 0); h.scale.x = s; g.add(h); return h; });
    const krone = new T.Group(), gold = new T.MeshStandardMaterial({ color: 0xffb400, roughness: 0.25, metalness: 0.35 });
    const reif = netz(new T.CylinderGeometry(0.13, 0.12, 0.08, 16, 1, true), gold); gold.side = T.DoubleSide; krone.add(reif);
    for (let i = 0; i < 6; i++) { const z = netz(new T.ConeGeometry(0.04, 0.12, 6), gold), w = (i * Math.PI) / 3; z.position.set(Math.cos(w) * 0.125, 0.09, Math.sin(w) * 0.125); krone.add(z); }
    krone.position.set(0, 0.35, 0.4); krone.rotation.x = 0.12; g.add(krone); deko[6] = krone;
    g.scale.setScalar(1.25); scene.add(g);
    biene = { g, fluegel, pos: new T.Vector3(2, 3.4, 4), ziel: new T.Vector3(2, 3.2, 4), v: new T.Vector3(), dreh: 0, kopfschuetteln: 0, naechstes: 0 };
  }

  /* ---------- Belohnungen für fertige Etappen ---------- */
  function baueDeko() {
    const vc = stoff({ vertexColors: true, roughness: 0.7 }), G = l => netz(M(l), vc);
    { // Steg und Segelboot
      const g = new T.Group(), l = [];
      for (let i = 0; i < 8; i++) l.push(malen(kasten(0.9, 0.09, 0.26, 0.03).translate(0, -0.45, i * 0.3), 0xa9713f, 0xdaa468));
      for (const z of [0.3, 1.9]) for (const x of [-0.42, 0.42]) l.push(malen(rohr(0.06, 0.07, 1, 7).translate(x, -1.2, z), 0x7a4b2c, 0xb98050));
      g.add(G(l));
      const b = new T.Group(), rumpf = kugel(0.62, 20).scale(0.52, 0.55, 1.15), p = rumpf.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.02) p.setY(i, 0.02);
      rumpf.computeVertexNormals();
      const segel = (pts, f) => { const s = new T.Shape(pts.map(q => new T.Vector2(...q))), e = new T.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false, curveSegments: 4 }); return malen(e.rotateY(-Math.PI / 2), f, 0xffffff); };
      b.add(G([malen(rumpf, 0xc23a31, 0xff6a5c), malen(kasten(0.5, 0.05, 1.0, 0.02).translate(0, 0.02, 0), 0xe2b277), malen(rohr(0.025, 0.035, 1.5, 7).translate(0, 0, 0.08), 0x8d5d3b), segel([[0.02, 0.25], [-0.68, 0.25], [0.02, 1.42]], 0xfff0d8), segel([[0.14, 0.25], [0.66, 0.2], [0.14, 1.25]], 0xffd257)]));
      b.position.set(1.35, MEER + 0.1, 1.3); g.add(b); g.position.set(3.2, 0, HALB - 0.15); deko[0] = g; g.userData.boot = b;
    }
    { // Bienenstock
      const g = new T.Group(), l = [malen(kasten(0.9, 0.1, 0.8, 0.04).translate(0, 0.12, 0), 0x9a6236, 0xc78f58)];
      [0.42, 0.45, 0.41, 0.33, 0.21].forEach((r, i) => l.push(malen(new T.TorusGeometry(r - 0.1, 0.13, 10, 24).rotateX(Math.PI / 2).translate(0, 0.28 + i * 0.19, 0), 0xdf9a1e, 0xffd56a)));
      l.push(malen(rohr(0.3, 0.32, 0.75, 14).translate(0, 0.2, 0), 0xdf9a1e), malen(kugel(0.16, 12).scale(1, 0.6, 1).translate(0, 1.13, 0), 0xf0b23a, 0xffe08a), malen(kugel(0.12, 12).scale(1, 1, 0.5).translate(0, 0.38, 0.42), 0x3a2417));
      const s = G(l); s.scale.setScalar(1.25); g.add(s); g.position.set(NEBEN.stock[0], 0, NEBEN.stock[1]); g.rotation.y = 0.35; deko[1] = g;
    }
    { // Windmühle
      const g = new T.Group(); g.add(G([malen(rohr(0.36, 0.62, 1.7, 8), 0xf2dfc0, 0xffffff), malen(new T.ConeGeometry(0.52, 0.6, 8).translate(0, 1.98, 0), 0xd13c33, 0xff7a68), malen(kasten(0.3, 0.55, 0.1, 0.05).translate(0, 0.28, 0.56), 0x7a4b2c, 0xa56c40), malen(kasten(0.22, 0.24, 0.1, 0.04).translate(0, 1.05, 0.45), 0x2f7f95)]));
      const l = [malen(kugel(0.11, 10), 0x8d5d3b)];
      for (let i = 0; i < 4; i++) l.push(malen(kasten(0.05, 1.15, 0.05, 0.02).translate(0, 0.6, 0).rotateZ((i * Math.PI) / 2), 0x8d5d3b), malen(kasten(0.26, 0.85, 0.03, 0.01).translate(0.15, 0.72, 0).rotateZ((i * Math.PI) / 2), 0xfff4dc));
      const r = G(l); r.position.set(0, 1.55, 0.6); g.add(r); g.userData.rad = r; g.position.set(NEBEN.muehle[0], 0, NEBEN.muehle[1]); g.rotation.y = 0.35; deko[2] = g;
    }
    { // Leuchtturm
      const g = new T.Group(), l = [];
      for (let i = 0; i < 5; i++) l.push(malen(rohr(0.44 - i * 0.045, 0.485 - i * 0.045, 0.42, 20).translate(0, i * 0.42, 0), i % 2 ? 0xffffff : 0xf0473c));
      l.push(malen(rohr(0.42, 0.36, 0.1, 20).translate(0, 2.1, 0), 0x12364a), malen(new T.ConeGeometry(0.33, 0.34, 20).translate(0, 2.75, 0), 0xd13c33, 0xff7a68), malen(kasten(0.24, 0.42, 0.1, 0.05).translate(0, 0.2, 0.46), 0x12364a));
      g.add(G(l)); g.add(new T.Mesh(rohr(0.2, 0.2, 0.42, 14).translate(0, 2.18, 0), new T.MeshBasicMaterial({ color: 0xfff0a0 })));
      const s = new T.Group(), lm = new T.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide });
      for (const v of [0, Math.PI]) s.add(new T.Mesh(new T.ConeGeometry(0.5, 3.6, 20, 1, true).translate(0, -1.8, 0).rotateZ(Math.PI / 2).rotateY(v), lm));
      s.position.y = 2.4; g.add(s); g.userData.strahl = s; g.position.set(NEBEN.turm[0], 0, NEBEN.turm[1]); deko[3] = g;
    }
    { // Heißluftballon
      const g = new T.Group(), h = new T.SphereGeometry(1, 40, 24), p = h.attributes.position, f = [], t = new T.Color(), farben = [0xff5a4e, 0xfff3dc, 0xffc02e, 0xfff3dc];
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const s = 1 - 0.32 * y * y; p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); p.setY(i, y * 1.28); } }
      h.deleteAttribute('uv'); h.computeVertexNormals(); const q = h.toNonIndexed(), qp = q.attributes.position;
      for (let i = 0; i < qp.count; i += 3) { const x = qp.getX(i) + qp.getX(i + 1) + qp.getX(i + 2), z = qp.getZ(i) + qp.getZ(i + 1) + qp.getZ(i + 2); t.set(farben[Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * 12) % 4]); for (let k = 0; k < 3; k++) f.push(t.r, t.g, t.b); }
      q.setAttribute('color', new T.Float32BufferAttribute(f, 3)); g.add(netz(q, vc));
      const l = [malen(kasten(0.42, 0.34, 0.42, 0.07).translate(0, -1.95, 0), 0x9a6236, 0xd49a5c)];
      for (const x of [-1, 1]) for (const z of [-1, 1]) l.push(malen(setz(rohr(0.012, 0.012, 0.7, 4), x * 0.18, -1.82, z * 0.18, z * 0.12, 0, -x * 0.12), 0x7a4b2c));
      g.add(G(l)); g.position.set(8.3, 4.4, 3.2); g.userData.y = 4.4; deko[4] = g;
    }
    { // Regenbogen
      const g = new T.Group(); [0xff5a4e, 0xff9a3c, 0xffd23f, 0x74cc55, 0x35b5d8, 0x7a7be0].forEach((f, i) => g.add(new T.Mesh(new T.TorusGeometry(6.7 - i * 0.24, 0.125, 10, 72, Math.PI), new T.MeshStandardMaterial({ color: f, roughness: 0.5, transparent: true, opacity: 0.9 }))));
      g.position.set(0, MEER - 1.4, -8.9); deko[5] = g;
    }
    for (let i = 0; i < 6; i++) scene.add(deko[i]);
    for (let i = 0; i < 7; i++) { deko[i].visible = false; deko[i].userData.an = false; }
    // Wolken
    const wm = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xbfe6ee, emissiveIntensity: 0.28 });
    [[-13, 5.2, -9, 1.2], [13.5, 4.6, -10, 1.35], [-14, 4.2, 7.5, 1], [14, 4.6, 9, 1.1]].forEach(([x, y, z, s], i) => {
      const g = netz(M([[0, 0, 0, 0.85], [0.95, -0.1, 0.1, 0.62], [-0.95, -0.12, 0, 0.58], [0.35, 0.36, -0.1, 0.55], [1.6, -0.25, 0, 0.36]].map(([a, b, d, r]) => wolke(r, 3, 0.04, a + i).scale(1, 0.72, 0.85).translate(a, b, d))), wm, false);
      g.receiveShadow = false; g.position.set(x, y, z); g.scale.setScalar(s); g.userData = { x, z, i }; wolken.push(g); scene.add(g);
    });
  }

  /* ---------- Bewegung ---------- */
  const tween = (dauer, fn, warte = 0) => tweens.push({ t: -warte, dauer, fn });
  const feder = t => (t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * 9.5));
  const weich = t => t * t * (3 - 2 * t);

  const G0 = [0, 0, 0.55, 0.76, 0.94, 1.08], X0 = [0, 0, 0, 0, 0.5, 1];
  const platz = Array.from({ length: 100 }, () => ({ s: 0, g: 0, x: 0, k: 0, b: 0, vg: 0, vx: 0, vk: 0, warte: 0, duck: 1, duckZ: 1, dreh: zufall() * 0.7 - 0.35, gr: 0.94 + zufall() * 0.12 }));
  const kl = Array.from({ length: 100 }, () => ({ h: 0, ziel: 0, warte: 0, geist: false }));
  let schmutz = true, klSchmutz = true;
  const erde1 = c(F.erde), erde2 = c(F.erdeHell), gruen1 = c(0x5aa83c), gruen2 = c(0x6fbd46), blueh1 = c(0xa5dd55), blueh2 = c(0xb8e866), tmpC = new T.Color();
  const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3();
  const ur = new T.Vector3();

  function setMatrix(mesh, i, x, y, z, rx, ry, s, sy = s) { m4.compose(v1.set(x, y, z), q4.setFromEuler(e3.set(rx, ry, 0)), v2.set(s, sy, s)); mesh.setMatrixAt(i, m4); }

  function schreibeBeete(dt) {
    let lebt = false;
    for (let i = 0; i < 100; i++) {
      const p = platz[i];
      if (p.warte > 0) { p.warte -= dt; lebt = true; continue; }
      const zg = G0[p.s], zx = X0[p.s], zk = p.s === 1 ? 1 : 0, zb = p.s === 0 ? 0 : p.s === 5 ? 2 : 1;
      if (RUHIG.matches) { p.g = zg; p.x = zx; p.k = zk; p.b = zb; p.duck = p.duckZ; continue; }
      for (const [w, z, v] of [['g', zg, 'vg'], ['x', zx, 'vx'], ['k', zk, 'vk']]) {
        p[v] += ((z - p[w]) * 95 - p[v] * 9.5) * dt; p[w] = Math.max(0, p[w] + p[v] * dt);
        if (Math.abs(z - p[w]) > 0.002 || Math.abs(p[v]) > 0.01) lebt = true; else p[w] = z;
      }
      p.b += (zb - p.b) * Math.min(1, dt * 5); p.duck += (p.duckZ - p.duck) * Math.min(1, dt * 9);
      if (Math.abs(zb - p.b) > 0.01 || Math.abs(p.duckZ - p.duck) > 0.004) lebt = true;
    }
    for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) {
      const i = idx(a, b), p = platz[i], w = (a + b) % 2;
      setMatrix(beete, i, px(b), 0.03, pz(a), 0, 0, 1);
      tmpC.copy(w ? erde1 : erde2);
      if (p.b > 0) tmpC.lerp(w ? gruen1 : gruen2, Math.min(1, p.b));
      if (p.b > 1) tmpC.lerp(w ? blueh1 : blueh2, p.b - 1);
      beete.setColorAt(i, tmpC);
      setMatrix(setzlinge, i, px(b), 0.12, pz(a) - 0.05, 0, p.dreh * 3, Math.max(1e-4, p.k * 1.35 * p.duck));
    }
    for (const x of arten) x.plaetze.forEach((i, n) => {
      const p = platz[i], b = (i % 10) + 1, a = Math.floor(i / 10) + 1, s = Math.max(1e-4, p.g * p.gr * p.duck);
      setMatrix(x.basis, n, px(b), 0.12, pz(a) - 0.05, 0, p.dreh, s);
      setMatrix(x.extra, n, px(b), 0.12, pz(a) - 0.05, 0, p.dreh, p.x < 0.02 ? 1e-4 : s, p.x < 0.02 ? 1e-4 : s * (0.9 + 0.1 * p.x));
      x.basis.instanceMatrix.needsUpdate = x.extra.instanceMatrix.needsUpdate = true;
    });
    beete.instanceMatrix.needsUpdate = beete.instanceColor.needsUpdate = setzlinge.instanceMatrix.needsUpdate = true;
    return lebt;
  }

  let klAktiv = null;
  const ruhe = () => (modus === 'erkunden' ? 0.6 : 1); // beim Erkunden machen die Pflanzen den Zahlen Platz
  function schreibeKloetze(dt) {
    let lebt = false;
    for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) {
      const i = idx(a, b), k = kl[i];
      if (k.warte > 0) { k.warte -= dt; lebt = true; }
      else if (k.h !== k.ziel) { k.h += (k.ziel - k.h) * Math.min(1, dt * 11); if (Math.abs(k.h - k.ziel) < 0.004) k.h = k.ziel; lebt = true; }
      const hoch = k.geist ? 0.35 : 1;
      setMatrix(kloetze, i, px(b), 0.13 + 0.23 * hoch * k.h, pz(a), 0, 0, Math.max(1e-4, k.h * (k.geist ? 0.72 : 1)), Math.max(1e-4, k.h * hoch));
      // Zahlen: beim Erkunden auf jedem Beet, bei den Klötzen nur die Zwischensummen am Reihenende
      const summe = klAktiv && b === klAktiv.n && a <= klAktiv.m, alle = klAktiv ? 0 : zeigSchilder;
      if (summe) setMatrix(schilder, i, px(b), 0.62, pz(a), -1.15, 0, Math.max(1e-4, k.h * 1.12));
      else setMatrix(schilder, i, px(b), 0.42, pz(a) + 0.22, -0.85, 0, Math.max(1e-4, alle * 1.25));
    }
    kloetze.instanceMatrix.needsUpdate = schilder.instanceMatrix.needsUpdate = true;
    return lebt;
  }

  /* ---------- Funken: Pollen, Blätter, Feuerwerk ---------- */
  const FN = 320, fu = Array.from({ length: FN }, () => ({ l: 0 })); let fi = 0, fAktiv = false;
  function stoss(x, y, z, n, farben, kraft = 2.4, schwere = 4.5, dauer = 1.1) {
    if (!ok || RUHIG.matches) return;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 6.283, u = Math.random() * 1.6 - 0.35, r = kraft * (0.45 + Math.random() * 0.65), f = fu[fi];
      Object.assign(f, { x, y, z, vx: Math.cos(w) * r * 0.7, vy: Math.max(0.2, u) * r, vz: Math.sin(w) * r * 0.7, l: dauer * (0.7 + Math.random() * 0.5), d: dauer, g: schwere, r: Math.random() * 6, s: 0.7 + Math.random() * 0.7 });
      funken.setColorAt(fi, tmpC.set(farben[i % farben.length])); fi = (fi + 1) % FN;
    }
    funken.instanceColor.needsUpdate = true; fAktiv = true;
  }
  const PFARBEN = [[0xffffff, 0xffd23f], [0xff5a4e, 0xff9a80], [0x63cf66, 0xffb93e], [0x4cc58c, 0xffffff], [0xff9fbe, 0xffffff], [0xffa62e, 0x86d153], [0xffb300, 0xfff0a0]];

  /* ---------- Kamera ---------- */
  const kam = { az: -0.3, el: 0.72, d: 40, x: 0, z: 0, zoom: 1 }, kz = { az: -0.3, el: 0.72, x: 0, z: 0, zoom: 1 };
  const ANSICHT = { start: [-0.32, 0.74, 21.6, 15.4], startHoch: [-0.24, 0.86, 15.4, 16.5], frage: [-0.14, 0.86, 16.2, 12.6], zeigen: [-0.1, 1.08, 13.6, 13.4], erkunden: [-0.24, 0.8, 17.4, 13.4], fertig: [-0.4, 0.66, 19, 14] };
  let ziehAz = 0, ziehEl = 0, off = { x: 0, y: 0 };
  function kamera(dt, sofort) {
    const fw = Math.max(120, W - rand.l - rand.r), fh = Math.max(120, H - rand.t - rand.b);
    const v = ANSICHT[modus === 'start' && fw < fh * 1.05 ? 'startHoch' : modus];
    const pxE = Math.min(fw / v[2], fh / v[3]) * kz.zoom, d = H / (2 * Math.tan((camera.fov * Math.PI) / 360) * pxE);
    const wiege = RUHIG.matches || modus !== 'start' ? 0 : Math.sin(uhr * 0.16) * 0.12;
    const s = sofort ? 1 : 1 - Math.exp(-dt * 3.4);
    kam.az += (v[0] + wiege + ziehAz - kam.az) * s; kam.el += (Math.min(1.45, Math.max(0.35, v[1] + ziehEl)) - kam.el) * s;
    kam.d += (d - kam.d) * s; kam.x += (kz.x - kam.x) * s; kam.z += (kz.z - kam.z) * s;
    off.x += (rand.l + fw / 2 - W / 2 - off.x) * s; off.y += (rand.t + fh / 2 - H / 2 - off.y) * s;
    camera.position.set(kam.x + Math.sin(kam.az) * Math.cos(kam.el) * kam.d, 0.4 + Math.sin(kam.el) * kam.d, kam.z + Math.cos(kam.az) * Math.cos(kam.el) * kam.d);
    camera.lookAt(kam.x, 0.4, kam.z);
    camera.near = Math.max(1, kam.d - 40); camera.far = kam.d + 260;
    camera.setViewOffset(W, H, -off.x, -off.y, W, H);
  }

  function bieneFliegt(dt) {
    const b = biene;
    if ((modus === 'start' || modus === 'erkunden' || modus === 'fertig') && uhr > b.naechstes) {
      b.naechstes = uhr + 3.2 + Math.random() * 2.5;
      const z = platz.map((p, i) => [p.s, i]).filter(p => p[0] > 2), i = z.length ? z[Math.floor(Math.random() * z.length)][1] : Math.floor(Math.random() * 100);
      b.ziel.set(px((i % 10) + 1), 2.1, pz(Math.floor(i / 10) + 1) + 0.3);
    }
    if (RUHIG.matches) { b.pos.copy(b.ziel); b.v.set(0, 0, 0); }
    else { v1.copy(b.ziel).sub(b.pos).multiplyScalar(26).addScaledVector(b.v, -8.2); b.v.addScaledVector(v1, dt); b.pos.addScaledVector(b.v, dt); }
    b.dreh = Math.max(0, b.dreh - dt * 1.7); b.kopfschuetteln = Math.max(0, b.kopfschuetteln - dt * 1.4);
    const t = RUHIG.matches ? 0 : uhr;
    b.g.position.set(b.pos.x, b.pos.y + Math.sin(t * 2.3) * 0.09, b.pos.z);
    const blick = Math.atan2(b.v.x, Math.abs(b.v.z) + 2.4) * 0.9 + kam.az;
    b.g.rotation.set(-0.42 - Math.min(0.4, b.v.length() * 0.03), blick + weich(b.dreh) * Math.PI * 2 + Math.sin(b.kopfschuetteln * 22) * 0.35 * b.kopfschuetteln, -b.v.x * 0.035, 'YXZ');
    b.fluegel.forEach((f, i) => (f.rotation.z = (i ? 1 : -1) * (0.35 + (RUHIG.matches ? 0.2 : Math.sin(uhr * 62) * 0.55))));
  }

  /* ---------- Schleife ---------- */
  let last = 0, lang = 0, dpr = 1, sparsam = false, nr = 0;
  function bild(jetzt) {
    requestAnimationFrame(bild);
    const roh = (jetzt - last) / 1000; last = jetzt;
    const dt = Math.min(0.04, Math.max(0.001, roh)); uhr += dt; if (!RUHIG.matches) uZeit.value = uhr;
    // Auf langsamen Geräten Auflösung und Schattentakt senken statt ruckeln
    if (roh < 0.3) { lang = lang * 0.96 + roh * 0.04; if (lang > 0.03 && dpr > 0.8 && uhr > 4) { dpr = Math.max(0.75, dpr * 0.8); renderer.setPixelRatio(dpr); lang = 0.016; sparsam = true; renderer.shadowMap.autoUpdate = false; } }
    if (sparsam && ++nr % 3 === 0) renderer.shadowMap.needsUpdate = true;
    for (let i = tweens.length - 1; i >= 0; i--) { const t = tweens[i]; t.t += dt; if (t.t < 0) continue; const k = Math.min(1, t.t / t.dauer); t.fn(k); if (k >= 1) tweens.splice(i, 1); }
    if (schmutz) schmutz = schreibeBeete(dt);
    if (klSchmutz) klSchmutz = schreibeKloetze(dt);
    for (const s of [...zeilenSteine, ...spaltenSteine]) {
      const u = s.userData; if (Math.abs(u.an - u.ziel) < 0.003) continue;
      u.an += (u.ziel - u.an) * (RUHIG.matches ? 1 : Math.min(1, dt * 10)); s.scale.setScalar(1 + u.an * 0.3); u.stein.material.color.set(0xfff6e3).lerp(tmpC.set(0xffc02e), u.an);
    }
    if (fAktiv) {
      fAktiv = false;
      fu.forEach((f, i) => {
        if (f.l > 0) { f.l -= dt; f.vy -= f.g * dt; const br = 1 - dt * 1.4; f.vx *= br; f.vz *= br; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.r += dt * 6; fAktiv = true; }
        const s = f.l > 0 ? f.s * Math.min(1, (f.l / f.d) * 2.5) : 1e-4; m4.compose(v1.set(f.x || 0, f.y || 0, f.z || 0), q4.setFromEuler(e3.set(f.r || 0, (f.r || 0) * 0.7, 0)), v2.set(s, s, s)); funken.setMatrixAt(i, m4);
      });
      funken.instanceMatrix.needsUpdate = true;
    }
    if (!RUHIG.matches) {
      wolken.forEach(w => { w.position.x = w.userData.x + Math.sin(uhr * 0.07 + w.userData.i * 2) * 1.4; });
      deko[2].userData.rad.rotation.z = -uhr * 0.8; deko[3].userData.strahl.rotation.y = uhr * 0.7;
      deko[4].position.y = deko[4].userData.y + Math.sin(uhr * 0.6) * 0.25; const bo = deko[0].userData.boot; bo.position.y = MEER + 0.1 + Math.sin(uhr * 1.3) * 0.04; bo.rotation.z = Math.sin(uhr * 1.1) * 0.05;
    }
    bieneFliegt(dt); kamera(dt);
    renderer.render(scene, camera);
  }

  function groesse() {
    W = innerWidth; H = innerHeight; camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.setSize(W, H, false);
  }

  function pflanzenBilder() { // Porträt jeder Pflanze für die Etappen-Leiste
    const s = new T.Scene(), k = new T.PerspectiveCamera(24, 1, 0.1, 20), out = [];
    s.add(new T.HemisphereLight(0xffffff, 0xb9d98a, 2.2)); const l = new T.DirectionalLight(0xfff0d0, 2.6); l.position.set(-2, 4, 3); s.add(l);
    renderer.setPixelRatio(1); renderer.setSize(176, 176, false);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    for (const bau of PFLANZEN) {
      const [b, e] = bau(), m = new T.Mesh(M([...b, ...e]), mat); m.rotation.y = -0.25; s.add(m);
      const kiste = new T.Box3().setFromObject(m), mitte = kiste.getCenter(new T.Vector3()), g = kiste.getSize(new T.Vector3()), r = Math.max(g.x * 0.85, g.y) * 2.75;
      k.position.set(0, mitte.y + r * 0.22, r); k.lookAt(mitte.x, mitte.y, 0); renderer.render(s, k);
      const cv = document.createElement('canvas'); cv.width = cv.height = 176; cv.getContext('2d').drawImage(renderer.domElement, 0, 0); out.push(cv.toDataURL()); s.remove(m); m.geometry.dispose();
    }
    return out;
  }

  /* ---------- Eingabe auf der Insel ---------- */
  function eingabe(el) {
    const zeiger = new Map(); let weg = 0, abstand = 0;
    el.addEventListener('pointerdown', e => { zeiger.set(e.pointerId, [e.clientX, e.clientY]); if (zeiger.size === 1) weg = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      const v = zeiger.get(e.pointerId); if (!v) return;
      const dx = e.clientX - v[0], dy = e.clientY - v[1]; v[0] = e.clientX; v[1] = e.clientY; weg += Math.abs(dx) + Math.abs(dy);
      if (modus === 'frage' || modus === 'zeigen') return;
      if (zeiger.size === 2) { const [p, q] = [...zeiger.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (abstand) zoomen(d / abstand); abstand = d; }
      else if (weg > 8) { ziehAz -= dx * 0.006; ziehEl += dy * 0.004; ziehEl = Math.min(0.6, Math.max(-0.4, ziehEl)); }
    });
    const auf = e => { if (zeiger.delete(e.pointerId) && zeiger.size === 0 && weg < 8 && e.type === 'pointerup' && tippen && modus === 'erkunden') { const t = treffer(e.clientX, e.clientY); if (t) tippen(...t); } abstand = 0; };
    el.addEventListener('pointerup', auf); el.addEventListener('pointercancel', auf);
    el.addEventListener('wheel', e => { if (modus === 'erkunden') { e.preventDefault(); zoomen(Math.exp(-e.deltaY * 0.0012)); } }, { passive: false });
  }
  const zoomen = f => { kz.zoom = Math.min(2.6, Math.max(0.8, kz.zoom * f)); };
  function treffer(x, y) {
    const r = new T.Raycaster(); r.setFromCamera(new T.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), camera);
    const p = r.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -0.15), new T.Vector3()); if (!p) return null;
    const b = Math.round(p.x / P + 5.5), a = Math.round(p.z / P + 5.5); return a >= 1 && a <= 10 && b >= 1 && b <= 10 ? [a, b] : null;
  }

  /* ---------- Schnittstelle ---------- */
  const steine = (a, b) => { zeilenSteine.forEach((s, i) => (s.userData.ziel = i + 1 === a ? 1 : 0)); spaltenSteine.forEach((s, i) => (s.userData.ziel = i + 1 === b ? 1 : 0)); };
  const Welt = {
    async start(canvas) {
      try {
        renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch (e) { return false; }
      try { await Promise.race([document.fonts.load('80px "Bagel Fat One"', '0123456789'), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* Ersatzschrift */ }
      renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.02; renderer.setClearColor(0x000000, 0);
      bilder = pflanzenBilder();
      const klein = Math.min(innerWidth, innerHeight) < 600;
      dpr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(dpr);
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      scene = new T.Scene(); scene.background = c(0x0a5f7a); camera = new T.PerspectiveCamera(26, 1, 1, 400); uhr = 0;
      scene.add(new T.HemisphereLight(0xe8f8ff, 0xd9b77a, 1.75));
      sonne = new T.DirectionalLight(0xffe8c2, 3.1); sonne.position.set(-11, 16, 8); sonne.castShadow = true;
      Object.assign(sonne.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, near: 2, far: 42 }); sonne.shadow.mapSize.setScalar(klein ? 1536 : 2560); sonne.shadow.bias = -0.0006; sonne.shadow.normalBias = 0.03; sonne.shadow.radius = 4;
      scene.add(sonne);
      baueMeer(); baueInsel(); baueBiene(); baueDeko();
      funken = viele(new T.SphereGeometry(0.075, 7, 5).scale(1, 0.45, 1), new T.MeshStandardMaterial({ roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.12 }), FN, false);
      for (let i = 0; i < FN; i++) { setMatrix(funken, i, 0, -5, 0, 0, 0, 1e-4); funken.setColorAt(i, tmpC.set(0xffffff)); } scene.add(funken);
      groesse(); addEventListener('resize', groesse); eingabe(canvas);
      ok = true; schreibeBeete(0.01); schreibeKloetze(0.01); kamera(0, true); last = performance.now(); requestAnimationFrame(bild);
      return true;
    },
    get bilder() { return bilder; },
    get modus() { return modus; },
    raender(r, sofort) { Object.assign(rand, r); if (ok && sofort) kamera(0, true); },
    ansicht(m) { if (m !== modus) { ziehAz = ziehEl = 0; kz.zoom = 1; kz.x = kz.z = 0; } modus = m; zeigSchilder = m === 'erkunden' ? 1 : 0; klSchmutz = schmutz = true; if (!klAktiv) platz.forEach(p => (p.duckZ = ruhe())); if (biene) biene.naechstes = 0; if (m !== 'frage' && m !== 'zeigen') steine(0, 0); },
    beiTipp(f) { tippen = f; },
    // stufen: (a, b) => 0…5. welle: Wachstum läuft vom Eck über die Insel
    stufen(fn, welle = 0) {
      for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) { const p = platz[idx(a, b)], s = fn(a, b); if (s !== p.s) { p.s = s; p.warte = welle * (a + b - 2); } }
      schmutz = true;
    },
    sofort() { platz.forEach(p => { p.g = G0[p.s]; p.x = X0[p.s]; p.k = p.s === 1 ? 1 : 0; p.b = p.s === 0 ? 0 : p.s === 5 ? 2 : 1; p.warte = 0; }); schmutz = true; },
    frage(f) {
      if (!ok) return;
      this.kloetzeWeg(); aktiv = f;
      // Bei „6 × ? = 42“ darf die Insel die gesuchte Zahl nicht verraten
      if (f.form === 'mal') { steine(f.a, f.b); biene.ziel.set(px(f.b), 1.75, pz(f.a) + 0.35); }
      else { steine(f.a, 0); biene.ziel.set(px(0) + 0.6, 1.7, pz(f.a) + 0.3); }
      kz.x = px(f.form === 'mal' ? f.b : 3) * 0.12; kz.z = pz(f.a) * 0.12;
    },
    richtig(f, gross) {
      if (!ok) return;
      steine(f.a, f.b); biene.ziel.set(px(f.b), 1.5, pz(f.a) + 0.3); biene.dreh = 1;
      const art = L.etappeVon[f.k];
      for (const [a, b] of f.a === f.b ? [[f.a, f.b]] : [[f.a, f.b], [f.b, f.a]]) { const p = platz[idx(a, b)]; p.vg += 2.6; p.vk += 3; stoss(px(b), 0.8, pz(a), gross ? 26 : 12, [...PFARBEN[art], F.honig], gross ? 3.1 : 2.3); }
      schmutz = true;
    },
    falsch() { if (ok) biene.kopfschuetteln = 1; },
    kloetze(t, beiReihe) {
      if (!ok) return;
      klAktiv = t; const zeit = RUHIG.matches ? 0 : 0.13; const farben = [c(F.koralle), c(F.honig)];
      for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) {
        const k = kl[idx(a, b)], drin = a <= t.m && b <= t.n, geist = a > t.m && a <= t.m + t.geist && b <= t.n;
        k.ziel = drin || geist ? 1 : 0; k.h = 0; k.geist = geist; k.warte = ((a - 1) + (b - 1) * 0.12) * zeit;
        let g = 0, z = a; while (g < t.gruppen.length - 1 && z > t.gruppen[g]) z -= t.gruppen[g++];
        kloetze.setColorAt(idx(a, b), geist ? c(0xdff3f2) : farben[g % 2]);
        platz[idx(a, b)].duckZ = drin || geist ? 0 : 0.55;
      }
      kloetze.instanceColor.needsUpdate = true; klSchmutz = schmutz = true; steine(t.m, t.n);
      if (beiReihe) for (let a = 1; a <= t.m; a++) { let an = false; const lauf = klAktiv; tween(0.01, () => { if (!an && klAktiv === lauf) { an = true; beiReihe(a); } }, a * zeit); }
      biene.ziel.set(px(Math.min(10, t.n + 1.6)), 1.6, pz(t.m) + 0.2); kz.x = px(t.n) * 0.1; kz.z = pz(t.m) * 0.1;
    },
    kloetzeWeg() { if (!klAktiv) return; klAktiv = null; kl.forEach(k => { k.ziel = 0; k.warte = 0; }); platz.forEach(p => (p.duckZ = ruhe())); klSchmutz = schmutz = true; },
    deko(i, an, pop) {
      const g = deko[i]; if (!g || g.userData.an === an) return; g.userData.an = an;
      if (an) { g.visible = true; if (pop && !RUHIG.matches) { g.scale.setScalar(0.001); tween(1.2, t => g.scale.setScalar(Math.max(0.001, feder(t))), 0.25); const p = i === 6 ? biene.pos : g.position; stoss(p.x, i === 5 ? 6 : p.y + 1.2, p.z, 40, [0xffffff, F.honig, F.koralle], 4); } else g.scale.setScalar(1); }
      else if (pop && !RUHIG.matches) tween(0.45, t => { g.scale.setScalar(Math.max(0.001, 1 - weich(t))); if (t >= 1 && !g.userData.an) g.visible = false; }); else g.visible = false;
    },
    feuerwerk(n = 7) { for (let i = 0; i < n; i++) { let los = false; tween(0.01, () => { if (los) return; los = true; stoss((Math.random() - 0.5) * 13, 3.5 + Math.random() * 2.5, (Math.random() - 0.5) * 8, 40, PFARBEN[(i * 3 + 1) % 7].concat(F.honig), 4.6, 3.2, 1.7); }, i * 0.38); } }
  };
  window.Welt = Welt;
})();
