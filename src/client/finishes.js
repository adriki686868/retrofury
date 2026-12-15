// Finitions de peinture (garage) : tout est calculé par le rendu (aucune texture en plus, mémoire graphique inchangée).
// Les motifs et dégradés sont dessinés dans le repère de la voiture (x côté, y haut, z avant, en mètres).
import * as THREE from 'three';
import { FINISHES } from '../shared/custom.js';

const IDX = Object.fromEntries(FINISHES.map((f, i) => [f.id, i]));
/** Numéro de type de finition pour le shader. */
export const finishType = (id) => FINISHES[IDX[id] ?? 0].type;

// Paramètres par type : [rugosité, métal, intensité des reflets]
const BASE = {
  0: null, 1: [0.03, 0.25, 2.6], 2: [1.0, 0.0, 0.15], 3: [0.5, 0.15, 0.9], 4: [0.32, 0.7, 1.6], 5: [0.2, 0.35, 1.8],
  6: [0.05, 1.0, 2.4], 7: [0.4, 0.9, 1.4], 8: [0.18, 0.3, 1.7], 9: [0.18, 0.3, 1.7], 10: [0.2, 0.6, 1.9],
  11: [0.3, 0.35, 1.4], 12: [0.35, 0.2, 1.1], 13: [0.7, 0.05, 0.6],
  14: [0.06, 0.2, 2.4], 15: [0.5, 0.2, 1.0], 16: [0.12, 0.8, 2.2], 17: [0.25, 0.3, 1.4], 18: [0.9, 0.0, 0.2],
};
// Horloge commune des finitions animées (peaux de l'Ère dimensionnelle) : avancée par la boucle du jeu
export const FIN_T = { value: 0 };

export const FINISH_VERT_HEAD = 'uniform mat4 uRfLocal;\nvarying vec3 vRfPos;\nvarying vec3 vRfN;\n';
export const FINISH_VERT = 'vRfPos = (uRfLocal * vec4(transformed, 1.0)).xyz; vRfN = normalize(mat3(uRfLocal) * objectNormal);\n';
export const FINISH_FRAG_HEAD = `uniform int uFin; uniform vec3 uTint2; uniform vec4 uBox; uniform vec2 uRM; uniform float uTime;
varying vec3 vRfPos; varying vec3 vRfN;
float rfH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float rfN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rfH(i), rfH(i + vec3(1,0,0)), f.x), mix(rfH(i + vec3(0,1,0)), rfH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(rfH(i + vec3(0,0,1)), rfH(i + vec3(1,0,1)), f.x), mix(rfH(i + vec3(0,1,1)), rfH(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 rfHue(float h) { return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
// motif 2D projeté selon la face (dessus / côtés / avant-arrière)
vec2 rfUV(vec3 p, vec3 n) { vec3 a = abs(n); return a.y > max(a.x, a.z) ? p.xz : a.x > a.z ? p.zy : p.xy; }
`;
// Bloc inséré juste avant l'éclairage : rfK = part « peinture » du pixel (0 = vitres, feux, pneus…), rfT = teinte choisie
export const FINISH_FRAG = `
if (uFin > 0 && rfK > 0.001) {
  vec3 P = vRfPos, Nm = normalize(vRfN), V = normalize(vViewPosition);
  float fres = 1.0 - clamp(dot(normal, V), 0.0, 1.0);
  float zf = clamp((P.z - uBox.x) / uBox.y, 0.0, 1.0), yf = clamp((P.y - uBox.z) / uBox.w, 0.0, 1.0);
  vec3 col = diffuseColor.rgb; float rr = uRM.x, mm = uRM.y; vec3 glow = vec3(0.0);
  if (uFin == 4) { // métallisé : paillettes fines qui scintillent selon l'angle
    float s = rfH(floor(P * 260.0)); float tw = step(0.9, s) * pow(abs(dot(normal, normalize(vec3(s - 0.5, 0.7, 0.4)))), 6.0);
    col *= 0.85 + 0.15 * s; rr = mix(rr, 0.08, tw); col += tw * 0.35 * (rfT + 0.3);
  } else if (uFin == 5) { // nacré : la teinte glisse vers une couleur pâle sur les bords
    col = mix(col, mix(rfT, vec3(1.0), 0.6) * vec3(0.9, 0.95, 1.1) * (0.8 + 0.4 * lumS), smoothstep(0.25, 0.95, fres));
  } else if (uFin == 6) { // chrome teinté
    col = mix(rfT, vec3(1.0), 0.35) * (0.55 + 0.6 * lumS);
  } else if (uFin == 7) { // aluminium brossé : fines stries dans la longueur
    float st = rfN(vec3(P.x * 3.0, P.y * 140.0, P.z * 3.0)) * 0.6 + rfN(vec3(P.x * 2.0, P.y * 420.0, P.z)) * 0.4;
    col = mix(rfT, vec3(0.85), 0.4) * (0.7 + 0.35 * st) * (0.6 + 0.5 * lumS); rr = mix(0.22, 0.5, st);
  } else if (uFin == 8) { // dégradé avant → arrière
    col = mix(uTint2, rfT, smoothstep(0.0, 1.0, zf)) * (0.35 + 0.75 * lumS);
  } else if (uFin == 9) { // dégradé bas → haut (coucher de soleil)
    col = mix(uTint2, rfT, smoothstep(0.2, 0.8, yf)) * (0.35 + 0.75 * lumS);
  } else if (uFin == 10) { // caméléon : la couleur tourne avec l'angle de vue
    float h = fres * 0.9 + dot(Nm, vec3(0.15, 0.3, 0.1));
    col = mix(rfT, rfHue(fract(h + 0.55)), 0.75) * (0.45 + 0.7 * lumS);
  } else if (uFin == 11) { // carbone : tressage sergé, la teinte en reflet
    vec2 uv = rfUV(P, Nm) * 11.0; vec2 c = floor(uv), f = fract(uv);
    float dir = mod(c.x + c.y, 2.0); float w = dir > 0.5 ? f.x : f.y; float band = 0.5 + 0.5 * sin(w * 3.1416);
    col = mix(vec3(0.012), mix(vec3(0.09), rfT * 0.25, 0.3), band * band);
    rr = mix(0.12, 0.45, 1.0 - band); mm = 0.25;
  } else if (uFin == 12) { // grille néon rétro : lignes lumineuses de la 2e couleur
    vec2 uv = rfUV(P, Nm) * 2.6; vec2 g = abs(fract(uv) - 0.5); float ln = 1.0 - smoothstep(0.0, 0.035, 0.5 - max(g.x, g.y));
    col = rfT * 0.25 * (0.4 + 0.8 * lumS); col = mix(col, uTint2, ln * 0.6); glow = uTint2 * ln * 1.4;
  } else if (uFin == 13) { // camouflage néon : 3 tons doux
    float n = rfN(P * 1.3) * 0.65 + rfN(P * 3.1 + 7.0) * 0.35;
    col = (n < 0.42 ? rfT : n < 0.58 ? uTint2 : mix(rfT, vec3(0.04), 0.7)) * (0.4 + 0.7 * lumS);
  } else if (uFin == 14) { // cristal givré (Lisière d'Oort) : facettes de glace, cœur bleu qui pulse
    float fa = rfH(floor(P * 5.0 + Nm * 0.5)); vec3 ice = mix(vec3(0.55, 0.78, 0.95), vec3(0.92, 0.97, 1.0), fa);
    col = mix(ice * (0.45 + 0.55 * lumS), vec3(1.0), pow(fres, 3.0) * 0.6);
    float core = 1.0 - smoothstep(0.0, 1.6, length(vec2(P.x, (zf - 0.5) * uBox.y * 0.6)));
    glow = vec3(0.15, 0.55, 1.0) * core * (0.55 + 0.45 * sin(uTime * 3.2)) * 1.2;
  } else if (uFin == 15) { // lave et givre (Proxima Écarlate) : un flanc en fusion, l'autre gelé
    if (P.x < 0.0) { float n = rfN(P * 1.8 + vec3(0.0, 0.0, -uTime * 0.35)) * 0.7 + rfN(P * 5.0 + 3.0) * 0.3;
      float crack = 1.0 - smoothstep(0.0, 0.07, abs(n - 0.5));
      col = vec3(0.05, 0.02, 0.015) * (0.6 + 0.6 * lumS); glow = mix(vec3(1.0, 0.25, 0.03), vec3(1.0, 0.75, 0.2), crack) * crack * 2.2; rr = 0.85;
    } else { float n = rfN(P * 4.0) * 0.6 + rfN(P * 14.0) * 0.4;
      col = mix(vec3(0.55, 0.72, 0.9), vec3(0.95, 0.98, 1.0), smoothstep(0.35, 0.7, n)) * (0.5 + 0.55 * lumS); rr = mix(0.15, 0.6, n); }
  } else if (uFin == 16) { // holographique (Nébuleuse Chromatique) : arc-en-ciel qui glisse avec l'angle et les reliefs
    float h = fres * 1.4 + P.z * 0.12 + P.y * 0.35 + dot(Nm, vec3(0.2, 0.1, 0.3));
    col = mix(rfHue(fract(h)), vec3(1.0), 0.18) * (0.5 + 0.65 * lumS); glow = rfHue(fract(h + 0.33)) * pow(fres, 3.0) * 0.5;
  } else if (uFin == 17) { // plasma (Pulsar Métronome) : veines blanches qui battent une fois par seconde
    float n = abs(rfN(P * 2.2 + vec3(uTime * 0.2, 0.0, 0.0)) - 0.5) * 2.0; float vein = 1.0 - smoothstep(0.0, 0.12, n);
    float beat = pow(0.5 + 0.5 * cos(uTime * 6.2832), 6.0);
    col = mix(vec3(0.05, 0.06, 0.12), rfT * 0.3, 0.4) * (0.5 + 0.6 * lumS); glow = vec3(0.85, 0.9, 1.0) * vein * (0.35 + 1.8 * beat);
  } else if (uFin == 18) { // vide (Horizon Noir) : noir qui avale la lumière, contour doré
    col = vec3(0.004); glow = vec3(1.0, 0.68, 0.22) * smoothstep(0.62, 0.97, fres) * 1.5; rr = 1.0; mm = 0.0;
  } else if (uFin == 2) { col *= 0.85; } else if (uFin == 1) { col *= 0.9; glow = vec3(pow(fres, 4.0) * 0.25) * mix(rfT, vec3(1.0), 0.6); } // mat : un peu plus sourd
  diffuseColor.rgb = mix(diffuseColor.rgb, col, rfK);
  roughnessFactor = mix(roughnessFactor, rr, rfK); metalnessFactor = mix(metalnessFactor, mm, rfK);
  totalEmissiveRadiance += glow * rfK;
}
`;

/** Prépare les réglages de finition d'un matériau de peinture (avant la compilation du shader). */
export function finishUniforms() {
  return { uFin: { value: 0 }, uTint2: { value: new THREE.Color(0x2a1060) }, uBox: { value: new THREE.Vector4(-2, 4, 0, 1.3) }, uRM: { value: new THREE.Vector2(0.3, 0.3) }, uRfLocal: { value: new THREE.Matrix4() }, uTime: FIN_T };
}
/** Applique une finition (id) et une 2e couleur à un matériau de peinture. */
export function setFinishUniforms(mat, id, color2) {
  const U = mat.userData.fin; if (!U) return;
  const t = finishType(id), b = BASE[t];
  U.uFin.value = t;
  if (b) { U.uRM.value.set(b[0], b[1]); mat.envMapIntensity = b[2]; } else mat.envMapIntensity = 1.6;
  if (color2 != null) U.uTint2.value.set(color2);
}
