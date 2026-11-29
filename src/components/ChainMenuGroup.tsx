import { motion } from 'motion/react';
import type { ReactNode } from 'react';

interface ChainMenuGroupProps {
  children: ReactNode;
}

/**
 * Animated container that pulls the menu off-screen to the left via dark iron chains
 * and deploys the incoming menu from left to right.
 */
export function ChainMenuGroup({ children }: ChainMenuGroupProps) {
  return (
    <motion.div
      initial={{ x: '-115%', opacity: 0 }}
      animate={{
        x: '0%',
        opacity: 1,
        transition: {
          duration: 0.42,
          ease: [0.16, 1, 0.3, 1],
        },
      }}
      exit={{
        x: [0, 8, -340],
        opacity: [1, 1, 0],
        transition: {
          duration: 0.34,
          times: [0, 0.16, 1],
          ease: [0.6, 0.04, 0.9, 0.2],
        },
      }}
      className="relative flex flex-col items-start pl-7 sm:pl-10 will-change-transform"
    >
      {/* Vertical dark iron chain spine + horizontal hauling chains anchored off-screen left */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-3 bottom-3 w-28 sm:w-32 flex flex-col justify-between"
      >
        {/* Top hauling chain running off the left screen edge */}
        <svg viewBox="0 0 140 20" className="w-full h-5 overflow-visible">
          {Array.from({ length: 7 }).map((_, idx) => (
            <g key={idx} transform={`translate(${idx * 18}, 2)`}>
              <rect
                x="0"
                y="2"
                width="20"
                height="10"
                rx="5"
                fill="#0b0f0d"
                stroke="#39463f"
                strokeWidth="2.2"
              />
              <rect
                x="11"
                y="5"
                width="14"
                height="4"
                rx="2"
                fill="#222b26"
                stroke="#4d5e55"
                strokeWidth="1.2"
              />
            </g>
          ))}
        </svg>

        {/* Bottom hauling chain running off the left screen edge */}
        <svg viewBox="0 0 140 20" className="w-full h-5 overflow-visible">
          {Array.from({ length: 7 }).map((_, idx) => (
            <g key={idx} transform={`translate(${idx * 18}, 2)`}>
              <rect
                x="0"
                y="2"
                width="20"
                height="10"
                rx="5"
                fill="#0b0f0d"
                stroke="#39463f"
                strokeWidth="2.2"
              />
              <rect
                x="11"
                y="5"
                width="14"
                height="4"
                rx="2"
                fill="#222b26"
                stroke="#4d5e55"
                strokeWidth="1.2"
              />
            </g>
          ))}
        </svg>
      </div>

      {/* Vertical forged chain rod joining the button shackles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[1px] sm:left-[2px] top-4 bottom-4 w-2 bg-gradient-to-b from-[#334039] via-[#171f1b] to-[#334039] border-x border-[#4c5e54]/50 shadow-[0_0_12px_rgba(0,0,0,0.9)]"
      />

      {children}
    </motion.div>
  );
}
