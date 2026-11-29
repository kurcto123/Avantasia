import { motion } from 'motion/react';
import { useEffect, useMemo, useRef } from 'react';

interface NecroticIntroVeilProps {
  onComplete: () => void;
}

interface RadialEmber {
  id: number;
  tx: number;
  ty: number;
  size: number;
  delay: number;
}

export function NecroticIntroVeil({ onComplete }: NecroticIntroVeilProps) {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const embers = useMemo<RadialEmber[]>(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2 + (i % 3) * 0.14;
        const dist = 260 + (i % 4) * 110;
        return {
          id: i,
          tx: Math.cos(angle) * dist,
          ty: Math.sin(angle) * dist * 0.65,
          size: 3 + (i % 3) * 1.5,
          delay: (i % 5) * 0.05,
        };
      }),
    []
  );

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) {
      onCompleteRef.current();
      return;
    }

    const timer = window.setTimeout(() => {
      onCompleteRef.current();
    }, 1650);

    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none overflow-hidden select-none"
    >
      {/* Initial obsidian veil that clears smoothly as the mist parts */}
      <motion.div
        initial={{ opacity: 0.94 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 1.25, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 bg-[#030705]"
      />

      {/* Left necrotic mist bank parting from center toward left border */}
      <motion.div
        initial={{ x: '12%', opacity: 0.98, scale: 1.04 }}
        animate={{ x: '-115%', opacity: 0, scale: 1.18 }}
        transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
        className="absolute -top-16 -bottom-16 left-0 w-[68vw] will-change-transform"
        style={{
          background:
            'radial-gradient(ellipse at 70% 50%, rgba(16, 185, 129, 0.24) 0%, rgba(7, 22, 16, 0.94) 42%, rgba(3, 8, 6, 0.98) 76%, transparent 100%)',
          filter: 'blur(26px)',
        }}
      />

      {/* Right necrotic mist bank parting from center toward right border */}
      <motion.div
        initial={{ x: '-12%', opacity: 0.98, scale: 1.04 }}
        animate={{ x: '115%', opacity: 0, scale: 1.18 }}
        transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
        className="absolute -top-16 -bottom-16 right-0 w-[68vw] will-change-transform"
        style={{
          background:
            'radial-gradient(ellipse at 30% 50%, rgba(52, 211, 153, 0.24) 0%, rgba(7, 22, 16, 0.94) 42%, rgba(3, 8, 6, 0.98) 76%, transparent 100%)',
          filter: 'blur(26px)',
        }}
      />

      {/* Upper mist curtain lifting toward top edge */}
      <motion.div
        initial={{ y: '10%', opacity: 0.9 }}
        animate={{ y: '-110%', opacity: 0 }}
        transition={{ duration: 1.4, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
        className="absolute -left-16 -right-16 top-0 h-[62vh] will-change-transform"
        style={{
          background:
            'radial-gradient(ellipse at 50% 80%, rgba(16, 185, 129, 0.22) 0%, rgba(5, 14, 10, 0.92) 55%, transparent 90%)',
          filter: 'blur(30px)',
        }}
      />

      {/* Lower mist curtain sweeping toward bottom edge */}
      <motion.div
        initial={{ y: '-10%', opacity: 0.9 }}
        animate={{ y: '110%', opacity: 0 }}
        transition={{ duration: 1.45, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
        className="absolute -left-16 -right-16 bottom-0 h-[62vh] will-change-transform"
        style={{
          background:
            'radial-gradient(ellipse at 50% 20%, rgba(52, 211, 153, 0.24) 0%, rgba(5, 14, 10, 0.92) 55%, transparent 90%)',
          filter: 'blur(30px)',
        }}
      />

      {/* Central necrotic rift expanding outward from screen center */}
      <motion.div
        initial={{ scale: 0.35, opacity: 0.85 }}
        animate={{ scale: 2.9, opacity: 0 }}
        transition={{ duration: 1.35, ease: [0.16, 1, 0.3, 1] }}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[36vw] h-[36vw] rounded-full mix-blend-screen will-change-transform"
        style={{
          background:
            'radial-gradient(circle, rgba(167, 243, 208, 0.55) 0%, rgba(52, 211, 153, 0.28) 38%, rgba(16, 185, 129, 0.08) 65%, transparent 80%)',
          filter: 'blur(18px)',
        }}
      />

      {/* Outward-dispersing necrotic embers from the center */}
      <div className="absolute left-1/2 top-1/2">
        {embers.map((e) => (
          <motion.span
            key={e.id}
            initial={{ x: 0, y: 0, scale: 0.5, opacity: 0 }}
            animate={{
              x: e.tx,
              y: e.ty,
              scale: [0.5, 1.3, 0.2],
              opacity: [0, 0.95, 0],
            }}
            transition={{
              duration: 1.25,
              delay: e.delay,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="absolute rounded-full will-change-transform"
            style={{
              width: `${e.size}px`,
              height: `${e.size}px`,
              background:
                'radial-gradient(circle, #ffffff 0%, #5eff9d 50%, rgba(16,185,129,0) 100%)',
              boxShadow: '0 0 10px rgba(94, 255, 157, 0.8)',
            }}
          />
        ))}
      </div>
    </div>
  );
}
