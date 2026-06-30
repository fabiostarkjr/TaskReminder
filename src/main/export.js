'use strict';

const fs = require('fs');
const path = require('path');
const { dialog, app, shell } = require('electron');
const db = require('./database');
const { exportarPdfTarefas } = require('./pdf-tarefas');
const { log } = require('./logger');

let mainWindowRef = null;

function setMainWindow(win) {
  mainWindowRef = win;
}

const FILTROS = {
  csv: [{ name: 'CSV', extensions: ['csv'] }],
  xlsx: [{ name: 'Excel', extensions: ['xlsx'] }],
  pdf: [{ name: 'PDF', extensions: ['pdf'] }]
};

function garantirExtensao(filePath, ext) {
  const e = ext.startsWith('.') ? ext : `.${ext}`;
  if (path.extname(filePath).toLowerCase() === e.toLowerCase()) return filePath;
  return filePath + e;
}

function pastaPadraoExportacao() {
  try {
    return app.getPath('documents');
  } catch {
    return undefined;
  }
}

async function escolherDestino(formato) {
  const ext = formato.toLowerCase();
  const nome = `tarefas-${new Date().toISOString().slice(0, 10)}.${ext}`;
  const docs = pastaPadraoExportacao();
  const defaultPath = docs ? path.join(docs, nome) : nome;

  const opts = {
    title: `Exportar para ${ext.toUpperCase()}`,
    defaultPath,
    filters: FILTROS[ext] || [{ name: 'Arquivo', extensions: [ext] }],
    buttonLabel: 'Salvar'
  };

  const janela = mainWindowRef && !mainWindowRef.isDestroyed() ? mainWindowRef : null;
  if (janela) {
    if (!janela.isVisible()) janela.show();
    janela.focus();
    return dialog.showSaveDialog(janela, opts);
  }
  return dialog.showSaveDialog(opts);
}

function verificarArquivoGravado(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error('O arquivo não foi criado no disco');
  }
  const size = fs.statSync(filePath).size;
  if (size <= 0) {
    throw new Error('O arquivo exportado ficou vazio');
  }
  return size;
}

async function exportar(formato) {
  const ext = String(formato || '').toLowerCase();
  if (!FILTROS[ext]) return { ok: false, erro: 'Formato de exportação desconhecido' };

  try {
    const tarefas = db.listarTarefas();
    const { canceled, filePath } = await escolherDestino(ext);
    if (canceled || !filePath) return { ok: false, cancelado: true };

    const destino = garantirExtensao(filePath, ext);
    const dir = path.dirname(destino);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    if (ext === 'csv') {
      const headers = ['id', 'titulo', 'descricao', 'categoria', 'prioridade', 'data', 'hora', 'repeticao', 'status'];
      const linhas = [headers.join(';')].concat(
        tarefas.map((t) => headers.map((h) => `"${String(t[h] ?? '').replace(/"/g, '""')}"`).join(';'))
      );
      fs.writeFileSync(destino, linhas.join('\n'), 'utf8');
    } else if (ext === 'xlsx') {
      const ExcelJS = require('exceljs');
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Tarefas');
      ws.columns = [
        { header: 'ID', key: 'id', width: 6 },
        { header: 'Título', key: 'titulo', width: 30 },
        { header: 'Descrição', key: 'descricao', width: 40 },
        { header: 'Categoria', key: 'categoria', width: 14 },
        { header: 'Prioridade', key: 'prioridade', width: 12 },
        { header: 'Data', key: 'data', width: 12 },
        { header: 'Hora', key: 'hora', width: 8 },
        { header: 'Repetição', key: 'repeticao', width: 14 },
        { header: 'Status', key: 'status', width: 12 }
      ];
      ws.addRows(tarefas);
      ws.getRow(1).font = { bold: true };
      await wb.xlsx.writeFile(destino);
    } else if (ext === 'pdf') {
      await exportarPdfTarefas(destino, tarefas);
    }

    const size = verificarArquivoGravado(destino);
    log('info', `Exportação ${ext.toUpperCase()}: ${destino} (${size} bytes)`);
    if (ext === 'pdf') {
      try { shell.showItemInFolder(destino); } catch { /* ignore */ }
    }
    return { ok: true, filePath: destino };
  } catch (err) {
    log('error', `Exportação ${ext}: ${err.message}`);
    return { ok: false, erro: err.message || String(err) };
  }
}

async function backup() {
  const { canceled, filePath } = await dialog.showSaveDialog(
    mainWindowRef && !mainWindowRef.isDestroyed() ? mainWindowRef : undefined,
    {
      title: 'Backup do banco',
      defaultPath: path.join(
        pastaPadraoExportacao() || '',
        `lembrete-tarefas-backup-${new Date().toISOString().slice(0, 10)}.db`
      ),
      filters: [{ name: 'SQLite', extensions: ['db'] }]
    }
  );
  if (canceled || !filePath) return { ok: false };
  try {
    await db.criarBackup(filePath);
    return { ok: true, filePath };
  } catch (err) {
    return { ok: false, erro: err.message };
  }
}

async function restaurar() {
  const { canceled, filePaths } = await dialog.showOpenDialog(
    mainWindowRef && !mainWindowRef.isDestroyed() ? mainWindowRef : undefined,
    {
      title: 'Restaurar backup',
      properties: ['openFile'],
      filters: [{ name: 'SQLite', extensions: ['db'] }]
    }
  );
  if (canceled || !filePaths || !filePaths[0]) return { ok: false };
  try {
    db.restaurarDe(filePaths[0]);
    return { ok: true, filePath: filePaths[0], reiniciar: true };
  } catch (err) {
    return { ok: false, erro: err.message };
  }
}

module.exports = { exportar, backup, restaurar, setMainWindow };
