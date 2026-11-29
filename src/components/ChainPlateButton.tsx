import { useRef, useState } from 'react';
import { necroticAudio } from '../audio/necroticAudio';
import { NecroticEdgeSparks } from './NecroticEdgeSparks';
import { useNecroticTooltip } from './NecroticTooltip';

interface ChainPlateButtonProps {
  label: string;
  hotkey: string;
  hotkeyMode: 'prefix' | 'parentheses';
  onClick: () => void;
  tooltip?: string;
  disabled?: boolean;
  active?: boolean;
  variant?: 'primary' | 'secondary';
}

export function ChainPlateButton({
  label,
  hotkey,
  hotkeyMode,
  onClick,
  tooltip,
  disabled = false,
  active = false,
  variant = 'primary',
}: ChainPlateButtonProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const tooltipCtx = useNecroticTooltip();

  const triggerShowTooltip = () => {
    if (!tooltip || !tooltipCtx || !wrapperRef.current) return;
    const cleanTitle = label.replace(/[()]/g, '');
    tooltipCtx.showTooltip({
      title: cleanTitle,
      description: tooltip,
      placement: 'right',
      rect: wrapperRef.current.getBoundingClientRect(),
    });
  };

  const triggerHideTooltip = () => {
    tooltipCtx?.hideTooltip();
  };

  const renderLabel = () => {
    if (hotkeyMode === 'parentheses') {
      const openIdx = label.indexOf('(');
      const closeIdx = label.indexOf(')');
      if (openIdx !== -1 && closeIdx > openIdx) {
        const before = label.slice(0, openIdx);
        const inside = label.slice(openIdx + 1, closeIdx);
        const after = label.slice(closeIdx + 1);
        return (
          <>
            {before}
            <span className="text-emerald-300/80">(</span>
            <span
              className={
                disabled
                  ? 'text-white/55 font-bold'
                  : 'text-white font-bold drop-shadow-[0_0_8px_rgba(255,255,255,0.65)]'
              }
            >
              {inside}
            </span>
            <span className="text-emerald-300/80">)</span>
            {after}
          </>
        );
      }
    }

    let idx = label.indexOf(hotkey);
    if (idx === -1) {
      idx = label.toLowerCase().indexOf(hotkey.toLowerCase());
    }
    if (idx === -1) return label;
    const before = label.slice(0, idx);
    const char = label[idx];
    const after = label.slice(idx + 1);

    return (
      <>
        {before}
        <span
          className={
            disabled
              ? 'text-white/55 font-bold'
              : 'text-white font-bold drop-shadow-[0_0_9px_rgba(255,255,255,0.75)]'
          }
        >
          {char}
        </span>
        {after}
      </>
    );
  };

  const showSparks = !disabled && (active || hovered);

  return (
    <div
      ref={wrapperRef}
      onPointerEnter={() => {
        setHovered(true);
        triggerShowTooltip();
      }}
      onPointerLeave={() => {
        setHovered(false);
        triggerHideTooltip();
      }}
      className="relative flex items-center group"
    >
      {/* Iron chain link connecting plate to the left chain rail */}
      <div
        aria-hidden="true"
        className="w-7 sm:w-10 h-3 -ml-7 sm:-ml-10 flex items-center justify-end pr-0.5 pointer-events-none"
      >
        <svg
          viewBox="0 0 44 16"
          className="w-full h-4 overflow-visible drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
        >
          <rect
            x="0"
            y="4"
            width="18"
            height="8"
            rx="4"
            fill="#141a17"
            stroke="#3b4841"
            strokeWidth="2"
          />
          <rect
            x="13"
            y="6"
            width="18"
            height="4"
            rx="2"
            fill="#232d28"
            stroke="#51635a"
            strokeWidth="1.4"
          />
          <rect
            x="25"
            y="3.5"
            width="17"
            height="9"
            rx="4"
            fill="#101513"
            stroke="#44544c"
            strokeWidth="2"
          />
        </svg>
      </div>

      <button
        type="button"
        disabled={disabled}
        onFocus={triggerShowTooltip}
        onBlur={triggerHideTooltip}
        onMouseEnter={() => {
          if (!disabled) necroticAudio.playHover();
        }}
        onClick={() => {
          if (disabled) return;
          triggerHideTooltip();
          necroticAudio.unlockAndStart();
          necroticAudio.playClick();
          onClick();
        }}
        aria-keyshortcuts={hotkey.toUpperCase()}
        className={[
          'relative w-64 sm:w-72 min-h-[46px] px-5 py-2.5 flex items-center justify-between text-left',
          'font-display tracking-wide text-[16px] sm:text-[17px] font-semibold whitespace-nowrap shrink-0',
          'border transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80',
          disabled
            ? 'opacity-40 grayscale cursor-not-allowed bg-gradient-to-b from-[#131816] via-[#0b0f0d] to-[#070a09] border-[#26302b] text-[#527962] shadow-inner'
            : active
            ? 'cursor-pointer bg-gradient-to-b from-[#1a2b23] via-[#0f1b15] to-[#09110d] border-emerald-400/75 text-[#5eff9d] shadow-[0_0_22px_rgba(34,197,94,0.28),inset_0_1px_0_rgba(167,243,208,0.25)] translate-x-1.5'
            : variant === 'secondary'
            ? 'cursor-pointer bg-gradient-to-b from-[#181c1a] via-[#0e1210] to-[#080a09] border-[#38473f] text-[#4ade80] shadow-[0_8px_18px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.08)] hover:border-emerald-400/70 hover:text-[#74ffaa] hover:from-[#1f2c25] hover:via-[#121d17] hover:to-[#0a110e] hover:translate-x-1.5 hover:shadow-[0_0_18px_rgba(74,222,128,0.25),0_10px_22px_rgba(0,0,0,0.85)] active:translate-x-0.5'
            : 'cursor-pointer bg-gradient-to-b from-[#1b221e] via-[#101613] to-[#080c0a] border-[#3d5247] text-[#4ade80] shadow-[0_8px_20px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(134,239,172,0.14)] hover:border-emerald-400/80 hover:text-[#7bffb0] hover:from-[#21332a] hover:via-[#122019] hover:to-[#09120d] hover:translate-x-1.5 hover:shadow-[0_0_22px_rgba(52,211,153,0.32),0_10px_24px_rgba(0,0,0,0.9)] active:translate-x-0.5',
        ].join(' ')}
        style={{
          clipPath:
            'polygon(8px 0%, calc(100% - 8px) 0%, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0% calc(100% - 8px), 0% 8px)',
        }}
      >
        {/* Inner metallic bevel frame */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] border border-emerald-300/10"
          style={{
            clipPath:
              'polygon(6px 0%, calc(100% - 6px) 0%, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0% calc(100% - 6px), 0% 6px)',
          }}
        />

        {/* Forged corner rivets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[#4b5e54] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#4b5e54] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[#4b5e54] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#4b5e54] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]"
        />

        {/* Button label with crisp necrotic glow */}
        <span
          className={
            disabled
              ? 'relative z-10'
              : 'relative z-10 drop-shadow-[0_0_10px_rgba(74,222,128,0.45)]'
          }
        >
          {renderLabel()}
        </span>

        {/* Subtle gothic chevron on hover or active */}
        <span
          aria-hidden="true"
          className={`relative z-10 text-xs transition-opacity duration-150 ${
            disabled
              ? 'opacity-0'
              : active
              ? 'opacity-90 text-emerald-300'
              : 'opacity-0 group-hover:opacity-75 text-emerald-300'
          }`}
        >
          ◆
        </span>
      </button>

      {/* Glowing necrotic edge particles on active or hovered button */}
      <NecroticEdgeSparks
        active={showSparks}
        variant="button"
        shifted={active || hovered}
      />
    </div>
  );
}
