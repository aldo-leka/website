/** The colours of the film, for every shader that needs them. */
export const PRISM = /* glsl */ `
// The colours of the hologram film, once: rose on the inside, violet on the outside.
vec3 prism(float t) {
  vec3 c = mix(vec3(1.0, 0.36, 0.56), vec3(1.0, 0.72, 0.36), smoothstep(0.0, 0.28, t));
  c = mix(c, vec3(0.5, 0.95, 0.74), smoothstep(0.26, 0.5, t));
  c = mix(c, vec3(0.34, 0.74, 1.0), smoothstep(0.46, 0.72, t));
  return mix(c, vec3(0.68, 0.46, 1.0), smoothstep(0.68, 1.0, t));
}
`;
