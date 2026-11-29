import {
  Check,
  ChevronDown,
  CornerLeftUp,
  Folder,
  FolderOpen,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { necroticAudio } from '../audio/necroticAudio';
import {
  createGameMapOnDisk,
  DEFAULT_ADVANCED_OPTIONS,
  deleteGameMapOnDisk,
  FALLBACK_MAPS,
  fetchGameMaps,
  PLAYER_COLORS,
  RACE_FACTIONS,
  saveLocalCachedMaps,
  type AdvancedMatchOptions,
  type FactionOption,
  type GameMap,
  type MapFolder,
  type MatchPlayerSlot,
  type ObserverOption,
  type RaceOption,
  type SlotController,
  type VisibilityOption,
} from '../types/maps';
import type { LanMatch } from '../types/profiles';
import { NecroticEdgeSparks } from './NecroticEdgeSparks';
import { useNecroticTooltip } from './NecroticTooltip';

interface CustomMatchSetupProps {
  mode: 'SINGLE_PLAYER' | 'MULTIPLAYER';
  playerName: string;
  onBack: () => void;
  onUnlockAchievement?: (id: string) => void;
  onCreateLanMatch?: (match: Omit<LanMatch, 'id' | 'seed'>) => void;
  onLaunchMatch?: (map: GameMap, slots: MatchPlayerSlot[]) => void;
}

const RACES: RaceOption[] = [
  'Aleatorio',
  'Muertos Vivientes',
  'Humanos',
  'Enanos',
  'Elfos',
];

const CONTROLLERS: SlotController[] = [
  'Ordenador (normal)',
  'Ordenador (fácil)',
  'Ordenador (cruel)',
  'Abierto',
  'Cerrado',
];

const HANDICAPS = [100, 90, 80, 70, 60, 50];

const OBSERVER_OPTIONS: ObserverOption[] = [
  'Sin observadores',
  'Observadores tras derrota',
  'Observadores completos',
  'Árbitros',
];

const VISIBILITY_OPTIONS: VisibilityOption[] = [
  'Predeterminado',
  'Ocultar terreno',
  'Mapa explorado',
  'Siempre visible',
];

function buildSlotsForMap(
  maxPlayers: number,
  playerName: string,
  mode: 'SINGLE_PLAYER' | 'MULTIPLAYER'
): MatchPlayerSlot[] {
  const count = Math.max(2, Math.min(8, maxPlayers));
  return Array.from({ length: count }, (_, idx) => {
    const defaultRace: RaceOption =
      idx === 0 ? 'Muertos Vivientes' : idx === 1 ? 'Humanos' : 'Aleatorio';
    const defaultFaction: FactionOption = RACE_FACTIONS[defaultRace][0];
    return {
      slotIndex: idx,
      isHuman: idx === 0,
      controller:
        idx === 0
          ? 'Jugador'
          : mode === 'MULTIPLAYER' && idx % 2 === 1
          ? 'Abierto'
          : 'Ordenador (normal)',
      name: idx === 0 ? playerName || 'Comandante' : `Jugador ${idx + 1}`,
      race: defaultRace,
      faction: defaultFaction,
      team: (idx % 2) + 1,
      colorId: PLAYER_COLORS[idx % PLAYER_COLORS.length].id,
      handicap: 100,
    };
  });
}

export function CustomMatchSetup({
  mode,
  playerName,
  onBack,
  onUnlockAchievement,
  onCreateLanMatch,
  onLaunchMatch,
}: CustomMatchSetupProps) {
  const [maps, setMaps] = useState<GameMap[]>(FALLBACK_MAPS);
  const [currentFolder, setCurrentFolder] = useState<MapFolder>('ROOT');
  const [selectedMapId, setSelectedMapId] = useState<string>(
    FALLBACK_MAPS[0].id
  );
  const [rightPanelMode, setRightPanelMode] = useState<
    'MAP_INFO' | 'ADVANCED_OPTIONS'
  >('MAP_INFO');
  const [advanced, setAdvanced] = useState<AdvancedMatchOptions>(
    DEFAULT_ADVANCED_OPTIONS
  );
  const [slots, setSlots] = useState<MatchPlayerSlot[]>(() =>
    buildSlotsForMap(FALLBACK_MAPS[0].maxPlayers, playerName, mode)
  );

  // Multiplayer room details when mode === 'MULTIPLAYER'
  const [roomName, setRoomName] = useState(
    `Partida de ${playerName || 'Comandante'}`
  );
  const [gameSpeed, setGameSpeed] = useState<'Lenta' | 'Normal' | 'Rápida'>(
    'Rápida'
  );

  // Add-map modal & feedback
  const [showAddMapModal, setShowAddMapModal] = useState(false);
  const [newMapName, setNewMapName] = useState('');
  const [newMapMaxPlayers, setNewMapMaxPlayers] = useState<number>(4);
  const [newMapSize, setNewMapSize] = useState<'Pequeño' | 'Mediano' | 'Grande'>(
    'Mediano'
  );
  const [newMapTileset, setNewMapTileset] = useState('Necrópolis Sombría');
  const [newMapDescription, setNewMapDescription] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isSyncingMaps, setIsSyncingMaps] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tooltipCtx = useNecroticTooltip();

  const refreshMapsFromDisk = useCallback(async () => {
    setIsSyncingMaps(true);
    const loaded = await fetchGameMaps();
    setMaps(loaded);
    setIsSyncingMaps(false);
    return loaded;
  }, []);

  useEffect(() => {
    void refreshMapsFromDisk();
  }, [refreshMapsFromDisk]);

  const visibleMaps = useMemo(
    () => maps.filter((m) => m.folder === currentFolder),
    [currentFolder, maps]
  );

  const selectedMap = useMemo(() => {
    const exact = maps.find((m) => m.id === selectedMapId);
    if (exact) return exact;
    return visibleMaps[0] ?? maps[0] ?? FALLBACK_MAPS[0];
  }, [maps, selectedMapId, visibleMaps]);

  // Rebuild player slots when selectedMap changes
  useEffect(() => {
    setSlots(buildSlotsForMap(selectedMap.maxPlayers, playerName, mode));
    setStatusNotice(null);
  }, [selectedMap.id, selectedMap.maxPlayers, playerName, mode]);

  const handleToggleRightPanel = useCallback(() => {
    necroticAudio.playClick();
    setRightPanelMode((prev) =>
      prev === 'MAP_INFO' ? 'ADVANCED_OPTIONS' : 'MAP_INFO'
    );
  }, []);

  const handleStartMatch = useCallback(() => {
    necroticAudio.playSaveConfirm();
    if (mode === 'MULTIPLAYER' && onCreateLanMatch) {
      const activePlayers = slots.filter((s) => s.controller !== 'Cerrado');
      onCreateLanMatch({
        name: roomName.trim() || selectedMap.name,
        host: playerName.trim() || 'Comandante',
        playersCurrent: 1,
        playersMax: Math.max(2, activePlayers.length),
        mapName: selectedMap.name,
        mapSize: `${selectedMap.mapSize} (${
          selectedMap.mapSize === 'Pequeño'
            ? '96×96'
            : selectedMap.mapSize === 'Mediano'
            ? '128×128'
            : '160×160'
        })`,
        tileset: selectedMap.tileset,
        gameSpeed,
      });
      return;
    }

    onUnlockAchievement?.('skirmish');
    if (onLaunchMatch) {
      onLaunchMatch(selectedMap, slots);
      return;
    }
    setStatusNotice(
      `Iniciando "${selectedMap.name}" (${slots.length} jugadores · Visibilidad: ${advanced.visibility})...`
    );
  }, [
    advanced.visibility,
    gameSpeed,
    mode,
    onCreateLanMatch,
    onLaunchMatch,
    onUnlockAchievement,
    playerName,
    roomName,
    selectedMap,
    slots,
  ]);

  // Keyboard shortcuts: (I)nformación del Mapa, (E)mpezar partida, (C)ancelar / Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        if (e.key === 'Escape') {
          if (showAddMapModal) {
            setShowAddMapModal(false);
          } else {
            onBack();
          }
        }
        return;
      }

      const key = e.key.toLowerCase();
      if (showAddMapModal) {
        if (key === 'escape') {
          e.preventDefault();
          setShowAddMapModal(false);
        }
        return;
      }

      if (key === 'i' && rightPanelMode === 'ADVANCED_OPTIONS') {
        e.preventDefault();
        handleToggleRightPanel();
      } else if (key === 'e') {
        e.preventDefault();
        handleStartMatch();
      } else if (key === 'c' || key === 'escape') {
        e.preventDefault();
        necroticAudio.playClick();
        onBack();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleStartMatch,
    handleToggleRightPanel,
    onBack,
    rightPanelMode,
    showAddMapModal,
  ]);

  const handleAddMapSubmit = async () => {
    const trimmed = newMapName.trim();
    if (!trimmed) return;
    necroticAudio.playSaveConfirm();

    const created = await createGameMapOnDisk({
      name: trimmed,
      folder: currentFolder,
      maxPlayers: newMapMaxPlayers,
      mapSize: newMapSize,
      tileset: newMapTileset,
      description:
        newMapDescription.trim() ||
        `Mapa personalizado creado en la carpeta ${
          currentFolder === 'DOWNLOADED' ? 'Mapas/Mapas descargados' : 'Mapas'
        }.`,
    });

    const next = [...maps, created].sort((a, b) =>
      a.name.localeCompare(b.name, 'es')
    );
    setMaps(next);
    saveLocalCachedMaps(next);
    setSelectedMapId(created.id);
    setNewMapName('');
    setNewMapDescription('');
    setShowAddMapModal(false);
    setStatusNotice(
      `Mapa "${created.name}" guardado en ${
        currentFolder === 'DOWNLOADED' ? 'Mapas/Mapas descargados' : 'Mapas'
      }.`
    );
  };

  const handleImportMapFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const rawName =
        typeof parsed.name === 'string' && parsed.name.trim()
          ? parsed.name.trim()
          : file.name.replace(/\.(json|avmap)$/i, '');
      const rawMax = Number(parsed.maxPlayers);
      const maxPlayers =
        Number.isFinite(rawMax) && rawMax >= 2 && rawMax <= 8
          ? Math.round(rawMax)
          : 4;
      const mapSize: 'Pequeño' | 'Mediano' | 'Grande' =
        parsed.mapSize === 'Pequeño' ||
        parsed.mapSize === 'Mediano' ||
        parsed.mapSize === 'Grande'
          ? parsed.mapSize
          : maxPlayers <= 2
          ? 'Pequeño'
          : maxPlayers <= 4
          ? 'Mediano'
          : 'Grande';

      const created = await createGameMapOnDisk({
        name: rawName,
        folder: currentFolder,
        maxPlayers,
        mapSize,
        tileset:
          typeof parsed.tileset === 'string' && parsed.tileset.trim()
            ? parsed.tileset.trim()
            : 'Necrópolis Sombría',
        description:
          typeof parsed.description === 'string' && parsed.description.trim()
            ? parsed.description.trim()
            : `Mapa importado desde "${file.name}".`,
      });

      const next = [...maps, created].sort((a, b) =>
        a.name.localeCompare(b.name, 'es')
      );
      setMaps(next);
      saveLocalCachedMaps(next);
      setSelectedMapId(created.id);
      necroticAudio.playSaveConfirm();
      setStatusNotice(
        `Mapa "${created.name}" importado a ${
          currentFolder === 'DOWNLOADED' ? 'Mapas/Mapas descargados' : 'Mapas'
        }.`
      );
    } catch {
      setStatusNotice(
        'No se pudo leer el archivo. Usa un archivo .json o .avmap válido.'
      );
    }
  };

  const handleRemoveSelectedMap = async () => {
    if (!selectedMap) return;
    if (maps.length <= 1) {
      setStatusNotice('Debe permanecer al menos un mapa disponible.');
      return;
    }

    necroticAudio.playClick();
    await deleteGameMapOnDisk(selectedMap.id);
    const next = maps.filter((m) => m.id !== selectedMap.id);
    setMaps(next);
    saveLocalCachedMaps(next);

    const nextVisible = next.filter((m) => m.folder === currentFolder);
    if (nextVisible.length > 0) {
      setSelectedMapId(nextVisible[0].id);
    } else if (next.length > 0) {
      setCurrentFolder(next[0].folder);
      setSelectedMapId(next[0].id);
    }
    setStatusNotice(`Mapa "${selectedMap.name}" eliminado de la carpeta.`);
  };

  const updateSlot = (idx: number, patch: Partial<MatchPlayerSlot>) => {
    setSlots((prev) =>
      prev.map((s) => (s.slotIndex === idx ? { ...s, ...patch } : s))
    );
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pt-20 sm:pt-24 pb-4 px-4 sm:px-7 pointer-events-none select-none overflow-hidden">
      {/* Subtle dark framing vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#040706]/80 via-[#040706]/30 to-[#030504]/85"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.avmap,application/json"
        className="hidden"
        onChange={handleImportMapFile}
      />

      <div className="relative z-10 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.55fr_0.95fr] gap-4 sm:gap-5 pointer-events-auto">
        {/* LEFT COLUMN: Top (Mapas Browser) + Bottom (Player Slots) */}
        <div className="min-h-0 flex flex-col gap-4">
          {/* Top-Left: Configuración de la partida + Mapas & Mapas descargados */}
          <section
            aria-label="Configuración de la partida"
            className="bg-gradient-to-b from-[#131c18]/95 via-[#0a100d]/95 to-[#060908]/95 border border-emerald-500/35 shadow-[0_20px_50px_rgba(0,0,0,0.92)] backdrop-blur-md p-4 grid grid-cols-1 md:grid-cols-[0.85fr_1.45fr] gap-4"
          >
            {/* Left sub-header & folder/create controls */}
            <div className="flex flex-col justify-between gap-3">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#5eff9d] leading-tight">
                  Configuración de la partida
                </h2>
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-100/70">
                  <FolderOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate font-mono">
                    {currentFolder === 'ROOT'
                      ? 'Mapas/'
                      : 'Mapas/Mapas descargados/'}
                  </span>
                </div>

                {mode === 'MULTIPLAYER' && (
                  <div className="mt-3 space-y-2 pt-2.5 border-t border-emerald-500/15">
                    <div>
                      <label
                        htmlFor="custom-room-name"
                        className="block text-[11px] font-medium text-emerald-100/75 mb-1"
                      >
                        Nombre de sala LAN
                      </label>
                      <input
                        id="custom-room-name"
                        type="text"
                        maxLength={32}
                        value={roomName}
                        onChange={(e) => setRoomName(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#070b09] border border-[#35473d] focus:border-emerald-400 text-emerald-50 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['Lenta', 'Normal', 'Rápida'] as const).map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => {
                            necroticAudio.playClick();
                            setGameSpeed(spd);
                          }}
                          className={`flex-1 py-1 text-[11px] border cursor-pointer transition-colors ${
                            gameSpeed === spd
                              ? 'bg-emerald-950/90 border-emerald-400 text-[#5eff9d]'
                              : 'bg-[#080d0b] border-[#2d3b34] text-emerald-100/65 hover:text-white'
                          }`}
                        >
                          {spd}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Add / Import / Delete Map Actions */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-emerald-500/15">
                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    setShowAddMapModal(true);
                  }}
                  className="px-2.5 py-1.5 flex items-center gap-1 text-[11px] font-semibold bg-[#101a15] border border-emerald-500/45 text-[#5eff9d] hover:text-white hover:border-emerald-400 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Añadir mapa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    fileInputRef.current?.click();
                  }}
                  className="px-2.5 py-1.5 flex items-center gap-1 text-[11px] font-semibold bg-[#0c1310] border border-[#35473d] text-emerald-100/85 hover:text-white hover:border-emerald-400/70 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importar
                </button>
                <button
                  type="button"
                  onClick={() => void handleRemoveSelectedMap()}
                  disabled={maps.length <= 1}
                  title="Eliminar el mapa seleccionado de la carpeta"
                  className="px-2.5 py-1.5 flex items-center gap-1 text-[11px] font-semibold bg-[#0c1310] border border-[#35473d] text-emerald-100/80 hover:text-amber-200 hover:border-amber-400/70 disabled:opacity-40 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Quitar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    void refreshMapsFromDisk();
                  }}
                  title="Recargar mapas desde la carpeta Mapas del juego"
                  className="p-1.5 bg-[#0c1310] border border-[#35473d] text-emerald-100/75 hover:text-[#5eff9d] hover:border-emerald-400/70 cursor-pointer transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      isSyncingMaps ? 'animate-spin' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Folder & Maps Listbox matching image_676ca9ae.png */}
            <div
              role="listbox"
              aria-label="Lista de carpetas y mapas"
              className="h-44 overflow-y-auto necrotic-scroll bg-[#060908]/95 border border-[#35473d] shadow-[inset_0_2px_12px_rgba(0,0,0,0.95)] p-1.5 space-y-1"
            >
              {currentFolder === 'ROOT' ? (
                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    setCurrentFolder('DOWNLOADED');
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2.5 text-left text-sm font-medium text-amber-200/95 hover:bg-emerald-950/45 border border-transparent hover:border-emerald-500/30 cursor-pointer transition-colors"
                >
                  <Folder className="w-4 h-4 text-amber-400 fill-amber-400/30 shrink-0" />
                  <span className="truncate">Mapas descargados</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    setCurrentFolder('ROOT');
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2.5 text-left text-sm font-medium text-amber-200/95 hover:bg-emerald-950/45 border border-transparent hover:border-emerald-500/30 cursor-pointer transition-colors"
                >
                  <CornerLeftUp className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="truncate">.. (Mapas)</span>
                </button>
              )}

              {visibleMaps.length === 0 ? (
                <div className="py-6 text-center text-xs text-emerald-100/45">
                  Esta carpeta no contiene mapas todavía. Usa &quot;Añadir mapa&quot; o &quot;Importar&quot;.
                </div>
              ) : (
                visibleMaps.map((map) => {
                  const isSelected = map.id === selectedMap.id;
                  return (
                    <button
                      key={map.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        necroticAudio.playClick();
                        setSelectedMapId(map.id);
                      }}
                      className={[
                        'w-full px-3 py-1.5 flex items-center gap-2.5 text-left text-sm border transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-emerald-950/90 border-emerald-400/80 text-white shadow-[0_0_12px_rgba(52,211,153,0.2)]'
                          : 'bg-transparent border-transparent text-emerald-100/85 hover:bg-emerald-950/40 hover:border-emerald-500/30',
                      ].join(' ')}
                    >
                      <span className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-[10px] font-mono font-bold tabular-nums bg-[#121c17] border border-amber-400/60 text-amber-200">
                        {map.maxPlayers}
                      </span>
                      <span className="truncate">{map.name}</span>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Bottom-Left: Player Slots Table (Controller, Race, Team, Color, Handicap) */}
          <section
            aria-label="Ranuras de jugadores"
            className="flex-1 min-h-0 bg-gradient-to-b from-[#111915]/92 via-[#090f0c]/92 to-[#050807]/92 border border-emerald-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.9)] backdrop-blur-md p-3.5 sm:p-4 flex flex-col"
          >
            <div className="grid grid-cols-[1.25fr_0.95fr_1.15fr_0.8fr_0.5fr_0.65fr] gap-2 px-1 pb-2 mb-2 border-b border-emerald-500/15 text-[11px] font-semibold uppercase tracking-wider text-emerald-200/55">
              <span>Jugador</span>
              <span>Raza</span>
              <span>Facción</span>
              <span>Equipo</span>
              <span>Color</span>
              <span>Handicap</span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto necrotic-scroll space-y-2 pr-1">
              {slots.map((slot) => {
                const isClosed = slot.controller === 'Cerrado';
                const currentColor =
                  PLAYER_COLORS.find((c) => c.id === slot.colorId) ??
                  PLAYER_COLORS[0];
                const effectiveRace: RaceOption = advanced.randomRaces
                  ? 'Aleatorio'
                  : slot.race;
                const factionOptions = RACE_FACTIONS[effectiveRace];
                const effectiveFaction: FactionOption =
                  factionOptions.includes(slot.faction)
                    ? slot.faction
                    : factionOptions[0];

                return (
                  <div
                    key={slot.slotIndex}
                    className={`grid grid-cols-[1.25fr_0.95fr_1.15fr_0.8fr_0.5fr_0.65fr] gap-2 items-center ${
                      isClosed ? 'opacity-45' : ''
                    }`}
                  >
                    {/* Slot 0 = Player Name, Slots 1..N = Controller dropdown */}
                    {slot.isHuman ? (
                      <div className="px-2.5 py-1.5 text-xs font-semibold bg-[#080d0b] border border-[#3a4b42] text-[#5eff9d] truncate">
                        {slot.name}
                      </div>
                    ) : (
                      <InlineSelect
                        value={slot.controller}
                        options={CONTROLLERS.map((c) => ({ value: c, label: c }))}
                        onChange={(val) =>
                          updateSlot(slot.slotIndex, {
                            controller: val as SlotController,
                          })
                        }
                      />
                    )}

                    {/* Raza selector (locked to Aleatorio when randomRaces enabled) */}
                    <InlineSelect
                      value={effectiveRace}
                      disabled={advanced.randomRaces || isClosed}
                      options={RACES.map((r) => ({ value: r, label: r }))}
                      onChange={(val) => {
                        const nextRace = val as RaceOption;
                        updateSlot(slot.slotIndex, {
                          race: nextRace,
                          faction: RACE_FACTIONS[nextRace][0],
                        });
                      }}
                    />

                    {/* Facción selector dependent on chosen Raza */}
                    <InlineSelect
                      value={effectiveFaction}
                      disabled={advanced.randomRaces || isClosed}
                      options={factionOptions.map((f) => ({
                        value: f,
                        label: f,
                      }))}
                      onChange={(val) =>
                        updateSlot(slot.slotIndex, {
                          faction: val as FactionOption,
                        })
                      }
                    />

                    {/* Team selector */}
                    <InlineSelect
                      value={String(slot.team)}
                      disabled={isClosed}
                      options={Array.from(
                        { length: selectedMap.maxPlayers },
                        (_, tIdx) => ({
                          value: String(tIdx + 1),
                          label: `Equipo ${tIdx + 1}`,
                        })
                      )}
                      onChange={(val) =>
                        updateSlot(slot.slotIndex, { team: Number(val) })
                      }
                    />

                    {/* Color selector */}
                    <ColorSwatchSelect
                      value={currentColor}
                      disabled={isClosed}
                      onChange={(colorId) =>
                        updateSlot(slot.slotIndex, { colorId })
                      }
                    />

                    {/* Handicap selector with Warcraft III tooltip */}
                    <div
                      onPointerEnter={(e) => {
                        tooltipCtx?.showTooltip({
                          title: 'Handicap',
                          description:
                            'Este porcentaje determinará el número máximo de puntos de impacto de las unidades de este jugador.',
                          placement: 'top',
                          rect: e.currentTarget.getBoundingClientRect(),
                        });
                      }}
                      onPointerLeave={() => tooltipCtx?.hideTooltip()}
                    >
                      <InlineSelect
                        value={String(slot.handicap)}
                        disabled={isClosed}
                        options={HANDICAPS.map((h) => ({
                          value: String(h),
                          label: `${h}%`,
                        }))}
                        onChange={(val) =>
                          updateSlot(slot.slotIndex, { handicap: Number(val) })
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {statusNotice && (
              <p className="mt-2 pt-2 border-t border-emerald-500/15 text-xs font-medium text-[#5eff9d]">
                {statusNotice}
              </p>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Top (Map Info OR Opciones Avanzadas) + Bottom (Empezar partida / Cancelar) */}
        <div className="min-h-0 flex flex-col justify-between gap-4">
          <div className="relative flex-1 min-h-0">
            <NecroticEdgeSparks active variant="panel" />
            <section
              aria-label={
                rightPanelMode === 'MAP_INFO'
                  ? 'Información del mapa'
                  : 'Opciones avanzadas'
              }
              className="h-full bg-gradient-to-b from-[#131c18]/95 via-[#0a100d]/95 to-[#060908]/95 border border-emerald-500/35 shadow-[0_24px_60px_rgba(0,0,0,0.92)] backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between"
            >
              {rightPanelMode === 'MAP_INFO' ? (
                <div className="flex-1 min-h-0 flex flex-col justify-between space-y-3">
                  <div className="space-y-3 overflow-y-auto necrotic-scroll pr-1">
                    {/* Map Header */}
                    <div className="flex items-center justify-center gap-2.5 pb-2 border-b border-emerald-500/15">
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-bold tabular-nums bg-[#121c17] border border-amber-400/70 text-amber-200">
                        {selectedMap.maxPlayers}
                      </span>
                      <h3 className="font-display text-lg font-bold text-white tracking-wide truncate">
                        {selectedMap.name}
                      </h3>
                    </div>

                    {/* Minimap */}
                    <div className="flex justify-center">
                      <div className="relative w-40 h-40 sm:w-44 sm:h-44 bg-[#050807] border-2 border-[#3a4b42] shadow-[inset_0_0_24px_rgba(0,0,0,0.95),0_8px_20px_rgba(0,0,0,0.85)] overflow-hidden">
                        <MapPreviewSvg
                          seed={selectedMap.seed}
                          cornerMines={
                            selectedMap.cornerMines ??
                            (selectedMap.id === 'map-bahia-valdris' ? 4 : 0)
                          }
                        />
                        <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-[#4b5e54]" />
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#4b5e54]" />
                        <span className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-[#4b5e54]" />
                        <span className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-[#4b5e54]" />
                      </div>
                    </div>

                    {/* 3 Metadata Rows matching image_676ca9ae.png */}
                    <dl className="space-y-1.5 text-xs pt-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-[#5eff9d]/85">
                          Jugadores propuestos:
                        </dt>
                        <dd className="font-mono tabular-nums text-emerald-50">
                          {selectedMap.proposedPlayers}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-[#5eff9d]/85">Tamaño del mapa:</dt>
                        <dd className="text-emerald-50">
                          {selectedMap.mapSize}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="text-[#5eff9d]/85">Conjunto gráfico:</dt>
                        <dd className="text-emerald-50">
                          {selectedMap.tileset}
                        </dd>
                      </div>
                    </dl>

                    {/* Map Description */}
                    <div className="pt-2 border-t border-emerald-500/15 space-y-1">
                      <div className="text-xs font-semibold text-[#5eff9d]/90">
                        Descripción del mapa:
                      </div>
                      <p className="text-xs text-emerald-50/80 leading-relaxed">
                        {selectedMap.description}
                      </p>
                    </div>
                  </div>

                  {/* Toggle to Opciones Avanzadas */}
                  <button
                    type="button"
                    onClick={handleToggleRightPanel}
                    className="w-full py-2.5 font-display text-sm font-bold tracking-wide bg-gradient-to-b from-[#1a2921] via-[#0e1712] to-[#080d0a] border border-emerald-400/70 hover:border-emerald-300 text-[#5eff9d] hover:text-white shadow-[0_8px_18px_rgba(0,0,0,0.85)] cursor-pointer transition-colors"
                  >
                    Opciones Avanzadas
                  </button>
                </div>
              ) : (
                /* Opciones Avanzadas matching image_623662cc.png */
                <div className="flex-1 min-h-0 flex flex-col justify-between space-y-3">
                  <div className="space-y-3.5 overflow-y-auto necrotic-scroll pr-1">
                    <div className="pb-2 border-b border-emerald-500/15">
                      <h3 className="font-display text-lg font-bold text-white tracking-wide">
                        Opciones avanzadas
                      </h3>
                    </div>

                    <div className="space-y-2.5">
                      <AdvancedCheckboxRow
                        label="Fijar equipos:"
                        checked={advanced.lockTeams}
                        onChange={(checked) =>
                          setAdvanced((prev) => ({
                            ...prev,
                            lockTeams: checked,
                          }))
                        }
                      />
                      <AdvancedCheckboxRow
                        label="Reunir equipos:"
                        checked={advanced.teamsTogether}
                        onChange={(checked) =>
                          setAdvanced((prev) => ({
                            ...prev,
                            teamsTogether: checked,
                          }))
                        }
                      />
                      <AdvancedCheckboxRow
                        label="Control unidad compartido:"
                        checked={advanced.fullSharedUnitControl}
                        onChange={(checked) =>
                          setAdvanced((prev) => ({
                            ...prev,
                            fullSharedUnitControl: checked,
                          }))
                        }
                      />
                      <AdvancedCheckboxRow
                        label="Razas aleatorias:"
                        checked={advanced.randomRaces}
                        onChange={(checked) =>
                          setAdvanced((prev) => ({
                            ...prev,
                            randomRaces: checked,
                          }))
                        }
                      />
                      <AdvancedCheckboxRow
                        label="Héroe aleatorio:"
                        checked={advanced.randomHero}
                        onChange={(checked) =>
                          setAdvanced((prev) => ({
                            ...prev,
                            randomHero: checked,
                          }))
                        }
                      />
                    </div>

                    <div className="pt-2 border-t border-emerald-500/15 space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[#5eff9d]/90 shrink-0">
                          Observadores:
                        </span>
                        <div className="w-48">
                          <InlineSelect
                            value={advanced.observers}
                            options={OBSERVER_OPTIONS.map((o) => ({
                              value: o,
                              label: o,
                            }))}
                            onChange={(val) =>
                              setAdvanced((prev) => ({
                                ...prev,
                                observers: val as ObserverOption,
                              }))
                            }
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[#5eff9d]/90 shrink-0">
                          Visibilidad:
                        </span>
                        <div className="w-48">
                          <InlineSelect
                            value={advanced.visibility}
                            options={VISIBILITY_OPTIONS.map((v) => ({
                              value: v,
                              label: v,
                            }))}
                            onChange={(val) =>
                              setAdvanced((prev) => ({
                                ...prev,
                                visibility: val as VisibilityOption,
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Button switches to "(I)nformación del Mapa" */}
                  <button
                    type="button"
                    aria-keyshortcuts="I"
                    onClick={handleToggleRightPanel}
                    className="w-full py-2.5 font-display text-sm font-bold tracking-wide bg-gradient-to-b from-[#1a2921] via-[#0e1712] to-[#080d0a] border border-emerald-400/70 hover:border-emerald-300 text-[#5eff9d] hover:text-white shadow-[0_8px_18px_rgba(0,0,0,0.85)] cursor-pointer transition-colors"
                  >
                    <span className="text-emerald-300/80">(</span>
                    <span className="text-white font-extrabold drop-shadow-[0_0_8px_rgba(255,255,255,0.7)]">
                      I
                    </span>
                    <span className="text-emerald-300/80">)</span>nformación del
                    Mapa
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* Right-Bottom Action Box: Empezar partida & Cancelar */}
          <div className="bg-gradient-to-b from-[#131c18]/95 to-[#060908]/95 border border-emerald-500/35 shadow-[0_20px_50px_rgba(0,0,0,0.92)] p-3.5 flex flex-col gap-2.5">
            <button
              type="button"
              aria-keyshortcuts="E"
              onClick={handleStartMatch}
              className="w-full py-2.5 font-display text-sm font-extrabold tracking-wider bg-gradient-to-b from-[#1d3126] via-[#101e17] to-[#08100c] border border-emerald-400/85 text-[#5eff9d] hover:text-white hover:border-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.22)] cursor-pointer transition-colors"
            >
              <span className="text-white font-extrabold drop-shadow-[0_0_8px_rgba(255,255,255,0.75)]">
                E
              </span>
              mpezar partida
            </button>
            <button
              type="button"
              aria-keyshortcuts="C"
              onClick={() => {
                necroticAudio.playClick();
                onBack();
              }}
              className="w-full py-2.5 font-display text-sm font-bold tracking-wider bg-gradient-to-b from-[#181e1b] via-[#0d110f] to-[#070908] border border-[#3d4d44] hover:border-emerald-400/75 text-[#4ade80] hover:text-white cursor-pointer transition-colors"
            >
              <span className="text-white font-extrabold drop-shadow-[0_0_8px_rgba(255,255,255,0.75)]">
                C
              </span>
              ancelar
            </button>
          </div>
        </div>
      </div>

      {/* Add New Map Modal */}
      <AnimatePresence>
        {showAddMapModal && (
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
              className="w-full max-w-md bg-gradient-to-b from-[#131d18] via-[#0a100d] to-[#050807] border border-emerald-400/65 shadow-[0_24px_64px_rgba(0,0,0,0.95)] p-5 space-y-4"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-emerald-500/20">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#5eff9d]">
                    Añadir mapa a{' '}
                    {currentFolder === 'DOWNLOADED'
                      ? 'Mapas descargados'
                      : 'Mapas'}
                  </h3>
                  <p className="text-[11px] text-emerald-100/60">
                    Se guardará como archivo .json dentro de la carpeta del juego
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddMapModal(false)}
                  className="p-1 text-emerald-100/60 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="new-map-name"
                    className="block text-xs font-medium text-emerald-100/80 mb-1"
                  >
                    Nombre del mapa
                  </label>
                  <input
                    id="new-map-name"
                    type="text"
                    maxLength={40}
                    value={newMapName}
                    placeholder="Ej. Valle de la Bruma"
                    onChange={(e) => setNewMapName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#070b09] border border-[#35473d] focus:border-emerald-400 text-emerald-50 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="new-map-players"
                      className="block text-xs font-medium text-emerald-100/80 mb-1"
                    >
                      Jugadores
                    </label>
                    <select
                      id="new-map-players"
                      value={newMapMaxPlayers}
                      onChange={(e) =>
                        setNewMapMaxPlayers(Number(e.target.value))
                      }
                      className="w-full px-2.5 py-2 text-xs bg-[#070b09] border border-[#35473d] text-[#5eff9d] focus:outline-none"
                    >
                      <option value={2}>2 (1v1)</option>
                      <option value={4}>4 (2v2)</option>
                      <option value={6}>6 (3v3)</option>
                      <option value={8}>8 (4v4)</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="new-map-size"
                      className="block text-xs font-medium text-emerald-100/80 mb-1"
                    >
                      Tamaño
                    </label>
                    <select
                      id="new-map-size"
                      value={newMapSize}
                      onChange={(e) =>
                        setNewMapSize(
                          e.target.value as 'Pequeño' | 'Mediano' | 'Grande'
                        )
                      }
                      className="w-full px-2.5 py-2 text-xs bg-[#070b09] border border-[#35473d] text-[#5eff9d] focus:outline-none"
                    >
                      <option value="Pequeño">Pequeño</option>
                      <option value="Mediano">Mediano</option>
                      <option value="Grande">Grande</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="new-map-tileset"
                    className="block text-xs font-medium text-emerald-100/80 mb-1"
                  >
                    Conjunto gráfico
                  </label>
                  <input
                    id="new-map-tileset"
                    type="text"
                    maxLength={32}
                    value={newMapTileset}
                    onChange={(e) => setNewMapTileset(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-[#070b09] border border-[#35473d] text-emerald-50 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-map-desc"
                    className="block text-xs font-medium text-emerald-100/80 mb-1"
                  >
                    Descripción del mapa
                  </label>
                  <textarea
                    id="new-map-desc"
                    rows={3}
                    maxLength={220}
                    value={newMapDescription}
                    placeholder="Describe el terreno, los recursos y los puntos estratégicos..."
                    onChange={(e) => setNewMapDescription(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#070b09] border border-[#35473d] text-emerald-50 focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddMapModal(false)}
                  className="px-4 py-2 text-xs font-display font-semibold border border-[#3a4b42] text-emerald-100/80 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!newMapName.trim()}
                  onClick={() => void handleAddMapSubmit()}
                  className="px-4 py-2 text-xs font-display font-bold bg-emerald-950 border border-emerald-400/85 text-[#5eff9d] hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  Guardar mapa
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AdvancedCheckboxRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => {
        necroticAudio.playClick();
        onChange(!checked);
      }}
      className="w-full flex items-center justify-between gap-3 py-0.5 text-left group cursor-pointer"
    >
      <span
        className={`text-xs font-medium transition-colors ${
          checked
            ? 'text-[#5eff9d]'
            : 'text-emerald-100/65 group-hover:text-emerald-100'
        }`}
      >
        {label}
      </span>
      <span
        aria-hidden="true"
        className={`w-5 h-5 shrink-0 flex items-center justify-center border transition-all ${
          checked
            ? 'bg-gradient-to-b from-[#17281f] to-[#0a130e] border-emerald-400/80 shadow-[0_0_10px_rgba(74,222,128,0.28)]'
            : 'bg-[#090e0c] border-[#34443b] group-hover:border-emerald-500/50'
        }`}
      >
        {checked && <Check className="w-3.5 h-3.5 text-[#5eff9d] stroke-[3]" />}
      </span>
    </button>
  );
}

function InlineSelect({
  value,
  options,
  disabled = false,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  const currentLabel =
    options.find((o) => o.value === value)?.label ?? value;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          necroticAudio.playClick();
          setOpen((p) => !p);
        }}
        className={`w-full px-2 py-1.5 flex items-center justify-between gap-1 text-left text-xs border transition-colors ${
          disabled
            ? 'opacity-45 cursor-not-allowed bg-[#080c0a] border-[#26312b] text-emerald-100/50'
            : 'cursor-pointer bg-gradient-to-b from-[#161e1a] to-[#080c0a] border-[#3a4b42] hover:border-emerald-400/75 text-emerald-50'
        }`}
      >
        <span className="truncate">{currentLabel}</span>
        <ChevronDown className="w-3 h-3 shrink-0 text-amber-300/80" />
      </button>

      {open && !disabled && (
        <ul className="absolute left-0 right-0 mt-1 z-50 max-h-40 overflow-y-auto necrotic-scroll bg-[#080e0b] border border-emerald-400/65 shadow-[0_14px_30px_rgba(0,0,0,0.95)]">
          {options.map((opt) => (
            <li key={opt.value}>
              <button
                type="button"
                onClick={() => {
                  necroticAudio.playClick();
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-1.5 text-left text-xs cursor-pointer transition-colors ${
                  opt.value === value
                    ? 'bg-emerald-950/90 text-[#5eff9d] font-semibold'
                    : 'text-emerald-100/85 hover:bg-emerald-950/50 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ColorSwatchSelect({
  value,
  disabled = false,
  onChange,
}: {
  value: { id: string; label: string; hex: string };
  disabled?: boolean;
  onChange: (colorId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-label={`Color: ${value.label}`}
        onClick={() => {
          if (disabled) return;
          necroticAudio.playClick();
          setOpen((p) => !p);
        }}
        className={`w-full px-2 py-1.5 flex items-center justify-between gap-1 border ${
          disabled
            ? 'opacity-45 cursor-not-allowed bg-[#080c0a] border-[#26312b]'
            : 'cursor-pointer bg-gradient-to-b from-[#161e1a] to-[#080c0a] border-[#3a4b42] hover:border-emerald-400/75'
        }`}
      >
        <span
          className="w-4 h-3.5 border border-black/70 shrink-0"
          style={{ backgroundColor: value.hex }}
        />
        <ChevronDown className="w-3 h-3 shrink-0 text-amber-300/80" />
      </button>

      {open && !disabled && (
        <div className="absolute right-0 mt-1 z-50 w-32 bg-[#080e0b] border border-emerald-400/65 shadow-[0_14px_30px_rgba(0,0,0,0.95)] p-1 space-y-0.5">
          {PLAYER_COLORS.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => {
                necroticAudio.playClick();
                onChange(col.id);
                setOpen(false);
              }}
              className={`w-full px-2 py-1 flex items-center gap-2 text-left text-xs cursor-pointer ${
                col.id === value.id
                  ? 'bg-emerald-950/90 text-[#5eff9d]'
                  : 'text-emerald-100/85 hover:bg-emerald-950/50'
              }`}
            >
              <span
                className="w-3.5 h-3 border border-black/70 shrink-0"
                style={{ backgroundColor: col.hex }}
              />
              <span className="truncate">{col.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MapPreviewSvg({
  seed,
  cornerMines = 0,
}: {
  seed: number;
  cornerMines?: number;
}) {
  const variant = seed % 3;
  return (
    <svg viewBox="0 0 120 120" className="w-full h-full">
      <defs>
        <radialGradient id={`skirmish-bg-${seed}`} cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#14291f" />
          <stop offset="100%" stopColor="#050807" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#skirmish-bg-${seed})`} />
      <path
        d="M30 0 V120 M60 0 V120 M90 0 V120 M0 30 H120 M0 60 H120 M0 90 H120"
        stroke="#21382c"
        strokeWidth="0.6"
        strokeOpacity="0.45"
      />
      {variant === 0 && (
        <path
          d="M0 78 Q35 64 60 60 T120 40"
          fill="none"
          stroke="#1b543a"
          strokeWidth="11"
          strokeOpacity="0.72"
        />
      )}
      {variant === 1 && (
        <path
          d="M24 0 Q48 50 60 60 T96 120"
          fill="none"
          stroke="#1b543a"
          strokeWidth="10"
          strokeOpacity="0.72"
        />
      )}
      {variant === 2 && (
        <circle
          cx="60"
          cy="60"
          r="28"
          fill="none"
          stroke="#1b543a"
          strokeWidth="9"
          strokeOpacity="0.68"
        />
      )}
      <polygon
        points="60,48 70,60 60,72 50,60"
        fill="#0b1812"
        stroke="#4ade80"
        strokeWidth="1.2"
      />
      <circle cx="60" cy="60" r="3" fill="#5eff9d" />

      {cornerMines === 4 ? (
        <>
          {/* 4 gold mines placed in the 4 corners */}
          <circle cx="15" cy="15" r="4.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
          <circle cx="105" cy="15" r="4.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
          <circle cx="15" cy="105" r="4.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
          <circle cx="105" cy="105" r="4.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
          {/* Player & Enemy bases */}
          <rect x="24" y="88" width="7" height="7" fill="#34d399" stroke="#064e3b" strokeWidth="1" />
          <rect x="89" y="25" width="7" height="7" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1" />
        </>
      ) : (
        <>
          <circle cx="20" cy="22" r="4" fill="#dc2626" />
          <circle cx="100" cy="98" r="4" fill="#2563eb" />
          {variant !== 2 && (
            <>
              <circle cx="98" cy="22" r="3.5" fill="#14b8a6" />
              <circle cx="22" cy="98" r="3.5" fill="#9333ea" />
            </>
          )}
        </>
      )}
    </svg>
  );
}
