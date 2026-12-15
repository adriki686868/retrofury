// Glisseurs de l'Ère dimensionnelle (copie de prep-espace.mjs avec dropIf). Lancer depuis un dossier avec src/<id>.glb et @gltf-transform installé.
// node prep.mjs id  → out/<id>.glb (course, textures 1024) + out/hd/<id>.glb (2048)
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { transformPrimitive, metalRough, flatten, clearNodeTransform, transformMesh, join, weld, simplify, textureCompress, prune, dedup, quantize, meshopt, getBounds, dequantize, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const id = process.argv[2];
const CFG = {
  givrecoeur: { rotY: 0 }, braise: { rotY: 0 }, chromaflux: { rotY: 0 }, metronome: { rotY: 0, simplify: 0.6, drop: /^Plane002/ }, neant: { rotY: 0, simplify: 0.3, dropIf: (b) => (b.min[1] + b.max[1]) / 2 > 5 },
  vespera: { rotY: Math.PI, wheels: false },
  monolithe: { rotY: Math.PI, drop: /^Text\./, wheels: /^Empty/, simplify: 0.3 },
  aerolys: { rotY: 0, noXf: false, drop: /^(Plane\.005|Plane\.0(0[7-9]|[1-9][0-9])|Cylinder\.012|Cylinder\.021|Cylinder\.009)$/, simplify: 0.6 },
  seraphin: { rotY: 0 },
  prisme: { rotY: Math.PI / 2, mats: { Material: { m: 0.25, r: 0.3 }, 'Material.001': { m: 0.5, r: 0.25 }, 'Material.002': { m: 0, r: 0.6 } } },
}[id];
const rot = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
const trans = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
for (const hd of [false, true]) {
  const doc = await io.read(`src/${id}.glb`); const R = doc.getRoot(), scene = R.listScenes()[0];
  await doc.transform(dequantize(), metalRough());
  // supprime les nœuds indésirables (logos, sol, train d'atterrissage…)
  if (CFG.drop) { const kill = new Set(); for (const n of R.listNodes()) if (CFG.drop.test(n.getName())) n.traverse((c) => kill.add(c)); for (const n of kill) n.dispose(); }
  if (CFG.dropIf) for (const n of R.listNodes()) if (n.getMesh() && CFG.dropIf(getBounds(n))) n.dispose();
  // roues : groupes d'origine (avant d'aplatir)
  const wheelGroups = CFG.wheels ? R.listNodes().filter((n) => CFG.wheels.test(n.getName())) : [];
  const wheelOf = new Map(); for (const g of wheelGroups) g.traverse((c) => { if (c.getMesh()) wheelOf.set(c, g); });
  await doc.transform(flatten());
  const meshNodes = R.listNodes().filter((n) => n.getMesh());
  // maillages partagés entre plusieurs nœuds (pièces en miroir) : copie profonde, sinon la mise à plat les déforme deux fois
  const seenM = new Set(), seenP = new Set(), seenA = new Set();
  for (const n of meshNodes) {
    let m = n.getMesh(); if (seenM.has(m)) { m = m.clone(); n.setMesh(m); } seenM.add(m);
    for (const p of m.listPrimitives()) {
      let q = p; if (seenP.has(p)) { q = p.clone(); m.swap(p, q); } seenP.add(q);
      for (const sem of q.listSemantics()) { const a = q.getAttribute(sem); if (seenA.has(a)) q.setAttribute(sem, a.clone()); else seenA.add(a); }
      const ix = q.getIndices(); if (ix) { if (seenA.has(ix)) q.setIndices(ix.clone()); else seenA.add(ix); }
    }
  }
  for (const n of meshNodes) { const M = n.getWorldMatrix(); for (const p of n.getMesh().listPrimitives()) transformPrimitive(p, M); }
  for (const n of R.listNodes()) n.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  // rotation globale (avant du modèle vers +Z), à l'échelle ~ mètres
  const all = new Set(meshNodes.map((n) => n.getMesh()));
  const b0 = getBounds(scene); if (process.env.DBG) console.log('b0', b0); const len = Math.max(b0.max[0] - b0.min[0], b0.max[2] - b0.min[2]); const k = 4.6 / len;
  const S = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let q = 0; q < 4; q++) o[j * 4 + i] += a[q * 4 + i] * b[j * 4 + q]; return o; };
  if (process.env.DBG) for (const n of meshNodes) { const bb = getBounds(n); if (bb.max[2] > 3) console.log('Z', n.getName(), bb.min, bb.max); }
  /* rotation/échelle laissées au jeu (rotY + fitTo) */
  const b = getBounds(scene); const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, y0 = b.min[1];
  
  // nouvelle hiérarchie : car > carbody + wheel_*
  for (const n of scene.listChildren()) scene.removeChild(n);
  const car = doc.createNode('car'); scene.addChild(car);
  const body = doc.createNode('carbody'); car.addChild(body);
  const bodyMesh = doc.createMesh('carbody'); body.setMesh(bodyMesh);
  const wheels = new Map();
  for (const n of meshNodes) {
    const g = wheelOf.get(n);
    if (g) { if (!wheels.has(g)) wheels.set(g, []); wheels.get(g).push(n); continue; }
    for (const p of n.getMesh().listPrimitives()) bodyMesh.addPrimitive(p);
  }
  for (const [g, ns] of wheels) {
    const wm = doc.createMesh('wheel'); for (const n of ns) for (const p of n.getMesh().listPrimitives()) wm.addPrimitive(p);
    const tmp = doc.createNode('t').setMesh(wm); const wb = getBounds(tmp); tmp.dispose();
    const c = [0, 1, 2].map((i) => (wb.min[i] + wb.max[i]) / 2); transformMesh(wm, trans(-c[0], -c[1], -c[2]));
    const dx = c[0] - (b0.min[0] + b0.max[0]) / 2, dz = c[2] - (b0.min[2] + b0.max[2]) / 2;
    const zr = -Math.sin(CFG.rotY) * dx + Math.cos(CFG.rotY) * dz, xr = Math.cos(CFG.rotY) * dx + Math.sin(CFG.rotY) * dz;
    const nm = `wheel_${zr > 0 ? 'front' : 'rear'}_${xr > 0 ? 'l' : 'r'}`;
    const wn = doc.createNode(nm).setTranslation(c).setMesh(wm); car.addChild(wn);
  }
  console.log("wheels", wheels.size, car.listChildren().map((n) => n.getName()).join(","));
  for (const n of meshNodes) n.dispose();
  for (const [name, v] of Object.entries(CFG.mats || {})) { const m = R.listMaterials().find((x) => x.getName() === name); if (m) { m.setMetallicFactor(v.m).setRoughnessFactor(v.r); if (v.c) m.setBaseColorFactor([...v.c, 1]); } }
  if (process.env.DBG) { console.log('b1', getBounds(scene)); for (const p of bodyMesh.listPrimitives()) { const a = p.getAttribute('POSITION'); const mn = a.getMinNormalized ? a.getMin([]) : null, mx = a.getMax([]); if (Math.max(...mx.map(Math.abs), ...mn.map(Math.abs)) > 3) console.log('BAD', p.getName(), p.getMaterial()?.getName(), a.getCount(), mn, mx, a.listParents().length, a.getNormalized(), a.getComponentType()); } }
  await doc.transform(prune(), dedup(), join({ keepNamed: true }), weld());
  if (process.env.DBG) console.log('b2', getBounds(scene));
  if (CFG.simplify) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: CFG.simplify, error: 0.0008 }));
  if (process.env.DBG) console.log('b3', getBounds(scene));
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: hd ? [2048, 2048] : [1024, 1024], quality: 88 }), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  fs.mkdirSync('out/hd', { recursive: true });
  const f = `out/${hd ? 'hd/' : ''}${id}.glb`; await io.write(f, doc);
  let tris = 0; for (const m of R.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
  console.log(f, (fs.statSync(f).size / 1024 | 0) + ' ko', 'tris', tris, 'nodes', car.listChildren().map((n) => n.getName()).join(','));
}
