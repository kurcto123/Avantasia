export type PlayableRaceKey = 'UNDEAD' | 'HUMAN';

export type UnitRaceTag = 'Humano' | 'Muerto viviente' | 'Bestia';
export type UnitTypeTag = 'Humanoide' | 'No-muerto' | 'Héroe' | 'Alimaña';

export type UnitRole = 'worker' | 'melee' | 'ranged' | 'hero' | 'critter';

export type BuildingKind = 'base' | 'supply' | 'altar' | 'barracks';

export type AttackType = 'Normal' | 'Perforador' | 'Mágico' | 'Asedio' | 'Héroe';
export type ArmorType =
  | 'Sin armadura'
  | 'Ligera'
  | 'Media'
  | 'Pesada'
  | 'Fortificada'
  | 'Héroe';
export type RangeType = 'Melé' | 'A distancia' | 'Ninguno';
export type SpeedLabel = 'Rápida' | 'Media' | 'Lenta' | 'Muy rápida';
export type PrimaryStatType = 'Fuerza' | 'Agilidad' | 'Inteligencia';

export type EquipmentSlotId =
  | 'head'
  | 'neck'
  | 'back'
  | 'chest'
  | 'wrists'
  | 'hands'
  | 'waist'
  | 'legs'
  | 'feet'
  | 'ring1'
  | 'ring2'
  | 'trinket1'
  | 'trinket2';

export type EquipmentSlotGroup =
  | 'head'
  | 'neck'
  | 'back'
  | 'chest'
  | 'wrists'
  | 'hands'
  | 'waist'
  | 'legs'
  | 'feet'
  | 'ring'
  | 'trinket';

export interface EquipmentSlotMeta {
  id: EquipmentSlotId;
  label: string;
  group: EquipmentSlotGroup;
  side: 'left' | 'right' | 'bottom';
}

export type ItemCategory = 'equipment' | 'consumable';

export interface EquipmentItem {
  id: string;
  name: string;
  category?: ItemCategory;
  slotGroup: EquipmentSlotGroup;
  rarity: 'Común' | 'Raro' | 'Épico';
  strengthBonus: number;
  agilityBonus: number;
  intellectBonus: number;
  armorBonus: number;
  damageBonus: number;
  hpBonus: number;
  lore: string;
  consumableEffect?: {
    healHp?: number;
    permanentStrength?: number;
    permanentAgility?: number;
    permanentIntellect?: number;
    summaryLabel: string;
  };
}

export interface EntityAssetKeys {
  portraitKey: string;
  textureKey: string;
  selectSoundKey?: string;
  attackSoundKey?: string;
  moveSoundKey?: string;
}

export interface UnitDefinition {
  id: string;
  raceKey: PlayableRaceKey;
  name: string;
  heroDisplayName?: string;
  heroTitle?: string;
  role: UnitRole;
  raceTag: UnitRaceTag;
  unitTypeTag: UnitTypeTag;
  hp: number;
  manaMax?: number;
  damageMin: number;
  damageMax: number;
  attackType: AttackType;
  rangeType: RangeType;
  attackSpeedLabel: SpeedLabel;
  armor: number;
  armorType: ArmorType;
  moveSpeedLabel: SpeedLabel;
  attackRange: number;
  attackCooldownSec: number;
  moveSpeed: number;
  costGold: number;
  costLumber: number;
  supplyCost: number;
  trainTimeSec: number;
  hotkey: string;
  inventorySlots: number;
  description: string;
  voiceLine: string;
  assets: EntityAssetKeys;
  bonusRule?: {
    targetLabel: string;
    matchRace?: UnitRaceTag;
    matchType?: UnitTypeTag;
    multiplier: number;
  };
  heroBaseStats?: {
    primaryStat: PrimaryStatType;
    strength: number;
    agility: number;
    intellect: number;
    strengthPerLevel: number;
    agilityPerLevel: number;
    intellectPerLevel: number;
    abilityName: string;
    abilityDescription: string;
  };
}

export interface BuildingDefinition {
  id: string;
  raceKey: PlayableRaceKey;
  kind: BuildingKind;
  name: string;
  raceTag: UnitRaceTag;
  hp: number;
  armor: number;
  armorType: ArmorType;
  costGold: number;
  costLumber: number;
  buildTimeSec: number;
  supplyProvided: number;
  trainsUnitIds: string[];
  hotkey: string;
  description: string;
  assets: EntityAssetKeys;
}

export interface RaceCatalog {
  key: PlayableRaceKey;
  raceName: string;
  factionName: string;
  accentHex: string;
  baseBuildingId: string;
  supplyBuildingId: string;
  altarBuildingId: string;
  barracksBuildingId: string;
  workerUnitId: string;
  heroUnitId: string;
}
