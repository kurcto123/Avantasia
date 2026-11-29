import type { BuildingDefinition } from '../../../types/gameDefs';

export const cuartel: BuildingDefinition = {
  id: 'cuartel',
  raceKey: 'HUMAN',
  kind: 'barracks',
  name: 'Cuartel',
  raceTag: 'Humano',
  hp: 1200,
  armor: 4,
  armorType: 'Fortificada',
  costGold: 160,
  costLumber: 60,
  buildTimeSec: 7,
  supplyProvided: 0,
  trainsUnitIds: ['soldado_raso', 'fusilero'],
  hotkey: 'R',
  description:
    'Cuartel humano donde se entrenan Soldados rasos (cuerpo a cuerpo) y Fusileros (a distancia).',
  assets: {
    portraitKey: 'images/portraits/buildings/cuartel',
    textureKey: 'images/textures/buildings/cuartel',
  },
};
