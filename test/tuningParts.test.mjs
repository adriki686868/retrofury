// Chaque pièce de tuning a un nom de rubrique, une valeur par défaut et un rangement dans l'onglet Tuning du garage.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { TUNING, TUNING_LABEL, DEFAULT_CUSTOM, tuneOf } from '../src/shared/custom.js';

test('toutes les pièces de tuning sont rangées et nommées', () => {
  const main = fs.readFileSync(new URL('../src/client/main.js', import.meta.url), 'utf8');
  const cats = /const TUN_CATS = \[([\s\S]*?)\n\];/.exec(main)[1];
  for (const k of Object.keys(TUNING)) {
    assert.ok(TUNING_LABEL[k], `${k} : pas de nom de rubrique`);
    assert.ok(TUNING[k].some((x) => x.id === DEFAULT_CUSTOM[k]), `${k} : valeur par défaut inconnue`);
    assert.ok(cats.includes(`'${k}'`), `${k} : absente des rubriques du garage`);
    assert.equal(new Set(TUNING[k].map((x) => x.id)).size, TUNING[k].length, `${k} : identifiants en double`);
  }
});
test('une voiture d’origine n’a pas de tuning, une pièce nouvelle en donne un', () => {
  assert.equal(tuneOf(DEFAULT_CUSTOM), null);
  for (const [k, id] of [['roof', 'galerie'], ['brake', 'rouge'], ['tint', 'limo'], ['pop', 'orange'], ['sun', 'neon'], ['hook', 'jaune']]) assert.ok(tuneOf({ ...DEFAULT_CUSTOM, [k]: id }), k);
});
