// Ère dimensionnelle (Adrien 15/12) : bonus d'antimatière (cristaux violets) et failles (anneaux de téléportation).
// Tout suit la vrille de la piste (roll.js). Instancié : 3 appels de dessin pour les bonus, 2 par faille.
import * as THREE from 'three';
import { pointAt } from '../shared/track.js';
import { rollFrame, rollObject, rollWorld } from './roll.js';

const VIOLET = new THREE.Color(0xb44bff).multiplyScalar(2.2), GOLD = new THREE.Color(0xffc45a).multiplyScalar(2.4);
const CYAN = new THREE.Color(0x45f0ff).multiplyScalar(2.4), ORANGE = new THREE.Color(0xff7a2a).multiplyScalar(2.6);

export function buildDimFx(scene, T, antis) {
  const group = new THREE.Group(); scene.add(group);
  const F = { c: new THREE.Vector3(), q: new THREE.Quaternion(), r: 0 }, o = new THREE.Object3D();
  // Bonus d'antimatière : octaèdre violet qui tourne dans un anneau doré
  const n = Math.max(1, antis.length);
  const core = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1.05, 0), new THREE.MeshBasicMaterial({ color: VIOLET, toneMapped: false }), n);
  const ring = new THREE.InstancedMesh(new THREE.TorusGeometry(1.35, 0.07, 6, 28), new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false }), n);
  const halo = new THREE.InstancedMesh(new THREE.SphereGeometry(1.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0x7a2aff, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending }), n);
  for (const m of [core, ring, halo]) { m.count = antis.length; m.frustumCulled = false; group.add(m); }
  const items = antis.map((p, i) => ({ x: p.x, z: p.z, s: 0, ph: i * 1.3, vis: true, at: -9 }));
  // distance le long de la piste (pour la vrille) : recherchée une fois
  items.forEach((it) => { let best = 0, bd = Infinity; for (let i = 0; i < T.N; i++) { const d = (T.px[i] - it.x) ** 2 + (T.pz[i] - it.z) ** 2; if (d < bd) { bd = d; best = i; } } it.s = best * T.ds; });
  // Failles : deux anneaux debout (entrée cyan, sortie violette ; entrée orange quand la sortie tombe juste avant un virage)
  const gates = [];
  for (const p of T.portals || []) {
    let bend = 0; for (let k = 0; k < Math.round(60 / T.ds); k++) bend = Math.max(bend, Math.abs(T.curv[(p.b + k) % T.N]));
    const risky = bend > 0.012;
    for (const [idx, col, out] of [[p.a, risky ? ORANGE : CYAN, false], [p.b, VIOLET, true]]) {
      const g = new THREE.Group();
      const torus = new THREE.Mesh(new THREE.TorusGeometry(p.r + 0.4, 0.28, 10, 48), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
      const film = new THREE.Mesh(new THREE.CircleGeometry(p.r + 0.2, 40), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uT: { value: 0 }, uC: { value: col.clone().multiplyScalar(0.14) } },
        vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec2 vU; uniform float uT; uniform vec3 uC;
          void main(){ float r = length(vU), a = atan(vU.y, vU.x);
            float sw = 0.5 + 0.5 * sin(a * 3.0 + r * 2.2 - uT * ${out ? '-' : ''}4.0);
            gl_FragColor = vec4(uC * (0.35 + 0.9 * sw) * smoothstep(${(p.r + 0.2).toFixed(2)}, 0.0, r * 0.95), 1.0); }`,
      }));
      g.add(torus, film);
      const P = pointAt(T, idx * T.ds, p.lat);
      g.position.set(P.x, (T.py[idx] || 0) + p.r + 0.3, P.z); g.rotation.y = T.heading[idx];
      if (rollFrame(T, idx * T.ds, F)) rollObject(g, F);
      group.add(g); gates.push({ g, film });
    }
  }
  // Pulsar : bandes du faisceau sur la chaussée, qui s'allument à chaque battement (temps de course, comme la physique)
  let beam = null;
  if (T.def.beam && T.def.pulse) {
    const pos = [], idx = [], h = T.half - 0.6;
    for (const [f0, f1] of T.def.beam) {
      const a = Math.round(f0 * T.N), b = Math.round(f1 * T.N), base = pos.length / 3;
      for (let i = a; i <= b; i++) { const j = (i + T.N) % T.N, y = (T.py[j] || 0) + 0.09; pos.push(T.px[j] - T.rx[j] * h, y, T.pz[j] - T.rz[j] * h, T.px[j] + T.rx[j] * h, y, T.pz[j] + T.rz[j] * h); }
      for (let k = 0; k < b - a; k++) { const q = base + k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9ad0ff).multiplyScalar(2.2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
    beam.frustumCulled = false;
    const bg = new THREE.Group(); bg.add(beam); if (T.roll) rollWorld(bg, T); group.add(bg);
  }
  return {
    setVisible(i, v, time) { const it = items[i]; if (it && it.vis !== v) { it.vis = v; it.at = time; } },
    update(time, raceT = null) {
      if (beam) { const P = T.def.pulse, ph = raceT == null || raceT < 0 ? 9 : raceT % P; beam.material.opacity = ph < 0.5 ? 0.85 : Math.max(0.06, 0.6 * Math.exp(-(ph - 0.5) * 3)) * (ph > P - 0.6 ? 2.2 : 1); }
      items.forEach((it, i) => {
        const age = time - it.at;
        let k = it.vis ? (age < 0.4 ? Math.min(1, age / 0.4) : 1) : (age < 0.2 ? 1 + age * 3 : 0);
        o.position.set(it.x, 1.7 + Math.sin(time * 2.4 + it.ph) * 0.25, it.z); o.quaternion.identity(); o.scale.setScalar(Math.max(0, k));
        if (rollFrame(T, it.s, F)) rollObject(o, F);
        const base = o.quaternion.clone();
        o.rotateY(time * 2 + it.ph); o.updateMatrix(); core.setMatrixAt(i, o.matrix);
        o.quaternion.copy(base); o.rotateY(-time * 1.2); o.rotateX(Math.PI / 2 + Math.sin(time + it.ph) * 0.4); o.updateMatrix(); ring.setMatrixAt(i, o.matrix);
        o.quaternion.copy(base); o.scale.setScalar(Math.max(0, k) * (1 + Math.sin(time * 4 + it.ph) * 0.08)); o.updateMatrix(); halo.setMatrixAt(i, o.matrix);
      });
      core.instanceMatrix.needsUpdate = ring.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true;
      for (const g of gates) { g.film.material.uniforms.uT.value = time; g.g.children[0].rotation.z = time * 0.6; }
    },
    dispose() { scene.remove(group); group.traverse((x) => { x.geometry?.dispose(); x.material?.dispose(); }); },
  };
}
