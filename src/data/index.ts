import type {
  ArmorType,
  AttackType,
  BuildingDefinition,
  EquipmentItem,
  EquipmentSlotId,
  EquipmentSlotMeta,
  ItemCategory,
  PlayableRaceKey,
  RaceCatalog,
  UnitDefinition,
} from '../types/gameDefs';

export type { ItemCategory };

import { obreroEsqueletico } from './units/undead/obrero_esqueletico';
import { guerreroEsqueletico } from './units/undead/guerrero_esqueletico';
import { magoPeste } from './units/undead/mago_peste';
import { reyCaido } from './units/undead/rey_caido';
import { obreroHumano } from './units/human/obrero_humano';
import { soldadoRaso } from './units/human/soldado_raso';
import { fusilero } from './units/human/fusilero';
import { paladin } from './units/human/paladin';
import { rataCeniza } from './units/neutral/rata_ceniza';

import { necropolisMenor } from './buildings/undead/necropolis_menor';
import { ziguratNecrotico } from './buildings/undead/zigurat_necrotico';
import { sagrarioAlmas } from './buildings/undead/sagrario_almas';
import { criptaHueso } from './buildings/undead/cripta_hueso';
import { ayuntamiento } from './buildings/human/ayuntamiento';
import { granja } from './buildings/human/granja';
import { altarLuz } from './buildings/human/altar_luz';
import { cuartel } from './buildings/human/cuartel';

export const HERO_MAX_LEVEL = 10;

const HERO_XP_THRESHOLDS = [200, 300, 450, 600, 800, 1000, 1250, 1500, 1800];

export function getHeroXpForNextLevel(level: number): number {
  if (level >= HERO_MAX_LEVEL) return 0;
  const idx = Math.max(0, Math.min(HERO_XP_THRESHOLDS.length - 1, level - 1));
  return HERO_XP_THRESHOLDS[idx];
}

export const UNIT_DEFINITIONS: Record<string, UnitDefinition> = {
  obrero_esqueletico: obreroEsqueletico,
  guerrero_esqueletico: guerreroEsqueletico,
  mago_peste: magoPeste,
  rey_caido: reyCaido,
  obrero_humano: obreroHumano,
  soldado_raso: soldadoRaso,
  fusilero: fusilero,
  paladin: paladin,
  rata_ceniza: rataCeniza,
};

export const BUILDING_DEFINITIONS: Record<string, BuildingDefinition> = {
  necropolis_menor: necropolisMenor,
  zigurat_necrotico: ziguratNecrotico,
  sagrario_almas: sagrarioAlmas,
  cripta_hueso: criptaHueso,
  ayuntamiento: ayuntamiento,
  granja: granja,
  altar_luz: altarLuz,
  cuartel: cuartel,
};

export const RACE_CATALOG: Record<PlayableRaceKey, RaceCatalog> = {
  UNDEAD: {
    key: 'UNDEAD',
    raceName: 'Muertos Vivientes',
    factionName: 'Ejército del Rey Caído',
    accentHex: '#34d399',
    baseBuildingId: 'necropolis_menor',
    supplyBuildingId: 'zigurat_necrotico',
    altarBuildingId: 'sagrario_almas',
    barracksBuildingId: 'cripta_hueso',
    workerUnitId: 'obrero_esqueletico',
    heroUnitId: 'rey_caido',
  },
  HUMAN: {
    key: 'HUMAN',
    raceName: 'Humanos',
    factionName: 'Alba de Plata',
    accentHex: '#60a5fa',
    baseBuildingId: 'ayuntamiento',
    supplyBuildingId: 'granja',
    altarBuildingId: 'altar_luz',
    barracksBuildingId: 'cuartel',
    workerUnitId: 'obrero_humano',
    heroUnitId: 'paladin',
  },
};

export const HERO_EQUIPMENT_SLOTS: EquipmentSlotMeta[] = [
  { id: 'head', label: 'Cabeza', group: 'head', side: 'left' },
  { id: 'neck', label: 'Cuello', group: 'neck', side: 'left' },
  { id: 'back', label: 'Capa', group: 'back', side: 'left' },
  { id: 'chest', label: 'Pecho', group: 'chest', side: 'left' },
  { id: 'wrists', label: 'Brazaletes', group: 'wrists', side: 'left' },
  { id: 'hands', label: 'Guantes', group: 'hands', side: 'right' },
  { id: 'waist', label: 'Cinturón', group: 'waist', side: 'right' },
  { id: 'legs', label: 'Piernas', group: 'legs', side: 'right' },
  { id: 'feet', label: 'Pies', group: 'feet', side: 'right' },
  { id: 'ring1', label: 'Anillo 1', group: 'ring', side: 'right' },
  { id: 'ring2', label: 'Anillo 2', group: 'ring', side: 'bottom' },
  { id: 'trinket1', label: 'Abalorio 1', group: 'trinket', side: 'bottom' },
  { id: 'trinket2', label: 'Abalorio 2', group: 'trinket', side: 'bottom' },
];

export const HERO_ITEM_CATALOG: EquipmentItem[] = [
  {
    id: 'item-helm-iron',
    name: 'Yelmo de Hierro Rúnico',
    slotGroup: 'head',
    rarity: 'Raro',
    strengthBonus: 4,
    agilityBonus: 1,
    intellectBonus: 0,
    armorBonus: 3,
    damageBonus: 2,
    hpBonus: 30,
    lore: 'Forjado para resistir asedios prolongados.',
  },
  {
    id: 'item-neck-bone',
    name: 'Colgante de Médula Arcana',
    slotGroup: 'neck',
    rarity: 'Raro',
    strengthBonus: 3,
    agilityBonus: 2,
    intellectBonus: 3,
    armorBonus: 0,
    damageBonus: 3,
    hpBonus: 40,
    lore: 'Amplifica la vitalidad del portador en combate.',
  },
  {
    id: 'item-cloak-umbra',
    name: 'Capa de la Vigilia Sombría',
    slotGroup: 'back',
    rarity: 'Común',
    strengthBonus: 2,
    agilityBonus: 3,
    intellectBonus: 1,
    armorBonus: 2,
    damageBonus: 0,
    hpBonus: 20,
    lore: 'Manto tejido con hilos resistentes al viento helado.',
  },
  {
    id: 'item-chest-valdris',
    name: 'Coraza del Bastión Real',
    slotGroup: 'chest',
    rarity: 'Épico',
    strengthBonus: 7,
    agilityBonus: 1,
    intellectBonus: 0,
    armorBonus: 6,
    damageBonus: 4,
    hpBonus: 80,
    lore: 'Placas ancestrales que multiplican la fuerza del campeón.',
  },
  {
    id: 'item-wrists-titan',
    name: 'Brazaletes de Puño Férreo',
    slotGroup: 'wrists',
    rarity: 'Común',
    strengthBonus: 2,
    agilityBonus: 1,
    intellectBonus: 0,
    armorBonus: 1,
    damageBonus: 3,
    hpBonus: 0,
    lore: 'Refuerza la firmeza de cada golpe cuerpo a cuerpo.',
  },
  {
    id: 'item-hands-plague',
    name: 'Guanteletes de Guerra',
    slotGroup: 'hands',
    rarity: 'Raro',
    strengthBonus: 4,
    agilityBonus: 2,
    intellectBonus: 0,
    armorBonus: 2,
    damageBonus: 4,
    hpBonus: 0,
    lore: 'Permite empuñar armas pesadas con precisión mortal.',
  },
  {
    id: 'item-belt-lion',
    name: 'Cinturón del Campeón Caído',
    slotGroup: 'waist',
    rarity: 'Raro',
    strengthBonus: 5,
    agilityBonus: 0,
    intellectBonus: 0,
    armorBonus: 2,
    damageBonus: 2,
    hpBonus: 45,
    lore: 'Hebilla grabada con sellos antiguos de fuerza.',
  },
  {
    id: 'item-legs-grave',
    name: 'Quijotes de Acero Eterno',
    slotGroup: 'legs',
    rarity: 'Raro',
    strengthBonus: 5,
    agilityBonus: 1,
    intellectBonus: 0,
    armorBonus: 4,
    damageBonus: 1,
    hpBonus: 50,
    lore: 'Protege las extremidades en los choques de infantería.',
  },
  {
    id: 'item-feet-march',
    name: 'Grebas de Marcha Implacable',
    slotGroup: 'feet',
    rarity: 'Común',
    strengthBonus: 2,
    agilityBonus: 3,
    intellectBonus: 0,
    armorBonus: 2,
    damageBonus: 0,
    hpBonus: 20,
    lore: 'Botas pesadas preparadas para terrenos fangosos.',
  },
  {
    id: 'item-ring-ember',
    name: 'Sortija de Esencia Bruta',
    slotGroup: 'ring',
    rarity: 'Raro',
    strengthBonus: 4,
    agilityBonus: 1,
    intellectBonus: 1,
    armorBonus: 1,
    damageBonus: 3,
    hpBonus: 25,
    lore: 'Pulsa al ritmo del corazón o la magia del héroe.',
  },
  {
    id: 'item-ring-crown',
    name: 'Sello de la Guardia Real',
    slotGroup: 'ring',
    rarity: 'Épico',
    strengthBonus: 6,
    agilityBonus: 2,
    intellectBonus: 2,
    armorBonus: 2,
    damageBonus: 5,
    hpBonus: 40,
    lore: 'Anillo de mando otorgado a los comandantes de élite.',
  },
  {
    id: 'item-trinket-heart',
    name: 'Corazón de Obsidiana',
    slotGroup: 'trinket',
    rarity: 'Épico',
    strengthBonus: 6,
    agilityBonus: 0,
    intellectBonus: 2,
    armorBonus: 2,
    damageBonus: 6,
    hpBonus: 70,
    lore: 'Reliquia que desata un poder físico devastador.',
  },
  {
    id: 'item-trinket-dawn',
    name: 'Emblema del Alba Inmortal',
    slotGroup: 'trinket',
    rarity: 'Raro',
    strengthBonus: 4,
    agilityBonus: 2,
    intellectBonus: 3,
    armorBonus: 2,
    damageBonus: 4,
    hpBonus: 55,
    lore: 'Medallón que fortalece el espíritu de batalla.',
  },
  {
    id: 'item-pot-necrotic-heal',
    name: 'Frasco de Icor Necrótico',
    category: 'consumable',
    slotGroup: 'trinket',
    rarity: 'Común',
    strengthBonus: 0,
    agilityBonus: 0,
    intellectBonus: 0,
    armorBonus: 0,
    damageBonus: 0,
    hpBonus: 0,
    lore: 'Esencia alquímica que sutura las heridas del campeón al instante.',
    consumableEffect: {
      healHp: 220,
      summaryLabel: 'Restaura +220 PV al instante',
    },
  },
  {
    id: 'item-tome-dark-strength',
    name: 'Tomo de Vigor Maldito',
    category: 'consumable',
    slotGroup: 'trinket',
    rarity: 'Épico',
    strengthBonus: 0,
    agilityBonus: 0,
    intellectBonus: 0,
    armorBonus: 0,
    damageBonus: 0,
    hpBonus: 0,
    lore: 'Manuscrito prohibido que imbuye permanentemente fuerza titánica en quien lo lee.',
    consumableEffect: {
      permanentStrength: 3,
      healHp: 75,
      summaryLabel: '+3 Fuerza permanente y +75 PV',
    },
  },
  {
    id: 'item-scroll-celerity',
    name: 'Pergamino de Reflejos Sombríos',
    category: 'consumable',
    slotGroup: 'trinket',
    rarity: 'Raro',
    strengthBonus: 0,
    agilityBonus: 0,
    intellectBonus: 0,
    armorBonus: 0,
    damageBonus: 0,
    hpBonus: 0,
    lore: 'Runa ancestral que agudiza permanentemente la destreza e intelecto.',
    consumableEffect: {
      permanentAgility: 2,
      permanentIntellect: 2,
      summaryLabel: '+2 Agilidad y +2 Intelecto permanentes',
    },
  },
];

export interface ComputedHeroStats {
  level: number;
  strength: number;
  agility: number;
  intellect: number;
  maxHp: number;
  maxMana: number;
  damageMin: number;
  damageMax: number;
  armor: number;
  hpRegenPerSec: number;
}

export function computeHeroStats(
  def: UnitDefinition,
  equipped: Partial<Record<EquipmentSlotId, EquipmentItem>>,
  level = 1,
  permanentBonus?: { strength?: number; agility?: number; intellect?: number }
): ComputedHeroStats {
  const clampedLevel = Math.max(1, Math.min(HERO_MAX_LEVEL, Math.floor(level)));
  const lvlDelta = clampedLevel - 1;

  const baseStr = def.heroBaseStats?.strength ?? 20;
  const baseAgi = def.heroBaseStats?.agility ?? 12;
  const baseInt = def.heroBaseStats?.intellect ?? 14;

  const strGain = Math.floor(lvlDelta * (def.heroBaseStats?.strengthPerLevel ?? 3));
  const agiGain = Math.floor(lvlDelta * (def.heroBaseStats?.agilityPerLevel ?? 1.5));
  const intGain = Math.floor(lvlDelta * (def.heroBaseStats?.intellectPerLevel ?? 1.5));

  let bonusStr = permanentBonus?.strength ?? 0;
  let bonusAgi = permanentBonus?.agility ?? 0;
  let bonusInt = permanentBonus?.intellect ?? 0;
  let bonusArmor = 0;
  let bonusDmg = 0;
  let bonusHp = 0;

  for (const item of Object.values(equipped)) {
    if (!item || item.category === 'consumable') continue;
    bonusStr += item.strengthBonus;
    bonusAgi += item.agilityBonus;
    bonusInt += item.intellectBonus;
    bonusArmor += item.armorBonus;
    bonusDmg += item.damageBonus;
    bonusHp += item.hpBonus;
  }

  const strength = baseStr + strGain + bonusStr;
  const agility = baseAgi + agiGain + bonusAgi;
  const intellect = baseInt + intGain + bonusInt;

  const primaryStat = def.heroBaseStats?.primaryStat ?? 'Fuerza';
  const primaryDelta =
    primaryStat === 'Fuerza'
      ? strength - baseStr
      : primaryStat === 'Agilidad'
      ? agility - baseAgi
      : intellect - baseInt;

  const strDelta = strength - baseStr;
  const agiDelta = agility - baseAgi;
  const intDelta = intellect - baseInt;

  const maxHp = Math.round(def.hp + strDelta * 25 + bonusHp);
  const maxMana = Math.round((def.manaMax ?? 210) + intDelta * 15);
  const damageMin = Math.round(def.damageMin + primaryDelta + bonusDmg);
  const damageMax = Math.round(def.damageMax + primaryDelta + bonusDmg);
  const armor = Number((def.armor + agiDelta * 0.25 + bonusArmor).toFixed(1));
  const hpRegenPerSec = Number((1.2 + strength * 0.08).toFixed(2));

  return {
    level: clampedLevel,
    strength,
    agility,
    intellect,
    maxHp,
    maxMana,
    damageMin,
    damageMax,
    armor,
    hpRegenPerSec,
  };
}

export function getDamageReductionPercent(armor: number): number {
  const safe = Math.max(0, armor);
  return Math.round(((safe * 0.06) / (1 + safe * 0.06)) * 100);
}

export function getAttackTypeDescription(attackType: AttackType): string {
  switch (attackType) {
    case 'Héroe':
      return 'Los ataques del héroe causan daño completo a la mayoría de unidades y un daño reducido a la Armadura fortificada.';
    case 'Normal':
      return 'Los ataques normales infligen daño adicional contra Armadura media y daño reducido contra Armadura fortificada.';
    case 'Perforador':
      return 'Los ataques perforadores causan daño adicional contra Armadura ligera y Sin armadura, pero reducido contra Armadura pesada y fortificada.';
    case 'Mágico':
      return 'Los ataques mágicos causan daño devastador contra Armadura pesada, pero reducido contra Armadura media, Héroes y estructuras.';
    case 'Asedio':
      return 'Los ataques de asedio causan daño masivo contra Armadura fortificada y estructuras, pero reducido contra héroes y armadura media.';
  }
}

export function getArmorTypeDescription(armorType: ArmorType): string {
  switch (armorType) {
    case 'Héroe':
      return 'Los héroes reciben daño reducido de los ataques perforadores, mágicos y de asedio. También reciben menos daño de los conjuros.';
    case 'Pesada':
      return 'La armadura pesada resiste mejor los golpes normales y perforadores, pero es muy vulnerable a los ataques mágicos.';
    case 'Media':
      return 'La armadura media ofrece buena defensa contra magia y proyectiles perforadores, pero recibe daño adicional de ataques normales.';
    case 'Ligera':
      return 'La armadura ligera protege frente a hechizos y golpes pesados, pero sufre daño extra frente a proyectiles perforadores.';
    case 'Fortificada':
      return 'La armadura fortificada reduce drásticamente el daño de infantería y proyectiles, pero es vulnerable al daño de asedio.';
    case 'Sin armadura':
      return 'Las unidades sin armadura reciben daño completo o adicional de la mayoría de los ataques físicos y mágicos.';
  }
}

export function getAttackArmorMultiplier(
  attackType: AttackType,
  armorType: ArmorType
): number {
  if (attackType === 'Héroe') {
    return armorType === 'Fortificada' ? 0.55 : 1;
  }
  if (attackType === 'Normal') {
    if (armorType === 'Media') return 1.35;
    if (armorType === 'Fortificada') return 0.65;
    return 1;
  }
  if (attackType === 'Perforador') {
    if (armorType === 'Ligera' || armorType === 'Sin armadura') return 1.45;
    if (armorType === 'Fortificada') return 0.45;
    if (armorType === 'Héroe') return 0.65;
    return 1;
  }
  if (attackType === 'Mágico') {
    if (armorType === 'Pesada') return 1.6;
    if (armorType === 'Fortificada') return 0.45;
    if (armorType === 'Héroe') return 0.65;
    if (armorType === 'Media') return 0.75;
    return 1;
  }
  if (attackType === 'Asedio') {
    if (armorType === 'Fortificada') return 1.5;
    if (armorType === 'Sin armadura') return 1.35;
    if (armorType === 'Héroe') return 0.6;
    return 0.9;
  }
  return 1;
}
