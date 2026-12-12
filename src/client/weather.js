// Météo par circuit : pluie, averse, tempête de neige (vent). Purement visuel (aucun effet sur la physique,
// donc identique en solo et en ligne). Un nuage de particules qui suit la caméra, animé dans le shader.
import * as THREE from 'three';
import { REGIONS } from '../shared/tour.js';

// Pays froids : tempête de neige ; pays pluvieux : pluie
const COLD = new Set(['boreal', 'canada', 'islande']);
const RAINY = new Set(['royaumeuni', 'nz', 'inde', 'bresil']);
const REGION_OF = {};
for (const r of REGIONS) for (const e of r.events) for (const t of [e.track, ...(e.tracks || [])]) if (t && !REGION_OF[t]) REGION_OF[t] = r.id;

function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; }

// Choix de la météo : défini à la main (def.weather) sinon selon le pays et le thème
export function weatherFor(def) {
  if (def.weather) return def.weather;
  const reg = REGION_OF[def.id], h = hash(def.id || '');
  if (def.theme === 'snow') return COLD.has(reg) ? 'blizzard' : 'snow';
  if (COLD.has(reg)) return h < 0.6 ? 'blizzard' : 'snow';
  if (RAINY.has(reg)) return h < 0.7 ? 'rain' : 'storm';
  if (def.theme === 'city') return h < 0.25 ? 'rain' : 'clear';
  return h < 0.12 ? 'rain' : 'clear';
}

const KINDS = {
  rain:     { n: 3000, fall: 30, wind: 3,  len: 1.4, size: 2.6, color: [0.8, 0.86, 1.0],   alpha: 0.62,  fog: 0.7 },
  storm:    { n: 5000, fall: 38, wind: 9,  len: 1.9, size: 3.0, color: [0.78, 0.84, 0.98], alpha: 0.6,  fog: 0.5 },
  blizzard: { n: 8000, fall: 7,  wind: 16, len: 0,   size: 2.2, color: [1, 1, 1],          alpha: 0.9,  fog: 0.3 },
};

export function buildWeather(scene, root, def, quality = 'high') {
  const kind = weatherFor(def), K = KINDS[kind];
  const uniforms = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  if (!K) return { kind, uniforms };
  // Visibilité réduite : on rapproche le brouillard
  if (scene.fog) { scene.fog.near *= K.fog; scene.fog.far *= K.fog; scene.fog.color.lerp(new THREE.Color(kind === 'blizzard' ? 0xe8eef8 : 0x8a93a8), kind === 'rain' ? 0.25 : 0.45); }
  const n = Math.round(K.n * (quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : 1));
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = Math.random() * 120 - 60; pos[i * 3 + 1] = Math.random() * 40; pos[i * 3 + 2] = Math.random() * 120 - 60; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `uniform float uTime; uniform vec3 uCam; varying float vA;
      void main(){
        vec3 p = position;
        float t = uTime + p.x * 0.013;
        p.y = mod(p.y - t * ${K.fall.toFixed(1)}, 40.0);
        p.x += t * ${K.wind.toFixed(1)} + sin(t * 1.3 + p.z) * ${(K.wind * 0.15).toFixed(2)};
        p.xz = mod(p.xz - uCam.xz + 60.0, 120.0) - 60.0 + uCam.xz;
        p.y += uCam.y - 12.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(${(90 * K.size).toFixed(1)} / -mv.z, 1.0, ${(6 * K.size).toFixed(1)});
        vA = smoothstep(80.0, 10.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA;
      void main(){
        vec2 d = gl_PointCoord - 0.5;
        ${K.len ? 'if (abs(d.x) > 0.09) discard; float a = 1.0 - abs(d.y) * 2.0;' : 'if (dot(d,d) > 0.25) discard; float a = 1.0;'}
        gl_FragColor = vec4(${K.color.map((c) => c.toFixed(2)).join(', ')}, ${K.alpha.toFixed(2)} * a * vA);
      }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; root.add(pts);
  return { kind, uniforms };
}
