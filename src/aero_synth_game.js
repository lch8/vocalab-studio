/**
 * 声境航行者 · AERO-SYNTH 3D (Vocalab Studio 10.0 Flagship WebGL2/GLSL Vocal Game)
 * -------------------------------------------------------------------------------
 * ONE unified 3D WebGL2/GLSL musical flight world spanning all 5 mastery stages,
 * progressively unlocking coupled biomechanical physics dimensions:
 *   Stage 1: 🌌 Pitch Ring Glider (3D Melody Gates built from real song lyrics + GPU stardust)
 *   Stage 2: 🌀 GPU Aerodynamic Vortex (300 Curl-Noise laminar/turbulent breath streamlines)
 *   Stage 3: 🔮 GLSL Iridescent Ferrofluid Core (Real-time spiky lava morph on vocal strain -> pearl glass on mix)
 *   Stage 4: 💎 GLSL Chladni Cymatics Mandala + Volumetric Resonance Prism Beam
 *   Stage 5: 🏆 4-Dimension Sync + 3D Radial Aurora Spectrum & Supernova Concert Bloom
 */
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Color,
  Vector3,
  Group,
  Mesh,
  Points,
  ShaderMaterial,
  MeshBasicMaterial,
  PointsMaterial,
  IcosahedronGeometry,
  TorusGeometry,
  PlaneGeometry,
  ConeGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  AdditiveBlending,
  DoubleSide,
  ACESFilmicToneMapping,
  SRGBColorSpace
} from 'three';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

/* ============================================================================
   1. GLSL SHADER LIBRARY (WebGL2 / WebGL1 Universal Precision Shaders)
   ============================================================================ */

// 1A. Twilight Aurora Nebula Sky + Horizon Resonance Portal Sun
const SKY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uResonance;
  uniform float uStrain;
  uniform float uSupernova;
  uniform float uAmp;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    // Deep midnight obsidian -> sapphire -> luminous cyan horizon
    vec3 colTop = vec3(0.015, 0.032, 0.085);
    vec3 colMid = vec3(0.035, 0.11, 0.24);
    vec3 colHor = mix(vec3(0.05, 0.34, 0.46), vec3(0.42, 0.12, 0.18), uStrain * 0.65);
    colHor = mix(colHor, vec3(0.48, 0.36, 0.14), uSupernova * 0.55);

    float h = smoothstep(0.08, 0.78, uv.y);
    vec3 col = mix(colHor, colMid, smoothstep(0.0, 0.45, uv.y));
    col = mix(col, colTop, h);

    // Flowing Aurora Curtains across upper sky
    vec2 aUv = vec2(uv.x * 3.6 + uTime * 0.04, uv.y * 2.2);
    float curtain = fbm(aUv + vec2(0.0, fbm(aUv * 1.4 - uTime * 0.06)));
    float band = smoothstep(0.30, 0.82, uv.y) * smoothstep(0.98, 0.52, uv.y);
    float ribbon = smoothstep(0.44, 0.74, curtain) * band;
    vec3 aurCol1 = mix(vec3(0.08, 0.88, 0.72), vec3(0.95, 0.28, 0.34), uStrain * 0.8);
    vec3 aurCol2 = mix(vec3(0.28, 0.56, 1.0), vec3(1.0, 0.82, 0.28), clamp(uResonance * 0.85 + uSupernova * 0.6, 0.0, 1.0));
    col += mix(aurCol1, aurCol2, uv.x) * ribbon * (0.38 + uResonance * 0.45 + uSupernova * 0.65);

    // Luminous Horizon Resonance Sun / Portal
    vec2 sunPos = vec2(0.5, 0.30);
    vec2 d = (uv - sunPos) * vec2(1.45, 1.0);
    float dist = length(d);
    float coreSun = smoothstep(0.16 + uAmp * 0.025, 0.01, dist);
    float haloSun = exp(-dist * 4.8) * (0.45 + uResonance * 0.45 + uSupernova * 0.5);
    vec3 sunCol = mix(vec3(0.20, 0.88, 1.0), vec3(1.0, 0.82, 0.36), clamp(uResonance * 0.8 + uSupernova * 0.5, 0.0, 1.0));
    sunCol = mix(sunCol, vec3(1.0, 0.26, 0.30), uStrain * 0.75);
    col += sunCol * (coreSun * 0.62 + haloSun * 0.58);

    // Subtle crisp starfield in upper sky
    vec2 stGrid = floor(uv * vec2(120.0, 75.0));
    float st = hash(stGrid);
    if (st > 0.992 && uv.y > 0.36) {
      float tw = 0.55 + 0.45 * sin(uTime * 3.0 + st * 90.0);
      col += vec3(0.75, 0.92, 1.0) * tw * smoothstep(0.36, 0.72, uv.y) * 0.65;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

// 1B. Infinite Synth-Canyon Procedural Terrain with Holographic Contour Grid
const TERRAIN_VERT = /* glsl */ `
  precision highp float;
  uniform float uTravel;
  uniform float uAmp;
  uniform float uTurbulence;
  varying vec3 vWorld;
  varying float vElev;
  varying float vValley;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec3 pos = position;
    // PlaneGeometry is in XY before rotation; map pos.x -> worldX, pos.y -> forward Z
    float wx = pos.x;
    float wz = pos.y - uTravel;
    float wall = smoothstep(3.4, 15.5, abs(wx));
    float n1 = noise(vec2(wx * 0.16, wz * 0.14));
    float n2 = noise(vec2(wx * 0.36 + 5.1, wz * 0.34));
    float ridge = (n1 * 0.68 + n2 * 0.32) * wall * 7.8;
    float ripple = sin(wz * 0.65 + wx * 0.25) * (0.14 + uAmp * 0.35 + uTurbulence * 0.45) * (1.0 - wall * 0.5);
    pos.z += ridge + ripple;

    vElev = ridge;
    vValley = 1.0 - wall;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TERRAIN_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTravel;
  uniform float uStrain;
  uniform float uResonance;
  uniform float uSupernova;
  uniform vec3 uCorePos;
  varying vec3 vWorld;
  varying float vElev;
  varying float vValley;

  void main() {
    // Crisp scrolling holographic grid lines
    vec2 gUv = vec2(vWorld.x * 0.55, (vWorld.z - uTravel) * 0.42);
    vec2 grid = abs(fract(gUv - 0.5) - 0.5) / max(vec2(0.001), fwidth(gUv));
    float line = 1.0 - min(min(grid.x, grid.y), 1.0);

    // Elevation contour lines along canyon ridges
    float contourCoord = vElev * 1.15;
    float contour = 1.0 - min(abs(fract(contourCoord - 0.5) - 0.5) / max(0.001, fwidth(contourCoord)), 1.0);

    vec3 baseCol = vec3(0.015, 0.04, 0.095);
    vec3 gridCol = mix(vec3(0.06, 0.78, 0.92), vec3(0.58, 0.32, 0.96), smoothstep(0.4, 4.8, vElev));
    gridCol = mix(gridCol, vec3(1.0, 0.24, 0.32), uStrain * 0.65);
    gridCol = mix(gridCol, vec3(1.0, 0.82, 0.32), uSupernova * 0.48);

    vec3 col = baseCol + gridCol * (line * 0.46 + contour * 0.34 * (1.0 - vValley));

    // Luminous reflection pool cast directly beneath the Energy Core
    float dCore = length(vWorld.xz - uCorePos.xz);
    float pool = exp(-dCore * 0.42) * 0.52;
    vec3 poolCol = mix(vec3(0.08, 0.92, 0.76), vec3(1.0, 0.25, 0.28), uStrain);
    poolCol = mix(poolCol, vec3(1.0, 0.84, 0.32), uResonance * 0.55);
    col += poolCol * pool;

    // Smooth atmospheric horizon fog
    float fog = smoothstep(10.0, 52.0, -vWorld.z);
    vec3 fogCol = mix(vec3(0.035, 0.12, 0.24), vec3(0.18, 0.08, 0.14), uStrain * 0.45);
    col = mix(col, fogCol, fog);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// 1C. HERO AVATAR: Real-Time GLSL Iridescent Ferrofluid Energy Core
//     Computes smooth tangent-space displaced normals in the vertex shader!
const FERRO_VERT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uAmp;
  uniform float uStrain;
  uniform float uTurbulence;
  uniform float uResonance;
  uniform float uStage;

  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vDisp;

  // Compact 3D Simplex Noise (Ashima Arts / Gustavson)
  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
               i.z + vec4(0.0, i1.z, i2.z, 1.0))
             + i.y + vec4(0.0, i1.y, i2.y, 1.0))
             + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float evalDisplacement(vec3 dir) {
    // 1. Silky liquid mercury breathing undulation (always calm & organic)
    float calm = snoise(dir * 1.65 + vec3(0.0, uTime * 0.72, uTime * 0.45)) * (0.045 + uAmp * 0.075);

    // 2. Breath turbulence shudder (stronger when blowing erratically)
    float turb = snoise(dir * 3.1 - vec3(uTime * 3.8, 0.0, 0.0)) * uTurbulence * 0.16;

    // 3. Ferrofluid magnetic spikes erupting violently on vocal strain!
    float spikeGain = smoothstep(0.24, 0.92, uStrain) * (uStage >= 2.5 ? 1.0 : 0.55);
    float rawSpk = snoise(dir * 4.5 + vec3(uTime * 1.9, -uTime * 1.5, uTime * 1.2));
    float spikes = pow(max(0.0, rawSpk * 0.75 + 0.35), 2.8) * spikeGain * 0.68;

    // 4. Harmonic faceted shimmer at high mask resonance (Stage 4+)
    float harm = sin(dir.x * 7.0 + uTime * 2.2) * sin(dir.y * 7.0 - uTime * 1.8) * uResonance * 0.025;

    return calm + turb + spikes + harm;
  }

  void main() {
    vec3 dir = normalize(position);
    float d0 = evalDisplacement(dir);
    vec3 displaced = dir * (0.64 + d0);

    // Tangent-space finite difference for razor-sharp liquid-metal normals
    vec3 up = abs(dir.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 tan1 = normalize(cross(up, dir));
    vec3 tan2 = normalize(cross(dir, tan1));
    float eps = 0.03;
    vec3 p1 = normalize(dir + tan1 * eps);
    vec3 p2 = normalize(dir + tan2 * eps);
    vec3 dp1 = p1 * (0.64 + evalDisplacement(p1)) - displaced;
    vec3 dp2 = p2 * (0.64 + evalDisplacement(p2)) - displaced;
    vec3 newNorm = normalize(cross(dp1, dp2));
    if (dot(newNorm, dir) < 0.0) newNorm = -newNorm;

    vDisp = d0;
    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * newNorm);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FERRO_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uStrain;
  uniform float uResonance;
  uniform float uSteady;
  uniform float uSupernova;

  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vDisp;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.7);

    // Key & rim directional studio lights
    vec3 L1 = normalize(vec3(0.65, 0.85, 0.72));
    vec3 L2 = normalize(vec3(-0.75, -0.30, 0.55));
    float diff1 = max(dot(N, L1), 0.0);
    float spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), 42.0);
    float spec2 = pow(max(dot(reflect(-L2, N), V), 0.0), 18.0);

    // Thin-film iridescent liquid-glass palette (relaxed pearl cyan -> emerald -> gold)
    float phase = (1.0 - ndv) * 4.2 + uTime * 0.55 + vDisp * 6.0;
    vec3 irid = vec3(
      0.45 + 0.45 * cos(phase + 0.0),
      0.70 + 0.30 * cos(phase + 1.8),
      0.82 + 0.18 * cos(phase + 3.4)
    );
    vec3 calmBase = mix(vec3(0.04, 0.14, 0.24), vec3(0.06, 0.36, 0.34), uSteady * 0.65);
    vec3 calmCol = calmBase * (0.45 + diff1 * 0.85) + irid * fresnel * (1.05 + uResonance * 0.45);
    calmCol += vec3(0.75, 0.96, 1.0) * spec1 * 1.15 + vec3(0.25, 0.85, 0.95) * spec2 * 0.42;

    // Golden mask resonance sheen
    vec3 goldGlow = vec3(1.0, 0.82, 0.30) * (fresnel * 0.95 + spec1 * 0.85) * clamp(uResonance * 0.95 + uSupernova * 0.6, 0.0, 1.2);
    calmCol += goldGlow;

    // Molten crimson ferrofluid lava state when vocal strain spikes!
    float spikeHeat = smoothstep(0.08, 0.42, vDisp);
    vec3 strainBase = mix(vec3(0.06, 0.02, 0.04), vec3(0.95, 0.12, 0.18), spikeHeat);
    vec3 strainTips = vec3(1.0, 0.58, 0.14) * pow(spikeHeat, 1.8) * 1.35;
    vec3 strainCol = strainBase * (0.55 + diff1 * 0.65) + strainTips + vec3(1.0, 0.18, 0.24) * fresnel * 1.25 + vec3(1.0, 0.72, 0.45) * spec1 * 0.9;

    float strainBlend = smoothstep(0.32, 0.72, uStrain);
    vec3 finalCol = mix(calmCol, strainCol, strainBlend);

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

// 1D. STAGE 4+: Real-Time GLSL Chladni Cymatics Acoustic Standing-Wave Mandala
const CHLADNI_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CHLADNI_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uResonance;
  uniform float uStrain;
  uniform float uOpacity;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    float focus = smoothstep(0.22, 0.78, uResonance);

    // Classic Chladni plate standing-wave harmonic equation: cos(n*pi*x)*cos(m*pi*y) - cos(m*pi*x)*cos(n*pi*y)
    float pi = 3.14159265;
    float n = mix(2.2, 4.0, focus);
    float m = mix(3.7, 7.0, focus);
    vec2 rp = vec2(p.x * cos(uTime * 0.22) - p.y * sin(uTime * 0.22),
                   p.x * sin(uTime * 0.22) + p.y * cos(uTime * 0.22));
    float ch = cos(n * pi * rp.x) * cos(m * pi * rp.y) - cos(m * pi * rp.x) * cos(n * pi * rp.y);
    float polar = cos(6.0 * angle + uTime * 0.8) * sin(r * 13.0 - uTime * 2.6);
    float pattern = mix(ch, ch * 0.65 + polar * 0.45, focus);

    // Razor-sharp glowing nodal lines when focused; blurry dim mist when muffled
    float width = mix(0.28, 0.055, focus);
    float nodal = exp(-abs(pattern) / width);
    float outerRing = smoothstep(0.05, 0.0, abs(r - 0.94));
    float mask = smoothstep(1.0, 0.76, r) * smoothstep(0.18, 0.34, r);

    vec3 dimCol = vec3(0.38, 0.46, 0.58);
    vec3 lockCol = mix(vec3(0.14, 0.88, 1.0), vec3(1.0, 0.84, 0.32), smoothstep(0.25, 0.85, r));
    vec3 col = mix(dimCol, lockCol, focus);
    col = mix(col, vec3(1.0, 0.28, 0.32), uStrain * 0.6);

    float alpha = (nodal * (0.28 + focus * 0.72) + outerRing * (0.25 + focus * 0.65)) * mask * uOpacity;
    gl_FragColor = vec4(col * (0.9 + focus * 0.65), alpha);
  }
`;

// 1E. Volumetric Resonance Prism Light Beam (Additive Fresnel Cone)
const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BEAM_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  uniform float uIntensity;
  uniform float uTime;

  void main() {
    float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.35);
    float along = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.05, vUv.y);
    float shimmer = 0.82 + 0.18 * sin(vUv.y * 18.0 - uTime * 6.0);
    vec3 col = mix(vec3(0.16, 0.90, 1.0), vec3(1.0, 0.85, 0.34), vUv.y);
    float a = edge * along * shimmer * uIntensity * 0.58;
    gl_FragColor = vec4(col, a);
  }
`;

// 1F. Soft Circular Bokeh Glow Shader for GPU Aerodynamic Wind & Stardust Bursts
const BOKEH_VERT = /* glsl */ `
  precision highp float;
  attribute vec3 color;
  varying vec3 vColor;
  uniform float uSize;
  uniform float uPixelRatio;
  void main() {
    vColor = color;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(uSize * uPixelRatio * (18.0 / max(1.5, -mvPos.z)), 2.5, 28.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BOKEH_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  uniform float uOpacity;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d2 = dot(c, c);
    if (d2 > 0.25) discard;
    float glow = exp(-d2 * 14.0);
    gl_FragColor = vec4(vColor * (0.85 + glow * 0.65), glow * uOpacity);
  }
`;

/* ============================================================================
   2. MAIN FLAGSHIP 3D ENGINE CLASS: AeroSynthGameEngine
   ============================================================================ */
class AeroSynthGameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ready = false;
    this.stageId = 1;
    this.width = 500;
    this.height = 400;
    this.travel = 0;
    this.time = 0;

    // Gameplay physics state
    this.coreY = 0;
    this.coreVy = 0;
    this.coreX = 0;
    this.strainSmooth = 0.1;
    this.resonanceSmooth = 0.25;
    this.steadySmooth = 0.2;
    this.turbSmooth = 0.0;
    this.supernovaSmooth = 0.0;
    this.steadySec = 0;
    this.combo = 0;
    this.gatesHit = 0;
    this.camShake = 0;
    this.pointerX = 0;
    this.pointerY = 0;

    // Song gates & projected HUD labels
    this.phraseNotes = [];
    this.gates = [];
    this.projectedGates = [];
    this.trailPoints = [];

    // GPU particle buffers
    this.burstPool = [];
    this.windData = [];

    try {
      this._initScene();
      this.ready = true;
    } catch (err) {
      console.warn('[AeroSynth3D] WebGL initialization fallback:', err);
      this.ready = false;
    }
  }

  _initScene() {
    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = SRGBColorSpace;

    this.scene = new Scene();
    this.scene.background = new Color(0x040914);

    this.camera = new PerspectiveCamera(54, 1.33, 0.1, 140);
    this.camera.position.set(0, 1.35, 6.2);
    this.camera.lookAt(0, 0.45, -14);

    // 1. Twilight Aurora Sky Backdrop Plane
    this.skyMat = new ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uResonance: { value: 0.2 },
        uStrain: { value: 0.0 },
        uSupernova: { value: 0.0 },
        uAmp: { value: 0.2 }
      },
      depthWrite: false
    });
    this.skyMesh = new Mesh(new PlaneGeometry(130, 74), this.skyMat);
    this.skyMesh.position.set(0, 10, -56);
    this.scene.add(this.skyMesh);

    // 2. Infinite Scrolling Synth-Canyon Terrain
    this.terrainMat = new ShaderMaterial({
      vertexShader: TERRAIN_VERT,
      fragmentShader: TERRAIN_FRAG,
      uniforms: {
        uTravel: { value: 0 },
        uAmp: { value: 0.2 },
        uTurbulence: { value: 0.0 },
        uStrain: { value: 0.0 },
        uResonance: { value: 0.2 },
        uSupernova: { value: 0.0 },
        uCorePos: { value: new Vector3(0, 0, 0) }
      }
    });
    const terrGeo = new PlaneGeometry(72, 84, 62, 62);
    this.terrainMesh = new Mesh(terrGeo, this.terrainMat);
    this.terrainMesh.rotation.x = -Math.PI * 0.5;
    this.terrainMesh.position.set(0, -3.55, -24);
    this.scene.add(this.terrainMesh);

    // 3. Player Avatar Group (Ferrofluid Core + Gyro Halo + Chladni Disc + Prism Beam)
    this.coreGroup = new Group();
    this.scene.add(this.coreGroup);

    this.ferroMat = new ShaderMaterial({
      vertexShader: FERRO_VERT,
      fragmentShader: FERRO_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAmp: { value: 0.2 },
        uStrain: { value: 0.0 },
        uTurbulence: { value: 0.0 },
        uResonance: { value: 0.2 },
        uSteady: { value: 0.2 },
        uSupernova: { value: 0.0 },
        uStage: { value: 1.0 }
      }
    });
    this.coreMesh = new Mesh(new IcosahedronGeometry(0.66, 5), this.ferroMat);
    this.coreGroup.add(this.coreMesh);

    // Sleek Equatorial Energy Gyro Ring
    this.gyroMat = new MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.78,
      blending: AdditiveBlending
    });
    this.gyroRing = new Mesh(new TorusGeometry(0.96, 0.022, 12, 64), this.gyroMat);
    this.gyroRing.rotation.x = Math.PI * 0.46;
    this.coreGroup.add(this.gyroRing);

    // Stage 2+: Translucent Laminar Bernoulli Shield Ring
    this.shieldMat = new MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.0,
      blending: AdditiveBlending
    });
    this.shieldRing = new Mesh(new TorusGeometry(1.22, 0.035, 14, 64), this.shieldMat);
    this.coreGroup.add(this.shieldRing);

    // Stage 4+: GLSL Chladni Cymatics Standing-Wave Mandala Disc
    this.chladniMat = new ShaderMaterial({
      vertexShader: CHLADNI_VERT,
      fragmentShader: CHLADNI_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uResonance: { value: 0.2 },
        uStrain: { value: 0.0 },
        uOpacity: { value: 0.0 }
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide
    });
    this.chladniMesh = new Mesh(new PlaneGeometry(4.1, 4.1), this.chladniMat);
    this.chladniMesh.position.set(0, 0, -0.35);
    this.coreGroup.add(this.chladniMesh);

    // Stage 4+: Volumetric Resonance Prism Beam Shooting Forward into the Canyon
    this.beamMat = new ShaderMaterial({
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      uniforms: {
        uIntensity: { value: 0.0 },
        uTime: { value: 0 }
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide
    });
    const beamGeo = new ConeGeometry(1.75, 16.0, 28, 1, true);
    beamGeo.translate(0, -8.0, 0);
    beamGeo.rotateX(Math.PI * 0.5); // Tip at core, widening cleanly into -Z!
    this.beamMesh = new Mesh(beamGeo, this.beamMat);
    this.beamMesh.position.set(0, 0, -0.5);
    this.coreGroup.add(this.beamMesh);

    // 4. Stage 3+: Flanking Neutral-Larynx Emerald Guide Rails
    this.larynxRails = new Group();
    this.railMat = new MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.0,
      blending: AdditiveBlending
    });
    const railGeo = new PlaneGeometry(0.07, 26);
    railGeo.rotateX(-Math.PI * 0.5);
    const rL = new Mesh(railGeo, this.railMat);
    const rR = new Mesh(railGeo, this.railMat);
    rL.position.set(-2.3, 0, -10);
    rR.position.set(2.3, 0, -10);
    this.larynxRails.add(rL, rR);
    this.scene.add(this.larynxRails);

    // 5. Stage 2+: 280 3D GPU Curl-Noise Aerodynamic Streamline Particles
    this.WIND_COUNT = 280;
    const windPos = new Float32Array(this.WIND_COUNT * 3);
    const windCol = new Float32Array(this.WIND_COUNT * 3);
    for (let i = 0; i < this.WIND_COUNT; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.2 + Math.random() * 4.4;
      const z = -Math.random() * 42 + 4;
      this.windData.push({ ang, rad, z, speed: 9 + Math.random() * 9, phase: Math.random() * 6.28 });
      windPos[i * 3] = Math.cos(ang) * rad;
      windPos[i * 3 + 1] = Math.sin(ang) * rad * 0.65;
      windPos[i * 3 + 2] = z;
      windCol[i * 3] = 0.16; windCol[i * 3 + 1] = 0.88; windCol[i * 3 + 2] = 0.98;
    }
    this.windGeo = new BufferGeometry();
    this.windGeo.setAttribute('position', new Float32BufferAttribute(windPos, 3));
    this.windGeo.setAttribute('color', new Float32BufferAttribute(windCol, 3));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.windMat = new ShaderMaterial({
      vertexShader: BOKEH_VERT,
      fragmentShader: BOKEH_FRAG,
      uniforms: {
        uSize: { value: 6.8 },
        uPixelRatio: { value: dpr },
        uOpacity: { value: 0.78 }
      },
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false
    });
    this.windPoints = new Points(this.windGeo, this.windMat);
    this.scene.add(this.windPoints);

    // 6. GPU Ring-Capture Stardust Burst Particles (320 Pool)
    this.BURST_COUNT = 320;
    const bPos = new Float32Array(this.BURST_COUNT * 3);
    const bCol = new Float32Array(this.BURST_COUNT * 3);
    for (let i = 0; i < this.BURST_COUNT; i++) {
      bPos[i * 3 + 2] = 999;
      this.burstPool.push({ active: false, x: 0, y: 0, z: 999, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, r: 0.2, g: 0.9, b: 1.0 });
    }
    this.burstGeo = new BufferGeometry();
    this.burstGeo.setAttribute('position', new Float32BufferAttribute(bPos, 3));
    this.burstGeo.setAttribute('color', new Float32BufferAttribute(bCol, 3));
    this.burstMat = new ShaderMaterial({
      vertexShader: BOKEH_VERT,
      fragmentShader: BOKEH_FRAG,
      uniforms: {
        uSize: { value: 11.5 },
        uPixelRatio: { value: dpr },
        uOpacity: { value: 0.96 }
      },
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false
    });
    this.burstPoints = new Points(this.burstGeo, this.burstMat);
    this.scene.add(this.burstPoints);

    // 7. Dynamic Luminous Contrail Ribbon Behind the Core (36 segments)
    this.TRAIL_LEN = 36;
    for (let i = 0; i < this.TRAIL_LEN; i++) this.trailPoints.push({ x: 0, y: 0 });
    const tPos = new Float32Array(this.TRAIL_LEN * 2 * 3);
    const tCol = new Float32Array(this.TRAIL_LEN * 2 * 3);
    const indices = [];
    for (let i = 0; i < this.TRAIL_LEN - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this.trailGeo = new BufferGeometry();
    this.trailGeo.setAttribute('position', new Float32BufferAttribute(tPos, 3));
    this.trailGeo.setAttribute('color', new Float32BufferAttribute(tCol, 3));
    this.trailGeo.setIndex(indices);
    this.trailMat = new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.65,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthWrite: false
    });
    this.trailMesh = new Mesh(this.trailGeo, this.trailMat);
    this.scene.add(this.trailMesh);

    // 8. Stage 5: 36-Bar 3D Radial Concert Spectrum Ring in the Midground
    this.spectrumGroup = new Group();
    this.spectrumGroup.position.set(0, 0.5, -18);
    this.spectrumBars = [];
    const barGeo = new PlaneGeometry(0.18, 1.0);
    barGeo.translate(0, 0.5, 0);
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2;
      const mat = new MeshBasicMaterial({
        color: i % 2 === 0 ? 0x22d3ee : 0xfbbf24,
        transparent: true,
        opacity: 0.0,
        blending: AdditiveBlending,
        side: DoubleSide
      });
      const m = new Mesh(barGeo, mat);
      const rad = 4.6;
      m.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, 0);
      m.rotation.z = ang - Math.PI * 0.5;
      this.spectrumGroup.add(m);
      this.spectrumBars.push(m);
    }
    this.scene.add(this.spectrumGroup);

    // 9. Melody Ring Gate Pool (Reusable 8 3D Iridescent Torus Gates)
    this.gateGroup = new Group();
    this.scene.add(this.gateGroup);
    const gateGeo = new TorusGeometry(1.18, 0.055, 14, 48);
    const haloGeo = new TorusGeometry(1.42, 0.022, 10, 48);
    for (let i = 0; i < 8; i++) {
      const g = new Group();
      const mat = new MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.88,
        blending: AdditiveBlending
      });
      const ring = new Mesh(gateGeo, mat);
      const hMat = new MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.0,
        blending: AdditiveBlending
      });
      const halo = new Mesh(haloGeo, hMat);
      g.add(ring, halo);
      g.position.set(0, 0, -6 - i * 6.5);
      this.gateGroup.add(g);
      this.gates.push({
        group: g,
        mat,
        hMat,
        z: -6 - i * 6.5,
        y: 0,
        midi: 64,
        ch: '',
        isHigh: false,
        hit: false,
        hitAnim: 0,
        noteIdx: i
      });
    }
  }

  resize(w, h) {
    if (!this.ready || w < 20 || h < 20) return;
    if (this.width === w && this.height === h) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setPointer(nx, ny) {
    this.pointerX = clamp(nx, -1, 1);
    this.pointerY = clamp(ny, -1, 1);
  }

  setStage(stageId) {
    this.stageId = clamp(Number(stageId) || 1, 1, 5);
    this.steadySec = 0;
    this.combo = 0;
    this.gatesHit = 0;
  }

  setPhrase(phrase, effShift, passaggioMidi) {
    const words = (phrase && phrase.words && phrase.words.length)
      ? phrase.words
      : [{ ch: '唱', midi: 64 }];
    this.phraseNotes = words.map(w => ({
      ch: w.ch || '',
      midi: (w.midi || 64) + (effShift || 0),
      isHigh: ((w.midi || 64) + (effShift || 0)) >= (passaggioMidi || 68)
    }));
    const midis = this.phraseNotes.map(n => n.midi);
    this.minMidi = Math.min(...midis) - 2.5;
    this.maxMidi = Math.max(...midis) + 2.5;
    this.spanMidi = Math.max(7, this.maxMidi - this.minMidi);

    // Repopulate gate altitudes cleanly from the real song melody
    this.gates.forEach((gate, i) => {
      const note = this.phraseNotes[i % this.phraseNotes.length];
      gate.noteIdx = i % this.phraseNotes.length;
      gate.z = -7 - i * 6.2;
      gate.midi = note.midi;
      gate.ch = note.ch;
      gate.isHigh = note.isHigh;
      gate.y = this._midiToWorldY(note.midi);
      gate.hit = false;
      gate.hitAnim = 0;
      gate.group.scale.setScalar(1);
    });
  }

  _midiToWorldY(midi) {
    const minM = this.minMidi ?? 58;
    const span = this.spanMidi ?? 12;
    const norm = clamp((midi - minM) / span, 0.02, 0.98);
    return -1.55 + norm * 3.25;
  }

  _spawnBurst(x, y, z, colorHex, count = 58) {
    const col = new Color(colorHex);
    let spawned = 0;
    for (let i = 0; i < this.BURST_COUNT && spawned < count; i++) {
      const p = this.burstPool[i];
      if (p.active) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 5.2;
      p.active = true;
      p.x = x + Math.cos(ang) * 0.9;
      p.y = y + Math.sin(ang) * 0.9;
      p.z = z;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.vz = (Math.random() - 0.3) * 4.5;
      p.life = 0;
      p.maxLife = 0.65 + Math.random() * 0.55;
      p.r = col.r;
      p.g = col.g;
      p.b = col.b;
      spawned++;
    }
  }

  update(dt, sig) {
    if (!this.ready) return null;
    const d = Math.min(0.05, Math.max(0.001, dt));
    this.time += d;

    const st = this.stageId;
    const amp = clamp(sig.amp ?? 0.25, 0, 1);
    const active = !!sig.active;
    const rawStrain = clamp(sig.strain ?? 0.1, 0, 1);
    const rawRes = clamp(sig.maskFocus ?? 0.25, 0, 1);
    const jitter = clamp(sig.jitter ?? 0.04, 0, 1);

    // Breath aerodynamic physics (Stage 2+ responds to singing AND unvoiced 'ssss--'!)
    const overBlow = active && amp > 0.85;
    const underBlow = active && (amp < 0.16 || jitter > 0.25);
    const isSteadyBreath = active && !overBlow && !underBlow;
    const rawTurb = active ? clamp((overBlow ? 0.95 : 0) + jitter * 1.9, 0, 1) : 0.04;

    this.strainSmooth = lerp(this.strainSmooth, rawStrain, Math.min(1, d * 8.5));
    this.resonanceSmooth = lerp(this.resonanceSmooth, rawRes, Math.min(1, d * 6.5));
    this.turbSmooth = lerp(this.turbSmooth, rawTurb, Math.min(1, d * 9.0));
    this.steadySmooth = lerp(this.steadySmooth, isSteadyBreath ? 1.0 : 0.12, Math.min(1, d * 6.0));

    if (isSteadyBreath) this.steadySec = Math.min(5.0, this.steadySec + d);
    else if (active && st === 2) this.steadySec = Math.max(0, this.steadySec - d * 0.55);

    const relaxPct = Math.round(clamp((1 - this.strainSmooth) * 100, 12, 100));
    const maskPct = Math.round(clamp(this.resonanceSmooth * 100, 12, 100));
    const pitchPct = sig.pitchPct ?? 84;
    const breathPct = sig.breathPct ?? 82;
    const overall = Math.round(pitchPct * 0.30 + breathPct * 0.25 + relaxPct * 0.25 + maskPct * 0.20);
    const supernovaTarget = (st === 5 && active && overall >= 80 && this.strainSmooth < 0.50) ? 1.0 : 0.0;
    this.supernovaSmooth = lerp(this.supernovaSmooth, supernovaTarget, Math.min(1, d * 3.5));

    // Forward flight velocity (surges faster on steady/combo, stalls slightly on collapse)
    const speed = active
      ? (overBlow ? 14.5 : (underBlow && st === 2 ? 4.8 : 9.4 + this.supernovaSmooth * 3.5))
      : 6.2;
    this.travel += speed * d;

    // Core vertical physics: Pitch steers altitude on Stages 1/3/4/5; Breath stability floats Core on Stage 2!
    let targetY = 0;
    if (st === 2 && active) {
      if (overBlow) targetY = 2.05;          // Blasts upward into laser ceiling!
      else if (underBlow) targetY = -1.65;   // Stalls & drops toward floor!
      else targetY = 0.25 + Math.sin(this.time * 2.2) * 0.08; // Sweet-spot levitation!
    } else if (active && sig.voiced) {
      targetY = this._midiToWorldY(sig.midi);
      if (st >= 3 && this.strainSmooth > 0.62) {
        targetY += (this.strainSmooth - 0.62) * 1.4; // Strained larynx pulls core jaggedly high
      }
    } else {
      // Smooth autopilot preview surfing the next approaching gate in standby
      const nextG = this.gates.reduce((best, g) => (g.z < 0.5 && (!best || g.z > best.z)) ? g : best, null);
      targetY = nextG ? lerp(0, nextG.y, 0.72) + Math.sin(this.time * 1.9) * 0.16 : Math.sin(this.time * 1.6) * 0.35;
    }

    const prevY = this.coreY;
    this.coreY = lerp(this.coreY, clamp(targetY, -1.85, 2.2), Math.min(1, d * 9.5));
    this.coreVy = (this.coreY - prevY) / d;
    this.coreX = lerp(this.coreX, (overBlow || this.strainSmooth > 0.66) ? Math.sin(this.time * 26) * 0.18 : 0, Math.min(1, d * 12));

    // Position Hero Core + Gyro + Shield + Chladni Mandala + Volumetric Beam
    this.coreGroup.position.set(this.coreX, this.coreY, 0);
    this.coreMesh.rotation.y += d * (0.45 + this.strainSmooth * 1.8);
    this.coreMesh.rotation.x = clamp(-this.coreVy * 0.08, -0.35, 0.35);

    this.gyroRing.rotation.z += d * (0.9 + amp * 1.6);
    this.gyroRing.rotation.x = Math.PI * 0.46 + clamp(this.coreVy * 0.06, -0.3, 0.3);
    this.gyroMat.color.setHex(
      this.strainSmooth > 0.62 ? 0xef4444 : (this.resonanceSmooth > 0.56 && st >= 4 ? 0xfbbf24 : (isSteadyBreath ? 0x10b981 : 0x22d3ee))
    );

    // Stage 2+ Bernoulli Shield Ring
    const showShield = st >= 2;
    this.shieldMat.opacity = showShield
      ? lerp(this.shieldMat.opacity, overBlow ? 0.72 : (isSteadyBreath ? 0.78 : 0.20), Math.min(1, d * 8))
      : 0.0;
    this.shieldMat.color.setHex(overBlow ? 0xef4444 : (underBlow ? 0xf59e0b : 0x10b981));
    this.shieldRing.rotation.z -= d * (isSteadyBreath ? 1.6 : 0.4);
    const shScale = 1.0 + Math.sin(this.time * 4.0) * 0.04 + (overBlow ? 0.25 : 0);
    this.shieldRing.scale.setScalar(shScale);

    // Stage 3+ Flanking Neutral-Larynx Emerald Guide Rails
    this.railMat.opacity = st >= 3 ? (this.strainSmooth > 0.62 ? 0.72 : 0.32) : 0.0;
    this.railMat.color.setHex(this.strainSmooth > 0.62 ? 0xef4444 : 0x10b981);

    // Stage 4+ Chladni Cymatics Disc + Volumetric Resonance Prism Beam
    const showCymatics = st >= 4;
    this.chladniMat.uniforms.uTime.value = this.time;
    this.chladniMat.uniforms.uResonance.value = this.resonanceSmooth;
    this.chladniMat.uniforms.uStrain.value = this.strainSmooth;
    this.chladniMat.uniforms.uOpacity.value = lerp(
      this.chladniMat.uniforms.uOpacity.value,
      showCymatics ? (0.45 + this.resonanceSmooth * 0.55) : 0.0,
      Math.min(1, d * 6)
    );
    const beamTarget = showCymatics ? clamp((this.resonanceSmooth - 0.30) * 1.45, 0, 1.0) : 0.0;
    this.beamMat.uniforms.uIntensity.value = lerp(this.beamMat.uniforms.uIntensity.value, beamTarget, Math.min(1, d * 6));
    this.beamMat.uniforms.uTime.value = this.time;

    // Stage 5 Radial 3D Concert Spectrum Ring
    this.spectrumGroup.rotation.z += d * 0.24;
    for (let i = 0; i < this.spectrumBars.length; i++) {
      const bar = this.spectrumBars[i];
      bar.material.opacity = st === 5 ? (0.35 + this.supernovaSmooth * 0.55 + amp * 0.3) : 0.0;
      if (st === 5) {
        const wave = 0.5 + 0.5 * Math.sin(this.time * 5.2 + i * 0.55);
        const h = 0.45 + (active ? (amp * 2.1 * wave + this.supernovaSmooth * 1.1) : 0.35 * wave);
        bar.scale.y = lerp(bar.scale.y, h, Math.min(1, d * 12));
        bar.material.color.setHex(this.strainSmooth > 0.62 ? 0xef4444 : (this.supernovaSmooth > 0.4 ? 0xfde047 : (i % 2 === 0 ? 0x22d3ee : 0x10b981)));
      }
    }

    // Update Shader Uniforms
    this.skyMat.uniforms.uTime.value = this.time;
    this.skyMat.uniforms.uResonance.value = this.resonanceSmooth;
    this.skyMat.uniforms.uStrain.value = this.strainSmooth;
    this.skyMat.uniforms.uSupernova.value = this.supernovaSmooth;
    this.skyMat.uniforms.uAmp.value = amp;

    this.terrainMat.uniforms.uTravel.value = this.travel;
    this.terrainMat.uniforms.uAmp.value = amp;
    this.terrainMat.uniforms.uTurbulence.value = this.turbSmooth;
    this.terrainMat.uniforms.uStrain.value = this.strainSmooth;
    this.terrainMat.uniforms.uResonance.value = this.resonanceSmooth;
    this.terrainMat.uniforms.uSupernova.value = this.supernovaSmooth;
    this.terrainMat.uniforms.uCorePos.value.set(this.coreX, this.coreY, 0);

    this.ferroMat.uniforms.uTime.value = this.time;
    this.ferroMat.uniforms.uAmp.value = amp;
    this.ferroMat.uniforms.uStrain.value = this.strainSmooth;
    this.ferroMat.uniforms.uTurbulence.value = this.turbSmooth;
    this.ferroMat.uniforms.uResonance.value = this.resonanceSmooth;
    this.ferroMat.uniforms.uSteady.value = this.steadySmooth;
    this.ferroMat.uniforms.uSupernova.value = this.supernovaSmooth;
    this.ferroMat.uniforms.uStage.value = st;

    // Update Melody Ring Gates + Capture Detection + 3D->2D HUD Projection
    this.projectedGates.length = 0;
    const tmpVec = new Vector3();
    let maxIdx = 0;
    this.gates.forEach(g => { if (g.noteIdx > maxIdx) maxIdx = g.noteIdx; });

    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      g.z += speed * d;

      // Capture detection when crossing Core Z = 0
      if (!g.hit && g.z >= -0.45 && g.z <= 0.75) {
        const yDiff = Math.abs(this.coreY - g.y);
        const strainOk = st < 3 || this.strainSmooth < 0.64;
        const breathOk = st !== 2 || !overBlow;
        if (active && yDiff <= 0.96 && strainOk && breathOk) {
          g.hit = true;
          g.hitAnim = 1.0;
          this.combo += 1;
          this.gatesHit += 1;
          const burstHex = g.isHigh ? 0xfde047 : (st >= 4 && this.resonanceSmooth > 0.56 ? 0x38bdf8 : 0x10b981);
          this._spawnBurst(0, g.y, 0, burstHex, 64);
        } else if (active && g.z > 0.60) {
          this.combo = 0;
        }
      }

      if (g.hitAnim > 0) {
        g.hitAnim = Math.max(0, g.hitAnim - d * 2.4);
        g.group.scale.setScalar(1.0 + (1.0 - g.hitAnim) * 0.85);
        g.mat.color.setHex(0xffffff);
        g.mat.opacity = g.hitAnim * 0.95;
        g.hMat.opacity = g.hitAnim * 0.8;
      } else {
        const nearAlpha = smoothstep(-46, -24, g.z) * smoothstep(4.2, 1.2, g.z);
        g.group.scale.setScalar(1.0);
        g.mat.color.setHex(g.isHigh ? 0xf59e0b : (st === 2 ? 0x22d3ee : 0x10b981));
        g.mat.opacity = nearAlpha * (st === 2 ? 0.52 : 0.85);
        g.hMat.opacity = g.isHigh ? nearAlpha * 0.72 : 0.0;
      }

      // Recycle gate behind camera into next melody note ahead
      if (g.z > 4.6) {
        let furthestZ = 0;
        for (let k = 0; k < this.gates.length; k++) {
          if (this.gates[k].z < furthestZ) furthestZ = this.gates[k].z;
        }
        g.z = furthestZ - 6.2;
        g.hit = false;
        g.hitAnim = 0;
        g.group.scale.setScalar(1);
        if (this.phraseNotes.length) {
          g.noteIdx = (g.noteIdx + this.gates.length) % this.phraseNotes.length;
          const note = this.phraseNotes[g.noteIdx];
          g.midi = note.midi;
          g.ch = note.ch;
          g.isHigh = note.isHigh;
          g.y = this._midiToWorldY(note.midi);
        }
      }

      g.group.position.set(0, g.y, g.z);
      g.group.rotation.z = this.time * (g.isHigh ? 0.8 : 0.35) + i;

      // Project only the nearest 2 upcoming gates so distant horizon text never stacks
      if (g.z < -0.5 && g.z > -14.5 && g.ch && !g.hit) {
        tmpVec.set(0, g.y + 1.40, g.z).project(this.camera);
        if (tmpVec.z < 1) {
          this.projectedGates.push({
            ch: g.ch,
            isHigh: g.isHigh,
            x: (tmpVec.x * 0.5 + 0.5) * this.width,
            y: (-tmpVec.y * 0.5 + 0.5) * this.height,
            depth: -g.z
          });
        }
      }
    }
    if (this.projectedGates.length > 2) {
      this.projectedGates.sort((a, b) => a.depth - b.depth);
      this.projectedGates.length = 2;
    }

    // Update 280 GPU Curl-Noise Aerodynamic Streamlines
    const wPos = this.windGeo.attributes.position.array;
    const wCol = this.windGeo.attributes.color.array;
    const windSpeedMul = active ? (overBlow ? 2.8 : (underBlow && st === 2 ? 0.38 : 1.45)) : 0.75;
    for (let i = 0; i < this.WIND_COUNT; i++) {
      const wd = this.windData[i];
      wd.z += wd.speed * windSpeedMul * d;
      if (wd.z > 5.5) wd.z = -38 - Math.random() * 8;

      // Laminar helical vortex when breath is steady vs chaotic scatter on turbulence!
      const swirlRate = (st >= 2 && isSteadyBreath) ? 2.4 : (overBlow ? 5.5 : 0.65);
      wd.ang += swirlRate * d;
      const targetRad = (st >= 2 && isSteadyBreath)
        ? (1.25 + (i % 7) * 0.24)
        : (overBlow ? (2.4 + Math.sin(this.time * 16 + wd.phase) * 1.9) : wd.rad);
      const rNow = lerp(wd.rad, targetRad, Math.min(1, d * 4.5));
      wd.rad = rNow;

      const jitterY = this.turbSmooth * Math.sin(this.time * 18 + wd.phase) * 0.85;
      wPos[i * 3] = Math.cos(wd.ang) * rNow;
      wPos[i * 3 + 1] = this.coreY * 0.55 + Math.sin(wd.ang) * rNow * 0.58 + jitterY;
      wPos[i * 3 + 2] = wd.z;

      if (overBlow || this.strainSmooth > 0.66) {
        wCol[i * 3] = 1.0; wCol[i * 3 + 1] = 0.28; wCol[i * 3 + 2] = 0.25;
      } else if (st >= 2 && isSteadyBreath) {
        wCol[i * 3] = 0.16; wCol[i * 3 + 1] = 0.96; wCol[i * 3 + 2] = 0.72;
      } else if (st >= 4 && this.resonanceSmooth > 0.56) {
        wCol[i * 3] = 1.0; wCol[i * 3 + 1] = 0.84; wCol[i * 3 + 2] = 0.34;
      } else {
        wCol[i * 3] = 0.18; wCol[i * 3 + 1] = 0.82; wCol[i * 3 + 2] = 0.98;
      }
    }
    this.windGeo.attributes.position.needsUpdate = true;
    this.windGeo.attributes.color.needsUpdate = true;
    this.windMat.uniforms.uSize.value = st >= 2 ? (isSteadyBreath ? 8.2 : 7.0) : 5.6;
    this.windMat.uniforms.uOpacity.value = st >= 2 ? 0.92 : 0.56;

    // Update Stardust Burst Particles
    const bPos = this.burstGeo.attributes.position.array;
    const bCol = this.burstGeo.attributes.color.array;
    for (let i = 0; i < this.BURST_COUNT; i++) {
      const bp = this.burstPool[i];
      if (!bp.active) {
        bPos[i * 3 + 2] = 999;
        continue;
      }
      bp.life += d;
      if (bp.life >= bp.maxLife) {
        bp.active = false;
        bPos[i * 3 + 2] = 999;
        continue;
      }
      bp.x += bp.vx * d;
      bp.y += bp.vy * d;
      bp.z += (bp.vz + speed * 0.45) * d;
      bp.vx *= 0.96;
      bp.vy *= 0.96;
      const fade = 1.0 - bp.life / bp.maxLife;
      bPos[i * 3] = bp.x;
      bPos[i * 3 + 1] = bp.y;
      bPos[i * 3 + 2] = bp.z;
      bCol[i * 3] = bp.r * fade;
      bCol[i * 3 + 1] = bp.g * fade;
      bCol[i * 3 + 2] = bp.b * fade;
    }
    this.burstGeo.attributes.position.needsUpdate = true;
    this.burstGeo.attributes.color.needsUpdate = true;

    // Update Dynamic Luminous Ribbon Contrail Behind Core
    this.trailPoints.unshift({ x: this.coreX, y: this.coreY });
    if (this.trailPoints.length > this.TRAIL_LEN) this.trailPoints.pop();
    const trPos = this.trailGeo.attributes.position.array;
    const trCol = this.trailGeo.attributes.color.array;
    const trHex = this.strainSmooth > 0.62 ? 0xef4444 : (this.resonanceSmooth > 0.56 && st >= 4 ? 0xfbbf24 : (isSteadyBreath ? 0x10b981 : 0x22d3ee));
    const tc = new Color(trHex);
    for (let i = 0; i < this.TRAIL_LEN; i++) {
      const pt = this.trailPoints[i] || { x: 0, y: 0 };
      const frac = 1.0 - i / (this.TRAIL_LEN - 1);
      const halfW = (0.28 + amp * 0.16) * frac;
      const tz = i * 0.24;
      const vi = i * 6;
      trPos[vi] = pt.x - halfW;     trPos[vi + 1] = pt.y; trPos[vi + 2] = tz;
      trPos[vi + 3] = pt.x + halfW; trPos[vi + 4] = pt.y; trPos[vi + 5] = tz;
      const lum = frac * 0.85;
      trCol[vi] = tc.r * lum;     trCol[vi + 1] = tc.g * lum; trCol[vi + 2] = tc.b * lum;
      trCol[vi + 3] = tc.r * lum; trCol[vi + 4] = tc.g * lum; trCol[vi + 5] = tc.b * lum;
    }
    this.trailGeo.attributes.position.needsUpdate = true;
    this.trailGeo.attributes.color.needsUpdate = true;

    // Cinematic Chase Camera + Subtle Pointer Parallax + Strain Micro-Shake
    const targetShake = (this.strainSmooth > 0.64 || overBlow) ? 0.12 : 0.0;
    this.camShake = lerp(this.camShake, targetShake, Math.min(1, d * 10));
    const sx = (Math.random() - 0.5) * this.camShake;
    const sy = (Math.random() - 0.5) * this.camShake;
    const targetCamX = this.pointerX * 0.85 + sx;
    const targetCamY = 1.15 + this.coreY * 0.36 - this.pointerY * 0.45 + sy;
    this.camera.position.x = lerp(this.camera.position.x, targetCamX, Math.min(1, d * 5));
    this.camera.position.y = lerp(this.camera.position.y, targetCamY, Math.min(1, d * 5));
    this.camera.fov = lerp(this.camera.fov, 53 + amp * 4 + this.supernovaSmooth * 5, Math.min(1, d * 4));
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, this.coreY * 0.55 + 0.15, -14);

    this.renderer.render(this.scene, this.camera);

    return {
      combo: this.combo,
      gatesHit: this.gatesHit,
      steadySec: this.steadySec,
      strain: this.strainSmooth,
      resonance: this.resonanceSmooth,
      overBlow,
      underBlow,
      isSteadyBreath,
      overall,
      relaxPct,
      maskPct,
      pitchPct,
      breathPct,
      supernova: this.supernovaSmooth > 0.55,
      projectedGates: this.projectedGates
    };
  }
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-9, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

window.AeroSynthGameEngine = AeroSynthGameEngine;
export default AeroSynthGameEngine;
