// Fiches décor : ce qui rend chaque circuit unique, au-delà du décor de base de son pays.
// far : fonds lointains (src/client/decor/far.js) ; zones : quartiers le long du tracé, de la fraction
// from à to du tour (to < from = passe par la ligne d'arrivée), chacun construit par un kit (src/client/decor/kits).
// Évaluation complète de tous les circuits : https://claude.ai/artifact/SCRbn77jAd8C8GXEizjA9z
export const DECOR_PLANS = {
  // ---------- France (Côte d'Ambre) ----------
  corniche: { far: [{ kind: 'chaine', a: 2.4, span: 1.6, d: 700, n: 6, h: 170, r: 150, c: 0x7a6a96 }], zones: [
    { kit: 'port', from: 0.04, to: 0.2 }, { kit: 'terrasses', from: 0.05, to: 0.2, side: 'terre' },
    { kit: 'village', from: 0.26, to: 0.44, side: 'terre', house: 'med' }, { kit: 'rangees', from: 0.5, to: 0.64, type: 'olivier' },
    { kit: 'murets', from: 0.7, to: 0.86 }] },
  w_champs_de_lavande: { far: [{ kind: 'chaine', a: 2.6, span: 1.8, d: 750, n: 7, h: 200, r: 170, snow: true }], zones: [
    { kit: 'rangees', from: 0.04, to: 0.34, type: 'lavande' }, { kit: 'village', from: 0.38, to: 0.5, house: 'med' },
    { kit: 'rangees', from: 0.55, to: 0.8, type: 'lavande' }, { kit: 'murets', from: 0.83, to: 0.96 }] },
  w_route_des_chateaux: { zones: [ // Boulevards de Paris
    { kit: 'mobilier', from: 0, to: 0.999, types: ['reverbere', 'morris', 'reverbere', 'metro', 'reverbere', 'kiosque'], every: 32 },
    { kit: 'terrasses', from: 0.1, to: 0.28 }, { kit: 'terrasses', from: 0.6, to: 0.74 }] },
  w_col_du_mont_blanc: { far: [{ kind: 'chaine', a: 0, span: 3.2, d: 650, n: 10, h: 260, r: 180, snow: true, c: 0x6a6a8a }], zones: [
    { kit: 'remontees', from: 0.2, to: 0.3 }, { kit: 'animaux', from: 0.4, to: 0.52, type: 'vache' }, { kit: 'remontees', from: 0.62, to: 0.72 }] },
  l_grand_circuit_de_provence: { far: [{ kind: 'chaine', a: 2.2, span: 2, d: 800, n: 8, h: 190, r: 170, snow: true }], zones: [
    { kit: 'rangees', from: 0.04, to: 0.18, type: 'lavande' }, { kit: 'village', from: 0.21, to: 0.31, house: 'med' },
    { kit: 'rangees', from: 0.34, to: 0.49, type: 'vigne' }, { kit: 'rangees', from: 0.53, to: 0.66, type: 'olivier' },
    { kit: 'port', from: 0.7, to: 0.84 }, { kit: 'terrasses', from: 0.7, to: 0.84, side: 'terre' },
    { kit: 'rangees', from: 0.87, to: 0.97, type: 'tournesol' }] },
  m_baie_des_mouettes: { zones: [{ kit: 'port', from: 0.08, to: 0.34 }, { kit: 'terrasses', from: 0.1, to: 0.3, side: 'terre' }, { kit: 'village', from: 0.4, to: 0.6, side: 'terre', house: 'med' }] },
  m_epingles_du_col: { far: [{ kind: 'chaine', a: 0, span: 3, d: 650, n: 9, h: 240, r: 170, snow: true, c: 0x6a6a8a }], zones: [{ kit: 'remontees', from: 0.3, to: 0.4 }, { kit: 'animaux', from: 0.6, to: 0.75, type: 'vache' }] },
  m_autodrome_de_la_rade: { zones: [{ kit: 'gradins', from: 0.92, to: 0.99, tiers: 5 }, { kit: 'port', from: 0.3, to: 0.5 }, { kit: 'banderoles', from: 0.55, to: 0.8, text: 'GRAND PRIX', every: 120 }] },
  m_boucle_des_cols: { far: [{ kind: 'chaine', a: 0, span: 3, d: 650, n: 9, h: 230, r: 170, snow: true, c: 0x6a6a8a }], zones: [{ kit: 'animaux', from: 0.2, to: 0.35, type: 'vache' }, { kit: 'murets', from: 0.5, to: 0.7 }, { kit: 'remontees', from: 0.8, to: 0.9 }] },
  c_anneau_des_vignes: { zones: [{ kit: 'rangees', from: 0.04, to: 0.44, type: 'vigne' }, { kit: 'village', from: 0.47, to: 0.55, house: 'med' }, { kit: 'rangees', from: 0.58, to: 0.95, type: 'vigne' }] },
  c_lacets_du_moulin: { zones: [{ kit: 'rangees', from: 0.08, to: 0.4, type: 'ble' }, { kit: 'village', from: 0.44, to: 0.58, house: 'med' }, { kit: 'rangees', from: 0.62, to: 0.92, type: 'tournesol' }] },
  c_grand_prix_des_cotes: { zones: [{ kit: 'gradins', from: 0.9, to: 0.99, tiers: 5 }, { kit: 'port', from: 0.3, to: 0.5 }, { kit: 'terrasses', from: 0.55, to: 0.7 }] },
  c_route_des_vergers: { zones: [{ kit: 'rangees', from: 0.04, to: 0.44, type: 'pommier' }, { kit: 'village', from: 0.47, to: 0.55, house: 'med' }, { kit: 'rangees', from: 0.58, to: 0.95, type: 'pommier' }] },
  c_parking_du_port: { zones: [{ kit: 'mobilier', from: 0, to: 0.999, types: ['reverbere', 'kiosque', 'reverbere', 'fontaine'], every: 40 }, { kit: 'terrasses', from: 0.2, to: 0.4 }] },
  // ---------- Brésil ----------
  w_copacabana: {
    zones: [
      { kit: 'plageRio', from: 0.74, to: 0.06 },             // la grande ligne droite du front de mer
      { kit: 'frontDeMer', from: 0.77, to: 0.0 },
      { kit: 'banderoles', from: 0.2, to: 0.5, text: 'BRASIL', every: 110 },
    ],
  },
  carnaval: {
    favela: [0.12, 0.36],                                   // favelas (kit du fil Rio) déplacées pour laisser la ligne droite au sambadrome
    zones: [
      { kit: 'gradins', from: 0.55, to: 0.73, tiers: 8 },     // on passe au milieu du sambadrome, gradins à gauche et à droite
      { kit: 'guirlandes', from: 0.55, to: 0.73, n: 6, text: 'CARNAVAL', textColors: ['#ff3cc8', '#ffd23f', '#2fd0ff'], bulbs: [0xff3cc8, 0xffd23f, 0x2fd0ff, 0x3ee08a], flags: [0xff3cc8, 0xffd23f, 0x2fd0ff, 0x3ee08a] },
      { kit: 'banderoles', from: 0.78, to: 0.98, text: 'BRASIL', every: 90 },
    ],
  },
  w_christ_du_corcovado: {
    zones: [
      { kit: 'foretDense', from: 0.05, to: 0.4 },              // montée dans la forêt de la Tijuca
      { kit: 'guirlandes', from: 0.57, to: 0.69, n: 5, text: 'BRASIL' },
    ],
  },
  w_chutes_d_iguacu: {
    far: [{ kind: 'chutes', a: 0.2, d: 480, w: 1500, h: 110 }],
    zones: [{ kit: 'foretDense', from: 0.45, to: 0.95, gaps: [[0.6, 0.66], [0.82, 0.86]] }],
  },
  // circuits hors Tour du Brésil : mêmes kits
  m_serpentin_infernal: { zones: [{ kit: 'foretDense', from: 0.1, to: 0.45 }, { kit: 'banderoles', from: 0.6, to: 0.95, text: 'BRASIL', every: 120 }] },
  c_autodrome_samba: { zones: [{ kit: 'gradins', from: 0.5, to: 0.6, tiers: 6 }, { kit: 'guirlandes', from: 0.2, to: 0.35, n: 4, text: 'SAMBA' }] },
  c_favela_express: { zones: [{ kit: 'guirlandes', from: 0.1, to: 0.6, n: 8, text: 'BRASIL' }] },
  l_circuit_de_l_amazonie: {
    amazone: true,                                           // l'eau autour devient le fleuve
    far: [{ kind: 'canopee', a: 0, span: 6.2, d: 520, n: 16, h: 55, r: 220 }],
    zones: [
      { kit: 'foretDense', from: 0.0, to: 0.3, gaps: [[0.12, 0.16]] },
      { kit: 'villageIndigene', from: 0.32, to: 0.42 },
      { kit: 'foretDense', from: 0.44, to: 0.78, gaps: [[0.55, 0.6]] },
      { kit: 'villageIndigene', from: 0.8, to: 0.88 },
      { kit: 'foretDense', from: 0.9, to: 0.99 },
    ],
  },
};
export const decorPlanFor = (id) => DECOR_PLANS[id] || DECOR_PLANS[String(id).replace(/_inv$/, '')] || null;
