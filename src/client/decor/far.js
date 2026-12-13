// Fonds lointains paramétrables : silhouettes simples, sans brouillard, posées au-delà du décor (2 à 6 objets).
// Teintes déjà « bleuies » par la distance pour rester dans la DA (coucher de soleil néon).
import * as THREE from 'three';
import { mat, canvasTex } from './kit.js';

const flat = (m) => { m.userData.flat = true; m.castShadow = false; m.receiveShadow = false; return m; };
const farMat = (c, o = {}) => mat('far' + c.toString(16) + JSON.stringify(o), () => new THREE.MeshLambertMaterial({ color: c, fog: false, flatShading: true, ...o }));

/** Bosse arrondie et irrégulière (mornes, collines de forêt). */
function moundGeo(seed = 1, seg = 18) {
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(t * Math.PI / 2) ** 0.8), Math.sin(t * Math.PI / 2))); }
  const g = new THREE.LatheGeometry(pts, seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), n = 1 + 0.1 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 7 + seed * 2); p.setX(i, x * n); p.setZ(i, z * n); }
  g.computeVertexNormals(); return g;
}

export const FAR = {
  /** Chaîne de montagnes en arc : { a: angle par rapport au soleil, span, d: distance au-delà du circuit, n, h, r, c, snow } */
  chaine(ctx, o) {
    const n = o.n || 7, g = new THREE.ConeGeometry(1, 1, o.seg || 6).translate(0, 0.5, 0), gs = new THREE.ConeGeometry(1, 1, o.seg || 6).translate(0, 0.5, 0);
    for (let j = 0; j < n; j++) {
      const t = n === 1 ? 0.5 : j / (n - 1), a = ctx.a0 + (o.a || 0) + (t - 0.5) * (o.span || 1.2), h = (o.h || 160) * (0.65 + ((j * 37) % 10) / 25), r = (o.r || 140) * (0.8 + ((j * 13) % 10) / 30);
      const [x, z] = ctx.at(a, ctx.R + (o.d || 600) + ((j * 53) % 5) * 40);
      const m = flat(new THREE.Mesh(g, farMat(o.c || 0x6a5a86))); m.scale.set(r, h, r * 0.9); m.position.set(x, -2, z); m.rotation.y = j; ctx.root.add(m);
      if (o.snow) { const s = flat(new THREE.Mesh(gs, farMat(0xf0e8f4, { emissive: 0x3a2a40 }))); s.scale.set(r * 0.36, h * 0.36, r * 0.33); s.position.set(x, -2 + h * 0.64, z); s.rotation.y = j; ctx.root.add(s); }
    }
  },
  /** Collines de forêt (canopée lointaine) : { a, span, d, n, h, r, c } */
  canopee(ctx, o) {
    const n = o.n || 9;
    for (let j = 0; j < n; j++) {
      const t = j / Math.max(1, n - 1), a = ctx.a0 + (o.a || 0) + (t - 0.5) * (o.span || 2.4);
      const [x, z] = ctx.at(a, ctx.R + (o.d || 420) + ((j * 41) % 4) * 60);
      const m = flat(new THREE.Mesh(moundGeo(j), farMat(o.c || 0x2f5a46))); const h = (o.h || 60) * (0.7 + ((j * 29) % 10) / 20);
      m.scale.set((o.r || 160) * (0.8 + (j % 3) * 0.2), h, (o.r || 160) * 0.8); m.position.set(x, -2, z); ctx.root.add(m);
    }
  },
  /** Grand fleuve qui passe derrière le décor : { a, d, w: largeur, len, c } */
  fleuve(ctx, o) {
    const a = ctx.a0 + (o.a || 0), [x, z] = ctx.at(a, ctx.R + (o.d || 200) + (o.w || 260) / 2);
    const m = flat(new THREE.Mesh(new THREE.PlaneGeometry(o.len || 4000, o.w || 260).rotateX(-Math.PI / 2), mat('fleuve' + (o.c || 0), () => new THREE.MeshStandardMaterial({ color: o.c || 0x6a6a5a, roughness: 0.15, metalness: 0.3 }))));
    m.position.set(x, 0.05, z); m.rotation.y = -a + Math.PI / 2; ctx.root.add(m);
    // rive d'en face : canopée basse
    FAR.canopee(ctx, { a: o.a || 0, span: 1.4, d: (o.d || 200) + (o.w || 260) + 60, n: 7, h: 40, r: 170, c: 0x2a4e3c });
  },
  /**
   * Arc de chutes d'eau (Iguaçu, Niagara) : falaise de roche rouge en deux paliers, une douzaine de chutes
   * séparées par des avancées de forêt, brume au pied, forêt sur le rebord. { a, d, w, h }
   */
  chutes(ctx, o) {
    const a = ctx.a0 + (o.a || 0), d = ctx.R + (o.d || 260), span = (o.w || 600) / d, h = o.h || 70;
    const tex = canvasTex('chute1', 128, 256, (g, W, H) => {
      const gx = g.createLinearGradient(0, 0, W, 0); gx.addColorStop(0, 'rgba(255,255,255,0)'); gx.addColorStop(0.15, 'rgba(240,248,255,0.96)'); gx.addColorStop(0.85, 'rgba(240,248,255,0.96)'); gx.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gx; g.fillRect(0, 0, W, H);
      for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? 'rgba(160,205,240,0.45)' : 'rgba(255,255,255,0.7)'; g.fillRect(12 + k * 12, 0, 3, H); }
      const gy = g.createLinearGradient(0, H * 0.7, 0, H); gy.addColorStop(0, 'rgba(255,255,255,0)'); gy.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gy; g.fillRect(0, H * 0.7, W, H * 0.3);
    });
    const water = mat('eauChute1', () => new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, side: THREE.DoubleSide, depthWrite: false }));
    const rock = farMat(0x7a4a3e, { emissive: 0x2a1410 }), dummy = new THREE.Object3D();
    const tiers = [[d + 40, h], [d, h * 0.48]]; // palier haut (au fond) puis palier bas (devant)
    tiers.forEach(([rr, th], ti) => {
      // falaise : blocs de roche en arc
      const nb = 24; for (let j = 0; j < nb; j++) { const aa = a + (j / (nb - 1) - 0.5) * span, [x, z] = [ctx.cx + Math.cos(aa) * (rr + 8), ctx.cz + Math.sin(aa) * (rr + 8)];
        const b = flat(new THREE.Mesh(new THREE.BoxGeometry(span * rr / nb + 6, th + (ti ? 0 : h * 0.48), 14), rock)); b.position.set(x, (th + (ti ? 0 : h * 0.48)) / 2 - 2, z); b.rotation.y = -aa + Math.PI / 2; ctx.root.add(b); }
      // chutes : largeurs et écarts variés
      const nf = 12; for (let j = 0; j < nf; j++) { if ((j * 7 + ti) % 5 === 2) continue;
        const aa = a + ((j + 0.5) / nf - 0.5) * span + Math.sin(j * 3.1) * 0.01, [x, z] = [ctx.cx + Math.cos(aa) * rr, ctx.cz + Math.sin(aa) * rr];
        const w = (span * rr / nf) * (0.55 + ((j * 13) % 5) / 10), top = th + (ti ? 0 : h * 0.48) - 2;
        const f = flat(new THREE.Mesh(new THREE.PlaneGeometry(w, top + 2), water)); f.position.set(x, top / 2 - 1, z); f.rotation.y = -aa - Math.PI / 2; ctx.root.add(f); }
      // avancées de forêt sur le rebord
      FAR.canopee(ctx, { a: o.a || 0, span: span * 1.05, d: rr - ctx.R + 22, n: 22, h: th + (ti ? 0 : h * 0.48) + 26, r: span * rr / 22, c: ti ? 0x3a7a4a : 0x2f6a44 });
    });
    const mist = mat('brume', () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false, fog: false }));
    for (let j = 0; j < 8; j++) { const [x, z] = ctx.at(a + (j / 7 - 0.5) * span * 0.9, d - 20); const s = flat(new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mist)); s.scale.set(span * d / 9, 14 + (j % 3) * 6, 30); s.position.set(x, 3, z); s.rotation.y = -(a + (j / 7 - 0.5) * span * 0.9) + Math.PI / 2; ctx.root.add(s); }
  },
};
