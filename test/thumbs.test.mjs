// Vignettes toutes faites du garage : une par voiture, et à jour avec le fichier GLB (sinon : node tools/genthumbs.cjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THUMB_SIZES } from '../src/client/thumbFiles.js';
import { CAR_IDS } from '../src/shared/cars.js';
import { CAR_MODELS } from '../src/client/models.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('chaque voiture a ses deux vignettes', () => {
  for (const id of CAR_IDS) {
    if (!(id in THUMB_SIZES)) continue; // voiture nouvelle : vignette fabriquée en jeu en attendant
    for (const f of [`${id}.webp`, `${id}-l.webp`]) assert.ok(fs.existsSync(path.join(ROOT, 'assets/thumbs', f)), `vignette manquante : ${f}`);
  }
});
test('les vignettes correspondent aux modèles actuels (sinon relancer tools/genthumbs.cjs)', () => {
  for (const [id, size] of Object.entries(THUMB_SIZES)) {
    if (!size) continue;
    const url = (CAR_MODELS[id] || {}).url; if (!url) continue;
    assert.equal(fs.statSync(path.join(ROOT, url)).size, size, `${id} : modèle changé depuis la vignette`);
  }
});
