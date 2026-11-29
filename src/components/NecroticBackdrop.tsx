import { useEffect, useRef, useState } from 'react';
import { getBackdropCandidates, useImageAsset } from '../assets/assetManifest';
import type { OptionsTab, ParticleDensity } from '../types/menu';

export type BackdropMood = 'DEFAULT' | OptionsTab;

interface NecroticBackdropProps {
  particleDensity: ParticleDensity;
  lightingQuality?: ParticleDensity;
  brightness: number; // 70 - 130
  activeMood?: BackdropMood;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  hueOffset: number;
}

const MOOD_PROFILES: Record<
  BackdropMood,
  {
    hueBase: number;
    speedMult: number;
    particleAlphaMult: number;
    hueRotateDeg: number;
    saturate: number;
    glowBoost: number;
    fogIntensity: number;
  }
> = {
  DEFAULT: {
    hueBase: 148,
    speedMult: 1,
    particleAlphaMult: 1,
    hueRotateDeg: 0,
    saturate: 1,
    glowBoost: 1,
    fogIntensity: 0.72,
  },
  GAMEPLAY: {
    hueBase: 138,
    speedMult: 1.45,
    particleAlphaMult: 1.25,
    hueRotateDeg: -10,
    saturate: 1.48,
    glowBoost: 1.25,
    fogIntensity: 1,
  },
  VIDEO: {
    hueBase: 178,
    speedMult: 1.18,
    particleAlphaMult: 1.15,
    hueRotateDeg: 34,
    saturate: 1.32,
    glowBoost: 1.2,
    fogIntensity: 0.92,
  },
  SOUND: {
    hueBase: 274,
    speedMult: 1.32,
    particleAlphaMult: 1.22,
    hueRotateDeg: 126,
    saturate: 1.38,
    glowBoost: 1.25,
    fogIntensity: 0.98,
  },
};

export function NecroticBackdrop({
  particleDensity,
  lightingQuality = 'Alto',
  brightness,
  activeMood = 'DEFAULT',
}: NecroticBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [imageError, setImageError] = useState(false);
  const backdropUrl = useImageAsset(getBackdropCandidates());

  useEffect(() => {
    setImageError(false);
  }, [backdropUrl]);

  const mood = MOOD_PROFILES[activeMood];
  const targetMoodRef = useRef(mood);
  const currentMoodRef = useRef({
    hueBase: mood.hueBase,
    speedMult: mood.speedMult,
    particleAlphaMult: mood.particleAlphaMult,
  });

  useEffect(() => {
    targetMoodRef.current = MOOD_PROFILES[activeMood];
  }, [activeMood]);

  // Subtle mouse parallax like a 3D RTS camera menu
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) return;

    const handleMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * -18;
      const ny = (e.clientY / window.innerHeight - 0.5) * -10;
      setParallax({ x: nx, y: ny });
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => window.removeEventListener('pointermove', handleMove);
  }, []);

  // Necrotic rising souls / emerald embers particle canvas with smooth mood lerping
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const countMap: Record<ParticleDensity, number> = {
      Bajo: 28,
      Medio: 58,
      Alto: 96,
    };
    const targetCount = countMap[particleDensity] ?? 58;
    const motionScale = prefersReduced ? 0.25 : 1;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const spawnParticle = (randomY = false): EmberParticle => {
      const maxLife = 180 + Math.random() * 240;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height * (0.45 + Math.random() * 0.6),
        vx: (Math.random() - 0.45) * 0.45 * motionScale,
        vy: -(0.32 + Math.random() * 0.85) * motionScale,
        radius: 1.4 + Math.random() * 2.6,
        alpha: 0.35 + Math.random() * 0.65,
        life: randomY ? Math.random() * maxLife : 0,
        maxLife,
        hueOffset: (Math.random() - 0.5) * 22,
      };
    };

    const particles: EmberParticle[] = Array.from(
      { length: targetCount },
      () => spawnParticle(true)
    );

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const target = targetMoodRef.current;
      const cur = currentMoodRef.current;
      cur.hueBase += (target.hueBase - cur.hueBase) * 0.045;
      cur.speedMult += (target.speedMult - cur.speedMult) * 0.05;
      cur.particleAlphaMult +=
        (target.particleAlphaMult - cur.particleAlphaMult) * 0.05;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx + Math.sin(p.life * 0.025) * 0.25 * motionScale;
        p.y += p.vy * cur.speedMult;
        p.life += 1;

        if (p.life >= p.maxLife || p.y < -20) {
          particles[i] = spawnParticle(false);
          continue;
        }

        const progress = p.life / p.maxLife;
        const fade =
          progress < 0.2
            ? progress / 0.2
            : progress > 0.75
            ? (1 - progress) / 0.25
            : 1;

        const currentAlpha = Math.min(1, p.alpha * fade * cur.particleAlphaMult);
        const hue = cur.hueBase + p.hueOffset;

        const grad = ctx.createRadialGradient(
          p.x,
          p.y,
          0,
          p.x,
          p.y,
          p.radius * 4.5
        );
        grad.addColorStop(0, `hsla(${hue}, 95%, 76%, ${currentAlpha})`);
        grad.addColorStop(
          0.4,
          `hsla(${hue}, 88%, 52%, ${currentAlpha * 0.6})`
        );
        grad.addColorStop(1, `hsla(${hue}, 88%, 40%, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [particleDensity]);

  const baseLightingOpacity =
    lightingQuality === 'Bajo' ? 0.35 : lightingQuality === 'Medio' ? 0.7 : 1;
  const effectiveGlowOpacity = Math.min(1, baseLightingOpacity * mood.glowBoost);
  const moodFilter = `hue-rotate(${mood.hueRotateDeg}deg) saturate(${mood.saturate})`;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden select-none pointer-events-none"
      style={{ filter: `brightness(${brightness / 100})` }}
      aria-hidden="true"
    >
      {/* Parallax + cinematic slow breathing container */}
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out will-change-transform"
        style={{
          transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)`,
        }}
      >
        <div
          className="w-full h-full animate-necrotic-breath will-change-transform bg-cover bg-center"
          style={{
            backgroundImage:
              !imageError && backdropUrl ? `url("${backdropUrl}")` : undefined,
          }}
        >
          {!imageError && backdropUrl ? (
            <img
              src={backdropUrl}
              alt="Fondo necrótico de Avantasia"
              onError={() => setImageError(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-[radial-gradient(circle_at_70%_40%,#163d29_0%,#09140f_48%,#030504_100%)]" />
          )}
        </div>

        {/* Animated necrotic crystal & runeblade glow spots adapting to Options mood */}
        <div
          className="absolute left-[25%] top-[43%] w-48 h-48 -translate-x-1/2 -translate-y-1/2 rounded-full animate-crystal-pulse mix-blend-screen transition-[opacity,filter] duration-700 ease-out"
          style={{
            opacity: effectiveGlowOpacity,
            filter: moodFilter,
            background:
              'radial-gradient(circle, rgba(74,222,128,0.46) 0%, rgba(16,185,129,0.16) 45%, transparent 72%)',
          }}
        />
        <div
          className="absolute right-[13%] bottom-[22%] w-56 h-72 rounded-full animate-crystal-pulse mix-blend-screen transition-[opacity,filter] duration-700 ease-out"
          style={{
            animationDelay: '1.8s',
            opacity: effectiveGlowOpacity,
            filter: moodFilter,
            background:
              'radial-gradient(circle, rgba(52,211,153,0.38) 0%, rgba(16,185,129,0.12) 50%, transparent 75%)',
          }}
        />
      </div>

      {/* Occasional storm cloud flash adapting color to Options mood */}
      {lightingQuality !== 'Bajo' && (
        <div
          className="absolute inset-0 animate-storm-flash mix-blend-screen transition-[filter] duration-700 ease-out"
          style={{
            filter: moodFilter,
            background:
              'radial-gradient(ellipse at 48% 22%, rgba(110, 231, 183, 0.42) 0%, rgba(16, 185, 129, 0.1) 45%, transparent 75%)',
          }}
        />
      )}

      {/* Rolling dark necrotic mist across the lower battlefield (intensifies & shifts color per category) */}
      <div
        className="absolute inset-0 transition-opacity duration-700 ease-out"
        style={{ opacity: mood.fogIntensity }}
      >
        <div
          className="absolute -bottom-12 -left-1/4 w-[150%] h-72 animate-fog-slow transition-[filter] duration-700 ease-out"
          style={{
            background:
              'radial-gradient(ellipse at 30% 80%, rgba(52, 211, 153, 0.28) 0%, rgba(6, 15, 11, 0.78) 55%, transparent 80%)',
            filter: `blur(26px) ${moodFilter}`,
          }}
        />
        <div
          className="absolute -bottom-8 -right-1/4 w-[140%] h-60 animate-fog-reverse transition-[filter] duration-700 ease-out"
          style={{
            background:
              'radial-gradient(ellipse at 70% 75%, rgba(16, 185, 129, 0.24) 0%, rgba(5, 10, 8, 0.8) 58%, transparent 82%)',
            filter: `blur(32px) ${moodFilter}`,
          }}
        />
      </div>

      {/* Live rising necrotic wisps & embers */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
      />

      {/* Measured contrast scrim for bottom-left menu legibility while keeping artwork bright */}
      <div className="absolute inset-0 bg-gradient-to-tr from-black/72 via-black/18 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/45" />
    </div>
  );
}
