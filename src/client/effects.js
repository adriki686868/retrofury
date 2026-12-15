// Effets : traces de pneus (tampon circulaire, 1 draw call) et fumée (particules, 1 draw call).
import * as THREE from 'three';

export function createSkids(scene, max = 900) {
  const pos = new Float32Array(max * 18);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x241826, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.frustumCulled = false; m.renderOrder = 1;
  scene.add(m);
  let head = 0;
  const last = new Map();
  return {
    add(key, x, z, hx, hz, on) {
      const prev = last.get(key);
      if (!on) { last.delete(key); return; }
      last.set(key, [x, z]);
      if (!prev) return;
      const [px, pz] = prev;
      if ((x - px) ** 2 + (z - pz) ** 2 < 0.25) { last.set(key, prev); return; }
      const w = 0.17, ox = hz * w, oz = -hx * w, ha = this.heightAt ? this.heightAt(px, pz) : 0, hb = this.heightAt ? this.heightAt(x, z) : 0, ya = 0.08 + ha, yb = 0.08 + hb;
      const q = [px - ox, ya, pz - oz, px + ox, ya, pz + oz, x - ox, yb, z - oz, px + ox, ya, pz + oz, x + ox, yb, z + oz, x - ox, yb, z - oz];
      pos.set(q, head * 18);
      head = (head + 1) % max;
      g.attributes.position.needsUpdate = true;
    },
    clear() { pos.fill(0); g.attributes.position.needsUpdate = true; last.clear(); },
  };
}

const _c = new THREE.Color();
export function createSmoke(scene, max = 180) {
  const pos = new Float32Array(max * 3), alpha = new Float32Array(max), size = new Float32Array(max);
  const vel = new Float32Array(max * 3), life = new Float32Array(max), col = new Float32Array(max * 3).fill(1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  g.setAttribute('col', new THREE.BufferAttribute(col, 3)); // fumée colorée (tuning) : multiplie la couleur de base
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { color: { value: new THREE.Color(0xffe6d6) }, scale: { value: 400 } },
    vertexShader: `attribute float alpha; attribute float size; attribute vec3 col; varying float vA; varying vec3 vC; uniform float scale;
      void main(){ vA = alpha; vC = col; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; varying vec3 vC; uniform vec3 color;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(pow(color * vC, vec3(2.2)), vA * smoothstep(0.5, 0.1, d));
      #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  let head = 0;
  return {
    material: m,
    emit(x, y, z, vx, vz, s = 1, tint = 0, color = null) {
      const i = head; head = (head + 1) % max;
      if (color != null) { _c.set(color); col[i * 3] = _c.r * 1.15; col[i * 3 + 1] = _c.g * 1.15; col[i * 3 + 2] = _c.b * 1.15; } else col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 1;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      vel[i * 3] = vx * 0.3 + (Math.random() - 0.5) * 2; vel[i * 3 + 1] = 1 + Math.random(); vel[i * 3 + 2] = vz * 0.3 + (Math.random() - 0.5) * 2;
      life[i] = 1; size[i] = s;
    },
    update(dt) {
      for (let i = 0; i < max; i++) {
        if (life[i] <= 0) { alpha[i] = 0; continue; }
        life[i] -= dt * 1.1;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] += dt * 3.5;
        alpha[i] = Math.max(0, life[i]) * 0.3;
      }
      g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.col.needsUpdate = true;
    },
  };
}

/** Étincelles des chocs et des frottements de tôle : points additifs, gravité, vie courte (1 draw call). */
export function createSparks(scene, max = 220) {
  const pos = new Float32Array(max * 3), vel = new Float32Array(max * 3), life = new Float32Array(max), alpha = new Float32Array(max), floor = new Float32Array(max);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { scale: { value: 400 } },
    vertexShader: `attribute float alpha; varying float vA; uniform float scale;
      void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = max(1.5, 0.16 * scale / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; vec3 c = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.78, 0.35), vA * vA);
      gl_FragColor = vec4(c * 1.35, vA * smoothstep(0.5, 0.0, d)); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false; pts.renderOrder = 2;
  scene.add(pts);
  let head = 0, alive = 0;
  return {
    material: m,
    /** n étincelles en (x, y, z), projetées surtout selon (dx, dz), plus la vitesse de la voiture (vx, vz). */
    burst(x, y, z, dx, dz, vx, vz, n, power = 1) {
      for (let k = 0; k < n; k++) {
        const i = head; head = (head + 1) % max;
        const s = (2 + Math.random() * 5) * power;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; floor[i] = y - 0.42;
        vel[i * 3] = vx * 0.85 + dx * s + (Math.random() - 0.5) * 3 * power;
        vel[i * 3 + 1] = 1 + Math.random() * 3.5 * power;
        vel[i * 3 + 2] = vz * 0.85 + dz * s + (Math.random() - 0.5) * 3 * power;
        life[i] = 0.25 + Math.random() * 0.3;
      }
      alive = 1;
    },
    update(dt) {
      if (!alive) return;
      let any = 0;
      for (let i = 0; i < max; i++) {
        if (life[i] <= 0) { alpha[i] = 0; continue; }
        any = 1; life[i] -= dt;
        vel[i * 3 + 1] -= 14 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < floor[i]) { pos[i * 3 + 1] = floor[i]; vel[i * 3 + 1] *= -0.3; }
        alpha[i] = Math.min(1, Math.max(0, life[i]) * 3);
      }
      alive = any;
      g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true;
    },
    clear() { life.fill(0); alpha.fill(0); g.attributes.alpha.needsUpdate = true; },
  };
}

/** Traînées néon du boost (refonte 15/12) : deux rubans lumineux derrière les sorties d'échappement, qui passent
 *  du blanc-cyan au magenta puis s'éteignent en 0,5 s. Tampon circulaire partagé par toutes les voitures :
 *  1 seul appel de dessin, rien n'est recalculé sur le processeur pour l'effacement (âge calculé dans le shader). */
export function createBoostTrails(scene, max = 1600, pal = null) {
  const LIFE = 0.5, V = 12; // 2 quads par segment (un debout, un à plat) : visible de derrière comme de haut
  // pal = couleurs du boost [{ a, b, c }] (onglet Tuning) : 3e valeur de tr = n° de couleur de la voiture
  const PAL = (pal && pal.length ? pal : [{ a: new THREE.Color(0.3, 0.95, 1.0), b: new THREE.Color(1.0, 0.15, 0.8), c: new THREE.Color(0.4, 0.1, 1.0) }]);
  const NP = PAL.length, uPal = { value: PAL.flatMap((p) => [p.a, p.b, p.c].map((x) => new THREE.Vector3(x.r, x.g, x.b))) };
  const pos = new Float32Array(max * V * 3), tr = new Float32Array(max * V * 3).fill(-99);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('tr', new THREE.BufferAttribute(tr, 3).setUsage(THREE.DynamicDrawUsage));
  const uTime = { value: 0 };
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { uTime, uLife: { value: LIFE }, uPal },
    vertexShader: `attribute vec3 tr; uniform vec3 uPal[${NP * 3}]; varying vec2 vT; varying vec3 vA, vB, vC;
      void main(){ vT = tr.xy; int i = int(clamp(tr.z, 0.0, ${NP - 1}.0) + 0.5) * 3; // n° borné : jamais hors du tableau
        vA = uPal[0]; vB = uPal[1]; vC = uPal[2];
        for (int k = 1; k < ${NP}; k++) if (k * 3 == i) { vA = uPal[k * 3]; vB = uPal[k * 3 + 1]; vC = uPal[k * 3 + 2]; }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime, uLife; varying vec2 vT; varying vec3 vA, vB, vC;
      void main(){ float u = clamp((uTime - vT.x) / uLife, 0.0, 1.0); if (u >= 1.0) discard;
        float edge = clamp(1.0 - abs(vT.y * 2.0 - 1.0), 0.0, 1.0); // jamais négatif : pow() d'un nombre négatif = NaN = carrés noirs dans la lueur edge = edge * edge * (3.0 - 2.0 * edge);
        vec3 c = mix(clamp(vA, 0.0, 1.0), clamp(vB, 0.0, 1.0), smoothstep(0.05, 0.4, u));
        c = mix(c, clamp(vC, 0.0, 1.0), smoothstep(0.4, 1.0, u));
        c += vec3(0.6) * pow(edge, 6.0) * (1.0 - smoothstep(0.0, 0.2, u)); // fil blanc au cœur, juste derrière la voiture
        gl_FragColor = vec4(clamp(c * edge * pow(1.0 - u, 1.8) * 0.75, 0.0, 4.0), 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  scene.add(mesh);
  let head = 0, dirty = 0, from = 0, lastAdd = -99;
  const last = new Map();
  let pi = 0; // couleur du segment en cours
  const vert = (o, x, y, z, t, v) => { pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z; tr[o * 3] = t; tr[o * 3 + 1] = v; tr[o * 3 + 2] = pi; };
  return {
    /** Point courant de la traînée `key` (sortie d'échappement en (x, y, z)) ; on = boost actif. */
    add(key, x, y, z, on, time, col = 0) {
      const p = last.get(key);
      if (!on) { last.delete(key); return; }
      if (!p) { last.set(key, [x, y, z, time]); return; }
      const d2 = (x - p[0]) ** 2 + (z - p[2]) ** 2;
      if (d2 < 0.36) return; // segment trop court : on attend
      last.set(key, [x, y, z, time]);
      if (d2 > 100) return; // téléportation (remise en piste) : pas de ruban géant
      const d = Math.sqrt(d2), sx = -(z - p[2]) / d * 0.17, sz = (x - p[0]) / d * 0.13, h = 0.12, o = head * V;
      const t0 = p[3], t1 = time; pi = Number.isInteger(col) && col > 0 && col < NP ? col : 0;
      // ruban debout
      vert(o, p[0], p[1] - h, p[2], t0, 0); vert(o + 1, p[0], p[1] + h, p[2], t0, 1); vert(o + 2, x, y + h, z, t1, 1);
      vert(o + 3, p[0], p[1] - h, p[2], t0, 0); vert(o + 4, x, y + h, z, t1, 1); vert(o + 5, x, y - h, z, t1, 0);
      // ruban à plat
      vert(o + 6, p[0] - sx, p[1], p[2] - sz, t0, 0); vert(o + 7, p[0] + sx, p[1], p[2] + sz, t0, 1); vert(o + 8, x + sx, y, z + sz, t1, 1);
      vert(o + 9, p[0] - sx, p[1], p[2] - sz, t0, 0); vert(o + 10, x + sx, y, z + sz, t1, 1); vert(o + 11, x - sx, y, z - sz, t1, 0);
      if (!dirty) from = head;
      head = (head + 1) % max; dirty = Math.min(max, dirty + 1); lastAdd = time;
    },
    update(time) {
      uTime.value = time;
      mesh.visible = time - lastAdd < LIFE + 0.05; // rien à dessiner quand personne ne booste
      if (dirty) { // n'envoie à la carte graphique que les segments ajoutés depuis l'image précédente
        const P = g.attributes.position, A = g.attributes.tr, n1 = Math.min(dirty, max - from), n2 = dirty - n1;
        P.clearUpdateRanges(); A.clearUpdateRanges();
        P.addUpdateRange(from * V * 3, n1 * V * 3); A.addUpdateRange(from * V * 3, n1 * V * 3);
        if (n2 > 0) { P.addUpdateRange(0, n2 * V * 3); A.addUpdateRange(0, n2 * V * 3); }
        P.needsUpdate = true; A.needsUpdate = true; dirty = 0;
      }
    },
    clear() { tr.fill(-99); g.attributes.tr.clearUpdateRanges(); g.attributes.tr.needsUpdate = true; last.clear(); dirty = 0; },
  };
}
