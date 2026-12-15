// Contrôle des bugs visuels d'un circuit (outil de test, page #debug) : objets dont la partie basse (moins de
// 3 m de haut) empiète sur la route, objets qui flottent au-dessus du sol. Résultat groupé par type d'objet.
import * as THREE from 'three';
import { queryTrack } from '../../shared/track.js';

const m = new THREE.Matrix4(), w = new THREE.Matrix4(), v = new THREE.Vector3();
const SAMPLES = new WeakMap();
function samples(geo) { // jusqu'à 240 sommets répartis, en coordonnées locales
  if (SAMPLES.has(geo)) return SAMPLES.get(geo);
  const a = geo.attributes.position, n = a.count, k = Math.max(1, Math.floor(n / 240)), out = [];
  for (let i = 0; i < n; i += k) out.push(new THREE.Vector3(a.getX(i), a.getY(i), a.getZ(i)));
  SAMPLES.set(geo, out); return out;
}
export function checkDecor(root, T, heightAt = () => 0, { margin = 0.4, keepOut = 4 } = {}) {
  const groups = new Map();
  const add = (kind, name, info) => { const k = kind + ' · ' + name; if (!groups.has(k)) groups.set(k, { kind, name, n: 0, at: [] }); const g = groups.get(k); g.n++; if (g.at.length < 6) g.at.push(info); };
  root.updateMatrixWorld(true);
  const test = (mw, geo, name, ground, nearOk) => {
    if (mw.elements[0] === 0 && mw.elements[5] === 0 && mw.elements[10] === 0) return;
    let minY = Infinity, maxY = -Infinity, hit = null, verge = null, near = null, hint = -1, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const s of samples(geo)) {
      v.copy(s).applyMatrix4(mw); const y = v.y - heightAt(v.x, v.z); minY = Math.min(minY, y); maxY = Math.max(maxY, y); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z);
      if (hit || y > 3) continue;
      const q = queryTrack(T, v.x, v.z, hint), l = Math.abs(q.lat); hint = q.idx;
      const info = { at: +(q.idx / T.N).toFixed(3), lat: +l.toFixed(1), x: Math.round(v.x), z: Math.round(v.z) };
      if (l < T.half + 0.8) hit = info; else if (!verge && l < T.limit - margin) verge = info; else if (!near && l < T.limit + keepOut) near = info;
    }
    // sur la chaussée : tout objet qui dépasse du sol ; sur le bas-côté (entre la route et la barrière) : objets de plus de 1,5 m
    if (hit && maxY > 0.35) add('sur la route', name, hit);
    else if (verge && maxY > 1.5) add('bas-côté', name, verge);
    // bâtiment (plus de 5 m de haut, plus de 3,5 m de large) collé à la barrière : Adrien veut une marge (13/12)
    else if (near && !nearOk && maxY > 5 && maxY - minY > 4 && Math.max(x1 - x0, z1 - z0) > 3.5) add('bâtiment trop près', name, near);
    v.setFromMatrixPosition(mw);
    if (ground && minY > 0.8 && minY < 5) { const q = queryTrack(T, v.x, v.z); if (Math.abs(q.lat) > T.limit + 1) add('flotte', name, { at: +(q.idx / T.N).toFixed(3), dy: +minY.toFixed(1), x: Math.round(v.x), z: Math.round(v.z) }); }
  };
  root.traverse((o) => {
    if (o.userData.lodLow) return; // version lointaine d'un bloc déjà contrôlé (mêmes positions)
    if (o.userData.groundStep || o.userData.skirt) return; // le sol lui-même (sert de référence)
    if (o.userData.flat || o.userData.onRoad || o.isPoints || o.isSprite || !o.geometry?.attributes?.position) return;
    if (o.material?.transparent && o.material.depthWrite === false && o.geometry.type === 'PlaneGeometry') return; // particules (pluie, feuilles)
    const c = o.material?.color ? '#' + o.material.color.getHexString() : '';
    const name = (o.userData.decor ? 'décor ' : o.userData.propChunk ? 'modèle ' + (o.userData.propUrl || '').split('/').pop() + ' ' : '') + o.geometry.type + ' ' + c + ' (' + o.geometry.attributes.position.count + ' sommets)';
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); w.multiplyMatrices(o.matrixWorld, m); test(w, o.geometry, name, o.userData.propChunk || o.userData.ground, o.userData.nearOk || /arbre|palm|tree|cocot|banan|bush|rock|roch|sapin|chene|hetre|bouleau|cypres|pin|euca|saguaro|josue|baobab|olivier/i.test(o.userData.propUrl || '')); } }
    else if (o.isMesh && o.geometry.attributes.position.count < 20000) test(o.matrixWorld, o.geometry, name, o.userData.ground, o.userData.nearOk);
  });
  return [...groups.values()].sort((a, b) => b.n - a.n);
}
