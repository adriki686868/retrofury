// Fiches décor : ce qui rend chaque circuit unique, au-delà du décor de base de son pays.
// far : fonds lointains (src/client/decor/far.js) ; zones : quartiers le long du tracé, de la fraction
// from à to du tour (to < from = passe par la ligne d'arrivée), chacun construit par un kit (src/client/decor/kits).
// Évaluation complète de tous les circuits : https://claude.ai/artifact/SCRbn77jAd8C8GXEizjA9z
export const DECOR_PLANS = {
  // ---------- Madagascar ----------
  w_allee_des_baobabs: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.45, key: 'baobab', rows: 2, every: 24 }, { kit: 'village', from: 0.5, to: 0.6, house: 'malagasy' }, { kit: 'rangees', from: 0.64, to: 0.8, type: 'riz' }, { kit: 'palmeraie', from: 0.82, to: 0.98, key: 'baobab', rows: 1, every: 30 }] },
  w_foret_des_lemuriens: { zones: [{ kit: 'foretDense', from: 0.05, to: 0.4 }, { kit: 'animaux', from: 0.42, to: 0.5, type: 'lemurien' }, { kit: 'foretDense', from: 0.52, to: 0.9 }, { kit: 'village', from: 0.91, to: 0.99, house: 'malagasy' }] },
  w_tsingy_de_pierre: { zones: [{ kit: 'guirlandes', from: 0.4, to: 0.6, n: 5 }] },
  w_plages_de_nosy_be: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.3, rows: 3 }, { kit: 'port', from: 0.35, to: 0.5, colors: [0xe8402a, 0x2f8a6a, 0xffd23f] }, { kit: 'village', from: 0.55, to: 0.65, house: 'malagasy' }, { kit: 'palmeraie', from: 0.7, to: 0.95, rows: 2 }] },
  l_grand_raid_de_l_ile_rouge: { zones: [{ kit: 'palmeraie', from: 0.04, to: 0.18, key: 'baobab', rows: 2, every: 24 }, { kit: 'rangees', from: 0.2, to: 0.32, type: 'riz' }, { kit: 'village', from: 0.34, to: 0.42, house: 'malagasy' }, { kit: 'foretDense', from: 0.45, to: 0.65 }, { kit: 'animaux', from: 0.66, to: 0.72, type: 'lemurien' }, { kit: 'palmeraie', from: 0.75, to: 0.95, rows: 2 }] },
  m_lacets_de_corail: { zones: [{ kit: 'palmeraie', from: 0.1, to: 0.5, rows: 2 }, { kit: 'port', from: 0.6, to: 0.75 }] },
  c_lagune_turquoise: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.45, rows: 3 }, { kit: 'village', from: 0.55, to: 0.65, house: 'malagasy' }] },
  c_boucle_du_lagon: { zones: [{ kit: 'port', from: 0.1, to: 0.3 }, { kit: 'palmeraie', from: 0.35, to: 0.9, rows: 2 }] },
  // ---------- Afrique du Sud ----------
  w_cap_des_tempetes: { zones: [{ kit: 'phare', from: 0.3, to: 0.4 }, { kit: 'murets', from: 0.45, to: 0.65, c: 0x8a8278 }, { kit: 'village', from: 0.7, to: 0.8, house: 'cape' }] },
  w_piste_du_safari: { zones: [{ kit: 'palmeraie', from: 0.04, to: 0.96, key: 'acacia', rows: 2, every: 40 }, { kit: 'animaux', from: 0.1, to: 0.25, type: 'zebre' }, { kit: 'animaux', from: 0.3, to: 0.45, type: 'girafe' }, { kit: 'animaux', from: 0.5, to: 0.65, type: 'elephant' }, { kit: 'animaux', from: 0.7, to: 0.9, type: 'gnou' }] },
  w_montagne_de_la_table: { far: [{ kind: 'table', a: 0.3, d: 520, w: 1000, h: 240 }], zones: [{ kit: 'port', from: 0.05, to: 0.25 }, { kit: 'village', from: 0.3, to: 0.45, house: 'cape' }, { kit: 'banderoles', from: 0.6, to: 0.85, text: 'MZANSI', colors: ['#007a4d', '#ffb612', '#de3831'], every: 120 }] },
  w_route_des_vins: { zones: [{ kit: 'rangees', from: 0.05, to: 0.4, type: 'vigne' }, { kit: 'village', from: 0.44, to: 0.54, house: 'cape' }, { kit: 'rangees', from: 0.58, to: 0.95, type: 'vigne' }] },
  l_boucle_du_karoo: { far: [{ kind: 'table', a: 1.2, d: 700, w: 900, h: 160, c: 0x8a6a58 }], zones: [{ kit: 'palmeraie', from: 0.05, to: 0.3, key: 'acacia', rows: 2, every: 40 }, { kit: 'animaux', from: 0.1, to: 0.25, type: 'zebre' }, { kit: 'moulins', from: 0.35, to: 0.5, type: 'eolienne' }, { kit: 'village', from: 0.55, to: 0.62, house: 'cape' }, { kit: 'animaux', from: 0.66, to: 0.8, type: 'girafe' }, { kit: 'rangees', from: 0.84, to: 0.97, type: 'vigne' }] },
  c_ovale_de_la_savane: { zones: [{ kit: 'gradins', from: 0.9, to: 0.99, tiers: 5 }, { kit: 'palmeraie', from: 0.1, to: 0.8, key: 'acacia', rows: 1, every: 50 }, { kit: 'animaux', from: 0.3, to: 0.6, type: 'zebre' }] },
  c_fosse_aux_lions: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.95, key: 'acacia', rows: 2, every: 45 }, { kit: 'animaux', from: 0.2, to: 0.4, type: 'gnou' }, { kit: 'animaux', from: 0.6, to: 0.8, type: 'elephant' }] },
  c_cote_des_baleines: { zones: [{ kit: 'phare', from: 0.4, to: 0.5 }, { kit: 'port', from: 0.6, to: 0.8 }, { kit: 'village', from: 0.1, to: 0.25, house: 'cape' }] },
  // ---------- Argentine ----------
  w_pampa_infinie: { zones: [{ kit: 'animaux', from: 0.08, to: 0.25, type: 'cheval' }, { kit: 'animaux', from: 0.32, to: 0.5, type: 'vache' }, { kit: 'rangees', from: 0.55, to: 0.82, type: 'ble' }, { kit: 'village', from: 0.86, to: 0.94, house: 'med', rows: 1 }] },
  w_tango_de_buenos_aires: { zones: [{ kit: 'village', from: 0.12, to: 0.3, house: 'caminito', rows: 1, every: 9 }, { kit: 'guirlandes', from: 0.38, to: 0.5 }, { kit: 'mobilier', from: 0.6, to: 0.8, type: 'reverbere' }] },
  w_patagonie: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'animaux', from: 0.2, to: 0.4, type: 'lama' }, { kit: 'village', from: 0.6, to: 0.66, house: 'nordic', rows: 1 }, { kit: 'animaux', from: 0.75, to: 0.9, type: 'cheval' }] },
  w_glaciers_du_sud: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'animaux', from: 0.45, to: 0.6, type: 'lama' }] },
  l_route_des_andes: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'animaux', from: 0.1, to: 0.25, type: 'lama' }, { kit: 'rangees', from: 0.55, to: 0.75, type: 'vigne' }, { kit: 'village', from: 0.78, to: 0.84, house: 'med', rows: 1 }] },
  m_plateau_venteux: { zones: [{ kit: 'moulins', from: 0.2, to: 0.5, type: 'eolienne' }, { kit: 'animaux', from: 0.6, to: 0.8, type: 'lama' }] },
  c_crete_du_condor: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'animaux', from: 0.3, to: 0.5, type: 'lama' }] },
  c_autodrome_des_andes: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'gradins', from: 0.9, to: 0.99, tiers: 5 }] },
  c_grande_plaine_doree: { zones: [{ kit: 'rangees', from: 0.1, to: 0.4, type: 'tournesol' }, { kit: 'animaux', from: 0.45, to: 0.6, type: 'cheval' }, { kit: 'rangees', from: 0.65, to: 0.9, type: 'ble' }] },
  // ---------- Mexique ----------
  w_dia_de_los_muertos: { zones: [{ kit: 'guirlandes', from: 0.08, to: 0.3, n: 10 }, { kit: 'village', from: 0.36, to: 0.5, house: 'adobe', rows: 1, every: 10 }, { kit: 'guirlandes', from: 0.6, to: 0.8, n: 10 }] },
  w_cite_maya: { far: [{ kind: 'maya', a: 0.4, d: 70, h: 62 }, { kind: 'canopee', a: 2, span: 2.4, d: 420, n: 8, h: 50 }], zones: [{ kit: 'palmeraie', from: 0.05, to: 0.95, key: 'bananier', rows: 3, every: 22 }] },
  w_lagon_de_cancun: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.35, rows: 3 }, { kit: 'port', from: 0.4, to: 0.55, colors: [0xffffff, 0x2a9d8f, 0xf28e2b] }, { kit: 'village', from: 0.6, to: 0.72, house: 'adobe', rows: 1 }, { kit: 'palmeraie', from: 0.75, to: 0.95, rows: 2 }] },
  w_volcan_de_feu: { far: [{ kind: 'volcan', a: 0.3, d: 650, h: 340, r: 440 }], zones: [{ kit: 'palmeraie', from: 0.05, to: 0.45, key: 'cactus', rows: 2, every: 26 }, { kit: 'village', from: 0.5, to: 0.6, house: 'adobe', rows: 1 }, { kit: 'palmeraie', from: 0.65, to: 0.95, key: 'cactus', rows: 2, every: 26 }] },
  l_carrera_del_sol: { far: [{ kind: 'volcan', a: 1.4, d: 650, h: 420, r: 520 }, { kind: 'maya', a: -0.6, d: 140, h: 40 }], zones: [{ kit: 'palmeraie', from: 0.05, to: 0.3, key: 'cactus', rows: 2, every: 30 }, { kit: 'village', from: 0.35, to: 0.45, house: 'adobe', rows: 1 }, { kit: 'guirlandes', from: 0.5, to: 0.58 }, { kit: 'palmeraie', from: 0.62, to: 0.95, rows: 2 }] },
  m_zigzag_du_diable: { far: [{ kind: 'volcan', a: 1.5, d: 700, h: 280, r: 380 }], zones: [{ kit: 'palmeraie', from: 0.05, to: 0.95, key: 'cactus', rows: 2, every: 30 }] },
  c_corniche_des_flamants: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.45, rows: 2 }, { kit: 'port', from: 0.5, to: 0.65, colors: [0xffffff, 0xff7aa8, 0x2a9d8f] }, { kit: 'palmeraie', from: 0.7, to: 0.95, rows: 2 }] },
  c_ceinture_des_volcans: { far: [{ kind: 'volcan', a: 0.2, d: 700, h: 320, r: 420 }, { kind: 'volcan', a: 2.6, d: 750, h: 260, r: 360 }], zones: [{ kit: 'palmeraie', from: 0.1, to: 0.9, key: 'cactus', rows: 1, every: 40 }] },
  c_tunnel_du_diable: { zones: [{ kit: 'guirlandes', from: 0.2, to: 0.35 }, { kit: 'guirlandes', from: 0.65, to: 0.8 }] },
  // ---------- Canada (lac de Banff : LANDMARKS du fil monuments) ----------
  w_rocheuses: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'animaux', from: 0.15, to: 0.3, type: 'renne' }, { kit: 'village', from: 0.55, to: 0.62, house: 'nordic', rows: 1 }, { kit: 'palmeraie', from: 0.66, to: 0.95, key: 'sapin', rows: 3, every: 18 }] },
  w_chutes_du_niagara: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.3, key: 'erable', rows: 2, every: 20 }, { kit: 'port', from: 0.4, to: 0.52, colors: [0x2f5fa0, 0xffffff] }, { kit: 'grandeRoue', from: 0.6, to: 0.62 }, { kit: 'palmeraie', from: 0.7, to: 0.95, key: 'erable', rows: 2, every: 20 }] },
  w_vieux_quebec: { zones: [{ kit: 'mobilier', from: 0.1, to: 0.3, type: 'reverbere' }, { kit: 'guirlandes', from: 0.4, to: 0.52 }, { kit: 'mobilier', from: 0.6, to: 0.8, type: 'reverbere' }] },
  w_toundra_polaire: { zones: [{ kit: 'animaux', from: 0.2, to: 0.45, type: 'renne' }, { kit: 'village', from: 0.6, to: 0.66, house: 'nordic', rows: 1 }] },
  l_transcanadienne: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'palmeraie', from: 0.05, to: 0.3, key: 'erable', rows: 2, every: 22 }, { kit: 'animaux', from: 0.35, to: 0.45, type: 'renne' }, { kit: 'palmeraie', from: 0.5, to: 0.9, key: 'sapin', rows: 3, every: 20 }] },
  m_lac_gele_du_nord: { zones: [{ kit: 'village', from: 0.3, to: 0.36, house: 'nordic', rows: 1 }, { kit: 'palmeraie', from: 0.45, to: 0.9, key: 'sapin', rows: 2, every: 22 }] },
  m_grand_prix_des_neiges: { zones: [{ kit: 'gradins', from: 0.9, to: 0.99, tiers: 5 }, { kit: 'palmeraie', from: 0.2, to: 0.8, key: 'sapin', rows: 2, every: 24 }] },
  c_couloir_de_glace: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [] },
  c_foret_sans_fin: { zones: [{ kit: 'palmeraie', from: 0.03, to: 0.97, key: 'sapin', rows: 4, every: 16 }, { kit: 'animaux', from: 0.4, to: 0.5, type: 'renne' }] },
  // ---------- Japon (Port-Lumière) ----------
  neon: { zones: [{ kit: 'lanternes', from: 0.1, to: 0.3, type: 'papier' }, { kit: 'guirlandes', from: 0.55, to: 0.7 }] },
  w_mont_fuji: { zones: [{ kit: 'torii', from: 0.12, to: 0.16 }, { kit: 'lanternes', from: 0.2, to: 0.35, type: 'pierre' }, { kit: 'village', from: 0.45, to: 0.55, house: 'japan', rows: 1 }, { kit: 'palmeraie', from: 0.6, to: 0.9, key: 'cerisier', rows: 2, every: 20 }] },
  w_cerisiers_de_kyoto: { zones: [{ kit: 'palmeraie', from: 0.03, to: 0.35, key: 'cerisier', rows: 3, every: 14 }, { kit: 'torii', from: 0.42, to: 0.5 }, { kit: 'lanternes', from: 0.52, to: 0.65, type: 'pierre' }, { kit: 'village', from: 0.68, to: 0.8, house: 'japan', rows: 2 }, { kit: 'palmeraie', from: 0.82, to: 0.97, key: 'bambou', rows: 3, every: 10 }] },
  w_carrefour_de_tokyo: { zones: [{ kit: 'lanternes', from: 0.1, to: 0.25, type: 'papier' }, { kit: 'portiques', from: 0.3, to: 0.9, every: 300 }, { kit: 'guirlandes', from: 0.6, to: 0.7 }] },
  l_grand_ring_de_honshu: { zones: [{ kit: 'rangees', from: 0.05, to: 0.18, type: 'riz' }, { kit: 'village', from: 0.22, to: 0.3, house: 'japan', rows: 1 }, { kit: 'torii', from: 0.36, to: 0.4 }, { kit: 'palmeraie', from: 0.45, to: 0.7, key: 'cerisier', rows: 2, every: 22 }, { kit: 'rangees', from: 0.75, to: 0.9, type: 'the' }] },
  m_corso_neon: { zones: [{ kit: 'lanternes', from: 0.2, to: 0.5, type: 'papier' }] },
  m_carrefours_fous: { zones: [{ kit: 'portiques', from: 0.1, to: 0.9, every: 280 }, { kit: 'lanternes', from: 0.4, to: 0.55, type: 'papier' }] },
  m_labyrinthe_neon: { zones: [{ kit: 'guirlandes', from: 0.2, to: 0.35 }, { kit: 'lanternes', from: 0.6, to: 0.8, type: 'papier' }] },
  c_port_des_lanternes: { zones: [{ kit: 'lanternes', from: 0.05, to: 0.45, type: 'papier', every: 12 }, { kit: 'port', from: 0.5, to: 0.7, colors: [0xe0401e, 0x2a2a30, 0xf2eee6] }] },
  c_jardin_zen: { zones: [{ kit: 'lanternes', from: 0.1, to: 0.4, type: 'pierre', every: 20 }, { kit: 'palmeraie', from: 0.45, to: 0.75, key: 'bambou', rows: 3, every: 10 }, { kit: 'torii', from: 0.8, to: 0.84 }] },
  c_circuit_des_sakuras: { zones: [{ kit: 'palmeraie', from: 0.03, to: 0.97, key: 'cerisier', rows: 2, every: 16 }, { kit: 'torii', from: 0.45, to: 0.5 }] },
  c_echangeur_neon: { zones: [{ kit: 'portiques', from: 0.05, to: 0.95, every: 240 }] },
  // ---------- Chine ----------
  w_grande_muraille: { zones: [{ kit: 'lanternes', from: 0.1, to: 0.2, type: 'papier' }, { kit: 'village', from: 0.25, to: 0.35, house: 'chinese', rows: 1 }, { kit: 'terrasses', from: 0.6, to: 0.7 }] },
  w_rizieres_en_terrasses: { zones: [{ kit: 'rangees', from: 0.05, to: 0.4, type: 'riz' }, { kit: 'village', from: 0.45, to: 0.55, house: 'chinese', rows: 1 }, { kit: 'rangees', from: 0.6, to: 0.95, type: 'riz' }] },
  w_shanghai_de_nuit: { zones: [{ kit: 'lanternes', from: 0.1, to: 0.3, type: 'papier' }, { kit: 'guirlandes', from: 0.45, to: 0.55 }, { kit: 'lanternes', from: 0.7, to: 0.85, type: 'papier' }] },
  w_pics_de_guilin: { far: [{ kind: 'karst', a: 0, span: 3.6, d: 360, n: 14, h: 170, r: 45 }], zones: [{ kit: 'rangees', from: 0.1, to: 0.3, type: 'riz' }, { kit: 'palmeraie', from: 0.4, to: 0.6, key: 'bambou', rows: 3, every: 12 }, { kit: 'village', from: 0.65, to: 0.72, house: 'chinese', rows: 1 }] },
  l_route_de_la_soie: { zones: [{ kit: 'animaux', from: 0.1, to: 0.2, type: 'dromadaire' }, { kit: 'souk', from: 0.3, to: 0.38 }, { kit: 'village', from: 0.45, to: 0.53, house: 'chinese', rows: 1 }, { kit: 'lanternes', from: 0.55, to: 0.62, type: 'papier' }, { kit: 'rangees', from: 0.7, to: 0.9, type: 'riz' }] },
  m_chicanes_en_folie: { zones: [{ kit: 'lanternes', from: 0.2, to: 0.6, type: 'papier' }] },
  c_labyrinthe_des_lanternes: { zones: [{ kit: 'lanternes', from: 0.02, to: 0.98, type: 'papier', every: 12 }, { kit: 'guirlandes', from: 0.4, to: 0.6, n: 10 }] },
  c_gorge_du_dragon: { far: [{ kind: 'karst', a: 0, span: 3.6, d: 360, n: 14, h: 170, r: 45 }], zones: [{ kit: 'palmeraie', from: 0.1, to: 0.9, key: 'bambou', rows: 2, every: 16 }] },
  c_circuit_imperial: { zones: [{ kit: 'lanternes', from: 0.05, to: 0.95, type: 'papier', every: 20 }, { kit: 'gradins', from: 0.9, to: 0.99, tiers: 4 }] },
  c_marche_flottant: { zones: [{ kit: 'port', from: 0.1, to: 0.35, colors: [0xe0401e, 0xffd23f, 0x2a9d8f] }, { kit: 'souk', from: 0.4, to: 0.5 }, { kit: 'lanternes', from: 0.55, to: 0.7, type: 'papier' }, { kit: 'port', from: 0.75, to: 0.95, colors: [0xe0401e, 0xffd23f] }] },
  // ---------- Inde ----------
  w_palais_de_marbre: { zones: [{ kit: 'rangees', from: 0.05, to: 0.2, type: 'cypres' }, { kit: 'guirlandes', from: 0.4, to: 0.5 }, { kit: 'palmeraie', from: 0.75, to: 0.9, key: 'banian', rows: 1, every: 30 }] },
  w_bazar_de_delhi: { zones: [{ kit: 'souk', from: 0.1, to: 0.35 }, { kit: 'guirlandes', from: 0.4, to: 0.55, n: 10 }, { kit: 'animaux', from: 0.6, to: 0.7, type: 'vache' }, { kit: 'souk', from: 0.75, to: 0.9 }] },
  w_plages_de_goa: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.4, rows: 3 }, { kit: 'port', from: 0.45, to: 0.6, colors: [0x2a9d8f, 0xe76f51, 0xffd23f] }, { kit: 'village', from: 0.65, to: 0.72, house: 'indian', rows: 1 }, { kit: 'palmeraie', from: 0.75, to: 0.95, rows: 2 }] },
  w_contreforts_de_l_himalaya: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'drapeauxPriere', from: 0.1, to: 0.3 }, { kit: 'village', from: 0.4, to: 0.48, house: 'himalaya', rows: 1 }, { kit: 'rangees', from: 0.55, to: 0.75, type: 'the' }, { kit: 'drapeauxPriere', from: 0.8, to: 0.92 }] },
  l_grand_trunk_road: { zones: [{ kit: 'animaux', from: 0.05, to: 0.15, type: 'vache' }, { kit: 'souk', from: 0.2, to: 0.28 }, { kit: 'rangees', from: 0.32, to: 0.5, type: 'ble' }, { kit: 'village', from: 0.55, to: 0.62, house: 'indian', rows: 1 }, { kit: 'animaux', from: 0.68, to: 0.78, type: 'elephant' }, { kit: 'guirlandes', from: 0.85, to: 0.92 }] },
  c_serpentin_des_thes: { zones: [{ kit: 'rangees', from: 0.03, to: 0.97, type: 'the' }] },
  c_circuit_des_maharajas: { zones: [{ kit: 'guirlandes', from: 0.1, to: 0.25, n: 10 }, { kit: 'animaux', from: 0.4, to: 0.5, type: 'elephant' }, { kit: 'gradins', from: 0.9, to: 0.99, tiers: 4 }] },
  c_riviere_des_tigres: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.4, key: 'banian', rows: 2, every: 26 }, { kit: 'animaux', from: 0.45, to: 0.6, type: 'tigre' }, { kit: 'palmeraie', from: 0.65, to: 0.95, key: 'bambou', rows: 2, every: 14 }] },
  // ---------- Australie ----------
  w_outback_rouge: { far: [{ kind: 'table', a: 0.4, d: 600, w: 700, h: 120, c: 0xb8603a }], zones: [{ kit: 'termitieres', from: 0.05, to: 0.4 }, { kit: 'animaux', from: 0.45, to: 0.6, type: 'kangourou' }, { kit: 'palmeraie', from: 0.65, to: 0.95, key: 'eucalyptus', rows: 2, every: 30 }] },
  w_rocher_sacre: { zones: [{ kit: 'termitieres', from: 0.1, to: 0.5 }, { kit: 'animaux', from: 0.6, to: 0.75, type: 'kangourou' }] },
  w_baie_de_sydney: { zones: [{ kit: 'port', from: 0.1, to: 0.3, colors: [0xffffff, 0xffd23f, 0x2f6fd6] }, { kit: 'village', from: 0.35, to: 0.5, house: 'aussie', rows: 2 }, { kit: 'grandeRoue', from: 0.55, to: 0.57 }, { kit: 'palmeraie', from: 0.62, to: 0.95, key: 'eucalyptus', rows: 2, every: 30 }] },
  w_grande_barriere: { zones: [{ kit: 'palmeraie', from: 0.05, to: 0.4, rows: 3 }, { kit: 'port', from: 0.45, to: 0.6, colors: [0xffffff, 0x2a9d8f] }, { kit: 'palmeraie', from: 0.65, to: 0.95, rows: 2 }] },
  l_nullarbor_infini: { far: [{ kind: 'table', a: 0.4, d: 600, w: 700, h: 120, c: 0xb8603a }], zones: [{ kit: 'termitieres', from: 0.05, to: 0.3 }, { kit: 'animaux', from: 0.35, to: 0.45, type: 'kangourou' }, { kit: 'palmeraie', from: 0.5, to: 0.7, key: 'eucalyptus', rows: 2, every: 30 }, { kit: 'termitieres', from: 0.75, to: 0.95 }] },
  m_grand_anneau: { zones: [{ kit: 'gradins', from: 0.9, to: 0.99, tiers: 5 }, { kit: 'palmeraie', from: 0.1, to: 0.8, key: 'eucalyptus', rows: 2, every: 30 }] },
  m_autoroute_rouge: { zones: [{ kit: 'portiques', from: 0.05, to: 0.95, every: 360 }, { kit: 'termitieres', from: 0.2, to: 0.7 }] },
  c_gorges_rouges: { far: [{ kind: 'table', a: 0.4, d: 600, w: 700, h: 120, c: 0xb8603a }, { kind: 'table', a: 2.4, d: 700, w: 900, h: 150, c: 0xa8502e }], zones: [{ kit: 'termitieres', from: 0.1, to: 0.9 }] },
  c_grand_prix_de_l_outback: { zones: [{ kit: 'gradins', from: 0.9, to: 0.99, tiers: 5 }, { kit: 'termitieres', from: 0.1, to: 0.8 }, { kit: 'animaux', from: 0.4, to: 0.5, type: 'kangourou' }] },
  c_desert_ecarlate: { far: [{ kind: 'table', a: 2.4, d: 700, w: 900, h: 150, c: 0xa8502e }], zones: [{ kit: 'termitieres', from: 0.05, to: 0.95 }] },
  // ---------- Nouvelle-Zélande ----------
  w_fjords_du_sud: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'palmeraie', from: 0.1, to: 0.35, key: 'fougere', rows: 2, every: 18 }, { kit: 'port', from: 0.55, to: 0.65, colors: [0xffffff, 0xe0402a] }] },
  w_terre_des_volcans: { far: [{ kind: 'volcan', a: 0.3, d: 700, h: 320, r: 420 }], zones: [{ kit: 'vapeur', from: 0.1, to: 0.35 }, { kit: 'palmeraie', from: 0.4, to: 0.7, key: 'fougere', rows: 2, every: 18 }, { kit: 'animaux', from: 0.75, to: 0.9, type: 'mouton' }] },
  w_glaciers_bleus: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'palmeraie', from: 0.3, to: 0.6, key: 'fougere', rows: 2, every: 20 }] },
  w_collines_vertes: { zones: [{ kit: 'animaux', from: 0.05, to: 0.3, type: 'mouton' }, { kit: 'murets', from: 0.35, to: 0.5 }, { kit: 'animaux', from: 0.55, to: 0.8, type: 'mouton' }, { kit: 'village', from: 0.85, to: 0.92, house: 'aussie', rows: 1 }] },
  l_alpes_du_sud: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'animaux', from: 0.1, to: 0.3, type: 'mouton' }, { kit: 'palmeraie', from: 0.4, to: 0.6, key: 'fougere', rows: 2, every: 20 }, { kit: 'animaux', from: 0.7, to: 0.85, type: 'mouton' }] },
  m_grand_slalom: { zones: [{ kit: 'animaux', from: 0.2, to: 0.5, type: 'mouton' }] },
  c_fil_du_rasoir: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [] },
  c_tour_des_iles: { zones: [{ kit: 'port', from: 0.2, to: 0.35, colors: [0xffffff, 0x2f6fd6] }, { kit: 'palmeraie', from: 0.45, to: 0.8, key: 'fougere', rows: 2, every: 20 }] },
  // ---------- Islande ----------
  w_geysers: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'vapeur', from: 0.1, to: 0.45, every: 40 }, { kit: 'animaux', from: 0.55, to: 0.7, type: 'cheval' }] },
  w_plages_noires: { zones: [{ kit: 'basalte', from: 0.1, to: 0.35 }, { kit: 'champLave', from: 0.4, to: 0.6 }, { kit: 'village', from: 0.7, to: 0.76, house: 'nordic', rows: 1 }] },
  w_lagon_fumant: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'vapeur', from: 0.2, to: 0.5, every: 30 }, { kit: 'champLave', from: 0.55, to: 0.85 }] },
  w_champs_de_lave: { far: [{ kind: 'volcan', a: 0.6, d: 750, h: 260, r: 400 }], zones: [{ kit: 'champLave', from: 0.05, to: 0.95 }] },
  l_route_circulaire: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'animaux', from: 0.05, to: 0.15, type: 'cheval' }, { kit: 'vapeur', from: 0.2, to: 0.3 }, { kit: 'basalte', from: 0.4, to: 0.5 }, { kit: 'champLave', from: 0.55, to: 0.75 }, { kit: 'animaux', from: 0.8, to: 0.9, type: 'mouton' }] },
  m_rocade_des_glaces: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 11, h: 300, r: 160, snow: true, c: 0x5a5a72 }], zones: [{ kit: 'vapeur', from: 0.4, to: 0.55 }] },
  c_volcan_noir: { far: [{ kind: 'volcan', a: 0.2, d: 650, h: 300, r: 420 }], zones: [{ kit: 'champLave', from: 0.1, to: 0.9 }] },
  c_spirale_de_basalte: { zones: [{ kit: 'basalte', from: 0.05, to: 0.95, every: 35 }] },
  // ---------- USA ----------
  w_route_66: { far: [{ kind: 'table', a: 0.4, d: 600, w: 700, h: 120, c: 0xb8603a }, { kind: 'table', a: 2.4, d: 700, w: 900, h: 150, c: 0xa8502e }], zones: [{ kit: 'palmeraie', from: 0.05, to: 0.3, key: 'josue', rows: 2, every: 34 }, { kit: 'village', from: 0.35, to: 0.42, house: 'adobe', rows: 1 }, { kit: 'animaux', from: 0.5, to: 0.62, type: 'bison' }, { kit: 'palmeraie', from: 0.68, to: 0.95, key: 'cactus', rows: 2, every: 30 }] },
  w_las_vegas_strip: { zones: [{ kit: 'guirlandes', from: 0.1, to: 0.3, n: 10 }, { kit: 'palmeraie', from: 0.35, to: 0.6, rows: 1, every: 18 }, { kit: 'guirlandes', from: 0.65, to: 0.85, n: 10 }] },
  w_golden_gate: { zones: [{ kit: 'port', from: 0.1, to: 0.3, colors: [0xffffff, 0xe0402a, 0x2f6fd6] }, { kit: 'village', from: 0.4, to: 0.55, house: 'brick', rows: 2 }, { kit: 'phare', from: 0.7, to: 0.8 }] },
  w_manhattan: { zones: [{ kit: 'mobilier', from: 0.1, to: 0.9, types: ['reverbere', 'metro'] }, { kit: 'portiques', from: 0.2, to: 0.8, every: 400 }] },
  l_grand_prix_d_amerique: { zones: [{ kit: 'gradins', from: 0.88, to: 0.99, tiers: 6 }, { kit: 'banderoles', from: 0.1, to: 0.3, text: 'USA', colors: ['#b22234', '#ffffff', '#3c3b6e'] }, { kit: 'palmeraie', from: 0.4, to: 0.8, key: 'chene', rows: 2, every: 26 }] },
  m_chrono_express: { zones: [{ kit: 'portiques', from: 0.05, to: 0.95, every: 300 }] },
  m_anneau_de_vitesse: { zones: [{ kit: 'gradins', from: 0.85, to: 0.99, tiers: 6 }, { kit: 'gradins', from: 0.4, to: 0.5, tiers: 4 }] },
  m_boulevard_du_chaos: { zones: [{ kit: 'guirlandes', from: 0.3, to: 0.5 }] },
  c_faubourg_electrique: { zones: [{ kit: 'guirlandes', from: 0.1, to: 0.3 }, { kit: 'mobilier', from: 0.5, to: 0.9 }] },
  c_canyon_de_cuivre: { far: [{ kind: 'table', a: 0.4, d: 600, w: 700, h: 120, c: 0xb8603a }, { kind: 'table', a: 2.4, d: 700, w: 900, h: 150, c: 0xa8502e }], zones: [{ kit: 'palmeraie', from: 0.1, to: 0.9, key: 'cactus', rows: 1, every: 40 }] },
  c_dernier_survivant: { zones: [{ kit: 'mobilier', from: 0.1, to: 0.9 }] },
  c_grand_prix_des_couronnes: { zones: [{ kit: 'gradins', from: 0.88, to: 0.99, tiers: 6 }, { kit: 'banderoles', from: 0.3, to: 0.5, text: 'GRAND PRIX', colors: ['#3c3b6e', '#ffd23f', '#b22234'] }] },
  c_carrefour_des_taxis: { zones: [{ kit: 'mobilier', from: 0.05, to: 0.95, types: ['reverbere', 'metro'] }] },
  c_boulevard_des_casinos: { zones: [{ kit: 'guirlandes', from: 0.05, to: 0.95, n: 14 }, { kit: 'palmeraie', from: 0.2, to: 0.8, rows: 1, every: 20 }] },
  c_chaos_urbain: { zones: [{ kit: 'portiques', from: 0.1, to: 0.9, every: 300 }, { kit: 'guirlandes', from: 0.4, to: 0.6 }] },
  // ---------- Norvège (Monts Boréaux) ----------
  givre: { far: [{ kind: 'chaine', a: 0, span: 3.2, d: 650, n: 9, h: 240, r: 170, snow: true, c: 0x6a6a8a }], zones: [{ kit: 'remontees', from: 0.3, to: 0.4 }, { kit: 'village', from: 0.6, to: 0.7, house: 'nordic' }] },
  cristal: { zones: [{ kit: 'village', from: 0.2, to: 0.3, house: 'nordic' }, { kit: 'animaux', from: 0.5, to: 0.65, type: 'renne' }] },
  fjord: { far: [{ kind: 'chaine', a: 0, span: 4, d: 520, n: 12, h: 280, r: 160, snow: true, c: 0x5a6070 }], zones: [{ kit: 'port', from: 0.1, to: 0.28, colors: [0xa8322a, 0xf2eee6, 0x2f5fa0] }, { kit: 'village', from: 0.1, to: 0.28, side: 'terre', house: 'nordic' }, { kit: 'port', from: 0.6, to: 0.74, colors: [0xa8322a, 0xf2eee6] }, { kit: 'animaux', from: 0.8, to: 0.92, type: 'renne' }] },
  w_aurore_boreale: { far: [{ kind: 'chaine', a: 0, span: 3, d: 700, n: 9, h: 220, r: 180, snow: true, c: 0x4a5a7a }], zones: [{ kit: 'animaux', from: 0.2, to: 0.4, type: 'renne' }, { kit: 'village', from: 0.6, to: 0.7, house: 'nordic' }] },
  l_route_du_cap_nord: { far: [{ kind: 'chaine', a: 0, span: 4, d: 700, n: 12, h: 250, r: 180, snow: true, c: 0x5a6070 }], zones: [
    { kit: 'village', from: 0.1, to: 0.18, house: 'nordic' }, { kit: 'animaux', from: 0.25, to: 0.4, type: 'renne' }, { kit: 'port', from: 0.5, to: 0.6, colors: [0xa8322a, 0xf2eee6] }, { kit: 'remontees', from: 0.7, to: 0.8 }, { kit: 'phare', from: 0.9, to: 0.96 }] },
  m_route_des_sommets: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 10, h: 260, r: 170, snow: true, c: 0x6a6a8a }], zones: [{ kit: 'remontees', from: 0.2, to: 0.3 }, { kit: 'remontees', from: 0.65, to: 0.75 }] },
  m_tortillard_des_neiges: { zones: [{ kit: 'village', from: 0.3, to: 0.4, house: 'nordic' }, { kit: 'animaux', from: 0.6, to: 0.8, type: 'renne' }] },
  c_cirque_de_granit: { far: [{ kind: 'chaine', a: 0, span: 6.2, d: 450, n: 14, h: 230, r: 150, snow: true, c: 0x7a7a8a }], zones: [{ kit: 'gradins', from: 0.9, to: 0.99, tiers: 4 }] },
  c_nuit_blanche: { zones: [{ kit: 'village', from: 0.3, to: 0.4, house: 'nordic' }, { kit: 'animaux', from: 0.6, to: 0.75, type: 'renne' }] },
  // ---------- Égypte ----------
  pyramides: { far: [{ kind: 'canopee', a: 2, span: 3, d: 480, n: 12, h: 30, r: 230, c: 0xd8b070 }], zones: [{ kit: 'animaux', from: 0.2, to: 0.4, type: 'dromadaire' }, { kit: 'souk', from: 0.6, to: 0.7 }, { kit: 'palmeraie', from: 0.75, to: 0.9, key: 'dattier' }] },
  w_delta_du_nil: { zones: [{ kit: 'felouques', from: 0.05, to: 0.4 }, { kit: 'palmeraie', from: 0.44, to: 0.6, key: 'dattier' }, { kit: 'village', from: 0.64, to: 0.78, house: 'mud' }, { kit: 'felouques', from: 0.82, to: 0.98 }] },
  w_dunes_du_sinai: { far: [{ kind: 'canopee', a: 0, span: 6.2, d: 420, n: 16, h: 40, r: 240, c: 0xd8b070 }], zones: [{ kit: 'animaux', from: 0.2, to: 0.35, type: 'dromadaire' }, { kit: 'palmeraie', from: 0.5, to: 0.6, rows: 3 }, { kit: 'animaux', from: 0.7, to: 0.85, type: 'dromadaire' }] },
  w_bazar_du_caire: { zones: [{ kit: 'souk', from: 0, to: 0.999 }, { kit: 'guirlandes', from: 0.4, to: 0.6, n: 5, bulbs: [0xffb03a, 0xffd23f, 0xff7a2a] }] },
  l_traversee_du_desert: { far: [{ kind: 'canopee', a: 0, span: 6.2, d: 480, n: 18, h: 40, r: 250, c: 0xd8b070 }], zones: [
    { kit: 'animaux', from: 0.05, to: 0.2, type: 'dromadaire' }, { kit: 'palmeraie', from: 0.24, to: 0.34 }, { kit: 'village', from: 0.36, to: 0.44, house: 'mud' }, { kit: 'felouques', from: 0.5, to: 0.68 }, { kit: 'souk', from: 0.72, to: 0.8 }, { kit: 'animaux', from: 0.84, to: 0.98, type: 'dromadaire' }] },
  m_ligne_droite_d_or: { zones: [{ kit: 'palmeraie', from: 0.1, to: 0.4, rows: 2 }, { kit: 'banderoles', from: 0.5, to: 0.8, text: 'MASR', colors: ['#c8102e', '#ffffff', '#111111'], every: 120 }] },
  m_marathon_des_dunes: { far: [{ kind: 'canopee', a: 0, span: 6.2, d: 440, n: 16, h: 40, r: 240, c: 0xd8b070 }], zones: [{ kit: 'animaux', from: 0.3, to: 0.5, type: 'dromadaire' }] },
  c_arene_des_dunes: { far: [{ kind: 'canopee', a: 0, span: 6.2, d: 420, n: 14, h: 35, r: 230, c: 0xd8b070 }], zones: [{ kit: 'gradins', from: 0.9, to: 0.99, tiers: 5 }] },
  c_grand_prix_du_nil: { zones: [{ kit: 'felouques', from: 0.2, to: 0.5 }, { kit: 'gradins', from: 0.9, to: 0.99, tiers: 5 }, { kit: 'palmeraie', from: 0.55, to: 0.8, rows: 2 }] },
  c_piste_des_caravanes: { zones: [{ kit: 'animaux', from: 0.1, to: 0.35, type: 'dromadaire' }, { kit: 'palmeraie', from: 0.45, to: 0.55 }, { kit: 'animaux', from: 0.65, to: 0.9, type: 'dromadaire' }] },
  c_rues_de_la_medina: { zones: [{ kit: 'souk', from: 0, to: 0.999 }] },
  // ---------- Italie ----------
  w_cote_amalfitaine: { far: [{ kind: 'chaine', a: 2.6, span: 1.8, d: 600, n: 7, h: 210, r: 150, c: 0x5a7a5a }], zones: [
    { kit: 'village', from: 0.05, to: 0.22, side: 'terre', house: 'med', rows: 3 }, { kit: 'lido', from: 0.05, to: 0.22 }, { kit: 'rangees', from: 0.26, to: 0.42, type: 'citron' },
    { kit: 'port', from: 0.46, to: 0.62 }, { kit: 'terrasses', from: 0.46, to: 0.62, side: 'terre', colors: [0xffd23f, 0xf2eee6, 0x2f6fd6] }, { kit: 'scooters', from: 0.46, to: 0.62, side: 'terre' }, { kit: 'village', from: 0.7, to: 0.86, side: 'terre', house: 'med' }, { kit: 'lido', from: 0.7, to: 0.86 }] },
  w_colisee_express: { zones: [{ kit: 'ruines', from: 0.4, to: 0.52 }, { kit: 'scooters', from: 0.05, to: 0.35 }, { kit: 'palmeraie', from: 0.6, to: 0.75, key: 'pin', rows: 1, every: 22 }, { kit: 'mobilier', from: 0, to: 0.999, types: ['reverbere', 'fontaine', 'reverbere', 'kiosque'], every: 36 }, { kit: 'terrasses', from: 0.15, to: 0.35, colors: [0x2f8a4a, 0xf2eee6, 0xd8302a] }, { kit: 'banderoles', from: 0.55, to: 0.85, text: 'ROMA', every: 120 }] },
  w_canaux_de_venise: { cityGap: 14, zones: [{ kit: 'pontsCanal', from: 0.06, to: 0.3, side: 1, w: 11.5 }, { kit: 'pontsCanal', from: 0.38, to: 0.62, side: -1, w: 11.5 }, { kit: 'pontsCanal', from: 0.7, to: 0.94, side: 1, w: 11.5 }, { kit: 'canal', from: 0.04, to: 0.3, side: 1, w: 11.5 }, { kit: 'canal', from: 0.36, to: 0.62, side: -1, w: 11.5 }, { kit: 'canal', from: 0.68, to: 0.94, side: 1, w: 11.5 }, { kit: 'guirlandes', from: 0.3, to: 0.36, n: 3 }] },
  w_collines_de_toscane: { far: [{ kind: 'canopee', a: 1.5, span: 3, d: 420, n: 12, h: 45, r: 210, c: 0x6a8a4a }], zones: [
    { kit: 'rangees', from: 0.04, to: 0.2, type: 'cypres' }, { kit: 'rangees', from: 0.24, to: 0.44, type: 'vigne' }, { kit: 'village', from: 0.48, to: 0.58, house: 'med' },
    { kit: 'rangees', from: 0.62, to: 0.78, type: 'olivier' }, { kit: 'rangees', from: 0.82, to: 0.96, type: 'ble' }, { kit: 'bottesFoin', from: 0.82, to: 0.96 }, { kit: 'ruines', from: 0.2, to: 0.23, every: 200 }] },
  l_anneau_des_apennins: { far: [{ kind: 'chaine', a: 0, span: 3, d: 700, n: 10, h: 200, r: 170, c: 0x5a6a5a, snow: true }], zones: [
    { kit: 'rangees', from: 0.05, to: 0.18, type: 'cypres' }, { kit: 'village', from: 0.22, to: 0.32, house: 'med' }, { kit: 'rangees', from: 0.36, to: 0.5, type: 'vigne' },
    { kit: 'animaux', from: 0.55, to: 0.68, type: 'mouton' }, { kit: 'rangees', from: 0.72, to: 0.86, type: 'olivier' }, { kit: 'murets', from: 0.88, to: 0.98 }] },
  m_petit_port: { zones: [{ kit: 'port', from: 0.06, to: 0.4 }, { kit: 'village', from: 0.06, to: 0.4, side: 'terre', house: 'med' }, { kit: 'terrasses', from: 0.45, to: 0.6 }] },
  m_ville_haute: { zones: [{ kit: 'mobilier', from: 0, to: 0.999, types: ['reverbere', 'fontaine'], every: 50 }, { kit: 'guirlandes', from: 0.4, to: 0.6, n: 5 }] },
  c_vallon_des_oliviers: { zones: [{ kit: 'rangees', from: 0.04, to: 0.44, type: 'olivier' }, { kit: 'village', from: 0.47, to: 0.55, house: 'med' }, { kit: 'rangees', from: 0.58, to: 0.95, type: 'olivier' }] },
  c_escaliers_de_pierre: { zones: [{ kit: 'mobilier', from: 0, to: 0.999, types: ['reverbere', 'fontaine', 'reverbere'], every: 40 }, { kit: 'terrasses', from: 0.3, to: 0.5 }] },
  c_longue_corniche: { zones: [{ kit: 'port', from: 0.1, to: 0.3 }, { kit: 'rangees', from: 0.35, to: 0.55, type: 'citron' }, { kit: 'village', from: 0.6, to: 0.8, side: 'terre', house: 'med' }] },
  // ---------- Espagne ----------
  w_sierra_andalouse: { far: [{ kind: 'chaine', a: 2, span: 2.4, d: 650, n: 9, h: 230, r: 170, c: 0x8a6a5a, snow: true }], zones: [
    { kit: 'rangees', from: 0.05, to: 0.3, type: 'olivier' }, { kit: 'village', from: 0.34, to: 0.46, house: 'blanc', rows: 3, every: 10 }, { kit: 'rangees', from: 0.5, to: 0.75, type: 'olivier' }, { kit: 'animaux', from: 0.76, to: 0.8, type: 'taureau' }, { kit: 'moulins', from: 0.8, to: 0.96 }, { kit: 'palmeraie', from: 0.05, to: 0.3, key: 'cactus', rows: 1, every: 40, lat: 6 }] },
  w_ramblas_de_minuit: { zones: [{ kit: 'mobilier', from: 0, to: 0.999, types: ['reverbere', 'kiosque', 'reverbere', 'fontaine'], every: 30 }, { kit: 'terrasses', from: 0.1, to: 0.4, colors: [0xd8302a, 0xffd23f] }, { kit: 'guirlandes', from: 0.5, to: 0.7, n: 6 }, { kit: 'scooters', from: 0.1, to: 0.45 }, { kit: 'palmeraie', from: 0.72, to: 0.95, key: 'dattier', rows: 1, every: 16, lat: 5 }] },
  w_plaza_flamenca: { zones: [{ kit: 'gradins', from: 0.42, to: 0.56, tiers: 6 }, { kit: 'guirlandes', from: 0.6, to: 0.9, n: 8, text: 'OLÉ', textColors: ['#d8302a', '#ffd23f', '#ffd23f'] }, { kit: 'terrasses', from: 0.1, to: 0.3, colors: [0xd8302a, 0xffd23f] }, { kit: 'rangees', from: 0.3, to: 0.4, type: 'oranger' }, { kit: 'village', from: 0.0, to: 0.1, house: 'blanc', rows: 2 }] },
  w_costa_brava: { zones: [{ kit: 'port', from: 0.06, to: 0.26 }, { kit: 'village', from: 0.06, to: 0.26, side: 'terre', house: 'blanc' }, { kit: 'lido', from: 0.28, to: 0.5 }, { kit: 'palmeraie', from: 0.72, to: 0.78, key: 'pin', rows: 2, every: 18 }, { kit: 'rangees', from: 0.32, to: 0.5, type: 'oranger' }, { kit: 'terrasses', from: 0.55, to: 0.7, colors: [0xd8302a, 0xffd23f] }, { kit: 'phare', from: 0.8, to: 0.9 }] },
  l_ruta_de_la_meseta: { far: [{ kind: 'chaine', a: 1, span: 2.4, d: 800, n: 8, h: 150, r: 200, c: 0x9a7a5a }], zones: [
    { kit: 'rangees', from: 0.04, to: 0.22, type: 'ble' }, { kit: 'moulins', from: 0.04, to: 0.3 }, { kit: 'village', from: 0.3, to: 0.4, house: 'blanc' }, { kit: 'animaux', from: 0.4, to: 0.44, type: 'taureau' },
    { kit: 'rangees', from: 0.44, to: 0.62, type: 'olivier' }, { kit: 'rangees', from: 0.66, to: 0.82, type: 'vigne' }, { kit: 'moulins', from: 0.84, to: 0.98 }] },
  m_arene_rouge: { zones: [{ kit: 'gradins', from: 0.0, to: 0.12, tiers: 7 }, { kit: 'guirlandes', from: 0.4, to: 0.6, n: 5, text: 'OLÉ', textColors: ['#d8302a', '#ffd23f', '#ffd23f'] }] },
  c_route_des_agrumes: { zones: [{ kit: 'rangees', from: 0.04, to: 0.44, type: 'oranger' }, { kit: 'village', from: 0.47, to: 0.55, house: 'med' }, { kit: 'rangees', from: 0.58, to: 0.95, type: 'citron' }] },
  c_place_des_arenes: { zones: [{ kit: 'gradins', from: 0.45, to: 0.58, tiers: 6 }, { kit: 'mobilier', from: 0.6, to: 0.4, types: ['reverbere', 'fontaine'], every: 45 }] },
  c_circuit_du_soleil: { zones: [{ kit: 'rangees', from: 0.1, to: 0.4, type: 'tournesol' }, { kit: 'moulins', from: 0.45, to: 0.7 }, { kit: 'rangees', from: 0.72, to: 0.95, type: 'olivier' }] },
  // ---------- Royaume-Uni ----------
  w_brouillard_de_londres: { zones: [{ kit: 'mobilier', from: 0, to: 0.999, types: ['reverbere', 'cabine', 'reverbere', 'kiosque'], every: 34 }, { kit: 'banderoles', from: 0.4, to: 0.7, text: 'LONDON', colors: ['#c8102e', '#ffffff', '#012169'], every: 140 }] },
  w_lacs_des_highlands: { far: [{ kind: 'chaine', a: 0, span: 3.4, d: 650, n: 10, h: 190, r: 200, c: 0x5a6a52 }], zones: [{ kit: 'animaux', from: 0.1, to: 0.3, type: 'highland' }, { kit: 'murets', from: 0.32, to: 0.55, c: 0x7a7a72 }, { kit: 'animaux', from: 0.6, to: 0.8, type: 'mouton' }, { kit: 'village', from: 0.84, to: 0.94, house: 'brick' }] },
  w_falaises_blanches: { zones: [{ kit: 'phare', from: 0.2, to: 0.3 }, { kit: 'animaux', from: 0.35, to: 0.6, type: 'mouton' }, { kit: 'murets', from: 0.62, to: 0.85, c: 0xd8d4c8 }, { kit: 'village', from: 0.88, to: 0.98, house: 'brick' }] },
  w_docks_de_liverpool: { zones: [{ kit: 'conteneurs', from: 0.05, to: 0.35, side: 1 }, { kit: 'conteneurs', from: 0.55, to: 0.8, side: -1 }, { kit: 'mobilier', from: 0.36, to: 0.54, types: ['reverbere', 'cabine'], every: 40 }] },
  l_grand_prix_des_landes_ecossaises: { far: [{ kind: 'chaine', a: 0, span: 3.6, d: 700, n: 11, h: 200, r: 210, c: 0x5a6a52, snow: true }], zones: [
    { kit: 'animaux', from: 0.05, to: 0.2, type: 'highland' }, { kit: 'murets', from: 0.22, to: 0.4, c: 0x7a7a72 }, { kit: 'village', from: 0.44, to: 0.52, house: 'brick' },
    { kit: 'animaux', from: 0.56, to: 0.72, type: 'mouton' }, { kit: 'phare', from: 0.76, to: 0.84 }, { kit: 'murets', from: 0.86, to: 0.98, c: 0x7a7a72 }] },
  m_circuit_du_grand_phare: { zones: [{ kit: 'phare', from: 0.4, to: 0.5 }, { kit: 'port', from: 0.05, to: 0.25, colors: [0xd8302a, 0x2f5fa0, 0xf2eee6] }, { kit: 'animaux', from: 0.6, to: 0.8, type: 'mouton' }] },
  m_dedale_des_docks: { zones: [{ kit: 'conteneurs', from: 0.1, to: 0.45 }, { kit: 'conteneurs', from: 0.55, to: 0.9 }] },
  c_quartier_des_docks: { zones: [{ kit: 'conteneurs', from: 0.15, to: 0.5 }, { kit: 'mobilier', from: 0.55, to: 0.95, types: ['reverbere', 'cabine'], every: 40 }] },
  c_epingle_du_phare: { zones: [{ kit: 'phare', from: 0.45, to: 0.55 }, { kit: 'murets', from: 0.1, to: 0.35, c: 0x7a7a72 }, { kit: 'animaux', from: 0.6, to: 0.85, type: 'mouton' }] },
  c_quai_des_conteneurs: { zones: [{ kit: 'conteneurs', from: 0.05, to: 0.45 }, { kit: 'conteneurs', from: 0.55, to: 0.95 }] },
  // ---------- Allemagne ----------
  autobahn: { zones: [{ kit: 'portiques', from: 0, to: 0.999, every: 420 }, { kit: 'moulins', from: 0.1, to: 0.5, type: 'eolienne' }, { kit: 'rangees', from: 0.55, to: 0.8, type: 'ble' }] },
  oktoberfest: { zones: [{ kit: 'guirlandes', from: 0.1, to: 0.45, n: 8, text: 'PROST', textColors: ['#2f6fd6', '#ffffff', '#ffffff'] }, { kit: 'mobilier', from: 0.5, to: 0.95, types: ['mai', 'reverbere'], every: 60 }, { kit: 'grandeRoue', from: 0.6, to: 0.8 }, { kit: 'village', from: 0.5, to: 0.95, house: 'fachwerk' }] },
  w_foret_noire: { far: [{ kind: 'canopee', a: 0, span: 6.2, d: 450, n: 16, h: 55, r: 220, c: 0x1f4a32 }], zones: [{ kit: 'village', from: 0.3, to: 0.42, house: 'fachwerk' }, { kit: 'animaux', from: 0.6, to: 0.72, type: 'vache' }] },
  w_berlin_neon: { zones: [{ kit: 'mobilier', from: 0, to: 0.999, types: ['reverbere', 'kiosque', 'reverbere', 'metro'], every: 34 }, { kit: 'guirlandes', from: 0.4, to: 0.55, n: 5, bulbs: [0xff3c8a, 0x3cf0ff, 0x9d5cff] }] },
  l_ring_des_forets: { far: [{ kind: 'canopee', a: 0, span: 6.2, d: 520, n: 18, h: 60, r: 230, c: 0x1f4a32 }, { kind: 'chaine', a: 0.6, span: 1.4, d: 900, n: 5, h: 220, r: 180, snow: true }], zones: [
    { kit: 'village', from: 0.1, to: 0.2, house: 'fachwerk' }, { kit: 'animaux', from: 0.3, to: 0.42, type: 'vache' }, { kit: 'rangees', from: 0.5, to: 0.62, type: 'vigne' }, { kit: 'village', from: 0.7, to: 0.8, house: 'fachwerk' }, { kit: 'moulins', from: 0.84, to: 0.98, type: 'eolienne' }] },
  m_circuit_des_pins: { zones: [{ kit: 'village', from: 0.4, to: 0.5, house: 'fachwerk' }] },
  m_grande_ceinture: { zones: [{ kit: 'portiques', from: 0, to: 0.999, every: 380 }, { kit: 'mobilier', from: 0, to: 0.999, types: ['reverbere'], every: 40 }] },
  c_plaine_aux_moulins: { zones: [{ kit: 'moulins', from: 0.05, to: 0.95, type: 'eolienne' }, { kit: 'rangees', from: 0.1, to: 0.4, type: 'ble' }, { kit: 'village', from: 0.45, to: 0.55, house: 'fachwerk' }, { kit: 'rangees', from: 0.6, to: 0.9, type: 'tournesol' }] },
  c_chicane_des_pins: { zones: [{ kit: 'village', from: 0.2, to: 0.3, house: 'fachwerk' }, { kit: 'animaux', from: 0.6, to: 0.75, type: 'vache' }] },
  c_autodrome_des_pinedes: { zones: [{ kit: 'gradins', from: 0.9, to: 0.99, tiers: 6 }, { kit: 'banderoles', from: 0.2, to: 0.5, text: 'GRAND PRIX', every: 120 }] },
  c_zone_industrielle: { zones: [{ kit: 'conteneurs', from: 0.1, to: 0.4 }, { kit: 'moulins', from: 0.5, to: 0.9, type: 'eolienne' }] },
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
