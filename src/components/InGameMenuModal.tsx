import { FileText } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { necroticAudio } from '../audio/necroticAudio';
import {
  settingsEqual,
  type AvantasiaSettings,
  type OptionsTab,
} from '../types/menu';
import {
  formatSaveDate,
  formatSaveDuration,
  type SavedSkirmish,
} from '../types/saves';
import { OptionsDetailPanel } from './OptionsDetailPanel';

export type InGamePauseView =
  | 'MENU'
  | 'SAVE'
  | 'CONFIRM_OVERWRITE'
  | 'CONFIRM_DELETE'
  | 'LOAD'
  | 'OPTIONS'
  | 'OPTIONS_TAB'
  | 'END_GAME';

interface InGameMenuModalProps {
  matchOutcome: 'VICTORY' | 'DEFEAT' | null;
  mapName: string;
  raceLabel: string;
  saves: SavedSkirmish[];
  settings: AvantasiaSettings;
  onSettingsChange: (next: AvantasiaSettings) => void;
  onSaveGame: (saveName: string) => void;
  onDeleteSave: (saveId: string) => void;
  onLoadSave: (save: SavedSkirmish) => void;
  onRestartMatch: () => void;
  onExitMatch: () => void;
  onExitProgram: () => void;
  onShowScoreboard?: () => void;
  onResume: () => void;
}

export function InGameMenuModal({
  matchOutcome,
  mapName,
  raceLabel,
  saves,
  settings,
  onSettingsChange,
  onSaveGame,
  onDeleteSave,
  onLoadSave,
  onRestartMatch,
  onExitMatch,
  onExitProgram,
  onShowScoreboard,
  onResume,
}: InGameMenuModalProps) {
  const [view, setView] = useState<InGamePauseView>('MENU');
  const [selectedSaveId, setSelectedSaveId] = useState<string | null>(
    saves[0]?.id ?? null
  );
  const [saveNameInput, setSaveNameInput] = useState<string>(
    saves[0]?.name ?? ''
  );
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [activeOptionsTab, setActiveOptionsTab] =
    useState<OptionsTab>('GAMEPLAY');
  const [draftSettings, setDraftSettings] = useState<AvantasiaSettings>(() =>
    structuredClone(settings)
  );
  const [justSavedOpts, setJustSavedOpts] = useState(false);

  // Sync selectedSaveId when saves change
  useEffect(() => {
    if (saves.length === 0) {
      setSelectedSaveId(null);
      return;
    }
    if (!selectedSaveId || !saves.some((s) => s.id === selectedSaveId)) {
      setSelectedSaveId(saves[0].id);
    }
  }, [saves, selectedSaveId]);

  const selectedSave = saves.find((s) => s.id === selectedSaveId) ?? null;
  const trimmedSaveName = saveNameInput.trim();
  const matchingExistingSave = saves.find(
    (s) => s.name.trim().toLowerCase() === trimmedSaveName.toLowerCase()
  );

  const handleOpenSaveView = () => {
    necroticAudio.playClick();
    setSaveFeedback(null);
    if (saves[0]) {
      setSelectedSaveId(saves[0].id);
      setSaveNameInput(saves[0].name);
    } else {
      setSaveNameInput('');
    }
    setView('SAVE');
  };

  const handleOpenLoadView = () => {
    necroticAudio.playClick();
    setSaveFeedback(null);
    if (saves[0]) {
      setSelectedSaveId(saves[0].id);
    }
    setView('LOAD');
  };

  const handleAttemptSave = () => {
    if (!trimmedSaveName) {
      setSaveFeedback('Escribe un nombre para guardar la partida.');
      return;
    }
    if (matchingExistingSave) {
      necroticAudio.playClick();
      setView('CONFIRM_OVERWRITE');
      return;
    }
    necroticAudio.playSaveConfirm();
    onSaveGame(trimmedSaveName);
    setView('MENU');
  };

  const handleConfirmOverwrite = () => {
    if (!trimmedSaveName) return;
    necroticAudio.playSaveConfirm();
    onSaveGame(trimmedSaveName);
    setView('MENU');
  };

  const handleConfirmDelete = () => {
    if (!selectedSave) return;
    necroticAudio.playClick();
    onDeleteSave(selectedSave.id);
    setSaveNameInput('');
    setView('SAVE');
  };

  const handleConfirmLoad = () => {
    if (!selectedSave) return;
    necroticAudio.playSaveConfirm();
    onLoadSave(selectedSave);
  };

  const hasUnsavedOpts = !settingsEqual(draftSettings, settings);

  // Keyboard navigation inside the in-game menu modals
  useEffect(() => {
    if (matchOutcome) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        necroticAudio.playClick();
        if (view === 'CONFIRM_OVERWRITE' || view === 'CONFIRM_DELETE') {
          setView('SAVE');
        } else if (view === 'OPTIONS_TAB') {
          setDraftSettings(structuredClone(settings));
          setView('OPTIONS');
        } else if (view !== 'MENU') {
          setView('MENU');
        } else {
          onResume();
        }
        return;
      }

      if (isTyping) return;
      const lower = e.key.toLowerCase();

      if (view === 'MENU') {
        if (lower === 'g') {
          e.preventDefault();
          handleOpenSaveView();
        } else if (lower === 'c') {
          e.preventDefault();
          handleOpenLoadView();
        } else if (lower === 'o') {
          e.preventDefault();
          necroticAudio.playClick();
          setView('OPTIONS');
        } else if (lower === 'f') {
          e.preventDefault();
          necroticAudio.playClick();
          setView('END_GAME');
        } else if (lower === 'v') {
          e.preventDefault();
          necroticAudio.playClick();
          onResume();
        }
      } else if (view === 'SAVE') {
        if (lower === 'g') {
          e.preventDefault();
          handleAttemptSave();
        } else if (lower === 'e' && selectedSave) {
          e.preventDefault();
          necroticAudio.playClick();
          setView('CONFIRM_DELETE');
        } else if (lower === 'c') {
          e.preventDefault();
          necroticAudio.playClick();
          setView('MENU');
        }
      } else if (view === 'CONFIRM_OVERWRITE') {
        if (lower === 's') {
          e.preventDefault();
          handleConfirmOverwrite();
        } else if (lower === 'c') {
          e.preventDefault();
          necroticAudio.playClick();
          setView('SAVE');
        }
      } else if (view === 'CONFIRM_DELETE') {
        if (lower === 'c') {
          e.preventDefault();
          necroticAudio.playClick();
          setView('SAVE');
        }
      } else if (view === 'LOAD') {
        if (lower === 'c') {
          e.preventDefault();
          necroticAudio.playClick();
          setView('MENU');
        }
      } else if (view === 'OPTIONS') {
        if (lower === 'j') {
          e.preventDefault();
          necroticAudio.playClick();
          setDraftSettings(structuredClone(settings));
          setJustSavedOpts(false);
          setActiveOptionsTab('GAMEPLAY');
          setView('OPTIONS_TAB');
        } else if (lower === 'v') {
          e.preventDefault();
          necroticAudio.playClick();
          setDraftSettings(structuredClone(settings));
          setJustSavedOpts(false);
          setActiveOptionsTab('VIDEO');
          setView('OPTIONS_TAB');
        } else if (lower === 's') {
          e.preventDefault();
          necroticAudio.playClick();
          setDraftSettings(structuredClone(settings));
          setJustSavedOpts(false);
          setActiveOptionsTab('SOUND');
          setView('OPTIONS_TAB');
        } else if (lower === 'm') {
          e.preventDefault();
          necroticAudio.playClick();
          setView('MENU');
        }
      } else if (view === 'OPTIONS_TAB') {
        if (lower === 'm') {
          e.preventDefault();
          necroticAudio.playClick();
          setDraftSettings(structuredClone(settings));
          setView('OPTIONS');
        }
      } else if (view === 'END_GAME') {
        if (lower === 'r') {
          e.preventDefault();
          necroticAudio.playClick();
          onRestartMatch();
        } else if (lower === 's') {
          e.preventDefault();
          necroticAudio.playClick();
          onExitMatch();
        } else if (lower === 'm') {
          e.preventDefault();
          necroticAudio.playClick();
          setView('MENU');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  });

  // Victory / Defeat outcome frame
  if (matchOutcome) {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
        <WarcraftGothicFrame className="w-full max-w-sm p-6 text-center space-y-5">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-wider text-[#5eff9d]">
              {matchOutcome === 'VICTORY' ? '¡VICTORIA!' : 'DERROTA'}
            </h2>
            <p className="mt-1.5 text-xs text-emerald-100/75">
              {matchOutcome === 'VICTORY'
                ? `Has destruido el bastión enemigo en ${mapName}.`
                : `Tu ciudadela ha caído en ${mapName}.`}
            </p>
          </div>
          <div className="space-y-2.5">
            {onShowScoreboard && (
              <WarcraftMenuPlate
                onClick={() => {
                  necroticAudio.playSaveConfirm();
                  onShowScoreboard();
                }}
              >
                <HotkeyLabel text="Continuar (Puntuación)" hotkeyIndex={0} />
              </WarcraftMenuPlate>
            )}
            <WarcraftMenuPlate onClick={onRestartMatch}>
              <HotkeyLabel text="Reiniciar misión" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate onClick={onExitMatch}>
              <HotkeyLabel text="Salir misión" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>
        </WarcraftGothicFrame>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4">
      {view === 'MENU' && (
        <WarcraftGothicFrame className="w-full max-w-[390px] px-7 py-6 space-y-5">
          <div className="text-center">
            <h2 className="font-display text-xl font-semibold tracking-wide text-stone-100">
              Menú del juego
            </h2>
            <p className="mt-0.5 text-[11px] text-emerald-100/50 truncate">
              {mapName} · {raceLabel}
            </p>
          </div>

          <div className="space-y-2.5">
            <WarcraftMenuPlate onClick={handleOpenSaveView}>
              <HotkeyLabel text="Guardar partida" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate onClick={handleOpenLoadView}>
              <HotkeyLabel text="Cargar partida" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setView('OPTIONS');
              }}
            >
              <HotkeyLabel text="Opciones" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setView('END_GAME');
              }}
            >
              <HotkeyLabel text="Finalizar" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>

          <div className="pt-4 border-t border-[#3b4740]/60">
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                onResume();
              }}
            >
              <HotkeyLabel text="Volver a la partida" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>
        </WarcraftGothicFrame>
      )}

      {view === 'SAVE' && (
        <WarcraftGothicFrame className="w-full max-w-[520px] px-7 py-6 space-y-4">
          <h2 className="text-center font-display text-xl font-semibold text-stone-100">
            Guardar partida
          </h2>

          <div
            role="listbox"
            aria-label="Partidas guardadas"
            className="h-44 overflow-y-auto necrotic-scroll bg-[#040605] border-2 border-[#4f5951] shadow-[inset_0_2px_10px_rgba(0,0,0,0.95)] p-1 space-y-0.5"
          >
            {saves.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-stone-400">
                No hay partidas guardadas en este perfil.
              </div>
            ) : (
              saves.map((save) => {
                const selected = save.id === selectedSaveId;
                return (
                  <button
                    key={save.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      necroticAudio.playClick();
                      setSelectedSaveId(save.id);
                      setSaveNameInput(save.name);
                      setSaveFeedback(null);
                    }}
                    className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-sm cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#1226a8] text-white'
                        : 'text-stone-200 hover:bg-emerald-950/50'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-amber-300 shrink-0" />
                      <span className="truncate font-medium">{save.name}</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums opacity-75 shrink-0">
                      {formatSaveDate(save.savedAt)}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <input
            type="text"
            autoFocus
            maxLength={36}
            value={saveNameInput}
            placeholder="Nombre de la partida guardada..."
            onChange={(e) => {
              setSaveNameInput(e.target.value);
              if (saveFeedback) setSaveFeedback(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAttemptSave();
              }
            }}
            className="w-full px-3 py-1.5 text-sm bg-[#040605] border-2 border-[#5c5944] focus:border-amber-400 text-stone-100 placeholder:text-stone-500 focus:outline-none shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)]"
          />

          {saveFeedback && (
            <p className="text-xs text-amber-300 text-center">{saveFeedback}</p>
          )}

          <div className="grid grid-cols-3 gap-3 pt-1">
            <WarcraftMenuPlate onClick={handleAttemptSave}>
              <HotkeyLabel text="Guardar" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              disabled={!selectedSave}
              onClick={() => {
                if (!selectedSave) return;
                necroticAudio.playClick();
                setView('CONFIRM_DELETE');
              }}
            >
              <HotkeyLabel text="Eliminar" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setView('MENU');
              }}
            >
              <HotkeyLabel text="Cancelar" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>
        </WarcraftGothicFrame>
      )}

      {view === 'CONFIRM_OVERWRITE' && (
        <WarcraftGothicFrame className="w-full max-w-[440px] px-7 py-6 space-y-5 text-center">
          <h2 className="font-display text-xl font-semibold text-stone-100">
            Sobrescribir partida guardada
          </h2>
          <p className="text-sm text-[#facc15] leading-relaxed">
            ¿Seguro que quieres sobrescribir el archivo de partida existente &apos;
            {trimmedSaveName}&apos;?
          </p>
          <div className="grid grid-cols-2 gap-4 pt-1">
            <WarcraftMenuPlate onClick={handleConfirmOverwrite}>
              <HotkeyLabel text="Sobrescribir" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setView('SAVE');
              }}
            >
              <HotkeyLabel text="Cancelar" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>
        </WarcraftGothicFrame>
      )}

      {view === 'CONFIRM_DELETE' && selectedSave && (
        <WarcraftGothicFrame className="w-full max-w-[440px] px-7 py-6 space-y-5 text-center">
          <h2 className="font-display text-xl font-semibold text-stone-100">
            Borrar partida guardada
          </h2>
          <p className="text-sm text-[#facc15] leading-relaxed">
            ¿Seguro que quieres borrar la partida guardada &apos;
            {selectedSave.name}&apos;?
          </p>
          <div className="grid grid-cols-2 gap-4 pt-1">
            <WarcraftMenuPlate onClick={handleConfirmDelete}>
              <span className="text-[#facc15]">Eliminar</span>
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setView('SAVE');
              }}
            >
              <HotkeyLabel text="Cancelar" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>
        </WarcraftGothicFrame>
      )}

      {view === 'LOAD' && (
        <WarcraftGothicFrame className="w-full max-w-[520px] px-7 py-6 space-y-5">
          <h2 className="text-center font-display text-xl font-semibold text-stone-100">
            Cargar partida
          </h2>

          <div
            role="listbox"
            aria-label="Partidas disponibles para cargar"
            className="h-44 overflow-y-auto necrotic-scroll bg-[#040605] border-2 border-[#4f5951] shadow-[inset_0_2px_10px_rgba(0,0,0,0.95)] p-1 space-y-0.5"
          >
            {saves.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-stone-400">
                No hay partidas guardadas en este perfil.
              </div>
            ) : (
              saves.map((save) => {
                const selected = save.id === selectedSaveId;
                return (
                  <button
                    key={save.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      necroticAudio.playClick();
                      setSelectedSaveId(save.id);
                    }}
                    onDoubleClick={() => {
                      necroticAudio.playSaveConfirm();
                      onLoadSave(save);
                    }}
                    className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-sm cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#1226a8] text-white'
                        : 'text-stone-200 hover:bg-emerald-950/50'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-amber-300 shrink-0" />
                      <span className="truncate font-medium">{save.name}</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums opacity-75 shrink-0">
                      {save.map.name} · {formatSaveDuration(save.world.timeSec)}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between gap-6 pt-1">
            <WarcraftMenuPlate
              disabled={!selectedSave}
              onClick={handleConfirmLoad}
              className="w-44"
            >
              <HotkeyLabel text="Cargar" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setView('MENU');
              }}
              className="w-44"
            >
              <HotkeyLabel text="Cancelar" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>
        </WarcraftGothicFrame>
      )}

      {view === 'OPTIONS' && (
        <WarcraftGothicFrame className="w-full max-w-[390px] px-7 py-6 space-y-5">
          <h2 className="text-center font-display text-xl font-semibold text-stone-100">
            Opciones
          </h2>

          <div className="space-y-2.5">
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setDraftSettings(structuredClone(settings));
                setJustSavedOpts(false);
                setActiveOptionsTab('GAMEPLAY');
                setView('OPTIONS_TAB');
              }}
            >
              <HotkeyLabel text="Jugabilidad" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setDraftSettings(structuredClone(settings));
                setJustSavedOpts(false);
                setActiveOptionsTab('VIDEO');
                setView('OPTIONS_TAB');
              }}
            >
              <HotkeyLabel text="Vídeo" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setDraftSettings(structuredClone(settings));
                setJustSavedOpts(false);
                setActiveOptionsTab('SOUND');
                setView('OPTIONS_TAB');
              }}
            >
              <HotkeyLabel text="Sonido" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>

          <div className="pt-14">
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setView('MENU');
              }}
            >
              <HotkeyLabel text="Menú Anterior" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>
        </WarcraftGothicFrame>
      )}

      {view === 'OPTIONS_TAB' && (
        <div className="w-full max-w-[560px] flex flex-col items-center gap-3">
          <OptionsDetailPanel
            activeTab={activeOptionsTab}
            draft={draftSettings}
            hasUnsavedChanges={hasUnsavedOpts}
            justSaved={justSavedOpts}
            onChange={(next) => {
              setJustSavedOpts(false);
              setDraftSettings(next);
            }}
          />
          <div className="w-full max-w-[540px] grid grid-cols-2 gap-3">
            <WarcraftMenuPlate
              disabled={!hasUnsavedOpts}
              onClick={() => {
                if (!hasUnsavedOpts) return;
                necroticAudio.playSaveConfirm();
                onSettingsChange(draftSettings);
                setJustSavedOpts(true);
              }}
            >
              <HotkeyLabel text="Aceptar" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setDraftSettings(structuredClone(settings));
                setView('OPTIONS');
              }}
            >
              <HotkeyLabel text="Menú Anterior" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>
        </div>
      )}

      {view === 'END_GAME' && (
        <WarcraftGothicFrame className="w-full max-w-[390px] px-7 py-6 space-y-5">
          <h2 className="text-center font-display text-xl font-semibold text-stone-100">
            Opciones de fin de la partida
          </h2>

          <div className="space-y-2.5">
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                onRestartMatch();
              }}
            >
              <HotkeyLabel text="Reiniciar misión" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                onExitMatch();
              }}
            >
              <HotkeyLabel text="Salir misión" hotkeyIndex={0} />
            </WarcraftMenuPlate>
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                onExitProgram();
              }}
            >
              <HotkeyLabel text="Salir programa" hotkeyIndex={1} />
            </WarcraftMenuPlate>
          </div>

          <div className="pt-14">
            <WarcraftMenuPlate
              onClick={() => {
                necroticAudio.playClick();
                setView('MENU');
              }}
            >
              <HotkeyLabel text="Menú Anterior" hotkeyIndex={0} />
            </WarcraftMenuPlate>
          </div>
        </WarcraftGothicFrame>
      )}
    </div>
  );
}

function WarcraftGothicFrame({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative bg-[#050807]/95 border-[3px] border-[#5f5d4b] shadow-[0_0_0_2px_#1b1c18,0_26px_70px_rgba(0,0,0,0.96),inset_0_0_28px_rgba(0,0,0,0.9)] ${className}`}
    >
      {/* Subtle studded rim corners mimicking Warcraft III frame */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full bg-[#4a4356] border border-[#8e8599]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#4a4356] border border-[#8e8599]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-full bg-[#4a4356] border border-[#8e8599]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#4a4356] border border-[#8e8599]"
      />
      {children}
    </div>
  );
}

function WarcraftMenuPlate({
  children,
  onClick,
  disabled = false,
  className = '',
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`w-full py-2 px-4 text-sm font-display font-semibold tracking-wide border transition-colors ${
        disabled
          ? 'bg-[#070a09] border-[#292d27] text-stone-600 cursor-not-allowed opacity-55'
          : 'bg-gradient-to-b from-[#161a18] via-[#090c0b] to-[#040605] border-[#6b6236] hover:border-amber-400 hover:from-[#1f2621] shadow-[inset_0_1px_0_rgba(255,235,160,0.14),0_4px_12px_rgba(0,0,0,0.85)] cursor-pointer'
      } ${className}`}
    >
      {children}
    </button>
  );
}

function HotkeyLabel({
  text,
  hotkeyIndex,
}: {
  text: string;
  hotkeyIndex: number;
}) {
  const before = text.slice(0, hotkeyIndex);
  const char = text[hotkeyIndex] ?? '';
  const after = text.slice(hotkeyIndex + 1);
  return (
    <span className="text-[#eab308]">
      {before}
      <span className="text-white">{char}</span>
      {after}
    </span>
  );
}
