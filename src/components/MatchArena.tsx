import {
  ArrowUpRight,
  Ban,
  Building2,
  Coins,
  Crosshair,
  Crown,
  Flag,
  Hammer,
  Moon,
  Package,
  Pickaxe,
  RefreshCw,
  Shield,
  ShieldAlert,
  Skull,
  Sparkles,
  Sun,
  Swords,
  Trash2,
  Trees,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import {
  getActionIconCandidates,
  getBuildingPortraitCandidates,
  getBuildingTextureCandidates,
  getItemIconCandidates,
  getLoadedCanvasImage,
  getMinePortraitCandidates,
  getMineTextureCandidates,
  getResourceIconCandidates,
  getTerrainTextureCandidates,
  getUnitPortraitCandidates,
  getUnitTextureCandidates,
  preloadBattlefieldImages,
  subscribeAssetManifest,
} from '../assets/assetManifest';
import { necroticAudio } from '../audio/necroticAudio';
import {
  BUILDING_DEFINITIONS,
  computeHeroStats,
  getArmorTypeDescription,
  getAttackArmorMultiplier,
  getAttackTypeDescription,
  getDamageReductionPercent,
  getHeroXpForNextLevel,
  HERO_ITEM_CATALOG,
  HERO_MAX_LEVEL,
  RACE_CATALOG,
  UNIT_DEFINITIONS,
  type BuildingDefinition,
  type EquipmentItem,
  type EquipmentSlotId,
  type PlayableRaceKey,
  type PrimaryStatType,
  type UnitDefinition,
} from '../types/gameData';
import { PLAYER_COLORS, type GameMap, type MatchPlayerSlot } from '../types/maps';
import type { AvantasiaSettings } from '../types/menu';
import {
  consumeCorpseRecord,
  findCorpsesForRaiseDead,
  findCorpsesForResurrection,
  registerDeadUnitCorpse,
  syncGlobalCorpseRegistrySnapshot,
  tickCorpseRegistry,
  type CorpseRecord,
} from '../engine/corpseManager';
import {
  appendSavedReplay,
  deleteSavedSkirmish,
  formatSaveDuration,
  loadSavedSkirmishes,
  normalizeSaveProfileKey,
  upsertSavedSkirmish,
  type SavedSkirmish,
  type TeamMatchStats,
} from '../types/saves';
import { AssetGraphic } from './AssetGraphic';
import { HeroCharacterModal } from './HeroCharacterModal';
import { InGameMenuModal } from './InGameMenuModal';
import {
  computeScoreboardTeamRow,
  MatchScoreboardScreen,
} from './MatchScoreboardScreen';

interface MatchArenaProps {
  map: GameMap;
  slots: MatchPlayerSlot[];
  settings: AvantasiaSettings;
  activeProfileId?: string | null;
  initialSave?: SavedSkirmish | null;
  isMultiplayer?: boolean;
  onSettingsChange: (next: AvantasiaSettings) => void;
  onExitMatch: (outcome?: 'VICTORY' | 'DEFEAT' | null) => void;
  onExitProgram: () => void;
}

interface GoldMineEntity {
  id: string;
  x: number;
  y: number;
  gold: number;
  label: string;
}

interface TreeEntity {
  id: string;
  x: number;
  y: number;
  lumber: number;
  maxLumber: number;
  variant: number;
}

interface RallyPoint {
  x: number;
  y: number;
  targetId?: string;
  targetKind?: 'ground' | 'mine' | 'tree' | 'unit' | 'building';
}

interface BuildingEntity {
  id: string;
  defId: string;
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  completed: boolean;
  buildProgress: number; // 0..1
  rallyPoint?: RallyPoint | null;
  queue: { unitDefId: string; remainingSec: number; totalSec: number }[];
}

type WorkerOrder =
  | { type: 'IDLE' }
  | { type: 'HOLD' }
  | { type: 'MOVE'; x: number; y: number; speedOverride?: number }
  | { type: 'FOLLOW'; targetId: string }
  | { type: 'ATTACK_MOVE'; x: number; y: number; speedOverride?: number }
  | { type: 'PATROL'; ax: number; ay: number; bx: number; by: number; toB: boolean }
  | { type: 'REPAIR'; targetId: string }
  | { type: 'MINE'; mineId: string; phase: 'TO_MINE' | 'INSIDE' | 'TO_BASE'; timer: number }
  | { type: 'CHOP'; treeId: string; phase: 'TO_TREE' | 'CHOPPING' | 'TO_BASE'; timer: number }
  | { type: 'BUILD'; buildingId: string }
  | { type: 'ATTACK'; targetId: string }
  | { type: 'PICKUP_ITEM'; droppedId: string };

interface UnitEntity {
  id: string;
  defId: string;
  owner: 'player' | 'enemy' | 'neutral';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  mana?: number;
  maxMana?: number;
  facing: number;
  animTime: number;
  attackCooldown: number;
  raiseDeadCooldown?: number;
  resurrectionCooldown?: number;
  isSummoned?: boolean;
  summonTtl?: number;
  cargoType: 'gold' | 'lumber' | null;
  cargoAmount: number;
  hiddenInMine: boolean;
  autoRepair?: boolean;
  critterTimer?: number;
  level?: number;
  xp?: number;
  bonusStr?: number;
  bonusAgi?: number;
  bonusInt?: number;
  order: WorkerOrder;
}

interface ProjectileEntity {
  id: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  targetId: string;
  damage: number;
  color: string;
  speed: number;
}

interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  ttl: number;
  size: number;
}

interface MinimapPing {
  id: string;
  x: number;
  y: number;
  ttl: number;
  maxTtl: number;
  color: string;
}

interface DroppedItemEntity {
  id: string;
  item: EquipmentItem;
  x: number;
  y: number;
}

type CorpseEntity = CorpseRecord;

function pushBurstSparks(
  w: WorldState,
  x: number,
  y: number,
  color: string,
  count = 8
) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 28 + Math.random() * 52;
    w.sparks.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      color,
      ttl: 0.45 + Math.random() * 0.25,
      size: 2.2 + Math.random() * 1.8,
    });
  }
}

interface WorldState {
  timeSec: number;
  playerRace: PlayableRaceKey;
  enemyRace: PlayableRaceKey;
  gold: number;
  lumber: number;
  bonusSupplyCap?: number;
  enemyGold: number;
  enemyLumber: number;
  mines: GoldMineEntity[];
  trees: TreeEntity[];
  buildings: BuildingEntity[];
  units: UnitEntity[];
  projectiles: ProjectileEntity[];
  floatingTexts: FloatingText[];
  sparks: SparkParticle[];
  pings?: MinimapPing[];
  droppedItems?: DroppedItemEntity[];
  corpses?: CorpseEntity[];
  stats?: {
    player: TeamMatchStats;
    enemy: TeamMatchStats;
  };
  moveMarker: { x: number; y: number; ttl: number } | null;
  aiTimer: number;
}

interface ChatFeedMessage {
  id: string;
  channel: 'ALL' | 'ALLIES' | 'SYSTEM';
  sender?: string;
  senderColor?: string;
  text: string;
  createdAt: number;
}

const WORLD_W = 1600;
const WORLD_H = 1000;

const MAX_GROUP_SIZE = 24;

type TargetingMode =
  | 'NONE'
  | 'MOVE'
  | 'ATTACK'
  | 'PATROL'
  | 'REPAIR'
  | 'GATHER'
  | 'PING'
  | 'RALLY';
type EdgeScrollDir = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

interface HudTooltipData {
  title: ReactNode;
  subtitle?: string;
  body: ReactNode;
}

interface CommandSlotAction {
  key: string;
  hotkey: string;
  labelNode: ReactNode;
  cost?: string;
  icon: ReactNode;
  tooltip: HudTooltipData;
  autocastActive?: boolean;
  onClick: () => void;
  onRightClick?: () => void;
}

function getDayNightClock(timeSec: number) {
  // Start at 00:58 (night transitioning toward dawn) or advance ~2.5 game minutes per real second
  const totalGameMinutes = (58 + timeSec * 2.5) % (24 * 60);
  const hour24 = Math.floor(totalGameMinutes / 60);
  const minute = Math.floor(totalGameMinutes % 60);
  const isDay = hour24 >= 6 && hour24 < 18;
  // 12h/24h compact display like "1:08"
  const displayHour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const clockText = `${displayHour}:${String(minute).padStart(2, '0')}`;
  // Smooth darkness intensity during night hours (max 0.24)
  let nightAlpha = 0;
  if (!isDay) {
    const distFromMidnight = Math.min(hour24, 24 - hour24);
    nightAlpha = Math.max(0.06, Math.min(0.24, (6 - distFromMidnight) * 0.04));
  }
  return { hour24, minute, isDay, clockText, nightAlpha };
}

function resolvePlayableRace(
  raceName: MatchPlayerSlot['race'],
  fallback: PlayableRaceKey
): PlayableRaceKey {
  if (raceName === 'Muertos Vivientes') return 'UNDEAD';
  if (raceName === 'Humanos') return 'HUMAN';
  if (raceName === 'Aleatorio') return fallback;
  return 'HUMAN';
}

function createEmptyTeamStats(
  unitsProduced = 0,
  buildingsBuilt = 0
): TeamMatchStats {
  return {
    unitsProduced,
    unitsKilled: 0,
    buildingsBuilt,
    buildingsRazed: 0,
    heroesUsed: 0,
    heroesLost: 0,
    itemsObtained: 0,
    mercenariesHired: 0,
    heroXpEarned: 0,
    goldMined: 0,
    lumberHarvested: 0,
    resourcesTradedGold: 0,
    resourcesTradedLumber: 0,
  };
}

function createInitialWorld(
  playerRace: PlayableRaceKey,
  enemyRace: PlayableRaceKey,
  slots: MatchPlayerSlot[]
): WorldState {
  const playerCatalog = RACE_CATALOG[playerRace];
  const enemyCatalog = RACE_CATALOG[enemyRace];
  const playerHandicap = (slots[0]?.handicap ?? 100) / 100;
  const enemyHandicap = (slots[1]?.handicap ?? 100) / 100;

  // 4 gold mines in the 4 corners of Bahía de Valdris
  const mines: GoldMineEntity[] = [
    { id: 'mine-nw', x: 165, y: 155, gold: 12500, label: 'Mina Noroeste' },
    { id: 'mine-ne', x: 1435, y: 155, gold: 12500, label: 'Mina Noreste' },
    { id: 'mine-sw', x: 165, y: 845, gold: 12500, label: 'Mina Suroeste' },
    { id: 'mine-se', x: 1435, y: 845, gold: 12500, label: 'Mina Sureste' },
  ];

  // Forest clusters across the map
  const treeCoords: [number, number][] = [
    // SW forest near player base
    [130, 560], [170, 540], [210, 575], [145, 610], [190, 625], [240, 610],
    // Central-west grove
    [480, 420], [520, 400], [555, 435], [505, 465], [545, 480],
    // Central-east grove
    [1040, 520], [1085, 505], [1120, 540], [1065, 565], [1110, 585],
    // NE forest near enemy base
    [1360, 390], [1405, 375], [1445, 405], [1380, 435], [1430, 450],
    // NW & SE scenic groves
    [340, 175], [385, 165], [360, 215],
    [1210, 825], [1255, 810], [1235, 860],
  ];

  const trees: TreeEntity[] = treeCoords.map(([x, y], idx) => ({
    id: `tree-${idx}`,
    x,
    y,
    lumber: 500,
    maxLumber: 500,
    variant: idx % 3,
  }));

  const pBaseDef = BUILDING_DEFINITIONS[playerCatalog.baseBuildingId];
  const eBaseDef = BUILDING_DEFINITIONS[enemyCatalog.baseBuildingId];

  const buildings: BuildingEntity[] = [
    {
      id: 'b-player-base',
      defId: pBaseDef.id,
      owner: 'player',
      x: 345,
      y: 735,
      hp: Math.round(pBaseDef.hp * playerHandicap),
      maxHp: Math.round(pBaseDef.hp * playerHandicap),
      completed: true,
      buildProgress: 1,
      queue: [],
    },
    {
      id: 'b-enemy-base',
      defId: eBaseDef.id,
      owner: 'enemy',
      x: 1255,
      y: 265,
      hp: Math.round(eBaseDef.hp * enemyHandicap),
      maxHp: Math.round(eBaseDef.hp * enemyHandicap),
      completed: true,
      buildProgress: 1,
      queue: [],
    },
  ];

  const pWorkerDef = UNIT_DEFINITIONS[playerCatalog.workerUnitId];
  const eWorkerDef = UNIT_DEFINITIONS[enemyCatalog.workerUnitId];
  const eMeleeId =
    enemyRace === 'UNDEAD' ? 'guerrero_esqueletico' : 'soldado_raso';
  const eMeleeDef = UNIT_DEFINITIONS[eMeleeId];

  const units: UnitEntity[] = [
    // 3 Player starting workers near SW gold mine & base
    ...[0, 1, 2].map((i) => ({
      id: `u-pw-${i}`,
      defId: pWorkerDef.id,
      owner: 'player' as const,
      x: 270 + i * 38,
      y: 805 + (i % 2) * 16,
      hp: Math.round(pWorkerDef.hp * playerHandicap),
      maxHp: Math.round(pWorkerDef.hp * playerHandicap),
      facing: 0,
      animTime: i * 0.8,
      attackCooldown: 0,
      cargoType: null,
      cargoAmount: 0,
      hiddenInMine: false,
      order:
        i === 0
          ? ({
              type: 'MINE',
              mineId: 'mine-sw',
              phase: 'TO_MINE',
              timer: 0,
            } as WorkerOrder)
          : ({ type: 'IDLE' } as WorkerOrder),
    })),
    // Enemy starting workers & 2 patrol guards
    ...[0, 1].map((i) => ({
      id: `u-ew-${i}`,
      defId: eWorkerDef.id,
      owner: 'enemy' as const,
      x: 1320 + i * 34,
      y: 215,
      hp: Math.round(eWorkerDef.hp * enemyHandicap),
      maxHp: Math.round(eWorkerDef.hp * enemyHandicap),
      facing: Math.PI,
      animTime: i,
      attackCooldown: 0,
      cargoType: null,
      cargoAmount: 0,
      hiddenInMine: false,
      order: {
        type: 'MINE',
        mineId: 'mine-ne',
        phase: 'TO_MINE',
        timer: 0,
      } as WorkerOrder,
    })),
    ...[0, 1].map((i) => ({
      id: `u-eg-${i}`,
      defId: eMeleeDef.id,
      owner: 'enemy' as const,
      x: 1120 + i * 44,
      y: 340 + i * 24,
      hp: Math.round(eMeleeDef.hp * enemyHandicap),
      maxHp: Math.round(eMeleeDef.hp * enemyHandicap),
      facing: Math.PI,
      animTime: i * 1.1,
      attackCooldown: 0,
      cargoType: null,
      cargoAmount: 0,
      hiddenInMine: false,
      order: { type: 'IDLE' } as WorkerOrder,
    })),
    // Neutral Critters (Ratas de Ceniza) for testing yellow Attack cursor & living ecosystem
    ...(
      [
        [540, 690],
        [760, 520],
        [960, 640],
        [635, 325],
      ] as [number, number][]
    ).map(([cx, cy], idx) => ({
      id: `u-critter-${idx}`,
      defId: 'rata_ceniza',
      owner: 'neutral' as const,
      x: cx,
      y: cy,
      hp: 30,
      maxHp: 30,
      facing: idx * 1.4,
      animTime: idx * 0.7,
      attackCooldown: 0,
      cargoType: null,
      cargoAmount: 0,
      hiddenInMine: false,
      critterTimer: 1.2 + idx * 0.8,
      order: { type: 'IDLE' } as WorkerOrder,
    })),
  ];

  return {
    timeSec: 0,
    playerRace,
    enemyRace,
    gold: 500,
    lumber: 175,
    bonusSupplyCap: 0,
    enemyGold: 500,
    enemyLumber: 175,
    mines,
    trees,
    buildings,
    units,
    projectiles: [],
    floatingTexts: [],
    sparks: [],
    pings: [],
    droppedItems: [],
    corpses: [],
    stats: {
      player: createEmptyTeamStats(3, 1),
      enemy: createEmptyTeamStats(4, 1),
    },
    moveMarker: null,
    aiTimer: 0,
  };
}

export function MatchArena({
  map,
  slots,
  settings,
  activeProfileId = null,
  initialSave = null,
  isMultiplayer = false,
  onSettingsChange,
  onExitMatch,
  onExitProgram,
}: MatchArenaProps) {
  const playerRace = useMemo(
    () => resolvePlayableRace(slots[0]?.race ?? 'Muertos Vivientes', 'UNDEAD'),
    [slots]
  );
  const enemyRace = useMemo(() => {
    const chosen = slots[1]?.race ?? 'Humanos';
    if (chosen === 'Aleatorio') {
      return playerRace === 'UNDEAD' ? 'HUMAN' : 'UNDEAD';
    }
    return resolvePlayableRace(chosen, playerRace === 'UNDEAD' ? 'HUMAN' : 'UNDEAD');
  }, [playerRace, slots]);

  const playerCatalog = RACE_CATALOG[playerRace];
  const worldRef = useRef<WorldState>(
    initialSave ? structuredClone(initialSave.world) : createInitialWorld(playerRace, enemyRace, slots)
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Camera centered initially on saved camera or player's base & SW gold mine
  const cameraRef = useRef(
    initialSave ? { ...initialSave.camera } : { x: 30, y: 390 }
  );
  const keysPressedRef = useRef<Set<string>>(new Set());
  const dragBoxRef = useRef<{
    active: boolean;
    sx: number;
    sy: number;
    cx: number;
    cy: number;
  }>({ active: false, sx: 0, sy: 0, cx: 0, cy: 0 });

  // UI Sync state (~12Hz snapshot from simulation)
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialSave) {
      const firstPlayerUnit = initialSave.world.units.find((u) => u.owner === 'player');
      return firstPlayerUnit ? [firstPlayerUnit.id] : [];
    }
    return ['u-pw-1'];
  });
  const [activeUnitId, setActiveUnitId] = useState<string | null>(() => {
    if (initialSave) {
      return initialSave.world.units.find((u) => u.owner === 'player')?.id ?? null;
    }
    return 'u-pw-1';
  });
  const [selectedMineId, setSelectedMineId] = useState<string | null>(null);
  const [squads, setSquads] = useState<Record<number, string[]>>(
    () => initialSave?.squads ?? {}
  );
  const [buildMenuOpen, setBuildMenuOpen] = useState(false);
  const [targetingMode, setTargetingMode] = useState<TargetingMode>('NONE');
  const [placingBuildingDefId, setPlacingBuildingDefId] = useState<
    string | null
  >(null);
  const [mouseWorld, setMouseWorld] = useState<{ x: number; y: number }>({
    x: 400,
    y: 700,
  });

  const [hudSnapshot, setHudSnapshot] = useState({
    gold: initialSave?.world.gold ?? 500,
    lumber: initialSave?.world.lumber ?? 175,
    supplyUsed: 3,
    supplyCap: 10 + (initialSave?.world.bonusSupplyCap ?? 0),
    timeSec: initialSave?.world.timeSec ?? 0,
    idleWorkerIds: ['u-pw-1', 'u-pw-2'] as string[],
    matchOutcome: null as 'VICTORY' | 'DEFEAT' | null,
    repairRenderTick: 0,
  });
  const [subtitleBanner, setSubtitleBanner] = useState<string | null>(null);
  const [hudTooltip, setHudTooltip] = useState<HudTooltipData | null>(null);
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [scoreboardState, setScoreboardState] = useState<{
    outcome: 'VICTORY' | 'DEFEAT';
    nextAction: 'EXIT' | 'RESTART';
  } | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [heroModalOpen, setHeroModalOpen] = useState(false);
  const [activeBagMenu, setActiveBagMenu] = useState<{
    index: number;
    left: number;
    top: number;
  } | null>(null);
  const [savedSkirmishes, setSavedSkirmishes] = useState<SavedSkirmish[]>(() =>
    loadSavedSkirmishes(activeProfileId)
  );
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatChannel, setChatChannel] = useState<'ALL' | 'ALLIES'>('ALL');
  const [chatMessages, setChatMessages] = useState<ChatFeedMessage[]>([]);
  const [invulnerableCheat, setInvulnerableCheat] = useState<boolean>(
    Boolean(initialSave?.cheats?.invulnerable && !isMultiplayer)
  );
  const [fastBuildCheat, setFastBuildCheat] = useState<boolean>(
    Boolean(initialSave?.cheats?.fastBuild && !isMultiplayer)
  );
  const [formationEnabled, setFormationEnabled] = useState<boolean>(
    initialSave?.formationEnabled ?? true
  );
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const [messageLog, setMessageLog] = useState<string[]>(() =>
    initialSave?.messageLog?.length
      ? initialSave.messageLog
      : [
          `Partida iniciada en ${map.name}.`,
          'Recolecta oro en las minas de las 4 esquinas y madera del bosque.',
          'Pulsa F8 para localizar trabajadores ociosos o C con tu héroe para abrir su equipo.',
        ]
  );

  // Hero Equipment & 6-Slot Bag state (distinct from 13-slot Equipment Modal)
  const [heroEquipped, setHeroEquipped] = useState<
    Partial<Record<EquipmentSlotId, EquipmentItem>>
  >(() =>
    initialSave
      ? structuredClone(initialSave.heroEquipped)
      : {
          chest: HERO_ITEM_CATALOG.find((i) => i.id === 'item-chest-valdris'),
          wrists: HERO_ITEM_CATALOG.find((i) => i.id === 'item-wrists-titan'),
        }
  );
  const [heroBackpack, setHeroBackpack] = useState<EquipmentItem[]>(() => {
    if (initialSave) return structuredClone(initialSave.heroBackpack);
    const starterIds = [
      'item-pot-necrotic-heal',
      'item-tome-dark-strength',
      'item-helm-iron',
      'item-hands-plague',
      'item-ring-ember',
    ];
    return starterIds
      .map((id) => HERO_ITEM_CATALOG.find((i) => i.id === id))
      .filter((i): i is EquipmentItem => Boolean(i));
  });

  // Ref mirrors so the 60FPS RAF simulation loop never restarts on mousemove or selection changes
  const selectedIdsRef = useRef<string[]>(selectedIds);
  const activeUnitIdRef = useRef<string | null>(activeUnitId);
  const selectedMineIdRef = useRef<string | null>(selectedMineId);
  const placingBuildingDefIdRef = useRef<string | null>(placingBuildingDefId);
  const targetingModeRef = useRef<TargetingMode>(targetingMode);
  const mouseWorldRef = useRef<{ x: number; y: number }>(mouseWorld);
  const edgeScrollDirRef = useRef<EdgeScrollDir | null>(null);
  const pauseMenuOpenRef = useRef<boolean>(pauseMenuOpen);
  const showScoreboardRef = useRef<boolean>(Boolean(scoreboardState));
  const logModalOpenRef = useRef<boolean>(logModalOpen);
  const heroModalOpenRef = useRef<boolean>(heroModalOpen);
  const chatOpenRef = useRef<boolean>(chatOpen);
  const invulnerableCheatRef = useRef<boolean>(invulnerableCheat);
  const fastBuildCheatRef = useRef<boolean>(fastBuildCheat);
  const formationEnabledRef = useRef<boolean>(formationEnabled);
  const heroEquippedRef = useRef(heroEquipped);
  const heroBackpackRef = useRef(heroBackpack);
  const alwaysShowHealthBarsRef = useRef(settings.gameplay.alwaysShowHealthBars);
  const cameraScrollSpeedRef = useRef(settings.gameplay.cameraScrollSpeed);
  const slotsRef = useRef(slots);
  const idleCycleIdxRef = useRef(0);
  const followingPortraitRef = useRef(false);
  const lastUnitClickRef = useRef<{ id: string; defId: string; time: number } | null>(null);

  useEffect(() => {
    selectedIdsRef.current = selectedIds;
    setActiveBagMenu(null);
  }, [selectedIds]);
  useEffect(() => {
    activeUnitIdRef.current = activeUnitId;
    setActiveBagMenu(null);
  }, [activeUnitId]);
  useEffect(() => {
    selectedMineIdRef.current = selectedMineId;
  }, [selectedMineId]);
  useEffect(() => {
    placingBuildingDefIdRef.current = placingBuildingDefId;
  }, [placingBuildingDefId]);
  useEffect(() => {
    targetingModeRef.current = targetingMode;
  }, [targetingMode]);
  useEffect(() => {
    mouseWorldRef.current = mouseWorld;
  }, [mouseWorld]);
  useEffect(() => {
    pauseMenuOpenRef.current = pauseMenuOpen;
    if (pauseMenuOpen) setActiveBagMenu(null);
  }, [pauseMenuOpen]);
  useEffect(() => {
    showScoreboardRef.current = Boolean(scoreboardState);
  }, [scoreboardState]);
  useEffect(() => {
    logModalOpenRef.current = logModalOpen;
  }, [logModalOpen]);
  useEffect(() => {
    heroModalOpenRef.current = heroModalOpen;
  }, [heroModalOpen]);
  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);
  useEffect(() => {
    invulnerableCheatRef.current = invulnerableCheat;
  }, [invulnerableCheat]);
  useEffect(() => {
    fastBuildCheatRef.current = fastBuildCheat;
  }, [fastBuildCheat]);
  useEffect(() => {
    formationEnabledRef.current = formationEnabled;
  }, [formationEnabled]);
  useEffect(() => {
    heroEquippedRef.current = heroEquipped;
  }, [heroEquipped]);
  useEffect(() => {
    heroBackpackRef.current = heroBackpack;
  }, [heroBackpack]);
  useEffect(() => {
    alwaysShowHealthBarsRef.current = settings.gameplay.alwaysShowHealthBars;
  }, [settings.gameplay.alwaysShowHealthBars]);
  useEffect(() => {
    cameraScrollSpeedRef.current = settings.gameplay.cameraScrollSpeed;
  }, [settings.gameplay.cameraScrollSpeed]);
  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  useEffect(() => {
    setSavedSkirmishes(loadSavedSkirmishes(activeProfileId));
  }, [activeProfileId]);
  useEffect(() => {
    const stopFollow = () => {
      followingPortraitRef.current = false;
    };
    window.addEventListener('pointerup', stopFollow);
    window.addEventListener('blur', stopFollow);
    return () => {
      window.removeEventListener('pointerup', stopFollow);
      window.removeEventListener('blur', stopFollow);
    };
  }, []);

  // Preload custom canvas .png/.jpg textures & clear cursor dataset on unmount
  useEffect(() => {
    preloadBattlefieldImages();
    const unsub = subscribeAssetManifest(() => {
      preloadBattlefieldImages();
    });
    return () => {
      unsub();
      delete document.documentElement.dataset.targetReticle;
      delete document.documentElement.dataset.edgeScroll;
    };
  }, []);

  // Switch music track to victory / defeat fanfare when match ends
  useEffect(() => {
    if (hudSnapshot.matchOutcome === 'VICTORY') {
      necroticAudio.playMusicTrack('victory', false);
    } else if (hudSnapshot.matchOutcome === 'DEFEAT') {
      necroticAudio.playMusicTrack('defeat', false);
    }
  }, [hudSnapshot.matchOutcome]);

  // Screen-edge mouse camera scrolling + Warcraft III directional edge arrow cursor (Image 7)
  useEffect(() => {
    const EDGE_MARGIN = 18;

    const updateEdgeFromPoint = (clientX: number, clientY: number) => {
      const isPaused =
        pauseMenuOpenRef.current ||
        heroModalOpenRef.current ||
        logModalOpenRef.current;
      if (isPaused) {
        edgeScrollDirRef.current = null;
        delete document.documentElement.dataset.edgeScroll;
        return;
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      const left = clientX <= EDGE_MARGIN;
      const right = clientX >= w - EDGE_MARGIN;
      const top = clientY <= EDGE_MARGIN;
      const bottom = clientY >= h - EDGE_MARGIN;

      let dir: EdgeScrollDir | null = null;
      if (top && left) dir = 'nw';
      else if (top && right) dir = 'ne';
      else if (bottom && left) dir = 'sw';
      else if (bottom && right) dir = 'se';
      else if (top) dir = 'n';
      else if (bottom) dir = 's';
      else if (left) dir = 'w';
      else if (right) dir = 'e';

      edgeScrollDirRef.current = dir;
      if (dir) {
        if (document.documentElement.dataset.edgeScroll !== dir) {
          document.documentElement.dataset.edgeScroll = dir;
        }
      } else if (document.documentElement.dataset.edgeScroll) {
        delete document.documentElement.dataset.edgeScroll;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      updateEdgeFromPoint(e.clientX, e.clientY);
    };

    const handleClearEdge = () => {
      edgeScrollDirRef.current = null;
      delete document.documentElement.dataset.edgeScroll;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('blur', handleClearEdge);
    document.addEventListener('mouseleave', handleClearEdge);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('blur', handleClearEdge);
      document.removeEventListener('mouseleave', handleClearEdge);
    };
  }, []);

  const pushMessageLog = useCallback((entry: string) => {
    setMessageLog((prev) => [entry, ...prev].slice(0, 18));
  }, []);

  const showVoiceSubtitle = useCallback(
    (speaker: string, line: string) => {
      if (!settings.sound.subtitlesEnabled) return;
      const msg = `${speaker}: «${line}»`;
      setSubtitleBanner(msg);
    },
    [settings.sound.subtitlesEnabled]
  );

  useEffect(() => {
    if (!subtitleBanner) return;
    const t = window.setTimeout(() => setSubtitleBanner(null), 2800);
    return () => window.clearTimeout(t);
  }, [subtitleBanner]);

  // Helper to compute player supply
  const computeSupply = (w: WorldState) => {
    let used = 0;
    let cap = w.bonusSupplyCap ?? 0;
    for (const u of w.units) {
      if (u.owner === 'player') {
        used += UNIT_DEFINITIONS[u.defId]?.supplyCost ?? 1;
      }
    }
    for (const b of w.buildings) {
      if (b.owner === 'player' && b.completed) {
        cap += BUILDING_DEFINITIONS[b.defId]?.supplyProvided ?? 0;
      }
    }
    return { used, cap };
  };

  // Keep Hero maxHp synced with Fuerza & Hero Level
  const syncHeroMaxHpWithEquipment = useCallback(
    (nextEquipped: Partial<Record<EquipmentSlotId, EquipmentItem>>) => {
      const w = worldRef.current;
      for (const u of w.units) {
        if (u.owner !== 'player') continue;
        const def = UNIT_DEFINITIONS[u.defId];
        if (!def || def.role !== 'hero') continue;
        const stats = computeHeroStats(def, nextEquipped, u.level ?? 1, {
          strength: u.bonusStr,
          agility: u.bonusAgi,
          intellect: u.bonusInt,
        });
        const delta = stats.maxHp - u.maxHp;
        u.maxHp = stats.maxHp;
        u.hp = Math.min(stats.maxHp, Math.max(1, u.hp + Math.max(0, delta)));
      }
    },
    []
  );

  const handleEquipItem = (
    item: EquipmentItem,
    explicitSlot?: EquipmentSlotId,
    bagIndex?: number
  ) => {
    if (item.category === 'consumable') return;
    let targetSlot: EquipmentSlotId;
    if (explicitSlot) {
      targetSlot = explicitSlot;
    } else if (item.slotGroup === 'ring') {
      targetSlot = !heroEquipped.ring1 ? 'ring1' : !heroEquipped.ring2 ? 'ring2' : 'ring1';
    } else if (item.slotGroup === 'trinket') {
      targetSlot = !heroEquipped.trinket1
        ? 'trinket1'
        : !heroEquipped.trinket2
        ? 'trinket2'
        : 'trinket1';
    } else {
      targetSlot = item.slotGroup as EquipmentSlotId;
    }

    const displaced = heroEquipped[targetSlot];
    const nextEquipped = { ...heroEquipped, [targetSlot]: item };
    setHeroEquipped(nextEquipped);
    setHeroBackpack((prev) => {
      const removeIdx =
        typeof bagIndex === 'number' && prev[bagIndex]?.id === item.id
          ? bagIndex
          : prev.findIndex((p) => p.id === item.id);
      const filtered =
        removeIdx >= 0 ? prev.filter((_, idx) => idx !== removeIdx) : [...prev];
      return displaced ? [...filtered, displaced] : filtered;
    });
    syncHeroMaxHpWithEquipment(nextEquipped);
  };

  const handleUnequipSlot = (slotId: EquipmentSlotId) => {
    const removed = heroEquipped[slotId];
    if (!removed) return;
    const nextEquipped = { ...heroEquipped };
    delete nextEquipped[slotId];
    setHeroEquipped(nextEquipped);
    setHeroBackpack((prev) => [...prev, removed]);
    syncHeroMaxHpWithEquipment(nextEquipped);
  };

  const handleUseBagItem = (bagIndex: number) => {
    const item = heroBackpack[bagIndex];
    if (!item || item.category !== 'consumable' || !item.consumableEffect) return;
    const w = worldRef.current;
    const holder =
      w.units.find((u) => u.id === activeUnitId && u.owner === 'player') ??
      w.units.find(
        (u) =>
          selectedIds.includes(u.id) &&
          u.owner === 'player' &&
          UNIT_DEFINITIONS[u.defId]?.inventorySlots > 0
      );
    if (!holder) return;

    const eff = item.consumableEffect;
    const hDef = UNIT_DEFINITIONS[holder.defId];
    if (eff.permanentStrength) {
      holder.bonusStr = (holder.bonusStr ?? 0) + eff.permanentStrength;
    }
    if (eff.permanentAgility) {
      holder.bonusAgi = (holder.bonusAgi ?? 0) + eff.permanentAgility;
    }
    if (eff.permanentIntellect) {
      holder.bonusInt = (holder.bonusInt ?? 0) + eff.permanentIntellect;
    }
    if (hDef && hDef.role === 'hero') {
      const nextStats = computeHeroStats(hDef, heroEquipped, holder.level ?? 1, {
        strength: holder.bonusStr,
        agility: holder.bonusAgi,
        intellect: holder.bonusInt,
      });
      const hpDelta = Math.max(0, nextStats.maxHp - holder.maxHp);
      holder.maxHp = nextStats.maxHp;
      holder.hp = Math.min(holder.maxHp, holder.hp + hpDelta);
    }
    if (eff.healHp) {
      holder.hp = Math.min(holder.maxHp, holder.hp + eff.healHp);
    }

    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 24 + Math.random() * 44;
      w.sparks.push({
        x: holder.x,
        y: holder.y - 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 14,
        color: '#5eff9d',
        ttl: 0.55,
        size: 2.2,
      });
    }
    w.floatingTexts.push({
      id: `ft-use-${Date.now()}`,
      x: holder.x,
      y: holder.y - 30,
      text: eff.summaryLabel,
      color: '#5eff9d',
      ttl: 1.8,
    });
    necroticAudio.playSaveConfirm();
    setHeroBackpack((prev) => prev.filter((_, idx) => idx !== bagIndex));
    setActiveBagMenu(null);
  };

  const handleDropBagItem = (bagIndex: number) => {
    const item = heroBackpack[bagIndex];
    if (!item) return;
    const w = worldRef.current;
    const holder =
      w.units.find((u) => u.id === activeUnitId && u.owner === 'player') ??
      w.units.find(
        (u) =>
          selectedIds.includes(u.id) &&
          u.owner === 'player' &&
          UNIT_DEFINITIONS[u.defId]?.inventorySlots > 0
      );
    const dropX = Math.max(
      36,
      Math.min(WORLD_W - 36, (holder?.x ?? 360) + (Math.random() * 28 - 14))
    );
    const dropY = Math.max(
      36,
      Math.min(WORLD_H - 36, (holder?.y ?? 700) + 18)
    );
    if (!w.droppedItems) w.droppedItems = [];
    w.droppedItems.push({
      id: `drop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      item,
      x: dropX,
      y: dropY,
    });
    w.floatingTexts.push({
      id: `ft-drop-${Date.now()}`,
      x: dropX,
      y: dropY - 18,
      text: `Soltado: ${item.name}`,
      color: '#fbbf24',
      ttl: 1.3,
    });
    necroticAudio.playClick();
    setHeroBackpack((prev) => prev.filter((_, idx) => idx !== bagIndex));
    setActiveBagMenu(null);
  };

  // Current selections for HUD (with active group subgroup/unit focus)
  const selectedPlayerUnits = worldRef.current.units.filter(
    (u) => selectedIds.includes(u.id) && u.owner === 'player'
  );
  const primaryUnit =
    selectedPlayerUnits.find((u) => u.id === activeUnitId) ??
    selectedPlayerUnits[0];
  const primaryBuilding = worldRef.current.buildings.find((b) =>
    selectedIds.includes(b.id)
  );
  const primaryNonPlayerUnit = worldRef.current.units.find(
    (u) => selectedIds.includes(u.id) && u.owner !== 'player'
  );
  const selectedMine = worldRef.current.mines.find(
    (m) => m.id === selectedMineId
  );

  const selectedHeroUnit =
    primaryUnit && UNIT_DEFINITIONS[primaryUnit.defId]?.role === 'hero'
      ? primaryUnit
      : selectedPlayerUnits.find(
          (u) => UNIT_DEFINITIONS[u.defId]?.role === 'hero'
        );

  const centerCameraOn = useCallback((wx: number, wy: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    cameraRef.current.x = Math.max(
      0,
      Math.min(WORLD_W - canvas.width, wx - canvas.width / 2)
    );
    cameraRef.current.y = Math.max(
      0,
      Math.min(WORLD_H - canvas.height, wy - canvas.height / 2)
    );
  }, []);

  const spawnMapPing = useCallback((wx: number, wy: number) => {
    const w = worldRef.current;
    if (!w.pings) w.pings = [];
    const teamColorHex =
      PLAYER_COLORS.find((c) => c.id === slotsRef.current[0]?.colorId)?.hex ??
      '#5eff9d';
    w.pings.push({
      id: `ping-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: Math.max(20, Math.min(WORLD_W - 20, wx)),
      y: Math.max(20, Math.min(WORLD_H - 20, wy)),
      ttl: 4.5,
      maxTtl: 4.5,
      color: teamColorHex,
    });
    necroticAudio.playClick();
    setTargetingMode('NONE');
    setSubtitleBanner('Señal táctica enviada al minimapa y al terreno.');
  }, []);

  const issueFormationMoveOrders = useCallback(
    (
      units: UnitEntity[],
      targetX: number,
      targetY: number,
      orderType: 'MOVE' | 'ATTACK_MOVE'
    ) => {
      if (units.length === 0) return;
      if (!formationEnabledRef.current || units.length === 1) {
        units.forEach((u, idx) => {
          const offsetX = units.length === 1 ? 0 : ((idx % 3) - 1) * 24;
          const offsetY =
            units.length === 1 ? 0 : (Math.floor(idx / 3) - 0.5) * 24;
          u.order = {
            type: orderType,
            x: Math.max(25, Math.min(WORLD_W - 25, targetX + offsetX)),
            y: Math.max(25, Math.min(WORLD_H - 25, targetY + offsetY)),
          };
        });
        return;
      }

      // Formation movement: melee & heroes in front row, ranged & workers behind, moving at slowest unit speed
      let cx = 0;
      let cy = 0;
      let minSpeed = Infinity;
      for (const u of units) {
        cx += u.x;
        cy += u.y;
        const spd = UNIT_DEFINITIONS[u.defId]?.moveSpeed ?? 95;
        if (spd < minSpeed) minSpeed = spd;
      }
      cx /= units.length;
      cy /= units.length;

      const angle = Math.atan2(targetY - cy, targetX - cx);
      const fwdX = Math.cos(angle);
      const fwdY = Math.sin(angle);
      const rightX = -fwdY;
      const rightY = fwdX;

      const frontUnits = units.filter((u) => {
        const r = UNIT_DEFINITIONS[u.defId]?.role;
        return r === 'hero' || r === 'melee';
      });
      const backUnits = units.filter((u) => {
        const r = UNIT_DEFINITIONS[u.defId]?.role;
        return r !== 'hero' && r !== 'melee';
      });

      const rows: UnitEntity[][] = [];
      const MAX_PER_ROW = 5;
      for (let i = 0; i < frontUnits.length; i += MAX_PER_ROW) {
        rows.push(frontUnits.slice(i, i + MAX_PER_ROW));
      }
      for (let i = 0; i < backUnits.length; i += MAX_PER_ROW) {
        rows.push(backUnits.slice(i, i + MAX_PER_ROW));
      }

      const rowCenterOffset = (rows.length - 1) * 0.5;
      rows.forEach((row, rIdx) => {
        const depth = (rowCenterOffset - rIdx) * 28;
        const colCenterOffset = (row.length - 1) * 0.5;
        row.forEach((u, cIdx) => {
          const lat = (cIdx - colCenterOffset) * 28;
          const destX = targetX + fwdX * depth + rightX * lat;
          const destY = targetY + fwdY * depth + rightY * lat;
          u.order = {
            type: orderType,
            x: Math.max(25, Math.min(WORLD_W - 25, destX)),
            y: Math.max(25, Math.min(WORLD_H - 25, destY)),
            speedOverride: minSpeed,
          };
        });
      });
    },
    []
  );

  const handleSelectIdleWorker = useCallback(() => {
    const w = worldRef.current;
    const idleWorkers = w.units.filter(
      (u) =>
        u.owner === 'player' &&
        UNIT_DEFINITIONS[u.defId]?.role === 'worker' &&
        u.order.type === 'IDLE'
    );
    if (idleWorkers.length === 0) {
      setSubtitleBanner('Todos tus trabajadores están ocupados.');
      return;
    }
    const target = idleWorkers[idleCycleIdxRef.current % idleWorkers.length];
    idleCycleIdxRef.current = (idleCycleIdxRef.current + 1) % idleWorkers.length;

    setSelectedIds([target.id]);
    setActiveUnitId(target.id);
    setSelectedMineId(null);
    setBuildMenuOpen(false);
    setTargetingMode('NONE');
    necroticAudio.playClick();
    centerCameraOn(target.x, target.y);

    const def = UNIT_DEFINITIONS[target.defId];
    if (def && settings.sound.unitSoundsEnabled) {
      showVoiceSubtitle(def.name, def.voiceLine);
    }
  }, [centerCameraOn, settings.sound.unitSoundsEnabled, showVoiceSubtitle]);

  const handleAssignSquad = useCallback(
    (slotIndex: number) => {
      const w = worldRef.current;
      const validIds = selectedIds
        .filter(
          (id) =>
            w.units.some((u) => u.id === id && u.owner === 'player' && u.hp > 0) ||
            w.buildings.some((b) => b.id === id && b.owner === 'player' && b.hp > 0)
        )
        .slice(0, MAX_GROUP_SIZE);
      if (validIds.length === 0) return;
      setSquads((prev) => ({ ...prev, [slotIndex]: validIds }));
      necroticAudio.playSaveConfirm();
      setSubtitleBanner(
        `Escuadra F${slotIndex} asignada (${validIds.length} ${
          validIds.length === 1 ? 'unidad' : 'unidades'
        }).`
      );
    },
    [selectedIds]
  );

  const handleRecallSquad = useCallback(
    (slotIndex: number) => {
      const stored = squads[slotIndex] ?? [];
      const w = worldRef.current;
      const aliveIds = stored.filter(
        (id) =>
          w.units.some((u) => u.id === id && u.hp > 0) ||
          w.buildings.some((b) => b.id === id && b.hp > 0)
      );
      if (aliveIds.length === 0) return;
      const alreadySelected =
        aliveIds.length === selectedIds.length &&
        aliveIds.every((id) => selectedIds.includes(id));

      setSelectedIds(aliveIds);
      setActiveUnitId(aliveIds[0]);
      setSelectedMineId(null);
      setBuildMenuOpen(false);
      setTargetingMode('NONE');
      necroticAudio.playClick();

      if (alreadySelected) {
        const firstEntity =
          w.units.find((u) => u.id === aliveIds[0]) ??
          w.buildings.find((b) => b.id === aliveIds[0]);
        if (firstEntity) {
          centerCameraOn(firstEntity.x, firstEntity.y);
        }
      }
    },
    [centerCameraOn, selectedIds, squads]
  );

  const issueStopOrder = useCallback(() => {
    const w = worldRef.current;
    let affected = false;
    for (const u of w.units) {
      if (selectedIds.includes(u.id) && u.owner === 'player') {
        u.hiddenInMine = false;
        u.order = { type: 'IDLE' };
        affected = true;
      }
    }
    if (affected) {
      necroticAudio.playClick();
      setTargetingMode('NONE');
    }
  }, [selectedIds]);

  const issueHoldOrder = useCallback(() => {
    const w = worldRef.current;
    let affected = false;
    for (const u of w.units) {
      if (selectedIds.includes(u.id) && u.owner === 'player') {
        u.hiddenInMine = false;
        u.order = { type: 'HOLD' };
        affected = true;
      }
    }
    if (affected) {
      necroticAudio.playClick();
      setTargetingMode('NONE');
    }
  }, [selectedIds]);

  // Ability: Levantar (Raise Dead) — Queries global corpse list & spawns Skeletal Warriors at corpse coordinates
  const castRaiseDeadForUnit = useCallback((caster: UnitEntity) => {
    const w = worldRef.current;
    if (!w.corpses) w.corpses = [];
    const casterDef = UNIT_DEFINITIONS[caster.defId];
    if (!casterDef) return false;

    const manaCost = 60;
    const cooldownSec = 8;
    const maxMana = caster.maxMana ?? casterDef.manaMax ?? 220;
    const currentMana = caster.mana ?? maxMana;
    const cdLeft = caster.raiseDeadCooldown ?? 0;

    if (cdLeft > 0) {
      w.floatingTexts.push({
        id: `ft-cd-${Date.now()}`,
        x: caster.x,
        y: caster.y - 26,
        text: `Enfriamiento (${Math.ceil(cdLeft)}s)`,
        color: '#fbbf24',
        ttl: 1.1,
      });
      necroticAudio.playClick();
      return false;
    }

    if (currentMana < manaCost) {
      w.floatingTexts.push({
        id: `ft-mana-${Date.now()}`,
        x: caster.x,
        y: caster.y - 26,
        text: 'Maná insuficiente',
        color: '#38bdf8',
        ttl: 1.1,
      });
      necroticAudio.playClick();
      return false;
    }

    const targets = findCorpsesForRaiseDead(w.corpses, caster.x, caster.y, 380, 2);
    if (targets.length === 0) {
      w.floatingTexts.push({
        id: `ft-nocorpse-${Date.now()}`,
        x: caster.x,
        y: caster.y - 26,
        text: 'Sin cadáveres cercanos',
        color: '#fbbf24',
        ttl: 1.3,
      });
      necroticAudio.playClick();
      return false;
    }

    const skeletonDef = UNIT_DEFINITIONS['guerrero_esqueletico'];
    if (!skeletonDef) return false;

    caster.maxMana = maxMana;
    caster.mana = Math.max(0, currentMana - manaCost);
    caster.raiseDeadCooldown = cooldownSec;

    let raisedCount = 0;
    for (const corpse of targets) {
      const consumed = consumeCorpseRecord(w.corpses, corpse.id);
      if (!consumed) continue;
      raisedCount += 1;

      w.units.push({
        id: `u-skel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        defId: skeletonDef.id,
        owner: caster.owner === 'neutral' ? 'player' : caster.owner,
        x: Math.max(30, Math.min(WORLD_W - 30, consumed.x)),
        y: Math.max(30, Math.min(WORLD_H - 30, consumed.y)),
        hp: skeletonDef.hp,
        maxHp: skeletonDef.hp,
        facing: consumed.facing,
        animTime: 0,
        attackCooldown: 0,
        isSummoned: true,
        summonTtl: 55,
        cargoType: null,
        cargoAmount: 0,
        hiddenInMine: false,
        order: { type: 'IDLE' },
      });

      pushBurstSparks(w, consumed.x, consumed.y - 4, '#5eff9d', 12);
      w.floatingTexts.push({
        id: `ft-raise-${Date.now()}-${Math.random()}`,
        x: consumed.x,
        y: consumed.y - 24,
        text: '¡Alzamiento!',
        color: '#5eff9d',
        ttl: 1.5,
      });
    }

    if (raisedCount > 0) {
      if (w.stats && (caster.owner === 'player' || caster.owner === 'enemy')) {
        w.stats[caster.owner].unitsProduced += raisedCount;
      }
      necroticAudio.playSaveConfirm();
      if (caster.owner === 'player') {
        const msg = `${casterDef.heroDisplayName ?? casterDef.name} alzó ${raisedCount} ${
          raisedCount === 1 ? 'guerrero esquelético' : 'guerreros esqueléticos'
        } desde cadáveres caídos.`;
        pushMessageLog(msg);
      }
    }
    return raisedCount > 0;
  }, [pushMessageLog]);

  // Ability: Resurrección (Paladin) — Queries global corpse list for fallen allied units & restores them alive at death coords
  const castResurrectionForUnit = useCallback((caster: UnitEntity) => {
    const w = worldRef.current;
    if (!w.corpses) w.corpses = [];
    const casterDef = UNIT_DEFINITIONS[caster.defId];
    if (!casterDef || caster.owner === 'neutral') return false;

    const manaCost = 100;
    const cooldownSec = 14;
    const maxMana = caster.maxMana ?? casterDef.manaMax ?? 255;
    const currentMana = caster.mana ?? maxMana;
    const cdLeft = caster.resurrectionCooldown ?? 0;

    if (cdLeft > 0) {
      w.floatingTexts.push({
        id: `ft-rcd-${Date.now()}`,
        x: caster.x,
        y: caster.y - 26,
        text: `Enfriamiento (${Math.ceil(cdLeft)}s)`,
        color: '#fbbf24',
        ttl: 1.1,
      });
      necroticAudio.playClick();
      return false;
    }

    if (currentMana < manaCost) {
      w.floatingTexts.push({
        id: `ft-rmana-${Date.now()}`,
        x: caster.x,
        y: caster.y - 26,
        text: 'Maná insuficiente',
        color: '#38bdf8',
        ttl: 1.1,
      });
      necroticAudio.playClick();
      return false;
    }

    const aliveHeroDefIds = new Set(
      w.units
        .filter(
          (u) =>
            u.hp > 0 &&
            u.owner === caster.owner &&
            UNIT_DEFINITIONS[u.defId]?.role === 'hero'
        )
        .map((u) => u.defId)
    );

    const targets = findCorpsesForResurrection(
      w.corpses,
      caster.x,
      caster.y,
      400,
      caster.owner,
      aliveHeroDefIds,
      4
    );

    if (targets.length === 0) {
      w.floatingTexts.push({
        id: `ft-noallycorpse-${Date.now()}`,
        x: caster.x,
        y: caster.y - 26,
        text: 'Sin cadáveres aliados cercanos',
        color: '#fde047',
        ttl: 1.3,
      });
      necroticAudio.playClick();
      return false;
    }

    caster.maxMana = maxMana;
    caster.mana = Math.max(0, currentMana - manaCost);
    caster.resurrectionCooldown = cooldownSec;

    let revivedCount = 0;
    for (const corpse of targets) {
      const revivedDef = UNIT_DEFINITIONS[corpse.unitDefId];
      if (!revivedDef) continue;
      const consumed = consumeCorpseRecord(w.corpses, corpse.id);
      if (!consumed) continue;
      revivedCount += 1;

      const revivedMaxMana = revivedDef.manaMax;
      w.units.push({
        id: `u-rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        defId: revivedDef.id,
        owner: caster.owner,
        x: Math.max(30, Math.min(WORLD_W - 30, consumed.x)),
        y: Math.max(30, Math.min(WORLD_H - 30, consumed.y)),
        hp: revivedDef.hp,
        maxHp: revivedDef.hp,
        mana: revivedMaxMana,
        maxMana: revivedMaxMana,
        facing: consumed.facing,
        animTime: 0,
        attackCooldown: 0,
        level: revivedDef.role === 'hero' ? 1 : undefined,
        xp: revivedDef.role === 'hero' ? 0 : undefined,
        cargoType: null,
        cargoAmount: 0,
        hiddenInMine: false,
        order: { type: 'IDLE' },
      });

      pushBurstSparks(w, consumed.x, consumed.y - 6, '#fde047', 14);
      w.floatingTexts.push({
        id: `ft-rev-${Date.now()}-${Math.random()}`,
        x: consumed.x,
        y: consumed.y - 26,
        text: `¡Resurrección! (${revivedDef.heroDisplayName ?? revivedDef.name})`,
        color: '#fde047',
        ttl: 1.8,
      });
    }

    if (revivedCount > 0) {
      necroticAudio.playBuildComplete();
      if (caster.owner === 'player') {
        const msg = `${casterDef.heroDisplayName ?? casterDef.name} devolvió a la vida a ${revivedCount} ${
          revivedCount === 1 ? 'unidad aliada caída' : 'unidades aliadas caídas'
        }.`;
        pushMessageLog(msg);
      }
    }
    return revivedCount > 0;
  }, [pushMessageLog]);

  // Auto-prune visible chat messages after 9s and focus input on Enter
  useEffect(() => {
    if (chatOpen) {
      window.requestAnimationFrame(() => chatInputRef.current?.focus());
    }
  }, [chatOpen]);

  useEffect(() => {
    if (chatMessages.length === 0) return;
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 9500;
      setChatMessages((prev) => prev.filter((m) => m.createdAt > cutoff));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [chatMessages.length]);

  const appendChatFeed = useCallback(
    (msg: Omit<ChatFeedMessage, 'id' | 'createdAt'>) => {
      const entry: ChatFeedMessage = {
        ...msg,
        id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      setChatMessages((prev) => [...prev, entry].slice(-6));
      if (msg.channel === 'SYSTEM') {
        pushMessageLog(msg.text);
      } else {
        const prefix = msg.channel === 'ALLIES' ? '[Aliados]' : '[Todos]';
        pushMessageLog(`${prefix} ${msg.sender ?? 'Jugador'}: ${msg.text}`);
      }
    },
    [pushMessageLog]
  );

  const handleSubmitChat = useCallback(() => {
    const raw = chatInput.trim();
    setChatOpen(false);
    setChatInput('');
    if (!raw) return;

    const w = worldRef.current;

    // Single-player / campaign cheat parser (strictly disabled in multiplayer)
    if (raw.startsWith('.')) {
      const goldMatch = /^\.add\s+oro\s+(\d+)$/i.exec(raw);
      const lumberMatch = /^\.add\s+madera\s+(\d+)$/i.exec(raw);
      const foodMatch = /^\.add\s+comida\s+(\d+)$/i.exec(raw);
      const invulnMatch = /^\.imbatman$/i.test(raw);
      const fastMatch = /^\.apuratewey$/i.test(raw);

      if (goldMatch || lumberMatch || foodMatch || invulnMatch || fastMatch) {
        if (isMultiplayer) {
          appendChatFeed({
            channel: 'SYSTEM',
            text: 'Los trucos están deshabilitados en partidas multijugador.',
          });
          return;
        }

        if (goldMatch) {
          const amount = Math.min(9999999, Math.max(0, Number(goldMatch[1])));
          w.gold += amount;
          necroticAudio.playSaveConfirm();
          appendChatFeed({
            channel: 'SYSTEM',
            text: '¡Truco secreto activados!',
          });
          return;
        }
        if (lumberMatch) {
          const amount = Math.min(9999999, Math.max(0, Number(lumberMatch[1])));
          w.lumber += amount;
          necroticAudio.playSaveConfirm();
          appendChatFeed({
            channel: 'SYSTEM',
            text: '¡Truco secreto activados!',
          });
          return;
        }
        if (foodMatch) {
          const amount = Math.min(9999, Math.max(0, Number(foodMatch[1])));
          w.bonusSupplyCap = (w.bonusSupplyCap ?? 0) + amount;
          necroticAudio.playSaveConfirm();
          appendChatFeed({
            channel: 'SYSTEM',
            text: '¡Truco secreto activados!',
          });
          return;
        }
        if (invulnMatch) {
          const next = !invulnerableCheatRef.current;
          setInvulnerableCheat(next);
          invulnerableCheatRef.current = next;
          necroticAudio.playSaveConfirm();
          appendChatFeed({
            channel: 'SYSTEM',
            text: next ? '¡Truco secreto activados!' : '¡Truco secreto desactivado!',
          });
          return;
        }
        if (fastMatch) {
          const next = !fastBuildCheatRef.current;
          setFastBuildCheat(next);
          fastBuildCheatRef.current = next;
          necroticAudio.playSaveConfirm();
          appendChatFeed({
            channel: 'SYSTEM',
            text: next ? '¡Truco secreto activados!' : '¡Truco secreto desactivado!',
          });
          return;
        }
      }
    }

    const playerSlot = slotsRef.current[0];
    const senderName = playerSlot?.name?.trim() || 'Comandante';
    const teamColorHex =
      PLAYER_COLORS.find((c) => c.id === playerSlot?.colorId)?.hex ?? '#ef4444';

    necroticAudio.playClick();
    appendChatFeed({
      channel: chatChannel,
      sender: senderName,
      senderColor: teamColorHex,
      text: raw,
    });
  }, [appendChatFeed, chatChannel, chatInput, isMultiplayer]);

  // Keyboard shortcuts (Enter chat, Arrow-only camera, F1-F6 squads, F8 idle workers, F10 menu, F12 log, unit commands, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // While chat input is open, only handle Enter / Escape / Tab
      if (chatOpenRef.current) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setChatOpen(false);
          setChatInput('');
        } else if (e.key === 'Tab') {
          e.preventDefault();
          setChatChannel((prev) => (prev === 'ALL' ? 'ALLIES' : 'ALL'));
        }
        return;
      }

      keysPressedRef.current.add(e.key.toLowerCase());

      if (e.key === 'Enter' && !pauseMenuOpen && !logModalOpen && !heroModalOpen) {
        e.preventDefault();
        necroticAudio.playClick();
        setChatOpen(true);
        return;
      }

      if (e.key === 'F10') {
        e.preventDefault();
        necroticAudio.playClick();
        setLogModalOpen(false);
        setPauseMenuOpen((prev) => !prev);
        return;
      }

      if (e.key === 'F12') {
        e.preventDefault();
        necroticAudio.playClick();
        setPauseMenuOpen(false);
        setLogModalOpen((prev) => !prev);
        return;
      }

      if (e.key === 'F8') {
        e.preventDefault();
        if (!pauseMenuOpen && !logModalOpen && !heroModalOpen) {
          handleSelectIdleWorker();
        }
        return;
      }

      const lower = e.key.toLowerCase();

      // Alt+N: Minimap Ping targeting mode (Image 4)
      if (e.altKey && lower === 'n' && !pauseMenuOpen && !logModalOpen && !heroModalOpen) {
        e.preventDefault();
        necroticAudio.playClick();
        setTargetingMode((prev) => (prev === 'PING' ? 'NONE' : 'PING'));
        return;
      }

      // Alt+F: Toggle Formation Movement (Image 6)
      if (e.altKey && lower === 'f' && !pauseMenuOpen && !logModalOpen && !heroModalOpen) {
        e.preventDefault();
        necroticAudio.playClick();
        setFormationEnabled((prev) => {
          const next = !prev;
          setSubtitleBanner(
            next
              ? 'Movimiento de formación activado.'
              : 'Movimiento de formación desactivado.'
          );
          return next;
        });
        return;
      }

      // F1 - F6 Squad hotkeys (Shift+Fn assigns, Fn selects)
      const fnMatch = /^F([1-6])$/.exec(e.key);
      if (fnMatch) {
        e.preventDefault();
        if (!pauseMenuOpen && !logModalOpen && !heroModalOpen) {
          const idx = Number(fnMatch[1]);
          if (e.shiftKey) {
            handleAssignSquad(idx);
          } else {
            handleRecallSquad(idx);
          }
        }
        return;
      }

      if (e.key === 'Escape') {
        if (activeBagMenu) {
          setActiveBagMenu(null);
          return;
        }
        if (heroModalOpen) {
          setHeroModalOpen(false);
          return;
        }
        if (logModalOpen) {
          setLogModalOpen(false);
          return;
        }
        if (pauseMenuOpen) {
          // Handled inside InGameMenuModal when open
          return;
        }
        if (targetingMode !== 'NONE') {
          necroticAudio.playClick();
          setTargetingMode('NONE');
          return;
        }
        if (placingBuildingDefId) {
          setPlacingBuildingDefId(null);
          return;
        }
        if (buildMenuOpen) {
          setBuildMenuOpen(false);
          return;
        }
        setPauseMenuOpen(true);
        return;
      }

      if (pauseMenuOpen || logModalOpen || heroModalOpen) return;

      const w = worldRef.current;
      const focusedUnit =
        w.units.find((u) => u.id === activeUnitId && selectedIds.includes(u.id) && u.owner === 'player') ??
        w.units.find((u) => selectedIds.includes(u.id) && u.owner === 'player');
      const focusedDef = focusedUnit ? UNIT_DEFINITIONS[focusedUnit.defId] : null;
      const hasMovableUnit = Boolean(focusedUnit);
      const isFocusedWorker = focusedDef?.role === 'worker';

      if (hasMovableUnit && !buildMenuOpen && !placingBuildingDefId && !e.altKey) {
        if (lower === 'v') {
          e.preventDefault();
          necroticAudio.playClick();
          setTargetingMode('MOVE');
          return;
        }
        if (lower === 'd') {
          e.preventDefault();
          issueStopOrder();
          return;
        }
        if (lower === 'm') {
          e.preventDefault();
          issueHoldOrder();
          return;
        }
        if (lower === 'a') {
          e.preventDefault();
          necroticAudio.playClick();
          setTargetingMode('ATTACK');
          return;
        }
        if (lower === 'p') {
          e.preventDefault();
          necroticAudio.playClick();
          setTargetingMode('PATROL');
          return;
        }
        if (isFocusedWorker && lower === 'r') {
          e.preventDefault();
          necroticAudio.playClick();
          setTargetingMode('REPAIR');
          return;
        }
        if (isFocusedWorker && lower === 'e') {
          e.preventDefault();
          necroticAudio.playClick();
          setTargetingMode('GATHER');
          return;
        }
        if (
          focusedUnit &&
          (focusedUnit.defId === 'mago_peste' || focusedUnit.defId === 'rey_caido') &&
          lower === 'l'
        ) {
          e.preventDefault();
          castRaiseDeadForUnit(focusedUnit);
          return;
        }
        if (focusedUnit && focusedUnit.defId === 'paladin' && lower === 'r') {
          e.preventDefault();
          castResurrectionForUnit(focusedUnit);
          return;
        }
      }

      if (lower === 'b' && !buildMenuOpen && !placingBuildingDefId && isFocusedWorker && !e.altKey) {
        e.preventDefault();
        necroticAudio.playClick();
        setTargetingMode('NONE');
        setBuildMenuOpen(true);
        return;
      }

      // Hotkey P on completed training building(s): Establecer punto de reunión
      if (!hasMovableUnit && lower === 'p' && !buildMenuOpen && !placingBuildingDefId && !e.altKey) {
        const hasTrainingBld = w.buildings.some(
          (b) =>
            selectedIds.includes(b.id) &&
            b.owner === 'player' &&
            b.completed &&
            (BUILDING_DEFINITIONS[b.defId]?.trainsUnitIds.length ?? 0) > 0
        );
        if (hasTrainingBld) {
          e.preventDefault();
          necroticAudio.playClick();
          setTargetingMode('RALLY');
          return;
        }
      }

      if (lower === 'c' && !e.altKey) {
        const hero =
          focusedUnit && focusedDef?.role === 'hero'
            ? focusedUnit
            : w.units.find(
                (u) =>
                  selectedIds.includes(u.id) &&
                  u.owner === 'player' &&
                  UNIT_DEFINITIONS[u.defId]?.role === 'hero'
              );
        if (hero) {
          e.preventDefault();
          necroticAudio.playClick();
          setTargetingMode('NONE');
          setHeroModalOpen((prev) => !prev);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeBagMenu,
    activeUnitId,
    buildMenuOpen,
    castRaiseDeadForUnit,
    castResurrectionForUnit,
    handleAssignSquad,
    handleRecallSquad,
    handleSelectIdleWorker,
    heroModalOpen,
    issueHoldOrder,
    issueStopOrder,
    logModalOpen,
    pauseMenuOpen,
    placingBuildingDefId,
    selectedIds,
    targetingMode,
  ]);

  // Main 60FPS Simulation & Canvas Render Loop
  useEffect(() => {
    syncGlobalCorpseRegistrySnapshot(worldRef.current.corpses ?? []);
    let rafId = 0;
    let lastTs = performance.now();
    let hudSyncAccum = 0;

    const findNearestPlayerBase = (w: WorldState, x: number, y: number, owner: 'player' | 'enemy') => {
      let best: BuildingEntity | null = null;
      let bestD = Infinity;
      for (const b of w.buildings) {
        if (b.owner !== owner || !b.completed) continue;
        const def = BUILDING_DEFINITIONS[b.defId];
        if (def?.kind !== 'base') continue;
        const d = Math.hypot(b.x - x, b.y - y);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
      return best;
    };

    const moveToward = (
      u: UnitEntity,
      tx: number,
      ty: number,
      dt: number,
      speedOverride?: number
    ) => {
      const def = UNIT_DEFINITIONS[u.defId];
      const speed = speedOverride ?? def?.moveSpeed ?? 95;
      const dx = tx - u.x;
      const dy = ty - u.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 2) return true;
      const step = Math.min(dist, speed * dt);
      u.x += (dx / dist) * step;
      u.y += (dy / dist) * step;
      u.facing = Math.atan2(dy, dx);
      u.animTime += dt * 7.5;
      return dist - step <= 2;
    };

    const spawnSparks = (
      w: WorldState,
      x: number,
      y: number,
      color: string,
      count: number
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 22 + Math.random() * 48;
        w.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 14,
          color,
          ttl: 0.4 + Math.random() * 0.35,
          size: 1.5 + Math.random() * 2,
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const canvas = canvasRef.current;
      const w = worldRef.current;

      // Camera keyboard (Arrow keys only) + Edge-of-screen mouse panning
      const isPaused =
        pauseMenuOpenRef.current ||
        showScoreboardRef.current ||
        heroModalOpenRef.current ||
        logModalOpenRef.current;
      if (canvas && !isPaused && !chatOpenRef.current) {
        const camSpeed = (cameraScrollSpeedRef.current / 100) * 560;
        const keys = keysPressedRef.current;
        const edge = edgeScrollDirRef.current;
        let cx = cameraRef.current.x;
        let cy = cameraRef.current.y;
        if (keys.has('arrowup') || edge === 'n' || edge === 'nw' || edge === 'ne') {
          cy -= camSpeed * dt;
        }
        if (keys.has('arrowdown') || edge === 's' || edge === 'sw' || edge === 'se') {
          cy += camSpeed * dt;
        }
        if (keys.has('arrowleft') || edge === 'w' || edge === 'nw' || edge === 'sw') {
          cx -= camSpeed * dt;
        }
        if (keys.has('arrowright') || edge === 'e' || edge === 'ne' || edge === 'se') {
          cx += camSpeed * dt;
        }
        const maxCamX = Math.max(0, WORLD_W - canvas.width);
        const maxCamY = Math.max(0, WORLD_H - canvas.height);
        cameraRef.current.x = Math.max(0, Math.min(maxCamX, cx));
        cameraRef.current.y = Math.max(0, Math.min(maxCamY, cy));
      }

      // Hold-to-follow camera while pressing the HUD portrait
      if (canvas && followingPortraitRef.current) {
        const focusId = activeUnitIdRef.current ?? selectedIdsRef.current[0];
        const focusEntity =
          (focusId ? w.units.find((u) => u.id === focusId && !u.hiddenInMine) : undefined) ??
          (focusId ? w.buildings.find((b) => b.id === focusId) : undefined) ??
          (selectedMineIdRef.current
            ? w.mines.find((m) => m.id === selectedMineIdRef.current)
            : undefined);
        if (focusEntity) {
          cameraRef.current.x = Math.max(
            0,
            Math.min(WORLD_W - canvas.width, focusEntity.x - canvas.width / 2)
          );
          cameraRef.current.y = Math.max(
            0,
            Math.min(WORLD_H - canvas.height, focusEntity.y - canvas.height / 2)
          );
        }
      }

      // Live target reticle color check for all targeting modes (MOVE, ATTACK, PATROL, REPAIR, GATHER, PING, RALLY)
      const activeMode = targetingModeRef.current;
      if (activeMode !== 'NONE' && !isPaused) {
        if (activeMode === 'PING') {
          if (document.documentElement.dataset.targetReticle !== 'red') {
            document.documentElement.dataset.targetReticle = 'red';
          }
        } else {
          const mw = mouseWorldRef.current;
          const hoveredFriendlyUnit = w.units.find(
            (u) =>
              u.owner === 'player' &&
              !u.hiddenInMine &&
              Math.hypot(u.x - mw.x, u.y - mw.y) < 24
          );
          const hoveredFriendlyBld = !hoveredFriendlyUnit
            ? w.buildings.find(
                (b) => b.owner === 'player' && Math.hypot(b.x - mw.x, b.y - mw.y) < 40
              )
            : undefined;
          const hoveredEnemyUnit = w.units.find(
            (u) =>
              u.owner === 'enemy' &&
              !u.hiddenInMine &&
              Math.hypot(u.x - mw.x, u.y - mw.y) < 24
          );
          const hoveredEnemyBld = !hoveredEnemyUnit
            ? w.buildings.find(
                (b) => b.owner === 'enemy' && Math.hypot(b.x - mw.x, b.y - mw.y) < 40
              )
            : undefined;
          const hoveredNeutral = w.units.find(
            (u) => u.owner === 'neutral' && Math.hypot(u.x - mw.x, u.y - mw.y) < 22
          );
          const hoveredResource =
            (activeMode === 'GATHER' || activeMode === 'RALLY') &&
            (w.mines.some((m) => m.gold > 0 && Math.hypot(m.x - mw.x, m.y - mw.y) < 38) ||
              w.trees.some((t) => t.lumber > 0 && Math.hypot(t.x - mw.x, t.y - mw.y) < 26));

          let nextCol: 'yellow' | 'green' | 'red' | 'cyan' = 'yellow';
          if (activeMode === 'ATTACK') {
            if (hoveredFriendlyUnit || hoveredFriendlyBld) nextCol = 'green';
            else if (hoveredEnemyUnit || hoveredEnemyBld) nextCol = 'red';
            else if (hoveredNeutral) nextCol = 'yellow';
            else nextCol = 'cyan';
          } else if (activeMode === 'GATHER') {
            if (hoveredResource) nextCol = 'green';
            else if (hoveredEnemyUnit || hoveredEnemyBld) nextCol = 'red';
            else nextCol = 'yellow';
          } else if (activeMode === 'RALLY') {
            if (hoveredFriendlyUnit || hoveredFriendlyBld || hoveredResource) nextCol = 'green';
            else if (hoveredEnemyUnit || hoveredEnemyBld) nextCol = 'red';
            else nextCol = 'yellow';
          } else {
            if (hoveredFriendlyUnit || hoveredFriendlyBld) nextCol = 'green';
            else if (hoveredEnemyUnit || hoveredEnemyBld) nextCol = 'red';
            else nextCol = 'yellow';
          }

          if (document.documentElement.dataset.targetReticle !== nextCol) {
            document.documentElement.dataset.targetReticle = nextCol;
          }
        }
      } else if (document.documentElement.dataset.targetReticle) {
        delete document.documentElement.dataset.targetReticle;
      }

      if (!w.stats) {
        w.stats = {
          player: createEmptyTeamStats(3, 1),
          enemy: createEmptyTeamStats(4, 1),
        };
      }
      if (!w.droppedItems) {
        w.droppedItems = [];
      }
      if (!w.corpses) {
        w.corpses = [];
      }

      // Simulation step
      if (!isPaused) {
        w.timeSec += dt;

        // Light enemy AI training (keeps NE camp active)
        w.aiTimer += dt;
        if (w.aiTimer >= 16) {
          w.aiTimer = 0;
          const enemyCombatCount = w.units.filter(
            (eu) => eu.owner === 'enemy' && UNIT_DEFINITIONS[eu.defId]?.role !== 'worker'
          ).length;
          const eBase = w.buildings.find(
            (eb) => eb.owner === 'enemy' && eb.completed && BUILDING_DEFINITIONS[eb.defId]?.kind === 'base'
          );
          const eUnitId = w.enemyRace === 'UNDEAD' ? 'guerrero_esqueletico' : 'soldado_raso';
          const eUnitDef = UNIT_DEFINITIONS[eUnitId];
          if (eBase && eUnitDef && enemyCombatCount < 5 && w.enemyGold >= eUnitDef.costGold) {
            w.enemyGold -= eUnitDef.costGold;
            w.enemyLumber = Math.max(0, w.enemyLumber - eUnitDef.costLumber);
            eBase.queue.push({
              unitDefId: eUnitDef.id,
              remainingSec: eUnitDef.trainTimeSec,
              totalSec: eUnitDef.trainTimeSec,
            });
          }
        }

        // 1. Buildings: construction progress & unit training queues
        for (const b of w.buildings) {
          if (b.completed && b.queue.length > 0) {
            const front = b.queue[0];
            if (b.owner === 'player' && fastBuildCheatRef.current) {
              front.remainingSec -= dt * Math.max(1, front.totalSec);
            } else {
              front.remainingSec -= dt;
            }
            if (front.remainingSec <= 0) {
              b.queue.shift();
              const uDef = UNIT_DEFINITIONS[front.unitDefId];
              if (uDef) {
                const handicap =
                  b.owner === 'player'
                    ? (slotsRef.current[0]?.handicap ?? 100) / 100
                    : (slotsRef.current[1]?.handicap ?? 100) / 100;
                const heroStats =
                  b.owner === 'player' && uDef.role === 'hero'
                    ? computeHeroStats(uDef, heroEquippedRef.current)
                    : null;
                const maxHp = heroStats
                  ? heroStats.maxHp
                  : Math.round(uDef.hp * handicap);
                const angle = Math.random() * Math.PI * 2;
                const spawnX = Math.max(40, Math.min(WORLD_W - 40, b.x + Math.cos(angle) * 62));
                const spawnY = Math.max(40, Math.min(WORLD_H - 40, b.y + Math.sin(angle) * 52));

                // Resolve building rally point order for newly spawned unit
                let spawnOrder: WorkerOrder = { type: 'IDLE' };
                const rp = b.rallyPoint;
                if (rp) {
                  if (rp.targetKind === 'mine' && rp.targetId && uDef.role === 'worker') {
                    const mExists = w.mines.some((m) => m.id === rp.targetId && m.gold > 0);
                    spawnOrder = mExists
                      ? { type: 'MINE', mineId: rp.targetId, phase: 'TO_MINE', timer: 0 }
                      : { type: 'ATTACK_MOVE', x: rp.x, y: rp.y };
                  } else if (rp.targetKind === 'tree' && rp.targetId && uDef.role === 'worker') {
                    const tExists = w.trees.some((t) => t.id === rp.targetId && t.lumber > 0);
                    spawnOrder = tExists
                      ? { type: 'CHOP', treeId: rp.targetId, phase: 'TO_TREE', timer: 0 }
                      : { type: 'ATTACK_MOVE', x: rp.x, y: rp.y };
                  } else if (rp.targetKind === 'unit' && rp.targetId) {
                    const targetU = w.units.find((eu) => eu.id === rp.targetId && eu.hp > 0);
                    if (targetU) {
                      spawnOrder =
                        targetU.owner !== b.owner
                          ? { type: 'ATTACK', targetId: targetU.id }
                          : { type: 'FOLLOW', targetId: targetU.id };
                    } else {
                      spawnOrder = { type: 'ATTACK_MOVE', x: rp.x, y: rp.y };
                    }
                  } else if (rp.targetKind === 'building' && rp.targetId) {
                    const targetB = w.buildings.find((eb) => eb.id === rp.targetId && eb.hp > 0);
                    if (targetB && targetB.owner !== b.owner) {
                      spawnOrder = { type: 'ATTACK', targetId: targetB.id };
                    } else {
                      spawnOrder = { type: 'ATTACK_MOVE', x: targetB?.x ?? rp.x, y: targetB?.y ?? rp.y };
                    }
                  } else {
                    spawnOrder = { type: 'ATTACK_MOVE', x: rp.x, y: rp.y };
                  }
                }

                const maxMana = heroStats
                  ? heroStats.maxMana
                  : uDef.manaMax;

                w.units.push({
                  id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  defId: uDef.id,
                  owner: b.owner,
                  x: spawnX,
                  y: spawnY,
                  hp: maxHp,
                  maxHp,
                  mana: maxMana,
                  maxMana,
                  facing: 0,
                  animTime: 0,
                  attackCooldown: 0,
                  cargoType: null,
                  cargoAmount: 0,
                  hiddenInMine: false,
                  level: uDef.role === 'hero' ? 1 : undefined,
                  xp: uDef.role === 'hero' ? 0 : undefined,
                  order: spawnOrder,
                });

                w.stats[b.owner].unitsProduced += 1;
                if (uDef.role === 'hero') {
                  w.stats[b.owner].heroesUsed += 1;
                }

                if (b.owner === 'player') {
                  necroticAudio.playTrainReady();
                  w.floatingTexts.push({
                    id: `ft-${now}-${Math.random()}`,
                    x: spawnX,
                    y: spawnY - 22,
                    text: `${uDef.heroDisplayName ?? uDef.name} listo`,
                    color: '#5eff9d',
                    ttl: 1.5,
                  });
                }
              }
            }
          }
        }

        // 2. Units loop: workers gathering, chopping, building, following & combat
        for (const u of w.units) {
          const def = UNIT_DEFINITIONS[u.defId];
          if (!def) continue;
          u.attackCooldown = Math.max(0, u.attackCooldown - dt);
          if (u.raiseDeadCooldown && u.raiseDeadCooldown > 0) {
            u.raiseDeadCooldown = Math.max(0, u.raiseDeadCooldown - dt);
          }
          if (u.resurrectionCooldown && u.resurrectionCooldown > 0) {
            u.resurrectionCooldown = Math.max(0, u.resurrectionCooldown - dt);
          }

          // Timed summoned undead expiration (e.g. skeletons raised via Levantar)
          if (u.isSummoned && u.summonTtl !== undefined) {
            u.summonTtl -= dt;
            if (u.summonTtl <= 0) {
              u.hp = 0;
              pushBurstSparks(w, u.x, u.y - 4, '#5eff9d', 6);
              continue;
            }
          }

          // Passive Mana initialization & regeneration for casters and heroes
          if ((def.manaMax ?? 0) > 0) {
            const heroManaStats =
              def.role === 'hero' && u.owner === 'player'
                ? computeHeroStats(def, heroEquippedRef.current, u.level ?? 1, {
                    strength: u.bonusStr,
                    agility: u.bonusAgi,
                    intellect: u.bonusInt,
                  })
                : null;
            const targetMaxMana = heroManaStats?.maxMana ?? def.manaMax ?? 200;
            u.maxMana = targetMaxMana;
            if (u.mana === undefined) {
              u.mana = targetMaxMana;
            } else if (u.mana < targetMaxMana) {
              const manaRegen = heroManaStats
                ? 1.1 + heroManaStats.intellect * 0.08
                : 1.5;
              u.mana = Math.min(targetMaxMana, u.mana + manaRegen * dt);
            }
          }

          // Hero passive regen (scales with level & equipment)
          if (def.role === 'hero' && u.hp < u.maxHp) {
            const regen =
              u.owner === 'player'
                ? computeHeroStats(def, heroEquippedRef.current, u.level ?? 1, {
                    strength: u.bonusStr,
                    agility: u.bonusAgi,
                    intellect: u.bonusInt,
                  }).hpRegenPerSec
                : 1.6;
            u.hp = Math.min(u.maxHp, u.hp + regen * dt);
          }

          const performUnitAttack = (
            attacker: UnitEntity,
            attackerDef: UnitDefinition,
            target: UnitEntity | BuildingEntity,
            isUnitTarget: boolean
          ) => {
            attacker.facing = Math.atan2(target.y - attacker.y, target.x - attacker.x);
            if (attacker.attackCooldown > 0) return;
            attacker.attackCooldown = attackerDef.attackCooldownSec;
            attacker.animTime += 1.6;
            let baseMin = attackerDef.damageMin;
            let baseMax = attackerDef.damageMax;
            if (attacker.owner === 'player' && attackerDef.role === 'hero') {
              const hs = computeHeroStats(
                attackerDef,
                heroEquippedRef.current,
                attacker.level ?? 1,
                {
                  strength: attacker.bonusStr,
                  agility: attacker.bonusAgi,
                  intellect: attacker.bonusInt,
                }
              );
              baseMin = hs.damageMin;
              baseMax = hs.damageMax;
            }
            let dmg =
              baseMin + Math.floor(Math.random() * (baseMax - baseMin + 1));

            if (isUnitTarget && attackerDef.bonusRule) {
              const tDef = UNIT_DEFINITIONS[(target as UnitEntity).defId];
              if (
                tDef &&
                ((attackerDef.bonusRule.matchRace &&
                  tDef.raceTag === attackerDef.bonusRule.matchRace) ||
                  (attackerDef.bonusRule.matchType &&
                    tDef.unitTypeTag === attackerDef.bonusRule.matchType))
              ) {
                dmg = Math.round(dmg * attackerDef.bonusRule.multiplier);
              }
            }

            const targetUnitDef = isUnitTarget
              ? UNIT_DEFINITIONS[(target as UnitEntity).defId]
              : undefined;
            const targetBldDef = !isUnitTarget
              ? BUILDING_DEFINITIONS[(target as BuildingEntity).defId]
              : undefined;

            const targetArmor =
              isUnitTarget &&
              targetUnitDef?.role === 'hero' &&
              target.owner === 'player'
                ? computeHeroStats(
                    targetUnitDef,
                    heroEquippedRef.current,
                    (target as UnitEntity).level ?? 1,
                    {
                      strength: (target as UnitEntity).bonusStr,
                      agility: (target as UnitEntity).bonusAgi,
                      intellect: (target as UnitEntity).bonusInt,
                    }
                  ).armor
                : targetUnitDef?.armor ?? targetBldDef?.armor ?? 0;

            const targetArmorType =
              targetUnitDef?.armorType ?? targetBldDef?.armorType ?? 'Fortificada';
            const typeMultiplier = getAttackArmorMultiplier(
              attackerDef.attackType,
              targetArmorType
            );
            const armorMitigation =
              1 - (Math.max(0, targetArmor) * 0.06) / (1 + Math.max(0, targetArmor) * 0.06);
            const finalDmg = Math.max(2, Math.round(dmg * typeMultiplier * armorMitigation));

            if (attackerDef.role === 'ranged') {
              necroticAudio.playCombatHit(true);
              w.projectiles.push({
                id: `proj-${now}-${Math.random()}`,
                x: attacker.x,
                y: attacker.y - 8,
                tx: target.x,
                ty: target.y,
                targetId: target.id,
                damage: finalDmg,
                color: attackerDef.raceKey === 'UNDEAD' ? '#5eff9d' : '#fbbf24',
                speed: 360,
              });
            } else {
              const targetIsInvulnerablePlayerUnit =
                isUnitTarget &&
                target.owner === 'player' &&
                invulnerableCheatRef.current;
              const appliedDmg = targetIsInvulnerablePlayerUnit ? 0 : finalDmg;
              necroticAudio.playCombatHit(false);
              target.hp -= appliedDmg;
              spawnSparks(
                w,
                target.x,
                target.y - 8,
                targetIsInvulnerablePlayerUnit ? '#fde047' : '#f87171',
                4
              );
              w.floatingTexts.push({
                id: `ft-${now}-${Math.random()}`,
                x: target.x,
                y: target.y - 24,
                text: targetIsInvulnerablePlayerUnit ? 'Invulnerable' : `-${appliedDmg}`,
                color: targetIsInvulnerablePlayerUnit
                  ? '#fde047'
                  : attacker.owner === 'player'
                  ? '#fca5a5'
                  : '#fdba74',
                ttl: 0.75,
              });
            }
          };

          if (u.owner === 'neutral') {
            // Neutral critter gentle wandering
            if (u.order.type === 'MOVE') {
              const arrived = moveToward(u, u.order.x, u.order.y, dt);
              if (arrived) {
                u.order = { type: 'IDLE' };
                u.critterTimer = 2 + Math.random() * 3.5;
              }
            } else {
              u.critterTimer = (u.critterTimer ?? 2) - dt;
              if (u.critterTimer <= 0) {
                const ang = Math.random() * Math.PI * 2;
                const d = 28 + Math.random() * 52;
                u.order = {
                  type: 'MOVE',
                  x: Math.max(60, Math.min(WORLD_W - 60, u.x + Math.cos(ang) * d)),
                  y: Math.max(60, Math.min(WORLD_H - 60, u.y + Math.sin(ang) * d)),
                };
              }
            }
            continue;
          }

          if (u.order.type === 'MOVE') {
            u.hiddenInMine = false;
            const arrived = moveToward(u, u.order.x, u.order.y, dt, u.order.speedOverride);
            if (arrived) u.order = { type: 'IDLE' };
          } else if (u.order.type === 'HOLD') {
            // Mantener posición: stand still and attack enemies strictly within attackRange without chasing
            u.hiddenInMine = false;
            let inRangeEnemy: { target: UnitEntity | BuildingEntity; isUnit: boolean; dist: number } | null = null;
            for (const other of w.units) {
              if (other.owner === u.owner || other.owner === 'neutral' || other.hp <= 0 || other.hiddenInMine) continue;
              const d = Math.hypot(other.x - u.x, other.y - u.y);
              if (d <= def.attackRange && (!inRangeEnemy || d < inRangeEnemy.dist)) {
                inRangeEnemy = { target: other, isUnit: true, dist: d };
              }
            }
            if (!inRangeEnemy) {
              for (const b of w.buildings) {
                if (b.owner === u.owner || b.hp <= 0) continue;
                const d = Math.hypot(b.x - u.x, b.y - u.y);
                if (d <= def.attackRange + 32 && (!inRangeEnemy || d < inRangeEnemy.dist)) {
                  inRangeEnemy = { target: b, isUnit: false, dist: d };
                }
              }
            }
            if (inRangeEnemy) {
              performUnitAttack(u, def, inRangeEnemy.target, inRangeEnemy.isUnit);
            }
          } else if (u.order.type === 'ATTACK_MOVE') {
            u.hiddenInMine = false;
            let nearestEnemy: { target: UnitEntity | BuildingEntity; isUnit: boolean; dist: number } | null = null;
            for (const other of w.units) {
              if (other.owner === u.owner || other.owner === 'neutral' || other.hp <= 0 || other.hiddenInMine) continue;
              const d = Math.hypot(other.x - u.x, other.y - u.y);
              if (d < 220 && (!nearestEnemy || d < nearestEnemy.dist)) {
                nearestEnemy = { target: other, isUnit: true, dist: d };
              }
            }
            if (!nearestEnemy) {
              for (const b of w.buildings) {
                if (b.owner === u.owner || b.hp <= 0) continue;
                const d = Math.hypot(b.x - u.x, b.y - u.y);
                if (d < 220 && (!nearestEnemy || d < nearestEnemy.dist)) {
                  nearestEnemy = { target: b, isUnit: false, dist: d };
                }
              }
            }
            if (nearestEnemy) {
              const effRange = nearestEnemy.isUnit ? def.attackRange : def.attackRange + 32;
              if (nearestEnemy.dist > effRange) {
                moveToward(u, nearestEnemy.target.x, nearestEnemy.target.y, dt);
              } else {
                performUnitAttack(u, def, nearestEnemy.target, nearestEnemy.isUnit);
              }
            } else {
              const arrived = moveToward(u, u.order.x, u.order.y, dt, u.order.speedOverride);
              if (arrived) u.order = { type: 'IDLE' };
            }
          } else if (u.order.type === 'PATROL') {
            u.hiddenInMine = false;
            const ord = u.order;
            let nearestEnemy: { target: UnitEntity; dist: number } | null = null;
            for (const other of w.units) {
              if (other.owner === u.owner || other.owner === 'neutral' || other.hp <= 0 || other.hiddenInMine) continue;
              const d = Math.hypot(other.x - u.x, other.y - u.y);
              if (d < 210 && (!nearestEnemy || d < nearestEnemy.dist)) {
                nearestEnemy = { target: other, dist: d };
              }
            }
            if (nearestEnemy) {
              if (nearestEnemy.dist > def.attackRange) {
                moveToward(u, nearestEnemy.target.x, nearestEnemy.target.y, dt);
              } else {
                performUnitAttack(u, def, nearestEnemy.target, true);
              }
            } else {
              const destX = ord.toB ? ord.bx : ord.ax;
              const destY = ord.toB ? ord.by : ord.ay;
              const arrived = moveToward(u, destX, destY, dt);
              if (arrived) {
                ord.toB = !ord.toB;
              }
            }
          } else if (u.order.type === 'FOLLOW') {
            u.hiddenInMine = false;
            const targetId = u.order.targetId;
            const targetObj =
              w.units.find((eu) => eu.id === targetId && eu.hp > 0 && !eu.hiddenInMine) ??
              w.buildings.find((eb) => eb.id === targetId && eb.hp > 0);
            if (!targetObj) {
              u.order = { type: 'IDLE' };
              continue;
            }
            const dist = Math.hypot(targetObj.x - u.x, targetObj.y - u.y);
            if (dist > 34) {
              moveToward(u, targetObj.x, targetObj.y, dt);
            }
          } else if (u.order.type === 'REPAIR') {
            u.hiddenInMine = false;
            const targetId = u.order.targetId;
            const targetBld = w.buildings.find(
              (b) => b.id === targetId && b.owner === u.owner && b.hp > 0 && b.hp < b.maxHp
            );
            const targetUnit = !targetBld
              ? w.units.find(
                  (eu) => eu.id === targetId && eu.owner === u.owner && eu.hp > 0 && eu.hp < eu.maxHp && !eu.hiddenInMine
                )
              : undefined;
            const target = targetBld ?? targetUnit;
            if (!target) {
              u.order = { type: 'IDLE' };
              continue;
            }
            const stopDist = targetBld ? 56 : 34;
            const dist = Math.hypot(target.x - u.x, target.y - u.y);
            if (dist > stopDist) {
              moveToward(u, target.x, target.y, dt);
            } else {
              u.animTime += dt * 12;
              u.facing = Math.atan2(target.y - u.y, target.x - u.x);
              const healRate = 18 * dt;
              const goldCost = 2.5 * dt;
              if (u.owner === 'player') {
                if (w.gold > 0) {
                  w.gold = Math.max(0, w.gold - goldCost * 0.25);
                  target.hp = Math.min(target.maxHp, target.hp + healRate);
                }
              } else {
                target.hp = Math.min(target.maxHp, target.hp + healRate);
              }
              if (Math.random() < dt * 5) {
                spawnSparks(w, target.x, target.y - 6, '#5eff9d', 2);
                if (u.owner === 'player' && Math.random() < 0.35) {
                  necroticAudio.playRepairTick();
                }
              }
              if (target.hp >= target.maxHp) {
                target.hp = target.maxHp;
                u.order = { type: 'IDLE' };
              }
            }
          } else if (u.order.type === 'MINE') {
            const ord = u.order;
            const mine = w.mines.find((m) => m.id === ord.mineId);
            if (!mine || mine.gold <= 0) {
              u.hiddenInMine = false;
              u.order = { type: 'IDLE' };
              continue;
            }
            if (ord.phase === 'TO_MINE') {
              u.hiddenInMine = false;
              const arrived = moveToward(u, mine.x, mine.y + 8, dt);
              if (arrived) {
                ord.phase = 'INSIDE';
                ord.timer = 1.6;
                u.hiddenInMine = true; // Disappear inside mine
              }
            } else if (ord.phase === 'INSIDE') {
              u.hiddenInMine = true;
              ord.timer -= dt;
              if (ord.timer <= 0) {
                const taken = Math.min(10, mine.gold);
                mine.gold -= taken;
                u.cargoType = 'gold';
                u.cargoAmount = taken;
                u.hiddenInMine = false;
                ord.phase = 'TO_BASE';
              }
            } else if (ord.phase === 'TO_BASE') {
              u.hiddenInMine = false;
              const base = findNearestPlayerBase(w, u.x, u.y, u.owner);
              if (!base) {
                u.order = { type: 'IDLE' };
                continue;
              }
              const arrived = moveToward(u, base.x, base.y + 18, dt);
              if (arrived) {
                if (u.owner === 'player') {
                  const earned = Math.max(1, Math.round(u.cargoAmount));
                  w.gold += earned;
                  w.stats.player.goldMined += earned;
                  w.floatingTexts.push({
                    id: `ft-${now}-${Math.random()}`,
                    x: base.x,
                    y: base.y - 34,
                    text: `+${earned} Oro`,
                    color: '#fbbf24',
                    ttl: 1.15,
                  });
                } else {
                  w.enemyGold += u.cargoAmount;
                  w.stats.enemy.goldMined += Math.round(u.cargoAmount);
                }
                u.cargoAmount = 0;
                u.cargoType = null;
                ord.phase = 'TO_MINE';
              }
            }
          } else if (u.order.type === 'CHOP') {
            u.hiddenInMine = false;
            const ord = u.order;
            const tree = w.trees.find((t) => t.id === ord.treeId && t.lumber > 0);
            if (!tree && ord.phase !== 'TO_BASE') {
              // Find next nearest tree
              let nextTree: TreeEntity | null = null;
              let bestD = 260;
              for (const t of w.trees) {
                if (t.lumber <= 0) continue;
                const d = Math.hypot(t.x - u.x, t.y - u.y);
                if (d < bestD) {
                  bestD = d;
                  nextTree = t;
                }
              }
              if (nextTree) {
                ord.treeId = nextTree.id;
                ord.phase = 'TO_TREE';
              } else {
                u.order = { type: 'IDLE' };
              }
              continue;
            }
            if (ord.phase === 'TO_TREE' && tree) {
              const arrived = moveToward(u, tree.x - 16, tree.y + 8, dt);
              if (arrived) {
                ord.phase = 'CHOPPING';
                ord.timer = 1.65;
                u.facing = Math.atan2(tree.y - u.y, tree.x - u.x);
              }
            } else if (ord.phase === 'CHOPPING' && tree) {
              // Tree-chopping animation!
              u.animTime += dt * 11;
              ord.timer -= dt;
              if (Math.random() < dt * 4) {
                spawnSparks(w, tree.x, tree.y - 6, '#a3e635', 2);
                if (u.owner === 'player' && Math.random() < 0.4) {
                  necroticAudio.playGatherChop();
                }
              }
              if (ord.timer <= 0) {
                const taken = Math.min(10, tree.lumber);
                tree.lumber -= taken;
                u.cargoType = 'lumber';
                u.cargoAmount = taken;
                ord.phase = 'TO_BASE';
              }
            } else if (ord.phase === 'TO_BASE') {
              const base = findNearestPlayerBase(w, u.x, u.y, u.owner);
              if (!base) {
                u.order = { type: 'IDLE' };
                continue;
              }
              const arrived = moveToward(u, base.x, base.y + 18, dt);
              if (arrived) {
                if (u.owner === 'player') {
                  w.lumber += u.cargoAmount;
                  w.stats.player.lumberHarvested += Math.round(u.cargoAmount);
                  w.floatingTexts.push({
                    id: `ft-${now}-${Math.random()}`,
                    x: base.x,
                    y: base.y - 34,
                    text: `+${u.cargoAmount} Madera`,
                    color: '#4ade80',
                    ttl: 1.15,
                  });
                } else {
                  w.enemyLumber += u.cargoAmount;
                  w.stats.enemy.lumberHarvested += Math.round(u.cargoAmount);
                }
                u.cargoAmount = 0;
                u.cargoType = null;
                ord.phase = 'TO_TREE';
              }
            }
          } else if (u.order.type === 'BUILD') {
            u.hiddenInMine = false;
            const b = w.buildings.find((bld) => bld.id === (u.order as { buildingId: string }).buildingId);
            if (!b || b.completed) {
              u.order = { type: 'IDLE' };
              continue;
            }
            const bDef = BUILDING_DEFINITIONS[b.defId];
            const dist = Math.hypot(b.x - u.x, b.y - u.y);
            if (dist > 56) {
              moveToward(u, b.x, b.y + 42, dt);
            } else {
              // Worker building animation + Structure construction progress animation
              u.animTime += dt * 12;
              u.facing = Math.atan2(b.y - u.y, b.x - u.x);
              const baseBuildTime = bDef?.buildTimeSec ?? 6;
              const buildTime =
                b.owner === 'player' && fastBuildCheatRef.current
                  ? 1
                  : baseBuildTime;
              b.buildProgress = Math.min(1, b.buildProgress + dt / buildTime);
              b.hp = Math.min(b.maxHp, Math.max(10, Math.round(b.maxHp * (0.15 + 0.85 * b.buildProgress))));
              if (Math.random() < dt * 6) {
                spawnSparks(
                  w,
                  b.x + (Math.random() * 44 - 22),
                  b.y + (Math.random() * 24 - 12),
                  u.owner === 'player' && w.playerRace === 'UNDEAD'
                    ? '#5eff9d'
                    : '#fbbf24',
                  2
                );
              }
              if (b.buildProgress >= 1) {
                b.completed = true;
                b.hp = b.maxHp;
                u.order = { type: 'IDLE' };
                w.stats[b.owner].buildingsBuilt += 1;
                if (b.owner === 'player') {
                  necroticAudio.playBuildComplete();
                  w.floatingTexts.push({
                    id: `ft-${now}-${Math.random()}`,
                    x: b.x,
                    y: b.y - 38,
                    text: `${bDef?.name ?? 'Estructura'} completada`,
                    color: '#5eff9d',
                    ttl: 1.5,
                  });
                }
              }
            }
          } else if (u.order.type === 'PICKUP_ITEM') {
            u.hiddenInMine = false;
            const dropId = u.order.droppedId;
            const dropIdx = (w.droppedItems ?? []).findIndex((d) => d.id === dropId);
            if (dropIdx < 0) {
              u.order = { type: 'IDLE' };
              continue;
            }
            const dItem = w.droppedItems![dropIdx];
            const dist = Math.hypot(dItem.x - u.x, dItem.y - u.y);
            if (dist > 24) {
              moveToward(u, dItem.x, dItem.y, dt);
            } else {
              if (heroBackpackRef.current.length >= 6) {
                w.floatingTexts.push({
                  id: `ft-full-${now}-${Math.random()}`,
                  x: u.x,
                  y: u.y - 24,
                  text: 'Bolsa llena (6/6)',
                  color: '#fbbf24',
                  ttl: 1.3,
                });
                u.order = { type: 'IDLE' };
              } else {
                w.droppedItems!.splice(dropIdx, 1);
                setHeroBackpack((prev) =>
                  prev.length < 6 ? [...prev, dItem.item] : prev
                );
                w.stats.player.itemsObtained += 1;
                spawnSparks(w, u.x, u.y - 8, '#5eff9d', 8);
                w.floatingTexts.push({
                  id: `ft-pick-${now}-${Math.random()}`,
                  x: u.x,
                  y: u.y - 28,
                  text: `+${dItem.item.name}`,
                  color: '#5eff9d',
                  ttl: 1.4,
                });
                necroticAudio.playSaveConfirm();
                u.order = { type: 'IDLE' };
              }
            }
          } else if (u.order.type === 'ATTACK') {
            u.hiddenInMine = false;
            const targetId = u.order.targetId;
            const targetUnit = w.units.find((e) => e.id === targetId && e.hp > 0);
            const targetBuilding = !targetUnit
              ? w.buildings.find((e) => e.id === targetId && e.hp > 0)
              : undefined;
            const target = targetUnit ?? targetBuilding;
            if (!target) {
              u.order = { type: 'IDLE' };
              continue;
            }
            const dist = Math.hypot(target.x - u.x, target.y - u.y);
            const effectiveRange = targetBuilding ? def.attackRange + 32 : def.attackRange;
            if (dist > effectiveRange) {
              moveToward(u, target.x, target.y, dt);
            } else {
              performUnitAttack(u, def, target, Boolean(targetUnit));
            }
          } else {
            // IDLE: Auto-repair if worker has autocast enabled, or combat units auto-acquire nearby enemies
            u.hiddenInMine = false;
            if (def.role === 'worker' && u.autoRepair && u.owner === 'player') {
              let damagedTarget: { id: string; dist: number } | null = null;
              for (const b of w.buildings) {
                if (b.owner !== 'player' || !b.completed || b.hp >= b.maxHp) continue;
                const d = Math.hypot(b.x - u.x, b.y - u.y);
                if (d < 360 && (!damagedTarget || d < damagedTarget.dist)) {
                  damagedTarget = { id: b.id, dist: d };
                }
              }
              if (!damagedTarget) {
                for (const other of w.units) {
                  if (other.id === u.id || other.owner !== 'player' || other.hp >= other.maxHp || other.hiddenInMine) continue;
                  const d = Math.hypot(other.x - u.x, other.y - u.y);
                  if (d < 320 && (!damagedTarget || d < damagedTarget.dist)) {
                    damagedTarget = { id: other.id, dist: d };
                  }
                }
              }
              if (damagedTarget) {
                u.order = { type: 'REPAIR', targetId: damagedTarget.id };
              }
            } else if (def.role !== 'worker') {
              let nearestEnemy: { id: string; dist: number } | null = null;
              for (const other of w.units) {
                if (other.owner === u.owner || other.owner === 'neutral' || other.hp <= 0 || other.hiddenInMine) continue;
                const d = Math.hypot(other.x - u.x, other.y - u.y);
                if (d < 220 && (!nearestEnemy || d < nearestEnemy.dist)) {
                  nearestEnemy = { id: other.id, dist: d };
                }
              }
              if (nearestEnemy) {
                u.order = { type: 'ATTACK', targetId: nearestEnemy.id };
              }
            }
          }
        }

        // 3. Projectiles
        for (let i = w.projectiles.length - 1; i >= 0; i--) {
          const p = w.projectiles[i];
          const target =
            w.units.find((u) => u.id === p.targetId && u.hp > 0) ??
            w.buildings.find((b) => b.id === p.targetId && b.hp > 0);
          if (target) {
            p.tx = target.x;
            p.ty = target.y;
          }
          const dx = p.tx - p.x;
          const dy = p.ty - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < p.speed * dt + 6) {
            if (target) {
              const isUnit = w.units.some((u) => u.id === target.id);
              const invuln =
                isUnit && target.owner === 'player' && invulnerableCheatRef.current;
              const appliedDmg = invuln ? 0 : p.damage;
              target.hp -= appliedDmg;
              spawnSparks(w, target.x, target.y - 8, invuln ? '#fde047' : p.color, 5);
              w.floatingTexts.push({
                id: `ft-${now}-${Math.random()}`,
                x: target.x,
                y: target.y - 24,
                text: invuln ? 'Invulnerable' : `-${appliedDmg}`,
                color: invuln ? '#fde047' : '#fca5a5',
                ttl: 0.75,
              });
            }
            w.projectiles.splice(i, 1);
          } else {
            p.x += (dx / dist) * p.speed * dt;
            p.y += (dy / dist) * p.speed * dt;
          }
        }

        // Award Hero XP (Levels 1-10), update combat stats & register dead units in persistent global CorpseManager
        let xpEarned = 0;
        for (const deadU of w.units) {
          if (deadU.hp <= 0) {
            const deadDef = UNIT_DEFINITIONS[deadU.defId];
            const role = deadDef?.role;
            if (!deadU.isSummoned) {
              if (deadU.owner === 'enemy') {
                w.stats.player.unitsKilled += 1;
                if (role === 'hero') w.stats.enemy.heroesLost += 1;
                xpEarned += role === 'hero' ? 160 : role === 'worker' ? 45 : 75;
              } else if (deadU.owner === 'player') {
                w.stats.enemy.unitsKilled += 1;
                if (role === 'hero') w.stats.player.heroesLost += 1;
              }
            }
            if (deadDef) {
              registerDeadUnitCorpse(w.corpses, deadU, deadDef, w.timeSec);
            }
          }
        }
        for (const deadB of w.buildings) {
          if (deadB.hp <= 0) {
            if (deadB.owner === 'enemy') {
              w.stats.player.buildingsRazed += 1;
              xpEarned += 120;
            } else if (deadB.owner === 'player') {
              w.stats.enemy.buildingsRazed += 1;
            }
          }
        }
        if (xpEarned > 0) {
          w.stats.player.heroXpEarned += xpEarned;
          for (const hero of w.units) {
            if (hero.owner !== 'player' || hero.hp <= 0) continue;
            const hDef = UNIT_DEFINITIONS[hero.defId];
            if (!hDef || hDef.role !== 'hero') continue;
            let curLevel = hero.level ?? 1;
            let curXp = hero.xp ?? 0;
            if (curLevel >= HERO_MAX_LEVEL) continue;
            curXp += xpEarned;
            while (curLevel < HERO_MAX_LEVEL) {
              const needed = getHeroXpForNextLevel(curLevel);
              if (needed <= 0 || curXp < needed) break;
              curXp -= needed;
              curLevel += 1;
              const stats = computeHeroStats(hDef, heroEquippedRef.current, curLevel, {
                strength: hero.bonusStr,
                agility: hero.bonusAgi,
                intellect: hero.bonusInt,
              });
              const hpGain = Math.max(0, stats.maxHp - hero.maxHp);
              hero.maxHp = stats.maxHp;
              hero.hp = Math.min(hero.maxHp, hero.hp + hpGain + 35);
              necroticAudio.playBuildComplete();
              spawnSparks(w, hero.x, hero.y - 10, '#fde047', 12);
              w.floatingTexts.push({
                id: `ft-lvl-${now}-${Math.random()}`,
                x: hero.x,
                y: hero.y - 34,
                text: `¡Nivel ${curLevel}!`,
                color: '#fde047',
                ttl: 1.8,
              });
            }
            hero.level = curLevel;
            hero.xp = curLevel >= HERO_MAX_LEVEL ? 0 : curXp;
          }
        }

        // Clean up dead units & buildings
        w.units = w.units.filter((u) => u.hp > 0);
        w.buildings = w.buildings.filter((b) => b.hp > 0);

        // 4. Floating texts, sparks, persistent corpse decay & minimap pings
        w.floatingTexts = w.floatingTexts
          .map((f) => ({ ...f, y: f.y - 24 * dt, ttl: f.ttl - dt }))
          .filter((f) => f.ttl > 0);
        w.sparks = w.sparks
          .map((s) => ({
            ...s,
            x: s.x + s.vx * dt,
            y: s.y + s.vy * dt,
            ttl: s.ttl - dt,
          }))
          .filter((s) => s.ttl > 0);
        if (w.pings && w.pings.length > 0) {
          w.pings = w.pings
            .map((p) => ({ ...p, ttl: p.ttl - dt }))
            .filter((p) => p.ttl > 0);
        }
        if (w.corpses && w.corpses.length > 0) {
          w.corpses = tickCorpseRegistry(w.corpses, dt);
        }
        if (w.moveMarker) {
          w.moveMarker.ttl -= dt;
          if (w.moveMarker.ttl <= 0) w.moveMarker = null;
        }
      }

      // Render main battlefield canvas
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        if (
          canvas.width !== Math.round(rect.width) ||
          canvas.height !== Math.round(rect.height)
        ) {
          canvas.width = Math.round(rect.width);
          canvas.height = Math.round(rect.height);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderWorld(
            ctx,
            canvas.width,
            canvas.height,
            w,
            cameraRef.current,
            selectedIdsRef.current,
            placingBuildingDefIdRef.current,
            mouseWorldRef.current,
            dragBoxRef.current,
            alwaysShowHealthBarsRef.current,
            invulnerableCheatRef.current
          );
        }
      }

      // Render minimap canvas
      const mini = minimapCanvasRef.current;
      if (mini && canvas) {
        const mctx = mini.getContext('2d');
        if (mctx) {
          renderMinimap(
            mctx,
            mini.width,
            mini.height,
            w,
            cameraRef.current,
            canvas.width,
            canvas.height
          );
        }
      }

      // Sync React HUD periodically (~10Hz)
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.1) {
        hudSyncAccum = 0;
        const sup = computeSupply(w);
        const idleWorkerIds = w.units
          .filter(
            (u) =>
              u.owner === 'player' &&
              UNIT_DEFINITIONS[u.defId]?.role === 'worker' &&
              u.order.type === 'IDLE'
          )
          .map((u) => u.id);
        const playerAlive = w.buildings.some((b) => b.owner === 'player');
        const enemyAlive = w.buildings.some((b) => b.owner === 'enemy');
        setHudSnapshot((prev) => ({
          ...prev,
          gold: w.gold,
          lumber: w.lumber,
          supplyUsed: sup.used,
          supplyCap: sup.cap,
          timeSec: w.timeSec,
          idleWorkerIds,
          matchOutcome: !enemyAlive ? 'VICTORY' : !playerAlive ? 'DEFEAT' : null,
        }));
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Convert client pointer coords -> world coords
  const clientToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left + cameraRef.current.x,
      y: clientY - rect.top + cameraRef.current.y,
    };
  };

  const handleCanvasMouseDown = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    const worldPt = clientToWorld(e.clientX, e.clientY);
    const w = worldRef.current;

    if (e.button === 0) {
      // Minimap / Terrain Ping (Alt+N targeting mode OR Alt + Left-Click anywhere)
      if (targetingMode === 'PING' || e.altKey) {
        spawnMapPing(worldPt.x, worldPt.y);
        return;
      }

      // Left click during ANY targeting mode (MOVE, ATTACK, PATROL, REPAIR, GATHER, RALLY)
      if (targetingMode !== 'NONE') {
        if (targetingMode === 'RALLY') {
          const selectedTrainingBlds = w.buildings.filter(
            (b) =>
              selectedIds.includes(b.id) &&
              b.owner === 'player' &&
              b.completed &&
              (BUILDING_DEFINITIONS[b.defId]?.trainsUnitIds.length ?? 0) > 0
          );
          if (selectedTrainingBlds.length > 0) {
            const clickedMine = w.mines.find(
              (m) => m.gold > 0 && Math.hypot(m.x - worldPt.x, m.y - worldPt.y) < 40
            );
            const clickedTree = !clickedMine
              ? w.trees.find(
                  (t) => t.lumber > 0 && Math.hypot(t.x - worldPt.x, t.y - worldPt.y) < 28
                )
              : undefined;
            const clickedUnit =
              !clickedMine && !clickedTree
                ? w.units.find(
                    (u) => !u.hiddenInMine && Math.hypot(u.x - worldPt.x, u.y - worldPt.y) < 24
                  )
                : undefined;
            const clickedBld =
              !clickedMine && !clickedTree && !clickedUnit
                ? w.buildings.find((b) => Math.hypot(b.x - worldPt.x, b.y - worldPt.y) < 42)
                : undefined;

            const nextRally: RallyPoint = clickedMine
              ? { x: clickedMine.x, y: clickedMine.y, targetId: clickedMine.id, targetKind: 'mine' }
              : clickedTree
              ? { x: clickedTree.x, y: clickedTree.y, targetId: clickedTree.id, targetKind: 'tree' }
              : clickedUnit
              ? { x: clickedUnit.x, y: clickedUnit.y, targetId: clickedUnit.id, targetKind: 'unit' }
              : clickedBld
              ? { x: clickedBld.x, y: clickedBld.y, targetId: clickedBld.id, targetKind: 'building' }
              : {
                  x: Math.max(25, Math.min(WORLD_W - 25, worldPt.x)),
                  y: Math.max(25, Math.min(WORLD_H - 25, worldPt.y)),
                  targetKind: 'ground',
                };

            for (const bld of selectedTrainingBlds) {
              bld.rallyPoint = { ...nextRally };
            }
            necroticAudio.playOrderMove();
          }
          setTargetingMode('NONE');
          return;
        }

        const selectedUnits = w.units.filter(
          (u) => selectedIds.includes(u.id) && u.owner === 'player'
        );
        const clickedUnit = w.units.find(
          (u) => !u.hiddenInMine && Math.hypot(u.x - worldPt.x, u.y - worldPt.y) < 24
        );
        const clickedBld = !clickedUnit
          ? w.buildings.find((b) => Math.hypot(b.x - worldPt.x, b.y - worldPt.y) < 42)
          : undefined;

        if (selectedUnits.length > 0) {
          if (targetingMode === 'MOVE') {
            const followTarget = clickedUnit ?? clickedBld;
            if (followTarget) {
              for (const u of selectedUnits) {
                u.order = { type: 'FOLLOW', targetId: followTarget.id };
              }
            } else {
              w.moveMarker = { x: worldPt.x, y: worldPt.y, ttl: 0.45 };
              issueFormationMoveOrders(selectedUnits, worldPt.x, worldPt.y, 'MOVE');
            }
          } else if (targetingMode === 'ATTACK') {
            const attackTarget =
              (clickedUnit && clickedUnit.owner !== 'player' ? clickedUnit : undefined) ??
              (clickedBld && clickedBld.owner !== 'player' ? clickedBld : undefined);
            if (attackTarget) {
              for (const u of selectedUnits) {
                u.order = { type: 'ATTACK', targetId: attackTarget.id };
              }
            } else {
              w.moveMarker = { x: worldPt.x, y: worldPt.y, ttl: 0.45 };
              issueFormationMoveOrders(selectedUnits, worldPt.x, worldPt.y, 'ATTACK_MOVE');
            }
          } else if (targetingMode === 'PATROL') {
            const imitateTarget = clickedUnit && clickedUnit.owner === 'player' ? clickedUnit : undefined;
            if (imitateTarget) {
              for (const u of selectedUnits) {
                if (u.id !== imitateTarget.id) {
                  u.order = { type: 'FOLLOW', targetId: imitateTarget.id };
                }
              }
            } else {
              w.moveMarker = { x: worldPt.x, y: worldPt.y, ttl: 0.45 };
              selectedUnits.forEach((u, idx) => {
                const offsetX = ((idx % 3) - 1) * 24;
                const offsetY = (Math.floor(idx / 3) - 0.5) * 24;
                u.order = {
                  type: 'PATROL',
                  ax: u.x,
                  ay: u.y,
                  bx: Math.max(25, Math.min(WORLD_W - 25, worldPt.x + offsetX)),
                  by: Math.max(25, Math.min(WORLD_H - 25, worldPt.y + offsetY)),
                  toB: true,
                };
              });
            }
          } else if (targetingMode === 'REPAIR') {
            const repairTarget =
              (clickedBld && clickedBld.owner === 'player' ? clickedBld : undefined) ??
              (clickedUnit && clickedUnit.owner === 'player' ? clickedUnit : undefined);
            if (repairTarget) {
              for (const u of selectedUnits) {
                if (UNIT_DEFINITIONS[u.defId]?.role === 'worker') {
                  if (clickedBld && !clickedBld.completed) {
                    u.order = { type: 'BUILD', buildingId: clickedBld.id };
                  } else {
                    u.order = { type: 'REPAIR', targetId: repairTarget.id };
                  }
                }
              }
            }
          } else if (targetingMode === 'GATHER') {
            const clickedMine = w.mines.find(
              (m) => m.gold > 0 && Math.hypot(m.x - worldPt.x, m.y - worldPt.y) < 42
            );
            const clickedTree = !clickedMine
              ? w.trees.find(
                  (t) => t.lumber > 0 && Math.hypot(t.x - worldPt.x, t.y - worldPt.y) < 30
                )
              : undefined;
            for (const u of selectedUnits) {
              if (UNIT_DEFINITIONS[u.defId]?.role !== 'worker') continue;
              if (clickedMine) {
                u.order = {
                  type: 'MINE',
                  mineId: clickedMine.id,
                  phase: 'TO_MINE',
                  timer: 0,
                };
              } else if (clickedTree) {
                u.order = {
                  type: 'CHOP',
                  treeId: clickedTree.id,
                  phase: 'TO_TREE',
                  timer: 0,
                };
              }
            }
          }

          if (settings.sound.movementSoundsEnabled) {
            if (targetingMode === 'ATTACK') {
              necroticAudio.playOrderAttack();
            } else {
              necroticAudio.playOrderMove();
            }
          }
        }
        setTargetingMode('NONE');
        return;
      }

      // Left click: place building if in placement mode
      if (placingBuildingDefId) {
        const bDef = BUILDING_DEFINITIONS[placingBuildingDefId];
        if (!bDef) {
          setPlacingBuildingDefId(null);
          return;
        }
        if (w.gold < bDef.costGold || w.lumber < bDef.costLumber) {
          w.floatingTexts.push({
            id: `ft-${Date.now()}`,
            x: worldPt.x,
            y: worldPt.y - 20,
            text: 'Recursos insuficientes',
            color: '#f87171',
            ttl: 1.2,
          });
          setPlacingBuildingDefId(null);
          return;
        }

        w.gold -= bDef.costGold;
        w.lumber -= bDef.costLumber;
        const newBId = `b-${Date.now()}`;
        w.buildings.push({
          id: newBId,
          defId: bDef.id,
          owner: 'player',
          x: Math.max(60, Math.min(WORLD_W - 60, worldPt.x)),
          y: Math.max(60, Math.min(WORLD_H - 60, worldPt.y)),
          hp: Math.round(bDef.hp * 0.15),
          maxHp: bDef.hp,
          completed: false,
          buildProgress: 0.02,
          queue: [],
        });

        // Send selected workers to construct
        for (const u of w.units) {
          if (
            selectedIds.includes(u.id) &&
            u.owner === 'player' &&
            UNIT_DEFINITIONS[u.defId]?.role === 'worker'
          ) {
            u.order = { type: 'BUILD', buildingId: newBId };
          }
        }
        necroticAudio.playClick();
        setPlacingBuildingDefId(null);
        setBuildMenuOpen(false);
        return;
      }

      // Start box selection
      dragBoxRef.current = {
        active: true,
        sx: worldPt.x,
        sy: worldPt.y,
        cx: worldPt.x,
        cy: worldPt.y,
      };
    } else if (e.button === 2) {
      // Right click: cancel targeting or placement first
      if (targetingMode !== 'NONE') {
        necroticAudio.playClick();
        setTargetingMode('NONE');
        return;
      }
      if (placingBuildingDefId) {
        setPlacingBuildingDefId(null);
        return;
      }

      const selectedUnits = w.units.filter(
        (u) => selectedIds.includes(u.id) && u.owner === 'player'
      );

      // Right-click with training building(s) selected -> Set Rally Point & Faction Banner
      if (selectedUnits.length === 0) {
        const selectedTrainingBlds = w.buildings.filter(
          (b) =>
            selectedIds.includes(b.id) &&
            b.owner === 'player' &&
            b.completed &&
            (BUILDING_DEFINITIONS[b.defId]?.trainsUnitIds.length ?? 0) > 0
        );
        if (selectedTrainingBlds.length > 0) {
          const clickedMine = w.mines.find(
            (m) => m.gold > 0 && Math.hypot(m.x - worldPt.x, m.y - worldPt.y) < 40
          );
          const clickedTree = !clickedMine
            ? w.trees.find(
                (t) => t.lumber > 0 && Math.hypot(t.x - worldPt.x, t.y - worldPt.y) < 28
              )
            : undefined;
          const clickedUnit =
            !clickedMine && !clickedTree
              ? w.units.find(
                  (u) => !u.hiddenInMine && Math.hypot(u.x - worldPt.x, u.y - worldPt.y) < 24
                )
              : undefined;
          const clickedBld =
            !clickedMine && !clickedTree && !clickedUnit
              ? w.buildings.find((b) => Math.hypot(b.x - worldPt.x, b.y - worldPt.y) < 42)
              : undefined;

          const nextRally: RallyPoint = clickedMine
            ? { x: clickedMine.x, y: clickedMine.y, targetId: clickedMine.id, targetKind: 'mine' }
            : clickedTree
            ? { x: clickedTree.x, y: clickedTree.y, targetId: clickedTree.id, targetKind: 'tree' }
            : clickedUnit
            ? { x: clickedUnit.x, y: clickedUnit.y, targetId: clickedUnit.id, targetKind: 'unit' }
            : clickedBld
            ? { x: clickedBld.x, y: clickedBld.y, targetId: clickedBld.id, targetKind: 'building' }
            : {
                x: Math.max(25, Math.min(WORLD_W - 25, worldPt.x)),
                y: Math.max(25, Math.min(WORLD_H - 25, worldPt.y)),
                targetKind: 'ground',
              };

          for (const bld of selectedTrainingBlds) {
            bld.rallyPoint = { ...nextRally };
          }
          necroticAudio.playOrderMove();
        }
        return;
      }

      const workers = selectedUnits.filter(
        (u) => UNIT_DEFINITIONS[u.defId]?.role === 'worker'
      );

      // 1. Check enemy target
      const clickedEnemyUnit = w.units.find(
        (u) =>
          u.owner === 'enemy' &&
          !u.hiddenInMine &&
          Math.hypot(u.x - worldPt.x, u.y - worldPt.y) < 24
      );
      const clickedEnemyBuilding = !clickedEnemyUnit
        ? w.buildings.find(
            (b) =>
              b.owner === 'enemy' &&
              Math.hypot(b.x - worldPt.x, b.y - worldPt.y) < 42
          )
        : undefined;
      const enemyTarget = clickedEnemyUnit ?? clickedEnemyBuilding;
      if (enemyTarget) {
        for (const u of selectedUnits) {
          u.order = { type: 'ATTACK', targetId: enemyTarget.id };
        }
        necroticAudio.playOrderAttack();
        return;
      }

      // 2. Check incomplete player building (resume construction)
      const incompleteBld = w.buildings.find(
        (b) =>
          b.owner === 'player' &&
          !b.completed &&
          Math.hypot(b.x - worldPt.x, b.y - worldPt.y) < 42
      );
      if (incompleteBld && workers.length > 0) {
        for (const wk of workers) {
          wk.order = { type: 'BUILD', buildingId: incompleteBld.id };
        }
        necroticAudio.playClick();
        return;
      }

      // 3. Check Gold Mine
      const clickedMine = w.mines.find(
        (m) => m.gold > 0 && Math.hypot(m.x - worldPt.x, m.y - worldPt.y) < 38
      );
      if (clickedMine && workers.length > 0) {
        for (const wk of workers) {
          wk.order = {
            type: 'MINE',
            mineId: clickedMine.id,
            phase: 'TO_MINE',
            timer: 0,
          };
        }
        necroticAudio.playClick();
        return;
      }

      // 4. Check Tree
      const clickedTree = w.trees.find(
        (t) => t.lumber > 0 && Math.hypot(t.x - worldPt.x, t.y - worldPt.y) < 28
      );
      if (clickedTree && workers.length > 0) {
        for (const wk of workers) {
          wk.order = {
            type: 'CHOP',
            treeId: clickedTree.id,
            phase: 'TO_TREE',
            timer: 0,
          };
        }
        necroticAudio.playClick();
        return;
      }

      // 4b. Check dropped ground item for hero inventory pickup
      const clickedDrop = (w.droppedItems ?? []).find(
        (d) => Math.hypot(d.x - worldPt.x, d.y - worldPt.y) < 24
      );
      if (clickedDrop) {
        const carrier = selectedUnits.find(
          (u) => (UNIT_DEFINITIONS[u.defId]?.inventorySlots ?? 0) > 0
        );
        if (carrier) {
          carrier.order = { type: 'PICKUP_ITEM', droppedId: clickedDrop.id };
          necroticAudio.playOrderMove();
          return;
        }
      }

      // 5. Otherwise Move formation
      w.moveMarker = { x: worldPt.x, y: worldPt.y, ttl: 0.45 };
      issueFormationMoveOrders(selectedUnits, worldPt.x, worldPt.y, 'MOVE');
      if (settings.sound.movementSoundsEnabled) {
        necroticAudio.playOrderMove();
      }
    }
  };

  const handleCanvasMouseMove = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    const worldPt = clientToWorld(e.clientX, e.clientY);
    setMouseWorld(worldPt);
    if (dragBoxRef.current.active) {
      dragBoxRef.current.cx = worldPt.x;
      dragBoxRef.current.cy = worldPt.y;
    }
  };

  const handleCanvasMouseUp = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || !dragBoxRef.current.active) return;
    const box = dragBoxRef.current;
    dragBoxRef.current = { active: false, sx: 0, sy: 0, cx: 0, cy: 0 };

    const w = worldRef.current;
    const dx = Math.abs(box.cx - box.sx);
    const dy = Math.abs(box.cy - box.sy);

    setBuildMenuOpen(false);

    if (dx > 10 || dy > 10) {
      const minX = Math.min(box.sx, box.cx);
      const maxX = Math.max(box.sx, box.cx);
      const minY = Math.min(box.sy, box.cy);
      const maxY = Math.max(box.sy, box.cy);
      const hits = w.units.filter(
        (u) =>
          u.owner === 'player' &&
          !u.hiddenInMine &&
          u.x >= minX &&
          u.x <= maxX &&
          u.y >= minY &&
          u.y <= maxY
      );
      if (hits.length > 0) {
        let nextIds: string[];
        if (e.shiftKey && !e.ctrlKey) {
          // Shift + Box: add new units (up to 24) and remove ones already in the group
          const nextSet = new Set(
            selectedIds.filter((id) => w.units.some((u) => u.id === id && u.owner === 'player'))
          );
          for (const h of hits) {
            if (nextSet.has(h.id)) {
              nextSet.delete(h.id);
            } else if (nextSet.size < MAX_GROUP_SIZE) {
              nextSet.add(h.id);
            }
          }
          nextIds = Array.from(nextSet).slice(0, MAX_GROUP_SIZE);
        } else {
          nextIds = hits.slice(0, MAX_GROUP_SIZE).map((h) => h.id);
        }
        setSelectedIds(nextIds);
        setActiveUnitId((prev) => (prev && nextIds.includes(prev) ? prev : nextIds[0] ?? null));
        setSelectedMineId(null);
        if (nextIds.length > 0) {
          const firstUnit = w.units.find((u) => u.id === nextIds[0]);
          const firstDef = firstUnit ? UNIT_DEFINITIONS[firstUnit.defId] : null;
          if (firstDef && settings.sound.unitSoundsEnabled) {
            showVoiceSubtitle(firstDef.name, firstDef.voiceLine);
          }
        }
      }
      return;
    }

    // Single click / Double click selection
    const pt = { x: box.cx, y: box.cy };
    const hitUnit = w.units.find(
      (u) => !u.hiddenInMine && Math.hypot(u.x - pt.x, u.y - pt.y) < 22
    );
    if (hitUnit) {
      const nowMs = Date.now();
      const prevClick = lastUnitClickRef.current;
      const isDoubleClick =
        !e.shiftKey &&
        hitUnit.owner === 'player' &&
        prevClick !== null &&
        nowMs - prevClick.time < 380 &&
        (prevClick.id === hitUnit.id || prevClick.defId === hitUnit.defId);

      if (isDoubleClick) {
        // Double-click: select ALL player units of the same type up to MAX_GROUP_SIZE (24)
        lastUnitClickRef.current = null;
        const matchingIds = [
          hitUnit.id,
          ...w.units
            .filter(
              (u) =>
                u.id !== hitUnit.id &&
                u.owner === 'player' &&
                !u.hiddenInMine &&
                u.hp > 0 &&
                u.defId === hitUnit.defId
            )
            .map((u) => u.id),
        ].slice(0, MAX_GROUP_SIZE);
        setSelectedIds(matchingIds);
        setActiveUnitId(hitUnit.id);
      } else if (e.shiftKey && !e.ctrlKey && hitUnit.owner === 'player') {
        lastUnitClickRef.current = null;
        // Shift + Click: toggle unit in/out of group (up to 24)
        const playerGroup = selectedIds.filter((id) =>
          w.units.some((u) => u.id === id && u.owner === 'player')
        );
        let nextIds: string[];
        if (playerGroup.includes(hitUnit.id)) {
          nextIds = playerGroup.filter((id) => id !== hitUnit.id);
        } else {
          nextIds = [...playerGroup, hitUnit.id].slice(0, MAX_GROUP_SIZE);
        }
        setSelectedIds(nextIds);
        setActiveUnitId((prev) => (prev && nextIds.includes(prev) ? prev : nextIds[0] ?? null));
      } else {
        lastUnitClickRef.current =
          hitUnit.owner === 'player'
            ? { id: hitUnit.id, defId: hitUnit.defId, time: nowMs }
            : null;
        // Normal Click or Ctrl + Click: pass control exclusively to clicked unit (leaves group)
        setSelectedIds([hitUnit.id]);
        setActiveUnitId(hitUnit.id);
      }
      setSelectedMineId(null);
      const def = UNIT_DEFINITIONS[hitUnit.defId];
      if (hitUnit.owner === 'player' && def && settings.sound.unitSoundsEnabled) {
        necroticAudio.playUnitSelect();
        showVoiceSubtitle(def.heroDisplayName ?? def.name, def.voiceLine);
      }
      return;
    }

    lastUnitClickRef.current = null;

    const hitBld = w.buildings.find(
      (b) => Math.hypot(b.x - pt.x, b.y - pt.y) < 42
    );
    if (hitBld) {
      if (e.shiftKey && !e.ctrlKey && hitBld.owner === 'player') {
        const currentBldIds = selectedIds.filter((id) =>
          w.buildings.some((b) => b.id === id && b.owner === 'player')
        );
        const nextIds = currentBldIds.includes(hitBld.id)
          ? currentBldIds.filter((id) => id !== hitBld.id)
          : [...currentBldIds, hitBld.id].slice(0, MAX_GROUP_SIZE);
        setSelectedIds(nextIds.length > 0 ? nextIds : [hitBld.id]);
      } else {
        setSelectedIds([hitBld.id]);
      }
      setActiveUnitId(null);
      setSelectedMineId(null);
      necroticAudio.playClick();
      return;
    }

    const hitMine = w.mines.find(
      (m) => Math.hypot(m.x - pt.x, m.y - pt.y) < 36
    );
    if (hitMine) {
      setSelectedIds([]);
      setActiveUnitId(null);
      setSelectedMineId(hitMine.id);
      necroticAudio.playClick();
    }
  };

  const handleMinimapClick = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    const mini = minimapCanvasRef.current;
    const main = canvasRef.current;
    if (!mini || !main) return;
    const rect = mini.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const wx = rx * WORLD_W;
    const wy = ry * WORLD_H;

    if (targetingMode === 'PING' || e.altKey) {
      spawnMapPing(wx, wy);
      return;
    }

    const targetX = wx - main.width / 2;
    const targetY = wy - main.height / 2;
    cameraRef.current.x = Math.max(0, Math.min(WORLD_W - main.width, targetX));
    cameraRef.current.y = Math.max(0, Math.min(WORLD_H - main.height, targetY));
  };

  const handleTrainUnit = (unitDefId: string) => {
    if (!primaryBuilding || primaryBuilding.owner !== 'player' || !primaryBuilding.completed) {
      return;
    }
    const uDef = UNIT_DEFINITIONS[unitDefId];
    const w = worldRef.current;
    if (!uDef) return;

    // Limit 1 hero of that type per match
    if (uDef.role === 'hero') {
      const alreadyHasHero =
        w.units.some((u) => u.owner === 'player' && u.defId === uDef.id) ||
        w.buildings.some(
          (b) =>
            b.owner === 'player' &&
            b.queue.some((q) => q.unitDefId === uDef.id)
        );
      if (alreadyHasHero) {
        w.floatingTexts.push({
          id: `ft-${Date.now()}`,
          x: primaryBuilding.x,
          y: primaryBuilding.y - 34,
          text: `${uDef.name} ya ha sido invocado`,
          color: '#fbbf24',
          ttl: 1.4,
        });
        return;
      }
    }

    const sup = computeSupply(w);
    if (sup.used + uDef.supplyCost > sup.cap) {
      w.floatingTexts.push({
        id: `ft-${Date.now()}`,
        x: primaryBuilding.x,
        y: primaryBuilding.y - 34,
        text: 'Construye más manutención',
        color: '#f87171',
        ttl: 1.4,
      });
      return;
    }

    if (w.gold < uDef.costGold || w.lumber < uDef.costLumber) {
      w.floatingTexts.push({
        id: `ft-${Date.now()}`,
        x: primaryBuilding.x,
        y: primaryBuilding.y - 34,
        text: 'Oro o madera insuficiente',
        color: '#f87171',
        ttl: 1.4,
      });
      return;
    }

    w.gold -= uDef.costGold;
    w.lumber -= uDef.costLumber;
    primaryBuilding.queue.push({
      unitDefId: uDef.id,
      remainingSec: uDef.trainTimeSec,
      totalSec: uDef.trainTimeSec,
    });
    necroticAudio.playClick();
  };

  const handleRestartMatch = () => {
    worldRef.current = createInitialWorld(playerRace, enemyRace, slots);
    syncGlobalCorpseRegistrySnapshot(worldRef.current.corpses ?? []);
    setSelectedIds(['u-pw-1']);
    setActiveUnitId('u-pw-1');
    setSelectedMineId(null);
    setSquads({});
    setTargetingMode('NONE');
    setBuildMenuOpen(false);
    setPauseMenuOpen(false);
    setScoreboardState(null);
    setActiveBagMenu(null);
    setLogModalOpen(false);
    setHeroModalOpen(false);
    setInvulnerableCheat(false);
    setFastBuildCheat(false);
    setHudSnapshot((prev) => ({ ...prev, matchOutcome: null }));
    cameraRef.current = { x: 30, y: 390 };
  };

  const openScoreboardFor = (
    nextAction: 'EXIT' | 'RESTART',
    explicitOutcome?: 'VICTORY' | 'DEFEAT'
  ) => {
    const resolvedOutcome = explicitOutcome ?? hudSnapshot.matchOutcome ?? 'DEFEAT';
    setPauseMenuOpen(false);
    setLogModalOpen(false);
    setHeroModalOpen(false);
    setChatOpen(false);
    setActiveBagMenu(null);
    setScoreboardState({ outcome: resolvedOutcome, nextAction });
  };

  const handleSaveGame = (saveName: string) => {
    const profileKey = normalizeSaveProfileKey(activeProfileId);
    const snapshot: SavedSkirmish = {
      id: `save-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: saveName.trim(),
      profileId: profileKey,
      savedAt: new Date().toISOString(),
      map: structuredClone(map),
      slots: structuredClone(slots),
      camera: { ...cameraRef.current },
      world: structuredClone(worldRef.current),
      heroEquipped: structuredClone(heroEquipped),
      heroBackpack: structuredClone(heroBackpack),
      squads: structuredClone(squads),
      formationEnabled,
      cheats: {
        invulnerable: invulnerableCheat,
        fastBuild: fastBuildCheat,
      },
      messageLog: [...messageLog],
    };
    const nextList = upsertSavedSkirmish(snapshot);
    setSavedSkirmishes(nextList);
    pushMessageLog(`Partida guardada: "${snapshot.name}".`);
    setSubtitleBanner(`Partida guardada: "${snapshot.name}".`);
  };

  const handleDeleteSave = (saveId: string) => {
    const nextList = deleteSavedSkirmish(saveId, activeProfileId);
    setSavedSkirmishes(nextList);
  };

  const handleLoadSaveInMatch = (save: SavedSkirmish) => {
    worldRef.current = structuredClone(save.world);
    syncGlobalCorpseRegistrySnapshot(worldRef.current.corpses ?? []);
    cameraRef.current = { ...save.camera };
    const firstUnit = worldRef.current.units.find((u) => u.owner === 'player');
    setSelectedIds(firstUnit ? [firstUnit.id] : []);
    setActiveUnitId(firstUnit?.id ?? null);
    setSelectedMineId(null);
    setSquads(structuredClone(save.squads ?? {}));
    setHeroEquipped(structuredClone(save.heroEquipped ?? {}));
    setHeroBackpack(structuredClone(save.heroBackpack ?? []));
    setFormationEnabled(save.formationEnabled ?? true);
    setInvulnerableCheat(Boolean(save.cheats?.invulnerable && !isMultiplayer));
    setFastBuildCheat(Boolean(save.cheats?.fastBuild && !isMultiplayer));
    setMessageLog(save.messageLog?.length ? [...save.messageLog] : [`Partida "${save.name}" cargada.`]);
    setTargetingMode('NONE');
    setBuildMenuOpen(false);
    setPauseMenuOpen(false);
    setLogModalOpen(false);
    setHeroModalOpen(false);
    setSubtitleBanner(`Partida "${save.name}" cargada.`);
  };

  // Determine Command Card actions for current selection (or active unit inside group)
  const primaryUnitDef = primaryUnit
    ? UNIT_DEFINITIONS[primaryUnit.defId]
    : primaryNonPlayerUnit
    ? UNIT_DEFINITIONS[primaryNonPlayerUnit.defId]
    : null;
  const primaryBuildingDef = primaryBuilding
    ? BUILDING_DEFINITIONS[primaryBuilding.defId]
    : null;

  const hasMovableUnitSelected = Boolean(primaryUnit);
  const isWorkerSelected =
    primaryUnit?.owner === 'player' && primaryUnitDef?.role === 'worker';
  const workersInGroup = selectedPlayerUnits.filter(
    (u) => UNIT_DEFINITIONS[u.defId]?.role === 'worker'
  );
  const isAutoRepairActive =
    workersInGroup.length > 0 && workersInGroup.every((u) => Boolean(u.autoRepair));

  const raceBuildings: BuildingDefinition[] = [
    BUILDING_DEFINITIONS[playerCatalog.baseBuildingId],
    BUILDING_DEFINITIONS[playerCatalog.supplyBuildingId],
    BUILDING_DEFINITIONS[playerCatalog.altarBuildingId],
    BUILDING_DEFINITIONS[playerCatalog.barracksBuildingId],
  ];

  const dayNight = getDayNightClock(hudSnapshot.timeSec);
  const supplyBuildingName =
    BUILDING_DEFINITIONS[playerCatalog.supplyBuildingId]?.name ?? 'Suministros';

  // Build 16-button (4x4) Warcraft III Command Card array
  const commandSlots: (CommandSlotAction | null)[] = Array.from(
    { length: 16 },
    () => null
  );

  if (targetingMode !== 'NONE') {
    commandSlots[15] = {
      key: 'cancel-target',
      hotkey: 'ESC',
      labelNode: (
        <span>
          Cancelar (<span className="text-amber-300 font-bold">ESC</span>)
        </span>
      ),
      icon: (
        <AssetGraphic
          candidates={getActionIconCandidates('cancelar')}
          alt="Cancelar"
          className="w-4 h-4 object-contain"
          fallback={<XCircle className="w-4 h-4 text-rose-400" />}
        />
      ),
      tooltip: {
        title: (
          <span>
            Cancelar (<span className="text-amber-300">ESC</span>)
          </span>
        ),
        body: 'Abandona la orden actual no emitida y te permite seleccionar una orden diferente.',
      },
      onClick: () => {
        necroticAudio.playClick();
        setHudTooltip(null);
        setTargetingMode('NONE');
      },
    };
  } else if (isWorkerSelected && buildMenuOpen) {
    raceBuildings.forEach((bDef, idx) => {
      commandSlots[idx] = {
        key: bDef.id,
        hotkey: bDef.hotkey,
        labelNode: <span>{bDef.name}</span>,
        cost: `${bDef.costGold}o ${bDef.costLumber}m`,
        icon: (
          <AssetGraphic
            candidates={getBuildingPortraitCandidates(bDef)}
            alt={bDef.name}
            className="w-5 h-5 object-contain"
            fallback={<Building2 className="w-4 h-4 text-[#5eff9d]" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              Construir {bDef.name} (
              <span className="text-amber-300">{bDef.hotkey}</span>)
            </span>
          ),
          subtitle: `Coste: ${bDef.costGold} Oro · ${bDef.costLumber} Madera`,
          body: bDef.description,
        },
        onClick: () => {
          necroticAudio.playClick();
          setHudTooltip(null);
          setPlacingBuildingDefId(bDef.id);
          setSubtitleBanner(
            `Haz clic izquierdo en el terreno para construir ${bDef.name}.`
          );
        },
      };
    });
    commandSlots[15] = {
      key: 'build-back',
      hotkey: 'ESC',
      labelNode: (
        <span>
          Volver (<span className="text-amber-300 font-bold">ESC</span>)
        </span>
      ),
      icon: (
        <AssetGraphic
          candidates={getActionIconCandidates('volver')}
          alt="Volver"
          className="w-4 h-4 object-contain"
          fallback={<Ban className="w-4 h-4 text-emerald-100/75" />}
        />
      ),
      tooltip: {
        title: (
          <span>
            Volver (<span className="text-amber-300">ESC</span>)
          </span>
        ),
        body: 'Cierra el menú de construcción y regresa a las órdenes del obrero.',
      },
      onClick: () => {
        necroticAudio.playClick();
        setHudTooltip(null);
        setBuildMenuOpen(false);
      },
    };
  } else {
    if (hasMovableUnitSelected) {
      // Slot 0: Mover (V)
      commandSlots[0] = {
        key: 'cmd-move',
        hotkey: 'V',
        labelNode: (
          <span>
            Mo<span className="text-amber-300 font-bold">v</span>er
          </span>
        ),
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('mover')}
            alt="Mover"
            className="w-5 h-5 object-contain"
            fallback={<ArrowUpRight className="w-4 h-4 text-rose-400" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              Mo<span className="text-amber-300">v</span>er
            </span>
          ),
          body: 'Ordena a tus unidades que se desplacen a la zona de destino sin prestar atención a las unidades y ataques enemigos. Dar una orden de movimiento a una unidad seleccionada hará que tu unidad siga al objetivo utilizando órdenes de movimiento.',
        },
        onClick: () => {
          necroticAudio.playClick();
          setHudTooltip(null);
          setTargetingMode('MOVE');
        },
      };

      // Slot 1: Detener (D) — Image 1
      commandSlots[1] = {
        key: 'cmd-stop',
        hotkey: 'D',
        labelNode: (
          <span>
            <span className="text-amber-300 font-bold">D</span>etener
          </span>
        ),
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('detener')}
            alt="Detener"
            className="w-5 h-5 object-contain"
            fallback={<Shield className="w-4 h-4 text-emerald-300" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              <span className="text-amber-300">D</span>etener
            </span>
          ),
          body: 'Ordena a tus unidades que se detengan independientemente de la orden que les hubieras dado antes. Las unidades que hayan recibido la orden de detenerse atacarán a las unidades enemigas y se moverán para entablar combate con los enemigos cercanos.',
        },
        onClick: () => {
          setHudTooltip(null);
          issueStopOrder();
        },
      };

      // Slot 2: Mantener posición (M) — Image 2
      commandSlots[2] = {
        key: 'cmd-hold',
        hotkey: 'M',
        labelNode: (
          <span>
            <span className="text-amber-300 font-bold">M</span>antener
          </span>
        ),
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('mantener')}
            alt="Mantener posición"
            className="w-5 h-5 object-contain"
            fallback={<ShieldAlert className="w-4 h-4 text-amber-300" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              <span className="text-amber-300">M</span>antener posición
            </span>
          ),
          body: 'Ordena a tus unidades que se detengan y ataquen a todas las unidades que tengan a su alcance. Cuando se encuentren en Mantener posición, tus unidades no perseguirán a las unidades enemigas que huyan ni se moverán para combatir atacantes que estén fuera de su alcance.',
        },
        onClick: () => {
          setHudTooltip(null);
          issueHoldOrder();
        },
      };

      // Slot 3: Atacar (A) — Image 3
      commandSlots[3] = {
        key: 'cmd-attack',
        hotkey: 'A',
        labelNode: (
          <span>
            <span className="text-amber-300 font-bold">A</span>tacar
          </span>
        ),
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('atacar')}
            alt="Atacar"
            className="w-5 h-5 object-contain"
            fallback={<Swords className="w-4 h-4 text-sky-300" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              <span className="text-amber-300">A</span>tacar
            </span>
          ),
          body: 'Ordena a tus unidades moverse hacia el punto elegido y atacar a cualquier enemigo que encuentren en el camino, o atacar directamente al objetivo seleccionado.',
        },
        onClick: () => {
          necroticAudio.playClick();
          setHudTooltip(null);
          setTargetingMode('ATTACK');
        },
      };

      // Slot 4: Patrullar (P) — Image 4
      commandSlots[4] = {
        key: 'cmd-patrol',
        hotkey: 'P',
        labelNode: (
          <span>
            <span className="text-amber-300 font-bold">P</span>atrullar
          </span>
        ),
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('patrullar')}
            alt="Patrullar"
            className="w-5 h-5 object-contain"
            fallback={<RefreshCw className="w-4 h-4 text-rose-400" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              <span className="text-amber-300">P</span>atrullar
            </span>
          ),
          body: 'Ordena a tus unidades que se muevan continuamente desde su posición actual hasta el objetivo hasta que se les dé otra orden. Las unidades que estén de patrulla se moverán para entablar combate con las unidades que estén en su radio de acción. Dar una orden de patrulla a una unidad seleccionada, hará que tu unidad imite el comportamiento de la unidad seleccionada.',
        },
        onClick: () => {
          necroticAudio.playClick();
          setHudTooltip(null);
          setTargetingMode('PATROL');
        },
      };
    }

    if (isWorkerSelected) {
      // Slot 5: Reparar (R) with left-click target + right-click autocast spin — Image 5
      commandSlots[5] = {
        key: 'cmd-repair',
        hotkey: 'R',
        labelNode: (
          <span>
            <span className="text-amber-300 font-bold">R</span>eparar
          </span>
        ),
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('reparar')}
            alt="Reparar"
            className="w-5 h-5 object-contain"
            fallback={<Wrench className="w-4 h-4 text-amber-200" />}
          />
        ),
        autocastActive: isAutoRepairActive,
        tooltip: {
          title: (
            <span>
              <span className="text-amber-300">R</span>eparar
            </span>
          ),
          body: (
            <div className="space-y-1.5">
              <p>Repara unidades y estructuras mecánicas pero consume recursos.</p>
              <p className="text-sky-300">
                Haz clic con el botón derecho del ratón para activar la conjuración automática.
              </p>
            </div>
          ),
        },
        onClick: () => {
          necroticAudio.playClick();
          setHudTooltip(null);
          setTargetingMode('REPAIR');
        },
        onRightClick: () => {
          const nextState = !isAutoRepairActive;
          for (const wk of workersInGroup) {
            wk.autoRepair = nextState;
          }
          necroticAudio.playClick();
          setHudSnapshot((prev) => ({ ...prev, repairRenderTick: prev.repairRenderTick + 1 }));
        },
      };

      // Slot 7: Recoger (E) opens GATHER targeting mode — Image 6
      commandSlots[7] = {
        key: 'cmd-gather',
        hotkey: 'E',
        labelNode: (
          <span>
            R<span className="text-amber-300 font-bold">e</span>coger
          </span>
        ),
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('recoger')}
            alt="Recoger"
            className="w-5 h-5 object-contain"
            fallback={<Pickaxe className="w-4 h-4 text-amber-300" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              R<span className="text-amber-300">e</span>coger
            </span>
          ),
          body: 'Extrae oro de las Minas de oro o tala madera de los árboles del mapa.',
        },
        onClick: () => {
          necroticAudio.playClick();
          setHudTooltip(null);
          setTargetingMode('GATHER');
        },
      };

      // Slot 8: Construir (B)
      commandSlots[8] = {
        key: 'cmd-build',
        hotkey: 'B',
        labelNode: (
          <span>
            Construir (<span className="text-amber-300 font-bold">B</span>)
          </span>
        ),
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('construir')}
            alt="Construir"
            className="w-5 h-5 object-contain"
            fallback={<Hammer className="w-4 h-4 text-emerald-300" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              Construir estructura (<span className="text-amber-300">B</span>)
            </span>
          ),
          body: 'Abre la lista de construcciones disponibles para tu raza y permite levantar nuevos edificios en el terreno.',
        },
        onClick: () => {
          necroticAudio.playClick();
          setHudTooltip(null);
          setBuildMenuOpen(true);
        },
      };
    }

    if (primaryBuilding?.owner === 'player' && primaryBuilding.completed) {
      primaryBuildingDef?.trainsUnitIds.forEach((uid, idx) => {
        const uDef = UNIT_DEFINITIONS[uid];
        if (!uDef || idx > 11) return;
        commandSlots[idx] = {
          key: uid,
          hotkey: uDef.hotkey,
          labelNode: <span>{uDef.name}</span>,
          cost: `${uDef.costGold}o ${uDef.costLumber}m`,
          icon: (
            <AssetGraphic
              candidates={getUnitPortraitCandidates(uDef)}
              alt={uDef.name}
              className="w-5 h-5 object-contain"
              fallback={
                uDef.role === 'hero' ? (
                  uDef.raceKey === 'UNDEAD' ? (
                    <Skull className="w-4 h-4 text-[#5eff9d]" />
                  ) : (
                    <Crown className="w-4 h-4 text-sky-300" />
                  )
                ) : (
                  <Swords className="w-4 h-4 text-emerald-300" />
                )
              }
            />
          ),
          tooltip: {
            title: (
              <span>
                Entrenar {uDef.name} (
                <span className="text-amber-300">{uDef.hotkey}</span>)
              </span>
            ),
            subtitle: `Coste: ${uDef.costGold} Oro · ${uDef.costLumber} Madera · ${uDef.supplyCost} Comida`,
            body: uDef.description,
          },
          onClick: () => handleTrainUnit(uid),
        };
      });

      if ((primaryBuildingDef?.trainsUnitIds.length ?? 0) > 0) {
        commandSlots[5] = {
          key: 'cmd-rally',
          hotkey: 'P',
          labelNode: (
            <span>
              <span className="text-amber-300 font-bold">P</span>unto reunión
            </span>
          ),
          icon: (
            <AssetGraphic
              candidates={getActionIconCandidates('punto_reunion')}
              alt="Establecer punto de reunión"
              className="w-5 h-5 object-contain"
              fallback={<Flag className="w-4 h-4 text-purple-300" />}
            />
          ),
          tooltip: {
            title: (
              <span>
                Establecer <span className="text-amber-300">p</span>unto de
                reunión
              </span>
            ),
            body: 'Ordena a las unidades que salgan inmediatamente del edificio para moverse en posición de ataque hasta el objetivo. Puedes establecer el punto de reunión en minas de oro o en árboles para iniciar una recolección automática. También puedes establecerlo en una unidad para que nuevas unidades vayan hacia él cuando se hayan terminado de crear.',
          },
          onClick: () => {
            necroticAudio.playClick();
            setHudTooltip(null);
            setTargetingMode('RALLY');
          },
        };
      }
    }

    if (primaryUnit?.owner === 'player' && (primaryUnit.defId === 'mago_peste' || primaryUnit.defId === 'rey_caido')) {
      const cdLeft = Math.ceil(primaryUnit.raiseDeadCooldown ?? 0);
      commandSlots[8] = {
        key: 'ability-raise-dead',
        hotkey: 'L',
        labelNode: (
          <span>
            <span className="text-amber-300 font-bold">L</span>evantar
          </span>
        ),
        cost: cdLeft > 0 ? `${cdLeft}s` : '60m',
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('levantar')}
            alt="Levantar"
            className="w-5 h-5 object-contain"
            fallback={<Skull className="w-4 h-4 text-[#5eff9d]" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              <span className="text-amber-300">L</span>evantar muertos
            </span>
          ),
          subtitle: 'Coste: 60 Maná · Reutilización: 8s · Radio: 380',
          body: 'Consulta la lista global persistente de cadáveres del terreno y alza hasta 2 guerreros esqueléticos en las coordenadas exactas donde cayeron esas unidades.',
        },
        onClick: () => {
          setHudTooltip(null);
          castRaiseDeadForUnit(primaryUnit);
        },
      };
    }

    if (primaryUnit?.owner === 'player' && primaryUnit.defId === 'paladin') {
      const cdLeft = Math.ceil(primaryUnit.resurrectionCooldown ?? 0);
      commandSlots[8] = {
        key: 'ability-resurrection',
        hotkey: 'R',
        labelNode: (
          <span>
            <span className="text-amber-300 font-bold">R</span>esurrección
          </span>
        ),
        cost: cdLeft > 0 ? `${cdLeft}s` : '100m',
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('resurreccion')}
            alt="Resurrección"
            className="w-5 h-5 object-contain"
            fallback={<Sparkles className="w-4 h-4 text-amber-300" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              <span className="text-amber-300">R</span>esurrección
            </span>
          ),
          subtitle: 'Coste: 100 Maná · Reutilización: 14s · Radio: 400',
          body: 'Accede al registro global de cadáveres para devolver a la vida hasta 4 unidades aliadas caídas exactamente con su tipo original y salud completa en sus coordenadas.',
        },
        onClick: () => {
          setHudTooltip(null);
          castResurrectionForUnit(primaryUnit);
        },
      };
    }

    if (selectedHeroUnit && primaryUnit?.id === selectedHeroUnit.id) {
      commandSlots[11] = {
        key: 'hero-equip',
        hotkey: 'C',
        labelNode: (
          <span>
            Equipo (<span className="text-amber-300 font-bold">C</span>)
          </span>
        ),
        icon: (
          <AssetGraphic
            candidates={getActionIconCandidates('equipo')}
            alt="Equipo"
            className="w-5 h-5 object-contain"
            fallback={<Package className="w-4 h-4 text-amber-300" />}
          />
        ),
        tooltip: {
          title: (
            <span>
              Inventario de Héroe (<span className="text-amber-300">C</span>)
            </span>
          ),
          body: 'Abre la hoja de personaje de 13 ranuras para equipar armaduras, anillos y abalorios que potencian la Fuerza del héroe.',
        },
        onClick: () => {
          necroticAudio.playClick();
          setHeroModalOpen(true);
        },
      };
    }
  }

  return (
    <div className="fixed inset-0 z-30 bg-[#040706] flex flex-col select-none overflow-hidden">
      {/* TOP BAR matching Warcraft III references */}
      <header className="relative z-20 h-10 px-3 bg-gradient-to-b from-[#1a221e] via-[#0e1411] to-[#080b09] border-b border-[#3a4b42] flex items-center justify-between gap-3">
        {/* Top-left tabs with highlighted hotkeys & tooltips */}
        <div className="flex items-center gap-1.5">
          <TopTabButton
            onClick={() => {
              necroticAudio.playClick();
              const txt = `${map.name}: Recolecta oro en las 4 esquinas, erige tu altar, invoca a tu héroe y destruye la base enemiga.`;
              setSubtitleBanner(txt);
              pushMessageLog(txt);
            }}
            onHover={(show) =>
              setHudTooltip(
                show
                  ? {
                      title: 'Cuadro de Misiones',
                      body: 'Muestra los objetivos actuales del mapa y las condiciones de victoria.',
                    }
                  : null
              )
            }
          >
            Misiones
          </TopTabButton>

          <TopTabButton
            active={pauseMenuOpen}
            onClick={() => {
              necroticAudio.playClick();
              setLogModalOpen(false);
              setPauseMenuOpen((p) => !p);
            }}
            onHover={(show) =>
              setHudTooltip(
                show
                  ? {
                      title: (
                        <span>
                          Cuadro de diálogo del menú principal (
                          <span className="text-amber-300">F10</span>)
                        </span>
                      ),
                      body: 'Este cuadro de diálogo proporciona acceso a muchas opciones de juego como la configuración del vídeo, la jugabilidad y el sonido. También te permite terminar la misión actual o salir del juego.',
                    }
                  : null
              )
            }
          >
            Menú (<span className="text-amber-300 font-bold">F10</span>)
          </TopTabButton>

          <TopTabButton
            onClick={() => {
              necroticAudio.playClick();
              const txt = `${playerCatalog.raceName} (${playerCatalog.factionName}) vs ${RACE_CATALOG[enemyRace].raceName} (${RACE_CATALOG[enemyRace].factionName})`;
              setSubtitleBanner(txt);
              pushMessageLog(`Alianzas: ${txt}`);
            }}
            onHover={(show) =>
              setHudTooltip(
                show
                  ? {
                      title: 'Aliados y facciones',
                      body: 'Muestra las razas, facciones y alianzas activas dentro de la partida.',
                    }
                  : null
              )
            }
          >
            Aliados
          </TopTabButton>

          <TopTabButton
            active={logModalOpen}
            onClick={() => {
              necroticAudio.playClick();
              setPauseMenuOpen(false);
              setLogModalOpen((p) => !p);
            }}
            onHover={(show) =>
              setHudTooltip(
                show
                  ? {
                      title: (
                        <span>
                          Cuadro de Registro de mensajes (
                          <span className="text-amber-300">F12</span>)
                        </span>
                      ),
                      body: 'Este cuadro de mensajes te permite ver cualquier misión o mensaje oculto que hayas visualizado anteriormente.',
                    }
                  : null
              )
            }
          >
            Registro (<span className="text-amber-300 font-bold">F12</span>)
          </TopTabButton>
        </div>

        {/* Center Day/Night Clock Orb (Image 3) */}
        <div
          onPointerEnter={() =>
            setHudTooltip({
              title: (
                <span>
                  Hora del día ({' '}
                  <span className="text-amber-300">{dayNight.clockText}</span> )
                </span>
              ),
              body: (
                <div className="space-y-1">
                  <p>Es la hora actual del día.</p>
                  <p>
                    La hora del día puede afectar a la visibilidad de las unidades y
                    al uso de algunas habilidades.
                  </p>
                </div>
              ),
            })
          }
          onPointerLeave={() => setHudTooltip(null)}
          className="hidden md:flex items-center gap-2 px-3 py-1 bg-[#070b09] border border-[#3a4b42] hover:border-amber-400/70 rounded-full cursor-pointer transition-colors"
        >
          <div className="relative w-5 h-5 rounded-full overflow-hidden border border-amber-300/60 bg-[#0b131e] flex items-center justify-center shadow-[0_0_10px_rgba(94,255,157,0.35)]">
            <AssetGraphic
              candidates={getResourceIconCandidates(dayNight.isDay ? 'dia' : 'noche')}
              alt={dayNight.isDay ? 'Día' : 'Noche'}
              className="w-full h-full object-contain"
              fallback={
                dayNight.isDay ? (
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-sky-200" />
                )
              }
            />
          </div>
          <span className="font-mono text-[11px] tabular-nums text-emerald-100/90">
            {dayNight.isDay ? 'Día' : 'Noche'} ·{' '}
            <span className="text-amber-300 font-bold">{dayNight.clockText}</span>
          </span>
        </div>

        {/* Top-right resources: Oro, Madera, Comida */}
        <div className="flex items-center gap-3.5 sm:gap-4 text-xs font-mono tabular-nums">
          <div
            onPointerEnter={() =>
              setHudTooltip({
                title: <span className="text-amber-300">Oro</span>,
                body: 'El oro se extrae de las minas de oro usando tus obreros. Es indispensable para entrenar tropas, levantar edificios e invocar héroes.',
              })
            }
            onPointerLeave={() => setHudTooltip(null)}
            className="flex items-center gap-1.5 text-amber-300 font-bold px-1.5 py-0.5 border border-transparent hover:border-amber-400/50 transition-colors"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              <AssetGraphic
                candidates={getResourceIconCandidates('oro')}
                alt="Oro"
                className="w-full h-full object-contain"
                fallback={<Coins className="w-4 h-4 text-amber-400" />}
              />
            </span>
            <span>{hudSnapshot.gold}</span>
          </div>

          <div
            onPointerEnter={() =>
              setHudTooltip({
                title: <span className="text-emerald-300">Madera</span>,
                body: 'La madera se consigue ordenando a tus obreros talar los árboles del mapa. Se requiere para estructuras avanzadas y unidades de élite.',
              })
            }
            onPointerLeave={() => setHudTooltip(null)}
            className="flex items-center gap-1.5 text-emerald-300 font-bold px-1.5 py-0.5 border border-transparent hover:border-emerald-400/50 transition-colors"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              <AssetGraphic
                candidates={getResourceIconCandidates('madera')}
                alt="Madera"
                className="w-full h-full object-contain"
                fallback={<Trees className="w-4 h-4 text-emerald-400" />}
              />
            </span>
            <span>{hudSnapshot.lumber}</span>
          </div>

          <div
            onPointerEnter={() =>
              setHudTooltip({
                title: <span className="text-amber-200">Comida</span>,
                subtitle: `En uso: ${hudSnapshot.supplyUsed} / Límite: ${hudSnapshot.supplyCap}`,
                body: `Indica la comida utilizada por tus unidades actuales frente al máximo permitido. Construye ${supplyBuildingName} para ampliar el límite de ejército.`,
              })
            }
            onPointerLeave={() => setHudTooltip(null)}
            className="flex items-center gap-1.5 text-white font-bold px-1.5 py-0.5 border border-transparent hover:border-amber-300/50 transition-colors"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              <AssetGraphic
                candidates={getResourceIconCandidates('comida')}
                alt="Comida"
                className="w-full h-full object-contain"
                fallback={<Users className="w-4 h-4 text-amber-200/85" />}
              />
            </span>
            <span>
              {hudSnapshot.supplyUsed}/{hudSnapshot.supplyCap}
            </span>
          </div>
        </div>
      </header>

      {/* PLAYABLE CANVAS AREA */}
      <div className="relative flex-1 min-h-0">
        <canvas
          ref={canvasRef}
          data-battlefield-canvas="true"
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          onContextMenu={(e) => e.preventDefault()}
          className="w-full h-full block cursor-crosshair"
        />

        {/* Subtitle / Tactical Notice Toast */}
        {subtitleBanner && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#070b09]/92 border border-emerald-400/60 text-xs text-emerald-50 shadow-[0_12px_28px_rgba(0,0,0,0.9)] max-w-xl text-center">
            {subtitleBanner}
          </div>
        )}

        {/* In-game Chat Feed above Left Squads Column (clear above F1, Image 7) */}
        {chatMessages.length > 0 && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute bottom-[354px] left-3 z-20 max-w-md space-y-1"
          >
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className="text-sm font-medium leading-snug drop-shadow-[0_2px_3px_rgba(0,0,0,0.98)]"
              >
                {msg.channel === 'SYSTEM' ? (
                  <span className="text-amber-300 font-semibold">{msg.text}</span>
                ) : (
                  <>
                    <span className="text-stone-100">
                      {msg.channel === 'ALLIES' ? '[Aliados] ' : '[Todos] '}
                    </span>
                    <span
                      className="font-semibold"
                      style={{ color: msg.senderColor ?? '#ef4444' }}
                    >
                      {msg.sender}:
                    </span>{' '}
                    <span className="text-white">{msg.text}</span>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        {/* In-game Chat Input Bar above bottom-center HUD (Image 8) */}
        {chatOpen && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 w-[min(92vw,520px)] bg-[#060908]/95 border-2 border-[#7b7553] shadow-[0_10px_30px_rgba(0,0,0,0.96),inset_0_1px_0_rgba(255,235,160,0.18)] px-3 py-1.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setChatChannel((prev) => (prev === 'ALL' ? 'ALLIES' : 'ALL'))
              }
              title="Cambiar canal (Tab)"
              className="text-xs font-mono text-stone-300 hover:text-white border border-[#4a4f46] px-1.5 py-0.5 bg-[#0c110e] cursor-pointer shrink-0"
            >
              {chatChannel === 'ALLIES' ? '[Aliados]' : '[Todos]'}
            </button>
            <label
              htmlFor="ingame-chat-input"
              className="text-sm font-semibold text-[#eab308] shrink-0"
            >
              Mensaje:
            </label>
            <input
              id="ingame-chat-input"
              ref={chatInputRef}
              type="text"
              maxLength={140}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSubmitChat();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  setChatOpen(false);
                  setChatInput('');
                } else if (e.key === 'Tab') {
                  e.preventDefault();
                  e.stopPropagation();
                  setChatChannel((prev) => (prev === 'ALL' ? 'ALLIES' : 'ALL'));
                }
              }}
              className="flex-1 min-w-0 bg-transparent text-sm text-white focus:outline-none"
            />
          </div>
        )}

        {/* Left Squads Column (F1-F6) + Idle Workers (F8) above minimap (Image 8 & 9) */}
        <div className="absolute bottom-3 left-3 z-20 flex flex-col gap-1.5">
          <div className="flex flex-col gap-1">
            {[1, 2, 3, 4, 5, 6].map((slotIdx) => {
              const stored = squads[slotIdx] ?? [];
              const w = worldRef.current;
              const aliveEntities = stored.filter(
                (id) =>
                  w.units.some((u) => u.id === id && u.hp > 0) ||
                  w.buildings.some((b) => b.id === id && b.hp > 0)
              );
              const count = aliveEntities.length;
              const firstUnit = count > 0 ? w.units.find((u) => u.id === aliveEntities[0]) : undefined;
              const firstDef = firstUnit ? UNIT_DEFINITIONS[firstUnit.defId] : undefined;
              const isSelected =
                count > 0 &&
                aliveEntities.length === selectedIds.length &&
                aliveEntities.every((id) => selectedIds.includes(id));

              return (
                <button
                  key={`squad-${slotIdx}`}
                  type="button"
                  onClick={() => {
                    if (count > 0) {
                      handleRecallSquad(slotIdx);
                    } else if (selectedIds.length > 0) {
                      handleAssignSquad(slotIdx);
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (selectedIds.length > 0) handleAssignSquad(slotIdx);
                  }}
                  onPointerEnter={() =>
                    setHudTooltip({
                      title: (
                        <span>
                          Escuadra {slotIdx} (
                          <span className="text-amber-300">F{slotIdx}</span>)
                        </span>
                      ),
                      body:
                        count > 0
                          ? `Contiene ${count} ${count === 1 ? 'unidad' : 'unidades'}. Pulsa F${slotIdx} o haz clic para seleccionarla. Usa Shift+F${slotIdx} para reasignar.`
                          : `Ranura de escuadra vacía. Selecciona unidades o estructuras y pulsa Shift+F${slotIdx} para asignarlas.`,
                    })
                  }
                  onPointerLeave={() => setHudTooltip(null)}
                  className={`relative w-11 h-10 bg-gradient-to-b from-[#1a241f] to-[#080d0b] border-2 flex items-center justify-center shadow-[0_6px_16px_rgba(0,0,0,0.88)] cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#5eff9d] shadow-[0_0_12px_rgba(94,255,157,0.45)]'
                      : count > 0
                      ? 'border-amber-400/80 hover:border-emerald-300 opacity-100'
                      : 'border-[#2f3d36] opacity-55 hover:opacity-90'
                  }`}
                >
                  <span className="absolute top-0 left-1 font-mono text-[8px] font-bold text-amber-300 leading-tight drop-shadow">
                    F{slotIdx}
                  </span>
                  {count > 0 ? (
                    firstDef ? (
                      <AssetGraphic
                        candidates={getUnitPortraitCandidates(firstDef)}
                        alt={firstDef.name}
                        className="w-7 h-7 object-contain"
                        fallback={
                          firstDef.role === 'hero' ? (
                            firstDef.raceKey === 'UNDEAD' ? (
                              <Skull className="w-5 h-5 text-[#5eff9d]" />
                            ) : (
                              <Crown className="w-5 h-5 text-sky-300" />
                            )
                          ) : firstDef.role === 'worker' ? (
                            <Hammer className="w-4 h-4 text-amber-300" />
                          ) : (
                            <Swords className="w-4 h-4 text-emerald-300" />
                          )
                        }
                      />
                    ) : (
                      <Building2 className="w-4 h-4 text-[#5eff9d]" />
                    )
                  ) : (
                    <span className="font-mono text-[9px] text-emerald-100/30">
                      —
                    </span>
                  )}
                  {count > 0 && (
                    <span className="absolute bottom-0 right-1 font-mono text-[10px] font-extrabold tabular-nums text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleSelectIdleWorker}
            onPointerEnter={() =>
              setHudTooltip({
                title: (
                  <span>
                    Trabajadores ociosos (
                    <span className="text-amber-300">F8</span>)
                  </span>
                ),
                body: 'Uno o más trabajadores no se están ganando su manutención.',
              })
            }
            onPointerLeave={() => setHudTooltip(null)}
            className={`relative w-11 h-11 bg-gradient-to-b from-[#1c2620] to-[#0a100d] border-2 flex items-center justify-center shadow-[0_8px_22px_rgba(0,0,0,0.9)] cursor-pointer transition-all overflow-hidden ${
              hudSnapshot.idleWorkerIds.length > 0
                ? 'border-amber-400/85 hover:border-emerald-300 opacity-100'
                : 'border-[#32423a] opacity-45 hover:opacity-80'
            }`}
          >
            <AssetGraphic
              candidates={getActionIconCandidates('trabajadores_ociosos')}
              alt="Trabajadores ociosos"
              className="w-7 h-7 object-contain"
              fallback={<Pickaxe className="w-5 h-5 text-amber-300" />}
            />
            <span className="absolute top-0.5 left-1 font-mono text-[8px] font-bold text-amber-300 drop-shadow">
              F8
            </span>
            <span className="absolute bottom-0 right-1 font-mono text-[10px] font-extrabold tabular-nums text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
              {hudSnapshot.idleWorkerIds.length}
            </span>
          </button>
        </div>

        {/* "Seleccionar objetivo" prompt for all targeting modes */}
        {targetingMode !== 'NONE' && (
          <div className="pointer-events-none absolute bottom-3 left-20 sm:left-48 z-20 px-2.5 py-1 bg-[#050807]/85 border border-amber-400/45 text-xs sm:text-sm font-semibold text-amber-300 shadow-[0_4px_12px_rgba(0,0,0,0.9)]">
            Seleccionar objetivo
          </div>
        )}

        {/* Warcraft III-style Bottom-Right HUD Tooltip Box */}
        {hudTooltip && (
          <div className="pointer-events-none absolute bottom-2 right-3 z-30 w-80 sm:w-[348px] bg-[#060908]/95 border border-amber-400/80 shadow-[0_14px_34px_rgba(0,0,0,0.95)] p-2.5 text-left">
            <div className="text-xs font-bold text-white leading-snug">
              {hudTooltip.title}
            </div>
            {hudTooltip.subtitle && (
              <div className="text-[11px] text-neutral-400 mt-0.5">
                {hudTooltip.subtitle}
              </div>
            )}
            <div className="mt-1.5 text-[11px] text-neutral-200 leading-relaxed">
              {hudTooltip.body}
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM WARCRAFT III-INSPIRED HUD BAR (4x4 = 16 buttons on right) */}
      <footer className="relative z-20 h-52 sm:h-56 px-3 py-2 bg-gradient-to-b from-[#17201c] via-[#0c120f] to-[#060908] border-t-2 border-[#3f5247] grid grid-cols-[204px_1fr_280px] sm:grid-cols-[234px_1fr_320px] gap-3">
        {/* Bottom-Left: Interactive Minimap + Ping & Formation Utility Rail (Images 4, 5 & 6) */}
        <div className="bg-[#050807] border-2 border-[#3a4b42] p-1 flex items-stretch gap-1">
          <canvas
            ref={minimapCanvasRef}
            data-minimap-canvas="true"
            width={184}
            height={178}
            onClick={handleMinimapClick}
            onContextMenu={(e) => {
              if (targetingMode === 'PING') {
                e.preventDefault();
                necroticAudio.playClick();
                setTargetingMode('NONE');
              }
            }}
            className="flex-1 min-w-0 h-full cursor-pointer"
          />

          <div className="w-7 shrink-0 flex flex-col justify-between gap-1 bg-[#080d0b] border border-[#28352e] p-0.5">
            {/* Minimap Ping Button (Alt-N, Image 4) */}
            <button
              type="button"
              onClick={() => {
                necroticAudio.playClick();
                setTargetingMode((prev) => (prev === 'PING' ? 'NONE' : 'PING'));
              }}
              onPointerEnter={() =>
                setHudTooltip({
                  title: (
                    <span>
                      Señal del minimapa (
                      <span className="text-amber-300">Alt-N</span>)
                    </span>
                  ),
                  body: (
                    <div className="space-y-1.5">
                      <p>
                        Esta opción te permite enviar una señal al minimapa de
                        todos tus aliados.
                      </p>
                      <p>
                        Al seleccionar una ubicación en el minimapa o en la
                        partida, aparecerá una señal en esa ubicación en los
                        minimapas de tus aliados.
                      </p>
                      <p>
                        Para realizar esta acción, pulsa la tecla Alt a la vez que
                        haces clic con el botón izquierdo del ratón en el minimapa
                        o en la partida.
                      </p>
                    </div>
                  ),
                })
              }
              onPointerLeave={() => setHudTooltip(null)}
              aria-label="Señal del minimapa (Alt-N)"
              className={`h-7 w-full border flex items-center justify-center cursor-pointer transition-colors ${
                targetingMode === 'PING'
                  ? 'bg-red-950/60 border-red-400 text-red-300 shadow-[0_0_8px_rgba(248,113,113,0.45)]'
                  : 'bg-[#121a16] border-[#394b41] text-amber-300 hover:border-amber-300'
              }`}
            >
              <Crosshair className="w-4 h-4" />
            </button>

            {/* Formation Movement Toggle Button (Alt-F, Image 6) */}
            <button
              type="button"
              onClick={() => {
                necroticAudio.playClick();
                setFormationEnabled((prev) => {
                  const next = !prev;
                  setSubtitleBanner(
                    next
                      ? 'Movimiento de formación activado.'
                      : 'Movimiento de formación desactivado.'
                  );
                  return next;
                });
              }}
              onPointerEnter={() =>
                setHudTooltip({
                  title: (
                    <span>
                      {formationEnabled
                        ? 'Desactivar movimiento de formación'
                        : 'Activar movimiento de formación'}{' '}
                      (<span className="text-amber-300">Alt-F</span>)
                    </span>
                  ),
                  body: (
                    <div className="space-y-1.5">
                      <p>
                        Al activar el movimiento de formación las unidades se
                        moverán a la velocidad de la unidad más lenta y
                        mantendrán la formación. La infantería cuerpo a cuerpo se
                        colocará al frente mientras que las unidades a distancia
                        permanecerán en la retaguardia.
                      </p>
                      <p>
                        Esta opción afecta tanto al movimiento estándar como al
                        movimiento de ataque.
                      </p>
                    </div>
                  ),
                })
              }
              onPointerLeave={() => setHudTooltip(null)}
              aria-label="Movimiento de formación (Alt-F)"
              className={`h-7 w-full border flex items-center justify-center cursor-pointer transition-colors ${
                formationEnabled
                  ? 'bg-[#18221b] border-amber-400/75 hover:border-amber-300'
                  : 'bg-[#0e1310] border-[#313e37] hover:border-emerald-400/60'
              }`}
            >
              <HudFormationIcon active={formationEnabled} />
            </button>
          </div>
        </div>

        {/* Bottom-Center: Portrait & Unit/Building Details or Multi-Unit Group Grid (up to 24) */}
        <div className="bg-[#080d0b]/95 border border-[#32423a] p-2.5 flex items-stretch gap-3 min-w-0">
          {/* Portrait Frame (Click centers camera, hold tracks moving unit) */}
          <div
            role="button"
            tabIndex={0}
            title="Clic para centrar cámara · Mantén pulsado para seguir a la unidad"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              const target =
                primaryUnit ??
                primaryNonPlayerUnit ??
                primaryBuilding ??
                selectedMine;
              if (target) {
                necroticAudio.playClick();
                followingPortraitRef.current = true;
                centerCameraOn(target.x, target.y);
              }
            }}
            onPointerUp={() => {
              followingPortraitRef.current = false;
            }}
            onPointerLeave={() => {
              followingPortraitRef.current = false;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                const target =
                  primaryUnit ??
                  primaryNonPlayerUnit ??
                  primaryBuilding ??
                  selectedMine;
                if (target) {
                  e.preventDefault();
                  centerCameraOn(target.x, target.y);
                }
              }
            }}
            className="w-24 sm:w-28 shrink-0 bg-gradient-to-b from-[#142019] to-[#070b09] border border-[#3d5247] hover:border-amber-300/75 cursor-pointer flex flex-col items-center justify-between p-2 transition-colors select-none"
          >
            <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
              {primaryUnitDef ? (
                <AssetGraphic
                  candidates={getUnitPortraitCandidates(primaryUnitDef)}
                  alt={primaryUnitDef.heroDisplayName ?? primaryUnitDef.name}
                  className="w-full h-full object-cover"
                  fallback={
                    primaryUnitDef.role === 'hero' ? (
                      primaryUnitDef.raceKey === 'UNDEAD' ? (
                        <Skull className="w-10 h-10 text-[#5eff9d]" />
                      ) : (
                        <Crown className="w-10 h-10 text-sky-300" />
                      )
                    ) : primaryUnitDef.role === 'worker' ? (
                      <Hammer className="w-9 h-9 text-amber-300" />
                    ) : primaryUnitDef.role === 'critter' ? (
                      <span className="text-2xl font-display font-bold text-stone-300">R</span>
                    ) : (
                      <Swords className="w-9 h-9 text-emerald-300" />
                    )
                  }
                />
              ) : primaryBuildingDef ? (
                <AssetGraphic
                  candidates={getBuildingPortraitCandidates(primaryBuildingDef)}
                  alt={primaryBuildingDef.name}
                  className="w-full h-full object-cover"
                  fallback={<Building2 className="w-9 h-9 text-[#5eff9d]" />}
                />
              ) : selectedMine ? (
                <AssetGraphic
                  candidates={getMinePortraitCandidates()}
                  alt={selectedMine.label}
                  className="w-full h-full object-cover"
                  fallback={<Coins className="w-9 h-9 text-amber-400" />}
                />
              ) : (
                <Shield className="w-8 h-8 text-emerald-100/30" />
              )}
            </div>
            {(primaryUnit || primaryNonPlayerUnit || primaryBuilding) && (
              <div className="w-full text-center font-mono text-[11px] tabular-nums pt-1 border-t border-emerald-500/20 leading-tight">
                <div className="text-[#5eff9d]">
                  {Math.round(
                    (primaryUnit ?? primaryNonPlayerUnit ?? primaryBuilding)!.hp
                  )}{' '}
                  /{' '}
                  {(primaryUnit ?? primaryNonPlayerUnit ?? primaryBuilding)!.maxHp}
                </div>
                {primaryUnitDef && (primaryUnitDef.manaMax ?? 0) > 0 && (() => {
                  const selUnit = primaryUnit ?? primaryNonPlayerUnit;
                  const maxMana = selUnit?.maxMana ?? primaryUnitDef.manaMax ?? 0;
                  const curMana = Math.round(selUnit?.mana ?? maxMana);
                  return (
                    <div className="text-[10px] text-sky-300">
                      {curMana} / {maxMana}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Center Stats OR Multi-Unit Interactive Portraits (up to 24, Image 8) */}
          <div className="flex-1 min-w-0 flex flex-col justify-between">
            {selectedPlayerUnits.length > 1 ? (
              <div className="h-full flex flex-col justify-between gap-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-display font-bold text-white truncate">
                    Grupo ({selectedPlayerUnits.length}/{MAX_GROUP_SIZE}) ·{' '}
                    <span className="text-amber-300">{primaryUnitDef?.name}</span>
                  </span>
                  <span className="text-[10px] text-emerald-100/60 shrink-0 hidden md:inline">
                    Clic: acciones · Doble clic / Ctrl: solo · Shift: quitar
                  </span>
                </div>
                <div className="flex-1 grid grid-cols-8 sm:grid-cols-12 grid-rows-2 gap-1 content-start overflow-y-auto necrotic-scroll pr-0.5">
                  {selectedPlayerUnits.slice(0, MAX_GROUP_SIZE).map((unit) => {
                    const uDef = UNIT_DEFINITIONS[unit.defId];
                    const isFocused = primaryUnit?.id === unit.id;
                    const hpRatio = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          necroticAudio.playClick();
                          if (e.shiftKey) {
                            const next = selectedIds.filter((id) => id !== unit.id);
                            setSelectedIds(next);
                            setActiveUnitId((prev) =>
                              prev && next.includes(prev) ? prev : next[0] ?? null
                            );
                          } else if (e.ctrlKey) {
                            setSelectedIds([unit.id]);
                            setActiveUnitId(unit.id);
                          } else {
                            setActiveUnitId(unit.id);
                            setBuildMenuOpen(false);
                          }
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          necroticAudio.playClick();
                          setSelectedIds([unit.id]);
                          setActiveUnitId(unit.id);
                          setBuildMenuOpen(false);
                        }}
                        onPointerEnter={() =>
                          uDef &&
                          setHudTooltip({
                            title: <span className="text-amber-300">{uDef.name}</span>,
                            subtitle: `Salud: ${Math.round(unit.hp)} / ${unit.maxHp}`,
                            body: uDef.description,
                          })
                        }
                        onPointerLeave={() => setHudTooltip(null)}
                        className={`relative h-12 bg-gradient-to-b from-[#17231d] to-[#070b09] border flex flex-col items-center justify-between p-1 cursor-pointer transition-colors ${
                          isFocused
                            ? 'border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                            : 'border-[#33443b] hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                          {uDef ? (
                            <AssetGraphic
                              candidates={getUnitPortraitCandidates(uDef)}
                              alt={uDef.name}
                              className="w-full h-full object-contain"
                              fallback={
                                uDef.role === 'hero' ? (
                                  uDef.raceKey === 'UNDEAD' ? (
                                    <Skull className="w-5 h-5 text-[#5eff9d]" />
                                  ) : (
                                    <Crown className="w-5 h-5 text-sky-300" />
                                  )
                                ) : uDef.role === 'worker' ? (
                                  <Hammer className="w-4 h-4 text-amber-300" />
                                ) : (
                                  <Swords className="w-4 h-4 text-emerald-300" />
                                )
                              }
                            />
                          ) : (
                            <Swords className="w-4 h-4 text-emerald-300" />
                          )}
                        </div>
                        <div className="w-full h-1.5 bg-black/80 border border-black overflow-hidden">
                          <div
                            className={`h-full ${
                              hpRatio > 0.35 ? 'bg-emerald-400' : 'bg-amber-400'
                            }`}
                            style={{ width: `${Math.round(hpRatio * 100)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : primaryUnitDef && (primaryUnit || primaryNonPlayerUnit) ? (
              (() => {
                const entity = (primaryUnit ?? primaryNonPlayerUnit)!;
                const heroLevel = entity.level ?? 1;
                const heroXp = entity.xp ?? 0;
                const nextXp = getHeroXpForNextLevel(heroLevel);
                const xpRatio =
                  heroLevel >= HERO_MAX_LEVEL ? 1 : Math.min(1, heroXp / nextXp);
                const heroStats =
                  primaryUnitDef.role === 'hero' && entity.owner === 'player'
                    ? computeHeroStats(primaryUnitDef, heroEquipped, heroLevel, {
                        strength: entity.bonusStr,
                        agility: entity.bonusAgi,
                        intellect: entity.bonusInt,
                      })
                    : null;
                const dmgMin = heroStats ? heroStats.damageMin : primaryUnitDef.damageMin;
                const dmgMax = heroStats ? heroStats.damageMax : primaryUnitDef.damageMax;
                const armor = heroStats ? heroStats.armor : primaryUnitDef.armor;
                const reductionPct = getDamageReductionPercent(armor);
                const primaryStat =
                  primaryUnitDef.heroBaseStats?.primaryStat ?? 'Fuerza';
                const showInventory =
                  primaryUnitDef.inventorySlots > 0 && entity.owner === 'player';
                // 6-slot Bag (`heroBackpack`) distinct from the 13-slot Character Equipment UI
                const inventoryItems: (EquipmentItem | null)[] = Array.from(
                  { length: primaryUnitDef.inventorySlots },
                  (_, idx) => heroBackpack[idx] ?? null
                );

                return (
                  <div className="h-full flex items-stretch gap-3 min-w-0">
                    {/* Center Info & Stats */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm sm:text-base font-bold text-white truncate">
                            {primaryUnitDef.heroDisplayName ?? primaryUnitDef.name}
                          </h3>
                          <span className="text-[10px] text-amber-300/90 shrink-0 hidden md:inline">
                            {primaryUnitDef.raceTag} · {primaryUnitDef.unitTypeTag}
                          </span>
                        </div>

                        {primaryUnitDef.role === 'hero' ? (
                          <div
                            onPointerEnter={() =>
                              setHudTooltip({
                                title: (
                                  <span className="text-[#4ade80]">
                                    Nivel {heroLevel} ·{' '}
                                    {primaryUnitDef.heroTitle ??
                                      primaryUnitDef.name}
                                  </span>
                                ),
                                body:
                                  heroLevel >= HERO_MAX_LEVEL
                                    ? 'Este héroe ha alcanzado el nivel máximo (10).'
                                    : `Experiencia: ${heroXp} / ${nextXp} (elimina enemigos para obtener experiencia).`,
                              })
                            }
                            onPointerLeave={() => setHudTooltip(null)}
                            className="relative h-5 w-full bg-[#040907] border border-[#3d5c48] overflow-hidden mt-0.5 flex items-center justify-center"
                          >
                            <div
                              className="absolute inset-y-0 left-0 transition-[width] duration-300 overflow-hidden"
                              style={{
                                width: `${Math.max(4, Math.round(xpRatio * 100))}%`,
                                background:
                                  'linear-gradient(90deg, #064e3b 0%, #059669 50%, #34d399 100%)',
                              }}
                            >
                              <div
                                className="absolute inset-0 animate-necrotic-liquid opacity-65"
                                style={{
                                  backgroundImage:
                                    'linear-gradient(105deg, transparent 20%, rgba(167,243,208,0.45) 50%, transparent 80%)',
                                }}
                              />
                            </div>
                            <span className="relative z-10 text-[11px] font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)] truncate px-2">
                              Nivel {heroLevel}{' '}
                              {primaryUnitDef.heroTitle ?? primaryUnitDef.name}
                            </span>
                          </div>
                        ) : (
                          <div className="text-[11px] text-amber-300/90">
                            Raza: {primaryUnitDef.raceTag} · Tipo:{' '}
                            {primaryUnitDef.unitTypeTag}
                          </div>
                        )}
                      </div>

                      {/* Stats Row: Damage + Armor + Hero Attributes (Images 1, 2, 3, 8) */}
                      <div className="flex items-center justify-between gap-2 my-1">
                        <div className="flex flex-col gap-1 text-xs">
                          {/* Damage with Tooltip (Image 2) */}
                          <div
                            onPointerEnter={() =>
                              setHudTooltip({
                                title: (
                                  <span>
                                    Daño:{' '}
                                    <span className="text-amber-300 tabular-nums">
                                      {dmgMin} - {dmgMax}
                                    </span>
                                  </span>
                                ),
                                body: (
                                  <div className="space-y-1">
                                    <div className="text-neutral-300 space-y-0.5">
                                      <div>
                                        Tipo:{' '}
                                        <span className="text-amber-300">
                                          {primaryUnitDef.attackType}
                                        </span>
                                      </div>
                                      <div>Rango: {primaryUnitDef.rangeType}</div>
                                      <div>
                                        Velocidad: {primaryUnitDef.attackSpeedLabel}
                                      </div>
                                    </div>
                                    <p className="pt-1 border-t border-amber-400/20 text-neutral-100">
                                      {getAttackTypeDescription(
                                        primaryUnitDef.attackType
                                      )}
                                    </p>
                                  </div>
                                ),
                              })
                            }
                            onPointerLeave={() => setHudTooltip(null)}
                            className="flex items-center gap-2 cursor-help px-1 py-0.5 border border-transparent hover:border-amber-400/50 transition-colors"
                          >
                            <HudAttackIcon />
                            <div className="leading-tight">
                              <div className="text-[10px] text-amber-300/90">
                                Daño:
                              </div>
                              <div className="font-mono text-xs tabular-nums text-white font-semibold">
                                {dmgMin} - {dmgMax}
                              </div>
                            </div>
                          </div>

                          {/* Armor with Tooltip (Image 3) */}
                          <div
                            onPointerEnter={() =>
                              setHudTooltip({
                                title: (
                                  <span>
                                    Armadura:{' '}
                                    <span className="text-sky-300 tabular-nums">
                                      {armor}
                                    </span>
                                  </span>
                                ),
                                body: (
                                  <div className="space-y-1">
                                    <div className="text-neutral-300 space-y-0.5">
                                      <div>
                                        Tipo:{' '}
                                        <span className="text-amber-300">
                                          {primaryUnitDef.armorType}
                                        </span>
                                      </div>
                                      <div>Reducción de daño: {reductionPct}%</div>
                                      <div>
                                        Velocidad de movimiento:{' '}
                                        {primaryUnitDef.moveSpeedLabel}
                                      </div>
                                    </div>
                                    <p className="pt-1 border-t border-amber-400/20 text-neutral-100">
                                      {getArmorTypeDescription(
                                        primaryUnitDef.armorType
                                      )}
                                    </p>
                                  </div>
                                ),
                              })
                            }
                            onPointerLeave={() => setHudTooltip(null)}
                            className="flex items-center gap-2 cursor-help px-1 py-0.5 border border-transparent hover:border-sky-400/50 transition-colors"
                          >
                            <HudArmorIcon />
                            <div className="leading-tight">
                              <div className="text-[10px] text-amber-300/90">
                                Armadura:
                              </div>
                              <div className="font-mono text-xs tabular-nums text-white font-semibold">
                                {armor}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Hero Primary Attribute Icon + Stats (Image 1) */}
                        {heroStats && (
                          <div
                            onPointerEnter={() =>
                              setHudTooltip({
                                title: (
                                  <span className="text-white">
                                    Atributos del héroe:
                                  </span>
                                ),
                                body: (
                                  <div className="space-y-1 text-[11px] leading-snug">
                                    <div>
                                      <div className="text-white font-semibold">
                                        Fuerza:
                                      </div>
                                      {primaryStat === 'Fuerza' && (
                                        <div className="text-amber-300">
                                          - Atributo primario
                                        </div>
                                      )}
                                      <div className="text-neutral-200">
                                        Cada punto aumenta la salud en 25 y el
                                        daño primario si es atributo principal.
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-white font-semibold">
                                        Agilidad:
                                      </div>
                                      {primaryStat === 'Agilidad' && (
                                        <div className="text-amber-300">
                                          - Atributo primario
                                        </div>
                                      )}
                                      <div className="text-neutral-200">
                                        Cada 3 puntos aumentan en 1 la armadura y
                                        mejoran la velocidad de ataque.
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-white font-semibold">
                                        Inteligencia:
                                      </div>
                                      {primaryStat === 'Inteligencia' && (
                                        <div className="text-amber-300">
                                          - Atributo primario
                                        </div>
                                      )}
                                      <div className="text-neutral-200">
                                        Cada punto aumenta el maná en 15 y su
                                        regeneración arcana.
                                      </div>
                                    </div>
                                  </div>
                                ),
                              })
                            }
                            onPointerLeave={() => setHudTooltip(null)}
                            className="flex items-center gap-2 cursor-help px-1.5 py-1 border border-transparent hover:border-amber-400/50 transition-colors"
                          >
                            <HudAttributeIcon primaryStat={primaryStat} />
                            <div className="text-[11px] leading-tight space-y-0.5 tabular-nums">
                              <div>
                                <span
                                  className={
                                    primaryStat === 'Fuerza'
                                      ? 'text-amber-300 font-semibold'
                                      : 'text-emerald-100/75'
                                  }
                                >
                                  Fuerza:{' '}
                                </span>
                                <span className="font-mono text-white font-bold">
                                  {heroStats.strength}
                                </span>
                              </div>
                              <div>
                                <span
                                  className={
                                    primaryStat === 'Agilidad'
                                      ? 'text-amber-300 font-semibold'
                                      : 'text-emerald-100/75'
                                  }
                                >
                                  Agilidad:{' '}
                                </span>
                                <span className="font-mono text-white font-bold">
                                  {heroStats.agility}
                                </span>
                              </div>
                              <div>
                                <span
                                  className={
                                    primaryStat === 'Inteligencia'
                                      ? 'text-amber-300 font-semibold'
                                      : 'text-emerald-100/75'
                                  }
                                >
                                  Inteligencia:{' '}
                                </span>
                                <span className="font-mono text-white font-bold">
                                  {heroStats.intellect}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] text-emerald-100/65 line-clamp-1">
                        {primaryUnitDef.bonusRule
                          ? `Estado: ${primaryUnitDef.bonusRule.targetLabel}`
                          : primaryUnitDef.description}
                      </p>
                    </div>

                    {/* Right 6-Slot Hero Bag (`Inventario`) distinct from 13-slot Equipment */}
                    {showInventory && (
                      <div className="relative w-24 shrink-0 border-l border-[#32423a] pl-2.5 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-1 pb-1">
                          <span className="text-[11px] font-display font-semibold text-amber-300 leading-none">
                            Inventario
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              necroticAudio.playClick();
                              setActiveBagMenu(null);
                              setHeroModalOpen(true);
                            }}
                            title="Abrir hoja de equipo (C)"
                            className="text-[9px] px-1 py-0.5 border border-emerald-500/40 bg-[#0d1612] text-[#5eff9d] hover:text-white cursor-pointer"
                          >
                            C
                          </button>
                        </div>
                        <div className="flex-1 grid grid-cols-2 grid-rows-3 gap-1">
                          {inventoryItems.map((item, idx) => {
                            const isMenuOpen = activeBagMenu?.index === idx;
                            const isConsumable = item?.category === 'consumable';
                            return (
                              <div key={item ? `${item.id}-${idx}` : `empty-inv-${idx}`} className="relative">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    necroticAudio.playClick();
                                    if (!item) {
                                      setActiveBagMenu(null);
                                      return;
                                    }
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    setHudTooltip(null);
                                    setActiveBagMenu((prev) =>
                                      prev?.index === idx
                                        ? null
                                        : {
                                            index: idx,
                                            left: Math.max(
                                              12,
                                              Math.min(
                                                window.innerWidth - 168,
                                                rect.right - 148
                                              )
                                            ),
                                            top: rect.top,
                                          }
                                    );
                                  }}
                                  onPointerEnter={() => {
                                    if (activeBagMenu) return;
                                    setHudTooltip(
                                      item
                                        ? {
                                            title: (
                                              <span className="text-amber-300">
                                                {item.name}
                                              </span>
                                            ),
                                            subtitle: `${item.rarity} · ${
                                              isConsumable ? 'Consumible' : 'Equipable'
                                            } · Clic izq. para opciones`,
                                            body: isConsumable && item.consumableEffect
                                              ? `${item.lore} (${item.consumableEffect.summaryLabel})`
                                              : `${item.lore} (+${item.damageBonus} Daño, +${item.strengthBonus} Fuerza, +${item.agilityBonus} Agilidad, +${item.intellectBonus} Inteligencia, +${item.armorBonus} Armadura)`,
                                          }
                                        : {
                                            title: (
                                              <span className="text-neutral-300">
                                                Ranura de bolsa vacía
                                              </span>
                                            ),
                                            body: 'Espacio en la bolsa del héroe. Recoge reliquias del campo o pulsa C para abrir el Equipo equipado.',
                                          }
                                    );
                                  }}
                                  onPointerLeave={() => setHudTooltip(null)}
                                  className={`w-full h-full border flex items-center justify-center p-0.5 cursor-pointer transition-colors ${
                                    isMenuOpen
                                      ? 'bg-emerald-950 border-[#5eff9d] shadow-[0_0_10px_rgba(94,255,157,0.35)]'
                                      : item
                                      ? isConsumable
                                        ? 'bg-[#121e19] border-emerald-400/70 hover:border-[#5eff9d]'
                                        : 'bg-[#131d18] border-amber-400/65 hover:border-amber-300'
                                      : 'bg-[#050807] border-[#28362e] hover:border-emerald-400/50'
                                  }`}
                                >
                                  {item ? (
                                    <AssetGraphic
                                      candidates={getItemIconCandidates(item.id)}
                                      alt={item.name}
                                      className="w-full h-full object-contain"
                                      fallback={
                                        isConsumable ? (
                                          <Sparkles className="w-4 h-4 text-[#5eff9d]" />
                                        ) : (
                                          <Package className="w-4 h-4 text-amber-300" />
                                        )
                                      }
                                    />
                                  ) : (
                                    <Package className="w-3.5 h-3.5 text-stone-600/75" />
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : primaryBuildingDef && primaryBuilding ? (
              <>
                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-white truncate">
                    {primaryBuildingDef.name}
                  </h3>
                  <div className="text-[11px] text-amber-300/90">
                    Raza: {primaryBuildingDef.raceTag} · Estructura{' '}
                    {primaryBuilding.completed
                      ? '(Operativa)'
                      : `(Construyendo ${Math.round(
                          primaryBuilding.buildProgress * 100
                        )}%)`}
                  </div>
                </div>

                {!primaryBuilding.completed ? (
                  <div className="space-y-1">
                    <div className="h-2.5 w-full bg-[#050807] border border-emerald-500/40 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-[#5eff9d]"
                        style={{
                          width: `${Math.round(
                            primaryBuilding.buildProgress * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : primaryBuilding.queue.length > 0 ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-emerald-100/80">
                      <span>
                        Entrenando:{' '}
                        {UNIT_DEFINITIONS[primaryBuilding.queue[0].unitDefId]?.name}
                      </span>
                      <span className="font-mono tabular-nums text-[#5eff9d]">
                        {Math.ceil(primaryBuilding.queue[0].remainingSec)}s
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#050807] border border-emerald-500/40 overflow-hidden">
                      <div
                        className="h-full bg-amber-400"
                        style={{
                          width: `${Math.round(
                            (1 -
                              primaryBuilding.queue[0].remainingSec /
                                primaryBuilding.queue[0].totalSec) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-emerald-100/65 line-clamp-2">
                    {primaryBuildingDef.description}
                  </p>
                )}

                <div className="flex items-center gap-3 text-[11px] text-emerald-100/80 font-mono tabular-nums">
                  <div
                    onPointerEnter={() => {
                      const red = getDamageReductionPercent(
                        primaryBuildingDef.armor
                      );
                      setHudTooltip({
                        title: (
                          <span>
                            Armadura:{' '}
                            <span className="text-sky-300 tabular-nums">
                              {primaryBuildingDef.armor}
                            </span>
                          </span>
                        ),
                        body: (
                          <div className="space-y-1">
                            <div>
                              Tipo:{' '}
                              <span className="text-amber-300">
                                {primaryBuildingDef.armorType}
                              </span>
                            </div>
                            <div>Reducción de daño: {red}%</div>
                            <p className="pt-1 border-t border-amber-400/20">
                              {getArmorTypeDescription(
                                primaryBuildingDef.armorType
                              )}
                            </p>
                          </div>
                        ),
                      });
                    }}
                    onPointerLeave={() => setHudTooltip(null)}
                    className="flex items-center gap-1.5 cursor-help px-1 py-0.5 border border-transparent hover:border-sky-400/50"
                  >
                    <HudArmorIcon />
                    <span>Armadura: {primaryBuildingDef.armor}</span>
                  </div>
                  {primaryBuildingDef.supplyProvided > 0 && (
                    <span>Comida: +{primaryBuildingDef.supplyProvided}</span>
                  )}
                </div>
              </>
            ) : selectedMine ? (
              <>
                <div>
                  <h3 className="font-display text-base font-bold text-amber-300">
                    {selectedMine.label}
                  </h3>
                  <p className="text-xs text-emerald-100/70">
                    Mina de Oro · Fuente de riqueza estratégica
                  </p>
                </div>
                <div className="font-mono text-sm tabular-nums text-amber-200">
                  Oro restante: {selectedMine.gold.toLocaleString('es-ES')}
                </div>
                <p className="text-[11px] text-emerald-100/60">
                  Haz clic derecho sobre esta mina con tus obreros seleccionados
                  para extraer oro.
                </p>
              </>
            ) : (
              <div className="h-full flex items-center text-xs text-emerald-100/45">
                Selecciona una unidad, estructura o mina de oro para ver sus
                características.
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Right: 4x4 (16 Buttons) Warcraft III Command Card */}
        <div className="bg-[#080d0b]/95 border border-[#32423a] p-1.5 grid grid-cols-4 grid-rows-4 gap-1">
          {commandSlots.map((slot, slotIdx) =>
            slot ? (
              <CommandButton
                key={slot.key}
                hotkey={slot.hotkey}
                labelNode={slot.labelNode}
                cost={slot.cost}
                icon={slot.icon}
                autocastActive={slot.autocastActive}
                onClick={slot.onClick}
                onRightClick={slot.onRightClick}
                onHover={(show) => setHudTooltip(show ? slot.tooltip : null)}
              />
            ) : (
              <div
                key={`empty-slot-${slotIdx}`}
                aria-hidden="true"
                className="bg-[#040706]/85 border border-[#222d27]/75 shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]"
              />
            )
          )}
        </div>
      </footer>

      {/* Hero WoW Character Inventory Modal (C) */}
      <AnimatePresence>
        {heroModalOpen && selectedHeroUnit && (
          <HeroCharacterModal
            heroName={
              UNIT_DEFINITIONS[selectedHeroUnit.defId].heroDisplayName ??
              UNIT_DEFINITIONS[selectedHeroUnit.defId].name
            }
            heroDef={UNIT_DEFINITIONS[selectedHeroUnit.defId]}
            heroLevel={selectedHeroUnit.level ?? 1}
            permanentBonus={{
              strength: selectedHeroUnit.bonusStr ?? 0,
              agility: selectedHeroUnit.bonusAgi ?? 0,
              intellect: selectedHeroUnit.bonusInt ?? 0,
            }}
            currentHp={selectedHeroUnit.hp}
            equipped={heroEquipped}
            backpack={heroBackpack}
            onEquipItem={handleEquipItem}
            onUnequipSlot={handleUnequipSlot}
            onClose={() => setHeroModalOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Message Log Modal (F12) matching Image 2 */}
      {logModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-gradient-to-b from-[#131d18] via-[#0a100d] to-[#050807] border-2 border-[#3f5549] shadow-[0_24px_64px_rgba(0,0,0,0.96)] p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-500/20">
              <h2 className="font-display text-lg font-bold text-amber-300">
                Registro de mensajes (F12)
              </h2>
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                className="px-2 py-1 text-xs border border-[#3a4b42] text-emerald-100/80 hover:text-white cursor-pointer"
              >
                Cerrar (ESC)
              </button>
            </div>
            <ul className="max-h-60 overflow-y-auto necrotic-scroll space-y-2 text-xs text-emerald-100/85">
              {messageLog.map((msg, i) => (
                <li
                  key={i}
                  className="p-2 bg-[#070b09] border border-[#2a3830] leading-relaxed"
                >
                  {msg}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Unclipped Fixed Viewport Context Menu for Hero Bag Slot */}
      {activeBagMenu &&
        heroBackpack[activeBagMenu.index] &&
        (() => {
          const idx = activeBagMenu.index;
          const bagItem = heroBackpack[idx];
          const isConsumable = bagItem.category === 'consumable';
          return (
            <>
              <div
                aria-hidden="true"
                onClick={() => setActiveBagMenu(null)}
                className="fixed inset-0 z-40"
              />
              <div
                role="menu"
                aria-label={`Acciones de ${bagItem.name}`}
                style={{
                  left: `${activeBagMenu.left}px`,
                  bottom: `${Math.max(12, window.innerHeight - activeBagMenu.top + 6)}px`,
                }}
                className="fixed z-50 w-40 bg-[#070c0a]/98 border-2 border-[#6e6442] shadow-[0_18px_40px_rgba(0,0,0,0.98)] p-1.5 space-y-1"
              >
                <div className="px-1.5 py-0.5 text-[11px] font-semibold text-amber-300 truncate border-b border-emerald-500/25">
                  {bagItem.name}
                </div>
                {isConsumable ? (
                  <button
                    type="button"
                    onClick={() => handleUseBagItem(idx)}
                    className="w-full px-2 py-1.5 text-left text-xs font-medium text-[#5eff9d] hover:bg-emerald-950/90 hover:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Usar</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      necroticAudio.playSaveConfirm();
                      handleEquipItem(bagItem, undefined, idx);
                      setActiveBagMenu(null);
                    }}
                    className="w-full px-2 py-1.5 text-left text-xs font-medium text-amber-200 hover:bg-emerald-950/90 hover:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5 shrink-0" />
                    <span>Equipar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDropBagItem(idx)}
                  className="w-full px-2 py-1.5 text-left text-xs font-medium text-rose-300 hover:bg-rose-950/75 hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Tirar</span>
                </button>
              </div>
            </>
          );
        })()}

      {/* Post-Match 4-Tab Warcraft III Scoreboard (Shown on Victory/Defeat, Salir & Reiniciar) */}
      {scoreboardState && (
        <MatchScoreboardScreen
          outcome={scoreboardState.outcome}
          mapName={map.name}
          durationSec={hudSnapshot.timeSec}
          teams={(() => {
            const w = worldRef.current;
            const stats = w.stats ?? {
              player: createEmptyTeamStats(3, 1),
              enemy: createEmptyTeamStats(4, 1),
            };
            const pColor =
              PLAYER_COLORS.find((c) => c.id === slots[0]?.colorId)?.hex ??
              '#dc2626';
            const eColor =
              PLAYER_COLORS.find((c) => c.id === slots[1]?.colorId)?.hex ??
              '#2563eb';
            const pSupply = w.units
              .filter((u) => u.owner === 'player')
              .reduce(
                (acc, u) => acc + (UNIT_DEFINITIONS[u.defId]?.supplyCost ?? 1),
                0
              );
            const eSupply = w.units
              .filter((u) => u.owner === 'enemy')
              .reduce(
                (acc, u) => acc + (UNIT_DEFINITIONS[u.defId]?.supplyCost ?? 1),
                0
              );
            const pBlds = w.buildings.filter(
              (b) => b.owner === 'player' && b.completed
            ).length;
            const eBlds = w.buildings.filter(
              (b) => b.owner === 'enemy' && b.completed
            ).length;
            const pHeroLvls = w.units
              .filter(
                (u) =>
                  u.owner === 'player' &&
                  UNIT_DEFINITIONS[u.defId]?.role === 'hero'
              )
              .reduce((acc, u) => acc + (u.level ?? 1), 0);
            const eHeroLvls = w.units
              .filter(
                (u) =>
                  u.owner === 'enemy' &&
                  UNIT_DEFINITIONS[u.defId]?.role === 'hero'
              )
              .reduce((acc, u) => acc + (u.level ?? 1), 0);

            return [
              computeScoreboardTeamRow({
                id: 'player',
                rank: 1,
                name: slots[0]?.name ?? 'Comandante',
                raceKey: playerRace,
                colorHex: pColor,
                stats: stats.player,
                currentArmySupply: pSupply,
                completedBuildingsCount: pBlds,
                heroLevelSum: pHeroLvls,
              }),
              computeScoreboardTeamRow({
                id: 'enemy',
                rank: 2,
                name: slots[1]?.name ?? 'Ordenador (normal)',
                raceKey: enemyRace,
                colorHex: eColor,
                stats: stats.enemy,
                currentArmySupply: eSupply,
                completedBuildingsCount: eBlds,
                heroLevelSum: eHeroLvls,
              }),
            ];
          })()}
          onSaveReplay={() => {
            appendSavedReplay({
              id: `rep-${Date.now()}`,
              name: `${slots[0]?.name ?? 'Comandante'} en ${map.name}`,
              map: map.name,
              duration: formatSaveDuration(hudSnapshot.timeSec),
              version: 'v1.0',
              outcome: scoreboardState.outcome,
              savedAt: new Date().toISOString(),
            });
          }}
          onAccept={() => {
            if (scoreboardState.nextAction === 'RESTART') {
              handleRestartMatch();
            } else {
              const outcome = scoreboardState.outcome;
              setScoreboardState(null);
              onExitMatch(outcome);
            }
          }}
        />
      )}

      {/* Pause Menu (F10): Menú del juego, Guardar, Cargar, Opciones, Finalizar & Outcome */}
      {!scoreboardState && (pauseMenuOpen || hudSnapshot.matchOutcome) && (
        <InGameMenuModal
          matchOutcome={hudSnapshot.matchOutcome}
          mapName={map.name}
          raceLabel={`${playerCatalog.raceName} (${playerCatalog.factionName})`}
          saves={savedSkirmishes}
          settings={settings}
          onSettingsChange={onSettingsChange}
          onSaveGame={handleSaveGame}
          onDeleteSave={handleDeleteSave}
          onLoadSave={handleLoadSaveInMatch}
          onRestartMatch={() => openScoreboardFor('RESTART')}
          onExitMatch={() => openScoreboardFor('EXIT')}
          onExitProgram={onExitProgram}
          onShowScoreboard={() => openScoreboardFor('EXIT')}
          onResume={() => setPauseMenuOpen(false)}
        />
      )}
    </div>
  );
}

function TopTabButton({
  children,
  active = false,
  onClick,
  onHover,
}: {
  children: ReactNode;
  active?: boolean;
  onClick: () => void;
  onHover?: (hovered: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      className={`px-3 py-1 text-xs font-display font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
        active
          ? 'bg-emerald-950 border-emerald-400 text-[#5eff9d]'
          : 'bg-[#101613] border-[#324038] text-emerald-100/85 hover:text-white hover:border-amber-400/75'
      }`}
    >
      {children}
    </button>
  );
}

function CommandButton({
  hotkey,
  labelNode,
  cost,
  icon,
  autocastActive = false,
  onClick,
  onRightClick,
  onHover,
}: {
  hotkey: string;
  labelNode: ReactNode;
  cost?: string;
  icon: ReactNode;
  autocastActive?: boolean;
  onClick: () => void;
  onRightClick?: () => void;
  onHover?: (hovered: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onContextMenu={(e) => {
        if (!onRightClick) return;
        e.preventDefault();
        onRightClick();
      }}
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      className={`relative px-1 py-0.5 flex flex-col items-center justify-center bg-gradient-to-b from-[#17211c] to-[#0a100d] border text-center cursor-pointer transition-colors group overflow-hidden ${
        autocastActive
          ? 'border-amber-300 shadow-[0_0_10px_rgba(250,204,21,0.4)]'
          : 'border-[#3a4b42] hover:border-amber-400'
      }`}
    >
      {autocastActive && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 animate-autocast-spin opacity-85"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg 260deg, rgba(250,204,21,0.95) 310deg, #fef08a 360deg)',
          }}
        />
      )}
      {autocastActive && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[2px] bg-gradient-to-b from-[#17211c] to-[#0a100d]"
        />
      )}
      <span className="absolute z-10 top-0.5 right-1 font-mono text-[8px] font-bold text-amber-300">
        {hotkey}
      </span>
      <span className="relative z-10">{icon}</span>
      <span className="relative z-10 mt-0.5 text-[9px] leading-tight text-emerald-50 group-hover:text-white line-clamp-1">
        {labelNode}
      </span>
      {cost && (
        <span className="relative z-10 font-mono text-[8px] tabular-nums text-amber-300/85 leading-none">
          {cost}
        </span>
      )}
    </button>
  );
}

function HudAttackIcon() {
  return (
    <span className="w-7 h-7 shrink-0 bg-gradient-to-b from-[#331a0d] to-[#140904] border border-amber-500/65 flex items-center justify-center shadow-[inset_0_1px_4px_rgba(251,146,60,0.35)]">
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <path
          d="M19 3l-7.5 7.5-2-2L17 1h2v2z"
          fill="#fde047"
          stroke="#ea580c"
          strokeWidth="1"
        />
        <path
          d="M11.5 10.5L6 16l2 2 5.5-5.5-2-2z"
          fill="#fb923c"
        />
        <path
          d="M5 17l-2 2 2 2 2-2-2-2zM7.5 14.5l2 2"
          stroke="#fbbf24"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M15 5c2.5 0 4 1.8 4 4"
          stroke="#f97316"
          strokeWidth="1.4"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

function HudArmorIcon() {
  return (
    <span className="w-7 h-7 shrink-0 bg-gradient-to-b from-[#1f2933] to-[#0b1014] border border-sky-400/55 flex items-center justify-center shadow-[inset_0_1px_4px_rgba(125,211,252,0.28)]">
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <path
          d="M12 3C7.8 3 5.5 6 5.5 10.2V17l3.5 3h6l3.5-3v-6.8C18.5 6 16.2 3 12 3z"
          fill="#94a3b8"
          stroke="#e2e8f0"
          strokeWidth="1.2"
        />
        <path
          d="M8.5 11.5h7v2.2l-3.5 2.3-3.5-2.3v-2.2z"
          fill="#0f172a"
        />
        <path d="M12 3v8.5" stroke="#cbd5e1" strokeWidth="1.4" />
      </svg>
    </span>
  );
}

function HudAttributeIcon({ primaryStat }: { primaryStat: PrimaryStatType }) {
  if (primaryStat === 'Agilidad') {
    return (
      <span className="w-8 h-8 shrink-0 bg-gradient-to-b from-[#0f2b1d] to-[#06120b] border border-emerald-400/70 flex items-center justify-center shadow-[inset_0_1px_4px_rgba(52,211,153,0.3)]">
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <path
            d="M4 18c3-7 8-11 16-13-2 7-6 12-13 13l-3 0z"
            fill="#34d399"
            stroke="#a7f3d0"
            strokeWidth="1.1"
          />
          <path d="M6 17L17 7" stroke="#064e3b" strokeWidth="1.5" />
        </svg>
      </span>
    );
  }
  if (primaryStat === 'Inteligencia') {
    return (
      <span className="w-8 h-8 shrink-0 bg-gradient-to-b from-[#172554] to-[#091128] border border-sky-400/75 flex items-center justify-center shadow-[inset_0_1px_4px_rgba(96,165,250,0.35)]">
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <circle
            cx="12"
            cy="11"
            r="6"
            fill="#38bdf8"
            stroke="#bae6fd"
            strokeWidth="1.2"
          />
          <path
            d="M12 2v2M12 18v4M4 11H2M22 11h-2M6.5 5.5L5 4M17.5 5.5L19 4"
            stroke="#7dd3fc"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }
  // Fuerza (Clenched gauntlet / fist matching Image 1)
  return (
    <span className="w-8 h-8 shrink-0 bg-gradient-to-b from-[#3b250e] to-[#170e04] border border-amber-400/75 flex items-center justify-center shadow-[inset_0_1px_4px_rgba(251,191,36,0.35)]">
      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
        <path
          d="M7 11V7a1.5 1.5 0 013 0v3m0-3.5a1.5 1.5 0 013 0v3.5m0-3a1.5 1.5 0 013 0v3.5m0-2a1.5 1.5 0 012.5 1.1V14c0 3.2-2.2 5.5-5.5 5.5h-1.8C8.3 19.5 6 17.3 6 14.3V11a1.5 1.5 0 011-0.2z"
          fill="#d97706"
          stroke="#fde68a"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function HudFormationIcon({ active }: { active: boolean }) {
  const dotColor = active ? '#fbbf24' : '#9ca3af';
  if (active) {
    // Organized triangle formation dots (Image 6)
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
        <circle cx="12" cy="5.5" r="2.1" fill={dotColor} />
        <circle cx="8.5" cy="11.5" r="2.1" fill={dotColor} />
        <circle cx="15.5" cy="11.5" r="2.1" fill={dotColor} />
        <circle cx="5.5" cy="17.5" r="2.1" fill={dotColor} />
        <circle cx="12" cy="17.5" r="2.1" fill={dotColor} />
        <circle cx="18.5" cy="17.5" r="2.1" fill={dotColor} />
      </svg>
    );
  }
  // Scattered ungrouped dots when formation is disabled
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <circle cx="6" cy="6.5" r="1.9" fill={dotColor} />
      <circle cx="16.5" cy="5.5" r="1.9" fill={dotColor} />
      <circle cx="11" cy="12" r="1.9" fill={dotColor} />
      <circle cx="18.5" cy="13.5" r="1.9" fill={dotColor} />
      <circle cx="6.5" cy="18" r="1.9" fill={dotColor} />
      <circle cx="14.5" cy="18.5" r="1.9" fill={dotColor} />
    </svg>
  );
}

function renderWorld(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  w: WorldState,
  cam: { x: number; y: number },
  selectedIds: string[],
  placingBuildingDefId: string | null,
  mouseWorld: { x: number; y: number },
  dragBox: { active: boolean; sx: number; sy: number; cx: number; cy: number },
  alwaysShowHealthBars: boolean,
  invulnerableCheat: boolean
) {
  ctx.clearRect(0, 0, viewW, viewH);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // 1. Ground terrain (uses terreno_valdris.jpg/.png tiled pattern if provided)
  const terrainImg = getLoadedCanvasImage(
    getTerrainTextureCandidates('terreno_valdris')
  );
  if (terrainImg) {
    const pattern = ctx.createPattern(terrainImg, 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
  } else {
    const grd = ctx.createRadialGradient(
      WORLD_W / 2,
      WORLD_H / 2,
      120,
      WORLD_W / 2,
      WORLD_H / 2,
      980
    );
    grd.addColorStop(0, '#132018');
    grd.addColorStop(1, '#09110d');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  // Subtle terrain grid
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= WORLD_W; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, WORLD_H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= WORLD_H; gy += 80) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(WORLD_W, gy);
    ctx.stroke();
  }

  // 2. 4 Corner Gold Mines
  const mineTex = getLoadedCanvasImage(getMineTextureCandidates());
  for (const mine of w.mines) {
    ctx.save();
    ctx.translate(mine.x, mine.y);
    if (mineTex) {
      ctx.drawImage(mineTex, -38, -28, 76, 56);
    } else {
      // Glowing golden cavern base
      ctx.fillStyle = '#2d2412';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 6, 34, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mine mouth
      ctx.fillStyle = '#0a0805';
      ctx.beginPath();
      ctx.arc(0, 6, 13, Math.PI, 0);
      ctx.lineTo(13, 16);
      ctx.lineTo(-13, 16);
      ctx.closePath();
      ctx.fill();
    }

    // Gold ore sparkle
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${mine.gold}`, 0, -24);
    ctx.restore();
  }

  // 3. Trees
  const treeTex = getLoadedCanvasImage(getTerrainTextureCandidates('arbol'));
  const stumpTex = getLoadedCanvasImage(getTerrainTextureCandidates('tocon'));
  for (const t of w.trees) {
    ctx.save();
    ctx.translate(t.x, t.y);
    if (t.lumber <= 0) {
      if (stumpTex) {
        ctx.drawImage(stumpTex, -10, -8, 20, 20);
      } else {
        ctx.fillStyle = '#3f2e1d';
        ctx.beginPath();
        ctx.arc(0, 2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (treeTex) {
      ctx.drawImage(treeTex, -20, -24, 40, 44);
    } else {
      ctx.fillStyle = '#3b2818';
      ctx.fillRect(-3, 2, 6, 12);
      ctx.fillStyle = t.variant === 0 ? '#164e31' : t.variant === 1 ? '#1e5c3a' : '#134229';
      ctx.strokeStyle = '#34d39944';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -6, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Buildings (with animated construction state + optional PNG sprite)
  for (const b of w.buildings) {
    const def = BUILDING_DEFINITIONS[b.defId];
    if (!def) continue;
    const isSelected = selectedIds.includes(b.id);
    const isUndead = def.raceKey === 'UNDEAD';
    const baseColor = b.owner === 'player'
      ? isUndead ? '#10b981' : '#38bdf8'
      : '#ef4444';
    const bldTex = getLoadedCanvasImage(getBuildingTextureCandidates(b.defId));

    ctx.save();
    ctx.translate(b.x, b.y);

    if (isSelected) {
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 12, 46, 26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!b.completed) {
      // Construction animation: pulsing rune ring + rising scaffolding
      const pulse = 0.55 + 0.45 * Math.sin(w.timeSec * 6);
      ctx.strokeStyle = isUndead
        ? `rgba(94, 255, 157, ${pulse})`
        : `rgba(251, 191, 36, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 8, 40, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (bldTex) {
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.65 * b.buildProgress;
        ctx.drawImage(bldTex, -38, -38, 76, 62);
        ctx.restore();
      } else {
        const riseH = Math.max(8, Math.round(48 * b.buildProgress));
        ctx.fillStyle = isUndead ? 'rgba(16, 48, 35, 0.85)' : 'rgba(30, 48, 72, 0.85)';
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 1.5;
        ctx.fillRect(-30, 20 - riseH, 60, riseH);
        ctx.strokeRect(-30, 20 - riseH, 60, riseH);
      }

      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(b.buildProgress * 100)}%`, 0, -34);
    } else {
      if (bldTex) {
        ctx.drawImage(bldTex, -38, -38, 76, 62);
      } else {
        ctx.fillStyle = isUndead ? '#13211b' : '#1b2638';
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 2;

        if (def.kind === 'base') {
          ctx.beginPath();
          ctx.moveTo(-36, 18);
          ctx.lineTo(-28, -24);
          ctx.lineTo(0, -38);
          ctx.lineTo(28, -24);
          ctx.lineTo(36, 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (def.kind === 'supply') {
          ctx.beginPath();
          ctx.moveTo(-24, 16);
          ctx.lineTo(-16, -18);
          ctx.lineTo(0, -28);
          ctx.lineTo(16, -18);
          ctx.lineTo(24, 16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (def.kind === 'altar') {
          ctx.beginPath();
          ctx.ellipse(0, 4, 34, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = baseColor;
          ctx.beginPath();
          ctx.arc(0, -6, 7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-32, -22, 64, 40);
          ctx.strokeRect(-32, -22, 64, 40);
        }
      }

      ctx.fillStyle = '#e5e7eb';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(def.name, 0, -42);
    }

    if (alwaysShowHealthBars || isSelected || b.hp < b.maxHp) {
      drawHealthBar(ctx, -28, 28, 56, b.hp / b.maxHp, b.owner === 'player');
    }
    ctx.restore();

    // Draw Faction Rally Point Banner ONLY while this training building is selected!
    if (isSelected && b.owner === 'player' && b.completed && b.rallyPoint) {
      const rp = b.rallyPoint;
      let rx = rp.x;
      let ry = rp.y;
      if (rp.targetKind === 'unit' && rp.targetId) {
        const tu = w.units.find((u) => u.id === rp.targetId && u.hp > 0);
        if (tu) {
          rx = tu.x;
          ry = tu.y;
        }
      } else if (rp.targetKind === 'building' && rp.targetId) {
        const tb = w.buildings.find((eb) => eb.id === rp.targetId && eb.hp > 0);
        if (tb) {
          rx = tb.x;
          ry = tb.y;
        }
      }

      const wave = Math.sin(w.timeSec * 5.2) * 3.5;

      ctx.save();
      // Dashed rally path line from building to banner
      ctx.strokeStyle = isUndead
        ? 'rgba(94, 255, 157, 0.55)'
        : 'rgba(96, 165, 250, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ground rune ring & faction standard pole
      ctx.translate(rx, ry);
      ctx.strokeStyle = isUndead ? '#5eff9d' : '#facc15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 7, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Pole
      ctx.strokeStyle = isUndead ? '#a1a1aa' : '#fcd34d';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -34);
      ctx.stroke();

      if (isUndead) {
        // Ejército del Rey Caído: Tattered necrotic emerald/crimson banner + skull finial
        ctx.fillStyle = '#064e3b';
        ctx.strokeStyle = '#5eff9d';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -32);
        ctx.quadraticCurveTo(13, -31 + wave, 22, -26 + wave);
        ctx.lineTo(17, -21 + wave * 0.7);
        ctx.lineTo(23, -15 + wave * 0.5);
        ctx.quadraticCurveTo(10, -17, 0, -16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Skull crest finial atop pole
        ctx.fillStyle = '#e5e7eb';
        ctx.beginPath();
        ctx.arc(0, -36, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5eff9d';
        ctx.fillRect(-1.5, -36.5, 1, 1);
        ctx.fillRect(0.6, -36.5, 1, 1);
      } else {
        // Alba de Plata: Azure & gold royal pennant + sunburst finial
        ctx.fillStyle = '#1d4ed8';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -32);
        ctx.quadraticCurveTo(12, -31 + wave, 23, -24 + wave * 0.8);
        ctx.quadraticCurveTo(12, -17, 0, -16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Gold sunburst diamond finial
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(0, -40);
        ctx.lineTo(3.5, -36);
        ctx.lineTo(0, -32);
        ctx.lineTo(-3.5, -36);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 4b. Ground Dropped Items (Relics & Consumables dropped via "Tirar")
  for (const drop of w.droppedItems ?? []) {
    const glowColor =
      drop.item.category === 'consumable'
        ? '#5eff9d'
        : drop.item.rarity === 'Épico'
        ? '#c084fc'
        : drop.item.rarity === 'Raro'
        ? '#38bdf8'
        : '#fbbf24';
    const pulse = 0.7 + 0.3 * Math.sin(w.timeSec * 4);
    ctx.save();
    ctx.translate(drop.x, drop.y);
    ctx.strokeStyle = glowColor;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 4, 11, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#291f14';
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 1.6;
    ctx.fillRect(-7, -7, 14, 11);
    ctx.strokeRect(-7, -7, 14, 11);
    ctx.fillStyle = glowColor;
    ctx.fillRect(-2, -3, 4, 3);
    ctx.restore();
  }

  // 5. Move target indicator & Tactical Map Pings
  if (w.moveMarker) {
    ctx.strokeStyle = `rgba(94, 255, 157, ${w.moveMarker.ttl * 2})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w.moveMarker.x, w.moveMarker.y, 12 * (1 - w.moveMarker.ttl), 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const ping of w.pings ?? []) {
    const progress = 1 - ping.ttl / ping.maxTtl;
    const pulse = (progress * 3) % 1;
    const alpha = Math.max(0.15, 1 - pulse * 0.85) * Math.min(1, ping.ttl);
    ctx.save();
    ctx.translate(ping.x, ping.y);
    ctx.strokeStyle = `rgba(248, 113, 113, ${alpha})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + pulse * 44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(250, 204, 21, ${alpha * 0.9})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 6 + ((pulse + 0.5) % 1) * 28, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-5, 0);
    ctx.moveTo(5, 0);
    ctx.lineTo(14, 0);
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -5);
    ctx.moveTo(0, 5);
    ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.restore();
  }

  // 4c. Terrain Corpses (Persistent skeletal/organic remains ready for future Undead resurrection)
  for (const corpse of w.corpses ?? []) {
    const decayRatio = corpse.ttl / corpse.maxTtl;
    const alpha = Math.min(1, corpse.ttl / 8);
    ctx.save();
    ctx.translate(corpse.x, corpse.y + 4);
    ctx.rotate(Math.sin(corpse.facing) * 0.45);
    ctx.globalAlpha = alpha;

    // Subtle ground blood / necrotic pool
    ctx.fillStyle =
      corpse.raceTag === 'Muerto viviente'
        ? 'rgba(16, 85, 56, 0.45)'
        : 'rgba(127, 29, 29, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (decayRatio > 0.45) {
      // Fresh fallen body silhouette
      ctx.fillStyle =
        corpse.owner === 'neutral'
          ? '#57534e'
          : corpse.owner === 'player'
          ? corpse.raceTag === 'Muerto viviente'
            ? '#134e4a'
            : '#1e3a8a'
          : '#7f1d1d';
      ctx.strokeStyle = '#090b0a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 10, 5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Fallen head / helm
      ctx.fillStyle = '#d6d3d1';
      ctx.beginPath();
      ctx.arc(8, -1, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Decayed skeletal ribcage & skull bones
      ctx.strokeStyle = '#e7e5e4';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-8, -1);
      ctx.lineTo(3, 1);
      ctx.moveTo(-5, -4);
      ctx.lineTo(-4, 4);
      ctx.moveTo(-1, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();

      ctx.fillStyle = '#f5f5f4';
      ctx.beginPath();
      ctx.arc(7, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle resurrectable necrotic glint
    if (corpse.resurrectable) {
      const shimmer = 0.25 + 0.25 * Math.sin(w.timeSec * 3.5 + corpse.x);
      ctx.strokeStyle = `rgba(94, 255, 157, ${shimmer})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 1, 15, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  // 6. Units (skip workers hidden inside gold mine!)
  for (const u of w.units) {
    if (u.hiddenInMine) continue;
    const def = UNIT_DEFINITIONS[u.defId];
    if (!def) continue;
    const isSelected = selectedIds.includes(u.id);
    const isUndead = def.raceKey === 'UNDEAD';
    const fillCol =
      u.owner === 'neutral'
        ? '#a8a29e'
        : u.owner === 'player'
        ? isUndead
          ? '#34d399'
          : '#38bdf8'
        : '#f87171';
    const unitTex = getLoadedCanvasImage(getUnitTextureCandidates(u.defId));

    ctx.save();
    ctx.translate(u.x, u.y);

    if (isSelected) {
      ctx.strokeStyle =
        u.owner === 'neutral'
          ? '#facc15'
          : u.owner === 'player'
          ? '#5eff9d'
          : '#f87171';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 8, def.role === 'critter' ? 11 : 17, def.role === 'critter' ? 6 : 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Walking / Chopping / Building / Repairing bob
    const isSwinging =
      (u.order.type === 'CHOP' && u.order.phase === 'CHOPPING') ||
      u.order.type === 'BUILD' ||
      u.order.type === 'REPAIR';
    const bob = Math.sin(u.animTime) * (isSwinging ? 3.5 : 1.5);

    const radius =
      def.role === 'critter'
        ? 6
        : def.role === 'hero'
        ? 14
        : def.role === 'worker'
        ? 10
        : 12;

    if (unitTex) {
      const spriteSize = radius * 2.4;
      ctx.save();
      if (Math.cos(u.facing) < 0) {
        ctx.scale(-1, 1);
      }
      ctx.drawImage(
        unitTex,
        -spriteSize / 2,
        -spriteSize / 2 - 4 + bob,
        spriteSize,
        spriteSize
      );
      ctx.restore();
    } else {
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = '#050807';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -4 + bob, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Small tail & ears for neutral rat critter
      if (def.role === 'critter') {
        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-Math.cos(u.facing) * 5, -3 + bob);
        ctx.lineTo(-Math.cos(u.facing) * 12, -1 + bob);
        ctx.stroke();
      }
    }

    // Tool / Weapon swing animation when chopping trees, building or repairing!
    if (isSwinging) {
      const swingAngle = Math.sin(u.animTime * 1.4) * 0.9;
      ctx.save();
      ctx.translate(Math.cos(u.facing) * 10, -4 + bob);
      ctx.rotate(swingAngle);
      ctx.strokeStyle = u.order.type === 'CHOP' ? '#fde047' : '#5eff9d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(14, -8);
      ctx.stroke();
      ctx.restore();
    }

    // Carry resource indicator
    if (u.cargoType) {
      ctx.fillStyle = u.cargoType === 'gold' ? '#fbbf24' : '#4ade80';
      ctx.beginPath();
      ctx.arc(10, -10 + bob, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (def.role === 'hero' || (invulnerableCheat && u.owner === 'player')) {
      ctx.strokeStyle =
        invulnerableCheat && u.owner === 'player' ? '#fde047' : '#fbbf24';
      ctx.lineWidth = invulnerableCheat && u.owner === 'player' ? 2.2 : 1.8;
      ctx.beginPath();
      ctx.arc(0, -4 + bob, radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (alwaysShowHealthBars || isSelected || u.hp < u.maxHp) {
      drawHealthBar(ctx, -16, 14, 32, u.hp / u.maxHp, u.owner === 'player');
    }
    if (u.isSummoned && u.summonTtl !== undefined) {
      const ratio = Math.max(0, Math.min(1, u.summonTtl / 55));
      ctx.fillStyle = '#050807';
      ctx.fillRect(-14, 19, 28, 3);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(-14, 19, Math.round(28 * ratio), 3);
    }
    ctx.restore();
  }

  // 7. Projectiles & Sparks & Floating Texts
  for (const p of w.projectiles) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const s of w.sparks) {
    ctx.fillStyle = s.color;
    ctx.globalAlpha = Math.max(0, s.ttl * 1.8);
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  for (const f of w.floatingTexts) {
    ctx.fillStyle = f.color;
    ctx.globalAlpha = Math.min(1, f.ttl * 1.4);
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }

  // 8. Building placement ghost
  if (placingBuildingDefId) {
    ctx.fillStyle = 'rgba(94, 255, 157, 0.22)';
    ctx.strokeStyle = '#5eff9d';
    ctx.lineWidth = 2;
    ctx.fillRect(mouseWorld.x - 32, mouseWorld.y - 24, 64, 48);
    ctx.strokeRect(mouseWorld.x - 32, mouseWorld.y - 24, 64, 48);
  }

  // 9. Drag selection box
  if (dragBox.active) {
    const x = Math.min(dragBox.sx, dragBox.cx);
    const y = Math.min(dragBox.sy, dragBox.cy);
    const bw = Math.abs(dragBox.cx - dragBox.sx);
    const bh = Math.abs(dragBox.cy - dragBox.sy);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeRect(x, y, bw, bh);
  }

  ctx.restore();

  // Day/Night ambient tint over battlefield
  const { nightAlpha } = getDayNightClock(w.timeSec);
  if (nightAlpha > 0) {
    ctx.fillStyle = `rgba(10, 22, 48, ${nightAlpha})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

function drawHealthBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  ratio: number,
  isPlayer: boolean
) {
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillRect(x, y, w, 4.5);
  ctx.fillStyle = isPlayer
    ? clamped > 0.35
      ? '#22c55e'
      : '#f59e0b'
    : '#ef4444';
  ctx.fillRect(x + 0.5, y + 0.5, (w - 1) * clamped, 3.5);
}

function renderMinimap(
  ctx: CanvasRenderingContext2D,
  mw: number,
  mh: number,
  w: WorldState,
  cam: { x: number; y: number },
  viewW: number,
  viewH: number
) {
  ctx.fillStyle = '#060c09';
  ctx.fillRect(0, 0, mw, mh);

  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;

  // Trees
  ctx.fillStyle = '#14532d';
  for (const t of w.trees) {
    if (t.lumber <= 0) continue;
    ctx.fillRect(t.x * sx - 1.5, t.y * sy - 1.5, 3, 3);
  }

  // 4 Gold Mines in corners
  ctx.fillStyle = '#fbbf24';
  for (const m of w.mines) {
    ctx.beginPath();
    ctx.arc(m.x * sx, m.y * sy, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Buildings
  for (const b of w.buildings) {
    ctx.fillStyle = b.owner === 'player' ? '#4ade80' : '#ef4444';
    ctx.fillRect(b.x * sx - 3, b.y * sy - 3, 6, 6);
  }

  // Units
  for (const u of w.units) {
    if (u.hiddenInMine) continue;
    ctx.fillStyle = u.owner === 'player' ? '#5eff9d' : '#fca5a5';
    ctx.fillRect(u.x * sx - 1.5, u.y * sy - 1.5, 3, 3);
  }

  // Tactical Map Pings on Minimap (Images 4 & 5)
  for (const ping of w.pings ?? []) {
    const px = ping.x * sx;
    const py = ping.y * sy;
    const pulse = ((1 - ping.ttl / ping.maxTtl) * 3.5) % 1;
    const alpha = Math.max(0.2, 1 - pulse * 0.75) * Math.min(1, ping.ttl);
    ctx.strokeStyle = `rgba(250, 204, 21, ${alpha})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px, py, 4 + pulse * 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(248, 113, 113, ${alpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, py, 2 + ((pulse + 0.45) % 1) * 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Camera box
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.strokeRect(cam.x * sx, cam.y * sy, viewW * sx, viewH * sy);
}
