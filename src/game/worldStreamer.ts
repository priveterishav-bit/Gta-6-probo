import * as THREE from 'three';
import { ROAD_WIDTH, SEA_EDGE_Z } from './constants';
import type { ProceduralTextureLibrary } from './textures';
import type { AtmosphereMode, BiomeId, BuildingCollider, DiscoveredChunkInfo } from './types';

export const CHUNK_SIZE = 160; // 2 x 80m stitched road blocks per chunk
export const ROAD_STEP = 80; // Matches base city ROAD_X_COORDS = [-120, -40, 40, 120]
export const STREAM_RADIUS = 2; // 5x5 active chunks (800m x 800m live horizon)

// Base handcrafted city footprint (avoid spawning overlapping buildings here)
const CORE_MIN_X = -178;
const CORE_MAX_X = 178;
const CORE_MIN_Z = -178;
const CORE_MAX_Z = 98;

export interface BiomeDefinition {
  id: BiomeId;
  label: string;
  regionTag: string;
  accent: string;
  mapColor: string;
  groundColor: number;
  fogColor: number;
  fogDensity: number;
  roadColor: number;
  gradeWarmth: [number, number, number];
  gradeShadow: [number, number, number];
  saturation: number;
  weatherLabel: string;
  suggestedAtmosphere: AtmosphereMode;
  dustColor: number;
}

export const BIOME_DEFS: Record<BiomeId, BiomeDefinition> = {
  mumbai: {
    id: 'mumbai',
    label: 'Mumbai Metropolis',
    regionTag: 'Coastal Core',
    accent: '#f59e0b',
    mapColor: '#3a3428',
    groundColor: 0xa69378,
    fogColor: 0xebd0a8,
    fogDensity: 0.0029,
    roadColor: 0x2e2e30,
    gradeWarmth: [1.05, 1.0, 0.92],
    gradeShadow: [0.92, 0.97, 1.04],
    saturation: 1.16,
    weatherLabel: 'Golden Haze',
    suggestedAtmosphere: 'golden',
    dustColor: 0xffe1a8,
  },
  vice_coast: {
    id: 'vice_coast',
    label: 'Vice Neon Coast',
    regionTag: 'Palm Keys',
    accent: '#f472b6',
    mapColor: '#1f3b4a',
    groundColor: 0xd9c2a3,
    fogColor: 0xd98772,
    fogDensity: 0.0027,
    roadColor: 0x31333b,
    gradeWarmth: [1.1, 0.95, 0.92],
    gradeShadow: [0.88, 0.92, 1.1],
    saturation: 1.24,
    weatherLabel: 'Sunset Glow',
    suggestedAtmosphere: 'sunset',
    dustColor: 0xffb3c1,
  },
  desert: {
    id: 'desert',
    label: 'Thar Golden Dunes',
    regionTag: 'Sun Frontier',
    accent: '#fb923c',
    mapColor: '#5c4123',
    groundColor: 0xc99c62,
    fogColor: 0xdcb478,
    fogDensity: 0.0038,
    roadColor: 0x453b31,
    gradeWarmth: [1.16, 1.0, 0.82],
    gradeShadow: [0.96, 0.92, 0.86],
    saturation: 1.12,
    weatherLabel: 'Dust Winds',
    suggestedAtmosphere: 'golden',
    dustColor: 0xffd08a,
  },
  snow: {
    id: 'snow',
    label: 'Himalayan Peaks',
    regionTag: 'Frost Pass',
    accent: '#7dd3fc',
    mapColor: '#374c5c',
    groundColor: 0xdbe7f0,
    fogColor: 0xbcd1e0,
    fogDensity: 0.0035,
    roadColor: 0x3b424c,
    gradeWarmth: [0.9, 0.98, 1.08],
    gradeShadow: [0.84, 0.94, 1.12],
    saturation: 0.96,
    weatherLabel: 'Alpine Mist',
    suggestedAtmosphere: 'monsoon',
    dustColor: 0xe8f4ff,
  },
  swamp: {
    id: 'swamp',
    label: 'Sundarbans Delta',
    regionTag: 'Jade Wetlands',
    accent: '#4ade80',
    mapColor: '#1f3628',
    groundColor: 0x3b4f3a,
    fogColor: 0x5c7561,
    fogDensity: 0.0044,
    roadColor: 0x2a2f2b,
    gradeWarmth: [0.92, 1.06, 0.92],
    gradeShadow: [0.82, 0.96, 0.88],
    saturation: 1.06,
    weatherLabel: 'Swamp Mist',
    suggestedAtmosphere: 'monsoon',
    dustColor: 0xa3e635,
  },
  cyber: {
    id: 'cyber',
    label: 'Neo-Mumbai 2087',
    regionTag: 'Cyber Grid',
    accent: '#22d3ee',
    mapColor: '#231f3b',
    groundColor: 0x1b202e,
    fogColor: 0x1b213a,
    fogDensity: 0.0036,
    roadColor: 0x191d28,
    gradeWarmth: [0.96, 0.95, 1.12],
    gradeShadow: [0.88, 0.84, 1.16],
    saturation: 1.26,
    weatherLabel: 'Neon Pulse',
    suggestedAtmosphere: 'night',
    dustColor: 0x38bdf8,
  },
};

export const BIOME_ORDER: BiomeId[] = [
  'mumbai',
  'vice_coast',
  'desert',
  'snow',
  'swamp',
  'cyber',
];

// Fast deterministic integer hash -> [0, 1)
export function hash2i(x: number, z: number, seed: number): number {
  let h = (x * 374761393 + z * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 100000) / 100000;
}

function smoothNoise(x: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);

  const a = hash2i(xi, zi, seed);
  const b = hash2i(xi + 1, zi, seed);
  const c = hash2i(xi, zi + 1, seed);
  const d = hash2i(xi + 1, zi + 1, seed);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function worldToChunk(x: number, z: number): { cx: number; cz: number } {
  return {
    cx: Math.floor((x + CHUNK_SIZE / 2) / CHUNK_SIZE),
    cz: Math.floor((z + CHUNK_SIZE / 2) / CHUNK_SIZE),
  };
}

export function chunkCenter(cx: number, cz: number): { x: number; z: number } {
  return { x: cx * CHUNK_SIZE, z: cz * CHUNK_SIZE };
}

export function getBiomeAtChunk(cx: number, cz: number, seed: number): BiomeId {
  // Core handcrafted Mumbai district around origin
  if (Math.abs(cx) <= 1 && cz >= -1 && cz <= 0) {
    return 'mumbai';
  }
  // South of coastline opens into tropical Vice Neon Coast & Keys
  if (cz >= 1 && hash2i(cx, cz, seed + 71) > 0.28) {
    return 'vice_coast';
  }
  // Smooth multi-octave region field so biomes form coherent large continents
  const n = smoothNoise(cx * 0.26, cz * 0.26, seed + 13);
  const m = smoothNoise(cx * 0.19 + 41, cz * 0.19 - 29, seed + 97);
  if (m > 0.66) return 'cyber';
  if (n < 0.22) return 'snow';
  if (n < 0.42) return 'swamp';
  if (n < 0.62) return 'desert';
  if (n < 0.8) return 'vice_coast';
  return 'mumbai';
}

export function getSectorName(cx: number, cz: number, biome: BiomeId, seed: number): string {
  const prefixes: Record<BiomeId, string[]> = {
    mumbai: ['Colaba', 'Bandra', 'Dadar', 'Worli', 'Juhu', 'Nariman'],
    vice_coast: ['Coral', 'Ocean', 'Starlight', 'Sunset', 'Palm', 'Biscayne'],
    desert: ['Thar', 'Saffron', 'Mirage', 'Jaisal', 'Amber', 'Canyon'],
    snow: ['Kailash', 'Glacier', 'Everest', 'Frost', 'Tundra', 'Cloud'],
    swamp: ['Mangrove', 'Delta', 'Bayou', 'Lotus', 'Mist', 'Reed'],
    cyber: ['Neon', 'Chrome', 'Apex', 'Pulse', 'Zero', 'Prism'],
  };
  const suffixes = ['Sector', 'Point', 'Strip', 'Heights', 'Keys', 'Crossing', 'Ridge', 'Harbor'];
  const pList = prefixes[biome];
  const p = pList[Math.floor(hash2i(cx, cz, seed + 5) * pList.length) % pList.length];
  const s = suffixes[Math.floor(hash2i(cx, cz, seed + 19) * suffixes.length) % suffixes.length];
  return `${p} ${s}`;
}

export function findNearestBiomeChunk(
  fromCx: number,
  fromCz: number,
  targetBiome: BiomeId,
  seed: number,
): { cx: number; cz: number } {
  if (targetBiome === 'mumbai') return { cx: 0, cz: 0 };
  for (let r = 1; r <= 18; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const cx = fromCx + dx;
        const cz = fromCz + dz;
        if (getBiomeAtChunk(cx, cz, seed) === targetBiome) {
          return { cx, cz };
        }
      }
    }
  }
  return { cx: fromCx + 4, cz: fromCz - 4 };
}

interface LoadedChunk {
  cx: number;
  cz: number;
  key: string;
  biome: BiomeId;
  group: THREE.Group;
  colliders: BuildingCollider[];
}

/**
 * Deterministic infinite chunk streamer:
 * - Seamlessly stitches 80m-spaced highways across chunk borders forever.
 * - Shares cached geometries & PBR materials for minimal GC & GPU overhead.
 * - Budgets max 2 chunk builds per frame so travel stays silky smooth.
 */
export class WorldStreamer {
  public readonly group = new THREE.Group();
  public readonly worldSeed: number;

  private textures: ProceduralTextureLibrary;
  private chunks = new Map<string, LoadedChunk>();
  private chunkCache = new Map<string, LoadedChunk>();
  private discovered = new Map<string, DiscoveredChunkInfo>();
  private onEnterChunk?: (info: DiscoveredChunkInfo, isNew: boolean) => void;
  private lastPlayerKey = '';

  // Shared cached geometries
  private geoGround: THREE.PlaneGeometry;
  private geoRoadNS: THREE.PlaneGeometry;
  private geoRoadEW: THREE.PlaneGeometry;
  private geoInter: THREE.PlaneGeometry;
  private geoUnitBox: THREE.BoxGeometry;
  private geoCone: THREE.ConeGeometry;
  private geoCyl: THREE.CylinderGeometry;
  private geoRock: THREE.DodecahedronGeometry;
  private geoBridgeRail: THREE.BoxGeometry;

  // Shared cached materials per biome
  private groundMats: Record<BiomeId, THREE.MeshStandardMaterial>;
  private roadMats: Record<BiomeId, THREE.MeshStandardMaterial>;
  private buildingMats: Record<BiomeId, THREE.MeshStandardMaterial[]>;
  private accentMats: Record<BiomeId, THREE.MeshStandardMaterial>;
  private matTrunk: THREE.MeshStandardMaterial;
  private matPalmLeaf: THREE.MeshStandardMaterial;
  private matPineLeaf: THREE.MeshStandardMaterial;
  private matBridgeRail: THREE.MeshStandardMaterial;
  private matBridgePillar: THREE.MeshStandardMaterial;
  private matCenterLine: THREE.MeshStandardMaterial;

  constructor(
    textures: ProceduralTextureLibrary,
    worldSeed: number,
    initialDiscoveredKeys: string[] = [],
    onEnterChunk?: (info: DiscoveredChunkInfo, isNew: boolean) => void,
  ) {
    this.textures = textures;
    this.worldSeed = worldSeed;
    this.onEnterChunk = onEnterChunk;

    // Seed core discovered chunks
    const defaults = ['0,0', '0,-1', '-1,0', '1,0', ...initialDiscoveredKeys];
    for (const k of defaults) {
      const parts = k.split(',');
      const cx = Number(parts[0]);
      const cz = Number(parts[1]);
      if (!Number.isFinite(cx) || !Number.isFinite(cz)) continue;
      if (this.discovered.has(k)) continue;
      const biome = getBiomeAtChunk(cx, cz, this.worldSeed);
      const center = chunkCenter(cx, cz);
      this.discovered.set(k, {
        cx,
        cz,
        biome,
        name: getSectorName(cx, cz, biome, this.worldSeed),
        x: center.x,
        z: center.z,
      });
    }

    // Shared geometries
    this.geoGround = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE);
    this.geoGround.rotateX(-Math.PI / 2);
    this.geoRoadNS = new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_SIZE);
    this.geoRoadNS.rotateX(-Math.PI / 2);
    this.geoRoadEW = new THREE.PlaneGeometry(CHUNK_SIZE, ROAD_WIDTH);
    this.geoRoadEW.rotateX(-Math.PI / 2);
    this.geoInter = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH);
    this.geoInter.rotateX(-Math.PI / 2);
    this.geoUnitBox = new THREE.BoxGeometry(1, 1, 1);
    this.geoCone = new THREE.ConeGeometry(1, 1, 7);
    this.geoCyl = new THREE.CylinderGeometry(0.45, 0.55, 1, 7);
    this.geoRock = new THREE.DodecahedronGeometry(1, 0);
    this.geoBridgeRail = new THREE.BoxGeometry(1, 0.9, 1);

    // Shared materials
    this.groundMats = {} as Record<BiomeId, THREE.MeshStandardMaterial>;
    this.roadMats = {} as Record<BiomeId, THREE.MeshStandardMaterial>;
    this.accentMats = {} as Record<BiomeId, THREE.MeshStandardMaterial>;

    const bMaps = textures.buildingMaps;
    const pickMap = (i: number) => bMaps[i % bMaps.length];

    // Persistent PBR parity: every streamed chunk shares the exact same high-res
    // asphalt normal/bump/albedo maps, sidewalk grain, and facade/glass maps as the start city.
    for (const id of BIOME_ORDER) {
      const def = BIOME_DEFS[id];
      const keepCoreTint = id === 'mumbai' || id === 'vice_coast' || id === 'cyber';
      this.groundMats[id] = new THREE.MeshStandardMaterial({
        color: keepCoreTint ? 0xb4a48b : def.groundColor,
        map: textures.sidewalkMap,
        roughness: id === 'snow' ? 0.65 : id === 'cyber' ? 0.45 : 0.88,
        metalness: id === 'cyber' ? 0.3 : id === 'snow' ? 0.08 : 0.04,
      });
      this.roadMats[id] = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.asphaltMap,
        normalMap: textures.asphaltNormalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        bumpMap: textures.asphaltBump,
        bumpScale: 0.045,
        roughness: id === 'cyber' ? 0.38 : 0.72,
        metalness: id === 'cyber' ? 0.32 : 0.16,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.accentMats[id] = new THREE.MeshStandardMaterial({
        color: def.accent,
        emissive: def.accent,
        emissiveIntensity: id === 'cyber' ? 1.8 : id === 'vice_coast' ? 1.25 : 0.35,
        roughness: 0.3,
      });
    }

    const glassMatShared = new THREE.MeshPhysicalMaterial({
      color: 0xd9e8f5,
      map: textures.glassTowerMap,
      roughness: 0.12,
      metalness: 0.78,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });

    this.buildingMats = {
      mumbai: [
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.06, map: pickMap(0) }),
        new THREE.MeshStandardMaterial({ color: 0xf4e3cf, roughness: 0.8, metalness: 0.06, map: pickMap(1) }),
        glassMatShared,
      ],
      vice_coast: [
        new THREE.MeshStandardMaterial({ color: 0xffd1e8, roughness: 0.62, metalness: 0.12, map: pickMap(0) }),
        new THREE.MeshStandardMaterial({ color: 0xcffafe, roughness: 0.58, metalness: 0.16, map: pickMap(1) }),
        glassMatShared,
      ],
      desert: [
        new THREE.MeshStandardMaterial({ color: 0xe6be8a, roughness: 0.88, map: pickMap(0) }),
        new THREE.MeshStandardMaterial({ color: 0xc9965f, roughness: 0.9, map: pickMap(1) }),
        new THREE.MeshStandardMaterial({ color: 0xb07c49, roughness: 0.88, map: pickMap(2) }),
      ],
      snow: [
        new THREE.MeshStandardMaterial({ color: 0xc4d3df, roughness: 0.76, map: pickMap(0) }),
        new THREE.MeshStandardMaterial({ color: 0xa47c5d, roughness: 0.82, map: pickMap(1) }),
        glassMatShared,
      ],
      swamp: [
        new THREE.MeshStandardMaterial({ color: 0x7b6d5a, roughness: 0.86, map: pickMap(0) }),
        new THREE.MeshStandardMaterial({ color: 0x5c725a, roughness: 0.84, map: pickMap(1) }),
        glassMatShared,
      ],
      cyber: [
        new THREE.MeshStandardMaterial({ color: 0x262c40, roughness: 0.24, metalness: 0.76, map: pickMap(2) }),
        glassMatShared,
        new THREE.MeshStandardMaterial({ color: 0x35264f, roughness: 0.24, metalness: 0.78, map: pickMap(0) }),
      ],
    };

    this.matTrunk = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.94 });
    this.matPalmLeaf = new THREE.MeshStandardMaterial({ color: 0x2f6b33, roughness: 0.78 });
    this.matPineLeaf = new THREE.MeshStandardMaterial({ color: 0x2d544c, roughness: 0.85 });
    this.matBridgeRail = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.48, metalness: 0.45 });
    this.matBridgePillar = new THREE.MeshStandardMaterial({ color: 0x7b7871, roughness: 0.9 });
    this.matCenterLine = new THREE.MeshStandardMaterial({
      color: 0xf4b41a,
      emissive: 0x7a5200,
      emissiveIntensity: 0.2,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }

  public getDiscoveredChunks(): DiscoveredChunkInfo[] {
    return Array.from(this.discovered.values());
  }

  public getDiscoveredKeys(): string[] {
    return Array.from(this.discovered.keys());
  }

  public getDiscoveredCount(): number {
    return this.discovered.size;
  }

  public getCurrentBiome(x: number, z: number): BiomeId {
    const { cx, cz } = worldToChunk(x, z);
    return getBiomeAtChunk(cx, cz, this.worldSeed);
  }

  public getNearbyColliders(x: number, z: number): BuildingCollider[] {
    const { cx, cz } = worldToChunk(x, z);
    const out: BuildingCollider[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ch = this.chunks.get(chunkKey(cx + dx, cz + dz));
        if (ch && ch.colliders.length > 0) {
          for (let i = 0; i < ch.colliders.length; i++) {
            out.push(ch.colliders[i]);
          }
        }
      }
    }
    return out;
  }

  public update(playerX: number, playerZ: number): void {
    const { cx: pcx, cz: pcz } = worldToChunk(playerX, playerZ);
    const pKey = chunkKey(pcx, pcz);

    // Record discovery & notify when player crosses into a new sector
    if (pKey !== this.lastPlayerKey) {
      this.lastPlayerKey = pKey;
      let info = this.discovered.get(pKey);
      let isNew = false;
      if (!info) {
        isNew = true;
        const biome = getBiomeAtChunk(pcx, pcz, this.worldSeed);
        const center = chunkCenter(pcx, pcz);
        info = {
          cx: pcx,
          cz: pcz,
          biome,
          name: getSectorName(pcx, pcz, biome, this.worldSeed),
          x: center.x,
          z: center.z,
        };
        this.discovered.set(pKey, info);
      }
      this.onEnterChunk?.(info, isNew);
    }

    // 1. Detach distant chunks beyond STREAM_RADIUS + 1 into persistent cache
    //    so previously visited areas stay 100% identical when returning!
    for (const [key, ch] of this.chunks.entries()) {
      if (
        Math.abs(ch.cx - pcx) > STREAM_RADIUS + 1 ||
        Math.abs(ch.cz - pcz) > STREAM_RADIUS + 1
      ) {
        this.group.remove(ch.group);
        this.chunks.delete(key);
        this.chunkCache.set(key, ch);
        if (this.chunkCache.size > 48) {
          const oldestKey = this.chunkCache.keys().next().value;
          if (oldestKey) this.chunkCache.delete(oldestKey);
        }
      }
    }

    // 2. Build up to 2 missing chunks per frame (prioritize nearest to player)
    const missing: Array<{ cx: number; cz: number; d: number }> = [];
    for (let dx = -STREAM_RADIUS; dx <= STREAM_RADIUS; dx++) {
      for (let dz = -STREAM_RADIUS; dz <= STREAM_RADIUS; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const k = chunkKey(cx, cz);
        if (!this.chunks.has(k)) {
          missing.push({ cx, cz, d: dx * dx + dz * dz });
        }
      }
    }
    if (missing.length > 0) {
      missing.sort((a, b) => a.d - b.d);
      const budget = Math.min(2, missing.length);
      for (let i = 0; i < budget; i++) {
        const m = missing[i];
        this.loadChunk(m.cx, m.cz);
      }
    }
  }

  public preloadAround(playerX: number, playerZ: number): void {
    const { cx: pcx, cz: pcz } = worldToChunk(playerX, playerZ);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        this.loadChunk(pcx + dx, pcz + dz);
      }
    }
  }

  private isInsideCore(x: number, z: number, pad = 0): boolean {
    return (
      x >= CORE_MIN_X - pad &&
      x <= CORE_MAX_X + pad &&
      z >= CORE_MIN_Z - pad &&
      z <= CORE_MAX_Z + pad
    );
  }

  private loadChunk(cx: number, cz: number): void {
    const key = chunkKey(cx, cz);
    if (this.chunks.has(key)) return;

    // Instant persistent reload if the player has already visited this area
    const cached = this.chunkCache.get(key);
    if (cached) {
      this.chunkCache.delete(key);
      this.group.add(cached.group);
      this.chunks.set(key, cached);
      return;
    }

    const biome = getBiomeAtChunk(cx, cz, this.worldSeed);
    const center = chunkCenter(cx, cz);
    const minX = center.x - CHUNK_SIZE / 2;
    const minZ = center.z - CHUNK_SIZE / 2;
    const isOceanChunk = cz >= 1;

    const g = new THREE.Group();
    const colliders: BuildingCollider[] = [];

    // Ground slab (skip if chunk is fully covered by core city)
    const fullyCore =
      minX >= CORE_MIN_X &&
      minX + CHUNK_SIZE <= CORE_MAX_X &&
      minZ >= CORE_MIN_Z &&
      minZ + CHUNK_SIZE <= CORE_MAX_Z;

    if (!fullyCore && !isOceanChunk) {
      // Split into 2x2 80m tiles so core city blocks stay clean without overlap
      for (let ix = 0; ix < 2; ix++) {
        for (let iz = 0; iz < 2; iz++) {
          const tx = minX + 40 + ix * 80;
          const tz = minZ + 40 + iz * 80;
          if (this.isInsideCore(tx, tz, -8)) continue;
          const tile = new THREE.Mesh(this.geoUnitBox, this.groundMats[biome]);
          tile.scale.set(ROAD_STEP, 0.2, ROAD_STEP);
          tile.position.set(tx, -0.14, tz);
          tile.receiveShadow = true;
          g.add(tile);
        }
      }
    }

    // Stitched Roads: 2 N-S avenues at center.x ± 40, 2 E-W boulevards at center.z ± 40
    const nsRoads = [center.x - 40, center.x + 40];
    const ewRoads = [center.z - 40, center.z + 40];

    for (const rx of nsRoads) {
      for (let iz = 0; iz < 2; iz++) {
        const segZ = minZ + 40 + iz * 80;
        if (this.isInsideCore(rx, segZ, -6)) continue;
        const r = new THREE.Mesh(this.geoInter, this.roadMats[biome]);
        r.scale.set(1, 1, ROAD_STEP / ROAD_WIDTH);
        r.position.set(rx, isOceanChunk ? 0.08 : 0.015, segZ);
        r.receiveShadow = true;
        g.add(r);

        // Dashed gold center stripe
        const stripe = new THREE.Mesh(this.geoUnitBox, this.matCenterLine);
        stripe.scale.set(0.32, 0.03, ROAD_STEP * 0.72);
        stripe.position.set(rx, isOceanChunk ? 0.1 : 0.03, segZ);
        g.add(stripe);

        // Causeway rails & bridge pillars on southern sea routes
        if (isOceanChunk && segZ > SEA_EDGE_Z + 12) {
          for (const side of [-1, 1]) {
            const rail = new THREE.Mesh(this.geoBridgeRail, this.matBridgeRail);
            rail.scale.set(0.65, 1.0, ROAD_STEP - ROAD_WIDTH - 2);
            rail.position.set(rx + side * (ROAD_WIDTH / 2 + 0.35), 0.52, segZ);
            g.add(rail);
          }
          const pillar = new THREE.Mesh(this.geoCyl, this.matBridgePillar);
          pillar.scale.set(2.4, 3.5, 2.4);
          pillar.position.set(rx, -1.7, segZ);
          g.add(pillar);
        }
      }
    }

    for (const rz of ewRoads) {
      for (let ix = 0; ix < 2; ix++) {
        const segX = minX + 40 + ix * 80;
        if (this.isInsideCore(segX, rz, -6)) continue;
        if (isOceanChunk && rz > SEA_EDGE_Z + 12) {
          // Every other ocean E-W band becomes an open causeway island connector
          if (Math.abs(Math.round((rz + 40) / 80)) % 2 !== 0) continue;
        }
        const r = new THREE.Mesh(this.geoInter, this.roadMats[biome]);
        r.scale.set(ROAD_STEP / ROAD_WIDTH, 1, 1);
        r.position.set(segX, isOceanChunk ? 0.08 : 0.02, rz);
        r.receiveShadow = true;
        g.add(r);

        const stripe = new THREE.Mesh(this.geoUnitBox, this.matCenterLine);
        stripe.scale.set(ROAD_STEP * 0.72, 0.03, 0.32);
        stripe.position.set(segX, isOceanChunk ? 0.1 : 0.035, rz);
        g.add(stripe);
      }
    }

    // Populate the 4 city-block quadrants between roads (centered at cx*160 ± 0/80)
    const lotOffsets = [-40, 40];
    const bMats = this.buildingMats[biome];

    for (let li = 0; li < 4; li++) {
      // Quadrant centers sit BETWEEN the 80m roads: e.g., at (center.x ± 0, center.z ± 0)
      const qx = center.x + (li % 2 === 0 ? 0 : 80);
      const qz = center.z + (li < 2 ? 0 : 80);

      // Avoid placing procedural structures inside the core handcrafted city
      if (this.isInsideCore(qx, qz, 12)) continue;
      if (isOceanChunk && qz > SEA_EDGE_Z + 10) {
        // Place occasional tropical Vice Coast sandbar islands between causeways
        const islRoll = hash2i(cx * 3 + li, cz * 5 + li, this.worldSeed + 43);
        if (islRoll > 0.42) {
          this.populateIslandLot(g, qx, qz, islRoll, colliders);
        }
        continue;
      }

      const hBase = hash2i(Math.round(qx / 80), Math.round(qz / 80), this.worldSeed + 101);
      const hSub = hash2i(Math.round(qx / 80) + 17, Math.round(qz / 80) - 9, this.worldSeed + 211);

      if (biome === 'desert') {
        this.populateDesertLot(g, qx, qz, hBase, hSub, bMats, colliders);
      } else if (biome === 'snow') {
        this.populateSnowLot(g, qx, qz, hBase, hSub, bMats, colliders);
      } else if (biome === 'swamp') {
        this.populateSwampLot(g, qx, qz, hBase, hSub, bMats, colliders);
      } else if (biome === 'cyber') {
        this.populateCyberLot(g, qx, qz, hBase, hSub, bMats, colliders);
      } else if (biome === 'vice_coast') {
        this.populateViceLot(g, qx, qz, hBase, hSub, bMats, colliders);
      } else {
        this.populateMumbaiLot(g, qx, qz, hBase, hSub, bMats, colliders);
      }

      // Street-corner neon / lamp beacon
      const lOff = lotOffsets[li % 2] > 0 ? 1 : -1;
      const pole = new THREE.Mesh(this.geoCyl, this.matBridgePillar);
      pole.scale.set(0.32, 6.2, 0.32);
      pole.position.set(qx - lOff * 27, 3.1, qz - 27);
      g.add(pole);
      const lamp = new THREE.Mesh(this.geoUnitBox, this.accentMats[biome]);
      lamp.scale.set(1.3, 0.45, 0.7);
      lamp.position.set(qx - lOff * 27, 6.3, qz - 27);
      g.add(lamp);
    }

    // Silence unused texture warning (textures reserved for future splat blending)
    void this.textures;

    this.group.add(g);
    this.chunks.set(key, { cx, cz, key, biome, group: g, colliders });
  }

  private addCollider(
    colliders: BuildingCollider[],
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
  ): void {
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      height: h,
    });
  }

  private populateMumbaiLot(
    g: THREE.Group,
    qx: number,
    qz: number,
    r1: number,
    r2: number,
    mats: THREE.MeshStandardMaterial[],
    colliders: BuildingCollider[],
  ): void {
    const count = r1 > 0.35 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const w = 16 + ((r1 * 17 + i * 7) % 10);
      const d = 15 + ((r2 * 13 + i * 5) % 9);
      const h = 16 + ((r1 * 29 + r2 * 23 + i * 11) % 32);
      const bx = qx + (count === 2 ? (i === 0 ? -13 : 13) : 0);
      const bz = qz + (count === 2 ? (i === 0 ? -8 : 8) : 0);
      const m = new THREE.Mesh(this.geoUnitBox, mats[(i + Math.floor(r1 * 10)) % mats.length]);
      m.scale.set(w, h, d);
      m.position.set(bx, h / 2, bz);
      g.add(m);
      this.addCollider(colliders, bx, bz, w, d, h);

      // Rooftop terrace accent
      const cap = new THREE.Mesh(this.geoUnitBox, this.accentMats.mumbai);
      cap.scale.set(w * 0.4, 1.4, d * 0.4);
      cap.position.set(bx, h + 0.7, bz);
      g.add(cap);
    }
    this.addPalmTree(g, qx + 21, qz - 21);
    this.addPalmTree(g, qx - 21, qz + 21);
  }

  private populateViceLot(
    g: THREE.Group,
    qx: number,
    qz: number,
    r1: number,
    r2: number,
    mats: THREE.MeshStandardMaterial[],
    colliders: BuildingCollider[],
  ): void {
    const w = 18 + r1 * 12;
    const d = 16 + r2 * 10;
    const h = 14 + r1 * 26 + r2 * 14;
    const m = new THREE.Mesh(this.geoUnitBox, mats[Math.floor(r1 * 3) % mats.length]);
    m.scale.set(w, h, d);
    m.position.set(qx, h / 2, qz);
    g.add(m);
    this.addCollider(colliders, qx, qz, w, d, h);

    // Glowing Art Deco neon crown
    const neon = new THREE.Mesh(this.geoUnitBox, this.accentMats.vice_coast);
    neon.scale.set(w + 0.6, 1.0, d + 0.6);
    neon.position.set(qx, h - 1.2, qz);
    g.add(neon);

    this.addPalmTree(g, qx - 20, qz - 20);
    this.addPalmTree(g, qx + 20, qz + 20);
    this.addPalmTree(g, qx + 20, qz - 18);
  }

  private populateCyberLot(
    g: THREE.Group,
    qx: number,
    qz: number,
    r1: number,
    r2: number,
    mats: THREE.MeshStandardMaterial[],
    colliders: BuildingCollider[],
  ): void {
    const w = 17 + r1 * 12;
    const d = 17 + r2 * 10;
    const h = 34 + r1 * 48 + r2 * 22;
    const m = new THREE.Mesh(this.geoUnitBox, mats[Math.floor(r2 * 3) % mats.length]);
    m.scale.set(w, h, d);
    m.position.set(qx, h / 2, qz);
    g.add(m);
    this.addCollider(colliders, qx, qz, w, d, h);

    // Vertical glowing cyan/magenta energy spines
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(this.geoUnitBox, this.accentMats.cyber);
      strip.scale.set(0.65, h * 0.9, 0.65);
      strip.position.set(qx + sx * (w / 2 + 0.25), h * 0.45, qz + d / 2 + 0.2);
      g.add(strip);
    }

    // Floating halo ring on tall megatowers
    if (r1 > 0.45) {
      const spire = new THREE.Mesh(this.geoCyl, this.accentMats.cyber);
      spire.scale.set(1.2, 16, 1.2);
      spire.position.set(qx, h + 8, qz);
      g.add(spire);
    }
  }

  private populateDesertLot(
    g: THREE.Group,
    qx: number,
    qz: number,
    r1: number,
    r2: number,
    mats: THREE.MeshStandardMaterial[],
    colliders: BuildingCollider[],
  ): void {
    // Sweeping sand dune mound
    const dune = new THREE.Mesh(this.geoRock, mats[0]);
    const dr = 14 + r1 * 10;
    const dh = 4.5 + r2 * 8;
    dune.scale.set(dr, dh, dr * 0.85);
    dune.position.set(qx, dh * 0.28, qz);
    g.add(dune);

    if (r1 > 0.48) {
      // Stepped sandstone desert ruin / fort tower
      const w = 12 + r2 * 6;
      const h = 11 + r1 * 10;
      const fort = new THREE.Mesh(this.geoUnitBox, mats[1]);
      fort.scale.set(w, h, w);
      fort.position.set(qx, h / 2, qz);
      g.add(fort);
      this.addCollider(colliders, qx, qz, w, w, h);
    } else {
      // Tall sandstone rock pillar
      const pillar = new THREE.Mesh(this.geoCone, mats[2]);
      const ph = 12 + r2 * 14;
      pillar.scale.set(7 + r1 * 5, ph, 7 + r1 * 5);
      pillar.position.set(qx - 10, ph / 2, qz + 8);
      g.add(pillar);
      this.addCollider(colliders, qx - 10, qz + 8, 9, 9, ph);
    }
  }

  private populateSnowLot(
    g: THREE.Group,
    qx: number,
    qz: number,
    r1: number,
    r2: number,
    mats: THREE.MeshStandardMaterial[],
    colliders: BuildingCollider[],
  ): void {
    if (r1 > 0.45) {
      // Jagged snow-capped Himalayan peak
      const ph = 24 + r1 * 28;
      const pr = 18 + r2 * 7;
      const peak = new THREE.Mesh(this.geoCone, mats[0]);
      peak.scale.set(pr, ph, pr);
      peak.position.set(qx, ph / 2, qz);
      g.add(peak);
      const cap = new THREE.Mesh(this.geoCone, mats[2]);
      cap.scale.set(pr * 0.56, ph * 0.45, pr * 0.56);
      cap.position.set(qx, ph * 0.78, qz);
      g.add(cap);
      this.addCollider(colliders, qx, qz, pr * 1.15, pr * 1.15, ph);
    } else {
      // Alpine lodge cabin + frosted pine grove
      const w = 13;
      const d = 10;
      const h = 7.5;
      const cabin = new THREE.Mesh(this.geoUnitBox, mats[1]);
      cabin.scale.set(w, h, d);
      cabin.position.set(qx, h / 2, qz);
      g.add(cabin);
      const roof = new THREE.Mesh(this.geoCone, mats[2]);
      roof.scale.set(11, 5.5, 11);
      roof.position.set(qx, h + 2.6, qz);
      g.add(roof);
      this.addCollider(colliders, qx, qz, w, d, h);
    }
    this.addPineTree(g, qx - 19, qz - 16);
    this.addPineTree(g, qx + 19, qz + 16);
  }

  private populateSwampLot(
    g: THREE.Group,
    qx: number,
    qz: number,
    r1: number,
    r2: number,
    mats: THREE.MeshStandardMaterial[],
    colliders: BuildingCollider[],
  ): void {
    // Low mossy mangrove bank
    const bank = new THREE.Mesh(this.geoUnitBox, mats[1]);
    bank.scale.set(36, 0.7, 36);
    bank.position.set(qx, 0.15, qz);
    g.add(bank);

    // Wooden stilt shack
    if (r1 > 0.35) {
      const shack = new THREE.Mesh(this.geoUnitBox, mats[0]);
      shack.scale.set(10, 6.2, 9);
      shack.position.set(qx, 4.1, qz);
      g.add(shack);
      this.addCollider(colliders, qx, qz, 10, 9, 7);
    }

    // Dense mangrove trees & glowing green firefly buoy
    this.addPineTree(g, qx - 14, qz - 12);
    this.addPineTree(g, qx + 15, qz - 10);
    this.addPineTree(g, qx - 11, qz + 15);
    const buoy = new THREE.Mesh(this.geoUnitBox, this.accentMats.swamp);
    buoy.scale.set(0.8, 0.8, 0.8);
    buoy.position.set(qx + 18, 2.2 + r2 * 2, qz + 18);
    g.add(buoy);
  }

  private populateIslandLot(
    g: THREE.Group,
    qx: number,
    qz: number,
    roll: number,
    colliders: BuildingCollider[],
  ): void {
    // Sandbar island sitting in the southern ocean
    const sand = new THREE.Mesh(this.geoRock, this.groundMats.vice_coast);
    sand.scale.set(22, 2.4, 22);
    sand.position.set(qx, -0.35, qz);
    g.add(sand);
    if (roll > 0.68) {
      const villa = new THREE.Mesh(this.geoUnitBox, this.buildingMats.vice_coast[0]);
      villa.scale.set(11, 8, 9);
      villa.position.set(qx, 4.2, qz);
      g.add(villa);
      this.addCollider(colliders, qx, qz, 11, 9, 8);
    }
    this.addPalmTree(g, qx - 10, qz - 8);
    this.addPalmTree(g, qx + 10, qz + 8);
  }

  private addPalmTree(g: THREE.Group, x: number, z: number): void {
    const trunk = new THREE.Mesh(this.geoCyl, this.matTrunk);
    trunk.scale.set(0.65, 9, 0.65);
    trunk.position.set(x, 4.5, z);
    g.add(trunk);
    const crown = new THREE.Mesh(this.geoCone, this.matPalmLeaf);
    crown.scale.set(3.4, 2.4, 3.4);
    crown.position.set(x, 9.2, z);
    crown.rotation.x = Math.PI;
    g.add(crown);
  }

  private addPineTree(g: THREE.Group, x: number, z: number): void {
    const trunk = new THREE.Mesh(this.geoCyl, this.matTrunk);
    trunk.scale.set(0.75, 5.5, 0.75);
    trunk.position.set(x, 2.75, z);
    g.add(trunk);
    const crown = new THREE.Mesh(this.geoCone, this.matPineLeaf);
    crown.scale.set(3.6, 8.8, 3.6);
    crown.position.set(x, 7.6, z);
    g.add(crown);
  }

  public dispose(): void {
    for (const ch of this.chunks.values()) {
      this.group.remove(ch.group);
    }
    this.chunks.clear();
    this.chunkCache.clear();

    this.geoGround.dispose();
    this.geoRoadNS.dispose();
    this.geoRoadEW.dispose();
    this.geoInter.dispose();
    this.geoUnitBox.dispose();
    this.geoCone.dispose();
    this.geoCyl.dispose();
    this.geoRock.dispose();
    this.geoBridgeRail.dispose();

    for (const id of BIOME_ORDER) {
      this.groundMats[id].dispose();
      this.roadMats[id].dispose();
      this.accentMats[id].dispose();
      for (const m of this.buildingMats[id]) m.dispose();
    }
    this.matTrunk.dispose();
    this.matPalmLeaf.dispose();
    this.matPineLeaf.dispose();
    this.matBridgeRail.dispose();
    this.matBridgePillar.dispose();
    this.matCenterLine.dispose();
  }
}
