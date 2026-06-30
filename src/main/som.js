'use strict';

const db = require('./database');

function somHabilitado(forcar = false) {
  if (forcar) return true;
  const cfg = db.obterConfig();
  return !!(cfg && cfg.som);
}

/** Dispara reprodução na janela principal (botão Testar som). */
function tocarSomNaJanela(win, forcar = false) {
  if (!win || win.isDestroyed() || !somHabilitado(forcar)) return false;
  win.webContents.send('tocar-som-notificacao');
  return true;
}

module.exports = { tocarSomNaJanela, somHabilitado };
