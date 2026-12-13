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

/** Position lointaine à l'angle a, repoussée vers l'extérieur tant qu'elle est à moins de `need` m de la piste
 *  (sur les grands circuits non circulaires, un massif pouvait toucher la route). */
function farAt(ctx, a, d, need) {
  const T = ctx.T, gap = (x, z) => { let m = Infinity; for (let i = 0; i < T.N; i += 3) m = Math.min(m, (T.px[i] - x) ** 2 + (T.pz[i] - z) ** 2); return Math.sqrt(m); };
  let [x, z] = ctx.at(a, d); for (let k = 0; k < 40 && gap(x, z) < need + T.limit + 30; k++) { d += 50; [x, z] = ctx.at(a, d); }
  return [x, z];
}

export const FAR = {
  /** Chaîne de montagnes en arc : { a: angle par rapport au soleil, span, d: distance au-delà du circuit, n, h, r, c, snow } */
  chaine(ctx, o) { // massifs aux flancs creusés et crêtes irrégulières (plus de cônes « pyramides »), neige en dégradé
    const n = o.n || 7, rock = new THREE.Color(o.c || 0x6a5a86), snow = new THREE.Color(0xf0e8f4), cc = new THREE.Color();
    const m = mat('chaineV', () => new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true }));
    for (let j = 0; j < n; j++) {
      const t = n === 1 ? 0.5 : j / (n - 1), a = ctx.a0 + (o.a || 0) + (t - 0.5) * (o.span || 1.2), h = (o.h || 160) * (0.65 + ((j * 37) % 10) / 25), r = (o.r || 140) * (0.8 + ((j * 13) % 10) / 30);
      const [x, z] = farAt(ctx, a, ctx.R + (o.d || 600) + ((j * 53) % 5) * 40, r * 1.45);
      const pts = []; for (let i = 0; i <= 9; i++) { const u = i / 9, rr = o.snow ? (1 - u) ** 1.1 * (1 + 0.3 * Math.sin(u * Math.PI)) : (1 - u ** 1.8) ** 0.9; pts.push(new THREE.Vector2(Math.max(0.02, rr * (1 + 0.12 * Math.sin(u * 9 + j))), u)); } // sans neige : collines arrondies (pas de « tentes » vertes)
      const g = new THREE.LatheGeometry(pts, 9), p = g.attributes.position, col = [];
      for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), y = p.getY(i), an = Math.atan2(pz, px), k = 1 + 0.28 * Math.sin(an * 2 + j) + 0.16 * Math.sin(an * 5 + j * 3);
        p.setX(i, px * k); p.setZ(i, pz * k * 0.8); p.setY(i, y * (1 + 0.12 * Math.sin(an * 3 + j)));
        const sn = o.snow ? THREE.MathUtils.smoothstep(y + 0.08 * Math.sin(an * 7 + j), 0.55, 0.66) : 0; cc.copy(rock).offsetHSL(0, 0, 0.05 * Math.sin(an * 4 + y * 6)).lerp(snow, sn); col.push(cc.r, cc.g, cc.b); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      const me = flat(new THREE.Mesh(g, m)); me.scale.set(r, h, r); me.position.set(x, -2, z); me.rotation.y = j * 1.7; ctx.root.add(me);
    }
  },
  /** Montagne de la Table : massif au sommet plat, falaises, nappe de nuage. { a, d, w, h } */
  table(ctx, o) {
    const w = o.w || 900, h = o.h || 220, [x, z] = farAt(ctx, ctx.a0 + (o.a || 0), ctx.R + (o.d || 600), w * 0.6);
    const g = new THREE.BoxGeometry(1, 1, 1, 8, 1, 2).translate(0, 0.5, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), xx = p.getX(i); const k = y > 0.5 ? 0.78 + 0.03 * Math.sin(xx * 20) : 1.25; p.setX(i, xx * (y > 0.5 ? 0.92 : 1.1)); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals();
    const m = flat(new THREE.Mesh(g, farMat(o.c || 0x8a7c84))); m.scale.set(w, h, w * 0.25); m.position.set(x, -2, z); m.rotation.y = -(ctx.a0 + (o.a || 0)) + Math.PI / 2; ctx.root.add(m);
    const nappe = flat(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), farMat(0xf4f0f6, { emissive: 0x4a4050, transparent: true, opacity: 0.85 }))); nappe.scale.set(w * 0.9, 14, w * 0.22); nappe.position.set(x, h + 2, z); nappe.rotation.y = m.rotation.y; ctx.root.add(nappe);
  },
  /** Volcan conique à cratère, lueur de lave au sommet, panache de fumée : { a, d, h, r, c } */
  volcan(ctx, o) {
    const h = o.h || 320, r = o.r || 420, [x, z] = farAt(ctx, ctx.a0 + (o.a || 0), ctx.R + (o.d || 700), r);
    // profil de stratovolcan : pentes concaves, épaulement, cratère creusé ; ravines verticales et flancs irréguliers
    const prof = (u) => u < 0.94 ? (1 - u) ** 1.9 * 0.92 + 0.08 : 0.08 + (u - 0.94) * 0.6;
    const pts = []; for (let i = 0; i <= 18; i++) { const u = i / 18 * 1.0; pts.push(new THREE.Vector2(prof(u), Math.min(u, 0.96) - (u > 0.97 ? 0.04 : 0))); }
    const g = new THREE.LatheGeometry(pts, 36).toNonIndexed(), p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), y = p.getY(i), a = Math.atan2(Z, X);
      const k = 1 + (0.07 * Math.sin(a * 11 + 1) + 0.04 * Math.sin(a * 23)) * Math.min(1, y * 6) * (1 - y) + 0.03 * Math.sin(a * 3 + 2); p.setX(i, X * k); p.setZ(i, Z * k); }
    const C = { pied: new THREE.Color(0x6a8c52), mi: new THREE.Color(0xa47260), haut: new THREE.Color(0x6a4a5a), cendre: new THREE.Color(0x2e2634), braise: new THREE.Color(0xc8401e) }, cc = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) { // une couleur par facette (style maison : aplats)
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, a = Math.atan2(p.getZ(i), p.getX(i)), n = (Math.sin(a * 5 + y * 12) + 1) / 2;
      if (y < 0.22) cc.copy(C.pied).lerp(C.mi, y / 0.22 * 0.6 + n * 0.15); else if (y < 0.62) cc.copy(C.mi).lerp(C.haut, (y - 0.22) / 0.4 + n * 0.1); else if (y < 0.93) cc.copy(C.haut).lerp(C.cendre, (y - 0.62) / 0.31); else cc.copy(C.braise);
      cc.offsetHSL(0, 0, (n - 0.5) * 0.03); for (let v = 0; v < 3; v++) col.push(cc.r, cc.g, cc.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = flat(new THREE.Mesh(g, mat('volcanV2', () => new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true, emissive: 0x2a1a24 })))); m.scale.set(r, h, r); m.position.set(x, -2, z); ctx.root.add(m);
    // coulées de lave : rubans lumineux qui suivent la pente depuis le cratère, en se rétrécissant
    const lavaM = farMat(0xff8a2a, { emissive: 0xff5a10, side: THREE.DoubleSide });
    for (const [a0, len, w] of [[-0.35, 0.58, 0.05], [0.2, 0.42, 0.04], [0.7, 0.62, 0.045]]) {
      const pos = [], idx = [], N = 14; let mx = 0, mz = 0; for (let i = 0; i < ctx.T.N; i++) { mx += ctx.T.px[i] / ctx.T.N; mz += ctx.T.pz[i] / ctx.T.N; } const face = Math.atan2(mz - z, mx - x); // coulées tournées vers la piste
      for (let j = 0; j <= N; j++) { const u = 0.94 - j / N * len, a = a0 + face + Math.sin(j * 0.9) * 0.05, kk = (aa0) => 1 + (0.07 * Math.sin(aa0 * 11 + 1) + 0.04 * Math.sin(aa0 * 23)) * Math.min(1, u * 6) * (1 - u) + 0.03 * Math.sin(aa0 * 3 + 2), rr = prof(u) * 1.07, ww = w * (1 - j / N * 0.6) * (0.8 + 0.4 * Math.sin(j * 1.7));
        for (const sd of [-1, 1]) { const aa = a + sd * ww / Math.max(0.1, rr), ka = Math.max(kk(aa), kk(a), kk(aa + 0.09), kk(aa - 0.09)); pos.push(x + Math.cos(aa) * rr * ka * r, -2 + u * h + 4, z + Math.sin(aa) * rr * ka * r); } }
      for (let j = 0; j < N; j++) idx.push(2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 1, 2 * j + 3, 2 * j + 2);
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(idx); lg.computeVertexNormals();
      ctx.root.add(flat(new THREE.Mesh(lg, lavaM)));
    }
    const glow = flat(new THREE.Mesh(new THREE.CircleGeometry(r * 0.075, 14).rotateX(-Math.PI / 2), farMat(0xffb040, { emissive: 0xff6a10 }))); glow.position.set(x, -2 + h * 0.93, z); ctx.root.add(glow);
    // panache : boules à facettes, ventre gris sombre et sommets éclairés par le couchant, qui s'élargissent et dérivent avec le vent
    const dark = farMat(0x8a7a8e, { transparent: true, opacity: 0.93, emissive: 0x3a2c3e }), lit = farMat(0xf0dce4, { transparent: true, opacity: 0.92, emissive: 0x6a4a5a }), warm = farMat(0xff9a5a, { transparent: true, opacity: 0.85, emissive: 0xc04a1a });
    for (let k = 0; k < 14; k++) { const t = k / 13, s = r * (0.08 + t * 0.16) * (0.85 + ((k * 37) % 10) / 25), drift = t * t * 0.55, side = ((k * 53) % 7 - 3) / 3 * 0.06 * (0.3 + t);
      const px = x + (drift + side) * r, py = -2 + h * 0.95 + t * r * 0.62, pz = z + side * r * 0.6;
      const b = flat(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), k < 2 ? warm : dark)); b.scale.set(s * 1.25, s * 0.9, s * 1.1); b.position.set(px, py, pz); b.rotation.set(k, k * 2, 0); ctx.root.add(b);
      if (k >= 2) { const c2 = flat(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), lit)); c2.scale.set(s * 0.95, s * 0.6, s * 0.85); c2.position.set(px - s * 0.15, py + s * 0.45, pz); ctx.root.add(c2); }
    }
  },
  /** Pyramide maya à degrés avec escalier central et temple au sommet : { a, d, h, c } */
  maya(ctx, o) {
    const a = ctx.a0 + (o.a || 0), h = o.h || 45, n = 9, base = h * 1.9, [x, z] = farAt(ctx, a, ctx.R + (o.d || 160), base * 0.8);
    const stone = farMat(o.c || 0xb8a888, { emissive: 0x1a1410 }), dark = farMat(0x8a7a60), roof = -a + Math.PI / 2;
    const grp = new THREE.Group(); grp.name = 'pyramideMaya'; grp.position.set(x, -1, z); grp.rotation.y = roof;
    for (let k = 0; k < n; k++) { const w = base * (1 - k / n * 0.72), b = flat(new THREE.Mesh(new THREE.BoxGeometry(w, h / n, w), k % 2 ? dark : stone)); b.position.y = (k + 0.5) * h / n; grp.add(b); }
    const st = flat(new THREE.Mesh(new THREE.BoxGeometry(base * 0.16, h * 1.08, base * 0.55), stone)); st.position.set(0, h * 0.5, base * 0.3); st.rotation.x = -0.82; grp.add(st);
    const tp = flat(new THREE.Mesh(new THREE.BoxGeometry(base * 0.22, h * 0.14, base * 0.2), stone)); tp.position.y = h + h * 0.07; grp.add(tp);
    const door = flat(new THREE.Mesh(new THREE.BoxGeometry(base * 0.06, h * 0.08, 0.5), farMat(0x1a1020, { emissive: 0xffb04a }))); door.position.set(0, h + h * 0.05, base * 0.1 + 0.3); grp.add(door);
    ctx.root.add(grp);
  },
  /** Pitons karstiques (Guilin) : colonnes arrondies, vertes en haut : { a, span, d, n, h, r } */
  karst(ctx, o) {
    const n = o.n || 12, g = new THREE.LatheGeometry([0, 0.15, 0.4, 0.7, 0.88, 1].map((u) => new THREE.Vector2(Math.max(0.02, Math.cos(u * Math.PI / 2) ** 0.35 * (1 - u * 0.25)), u)), 10);
    const p = g.attributes.position, col = [], rk = new THREE.Color(0x6a7a8a), vg = new THREE.Color(o.c || 0x3a7a5a);
    for (let i = 0; i < p.count; i++) { const c = rk.clone().lerp(vg, THREE.MathUtils.smoothstep(p.getY(i), 0.3, 0.75)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m0 = mat('karstV', () => new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true }));
    for (let j = 0; j < n; j++) { const t = j / Math.max(1, n - 1), a = ctx.a0 + (o.a || 0) + (t - 0.5) * (o.span || 3), [x, z] = farAt(ctx, a, ctx.R + (o.d || 380) + ((j * 37) % 5) * 70, (o.r || 45) * 1.3);
      const h = (o.h || 160) * (0.6 + ((j * 31) % 10) / 14), r = (o.r || 45) * (0.7 + ((j * 13) % 5) / 8), m = flat(new THREE.Mesh(g, m0)); m.scale.set(r, h, r * 0.9); m.position.set(x, -2, z); ctx.root.add(m); }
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
