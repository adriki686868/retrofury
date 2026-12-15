// Voitures futuristes de l'étape spatiale (après le Tour du monde), construites en code, style néon maison.
// Lune et Mars : roues lumineuses. Saturne, Jupiter et Soleil : voitures qui volent au ras de la piste.
// Repère : avant vers +z, sol à y = 0, longueur ≈ 4,5 m. Dessins originaux (aucune forme reprise d'un film ou d'un jeu).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const shape = (pts) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); return s; };
// Profil latéral [longueur, hauteur] extrudé sur la largeur, avant vers +z
function prof(pts, width, bevel = 0.06) {
  const g = new THREE.ExtrudeGeometry(shape(pts), { depth: Math.max(0.01, width - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals();
  return g;
}
// Plan vu de dessus [x, z] extrudé en hauteur (ailes, coques plates)
function plan(pts, h, y0, bevel = 0.03) {
  const g = new THREE.ExtrudeGeometry(shape(pts.map(([x, z]) => [x, -z])), { depth: h, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); g.computeVertexNormals();
  return g;
}
// Liseré néon : tube fin le long d'une ligne brisée
function neon(points, color, r = 0.025, closed = false) {
  const path = new THREE.CurvePath();
  const P = closed ? [...points, points[0]] : points;
  for (let i = 0; i + 1 < P.length; i++) path.add(new THREE.LineCurve3(P[i], P[i + 1]));
  return new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(8, P.length * 6), r, 5, false), color);
}
// Contour d'un profil sur un flanc (x monde = côté)
const side = (pts, x, from = 0, to = pts.length) => pts.slice(from, to).map(([l, h]) => V(x, h, l));

function mats(body, glow, glow2) {
  const bright = (hex, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
  return {
    body: new THREE.MeshPhysicalMaterial({ color: body, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x07080d, metalness: 0.3, roughness: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0b1020, metalness: 0.2, roughness: 0.12, clearcoat: 0.6, envMapIntensity: 0.35, emissive: new THREE.Color(glow).multiplyScalar(0.12) }),
    glow: bright(glow), glow2: bright(glow2 || glow), soft: new THREE.MeshBasicMaterial({ color: new THREE.Color(glow).multiplyScalar(1.1), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  };
}

// Roue : pneu sombre + anneau lumineux sur la face extérieure + moyeu
function wheel(M, r, w, sideSign, ringK = 0.78) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 28, 1), M.dark); tire.rotation.z = Math.PI / 2; g.add(tire);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * ringK, r * 0.06, 6, 40), M.glow); ring.rotation.y = Math.PI / 2; ring.position.x = sideSign * (w / 2 + 0.005); g.add(ring);
  const tread = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, r * 0.035, 4, 48), M.glow2); tread.rotation.y = Math.PI / 2; tread.position.x = sideSign * (w * 0.18); g.add(tread);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.28, r * 0.28, w + 0.02, 6), M.body); hub.rotation.z = Math.PI / 2; g.add(hub);
  for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, r * 1.0, 0.05), M.glow2); sp.position.x = sideSign * (w / 2 + 0.01); sp.rotation.x = (k / 5) * Math.PI; g.add(sp); }
  g.userData.spin = true;
  return g;
}
// Patin de vol : nacelle + disque de lumière sous la caisse
function pod(M, r, len) {
  const g = new THREE.Group();
  const n = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), M.dark); n.rotation.x = Math.PI / 2; g.add(n);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, r * 0.16, 6, 24), M.glow); ring.rotation.x = Math.PI / 2; ring.position.y = -r * 0.5; g.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 2.4, 24), M.soft); disc.rotation.x = -Math.PI / 2; disc.position.y = -r * 0.9; g.add(disc);
  return g;
}

const DESIGNS = {
  // ---- Lune : à roues ----
  selene(M) { // coin bas, bulle de verre, 4 roues sorties
    const g = new THREE.Group();
    const B = [[-2.2, 0.36], [2.25, 0.36], [2.38, 0.5], [0.95, 0.76], [-1.75, 0.92], [-2.3, 0.86]];
    g.add(new THREE.Mesh(prof(B, 1.56), M.body));
    const bub = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.glass); bub.scale.set(0.62, 0.48, 1.15); bub.position.set(0, 0.78, -0.25); g.add(bub);
    for (const s of [-1, 1]) g.add(neon(side(B, s * 0.8), M.glow), neon([V(s * 0.8, 0.5, 1.2), V(s * 1.0, 0.5, 1.6), V(s * 1.0, 0.5, -1.5), V(s * 0.8, 0.55, -1.9)], M.glow2, 0.018));
    g.add(neon([V(-0.7, 0.55, 2.33), V(0.7, 0.55, 2.33)], M.glow, 0.035), neon([V(-0.75, 0.8, -2.3), V(0.75, 0.8, -2.3)], M.glow2, 0.035));
    for (const s of [-1, 1]) for (const z of [1.45, -1.45]) { const w = wheel(M, 0.42, 0.34, s); w.position.set(s * 1.0, 0.42, z); g.add(w); }
    return g;
  },
  orbiteur(M) { // rover de course à 6 roues, caisse segmentée
    const g = new THREE.Group();
    const segs = [[1.0, 2.5, 0.95], [-0.75, 0.85, 1.05], [-2.5, -0.9, 0.9]];
    for (const [a, b, h] of segs) {
      const P = [[a, 0.5], [b, 0.5], [b + 0.12, 0.72], [b - 0.2, h], [a + 0.15, h + 0.05], [a - 0.05, 0.72]];
      g.add(new THREE.Mesh(prof(P, 1.5), M.body));
      for (const s of [-1, 1]) g.add(neon(side(P, s * 0.77), M.glow, 0.02, true));
    }
    const cab = [[0.3, 1.0], [2.0, 0.98], [1.2, 1.42], [0.5, 1.45]];
    g.add(new THREE.Mesh(prof(cab, 1.2, 0.08), M.glass));
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 4.6), M.dark); spine.position.y = 0.48; g.add(spine);
    g.add(neon([V(0, 1.1, -2.4), V(0, 1.1, 0.2)], M.glow2, 0.03));
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 5), M.dark); ant.position.set(0.5, 1.5, -2.0); g.add(ant);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M.glow); tip.position.set(0.5, 1.95, -2.0); g.add(tip);
    for (const s of [-1, 1]) for (const z of [1.75, 0.05, -1.7]) { const w = wheel(M, 0.48, 0.36, s); w.position.set(s * 0.98, 0.48, z); g.add(w); }
    return g;
  },
  // ---- Mars : à roues ----
  rubis(M) { // tout-terrain haut, pneus ballons, arceaux lumineux
    const g = new THREE.Group();
    const B = [[-2.0, 0.75], [2.0, 0.75], [2.2, 1.0], [1.3, 1.25], [-1.6, 1.35], [-2.15, 1.15]];
    g.add(new THREE.Mesh(prof(B, 1.6, 0.08), M.body));
    const C = [[-1.1, 1.3], [0.9, 1.28], [0.3, 1.75], [-0.8, 1.78]];
    g.add(new THREE.Mesh(prof(C, 1.3, 0.06), M.glass));
    for (const s of [-1, 1]) g.add(neon(side(B, s * 0.81), M.glow), neon([V(s * 0.72, 1.3, 1.1), V(s * 0.6, 2.0, 0.2), V(s * 0.6, 2.0, -1.0), V(s * 0.72, 1.35, -1.8)], M.glow2, 0.035));
    g.add(neon([V(-0.6, 2.0, 0.2), V(0.6, 2.0, 0.2)], M.glow2, 0.035), neon([V(-0.6, 2.0, -1.0), V(0.6, 2.0, -1.0)], M.glow2, 0.035));
    for (const x of [-0.45, -0.15, 0.15, 0.45]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.08), M.glow); l.position.set(x, 2.05, 0.25); g.add(l); }
    const skid = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.6), M.dark); skid.position.set(0, 0.62, 2.0); skid.rotation.x = -0.4; g.add(skid);
    for (const s of [-1, 1]) for (const z of [1.35, -1.35]) { const w = wheel(M, 0.62, 0.52, s, 0.7); w.position.set(s * 1.05, 0.62, z); g.add(w); }
    return g;
  },
  fournaise(M) { // très basse, nez long, roues carénées en disques lumineux
    const g = new THREE.Group();
    const B = [[-2.3, 0.22], [2.4, 0.22], [2.55, 0.34], [1.2, 0.58], [-0.3, 0.88], [-1.9, 0.9], [-2.4, 0.7]];
    g.add(new THREE.Mesh(prof(B, 1.95, 0.08), M.body));
    const C = [[-1.3, 0.86], [0.6, 0.7], [-0.25, 1.12], [-0.95, 1.14]];
    g.add(new THREE.Mesh(prof(C, 1.1, 0.06), M.glass));
    for (const s of [-1, 1]) {
      g.add(neon(side(B, s * 0.985, 0, 5), M.glow));
      for (const z of [1.5, -1.45]) {
        const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 28), M.dark); cover.rotation.z = Math.PI / 2; cover.position.set(s * 1.0, 0.4, z); g.add(cover);
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.03, 6, 36), M.glow); r.rotation.y = Math.PI / 2; r.position.set(s * 1.035, 0.4, z); g.add(r);
        const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 24), M.glow2); r2.rotation.y = Math.PI / 2; r2.position.set(s * 1.035, 0.4, z); g.add(r2);
        const w = wheel(M, 0.4, 0.3, s); w.position.set(s * 0.82, 0.4, z); g.add(w);
      }
    }
    const fin = new THREE.Mesh(prof([[-2.4, 0.85], [-1.3, 0.9], [-2.2, 1.45], [-2.45, 1.45]], 0.06, 0.02), M.body); g.add(fin);
    g.add(neon([V(0, 1.45, -2.45), V(0, 1.45, -2.2), V(0, 0.92, -1.35)], M.glow2, 0.022));
    g.add(neon([V(-0.85, 0.3, 2.5), V(0.85, 0.3, 2.5)], M.glow, 0.035), neon([V(-0.9, 0.72, -2.42), V(0.9, 0.72, -2.42)], M.glow2, 0.04));
    return g;
  },
  // ---- Saturne : volantes ----
  halo(M) { // goutte d'eau ceinturée d'un anneau, 4 patins
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 18), M.body); body.scale.set(0.95, 0.42, 2.25); body.position.y = 0.72; g.add(body);
    const cab = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.glass); cab.scale.set(0.6, 0.42, 1.1); cab.position.set(0, 0.95, -0.1); g.add(cab);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 64), M.glow); ring.rotation.x = Math.PI / 2; ring.scale.set(1.25, 2.45, 1); ring.position.y = 0.68; g.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.02, 6, 64), M.glow2); ring2.rotation.x = Math.PI / 2; ring2.scale.set(1.38, 2.6, 1); ring2.position.y = 0.66; g.add(ring2);
    for (const a of [0.55, 2.6, 3.68, 5.73]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.4), M.dark); st.position.set(Math.sin(a) * 1.05, 0.68, Math.cos(a) * 2.2); st.rotation.y = a; g.add(st); }
    for (const s of [-1, 1]) for (const z of [1.3, -1.3]) { const p = pod(M, 0.2, 0.7); p.position.set(s * 0.75, 0.38, z); g.add(p); }
    const tail = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), M.glow2); tail.position.set(0, 0.72, -2.26); tail.rotation.y = Math.PI; g.add(tail);
    g.userData.hover = true; return g;
  },
  cassini(M) { // catamaran : deux coques + poste central
    const g = new THREE.Group();
    const H = [[-2.4, 0.35], [2.4, 0.4], [2.6, 0.55], [1.6, 0.72], [-2.2, 0.75], [-2.5, 0.6]];
    for (const s of [-1, 1]) {
      const hull = new THREE.Mesh(prof(H, 0.5, 0.08), M.body); hull.position.x = s * 0.85; g.add(hull);
      g.add(neon(side(H, s * 1.11), M.glow), neon(side(H, s * 0.59, 1, 5), M.glow2, 0.015));
      const p = pod(M, 0.18, 3.2); p.position.set(s * 0.85, 0.22, 0); g.add(p);
    }
    g.add(new THREE.Mesh(plan([[-1.0, 0.8], [1.0, 0.8], [1.0, -1.6], [-1.0, -1.6]], 0.08, 0.6), M.body));
    const pc = [[-1.4, 0.62], [1.5, 0.62], [1.8, 0.75], [0.6, 1.2], [-1.0, 1.25], [-1.6, 0.9]];
    g.add(new THREE.Mesh(prof(pc, 0.85, 0.1), M.body));
    g.add(new THREE.Mesh(prof([[-0.6, 1.15], [0.8, 1.05], [0.2, 1.42], [-0.4, 1.44]], 0.7, 0.06), M.glass));
    g.add(neon([V(-1.1, 0.72, -1.6), V(1.1, 0.72, -1.6)], M.glow2, 0.03), neon([V(-0.3, 0.6, 2.62), V(0.3, 0.6, 2.62)], M.glow, 0.03));
    g.add(neon([V(-0.95, 0.75, 0.8), V(0.95, 0.75, 0.8)], M.glow, 0.02));
    g.userData.hover = true; return g;
  },
  // ---- Jupiter : volantes ----
  orage(M) { // aile delta large, poste surélevé
    const g = new THREE.Group();
    const W = [[0, 2.6], [1.25, -1.5], [1.15, -2.05], [0, -1.7], [-1.15, -2.05], [-1.25, -1.5]];
    g.add(new THREE.Mesh(plan(W, 0.14, 0.45, 0.05), M.body));
    g.add(neon(W.map(([x, z]) => V(x * 1.03, 0.55, z * 1.01)), M.glow, 0.03, true));
    const C = [[-1.5, 0.6], [1.7, 0.62], [0.6, 1.15], [-0.9, 1.2]];
    g.add(new THREE.Mesh(prof(C, 0.95, 0.12), M.body));
    g.add(new THREE.Mesh(prof([[-0.6, 1.1], [0.9, 0.95], [0.2, 1.38], [-0.4, 1.38]], 0.75, 0.06), M.glass));
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(prof([[-2.0, 0.6], [-1.2, 0.6], [-1.8, 1.25], [-2.1, 1.25]], 0.05, 0.015), M.body); f.position.x = s * 0.9; f.rotation.z = s * 0.3; g.add(f);
      g.add(neon([V(s * 1.05, 0.6, 0.2), V(s * 0.3, 0.6, 2.0)], M.glow2, 0.018));
      const p = pod(M, 0.22, 0.4); p.position.set(s * 0.85, 0.3, -1.3); g.add(p);
    }
    const pf = pod(M, 0.2, 0.3); pf.position.set(0, 0.3, 1.5); g.add(pf);
    for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), M.glow2); t.position.set(s * 0.3, 0.62, -1.76); t.rotation.y = Math.PI; g.add(t); }
    g.userData.hover = true; return g;
  },
  io(M) { // flèche étroite, deux gros réacteurs arrière
    const g = new THREE.Group();
    const B = [[-1.9, 0.45], [2.6, 0.5], [2.7, 0.58], [1.0, 0.85], [-1.5, 1.0], [-2.0, 0.85]];
    g.add(new THREE.Mesh(prof(B, 1.15, 0.1), M.body));
    g.add(new THREE.Mesh(prof([[-1.0, 0.95], [0.9, 0.82], [0.0, 1.3], [-0.7, 1.32]], 0.85, 0.06), M.glass));
    for (const s of [-1, 1]) {
      g.add(neon(side(B, s * 0.59, 0, 5), M.glow));
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 1.7, 20), M.dark); t.rotation.x = Math.PI / 2; t.position.set(s * 0.92, 0.62, -1.3); g.add(t);
      const tr = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 6, 28), M.glow); tr.position.set(s * 0.92, 0.62, -2.16); g.add(tr);
      const tf = new THREE.Mesh(new THREE.CircleGeometry(0.27, 20), M.glow2); tf.position.set(s * 0.92, 0.62, -2.17); tf.rotation.y = Math.PI; g.add(tf);
      const tr2 = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.025, 6, 28), M.glow); tr2.position.set(s * 0.92, 0.62, -0.45); g.add(tr2);
      const wg = new THREE.Mesh(plan([[0, 0.4], [0.75, -0.4], [0.75, -0.9], [0, -0.6]].map(([x, z]) => [s * (0.55 + x), z]), 0.06, 0.55), M.body); g.add(wg);
      const p = pod(M, 0.16, 1.4); p.position.set(s * 0.4, 0.26, 1.0); g.add(p);
    }
    g.add(neon([V(-0.3, 0.55, 2.7), V(0, 0.58, 2.75), V(0.3, 0.55, 2.7)], M.glow2, 0.03));
    g.userData.hover = true; return g;
  },
  // ---- Soleil : voiture finale ----
  nova(M) { // carrosserie claire, cœur lumineux visible, ailerons en lame
    const g = new THREE.Group();
    const B = [[-2.3, 0.42], [2.5, 0.45], [2.65, 0.55], [1.1, 0.8], [-0.4, 1.02], [-2.0, 0.98], [-2.4, 0.75]];
    g.add(new THREE.Mesh(prof(B, 1.75, 0.12), M.body));
    g.add(new THREE.Mesh(prof([[-0.9, 0.98], [1.0, 0.78], [0.0, 1.32], [-0.6, 1.34]], 1.0, 0.06), M.glass));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), M.glow2); core.position.set(0, 0.98, -1.55); g.add(core);
    const coreR = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 36), M.glow); coreR.position.set(0, 0.98, -1.55); g.add(coreR);
    const coreR2 = coreR.clone(); coreR2.rotation.y = Math.PI / 2; g.add(coreR2);
    for (const s of [-1, 1]) {
      g.add(neon(side(B, s * 0.9, 0, 6), M.glow));
      const bl = new THREE.Mesh(prof([[-2.4, 0.9], [-1.2, 0.95], [-2.0, 1.6], [-2.5, 1.62]], 0.05, 0.015), M.body); bl.position.x = s * 0.75; bl.rotation.z = -s * 0.25; g.add(bl);
      g.add(neon([V(s * 0.8, 0.95, -1.25), V(s * 0.95, 1.6, -2.0), V(s * 0.95, 1.62, -2.5)], M.glow2, 0.02));
      for (const z of [1.4, -1.3]) { const p = pod(M, 0.2, 0.8); p.position.set(s * 0.72, 0.3, z); g.add(p); }
    }
    g.add(neon([V(-0.8, 0.5, 2.6), V(0.8, 0.5, 2.6)], M.glow, 0.04));
    g.userData.hover = true; return g;
  },
};

/** Fiches des voitures de l'espace : astre, roues ou vol, couleurs (caisse, liseré, liseré 2). */
export const SPACE_CARS = {
  selene: { name: 'Sélène R', astre: 'lune', hover: false, body: 0x1a1f2b, glow: 0xbfe8ff, glow2: 0x5aa8ff },
  orbiteur: { name: 'Orbiteur 6', astre: 'lune', hover: false, body: 0x232a36, glow: 0x7fd0ff, glow2: 0xffffff },
  rubis: { name: 'Rubis Dune', astre: 'mars', hover: false, body: 0x2a1712, glow: 0xff7a1f, glow2: 0xffc04a },
  fournaise: { name: 'Fournaise', astre: 'mars', hover: false, body: 0x1c1010, glow: 0xffb030, glow2: 0xff4a2a },
  halo: { name: 'Halo', astre: 'saturne', hover: true, body: 0x1b1a2c, glow: 0xffe08a, glow2: 0xc8a8ff },
  cassini: { name: 'Cassini', astre: 'saturne', hover: true, body: 0x151a2e, glow: 0xc59bff, glow2: 0xffe6a0 },
  orage: { name: 'Orage Pourpre', astre: 'jupiter', hover: true, body: 0x1d0f24, glow: 0xff3fb4, glow2: 0xff7a6a },
  io: { name: 'Io', astre: 'jupiter', hover: true, body: 0x221a10, glow: 0xffd23a, glow2: 0xff5a3c },
  nova: { name: 'Nova Absolue', astre: 'soleil', hover: true, body: 0xe8e2d6, glow: 0xffc860, glow2: 0xfff4d0 },
};

// Modèle « cuit » une fois par voiture : pièces fusionnées par matériau (≈ 6 appels de dessin au lieu de ~60),
// géométries partagées entre toutes les voitures du même modèle (jamais libérées : quelques centaines de ko).
const KEYS = ['body', 'dark', 'glass', 'glow', 'glow2', 'soft'];
const TEMPLATES = {};
function bake(id) {
  const M0 = Object.fromEntries(KEYS.map((k) => { const m = new THREE.MeshBasicMaterial(); m.userData.key = k; return [k, m]; }));
  const g = DESIGNS[id](M0); g.updateMatrixWorld(true);
  const wheels = []; g.traverse((o) => { if (o.userData.spin) wheels.push(o); });
  const inWheel = (o) => { for (let p = o.parent; p; p = p.parent) if (p.userData.spin) return p; return null; };
  const bucket = () => Object.fromEntries(KEYS.map((k) => [k, []]));
  const stat = bucket(), wb = wheels.map(() => bucket()), inv = new THREE.Matrix4(), mm = new THREE.Matrix4();
  g.traverse((o) => {
    if (!o.isMesh) return;
    const w = inWheel(o), geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (w) { inv.copy(w.matrixWorld).invert(); geo.applyMatrix4(mm.multiplyMatrices(inv, o.matrixWorld)); wb[wheels.indexOf(w)][o.material.userData.key].push(geo); }
    else { geo.applyMatrix4(o.matrixWorld); stat[o.material.userData.key].push(geo); }
    o.geometry.dispose();
  });
  const merge = (b) => KEYS.filter((k) => b[k].length).map((k) => { const m = mergeGeometries(b[k]); m.userData.shared = true; return { key: k, geo: m }; });
  return { hover: !!g.userData.hover, parts: merge(stat), wheels: wheels.map((w, i) => ({ pos: w.position.clone(), parts: merge(wb[i]) })) };
}

/** Construit le modèle d'une voiture de l'espace (couleurs : body, glow, glow2 pour personnaliser). */
export function buildSpaceCar(id, colors = {}) {
  const C = { ...SPACE_CARS[id], ...colors };
  const T = (TEMPLATES[id] ||= bake(id));
  const M = mats(C.body, C.glow, C.glow2);
  const mesh = ({ key, geo }) => { const o = new THREE.Mesh(geo, M[key]); if (key === 'body' || key === 'dark') { o.castShadow = true; o.receiveShadow = true; } return o; };
  const g = new THREE.Group(); g.name = 'space_' + id;
  for (const p of T.parts) g.add(mesh(p));
  for (const w of T.wheels) { const wg = new THREE.Group(); wg.position.copy(w.pos); wg.userData.spin = true; for (const p of w.parts) wg.add(mesh(p)); g.add(wg); }
  g.userData.hover = !!C.hover;
  return g;
}
