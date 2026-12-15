// Fabrique les vignettes toutes faites du garage (assets/thumbs/<id>.webp, <id>-l.webp = silhouette verrouillée)
// et src/client/thumbFiles.js (taille du fichier GLB de chaque voiture au moment du rendu).
// À relancer après l'ajout ou la modification d'une voiture : le test test/thumbs.test.mjs le rappelle.
// Usage : npm run dev (serveur sur :8080), puis  node tools/genthumbs.cjs [id1,id2…]
//   THREE_DIR=…/node_modules/three  : three@0.170.0 local si le CDN jsdelivr est inaccessible.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'assets/thumbs');
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  if (process.env.THREE_DIR) {
    await p.route(/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/(.*)/, (r) => { const f = path.join(process.env.THREE_DIR, r.request().url().split('three@0.170.0/')[1]); if (fs.existsSync(f)) r.fulfill({ path: f, contentType: 'text/javascript' }); else r.abort(); });
    await p.route(/es-module-shims/, (r) => r.fulfill({ body: '', contentType: 'text/javascript' }));
  }
  await p.addInitScript(() => { localStorage.setItem('retrofury.guest', '1'); });
  await p.goto('http://localhost:8080/#debug');
  await p.waitForFunction(() => window.__rf && window.__rf.makeThumb, null, { timeout: 90000 });
  await p.waitForTimeout(2000);
  const all = await p.evaluate(() => window.__rf.CAR_IDS);
  const only = process.argv[2] ? process.argv[2].split(',') : null;
  const sizesFile = path.join(ROOT, 'src/client/thumbFiles.js');
  const old = (() => { try { return JSON.parse(/THUMB_SIZES = (\{[^;]*\});/.exec(fs.readFileSync(sizesFile, 'utf8'))[1]); } catch { return {}; } })();
  const sizes = {};
  for (const id of all) {
    const glb = await p.evaluate((id) => window.__rf.carFile(id), id);
    const size = glb && fs.existsSync(path.join(ROOT, glb)) ? fs.statSync(path.join(ROOT, glb)).size : 0;
    if (only && !only.includes(id)) { if (old[id] != null) sizes[id] = old[id]; continue; }
    for (const locked of [false, true]) {
      const url = await p.evaluate(([id, l]) => window.__rf.makeThumb(id, l), [id, locked]);
      fs.writeFileSync(path.join(OUT, `${id}${locked ? '-l' : ''}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    }
    sizes[id] = size;
    process.stdout.write(id + ' ');
  }
  fs.writeFileSync(sizesFile, `// Vignettes toutes faites (assets/thumbs/<id>.webp et <id>-l.webp pour la silhouette verrouillée).
// Fichier fabriqué par tools/genthumbs.cjs : à relancer après tout changement de modèle de voiture
// (le test test/thumbs.test.mjs vérifie que la taille des fichiers GLB n'a pas changé depuis).
export const THUMB_SIZES = ${JSON.stringify(sizes)};
export const THUMB_FILES = new Set(Object.keys(THUMB_SIZES));
`);
  console.log('\n' + Object.keys(sizes).length + ' voitures');
  await b.close();
})();
