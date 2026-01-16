const { app, BrowserWindow, shell } = require('electron');
const http = require('http');
const path = require('path');

const N8N_URL = 'http://localhost:5678';
const MAX_RETRIES = 60;
const RETRY_INTERVAL = 1000;

let mainWindow = null;
let connected = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    icon: path.join(__dirname, 'icon.png'),
    title: 'n8n'
  });

  mainWindow.setMenuBarVisibility(false);

  // Handle external links - open in default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(N8N_URL)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Show loading page first
  mainWindow.loadFile(path.join(__dirname, 'loading.html'));
  waitForN8n(0);
}

function waitForN8n(retries) {
  if (connected) return;

  if (retries >= MAX_RETRIES) {
    console.error('n8n service not available after maximum retries');
    if (mainWindow) {
      mainWindow.loadFile(path.join(__dirname, 'error.html'));
    }
    return;
  }

  console.log(`Checking for n8n... (attempt ${retries + 1}/${MAX_RETRIES})`);

  const req = http.get(N8N_URL, (res) => {
    if (connected) return;

    if (res.statusCode === 200 || res.statusCode === 302) {
      connected = true;
      console.log('n8n is ready, loading interface...');
      if (mainWindow) {
        mainWindow.loadURL(N8N_URL);
      }
    } else {
      setTimeout(() => waitForN8n(retries + 1), RETRY_INTERVAL);
    }
  });

  req.on('error', () => {
    if (!connected) {
      setTimeout(() => waitForN8n(retries + 1), RETRY_INTERVAL);
    }
  });

  req.setTimeout(5000, () => {
    req.destroy();
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});
