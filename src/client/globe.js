// Globe 3D du Tour du monde : planète low-poly, pays du parcours mis en valeur, arcs du voyage.
// Seul le rendu est ici (facile à refaire lors du travail graphique) ; la logique du Tour reste dans shared/tour.js.
import * as THREE from 'three';
import { LAND, COUNTRIES } from './worldData.js';

const landBits = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0));
const isLand = (lon, lat) => {
  const x = Math.max(0, Math.min(359, Math.floor(lon + 180))), y = Math.max(0, Math.min(179, Math.floor(90 - lat)));
  const i = y * 360 + x;
  return (landBits[i >> 3] >> (i & 7)) & 1;
};
// lon/lat (degrés) -> point de la sphère (y vers le haut, lon 0 face à +z)
export function ll2v(lon, lat, r = 1, out = new THREE.Vector3()) {
  const a = THREE.MathUtils.degToRad(lon), b = THREE.MathUtils.degToRad(lat);
  return out.set(Math.cos(b) * Math.sin(a) * r, Math.sin(b) * r, Math.cos(b) * Math.cos(a) * r);
}
const v2ll = (v) => [THREE.MathUtils.radToDeg(Math.atan2(v.x, v.z)), THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(v.y / v.length(), -1, 1)))];
function inRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// Rectangle englobant de chaque contour : la plupart des points sont écartés sans parcourir le contour
// (fabrication du globe ~10× plus rapide : elle figeait le menu ~0,5 s)
const RING_BOX = Object.entries(COUNTRIES).map(([code, c]) => [code, c.rings.map((r) => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, x1, y0, y1, r];
})]);
const countryAt = (lon, lat) => {
  for (const [code, rs] of RING_BOX) for (const [x0, x1, y0, y1, r] of rs) if (lon >= x0 && lon <= x1 && lat >= y0 && lat <= y1 && inRing(lon, lat, r)) return code;
  return null;
};

// Petit bruit déterministe pour varier les couleurs des facettes
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

export const STATE_COLORS = { locked: 0x6b5a7a, open: 0xff7a45, done: 0xffd23f, current: 0xff5a3c };

export function createGlobe() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x140a1e);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  camera.position.set(0, 0.35, 3.4);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.HemisphereLight(0xffe6c8, 0x2a1433, 1.4));
  const sun = new THREE.DirectionalLight(0xffd2a0, 2.2);
  sun.position.set(3, 2, 4);
  scene.add(sun);

  // Étoiles
  {
    const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(hash(i, 1, 2) - 0.5, hash(i, 3, 4) - 0.5, hash(i, 5, 6) - 0.5).normalize().multiplyScalar(30 + hash(i, 7, 8) * 20);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff3e0, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.8 })));
  }

  const root = new THREE.Group(); // tourne avec le glisser
  scene.add(root);

  // Planète : icosaèdre subdivisé, relief et couleur par facette
  const geo = new THREE.IcosahedronGeometry(1, 36);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3(), cen = new THREE.Vector3();
  const radiusAt = (p) => { const [lon, lat] = v2ll(p); const land = isLand(lon, lat); const c = land ? countryAt(lon, lat) : null; return c ? 1.026 : land ? 1.012 + hash(p.x * 9, p.y * 9, p.z * 9) * 0.006 : 1.0; };
  // Chaque sommet est partagé par ~6 facettes : on met en cache son rayon (évite ~80 % des tests de pays, gros gel à l'ouverture)
  const rCache = new Map();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const key = Math.round(v.x * 1e5) * 4e10 + Math.round(v.y * 1e5) * 2e5 + Math.round(v.z * 1e5);
    let r = rCache.get(key); if (r === undefined) { r = radiusAt(v); rCache.set(key, r); }
    v.multiplyScalar(r); pos.setXYZ(i, v.x, v.y, v.z);
  }
  const colors = new Float32Array(pos.count * 3);
  const faceCountry = [];
  const col = new THREE.Color();
  for (let f = 0; f < pos.count / 3; f++) {
    cen.set(0, 0, 0);
    for (let k = 0; k < 3; k++) cen.add(v.fromBufferAttribute(pos, f * 3 + k));
    cen.divideScalar(3);
    const [lon, lat] = v2ll(cen), n = hash(cen.x * 13, cen.y * 13, cen.z * 13);
    const land = isLand(lon, lat), c = land ? countryAt(lon, lat) : null;
    faceCountry.push(c);
    if (!land) col.setHSL(0.585 + n * 0.015, 0.62, 0.36 + n * 0.05 - Math.abs(lat) / 700);
    else if (Math.abs(lat) > 66) col.setHSL(0.6, 0.15, 0.86 + n * 0.08);
    else if (Math.abs(lat) > 14 && Math.abs(lat) < 34 && n > 0.45) col.setHSL(0.1, 0.5, 0.58 + n * 0.08); // déserts
    else if (Math.abs(lat) > 55) col.setHSL(0.36, 0.25, 0.36 + n * 0.08); // toundra / taïga
    else col.setHSL(0.31 + n * 0.03, 0.45, 0.33 + n * 0.08);
    for (let k = 0; k < 3; k++) colors.set([col.r, col.g, col.b], (f * 3 + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const baseColors = colors.slice();
  const planet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 }));
  root.add(planet);

  // Halo d'atmosphère
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.1, 48, 32), new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vN; void main(){ float k = pow(0.72 - dot(vN, vec3(0.0,0.0,1.0)), 3.0); gl_FragColor = vec4(1.0,0.6,0.45,1.0) * k * 0.75; }',
  }));
  scene.add(atmo);

  // Contours des pays du parcours
  const borders = {};
  for (const [code, c] of Object.entries(COUNTRIES)) {
    const g = new THREE.Group();
    for (const ring of c.rings) {
      const pts = ring.map(([lon, lat]) => ll2v(lon, lat, 1.03));
      g.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xfff3e0, transparent: true, opacity: 0.85 })));
    }
    borders[code] = g; root.add(g);
  }

  // Repères (épingles) et arcs du voyage
  const pins = {};
  for (const [code, c] of Object.entries(COUNTRIES)) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), new THREE.MeshBasicMaterial({ color: 0xfff3e0 }));
    stem.position.y = 0.045;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff7a45, emissive: 0xff7a45, emissiveIntensity: 0.6 }));
    head.position.y = 0.095;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.04, 24), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.003;
    g.add(stem, head, ring);
    const p = ll2v(c.center[0], c.center[1], 1.026);
    g.position.copy(p);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
    pins[code] = { g, head, ring }; root.add(g);
  }
  let arcs = [];
  function setRoute(codes, openCount) {
    for (const a of arcs) root.remove(a);
    arcs = [];
    for (let i = 0; i + 1 < codes.length; i++) {
      const A = ll2v(...COUNTRIES[codes[i]].center, 1), B = ll2v(...COUNTRIES[codes[i + 1]].center, 1);
      const pts = [];
      for (let k = 0; k <= 64; k++) {
        const t = k / 64, p = A.clone().lerp(B, t).normalize();
        pts.push(p.multiplyScalar(1.035 + Math.sin(t * Math.PI) * (0.02 + 0.07 * A.angleTo(B))));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineDashedMaterial({ color: i + 1 < openCount ? 0xffd23f : 0x9a88aa, dashSize: 0.03, gapSize: 0.02, transparent: true, opacity: i + 1 < openCount ? 1 : 0.55 }));
      line.computeLineDistances();
      arcs.push(line); root.add(line);
    }
  }

  // États des pays : couleur des facettes et des épingles
  function setCountryStates(states) { // { FR: 'open' | 'locked' | 'done' | 'current' }
    const c = geo.attributes.color;
    c.array.set(baseColors);
    for (let f = 0; f < faceCountry.length; f++) {
      const code = faceCountry[f]; if (!code || !states[code]) continue;
      col.setHex(STATE_COLORS[states[code]]);
      const n = hash(f, 1, 1) * 0.12 - 0.06; col.offsetHSL(0, 0, n);
      for (let k = 0; k < 3; k++) c.array.set([col.r, col.g, col.b], (f * 3 + k) * 3);
    }
    c.needsUpdate = true;
    for (const [code, p] of Object.entries(pins)) {
      const st = states[code] || 'locked';
      p.head.material.color.setHex(STATE_COLORS[st]); p.head.material.emissive.setHex(STATE_COLORS[st]);
      p.ring.visible = st === 'current';
      borders[code].children.forEach((l) => { l.material.opacity = st === 'locked' ? 0.35 : 0.9; });
    }
  }

  // Rotation : glisser à la souris / au doigt, inertie, et vol vers un pays
  let W = 1, H = 1, shift = 0, shiftT = 0;
  let yaw = -0.3, pitch = 0.25, vYaw = 0, vPitch = 0, target = null, dist = 3.7, distT = 3.7, idle = 0;
  function focus(code, close = true) {
    const [lon, lat] = COUNTRIES[code].center;
    target = [-THREE.MathUtils.degToRad(lon), THREE.MathUtils.degToRad(lat) * 0.85];
    distT = close ? 3.1 : 3.7; shiftT = close ? 0.2 : 0;
  }
  function unfocus() { shiftT = 0; distT = 3.7; }
  // Départ vers l'espace : la Terre recule et rapetisse au milieu des étoiles
  function leave() { target = null; shiftT = 0; distT = 26; }
  function drag(dx, dy) { target = null; vYaw = dx * 0.006; vPitch = dy * 0.006; yaw += vYaw; pitch = THREE.MathUtils.clamp(pitch + vPitch, -1.2, 1.2); idle = 0; }
  function zoom(d) { distT = THREE.MathUtils.clamp(distT + d, 2.4, 5); }
  function update(dt) {
    idle += dt;
    if (target) {
      let d = target[0] - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const k = 1 - Math.exp(-dt * 4);
      yaw += d * k; pitch += (target[1] - pitch) * k;
      if (Math.abs(d) < 0.002 && Math.abs(target[1] - pitch) < 0.002) target = null;
    } else {
      vYaw *= Math.exp(-dt * 3); vPitch *= Math.exp(-dt * 3);
      if (idle > 0.1) { yaw += vYaw; pitch = THREE.MathUtils.clamp(pitch + vPitch, -1.2, 1.2); }
      if (idle > 6) yaw += dt * 0.04; // rotation lente au repos
    }
    dist += (distT - dist) * (1 - Math.exp(-dt * 4));
    root.rotation.set(pitch, yaw, 0, 'XYZ');
    camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0);
    shift += (shiftT - shift) * (1 - Math.exp(-dt * 4));
    if (Math.abs(shift) > 0.001) camera.setViewOffset(W, H, W * shift, 0, W, H); else camera.clearViewOffset();
    const t = performance.now() / 1000;
    for (const p of Object.values(pins)) if (p.ring.visible) { const s = 1 + (t * 1.2 % 1) * 1.6; p.ring.scale.setScalar(s); p.ring.material.opacity = 1 - (t * 1.2 % 1); }
    for (const a of arcs) a.material.dashOffset = -t * 0.05;
  }
  function resize(w, h) { W = w; H = h; camera.aspect = w / h; camera.fov = w / h < 1 ? 55 : 40; camera.updateProjectionMatrix(); }
  // Position écran d'un pays (pour les étiquettes HTML) ; visible = face caméra
  const tmp = new THREE.Vector3();
  function screenOf(code, w, h) {
    const c = COUNTRIES[code];
    ll2v(c.center[0], c.center[1], 1.13, tmp);
    tmp.applyMatrix4(root.matrixWorld);
    const facing = tmp.clone().normalize().dot(camera.position.clone().normalize());
    tmp.project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h, visible: facing > 0.2 };
  }
  // Clic sur la planète -> pays du parcours touché (ou le plus proche à moins de ~8°)
  const ray = new THREE.Raycaster();
  function pick(nx, ny) {
    ray.setFromCamera({ x: nx, y: ny }, camera);
    const hit = ray.intersectObject(planet)[0];
    if (!hit) return null;
    const local = root.worldToLocal(hit.point.clone());
    const [lon, lat] = v2ll(local);
    const c = countryAt(lon, lat);
    if (c) return c;
    let best = null, bd = 8;
    for (const [code, cc] of Object.entries(COUNTRIES)) { const d = ll2v(...cc.center).angleTo(local.normalize()) * 57.3; if (d < bd) { bd = d; best = code; } }
    return best;
  }
  return { scene, camera, update, resize, focus, unfocus, leave, drag, zoom, pick, screenOf, setCountryStates, setRoute };
}
