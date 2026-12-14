// Décor de l'étape spatiale (Adrien 14/12) : Lune, Mars, Saturne, Jupiter, Soleil.
// Lune, Mars et les lunes (Titan, Io, Europe) : sol à relief, cratères, rochers. Saturne, Jupiter, Soleil : piste
// suspendue dans le vide, mer de nuages (ou de plasma) loin en dessous, astre géant dans le ciel.
// Style maison : aplats, lumière néon en matière émissive, décor répétitif instancié, ciel et astres dessinés en shader.
import * as THREE from 'three';
import { queryTrack } from '../shared/track.js';
import { SUN_DIR, makeSky, buildRoad } from './scene.js';

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
const glow = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
const v3 = (c) => `vec3(${new THREE.Color(c).toArray().map((x) => x.toFixed(3)).join(',')})`;

// Réglages par carte : sol (ou vide), couleurs, astre dans le ciel, brume
function lookOf(def) {
  const n = def.name;
  const base = {
    lune: { ground: 0x8a8c98, ground2: 0x5c5e6a, fog: 0x05060c, fogNear: 500, fogFar: 2600, sky: null, body: 'terre', road: 0x3a3d4a, kerb: [0xe8f4ff, 0x4a8cff], hemi: [0xbfd0ff, 0x2a2c38, 0.7], sun: [0xffffff, 2.8], craters: true, rocks: 0x6e707c },
    mars: { ground: 0xb4603a, ground2: 0x7a3420, fog: 0xc07a5c, fogNear: 260, fogFar: 1900, sky: [[0.95, 0.62, 0.5], [0.78, 0.45, 0.38], [0.32, 0.16, 0.2], [0.6, 0.3, 0.22], [1.0, 0.85, 0.7]], body: null, road: 0x4a3030, kerb: [0xffe0c0, 0xff6a1f], hemi: [0xffc8a8, 0x5a2a20, 1.0], sun: [0xffe6d0, 2.2], craters: true, rocks: 0x8a4228, mesas: true },
    saturne: { ground: null, fog: 0x0c0a1e, fogNear: 700, fogFar: 3000, sky: null, body: 'saturne', road: 0x2a2a44, kerb: [0xfff0c8, 0x9a7aff], hemi: [0xd8c8ff, 0x1a1430, 0.8], sun: [0xfff2d8, 2.4], deck: [0xd8c08a, 0xa88a5a, 0xf0e0b8] },
    jupiter: { ground: null, fog: 0x120820, fogNear: 700, fogFar: 3000, sky: null, body: 'jupiter', road: 0x2c1a34, kerb: [0xffd0ec, 0xff2a8a], hemi: [0xffc8e8, 0x20102a, 0.8], sun: [0xfff0e0, 2.3], deck: [0xc87a5a, 0x8a4a3a, 0xf0d8b8] },
    soleil: { ground: null, fog: 0x3a0e04, fogNear: 600, fogFar: 2800, sky: [[1.0, 0.45, 0.12], [0.55, 0.12, 0.04], [0.12, 0.02, 0.02], [1.0, 0.5, 0.1], [1.0, 0.8, 0.4]], body: null, road: 0x1a1210, kerb: [0xfff4d0, 0xff7a10], hemi: [0xffb070, 0x401008, 1.1], sun: [0xffd8a0, 2.6], plasma: true },
  }[def.astre] || {};
  const L = { ...base };
  if (n === 'Brumes de Titan') Object.assign(L, { ground: 0xa86e3a, ground2: 0x6a4020, fog: 0xc88a4a, fogNear: 120, fogFar: 1100, sky: [[0.95, 0.66, 0.36], [0.8, 0.5, 0.25], [0.45, 0.25, 0.12], [0.6, 0.38, 0.2], [1.0, 0.8, 0.5]], body: 'saturne', craters: false, rocks: 0x7a4a26, deck: null, hemi: [0xffd0a0, 0x4a2a14, 1.1] });
  if (n === 'Io Volcanique') Object.assign(L, { ground: 0xd8c04a, ground2: 0xc0602a, fog: 0x1a0c10, fogNear: 600, fogFar: 2800, sky: null, body: 'jupiter', craters: false, rocks: 0x8a6a20, volcanoes: true, deck: null, hemi: [0xffe0a0, 0x3a2010, 1.0] });
  if (n === 'Europe Gelée') Object.assign(L, { ground: 0xe4ecf6, ground2: 0xb4c8dc, fog: 0x0a0c18, fogNear: 600, fogFar: 2800, sky: null, body: 'jupiter', craters: false, rocks: 0xc8d8ea, cracks: true, spikes: true, deck: null, road: 0x3a4458, hemi: [0xd8e8ff, 0x303848, 1.0] });
  if (n === 'Base Séléné') L.base = true;
  if (n === 'Face Cachée') Object.assign(L, { body: null, sun: [0xb8c8ff, 0.6], hemi: [0x6a7aa8, 0x0a0a14, 0.45] });
  if (n === 'Olympus Mons') L.olympus = true;
  if (n === 'Tempête Rouge') Object.assign(L, { fogNear: 60, fogFar: 700, fog: 0xb0603a, domes: true });
  if (n === 'Canyon Valles') L.canyon = true;
  if (n === 'Anneau de Glace' || n === 'Division de Cassini') L.iceBlocks = true;
  if (n === 'Bandes d\'Orage') L.lightning = true;
  if (n === 'Arches de Plasma' || n === 'Couronne') L.arches = true;
  return L;
}

// Saturne réaliste (Adrien 15/12) : planète aplatie à bandes fines, pôle bleuté, ombre des anneaux sur la planète,
// anneaux au profil réel (C pâle, B dense, division de Cassini, A avec la division d'Encke, F fin) et ombre de la planète sur les anneaux.
export const SATURN_RING_GLSL = `
  float hsh(float x){ return fract(sin(x*127.1)*43758.5453); }
  vec4 ringAt(float r){ // r en rayons de Saturne ; rgb = couleur, a = opacité
    float n = hsh(floor(r*420.0))*0.5 + hsh(floor(r*1500.0))*0.35 + hsh(floor(r*90.0))*0.4;
    vec3 c = vec3(0.0); float a = 0.0;
    if (r > 1.24 && r < 1.525) { a = 0.10 + 0.10*n; c = vec3(0.55,0.5,0.44); }                       // anneau C
    else if (r >= 1.525 && r < 1.95) { float k = smoothstep(1.525,1.62,r); a = mix(0.35,0.92,k)*(0.8+0.25*n); c = mix(vec3(0.78,0.7,0.56), vec3(0.93,0.86,0.72), k*(0.6+0.4*n)); } // anneau B
    else if (r >= 1.95 && r < 2.025) { a = 0.04*n; c = vec3(0.4,0.38,0.36); }                       // division de Cassini
    else if (r >= 2.025 && r < 2.27) { a = (0.55 + 0.25*n) * (1.0 - 0.9*(1.0 - smoothstep(0.0,0.006,abs(r-2.214)))); c = vec3(0.8,0.74,0.62)*(0.9+0.15*n); } // anneau A + division d'Encke
    else if (abs(r - 2.326) < 0.006) { a = 0.35; c = vec3(0.85,0.82,0.76); }                         // anneau F
    a *= smoothstep(1.24,1.26,r);
    return vec4(c, clamp(a,0.0,1.0));
  }`;
function saturnBody(uTime) {
  const g = new THREE.Group();
  g.rotation.set(0.5, 0, 0.38); // inclinaison des anneaux vue depuis la piste
  g.updateMatrix();
  const sunL = SUN_DIR.clone().normalize().applyQuaternion(g.quaternion.clone().invert());
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
    fog: false, depthWrite: false, uniforms: { sunL: { value: sunL } },
    vertexShader: 'varying vec3 vP; varying vec3 vV; void main(){ vP = position; vec4 w = modelMatrix*vec4(position,1.); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP; varying vec3 vV; uniform vec3 sunL; ${SATURN_RING_GLSL}
      void main(){
        vec3 n = normalize(vP); float lat = n.y, lon = atan(n.z, n.x);
        float f = lat + 0.006*sin(lon*4.0 + lat*30.0);
        float b = 0.5 + 0.22*sin(f*36.0) + 0.14*sin(f*77.0+1.3) + 0.08*sin(f*151.0+2.1) + 0.05*sin(f*290.0);
        vec3 col = mix(vec3(0.66,0.5,0.31), vec3(0.94,0.86,0.66), clamp(b,0.0,1.0));
        col = mix(col, vec3(0.97,0.9,0.72), smoothstep(0.18,0.0,abs(lat-0.04))*0.5);   // zone équatoriale claire
        col = mix(col, vec3(0.52,0.58,0.64), smoothstep(0.72,0.95,lat));               // pôle nord bleuté
        col = mix(col, vec3(0.6,0.52,0.4), smoothstep(0.75,0.97,-lat));
        float d = dot(n, normalize(sunL));
        float l = pow(max(d, 0.0), 0.75) * (0.55 + 0.45*pow(max(dot(n, normalize(vV)), 0.0), 0.35)); // terminateur + assombrissement du bord
        // ombre des anneaux sur la planète
        if (sunL.y * n.y < 0.0 && d > 0.0) { float t = -n.y / sunL.y; vec2 q = n.xz + sunL.xz * t; l *= 1.0 - 0.85 * ringAt(length(q)).a; }
        col *= l * 1.05 + 0.015;
        gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  planet.scale.set(1, 0.9, 1); planet.renderOrder = -3; g.add(planet);
  const rg = new THREE.RingGeometry(1.24, 2.34, 256, 1); rg.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(rg, new THREE.ShaderMaterial({
    fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { sunL: { value: sunL } },
    vertexShader: 'varying vec3 vP; varying float vSide; uniform vec3 sunL; void main(){ vP = position; vec3 cl = (inverse(modelMatrix) * vec4(cameraPosition,1.)).xyz; vSide = sign(cl.y) * sign(sunL.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; varying float vSide; uniform vec3 sunL; ${SATURN_RING_GLSL}
      void main(){
        vec4 R = ringAt(length(vP.xz));
        vec3 s = normalize(sunL); float bb = dot(vP, s), cc = dot(vP, vP) - 0.81;
        float sh = (bb*bb - cc > 0.0 && -bb - sqrt(bb*bb - cc) > 0.0) ? 0.08 : 1.0; // ombre de la planète
        float lit = vSide > 0.0 ? 1.0 : 0.45 * (1.0 - R.a * 0.6);                   // face éclairée ou face à contre-jour
        vec3 col = R.rgb * (0.12 + 0.95 * lit) * sh;
        gl_FragColor = vec4(pow(col, vec3(2.2)), R.a);
        #include <colorspace_fragment>
      }`,
  }));
  ring.renderOrder = -1; g.add(ring);
  // les anneaux derrière la planète sont cachés par elle : on dessine la planète en écrivant la profondeur
  planet.material.depthWrite = true; planet.material.transparent = true; ring.material.depthTest = true;
  return g;
}

// Astre géant dans le ciel : sphère dessinée en shader (bandes, taches, continents), avec ou sans anneaux
function skyBody(kind, uTime) {
  if (kind === 'saturne') return saturnBody(uTime);
  const g = new THREE.Group();
  const frag = {
    terre: `vec3 n = normalize(vP);
      float c = 0.0, amp = 1.0; vec3 q = n * 2.3;
      for (int i = 0; i < 5; i++) { c += amp * sin(q.x * 1.7 + sin(q.y * 2.3 + 1.1)) * sin(q.z * 1.9 + sin(q.x * 1.3 + 2.0)) * sin(q.y * 1.5 + 0.7); q = q * 2.03 + vec3(1.7, 3.1, 0.6); amp *= 0.5; }
      float land = smoothstep(0.08, 0.16, c);
      vec3 col = mix(vec3(0.02,0.09,0.3), vec3(0.04,0.2,0.45), smoothstep(-0.4, 0.08, c));             // océans, plus clairs près des côtes
      vec3 ground = mix(vec3(0.16,0.3,0.1), vec3(0.55,0.45,0.28), smoothstep(0.2, 0.55, c + 0.3*abs(n.y))); // forêts / déserts
      col = mix(col, ground, land);
      col = mix(col, vec3(0.92,0.95,1.0), smoothstep(0.78, 0.9, abs(n.y)));                              // calottes
      float cl = 0.0; vec3 w = n * 3.0 + vec3(uT * 0.004, 0.0, 0.0); float ca = 1.0;
      for (int i = 0; i < 4; i++) { cl += ca * sin(w.x * 2.1 + sin(w.z * 1.7)) * sin(w.y * 2.6 + sin(w.x * 1.9)); w = w * 1.9 + 3.7; ca *= 0.55; }
      col = mix(col, vec3(1.0), smoothstep(0.35, 0.8, cl) * 0.85);                                       // nuages
      col += vec3(0.12,0.25,0.6) * pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.0) * 1.2;   // atmosphère au bord`,
    lune: `vec3 n = normalize(vP); float m = sin(n.x*5.0+1.0)*sin(n.y*4.0)*sin(n.z*6.0+2.0) + 0.4*sin(n.x*17.0)*sin(n.z*15.0+n.y*9.0);
      vec3 col = mix(vec3(0.72,0.72,0.74), vec3(0.42,0.42,0.46), smoothstep(0.1, 0.5, m));`,
    mars: `vec3 n = normalize(vP); float m = sin(n.x*6.0+sin(n.y*4.0))*sin(n.z*5.0+1.3) + 0.3*sin(n.y*15.0+n.x*7.0);
      vec3 col = mix(vec3(0.78,0.36,0.18), vec3(0.5,0.22,0.12), smoothstep(0.0, 0.6, m)); col = mix(col, vec3(0.95,0.93,0.9), smoothstep(0.88, 0.97, abs(n.y)));`,
    jupiter: `vec3 n = normalize(vP); float w = sin(n.x*4.0 + uT*0.02)*0.15; float b = sin((n.y+w)*34.0);
      vec3 col = mix(vec3(0.92,0.84,0.72), vec3(0.72,0.42,0.28), b*0.5+0.5);
      float spot = length(vec2((atan(n.z, n.x) - 0.6) * 2.2, (n.y + 0.32) * 6.0)); col = mix(vec3(0.82,0.28,0.18), col, smoothstep(0.55, 0.9, spot));`,
  }[kind];
  const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({
    fog: false, depthWrite: false, uniforms: { uT: uTime, sunDir: { value: SUN_DIR } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform float uT; uniform vec3 sunDir;
      void main(){ ${frag}
        float l = clamp(dot(normalize(vN), normalize(sunDir)) * 0.9 + 0.25, 0.06, 1.0);
        gl_FragColor = vec4(pow(col * l, vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sph.renderOrder = -2; g.add(sph);
  if (kind === 'saturne') {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 2.3, 128, 1), new THREE.ShaderMaterial({
      fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec2 vP; void main(){ float r = length(vP); float b = sin(r*60.0)*0.5+0.5; float gap = smoothstep(0.02,0.05,abs(r-1.92));
        vec3 col = mix(vec3(0.78,0.68,0.5), vec3(0.95,0.88,0.72), b); gl_FragColor = vec4(pow(col, vec3(2.2)), (0.55 + 0.35*b) * gap);
        #include <colorspace_fragment>
      }`,
    }));
    ring.rotation.x = -Math.PI / 2 + 0.35; ring.renderOrder = -1; g.add(ring);
  }
  return g;
}

// Mer de nuages (ou de plasma) sous les pistes suspendues : grand plan animé en shader
function deck(colors, plasma, uTime, cx, cz, fogC) {
  const [a, b, c] = colors || [0xff7a10, 0x8a1a00, 0xffe080];
  const m = new THREE.ShaderMaterial({
    fog: false, uniforms: { uT: uTime },
    vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vW; uniform float uT;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 p = vW / ${plasma ? '140.0' : '520.0'};
        float t = uT * ${plasma ? '0.12' : '0.03'};
        float v = n(p + vec2(t, 0.0)) * 0.55 + n(p * 2.3 - vec2(0.0, t * 1.4)) * 0.3 + n(p * 5.1 + t) * 0.15;
        ${plasma ? 'float band = v;' : 'float band = sin(vW.y / 90.0 + v * 3.0) * 0.5 + 0.5;'}
        vec3 col = mix(${v3(b)}, ${v3(a)}, smoothstep(0.2, 0.8, band));
        col = mix(col, ${v3(c)}, smoothstep(${plasma ? '0.68, 0.95' : '0.75, 1.0'}, v));
        float d = length(vW - cameraPosition.xz);
        col = ${plasma ? 'col' : 'mix(col, vec3(dot(col, vec3(0.33))), 0.25) * 0.55'};
        col = mix(col, ${v3(fogC)}, smoothstep(${plasma ? '600.0, 7000.0' : '200.0, 4200.0'}, d)); // se fond dans la brume vers l'horizon
        gl_FragColor = vec4(pow(col, vec3(2.2)) * ${plasma ? '2.2' : '1.0'}, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000, 1, 1).rotateX(-Math.PI / 2), m);
  p.position.set(cx, plasma ? -260 : -420, cz); p.userData.flat = true; p.renderOrder = -3;
  return p;
}

// Ruban de piste suspendue : dalle sombre sous la route, liserés lumineux sur la tranche
function ribbon(T, pal, half) {
  const pos = [], idx = [], col = [];
  const c0 = new THREE.Color(0x14121c), cg = glow(pal.neon, 2.2);
  const ring = [[-half, 0.0, c0], [-half - 0.6, -0.5, cg], [-half, -1.6, c0], [half, -1.6, c0], [half + 0.6, -0.5, cg], [half, 0.0, c0]];
  const K = ring.length;
  for (let i = 0; i <= T.N; i++) {
    const k = i % T.N;
    for (const [lat, y, c] of ring) { pos.push(T.px[k] + T.rx[k] * lat, y, T.pz[k] + T.rz[k] * lat); col.push(c.r, c.g, c.b); }
    if (i < T.N) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + K; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
  m.userData.flat = true; m.userData.noShadow = true;
  return m;
}

export function buildSpace(scene, root, T, quality) {
  const def = T.def, L = lookOf(def), rand = rng(def.id.length * 977 + def.name.charCodeAt(0)), hi = quality !== 'low';
  const pal = { neon: 0xffffff, neon2: 0xffffff, ...(def.da || {}) };
  const uTime = { value: 0 };
  scene.fog = new THREE.Fog(L.fog, L.fogNear, L.fogFar);
  scene.background = new THREE.Color(L.fog);
  root.add(new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]));
  const sun = new THREE.DirectionalLight(L.sun[0], L.sun[1]);
  sun.position.copy(SUN_DIR).multiplyScalar(200); root.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(pal.neon, 0.5); rim.position.set(-0.6, 0.4, 0.7); root.add(rim);

  let cx = 0, cz = 0, R = 0;
  for (let i = 0; i < T.N; i++) { cx += T.px[i]; cz += T.pz[i]; } cx /= T.N; cz /= T.N;
  for (let i = 0; i < T.N; i++) R = Math.max(R, Math.hypot(T.px[i] - cx, T.pz[i] - cz));
  const latOf = (x, z) => Math.abs(queryTrack(T, x, z).lat) - T.limit;

  // Ciel : dégradé (Mars, Titan, Soleil) ou noir étoilé
  if (L.sky) root.add(makeSky(...L.sky));
  {
    const n = hi ? 2600 : 1200, p = new Float32Array(n * 3), c = new Float32Array(n * 3), col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const u = rand() * 2 - 1, a = rand() * Math.PI * 2, s = Math.sqrt(1 - u * u), r = 2700;
      p.set([Math.cos(a) * s * r, Math.abs(u) * r * (L.sky ? 1 : 0.98) - (L.sky ? 0 : 60), Math.sin(a) * s * r], i * 3);
      col.setHSL(0.55 + rand() * 0.15, 0.4, 0.75 + rand() * 0.25).multiplyScalar(L.sky ? 0.35 : 1); c.set([col.r, col.g, col.b], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ size: hi ? 2.2 : 1.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }));
    stars.frustumCulled = false; stars.renderOrder = -4; stars.userData.flat = true;
    stars.onBeforeRender = (r, s, cam) => { stars.position.copy(cam.position); stars.updateMatrixWorld(); };
    root.add(stars);
  }
  // Les autres astres du système solaire dans le ciel (Adrien 15/12 : tous sauf celui sur lequel on roule).
  // Taille apparente exagérée pour qu'on les voie ; ils suivent la caméra pour rester à l'horizon.
  const SKY = {
    lune: [['terre', 230, [0.55, 0.32, 0.77]], ['mars', 26, [-0.7, 0.35, 0.4]], ['jupiter', 40, [-0.2, 0.5, -0.85]], ['saturne', 34, [0.8, 0.42, -0.4]]],
    mars: [['terre', 34, [0.5, 0.4, 0.75]], ['lune', 14, [0.58, 0.36, 0.72]], ['jupiter', 70, [-0.6, 0.3, 0.7]], ['saturne', 46, [0.75, 0.3, -0.55]]],
    saturne: [['jupiter', 120, [-0.55, 0.22, 0.8]], ['mars', 18, [0.3, 0.45, -0.85]], ['terre', 20, [0.85, 0.35, 0.3]], ['lune', 9, [0.87, 0.38, 0.26]]],
    jupiter: [['saturne', 150, [0.62, 0.22, 0.75]], ['mars', 22, [-0.4, 0.5, -0.75]], ['terre', 24, [-0.8, 0.35, 0.35]], ['lune', 10, [-0.82, 0.39, 0.31]]],
    soleil: [['terre', 60, [0.6, 0.3, 0.75]], ['lune', 22, [0.66, 0.36, 0.7]], ['mars', 48, [-0.7, 0.28, 0.55]], ['jupiter', 150, [-0.3, 0.25, -0.9]], ['saturne', 130, [0.85, 0.3, -0.45]]],
  }[def.astre] || [];
  for (const [kind, size, d] of SKY) {
    if (kind === 'terre' && def.name === 'Face Cachée') continue; // la Terre ne se voit jamais depuis la face cachée
    const b = skyBody(kind, uTime);
    b.scale.setScalar(size);
    const dir = new THREE.Vector3(...d).normalize().multiplyScalar(2300);
    b.userData.flat = true;
    b.children[0].onBeforeRender = (r, sc, cam) => { b.position.copy(cam.position).add(dir); b.updateMatrixWorld(true); };
    b.traverse((o) => { o.frustumCulled = false; });
    root.add(b);
  }
  // Astéroïdes qui traversent le ciel en tournant sur eux-mêmes (Adrien 15/12)
  {
    const N = hi ? 70 : 36, geo = new THREE.IcosahedronGeometry(1, 1), pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) { const k = 0.75 + 0.5 * Math.abs(Math.sin(pa.getX(i) * 7.1 + pa.getY(i) * 3.3) * Math.cos(pa.getZ(i) * 5.7)); pa.setXYZ(i, pa.getX(i) * k * 1.3, pa.getY(i) * k * 0.9, pa.getZ(i) * k); }
    geo.computeVertexNormals();
    const tint = { lune: 0x8a8a92, mars: 0x8a5a44, saturne: 0x9c9488, jupiter: 0x8a6a5a, soleil: 0x5a3a2a }[def.astre] || 0x888888;
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: tint, roughness: 0.95, flatShading: true }), N);
    const A = []; for (let i = 0; i < N; i++) {
      const a = rand() * Math.PI * 2, sp = 6 + rand() * 22;
      A.push({ x: (rand() - 0.5) * 3000, z: (rand() - 0.5) * 3000, y: 60 + rand() * 320, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: (rand() - 0.5) * 2, s: 1.5 + rand() * (rand() < 0.15 ? 26 : 8), rx: rand() * 6, ry: rand() * 6, w: 0.1 + rand() * 0.6 });
    }
    const o = new THREE.Object3D(), wrap = (v) => ((v % 3000) + 4500) % 3000 - 1500;
    im.frustumCulled = false; im.userData.flat = true;
    im.onBeforeRender = () => {
      const t = uTime.value;
      A.forEach((q, i) => {
        o.position.set(cx + wrap(q.x + q.vx * t), q.y + Math.sin(t * 0.1 + i) * 6 * q.vy, cz + wrap(q.z + q.vz * t));
        o.rotation.set(q.rx + t * q.w, q.ry + t * q.w * 0.7, 0); o.scale.setScalar(q.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
    };
    root.add(im);
  }
  // Soleil : disque éblouissant dans le ciel (sauf sur le Soleil lui-même et sur la face cachée de la Lune)
  if (def.astre !== 'soleil' && def.name !== 'Face Cachée') {
    const s = new THREE.Mesh(new THREE.CircleGeometry(def.astre === 'lune' || def.astre === 'mars' ? 60 : 28, 32), new THREE.MeshBasicMaterial({ color: glow(0xfff4e0, 2.2), fog: false, toneMapped: false, depthWrite: false }));
    const dir = SUN_DIR.clone().multiplyScalar(2500);
    s.onBeforeRender = (r, sc, cam) => { s.position.copy(cam.position).add(dir); s.lookAt(cam.position); s.updateMatrixWorld(); };
    s.frustumCulled = false; s.renderOrder = -2; s.userData.flat = true; root.add(s);
  }

  // Sol (astres et lunes rocheux) ou vide avec mer de nuages / plasma
  if (L.ground != null) {
    const g = new THREE.PlaneGeometry(3400, 3400, 240, 240); g.rotateX(-Math.PI / 2);
    const cols = [], c = new THREE.Color(), c2 = new THREE.Color(L.ground2);
    for (let i = 0; i < g.attributes.position.count; i++) {
      const x = g.attributes.position.getX(i), z = g.attributes.position.getZ(i);
      const n = Math.sin(x * 0.011 + Math.sin(z * 0.007) * 2) * Math.sin(z * 0.013 + x * 0.003) * 0.5 + 0.5;
      c.setHex(L.ground).lerp(c2, n * 0.55 + (Math.sin(x * 0.07) * Math.sin(z * 0.06)) * 0.08); cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.userData.groundStep = 14; m.position.set(cx, -0.02, cz); m.receiveShadow = true; root.add(m);
    const rg = new THREE.RingGeometry(1680, 9000, 72, 1); rg.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: L.ground2 })); ring.position.set(cx, -0.06, cz); ring.userData.flat = true; root.add(ring);
  } else {
    root.add(deck(L.deck, !!L.plasma, uTime, cx, cz, L.fog));
    root.add(ribbon(T, pal, T.limit + 4.2));
  }

  root.add(buildRoad(T, { road: L.road, kerbA: L.kerb[0], kerbB: L.kerb[1], line: L.kerb[0], wallA: 0x1a1a26, wallB: L.kerb[1], wallH: L.ground == null ? 1.2 : 0.9 }));

  // ---- Décor (toujours à bonne distance de la piste : jamais collé à la route) ----
  const dummy = new THREE.Object3D();
  const instanced = (geo, mat, spots, fn, shadow = false) => {
    if (!spots.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, spots.length), c = new THREE.Color();
    spots.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); c.set(0xffffff); fn(dummy, p, i, c); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, c); });
    im.castShadow = shadow && hi; im.receiveShadow = true; root.add(im); return im;
  };
  const scatter = (count, minLat, maxR, extra = 0) => {
    const out = [];
    for (let t = 0; t < count * 8 && out.length < count; t++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * maxR, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (latOf(x, z) > minLat + extra) out.push([x, z]);
    }
    return out;
  };
  if (L.ground != null) {
    // Cratères : bourrelet + fond plus sombre
    if (L.craters) {
      const spots = scatter(hi ? 70 : 35, 14, R + 700, 0).map(([x, z]) => [x, z, 8 + rand() * 30]).filter(([x, z, r]) => latOf(x, z) > r + 10);
      instanced(new THREE.TorusGeometry(1, 0.18, 6, 22).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: L.ground }), spots, (o, [x, z, r], i, c) => { o.position.set(x, 0.2, z); o.scale.set(r, r * 0.8, r); c.setHex(L.ground).offsetHSL(0, 0, 0.04); });
      instanced(new THREE.CircleGeometry(1, 22).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: L.ground2, polygonOffset: true, polygonOffsetFactor: -2 }), spots, (o, [x, z, r]) => { o.position.set(x, 0.06, z); o.scale.setScalar(r * 0.95); });
    }
    // Rochers
    const rocks = scatter(hi ? 260 : 120, 7, R + 600);
    instanced(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: L.rocks, flatShading: true }), rocks, (o, [x, z], i, c) => { const s = 0.6 + rand() * (rand() < 0.1 ? 6 : 2.2); o.position.set(x, s * 0.3, z); o.scale.set(s, s * (0.5 + rand() * 0.5), s * (0.7 + rand() * 0.6)); o.rotation.set(rand(), rand() * 6, rand()); c.setHex(L.rocks).offsetHSL(0, 0, (rand() - 0.5) * 0.08); }, true);
    // Mesas et buttes rouges (Mars)
    if (L.mesas || L.canyon) {
      const sp = scatter(L.canyon ? 60 : 24, 40, R + 900, 0).map(([x, z]) => [x, z, 25 + rand() * 60]).filter(([x, z, r]) => latOf(x, z) > r + 20);
      instanced(new THREE.CylinderGeometry(0.8, 1, 1, 9).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0x9a4a2a, flatShading: true }), sp, (o, [x, z, r], i, c) => { o.position.set(x, -2, z); o.scale.set(r, (L.canyon ? 60 : 25) + rand() * 50, r * (0.7 + rand() * 0.5)); o.rotation.y = rand() * 6; c.setHex(0x9a4a2a).offsetHSL(0, 0, (rand() - 0.5) * 0.08); }, true);
    }
    // Olympus Mons : volcan géant au loin
    if (L.olympus) { const v = new THREE.Mesh(new THREE.ConeGeometry(900, 260, 40, 1, true), new THREE.MeshLambertMaterial({ color: 0x8a3a22, flatShading: true })); v.position.set(cx + R + 900, 120, cz - 300); v.userData.flat = true; root.add(v); const cal = new THREE.Mesh(new THREE.CylinderGeometry(160, 160, 2, 32), new THREE.MeshLambertMaterial({ color: 0x5a2414 })); cal.position.set(cx + R + 900, 252, cz - 300); root.add(cal); }
    // Volcans d'Io : cônes à sommet incandescent
    if (L.volcanoes) {
      const sp = scatter(9, 120, R + 900).map(([x, z]) => [x, z, 50 + rand() * 90]).filter(([x, z, r]) => latOf(x, z) > r + 30);
      instanced(new THREE.ConeGeometry(1, 0.7, 12).translate(0, 0.35, 0), new THREE.MeshLambertMaterial({ color: 0x8a5a20, flatShading: true }), sp, (o, [x, z, r]) => { o.position.set(x, -1, z); o.scale.set(r, r, r); }, true);
      instanced(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: glow(0xff7a20, 2.4), toneMapped: false }), sp, (o, [x, z, r]) => { o.position.set(x, r * 0.68, z); o.scale.set(r * 0.16, r * 0.08, r * 0.16); });
    }
    // Europe : pics de glace et fissures rouges dans la banquise
    if (L.spikes) {
      const sp = scatter(hi ? 90 : 45, 9, R + 600);
      instanced(new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xcfe6ff, roughness: 0.2, metalness: 0.1, flatShading: true }), sp, (o, [x, z]) => { const s = 1 + rand() * 3; o.position.set(x, -0.3, z); o.scale.set(s, s * (2 + rand() * 4), s); o.rotation.set((rand() - 0.5) * 0.4, rand() * 6, (rand() - 0.5) * 0.4); }, true);
    }
    if (L.cracks) {
      const sp = scatter(hi ? 160 : 80, 3, R + 700);
      instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8a3a2a, polygonOffset: true, polygonOffsetFactor: -2 }), sp, (o, [x, z]) => { o.position.set(x, 0.05, z); o.scale.set(0.8 + rand(), 1, 20 + rand() * 60); o.rotation.y = rand() * 6; });
    }
    // Base lunaire et colonie martienne : dômes vitrés cerclés de néon, antennes (à 10 m de la piste au moins)
    if (L.base || L.domes) {
      const sp = scatter(hi ? 26 : 14, 14, R + 200).map(([x, z]) => [x, z, 6 + rand() * 12]).filter(([x, z, r]) => latOf(x, z) > r + 10);
      instanced(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa8c8e8, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.75 }), sp, (o, [x, z, r]) => { o.position.set(x, 0, z); o.scale.set(r, r * 0.7, r); }, true);
      instanced(new THREE.TorusGeometry(1, 0.04, 4, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: glow(pal.neon, 2.4), toneMapped: false }), sp, (o, [x, z, r]) => { o.position.set(x, 0.3, z); o.scale.setScalar(r * 1.02); });
      instanced(new THREE.CylinderGeometry(0.15, 0.25, 1, 5).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0x3a3c48 }), sp, (o, [x, z, r]) => { o.position.set(x + r * 0.8, 0, z + r * 0.4); o.scale.set(1, r * 1.6, 1); });
    }
  } else {
    // Blocs de glace des anneaux de Saturne, qui flottent autour de la piste
    if (L.iceBlocks) {
      const sp = []; for (let t = 0; t < (hi ? 420 : 200); t++) { const a = rand() * Math.PI * 2, d = R * 0.2 + rand() * (R + 900), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (latOf(x, z) > 14) sp.push([x, z]); }
      instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xdfe8f8, roughness: 0.35, flatShading: true }), sp, (o, [x, z], i, c) => { const s = 0.8 + rand() * (rand() < 0.08 ? 14 : 4); o.position.set(x, -30 + rand() * 50, z); o.scale.set(s, s * (0.6 + rand() * 0.6), s); o.rotation.set(rand() * 6, rand() * 6, 0); c.setHSL(0.6, 0.2, 0.75 + rand() * 0.2); });
    }
    // Arches de plasma (Soleil) : demi-anneaux incandescents au loin et au-dessus de la piste
    if (L.arches) {
      const sp = []; for (let t = 0; t < 14; t++) { const a = (t / 14) * Math.PI * 2 + rand() * 0.3, d = R + 200 + rand() * 700; sp.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, a]); }
      instanced(new THREE.TorusGeometry(1, 0.06, 8, 40, Math.PI), new THREE.MeshBasicMaterial({ color: glow(0xff8a20, 2.6), toneMapped: false, fog: false }), sp, (o, [x, z, a]) => { const r = 120 + rand() * 260; o.position.set(x, -220, z); o.scale.set(r, r * (0.8 + rand() * 0.6), r); o.rotation.y = a + Math.PI / 2; });
    }
    // Bandes d'orage : éclairs figés dans les nuages, rallumés à intervalles
    if (L.lightning) {
      const sp = []; for (let t = 0; t < 10; t++) { const a = rand() * Math.PI * 2, d = R + 300 + rand() * 900; sp.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d]); }
      const im = instanced(new THREE.CylinderGeometry(0.4, 2.5, 1, 4).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: glow(0xffd0ff, 3), toneMapped: false, fog: false, transparent: true }), sp, (o, [x, z]) => { o.position.set(x, -40, z); o.scale.set(1, 120, 1); o.rotation.z = (rand() - 0.5) * 0.4; });
      if (im) im.onBeforeRender = () => { im.material.opacity = Math.sin(uTime.value * 3.1) > 0.92 || Math.sin(uTime.value * 1.7 + 2) > 0.96 ? 1 : 0; };
    }
  }
  // Portiques lumineux au-dessus de la piste (repères de vitesse) : un tous les ~320 m, piliers hors de la route
  {
    const every = Math.max(40, Math.round(320 / (T.ds || 2))), sp = [];
    for (let i = Math.round(every / 2); i < T.N - every / 3; i += every) sp.push(i);
    const w = T.limit + 2.2, geo = [];
    const post = new THREE.BoxGeometry(0.5, 9, 0.5); const beam = new THREE.BoxGeometry(2 * w + 0.5, 0.45, 0.45);
    instanced(post, new THREE.MeshStandardMaterial({ color: 0x1a1a24, metalness: 0.6, roughness: 0.4 }), sp.flatMap((i) => [[i, -1], [i, 1]]), (o, [i, s]) => { o.position.set(T.px[i] + T.rx[i] * s * w, 4.5, T.pz[i] + T.rz[i] * s * w); o.rotation.y = T.heading[i]; }, true);
    instanced(beam, new THREE.MeshBasicMaterial({ color: glow(pal.neon2, 2.6), toneMapped: false }), sp, (o, i) => { o.position.set(T.px[i], 9, T.pz[i]); o.rotation.y = T.heading[i]; });
    void geo;
  }
  // Brume de poussière (Tempête Rouge) : particules qui suivent la caméra
  let dust = null;
  if (def.dust || def.haze) {
    const n = hi ? 1600 : 700, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) p.set([(rand() - 0.5) * 240, rand() * 40, (rand() - 0.5) * 240], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    dust = new THREE.Points(g, new THREE.PointsMaterial({ color: def.dust ? 0xffb080 : 0xffd090, size: 0.5, transparent: true, opacity: 0.55, depthWrite: false }));
    dust.frustumCulled = false; dust.userData.flat = true;
    dust.onBeforeRender = (r, s, cam) => { dust.position.set(Math.round(cam.position.x / 240) * 240 - 0, 0, Math.round(cam.position.z / 240) * 240); dust.position.x += Math.sin(uTime.value * 0.7) * 6; dust.updateMatrixWorld(); };
    root.add(dust);
  }
  return { sun, seaUniforms: { uTime }, center: [cx, cz] };
}
