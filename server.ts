import express from 'express';
import fs from 'fs';
import type http from 'http';
import path from 'path';

export type MapFolder = 'ROOT' | 'DOWNLOADED';

export interface GameMapRecord {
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

const ROOT_DIR = process.cwd();
const DATA_DIR = process.env.AVANTASIA_DATA_DIR
  ? path.resolve(process.env.AVANTASIA_DATA_DIR)
  : ROOT_DIR;
const MAPS_ROOT = path.resolve(DATA_DIR, 'Mapas');
const MAPS_DOWNLOADED = path.resolve(MAPS_ROOT, 'Mapas descargados');
const PUBLIC_ASSETS_ROOT = (() => {
  const publicAssets = path.resolve(DATA_DIR, 'public', 'assets');
  const directAssets = path.resolve(DATA_DIR, 'assets');
  if (
    process.env.AVANTASIA_DATA_DIR &&
    fs.existsSync(directAssets) &&
    !fs.existsSync(publicAssets)
  ) {
    return directAssets;
  }
  return publicAssets;
})();
const DIST_DIR = process.env.AVANTASIA_DIST_DIR
  ? path.resolve(process.env.AVANTASIA_DIST_DIR)
  : path.resolve(ROOT_DIR, 'dist');

const ASSET_SUBDIRS = [
  'images/backgrounds',
  'images/campaign',
  'images/icons/actions',
  'images/icons/resources',
  'images/icons/items',
  'images/icons/medals',
  'images/portraits/undead',
  'images/portraits/human',
  'images/portraits/buildings',
  'images/portraits/neutral',
  'images/textures/terrain',
  'images/textures/units',
  'images/textures/buildings',
  'images/textures/crypt',
  'images/cursors',
  'images/hud',
  'models/environment',
  'models/characters',
  'models/props',
  'audio/music',
  'audio/ambient',
  'audio/sfx/ui',
  'audio/sfx/units',
  'audio/sfx/buildings',
];

function ensureMapDirectories(): void {
  if (!fs.existsSync(MAPS_ROOT)) {
    fs.mkdirSync(MAPS_ROOT, { recursive: true });
  }
  if (!fs.existsSync(MAPS_DOWNLOADED)) {
    fs.mkdirSync(MAPS_DOWNLOADED, { recursive: true });
  }
}

function ensureAssetDirectories(): void {
  for (const sub of ASSET_SUBDIRS) {
    const dir = path.resolve(PUBLIC_ASSETS_ROOT, sub);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

function scanAssetFiles(baseDir: string): string[] {
  const results: string[] = [];
  const allowedRoots = ['images', 'audio', 'models'];

  const walk = (absDir: string, relPrefix: string) => {
    if (!fs.existsSync(absDir)) return;
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      const abs = path.resolve(absDir, entry.name);
      if (entry.isDirectory()) {
        walk(abs, rel);
      } else if (entry.isFile() && /\.(png|jpe?g|mp3|glb|gltf)$/i.test(entry.name)) {
        results.push(rel.replace(/\\/g, '/'));
      }
    }
  };

  for (const rootName of allowedRoots) {
    walk(path.resolve(baseDir, rootName), rootName);
  }
  return results.sort();
}

function sanitizeSlug(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || `mapa_${Date.now()}`;
}

function normalizeMapRecord(
  raw: Record<string, unknown>,
  fileName: string,
  folder: MapFolder
): GameMapRecord {
  const name =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim()
      : fileName.replace(/\.(json|avmap)$/i, '');
  const maxPlayersRaw = Number(raw.maxPlayers);
  const maxPlayers =
    Number.isFinite(maxPlayersRaw) && maxPlayersRaw >= 2 && maxPlayersRaw <= 8
      ? Math.round(maxPlayersRaw)
      : 2;
  const half = Math.max(1, Math.floor(maxPlayers / 2));
  const proposedPlayers =
    typeof raw.proposedPlayers === 'string' && raw.proposedPlayers.trim()
      ? raw.proposedPlayers.trim()
      : `${half}v${half}`;
  const rawSize = raw.mapSize;
  const mapSize: 'Pequeño' | 'Mediano' | 'Grande' =
    rawSize === 'Pequeño' || rawSize === 'Mediano' || rawSize === 'Grande'
      ? rawSize
      : maxPlayers <= 2
      ? 'Pequeño'
      : maxPlayers <= 4
      ? 'Mediano'
      : 'Grande';

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `${folder.toLowerCase()}-${sanitizeSlug(fileName)}`,
    fileName,
    name,
    folder,
    maxPlayers,
    proposedPlayers,
    mapSize,
    tileset:
      typeof raw.tileset === 'string' && raw.tileset.trim()
        ? raw.tileset.trim()
        : 'Necrópolis Sombría',
    description:
      typeof raw.description === 'string' && raw.description.trim()
        ? raw.description.trim()
        : 'Mapa personalizado guardado en la carpeta del juego.',
    seed:
      typeof raw.seed === 'number' && Number.isFinite(raw.seed)
        ? raw.seed
        : Math.abs(
            name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 17)
          ),
    builtIn: Boolean(raw.builtIn),
    cornerMines:
      typeof raw.cornerMines === 'number' && Number.isFinite(raw.cornerMines)
        ? raw.cornerMines
        : undefined,
  };
}

function readMapsFromFolder(
  dirPath: string,
  folder: MapFolder
): GameMapRecord[] {
  if (!fs.existsSync(dirPath)) return [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const results: GameMapRecord[] = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!/\.(json|avmap)$/i.test(entry.name)) continue;
    const fullPath = path.resolve(dirPath, entry.name);
    try {
      const content = fs.readFileSync(fullPath, 'utf-8');
      const parsed = JSON.parse(content) as Record<string, unknown>;
      results.push(normalizeMapRecord(parsed, entry.name, folder));
    } catch {
      // Skip malformed files safely
    }
  }
  return results.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

function readAllMaps(): GameMapRecord[] {
  ensureMapDirectories();
  const rootMaps = readMapsFromFolder(MAPS_ROOT, 'ROOT');
  const downloadedMaps = readMapsFromFolder(MAPS_DOWNLOADED, 'DOWNLOADED');
  return [...rootMaps, ...downloadedMaps];
}

export interface StartedServer {
  app: express.Express;
  server: http.Server;
  port: number;
}

export async function startServer(options?: {
  port?: number;
  host?: string;
}): Promise<StartedServer> {
  ensureMapDirectories();
  ensureAssetDirectories();
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/assets-manifest', (_req, res) => {
    ensureAssetDirectories();
    const publicFiles = scanAssetFiles(PUBLIC_ASSETS_ROOT);
    const distAssetsRoot = path.resolve(DIST_DIR, 'assets');
    const distFiles = fs.existsSync(distAssetsRoot)
      ? scanAssetFiles(distAssetsRoot)
      : [];
    const files = Array.from(new Set([...publicFiles, ...distFiles])).sort();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      baseUrl: '/assets',
      files,
    });
  });

  app.get('/api/maps', (_req, res) => {
    const maps = readAllMaps();
    res.json({
      rootFolder: 'Mapas',
      downloadedFolder: 'Mapas descargados',
      maps,
    });
  });

  app.post('/api/maps', (req, res) => {
    ensureMapDirectories();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name =
      typeof body.name === 'string' ? body.name.trim().slice(0, 48) : '';
    if (!name) {
      res.status(400).json({ error: 'El nombre del mapa es obligatorio.' });
      return;
    }

    const folder: MapFolder =
      body.folder === 'DOWNLOADED' ? 'DOWNLOADED' : 'ROOT';
    const targetDir = folder === 'DOWNLOADED' ? MAPS_DOWNLOADED : MAPS_ROOT;

    const slug = sanitizeSlug(name);
    let fileName = `${slug}.json`;
    let counter = 2;
    while (fs.existsSync(path.resolve(targetDir, fileName))) {
      fileName = `${slug}_${counter}.json`;
      counter++;
    }

    const id = `map-${slug}-${Date.now().toString(36)}`;
    const record = normalizeMapRecord(
      {
        ...body,
        id,
        name,
        builtIn: false,
      },
      fileName,
      folder
    );

    const targetFile = path.resolve(targetDir, fileName);
    if (!targetFile.startsWith(targetDir + path.sep)) {
      res.status(400).json({ error: 'Ruta de mapa inválida.' });
      return;
    }

    fs.writeFileSync(targetFile, JSON.stringify(record, null, 2), 'utf-8');
    res.status(201).json({ map: record });
  });

  app.delete('/api/maps/:id', (req, res) => {
    ensureMapDirectories();
    const targetId = String(req.params.id ?? '').trim();
    if (!targetId) {
      res.status(400).json({ error: 'ID de mapa inválido.' });
      return;
    }

    const all = readAllMaps();
    const match = all.find((m) => m.id === targetId);
    if (!match) {
      res.status(404).json({ error: 'Mapa no encontrado en la carpeta Mapas.' });
      return;
    }

    const baseDir = match.folder === 'DOWNLOADED' ? MAPS_DOWNLOADED : MAPS_ROOT;
    const targetFile = path.resolve(baseDir, path.basename(match.fileName));
    if (!targetFile.startsWith(baseDir + path.sep)) {
      res.status(400).json({ error: 'Ruta de mapa inválida.' });
      return;
    }

    if (fs.existsSync(targetFile)) {
      fs.unlinkSync(targetFile);
    }
    res.json({ deletedId: targetId });
  });

  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use('/assets', express.static(PUBLIC_ASSETS_ROOT));
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  }

  const listenPort = options?.port ?? Number(process.env.PORT || 3000);
  const listenHost = options?.host ?? '0.0.0.0';

  const server = await new Promise<http.Server>((resolve, reject) => {
    const srv = app.listen(listenPort, listenHost, () => resolve(srv));
    srv.once('error', reject);
  });

  const address = server.address();
  const actualPort =
    typeof address === 'object' && address !== null ? address.port : listenPort;
  console.log(`Avantasia server running on http://${listenHost}:${actualPort}`);

  return { app, server, port: actualPort };
}

if (process.env.AVANTASIA_NO_AUTOSTART !== '1') {
  startServer().catch((err) => {
    console.error('Failed to start Avantasia server:', err);
    process.exit(1);
  });
}
