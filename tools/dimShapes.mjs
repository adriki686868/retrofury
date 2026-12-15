// Silhouettes des 15 circuits de l'Ère dimensionnelle (grille 0..100 ; y vers le bas = haut de l'écran).
const circle = (n, cx, cy, rx, ry, f = () => 1, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2, k = f(a, i); return [+(cx + Math.cos(a) * rx * k).toFixed(1), +(cy + Math.sin(a) * ry * k).toFixed(1)]; });
export const DIM_SHAPES = {
  // Lisière d'Oort : comète, banquise, flocon
  'Traîne de Comète': [[0, 50], [10, 28], [30, 22], [60, 30], [100, 44], [100, 56], [60, 70], [30, 78], [10, 72]],
  'Banquise Noire': [[0, 20], [30, 0], [55, 12], [80, 0], [100, 30], [88, 55], [100, 85], [65, 100], [40, 82], [12, 100], [0, 70], [14, 45]],
  'Le Grand Froid': circle(12, 50, 50, 50, 50, (a, i) => (i % 2 ? 0.62 : 1)),
  // Proxima Écarlate : aube, mer de magma, croissant
  'Ligne d\'Aube': [[0, 30], [20, 5], [80, 5], [100, 30], [100, 70], [80, 95], [60, 95], [50, 70], [40, 95], [20, 95], [0, 70]],
  'Mer de Magma': circle(13, 50, 50, 50, 40, (a) => 1 + 0.18 * Math.sin(a * 2 + 1) + 0.1 * Math.sin(a * 5)),
  'Crépuscule Éternel': [[50, 0], [85, 15], [100, 50], [85, 85], [50, 100], [20, 90], [45, 75], [62, 50], [45, 25], [20, 10]],
  // Nébuleuse Chromatique : ruban, iris, tempête
  'Ruban Prisme': [[0, 20], [25, 0], [45, 15], [55, 15], [75, 0], [100, 20], [100, 80], [75, 100], [55, 85], [45, 85], [25, 100], [0, 80]],
  'Tube d\'Iris': circle(14, 50, 50, 50, 30, (a) => 1 - 0.25 * Math.abs(Math.sin(a)) ** 3),
  'Tempête Pastel': [[30, 0], [70, 0], [100, 30], [100, 70], [70, 100], [30, 100], [5, 75], [20, 55], [45, 62], [62, 45], [50, 28], [10, 30]],
  // Pulsar Métronome : battement de cœur, contretemps, onde
  'Battement': [[0, 55], [15, 55], [30, 32], [45, 66], [60, 24], [75, 55], [100, 55], [100, 100], [0, 100]],
  'Contretemps': [[0, 0], [30, 0], [30, 40], [70, 40], [70, 0], [100, 0], [100, 100], [0, 100]],
  'Fréquence Limite': [...Array.from({ length: 7 }, (_, i) => [i * 100 / 6, 30 + 9 * Math.sin(i * Math.PI / 1.5)]), [100, 100], [50, 85], [0, 100]],
  // Horizon Noir : disque, lentille, singularité
  'Disque d\'Accrétion': circle(16, 50, 50, 50, 26, (a) => 1 + 0.08 * Math.cos(a * 3)),
  'Lentille': [[0, 45], [25, 12], [50, 4], [75, 12], [100, 45], [82, 75], [50, 62], [18, 75]],
  'Singularité': [[50, 0], [88, 10], [100, 45], [90, 85], [55, 100], [15, 90], [0, 55], [10, 18], [32, 30], [35, 58], [62, 60], [62, 30]],
};
