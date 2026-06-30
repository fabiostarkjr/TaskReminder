'use strict';

const fs = require('fs');
const path = require('path');

let logFile = null;

function init(userDataPath) {
  const dir = path.join(userDataPath, 'logs');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const dia = new Date().toISOString().slice(0, 10);
  logFile = path.join(dir, `app-${dia}.log`);
}

function log(nivel, msg) {
  const linha = `[${new Date().toISOString()}] [${nivel.toUpperCase()}] ${msg}\n`;
  try { if (logFile) fs.appendFileSync(logFile, linha); } catch {}
  // eslint-disable-next-line no-console
  console.log(linha.trim());
}

module.exports = { init, log };