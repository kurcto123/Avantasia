import { ArrowDown, ArrowUp, Crown, Save, Skull, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getUnitPortraitCandidates } from '../assets/assetManifest';
import battleTrophyArt from '../assets/images/necrotic_battle_trophy_1795948865359.jpg';
import { necroticAudio } from '../audio/necroticAudio';
import { RACE_CATALOG, UNIT_DEFINITIONS, type PlayableRaceKey } from '../types/gameData';
import type { TeamMatchStats } from '../types/saves';
import { AssetGraphic } from './AssetGraphic';

export type ScoreboardTabId = 'OVERVIEW' | 'UNITS' | 'HEROES' | 'RESOURCES';

export interface ScoreboardTeamRow {
  id: string;
  rank: number;
  name: string;
  raceKey: PlayableRaceKey;
  colorHex: string;
  stats: TeamMatchStats;
  currentArmySupply: number;
  unitScore: number;
  heroScore: number;
  resourceScore: number;
  totalScore: number;
  techPercent: number;
  upkeepGoldLost: number;
}

export function computeScoreboardTeamRow(params: {
  id: string;
  rank: number;
  name: string;
  raceKey: PlayableRaceKey;
  colorHex: string;
  stats: TeamMatchStats;
  currentArmySupply: number;
  completedBuildingsCount: number;
  heroLevelSum: number;
}): ScoreboardTeamRow {
  const { stats, currentArmySupply, completedBuildingsCount, heroLevelSum } = params;
  const unitScore = Math.max(
    0,
    stats.unitsProduced * 145 +
      stats.unitsKilled * 210 +
      stats.buildingsBuilt * 180 +
      stats.buildingsRazed * 240 +
      currentArmySupply * 45
  );
  const heroScore = Math.max(
    0,
    stats.heroesUsed * 250 +
      stats.heroXpEarned * 2 +
      stats.itemsObtained * 120 +
      heroLevelSum * 150 -
      stats.heroesLost * 150
  );
  const resourceScore = Math.max(
    0,
    Math.round(stats.goldMined * 0.25 + stats.lumberHarvested * 0.3)
  );
  const totalScore = unitScore + heroScore + resourceScore;
  const techPercent = Math.min(100, Math.round(20 + completedBuildingsCount * 16));
  const upkeepGoldLost =
    currentArmySupply > 50 ? Math.round(stats.goldMined * 0.15) : 0;

  return {
    id: params.id,
    rank: params.rank,
    name: params.name,
    raceKey: params.raceKey,
    colorHex: params.colorHex,
    stats,
    currentArmySupply,
    unitScore,
    heroScore,
    resourceScore,
    totalScore,
    techPercent,
    upkeepGoldLost,
  };
}

interface MatchScoreboardScreenProps {
  outcome: 'VICTORY' | 'DEFEAT';
  mapName: string;
  durationSec: number;
  teams: ScoreboardTeamRow[];
  onSaveReplay: () => void;
  onAccept: () => void;
}

interface ColumnDef {
  key: string;
  label: string;
  getValue: (row: ScoreboardTeamRow) => number;
  format?: (val: number) => string;
}

const TAB_COLUMNS: Record<ScoreboardTabId, ColumnDef[]> = {
  OVERVIEW: [
    { key: 'unitScore', label: 'Puntuación unidad', getValue: (r) => r.unitScore },
    { key: 'heroScore', label: 'Puntuación Héroe', getValue: (r) => r.heroScore },
    { key: 'resourceScore', label: 'Puntuación recursos', getValue: (r) => r.resourceScore },
    { key: 'totalScore', label: 'Puntuación total', getValue: (r) => r.totalScore },
  ],
  UNITS: [
    { key: 'unitsProduced', label: 'Unids. Producidas', getValue: (r) => r.stats.unitsProduced },
    { key: 'unitsKilled', label: 'Unids. Muertas', getValue: (r) => r.stats.unitsKilled },
    { key: 'buildingsBuilt', label: 'Edificios construidos', getValue: (r) => r.stats.buildingsBuilt },
    { key: 'buildingsRazed', label: 'Edificios arrasados', getValue: (r) => r.stats.buildingsRazed },
    { key: 'currentArmySupply', label: 'Ejército', getValue: (r) => r.currentArmySupply },
  ],
  HEROES: [
    { key: 'heroesUsed', label: 'Héroes usados', getValue: (r) => r.stats.heroesUsed },
    { key: 'heroesLost', label: 'Héroes caídos', getValue: (r) => r.stats.heroesLost },
    { key: 'itemsObtained', label: 'Objetos obtenidos', getValue: (r) => r.stats.itemsObtained },
    { key: 'mercenariesHired', label: 'Mercenarios cogidos', getValue: (r) => r.stats.mercenariesHired },
    { key: 'heroXpEarned', label: 'Experiencia ganada', getValue: (r) => r.stats.heroXpEarned },
  ],
  RESOURCES: [
    { key: 'goldMined', label: 'Oro extraído', getValue: (r) => r.stats.goldMined },
    { key: 'lumberHarvested', label: 'Madera recogida', getValue: (r) => r.stats.lumberHarvested },
    {
      key: 'resourcesTraded',
      label: 'Recursos negociados',
      getValue: (r) => r.stats.resourcesTradedGold + r.stats.resourcesTradedLumber,
      format: (v) => `${v}/0`,
    },
    {
      key: 'techPercent',
      label: 'Porcentaje técnico',
      getValue: (r) => r.techPercent,
      format: (v) => `${v}%`,
    },
    { key: 'upkeepGoldLost', label: 'Oro perdido manut.', getValue: (r) => r.upkeepGoldLost },
  ],
};

function formatElapsedHMS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function MatchScoreboardScreen({
  outcome,
  mapName,
  durationSec,
  teams,
  onSaveReplay,
  onAccept,
}: MatchScoreboardScreenProps) {
  const [activeTab, setActiveTab] = useState<ScoreboardTabId>('OVERVIEW');
  const [sortColKey, setSortColKey] = useState<string>('totalScore');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [replaySaved, setReplaySaved] = useState(false);
  const [trophyFailed, setTrophyFailed] = useState(false);

  const columns = TAB_COLUMNS[activeTab];

  const handleSelectTab = (tab: ScoreboardTabId) => {
    necroticAudio.playClick();
    setActiveTab(tab);
    const defaultCol = TAB_COLUMNS[tab][TAB_COLUMNS[tab].length - 1]?.key ?? 'totalScore';
    setSortColKey(defaultCol);
    setSortDir('desc');
  };

  const handleSortClick = (key: string) => {
    necroticAudio.playClick();
    if (sortColKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortColKey(key);
      setSortDir('desc');
    }
  };

  const sortedTeams = useMemo(() => {
    const col = columns.find((c) => c.key === sortColKey) ?? columns[columns.length - 1];
    return [...teams].sort((a, b) => {
      const va = col ? col.getValue(a) : a.totalScore;
      const vb = col ? col.getValue(b) : b.totalScore;
      if (va === vb) return a.rank - b.rank;
      return sortDir === 'desc' ? vb - va : va - vb;
    });
  }, [columns, sortColKey, sortDir, teams]);

  // Precompute max value per column for radiant gold highlighting
  const maxByColKey = useMemo(() => {
    const map: Record<string, number> = {};
    for (const col of columns) {
      let max = -Infinity;
      for (const r of teams) {
        const v = col.getValue(r);
        if (v > max) max = v;
      }
      map[col.key] = max;
    }
    return map;
  }, [columns, teams]);

  const handleSaveReplayClick = () => {
    if (replaySaved) return;
    necroticAudio.playSaveConfirm();
    onSaveReplay();
    setReplaySaved(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 select-none">
      <div className="relative w-full max-w-5xl flex flex-col">
        {/* Top Wooden/Iron Header Bar + 4 Warcraft Tabs */}
        <div className="flex flex-wrap items-end justify-between gap-2 px-4 sm:px-8 pt-2">
          <div className="flex flex-wrap items-end gap-1.5">
            {(
              [
                { id: 'OVERVIEW', label: 'Vista global' },
                { id: 'UNITS', label: 'Unidades' },
                { id: 'HEROES', label: 'Héroes' },
                { id: 'RESOURCES', label: 'Recursos' },
              ] as { id: ScoreboardTabId; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`px-5 sm:px-7 py-2.5 font-display text-sm sm:text-base font-bold tracking-wide border-t-2 border-x-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2a2117] border-[#786646] text-[#facc15] shadow-[inset_0_1px_0_rgba(255,230,170,0.22)] -mb-[2px] pb-3 z-10'
                      : 'bg-[#14110d] border-[#3d3629] text-amber-200/75 hover:text-[#facc15] hover:bg-[#1c1711]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="pb-1.5 text-right">
            <span
              className={`font-display text-sm font-extrabold tracking-widest uppercase ${
                outcome === 'VICTORY' ? 'text-[#5eff9d]' : 'text-rose-400'
              }`}
            >
              {outcome === 'VICTORY' ? '¡Victoria!' : 'Derrota'} · {mapName}
            </span>
          </div>
        </div>

        {/* Main Gothic Necrotic Parchment Scroll Body */}
        <div
          className="relative border-[3px] border-[#665b45] shadow-[0_30px_80px_rgba(0,0,0,0.96),inset_0_0_40px_rgba(0,0,0,0.8)] p-4 sm:p-6 flex flex-col justify-between min-h-[470px]"
          style={{
            background:
              'radial-gradient(ellipse at 35% 45%, #3a2e20 0%, #241c13 60%, #14100b 100%)',
          }}
        >
          {/* Wrought-iron corner studs */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 -left-1.5 w-3 h-3 rotate-45 bg-[#2e3430] border border-[#8e8875]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 -right-1.5 w-3 h-3 rotate-45 bg-[#2e3430] border border-[#8e8875]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1.5 -left-1.5 w-3 h-3 rotate-45 bg-[#2e3430] border border-[#8e8875]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1.5 -right-1.5 w-3 h-3 rotate-45 bg-[#2e3430] border border-[#8e8875]"
          />

          {/* Score Table */}
          <div className="relative z-10 overflow-x-auto">
            <div className="min-w-[720px] space-y-1.5">
              {/* Column Headers (Full "Equipos" label, never clipped!) */}
              <div
                className="grid gap-1.5 items-stretch"
                style={{
                  gridTemplateColumns: `220px repeat(${columns.length}, minmax(0, 1fr))`,
                }}
              >
                <div className="px-3 py-1.5 bg-gradient-to-b from-[#2f291f] to-[#1a1610] border border-[#736446] flex items-center justify-between text-xs font-display font-bold text-stone-100 shadow-[inset_0_1px_0_rgba(255,235,180,0.16)]">
                  <span>Equipos</span>
                  <span className="text-[10px] text-amber-300/80 uppercase tracking-wider">
                    Rango
                  </span>
                </div>

                {columns.map((col) => {
                  const isSorted = sortColKey === col.key;
                  return (
                    <button
                      key={col.key}
                      type="button"
                      onClick={() => handleSortClick(col.key)}
                      className={`px-2 py-1.5 border text-xs font-display font-semibold text-center flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-[inset_0_1px_0_rgba(255,235,180,0.14)] ${
                        isSorted
                          ? 'bg-gradient-to-b from-[#3d3423] to-[#211b11] border-[#d4af37] text-[#facc15]'
                          : 'bg-gradient-to-b from-[#2c251c] to-[#17130d] border-[#6b5e42] text-stone-200 hover:border-amber-400/75 hover:text-white'
                      }`}
                    >
                      <span className="truncate">{col.label}</span>
                      {isSorted &&
                        (sortDir === 'desc' ? (
                          <ArrowDown className="w-3 h-3 shrink-0" />
                        ) : (
                          <ArrowUp className="w-3 h-3 shrink-0" />
                        ))}
                    </button>
                  );
                })}
              </div>

              {/* Team Rows */}
              {sortedTeams.map((team) => {
                const raceDef = RACE_CATALOG[team.raceKey];
                const repUnitDef = UNIT_DEFINITIONS[raceDef.heroUnitId];
                return (
                  <div
                    key={team.id}
                    className="grid gap-0 items-stretch border border-[#6e6043] shadow-[0_6px_18px_rgba(0,0,0,0.75)] overflow-hidden"
                    style={{
                      gridTemplateColumns: `220px repeat(${columns.length}, minmax(0, 1fr))`,
                      background: `linear-gradient(90deg, ${team.colorHex}55 0%, ${team.colorHex}33 100%)`,
                    }}
                  >
                    {/* Team Identity & Portrait */}
                    <div
                      className="px-2.5 py-1.5 flex items-center gap-2 border-r border-[#6e6043]"
                      style={{
                        background: `linear-gradient(90deg, #0b0e0c 0%, ${team.colorHex}66 100%)`,
                      }}
                    >
                      <div className="w-7 h-7 shrink-0 overflow-hidden bg-[#060908] border border-amber-300/60 flex items-center justify-center">
                        {repUnitDef ? (
                          <AssetGraphic
                            candidates={getUnitPortraitCandidates(repUnitDef)}
                            alt={team.name}
                            className="w-full h-full object-cover"
                            fallback={
                              team.raceKey === 'UNDEAD' ? (
                                <Skull className="w-4 h-4 text-[#5eff9d]" />
                              ) : (
                                <Crown className="w-4 h-4 text-sky-300" />
                              )
                            }
                          />
                        ) : (
                          <Skull className="w-4 h-4 text-[#5eff9d]" />
                        )}
                      </div>
                      <span className="font-mono text-xs font-bold text-[#facc15] tabular-nums w-4 text-center shrink-0">
                        {team.rank}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-sm font-bold text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                          {team.name}
                        </div>
                      </div>
                    </div>

                    {/* Metrics Cells */}
                    {columns.map((col) => {
                      const val = col.getValue(team);
                      const isBest = val > 0 && val === maxByColKey[col.key];
                      const formatted = col.format ? col.format(val) : String(val);
                      return (
                        <div
                          key={`${team.id}-${col.key}`}
                          className={`px-2 py-2 flex items-center justify-center font-mono text-sm tabular-nums font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                            isBest ? 'text-[#facc15]' : 'text-stone-100'
                          }`}
                        >
                          {formatted}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Middle/Bottom Right Battle Trophy + Bottom Controls */}
          <div className="relative z-10 mt-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            {/* Elapsed Time */}
            <div className="space-y-1">
              <div className="text-sm font-display">
                <span className="text-[#facc15] font-semibold">
                  Tiempo transcurrido:
                </span>{' '}
                <span className="font-mono tabular-nums text-white font-bold ml-1.5">
                  {formatElapsedHMS(durationSec)}
                </span>
              </div>
              {replaySaved && (
                <p className="text-xs text-[#5eff9d] font-medium">
                  Crónica guardada en «Ver Repetición» de Un jugador.
                </p>
              )}
            </div>

            {/* Battle Crest + Action Buttons */}
            <div className="flex flex-col items-end gap-4">
              <div className="w-44 h-44 sm:w-52 sm:h-52 overflow-hidden border border-[#6e6043]/60 shadow-[0_14px_34px_rgba(0,0,0,0.75)] bg-[#14100b] flex items-center justify-center">
                {!trophyFailed ? (
                  <img
                    src={battleTrophyArt}
                    alt="Emblema de batalla de Avantasia"
                    onError={() => setTrophyFailed(true)}
                    className="w-full h-full object-cover opacity-95"
                  />
                ) : (
                  <Trophy className="w-16 h-16 text-amber-400/75" />
                )}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={replaySaved}
                  onClick={handleSaveReplayClick}
                  className={`px-5 py-2 flex items-center gap-2 font-display text-sm font-bold tracking-wide border-2 transition-colors ${
                    replaySaved
                      ? 'bg-[#121915] border-emerald-500/50 text-[#5eff9d] cursor-default'
                      : 'bg-gradient-to-b from-[#232722] via-[#121512] to-[#080a09] border-[#786b42] text-[#facc15] hover:border-amber-300 hover:text-white cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.85)]'
                  }`}
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {replaySaved ? (
                      'Repetición guardada'
                    ) : (
                      <>
                        <span className="text-white">G</span>uardar repetición
                      </>
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    necroticAudio.playClick();
                    onAccept();
                  }}
                  className="px-7 py-2 font-display text-sm font-bold tracking-wide bg-gradient-to-b from-[#232722] via-[#121512] to-[#080a09] border-2 border-[#786b42] text-[#facc15] hover:border-amber-300 hover:text-white cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.85)] transition-colors"
                >
                  Aceptar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
