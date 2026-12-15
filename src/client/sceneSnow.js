// Décor des circuits enneigés : montagnes, sapins, congères, lac gelé, neige qui tombe.
// Même règles d'optimisation : décor répétitif instancié, flocons dans un seul objet.
import * as THREE from 'three';
import { queryTrack } from '../shared/track.js';
import { SUN_DIR, makeSky, buildRoad, buildHouses } from './scene.js';
import { biomeFor } from '../shared/biome.js';

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

export function buildSnow(scene, root, T, quality) {
  const rand = rng(31);
  const dense = quality !== 'low';
  const FOG = 0xb4b8e4;
  scene.fog = new THREE.Fog(FOG, 240, 1600);
  scene.background = new THREE.Color(FOG);

  // Lumière froide, soleil bas et rosé
  root.add(new THREE.HemisphereLight(0xc8d4ff, 0x6a6aa8, 1.2));
  const sun = new THREE.DirectionalLight(0xffd0b8, 2.4);
  sun.position.copy(SUN_DIR).multiplyScalar(200);
  root.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x8fb0ff, 0.6);
  fill.position.set(0.5, 0.6, 0.7);
  root.add(fill);
  root.add(makeSky([1.0, 0.72, 0.78], [0.55, 0.55, 0.92], [0.12, 0.16, 0.48], [0.7, 0.75, 0.92], [0.7, 0.5, 0.55]));

  let cx = 0, cz = 0;
  for (let i = 0; i < T.N; i++) { cx += T.px[i]; cz += T.pz[i]; }
  cx /= T.N; cz /= T.N;

  // Sol enneigé
  {
    const g = new THREE.PlaneGeometry(3400, 3400, 240, 240); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xdbe4f4 }));
    m.userData.groundStep = 14; m.position.set(cx, -0.02, cz); m.receiveShadow = true; root.add(m);
    // anneau de sol jusqu'à l'horizon : avant, le sol s'arrêtait et l'on voyait le vide sous l'horizon (Adrien 13/12)
    const rg = new THREE.RingGeometry(1680, 9000, 72, 1); rg.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(rg, m.material); ring.position.set(cx, -0.06, cz); ring.userData.flat = true; root.add(ring);
  }
  // Lacs gelés sous les zones de glace (disques bleutés)
  for (const [x, z, half] of T.def.ice || []) {
    // anneaux fins : le lac épouse le relief au lieu de le traverser
    const g = new THREE.RingGeometry(0.5, half * 1.5 + 30, 128, 64); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x9fd0f0, roughness: 0.25, metalness: 0.1 }));
    m.position.set(x, 0.03, z); m.receiveShadow = true;
    m.userData.groundStep = 8; // près de la route, posé SOUS le relief : sinon ses grands triangles perçaient la chaussée en taches bleues (Patagonie, Fjords du Sud, 14/12)
    root.add(m);
  }
  // Route (neige tassée / glace) + talus de neige
  root.add(buildRoad(T, { wallA: 0xffffff, wallB: 0x9fc4ff, wallH: 1.0 }));

  const dummy = new THREE.Object3D();
  const instanced = (geo, mat, spots, fn, shadow = true) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const c = new THREE.Color();
    spots.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, i, c); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, c); });
    im.castShadow = shadow && quality !== 'low'; im.receiveShadow = true;
    root.add(im);
    return im;
  };
  const onIce = (x, z) => (T.def.ice || []).some(([ix, iz, h]) => (x - ix) ** 2 + (z - iz) ** 2 < (h * 1.5 + 34) ** 2);
  const scatter = (count, minLat, maxR) => {
    const out = [];
    for (let k = 0; k < count * 30 && out.length < count; k++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * maxR, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (Math.abs(queryTrack(T, x, z).lat) > minLat && !onIce(x, z)) out.push([x, z]);
    }
    return out;
  };

  // Sapins (tronc + 3 étages de branches enneigées, fusionnés en une géométrie)
  {
    // Islande : quasiment pas d'arbres (lande, lave, mousse) ; on n'en garde qu'une poignée
    const isl = biomeFor(T.def).region === 'islande';
    const wideTree = ['Banian', 'Fern'].includes(biomeFor(T.def).ctree?.name); // couronne large : plus loin de la route
    const pines = scatter(isl ? 25 : dense ? 700 : 300, T.limit + (wideTree ? 10 : 4), 620);
    const g1 = new THREE.ConeGeometry(3.2, 5, 7); g1.translate(0, 4.5, 0);
    const g2 = new THREE.ConeGeometry(2.5, 4.4, 7); g2.translate(0, 7.4, 0);
    const g3 = new THREE.ConeGeometry(1.7, 3.6, 7); g3.translate(0, 10, 0);
    const parts = [g1, g2, g3].map((g) => g.toNonIndexed());
    const pos = []; for (const g of parts) pos.push(...g.attributes.position.array);
    const tree = new THREE.BufferGeometry(); tree.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // couleur par sommet : vert sombre, pointes blanches (neige sur les branches)
    const col = []; for (let i = 0; i < pos.length; i += 3) { const top = (pos[i + 1] % 3.2) > 2.2 || pos[i + 1] > 11; col.push(...(top ? [0.95, 0.97, 1] : [0.16, 0.36, 0.3])); }
    tree.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tree.computeVertexNormals();
    const tIm = instanced(tree, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), pines, (o, [x, z], i, c) => {
      const s = 0.7 + ((i * 37) % 10) / 14; o.position.set(x, 0, z); o.rotation.set(0, i, 0); o.scale.set(s, s, s); c.setHex(0xffffff);
    });
    const trunk = new THREE.CylinderGeometry(0.3, 0.4, 2.4, 5); trunk.translate(0, 1.2, 0);
    tIm.userData.prop = { url: 'assets/props/sapin.glb', height: 12.5, also: [] };
    tIm.userData.prop.also.push(instanced(trunk, new THREE.MeshLambertMaterial({ color: 0x5a3c2c }), pines, (o, [x, z], i, c) => { const s = 0.7 + ((i * 37) % 10) / 14; o.position.set(x, 0, z); o.rotation.set(0, 0, 0); o.scale.set(s, s, s); c.setHex(0x5a3c2c); }, false));
  }
  // Congères et rochers enneigés au bord de la route
  {
    const banks = [];
    for (let i = 0; i < T.N; i += 4) for (const s of [-1, 1]) {
      const lat = s * (T.limit + 6 + rand() * 3);
      const x = T.px[i] + T.rx[i] * lat, z = T.pz[i] + T.rz[i] * lat;
      if (!onIce(x, z) && Math.abs(queryTrack(T, x, z).lat) > T.limit + 5.5) banks.push([x, z]);
    }
    const g = new THREE.IcosahedronGeometry(2.2, 0); g.scale(1.6, 0.6, 1.2);
    instanced(g, new THREE.MeshLambertMaterial({ flatShading: true }), banks, (o, [x, z], i, c) => {
      const s = 0.7 + ((i * 13) % 10) / 10; o.position.set(x, 0.2, z); o.rotation.set(0, i * 1.3, 0); o.scale.set(s, s, s);
      c.setHex(i % 7 === 0 ? 0x8a8fa8 : 0xf4f8ff);
    });
  }
  // Montagnes au loin : base rocheuse + sommet enneigé
  {
    const peaks = [];
    // jamais sur le tracé : sur les grands circuits (ex. Route des Andes) une montagne coupait la route ;
    // on l'éloigne vers l'extérieur jusqu'à laisser la route et ses abords dégagés (Adrien 13/12)
    const trackGap = (x, z) => { let d = Infinity; for (let i = 0; i < T.N; i += 2) d = Math.min(d, (T.px[i] - x) ** 2 + (T.pz[i] - z) ** 2); return Math.sqrt(d); };
    for (let j = 0; j < 22; j++) {
      const a = (j / 22) * Math.PI * 2 + rand() * 0.2; let r = 900 + rand() * 500; const s = 0.7 + rand() * 0.9; // même tirage qu'avant
      const need = 290 * s + (T.limit || 12) + 60; // rayon du pied de la montagne + route + marge
      for (let k = 0; k < 40 && trackGap(cx + Math.cos(a) * r, cz + Math.sin(a) * r) < need; k++) r += 60;
      peaks.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, s]);
    }
    // massif aux flancs creusés, crête irrégulière, neige en dégradé (plus de cônes « pyramides », Adrien 13/12)
    const g = (() => {
      const pts = []; for (let i = 0; i <= 9; i++) { const u = i / 9; pts.push(new THREE.Vector2(Math.max(0.03, (1 - u) ** 1.1 * (1 + 0.3 * Math.sin(u * Math.PI)) * (1 + 0.1 * Math.sin(u * 9))) * 220, u * 300)); }
      const geo = new THREE.LatheGeometry(pts, 9), p = geo.attributes.position, col = [], rock = new THREE.Color(0x5a6488), snow = new THREE.Color(0xffffff), cc = new THREE.Color();
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i) / 300, an = Math.atan2(z, x), k = 1 + 0.28 * Math.sin(an * 2) + 0.16 * Math.sin(an * 5);
        p.setX(i, x * k); p.setZ(i, z * k * 0.8); p.setY(i, p.getY(i) * (1 + 0.12 * Math.sin(an * 3)));
        cc.copy(rock).offsetHSL(0, 0, 0.05 * Math.sin(an * 4 + y * 6)).lerp(snow, THREE.MathUtils.smoothstep(y + 0.1 * Math.sin(an * 7), 0.56, 0.66)); col.push(cc.r, cc.g, cc.b); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo;
    })();
    instanced(g, new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true }), peaks, (o, [x, z, s], i, c) => {
      o.position.set(x, -20, z); o.rotation.set(0, i * 1.7, 0); o.scale.set(s, s, s); c.setHex(0xffffff);
    }, false);
  }
  // Chalets
  {
    const chalets = [];
    for (let i = 17; i < T.N; i += 97) {
      const s = i % 2 ? 1 : -1, lat = s * (T.limit + 16);
      const x = T.px[i] + T.rx[i] * lat, z = T.pz[i] + T.rz[i] * lat;
      let near = false; for (let j = 0; j < T.N && !near; j += 2) near = (T.px[j] - x) ** 2 + (T.pz[j] - z) ** 2 < (T.limit + 11) ** 2; // pas contre une autre portion de la piste
      if (!onIce(x, z) && !near) chalets.push([x, z, T.heading[i]]);
    }
    // Cohérence du lieu : maisons japonaises au Fuji, maisons de pierre à toit plat dans l'Himalaya ; chalets ailleurs
    const LOCAL = { lumiere: 'japan', inde: 'himalaya', chine: 'chinese', islande: 'nordic', boreal: 'nordic' }[biomeFor(T.def).region || ''] || null;
    if (LOCAL) { buildHouses(LOCAL, chalets.map(([x, z]) => [x, z]), instanced, (x, z, i) => chalets[i][2], rand); }
    else {
    const body = new THREE.BoxGeometry(7, 4, 6); body.translate(0, 2, 0);
    const bIm = instanced(body, new THREE.MeshLambertMaterial({ flatShading: true }), chalets, (o, [x, z, h], i, c) => { o.position.set(x, 0, z); o.rotation.set(0, h, 0); o.scale.set(1, 1, 1); c.setHex([0x9a5a3c, 0xb06a44, 0x7a4a34][i % 3]); });
    const roof = new THREE.ConeGeometry(6.2, 3.2, 4); roof.rotateY(Math.PI / 4); roof.scale(1.1, 1, 1); roof.translate(0, 5.6, 0);
    bIm.userData.prop = { url: 'assets/props/chalet.glb', height: 8.5, also: [instanced(roof, new THREE.MeshLambertMaterial({ flatShading: true }), chalets, (o, [x, z, h], i, c) => { o.position.set(x, 0, z); o.rotation.set(0, h, 0); o.scale.set(1, 1, 1); c.setHex(0xffffff); })] };
    }
  }

  // Neige qui tombe : un seul nuage de points qui suit la caméra (le mouvement est fait dans le shader)
  const snowUniforms = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  {
    const n = dense ? 2600 : 1000, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = rand() * 120 - 60; pos[i * 3 + 1] = rand() * 40; pos[i * 3 + 2] = rand() * 120 - 60; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: snowUniforms,
      vertexShader: `uniform float uTime; uniform vec3 uCam;
        void main(){
          vec3 p = position;
          p.y = mod(p.y - uTime * 3.0, 40.0);
          p.x += sin(uTime * 0.7 + p.y * 0.3) * 1.2;
          // boîte de 120 m qui se répète autour de la caméra
          p.xz = mod(p.xz - uCam.xz + 60.0, 120.0) - 60.0 + uCam.xz;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(90.0 / -mv.z, 1.0, 6.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: 'void main(){ vec2 d = gl_PointCoord - 0.5; if (dot(d,d) > 0.25) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, 0.6); }',
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; root.add(pts);
  }

  return { sun, seaUniforms: snowUniforms, snowUniforms, center: [cx, cz] };
}
