'use strict';

const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const path = require('path');

const db = require('./database');
const logger = require('./logger');
const autolaunch = require('./autolaunch');
const { createTray } = require('./tray');
const { getAppIconPath } = require('./icons');
const scheduler = require('./scheduler');
const exportMod = require('./export');
const { setRendererPronto, fecharJanelaNotificacao, broadcastUpdate, setMainWindow } = require('./notification');

let mainWindow = null;
let isQuitting = false;
let tray = null;

const startHidden = process.argv.some((a) => ['--tray-only', '--hidden'].includes(a));

function syncAutoLaunch() {
  const cfg = db.obterConfig();
  return autolaunch.sync(!!cfg.auto_start);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#0f172a',
    icon: getAppIconPath(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  Menu.setApplicationMenu(null);
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => {
    if (!startHidden) mainWindow.show();
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function registrarIPC() {
  ipcMain.handle('tarefas:listar', (_e, filtros) => db.listarTarefas(filtros || {}));
  ipcMain.handle('tarefas:obter', (_e, id) => db.obterTarefa(id));
  ipcMain.handle('tarefas:criar', (_e, t) => {
    logger.log('info', `Criando tarefa: ${t?.titulo || '(sem título)'}`);
    const criada = db.criarTarefa(t);
    scheduler.tick();
    return criada;
  });
  ipcMain.handle('tarefas:criarLote', (_e, lista) => {
    logger.log('info', `Criando ${lista?.length || 0} tarefas em lote`);
    const criadas = db.criarTarefasEmLote(lista);
    scheduler.tick();
    return criadas;
  });
  ipcMain.handle('tarefas:atualizar', (_e, { id, t }) => {
    const atualizada = db.atualizarTarefa(id, t);
    scheduler.tick();
    return atualizada;
  });
  ipcMain.handle('tarefas:excluir', (_e, id) => db.excluirTarefa(id));
  ipcMain.handle('tarefas:concluir', (_e, id) => {
    const r = db.concluirTarefa(id);
    broadcastUpdate();
    return r;
  });
  ipcMain.handle('tarefas:adiar', (_e, { id, min }) => {
    const t = db.adiarTarefa(id, min);
    scheduler.tick();
    broadcastUpdate();
    return t;
  });
  ipcMain.handle('tarefas:ignorarHoje', (_e, id) => {
    const r = db.ignorarHoje(id);
    broadcastUpdate();
    return r;
  });
  ipcMain.handle('tarefas:duplicar', (_e, id) => db.duplicarTarefa(id));
  ipcMain.handle('categorias:listar', () => db.listarCategorias());
  ipcMain.handle('categorias:criar', (_e, nome) => db.criarCategoria(nome));
  ipcMain.handle('estatisticas', () => db.estatisticas());
  ipcMain.handle('config:obter', () => db.obterConfig());
  ipcMain.handle('config:salvar', async (_e, cfg) => {
    const salvo = db.salvarConfig(cfg);
    syncAutoLaunch();
    scheduler.start(mainWindow);
    scheduler.startInterval();
    return salvo;
  });
  ipcMain.handle('config:autoStartStatus', () => ({
    configurado: !!db.obterConfig().auto_start,
    registrado: autolaunch.isEnabled(),
    disponivel: autolaunch.canRegisterAutoStart()
  }));
  ipcMain.handle('historico:listar', () => db.listarHistorico());
  ipcMain.handle('backup:criar', () => exportMod.backup());
  ipcMain.handle('backup:restaurar', async () => {
    const r = await exportMod.restaurar();
    if (r && r.ok && r.reiniciar) {
      scheduler.stop();
      fecharJanelaNotificacao();
      isQuitting = true;
      app.relaunch();
      app.exit(0);
    }
    return r;
  });
  ipcMain.handle('export', (_e, formato) => exportMod.exportar(formato));
  ipcMain.handle('notif:fechar', () => { fecharJanelaNotificacao(); });
  ipcMain.handle('notif:abrir', (_e, id) => {
    fecharJanelaNotificacao();
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send('abrir-tarefa', id);
    }
    broadcastUpdate();
  });
  ipcMain.handle('app:sair', () => { isQuitting = true; app.quit(); });
  ipcMain.handle('som:testar', () => {
    const { tocarSomNaJanela } = require('./som');
    return { ok: tocarSomNaJanela(mainWindow, true) };
  });
  ipcMain.on('renderer:ready', () => {
    setRendererPronto();
    setMainWindow(mainWindow);
    exportMod.setMainWindow(mainWindow);
    scheduler.startInterval();
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.setName('Lembrete de Tarefas RSA');
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.rsa.lembretedetarefas');
  }

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    const userData = app.getPath('userData');
    logger.init(userData);
    db.init(userData);
    registrarIPC();
    createWindow();
    setMainWindow(mainWindow);
    exportMod.setMainWindow(mainWindow);
    tray = createTray(mainWindow, () => isQuitting, (v) => { isQuitting = v; });
    syncAutoLaunch();
    scheduler.start(mainWindow);
    logger.log('info', startHidden ? 'App iniciado em segundo plano (bandeja)' : 'App iniciado');

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    scheduler.stop();
    fecharJanelaNotificacao();
  });
  app.on('window-all-closed', () => { /* mantém vivo na bandeja */ });
}