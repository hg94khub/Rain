import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LANE_CENTERS_Z, TOOLS } from '../game/config';
import type {
  CameraPresetId,
  GameScreenState,
  SimulationState,
  ToolType,
} from '../game/types';
import {
  createConstructionRig,
  createEngineeringStructure,
  createShophouse,
  createStreetLight,
  createTree,
  createVehicleMesh,
} from './models';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';

export interface FloodSceneCallbacks {
  onSlotClick: (slotId: string) => void;
  onSlotHover: (slotId: string | null) => void;
  onSimTick: (rawDt: number) => void;
  getSimState: () => SimulationState;
  getScreenState: () => GameScreenState;
  getSelectedTool: () => ToolType | null;
  getCutawayForced: () => boolean;
}

const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  aerial: { pos: [20, 22, 30], target: [0, 0.4, -1.5] },
  street: { pos: [-26, 3.8, 7.6], target: [12, 1.3, -2.5] },
  drain: { pos: [12, 8.8, 18.5], target: [0, -1.1, 2.5] },
};

const _targetColor = new THREE.Color();
const _skyDay = new THREE.Color(0x9fb8d1);
const _skyStorm = new THREE.Color(0x334155);
const _waterShallow = new THREE.Color(0x2d6a8f);
const _waterDeep = new THREE.Color(0x1e3a4c);

export class FloodSceneController {
  private container: HTMLElement;
  private callbacks: FloodSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextureSet;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private animElapsed = 0;

  // Lighting
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;
  private lampBulbs: THREE.MeshStandardMaterial[] = [];
  private shopWindows: THREE.MeshPhysicalMaterial[] = [];
  private treeGroups: THREE.Group[] = [];

  // Cutaway materials
  private roadMat!: THREE.MeshStandardMaterial;
  private sidewalkMat!: THREE.MeshStandardMaterial;
  private curbMat!: THREE.MeshStandardMaterial;
  private medianMat!: THREE.MeshStandardMaterial;
  private cutawayFactor = 0; // 0 = solid street, 1 = transparent X-ray pipe view
  private targetCutaway = 0;
  private activePreset: CameraPresetId = 'aerial';

  // Underground pipes
  private pipeFlowMeshes: THREE.Mesh[] = [];
  private drainClogMarkers = new Map<string, THREE.Mesh>();

  // Floodwater surface
  private waterMesh!: THREE.Mesh;
  private waterGeo!: THREE.PlaneGeometry;
  private waterMat!: THREE.MeshPhysicalMaterial;
  private waterBaseX!: Float32Array;
  private waterBaseZ!: Float32Array;

  // Rain particles
  private rainLines!: THREE.LineSegments;
  private rainPos!: Float32Array;
  private rainVel!: Float32Array;
  private rainCount = 900;

  // Dynamic vehicles
  private vehicleMeshes = new Map<number, THREE.Group>();

  // Build slots & placed structures
  private slotHitMeshes: THREE.Mesh[] = [];
  private slotRings = new Map<string, THREE.Mesh>();
  private slotOuterRings = new Map<string, THREE.Mesh>();
  private structureGroups = new Map<string, THREE.Group>();
  private buildRigs = new Map<string, THREE.Group>();
  private hoveredSlotId: string | null = null;

  // Interaction & Camera transition
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private camGoalPos = new THREE.Vector3();
  private camGoalTarget = new THREE.Vector3();
  private camTransitionActive = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: FloodSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    // Handle WebGL context loss gracefully
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = _skyDay.clone();
    this.fog = new THREE.FogExp2(0xb8cde0, 0.0085);
    this.scene.fog = this.fog;

    // Studio environment map for metallic/glass/wet-water reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 420);
    this.camera.position.set(...CAMERA_PRESETS.aerial.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 9;
    this.controls.maxDistance = 88;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.target.set(...CAMERA_PRESETS.aerial.target);
    this.controls.addEventListener('start', () => {
      this.camTransitionActive = false;
    });

    this.textures = createProceduralTextures(this.renderer);

    this.setupLighting();
    this.buildWorldEnvironment();
    this.buildUndergroundPipeNetwork();
    this.buildFloodWater();
    this.buildRainSystem();
    this.buildSlotMarkers();
    this.syncVehicles();

    // Pointer listeners (mouse + touch)
    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTimeMs = performance.now();
    this.tick();
  }

  public setCameraPreset(preset: CameraPresetId): void {
    this.activePreset = preset;
    const p = CAMERA_PRESETS[preset];
    this.camGoalPos.set(...p.pos);
    this.camGoalTarget.set(...p.target);
    this.camTransitionActive = true;
    this.targetCutaway = preset === 'drain' || this.callbacks.getCutawayForced() ? 1 : 0;
  }

  public resetVehiclesAndStructures(): void {
    this.structureGroups.forEach((g) => this.scene.remove(g));
    this.structureGroups.clear();
    this.buildRigs.forEach((g) => this.scene.remove(g));
    this.buildRigs.clear();
    this.vehicleMeshes.forEach((g) => this.scene.remove(g));
    this.vehicleMeshes.clear();
    this.syncVehicles();
  }

  private setupLighting(): void {
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x4b5563, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe9cc, 1.28);
    this.keyLight.position.set(24, 38, 26);
    this.keyLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.left = -48;
      this.keyLight.shadow.camera.right = 48;
      this.keyLight.shadow.camera.top = 30;
      this.keyLight.shadow.camera.bottom = -30;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.42);
    rim.position.set(-30, 16, -26);
    this.scene.add(rim);
  }

  private buildWorldEnvironment(): void {
    // Exterior surrounding ground built around an open trench under the road so underground pipes show cleanly in cutaway mode!
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x4c624d,
      roughness: 0.96,
      metalness: 0.0,
    });
    const northLawn = new THREE.Mesh(new THREE.PlaneGeometry(460, 220), groundMat);
    northLawn.rotation.x = -Math.PI / 2;
    northLawn.position.set(0, -0.05, -121.4);
    northLawn.receiveShadow = true;
    this.scene.add(northLawn);

    const southLawn = new THREE.Mesh(new THREE.PlaneGeometry(460, 220), groundMat);
    southLawn.rotation.x = -Math.PI / 2;
    southLawn.position.set(0, -0.05, 121.4);
    southLawn.receiveShadow = true;
    this.scene.add(southLawn);

    [-1, 1].forEach((side) => {
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(184, 22.8), groundMat);
      cap.rotation.x = -Math.PI / 2;
      cap.position.set(side * 138, -0.05, 0);
      this.scene.add(cap);
    });

    // 4-Lane Asphalt Road (92m long x 13.2m wide)
    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadAlbedo,
      roughnessMap: this.textures.roadRoughness,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.05,
      transparent: true,
      opacity: 1,
    });
    const road = new THREE.Mesh(new THREE.BoxGeometry(92, 0.12, 13.2), this.roadMat);
    road.position.y = -0.06;
    road.receiveShadow = true;
    this.scene.add(road);

    // Pedestrian crosswalk zebra stripes at x = -12 and x = +12
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    [-12, 12].forEach((cx) => {
      for (let z = -5.4; z <= 5.4; z += 1.2) {
        if (Math.abs(z) < 0.7) continue;
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.55), stripeMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(cx, 0.025, z);
        this.scene.add(bar);
      }
    });

    // Raised Center Median Strip
    this.medianMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.82,
      transparent: true,
      opacity: 1,
    });
    const median = new THREE.Mesh(new THREE.BoxGeometry(92, 0.16, 0.78), this.medianMat);
    median.position.y = 0.08;
    median.receiveShadow = true;
    this.scene.add(median);

    // Raised Sidewalks (North -Z, South +Z) with Thai curb stripes
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkAlbedo,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.02,
      transparent: true,
      opacity: 1,
    });
    this.curbMat = new THREE.MeshStandardMaterial({
      map: this.textures.curbStripe,
      color: 0xffffff,
      roughness: 0.78,
      transparent: true,
      opacity: 1,
    });

    [-1, 1].forEach((sign) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(92, 0.24, 4.8), this.sidewalkMat);
      sw.position.set(0, 0.12, sign * 9.0);
      sw.receiveShadow = true;
      this.scene.add(sw);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(92, 0.25, 0.26), this.curbMat);
      curb.position.set(0, 0.125, sign * 6.6);
      this.scene.add(curb);
    });

    // Thai Shophouses lining the full North backdrop (-Z) with rich architectural colors
    const wallColors = [0xdcc7ab, 0xbecfe0, 0xd8bcae, 0xbfd1c6, 0xdfd0bf, 0xc7ced8];
    const awningColors = [0x0f766e, 0x991b1b, 0x1d4ed8, 0xb45309, 0x0369a1, 0x4338ca];
    let idx = 0;

    for (let x = -30; x <= 30; x += 10) {
      const w = 9.2;
      const d = 8.4;
      const floors = idx % 3 === 0 ? 3 : 2;
      const house = createShophouse({
        width: w,
        depth: d,
        floors,
        wallColor: wallColors[idx % wallColors.length],
        awningColor: awningColors[idx % awningColors.length],
        signTexture: this.textures.signTextures[idx % this.textures.signTextures.length],
      });
      house.position.set(x, 0.22, -15.8);
      house.traverse((obj) => {
        if (obj.userData.isWindow && (obj as THREE.Mesh).isMesh) {
          this.shopWindows.push((obj as THREE.Mesh).material as THREE.MeshPhysicalMaterial);
        }
      });
      this.scene.add(house);
      idx++;
    }

    // South foreground (+Z): Open cross-section urban plaza framing the view clearly (corner buildings only so road is NEVER blocked!)
    [-34, 34].forEach((sx, si) => {
      const sideShop = createShophouse({
        width: 8.6,
        depth: 7.4,
        floors: 2,
        wallColor: wallColors[(si + 2) % wallColors.length],
        awningColor: awningColors[(si + 3) % awningColors.length],
        signTexture: this.textures.signTextures[(si + 1) % this.textures.signTextures.length],
      });
      sideShop.position.set(sx, 0.22, 16.5);
      sideShop.rotation.y = Math.PI;
      sideShop.traverse((obj) => {
        if (obj.userData.isWindow && (obj as THREE.Mesh).isMesh) {
          this.shopWindows.push((obj as THREE.Mesh).material as THREE.MeshPhysicalMaterial);
        }
      });
      this.scene.add(sideShop);
    });

    // Low concrete park promenade & decorative hedge bollards along south edge (never obscures road or underground pipes!)
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3b7d48, roughness: 0.88 });
    for (let hx = -22; hx <= 22; hx += 6) {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.65, 0.9), hedgeMat);
      hedge.position.set(hx, 0.33, 12.2);
      this.scene.add(hedge);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.85, 8), bollardMat);
      post.position.set(hx + 2.8, 0.43, 12.0);
      this.scene.add(post);
    }

    // Trees along outer sidewalk & median ends
    const treePositions: Array<[number, number]> = [
      [-35, -8.8], [-35, 8.8], [35, -8.8], [35, 8.8],
      [-40, -14], [40, -14], [-40, 14], [40, 14],
      [-22, -23], [0, -23], [22, -23], [-22, 23], [0, 23], [22, 23],
    ];
    treePositions.forEach(([tx, tz], i) => {
      const tree = createTree(i);
      tree.position.set(tx, Math.abs(tz) < 12 ? 0.24 : 0, tz);
      const scale = 0.88 + (i % 3) * 0.14;
      tree.scale.setScalar(scale);
      this.scene.add(tree);
      this.treeGroups.push(tree);
    });

    // Streetlights along both sidewalks
    [-28, -10, 10, 28].forEach((lx) => {
      [-1, 1].forEach((sign) => {
        const lamp = createStreetLight();
        lamp.position.set(lx, 0.24, sign * 7.2);
        lamp.rotation.y = sign > 0 ? Math.PI : 0;
        lamp.traverse((obj) => {
          if (obj.userData.isLampBulb && (obj as THREE.Mesh).isMesh) {
            this.lampBulbs.push((obj as THREE.Mesh).material as THREE.MeshStandardMaterial);
          }
        });
        this.scene.add(lamp);
      });
    });

    // Distant horizon skyline silhouettes for authentic urban depth
    const skyMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, metalness: 0.08 });
    const skylineCoords: Array<[number, number, number, number, number]> = [
      [-68, -42, 16, 22, 14], [-42, -55, 18, 30, 16], [-12, -58, 22, 26, 14],
      [18, -54, 16, 36, 16], [48, -48, 20, 24, 14], [72, -38, 18, 19, 14],
      [-70, 44, 18, 20, 14], [-35, 58, 20, 28, 15], [5, 62, 18, 34, 15],
      [38, 56, 22, 24, 15], [70, 42, 18, 26, 14],
    ];
    skylineCoords.forEach(([x, z, w, h, d]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), skyMat);
      b.position.set(x, h / 2 - 0.1, z);
      this.scene.add(b);
    });
  }

  private buildUndergroundPipeNetwork(): void {
    const soilMat = new THREE.MeshStandardMaterial({
      map: this.textures.soilCrossSection,
      color: 0xffffff,
      roughness: 0.95,
    });
    const subFloor = new THREE.Mesh(new THREE.BoxGeometry(92, 0.3, 22.8), soilMat);
    subFloor.position.y = -2.35;
    this.scene.add(subFloor);

    // Excavated trench side walls so cutaway looks like a real civil engineering cross-section!
    [-1, 1].forEach((side) => {
      const trenchWall = new THREE.Mesh(new THREE.BoxGeometry(92, 2.3, 0.3), soilMat);
      trenchWall.position.set(0, -1.2, side * 11.4);
      this.scene.add(trenchWall);
    });

    const pipeWallMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.55,
      metalness: 0.25,
      transparent: true,
      opacity: 0.62,
    });
    const flowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.62,
      roughness: 0.22,
      metalness: 0.1,
    });

    // Twin main storm culvert trunks running along North/South gutters
    [-6.0, 6.0].forEach((pz) => {
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 88, 16), pipeWallMat);
      outer.rotation.z = Math.PI / 2;
      outer.position.set(0, -1.25, pz);
      this.scene.add(outer);

      const flow = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 87.5, 12), flowMat.clone());
      flow.rotation.z = Math.PI / 2;
      flow.position.set(0, -1.28, pz);
      this.scene.add(flow);
      this.pipeFlowMeshes.push(flow);
    });

    // Cross-connecting laterals between north & south mains
    [-20, 0, 20].forEach((px) => {
      const lat = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 12.2, 12), pipeWallMat);
      lat.rotation.x = Math.PI / 2;
      lat.position.set(px, -1.3, 0);
      this.scene.add(lat);
    });

    // Catch-basin grates & initial clog markers at every drain hotspot
    const sim = this.callbacks.getSimState();
    const grateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.38 });
    sim.slots
      .filter((s) => s.type === 'drain')
      .forEach((slot) => {
        const grate = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.06, 1.0), grateMat);
        grate.position.set(slot.x, 0.025, slot.z);
        this.scene.add(grate);

        // Amber/brown leaf debris badge indicating clogged drain until upgraded!
        const clog = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 0.14, 0.78),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.92 })
        );
        clog.position.set(slot.x, 0.07, slot.z);
        this.scene.add(clog);
        this.drainClogMarkers.set(slot.id, clog);
      });
  }

  private buildFloodWater(): void {
    this.waterGeo = new THREE.PlaneGeometry(92, 13.0, 46, 10);
    this.waterGeo.rotateX(-Math.PI / 2);

    const posAttr = this.waterGeo.attributes.position as THREE.BufferAttribute;
    this.waterBaseX = new Float32Array(posAttr.count);
    this.waterBaseZ = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) {
      this.waterBaseX[i] = posAttr.getX(i);
      this.waterBaseZ[i] = posAttr.getZ(i);
    }

    this.waterMat = new THREE.MeshPhysicalMaterial({
      color: _waterShallow.clone(),
      roughness: 0.14,
      metalness: 0.18,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });

    this.waterMesh = new THREE.Mesh(this.waterGeo, this.waterMat);
    this.waterMesh.position.y = 0.01;
    this.waterMesh.renderOrder = 3;
    this.waterMesh.visible = false;
    this.scene.add(this.waterMesh);
  }

  private buildRainSystem(): void {
    this.rainPos = new Float32Array(this.rainCount * 6);
    this.rainVel = new Float32Array(this.rainCount);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 94;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 46;
      const base = i * 6;
      this.rainPos[base] = rx;
      this.rainPos[base + 1] = ry;
      this.rainPos[base + 2] = rz;
      this.rainPos[base + 3] = rx - 0.35;
      this.rainPos[base + 4] = ry - 1.5;
      this.rainPos[base + 5] = rz;
      this.rainVel[i] = 20 + Math.random() * 12;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  private buildSlotMarkers(): void {
    const sim = this.callbacks.getSimState();
    const ringGeo = new THREE.RingGeometry(0.95, 1.32, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const outerGeo = new THREE.RingGeometry(1.42, 1.62, 24);
    outerGeo.rotateX(-Math.PI / 2);
    const hitGeo = new THREE.CylinderGeometry(2.2, 2.2, 1.2, 12);

    sim.slots.forEach((slot) => {
      const yBase = slot.type === 'drain' ? 0.08 : 0.31;
      const color = new THREE.Color(TOOLS[slot.type].accentHex);

      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        })
      );
      ring.position.set(slot.x, yBase, slot.z);
      ring.renderOrder = 5;
      this.scene.add(ring);
      this.slotRings.set(slot.id, ring);

      const outer = new THREE.Mesh(
        outerGeo,
        new THREE.MeshBasicMaterial({
          color: slot.recommended ? 0xfef08a : 0x94a3b8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: slot.recommended ? 0.55 : 0.2,
          depthWrite: false,
        })
      );
      outer.position.set(slot.x, yBase - 0.005, slot.z);
      outer.renderOrder = 4;
      this.scene.add(outer);
      this.slotOuterRings.set(slot.id, outer);

      // Dedicated invisible raycast hit mesh
      const hit = new THREE.Mesh(
        hitGeo,
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.set(slot.x, yBase + 0.3, slot.z);
      hit.userData.slotId = slot.id;
      this.scene.add(hit);
      this.slotHitMeshes.push(hit);
    });
  }

  private syncVehicles(): void {
    const sim = this.callbacks.getSimState();
    for (const v of sim.vehicles) {
      let mesh = this.vehicleMeshes.get(v.id);
      if (!mesh) {
        mesh = createVehicleMesh(v, this.textures.contactShadow);
        this.vehicleMeshes.set(v.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(v.x, 0.01, LANE_CENTERS_Z[v.lane]);
      mesh.rotation.y = v.lane < 2 ? 0 : Math.PI;
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private getPointerSlot(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.slotHitMeshes, false);
    if (hits.length > 0) {
      return hits[0].object.userData.slotId as string;
    }
    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.callbacks.getScreenState() !== 'playing') return;
    const slotId = this.getPointerSlot(e.clientX, e.clientY);
    if (slotId !== this.hoveredSlotId) {
      this.hoveredSlotId = slotId;
      this.callbacks.onSlotHover(slotId);
      this.renderer.domElement.style.cursor = slotId ? 'pointer' : 'grab';
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.callbacks.getScreenState() !== 'playing') return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 8) return; // Was OrbitControls drag, not tap/click
    const slotId = this.getPointerSlot(e.clientX, e.clientY);
    if (slotId) {
      this.callbacks.onSlotClick(slotId);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.min((now - this.lastTimeMs) / 1000, 0.05);
    this.lastTimeMs = now;
    this.animElapsed += rawDt;

    const screen = this.callbacks.getScreenState();
    this.callbacks.onSimTick(rawDt);
    const sim = this.callbacks.getSimState();
    const selectedTool = this.callbacks.getSelectedTool();
    const cutawayForced = this.callbacks.getCutawayForced();

    // Keep cutaway open when either forced toggle is ON or camera preset is 'drain'
    this.targetCutaway = cutawayForced || this.activePreset === 'drain' ? 1 : 0;

    // 1. Camera behavior: gentle cinematic sweep strictly along the open south arc framing the entire Thai street!
    if (screen === 'title') {
      const ang = Math.sin(this.animElapsed * 0.22) * 0.52;
      const rad = 28;
      this.camera.position.set(
        Math.sin(ang) * rad + 6,
        11.8 + Math.sin(this.animElapsed * 0.35) * 1.4,
        Math.cos(ang) * rad
      );
      this.camera.lookAt(-2, 2.0, -4.5);
      this.targetCutaway = 0;
    } else if (this.camTransitionActive) {
      const k = 1 - Math.exp(-5.2 * rawDt);
      this.camera.position.lerp(this.camGoalPos, k);
      this.controls.target.lerp(this.camGoalTarget, k);
      if (this.camera.position.distanceTo(this.camGoalPos) < 0.25) {
        this.camTransitionActive = false;
      }
      this.controls.update();
    } else {
      this.controls.update();
    }

    // 2. Dynamic sky, fog & lighting driven by rainfall intensity
    const storm01 = Math.min(1, sim.rainfallMmHr / 135);
    _targetColor.copy(_skyDay).lerp(_skyStorm, storm01);
    (this.scene.background as THREE.Color).lerp(_targetColor, 1 - Math.exp(-2.2 * rawDt));
    this.fog.color.copy(this.scene.background as THREE.Color);
    this.fog.density = 0.0075 + storm01 * 0.0085;
    this.keyLight.intensity = 1.28 - storm01 * 0.62;
    this.hemiLight.intensity = 0.74 - storm01 * 0.24;

    // Streetlights & shopfront warm glow intensify in heavy storm
    const glowTarget = 0.18 + storm01 * 1.15;
    for (const b of this.lampBulbs) b.emissiveIntensity = glowTarget;
    for (const w of this.shopWindows) w.emissiveIntensity = 0.14 + storm01 * 0.42;

    // 3. Smooth underground cutaway X-ray transition
    this.cutawayFactor = THREE.MathUtils.damp(this.cutawayFactor, this.targetCutaway, 6, rawDt);
    const roadAlpha = 1 - this.cutawayFactor * 0.78;
    const isXray = roadAlpha < 0.88;
    this.roadMat.opacity = roadAlpha;
    this.roadMat.depthWrite = !isXray;
    this.sidewalkMat.opacity = 1 - this.cutawayFactor * 0.72;
    this.sidewalkMat.depthWrite = !isXray;
    this.curbMat.opacity = 1 - this.cutawayFactor * 0.75;
    this.curbMat.depthWrite = !isXray;
    this.medianMat.opacity = 1 - this.cutawayFactor * 0.8;
    this.medianMat.depthWrite = !isXray;

    // Animate underground culvert water volume
    const flowRatio = Math.min(1, Math.max(0.12, sim.outflowCmPerSec / 5.5));
    this.pipeFlowMeshes.forEach((fm) => {
      fm.scale.set(1, 0.35 + flowRatio * 0.75, 0.35 + flowRatio * 0.75);
      (fm.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35 + flowRatio * 0.85;
    });

    // 4. Update dynamic floodwater mesh height & shimmer
    const maxDepth = sim.maxDepthCm;
    if (maxDepth > 0.4) {
      this.waterMesh.visible = true;
      const depthAlpha = Math.min(0.84, 0.25 + (maxDepth / 25) * 0.58);
      this.waterMat.opacity = depthAlpha;
      _targetColor.copy(_waterShallow).lerp(_waterDeep, Math.min(1, maxDepth / 32));
      this.waterMat.color.copy(_targetColor);

      const posAttr = this.waterGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const x = this.waterBaseX[i];
        const z = this.waterBaseZ[i];
        let segDepth = sim.zones.center.depthCm;
        if (x < -12) segDepth = sim.zones.west.depthCm;
        else if (x > 12) segDepth = sim.zones.east.depthCm;
        else if (x < -6) {
          const t = (x + 12) / 6;
          segDepth = THREE.MathUtils.lerp(sim.zones.west.depthCm, sim.zones.center.depthCm, t);
        } else if (x > 6) {
          const t = (x - 6) / 6;
          segDepth = THREE.MathUtils.lerp(sim.zones.center.depthCm, sim.zones.east.depthCm, t);
        }

        const worldY = (segDepth / 100) * 1.45; // Visual magnification so 20-35cm clearly covers wheels/curbs
        const ripple =
          storm01 > 0.05
            ? Math.sin(x * 0.5 + this.animElapsed * 4.5) * Math.cos(z * 0.65 + this.animElapsed * 3.8) * 0.028 * (0.4 + storm01)
            : 0;
        posAttr.setY(i, Math.max(-0.02, worldY + ripple));
      }
      posAttr.needsUpdate = true;
      this.waterGeo.computeVertexNormals();
    } else {
      this.waterMesh.visible = false;
    }

    // 5. Rain particle streak animation
    if (sim.isRaining && storm01 > 0.02) {
      this.rainLines.visible = true;
      (this.rainLines.material as THREE.LineBasicMaterial).opacity = Math.min(0.68, 0.22 + storm01 * 0.48);
      const speedMult = 0.65 + storm01 * 1.15;
      const slant = 0.25 + storm01 * 0.55;
      for (let i = 0; i < this.rainCount; i++) {
        const b = i * 6;
        const fall = this.rainVel[i] * speedMult * rawDt;
        this.rainPos[b] -= slant * fall * 0.22;
        this.rainPos[b + 1] -= fall;
        if (this.rainPos[b + 1] < 0) {
          this.rainPos[b] = (Math.random() - 0.5) * 94;
          this.rainPos[b + 1] = 24 + Math.random() * 8;
          this.rainPos[b + 2] = (Math.random() - 0.5) * 46;
        }
        this.rainPos[b + 3] = this.rainPos[b] - slant * 0.55;
        this.rainPos[b + 4] = this.rainPos[b + 1] - 1.45 - storm01 * 0.65;
        this.rainPos[b + 5] = this.rainPos[b + 2];
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }

    // 6. Subtle tree wind sway
    this.treeGroups.forEach((tg, i) => {
      const swayAmp = 0.015 + storm01 * 0.06;
      tg.rotation.z = Math.sin(this.animElapsed * (1.8 + storm01 * 2.5) + i * 0.9) * swayAmp;
    });

    // 7. Sync vehicles (positions, wheel spin, hazard blinkers when stalled!)
    const hazardOn = Math.floor(this.animElapsed * 3) % 2 === 0;
    for (const v of sim.vehicles) {
      const mesh = this.vehicleMeshes.get(v.id);
      if (!mesh) continue;
      mesh.position.x = v.x;
      mesh.position.z = v.z;
      const wheels = mesh.userData.wheels as THREE.Object3D[];
      if (wheels && Math.abs(v.speed) > 0.05) {
        const spin = -v.speed * rawDt * 2.5;
        for (const w of wheels) w.rotation.z += spin;
      }
      const hazardMat = mesh.userData.hazardLight as THREE.MeshStandardMaterial;
      if (hazardMat) {
        if (v.stalled) {
          hazardMat.color.setHex(hazardOn ? 0xf59e0b : 0x78350f);
          hazardMat.emissive.setHex(0xf59e0b);
          hazardMat.emissiveIntensity = hazardOn ? 1.8 : 0.2;
        } else {
          hazardMat.color.setHex(0xef4444);
          hazardMat.emissive.setHex(0xdc2626);
          hazardMat.emissiveIntensity = Math.abs(v.speed) < 0.2 ? 1.5 : 0.55;
        }
      }
    }

    // 8. Sync build slot rings & placed 3D structures
    const showMarkers = screen === 'playing';
    for (const slot of sim.slots) {
      const ring = this.slotRings.get(slot.id);
      const outer = this.slotOuterRings.get(slot.id);
      const clog = this.drainClogMarkers.get(slot.id);

      if (clog) {
        clog.visible = slot.status === 'empty';
      }

      if (ring && outer) {
        const matchesTool = !selectedTool || selectedTool === slot.type;
        const isHovered = this.hoveredSlotId === slot.id;
        ring.visible = showMarkers && slot.status === 'empty';
        outer.visible = showMarkers && slot.status === 'empty' && (matchesTool || slot.recommended);

        if (ring.visible) {
          const mat = ring.material as THREE.MeshBasicMaterial;
          if (selectedTool && selectedTool === slot.type) {
            const pulse = 0.72 + Math.sin(this.animElapsed * 5.2) * 0.26;
            mat.opacity = isHovered ? 1.0 : pulse;
            const sc = isHovered ? 1.24 : 1.02 + Math.sin(this.animElapsed * 5.2) * 0.08;
            ring.scale.setScalar(sc);
          } else if (selectedTool) {
            mat.opacity = 0.14;
            ring.scale.setScalar(0.82);
          } else {
            mat.opacity = isHovered ? 0.92 : 0.45;
            ring.scale.setScalar(isHovered ? 1.15 : 0.95);
          }
        }
      }

      // Building progress rig
      if (slot.status === 'building') {
        let rig = this.buildRigs.get(slot.id);
        if (!rig) {
          rig = createConstructionRig();
          rig.position.set(slot.x, slot.type === 'drain' ? -0.1 : 0, slot.z);
          this.scene.add(rig);
          this.buildRigs.set(slot.id, rig);
        }
        rig.traverse((obj) => {
          if (obj.userData.isBuildRing) {
            const s = 0.4 + slot.buildProgress * 1.1;
            obj.scale.setScalar(s);
          }
        });
      } else {
        const rig = this.buildRigs.get(slot.id);
        if (rig) {
          this.scene.remove(rig);
          this.buildRigs.delete(slot.id);
        }
      }

      // Active installed engineering structure
      if (slot.status === 'active') {
        let sg = this.structureGroups.get(slot.id);
        if (!sg) {
          sg = createEngineeringStructure(slot.type, this.textures, slot.side);
          sg.position.set(slot.x, 0, slot.z);
          this.scene.add(sg);
          this.structureGroups.set(slot.id, sg);
        }
        // Animate active pumps & retention basin levels
        sg.traverse((obj) => {
          if (obj.userData.isPumpRotor) {
            obj.rotation.z += rawDt * (sim.maxDepthCm > 1 ? 14 : 2.5);
          }
          if (obj.userData.isPumpJet) {
            obj.visible = sim.maxDepthCm > 1.2;
          }
          if (obj.userData.isBasinGauge) {
            const fill = Math.max(0.06, slot.storedWaterCm / Math.max(1, TOOLS.basin.basinCapacityCm));
            obj.scale.y = fill;
            obj.position.y = 0.55 + (fill * 1.25) / 2;
          }
          if (obj.userData.isBasinWater) {
            const fill = Math.max(0.05, slot.storedWaterCm / Math.max(1, TOOLS.basin.basinCapacityCm));
            obj.scale.y = fill;
            obj.position.y = -2.05 + (fill * 1.7) / 2;
          }
        });
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
