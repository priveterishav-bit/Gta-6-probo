import { useState } from 'react';
import {
  Bike,
  CarFront,
  Coffee,
  Crosshair,
  Eye,
  Flame,
  HeartPulse,
  Radio,
  ShieldAlert,
  Sword,
  Target,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { WEAPON_SPECS } from '../game/constants';
import type { InventoryState, VehicleKind, WeaponId } from '../game/types';

interface WeaponWheelProps {
  inventory: InventoryState;
  health: number;
  eagleEye: boolean;
  infiniteAmmo?: boolean;
  onSelectWeapon: (weapon: WeaponId) => void;
  onUseItem: (kind: 'trauma' | 'chai' | 'jammer') => void;
  onToggleEagleEye: () => void;
  onSpawnVehicle?: (kind: VehicleKind) => void;
  onClose: () => void;
}

const SLOTS: Array<{
  id: WeaponId;
  angleDeg: number;
  icon: typeof Crosshair;
}> = [
  { id: 'pistol', angleDeg: -90, icon: Crosshair },
  { id: 'smg', angleDeg: -50, icon: Zap },
  { id: 'rifle', angleDeg: -10, icon: ShieldAlert },
  { id: 'sniper', angleDeg: 30, icon: Target },
  { id: 'shotgun', angleDeg: 70, icon: ShieldAlert },
  { id: 'rocket', angleDeg: 110, icon: Flame },
  { id: 'jammer', angleDeg: 150, icon: Radio },
  { id: 'bat', angleDeg: 190, icon: Sword },
  { id: 'fists', angleDeg: 230, icon: Crosshair },
];

type RingTile = {
  id: string;
  label: string;
  sub: string;
  angleDeg: number;
  accent: string;
  icon: typeof Crosshair;
  onClick: () => void;
};

export function WeaponWheel({
  inventory,
  health,
  eagleEye,
  infiniteAmmo = false,
  onSelectWeapon,
  onUseItem,
  onToggleEagleEye,
  onSpawnVehicle,
  onClose,
}: WeaponWheelProps) {
  const [tab, setTab] = useState<'weapons' | 'items'>('weapons');
  const active = WEAPON_SPECS[inventory.activeWeapon];
  const isActiveMelee = inventory.activeWeapon === 'fists' || inventory.activeWeapon === 'bat';

  const ringTiles: RingTile[] = [
    {
      id: 'trauma',
      label: 'Trauma Kit',
      sub: `x${inventory.traumaKits}`,
      angleDeg: -90,
      accent: '#4ade80',
      icon: HeartPulse,
      onClick: () => onUseItem('trauma'),
    },
    {
      id: 'chai',
      label: 'Chai Boost',
      sub: `x${inventory.chai}`,
      angleDeg: -45,
      accent: '#fbbf24',
      icon: Coffee,
      onClick: () => onUseItem('chai'),
    },
    {
      id: 'jammer',
      label: 'Jammer',
      sub: `x${inventory.jammers}`,
      angleDeg: 0,
      accent: '#38bdf8',
      icon: Radio,
      onClick: () => onUseItem('jammer'),
    },
    {
      id: 'eagle',
      label: 'Eagle Eye',
      sub: eagleEye ? 'ON' : 'OFF',
      angleDeg: 45,
      accent: '#ff2a85',
      icon: Eye,
      onClick: onToggleEagleEye,
    },
    {
      id: 'hypercar',
      label: 'Hypercar',
      sub: 'CALL',
      angleDeg: 90,
      accent: '#ff5ca8',
      icon: CarFront,
      onClick: () => {
        onSpawnVehicle?.('hypercar');
        onClose();
      },
    },
    {
      id: 'gt',
      label: 'GT Coupe',
      sub: 'CALL',
      angleDeg: 135,
      accent: '#00f0ff',
      icon: CarFront,
      onClick: () => {
        onSpawnVehicle?.('gt');
        onClose();
      },
    },
    {
      id: 'auto',
      label: 'Blue Auto',
      sub: 'CALL',
      angleDeg: 180,
      accent: '#60a5fa',
      icon: Truck,
      onClick: () => {
        onSpawnVehicle?.('auto');
        onClose();
      },
    },
    {
      id: 'bike',
      label: 'Street Bike',
      sub: 'CALL',
      angleDeg: 225,
      accent: '#c084fc',
      icon: Bike,
      onClick: () => {
        onSpawnVehicle?.('bike');
        onClose();
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#06020e]/70 p-4"
      onClick={onClose}
    >
      {/* Low Health Recovery Tip */}
      {health < 45 && (
        <div className="gta-panel pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-center text-xs font-medium text-[#ffb4cf]">
          Low HP · Tap Trauma Kit in Quick Ring to recover
        </div>
      )}

      <div
        className="vice-pop-in relative flex flex-col items-center gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top GTA 6 Pill Toggle: WEAPONS | ITEMS */}
        <div className="gta-panel flex items-center gap-1 rounded-full p-1">
          <button
            type="button"
            onClick={() => setTab('weapons')}
            className={`gta-btn-press rounded-full px-5 py-1.5 font-display text-xs font-bold tracking-[0.16em] uppercase ${
              tab === 'weapons' ? 'vice-pill-active' : 'text-[#d8cce8]/75 hover:text-white'
            }`}
          >
            Weapons
          </button>
          <button
            type="button"
            onClick={() => setTab('items')}
            className={`gta-btn-press rounded-full px-5 py-1.5 font-display text-xs font-bold tracking-[0.16em] uppercase ${
              tab === 'items' ? 'vice-pill-active' : 'text-[#d8cce8]/75 hover:text-white'
            }`}
          >
            Items
          </button>
        </div>

        {tab === 'weapons' ? (
          /* Radial 9-Slot Weapon Wheel (obsidian-plum + glowing hot-pink active rim) */
          <div className="relative h-[308px] w-[308px] sm:h-[352px] sm:w-[352px]">
            <svg
              viewBox="0 0 352 352"
              className="pointer-events-none h-full w-full"
              aria-hidden="true"
            >
              <circle
                cx="176"
                cy="176"
                r="166"
                fill="rgba(11, 5, 22, 0.88)"
                stroke="rgba(255, 42, 133, 0.48)"
                strokeWidth="2.5"
              />
              <circle
                cx="176"
                cy="176"
                r="74"
                fill="rgba(18, 7, 34, 0.94)"
                stroke="rgba(255, 42, 133, 0.72)"
                strokeWidth="2"
              />
              {SLOTS.map((s) => {
                const rad = ((s.angleDeg + 20) * Math.PI) / 180;
                return (
                  <line
                    key={s.id}
                    x1={176 + Math.cos(rad) * 74}
                    y1={176 + Math.sin(rad) * 74}
                    x2={176 + Math.cos(rad) * 166}
                    y2={176 + Math.sin(rad) * 166}
                    stroke="rgba(255, 255, 255, 0.14)"
                    strokeWidth="1.2"
                  />
                );
              })}
            </svg>

            {/* Center Readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="max-w-[126px] font-display text-base font-bold leading-tight tracking-wide text-[#ff5ca8] sm:text-lg vice-glow-text">
                {active.label}
              </div>
              <div className="font-mono-num text-[11px] text-white/90">
                {isActiveMelee
                  ? 'Melee'
                  : infiniteAmmo && inventory.activeWeapon !== 'jammer'
                    ? 'Ammo INF'
                    : `Ammo ${inventory.ammo[inventory.activeWeapon]}`}
              </div>
              <div className="mt-1 text-[10px] font-medium tracking-wider text-[#c9b8e0]/70 uppercase">
                Slow-Mo 0.2x
              </div>
            </div>

            {/* Interactive Weapon Slots */}
            {SLOTS.map((slot) => {
              const rad = (slot.angleDeg * Math.PI) / 180;
              const radiusPct = 35;
              const left = 50 + Math.cos(rad) * radiusPct;
              const top = 50 + Math.sin(rad) * radiusPct;
              const Icon = slot.icon;
              const isActive = inventory.activeWeapon === slot.id;
              const spec = WEAPON_SPECS[slot.id];
              const ammoText =
                slot.id === 'fists' || slot.id === 'bat'
                  ? '∞'
                  : infiniteAmmo && slot.id !== 'jammer'
                    ? 'INF'
                    : String(inventory.ammo[slot.id]);

              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => onSelectWeapon(slot.id)}
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    boxShadow: isActive ? '0 0 18px rgba(255,42,133,0.58)' : undefined,
                  }}
                  className={`gta-btn-press absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 text-[9px] font-semibold sm:h-[64px] sm:w-[64px] sm:text-[10px] ${
                    isActive
                      ? 'border-[#ff2a85] bg-[#ff2a85]/28 text-white'
                      : 'border-white/15 bg-[#160b29]/90 text-[#e8dcf5] hover:border-[#ff2a85]/65'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span className="mt-0.5 max-w-[52px] truncate leading-none">
                    {spec.label.split(' ')[0]}
                  </span>
                  <span className="font-mono-num text-[8px] text-[#ff85bb] sm:text-[9px]">
                    {ammoText}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          /* 8-Tile Rounded-Square Quick-Select Ring (Items + Garage Call) */
          <div className="relative h-[308px] w-[308px] sm:h-[352px] sm:w-[352px]">
            <svg
              viewBox="0 0 352 352"
              className="pointer-events-none h-full w-full"
              aria-hidden="true"
            >
              <circle
                cx="176"
                cy="176"
                r="164"
                fill="rgba(11, 5, 22, 0.72)"
                stroke="rgba(255, 42, 133, 0.35)"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />
              <circle
                cx="176"
                cy="176"
                r="66"
                fill="rgba(18, 7, 34, 0.94)"
                stroke="rgba(0, 240, 255, 0.52)"
                strokeWidth="2"
              />
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="font-display text-sm font-bold tracking-[0.14em] text-[#00f0ff] uppercase">
                Quick Ring
              </div>
              <div className="mt-0.5 text-[10px] font-medium tracking-wider text-[#d8cce8]/75">
                Items &amp; Rides
              </div>
            </div>

            {ringTiles.map((tile) => {
              const rad = (tile.angleDeg * Math.PI) / 180;
              const radiusPct = 36;
              const left = 50 + Math.cos(rad) * radiusPct;
              const top = 50 + Math.sin(rad) * radiusPct;
              const Icon = tile.icon;

              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={tile.onClick}
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    borderColor: `${tile.accent}88`,
                  }}
                  className="gta-btn-press absolute flex h-[62px] w-[62px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-2xl border-2 bg-[#140926]/92 px-1 text-center text-white shadow-lg hover:bg-[#220f3d] sm:h-[72px] sm:w-[72px]"
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: tile.accent }} />
                  <span className="mt-0.5 w-full truncate text-[9px] font-semibold leading-tight sm:text-[10px]">
                    {tile.label}
                  </span>
                  <span
                    className="font-mono-num text-[8px] font-bold sm:text-[9px]"
                    style={{ color: tile.accent }}
                  >
                    {tile.sub}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom Compact Close Bar */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUseItem('trauma')}
            className="gta-panel gta-btn-press flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#86efac] hover:border-[#22c55e]"
          >
            <HeartPulse className="h-3.5 w-3.5" />
            <span>Heal</span>
            <span className="font-mono-num text-white">x{inventory.traumaKits}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wheel"
            className="gta-panel gta-btn-press flex h-8 w-8 items-center justify-center rounded-full text-white hover:border-[#ff2a85]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
