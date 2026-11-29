import { Pause, Play, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getCampaignCinematicImageCandidates,
  useImageAsset,
} from '../assets/assetManifest';
import scene1Img from '../assets/images/cinematica_edad_rey_1795956669111.jpg';
import scene2Img from '../assets/images/cinematica_traicion_1795956669978.jpg';
import scene3Img from '../assets/images/cinematica_sacrificio_1795956670654.jpg';
import scene4Img from '../assets/images/cinematica_ultimo_vinculo_1795956671645.jpg';
import scene5Img from '../assets/images/cinematica_despertar_1795956671396.jpg';
import { necroticAudio } from '../audio/necroticAudio';

interface CampaignCinematicProps {
  subtitlesEnabled?: boolean;
  onComplete: () => void;
  onCancel?: () => void;
}

interface CinematicScene {
  id: string;
  sceneNumber: number;
  startSec: number;
  endSec: number;
  title: string;
  narration: string;
  bundledImage: string;
  kenBurns: {
    fromScale: number;
    toScale: number;
    fromX: string;
    toX: string;
    fromY: string;
    toY: string;
  };
  memoryTint: string;
}

const TOTAL_SCENES_SEC = 33.0;
const TITLE_REVEAL_END_SEC = 36.6;

const CINEMATIC_SCENES: CinematicScene[] = [
  {
    id: 'edad-del-rey',
    sceneNumber: 1,
    startSec: 0,
    endSec: 6,
    title: 'La edad del rey',
    narration:
      'Hubo una época en que un gran rey gobernaba estas tierras... y su reino parecía destinado a la eternidad.',
    bundledImage: scene1Img,
    kenBurns: {
      fromScale: 1.03,
      toScale: 1.12,
      fromX: '-1.5%',
      toX: '1.2%',
      fromY: '0.5%',
      toY: '-1%',
    },
    memoryTint: 'sepia(14%) saturate(92%) brightness(92%)',
  },
  {
    id: 'la-traicion',
    sceneNumber: 2,
    startSec: 6,
    endSec: 12,
    title: 'La traición',
    narration:
      'Pero la ambición de otros reyes dio origen a una traición que cambiaría su destino.',
    bundledImage: scene2Img,
    kenBurns: {
      fromScale: 1.11,
      toScale: 1.03,
      fromX: '1.6%',
      toX: '-1.4%',
      fromY: '-0.8%',
      toY: '0.6%',
    },
    memoryTint: 'sepia(18%) contrast(106%) brightness(86%)',
  },
  {
    id: 'el-sacrificio',
    sceneNumber: 3,
    startSec: 12,
    endSec: 19,
    title: 'El sacrificio',
    narration:
      'Su corona fue arrebatada, su vida sacrificada... y su alma condenada a un sueño eterno.',
    bundledImage: scene3Img,
    kenBurns: {
      fromScale: 1.03,
      toScale: 1.13,
      fromX: '0%',
      toX: '-1.2%',
      fromY: '1.4%',
      toY: '-1.1%',
    },
    memoryTint: 'sepia(16%) contrast(108%) brightness(84%)',
  },
  {
    id: 'el-ultimo-vinculo',
    sceneNumber: 4,
    startSec: 19,
    endSec: 25,
    title: 'El último vínculo',
    narration:
      'Pero su amada, mediante un último hechizo, mantuvo su alma protegida... hasta que la muerte también la reclamó.',
    bundledImage: scene4Img,
    kenBurns: {
      fromScale: 1.12,
      toScale: 1.03,
      fromX: '-1.5%',
      toX: '1.1%',
      fromY: '-0.5%',
      toY: '0.8%',
    },
    memoryTint: 'saturate(95%) contrast(105%) brightness(90%)',
  },
  {
    id: 'el-despertar',
    sceneNumber: 5,
    startSec: 25,
    endSec: 33,
    title: 'El despertar',
    narration:
      'Siglos después... su prisión se quebró. Y la muerte devolvió al mundo aquello que jamás debió despertar.',
    bundledImage: scene5Img,
    kenBurns: {
      fromScale: 1.04,
      toScale: 1.14,
      fromX: '-0.8%',
      toX: '0.8%',
      fromY: '1.4%',
      toY: '-1.3%',
    },
    memoryTint: 'saturate(108%) contrast(110%) brightness(92%)',
  },
];

interface EdgeFogWisp {
  edge: 0 | 1 | 2 | 3; // 0: top, 1: right, 2: bottom, 3: left
  t: number; // normalized along edge [0..1]
  speed: number;
  radius: number;
  alpha: number;
  phase: number;
}

export function CampaignCinematic({
  subtitlesEnabled = true,
  onComplete,
}: CampaignCinematicProps) {
  const prefersReducedMotion = useReducedMotion();
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);

  const fogCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const fullMp3StopRef = useRef<(() => void) | null>(null);
  const sceneMp3StopRef = useRef<(() => void) | null>(null);
  const usingFullMp3Ref = useRef(false);
  const spokenSceneRef = useRef<number | null>(null);
  const titleBoomPlayedRef = useRef(false);
  const lastFrameTimeRef = useRef<number | null>(null);

  // Resolve optional public/assets/images/campaign overrides falling back to bundled 16:9 art
  const resolvedScene1 = useImageAsset(
    getCampaignCinematicImageCandidates(1, 1, CINEMATIC_SCENES[0].bundledImage)
  );
  const resolvedScene2 = useImageAsset(
    getCampaignCinematicImageCandidates(1, 2, CINEMATIC_SCENES[1].bundledImage)
  );
  const resolvedScene3 = useImageAsset(
    getCampaignCinematicImageCandidates(1, 3, CINEMATIC_SCENES[2].bundledImage)
  );
  const resolvedScene4 = useImageAsset(
    getCampaignCinematicImageCandidates(1, 4, CINEMATIC_SCENES[3].bundledImage)
  );
  const resolvedScene5 = useImageAsset(
    getCampaignCinematicImageCandidates(1, 5, CINEMATIC_SCENES[4].bundledImage)
  );

  const sceneUrls = useMemo(
    () => [
      resolvedScene1 ?? CINEMATIC_SCENES[0].bundledImage,
      resolvedScene2 ?? CINEMATIC_SCENES[1].bundledImage,
      resolvedScene3 ?? CINEMATIC_SCENES[2].bundledImage,
      resolvedScene4 ?? CINEMATIC_SCENES[3].bundledImage,
      resolvedScene5 ?? CINEMATIC_SCENES[4].bundledImage,
    ],
    [
      resolvedScene1,
      resolvedScene2,
      resolvedScene3,
      resolvedScene4,
      resolvedScene5,
    ]
  );

  const isTitleCard = elapsedSec >= TOTAL_SCENES_SEC;

  const activeSceneIndex = useMemo(() => {
    if (elapsedSec >= TOTAL_SCENES_SEC) return CINEMATIC_SCENES.length - 1;
    const idx = CINEMATIC_SCENES.findIndex(
      (s) => elapsedSec >= s.startSec && elapsedSec < s.endSec
    );
    return idx >= 0 ? idx : CINEMATIC_SCENES.length - 1;
  }, [elapsedSec]);

  const activeScene = CINEMATIC_SCENES[activeSceneIndex];

  const stopAllNarration = useCallback(() => {
    if (fullMp3StopRef.current) {
      fullMp3StopRef.current();
      fullMp3StopRef.current = null;
    }
    if (sceneMp3StopRef.current) {
      sceneMp3StopRef.current();
      sceneMp3StopRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors
      }
    }
  }, []);

  const finishCinematic = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    stopAllNarration();
    necroticAudio.playClick();
    onComplete();
  }, [onComplete, stopAllNarration]);

  // Attempt optional full-length voiceover .mp3 on mount; clean up on unmount
  useEffect(() => {
    necroticAudio.unlockAndStart();
    let cancelled = false;

    void necroticAudio
      .playCinematicVoiceMp3('audio/campaign/cinematica_acto_1', 1.0)
      .then((stopFn) => {
        if (cancelled) {
          stopFn?.();
          return;
        }
        if (stopFn) {
          usingFullMp3Ref.current = true;
          fullMp3StopRef.current = stopFn;
        }
      });

    return () => {
      cancelled = true;
      stopAllNarration();
    };
  }, [stopAllNarration]);

  // Per-scene narration trigger (custom scene .mp3 -> Web Speech es-ES fallback -> silent subtitles)
  useEffect(() => {
    if (isTitleCard || isPaused || voiceMuted) {
      if (isPaused || voiceMuted) {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            window.speechSynthesis.cancel();
          } catch {
            // Ignore
          }
        }
        if (sceneMp3StopRef.current) {
          sceneMp3StopRef.current();
          sceneMp3StopRef.current = null;
        }
      }
      return;
    }

    if (usingFullMp3Ref.current) return;
    if (spokenSceneRef.current === activeScene.sceneNumber) return;
    spokenSceneRef.current = activeScene.sceneNumber;

    let cancelled = false;
    if (sceneMp3StopRef.current) {
      sceneMp3StopRef.current();
      sceneMp3StopRef.current = null;
    }

    void necroticAudio
      .playCinematicVoiceMp3(
        `audio/campaign/escena_${activeScene.sceneNumber}`,
        1.0
      )
      .then((stopFn) => {
        if (cancelled) {
          stopFn?.();
          return;
        }
        if (stopFn) {
          sceneMp3StopRef.current = stopFn;
          return;
        }

        // Optional Web Speech API Spanish narration fallback (silent mode if unsupported)
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(activeScene.narration);
            utter.lang = 'es-ES';
            utter.rate = 0.92;
            utter.pitch = 0.8;
            utter.volume = 0.88;
            const voices = window.speechSynthesis.getVoices();
            const esVoice =
              voices.find((v) => v.lang.toLowerCase().startsWith('es-es')) ??
              voices.find((v) => v.lang.toLowerCase().startsWith('es'));
            if (esVoice) utter.voice = esVoice;
            window.speechSynthesis.speak(utter);
          } catch {
            // Silently run subtitle-only mode if blocked
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeScene, isPaused, isTitleCard, voiceMuted]);

  // Title reveal resonant boom at 33s
  useEffect(() => {
    if (isTitleCard && !titleBoomPlayedRef.current) {
      titleBoomPlayedRef.current = true;
      necroticAudio.playCinematicBoom();
    }
  }, [isTitleCard]);

  // Timeline clock loop (33s scenes + 3.6s "EL REY CAÍDO" title reveal)
  useEffect(() => {
    if (isPaused) {
      lastFrameTimeRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const dt = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;

      setElapsedSec((prev) => {
        const next = prev + dt;
        if (next >= TITLE_REVEAL_END_SEC) {
          return TITLE_REVEAL_END_SEC;
        }
        return next;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameTimeRef.current = null;
    };
  }, [isPaused]);

  // Auto-launch Chapter 1 after title card ends
  useEffect(() => {
    if (elapsedSec >= TITLE_REVEAL_END_SEC && !completedRef.current) {
      finishCinematic();
    }
  }, [elapsedSec, finishCinematic]);

  // Keyboard shortcuts: Escape / Space / Enter to skip, P to pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        finishCinematic();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsPaused((prev) => !prev);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setVoiceMuted((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finishCinematic]);

  // Animated bright necrotic green edge fog around the screen perimeter (Memory Effect)
  useEffect(() => {
    const canvas = fogCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const wisps: EdgeFogWisp[] = Array.from({ length: 44 }, (_, i) => ({
      edge: (i % 4) as 0 | 1 | 2 | 3,
      t: Math.random(),
      speed: (0.008 + Math.random() * 0.015) * (i % 2 === 0 ? 1 : -1),
      radius: 90 + Math.random() * 140,
      alpha: 0.14 + Math.random() * 0.18,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const time = now * 0.001;
      const surge = isTitleCard ? 1.35 : activeSceneIndex === 4 ? 1.25 : 1.0;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const wisp of wisps) {
        if (!prefersReducedMotion && !isPaused) {
          wisp.t += wisp.speed * dt;
          if (wisp.t > 1.12) wisp.t = -0.12;
          if (wisp.t < -0.12) wisp.t = 1.12;
        }

        const drift = prefersReducedMotion
          ? 0
          : Math.sin(time * 0.9 + wisp.phase) * 18;
        let cx = 0;
        let cy = 0;

        if (wisp.edge === 0) {
          cx = wisp.t * w;
          cy = 18 + drift * 0.5;
        } else if (wisp.edge === 1) {
          cx = w - 18 + drift * 0.5;
          cy = wisp.t * h;
        } else if (wisp.edge === 2) {
          cx = wisp.t * w;
          cy = h - 18 - drift * 0.5;
        } else {
          cx = 18 - drift * 0.5;
          cy = wisp.t * h;
        }

        const pulse = prefersReducedMotion
          ? 1
          : 0.8 + 0.2 * Math.sin(time * 1.4 + wisp.phase);
        const r = wisp.radius * surge;
        const a = Math.min(0.45, wisp.alpha * pulse * surge);

        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
        grad.addColorStop(0, `rgba(110, 255, 168, ${a})`);
        grad.addColorStop(0.45, `rgba(16, 185, 129, ${a * 0.65})`);
        grad.addColorStop(1, 'rgba(6, 78, 59, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [activeSceneIndex, isPaused, isTitleCard, prefersReducedMotion]);

  const progressPct = Math.min(100, (elapsedSec / TOTAL_SCENES_SEC) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cinemática del Acto I: El Rey Caído"
      className="fixed inset-0 z-50 bg-[#020403] overflow-hidden select-none"
    >
      {/* Layered 5-Scene Crossfade & Ken Burns Motion */}
      <div className="absolute inset-0 overflow-hidden">
        {CINEMATIC_SCENES.map((scene, idx) => {
          const isVisible = !isTitleCard && idx === activeSceneIndex;
          const sceneDuration = scene.endSec - scene.startSec;

          return (
            <motion.div
              key={scene.id}
              initial={false}
              animate={{ opacity: isVisible ? 1 : 0 }}
              transition={{ duration: 1.15, ease: 'easeInOut' }}
              className="absolute inset-0 pointer-events-none"
              style={{ zIndex: isVisible ? 2 : 1 }}
            >
              <motion.img
                key={`${scene.id}-${isVisible ? 'active' : 'idle'}`}
                src={sceneUrls[idx]}
                alt={scene.title}
                draggable={false}
                initial={
                  prefersReducedMotion
                    ? { scale: 1, x: '0%', y: '0%' }
                    : {
                        scale: scene.kenBurns.fromScale,
                        x: scene.kenBurns.fromX,
                        y: scene.kenBurns.fromY,
                      }
                }
                animate={
                  prefersReducedMotion || !isVisible || isPaused
                    ? undefined
                    : {
                        scale: scene.kenBurns.toScale,
                        x: scene.kenBurns.toX,
                        y: scene.kenBurns.toY,
                      }
                }
                transition={{
                  duration: sceneDuration + 1.2,
                  ease: 'linear',
                }}
                className="w-full h-full object-cover object-center will-change-transform"
                style={{ filter: scene.memoryTint }}
              />
            </motion.div>
          );
        })}
      </div>

      {/* Memory Effect: Dark Nostalgic Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(2,6,4,0.06) 42%, rgba(2,8,5,0.62) 78%, rgba(1,4,2,0.92) 100%)',
        }}
      />

      {/* Memory Effect: Bright Necrotic Green Edge Mist Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          boxShadow:
            'inset 0 0 95px rgba(16, 185, 129, 0.42), inset 0 0 28px rgba(110, 255, 168, 0.34)',
        }}
      />
      <canvas
        ref={fogCanvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 w-full h-full"
      />

      {/* Subtle Cinematic Letterbox Shading Top & Bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 z-10 bg-gradient-to-b from-black/80 via-black/35 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 z-10 bg-gradient-to-t from-black/95 via-black/65 to-transparent"
      />

      {/* Top Controls Bar: Scene indicator & Audio / Pause / Skip */}
      <div className="relative z-30 flex items-center justify-between gap-4 px-5 sm:px-8 pt-4 sm:pt-6">
        <div className="flex items-center gap-3">
          {!isTitleCard && (
            <div className="px-3 py-1 bg-black/65 border border-emerald-400/40 backdrop-blur-sm">
              <span className="text-[11px] font-display font-bold tracking-[0.18em] uppercase text-[#6effa8]">
                Recuerdo {activeScene.sceneNumber}/5 · {activeScene.title}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isTitleCard && (
            <>
              <button
                type="button"
                onClick={() => setVoiceMuted((v) => !v)}
                aria-label={
                  voiceMuted ? 'Activar narración por voz' : 'Silenciar voz'
                }
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#080f0c]/85 border border-[#32463b] hover:border-emerald-400/75 text-xs font-medium text-emerald-100/85 hover:text-white cursor-pointer transition-colors"
              >
                {voiceMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-emerald-100/50" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#5eff9d]" />
                )}
                <span className="hidden sm:inline">
                  {voiceMuted ? 'Solo subtítulos' : 'Voz'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Reanudar cinemática' : 'Pausar cinemática'}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#080f0c]/85 border border-[#32463b] hover:border-emerald-400/75 text-xs font-medium text-emerald-100/85 hover:text-white cursor-pointer transition-colors"
              >
                {isPaused ? (
                  <Play className="w-3.5 h-3.5 text-[#5eff9d] fill-current" />
                ) : (
                  <Pause className="w-3.5 h-3.5 text-[#5eff9d]" />
                )}
                <span className="hidden sm:inline">
                  {isPaused ? 'Reanudar' : 'Pausar'}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={finishCinematic}
            className="flex items-center gap-2 px-4 py-1.5 bg-gradient-to-b from-[#17261f] to-[#08100c] border border-emerald-400/70 hover:border-emerald-300 text-xs font-display font-bold tracking-[0.12em] uppercase text-[#6effa8] hover:text-white shadow-[0_0_20px_rgba(52,211,153,0.22)] cursor-pointer transition-colors"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>
              {isTitleCard ? 'Iniciar Capítulo I' : 'Omitir cinemática'}
            </span>
            <span className="hidden sm:inline text-[10px] text-emerald-200/70">
              (ESC)
            </span>
          </button>
        </div>
      </div>

      {/* End Sequence Title Card: "EL REY CAÍDO" */}
      <AnimatePresence>
        {isTitleCard && (
          <motion.div
            key="title-reveal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center bg-black/75 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4 max-w-3xl"
            >
              <div className="text-xs sm:text-sm font-display font-semibold tracking-[0.34em] uppercase text-emerald-300/80">
                Acto I · Campaña de Avantasia
              </div>
              <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-black tracking-[0.22em] text-transparent bg-clip-text bg-gradient-to-b from-[#f0fff6] via-[#7cffb2] to-[#16a34a] drop-shadow-[0_0_38px_rgba(94,255,157,0.48)]">
                EL REY CAÍDO
              </h1>
              <div className="mx-auto h-[2px] w-64 sm:w-96 bg-gradient-to-r from-transparent via-emerald-400/85 to-transparent" />
              <p className="text-xs sm:text-sm tracking-[0.2em] uppercase text-amber-200/80 pt-1">
                Capítulo I · La Caída del Bastión Pálido
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Synchronized Subtitles & Timeline Progress */}
      {!isTitleCard && (
        <div className="absolute inset-x-0 bottom-0 z-20 px-6 sm:px-14 pb-6 sm:pb-9 flex flex-col items-center gap-4">
          {subtitlesEnabled && (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeScene.id}
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: prefersReducedMotion ? 0 : -6 }}
                transition={{ duration: 0.45 }}
                className="max-w-3xl text-center px-6 py-3.5 bg-black/70 border-y border-emerald-400/25 backdrop-blur-sm shadow-[0_14px_40px_rgba(0,0,0,0.9)]"
              >
                <p className="text-base sm:text-xl font-medium leading-relaxed text-emerald-50 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                  “{activeScene.narration}”
                </p>
              </motion.div>
            </AnimatePresence>
          )}

          {/* Subtle Necrotic Progress Bar */}
          <div className="w-full max-w-3xl flex items-center gap-3">
            <span className="font-mono text-[11px] tabular-nums text-emerald-200/70 w-10 text-right">
              00:{String(Math.min(33, Math.floor(elapsedSec))).padStart(2, '0')}
            </span>
            <div className="flex-1 h-1.5 bg-black/75 border border-emerald-500/30 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-[#5eff9d] to-emerald-300 shadow-[0_0_12px_rgba(94,255,157,0.75)] transition-[width] duration-100 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] tabular-nums text-emerald-200/55 w-10">
              00:33
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
