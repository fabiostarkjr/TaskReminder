'use strict';

/**
 * Testa exportação PDF com dados reais do banco (sem diálogo).
 * Uso: npx electron scripts/test-export-pdf-full.js
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const db = require('../src/main/database');
const { exportarPdfTarefas } = require('../src/main/pdf-tarefas');

const tmpDir = path.join(os.tmpdir(), `pdf-full-${Date.now()}`);
fs.mkdirSync(tmpDir, { recursive: true });
db.init(tmpDir);

const samples = [
  { titulo: 'teste de reinicialização', descricao: 'Descrição com acentuação çãõ', observacao: 'Obs', categoria: 'Trabalho', prioridade: 'Normal', data: '2026-06-29', hora: '09:50', status: 'Pendente', repeticao: 'Todo mês', cor: '#00FF40', favorito: 1, tags: 'teste,rsa' },
  { titulo: 'Tarefa ★ emoji', descricao: 'Linha 1\nLinha 2', categoria: 'Projetos RSA', prioridade: 'Urgente', data: '2026-06-29', hora: '10:00', status: 'Pendente', repeticao: 'Uma vez', cor: '#ef4444' }
];

for (const t of samples) db.criarTarefa(t);

const out = path.join(tmpDir, 'relatorio.pdf');
const tarefas = db.listarTarefas();

exportarPdfTarefas(out, tarefas)
  .then(() => {
    const size = fs.statSync(out).size;
    console.log('OK', size, out);
    process.exit(size > 1000 ? 0 : 1);
  })
  .catch((err) => {
    console.error('FAIL', err);
    process.exit(1);
  });
