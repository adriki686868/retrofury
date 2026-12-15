// Décor de « Boulevard Néon » : ville au crépuscule, murs en béton, immeubles, enseignes lumineuses.
// Même règles d'optimisation que la côte : tout le répétitif est instancié (1 draw call par type).
import * as THREE from 'three';
import { queryTrack } from '../shared/track.js';
import { decorPlanFor } from '../shared/decorPlans.js';
import { SUN_DIR, makeSky, buildRoad, buildFavelaHills, buildRioBackdrop, favelaStrip, isRio } from './scene.js';
import { biomeFor } from '../shared/biome.js';
import { cityStyle } from '../shared/biome.js';

const FOG = 0x8a5a8c;
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

// Texture de façade : fenêtres, certaines allumées (sert aussi de carte d'émission)
function facadeTextures(old = false) {
  const W = 128, H = 256, cols = old ? 5 : 6, rows = old ? 7 : 14;
  const mk = (lit) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    x.fillStyle = lit ? '#000' : '#fff'; x.fillRect(0, 0, W, H);
    const r = rng(11);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const on = r() < 0.38;
      const px = 8 + i * (W - 16) / cols, py = 8 + j * (H - 16) / rows;
      const ww = (W - 16) / cols - (old ? 10 : 6), wh = (H - 16) / rows - (old ? 12 : 7), ox = old ? 5 : 2;
      if (lit) { if (on && (!old || r() < 0.5)) { x.fillStyle = old ? '#ffd08a' : r() < 0.7 ? '#ffd9a0' : '#a0f0ff'; x.fillRect(px + ox, py + 2, ww, wh); } }
      else {
        x.fillStyle = on ? '#ffe9c8' : old ? '#4a4a5a' : '#5a5272'; x.fillRect(px + ox, py + 2, ww, wh);
        if (old) { x.fillStyle = '#2c2c34'; x.fillRect(px + ox - 2, py + wh + 1, ww + 4, 3); x.fillStyle = '#d9cdb4'; x.fillRect(0, py - 3, W, 2); } // balcons en fer et corniches
      }
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  };
  return { map: mk(false), emissive: mk(true) };
}

// Publicités inventées (aucune vraie marque) : fond, couleur d'accent, texte principal, sous-titre
const ADS = {
  w_manhattan: [
    { bg: ['#d7263d', '#8f0f22'], fg: '#fff', t: 'NOVA COLA', s: 'TASTE THE CITY' },
    { bg: ['#0b0b2a', '#2d1b8f'], fg: '#7df9ff', t: 'SKYLINE TV', s: 'NEW SEASON • TONIGHT 9PM' },
    { bg: ['#ffcf3a', '#ff8a00'], fg: '#1a1a1a', t: "BURGER JOE'S", s: 'OPEN 24/7' },
    { bg: ['#101010', '#303030'], fg: '#ffffff', t: 'PIXEL 12', s: 'THE PHONE. REIMAGINED.' },
    { bg: ['#5b0fa8', '#e0249a'], fg: '#ffe066', t: 'BROADWAY LIVE', s: '“THE NEON NIGHTS” — NOW PLAYING' },
    { bg: ['#003b6f', '#0077c8'], fg: '#ffffff', t: 'NEWS ● LIVE   DOW +1.2%   NASDAQ +0.8%   OIL −0.4%   ', s: '', scroll: true },
    { bg: ['#ff5f6d', '#ffc371'], fg: '#ffffff', t: 'RETROFURY', s: 'RACE YOUR FRIENDS' },
    { bg: ['#00a86b', '#005c3b'], fg: '#ffffff', t: 'MEGA SALE', s: 'UP TO 50% OFF' },
  ],
  w_las_vegas_strip: [
    { bg: ['#8a0303', '#ff2a2a'], fg: '#ffd700', t: 'JACKPOT PALACE', s: '$1,000,000 TONIGHT' },
    { bg: ['#1b0033', '#6a00ff'], fg: '#ffffff', t: 'MAGIC SHOW', s: 'LIVE • 8PM & 10PM' },
    { bg: ['#ffd700', '#ff8c00'], fg: '#3a0000', t: 'ALL YOU CAN EAT', s: 'BUFFET $19.99' },
    { bg: ['#ff1493', '#7a00ff'], fg: '#ffffff', t: 'WEDDING CHAPEL', s: 'DRIVE-THRU OPEN' },
    { bg: ['#000000', '#222222'], fg: '#00ff9c', t: '7 ★ 7 ★ 7   POKER   BLACKJACK   SLOTS   ', s: '', scroll: true },
  ],
  w_carrefour_de_tokyo: [
    { bg: ['#ff2d55', '#ff9500'], fg: '#ffffff', t: 'ネオンソーダ', s: '新発売！' },
    { bg: ['#0a0a40', '#3a2aff'], fg: '#7df9ff', t: 'アニメ祭', s: '今夜 21:00' },
    { bg: ['#fefefe', '#e0e0e0'], fg: '#e60012', t: 'ラーメン一番', s: '24時間営業' },
    { bg: ['#000000', '#1a1a1a'], fg: '#ffe600', t: 'ニュース速報   日経平均 +1.1%   東京 晴れ   ', s: '', scroll: true },
    { bg: ['#00c2a8', '#006d77'], fg: '#ffffff', t: 'カラオケ', s: '3時間 ¥1000' },
  ],
  w_shanghai_de_nuit: [
    { bg: ['#c8102e', '#7a0019'], fg: '#ffd700', t: '龙腾可乐', s: '畅爽一夏' },
    { bg: ['#001f54', '#034078'], fg: '#ffffff', t: '天际电视', s: '今晚首播' },
    { bg: ['#ffcc00', '#ff6600'], fg: '#7a0019', t: '火锅大王', s: '24小时营业' },
    { bg: ['#000000', '#141414'], fg: '#00e5ff', t: '新闻快报   上证指数 +0.9%   上海 多云   ', s: '', scroll: true },
  ],
};
function adTexture(ad) {
  const cv = document.createElement('canvas'); cv.width = ad.scroll ? 1024 : 512; cv.height = ad.scroll ? 128 : 256;
  const x = cv.getContext('2d'), W = cv.width, H = cv.height;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, ad.bg[0]); g.addColorStop(1, ad.bg[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const font = (px) => `900 ${px}px "Noto Sans", "Hiragino Sans", "Microsoft YaHei", "Arial Black", sans-serif`;
  x.textBaseline = 'middle'; x.fillStyle = ad.fg;
  if (ad.scroll) { x.font = font(70); x.textAlign = 'left'; x.fillText(ad.t, 10, H / 2 + 4); }
  else {
    // formes graphiques en fond pour éviter l'effet « texte sur aplat »
    x.globalAlpha = 0.18; x.fillStyle = '#ffffff'; x.beginPath(); x.arc(W * 0.85, H * 0.2, H * 0.6, 0, 7); x.fill(); x.beginPath(); x.arc(W * 0.1, H * 1.0, H * 0.5, 0, 7); x.fill(); x.globalAlpha = 1;
    x.fillStyle = ad.fg; x.textAlign = 'center';
    let fs = 96; x.font = font(fs); while (x.measureText(ad.t).width > W - 40 && fs > 30) { fs -= 4; x.font = font(fs); }
    x.fillText(ad.t, W / 2, ad.s ? H * 0.42 : H / 2);
    if (ad.s) { let f2 = 34; x.font = font(f2); while (x.measureText(ad.s).width > W - 50 && f2 > 14) { f2 -= 2; x.font = font(f2); } x.globalAlpha = 0.9; x.fillText(ad.s, W / 2, H * 0.78); x.globalAlpha = 1; }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildCity(scene, root, T, quality) {
  const scrollers = [];
  const rand = rng(23);
  const CS = cityStyle(T.def), ST = CS.style;
  const OLD = ST === 'paris' || ST === 'old' || ST === 'tile' || ST === 'color' || ST === 'bazaar' || ST === 'chinaold';
  const BI = { paris: ST === 'paris' };
  // hauteur des immeubles selon le style : gratte-ciel, haussmannien, vieille ville, bazar bas
  const bh = () => ST === 'chinaold' ? 7 + rand() * 6 : ST === 'tower' ? (rand() < 0.35 ? 70 + rand() * 120 : 25 + rand() * 45) : ST === 'paris' ? 17 + rand() * 5 : ST === 'old' ? 12 + rand() * 10 : ST === 'tile' || ST === 'color' ? 9 + rand() * 9 : ST === 'bazaar' ? 6 + rand() * 7 : 10 + rand() * (rand() < 0.2 ? 70 : 30);
  const FACADE = { paris: [0xf1e6cf, 0xece0c4, 0xf5ecd8, 0xe8dabd], old: [0xc9b8a4, 0xb59c88, 0xd8c8b4, 0x9c7a64, 0xe2d4c0], tile: [0xf0dcc0, 0xe8c9a0, 0xf3e3c8, 0xd9b48c, 0xeed2b0], color: [0xff8fab, 0x7fd8e8, 0xffd166, 0x9de08a, 0xc9a0ff, 0xff9f68], bazaar: [0xdcc196, 0xd2b482, 0xe6cfa6, 0xc9a674], chinaold: [0xb8322a, 0xeae0cc, 0xa82e26, 0xd9c9a8], tower: [0x9fb4c8, 0xb8c4d0, 0x8a9cb4, 0xc8ccd4, 0x7f93ab] };
  const ROOF = { chinaold: (i) => [0x2f4a3e, 0x3a3a40, 0x34503f][i % 3], paris: () => 0x5b6676, old: (i) => [0x4a4a52, 0x5a4a44, 0x3e434c][i % 3], tile: (i) => [0xb4583c, 0xa8503a, 0xc0664a][i % 3], color: (i) => [0xb4583c, 0xa8503a][i % 2] };
  const dense = quality !== 'low';
  const night = !!T.def.da?.night;
  const fogC = night ? 0x1c0f33 : FOG;
  scene.fog = new THREE.Fog(fogC, night ? 120 : 180, night ? 1000 : 1300);
  scene.background = new THREE.Color(fogC);

  let sun;
  if (night) {
    // Nuit néon : lune froide, ambiance violette, l'essentiel de la lumière vient des néons et lampadaires
    root.add(new THREE.HemisphereLight(0x6a58b8, 0x140a24, 0.75));
    sun = new THREE.DirectionalLight(0x9db0ff, 0.9);
    const fill = new THREE.DirectionalLight(0xff3cc8, 0.35); fill.position.set(0.5, 0.5, 0.7); root.add(fill);
    root.add(makeSky([0.42, 0.14, 0.46], [0.13, 0.05, 0.25], [0.02, 0.02, 0.07], [0.06, 0.03, 0.1], [0.55, 0.35, 0.8]));
  } else {
    // Lumière de fin de journée : soleil bas orangé, ciel bleu-violet
    root.add(new THREE.HemisphereLight(0xc9b6ff, 0x3a3050, 1.15));
    sun = new THREE.DirectionalLight(0xffa070, 2.6);
    const fill = new THREE.DirectionalLight(0x6a8cff, 0.7); fill.position.set(0.5, 0.6, 0.7); root.add(fill);
    root.add(makeSky([1.0, 0.55, 0.42], [0.72, 0.28, 0.62], [0.06, 0.05, 0.26], [0.3, 0.22, 0.4], [1.0, 0.6, 0.35]));
  }
  sun.position.copy(SUN_DIR).multiplyScalar(200);
  root.add(sun, sun.target);

  let cx = 0, cz = 0, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < T.N; i++) {
    cx += T.px[i]; cz += T.pz[i];
    minX = Math.min(minX, T.px[i]); maxX = Math.max(maxX, T.px[i]); minZ = Math.min(minZ, T.pz[i]); maxZ = Math.max(maxZ, T.pz[i]);
  }
  cx /= T.N; cz /= T.N;

  // Sol de la ville
  {
    const g = new THREE.PlaneGeometry(3200, 3200, 240, 240); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x4a4258 }));
    m.userData.groundStep = 14; m.position.set(cx, -0.02, cz); m.receiveShadow = true; root.add(m);
    // anneau de sol jusqu'à l'horizon : avant, le sol s'arrêtait et l'on voyait le vide sous l'horizon (Adrien 13/12)
    const rg = new THREE.RingGeometry(1580, 9000, 72, 1); rg.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(rg, m.material); ring.position.set(cx, -0.06, cz); ring.userData.flat = true; root.add(ring);
  }
  // Trottoirs (entre le vibreur et le mur)
  {
    const pos = [], idx = [];
    const side = (a, b) => {
      const base = pos.length / 3;
      for (let i = 0; i <= T.N; i++) {
        const k = i % T.N;
        pos.push(T.px[k] + T.rx[k] * a, 0.12, T.pz[k] + T.rz[k] * a, T.px[k] + T.rx[k] * b, 0.12, T.pz[k] + T.rz[k] * b);
        if (i < T.N) { const o = base + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      }
    };
    side(T.half + 1.5, T.limit + 1.0); side(-T.limit - 1.0, -T.half - 1.5);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x9a90aa, side: THREE.DoubleSide }));
    m.receiveShadow = true; root.add(m);
  }

  // Piste + murs en béton (rayés corail) au bord du trottoir
  root.add(buildRoad(T, { wallA: 0xe6e0ee, wallB: 0xff5a3c, wallH: 1.3 }));

  const dummy = new THREE.Object3D();
  const instanced = (geo, mat, spots, fn, shadow = true) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const c = new THREE.Color();
    spots.forEach((p, i) => { dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn(dummy, p, i, c); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, c); });
    im.castShadow = shadow && quality !== 'low'; im.receiveShadow = true;
    root.add(im);
    return im;
  };
  const GAP = decorPlanFor(T.def.id)?.cityGap || 5; // recul des façades (Venise : place pour les canaux)
  const clearOf = (x, z, r) => Math.abs(queryTrack(T, x, z).lat) > T.limit + GAP - 0.5 + r;

  // Immeubles : une rangée de chaque côté du boulevard + remplissage des pâtés de maisons
  const blds = [];
  // Rio : une partie du circuit bordée de favelas, baie et mornes en fond (immersion, Adrien 13/12)
  const inFav = isRio(T.def.id) ? favelaStrip(root, T, quality, rand, ...(decorPlanFor(T.def.id)?.favela || [])) : null;
  if (isRio(T.def.id)) buildRioBackdrop(root, T, quality, { bay: true });
  const tryAdd = (x, z, w, d, h, rot) => {
    if (inFav && inFav(x, z)) return;
    const r = Math.hypot(w, d) / 2;
    if (!clearOf(x, z, r)) return;
    for (const b of blds) if ((b[0] - x) ** 2 + (b[1] - z) ** 2 < ((r + b[5]) * 0.8) ** 2) return;
    blds.push([x, z, w, d, h, r, rot]);
    return true;
  };
  const front = []; // immeubles du premier rang (façade sur la piste)
  for (let i = 0; i < T.N; i += 7) {
    for (const s of [-1, 1]) {
      const w = 10 + rand() * 10, d = 10 + rand() * 12, h = bh();
      const lat = s * (T.limit + GAP + d / 2 + rand() * 3); // marge avec la barrière : jamais d'immeuble au bord de la route (Adrien 13/12)
      if (tryAdd(T.px[i] + T.rx[i] * lat, T.pz[i] + T.rz[i] * lat, w, d, h, T.heading[i])) front.push({ b: blds[blds.length - 1], i, s, lat });
    }
  }
  if (biomeFor(T.def).house === 'favela') buildFavelaHills(root, (minX + maxX) / 2, (minZ + maxZ) / 2, Math.max(maxX - minX, maxZ - minZ) / 2, quality, rand);
  const fillN = dense ? 900 : 400;
  for (let j = 0; j < fillN; j++) {
    const x = minX - 160 + rand() * (maxX - minX + 320), z = minZ - 160 + rand() * (maxZ - minZ + 320);
    tryAdd(x, z, 12 + rand() * 14, 12 + rand() * 14, ST === 'neon' ? 8 + rand() * 40 : bh() * (ST === 'tower' ? 0.8 : 0.95), Math.round(rand() * 4) * Math.PI / 2);
  }
  {
    const tex = facadeTextures(OLD);
    const side = new THREE.MeshLambertMaterial({ map: tex.map, emissive: 0xffc890, emissiveMap: tex.emissive, emissiveIntensity: OLD ? (night ? 0.8 : 0.35) : night ? 1.3 : 0.9 });
    const roof = new THREE.MeshLambertMaterial({ color: OLD ? 0x4a5466 : 0x3c3448 });
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
    instanced(g, [side, side, roof, roof, side, side], blds, (o, [x, z, w, d, h, , rot], i, c) => {
      o.position.set(x, 0, z); o.scale.set(w, h, d); o.rotation.set(0, rot, 0);
      const F = FACADE[ST] || [0xffd6c2, 0xc8b8ff, 0xa8e6e0, 0xffe3a3, 0xf2c4de, 0xd8d0e8]; c.setHex(F[i % F.length]); if (night) c.multiplyScalar(0.42);
    });
    // Vieille ville : toits mansardés en ardoise (Paris) ou toits de tuiles
    if (ROOF[ST]) {
      const mg = new THREE.CylinderGeometry(0.36, 0.5, 1, 4, 1); mg.rotateY(Math.PI / 4); mg.translate(0, 0.5, 0);
      instanced(mg, new THREE.MeshLambertMaterial({ flatShading: true }), blds, (o, [x, z, w, d, h, , rot], i, c) => {
        o.position.set(x, h, z); o.scale.set(w * 1.41, BI.paris ? 4.5 : ST === 'old' ? 4 : 3, d * 1.41); o.rotation.set(0, rot, 0);
        c.setHex(ROOF[ST](i)); if (night) c.multiplyScalar(0.5);
      });
    }
  }

  // Écrans géants façon Times Square : publicités lumineuses sur les façades du premier rang
  if (ADS[T.def.id]) {
    const list = ADS[T.def.id], groups = list.map(() => []);
    let n = 0;
    for (const f of front) {
      const [x, z, w, d, h, , rot] = f.b;
      if (h < 24 || rand() > 0.8) continue;
      const rx = T.rx[f.i], rz = T.rz[f.i];
      const lx = Math.cos(rot), lz = -Math.sin(rot), fx = Math.sin(rot), fz = Math.cos(rot);
      const ext = Math.abs(rx * lx + rz * lz) * w / 2 + Math.abs(rx * fx + rz * fz) * d / 2;
      const face = Math.abs(f.lat) - ext - 0.25, sw = Math.min(w * 0.85, 16), sh = sw * (0.5 + rand() * 0.25);
      const y = 7 + rand() * Math.max(2, Math.min(h - sh - 4, 26));
      groups[n++ % list.length].push([T.px[f.i] + rx * f.s * face, T.pz[f.i] + rz * f.s * face, Math.atan2(-rx * f.s, -rz * f.s), y, sw, sh]);
    }
    list.forEach((ad, k) => {
      if (!groups[k].length) return;
      const tex = adTexture(ad); tex.wrapS = THREE.RepeatWrapping;
      const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(night ? 1.25 : 1.05, night ? 1.25 : 1.05, night ? 1.25 : 1.05) });
      if (ad.scroll) scrollers.push(tex);
      instanced(new THREE.PlaneGeometry(1, 1), m, groups[k], (o, [x, z, a, y, sw, sh], i, c) => { o.position.set(x, y + sh / 2, z); o.rotation.set(0, a, 0); o.scale.set(sw, sh, 1); c.setHex(0xffffff); }, false);
      // cadre sombre derrière l'écran
      instanced(new THREE.BoxGeometry(1, 1, 0.4), new THREE.MeshLambertMaterial({ color: 0x15151c }), groups[k], (o, [x, z, a, y, sw, sh], i, c) => { o.position.set(x - Math.sin(a) * 0.25, y + sh / 2, z - Math.cos(a) * 0.25); o.rotation.set(0, a, 0); o.scale.set(sw + 0.8, sh + 0.8, 1); c.setHex(0xffffff); }, false);
    });
  }

  // Enseignes néon sur les façades côté piste
  {
    const signs = [];
    // une enseigne seulement sur la façade d'un vrai immeuble du premier rang (sinon elle flottait en l'air, Adrien 13/12)
    const every = Math.max(1, Math.round((OLD ? 41 : ST === 'tower' ? 17 : 23) / 7));
    front.forEach((f, k) => {
      if (k % every) return; const { b, i, s, lat } = f, face = lat - s * (b[3] / 2 + 0.25), y = Math.min(5 + (i % 5) * 2, b[4] - 2);
      if (y < 3.5) return;
      signs.push([T.px[i] + T.rx[i] * face, T.pz[i] + T.rz[i] * face, T.heading[i], y]);
    });
    const NEON = ['#ff3c8a', '#3cf0ff', '#ffc93c', '#9d5cff', '#5cff9d'];
    if (CS.words) {
      // enseignes écrites dans la langue du pays (une texture et un appel de dessin par mot)
      CS.words.forEach((word, k) => {
        const list = signs.filter((_, i) => i % CS.words.length === k);
        if (!list.length) return;
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
        const x = cv.getContext('2d'), col = NEON[k % NEON.length];
        x.fillStyle = OLD ? '#2a1c14' : '#10081c'; x.fillRect(0, 0, 512, 128);
        x.strokeStyle = col; x.lineWidth = 6; x.strokeRect(6, 6, 500, 116);
        let fs = 82; x.font = `bold ${fs}px "Noto Sans", "Hiragino Sans", "Microsoft YaHei", "Nirmala UI", sans-serif`;
        while (x.measureText(word).width > 470 && fs > 30) { fs -= 4; x.font = `bold ${fs}px "Noto Sans", "Hiragino Sans", "Microsoft YaHei", "Nirmala UI", sans-serif`; }
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = col; x.shadowBlur = 18; x.fillStyle = OLD ? '#ffe2a8' : '#ffffff';
        x.fillText(word, 256, 66); x.shadowBlur = 0; x.fillStyle = col; x.globalAlpha = 0.35; x.fillText(word, 256, 66);
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        const face = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(night ? 1.5 : 1.15, night ? 1.5 : 1.15, night ? 1.5 : 1.15) });
        const edge = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
        instanced(new THREE.BoxGeometry(5.6, 1.4, 0.3), [edge, edge, edge, edge, face, face], list, (o, [px, pz, h, y], i, c) => {
          o.position.set(px, y, pz); o.rotation.set(0, h + Math.PI / 2, 0); o.scale.set(1, 1, 1); c.setHex(0xffffff);
        }, false);
      });
    } else instanced(new THREE.BoxGeometry(5, 1.2, 0.3), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), signs, (o, [x, z, h, y], i, c) => {
      o.position.set(x, y, z); o.rotation.set(0, h + Math.PI / 2, 0); o.scale.set(1, 1, 1);
      c.setHex([0xff3c8a, 0x3cf0ff, 0xffc93c, 0x9d5cff, 0x5cff9d][i % 5]).multiplyScalar(night ? 2 : 1.4);
    }, false);
  }

  // Palmiers d'avenue (quelques-uns, aux angles)
  {
    const palms = [];
    for (let i = 0; i < T.N; i += 11) if (Math.abs(T.curv[i]) > 0.02) {
      const s = T.curv[i] > 0 ? -1 : 1, lat = s * (T.limit + 6.5); // couronne de ~4 m : à +3,2 m elle couvrait la barrière dans les virages serrés (14/12)
      const x = T.px[i] + T.rx[i] * lat, z = T.pz[i] + T.rz[i] * lat;
      if (clearOf(x, z, 1.5)) palms.push([x, z]);
    }
    const trunk = new THREE.CylinderGeometry(0.18, 0.3, 8, 5); trunk.translate(0, 4, 0);
    const tIm = instanced(trunk, new THREE.MeshLambertMaterial({ color: 0x8a5a3c, flatShading: true }), palms, (o, [x, z], i, c) => { o.position.set(x, 0, z); o.rotation.set(0.05, i, 0); o.scale.set(1, 1, 1); c.setHex(0x8a5a3c); });
    const crown = new THREE.IcosahedronGeometry(2.2, 0); crown.scale(1.4, 0.45, 1.4); crown.translate(0, 8.2, 0);
    const tk = ['paris', 'old', 'tower'].includes(ST) ? 'arbre' : /colisee|venise/.test(T.def.id) ? 'cypres' : 'palmier';
    tIm.userData.prop = { url: `assets/props/${tk}.glb`, height: { arbre: 8, cypres: 10, palmier: 9.5 }[tk], upright: true, also: [instanced(crown, new THREE.MeshLambertMaterial({ color: 0x3f9b4a, flatShading: true }), palms, (o, [x, z], i, c) => { o.position.set(x, 0, z); o.rotation.set(0, i, 0); o.scale.set(1, 1, 1); c.setHex(0x3f9b4a); })] };
  }

  const seaU = { uTime: { value: 0 } };
  // bandeaux défilants (infos, cours de bourse) : animés via le temps de la mer
  if (scrollers.length) { let last = 0; Object.defineProperty(seaU.uTime, 'value', { get: () => last, set: (t) => { last = t; for (const tx of scrollers) tx.offset.x = (t * 0.06) % 1; } }); }
  return { sun, seaUniforms: seaU, center: [cx, cz] };
}
