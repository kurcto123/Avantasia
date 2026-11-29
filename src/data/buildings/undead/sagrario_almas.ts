import type { BuildingDefinition } from '../../../types/gameDefs';

export const sagrarioAlmas: BuildingDefinition = {
  id: 'sagrario_almas',
  raceKey: 'UNDEAD',
  kind: 'altar',
  name: 'Sagrario de las Almas',
  raceTag: 'Muerto viviente',
  hp: 900,
  armor: 4,
  armorType: 'Fortificada',
  costGold: 180,
  costLumber: 50,
  buildTimeSec: 7,
  supplyProvided: 0,
  trainsUnitIds: ['rey_caido'],
  hotkey: 'E',
  description:
    "Altar sombrío donde se invoca al héroe Ner'farian, El Rey Caído, para liderar tus legiones.",
  assets: {
    portraitKey: 'images/portraits/buildings/sagrario_almas',
    textureKey: 'images/textures/buildings/sagrario_almas',
  },
};
