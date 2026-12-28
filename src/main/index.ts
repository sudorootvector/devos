import path from 'path';
import { app, BrowserWindow, session } from 'electron';
import { logger } from './logger';
import { closeDatabase, initDatabase } from './store/database';
import { ensureSampleProject } from './services/projects';
import { ensureDefaultSqliteConnection } from './services/databaseStudio';
import { ensureBuiltinSnippets } from './services/snippets';
import { stopAllProcesses } from './services/codeStudio';
import { registerIpcHandlers } from './ipc/register';

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'DevOS — The Unified Developer Environment',
    backgroundColor: '#0b0e14',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Restrict navigation away from the app bundle
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://') && !url.startsWith('http://localhost:5173')) {
      event.preventDefault();
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  const userData = app.getPath('userData');
  logger.init(userData);
  logger.info('main', 'Starting DevOS', { version: app.getVersion(), userData });

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self' 'unsafe-inline' data: http://localhost:* http://127.0.0.1:*; img-src 'self' data: https:; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; frame-src http://localhost:* http://127.0.0.1:*;",
        ],
      },
    });
  });

  await initDatabase(userData);
  ensureSampleProject();
  ensureDefaultSqliteConnection();
  ensureBuiltinSnippets();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  stopAllProcesses();
  closeDatabase();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopAllProcesses();
  closeDatabase();
});

process.on('uncaughtException', (err) => {
  logger.error('main', 'Uncaught exception', { message: err.message, stack: err.stack });
});

process.on('unhandledRejection', (reason) => {
  logger.error('main', 'Unhandled rejection', { reason: String(reason) });
});
