import { FileText, FolderOpen, Play, Plus, ScrollText, Trash2, UserCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { necroticAudio } from '../audio/necroticAudio';
import type { PlayerProfile, SinglePlayerView } from '../types/profiles';
import {
  deleteSavedSkirmish,
  formatSaveDate,
  formatSaveDuration,
  loadSavedReplays,
  loadSavedSkirmishes,
  type SavedSkirmish,
} from '../types/saves';
import { NecroticEdgeSparks } from './NecroticEdgeSparks';

interface SinglePlayerWorkspaceProps {
  showProfileManager: boolean;
  profiles: PlayerProfile[];
  activeProfile: PlayerProfile | null;
  activeView: SinglePlayerView | null;
  onCreateProfile: (name: string) => PlayerProfile | null;
  onDeleteProfile: (id: string) => void;
  onSelectProfile: (id: string) => void;
  onLoadSavedMatch: (save: SavedSkirmish) => void;
}

const SAMPLE_REPLAYS = [
  {
    id: 'rep-1',
    name: 'Asedio de Valdris (Legión vs Alba)',
    map: 'Tierras Desoladas de Valdris',
    duration: '34:18',
    version: 'v1.0',
  },
  {
    id: 'rep-2',
    name: 'Defensa del Zigurat Central',
    map: 'Ciudadela Flotante de Morkar',
    duration: '21:45',
    version: 'v1.0',
  },
];

const CUSTOM_CAMPAIGNS = [
  {
    id: 'cc-1',
    title: 'Crónicas del Lich Errante',
    author: 'Orden de Umbra',
    chapters: '4 capítulos',
    description:
      'Una travesía en solitario donde un acólito exiliado reconstruye un santuario olvidado bajo la nieve.',
  },
  {
    id: 'cc-2',
    title: 'La Vigilia del Hierro Negro',
    author: 'Forja Abisal',
    chapters: '3 capítulos',
    description:
      'Resiste oleadas nocturnas mientras reactivas los obeliscos rúnicos de la frontera.',
  },
];

export function SinglePlayerWorkspace({
  showProfileManager,
  profiles,
  activeProfile,
  activeView,
  onCreateProfile,
  onDeleteProfile,
  onSelectProfile,
  onLoadSavedMatch,
}: SinglePlayerWorkspaceProps) {
  const [newProfileName, setNewProfileName] = useState('');
  const [highlightedProfileId, setHighlightedProfileId] = useState<string | null>(
    activeProfile?.id ?? profiles[0]?.id ?? null
  );
  const [profileError, setProfileError] = useState<string | null>(null);

  const [savedSkirmishes, setSavedSkirmishes] = useState<SavedSkirmish[]>(() =>
    loadSavedSkirmishes(activeProfile?.id)
  );
  const [selectedSaveId, setSelectedSaveId] = useState<string | null>(
    () => loadSavedSkirmishes(activeProfile?.id)[0]?.id ?? null
  );
  const [savedReplays, setSavedReplays] = useState(() => [
    ...loadSavedReplays(),
    ...SAMPLE_REPLAYS,
  ]);
  const [selectedReplayId, setSelectedReplayId] = useState(
    () => loadSavedReplays()[0]?.id ?? SAMPLE_REPLAYS[0].id
  );
  const [selectedCustomId, setSelectedCustomId] = useState(CUSTOM_CAMPAIGNS[0].id);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Sync saved skirmishes and replays when profile or subview changes
  useEffect(() => {
    const loaded = loadSavedSkirmishes(activeProfile?.id);
    setSavedSkirmishes(loaded);
    setSelectedSaveId((prev) =>
      prev && loaded.some((s) => s.id === prev) ? prev : loaded[0]?.id ?? null
    );
    const mergedReplays = [...loadSavedReplays(), ...SAMPLE_REPLAYS];
    setSavedReplays(mergedReplays);
    setSelectedReplayId((prev) =>
      prev && mergedReplays.some((r) => r.id === prev)
        ? prev
        : mergedReplays[0]?.id ?? SAMPLE_REPLAYS[0].id
    );
  }, [activeProfile?.id, activeView]);

  // Keep highlighted profile synced when profiles list changes
  useEffect(() => {
    if (profiles.length === 0) {
      setHighlightedProfileId(null);
      return;
    }
    if (
      !highlightedProfileId ||
      !profiles.some((p) => p.id === highlightedProfileId)
    ) {
      setHighlightedProfileId(activeProfile?.id ?? profiles[0].id);
    }
  }, [activeProfile?.id, highlightedProfileId, profiles]);

  // Clear temporary launch feedback when switching subviews
  useEffect(() => {
    setStatusMessage(null);
  }, [activeView, showProfileManager]);

  const handleCreate = () => {
    const trimmed = newProfileName.trim();
    if (!trimmed) {
      setProfileError('Escribe un nombre para el nuevo perfil.');
      return;
    }
    if (profiles.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setProfileError('Ya existe un perfil con ese nombre.');
      return;
    }
    necroticAudio.playSaveConfirm();
    const created = onCreateProfile(trimmed);
    if (created) {
      setHighlightedProfileId(created.id);
      setNewProfileName('');
      setProfileError(null);
    }
  };

  const handleDeleteHighlighted = () => {
    if (!highlightedProfileId) return;
    necroticAudio.playClick();
    onDeleteProfile(highlightedProfileId);
    setProfileError(null);
  };

  const handleConfirmSelected = () => {
    if (!highlightedProfileId) return;
    necroticAudio.playSaveConfirm();
    onSelectProfile(highlightedProfileId);
    setProfileError(null);
  };

  // Keyboard E (Eliminar) / S (Seleccionar) while profile panel is open and not typing
  useEffect(() => {
    if (!showProfileManager) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'e' && highlightedProfileId) {
        e.preventDefault();
        necroticAudio.playClick();
        onDeleteProfile(highlightedProfileId);
      } else if (key === 's' && highlightedProfileId) {
        e.preventDefault();
        necroticAudio.playSaveConfirm();
        onSelectProfile(highlightedProfileId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [highlightedProfileId, onDeleteProfile, onSelectProfile, showProfileManager]);

  const panelKey = showProfileManager
    ? 'profile-manager'
    : `view-${activeView ?? 'none'}`;

  if (!showProfileManager && !activeView) {
    return null;
  }

  return (
    <motion.section
      key={panelKey}
      initial={{ opacity: 0, x: -24 }}
      animate={{
        opacity: 1,
        x: 0,
        transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
      }}
      exit={{ opacity: 0, x: -20, transition: { duration: 0.16 } }}
      aria-label={
        showProfileManager
          ? 'Perfiles de jugadores individuales'
          : 'Configuración de un jugador'
      }
      className="relative w-full max-w-[520px]"
    >
      <NecroticEdgeSparks active variant="panel" />
      <div
        className="w-full bg-gradient-to-b from-[#111915]/95 via-[#0a100d]/95 to-[#060908]/95 border border-emerald-500/35 shadow-[0_24px_60px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(110,231,183,0.14)] backdrop-blur-md p-6"
        style={{
          clipPath:
            'polygon(12px 0%, calc(100% - 12px) 0%, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0% calc(100% - 12px), 0% 12px)',
        }}
      >
        {showProfileManager ? (
          <div className="space-y-4">
            <div className="pb-3 border-b border-emerald-500/15">
              <h2 className="font-display text-xl font-bold tracking-wide text-[#5eff9d] drop-shadow-[0_0_10px_rgba(74,222,128,0.35)]">
                Perfiles de jugadores individuales
              </h2>
              <p className="mt-2 text-xs text-emerald-100/80 leading-relaxed">
                Cada perfil contiene información sobre tus progresos en la
                campaña así como una lista personal de partidas guardadas. Ten
                en cuenta que cuando borres un perfil, también se borrará esa
                información.
              </p>
            </div>

            {/* Nuevo perfil */}
            <div className="space-y-1.5">
              <label
                htmlFor="new-profile-input"
                className="block text-xs font-semibold tracking-wide text-[#5eff9d]/90"
              >
                Nuevo perfil
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  id="new-profile-input"
                  type="text"
                  maxLength={24}
                  value={newProfileName}
                  placeholder="Nombre del comandante..."
                  onChange={(e) => {
                    setNewProfileName(e.target.value);
                    if (profileError) setProfileError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreate();
                    }
                  }}
                  className="flex-1 min-w-0 px-3 py-2 text-sm bg-[#070b09] border border-[#35473d] focus:border-emerald-400 text-emerald-50 placeholder:text-emerald-100/30 focus:outline-none shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]"
                />
                <button
                  type="button"
                  onClick={handleCreate}
                  className="px-4 py-2 flex items-center gap-1.5 text-xs font-display font-bold tracking-wide bg-gradient-to-b from-[#1a2b23] to-[#0b130f] border border-emerald-400/75 text-[#5eff9d] hover:text-white hover:border-emerald-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Crear
                </button>
              </div>
              {profileError && (
                <p className="text-xs text-amber-300">{profileError}</p>
              )}
            </div>

            {/* Lista de perfiles */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold tracking-wide text-[#5eff9d]/90">
                  Lista de perfiles
                </span>
                <span className="font-mono text-[11px] tabular-nums text-emerald-100/50">
                  {profiles.length}{' '}
                  {profiles.length === 1 ? 'perfil' : 'perfiles'}
                </span>
              </div>

              <div
                role="listbox"
                aria-label="Lista de perfiles"
                className="h-36 overflow-y-auto necrotic-scroll bg-[#070b09]/95 border border-[#35473d] shadow-[inset_0_2px_10px_rgba(0,0,0,0.9)] p-1.5 space-y-1"
              >
                {profiles.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4">
                    <p className="text-xs text-emerald-100/55">
                      No hay perfiles creados todavía.
                    </p>
                    <p className="mt-1 text-[11px] text-emerald-100/40">
                      Crea un perfil arriba y pulsa Seleccionar para comenzar.
                    </p>
                  </div>
                ) : (
                  profiles.map((profile) => {
                    const isHighlighted = profile.id === highlightedProfileId;
                    const isActive = profile.id === activeProfile?.id;
                    return (
                      <button
                        key={profile.id}
                        type="button"
                        role="option"
                        aria-selected={isHighlighted}
                        onClick={() => {
                          necroticAudio.playClick();
                          setHighlightedProfileId(profile.id);
                        }}
                        onDoubleClick={() => {
                          necroticAudio.playSaveConfirm();
                          onSelectProfile(profile.id);
                        }}
                        className={[
                          'w-full px-3 py-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer border',
                          isHighlighted
                            ? 'bg-emerald-950/90 border-emerald-400/80 text-white shadow-[0_0_12px_rgba(52,211,153,0.2)]'
                            : 'bg-transparent border-transparent text-emerald-100/80 hover:bg-emerald-950/40 hover:border-emerald-500/30',
                        ].join(' ')}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">
                            {profile.name}
                          </div>
                          <div className="text-[11px] text-emerald-100/50 truncate">
                            {profile.campaignProgress}
                          </div>
                        </div>
                        {isActive && (
                          <span className="text-[11px] font-medium text-[#5eff9d] shrink-0">
                            Activo
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Eliminar / Seleccionar */}
            <div className="pt-2 border-t border-emerald-500/15 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={!highlightedProfileId}
                onClick={handleDeleteHighlighted}
                className={[
                  'px-4 py-2 flex items-center gap-1.5 text-xs font-display font-semibold tracking-wide border transition-colors whitespace-nowrap shrink-0',
                  highlightedProfileId
                    ? 'cursor-pointer bg-gradient-to-b from-[#1a1f1c] to-[#0b0e0c] border-[#3d4c44] text-[#5eff9d] hover:border-amber-400/75 hover:text-amber-200'
                    : 'opacity-40 cursor-not-allowed bg-[#0b0f0d] border-[#242e29] text-emerald-100/40',
                ].join(' ')}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  <span className="text-white font-bold">E</span>liminar
                </span>
              </button>

              <button
                type="button"
                disabled={!highlightedProfileId}
                onClick={handleConfirmSelected}
                className={[
                  'px-4 py-2 flex items-center gap-1.5 text-xs font-display font-bold tracking-wide border transition-colors whitespace-nowrap shrink-0',
                  highlightedProfileId
                    ? 'cursor-pointer bg-gradient-to-b from-[#1a2d23] to-[#0b140f] border-emerald-400/80 text-[#5eff9d] hover:text-white hover:border-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]'
                    : 'opacity-40 cursor-not-allowed bg-[#0b0f0d] border-[#242e29] text-emerald-100/40',
                ].join(' ')}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>
                  <span className="text-white font-bold">S</span>eleccionar
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {activeView === 'LOAD_GAME' && (
              <>
                <div className="pb-3 border-b border-emerald-500/15">
                  <h2 className="font-display text-xl font-bold text-[#5eff9d]">
                    Cargar partida
                  </h2>
                  <p className="mt-1 text-xs text-emerald-100/65">
                    Partidas guardadas de {activeProfile?.name}
                  </p>
                </div>
                <div className="space-y-2 h-48 overflow-y-auto necrotic-scroll bg-[#070b09]/90 border border-[#2c3a33] p-1.5">
                  {savedSkirmishes.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center px-4">
                      <p className="text-xs text-emerald-100/60">
                        No hay partidas guardadas todavía en este perfil.
                      </p>
                      <p className="mt-1 text-[11px] text-emerald-100/40">
                        Durante una escaramuza pulsa F10 y elige Guardar partida.
                      </p>
                    </div>
                  ) : (
                    savedSkirmishes.map((save) => {
                      const selected = save.id === selectedSaveId;
                      return (
                        <button
                          key={save.id}
                          type="button"
                          onClick={() => {
                            necroticAudio.playClick();
                            setSelectedSaveId(save.id);
                            setStatusMessage(null);
                          }}
                          onDoubleClick={() => {
                            necroticAudio.playSaveConfirm();
                            onLoadSavedMatch(save);
                          }}
                          className={`w-full px-3 py-2 flex items-center justify-between gap-3 text-left border cursor-pointer transition-colors ${
                            selected
                              ? 'bg-emerald-950/90 border-emerald-400/80 text-white'
                              : 'bg-[#080d0b] border-[#2c3a33] text-emerald-100/80 hover:border-emerald-500/45'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-4 h-4 text-amber-300 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">
                                {save.name}
                              </div>
                              <div className="text-[11px] text-emerald-100/55 truncate">
                                {save.map.name} · Oro {save.world.gold} · {formatSaveDate(save.savedAt)}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-[#5eff9d] shrink-0">
                            {formatSaveDuration(save.world.timeSec)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="pt-2 border-t border-emerald-500/15 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={!selectedSaveId}
                    onClick={() => {
                      if (!selectedSaveId) return;
                      necroticAudio.playClick();
                      const updated = deleteSavedSkirmish(
                        selectedSaveId,
                        activeProfile?.id
                      );
                      setSavedSkirmishes(updated);
                      setSelectedSaveId(updated[0]?.id ?? null);
                    }}
                    className={`px-3.5 py-2 flex items-center gap-1.5 text-xs font-display font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                      selectedSaveId
                        ? 'cursor-pointer bg-[#141715] border-[#3d4c44] text-emerald-100/80 hover:border-amber-400/75 hover:text-amber-200'
                        : 'opacity-40 cursor-not-allowed bg-[#0b0f0d] border-[#242e29] text-emerald-100/40'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar
                  </button>

                  <button
                    type="button"
                    disabled={!selectedSaveId}
                    onClick={() => {
                      const target = savedSkirmishes.find(
                        (s) => s.id === selectedSaveId
                      );
                      if (!target) return;
                      necroticAudio.playSaveConfirm();
                      onLoadSavedMatch(target);
                    }}
                    className={`px-4 py-2 flex items-center gap-1.5 text-xs font-display font-bold tracking-wide border transition-colors whitespace-nowrap shrink-0 ${
                      selectedSaveId
                        ? 'cursor-pointer bg-emerald-950 border-emerald-400/75 text-[#5eff9d] hover:text-white'
                        : 'opacity-40 cursor-not-allowed bg-[#0b0f0d] border-[#242e29] text-emerald-100/40'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Cargar
                  </button>
                </div>
              </>
            )}

            {activeView === 'REPLAYS' && (
              <>
                <div className="pb-3 border-b border-emerald-500/15">
                  <h2 className="font-display text-xl font-bold text-[#5eff9d]">
                    Ver Repetición
                  </h2>
                  <p className="mt-1 text-xs text-emerald-100/65">
                    Crónicas tácticas grabadas en batalla
                  </p>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto necrotic-scroll">
                  {savedReplays.map((rep) => {
                    const selected = rep.id === selectedReplayId;
                    return (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => {
                          necroticAudio.playClick();
                          setSelectedReplayId(rep.id);
                          setStatusMessage(null);
                        }}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left border cursor-pointer transition-colors ${
                          selected
                            ? 'bg-emerald-950/90 border-emerald-400/80 text-white'
                            : 'bg-[#080d0b] border-[#2c3a33] text-emerald-100/80 hover:border-emerald-500/45'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {rep.name}
                          </div>
                          <div className="text-[11px] text-emerald-100/55">
                            {rep.map}
                          </div>
                        </div>
                        <span className="font-mono text-xs tabular-nums text-[#5eff9d] shrink-0">
                          {rep.duration}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-emerald-500/15 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const target = savedReplays.find(
                        (r) => r.id === selectedReplayId
                      );
                      necroticAudio.playSaveConfirm();
                      setStatusMessage(
                        `Reproduciendo crónica "${target?.name}"...`
                      );
                    }}
                    className="px-4 py-2 flex items-center gap-1.5 text-xs font-display font-bold tracking-wide bg-emerald-950 border border-emerald-400/75 text-[#5eff9d] hover:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Reproducir
                  </button>
                </div>
              </>
            )}

            {activeView === 'CUSTOM_CAMPAIGN' && (
              <>
                <div className="pb-3 border-b border-emerald-500/15">
                  <h2 className="font-display text-xl font-bold text-[#5eff9d]">
                    Campaña Personalizada
                  </h2>
                  <p className="mt-1 text-xs text-emerald-100/65">
                    Relatos creados para {activeProfile?.name}
                  </p>
                </div>
                <div className="space-y-2.5 max-h-52 overflow-y-auto necrotic-scroll">
                  {CUSTOM_CAMPAIGNS.map((camp) => {
                    const selected = camp.id === selectedCustomId;
                    return (
                      <button
                        key={camp.id}
                        type="button"
                        onClick={() => {
                          necroticAudio.playClick();
                          setSelectedCustomId(camp.id);
                          setStatusMessage(null);
                        }}
                        className={`w-full p-3 text-left border cursor-pointer transition-colors ${
                          selected
                            ? 'bg-emerald-950/90 border-emerald-400/80 text-white'
                            : 'bg-[#080d0b] border-[#2c3a33] text-emerald-100/80 hover:border-emerald-500/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">
                            {camp.title}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[#5eff9d]">
                            {camp.chapters}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-emerald-100/60 leading-relaxed">
                          {camp.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-emerald-500/15 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const target = CUSTOM_CAMPAIGNS.find(
                        (c) => c.id === selectedCustomId
                      );
                      necroticAudio.playSaveConfirm();
                      setStatusMessage(
                        `Abriendo campaña personalizada "${target?.title}"...`
                      );
                    }}
                    className="px-4 py-2 flex items-center gap-1.5 text-xs font-display font-bold tracking-wide bg-emerald-950 border border-emerald-400/75 text-[#5eff9d] hover:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    <ScrollText className="w-3.5 h-3.5" />
                    Jugar campaña
                  </button>
                </div>
              </>
            )}

            {statusMessage && (
              <p className="text-xs text-[#5eff9d] font-medium pt-1">
                {statusMessage}
              </p>
            )}
          </div>
        )}
      </div>
    </motion.section>
  );
}
