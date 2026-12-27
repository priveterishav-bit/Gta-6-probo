import { Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ATMOSPHERE_PRESETS } from '../game/constants';
import type { AtmosphereMode } from '../game/types';

interface TitleScreenProps {
  bestCash: number;
  atmosphere: AtmosphereMode;
  onSelectAtmosphere: (mode: AtmosphereMode) => void;
  onStart: () => void;
}

const MODES: AtmosphereMode[] = ['golden', 'sunset', 'night', 'monsoon'];

const TIPS = [
  'Press G to open the Weapon Wheel & Items Quick-Select Ring.',
  'Press P for Duo Profile & Criminal Status, or F for your Vice Phone.',
  'Drive past the city edge — seamless infinite biomes stream ahead.',
  'Hold Shift while driving to ignite nitro flames and radial speed blur.',
  'Press C to toggle over-the-shoulder Aim camera during combat.',
];

export function TitleScreen({
  bestCash,
  atmosphere,
  onSelectAtmosphere,
  onStart,
}: TitleScreenProps) {
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % TIPS.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10">
      {/* Upper-left calm negative-space bespoke Vice City neon SVG title lockup */}
      <div className="max-w-md">
        <div
          className="inline-block"
          style={{
            filter: 'drop-shadow(0 10px 24px rgba(0,0,0,0.72))',
          }}
        >
          <svg
            viewBox="0 0 460 155"
            className="h-auto w-[285px] sm:w-[395px]"
            aria-label="Bharat Vice"
          >
            <defs>
              <linearGradient id="bvNeon" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ff99c8" />
                <stop offset="48%" stopColor="#ff2a85" />
                <stop offset="100%" stopColor="#7b2cbf" />
              </linearGradient>
              <linearGradient id="bvVice" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#a5f3fc" />
              </linearGradient>
            </defs>
            <text
              x="8"
              y="76"
              fill="url(#bvNeon)"
              stroke="#0b0516"
              strokeWidth="12"
              paintOrder="stroke fill"
              fontFamily="Oswald, sans-serif"
              fontSize="82"
              fontWeight="700"
              letterSpacing="2"
            >
              BHARAT
            </text>
            <text
              x="12"
              y="142"
              fill="url(#bvVice)"
              stroke="#0b0516"
              strokeWidth="11"
              paintOrder="stroke fill"
              fontFamily="Oswald, sans-serif"
              fontSize="74"
              fontWeight="700"
              letterSpacing="7"
            >
              VICE
            </text>
            <rect
              x="200"
              y="96"
              width="136"
              height="44"
              rx="10"
              fill="#ff2a85"
              stroke="#0b0516"
              strokeWidth="5"
            />
            <text
              x="268"
              y="128"
              textAnchor="middle"
              fill="#fff7fb"
              fontFamily="Oswald, sans-serif"
              fontSize="26"
              fontWeight="700"
              letterSpacing="2"
            >
              MUMBAI
            </text>
          </svg>
        </div>

        <p className="mt-2 text-sm font-medium text-[#f7ebff] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:text-base">
          Infinite coastal open world · Hypercars, fracture physics &amp; dual protagonists
        </p>

        {/* Primary Play CTA */}
        <div className="pointer-events-auto mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="gta-btn-press inline-flex items-center gap-2.5 rounded-full border-2 border-[#0b0516] bg-gradient-to-r from-[#ff2a85] to-[#b5179e] px-8 py-3 font-display text-xl font-bold tracking-[0.12em] text-white hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            style={{
              boxShadow: '0 6px 0 #0b0516, 0 0 28px rgba(255,42,133,0.45)',
            }}
          >
            <Play className="h-5 w-5 fill-current" />
            <span>PLAY</span>
          </button>

          {bestCash > 0 && (
            <span className="gta-panel rounded-full px-3.5 py-1.5 font-mono-num text-xs font-bold text-[#86efac]">
              Best ₹{bestCash.toLocaleString()}
            </span>
          )}
        </div>

        {/* Live Atmosphere Mood Switcher */}
        <div className="pointer-events-auto mt-5 flex flex-wrap items-center gap-1.5">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onSelectAtmosphere(m)}
              className={`gta-btn-press whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${
                atmosphere === m
                  ? 'vice-pill-active'
                  : 'gta-panel text-[#e8dcf5]/85 hover:border-[#ff2a85]/60'
              }`}
            >
              {ATMOSPHERE_PRESETS[m].label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom rotating Vice City gameplay tip bar */}
      <div className="flex flex-col gap-1.5">
        <div className="gta-panel w-fit rounded-full px-4 py-1.5 text-xs font-medium text-[#ffe3f1]">
          <span className="mr-2 font-bold tracking-wider text-[#ff2a85] uppercase">Tip</span>
          <span>{TIPS[tipIndex]}</span>
        </div>
        <div className="text-[11px] font-medium text-[#e9dbf8]/85 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
          WASD Move · Shift Nitro/Run · E Drive · G Wheel/Items · P Profile · F Phone · N Map · K Cheats · C Aim · Esc Pause
        </div>
      </div>
    </div>
  );
}
