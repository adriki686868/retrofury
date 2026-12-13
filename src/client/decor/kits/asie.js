// Kits d'Asie : allées de torii, lanternes (pierre au Japon, papier rouge en Chine), drapeaux de prière himalayens.
import * as THREE from 'three';
import { instanced, indicesIn, mat } from '../kit.js';

const L = (k, c, o = {}) => mat(k, () => new THREE.MeshLambertMaterial({ color: c, ...o }));

/** Tunnel de torii rouges enjambant la route (Fushimi Inari). o = { every } */
export function torii(ctx, z, o = {}) {
  const T = ctx.T, legs = [], beams = [], span = T.limit * 2 + 3;
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 14) / T.ds)))) { for (const sd of [-1, 1]) legs.push(ctx.side(i, sd, T.limit + 1.5)); beams.push([T.px[i], T.pz[i], T.heading[i]]); }
  instanced(ctx.root, new THREE.CylinderGeometry(0.32, 0.38, 7.4, 8).translate(0, 3.7, 0), L('toriiR', 0xe0401e, { emissive: 0x3a0a04 }), legs, (d, [x, zz]) => { d.position.set(x, 0, zz); });
  instanced(ctx.root, new THREE.CylinderGeometry(0.18, 0.18, 1, 4).translate(0, 0, 0), L('toriiN', 0x1a1418), legs, (d, [x, zz]) => { d.position.set(x, 0.4, zz); d.scale.set(2.4, 0.8, 2.4); }, { shadow: false });
  instanced(ctx.root, new THREE.BoxGeometry(span + 2.4, 0.55, 0.7).translate(0, 7.6, 0), L('toriiN', 0x1a1418), beams, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; });
  instanced(ctx.root, new THREE.BoxGeometry(span, 0.4, 0.45).translate(0, 6.4, 0), L('toriiR', 0xe0401e, { emissive: 0x3a0a04 }), beams, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h + Math.PI / 2; }, { shadow: false });
}

/** Lanternes le long de la route. o = { type: 'pierre' (tōrō japonais) | 'papier' (rouge sur mât), every } */
export function lanternes(ctx, z, o = {}) {
  const T = ctx.T, pts = [], type = o.type || 'papier';
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 16) / T.ds)))) for (const sd of [-1, 1]) { const [x, zz, h] = ctx.side(i, sd, T.limit + 2.6); if (ctx.clear(x, zz, 1)) pts.push([x, zz, h]); }
  const glow = L('lanterneG' + type, type === 'pierre' ? 0xffe0a0 : 0xff3a2a, { emissive: type === 'pierre' ? 0xffa040 : 0xd01a10 });
  if (type === 'pierre') {
    const stone = L('toroP', 0x9a948c, { flatShading: true });
    const g = (geo) => instanced(ctx.root, geo, stone, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { shadow: false });
    g(new THREE.CylinderGeometry(0.22, 0.3, 1.2, 6).translate(0, 0.6, 0)); g(new THREE.BoxGeometry(0.9, 0.18, 0.9).translate(0, 1.25, 0));
    g(new THREE.ConeGeometry(0.75, 0.45, 4).rotateY(Math.PI / 4).translate(0, 2.05, 0));
    instanced(ctx.root, new THREE.BoxGeometry(0.6, 0.55, 0.6).translate(0, 1.6, 0), glow, pts, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.rotation.y = h; }, { shadow: false });
  } else {
    instanced(ctx.root, new THREE.CylinderGeometry(0.07, 0.09, 4.2, 5).translate(0, 2.1, 0), L('matL', 0x3a2a2a), pts, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false });
    instanced(ctx.root, new THREE.SphereGeometry(0.55, 8, 6).scale(1, 1.25, 1).translate(0, 3.5, 0), glow, pts, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false });
    instanced(ctx.root, new THREE.CylinderGeometry(0.3, 0.3, 0.14, 8).translate(0, 4.25, 0), L('capL', 0x2a1a14), pts, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false });
  }
}

/** Cordes de drapeaux de prière (5 couleurs) entre deux mâts, loin du bord. */
export function drapeauxPriere(ctx, z, o = {}) {
  const T = ctx.T, poles = [], flags = [], C = [0x2f6fd6, 0xf2eee6, 0xe0402a, 0x3aa04a, 0xffd23f];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round((o.every || 40) / T.ds)))) for (const sd of [-1, 1]) {
    const [x1, z1] = ctx.side(i, sd, T.limit + 5), [x2, z2] = ctx.side(i, sd, T.limit + 22);
    if (!ctx.clear(x1, z1, 1) || !ctx.clear(x2, z2, 1)) continue;
    poles.push([x1, z1, 4.5], [x2, z2, 6.5]);
    for (let k = 1; k < 14; k++) { const t = k / 14, sag = Math.sin(t * Math.PI) * 1.2; flags.push([x1 + (x2 - x1) * t, 4.5 + 2 * t - sag - 0.35, z1 + (z2 - z1) * t, Math.atan2(x2 - x1, z2 - z1), k]); }
  }
  instanced(ctx.root, new THREE.CylinderGeometry(0.06, 0.08, 1, 4).translate(0, 0.5, 0), L('matD', 0x6a4a36), poles, (d, [x, zz, h]) => { d.position.set(x, 0, zz); d.scale.y = h; }, { shadow: false });
  instanced(ctx.root, new THREE.PlaneGeometry(0.7, 0.55), L('drapeauP', 0xffffff, { side: THREE.DoubleSide, emissive: 0x202020 }), flags, (d, [x, y, zz, h], i, c) => { d.position.set(x, y, zz); d.rotation.y = h + Math.PI / 2; c.setHex(C[i % 5]); }, { shadow: false });
}
