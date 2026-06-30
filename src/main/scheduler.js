'use strict';

const { powerMonitor } = require('electron');
const db = require('./database');
const { mostrarPopup } = require('./notification');
const { log } = require('./logger');

let timer = null;
let mainWindowRef = null;
let powerBound = false;
let intervaloMs = 30000;

function tick() {
  try {
    const lista = db.tarefasParaNotificar();
    if (lista.length) log('info', `Lembretes pendentes: ${lista.length}`);
    for (const t of lista) mostrarPopup(t, mainWindowRef);
  } catch (err) {
    log('error', `Scheduler erro: ${err.message}`);
  }
}

function bindPowerMonitor() {
  if (powerBound) return;
  powerBound = true;
  powerMonitor.on('resume', () => {
    log('info', 'Sistema retomou — verificando lembretes');
    tick();
  });
}

function start(mainWindow) {
  mainWindowRef = mainWindow;
  stop();
  bindPowerMonitor();
  const cfg = db.obterConfig();
  intervaloMs = Math.max(15, (cfg && cfg.intervalo) || 30) * 1000;
}

function startInterval() {
  if (timer) { clearInterval(timer); timer = null; }
  tick();
  timer = setInterval(tick, intervaloMs);
  log('info', `Scheduler ativo (intervalo=${intervaloMs}ms)`);
}

function stop() {
  if (timer) { clearInterval(timer); timer = null; }
}

module.exports = { start, startInterval, stop, tick };
