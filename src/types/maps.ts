export type MapFolder = 'ROOT' | 'DOWNLOADED';

export interface GameMap {
  id: string;
  fileName: string;
  name: string;
  folder: MapFolder;
  maxPlayers: number;
  proposedPlayers: string;
  mapSize: 'Pequeño' | 'Mediano' | 'Grande';
  tileset: string;
  description: string;
  seed: number;
  builtIn?: boolean;
  cornerMines?: number;
}

export type VisibilityOption =
  | 'Predeterminado'
  | 'Ocultar terreno'
  | 'Mapa explorado'
  | 'Siempre visible';

export type ObserverOption =
  | 'Sin observadores'
  | 'Observadores tras derrota'
  | 'Observadores completos'
  | 'Árbitros';

export interface AdvancedMatchOptions {
  lockTeams: boolean;
  teamsTogether: boolean;
  fullSharedUnitControl: boolean;
  randomRaces: boolean;
  randomHero: boolean;
  observers: ObserverOption;
  visibility: VisibilityOption;
}

export const DEFAULT_ADVANCED_OPTIONS: AdvancedMatchOptions = {
  lockTeams: true,
  teamsTogether: true,
  fullSharedUnitControl: false,
  randomRaces: false,
  randomHero: false,
  observers: 'Sin observadores',
  visibility: 'Predeterminado',
};

export type RaceOption =
  | 'Aleatorio'
  | 'Muertos Vivientes'
  | 'Humanos'
  | 'Enanos'
  | 'Elfos';

export type FactionOption =
  | 'Aleatoria'
  | 'Ejército del Rey Caído'
  | 'Alba de Plata'
  | 'Clanes de Hierro'
  | 'Vigías del Crepúsculo';

export const RACE_FACTIONS: Record<RaceOption, FactionOption[]> = {
  Aleatorio: ['Aleatoria'],
  'Muertos Vivientes': ['Ejército del Rey Caído'],
  Humanos: ['Alba de Plata'],
  Enanos: ['Clanes de Hierro'],
  Elfos: ['Vigías del Crepúsculo'],
};

export type SlotController =
  | 'Jugador'
  | 'Ordenador (normal)'
  | 'Ordenador (fácil)'
  | 'Ordenador (cruel)'
  | 'Abierto'
  | 'Cerrado';

export interface PlayerColorOption {
  id: string;
  label: string;
  hex: string;
}

export const PLAYER_COLORS: PlayerColorOption[] = [
  { id: 'red', label: 'Rojo', hex: '#dc2626' },
  { id: 'blue', label: 'Azul', hex: '#2563eb' },
  { id: 'teal', label: 'Turquesa', hex: '#14b8a6' },
  { id: 'purple', label: 'Púrpura', hex: '#9333ea' },
  { id: 'yellow', label: 'Dorado', hex: '#eab308' },
  { id: 'orange', label: 'Naranja', hex: '#ea580c' },
  { id: 'green', label: 'Esmeralda', hex: '#22c55e' },
  { id: 'pink', label: 'Carmesí', hex: '#ec4899' },
];

export interface MatchPlayerSlot {
  slotIndex: number;
  isHuman: boolean;
  controller: SlotController;
  name: string;
  race: RaceOption;
  faction: FactionOption;
  team: number;
  colorId: string;
  handicap: number; // 100, 90, 80, 70, 60, 50
}

export const FALLBACK_MAPS: GameMap[] = [
  {
    id: 'map-bahia-valdris',
    fileName: 'bahia_de_valdris.json',
    name: 'Bahía de Valdris',
    folder: 'ROOT',
    maxPlayers: 2,
    proposedPlayers: '1v1',
    mapSize: 'Mediano',
    tileset: 'Necrópolis Sombría',
    description:
      'Mapa de prueba con 4 minas de oro ubicadas en las cuatro esquinas del valle. Reúne oro y madera con tus obreros, erige tu base, invoca a tu héroe y domina Bahía de Valdris.',
    seed: 11,
    builtIn: true,
    cornerMines: 4,
  },
  {
    id: 'map-colinas-plaga',
    fileName: 'colinas_de_la_plaga.json',
    name: 'Colinas de la Plaga',
    folder: 'ROOT',
    maxPlayers: 4,
    proposedPlayers: '2v2',
    mapSize: 'Mediano',
    tileset: 'Bosque Marchito',
    description:
      'Dos pasos elevados dominan un valle cubierto de esporas esmeralda. Controlar las minas de esencia del centro decide el ritmo de la contienda.',
    seed: 22,
    builtIn: true,
  },
  {
    id: 'map-isla-eclipse',
    fileName: 'isla_del_eclipse.json',
    name: 'Isla del Eclipse',
    folder: 'ROOT',
    maxPlayers: 6,
    proposedPlayers: '3v3',
    mapSize: 'Grande',
    tileset: 'Bastión Abisal',
    description:
      'Seis ciudadelas convergen en torno a un cráter obelisco donde la magia necrótica amplifica los asedios prolongados entre grandes alianzas.',
    seed: 33,
    builtIn: true,
  },
  {
    id: 'map-santuario-ceniza',
    fileName: 'santuario_de_ceniza.json',
    name: 'Santuario de Ceniza',
    folder: 'DOWNLOADED',
    maxPlayers: 2,
    proposedPlayers: '1v1',
    mapSize: 'Pequeño',
    tileset: 'Forja Abisal',
    description:
      'Un santuario personalizado erigido sobre grietas volcánicas. Ideal para duelos rápidos con rutas de flanqueo estrechas y alta densidad de recursos.',
    seed: 44,
    builtIn: false,
  },
];

const LOCAL_MAPS_KEY = 'avantasia_custom_maps_cache_v3';

export function loadLocalCachedMaps(): GameMap[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_MAPS_KEY);
    if (!raw) return FALLBACK_MAPS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as GameMap[])
      : FALLBACK_MAPS;
  } catch {
    return FALLBACK_MAPS;
  }
}

export function saveLocalCachedMaps(maps: GameMap[]): void {
  try {
    window.localStorage.setItem(LOCAL_MAPS_KEY, JSON.stringify(maps));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchGameMaps(): Promise<GameMap[]> {
  try {
    const res = await fetch('/api/maps');
    if (!res.ok) throw new Error('HTTP error');
    const data = (await res.json()) as { maps?: GameMap[] };
    if (Array.isArray(data.maps)) {
      saveLocalCachedMaps(data.maps);
      return data.maps;
    }
  } catch {
    // Fall back to local cache when running static build without Express
  }
  return loadLocalCachedMaps();
}

export async function createGameMapOnDisk(input: {
  name: string;
  folder: MapFolder;
  maxPlayers: number;
  mapSize: 'Pequeño' | 'Mediano' | 'Grande';
  tileset: string;
  description: string;
}): Promise<GameMap> {
  const half = Math.max(1, Math.floor(input.maxPlayers / 2));
  const payload = {
    ...input,
    proposedPlayers: `${half}v${half}`,
  };

  try {
    const res = await fetch('/api/maps', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as { map: GameMap };
      return data.map;
    }
  } catch {
    // Offline/static fallback below
  }

  return {
    id: `map-local-${Date.now().toString(36)}`,
    fileName: `${input.name.toLowerCase().replace(/\s+/g, '_')}.json`,
    name: input.name,
    folder: input.folder,
    maxPlayers: input.maxPlayers,
    proposedPlayers: `${half}v${half}`,
    mapSize: input.mapSize,
    tileset: input.tileset,
    description: input.description,
    seed: Math.floor(Math.random() * 900) + 10,
    builtIn: false,
  };
}

export async function deleteGameMapOnDisk(id: string): Promise<void> {
  try {
    await fetch(`/api/maps/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // Offline/static fallback handled in client state
  }
}
