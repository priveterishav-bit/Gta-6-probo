import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { applyCharacterAnimation } from './animator';
import { GameAudio } from './audio';
import { buildIndianCity, type CityBuildResult } from './cityBuilder';
import {
  ATMOSPHERE_PRESETS,
  LANE_OFFSET,
  MISSION_SPOTS,
  RADIO_LABELS,
  REPAIR_BAY,
  ROAD_X_COORDS,
  ROAD_Z_COORDS,
  SEA_EDGE_Z,
  STUNT_RAMPS,
  VEHICLE_SPECS,
  WEAPON_SPECS,
  WORLD_EVENT_SPOTS,
} from './constants';
import { FractureSystem } from './fracture';
import {
  createHumanoidRig,
  createRandomNpc,
  createVehicleRig,
  type HumanoidRig,
  type VehicleRig,
} from './models';
import { ParticleSystem } from './particles';
import { GtaColorGradingShader } from './shaders';
import {
  buildHdriSkyTexture,
  createProceduralTextures,
  type ProceduralTextureLibrary,
} from './textures';
import {
  BIOME_DEFS,
  ROAD_STEP,
  WorldStreamer,
  chunkCenter,
  findNearestBiomeChunk,
  getBiomeAtChunk,
  getSectorName,
  worldToChunk,
} from './worldStreamer';
import type {
  AtmosphereMode,
  BiomeId,
  CameraMode,
  CharacterAnimState,
  CheatAction,
  ControlInput,
  EmoteId,
  GamePhase,
  HudSnapshot,
  InventoryState,
  MinimapBlip,
  MissionTarget,
  PersistedStats,
  ProtagonistId,
  RadioStation,
  TrainerState,
  VehicleKind,
  WeaponId,
  WorldEventInfo,
} from './types';

interface VehicleEntity {
  id: number;
  kind: VehicleKind;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  vy: number;
  heading: number;
  speed: number;
  lateralSpeed: number;
  steerAngle: number;
  wheelSpin: number;
  roll: number;
  pitch: number;
  isAi: boolean;
  aiAxis: 'x' | 'z';
  aiDir: 1 | -1;
  aiCoord: number;
  aiSpeed: number;
  isPolice: boolean;
  hornTimer: number;
}

interface NpcEntity {
  rig: HumanoidRig;
  x: number;
  z: number;
  heading: number;
  speed: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  phase: number;
  scaredTimer: number;
  vx: number;
  vz: number;
  stationaryMode?: 'none' | 'talk' | 'phone';
}

const STORAGE_KEY = 'bharat_vice_save_v1';

// Module-level reusable math helpers (zero GC inside animation loop)
const _camTarget = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function loadPersistedStats(): PersistedStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<PersistedStats>;
      return {
        cash: typeof p.cash === 'number' ? p.cash : 2500,
        bestCash: typeof p.bestCash === 'number' ? p.bestCash : 2500,
        missions: typeof p.missions === 'number' ? p.missions : 0,
        muted: Boolean(p.muted),
        atmosphere:
          p.atmosphere && p.atmosphere in ATMOSPHERE_PRESETS
            ? p.atmosphere
            : 'golden',
        showTouchControls:
          typeof p.showTouchControls === 'boolean'
            ? p.showTouchControls
            : typeof window !== 'undefined' &&
              ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 900),
        touchLayout: p.touchLayout === 'arrows' ? 'arrows' : 'joystick',
        protagonist:
          p.protagonist === 'meera' || p.protagonist === 'cyber' ? p.protagonist : 'aarav',
        radio:
          p.radio === 'mumbai_bass' || p.radio === 'vice_synth' ? p.radio : 'off',
        worldSeed: typeof p.worldSeed === 'number' ? p.worldSeed : 2087,
        discoveredKeys: Array.isArray(p.discoveredKeys) ? p.discoveredKeys.slice(0, 400) : [],
      };
    }
  } catch {
    // ignore storage failures
  }
  const isTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 900);
  return {
    cash: 2500,
    bestCash: 2500,
    missions: 0,
    muted: false,
    atmosphere: 'golden',
    showTouchControls: isTouch,
    touchLayout: 'joystick',
    protagonist: 'aarav',
    radio: 'off',
    worldSeed: 2087,
    discoveredKeys: [],
  };
}

export function savePersistedStats(stats: PersistedStats): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage failures
  }
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class BharatViceEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private envTex: THREE.Texture | null = null;
  private skyTex: THREE.CanvasTexture | null = null;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  private textures: ProceduralTextureLibrary;
  private city: CityBuildResult;
  private worldStreamer!: WorldStreamer;
  private worldSeed = 2087;
  private currentBiome: BiomeId = 'mumbai';
  private biomeLabel = 'Mumbai Metropolis';
  private chunkX = 0;
  private chunkZ = 0;
  private targetFogColor = new THREE.Color(0xebd0a8);
  private targetFogDensity = 0.0029;
  private particles: ParticleSystem;
  private fracture: FractureSystem;
  private headLightDyn: THREE.PointLight;
  private sirenLightDyn: THREE.PointLight;
  private carDamage = 0;
  private bestSpeedKmh = 0;
  private audio = new GameAudio();

  private playerRig: HumanoidRig;
  private player = {
    x: 0,
    y: 0,
    z: 70,
    vy: 0,
    heading: Math.PI,
    walkPhase: 0,
    grounded: true,
    inVehicle: null as VehicleEntity | null,
    health: 100,
    armor: 50,
    nitro: 100,
    slowMoEnergy: 100,
    slowMo: false,
    wanted: 0,
    wantedDecayTimer: 0,
    cash: 2500,
    bestCash: 2500,
    missions: 0,
    driftScore: 0,
    coyoteTimer: 0,
    jumpBuffer: 0,
  };

  private vehicles: VehicleEntity[] = [];
  private nextVehicleId = 100;
  private npcs: NpcEntity[] = [];
  private missionBeacon: THREE.Group;
  private missionIndex = 0;
  private currentMission: MissionTarget;
  private eventBeacon: THREE.Group;
  private eventIndex = 0;
  private activeEvent: WorldEventInfo;
  private protagonist: ProtagonistId = 'aarav';
  private animState: CharacterAnimState = 'idle';
  private activeEmote: EmoteId | null = null;
  private climbPrompt: string | null = null;
  private climbing = false;
  private orbitYaw = 0.55;
  private orbitPitch = 0.24;
  private orbitDist = 7.4;
  private orbitTurntable = false;
  private orbitDragging = false;
  private orbitLastX = 0;
  private orbitLastY = 0;
  private crouching = false;
  private dodgeTimer = 0;
  private dodgeDuration = 0.48;
  private dodgeDirX = 0;
  private dodgeDirZ = 1;
  private attackTimer = 0;
  private attackDuration = 0.36;
  private landTimer = 0;
  private lastLandingHard = false;
  private wheelOpen = false;
  private mapOpen = false;
  private trainerOpen = false;
  private trainer: TrainerState = {
    godMode: false,
    infiniteAmmo: false,
    infiniteNitro: false,
    neverWanted: false,
    megaJump: false,
    jetpack: false,
    carsFly: false,
    perfectHandling: false,
    riotMode: false,
    gameSpeed: 1.0,
    cheatsUsed: 0,
  };
  private eagleEye = false;
  private eagleEyeTimer = 0;
  private radio: RadioStation = 'off';
  private fireCooldown = 0;
  private inventory: InventoryState = {
    traumaKits: 2,
    chai: 3,
    jammers: 2,
    activeWeapon: 'pistol',
    ammo: {
      fists: 999,
      bat: 999,
      pistol: 48,
      smg: 96,
      rifle: 120,
      sniper: 24,
      shotgun: 18,
      rocket: 8,
      jammer: 3,
    },
  };

  private phase: GamePhase = 'title';
  private atmosphere: AtmosphereMode = 'golden';
  private cameraMode: CameraMode = 'chase';
  private muted = false;
  private toast: string | null = null;
  private toastTimer = 0;

  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private elapsed = 0;
  private titleAngle = 0.25;
  private hudEmitAccum = 0;
  private fpsSamples = 0;
  private fpsTimer = 0;
  private fps = 60;

  private keys = new Set<string>();
  private touchInput: ControlInput = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    brake: false,
    jumpPressed: false,
    enterPressed: false,
    horn: false,
    cameraPressed: false,
    slowMoPressed: false,
    fire: false,
    crouch: false,
  };
  private pendingEnter = false;
  private pendingJump = false;
  private pendingCam = false;
  private pendingSlowMo = false;
  private pendingDodge = false;

  private frameId = 0;
  private lastTime = 0;
  private disposed = false;
  private currentCamPos = new THREE.Vector3(0, 12, 92);
  private currentLookAt = new THREE.Vector3(0, 2, 70);

  constructor(
    container: HTMLElement,
    initialStats: PersistedStats,
    onHudUpdate: (snap: HudSnapshot) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    this.player.cash = initialStats.cash;
    this.player.bestCash = initialStats.bestCash;
    this.player.missions = initialStats.missions;
    this.muted = initialStats.muted;
    this.atmosphere = initialStats.atmosphere;
    this.protagonist = initialStats.protagonist;
    this.radio = initialStats.radio;
    this.audio.setMuted(this.muted);
    this.audio.setRadio(this.radio);

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75),
    );
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    // 2. Scene & Camera
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xebd0a8, 0.0029);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.25,
      580,
    );
    this.camera.position.copy(this.currentCamPos);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();

    // 3. Lights (Warm Sun Key + Cool Sky Hemi + Subtle Back Rim)
    this.hemiLight = new THREE.HemisphereLight(0x9ac6ec, 0x7c5c3e, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd79e, 2.8);
    this.sunLight.position.set(-120, 72, 135);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.rimLight.position.set(100, 45, -120);
    this.scene.add(this.rimLight);

    // 4. Procedural PBR Textures + Core City + Infinite World Streamer + Particles
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.city = buildIndianCity(this.textures, this.isSoftwareGl);
    this.scene.add(this.city.group);

    this.worldSeed = initialStats.worldSeed ?? 2087;
    this.worldStreamer = new WorldStreamer(
      this.textures,
      this.worldSeed,
      initialStats.discoveredKeys ?? [],
      (info, isNew) => {
        const biomeChanged = info.biome !== this.currentBiome;
        this.currentBiome = info.biome;
        this.biomeLabel = BIOME_DEFS[info.biome].label;
        this.chunkX = info.cx;
        this.chunkZ = info.cz;
        this.particles.setDustColor(BIOME_DEFS[info.biome].dustColor);
        if (isNew && this.phase === 'playing') {
          this.player.cash += 250;
          if (this.player.cash > this.player.bestCash) this.player.bestCash = this.player.cash;
          this.audio.playCashChime();
          this.showToast(
            biomeChanged
              ? `NEW BIOME · ${this.biomeLabel} (+₹250)`
              : `Discovered ${info.name} (+₹250)`,
          );
          this.persist();
        } else if (biomeChanged && this.phase === 'playing') {
          this.showToast(`Entering ${this.biomeLabel} · ${info.name}`);
        }
      },
    );
    this.scene.add(this.worldStreamer.group);
    this.worldStreamer.preloadAround(this.player.x, this.player.z);

    this.particles = new ParticleSystem(this.textures.softParticleMap);
    this.scene.add(this.particles.group);

    this.fracture = new FractureSystem();
    this.scene.add(this.fracture.group);

    // Dynamic headlight & police siren real-time lights (single fast pair for 60FPS WebGL)
    this.headLightDyn = new THREE.PointLight(0xeef6ff, 0, 28, 1.5);
    this.headLightDyn.position.set(0, 1.2, 0);
    this.scene.add(this.headLightDyn);

    this.sirenLightDyn = new THREE.PointLight(0xef4444, 0, 24, 1.6);
    this.sirenLightDyn.position.set(0, 2.2, 0);
    this.scene.add(this.sirenLightDyn);

    // 5. Player protagonist
    this.playerRig = createHumanoidRig(this.getProtagonistPalette(this.protagonist), this.textures.contactShadowMap);
    this.playerRig.root.position.set(this.player.x, 0, this.player.z);
    this.scene.add(this.playerRig.root);

    // 6. Mission beacon marker
    this.missionBeacon = new THREE.Group();
    const mRingGeo = new THREE.RingGeometry(2.8, 3.6, 32);
    mRingGeo.rotateX(-Math.PI / 2);
    const mRing = new THREE.Mesh(
      mRingGeo,
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    mRing.position.y = 0.12;
    this.missionBeacon.add(mRing);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.2, 42, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    beam.position.y = 21;
    this.missionBeacon.add(beam);
    this.scene.add(this.missionBeacon);

    this.currentMission = { id: 1, ...MISSION_SPOTS[0] };
    this.missionBeacon.position.set(this.currentMission.x, 0, this.currentMission.z);

    // Random World Event glowing magenta/cyan beacon
    this.eventBeacon = new THREE.Group();
    const eRingGeo = new THREE.RingGeometry(2.3, 3.0, 28);
    eRingGeo.rotateX(-Math.PI / 2);
    const eRing = new THREE.Mesh(
      eRingGeo,
      new THREE.MeshBasicMaterial({ color: 0xe879f9, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    eRing.position.y = 0.14;
    this.eventBeacon.add(eRing);
    const eBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 1.3, 28, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xd946ef,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    eBeam.position.y = 14;
    this.eventBeacon.add(eBeam);
    this.scene.add(this.eventBeacon);
    this.activeEvent = { id: 1, ...WORLD_EVENT_SPOTS[0] };
    this.eventBeacon.position.set(this.activeEvent.x, 0, this.activeEvent.z);

    // 7. Spawn Indian Vehicles (parked showcase hero cars near player + live AI traffic)
    this.spawnInitialWorld();

    // 8. Post-Processing Color Grading Pipeline (GPU only)
    if (!this.isSoftwareGl) {
      try {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.max(2, w / 2), Math.max(2, h / 2)), 0.28, 0.45, 0.86);
        this.composer.addPass(this.bloomPass);
        this.composer.addPass(new OutputPass());
        this.gradePass = new ShaderPass(GtaColorGradingShader);
        this.composer.addPass(this.gradePass);
      } catch {
        this.composer = null;
        this.bloomPass = null;
        this.gradePass = null;
      }
    }

    // Apply initial atmosphere & HDRI environment
    this.applyAtmosphere(this.atmosphere);

    // Events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handleOrbitDown);
    window.addEventListener('pointermove', this.handleOrbitMove);
    window.addEventListener('pointerup', this.handleOrbitUp);
    dom.addEventListener('wheel', this.handleOrbitWheel, { passive: true });

    this.lastTime = performance.now();
    this.emitHud();
    this.tick();
  }

  private spawnInitialWorld(): void {
    // Hero parked vehicles near Marine Drive spawn so player can hop in immediately
    const parked: Array<{ kind: VehicleKind; x: number; z: number; heading: number; color?: number }> = [
      { kind: 'hypercar', x: -7, z: 74, heading: Math.PI / 2, color: 0x111827 },
      { kind: 'auto_blue', x: 7, z: 74, heading: -Math.PI / 2 },
      { kind: 'gt', x: -16, z: 74, heading: Math.PI / 2, color: 0x65a30d },
      { kind: 'pickup', x: 16, z: 68, heading: -0.55, color: 0x1c1917 },
      { kind: 'bike', x: -13, z: 65, heading: 0.4, color: 0x0284c7 },
      { kind: 'auto', x: 14, z: 76, heading: -Math.PI / 2 },
      { kind: 'taxi', x: 24, z: 75, heading: Math.PI / 2 },
    ];
    let vid = 1;
    for (const p of parked) {
      const rig = createVehicleRig(p.kind, this.textures.contactShadowMap, p.color, this.textures.flakeBumpMap);
      rig.root.position.set(p.x, 0, p.z);
      rig.root.rotation.y = p.heading;
      this.scene.add(rig.root);
      this.vehicles.push({
        id: vid++,
        kind: p.kind,
        rig,
        x: p.x,
        y: 0,
        z: p.z,
        vy: 0,
        heading: p.heading,
        speed: 0,
        lateralSpeed: 0,
        steerAngle: 0,
        wheelSpin: 0,
        roll: 0,
        pitch: 0,
        isAi: false,
        aiAxis: 'x',
        aiDir: 1,
        aiCoord: 80,
        aiSpeed: 0,
        isPolice: false,
        hornTimer: 0,
      });
    }

    // Living AI Indian traffic cruising all boulevards
    const aiKinds: VehicleKind[] = ['taxi', 'auto', 'auto_blue', 'suv', 'gt', 'bus', 'truck', 'pickup', 'bike', 'taxi'];
    const suvColors = [0xf8fafc, 0x334155, 0xb45309, 0x0f766e];
    for (let i = 0; i < 18; i++) {
      const kind = aiKinds[i % aiKinds.length];
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const roadCoord = axis === 'x'
        ? ROAD_Z_COORDS[i % ROAD_Z_COORDS.length]
        : ROAD_X_COORDS[i % ROAD_X_COORDS.length];
      const lanePos = roadCoord + (dir === 1 ? LANE_OFFSET : -LANE_OFFSET);
      const along = -130 + ((i * 53) % 240);
      const x = axis === 'x' ? along : lanePos;
      const z = axis === 'x' ? lanePos : along;
      const heading = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : dir === 1 ? 0 : Math.PI;
      const customColor = kind === 'suv' ? suvColors[i % suvColors.length] : undefined;

      const rig = createVehicleRig(kind, this.textures.contactShadowMap, customColor, this.textures.flakeBumpMap);
      rig.root.position.set(x, 0, z);
      rig.root.rotation.y = heading;
      this.scene.add(rig.root);
      this.vehicles.push({
        id: vid++,
        kind,
        rig,
        x,
        y: 0,
        z,
        vy: 0,
        heading,
        speed: 9 + (i % 4) * 2.2,
        lateralSpeed: 0,
        steerAngle: 0,
        wheelSpin: 0,
        roll: 0,
        pitch: 0,
        isAi: true,
        aiAxis: axis,
        aiDir: dir,
        aiCoord: roadCoord,
        aiSpeed: 9.5 + (i % 5) * 1.9,
        isPolice: false,
        hornTimer: 0,
      });
    }

    // 2 Police Interceptors patrolling roads (chase when Wanted > 0)
    for (let i = 0; i < 2; i++) {
      const axis: 'x' | 'z' = i === 0 ? 'x' : 'z';
      const roadCoord = i === 0 ? -40 : 40;
      const x = axis === 'x' ? -60 + i * 80 : roadCoord + LANE_OFFSET;
      const z = axis === 'x' ? roadCoord - LANE_OFFSET : -20;
      const heading = axis === 'x' ? Math.PI / 2 : 0;
      const rig = createVehicleRig('police', this.textures.contactShadowMap, undefined, this.textures.flakeBumpMap);
      rig.root.position.set(x, 0, z);
      rig.root.rotation.y = heading;
      this.scene.add(rig.root);
      this.vehicles.push({
        id: vid++,
        kind: 'police',
        rig,
        x,
        y: 0,
        z,
        vy: 0,
        heading,
        speed: 11,
        lateralSpeed: 0,
        steerAngle: 0,
        wheelSpin: 0,
        roll: 0,
        pitch: 0,
        isAi: true,
        aiAxis: axis,
        aiDir: 1,
        aiCoord: roadCoord,
        aiSpeed: 12,
        isPolice: true,
        hornTimer: 0,
      });
    }

    // 26 Articulated diverse NPC pedestrians (walking, talking, checking phone)
    for (let i = 0; i < 26; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const side = i % 3 === 0 ? 10.6 : -10.6;
      const roadCoord = axis === 'x'
        ? ROAD_Z_COORDS[i % ROAD_Z_COORDS.length]
        : ROAD_X_COORDS[i % ROAD_X_COORDS.length];
      const along = -140 + ((i * 39) % 240);
      const x = axis === 'x' ? along : roadCoord + side;
      const z = axis === 'x' ? roadCoord + side : along;
      const rig = createRandomNpc(this.textures.contactShadowMap, i);
      rig.root.position.set(x, 0, z);
      this.scene.add(rig.root);
      const stationaryMode: 'none' | 'talk' | 'phone' =
        i % 7 === 0 ? 'phone' : i % 6 === 0 ? 'talk' : 'none';
      const speedMult = rig.archetype === 'kid' ? 1.25 : rig.archetype === 'elder' ? 0.62 : 1.0;
      this.npcs.push({
        rig,
        x,
        z,
        heading: axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : dir === 1 ? 0 : Math.PI,
        speed: (1.5 + (i % 4) * 0.22) * speedMult,
        axis,
        dir,
        phase: Math.random() * Math.PI * 2,
        scaredTimer: 0,
        vx: 0,
        vz: 0,
        stationaryMode,
      });
    }
  }

  private getProtagonistPalette(id: ProtagonistId) {
    if (id === 'meera') {
      return { shirt: 0xc026d3, pants: 0x111827, skin: 0xc18a65, style: 'casual' as const, isPlayer: true, weight: 0.92 };
    }
    if (id === 'cyber') {
      return { shirt: 0xcbd5e1, pants: 0x1e293b, skin: 0xb67b56, style: 'cyber' as const, isPlayer: true, weight: 0.95 };
    }
    return { shirt: 0xd97706, pants: 0x1e293b, skin: 0xb67b56, style: 'casual' as const, isPlayer: true, weight: 1.0 };
  }

  public applyAtmosphere(mode: AtmosphereMode): void {
    this.atmosphere = mode;
    const p = ATMOSPHERE_PRESETS[mode];

    // Procedural HDRI Sky + Environment Map for metallic PBR reflections
    const newSky = buildHdriSkyTexture(p);
    const newEnv = this.pmrem.fromEquirectangular(newSky).texture;
    if (this.skyTex) this.skyTex.dispose();
    if (this.envTex) this.envTex.dispose();
    this.skyTex = newSky;
    this.envTex = newEnv;
    this.scene.background = newSky;
    this.scene.environment = newEnv;

    this.fog.color.setHex(p.fogColor);
    this.fog.density = p.fogDensity;

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.set(...p.sunPos);

    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    this.renderer.toneMappingExposure = p.exposure;

    for (const m of this.city.lampBulbMats) {
      m.emissiveIntensity = p.lampIntensity;
    }
    const coneAlpha = mode === 'night' ? 0.22 : mode === 'monsoon' ? 0.14 : mode === 'sunset' ? 0.1 : 0.0;
    for (const cm of this.city.streetLightConeMats) {
      cm.uniforms.uOpacity.value = coneAlpha;
    }
    // Dynamic Wet-Surface Shading on road materials (rain-slicked specular shine at night/monsoon)
    const wetRough = mode === 'monsoon' ? 0.2 : mode === 'night' ? 0.26 : mode === 'sunset' ? 0.56 : 0.84;
    const wetMetal = mode === 'monsoon' ? 0.62 : mode === 'night' ? 0.56 : mode === 'sunset' ? 0.28 : 0.16;
    for (const rm of this.city.roadMats) {
      rm.roughness = wetRough;
      rm.metalness = wetMetal;
      rm.needsUpdate = true;
    }
    for (const sm of this.city.sunShaftMats) {
      sm.uniforms.uColor.value.setHex(p.sunColor);
      sm.uniforms.uOpacity.value = p.shaftOpacity;
    }
    this.particles.setRain(p.rainActive);

    if (this.bloomPass) {
      this.bloomPass.strength = p.bloomStrength;
    }
    if (this.gradePass) {
      this.gradePass.uniforms.uWarmth.value.set(...p.gradeWarmth);
      this.gradePass.uniforms.uShadowTint.value.set(...p.gradeShadow);
      this.gradePass.uniforms.uSaturation.value = p.saturation;
      this.gradePass.uniforms.uContrast.value = p.contrast;
      this.gradePass.uniforms.uGrain.value = p.grain;
    }

    this.emitHud();
  }

  public startGame(): void {
    this.audio.unlock();
    if (this.phase === 'wasted') {
      this.respawnPlayer();
    }
    this.phase = 'playing';
    this.showToast('Drive to the golden beacon · Press E / button to steal any ride');
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keys.clear();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public respawnPlayer(): void {
    this.player.inVehicle = null;
    this.player.x = 0;
    this.player.y = 0;
    this.player.z = 70;
    this.player.vy = 0;
    this.player.heading = Math.PI;
    this.player.health = 100;
    this.player.armor = 50;
    this.player.nitro = 100;
    this.player.wanted = 0;
    this.player.slowMo = false;
    this.player.slowMoEnergy = 100;
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.player.x, 0, this.player.z);
    this.phase = 'playing';
    this.showToast('Respawned at Marine Promenade');
    this.emitHud();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.audio.setMuted(muted);
    this.emitHud();
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'close', 'aim', 'hood', 'top', 'orbit'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    if (next === 'orbit') {
      this.orbitYaw = this.player.heading + 0.65;
      this.orbitPitch = 0.22;
      this.orbitDist = this.player.inVehicle ? 7.6 : 4.2;
      this.showToast('Camera: 360° ORBIT (Drag / Scroll)');
    } else {
      this.showToast(`Camera: ${next === 'aim' ? 'RE4 AIM' : next.toUpperCase()}`);
    }
    this.emitHud();
  }

  public setEmote(emote: EmoteId | null): void {
    if (this.player.inVehicle && emote !== null) {
      this.showToast('Exit vehicle to perform emotes');
      return;
    }
    this.activeEmote = emote;
    if (emote) {
      this.crouching = false;
      this.climbing = false;
      this.animState = 'emote';
      this.showToast(`Emote: ${emote.toUpperCase()}`);
    }
    this.emitHud();
  }

  public toggleOrbitCamera(): void {
    if (this.cameraMode === 'orbit') {
      this.cameraMode = 'chase';
      this.orbitTurntable = false;
      this.showToast('Camera: CHASE');
    } else {
      this.cameraMode = 'orbit';
      this.orbitYaw = this.player.heading + 0.65;
      this.orbitPitch = 0.22;
      this.orbitDist = this.player.inVehicle ? 7.6 : 4.2;
      this.showToast('Camera: 360° ORBIT · Drag to spin, Scroll to zoom');
    }
    this.emitHud();
  }

  public toggleOrbitTurntable(): void {
    this.cameraMode = 'orbit';
    this.orbitTurntable = !this.orbitTurntable;
    this.showToast(this.orbitTurntable ? 'Turntable 360°: ON' : 'Turntable 360°: OFF');
    this.emitHud();
  }

  public setOrbitPreset(angleDeg: number): void {
    this.cameraMode = 'orbit';
    this.orbitTurntable = false;
    this.orbitYaw = this.player.heading + THREE.MathUtils.degToRad(angleDeg);
    this.orbitPitch = angleDeg === 270 ? 0.16 : 0.22;
    this.orbitDist = this.player.inVehicle ? 7.2 : 4.0;
    this.emitHud();
  }

  public toggleSlowMo(): void {
    if (!this.player.slowMo && this.player.slowMoEnergy < 12) return;
    this.player.slowMo = !this.player.slowMo;
    this.emitHud();
  }

  public switchProtagonist(): void {
    this.audio.unlock();
    const order: ProtagonistId[] = ['aarav', 'meera', 'cyber'];
    this.protagonist = order[(order.indexOf(this.protagonist) + 1) % order.length];
    const wasVisible = this.playerRig.root.visible;
    const pos = this.playerRig.root.position.clone();
    const rotY = this.playerRig.root.rotation.y;
    this.scene.remove(this.playerRig.root);
    this.playerRig = createHumanoidRig(this.getProtagonistPalette(this.protagonist), this.textures.contactShadowMap);
    this.playerRig.root.position.copy(pos);
    this.playerRig.root.rotation.y = rotY;
    this.playerRig.root.visible = wasVisible;
    this.scene.add(this.playerRig.root);
    this.audio.playDoorClick();
    this.showToast(
      this.protagonist === 'meera'
        ? 'Meera (Hacker) · +25% ₹ payouts & stealth'
        : this.protagonist === 'cyber'
          ? 'Cyber-Armor Suit · Agile sprint & titanium defense'
          : 'Aarav (Driver) · Faster accel & nitro boost',
    );
    this.persist();
    this.emitHud();
  }

  public setWheelOpen(open: boolean): void {
    this.audio.unlock();
    this.wheelOpen = open;
    if (open) {
      this.mapOpen = false;
      this.trainerOpen = false;
    }
    this.emitHud();
  }

  public setMapOpen(open: boolean): void {
    this.audio.unlock();
    this.mapOpen = open;
    if (open) {
      this.wheelOpen = false;
      this.trainerOpen = false;
    }
    this.emitHud();
  }

  public setTrainerOpen(open: boolean): void {
    this.audio.unlock();
    this.trainerOpen = open;
    if (open) {
      this.wheelOpen = false;
      this.mapOpen = false;
      this.keys.clear();
      this.touchInput.fire = false;
    }
    this.emitHud();
  }

  public setGameSpeed(speed: number): void {
    this.audio.unlock();
    const clamped = speed <= 0.65 ? 0.5 : speed >= 1.3 ? 1.6 : 1.0;
    this.trainer = {
      ...this.trainer,
      gameSpeed: clamped,
      cheatsUsed: this.trainer.cheatsUsed + 1,
    };
    this.audio.playDoorClick();
    this.showToast(`Game Speed: ${clamped.toFixed(1)}x`);
    this.emitHud();
  }

  public spawnVehicle(kind: VehicleKind): void {
    this.audio.unlock();
    const sinH = Math.sin(this.player.heading);
    const cosH = Math.cos(this.player.heading);
    const spawnDist = 6.8;
    const rawPos = this.resolveBuildingCollision(
      this.player.x + sinH * spawnDist,
      this.player.z + cosH * spawnDist,
      VEHICLE_SPECS[kind].width * 0.72,
    );
    const rig = createVehicleRig(kind, this.textures.contactShadowMap, undefined, this.textures.flakeBumpMap);
    rig.root.position.set(rawPos.x, 0.35, rawPos.z);
    rig.root.rotation.y = this.player.heading;
    this.scene.add(rig.root);

    this.vehicles.push({
      id: this.nextVehicleId++,
      kind,
      rig,
      x: rawPos.x,
      y: 0.35,
      z: rawPos.z,
      vy: 0,
      heading: this.player.heading,
      speed: 0,
      lateralSpeed: 0,
      steerAngle: 0,
      wheelSpin: 0,
      roll: 0,
      pitch: 0,
      isAi: false,
      aiAxis: 'x',
      aiDir: 1,
      aiCoord: rawPos.z,
      aiSpeed: 0,
      isPolice: kind === 'police',
      hornTimer: 0,
    });

    this.trainer = { ...this.trainer, cheatsUsed: this.trainer.cheatsUsed + 1 };
    this.particles.emitBurst(rawPos.x, 1.0, rawPos.z, 0xfbbf24, 18);
    this.audio.playCashChime();
    this.trainerOpen = false;
    this.showToast(`Spawned ${VEHICLE_SPECS[kind].name}`);
    this.emitHud();
  }

  public applyCheat(action: CheatAction): void {
    this.audio.unlock();
    let msg = 'Cheat Activated';
    let countUse = true;

    switch (action) {
      case 'thug_tools':
        this.inventory = {
          ...this.inventory,
          activeWeapon: 'pistol',
          ammo: {
            ...this.inventory.ammo,
            pistol: 99,
            smg: 150,
            shotgun: 30,
          },
        };
        msg = 'Thug Tool Kit Equipped';
        break;
      case 'pro_tools':
        this.inventory = {
          ...this.inventory,
          activeWeapon: 'rifle',
          ammo: {
            ...this.inventory.ammo,
            pistol: 120,
            smg: 240,
            rifle: 240,
            sniper: 40,
            shotgun: 48,
          },
        };
        msg = 'Pro Tool Kit · AK-47 & Sniper Ready';
        break;
      case 'nutter_tools':
        this.inventory = {
          ...this.inventory,
          activeWeapon: 'rocket',
          jammers: Math.max(this.inventory.jammers, 9),
          ammo: {
            ...this.inventory.ammo,
            pistol: 200,
            smg: 360,
            rifle: 360,
            sniper: 80,
            shotgun: 80,
            rocket: 25,
            jammer: 9,
          },
        };
        msg = 'Heavy Arsenal · RPG Launcher Equipped';
        break;
      case 'health_armor_cash':
        this.player.health = 100;
        this.player.armor = 100;
        this.player.cash += 250000;
        if (this.player.cash > this.player.bestCash) this.player.bestCash = this.player.cash;
        this.persist();
        msg = 'Full HP, Full Armor & +₹250,000';
        break;
      case 'cash_500k':
        this.player.cash += 500000;
        if (this.player.cash > this.player.bestCash) this.player.bestCash = this.player.cash;
        this.persist();
        msg = '+₹500,000 Wired to Account';
        break;
      case 'god_mode': {
        const next = !this.trainer.godMode;
        this.trainer = { ...this.trainer, godMode: next };
        if (next) {
          this.player.health = 100;
          this.player.armor = 100;
        }
        msg = next ? 'God Mode ON · Invulnerable' : 'God Mode OFF';
        break;
      }
      case 'inf_ammo': {
        const next = !this.trainer.infiniteAmmo;
        this.trainer = { ...this.trainer, infiniteAmmo: next };
        if (next) {
          this.inventory = {
            ...this.inventory,
            ammo: {
              ...this.inventory.ammo,
              pistol: Math.max(this.inventory.ammo.pistol, 99),
              smg: Math.max(this.inventory.ammo.smg, 180),
              rifle: Math.max(this.inventory.ammo.rifle, 180),
              sniper: Math.max(this.inventory.ammo.sniper, 40),
              shotgun: Math.max(this.inventory.ammo.shotgun, 40),
              rocket: Math.max(this.inventory.ammo.rocket, 15),
            },
          };
        }
        msg = next ? 'Infinite Ammo ON' : 'Infinite Ammo OFF';
        break;
      }
      case 'jetpack': {
        const next = !this.trainer.jetpack;
        this.trainer = { ...this.trainer, jetpack: next };
        msg = next ? 'Jetpack ON · Hold Space on foot to fly' : 'Jetpack OFF';
        break;
      }
      case 'mega_jump': {
        const next = !this.trainer.megaJump;
        this.trainer = { ...this.trainer, megaJump: next };
        msg = next ? 'Mega Jump ON' : 'Mega Jump OFF';
        break;
      }
      case 'wanted_up':
        this.trainer = { ...this.trainer, neverWanted: false };
        this.player.wanted = Math.min(6, this.player.wanted + 2);
        this.player.wantedDecayTimer = 0;
        msg = `Wanted Level: ${this.player.wanted} Stars`;
        break;
      case 'wanted_clear':
        this.player.wanted = 0;
        this.player.wantedDecayTimer = 0;
        msg = 'Wanted Level Cleared';
        break;
      case 'wanted_six':
        this.trainer = { ...this.trainer, neverWanted: false };
        this.player.wanted = 6;
        this.player.wantedDecayTimer = 0;
        msg = '6-Star Maximum Lockdown!';
        break;
      case 'never_wanted': {
        const next = !this.trainer.neverWanted;
        this.trainer = { ...this.trainer, neverWanted: next };
        if (next) {
          this.player.wanted = 0;
          this.player.wantedDecayTimer = 0;
        }
        msg = next ? 'Never Wanted ON' : 'Never Wanted OFF';
        break;
      }
      case 'blow_up_all': {
        let blasted = 0;
        for (const v of this.vehicles) {
          if (v === this.player.inVehicle) continue;
          const dx = v.x - this.player.x;
          const dz = v.z - this.player.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 75) {
            blasted++;
            this.particles.emitBurst(v.x, v.y + 1.2, v.z, 0xff6b00, 16);
            this.particles.emitBurst(v.x, v.y + 1.8, v.z, 0xfbbf24, 10);
            const nx = dist > 0.1 ? dx / dist : 1;
            const nz = dist > 0.1 ? dz / dist : 0;
            v.x += nx * 2.2;
            v.z += nz * 2.2;
            v.y = 0.9;
            v.vy = 7.5;
            v.speed = 0;
          }
        }
        this.audio.playWeapon('rocket');
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.78);
        this.hitstopTimer = 0.05;
        msg = `Detonated ${blasted} Nearby Vehicles`;
        break;
      }
      case 'cars_fly': {
        const next = !this.trainer.carsFly;
        this.trainer = { ...this.trainer, carsFly: next };
        msg = next ? 'Flying Cars ON · Hold Brake/Space or drive fast' : 'Flying Cars OFF';
        break;
      }
      case 'perfect_handling': {
        const next = !this.trainer.perfectHandling;
        this.trainer = { ...this.trainer, perfectHandling: next };
        msg = next ? 'Perfect Handling ON' : 'Perfect Handling OFF';
        break;
      }
      case 'inf_nitro': {
        const next = !this.trainer.infiniteNitro;
        this.trainer = { ...this.trainer, infiniteNitro: next };
        if (next) this.player.nitro = 100;
        msg = next ? 'Infinite Nitro ON' : 'Infinite Nitro OFF';
        break;
      }
      case 'flip_car': {
        const v = this.player.inVehicle;
        if (v) {
          v.y = Math.max(v.y, 0.45);
          v.vy = 6.5;
          v.roll = 0;
          v.pitch = 0;
          v.speed *= 0.5;
          this.particles.emitBurst(v.x, v.y + 0.6, v.z, 0x38bdf8, 12);
          msg = 'Vehicle Flipped Upright';
        } else {
          msg = 'Enter a vehicle first to flip it';
          countUse = false;
        }
        break;
      }
      case 'repaint_car': {
        const v = this.player.inVehicle;
        if (v) {
          const palette = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0xa855f7, 0xec4899, 0x14b8a6, 0xf8fafc, 0x111827];
          const chosen = palette[Math.floor(Math.random() * palette.length)];
          const primaryHex = VEHICLE_SPECS[v.kind].color;
          v.rig.bodyTilt.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh) return;
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (mat && mat.color && !mat.transparent && mat.emissiveIntensity < 0.5) {
              if (mat.color.getHex() !== 0x111827 || primaryHex === 0x111827) {
                if (mat.metalness >= 0.25 || mat.roughness <= 0.55) {
                  mat.color.setHex(chosen);
                }
              }
            }
          });
          this.particles.emitBurst(v.x, v.y + 1.0, v.z, chosen, 14);
          msg = 'Custom Paint Applied';
        } else {
          msg = 'Enter a vehicle first to repaint it';
          countUse = false;
        }
        break;
      }
      case 'riot_mode': {
        const next = !this.trainer.riotMode;
        this.trainer = { ...this.trainer, riotMode: next };
        if (next) {
          for (const npc of this.npcs) {
            npc.scaredTimer = 6.0;
            const ang = Math.random() * Math.PI * 2;
            npc.vx = Math.sin(ang) * 6.0;
            npc.vz = Math.cos(ang) * 6.0;
          }
        }
        msg = next ? 'Riot Mode ON · City in Chaos' : 'Riot Mode OFF';
        break;
      }
      case 'reset_cheats':
        this.trainer = {
          godMode: false,
          infiniteAmmo: false,
          infiniteNitro: false,
          neverWanted: false,
          megaJump: false,
          jetpack: false,
          carsFly: false,
          perfectHandling: false,
          riotMode: false,
          gameSpeed: 1.0,
          cheatsUsed: this.trainer.cheatsUsed,
        };
        countUse = false;
        msg = 'All Cheats Reset to Normal';
        break;
    }

    if (countUse) {
      this.trainer = { ...this.trainer, cheatsUsed: this.trainer.cheatsUsed + 1 };
    }
    this.audio.playCashChime();
    this.showToast(msg);
    this.emitHud();
  }

  private applyDamage(amount: number): void {
    if (this.trainer.godMode || amount <= 0) return;
    let rem = amount;
    if (this.player.armor > 0) {
      const absorbed = Math.min(this.player.armor, rem);
      this.player.armor = Math.max(0, this.player.armor - absorbed);
      rem -= absorbed;
    }
    if (rem > 0) {
      this.player.health = Math.max(0, this.player.health - rem);
    }
  }

  public warpToBiome(biome: BiomeId): void {
    const target = findNearestBiomeChunk(this.chunkX, this.chunkZ, biome, this.worldSeed);
    this.warpToChunk(target.cx, target.cz);
  }

  public warpToChunk(cx: number, cz: number): void {
    this.audio.unlock();
    const center = chunkCenter(cx, cz);
    // Land cleanly on the stitched north-south avenue inside the target chunk
    const x = center.x - 40;
    const z = center.z - 40;
    this.worldStreamer.preloadAround(x, z);
    this.fastTravel(x, z, `${getSectorName(cx, cz, getBiomeAtChunk(cx, cz, this.worldSeed), this.worldSeed)}`);
    this.relocateMissionNearPlayer(x, z);
    this.relocateEventNearPlayer(x, z);
  }

  private relocateMissionNearPlayer(px: number, pz: number): void {
    const rx = Math.round((px + 40) / ROAD_STEP) * ROAD_STEP - 40 + (Math.random() > 0.5 ? 160 : -160);
    const rz = Math.round((pz + 40) / ROAD_STEP) * ROAD_STEP - 40 + (Math.random() > 0.5 ? 80 : -160);
    const biome = getBiomeAtChunk(worldToChunk(rx, rz).cx, worldToChunk(rx, rz).cz, this.worldSeed);
    const titles: Record<BiomeId, string> = {
      mumbai: 'Marine Express Drop',
      vice_coast: 'Vice Causeway Run',
      desert: 'Dune Convoy Stash',
      snow: 'Frost Pass Supply',
      swamp: 'Delta Boat Pickup',
      cyber: 'Cyber Grid Data Run',
    };
    this.currentMission = {
      id: this.missionIndex + 1,
      title: titles[biome],
      x: rx,
      z: rz,
      reward: 1800 + Math.floor(Math.abs(px + pz) / 500) * 250,
      type: 'delivery',
    };
    this.missionBeacon.position.set(rx, 0, rz);
  }

  private relocateEventNearPlayer(px: number, pz: number): void {
    const rx = Math.round((px + 40) / ROAD_STEP) * ROAD_STEP - 40 + 80;
    const rz = Math.round((pz + 40) / ROAD_STEP) * ROAD_STEP - 40 - 80;
    this.activeEvent = {
      id: this.eventIndex + 1,
      title: 'Frontier Loot Drop',
      x: rx,
      z: rz,
      reward: 1650,
      type: 'loot',
    };
    this.eventBeacon.position.set(rx, 0, rz);
  }

  public fastTravel(x: number, z: number, label: string): void {
    this.audio.unlock();
    if (this.player.inVehicle) {
      const v = this.player.inVehicle;
      v.x = x;
      v.z = z;
      v.y = 0.25;
      v.vy = 0;
      v.speed = 0;
    }
    this.player.x = x;
    this.player.z = z;
    this.player.y = 0.1;
    this.player.vy = 0;
    this.playerRig.root.position.set(x, 0.1, z);
    this.worldStreamer.preloadAround(x, z);
    this.mapOpen = false;
    this.audio.playCashChime();
    this.showToast(`Fast Travel · ${label}`);
    this.emitHud();
  }

  public triggerDodge(): void {
    if (this.phase !== 'playing' || this.player.inVehicle || this.dodgeTimer > 0) return;
    this.audio.unlock();
    this.pendingDodge = true;
  }

  public toggleCrouch(): void {
    if (this.phase !== 'playing' || this.player.inVehicle) return;
    this.crouching = !this.crouching;
    this.emitHud();
  }

  public selectWeapon(weapon: WeaponId): void {
    this.audio.unlock();
    this.inventory = { ...this.inventory, activeWeapon: weapon };
    this.wheelOpen = false;
    this.showToast(`Equipped: ${WEAPON_SPECS[weapon].label}`);
    this.emitHud();
  }

  public useConsumable(kind: 'trauma' | 'chai' | 'jammer'): void {
    this.audio.unlock();
    if (kind === 'trauma') {
      if (this.inventory.traumaKits <= 0) {
        this.showToast('No Trauma Kits left');
      } else {
        this.inventory = { ...this.inventory, traumaKits: this.inventory.traumaKits - 1 };
        this.player.health = 100;
        this.audio.playCashChime();
        this.showToast('Trauma Kit used · Health 100%');
      }
    } else if (kind === 'chai') {
      if (this.inventory.chai <= 0) {
        this.showToast('No Cutting Chai left');
      } else {
        this.inventory = { ...this.inventory, chai: this.inventory.chai - 1 };
        this.player.slowMoEnergy = 100;
        this.player.nitro = 100;
        this.audio.playCashChime();
        this.showToast('Cutting Chai · Slow-Mo & Nitro refilled!');
      }
    } else if (kind === 'jammer') {
      if (this.inventory.jammers <= 0) {
        this.showToast('No Tracker Jammers left');
      } else {
        this.inventory = { ...this.inventory, jammers: this.inventory.jammers - 1 };
        this.player.wanted = Math.max(0, this.player.wanted - 2);
        this.audio.playWeapon('jammer');
        this.particles.emitBurst(this.player.x, this.player.y + 1.2, this.player.z, 0x38bdf8, 16);
        this.showToast('Tracker Jammer active · Police signal disrupted!');
      }
    }
    this.wheelOpen = false;
    this.emitHud();
  }

  public triggerEagleEye(): void {
    this.audio.unlock();
    this.eagleEye = !this.eagleEye;
    this.eagleEyeTimer = this.eagleEye ? 8.0 : 0;
    this.audio.playEagleEye();
    this.showToast(this.eagleEye ? 'Eagle Eye ON · Loot & threats highlighted' : 'Eagle Eye OFF');
    this.emitHud();
  }

  public cycleRadio(): void {
    this.audio.unlock();
    const order: RadioStation[] = ['off', 'mumbai_bass', 'vice_synth'];
    this.radio = order[(order.indexOf(this.radio) + 1) % order.length];
    this.audio.setRadio(this.radio);
    this.showToast(`FM: ${RADIO_LABELS[this.radio]}`);
    this.persist();
    this.emitHud();
  }

  public triggerFire(): void {
    if (this.phase !== 'playing' || this.fireCooldown > 0) return;
    this.audio.unlock();
    const wId = this.inventory.activeWeapon;
    const spec = WEAPON_SPECS[wId];
    if (wId === 'jammer') {
      this.useConsumable('jammer');
      this.fireCooldown = spec.fireRate;
      return;
    }
    const isMelee = wId === 'fists' || wId === 'bat';
    if (!isMelee && !this.trainer.infiniteAmmo && this.inventory.ammo[wId] <= 0) {
      this.showToast('Out of ammo! Grab a Loot Event or open Cheats');
      this.fireCooldown = 0.35;
      return;
    }
    if (!isMelee && !this.trainer.infiniteAmmo) {
      this.inventory = {
        ...this.inventory,
        ammo: { ...this.inventory.ammo, [wId]: this.inventory.ammo[wId] - 1 },
      };
    }
    this.fireCooldown = spec.fireRate;
    this.audio.playWeapon(wId);

    const sinH = Math.sin(this.player.heading);
    const cosH = Math.cos(this.player.heading);
    const fx = this.player.x + sinH * 1.4;
    const fz = this.player.z + cosH * 1.4;

    if (wId === 'rocket') {
      const impactX = this.player.x + sinH * 14;
      const impactZ = this.player.z + cosH * 14;
      this.particles.emitBurst(fx, this.player.y + 1.35, fz, 0xfbbf24, 10);
      this.particles.emitBurst(impactX, 1.2, impactZ, 0xff5a00, 28);
      this.particles.emitBurst(impactX, 2.0, impactZ, 0xfbbf24, 18);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.72);
      this.hitstopTimer = 0.045;
      const blastHits = this.fracture.checkBlast(impactX, impactZ, 12, 1.45);
      for (const sh of blastHits) {
        this.particles.emitBurst(sh.x, sh.y, sh.z, sh.color, 10);
      }
      for (const v of this.vehicles) {
        if (v === this.player.inVehicle) continue;
        const d = Math.hypot(v.x - impactX, v.z - impactZ);
        if (d < 16) {
          const ang = Math.atan2(v.x - impactX, v.z - impactZ);
          v.x += Math.sin(ang) * 2.5;
          v.z += Math.cos(ang) * 2.5;
          v.y = 0.9;
          v.vy = 8.5;
          v.speed = 0;
        }
      }
    } else {
      const burstCount = wId === 'shotgun' ? 14 : wId === 'sniper' ? 10 : wId === 'rifle' ? 8 : 6;
      const kick = wId === 'shotgun' ? 0.38 : wId === 'sniper' ? 0.34 : wId === 'rifle' ? 0.22 : 0.14;
      this.particles.emitBurst(fx, this.player.y + 1.35, fz, isMelee ? 0xf3e8d2 : 0xfbbf24, burstCount);
      this.shakeIntensity = Math.max(this.shakeIntensity, kick);
    }

    // Trigger Anticipation -> Execution -> Contact -> Recovery melee/weapon swing
    if (!this.player.inVehicle) {
      this.attackTimer = this.attackDuration;
    }

    // Scare nearby NPCs
    const panicRange = isMelee ? 4.5 : wId === 'rocket' ? 40 : wId === 'sniper' ? 32 : 24;
    for (const npc of this.npcs) {
      const d = Math.hypot(npc.x - this.player.x, npc.z - this.player.z);
      if (d < panicRange) {
        npc.scaredTimer = 3.0;
        const ang = Math.atan2(npc.x - this.player.x, npc.z - this.player.z);
        npc.vx = Math.sin(ang) * 6.0;
        npc.vz = Math.cos(ang) * 6.0;
      }
    }
    // Firing guns raises wanted level gently unless Never Wanted is active
    if (!isMelee && !this.trainer.neverWanted && this.player.wanted < 3) {
      this.player.wanted = Math.min(3, this.player.wanted + 1);
      this.player.wantedDecayTimer = 0;
    }
    this.emitHud();
  }

  public triggerEnterExit(): void {
    this.audio.unlock();
    this.pendingEnter = true;
  }

  public triggerJump(): void {
    this.audio.unlock();
    this.pendingJump = true;
  }

  public setTouchInput(partial: Partial<ControlInput>): void {
    this.audio.unlock();
    Object.assign(this.touchInput, partial);
  }

  private showToast(msg: string, duration = 2.6): void {
    this.toast = msg;
    this.toastTimer = duration;
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w / 2, h / 2);
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      this.startGame();
      return;
    }
    if (e.code === 'Escape') {
      if (this.trainerOpen) {
        this.setTrainerOpen(false);
        return;
      }
      if (this.mapOpen) {
        this.setMapOpen(false);
        return;
      }
      if (this.wheelOpen) {
        this.setWheelOpen(false);
        return;
      }
      this.togglePause();
      return;
    }
    if (e.code === 'F8') {
      e.preventDefault();
      if (this.phase === 'playing') this.setTrainerOpen(!this.trainerOpen);
      return;
    }
    if (e.code === 'Tab' && this.phase === 'playing') {
      e.preventDefault();
      this.switchProtagonist();
      return;
    }
    if (!this.keys.has(e.code)) {
      if (e.code === 'KeyE') this.pendingEnter = true;
      if (e.code === 'Space' && !this.player.inVehicle) this.pendingJump = true;
      if (e.code === 'KeyC') this.pendingCam = true;
      if (e.code === 'KeyQ') this.pendingSlowMo = true;
      if (e.code === 'KeyG' || e.code === 'KeyR') this.setWheelOpen(!this.wheelOpen);
      if (e.code === 'KeyN') this.setMapOpen(!this.mapOpen);
      if (e.code === 'KeyK' && this.phase === 'playing') this.setTrainerOpen(!this.trainerOpen);
      if (e.code === 'KeyX') this.toggleCrouch();
      if (e.code === 'KeyZ') this.triggerDodge();
      if (e.code === 'KeyT') this.triggerEagleEye();
      if (e.code === 'KeyM') this.cycleRadio();
      if (e.code === 'KeyV') this.triggerFire();
      if (e.code === 'Enter' && this.phase === 'wasted') this.respawnPlayer();
    }
    this.keys.add(e.code);
    this.audio.unlock();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.orbitDragging = false;
    this.touchInput.moveX = 0;
    this.touchInput.moveY = 0;
    this.touchInput.sprint = false;
    this.touchInput.brake = false;
    this.touchInput.horn = false;
    this.touchInput.fire = false;
  };

  private handleOrbitDown = (e: PointerEvent): void => {
    if (this.cameraMode !== 'orbit') return;
    this.orbitDragging = true;
    this.orbitTurntable = false;
    this.orbitLastX = e.clientX;
    this.orbitLastY = e.clientY;
  };

  private handleOrbitMove = (e: PointerEvent): void => {
    if (!this.orbitDragging || this.cameraMode !== 'orbit') return;
    const dx = e.clientX - this.orbitLastX;
    const dy = e.clientY - this.orbitLastY;
    this.orbitLastX = e.clientX;
    this.orbitLastY = e.clientY;
    this.orbitYaw -= dx * 0.0085;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.0055, -0.05, 0.92);
  };

  private handleOrbitUp = (): void => {
    this.orbitDragging = false;
  };

  private handleOrbitWheel = (e: WheelEvent): void => {
    if (this.cameraMode !== 'orbit') return;
    this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + e.deltaY * 0.006, 3.0, 18.0);
  };

  private resolveBuildingCollision(x: number, z: number, radius: number, allowHeight = 0): { x: number; z: number; hit: boolean } {
    let nx = x;
    let nz = z;
    let hit = false;
    const applyList = (list: typeof this.city.colliders) => {
      for (const b of list) {
        if (allowHeight >= b.height - 0.85) continue;
        const closestX = Math.max(b.minX, Math.min(nx, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(nz, b.maxZ));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < radius * radius) {
          hit = true;
          const d = Math.sqrt(dSq);
          if (d > 0.001) {
            const push = radius - d;
            nx += (dx / d) * push;
            nz += (dz / d) * push;
          } else {
            const dl = Math.abs(nx - b.minX);
            const dr = Math.abs(b.maxX - nx);
            const dt = Math.abs(nz - b.minZ);
            const db = Math.abs(b.maxZ - nz);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) nx = b.minX - radius;
            else if (m === dr) nx = b.maxX + radius;
            else if (m === dt) nz = b.minZ - radius;
            else nz = b.maxZ + radius;
          }
        }
      }
    };

    // Only check core city colliders when near origin for maximum performance
    if (Math.abs(nx) < 220 && Math.abs(nz) < 220) {
      applyList(this.city.colliders);
    }
    // Check streamed procedural chunk colliders around this position (zero world borders!)
    applyList(this.worldStreamer.getNearbyColliders(nx, nz));
    return { x: nx, z: nz, hit };
  }

  private getRampHeightAt(x: number, z: number, curY = 0): number {
    let best = 0;
    for (const r of STUNT_RAMPS) {
      const dx = x - r.x;
      const dz = z - r.z;
      const cos = Math.cos(-r.yaw);
      const sin = Math.sin(-r.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= r.length / 2 && Math.abs(lz) <= r.width / 2) {
        const t = (lx + r.length / 2) / r.length;
        best = Math.max(best, t * r.height);
      }
    }
    // Walkable stairs elevation ramps
    if (this.city.climbZones) {
      for (const cz of this.city.climbZones) {
        if (cz.kind !== 'stairs') continue;
        if (x >= cz.minX && x <= cz.maxX && z >= cz.minZ && z <= cz.maxZ) {
          const t =
            cz.dir === 'n'
              ? THREE.MathUtils.clamp((cz.maxZ - z) / Math.max(0.1, cz.maxZ - cz.minZ), 0, 1)
              : THREE.MathUtils.clamp((z - cz.minZ) / Math.max(0.1, cz.maxZ - cz.minZ), 0, 1);
          best = Math.max(best, cz.baseY + t * (cz.topY - cz.baseY));
        }
      }
    }
    // Rooftop walking: if player is near/above a building roof, let them stand on it!
    const checkRoof = (list: typeof this.city.colliders) => {
      for (const b of list) {
        if (x >= b.minX - 0.3 && x <= b.maxX + 0.3 && z >= b.minZ - 0.3 && z <= b.maxZ + 0.3) {
          if (curY >= b.height - 1.15) {
            best = Math.max(best, b.height);
          }
        }
      }
    };
    if (Math.abs(x) < 220 && Math.abs(z) < 220) checkRoof(this.city.colliders);
    checkRoof(this.worldStreamer.getNearbyColliders(x, z));
    return best;
  }

  private findNearestVehicle(maxDist = 5.4): VehicleEntity | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.player.x, v.z - this.player.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private advanceMission(): void {
    const bonus = this.protagonist === 'meera' ? Math.round(this.currentMission.reward * 1.25) : this.currentMission.reward;
    this.player.cash += bonus;
    this.player.missions += 1;
    if (this.player.cash > this.player.bestCash) {
      this.player.bestCash = this.player.cash;
    }
    this.audio.playCashChime();
    this.particles.emitBurst(this.currentMission.x, 1.4, this.currentMission.z, 0xfbbf24, 18);
    this.showToast(`+₹${bonus.toLocaleString()} · ${this.currentMission.title} complete!`);
    this.missionIndex = (this.missionIndex + 1) % MISSION_SPOTS.length;
    this.currentMission = { id: this.missionIndex + 1, ...MISSION_SPOTS[this.missionIndex] };
    this.missionBeacon.position.set(this.currentMission.x, 0, this.currentMission.z);
    this.persist();
  }

  private advanceWorldEvent(): void {
    const bonus = this.protagonist === 'meera' ? Math.round(this.activeEvent.reward * 1.25) : this.activeEvent.reward;
    this.player.cash += bonus;
    if (this.player.cash > this.player.bestCash) this.player.bestCash = this.player.cash;
    this.inventory = {
      ...this.inventory,
      traumaKits: Math.min(5, this.inventory.traumaKits + 1),
      chai: Math.min(5, this.inventory.chai + 1),
      ammo: {
        ...this.inventory.ammo,
        pistol: this.inventory.ammo.pistol + 12,
        smg: this.inventory.ammo.smg + 24,
        rifle: this.inventory.ammo.rifle + 24,
        sniper: this.inventory.ammo.sniper + 6,
        shotgun: this.inventory.ammo.shotgun + 6,
        rocket: this.inventory.ammo.rocket + 2,
      },
    };
    this.audio.playCashChime();
    this.particles.emitBurst(this.activeEvent.x, 1.4, this.activeEvent.z, 0xe879f9, 20);
    this.showToast(`+₹${bonus.toLocaleString()} & Loot · ${this.activeEvent.title}!`);
    this.eventIndex = (this.eventIndex + 1) % WORLD_EVENT_SPOTS.length;
    this.activeEvent = { id: this.eventIndex + 1, ...WORLD_EVENT_SPOTS[this.eventIndex] };
    this.eventBeacon.position.set(this.activeEvent.x, 0, this.activeEvent.z);
    this.persist();
  }

  private persist(): void {
    const existing = loadPersistedStats();
    savePersistedStats({
      ...existing,
      cash: this.player.cash,
      bestCash: this.player.bestCash,
      missions: this.player.missions,
      muted: this.muted,
      atmosphere: this.atmosphere,
      protagonist: this.protagonist,
      radio: this.radio,
      worldSeed: this.worldSeed,
      discoveredKeys: this.worldStreamer ? this.worldStreamer.getDiscoveredKeys().slice(0, 400) : existing.discoveredKeys,
    });
  }

  private updateSimulation(rawDt: number): void {
    const clampedDt = Math.min(rawDt, 0.05);
    this.elapsed += clampedDt;
    if (this.fireCooldown > 0) this.fireCooldown -= clampedDt;
    if (this.eagleEye) {
      this.eagleEyeTimer -= clampedDt;
      if (this.eagleEyeTimer <= 0) this.eagleEye = false;
    }

    // Hitstop freeze frames on heavy collision
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= clampedDt;
      return;
    }

    // Slow-Mo time dilation (also automatically engaged while Weapon Wheel is open)
    if (this.pendingSlowMo && this.phase === 'playing') {
      this.pendingSlowMo = false;
      this.toggleSlowMo();
    }
    if (this.pendingCam && this.phase === 'playing') {
      this.pendingCam = false;
      this.cycleCamera();
    }

    let timeScale = this.trainer.gameSpeed;
    if (this.wheelOpen && this.phase === 'playing') {
      timeScale = 0.22;
    } else if (this.phase === 'playing' && this.player.slowMo) {
      this.player.slowMoEnergy -= clampedDt * 24;
      if (this.player.slowMoEnergy <= 0) {
        this.player.slowMoEnergy = 0;
        this.player.slowMo = false;
      }
      timeScale *= 0.38;
    } else if (this.player.slowMoEnergy < 100) {
      this.player.slowMoEnergy = Math.min(100, this.player.slowMoEnergy + clampedDt * 12);
    }

    const dt = clampedDt * timeScale;

    if (this.toastTimer > 0) {
      this.toastTimer -= clampedDt;
      if (this.toastTimer <= 0) this.toast = null;
    }

    // Continuous fire button support
    if (
      this.phase === 'playing' &&
      !this.wheelOpen &&
      !this.trainerOpen &&
      (this.touchInput.fire || this.keys.has('KeyV'))
    ) {
      this.triggerFire();
    }

    // Animate sea ripple UV, sun shafts, repair/mission/event beacons, Metro rail & coastal seagulls
    this.textures.waterNormalMap.offset.x += dt * 0.035;
    this.textures.waterNormalMap.offset.y += dt * 0.018;
    for (const sm of this.city.sunShaftMats) {
      sm.uniforms.uTime.value = this.elapsed;
    }
    this.city.repairRing.rotation.z += dt * 0.65;
    this.missionBeacon.rotation.y += dt * 0.9;
    this.missionBeacon.position.y = Math.sin(this.elapsed * 2.4) * 0.18;
    this.eventBeacon.rotation.y -= dt * 1.4;
    this.eventBeacon.scale.setScalar(this.eagleEye ? 1.55 : 1.0);
    this.missionBeacon.scale.setScalar(this.eagleEye ? 1.45 : 1.0);

    // Move elevated Mumbai Metro train across the skyline
    this.city.metroTrain.position.x += dt * 24;
    if (this.city.metroTrain.position.x > 195) this.city.metroTrain.position.x = -195;

    // Flocking coastal seagulls
    for (const b of this.city.seagulls) {
      const a = this.elapsed * b.speed + b.phase;
      const nx = b.centerX + Math.cos(a) * b.radius;
      const nz = b.centerZ + Math.sin(a) * b.radius * 0.6;
      b.group.position.set(nx, b.height + Math.sin(a * 2.5) * 1.1, nz);
      b.group.rotation.y = -a;
      const flap = Math.sin(this.elapsed * 7.5 + b.phase) * 0.52;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // World Event pickup check
    if (
      this.phase === 'playing' &&
      Math.hypot(this.player.x - this.activeEvent.x, this.player.z - this.activeEvent.z) < 5.8
    ) {
      this.advanceWorldEvent();
    }

    // Gather merged keyboard + mobile touch inputs
    let moveX = this.touchInput.moveX;
    let moveY = this.touchInput.moveY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY -= 1;
    moveX = THREE.MathUtils.clamp(moveX, -1, 1);
    moveY = THREE.MathUtils.clamp(moveY, -1, 1);

    const sprint = this.touchInput.sprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const brake = this.touchInput.brake || this.keys.has('Space');
    const horn = this.touchInput.horn || this.keys.has('KeyH');

    let isDrifting = false;
    let playerSpeedRatio = 0;

    if (this.phase === 'playing') {
      // Enter / Exit Vehicle action
      if (this.pendingEnter) {
        this.pendingEnter = false;
        if (this.player.inVehicle) {
          const v = this.player.inVehicle;
          if (v.rig.rider) v.rig.rider.visible = false;
          this.player.x = v.x - Math.cos(v.heading) * (VEHICLE_SPECS[v.kind].width * 0.95 + 0.8);
          this.player.z = v.z + Math.sin(v.heading) * (VEHICLE_SPECS[v.kind].width * 0.95 + 0.8);
          this.player.heading = v.heading;
          this.player.inVehicle = null;
          this.playerRig.root.visible = true;
          this.audio.playDoorClick();
        } else {
          const nearest = this.findNearestVehicle(5.6);
          if (nearest) {
            this.player.inVehicle = nearest;
            nearest.isAi = false;
            if (nearest.rig.rider) nearest.rig.rider.visible = true;
            this.playerRig.root.visible = false;
            this.audio.playDoorClick();
            this.showToast(`Driving ${VEHICLE_SPECS[nearest.kind].name}`);
            if (nearest.isPolice && this.player.wanted < 2) {
              this.player.wanted = 2;
              this.showToast('Wanted! Stole a Police Interceptor');
            }
          }
        }
      }

      if (this.player.inVehicle) {
        const v = this.player.inVehicle;
        const spec = VEHICLE_SPECS[v.kind];

        // Acceleration, reverse, brake & nitro boost (Aarav driver perk: +15% accel)
        const perkAccel = this.protagonist === 'aarav' ? 1.15 : 1.0;
        let targetAccel = moveY * spec.accel * perkAccel;
        if (sprint && (this.trainer.infiniteNitro || this.player.nitro > 2) && moveY >= 0) {
          targetAccel += spec.nitroPower;
          if (!this.trainer.infiniteNitro) {
            this.player.nitro = Math.max(0, this.player.nitro - dt * 28);
          } else {
            this.player.nitro = 100;
          }
          // Exhaust nitro spark/flame puff
          const exX = v.x - Math.sin(v.heading) * (spec.length * 0.52);
          const exZ = v.z - Math.cos(v.heading) * (spec.length * 0.52);
          this.particles.emit(exX, v.y + 0.42, exZ, -Math.sin(v.heading) * 4, 0.6, -Math.cos(v.heading) * 4, 0xff9f1c, 0.25, 0.85);
        } else if (!sprint) {
          this.player.nitro = Math.min(100, this.player.nitro + dt * 9);
        }

        if (brake && !this.trainer.carsFly) {
          const decel = spec.brake * 1.15;
          if (Math.abs(v.speed) < decel * dt) v.speed = 0;
          else v.speed -= Math.sign(v.speed) * decel * dt;
          if (Math.abs(v.speed) > 8) {
            isDrifting = true;
          }
        } else if (Math.abs(moveY) > 0.05) {
          v.speed += targetAccel * dt;
        } else {
          // Natural rolling friction
          v.speed *= Math.exp(-1.6 * dt);
        }

        const cap =
          sprint && (this.trainer.infiniteNitro || this.player.nitro > 2)
            ? spec.maxSpeed * 1.28
            : spec.maxSpeed;
        v.speed = THREE.MathUtils.clamp(v.speed, -spec.maxSpeed * 0.42, cap);

        // Steering & drift physics
        const steerTarget = -moveX * 0.48;
        v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerTarget, this.trainer.perfectHandling ? 18 : 10, dt);
        const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) / 9, 0, 1);
        const dirSign = v.speed >= -0.1 ? 1 : -1;
        const turnBoost = isDrifting ? 1.48 : this.trainer.perfectHandling ? 1.38 : 1.0;
        v.heading += -moveX * spec.turnSpeed * turnBoost * speedFactor * dirSign * dt;

        // Lateral slide velocity for tactile GTA drifting
        const grip = this.trainer.perfectHandling
          ? spec.driftGrip * 2.4
          : isDrifting
            ? spec.driftGrip * 0.4
            : spec.driftGrip;
        const desiredLat =
          isDrifting && !this.trainer.perfectHandling ? moveX * Math.abs(v.speed) * 0.34 : 0;
        v.lateralSpeed = THREE.MathUtils.damp(v.lateralSpeed, desiredLat, grip, dt);

        if (isDrifting) {
          this.player.driftScore += Math.round(Math.abs(v.speed) * dt * 2.5);
          // Volumetric tire smoke puffs (catches warm taillight scatter at night/sunset)
          const rx = v.x - Math.sin(v.heading) * (spec.length * 0.34);
          const rz = v.z - Math.cos(v.heading) * (spec.length * 0.34);
          const smokeCol =
            this.atmosphere === 'night' || this.atmosphere === 'sunset' ? 0xfca5a5 : 0xd8d3c9;
          this.particles.emit(rx + Math.cos(v.heading) * 0.7, v.y + 0.18, rz - Math.sin(v.heading) * 0.7, 0, 0.9, 0, smokeCol, 0.58, 1.38);
          this.particles.emit(rx - Math.cos(v.heading) * 0.7, v.y + 0.18, rz + Math.sin(v.heading) * 0.7, 0, 0.9, 0, smokeCol, 0.58, 1.38);
        } else {
          this.player.driftScore = Math.max(0, this.player.driftScore - 1);
        }

        const curKmh = Math.round(Math.abs(v.speed) * 3.6);
        if (curKmh > this.bestSpeedKmh) this.bestSpeedKmh = curKmh;

        const vx = Math.sin(v.heading) * v.speed + Math.cos(v.heading) * v.lateralSpeed;
        const vz = Math.cos(v.heading) * v.speed - Math.sin(v.heading) * v.lateralSpeed;

        // Fracture Physics: slam through concrete barriers, traffic cones, glass panels & bollards
        const shatters = this.fracture.checkVehicleImpact(
          vx,
          vz,
          v.x + vx * dt,
          v.z + vz * dt,
          spec.width * 0.7,
          Math.abs(v.speed),
        );
        if (shatters.length > 0) {
          for (const sh of shatters) {
            this.particles.emitBurst(sh.x, sh.y, sh.z, sh.color, sh.kind === 'glass_panel' ? 14 : 9);
            this.audio.playImpact(sh.kind === 'barrier' ? 0.62 : 0.34);
          }
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
          this.player.cash += shatters.length * 25;
          if (this.player.cash > this.player.bestCash) this.player.bestCash = this.player.cash;
          v.speed *= 0.92;
        }

        const nextPos = this.resolveBuildingCollision(
          v.x + vx * dt,
          v.z + vz * dt,
          spec.width * 0.65,
        );
        if (nextPos.hit && Math.abs(v.speed) > 9) {
          const strength = Math.min(1, Math.abs(v.speed) / 36);
          this.audio.playImpact(strength);
          this.shakeIntensity = Math.max(this.shakeIntensity, strength * 0.55);
          if (strength > 0.55) this.hitstopTimer = 0.035;
          this.particles.emitBurst(nextPos.x, v.y + 0.9, nextPos.z, 0xfbbf24, 9);
          v.speed *= -0.28;
          this.carDamage = Math.min(100, this.carDamage + strength * 16);
          this.applyDamage(Math.round(strength * 12));
        }
        v.x = nextPos.x;
        v.z = nextPos.z;

        // Ramp jump, Flying Cars & vertical gravity physics
        const groundY = this.getRampHeightAt(v.x, v.z);
        if (v.y <= groundY + 0.08 && groundY > 0.2 && Math.abs(v.speed) > 12) {
          v.vy = Math.max(v.vy, Math.abs(v.speed) * 0.26);
        }
        if (this.trainer.carsFly) {
          if (brake || Math.abs(v.speed) > 18) {
            const lift = brake ? 18 : Math.min(11, (Math.abs(v.speed) - 16) * 0.8);
            v.vy = Math.min(12, v.vy + lift * dt);
          } else {
            v.vy -= 7.5 * dt;
          }
          v.y += v.vy * dt;
          if (v.y > 36) {
            v.y = 36;
            v.vy = Math.min(0, v.vy);
          }
        } else {
          v.vy -= 22 * dt;
          v.y += v.vy * dt;
        }
        if (v.y < groundY) {
          if (v.vy < -10) {
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
            this.audio.playImpact(0.4);
          }
          v.y = groundY;
          v.vy = 0;
        }

        // Dynamic body roll & pitch suspension
        const targetRoll = moveX * spec.bodyRoll * speedFactor;
        const targetPitch = -targetAccel * 0.0022;
        v.roll = THREE.MathUtils.damp(v.roll, targetRoll, 9, dt);
        v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 9, dt);
        v.wheelSpin += (v.speed / 0.35) * dt;

        // Horn scares nearby NPCs
        if (horn) {
          for (const npc of this.npcs) {
            if (Math.hypot(npc.x - v.x, npc.z - v.z) < 16) {
              npc.scaredTimer = 2.0;
              const ang = Math.atan2(npc.x - v.x, npc.z - v.z);
              npc.vx = Math.sin(ang) * 5.2;
              npc.vz = Math.cos(ang) * 5.2;
            }
          }
        }

        this.player.x = v.x;
        this.player.y = v.y;
        this.player.z = v.z;
        this.player.heading = v.heading;
        playerSpeedRatio = Math.min(1, Math.abs(v.speed) / spec.maxSpeed);
      } else {
        // On-foot third-person movement driven by state-machine animator
        if (this.pendingJump) {
          this.pendingJump = false;
          this.player.jumpBuffer = 0.14;
        }
        if (this.player.jumpBuffer > 0) this.player.jumpBuffer -= clampedDt;
        if (this.player.grounded) this.player.coyoteTimer = 0.1;
        else this.player.coyoteTimer -= clampedDt;
        if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
        if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);

        const inputMag = Math.hypot(moveX, moveY);
        const isCyber = this.protagonist === 'cyber';
        const isCrouching = this.crouching || this.touchInput.crouch;
        const speedBase = isCrouching ? 3.2 : sprint ? (isCyber ? 12.2 : 10.6) : 5.6;
        const speed = speedBase * Math.min(1, inputMag);

        // Move relative to true camera horizontal forward vector
        let fX = this.currentLookAt.x - this.currentCamPos.x;
        let fZ = this.currentLookAt.z - this.currentCamPos.z;
        const fLen = Math.hypot(fX, fZ) || 1;
        fX /= fLen;
        fZ /= fLen;
        const rX = -fZ;
        const rZ = fX;
        const moveWorldX = moveY * fX + moveX * rX;
        const moveWorldZ = moveY * fZ + moveX * rZ;
        const mvLen = Math.hypot(moveWorldX, moveWorldZ);

        // Dodge roll trigger
        if (this.pendingDodge && this.dodgeTimer <= 0 && this.player.grounded) {
          this.pendingDodge = false;
          this.dodgeTimer = this.dodgeDuration;
          this.crouching = false;
          if (mvLen > 0.1) {
            this.dodgeDirX = moveWorldX / mvLen;
            this.dodgeDirZ = moveWorldZ / mvLen;
            this.player.heading = Math.atan2(this.dodgeDirX, this.dodgeDirZ);
          } else {
            this.dodgeDirX = Math.sin(this.player.heading);
            this.dodgeDirZ = Math.cos(this.player.heading);
          }
          this.audio.playDoorClick();
        } else {
          this.pendingDodge = false;
        }

        if (this.dodgeTimer > 0) {
          this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
          const dodgeSpeed = 12.5;
          const res = this.resolveBuildingCollision(
            this.player.x + this.dodgeDirX * dodgeSpeed * dt,
            this.player.z + this.dodgeDirZ * dodgeSpeed * dt,
            0.55,
          );
          this.player.x = res.x;
          this.player.z = res.z;
          this.animState = 'dodge';
        } else if (mvLen > 0.08) {
          const nx = moveWorldX / mvLen;
          const nz = moveWorldZ / mvLen;
          const targetHeading = Math.atan2(nx, nz);
          const diff = normalizeAngle(targetHeading - this.player.heading);
          this.player.heading += diff * Math.min(1, dt * 11);

          const res = this.resolveBuildingCollision(
            this.player.x + nx * speed * dt,
            this.player.z + nz * speed * dt,
            0.55,
            this.player.y,
          );
          this.player.x = res.x;
          this.player.z = res.z;
          const cadence = isCrouching ? 6.2 : sprint ? 13.8 : inputMag > 0.72 ? 9.6 : 7.4;
          this.player.walkPhase += dt * cadence;
          if (this.activeEmote) this.activeEmote = null;

          // Wall-climb detection: touching a building wall while holding Jump (Space) climbs to rooftop!
          if (res.hit && (this.keys.has('Space') || this.touchInput.jumpPressed)) {
            this.climbing = true;
            this.climbPrompt = 'Climbing Wall · Release Space to drop';
          } else if (res.hit) {
            this.climbPrompt = 'Hold Space + W to Wall-Climb';
          } else {
            this.climbPrompt = null;
          }

          if (!this.player.grounded && !this.climbing) {
            this.animState = this.player.vy > 1.2 ? 'jump_takeoff' : 'fall';
          } else if (this.climbing) {
            this.animState = 'climb';
          } else if (this.attackTimer > 0) {
            this.animState = 'melee_attack';
          } else if (isCrouching) {
            this.animState = 'crouch';
          } else if (sprint) {
            this.animState = 'sprint';
          } else if (inputMag > 0.75) {
            this.animState = 'jog';
          } else {
            this.animState = 'walk';
          }
        } else {
          this.climbing = false;
          if (!this.player.grounded) {
            this.animState = this.player.vy > 1.2 ? 'jump_takeoff' : 'fall';
          } else if (this.activeEmote) {
            this.animState = 'emote';
          } else if (this.attackTimer > 0) {
            this.animState = 'melee_attack';
          } else if (this.landTimer > 0) {
            this.animState = this.lastLandingHard ? 'land_hard' : 'land_soft';
          } else if (isCrouching) {
            this.animState = 'crouch';
          } else {
            this.animState = 'idle';
          }
        }

        // Check nearby ladders & stairs climb zones
        let onLadder = false;
        if (this.city.climbZones) {
          for (const cz of this.city.climbZones) {
            if (
              this.player.x >= cz.minX &&
              this.player.x <= cz.maxX &&
              this.player.z >= cz.minZ &&
              this.player.z <= cz.maxZ
            ) {
              if (cz.kind === 'stairs') {
                this.climbPrompt = 'Walking Stairs';
              } else {
                this.climbPrompt = 'Hold W or Space to Climb Ladder';
                if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.keys.has('Space') || this.touchInput.jumpPressed) {
                  onLadder = true;
                  this.climbing = true;
                  this.activeEmote = null;
                  if (this.player.y < cz.topY + 0.15) {
                    this.player.vy = 6.2;
                    this.player.grounded = false;
                    this.player.walkPhase += dt * 10;
                    this.animState = 'climb';
                  }
                } else if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
                  onLadder = true;
                  this.player.vy = -5.4;
                  this.player.walkPhase += dt * 8;
                  this.animState = 'climb';
                }
              }
              break;
            }
          }
        }

        if (this.climbing && !onLadder && (this.keys.has('Space') || this.touchInput.jumpPressed) && mvLen > 0.08) {
          this.player.vy = 6.6;
          this.player.grounded = false;
          this.player.walkPhase += dt * 10.5;
          this.animState = 'climb';
        } else if (!onLadder) {
          this.climbing = false;
        }

        // Jump + Mega Jump + Jetpack + Gravity + Coyote time
        if (this.player.jumpBuffer > 0 && this.player.coyoteTimer > 0 && !this.climbing) {
          this.player.vy = this.trainer.megaJump ? 16.8 : isCyber ? 10.2 : 8.8;
          this.player.grounded = false;
          this.player.jumpBuffer = 0;
          this.player.coyoteTimer = 0;
          this.crouching = false;
          this.activeEmote = null;
          this.animState = 'jump_takeoff';
        }
        const groundY = this.getRampHeightAt(this.player.x, this.player.z, this.player.y);
        const jetThrust =
          this.trainer.jetpack && (this.keys.has('Space') || this.touchInput.jumpPressed);
        if (jetThrust) {
          this.player.vy = Math.min(11.5, this.player.vy + 34 * dt);
          this.player.grounded = false;
          this.animState = 'fall';
          const rx = Math.cos(this.player.heading) * 0.26;
          const rz = -Math.sin(this.player.heading) * 0.26;
          this.particles.emit(this.player.x + rx, this.player.y + 0.9, this.player.z + rz, 0, -4.5, 0, 0xff9f1c, 0.24, 0.65);
          this.particles.emit(this.player.x - rx, this.player.y + 0.9, this.player.z - rz, 0, -4.5, 0, 0x38bdf8, 0.24, 0.65);
        } else if (!this.climbing) {
          this.player.vy -= 22 * dt;
        }
        this.player.y += this.player.vy * dt;
        if (this.player.y > 76) {
          this.player.y = 76;
          this.player.vy = Math.min(0, this.player.vy);
        }
        if (this.player.y <= groundY) {
          if (!this.player.grounded && this.player.vy < -4.5) {
            this.lastLandingHard = this.player.vy < -10.5;
            this.landTimer = this.lastLandingHard ? 0.28 : 0.16;
            if (this.lastLandingHard) this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
          }
          this.player.y = groundY;
          this.player.vy = 0;
          this.player.grounded = true;
        }

        applyCharacterAnimation(this.playerRig, {
          state: this.animState,
          phase: this.player.walkPhase,
          time: this.elapsed,
          dt,
          weight: this.playerRig.weight,
          attackProgress: this.attackTimer > 0 ? 1 - this.attackTimer / this.attackDuration : 0,
          dodgeProgress: this.dodgeTimer > 0 ? 1 - this.dodgeTimer / this.dodgeDuration : 0,
          emote: this.activeEmote,
        });

        this.playerRig.root.position.set(this.player.x, this.player.y, this.player.z);
        this.playerRig.root.rotation.y = this.player.heading;
      }

      // Mission beacon check
      if (Math.hypot(this.player.x - this.currentMission.x, this.player.z - this.currentMission.z) < 6.2) {
        this.advanceMission();
      }

      // Repair Bay check
      if (Math.hypot(this.player.x - REPAIR_BAY.x, this.player.z - REPAIR_BAY.z) < REPAIR_BAY.radius) {
        if (this.player.health < 100 || this.player.nitro < 95 || this.player.wanted > 0 || this.carDamage > 2) {
          this.player.health = 100;
          this.player.nitro = 100;
          this.player.wanted = 0;
          this.carDamage = 0;
          this.audio.playCashChime();
          this.showToast('Vehicle Repaired · Nitro Full · Wanted Cleared!');
        }
      }

      // Wanted decay & Never Wanted enforcement
      if (this.trainer.neverWanted) {
        this.player.wanted = 0;
        this.player.wantedDecayTimer = 0;
      } else if (this.player.wanted > 0) {
        this.player.wantedDecayTimer += dt;
        if (this.player.wantedDecayTimer > 18) {
          this.player.wanted = Math.max(0, this.player.wanted - 1);
          this.player.wantedDecayTimer = 0;
        }
      }

      if (this.player.health <= 0 && this.phase === 'playing') {
        this.phase = 'wasted';
        this.audio.playImpact(1);
        this.emitHud();
      }
    }

    // Stream infinite procedural chunks around player (max 2 builds/frame)
    this.worldStreamer.update(this.player.x, this.player.z);

    // Keep southern ocean endless underneath coastal causeway bridges
    const seaSnapX = Math.round(this.player.x / 200) * 200;
    const seaSnapZ = Math.max(SEA_EDGE_Z + 900, this.player.z + 600);
    if (this.city.waterMesh) {
      this.city.waterMesh.position.x = seaSnapX;
      this.city.waterMesh.position.z = seaSnapZ;
    }
    if (this.city.waterReflector) {
      this.city.waterReflector.position.x = seaSnapX;
      this.city.waterReflector.position.z = seaSnapZ;
    }

    // Relocate mission / world event beacons if player explores far into the frontier
    if (
      this.phase === 'playing' &&
      Math.hypot(this.player.x - this.currentMission.x, this.player.z - this.currentMission.z) > 480
    ) {
      this.relocateMissionNearPlayer(this.player.x, this.player.z);
    }
    if (
      this.phase === 'playing' &&
      Math.hypot(this.player.x - this.activeEvent.x, this.player.z - this.activeEvent.z) > 480
    ) {
      this.relocateEventNearPlayer(this.player.x, this.player.z);
    }

    // Smoothly blend fog toward current biome tinted by chosen atmosphere mood
    const pAtmo = ATMOSPHERE_PRESETS[this.atmosphere];
    const bDef = BIOME_DEFS[this.currentBiome];
    this.targetFogColor.setHex(pAtmo.fogColor).lerp(new THREE.Color(bDef.fogColor), 0.42);
    this.targetFogDensity = (pAtmo.fogDensity + bDef.fogDensity) * 0.5;
    this.fog.color.lerp(this.targetFogColor, Math.min(1, clampedDt * 1.6));
    this.fog.density = THREE.MathUtils.damp(this.fog.density, this.targetFogDensity, 1.8, clampedDt);

    // Update AI Traffic & Police Cruisers
    this.updateVehicles(dt);

    // Update articulated Indian NPCs
    this.updateNpcs(dt);

    // Update pooled particles & real-time Fracture Physics debris
    this.particles.update(dt, this.player.x, this.player.z);
    this.fracture.update(dt, this.player.x, this.player.z);

    // Dynamic shadow camera follows player for crisp soft shadows everywhere
    this.sunLight.position.set(
      this.player.x + pAtmo.sunPos[0] * 0.45,
      pAtmo.sunPos[1],
      this.player.z + pAtmo.sunPos[2] * 0.45,
    );
    this.sunLight.target.position.set(this.player.x, 0, this.player.z);

    // Update audio
    this.audio.updateContinuous({
      inVehicle: this.phase === 'playing' && Boolean(this.player.inVehicle),
      vehicleKind: this.player.inVehicle?.kind ?? null,
      speedRatio: playerSpeedRatio,
      drifting: isDrifting,
      horn: this.phase === 'playing' && horn && Boolean(this.player.inVehicle),
      wanted: this.phase === 'playing' ? this.player.wanted : 0,
      rain: pAtmo.rainActive,
      slowMo: this.player.slowMo,
      dt: clampedDt,
    });

    // Update camera
    this.updateCamera(clampedDt, playerSpeedRatio);

    // Update color grading uniforms
    if (this.gradePass) {
      this.gradePass.uniforms.uTime.value = this.elapsed;
      this.gradePass.uniforms.uSlowMo.value = THREE.MathUtils.damp(
        this.gradePass.uniforms.uSlowMo.value,
        this.player.slowMo || this.wheelOpen || this.eagleEye ? 1.0 : 0.0,
        7,
        clampedDt,
      );
      this.gradePass.uniforms.uChromatic.value = playerSpeedRatio > 0.72 ? (playerSpeedRatio - 0.72) * 0.014 : 0;
      const targetMotionBlur = playerSpeedRatio > 0.45 ? Math.min(1, (playerSpeedRatio - 0.45) * 1.45) : 0;
      this.gradePass.uniforms.uMotionBlur.value = THREE.MathUtils.damp(
        this.gradePass.uniforms.uMotionBlur.value,
        targetMotionBlur,
        8,
        clampedDt,
      );
      const targetHeatHaze =
        this.atmosphere === 'golden' || this.atmosphere === 'sunset'
          ? 0.55 + playerSpeedRatio * 0.45
          : this.atmosphere === 'monsoon'
            ? 0.12
            : 0.08;
      this.gradePass.uniforms.uHeatHaze.value = THREE.MathUtils.damp(
        this.gradePass.uniforms.uHeatHaze.value,
        targetHeatHaze,
        3.5,
        clampedDt,
      );
    }

    // Periodic throttled HUD snapshot emit (12Hz)
    this.hudEmitAccum += clampedDt;
    this.fpsSamples++;
    this.fpsTimer += clampedDt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateVehicles(dt: number): void {
    const pv = this.player.inVehicle;
    const isDark = this.atmosphere === 'night' || this.atmosphere === 'monsoon' || this.atmosphere === 'sunset';
    const baseBeamAlpha =
      this.atmosphere === 'night' ? 0.24 : this.atmosphere === 'monsoon' ? 0.16 : this.atmosphere === 'sunset' ? 0.12 : 0.0;
    const sprintHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchInput.sprint;

    let nearestCop: VehicleEntity | null = null;
    let nearestCopDist = 999;

    for (const v of this.vehicles) {
      // Volumetric headlight cone intensity
      if (v.rig.headlightConeMats) {
        const coneAlpha = v === pv ? baseBeamAlpha : isDark ? baseBeamAlpha * 0.55 : 0.0;
        for (const cm of v.rig.headlightConeMats) {
          cm.uniforms.uOpacity.value = coneAlpha;
        }
      }
      // Nitro exhaust blue flame glow on hero sports/hypercars
      if (v.rig.exhaustGlow) {
        const firing = v === pv && sprintHeld && (this.trainer.infiniteNitro || this.player.nitro > 2) && Math.abs(v.speed) > 4;
        for (const fl of v.rig.exhaustGlow) {
          const mat = fl.material as THREE.MeshBasicMaterial;
          mat.opacity = firing ? 0.72 + Math.sin(this.elapsed * 42) * 0.22 : 0.0;
          const sc = firing ? 0.85 + Math.random() * 0.45 : 0.1;
          fl.scale.set(1, sc, 1);
        }
      }
      // Flashing police lightbar
      if (v.isPolice && v.rig.policeRed && v.rig.policeBlue) {
        const flash = Math.sin(this.elapsed * 14) > 0;
        const active = this.player.wanted > 0 || v === pv;
        (v.rig.policeRed.material as THREE.MeshStandardMaterial).emissiveIntensity = active
          ? (flash ? 3.2 : 0.25)
          : 0.4;
        (v.rig.policeBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = active
          ? (!flash ? 3.2 : 0.25)
          : 0.4;
        if (active) {
          const dCop = Math.hypot(v.x - this.player.x, v.z - this.player.z);
          if (dCop < nearestCopDist) {
            nearestCopDist = dCop;
            nearestCop = v;
          }
        }
      }

      if (v.isAi && v !== pv) {
        if (v.isPolice && this.player.wanted > 0 && this.phase === 'playing') {
          // Police pursuit AI
          const dx = this.player.x - v.x;
          const dz = this.player.z - v.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 4.2) {
            const targetH = Math.atan2(dx, dz);
            v.heading += normalizeAngle(targetH - v.heading) * Math.min(1, dt * 3.0);
            const chaseSpeed = 14 + this.player.wanted * 3.2;
            v.speed = THREE.MathUtils.damp(v.speed, chaseSpeed, 2.5, dt);
            const next = this.resolveBuildingCollision(
              v.x + Math.sin(v.heading) * v.speed * dt,
              v.z + Math.cos(v.heading) * v.speed * dt,
              1.4,
            );
            v.x = next.x;
            v.z = next.z;
          }
        } else {
          // Smooth lane-cruising Indian traffic AI with realistic touch/obstacle braking
          let blocked = false;
          let hardStop = false;
          const fx = Math.sin(v.heading);
          const fz = Math.cos(v.heading);
          const rx = fz;
          const rz = -fx;

          // 1. Check player (on foot OR in vehicle) directly ahead / touching
          if (this.phase === 'playing') {
            const toPX = this.player.x - v.x;
            const toPZ = this.player.z - v.z;
            const fwd = fx * toPX + fz * toPZ;
            const lat = Math.abs(rx * toPX + rz * toPZ);
            if (fwd > 0.6 && fwd < 10.5 && lat < 3.2) blocked = true;
            if (Math.hypot(toPX, toPZ) < 4.2 && fwd > -0.5) {
              blocked = true;
              hardStop = true;
            }
          }

          // 2. Check other vehicles ahead in same lane
          if (!blocked) {
            for (const other of this.vehicles) {
              if (other === v) continue;
              const ox = other.x - v.x;
              const oz = other.z - v.z;
              const fwd = fx * ox + fz * oz;
              if (fwd > 1.2 && fwd < 11.5) {
                const lat = Math.abs(rx * ox + rz * oz);
                if (lat < 3.0) {
                  blocked = true;
                  if (fwd < 5.6) hardStop = true;
                  break;
                }
              }
            }
          }

          // 3. Check pedestrians crossing/standing ahead
          if (!blocked) {
            for (const npc of this.npcs) {
              const nx = npc.x - v.x;
              const nz = npc.z - v.z;
              const fwd = fx * nx + fz * nz;
              if (fwd > 0.5 && fwd < 8.5 && Math.abs(rx * nx + rz * nz) < 2.4) {
                blocked = true;
                if (fwd < 3.8) hardStop = true;
                break;
              }
            }
          }

          const targetSpd = blocked ? 0 : v.aiSpeed;
          v.speed = THREE.MathUtils.damp(v.speed, targetSpd, hardStop ? 12 : blocked ? 7.2 : 3.6, dt);
          if (hardStop && v.speed < 0.8) v.speed = 0;

          // Realistic nose-dive suspension pitch & bright brake lights when stopping
          const targetPitch = blocked && v.speed > 0.6 ? 0.055 : 0;
          v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 8, dt);
          const brakeGlow = blocked ? 3.8 : 1.0;
          for (const tl of v.rig.taillights) {
            const tm = tl.material as THREE.MeshStandardMaterial;
            if (tm && 'emissiveIntensity' in tm) tm.emissiveIntensity = brakeGlow;
          }

          if (v.aiAxis === 'x') {
            v.x += v.aiDir * v.speed * dt;
            v.heading = v.aiDir === 1 ? Math.PI / 2 : -Math.PI / 2;
          } else {
            v.z += v.aiDir * v.speed * dt;
            v.heading = v.aiDir === 1 ? 0 : Math.PI;
          }
          // Recycle distant AI traffic onto stitched 80m roads around player forever
          if (Math.hypot(v.x - this.player.x, v.z - this.player.z) > 195) {
            if (v.aiAxis === 'x') {
              const nearestZ = Math.round((this.player.z + 40) / ROAD_STEP) * ROAD_STEP - 40;
              v.z = nearestZ + (v.aiDir === 1 ? LANE_OFFSET : -LANE_OFFSET);
              v.x = this.player.x - v.aiDir * (120 + Math.random() * 55);
            } else {
              const nearestX = Math.round((this.player.x + 40) / ROAD_STEP) * ROAD_STEP - 40;
              v.x = nearestX + (v.aiDir === 1 ? LANE_OFFSET : -LANE_OFFSET);
              v.z = this.player.z - v.aiDir * (120 + Math.random() * 55);
            }
          }
        }
        v.wheelSpin += (v.speed / 0.36) * dt;
      }

      // Vehicle-to-player-vehicle collision check
      if (pv && v !== pv && this.phase === 'playing') {
        const dx = pv.x - v.x;
        const dz = pv.z - v.z;
        const minDist = (VEHICLE_SPECS[pv.kind].width + VEHICLE_SPECS[v.kind].width) * 0.62;
        const dist = Math.hypot(dx, dz);
        if (dist < minDist && dist > 0.01) {
          const push = (minDist - dist) * 0.52;
          const nx = dx / dist;
          const nz = dz / dist;
          pv.x += nx * push;
          pv.z += nz * push;
          v.x -= nx * push;
          v.z -= nz * push;
          const impact = Math.min(1, Math.abs(pv.speed) / 28);
          if (impact > 0.22) {
            this.audio.playImpact(impact);
            this.shakeIntensity = Math.max(this.shakeIntensity, impact * 0.5);
            if (impact > 0.52) this.hitstopTimer = 0.032;
            this.particles.emitBurst((pv.x + v.x) / 2, 0.9, (pv.z + v.z) / 2, 0xf59e0b, 10);
            pv.speed *= 0.62;
            this.carDamage = Math.min(100, this.carDamage + impact * 12);
            this.applyDamage(Math.round(impact * 8));
            if (!this.trainer.neverWanted && (v.isPolice || impact > 0.5)) {
              this.player.wanted = Math.min(6, this.player.wanted + 1);
              this.player.wantedDecayTimer = 0;
            }
          }
        }
      }

      // Apply transforms to rig
      v.rig.root.position.set(v.x, v.y, v.z);
      v.rig.root.rotation.y = v.heading;
      v.rig.bodyTilt.rotation.z = v.roll;
      v.rig.bodyTilt.rotation.x = v.pitch;
      for (const w of v.rig.wheels) w.rotation.x = v.wheelSpin;
      for (const p of v.rig.frontSteerPivots) p.rotation.y = v.steerAngle;
    }

    // Dynamic real-time headlight projection ahead of player's car
    if (pv && isDark) {
      const fwd = 7.5;
      this.headLightDyn.position.set(pv.x + Math.sin(pv.heading) * fwd, pv.y + 1.25, pv.z + Math.cos(pv.heading) * fwd);
      this.headLightDyn.intensity = this.atmosphere === 'night' ? 32 : this.atmosphere === 'monsoon' ? 20 : 12;
    } else {
      this.headLightDyn.intensity = 0;
    }

    // Dynamic flashing red/blue police siren illumination
    if (nearestCop && nearestCopDist < 65) {
      const flash = Math.sin(this.elapsed * 14) > 0;
      this.sirenLightDyn.position.set(nearestCop.x, nearestCop.y + 2.6, nearestCop.z);
      this.sirenLightDyn.color.setHex(flash ? 0xef4444 : 0x3b82f6);
      this.sirenLightDyn.intensity = this.atmosphere === 'night' ? 28 : 14;
    } else {
      this.sirenLightDyn.intensity = 0;
    }
  }

  private updateNpcs(dt: number): void {
    for (const npc of this.npcs) {
      let npcState: CharacterAnimState = 'walk';
      if (this.trainer.riotMode && npc.scaredTimer < 1.2) {
        npc.scaredTimer = 3.2;
        const ang = Math.atan2(npc.x - this.player.x, npc.z - this.player.z) + (Math.random() - 0.5) * 1.4;
        npc.vx = Math.sin(ang) * 5.8;
        npc.vz = Math.cos(ang) * 5.8;
      }
      if (npc.scaredTimer > 0) {
        npc.scaredTimer -= dt;
        const next = this.resolveBuildingCollision(npc.x + npc.vx * dt, npc.z + npc.vz * dt, 0.45);
        npc.x = next.x;
        npc.z = next.z;
        npc.heading = Math.atan2(npc.vx, npc.vz);
        npc.phase += dt * 13.5;
        npcState = 'panic';
      } else {
        const dPlayer = Math.hypot(this.player.x - npc.x, this.player.z - npc.z);
        if (this.player.inVehicle && dPlayer < 6.5 && Math.abs(this.player.inVehicle.speed) > 6) {
          npc.scaredTimer = 1.6;
          const ang = Math.atan2(npc.x - this.player.x, npc.z - this.player.z);
          npc.vx = Math.sin(ang) * 5.2;
          npc.vz = Math.cos(ang) * 5.2;
          npcState = 'panic';
        } else if (npc.stationaryMode && npc.stationaryMode !== 'none') {
          npcState = npc.stationaryMode;
        } else {
          if (npc.axis === 'x') {
            npc.x += npc.dir * npc.speed * dt;
            npc.heading = npc.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
          } else {
            npc.z += npc.dir * npc.speed * dt;
            npc.heading = npc.dir === 1 ? 0 : Math.PI;
          }
          // Recycle far pedestrians onto sidewalks near the player's current sector
          if (Math.hypot(npc.x - this.player.x, npc.z - this.player.z) > 170) {
            if (npc.axis === 'x') {
              const nearestZ = Math.round((this.player.z + 40) / ROAD_STEP) * ROAD_STEP - 40;
              npc.z = nearestZ + (Math.random() > 0.5 ? 10.6 : -10.6);
              npc.x = this.player.x + (Math.random() - 0.5) * 160;
            } else {
              const nearestX = Math.round((this.player.x + 40) / ROAD_STEP) * ROAD_STEP - 40;
              npc.x = nearestX + (Math.random() > 0.5 ? 10.6 : -10.6);
              npc.z = this.player.z + (Math.random() - 0.5) * 160;
            }
          }
          const cadenceMult = npc.rig.archetype === 'kid' ? 1.45 : npc.rig.archetype === 'elder' ? 0.72 : 1.0;
          npc.phase += dt * 4.8 * cadenceMult;
          npcState = 'walk';
        }
      }

      applyCharacterAnimation(npc.rig, {
        state: npcState,
        phase: npc.phase,
        time: this.elapsed + npc.phase * 0.25,
        dt,
        weight: npc.rig.weight,
        isElder: npc.rig.archetype === 'elder',
      });
      npc.rig.root.position.set(npc.x, 0, npc.z);
      npc.rig.root.rotation.y = npc.heading;
    }
  }

  private updateCamera(dt: number, speedRatio: number): void {
    if (this.phase === 'title') {
      // Sweeping golden-hour Marine Promenade cinematic orbit
      this.titleAngle += dt * 0.14;
      const rx = Math.sin(this.titleAngle) * 38;
      const rz = 76 + Math.cos(this.titleAngle) * 20;
      _camPos.set(rx, 11.5 + Math.sin(this.elapsed * 0.4) * 1.4, rz);
      _lookAt.set(0, 4.2, 86);
      this.currentCamPos.lerp(_camPos, Math.min(1, dt * 3));
      this.currentLookAt.lerp(_lookAt, Math.min(1, dt * 3));
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const inCar = Boolean(this.player.inVehicle);
    const h = this.player.heading;
    const sinH = Math.sin(h);
    const cosH = Math.cos(h);

    let targetFov = inCar ? 58 + speedRatio * 14 : 56;
    if (this.player.slowMo) targetFov -= 6;

    if (this.cameraMode === 'hood' && inCar) {
      _camPos.set(this.player.x + sinH * 0.8, this.player.y + 1.55, this.player.z + cosH * 0.8);
      _lookAt.set(this.player.x + sinH * 24, this.player.y + 1.2, this.player.z + cosH * 24);
      this.currentCamPos.copy(_camPos);
      this.currentLookAt.copy(_lookAt);
    } else if (this.cameraMode === 'aim') {
      // RE4 over-the-shoulder right-offset precision camera
      const backDist = inCar ? 5.6 : 2.95;
      const rightOffset = inCar ? 1.15 : 0.78;
      const height = inCar ? 2.65 : 1.88;
      const rightX = -cosH;
      const rightZ = sinH;
      _camPos.set(
        this.player.x - sinH * backDist + rightX * rightOffset,
        this.player.y + height,
        this.player.z - cosH * backDist + rightZ * rightOffset,
      );
      _lookAt.set(
        this.player.x + sinH * 14 + rightX * rightOffset * 0.55,
        this.player.y + (inCar ? 1.45 : 1.55),
        this.player.z + cosH * 14 + rightZ * rightOffset * 0.55,
      );
      this.currentCamPos.lerp(_camPos, Math.min(1, dt * 11));
      this.currentLookAt.lerp(_lookAt, Math.min(1, dt * 14));
      targetFov = 46;
    } else if (this.cameraMode === 'orbit') {
      // 270°/360° Free-Look & Turntable Showcase Camera around vehicle or hero
      if (this.orbitTurntable) {
        this.orbitYaw += dt * 0.55;
      }
      const cosP = Math.cos(this.orbitPitch);
      const dist = this.orbitDist;
      const targetY = this.player.y + (inCar ? 1.15 : 1.25);
      _camPos.set(
        this.player.x + Math.sin(this.orbitYaw) * cosP * dist,
        targetY + Math.sin(this.orbitPitch) * dist,
        this.player.z + Math.cos(this.orbitYaw) * cosP * dist,
      );
      _lookAt.set(this.player.x, targetY, this.player.z);
      this.currentCamPos.lerp(_camPos, Math.min(1, dt * 10));
      this.currentLookAt.lerp(_lookAt, Math.min(1, dt * 12));
      targetFov = inCar ? 48 : 50;
    } else if (this.cameraMode === 'top') {
      _camPos.set(this.player.x, this.player.y + 38, this.player.z + 18);
      _lookAt.set(this.player.x, this.player.y, this.player.z);
      this.currentCamPos.lerp(_camPos, Math.min(1, dt * 6));
      this.currentLookAt.lerp(_lookAt, Math.min(1, dt * 8));
    } else {
      const dist = this.cameraMode === 'close' ? (inCar ? 6.8 : 4.2) : (inCar ? 10.2 : 6.4);
      const height = this.cameraMode === 'close' ? (inCar ? 3.2 : 2.5) : (inCar ? 4.8 : 3.2);
      _camPos.set(this.player.x - sinH * dist, this.player.y + height, this.player.z - cosH * dist);
      _lookAt.set(this.player.x + sinH * 4, this.player.y + 1.35, this.player.z + cosH * 4);
      this.currentCamPos.lerp(_camPos, Math.min(1, dt * (inCar ? 6.5 : 8)));
      this.currentLookAt.lerp(_lookAt, Math.min(1, dt * 10));
    }

    // Decaying camera shake
    let sx = 0;
    let sy = 0;
    if (this.shakeIntensity > 0.005) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-9 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    _camTarget.copy(this.currentCamPos);
    _camTarget.x += sx;
    _camTarget.y += sy;
    this.camera.position.copy(_camTarget);
    this.camera.lookAt(this.currentLookAt);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();
  }

  private emitHud(): void {
    const nearVeh = this.player.inVehicle ? null : this.findNearestVehicle(5.6);
    const blips: MinimapBlip[] = [];
    for (const v of this.vehicles) {
      if (v === this.player.inVehicle) continue;
      blips.push({
        x: v.x,
        z: v.z,
        type: v.isPolice ? 'police' : 'vehicle',
        heading: v.heading,
      });
    }
    blips.push({ x: this.currentMission.x, z: this.currentMission.z, type: 'mission' });
    blips.push({ x: this.activeEvent.x, z: this.activeEvent.z, type: 'event' });
    blips.push({ x: REPAIR_BAY.x, z: REPAIR_BAY.z, type: 'repair' });

    const speedKmh = this.player.inVehicle
      ? Math.round(Math.abs(this.player.inVehicle.speed) * 3.6)
      : 0;
    let gear = 'N';
    if (this.player.inVehicle) {
      const spd = this.player.inVehicle.speed;
      if (spd < -0.5) gear = 'R';
      else if (spd < 0.8) gear = 'N';
      else {
        const ratio = Math.min(1, spd / VEHICLE_SPECS[this.player.inVehicle.kind].maxSpeed);
        gear = String(Math.min(6, Math.max(1, Math.ceil(ratio * 5.6))));
      }
    }

    this.onHudUpdate({
      phase: this.phase,
      protagonist: this.protagonist,
      animState: this.player.inVehicle ? 'driving' : this.animState,
      crouching: this.crouching,
      dodging: this.dodgeTimer > 0,
      wheelOpen: this.wheelOpen,
      mapOpen: this.mapOpen,
      trainerOpen: this.trainerOpen,
      trainer: { ...this.trainer },
      eagleEye: this.eagleEye,
      radio: this.radio,
      inventory: this.inventory,
      activeEvent: this.activeEvent,
      eventDistance: Math.round(
        Math.hypot(this.player.x - this.activeEvent.x, this.player.z - this.activeEvent.z),
      ),
      cash: this.player.cash,
      bestCash: this.player.bestCash,
      health: this.player.health,
      armor: this.player.armor,
      nitro: Math.round(this.player.nitro),
      speedKmh,
      gear,
      carDamage: Math.round(this.carDamage),
      bestSpeedKmh: this.bestSpeedKmh,
      wanted: this.player.wanted,
      inVehicle: Boolean(this.player.inVehicle),
      vehicleName: this.player.inVehicle ? VEHICLE_SPECS[this.player.inVehicle.kind].name : 'On Foot',
      vehicleKind: this.player.inVehicle?.kind ?? null,
      nearVehicleName: nearVeh ? VEHICLE_SPECS[nearVeh.kind].name : null,
      slowMo: this.player.slowMo || this.wheelOpen,
      slowMoEnergy: Math.round(this.player.slowMoEnergy),
      atmosphere: this.atmosphere,
      cameraMode: this.cameraMode,
      muted: this.muted,
      missionTitle: this.currentMission.title,
      missionReward: this.currentMission.reward,
      missionDistance: Math.round(
        Math.hypot(this.player.x - this.currentMission.x, this.player.z - this.currentMission.z),
      ),
      missionCompleted: this.player.missions,
      playerX: this.player.x,
      playerZ: this.player.z,
      playerHeading: this.player.heading,
      blips,
      toast: this.toast,
      repairNearby: Math.hypot(this.player.x - REPAIR_BAY.x, this.player.z - REPAIR_BAY.z) < REPAIR_BAY.radius + 6,
      driftScore: this.player.driftScore,
      fps: this.fps,
      currentBiome: this.currentBiome,
      biomeLabel: this.biomeLabel,
      chunkX: this.chunkX,
      chunkZ: this.chunkZ,
      discoveredCount: this.worldStreamer ? this.worldStreamer.getDiscoveredCount() : 4,
      discoveredChunks: this.worldStreamer ? this.worldStreamer.getDiscoveredChunks() : [],
      worldSeed: this.worldSeed,
      activeEmote: this.activeEmote,
      climbPrompt: this.player.inVehicle ? null : this.climbPrompt,
      orbitTurntable: this.orbitTurntable,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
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
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.phase !== 'paused' && !this.mapOpen && !this.trainerOpen) {
      this.updateSimulation(rawDt);
    }

    if (this.isSoftwareGl || !this.composer) {
      this.renderer.render(this.scene, this.camera);
    } else {
      try {
        this.composer.render();
      } catch {
        this.composer = null;
        this.renderer.render(this.scene, this.camera);
      }
    }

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
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handleOrbitDown);
    window.removeEventListener('pointermove', this.handleOrbitMove);
    window.removeEventListener('pointerup', this.handleOrbitUp);
    dom.removeEventListener('wheel', this.handleOrbitWheel);
    this.persist();
    this.audio.dispose();
    this.particles.dispose();
    this.fracture.dispose();
    this.worldStreamer.dispose();
    this.city.dispose();
    this.textures.dispose();
    if (this.skyTex) this.skyTex.dispose();
    if (this.envTex) this.envTex.dispose();
    if (this.composer) {
      try {
        this.composer.dispose();
      } catch {
        // ignore composer dispose errors
      }
      this.composer = null;
    }
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
