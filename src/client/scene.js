// Décor de « Corniche Ambrée » : île low-poly, mer animée, ciel de coucher de soleil.
// Optimisation : tout le décor répétitif est instancié (1 draw call par type d'objet),
// la piste est un seul maillage, les ombres ne couvrent que la zone autour du joueur.
import * as THREE from 'three';
import { buildWeather } from './weather.js';
import { biomeFor } from '../shared/biome.js';
import { addFeatures } from './features.js';
import { buildDecor } from './decor/index.js';
import { heightField, applyRelief } from './relief.js';
import { rollWorld } from './roll.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { queryTrack } from '../shared/track.js';
import { buildCity } from './sceneCity.js';
import { buildSnow } from './sceneSnow.js';
import { buildRoof } from './sceneRoof.js';
import { buildSpace } from './sceneSpace.js';
import { paletteOf, wetRoadMaterial, addNeonDressing, ROAD_GLARE } from './da.js';
import { weatherFor } from '../shared/weather.js';
import { ECO } from './eco.js';
import { splitStatic, splitInstances } from './split.js';
import { procLandmarksFor } from './landmarks.js';

export const SUN_DIR = new THREE.Vector3(-0.55, 0.16, -0.82).normalize();
const FOG = 0xf4a07a;

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

// Ciel en dégradé avec soleil (couleurs par circuit)
export function makeSky(horizon, mid, top, below, sunGlow = [1.0, 0.75, 0.4]) {
  const v3 = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: SUN_DIR }, sunK: { value: 1 }, fogC: { value: new THREE.Color(1, 1, 1) }, fogK: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vW = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w * 0.9999999; }',
    fragmentShader: `#include <rf_eco>
      varying vec3 vW; uniform vec3 sunDir; uniform float sunK; uniform vec3 fogC; uniform float fogK;
      float rfP24(float s){ float a = s * s * s; a *= a; a *= a; return a * a; }
      void main(){
        vec3 vP = normalize(vW);
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = ${v3(horizon)}, mid = ${v3(mid)}, top = ${v3(top)};
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h));
        c = mix(c, top, smoothstep(0.15, 0.75, h));
        float s = max(dot(vP, sunDir), 0.0);
        c += (${v3(sunGlow)} * rfP24(s) * 0.42 + vec3(1.0, 0.9, 0.7) * smoothstep(0.9975, 0.999, s)) * sunK;
        if (h < 0.0) c = mix(horizon, ${v3(below)}, clamp(-h*5., 0., 1.));
        // au ras de l'horizon et dessous, le ciel prend la couleur du brouillard : le sol lointain (dans le brouillard)
        // se fond dans le ciel. Avant, une bande rose passait entre le sol et l'horizon, et les bords de carte
        // laissaient voir ce rose sous l'horizon (Adrien 15/12). fogC suit la météo (pluie, tempête…).
        c = mix(c, fogC, fogK * (1.0 - smoothstep(-0.004, 0.05, h)));
        // couleurs pensées en sRGB -> linéaire ; plafonné : le ciel ne déclenche jamais la lueur néon
        // plafond doux (un plafond net dessinait une « montagne » à facettes autour du soleil, Adrien 13/12)
        vec3 k = vec3(0.78); c = mix(c, k + 0.14 * (1.0 - exp(-(c - k) / 0.14)), step(k, c));
        #ifdef RF_ECO
        gl_FragColor = vec4(c, 1.0); // déjà en sRGB : ni puissance ni racine
        #else
        gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
        #include <colorspace_fragment>
        #endif
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = 9; // dessiné après le décor opaque, au plus loin : seulement les pixels où l'on voit le ciel
  // le ciel suit la caméra : centré sur l'origine, une partie du dôme passait au-delà du plan lointain sur les
  // grandes cartes et laissait un trou à facettes (la « montagne » rose à l'horizon, Adrien 13/12)
  const U = sky.material.uniforms;
  sky.onBeforeRender = (r, s, cam) => {
    sky.position.copy(cam.position); sky.updateMatrixWorld();
    if (s.fog) { U.fogC.value.copy(s.fog.color).convertLinearToSRGB(); U.fogK.value = 1; } else U.fogK.value = 0; // couleurs du ciel pensées en sRGB
  };
  sky.userData.flat = true;
  return sky;
}

/** Construit le décor du circuit dans un groupe (remplaçable quand on change de circuit). */
export function buildWorld(scene, T, quality) {
  if (quality === 'eco') quality = 'low';
  const root = new THREE.Group();
  scene.add(root);
  const w = ({ city: buildCity, snow: buildSnow, roof: buildRoof, space: buildSpace }[T.def.theme] || buildCoast)(scene, root, T, quality);
  w.root = root;
  const arena = !!T.def.arena; // parking du concours de drift : décor entièrement fait par sceneRoof.js
  w.features = arena ? null : addFeatures(root, T, quality);
  w.decor = arena ? null : buildDecor(root, T, quality); // décor propre au circuit (fiche décor), avant le relief
  w.weather = buildWeather(scene, root, T.def, quality);
  // ultra léger : brouillard plus proche (le décor s'efface avant d'être retiré, voir cullProps)
  if (ECO.on && scene.fog && T.def.theme !== 'space') { scene.fog.far = Math.min(scene.fog.far, 860); scene.fog.near = Math.min(scene.fog.near, 140); }
  // Relief : tout le décor est posé sur le profil de hauteur du circuit
  const H = heightField(T); applyRelief(root, H); w.heightAt = H.at; w.groundAt = H.place; // groundAt : sol réel (hors route)
  if (T.roll) rollWorld(root, T); // Ère dimensionnelle : piste en vrille, mur, plafond
  // Lumières qui se reflètent sur la route mouillée (lampadaires, néons) ; plus de reflets sous la pluie
  if (!arena) placeProcLandmarks(root, T, H);
  if (ECO.on && !T.roll) { splitStatic(root, 980); splitInstances(root); }
  w.roadLights = []; root.traverse((o) => { if (o.userData.roadLights) w.roadLights.push(...o.userData.roadLights); });
  { const wx = weatherFor(T.def), pal = paletteOf(T.def); w.roadWet = wx === 'rain' || wx === 'storm' ? 1 : T.def.theme === 'snow' ? 0.35 : pal.wet; w.roadNight = pal.night || T.def.theme === 'city' ? 1 : 0.4; }
  // Modèles 3D du décor (Meshy) : remplacent les formes simples dès qu'ils sont chargés
  if (!arena && T.def.theme !== 'space') import('./assets.js').then(async (A) => { // espace : pas de gradins ni de pneus (pistes suspendues)
    // tous les fichiers du circuit demandés en même temps (avant : monuments et habillage chargés l'un après l'autre)
    import('./models.js').then(({ LANDMARKS }) => { if (!root.parent) return; const urls = (LANDMARKS[T.def.id] || []).map((l) => l.url); root.traverse((o) => { if (o.userData.single) urls.push(o.userData.single.url); });
      A.preload([...urls, 'assets/props/gradins.glb', 'assets/props/pneus.glb', 'assets/props/panneau.glb']); }).catch(() => {});
    await Promise.race([A.upgradeProps(root), new Promise((r) => setTimeout(r, 8000))]); // un modèle qui ne charge pas ne doit pas bloquer les monuments
    const singles = []; root.traverse((o) => { if (o.userData.single) singles.push(o); });
    for (const o of singles) { const y = o.position.y; o.position.y = y + H.place(o.position.x, o.position.z); await A.upgradeSingle(o, o.userData.single.url, o.userData.single.height); }
    // Habillage de circuit : gradins au départ, piles de pneus à l'extérieur des virages serrés, panneaux le long des lignes droites
    if (!root.parent) return;
    const spots = { gradins: [], pneus: [], panneau: [] };
    const clear = (x, z, r) => Math.abs(queryTrack(T, x, z).lat) > T.limit + r;
    const at = (i, side, lat) => { const x = T.px[i] + T.rx[i] * side * lat, z = T.pz[i] + T.rz[i] * side * lat; return [x, z, Math.atan2(-T.rx[i] * side, -T.rz[i] * side)]; };
    for (const sd of [-1, 1]) { const p = at(Math.floor(T.N * 0.985) % T.N, sd, T.limit + 16); if (clear(p[0], p[1], 12)) spots.gradins.push(p); }
    let lastT = -99, lastB = -99;
    for (let i = 0; i < T.N; i++) {
      const k = T.curv[i], d = i * T.ds;
      if (Math.abs(k) > 0.022 && d - lastT > 60) { const p = at(i, k > 0 ? 1 : -1, T.limit + 3.5); if (clear(p[0], p[1], 2.5)) { spots.pneus.push(p); lastT = d; } } // extérieur du virage
      if (Math.abs(k) < 0.002 && d - lastB > 260) { const sd = (i >> 3) % 2 ? 1 : -1, p = at(i, sd, T.limit + 9); if (clear(p[0], p[1], 6)) { spots.panneau.push(p); lastB = d; } }
    }
    const H2 = { gradins: 9, pneus: 2.2, panneau: 8 };
    for (const [k, list] of Object.entries(spots)) if (list.length) await A.placeProps(root, `assets/props/${k}.glb`, H2[k], list.map(([x, z, h]) => [x, H.place(x, z), z, h]));
    if (spots.panneau.length && root.parent) A.placePosters(root, H2.panneau, spots.panneau.map(([x, z, h]) => [x, H.place(x, z), z, h]));
    // Monuments de la carte : répartis le long du tour, côté libre, tournés vers la route
    const { LANDMARKS } = await import('./models.js');
    const lms = LANDMARKS[T.def.id] || [];
    for (let j = 0; j < lms.length && root.parent; j++) {
      const base = Math.floor(T.N * ((0.12 + j / lms.length) % 1));
      await A.placeLandmark(root, lms[j].url, lms[j].height, (r) => {
        for (let tries = 0; tries < 40; tries++) {
          const i = (base + tries * Math.floor(T.N / 40)) % T.N;
          for (const sd of [(j % 2) ? 1 : -1, (j % 2) ? -1 : 1]) {
            const p = at(i, sd, T.limit + 8 + r);
            if (clear(p[0], p[1], r + 4) && clear(p[0] + r, p[1], 4) && clear(p[0] - r, p[1], 4) && clear(p[0], p[1] + r, 4) && clear(p[0], p[1] - r, 4)) return [p[0], H.place(p[0], p[1]), p[1], p[2]];
          }
        }
        return null;
      });
    }
  }).catch((e) => console.warn('décor', e));
  w.dispose = () => {
    scene.remove(root);
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) { if (m.userData.shared) continue; if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); }
    });
    if (w.sun && w.sun.shadow && w.sun.shadow.map) w.sun.shadow.map.dispose();
  };
  return w;
}

// ---------- Maisons propres à chaque pays (en code, cohérentes avec le lieu) ----------
// Pièces de base d'une maison de 1 × 1 × 1 (mises à l'échelle par instance)
const HG = (() => {
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  // toit à deux pans (prisme) de 1 de large, 1 de profondeur, 1 de haut, posé sur y = 0
  const gable = new THREE.BufferGeometry();
  const v = [-0.5,0,-0.5, 0.5,0,-0.5, 0,1,-0.5,  0.5,0,0.5, -0.5,0,0.5, 0,1,0.5,
    -0.5,0,-0.5, 0,1,-0.5, 0,1,0.5, -0.5,0,-0.5, 0,1,0.5, -0.5,0,0.5,
    0.5,0,-0.5, 0.5,0,0.5, 0,1,0.5, 0.5,0,-0.5, 0,1,0.5, 0,1,-0.5];
  gable.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); gable.computeVertexNormals();
  const hip = new THREE.ConeGeometry(0.71, 1, 4); hip.rotateY(Math.PI / 4); hip.translate(0, 0.5, 0);
  const dome = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const slab = new THREE.BoxGeometry(1, 1, 1); slab.translate(0, 0.5, 0);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10); cyl.translate(0, 0.5, 0);
  return { box, gable, hip, dome, slab, cyl };
})();
const HMAT = new THREE.MeshLambertMaterial({ flatShading: true });
// Styles : murs (teintes), toit (forme + teintes), dimensions (l, h, p) et détails
const HOUSE_STYLES = {
  med:      { walls: [0xfff1dc, 0xf6e3c4, 0xffe8d0, 0xf2dcc0], roof: 'hip', roofC: [0xc8643c, 0xb85a36, 0xd0703f], size: [6, 4, 7], roofH: 1.8 },
  fachwerk: { walls: [0xf2ece0, 0xefe6d2, 0xf6f0e4], roof: 'gable', roofC: [0x8a3a2a, 0x7a3426, 0x6a3a30], size: [5, 5, 7], roofH: 3.4, beams: 0x4a3222 }, // maisons à colombages (Allemagne)
  brick:    { walls: [0x9c4a36, 0xa8553c, 0x8f4432, 0xb0603f], roof: 'gable', roofC: [0x3f454f, 0x4a505a], size: [5, 5, 7], roofH: 2.8, chimney: 0x7a3a2a },
  nordic:   { walls: [0xa8322a, 0x9a2c26, 0xd9c48a, 0x2f3a46, 0xf2efe6], roof: 'gable', roofC: [0x2b2b2e, 0x3a3532], size: [5, 4, 7], roofH: 3.2 },
  mud:      { walls: [0xd9b98a, 0xceb07f, 0xe2c79a, 0xc9a774], roof: 'flat', roofC: [0xc4a273], size: [6, 3.6, 6], dome: 0xe8d6b0, domeK: 0.3 },
  indian:   { walls: [0xf4a259, 0xe76f51, 0x8ecae6, 0xffd166, 0xf6bd60, 0xe9c46a], roof: 'flat', roofC: [0xd8c3a5], size: [5, 4.5, 6], floors2: 0.4 },
  blanc:    { walls: [0xfbf8f2, 0xf6f2ea, 0xfffdf8], roof: 'hip', roofC: [0xc8643c, 0xb85a36], size: [5, 4, 6], roofH: 1.2 },
  caminito: { walls: [0xe63946, 0xf4d35e, 0x2a9d8f, 0x3a6ea5, 0xf28e2b, 0x7fc8a9], roof: 'flat', roofC: [0x8a8a92], size: [5, 5.5, 6], beams: 0x2a2a30 },
  adobe:    { walls: [0xe8a87c, 0xd98e6a, 0xf2c18d, 0x7fc8a9, 0xe76f51], roof: 'flat', roofC: [0xc98a5e], size: [6, 3.4, 6], beams: 0x6b4a2e },
  malagasy: { walls: [0xa0442c, 0xb2543a, 0x934030], roof: 'hip', roofC: [0x8a6a3a, 0x7a5c32], size: [5, 5.5, 6], roofH: 2.6 },
  cape:     { walls: [0xfbf8f0, 0xf4efe2], roof: 'gable', roofC: [0x8c7350, 0x7d6646], size: [6, 3.6, 9], roofH: 3.2 },
  japan:    { walls: [0xf1e9da, 0x5a4636, 0xe8dfcf], roof: 'hip', roofC: [0x3c4150, 0x45474f], size: [6, 3.2, 7], roofH: 1.6, wide: 1.45 },
  chinese:  { walls: [0xb8322a, 0xeae0cc, 0xa82e26], roof: 'hip', roofC: [0x2f4a3e, 0x3a3a40], size: [6, 3.4, 7], roofH: 1.7, wide: 1.4 },
  himalaya: { walls: [0xe9e2d2, 0xd8cfbd, 0xc9bca6, 0xf0ead8], roof: 'flat', roofC: [0x5a3e2e, 0x6b4630], size: [6, 4.2, 6], floors2: 0.3 },
  aussie:   { walls: [0xf4f1e8, 0xd9e6e1, 0xe9dcc6, 0xc9d8c0], roof: 'hip', roofC: [0xaab2b8, 0x8f989f, 0xa83a2e], size: [7, 3.4, 8], roofH: 1.6, wide: 1.15 },
};
export { buildHouses };
function buildHouses(style, spots, instanced, faceRot, rand) {
  if (style === 'favela') return buildFavela(spots, instanced, rand);
  const S = HOUSE_STYLES[style] || HOUSE_STYLES.med, pick = (a, i) => a[(i * 7 + 3) % a.length];
  const dims = spots.map(([x, z], i) => {
    const k = 0.85 + ((i * 7) % 5) * 0.08, hk = S.floors2 && (i % 10) / 10 < S.floors2 ? 1.75 : 1;
    return { x, z, r: faceRot(x, z, i), w: S.size[0] * k, h: S.size[1] * k * hk, d: S.size[2] * k };
  });
  const put = (o, D) => { o.position.set(D.x, 0, D.z); o.rotation.y = D.r; };
  instanced(HG.box, HMAT, dims, (o, D, i, c) => { put(o, D); o.scale.set(D.w, D.h, D.d); c.setHex(pick(S.walls, i)); }).userData.houses = true;
  if (S.roof === 'flat') {
    // toit-terrasse avec rebord
    instanced(HG.slab, HMAT, dims, (o, D, i, c) => { put(o, D); o.position.y = D.h; o.scale.set(D.w + 0.3, 0.45, D.d + 0.3); c.setHex(pick(S.roofC, i)).offsetHSL(0, 0, -0.04); }, false);
  } else {
    const wide = S.wide || 1.1, geo = S.roof === 'gable' ? HG.gable : HG.hip;
    instanced(geo, HMAT, dims, (o, D, i, c) => { put(o, D); o.position.y = D.h; o.scale.set(D.w * wide, S.roofH * (D.h / S.size[1]), D.d * (S.roof === 'gable' ? 1.08 : wide)); c.setHex(pick(S.roofC, i)); });
  }
  // détails : coupoles (Égypte), poutres saillantes (Mexique), cheminées (Royaume-Uni), portes sombres
  const sub = (f) => dims.filter((_, i) => ((i * 37) % 100) / 100 < f);
  if (S.dome) instanced(HG.dome, HMAT, sub(S.domeK), (o, D, i, c) => { put(o, D); o.position.y = D.h + 0.4; o.scale.setScalar(Math.min(D.w, D.d) * 0.55); c.setHex(S.dome); });
  if (S.beams) instanced(HG.cyl, HMAT, dims, (o, D, i, c) => { put(o, D); o.position.y = D.h - 0.5; o.rotateX(Math.PI / 2); o.translateY(-D.d * 0.5 - 0.5); o.scale.set(0.22, D.d + 1.2, 0.22); c.setHex(S.beams); }, false);
  if (S.chimney) instanced(HG.box, HMAT, dims, (o, D, i, c) => { put(o, D); o.translateX(D.w * 0.3); o.position.y = D.h; o.scale.set(0.9, S.roofH * 1.1, 0.9); c.setHex(S.chimney); }, false);
  instanced(HG.box, HMAT, dims, (o, D, i, c) => { put(o, D); o.translateZ(D.d / 2 + 0.02); o.scale.set(1.2, 2.2, 0.08); c.setHex(0x3a2a22); }, false);
}
// Favelas (Rio) : petits blocs de briques et façades colorées empilés en grappes à flanc de colline
function buildFavela(spots, instanced, rand, keep = null) {
  const blocks = [];
  const COL = [0xe76f51, 0xf4a261, 0xe9c46a, 0x2a9d8f, 0x8ecae6, 0xf2e8cf, 0xb5523b, 0xc8553d, 0xffb4a2, 0x6d9dc5];
  spots.forEach(([x, z, gy = 0], j) => {
    const n = 7 + Math.floor(rand() * 7), a = rand() * Math.PI;
    for (let k = 0; k < n; k++) {
      const gx = (k % 4) - 1.5, gz = Math.floor(k / 4) - 1;
      const lx = gx * 4.2 + (rand() - 0.5) * 0.8, lz = gz * 4.6 + (rand() - 0.5) * 0.8;
      const px = x + lx * Math.cos(a) + lz * Math.sin(a), pz = z - lx * Math.sin(a) + lz * Math.cos(a);
      const lv = 1 + Math.floor(rand() * 3), base = gy + Math.max(0, gz + 1) * 1.6; // gradins : plus haut vers l'arrière
      for (let f = 0; f < lv; f++) blocks.push({ x: px, z: pz, y: base + f * 3, r: a + (rand() < 0.2 ? 0.2 : 0), w: 3.6 + rand() * 0.8, d: 4 + rand(), brick: rand() < 0.35, c: COL[Math.floor(rand() * COL.length)], tank: f === lv - 1 && rand() < 0.3 });
    }
  });
  if (keep) { const k2 = blocks.filter((b) => keep(b.x, b.z, Math.hypot(b.w, b.d) / 2)); blocks.length = 0; blocks.push(...k2); }
  instanced(HG.box, HMAT, blocks, (o, B, i, c) => { o.position.set(B.x, B.y, B.z); o.rotation.y = B.r; o.scale.set(B.w, 3, B.d); c.setHex(B.brick ? 0xa5523a : B.c); }).userData.houses = true;
  instanced(HG.slab, HMAT, blocks, (o, B, i, c) => { o.position.set(B.x, B.y + 3, B.z); o.rotation.y = B.r; o.scale.set(B.w + 0.2, 0.18, B.d + 0.2); c.setHex(0x9a958c); }, false);
  instanced(HG.box, HMAT, blocks, (o, B, i, c) => { o.position.set(B.x, B.y + 1, B.z); o.rotation.y = B.r; o.translateZ(B.d / 2 + 0.03); o.scale.set(0.9, 1, 0.06); c.setHex(0x22303a); }, false);
  const tanks = blocks.filter((b) => b.tank);
  if (tanks.length) instanced(HG.cyl, HMAT, tanks, (o, B, i, c) => { o.position.set(B.x + 0.8, B.y + 3.2, B.z); o.scale.set(1.1, 1, 1.1); c.setHex(0x2f6fb5); }, false);
}


// Colline arrondie (dôme bosselé) : remplace les cônes à facettes qui ressemblaient à des pyramides (Adrien 13/12)
function domeGeo(seed = 1) {
  const g = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const n = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 + seed * 2.3) + 0.05 * Math.sin(y * 6 + a * 2);
    p.setXYZ(i, x * n, y * (0.85 + 0.15 * n), z * n);
  }
  g.computeVertexNormals(); return g;
}
function buildCoast(scene, root, T, quality) {
  const rand = rng(7);
  const BI = biomeFor(T.def);
  const dense = quality !== 'low';
  scene.fog = new THREE.Fog(FOG, 220, 1700);
  scene.background = new THREE.Color(FOG);

  // ---------- Lumière : chaude, rasante, ombres douces ----------
  const hemi = new THREE.HemisphereLight(0xffd2a8, 0x5a6a3a, 1.35);
  root.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb27a, 3.2);
  sun.position.copy(SUN_DIR).multiplyScalar(200);
  root.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x9a7cff, 0.55); // contre-jour violet côté opposé
  fill.position.set(0.5, 0.6, 0.7);
  root.add(fill);

  root.add(makeSky([1.0, 0.55, 0.38], [0.92, 0.3, 0.55], [0.14, 0.07, 0.36], [0.36, 0.2, 0.5]));

  // Échelle du décor par rapport au circuit d'origine (scale 0.8) : densités et distances suivent la taille de la carte.
  const W = (T.def.scale || 0.8) / 0.8;
  // ---------- Île (contour polaire autour du circuit) ----------
  let cx = 0, cz = 0;
  for (let i = 0; i < T.N; i++) { cx += T.px[i]; cz += T.pz[i]; }
  cx /= T.N; cz /= T.N;
  const B = 120, rad = new Float32Array(B).fill(60);
  for (let i = 0; i < T.N; i++) {
    const dx = T.px[i] - cx, dz = T.pz[i] - cz, a = Math.atan2(dz, dx), d = Math.hypot(dx, dz) + T.limit + 34;
    const b = Math.round(((a + Math.PI) / (2 * Math.PI)) * B) % B;
    for (let k = -3; k <= 3; k++) { const j = (b + k + B) % B; rad[j] = Math.max(rad[j], d - Math.abs(k) * 2); }
  }
  for (let pass = 0; pass < 3; pass++) {
    const r2 = rad.slice();
    for (let j = 0; j < B; j++) rad[j] = (r2[(j - 1 + B) % B] + r2[j] * 2 + r2[(j + 1) % B]) / 4;
  }
  const islandR = (x, z) => {
    const a = Math.atan2(z - cz, x - cx), f = ((a + Math.PI) / (2 * Math.PI)) * B;
    const j = Math.floor(f) % B, t = f - Math.floor(f);
    return rad[j] * (1 - t) + rad[(j + 1) % B] * t;
  };
  {
    // anneaux intérieurs serrés : le sol suit le relief sans grands triangles
    const SOILS = { sand: [0xd8b56c, 0xdcba72, 0xd2ae64, 0xe0c07a], red: [0xa65a3a, 0xad6140, 0x9c5234, 0xb36a48], black: [0x3b3a40, 0x424148, 0x35343a, 0x48464e] };
    const greens = SOILS[T.def.soil] || BI.grass || [0x8fbf4a, 0x93c24c, 0x8ab845, 0x9cc552];
    const inner = Array.from({ length: 21 }, (_, i) => [i / 20, 0, greens[i % 4]]);
    const rings = [...inner, [1, 0.25, 0xe9c98a], [1, -0.6, 0xf2d79b], [1, -3.5, 0xb9906a]];
    const extra = [...inner.map(() => 0), 10, 24, 55];
    const NI = inner.length;
    const pos = [], col = [], idx = [];
    const c = new THREE.Color();
    for (let r = 0; r < rings.length; r++) for (let j = 0; j < B; j++) {
      const a = (j / B) * Math.PI * 2 - Math.PI, rr = rad[j] * rings[r][0] + extra[r] + (r >= NI ? (rand() - 0.5) * 6 : 0);
      pos.push(cx + Math.cos(a) * rr, rings[r][1] + (r < NI && r > 0 ? -0.06 - rand() * 0.06 : r === 0 ? -0.06 : 0), cz + Math.sin(a) * rr); // sol toujours sous la route
      c.setHex(rings[r][2]).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.05);
      col.push(c.r, c.g, c.b);
    }
    for (let r = 0; r < rings.length - 1; r++) for (let j = 0; j < B; j++) {
      const a = r * B + j, b = r * B + (j + 1) % B, d = (r + 1) * B + j, e = (r + 1) * B + (j + 1) % B;
      idx.push(a, b, d, b, e, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const ground = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    ground.receiveShadow = true; ground.userData.groundStep = 45;
    root.add(ground);
  }

  // ---------- Mer : vagues low-poly animées dans le shader ----------
  const seaUniforms = { uTime: { value: 0 } };
  {
    const g = new THREE.PlaneGeometry(2600 * W, 2600 * W, ECO.on ? 36 : dense ? 110 : 60, ECO.on ? 36 : dense ? 110 : 60);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ color: 0x6a4fa0, roughness: 0.22, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.94 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = seaUniforms.uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wp = modelMatrix * vec4(position,1.);
         transformed.y += sin(wp.x*0.045 + uTime*1.1)*0.45 + cos(wp.z*0.06 + uTime*0.8)*0.35 + sin((wp.x+wp.z)*0.11 + uTime*1.7)*0.15;`);
      // reflet du soleil sur la mer plafonné (réglable) : plus d'éblouissement
      sh.uniforms.uGlare = ROAD_GLARE;
      sh.fragmentShader = 'uniform float uGlare;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(uGlare));\n#include <dithering_fragment>');
    };
    const sea = new THREE.Mesh(g, m);
    sea.position.set(cx, -1.2, cz); sea.userData.flat = true; sea.userData.seaFollow = true; // voir applyRelief
    sea.receiveShadow = false;
    root.add(sea);
    // mer jusqu'à l'horizon : la mer animée s'arrête à 1 300 m du centre ; au-delà on voyait le ciel sous l'horizon
    // (bord de carte « transparent », décors lointains qui semblaient flotter, Adrien 15/12)
    // (rayon extérieur sous la distance d'affichage de la caméra, 4 000 m : au-delà, l'anneau serait coupé)
    const rg = new THREE.RingGeometry(1240 * W, 3900, 64, 1); rg.rotateX(-Math.PI / 2);
    const far = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ color: 0x6a4fa0 }));
    far.position.set(cx, -2.2, cz); far.userData.flat = true; // sous le creux des vagues (-2,15)
    root.add(far);
  }

  // ---------- Piste ----------
  const road = buildRoad(T);
  root.add(road);

  // ---------- Décor instancié ----------
  const free = (x, z, margin) => {
    const q = queryTrack(T, x, z);
    return Math.abs(q.lat) > T.limit + margin;
  };
  const insideIsland = (x, z, inset) => Math.hypot(x - cx, z - cz) < islandR(x, z) - inset;
  const scatter = (count, margin, inset, near = 0) => {
    const out = [];
    let tries = 0;
    while (out.length < count && tries++ < count * 40) {
      let x, z;
      if (near > 0) { // près de la piste (palmiers en bord de route)
        const i = Math.floor(rand() * T.N), side = rand() < 0.5 ? -1 : 1, d = T.limit + margin + rand() * near;
        x = T.px[i] + T.rx[i] * side * d; z = T.pz[i] + T.rz[i] * side * d;
      } else {
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 420 * W;
        x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r;
      }
      if (insideIsland(x, z, inset) && free(x, z, margin)) out.push([x, z]);
    }
    return out;
  };
  const dummy = new THREE.Object3D();
  const instanced = (geo, mat, spots, fn, shadow = true) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const c = new THREE.Color();
    spots.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, i, c); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, c); });
    im.castShadow = shadow && quality !== 'low'; im.receiveShadow = false;
    root.add(im);
    return im;
  };

  // Palmiers (les arbres à large couronne, comme le banian, sont plantés plus loin pour ne pas déborder sur la route)
  const WIDE_TREES = new Set(['Banian', 'Fern']);
  const palms = BI.region && !BI.tree ? [] : scatter(Math.round((dense ? 150 : 70) * W * (BI.tree && BI.tree !== 'palmier' ? 0.8 : 1)), BI.ctree && WIDE_TREES.has(BI.ctree.name) ? 10 : 3, 14, 22);
  {
    const trunk = new THREE.CylinderGeometry(0.22, 0.38, 7, 6); trunk.translate(0, 3.5, 0); trunk.rotateZ(0.12);
    const frondsParts = [];
    for (let k = 0; k < 7; k++) {
      const f = new THREE.ConeGeometry(0.55, 4.2, 3); f.rotateX(Math.PI / 2); f.scale(1, 0.25, 1); f.translate(0, 0, 2.1);
      f.rotateX(0.45); f.rotateY((k / 7) * Math.PI * 2); f.translate(0.84, 7, 0);
      frondsParts.push(f);
    }
    const fronds = mergeGeometries(frondsParts);
    const tmat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    const fmat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, side: THREE.DoubleSide });
    const place = (o, [x, z], i, c) => { o.position.set(x, 0, z); o.rotation.set(0, (i * 2.4) % 6.28, 0); o.scale.setScalar(0.8 + ((i * 37) % 10) / 22); };
    const tIm = instanced(trunk, tmat, palms, (o, p, i, c) => { place(o, p, i); c.setHex(0x9a6a45); });
    const TREE = { palmier: 8.5, cypres: 11, sapin: 10, arbre: 8 }, tk = BI.tree || 'palmier';
    tIm.userData.prop = { url: `assets/props/${tk}.glb`, height: TREE[tk] * (BI.treeFlat ? 0.75 : 1), also: [], upright: tk !== 'palmier', ...(BI.blossom ? { tints: [0xffffff, 0xffd0e0, 0xffc0d8, 0xfff0f4] } : {}) };
    // arbre propre au pays (modèle Sketchfab) ; l'ancien modèle reste en repli
    if (BI.ctree) Object.assign(tIm.userData.prop, { fallback: tIm.userData.prop.url, url: BI.ctree.file, height: BI.ctree.h, upright: true, tints: undefined });
    tIm.userData.prop.also.push(instanced(fronds, fmat, palms, (o, p, i, c) => { place(o, p, i); c.setHex(0x3f9b4a).offsetHSL(((i * 13) % 10) / 200 - 0.025, 0, ((i * 7) % 10) / 120); }));
  }
  // Buissons et arbres ronds à l'intérieur
  const bushes = scatter(Math.round((dense ? 170 : 80) * W * W * 0.75), BI.cbush && WIDE_TREES.has(BI.cbush.name) ? 13 : 5, 30);
  // modèle : cactus dans les déserts, arbre ailleurs
  const bIm = instanced(new THREE.IcosahedronGeometry(2.2, 0), new THREE.MeshLambertMaterial({ flatShading: true }), bushes, (o, [x, z], i, c) => {
    const s = 0.7 + ((i * 29) % 10) / 9; o.position.set(x, s * 1.4, z); o.scale.set(s, s * 1.25, s); o.rotation.set(i, i * 2, 0);
    c.setHex([0x4f9a3f, 0x6aab3c, 0x3d8a4f, 0xa6b843][i % 4]);
  });
  bIm.userData.prop = (BI.bush === 'cactus' || (!BI.bush && (T.def.soil === 'sand' || T.def.soil === 'red'))) ? { url: 'assets/props/cactus.glb', height: 5.5, yBase: -1.4, upright: true } : BI.bush === 'sapin' ? { url: 'assets/props/sapin.glb', height: 9, yBase: -1.4, upright: true } : BI.bush === 'rocher' ? { url: 'assets/props/rocher.glb', height: 2.6, yBase: -2.1, upright: true } /* enfoncé : pas de rocher qui flotte sur une pente */ : { url: 'assets/props/arbre.glb', height: 6, yBase: -1.4, upright: true, ...(BI.blossom ? { tints: [0xffffff, 0xffd0e0, 0xffc0d8] } : {}) };
  // intérieur : même essence que le bord de route (plus petite), sauf rochers (Égypte, Islande) gardés
  if (BI.cbush && BI.bush !== 'rocher') Object.assign(bIm.userData.prop, { fallback: bIm.userData.prop.url, url: BI.cbush.file, height: BI.cbush.h * 0.75, upright: true, tints: undefined });
  // Touffes d'herbe et fleurs (casse l'uniformité du sol, très peu coûteux en instancié)
  if (dense) {
    const tufts = [];
    for (let j = 0; j < 2600 * W * W; j++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 430 * W, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (insideIsland(x, z, 4)) { const q = queryTrack(T, x, z); if (Math.abs(q.lat) > T.half + 2.2) tufts.push([x, z]); }
    }
    const tg = new THREE.ConeGeometry(0.35, 0.9, 3); tg.translate(0, 0.45, 0);
    instanced(tg, new THREE.MeshLambertMaterial({ flatShading: true }), tufts, (o, [x, z], i, c) => {
      const s = 0.6 + ((i * 13) % 10) / 9; o.position.set(x, 0, z); o.scale.set(s, s, s); o.rotation.set(0, i, 0);
      c.setHex(i % 9 === 0 ? 0xffd166 : i % 11 === 0 ? (BI.region === 'ambre' ? 0xb48fe0 : 0xff8fab) : (BI.tuft || [0x6aa83a, 0x7fb446, 0x5c9a36])[i % 3]);
    }, false);
    // taches d'herbe plus sombre/claire au sol
    const pg = new THREE.CircleGeometry(6, 7); pg.rotateX(-Math.PI / 2); pg.translate(0, 0.015, 0);
    const patches = scatter(Math.round(260 * W * W * 0.75), Math.max(2, -T.limit + T.half + 22), 6); // taches assez loin pour ne jamais déborder sur la route
    instanced(pg, new THREE.MeshLambertMaterial({ flatShading: true }), patches, (o, [x, z], i, c) => {
      const s = 0.6 + ((i * 7) % 10) / 6; o.position.set(x, 0, z); o.scale.set(s * 1.4, 1, s); o.rotation.y = i;
      c.setHex((BI.grass || [0x7fae3e, 0xa3c95a, 0x86b84a, 0xc4b45e])[(i + 1) % 4]).offsetHSL(0, 0, (i % 2 ? 0.04 : -0.04));
    }, false).receiveShadow = true;
  }
  // Rochers sur la plage
  const rocks = [];
  for (let j = 0; j < Math.round((dense ? 90 : 40) * W); j++) {
    const a = rand() * Math.PI * 2, x0 = cx + Math.cos(a) * 10, z0 = cz + Math.sin(a) * 10;
    const d = 2 + rand() * 20, r = islandR(x0, z0) + d; rocks.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, d]);
  }
  // hauteur de la plage à cette distance du bord (profil du sol : +0 → 0,25 ; +10 → -0,6 ; +24 → -3,5)
  const beachY = (d) => d < 10 ? 0.25 - 0.085 * d : d < 24 ? -0.6 - (d - 10) * 0.207 : -3.5;
  instanced(new THREE.DodecahedronGeometry(2, 0), new THREE.MeshLambertMaterial({ flatShading: true }), rocks, (o, [x, z, d], i, c) => {
    const s = 0.6 + ((i * 17) % 10) / 6; o.position.set(x, beachY(d) - 0.35 * s, z); // posés sur le sable, un peu enfoncés (plus de rochers en lévitation) o.scale.set(s * 1.3, s, s); o.rotation.set(i, i * 1.7, i * 0.3);
    c.setHex(0xb78f8a).offsetHSL(0, 0, ((i * 11) % 10) / 60 - 0.08);
  }).userData.prop = { url: 'assets/props/rocher.glb', height: 2.6, upright: true };
  // Collines au centre de l'île
  const hills = scatter(Math.round((dense ? 14 : 8) * W * W), 75, 80).filter(([x, z]) => { for (let i = 0; i < T.N; i += 3) if (Math.hypot(T.px[i] - x, T.pz[i] - z) < 62 + T.limit) return false; return true; }); // base des collines (rayon ≤ 58 m) jamais sur la route
  // couleur selon le sol : terre rouge (Madagascar, Australie), dunes de sable (déserts), sable noir (Islande)
  const HILL = { red: 0xa8583a, sand: 0xd8b878, black: 0x4a4e46 }[T.def.soil] || BI.hill || 0x7aa84a;
  const sandy = T.def.soil === 'sand';
  instanced(domeGeo(3), new THREE.MeshLambertMaterial(), hills, (o, [x, z], i, c) => {
    const s = 0.6 + ((i * 31) % 10) / 12; o.position.set(x, -9 * s, z); // enfoncées : jamais de bord qui flotte sur une pente (relief)
    // dunes : basses et allongées ; collines : rondes
    if (sandy) o.scale.set(s * 46, s * 19, s * 28); else o.scale.set(s * 40, s * 27, s * 32);
    o.rotation.y = i;
    c.setHex(HILL).offsetHSL(0, 0, ((i * 7) % 10) / 80 - 0.03);
  }, false);
  // Village côtier : maisons pastel
  // peu de maisons, espacées : un hameau crédible plutôt qu'une rangée (voulu par Adrien)
  const houses = scatter(Math.round((dense ? 16 : 8) * W), 14, 18, 60).filter((p, i, a) => a.slice(0, i).every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 30));
  const HS = BI.house || 'eu';
  const faceRot = (x, z, i) => Math.atan2(cx - x, cz - z) + ((i * 2.399) % 1.6 - 0.8) + (i % 3 === 0 ? Math.PI / 2 : 0);
  if (HS === 'eu') {
    const houseGeo = (() => { const b = new THREE.BoxGeometry(5, 4, 6); b.translate(0, 2, 0); const r = new THREE.ConeGeometry(4.6, 2.6, 4); r.rotateY(Math.PI / 4); r.scale(1, 1, 1.25); r.translate(0, 5.3, 0); return mergeGeometries([b.toNonIndexed(), r.toNonIndexed()]); })();
    instanced(houseGeo, new THREE.MeshLambertMaterial({ flatShading: true }), houses, (o, [x, z], i, c) => {
      // orientations variées (pas toutes face au centre), tailles un peu différentes
      o.position.set(x, 0, z); o.rotation.y = faceRot(x, z, i); o.scale.setScalar(0.8 + ((i * 7) % 5) * 0.09);
      c.setHex([0xfff3e0, 0xffd6a5, 0xa0e7e5, 0xffadad, 0xfdffb6][i % 5]);
    }).userData.prop = { url: 'assets/props/maison.glb', height: 7.5, tints: [0xffffff, 0xfff1d6, 0xffe0e0, 0xe3f1ff, 0xf3ffe0, 0xffe9c7] };
  } else buildHouses(HS, houses, instanced, faceRot, rand);
  // Îlots au large (silhouettes)
  const isles = [];
  // jamais sur la route : la base d'un îlot peut faire ~150 m de rayon (grands circuits comme l'Autobahn)
  const roadFar = (x, z, d) => { for (let i = 0; i < T.N; i += 4) if (Math.hypot(T.px[i] - x, T.pz[i] - z) < d) return false; return true; };
  for (let j = 0, tries = 0; j < 10 && tries < 200; tries++) {
    const a = (j / 10) * Math.PI * 2 + rand(), r = (650 + rand() * 300) * W, s = 0.5 + rand();
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (roadFar(x, z, 60 * s * 1.6 + T.limit + 25)) { isles.push([x, z, s]); j++; }
  }
  instanced(domeGeo(7), new THREE.MeshLambertMaterial(), isles, (o, [x, z, s], i, c) => {
    o.position.set(x, -4, z); o.scale.set(s * 95, s * 48, s * 70); o.rotation.y = i * 1.3;
    c.setHex(HILL).offsetHSL(0, -0.1, -0.12); // îles au loin : même roche/végétation que le pays, assombries par la distance
  }, false);

  if (isRio(T.def.id)) buildRioBackdrop(root, T, quality, { bay: false, christ: T.def.id !== 'w_christ_du_corcovado' });
  // Phare (repère visuel) : pas dans les déserts ni l'outback
  if (T.def.soil !== 'sand' && T.def.soil !== 'red') {
    const a = Math.atan2(SUN_DIR.z, SUN_DIR.x);
    let x = cx + Math.cos(a) * 30, z = cz + Math.sin(a) * 30;
    const r = islandR(x, z); x = cx + Math.cos(a) * (r + 6); z = cz + Math.sin(a) * (r + 6);
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.6 - k * 0.3, 2.9 - k * 0.3, 5, 10), new THREE.MeshLambertMaterial({ color: k % 2 ? 0xff5a3c : 0xfff3e0, flatShading: true }));
      seg.position.y = 2.5 + k * 5; seg.castShadow = true; g.add(seg);
    }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.4, 8), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
    lamp.position.y = 21.2; g.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.2, 8), new THREE.MeshLambertMaterial({ color: 0x2a1433 })); cap.position.y = 23.5; g.add(cap);
    g.position.set(x, -0.5, z); g.userData.single = { url: 'assets/props/phare.glb', height: 25 };
    root.add(g);
  }

  return { sun, seaUniforms, center: [cx, cz] };
}

// ---------- Piste : asphalte, vibreurs, lignes, barrière, portique de départ ----------
/** Mornes de Rio couverts de favelas, autour d'une carte de ville (cohérence du décor, Adrien 13/12). */

// ---------- Rio de Janeiro : baie, Pain de Sucre, Corcovado et son Christ (immersion, Adrien 13/12) ----------
const RIO_MAPS = new Set(['carnaval', 'carnaval_inv', 'w_copacabana', 'w_christ_du_corcovado']);
export const isRio = (id) => RIO_MAPS.has(id);
function tintPeak(g, low, high, k0 = 0.45) { // forêt en bas, roche en haut, légère brume rose (réalisme, Adrien 13/12)
  const p = g.attributes.position, col = [], c = new THREE.Color(), lo = new THREE.Color(low), hi = new THREE.Color(high), haze = new THREE.Color(0xc98aa6);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); const t = THREE.MathUtils.smoothstep(y + 0.12 * Math.sin(a * 5), k0, k0 + 0.25);
    c.copy(lo).lerp(hi, t).lerp(haze, 0.18 + 0.12 * y); c.offsetHSL(0, 0, 0.04 * Math.sin(a * 9 + y * 7)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function peakGeo(rTop = 0.18) { // pain de sucre : dôme haut et arrondi, flancs presque verticaux
  const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(t * Math.PI / 2) ** 0.55 * (1 - rTop * t)), Math.sin(t * Math.PI / 2) ** 1.6)); }
  const g = new THREE.LatheGeometry(pts, 22); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), n = 1 + 0.08 * Math.sin(a * 3) + 0.05 * Math.sin(a * 7 + 1); p.setX(i, x * n); p.setZ(i, z * n); }
  g.computeVertexNormals(); return g;
}
function sugarGeo() { // dôme de granite haut et penché, flanc côté mer presque vertical
  const g = peakGeo(0.12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - 0.1 * y) + 0.16 * y * y); }
  g.computeVertexNormals(); return g;
}
function graniteTint(g) { // roche gris rosé striée, base boisée
  const p = g.attributes.position, col = [], c = new THREE.Color(), fo = new THREE.Color(0x2f6a40), gr = new THREE.Color(0xa99a9c), dk = new THREE.Color(0x6f6670);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); const t = THREE.MathUtils.smoothstep(y + 0.06 * Math.sin(a * 6), 0.1, 0.22);
    c.copy(gr).lerp(dk, 0.5 + 0.5 * Math.sin(a * 13 + y * 3)).lerp(gr, 0.45); c.lerp(fo, 1 - t); c.offsetHSL(0, 0, 0.05 * y); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function rioSugarloaf(root, at, a, d, mat) {
  const [px, pz] = at(a, d), H = 300;
  const pao = new THREE.Mesh(graniteTint(sugarGeo()), mat); pao.scale.set(105, H, 80); pao.position.set(px, -3, pz);
  const [ox, oz] = at(a, d - 400); pao.rotation.y = Math.atan2(px - ox, pz - oz) + Math.PI / 2; // flanc vertical tourné vers la piste
  pao.name = 'paoDeAcucar'; pao.userData.flat = true; root.add(pao);
  // Morro da Urca : bosse boisée plus basse, côté terre
  const [ux, uz] = at(a + 0.2, d - 90), UH = 125;
  const urca = new THREE.Mesh(tintPeak(peakGeo(0.3), 0x24563a, 0x5c7a58, 0.75), mat); urca.scale.set(150, UH, 120); urca.position.set(ux, -3, uz); urca.userData.flat = true; root.add(urca);
  const [sx, sz] = at(a + 0.42, d - 260); // gare du bas (Praia Vermelha)
  // câbles + cabines entre les sommets
  const cab = new THREE.MeshBasicMaterial({ color: 0x1a1426, fog: false }), cabin = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x6a4a10, fog: false });
  const tops = [[sx, 6, sz], [ux, UH - 4, uz], [px, H - 8, pz]];
  for (let k = 0; k < 2; k++) {
    const A = new THREE.Vector3(...tops[k]), B = new THREE.Vector3(...tops[k + 1]);
    for (const off of [-3, 3]) {
      const n = new THREE.Vector3(B.z - A.z, 0, A.x - B.x).normalize().multiplyScalar(off);
      const a1 = A.clone().add(n), b1 = B.clone().add(n), len = a1.distanceTo(b1);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, len, 4), cab); c.position.copy(a1).lerp(b1, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b1.clone().sub(a1).normalize()); c.userData.flat = true; root.add(c);
      const q = new THREE.Mesh(new THREE.BoxGeometry(9, 7, 9), cabin); q.position.copy(a1).lerp(b1, off < 0 ? 0.35 : 0.68); q.position.y -= 5; q.userData.flat = true; root.add(q);
    }
    const st = new THREE.Mesh(new THREE.BoxGeometry(22, 9, 16), new THREE.MeshLambertMaterial({ color: 0xe8e0d4, fog: false })); st.position.set(B.x, B.y + 1, B.z); st.userData.flat = true; root.add(st);
  }
}
export function buildRioBackdrop(root, T, quality, { bay = true, christ = true } = {}) {
  let cx = 0, cz = 0, R = 0;
  for (let i = 0; i < T.N; i++) { cx += T.px[i]; cz += T.pz[i]; } cx /= T.N; cz /= T.N;
  for (let i = 0; i < T.N; i++) R = Math.max(R, Math.hypot(T.px[i] - cx, T.pz[i] - cz));
  const a0 = Math.atan2(SUN_DIR.z, SUN_DIR.x); // la baie côté soleil couchant : silhouettes à contre-jour
  const at = (a, d) => [cx + Math.cos(a) * d, cz + Math.sin(a) * d];
  // sans brouillard (silhouettes nettes au loin), teintes déjà adoucies par la distance
  const rock = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }), forest = rock;
  const GRANITE = [0x2f6a45, 0xb89a9a, 0.35], WOOD = [0x24563a, 0x3f7a4c, 0.8];
  if (bay) { // eau de la baie de Guanabara, au-delà de la ville
    const [x, z] = at(a0, R + 140 + 1400);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a3f8e, roughness: 0.2, metalness: 0.2 }));
    w.position.set(x, 0.08, z); w.rotation.y = -a0; w.userData.flat = true; root.add(w);
  }
  // Pain de Sucre (grand, isolé dans l'eau, à l'écart du soleil pour ne pas être en contre-jour) + Morro da Urca + téléphérique (Adrien 13/12)
  rioSugarloaf(root, at, a0 - 0.62, R + 430, rock);
  // Corcovado : piton boisé, Christ au sommet (visible de partout)
  const [kx, kz] = at(a0 + 0.75, R + 520), kh = 330;
  const k = new THREE.Mesh(tintPeak(peakGeo(0.05), 0x24563a, 0x4a7a50, 0.7), forest); k.scale.set(200, kh, 170); k.position.set(kx, -2, kz); k.userData.flat = true; root.add(k);
  const kr = new THREE.Mesh(tintPeak(peakGeo(0.1), 0x6a6a5a, 0xa8908e, 0.2), rock); kr.scale.set(70, 90, 60); kr.position.set(kx, kh - 88, kz); kr.userData.flat = true; root.add(kr);
  if (christ) {
    const st = new THREE.MeshLambertMaterial({ color: 0xf2ece2, emissive: 0x3a3028, fog: false }), g = new THREE.Group();
    const add = (geo, y, sx = 1) => { const m = new THREE.Mesh(geo, st); m.position.y = y; m.scale.x = sx; g.add(m); };
    add(new THREE.BoxGeometry(9, 7, 9), 3);                         // socle
    add(new THREE.CylinderGeometry(2.6, 4.6, 26, 10), 19.5);          // robe
    add(new THREE.BoxGeometry(46, 4.2, 3.6), 30);                    // bras ouverts
    add(new THREE.SphereGeometry(2.6, 10, 8), 35.5);                 // tête
    g.position.set(kx, kh - 2, kz); g.rotation.y = Math.atan2(cx - kx, cz - kz); g.userData.flat = true;
    g.userData.single = { url: 'assets/landmarks/br_christ.glb', height: 40 }; // modèle Sketchfab (juang3d, CC-BY) s'il est là, sinon la silhouette en code
    root.add(g);
  }
  // mornes boisés de la ville, en arc derrière
  const morros = []; for (let j = 0; j < 7; j++) morros.push(at(a0 + 1.2 + j * 0.55, R + 380 + (j % 3) * 90));
  morros.forEach(([x, z], j) => { const m = new THREE.Mesh(tintPeak(peakGeo(0.1), 0x24563a, j % 2 ? 0x8a8a7a : 0x3f7a4c, 0.6), forest); const h = 110 + (j * 37) % 90; m.scale.set(170, h, 150); m.position.set(x, -2, z); m.userData.flat = true; root.add(m); });
}

// Banderoles « BRASIL » et guirlandes lumineuses au-dessus de la piste, dans la DA néon (Adrien 13/12)
let brasilTex = null;
function brasilBanner() {
  if (brasilTex) return brasilTex;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = '#119c49'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(256, 10); g.lineTo(500, 64); g.lineTo(256, 118); g.lineTo(12, 64); g.closePath(); g.fill();
  g.fillStyle = '#1d3f8f'; g.beginPath(); g.arc(256, 64, 40, 0, Math.PI * 2); g.fill();
  g.font = '900 64px "Russo One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#1d3f8f'; g.strokeText('BRASIL', 256, 66); g.fillStyle = '#fff'; g.fillText('BRASIL', 256, 66);
  brasilTex = new THREE.CanvasTexture(cv); brasilTex.colorSpace = THREE.SRGBColorSpace; brasilTex.anisotropy = 4; return brasilTex;
}
function rioFestive(root, T, quality, rand, from, to) {
  const i0 = Math.floor(T.N * from), i1 = Math.floor(T.N * to), span = i1 - i0;
  const bulbs = [], flags = [], banners = [], poles = [];
  const nG = quality === 'low' ? 4 : 8;
  for (let g = 0; g < nG; g++) {
    const i = i0 + Math.floor((g + 0.5) * span / nG), W = T.limit + 2.5;
    const L = [T.px[i] - T.rx[i] * W, T.pz[i] - T.rz[i] * W], Rr = [T.px[i] + T.rx[i] * W, T.pz[i] + T.rz[i] * W];
    poles.push([L[0], L[1]], [Rr[0], Rr[1]]);
    const n = 26;
    for (let k = 0; k <= n; k++) { const t = k / n, x = L[0] + (Rr[0] - L[0]) * t, z = L[1] + (Rr[1] - L[1]) * t, y = 9.5 - 2.2 * Math.sin(t * Math.PI); // guirlande qui pend
      bulbs.push([x, y - 0.15, z, k]); if (k % 2 === 1) flags.push([x, y, z, k, T.heading[i]]); }
    if (g % 2 === 0) banners.push([T.px[i] + T.rx[i] * 0, T.pz[i] + T.rz[i] * 0, T.heading[i], i]);
  }
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const inst = (geo, mat, list, fn) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, j) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, j); dummy.updateMatrix(); im.setMatrixAt(j, dummy.matrix); if (im.instanceColor || fn.col) { col.setHex(fn.col ? fn.col(p, j) : 0xffffff); im.setColorAt(j, col); } }); root.add(im); return im; };
  const BUL = [0xffd23f, 0x2fe07a, 0xff4fa3, 0x4fc3ff];
  const fb = (o, [x, y, z]) => { o.position.set(x, y, z); }; fb.col = (p, j) => BUL[p[3] % 4];
  inst(new THREE.SphereGeometry(0.22, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs, fb);
  const ff = (o, [x, y, z, k, h]) => { o.position.set(x, y - 0.55, z); o.rotation.y = h; }; ff.col = (p) => (p[3] % 4 < 2 ? 0x18b04f : 0xffd23f);
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.45, 0.5, 0, 0.45, 0.5, 0, 0, -0.5, 0], 3)); tri.computeVertexNormals();
  inst(tri, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), flags, ff);
  const fp = (o, [x, z]) => { o.position.set(x, 5, z); }; fp.col = () => 0x2a2436;
  inst(new THREE.CylinderGeometry(0.15, 0.2, 10, 6), new THREE.MeshLambertMaterial(), poles, fp);
  // banderole tendue sous la guirlande, lisible des deux sens
  const tex = brasilBanner();
  const bm = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 });
  // deux faces dos à dos : le texte se lit dans les deux sens (pas de miroir)
  const bg = new THREE.PlaneGeometry(12, 3);
  for (const [x, z, h] of banners) for (const r of [0, Math.PI]) { const m = new THREE.Mesh(bg, bm); m.position.set(x, 6.4, z); m.rotation.y = h + r; root.add(m); }
}
export function favelaStrip(root, T, quality, rand, from = 0.55, to = 0.8) {
  // une partie du circuit bordée de favelas (au lieu des immeubles), à flanc de colline
  const dummy = new THREE.Object3D();
  const instanced = (geo, mat, spots, fn, shadow = true) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length), c = new THREE.Color();
    spots.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, i, c); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, c); });
    im.castShadow = shadow && quality !== 'low'; im.receiveShadow = true; root.add(im); return im;
  };
  const spots = [];
  for (let i = Math.floor(T.N * from); i < T.N * to; i += 5) for (const sd of [-1, 1]) for (let row = 0; row < 3; row++) {
    const lat = sd * (T.limit + 9 + row * 14 + rand() * 4), x = T.px[i] + T.rx[i] * lat, z = T.pz[i] + T.rz[i] * lat;
    if (Math.abs(queryTrack(T, x, z).lat) > T.limit + 7) spots.push([x, z, row * 2.2]);
  }
  // jamais sur la piste ni sur le trottoir (certaines débordaient, retour d'Adrien 13/12)
  buildFavela(spots, instanced, rand, (x, z, r) => Math.abs(queryTrack(T, x, z).lat) > T.limit + 4.5 + r); // marge avec la barrière (Adrien 13/12)
  rioFestive(root, T, quality, rand, from, to);
  return (x, z) => { const q = queryTrack(T, x, z); const f = (q.i ?? q.idx ?? 0) / T.N; return f >= from - 0.03 && f <= to + 0.03 && Math.abs(q.lat) < T.limit + 70; };
}
export function buildFavelaHills(root, cx, cz, R, quality, rand) {
  const dummy = new THREE.Object3D();
  const instanced = (geo, mat, spots, fn, shadow = true) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length), c = new THREE.Color();
    spots.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, i, c); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, c); });
    im.castShadow = shadow && quality !== 'low'; im.receiveShadow = false; root.add(im); return im;
  };
  const hillG = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const hillM = new THREE.MeshLambertMaterial({ color: 0x5f8a42 });
  const spots = [], n = quality === 'low' ? 3 : 5;
  for (let h = 0; h < n; h++) {
    const a = (h / n) * Math.PI * 2 + rand() * 0.6, d = R + 260 + rand() * 120, hr = 110 + rand() * 60, hh = 45 + rand() * 35;
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    const m = new THREE.Mesh(hillG, hillM); m.position.set(x, -2, z); m.scale.set(hr, hh, hr * 0.85); m.receiveShadow = true; root.add(m);
    // grappes sur le flanc tourné vers la ville
    for (let k = 0; k < (quality === 'low' ? 10 : 22); k++) {
      const u = 0.15 + rand() * 0.75, b = a + Math.PI + (rand() - 0.5) * 2.2;
      const px = x + Math.cos(b) * hr * u, pz = z + Math.sin(b) * hr * 0.85 * u;
      spots.push([px, pz, -2 + hh * Math.sqrt(Math.max(0, 1 - u * u)) - 1.5]);
    }
  }
  buildFavela(spots, instanced, rand);
}
export function buildRoad(T, theme = {}) {
  const group = new THREE.Group();
  const strip = (latA, latB, y, colorFn, every = 1) => {
    const pos = [], col = [], idx = [], uv = [];
    const c = new THREE.Color();
    for (let i = 0; i <= T.N; i++) {
      const k = i % T.N, v = (i * (T.ds || 2)) / 24;
      pos.push(T.px[k] + T.rx[k] * latA, y, T.pz[k] + T.rz[k] * latA, T.px[k] + T.rx[k] * latB, y, T.pz[k] + T.rz[k] * latB);
      uv.push(latA / 24, v, latB / 24, v);
      colorFn(c, Math.floor(i / every)); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if (i < T.N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  const h = T.half, pal = paletteOf(T.def);
  const parts = [
    strip(-h, h, 0.03, (c, i) => { const v = T.surf ? T.surf[i % T.N] : 0; if (v === 1) c.setHex(0xa6d4f2).offsetHSL(0, 0, ((i * 7) % 5) * 0.012); else if (v === 2) c.setHex(0xaab6cc).offsetHSL(0, 0, ((i * 3) % 7) * 0.006); else if (v === 3) c.setHex(0x8a3a22).offsetHSL(0, 0, ((i * 5) % 7) * 0.01); else if (v === 4) c.setHex(0x2a4a8a).offsetHSL(0, 0, ((i * 3) % 5) * 0.01); else c.setHex(theme.road ?? 0x4d4a5e).offsetHSL(0, 0, (i % 7) * 0.003); }),
    strip(-h - 1.5, -h, 0.06, (c, i) => c.setHex(i % 2 ? (theme.kerbA ?? 0xfff3e0) : (theme.kerbB ?? 0xe8402a)), 2),
    strip(h, h + 1.5, 0.06, (c, i) => c.setHex(i % 2 ? (theme.kerbA ?? 0xfff3e0) : (theme.kerbB ?? 0xe8402a)), 2),
    strip(-h + 0.5, -h + 0.85, 0.05, (c) => c.setHex(theme.line ?? 0xf3ede0)),
    strip(h - 0.85, h - 0.5, 0.05, (c) => c.setHex(theme.line ?? 0xf3ede0)),
  ];
  // Pointillés centraux
  const dashes = [];
  for (let i = 0; i < T.N; i += 6) {
    const j = (i + 2) % T.N;
    const p = [[T.px[i] - T.rx[i] * 0.18, T.pz[i] - T.rz[i] * 0.18], [T.px[i] + T.rx[i] * 0.18, T.pz[i] + T.rz[i] * 0.18], [T.px[j] - T.rx[j] * 0.18, T.pz[j] - T.rz[j] * 0.18], [T.px[j] + T.rx[j] * 0.18, T.pz[j] + T.rz[j] * 0.18]];
    dashes.push(...[p[0], p[1], p[2], p[1], p[3], p[2]].flatMap(([x, z]) => [x, 0.05, z]));
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute(dashes, 3));
  const cols = new Float32Array(dashes.length).fill(0.95);
  dg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  dg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((dashes.length / 3) * 2), 2));
  dg.computeVertexNormals();
  parts.push(dg);
  // Décalage de profondeur : la route passe toujours devant le sol (sinon de l'herbe « perce » au loin).
  const road = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), wetRoadMaterial(pal));
  road.receiveShadow = true;
  group.add(road);

  // Barrière en bout de dégagement (rayures, double face)
  const wallG = (lat) => {
    const pos = [], col = [], c = new THREE.Color();
    for (let i = 0; i < T.N; i++) {
      const a = i, b = (i + 1) % T.N;
      const A = [T.px[a] + T.rx[a] * lat, T.pz[a] + T.rz[a] * lat], Bp = [T.px[b] + T.rx[b] * lat, T.pz[b] + T.rz[b] * lat];
      const quad = [[A, 0], [Bp, 0], [A, 1], [Bp, 0], [Bp, 1], [A, 1]];
      c.setHex(Math.floor(i / 3) % 2 ? (theme.wallA ?? 0xfff3e0) : (theme.wallB ?? 0x2ec4b6));
      for (const [[x, z], y] of quad) { pos.push(x, y * (theme.wallH ?? 0.9), z); col.push(c.r, c.g, c.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  const wl = theme.wallLat ?? T.limit + 1.0; // demi-largeur de voiture : la carrosserie touche le mur au moment du choc
  const wall = new THREE.Mesh(mergeGeometries([wallG(wl), wallG(-wl)]), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  group.add(wall);
  addNeonDressing(group, T, { pal, wallLat: wl, wallH: theme.wallH ?? 0.9, mergeGeometries });

  // Ligne de départ en damier + portique
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32;
  const x2 = cv.getContext('2d');
  for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x2.fillStyle = (i + j) % 2 ? '#fff3e0' : '#2a1433'; x2.fillRect(i * 16, j * 16, 16, 16); }
  const chk = new THREE.Mesh(new THREE.PlaneGeometry(T.def.width, 2.2), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv) }));
  chk.material.map.colorSpace = THREE.SRGBColorSpace;
  chk.rotation.x = -Math.PI / 2; chk.position.y = 0.07;
  chk.receiveShadow = true;

  const arch = new THREE.Group();
  const postM = new THREE.MeshLambertMaterial({ color: 0x2a1433, flatShading: true });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8, 0.9), postM); p.position.set(s * (h + 2.5), 4, 0); p.castShadow = true; arch.add(p); }
  const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 128;
  const b2 = bc.getContext('2d');
  const grad = b2.createLinearGradient(0, 0, 1024, 0); grad.addColorStop(0, '#ff5a3c'); grad.addColorStop(1, '#ffc93c');
  b2.fillStyle = grad; b2.fillRect(0, 0, 1024, 128);
  b2.fillStyle = '#2a1433'; b2.font = 'italic 88px "Russo One", sans-serif'; b2.textAlign = 'center'; b2.textBaseline = 'middle';
  b2.fillText('RETROFURY', 512, 70);
  const btex = new THREE.CanvasTexture(bc); btex.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Mesh(new THREE.BoxGeometry(2 * h + 6, 2.2, 0.5), [postM, postM, postM, postM, new THREE.MeshBasicMaterial({ map: btex }), new THREE.MeshBasicMaterial({ map: btex })]);
  banner.position.y = 8; banner.castShadow = true; arch.add(banner);
  arch.add(chk);
  arch.position.set(T.px[0], 0, T.pz[0]); arch.rotation.y = T.heading[0];
  group.add(arch);
  return group;
}

/** Bonus de boost « cellule néon » (Adrien 15/12 : refonte des visuels du boost) : hexagone magenta qui tourne
 *  sur lui-même, éclair cyan au centre, vitre violette, colonne de lumière (plus d'hexagone au sol : Adrien ne l'aimait pas, 15/12).
 *  Tout est instancié : 4 appels de dessin pour tous les bonus du circuit (avant : 2 par bonus).
 *  Ramassé : il gonfle puis disparaît (aucune marque au sol, choix d'Adrien 15/12) ; revenu : il réapparaît en rebondissant. */
const PK_MAG = new THREE.Color(1.0, 0.16, 0.78), PK_CYAN = new THREE.Color(0.35, 1.0, 1.0), PK_GLASS = new THREE.Color(0.32, 0.08, 0.5);
let pkGeo = null;
function pickupGeo() {
  if (pkGeo) return pkGeo;
  const frame = new THREE.TorusGeometry(1.05, 0.1, 4, 6); frame.rotateZ(Math.PI / 6); // hexagone debout, pointe en haut
  const rim = new THREE.TorusGeometry(1.32, 0.035, 3, 6); rim.rotateZ(Math.PI / 6); // fin liseré extérieur
  const bolt = new THREE.Shape();
  [[0.16, 0.72], [-0.36, -0.06], [-0.04, -0.06], [-0.2, -0.72], [0.36, 0.1], [0.04, 0.1]].forEach(([x, y], i) => (i ? bolt.lineTo(x, y) : bolt.moveTo(x, y)));
  const boltG = new THREE.ExtrudeGeometry(bolt, { depth: 0.14, bevelEnabled: false }); boltG.translate(0, 0, -0.07);
  const glass = new THREE.CircleGeometry(1.0, 6); glass.rotateZ(Math.PI / 6);
  const beam = new THREE.CylinderGeometry(0.7, 1.2, 5, 6, 1, true); beam.translate(0, 2.5, 0);
  return (pkGeo = { frame: mergeGeometries([frame, rim]), bolt: boltG, glass, beam });
}
export function buildPickups(scene, pickups) {
  const G = pickupGeo(), n = Math.max(1, pickups.length);
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const mk = (geo, mat, col) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, col); m.renderOrder = 2; m.count = pickups.length; scene.add(m); return m; };
  const frame = mk(G.frame, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), PK_MAG.clone().multiplyScalar(1.7));
  const bolt = mk(G.bolt, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), PK_CYAN.clone().multiplyScalar(1.8));
  const glass = mk(G.glass, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), PK_GLASS);
  const beamMat = new THREE.ShaderMaterial({
    ...add, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying float vY; varying vec3 vC; void main(){ vY = position.y / 5.0; vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      #endif
      #ifdef USE_INSTANCING_COLOR
      vC = instanceColor;
      #else
      vC = vec3(1.0);
      #endif
      gl_Position = projectionMatrix * modelViewMatrix * p; }`,
    fragmentShader: `uniform float uTime; varying float vY; varying vec3 vC;
      void main(){ float a = pow(clamp(1.0 - vY, 0.0, 1.0), 2.2) * (0.75 + 0.25 * sin(vY * 22.0 - uTime * 7.0));
        gl_FragColor = vec4(clamp(vC * a * 0.32, 0.0, 4.0), 1.0); }`,
  });
  const beam = mk(G.beam, beamMat, PK_MAG);
  const meshes = [frame, bolt, glass, beam];
  const items = pickups.map((p, i) => ({ x: p.x, z: p.z, y: 0, ph: i * 1.7, vis: true, at: -9 }));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const put = (mesh, i, x, y, z, ry, s, sy = s) => { Q.setFromEuler(E.set(0, ry, 0)); mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q, S.set(s, sy, s))); };
  let last = 0;
  return {
    items,
    lift(hAt) { for (const it of items) it.y = hAt(it.x, it.z); },
    /** Visible ou non pour MA voiture (ramassé = caché jusqu'au retour du bonus). */
    setVisible(i, v, time) { const it = items[i]; if (it && it.vis !== v) { it.vis = v; it.at = time; } },
    update(time) {
      beamMat.uniforms.uTime.value = time;
      if (time - last < 1 / 120) return; last = time; // pas plus de 120 mises à jour par seconde (écrans 240 Hz)
      items.forEach((it, i) => {
        const age = time - it.at, bob = Math.sin(time * 3 + it.ph) * 0.22, spin = time * 1.6 + it.ph;
        // échelle de la cellule : ramassée = petit gonflement puis disparition, revenue = rebond
        let k;
        if (!it.vis) k = age < 0.22 ? (1 + age * 2.5) * (1 - age / 0.22) : 0;
        else k = age < 0.45 ? 1 + Math.sin(age / 0.45 * Math.PI * 1.5) * 0.25 * (1 - age / 0.45) - (age < 0.15 ? 1 - age / 0.15 : 0) : 1 + Math.sin(time * 5 + it.ph) * 0.04;
        k = Math.max(0, k) * 1.15;
        const y = it.y + 1.75 + bob;
        put(frame, i, it.x, y, it.z, spin, k); put(bolt, i, it.x, y, it.z, spin, k); put(glass, i, it.x, y, it.z, spin, k);
        put(beam, i, it.x, it.y + 0.05, it.z, 0, k ? Math.min(1, k) : 0, k ? 1 : 0);
      });
      for (const m of meshes) { m.instanceMatrix.needsUpdate = true; }
    },
    dispose() { for (const m of meshes) { scene.remove(m); m.material.dispose(); m.dispose(); } },
  };
}

// Monuments faits en code (pays sans modèle Meshy) : au bord de la piste côté intérieur de la boucle,
// ou loin du circuit pour les géants (montagnes, ponts), toujours tournés vers la route
function placeProcLandmarks(root, T, H) {
  const list = procLandmarksFor(T.def.id);
  if (!list.length) return;
  let cx = 0, cz = 0, R = 0;
  for (let i = 0; i < T.N; i++) { cx += T.px[i]; cz += T.pz[i]; } cx /= T.N; cz /= T.N;
  for (let i = 0; i < T.N; i++) R = Math.max(R, Math.hypot(T.px[i] - cx, T.pz[i] - cz));
  const lat = (x, z) => Math.abs(queryTrack(T, x, z).lat) - T.limit;
  const inside = (x, z) => { let c = false; for (let i = 0, j = T.N - 1; i < T.N; j = i++) { const xi = T.px[i], zi = T.pz[i], xj = T.px[j], zj = T.pz[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  const coast = T.def.theme === 'coast';
  list.forEach((it, j) => {
    const obj = it.build(), box = new THREE.Box3().setFromObject(obj); let r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
    let spot = null;
    if (it.far && coast && !it.sea) {
      // île : le géant va à l'intérieur de la boucle (jamais dans la mer), réduit s'il le faut
      let best = null;
      for (let gx = 0; gx < 24; gx++) for (let gz = 0; gz < 24; gz++) {
        const x = cx - R + (gx + 0.5) * R / 12, z = cz - R + (gz + 0.5) * R / 12;
        if (!inside(x, z)) continue; const l = lat(x, z); if (!best || l > best[2]) best = [x, z, l];
      }
      if (best && best[2] > 30) {
        const k = Math.min(1, (best[2] - 12) / (r * 0.9)); if (k >= 0.35) { obj.scale.multiplyScalar(k); r *= k; spot = [best[0], best[1], Math.atan2(cx - best[0], cz - best[1])]; }
      }
    }
    if (it.far && !spot) {
      for (let t = 0; t < 48 && !spot; t++) {
        const a = (t * 2.399 + j) % (Math.PI * 2), d = R + it.far + r * 0.6, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        if (lat(x, z) > r * 0.8 + 20) spot = [x, z, Math.atan2(cx - x, cz - z)];
      }
    } else {
      const base = Math.floor(T.N * ((0.3 + j * 0.37) % 1));
      for (let tries = 0; tries < 60 && !spot; tries++) {
        const i = (base + tries * Math.floor(T.N / 60)) % T.N;
        for (const sd of [1, -1]) {
          const d = T.limit + 7 + r, x = T.px[i] + T.rx[i] * sd * d, z = T.pz[i] + T.rz[i] * sd * d;
          if (coast && !inside(x, z)) continue;
          if (lat(x, z) > r + 3 && lat(x + r, z) > 3 && lat(x - r, z) > 3 && lat(x, z + r) > 3 && lat(x, z - r) > 3) { spot = [x, z, Math.atan2(-T.rx[i] * sd, -T.rz[i] * sd)]; break; }
        }
      }
    }
    if (!spot) { obj.traverse((o) => o.geometry && o.geometry.dispose()); return; }
    const [x, z, h] = spot;
    obj.position.set(x, H.place(x, z), z); obj.rotation.y = h; obj.userData.landmark = 'proc';
    // place nette : arbres, rochers et immeubles répétés sous le monument sont retirés
    const v = new THREE.Vector3(), M4 = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isInstancedMesh) return;
      let hit = false;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M4); v.setFromMatrixPosition(M4).applyMatrix4(o.matrixWorld); if (Math.hypot(v.x - x, v.z - z) < r + 6) { o.setMatrixAt(i, Z); hit = true; } }
      if (hit) o.instanceMatrix.needsUpdate = true;
    });
    root.add(obj);
  });
}
