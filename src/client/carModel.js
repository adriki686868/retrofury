// Modèles low-poly originaux des voitures, construits en code.
import * as THREE from 'three';
import { CARS } from '../shared/cars.js';
import { CAR_MODELS } from './models.js';

const shape = (pts) => {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  return s;
};
// Profil latéral (x = longueur, y = hauteur) extrudé sur la largeur, puis orienté vers +z.
function profileGeo(pts, width, bevel) {
  const g = new THREE.ExtrudeGeometry(shape(pts), {
    depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

// Silhouettes originales, une par voiture (profil latéral : [longueur, hauteur]).
export const SHAPES = {
  solstice: {
    body: [[-2.2, 0.32], [2.12, 0.32], [2.27, 0.52], [2.1, 0.72], [0.85, 0.9], [-1.55, 0.98], [-2.22, 0.94], [-2.3, 0.6]],
    cabin: [[-1.35, 0.9], [0.8, 0.88], [0.02, 1.36], [-0.95, 1.4], [-1.6, 0.98]],
    width: 1.94, cabinW: 1.5, wheelX: 0.86, wheelZ: 1.38, wing: [1.24, -1.95], stripe: [0.82, 1.3], tailZ: -2.4, lightZ: 2.2, hood: [0.95, 1.3],
  },
  tempete: { // GT : long capot, toit bas, arrière fuyant, pas d'aileron
    body: [[-2.45, 0.32], [2.3, 0.32], [2.45, 0.5], [2.3, 0.7], [0.55, 0.86], [-1.4, 0.94], [-2.4, 0.86], [-2.52, 0.58]],
    cabin: [[-1.6, 0.9], [0.5, 0.84], [-0.2, 1.26], [-1.0, 1.3], [-2.2, 0.9]],
    width: 2.0, cabinW: 1.46, wheelX: 0.9, wheelZ: 1.55, wing: null, stripe: [0.8, 1.35], tailZ: -2.6, lightZ: 2.4, hood: [0.75, 1.22],
  },
  lynx: { // compacte : courte, habitacle haut, becquet de toit
    body: [[-1.85, 0.34], [1.9, 0.34], [2.02, 0.56], [1.85, 0.78], [0.95, 0.94], [-1.7, 1.0], [-1.95, 0.9], [-1.98, 0.6]],
    cabin: [[-1.65, 0.96], [0.95, 0.92], [0.2, 1.5], [-1.45, 1.55], [-1.75, 1.2]],
    width: 1.86, cabinW: 1.6, wheelX: 0.84, wheelZ: 1.22, wing: [1.6, -1.55, 1.4], stripe: [0.88, 1.35], tailZ: -2.0, lightZ: 1.98, hood: [1.1, 1.38],
  },
  mistral: { // roadster : très bas, simple pare-brise et arceau
    body: [[-2.1, 0.3], [2.05, 0.3], [2.2, 0.48], [2.05, 0.66], [0.6, 0.8], [-1.7, 0.86], [-2.15, 0.82], [-2.22, 0.55]],
    cabin: [[-1.1, 0.82], [0.55, 0.8], [0.1, 1.12], [-0.6, 1.14], [-1.25, 0.9]],
    width: 1.9, cabinW: 1.4, wheelX: 0.85, wheelZ: 1.32, wing: null, stripe: [0.78, 1.2], tailZ: -2.3, lightZ: 2.1, hood: [0.8, 1.15],
  },
  kodiak: { // rallye : caisse haute, toit haut, grand aileron
    body: [[-2.0, 0.45], [1.95, 0.45], [2.1, 0.68], [1.95, 0.9], [0.9, 1.02], [-1.75, 1.08], [-2.05, 1.0], [-2.1, 0.72]],
    cabin: [[-1.75, 1.05], [0.9, 1.0], [0.15, 1.62], [-1.5, 1.66], [-1.85, 1.3]],
    width: 1.95, cabinW: 1.62, wheelX: 0.9, wheelZ: 1.28, wing: [1.72, -1.7, 1.5], stripe: [0.98, 1.4], tailZ: -2.15, lightZ: 2.05, hood: [1.2, 1.5],
  },
  phenix: { // hypercar : très basse, large et longue, aileron large
    body: [[-2.35, 0.28], [2.3, 0.28], [2.45, 0.42], [2.25, 0.6], [0.7, 0.78], [-1.3, 0.86], [-2.3, 0.82], [-2.42, 0.5]],
    cabin: [[-1.4, 0.8], [0.65, 0.76], [-0.1, 1.18], [-0.9, 1.2], [-1.9, 0.86]],
    width: 2.04, cabinW: 1.4, wheelX: 0.92, wheelZ: 1.5, wing: [1.2, -2.05, 2.0], stripe: [0.7, 1.25], tailZ: -2.5, lightZ: 2.35, hood: [0.85, 1.12],
  },
  comete: { // coupé rétro : lignes carrées, toit plat
    body: [[-2.25, 0.34], [2.2, 0.34], [2.3, 0.58], [2.2, 0.78], [0.95, 0.86], [-1.5, 0.9], [-2.25, 0.9], [-2.32, 0.6]],
    cabin: [[-1.5, 0.88], [0.9, 0.85], [0.35, 1.38], [-1.2, 1.4], [-1.75, 0.92]],
    width: 1.96, cabinW: 1.56, wheelX: 0.87, wheelZ: 1.42, wing: null, stripe: [0.85, 1.3], tailZ: -2.4, lightZ: 2.25, hood: [0.95, 1.3],
  },
};
const shapeOf = (id) => SHAPES[CARS[id]?.shape || id] || SHAPES.solstice;

const geoCache = new Map();
function sharedGeo(id) {
  id = CARS[id]?.shape || id;
  if (geoCache.has(id)) return geoCache.get(id);
  const S = shapeOf(id);
  const wheel = new THREE.CylinderGeometry(0.39, 0.39, 0.34, 12);
  wheel.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 6);
  rim.rotateZ(Math.PI / 2);
  const flame = new THREE.ConeGeometry(0.17, 1.1, 6);
  flame.rotateX(-Math.PI / 2); flame.translate(0, 0, -0.55);
  const len = S.body[1][0] - S.body[0][0];
  const G = {
    body: profileGeo(S.body, S.width, 0.09),
    cabin: profileGeo(S.cabin, S.cabinW, 0.07),
    wheel, rim, flame,
    skirt: new THREE.BoxGeometry(S.width - 0.04, 0.18, len - 0.05),
    wing: new THREE.BoxGeometry(S.wing && S.wing[2] ? S.wing[2] : 1.8, 0.07, 0.42),
    post: new THREE.BoxGeometry(0.08, 0.26, 0.12),
    light: new THREE.BoxGeometry(0.42, 0.1, 0.06),
    tail: new THREE.BoxGeometry(S.width - 0.24, 0.12, 0.06),
    diffuser: new THREE.BoxGeometry(1.5, 0.16, 0.3),
    stripe: new THREE.BoxGeometry(0.34, 0.02, 1.6),
  };
  geoCache.set(id, G);
  return G;
}

export function createCarModel(color, { ghost = false, id = 'solstice' } = {}) {
  const S = shapeOf(id);
  const G = sharedGeo(id);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const mk = (opts) => (ghost
    ? new THREE.MeshBasicMaterial({ color: 0x9ff7ff, transparent: true, opacity: 0.28, depthWrite: false })
    : new THREE.MeshStandardMaterial({ flatShading: true, ...opts }));
  const paint = mk({ color, roughness: 0.32, metalness: 0.25 });
  const glass = mk({ color: 0x46559a, roughness: 0.12, metalness: 0.1 });
  const dark = mk({ color: 0x1a1a22, roughness: 0.8 });
  const cream = mk({ color: 0xfff3e0, roughness: 0.5 });
  const head = ghost ? dark : new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 1.6 });
  const tail = ghost ? dark : new THREE.MeshStandardMaterial({ color: 0x80101a, emissive: 0xff2030, emissiveIntensity: 1.2 });

  const add = (geo, mat, x, y, z, parent = body) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (!ghost) { m.castShadow = true; }
    parent.add(m);
    return m;
  };
  add(G.body, paint, 0, 0, 0);
  add(G.cabin, glass, 0, 0, 0);
  add(G.skirt, dark, 0, 0.32, 0);
  add(G.stripe, cream, 0, S.stripe[0], S.stripe[1]).rotation.x = -0.12;
  if (S.wing) {
    add(G.wing, paint, 0, S.wing[0], S.wing[1]);
    if (!S.wing[2]) { add(G.post, dark, 0.6, S.wing[0] - 0.16, S.wing[1]); add(G.post, dark, -0.6, S.wing[0] - 0.16, S.wing[1]); }
  }
  add(G.light, head, 0.62, 0.62, S.lightZ); add(G.light, head, -0.62, 0.62, S.lightZ);
  add(G.tail, tail, 0, 0.8, S.tailZ);
  add(G.diffuser, dark, 0, 0.36, S.tailZ + 0.2);

  const wheels = [], fronts = [];
  for (const [x, z] of [[S.wheelX, S.wheelZ], [-S.wheelX, S.wheelZ], [S.wheelX, -S.wheelZ], [-S.wheelX, -S.wheelZ]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.39, z);
    root.add(pivot);
    const w = add(G.wheel, dark, 0, 0, 0, pivot);
    add(G.rim, cream, 0, 0, 0, w);
    wheels.push(w);
    if (z > 0) fronts.push(pivot);
  }

  let flames = [];
  if (!ghost) {
    const fm = new THREE.MeshBasicMaterial({ color: 0xffb03c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    flames = [0.45, -0.45].map((x) => { const f = new THREE.Mesh(G.flame, fm); f.position.set(x, 0.45, S.tailZ + 0.1); f.visible = false; root.add(f); return f; });
  }
  const m = { root, body, wheels, fronts, flames, tail, paint, hood: S.hood };
  if (!ghost && CAR_MODELS[id]) attachModel(m, id);
  return m;
}

// Modèle externe (GLB) : remplace la carrosserie procédurale dès qu'il est chargé ; en cas d'échec on garde l'actuel.
async function attachModel(m, id) {
  const spec = CAR_MODELS[id];
  const A = await import('./assets.js');
  const o = await A.instance(spec.url);
  if (!o) return;
  A.fitTo(o, { length: (CARS[id]?.hl || 2.2) * 2, rotY: spec.rotY || 0, lift: spec.lift || 0 });
  const glbWheels = [];
  o.traverse((n) => { if (/wheel|roue/i.test(n.name) && !glbWheels.some((w) => n.parent === w)) glbWheels.push(n); });
  m.body.visible = false;
  m.body = new THREE.Group(); m.root.add(m.body); m.body.add(o); // le roulis s'applique au nouveau modèle
  if (glbWheels.length && !spec.keepWheels) {
    for (const w of m.wheels) w.parent.visible = false;
    m.wheels.length = 0; m.fronts.length = 0;
    for (const w of glbWheels) {
      m.wheels.push(w);
      if (/f(ront)?[_\s.-]|front|avant|_f$/i.test(w.name)) { // roue avant : pivot pour le braquage
        const piv = new THREE.Group(); piv.position.copy(w.position); w.parent.add(piv); w.position.set(0, 0, 0); piv.add(w); m.fronts.push(piv);
      }
    }
  }
  if (m.root.userData.silhouette) o.traverse((n) => { if (n.isMesh) n.material = m.root.userData.silhouette; });
}

/** Met à jour l'animation visuelle (roues, roulis, feux, flammes). */
export function animateCar(m, c, vf, dt, time) {
  for (const w of m.wheels) w.rotation.x += (vf / 0.39) * dt;
  for (const f of m.fronts) f.rotation.y = c.steer * 0.42;
  const fx = Math.sin(c.h), fz = Math.cos(c.h);
  const vl = c.vx * -fz + c.vz * fx;
  const roll = Math.max(-0.09, Math.min(0.09, -vl * 0.012 - c.steer * Math.min(1, vf / 40) * 0.05));
  m.body.rotation.z += (roll - m.body.rotation.z) * Math.min(1, dt * 8);
  if (m.tail.emissiveIntensity !== undefined) m.tail.emissiveIntensity = c.braking ? 3 : 1.2;
  for (const f of m.flames) {
    f.visible = c.boosting;
    if (c.boosting) f.scale.set(1, 1, 0.75 + Math.sin(time * 60 + f.position.x * 9) * 0.25 + Math.random() * 0.2);
  }
}
