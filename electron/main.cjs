const { app, BrowserWindow, Menu } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow = null;
let httpServer = null;

function resolveSeedSources(appRoot) {
  const resourcesBase = app.isPackaged ? process.resourcesPath : appRoot;
  const mapsFromResources = path.join(resourcesBase, 'Mapas');
  const assetsFromResources = path.join(resourcesBase, 'public', 'assets');

  return {
    mapsDir: fs.existsSync(mapsFromResources)
      ? mapsFromResources
      : path.join(appRoot, 'Mapas'),
    assetsDir: fs.existsSync(assetsFromResources)
      ? assetsFromResources
      : path.join(appRoot, 'public', 'assets'),
  };
}

function seedUserDataOnce(userDataDir, sourceRoots) {
  fs.mkdirSync(userDataDir, { recursive: true });
  const markerFile = path.join(userDataDir, '.avantasia-seeded-v1');
  const targetMaps = path.join(userDataDir, 'Mapas');
  const targetAssets = path.join(userDataDir, 'public', 'assets');

  const needsSeed =
    !fs.existsSync(markerFile) ||
    !fs.existsSync(targetMaps) ||
    !fs.existsSync(targetAssets);

  if (!needsSeed) {
    return;
  }

  if (fs.existsSync(sourceRoots.mapsDir)) {
    fs.cpSync(sourceRoots.mapsDir, targetMaps, {
      recursive: true,
      force: false,
      errorOnExist: false,
    });
  } else {
    fs.mkdirSync(targetMaps, { recursive: true });
  }

  if (fs.existsSync(sourceRoots.assetsDir)) {
    fs.mkdirSync(path.dirname(targetAssets), { recursive: true });
    fs.cpSync(sourceRoots.assetsDir, targetAssets, {
      recursive: true,
      force: false,
      errorOnExist: false,
    });
  } else {
    fs.mkdirSync(targetAssets, { recursive: true });
  }

  fs.writeFileSync(markerFile, new Date().toISOString(), 'utf-8');
}

function createMainWindow(port) {
  Menu.setApplicationMenu(null);

  const win = new BrowserWindow({
    title: 'Avantasia',
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: '#030504',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.setMenu(null);

  win.once('ready-to-show', () => {
    win.show();
  });

  win.on('closed', () => {
    mainWindow = null;
  });

  win.loadURL(`http://127.0.0.1:${port}`);
  return win;
}

async function bootstrap() {
  const appRoot = path.resolve(__dirname, '..');
  const userDataDir = app.getPath('userData');
  const seedSources = resolveSeedSources(appRoot);

  seedUserDataOnce(userDataDir, seedSources);

  if (!process.env.NODE_ENV) {
    process.env.NODE_ENV = app.isPackaged ? 'production' : 'development';
  }
  process.env.AVANTASIA_DATA_DIR = userDataDir;
  process.env.AVANTASIA_DIST_DIR = path.join(appRoot, 'dist');
  process.env.AVANTASIA_NO_AUTOSTART = '1';

  const serverEntry = path.join(appRoot, 'dist-server', 'server.cjs');
  const { startServer } = require(serverEntry);
  const started = await startServer({ port: 0, host: '127.0.0.1' });
  httpServer = started.server;

  mainWindow = createMainWindow(started.port);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    bootstrap().catch((err) => {
      console.error('Error al iniciar Avantasia en Electron:', err);
      app.quit();
    });
  });

  app.on('window-all-closed', () => {
    if (httpServer) {
      httpServer.close();
      httpServer = null;
    }
    app.quit();
  });

  app.on('before-quit', () => {
    if (httpServer) {
      httpServer.close();
      httpServer = null;
    }
  });
}
