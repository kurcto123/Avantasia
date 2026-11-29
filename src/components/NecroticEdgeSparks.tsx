interface SparkSpec {
  id: number;
  left: string;
  top: string;
  dx: number;
  dy: number;
  size: number;
  delay: number;
  duration: number;
  bright: boolean;
}

const BUTTON_SPARKS: SparkSpec[] = [
  { id: 1, left: '12%', top: '0%', dx: -6, dy: -20, size: 3, delay: 0.0, duration: 1.5, bright: true },
  { id: 2, left: '28%', top: '2%', dx: 5, dy: -24, size: 2.5, delay: 0.35, duration: 1.8, bright: false },
  { id: 3, left: '48%', top: '0%', dx: -4, dy: -22, size: 3.5, delay: 0.7, duration: 1.6, bright: true },
  { id: 4, left: '68%', top: '2%', dx: 7, dy: -26, size: 2.5, delay: 0.18, duration: 1.9, bright: false },
  { id: 5, left: '86%', top: '0%', dx: 10, dy: -19, size: 3, delay: 0.95, duration: 1.45, bright: true },
  { id: 6, left: '99%', top: '32%', dx: 20, dy: -10, size: 3, delay: 0.25, duration: 1.65, bright: true },
  { id: 7, left: '100%', top: '68%', dx: 18, dy: -14, size: 2.5, delay: 0.85, duration: 1.75, bright: false },
  { id: 8, left: '22%', top: '98%', dx: -7, dy: 16, size: 2.5, delay: 0.45, duration: 1.9, bright: false },
  { id: 9, left: '54%', top: '100%', dx: 4, dy: 18, size: 3, delay: 1.1, duration: 1.7, bright: true },
  { id: 10, left: '80%', top: '98%', dx: 9, dy: 15, size: 2.5, delay: 0.6, duration: 2.0, bright: false },
  { id: 11, left: '2%', top: '42%', dx: -14, dy: -12, size: 2.5, delay: 0.52, duration: 1.85, bright: false },
];

const PANEL_SPARKS: SparkSpec[] = [
  { id: 1, left: '8%', top: '0%', dx: -6, dy: -24, size: 3, delay: 0.0, duration: 2.2, bright: true },
  { id: 2, left: '26%', top: '0%', dx: 8, dy: -28, size: 2.5, delay: 0.7, duration: 2.5, bright: false },
  { id: 3, left: '52%', top: '0%', dx: -5, dy: -26, size: 3.5, delay: 1.3, duration: 2.1, bright: true },
  { id: 4, left: '78%', top: '0%', dx: 9, dy: -22, size: 2.5, delay: 0.4, duration: 2.4, bright: false },
  { id: 5, left: '94%', top: '0%', dx: 12, dy: -20, size: 3, delay: 1.6, duration: 2.0, bright: true },
  { id: 6, left: '100%', top: '22%', dx: 22, dy: -14, size: 3, delay: 0.3, duration: 2.2, bright: true },
  { id: 7, left: '100%', top: '54%', dx: 24, dy: -12, size: 2.5, delay: 1.1, duration: 2.5, bright: false },
  { id: 8, left: '100%', top: '82%', dx: 20, dy: -16, size: 3, delay: 0.85, duration: 2.15, bright: true },
  { id: 9, left: '16%', top: '100%', dx: -8, dy: 18, size: 2.5, delay: 0.55, duration: 2.35, bright: false },
  { id: 10, left: '46%', top: '100%', dx: 6, dy: 20, size: 3, delay: 1.45, duration: 2.2, bright: true },
  { id: 11, left: '76%', top: '100%', dx: 10, dy: 16, size: 2.5, delay: 0.2, duration: 2.5, bright: false },
  { id: 12, left: '0%', top: '34%', dx: -18, dy: -16, size: 3, delay: 0.95, duration: 2.3, bright: true },
  { id: 13, left: '0%', top: '72%', dx: -16, dy: -14, size: 2.5, delay: 1.75, duration: 2.4, bright: false },
];

export function NecroticEdgeSparks({
  active = true,
  variant = 'button',
  shifted = false,
}: {
  active?: boolean;
  variant?: 'button' | 'panel';
  shifted?: boolean;
}) {
  if (!active) return null;

  const sparks = variant === 'button' ? BUTTON_SPARKS : PANEL_SPARKS;

  return (
    <div
      aria-hidden="true"
      className={[
        'pointer-events-none absolute inset-0 overflow-visible select-none transition-transform duration-150',
        shifted ? 'translate-x-1.5' : '',
      ].join(' ')}
    >
      {sparks.map((s) => (
        <span
          key={s.id}
          className="absolute rounded-full animate-edge-spark will-change-transform"
          style={
            {
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              animationDelay: `${s.delay}s`,
              animationDuration: `${s.duration}s`,
              '--spark-dx': `${s.dx}px`,
              '--spark-dy': `${s.dy}px`,
              background: s.bright
                ? 'radial-gradient(circle, #ffffff 0%, #6effb2 48%, rgba(16,185,129,0) 100%)'
                : 'radial-gradient(circle, #9effcb 0%, #34d399 55%, rgba(16,185,129,0) 100%)',
              boxShadow: s.bright
                ? '0 0 8px 1px rgba(110, 255, 178, 0.85)'
                : '0 0 6px rgba(52, 211, 153, 0.65)',
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
