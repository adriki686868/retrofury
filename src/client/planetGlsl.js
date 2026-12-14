// Peaux d'astres partagées entre les pistes de l'espace (sceneSpace.js) et la carte du système solaire (spaceMap.js).
// Terre : océans, continents, calottes, nuages, atmosphère au bord (EARTH_GLSL attend n, vN, vV, uT ; écrit col).
// Saturne : profil réel des anneaux (C, B, division de Cassini, A, division d'Encke, F).
export const EARTH_GLSL = `vec3 n = normalize(vP);
      float c = 0.0, amp = 1.0; vec3 q = n * 2.3;
      for (int i = 0; i < 5; i++) { c += amp * sin(q.x * 1.7 + sin(q.y * 2.3 + 1.1)) * sin(q.z * 1.9 + sin(q.x * 1.3 + 2.0)) * sin(q.y * 1.5 + 0.7); q = q * 2.03 + vec3(1.7, 3.1, 0.6); amp *= 0.5; }
      float land = smoothstep(0.08, 0.16, c);
      vec3 col = mix(vec3(0.02,0.09,0.3), vec3(0.04,0.2,0.45), smoothstep(-0.4, 0.08, c));             // océans, plus clairs près des côtes
      vec3 ground = mix(vec3(0.16,0.3,0.1), vec3(0.55,0.45,0.28), smoothstep(0.2, 0.55, c + 0.3*abs(n.y))); // forêts / déserts
      col = mix(col, ground, land);
      col = mix(col, vec3(0.92,0.95,1.0), smoothstep(0.78, 0.9, abs(n.y)));                              // calottes
      float cl = 0.0; vec3 w = n * 3.0 + vec3(uT * 0.004, 0.0, 0.0); float ca = 1.0;
      for (int i = 0; i < 4; i++) { cl += ca * sin(w.x * 2.1 + sin(w.z * 1.7)) * sin(w.y * 2.6 + sin(w.x * 1.9)); w = w * 1.9 + 3.7; ca *= 0.55; }
      col = mix(col, vec3(1.0), smoothstep(0.35, 0.8, cl) * 0.85);                                       // nuages
      col += vec3(0.12,0.25,0.6) * pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.0) * 1.2;   // atmosphère au bord`;
export const SATURN_RING_GLSL = `
  float hsh(float x){ return fract(sin(x*127.1)*43758.5453); }
  vec4 ringAt(float r){ // r en rayons de Saturne ; rgb = couleur, a = opacité
    float n = hsh(floor(r*420.0))*0.5 + hsh(floor(r*1500.0))*0.35 + hsh(floor(r*90.0))*0.4;
    vec3 c = vec3(0.0); float a = 0.0;
    if (r > 1.24 && r < 1.525) { a = 0.10 + 0.10*n; c = vec3(0.55,0.5,0.44); }                       // anneau C
    else if (r >= 1.525 && r < 1.95) { float k = smoothstep(1.525,1.62,r); a = mix(0.35,0.92,k)*(0.8+0.25*n); c = mix(vec3(0.78,0.7,0.56), vec3(0.93,0.86,0.72), k*(0.6+0.4*n)); } // anneau B
    else if (r >= 1.95 && r < 2.025) { a = 0.04*n; c = vec3(0.4,0.38,0.36); }                       // division de Cassini
    else if (r >= 2.025 && r < 2.27) { a = (0.55 + 0.25*n) * (1.0 - 0.9*(1.0 - smoothstep(0.0,0.006,abs(r-2.214)))); c = vec3(0.8,0.74,0.62)*(0.9+0.15*n); } // anneau A + division d'Encke
    else if (abs(r - 2.326) < 0.006) { a = 0.35; c = vec3(0.85,0.82,0.76); }                         // anneau F
    a *= smoothstep(1.24,1.26,r);
    return vec4(c, clamp(a,0.0,1.0));
  }`;
