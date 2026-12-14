// Décor du concours de drift (choix d'Adrien 14/12) : toit-parking d'un gratte-ciel au coucher du soleil.
// Dalle d'asphalte légèrement humide (reflets), marquages de parking et traces de pneus, rambarde vitrée
// avec néon, public sur la corniche, enseigne lumineuse, et la ville tout autour, loin en contrebas.
// Optimisation : immeubles, spectateurs et équipements instanciés ; fenêtres dessinées dans le shader (pas de texture).
import * as THREE from 'three';
import { SUN_DIR, makeSky } from './scene.js';
import { paletteOf, wetRoadMaterial } from './da.js';

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
const BASE = -230; // le sol de la ville, très loin sous le toit

// Fenêtres éclairées dessinées à partir de la position (pas d'étirement selon la taille de l'immeuble)
function windowMaterial(color) {
  const m = new THREE.MeshLambertMaterial({ color });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vWp; varying vec3 vWn;\n' + sh.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvec4 wpI = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vWp = wpI.xyz; vWn = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);');
    sh.fragmentShader = 'varying vec3 vWp; varying vec3 vWn;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (abs(vWn.y) < 0.5) {
        float u = abs(vWn.x) > 0.5 ? vWp.z : vWp.x;
        vec2 cell = floor(vec2(u / 3.2, vWp.y / 3.6));
        vec2 f = fract(vec2(u / 3.2, vWp.y / 3.6));
        float lit = step(0.58, fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453));
        float win = step(0.18, f.x) * step(f.x, 0.82) * step(0.25, f.y) * step(f.y, 0.8);
        vec3 warm = mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.85, 0.6), fract(cell.x * 0.37));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.1, 0.16), win * 0.6);
        totalEmissiveRadiance += warm * win * lit * 0.85;
      }`);
  };
  return m;
}

// Texture des marquages au sol (lignes, cercles de donuts, logo) et des vieilles traces de pneus
function floorTexture(W, D) {
  const px = 8, c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * D / W);
  const g = c.getContext('2d'), sx = c.width / W, sz = c.height / D;
  const X = (x) => (x + W / 2) * sx, Z = (z) => (z + D / 2) * sz;
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  const rand = rng(77);
  // traces de pneus (sombres) : arcs et cercles laissés par les sessions précédentes
  g.lineCap = 'round';
  for (let k = 0; k < 70; k++) {
    const cx = (rand() - 0.5) * W * 0.8, cz = (rand() - 0.5) * D * 0.7, r = 6 + rand() * 18, a0 = rand() * 7, a1 = a0 + 1 + rand() * 4;
    g.strokeStyle = `rgba(255,255,255,${0.18 + rand() * 0.3})`; g.lineWidth = 0.35 * sx;
    for (const off of [-0.9, 0.9]) { g.beginPath(); g.arc(X(cx), Z(cz), (r + off) * sx, a0, a1); g.stroke(); }
  }
  // canal rouge = marquages blancs ; vert = peinture néon ; bleu = traces (dans le shader : couleurs séparées)
  const img = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) { img.data[i + 2] = img.data[i]; img.data[i] = 0; img.data[i + 1] = 0; }
  g.putImageData(img, 0, 0);
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = '#f00'; g.fillStyle = '#f00'; g.lineWidth = 0.18 * sx;
  // places de parking le long des grands côtés
  for (const side of [-1, 1]) for (let x = -44; x <= 44; x += 3.2) { g.beginPath(); g.moveTo(X(x), Z(side * 48.5)); g.lineTo(X(x), Z(side * 43)); g.stroke(); }
  for (const side of [-1, 1]) { g.beginPath(); g.moveTo(X(-44), Z(side * 43)); g.lineTo(X(44), Z(side * 43)); g.stroke(); }
  // flèches de circulation
  for (const [x, z, d] of [[-25, -36, 1], [25, 36, -1], [-60, 0, 0], [60, 0, 0]]) {
    if (!d) continue;
    g.beginPath(); g.moveTo(X(x - 3 * d), Z(z - 0.8)); g.lineTo(X(x + 3 * d), Z(z)); g.lineTo(X(x - 3 * d), Z(z + 0.8)); g.fill();
  }
  // zones de drift : deux grands cercles néon + logo au centre
  g.strokeStyle = '#0f0'; g.lineWidth = 0.45 * sx;
  for (const x of [-34, 34]) { g.beginPath(); g.arc(X(x), Z(0), 14 * sx, 0, 7); g.stroke(); g.setLineDash([2 * sx, 1.6 * sx]); g.beginPath(); g.arc(X(x), Z(0), 6 * sx, 0, 7); g.stroke(); g.setLineDash([]); }
  g.fillStyle = '#0f0'; g.font = `900 ${Math.round(7 * sz)}px "Russo One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('HORIZON', X(0), Z(-2)); g.font = `700 ${Math.round(2.8 * sz)}px "Russo One", sans-serif`; g.fillText('DRIFT · TOIT 88', X(0), Z(4.5));
  // ligne de départ (damier) au début de la ligne droite
  for (let k = 0; k < 10; k++) for (let j = 0; j < 2; j++) if ((k + j) % 2) { g.fillStyle = '#f00'; g.fillRect(X(-38 + j * 1.2), Z(-47 + k * 1.2), 1.2 * sx, 1.2 * sz); }
  void px;
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}

// Texte lumineux sur un panneau (enseigne)
function signTexture(lines, w = 1024, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#12081e'; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [txt, y, size, col] of lines) {
    g.font = `900 ${size}px "Russo One", sans-serif`;
    g.shadowColor = col; g.shadowBlur = 28; g.fillStyle = col; g.fillText(txt, w / 2, y);
    g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = 0.55; g.fillText(txt, w / 2, y); g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Bande le long du bord (rambarde) : quads entre deux hauteurs, à une distance donnée de la ligne centrale
function edgeStrip(T, lat, y0, y1) {
  const pos = [], idx = [], nrm = [];
  for (let i = 0; i <= T.N; i++) {
    const k = i % T.N, out = (T.rx[k] * T.px[k] + T.rz[k] * T.pz[k]) > 0 ? 1 : -1; // côté extérieur
    const x = T.px[k] + T.rx[k] * lat * out, z = T.pz[k] + T.rz[k] * lat * out;
    pos.push(x, y0, z, x, y1, z); nrm.push(-T.rx[k] * out, 0, -T.rz[k] * out, -T.rx[k] * out, 0, -T.rz[k] * out);
    if (i < T.N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx); return g;
}
// Dessus plat entre deux distances (haut du muret)
function edgeTop(T, latA, latB, y) {
  const pos = [], idx = [];
  for (let i = 0; i <= T.N; i++) {
    const k = i % T.N, out = (T.rx[k] * T.px[k] + T.rz[k] * T.pz[k]) > 0 ? 1 : -1;
    for (const l of [latA, latB]) pos.push(T.px[k] + T.rx[k] * l * out, y, T.pz[k] + T.rz[k] * l * out);
    if (i < T.N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

function instanced(geo, mat, n, fill) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
  const o = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < n; i++) { fill(o, i, col); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (im.instanceColor || col.userSet) im.setColorAt(i, col); }
  im.count = n; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  return im;
}

export function buildRoof(scene, root, T, quality) {
  const rand = rng(88), pal = paletteOf(T.def), hi = quality !== 'low';
  const FOGC = 0xe9876a;
  scene.fog = new THREE.Fog(FOGC, 260, 1900);
  scene.background = new THREE.Color(FOGC);
  // Coucher de soleil : soleil bas et orangé, ciel corail -> magenta -> bleu nuit
  root.add(new THREE.HemisphereLight(0xffc6a8, 0x3a2a48, 1.05));
  const sun = new THREE.DirectionalLight(0xff9a5c, 2.7);
  const fill = new THREE.DirectionalLight(0x7a6cff, 0.55); fill.position.set(0.6, 0.5, 0.7); root.add(fill);
  root.add(makeSky([1.0, 0.56, 0.36], [0.78, 0.3, 0.55], [0.1, 0.07, 0.3], [0.32, 0.18, 0.32], [1.0, 0.55, 0.3]));
  sun.position.copy(SUN_DIR).multiplyScalar(200);
  root.add(sun, sun.target);

  // Dimensions : intérieur roulable + corniche autour de la rambarde
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); z0 = Math.min(z0, T.pz[i]); z1 = Math.max(z1, T.pz[i]); }
  const W = x1 - x0 + 2 * T.limit, D = z1 - z0 + 2 * T.limit; // ≈ 152 × 102
  const BW = W + 36, BD = D + 30; // toit de l'immeuble (corniche de 15-18 m autour)

  // Dalle roulable : asphalte humide (reflets du soleil et des lampadaires) + marquages par le shader
  {
    const g = new THREE.PlaneGeometry(W, D, 1, 1); g.rotateX(-Math.PI / 2);
    const cols = []; for (let i = 0; i < g.attributes.position.count; i++) cols.push(0.3, 0.29, 0.34);
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = wetRoadMaterial(pal), tex = floorTexture(W, D);
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      sh.uniforms.uMarks = { value: tex };
      sh.vertexShader = 'varying vec2 vMk;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMk = uv;');
      sh.fragmentShader = 'uniform sampler2D uMarks; varying vec2 vMk;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 mk = texture2D(uMarks, vec2(vMk.x, 1.0 - vMk.y)).rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.07, 0.09), mk.b * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.9, 0.84), mk.r * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.31, 0.85), mk.g * 0.8);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.25, 0.8) * texture2D(uMarks, vec2(vMk.x, 1.0 - vMk.y)).g * 0.35;');
    };
    const floor = new THREE.Mesh(g, m); floor.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2); floor.receiveShadow = true; floor.userData.flat = true; root.add(floor);
  }
  // Immeuble sous le toit (corniche en béton clair, façade vitrée qui descend jusqu'au sol de la ville)
  const concrete = new THREE.MeshLambertMaterial({ color: 0xb8a8a8 });
  {
    const top = new THREE.Mesh(new THREE.BoxGeometry(BW, 1.2, BD), concrete); top.position.set((x0 + x1) / 2, -0.62, (z0 + z1) / 2); top.receiveShadow = true; top.userData.flat = true; root.add(top);
    const tower = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), windowMaterial(0x5a5068), 1);
    const o = new THREE.Object3D(); o.position.set((x0 + x1) / 2, BASE, (z0 + z1) / 2); o.scale.set(BW - 2, -BASE - 1.2, BD - 2); o.updateMatrix(); tower.setMatrixAt(0, o.matrix);
    tower.userData.flat = true; root.add(tower);
  }
  // Rambarde : muret en béton (1 m) + vitre + néon sur le dessus, tout autour de la dalle
  {
    const L = T.limit + 0.4;
    const wallIn = new THREE.Mesh(edgeStrip(T, L, 0, 1.0), new THREE.MeshLambertMaterial({ color: 0xd8c8c4, side: THREE.DoubleSide }));
    const wallOut = new THREE.Mesh(edgeStrip(T, L + 0.5, -0.1, 1.0), new THREE.MeshLambertMaterial({ color: 0xa898a0, side: THREE.DoubleSide }));
    const cap = new THREE.Mesh(edgeTop(T, L, L + 0.5, 1.0), new THREE.MeshLambertMaterial({ color: 0xe8dcd6 }));
    const neon = new THREE.Mesh(edgeStrip(T, L - 0.02, 0.72, 0.86), new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.neon).multiplyScalar(2.2), side: THREE.DoubleSide, fog: false }));
    const glass = new THREE.Mesh(edgeStrip(T, L + 0.25, 1.0, 2.3), new THREE.MeshLambertMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
    const rail = new THREE.Mesh(edgeTop(T, L + 0.15, L + 0.35, 2.32), new THREE.MeshLambertMaterial({ color: 0x3a3442 }));
    for (const m of [wallIn, wallOut, cap, neon, glass, rail]) { m.userData.flat = true; root.add(m); }
    wallIn.receiveShadow = true;
  }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = BW / 2, hz = BD / 2, ix = W / 2 + 1, iz = D / 2 + 1;
  const onLedge = () => { // point au hasard sur la corniche (entre la rambarde et le bord du toit)
    for (;;) { const x = (rand() * 2 - 1) * (hx - 3), z = (rand() * 2 - 1) * (hz - 3); if (Math.abs(x) > ix + 2 || Math.abs(z) > iz + 2) return [cx + x, cz + z]; }
  };
  // Équipements de toit : blocs de clim, cage d'escalier, château d'eau, antennes
  {
    const units = Array.from({ length: hi ? 18 : 10 }, onLedge);
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const im = instanced(box, new THREE.MeshLambertMaterial({ color: 0x8c8a96 }), units.length, (o, i) => { const [x, z] = units[i]; o.position.set(x, 0, z); o.rotation.y = (i % 2) * Math.PI / 2; o.scale.set(3 + rand() * 3, 1.6 + rand() * 1.4, 2.2 + rand() * 2); });
    im.castShadow = hi; im.receiveShadow = true; root.add(im);
    const fans = instanced(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 12), new THREE.MeshLambertMaterial({ color: 0x3a3a44 }), units.length, (o, i) => { const [x, z] = units[i]; o.position.set(x, 3.1 + (i % 3) * 0.1, z); });
    root.add(fans);
    // cage d'escalier avec porte lumineuse (côté départ)
    const stair = new THREE.Mesh(new THREE.BoxGeometry(9, 4.5, 7), concrete); stair.position.set(cx - hx + 6, 2.25, cz + hz - 6); stair.castShadow = hi; root.add(stair);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(1.6) })); door.position.set(cx - hx + 10.52, 1.2, cz + hz - 6); door.rotation.y = Math.PI / 2; root.add(door);
    // château d'eau sur pieds (silhouette de toit new-yorkais)
    const wt = new THREE.Group(); wt.position.set(cx + hx - 8, 0, cz - hz + 8);
    const legs = new THREE.CylinderGeometry(0.15, 0.15, 6, 5); const lm = new THREE.MeshLambertMaterial({ color: 0x4a3a38 });
    for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { const l = new THREE.Mesh(legs, lm); l.position.set(a, 3, b); wt.add(l); }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 5, 14), new THREE.MeshLambertMaterial({ color: 0x8a5a3e })); tank.position.y = 8.5; wt.add(tank);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.9, 2, 14), new THREE.MeshLambertMaterial({ color: 0x5a3a2e })); cone.position.y = 12; wt.add(cone);
    wt.traverse((m) => { if (m.isMesh) m.castShadow = hi; }); root.add(wt);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 22, 5), lm); ant.position.set(cx + hx - 5, 11, cz + hz - 5); root.add(ant);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a2a).multiplyScalar(2) })); blink.position.set(cx + hx - 5, 22.2, cz + hz - 5); root.add(blink);
  }
  // Lampadaires aux angles et au milieu des grands côtés (ils se reflètent sur la dalle humide)
  const lights = [];
  {
    const spots = [];
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) spots.push([cx + sx * (W / 2 - 6), cz + sz * (D / 2 + 3.5)]);
    for (const sx of [-1, 1]) spots.push([cx + sx * (W / 2 + 3.5), cz]);
    const pole = new THREE.CylinderGeometry(0.14, 0.2, 9, 6).translate(0, 4.5, 0);
    root.add(instanced(pole, new THREE.MeshLambertMaterial({ color: 0x2e2836 }), spots.length, (o, i) => o.position.set(spots[i][0], 0, spots[i][1])));
    const head = new THREE.BoxGeometry(1.6, 0.35, 0.7);
    root.add(instanced(head, new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.lamp).multiplyScalar(2) }), spots.length, (o, i) => o.position.set(spots[i][0], 9, spots[i][1])));
    for (const [x, z] of spots) lights.push({ x: x + (cx - x) * 0.06, z: z + (cz - z) * 0.06, w: 2.2, k: 1, c: new THREE.Color(pal.lamp) });
  }
  // Enseigne néon géante au bout du toit (face à la ligne de départ)
  {
    const tex = signTexture([['HORIZON DRIFT', 110, 120, '#ff4fd8'], ['TOIT 88 · CONCOURS', 205, 54, '#ffc93c']]);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5), side: THREE.DoubleSide }));
    sign.position.set(cx + hx - 4, 14, cz); sign.rotation.y = -Math.PI / 2; root.add(sign);
    const frame = new THREE.CylinderGeometry(0.25, 0.25, 10, 6).translate(0, 5, 0), fm = new THREE.MeshLambertMaterial({ color: 0x2e2836 });
    for (const dz of [-14, 14]) { const p = new THREE.Mesh(frame, fm); p.position.set(cx + hx - 4, 0, cz + dz); root.add(p); }
    lights.push({ x: cx + W / 2 - 2, z: cz, w: 5, k: 1.2, c: new THREE.Color(0xff4fd8) });
  }
  // Public sur la corniche, derrière la vitre (silhouettes simples, couleurs variées)
  {
    const people = [];
    for (const sz of [-1, 1]) for (let x = -W / 2 + 10; x < W / 2 - 10; x += hi ? 1.3 : 2.4) if (rand() < 0.75) people.push([cx + x + rand() * 0.5, cz + sz * (D / 2 + 1.6 + rand() * 3.5)]);
    const body = new THREE.CapsuleGeometry(0.28, 0.9, 3, 6).translate(0, 0.75, 0);
    const shirt = [0xff4fd8, 0x2ec4b6, 0xffc93c, 0xff5a3c, 0x6a4cff, 0xf1faee, 0x3a86ff, 0x222222];
    const sc = people.map(() => 0.9 + rand() * 0.25), skin = [0xf1c8a8, 0xd9a27a, 0xa8704a, 0x6e4a32];
    const im = instanced(body, new THREE.MeshLambertMaterial({ color: 0xffffff }), people.length, (o, i, c) => { o.position.set(people[i][0], 0, people[i][1]); o.scale.setScalar(sc[i]); c.setHex(shirt[i % shirt.length]); c.userSet = true; });
    root.add(im);
    const headG = new THREE.SphereGeometry(0.21, 8, 6);
    root.add(instanced(headG, new THREE.MeshLambertMaterial({ color: 0xffffff }), people.length, (o, i, c) => { o.position.set(people[i][0], 1.66 * sc[i], people[i][1]); o.scale.setScalar(sc[i]); c.setHex(skin[(i * 7) % 4]); c.userSet = true; }));
  }
  // La ville autour : tours en contrebas et quelques gratte-ciel plus hauts que nous
  {
    const n = hi ? 220 : 110, bs = [];
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, d = 150 + Math.pow(rand(), 0.7) * 1100;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const tall = rand() < 0.14, h = tall ? -BASE + 30 + rand() * 120 : -BASE - 40 - rand() * 150;
      bs.push([x, z, 18 + rand() * 30, h, 18 + rand() * 30]);
    }
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const im = instanced(geo, windowMaterial(0x6a5a7e), bs.length, (o, i, c) => { const [x, z, w, h, d] = bs[i]; o.position.set(x, BASE, z); o.scale.set(w, h, d); o.rotation.y = (i % 4) * 0.1; c.setHSL(0.72 + rand() * 0.12, 0.2, 0.35 + rand() * 0.15); c.userSet = true; });
    im.userData.flat = true; root.add(im);
    // feux rouges au sommet des plus hautes tours
    const tops = bs.filter((b) => b[3] > -BASE);
    if (tops.length) root.add(instanced(new THREE.SphereGeometry(1.2, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3030).multiplyScalar(2), fog: false }), tops.length, (o, i) => o.position.set(tops[i][0], BASE + tops[i][3] + 1.5, tops[i][1])));
    // sol de la ville tout en bas, dans la brume
    const gnd = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x3a2a44 }));
    gnd.position.set(cx, BASE, cz); gnd.userData.flat = true; root.add(gnd);
  }
  root.userData.roadLights = lights;
  return { sun, seaUniforms: { uTime: { value: 0 } }, center: [cx, cz] };
}
