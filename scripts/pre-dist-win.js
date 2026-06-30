'use strict';

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const stagingDir = path.join(__dirname, '..', 'release-staging');
const winUnpacked = path.join(stagingDir, 'win-unpacked');

function sleep(ms) {
  execSync(`powershell -NoProfile -Command "Start-Sleep -Milliseconds ${ms}"`, { stdio: 'ignore' });
}

function killApp() {
  for (const img of ['Lembrete de Tarefas RSA.exe', 'Lembrete de Tarefas.exe', 'TaskReminder RSA.exe', 'electron.exe']) {
    try {
      execSync(`taskkill /F /IM "${img}" /T`, { stdio: 'ignore' });
    } catch {
      /* processo não estava em execução */
    }
  }
}

function limparStaging() {
  if (!fs.existsSync(winUnpacked)) return;

  for (let tentativa = 1; tentativa <= 5; tentativa++) {
    try {
      fs.rmSync(winUnpacked, { recursive: true, force: true });
      return;
    } catch {
      if (tentativa === 5) break;
      sleep(1500);
    }
  }

  const backup = path.join(stagingDir, `win-unpacked-old-${Date.now()}`);
  try {
    fs.renameSync(winUnpacked, backup);
    console.warn(`Pasta bloqueada; renomeada para ${path.basename(backup)}`);
  } catch (err) {
    console.error('');
    console.error('Erro: release-staging\\win-unpacked está em uso.');
    console.error('Feche o Lembrete de Tarefas RSA e tente novamente.');
    console.error('');
    process.exit(1);
  }
}

killApp();
sleep(500);
limparStaging();
