import fs from 'fs';
import { feature } from '/home/user/tools/node_modules/topojson-client/src/index.js';
import { geoContains, geoArea, geoCentroid } from '/home/user/tools/node_modules/d3-geo/dist/d3-geo.mjs';
const land = JSON.parse(fs.readFileSync('/home/user/tools/node_modules/world-atlas/land-110m.json'));
const ctr = JSON.parse(fs.readFileSync('/home/user/tools/node_modules/world-atlas/countries-50m.json'));
const L = feature(land, land.objects.land);
// Masque terre/mer : 360 x 180 (1 bit par degré), centres de cellule
const W = 360, H = 180, bits = new Uint8Array(W * H / 8);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const lon = -180 + x + 0.5, lat = 90 - y - 0.5;
  if (geoContains(L, [lon, lat])) bits[(y * W + x) >> 3] |= 1 << (x & 7);
}
const C = feature(ctr, ctr.objects.countries);
const want = { FR: '250', IT: '380', ES: '724', GB: '826', DE: '276', NO: '578', EG: '818', MG: '450', ZA: '710', BR: '076', AR: '032', MX: '484', CA: '124', JP: '392', CN: '156', IN: '356', AU: '036', NZ: '554', IS: '352', US: '840' };
const MULTI = { JP: 4, NZ: 2, GB: 2, IT: 3, CA: 2, NO: 2 };
const out = {};
for (const [code, id] of Object.entries(want)) {
  const f = C.features.find((g) => g.id === id); if (!f) throw new Error('pays introuvable ' + code);
  const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
  // garde les polygones significatifs (îles principales), contour extérieur, simplifié
  const scored = polys.map((p) => ({ p, a: geoArea({ type: 'Polygon', coordinates: p }) })).sort((a, b) => b.a - a.a);
  const keep = scored.filter((s, i) => i === 0 || s.a > scored[0].a * (code === 'JP' ? 0.05 : 0.08)).slice(0, MULTI[code] || 1);
  out[code] = {
    rings: keep.map(({ p }) => { const r = p[0]; const step = Math.max(1, Math.floor(r.length / 160)); return r.filter((_, i) => i % step === 0).map(([a, b]) => [+a.toFixed(2), +b.toFixed(2)]); }),
    center: geoCentroid({ type: 'Polygon', coordinates: keep[0].p }).map((v) => +v.toFixed(2)),
  };
  if (code === 'FR') out[code].rings = out[code].rings.filter((r) => r[0][0] > -10); // métropole seulement
  if (code === 'US') out[code].rings = [out[code].rings[0]];
  if (code === 'ES') out[code].rings = out[code].rings.filter((r) => r[0][1] > 30); // péninsule
}
const js = `// Données du globe (Natural Earth via world-atlas, domaine public), générées par un script : ne pas modifier à la main.
// LAND : masque terre/mer 360x180 (1 bit par degré, ligne 0 = 90°N). COUNTRIES : contours simplifiés [lon, lat].
export const LAND = '${Buffer.from(bits).toString('base64')}';
export const COUNTRIES = ${JSON.stringify(out)};
`;
fs.writeFileSync('/home/user/retrofury/src/client/worldData.js', js);
console.log('octets', js.length, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.rings.map((r) => r.length) + ' c=' + v.center])));
