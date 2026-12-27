import {
  BatteryCharging,
  CarFront,
  CloudSun,
  Crosshair,
  HeartPulse,
  Map,
  Music,
  Phone,
  Shield,
  SlidersHorizontal,
  Target,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ATMOSPHERE_PRESETS, RADIO_LABELS } from '../game/constants';
import type { AtmosphereMode, HudSnapshot, VehicleKind } from '../game/types';

interface PhoneModalProps {
  hud: HudSnapshot;
  onOpenMap: () => void;
  onOpenProfile: () => void;
  onOpenTrainer: () => void;
  onUseTrauma: () => void;
  onCycleRadio: () => void;
  onCycleAtmosphere: (mode: AtmosphereMode) => void;
  onSpawnVehicle: (kind: VehicleKind) => void;
  onSwitchProtagonist: () => void;
  onClose: () => void;
}

const ATMO_ORDER: AtmosphereMode[] = ['golden', 'sunset', 'night', 'monsoon'];

export function PhoneModal({
  hud,
  onOpenMap,
  onOpenProfile,
  onOpenTrainer,
  onUseTrauma,
  onCycleRadio,
  onCycleAtmosphere,
  onSpawnVehicle,
  onSwitchProtagonist,
  onClose,
}: PhoneModalProps) {
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const nextWeather = () => {
    const idx = ATMO_ORDER.indexOf(hud.atmosphere);
    onCycleAtmosphere(ATMO_ORDER[(idx + 1) % ATMO_ORDER.length]);
  };

  const apps = [
    {
      id: 'map',
      label: 'GPS Map',
      color: '#ff2a85',
      icon: Map,
      onClick: () => {
        onClose();
        onOpenMap();
      },
    },
    {
      id: 'missions',
      label: `${hud.missionDistance}m`,
      color: '#fbbf24',
      icon: Target,
      onClick: () => {
        onClose();
        onOpenMap();
      },
    },
    {
      id: 'bank',
      label: 'Heal Kit',
      color: '#4ade80',
      icon: HeartPulse,
      onClick: onUseTrauma,
    },
    {
      id: 'radio',
      label: 'Radio',
      color: '#00f0ff',
      icon: Music,
      onClick: onCycleRadio,
    },
    {
      id: 'profile',
      label: 'Profile',
      color: '#c084fc',
      icon: Shield,
      onClick: () => {
        onClose();
        onOpenProfile();
      },
    },
    {
      id: 'cheats',
      label: 'Trainer',
      color: '#38bdf8',
      icon: SlidersHorizontal,
      onClick: () => {
        onClose();
        onOpenTrainer();
      },
    },
    {
      id: 'weather',
      label: 'Weather',
      color: '#fb923c',
      icon: CloudSun,
      onClick: nextWeather,
    },
    {
      id: 'garage',
      label: 'Hypercar',
      color: '#f472b6',
      icon: CarFront,
      onClick: () => {
        onSpawnVehicle('hypercar');
        onClose();
      },
    },
  ];

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-4 sm:items-end sm:justify-end sm:p-6"
      onClick={onClose}
    >
      {/* Translucent Obsidian-Plum Pill Smartphone */}
      <div
        className="vice-pop-in vice-card flex w-[280px] flex-col rounded-[36px] border-2 border-[#ff2a85]/55 p-3.5 text-white"
        style={{
          boxShadow: '0 22px 48px rgba(0,0,0,0.72), 0 0 28px rgba(255,42,133,0.22)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dynamic Island / Status Bar */}
        <div className="mb-3 flex items-center justify-between px-2 text-[10px] font-bold text-[#e9dbf8]">
          <span className="font-mono-num">{clock}</span>
          <div className="h-3.5 w-14 rounded-full bg-[#06020e] ring-1 ring-white/10" />
          <div className="flex items-center gap-1">
            <Wifi className="h-3 w-3 text-[#00f0ff]" />
            <BatteryCharging className="h-3.5 w-3.5 text-[#4ade80]" />
          </div>
        </div>

        {/* Active Mission & Balance Banner */}
        <div className="mb-3 rounded-2xl border border-white/10 bg-[#1a0933]/85 p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#ff85bb] uppercase">
              <Wallet className="h-3 w-3" />
              <span>Vice Bank</span>
            </div>
            <span className="font-mono-num text-sm font-black text-[#86efac]">
              ₹{hud.cash.toLocaleString()}
            </span>
          </div>
          <div className="mt-2 border-t border-white/10 pt-2">
            <div className="text-[10px] font-semibold text-[#c9b8e0]">{hud.biomeLabel}</div>
            <div className="truncate text-xs font-bold text-white">{hud.missionTitle}</div>
            <div className="mt-0.5 flex items-center justify-between text-[10px] text-[#00f0ff]">
              <span>{RADIO_LABELS[hud.radio]}</span>
              <span>{ATMOSPHERE_PRESETS[hud.atmosphere].label}</span>
            </div>
          </div>
        </div>

        {/* 4x2 App Icon Grid */}
        <div className="grid grid-cols-4 gap-2">
          {apps.map((app) => {
            const Icon = app.icon;
            return (
              <button
                key={app.id}
                type="button"
                onClick={app.onClick}
                className="gta-btn-press flex flex-col items-center gap-1 rounded-2xl bg-white/5 py-2.5 hover:bg-white/12"
              >
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: `${app.color}22`,
                    border: `1px solid ${app.color}66`,
                  }}
                >
                  <Icon className="h-4.5 w-4.5" style={{ color: app.color }} />
                </div>
                <span className="max-w-[54px] truncate text-[9px] font-semibold text-[#efe6fb]">
                  {app.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Quick Contacts Row */}
        <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => {
              onSwitchProtagonist();
              onClose();
            }}
            className="gta-btn-press flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#00f0ff]/45 bg-[#00f0ff]/12 py-2 text-[10px] font-bold text-[#a5f3fc] hover:bg-[#00f0ff]/22"
          >
            <Phone className="h-3 w-3" />
            <span>Call Partner</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onSpawnVehicle('auto');
              onClose();
            }}
            className="gta-btn-press flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#ff2a85]/45 bg-[#ff2a85]/15 py-2 text-[10px] font-bold text-[#ffb4cf] hover:bg-[#ff2a85]/25"
          >
            <Crosshair className="h-3 w-3" />
            <span>Call Auto</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close phone"
            className="gta-btn-press flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:border-[#ff2a85]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Home Indicator Bar */}
        <div className="mx-auto mt-2.5 h-1 w-24 rounded-full bg-white/30" />
      </div>
    </div>
  );
}
