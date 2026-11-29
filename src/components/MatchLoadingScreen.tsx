import { Skull } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { preloadBattlefieldImages } from '../assets/assetManifest';
import loadingArt from '../assets/images/necrotic_loading_art_1795948865105.jpg';
import { necroticAudio } from '../audio/necroticAudio';
import { PLAYER_COLORS, type GameMap, type MatchPlayerSlot } from '../types/maps';

interface MatchLoadingScreenProps {
  map: GameMap;
  slots: MatchPlayerSlot[];
  onComplete: () => void;
}

export function MatchLoadingScreen({
  map,
  slots,
  onComplete,
}: MatchLoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [artFailed, setArtFailed] = useState(false);

  const particlesCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);

  const activeSlots = slots.filter(
    (s) => s.controller !== 'Abierto' && s.controller !== 'Cerrado'
  );

  // Preload battlefield textures & advance loading bar cleanly
  useEffect(() => {
    preloadBattlefieldImages();
    const start = performance.now();
    const durationMs = 1750;
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);
      if (pct >= 100) {
        setReady(true);
        return;
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Wait for any keypress or click once loaded
  useEffect(() => {
    if (!ready) return;

    const triggerContinue = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      necroticAudio.playSaveConfirm();
      onComplete();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') {
        return;
      }
      e.preventDefault();
      triggerContinue();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete, ready]);

  // Draw detailed strategic minimap preview for the loading screen
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#070c09';
    ctx.fillRect(0, 0, w, h);

    // Coastal bay water / land topology matching map
    const mapY = Math.round(h * 0.22);
    const mapH = Math.round(h * 0.56);
    ctx.fillStyle = '#152e20';
    ctx.fillRect(0, mapY, w, mapH);

    // Subtle rivers / bays
    ctx.fillStyle = '#0c233a';
    ctx.beginPath();
    ctx.ellipse(w * 0.24, mapY + mapH * 0.42, w * 0.14, mapH * 0.26, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.76, mapY + mapH * 0.55, w * 0.15, mapH * 0.24, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Forest bands
    ctx.fillStyle = '#1e5c3a';
    const groves = [
      [0.14, 0.58],
      [0.33, 0.44],
      [0.67, 0.55],
      [0.86, 0.41],
      [0.24, 0.28],
      [0.76, 0.72],
    ];
    for (const [gx, gy] of groves) {
      ctx.beginPath();
      ctx.arc(w * gx, mapY + mapH * gy, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4 Corner gold mines
    const mines = [
      [0.11, 0.16],
      [0.89, 0.16],
      [0.11, 0.84],
      [0.89, 0.84],
    ];
    for (const [mx, my] of mines) {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(w * mx, mapY + mapH * my, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Start positions per active slot
    const startCoords = [
      [0.22, 0.74],
      [0.78, 0.26],
      [0.22, 0.26],
      [0.78, 0.74],
    ];
    activeSlots.forEach((slot, idx) => {
      const col = PLAYER_COLORS.find((c) => c.id === slot.colorId)?.hex ?? '#4ade80';
      const [sx, sy] = startCoords[idx % startCoords.length];
      const px = w * sx;
      const py = mapY + mapH * sy;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px - 6, py - 6);
      ctx.lineTo(px + 6, py + 6);
      ctx.moveTo(px + 6, py - 6);
      ctx.lineTo(px - 6, py + 6);
      ctx.stroke();
    });
  }, [activeSlots, map.id]);

  // Ambient drifting green necrotic particles (honors prefers-reduced-motion)
  useEffect(() => {
    const canvas = particlesCanvasRef.current;
    if (!canvas) return;
    const reduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const embers = Array.from({ length: 34 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1.2 + Math.random() * 2.4,
      vy: 14 + Math.random() * 26,
      vx: (Math.random() - 0.5) * 14,
      alpha: 0.22 + Math.random() * 0.45,
    }));

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of embers) {
        p.y -= p.vy * dt;
        p.x += p.vx * dt;
        if (p.y < -12) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }
        if (p.x < -12) p.x = canvas.width + 10;
        if (p.x > canvas.width + 12) p.x = -10;

        ctx.fillStyle = `rgba(94, 255, 157, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleScreenClick = () => {
    if (!ready || completedRef.current) return;
    completedRef.current = true;
    necroticAudio.playSaveConfirm();
    onComplete();
  };

  return (
    <div
      onClick={handleScreenClick}
      className="fixed inset-0 z-50 bg-[#14100c] select-none overflow-hidden flex flex-col justify-between"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 32% 45%, rgba(164, 134, 92, 0.32) 0%, rgba(58, 44, 28, 0.85) 55%, rgba(12, 10, 8, 0.98) 100%)',
      }}
    >
      {/* Subtle necrotic emerald particles */}
      <canvas
        ref={particlesCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10"
      />

      {/* Top & bottom gothic wrought-iron cornice borders */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-20 h-6 w-full bg-gradient-to-b from-[#232724] via-[#131715] to-transparent border-b-2 border-[#4d4a3f] shadow-[0_6px_24px_rgba(0,0,0,0.9)]"
      />

      {/* Main Content Grid matching Image 2 */}
      <main className="relative z-20 flex-1 w-full max-w-6xl mx-auto px-6 sm:px-10 py-4 grid grid-cols-1 lg:grid-cols-[220px_1fr_320px] items-center gap-8">
        {/* Left: Map Name + Minimap Preview */}
        <section className="flex flex-col items-center lg:items-start gap-2.5">
          <h2 className="font-display text-lg font-bold tracking-wide text-[#facc15] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] text-center w-full max-w-[200px]">
            {map.name}
          </h2>
          <div className="p-1.5 bg-gradient-to-b from-[#3d372c] to-[#1a1712] border-2 border-[#6e644e] shadow-[0_14px_34px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,235,180,0.2)]">
            <canvas
              ref={minimapCanvasRef}
              width={188}
              height={188}
              className="block w-[188px] h-[188px] border border-[#0b0f0d]"
            />
          </div>
          <p className="text-[11px] font-medium text-amber-100/65 text-center w-full max-w-[200px]">
            {map.mapSize} · {map.proposedPlayers}
          </p>
        </section>

        {/* Center: Player / AI Slots list */}
        <section
          aria-label="Combatientes de la partida"
          className="flex flex-col gap-2.5 w-full max-w-md mx-auto"
        >
          {activeSlots.map((slot) => {
            const colorHex =
              PLAYER_COLORS.find((c) => c.id === slot.colorId)?.hex ?? '#4ade80';
            const displayName =
              slot.isHuman || slot.controller === 'Jugador'
                ? slot.name
                : slot.name.startsWith('Ordenador')
                ? slot.name
                : slot.controller;

            return (
              <div
                key={slot.slotIndex}
                className="relative px-5 py-2 flex items-center justify-between gap-4 bg-gradient-to-b from-[#171d1a] via-[#0c100e] to-[#060908] border-2 border-[#5a5847] shadow-[0_6px_20px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.08)]"
              >
                {/* Left & Right wrought-iron spear endcaps */}
                <span
                  aria-hidden="true"
                  className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[#363d39] border border-[#8e8875]"
                />
                <span
                  aria-hidden="true"
                  className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[#363d39] border border-[#8e8875]"
                />

                <span
                  className="font-display text-sm sm:text-base font-bold tracking-wide truncate drop-shadow-[0_1px_3px_rgba(0,0,0,1)]"
                  style={{ color: colorHex }}
                >
                  {displayName}
                </span>

                <span className="font-display text-sm text-stone-200 shrink-0">
                  {slot.race}
                </span>
              </div>
            );
          })}
        </section>

        {/* Right: High-Res Archlich / Necrotic Illustration */}
        <section className="hidden lg:flex items-center justify-center relative">
          <div className="relative w-[310px] h-[420px] flex items-center justify-center overflow-hidden border border-[#5f523d]/45 shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
            {!artFailed ? (
              <img
                src={loadingArt}
                alt="Ilustración del señor necrótico"
                onError={() => setArtFailed(true)}
                className="w-full h-full object-cover opacity-90"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#121613] text-[#5eff9d]">
                <Skull className="w-16 h-16 opacity-80" />
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#14100c] via-transparent to-[#14100c]/45"
            />
          </div>
        </section>
      </main>

      {/* Bottom Progress Bar + Continue Prompt */}
      <footer className="relative z-20 pb-8 pt-3 px-6 flex flex-col items-center gap-3">
        <div className="relative w-full max-w-[480px] h-9 p-1 bg-gradient-to-b from-[#2b2923] to-[#111210] border-2 border-[#6a634f] shadow-[0_12px_32px_rgba(0,0,0,0.95),inset_0_2px_8px_rgba(0,0,0,0.9)]">
          {/* Decorative wrought-iron side spikes */}
          <span
            aria-hidden="true"
            className="absolute -left-2 top-1/2 -translate-y-1/2 w-3 h-3 rotate-45 bg-[#2e3430] border border-[#8e8875]"
          />
          <span
            aria-hidden="true"
            className="absolute -right-2 top-1/2 -translate-y-1/2 w-3 h-3 rotate-45 bg-[#2e3430] border border-[#8e8875]"
          />

          <div className="relative w-full h-full bg-[#050807] overflow-hidden flex items-center justify-center">
            <div
              className="absolute inset-y-0 left-0 transition-[width] duration-75"
              style={{
                width: `${progress}%`,
                background: ready
                  ? 'linear-gradient(90deg, #065f46 0%, #10b981 55%, #5eff9d 100%)'
                  : 'linear-gradient(90deg, #0c4a6e 0%, #0284c7 55%, #34d399 100%)',
              }}
            />
            <span className="relative z-10 font-display text-sm font-bold tracking-wide text-[#facc15] drop-shadow-[0_1px_3px_rgba(0,0,0,1)]">
              {ready ? 'Carga completada (100%)' : `Cargando (${progress}%)`}
            </span>
          </div>
        </div>

        <div className="h-6 flex items-center justify-center">
          {ready ? (
            <button
              type="button"
              onClick={handleScreenClick}
              className="font-display text-base font-bold tracking-wider text-[#5eff9d] hover:text-white animate-pulse drop-shadow-[0_0_12px_rgba(74,222,128,0.5)] cursor-pointer"
            >
              Presione cualquier tecla para continuar
            </button>
          ) : (
            <span className="text-xs text-amber-100/55">
              Preparando terrenos y refuerzos de {map.name}...
            </span>
          )}
        </div>
      </footer>

      {/* Bottom gothic wrought-iron border */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-20 h-5 w-full bg-gradient-to-t from-[#232724] via-[#131715] to-transparent border-t-2 border-[#4d4a3f]"
      />
    </div>
  );
}
