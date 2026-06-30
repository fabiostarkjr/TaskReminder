'use strict';

const path = require('path');
const { BrowserWindow, screen } = require('electron');
const db = require('./database');
const { log } = require('./logger');
const { getAppIconPath } = require('./icons');

let mainWindowRef = null;
let notifWindow = null;
let notifClosingAllowed = false;
const filaNotif = [];

function setMainWindow(win) {
  mainWindowRef = win;
}

function serializarTarefa(tarefa) {
  return {
    id: tarefa.id,
    titulo: tarefa.titulo,
    descricao: tarefa.descricao || '',
    observacao: tarefa.observacao || '',
    categoria: tarefa.categoria,
    prioridade: tarefa.prioridade,
    data: tarefa.data,
    hora: tarefa.hora,
    cor: tarefa.cor
  };
}

function broadcastUpdate() {
  if (mainWindowRef && !mainWindowRef.isDestroyed()) {
    mainWindowRef.webContents.send('tarefas-atualizadas');
  }
}

function fecharJanelaNotificacao() {
  if (notifWindow && !notifWindow.isDestroyed()) {
    notifClosingAllowed = true;
    notifWindow.close();
  }
}

function processarFila() {
  if (filaNotif.length && (!notifWindow || notifWindow.isDestroyed())) {
    const proxima = filaNotif.shift();
    abrirJanelaNotificacao(proxima);
  }
}

function abrirJanelaNotificacao(payload) {
  if (notifWindow && !notifWindow.isDestroyed()) {
    filaNotif.push(payload);
    return;
  }

  const largura = 540;
  const altura = 480;
  const display = screen.getPrimaryDisplay();
  const area = display.workArea;
  const x = Math.round(area.x + (area.width - largura) / 2);
  const y = Math.round(area.y + (area.height - altura) / 2);

  notifWindow = new BrowserWindow({
    width: largura,
    height: altura,
    x,
    y,
    show: false,
    frame: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    title: 'Lembrete de Tarefas RSA',
    backgroundColor: '#1e293b',
    icon: getAppIconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload-notif.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  notifWindow.setMenu(null);

  notifWindow.webContents.once('did-finish-load', () => {
    if (!notifWindow || notifWindow.isDestroyed()) return;
    notifWindow.show();
    notifWindow.focus();
    const cfg = db.obterConfig();
    notifWindow.webContents.send('exibir-lembrete', {
      ...payload,
      tocarSom: !!(cfg && cfg.som)
    });
    db.marcarNotificado(payload.id);
    log('info', `Lembrete exibido: ${payload.titulo}`);
  });

  notifWindow.on('closed', () => {
    notifWindow = null;
    notifClosingAllowed = false;
    processarFila();
  });

  notifWindow.on('close', (e) => {
    if (!notifClosingAllowed) e.preventDefault();
  });

  notifWindow.loadFile(path.join(__dirname, '..', 'renderer', 'notificacao.html'));
}

function mostrarPopup(tarefa, mainWindow) {
  if (mainWindow) setMainWindow(mainWindow);
  abrirJanelaNotificacao(serializarTarefa(tarefa));
}

function setRendererPronto() {
  /* mantido por compatibilidade — lembretes usam janela própria */
}

module.exports = {
  mostrarPopup,
  broadcastUpdate,
  setRendererPronto,
  fecharJanelaNotificacao,
  setMainWindow
};
