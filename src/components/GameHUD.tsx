import {
  Camera,
  Crosshair,
  Eye,
  Map,
  Music,
  Pause,
  RotateCw,
  SlidersHorizontal,
  Smartphone,
  Smile,
  Star,
  SunMedium,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ATMOSPHERE_PRESETS, RADIO_LABELS } from '../game/constants';
import type { AtmosphereMode, HudSnapshot } from '../game/types';
import { MiniMap } from './MiniMap';

interface GameHUDProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onCycleCamera: () => void;
  onCycleAtmosphere: (mode: AtmosphereMode) => void;
  onSwitchProtagonist: () => void;
  onOpenWheel: () => void;
  onOpenMap: () => void;
  onOpenTrainer: () => void;
  onOpenProfile: () => void;
  onOpenPhone: () => void;
  onOpenEmotes: () => void;
  onToggleOrbit: () => void;
  onToggleTurntable: () => void;
  onOrbitPreset: (angleDeg: number) => void;
  onCycleRadio: () => void;
  onToggleEagleEye: () => void;
}

const ATMO_ORDER: AtmosphereMode[] = ['golden', 'sunset', 'night', 'monsoon'];

export function GameHUD({
  hud,
  showTouchControls,
  onToggleTouchControls,
  onToggleMute,
  onPause,
  onCycleCamera,
  onCycleAtmosphere,
  onSwitchProtagonist,
  onOpenWheel,
  onOpenMap,
  onOpenTrainer,
  onOpenProfile,
  onOpenPhone,
  onOpenEmotes,
  onToggleOrbit,
  onToggleTurntable,
  onOrbitPreset,
  onCycleRadio,
  onToggleEagleEye,
}: GameHUDProps) {
  const nextAtmo = () => {
    const idx = ATMO_ORDER.indexOf(hud.atmosphere);
    onCycleAtmosphere(ATMO_ORDER[(idx + 1) % ATMO_ORDER.length]);
  };

  const activeCheats: string[] = [];
  if (hud.trainer.godMode) activeCheats.push('GOD');
  if (hud.trainer.jetpack) activeCheats.push('JETPACK');
  if (hud.trainer.carsFly) activeCheats.push('FLY');
  if (hud.trainer.infiniteAmmo) activeCheats.push('INF');
  if (hud.trainer.neverWanted) activeCheats.push('STEALTH');
  if (hud.trainer.riotMode) activeCheats.push('RIOT');

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Clickable Live Mini-Map Radar + Health/Nitro thin bars */}
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onOpenMap}
            title="Open World Map (N)"
            aria-label="Open World Map"
            className="pointer-events-auto block w-fit rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f59e0b]"
          >
            <MiniMap
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerHeading={hud.playerHeading}
              blips={hud.blips}
              biome={hud.currentBiome}
              size={showTouchControls ? 96 : 116}
            />
          </button>
          <div className="flex w-[96px] flex-col gap-1 sm:w-[116px]">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0b0516]/85">
              <div
                className="h-full bg-gradient-to-r from-[#22c55e] to-[#86efac] transition-[width] duration-150"
                style={{ width: `${Math.max(0, Math.min(100, hud.health))}%` }}
              />
            </div>
            {hud.armor > 0 && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0b0516]/85">
                <div
                  className="h-full bg-gradient-to-r from-[#0ea5e9] to-[#00f0ff] transition-[width] duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, hud.armor))}%` }}
                />
              </div>
            )}
            <div className="h-1 w-full overflow-hidden rounded-full bg-[#0b0516]/85">
              <div
                className="h-full bg-gradient-to-r from-[#ff2a85] to-[#ff85bb] transition-[width] duration-100"
                style={{ width: `${Math.max(0, Math.min(100, hud.inVehicle ? hud.nitro : hud.slowMoEnergy))}%` }}
              />
            </div>
          </div>
          {activeCheats.length > 0 && (
            <div className="font-mono-num text-[10px] font-bold tracking-wider text-[#00f0ff] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {activeCheats.slice(0, 4).join(' · ')}
            </div>
          )}
          {/* Quiet unboxed biome, sector, mission & world event readouts */}
          <div className="max-w-[196px] text-[11px] font-medium leading-tight text-[#f7ebff] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <div className="text-[10px] font-semibold tracking-wide text-[#ff85bb]">
              <span>{hud.biomeLabel}</span>
              <span className="mx-1 text-white/45">·</span>
              <span className="font-mono-num text-white/90">
                ({hud.chunkX},{hud.chunkZ})
              </span>
            </div>
            <div className="mt-0.5">
              <span>{hud.missionTitle}</span>
              <span className="mx-1 text-[#ff2a85]">·</span>
              <span className="font-mono-num text-[#ff85bb]">{hud.missionDistance}m</span>
            </div>
            {hud.activeEvent && (
              <div className="mt-0.5 text-[#f0abfc]">
                <span>{hud.activeEvent.title}</span>
                <span className="mx-1">·</span>
                <span className="font-mono-num">{hud.eventDistance}m</span>
              </div>
            )}
          </div>
          {hud.health < 45 && (
            <div className="max-w-[175px] rounded-sm bg-[#7f1d1d]/85 px-2 py-1 text-[10px] font-semibold text-[#fecaca]">
              Low HP · Open Wheel for Trauma Kit
            </div>
          )}
        </div>

        {/* Top-Right: Cash, Wanted Stars & Compact Action Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-3">
            <div className="text-right drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
              <div className="font-mono-num text-2xl font-bold leading-none text-[#86efac] sm:text-[28px]">
                ₹{hud.cash.toLocaleString()}
              </div>
              {hud.wanted > 0 && (
                <div className="mt-1 flex items-center justify-end gap-0.5">
                  {Array.from({ length: Math.max(5, hud.wanted) }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < hud.wanted
                          ? hud.wanted >= 6
                            ? 'fill-[#ef4444] text-[#120d0a]'
                            : 'fill-[#fbbf24] text-[#120d0a]'
                          : 'fill-[#1b1815]/60 text-[#ffe4ba]/30'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={onOpenProfile}
              title="Duo Profile & Criminal Status (P)"
              aria-label="Open Profile Hub"
              className="gta-btn-press flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#ff2a85] bg-[#17072b]/95 font-display text-xs font-black tracking-wider text-white"
              style={{ boxShadow: '0 0 12px rgba(255,42,133,0.45)' }}
            >
              BV
            </button>
            <button
              type="button"
              onClick={onOpenPhone}
              title="Vice Phone (F)"
              aria-label="Open Phone"
              className="gta-panel gta-btn-press flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[#ff85bb] hover:border-[#ff2a85]"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden whitespace-nowrap sm:inline">Phone</span>
            </button>
            <button
              type="button"
              onClick={onSwitchProtagonist}
              title="Switch protagonist (Tab)"
              aria-label="Switch protagonist"
              className="gta-panel gta-btn-press flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-[#f7ebff] hover:border-[#ff2a85]"
            >
              <Users className="h-3.5 w-3.5 text-[#00f0ff]" />
              <span className="whitespace-nowrap">
                {hud.protagonist === 'aarav' ? 'Aarav' : hud.protagonist === 'meera' ? 'Meera' : 'Cyber'}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenMap}
              title="World Map & Fast Travel (N)"
              aria-label="Open World Map"
              className="gta-panel gta-btn-press flex h-9 w-9 items-center justify-center rounded-full text-[#f7ebff] hover:border-[#ff2a85]"
            >
              <Map className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenWheel}
              title="Weapon Wheel & Items Ring (G)"
              aria-label="Open weapon wheel"
              className="gta-panel gta-btn-press flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-[#ff85bb] hover:border-[#ff2a85]"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span className="hidden whitespace-nowrap sm:inline">Wheel</span>
            </button>
            <button
              type="button"
              onClick={onOpenTrainer}
              title="Cheats & Trainer (K / F8)"
              aria-label="Open Cheats and Trainer"
              className={`gta-panel gta-btn-press flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold hover:border-[#ff2a85] ${
                activeCheats.length > 0 ? 'border-[#00f0ff]/75 text-[#80f8ff]' : 'text-[#f7ebff]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden whitespace-nowrap sm:inline">Cheats</span>
            </button>
            <button
              type="button"
              onClick={onToggleEagleEye}
              title="Eagle Eye vision (T)"
              aria-label="Toggle Eagle Eye"
              className={`gta-panel gta-btn-press flex h-9 w-9 items-center justify-center rounded-md hover:border-[#f59e0b]/60 ${
                hud.eagleEye ? 'border-[#f59e0b] text-[#fbbf24]' : 'text-[#f7e7c4]'
              }`}
            >
              <Eye className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onCycleRadio}
              title={`Radio: ${RADIO_LABELS[hud.radio]} (M)`}
              aria-label="Cycle radio station"
              className={`gta-panel gta-btn-press flex h-9 w-9 items-center justify-center rounded-md hover:border-[#f59e0b]/60 ${
                hud.radio !== 'off' ? 'text-[#86efac]' : 'text-[#f7e7c4]/75'
              }`}
            >
              <Music className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextAtmo}
              title={`Atmosphere: ${ATMOSPHERE_PRESETS[hud.atmosphere].label}`}
              aria-label="Cycle lighting mood"
              className="gta-panel gta-btn-press flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#f7e7c4] hover:border-[#f59e0b]/60"
            >
              <SunMedium className="h-4 w-4 text-[#fbbf24]" />
              <span className="hidden whitespace-nowrap sm:inline">
                {ATMOSPHERE_PRESETS[hud.atmosphere].label}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenEmotes}
              title="Character Emotes (B)"
              aria-label="Open Emotes"
              className={`gta-panel gta-btn-press flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-semibold hover:border-[#ff2a85] ${
                hud.activeEmote ? 'border-[#ff2a85] text-[#ff85bb]' : 'text-[#f7ebff]'
              }`}
            >
              <Smile className="h-3.5 w-3.5 text-[#ff5ca8]" />
              <span className="hidden whitespace-nowrap sm:inline">Emote</span>
            </button>
            <button
              type="button"
              onClick={onToggleOrbit}
              title="270° / 360° Orbit Camera"
              aria-label="Toggle 360 orbit camera"
              className={`gta-panel gta-btn-press flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-semibold hover:border-[#ff2a85] ${
                hud.cameraMode === 'orbit' ? 'border-[#00f0ff] text-[#80f8ff]' : 'text-[#f7ebff]'
              }`}
            >
              <RotateCw className="h-3.5 w-3.5 text-[#00f0ff]" />
              <span className="hidden whitespace-nowrap sm:inline">360°</span>
            </button>
            <button
              type="button"
              onClick={onCycleCamera}
              title="Switch camera (C)"
              aria-label="Switch camera"
              className="gta-panel gta-btn-press flex h-9 w-9 items-center justify-center rounded-full text-[#f7ebff] hover:border-[#ff2a85]"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTouchControls}
              title="Toggle mobile touch controls"
              aria-label="Toggle mobile controls"
              className={`gta-panel gta-btn-press flex h-9 w-9 items-center justify-center rounded-md hover:border-[#f59e0b]/60 ${
                showTouchControls ? 'text-[#fbbf24]' : 'text-[#f7e7c4]/70'
              }`}
            >
              <Smartphone className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={hud.muted ? 'Unmute audio' : 'Mute audio'}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="gta-panel gta-btn-press flex h-9 w-9 items-center justify-center rounded-md text-[#f7e7c4] hover:border-[#f59e0b]/60"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              aria-label="Pause game"
              className="gta-panel gta-btn-press flex h-9 w-9 items-center justify-center rounded-md text-[#f7e7c4] hover:border-[#f59e0b]/60"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Transient Event Toast (Top Center) */}
      {hud.toast && (
        <div className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2">
          <div className="gta-panel rounded-md px-3.5 py-1.5 text-center text-xs font-semibold text-[#fff1d6] shadow-lg">
            {hud.toast}
          </div>
        </div>
      )}

      {/* Bottom Center Readout: Orbit Controls / Climb Prompt / Speedometer */}
      <div className="mb-1 flex flex-col items-center justify-end gap-1.5">
        {hud.cameraMode === 'orbit' && (
          <div className="pointer-events-auto gta-panel flex flex-wrap items-center justify-center gap-1 rounded-full px-2.5 py-1">
            {[
              { label: 'Front', deg: 0 },
              { label: 'Side', deg: 90 },
              { label: 'Rear', deg: 180 },
              { label: '270°', deg: 270 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onOrbitPreset(p.deg)}
                className="gta-btn-press rounded-full px-2.5 py-1 text-[10px] font-bold text-[#f2e8ff] hover:bg-[#ff2a85]/25"
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onToggleTurntable}
              className={`gta-btn-press rounded-full px-2.5 py-1 text-[10px] font-bold ${
                hud.orbitTurntable
                  ? 'bg-[#00f0ff] text-[#0b0516]'
                  : 'border border-[#00f0ff]/45 text-[#80f8ff]'
              }`}
            >
              {hud.orbitTurntable ? 'Turntable ON' : 'Turntable'}
            </button>
          </div>
        )}
        {!hud.inVehicle && hud.climbPrompt && (
          <div className="gta-panel rounded-full border-[#facc15]/60 px-3.5 py-1 text-xs font-semibold text-[#fef08a]">
            {hud.climbPrompt}
          </div>
        )}
        {hud.slowMo && (
          <div className="font-display text-xs font-bold tracking-[0.2em] text-[#ff5ca8] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
            SLOW MOTION
          </div>
        )}
        {!hud.inVehicle && hud.nearVehicleName && (
          <div className="gta-panel rounded-full px-3 py-1 text-xs font-semibold text-[#f7ebff]">
            <span>{hud.nearVehicleName}</span>
            <span className="mx-1.5 text-[#ff2a85]">·</span>
            <span>Press E or Drive</span>
          </div>
        )}
        {hud.inVehicle && (
          <div className="gta-panel flex items-center gap-3 rounded-md px-3.5 py-1.5">
            <div className="flex h-9 w-9 items-center justify-center rounded border border-[#f59e0b]/45 bg-[#120d0a]/90 font-mono-num text-lg font-black text-[#fbbf24]">
              {hud.gear}
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-num text-3xl font-black leading-none text-[#fff7e6]">
                {hud.speedKmh}
              </span>
              <span className="text-[10px] font-bold tracking-wider text-[#fbbf24]">
                KM/H
              </span>
            </div>
            <div className="flex min-w-[116px] flex-col gap-1 border-l border-[#ffe4ba]/15 pl-3">
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold leading-none text-[#f5e7ce]">
                <span className="truncate">{hud.vehicleName}</span>
                {hud.bestSpeedKmh > 0 && (
                  <span className="font-mono-num text-[#38bdf8]">TOP {hud.bestSpeedKmh}</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-7 text-[9px] font-bold tracking-wider text-[#fbbf24]">NOS</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-[2px] bg-[#0a0806]">
                  <div
                    className="h-full bg-[#38bdf8] transition-[width] duration-75"
                    style={{ width: `${Math.max(0, Math.min(100, hud.nitro))}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-7 text-[9px] font-bold tracking-wider text-[#9ca3af]">BODY</span>
                <div className="h-1 flex-1 overflow-hidden rounded-[2px] bg-[#0a0806]">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.carDamage > 65 ? 'bg-[#ef4444]' : hud.carDamage > 35 ? 'bg-[#f59e0b]' : 'bg-[#22c55e]'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, 100 - hud.carDamage))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
