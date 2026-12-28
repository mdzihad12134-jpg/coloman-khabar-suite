'use strict';

const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');

const PORT = 4170;
let mainWindow = null;

function ensureLocalServer() {
  const userDataDir = path.join(app.getPath('userData'), 'ck-data');
  fs.mkdirSync(userDataDir, { recursive: true });
  process.env.CK_DATA_DIR = userDataDir;
  process.env.PORT = String(PORT);

  const serverPath = app.isPackaged
    ? path.join(process.resourcesPath, 'web', 'server.js')
    : path.join(__dirname, '..', 'web', 'server.js');

  try {
    require(serverPath);
  } catch (err) {
    console.error('Failed to start embedded server:', err);
  }
}

function waitForServer(retries = 25) {
  return new Promise((resolve) => {
    const attempt = (left) => {
      const req = http.get(`http://127.0.0.1:${PORT}/api/info`, (res) => {
        res.resume();
        resolve(true);
      });
      req.on('error', () => {
        if (left <= 0) return resolve(false);
        setTimeout(() => attempt(left - 1), 200);
      });
    };
    attempt(retries);
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 920,
    minHeight: 640,
    backgroundColor: '#0C0E13',
    title: 'চলমান খবর সন্দ্বীপ — স্টুডিও',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://localhost') || url.startsWith('http://127.0.0.1')) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  await waitForServer();
  mainWindow.loadURL(`http://localhost:${PORT}`);
}

const menuTemplate = [
  {
    label: 'চলমান খবর',
    submenu: [
      { label: 'হোম', click: () => mainWindow?.loadURL(`http://localhost:${PORT}/`) },
      { label: 'লাইভ ক্যামেরা', click: () => mainWindow?.loadURL(`http://localhost:${PORT}/?page=cam&sub=news`) },
      { label: 'খেলা লাইভ', click: () => mainWindow?.loadURL(`http://localhost:${PORT}/?page=cam&sub=sports`) },
      { label: 'ফটোকার্ড স্টুডিও', click: () => mainWindow?.loadURL(`http://localhost:${PORT}/?page=studio&sub=photocard`) },
      { type: 'separator' },
      { role: 'reload', label: 'রিলোড' },
      { role: 'quit', label: 'বন্ধ করুন' }
    ]
  }
];

app.whenReady().then(() => {
  ensureLocalServer();
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
