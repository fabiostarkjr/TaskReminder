'use strict';

const { Tray, Menu, nativeImage, app } = require('electron');
const { getTrayIcon } = require('./icons');

let tray = null;

function createTray(mainWindow, getIsQuitting, setIsQuitting) {
  let img = getTrayIcon();
  if (img.isEmpty()) {
    img = nativeImage.createFromBuffer(Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAQAAAC1+jfqAAAAH0lEQVR4AWMY+s/A8J+BgYGRgYGBgZGBgYGBgYEBAEC2Av0aFv3hAAAAAElFTkSuQmCC',
      'base64'
    ));
  }
  tray = new Tray(img);
  tray.setToolTip('Lembrete de Tarefas RSA');

  const menu = Menu.buildFromTemplate([
    { label: 'Abrir Lembrete de Tarefas RSA', click: () => { mainWindow.show(); mainWindow.focus(); } },
    { type: 'separator' },
    { label: 'Nova tarefa', click: () => {
        mainWindow.show(); mainWindow.focus();
        mainWindow.webContents.send('abrir-nova-tarefa');
    }},
    { type: 'separator' },
    { label: 'Sair', click: () => { setIsQuitting(true); app.quit(); } }
  ]);
  tray.setContextMenu(menu);
  tray.on('click', () => {
    if (mainWindow.isVisible()) mainWindow.hide();
    else { mainWindow.show(); mainWindow.focus(); }
  });

  return tray;
}

module.exports = { createTray };