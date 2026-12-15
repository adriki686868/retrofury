// Stickers des voitures : dessins originaux (style néon rétro) tracés à la volée dans un petit canvas,
// puis projetés sur la carrosserie (DecalGeometry). Aucune image à télécharger, et des textures légères
// (512 × 256 au plus, une seule copie par dessin, partagée par toutes les voitures) : règle mémoire graphique.
//
// Convention des dessins « de flanc » : l'avant de la voiture est à GAUCHE du canvas (u = 0).
// Les dessins dirigés (dir) sont retournés sur l'autre flanc pour partir de l'avant des deux côtés ;
// les textes et chiffres ne le sont jamais (ils restent lisibles).
import * as THREE from 'three';

// Où poser chaque dessin :
//  side     : au milieu de chaque flanc (portière)
//  long     : bande sur toute la longueur des flancs
//  top      : bandes sur le capot, le toit et le coffre (vue de dessus)
//  hood     : sur le capot seulement
// glow = intensité de lumière propre (les néons se voient aussi la nuit)
export const STICKER_LOOK = {
  numero: [{ at: 'side', tex: 'numero', w: 0.3 }],
  bandes: [{ at: 'top', tex: 'bandes' }],
  flammes: [{ at: 'side', tex: 'flammes', w: 0.6, h: 0.34, free: true, dir: true }],
  eclair: [{ at: 'side', tex: 'eclair', w: 0.42, dir: true }],
  etoile: [{ at: 'side', tex: 'etoile', w: 0.3 }],
  soleil: [{ at: 'side', tex: 'soleil', w: 0.34 }],
  damier: [{ at: 'side', tex: 'damier', w: 0.6, h: 0.32, free: true }],
  chevrons: [{ at: 'side', tex: 'chevrons', w: 0.34, dir: true, glow: 0.6 }],
  vague: [{ at: 'long', tex: 'vague', dir: true, glow: 0.9 }],
  palmiers: [{ at: 'side', tex: 'palmiers', w: 0.4, glow: 0.25 }],
  griffes: [{ at: 'side', tex: 'griffes', w: 0.36, dir: true, glow: 0.9 }],
  horizon: [{ at: 'side', tex: 'horizon', w: 0.46, glow: 0.45 }],
  circuit: [{ at: 'long', tex: 'circuit', dir: true, glow: 1 }],
  eclats: [{ at: 'long', tex: 'eclats', dir: true, glow: 0.5 }],
  capot: [{ at: 'hood', tex: 'capot', glow: 0.4 }],
  filets: [{ at: 'top', tex: 'filets', glow: 1.1 }],
  etoiles: [{ at: 'long', tex: 'etoiles', dir: true, glow: 1 }],
  num88: [{ at: 'side', tex: 'num88', w: 0.32, glow: 1.1 }],
  logo: [{ at: 'side', tex: 'logo', w: 0.5, glow: 0.7 }],
  idole: [{ at: 'side', tex: 'idole', w: 0.56, glow: 0.8 }],
  livree: [{ at: 'long', tex: 'livree', dir: true, glow: 0.6, h: 0.3 }, { at: 'top', tex: 'filets', glow: 1.1 }],
};

// Trophées du défi de la semaine (sem2026_51…) : un dessin par semaine, couleurs tirées de la semaine
const isTrophy = (id) => /^sem\d{4}_\d{2}$/.test(id || '');
const lookOf = (id) => STICKER_LOOK[id] || (isTrophy(id) ? [{ at: 'side', tex: id, w: 0.44, glow: 0.9 }] : null);
const drawOf = (id) => DRAW[id] || (isTrophy(id) ? (g, W, H) => trophy(g, W, H, id) : () => {});

// taille du canvas de chaque dessin (512 × 256 par défaut)
const TEX_SIZE = { bandes: [256, 512], filets: [256, 512], capot: [256, 256], vague: [1024, 96], circuit: [1024, 96], eclats: [1024, 96], etoiles: [1024, 96], livree: [1024, 128] };
const cache = new Map();
const NEON = { rose: '#ff3fd2', cyan: '#3ff4ff', jaune: '#ffe14a', corail: '#ff5a3c', violet: '#8b3dff', nuit: '#2a1433', creme: '#fff3e0' };

/** Texture d'un dessin (créée une seule fois). */
export function stickerTexture(id) {
  if (cache.has(id)) return cache.get(id);
  const [W, H] = TEX_SIZE[id] || [512, 256];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  drawOf(id)(g, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  cache.set(id, t);
  // texte : si la police du jeu n'est pas encore là, on redessine dès qu'elle arrive (sinon police par défaut figée)
  if (needsFont(id) && document.fonts && !document.fonts.check(FONT)) document.fonts.load(FONT).then(() => { g.clearRect(0, 0, W, H); drawOf(id)(g, W, H); t.needsUpdate = true; thumbs.delete(id); }, () => {});
  return t;
}

/** Vignette (image) d'un sticker pour les menus du garage : le canvas du dessin, réduit. */
const thumbs = new Map();
export function stickerThumb(id) {
  if (thumbs.has(id)) return thumbs.get(id);
  const look = lookOf(id); if (!look) return '';
  const src = stickerTexture(look[0].tex).image, c = document.createElement('canvas');
  c.width = 96; c.height = 64;
  // bandes très longues : on montre l'avant du dessin (sinon un simple trait)
  const sw = Math.min(src.width, src.height * 2.2), sh = src.height;
  const g = c.getContext('2d'), k = Math.min(c.width / sw, c.height / sh) * 0.94;
  g.drawImage(src, 0, 0, sw, sh, (c.width - sw * k) / 2, (c.height - sh * k) / 2, sw * k, sh * k);
  const u = c.toDataURL(); thumbs.set(id, u);
  return u;
}

// ---------- dessins ----------
const star = (g, cx, cy, r1, r2, n = 5, rot = -Math.PI / 2) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = rot + (i * Math.PI) / n; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); };
const glow = (g, col, blur) => { g.shadowColor = col; g.shadowBlur = blur; };
const noGlow = (g) => { g.shadowBlur = 0; g.shadowColor = 'transparent'; };
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
// petit générateur pseudo-aléatoire fixe (mêmes dessins à chaque chargement)
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
// demi-soleil rayé façon couchant rétro
function sunset(g, cx, cy, r, top = NEON.jaune, bot = NEON.rose, bands = 5) {
  g.save();
  const gr = g.createLinearGradient(0, cy - r, 0, cy); gr.addColorStop(0, top); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.closePath(); g.fill();
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < bands; k++) { const y = cy - r * 0.55 + (k / bands) * r * 0.55 + k * k * r * 0.012; g.fillRect(cx - r - 2, y, r * 2 + 4, r * (0.03 + k * 0.016)); }
  g.restore();
}

const DRAW = {
  bandes(g, W, H) { g.fillStyle = '#ffffff'; g.fillRect(52, 0, 58, H); g.fillRect(146, 0, 58, H); },
  numero(g, W, H) {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(W / 2, H / 2, 112, 0, Math.PI * 2); g.fill();
    g.lineWidth = 10; g.strokeStyle = '#111'; g.stroke();
    g.fillStyle = '#111'; g.font = 'bold 150px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('7', W / 2, H / 2 + 8);
  },
  flammes(g, W, H) {
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#fff36a'); gr.addColorStop(0.5, '#ff8a1c'); gr.addColorStop(1, 'rgba(230,30,30,0)');
    g.fillStyle = gr;
    for (let k = 0; k < 5; k++) { const y = 40 + k * 44; g.beginPath(); g.moveTo(0, y - 18); g.bezierCurveTo(W * 0.4, y - 40, W * 0.55, y + 10, W * (0.75 + 0.05 * (k % 2)), y - 6); g.bezierCurveTo(W * 0.5, y + 30, W * 0.3, y + 26, 0, y + 22); g.fill(); }
  },
  eclair(g) {
    g.fillStyle = '#ffe14a'; g.strokeStyle = '#1a1020'; g.lineWidth = 8;
    poly(g, [[30, 150], [250, 70], [230, 125], [480, 60], [270, 190], [290, 135], [30, 200]]); g.fill(); g.stroke();
  },
  etoile(g, W, H) { g.fillStyle = '#ffffff'; star(g, W / 2, H / 2 + 6, 120, 50); g.fill(); g.lineWidth = 8; g.strokeStyle = '#1a1020'; g.stroke(); },
  soleil(g, W, H) { sunset(g, W / 2, H / 2 + 50, 110); },
  damier(g) { for (let x = 0; x < 16; x++) for (let y = 0; y < 3; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 32, 80 + y * 32, 32, 32); } },

  // --- nouveaux dessins néon rétro (originaux) ---
  // Chevrons de vitesse : trois pointes vers l'avant, du jaune au corail
  chevrons(g, W, H) {
    for (let k = 0; k < 3; k++) {
      const x = 60 + k * 130, a = 1 - k * 0.22;
      const gr = g.createLinearGradient(x, 0, x + 150, 0); gr.addColorStop(0, NEON.jaune); gr.addColorStop(1, NEON.corail);
      g.globalAlpha = a; glow(g, NEON.corail, 18); g.fillStyle = gr;
      poly(g, [[x, H / 2], [x + 90, 30], [x + 150, 30], [x + 60, H / 2], [x + 150, H - 30], [x + 90, H - 30]]); g.fill();
    }
    g.globalAlpha = 1; noGlow(g);
  },
  // Vague néon : deux ondes rose et turquoise qui s'amortissent vers l'arrière
  vague(g, W, H) {
    for (const [col, ph, lw] of [[NEON.cyan, 0, 9], [NEON.rose, Math.PI * 0.7, 7]]) {
      g.beginPath();
      for (let x = 0; x <= W; x += 6) { const t = x / W, amp = (H * 0.32) * (1 - t * 0.65); g.lineTo(x, H / 2 + Math.sin(t * Math.PI * 5 + ph) * amp); }
      glow(g, col, 16); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.stroke();
      noGlow(g); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = lw * 0.3; g.stroke();
    }
  },
  // Palmiers au couchant : soleil rayé et trois palmiers en ombre chinoise
  palmiers(g, W, H) {
    sunset(g, W / 2, H - 28, 118, '#ffd35a', '#ff3f8e', 6);
    g.fillStyle = NEON.nuit; g.fillRect(W / 2 - 150, H - 30, 300, 8);
    const palm = (x, h, lean) => {
      g.strokeStyle = NEON.nuit; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, H - 26); g.quadraticCurveTo(x + lean * 0.3, H - 26 - h * 0.6, x + lean, H - 26 - h); g.stroke();
      const tx = x + lean, ty = H - 26 - h;
      g.fillStyle = NEON.nuit;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI + (i / 6) * Math.PI + (i % 2 ? 0.15 : -0.1), L = 52 + (i % 3) * 8;
        const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.55 + 18;
        g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.6 - 14, ex, ey);
        g.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.6 - 2, tx, ty + 4); g.fill();
      }
    };
    palm(W / 2 - 96, 150, -18); palm(W / 2 + 70, 185, 22); palm(W / 2 + 120, 110, 30);
  },
  // Griffes néon : trois entailles qui partent de l'avant
  griffes(g, W, H) {
    for (let k = 0; k < 3; k++) {
      const y0 = 50 + k * 58, x0 = 40 + k * 14;
      const path = () => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + 220, y0 - 30, x0 + 430, y0 + 36); g.quadraticCurveTo(x0 + 220, y0 + 2, x0, y0 + 20); g.closePath(); };
      glow(g, NEON.rose, 22); g.fillStyle = NEON.rose; path(); g.fill();
      noGlow(g); g.fillStyle = 'rgba(255,240,255,.9)'; g.save(); g.translate(0, 5); g.scale(1, 0.92); path(); g.restore();
      g.beginPath(); g.moveTo(x0 + 20, y0 + 8); g.quadraticCurveTo(x0 + 220, y0 - 14, x0 + 400, y0 + 32); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
    }
  },
  // Horizon synthwave : soleil, grille en perspective, bords fondus
  horizon(g, W, H) {
    const hy = H * 0.56;
    const sky = g.createLinearGradient(0, 0, 0, hy); sky.addColorStop(0, '#1a0b33'); sky.addColorStop(1, '#6b1a6e');
    g.fillStyle = sky; g.fillRect(0, 0, W, hy);
    g.fillStyle = '#12061f'; g.fillRect(0, hy, W, H - hy);
    sunset(g, W / 2, hy, 92, '#ffe25a', '#ff2f8a', 5);
    glow(g, NEON.rose, 8); g.strokeStyle = NEON.rose; g.lineWidth = 2.5;
    for (let i = -10; i <= 10; i++) { g.beginPath(); g.moveTo(W / 2 + i * 14, hy); g.lineTo(W / 2 + i * 70, H); g.stroke(); }
    for (let k = 0; k < 6; k++) { const y = hy + (H - hy) * ((k + 1) / 6) ** 1.8; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = NEON.cyan; g.lineWidth = 3; glow(g, NEON.cyan, 10); g.beginPath(); g.moveTo(0, hy); g.lineTo(W, hy); g.stroke();
    noGlow(g);
    // bords fondus (ovale) : le dessin s'arrête net dans un ovale cerclé de turquoise
    const ov = () => { g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - 6, H / 2 - 6, 0, 0, Math.PI * 2); };
    g.globalCompositeOperation = 'destination-in'; ov(); g.fillStyle = '#000'; g.fill();
    g.globalCompositeOperation = 'source-over';
    ov(); glow(g, NEON.cyan, 10); g.strokeStyle = NEON.cyan; g.lineWidth = 5; g.stroke(); noGlow(g);
  },
  // Circuit imprimé : pistes turquoise avec coudes à 45° et pastilles
  circuit(g, W, H) {
    const r = rng(7);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < 7; k++) {
      let x = r() * 60, y = 14 + (k / 6) * (H - 28);
      const pts = [[x, y]];
      while (x < W * (0.55 + r() * 0.45)) {
        x += 40 + r() * 110; pts.push([x, y]);
        if (r() < 0.6) { const ny = Math.max(10, Math.min(H - 10, y + (r() < 0.5 ? -1 : 1) * (10 + r() * 22))); x += Math.abs(ny - y); y = ny; pts.push([x, y]); }
      }
      glow(g, NEON.cyan, 10); g.strokeStyle = k % 3 === 1 ? NEON.rose : NEON.cyan; g.lineWidth = 4;
      g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
      const [ex, ey] = pts[pts.length - 1];
      g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(ex, ey, 7, 0, Math.PI * 2); g.fill();
      noGlow(g); g.fillStyle = '#12061f'; g.beginPath(); g.arc(ex, ey, 3, 0, Math.PI * 2); g.fill();
    }
  },
  // Éclats de prisme : triangles turquoise, rose et jaune, serrés à l'avant
  eclats(g, W, H) {
    const r = rng(11), cols = [NEON.cyan, NEON.rose, NEON.jaune, NEON.violet];
    for (let i = 0; i < 70; i++) {
      const t = r() ** 1.8, x = t * W, y = H * (0.1 + r() * 0.8), s = (1 - t) * 34 + 8, a = r() * Math.PI * 2;
      g.globalAlpha = 0.95 - t * 0.6; g.fillStyle = cols[i % cols.length]; glow(g, g.fillStyle, 8);
      poly(g, [0, 1, 2].map((j) => [x + Math.cos(a + j * 2.1 + r() * 0.5) * s, y + Math.sin(a + j * 2.1) * s * 0.8])); g.fill();
    }
    g.globalAlpha = 1; noGlow(g);
  },
  // Soleil sur le capot (vue de dessus, avant de la voiture en HAUT du canvas)
  capot(g, W, H) {
    g.save(); g.translate(W / 2, H / 2); g.rotate(Math.PI); g.translate(-W / 2, -H / 2); // couchant vu depuis le pare-brise
    sunset(g, W / 2, H * 0.78, 108, '#ffe25a', '#ff2f8a', 6);
    glow(g, NEON.cyan, 10); g.strokeStyle = NEON.cyan; g.lineWidth = 4;
    g.beginPath(); g.moveTo(10, H * 0.78 + 8); g.lineTo(W - 10, H * 0.78 + 8); g.stroke(); noGlow(g);
    g.restore();
  },
  // Double filet néon (capot, toit, coffre) : deux fins traits turquoise et un rose au centre
  filets(g, W, H) {
    for (const [x, col, lw] of [[78, NEON.cyan, 10], [W - 78, NEON.cyan, 10], [W / 2, NEON.rose, 6]]) {
      glow(g, col, 14); g.fillStyle = col; g.fillRect(x - lw / 2, 0, lw, H);
      noGlow(g); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x - lw / 6, 0, lw / 3, H);
    }
  },
  // Pluie d'étoiles : scintillements qui s'éparpillent vers l'arrière
  etoiles(g, W, H) {
    const r = rng(23);
    for (let i = 0; i < 90; i++) {
      const t = r() ** 1.6, x = t * W, y = H * (0.12 + r() * 0.76), s = (1 - t) * 16 + 4;
      g.globalAlpha = 1 - t * 0.7; const col = i % 4 === 0 ? NEON.rose : i % 3 === 0 ? NEON.jaune : '#ffffff';
      glow(g, i % 2 ? NEON.cyan : NEON.rose, 10); g.fillStyle = col; star(g, x, y, s, s * 0.22, 4, 0); g.fill();
    }
    g.globalAlpha = 1; noGlow(g);
  },
  // Numéro 88 en tube néon
  num88(g, W, H) {
    g.lineJoin = 'round';
    g.fillStyle = 'rgba(18,6,31,.75)'; g.beginPath(); g.arc(W / 2, H / 2, 112, 0, Math.PI * 2); g.fill();
    glow(g, NEON.rose, 18); g.strokeStyle = NEON.rose; g.lineWidth = 8; g.stroke();
    g.font = '900 140px "Retro Sport", "Russo One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    glow(g, NEON.cyan, 20); g.strokeStyle = NEON.cyan; g.lineWidth = 9; g.strokeText('88', W / 2, H / 2 + 6);
    noGlow(g); g.strokeStyle = '#eaffff'; g.lineWidth = 3; g.strokeText('88', W / 2, H / 2 + 6);
  },
  // Logo du jeu : RETROFURY en italique, dégradé coucher de soleil, halo turquoise, traits de vitesse
  logo(g, W, H) {
    g.font = 'italic 900 70px "Retro Sport", "Russo One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const gr = g.createLinearGradient(0, H / 2 - 44, 0, H / 2 + 40); gr.addColorStop(0, '#fff7c2'); gr.addColorStop(0.45, NEON.jaune); gr.addColorStop(0.55, '#ff8a3c'); gr.addColorStop(1, NEON.rose);
    g.save(); g.translate(W / 2, H / 2 - 10); g.transform(1, 0, -0.18, 1, 0, 0);
    glow(g, NEON.cyan, 18); g.lineWidth = 10; g.strokeStyle = NEON.nuit; g.strokeText('RETROFURY', 0, 0);
    noGlow(g); g.fillStyle = gr; g.fillText('RETROFURY', 0, 0);
    g.restore();
    glow(g, NEON.cyan, 10); g.fillStyle = NEON.cyan;
    for (let k = 0; k < 3; k++) g.fillRect(40 + k * 30, H / 2 + 52 + k * 12, W - 80 - k * 90, 5);
    noGlow(g);
  },
  // Idole : silhouette de rockeur au pied de micro, sous un projecteur, et le mot IDOLE en néon
  // (silhouette générique : aucun visage, aucun nom, aucun logo)
  idole(g, W, H) {
    // projecteur : halo turquoise derrière le chanteur
    const sp = g.createRadialGradient(118, 118, 10, 118, 118, 120); sp.addColorStop(0, 'rgba(63,244,255,.55)'); sp.addColorStop(0.6, 'rgba(139,61,255,.25)'); sp.addColorStop(1, 'rgba(139,61,255,0)');
    g.fillStyle = sp; g.beginPath(); g.arc(118, 118, 120, 0, Math.PI * 2); g.fill();
    // silhouette dessinée à part, puis posée deux fois : rose flou (liseré néon) et nuit par-dessus
    const c = document.createElement('canvas'); c.width = W; c.height = H; const s = c.getContext('2d');
    s.fillStyle = '#000'; s.strokeStyle = '#000'; s.lineCap = 'round'; s.lineJoin = 'round';
    const line = (w, pts) => { s.lineWidth = w; s.beginPath(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.stroke(); };
    // jambes écartées, penché en arrière
    line(17, [[110, 150], [96, 196], [74, 238]]); line(17, [[120, 150], [148, 186], [156, 238]]);
    s.beginPath(); s.ellipse(70, 240, 15, 6, 0, 0, Math.PI * 2); s.fill(); s.beginPath(); s.ellipse(162, 240, 15, 6, 0, 0, Math.PI * 2); s.fill();
    // buste (veste ouverte) et tête renversée, coiffure en banane
    s.beginPath(); s.moveTo(100, 156); s.lineTo(132, 156); s.lineTo(122, 92); s.lineTo(92, 86); s.closePath(); s.fill();
    line(15, [[112, 90], [104, 74]]);
    s.beginPath(); s.ellipse(100, 60, 15, 18, -0.45, 0, Math.PI * 2); s.fill();
    s.beginPath(); s.ellipse(102, 44, 17, 10, -0.2, 0, Math.PI * 2); s.fill(); // banane arrondie
    s.beginPath(); s.moveTo(92, 138); s.lineTo(80, 162); s.lineTo(100, 156); s.closePath(); s.fill(); s.beginPath(); s.moveTo(130, 138); s.lineTo(144, 160); s.lineTo(130, 156); s.closePath(); s.fill(); // pans de veste
    // bras : un sur le pied de micro, l'autre levé vers le ciel
    line(12, [[118, 96], [140, 96], [152, 74]]);
    line(12, [[96, 92], [74, 64], [64, 26]]); s.beginPath(); s.arc(63, 22, 7, 0, Math.PI * 2); s.fill();
    // pied de micro incliné vers la bouche + micro
    line(5, [[176, 240], [150, 72]]); line(5, [[150, 72], [124, 56]]);
    s.beginPath(); s.ellipse(120, 54, 8, 5, -0.5, 0, Math.PI * 2); s.fill();
    line(4, [[160, 240], [192, 240]]);
    const tint = (col) => { const t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, W, H); return t; };
    glow(g, NEON.rose, 14); const pink = tint(NEON.rose); g.drawImage(pink, 0, 0); g.drawImage(pink, 0, 0); noGlow(g);
    const dark = tint(NEON.nuit); g.drawImage(dark, -1.5, 0); g.drawImage(dark, 1.5, 0);
    g.drawImage(tint(NEON.nuit), 0, -1.5);
    // petites étoiles autour du bras levé
    g.fillStyle = NEON.jaune; glow(g, NEON.jaune, 8); star(g, 40, 30, 8, 3, 4, 0); g.fill(); star(g, 84, 16, 5, 2, 4, 0); g.fill(); noGlow(g);
    // IDOLE en tube néon
    g.font = 'italic 900 78px "Retro Sport", "Russo One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(358, 122); g.transform(1, 0, -0.15, 1, 0, 0);
    glow(g, NEON.rose, 22); g.strokeStyle = NEON.rose; g.lineWidth = 9; g.strokeText('IDOLE', 0, 0);
    noGlow(g); g.strokeStyle = '#ffe6fb'; g.lineWidth = 3; g.strokeText('IDOLE', 0, 0);
    g.restore();
    glow(g, NEON.cyan, 10); g.fillStyle = NEON.cyan; g.fillRect(232, 172, 252, 5); g.fillRect(262, 186, 192, 4); noGlow(g);
  },
  // Livrée complète : grande vague dégradée turquoise → rose sur tout le flanc
  livree(g, W, H) {
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, NEON.cyan); gr.addColorStop(0.55, NEON.violet); gr.addColorStop(1, NEON.rose);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, H * 0.15);
    g.bezierCurveTo(W * 0.3, H * 0.05, W * 0.55, H * 0.75, W, H * 0.4); g.lineTo(W, H * 0.62);
    g.bezierCurveTo(W * 0.6, H * 1.0, W * 0.3, H * 0.4, 0, H * 0.75); g.closePath(); g.fill();
    glow(g, NEON.jaune, 10); g.strokeStyle = NEON.jaune; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, H * 0.88); g.bezierCurveTo(W * 0.3, H * 0.5, W * 0.6, H * 1.1, W, H * 0.75); g.stroke();
    noGlow(g);
  },
};

// ---------- pose sur la carrosserie ----------
let DecalGeometry = null;
const geoCache = new Map(); // `${modèle}|${sticker}` → géométries des décalcomanies (partagées par toutes les voitures identiques)
const matCache = new Map();
function stickerMat(p) {
  const k = p.tex + '|' + (p.glow || 0);
  if (matCache.has(k)) return matCache.get(k);
  const map = stickerTexture(p.tex);
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 0.28, metalness: 0.05, alphaTest: 0.02 }); mat.userData.shared = true;
  if (p.glow) { mat.emissive.set(0xffffff); mat.emissiveMap = map; mat.emissiveIntensity = p.glow * 0.55; }
  matCache.set(k, mat);
  return mat;
}
// Carrosserie peinte seulement : sur les modèles d'un seul tenant (Meshy), vitres, feux et pièces noires sont dans
// la même texture que la peinture. On garde les triangles dont la texture est « peinture » (même règle que le
// shader de teinte : clair et peu coloré), sinon un sticker du capot passait sur le pare-brise.
const paintGeo = new WeakMap();
function texSampler(tex) {
  const img = tex?.image; if (!img || !(img.width > 0)) return null;
  const c = document.createElement('canvas'), W = c.width = Math.min(512, img.width), H = c.height = Math.min(512, img.height);
  const g = c.getContext('2d', { willReadFrequently: true });
  try { g.drawImage(img, 0, 0, W, H); } catch { return null; }
  const d = g.getImageData(0, 0, W, H).data;
  return (u, v) => { // glTF : pas de retournement vertical
    const x = Math.min(W - 1, Math.max(0, Math.floor((u - Math.floor(u)) * W))), y = Math.min(H - 1, Math.max(0, Math.floor((v - Math.floor(v)) * H))), i = (y * W + x) * 4;
    return [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255];
  };
}
function isPaint([r, g, b], dark) {
  r **= 2.2; g **= 2.2; b **= 2.2; // texture sRGB → valeurs linéaires vues par le shader
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), lum = 0.299 * r + 0.587 * g + 0.114 * b, sat = (mx - mn) / Math.max(mx, 1e-3);
  return lum > (dark ? 0.12 : 0.36) && sat < 0.22;
}
function paintOnly(n) {
  const mt = n.material, geo = n.geometry;
  if (!mt?.userData?.tint || !mt.map || !geo.attributes.uv) return n;
  let pg = paintGeo.get(geo);
  if (pg === undefined) {
    pg = null;
    const sample = texSampler(mt.map);
    if (sample) {
      const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv, idx = geo.index, dark = !!mt.userData.darkPaint;
      const nTri = (idx ? idx.count : P.count) / 3, vi = (k) => (idx ? idx.getX(k) : k);
      const outP = [], outN = [];
      for (let t = 0; t < nTri; t++) {
        const a = vi(t * 3), b = vi(t * 3 + 1), c = vi(t * 3 + 2);
        const ua = UV.getX(a), va = UV.getY(a), ub = UV.getX(b), vb = UV.getY(b), uc = UV.getX(c), vc = UV.getY(c);
        if (!isPaint(sample((ua + ub + uc) / 3, (va + vb + vc) / 3), dark) || !isPaint(sample(ua, va), dark) || !isPaint(sample(ub, vb), dark) || !isPaint(sample(uc, vc), dark)) continue;
        for (const k of [a, b, c]) { outP.push(P.getX(k), P.getY(k), P.getZ(k)); if (N) outN.push(N.getX(k), N.getY(k), N.getZ(k)); }
      }
      if (outP.length) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(outP, 3));
        if (outN.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(outN, 3)); else g.computeVertexNormals();
        pg = new THREE.Mesh(g);
      }
    }
    paintGeo.set(geo, pg);
  }
  if (!pg) return n;
  pg.matrixWorld.copy(n.matrixWorld); // même place que la carrosserie
  return pg;
}
// Garde seulement les faces tournées vers le projecteur (sinon un flanc déborde sur le capot ou l'avant)
const _d = new THREE.Vector3();
function keepFacing(dg, rot) {
  const pos = dg.attributes.position, nor = dg.attributes.normal, uv = dg.attributes.uv;
  if (!pos?.count) { dg.dispose(); return null; }
  _d.set(0, 0, 1).applyEuler(rot);
  const top = Math.abs(_d.y) > 0.5, keep = [];
  for (let t = 0; t < pos.count; t += 3) {
    let k = 0; for (let j = 0; j < 3; j++) k += nor.getX(t + j) * _d.x + nor.getY(t + j) * _d.y + nor.getZ(t + j) * _d.z;
    if (Math.abs(k / 3) > (top ? 0.45 : 0.4)) keep.push(t);
  }
  if (!keep.length) { dg.dispose(); return null; }
  if (keep.length * 3 === pos.count) return dg;
  const P = new Float32Array(keep.length * 9), N = new Float32Array(keep.length * 9), U = new Float32Array(keep.length * 6);
  keep.forEach((t, i) => { for (let j = 0; j < 3; j++) { for (let c = 0; c < 3; c++) { P[i * 9 + j * 3 + c] = pos.array[(t + j) * 3 + c]; N[i * 9 + j * 3 + c] = nor.array[(t + j) * 3 + c]; } U[i * 6 + j * 2] = uv.array[(t + j) * 2]; U[i * 6 + j * 2 + 1] = uv.array[(t + j) * 2 + 1]; } });
  dg.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return out;
}
// Trophée de la semaine : coupe néon entre deux lauriers, numéro de semaine et année ; teinte propre à chaque semaine
const TROPHY_HUES = [[NEON.jaune, NEON.rose], [NEON.cyan, NEON.violet], ['#ffd36a', NEON.corail], [NEON.rose, NEON.cyan], ['#7dff6a', NEON.cyan], [NEON.violet, NEON.jaune]];
function trophy(g, W, H, id) {
  const y = +id.slice(3, 7), n = +id.slice(8), [c1, c2] = TROPHY_HUES[(n * 7 + y) % TROPHY_HUES.length];
  const cx = 150, cy = H / 2;
  g.lineJoin = 'round'; g.lineCap = 'round';
  // médaillon
  g.fillStyle = 'rgba(18,6,31,.8)'; g.beginPath(); g.arc(cx, cy, 112, 0, Math.PI * 2); g.fill();
  glow(g, c2, 18); g.strokeStyle = c2; g.lineWidth = 7; g.stroke();
  // lauriers
  g.strokeStyle = c1; g.fillStyle = c1; glow(g, c1, 10); g.lineWidth = 4;
  for (const s of [-1, 1]) {
    g.beginPath(); g.arc(cx, cy + 6, 84, Math.PI / 2 + s * 0.35, Math.PI / 2 + s * 2.3, s < 0); g.stroke();
    for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + s * (0.55 + k * 0.3), x = cx + Math.cos(a) * 84, yy = cy + 6 + Math.sin(a) * 84;
      g.save(); g.translate(x, yy); g.rotate(a + s * 0.9); g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
  }
  // coupe
  const gr = g.createLinearGradient(0, cy - 60, 0, cy + 60); gr.addColorStop(0, '#fff7c2'); gr.addColorStop(0.5, c1); gr.addColorStop(1, c2);
  glow(g, c1, 14); g.fillStyle = gr;
  g.beginPath(); g.moveTo(cx - 46, cy - 58); g.lineTo(cx + 46, cy - 58); g.bezierCurveTo(cx + 46, cy - 4, cx + 22, cy + 8, cx + 8, cy + 12); g.lineTo(cx + 8, cy + 34);
  g.lineTo(cx + 30, cy + 50); g.lineTo(cx - 30, cy + 50); g.lineTo(cx - 8, cy + 34); g.lineTo(cx - 8, cy + 12); g.bezierCurveTo(cx - 22, cy + 8, cx - 46, cy - 4, cx - 46, cy - 58); g.fill();
  g.strokeStyle = gr; g.lineWidth = 8; noGlow(g);
  for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 48, cy - 34, 18, -Math.PI / 2, Math.PI / 2, s < 0); g.stroke(); }
  g.fillStyle = NEON.nuit; star(g, cx, cy - 28, 18, 8); g.fill();
  // texte : S51 / 2026
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = 'italic 900 104px "Retro Sport", "Russo One", sans-serif';
  glow(g, c2, 20); g.lineWidth = 10; g.strokeStyle = NEON.nuit; g.strokeText('S' + n, 280, cy - 26);
  noGlow(g); g.fillStyle = c1; g.fillText('S' + n, 280, cy - 26);
  g.font = 'italic 900 52px "Retro Sport", "Russo One", sans-serif';
  glow(g, c1, 12); g.fillStyle = '#ffffff'; g.fillText(String(y), 286, cy + 52); noGlow(g);
}
// Les polices du jeu doivent être chargées avant de dessiner un texte (sinon police par défaut, figée dans la texture)
let fontsReady = null;
const needsFont = (id) => id === 'logo' || id === 'num88' || id === 'idole' || isTrophy(id);
const FONT = '900 80px "Retro Sport"';

/**
 * Pose le sticker `id` sur le modèle 3D `o` de la voiture m (retire l'ancien).
 * Projection seulement sur la carrosserie : ni les roues, ni les jantes, ni les vitres.
 */
export async function placeSticker(m, id, key) {
  for (const d of m.decals || []) d.parent?.remove(d);
  m.decals = [];
  const look = lookOf(id);
  if (!m.model || !look) return;
  if (!DecalGeometry) DecalGeometry = (await import('three/addons/geometries/DecalGeometry.js')).DecalGeometry;
  if (look.some((p) => needsFont(p.tex)) && document.fonts) { fontsReady ||= Promise.race([document.fonts.load(FONT), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}); await fontsReady; }
  if (m.sticker !== id) return; // changé entre-temps
  const parent = m.model.parent; if (!parent) return;
  const geos = projectLook(m, look, `${key}|${id}`);
  for (const [dg, p] of geos) { const d = new THREE.Mesh(dg, stickerMat(p)); d.renderOrder = 2; m.decals.push(d); parent.add(d); }
}
/** Sticker importé par le joueur (texture déjà chargée) : zone 'side' | 'hood' | 'roof', taille 1 à 3. Calque à part du sticker du jeu. */
export async function placePerso(m, tex, zone, size, key, ver) {
  for (const d of m.decalsP || []) { d.parent?.remove(d); }
  m.decalsP = [];
  if (!m.model || !tex) return;
  if (!DecalGeometry) DecalGeometry = (await import('three/addons/geometries/DecalGeometry.js')).DecalGeometry;
  if (m.persoVer !== ver) return; // changé entre-temps
  const parent = m.model.parent; if (!parent) return;
  const img = tex.image, aspect = img && img.width ? img.height / img.width : 1;
  const k = [0.7, 1, 1.35][size - 1] || 1;
  // toit : milieu de la partie la plus haute de la caisse (mesurée), pas le milieu de la voiture (hayons, SUV)
  let roofZ;
  if (zone === 'roof') { const S = (await import('./tuning.js')).scanBody(m); if (S) { let a = null, b = null; for (let z = S.z0; z < S.z1; z += 0.02) if (S.at(S.top, z) > S.y1 - 0.06) { if (a == null) a = z; b = z; } if (a != null) roofZ = (a + b) / 2; } }
  const look = [{ at: zone === 'hood' ? 'hood' : zone === 'roof' ? 'roof' : 'side', aspect, k, roofZ }];
  const geos = projectLook(m, look, `${key}|perso:${zone}:${size}:${aspect.toFixed(3)}`);
  let mat = PERSO_MATS.get(tex);
  if (!mat) { mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, roughness: 0.3, metalness: 0.05, alphaTest: 0.02 }); mat.userData.shared = true; PERSO_MATS.set(tex, mat); }
  for (const [dg] of geos) { const d = new THREE.Mesh(dg, mat); d.renderOrder = 3; m.decalsP.push(d); parent.add(d); }
}
const PERSO_MATS = new WeakMap();
// Projection des décalcomanies sur la carrosserie peinte (cache par modèle et par dessin)
function projectLook(m, look, ck) {
  let geos = geoCache.get(ck);
  if (geos) return geos;
  const o = m.model, parent = o.parent;
  parent.remove(o); o.updateMatrixWorld(true); // projection dans le repère de la carrosserie
  const inWheel = (n) => { for (let q = n; q && q !== o; q = q.parent) if (m.wheels.includes(q) || q.userData.rfWheel) return true; return false; };
  const meshes = [];
  o.traverse((n) => {
    if (!n.isMesh || !n.visible || n.userData.shadowProxy || inWheel(n)) return;
    const mt = n.material, nm = (n.name + ' ' + (mt?.name || '')).toLowerCase();
    if (mt?.transparent && (mt.opacity ?? 1) < 0.95) return;
    if (/glass|window|vitre|verre|wheel|tire|tyre|rim|light|lamp|interior|seat/.test(nm)) return;
    meshes.push(n);
  });
  const painted = meshes.filter((n) => n.material?.userData?.tint);
  const targets = painted.length ? painted : meshes;
  const box = new THREE.Box3(); for (const n of targets) box.expandByObject(n);
  const hw = (box.max.x - box.min.x) / 2, L = box.max.z - box.min.z, H = box.max.y - box.min.y, cz = (box.max.z + box.min.z) / 2;
  geos = [];
  for (const p of look) {
    const shots = [];
    if (p.aspect != null && p.at !== 'side') { // image du joueur sur le capot ou le toit (vue de dessus, proportions gardées)
      let w = hw * 1.1 * p.k, h = w * p.aspect; const maxH = L * (p.at === 'hood' ? 0.3 : 0.24) * p.k; if (h > maxH) { h = maxH; w = h / p.aspect; }
      const z = p.at === 'hood' ? box.max.z - L * 0.2 : p.roofZ ?? cz - L * 0.04;
      // vue de dessus : texte à l'endroit pour qui regarde la voiture de face
      shots.push([new THREE.Vector3(0, box.max.y, z), new THREE.Euler(-Math.PI / 2, 0, 0), new THREE.Vector3(w, h, H * 0.8), false]);
    } else if (p.at === 'top') shots.push([new THREE.Vector3(0, box.max.y, cz), new THREE.Euler(-Math.PI / 2, 0, 0), new THREE.Vector3(hw * 0.9, L * 1.02, H * 0.9), false]);
    else if (p.at === 'hood') shots.push([new THREE.Vector3(0, box.max.y, box.max.z - L * 0.22), new THREE.Euler(-Math.PI / 2, 0, 0), new THREE.Vector3(hw * 1.6, L * 0.36, H * 0.8), false]);
    else for (const s of [1, -1]) {
      // bandes longues : à hauteur de ceinture, au-dessus des passages de roue (pas sur les pneus)
      const long = p.at === 'long';
      let w = long ? L * 0.94 : L * (p.w || 0.34), h = H * (p.h || 0.2); // free : dessin étirable (flammes, damier)
      if (p.aspect != null) { w = L * 0.3 * p.k; h = Math.min(w * p.aspect, H * 0.36 * p.k); w = h / p.aspect; }
      else if (!long && !p.free) { // dessin de flanc : proportions du dessin gardées (un 88 ne doit pas s'étirer), hauteur plafonnée
        const [tw, th] = TEX_SIZE[p.tex] || [512, 256], a = th / tw;
        h = Math.min(w * a, H * (p.h || 0.42)); w = h / a;
      }
      const z = long ? cz : cz + L * 0.02, y = box.min.y + H * (long ? 0.56 : 0.42);
      // image du joueur : jamais retournée (texte lisible des deux côtés)
      shots.push([new THREE.Vector3(s * hw * 0.8, y, z), new THREE.Euler(0, s * Math.PI / 2, 0), new THREE.Vector3(w, h, hw * 0.8), p.dir && s < 0]);
    }
    for (const [pos, rot, size, flip] of shots) for (const n of targets) {
      const dg = keepFacing(new DecalGeometry(paintOnly(n), pos, rot, size), rot);
      if (!dg) continue;
      if (flip) { const uv = dg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }
      geos.push([dg, p]);
    }
  }
  parent.add(o);
  geoCache.set(ck, geos);
  return geos;
}

/** Oublie les stickers calculés pour un modèle libéré (version nette d'aperçu). */
export function dropStickers(key) {
  for (const [k, geos] of geoCache) if (k.startsWith(key + '|')) { for (const [dg] of geos) dg.dispose(); geoCache.delete(k); }
}
