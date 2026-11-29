export type MenuScreen =
  | 'MAIN'
  | 'SINGLE_PLAYER'
  | 'CAMPAIGN'
  | 'CAMPAIGN_CINEMATIC'
  | 'CAMPAIGN_MAP_3D'
  | 'CUSTOM_SKIRMISH'
  | 'MULTIPLAYER'
  | 'OPTIONS'
  | 'MATCH_LOADING'
  | 'MATCH'
  | 'EXIT';

export type OptionsTab = 'GAMEPLAY' | 'VIDEO' | 'SOUND';

export type GameSpeed = 'Lenta' | 'Normal' | 'Rápida';
export type DisplayMode = 'Pantalla completa' | 'Sin bordes' | 'Ventana';
export type Quality3Level = 'Bajo' | 'Medio' | 'Alto';
export type ParticleDensity = Quality3Level;

export interface AvantasiaSettings {
  gameplay: {
    cameraScrollSpeed: number; // 10 - 100
    edgeScrolling: boolean;
    defaultGameSpeed: GameSpeed;
    alwaysShowHealthBars: boolean;
    autoSquadFormation: boolean;
    battleAlerts: boolean;
  };
  video: {
    displayMode: DisplayMode;
    resolution: string; // 'native' | '1280x720x32' | '1366x768x32' | '1600x900x32' | '1920x1080x32' | '2560x1440x32' | '3840x2160x32' | 'custom'
    customWidth: number;
    customHeight: number;
    modelDetail: Quality3Level;
    animationQuality: Quality3Level;
    textureQuality: Quality3Level;
    particleDensity: ParticleDensity;
    lightingQuality: Quality3Level;
    unitShadows: boolean;
    occlusion: boolean;
    spellDetail: Quality3Level;
    vsync: boolean;
    brightness: number; // 70 - 130 (Gamma)
    uiScale: number; // 85 - 115
  };
  sound: {
    sfxEnabled: boolean;
    sfxVolume: number; // 0 - 100
    musicEnabled: boolean;
    musicVolume: number; // 0 - 100
    ambientEnabled: boolean;
    ambientVolume: number; // 0 - 100
    unitSoundsEnabled: boolean;
    movementSoundsEnabled: boolean;
    environmentEffectsEnabled: boolean;
    subtitlesEnabled: boolean;
    backgroundAudio: boolean;
  };
}

export function getDetectedNativeResolution(): {
  width: number;
  height: number;
  label: string;
} {
  if (typeof window === 'undefined') {
    return { width: 1920, height: 1080, label: '1920x1080x32 (Actual)' };
  }
  const w = Math.max(800, Math.round(window.screen.width || window.innerWidth));
  const h = Math.max(600, Math.round(window.screen.height || window.innerHeight));
  return {
    width: w,
    height: h,
    label: `${w}x${h}x32 (Pantalla actual)`,
  };
}

export const DEFAULT_SETTINGS: AvantasiaSettings = {
  gameplay: {
    cameraScrollSpeed: 65,
    edgeScrolling: true,
    defaultGameSpeed: 'Normal',
    alwaysShowHealthBars: true,
    autoSquadFormation: true,
    battleAlerts: true,
  },
  video: {
    displayMode: 'Sin bordes',
    resolution: 'native',
    customWidth: 1700,
    customHeight: 1080,
    modelDetail: 'Alto',
    animationQuality: 'Alto',
    textureQuality: 'Alto',
    particleDensity: 'Alto',
    lightingQuality: 'Alto',
    unitShadows: true,
    occlusion: true,
    spellDetail: 'Alto',
    vsync: true,
    brightness: 100,
    uiScale: 100,
  },
  sound: {
    sfxEnabled: true,
    sfxVolume: 80,
    musicEnabled: true,
    musicVolume: 70,
    ambientEnabled: true,
    ambientVolume: 80,
    unitSoundsEnabled: true,
    movementSoundsEnabled: true,
    environmentEffectsEnabled: true,
    subtitlesEnabled: true,
    backgroundAudio: false,
  },
};

const STORAGE_KEY = 'avantasia_settings_v3';

export function loadSavedSettings(): AvantasiaSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<AvantasiaSettings>;
    return {
      gameplay: { ...DEFAULT_SETTINGS.gameplay, ...(parsed.gameplay ?? {}) },
      video: { ...DEFAULT_SETTINGS.video, ...(parsed.video ?? {}) },
      sound: { ...DEFAULT_SETTINGS.sound, ...(parsed.sound ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function persistSettings(settings: AvantasiaSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function settingsEqual(
  a: AvantasiaSettings,
  b: AvantasiaSettings
): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
