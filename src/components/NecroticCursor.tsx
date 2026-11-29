import { useEffect, useRef, useState } from 'react';
import { getCursorCandidates, useImageAsset } from '../assets/assetManifest';

type CursorState = 'idle' | 'hover' | 'disabled';

interface ClickRipple {
  id: number;
  x: number;
  y: number;
  interactive: boolean;
}

const INTERACTIVE_SELECTOR =
  'button, a[href], input, select, textarea, [role="button"], [role="switch"], [data-cursor="interactive"]';

type TargetReticleColor = 'yellow' | 'green' | 'red' | 'cyan' | null;
type EdgeScrollDir = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw' | null;

const EDGE_ARROW_ROTATION: Record<Exclude<EdgeScrollDir, null>, number> = {
  e: 0,
  se: 45,
  s: 90,
  sw: 135,
  w: 180,
  nw: 225,
  n: 270,
  ne: 315,
};

export function NecroticCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [cursorState, setCursorState] = useState<CursorState>('idle');
  const [reticleColor, setReticleColor] = useState<TargetReticleColor>(null);
  const [edgeDir, setEdgeDir] = useState<EdgeScrollDir>(null);
  const [pressed, setPressed] = useState(false);
  const [ripples, setRipples] = useState<ClickRipple[]>([]);

  const cursorRef = useRef<HTMLDivElement | null>(null);
  const posRef = useRef({ x: -100, y: -100 });
  const rafRef = useRef<number | null>(null);
  const rippleIdRef = useRef(0);

  const normalCursorImg = useImageAsset(getCursorCandidates('cursor_normal'));
  const hoverCursorImg = useImageAsset(getCursorCandidates('cursor_hover'));
  const disabledCursorImg = useImageAsset(getCursorCandidates('cursor_disabled'));
  const edgeArrowImg = useImageAsset(getCursorCandidates('cursor_borde_flecha'));
  const reticleYellowImg = useImageAsset(getCursorCandidates('cursor_objetivo_amarillo'));
  const reticleGreenImg = useImageAsset(getCursorCandidates('cursor_objetivo_verde'));
  const reticleRedImg = useImageAsset(getCursorCandidates('cursor_objetivo_rojo'));
  const reticleCyanImg = useImageAsset(getCursorCandidates('cursor_objetivo_celeste'));

  useEffect(() => {
    const finePointerQuery = window.matchMedia('(pointer: fine)');
    const updateEnabled = () => {
      const isFine = finePointerQuery.matches;
      setEnabled(isFine);
      if (isFine) {
        document.documentElement.classList.add('necrotic-cursor-enabled');
      } else {
        document.documentElement.classList.remove('necrotic-cursor-enabled');
      }
    };

    updateEnabled();
    finePointerQuery.addEventListener('change', updateEnabled);

    return () => {
      finePointerQuery.removeEventListener('change', updateEnabled);
      document.documentElement.classList.remove('necrotic-cursor-enabled');
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const resolveTargetState = (target: EventTarget | null): CursorState => {
      if (!(target instanceof Element)) return 'idle';
      const el = target.closest(INTERACTIVE_SELECTOR);
      if (!el) return 'idle';
      if (
        (el instanceof HTMLButtonElement ||
          el instanceof HTMLInputElement ||
          el instanceof HTMLSelectElement ||
          el instanceof HTMLTextAreaElement) &&
        el.disabled
      ) {
        return 'disabled';
      }
      if (el.getAttribute('aria-disabled') === 'true') {
        return 'disabled';
      }
      return 'hover';
    };

    const resolveTargetReticle = (target: EventTarget | null): TargetReticleColor => {
      const modeCol = document.documentElement.dataset.targetReticle;
      if (
        modeCol !== 'yellow' &&
        modeCol !== 'green' &&
        modeCol !== 'red' &&
        modeCol !== 'cyan'
      ) {
        return null;
      }
      if (
        target instanceof Element &&
        target.closest('[data-battlefield-canvas="true"], [data-minimap-canvas="true"]')
      ) {
        return modeCol;
      }
      return null;
    };

    const resolveEdgeScrollDir = (): EdgeScrollDir => {
      const d = document.documentElement.dataset.edgeScroll;
      if (
        d === 'n' ||
        d === 'ne' ||
        d === 'e' ||
        d === 'se' ||
        d === 's' ||
        d === 'sw' ||
        d === 'w' ||
        d === 'nw'
      ) {
        return d;
      }
      return null;
    };

    const schedulePositionUpdate = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const nextEdge = resolveEdgeScrollDir();
        setEdgeDir((prev) => (prev === nextEdge ? prev : nextEdge));

        if (cursorRef.current) {
          const drawX = nextEdge
            ? Math.max(16, Math.min(window.innerWidth - 16, posRef.current.x))
            : posRef.current.x;
          const drawY = nextEdge
            ? Math.max(16, Math.min(window.innerHeight - 16, posRef.current.y))
            : posRef.current.y;
          cursorRef.current.style.transform = `translate3d(${drawX}px, ${drawY}px, 0)`;
        }

        const modeCol = document.documentElement.dataset.targetReticle;
        if (
          modeCol === 'yellow' ||
          modeCol === 'green' ||
          modeCol === 'red' ||
          modeCol === 'cyan'
        ) {
          const el = document.elementFromPoint(posRef.current.x, posRef.current.y);
          const nextReticle = resolveTargetReticle(el);
          setReticleColor((prev) => (prev === nextReticle ? prev : nextReticle));
        } else {
          setReticleColor((prev) => (prev === null ? prev : null));
        }
      });
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }
      posRef.current.x = e.clientX;
      posRef.current.y = e.clientY;
      setVisible(true);
      schedulePositionUpdate();

      const nextState = resolveTargetState(e.target);
      setCursorState((prev) => (prev === nextState ? prev : nextState));
      const nextReticle = resolveTargetReticle(e.target);
      setReticleColor((prev) => (prev === nextReticle ? prev : nextReticle));
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }
      posRef.current.x = e.clientX;
      posRef.current.y = e.clientY;
      setPressed(true);
      schedulePositionUpdate();

      const stateAtClick = resolveTargetState(e.target);
      if (stateAtClick !== 'disabled') {
        const id = ++rippleIdRef.current;
        setRipples((prev) => [
          ...prev.slice(-3),
          {
            id,
            x: e.clientX,
            y: e.clientY,
            interactive: stateAtClick === 'hover',
          },
        ]);
        window.setTimeout(() => {
          setRipples((prev) => prev.filter((r) => r.id !== id));
        }, 360);
      }
    };

    const handlePointerUp = () => {
      setPressed(false);
      window.requestAnimationFrame(() => {
        const el = document.elementFromPoint(
          posRef.current.x,
          posRef.current.y
        );
        const nextState = resolveTargetState(el);
        setCursorState((prev) => (prev === nextState ? prev : nextState));
      });
    };

    const handlePointerLeave = () => {
      setVisible(false);
      setPressed(false);
    };

    const observer = new MutationObserver(() => {
      const el = document.elementFromPoint(posRef.current.x, posRef.current.y);
      const nextReticle = resolveTargetReticle(el);
      setReticleColor((prev) => (prev === nextReticle ? prev : nextReticle));
      const nextEdge = resolveEdgeScrollDir();
      setEdgeDir((prev) => (prev === nextEdge ? prev : nextEdge));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-target-reticle', 'data-edge-scroll'],
    });

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    return () => {
      observer.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [enabled]);

  if (!enabled) return null;

  const isHover = cursorState === 'hover';
  const isDisabled = cursorState === 'disabled';

  const coreColor = isDisabled
    ? '#6b7871'
    : isHover
    ? '#b4ffd8'
    : '#4ade80';

  const edgeColor = isDisabled
    ? '#424b46'
    : isHover
    ? '#34f5a3'
    : '#22c55e';

  const runeColor = isDisabled
    ? '#525f58'
    : isHover
    ? '#a7ffeb'
    : '#34d399';

  const glowFilter = isDisabled
    ? 'drop-shadow(0 2px 4px rgba(0,0,0,0.85))'
    : isHover
    ? 'drop-shadow(0 0 10px rgba(74,222,128,0.85)) drop-shadow(0 3px 6px rgba(0,0,0,0.95))'
    : 'drop-shadow(0 0 5px rgba(34,197,94,0.45)) drop-shadow(0 3px 6px rgba(0,0,0,0.92))';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[9999] pointer-events-none overflow-hidden select-none"
    >
      {/* Click necrotic rune shockwaves */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="fixed top-0 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full border animate-cursor-ripple"
          style={{
            left: `${r.x}px`,
            top: `${r.y}px`,
            width: r.interactive ? '38px' : '26px',
            height: r.interactive ? '38px' : '26px',
            borderColor: r.interactive
              ? 'rgba(110, 255, 180, 0.9)'
              : 'rgba(74, 222, 128, 0.65)',
            boxShadow: r.interactive
              ? '0 0 14px rgba(52, 211, 153, 0.7)'
              : 'none',
          }}
        />
      ))}

      {/* Main cursor: Edge scroll arrow, Target reticle over canvas, or necrotic gauntlet */}
      <div
        ref={cursorRef}
        className="fixed top-0 left-0 will-change-transform transition-opacity duration-150"
        style={{
          opacity: visible ? 1 : 0,
        }}
      >
        {edgeDir ? (
          <div
            className="relative -translate-x-1/2 -translate-y-1/2"
            style={{
              transform: `translate(-50%, -50%) rotate(${EDGE_ARROW_ROTATION[edgeDir]}deg)`,
              filter:
                'drop-shadow(0 0 8px rgba(125, 211, 252, 0.9)) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.95))',
            }}
          >
            {edgeArrowImg ? (
              <img
                src={edgeArrowImg}
                alt=""
                className="w-8 h-8 object-contain"
                draggable={false}
              />
            ) : (
              <svg width="34" height="34" viewBox="0 0 34 34" className="overflow-visible">
                <defs>
                  <linearGradient id="edgeArrowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f8fafc" />
                    <stop offset="55%" stopColor="#93c5fd" />
                    <stop offset="100%" stopColor="#1e3a8a" />
                  </linearGradient>
                </defs>
                <path
                  d="M7 5 L28 17 L7 29 L13 17 Z"
                  fill="url(#edgeArrowGrad)"
                  stroke="#020617"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M10 9.5 L23.5 17 L10 24.5 L14 17 Z"
                  fill="none"
                  stroke="#e0f2fe"
                  strokeOpacity="0.7"
                  strokeWidth="1"
                />
              </svg>
            )}
          </div>
        ) : reticleColor ? (
          <div
            className="relative -translate-x-1/2 -translate-y-1/2 animate-target-blink"
            style={{
              filter:
                reticleColor === 'green'
                  ? 'drop-shadow(0 0 8px rgba(74, 222, 128, 0.95))'
                  : reticleColor === 'red'
                  ? 'drop-shadow(0 0 8px rgba(248, 113, 113, 0.95))'
                  : reticleColor === 'cyan'
                  ? 'drop-shadow(0 0 8px rgba(56, 189, 248, 0.95))'
                  : 'drop-shadow(0 0 8px rgba(250, 204, 21, 0.95))',
            }}
          >
            {(() => {
              const reticleImg =
                reticleColor === 'green'
                  ? reticleGreenImg
                  : reticleColor === 'red'
                  ? reticleRedImg
                  : reticleColor === 'cyan'
                  ? reticleCyanImg
                  : reticleYellowImg;
              if (reticleImg) {
                return (
                  <img
                    src={reticleImg}
                    alt=""
                    className="w-9 h-9 object-contain"
                    draggable={false}
                  />
                );
              }
              return (
                <svg width="34" height="34" viewBox="0 0 34 34" className="overflow-visible">
                  <circle
                    cx="17"
                    cy="17"
                    r="11"
                    fill="none"
                    stroke="#050807"
                    strokeWidth="4.2"
                  />
                  <circle
                    cx="17"
                    cy="17"
                    r="11"
                    fill="none"
                    stroke={
                      reticleColor === 'green'
                        ? '#4ade80'
                        : reticleColor === 'red'
                        ? '#f87171'
                        : reticleColor === 'cyan'
                        ? '#38bdf8'
                        : '#facc15'
                    }
                    strokeWidth="2.2"
                  />
                  <path
                    d="M17 2 V11 M17 23 V32 M2 17 H11 M23 17 H32"
                    stroke="#050807"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M17 2 V11 M17 23 V32 M2 17 H11 M23 17 H32"
                    stroke={
                      reticleColor === 'green'
                        ? '#4ade80'
                        : reticleColor === 'red'
                        ? '#f87171'
                        : reticleColor === 'cyan'
                        ? '#38bdf8'
                        : '#facc15'
                    }
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="17"
                    cy="17"
                    r="2.4"
                    fill={
                      reticleColor === 'green'
                        ? '#86efac'
                        : reticleColor === 'red'
                        ? '#fca5a5'
                        : reticleColor === 'cyan'
                        ? '#bae6fd'
                        : '#fef08a'
                    }
                  />
                </svg>
              );
            })()}
          </div>
        ) : (
        <div
          className="relative -translate-x-[3px] -translate-y-[3px] transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{
            transform: `scale(${
              pressed ? 0.86 : isHover ? 1.1 : 1
            }) rotate(${pressed ? -6 : isHover ? -3 : 0}deg)`,
            transformOrigin: '3px 3px',
            filter: glowFilter,
          }}
        >
          {(() => {
            const customCursorImg = isDisabled
              ? disabledCursorImg ?? normalCursorImg
              : isHover
              ? hoverCursorImg ?? normalCursorImg
              : normalCursorImg;
            if (customCursorImg) {
              return (
                <img
                  src={customCursorImg}
                  alt=""
                  className="w-9 h-9 object-contain"
                  draggable={false}
                />
              );
            }
            return (
              /* Orbiting necrotic magic rune ring behind claw hilt */
              <svg
                width="46"
                height="46"
                viewBox="0 0 46 46"
                className="overflow-visible"
              >
            {/* Magic Rune Circle centered at (20, 20) */}
            <g
              style={{
                transformOrigin: '20px 20px',
              }}
              className={
                isHover
                  ? 'animate-rune-spin-fast'
                  : isDisabled
                  ? ''
                  : 'animate-rune-spin-slow'
              }
            >
              <circle
                cx="20"
                cy="20"
                r={isHover ? 14.5 : 12.2}
                fill="none"
                stroke={runeColor}
                strokeWidth={isHover ? 1.4 : 1}
                strokeDasharray="4 3 1.5 3"
                strokeOpacity={isDisabled ? 0.35 : isHover ? 0.95 : 0.52}
                className="transition-all duration-150"
              />
              {/* 4 Cardinal runic ticks */}
              <path
                d="M20 4.5 L20 7.5 M20 32.5 L20 35.5 M4.5 20 L7.5 20 M32.5 20 L35.5 20"
                stroke={coreColor}
                strokeWidth={isHover ? 1.6 : 1.1}
                strokeOpacity={isDisabled ? 0.3 : isHover ? 0.95 : 0.55}
              />
              {/* Inner rotated runic square */}
              <polygon
                points="20,9.5 30.5,20 20,30.5 9.5,20"
                fill="none"
                stroke={edgeColor}
                strokeWidth="0.9"
                strokeOpacity={isDisabled ? 0.2 : isHover ? 0.72 : 0.32}
              />
            </g>

            {/* Left flanking claw talon */}
            <path
              d="M15 17 C9.5 16.5, 6 20.5, 5.5 26.5 C8.5 23, 12 21.5, 16.5 22.5 Z"
              fill="#0d1310"
              stroke={edgeColor}
              strokeWidth="1.2"
              strokeLinejoin="round"
              className="transition-all duration-150"
              style={{
                transformOrigin: '16px 21px',
                transform: isHover ? 'rotate(-7deg)' : 'rotate(0deg)',
              }}
            />

            {/* Right flanking claw talon */}
            <path
              d="M19 14.5 C21 9, 25.5 6.5, 31 6.5 C27 9.5, 25 13, 24.5 17.5 Z"
              fill="#0d1310"
              stroke={edgeColor}
              strokeWidth="1.2"
              strokeLinejoin="round"
              className="transition-all duration-150"
              style={{
                transformOrigin: '21px 16px',
                transform: isHover ? 'rotate(7deg)' : 'rotate(0deg)',
              }}
            />

            {/* Primary central forged necrotic claw blade (tip at 3,3) */}
            <path
              d="M3 3 L23 13 L18.5 18.5 L13 23 Z"
              fill="#111915"
              stroke={coreColor}
              strokeWidth="1.45"
              strokeLinejoin="round"
              className="transition-colors duration-150"
            />

            {/* Metallic bevel facet split */}
            <path
              d="M3 3 L18.5 18.5 L13 23 Z"
              fill="#070b09"
              fillOpacity="0.88"
            />

            {/* Glowing necrotic rune vein along claw spine */}
            <path
              d="M5.2 5.2 L16.2 16.2"
              stroke={coreColor}
              strokeWidth={isHover ? 1.8 : 1.25}
              strokeLinecap="round"
              className="transition-all duration-150"
            />

            {/* Gauntlet knuckle plate & necrotic soul gem */}
            <polygon
              points="18,14 25,17.5 23.5,24 17.5,25 14,18.5"
              fill="#18221d"
              stroke={edgeColor}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
                <polygon
                  points="19.5,16.5 22.8,19.5 19.5,22.5 16.5,19.5"
                  fill={coreColor}
                  className="transition-colors duration-150"
                />
              </svg>
            );
          })()}
        </div>
        )}
      </div>
    </div>
  );
}
