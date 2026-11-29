import {
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Crown,
  Film,
  Lock,
  Play,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getCampaignActImageCandidates,
  getCampaignBackgroundCandidates,
  useImageAsset,
} from '../assets/assetManifest';
import act1CoverImg from '../assets/images/cinematica_despertar_1795956671396.jpg';
import { necroticAudio } from '../audio/necroticAudio';
import {
  CAMPAIGN_ACTS,
  getActProgress,
  pickHigherDifficulty,
  saveProfileCampaignProgress,
  type CampaignAct,
  type CampaignChapter,
  type CampaignDifficulty,
  type ProfileCampaignProgress,
} from '../types/campaign';
import type { PlayerProfile } from '../types/profiles';
import { AssetGraphic } from './AssetGraphic';
import { NecroticEdgeSparks } from './NecroticEdgeSparks';
import { useNecroticTooltip } from './NecroticTooltip';

interface CampaignScreenProps {
  activeProfile: PlayerProfile | null;
  progress: ProfileCampaignProgress;
  onProgressChange: (next: ProfileCampaignProgress, summaryLabel?: string) => void;
  onUnlockAchievement?: (id: string) => void;
  onPlayCinematic?: (
    actId: string,
    chapter: CampaignChapter,
    chapterIndex: number,
    difficulty: CampaignDifficulty
  ) => void;
  onLaunchCampaignMission?: (
    actId: string,
    chapter: CampaignChapter,
    chapterIndex: number,
    difficulty: CampaignDifficulty
  ) => void;
  onOpenCrypt3DMap?: () => void;
  onBackToSinglePlayer: () => void;
}

type CampaignStage = 'SHELF' | 'CHAPTERS';

const DIFFICULTIES: {
  value: CampaignDifficulty;
  hint: string;
}[] = [
  { value: 'Fácil', hint: 'Enemigos moderados, ideal para seguir la historia' },
  { value: 'Normal', hint: 'Equilibrio táctico clásico de Avantasia' },
  { value: 'Difícil', hint: 'IA agresiva y asedios implacables' },
];

export function CampaignScreen({
  activeProfile,
  progress,
  onProgressChange,
  onUnlockAchievement,
  onPlayCinematic,
  onLaunchCampaignMission,
  onOpenCrypt3DMap,
  onBackToSinglePlayer,
}: CampaignScreenProps) {
  const [stage, setStage] = useState<CampaignStage>('SHELF');
  const [expandedActId, setExpandedActId] = useState<string>(CAMPAIGN_ACTS[0].id);
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    CAMPAIGN_ACTS[0].chapters[0].id
  );
  const [difficulty, setDifficulty] = useState<CampaignDifficulty>('Normal');
  const [diffMenuOpen, setDiffMenuOpen] = useState(false);
  const [activeMission, setActiveMission] = useState<CampaignChapter | null>(
    null
  );

  const shelfScrollRef = useRef<HTMLDivElement | null>(null);
  const diffContainerRef = useRef<HTMLDivElement | null>(null);
  const backBtnRef = useRef<HTMLButtonElement | null>(null);
  const tooltipCtx = useNecroticTooltip();
  const campaignBgUrl = useImageAsset(getCampaignBackgroundCandidates());

  const selectedAct = useMemo(
    () => CAMPAIGN_ACTS.find((a) => a.id === expandedActId) ?? CAMPAIGN_ACTS[0],
    [expandedActId]
  );

  const actProgress = useMemo(
    () => getActProgress(progress, selectedAct.id),
    [progress, selectedAct.id]
  );

  const selectedChapter = useMemo(() => {
    const found = selectedAct.chapters.find((c) => c.id === selectedChapterId);
    return found ?? selectedAct.chapters[0];
  }, [selectedAct, selectedChapterId]);

  const selectedChapterIndex = selectedAct.chapters.findIndex(
    (c) => c.id === selectedChapter.id
  );
  const isSelectedChapterUnlocked =
    selectedChapterIndex <= actProgress.unlockedUpTo;

  // Ensure selected chapter is valid when changing Act
  useEffect(() => {
    const actProg = getActProgress(progress, selectedAct.id);
    const defaultIdx = Math.min(
      actProg.unlockedUpTo,
      selectedAct.chapters.length - 1
    );
    setSelectedChapterId(selectedAct.chapters[defaultIdx].id);
    setActiveMission(null);
  }, [selectedAct, progress]);

  // Close difficulty dropdown on outside click
  useEffect(() => {
    if (!diffMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        diffContainerRef.current &&
        !diffContainerRef.current.contains(e.target as Node)
      ) {
        setDiffMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [diffMenuOpen]);

  const handleBackAction = useCallback(() => {
    tooltipCtx?.hideTooltip();
    necroticAudio.playClick();
    if (activeMission) {
      setActiveMission(null);
      return;
    }
    if (stage === 'CHAPTERS') {
      necroticAudio.playChainTransition('pull_out');
      setStage('SHELF');
      return;
    }
    onBackToSinglePlayer();
  }, [activeMission, onBackToSinglePlayer, stage, tooltipCtx]);

  const handleEnterChapters = useCallback(() => {
    tooltipCtx?.hideTooltip();
    necroticAudio.playSaveConfirm();
    necroticAudio.playChainTransition('deploy_in');
    setStage('CHAPTERS');
  }, [tooltipCtx]);

  // Keyboard shortcuts: (A)TRAS / Escape, Left/Right arrows on shelf, Enter to play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();

      if (key === 'a' || key === 'escape') {
        e.preventDefault();
        handleBackAction();
        return;
      }

      if (stage === 'SHELF') {
        const idx = CAMPAIGN_ACTS.findIndex((a) => a.id === expandedActId);
        if (e.key === 'ArrowRight' && idx < CAMPAIGN_ACTS.length - 1) {
          e.preventDefault();
          necroticAudio.unlockAndStart();
          necroticAudio.playNecroticBookOpen(idx + 1);
          setExpandedActId(CAMPAIGN_ACTS[idx + 1].id);
        } else if (e.key === 'ArrowLeft' && idx > 0) {
          e.preventDefault();
          necroticAudio.unlockAndStart();
          necroticAudio.playNecroticBookOpen(idx - 1);
          setExpandedActId(CAMPAIGN_ACTS[idx - 1].id);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          handleEnterChapters();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedActId, handleBackAction, handleEnterChapters, stage]);

  const handleCompleteChapter = (chapter: CampaignChapter, chIndex: number) => {
    necroticAudio.playSaveConfirm();
    const currentActProg = getActProgress(progress, selectedAct.id);
    const prevDifficulty = currentActProg.completedByChapter[chapter.id];
    const nextDifficulty = pickHigherDifficulty(prevDifficulty, difficulty);
    const nextUnlocked = Math.min(
      selectedAct.chapters.length - 1,
      Math.max(currentActProg.unlockedUpTo, chIndex + 1)
    );

    const updatedProgress: ProfileCampaignProgress = {
      ...progress,
      [selectedAct.id]: {
        unlockedUpTo: nextUnlocked,
        completedByChapter: {
          ...currentActProg.completedByChapter,
          [chapter.id]: nextDifficulty,
        },
      },
    };

    saveProfileCampaignProgress(activeProfile?.id ?? null, updatedProgress);

    const nextChapter = selectedAct.chapters[nextUnlocked];
    const summaryLabel = `${selectedAct.actNumber} · ${nextChapter.orderLabel}`;
    onProgressChange(updatedProgress, summaryLabel);

    if (selectedAct.id === 'act-1') {
      onUnlockAchievement?.('bastion');
    }

    setActiveMission(null);
    if (chIndex + 1 < selectedAct.chapters.length) {
      setSelectedChapterId(selectedAct.chapters[chIndex + 1].id);
    }
  };

  const scrollShelf = (dir: -1 | 1) => {
    necroticAudio.playClick();
    if (shelfScrollRef.current) {
      shelfScrollRef.current.scrollBy({
        left: dir * 280,
        behavior: 'smooth',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none select-none">
      {campaignBgUrl && (
        <img
          src={campaignBgUrl}
          alt="Fondo de campaña"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-55"
        />
      )}
      {/* Subtle dark atmospheric top vignette so header never crowds the books */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#040706]/85 via-[#050907]/35 to-[#030504]/90"
      />

      <AnimatePresence mode="wait">
        {stage === 'SHELF' ? (
          <motion.div
            key="campaign-shelf"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.3 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            className="relative z-10 flex-1 flex flex-col justify-between pt-20 sm:pt-24 pb-5 px-4 sm:px-8 pointer-events-auto"
          >
            {/* Horizontal Necrotic Bookshelf */}
            <div className="relative flex-1 min-h-0 flex items-center">
              {/* Left Scroll Arrow */}
              <button
                type="button"
                aria-label="Desplazar tomos a la izquierda"
                onClick={() => scrollShelf(-1)}
                className="z-20 mr-2 w-9 h-14 shrink-0 flex items-center justify-center bg-gradient-to-b from-[#1a241f] to-[#0a100d] border border-[#3d5247] text-[#5eff9d] hover:border-emerald-400 hover:text-white shadow-[0_8px_20px_rgba(0,0,0,0.9)] cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {/* 8 Books Container */}
              <div
                ref={shelfScrollRef}
                className="flex-1 h-full max-h-[560px] flex items-stretch gap-1.5 sm:gap-2 overflow-x-auto necrotic-scroll px-1 py-2 border-y-2 border-[#2a362f] bg-[#040706]/80 shadow-[0_25px_70px_rgba(0,0,0,0.95),inset_0_0_40px_rgba(0,0,0,0.9)]"
              >
                {CAMPAIGN_ACTS.map((act, actIndex) => {
                  const isExpanded = act.id === expandedActId;
                  const actProg = getActProgress(progress, act.id);
                  const completedCount = Object.keys(
                    actProg.completedByChapter
                  ).length;

                  return (
                    <motion.div
                      key={act.id}
                      layout
                      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => {
                        if (!isExpanded) {
                          necroticAudio.unlockAndStart();
                          necroticAudio.playNecroticBookOpen(actIndex);
                          setExpandedActId(act.id);
                        }
                      }}
                      className={[
                        'relative overflow-hidden border transition-colors duration-200 flex flex-col',
                        isExpanded
                          ? 'min-w-[300px] sm:min-w-[380px] lg:min-w-[430px] flex-[3.2] border-emerald-400/75 shadow-[0_0_32px_rgba(52,211,153,0.22),inset_0_0_30px_rgba(0,0,0,0.8)]'
                          : 'min-w-[82px] sm:min-w-[96px] flex-1 cursor-pointer border-[#35443c] hover:border-emerald-400/65 group',
                      ].join(' ')}
                      style={{
                        background: isExpanded
                          ? 'linear-gradient(180deg, #0b120e 0%, #060a08 100%)'
                          : `linear-gradient(90deg, #090d0b 0%, #141c18 22%, #1a241f 50%, #101714 82%, #070a09 100%)`,
                      }}
                    >
                      {!isExpanded ? (
                        /* Collapsed Tome Spine */
                        <div className="relative h-full w-full flex flex-col items-center justify-between py-4 px-2">
                          {/* Vertical subtle sheen */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1px] opacity-30"
                            style={{ backgroundColor: act.accentColor }}
                          />
                          {/* Top Gothic Filigree */}
                          <BookFiligree color={act.accentColor} />

                          {/* Carved Medallion */}
                          <div className="my-auto flex flex-col items-center gap-4">
                            <div
                              className="w-14 h-14 rounded-full flex items-center justify-center border-2 bg-[#070b09]/90 shadow-[inset_0_2px_8px_rgba(0,0,0,0.9)] group-hover:scale-105 transition-transform"
                              style={{
                                borderColor: act.accentColor,
                                boxShadow: `0 0 18px ${act.glowColor}, inset 0 2px 8px rgba(0,0,0,0.9)`,
                              }}
                            >
                              <ActSigilIcon
                                sigil={act.sigil}
                                color={act.accentColor}
                              />
                            </div>

                            {/* Book Title (ACTO I .. ACTO VIII) */}
                            <div className="text-center">
                              <div className="font-display text-sm sm:text-base font-extrabold tracking-[0.14em] text-emerald-50 group-hover:text-[#5eff9d] transition-colors drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                                {act.actNumber}
                              </div>
                              {completedCount > 0 && (
                                <div className="mt-1 font-mono text-[10px] tabular-nums text-[#5eff9d]/85">
                                  {completedCount}/{act.chapters.length}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Bottom Gothic Filigree */}
                          <BookFiligree color={act.accentColor} flipped />
                        </div>
                      ) : (
                        /* Expanded Act View: Blank image placeholder + CAMPAÑA DE AVANTASIA + ACTO + JUGAR */
                        <div className="relative h-full w-full flex flex-col justify-between p-5 sm:p-6">
                          {/* Act artwork slot: loads public/assets/images/campaign/acto_1.jpg (.png) .. acto_8 when supplied */}
                          <div
                            aria-label={`Espacio reservado para imagen de ${act.actNumber}`}
                            className="relative flex-1 min-h-[210px] w-full bg-[#050807] border border-[#2b3932] shadow-[inset_0_0_50px_rgba(0,0,0,0.95)] flex items-center justify-center overflow-hidden"
                          >
                            <AssetGraphic
                              candidates={
                                actIndex === 0
                                  ? [
                                      ...getCampaignActImageCandidates(actIndex),
                                      act1CoverImg,
                                    ]
                                  : getCampaignActImageCandidates(actIndex)
                              }
                              alt={`Ilustración de ${act.actNumber}`}
                              className="w-full h-full object-cover object-center"
                              fallback={null}
                            />
                            {/* Subtle corner rivets */}
                            <span className="absolute top-2 left-2 w-1.5 h-1.5 rounded-full bg-[#3f5047]" />
                            <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#3f5047]" />
                            <span className="absolute bottom-2 left-2 w-1.5 h-1.5 rounded-full bg-[#3f5047]" />
                            <span className="absolute bottom-2 right-2 w-1.5 h-1.5 rounded-full bg-[#3f5047]" />
                            <div
                              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#050807] via-[#050807]/75 to-transparent"
                              aria-hidden="true"
                            />
                          </div>

                          {/* Lower Act Banner & JUGAR button matching image_e9dc6b41.png */}
                          <div className="relative mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                            <div className="flex items-center gap-3.5">
                              <div
                                className="w-12 h-12 shrink-0 flex items-center justify-center border-2 bg-[#0a100d]"
                                style={{
                                  borderColor: act.accentColor,
                                  boxShadow: `0 0 18px ${act.glowColor}`,
                                }}
                              >
                                <ActSigilIcon
                                  sigil={act.sigil}
                                  color={act.accentColor}
                                />
                              </div>
                              <div>
                                <div className="text-[11px] font-semibold tracking-[0.18em] uppercase text-amber-300/90">
                                  Campaña de Avantasia
                                </div>
                                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[0.12em] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                                  {act.actNumber}
                                </h2>
                                <p className="text-xs text-emerald-100/65">
                                  {act.subtitle}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                              {act.id === 'act-1' && onOpenCrypt3DMap && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    tooltipCtx?.hideTooltip();
                                    necroticAudio.playSaveConfirm();
                                    onOpenCrypt3DMap();
                                  }}
                                  className="px-4 py-2.5 flex items-center justify-center gap-2 font-display text-xs font-extrabold tracking-[0.12em] bg-gradient-to-b from-[#16262b] via-[#0c1619] to-[#070d0f] border border-sky-400/75 text-sky-300 hover:text-white hover:border-sky-300 shadow-[0_0_18px_rgba(56,189,248,0.22)] cursor-pointer whitespace-nowrap shrink-0 transition-all"
                                >
                                  <Box className="w-4 h-4" />
                                  MAPA 3D (CRIPTA)
                                </button>
                              )}
                              <div className="relative shrink-0">
                                <NecroticEdgeSparks active variant="button" />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEnterChapters();
                                  }}
                                  className="relative px-7 py-2.5 flex items-center justify-center gap-2 font-display text-sm font-extrabold tracking-[0.16em] bg-gradient-to-b from-[#1d3126] via-[#101e17] to-[#08100c] border border-emerald-400/85 text-[#6effa8] hover:text-white hover:border-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.32),inset_0_1px_0_rgba(167,243,208,0.28)] cursor-pointer whitespace-nowrap shrink-0 transition-all"
                                >
                                  <Play className="w-4 h-4 fill-current" />
                                  JUGAR
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              {/* Right Scroll Arrow */}
              <button
                type="button"
                aria-label="Desplazar tomos a la derecha"
                onClick={() => scrollShelf(1)}
                className="z-20 ml-2 w-9 h-14 shrink-0 flex items-center justify-center bg-gradient-to-b from-[#1a241f] to-[#0a100d] border border-[#3d5247] text-[#5eff9d] hover:border-emerald-400 hover:text-white shadow-[0_8px_20px_rgba(0,0,0,0.9)] cursor-pointer transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Bottom Footer: (A)TRAS */}
            <div className="pt-4 flex items-center justify-between gap-4">
              <button
                ref={backBtnRef}
                type="button"
                aria-keyshortcuts="A"
                onPointerEnter={() => {
                  if (!backBtnRef.current || !tooltipCtx) return;
                  tooltipCtx.showTooltip({
                    title: 'Atrás',
                    description:
                      'Regresa al menú de Un jugador para cambiar de modo o perfil.',
                    placement: 'top',
                    rect: backBtnRef.current.getBoundingClientRect(),
                  });
                }}
                onPointerLeave={() => tooltipCtx?.hideTooltip()}
                onClick={handleBackAction}
                className="px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] bg-gradient-to-b from-[#1a221e] via-[#0e1411] to-[#080b0a] border border-[#3d5247] hover:border-emerald-400/80 text-[#5eff9d] hover:text-white shadow-[0_8px_22px_rgba(0,0,0,0.9)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <span className="text-emerald-300/80">(</span>
                <span className="text-white font-extrabold drop-shadow-[0_0_8px_rgba(255,255,255,0.7)]">
                  A
                </span>
                <span className="text-emerald-300/80">)</span>TRAS
              </button>

              {activeProfile && (
                <div className="text-xs text-emerald-100/60">
                  Comandante:{' '}
                  <span className="font-display font-bold text-[#5eff9d]">
                    {activeProfile.name}
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          /* Stage 2: Chapter Selection Screen matching image_8b20ce47.png */
          <motion.div
            key="campaign-chapters"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.3 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            className="relative z-10 flex-1 flex flex-col justify-between pt-20 sm:pt-24 pb-5 px-5 sm:px-10 pointer-events-auto overflow-hidden"
          >
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-6 sm:gap-10 items-center">
              {/* Left Column: Act Header, Difficulty Selector & Selected Chapter Description */}
              <div className="flex flex-col justify-center space-y-5 max-w-xl">
                <div className="flex items-start gap-4">
                  {/* Shield Crest */}
                  <div
                    className="w-16 h-20 shrink-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#1b2721] to-[#0a100d] border-2 shadow-[0_12px_28px_rgba(0,0,0,0.9)]"
                    style={{
                      borderColor: selectedAct.accentColor,
                      clipPath:
                        'polygon(0% 0%, 100% 0%, 100% 72%, 50% 100%, 0% 72%)',
                      boxShadow: `0 0 24px ${selectedAct.glowColor}`,
                    }}
                  >
                    <ActSigilIcon
                      sigil={selectedAct.sigil}
                      color={selectedAct.accentColor}
                    />
                  </div>

                  <div>
                    <div className="text-xs font-semibold tracking-[0.2em] uppercase text-amber-300/90">
                      Campaña de Avantasia
                    </div>
                    <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[0.12em] text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]">
                      {selectedAct.actNumber}
                    </h2>
                    <p className="text-sm text-emerald-100/75">
                      {selectedAct.subtitle}
                    </p>
                  </div>
                </div>

                {/* Difficulty Selector matching HARD v */}
                <div ref={diffContainerRef} className="relative w-64">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={diffMenuOpen}
                    onClick={() => {
                      necroticAudio.playClick();
                      setDiffMenuOpen((prev) => !prev);
                    }}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 bg-gradient-to-b from-[#1a2620] via-[#0e1612] to-[#080d0a] border border-emerald-400/65 hover:border-emerald-300 text-sm font-display font-bold tracking-wider text-white shadow-[0_10px_24px_rgba(0,0,0,0.85)] cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <DifficultyBadgeIcon difficulty={difficulty} />
                      <span>Dificultad: {difficulty}</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#5eff9d] transition-transform duration-150 ${
                        diffMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {diffMenuOpen && (
                    <ul
                      role="listbox"
                      aria-label="Selector de dificultad"
                      className="absolute left-0 right-0 mt-1.5 z-40 bg-[#080e0b] border border-emerald-400/70 shadow-[0_18px_36px_rgba(0,0,0,0.95)]"
                    >
                      {DIFFICULTIES.map((opt) => {
                        const active = opt.value === difficulty;
                        return (
                          <li key={opt.value}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={active}
                              onClick={() => {
                                necroticAudio.playClick();
                                setDifficulty(opt.value);
                                setDiffMenuOpen(false);
                              }}
                              className={`w-full px-3.5 py-2.5 flex items-start gap-2.5 text-left transition-colors cursor-pointer ${
                                active
                                  ? 'bg-emerald-950/90 text-white'
                                  : 'text-emerald-100/80 hover:bg-emerald-950/50 hover:text-[#5eff9d]'
                              }`}
                            >
                              <span className="mt-0.5 shrink-0">
                                <DifficultyBadgeIcon difficulty={opt.value} />
                              </span>
                              <span>
                                <span className="block font-display text-xs font-bold tracking-wide">
                                  {opt.value}
                                </span>
                                <span className="block text-[11px] text-emerald-100/55">
                                  {opt.hint}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Selected Chapter Description Card */}
                <div className="relative">
                  <NecroticEdgeSparks active variant="panel" />
                  <div
                    className="bg-gradient-to-b from-[#111915]/95 via-[#0a100d]/95 to-[#060908]/95 border border-emerald-500/35 shadow-[0_22px_50px_rgba(0,0,0,0.92)] backdrop-blur-md p-5 space-y-3"
                    style={{
                      clipPath:
                        'polygon(10px 0%, calc(100% - 10px) 0%, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0% calc(100% - 10px), 0% 10px)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-emerald-500/15">
                      <div>
                        <div className="text-[11px] font-semibold tracking-widest uppercase text-amber-300/90">
                          {selectedChapter.orderLabel}
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#5eff9d]">
                          {selectedChapter.title}
                        </h3>
                      </div>

                      {actProgress.completedByChapter[selectedChapter.id] && (
                        <div className="flex items-center gap-1.5 text-xs text-emerald-100/85 shrink-0">
                          <DifficultyBadgeIcon
                            difficulty={
                              actProgress.completedByChapter[selectedChapter.id]
                            }
                          />
                          <span>
                            {actProgress.completedByChapter[selectedChapter.id]}
                          </span>
                        </div>
                      )}
                    </div>

                    <p className="text-sm text-emerald-50/85 leading-relaxed">
                      {selectedChapter.description}
                    </p>

                    <div className="pt-2 border-t border-emerald-500/15 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-emerald-100/55">
                        {isSelectedChapterUnlocked
                          ? `Dificultad seleccionada: ${difficulty}`
                          : 'Completa el capítulo anterior para desbloquear'}
                      </span>
                      <div className="flex items-center gap-2">
                        {selectedAct.id === 'act-1' && onOpenCrypt3DMap && (
                          <button
                            type="button"
                            onClick={() => {
                              necroticAudio.playSaveConfirm();
                              onOpenCrypt3DMap();
                            }}
                            className="px-4 py-2 flex items-center gap-1.5 font-display text-xs font-extrabold tracking-[0.1em] border cursor-pointer bg-gradient-to-b from-[#16262b] to-[#091214] border-sky-400/80 text-sky-300 hover:text-white hover:border-sky-300 whitespace-nowrap shrink-0 transition-colors"
                          >
                            <Box className="w-3.5 h-3.5" />
                            EXPLORAR MAPA 3D
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!isSelectedChapterUnlocked}
                          onClick={() => {
                            necroticAudio.playSaveConfirm();
                            if (
                              selectedAct.id === 'act-1' &&
                              selectedChapter.kind === 'CINEMATICA' &&
                              onPlayCinematic
                            ) {
                              onPlayCinematic(
                                selectedAct.id,
                                selectedChapter,
                                selectedChapterIndex,
                                difficulty
                              );
                              return;
                            }
                            if (
                              selectedChapter.kind === 'CAPITULO' &&
                              onLaunchCampaignMission
                            ) {
                              onLaunchCampaignMission(
                                selectedAct.id,
                                selectedChapter,
                                selectedChapterIndex,
                                difficulty
                              );
                              return;
                            }
                            setActiveMission(selectedChapter);
                          }}
                          className={[
                            'px-5 py-2 flex items-center gap-2 font-display text-xs font-extrabold tracking-[0.12em] border transition-colors whitespace-nowrap shrink-0',
                            isSelectedChapterUnlocked
                              ? 'cursor-pointer bg-gradient-to-b from-[#1d3126] to-[#0a140f] border-emerald-400/85 text-[#5eff9d] hover:text-white hover:border-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.25)]'
                              : 'opacity-40 cursor-not-allowed bg-[#0b0f0d] border-[#29332d] text-emerald-100/40',
                          ].join(' ')}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          {selectedChapter.kind === 'CINEMATICA'
                            ? 'VER CINEMÁTICA'
                            : 'JUGAR CAPÍTULO'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Vertical Chapter List with Unlock States & Difficulty Icons */}
              <div className="h-full max-h-[540px] flex flex-col justify-center bg-[#060a08]/80 border border-emerald-500/25 shadow-[0_24px_60px_rgba(0,0,0,0.92)] backdrop-blur-md p-4 sm:p-5">
                <div className="pb-2.5 mb-2.5 border-b border-emerald-500/15 flex items-center justify-between">
                  <span className="font-display text-sm font-bold tracking-wider text-[#5eff9d]">
                    Capítulos del Acto
                  </span>
                  <span className="font-mono text-xs tabular-nums text-emerald-100/60">
                    {Object.keys(actProgress.completedByChapter).length}/
                    {selectedAct.chapters.length} completados
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto necrotic-scroll pr-1 space-y-1.5">
                  {selectedAct.chapters.map((chapter, idx) => {
                    const unlocked = idx <= actProgress.unlockedUpTo;
                    const completedDiff =
                      actProgress.completedByChapter[chapter.id];
                    const isSelected = chapter.id === selectedChapter.id;

                    return (
                      <button
                        key={chapter.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          if (!unlocked) return;
                          necroticAudio.playClick();
                          setSelectedChapterId(chapter.id);
                        }}
                        className={[
                          'w-full px-3.5 py-2.5 flex items-center gap-3.5 text-left border transition-all',
                          !unlocked
                            ? 'opacity-45 cursor-not-allowed bg-[#060908]/60 border-transparent'
                            : isSelected
                            ? 'cursor-pointer bg-gradient-to-r from-emerald-950/95 via-[#0f1d16] to-transparent border-emerald-400/80 shadow-[0_0_16px_rgba(52,211,153,0.18)]'
                            : 'cursor-pointer bg-[#090f0c]/60 border-transparent hover:border-emerald-500/40 hover:bg-emerald-950/35',
                        ].join(' ')}
                      >
                        {/* Status / Difficulty Icon beside chapter */}
                        <div
                          className={[
                            'w-9 h-9 shrink-0 flex items-center justify-center border',
                            !unlocked
                              ? 'bg-[#090c0b] border-[#26302b] text-emerald-100/35'
                              : completedDiff
                              ? getCompletedIconBoxClasses(completedDiff)
                              : 'bg-[#0c1410] border-[#33453b] text-emerald-200/75',
                          ].join(' ')}
                          title={
                            !unlocked
                              ? 'Capítulo bloqueado'
                              : completedDiff
                              ? `Completado en ${completedDiff}`
                              : 'Disponible'
                          }
                        >
                          {!unlocked ? (
                            <Lock className="w-4 h-4" />
                          ) : completedDiff ? (
                            <DifficultyBadgeIcon difficulty={completedDiff} />
                          ) : chapter.kind === 'CINEMATICA' ||
                            chapter.kind === 'INTERLUDIO' ? (
                            <Film className="w-4 h-4" />
                          ) : (
                            <CircleDot className="w-4 h-4" />
                          )}
                        </div>

                        {/* Order Label & Chapter Title */}
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-[11px] font-semibold tracking-wider uppercase ${
                              unlocked
                                ? 'text-amber-300/90'
                                : 'text-emerald-100/35'
                            }`}
                          >
                            {chapter.orderLabel}
                          </div>
                          <div
                            className={`font-display text-sm sm:text-base font-bold truncate ${
                              !unlocked
                                ? 'text-emerald-100/40'
                                : isSelected
                                ? 'text-[#5eff9d]'
                                : 'text-emerald-50 group-hover:text-white'
                            }`}
                          >
                            {chapter.title}
                          </div>
                        </div>

                        {completedDiff && (
                          <span className="text-[11px] font-medium text-emerald-100/65 shrink-0">
                            {completedDiff}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Difficulty Completion Legend */}
                <div className="pt-3 mt-2.5 border-t border-emerald-500/15 flex flex-wrap items-center justify-between gap-3 text-[11px] text-emerald-100/65">
                  <span>Iconos por dificultad completada:</span>
                  <div className="flex items-center gap-3.5">
                    <span className="flex items-center gap-1">
                      <DifficultyBadgeIcon difficulty="Fácil" />
                      Fácil
                    </span>
                    <span className="flex items-center gap-1">
                      <DifficultyBadgeIcon difficulty="Normal" />
                      Normal
                    </span>
                    <span className="flex items-center gap-1">
                      <DifficultyBadgeIcon difficulty="Difícil" />
                      Difícil
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Footer: (A)TRAS */}
            <div className="pt-3 flex items-center justify-between gap-4">
              <button
                ref={backBtnRef}
                type="button"
                aria-keyshortcuts="A"
                onPointerEnter={() => {
                  if (!backBtnRef.current || !tooltipCtx) return;
                  tooltipCtx.showTooltip({
                    title: 'Atrás',
                    description:
                      'Vuelve al estante de tomos para elegir otro acto de campaña.',
                    placement: 'top',
                    rect: backBtnRef.current.getBoundingClientRect(),
                  });
                }}
                onPointerLeave={() => tooltipCtx?.hideTooltip()}
                onClick={handleBackAction}
                className="px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] bg-gradient-to-b from-[#1a221e] via-[#0e1411] to-[#080b0a] border border-[#3d5247] hover:border-emerald-400/80 text-[#5eff9d] hover:text-white shadow-[0_8px_22px_rgba(0,0,0,0.9)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <span className="text-emerald-300/80">(</span>
                <span className="text-white font-extrabold drop-shadow-[0_0_8px_rgba(255,255,255,0.7)]">
                  A
                </span>
                <span className="text-emerald-300/80">)</span>TRAS
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Chapter Mission Overlay to allow completing & unlocking next chapters */}
      <AnimatePresence>
        {activeMission && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-md bg-gradient-to-b from-[#131d18] via-[#0a100d] to-[#050807] border border-emerald-400/60 shadow-[0_24px_64px_rgba(0,0,0,0.95)] p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-emerald-500/20">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest text-amber-300">
                    {selectedAct.actNumber} · {activeMission.orderLabel}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#5eff9d] mt-0.5">
                    {activeMission.title}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar misión"
                  onClick={() => {
                    necroticAudio.playClick();
                    setActiveMission(null);
                  }}
                  className="p-1.5 text-emerald-100/60 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-emerald-50/85 leading-relaxed">
                {activeMission.description}
              </p>

              <div className="px-3.5 py-2.5 bg-[#070b09] border border-[#2d3b34] flex items-center justify-between text-xs">
                <span className="text-emerald-100/70">Dificultad activa:</span>
                <span className="flex items-center gap-1.5 font-display font-bold text-[#5eff9d]">
                  <DifficultyBadgeIcon difficulty={difficulty} />
                  {difficulty}
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    setActiveMission(null);
                  }}
                  className="px-4 py-2 text-xs font-display font-semibold border border-[#3a4b42] text-emerald-100/80 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const idx = selectedAct.chapters.findIndex(
                      (c) => c.id === activeMission.id
                    );
                    handleCompleteChapter(activeMission, idx);
                  }}
                  className="px-4 py-2 flex items-center gap-1.5 text-xs font-display font-bold tracking-wide bg-emerald-950 border border-emerald-400/85 text-[#5eff9d] hover:text-white cursor-pointer transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Completar capítulo
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function getCompletedIconBoxClasses(difficulty: CampaignDifficulty): string {
  switch (difficulty) {
    case 'Fácil':
      return 'bg-emerald-950/75 border-emerald-400/65 text-emerald-300';
    case 'Normal':
      return 'bg-sky-950/75 border-sky-400/70 text-sky-300';
    case 'Difícil':
      return 'bg-amber-950/80 border-amber-400/85 text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.28)]';
  }
}

function DifficultyBadgeIcon({
  difficulty,
}: {
  difficulty: CampaignDifficulty;
}) {
  switch (difficulty) {
    case 'Fácil':
      return <Shield className="w-4 h-4 text-emerald-300" />;
    case 'Normal':
      return <Swords className="w-4 h-4 text-sky-300" />;
    case 'Difícil':
      return <Crown className="w-4 h-4 text-amber-300" />;
  }
}

function BookFiligree({
  color,
  flipped = false,
}: {
  color: string;
  flipped?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 80 42"
      aria-hidden="true"
      className={`w-14 h-7 opacity-80 ${flipped ? 'rotate-180' : ''}`}
    >
      <path
        d="M8 8 L24 8 L40 24 L56 8 L72 8 M18 16 L40 36 L62 16 M40 4 L40 32"
        fill="none"
        stroke={color}
        strokeOpacity="0.65"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="14" r="3" fill={color} fillOpacity="0.8" />
    </svg>
  );
}

function ActSigilIcon({
  sigil,
  color,
}: {
  sigil: CampaignAct['sigil'];
  color: string;
}) {
  switch (sigil) {
    case 'crown':
      return <Crown className="w-6 h-6" style={{ color }} />;
    case 'blade':
      return <Swords className="w-6 h-6" style={{ color }} />;
    case 'citadel':
      return <Shield className="w-6 h-6" style={{ color }} />;
    default:
      return (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none">
          <path
            d="M12 2 L19 9 L15 21 L9 21 L5 9 Z"
            stroke={color}
            strokeWidth="1.8"
          />
          <circle cx="12" cy="11" r="2.5" fill={color} />
        </svg>
      );
  }
}
