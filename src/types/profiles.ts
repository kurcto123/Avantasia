export interface PlayerProfile {
  id: string;
  name: string;
  createdAt: string;
  campaignProgress: string;
}

export type SinglePlayerView =
  | 'LOAD_GAME'
  | 'REPLAYS'
  | 'CUSTOM_CAMPAIGN';

export type MultiplayerPanelMode = 'BROWSE' | 'CREATE_GAME' | 'LOAD_GAME';

export interface LanMatch {
  id: string;
  name: string;
  host: string;
  playersCurrent: number;
  playersMax: number;
  mapName: string;
  mapSize: string;
  tileset: string;
  gameSpeed: 'Lenta' | 'Normal' | 'Rápida';
  seed: number;
}

const PROFILES_KEY = 'avantasia_profiles_v1';
const ACTIVE_PROFILE_KEY = 'avantasia_active_profile_v1';

export function loadProfiles(): PlayerProfile[] {
  try {
    const raw = window.localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PlayerProfile[]) : [];
  } catch {
    return [];
  }
}

export function saveProfiles(profiles: PlayerProfile[]): void {
  try {
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveProfileId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_PROFILE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveProfileId(id: string | null): void {
  try {
    if (id) {
      window.localStorage.setItem(ACTIVE_PROFILE_KEY, id);
    } else {
      window.localStorage.removeItem(ACTIVE_PROFILE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export const INITIAL_LAN_MATCHES: LanMatch[] = [
  {
    id: 'lan-1',
    name: 'Trono de Hueso 2v2',
    host: 'LordMalakor',
    playersCurrent: 3,
    playersMax: 4,
    mapName: 'Tierras Desoladas de Valdris',
    mapSize: 'Mediano (128×128)',
    tileset: 'Necrópolis Sombría',
    gameSpeed: 'Rápida',
    seed: 1,
  },
  {
    id: 'lan-2',
    name: 'Duelo Necrótico 1v1',
    host: 'Vaelen_RTS',
    playersCurrent: 1,
    playersMax: 2,
    mapName: 'Bosque Maldito de Umbra',
    mapSize: 'Pequeño (96×96)',
    tileset: 'Bosque Marchito',
    gameSpeed: 'Rápida',
    seed: 2,
  },
  {
    id: 'lan-3',
    name: 'Alianza vs Legión',
    host: 'ArchimagoKael',
    playersCurrent: 5,
    playersMax: 6,
    mapName: 'Ciudadela Flotante de Morkar',
    mapSize: 'Grande (160×160)',
    tileset: 'Bastión Abisal',
    gameSpeed: 'Normal',
    seed: 3,
  },
];
