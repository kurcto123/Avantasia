import type { BuildingDefinition } from '../../../types/gameDefs';

export const altarLuz: BuildingDefinition = {
  id: 'altar_luz',
  raceKey: 'HUMAN',
  kind: 'altar',
  name: 'Altar de la Luz',
  raceTag: 'Humano',
  hp: 900,
  armor: 4,
  armorType: 'Fortificada',
  costGold: 180,
  costLumber: 50,
  buildTimeSec: 7,
  supplyProvided: 0,
  trainsUnitIds: ['paladin'],
  hotkey: 'E',
  description:
    'Santuario sagrado donde se invoca al héroe Paladín para comandar el Alba de Plata.',
  assets: {
    portraitKey: 'images/portraits/buildings/altar_luz',
    textureKey: 'images/textures/buildings/altar_luz',
  },
};
