// DUST ROAD desktop wrapper, Microsoft Store version: one window, fullscreen-able, links open in the system browser
const { app, BrowserWindow, shell, Menu, ipcMain } = require('electron');
const path = require('path'), fs = require('fs/promises');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('force_high_performance_gpu');
// the game runs in a frame so that fullscreen survives a level change; the page looks for DustRoadFrames before it does that
app.commandLine.appendSwitch('allow-file-access-from-files');
app.userAgentFallback += ' DustRoadFrames';
// (the reg write that picks the fast graphics card in the download version has no effect inside a Store package, so it is left out)
if (!app.requestSingleInstanceLock()) app.quit();
function create() {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 1024, minHeight: 600, backgroundColor: '#05060a', title: 'DUST ROAD: Zombie Escape',
    autoHideMenuBar: true, icon: path.join(__dirname, 'game', 'icon.png'),
    webPreferences: { backgroundThrottling: false, contextIsolation: true, preload: path.join(__dirname, 'preload.js') },
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (/^https?:/.test(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.on('will-frame-navigate', (e) => { if (!e.isMainFrame && !e.url.startsWith('file:') && e.url !== 'about:blank') { e.preventDefault(); if (/^https?:/.test(e.url)) shell.openExternal(e.url); } });
  win.on('page-title-updated', (e) => e.preventDefault());
  // F11 toggles fullscreen
  win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadFile(path.join(__dirname, 'game', 'index.html'));
}
app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
// screenshot key P: the game hands over a PNG, it lands in "Dust Road Screenshots" on the desktop (made when missing)
ipcMain.handle('shot', async (e, name, data) => {
  if (!/^dust-road-[\d-]+\.png$/.test(name)) throw new Error('bad file name');
  const dir = path.join(app.getPath('desktop'), 'Dust Road Screenshots');
  await fs.mkdir(dir, { recursive: true }); await fs.writeFile(path.join(dir, name), Buffer.from(data));
});
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
