import { Play, RotateCcw } from 'lucide-react';
import { ATMOSPHERE_PRESETS } from '../game/constants';
import type { AtmosphereMode, HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  touchLayout: 'joystick' | 'arrows';
  onResume: () => void;
  onRespawn: () => void;
  onSelectAtmosphere: (mode: AtmosphereMode) => void;
  onToggleTouchControls: () => void;
  onSetTouchLayout: (layout: 'joystick' | 'arrows') => void;
}

const MODES: AtmosphereMode[] = ['golden', 'sunset', 'night', 'monsoon'];

export function PauseModal({
  hud,
  showTouchControls,
  touchLayout,
  onResume,
  onRespawn,
  onSelectAtmosphere,
  onToggleTouchControls,
  onSetTouchLayout,
}: PauseModalProps) {
  const isWasted = hud.phase === 'wasted';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/58 p-4">
      <div className="gta-panel w-full max-w-sm rounded-lg p-6 text-[#f7efe0] shadow-2xl">
        <h2 className="font-display text-3xl font-bold tracking-wider text-[#fbbf24]">
          {isWasted ? 'WASTED' : 'PAUSED'}
        </h2>
        <div className="mt-1 flex items-center gap-2 text-xs text-[#e8d6b8]/80">
          <span className="font-mono-num">Cash ₹{hud.cash.toLocaleString()}</span>
          <span>·</span>
          <span className="font-mono-num">Missions {hud.missionCompleted}</span>
        </div>

        {/* Atmosphere & Color Grading */}
        {!isWasted && (
          <div className="mt-5">
            <div className="mb-2 text-xs font-semibold text-[#e8d6b8]">
              Atmosphere &amp; Color Grading
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectAtmosphere(m)}
                  className={`gta-btn-press rounded-md border px-2.5 py-2 text-xs font-semibold ${
                    hud.atmosphere === m
                      ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-[#fbbf24]'
                      : 'border-[#ffe4ba]/20 bg-[#1e1915] text-[#e8d6b8] hover:border-[#ffe4ba]/45'
                  }`}
                >
                  {ATMOSPHERE_PRESETS[m].label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Mobile Controls Settings */}
        {!isWasted && (
          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold text-[#e8d6b8]">
              Mobile Touch Controls
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTouchControls}
                className={`gta-btn-press flex-1 rounded-md border px-3 py-2 text-xs font-semibold ${
                  showTouchControls
                    ? 'border-[#22c55e] bg-[#22c55e]/20 text-[#86efac]'
                    : 'border-[#ffe4ba]/20 bg-[#1e1915] text-[#e8d6b8]'
                }`}
              >
                {showTouchControls ? 'Touch: On' : 'Touch: Off'}
              </button>
              <button
                type="button"
                onClick={() => onSetTouchLayout(touchLayout === 'joystick' ? 'arrows' : 'joystick')}
                className="gta-btn-press flex-1 rounded-md border border-[#ffe4ba]/20 bg-[#1e1915] px-3 py-2 text-xs font-semibold text-[#e8d6b8] hover:border-[#ffe4ba]/45"
              >
                Steer: {touchLayout === 'joystick' ? 'Joystick' : 'Arrows'}
              </button>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-6 flex gap-2.5">
          {!isWasted ? (
            <button
              type="button"
              onClick={onResume}
              className="gta-btn-press flex flex-1 items-center justify-center gap-2 rounded-md bg-[#f59e0b] px-4 py-2.5 font-display text-base font-bold tracking-wider text-[#120d0a] hover:bg-[#fbbf24]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>RESUME</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onRespawn}
            className="gta-btn-press flex flex-1 items-center justify-center gap-2 rounded-md border border-[#ffe4ba]/30 bg-[#26201b] px-4 py-2.5 font-display text-base font-bold tracking-wider text-[#f7efe0] hover:border-[#f59e0b]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{isWasted ? 'RESPAWN' : 'RESET POS'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
