import type { BuildingDefinition } from '../../../types/gameDefs';

export const necropolisMenor: BuildingDefinition = {
  id: 'necropolis_menor',
  raceKey: 'UNDEAD',
  kind: 'base',
  name: 'Necrópolis Menor',
  raceTag: 'Muerto viviente',
  hp: 1500,
  armor: 5,
  armorType: 'Fortificada',
  costGold: 380,
  costLumber: 150,
  buildTimeSec: 10,
  supplyProvided: 10,
  trainsUnitIds: ['obrero_esqueletico'],
  hotkey: 'Q',
  description:
    'Construcción base de los Muertos Vivientes. Entrena Obreros Esqueléticos y recibe oro y madera.',
  assets: {
    portraitKey: 'images/portraits/buildings/necropolis_menor',
    textureKey: 'images/textures/buildings/necropolis_menor',
  },
};
