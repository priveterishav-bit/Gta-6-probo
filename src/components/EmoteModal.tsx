import { Smile, X } from 'lucide-react';
import type { EmoteId } from '../game/types';

interface EmoteModalProps {
  activeEmote: EmoteId | null;
  onSelectEmote: (emote: EmoteId | null) => void;
  onClose: () => void;
}

const EMOTES: Array<{ id: EmoteId; label: string; group: string; accent: string }> = [
  { id: 'bhangra', label: 'Bhangra', group: 'Dance', accent: '#ff2a85' },
  { id: 'hiphop', label: 'Hip-Hop', group: 'Dance', accent: '#ff5ca8' },
  { id: 'club', label: 'Club Vibe', group: 'Dance', accent: '#c084fc' },
  { id: 'namaste', label: 'Namaste', group: 'Greet', accent: '#fbbf24' },
  { id: 'salute', label: 'Salute', group: 'Greet', accent: '#38bdf8' },
  { id: 'wave', label: 'Wave', group: 'Greet', accent: '#4ade80' },
  { id: 'taunt', label: 'Taunt', group: 'Style', accent: '#f97316' },
  { id: 'laugh', label: 'Laugh', group: 'Mood', accent: '#fde047' },
  { id: 'angry', label: 'Angry', group: 'Mood', accent: '#ef4444' },
  { id: 'sit', label: 'Sit Down', group: 'Pose', accent: '#a78bfa' },
  { id: 'smoke', label: 'Smoke', group: 'Idle', accent: '#94a3b8' },
  { id: 'drink', label: 'Chai Sip', group: 'Idle', accent: '#fb923c' },
  { id: 'phone', label: 'On Phone', group: 'Idle', accent: '#00f0ff' },
  { id: 'flex', label: 'Flex', group: 'Style', accent: '#ff2a85' },
  { id: 'point', label: 'Point', group: 'Action', accent: '#22d3ee' },
  { id: 'clap', label: 'Clap', group: 'Mood', accent: '#facc15' },
  { id: 'facepalm', label: 'Facepalm', group: 'Mood', accent: '#f472b6' },
  { id: 'cheer', label: 'Cheer', group: 'Dance', accent: '#4ade80' },
  { id: 'lean', label: 'Street Lean', group: 'Pose', accent: '#818cf8' },
  { id: 'photo', label: 'Photo Pose', group: 'Pose', accent: '#00f0ff' },
];

export function EmoteModal({
  activeEmote,
  onSelectEmote,
  onClose,
}: EmoteModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#06020e]/70 p-4"
      onClick={onClose}
    >
      <div
        className="vice-pop-in vice-card flex w-full max-w-xl flex-col gap-4 rounded-3xl p-5 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#ff2a85]/60 bg-[#ff2a85]/20">
              <Smile className="h-5 w-5 text-[#ff5ca8]" />
            </div>
            <div>
              <div className="font-display text-lg font-bold tracking-[0.14em] uppercase">
                Character Emotes
              </div>
              <div className="text-[10px] font-semibold tracking-wider text-[#ff85bb] uppercase">
                20 Selectable Animations · Move to cancel
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close emotes menu"
            className="gta-panel gta-btn-press flex h-9 w-9 items-center justify-center rounded-full text-white hover:border-[#ff2a85]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid max-h-[60vh] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
          {EMOTES.map((em) => {
            const isActive = activeEmote === em.id;
            return (
              <button
                key={em.id}
                type="button"
                onClick={() => {
                  onSelectEmote(isActive ? null : em.id);
                  onClose();
                }}
                style={{
                  borderColor: isActive ? '#ff2a85' : `${em.accent}44`,
                  boxShadow: isActive ? '0 0 14px rgba(255,42,133,0.45)' : undefined,
                }}
                className={`gta-btn-press flex flex-col items-start rounded-2xl border px-3 py-2.5 text-left ${
                  isActive
                    ? 'bg-[#ff2a85]/25 text-white'
                    : 'bg-[#17092d]/85 text-[#f2e8ff] hover:bg-[#240e44]'
                }`}
              >
                <span
                  className="text-[9px] font-bold tracking-[0.14em] uppercase"
                  style={{ color: em.accent }}
                >
                  {em.group}
                </span>
                <span className="mt-0.5 text-xs font-bold leading-tight">{em.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => {
              onSelectEmote(null);
              onClose();
            }}
            className="gta-panel gta-btn-press rounded-full px-4 py-1.5 text-xs font-semibold text-[#e9dbf8] hover:border-[#ff2a85]"
          >
            Stop Emote
          </button>
          <span className="text-[11px] text-[#c9b8e0]">Press B anytime for Emotes</span>
        </div>
      </div>
    </div>
  );
}
