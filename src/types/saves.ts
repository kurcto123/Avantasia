import type { EquipmentItem, EquipmentSlotId, PlayableRaceKey } from './gameData';
import type { GameMap, MatchPlayerSlot } from './maps';

export interface SavedGoldMineEntity {
  id: string;
  x: number;
  y: number;
  gold: number;
  label: string;
}

export interface SavedTreeEntity {
  id: string;
  x: number;
  y: number;
  lumber: number;
  maxLumber: number;
  variant: number;
}

export interface SavedRallyPoint {
  x: number;
  y: number;
  targetId?: string;
  targetKind?: 'ground' | 'mine' | 'tree' | 'unit' | 'building';
}

export interface SavedBuildingEntity {
  id: string;
  defId: string;
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  completed: boolean;
  buildProgress: number;
  rallyPoint?: SavedRallyPoint | null;
  queue: { unitDefId: string; remainingSec: number; totalSec: number }[];
}

export type SavedWorkerOrder =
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

export interface SavedUnitEntity {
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
  order: SavedWorkerOrder;
}

export interface SavedProjectileEntity {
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

export interface SavedFloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
}

export interface SavedSparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  ttl: number;
  size: number;
}

export interface SavedDroppedItemEntity {
  id: string;
  item: EquipmentItem;
  x: number;
  y: number;
}

export interface SavedCorpseEntity {
  id: string;
  unitDefId: string;
  name: string;
  raceTag: string;
  unitTypeTag: string;
  role?: string;
  owner: 'player' | 'enemy' | 'neutral';
  x: number;
  y: number;
  facing: number;
  diedAtSec?: number;
  ttl: number;
  maxTtl: number;
  resurrectable: boolean;
  consumed?: boolean;
}

export interface TeamMatchStats {
  unitsProduced: number;
  unitsKilled: number;
  buildingsBuilt: number;
  buildingsRazed: number;
  heroesUsed: number;
  heroesLost: number;
  itemsObtained: number;
  mercenariesHired: number;
  heroXpEarned: number;
  goldMined: number;
  lumberHarvested: number;
  resourcesTradedGold: number;
  resourcesTradedLumber: number;
}

export interface SavedWorldState {
  timeSec: number;
  playerRace: PlayableRaceKey;
  enemyRace: PlayableRaceKey;
  gold: number;
  lumber: number;
  bonusSupplyCap?: number;
  enemyGold: number;
  enemyLumber: number;
  mines: SavedGoldMineEntity[];
  trees: SavedTreeEntity[];
  buildings: SavedBuildingEntity[];
  units: SavedUnitEntity[];
  projectiles: SavedProjectileEntity[];
  floatingTexts: SavedFloatingText[];
  sparks: SavedSparkParticle[];
  droppedItems?: SavedDroppedItemEntity[];
  corpses?: SavedCorpseEntity[];
  stats?: {
    player: TeamMatchStats;
    enemy: TeamMatchStats;
  };
  moveMarker: { x: number; y: number; ttl: number } | null;
  aiTimer: number;
}

export interface SavedSkirmish {
  id: string;
  name: string;
  profileId: string;
  savedAt: string;
  map: GameMap;
  slots: MatchPlayerSlot[];
  camera: { x: number; y: number };
  world: SavedWorldState;
  heroEquipped: Partial<Record<EquipmentSlotId, EquipmentItem>>;
  heroBackpack: EquipmentItem[];
  squads: Record<number, string[]>;
  formationEnabled?: boolean;
  cheats?: {
    invulnerable: boolean;
    fastBuild: boolean;
  };
  messageLog?: string[];
}

const SAVES_STORAGE_KEY = 'avantasia_saved_skirmishes_v1';

function readAllSaves(): SavedSkirmish[] {
  try {
    const raw = window.localStorage.getItem(SAVES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedSkirmish[]) : [];
  } catch {
    return [];
  }
}

function writeAllSaves(saves: SavedSkirmish[]): void {
  try {
    window.localStorage.setItem(SAVES_STORAGE_KEY, JSON.stringify(saves));
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeSaveProfileKey(profileId?: string | null): string {
  return profileId && profileId.trim().length > 0 ? profileId : 'default';
}

export function loadSavedSkirmishes(profileId?: string | null): SavedSkirmish[] {
  const key = normalizeSaveProfileKey(profileId);
  return readAllSaves()
    .filter((s) => s.profileId === key)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export function upsertSavedSkirmish(save: SavedSkirmish): SavedSkirmish[] {
  const all = readAllSaves();
  const normalizedName = save.name.trim().toLowerCase();
  const filtered = all.filter(
    (s) =>
      !(
        s.id === save.id ||
        (s.profileId === save.profileId &&
          s.name.trim().toLowerCase() === normalizedName)
      )
  );
  const next = [save, ...filtered];
  writeAllSaves(next);
  return next
    .filter((s) => s.profileId === save.profileId)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export function deleteSavedSkirmish(
  saveId: string,
  profileId?: string | null
): SavedSkirmish[] {
  const all = readAllSaves().filter((s) => s.id !== saveId);
  writeAllSaves(all);
  const key = normalizeSaveProfileKey(profileId);
  return all
    .filter((s) => s.profileId === key)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export function formatSaveDuration(timeSec: number): string {
  const mins = Math.floor(timeSec / 60);
  const secs = Math.floor(timeSec % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatSaveDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export interface SavedReplayRecord {
  id: string;
  name: string;
  map: string;
  duration: string;
  version: string;
  outcome: 'VICTORY' | 'DEFEAT';
  savedAt: string;
}

const REPLAYS_STORAGE_KEY = 'avantasia_saved_replays_v1';

export function loadSavedReplays(): SavedReplayRecord[] {
  try {
    const raw = window.localStorage.getItem(REPLAYS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedReplayRecord[]) : [];
  } catch {
    return [];
  }
}

export function appendSavedReplay(record: SavedReplayRecord): SavedReplayRecord[] {
  const existing = loadSavedReplays().filter((r) => r.id !== record.id);
  const next = [record, ...existing].slice(0, 25);
  try {
    window.localStorage.setItem(REPLAYS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

