// Post-traitement (lueur néon / bloom). Chargé seulement si l'option est activée : sinon aucun coût.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/** Réglages de la lueur : seuil haut = seuls les néons, feux et boosts brillent. */
export const BLOOM = { strength: 0.55, radius: 0.5, threshold: 0.82 };

export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  const pass = new RenderPass(scene, camera);
  // demi-résolution pour la lueur : quasi invisible à l'œil, 4 fois moins de pixels à traiter
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), BLOOM.strength, BLOOM.radius, BLOOM.threshold);
  composer.addPass(pass); composer.addPass(bloom); composer.addPass(new OutputPass());
  return {
    render(sc, cam) { pass.scene = sc; pass.camera = cam; composer.render(); },
    resize(w, h, ratio) { composer.setPixelRatio(ratio); composer.setSize(w, h); bloom.resolution.set(Math.max(1, (w * ratio) / 2), Math.max(1, (h * ratio) / 2)); },
    set(o) { Object.assign(BLOOM, o); bloom.strength = BLOOM.strength; bloom.radius = BLOOM.radius; bloom.threshold = BLOOM.threshold; },
    dispose() { composer.dispose(); },
  };
}
