import {
  Activity,
  Award,
  CarFront,
  Compass,
  Crosshair,
  Heart,
  Map,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { ATMOSPHERE_PRESETS, RADIO_LABELS } from '../game/constants';
import type { AtmosphereMode, HudSnapshot, ProtagonistId } from '../game/types';

export type ViceHubTab = 'duo' | 'criminal' | 'settings';

interface ViceHubModalProps {
  hud: HudSnapshot;
  initialTab?: ViceHubTab;
  showTouchControls: boolean;
  onSelectProtagonist: (id: ProtagonistId) => void;
  onSwitchProtagonist: () => void;
  onUseTrauma: () => void;
  onOpenMap: () => void;
  onOpenTrainer: () => void;
  onSelectAtmosphere: (mode: AtmosphereMode) => void;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onClose: () => void;
}

const ATMO_MODES: AtmosphereMode[] = ['golden', 'sunset', 'night', 'monsoon'];

function SegmentedBar({
  label,
  value,
  color = '#ff2a85',
}: {
  label: string;
  value: number;
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const filledSegs = Math.round(clamped / 20);
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider text-[#e9dbf8] uppercase">
        <span>{label}</span>
        <span className="font-mono-num text-[#ff85bb]">{clamped}%</span>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {[0, 1, 2, 3, 4].map((seg) => (
          <div
            key={seg}
            className="h-1.5 overflow-hidden rounded-[2px] bg-white/10"
          >
            <div
              className="h-full transition-[width] duration-200"
              style={{
                width: seg < filledSegs ? '100%' : '0%',
                background:
                  color === '#ff2a85'
                    ? 'linear-gradient(90deg, #ff2a85, #ff5c5c)'
                    : color,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ViceHubModal({
  hud,
  initialTab = 'duo',
  showTouchControls,
  onSelectProtagonist,
  onSwitchProtagonist,
  onUseTrauma,
  onOpenMap,
  onOpenTrainer,
  onSelectAtmosphere,
  onToggleTouchControls,
  onToggleMute,
  onClose,
}: ViceHubModalProps) {
  const [tab, setTab] = useState<ViceHubTab>(initialTab);

  // Derived progression stats from live game state
  const level = Math.max(
    1,
    Math.min(
      99,
      1 +
        hud.missionCompleted * 2 +
        Math.floor(hud.cash / 5000) +
        Math.floor(hud.discoveredCount / 3),
    ),
  );
  const xpPct = ((hud.cash % 5000) / 5000) * 100;
  const synergy = Math.max(
    45,
    Math.min(100, 55 + hud.missionCompleted * 8 + Math.min(20, hud.discoveredCount)),
  );

  const aaravFitness = Math.min(100, 72 + Math.floor(hud.bestSpeedKmh / 10));
  const aaravFocus = Math.max(20, Math.round(hud.slowMoEnergy));
  const aaravHp = hud.protagonist === 'aarav' ? Math.round(hud.health) : 92;

  const meeraFitness = Math.min(100, 68 + hud.discoveredCount * 2);
  const meeraFocus = Math.min(100, 74 + hud.missionCompleted * 4);
  const meeraHp = hud.protagonist === 'meera' ? Math.round(hud.health) : 95;

  const criminalSkills: Array<{ label: string; value: number }> = [
    { label: 'Boxing', value: 48 + hud.missionCompleted * 6 },
    { label: 'Combat', value: 54 + hud.missionCompleted * 7 },
    { label: 'Shooting', value: 60 + hud.missionCompleted * 6 + (hud.trainer.infiniteAmmo ? 18 : 0) },
    { label: 'Strength', value: 52 + Math.min(40, hud.missionCompleted * 5) },
    { label: 'Stamina', value: Math.max(40, Math.round(hud.slowMoEnergy)) },
    { label: 'Driving', value: Math.min(100, 64 + Math.floor(hud.bestSpeedKmh / 5)) },
    { label: 'Flying', value: hud.trainer.carsFly || hud.trainer.jetpack ? 94 : 38 + hud.discoveredCount },
    { label: 'Accuracy', value: 58 + hud.missionCompleted * 5 },
    { label: 'Stealth', value: hud.trainer.neverWanted ? 98 : Math.max(30, 72 - hud.wanted * 8) },
    { label: 'Lung Capacity', value: 62 + hud.discoveredCount * 2 },
  ];

  const heroMeta: Record<ProtagonistId, { name: string; role: string; tag: string; accent: string }> = {
    aarav: { name: 'Aarav', role: 'Street Driver', tag: 'UPPER CRIMINAL', accent: '#ff2a85' },
    meera: { name: 'Meera', role: 'Cyber Hacker', tag: 'HIGH SYNDICATE', accent: '#00f0ff' },
    cyber: { name: 'Cyber', role: 'Apex Ghost', tag: 'BLACK OPS', accent: '#c084fc' },
  };
  const currentHero = heroMeta[hud.protagonist];

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-between bg-[#06020e]/86 p-3 sm:p-5"
      onClick={onClose}
    >
      {/* Top Floating GTA 6 Pill Navigation Bar */}
      <div
        className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top-left circular neon BV badge */}
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#ff2a85] bg-[#16082b] font-display text-sm font-black tracking-wider text-white"
          style={{ boxShadow: '0 0 16px rgba(255,42,133,0.48)' }}
        >
          BV
        </div>

        {/* Center pill tabs */}
        <div className="gta-panel flex items-center gap-1 overflow-x-auto rounded-full p-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMap();
            }}
            className="gta-btn-press flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 font-display text-[11px] font-bold tracking-[0.14em] text-[#dfd1f0] uppercase hover:text-white"
          >
            <Map className="h-3.5 w-3.5" />
            <span>Map</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('duo')}
            className={`gta-btn-press flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 font-display text-[11px] font-bold tracking-[0.14em] uppercase ${
              tab === 'duo' ? 'vice-pill-active' : 'text-[#dfd1f0] hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Duo Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('criminal')}
            className={`gta-btn-press flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 font-display text-[11px] font-bold tracking-[0.14em] uppercase ${
              tab === 'criminal' ? 'vice-pill-active' : 'text-[#dfd1f0] hover:text-white'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Criminal Status</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTrainer();
            }}
            className="gta-btn-press flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 font-display text-[11px] font-bold tracking-[0.14em] text-[#dfd1f0] uppercase hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Cheats</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`gta-btn-press flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 font-display text-[11px] font-bold tracking-[0.14em] uppercase ${
              tab === 'settings' ? 'vice-pill-active' : 'text-[#dfd1f0] hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Settings</span>
          </button>
        </div>

        {/* Top-right Level / Close */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="gta-panel hidden items-center gap-2 rounded-full px-3 py-1 sm:flex">
            <span className="font-mono-num text-xs font-bold text-[#ff85bb]">LVL {level}</span>
            <span className="h-3 w-px bg-white/15" />
            <span className="font-mono-num text-xs font-bold text-[#86efac]">
              ₹{hud.cash.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Vice Hub"
            className="gta-panel gta-btn-press flex h-9 w-9 items-center justify-center rounded-full text-white hover:border-[#ff2a85]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Content Body */}
      <div
        className="vice-pop-in mx-auto flex w-full max-w-5xl flex-1 items-center justify-center overflow-y-auto py-3"
        onClick={(e) => e.stopPropagation()}
      >
        {tab === 'duo' && (
          <div className="flex w-full flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_200px_1fr]">
              {/* MEERA Card */}
              <div
                className={`vice-card flex flex-col gap-3 rounded-2xl p-4 ${
                  hud.protagonist === 'meera' ? 'ring-2 ring-[#00f0ff]' : ''
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-display text-lg font-bold tracking-wider text-white uppercase">
                      Meera
                    </div>
                    <div className="text-[10px] font-bold tracking-[0.16em] text-[#00f0ff] uppercase">
                      High Syndicate · Hacker
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProtagonist('meera')}
                    className={`gta-btn-press rounded-full px-3 py-1 text-[10px] font-bold tracking-wider uppercase ${
                      hud.protagonist === 'meera'
                        ? 'bg-[#00f0ff] text-[#0b0516]'
                        : 'border border-[#00f0ff]/45 text-[#80f8ff] hover:bg-[#00f0ff]/15'
                    }`}
                  >
                    {hud.protagonist === 'meera' ? 'Active' : 'Select'}
                  </button>
                </div>

                <SegmentedBar label="Fitness Status" value={meeraFitness} color="#00f0ff" />
                <SegmentedBar label="Focus Ability" value={meeraFocus} color="#a855f7" />
                <SegmentedBar label="Health" value={meeraHp} color="#4ade80" />

                <div className="mt-1 grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2.5 text-center text-[10px]">
                  <div>
                    <div className="text-[#c5b3db]">Tech</div>
                    <div className="font-mono-num font-bold text-white">92%</div>
                  </div>
                  <div>
                    <div className="text-[#c5b3db]">Stealth</div>
                    <div className="font-mono-num font-bold text-white">81%</div>
                  </div>
                  <div>
                    <div className="text-[#c5b3db]">Tactics</div>
                    <div className="font-mono-num font-bold text-white">76%</div>
                  </div>
                </div>
              </div>

              {/* Center Showcase / Quick Swap */}
              <div className="vice-card flex flex-col items-center justify-center gap-3 rounded-2xl p-4 text-center">
                <div
                  className="flex h-20 w-20 items-center justify-center rounded-full border-2 bg-[#1a0a32]"
                  style={{
                    borderColor: currentHero.accent,
                    boxShadow: `0 0 24px ${currentHero.accent}55`,
                  }}
                >
                  <User className="h-9 w-9" style={{ color: currentHero.accent }} />
                </div>
                <div>
                  <div className="font-display text-xl font-bold tracking-wider text-white uppercase">
                    {currentHero.name}
                  </div>
                  <div
                    className="text-[10px] font-bold tracking-[0.16em] uppercase"
                    style={{ color: currentHero.accent }}
                  >
                    {currentHero.role}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSwitchProtagonist}
                  className="gta-btn-press w-full rounded-full border border-[#ff2a85]/60 bg-[#ff2a85]/20 px-3 py-1.5 font-display text-xs font-bold tracking-[0.14em] text-white uppercase hover:bg-[#ff2a85]/35"
                >
                  Swap Protagonist
                </button>
                <button
                  type="button"
                  onClick={() => onSelectProtagonist('cyber')}
                  className="gta-btn-press text-[10px] font-semibold tracking-wider text-[#d8b4fe] underline decoration-[#c084fc]/40 underline-offset-2 hover:text-white"
                >
                  {hud.protagonist === 'cyber' ? 'Cyber Mode Active' : 'Switch to Cyber'}
                </button>
              </div>

              {/* AARAV Card */}
              <div
                className={`vice-card flex flex-col gap-3 rounded-2xl p-4 ${
                  hud.protagonist === 'aarav' ? 'ring-2 ring-[#ff2a85]' : ''
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-display text-lg font-bold tracking-wider text-white uppercase">
                      Aarav
                    </div>
                    <div className="text-[10px] font-bold tracking-[0.16em] text-[#ff5ca8] uppercase">
                      Upper Criminal · Driver
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProtagonist('aarav')}
                    className={`gta-btn-press rounded-full px-3 py-1 text-[10px] font-bold tracking-wider uppercase ${
                      hud.protagonist === 'aarav'
                        ? 'bg-[#ff2a85] text-white'
                        : 'border border-[#ff2a85]/50 text-[#ff85bb] hover:bg-[#ff2a85]/20'
                    }`}
                  >
                    {hud.protagonist === 'aarav' ? 'Active' : 'Select'}
                  </button>
                </div>

                <SegmentedBar label="Fitness Status" value={aaravFitness} />
                <SegmentedBar label="Focus Ability" value={aaravFocus} color="#a855f7" />
                <SegmentedBar label="Health" value={aaravHp} color="#4ade80" />

                <div className="mt-1 grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2.5 text-center text-[10px]">
                  <div>
                    <div className="text-[#c5b3db]">Drive</div>
                    <div className="font-mono-num font-bold text-white">94%</div>
                  </div>
                  <div>
                    <div className="text-[#c5b3db]">Combat</div>
                    <div className="font-mono-num font-bold text-white">78%</div>
                  </div>
                  <div>
                    <div className="text-[#c5b3db]">Respect</div>
                    <div className="font-mono-num font-bold text-white">{Math.min(100, 60 + hud.missionCompleted * 6)}%</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom PARTNERSHIP SYNERGY Pill */}
            <div className="vice-card mx-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-3 rounded-full px-5 py-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#ff2a85]/20"
                  style={{ boxShadow: '0 0 18px rgba(255,42,133,0.45)' }}
                >
                  <Heart className="h-5 w-5 fill-[#ff2a85] text-[#ff2a85]" />
                </div>
                <div>
                  <div className="text-[10px] font-bold tracking-[0.18em] text-[#ff85bb] uppercase">
                    Partnership Synergy
                  </div>
                  <div className="font-display text-sm font-bold tracking-wider text-white uppercase">
                    Meera &amp; Aarav · <span className="font-mono-num text-[#ff5ca8]">{synergy}%</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onUseTrauma}
                className="gta-btn-press flex items-center gap-1.5 rounded-full border border-[#4ade80]/55 bg-[#22c55e]/20 px-4 py-1.5 text-xs font-bold text-[#86efac] hover:bg-[#22c55e]/30"
              >
                <Activity className="h-3.5 w-3.5" />
                <span>Sync &amp; Heal (x{hud.inventory.traumaKits})</span>
              </button>
            </div>
          </div>
        )}

        {tab === 'criminal' && (
          <div className="grid w-full grid-cols-1 gap-3 md:grid-cols-[240px_1fr_1.15fr]">
            {/* Left Reputation & Stats */}
            <div className="vice-card flex flex-col gap-3 rounded-2xl p-4">
              <div className="flex items-center gap-2 font-display text-sm font-bold tracking-[0.14em] text-[#ff5ca8] uppercase">
                <Award className="h-4 w-4" />
                <span>Syndicate Record</span>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-[#c5b3db]">Bankroll</span>
                  <span className="font-mono-num font-bold text-[#86efac]">
                    ₹{hud.cash.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-[#c5b3db]">Wanted</span>
                  <span className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < hud.wanted
                            ? 'fill-[#ff2a85] text-[#ff2a85]'
                            : 'text-white/20'
                        }`}
                      />
                    ))}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-[#c5b3db]">Missions</span>
                  <span className="font-mono-num font-bold text-white">{hud.missionCompleted}</span>
                </div>
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-[#c5b3db]">Sectors Found</span>
                  <span className="font-mono-num font-bold text-[#00f0ff]">{hud.discoveredCount}</span>
                </div>
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-[#c5b3db]">Top Speed</span>
                  <span className="font-mono-num font-bold text-[#ff85bb]">
                    {hud.bestSpeedKmh} km/h
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#c5b3db]">District</span>
                  <span className="max-w-[120px] truncate text-right font-semibold text-white">
                    {hud.biomeLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Center Rim-Lit Character Preview Card */}
            <div className="vice-card flex flex-col items-center justify-between gap-4 rounded-2xl p-5 text-center">
              <div className="w-full text-left text-[10px] font-bold tracking-[0.18em] text-[#ff85bb] uppercase">
                Active Operator
              </div>
              <div
                className="relative flex h-36 w-36 items-center justify-center rounded-3xl border-2 bg-gradient-to-b from-[#251042] to-[#0d0618]"
                style={{
                  borderColor: currentHero.accent,
                  boxShadow: `0 0 36px ${currentHero.accent}44, inset 0 0 26px ${currentHero.accent}22`,
                }}
              >
                <User className="h-16 w-16" style={{ color: currentHero.accent }} />
                <span className="absolute bottom-2 rounded-full border border-white/20 bg-[#0b0516]/90 px-2.5 py-0.5 font-mono-num text-[9px] font-bold tracking-wider text-white uppercase">
                  {currentHero.tag}
                </span>
              </div>
              <div className="flex w-full flex-col gap-2">
                <div className="font-display text-2xl font-bold tracking-wider text-white uppercase">
                  {currentHero.name}
                </div>
                <div className="flex items-center justify-center gap-3 text-[11px] text-[#d9c8ed]">
                  <span className="flex items-center gap-1">
                    <Crosshair className="h-3.5 w-3.5 text-[#ff2a85]" />
                    {hud.inventory.activeWeapon.toUpperCase()}
                  </span>
                  <span className="flex items-center gap-1">
                    <CarFront className="h-3.5 w-3.5 text-[#00f0ff]" />
                    {hud.inVehicle ? hud.vehicleName : 'On Foot'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onSwitchProtagonist}
                  className="gta-btn-press mt-1 rounded-full border border-[#ff2a85] bg-[#ff2a85]/20 py-1.5 font-display text-xs font-bold tracking-[0.16em] text-white uppercase hover:bg-[#ff2a85]/35"
                >
                  Switch Operator
                </button>
              </div>
            </div>

            {/* Right LEVEL + 10 Pink-Red Segmented Skill Bars */}
            <div className="vice-card flex flex-col gap-2.5 rounded-2xl p-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#ff2a85] bg-[#1a0830] font-mono-num text-lg font-black text-white"
                    style={{ boxShadow: '0 0 14px rgba(255,42,133,0.45)' }}
                  >
                    {level}
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold tracking-[0.14em] text-white uppercase">
                      Level {level}
                    </div>
                    <div className="text-[10px] font-semibold text-[#ff85bb]">
                      Kingpin Progression
                    </div>
                  </div>
                </div>
                <div className="w-24">
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-[#ff2a85] to-[#00f0ff]"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                  <div className="mt-0.5 text-right font-mono-num text-[9px] text-[#c9b8e0]">
                    {Math.round(xpPct)}% XP
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {criminalSkills.map((sk) => (
                  <SegmentedBar key={sk.label} label={sk.label} value={sk.value} />
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div className="vice-card w-full max-w-2xl rounded-2xl p-5">
            <div className="flex items-center gap-2 font-display text-base font-bold tracking-[0.14em] text-[#ff5ca8] uppercase">
              <Compass className="h-4 w-4" />
              <span>Atmosphere &amp; Controls</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ATMO_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectAtmosphere(m)}
                  className={`gta-btn-press rounded-xl border px-3 py-2.5 text-xs font-bold ${
                    hud.atmosphere === m
                      ? 'vice-pill-active'
                      : 'border-white/15 bg-white/5 text-[#e8dcf5] hover:border-[#ff2a85]/60'
                  }`}
                >
                  {ATMOSPHERE_PRESETS[m].label}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={onToggleTouchControls}
                className="gta-btn-press rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:border-[#ff2a85]"
              >
                Mobile Controls: {showTouchControls ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="gta-btn-press rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:border-[#ff2a85]"
              >
                Audio: {hud.muted ? 'MUTED' : 'ON'}
              </button>
              <div className="flex items-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs text-[#d8cce8]">
                Radio: <span className="ml-1 font-bold text-[#00f0ff]">{RADIO_LABELS[hud.radio]}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Key Legend */}
      <div className="mx-auto text-center text-[11px] font-medium text-[#d8cce8]/80">
        P Profile Hub · F Phone · G Weapon/Quick Ring · N World Map · K Cheats · Esc Close
      </div>
    </div>
  );
}
