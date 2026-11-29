import { Search, Volume2, VolumeX } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadAssetManifest } from './assets/assetManifest';
import { necroticAudio } from './audio/necroticAudio';
import { CampaignCinematic } from './components/CampaignCinematic';
import { CampaignScreen } from './components/CampaignScreen';
import { ChainMenuGroup } from './components/ChainMenuGroup';
import { ChainPlateButton } from './components/ChainPlateButton';
import { Crypt3DMapViewer } from './components/Crypt3DMapViewer';
import { CustomMatchSetup } from './components/CustomMatchSetup';
import {
  GrimAchievementsScroll,
  type GrimAchievement,
} from './components/GrimAchievementsScroll';
import { MatchArena } from './components/MatchArena';
import { MatchLoadingScreen } from './components/MatchLoadingScreen';
import { MultiplayerWorkspace } from './components/MultiplayerWorkspace';
import { NecroticBackdrop } from './components/NecroticBackdrop';
import { NecroticCursor } from './components/NecroticCursor';
import { NecroticIntroVeil } from './components/NecroticIntroVeil';
import {
  TooltipProvider,
  useNecroticTooltip,
} from './components/NecroticTooltip';
import { OptionsDetailPanel } from './components/OptionsDetailPanel';
import { SinglePlayerWorkspace } from './components/SinglePlayerWorkspace';
import {
  buildCampaignMatchConfig,
  CAMPAIGN_ACTS,
  getActProgress,
  loadProfileCampaignProgress,
  pickHigherDifficulty,
  saveProfileCampaignProgress,
  type CampaignChapter,
  type CampaignDifficulty,
  type ProfileCampaignProgress,
} from './types/campaign';
import type { GameMap, MatchPlayerSlot } from './types/maps';
import {
  INITIAL_LAN_MATCHES,
  loadActiveProfileId,
  loadProfiles,
  saveActiveProfileId,
  saveProfiles,
  type LanMatch,
  type MultiplayerPanelMode,
  type PlayerProfile,
  type SinglePlayerView,
} from './types/profiles';
import {
  loadSavedSettings,
  persistSettings,
  settingsEqual,
  type AvantasiaSettings,
  type MenuScreen,
  type OptionsTab,
} from './types/menu';
import type { SavedSkirmish } from './types/saves';

export default function App() {
  return (
    <TooltipProvider>
      <AvantasiaMenuContent />
    </TooltipProvider>
  );
}

function AvantasiaMenuContent() {
  const [screen, setScreen] = useState<MenuScreen>('MAIN');
  const [optionsTab, setOptionsTab] = useState<OptionsTab>('GAMEPLAY');
  const [singleView, setSingleView] = useState<SinglePlayerView | null>(null);
  const [activeMatch, setActiveMatch] = useState<{
    map: GameMap;
    slots: MatchPlayerSlot[];
    initialSave?: SavedSkirmish | null;
    isMultiplayer?: boolean;
  } | null>(null);
  const [activeCampaignMission, setActiveCampaignMission] = useState<{
    actId: string;
    chapter: CampaignChapter;
    chapterIndex: number;
    difficulty: CampaignDifficulty;
  } | null>(null);
  const [activeCinematicContext, setActiveCinematicContext] = useState<{
    actId: string;
    chapter: CampaignChapter;
    chapterIndex: number;
    difficulty: CampaignDifficulty;
  } | null>(null);

  const [profiles, setProfiles] = useState<PlayerProfile[]>(() =>
    loadProfiles()
  );
  const [activeProfileId, setActiveProfileId] = useState<string | null>(() => {
    const savedId = loadActiveProfileId();
    const existing = loadProfiles();
    return existing.some((p) => p.id === savedId) ? savedId : null;
  });
  const [showProfilePanel, setShowProfilePanel] = useState<boolean>(false);
  const [campaignProgress, setCampaignProgress] =
    useState<ProfileCampaignProgress>(() =>
      loadProfileCampaignProgress(loadActiveProfileId())
    );

  const [multiPanelMode, setMultiPanelMode] =
    useState<MultiplayerPanelMode>('BROWSE');
  const [lanPlayerName, setLanPlayerName] = useState<string>(() => {
    const savedId = loadActiveProfileId();
    const existing = loadProfiles();
    const active = existing.find((p) => p.id === savedId);
    return active?.name ?? 'Comandante';
  });
  const [lanMatches, setLanMatches] = useState<LanMatch[]>(INITIAL_LAN_MATCHES);
  const [selectedLanMatchId, setSelectedLanMatchId] = useState<string | null>(
    INITIAL_LAN_MATCHES[0]?.id ?? null
  );
  const [multiJoinNotice, setMultiJoinNotice] = useState<string | null>(null);

  const audioBtnRef = useRef<HTMLButtonElement | null>(null);
  const profileBtnRef = useRef<HTMLButtonElement | null>(null);
  const tooltipCtx = useNecroticTooltip();

  const [savedSettings, setSavedSettings] = useState<AvantasiaSettings>(() =>
    loadSavedSettings()
  );
  const [draftSettings, setDraftSettings] = useState<AvantasiaSettings>(() =>
    loadSavedSettings()
  );
  const [justSaved, setJustSaved] = useState(false);
  const [isResolutionFading, setIsResolutionFading] = useState(false);
  const [resolutionFadeKey, setResolutionFadeKey] = useState(0);
  const resolutionFadeTimersRef = useRef<{ mid?: number; end?: number }>({});
  const [audioStarted, setAudioStarted] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [introKey, setIntroKey] = useState(0);
  const [unlockedAchievementIds, setUnlockedAchievementIds] = useState<
    string[]
  >(() => {
    try {
      const raw = window.localStorage.getItem('avantasia_achievements_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as string[];
      }
    } catch {
      // Ignore storage errors
    }
    return ['awakening', 'chains'];
  });

  const unlockAchievement = useCallback((id: string) => {
    setUnlockedAchievementIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        window.localStorage.setItem(
          'avantasia_achievements_v1',
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const grimAchievements = useMemo<GrimAchievement[]>(
    () => [
      {
        id: 'awakening',
        title: 'Sello del Despertar',
        mission: 'Prólogo · Alzamiento del Trono',
        lore: 'Invocaste los primeros susurros de la necrópolis al cruzar el umbral de Avantasia.',
        unlocked: unlockedAchievementIds.includes('awakening'),
        sigil: 'crown',
      },
      {
        id: 'chains',
        title: 'Pacto de las Cadenas',
        mission: 'Misión · Ecos del Hierro Oscuro',
        lore: 'Dominaste las cadenas rúnicas que atan las almas caídas a la voluntad de la ciudadela.',
        unlocked: unlockedAchievementIds.includes('chains'),
        sigil: 'chains',
      },
      {
        id: 'bastion',
        title: 'Caída del Bastión Pálido',
        mission: 'Campaña · El Asedio Inicial',
        lore: 'Lidera la marcha de la Legión en la primera misión de campaña para grabar esta medalla.',
        unlocked: unlockedAchievementIds.includes('bastion'),
        sigil: 'citadel',
      },
      {
        id: 'skirmish',
        title: 'Señor de la Escaramuza',
        mission: 'Escaramuza · Contienda Táctica',
        lore: 'Despliega tus fuerzas en una batalla de escaramuza contra la inteligencia enemiga.',
        unlocked: unlockedAchievementIds.includes('skirmish'),
        sigil: 'blade',
      },
    ],
    [unlockedAchievementIds]
  );

  const activeSettings = screen === 'OPTIONS' ? draftSettings : savedSettings;
  const hasUnsavedChanges = useMemo(
    () => !settingsEqual(draftSettings, savedSettings),
    [draftSettings, savedSettings]
  );

  // Sync audio parameters live
  useEffect(() => {
    necroticAudio.updateSettings({
      sfxEnabled: activeSettings.sound.sfxEnabled,
      sfxVolume: activeSettings.sound.sfxVolume,
      ambientEnabled: activeSettings.sound.ambientEnabled,
      ambientVolume: activeSettings.sound.ambientVolume,
      environmentEffectsEnabled: activeSettings.sound.environmentEffectsEnabled,
      musicEnabled: activeSettings.sound.musicEnabled,
      musicVolume: activeSettings.sound.musicVolume,
      backgroundAudio: activeSettings.sound.backgroundAudio,
    });
  }, [activeSettings.sound]);

  // Respect backgroundAudio setting when tab loses/gains visibility
  useEffect(() => {
    const onVisibilityChange = () => {
      necroticAudio.handleVisibilityChange(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Discover available .png / .jpg / .mp3 assets on startup
  useEffect(() => {
    void loadAssetManifest();
  }, []);

  // Switch background .mp3 music track cleanly between menu, cinematic and match
  useEffect(() => {
    if (screen === 'EXIT' || screen === 'CAMPAIGN_CINEMATIC') {
      necroticAudio.stopMusicTrack();
      return;
    }
    if (screen === 'MATCH' && activeMatch) {
      const firstRace = activeMatch.slots[0]?.race;
      necroticAudio.playMusicTrack(
        firstRace === 'Humanos' ? 'battle_human' : 'battle_undead'
      );
      return;
    }
    necroticAudio.playMusicTrack('menu');
  }, [activeMatch, screen]);

  // Unlock Web Audio API on first user gesture
  useEffect(() => {
    const unlock = () => {
      necroticAudio.unlockAndStart();
      setAudioStarted(true);
    };

    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [activeProfileId, profiles]
  );
  const hasActiveProfile = Boolean(activeProfile && profiles.length > 0);

  const handleCreateProfile = useCallback(
    (name: string): PlayerProfile | null => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const created: PlayerProfile = {
        id: `prof-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        createdAt: new Date().toISOString(),
        campaignProgress: 'Acto I · Capítulo 1',
      };
      const next = [...profiles, created];
      setProfiles(next);
      saveProfiles(next);
      return created;
    },
    [profiles]
  );

  useEffect(() => {
    setCampaignProgress(loadProfileCampaignProgress(activeProfileId));
  }, [activeProfileId]);

  const handleCampaignProgressChange = useCallback(
    (nextProgress: ProfileCampaignProgress, summaryLabel?: string) => {
      setCampaignProgress(nextProgress);
      if (summaryLabel && activeProfileId) {
        setProfiles((prev) => {
          const updated = prev.map((p) =>
            p.id === activeProfileId
              ? { ...p, campaignProgress: summaryLabel }
              : p
          );
          saveProfiles(updated);
          return updated;
        });
      }
    },
    [activeProfileId]
  );

  const markCampaignChapterCompleted = useCallback(
    (
      actId: string,
      chapter: CampaignChapter,
      chapterIndex: number,
      difficulty: CampaignDifficulty
    ) => {
      const act = CAMPAIGN_ACTS.find((a) => a.id === actId);
      if (!act) return;
      const currentActProg = getActProgress(campaignProgress, actId);
      const prevDifficulty = currentActProg.completedByChapter[chapter.id];
      const nextDifficulty = pickHigherDifficulty(prevDifficulty, difficulty);
      const nextUnlocked = Math.min(
        act.chapters.length - 1,
        Math.max(currentActProg.unlockedUpTo, chapterIndex + 1)
      );

      const updatedProgress: ProfileCampaignProgress = {
        ...campaignProgress,
        [actId]: {
          unlockedUpTo: nextUnlocked,
          completedByChapter: {
            ...currentActProg.completedByChapter,
            [chapter.id]: nextDifficulty,
          },
        },
      };

      saveProfileCampaignProgress(activeProfileId, updatedProgress);
      const nextChapter = act.chapters[nextUnlocked];
      const summaryLabel = `${act.actNumber} · ${nextChapter.orderLabel}`;
      handleCampaignProgressChange(updatedProgress, summaryLabel);

      if (actId === 'act-1' && chapter.kind === 'CAPITULO') {
        unlockAchievement('bastion');
      }
    },
    [
      activeProfileId,
      campaignProgress,
      handleCampaignProgressChange,
      unlockAchievement,
    ]
  );

  const handleSelectProfile = useCallback(
    (id: string) => {
      const target = profiles.find((p) => p.id === id);
      if (!target) return;
      setActiveProfileId(id);
      saveActiveProfileId(id);
      setLanPlayerName(target.name);
      setShowProfilePanel(false);
    },
    [profiles]
  );

  const handleDeleteProfile = useCallback(
    (id: string) => {
      const next = profiles.filter((p) => p.id !== id);
      setProfiles(next);
      saveProfiles(next);
      if (activeProfileId === id) {
        setActiveProfileId(null);
        saveActiveProfileId(null);
        setShowProfilePanel(true);
      }
      if (next.length === 0) {
        setShowProfilePanel(true);
      }
    },
    [activeProfileId, profiles]
  );

  const handleCreateLanMatch = useCallback(
    (matchData: Omit<LanMatch, 'id' | 'seed'>) => {
      const nextMatch: LanMatch = {
        ...matchData,
        id: `lan-${Date.now()}`,
        seed: lanMatches.length + 1,
      };
      setLanMatches((prev) => [nextMatch, ...prev]);
      setSelectedLanMatchId(nextMatch.id);
      setMultiPanelMode('BROWSE');
      setMultiJoinNotice(`Sala "${nextMatch.name}" creada y visible en Red Local.`);
    },
    [lanMatches.length]
  );

  const handleJoinSelectedMatch = useCallback(() => {
    const match = lanMatches.find((m) => m.id === selectedLanMatchId);
    if (!match) return;
    const nick = lanPlayerName.trim() || 'Comandante';
    necroticAudio.playSaveConfirm();
    setMultiJoinNotice(
      `Conectando a "${match.name}" como ${nick} (${match.mapName})...`
    );
  }, [lanMatches, lanPlayerName, selectedLanMatchId]);

  const navigateWithChains = useCallback(
    (nextScreen: MenuScreen) => {
      necroticAudio.unlockAndStart();
      setAudioStarted(true);
      necroticAudio.playChainTransition('pull_out');
      if (nextScreen === 'SINGLE_PLAYER') {
        setShowProfilePanel(profiles.length === 0 || !activeProfileId);
        setSingleView(null);
      }
      if (nextScreen === 'MULTIPLAYER') {
        setMultiPanelMode('BROWSE');
        setMultiJoinNotice(null);
        if (activeProfile) {
          setLanPlayerName(activeProfile.name);
        }
      }
      setScreen(nextScreen);
    },
    [activeProfile, activeProfileId, profiles.length]
  );

  const handleOpenOptions = useCallback(() => {
    setDraftSettings(structuredClone(savedSettings));
    setJustSaved(false);
    setOptionsTab('GAMEPLAY');
    navigateWithChains('OPTIONS');
  }, [navigateWithChains, savedSettings]);

  useEffect(() => {
    const timers = resolutionFadeTimersRef.current;
    return () => {
      if (timers.mid !== undefined) window.clearTimeout(timers.mid);
      if (timers.end !== undefined) window.clearTimeout(timers.end);
    };
  }, []);

  const triggerResolutionFadeTransition = useCallback(
    (onMidpointApply: () => void) => {
      if (resolutionFadeTimersRef.current.mid !== undefined) {
        window.clearTimeout(resolutionFadeTimersRef.current.mid);
      }
      if (resolutionFadeTimersRef.current.end !== undefined) {
        window.clearTimeout(resolutionFadeTimersRef.current.end);
      }

      setIsResolutionFading(true);
      setResolutionFadeKey((k) => k + 1);

      resolutionFadeTimersRef.current.mid = window.setTimeout(() => {
        onMidpointApply();
      }, 250);

      resolutionFadeTimersRef.current.end = window.setTimeout(() => {
        setIsResolutionFading(false);
      }, 500);
    },
    []
  );

  const handleAcceptOptions = useCallback(() => {
    if (!hasUnsavedChanges) return;
    const nextSnapshot = structuredClone(draftSettings);
    const needsBlackFade = hasResolutionOrScaleChange(
      savedSettings,
      nextSnapshot
    );

    if (needsBlackFade) {
      necroticAudio.playClick();
      triggerResolutionFadeTransition(() => {
        persistSettings(nextSnapshot);
        setSavedSettings(nextSnapshot);
        setJustSaved(true);
        necroticAudio.playSaveConfirm();
      });
      return;
    }

    persistSettings(nextSnapshot);
    setSavedSettings(nextSnapshot);
    setJustSaved(true);
    necroticAudio.playSaveConfirm();
  }, [
    draftSettings,
    hasUnsavedChanges,
    savedSettings,
    triggerResolutionFadeTransition,
  ]);

  const handleCancelOptions = useCallback(() => {
    setDraftSettings(structuredClone(savedSettings));
    setJustSaved(false);
    navigateWithChains('MAIN');
  }, [navigateWithChains, savedSettings]);

  const handleExitGame = useCallback(() => {
    necroticAudio.playChainTransition('pull_out');
    necroticAudio.stopNecroticAmbience();
    setScreen('EXIT');
    try {
      window.close();
    } catch {
      // Browsers prevent window.close() on tabs not opened via script;
      // the EXIT screen renders a complete shutdown state.
    }
  }, []);

  const handleReopenGame = useCallback(() => {
    necroticAudio.unlockAndStart();
    if (savedSettings.sound.ambientEnabled) {
      necroticAudio.startNecroticAmbience();
    }
    setAudioStarted(true);
    setIntroKey((k) => k + 1);
    setShowIntro(true);
    necroticAudio.playChainTransition('deploy_in');
    setScreen('MAIN');
  }, [savedSettings.sound.ambientEnabled]);

  const toggleAmbientMute = useCallback(() => {
    const nextEnabled = !activeSettings.sound.ambientEnabled;
    necroticAudio.unlockAndStart();
    setAudioStarted(true);
    necroticAudio.playClick();

    const updatedSaved: AvantasiaSettings = {
      ...savedSettings,
      sound: { ...savedSettings.sound, ambientEnabled: nextEnabled },
    };
    const updatedDraft: AvantasiaSettings = {
      ...draftSettings,
      sound: { ...draftSettings.sound, ambientEnabled: nextEnabled },
    };

    setSavedSettings(updatedSaved);
    setDraftSettings(updatedDraft);
    persistSettings(updatedSaved);
  }, [activeSettings.sound.ambientEnabled, draftSettings, savedSettings]);

  // Keyboard hotkeys matching exact white-highlighted letters per screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        screen === 'MATCH' ||
        screen === 'MATCH_LOADING' ||
        screen === 'CAMPAIGN_CINEMATIC' ||
        screen === 'CAMPAIGN_MAP_3D'
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        // Allow Escape out of inputs, ignore letter shortcuts while typing
        if (e.key !== 'Escape') return;
      }

      const key = e.key.toLowerCase();

      if (screen === 'MAIN') {
        if (key === 'u') {
          e.preventDefault();
          necroticAudio.playClick();
          navigateWithChains('SINGLE_PLAYER');
        } else if (key === 'm') {
          e.preventDefault();
          necroticAudio.playClick();
          navigateWithChains('MULTIPLAYER');
        } else if (key === 'o') {
          e.preventDefault();
          necroticAudio.playClick();
          handleOpenOptions();
        } else if (key === 's') {
          e.preventDefault();
          necroticAudio.playClick();
          handleExitGame();
        }
      } else if (screen === 'OPTIONS') {
        if (key === 'j') {
          e.preventDefault();
          necroticAudio.playClick();
          setOptionsTab('GAMEPLAY');
        } else if (key === 'v') {
          e.preventDefault();
          necroticAudio.playClick();
          setOptionsTab('VIDEO');
        } else if (key === 's') {
          e.preventDefault();
          necroticAudio.playClick();
          setOptionsTab('SOUND');
        } else if (key === 'a') {
          if (hasUnsavedChanges) {
            e.preventDefault();
            handleAcceptOptions();
          }
        } else if (key === 'c' || key === 'escape') {
          e.preventDefault();
          necroticAudio.playClick();
          handleCancelOptions();
        }
      } else if (screen === 'SINGLE_PLAYER') {
        if (key === 'c' && hasActiveProfile) {
          e.preventDefault();
          necroticAudio.playClick();
          setSingleView(null);
          setShowProfilePanel(false);
          navigateWithChains('CAMPAIGN');
        } else if (key === 'g' && hasActiveProfile) {
          e.preventDefault();
          necroticAudio.playClick();
          setSingleView('LOAD_GAME');
          setShowProfilePanel(false);
        } else if (key === 'r' && hasActiveProfile) {
          e.preventDefault();
          necroticAudio.playClick();
          setSingleView('REPLAYS');
          setShowProfilePanel(false);
        } else if (key === 'p' && hasActiveProfile) {
          e.preventDefault();
          necroticAudio.playClick();
          setSingleView('CUSTOM_CAMPAIGN');
          setShowProfilePanel(false);
        } else if (key === 'n' && hasActiveProfile) {
          e.preventDefault();
          necroticAudio.playClick();
          setSingleView(null);
          setShowProfilePanel(false);
          navigateWithChains('CUSTOM_SKIRMISH');
        } else if (key === 'a' || key === 'escape') {
          e.preventDefault();
          necroticAudio.playClick();
          navigateWithChains('MAIN');
        }
      } else if (screen === 'MULTIPLAYER' && multiPanelMode !== 'CREATE_GAME') {
        if (key === 'c') {
          e.preventDefault();
          necroticAudio.playClick();
          setMultiPanelMode('LOAD_GAME');
          setMultiJoinNotice(null);
        } else if (key === 'e') {
          e.preventDefault();
          necroticAudio.playClick();
          setMultiPanelMode('CREATE_GAME');
          setMultiJoinNotice(null);
        } else if (
          key === 'u' &&
          multiPanelMode === 'BROWSE' &&
          selectedLanMatchId
        ) {
          e.preventDefault();
          handleJoinSelectedMatch();
        } else if (key === 'a' || key === 'escape') {
          e.preventDefault();
          necroticAudio.playClick();
          navigateWithChains('MAIN');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleAcceptOptions,
    handleCancelOptions,
    handleExitGame,
    handleJoinSelectedMatch,
    handleOpenOptions,
    hasActiveProfile,
    hasUnsavedChanges,
    multiPanelMode,
    navigateWithChains,
    screen,
    selectedLanMatchId,
  ]);

  const handleDraftChange = (next: AvantasiaSettings) => {
    setJustSaved(false);
    setDraftSettings(next);
  };

  if (screen === 'EXIT') {
    return (
      <>
        <NecroticCursor />
        <main className="relative w-screen h-screen bg-[#030504] flex flex-col items-center justify-center p-6 text-center select-none">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45 }}
            className="max-w-md space-y-5"
          >
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[0.18em] text-[#5eff9d] drop-shadow-[0_0_24px_rgba(74,222,128,0.35)]">
              AVANTASIA
            </h1>
            <p className="text-sm text-emerald-100/65 leading-relaxed">
              Sesión finalizada. Las puertas de la necrópolis se han cerrado.
            </p>
            <button
              type="button"
              onClick={handleReopenGame}
              className="px-6 py-2.5 font-display text-sm font-semibold tracking-wider bg-gradient-to-b from-[#1a2820] to-[#0a110d] border border-emerald-400/60 text-[#5eff9d] hover:border-emerald-300 hover:text-white transition-colors cursor-pointer"
            >
              Volver a entrar
            </button>
          </motion.div>
        </main>
      </>
    );
  }

  if (screen === 'CAMPAIGN_CINEMATIC' && activeCinematicContext) {
    return (
      <>
        <NecroticCursor />
        <CampaignCinematic
          subtitlesEnabled={savedSettings.sound.subtitlesEnabled}
          onComplete={() => {
            const { actId, chapter, chapterIndex, difficulty } =
              activeCinematicContext;
            markCampaignChapterCompleted(
              actId,
              chapter,
              chapterIndex,
              difficulty
            );

            const act = CAMPAIGN_ACTS.find((a) => a.id === actId);
            const chapterOne = act?.chapters[1];
            setActiveCinematicContext(null);

            if (actId === 'act-1') {
              setScreen('CAMPAIGN_MAP_3D');
            } else if (chapterOne && chapterOne.kind === 'CAPITULO') {
              const config = buildCampaignMatchConfig({
                actId,
                chapter: chapterOne,
                difficulty,
                playerName: activeProfile?.name ?? 'Rey Caído',
              });
              setActiveCampaignMission({
                actId,
                chapter: chapterOne,
                chapterIndex: 1,
                difficulty,
              });
              setActiveMatch(config);
              setScreen('MATCH_LOADING');
            } else {
              setScreen('CAMPAIGN');
            }
          }}
          onCancel={() => {
            setActiveCinematicContext(null);
            setScreen('CAMPAIGN');
          }}
        />
      </>
    );
  }

  if (screen === 'CAMPAIGN_MAP_3D') {
    return (
      <>
        <NecroticCursor />
        <Crypt3DMapViewer
          settings={savedSettings}
          onSettingsChange={(next) => {
            const nextSnapshot = structuredClone(next);
            persistSettings(nextSnapshot);
            setSavedSettings(nextSnapshot);
            setDraftSettings(structuredClone(nextSnapshot));
          }}
          onBack={() => navigateWithChains('CAMPAIGN')}
        />
        <ResolutionFadeOverlay
          active={isResolutionFading}
          fadeKey={resolutionFadeKey}
        />
      </>
    );
  }

  if (screen === 'MATCH_LOADING' && activeMatch) {
    return (
      <>
        <NecroticCursor />
        <MatchLoadingScreen
          map={activeMatch.map}
          slots={activeMatch.slots}
          onComplete={() => setScreen('MATCH')}
        />
        <ResolutionFadeOverlay
          active={isResolutionFading}
          fadeKey={resolutionFadeKey}
        />
      </>
    );
  }

  if (screen === 'MATCH' && activeMatch) {
    return (
      <>
        <NecroticCursor />
        <MatchArena
          map={activeMatch.map}
          slots={activeMatch.slots}
          settings={savedSettings}
          activeProfileId={activeProfileId}
          initialSave={activeMatch.initialSave ?? null}
          isMultiplayer={Boolean(activeMatch.isMultiplayer)}
          onSettingsChange={(next) => {
            const nextSnapshot = structuredClone(next);
            const needsBlackFade = hasResolutionOrScaleChange(
              savedSettings,
              nextSnapshot
            );
            if (needsBlackFade) {
              triggerResolutionFadeTransition(() => {
                persistSettings(nextSnapshot);
                setSavedSettings(nextSnapshot);
                setDraftSettings(structuredClone(nextSnapshot));
              });
              return;
            }
            persistSettings(nextSnapshot);
            setSavedSettings(nextSnapshot);
            setDraftSettings(structuredClone(nextSnapshot));
          }}
          onExitMatch={(outcome) => {
            if (activeCampaignMission) {
              if (outcome === 'VICTORY') {
                markCampaignChapterCompleted(
                  activeCampaignMission.actId,
                  activeCampaignMission.chapter,
                  activeCampaignMission.chapterIndex,
                  activeCampaignMission.difficulty
                );
              }
              setActiveCampaignMission(null);
              setActiveMatch(null);
              navigateWithChains('CAMPAIGN');
              return;
            }
            setActiveMatch(null);
            navigateWithChains('CUSTOM_SKIRMISH');
          }}
          onExitProgram={() => {
            setActiveCampaignMission(null);
            setActiveMatch(null);
            handleExitGame();
          }}
        />
        <ResolutionFadeOverlay
          active={isResolutionFading}
          fadeKey={resolutionFadeKey}
        />
      </>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none">
      <NecroticCursor />
      {/* Living necrotic background */}
      <NecroticBackdrop
        particleDensity={activeSettings.video.particleDensity}
        lightingQuality={activeSettings.video.lightingQuality}
        brightness={activeSettings.video.brightness}
        activeMood={screen === 'OPTIONS' ? optionsTab : 'DEFAULT'}
      />

      {/* Top HUD: Title Wordmark (top-left) + Ambient Audio Control (top-right) */}
      <motion.header
        key={`header-${introKey}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.95, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-20 flex items-start justify-between px-6 sm:px-10 pt-5 sm:pt-7 pointer-events-none"
      >
        <div className="pointer-events-auto">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[0.2em] text-transparent bg-clip-text bg-gradient-to-b from-[#eafff2] via-[#75ffaa] to-[#16a34a] drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)]">
            AVANTASIA
          </h1>
          <div className="mt-1.5 h-[2px] w-48 sm:w-64 bg-gradient-to-r from-emerald-400/80 via-emerald-500/35 to-transparent" />
        </div>

        <button
          ref={audioBtnRef}
          type="button"
          onClick={toggleAmbientMute}
          onPointerEnter={() => {
            if (!audioBtnRef.current || !tooltipCtx) return;
            tooltipCtx.showTooltip({
              title: 'Ambiente necrótico',
              description:
                'Invoca o silencia el flujo constante de magia necrótica que envuelve la ciudadela.',
              placement: 'bottom',
              rect: audioBtnRef.current.getBoundingClientRect(),
            });
          }}
          onPointerLeave={() => tooltipCtx?.hideTooltip()}
          aria-label={
            activeSettings.sound.ambientEnabled
              ? 'Silenciar magia necrótica'
              : 'Activar magia necrótica'
          }
          className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 bg-[#0b110e]/85 border border-emerald-500/35 hover:border-emerald-400/75 text-xs font-medium text-emerald-200 hover:text-white transition-colors cursor-pointer backdrop-blur-sm shadow-[0_6px_18px_rgba(0,0,0,0.7)]"
        >
          {activeSettings.sound.ambientEnabled ? (
            <Volume2 className="w-4 h-4 text-[#5eff9d]" />
          ) : (
            <VolumeX className="w-4 h-4 text-emerald-100/45" />
          )}
          <span className="hidden sm:inline whitespace-nowrap shrink-0">
            {!audioStarted && activeSettings.sound.ambientEnabled
              ? 'Activar sonido'
              : activeSettings.sound.ambientEnabled
              ? 'Ambiente necrótico'
              : 'Sonido silenciado'}
          </span>
        </button>
      </motion.header>

      {/* Bottom-Left Menu & Active Submenu Detail Layout (hidden during full-screen Campaign or Custom Match Setup) */}
      {screen !== 'CAMPAIGN' &&
      screen !== 'CUSTOM_SKIRMISH' &&
      !(screen === 'MULTIPLAYER' && multiPanelMode === 'CREATE_GAME') ? (
        <motion.main
          key={`main-${introKey}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.0, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-x-0 bottom-0 z-20 flex flex-col lg:flex-row lg:items-end justify-start gap-6 sm:gap-10 pb-7 sm:pb-11 pr-6 sm:pr-10 pointer-events-none"
          style={{
            transform: `scale(${savedSettings.video.uiScale / 100})`,
            transformOrigin: 'bottom left',
          }}
        >
        {/* Left column: Chain-hauled menu buttons */}
        <nav
          aria-label="Menú principal de Avantasia"
          className="pointer-events-auto shrink-0"
        >
          <AnimatePresence
            mode="wait"
            onExitComplete={() => {
              necroticAudio.playChainTransition('deploy_in');
            }}
          >
            {screen === 'MAIN' && (
              <ChainMenuGroup key="menu-main">
                {/* Group 1: 3 primary buttons */}
                <div className="flex flex-col gap-2.5">
                  <ChainPlateButton
                    label="Un jugador"
                    hotkey="U"
                    hotkeyMode="prefix"
                    tooltip="Comanda tus legiones en solitario a través de campañas sombrías o escaramuzas tácticas."
                    onClick={() => navigateWithChains('SINGLE_PLAYER')}
                  />
                  <ChainPlateButton
                    label="Multijugador"
                    hotkey="M"
                    hotkeyMode="prefix"
                    tooltip="Desafía a otros señores de la guerra en contiendas de red local o salas arcanas."
                    onClick={() => navigateWithChains('MULTIPLAYER')}
                  />
                  <ChainPlateButton
                    label="Opciones"
                    hotkey="O"
                    hotkeyMode="prefix"
                    tooltip="Calibra los encantamientos visuales, la cámara y los ecos de la necrópolis."
                    onClick={handleOpenOptions}
                  />
                </div>

                {/* Group 2: Bottom Salir button */}
                <div className="mt-7 pt-4 border-t border-emerald-500/20 w-full">
                  <ChainPlateButton
                    label="Salir"
                    hotkey="S"
                    hotkeyMode="prefix"
                    variant="secondary"
                    tooltip="Sella las puertas de Avantasia y abandona el dominio de los no-muertos."
                    onClick={handleExitGame}
                  />
                </div>
              </ChainMenuGroup>
            )}

            {screen === 'OPTIONS' && (
              <ChainMenuGroup key="menu-options">
                {/* Group 1: 3 category buttons */}
                <div className="flex flex-col gap-2.5">
                  <ChainPlateButton
                    label="(J)ugabilidad"
                    hotkey="J"
                    hotkeyMode="parentheses"
                    active={optionsTab === 'GAMEPLAY'}
                    tooltip="Ajusta el pulso táctico de la cámara, la velocidad del tiempo y el control de huestes."
                    onClick={() => setOptionsTab('GAMEPLAY')}
                  />
                  <ChainPlateButton
                    label="(V)ideo"
                    hotkey="V"
                    hotkeyMode="parentheses"
                    active={optionsTab === 'VIDEO'}
                    tooltip="Moldea la resolución, las sombras necróticas, las partículas y la escala del reino."
                    onClick={() => setOptionsTab('VIDEO')}
                  />
                  <ChainPlateButton
                    label="(S)onido"
                    hotkey="S"
                    hotkeyMode="parentheses"
                    active={optionsTab === 'SOUND'}
                    tooltip="Regula el murmullo de la magia necrótica, las cadenas y las voces de batalla."
                    onClick={() => setOptionsTab('SOUND')}
                  />
                </div>

                {/* Group 2: 2 action buttons */}
                <div className="mt-7 pt-4 border-t border-emerald-500/20 flex flex-col gap-2.5 w-full">
                  <ChainPlateButton
                    label="(A)ceptar"
                    hotkey="A"
                    hotkeyMode="parentheses"
                    disabled={!hasUnsavedChanges}
                    tooltip={
                      hasUnsavedChanges
                        ? 'Consagra y guarda los nuevos ajustes arcanos de forma permanente.'
                        : 'Graba primero un cambio en las runas de configuración para sellar este pacto.'
                    }
                    onClick={handleAcceptOptions}
                  />
                  <ChainPlateButton
                    label="(C)ancelar"
                    hotkey="C"
                    hotkeyMode="parentheses"
                    variant="secondary"
                    tooltip="Deshace cualquier cambio no sellado y regresa al umbral principal."
                    onClick={handleCancelOptions}
                  />
                </div>
              </ChainMenuGroup>
            )}

            {screen === 'SINGLE_PLAYER' && (
              <ChainMenuGroup key="menu-single">
                {/* Active Profile bar with magnifying glass toggle */}
                <div className="w-64 sm:w-72 mb-3.5 px-3.5 py-2 flex items-center justify-between gap-2 bg-gradient-to-b from-[#17201c]/95 to-[#0b100e]/95 border border-emerald-500/35 shadow-[0_8px_20px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(134,239,172,0.12)]">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-widest text-emerald-200/45">
                      Perfil activo
                    </div>
                    <div
                      className={`font-display text-sm font-bold truncate ${
                        activeProfile
                          ? 'text-[#5eff9d]'
                          : 'text-amber-300/85'
                      }`}
                    >
                      {activeProfile ? activeProfile.name : 'Sin perfil'}
                    </div>
                  </div>

                  <button
                    ref={profileBtnRef}
                    type="button"
                    aria-label="Menú de perfil"
                    aria-pressed={showProfilePanel}
                    onPointerEnter={() => {
                      if (!profileBtnRef.current || !tooltipCtx) return;
                      tooltipCtx.showTooltip({
                        title: 'Menú de perfil',
                        description:
                          'Este menú te permite seleccionar el perfil que utilizas en las campañas de un jugador.',
                        placement: 'right',
                        rect: profileBtnRef.current.getBoundingClientRect(),
                      });
                    }}
                    onPointerLeave={() => tooltipCtx?.hideTooltip()}
                    onClick={() => {
                      necroticAudio.playClick();
                      if (!hasActiveProfile) {
                        setShowProfilePanel(true);
                        return;
                      }
                      setShowProfilePanel((prev) => !prev);
                    }}
                    className={`w-9 h-9 shrink-0 flex items-center justify-center border transition-colors cursor-pointer ${
                      showProfilePanel
                        ? 'bg-emerald-950 border-emerald-400 text-[#5eff9d] shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                        : 'bg-gradient-to-b from-[#1c2822] to-[#0b110e] border-[#3d5247] text-emerald-200 hover:border-emerald-400/80 hover:text-white'
                    }`}
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  <ChainPlateButton
                    label="Campaña"
                    hotkey="C"
                    hotkeyMode="prefix"
                    disabled={!hasActiveProfile}
                    active={false}
                    tooltip="Abre los tomos necróticos de campaña (ACTO I - ACTO VIII) para elegir acto y capítulo."
                    onClick={() => {
                      setSingleView(null);
                      setShowProfilePanel(false);
                      navigateWithChains('CAMPAIGN');
                    }}
                  />
                  <ChainPlateButton
                    label="Cargar partida"
                    hotkey="g"
                    hotkeyMode="prefix"
                    disabled={!hasActiveProfile}
                    active={
                      hasActiveProfile &&
                      !showProfilePanel &&
                      singleView === 'LOAD_GAME'
                    }
                    tooltip="Retoma una batalla guardada anteriormente en tu perfil."
                    onClick={() => {
                      setSingleView('LOAD_GAME');
                      setShowProfilePanel(false);
                    }}
                  />
                  <ChainPlateButton
                    label="Ver Repetición"
                    hotkey="R"
                    hotkeyMode="prefix"
                    disabled={!hasActiveProfile}
                    active={
                      hasActiveProfile &&
                      !showProfilePanel &&
                      singleView === 'REPLAYS'
                    }
                    tooltip="Observa grabaciones tácticas de tus batallas pasadas."
                    onClick={() => {
                      setSingleView('REPLAYS');
                      setShowProfilePanel(false);
                    }}
                  />
                  <ChainPlateButton
                    label="Campaña Personalizada"
                    hotkey="P"
                    hotkeyMode="prefix"
                    disabled={!hasActiveProfile}
                    active={
                      hasActiveProfile &&
                      !showProfilePanel &&
                      singleView === 'CUSTOM_CAMPAIGN'
                    }
                    tooltip="Explora capítulos y crónicas personalizadas de la necrópolis."
                    onClick={() => {
                      setSingleView('CUSTOM_CAMPAIGN');
                      setShowProfilePanel(false);
                    }}
                  />
                  <ChainPlateButton
                    label="Partida Personalizada"
                    hotkey="n"
                    hotkeyMode="prefix"
                    disabled={!hasActiveProfile}
                    active={false}
                    tooltip="Configura mapas de la carpeta Mapas, facciones, handicap y opciones avanzadas."
                    onClick={() => {
                      setSingleView(null);
                      setShowProfilePanel(false);
                      navigateWithChains('CUSTOM_SKIRMISH');
                    }}
                  />
                </div>

                <div className="mt-5 pt-3.5 border-t border-emerald-500/20 w-full">
                  <ChainPlateButton
                    label="Cancelar"
                    hotkey="a"
                    hotkeyMode="prefix"
                    variant="secondary"
                    tooltip="Tira de las cadenas oscuras para regresar al menú principal."
                    onClick={() => navigateWithChains('MAIN')}
                  />
                </div>
              </ChainMenuGroup>
            )}

            {screen === 'MULTIPLAYER' && (
              <ChainMenuGroup key="menu-multi">
                <div className="flex flex-col gap-2.5">
                  <ChainPlateButton
                    label="Cargar partida"
                    hotkey="C"
                    hotkeyMode="prefix"
                    active={multiPanelMode === 'LOAD_GAME'}
                    tooltip="Aloja una partida multijugador guardada anteriormente en tu red local."
                    onClick={() => {
                      setMultiPanelMode('LOAD_GAME');
                      setMultiJoinNotice(null);
                    }}
                  />
                  <ChainPlateButton
                    label="Crear juego"
                    hotkey="e"
                    hotkeyMode="prefix"
                    active={multiPanelMode === 'CREATE_GAME'}
                    tooltip="Abre una nueva sala en Red Local eligiendo mapa y velocidad."
                    onClick={() => {
                      setMultiPanelMode('CREATE_GAME');
                      setMultiJoinNotice(null);
                    }}
                  />
                  <ChainPlateButton
                    label="Unirse partida"
                    hotkey="U"
                    hotkeyMode="prefix"
                    disabled={
                      multiPanelMode !== 'BROWSE' || !selectedLanMatchId
                    }
                    tooltip={
                      selectedLanMatchId
                        ? 'Entra en la sala seleccionada dentro de la Red Local.'
                        : 'Selecciona primero una partida disponible en la lista.'
                    }
                    onClick={handleJoinSelectedMatch}
                  />
                </div>

                <div className="mt-7 pt-4 border-t border-emerald-500/20 w-full">
                  <ChainPlateButton
                    label="Cancelar"
                    hotkey="a"
                    hotkeyMode="prefix"
                    variant="secondary"
                    tooltip="Tira de las cadenas oscuras para regresar al menú principal."
                    onClick={() => navigateWithChains('MAIN')}
                  />
                </div>
              </ChainMenuGroup>
            )}
          </AnimatePresence>
        </nav>

        {/* Adjacent contextual configuration / lobby / achievements panel */}
        <div className="pointer-events-auto pl-7 sm:pl-10 lg:pl-0">
          <AnimatePresence mode="wait">
            {screen === 'MAIN' && (
              <GrimAchievementsScroll
                key="panel-achievements"
                achievements={grimAchievements}
              />
            )}
            {screen === 'OPTIONS' && (
              <OptionsDetailPanel
                key="panel-options"
                activeTab={optionsTab}
                draft={draftSettings}
                hasUnsavedChanges={hasUnsavedChanges}
                justSaved={justSaved}
                onChange={handleDraftChange}
              />
            )}
            {screen === 'SINGLE_PLAYER' && (
              <SinglePlayerWorkspace
                key="panel-single"
                showProfileManager={showProfilePanel || !hasActiveProfile}
                profiles={profiles}
                activeProfile={activeProfile}
                activeView={singleView}
                onCreateProfile={handleCreateProfile}
                onDeleteProfile={handleDeleteProfile}
                onSelectProfile={handleSelectProfile}
                onLoadSavedMatch={(save) => {
                  setActiveMatch({
                    map: save.map,
                    slots: save.slots,
                    initialSave: save,
                    isMultiplayer: false,
                  });
                  setScreen('MATCH_LOADING');
                }}
              />
            )}
            {screen === 'MULTIPLAYER' && (
              <MultiplayerWorkspace
                key="panel-multi"
                panelMode={multiPanelMode}
                playerName={lanPlayerName}
                onPlayerNameChange={setLanPlayerName}
                matches={lanMatches}
                selectedMatchId={selectedLanMatchId}
                onSelectMatch={(id) => {
                  setSelectedLanMatchId(id);
                  setMultiJoinNotice(null);
                }}
                onCreateMatch={handleCreateLanMatch}
                onBackToBrowse={() => setMultiPanelMode('BROWSE')}
                joinNotice={multiJoinNotice}
              />
            )}
          </AnimatePresence>
        </div>
        </motion.main>
      ) : screen === 'CAMPAIGN' ? (
        <CampaignScreen
          activeProfile={activeProfile}
          progress={campaignProgress}
          onProgressChange={handleCampaignProgressChange}
          onUnlockAchievement={unlockAchievement}
          onPlayCinematic={(actId, chapter, chapterIndex, difficulty) => {
            setActiveCinematicContext({
              actId,
              chapter,
              chapterIndex,
              difficulty,
            });
            setScreen('CAMPAIGN_CINEMATIC');
          }}
          onLaunchCampaignMission={(actId, chapter, chapterIndex, difficulty) => {
            const config = buildCampaignMatchConfig({
              actId,
              chapter,
              difficulty,
              playerName: activeProfile?.name ?? 'Rey Caído',
            });
            setActiveCampaignMission({
              actId,
              chapter,
              chapterIndex,
              difficulty,
            });
            setActiveMatch(config);
            setScreen('MATCH_LOADING');
          }}
          onOpenCrypt3DMap={() => setScreen('CAMPAIGN_MAP_3D')}
          onBackToSinglePlayer={() => navigateWithChains('SINGLE_PLAYER')}
        />
      ) : (
        <CustomMatchSetup
          mode={screen === 'CUSTOM_SKIRMISH' ? 'SINGLE_PLAYER' : 'MULTIPLAYER'}
          playerName={
            screen === 'CUSTOM_SKIRMISH'
              ? activeProfile?.name ?? 'Comandante'
              : lanPlayerName
          }
          onUnlockAchievement={unlockAchievement}
          onCreateLanMatch={
            screen === 'MULTIPLAYER' ? handleCreateLanMatch : undefined
          }
          onLaunchMatch={
            screen === 'CUSTOM_SKIRMISH'
              ? (map, slots) => {
                  setActiveMatch({ map, slots });
                  setScreen('MATCH_LOADING');
                }
              : undefined
          }
          onBack={() => {
            if (screen === 'CUSTOM_SKIRMISH') {
              navigateWithChains('SINGLE_PLAYER');
            } else {
              necroticAudio.playChainTransition('deploy_in');
              setMultiPanelMode('BROWSE');
            }
          }}
        />
      )}

      {/* Opening necrotic mist parting from center toward screen edges */}
      {showIntro && (
        <NecroticIntroVeil
          key={`intro-${introKey}`}
          onComplete={() => setShowIntro(false)}
        />
      )}

      {/* Smooth 500ms fade-to-black curtain when applying video resolution / scale */}
      <ResolutionFadeOverlay
        active={isResolutionFading}
        fadeKey={resolutionFadeKey}
      />
    </div>
  );
}

function hasResolutionOrScaleChange(
  prev: AvantasiaSettings,
  next: AvantasiaSettings
): boolean {
  return (
    prev.video.resolution !== next.video.resolution ||
    prev.video.customWidth !== next.video.customWidth ||
    prev.video.customHeight !== next.video.customHeight ||
    prev.video.uiScale !== next.video.uiScale ||
    prev.video.displayMode !== next.video.displayMode
  );
}

function ResolutionFadeOverlay({
  active,
  fadeKey,
}: {
  active: boolean;
  fadeKey: number;
}) {
  if (!active) return null;
  return (
    <div
      key={`resolution-fade-${fadeKey}`}
      aria-hidden="true"
      className="fixed inset-0 z-[9999] bg-black pointer-events-auto animate-resolution-fade"
    />
  );
}
