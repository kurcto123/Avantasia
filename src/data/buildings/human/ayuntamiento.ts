import type { BuildingDefinition } from '../../../types/gameDefs';

export const ayuntamiento: BuildingDefinition = {
  id: 'ayuntamiento',
  raceKey: 'HUMAN',
  kind: 'base',
  name: 'Ayuntamiento',
  raceTag: 'Humano',
  hp: 1550,
  armor: 5,
  armorType: 'Fortificada',
  costGold: 385,
  costLumber: 160,
  buildTimeSec: 10,
  supplyProvided: 10,
  trainsUnitIds: ['obrero_humano'],
  hotkey: 'Q',
  description:
    'Edificio principal del Alba de Plata. Entrena Obreros y almacena oro y madera.',
  assets: {
    portraitKey: 'images/portraits/buildings/ayuntamiento',
    textureKey: 'images/textures/buildings/ayuntamiento',
  },
};
