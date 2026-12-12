// Décor de « Boulevard Néon » : ville au crépuscule, murs en béton, immeubles, enseignes lumineuses.
// Même règles d'optimisation que la côte : tout le répétitif est instancié (1 draw call par type).
import * as THREE from 'three';
import { queryTrack } from '../shared/track.js';
import { SUN_DIR, makeSky, buildRoad } from './scene.js';

const FOG = 0x8a5a8c;
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

// Texture de façade : fenêtres, certaines allumées (sert aussi de carte d'émission)
function facadeTextures() {
  const W = 128, H = 256, cols = 6, rows = 14;
  const mk = (lit) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    x.fillStyle = lit ? '#000' : '#fff'; x.fillRect(0, 0, W, H);
    const r = rng(11);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const on = r() < 0.38;
      const px = 8 + i * (W - 16) / cols, py = 8 + j * (H - 16) / rows;
      if (lit) { if (on) { x.fillStyle = r() < 0.7 ? '#ffd9a0' : '#a0f0ff'; x.fillRect(px + 2, py + 2, (W - 16) / cols - 6, (H - 16) / rows - 7); } }
      else { x.fillStyle = on ? '#ffe9c8' : '#5a5272'; x.fillRect(px + 2, py + 2, (W - 16) / cols - 6, (H - 16) / rows - 7); }
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  };
  return { map: mk(false), emissive: mk(true) };
}

export function buildCity(scene, root, T, quality) {
  const rand = rng(23);
  const dense = quality !== 'low';
  const night = !!T.def.da?.night;
  const fogC = night ? 0x1c0f33 : FOG;
  scene.fog = new THREE.Fog(fogC, night ? 120 : 180, night ? 1000 : 1300);
  scene.background = new THREE.Color(fogC);

  let sun;
  if (night) {
    // Nuit néon : lune froide, ambiance violette, l'essentiel de la lumière vient des néons et lampadaires
    root.add(new THREE.HemisphereLight(0x6a58b8, 0x140a24, 0.75));
    sun = new THREE.DirectionalLight(0x9db0ff, 0.9);
    const fill = new THREE.DirectionalLight(0xff3cc8, 0.35); fill.position.set(0.5, 0.5, 0.7); root.add(fill);
    root.add(makeSky([0.42, 0.14, 0.46], [0.13, 0.05, 0.25], [0.02, 0.02, 0.07], [0.06, 0.03, 0.1], [0.55, 0.35, 0.8]));
  } else {
    // Lumière de fin de journée : soleil bas orangé, ciel bleu-violet
    root.add(new THREE.HemisphereLight(0xc9b6ff, 0x3a3050, 1.15));
    sun = new THREE.DirectionalLight(0xffa070, 2.6);
    const fill = new THREE.DirectionalLight(0x6a8cff, 0.7); fill.position.set(0.5, 0.6, 0.7); root.add(fill);
    root.add(makeSky([1.0, 0.55, 0.42], [0.72, 0.28, 0.62], [0.06, 0.05, 0.26], [0.3, 0.22, 0.4], [1.0, 0.6, 0.35]));
  }
  sun.position.copy(SUN_DIR).multiplyScalar(200);
  root.add(sun, sun.target);

  let cx = 0, cz = 0, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < T.N; i++) {
    cx += T.px[i]; cz += T.pz[i];
    minX = Math.min(minX, T.px[i]); maxX = Math.max(maxX, T.px[i]); minZ = Math.min(minZ, T.pz[i]); maxZ = Math.max(maxZ, T.pz[i]);
  }
  cx /= T.N; cz /= T.N;

  // Sol de la ville
  {
    const g = new THREE.PlaneGeometry(3200, 3200, 240, 240); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x4a4258 }));
    m.userData.groundStep = 14; m.position.set(cx, -0.02, cz); m.receiveShadow = true; root.add(m);
  }
  // Trottoirs (entre le vibreur et le mur)
  {
    const pos = [], idx = [];
    const side = (a, b) => {
      const base = pos.length / 3;
      for (let i = 0; i <= T.N; i++) {
        const k = i % T.N;
        pos.push(T.px[k] + T.rx[k] * a, 0.12, T.pz[k] + T.rz[k] * a, T.px[k] + T.rx[k] * b, 0.12, T.pz[k] + T.rz[k] * b);
        if (i < T.N) { const o = base + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      }
    };
    side(T.half + 1.5, T.limit + 1.0); side(-T.limit - 1.0, -T.half - 1.5);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x9a90aa, side: THREE.DoubleSide }));
    m.receiveShadow = true; root.add(m);
  }

  // Piste + murs en béton (rayés corail) au bord du trottoir
  root.add(buildRoad(T, { wallA: 0xe6e0ee, wallB: 0xff5a3c, wallH: 1.3 }));

  const dummy = new THREE.Object3D();
  const instanced = (geo, mat, spots, fn, shadow = true) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const c = new THREE.Color();
    spots.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, i, c); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, c); });
    im.castShadow = shadow && quality !== 'low'; im.receiveShadow = true;
    root.add(im);
    return im;
  };
  const clearOf = (x, z, r) => Math.abs(queryTrack(T, x, z).lat) > T.limit + 2 + r;

  // Immeubles : une rangée de chaque côté du boulevard + remplissage des pâtés de maisons
  const blds = [];
  const tryAdd = (x, z, w, d, h, rot) => {
    const r = Math.hypot(w, d) / 2;
    if (!clearOf(x, z, r * 0.75)) return;
    for (const b of blds) if ((b[0] - x) ** 2 + (b[1] - z) ** 2 < ((r + b[5]) * 0.8) ** 2) return;
    blds.push([x, z, w, d, h, r, rot]);
  };
  for (let i = 0; i < T.N; i += 7) {
    for (const s of [-1, 1]) {
      const w = 10 + rand() * 10, d = 10 + rand() * 12, h = 10 + rand() * (rand() < 0.2 ? 70 : 30);
      const lat = s * (T.limit + 3 + d / 2 + rand() * 3);
      tryAdd(T.px[i] + T.rx[i] * lat, T.pz[i] + T.rz[i] * lat, w, d, h, T.heading[i]);
    }
  }
  const fillN = dense ? 900 : 400;
  for (let j = 0; j < fillN; j++) {
    const x = minX - 160 + rand() * (maxX - minX + 320), z = minZ - 160 + rand() * (maxZ - minZ + 320);
    tryAdd(x, z, 12 + rand() * 14, 12 + rand() * 14, 8 + rand() * 40, Math.round(rand() * 4) * Math.PI / 2);
  }
  {
    const tex = facadeTextures();
    const side = new THREE.MeshLambertMaterial({ map: tex.map, emissive: 0xffc890, emissiveMap: tex.emissive, emissiveIntensity: night ? 1.3 : 0.9 });
    const roof = new THREE.MeshLambertMaterial({ color: 0x3c3448 });
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
    instanced(g, [side, side, roof, roof, side, side], blds, (o, [x, z, w, d, h, , rot], i, c) => {
      o.position.set(x, 0, z); o.scale.set(w, h, d); o.rotation.set(0, rot, 0);
      c.setHex([0xffd6c2, 0xc8b8ff, 0xa8e6e0, 0xffe3a3, 0xf2c4de, 0xd8d0e8][i % 6]); if (night) c.multiplyScalar(0.42);
    });
  }

  // Enseignes néon sur les façades côté piste
  {
    const signs = [];
    for (let i = 3; i < T.N; i += 23) {
      const s = i % 2 ? 1 : -1, lat = s * (T.limit + 2.6);
      signs.push([T.px[i] + T.rx[i] * lat, T.pz[i] + T.rz[i] * lat, T.heading[i], 5 + (i % 5) * 2]);
    }
    instanced(new THREE.BoxGeometry(5, 1.2, 0.3), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), signs, (o, [x, z, h, y], i, c) => {
      o.position.set(x, y, z); o.rotation.set(0, h + Math.PI / 2, 0); o.scale.set(1, 1, 1);
      c.setHex([0xff3c8a, 0x3cf0ff, 0xffc93c, 0x9d5cff, 0x5cff9d][i % 5]).multiplyScalar(night ? 2 : 1.4);
    }, false);
  }

  // Palmiers d'avenue (quelques-uns, aux angles)
  {
    const palms = [];
    for (let i = 0; i < T.N; i += 11) if (Math.abs(T.curv[i]) > 0.02) {
      const s = T.curv[i] > 0 ? -1 : 1, lat = s * (T.limit + 1.6);
      const x = T.px[i] + T.rx[i] * lat, z = T.pz[i] + T.rz[i] * lat;
      if (clearOf(x, z, -1.5)) palms.push([x, z]);
    }
    const trunk = new THREE.CylinderGeometry(0.18, 0.3, 8, 5); trunk.translate(0, 4, 0);
    const tIm = instanced(trunk, new THREE.MeshLambertMaterial({ color: 0x8a5a3c, flatShading: true }), palms, (o, [x, z], i, c) => { o.position.set(x, 0, z); o.rotation.set(0.05, i, 0); o.scale.set(1, 1, 1); c.setHex(0x8a5a3c); });
    const crown = new THREE.IcosahedronGeometry(2.2, 0); crown.scale(1.4, 0.45, 1.4); crown.translate(0, 8.2, 0);
    tIm.userData.prop = { url: 'assets/props/palmier.glb', height: 9.5, upright: true, also: [instanced(crown, new THREE.MeshLambertMaterial({ color: 0x3f9b4a, flatShading: true }), palms, (o, [x, z], i, c) => { o.position.set(x, 0, z); o.rotation.set(0, i, 0); o.scale.set(1, 1, 1); c.setHex(0x3f9b4a); })] };
  }

  return { sun, seaUniforms: { uTime: { value: 0 } }, center: [cx, cz] };
}
