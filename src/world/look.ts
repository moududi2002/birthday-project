import * as THREE from 'three';
/** uniforms every material shares: time of day, wind clock, and how far the subject is from the camera */
export const U = { uNight: { value: 0 }, uT: { value: 0 }, uFocus: { value: 8 }, uCut: { value: 1 }, uRim: { value: new THREE.Color('#ffc9a0') } };
const CUT = `
  { float cz = vViewPosition.z, cr = length(vViewPosition.xy) / max(cz, .01); if (uCut > .5 && cz < uFocus * .70) { float k = smoothstep(.20, .42, cr) + smoothstep(uFocus * .58, uFocus * .70, cz) ;
    k = min(k, smoothstep(.20, .46, cz / uFocus)); vec2 b = mod(floor(gl_FragCoord.xy), 4.); float m = mod(b.x * 8. + b.y * 5. + mod(b.x, 2.) * 3. + b.y * b.x * 2., 16.) / 16.; if (k < m + .03) discard; } }`;
type Opt = { rough?: number; wind?: number; cut?: boolean; glow?: number; rim?: number; side?: THREE.Side; flat?: boolean };
/** matte clay with a soft coloured rim; anything between the camera and the subject dissolves instead of blocking the view */
export function clay(o: Opt = {}) {
  const { rough = 0.82, wind = 0, cut = true, glow = 0, rim = 0.5, side = THREE.FrontSide, flat = false } = o;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, side, flatShading: flat });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    if (wind) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 wp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
      #else
        vec3 wp = (modelMatrix * vec4(position, 1.)).xyz;
      #endif
      { float w = ${wind.toFixed(3)} * max(position.y, 0.); transformed.x += sin(uT * 1.3 + wp.x * .6 + wp.z * .4) * w; transformed.z += cos(uT * 1.1 + wp.z * .7) * w * .7; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight,uFocus,uCut; uniform vec3 uRim;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + (cut ? CUT : ''))
      .replace('#include <opaque_fragment>', `float rf = pow(1. - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.6);
        outgoingLight += uRim * rf * ${rim.toFixed(2)} * (diffuseColor.rgb * .7 + .3) * (.5 + .5 * normal.y);
        ${glow ? `outgoingLight += diffuseColor.rgb * ${glow.toFixed(2)} * uNight;` : ''}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `clay${wind}${cut}${glow}${rim}${flat}`; return m;
}
/** light bulbs, windows, flames: dim by day, bright at night. Vertex colours carry the hue. */
export const lit = (day = 0.35, night = 2.2) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <opaque_fragment>', `outgoingLight *= mix(${day.toFixed(2)}, ${night.toFixed(2)}, uNight);\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => `lit${day}${night}`; return m; };
