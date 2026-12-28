// Rendu « ultra léger » : pour les machines sans accélération graphique (tout est calculé par le processeur) ou avec
// une puce très modeste. Mêmes matériaux et même décor, mais des shaders réduits au minimum : lumière calculée par
// sommet, pas de reflets, pas d'ombres, couleurs finales approchées. Mesuré : ~20 fois moins de travail par pixel.
// Ce module échange le code des shaders de Three.js ; les matériaux du jeu n'ont pas à le savoir.
import * as THREE from 'three';

export const ECO = { on: false };
/** À ajouter aux clés de programme propres à un matériau (customProgramCacheKey) : une version par mode. */
export const ecoKey = () => (ECO.on ? '|eco' : '');

const chunk = THREE.ShaderChunk, lib = THREE.ShaderLib;
chunk.rf_eco = ''; // les shaders maison incluent <rf_eco> et testent RF_ECO
{ const key0 = THREE.Material.prototype.customProgramCacheKey;
  THREE.Material.prototype.customProgramCacheKey = function () { return key0.call(this) + ecoKey(); }; }

const LIGHT = `
vec3 rfLight( vec3 n ) {
  vec3 L = ambientLightColor;
  #if NUM_HEMI_LIGHTS > 0
    for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) L += mix( hemisphereLights[ i ].groundColor, hemisphereLights[ i ].skyColor, 0.5 * dot( n, hemisphereLights[ i ].direction ) + 0.5 );
  #endif
  #if NUM_DIR_LIGHTS > 0
    for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) L += directionalLights[ i ].color * max( dot( n, directionalLights[ i ].direction ), 0.0 );
  #endif
  return L * RECIPROCAL_PI;
}
`;
const PARS = `
uniform vec3 ambientLightColor;
#if NUM_DIR_LIGHTS > 0
  struct DirectionalLight { vec3 direction; vec3 color; };
  uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
  struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
  uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
#endif
` + LIGHT;
const vertex = `
varying vec3 vViewPosition;
varying vec3 vEcoL;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifndef FLAT_SHADED
${PARS}
#endif
void main() {
  #include <uv_vertex>
  #include <color_vertex>
  #include <morphinstance_vertex>
  #include <morphcolor_vertex>
  #include <batching_vertex>
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <clipping_planes_vertex>
  vViewPosition = - mvPosition.xyz;
  #ifdef FLAT_SHADED
    vEcoL = vec3( 0.0 );
  #else
    vec3 rfN0 = normalize( transformedNormal );
    #ifdef DOUBLE_SIDED
      if ( dot( rfN0, vViewPosition ) < 0.0 ) rfN0 = - rfN0;
    #endif
    vEcoL = rfLight( rfN0 );
  #endif
  #include <worldpos_vertex>
  #include <fog_vertex>
}
`;
const fragment = `
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
varying vec3 vViewPosition;
varying vec3 vEcoL;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <emissivemap_pars_fragment>
#include <fog_pars_fragment>
#include <clipping_planes_pars_fragment>
#ifdef FLAT_SHADED
${PARS}
#endif
void main() {
  vec4 diffuseColor = vec4( diffuse, opacity );
  #include <clipping_planes_fragment>
  vec3 totalEmissiveRadiance = emissive;
  #include <map_fragment>
  #include <color_fragment>
  #include <alphamap_fragment>
  #include <alphatest_fragment>
  #include <emissivemap_fragment>
  #ifdef FLAT_SHADED
    vec3 rfL = rfLight( normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ) );
  #else
    vec3 rfL = vEcoL;
  #endif
  vec3 outgoingLight = diffuseColor.rgb * rfL + totalEmissiveRadiance;
  #ifdef OPAQUE
    diffuseColor.a = 1.0;
  #endif
  gl_FragColor = vec4( outgoingLight, diffuseColor.a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #include <premultiplied_alpha_fragment>
  #include <dithering_fragment>
}
`;
// Courbe ACES approchée canal par canal (au lieu de deux matrices), et gamma sRGB par racine carrée (au lieu d'une puissance)
const TONE = `
#if defined( TONE_MAPPING )
  { vec3 x = gl_FragColor.rgb * ( toneMappingExposure * 0.62 ); gl_FragColor.rgb = min( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 1.0 ); }
#endif
`;
const SRGB = `
{ vec3 s = sqrt( max( gl_FragColor.rgb, 0.0 ) ); gl_FragColor.rgb = s * ( 1.13 - 0.13 * s ); }
`;

const SHADED = ['lambert', 'phong', 'physical'];
const saved = {};
/** Active ou coupe le rendu ultra léger. L'appelant marque ensuite les matériaux à recompiler (needsUpdate). */
export function setEco(on) {
  on = !!on; if (on === ECO.on) return false; ECO.on = on;
  if (on) {
    for (const k of SHADED) { saved[k] = [lib[k].vertexShader, lib[k].fragmentShader]; lib[k].vertexShader = vertex; lib[k].fragmentShader = fragment; }
    saved.tone = chunk.tonemapping_fragment; saved.srgb = chunk.colorspace_fragment;
    chunk.tonemapping_fragment = TONE; chunk.colorspace_fragment = SRGB; chunk.rf_eco = '#define RF_ECO';
  } else {
    for (const k of SHADED) [lib[k].vertexShader, lib[k].fragmentShader] = saved[k];
    chunk.tonemapping_fragment = saved.tone; chunk.colorspace_fragment = saved.srgb; chunk.rf_eco = '';
  }
  return true;
}
