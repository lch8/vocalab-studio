import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-9, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Organ mesh name -> drill ID mapping for direct 3D raycasting
const MESH_TO_DRILL = {
  Diaphragm_Mesh: 'diaphragm',
  Lungs_Mesh: 'ribs',
  Bronchi_Tree: 'ribs',
  Ribcage_Mesh: 'ribs',
  Sternum_Clavicles: 'ribs',
  TransversusAbs_Mesh: 'diaphragm',
  PelvicFloor_Mesh: 'diaphragm',
  SCM_Left: 'neck_shoulders',
  SCM_Right: 'neck_shoulders',
  Trapezius_Left: 'neck_shoulders',
  Trapezius_Right: 'neck_shoulders',
  Thyroid_Cartilage: 'larynx',
  Cricoid_Cartilage: 'larynx',
  Hyoid_Bone: 'larynx',
  Trachea_Rings: 'larynx',
  CT_Muscle_Left: 'ct_ta',
  CT_Muscle_Right: 'ct_ta',
  VocalFold_Left: 'closure',
  VocalFold_Right: 'closure',
  Arytenoid_Left: 'closure',
  Arytenoid_Right: 'closure',
  SoftPalate_Velum: 'soft_palate',
  HardPalate_Arch: 'soft_palate',
  Tongue_Muscle: 'tongue_jaw',
  Mandible_Jaw: 'tongue_jaw',
  Lips_Mesh: 'tongue_jaw',
  Epiglottis_Leaf: 'larynx'
};

// Camera flight presets (glTF Y-up: +Y head, +Z front face, -Z back spine)
const VIEW_CAM = {
  full:   { pos: [0.76, 0.34, 3.92], target: [0.00, 0.25, 0.00] },
  torso:  { pos: [0.64, -0.06, 1.92], target: [0.00, -0.24, 0.02] },
  larynx: { pos: [-0.26, 0.68, 0.48], target: [0.00, 0.62, 0.05] },
  tract:  { pos: [-1.18, 1.12, 0.16], target: [0.00, 1.06, 0.05] }
};

function createFresnelXRayMaterial(isLight = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRimColor:     { value: new THREE.Color(isLight ? 0x0284c7 : 0x38bdf8) },
      uAlertColor:   { value: new THREE.Color(0xef4444) },
      uFillColor:    { value: new THREE.Color(isLight ? 0x64748b : 0x1e3a5f) },
      uRimOpacity:   { value: isLight ? 0.44 : 0.72 },
      uFillOpacity:  { value: isLight ? 0.035 : 0.045 },
      uPower:        { value: isLight ? 2.05 : 2.25 },
      uOpacityScale: { value: 1.0 },
      uAlertMix:     { value: 0.0 }
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vWorldY;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldY = worldPos.y;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uRimColor;
      uniform vec3 uAlertColor;
      uniform vec3 uFillColor;
      uniform float uRimOpacity;
      uniform float uFillOpacity;
      uniform float uPower;
      uniform float uOpacityScale;
      uniform float uAlertMix;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vWorldY;
      void main() {
        float ndotv = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), uPower);
        float upperZone = smoothstep(0.15, 0.85, vWorldY);
        vec3 rim = mix(uRimColor, uAlertColor, clamp(uAlertMix * upperZone, 0.0, 0.82));
        vec3 col = mix(uFillColor, rim, clamp(fresnel * 1.15, 0.0, 1.0));
        float alpha = clamp((uFillOpacity + fresnel * uRimOpacity) * uOpacityScale, 0.0, 0.90);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

function decodeBase64ToArrayBuffer(b64) {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function setMorph(mesh, keyName, value) {
  if (!mesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
  const idx = mesh.morphTargetDictionary[keyName];
  if (idx !== undefined) {
    mesh.morphTargetInfluences[idx] = clamp(value, 0, 1);
  }
}

export class VocalGLTFStudio {
  constructor({ webglCanvas, overlayCanvas, glbBase64 = null, glbUrl = null, onSelectOrgan, onReady }) {
    this.webglCanvas = webglCanvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');
    this.onSelectOrgan = onSelectOrgan || (() => {});
    this.onReady = onReady || (() => {});

    this.view = 'full';
    this.experienceMode = 'beginner'; // Default beginner (zero English acronyms)
    this.spotlightFocus = null;       // { green: [], red: [] }
    this.lastDirectorCutMs = 0;
    this.showLabels = true;
    this.showShell = true;
    this.isLight = false;
    this.hoveredHotspot = null;
    this.screenHotspots = [];
    this.ready = false;
    this.error = null;
    this.xrayMaterials = [];

    // Camera animation interpolation state
    this.camTransitioning = false;
    this.camTargetPos = new THREE.Vector3(...VIEW_CAM.full.pos);
    this.camTargetLook = new THREE.Vector3(...VIEW_CAM.full.target);

    // References to named Blender nodes/meshes
    this.nodes = {};
    this.basePos = {};
    this.raycastMeshes = [];

    this._initRenderer();
    this._initLighting();
    this._initBaseRings();
    this._initAirflowParticles();
    this._initForceArrows();
    this._bindInteractions();
    this._loadGLB({ glbBase64, glbUrl });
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
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();

    // Procedural Studio Environment Map for crisp glass/cartilage PBR speculars
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.65;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(38, 1.4, 0.04, 30);
    this.camera.position.set(...VIEW_CAM.full.pos);

    this.controls = new OrbitControls(this.camera, this.webglCanvas);
    this.controls.target.set(...VIEW_CAM.full.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.24;
    this.controls.maxDistance = 4.8;
    this.controls.maxPolarAngle = Math.PI * 0.92;
    this.controls.addEventListener('start', () => {
      this.camTransitioning = false;
    });

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
  }

  _initLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 0.95);
    this.scene.add(this.hemiLight);

    // Key light (warm studio softbox front-right)
    this.keyLight = new THREE.DirectionalLight(0xfff8ee, 1.55);
    this.keyLight.position.set(2.4, 3.2, 2.8);
    this.scene.add(this.keyLight);

    // Rim light (cool clinical cyan back-left edge separation)
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.25);
    this.rimLight.position.set(-2.6, 1.8, -2.4);
    this.scene.add(this.rimLight);

    // Subtle ventral fill for larynx & vocal tract interior clarity
    this.fillLight = new THREE.PointLight(0xe0f2fe, 0.75, 4.5);
    this.fillLight.position.set(-0.5, 0.95, 1.25);
    this.scene.add(this.fillLight);
  }

  _initBaseRings() {
    this.baseRingGroup = new THREE.Group();
    this.baseRingGroup.position.set(0, -0.975, 0);

    const makeRing = (innerR, outerR, opacity) => {
      const geo = new THREE.RingGeometry(innerR, outerR, 72);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      this.baseRingGroup.add(mesh);
      return mesh;
    };

    this.baseRings = [
      makeRing(0.42, 0.435, 0.34),
      makeRing(0.64, 0.652, 0.20),
      makeRing(0.84, 0.848, 0.10)
    ];

    // Subtle soft disc glow at base center
    const discGeo = new THREE.CircleGeometry(0.42, 48);
    discGeo.rotateX(-Math.PI / 2);
    this.baseDiscMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.baseRingGroup.add(new THREE.Mesh(discGeo, this.baseDiscMat));
    this.scene.add(this.baseRingGroup);
  }

  _initAirflowParticles() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    this.airSeeds = Array.from({ length: count }, (_, i) => ({
      u: i / count,
      jx: (Math.random() - 0.5) * 0.09,
      jz: (Math.random() - 0.5) * 0.09,
      speed: 0.34 + Math.random() * 0.22
    }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.airMat = new THREE.PointsMaterial({
      color: 0x0ea5e9,
      size: 0.026,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.airPoints = new THREE.Points(geo, this.airMat);
    this.airPoints.renderOrder = 12;
    this.scene.add(this.airPoints);
  }

  _initForceArrows() {
    this.arrowGroup = new THREE.Group();
    this.scene.add(this.arrowGroup);

    const makeArrow = (dir, origin, length, color) => {
      const a = new THREE.ArrowHelper(
        new THREE.Vector3(...dir).normalize(),
        new THREE.Vector3(...origin),
        length,
        color,
        length * 0.34,
        length * 0.22
      );
      this.arrowGroup.add(a);
      return a;
    };

    // Diaphragm downward eccentric resistance + bilateral lower-rib lateral expansion
    this.arrows = {
      diagDown: makeArrow([0, -1, 0], [0, -0.36, 0.14], 0.22, 0x10b981),
      ribLeft:  makeArrow([1, 0.15, 0], [0.36, -0.26, 0.05], 0.20, 0x10b981),
      ribRight: makeArrow([-1, 0.15, 0], [-0.36, -0.26, 0.05], 0.20, 0x10b981),
      ctTilt:   makeArrow([0, -0.25, 1], [0, 0.65, 0.17], 0.12, 0x0ea5e9),
      velumUp:  makeArrow([0, 1, -0.2], [0, 1.06, -0.02], 0.12, 0x10b981),
      larynxUp: makeArrow([0, 1, 0], [0.16, 0.60, 0.08], 0.18, 0xef4444),
      shrugL:   makeArrow([0, 1, 0], [0.54, 0.38, 0.02], 0.18, 0xef4444),
      shrugR:   makeArrow([0, 1, 0], [-0.54, 0.38, 0.02], 0.18, 0xef4444)
    };
  }

  _loadGLB({ glbBase64, glbUrl }) {
    const loader = new GLTFLoader();
    const onLoaded = (gltf) => {
        this.modelRoot = gltf.scene;
        this.scene.add(this.modelRoot);

        // Index every named object and refine PBR + Fresnel X-Ray materials
        this.modelRoot.traverse((obj) => {
          if (obj.name) {
            this.nodes[obj.name] = obj;
            this.basePos[obj.name] = obj.position.clone();
          }
          if (obj.isMesh) {
            // Clone material per mesh so independent color/opacity/emissive animations never bleed across organs!
            if (obj.material) {
              obj.material = obj.material.clone();
            }
            const name = obj.name;
            const mat = obj.material;

            // Luminous Fresnel X-Ray outer silhouette shell!
            if (name === 'BodyShell_Glass' || name === 'HeadShell_Left' || name === 'HeadShell_RightCutaway') {
              const xMat = createFresnelXRayMaterial(this.isLight);
              obj.material = xMat;
              obj.renderOrder = 2;
              this.xrayMaterials.push(xMat);
            } else if (name === 'Thyroid_Cartilage') {
              mat.transparent = true;
              mat.opacity = 0.50;
              mat.depthWrite = false;
              mat.side = THREE.DoubleSide;
              obj.renderOrder = 6;
            } else if (name === 'Lungs_Mesh' || name === 'TransversusAbs_Mesh' || name === 'Pharynx_Airway') {
              mat.transparent = true;
              mat.depthWrite = false;
              mat.side = THREE.DoubleSide;
              obj.renderOrder = 3;
            } else if (name === 'Bronchi_Tree') {
              mat.transparent = true;
              mat.opacity = 0.86;
              mat.depthWrite = false;
              obj.renderOrder = 4;
            } else if (name === 'Lips_Mesh') {
              mat.transparent = true;
              mat.opacity = 0.86;
              mat.roughness = 0.34;
              obj.renderOrder = 8;
            } else if (name.startsWith('Resonance_')) {
              mat.transparent = true;
              mat.opacity = 0.0;
              mat.depthWrite = false;
              mat.blending = THREE.AdditiveBlending;
              obj.renderOrder = 10;
            } else if (name === 'HardPalate_Arch' || name === 'Epiglottis_Leaf' || name === 'PelvicFloor_Mesh') {
              mat.side = THREE.DoubleSide;
            } else if (name === 'VocalFold_Left' || name === 'VocalFold_Right') {
              mat.roughness = 0.26;
              obj.renderOrder = 7;
            }

            if (MESH_TO_DRILL[name]) {
              this.raycastMeshes.push(obj);
            }
          }
        });

        this.ready = true;
        this.onReady({
          meshCount: Object.values(this.nodes).filter(n => n.isMesh).length,
          morphCount: Object.values(this.nodes).reduce((acc, n) => acc + (n.morphTargetInfluences ? n.morphTargetInfluences.length : 0), 0)
        });
    };
    const onErr = (err) => {
      this.error = err;
      console.error('GLB load/parse failed:', err);
    };
    if (glbUrl) {
      loader.load(glbUrl, onLoaded, undefined, onErr);
    } else if (glbBase64) {
      const buf = decodeBase64ToArrayBuffer(glbBase64);
      loader.parse(buf, '', onLoaded, onErr);
    }
  }

  _bindInteractions() {
    let downX = 0, downY = 0;

    const getCanvasXY = (e) => {
      const rect = this.webglCanvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width, h: rect.height };
    };

    const hitCallout = (mx, my) => {
      for (const h of this.screenHotspots) {
        if (Math.hypot(mx - h.sx, my - h.sy) < 18) return h.id;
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
        if (hit.object.visible && (!hit.object.material || hit.object.material.opacity > 0.12)) {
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
    if (!force && now - this.lastDirectorCutMs < 1800) return; // >= 1.8s anti-motion-sickness cooldown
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
    this.setView(this.view);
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
    if (this.hemiLight) {
      this.hemiLight.intensity = this.isLight ? 1.18 : 0.92;
    }
    for (const xm of this.xrayMaterials) {
      xm.uniforms.uRimColor.value.setHex(this.isLight ? 0x0284c7 : 0x38bdf8);
      xm.uniforms.uFillColor.value.setHex(this.isLight ? 0x64748b : 0x1e3a5f);
      xm.uniforms.uRimOpacity.value = this.isLight ? 0.44 : 0.72;
      xm.uniforms.uFillOpacity.value = this.isLight ? 0.035 : 0.045;
      xm.uniforms.uPower.value = this.isLight ? 2.05 : 2.25;
    }
    if (this.baseRings) {
      const col = this.isLight ? 0x0284c7 : 0x38bdf8;
      this.baseRings.forEach((r, i) => {
        r.material.color.setHex(col);
        r.material.opacity = this.isLight ? [0.22, 0.13, 0.07][i] : [0.34, 0.20, 0.10][i];
      });
    }
    if (this.baseDiscMat) {
      this.baseDiscMat.color.setHex(this.isLight ? 0x0284c7 : 0x0ea5e9);
      this.baseDiscMat.opacity = this.isLight ? 0.04 : 0.065;
    }
  }

  _updateAnatomyFromState(st, dt, nowSec) {
    if (!this.ready) return;
    const n = this.nodes;

    // 1. Cutaway visibility & Fresnel X-Ray glass shell opacity by active view
    const isLarynxView = this.view === 'larynx';
    const isTractView = this.view === 'tract';
    const isTorsoView = this.view === 'torso';

    const tensionAlert = clamp(
      Math.max(
        smoothstep(0.28, 0.78, st.neckTension || 0),
        smoothstep(0.30, 0.78, st.shoulderLift || 0),
        smoothstep(0.36, 0.85, st.larynxHeight || 0)
      ),
      0,
      1
    );

    const updateXRayNode = (mesh, targetScale) => {
      if (!mesh || !mesh.material || !mesh.material.uniforms) return;
      const u = mesh.material.uniforms;
      u.uOpacityScale.value = lerp(u.uOpacityScale.value, targetScale, 0.14);
      u.uAlertMix.value = lerp(u.uAlertMix.value, tensionAlert, 0.12);
      mesh.visible = u.uOpacityScale.value > 0.02;
    };

    updateXRayNode(n.BodyShell_Glass, !this.showShell ? 0.0 : (isLarynxView ? 0.10 : (isTractView ? 0.30 : 1.0)));
    updateXRayNode(n.HeadShell_Left, !this.showShell ? 0.0 : (isLarynxView ? 0.12 : (isTorsoView ? 0.35 : 1.0)));
    updateXRayNode(n.HeadShell_RightCutaway, (!this.showShell || isTractView || isLarynxView) ? 0.0 : (isTorsoView ? 0.35 : 1.0));

    if (this.baseRingGroup) {
      this.baseRingGroup.visible = !isLarynxView && !isTractView;
      this.baseRingGroup.rotation.y = nowSec * 0.08;
    }

    // Fade outer neck/sternum slightly in macro larynx view so cartilages & vocal folds are 100% unobstructed
    const neckFade = isLarynxView ? 0.18 : 1.0;
    for (const k of ['SCM_Left', 'SCM_Right', 'Trapezius_Left', 'Trapezius_Right']) {
      if (n[k]) {
        n[k].material.transparent = neckFade < 0.99 || k.startsWith('Trap');
        const baseOp = k.startsWith('Trap') ? 0.72 : 0.96;
        n[k].material.opacity = lerp(n[k].material.opacity, baseOp * neckFade, 0.14);
      }
    }
    if (n.Sternum_Clavicles) {
      n.Sternum_Clavicles.visible = !isLarynxView;
    }

    // 2. Drive real Blender glTF Shape Keys (20 Morph Targets across 13 meshes!)
    setMorph(n.Ribcage_Mesh, 'RibExpand', st.ribExpansion);
    setMorph(n.Lungs_Mesh, 'LungInflate', st.ribExpansion);
    setMorph(n.Bronchi_Tree, 'LungInflate', st.ribExpansion);
    setMorph(n.Diaphragm_Mesh, 'DiaphragmDescend', st.diaphragmHold);
    setMorph(n.TransversusAbs_Mesh, 'AbsEngage', st.lowerAbs);
    setMorph(n.PelvicFloor_Mesh, 'PelvicLift', st.lowerAbs);
    setMorph(n.Trapezius_Left, 'ShoulderShrug', st.shoulderLift);
    setMorph(n.Trapezius_Right, 'ShoulderShrug', st.shoulderLift);
    setMorph(n.SoftPalate_Velum, 'VelumLift', st.softPalate);
    setMorph(n.Tongue_Muscle, 'TongueRetract', st.tongueRetraction);
    setMorph(n.Tongue_Muscle, 'TongueArch', (1 - st.tongueRetraction) * (st.voiced ? 0.55 : 0.2));

    // Lips morphs: jaw-coupled vertical opening, rounded vowel modification, and horizontal strain spread!
    const lipOpen = clamp(st.jawDrop ?? 0.35, 0, 1);
    const lipRound = clamp(st.lipRound ?? (st.voiced ? clamp((st.ct - 0.35) * 1.1, 0, 0.75) : 0.08), 0, 1);
    const lipSpread = clamp(st.lipSpread ?? (st.neckTension > 0.45 ? (st.neckTension - 0.35) * 1.15 : 0), 0, 1);
    setMorph(n.Lips_Mesh, 'Lip_Open', lipOpen);
    setMorph(n.Lips_Mesh, 'Lip_Round', lipRound);
    setMorph(n.Lips_Mesh, 'Lip_Spread', lipSpread);

    // Vocal fold morphs: CT stretch, TA chest thicken, breathy posterior opening!
    const vfOpen = clamp((0.40 - st.closure) / 0.30, 0, 1);
    const vib = st.voiced ? Math.sin(nowSec * 52) * 0.04 * st.amp : 0;
    for (const vfName of ['VocalFold_Left', 'VocalFold_Right']) {
      const vf = n[vfName];
      setMorph(vf, 'VF_Stretch', st.ct);
      setMorph(vf, 'VF_Thicken', st.ta);
      setMorph(vf, 'VF_Open', clamp(vfOpen + Math.abs(vib), 0, 1));
    }

    // 3. Drive Anatomical Joint Pivots & Translations
    if (n.Larynx_Root && this.basePos.Larynx_Root) {
      n.Larynx_Root.position.y = this.basePos.Larynx_Root.y + st.larynxHeight * 0.092;
    }
    if (n.Thyroid_Pivot) {
      // Positive X rotation tilts thyroid cartilage shield forward & down (real CT biomechanics!)
      n.Thyroid_Pivot.rotation.x = st.ct * 0.25;
    }
    if (n.Arytenoid_Left && n.Arytenoid_Right && this.basePos.Arytenoid_Left) {
      const spread = vfOpen * 0.022;
      n.Arytenoid_Left.position.x = this.basePos.Arytenoid_Left.x + spread;
      n.Arytenoid_Right.position.x = this.basePos.Arytenoid_Right.x - spread;
    }
    if (n.Head_Root && this.basePos.Head_Root) {
      // Negative X rotation pitches nose & chin UP; +Z juts head slightly forward
      n.Head_Root.rotation.x = -st.chinLift * 0.24;
      n.Head_Root.position.z = this.basePos.Head_Root.z + st.chinLift * 0.065;
    }
    if (n.Mandible_Pivot) {
      // Positive X rotation hinges lower jawbone cleanly downward around TMJ!
      n.Mandible_Pivot.rotation.x = st.jawDrop * 0.30;
    }

    // 4. Dynamic PBR Color & Emissive Feedback (Green=healthy engagement, Cyan=CT/airflow, Red=anti-tension warning!)
    const colNeutral = new THREE.Color(0x7c8ea2);
    const colGreen = new THREE.Color(0x10b981);
    const colCyan = new THREE.Color(0x22d3ee);
    const colAmber = new THREE.Color(0xf59e0b);
    const colRed = new THREE.Color(0xef4444);
    const colBone = new THREE.Color(0xd7d2c8);
    const colTongueBase = new THREE.Color(0xd1787c);
    const colLipsBase = new THREE.Color(0xd6707a);
    const pulse = 0.78 + 0.22 * Math.sin(nowSec * 11);

    // Diaphragm & Ribs & Lungs & Bronchi & Abs
    if (n.Diaphragm_Mesh) {
      const m = n.Diaphragm_Mesh.material;
      const collapsed = st.voiced && st.diaphragmHold < 0.28;
      m.color.copy(collapsed ? colAmber : colNeutral).lerp(collapsed ? colRed : colGreen, collapsed ? 0.5 : st.diaphragmHold);
      m.emissive.copy(collapsed ? colAmber : colGreen);
      m.emissiveIntensity = collapsed ? 0.28 * pulse : (0.16 + st.diaphragmHold * 0.62);
    }
    if (n.Ribcage_Mesh) {
      const m = n.Ribcage_Mesh.material;
      m.color.copy(colBone).lerp(colGreen, st.ribExpansion * 0.42);
      m.emissive.copy(colGreen);
      m.emissiveIntensity = st.ribExpansion * 0.26;
    }
    if (n.Lungs_Mesh) {
      n.Lungs_Mesh.material.opacity = 0.13 + st.ribExpansion * 0.17;
    }
    if (n.Bronchi_Tree) {
      const m = n.Bronchi_Tree.material;
      m.emissive.copy(colCyan);
      m.emissiveIntensity = 0.22 + st.ribExpansion * 0.58 + (st.inhaling ? 0.25 : 0);
      m.opacity = isLarynxView ? 0.20 : 0.88;
    }
    if (n.TransversusAbs_Mesh) {
      const m = n.TransversusAbs_Mesh.material;
      m.opacity = 0.16 + st.lowerAbs * 0.36;
      m.emissive.copy(colGreen);
      m.emissiveIntensity = st.lowerAbs * 0.48;
    }

    // Anti-tension Red Zones: SCM Neck & Trapezius Shoulders
    const neckRed = smoothstep(0.24, 0.75, st.neckTension);
    for (const k of ['SCM_Left', 'SCM_Right']) {
      if (n[k]) {
        const m = n[k].material;
        m.color.copy(colNeutral).lerp(colRed, neckRed);
        m.emissive.copy(colRed);
        m.emissiveIntensity = neckRed * 0.95 * pulse;
      }
    }
    const shRed = smoothstep(0.26, 0.78, st.shoulderLift);
    for (const k of ['Trapezius_Left', 'Trapezius_Right']) {
      if (n[k]) {
        const m = n[k].material;
        m.color.copy(colNeutral).lerp(colRed, shRed);
        m.emissive.copy(colRed);
        m.emissiveIntensity = shRed * 0.90 * pulse;
      }
    }

    // Larynx Thyroid, CT Muscles & Vocal Folds
    if (n.Thyroid_Cartilage) {
      const larRed = smoothstep(0.32, 0.85, st.larynxHeight);
      const m = n.Thyroid_Cartilage.material;
      m.color.copy(colCyan).lerp(colRed, larRed);
      m.emissive.copy(larRed > 0.2 ? colRed : colCyan);
      m.emissiveIntensity = larRed > 0.2 ? larRed * 0.78 * pulse : 0.16;
    }
    for (const k of ['CT_Muscle_Left', 'CT_Muscle_Right']) {
      if (n[k]) {
        const m = n[k].material;
        m.color.copy(colNeutral).lerp(colCyan, st.ct);
        m.emissive.copy(colCyan);
        m.emissiveIntensity = 0.12 + st.ct * 0.76;
      }
    }
    const vfColor = st.closure > 0.76 ? colRed : (st.closure < 0.30 ? colAmber : colGreen);
    for (const k of ['VocalFold_Left', 'VocalFold_Right']) {
      if (n[k]) {
        const m = n[k].material;
        m.emissive.copy(vfColor);
        m.emissiveIntensity = st.voiced ? (0.38 + st.amp * 0.58) : 0.14;
      }
    }

    // Soft Palate, Tongue & Lips
    if (n.SoftPalate_Velum) {
      const m = n.SoftPalate_Velum.material;
      m.color.copy(colAmber).lerp(colGreen, st.softPalate);
      m.emissive.copy(colGreen);
      m.emissiveIntensity = st.softPalate * 0.46;
    }
    if (n.Tongue_Muscle) {
      const retRed = smoothstep(0.25, 0.72, st.tongueRetraction);
      const m = n.Tongue_Muscle.material;
      m.color.copy(colTongueBase).lerp(colRed, retRed * 0.75);
      m.emissive.copy(colRed);
      m.emissiveIntensity = retRed * 0.68 * pulse;
    }
    if (n.Lips_Mesh) {
      const spreadWarn = smoothstep(0.28, 0.80, lipSpread);
      const m = n.Lips_Mesh.material;
      m.color.copy(colLipsBase).lerp(colAmber, spreadWarn * 0.5).lerp(colRed, spreadWarn * 0.5);
      m.emissive.copy(spreadWarn > 0.2 ? colRed : (lipRound > 0.4 ? colGreen : colLipsBase));
      m.emissiveIntensity = spreadWarn > 0.2 ? spreadWarn * 0.65 * pulse : (lipRound > 0.4 ? 0.24 : 0.10);
      m.opacity = isLarynxView ? 0.15 : 0.88;
    }

    // Resonance Glow Orbs (Chest, Mask, Head)
    if (n.Resonance_Chest) {
      const cVal = st.voiced ? clamp(st.ta * st.amp * 0.24, 0, 0.26) : 0;
      n.Resonance_Chest.material.opacity = isLarynxView ? 0 : cVal;
      n.Resonance_Chest.visible = n.Resonance_Chest.material.opacity > 0.01;
    }
    if (n.Resonance_Mask) {
      const mVal = st.voiced ? clamp(st.twang * st.amp * 0.28, 0, 0.30) : 0;
      n.Resonance_Mask.material.opacity = isLarynxView ? 0 : mVal;
      n.Resonance_Mask.visible = n.Resonance_Mask.material.opacity > 0.01;
    }
    if (n.Resonance_Head) {
      const hVal = st.voiced ? clamp(st.ct * st.softPalate * st.amp * 0.26, 0, 0.28) : 0;
      n.Resonance_Head.material.opacity = isLarynxView ? 0 : hVal;
      n.Resonance_Head.visible = n.Resonance_Head.material.opacity > 0.01;
    }

    // 5. Update 3D Airflow Particle Stream
    const posAttr = this.airPoints.geometry.attributes.position;
    const flowSpeed = st.voiced ? (0.48 + st.amp * 0.85 + (st.closure < 0.3 ? 0.65 : 0)) : (st.inhaling ? -0.62 : 0.08);
    const larY = 0.60 + st.larynxHeight * 0.092;
    for (let i = 0; i < this.airSeeds.length; i++) {
      const pt = this.airSeeds[i];
      pt.u = (pt.u + dt * pt.speed * flowSpeed + 10) % 1;
      const u = pt.u;
      let x = pt.jx * 0.55;
      let y, z;
      if (u < 0.42) {
        const k = u / 0.42;
        y = lerp(-0.38 - st.diaphragmHold * 0.08, larY - 0.04, k);
        z = lerp(0.02, 0.055, k) + pt.jz * (1.2 - k * 0.8);
        x *= (1.6 - k);
      } else if (u < 0.72) {
        const k = (u - 0.42) / 0.30;
        y = lerp(larY - 0.02, 1.07, k);
        const spread = st.closure < 0.30 ? 1.55 : (st.closure > 0.78 ? 0.32 : 0.68);
        x *= spread;
        z = lerp(0.055, -0.05, k) + pt.jz * 0.3 * spread;
      } else {
        const k = (u - 0.72) / 0.28;
        y = lerp(1.07, 1.02 - st.jawDrop * 0.05, k);
        z = lerp(-0.04, 0.34, k);
        x *= (0.6 + k * 0.85);
      }
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
    this.airMat.color.copy(st.closure > 0.78 ? colRed : (st.closure < 0.30 ? colAmber : colCyan));
    this.airMat.opacity = (st.voiced || st.inhaling) ? 0.84 : 0.22;

    // 6. Contextual 3D Directional Force Arrows
    this.arrows.diagDown.visible = (isTorsoView || this.view === 'full') && st.diaphragmHold > 0.34;
    this.arrows.ribLeft.visible  = (isTorsoView || this.view === 'full') && st.ribExpansion > 0.36;
    this.arrows.ribRight.visible = (isTorsoView || this.view === 'full') && st.ribExpansion > 0.36;
    this.arrows.ctTilt.visible   = isLarynxView && st.ct > 0.42;
    this.arrows.velumUp.visible  = isTractView && st.softPalate > 0.48;
    this.arrows.larynxUp.visible = st.larynxHeight > 0.36;
    this.arrows.larynxUp.position.y = larY - 0.02;
    this.arrows.shrugL.visible   = !isLarynxView && !isTractView && st.shoulderLift > 0.34;
    this.arrows.shrugR.visible   = !isLarynxView && !isTractView && st.shoulderLift > 0.34;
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

    const projectNode = (nodeName, offset = [0, 0, 0]) => {
      const v = new THREE.Vector3(...offset);
      const obj = this.nodes[nodeName];
      if (obj) {
        obj.updateWorldMatrix(true, false);
        v.applyMatrix4(obj.matrixWorld);
      }
      v.project(this.camera);
      return {
        sx: (v.x * 0.5 + 0.5) * W,
        sy: (-v.y * 0.5 + 0.5) * H,
        visible: v.z < 1.0
      };
    };

    const isBeg = this.experienceMode === 'beginner';
    const lipSpreadWarn = (st.lipSpread ?? 0) > 0.38;
    const defs = [
      { id: 'soft_palate', label: isBeg ? '口腔后部打开' : '软腭与悬雍垂', side: 'right', node: 'SoftPalate_Velum', off: [0, 0.23, -0.05], views: ['full', 'tract'], isAlert: st.voiced && st.softPalate < 0.45 },
      { id: 'tongue_jaw', label: isBeg ? '口型放松别咧嘴' : '唇形 / 舌根与下颌', side: 'left', node: 'Lips_Mesh', off: [0, 0.16, 0.26], views: ['tract'], isAlert: st.tongueRetraction > 0.35 || lipSpreadWarn || (st.voiced && st.jawDrop < 0.30) },
      { id: 'larynx', label: isBeg ? '喉咙保持松弛' : '甲状软骨与喉位', side: 'left', node: 'Larynx_Root', off: [-0.08, 0.05, 0.08], views: ['full', 'larynx'], isAlert: st.larynxHeight > 0.36 },
      { id: 'closure', label: isBeg ? '声音聚拢不漏气' : '双侧声带 (TA/闭合)', side: 'right', node: 'VocalFold_Left', off: [0.02, 0.04, 0.01], views: ['larynx'], isAlert: st.voiced && (st.closure < 0.28 || st.closure > 0.78) },
      { id: 'ct_ta', label: isBeg ? '轻盈挂上高音' : '环甲肌 (CT 倾角)', side: 'right', node: 'CT_Muscle_Left', off: [0.05, -0.02, 0.06], views: ['larynx'], isAlert: st.expectedFault === 'ct_ta' },
      { id: 'neck_shoulders', label: isBeg ? '肩颈放松别抬头' : '胸锁乳突肌 / 斜方肌', side: 'right', node: 'SCM_Left', off: [0.11, 0.58, 0.06], views: ['full', 'torso'], isAlert: st.neckTension > 0.32 || st.shoulderLift > 0.32 },
      { id: 'ribs', label: isBeg ? '腰两侧像泳圈撑开' : '下肋扩张 (10对肋弓)', side: 'left', node: 'Ribcage_Mesh', off: [-0.38, -0.22, 0.06], views: ['full', 'torso'], isAlert: st.voiced && st.ribExpansion < 0.26 },
      { id: 'diaphragm', label: isBeg ? '腰腹稳住别瘪气' : '双穹顶膈肌对抗', side: 'right', node: 'Diaphragm_Mesh', off: [0.22, -0.34, 0.12], views: ['full', 'torso'], isAlert: st.voiced && st.diaphragmHold < 0.28 }
    ];

    const spotGreen = (isBeg && this.spotlightFocus && this.spotlightFocus.green) ? this.spotlightFocus.green : null;
    const spotRed = (isBeg && this.spotlightFocus && this.spotlightFocus.red) ? this.spotlightFocus.red : null;

    this.screenHotspots = [];
    const active = [];
    for (const d of defs) {
      if (!d.views.includes(this.view)) continue;
      if (isBeg && spotGreen && spotRed) {
        const inSpot = spotGreen.includes(d.id) || spotRed.includes(d.id) || d.isAlert || this.hoveredHotspot === d.id;
        if (!inSpot) continue;
      }
      const p = projectNode(d.node, d.off);
      if (!p.visible) continue;
      const item = { ...d, sx: p.sx, sy: p.sy };
      this.screenHotspots.push(item);
      active.push(item);
    }

    const layoutSide = (items, side) => {
      items.sort((a, b) => a.sy - b.sy);
      const minY = side === 'left' ? 76 : 64;
      const maxY = H - 56;
      const minGap = 30;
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
    layoutSide(active.filter(h => h.side === 'left'), 'left');
    layoutSide(active.filter(h => h.side === 'right'), 'right');

    for (const h of active) {
      const isHover = this.hoveredHotspot === h.id;
      const dotColor = h.isAlert ? '#ef4444' : (h.id === 'neck_shoulders' ? '#64748b' : '#10b981');

      ctx.beginPath();
      ctx.arc(h.sx, h.sy, isHover ? 6.2 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = themeObj.card;
      ctx.stroke();

      if (this.showLabels || isHover || h.isAlert) {
        ctx.font = '600 12px system-ui, -apple-system, sans-serif';
        const text = h.isAlert ? `⚠ ${h.label}` : h.label;
        const tw = ctx.measureText(text).width;
        const boxW = tw + 14;
        const boxH = 23;
        const offsetX = Math.max(76, W * 0.16);
        const bx = h.side === 'right'
          ? clamp(Math.max(h.sx + 24, W * 0.5 + offsetX), W * 0.54, W - boxW - 10)
          : clamp(Math.min(h.sx - boxW - 24, W * 0.5 - offsetX - boxW), 10, W * 0.46 - boxW);
        const by = h.ly - boxH * 0.5;
        const anchorX = h.side === 'right' ? bx : bx + boxW;

        ctx.strokeStyle = h.isAlert ? 'rgba(239,68,68,0.75)' : (themeObj.isLight ? 'rgba(100,116,139,0.52)' : 'rgba(56,189,248,0.45)');
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(h.sx, h.sy);
        ctx.lineTo((h.sx + anchorX) * 0.5, h.ly);
        ctx.lineTo(anchorX, h.ly);
        ctx.stroke();

        ctx.fillStyle = themeObj.isLight ? 'rgba(255,255,255,0.94)' : 'rgba(10,16,28,0.92)';
        ctx.strokeStyle = h.isAlert ? '#ef4444' : (isHover ? themeObj.primary : themeObj.border);
        ctx.lineWidth = h.isAlert || isHover ? 1.5 : 1;
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = h.isAlert ? '#ef4444' : themeObj.fg;
        ctx.fillText(text, bx + 7, by + 15.5);

        h.box = { x: bx, y: by, w: boxW, h: boxH };
      }
    }
  }

  render(st, dt, nowSec, themeObj) {
    const parent = this.webglCanvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return; // Skip safely while hidden in inactive tab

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
      if (this.camera.position.distanceTo(this.camTargetPos) < 0.008 &&
          this.controls.target.distanceTo(this.camTargetLook) < 0.008) {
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
