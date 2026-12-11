// Modèle low-poly original de la « Solstice R » (sportive moderne), construit en code.
import * as THREE from 'three';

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

const BODY = [[-2.2, 0.32], [2.12, 0.32], [2.27, 0.52], [2.1, 0.72], [0.85, 0.9], [-1.55, 0.98], [-2.22, 0.94], [-2.3, 0.6]];
const CABIN = [[-1.35, 0.9], [0.8, 0.88], [0.02, 1.36], [-0.95, 1.4], [-1.6, 0.98]];

let shared = null;
function sharedGeo() {
  if (shared) return shared;
  const wheel = new THREE.CylinderGeometry(0.39, 0.39, 0.34, 12);
  wheel.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 6);
  rim.rotateZ(Math.PI / 2);
  const flame = new THREE.ConeGeometry(0.17, 1.1, 6);
  flame.rotateX(-Math.PI / 2); flame.translate(0, 0, -0.55);
  shared = {
    body: profileGeo(BODY, 1.94, 0.09),
    cabin: profileGeo(CABIN, 1.5, 0.07),
    wheel, rim, flame,
    skirt: new THREE.BoxGeometry(1.9, 0.18, 4.3),
    wing: new THREE.BoxGeometry(1.8, 0.07, 0.42),
    post: new THREE.BoxGeometry(0.08, 0.26, 0.12),
    light: new THREE.BoxGeometry(0.42, 0.1, 0.06),
    tail: new THREE.BoxGeometry(1.7, 0.12, 0.06),
    diffuser: new THREE.BoxGeometry(1.5, 0.16, 0.3),
    stripe: new THREE.BoxGeometry(0.34, 0.02, 1.6),
  };
  return shared;
}

export function createCarModel(color, { ghost = false } = {}) {
  const G = sharedGeo();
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
  add(G.stripe, cream, 0, 0.82, 1.3).rotation.x = -0.12;
  add(G.wing, paint, 0, 1.24, -1.95);
  add(G.post, dark, 0.6, 1.08, -1.95); add(G.post, dark, -0.6, 1.08, -1.95);
  add(G.light, head, 0.62, 0.62, 2.2); add(G.light, head, -0.62, 0.62, 2.2);
  add(G.tail, tail, 0, 0.8, -2.4);
  add(G.diffuser, dark, 0, 0.36, -2.2);

  const wheels = [], fronts = [];
  for (const [x, z] of [[0.86, 1.38], [-0.86, 1.38], [0.86, -1.38], [-0.86, -1.38]]) {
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
    flames = [0.45, -0.45].map((x) => { const f = new THREE.Mesh(G.flame, fm); f.position.set(x, 0.45, -2.3); f.visible = false; root.add(f); return f; });
  }
  return { root, body, wheels, fronts, flames, tail, paint };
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
