import { CarFront, Crosshair, Flame, Gauge, Volume2, ArrowUp, ChevronLeft, ChevronRight, Timer } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import type { ControlInput } from '../game/types';

interface MobileControlsProps {
  inVehicle: boolean;
  nearVehicleName: string | null;
  slowMo: boolean;
  crouching: boolean;
  layout: 'joystick' | 'arrows';
  jetpack?: boolean;
  carsFly?: boolean;
  onInput: (partial: Partial<ControlInput>) => void;
  onEnterExit: () => void;
  onJump: () => void;
  onDodge: () => void;
  onCrouch: () => void;
  onSlowMo: () => void;
  onOpenWheel: () => void;
}

export function MobileControls({
  inVehicle,
  nearVehicleName,
  slowMo,
  crouching,
  layout,
  jetpack = false,
  carsFly = false,
  onInput,
  onEnterExit,
  onJump,
  onDodge,
  onCrouch,
  onSlowMo,
  onOpenWheel,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [activeBtns, setActiveBtns] = useState<Record<string, boolean>>({});

  const setBtn = useCallback(
    (key: string, down: boolean, partial: Partial<ControlInput>) => {
      setActiveBtns((prev) => ({ ...prev, [key]: down }));
      onInput(partial);
    },
    [onInput],
  );

  const updateStick = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      setKnob({ x: dx, y: dy });
      if (inVehicle) {
        onInput({ moveX: dx / maxR });
      } else {
        onInput({ moveX: dx / maxR, moveY: -dy / maxR });
      }
    },
    [onInput, inVehicle],
  );

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    if (inVehicle) {
      onInput({ moveX: 0 });
    } else {
      onInput({ moveX: 0, moveY: 0 });
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-5 sm:px-6 sm:pb-6">
      {/* LEFT THUMB: Virtual Analog Joystick or Left/Right Arrows */}
      <div className="pointer-events-auto touch-control flex items-end gap-3">
        {layout === 'arrows' && inVehicle ? (
          <div className="flex gap-2.5">
            <button
              type="button"
              aria-label="Steer left"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBtn('left', true, { moveX: -1 });
              }}
              onPointerUp={() => setBtn('left', false, { moveX: activeBtns.right ? 1 : 0 })}
              onPointerCancel={() => setBtn('left', false, { moveX: 0 })}
              className={`gta-btn-press flex h-16 w-16 items-center justify-center rounded-full border-2 ${
                activeBtns.left
                  ? 'border-[#f59e0b] bg-[#f59e0b]/40 text-white'
                  : 'border-[#ffe4ba]/35 bg-[#120f0c]/72 text-[#f7e7c4]'
              }`}
            >
              <ChevronLeft className="h-8 w-8" />
            </button>
            <button
              type="button"
              aria-label="Steer right"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBtn('right', true, { moveX: 1 });
              }}
              onPointerUp={() => setBtn('right', false, { moveX: activeBtns.left ? -1 : 0 })}
              onPointerCancel={() => setBtn('right', false, { moveX: 0 })}
              className={`gta-btn-press flex h-16 w-16 items-center justify-center rounded-full border-2 ${
                activeBtns.right
                  ? 'border-[#f59e0b] bg-[#f59e0b]/40 text-white'
                  : 'border-[#ffe4ba]/35 bg-[#120f0c]/72 text-[#f7e7c4]'
              }`}
            >
              <ChevronRight className="h-8 w-8" />
            </button>
          </div>
        ) : (
          <div
            ref={padRef}
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-[#ffe4ba]/32 bg-[#120f0c]/62 sm:h-32 sm:w-32"
          >
            <div className="pointer-events-none absolute inset-4 rounded-full border border-[#ffe4ba]/16" />
            <div
              className="pointer-events-none h-12 w-12 rounded-full border-2 border-[#f59e0b] bg-[#f59e0b]/55 shadow-md"
              style={{
                transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
              }}
            />
          </div>
        )}
      </div>

      {/* RIGHT THUMB: Vehicle/Foot GTA Action Cluster */}
      <div className="pointer-events-auto touch-control flex flex-col items-end gap-2.5">
        {/* Top utility row: Enter/Exit + Slow-Mo + Horn */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onOpenWheel();
            }}
            aria-label="Weapon wheel"
            className="gta-btn-press flex h-11 w-11 items-center justify-center rounded-full border border-[#ffe4ba]/35 bg-[#120f0c]/75 text-[#fbbf24]"
          >
            <Crosshair className="h-4 w-4" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSlowMo();
            }}
            aria-label="Slow motion"
            className={`gta-btn-press flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold ${
              slowMo
                ? 'border-[#f59e0b] bg-[#f59e0b] text-[#12100e]'
                : 'border-[#ffe4ba]/32 bg-[#120f0c]/75 text-[#f7e7c4]'
            }`}
          >
            <Timer className="h-4 w-4" />
            <span>Slow</span>
          </button>

          {inVehicle && (
            <button
              type="button"
              aria-label="Horn"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBtn('horn', true, { horn: true });
              }}
              onPointerUp={() => setBtn('horn', false, { horn: false })}
              onPointerCancel={() => setBtn('horn', false, { horn: false })}
              className={`gta-btn-press flex h-11 w-11 items-center justify-center rounded-full border ${
                activeBtns.horn
                  ? 'border-[#f59e0b] bg-[#f59e0b]/45 text-white'
                  : 'border-[#ffe4ba]/32 bg-[#120f0c]/75 text-[#f7e7c4]'
              }`}
            >
              <Volume2 className="h-4 w-4" />
            </button>
          )}

          {(inVehicle || nearVehicleName) && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onEnterExit();
              }}
              aria-label={inVehicle ? 'Exit vehicle' : 'Enter vehicle'}
              className="gta-btn-press flex h-11 items-center gap-1.5 rounded-full border-2 border-[#f59e0b] bg-[#f59e0b]/88 px-3.5 text-xs font-bold text-[#12100e] shadow-md"
            >
              <CarFront className="h-4 w-4" />
              <span>{inVehicle ? 'Exit' : 'Drive'}</span>
            </button>
          )}
        </div>

        {/* Bottom primary drive / foot row */}
        {inVehicle ? (
          <div className="flex items-end gap-2.5">
            <button
              type="button"
              aria-label="Nitro boost"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBtn('nitro', true, { sprint: true, moveY: 1 });
              }}
              onPointerUp={() =>
                setBtn('nitro', false, {
                  sprint: false,
                  moveY: activeBtns.gas ? 1 : activeBtns.rev ? -1 : 0,
                })
              }
              onPointerCancel={() => setBtn('nitro', false, { sprint: false })}
              className={`gta-btn-press flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                activeBtns.nitro
                  ? 'border-[#fb923c] bg-[#ea580c] text-white'
                  : 'border-[#f59e0b]/60 bg-[#120f0c]/75 text-[#fbbf24]'
              }`}
            >
              <Flame className="h-5 w-5" />
              <span>NOS</span>
            </button>

            <button
              type="button"
              aria-label="Reverse gear"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBtn('rev', true, { moveY: -1 });
              }}
              onPointerUp={() => setBtn('rev', false, { moveY: activeBtns.gas ? 1 : 0 })}
              onPointerCancel={() => setBtn('rev', false, { moveY: 0 })}
              className={`gta-btn-press flex h-14 w-12 flex-col items-center justify-center rounded-xl border-2 text-[10px] font-bold ${
                activeBtns.rev
                  ? 'border-[#f59e0b] bg-[#d97706] text-white'
                  : 'border-[#ffe4ba]/45 bg-[#120f0c]/75 text-[#f7e7c4]'
              }`}
            >
              <span>REV</span>
            </button>

            <button
              type="button"
              aria-label={carsFly ? 'Lift flying vehicle' : 'Brake or drift'}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBtn('brake', true, { brake: true });
              }}
              onPointerUp={() => setBtn('brake', false, { brake: false })}
              onPointerCancel={() => setBtn('brake', false, { brake: false })}
              className={`gta-btn-press flex h-14 w-12 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                activeBtns.brake
                  ? carsFly
                    ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                    : 'border-[#ef4444] bg-[#dc2626] text-white'
                  : carsFly
                    ? 'border-[#38bdf8]/70 bg-[#120f0c]/75 text-[#7dd3fc]'
                    : 'border-[#ef4444]/55 bg-[#120f0c]/75 text-[#fca5a5]'
              }`}
            >
              <span className="font-display text-[11px] tracking-wide">{carsFly ? 'FLY' : 'STOP'}</span>
            </button>

            <button
              type="button"
              aria-label="Gas throttle"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBtn('gas', true, { moveY: 1 });
              }}
              onPointerUp={() => setBtn('gas', false, { moveY: activeBtns.rev ? -1 : 0 })}
              onPointerCancel={() => setBtn('gas', false, { moveY: 0 })}
              className={`gta-btn-press flex h-20 w-16 flex-col items-center justify-center rounded-2xl border-2 text-xs font-bold ${
                activeBtns.gas
                  ? 'border-[#4ade80] bg-[#16a34a] text-white'
                  : 'border-[#22c55e]/60 bg-[#120f0c]/80 text-[#86efac]'
              }`}
            >
              <Gauge className="h-6 w-6" />
              <span>GAS</span>
            </button>
          </div>
        ) : (
          <div className="flex items-end gap-2">
            <button
              type="button"
              aria-label="Crouch"
              onPointerDown={(e) => {
                e.stopPropagation();
                onCrouch();
              }}
              className={`gta-btn-press flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 text-[9px] font-bold ${
                crouching
                  ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                  : 'border-[#ffe4ba]/35 bg-[#120f0c]/75 text-[#f7e7c4]'
              }`}
            >
              <span>LOW</span>
            </button>
            <button
              type="button"
              aria-label="Dodge roll"
              onPointerDown={(e) => {
                e.stopPropagation();
                onDodge();
              }}
              className="gta-btn-press flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-[#f59e0b]/65 bg-[#120f0c]/78 text-[9px] font-bold text-[#fbbf24]"
            >
              <span>ROLL</span>
            </button>
            <button
              type="button"
              aria-label="Fire weapon"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBtn('fire', true, { fire: true });
              }}
              onPointerUp={() => setBtn('fire', false, { fire: false })}
              onPointerCancel={() => setBtn('fire', false, { fire: false })}
              className={`gta-btn-press flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                activeBtns.fire
                  ? 'border-[#ef4444] bg-[#dc2626] text-white'
                  : 'border-[#f59e0b]/75 bg-[#120f0c]/80 text-[#fbbf24]'
              }`}
            >
              <Crosshair className="h-6 w-6" />
              <span>FIRE</span>
            </button>
            <button
              type="button"
              aria-label="Sprint"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setBtn('sprint', true, { sprint: true });
              }}
              onPointerUp={() => setBtn('sprint', false, { sprint: false })}
              onPointerCancel={() => setBtn('sprint', false, { sprint: false })}
              className={`gta-btn-press flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                activeBtns.sprint
                  ? 'border-[#f59e0b] bg-[#f59e0b] text-[#12100e]'
                  : 'border-[#ffe4ba]/35 bg-[#120f0c]/75 text-[#f7e7c4]'
              }`}
            >
              <Flame className="h-5 w-5" />
              <span>RUN</span>
            </button>
            <button
              type="button"
              aria-label={jetpack ? 'Jetpack boost' : 'Jump'}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                onJump();
                setBtn('jump', true, { jumpPressed: true });
              }}
              onPointerUp={() => setBtn('jump', false, { jumpPressed: false })}
              onPointerCancel={() => setBtn('jump', false, { jumpPressed: false })}
              className={`gta-btn-press flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                activeBtns.jump && jetpack
                  ? 'border-[#38bdf8] bg-[#0284c7] text-white'
                  : jetpack
                    ? 'border-[#38bdf8]/75 bg-[#120f0c]/80 text-[#7dd3fc]'
                    : 'border-[#ffe4ba]/45 bg-[#120f0c]/80 text-[#f7e7c4]'
              }`}
            >
              <ArrowUp className="h-6 w-6" />
              <span>{jetpack ? 'JET' : 'JUMP'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
