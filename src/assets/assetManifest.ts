import { useEffect, useState } from 'react';
import type { BuildingDefinition, UnitDefinition } from '../types/gameData';

interface AssetManifestResponse {
  baseUrl?: string;
  files?: string[];
}

const IMAGE_EXTS = ['.png', '.jpg', '.jpeg'] as const;
const AUDIO_EXTS = ['.mp3'] as const;
const MODEL_EXTS = ['.glb', '.gltf'] as const;

let manifestLoaded = false;
let manifestPromise: Promise<void> | null = null;
let manifestVersion = 0;

// Map lowercase relative path -> actual relative path under /assets
const availableFilesMap = new Map<string, string>();
const listeners = new Set<() => void>();

// Preloaded HTMLImageElement cache for 60FPS HTML5 Canvas rendering
const canvasImageCache = new Map<string, HTMLImageElement>();

function notifyListeners(): void {
  manifestVersion += 1;
  for (const fn of listeners) {
    fn();
  }
}

export async function loadAssetManifest(force = false): Promise<void> {
  if (typeof window === 'undefined') return;
  if (manifestLoaded && !force) return;
  if (manifestPromise && !force) return manifestPromise;

  manifestPromise = (async () => {
    try {
      const res = await fetch('/api/assets-manifest', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as AssetManifestResponse;
      availableFilesMap.clear();
      if (Array.isArray(data.files)) {
        for (const rel of data.files) {
          const clean = String(rel).replace(/^\/+/, '').replace(/\\/g, '/');
          availableFilesMap.set(clean.toLowerCase(), clean);
        }
      }
      manifestLoaded = true;
      notifyListeners();
    } catch {
      // Safe fallback to procedural/vector graphics & Web Audio
    } finally {
      manifestPromise = null;
    }
  })();

  return manifestPromise;
}

export function subscribeAssetManifest(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAvailableAssetFiles(): string[] {
  return Array.from(availableFilesMap.values());
}

/**
 * Resolves a list of candidate relative paths (e.g. "images/icons/actions/mover")
 * or explicit public URLs (e.g. "/assets/aistudio/image_a2d7721c.png").
 */
export function resolveImageUrl(candidates: readonly string[]): string | null {
  for (const raw of candidates) {
    if (!raw) continue;
    if (
      raw.startsWith('/') ||
      raw.startsWith('data:') ||
      raw.startsWith('http://') ||
      raw.startsWith('https://')
    ) {
      return raw;
    }
    const clean = raw.replace(/^\/+/, '').replace(/\\/g, '/');
    const hasExt = /\.(png|jpe?g)$/i.test(clean);
    if (hasExt) {
      const hit = availableFilesMap.get(clean.toLowerCase());
      if (hit) return `/assets/${hit}`;
      continue;
    }
    for (const ext of IMAGE_EXTS) {
      const hit = availableFilesMap.get(`${clean}${ext}`.toLowerCase());
      if (hit) return `/assets/${hit}`;
    }
  }
  return null;
}

/**
 * Resolves a candidate .mp3 path relative to /assets (e.g. "audio/sfx/ui/click").
 */
export function resolveAudioUrl(relativeBaseOrFile: string): string | null {
  if (!relativeBaseOrFile) return null;
  const clean = relativeBaseOrFile.replace(/^\/+/, '').replace(/\\/g, '/');
  if (/\.mp3$/i.test(clean)) {
    const hit = availableFilesMap.get(clean.toLowerCase());
    return hit ? `/assets/${hit}` : null;
  }
  for (const ext of AUDIO_EXTS) {
    const hit = availableFilesMap.get(`${clean}${ext}`.toLowerCase());
    if (hit) return `/assets/${hit}`;
  }
  return null;
}

/**
 * Resolves a candidate Blender .glb/.gltf model path relative to /assets
 * (e.g. "models/characters/rey_caido"). Returns null when not on disk (zero 404s).
 */
export function resolveModelUrl(relativeBaseOrFile: string): string | null {
  if (!relativeBaseOrFile) return null;
  const clean = relativeBaseOrFile.replace(/^\/+/, '').replace(/\\/g, '/');
  if (/\.(glb|gltf)$/i.test(clean)) {
    const hit = availableFilesMap.get(clean.toLowerCase());
    return hit ? `/assets/${hit}` : null;
  }
  for (const ext of MODEL_EXTS) {
    const hit = availableFilesMap.get(`${clean}${ext}`.toLowerCase());
    if (hit) return `/assets/${hit}`;
  }
  return null;
}

export function useAssetManifestVersion(): number {
  const [version, setVersion] = useState(manifestVersion);

  useEffect(() => {
    void loadAssetManifest();
    return subscribeAssetManifest(() => {
      setVersion(manifestVersion);
    });
  }, []);

  return version;
}

export function useImageAsset(candidates: readonly string[]): string | null {
  const version = useAssetManifestVersion();
  void version;
  return resolveImageUrl(candidates);
}

export function preloadBattlefieldImages(onLoaded?: () => void): void {
  const loadOne = (url: string) => {
    if (canvasImageCache.has(url)) return;
    const img = new Image();
    img.onload = () => {
      onLoaded?.();
    };
    img.src = url;
    canvasImageCache.set(url, img);
  };

  for (const rel of availableFilesMap.values()) {
    if (
      rel.startsWith('images/textures/') &&
      /\.(png|jpe?g)$/i.test(rel)
    ) {
      loadOne(`/assets/${rel}`);
    }
  }
}

export function getLoadedCanvasImage(
  candidates: readonly string[]
): HTMLImageElement | null {
  const url = resolveImageUrl(candidates);
  if (!url) return null;
  let img = canvasImageCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    canvasImageCache.set(url, img);
  }
  if (img.complete && img.naturalWidth > 0) {
    return img;
  }
  return null;
}

// === Typed path helpers matching public/assets/README_ASSETS.txt ===

export function getBackdropCandidates(): string[] {
  return [
    'images/backgrounds/menu_principal',
    '/assets/aistudio/image_a2d7721c.png',
  ];
}

export function getCampaignBackgroundCandidates(): string[] {
  return ['images/backgrounds/campana_fondo'];
}

export function getCampaignActImageCandidates(actIndex: number): string[] {
  return [`images/campaign/acto_${actIndex + 1}`];
}

export function getCampaignCinematicImageCandidates(
  actNumber: number,
  sceneNumber: number,
  bundledFallback?: string
): string[] {
  const list = [
    `images/campaign/acto_${actNumber}_escena_${sceneNumber}`,
    `images/campaign/escena_${sceneNumber}`,
  ];
  if (bundledFallback) {
    list.push(bundledFallback);
  }
  return list;
}

export function getActionIconCandidates(actionKey: string): string[] {
  return [`images/icons/actions/${actionKey}`];
}

export function getResourceIconCandidates(
  resource: 'oro' | 'madera' | 'comida' | 'dia' | 'noche'
): string[] {
  return [`images/icons/resources/${resource}`];
}

export function getItemIconCandidates(itemId: string): string[] {
  return [`images/icons/items/${itemId}`];
}

export function getMedalIconCandidates(medalId: string): string[] {
  return [`images/icons/medals/${medalId}`];
}

export function getUnitPortraitCandidates(def: UnitDefinition): string[] {
  const folder =
    def.role === 'critter'
      ? 'neutral'
      : def.raceKey === 'UNDEAD'
      ? 'undead'
      : 'human';
  return [`images/portraits/${folder}/${def.id}`];
}

export function getBuildingPortraitCandidates(
  def: BuildingDefinition
): string[] {
  return [`images/portraits/buildings/${def.id}`];
}

export function getUnitTextureCandidates(unitDefId: string): string[] {
  return [`images/textures/units/${unitDefId}`];
}

export function getBuildingTextureCandidates(buildingDefId: string): string[] {
  return [`images/textures/buildings/${buildingDefId}`];
}

export function getTerrainTextureCandidates(name: 'terreno_valdris' | 'arbol' | 'tocon'): string[] {
  return [`images/textures/terrain/${name}`];
}

export function getMineTextureCandidates(): string[] {
  return ['images/textures/buildings/mina_oro'];
}

export function getMinePortraitCandidates(): string[] {
  return ['images/portraits/neutral/mina_oro'];
}

export function getCursorCandidates(
  name:
    | 'cursor_normal'
    | 'cursor_hover'
    | 'cursor_disabled'
    | 'cursor_objetivo_amarillo'
    | 'cursor_objetivo_verde'
    | 'cursor_objetivo_rojo'
    | 'cursor_objetivo_celeste'
    | 'cursor_borde_flecha'
): string[] {
  return [`images/cursors/${name}`];
}

export function getHudTextureCandidates(name: 'pergamino_logros'): string[] {
  return [`images/hud/${name}`];
}

export function getCryptTextureCandidates(
  name: 'piedra_suelo' | 'piedra_muros' | 'madera_cajas'
): string[] {
  return [`images/textures/crypt/${name}`];
}
