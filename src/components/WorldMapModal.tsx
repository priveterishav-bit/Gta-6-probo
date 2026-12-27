import { Compass, Globe2, MapPin, Navigation, X } from 'lucide-react';
import {
  BIOME_DEFS,
  BIOME_ORDER,
  CHUNK_SIZE,
  chunkKey,
  getBiomeAtChunk,
} from '../game/worldStreamer';
import type { BiomeId, HudSnapshot } from '../game/types';

interface WorldMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onFastTravel: (x: number, z: number, label: string) => void;
  onWarpBiome: (biome: BiomeId) => void;
  onWarpChunk: (cx: number, cz: number) => void;
}

const VIEW_RADIUS_CHUNKS = 4; // 9x9 chunk overview window centered on player sector
const GRID_DIM = VIEW_RADIUS_CHUNKS * 2 + 1;

export function WorldMapModal({
  hud,
  onClose,
  onFastTravel,
  onWarpBiome,
  onWarpChunk,
}: WorldMapModalProps) {
  const discoveredSet = new Set(hud.discoveredChunks.map((c) => chunkKey(c.cx, c.cz)));
  const minWorldX = (hud.chunkX - VIEW_RADIUS_CHUNKS - 0.5) * CHUNK_SIZE;
  const minWorldZ = (hud.chunkZ - VIEW_RADIUS_CHUNKS - 0.5) * CHUNK_SIZE;
  const spanWorld = GRID_DIM * CHUNK_SIZE;

  const toPctX = (x: number) => ((x - minWorldX) / spanWorld) * 100;
  const toPctZ = (z: number) => ((z - minWorldZ) / spanWorld) * 100;

  const missionBlip = hud.blips.find((b) => b.type === 'mission');
  const eventBlip = hud.blips.find((b) => b.type === 'event');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d11]/90 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex h-full max-h-[680px] w-full max-w-[1040px] flex-col overflow-hidden rounded-lg border-2 border-[#c2a46b]/55 bg-[#121619] shadow-[0_24px_64px_rgba(0,0,0,0.85)] md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dynamic Endless Expanding Sector Grid */}
        <div className="relative min-h-[300px] flex-1 overflow-hidden bg-[#12171b]">
          <div
            className="grid h-full w-full"
            style={{
              gridTemplateColumns: `repeat(${GRID_DIM}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${GRID_DIM}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: GRID_DIM * GRID_DIM }).map((_, idx) => {
              const gx = idx % GRID_DIM;
              const gz = Math.floor(idx / GRID_DIM);
              const cx = hud.chunkX - VIEW_RADIUS_CHUNKS + gx;
              const cz = hud.chunkZ - VIEW_RADIUS_CHUNKS + gz;
              const key = chunkKey(cx, cz);
              const isDiscovered = discoveredSet.has(key);
              const biome = getBiomeAtChunk(cx, cz, hud.worldSeed);
              const def = BIOME_DEFS[biome];
              const isCurrent = cx === hud.chunkX && cz === hud.chunkZ;
              const isOcean = cz >= 1;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onWarpChunk(cx, cz)}
                  title={`${def.label} · Sector (${cx}, ${cz}) — Click to travel`}
                  style={{
                    backgroundColor: isDiscovered
                      ? isOcean
                        ? '#173f54'
                        : def.mapColor
                      : '#14191d',
                    opacity: isDiscovered ? 1 : 0.72,
                  }}
                  className={`relative flex flex-col items-center justify-center border border-[#c2a46b]/18 transition-all hover:z-10 hover:border-[#fbbf24] hover:brightness-125 ${
                    isCurrent ? 'ring-2 ring-inset ring-[#fbbf24]' : ''
                  }`}
                >
                  {/* Subtle stitched cross-road lines inside every tile */}
                  <span className="pointer-events-none absolute inset-y-0 left-[25%] w-[2px] bg-[#e0c68c]/18" />
                  <span className="pointer-events-none absolute inset-y-0 left-[75%] w-[2px] bg-[#e0c68c]/18" />
                  <span className="pointer-events-none absolute inset-x-0 top-[25%] h-[2px] bg-[#e0c68c]/18" />
                  <span className="pointer-events-none absolute inset-x-0 top-[75%] h-[2px] bg-[#e0c68c]/18" />

                  <span
                    className="pointer-events-none font-mono-num text-[9px] font-semibold leading-none"
                    style={{ color: isDiscovered ? '#f7e7c4' : '#7b8794' }}
                  >
                    {cx},{cz}
                  </span>
                  {isDiscovered && (
                    <span
                      className="pointer-events-none mt-1 h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: def.accent }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Live Mission Beacon */}
          {missionBlip &&
            toPctX(missionBlip.x) >= 0 &&
            toPctX(missionBlip.x) <= 100 &&
            toPctZ(missionBlip.z) >= 0 &&
            toPctZ(missionBlip.z) <= 100 && (
              <button
                type="button"
                onClick={() => onFastTravel(missionBlip.x, missionBlip.z, hud.missionTitle)}
                style={{
                  left: `${toPctX(missionBlip.x)}%`,
                  top: `${toPctZ(missionBlip.z)}%`,
                }}
                className="pointer-events-auto absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#120d0a] bg-[#fbbf24] text-[10px] font-bold text-[#120d0a] shadow-lg"
                title={hud.missionTitle}
              >
                M
              </button>
            )}

          {/* Live World Event Beacon */}
          {eventBlip &&
            toPctX(eventBlip.x) >= 0 &&
            toPctX(eventBlip.x) <= 100 &&
            toPctZ(eventBlip.z) >= 0 &&
            toPctZ(eventBlip.z) <= 100 && (
              <button
                type="button"
                onClick={() => onFastTravel(eventBlip.x, eventBlip.z, hud.activeEvent?.title ?? 'Event')}
                style={{
                  left: `${toPctX(eventBlip.x)}%`,
                  top: `${toPctZ(eventBlip.z)}%`,
                }}
                className="pointer-events-auto absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#120d0a] bg-[#e879f9] text-[10px] font-bold text-[#120d0a] shadow-lg"
                title={hud.activeEvent?.title ?? 'Event'}
              >
                !
              </button>
            )}

          {/* Live Player Arrow (centered cleanly without Tailwind translate conflict) */}
          <div
            className="pointer-events-none absolute"
            style={{
              left: `${toPctX(hud.playerX)}%`,
              top: `${toPctZ(hud.playerZ)}%`,
              transform: `translate(-50%, -50%) rotate(${Math.PI - hud.playerHeading}rad)`,
            }}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#22c55e] shadow-[0_0_14px_rgba(34,197,94,0.85)]">
              <Navigation className="h-3.5 w-3.5 fill-white text-white" />
            </div>
          </div>

          {/* Subtle Top-Left Seed & Compass Pill */}
          <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-md border border-[#c2a46b]/35 bg-[#101418]/90 px-2.5 py-1 text-[10px] font-semibold text-[#f3e3c3]">
            <Compass className="h-3.5 w-3.5 text-[#fbbf24]" />
            <span>N ↑</span>
            <span className="text-[#c2a46b]/60">·</span>
            <span className="font-mono-num text-[#fbbf24]">Seed {hud.worldSeed}</span>
          </div>
        </div>

        {/* Right Panel: Biome Warp & Expansion Progress */}
        <div className="flex w-full shrink-0 flex-col justify-between border-t border-[#c2a46b]/35 bg-[#121619] p-4 md:w-72 md:border-t-0 md:border-l">
          <div className="flex flex-col gap-3 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#c2a46b]/25 pb-2.5">
              <div className="flex items-center gap-2">
                <Globe2 className="h-5 w-5 text-[#fbbf24]" />
                <div>
                  <h2 className="font-display text-lg font-bold leading-none tracking-wider text-[#f3e3c3]">
                    INFINITE MAP
                  </h2>
                  <p className="mt-0.5 font-mono-num text-[10px] text-[#c2a46b]">
                    Sector ({hud.chunkX}, {hud.chunkZ}) · {hud.discoveredCount} Explored
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close map"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#c2a46b]/35 text-[#f3e3c3] hover:bg-[#c2a46b]/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="text-[10px] font-semibold tracking-[0.14em] text-[#c2a46b]">
                WARP TO BIOME
              </div>
              {BIOME_ORDER.map((id) => {
                const def = BIOME_DEFS[id];
                const isHere = hud.currentBiome === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onWarpBiome(id)}
                    className={`gta-btn-press flex items-center justify-between rounded-md border px-3 py-2 text-left transition-colors ${
                      isHere
                        ? 'border-[#fbbf24] bg-[#fbbf24]/14'
                        : 'border-[#c2a46b]/20 bg-[#1a2024] hover:border-[#c2a46b]/70'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: def.accent }} />
                      <div>
                        <div className="text-xs font-semibold text-[#f3e3c3]">{def.label}</div>
                        <div className="text-[10px] text-[#b4a890]">
                          {def.regionTag} · {def.weatherLabel}
                        </div>
                      </div>
                    </div>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: def.accent }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 border-t border-[#c2a46b]/25 pt-2.5 text-[11px] text-[#b8ab93]">
            Click any sector tile to travel instantly. Driving in any direction expands the world forever.
          </div>
        </div>
      </div>
    </div>
  );
}
