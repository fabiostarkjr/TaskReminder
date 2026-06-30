'use strict';

const { app } = require('electron');
const { execFileSync } = require('child_process');
const logger = require('./logger');

const STARTUP_ARGS = ['--tray-only'];
const REG_RUN = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const APP_RUN_KEY = 'com.rsa.lembretedetarefas';

/** Entradas criadas por versões antigas (auto-launch / caminhos errados). */
const LEGACY_RUN_KEYS = [
  'TaskReminder RSA',
  'Lembrete de Tarefas',
  'Lembrete de Tarefas RSA',
  'electron',
  'electron.app.Electron',
  'electron.app.TaskReminder RSA',
  'electron.app.Lembrete de Tarefas',
  'electron.app.Lembrete de Tarefas RSA',
  'com.rsa.taskreminder'
];

function canRegisterAutoStart() {
  return app.isPackaged;
}

function isDevElectronPath(exePath) {
  if (!exePath) return false;
  const normalized = String(exePath).toLowerCase().replace(/\\/g, '/');
  return normalized.includes('/node_modules/electron/');
}

function deleteRunKey(name) {
  try {
    execFileSync('reg', ['delete', REG_RUN, '/v', name, '/f'], { stdio: 'ignore' });
    logger.log('info', `auto-start: entrada removida (${name})`);
    return true;
  } catch {
    return false;
  }
}

function removeLegacyStartupEntries() {
  if (process.platform !== 'win32') return;
  for (const name of LEGACY_RUN_KEYS) {
    deleteRunKey(name);
  }
}

/** Remove registro que aponta para electron.exe de desenvolvimento (sem o app). */
function removeDevElectronStartupEntries() {
  if (process.platform !== 'win32') return;

  try {
    const output = execFileSync('reg', ['query', REG_RUN, '/v', APP_RUN_KEY], { encoding: 'utf8' });
    if (isDevElectronPath(output)) {
      deleteRunKey(APP_RUN_KEY);
    }
  } catch {
    /* chave não existia */
  }
}

function loginSettings(openAtLogin) {
  if (!canRegisterAutoStart()) {
    return { openAtLogin: false };
  }
  return {
    openAtLogin,
    path: process.execPath,
    args: STARTUP_ARGS
  };
}

function isEnabled() {
  if (!canRegisterAutoStart()) return false;
  return app.getLoginItemSettings(loginSettings(true)).openAtLogin;
}

function sync(enabled) {
  const desejado = !!enabled && canRegisterAutoStart();

  if (process.platform === 'win32') {
    removeLegacyStartupEntries();
    removeDevElectronStartupEntries();
  }

  if (!canRegisterAutoStart() && enabled) {
    logger.log('warn', 'auto-start: ignorado em modo desenvolvimento (use o instalador para início com o Windows)');
  }

  app.setLoginItemSettings(loginSettings(desejado));
  const atual = app.getLoginItemSettings(loginSettings(true)).openAtLogin;

  if (desejado && !atual) {
    logger.log('warn', 'auto-start: não foi possível registrar início com o Windows');
    return false;
  }
  if (desejado) {
    logger.log('info', `auto-start: ativo (${process.execPath} ${STARTUP_ARGS.join(' ')})`);
  } else {
    logger.log('info', 'auto-start: desativado');
  }
  return atual === desejado;
}

module.exports = { sync, isEnabled, STARTUP_ARGS, canRegisterAutoStart };
