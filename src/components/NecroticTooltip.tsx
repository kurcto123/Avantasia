import { AnimatePresence, motion } from 'motion/react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export type TooltipPlacement = 'right' | 'bottom' | 'top';

interface TooltipPayload {
  title?: string;
  description: string;
  placement?: TooltipPlacement;
  rect: DOMRect;
}

interface TooltipContextValue {
  showTooltip: (payload: TooltipPayload) => void;
  hideTooltip: () => void;
}

const TooltipContext = createContext<TooltipContextValue | null>(null);

export function TooltipProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<TooltipPayload | null>(null);
  const showTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
  };

  const showTooltip = useCallback((payload: TooltipPayload) => {
    clearTimers();
    showTimerRef.current = window.setTimeout(() => {
      setActive(payload);
    }, 110);
  }, []);

  const hideTooltip = useCallback(() => {
    clearTimers();
    setActive(null);
  }, []);

  // Dismiss tooltip immediately on click or Escape so it never lingers during chain transitions
  useEffect(() => {
    const dismiss = () => hideTooltip();
    window.addEventListener('pointerdown', dismiss, { passive: true });
    window.addEventListener('blur', dismiss);
    return () => {
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('blur', dismiss);
      clearTimers();
    };
  }, [hideTooltip]);

  const computeCoords = (payload: TooltipPayload) => {
    const { rect, placement = 'right' } = payload;
    const maxW = 280;
    const estH = 92;
    const gap = 14;

    let left = rect.right + gap;
    let top = rect.top + rect.height / 2 - estH / 2;

    if (placement === 'bottom') {
      left = rect.right - maxW;
      top = rect.bottom + gap;
    } else if (placement === 'top') {
      left = rect.left;
      top = rect.top - estH - gap;
    } else if (left + maxW > window.innerWidth - 16) {
      // Fallback to top-aligned if right edge runs out on narrow viewports
      left = Math.max(16, rect.left);
      top = Math.max(16, rect.top - estH - 10);
    }

    left = Math.max(12, Math.min(left, window.innerWidth - maxW - 12));
    top = Math.max(12, Math.min(top, window.innerHeight - estH - 12));

    return { left, top };
  };

  const coords = active ? computeCoords(active) : null;

  return (
    <TooltipContext.Provider value={{ showTooltip, hideTooltip }}>
      {children}

      <div
        aria-live="polite"
        className="fixed inset-0 z-[9990] pointer-events-none select-none"
      >
        <AnimatePresence>
          {active && coords && (
            <motion.div
              key={`${active.title ?? ''}-${active.description}`}
              initial={{ opacity: 0, x: -6, scale: 0.97 }}
              animate={{
                opacity: 1,
                x: 0,
                scale: 1,
                transition: { duration: 0.14, ease: [0.16, 1, 0.3, 1] },
              }}
              exit={{
                opacity: 0,
                x: -4,
                transition: { duration: 0.1 },
              }}
              style={{
                left: `${coords.left}px`,
                top: `${coords.top}px`,
              }}
              className="fixed w-[280px] bg-gradient-to-b from-[#111a16]/96 via-[#090f0c]/96 to-[#050807]/96 border border-emerald-400/50 shadow-[0_14px_34px_rgba(0,0,0,0.92),0_0_18px_rgba(52,211,153,0.16)] backdrop-blur-md px-3.5 py-2.5"
            >
              {/* Inner necrotic corner accents */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[2px] border border-emerald-300/10"
              />
              {active.title && (
                <div className="font-display text-xs font-bold tracking-wider text-[#6effa8] mb-1 drop-shadow-[0_0_8px_rgba(74,222,128,0.45)]">
                  {active.title}
                </div>
              )}
              <p className="text-[12px] leading-relaxed text-emerald-50/85">
                {active.description}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </TooltipContext.Provider>
  );
}

export function useNecroticTooltip() {
  const ctx = useContext(TooltipContext);
  return ctx;
}
