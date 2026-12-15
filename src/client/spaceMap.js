// Carte du système solaire de l'étape spatiale : la Terre (point de départ), la Lune, Mars, Saturne, Jupiter et le Soleil.
// Rendu seul (comme globe.js) ; la logique des astres est dans shared/space.js. Arrivée : la caméra part tout près de la
// Terre (suite du dézoom du globe) et recule jusqu'à la vue d'ensemble.
import * as THREE from 'three';
import { EARTH_GLSL, SATURN_RING_GLSL } from './planetGlsl.js';

const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

// Peau des astres dessinée en shader (pas de texture à charger)
const SKIN = {
  terre: `{ vec3 vV = cameraPosition - vW; float uT = 0.0; ${EARTH_GLSL}
    ec = col; } col = ec;`,
  lune: `float c = sin(n.x*9.0)*sin(n.y*8.0)*sin(n.z*10.0); col = mix(vec3(0.62,0.63,0.68), vec3(0.4,0.41,0.47), smoothstep(0.1,0.6,c));`,
  mars: `float c = sin(n.x*6.0+n.z*3.0)*sin(n.y*7.0); col = mix(vec3(0.78,0.36,0.2), vec3(0.5,0.2,0.12), smoothstep(0.0,0.7,c)); col = mix(col, vec3(0.95,0.9,0.88), smoothstep(0.86, 0.95, abs(n.y)));`,
  saturne: `float f = n.y + 0.006*sin(atan(n.z, n.x)*4.0 + n.y*30.0); float b = 0.5 + 0.22*sin(f*36.0) + 0.14*sin(f*77.0+1.3) + 0.08*sin(f*151.0+2.1);
    col = mix(vec3(0.66,0.5,0.31), vec3(0.94,0.86,0.66), clamp(b,0.0,1.0)); col = mix(col, vec3(0.52,0.58,0.64), smoothstep(0.72,0.95,n.y));`,
  jupiter: `float b = sin((n.y + sin(n.x*4.0)*0.06)*30.0); col = mix(vec3(0.93,0.85,0.72), vec3(0.72,0.42,0.28), b*0.5+0.5);
    float spot = length(vec2((atan(n.z, n.x) - 0.8) * 2.2, (n.y + 0.3) * 6.0)); col = mix(vec3(0.82,0.28,0.18), col, smoothstep(0.55, 0.9, spot));`,
};
function planetMat(kind) {
  return new THREE.ShaderMaterial({
    uniforms: { sunPos: { value: new THREE.Vector3() }, hi: { value: 0 } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.); }',
    fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec3 vW; uniform vec3 sunPos; uniform float hi;
      void main(){ vec3 n = vP; vec3 col; vec3 ec = vec3(0.0); ${SKIN[kind]}
        float l = clamp(dot(normalize(vN), normalize(sunPos - vW)) * 0.95 + 0.18, 0.08, 1.0);
        col = col * l + vec3(1.0, 0.85, 0.5) * hi * 0.25;
        gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// id -> [position, rayon, peau]
const BODIES = {
  terre: [[-9, 0, 2], 0.9, 'terre'], lune: [[-6.3, 1.3, 3.9], 0.32, 'lune'], mars: [[-3.2, 0, -0.8], 0.6, 'mars'],
  saturne: [[2.6, 0, 1.8], 1.25, 'saturne'], jupiter: [[7.2, 0, -1.4], 1.6, 'jupiter'], soleil: [[13.5, 0, 1], 2.4, null],
};
export const SPACE_ROUTE = ['terre', 'lune', 'mars', 'saturne', 'jupiter', 'soleil'];

export function createSpaceMap() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05040c);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 400);
  scene.add(new THREE.AmbientLight(0x404060, 0.6));
  const sunPos = new THREE.Vector3(...BODIES.soleil[0]);

  // Étoiles et voie lactée
  {
    const n = 2400, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(hash(i, 1, 2) - 0.5, (hash(i, 3, 4) - 0.5) * (i % 3 ? 1 : 0.25), hash(i, 5, 6) - 0.5).normalize().multiplyScalar(120 + hash(i, 7, 8) * 60);
      pos.set([v.x, v.y, v.z], i * 3); c.setHSL(0.6 + hash(i, 9, 1) * 0.2, 0.5, 0.7 + hash(i, 2, 9) * 0.3); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.35, vertexColors: true, sizeAttenuation: true })));
  }

  const bodies = {}, pickables = [];
  for (const [id, [p, r, skin]] of Object.entries(BODIES)) {
    const g = new THREE.Group(); g.position.set(...p);
    let mesh;
    if (skin) {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), planetMat(skin)); mesh.material.uniforms.sunPos.value.copy(sunPos);
    } else { // Soleil : boule incandescente + halo
      mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.68, 0.26) }));
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), gr = x.createRadialGradient(64, 64, 10, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,220,140,1)'); gr.addColorStop(0.35, 'rgba(255,140,40,0.55)'); gr.addColorStop(1, 'rgba(255,80,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      halo.scale.setScalar(r * 3.6); g.add(halo);
    }
    g.add(mesh);
    if (id === 'saturne') {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.24, r * 2.34, 160, 1), new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { R: { value: r } },
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec2 vP; uniform float R; ${SATURN_RING_GLSL}
          void main(){ vec4 c = ringAt(length(vP) / R); gl_FragColor = vec4(pow(c.rgb, vec3(2.2)), c.a);
          #include <colorspace_fragment>
          }`,
      }));
      ring.rotation.x = -Math.PI / 2 + 0.42; g.add(ring);
    }
    // anneau de sélection
    const sel = new THREE.Mesh(new THREE.RingGeometry(r * 1.25, r * 1.35, 64), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    sel.visible = false; g.add(sel);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(Math.max(r * 1.3, 0.8), 12, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.id = id; g.add(hit); pickables.push(hit);
    scene.add(g);
    bodies[id] = { g, mesh, sel, r };
  }
  // Orbites (ellipses fines autour du Soleil) et route du voyage (pointillés)
  for (const id of ['terre', 'mars', 'saturne', 'jupiter']) {
    const p = bodies[id].g.position, d = Math.hypot(p.x - sunPos.x, p.z - sunPos.z);
    const pts = []; for (let k = 0; k <= 128; k++) { const a = (k / 128) * Math.PI * 2; pts.push(new THREE.Vector3(sunPos.x + Math.cos(a) * d, 0, sunPos.z + Math.sin(a) * d * 0.55)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3a3460, transparent: true, opacity: 0.6 })));
  }
  let route = [];
  function setRoute(openCount) {
    for (const l of route) scene.remove(l);
    route = [];
    for (let i = 0; i + 1 < SPACE_ROUTE.length; i++) {
      const A = bodies[SPACE_ROUTE[i]].g.position, B = bodies[SPACE_ROUTE[i + 1]].g.position, pts = [];
      for (let k = 0; k <= 48; k++) { const t = k / 48; pts.push(A.clone().lerp(B, t).add(new THREE.Vector3(0, Math.sin(t * Math.PI) * 1.2, 0))); }
      const on = i < openCount;
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: on ? 0xffd23f : 0x6a5a8a, dashSize: 0.25, gapSize: 0.18, transparent: true, opacity: on ? 1 : 0.5 }));
      l.computeLineDistances(); route.push(l); scene.add(l);
    }
  }
  // États : locked / open / current / done (surbrillance de l'astre en cours)
  function setStates(states) { for (const [id, b] of Object.entries(bodies)) { b.state = states[id]; if (b.mesh.material.uniforms) b.mesh.material.uniforms.hi.value = states[id] === 'current' ? 1 : 0; } }

  // Caméra : orbite autour d'un point visé, recul d'arrivée depuis la Terre
  let W = 1, H = 1, yaw = -0.15, pitch = 0.42, dist = 25, distT = 25, look = new THREE.Vector3(2.2, 0, 0.5), lookT = look.clone(), sel = null, intro = 0;
  const HOME = new THREE.Vector3(2.2, 0, 0.5);
  function startIntro() { intro = 1; dist = 2.2; look.copy(bodies.terre.g.position); lookT.copy(HOME); distT = 25; }
  function focus(id) { sel = id; lookT.copy(bodies[id].g.position); distT = Math.max(6, bodies[id].r * 5.5); for (const [k, b] of Object.entries(bodies)) b.sel.visible = k === id; }
  function unfocus() { sel = null; lookT.copy(HOME); distT = 25; for (const b of Object.values(bodies)) b.sel.visible = false; }
  function drag(dx, dy) { yaw -= dx * 0.004; pitch = THREE.MathUtils.clamp(pitch + dy * 0.003, 0.05, 1.2); }
  function zoom(d) { distT = THREE.MathUtils.clamp(distT + d * 8, 5, 40); }
  function update(dt) {
    const k = 1 - Math.exp(-dt * (intro ? 1.1 : 3.5));
    dist += (distT - dist) * k; look.lerp(lookT, k);
    if (intro && Math.abs(dist - distT) < 0.3) intro = 0;
    camera.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(look);
    const t = performance.now() / 1000;
    for (const [id, b] of Object.entries(bodies)) { b.mesh.rotation.y = t * (id === 'soleil' ? 0.05 : 0.15); b.sel.lookAt(camera.position); if (b.sel.visible) b.sel.material.opacity = 0.6 + Math.sin(t * 4) * 0.4; }
    for (const l of route) l.material.dashOffset = -t * 0.4;
  }
  function resize(w, h) { W = w; H = h; camera.aspect = w / h; camera.fov = w / h < 1 ? 60 : 42; camera.updateProjectionMatrix(); }
  const tmp = new THREE.Vector3();
  function screenOf(id, w, h) {
    const b = bodies[id]; tmp.copy(b.g.position); tmp.y += id === 'terre' ? -b.r * 1.7 : b.r * 1.35; // Terre : étiquette en dessous (sinon elle chevauche la Lune)
    tmp.project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h, visible: tmp.z < 1 };
  }
  const ray = new THREE.Raycaster();
  function pick(nx, ny) { ray.setFromCamera({ x: nx, y: ny }, camera); const h = ray.intersectObjects(pickables)[0]; return h ? h.object.userData.id : null; }
  return { scene, camera, update, resize, focus, unfocus, drag, zoom, pick, screenOf, setStates, setRoute, startIntro, get selected() { return sel; } };
}
