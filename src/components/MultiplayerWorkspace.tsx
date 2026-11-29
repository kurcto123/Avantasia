import { ArrowLeft, FolderOpen, Plus, Swords, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { necroticAudio } from '../audio/necroticAudio';
import type { LanMatch, MultiplayerPanelMode } from '../types/profiles';
import { NecroticEdgeSparks } from './NecroticEdgeSparks';

interface MultiplayerWorkspaceProps {
  panelMode: MultiplayerPanelMode;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  matches: LanMatch[];
  selectedMatchId: string | null;
  onSelectMatch: (id: string) => void;
  onCreateMatch: (match: Omit<LanMatch, 'id' | 'seed'>) => void;
  onBackToBrowse: () => void;
  joinNotice: string | null;
}

const MAP_PRESETS = [
  {
    mapName: 'Tierras Desoladas de Valdris',
    mapSize: 'Mediano (128×128)',
    tileset: 'Necrópolis Sombría',
    playersMax: 4,
  },
  {
    mapName: 'Bosque Maldito de Umbra',
    mapSize: 'Pequeño (96×96)',
    tileset: 'Bosque Marchito',
    playersMax: 2,
  },
  {
    mapName: 'Ciudadela Flotante de Morkar',
    mapSize: 'Grande (160×160)',
    tileset: 'Bastión Abisal',
    playersMax: 6,
  },
];

const SAVED_MULTI_GAMES = [
  {
    id: 'msave-1',
    name: 'Asedio Cooperativo — Turno 42',
    mapName: 'Ciudadela Flotante de Morkar',
    mapSize: 'Grande (160×160)',
    tileset: 'Bastión Abisal',
    playersMax: 4,
    savedAt: 'Ayer · 22:15',
  },
  {
    id: 'msave-2',
    name: 'Alianza del Ocaso 2v2',
    mapName: 'Tierras Desoladas de Valdris',
    mapSize: 'Mediano (128×128)',
    tileset: 'Necrópolis Sombría',
    playersMax: 4,
    savedAt: 'Hace 4 días',
  },
];

export function MultiplayerWorkspace({
  panelMode,
  playerName,
  onPlayerNameChange,
  matches,
  selectedMatchId,
  onSelectMatch,
  onCreateMatch,
  onBackToBrowse,
  joinNotice,
}: MultiplayerWorkspaceProps) {
  const selectedMatch =
    matches.find((m) => m.id === selectedMatchId) ?? null;

  // Create-game form state
  const [roomTitle, setRoomTitle] = useState('Asedio de la Ciudadela');
  const [selectedMapIdx, setSelectedMapIdx] = useState(0);
  const [gameSpeed, setGameSpeed] = useState<'Lenta' | 'Normal' | 'Rápida'>(
    'Rápida'
  );
  const [selectedSavedId, setSelectedSavedId] = useState(SAVED_MULTI_GAMES[0].id);

  const handleHostNewMatch = () => {
    const map = MAP_PRESETS[selectedMapIdx];
    const cleanTitle = roomTitle.trim() || 'Sala Necrótica';
    const cleanHost = playerName.trim() || 'Comandante';
    necroticAudio.playSaveConfirm();
    onCreateMatch({
      name: cleanTitle,
      host: cleanHost,
      playersCurrent: 1,
      playersMax: map.playersMax,
      mapName: map.mapName,
      mapSize: map.mapSize,
      tileset: map.tileset,
      gameSpeed,
    });
  };

  const handleHostSavedMatch = () => {
    const save = SAVED_MULTI_GAMES.find((s) => s.id === selectedSavedId);
    if (!save) return;
    const cleanHost = playerName.trim() || 'Comandante';
    necroticAudio.playSaveConfirm();
    onCreateMatch({
      name: save.name,
      host: cleanHost,
      playersCurrent: 1,
      playersMax: save.playersMax,
      mapName: save.mapName,
      mapSize: save.mapSize,
      tileset: save.tileset,
      gameSpeed: 'Normal',
    });
  };

  return (
    <motion.section
      key={panelMode}
      initial={{ opacity: 0, x: -24 }}
      animate={{
        opacity: 1,
        x: 0,
        transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
      }}
      exit={{ opacity: 0, x: -20, transition: { duration: 0.16 } }}
      aria-label="Partidas de Red Local"
      className="relative w-full max-w-[740px]"
    >
      <NecroticEdgeSparks active variant="panel" />
      <div
        className="w-full bg-gradient-to-b from-[#111915]/95 via-[#0a100d]/95 to-[#060908]/95 border border-emerald-500/35 shadow-[0_24px_60px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(110,231,183,0.14)] backdrop-blur-md p-5 sm:p-6"
        style={{
          clipPath:
            'polygon(12px 0%, calc(100% - 12px) 0%, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0% calc(100% - 12px), 0% 12px)',
        }}
      >
        {panelMode === 'BROWSE' && (
          <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.9fr] gap-5 sm:gap-6">
            {/* Left column: Nombre del jugador + Partidas */}
            <div className="flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="pb-2.5 border-b border-emerald-500/15">
                  <h2 className="font-display text-xl font-bold tracking-wide text-[#5eff9d] drop-shadow-[0_0_10px_rgba(74,222,128,0.35)]">
                    Partidas de Red Local
                  </h2>
                </div>

                {/* Nombre del jugador */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="lan-player-name"
                    className="block text-xs font-semibold tracking-wide text-[#5eff9d]/90"
                  >
                    Nombre del jugador
                  </label>
                  <input
                    id="lan-player-name"
                    type="text"
                    maxLength={24}
                    value={playerName}
                    placeholder="Nombre en la red..."
                    onChange={(e) => onPlayerNameChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#070b09] border border-[#35473d] focus:border-emerald-400 text-emerald-50 placeholder:text-emerald-100/30 focus:outline-none shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]"
                  />
                </div>

                {/* Lista de partidas */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold tracking-wide text-[#5eff9d]/90">
                      Partidas:
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-emerald-100/50">
                      {matches.length}{' '}
                      {matches.length === 1 ? 'sala' : 'salas'}
                    </span>
                  </div>

                  <div
                    role="listbox"
                    aria-label="Partidas locales disponibles"
                    className="h-44 overflow-y-auto necrotic-scroll bg-[#070b09]/95 border border-[#35473d] shadow-[inset_0_2px_10px_rgba(0,0,0,0.9)] p-1.5 space-y-1"
                  >
                    {matches.map((match) => {
                      const isSelected = match.id === selectedMatchId;
                      return (
                        <button
                          key={match.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            necroticAudio.playClick();
                            onSelectMatch(match.id);
                          }}
                          className={[
                            'w-full px-3 py-2 flex items-center justify-between gap-3 text-left border transition-colors cursor-pointer',
                            isSelected
                              ? 'bg-emerald-950/90 border-emerald-400/80 text-white shadow-[0_0_12px_rgba(52,211,153,0.2)]'
                              : 'bg-transparent border-transparent text-emerald-100/80 hover:bg-emerald-950/40 hover:border-emerald-500/30',
                          ].join(' ')}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">
                              {match.name}
                            </div>
                            <div className="text-[11px] text-emerald-100/50 truncate">
                              {match.mapName}
                            </div>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-[#5eff9d] shrink-0 flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {match.playersCurrent}/{match.playersMax}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Configuración de partida multijugador local hint */}
              <div className="pt-3 border-t border-emerald-500/15">
                <div className="text-sm font-display font-semibold text-emerald-50">
                  Configuración de partida multijugador local
                </div>
                <p className="mt-1 text-xs text-emerald-100/65 leading-relaxed">
                  Para configurar una partida personalizada, haz clic en uno de
                  los botones del menú de la izquierda.
                </p>
              </div>
            </div>

            {/* Right column: Minimap + 5 metadata rows */}
            <div className="flex flex-col justify-between bg-[#080d0b]/80 border border-emerald-500/20 p-4 space-y-4">
              <div className="flex flex-col items-center">
                <div className="relative w-40 h-40 sm:w-44 sm:h-44 bg-[#050807] border-2 border-[#3a4b42] shadow-[inset_0_0_24px_rgba(0,0,0,0.95),0_8px_20px_rgba(0,0,0,0.85)] overflow-hidden">
                  <NecroticMinimap seed={selectedMatch?.seed ?? null} />
                  {/* Corner bolts */}
                  <span className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-[#4b5e54]" />
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#4b5e54]" />
                  <span className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-[#4b5e54]" />
                  <span className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-[#4b5e54]" />
                </div>
                {selectedMatch && (
                  <div className="mt-2 text-xs font-medium text-emerald-200/85 text-center truncate max-w-full">
                    {selectedMatch.mapName}
                  </div>
                )}
              </div>

              {/* 5 metadata rows matching screenshot */}
              <dl className="space-y-2 text-xs pt-2 border-t border-emerald-500/15">
                <MetadataRow
                  label="Jugadores propuestos:"
                  value={
                    selectedMatch
                      ? `${selectedMatch.playersCurrent} / ${selectedMatch.playersMax}`
                      : '—'
                  }
                  mono
                />
                <MetadataRow
                  label="Tamaño del mapa:"
                  value={selectedMatch ? selectedMatch.mapSize : '—'}
                />
                <MetadataRow
                  label="Conjunto gráfico:"
                  value={selectedMatch ? selectedMatch.tileset : '—'}
                />
                <MetadataRow
                  label="Creador de la partida:"
                  value={selectedMatch ? selectedMatch.host : '—'}
                />
                <MetadataRow
                  label="Velocidad de juego:"
                  value={selectedMatch ? selectedMatch.gameSpeed : '—'}
                />
              </dl>

              {joinNotice && (
                <p className="text-xs text-[#5eff9d] font-medium pt-1 border-t border-emerald-500/15">
                  {joinNotice}
                </p>
              )}
            </div>
          </div>
        )}

        {panelMode === 'CREATE_GAME' && (
          <div className="space-y-4">
            <div className="pb-3 border-b border-emerald-500/15 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#5eff9d]">
                  Crear juego local
                </h2>
                <p className="mt-1 text-xs text-emerald-100/65">
                  Abre una nueva partida en Red Local como {playerName.trim() || 'Comandante'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  necroticAudio.playClick();
                  onBackToBrowse();
                }}
                className="px-3 py-1.5 flex items-center gap-1.5 text-xs border border-[#3a4b42] text-emerald-100/80 hover:text-white hover:border-emerald-400/70 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Volver a partidas
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="host-room-title"
                className="block text-xs font-semibold text-[#5eff9d]/90"
              >
                Nombre de la partida
              </label>
              <input
                id="host-room-title"
                type="text"
                maxLength={32}
                value={roomTitle}
                onChange={(e) => setRoomTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#070b09] border border-[#35473d] focus:border-emerald-400 text-emerald-50 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#5eff9d]/90">
                Mapa y conjunto gráfico
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {MAP_PRESETS.map((preset, idx) => {
                  const selected = idx === selectedMapIdx;
                  return (
                    <button
                      key={preset.mapName}
                      type="button"
                      onClick={() => {
                        necroticAudio.playClick();
                        setSelectedMapIdx(idx);
                      }}
                      className={`p-2.5 text-left border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-emerald-950/90 border-emerald-400/80 text-white'
                          : 'bg-[#080d0b] border-[#2c3a33] text-emerald-100/75 hover:border-emerald-500/45'
                      }`}
                    >
                      <div className="text-xs font-semibold leading-snug">
                        {preset.mapName}
                      </div>
                      <div className="mt-1 text-[11px] text-emerald-100/55">
                        {preset.mapSize} · {preset.playersMax} jug.
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#5eff9d]/90">
                Velocidad de juego
              </div>
              <div className="flex gap-2">
                {(['Lenta', 'Normal', 'Rápida'] as const).map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => {
                      necroticAudio.playClick();
                      setGameSpeed(speed);
                    }}
                    className={`px-3.5 py-1.5 text-xs border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      gameSpeed === speed
                        ? 'bg-emerald-950/90 border-emerald-400/80 text-[#5eff9d]'
                        : 'bg-[#080d0b] border-[#2c3a33] text-emerald-100/70 hover:text-white'
                    }`}
                  >
                    {speed}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-emerald-500/15 flex justify-end">
              <button
                type="button"
                onClick={handleHostNewMatch}
                className="px-4 py-2 flex items-center gap-1.5 text-xs font-display font-bold tracking-wide bg-emerald-950 border border-emerald-400/80 text-[#5eff9d] hover:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Abrir sala en Red Local
              </button>
            </div>
          </div>
        )}

        {panelMode === 'LOAD_GAME' && (
          <div className="space-y-4">
            <div className="pb-3 border-b border-emerald-500/15 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#5eff9d]">
                  Cargar partida multijugador
                </h2>
                <p className="mt-1 text-xs text-emerald-100/65">
                  Reanuda una contienda guardada en Red Local
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  necroticAudio.playClick();
                  onBackToBrowse();
                }}
                className="px-3 py-1.5 flex items-center gap-1.5 text-xs border border-[#3a4b42] text-emerald-100/80 hover:text-white hover:border-emerald-400/70 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Volver a partidas
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto necrotic-scroll">
              {SAVED_MULTI_GAMES.map((save) => {
                const selected = save.id === selectedSavedId;
                return (
                  <button
                    key={save.id}
                    type="button"
                    onClick={() => {
                      necroticAudio.playClick();
                      setSelectedSavedId(save.id);
                    }}
                    className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left border cursor-pointer transition-colors ${
                      selected
                        ? 'bg-emerald-950/90 border-emerald-400/80 text-white'
                        : 'bg-[#080d0b] border-[#2c3a33] text-emerald-100/80 hover:border-emerald-500/45'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">
                        {save.name}
                      </div>
                      <div className="text-[11px] text-emerald-100/55">
                        {save.mapName} · {save.savedAt}
                      </div>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#5eff9d] shrink-0">
                      {save.playersMax} jug.
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-emerald-500/15 flex justify-end">
              <button
                type="button"
                onClick={handleHostSavedMatch}
                className="px-4 py-2 flex items-center gap-1.5 text-xs font-display font-bold tracking-wide bg-emerald-950 border border-emerald-400/80 text-[#5eff9d] hover:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Alojar partida guardada
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.section>
  );
}

function MetadataRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-[#5eff9d]/85 shrink-0">{label}</dt>
      <dd
        className={`text-emerald-50/90 text-right truncate ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function NecroticMinimap({ seed }: { seed: number | null }) {
  if (seed === null) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 text-emerald-100/35">
        <Swords className="w-6 h-6 mb-1.5 opacity-45" />
        <span className="text-[11px]">Selecciona una partida</span>
      </div>
    );
  }

  const variant = seed % 3;

  return (
    <svg
      viewBox="0 0 120 120"
      className="w-full h-full"
      aria-label="Vista previa táctica del mapa"
    >
      <defs>
        <radialGradient id={`bg-${seed}`} cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#12231b" />
          <stop offset="100%" stopColor="#050807" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#bg-${seed})`} />

      {/* Subtle grid */}
      <path
        d="M30 0 V120 M60 0 V120 M90 0 V120 M0 30 H120 M0 60 H120 M0 90 H120"
        stroke="#21382c"
        strokeWidth="0.6"
        strokeOpacity="0.45"
      />

      {/* Necrotic river / chasm path */}
      {variant === 1 && (
        <path
          d="M0 78 Q35 68 60 60 T120 42"
          fill="none"
          stroke="#194d35"
          strokeWidth="10"
          strokeOpacity="0.7"
        />
      )}
      {variant === 2 && (
        <path
          d="M20 0 Q42 52 60 60 T100 120"
          fill="none"
          stroke="#194d35"
          strokeWidth="9"
          strokeOpacity="0.7"
        />
      )}
      {variant === 0 && (
        <circle
          cx="60"
          cy="60"
          r="26"
          fill="none"
          stroke="#194d35"
          strokeWidth="8"
          strokeOpacity="0.65"
        />
      )}

      {/* Central citadel / ley rune */}
      <polygon
        points="60,48 70,60 60,72 50,60"
        fill="#0b1812"
        stroke="#4ade80"
        strokeWidth="1.2"
        strokeOpacity="0.8"
      />
      <circle cx="60" cy="60" r="3" fill="#5eff9d" />

      {/* Spawn points */}
      <circle cx="20" cy="22" r="4" fill="#5eff9d" fillOpacity="0.9" />
      <circle cx="100" cy="98" r="4" fill="#38bdf8" fillOpacity="0.9" />
      {variant !== 2 && (
        <>
          <circle cx="98" cy="22" r="3.5" fill="#f59e0b" fillOpacity="0.85" />
          <circle cx="22" cy="98" r="3.5" fill="#a78bfa" fillOpacity="0.85" />
        </>
      )}
    </svg>
  );
}
