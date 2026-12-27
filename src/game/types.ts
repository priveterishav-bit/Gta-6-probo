export type GamePhase = 'title' | 'playing' | 'paused' | 'wasted';

export type AtmosphereMode = 'golden' | 'sunset' | 'night' | 'monsoon';

export type BiomeId = 'mumbai' | 'vice_coast' | 'desert' | 'snow' | 'swamp' | 'cyber';

export interface DiscoveredChunkInfo {
  cx: number;
  cz: number;
  biome: BiomeId;
  name: string;
  x: number;
  z: number;
}

export type CameraMode = 'chase' | 'close' | 'aim' | 'hood' | 'top' | 'orbit';

export type VehicleKind =
  | 'taxi'
  | 'auto'
  | 'auto_blue'
  | 'suv'
  | 'gt'
  | 'hypercar'
  | 'pickup'
  | 'truck'
  | 'bike'
  | 'police'
  | 'bus';

export type ProtagonistId = 'aarav' | 'meera' | 'cyber';

export type WeaponId =
  | 'fists'
  | 'bat'
  | 'pistol'
  | 'smg'
  | 'rifle'
  | 'sniper'
  | 'shotgun'
  | 'rocket'
  | 'jammer';

export type CheatAction =
  | 'thug_tools'
  | 'pro_tools'
  | 'nutter_tools'
  | 'health_armor_cash'
  | 'cash_500k'
  | 'god_mode'
  | 'inf_ammo'
  | 'jetpack'
  | 'mega_jump'
  | 'wanted_up'
  | 'wanted_clear'
  | 'wanted_six'
  | 'never_wanted'
  | 'blow_up_all'
  | 'cars_fly'
  | 'perfect_handling'
  | 'inf_nitro'
  | 'flip_car'
  | 'repaint_car'
  | 'riot_mode'
  | 'reset_cheats';

export interface TrainerState {
  godMode: boolean;
  infiniteAmmo: boolean;
  infiniteNitro: boolean;
  neverWanted: boolean;
  megaJump: boolean;
  jetpack: boolean;
  carsFly: boolean;
  perfectHandling: boolean;
  riotMode: boolean;
  gameSpeed: number;
  cheatsUsed: number;
}

export type RadioStation = 'off' | 'mumbai_bass' | 'vice_synth';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'jog'
  | 'sprint'
  | 'crouch'
  | 'panic'
  | 'jump_takeoff'
  | 'fall'
  | 'land_soft'
  | 'land_hard'
  | 'dodge'
  | 'melee_attack'
  | 'aim'
  | 'talk'
  | 'phone'
  | 'driving'
  | 'climb'
  | 'emote';

export type EmoteId =
  | 'bhangra'
  | 'hiphop'
  | 'club'
  | 'namaste'
  | 'salute'
  | 'wave'
  | 'taunt'
  | 'laugh'
  | 'angry'
  | 'sit'
  | 'smoke'
  | 'drink'
  | 'phone'
  | 'flex'
  | 'point'
  | 'clap'
  | 'facepalm'
  | 'cheer'
  | 'lean'
  | 'photo';

export interface ClimbZone {
  kind: 'stairs' | 'ladder';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY: number;
  topY: number;
  dir: 'n' | 's' | 'e' | 'w';
}

export type NpcArchetype =
  | 'kurta'
  | 'saree'
  | 'casual'
  | 'turban'
  | 'office'
  | 'elder'
  | 'kid'
  | 'leather'
  | 'cowboy'
  | 'cyber';

export interface InventoryState {
  traumaKits: number;
  chai: number;
  jammers: number;
  activeWeapon: WeaponId;
  ammo: Record<WeaponId, number>;
}

export interface WorldEventInfo {
  id: number;
  title: string;
  x: number;
  z: number;
  reward: number;
  type: 'loot' | 'van' | 'race' | 'bounty';
}

export interface WorldLandmark {
  id: string;
  name: string;
  district: string;
  x: number;
  z: number;
  accent: string;
}

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  maxSpeed: number; // m/s
  accel: number;
  brake: number;
  turnSpeed: number;
  driftGrip: number;
  length: number;
  width: number;
  height: number;
  mass: number;
  bodyRoll: number;
  nitroPower: number;
  color: number;
}

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface MinimapBlip {
  x: number;
  z: number;
  type: 'vehicle' | 'police' | 'npc' | 'mission' | 'ramp' | 'repair' | 'event';
  heading?: number;
}

export interface MissionTarget {
  id: number;
  title: string;
  x: number;
  z: number;
  reward: number;
  type: 'pickup' | 'delivery' | 'stunt';
}

export interface HudSnapshot {
  phase: GamePhase;
  protagonist: ProtagonistId;
  animState: CharacterAnimState;
  crouching: boolean;
  dodging: boolean;
  wheelOpen: boolean;
  mapOpen: boolean;
  trainerOpen: boolean;
  trainer: TrainerState;
  eagleEye: boolean;
  radio: RadioStation;
  inventory: InventoryState;
  activeEvent: WorldEventInfo | null;
  eventDistance: number;
  cash: number;
  bestCash: number;
  health: number;
  armor: number;
  nitro: number;
  speedKmh: number;
  gear: string;
  carDamage: number;
  bestSpeedKmh: number;
  wanted: number;
  inVehicle: boolean;
  vehicleName: string;
  vehicleKind: VehicleKind | null;
  nearVehicleName: string | null;
  slowMo: boolean;
  slowMoEnergy: number;
  atmosphere: AtmosphereMode;
  cameraMode: CameraMode;
  muted: boolean;
  missionTitle: string;
  missionReward: number;
  missionDistance: number;
  missionCompleted: number;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  blips: MinimapBlip[];
  toast: string | null;
  repairNearby: boolean;
  driftScore: number;
  fps: number;
  currentBiome: BiomeId;
  biomeLabel: string;
  chunkX: number;
  chunkZ: number;
  discoveredCount: number;
  discoveredChunks: DiscoveredChunkInfo[];
  worldSeed: number;
  activeEmote: EmoteId | null;
  climbPrompt: string | null;
  orbitTurntable: boolean;
}

export interface ControlInput {
  moveX: number; // -1..1 (left/right)
  moveY: number; // -1..1 (forward=+1, back=-1)
  sprint: boolean; // shift / nitro
  brake: boolean; // space / handbrake
  jumpPressed: boolean;
  enterPressed: boolean;
  horn: boolean;
  cameraPressed: boolean;
  slowMoPressed: boolean;
  fire: boolean;
  crouch: boolean;
}

export interface PersistedStats {
  cash: number;
  bestCash: number;
  missions: number;
  muted: boolean;
  atmosphere: AtmosphereMode;
  showTouchControls: boolean;
  touchLayout: 'joystick' | 'arrows';
  protagonist: ProtagonistId;
  radio: RadioStation;
  worldSeed?: number;
  discoveredKeys?: string[];
}
