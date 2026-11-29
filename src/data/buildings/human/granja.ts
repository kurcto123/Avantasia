import type { BuildingDefinition } from '../../../types/gameDefs';

export const granja: BuildingDefinition = {
  id: 'granja',
  raceKey: 'HUMAN',
  kind: 'supply',
  name: 'Granja',
  raceTag: 'Humano',
  hp: 550,
  armor: 3,
  armorType: 'Fortificada',
  costGold: 80,
  costLumber: 20,
  buildTimeSec: 5,
  supplyProvided: 8,
  trainsUnitIds: [],
  hotkey: 'W',
  description:
    'Provee sustento a tus tropas e incrementa el límite de comida del ejército (+8 de capacidad).',
  assets: {
    portraitKey: 'images/portraits/buildings/granja',
    textureKey: 'images/textures/buildings/granja',
  },
};
