import type { BuildingDefinition } from '../../../types/gameDefs';

export const ziguratNecrotico: BuildingDefinition = {
  id: 'zigurat_necrotico',
  raceKey: 'UNDEAD',
  kind: 'supply',
  name: 'Zigurat Necrótico',
  raceTag: 'Muerto viviente',
  hp: 600,
  armor: 3,
  armorType: 'Fortificada',
  costGold: 120,
  costLumber: 35,
  buildTimeSec: 5,
  supplyProvided: 10,
  trainsUnitIds: [],
  hotkey: 'W',
  description:
    'Estructura espiritual que incrementa el límite de comida del ejército (+10 de capacidad).',
  assets: {
    portraitKey: 'images/portraits/buildings/zigurat_necrotico',
    textureKey: 'images/textures/buildings/zigurat_necrotico',
  },
};
