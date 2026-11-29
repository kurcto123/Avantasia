import type { UnitDefinition } from '../types/gameDefs';
import type { SavedCorpseEntity } from '../types/saves';

export type CorpseRecord = SavedCorpseEntity;

export const DEFAULT_CORPSE_TTL_SEC = 120;

declare global {
  interface Window {
    __AVANTASIA_CORPSES__?: readonly CorpseRecord[];
  }
}

export function syncGlobalCorpseRegistrySnapshot(
  registry: readonly CorpseRecord[]
): void {
  if (typeof window === 'undefined') return;
  window.__AVANTASIA_CORPSES__ = registry.filter((c) => !c.consumed && c.ttl > 0);
}

export function registerDeadUnitCorpse(
  registry: CorpseRecord[],
  deadUnit: {
    id: string;
    defId: string;
    owner: 'player' | 'enemy' | 'neutral';
    x: number;
    y: number;
    facing: number;
    hiddenInMine?: boolean;
    isSummoned?: boolean;
  },
  def: UnitDefinition,
  matchTimeSec: number
): CorpseRecord | null {
  if (deadUnit.hiddenInMine || deadUnit.isSummoned) {
    return null;
  }

  const record: CorpseRecord = {
    id: `corpse-${deadUnit.id}-${Math.random().toString(36).slice(2, 6)}`,
    unitDefId: def.id,
    name: def.heroDisplayName ?? def.name,
    raceTag: def.raceTag,
    unitTypeTag: def.unitTypeTag,
    role: def.role,
    owner: deadUnit.owner,
    x: deadUnit.x,
    y: deadUnit.y,
    facing: deadUnit.facing,
    diedAtSec: matchTimeSec,
    ttl: DEFAULT_CORPSE_TTL_SEC,
    maxTtl: DEFAULT_CORPSE_TTL_SEC,
    resurrectable: true,
    consumed: false,
  };

  registry.push(record);
  syncGlobalCorpseRegistrySnapshot(registry);
  return record;
}

export function getPersistentCorpseList(
  registry: readonly CorpseRecord[]
): CorpseRecord[] {
  return registry.filter((c) => !c.consumed && c.ttl > 0);
}

export function queryCorpsesInRadius(
  registry: readonly CorpseRecord[],
  originX: number,
  originY: number,
  radius: number,
  predicate?: (corpse: CorpseRecord) => boolean
): CorpseRecord[] {
  return registry
    .filter((c) => {
      if (c.consumed || c.ttl <= 0) return false;
      if (Math.hypot(c.x - originX, c.y - originY) > radius) return false;
      return predicate ? predicate(c) : true;
    })
    .sort(
      (a, b) =>
        Math.hypot(a.x - originX, a.y - originY) -
        Math.hypot(b.x - originX, b.y - originY)
    );
}

export function findCorpsesForRaiseDead(
  registry: readonly CorpseRecord[],
  casterX: number,
  casterY: number,
  radius: number,
  maxCount = 2
): CorpseRecord[] {
  return queryCorpsesInRadius(
    registry,
    casterX,
    casterY,
    radius,
    (c) => c.resurrectable
  ).slice(0, maxCount);
}

export function findCorpsesForResurrection(
  registry: readonly CorpseRecord[],
  casterX: number,
  casterY: number,
  radius: number,
  casterOwner: 'player' | 'enemy',
  aliveHeroDefIds: Set<string>,
  maxCount = 4
): CorpseRecord[] {
  return queryCorpsesInRadius(
    registry,
    casterX,
    casterY,
    radius,
    (c) =>
      c.resurrectable &&
      c.owner === casterOwner &&
      (c.role !== 'hero' || !aliveHeroDefIds.has(c.unitDefId))
  ).slice(0, maxCount);
}

export function consumeCorpseRecord(
  registry: CorpseRecord[],
  corpseId: string
): CorpseRecord | null {
  const idx = registry.findIndex((c) => c.id === corpseId && !c.consumed);
  if (idx === -1) return null;
  const [removed] = registry.splice(idx, 1);
  removed.consumed = true;
  syncGlobalCorpseRegistrySnapshot(registry);
  return removed;
}

export function tickCorpseRegistry(
  registry: CorpseRecord[],
  dt: number
): CorpseRecord[] {
  const next = registry
    .filter((c) => !c.consumed)
    .map((c) => ({ ...c, ttl: c.ttl - dt }))
    .filter((c) => c.ttl > 0);
  syncGlobalCorpseRegistrySnapshot(next);
  return next;
}
