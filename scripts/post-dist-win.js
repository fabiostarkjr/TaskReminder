'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const staging = path.join(root, 'release-staging');
const release = path.join(root, 'release');

if (!fs.existsSync(staging)) {
  console.error('Pasta release-staging não encontrada. Build pode ter falhado.');
  process.exit(1);
}

fs.mkdirSync(release, { recursive: true });

const copiar = [];
for (const nome of fs.readdirSync(staging)) {
  if (/\.(exe|blockmap|yml|yaml)$/i.test(nome)) {
    copiar.push(nome);
  }
}

for (const nome of copiar) {
  fs.copyFileSync(path.join(staging, nome), path.join(release, nome));
}

const setup = copiar.find((n) => n.endsWith('.exe'));
if (setup) {
  console.log(`Instalador: release\\${setup}`);
  console.log(`App portable: release-staging\\win-unpacked\\Lembrete de Tarefas RSA.exe`);
} else {
  console.warn('Nenhum instalador .exe encontrado em release-staging.');
}
