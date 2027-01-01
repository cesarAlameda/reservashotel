const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { toOrigin, isExposed } = require('./address.cjs');

/**
 * A window onto a ReservaHotel server. The screens come from the server, so this client never has to be
 * updated to match it and there is nothing of the hotel stored here beyond the session cookie.
 */
const SETUP = path.join(__dirname, 'setup.html');
const settingsFile = () => path.join(app.getPath('userData'), 'servers.json');
let window;
/** The server on screen, or null while the setup page is. */
let current = null;

function readSettings() {
  try {
    const { main, other } = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    return { main: toOrigin(main ?? ''), other: toOrigin(other ?? '') };
  } catch {
    return { main: null, other: null };
  }
}

async function answers(origin) {
  try {
    const r = await fetch(`${origin}/api/v1/public/server`, { signal: AbortSignal.timeout(5000) });
    return r.ok && (await r.json()).app === 'reservahotel';
  } catch {
    return false;
  }
}

/** Tries the main address first and the other one when it does not answer, for instance away from the hotel. */
async function connect() {
  const { main, other } = readSettings();
  for (const origin of [main, other]) {
    if (origin && (await answers(origin))) {
      current = origin;
      await window.loadURL(`${origin}/app`).catch(() => showSetup('down'));
      return true;
    }
  }
  return false;
}

async function showSetup(problem = '') {
  current = null;
  await window.loadFile(SETUP, { query: { problem } });
}

function createWindow() {
  window = new BrowserWindow({
    width: 1360, height: 860, minWidth: 380, minHeight: 560, show: false, backgroundColor: '#faf9f6', title: 'ReservaHotel',
    // `plugins` is the built-in PDF viewer, for invoices. The spell checker would download dictionaries from the internet.
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, plugins: true, spellcheck: false },
  });
  window.once('ready-to-show', () => window.show());
  const { webContents } = window;

  const outside = (url) => {
    if (/^(https?|mailto|tel):/.test(url)) shell.openExternal(url);
  };
  const inside = (url) => current !== null && (url.startsWith(`${current}/`) || url.startsWith(`blob:${current}/`));
  webContents.on('will-navigate', (event, url) => {
    if (!inside(url)) {
      event.preventDefault();
      outside(url);
    }
  });
  webContents.setWindowOpenHandler(({ url }) => {
    // The app opens an empty window and then puts the PDF in it.
    if (url === '' || url === 'about:blank' || inside(url)) {
      return { action: 'allow', overrideBrowserWindowOptions: { width: 960, height: 1000, autoHideMenuBar: true, backgroundColor: '#ffffff', webPreferences: { preload: undefined } } };
    }
    outside(url);
    return { action: 'deny' };
  });
  webContents.on('did-create-window', (child) => {
    child.webContents.on('will-navigate', (event, url) => {
      if (!inside(url)) event.preventDefault();
    });
    child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
  webContents.session.setPermissionRequestHandler((_, permission, done) => done(permission === 'clipboard-sanitized-write'));
}

// Only the setup page may read or change the addresses; the pages of a server may not.
const fromSetup = (event) => event.senderFrame?.url.startsWith('file:') && current === null;
ipcMain.handle('settings:read', (event) => (fromSetup(event) ? readSettings() : null));
ipcMain.handle('settings:save', async (event, typed) => {
  if (!fromSetup(event)) return null;
  const main = toOrigin(String(typed.main));
  const other = toOrigin(String(typed.other));
  if (!main) return { field: 'main', problem: 'invalid' };
  if (String(typed.other).trim() && !other) return { field: 'other', problem: 'invalid' };
  const exposed = [main, other].filter((o) => o && isExposed(o));
  if (exposed.length) {
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning', buttons: ['Volver', 'Usarla igualmente'], defaultId: 0, cancelId: 0,
      message: 'Esa dirección no está cifrada', detail: `${exposed.join('\n')}\n\nLa contraseña y los datos de los huéspedes viajarían por internet a la vista. Use una dirección https.`,
    });
    if (response === 0) return { field: exposed[0] === main ? 'main' : 'other', problem: '' };
  }
  fs.writeFileSync(settingsFile(), JSON.stringify({ main, other }, null, 2));
  return (await connect()) ? null : { field: 'main', problem: 'down' };
});

function menu() {
  const template = [
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'Servidor', submenu: [{ label: 'Volver a conectar', accelerator: 'F5', click: async () => (await connect()) || showSetup('down') }, { label: 'Cambiar de servidor…', click: () => showSetup() }, { type: 'separator' }, { role: 'quit', label: 'Salir' }] },
    { role: 'editMenu', label: 'Editar' },
    { label: 'Ver', submenu: [{ role: 'zoomIn', label: 'Ampliar' }, { role: 'zoomOut', label: 'Reducir' }, { role: 'resetZoom', label: 'Tamaño normal' }, { role: 'togglefullscreen', label: 'Pantalla completa' }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(async () => {
    menu();
    createWindow();
    if (!(await connect())) await showSetup(readSettings().main ? 'down' : '');
  });
}
