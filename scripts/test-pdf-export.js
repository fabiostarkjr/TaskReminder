'use strict';

const path = require('path');
const os = require('os');
const fs = require('fs');
const { exportarPdfTarefas } = require('../src/main/pdf-tarefas');

const tmp = path.join(os.tmpdir(), 'test-export-lembrete.pdf');
const tarefas = [{
  titulo: 'Teste PDF',
  data: '2026-06-29',
  hora: '10:00',
  descricao: 'Descrição de teste',
  observacao: 'Obs',
  categoria: 'Trabalho',
  prioridade: 'Normal',
  status: 'Pendente',
  repeticao: 'Uma vez',
  cor: '#3b82f6'
}];

exportarPdfTarefas(tmp, tarefas)
  .then(() => {
    const size = fs.statSync(tmp).size;
    console.log('OK', size, tmp);
    process.exit(size > 0 ? 0 : 1);
  })
  .catch((err) => {
    console.error('FAIL', err);
    process.exit(1);
  });
