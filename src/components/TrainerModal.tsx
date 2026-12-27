import {
  CarFront,
  CloudRain,
  Flame,
  Gauge,
  HeartPulse,
  Palette,
  Plane,
  RefreshCw,
  Rocket,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  SunMedium,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { ATMOSPHERE_PRESETS, VEHICLE_SPECS } from '../game/constants';
import type { AtmosphereMode, CheatAction, TrainerState, VehicleKind } from '../game/types';

interface TrainerModalProps {
  trainer: TrainerState;
  atmosphere: AtmosphereMode;
  inVehicle: boolean;
  onApplyCheat: (action: CheatAction) => void;
  onSpawnVehicle: (kind: VehicleKind) => void;
  onSetAtmosphere: (mode: AtmosphereMode) => void;
  onSetGameSpeed: (speed: number) => void;
  onClose: () => void;
}

type TrainerTab = 'power' | 'vehicles' | 'world' | 'spawn';

const SPAWN_ORDER: VehicleKind[] = [
  'hypercar',
  'gt',
  'pickup',
  'suv',
  'auto_blue',
  'auto',
  'bike',
  'taxi',
  'police',
  'bus',
  'truck',
];

const ATMO_MODES: AtmosphereMode[] = ['golden', 'sunset', 'night', 'monsoon'];
const SPEED_OPTIONS = [0.5, 1.0, 1.6];

function ActionRow({
  label,
  hint,
  active,
  danger,
  icon: Icon,
  onClick,
}: {
  label: string;
  hint?: string;
  active?: boolean;
  danger?: boolean;
  icon: typeof Zap;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`gta-btn-press flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left transition-colors ${
        active
          ? 'border-[#f59e0b] bg-[#f59e0b]/22 text-[#fff7e6]'
          : danger
            ? 'border-[#ef4444]/45 bg-[#2a1212]/90 text-[#fecaca] hover:border-[#ef4444]'
            : 'border-[#ffe4ba]/16 bg-[#181411]/92 text-[#f5ebd8] hover:border-[#f59e0b]/60'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Icon
          className={`h-4 w-4 shrink-0 ${
            active ? 'text-[#fbbf24]' : danger ? 'text-[#f87171]' : 'text-[#fbbf24]/85'
          }`}
        />
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold leading-tight">{label}</div>
          {hint && <div className="truncate text-[10px] text-[#e8d6b8]/60">{hint}</div>}
        </div>
      </div>
      {typeof active === 'boolean' && (
        <span
          className={`shrink-0 rounded-sm px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
            active ? 'bg-[#f59e0b] text-[#120d0a]' : 'bg-[#2a241f] text-[#e8d6b8]/60'
          }`}
        >
          {active ? 'ON' : 'OFF'}
        </span>
      )}
    </button>
  );
}

export function TrainerModal({
  trainer,
  atmosphere,
  inVehicle,
  onApplyCheat,
  onSpawnVehicle,
  onSetAtmosphere,
  onSetGameSpeed,
  onClose,
}: TrainerModalProps) {
  const [tab, setTab] = useState<TrainerTab>('power');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/62 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="gta-panel flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-[#f59e0b]/45 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ffe4ba]/14 bg-[#120e0b] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-[#fbbf24]" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wider text-[#fff4de] leading-none">
                CHEAT &amp; TRAINER
              </h2>
              <p className="mt-0.5 text-[10px] text-[#e8d6b8]/60">
                Active tools · Used{' '}
                <span className="font-mono-num text-[#fbbf24]">{trainer.cheatsUsed}</span>x
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trainer"
            className="gta-btn-press flex h-8 w-8 items-center justify-center rounded-md border border-[#ffe4ba]/20 bg-[#1e1915] text-[#f7e7c4] hover:border-[#ef4444]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-4 border-b border-[#ffe4ba]/12 bg-[#16120f]">
          {(
            [
              { id: 'power', label: 'Power', icon: Zap },
              { id: 'vehicles', label: 'Vehicles', icon: CarFront },
              { id: 'world', label: 'World', icon: SunMedium },
              { id: 'spawn', label: 'Spawn', icon: Sparkles },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#f59e0b] bg-[#f59e0b]/12 text-[#fbbf24]'
                    : 'border-transparent text-[#e8d6b8]/70 hover:text-[#fff4de]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {tab === 'power' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ActionRow
                icon={Wrench}
                label="Thug Tool Kit"
                hint="Pistol, SMG & Shotgun ammo"
                onClick={() => onApplyCheat('thug_tools')}
              />
              <ActionRow
                icon={Rocket}
                label="Pro Tool Kit"
                hint="Equips AK-47 & Sniper"
                onClick={() => onApplyCheat('pro_tools')}
              />
              <ActionRow
                icon={Flame}
                label="Heavy Arsenal"
                hint="Equips RPG & max Jammers"
                onClick={() => onApplyCheat('nutter_tools')}
              />
              <ActionRow
                icon={HeartPulse}
                label="HP + Armor + ₹250k"
                hint="Full recovery & cash"
                onClick={() => onApplyCheat('health_armor_cash')}
              />
              <ActionRow
                icon={Sparkles}
                label="+₹500,000 Cash"
                hint="Instant bank transfer"
                onClick={() => onApplyCheat('cash_500k')}
              />
              <ActionRow
                icon={Shield}
                label="God Mode"
                hint="Blocks all crash damage"
                active={trainer.godMode}
                onClick={() => onApplyCheat('god_mode')}
              />
              <ActionRow
                icon={Zap}
                label="Infinite Ammo"
                hint="Never run dry on guns"
                active={trainer.infiniteAmmo}
                onClick={() => onApplyCheat('inf_ammo')}
              />
              <ActionRow
                icon={Plane}
                label="Jetpack Flight"
                hint="Hold Jump / Space on foot"
                active={trainer.jetpack}
                onClick={() => onApplyCheat('jetpack')}
              />
              <ActionRow
                icon={Rocket}
                label="Mega Jump"
                hint="Super vertical leap"
                active={trainer.megaJump}
                onClick={() => onApplyCheat('mega_jump')}
              />
              <ActionRow
                icon={Star}
                label="Never Wanted"
                hint="Locks police stars at 0"
                active={trainer.neverWanted}
                onClick={() => onApplyCheat('never_wanted')}
              />
              <ActionRow
                icon={Star}
                label="Wanted +2 Stars"
                hint="Raise police heat"
                onClick={() => onApplyCheat('wanted_up')}
              />
              <ActionRow
                icon={Star}
                label="Clear Wanted"
                hint="Drop all stars now"
                onClick={() => onApplyCheat('wanted_clear')}
              />
              <ActionRow
                icon={Star}
                label="6-Star Lockdown"
                hint="Max pursuit chaos"
                danger
                onClick={() => onApplyCheat('wanted_six')}
              />
            </div>
          )}

          {tab === 'vehicles' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ActionRow
                icon={Flame}
                label="Blow Up All Cars"
                hint="Blasts vehicles within 75m"
                danger
                onClick={() => onApplyCheat('blow_up_all')}
              />
              <ActionRow
                icon={Plane}
                label="Flying Cars"
                hint="Hold Brake/Space or go fast"
                active={trainer.carsFly}
                onClick={() => onApplyCheat('cars_fly')}
              />
              <ActionRow
                icon={Gauge}
                label="Perfect Handling"
                hint="Razor grip & instant turn"
                active={trainer.perfectHandling}
                onClick={() => onApplyCheat('perfect_handling')}
              />
              <ActionRow
                icon={Zap}
                label="Infinite Nitro"
                hint="Unlimited boost power"
                active={trainer.infiniteNitro}
                onClick={() => onApplyCheat('inf_nitro')}
              />
              <ActionRow
                icon={RotateCcw}
                label="Flip Vehicle"
                hint={inVehicle ? 'Right & pop up your ride' : 'Enter a ride first'}
                onClick={() => onApplyCheat('flip_car')}
              />
              <ActionRow
                icon={Palette}
                label="Repaint Vehicle"
                hint={inVehicle ? 'Random metallic finish' : 'Enter a ride first'}
                onClick={() => onApplyCheat('repaint_car')}
              />
            </div>
          )}

          {tab === 'world' && (
            <div className="flex flex-col gap-4">
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#fbbf24]/90">
                  Weather &amp; Clock
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ATMO_MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onSetAtmosphere(m)}
                      className={`gta-btn-press flex items-center justify-center gap-1.5 rounded-md border px-2 py-2.5 text-xs font-semibold ${
                        atmosphere === m
                          ? 'border-[#f59e0b] bg-[#f59e0b]/25 text-[#fff7e6]'
                          : 'border-[#ffe4ba]/18 bg-[#181411] text-[#e8d6b8] hover:border-[#f59e0b]/60'
                      }`}
                    >
                      {m === 'monsoon' ? (
                        <CloudRain className="h-3.5 w-3.5 text-[#38bdf8]" />
                      ) : (
                        <SunMedium className="h-3.5 w-3.5 text-[#fbbf24]" />
                      )}
                      <span>{ATMOSPHERE_PRESETS[m].label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#fbbf24]/90">
                  Game Speed
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onSetGameSpeed(spd)}
                      className={`gta-btn-press rounded-md border py-2.5 font-mono-num text-xs font-bold ${
                        Math.abs(trainer.gameSpeed - spd) < 0.05
                          ? 'border-[#f59e0b] bg-[#f59e0b]/25 text-[#fbbf24]'
                          : 'border-[#ffe4ba]/18 bg-[#181411] text-[#e8d6b8] hover:border-[#f59e0b]/60'
                      }`}
                    >
                      {spd.toFixed(1)}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <ActionRow
                  icon={Flame}
                  label="Riot Mode"
                  hint="Every pedestrian panics"
                  active={trainer.riotMode}
                  onClick={() => onApplyCheat('riot_mode')}
                />
                <ActionRow
                  icon={RefreshCw}
                  label="Reset All Cheats"
                  hint="Restore normal physics"
                  danger
                  onClick={() => onApplyCheat('reset_cheats')}
                />
              </div>
            </div>
          )}

          {tab === 'spawn' && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SPAWN_ORDER.map((kind) => {
                const spec = VEHICLE_SPECS[kind];
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => onSpawnVehicle(kind)}
                    className="gta-btn-press flex flex-col items-start rounded-md border border-[#ffe4ba]/18 bg-[#181411] px-3 py-2.5 text-left hover:border-[#f59e0b]"
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <CarFront className="h-4 w-4 text-[#fbbf24]" />
                      <span className="font-mono-num text-[10px] text-[#e8d6b8]/65">
                        {Math.round(spec.maxSpeed * 3.6)} km/h
                      </span>
                    </div>
                    <div className="mt-1.5 truncate text-xs font-semibold text-[#fff4de]">
                      {spec.name}
                    </div>
                    <div className="text-[10px] capitalize text-[#e8d6b8]/55">
                      {kind.replace('_', ' ')}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
