import * as THREE from 'three';

/**
 * Custom GTA V / Vice City inspired Color Grading ShaderPass:
 * - Split toning (warm West Coast / Mumbai golden highlights, cool teal shadows)
 * - Filmic S-curve contrast & saturation vibrance
 * - Subtle analog film grain
 * - Edge vignette & speed/slow-mo chromatic shift
 */
export const GtaColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uWarmth: { value: new THREE.Vector3(1.06, 1.0, 0.9) },
    uShadowTint: { value: new THREE.Vector3(0.92, 0.97, 1.04) },
    uSaturation: { value: 1.18 },
    uContrast: { value: 1.08 },
    uGrain: { value: 0.025 },
    uVignette: { value: 0.28 },
    uChromatic: { value: 0.0 },
    uSlowMo: { value: 0.0 },
    uHeatHaze: { value: 0.0 },
    uMotionBlur: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uWarmth;
    uniform vec3 uShadowTint;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uChromatic;
    uniform float uSlowMo;
    uniform float uHeatHaze;
    uniform float uMotionBlur;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      // Heat-haze refraction waves focused on lower horizon / road asphalt
      vec2 uv = vUv;
      if (uHeatHaze > 0.01) {
        float hazeMask = smoothstep(0.56, 0.14, uv.y) * smoothstep(0.0, 0.14, uv.y);
        float waveX = sin(uv.y * 92.0 - uTime * 5.2) * 0.55 + sin(uv.x * 48.0 + uTime * 3.1) * 0.45;
        float waveY = cos(uv.x * 64.0 - uTime * 4.4) * 0.5;
        uv += vec2(waveX, waveY) * hazeMask * uHeatHaze * 0.0028;
        uv = clamp(uv, 0.001, 0.999);
      }

      vec2 centered = uv - 0.5;
      float dist = length(centered);

      vec2 caOffset = centered * dist * (uChromatic + uSlowMo * 0.008);
      float r = texture2D(tDiffuse, clamp(uv - caOffset, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, clamp(uv + caOffset, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      // Selective outer-edge radial speed motion blur (keeps hero car razor sharp in center)
      if (uMotionBlur > 0.01) {
        float edgeMask = smoothstep(0.22, 0.72, dist);
        if (edgeMask > 0.01) {
          vec2 blurStep = centered * uMotionBlur * 0.022 * edgeMask;
          vec3 accum = col * 0.44;
          accum += texture2D(tDiffuse, clamp(uv - blurStep * 0.45, 0.001, 0.999)).rgb * 0.22;
          accum += texture2D(tDiffuse, clamp(uv - blurStep * 0.9, 0.001, 0.999)).rgb * 0.14;
          accum += texture2D(tDiffuse, clamp(uv + blurStep * 0.45, 0.001, 0.999)).rgb * 0.12;
          accum += texture2D(tDiffuse, clamp(uv + blurStep * 0.9, 0.001, 0.999)).rgb * 0.08;
          col = accum;
        }
      }

      // Luma for split-toning
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 graded = col * mix(uShadowTint, uWarmth, smoothstep(0.18, 0.78, luma));

      // Slow-mo warm cinematic shift
      if (uSlowMo > 0.01) {
        vec3 slowTint = mix(vec3(dot(graded, vec3(0.3, 0.59, 0.11))), graded, 0.72) * vec3(1.12, 1.01, 0.84);
        graded = mix(graded, slowTint, uSlowMo * 0.68);
      }

      // Contrast S-curve
      graded = clamp((graded - 0.5) * uContrast + 0.5, 0.0, 1.0);

      // Saturation
      float gLuma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
      graded = mix(vec3(gLuma), graded, uSaturation);

      // Vignette
      float vig = smoothstep(0.92, 0.25, dist * (1.0 + uVignette + uSlowMo * 0.25));
      graded *= mix(1.0 - uVignette, 1.0, vig);

      // Film grain
      float noise = (hash(vUv * 850.0 + fract(uTime) * 43.17) - 0.5) * uGrain;
      graded = clamp(graded + noise, 0.0, 1.0);

      gl_FragColor = vec4(graded, 1.0);
    }
  `,
};

/**
 * Soft additive volumetric sun shaft shader.
 */
export function createSunShaftMaterial(colorHex: number, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(abs(dot(vNormalView, vViewDir)), 1.6);
        float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float shimmer = 0.88 + 0.12 * sin(vUv.x * 12.0 + uTime * 0.55);
        float alpha = fresnel * verticalFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Volumetric additive light-cone shader for vehicle headlights & streetlights
 * slicing through night fog, drizzle, and drift smoke.
 */
export function createLightConeMaterial(colorHex: number, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(vNormalView, vViewDir)), 1.35);
        float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float alpha = edge * along * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
