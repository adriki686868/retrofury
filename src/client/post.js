// Post-traitement (lueur néon / bloom). Chargé seulement si l'option est activée : sinon aucun coût.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/** Étalonnage « néon » : saturation, contraste, ombres teintées violet, vignette. */
export const GRADE = { sat: 1.25, contrast: 1.12, vignette: 0.32 };
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, sat: { value: GRADE.sat }, contrast: { value: GRADE.contrast }, vig: { value: GRADE.vignette } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, contrast, vig; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, sat);
      c = (c - 0.5) * contrast + 0.5;
      c += vec3(0.035, 0.0, 0.06) * (1.0 - smoothstep(0.0, 0.45, l)); // ombres violettes
      vec2 d = vUv - 0.5; c *= 1.0 - vig * dot(d, d) * 2.2;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

/** Réglages de la lueur : seuil haut = seuls les néons, feux et boosts brillent. */
export const BLOOM = { strength: 0.8, radius: 0.45, threshold: 1.5 };

export function createPost(renderer, scene, camera) {
  // anticrénelage (MSAA x4) dans le rendu intermédiaire : sans lui, la lueur rend les contours des voitures crénelés
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  const pass = new RenderPass(scene, camera);
  // demi-résolution pour la lueur : quasi invisible à l'œil, 4 fois moins de pixels à traiter
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  composer.addPass(pass); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(new ShaderPass(GradeShader));
  return {
    render(sc, cam) { pass.scene = sc; pass.camera = cam; composer.render(); },
    resize(w, h, ratio) { composer.setPixelRatio(ratio); composer.setSize(w, h); bloom.resolution.set(Math.max(1, (w * ratio) / 2), Math.max(1, (h * ratio) / 2)); },
    set(o) { Object.assign(BLOOM, o); bloom.strength = BLOOM.strength; bloom.radius = BLOOM.radius; bloom.threshold = BLOOM.threshold; },
    dispose() { composer.dispose(); },
  };
}
