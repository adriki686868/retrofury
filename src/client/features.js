// Détails propres à certaines cartes, faits en code (pas de modèle à télécharger) :
// champs en rangs (lavande, vignes, rizières), geysers, coulées de lave, dunes, volcan.
import * as THREE from 'three';
import { queryTrack } from '../shared/track.js';

const FEATURES = {
  w_champs_de_lavande: ['lavande'], corniche: [], w_route_des_vins: ['vignes'], w_collines_de_toscane: ['vignes'],
  w_rizieres_en_terrasses: ['rizieres'], w_pics_de_guilin: ['rizieres'], w_contreforts_de_l_himalaya: [],
  w_geysers: ['geysers'], w_lagon_fumant: ['geysers'], w_terre_des_volcans: ['volcan', 'geysers'],
  w_champs_de_lave: ['lave', 'volcan'], w_volcan_de_feu: ['volcan', 'lave'],
  w_dunes_du_sinai: ['dunes'], l_traversee_du_desert: ['dunes'], pyramides: ['dunes'], pyramides_inv: ['dunes'],
  l_ruta_de_la_meseta: ['vignes'], l_grand_circuit_de_provence: ['lavande'],
};
export const hasFeatures = (id) => !!FEATURES[id]?.length;

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

export function addFeatures(root, T, quality) {
  const list = FEATURES[T.def.id];
  if (!list?.length) return null;
  const rand = rng(97), dense = quality !== 'low';
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, cx = 0, cz = 0;
  for (let i = 0; i < T.N; i++) { cx += T.px[i]; cz += T.pz[i]; minX = Math.min(minX, T.px[i]); maxX = Math.max(maxX, T.px[i]); minZ = Math.min(minZ, T.pz[i]); maxZ = Math.max(maxZ, T.pz[i]); }
  cx /= T.N; cz /= T.N;
  const lat = (x, z) => Math.abs(queryTrack(T, x, z).lat) - T.limit;
  // sur les îles (côte), le sol n'existe qu'à l'intérieur de la boucle du circuit
  const inside = (x, z) => { let c = false; for (let i = 0, j = T.N - 1; i < T.N; j = i++) { const xi = T.px[i], zi = T.pz[i], xj = T.px[j], zj = T.pz[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  const onLand = (x, z) => T.def.theme !== 'coast' || inside(x, z);
  const spot = (margin, pad = T.def.theme === 'coast' ? 0 : 40) => { for (let t = 0; t < 60; t++) { const x = minX - pad + rand() * (maxX - minX + 2 * pad), z = minZ - pad + rand() * (maxZ - minZ + 2 * pad); if (lat(x, z) > margin && onLand(x, z)) return [x, z]; } return null; };
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const inst = (geo, mat, pts, fn, shadow = false) => {
    if (!pts.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, pts.length);
    pts.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, i, col); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, col); });
    im.castShadow = shadow && quality !== 'low'; im.receiveShadow = true; root.add(im); return im;
  };
  const anim = [];

  // Champs en rangs parallèles, chaque champ orienté différemment, jamais sur la route
  const rows = (palette, h, w, gap, fields, ground) => {
    const pts = [], soil = [];
    for (let f = 0; f < fields; f++) {
      const c = spot(32); if (!c) continue;
      const a = rand() * Math.PI, ux = Math.cos(a), uz = Math.sin(a), size = 30 + rand() * 22, n = Math.floor(size / gap);
      soil.push([c[0], c[1], a, size]);
      for (let r = 0; r < n; r++) {
        const off = (r - n / 2) * gap;
        for (let s = -size / 2; s < size / 2; s += 3) {
          const x = c[0] - uz * off + ux * s, z = c[1] + ux * off + uz * s;
          if (lat(x, z) > 4 && onLand(x, z)) pts.push([x, z, a, f]);
        }
      }
    }
    if (ground) inst(new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshLambertMaterial({ flatShading: true }), soil.filter(([x, z, , s]) => lat(x, z) > s * 0.7), (o, [x, z, a, s], i, c) => { o.position.set(x, 0, z); o.rotation.y = a; o.scale.set(s * 0.62, 1, s * 0.62); c.setHex(ground); });
    const g = new THREE.SphereGeometry(1, 6, 4); g.scale(1.6, 1, 1); g.translate(0, 0.6, 0);
    inst(g, new THREE.MeshLambertMaterial({ flatShading: true }), pts, (o, [x, z, a, f], i, c) => {
      o.position.set(x, 0, z); o.rotation.y = -a; o.scale.set(w, h * (0.85 + ((i * 7) % 5) * 0.06), w * 0.7);
      c.setHex(palette[(i + f) % palette.length]);
    }, true);
  };

  for (const k of list) {
    if (k === 'lavande') rows([0x8b6fd6, 0x9a7ce0, 0x7d62c8, 0xa58ae6], 0.8, 0.9, 2.4, dense ? 14 : 7, 0x8a7a5a);
    if (k === 'vignes') rows([0x4f8a32, 0x5c9638, 0x467e2c], 1.3, 0.7, 2.6, dense ? 12 : 6, 0x9a7a52);
    if (k === 'rizieres') {
      // terrasses : bassins d'eau qui reflètent le ciel, bordés de riz vert vif
      const pools = []; for (let f = 0; f < (dense ? 26 : 12); f++) { const c = spot(26); if (c) pools.push(c); }
      inst(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2).translate(0, 0.05, 0), new THREE.MeshStandardMaterial({ color: 0x9fc7e0, roughness: 0.08, metalness: 0.3 }), pools, (o, [x, z], i, c) => { const s = 9 + ((i * 7) % 6) * 2; o.position.set(x, 0, z); o.rotation.y = i; o.scale.set(s * 1.4, 1, s); c.setHex(0xffffff); });
      rows([0x7cc23c, 0x8ad040, 0x6cb434], 0.6, 0.6, 1.8, dense ? 8 : 4, null);
    }
    if (k === 'dunes') {
      // la dune la plus large fait 1,8 × s de rayon : on la tient TOUJOURS à distance de la route
      // (avant : rayon jusqu'à 74 m pour 45 m de marge, une dune traversait la piste — vidéo d'Adrien 13/12)
      const pts = []; for (let f = 0; f < (dense ? 40 : 20); f++) { const s = 14 + ((f * 13) % 10) * 3, c = spot(s * 1.8 + 12, T.def.theme === 'coast' ? 0 : 160); if (c) pts.push([c[0], c[1], s]); }
      inst(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ flatShading: true }), pts, (o, [x, z, s], i, c) => {
        o.position.set(x, -1, z); o.rotation.y = i * 0.7; o.scale.set(s * 1.8, s * 0.32, s); c.setHex([0xe2bf7a, 0xd8b26a, 0xeac98a][i % 3]);
      }, true);
    }
    if (k === 'lave') {
      // coulées de lave refroidie (noire) avec fissures incandescentes
      const pts = []; for (let f = 0; f < (dense ? 30 : 15); f++) { const c = spot(25); if (c) pts.push(c); } // coulée : rayon jusqu’à 22 m
      inst(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2).translate(0, 0.04, 0), new THREE.MeshLambertMaterial({ flatShading: true }), pts, (o, [x, z], i, c) => { const s = 6 + ((i * 7) % 6) * 1.5; o.position.set(x, 0, z); o.rotation.y = i; o.scale.set(s * 1.6, 1, s); c.setHex(0x26232a); });
      const glow = new THREE.MeshBasicMaterial({ color: 0xff5a1a, toneMapped: false });
      inst(new THREE.BoxGeometry(1, 0.08, 0.25).translate(0, 0.07, 0), glow, pts.flatMap(([x, z], i) => [0, 1, 2].map((k2) => [x + Math.cos(i + k2 * 2) * 2.5, z + Math.sin(i + k2 * 2) * 2, i + k2])), (o, [x, z, a], i, c) => { o.position.set(x, 0, z); o.rotation.y = a; o.scale.set(3 + (i % 4), 1, 1); c.setHex(0xffffff); });
      const rocks = []; for (let f = 0; f < (dense ? 60 : 30); f++) { const c = spot(6); if (c) rocks.push(c); }
      inst(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), rocks, (o, [x, z], i, c) => { const s = 0.8 + (i % 5) * 0.4; o.position.set(x, s * 0.3, z); o.rotation.set(i, i * 2, 0); o.scale.set(s * 1.4, s * 0.8, s); c.setHex(0x2e2b30); }, true);
    }
    if (k === 'volcan') {
      const far = (() => { for (let t = 0; t < 80; t++) { const a = rand() * Math.PI * 2, r = Math.max(maxX - minX, maxZ - minZ) * 0.5 + 260 + rand() * 120, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (lat(x, z) > 180) return [x, z]; } return null; })();
      if (far) {
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(22, 150, 130, 9, 1, true).translate(0, 65, 0), new THREE.MeshLambertMaterial({ color: 0x3a3236, flatShading: true }));
        cone.position.set(far[0], -2, far[1]); root.add(cone);
        const crater = new THREE.Mesh(new THREE.CircleGeometry(22, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a20, toneMapped: false }));
        crater.position.set(far[0], 127, far[1]); root.add(crater);
        const smoke = new THREE.MeshLambertMaterial({ color: 0x5a5460, transparent: true, opacity: 0.55, depthWrite: false });
        for (let j = 0; j < 6; j++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(14 + j * 4, 1), smoke); p.position.set(far[0] + j * 6, 140 + j * 16, far[1] + j * 3); p.userData.puff = j; root.add(p); anim.push(p); }
      }
    }
    if (k === 'geysers') {
      const pts = []; for (let f = 0; f < (dense ? 7 : 4); f++) { const c = spot(18); if (c) pts.push(c); }
      inst(new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2).translate(0, 0.06, 0), new THREE.MeshStandardMaterial({ color: 0x6fd3e8, roughness: 0.1, metalness: 0.2, emissive: 0x1a6a80, emissiveIntensity: 0.4 }), pts, (o, [x, z], i, c) => { o.position.set(x, 0, z); o.scale.set(4.5, 1, 4.5); c.setHex(0xffffff); });
      const steam = new THREE.MeshLambertMaterial({ color: 0xf4f6fa, transparent: true, opacity: 0.5, depthWrite: false });
      for (const [x, z] of pts) for (let j = 0; j < 5; j++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + j * 0.9, 1), steam); p.position.set(x, 1.5 + j * 3, z); p.userData.puff = j; p.userData.base = [x, z]; root.add(p); anim.push(p); }
    }
  }
  // panaches qui montent et se dissipent en boucle
  return {
    update(t) {
      for (const p of anim) {
        const k = ((t * 0.25 + p.userData.puff / 5) % 1);
        if (p.userData.y0 === undefined) p.userData.y0 = p.position.y - (p.userData.base ? 1.5 + p.userData.puff * 3 : 0);
        if (p.userData.base) { p.position.y = p.userData.y0 + 1 + k * 18; p.scale.setScalar(0.6 + k * 1.4); p.position.x = p.userData.base[0] + k * 2; }
        else p.position.y += Math.sin(t + p.userData.puff) * 0.02;
      }
    },
  };
}
