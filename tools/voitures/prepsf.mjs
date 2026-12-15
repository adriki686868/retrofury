// Prépare un modèle Sketchfab (série Low poly de D. Zhabotinsky) : pivots de roues wheel_front_l…, logos/plaques retirés, textures webp 1024 + 2048 (hd), meshopt.
// Dépendances : @gltf-transform/core, extensions, functions, meshoptimizer, sharp, gl-matrix (npm i dans un dossier à part). --flip si le modèle regarde -X.
// node prep.mjs in.glb out1024.glb out2048.glb
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress, meshopt, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { mat4, vec3, quat } from 'gl-matrix';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [inF, out1, out2, flag] = process.argv.slice(2); const FLIP = flag === '--flip'; // avant du modèle vers -X
async function build(res, outF) {
  const doc = await io.read(inF); const root = doc.getRoot(); const scene = root.listScenes()[0];
  // logos et plaques retirés
  for (const n of root.listNodes()) if (/badge|numberplate/i.test(n.getName())) n.dispose();
  for (const n of root.listNodes()) if (/steering_?wheel/i.test(n.getName())) n.setName(n.getName().replace(/steering_?wheel/i, 'Steering_w'));
  const isW = (n) => /(wheel(hubcap|custom|stock|stamp|lift|s)?_?(fl|fr|rl|rr)\b|wheel_?0*\d+$|whell)/i.test(n.getName()) && !/caliper/i.test(n.getName());
  const tops = root.listNodes().filter((n) => isW(n) && !(n.getParentNode() && isW(n.getParentNode())));
  const SB = getBounds(scene), cx = (SB.min[0] + SB.max[0]) / 2, cz = (SB.min[2] + SB.max[2]) / 2;
  const R = quat.setAxisAngle([], [0, 1, 0], FLIP ? -Math.PI / 2 : Math.PI / 2);
  for (const w of tops) {
    const W = w.getWorldMatrix();
    // centre réel de la roue (boîte des sommets en coordonnées monde)
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    w.traverse((n) => { const m = n.getMesh(); if (!m) return; const M = n.getWorldMatrix(); for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'), v = [0, 0, 0]; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); vec3.transformMat4(v, v, M); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); } } } });
    const c = mn.map((v, k) => (v + mx[k]) / 2);
    const P = mat4.fromRotationTranslation([], R, c);
    const fr = (FLIP ? c[0] < cx : c[0] > cx) ? 'front' : 'rear', side = (FLIP ? c[2] > cz : c[2] < cz) ? 'l' : 'r';
    const piv = doc.createNode(`wheel_${fr}_${side}`).setTranslation(c).setRotation(R);
    scene.addChild(piv);
    const L = mat4.multiply([], mat4.invert([], P), W);
    const t = mat4.getTranslation([], L), r = mat4.getRotation([], L), s = mat4.getScaling([], L);
    w.getParentNode()?.removeChild(w); scene.removeChild(w);
    w.setTranslation(t).setRotation(quat.normalize(r, r)).setScale(s); piv.addChild(w);
    w.traverse((n) => n.setName(n.getName().replace(/wheel|whell/gi, 'w')));
    console.log(outF.split('/').pop(), piv.getName(), c.map((v) => +v.toFixed(2)).join(','), 'r', ((mx[1] - mn[1]) / 2).toFixed(2));
  }
  await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [res, res], quality: 88 }), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(outF, doc);
  const b = getBounds(scene); console.log(' taille', b.max.map((v, k) => +(v - b.min[k]).toFixed(2)).join(' × '));
}
await build(1024, out1); await build(2048, out2);
