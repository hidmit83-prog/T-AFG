import * as THREE from 'three';
import {
  DEFAULT_ATTACHMENTS,
  GRIP_SPECS,
  MAG_SPECS,
  MUZZLE_SPECS,
  SCOPE_SPECS,
  type LoadoutAttachments,
} from './attachments';
import { TacticalAudio } from './audio';
import { MAP_CONFIGS, type MapId } from './maps';
import {
  BOT_PALETTES,
  buildCrateCluster,
  buildDropPlane,
  buildEnterableHouse,
  buildLootMesh,
  buildSandbagWall,
  buildShippingContainer,
  buildVehicleRig,
  buildWatchtower,
  createCharacterRig,
  getRarityColor,
  type CharacterRig,
  type VehicleRig,
} from './models';
import { createGameSession, generateRoomCode, type NetworkAdapter } from './network';
import { CHARACTER_SKINS, type SkinId } from './skins';
import {
  getFloorHeightWithStructures,
  getIslandColor,
  getTerrainHeight,
  ISLAND_RADIUS,
  makeBoxCollider,
  PLAYABLE_RADIUS,
  raycastColliders,
  resolveCircleCollisions,
  setActiveTerrainMap,
  WATER_LEVEL,
  type Collider,
} from './terrain';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  RARITY_DAMAGE_MULT,
  RARITY_RANK,
  RARITY_RELOAD_MULT,
  WEAPON_ORDER,
  WEAPON_SPECS,
  type ActiveVehicleState,
  type Difficulty,
  type FloatingDamageNumber,
  type GamePhase,
  type GraphicsQuality,
  type HudSnapshot,
  type KillFeedEntry,
  type LootRarity,
  type MatchStats,
  type MinimapBlip,
  type NearbyLoot,
  type NearbyVehiclePrompt,
  type VehicleKind,
  type WeaponId,
  type WeaponSlotState,
} from './types';

export type LobbyTab = 'lobby' | 'loadout' | 'skins' | 'settings';

export interface EngineInitOptions {
  mapId?: MapId;
  skinId?: SkinId;
  graphicsQuality?: GraphicsQuality;
  autoFire?: boolean;
  soundMuted?: boolean;
  difficulty?: Difficulty;
  selectedWeapon?: WeaponId;
  attachments?: LoadoutAttachments;
  sensitivity?: number;
}

interface BotEntity {
  id: number;
  name: string;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  alive: boolean;
  airState: 'plane' | 'freefall' | 'parachute' | 'ground';
  planeDropT: number;
  steerTargetX: number;
  steerTargetZ: number;
  weapon: WeaponId;
  hasWeapon: boolean;
  weaponRarity: LootRarity;
  lootTargetId: number | null;
  aimWarmupTimer: number;
  aiAccumDt: number;
  lastMoveX: number;
  lastMoveZ: number;
  preferredMidWeapon: WeaponId;
  ammo: number;
  fireCooldown: number;
  stateTimer: number;
  strafeDir: number;
  wanderX: number;
  wanderZ: number;
  muzzleTimer: number;
  hitFlashTimer: number;
  lastFiringTime: number;
  walkPhase: number;
  aggroActorId: number | null; // -1 = player
  aggroTimer: number;
  burstLeft: number;
  medkits: number;
  healTimer: number;
  isCrouching: boolean;
}

interface VehicleEntity {
  id: number;
  kind: VehicleKind;
  name: string;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  hp: number;
  maxHp: number;
  wheelSpin: number;
  alive: boolean;
  hitCooldown: number;
  pitchSmooth: number;
  rollSmooth: number;
}

interface LootEntity {
  id: number;
  kind: 'weapon' | 'medkit' | 'bandage' | 'ammo' | 'shield' | 'airdrop' | 'attachment' | 'lootbox';
  weaponId?: WeaponId;
  rarity: LootRarity;
  label: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  floatingItem?: THREE.Object3D;
  collected: boolean;
  bobPhase: number;
  falling?: boolean;
}

interface TracerEffect {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface ParticleEffect {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rotVx: number;
  rotVy: number;
  life: number;
  maxLife: number;
  scaleGrow: number;
  gravity: number;
}

interface WorldDamageNumber {
  id: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  amount: number;
  headshot: boolean;
  kill: boolean;
  life: number;
  maxLife: number;
}

const TOTAL_PLAYERS = 50;
const BOT_NAMES = [
  'Ghost', 'Viper', 'Kestrel', 'Atlas', 'Nomad', 'Cipher', 'Rook', 'Striker',
  'Maverick', 'Talon', 'Vector', 'Specter', 'Kodiak', 'Falcon', 'Orion', 'Sable',
  'Warden', 'Jackal', 'Cobra', 'Reaper', 'Apex', 'Phantom', 'Ranger', 'Hawk',
  'Lynx', 'Valkyrie', 'Drake', 'Nova', 'Storm', 'Shadow', 'Wolf', 'Raven',
  'Titan', 'Blaze', 'Echo', 'Pulse', 'Frost', 'Onyx', 'Spartan', 'Zero',
  'Rogue', 'Vortex', 'Comet', 'Banshee', 'SniperX', 'Hunter', 'Delta', 'Bravo', 'Alpha',
];

const ZONE_STAGES = [
  { wait: 18, shrink: 18, radius: 74, dps: 3.0 },
  { wait: 16, shrink: 16, radius: 46, dps: 5.5 },
  { wait: 14, shrink: 14, radius: 24, dps: 8.5 },
  { wait: 12, shrink: 12, radius: 9, dps: 12.0 },
  { wait: 8, shrink: 12, radius: 0, dps: 16.0 },
];

const DEFAULT_MAX_SLOTS = 12;

export class BattleRoyaleEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onMatchEnd: (stats: MatchStats, won: boolean) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fillLight!: THREE.DirectionalLight;
  private skyMat!: THREE.ShaderMaterial;
  private waterMesh!: THREE.Mesh;
  private waterMat!: THREE.MeshStandardMaterial;
  private textures: ProceduralTextureSet;
  private audio = new TacticalAudio();
  private network: NetworkAdapter;

  private isSoftwareGl = false;
  private worldGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();

  private phase: GamePhase = 'title';
  private lobbyTab: LobbyTab = 'lobby';
  private difficulty: Difficulty = 'normal';
  private mapId: MapId = 'aurora';
  private skinId: SkinId = 'ranger';
  private graphicsQuality: GraphicsQuality = 'low';
  private defaultWeapon: WeaponId = 'ar';
  private attachments: LoadoutAttachments = { ...DEFAULT_ATTACHMENTS };
  private sensitivity = 1.0;
  private autoFire = false;
  private pausedByVisibility = false;
  private contextLost = false;

  private rafId = 0;
  private pendingSoftwareTimer: number | null = null;
  private disposed = false;
  private lastTime = 0;
  private elapsedTime = 0;
  private hudTimer = 0;
  private frameCounter = 0;

  // Player state
  private playerRig: CharacterRig;
  private px = 0;
  private py = 8;
  private pz = 22;
  private vy = 0;
  private onGround = true;
  private yaw = 0;
  private pitch = 0.08;
  private health = 100;
  private maxHealth = 100;
  private shield = 25;
  private maxShield = 100;
  private isCrouching = false;
  private isSprinting = false;
  private isAds = false;
  private isFiring = false;
  private isReloading = false;
  private reloadTimer = 0;
  private isHealing = false;
  private healingKind: 'medkit' | 'bandage' | 'armor' | null = null;
  private healTimer = 0;
  private healDuration = 2.0;

  // Inventory (starts unarmed on every drop)
  private hasWeapon = false;
  private medkits = 1;
  private bandages = 2;
  private armorPlates = 0;
  private activeWeaponId: WeaponId = 'ar';
  private weaponSlots: Record<WeaponId, WeaponSlotState> = this.createInitialWeaponSlots();
  private fireCooldown = 0;
  private playerHurtGrace = 0;
  private muzzleTimer = 0;
  private recoilKickZ = 0;
  private recoilKickPitch = 0;
  private recoilAccum = 0;
  private walkPhase = 0;
  private stepTimer = 0;
  private landCompress = 0;
  private hitFlashTimer = 0;
  private cameraShake = 0;
  private damageFlash = 0;
  private damageAngle: number | null = null;
  private damageAngleTimer = 0;
  private hitMarker = { active: false, headshot: false, kill: false, timestamp: 0 };
  private targetName: string | null = null;
  private targetHpPct: number | null = null;
  private targetCheckTimer = 0;

  // Vehicles
  private vehicles: VehicleEntity[] = [];
  private activeVehicle: VehicleEntity | null = null;
  private nearbyVehicle: NearbyVehiclePrompt | null = null;
  private vehicleBoosting = false;

  // Drop plane
  private planeMesh: THREE.Group;
  private planePropL: THREE.Mesh;
  private planePropR: THREE.Mesh;
  private planeActive = false;
  private planeT = 0;
  private planeStartX = -118;
  private planeStartZ = -70;
  private planeEndX = 118;
  private planeEndZ = 70;
  private planeY = 68;
  private planeX = 0;
  private planeZ = 0;
  private planeYaw = 0;

  // Airdrop
  private airdropTimer = 38;
  private airdropActive = false;

  // Lobby showcase orbit
  private titleOrbit = 0;
  private lobbyCamPos = new THREE.Vector3();
  private lobbyCamLook = new THREE.Vector3();
  private lobbyCamInitialized = false;

  // Input
  private joyX = 0;
  private joyY = 0;
  private keys = new Set<string>();

  // World entities
  private colliders: Collider[] = [];
  private structureBlips: Array<{ x: number; z: number; w: number; d: number; rot: number }> = [];
  private bots: BotEntity[] = [];
  private lootItems: LootEntity[] = [];
  private nextLootId = 1;
  private nearbyLoot: NearbyLoot | null = null;
  private tracers: TracerEffect[] = [];
  private particles: ParticleEffect[] = [];
  private damageNumbers: WorldDamageNumber[] = [];
  private nextDmgId = 1;
  private killFeed: KillFeedEntry[] = [];
  private nextKillId = 1;

  // Shared particle geometries
  private shellGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.09, 5);
  private shellMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.85, roughness: 0.25 });
  private smokeGeo = new THREE.DodecahedronGeometry(0.14, 0);
  private sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);

  // Safe zone
  private zoneMesh!: THREE.Mesh;
  private zoneRingMesh!: THREE.Mesh;
  private zoneStage = 0;
  private zoneShrinking = false;
  private zoneTimer = ZONE_STAGES[0].wait;
  private zoneX = 0;
  private zoneZ = 0;
  private zoneRadius = 112;
  private startZoneX = 0;
  private startZoneZ = 0;
  private startZoneRadius = 112;
  private nextZoneX = 0;
  private nextZoneZ = 0;
  private nextZoneRadius = ZONE_STAGES[0].radius;

  // Match stats
  private matchTime = 0;
  private kills = 0;
  private damageDealt = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private headshots = 0;
  private distanceDriven = 0;
  private weaponKills: Record<string, number> = {};

  // Reusable math objects
  private tmpVecA = new THREE.Vector3();
  private tmpVecB = new THREE.Vector3();
  private tmpVecC = new THREE.Vector3();

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onResizeBound: () => void;
  private onVisibilityBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMatchEnd: (stats: MatchStats, won: boolean) => void,
    initialOptions?: EngineInitOptions
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onMatchEnd = onMatchEnd;

    if (initialOptions?.mapId) this.mapId = initialOptions.mapId;
    if (initialOptions?.skinId) this.skinId = initialOptions.skinId;
    if (initialOptions?.graphicsQuality) this.graphicsQuality = initialOptions.graphicsQuality;
    if (initialOptions?.difficulty) this.difficulty = initialOptions.difficulty;
    if (initialOptions?.autoFire !== undefined) this.autoFire = initialOptions.autoFire;
    if (initialOptions?.soundMuted !== undefined) this.audio.setMuted(initialOptions.soundMuted);
    if (initialOptions?.selectedWeapon) this.defaultWeapon = initialOptions.selectedWeapon;
    if (initialOptions?.attachments) this.attachments = { ...initialOptions.attachments };
    if (typeof initialOptions?.sensitivity === 'number') {
      this.sensitivity = Math.max(0.4, Math.min(2.0, initialOptions.sensitivity));
    }

    this.network = createGameSession();
    this.network.connect(generateRoomCode(), this.mapId, this.skinId);

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    this.isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQualitySettings();

    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.3,
      this.graphicsQuality === 'low'
        ? 245
        : this.graphicsQuality === 'medium'
        ? 320
        : this.graphicsQuality === 'high'
        ? 400
        : 480
    );

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const targetAniso =
      this.graphicsQuality === 'low'
        ? 1
        : this.graphicsQuality === 'medium'
        ? Math.min(2, maxAniso)
        : this.graphicsQuality === 'high'
        ? Math.min(4, maxAniso)
        : maxAniso;
    this.textures = createProceduralTextures(targetAniso);

    this.setupLightingAndSky();
    this.setupZoneVisuals();
    this.applyQualitySettings();
    this.scene.add(this.worldGroup);
    this.scene.add(this.dynamicGroup);

    const planeBuilt = buildDropPlane();
    this.planeMesh = planeBuilt.group;
    this.planePropL = planeBuilt.propL;
    this.planePropR = planeBuilt.propR;
    this.planeMesh.visible = false;
    this.scene.add(this.planeMesh);

    const skin = CHARACTER_SKINS[this.skinId];
    this.playerRig = createCharacterRig(skin, this.textures, false, this.graphicsQuality !== 'low');
    this.playerRig.applyAttachments(this.attachments);
    this.playerRig.setWeapon(this.defaultWeapon);
    this.activeWeaponId = this.defaultWeapon;
    this.scene.add(this.playerRig.root);

    this.buildMapWorld();
    this.positionTitleShowcase();

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onResizeBound = () => this.handleResize();
    this.onVisibilityBound = () => {
      if (document.hidden) {
        this.pausedByVisibility = true;
        this.audio.stopEngine();
        if (this.phase === 'playing') this.pauseGame();
      } else {
        this.pausedByVisibility = false;
        this.lastTime = performance.now();
        this.scheduleNextFrame();
      }
    };
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.contextLost = true;
      cancelAnimationFrame(this.rafId);
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.lastTime = performance.now();
      this.scheduleNextFrame();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('resize', this.onResizeBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound, false);

    this.emitHud();
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private getMaxMag(weaponId: WeaponId): number {
    return Math.max(1, Math.round(WEAPON_SPECS[weaponId].magSize * MAG_SPECS[this.attachments.mag].magMult));
  }

  private createInitialWeaponSlots(): Record<WeaponId, WeaponSlotState> {
    const slots = {} as Record<WeaponId, WeaponSlotState>;
    WEAPON_ORDER.forEach((id) => {
      const s = WEAPON_SPECS[id];
      slots[id] = {
        id,
        unlocked: false,
        ammo: 0,
        reserve: 0,
        rarity: s.rarity,
      };
    });
    return slots;
  }

  private applyQualitySettings() {
    const dpr = window.devicePixelRatio || 1;
    if (this.isSoftwareGl || this.graphicsQuality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (this.graphicsQuality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.25));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.BasicShadowMap;
    } else if (this.graphicsQuality === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.6));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    if (this.camera) {
      this.camera.far =
        this.graphicsQuality === 'low'
          ? 245
          : this.graphicsQuality === 'medium'
          ? 320
          : this.graphicsQuality === 'high'
          ? 400
          : 480;
      this.camera.updateProjectionMatrix();
    }
    if (this.textures) {
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.textures.setAnisotropy(
        this.graphicsQuality === 'low'
          ? 1
          : this.graphicsQuality === 'medium'
          ? Math.min(2, maxAniso)
          : this.graphicsQuality === 'high'
          ? Math.min(4, maxAniso)
          : maxAniso
      );
    }
    if (this.waterMat) {
      this.waterMat.bumpMap = this.graphicsQuality === 'low' ? null : this.textures.waterNormal;
      this.waterMat.needsUpdate = true;
    }
    if (this.fillLight) {
      this.fillLight.visible = this.graphicsQuality !== 'low';
    }
    if (this.sunLight) {
      const smSize =
        this.graphicsQuality === 'ultra' ? 2048 : this.graphicsQuality === 'high' ? 1024 : 512;
      if (this.sunLight.shadow.mapSize.x !== smSize) {
        this.sunLight.shadow.mapSize.set(smSize, smSize);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.sunLight.castShadow = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    }
  }

  private setupLightingAndSky() {
    const m = MAP_CONFIGS[this.mapId];
    this.scene.fog = new THREE.FogExp2(m.fogColor, m.fogDensity);

    this.hemiLight = new THREE.HemisphereLight(m.hemiSky, m.hemiGround, m.hemiIntensity * 1.06);
    this.scene.add(this.hemiLight);

    // Subtle cool back-rim fill light enabled on Medium / High / Ultra for crisp character & weapon separation
    this.fillLight = new THREE.DirectionalLight(0xa5d8ff, 0.38);
    this.fillLight.position.set(-54, 42, -52);
    this.fillLight.visible = this.graphicsQuality !== 'low';
    this.scene.add(this.fillLight);

    this.sunLight = new THREE.DirectionalLight(m.sunColor, m.sunIntensity * 1.04);
    this.sunLight.position.set(68, 92, 44);
    this.sunLight.castShadow = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    const smSize =
      this.graphicsQuality === 'ultra' ? 2048 : this.graphicsQuality === 'high' ? 1024 : 512;
    this.sunLight.shadow.mapSize.set(smSize, smSize);
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 260;
    const d = 105;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const skyGeo = new THREE.SphereGeometry(340, 24, 14);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(m.skyTop) },
        midColor: { value: new THREE.Color(m.skyMid) },
        horizonColor: { value: new THREE.Color(m.skyHorizon) },
        sunDir: { value: new THREE.Vector3(68, 92, 44).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.22, 0.85, h));
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.94, 0.8) * pow(sunDot, 220.0) * 1.1;
          col += vec3(1.0, 0.88, 0.72) * pow(sunDot, 16.0) * 0.22;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));

    this.waterMat = new THREE.MeshStandardMaterial({
      color: m.waterColor,
      roughness: 0.22,
      metalness: 0.35,
      bumpMap: this.textures.waterNormal,
      bumpScale: 0.14,
      transparent: true,
      opacity: 0.94,
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 1, 1), this.waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = WATER_LEVEL;
    this.scene.add(this.waterMesh);
  }

  private setupZoneVisuals() {
    const m = MAP_CONFIGS[this.mapId];
    const wallGeo = new THREE.CylinderGeometry(1, 1, 52, 48, 1, true);
    const wallMat = new THREE.MeshBasicMaterial({
      color: m.zoneWallColor,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.zoneMesh = new THREE.Mesh(wallGeo, wallMat);
    this.zoneMesh.visible = false;
    this.scene.add(this.zoneMesh);

    const ringGeo = new THREE.RingGeometry(0.985, 1.0, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: m.zoneWallColor,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.zoneRingMesh.visible = false;
    this.scene.add(this.zoneRingMesh);
  }

  private applyThemeColors() {
    const m = MAP_CONFIGS[this.mapId];
    (this.scene.fog as THREE.FogExp2).color.setHex(m.fogColor);
    (this.scene.fog as THREE.FogExp2).density = this.graphicsQuality === 'low' ? m.fogDensity * 1.25 : m.fogDensity;
    this.sunLight.color.setHex(m.sunColor);
    this.sunLight.intensity = m.sunIntensity;
    this.hemiLight.color.setHex(m.hemiSky);
    this.hemiLight.groundColor.setHex(m.hemiGround);
    this.hemiLight.intensity = m.hemiIntensity;
    this.skyMat.uniforms.topColor.value.setHex(m.skyTop);
    this.skyMat.uniforms.midColor.value.setHex(m.skyMid);
    this.skyMat.uniforms.horizonColor.value.setHex(m.skyHorizon);
    this.waterMat.color.setHex(m.waterColor);
    (this.zoneMesh.material as THREE.MeshBasicMaterial).color.setHex(m.zoneWallColor);
    (this.zoneRingMesh.material as THREE.MeshBasicMaterial).color.setHex(m.zoneWallColor);
  }

  private clearGroup(g: THREE.Group) {
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && m.geometry !== this.shellGeo && m.geometry !== this.smokeGeo && m.geometry !== this.sparkGeo) {
        m.geometry.dispose();
      }
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (mat !== this.shellMat) mat.dispose();
        });
      }
    });
    g.clear();
  }

  private buildMapWorld() {
    setActiveTerrainMap(this.mapId);
    this.applyThemeColors();
    this.clearGroup(this.worldGroup);
    this.colliders = [];
    this.structureBlips = [];

    const m = MAP_CONFIGS[this.mapId];

    // Terrain heightfield scaled cleanly across Low / Medium / High / Ultra
    const segs =
      this.graphicsQuality === 'low'
        ? 48
        : this.graphicsQuality === 'medium'
        ? 64
        : this.graphicsQuality === 'high'
        ? 80
        : 96;
    const size = ISLAND_RADIUS * 2.45;
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);
      const [r, g, b] = getIslandColor(x, z, y);
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.groundDetail,
      roughness: 0.94,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.worldGroup.add(terrainMesh);

    // 4 Enterable Tactical Houses (hollow rooms with real doorways & interior cover)
    const pois: Array<{ x: number; z: number; w: number; d: number; h: number; rot: number; roofIdx: number }> = [
      { x: 0, z: -2, w: 12, d: 10, h: 3.9, rot: 0.12, roofIdx: 0 },      // Central Fort
      { x: 42, z: 22, w: 11, d: 9, h: 3.8, rot: -0.55, roofIdx: 1 },     // Eastern Compound
      { x: -42, z: -18, w: 10.5, d: 9, h: 3.7, rot: 0.42, roofIdx: 2 },  // Western Outpost
      { x: 8, z: -48, w: 10, d: 8.5, h: 3.8, rot: -0.2, roofIdx: 0 },    // Northern Radar
    ];

    pois.forEach((p) => {
      const gy = getTerrainHeight(p.x, p.z);
      const built = buildEnterableHouse(p.w, p.d, p.h, this.textures, m.roofTints[p.roofIdx]);
      built.group.position.set(p.x, gy, p.z);
      built.group.rotation.y = p.rot;
      this.worldGroup.add(built.group);

      const cosR = Math.cos(p.rot);
      const sinR = Math.sin(p.rot);
      built.walls.forEach((wall) => {
        const wx = p.x + wall.lx * cosR + wall.lz * sinR;
        const wz = p.z - wall.lx * sinR + wall.lz * cosR;
        // Pass -p.rot so makeBoxCollider matches Three.js rotation.y = p.rot
        this.colliders.push(makeBoxCollider(wx, wz, wall.w, wall.d, gy + wall.minY, gy + wall.maxY, -p.rot, true));
      });
      this.structureBlips.push({ x: p.x, z: p.z, w: p.w, d: p.d, rot: p.rot });
    });

    // Secondary Houses (smaller enterable guard rooms)
    const smallPois: Array<{ x: number; z: number; rot: number; roofIdx: number }> = [
      { x: -24, z: 38, rot: 0.3, roofIdx: 1 },
      { x: 34, z: -34, rot: -0.8, roofIdx: 2 },
    ];
    smallPois.forEach((p) => {
      const gy = getTerrainHeight(p.x, p.z);
      const built = buildEnterableHouse(7.8, 7.2, 3.4, this.textures, m.roofTints[p.roofIdx]);
      built.group.position.set(p.x, gy, p.z);
      built.group.rotation.y = p.rot;
      this.worldGroup.add(built.group);

      const cosR = Math.cos(p.rot);
      const sinR = Math.sin(p.rot);
      built.walls.forEach((wall) => {
        const wx = p.x + wall.lx * cosR + wall.lz * sinR;
        const wz = p.z - wall.lx * sinR + wall.lz * cosR;
        this.colliders.push(makeBoxCollider(wx, wz, wall.w, wall.d, gy + wall.minY, gy + wall.maxY, -p.rot, true));
      });
      this.structureBlips.push({ x: p.x, z: p.z, w: 7.8, d: 7.2, rot: p.rot });
    });

    // Watchtowers
    const towers = [
      { x: -18, z: -10, rot: 0.4 },
      { x: 24, z: 10, rot: -0.3 },
      { x: -46, z: 24, rot: 1.1 },
    ];
    towers.forEach((t) => {
      const gy = getTerrainHeight(t.x, t.z);
      const tw = buildWatchtower(this.textures, m.roofTints[1]);
      tw.position.set(t.x, gy, t.z);
      tw.rotation.y = t.rot;
      this.worldGroup.add(tw);
      // 4 corner posts approximated as small cylinders so player can run beneath
      for (const sx of [-1.45, 1.45]) {
        for (const sz of [-1.45, 1.45]) {
          const px = t.x + sx * Math.cos(t.rot) + sz * Math.sin(t.rot);
          const pz = t.z - sx * Math.sin(t.rot) + sz * Math.cos(t.rot);
          this.colliders.push({ type: 'cylinder', cx: px, cz: pz, radius: 0.3, minY: gy - 1, maxY: gy + 6, blocksBullets: true });
        }
      }
      this.structureBlips.push({ x: t.x, z: t.z, w: 3.6, d: 3.6, rot: t.rot });
    });

    // Shipping containers
    const containers = [
      { x: 16, z: 26, rot: 0.25, ci: 0 },
      { x: -16, z: 18, rot: -0.6, ci: 1 },
      { x: 54, z: 10, rot: 1.15, ci: 2 },
      { x: -56, z: -6, rot: 0.15, ci: 3 },
      { x: 18, z: -26, rot: -0.35, ci: 0 },
    ];
    containers.forEach((c) => {
      const gy = getTerrainHeight(c.x, c.z);
      const mesh = buildShippingContainer(m.containerColors[c.ci], this.textures);
      mesh.position.set(c.x, gy, c.z);
      mesh.rotation.y = c.rot;
      this.worldGroup.add(mesh);
      this.colliders.push(makeBoxCollider(c.x, c.z, 6.2, 2.55, gy - 0.5, gy + 2.75, -c.rot, true));
      this.structureBlips.push({ x: c.x, z: c.z, w: 6.2, d: 2.55, rot: c.rot });
    });

    // Sandbag cover walls & crate clusters
    const coverSpots = [
      { x: 10, z: 10, rot: 0.5 },
      { x: -10, z: 12, rot: -0.4 },
      { x: 32, z: 32, rot: 0.8 },
      { x: -30, z: -28, rot: -0.2 },
      { x: 0, z: -26, rot: 0.0 },
    ];
    coverSpots.forEach((cs) => {
      const gy = getTerrainHeight(cs.x, cs.z);
      const sb = buildSandbagWall(this.textures);
      sb.position.set(cs.x, gy, cs.z);
      sb.rotation.y = cs.rot;
      this.worldGroup.add(sb);
      this.colliders.push(makeBoxCollider(cs.x, cs.z, 3.8, 0.7, gy - 0.2, gy + 1.15, -cs.rot, true));
    });

    const crates = [
      { x: -6, z: 22, rot: 0.2 },
      { x: 28, z: -8, rot: -0.5 },
      { x: -34, z: 6, rot: 0.9 },
      { x: 48, z: -22, rot: 0.1 },
    ];
    crates.forEach((cr) => {
      const gy = getTerrainHeight(cr.x, cr.z);
      const cc = buildCrateCluster(this.textures);
      cc.position.set(cr.x, gy, cr.z);
      cc.rotation.y = cr.rot;
      this.worldGroup.add(cc);
      this.colliders.push(makeBoxCollider(cr.x, cr.z, 2.2, 1.8, gy - 0.2, gy + 1.8, -cr.rot, true));
    });

    // Instanced Trees (biome-styled)
    const treePositions: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
    let seed = this.mapId === 'sandstorm' ? 777 : this.mapId === 'glacier' ? 555 : 333;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const treeCount =
      this.graphicsQuality === 'low'
        ? 36
        : this.graphicsQuality === 'medium'
        ? 60
        : this.graphicsQuality === 'high'
        ? 84
        : 108;
    for (let i = 0; i < 420 && treePositions.length < treeCount; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 16 + rand() * 88;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const y = getTerrainHeight(x, z);
      if (y < 2.2) continue;
      // Avoid POIs
      if (pois.some((p) => Math.hypot(x - p.x, z - p.z) < 12.5)) continue;
      if (smallPois.some((p) => Math.hypot(x - p.x, z - p.z) < 9.5)) continue;
      if (containers.some((c) => Math.hypot(x - c.x, z - c.z) < 6.5)) continue;
      if (Math.hypot(x, z - 22) < 6) continue; // Keep showcase ridge clear
      const s = 0.8 + rand() * 0.55;
      treePositions.push({ x, y, z, s, r: rand() * Math.PI * 2 });
      this.colliders.push({ type: 'cylinder', cx: x, cz: z, radius: 0.45 * s, minY: y - 0.5, maxY: y + 4.5, blocksBullets: true });
    }

    const radialSegs =
      this.graphicsQuality === 'low'
        ? 5
        : this.graphicsQuality === 'medium'
        ? 6
        : this.graphicsQuality === 'high'
        ? 7
        : 8;
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 4.0, radialSegs);
    trunkGeo.translate(0, 2.0, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ map: this.textures.bark, roughness: 0.92 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    trunkInst.castShadow = !this.isSoftwareGl && this.graphicsQuality !== 'low';

    const foliageBaseCol = new THREE.Color().setRGB(...m.foliageBase);
    const foliageTopCol = new THREE.Color().setRGB(...m.foliageTop);
    const fLowGeo =
      m.treeStyle === 'palm'
        ? new THREE.CylinderGeometry(0.2, 2.6, 1.3, radialSegs)
        : new THREE.ConeGeometry(2.15, 3.6, radialSegs);
    fLowGeo.translate(0, 3.8, 0);
    const fTopGeo =
      m.treeStyle === 'palm'
        ? new THREE.ConeGeometry(1.75, 1.1, radialSegs)
        : new THREE.ConeGeometry(1.45, 2.9, radialSegs);
    fTopGeo.translate(0, m.treeStyle === 'palm' ? 4.8 : 5.7, 0);

    const fLowInst = new THREE.InstancedMesh(fLowGeo, new THREE.MeshStandardMaterial({ color: foliageBaseCol, roughness: 0.86 }), treePositions.length);
    const fTopInst = new THREE.InstancedMesh(fTopGeo, new THREE.MeshStandardMaterial({ color: foliageTopCol, roughness: 0.82 }), treePositions.length);
    fLowInst.castShadow = !this.isSoftwareGl && this.graphicsQuality === 'ultra';

    const dummy = new THREE.Object3D();
    treePositions.forEach((tp, idx) => {
      dummy.position.set(tp.x, tp.y, tp.z);
      dummy.rotation.set(0, tp.r, 0);
      dummy.scale.setScalar(tp.s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      fLowInst.setMatrixAt(idx, dummy.matrix);
      fTopInst.setMatrixAt(idx, dummy.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    fLowInst.instanceMatrix.needsUpdate = true;
    fTopInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    fLowInst.computeBoundingSphere();
    fTopInst.computeBoundingSphere();
    this.worldGroup.add(trunkInst, fLowInst, fTopInst);

    // Instanced Rocks
    const rockPositions: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; r: number }> = [];
    const rockCount =
      this.graphicsQuality === 'low'
        ? 18
        : this.graphicsQuality === 'medium'
        ? 30
        : this.graphicsQuality === 'high'
        ? 44
        : 56;
    for (let i = 0; i < 200 && rockPositions.length < rockCount; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 14 + rand() * 94;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;
      const y = getTerrainHeight(x, z);
      if (y < 1.3) continue;
      if (pois.some((p) => Math.hypot(x - p.x, z - p.z) < 11)) continue;
      const sx = 1.0 + rand() * 1.4;
      const sy = 0.7 + rand() * 1.1;
      const sz = 0.9 + rand() * 1.3;
      rockPositions.push({ x, y, z, sx, sy, sz, r: rand() * Math.PI });
      this.colliders.push({ type: 'cylinder', cx: x, cz: z, radius: Math.max(sx, sz) * 0.62, minY: y - 0.5, maxY: y + sy * 1.4, blocksBullets: true });
    }
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockCol = new THREE.Color(m.rockShadeBase * m.rockTint[0], m.rockShadeBase * m.rockTint[1], m.rockShadeBase * m.rockTint[2]);
    const rockInst = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: rockCol, roughness: 0.94, metalness: 0.04 }), rockPositions.length);
    rockInst.castShadow = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    rockPositions.forEach((rp, idx) => {
      dummy.position.set(rp.x, rp.y + rp.sy * 0.25, rp.z);
      dummy.rotation.set(rand() * 0.3, rp.r, rand() * 0.3);
      dummy.scale.set(rp.sx, rp.sy, rp.sz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(idx, dummy.matrix);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    this.worldGroup.add(rockInst);
  }

  private positionTitleShowcase() {
    this.px = 0;
    this.pz = 22;
    this.py = getTerrainHeight(this.px, this.pz);
    this.yaw = Math.PI * 0.08;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.set(0, this.yaw, 0);
    this.playerRig.parachuteGroup.visible = false;
    this.playerRig.root.visible = true;
    this.playerRig.setWeapon(this.defaultWeapon);
    this.playerRig.applyAttachments(this.attachments);
    this.lobbyCamInitialized = false;
  }

  private spawnVehicles() {
    this.vehicles.forEach((v) => this.dynamicGroup.remove(v.rig.root));
    this.vehicles = [];
    this.activeVehicle = null;
    this.nearbyVehicle = null;

    const specs: Array<{ kind: VehicleKind; name: string; x: number; z: number; yaw: number; color: number }> = [
      { kind: 'car', name: 'Tactical 4x4', x: 8, z: 18, yaw: 0.4, color: 0x4b5d3f },
      { kind: 'car', name: 'Desert Buggy', x: 35, z: 32, yaw: -0.9, color: 0xb08a52 },
      { kind: 'car', name: 'Ridge Rover', x: -34, z: -6, yaw: 1.2, color: 0x3b5f7d },
      { kind: 'car', name: 'Strike 4x4', x: 18, z: -38, yaw: -2.4, color: 0x8a3a36 },
      { kind: 'bike', name: 'Scout Bike', x: -12, z: 24, yaw: -0.4, color: 0xf59e0b },
      { kind: 'bike', name: 'Viper Moto', x: 26, z: 6, yaw: 1.5, color: 0x38bdf8 },
      { kind: 'bike', name: 'Trail Bike', x: -46, z: 12, yaw: 0.2, color: 0xa3e635 },
      { kind: 'bike', name: 'Ghost Moto', x: 2, z: -20, yaw: 2.6, color: 0xef4444 },
    ];

    specs.forEach((s, idx) => {
      const y = getTerrainHeight(s.x, s.z);
      const rig = buildVehicleRig(s.kind, s.color);
      rig.root.position.set(s.x, y, s.z);
      rig.root.rotation.y = s.yaw;
      this.dynamicGroup.add(rig.root);
      this.vehicles.push({
        id: idx + 1,
        kind: s.kind,
        name: s.name,
        rig,
        x: s.x,
        y,
        z: s.z,
        yaw: s.yaw,
        speed: 0,
        steerAngle: 0,
        hp: s.kind === 'car' ? 260 : 160,
        maxHp: s.kind === 'car' ? 260 : 160,
        wheelSpin: 0,
        alive: true,
        hitCooldown: 0,
        pitchSmooth: 0,
        rollSmooth: 0,
      });
    });
  }

  private addLootItem(
    kind: LootEntity['kind'],
    x: number,
    z: number,
    label: string,
    rarity: LootRarity,
    weaponId?: WeaponId
  ) {
    const y = Math.max(WATER_LEVEL + 0.08, getTerrainHeight(x, z));
    const mesh = buildLootMesh(kind, rarity, weaponId);
    mesh.position.set(x, y, z);
    const floatingItem = mesh.getObjectByName('floatingItem') ?? undefined;
    this.dynamicGroup.add(mesh);
    this.lootItems.push({
      id: this.nextLootId++,
      kind,
      weaponId,
      rarity,
      label,
      x,
      y,
      z,
      mesh,
      floatingItem,
      collected: false,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private rollLootRarity(boost = 0): LootRarity {
    const r = Math.random() + boost;
    if (r > 0.92) return 'legendary';
    if (r > 0.72) return 'epic';
    if (r > 0.4) return 'rare';
    return 'common';
  }

  private spawnLoot() {
    this.lootItems.forEach((l) => this.dynamicGroup.remove(l.mesh));
    this.lootItems = [];

    // Guaranteed weapons, ammo & Loot Boxes INSIDE every enterable building/house
    const interiorSpots: Array<[number, number, LootEntity['kind'], string, LootRarity, WeaponId?]> = [
      // Central ridge house
      [1.8, -3.5, 'weapon', 'K41 Assault', 'rare', 'ar'],
      [-2.0, -0.5, 'lootbox', 'Supply Loot Box', 'epic'],
      [0.2, -1.2, 'ammo', 'Ammo Crate', 'common'],
      // East compound house
      [43.5, 20.5, 'weapon', 'Striker LMG', 'epic', 'lmg'],
      [40.2, 23.0, 'shield', 'Armor Plate', 'rare'],
      [41.8, 21.8, 'lootbox', 'Military Loot Box', 'rare'],
      // West compound house
      [-40.5, -19.5, 'weapon', 'Breach M8', 'rare', 'shotgun'],
      [-43.5, -16.5, 'medkit', 'Medkit', 'common'],
      [-42.0, -18.0, 'lootbox', 'Tactical Loot Box', 'epic'],
      // North house
      [9.5, -49.5, 'weapon', 'Hawk .50', 'legendary', 'sniper'],
      [6.5, -46.5, 'weapon', 'Viper SMG', 'common', 'smg'],
      [8.0, -48.0, 'ammo', 'Ammo Crate', 'common'],
      // Southwest house
      [-23.5, 37.5, 'weapon', 'M9 Tactical', 'common', 'pistol'],
      [-25.5, 35.5, 'lootbox', 'Field Loot Box', 'rare'],
      // Southeast house
      [34.5, -33.5, 'weapon', 'K41 Assault', 'rare', 'ar'],
      [31.8, -35.8, 'shield', 'Armor Plate', 'rare'],
    ];
    interiorSpots.forEach(([x, z, kind, label, rarity, wid]) => this.addLootItem(kind, x, z, label, rarity, wid));

    // Easy starter weapons near building courtyards so unarmed drops quickly find action
    const courtyardSpots: Array<[number, number, WeaponId, LootRarity]> = [
      [5.5, 3.8, 'pistol', 'common'],
      [-6.5, 4.2, 'smg', 'common'],
      [14, -14, 'ar', 'rare'],
      [-15, 12, 'shotgun', 'rare'],
      [24, 10, 'smg', 'rare'],
      [-22, -6, 'ar', 'common'],
    ];
    courtyardSpots.forEach(([x, z, wid, rar]) => {
      this.addLootItem('weapon', x, z, WEAPON_SPECS[wid].name, rar, wid);
    });

    // Scattered outdoor weapons, ammo, healing & Loot Boxes (rich enough for 50 unarmed drops)
    const weaponChoices: WeaponId[] = ['pistol', 'smg', 'ar', 'shotgun', 'lmg', 'sniper'];
    const lootCount = this.graphicsQuality === 'low' ? 40 : 52;
    for (let i = 0; i < lootCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 10 + Math.random() * 82;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (getTerrainHeight(x, z) < 1.5) continue;
      const roll = Math.random();
      if (roll < 0.44) {
        const wid = weaponChoices[Math.floor(Math.random() * (roll < 0.16 ? 2 : weaponChoices.length))];
        const ws = WEAPON_SPECS[wid];
        const rarity = this.rollLootRarity(wid === 'sniper' ? 0.18 : 0);
        this.addLootItem('weapon', x, z, ws.name, rarity, wid);
      } else if (roll < 0.56) {
        const boxRarity = this.rollLootRarity(0.15);
        this.addLootItem('lootbox', x, z, 'Loot Box', boxRarity);
      } else if (roll < 0.70) {
        this.addLootItem('ammo', x, z, 'Ammo Crate', 'common');
      } else if (roll < 0.80) {
        this.addLootItem('medkit', x, z, 'Medkit', 'common');
      } else if (roll < 0.88) {
        this.addLootItem('bandage', x, z, 'Bandage', 'common');
      } else if (roll < 0.95) {
        this.addLootItem('shield', x, z, 'Armor Plate', 'rare');
      } else {
        this.addLootItem('attachment', x, z, 'Weapon Attachment', 'epic');
      }
    }
  }

  private spawnAirdrop() {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * Math.max(12, this.zoneRadius * 0.6);
    const x = Math.max(-72, Math.min(72, this.zoneX + Math.cos(a) * d));
    const z = Math.max(-72, Math.min(72, this.zoneZ + Math.sin(a) * d));
    const mesh = buildLootMesh('airdrop', 'legendary');
    mesh.position.set(x, 62, z);
    this.dynamicGroup.add(mesh);
    this.lootItems.push({
      id: this.nextLootId++,
      kind: 'airdrop',
      rarity: 'legendary',
      label: 'Supply Drop Crate',
      x,
      y: 62,
      z,
      mesh,
      collected: false,
      bobPhase: 0,
      falling: true,
    });
    this.airdropActive = true;
    this.audio.playAirdropAlert();
  }

  private spawnBots() {
    this.bots.forEach((b) => this.dynamicGroup.remove(b.rig.root));
    this.bots = [];

    const botCount = TOTAL_PLAYERS - 1;
    const hpBase =
      this.difficulty === 'easy'
        ? 72
        : this.difficulty === 'normal'
        ? 85
        : this.difficulty === 'hard'
        ? 98
        : 112;
    const weaponPool: WeaponId[] = ['ar', 'smg', 'shotgun', 'lmg', 'sniper'];

    for (let i = 0; i < botCount; i++) {
      const palette = BOT_PALETTES[i % BOT_PALETTES.length];
      const rig = createCharacterRig(palette, this.textures, true, this.graphicsQuality === 'ultra');
      const ang = (i / botCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const dist = 16 + Math.random() * 78;
      const targetX = Math.cos(ang) * dist;
      const targetZ = Math.sin(ang) * dist;
      const prefW = weaponPool[Math.floor(Math.random() * weaponPool.length)];
      // ALL bots land UNARMED and must search for weapons!
      rig.setWeapon(null);
      rig.root.visible = false;
      this.dynamicGroup.add(rig.root);

      this.bots.push({
        id: i,
        name: BOT_NAMES[i % BOT_NAMES.length],
        rig,
        x: this.planeStartX,
        y: this.planeY,
        z: this.planeStartZ,
        vy: 0,
        yaw: 0,
        hp: hpBase,
        maxHp: hpBase,
        shield: this.difficulty === 'tactical' ? 20 : 0,
        alive: true,
        airState: 'plane',
        planeDropT: 0.08 + Math.random() * 0.72,
        steerTargetX: targetX,
        steerTargetZ: targetZ,
        weapon: 'pistol',
        hasWeapon: false,
        weaponRarity: 'common',
        lootTargetId: null,
        aimWarmupTimer: 0.6,
        aiAccumDt: 0,
        lastMoveX: 0,
        lastMoveZ: 0,
        preferredMidWeapon: prefW === 'shotgun' || prefW === 'sniper' ? 'ar' : prefW,
        ammo: 0,
        fireCooldown: 0.6 + Math.random() * 1.1,
        stateTimer: 1 + Math.random() * 2,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        wanderX: targetX,
        wanderZ: targetZ,
        muzzleTimer: 0,
        hitFlashTimer: 0,
        lastFiringTime: -10,
        walkPhase: Math.random() * Math.PI * 2,
        aggroActorId: null,
        aggroTimer: 0,
        burstLeft: 0,
        medkits: this.difficulty === 'easy' ? 0 : this.difficulty === 'normal' ? 1 : 2,
        healTimer: 0,
        isCrouching: false,
      });
    }
  }

  private clearEffects() {
    this.tracers.forEach((t) => {
      this.scene.remove(t.line);
      t.line.geometry.dispose();
      (t.line.material as THREE.Material).dispose();
    });
    this.tracers = [];
    this.particles.forEach((p) => {
      this.scene.remove(p.mesh);
    });
    this.particles = [];
    this.damageNumbers = [];
  }

  private resetZone() {
    this.zoneStage = 0;
    this.zoneShrinking = false;
    this.zoneTimer = ZONE_STAGES[0].wait;
    this.zoneX = 0;
    this.zoneZ = 0;
    this.zoneRadius = 112;
    this.startZoneX = 0;
    this.startZoneZ = 0;
    this.startZoneRadius = 112;
    const ang = Math.random() * Math.PI * 2;
    const off = 10 + Math.random() * 18;
    this.nextZoneX = Math.cos(ang) * off;
    this.nextZoneZ = Math.sin(ang) * off;
    this.nextZoneRadius = ZONE_STAGES[0].radius;
    this.zoneMesh.visible = true;
    this.zoneRingMesh.visible = true;
    this.updateZoneMeshes();
  }

  private updateZoneMeshes() {
    const r = Math.max(0.5, this.zoneRadius);
    this.zoneMesh.position.set(this.zoneX, 18, this.zoneZ);
    this.zoneMesh.scale.set(r, 1, r);
    this.zoneRingMesh.position.set(this.zoneX, 0.45, this.zoneZ);
    this.zoneRingMesh.scale.set(r, 1, r);
  }

  // ===== Public Control API =====

  public setLobbyTab(tab: LobbyTab) {
    this.lobbyTab = tab;
  }

  public setDifficulty(d: Difficulty) {
    this.difficulty = d;
  }

  public setMap(mapId: MapId) {
    if (this.mapId === mapId) return;
    this.mapId = mapId;
    this.buildMapWorld();
    if (this.phase === 'title') this.positionTitleShowcase();
    this.emitHud();
  }

  public setSkin(skinId: SkinId) {
    this.skinId = skinId;
    this.playerRig.applySkin(CHARACTER_SKINS[skinId]);
    this.emitHud();
  }

  public setDefaultWeapon(weaponId: WeaponId) {
    this.defaultWeapon = weaponId;
    if (this.phase === 'title') {
      this.activeWeaponId = weaponId;
      this.playerRig.setWeapon(weaponId);
      this.playerRig.applyAttachments(this.attachments);
    }
    this.emitHud();
  }

  public setAttachments(att: LoadoutAttachments) {
    this.attachments = { ...att };
    this.playerRig.applyAttachments(this.attachments);
    if (this.phase === 'title') {
      this.emitHud();
    } else {
      // Update max ammo cap softly when switching attachments
      this.emitHud();
    }
  }

  public setSensitivity(s: number) {
    this.sensitivity = Math.max(0.4, Math.min(2.0, s));
    this.emitHud();
  }

  public setGraphicsQuality(q: GraphicsQuality) {
    this.graphicsQuality = q;
    this.applyQualitySettings();
    this.sunLight.castShadow = !this.isSoftwareGl && q !== 'low';
    this.buildMapWorld();
    if (this.phase === 'title') this.positionTitleShowcase();
    this.emitHud();
  }

  public setAutoFire(enabled: boolean) {
    this.autoFire = enabled;
    this.emitHud();
  }

  public regenerateRoomCode() {
    this.network.connect(generateRoomCode(), this.mapId, this.skinId);
    this.emitHud();
  }

  public startGame(difficulty?: Difficulty) {
    this.audio.unlock();
    this.audio.stopEngine();
    if (difficulty) this.difficulty = difficulty;
    this.clearEffects();

    this.health = this.maxHealth;
    this.shield = 15;
    this.playerHurtGrace = 0;
    this.isCrouching = false;
    this.isSprinting = false;
    this.isAds = false;
    this.isFiring = false;
    this.isReloading = false;
    this.isHealing = false;
    this.healingKind = null;
    this.vehicleBoosting = false;
    this.medkits = 1;
    this.bandages = 2;
    this.armorPlates = 0;
    // Player always lands UNARMED and must search buildings/map for weapons!
    this.hasWeapon = false;
    this.activeWeaponId = this.defaultWeapon;
    this.weaponSlots = this.createInitialWeaponSlots();
    this.playerRig.setWeapon(null);
    this.playerRig.applyAttachments(this.attachments);

    this.recoilKickZ = 0;
    this.recoilKickPitch = 0;
    this.recoilAccum = 0;
    this.cameraShake = 0;
    this.damageFlash = 0;
    this.damageAngle = null;
    this.hitMarker = { active: false, headshot: false, kill: false, timestamp: 0 };
    this.killFeed = [];
    this.matchTime = 0;
    this.kills = 0;
    this.damageDealt = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.headshots = 0;
    this.distanceDriven = 0;
    this.weaponKills = {};
    this.airdropTimer = 36;
    this.airdropActive = false;

    // Set randomized flight path across island
    const ang = Math.random() * Math.PI * 2;
    this.planeStartX = -Math.cos(ang) * 124;
    this.planeStartZ = -Math.sin(ang) * 124;
    this.planeEndX = Math.cos(ang) * 124;
    this.planeEndZ = Math.sin(ang) * 124;
    this.planeT = 0;
    this.planeActive = true;
    this.planeX = this.planeStartX;
    this.planeZ = this.planeStartZ;
    this.planeYaw = Math.atan2(-(this.planeEndX - this.planeStartX), -(this.planeEndZ - this.planeStartZ));
    this.planeMesh.position.set(this.planeX, this.planeY, this.planeZ);
    this.planeMesh.rotation.set(0, this.planeYaw, 0);
    this.planeMesh.visible = true;

    this.px = this.planeX;
    this.py = this.planeY - 1;
    this.pz = this.planeZ;
    this.vy = 0;
    this.yaw = this.planeYaw;
    this.pitch = 0.25;
    this.playerRig.root.visible = false;
    this.playerRig.parachuteGroup.visible = false;

    this.resetZone();
    this.spawnVehicles();
    this.spawnLoot();
    this.spawnBots();

    this.phase = 'plane';
    this.network.connect(this.network.roomCode, this.mapId, this.skinId);
    this.emitHud();
  }

  public dropFromPlane() {
    if (this.phase !== 'plane') return;
    this.audio.unlock();
    this.audio.playJumpOut();
    this.phase = 'freefall';
    this.px = this.planeX;
    this.pz = this.planeZ;
    this.py = this.planeY - 3;
    this.vy = -12;
    this.yaw = this.planeYaw;
    this.pitch = 0.35;
    this.playerRig.root.visible = true;
    this.playerRig.parachuteGroup.visible = false;
    this.emitHud();
  }

  public deployParachute() {
    if (this.phase !== 'freefall') return;
    this.audio.unlock();
    this.audio.playParachuteDeploy();
    this.phase = 'parachute';
    this.vy = -6.8;
    this.playerRig.parachuteGroup.visible = true;
    this.emitHud();
  }

  public pauseGame() {
    if (this.phase === 'playing' || this.phase === 'plane' || this.phase === 'freefall' || this.phase === 'parachute') {
      this.audio.stopEngine();
      this.isFiring = false;
      this.phase = 'paused';
      this.emitHud();
    }
  }

  public resumeGame() {
    if (this.phase === 'paused') {
      this.phase = this.planeActive && !this.playerRig.root.visible
        ? 'plane'
        : this.playerRig.parachuteGroup.visible
        ? 'parachute'
        : this.py > getTerrainHeight(this.px, this.pz) + 6
        ? 'freefall'
        : 'playing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle() {
    this.audio.stopEngine();
    this.isFiring = false;
    this.isAds = false;
    this.activeVehicle = null;
    this.planeMesh.visible = false;
    this.zoneMesh.visible = false;
    this.zoneRingMesh.visible = false;
    this.clearEffects();
    this.bots.forEach((b) => this.dynamicGroup.remove(b.rig.root));
    this.bots = [];
    this.vehicles.forEach((v) => this.dynamicGroup.remove(v.rig.root));
    this.vehicles = [];
    this.lootItems.forEach((l) => this.dynamicGroup.remove(l.mesh));
    this.lootItems = [];
    this.phase = 'title';
    this.positionTitleShowcase();
    this.emitHud();
  }

  public toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public setJoystick(x: number, y: number) {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  public addLookDelta(dx: number, dy: number) {
    const sens = (this.isAds ? 0.0024 : 0.0046) * this.sensitivity;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-0.55, Math.min(0.85, this.pitch + dy * sens));
  }

  public setFiring(active: boolean) {
    this.audio.unlock();
    if (this.activeVehicle) {
      this.isFiring = false;
      return;
    }
    this.isFiring = active;
  }

  public setVehicleBoost(active: boolean) {
    this.vehicleBoosting = active;
  }

  public enterOrExitVehicle() {
    if (this.phase !== 'playing') return;
    this.audio.unlock();

    if (this.activeVehicle) {
      const v = this.activeVehicle;
      // Place player safely to the left of the vehicle
      const exitX = v.x - Math.cos(v.yaw) * 2.35;
      const exitZ = v.z + Math.sin(v.yaw) * 2.35;
      const resolved = resolveCircleCollisions(exitX, exitZ, v.y, 0.48, this.colliders);
      this.px = resolved.x;
      this.pz = resolved.z;
      this.py = getFloorHeightWithStructures(this.px, this.pz, v.y + 0.8, this.colliders);
      this.vy = 0;
      this.onGround = true;
      this.vehicleBoosting = false;
      this.activeVehicle = null;
      this.playerRig.weaponMount.visible = true;
      this.playerRig.torsoGroup.position.y = 0.92;
      this.playerRig.torsoGroup.rotation.set(0, 0, 0);
      this.audio.stopEngine();
      this.audio.playDoorToggle();
      this.emitHud();
      return;
    }

    if (!this.nearbyVehicle) return;
    const target = this.vehicles.find((v) => v.id === this.nearbyVehicle!.id && v.alive);
    if (!target) return;

    this.activeVehicle = target;
    this.isFiring = false;
    this.isAds = false;
    this.isCrouching = false;
    this.isReloading = false;
    this.isHealing = false;
    this.yaw = target.yaw;
    this.playerRig.weaponMount.visible = false;
    this.audio.playDoorToggle();
    this.emitHud();
  }

  public triggerJump() {
    if (this.activeVehicle) {
      this.enterOrExitVehicle();
      return;
    }
    if (this.phase === 'plane') {
      this.dropFromPlane();
      return;
    }
    if (this.phase === 'freefall') {
      this.deployParachute();
      return;
    }
    if (this.phase === 'playing' && this.onGround) {
      this.audio.unlock();
      this.isCrouching = false;
      this.vy = 8.4;
      this.onGround = false;
    }
  }

  public toggleCrouch() {
    if (this.phase !== 'playing' || this.activeVehicle) return;
    this.isCrouching = !this.isCrouching;
    if (this.isCrouching) this.isSprinting = false;
    this.emitHud();
  }

  public toggleSprint() {
    if (this.phase !== 'playing' || this.activeVehicle) return;
    this.isSprinting = !this.isSprinting;
    if (this.isSprinting) {
      this.isCrouching = false;
      this.isAds = false;
    }
    this.emitHud();
  }

  public toggleAds() {
    if (this.phase !== 'playing' || this.activeVehicle || !this.hasWeapon) return;
    this.isAds = !this.isAds;
    if (this.isAds) this.isSprinting = false;
    this.emitHud();
  }

  public triggerReload() {
    if (this.phase !== 'playing' || this.isReloading || this.activeVehicle || !this.hasWeapon) return;
    const slot = this.weaponSlots[this.activeWeaponId];
    const maxMag = this.getMaxMag(this.activeWeaponId);
    if (!slot || !slot.unlocked || slot.ammo >= maxMag || slot.reserve <= 0) return;
    this.audio.unlock();
    this.audio.playReload();
    this.isReloading = true;
    this.isHealing = false;
    this.reloadTimer =
      WEAPON_SPECS[this.activeWeaponId].reloadTime *
      MAG_SPECS[this.attachments.mag].reloadMult *
      RARITY_RELOAD_MULT[slot.rarity];
    this.emitHud();
  }

  public triggerHeal() {
    if (this.phase !== 'playing' || this.isHealing || this.activeVehicle) return;
    if (this.health < this.maxHealth && this.medkits > 0) {
      this.useInventoryItem('medkit');
    } else if (this.health < this.maxHealth && this.bandages > 0) {
      this.useInventoryItem('bandage');
    } else if (this.shield < this.maxShield && this.armorPlates > 0) {
      this.useInventoryItem('armor');
    }
  }

  public useInventoryItem(kind: 'medkit' | 'bandage' | 'armor') {
    if (this.phase !== 'playing' || this.isHealing || this.activeVehicle) return;
    if (kind === 'medkit' && (this.medkits <= 0 || this.health >= this.maxHealth)) return;
    if (kind === 'bandage' && (this.bandages <= 0 || this.health >= this.maxHealth)) return;
    if (kind === 'armor' && (this.armorPlates <= 0 || this.shield >= this.maxShield)) return;

    this.audio.unlock();
    this.isHealing = true;
    this.isReloading = false;
    this.healingKind = kind;
    this.healDuration = kind === 'bandage' ? 1.5 : 2.3;
    this.healTimer = this.healDuration;
    this.emitHud();
  }

  public switchWeapon(id: WeaponId) {
    if (!this.weaponSlots[id]?.unlocked) return;
    if (this.hasWeapon && this.activeWeaponId === id) return;
    this.hasWeapon = true;
    this.activeWeaponId = id;
    this.isReloading = false;
    this.playerRig.setWeapon(id);
    this.playerRig.applyAttachments(this.attachments);
    this.emitHud();
  }

  public pickupNearbyLoot() {
    if (!this.nearbyLoot || this.phase !== 'playing') return;
    const item = this.lootItems.find((l) => l.id === this.nearbyLoot!.id && !l.collected);
    if (!item) return;

    this.audio.unlock();
    this.audio.playPickup();
    item.collected = true;
    this.dynamicGroup.remove(item.mesh);

    if (item.kind === 'weapon' && item.weaponId) {
      const slot = this.weaponSlots[item.weaponId];
      const maxMag = this.getMaxMag(item.weaponId);
      if (!slot.unlocked) {
        slot.unlocked = true;
        slot.rarity = item.rarity;
        slot.ammo = maxMag;
        slot.reserve = WEAPON_SPECS[item.weaponId].reserveStart;
        if (!this.hasWeapon) {
          this.switchWeapon(item.weaponId);
        } else {
          this.switchWeapon(item.weaponId);
        }
      } else {
        if (RARITY_RANK[item.rarity] > RARITY_RANK[slot.rarity]) {
          slot.rarity = item.rarity;
        }
        slot.reserve += Math.round(maxMag * 1.4);
      }
    } else if (item.kind === 'lootbox') {
      // Burst open into a real weapon + ammo + utility item around the crate!
      const boxWeapons: WeaponId[] =
        item.rarity === 'legendary'
          ? ['sniper', 'lmg', 'ar']
          : item.rarity === 'epic'
          ? ['ar', 'lmg', 'shotgun']
          : ['smg', 'ar', 'shotgun', 'pistol'];
      const wid = boxWeapons[Math.floor(Math.random() * boxWeapons.length)];
      const ws = WEAPON_SPECS[wid];
      this.addLootItem('weapon', item.x + 0.85, item.z + 0.35, ws.name, item.rarity, wid);
      this.addLootItem('ammo', item.x - 0.8, item.z + 0.45, 'Ammo Crate', 'common');
      const bonusKind = Math.random() < 0.45 ? 'shield' : Math.random() < 0.78 ? 'medkit' : 'attachment';
      this.addLootItem(
        bonusKind,
        item.x + (Math.random() - 0.5) * 0.4,
        item.z - 0.85,
        bonusKind === 'shield' ? 'Armor Plate' : bonusKind === 'medkit' ? 'Medkit' : 'Weapon Attachment',
        bonusKind === 'attachment' ? 'epic' : bonusKind === 'shield' ? 'rare' : 'common'
      );
      this.spawnImpactSparks(item.x, item.y + 0.6, item.z, 0xfbbf24, 6);
    } else if (item.kind === 'medkit') {
      this.medkits = Math.min(8, this.medkits + 1);
    } else if (item.kind === 'bandage') {
      this.bandages = Math.min(10, this.bandages + 2);
    } else if (item.kind === 'shield') {
      this.armorPlates = Math.min(6, this.armorPlates + 1);
      this.shield = Math.min(this.maxShield, this.shield + 25);
    } else if (item.kind === 'ammo') {
      WEAPON_ORDER.forEach((wid) => {
        if (this.weaponSlots[wid].unlocked) {
          this.weaponSlots[wid].reserve += Math.round(this.getMaxMag(wid) * 1.25);
        }
      });
    } else if (item.kind === 'attachment') {
      const next = { ...this.attachments };
      if (next.scope === 'iron' || next.scope === 'reddot') next.scope = 'holo2x';
      else if (next.scope === 'holo2x') next.scope = 'acog4x';
      else if (next.muzzle === 'standard') next.muzzle = 'suppressor';
      else if (next.grip === 'standard') next.grip = 'vertical';
      else next.mag = 'extended';
      this.attachments = next;
      this.playerRig.applyAttachments(this.attachments);
    } else if (item.kind === 'airdrop') {
      this.weaponSlots.sniper.unlocked = true;
      this.weaponSlots.sniper.rarity = 'legendary';
      this.weaponSlots.sniper.ammo = this.getMaxMag('sniper');
      this.weaponSlots.sniper.reserve += 20;
      this.medkits = Math.min(8, this.medkits + 2);
      this.armorPlates = Math.min(6, this.armorPlates + 2);
      this.shield = this.maxShield;
      this.attachments = { scope: 'sniper8x', muzzle: 'suppressor', grip: 'vertical', mag: 'extended' };
      this.playerRig.applyAttachments(this.attachments);
      this.switchWeapon('sniper');
      this.airdropActive = false;
    }

    this.nearbyLoot = null;
    this.emitHud();
  }

  // ===== Keyboard Input =====

  private handleKeyDown(e: KeyboardEvent) {
    this.keys.add(e.code);
    if (e.code === 'Space') {
      if (this.phase === 'plane' || this.phase === 'freefall' || this.phase === 'playing') {
        e.preventDefault();
        this.triggerJump();
      }
    } else if (e.code === 'KeyG') {
      this.enterOrExitVehicle();
    } else if (e.code === 'KeyC') {
      this.toggleCrouch();
    } else if (e.code === 'KeyQ') {
      this.toggleAds();
    } else if (e.code === 'KeyR') {
      this.triggerReload();
    } else if (e.code === 'KeyE') {
      if (this.nearbyLoot) this.pickupNearbyLoot();
      else this.triggerHeal();
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'paused') this.resumeGame();
      else if (this.phase !== 'title') this.pauseGame();
    } else if (e.code === 'Digit1') this.switchWeapon('ar');
    else if (e.code === 'Digit2') this.switchWeapon('smg');
    else if (e.code === 'Digit3') this.switchWeapon('shotgun');
    else if (e.code === 'Digit4') this.switchWeapon('sniper');
    else if (e.code === 'Digit5') this.switchWeapon('lmg');
    else if (e.code === 'Digit6') this.switchWeapon('pistol');
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  public resizeViewport(width?: number, height?: number) {
    const w = Math.max(1, Math.round(width ?? (this.container.clientWidth || window.innerWidth)));
    const h = Math.max(1, Math.round(height ?? (this.container.clientHeight || window.innerHeight)));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
  }

  private handleResize() {
    this.resizeViewport();
  }

  // ===== Main Loop =====

  private scheduleNextFrame() {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  private afterDraw(cb: () => void) {
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.SIGNALED) {
            if (sync) gl.deleteSync(sync);
            this.pendingSoftwareTimer = window.setTimeout(cb, 80);
          } else {
            this.pendingSoftwareTimer = window.setTimeout(poll, 16);
          }
        };
        this.pendingSoftwareTimer = window.setTimeout(poll, 16);
        return;
      }
      this.pendingSoftwareTimer = window.setTimeout(cb, 80);
      return;
    }
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  private loop(now: number) {
    if (this.disposed || this.pausedByVisibility || this.contextLost) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.elapsedTime += dt;
    this.frameCounter++;

    if (this.graphicsQuality !== 'low') {
      this.textures.waterNormal.offset.x += dt * 0.032;
      this.textures.waterNormal.offset.y += dt * 0.024;
    }

    if (this.phase === 'title') {
      this.updateTitleShowcase(dt);
    } else if (this.phase === 'plane' || this.phase === 'freefall' || this.phase === 'parachute') {
      this.updateAirborne(dt);
      this.updateBots(dt);
      this.updateLoot(dt);
      this.updateEffects(dt);
      this.updateCamera(dt);
    } else if (this.phase === 'playing') {
      this.matchTime += dt;
      this.updateZone(dt);
      if (this.activeVehicle) this.updateDriving(dt);
      else this.updatePlayer(dt);
      this.updateVehiclesPassive(dt);
      this.updateBots(dt);
      this.updateLoot(dt);
      this.updateEffects(dt);
      this.updateCamera(dt);

      this.airdropTimer -= dt;
      if (this.airdropTimer <= 0 && !this.airdropActive && this.zoneStage < 4) {
        this.spawnAirdrop();
        this.airdropTimer = 46;
      }

      this.checkWinCondition();
    } else {
      // paused / victory / eliminated keep camera alive softly
      this.updateEffects(dt);
    }

    this.sunLight.target.position.set(this.px, this.py, this.pz);
    this.sunLight.position.set(this.px + 68, this.py + 92, this.pz + 44);

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    const hudInterval = this.graphicsQuality === 'low' ? 0.13 : 0.095;
    if (this.hudTimer >= hudInterval) {
      this.hudTimer = 0;
      this.emitHud();
    }

    this.afterDraw(() => {
      if (!this.disposed) this.loop(performance.now());
    });
  }

  private updateTitleShowcase(dt: number) {
    this.titleOrbit += dt * (this.lobbyTab === 'loadout' ? 0.14 : 0.24);
    const breath = Math.sin(this.elapsedTime * 1.9);
    this.playerRig.torsoGroup.position.y = 0.92 + breath * 0.012;
    this.playerRig.leftLeg.rotation.set(0, 0, 0);
    this.playerRig.rightLeg.rotation.set(0, 0, 0);
    this.playerRig.leftKnee.rotation.set(0.06, 0, 0);
    this.playerRig.rightKnee.rotation.set(0.06, 0, 0);
    this.playerRig.leftArm.rotation.set(0.72, 0, -0.22);
    this.playerRig.rightArm.rotation.set(1.48 + breath * 0.015, 0, 0);
    this.playerRig.weaponMount.position.set(-0.04, -0.22, -0.26);
    this.playerRig.weaponMount.rotation.x = -1.48;

    let desiredPos: THREE.Vector3;
    let desiredLook: THREE.Vector3;
    if (this.lobbyTab === 'loadout') {
      // Close weapon & attachment showcase
      const a = Math.sin(this.titleOrbit) * 0.35 + 0.58;
      desiredPos = this.tmpVecA.set(this.px + Math.sin(a) * 2.5, this.py + 1.48, this.pz - Math.cos(a) * 2.5);
      desiredLook = this.tmpVecB.set(this.px + 0.25, this.py + 1.28, this.pz - 0.35);
    } else if (this.lobbyTab === 'skins') {
      // Full operator portrait orbit
      const a = Math.sin(this.titleOrbit * 0.8) * 0.65 + 0.2;
      desiredPos = this.tmpVecA.set(this.px + Math.sin(a) * 4.4, this.py + 1.7, this.pz - Math.cos(a) * 4.4);
      desiredLook = this.tmpVecB.set(this.px, this.py + 1.05, this.pz);
    } else {
      // Wide scenic island showcase
      const a = Math.sin(this.titleOrbit * 0.55) * 0.55 + 0.15;
      desiredPos = this.tmpVecA.set(this.px + Math.sin(a) * 8.6, this.py + 3.4, this.pz - Math.cos(a) * 8.6);
      desiredLook = this.tmpVecB.set(this.px, this.py + 1.15, this.pz + 4.5);
    }

    if (!this.lobbyCamInitialized) {
      this.lobbyCamPos.copy(desiredPos);
      this.lobbyCamLook.copy(desiredLook);
      this.lobbyCamInitialized = true;
    } else {
      const k = 1 - Math.exp(-5.0 * dt);
      this.lobbyCamPos.lerp(desiredPos, k);
      this.lobbyCamLook.lerp(desiredLook, k);
    }
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.lobbyTab === 'loadout' ? 46 : 56, 1 - Math.exp(-5 * dt));
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.lobbyCamPos);
    this.camera.lookAt(this.lobbyCamLook);
  }

  private updateAirborne(dt: number) {
    if (this.planeActive) {
      this.planeT += dt / 24;
      this.planePropL.rotation.z += dt * 36;
      this.planePropR.rotation.z -= dt * 36;
      const clampedT = Math.min(1, this.planeT);
      this.planeX = THREE.MathUtils.lerp(this.planeStartX, this.planeEndX, clampedT);
      this.planeZ = THREE.MathUtils.lerp(this.planeStartZ, this.planeEndZ, clampedT);
      this.planeMesh.position.set(this.planeX, this.planeY, this.planeZ);

      if (this.phase === 'plane') {
        this.px = this.planeX;
        this.pz = this.planeZ;
        this.py = this.planeY;
        if (this.planeT >= 0.88) {
          this.dropFromPlane();
        }
      }
      if (this.planeT >= 1.15) {
        this.planeActive = false;
        this.planeMesh.visible = false;
      }
    }

    if (this.phase === 'freefall' || this.phase === 'parachute') {
      const move = this.getMoveAxes();
      const speed = this.phase === 'freefall' ? 18 : 13.5;
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      this.px += (fwdX * move.y + rightX * move.x) * speed * dt;
      this.pz += (fwdZ * move.y + rightZ * move.x) * speed * dt;

      const dist = Math.hypot(this.px, this.pz);
      if (dist > PLAYABLE_RADIUS - 4) {
        this.px = (this.px / dist) * (PLAYABLE_RADIUS - 4);
        this.pz = (this.pz / dist) * (PLAYABLE_RADIUS - 4);
      }

      const targetVy = this.phase === 'freefall' ? -22 : -7.2;
      this.vy = THREE.MathUtils.lerp(this.vy, targetVy, 1 - Math.exp(-4 * dt));
      this.py += this.vy * dt;

      const ground = getTerrainHeight(this.px, this.pz);
      if (this.phase === 'freefall' && this.py - ground < 22) {
        this.deployParachute();
      }

      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.yaw;
      this.playerRig.bodyGroup.rotation.x = this.phase === 'freefall' ? -0.95 : -0.15;
      this.playerRig.leftLeg.rotation.x = this.phase === 'freefall' ? 0.35 : 0.1;
      this.playerRig.rightLeg.rotation.x = this.phase === 'freefall' ? 0.25 : -0.1;
      this.playerRig.contactShadow.position.y = Math.max(0.04, ground - this.py + 0.04);

      if (this.py <= ground + 0.25) {
        this.py = Math.max(ground, WATER_LEVEL + 0.1);
        this.vy = 0;
        this.onGround = true;
        this.landCompress = 0.28;
        this.playerRig.parachuteGroup.visible = false;
        this.playerRig.bodyGroup.rotation.x = 0;
        this.playerRig.contactShadow.position.y = 0.04;
        this.phase = 'playing';
        this.emitHud();
      }
    }
  }

  private getMoveAxes(): { x: number; y: number } {
    let x = this.joyX;
    let y = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  private updatePlayer(dt: number) {
    const move = this.getMoveAxes();
    const moving = Math.hypot(move.x, move.y) > 0.08;
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const sprinting = (this.isSprinting || shiftHeld) && moving && !this.isCrouching && !this.isAds && !this.isHealing;

    const spec = WEAPON_SPECS[this.activeWeaponId];
    let speed = 6.9 * spec.moveSpeedMult;
    if (sprinting) speed *= 1.45;
    if (this.isCrouching) speed *= 0.56;
    if (this.isAds) speed *= 0.62;
    if (this.isHealing) speed *= 0.45;

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const vx = (fwdX * move.y + rightX * move.x) * speed;
    const vz = (fwdZ * move.y + rightZ * move.x) * speed;
    this.px += vx * dt;
    this.pz += vz * dt;

    const resolved = resolveCircleCollisions(this.px, this.pz, this.py, 0.46, this.colliders);
    this.px = resolved.x;
    this.pz = resolved.z;

    const floorY = getFloorHeightWithStructures(this.px, this.pz, this.py, this.colliders);
    const safeFloor = Math.max(WATER_LEVEL + 0.05, floorY);

    if (!this.onGround || this.py > safeFloor + 0.08) {
      this.vy -= 21.5 * dt;
      this.py += this.vy * dt;
      if (this.py <= safeFloor) {
        if (this.vy < -5) this.landCompress = 0.24;
        this.py = safeFloor;
        this.vy = 0;
        this.onGround = true;
      }
    } else {
      this.py = safeFloor;
      this.vy = 0;
      this.onGround = true;
    }

    // Footstep sound
    if (moving && this.onGround) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = sprinting ? 0.29 : this.isCrouching ? 0.52 : 0.39;
        this.audio.playStep();
      }
    }

    // Articulated Character Animation
    this.landCompress = Math.max(0, this.landCompress - dt * 1.6);
    const speedRatio = moving ? Math.min(1.4, speed / 7.2) : 0;
    this.walkPhase += dt * (sprinting ? 14.0 : 9.8) * (moving ? 1 : 0.15);

    const crouchTarget = this.isCrouching ? 0.62 : 0.92;
    const bob = moving && this.onGround ? Math.abs(Math.sin(this.walkPhase)) * 0.055 * speedRatio : Math.sin(this.elapsedTime * 2.2) * 0.012;
    this.playerRig.torsoGroup.position.y = THREE.MathUtils.lerp(
      this.playerRig.torsoGroup.position.y,
      crouchTarget + bob - this.landCompress * 0.28,
      1 - Math.exp(-14 * dt)
    );

    // Torso lean & twist
    const targetTorsoPitch = sprinting ? -0.18 : this.isCrouching ? -0.16 : 0;
    const targetTorsoYaw = moving && this.onGround ? Math.sin(this.walkPhase) * 0.08 * speedRatio : 0;
    this.playerRig.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.playerRig.torsoGroup.rotation.x, targetTorsoPitch, 1 - Math.exp(-10 * dt));
    this.playerRig.torsoGroup.rotation.y = THREE.MathUtils.lerp(this.playerRig.torsoGroup.rotation.y, targetTorsoYaw, 1 - Math.exp(-10 * dt));

    // Legs & real knee bend
    if (!this.onGround) {
      this.playerRig.leftLeg.rotation.x = 0.42;
      this.playerRig.leftKnee.rotation.x = -0.68;
      this.playerRig.rightLeg.rotation.x = -0.18;
      this.playerRig.rightKnee.rotation.x = -0.5;
    } else if (this.isCrouching) {
      const sw = moving ? Math.sin(this.walkPhase) * 0.35 : 0;
      this.playerRig.leftLeg.rotation.x = 0.72 + sw;
      this.playerRig.leftKnee.rotation.x = -1.1;
      this.playerRig.rightLeg.rotation.x = 0.55 - sw;
      this.playerRig.rightKnee.rotation.x = -1.0;
    } else if (moving) {
      const stride = Math.sin(this.walkPhase);
      const amp = sprinting ? 0.85 : 0.62;
      this.playerRig.leftLeg.rotation.x = stride * amp;
      this.playerRig.rightLeg.rotation.x = -stride * amp;
      this.playerRig.leftKnee.rotation.x = -Math.max(0, -Math.cos(this.walkPhase)) * (sprinting ? 0.92 : 0.62);
      this.playerRig.rightKnee.rotation.x = -Math.max(0, Math.cos(this.walkPhase)) * (sprinting ? 0.92 : 0.62);
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.lerp(this.playerRig.leftLeg.rotation.x, 0, 1 - Math.exp(-12 * dt));
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.lerp(this.playerRig.rightLeg.rotation.x, 0, 1 - Math.exp(-12 * dt));
      this.playerRig.leftKnee.rotation.x = THREE.MathUtils.lerp(this.playerRig.leftKnee.rotation.x, -0.04, 1 - Math.exp(-12 * dt));
      this.playerRig.rightKnee.rotation.x = THREE.MathUtils.lerp(this.playerRig.rightKnee.rotation.x, -0.04, 1 - Math.exp(-12 * dt));
    }

    // Physical 3D weapon recoil recovery + aim pitch
    this.recoilKickZ = Math.max(0, this.recoilKickZ - dt * 1.45);
    this.recoilKickPitch = Math.max(0, this.recoilKickPitch - dt * 2.2);
    this.recoilAccum = Math.max(0, this.recoilAccum - dt * 0.09);

    this.playerRig.rightArm.rotation.x = 1.48 - this.pitch * 0.45 + this.recoilKickPitch * 0.7;
    this.playerRig.weaponMount.position.set(-0.04, -0.22, -0.26 + this.recoilKickZ * 0.14);
    this.playerRig.weaponMount.rotation.x = -1.48 + this.recoilKickPitch;
    this.playerRig.headGroup.rotation.x = -this.pitch * 0.35;

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.set(0, this.yaw, 0);

    // Reload timer
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const slot = this.weaponSlots[this.activeWeaponId];
        const maxMag = this.getMaxMag(this.activeWeaponId);
        const need = maxMag - slot.ammo;
        const take = Math.min(need, slot.reserve);
        slot.ammo += take;
        slot.reserve -= take;
        this.isReloading = false;
      }
    }

    // Healing timer
    if (this.isHealing) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        if (this.healingKind === 'medkit' && this.medkits > 0) {
          this.medkits--;
          this.health = Math.min(this.maxHealth, this.health + 55);
        } else if (this.healingKind === 'bandage' && this.bandages > 0) {
          this.bandages--;
          this.health = Math.min(this.maxHealth, this.health + 25);
        } else if (this.healingKind === 'armor' && this.armorPlates > 0) {
          this.armorPlates--;
          this.shield = Math.min(this.maxShield, this.shield + 50);
        }
        this.audio.playHealComplete();
        this.isHealing = false;
        this.healingKind = null;
      }
    }

    // Firing cooldown, anti-instant-kill grace & auto-fire crosshair check
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.playerHurtGrace = Math.max(0, this.playerHurtGrace - dt);
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.playerRig.muzzleFlash.visible = this.hasWeapon && this.muzzleTimer > 0;
    }

    this.targetCheckTimer -= dt;
    if (this.targetCheckTimer <= 0) {
      this.targetCheckTimer = 0.09;
      this.updateCrosshairTarget();
    }

    const wantsFire = this.isFiring || (this.autoFire && this.hasWeapon && this.targetName !== null);
    if (wantsFire && !this.isReloading && !this.isHealing && this.fireCooldown <= 0) {
      this.firePlayerWeapon();
    }

    // Hit flash fade
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      const e = this.hitFlashTimer > 0 ? 0.5 : 0;
      this.playerRig.hitFlashMats.forEach((m) => m.emissive.setRGB(e, 0, 0));
    }

    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    if (this.damageAngleTimer > 0) {
      this.damageAngleTimer -= dt;
      if (this.damageAngleTimer <= 0) this.damageAngle = null;
    }
    this.cameraShake = Math.max(0, this.cameraShake - dt * 3.8);

    // Check nearby loot & vehicles
    this.updateNearbyLootAndVehicles();
  }

  private updateDriving(dt: number) {
    const v = this.activeVehicle;
    if (!v || !v.alive) {
      this.activeVehicle = null;
      this.audio.stopEngine();
      return;
    }

    const move = this.getMoveAxes();
    const boostHeld = this.vehicleBoosting || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const isBike = v.kind === 'bike';

    const maxSpeed = isBike ? (boostHeld ? 35 : 27) : boostHeld ? 29 : 22;
    const accel = isBike ? 22 : 16;

    if (Math.abs(move.y) > 0.06) {
      v.speed += move.y * accel * dt;
    } else {
      v.speed *= Math.exp(-3.6 * dt);
    }
    v.speed = Math.max(-maxSpeed * 0.45, Math.min(maxSpeed, v.speed));

    const targetSteer = -move.x * (isBike ? 0.52 : 0.44);
    v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, targetSteer, 1 - Math.exp(-10 * dt));

    const speedTurnFactor = Math.max(0.25, Math.min(1, Math.abs(v.speed) / 8)) * (v.speed >= 0 ? 1 : -1);
    const turnRate = isBike ? 2.85 : 2.15;
    if (Math.abs(v.speed) > 0.4) {
      v.yaw += v.steerAngle * turnRate * speedTurnFactor * dt;
    }

    const prevX = v.x;
    const prevZ = v.z;
    const fwdX = -Math.sin(v.yaw);
    const fwdZ = -Math.cos(v.yaw);
    v.x += fwdX * v.speed * dt;
    v.z += fwdZ * v.speed * dt;

    const resolved = resolveCircleCollisions(v.x, v.z, v.y, isBike ? 0.85 : 1.55, this.colliders);
    if (Math.hypot(resolved.x - v.x, resolved.z - v.z) > 0.08) {
      v.speed *= 0.45;
      this.audio.playVehicleImpact();
      this.cameraShake = Math.min(0.45, this.cameraShake + 0.14);
    }
    v.x = resolved.x;
    v.z = resolved.z;

    const moved = Math.hypot(v.x - prevX, v.z - prevZ);
    this.distanceDriven += moved;

    const floor = Math.max(WATER_LEVEL + 0.08, getTerrainHeight(v.x, v.z));
    v.y = THREE.MathUtils.lerp(v.y, floor, 1 - Math.exp(-12 * dt));

    // Terrain pitch & bike lean
    const hF = getTerrainHeight(v.x + fwdX * 1.6, v.z + fwdZ * 1.6);
    const hB = getTerrainHeight(v.x - fwdX * 1.6, v.z - fwdZ * 1.6);
    const targetPitch = Math.atan2(hF - hB, 3.2) * 0.85;
    v.pitchSmooth = THREE.MathUtils.lerp(v.pitchSmooth, targetPitch, 1 - Math.exp(-8 * dt));
    const targetRoll = isBike ? -v.steerAngle * Math.min(1, Math.abs(v.speed) / 14) * 0.52 : v.steerAngle * 0.06;
    v.rollSmooth = THREE.MathUtils.lerp(v.rollSmooth, targetRoll, 1 - Math.exp(-9 * dt));

    v.rig.root.position.set(v.x, v.y, v.z);
    v.rig.root.rotation.set(0, v.yaw, 0);
    v.rig.bodyGroup.rotation.set(v.pitchSmooth, 0, v.rollSmooth);

    // Spin wheels & turn front forks/pivots
    v.wheelSpin += (v.speed / (isBike ? 0.42 : 0.48)) * dt;
    v.rig.wheels.forEach((w) => {
      w.rotation.x = -v.wheelSpin;
    });
    v.rig.frontWheelPivots.forEach((p) => {
      p.rotation.y = v.steerAngle * 0.85;
    });
    if (v.rig.steeringGroup) {
      v.rig.steeringGroup.rotation.y = v.steerAngle * 0.85;
    }

    // Seat player rig cleanly inside car or straddling bike
    this.px = v.x;
    this.py = v.y;
    this.pz = v.z;
    this.playerRig.root.position.set(v.x, v.y + (isBike ? 0.35 : 0.42), v.z);
    this.playerRig.root.rotation.set(0, v.yaw, 0);
    this.playerRig.torsoGroup.position.y = 0.72;
    this.playerRig.torsoGroup.rotation.set(isBike ? -0.22 : -0.05, 0, v.rollSmooth * 0.75);
    this.playerRig.leftLeg.rotation.set(isBike ? 0.9 : 1.35, 0, isBike ? 0.25 : 0.08);
    this.playerRig.rightLeg.rotation.set(isBike ? 0.9 : 1.35, 0, isBike ? -0.25 : -0.08);
    this.playerRig.leftKnee.rotation.x = -1.25;
    this.playerRig.rightKnee.rotation.x = -1.25;
    this.playerRig.leftArm.rotation.set(1.15, 0, -0.22);
    this.playerRig.rightArm.rotation.set(1.15, 0, 0.22);

    // Smoothly align camera behind moving vehicle when driving straight
    if (Math.abs(move.x) > 0.05 && Math.abs(v.speed) > 1.5) {
      let diff = ((v.yaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * dt * 2.4;
    }

    this.audio.updateEngineSound(true, Math.abs(v.speed) / maxSpeed, isBike);

    // Vehicle ramming combat against bots
    v.hitCooldown = Math.max(0, v.hitCooldown - dt);
    if (Math.abs(v.speed) > 5.2 && v.hitCooldown <= 0) {
      const hitRadius = isBike ? 1.55 : 2.25;
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (!b.alive || b.airState !== 'ground') continue;
        if (Math.hypot(b.x - v.x, b.z - v.z) < hitRadius) {
          const dmg = Math.round(Math.abs(v.speed) * 4.2);
          this.damageBot(b, dmg, false, v.name, true);
          // Knockback sideways/forward
          b.x += fwdX * 3.2;
          b.z += fwdZ * 3.2;
          v.speed *= 0.85;
          v.hitCooldown = 0.25;
          this.audio.playVehicleImpact();
          this.cameraShake = Math.min(0.65, this.cameraShake + 0.26);
          break;
        }
      }
    }

    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 3.5);
    this.nearbyLoot = null;
    this.nearbyVehicle = null;
  }

  private updateVehiclesPassive(dt: number) {
    this.vehicles.forEach((v) => {
      if (!v.alive || v === this.activeVehicle) return;
      if (Math.abs(v.speed) > 0.2) {
        v.speed *= Math.exp(-3.2 * dt);
        v.x -= Math.sin(v.yaw) * v.speed * dt;
        v.z -= Math.cos(v.yaw) * v.speed * dt;
        v.y = Math.max(WATER_LEVEL + 0.08, getTerrainHeight(v.x, v.z));
        v.rig.root.position.set(v.x, v.y, v.z);
      }
    });
  }

  private updateNearbyLootAndVehicles() {
    let bestLoot: NearbyLoot | null = null;
    let bestLootDist = 3.2;
    for (let i = 0; i < this.lootItems.length; i++) {
      const l = this.lootItems[i];
      if (l.collected || l.falling) continue;
      const d = Math.hypot(l.x - this.px, l.z - this.pz);
      if (d < bestLootDist) {
        bestLootDist = d;
        bestLoot = { id: l.id, kind: l.kind, label: l.label, rarity: l.rarity, weaponId: l.weaponId };
      }
    }
    this.nearbyLoot = bestLoot;

    let bestVeh: NearbyVehiclePrompt | null = null;
    let bestVehDist = 4.9;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.alive || v === this.activeVehicle) continue;
      const d = Math.hypot(v.x - this.px, v.z - this.pz);
      if (d < bestVehDist) {
        bestVehDist = d;
        bestVeh = { id: v.id, kind: v.kind, name: v.name, hpPct: Math.round((v.hp / v.maxHp) * 100) };
      }
    }
    this.nearbyVehicle = bestVeh;
  }

  private updateCrosshairTarget() {
    this.targetName = null;
    this.targetHpPct = null;
    if (this.phase !== 'playing' || this.activeVehicle) return;

    const dir = this.tmpVecA.set(0, 0, -1).applyEuler(new THREE.Euler(this.camera.rotation.x, this.camera.rotation.y, 0, 'YXZ')).normalize();
    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;
    const range = WEAPON_SPECS[this.activeWeaponId].range;
    const wallT = raycastColliders(ox, oy, oz, dir.x, dir.y, dir.z, range, this.colliders) ?? range;

    let bestT = wallT;
    let found: BotEntity | null = null;
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive || b.airState !== 'ground') continue;
      const rx = b.x - ox;
      const ry = b.y + 1.1 - oy;
      const rz = b.z - oz;
      const proj = rx * dir.x + ry * dir.y + rz * dir.z;
      if (proj < 0.8 || proj > bestT) continue;
      const px = ox + dir.x * proj - b.x;
      const py = oy + dir.y * proj - (b.y + 1.1);
      const pz = oz + dir.z * proj - b.z;
      if (px * px + pz * pz < 0.65 && Math.abs(py) < 1.1) {
        bestT = proj;
        found = b;
      }
    }
    if (found) {
      this.targetName = found.name;
      this.targetHpPct = Math.max(0, Math.round((found.hp / found.maxHp) * 100));
    }
  }

  private firePlayerWeapon() {
    // Unarmed melee punch fallback so players can defend themselves while searching for a gun
    if (!this.hasWeapon) {
      this.fireCooldown = 0.45;
      this.recoilKickZ = 0.35;
      let closest: BotEntity | null = null;
      let closestD = 2.6;
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (!b.alive || b.airState !== 'ground') continue;
        const d = Math.hypot(b.x - this.px, b.z - this.pz);
        if (d < closestD) {
          closestD = d;
          closest = b;
        }
      }
      if (closest) {
        this.damageBot(closest, 16, false, 'Fists', false);
        closest.aggroActorId = -1;
        closest.aggroTimer = 6;
        this.spawnImpactSparks(closest.x, closest.y + 1.2, closest.z, 0xf8fafc, 2);
      }
      return;
    }

    const slot = this.weaponSlots[this.activeWeaponId];
    const spec = WEAPON_SPECS[this.activeWeaponId];
    if (!slot || !slot.unlocked || slot.ammo <= 0) {
      this.triggerReload();
      return;
    }

    const scopeSpec = SCOPE_SPECS[this.attachments.scope];
    const muzzleSpec = MUZZLE_SPECS[this.attachments.muzzle];
    const gripSpec = GRIP_SPECS[this.attachments.grip];

    slot.ammo--;
    this.fireCooldown = 1 / spec.fireRate;
    this.shotsFired++;

    this.audio.playShot(this.activeWeaponId, 1, muzzleSpec.suppressed);

    // Physical weapon recoil & muzzle flash starburst
    this.recoilKickZ = Math.min(1.0, this.recoilKickZ + 0.72 * muzzleSpec.recoilMult);
    this.recoilKickPitch = Math.min(0.45, this.recoilKickPitch + 0.16 * muzzleSpec.recoilMult);
    const pitchKick = spec.recoilPitch * muzzleSpec.recoilMult * (this.isAds ? 0.78 : 1.0);
    this.pitch = Math.max(-0.55, Math.min(0.85, this.pitch - pitchKick));
    this.recoilAccum = Math.min(0.08, this.recoilAccum + pitchKick * 0.45);
    this.cameraShake = Math.min(0.42, this.cameraShake + spec.recoilPitch * 3.8 * muzzleSpec.recoilMult);

    this.muzzleTimer = 0.055;
    this.playerRig.muzzleFlash.visible = true;
    const fScale = muzzleSpec.flashScale * (0.85 + Math.random() * 0.35);
    this.playerRig.muzzleFlash.scale.setScalar(fScale);
    this.playerRig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;

    const muzzlePos = this.tmpVecB;
    this.playerRig.muzzlePoint.getWorldPosition(muzzlePos);

    // Spawn shell casing & muzzle smoke puff
    this.spawnShellAndSmoke(muzzlePos);

    const camOrigin = this.camera.position;
    const baseDir = this.tmpVecA.set(0, 0, -1).applyEuler(new THREE.Euler(this.camera.rotation.x, this.camera.rotation.y, 0, 'YXZ')).normalize();
    const baseSpread = (this.isAds ? spec.adsSpread * scopeSpec.adsSpreadMult : spec.spread) * gripSpec.spreadMult + this.recoilAccum * 0.25;

    let anyHit = false;
    for (let p = 0; p < spec.pellets; p++) {
      const dx = baseDir.x + (Math.random() - 0.5) * 2 * baseSpread;
      const dy = baseDir.y + (Math.random() - 0.5) * 2 * baseSpread;
      const dz = baseDir.z + (Math.random() - 0.5) * 2 * baseSpread;
      const invLen = 1 / (Math.hypot(dx, dy, dz) || 1);
      const rdx = dx * invLen;
      const rdy = dy * invLen;
      const rdz = dz * invLen;

      const wallT = raycastColliders(camOrigin.x, camOrigin.y, camOrigin.z, rdx, rdy, rdz, spec.range, this.colliders);
      let hitT = wallT ?? spec.range;
      let hitBot: BotEntity | null = null;
      let isHead = false;

      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (!b.alive || b.airState !== 'ground') continue;
        const tHit = this.rayIntersectBot(camOrigin.x, camOrigin.y, camOrigin.z, rdx, rdy, rdz, hitT, b);
        if (tHit) {
          hitT = tHit.t;
          hitBot = b;
          isHead = tHit.headshot;
        }
      }

      const endX = camOrigin.x + rdx * hitT;
      const endY = camOrigin.y + rdy * hitT;
      const endZ = camOrigin.z + rdz * hitT;
      this.spawnTracer(muzzlePos.x, muzzlePos.y, muzzlePos.z, endX, endY, endZ, spec.tracerColor, 0.085);

      if (hitBot) {
        anyHit = true;
        const falloff = hitT > 70 ? Math.max(0.65, 1 - (hitT - 70) / 220) : 1;
        const rarityMult = RARITY_DAMAGE_MULT[slot.rarity];
        const dmg = Math.round(spec.damage * rarityMult * (isHead ? spec.headshotMult : 1) * falloff);
        this.damageBot(hitBot, dmg, isHead, spec.name, false);
        hitBot.aggroActorId = -1;
        hitBot.aggroTimer = 7.5;
        this.spawnImpactSparks(endX, endY, endZ, isHead ? 0xfbbf24 : 0xf8fafc, 3);
      } else if (wallT !== null) {
        this.spawnImpactSparks(endX, endY, endZ, 0xd6d3d1, 2);
      }
    }

    if (anyHit) this.shotsHit++;
    if (slot.ammo === 0 && slot.reserve > 0) this.triggerReload();
  }

  private rayIntersectBot(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
    bot: BotEntity
  ): { t: number; headshot: boolean } | null {
    const rx = bot.x - ox;
    const rz = bot.z - oz;
    const flatLen = dx * dx + dz * dz;
    if (flatLen < 0.0001) return null;
    const t = (rx * dx + rz * dz) / flatLen;
    if (t < 0.6 || t > maxDist) return null;
    const hx = ox + dx * t;
    const hy = oy + dy * t;
    const hz = oz + dz * t;
    const radSq = (hx - bot.x) ** 2 + (hz - bot.z) ** 2;
    const botTop = bot.isCrouching ? 1.48 : 1.98;
    if (radSq <= 0.52 * 0.52 && hy >= bot.y && hy <= bot.y + botTop) {
      const headshot = hy >= bot.y + (bot.isCrouching ? 1.08 : 1.48);
      return { t, headshot };
    }
    return null;
  }

  private damageBot(bot: BotEntity, amount: number, headshot: boolean, weaponName: string, vehicleKill: boolean) {
    if (!bot.alive) return;
    let remaining = amount;
    if (bot.shield > 0) {
      const absorb = Math.min(bot.shield, remaining * 0.55);
      bot.shield = Math.max(0, bot.shield - absorb);
      remaining -= absorb;
    }
    bot.hp -= remaining;
    bot.hitFlashTimer = 0.09;
    this.damageDealt += Math.round(amount);

    const killed = bot.hp <= 0;
    this.hitMarker = { active: true, headshot, kill: killed, timestamp: this.elapsedTime };
    if (headshot) this.headshots++;

    this.damageNumbers.push({
      id: this.nextDmgId++,
      worldX: bot.x + (Math.random() - 0.5) * 0.4,
      worldY: bot.y + (headshot ? 2.15 : 1.45),
      worldZ: bot.z + (Math.random() - 0.5) * 0.4,
      amount: Math.round(amount),
      headshot,
      kill: killed,
      life: 0.72,
      maxLife: 0.72,
    });

    if (killed) {
      bot.alive = false;
      this.dynamicGroup.remove(bot.rig.root);
      this.kills++;
      this.weaponKills[weaponName] = (this.weaponKills[weaponName] ?? 0) + 1;
      this.audio.playKill();
      this.pushKillFeed('You', bot.name, weaponName, headshot, vehicleKill, true);
      // Drop quick loot crate where bot fell
      if (Math.random() < 0.7) {
        const dropKind = Math.random() < 0.5 ? 'medkit' : 'shield';
        const mesh = buildLootMesh(dropKind, dropKind === 'shield' ? 'rare' : 'common');
        mesh.position.set(bot.x, bot.y, bot.z);
        this.dynamicGroup.add(mesh);
        this.lootItems.push({
          id: this.nextLootId++,
          kind: dropKind,
          rarity: dropKind === 'shield' ? 'rare' : 'common',
          label: dropKind === 'shield' ? 'Armor Plate' : 'Medkit',
          x: bot.x,
          y: bot.y,
          z: bot.z,
          mesh,
          collected: false,
          bobPhase: 0,
        });
      }
    } else {
      this.audio.playHitMarker(headshot);
    }
  }

  private damagePlayer(amount: number, sourceX: number, sourceZ: number, killerName: string, weaponName: string) {
    if (this.phase !== 'playing') return;
    // Brief anti-instant-kill grace window so simultaneous multi-bot bursts cannot melt the player
    if (this.playerHurtGrace > 0) return;
    this.playerHurtGrace = 0.26;
    let dmg = amount;
    if (this.shield > 0) {
      const absorb = Math.min(this.shield, dmg * 0.65);
      this.shield = Math.max(0, this.shield - absorb);
      dmg -= absorb;
    }
    this.health -= dmg;
    this.damageFlash = Math.min(1, this.damageFlash + 0.55);
    this.hitFlashTimer = 0.1;
    this.cameraShake = Math.min(0.45, this.cameraShake + 0.14);
    this.audio.playPlayerHurt();

    const angToSrc = Math.atan2(sourceX - this.px, sourceZ - this.pz);
    this.damageAngle = angToSrc - this.yaw + Math.PI;
    this.damageAngleTimer = 0.9;

    if (this.health <= 0) {
      this.health = 0;
      this.audio.stopEngine();
      this.audio.playDefeatSting();
      this.pushKillFeed(killerName, 'You', weaponName, false, false, true);
      this.finishMatch(false);
    }
  }

  private pushKillFeed(killer: string, victim: string, weapon: string, headshot: boolean, vehicleKill: boolean, involved: boolean) {
    this.killFeed.unshift({
      id: this.nextKillId++,
      killer,
      victim,
      weapon,
      headshot,
      vehicleKill,
      isPlayerInvolved: involved,
      time: this.elapsedTime,
    });
    if (this.killFeed.length > 5) this.killFeed.length = 5;
  }

  private updateBots(dt: number) {
    // Fair, balanced bot tuning across all 4 difficulty levels
    const accuracyScale =
      this.difficulty === 'easy' ? 0.30 : this.difficulty === 'normal' ? 0.42 : this.difficulty === 'hard' ? 0.58 : 0.72;
    const damageScale =
      this.difficulty === 'easy' ? 0.22 : this.difficulty === 'normal' ? 0.30 : this.difficulty === 'hard' ? 0.44 : 0.58;
    const cooldownMult =
      this.difficulty === 'easy' ? 2.0 : this.difficulty === 'normal' ? 1.65 : this.difficulty === 'hard' ? 1.3 : 1.08;
    const maxShotDmg =
      this.difficulty === 'easy' ? 8 : this.difficulty === 'normal' ? 11 : this.difficulty === 'hard' ? 15 : 19;
    const botSpread =
      this.difficulty === 'easy' ? 0.17 : this.difficulty === 'normal' ? 0.13 : this.difficulty === 'hard' ? 0.10 : 0.08;
    const farStride = this.graphicsQuality === 'low' ? 3 : 2;
    const animDist =
      this.graphicsQuality === 'low' ? 36 : this.graphicsQuality === 'medium' ? 50 : 66;
    const barDist = this.graphicsQuality === 'low' ? 28 : 42;

    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive) continue;

      if (b.airState === 'plane') {
        if (this.planeT >= b.planeDropT) {
          b.airState = 'freefall';
          b.x = this.planeX + (Math.random() - 0.5) * 4;
          b.z = this.planeZ + (Math.random() - 0.5) * 4;
          b.y = this.planeY - 3;
          b.vy = -18;
          b.rig.root.visible = true;
        }
        continue;
      }

      if (b.airState === 'freefall' || b.airState === 'parachute') {
        const dx = b.steerTargetX - b.x;
        const dz = b.steerTargetZ - b.z;
        const d = Math.hypot(dx, dz) || 1;
        const hSpd = b.airState === 'freefall' ? 14 : 11;
        b.x += (dx / d) * Math.min(d, hSpd * dt);
        b.z += (dz / d) * Math.min(d, hSpd * dt);
        b.y += (b.airState === 'freefall' ? -22 : -8) * dt;
        const gy = getTerrainHeight(b.x, b.z);
        if (b.airState === 'freefall' && b.y - gy < 20) {
          b.airState = 'parachute';
          b.rig.parachuteGroup.visible = true;
        }
        if (b.y <= gy + 0.2) {
          b.y = Math.max(WATER_LEVEL + 0.1, gy);
          b.airState = 'ground';
          b.rig.parachuteGroup.visible = false;
        }
        b.rig.root.position.set(b.x, b.y, b.z);
        continue;
      }

      // Stagger AI ticks for distant bots to keep FPS silky smooth on Oppo A1k Android 9
      const distP = Math.hypot(b.x - this.px, b.z - this.pz);
      const isFar = distP > 52;
      b.aiAccumDt += dt;
      if (isFar && (this.frameCounter + i) % farStride !== 0) {
        // Lightweight smooth visual interpolation between AI ticks
        if (Math.abs(b.lastMoveX) > 0.01 || Math.abs(b.lastMoveZ) > 0.01) {
          b.x += b.lastMoveX * dt;
          b.z += b.lastMoveZ * dt;
          b.rig.root.position.set(b.x, b.y, b.z);
        }
        continue;
      }
      const stepDt = Math.min(0.14, b.aiAccumDt);
      b.aiAccumDt = 0;

      // Storm damage
      const distZone = Math.hypot(b.x - this.zoneX, b.z - this.zoneZ);
      if (distZone > this.zoneRadius && this.phase === 'playing') {
        const stageDps = ZONE_STAGES[Math.min(this.zoneStage, ZONE_STAGES.length - 1)].dps;
        b.hp -= stageDps * stepDt;
        if (b.hp <= 0) {
          b.alive = false;
          this.dynamicGroup.remove(b.rig.root);
          this.pushKillFeed('Zone', b.name, 'Storm', false, false, false);
          continue;
        }
      }

      // Visual timers
      if (b.muzzleTimer > 0) {
        b.muzzleTimer -= stepDt;
        b.rig.muzzleFlash.visible = b.hasWeapon && b.muzzleTimer > 0;
      }
      if (b.hitFlashTimer > 0) {
        b.hitFlashTimer -= stepDt;
        const em = b.hitFlashTimer > 0 ? 0.65 : 0;
        b.rig.hitFlashMats.forEach((m) => m.emissive.setRGB(em, 0, 0));
      }

      // Self-heal when injured and safe
      if (b.healTimer > 0) {
        b.healTimer -= stepDt;
        b.isCrouching = true;
        if (b.healTimer <= 0) {
          b.hp = Math.min(b.maxHp, b.hp + 38);
          b.medkits--;
          b.isCrouching = false;
        }
      }

      b.aggroTimer = Math.max(0, b.aggroTimer - stepDt);
      if (b.aggroTimer <= 0) b.aggroActorId = null;

      // UNARMED bots actively search for nearby ground weapons or Loot Boxes before fighting!
      let seekingLootX: number | null = null;
      let seekingLootZ: number | null = null;
      if (!b.hasWeapon && this.phase === 'playing') {
        let bestLoot: LootEntity | null = null;
        let bestD = 55;
        for (let k = 0; k < this.lootItems.length; k++) {
          const l = this.lootItems[k];
          if (l.collected || l.falling) continue;
          if (l.kind !== 'weapon' && l.kind !== 'lootbox') continue;
          const ld = Math.hypot(l.x - b.x, l.z - b.z);
          if (ld < bestD) {
            bestD = ld;
            bestLoot = l;
          }
        }
        if (bestLoot) {
          if (bestD < 2.2) {
            // Bot picks up the weapon or opens the loot box!
            bestLoot.collected = true;
            this.dynamicGroup.remove(bestLoot.mesh);
            const chosenW: WeaponId =
              bestLoot.kind === 'weapon' && bestLoot.weaponId ? bestLoot.weaponId : b.preferredMidWeapon;
            b.hasWeapon = true;
            b.weapon = chosenW;
            b.weaponRarity = bestLoot.rarity;
            b.ammo = WEAPON_SPECS[chosenW].magSize;
            b.rig.setWeapon(chosenW);
            b.aimWarmupTimer = 0.7;
          } else {
            seekingLootX = bestLoot.x;
            seekingLootZ = bestLoot.z;
          }
        }
      }

      // Smart target acquisition (only engage with guns once armed)
      let targetX = b.wanderX;
      let targetZ = b.wanderZ;
      let targetY = b.y;
      let targetDist = Infinity;
      let targetIsPlayer = false;
      let targetBot: BotEntity | null = null;
      let hasCombatTarget = false;

      if (this.phase === 'playing' && b.hasWeapon) {
        if (distP < 58 || b.aggroActorId === -1) {
          targetDist = distP;
          targetX = this.px;
          targetZ = this.pz;
          targetY = this.py;
          targetIsPlayer = true;
          hasCombatTarget = true;
        }

        // Bot-vs-bot battles (throttled for performance)
        const stride = this.graphicsQuality === 'low' ? 7 : 4;
        if ((this.frameCounter + i) % stride === 0 || b.aggroActorId !== null) {
          for (let j = 0; j < this.bots.length; j += 2) {
            if (j === i) continue;
            const o = this.bots[j];
            if (!o.alive || o.airState !== 'ground') continue;
            const dd = Math.hypot(o.x - b.x, o.z - b.z);
            if (dd < 44 && dd < targetDist * 0.92) {
              targetDist = dd;
              targetX = o.x;
              targetZ = o.z;
              targetY = o.y;
              targetIsPlayer = false;
              targetBot = o;
              hasCombatTarget = true;
            }
          }
        }
      }

      // Crouch-fire when hurt, retreat to heal when very low HP
      const lowHp = b.hp < b.maxHp * 0.36;
      if (lowHp && b.medkits > 0 && b.healTimer <= 0 && targetDist > 16) {
        b.healTimer = 2.6;
      }
      b.isCrouching = hasCombatTarget && (b.healTimer > 0 || (lowHp && targetDist < 30));

      // Movement logic
      b.stateTimer -= stepDt;
      if (b.stateTimer <= 0) {
        b.stateTimer = 1.6 + Math.random() * 2.2;
        b.strafeDir = Math.random() > 0.5 ? 1 : -1;
        if (distZone > this.zoneRadius * 0.85) {
          b.wanderX = this.zoneX + (Math.random() - 0.5) * this.zoneRadius * 0.4;
          b.wanderZ = this.zoneZ + (Math.random() - 0.5) * this.zoneRadius * 0.4;
        } else {
          const wa = Math.random() * Math.PI * 2;
          const wd = Math.random() * Math.min(48, Math.max(10, this.zoneRadius * 0.7));
          b.wanderX = this.zoneX + Math.cos(wa) * wd;
          b.wanderZ = this.zoneZ + Math.sin(wa) * wd;
        }
      }

      let moveX = 0;
      let moveZ = 0;
      const moveSpeed = !b.hasWeapon ? 4.8 : b.isCrouching ? 2.3 : 4.2;

      if (seekingLootX !== null && seekingLootZ !== null && !hasCombatTarget) {
        const dx = seekingLootX - b.x;
        const dz = seekingLootZ - b.z;
        const len = Math.hypot(dx, dz) || 1;
        moveX = dx / len;
        moveZ = dz / len;
        b.yaw = Math.atan2(-dx, -dz);
      } else if (hasCombatTarget && b.healTimer <= 0) {
        const dx = targetX - b.x;
        const dz = targetZ - b.z;
        const len = Math.hypot(dx, dz) || 1;
        b.yaw = Math.atan2(-dx, -dz);

        const preferredDist = lowHp ? 28 : 18;
        if (targetDist > preferredDist + 4) {
          moveX = dx / len;
          moveZ = dz / len;
        } else if (targetDist < preferredDist - 5 || lowHp) {
          moveX = -dx / len;
          moveZ = -dz / len;
        }
        // Tactical strafe
        moveX += (-dz / len) * b.strafeDir * 0.65;
        moveZ += (dx / len) * b.strafeDir * 0.65;

        // Warmup delay prevents instant-lock shooting when spotting a player
        b.aimWarmupTimer = Math.max(0, b.aimWarmupTimer - stepDt);
        b.fireCooldown -= stepDt;

        if (b.aimWarmupTimer <= 0 && b.fireCooldown <= 0 && targetDist < 58) {
          const skipLos = !targetIsPlayer && distP > 70;
          const ox = b.x;
          const oy = b.y + 1.4;
          const oz = b.z;
          const ty = targetY + 1.1;
          const dirX = targetX - ox;
          const dirY = ty - oy;
          const dirZ = targetZ - oz;
          const dLen = Math.hypot(dirX, dirY, dirZ) || 1;
          const blocked = skipLos
            ? null
            : raycastColliders(ox, oy, oz, dirX / dLen, dirY / dLen, dirZ / dLen, dLen - 0.5, this.colliders);

          if (blocked === null) {
            const wSpec = WEAPON_SPECS[b.weapon];
            b.fireCooldown = Math.max(0.45, (1.45 / wSpec.fireRate) * cooldownMult * (b.weapon === 'sniper' ? 2.2 : 1.4));
            b.muzzleTimer = 0.055;
            b.rig.muzzleFlash.visible = true;
            b.lastFiringTime = this.elapsedTime;

            if (distP < 70) {
              this.audio.playShot(b.weapon, Math.max(0.06, 1 - distP / 74) * 0.4, false);
            }

            const hitChance = Math.max(
              0.08,
              Math.min(0.55, (1 - targetDist / 78) * 0.52 * accuracyScale * (b.isCrouching ? 1.1 : 1))
            );
            if (distP < 82) {
              this.spawnTracer(
                ox,
                oy,
                oz,
                targetX + (Math.random() - 0.5) * targetDist * botSpread,
                ty + (Math.random() - 0.5) * 0.85,
                targetZ + (Math.random() - 0.5) * targetDist * botSpread,
                wSpec.tracerColor,
                0.08
              );
            }

            if (Math.random() < hitChance) {
              const rawDmg = Math.round(wSpec.damage * 0.36 * damageScale);
              const dmg = Math.max(2, Math.min(maxShotDmg, rawDmg));
              if (targetIsPlayer) {
                this.damagePlayer(dmg, b.x, b.z, b.name, wSpec.name);
              } else if (targetBot && targetBot.alive) {
                targetBot.hp -= dmg * 1.9;
                if (targetBot.hp <= 0) {
                  targetBot.alive = false;
                  this.dynamicGroup.remove(targetBot.rig.root);
                  this.pushKillFeed(b.name, targetBot.name, wSpec.name, false, false, false);
                }
              }
            }
          } else {
            b.fireCooldown = 0.42;
          }
        }
      } else {
        const dx = b.wanderX - b.x;
        const dz = b.wanderZ - b.z;
        const len = Math.hypot(dx, dz) || 1;
        if (len > 2.2) {
          moveX = dx / len;
          moveZ = dz / len;
          b.yaw = Math.atan2(-dx, -dz);
        }
      }

      if (Math.abs(moveX) > 0.01 || Math.abs(moveZ) > 0.01) {
        const mLen = Math.hypot(moveX, moveZ) || 1;
        const vx = (moveX / mLen) * moveSpeed;
        const vz = (moveZ / mLen) * moveSpeed;
        b.lastMoveX = vx;
        b.lastMoveZ = vz;
        b.x += vx * stepDt;
        b.z += vz * stepDt;
        const res = resolveCircleCollisions(b.x, b.z, b.y, 0.46, this.colliders);
        b.x = res.x;
        b.z = res.z;
        b.y = Math.max(WATER_LEVEL + 0.05, getFloorHeightWithStructures(b.x, b.z, b.y, this.colliders));
      } else {
        b.lastMoveX = 0;
        b.lastMoveZ = 0;
      }

      b.rig.root.position.set(b.x, b.y, b.z);
      b.rig.root.rotation.y = b.yaw;

      // Skip detailed limb animation & distant HP bars for far bots
      if (distP < animDist) {
        b.walkPhase += stepDt * 9.5;
        const moving = Math.abs(moveX) > 0.05 || Math.abs(moveZ) > 0.05;
        b.rig.torsoGroup.position.y = b.isCrouching ? 0.64 : 0.92;
        if (b.isCrouching) {
          b.rig.leftLeg.rotation.x = 0.7;
          b.rig.leftKnee.rotation.x = -1.05;
          b.rig.rightLeg.rotation.x = 0.5;
          b.rig.rightKnee.rotation.x = -0.95;
        } else if (moving) {
          const s = Math.sin(b.walkPhase);
          b.rig.leftLeg.rotation.x = s * 0.58;
          b.rig.rightLeg.rotation.x = -s * 0.58;
          b.rig.leftKnee.rotation.x = -Math.max(0, -Math.cos(b.walkPhase)) * 0.6;
          b.rig.rightKnee.rotation.x = -Math.max(0, Math.cos(b.walkPhase)) * 0.6;
        } else {
          b.rig.leftLeg.rotation.x = 0;
          b.rig.rightLeg.rotation.x = 0;
          b.rig.leftKnee.rotation.x = 0;
          b.rig.rightKnee.rotation.x = 0;
        }
      }

      if (b.rig.hpBarGroup && b.rig.hpFillMesh) {
        const showBar = distP < barDist && b.hp < b.maxHp;
        b.rig.hpBarGroup.visible = showBar;
        if (showBar) {
          b.rig.hpBarGroup.lookAt(this.camera.position);
          const pct = Math.max(0.05, b.hp / b.maxHp);
          b.rig.hpFillMesh.scale.x = pct;
          b.rig.hpFillMesh.position.x = -(1 - pct) * 0.445;
        }
      }
    }
  }

  private updateLoot(dt: number) {
    const animDist = this.graphicsQuality === 'low' ? 46 : 82;
    for (let i = 0; i < this.lootItems.length; i++) {
      const l = this.lootItems[i];
      if (l.collected) continue;
      if (l.falling) {
        l.y -= 10.5 * dt;
        const g = getTerrainHeight(l.x, l.z);
        if (l.y <= g) {
          l.y = Math.max(WATER_LEVEL + 0.1, g);
          l.falling = false;
        }
        l.mesh.position.y = l.y;
      } else if (l.floatingItem) {
        if (Math.hypot(l.x - this.px, l.z - this.pz) < animDist) {
          l.floatingItem.rotation.y += dt * 1.4;
          l.floatingItem.position.y = 0.62 + Math.sin(this.elapsedTime * 2.4 + l.bobPhase) * 0.08;
        }
      }
    }
  }

  private spawnTracer(ox: number, oy: number, oz: number, ex: number, ey: number, ez: number, color: number, life: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(ox, oy, oz), new THREE.Vector3(ex, ey, ez)]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life, maxLife: life });
  }

  private spawnShellAndSmoke(muzzlePos: THREE.Vector3) {
    const cap =
      this.graphicsQuality === 'low'
        ? 14
        : this.graphicsQuality === 'medium'
        ? 26
        : this.graphicsQuality === 'high'
        ? 40
        : 56;
    if (this.particles.length > cap) return;
    // Brass shell casing ejecting right
    const shell = new THREE.Mesh(this.shellGeo, this.shellMat);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    shell.position.copy(muzzlePos);
    this.scene.add(shell);
    this.particles.push({
      mesh: shell,
      vx: rx * (2.6 + Math.random() * 1.4),
      vy: 2.2 + Math.random() * 1.1,
      vz: rz * (2.6 + Math.random() * 1.4),
      rotVx: 14,
      rotVy: 9,
      life: 0.55,
      maxLife: 0.55,
      scaleGrow: 0,
      gravity: 14,
    });
    if (this.graphicsQuality === 'low') return;
    // Subtle smoke puff (skipped on Low to save fill-rate)
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.38, depthWrite: false });
    const puff = new THREE.Mesh(this.smokeGeo, smokeMat);
    puff.position.copy(muzzlePos);
    this.scene.add(puff);
    this.particles.push({
      mesh: puff,
      vx: -Math.sin(this.yaw) * 1.6,
      vy: 0.9,
      vz: -Math.cos(this.yaw) * 1.6,
      rotVx: 2,
      rotVy: 2,
      life: 0.32,
      maxLife: 0.32,
      scaleGrow: 2.4,
      gravity: 0,
    });
  }

  private spawnImpactSparks(x: number, y: number, z: number, color: number, count: number) {
    const cap = this.graphicsQuality === 'low' ? 18 : 56;
    if (this.particles.length > cap) return;
    const actualCount = this.graphicsQuality === 'low' ? Math.min(1, count) : count;
    for (let i = 0; i < actualCount; i++) {
      const m = new THREE.Mesh(this.sparkGeo, new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 6,
        vy: 1.5 + Math.random() * 4,
        vz: (Math.random() - 0.5) * 6,
        rotVx: 8,
        rotVy: 8,
        life: 0.22,
        maxLife: 0.22,
        scaleGrow: -2.0,
        gravity: 16,
      });
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity = t.life / t.maxLife;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (p.mesh.material !== this.shellMat) (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.rotVx * dt;
        p.mesh.rotation.y += p.rotVy * dt;
        if (p.scaleGrow !== 0) {
          const s = Math.max(0.1, p.mesh.scale.x + p.scaleGrow * dt);
          p.mesh.scale.setScalar(s);
        }
        const mat = p.mesh.material as THREE.MeshBasicMaterial;
        if (mat.transparent) mat.opacity = (p.life / p.maxLife) * 0.4;
      }
    }

    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const d = this.damageNumbers[i];
      d.life -= dt;
      d.worldY += dt * 1.15;
      if (d.life <= 0) this.damageNumbers.splice(i, 1);
    }

    if (this.hitMarker.active && this.elapsedTime - this.hitMarker.timestamp > 0.17) {
      this.hitMarker.active = false;
    }
  }

  private updateZone(dt: number) {
    const stage = ZONE_STAGES[Math.min(this.zoneStage, ZONE_STAGES.length - 1)];
    this.zoneTimer -= dt;
    if (!this.zoneShrinking) {
      if (this.zoneTimer <= 0) {
        this.zoneShrinking = true;
        this.zoneTimer = stage.shrink;
        this.startZoneX = this.zoneX;
        this.startZoneZ = this.zoneZ;
        this.startZoneRadius = this.zoneRadius;
      }
    } else {
      const t = 1 - Math.max(0, this.zoneTimer / stage.shrink);
      this.zoneX = THREE.MathUtils.lerp(this.startZoneX, this.nextZoneX, t);
      this.zoneZ = THREE.MathUtils.lerp(this.startZoneZ, this.nextZoneZ, t);
      this.zoneRadius = THREE.MathUtils.lerp(this.startZoneRadius, this.nextZoneRadius, t);
      this.updateZoneMeshes();

      if (this.zoneTimer <= 0) {
        this.zoneShrinking = false;
        this.zoneStage = Math.min(ZONE_STAGES.length - 1, this.zoneStage + 1);
        const nextStage = ZONE_STAGES[this.zoneStage];
        this.zoneTimer = nextStage.wait;
        const off = Math.max(0, (this.zoneRadius - nextStage.radius) * 0.35);
        const ang = Math.random() * Math.PI * 2;
        this.nextZoneX = this.zoneX + Math.cos(ang) * off;
        this.nextZoneZ = this.zoneZ + Math.sin(ang) * off;
        this.nextZoneRadius = nextStage.radius;
      }
    }

    const dist = Math.hypot(this.px - this.zoneX, this.pz - this.zoneZ);
    if (dist > this.zoneRadius) {
      this.health -= stage.dps * dt;
      this.damageFlash = Math.min(0.4, this.damageFlash + dt * 0.6);
      if (this.health <= 0) {
        this.health = 0;
        this.audio.stopEngine();
        this.audio.playDefeatSting();
        this.pushKillFeed('Zone', 'You', 'Storm', false, false, true);
        this.finishMatch(false);
      }
    }
  }

  private updateCamera(dt: number) {
    const scopeSpec = SCOPE_SPECS[this.attachments.scope];
    const gripSpec = GRIP_SPECS[this.attachments.grip];
    const weaponSpec = WEAPON_SPECS[this.activeWeaponId];

    let targetFov = 62;
    let camDist = 5.4;
    let shoulderX = 0.85;
    let pivotH = this.isCrouching ? 1.2 : 1.65;

    if (this.phase === 'plane') {
      camDist = 26;
      pivotH = 3.5;
      shoulderX = 0;
      targetFov = 66;
    } else if (this.phase === 'freefall' || this.phase === 'parachute') {
      camDist = this.phase === 'freefall' ? 10.5 : 11.5;
      pivotH = 1.8;
      shoulderX = 0;
      targetFov = this.phase === 'freefall' ? 74 : 66;
    } else if (this.activeVehicle) {
      camDist = this.activeVehicle.kind === 'bike' ? 6.2 : 7.8;
      pivotH = this.activeVehicle.kind === 'bike' ? 1.9 : 2.35;
      shoulderX = 0;
      targetFov = 64 + Math.min(14, Math.abs(this.activeVehicle.speed) * 0.42);
    } else if (this.isAds) {
      targetFov = scopeSpec.adsFovOverride ?? weaponSpec.adsFov;
      camDist = this.attachments.scope === 'sniper8x' || this.attachments.scope === 'acog4x' ? 0.65 : 2.35;
      shoulderX = this.attachments.scope === 'sniper8x' || this.attachments.scope === 'acog4x' ? 0 : 0.68;
      pivotH = this.isCrouching ? 1.28 : 1.68;
    }

    const fovLerp = 1 - Math.exp(-(this.isAds ? 10 * gripSpec.adsSpeedMult : 8) * dt);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, fovLerp);
      this.camera.updateProjectionMatrix();
    }

    const pivot = this.tmpVecA.set(
      this.px + Math.cos(this.yaw) * shoulderX,
      this.py + pivotH,
      this.pz - Math.sin(this.yaw) * shoulderX
    );

    const cosP = Math.cos(this.pitch);
    const backX = Math.sin(this.yaw) * cosP;
    const backY = Math.sin(this.pitch);
    const backZ = Math.cos(this.yaw) * cosP;

    let finalDist = camDist;
    if (this.phase === 'playing' && !this.activeVehicle && camDist > 1.2) {
      const hit = raycastColliders(pivot.x, pivot.y, pivot.z, backX, backY, backZ, camDist, this.colliders);
      if (hit !== null) finalDist = Math.max(0.85, hit - 0.35);
    }

    const camX = pivot.x + backX * finalDist;
    let camY = pivot.y + backY * finalDist;
    const camZ = pivot.z + backZ * finalDist;
    const terrainAtCam = getTerrainHeight(camX, camZ);
    camY = Math.max(terrainAtCam + 0.65, WATER_LEVEL + 0.65, camY);

    const shake = this.cameraShake * 0.14;
    this.camera.position.set(
      camX + (Math.random() - 0.5) * shake,
      camY + (Math.random() - 0.5) * shake,
      camZ + (Math.random() - 0.5) * shake
    );

    const lookAt = this.tmpVecC.set(
      pivot.x - Math.sin(this.yaw) * cosP * 20,
      pivot.y - Math.sin(this.pitch) * 20,
      pivot.z - Math.cos(this.yaw) * cosP * 20
    );
    this.camera.lookAt(lookAt);

    // Hide local rig body when looking through magnified optic
    const hideRigForScope =
      this.isAds && this.phase === 'playing' && !this.activeVehicle && (this.attachments.scope === 'sniper8x' || this.attachments.scope === 'acog4x');
    this.playerRig.root.visible = this.phase !== 'plane' && !hideRigForScope;
  }

  private checkWinCondition() {
    const aliveBots = this.bots.filter((b) => b.alive).length;
    if (aliveBots === 0 && this.health > 0) {
      this.audio.stopEngine();
      this.audio.playVictoryFanfare();
      this.finishMatch(true);
    }
  }

  private finishMatch(won: boolean) {
    if (this.phase === 'victory' || this.phase === 'eliminated') return;
    this.phase = won ? 'victory' : 'eliminated';
    this.isFiring = false;
    this.isAds = false;
    this.activeVehicle = null;

    const aliveBots = this.bots.filter((b) => b.alive).length;
    let bestWeapon = WEAPON_SPECS[this.activeWeaponId].name;
    let maxW = 0;
    Object.entries(this.weaponKills).forEach(([name, count]) => {
      if (count > maxW) {
        maxW = count;
        bestWeapon = name;
      }
    });

    const stats: MatchStats = {
      placement: won ? 1 : aliveBots + 1,
      totalPlayers: TOTAL_PLAYERS,
      kills: this.kills,
      damageDealt: this.damageDealt,
      survivalSeconds: Math.round(this.matchTime),
      accuracy: this.shotsFired > 0 ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100)) : 0,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      headshots: this.headshots,
      bestWeapon,
      distanceDriven: Math.round(this.distanceDriven),
      mapId: this.mapId,
    };

    this.onMatchEnd(stats, won);
    this.emitHud();
  }

  private emitHud() {
    const aliveBots = this.bots.filter((b) => b.alive).length;
    const alive = aliveBots + (this.health > 0 ? 1 : 0);
    const distSafe = Math.max(0, Math.round(Math.hypot(this.px - this.zoneX, this.pz - this.zoneZ) - this.zoneRadius));
    const groundY = Math.max(WATER_LEVEL, getTerrainHeight(this.px, this.pz));
    const alt = Math.max(0, Math.round(this.py - groundY));

    const blips: MinimapBlip[] = [];
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (b.alive && b.airState === 'ground' && this.elapsedTime - b.lastFiringTime < 1.8) {
        blips.push({ x: b.x, z: b.z, type: 'bot-firing' });
      }
    }
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.alive) blips.push({ x: v.x, z: v.z, type: 'vehicle' });
    }
    for (let i = 0; i < this.lootItems.length; i++) {
      const l = this.lootItems[i];
      if (!l.collected && l.kind === 'airdrop') blips.push({ x: l.x, z: l.z, type: 'drop' });
    }

    const projectedDmg: FloatingDamageNumber[] = [];
    for (let i = 0; i < this.damageNumbers.length; i++) {
      const d = this.damageNumbers[i];
      this.tmpVecB.set(d.worldX, d.worldY, d.worldZ).project(this.camera);
      if (this.tmpVecB.z < 1) {
        projectedDmg.push({
          id: d.id,
          x: (this.tmpVecB.x * 0.5 + 0.5) * 100,
          y: (-this.tmpVecB.y * 0.5 + 0.5) * 100,
          amount: d.amount,
          headshot: d.headshot,
          kill: d.kill,
          alpha: Math.max(0, d.life / d.maxLife),
        });
      }
    }

    const heading = ((-this.yaw * 180) / Math.PI % 360 + 360) % 360;
    const spec = WEAPON_SPECS[this.activeWeaponId];
    const scopeSpec = SCOPE_SPECS[this.attachments.scope];
    const gripSpec = GRIP_SPECS[this.attachments.grip];
    const spreadRad = (this.isAds ? spec.adsSpread * scopeSpec.adsSpreadMult : spec.spread) * gripSpec.spreadMult + this.recoilAccum * 0.35;
    const spreadPx = Math.round(Math.max(4, Math.min(28, spreadRad * 260)));

    const usedSlots =
      WEAPON_ORDER.filter((id) => this.weaponSlots[id].unlocked).length +
      this.medkits +
      (this.bandages > 0 ? 1 : 0) +
      this.armorPlates;

    const activeVehicleState: ActiveVehicleState | null = this.activeVehicle
      ? {
          id: this.activeVehicle.id,
          kind: this.activeVehicle.kind,
          name: this.activeVehicle.name,
          speedKmh: Math.round(Math.abs(this.activeVehicle.speed) * 3.6),
          hp: Math.round(this.activeVehicle.hp),
          maxHp: this.activeVehicle.maxHp,
          boosting: this.vehicleBoosting,
        }
      : null;

    const snapshot: HudSnapshot = {
      phase: this.phase,
      alive,
      totalPlayers: TOTAL_PLAYERS,
      kills: this.kills,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      shield: Math.round(this.shield),
      maxShield: this.maxShield,
      altitude: alt,
      verticalSpeed: Math.round(Math.abs(this.vy)),
      canDropNow: this.phase === 'plane',
      isSprinting: this.isSprinting,
      isCrouching: this.isCrouching,
      isAds: this.isAds,
      activeScope: this.attachments.scope,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading
        ? 1 - Math.max(0, this.reloadTimer / (spec.reloadTime * MAG_SPECS[this.attachments.mag].reloadMult))
        : 0,
      isHealing: this.isHealing,
      healingKind: this.healingKind,
      healProgress: this.isHealing ? 1 - Math.max(0, this.healTimer / this.healDuration) : 0,
      medkits: this.medkits,
      inventory: {
        medkits: this.medkits,
        bandages: this.bandages,
        armorPlates: this.armorPlates,
        usedSlots: Math.min(DEFAULT_MAX_SLOTS, usedSlots),
        maxSlots: DEFAULT_MAX_SLOTS,
      },
      attachments: { ...this.attachments },
      hasWeapon: this.hasWeapon,
      activeWeaponId: this.activeWeaponId,
      weapons: WEAPON_ORDER.map((id) => ({ ...this.weaponSlots[id] })),
      currentSpreadPx: spreadPx,
      zoneStage: this.zoneStage + 1,
      zoneShrinking: this.zoneShrinking,
      zoneTimer: Math.max(0, Math.ceil(this.zoneTimer)),
      inStorm: distSafe > 0 && this.phase === 'playing',
      stormDamageDps: ZONE_STAGES[Math.min(this.zoneStage, ZONE_STAGES.length - 1)].dps,
      distanceToSafe: distSafe,
      airdropActive: this.airdropActive,
      killFeed: [...this.killFeed],
      nearbyLoot: this.nearbyLoot,
      nearbyVehicle: this.nearbyVehicle,
      activeVehicle: activeVehicleState,
      hitMarker: { ...this.hitMarker },
      damageNumbers: projectedDmg,
      damageFlash: this.damageFlash,
      damageAngle: this.damageAngle,
      compassHeading: Math.round(heading),
      targetName: this.targetName,
      targetHpPct: this.targetHpPct,
      minimap: {
        playerX: this.px,
        playerZ: this.pz,
        playerYaw: this.yaw,
        zoneX: this.zoneX,
        zoneZ: this.zoneZ,
        zoneRadius: this.zoneRadius,
        nextZoneX: this.nextZoneX,
        nextZoneZ: this.nextZoneZ,
        nextZoneRadius: this.nextZoneRadius,
        planeActive: this.planeActive,
        planeX: this.planeX,
        planeZ: this.planeZ,
        planeYaw: this.planeYaw,
        blips,
        structures: this.structureBlips,
      },
      matchStats: {
        placement: wonOrAlivePlacement(this.phase, alive),
        totalPlayers: TOTAL_PLAYERS,
        kills: this.kills,
        damageDealt: this.damageDealt,
        survivalSeconds: Math.round(this.matchTime),
        accuracy: this.shotsFired > 0 ? Math.min(100, Math.round((this.shotsHit / this.shotsFired) * 100)) : 0,
        shotsFired: this.shotsFired,
        shotsHit: this.shotsHit,
        headshots: this.headshots,
        bestWeapon: spec.name,
        distanceDriven: Math.round(this.distanceDriven),
        mapId: this.mapId,
      },
      soundMuted: this.audio.isMuted(),
      autoFire: this.autoFire,
      sensitivity: this.sensitivity,
      roomCode: this.network.roomCode,
      mapId: this.mapId,
      skinId: this.skinId,
      graphicsQuality: this.graphicsQuality,
    };
    this.onHudUpdate(snapshot);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.pendingSoftwareTimer !== null) clearTimeout(this.pendingSoftwareTimer);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('resize', this.onResizeBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    this.audio.stopEngine();
    this.network.disconnect();
    this.clearEffects();
    this.clearGroup(this.worldGroup);
    this.clearGroup(this.dynamicGroup);
    this.skyMat.dispose();
    this.waterMesh.geometry.dispose();
    this.waterMat.dispose();
    this.zoneMesh.geometry.dispose();
    (this.zoneMesh.material as THREE.Material).dispose();
    this.zoneRingMesh.geometry.dispose();
    (this.zoneRingMesh.material as THREE.Material).dispose();
    this.textures.dispose();
    this.shellGeo.dispose();
    this.shellMat.dispose();
    this.smokeGeo.dispose();
    this.sparkGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function wonOrAlivePlacement(phase: GamePhase, alive: number): number {
  if (phase === 'victory') return 1;
  return alive;
}

// Re-export helper for consumers
export { getRarityColor };
