import type { BuildingDefinition } from '../../../types/gameDefs';

export const criptaHueso: BuildingDefinition = {
  id: 'cripta_hueso',
  raceKey: 'UNDEAD',
  kind: 'barracks',
  name: 'Cripta de Hueso',
  raceTag: 'Muerto viviente',
  hp: 1150,
  armor: 4,
  armorType: 'Fortificada',
  costGold: 160,
  costLumber: 60,
  buildTimeSec: 7,
  supplyProvided: 0,
  trainsUnitIds: ['guerrero_esqueletico', 'mago_peste'],
  hotkey: 'R',
  description:
    'Cuartel necrótico que entrena Guerreros Esqueléticos (cuerpo a cuerpo) y Magos de Peste (a distancia).',
  assets: {
    portraitKey: 'images/portraits/buildings/cripta_hueso',
    textureKey: 'images/textures/buildings/cripta_hueso',
  },
};
