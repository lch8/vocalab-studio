import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-9, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Medical mesh name -> Vocal drill / quick-inspect ID mapping
const MESH_TO_DRILL = {
  Diaphragm_Mesh: 'diaphragm',
  Lung_Left: 'ribs',
  Lung_Right: 'ribs',
  Bronchi_Tree: 'ribs',
  Ribs_Left: 'ribs',
  Ribs_Right: 'ribs',
  Sternum_Mesh: 'ribs',
  Trapezius_Left: 'neck_shoulders',
  Trapezius_Right: 'neck_shoulders',
  Neck_Left: 'neck_shoulders',
  Neck_Right: 'neck_shoulders',
  Larynx_Real: 'larynx',
  Thyroid_Shield: 'larynx',
  Cricoid_Ring: 'larynx',
  Trachea_Mesh: 'larynx',
  CT_Muscle_Left: 'ct_ta',
  CT_Muscle_Right: 'ct_ta',
  VocalFold_Left: 'closure',
  VocalFold_Right: 'closure',
  Arytenoid_Left: 'closure',
  Arytenoid_Right: 'closure',
  SoftPalate_Velum: 'soft_palate',
  Pharynx_Wall: 'soft_palate',
  Tongue_Muscle: 'tongue_jaw',
  Mandible_Jaw: 'tongue_jaw',
  Teeth_Mesh: 'tongue_jaw'
};

// Exact camera presets calibrated to normalized medical bust (glTF Y-up: crown +0.94, waist -0.95)
const VIEW_CAM = {
  full:   { pos: [0.48, 0.08, 3.24], target: [0.00, 0.04, 0.00] },
  torso:  { pos: [0.34, -0.22, 1.92], target: [0.00, -0.34, 0.02] },
  larynx: { pos: [-0.13, 0.38, 0.35], target: [0.00, 0.30, 0.01] },
  tract:  { pos: [-1.08, 0.48, 0.14], target: [0.00, 0.42, 0.06] }
};

function createGlowTexture(innerRgba, midRgba) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0.0, innerRgba);
  g.addColorStop(0.35, midRgba);
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Custom Holographic MakeHuman Skin X-Ray Shader:
 * - Soft luminous icy-blue/indigo Fresnel silhouette
 * - Delicate subtle horizontal MRI scan-mesh shimmer
 * - Seamless bottom mist fade at waist (-0.95 .. -0.68) so there is ZERO hard cut line!
 * - Peripheral coral-red upper-zone alert when neck/shoulder tension spikes!
 */
function createHologramSkinMaterial(isLight = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRimColor:     { value: new THREE.Color(isLight ? 0x0284c7 : 0x7dd3fc) },
      uFillColor:    { value: new THREE.Color(isLight ? 0x64748b : 0x2a4375) },
      uAlertColor:   { value: new THREE.Color(0xef4444) },
      uRimOpacity:   { value: isLight ? 0.42 : 0.72 },
      uFillOpacity:  { value: isLight ? 0.04 : 0.09 },
      uPower:        { value: isLight ? 1.95 : 2.15 },
      uOpacityScale: { value: 1.0 },
      uAlertMix:     { value: 0.0 },
      uTime:         { value: 0.0 }
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vWorldY;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldY = wp.y;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uRimColor;
      uniform vec3 uFillColor;
      uniform vec3 uAlertColor;
      uniform float uRimOpacity;
      uniform float uFillOpacity;
      uniform float uPower;
      uniform float uOpacityScale;
      uniform float uAlertMix;
      uniform float uTime;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vWorldY;
      void main() {
        float ndotv = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), uPower);
        // Seamless mist dissolve at lower waist edge
        float bottomFade = smoothstep(-0.96, -0.66, vWorldY);
        // Subtle holographic scanlines
        float scan = 0.94 + 0.06 * sin(vWorldY * 145.0 - uTime * 1.4);
        float upperAlert = smoothstep(-0.05, 0.45, vWorldY) * uAlertMix;
        vec3 rim = mix(uRimColor, uAlertColor, clamp(upperAlert, 0.0, 0.85));
        vec3 col = mix(uFillColor, rim, clamp(fresnel * 1.18, 0.0, 1.0)) * scan;
        float alpha = clamp((uFillOpacity + fresnel * uRimOpacity) * uOpacityScale * bottomFade, 0.0, 0.88);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/**
 * Custom Holographic Internal Organ X-Ray Shader:
 * Renders real CT/MRI organs (ribcage, lungs, diaphragm, skull, tongue, pharynx, larynx)
 * as luminous medical X-ray translucency so organs stack cleanly without ugly solid occlusion!
 */
function createXRayOrganMaterial({
  color = 0x38bdf8,
  rimColor = 0xa5f3fc,
  fillOpacity = 0.16,
  rimOpacity = 0.62,
  power = 1.85,
  additive = true
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor:        { value: new THREE.Color(color) },
      uRimColor:     { value: new THREE.Color(rimColor) },
      uFillOpacity:  { value: fillOpacity },
      uRimOpacity:   { value: rimOpacity },
      uPower:        { value: power },
      uOpacityScale: { value: 1.0 },
      uBoost:        { value: 1.0 }
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uRimColor;
      uniform float uFillOpacity;
      uniform float uRimOpacity;
      uniform float uPower;
      uniform float uOpacityScale;
      uniform float uBoost;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        float ndotv = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), uPower);
        vec3 col = mix(uColor, uRimColor, fresnel) * uBoost;
        float alpha = clamp((uFillOpacity + fresnel * uRimOpacity) * uOpacityScale, 0.0, 0.94);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

function setMorph(mesh, keyName, value) {
  if (!mesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
  const idx = mesh.morphTargetDictionary[keyName];
  if (idx !== undefined) {
    mesh.morphTargetInfluences[idx] = clamp(value, 0, 1);
  }
}

export class VocalGLTFStudio {
  constructor({ webglCanvas, overlayCanvas, glbUrl = './assets/vocal_anatomy.glb', onSelectOrgan, onReady }) {
    this.webglCanvas = webglCanvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');
    this.onSelectOrgan = onSelectOrgan || (() => {});
    this.onReady = onReady || (() => {});

    this.view = 'full';
    this.experienceMode = 'beginner';
    this.spotlightFocus = null;
    this.lastDirectorCutMs = 0;
    this.showLabels = true;
    this.showShell = true;
    this.isLight = false;
    this.hoveredHotspot = null;
    this.screenHotspots = [];
    this.ready = false;
    this.error = null;

    this.skinShaders = [];
    this.organShaders = [];
    this.wireOverlays = [];

    this.camTransitioning = false;
    this.camTargetPos = new THREE.Vector3(...VIEW_CAM.full.pos);
    this.camTargetLook = new THREE.Vector3(...VIEW_CAM.full.target);

    this.nodes = {};
    this.basePos = {};
    this.raycastMeshes = [];

    this._initRenderer();
    this._initLighting();
    this._initBaseRings();
    this._initStardust();
    this._initGlowSprites();
    this._initAirflowParticles();
    this._bindInteractions();
    this._loadGLB(glbUrl);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.webglCanvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(36, 1.45, 0.02, 24);
    this.camera.position.set(...VIEW_CAM.full.pos);

    this.controls = new OrbitControls(this.camera, this.webglCanvas);
    this.controls.target.set(...VIEW_CAM.full.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.22;
    this.controls.maxDistance = 4.6;
    this.controls.maxPolarAngle = Math.PI * 0.92;
    this.controls.addEventListener('start', () => {
      this.camTransitioning = false;
    });

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
  }

  _initLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 1.0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xf8fafc, 1.4);
    this.keyLight.position.set(2.0, 2.8, 2.5);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
    this.rimLight.position.set(-2.2, 1.4, -2.0);
    this.scene.add(this.rimLight);
  }

  _initBaseRings() {
    this.baseRingGroup = new THREE.Group();
    this.baseRingGroup.position.set(0, -0.94, 0);

    const makeRing = (ir, or, op) => {
      const geo = new THREE.RingGeometry(ir, or, 80);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: op,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const m = new THREE.Mesh(geo, mat);
      this.baseRingGroup.add(m);
      return m;
    };

    this.baseRings = [
      makeRing(0.38, 0.390, 0.30),
      makeRing(0.60, 0.608, 0.18),
      makeRing(0.84, 0.846, 0.09)
    ];
    this.scene.add(this.baseRingGroup);
  }

  _initStardust() {
    const count = 110;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3]     = (Math.random() - 0.5) * 3.8;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 2.8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 2.6 - 0.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.016,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.dustPoints = new THREE.Points(geo, this.dustMat);
    this.scene.add(this.dustPoints);
  }

  _initGlowSprites() {
    const makeGlow = (inner, mid, pos, scale) => {
      const mat = new THREE.SpriteMaterial({
        map: createGlowTexture(inner, mid),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.65
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(...pos);
      sp.scale.set(scale, scale, 1);
      sp.renderOrder = 14;
      this.scene.add(sp);
      return sp;
    };

    // Radiant internal holographic organ auras (amber larynx, violet-cyan oral/velum, cyan lungs)
    this.glows = {
      larynx: makeGlow('rgba(251,146,60,0.95)', 'rgba(249,115,22,0.34)', [0.0, 0.28, 0.04], 0.30),
      palate: makeGlow('rgba(167,139,250,0.85)', 'rgba(56,189,248,0.28)', [0.0, 0.49, 0.07], 0.28),
      lungL:  makeGlow('rgba(34,211,238,0.75)', 'rgba(14,165,233,0.22)', [0.19, -0.24, 0.02], 0.56),
      lungR:  makeGlow('rgba(34,211,238,0.75)', 'rgba(14,165,233,0.22)', [-0.19, -0.24, 0.02], 0.56),
      diag:   makeGlow('rgba(16,185,129,0.72)', 'rgba(20,184,166,0.20)', [0.0, -0.48, 0.05], 0.54)
    };
  }

  _initAirflowParticles() {
    // Rich white-gold glowing breath & vocal-tract resonance particle stream!
    const count = 135;
    const positions = new Float32Array(count * 3);
    this.airSeeds = Array.from({ length: count }, (_, i) => ({
      u: i / count,
      jx: (Math.random() - 0.5) * 0.045,
      jy: (Math.random() - 0.5) * 0.032,
      speed: 0.36 + Math.random() * 0.24
    }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.airMat = new THREE.PointsMaterial({
      map: createGlowTexture('rgba(255,255,255,1)', 'rgba(253,224,71,0.55)'),
      color: 0xffffff,
      size: 0.030,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.airPoints = new THREE.Points(geo, this.airMat);
    this.airPoints.renderOrder = 16;
    this.scene.add(this.airPoints);
  }

  _loadGLB(glbUrl) {
    const loader = new GLTFLoader();
    loader.load(
      glbUrl,
      (gltf) => {
        this.modelRoot = gltf.scene;
        this.scene.add(this.modelRoot);

        this.modelRoot.traverse((obj) => {
          if (obj.name) {
            this.nodes[obj.name] = obj;
            this.basePos[obj.name] = obj.position.clone();
          }
          if (!obj.isMesh) return;

          const name = obj.name;
          if (obj.material) obj.material = obj.material.clone();

          // 1. Sculpted MakeHuman Holographic Skin + Faint MRI Mesh Overlay
          if (name === 'Skin_Body' || name === 'HeadShell_Left' || name === 'HeadShell_RightCutaway') {
            const sm = createHologramSkinMaterial(this.isLight);
            obj.material = sm;
            obj.renderOrder = 2;
            this.skinShaders.push(sm);

            // Delicate holographic mesh wireframe shimmer (gives that unmistakable medical hologram texture!)
            const wireMat = new THREE.MeshBasicMaterial({
              color: 0x7dd3fc,
              wireframe: true,
              transparent: true,
              opacity: 0.022,
              depthWrite: false
            });
            const wireClone = new THREE.Mesh(obj.geometry, wireMat);
            wireClone.name = `${name}_Wire`;
            wireClone.renderOrder = 3;
            obj.add(wireClone);
            this.wireOverlays.push({ mesh: wireClone, parentMesh: obj, mat: wireMat });
          }
          // 2. Holographic X-Ray Skeleton (Ribs, Sternum, Clavicles, Spine)
          else if (name === 'Ribs_Left' || name === 'Ribs_Right' || name === 'Sternum_Mesh' || name === 'Clavicle_Left' || name === 'Clavicle_Right') {
            const om = createXRayOrganMaterial({ color: 0x38bdf8, rimColor: 0xe0f2fe, fillOpacity: 0.14, rimOpacity: 0.56, power: 1.7 });
            obj.material = om;
            obj.renderOrder = 4;
            this.organShaders.push(om);
          } else if (name === 'Spine_Cervical' || name === 'Spine_Thoracic') {
            const om = createXRayOrganMaterial({ color: 0x3b82f6, rimColor: 0x93c5fd, fillOpacity: 0.08, rimOpacity: 0.34, power: 2.0 });
            obj.material = om;
            obj.renderOrder = 3;
            this.organShaders.push(om);
          }
          // 3. Real Sagittal Skull, Teeth & Mandible
          else if (name === 'Skull_Left' || name === 'Skull_RightCutaway') {
            const om = createXRayOrganMaterial({ color: 0x475569, rimColor: 0xcbd5e1, fillOpacity: 0.05, rimOpacity: 0.32, power: 2.2 });
            obj.material = om;
            obj.renderOrder = 3;
            this.organShaders.push(om);
          } else if (name === 'Teeth_Mesh') {
            const om = createXRayOrganMaterial({ color: 0x93c5fd, rimColor: 0xf8fafc, fillOpacity: 0.24, rimOpacity: 0.65, power: 1.6, additive: false });
            obj.material = om;
            obj.renderOrder = 7;
            this.organShaders.push(om);
          } else if (name === 'Mandible_Jaw') {
            const om = createXRayOrganMaterial({ color: 0x38bdf8, rimColor: 0xe2e8f0, fillOpacity: 0.15, rimOpacity: 0.52, power: 1.8 });
            obj.material = om;
            obj.renderOrder = 6;
            this.organShaders.push(om);
          }
          // 4. Luminous Lungs, Bronchi, Trachea & Double-Domed Diaphragm
          else if (name === 'Lung_Left' || name === 'Lung_Right') {
            const om = createXRayOrganMaterial({ color: 0x06b6d4, rimColor: 0x67e8f9, fillOpacity: 0.20, rimOpacity: 0.66, power: 1.6 });
            obj.material = om;
            obj.renderOrder = 5;
            this.organShaders.push(om);
          } else if (name === 'Bronchi_Tree' || name === 'Trachea_Mesh') {
            const om = createXRayOrganMaterial({ color: 0x22d3ee, rimColor: 0xcffafe, fillOpacity: 0.28, rimOpacity: 0.72, power: 1.5 });
            obj.material = om;
            obj.renderOrder = 6;
            this.organShaders.push(om);
          } else if (name === 'Diaphragm_Mesh') {
            const om = createXRayOrganMaterial({ color: 0x10b981, rimColor: 0x5eead4, fillOpacity: 0.26, rimOpacity: 0.72, power: 1.5 });
            obj.material = om;
            obj.renderOrder = 6;
            this.organShaders.push(om);
          }
          // 5. Anti-Tension Muscles (Invisible-subtle when relaxed, glowing crimson on tension!)
          else if (name === 'Trapezius_Left' || name === 'Trapezius_Right' || name === 'Neck_Left' || name === 'Neck_Right') {
            const om = createXRayOrganMaterial({ color: 0x10b981, rimColor: 0xef4444, fillOpacity: 0.04, rimOpacity: 0.22, power: 2.0 });
            om.uniforms.uOpacityScale.value = 0.08;
            obj.material = om;
            obj.renderOrder = 4;
            this.organShaders.push(om);
          }
          // 6. Real Larynx & Precision Animated Micro-Larynx
          else if (name === 'Larynx_Real') {
            const om = createXRayOrganMaterial({ color: 0xf97316, rimColor: 0xfdba74, fillOpacity: 0.24, rimOpacity: 0.72, power: 1.6 });
            obj.material = om;
            obj.renderOrder = 7;
            this.organShaders.push(om);
          } else if (name === 'Thyroid_Shield' || name === 'Cricoid_Ring' || name === 'Arytenoid_Left' || name === 'Arytenoid_Right') {
            const om = createXRayOrganMaterial({ color: 0x38bdf8, rimColor: 0xbae6fd, fillOpacity: 0.20, rimOpacity: 0.72, power: 1.7 });
            obj.material = om;
            obj.renderOrder = 8;
            this.organShaders.push(om);
          } else if (name === 'CT_Muscle_Left' || name === 'CT_Muscle_Right') {
            const om = createXRayOrganMaterial({ color: 0x8b5cf6, rimColor: 0xc4b5fd, fillOpacity: 0.42, rimOpacity: 0.85, power: 1.4 });
            obj.material = om;
            obj.renderOrder = 9;
            this.organShaders.push(om);
          } else if (name === 'VocalFold_Left' || name === 'VocalFold_Right') {
            const om = createXRayOrganMaterial({ color: 0xf97316, rimColor: 0xfef08a, fillOpacity: 0.62, rimOpacity: 0.92, power: 1.3, additive: false });
            obj.material = om;
            obj.renderOrder = 10;
            this.organShaders.push(om);
          }
          // 7. Real Tongue, Pharynx & Soft Palate Velum
          else if (name === 'Tongue_Muscle') {
            const om = createXRayOrganMaterial({ color: 0xf472b6, rimColor: 0xfecdd3, fillOpacity: 0.48, rimOpacity: 0.82, power: 1.4, additive: false });
            obj.material = om;
            obj.renderOrder = 9;
            this.organShaders.push(om);
          } else if (name === 'Pharynx_Wall') {
            const om = createXRayOrganMaterial({ color: 0x38bdf8, rimColor: 0xa5f3fc, fillOpacity: 0.14, rimOpacity: 0.50, power: 1.8 });
            obj.material = om;
            obj.renderOrder = 5;
            this.organShaders.push(om);
          } else if (name === 'SoftPalate_Velum') {
            const om = createXRayOrganMaterial({ color: 0x818cf8, rimColor: 0x67e8f9, fillOpacity: 0.36, rimOpacity: 0.82, power: 1.5 });
            obj.material = om;
            obj.renderOrder = 9;
            this.organShaders.push(om);
          }

          if (MESH_TO_DRILL[name]) {
            this.raycastMeshes.push(obj);
          }
        });

        this.ready = true;
        this.setTheme({ isLight: this.isLight });
        this.onReady({
          meshCount: Object.values(this.nodes).filter(n => n.isMesh && !n.name.endsWith('_Wire')).length,
          morphCount: Object.values(this.nodes).reduce((acc, n) => acc + (n.morphTargetInfluences ? n.morphTargetInfluences.length : 0), 0)
        });
      },
      undefined,
      (err) => {
        this.error = err;
        console.error('Medical GLB load failed:', err);
      }
    );
  }

  _bindInteractions() {
    let downX = 0, downY = 0;

    const getCanvasXY = (e) => {
      const rect = this.webglCanvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width, h: rect.height };
    };

    const hitCallout = (mx, my) => {
      for (const h of this.screenHotspots) {
        if (Math.hypot(mx - h.sx, my - h.sy) < 20) return h.id;
        if (h.box && mx >= h.box.x && mx <= h.box.x + h.box.w && my >= h.box.y && my <= h.box.y + h.box.h) {
          return h.id;
        }
      }
      return null;
    };

    const hitMesh = (mx, my, w, h) => {
      if (!this.ready || this.raycastMeshes.length === 0) return null;
      this.pointerNDC.x = (mx / w) * 2 - 1;
      this.pointerNDC.y = -(my / h) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.raycastMeshes, false);
      for (const hit of hits) {
        const op = hit.object.material?.uniforms?.uOpacityScale?.value ?? 1;
        if (hit.object.visible && op > 0.16) {
          const drillId = MESH_TO_DRILL[hit.object.name];
          if (drillId) return drillId;
        }
      }
      return null;
    };

    this.webglCanvas.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });

    this.webglCanvas.addEventListener('pointermove', (e) => {
      if (e.buttons > 0) return;
      const { x, y, w, h } = getCanvasXY(e);
      const hit = hitCallout(x, y) || hitMesh(x, y, w, h);
      this.hoveredHotspot = hit;
      this.webglCanvas.style.cursor = hit ? 'pointer' : 'grab';
    });

    this.webglCanvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const { x, y, w, h } = getCanvasXY(e);
      const hit = hitCallout(x, y) || hitMesh(x, y, w, h);
      if (hit) this.onSelectOrgan(hit);
    });
  }

  setView(viewId, bypassCooldown = true) {
    this.view = viewId;
    const preset = VIEW_CAM[viewId] || VIEW_CAM.full;
    this.camTargetPos.set(...preset.pos);
    this.camTargetLook.set(...preset.target);
    this.camTransitioning = true;
    if (bypassCooldown) this.lastDirectorCutMs = performance.now();
  }

  applyDirectorCamera(viewId, force = false) {
    if (!viewId || viewId === this.view) return;
    const now = performance.now();
    if (!force && now - this.lastDirectorCutMs < 1800) return;
    this.lastDirectorCutMs = now;
    this.setView(viewId, false);
  }

  setExperienceMode(mode) {
    this.experienceMode = mode === 'beginner' ? 'beginner' : 'pro';
  }

  setSpotlightFocus(focusObj) {
    this.spotlightFocus = focusObj || null;
  }

  resetOrbit() {
    this.setView(this.view, true);
  }

  setShowLabels(v) { this.showLabels = !!v; }
  setShowShell(v) { this.showShell = !!v; }

  attachTo(containerEl) {
    if (!containerEl) return;
    const mount = this.webglCanvas.parentElement;
    if (mount && mount.parentElement !== containerEl) {
      containerEl.appendChild(mount);
      this.forceResize();
    }
  }

  forceResize() {
    this._lastW = 0;
    this._lastH = 0;
  }

  setTheme(themeObj) {
    this.isLight = !!themeObj.isLight;
    for (const sm of this.skinShaders) {
      sm.uniforms.uRimColor.value.setHex(this.isLight ? 0x0284c7 : 0x7dd3fc);
      sm.uniforms.uFillColor.value.setHex(this.isLight ? 0x64748b : 0x263f72);
      sm.uniforms.uRimOpacity.value = this.isLight ? 0.44 : 0.72;
      sm.uniforms.uFillOpacity.value = this.isLight ? 0.045 : 0.095;
    }
    for (const om of this.organShaders) {
      om.blending = this.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
      om.needsUpdate = true;
    }
    if (this.nodes.Tongue_Muscle?.material) {
      this.nodes.Tongue_Muscle.material.blending = THREE.NormalBlending;
    }
    if (this.nodes.Teeth_Mesh?.material) {
      this.nodes.Teeth_Mesh.material.blending = THREE.NormalBlending;
    }
    if (this.nodes.VocalFold_Left?.material) {
      this.nodes.VocalFold_Left.material.blending = THREE.NormalBlending;
      this.nodes.VocalFold_Right.material.blending = THREE.NormalBlending;
    }
    for (const w of this.wireOverlays) {
      w.mat.color.setHex(this.isLight ? 0x0284c7 : 0x7dd3fc);
      w.mat.opacity = this.isLight ? 0.025 : 0.018;
    }
    if (this.dustMat) {
      this.dustMat.opacity = this.isLight ? 0.0 : 0.34;
    }
    if (this.baseRings) {
      const col = this.isLight ? 0x0284c7 : 0x38bdf8;
      this.baseRings.forEach((r, i) => {
        r.material.color.setHex(col);
        r.material.opacity = this.isLight ? [0.20, 0.12, 0.06][i] : [0.30, 0.18, 0.09][i];
      });
    }
  }

  _updateAnatomyFromState(st, dt, nowSec) {
    if (!this.ready) return;
    const n = this.nodes;
    const isFull = this.view === 'full';
    const isTorso = this.view === 'torso';
    const isLarynx = this.view === 'larynx';
    const isTract = this.view === 'tract';

    const tensionAlert = clamp(
      Math.max(
        smoothstep(0.28, 0.78, st.neckTension || 0),
        smoothstep(0.30, 0.78, st.shoulderLift || 0),
        smoothstep(0.36, 0.85, st.larynxHeight || 0)
      ),
      0,
      1
    );

    const setOp = (mesh, target) => {
      if (!mesh || !mesh.material || !mesh.material.uniforms) return;
      const u = mesh.material.uniforms;
      u.uOpacityScale.value = lerp(u.uOpacityScale.value, target, 0.14);
      mesh.visible = u.uOpacityScale.value > 0.015;
    };

    // 1. Skin & Sagittal Skull Cutaway visibility per view
    for (const sm of this.skinShaders) {
      sm.uniforms.uTime.value = nowSec;
      sm.uniforms.uAlertMix.value = lerp(sm.uniforms.uAlertMix.value, tensionAlert, 0.12);
    }
    setOp(n.Skin_Body, !this.showShell ? 0.0 : (isLarynx ? 0.04 : (isTract ? 0.25 : 1.0)));
    setOp(n.HeadShell_Left, !this.showShell ? 0.0 : (isLarynx ? 0.05 : (isTorso ? 0.35 : (isTract ? 0.75 : 1.0))));
    setOp(n.HeadShell_RightCutaway, (!this.showShell || isTract || isLarynx) ? 0.0 : (isTorso ? 0.35 : 1.0));

    // Sync wireframe shimmer opacity cleanly with parent skin
    for (const w of this.wireOverlays) {
      const parentOp = w.parentMesh.material.uniforms.uOpacityScale.value;
      w.mesh.visible = this.showShell && parentOp > 0.12 && !isLarynx;
      w.mat.opacity = (this.isLight ? 0.02 : 0.018) * parentOp;
    }

    // Skull sagittal cutaway: subtle in full, crisp sagittal cranium + nasal outline in tract!
    setOp(n.Skull_Left, isTract ? 0.95 : (isFull ? 0.22 : 0.0));
    setOp(n.Skull_RightCutaway, isFull ? 0.20 : 0.0);
    setOp(n.Teeth_Mesh, isTract ? 1.0 : (isFull ? 0.32 : 0.0));
    setOp(n.Mandible_Jaw, isTract ? 1.0 : (isFull ? 0.36 : 0.0));

    // Thoracic & Spine visibility (unobstructed in larynx closeup!)
    const thorOp = isLarynx ? 0.04 : (isTract ? 0.14 : 1.0);
    for (const k of ['Ribs_Left', 'Ribs_Right', 'Sternum_Mesh', 'Clavicle_Left', 'Clavicle_Right', 'Spine_Thoracic']) {
      setOp(n[k], thorOp);
    }
    setOp(n.Spine_Cervical, isLarynx ? 0.12 : (isTract ? 0.55 : 0.65));

    // Lungs, Bronchi, Diaphragm
    const lungOp = isLarynx ? 0.0 : (isTract ? 0.06 : (0.78 + (st.ribExpansion || 0.5) * 0.30));
    setOp(n.Lung_Left, lungOp);
    setOp(n.Lung_Right, lungOp);
    setOp(n.Bronchi_Tree, isLarynx ? 0.0 : (isTract ? 0.08 : 0.95));
    setOp(n.Trachea_Mesh, isTract ? 0.65 : (isLarynx ? 0.55 : 0.90));
    setOp(n.Diaphragm_Mesh, isLarynx || isTract ? 0.0 : (0.75 + (st.diaphragmHold || 0.5) * 0.30));

    // Anti-tension muscles: subtle until tension rises!
    const shRed = smoothstep(0.24, 0.78, st.shoulderLift || 0);
    const nkRed = smoothstep(0.24, 0.78, st.neckTension || 0);
    for (const k of ['Trapezius_Left', 'Trapezius_Right']) {
      if (n[k]?.material?.uniforms) {
        setOp(n[k], isLarynx || isTract ? 0.0 : (0.06 + shRed * 0.88));
        n[k].material.uniforms.uColor.value.setHex(shRed > 0.25 ? 0xef4444 : 0x10b981);
      }
    }
    for (const k of ['Neck_Left', 'Neck_Right']) {
      if (n[k]?.material?.uniforms) {
        setOp(n[k], isLarynx ? 0.0 : (0.05 + nkRed * 0.85));
        n[k].material.uniforms.uColor.value.setHex(nkRed > 0.25 ? 0xef4444 : 0x38bdf8);
      }
    }

    // Larynx Macro vs Overview visibility
    setOp(n.Larynx_Real, isLarynx ? 0.22 : (isTract ? 0.85 : 0.90));
    const microLarOp = isLarynx ? 1.0 : (isTract ? 0.28 : 0.25);
    for (const k of ['Thyroid_Shield', 'Cricoid_Ring', 'Arytenoid_Left', 'Arytenoid_Right', 'CT_Muscle_Left', 'CT_Muscle_Right', 'VocalFold_Left', 'VocalFold_Right']) {
      setOp(n[k], microLarOp);
    }

    // Vocal tract soft tissues
    setOp(n.Tongue_Muscle, isTract ? 1.0 : (isFull ? 0.35 : 0.0));
    setOp(n.Pharynx_Wall, isTract ? 0.90 : (isLarynx ? 0.16 : 0.28));
    setOp(n.SoftPalate_Velum, isTract ? 1.0 : (isFull ? 0.55 : 0.0));

    // 2. Drive ALL 19 Real Blender Shape Keys!
    setMorph(n.Skin_Body, 'ChestBreath', clamp((st.ribExpansion || 0.4) * 0.85, 0, 1));
    setMorph(n.Ribs_Left, 'RibExpand', st.ribExpansion);
    setMorph(n.Ribs_Right, 'RibExpand', st.ribExpansion);
    setMorph(n.Lung_Left, 'LungInflate', st.ribExpansion);
    setMorph(n.Lung_Right, 'LungInflate', st.ribExpansion);
    setMorph(n.Bronchi_Tree, 'LungInflate', st.ribExpansion);
    setMorph(n.Diaphragm_Mesh, 'DiaphragmDescend', st.diaphragmHold);
    setMorph(n.Trapezius_Left, 'ShoulderShrug', st.shoulderLift);
    setMorph(n.Trapezius_Right, 'ShoulderShrug', st.shoulderLift);
    setMorph(n.SoftPalate_Velum, 'VelumLift', st.softPalate);
    setMorph(n.Tongue_Muscle, 'TongueRetract', st.tongueRetraction);
    setMorph(n.Tongue_Muscle, 'TongueArch', (1 - (st.tongueRetraction || 0)) * (st.voiced ? 0.58 : 0.22));

    // Vocal folds: V-open during breath, adduct + micro-vibrate during voicing, stretch on high notes!
    const vfOpen = st.voiced ? clamp((0.40 - st.closure) / 0.32, 0.02, 0.95) : 0.78;
    const vib = st.voiced ? Math.sin(nowSec * 56) * 0.055 * (st.amp || 0.7) : 0;
    for (const k of ['VocalFold_Left', 'VocalFold_Right']) {
      setMorph(n[k], 'VF_Stretch', st.ct);
      setMorph(n[k], 'VF_Thicken', st.ta);
      setMorph(n[k], 'VF_Open', clamp(vfOpen + Math.abs(vib), 0, 1));
      if (n[k]?.material?.uniforms) {
        const hot = st.closure > 0.76 ? 0xef4444 : (st.voiced ? 0xf97316 : 0x38bdf8);
        n[k].material.uniforms.uColor.value.setHex(hot);
        n[k].material.uniforms.uBoost.value = st.voiced ? (1.15 + 0.25 * Math.sin(nowSec * 22)) : 0.9;
      }
    }
    for (const k of ['CT_Muscle_Left', 'CT_Muscle_Right']) {
      if (n[k]?.material?.uniforms) {
        n[k].material.uniforms.uBoost.value = 0.8 + (st.ct || 0.3) * 0.85;
      }
    }

    // 3. Articulated Joint Pivots (Larynx vertical position, Thyroid CT forward rock, Mandible TMJ hinge)
    if (n.Larynx_Root && this.basePos.Larynx_Root) {
      n.Larynx_Root.position.y = this.basePos.Larynx_Root.y + (st.larynxHeight || 0) * 0.075;
    }
    if (n.Thyroid_Pivot) {
      n.Thyroid_Pivot.rotation.x = (st.ct || 0) * 0.26;
    }
    if (n.Arytenoid_Left && n.Arytenoid_Right && this.basePos.Arytenoid_Left) {
      const spread = vfOpen * 0.018;
      n.Arytenoid_Left.position.x = this.basePos.Arytenoid_Left.x + spread;
      n.Arytenoid_Right.position.x = this.basePos.Arytenoid_Right.x - spread;
    }
    if (n.Mandible_Pivot) {
      n.Mandible_Pivot.rotation.x = (st.jawDrop || 0.3) * 0.24;
    }

    // 4. Radiant Volumetric Organ Glow Sprites
    const pulse = 0.85 + 0.15 * Math.sin(nowSec * (st.voiced ? 14 : 3.5));
    const glowScale = this.isLight ? 0.18 : 1.0;
    this.glows.larynx.material.opacity = (isTorso ? 0.15 : (st.voiced ? 0.88 : 0.45)) * pulse * glowScale;
    this.glows.larynx.position.y = 0.28 + (st.larynxHeight || 0) * 0.075;
    this.glows.palate.material.opacity = (isLarynx || isTorso ? 0.0 : (0.38 + (st.softPalate || 0.5) * 0.45)) * glowScale;
    this.glows.lungL.material.opacity = (isLarynx || isTract ? 0.0 : (0.28 + (st.ribExpansion || 0.5) * 0.42)) * glowScale;
    this.glows.lungR.material.opacity = this.glows.lungL.material.opacity;
    this.glows.diag.material.opacity = (isLarynx || isTract ? 0.0 : (0.25 + (st.diaphragmHold || 0.5) * 0.45)) * glowScale;
    this.glows.diag.position.y = -0.46 - (st.diaphragmHold || 0.5) * 0.08;

    // Turntable base rings & gentle cosmic dust drift
    if (this.baseRingGroup) {
      this.baseRingGroup.visible = isFull || isTorso;
      this.baseRingGroup.rotation.y = nowSec * 0.06;
    }
    if (this.dustPoints) {
      this.dustPoints.rotation.y = nowSec * 0.02;
    }

    // 5. Lush Luminous Airflow & Resonance Particles (Larynx -> Pharynx -> Oral Vault -> Out Past Lips!)
    const posAttr = this.airPoints.geometry.attributes.position;
    const speedDir = st.voiced ? (0.58 + (st.amp || 0.6) * 0.72) : (st.inhaling ? -0.58 : 0.14);
    const larY = 0.28 + (st.larynxHeight || 0) * 0.075;
    for (let i = 0; i < this.airSeeds.length; i++) {
      const pt = this.airSeeds[i];
      pt.u = (pt.u + dt * pt.speed * speedDir + 10) % 1;
      const u = pt.u;
      let x = pt.jx * 0.7;
      let y, z;
      if (isTract) {
        // Dedicated high-visibility vocal tract stream curving over tongue & exiting right past lips!
        if (u < 0.35) {
          const k = u / 0.35;
          y = lerp(larY - 0.14, 0.44, k);
          z = lerp(0.01, -0.02, k) + pt.jy * 0.4;
        } else if (u < 0.65) {
          const k = (u - 0.35) / 0.30;
          y = lerp(0.44, 0.47 + (st.softPalate || 0.5) * 0.03, Math.sin(k * Math.PI)) - k * 0.04;
          z = lerp(-0.02, 0.22, k);
        } else {
          const k = (u - 0.65) / 0.35;
          y = 0.42 + pt.jy * (0.8 + k * 2.1);
          z = lerp(0.22, 0.58, k);
          x *= (0.8 + k * 2.2);
        }
      } else {
        // Full torso -> trachea -> larynx -> oral projection stream
        if (u < 0.42) {
          const k = u / 0.42;
          y = lerp(-0.52, larY, k);
          z = lerp(-0.02, 0.01, k) + pt.jy * (1.2 - k * 0.6);
          x *= (1.8 - k);
        } else if (u < 0.74) {
          const k = (u - 0.42) / 0.32;
          y = lerp(larY, 0.46, k);
          z = lerp(0.01, 0.06, k) + pt.jy * 0.5;
        } else {
          const k = (u - 0.74) / 0.26;
          y = lerp(0.46, 0.42, k) + pt.jy * (0.6 + k * 1.4);
          z = lerp(0.06, 0.38, k);
          x *= (0.7 + k * 1.4);
        }
      }
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
    this.airMat.opacity = (st.voiced || st.inhaling) ? (isTract ? 0.92 : 0.78) : 0.25;
  }

  _computePhaseStatus(st) {
    if (st.inhaling) return 'inhale';
    if (!st.voiced) return 'idle';
    if ((st.ct || 0) >= 0.64) return 'high';
    if ((st.lowerAbs || 0) >= 0.72) return 'release';
    return 'sustain';
  }

  _renderCalloutOverlay(st, themeObj, W, H) {
    const ctx = this.overlayCtx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.overlayCanvas.width !== W * dpr || this.overlayCanvas.height !== H * dpr) {
      this.overlayCanvas.width = W * dpr;
      this.overlayCanvas.height = H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!this.ready) return;

    const projectWorld = (wx, wy, wz) => {
      const v = new THREE.Vector3(wx, wy, wz);
      v.project(this.camera);
      return { sx: (v.x * 0.5 + 0.5) * W, sy: (-v.y * 0.5 + 0.5) * H, visible: v.z < 1.0 };
    };

    const phase = this._computePhaseStatus(st);
    const isPro = this.experienceMode === 'pro';
    const isLight = themeObj.isLight;

    // Glowing cyan lateral expansion arrows right on the lower ribs (overall & torso views!)
    if ((this.view === 'full' || this.view === 'torso') && (st.ribExpansion || 0) > 0.35) {
      const pL = projectWorld(0.32, -0.34, 0.06);
      const pR = projectWorld(-0.32, -0.34, 0.06);
      const drawExpandArrow = (x, y, dir) => {
        const len = 26 + (st.ribExpansion || 0.5) * 14;
        ctx.save();
        ctx.strokeStyle = isLight ? '#0284c7' : '#38bdf8';
        ctx.fillStyle = isLight ? '#0284c7' : '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = isLight ? 0 : 10;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dir * len, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + dir * len, y);
        ctx.lineTo(x + dir * (len - 8), y - 5);
        ctx.lineTo(x + dir * (len - 8), y + 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      if (pL.visible) drawExpandArrow(pL.sx, pL.sy, 1);
      if (pR.visible) drawExpandArrow(pR.sx, pR.sy, -1);
    }

    // Dynamic 2-line phase-synced callout descriptors (Organ Title + Live Colored Action Verb!)
    const larY = 0.28 + (st.larynxHeight || 0) * 0.075;
    const ribVerb = phase === 'inhale' ? '向外展开' : (phase === 'high' ? '腰侧稳撑' : (st.voiced ? '缓慢靠拢' : '向外展开'));
    const diagVerb = phase === 'inhale' ? '下降吸气' : (phase === 'high' ? '深稳对抗' : (st.voiced ? '弹性托气' : '下降吸气'));
    const vfVerb = st.larynxHeight > 0.35 ? '⚠ 喉位偏高' : (phase === 'high' ? '拉长轻挂' : (st.voiced ? '轻柔振动' : '自然打开'));
    const velumVerb = phase === 'high' ? '微笑抬起' : (st.voiced ? '灵活调节' : '自然放松');
    const neckVerb = (st.shoulderLift > 0.32 || st.neckTension > 0.32) ? '⚠ 肩颈发紧' : '保持放松';
    const ctVerb = phase === 'high' ? '前倾拉长' : (st.voiced ? '协调张力' : '放松待命');

    const defs = [
      // Full & Torso callouts (exact clean 5-point layout like museum holographic studio!)
      { id: 'closure',        title: isPro ? '声带 (TA/闭合)' : '声带',   verb: vfVerb,    color: st.larynxHeight > 0.35 ? '#ef4444' : '#fb923c', side: 'left',  pos: [0.00, larY, 0.06],   views: ['full'] },
      { id: 'soft_palate',    title: isPro ? '软腭与悬雍垂' : '软腭',     verb: velumVerb, color: '#a78bfa', side: 'right', pos: [0.02, 0.50, 0.12],   views: ['full'] },
      { id: 'neck_shoulders', title: isPro ? '斜方肌 / SCM' : '肩颈',     verb: neckVerb,  color: (st.shoulderLift > 0.32 || st.neckTension > 0.32) ? '#ef4444' : '#34d399', side: 'right', pos: [0.24, 0.09, 0.04], views: ['full', 'torso'] },
      { id: 'ribs',           title: isPro ? '下肋扩张 (12对)' : '下肋',  verb: ribVerb,   color: '#38bdf8', side: 'left',  pos: [-0.24, -0.34, 0.08], views: ['full', 'torso'] },
      { id: 'diaphragm',      title: isPro ? '双穹顶膈肌' : '膈肌',       verb: diagVerb,  color: '#2dd4bf', side: 'right', pos: [0.16, -0.46, 0.10],  views: ['full', 'torso'] },

      // Larynx closeup callouts
      { id: 'closure', title: isPro ? '双侧声带 (TA)' : '声带', verb: vfVerb, color: '#fb923c', side: 'left', pos: [-0.02, larY + 0.03, 0.02], views: ['larynx'] },
      { id: 'ct_ta',   title: isPro ? '环甲肌 (CT)' : '高音拉伸肌', verb: ctVerb, color: '#a78bfa', side: 'right', pos: [0.05, larY - 0.01, 0.05], views: ['larynx'] },
      { id: 'larynx',  title: isPro ? '甲状软骨喉位' : '喉结位置', verb: st.larynxHeight > 0.35 ? '⚠ 偏高紧绷' : '稳居中低位', color: st.larynxHeight > 0.35 ? '#ef4444' : '#38bdf8', side: 'left', pos: [-0.04, larY - 0.04, 0.06], views: ['larynx'] },

      // Vocal tract sagittal cutaway callouts (exact clean 4-point layout!)
      { id: 'soft_palate', title: '软腭', verb: velumVerb, color: '#a78bfa', side: 'left',  pos: [0.00, 0.51, -0.02], views: ['tract'] },
      { id: 'larynx',      title: '咽腔', verb: st.larynxHeight > 0.35 ? '⚠ 通道收窄' : '保持通畅', color: '#38bdf8', side: 'left',  pos: [0.00, 0.35, -0.03], views: ['tract'] },
      { id: 'tongue_jaw',  title: '舌体', verb: st.tongueRetraction > 0.34 ? '⚠ 舌根后缩' : '舌体放松', color: st.tongueRetraction > 0.34 ? '#ef4444' : '#fb923c', side: 'right', pos: [0.00, 0.43, 0.13], views: ['tract'] },
      { id: 'diaphragm',   title: '下颌', verb: (st.jawDrop || 0.3) > 0.45 ? '自然下落' : '微张放松', color: '#34d399', side: 'right', pos: [0.00, 0.34, 0.12], views: ['tract'] }
    ];

    this.screenHotspots = [];
    const active = [];
    for (const d of defs) {
      if (!d.views.includes(this.view)) continue;
      const p = projectWorld(...d.pos);
      if (!p.visible) continue;
      const item = { ...d, sx: p.sx, sy: p.sy };
      this.screenHotspots.push(item);
      active.push(item);
    }

    // Vertical collision avoidance
    const layoutSide = (items) => {
      items.sort((a, b) => a.sy - b.sy);
      const minY = 74;
      const maxY = H - 64;
      const minGap = 48;
      items.forEach((it, idx) => {
        it.ly = clamp(it.sy, minY, maxY);
        if (idx > 0 && it.ly - items[idx - 1].ly < minGap) {
          it.ly = Math.min(maxY, items[idx - 1].ly + minGap);
        }
      });
      for (let i = items.length - 2; i >= 0; i--) {
        if (items[i + 1].ly - items[i].ly < minGap) {
          items[i].ly = Math.max(minY, items[i + 1].ly - minGap);
        }
      }
    };
    layoutSide(active.filter(h => h.side === 'left'));
    layoutSide(active.filter(h => h.side === 'right'));

    for (const h of active) {
      const isHover = this.hoveredHotspot === h.id;

      // Glowing concentric anchor ring on the 3D organ
      ctx.save();
      ctx.beginPath();
      ctx.arc(h.sx, h.sy, isHover ? 11.5 : 9.0, 0, Math.PI * 2);
      ctx.fillStyle = `${h.color}28`;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = `${h.color}aa`;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(h.sx, h.sy, isHover ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = h.color;
      ctx.fill();
      ctx.restore();

      if (this.showLabels || isHover) {
        const edgePad = Math.max(24, W * 0.055);
        const lx = h.side === 'left' ? edgePad : (W - edgePad);
        const lineEnd = h.side === 'left' ? (lx + 68) : (lx - 68);
        const elbowX = h.side === 'left' ? Math.min(h.sx - 18, lineEnd + 28) : Math.max(h.sx + 18, lineEnd - 28);

        // Crisp thin leader line
        ctx.save();
        ctx.strokeStyle = `${h.color}78`;
        ctx.lineWidth = isHover ? 1.7 : 1.1;
        ctx.beginPath();
        ctx.moveTo(h.sx, h.sy);
        ctx.lineTo(elbowX, h.ly);
        ctx.lineTo(lineEnd, h.ly);
        ctx.stroke();

        // Borderless 2-line museum typography!
        ctx.textAlign = h.side === 'left' ? 'left' : 'right';
        ctx.font = '700 13.5px system-ui, -apple-system, "PingFang SC", sans-serif';
        ctx.fillStyle = isLight ? '#0f172a' : '#f1f5f9';
        ctx.fillText(h.title, lx, h.ly - 5);

        ctx.font = '600 12px system-ui, -apple-system, "PingFang SC", sans-serif';
        ctx.fillStyle = h.color;
        ctx.fillText(h.verb, lx, h.ly + 13);
        ctx.restore();

        // Generous clickable hitbox over the 2-line label
        const boxW = 92;
        h.box = {
          x: h.side === 'left' ? lx - 4 : lx - boxW + 4,
          y: h.ly - 22,
          w: boxW,
          h: 40
        };
      }
    }
  }

  render(st, dt, nowSec, themeObj) {
    const parent = this.webglCanvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;

    const W = Math.max(260, Math.floor(rect.width));
    const H = Math.max(220, Math.floor(rect.height));

    if (this._lastW !== W || this._lastH !== H) {
      this._lastW = W;
      this._lastH = H;
      this.camera.aspect = W / H;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(W, H, false);
    }

    if (this.camTransitioning) {
      this.camera.position.lerp(this.camTargetPos, 0.12);
      this.controls.target.lerp(this.camTargetLook, 0.12);
      if (this.camera.position.distanceTo(this.camTargetPos) < 0.006 &&
          this.controls.target.distanceTo(this.camTargetLook) < 0.006) {
        this.camTransitioning = false;
      }
    }
    this.controls.update();

    this._updateAnatomyFromState(st, dt, nowSec);
    this.renderer.render(this.scene, this.camera);
    this._renderCalloutOverlay(st, themeObj, W, H);
  }
}

window.VocalGLTFStudio = VocalGLTFStudio;
