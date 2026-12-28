// Décor de l'autoroute « Heure de pointe » : 6 voies droites à l'infini, terre-plein central avec lampadaires,
// voies d'en face avec leur circulation, portiques de signalisation, arbres et silhouette de ville au loin.
// Le décor est périodique (longueur RUSH_PERIOD) : deux copies qui se déplacent avec la caméra suffisent
// pour une ligne droite sans fin. Tout le répétitif est instancié (peu d'appels de dessin).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeSky, SUN_DIR } from './scene.js';
import { paletteOf, wetRoadMaterial } from './da.js';
import { buildWeather } from './weather.js';
import { RUSH_PERIOD, LANES, LANE_W, KINDS, kindOf, colorOf, rushWrap } from '../shared/rush.js';

const P = RUSH_PERIOD;
const HALF = (LANES * LANE_W) / 2; // 10,8 m
const RAIL = HALF + 2.1;           // glissière de droite / muret central
const OPP0 = RAIL + 2.4, OPP1 = OPP0 + LANES * LANE_W; // voies d'en face (x > 0 : à gauche)

// Ambiances : ciel, brouillard, lumière, éclairage public
const AMB = {
  jour: { sky: [[0.98, 0.86, 0.7], [0.55, 0.72, 0.95], [0.22, 0.42, 0.85], [0.5, 0.6, 0.7]], fog: 0xd8c8c0, fogN: 260, fogF: 1500, hemi: [0xdfe8ff, 0x50603a, 1.5], sun: [0xfff0d8, 3.0], lamp: 0.25, win: 0.1, ground: 0x6f8f4a, wet: 0.3, night: 0 },
  couchant: { sky: [[1.0, 0.55, 0.38], [0.92, 0.3, 0.55], [0.14, 0.07, 0.36], [0.36, 0.2, 0.5]], fog: 0xf0907a, fogN: 220, fogF: 1400, hemi: [0xffd2a8, 0x4a4a3a, 1.3], sun: [0xffa070, 2.8], lamp: 0.8, win: 0.6, ground: 0x5d6b3c, wet: 0.45, night: 0.4 },
  nuit: { sky: [[0.42, 0.14, 0.46], [0.13, 0.05, 0.25], [0.02, 0.02, 0.07], [0.06, 0.03, 0.1]], fog: 0x1c0f33, fogN: 140, fogF: 1100, hemi: [0x8a78d8, 0x2a1a44, 1.1], sun: [0x9db0ff, 0.9], lamp: 1.6, win: 1.4, ground: 0x1d1a2a, wet: 0.8, night: 1 },
  pluie: { sky: [[0.62, 0.62, 0.7], [0.42, 0.44, 0.55], [0.25, 0.27, 0.36], [0.35, 0.36, 0.42]], fog: 0x7a7f90, fogN: 120, fogF: 900, hemi: [0xb8c0d8, 0x30343a, 1.2], sun: [0xc8d0e8, 1.2], lamp: 1.1, win: 0.8, ground: 0x3f5236, wet: 1, night: 0.7 },
};
export const ambOf = (def) => ({ rain: 'pluie', storm: 'pluie' }[def.weather] || (AMB[def.weather] ? def.weather : 'couchant'));

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
const colorGeo = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (w, h, d, x, y, z, hex) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return colorGeo(g.toNonIndexed(), hex); };
const merge = (list) => mergeGeometries(list.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));

/** Bande de marquage / chaussée le long de z (de 0 à P), entre x0 et x1, en tirets si dash = [plein, vide]. */
function stripGeo(x0, x1, y, hex, dash = null) {
  const pos = [], col = [], c = new THREE.Color(hex);
  const quad = (z0, z1) => { pos.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); };
  if (!dash) for (let z = 0; z < P; z += 40) quad(z, Math.min(P, z + 40));
  else for (let z = 0; z < P; z += dash[0] + dash[1]) quad(z, z + dash[0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); return g;
}

function signTexture(lines, bg = '#1f6b3a') {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const x = cv.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 512, 192); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(8, 8, 496, 176);
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle';
  lines.forEach((l, i) => { x.font = `bold ${i ? 40 : 52}px "Chakra Petch", sans-serif`; x.fillText(l, 30, 58 + i * 70); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function windowsTexture() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const x = cv.getContext('2d'), r = rng(5);
  x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 4; i++) if (r() < 0.45) { x.fillStyle = r() < 0.7 ? '#ffd9a0' : '#9fe8ff'; x.fillRect(4 + i * 15, 4 + j * 8, 9, 4); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- Véhicules de la circulation (low-poly, en code) ----------
const GLASS = 0x1a2030, TYRE = 0x16161a, TRIM = 0x3a3a40, WHITE = 0xffffff;
function wheels(hw, hl, r = 0.34, axles = null) {
  const out = [];
  for (const z of axles || [hl * 0.62, -hl * 0.62]) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(r, r, 0.28, 8); g.rotateZ(Math.PI / 2); g.translate(s * (hw - 0.1), r, z); out.push(colorGeo(g.toNonIndexed(), TYRE)); }
  return out;
}
function vehicleGeo(kind) {
  const K = KINDS[kind], w = K.hw * 2, l = K.hl * 2;
  if (kind === 0) return merge([ // berline
    box(w, 0.62, l, 0, 0.62, 0, WHITE), box(w * 0.86, 0.5, l * 0.48, 0, 1.18, -l * 0.06, GLASS), box(w * 0.84, 0.07, l * 0.42, 0, 1.46, -l * 0.07, WHITE),
    box(w * 1.01, 0.16, l * 1.01, 0, 0.36, 0, TRIM), ...wheels(K.hw, K.hl)]);
  if (kind === 1) return merge([ // fourgon
    box(w, 1.55, l * 0.78, 0, 1.25, -l * 0.11, WHITE), box(w, 0.9, l * 0.22, 0, 0.85, l * 0.39, WHITE), box(w * 0.9, 0.55, 0.1, 0, 1.6, l * 0.29, GLASS),
    box(w * 1.01, 0.18, l * 1.01, 0, 0.4, 0, TRIM), ...wheels(K.hw, K.hl, 0.36)]);
  if (kind === 2) return merge([ // camion : cabine + remorque
    box(w, 2.3, 2.3, 0, 1.75, K.hl - 1.15, WHITE), box(w * 0.92, 0.8, 0.1, 0, 2.3, K.hl - 0.02, GLASS),
    box(w, 3.0, l - 3.0, 0, 2.15, -1.5, 0xe8e8e8), box(w * 0.6, 0.4, l - 1, 0, 0.55, -0.5, TRIM),
    ...wheels(K.hw, K.hl, 0.5, [K.hl - 1.6, -K.hl + 3.2, -K.hl + 1.6])]);
  return merge([ // car (bus)
    box(w, 2.6, l, 0, 1.75, 0, WHITE), box(w * 1.01, 0.9, l * 0.9, 0, 2.2, -l * 0.02, GLASS), box(w * 0.95, 1.2, 0.1, 0, 2.0, K.hl, GLASS),
    ...wheels(K.hw, K.hl, 0.5, [K.hl - 2, -K.hl + 2.4])]);
}
function lightsGeo(kind) { // feux avant (blanc chaud) et arrière (rouge)
  const K = KINDS[kind], w = K.hw * 2, y = kind === 0 ? 0.7 : kind === 1 ? 0.75 : 0.9, out = [];
  for (const s of [-1, 1]) {
    out.push(box(0.36, 0.14, 0.06, s * (K.hw - 0.3), y, K.hl + 0.02, 0xfff1c8));
    out.push(box(0.42, 0.16, 0.06, s * (K.hw - 0.28), y + (kind >= 2 ? 0.2 : 0), -K.hl - 0.02, 0xff2030));
  }
  void w; return merge(out);
}
const TRAFFIC_COLORS = [0xd8d8dc, 0x2a2c33, 0xb3262e, 0x2f5fa8, 0xe8e2d0, 0x6c7a86, 0x1f6b4d, 0xd8a62a, 0x8a2b52, 0xf0f0f0, 0x47495a, 0x3c7fb0].map((h) => new THREE.Color(h));

/** Circulation de l'autoroute : un maillage instancié par gabarit, positions recopiées à chaque image. */
export function createTrafficView(scene, maxN = 280) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x262030 });
  const lmat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const bmat = new THREE.MeshBasicMaterial({ color: 0xffa020, toneMapped: false });
  const kinds = KINDS.map((_, k) => {
    const body = new THREE.InstancedMesh(vehicleGeo(k), mat, maxN), lights = new THREE.InstancedMesh(lightsGeo(k), lmat, maxN);
    body.castShadow = true; body.frustumCulled = lights.frustumCulled = false; body.count = lights.count = 0;
    body.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxN * 3), 3);
    scene.add(body, lights); return { body, lights };
  });
  const blink = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), bmat, maxN); blink.frustumCulled = false; blink.count = 0; scene.add(blink);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return {
    kinds,
    setNight(k) { lmat.color.setScalar(0.55 + 0.9 * k); },
    /** traffic : liste de R.traffic ; camZ : z de la caméra (non ramené dans la période) */
    update(traffic, camZ, time, dt) {
      const n = [0, 0, 0, 0]; let nb = 0;
      for (const o of traffic) {
        const z = camZ + rushWrap(o.s - camZ + 400) - 400; // copie la plus proche, un peu en avant de la caméra
        if (z - camZ > 1150 || z - camZ < -120) continue;
        const K = kinds[o.kind], i = n[o.kind]++;
        e.set(o.wreck > 0 ? 0.04 * Math.sin(time * 9) : 0, o.h, 0); q.setFromEuler(e);
        m.compose(v.set(o.x, 0.02, z), q, one);
        K.body.setMatrixAt(i, m); K.lights.setMatrixAt(i, m);
        { const C = TRAFFIC_COLORS[colorOf(o.i)], w = o.kind >= 2 ? 0.45 : 0; K.body.instanceColor.setXYZ(i, C.r + (1 - C.r) * w, C.g + (1 - C.g) * w, C.b + (1 - C.b) * w); }
        // clignotants (avant et arrière, côté de la nouvelle voie) ; feux de détresse sur un véhicule accidenté
        const on = (o.blink > 0 || o.tl !== o.lane || o.wreck > 0) && Math.floor(time * 3) % 2 === 0;
        if (on && nb < maxN - 4) {
          const KK = KINDS[o.kind], sides = o.wreck > 0 ? [-1, 1] : [o.bdir > 0 ? -1 : 1]; // voie suivante à droite = côté -x
          for (const sd of sides) for (const fz of [1, -1]) {
            const lx = sd * (KK.hw - 0.05), lz = fz * (KK.hl - 0.05), ch = Math.cos(o.h), sh = Math.sin(o.h);
            m.makeTranslation(o.x + lx * ch + lz * sh, 0.85, z - lx * sh + lz * ch); blink.setMatrixAt(nb++, m);
          }
        }
      }
      kinds.forEach((K, k) => { K.body.count = K.lights.count = n[k]; K.body.instanceMatrix.needsUpdate = K.lights.instanceMatrix.needsUpdate = true; K.body.instanceColor.needsUpdate = true; });
      blink.count = nb; blink.instanceMatrix.needsUpdate = true;
      void dt;
    },
    dispose() {
      for (const K of kinds) { scene.remove(K.body, K.lights); K.body.geometry.dispose(); K.lights.geometry.dispose(); K.body.dispose(); K.lights.dispose(); }
      scene.remove(blink); blink.geometry.dispose(); blink.dispose(); mat.dispose(); lmat.dispose(); bmat.dispose();
    },
  };
}

/** Monde de l'autoroute, même interface que buildWorld (scene.js) + update(camZ) appelé à chaque image. */
export function buildHighway(scene, T, quality) {
  if (quality === 'eco') quality = 'low';
  const ambId = ambOf(T.def), A = AMB[ambId], pal = { ...paletteOf(T.def), wet: A.wet };
  const rand = rng(31), dense = quality !== 'low' && quality !== 'mob';
  const root = new THREE.Group(); scene.add(root);
  scene.fog = new THREE.Fog(A.fog, A.fogN, A.fogF); scene.background = new THREE.Color(A.fog);
  root.add(new THREE.HemisphereLight(A.hemi[0], A.hemi[1], A.hemi[2]));
  const sun = new THREE.DirectionalLight(A.sun[0], A.sun[1]); sun.position.copy(SUN_DIR).multiplyScalar(200); scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(ambId === 'nuit' ? 0xff3cc8 : ambId === 'jour' ? 0xffe0c0 : 0x7a8cff, ambId === 'nuit' ? 0.35 : 0.5); fill.position.set(0.5, 0.6, 0.7); root.add(fill);
  root.add(makeSky(...A.sky));
  // sol : grand plan qui suit la caméra (couleur unie, le déplacement ne se voit pas)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshLambertMaterial({ color: A.ground }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true; root.add(ground);

  // ---- bande périodique (une période), dessinée deux fois ----
  const strip = new THREE.Group(); root.add(strip);
  const parts = [];
  const add = (mesh) => { parts.push(mesh); return mesh; };
  // chaussées (mes 6 voies + bandes d'arrêt) et voies d'en face, avec le même asphalte mouillé que les circuits
  const ASP = ambId === 'jour' ? 0x56545a : 0x34343d;
  const roadG = merge([
    stripGeo(-RAIL, RAIL, 0.02, ASP), stripGeo(OPP0 - 0.4, OPP1 + 1.8, 0.02, ASP),
    // marquages : lignes de rive pleines, séparations de voies en tirets (10 m / 6 m)
    stripGeo(-HALF - 0.12, -HALF + 0.12, 0.045, 0xf3ede0), stripGeo(HALF - 0.12, HALF + 0.12, 0.045, 0xf3ede0),
    ...Array.from({ length: LANES - 1 }, (_, i) => stripGeo(-HALF + (i + 1) * LANE_W - 0.08, -HALF + (i + 1) * LANE_W + 0.08, 0.045, 0xf3ede0, [10, 6])),
    stripGeo(OPP0 + 0.4, OPP0 + 0.6, 0.045, 0xf3ede0), stripGeo(OPP1 - 0.1, OPP1 + 0.1, 0.045, 0xf3ede0),
    ...Array.from({ length: LANES - 1 }, (_, i) => stripGeo(OPP0 + 0.5 + (i + 1) * LANE_W - 0.08, OPP0 + 0.5 + (i + 1) * LANE_W + 0.08, 0.045, 0xf3ede0, [10, 6])),
    // terre-plein central (béton) et accotements herbeux
    stripGeo(RAIL, OPP0 - 0.4, 0.015, 0x5a5862),
    stripGeo(-RAIL - 9, -RAIL, 0.0, 0x4d5c34), stripGeo(OPP1 + 1.8, OPP1 + 12, 0.0, 0x4d5c34),
  ]);
  const road = add(new THREE.Mesh(roadG, wetRoadMaterial(pal))); road.receiveShadow = true;
  if (ambId === 'jour') road.material.envMapIntensity = 0.12; // plein jour : le ciel bleu ne doit pas teinter l'asphalte

  // glissières (rails + poteaux) et muret central en béton
  const solid = [];
  for (const x of [-RAIL - 0.2, OPP1 + 2.2]) { solid.push(stripRail(x, 0.55, 0.32, 0xc9ced6)); }
  const railMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  add(new THREE.Mesh(merge(solid), railMat));
  // muret central (profil en trapèze) sur toute la période
  { const g = new THREE.BufferGeometry(), pos = [], sh = [[-0.5, 0], [-0.3, 0.32], [-0.14, 1.05], [0.14, 1.05], [0.3, 0.32], [0.5, 0]];
    for (let k = 0; k < sh.length - 1; k++) { const [a0, b0] = sh[k], [a1, b1] = sh[k + 1], X = RAIL + 0.9;
      pos.push(X + a0, b0, 0, X + a1, b1, 0, X + a0, b0, P, X + a1, b1, 0, X + a1, b1, P, X + a0, b0, P); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); colorGeo(g, 0xb8b2a8);
    const wall = add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))); wall.castShadow = true;
    // liseré néon sur le muret (finition néon rétro, comme les barrières des circuits)
    const ng = merge([box(0.1, 0.06, P, RAIL + 0.9 - 0.15, 1.0, P / 2, 0xffffff), box(0.1, 0.06, P, RAIL + 0.9 + 0.15, 1.0, P / 2, 0xffffff), box(0.06, 0.08, P, -RAIL - 0.2, 0.9, P / 2, 0xffffff)]);
    add(new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.neon).multiplyScalar(0.5 + 0.7 * A.night), toneMapped: false }))); }
  // poteaux de glissière (instanciés)
  { const g = box(0.12, 0.7, 0.12, 0, 0.35, 0, 0x9aa0a8), n = Math.floor(P / 4) * 2, im = new THREE.InstancedMesh(g, railMat, n), mm = new THREE.Matrix4(); let k = 0;
    for (let z = 0; z < P; z += 4) for (const x of [-RAIL - 0.35, OPP1 + 2.35]) { mm.makeTranslation(x, 0, z); im.setMatrixAt(k++, mm); }
    add(im); }

  // lampadaires doubles sur le terre-plein, tous les 48 m
  const LAMP_EVERY = 48, lampZ = [];
  { const pole = merge([box(0.28, 11, 0.28, 0, 5.5, 0, 0x50525a), box(5.6, 0.18, 0.22, 0, 10.9, 0, 0x50525a)]);
    const head = merge([box(1.1, 0.22, 0.5, -2.6, 10.75, 0, 0xffffff), box(1.1, 0.22, 0.5, 2.6, 10.75, 0, 0xffffff)]);
    const n = Math.floor(P / LAMP_EVERY), ip = new THREE.InstancedMesh(pole, new THREE.MeshLambertMaterial({ vertexColors: true }), n);
    const lc = new THREE.Color(pal.lamp).multiplyScalar(0.6 + A.lamp), ih = new THREE.InstancedMesh(head, new THREE.MeshBasicMaterial({ color: lc, toneMapped: false }), n);
    const mm = new THREE.Matrix4();
    for (let k = 0; k < n; k++) { const z = k * LAMP_EVERY; lampZ.push(z); mm.makeTranslation(RAIL + 0.9, 0, z); ip.setMatrixAt(k, mm); ih.setMatrixAt(k, mm); }
    ip.castShadow = true; add(ip); add(ih);
    // halos de lumière au sol la nuit
    if (A.lamp > 0.7) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      const pg = new THREE.PlaneGeometry(9, 14); pg.rotateX(-Math.PI / 2);
      const ipool = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: new THREE.Color(pal.lamp).multiplyScalar(0.22 * A.lamp), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), n * 2);
      let k = 0; for (const z of lampZ) for (const dx of [-2.6, 2.6]) { mm.makeTranslation(RAIL + 0.9 + dx * 1.6, 0.06, z); ipool.setMatrixAt(k++, mm); }
      add(ipool);
    }
  }

  // portiques de signalisation (4 par période) : panneaux de direction aux noms inventés
  const SIGNS = [['Néoville', 'Centre · 12 km'], ['Port-Azur', 'Sortie 27 · 4 km'], ['Val-Corail', 'Aéroport · 18 km'], ['Cap-Lumière', 'Toutes directions']];
  { const steel = new THREE.MeshLambertMaterial({ color: 0x8a9098 });
    for (let k = 0; k < 4; k++) {
      const z = 400 + k * 800, g = new THREE.Group();
      const put = (geo, x, y) => { const mm = new THREE.Mesh(geo, steel); mm.position.set(x, y, 0); mm.castShadow = true; g.add(mm); };
      put(new THREE.BoxGeometry(0.5, 8, 0.5), -RAIL - 0.8, 4); put(new THREE.BoxGeometry(0.5, 8, 0.5), RAIL + 0.9, 4);
      put(new THREE.BoxGeometry(2 * RAIL + 2.2, 0.5, 0.6), 0, 7.8);
      const [a, b] = SIGNS[k];
      for (const [x, txt, bg] of [[-5.6, [a, b], '#1f6b3a'], [4.8, [SIGNS[(k + 1) % 4][0], 'Voies de gauche'], '#1d4f9c']]) {
        const sm = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.85), new THREE.MeshLambertMaterial({ map: signTexture(txt, bg), emissive: 0xffffff, emissiveIntensity: 0.12 * A.lamp }));
        sm.material.emissiveMap = sm.material.map; sm.position.set(x, 6.3, -0.32); sm.rotation.y = Math.PI; g.add(sm);
      }
      g.position.z = z; add(g);
    }
  }

  // arbres (feuillus et conifères low-poly) des deux côtés
  { const deci = merge([box(0.35, 2.2, 0.35, 0, 1.1, 0, 0x5a3e2a), colorGeo(new THREE.IcosahedronGeometry(2.1, 0).translate(0, 3.6, 0).toNonIndexed(), 0x4f7a34)]);
    const coni = merge([box(0.3, 1.4, 0.3, 0, 0.7, 0, 0x5a3e2a), colorGeo(new THREE.ConeGeometry(1.7, 5.5, 6).translate(0, 3.9, 0).toNonIndexed(), 0x355f34)]);
    const tm = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    for (const [g, share] of [[deci, 0.6], [coni, 0.4]]) {
      const spots = [];
      for (let z = 0; z < P; z += dense ? 7 : 12) for (const side of [-1, 1]) if (rand() < share) {
        const base = side < 0 ? -RAIL - 8 - rand() * 50 : OPP1 + 14 + rand() * 50;
        if (Math.abs((z % 800) - 400) < 12) continue; // pas d'arbre sous les portiques
        spots.push([base, z + rand() * 6, 0.7 + rand() * 0.7, rand() * 6.28]);
      }
      const im = new THREE.InstancedMesh(g, tm, spots.length), mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), ss = new THREE.Vector3(), pp = new THREE.Vector3();
      const tint = new THREE.Color();
      spots.forEach(([x, z, s, r], i) => { qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r); ss.setScalar(s); mm.compose(pp.set(x, 0, z), qq, ss); im.setMatrixAt(i, mm); im.setColorAt(i, tint.setHSL(0.25 + rand() * 0.08, 0.35, 0.42 + rand() * 0.18).multiplyScalar(ambId === 'nuit' ? 0.45 : 1.6)); });
      im.castShadow = true; add(im);
    }
  }

  // silhouette de ville au loin (immeubles instanciés, fenêtres éclairées le soir)
  { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
    const wt = windowsTexture();
    const bm = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: A.win });
    bm.onBeforeCompile = (sh) => { // fenêtres répétées selon la taille de chaque immeuble
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_EMISSIVEMAP\nvEmissiveMapUv = uv * vec2(length(instanceMatrix[0].xyz) / 8.0, length(instanceMatrix[1].xyz) / 10.0);\n#endif');
    };
    const spots = [];
    for (let z = 0; z < P; z += 26) for (const side of [-1, 1]) if (rand() < 0.75) {
      const far = 110 + rand() * 380, x = side < 0 ? -RAIL - far : OPP1 + far, h = 12 + rand() ** 2 * (far > 300 ? 120 : 60);
      spots.push([x, z + rand() * 20, 14 + rand() * 24, h, 14 + rand() * 22]);
    }
    const im = new THREE.InstancedMesh(g, bm, spots.length), mm = new THREE.Matrix4(), c = new THREE.Color();
    spots.forEach(([x, z, w, h, d], i) => { mm.makeScale(w, h, d).setPosition(x, 0, z); im.setMatrixAt(i, mm); im.setColorAt(i, c.setHSL(0.6 + rand() * 0.15, 0.12, (ambId === 'nuit' ? 0.12 : 0.45) + rand() * 0.2)); });
    add(im);
  }

  // copies de la bande : à z = base et base + P
  const copyA = new THREE.Group(), copyB = new THREE.Group();
  for (const o of parts) copyA.add(o);
  for (const o of parts) copyB.add(o.clone());
  copyB.position.z = P; strip.add(copyA, copyB);

  // autre chaussée (décor) : depuis le 14/12 (Adrien), toute la circulation de MA chaussée vient en face ;
  // celle d'à côté roule donc dans mon sens (on voit leurs feux arrière)
  const opp = { n: 46 }, oppK = KINDS.map((_, k) => { const b = new THREE.InstancedMesh(vehicleGeo(k), new THREE.MeshLambertMaterial({ vertexColors: true }), opp.n), l = new THREE.InstancedMesh(lightsGeo(k), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), opp.n); b.frustumCulled = l.frustumCulled = false; b.count = l.count = 0; root.add(b, l); return { b, l }; });
  const oppCars = Array.from({ length: opp.n }, (_, i) => ({ kind: kindOf(i + 1000), lane: (i * 7) % LANES, off: rand() * 1600, v: 24 + rand() * 12, col: TRAFFIC_COLORS[colorOf(i + 1000)] }));
  for (const o of oppCars) if (o.kind >= 2) o.lane = 3 + o.lane % 3; // camions sur leur droite (vers -x)

  const w = {
    root, sun, center: [0, 200], seaUniforms: { uTime: { value: 0 } }, features: null, heightAt: () => 0,
    roadLights: [], roadWet: A.wet, roadNight: A.night, amb: ambId,
    weather: buildWeather(scene, root, T.def, quality),
    update(camZ, time) {
      strip.position.z = Math.floor((camZ - 150) / P) * P; // couvre de la caméra - 150 m à la caméra + P
      ground.position.set(0, -0.05, camZ);
      // reflets des lampadaires sur la route mouillée : ceux autour de la caméra
      const L = this.roadLights; L.length = 0;
      if (A.lamp > 0.5) { const z0 = Math.floor(camZ / LAMP_EVERY) * LAMP_EVERY; for (let z = z0 - LAMP_EVERY; z < camZ + 170; z += LAMP_EVERY) for (const dx of [-2.6, 2.6]) L.push({ x: RAIL + 0.9 + dx, z, w: 2, k: A.lamp * 0.8, c: LAMP_C }); }
      const n = [0, 0, 0, 0], mm = new THREE.Matrix4();
      for (const o of oppCars) {
        const z = camZ - 300 + ((((o.off + time * o.v) % 1600) + 1600) % 1600), K = oppK[o.kind], i = n[o.kind]++;
        mm.makeRotationY(0).setPosition(OPP1 - 1.3 - o.lane * LANE_W, 0.02, z); K.b.setMatrixAt(i, mm); K.l.setMatrixAt(i, mm); K.b.setColorAt(i, o.col);
      }
      oppK.forEach((K, k) => { K.b.count = K.l.count = n[k]; K.b.instanceMatrix.needsUpdate = K.l.instanceMatrix.needsUpdate = true; if (K.b.instanceColor) K.b.instanceColor.needsUpdate = true; });
    },
    dispose() {
      scene.remove(root, sun, sun.target);
      const seen = new Set();
      root.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) { if (seen.has(m)) continue; seen.add(m); if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); }
        if (o.isInstancedMesh) o.dispose();
      });
      if (sun.shadow && sun.shadow.map) sun.shadow.map.dispose();
    },
  };
  const LAMP_C = new THREE.Color(pal.lamp);
  return w;
}

// Rail de glissière : lisse en W simplifiée (bande verticale) le long de z
function stripRail(x, y, h, hex) {
  const pos = [], col = [], c = new THREE.Color(hex);
  for (let z = 0; z < P; z += 40) { const z1 = Math.min(P, z + 40); pos.push(x, y, z, x, y + h, z, x, y, z1, x, y + h, z, x, y + h, z1, x, y, z1); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
