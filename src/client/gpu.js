// Que vaut le rendu 3D de ce navigateur ? Sans accélération graphique (option coupée dans Chrome, Edge ou Firefox, pilote
// bloqué, machine virtuelle), WebGL existe quand même mais c'est le processeur qui dessine chaque pixel.
const SOFT_RE = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|\bwarp\b|mesa offscreen/i;

/** { soft, name } : soft = rendu calculé par le processeur. Essai sur un petit canvas, libéré aussitôt. */
function probe() {
  const out = { soft: false, name: '' };
  const open = (o) => { const c = document.createElement('canvas'); c.width = c.height = 1; return c.getContext('webgl2', o); };
  const close = (gl) => { try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* rien */ } };
  try {
    const gl = open({ powerPreference: 'high-performance' });
    if (!gl) return out;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    out.name = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
    close(gl);
    out.soft = SOFT_RE.test(out.name);
    // Nom masqué (protection de la vie privée) : le navigateur refuse ce contexte-là quand le rendu est logiciel
    if (!out.soft && !/nvidia|geforce|radeon|amd|intel|apple|adreno|mali|powervr|xclipse|videocore/i.test(out.name)) {
      const g2 = open({ powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
      if (g2) close(g2); else out.soft = true;
    }
  } catch { /* navigateur sans WebGL : l'erreur est expliquée par main.js */ }
  return out;
}
const hash = typeof location !== 'undefined' ? location.search + location.hash : '';
export const GPU = /[#&?]hard\b/.test(hash) ? { soft: false, name: 'forcé' } : probe(); // ?hard : tests du rendu complet
/** Rendu logiciel : filtrages de texture coûteux remplacés (à appeler sur le contexte avant Three.js). */
export function cheapSampling(gl) {
  const ext0 = gl.getExtension.bind(gl), par0 = gl.texParameteri.bind(gl);
  gl.getExtension = (n) => (/texture_filter_anisotropic/.test(n) ? null : ext0(n));
  gl.texParameteri = (t, p, v) => par0(t, p, p === gl.TEXTURE_MIN_FILTER && v === gl.LINEAR_MIPMAP_LINEAR ? gl.LINEAR_MIPMAP_NEAREST : v);
}
