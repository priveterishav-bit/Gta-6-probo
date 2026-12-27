import type { AtmosphereMode, NpcArchetype, VehicleKind, VehicleSpec, WorldLandmark } from './types';

// Open world dimensions (meters). Sea lies at z > SEA_EDGE_Z.
export const WORLD_HALF = 220;
export const SEA_EDGE_Z = 98;
export const PLAYABLE_MIN_X = -175;
export const PLAYABLE_MAX_X = 175;
export const PLAYABLE_MIN_Z = -175;
export const PLAYABLE_MAX_Z = 90;

// Road centers (X-running boulevards at these Z coords, Z-running avenues at these X coords)
export const ROAD_X_COORDS = [-120, -40, 40, 120] as const;
export const ROAD_Z_COORDS = [-120, -40, 40, 80] as const;
export const ROAD_WIDTH = 16;
export const SIDEWALK_WIDTH = 4;
export const LANE_OFFSET = 4.2;

export const REPAIR_BAY = { x: 40, z: -80, radius: 11 };

export const STUNT_RAMPS = [
  { x: 0, z: 80, yaw: Math.PI / 2, length: 14, width: 7, height: 3.1 },
  { x: -80, z: -40, yaw: Math.PI / 2, length: 13, width: 7, height: 2.8 },
  { x: 120, z: 0, yaw: 0, length: 13, width: 7, height: 2.8 },
] as const;

export const WORLD_LANDMARKS: WorldLandmark[] = [
  { id: 'marine', name: 'Marine Promenade', district: 'Coastal Strip', x: 0, z: 72, accent: '#38bdf8' },
  { id: 'gateway', name: 'Gateway Plaza', district: 'Colaba Sector', x: -80, z: 80, accent: '#f59e0b' },
  { id: 'garage', name: 'Auto Garage', district: 'Service Bay', x: 40, z: -80, accent: '#22c55e' },
  { id: 'bazaar', name: 'Bazaar Chowk', district: 'Old Market', x: 40, z: -40, accent: '#fb923c' },
  { id: 'bkc', name: 'BKC Sky Towers', district: 'Neon Hub', x: -120, z: -120, accent: '#a855f7' },
  { id: 'stunt', name: 'East Stunt Zone', district: 'Harbor Docks', x: 120, z: 0, accent: '#f43f5e' },
  { id: 'metro', name: 'Metro Viaduct', district: 'Midtown Line', x: -40, z: 12, accent: '#0ea5e9' },
];

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  taxi: {
    kind: 'taxi',
    name: 'Kaali-Peeli Cab',
    maxSpeed: 31,
    accel: 15,
    brake: 24,
    turnSpeed: 2.4,
    driftGrip: 4.5,
    length: 4.25,
    width: 1.82,
    height: 1.5,
    mass: 1.0,
    bodyRoll: 0.08,
    nitroPower: 14,
    color: 0xf4b41a,
  },
  auto: {
    kind: 'auto',
    name: 'Auto Rickshaw',
    maxSpeed: 22,
    accel: 14,
    brake: 22,
    turnSpeed: 3.4,
    driftGrip: 6.2,
    length: 2.9,
    width: 1.48,
    height: 1.75,
    mass: 0.55,
    bodyRoll: 0.14,
    nitroPower: 11,
    color: 0x16803c,
  },
  auto_blue: {
    kind: 'auto_blue',
    name: 'Blue Metro Tuk-Tuk',
    maxSpeed: 24,
    accel: 15.5,
    brake: 22,
    turnSpeed: 3.6,
    driftGrip: 6.0,
    length: 2.95,
    width: 1.5,
    height: 1.78,
    mass: 0.56,
    bodyRoll: 0.15,
    nitroPower: 12.5,
    color: 0x0284c7,
  },
  suv: {
    kind: 'suv',
    name: 'Royal Cruiser SUV',
    maxSpeed: 34,
    accel: 16,
    brake: 24,
    turnSpeed: 2.2,
    driftGrip: 4.8,
    length: 4.65,
    width: 2.04,
    height: 1.9,
    mass: 1.65,
    bodyRoll: 0.1,
    nitroPower: 15,
    color: 0xc2410c,
  },
  gt: {
    kind: 'gt',
    name: 'Desi GT Wing Coupe',
    maxSpeed: 46,
    accel: 25,
    brake: 32,
    turnSpeed: 2.75,
    driftGrip: 3.4,
    length: 4.5,
    width: 1.96,
    height: 1.24,
    mass: 0.95,
    bodyRoll: 0.055,
    nitroPower: 22,
    color: 0x65a30d,
  },
  hypercar: {
    kind: 'hypercar',
    name: 'Vortex Hypercar',
    maxSpeed: 54,
    accel: 30,
    brake: 38,
    turnSpeed: 2.95,
    driftGrip: 3.1,
    length: 4.68,
    width: 2.08,
    height: 1.15,
    mass: 0.9,
    bodyRoll: 0.04,
    nitroPower: 26,
    color: 0x111827,
  },
  pickup: {
    kind: 'pickup',
    name: 'Dune Brute 4x4',
    maxSpeed: 36,
    accel: 19,
    brake: 26,
    turnSpeed: 2.35,
    driftGrip: 4.4,
    length: 5.15,
    width: 2.15,
    height: 1.95,
    mass: 2.1,
    bodyRoll: 0.11,
    nitroPower: 18,
    color: 0x1c1917,
  },
  truck: {
    kind: 'truck',
    name: 'Express Cargo Truck',
    maxSpeed: 25,
    accel: 10.5,
    brake: 17,
    turnSpeed: 1.55,
    driftGrip: 5.6,
    length: 7.8,
    width: 2.48,
    height: 3.1,
    mass: 3.5,
    bodyRoll: 0.12,
    nitroPower: 10,
    color: 0x1d4ed8,
  },
  bike: {
    kind: 'bike',
    name: 'Street Bullet 350',
    maxSpeed: 40,
    accel: 23,
    brake: 26,
    turnSpeed: 3.2,
    driftGrip: 5.5,
    length: 2.25,
    width: 0.86,
    height: 1.25,
    mass: 0.35,
    bodyRoll: 0.28,
    nitroPower: 20,
    color: 0x2563eb,
  },
  police: {
    kind: 'police',
    name: 'Police Interceptor',
    maxSpeed: 39,
    accel: 20,
    brake: 28,
    turnSpeed: 2.6,
    driftGrip: 4.3,
    length: 4.55,
    width: 1.94,
    height: 1.56,
    mass: 1.25,
    bodyRoll: 0.075,
    nitroPower: 18,
    color: 0xf1f5f9,
  },
  bus: {
    kind: 'bus',
    name: 'BEST City Bus',
    maxSpeed: 24,
    accel: 10,
    brake: 18,
    turnSpeed: 1.65,
    driftGrip: 5.5,
    length: 7.4,
    width: 2.45,
    height: 2.95,
    mass: 3.1,
    bodyRoll: 0.11,
    nitroPower: 10,
    color: 0xc92a2a,
  },
};

export const WEAPON_SPECS = {
  fists: { id: 'fists', label: 'Unarmed', range: 2.8, damage: 22, fireRate: 0.42 },
  bat: { id: 'bat', label: 'Cricket Bat', range: 3.4, damage: 38, fireRate: 0.5 },
  pistol: { id: 'pistol', label: 'Polymer 9mm', range: 38, damage: 30, fireRate: 0.28 },
  smg: { id: 'smg', label: 'Compact SMG', range: 34, damage: 20, fireRate: 0.11 },
  rifle: { id: 'rifle', label: 'AK-47 Rifle', range: 52, damage: 42, fireRate: 0.14 },
  sniper: { id: 'sniper', label: 'Bolt Sniper', range: 90, damage: 95, fireRate: 0.85 },
  shotgun: { id: 'shotgun', label: 'Pump Shotgun', range: 22, damage: 65, fireRate: 0.68 },
  rocket: { id: 'rocket', label: 'RPG Launcher', range: 70, damage: 150, fireRate: 1.05 },
  jammer: { id: 'jammer', label: 'Tracker Jammer', range: 18, damage: 0, fireRate: 1.2 },
} as const;

export const RADIO_LABELS = {
  off: 'Radio Off',
  mumbai_bass: 'Mumbai Bass FM',
  vice_synth: 'Vice 80s Synth',
} as const;

export const WORLD_EVENT_SPOTS = [
  { title: 'Loot Duffle Bag', x: -24, z: 40, reward: 950, type: 'loot' as const },
  { title: 'Armored Van Shipment', x: 80, z: 40, reward: 1650, type: 'van' as const },
  { title: 'Neon Street Sprint', x: 0, z: -40, reward: 1400, type: 'race' as const },
  { title: 'Club Bounty Crate', x: -80, z: 40, reward: 1800, type: 'bounty' as const },
  { title: 'Dockside Gold Stash', x: 120, z: -40, reward: 2100, type: 'loot' as const },
  { title: 'Bazaar Escape Drop', x: -120, z: 40, reward: 1350, type: 'van' as const },
];

export interface AtmospherePalette {
  label: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: number;
  sunHex: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  bloomStrength: number;
  gradeWarmth: [number, number, number];
  gradeShadow: [number, number, number];
  saturation: number;
  contrast: number;
  grain: number;
  lampIntensity: number;
  rainActive: boolean;
  shaftOpacity: number;
}

export const ATMOSPHERE_PRESETS: Record<AtmosphereMode, AtmospherePalette> = {
  golden: {
    label: 'Golden Hour',
    skyTop: '#245d96',
    skyMid: '#7ea6c8',
    skyHorizon: '#ffd28e',
    sunColor: 0xffd79e,
    sunHex: '#fff0c9',
    sunIntensity: 2.8,
    sunPos: [-120, 72, 135],
    hemiSky: 0x9ac6ec,
    hemiGround: 0x7c5c3e,
    hemiIntensity: 1.05,
    fogColor: 0xebd0a8,
    fogDensity: 0.0029,
    exposure: 1.06,
    bloomStrength: 0.28,
    gradeWarmth: [1.06, 1.0, 0.9],
    gradeShadow: [0.92, 0.97, 1.04],
    saturation: 1.18,
    contrast: 1.08,
    grain: 0.025,
    lampIntensity: 0.2,
    rainActive: false,
    shaftOpacity: 0.19,
  },
  sunset: {
    label: 'Vice Sunset',
    skyTop: '#292252',
    skyMid: '#b95570',
    skyHorizon: '#ffa25b',
    sunColor: 0xff8b4b,
    sunHex: '#ffb074',
    sunIntensity: 2.6,
    sunPos: [-160, 32, 140],
    hemiSky: 0x9f6b99,
    hemiGround: 0x5c362c,
    hemiIntensity: 0.95,
    fogColor: 0xd98772,
    fogDensity: 0.0036,
    exposure: 1.12,
    bloomStrength: 0.42,
    gradeWarmth: [1.12, 0.96, 0.88],
    gradeShadow: [0.9, 0.88, 1.08],
    saturation: 1.24,
    contrast: 1.12,
    grain: 0.032,
    lampIntensity: 0.85,
    rainActive: false,
    shaftOpacity: 0.22,
  },
  night: {
    label: 'Neon Night',
    skyTop: '#070b18',
    skyMid: '#13203d',
    skyHorizon: '#2a3656',
    sunColor: 0x8fb8ff,
    sunHex: '#a5c7ff',
    sunIntensity: 1.15,
    sunPos: [95, 110, 80],
    hemiSky: 0x354d7a,
    hemiGround: 0x2a1f1c,
    hemiIntensity: 0.82,
    fogColor: 0x161f33,
    fogDensity: 0.0044,
    exposure: 1.28,
    bloomStrength: 0.68,
    gradeWarmth: [1.08, 0.94, 1.12],
    gradeShadow: [0.78, 0.96, 1.18],
    saturation: 1.28,
    contrast: 1.18,
    grain: 0.036,
    lampIntensity: 1.9,
    rainActive: false,
    shaftOpacity: 0.06,
  },
  monsoon: {
    label: 'Monsoon',
    skyTop: '#2f3d49',
    skyMid: '#5a6b75',
    skyHorizon: '#98a6ad',
    sunColor: 0xd4e2ea,
    sunHex: '#dce8f0',
    sunIntensity: 1.55,
    sunPos: [-60, 120, 60],
    hemiSky: 0x8fa3b0,
    hemiGround: 0x3b4240,
    hemiIntensity: 1.1,
    fogColor: 0x84939c,
    fogDensity: 0.0056,
    exposure: 1.04,
    bloomStrength: 0.3,
    gradeWarmth: [0.94, 1.0, 1.04],
    gradeShadow: [0.88, 0.96, 1.04],
    saturation: 0.94,
    contrast: 1.08,
    grain: 0.036,
    lampIntensity: 0.9,
    rainActive: true,
    shaftOpacity: 0.06,
  },
};

export const MISSION_SPOTS = [
  { title: 'Marine Drive Chai Drop', x: -80, z: 80, reward: 1200, type: 'delivery' as const },
  { title: 'Gateway Plaza Pickup', x: 0, z: 80, reward: 1500, type: 'pickup' as const },
  { title: 'Bazaar Chowk Express', x: 40, z: -40, reward: 1800, type: 'delivery' as const },
  { title: 'Tech Tower VIP Run', x: -120, z: -120, reward: 2200, type: 'pickup' as const },
  { title: 'East Coast Stunt Line', x: 120, z: 40, reward: 2000, type: 'stunt' as const },
  { title: 'Heritage Lane Parcel', x: -40, z: -120, reward: 1600, type: 'delivery' as const },
  { title: 'Colaba Dock Sprint', x: 120, z: 80, reward: 1900, type: 'delivery' as const },
  { title: 'Central Flyover Run', x: 40, z: 40, reward: 1700, type: 'pickup' as const },
];

export const NPC_PALETTES: ReadonlyArray<{
  shirt: number;
  pants: number;
  skin: number;
  style: NpcArchetype;
  weight?: number;
}> = [
  { shirt: 0xe67e22, pants: 0x2c3e50, skin: 0xb97c56, style: 'kurta', weight: 1.0 },
  { shirt: 0xc0392b, pants: 0xf4d03f, skin: 0xa66a46, style: 'saree', weight: 0.95 },
  { shirt: 0x16a085, pants: 0x22313f, skin: 0xc48b63, style: 'casual', weight: 1.0 },
  { shirt: 0xd9c7a8, pants: 0x334155, skin: 0xc89a74, style: 'office', weight: 1.05 },
  { shirt: 0x2980b9, pants: 0x1f2933, skin: 0xb47750, style: 'kid', weight: 0.72 },
  { shirt: 0x18181b, pants: 0x27272a, skin: 0xa8714e, style: 'leather', weight: 1.08 },
  { shirt: 0x8b5a2b, pants: 0x3b2f2f, skin: 0xc28a62, style: 'cowboy', weight: 1.04 },
  { shirt: 0x6b7280, pants: 0x374151, skin: 0xb88662, style: 'elder', weight: 1.1 },
  { shirt: 0xd81b60, pants: 0xf9a825, skin: 0xae724d, style: 'saree', weight: 0.95 },
  { shirt: 0x558b2f, pants: 0x3e2723, skin: 0x9e6340, style: 'turban', weight: 1.08 },
  { shirt: 0x92400e, pants: 0x1f2937, skin: 0xd0a078, style: 'office', weight: 1.0 },
];

export function isOnRoad(x: number, z: number, margin = 0): boolean {
  const half = ROAD_WIDTH / 2 + margin;
  for (const rx of ROAD_X_COORDS) {
    if (Math.abs(x - rx) <= half) return true;
  }
  for (const rz of ROAD_Z_COORDS) {
    if (Math.abs(z - rz) <= half) return true;
  }
  return false;
}
