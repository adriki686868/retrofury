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
