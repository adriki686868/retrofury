// Kits Océanie / Islande / USA : panaches de vapeur (geysers, lagon), orgues de basalte, termitières rouges, champs de lave.
import * as THREE from 'three';
import { instanced, indicesIn, mat } from '../kit.js';

const L = (k, c, o = {}) => mat(k, () => new THREE.MeshLambertMaterial({ color: c, ...o }));
const ground = (ims) => { ims.forEach((im) => { im.userData.ground = true; }); return ims; };
function spots(ctx, z, every, lat, spread, r) {
  const T = ctx.T, out = [];
  for (const i of indicesIn(T, z.from, z.to, Math.max(1, Math.round(every / T.ds)))) for (const sd of [-1, 1]) {
    const [x, zz, h] = ctx.side(i, sd, T.limit + lat + ctx.rand() * spread); if (ctx.clear(x, zz, r)) out.push([x, zz, h, ctx.rand()]);
  }
  return out;
}

/** Panaches de vapeur blanche (geysers, sources chaudes, lagon), avec vasque bleue au sol. */
export function vapeur(ctx, z, o = {}) {
  const pts = spots(ctx, z, o.every || 50, 14, 20, 5), puffs = [];
  for (const [x, zz, , k] of pts) for (let j = 0; j < 7; j++) { const s2 = 0.7 + j * j * 0.12 + k * 0.6, drift = j * j * 0.18; puffs.push([x + drift + Math.sin(j * 2.1 + k * 6) * 0.4 * j, 1 + j * 2.6 * (0.9 + k * 0.5), zz + Math.cos(j * 1.7) * 0.4 * j, s2]); }
  instanced(ctx.root, new THREE.IcosahedronGeometry(1, 0), L('vapeur', 0xffffff, { transparent: true, opacity: 0.5, emissive: 0x8a8090, depthWrite: false, flatShading: true }), puffs, (d, [x, y, zz, s]) => { d.position.set(x, y, zz); d.scale.set(s * 1.2, s * 0.85, s * 1.1); d.rotation.set(s, s * 2, 0); }, { shadow: false });
  ground(instanced(ctx.root, new THREE.CylinderGeometry(3, 3.4, 0.25, 10).translate(0, 0.12, 0), L('vasque', 0x4ac8e0, { emissive: 0x0a3a48 }), pts, (d, [x, zz]) => { d.position.set(x, 0, zz); }, { shadow: false }));
}

/** Orgues de basalte : grappes de colonnes hexagonales sombres. */
export function basalte(ctx, z, o = {}) {
  const cols = [];
  for (const [x, zz, h, k] of spots(ctx, z, o.every || 45, 10, 12, 6)) for (let j = 0; j < 9; j++) { const a = j * 2.4, r = j ? 1.1 + (j % 3) * 0.9 : 0; cols.push([x + Math.cos(a) * r, zz + Math.sin(a) * r, 2 + ((j * 7 + k * 10) % 6) * 1.1]); }
  ground(instanced(ctx.root, new THREE.CylinderGeometry(0.62, 0.62, 1, 6).translate(0, 0.5, 0), L('basalte', 0x3a3844, { flatShading: true }), cols, (d, [x, zz, hh], i, c) => { d.position.set(x, 0, zz); d.scale.y = hh * 0.75; c.setHex(i % 3 ? 0x3e3c48 : 0x4e4c58); }, { shadow: false }));
}

/** Termitières rouges de l'outback. */
export function termitieres(ctx, z, o = {}) {
  ground(instanced(ctx.root, new THREE.ConeGeometry(0.9, 1, 6).translate(0, 0.5, 0), L('termite', 0xb8542a, { flatShading: true }), spots(ctx, z, o.every || 22, 6, 20, 2), (d, [x, zz, , k]) => { d.position.set(x, 0, zz); d.scale.set(1 + k * 0.5, 2 + k * 2.5, 1 + k * 0.4); d.rotation.y = k * 6; }, { shadow: false }));
}

/** Champ de lave : blocs noirs couverts de mousse vert pâle. */
export function champLave(ctx, z, o = {}) {
  const pts = []; for (const [x, zz] of spots(ctx, z, o.every || 14, 6, 30, 2.5)) pts.push([x, zz, ctx.rand()]);
  ground(instanced(ctx.root, new THREE.DodecahedronGeometry(1, 0).translate(0, 0.3, 0), L('lave', 0xffffff, { flatShading: true }), pts, (d, [x, zz, k], i, c) => { d.position.set(x, 0, zz); d.scale.set(1.2 + k * 1.5, 0.6 + k * 0.9, 1 + k); d.rotation.set(k, k * 5, 0); c.setHex(i % 3 ? 0x2a2a30 : 0x8aa070); }, { shadow: false }));
}
