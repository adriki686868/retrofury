// Fiches décor : ce qui rend chaque circuit unique, au-delà du décor de base de son pays.
// far : fonds lointains (src/client/decor/far.js) ; zones : quartiers le long du tracé, de la fraction
// from à to du tour (to < from = passe par la ligne d'arrivée), chacun construit par un kit (src/client/decor/kits).
// Évaluation complète de tous les circuits : https://claude.ai/artifact/SCRbn77jAd8C8GXEizjA9z
export const DECOR_PLANS = {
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
