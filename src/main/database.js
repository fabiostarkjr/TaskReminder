'use strict';

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

let db = null;
let dbPath = null;
let userDataPathRef = null;

function init(userDataPath) {
  userDataPathRef = userDataPath;
  const dir = path.join(userDataPath, 'database');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  dbPath = path.join(dir, 'database.db');

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS tarefas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      descricao TEXT DEFAULT '',
      categoria TEXT DEFAULT 'Outros',
      prioridade TEXT DEFAULT 'Normal',
      data TEXT NOT NULL,
      hora TEXT NOT NULL,
      repeticao TEXT DEFAULT 'Uma vez',
      status TEXT DEFAULT 'Pendente',
      cor TEXT DEFAULT '#3b82f6',
      anexo TEXT DEFAULT '',
      observacao TEXT DEFAULT '',
      favorito INTEGER DEFAULT 0,
      tags TEXT DEFAULT '',
      notificado_em TEXT DEFAULT '',
      adiado_ate TEXT DEFAULT '',
      ignorado_em TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now','localtime')),
      updated_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS configuracoes (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      tema TEXT DEFAULT 'dark',
      idioma TEXT DEFAULT 'pt-BR',
      som INTEGER DEFAULT 1,
      auto_start INTEGER DEFAULT 1,
      minimizar_bandeja INTEGER DEFAULT 1,
      backup INTEGER DEFAULT 1,
      intervalo INTEGER DEFAULT 30
    );

    CREATE TABLE IF NOT EXISTS historico (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tarefa_id INTEGER,
      acao TEXT NOT NULL,
      detalhes TEXT DEFAULT '',
      data_hora TEXT DEFAULT (datetime('now','localtime'))
    );

    INSERT OR IGNORE INTO configuracoes (id) VALUES (1);
  `);

  migrarCategorias();
  migrarNotificacoesV2();

  return db;
}

function migrarCategorias() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categorias (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );
  `);

  const padrao = ['Trabalho', 'Pessoal', 'Financeiro', 'Estudo', 'Saúde', 'Outros'];
  const count = db.prepare('SELECT COUNT(*) AS c FROM categorias').get().c;
  if (count === 0) {
    const ins = db.prepare('INSERT INTO categorias (nome) VALUES (?)');
    for (const nome of padrao) ins.run(nome);
  }

  const orfas = db.prepare(`
    SELECT DISTINCT trim(categoria) AS nome FROM tarefas
    WHERE trim(categoria) != ''
      AND trim(categoria) NOT IN (SELECT nome FROM categorias)
  `).all();
  const insOrfa = db.prepare('INSERT OR IGNORE INTO categorias (nome) VALUES (?)');
  for (const row of orfas) insOrfa.run(row.nome);
}

function listarCategorias() {
  return db.prepare('SELECT nome FROM categorias ORDER BY nome COLLATE NOCASE').all().map((r) => r.nome);
}

function criarCategoria(nome) {
  const n = String(nome || '').trim();
  if (!n) throw new Error('Informe o nome da categoria');
  if (n.length > 40) throw new Error('Nome da categoria muito longo (máx. 40 caracteres)');
  try {
    db.prepare('INSERT INTO categorias (nome) VALUES (?)').run(n);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) throw new Error('Esta categoria já existe');
    throw err;
  }
  return listarCategorias();
}

function migrarNotificacoesV2() {
  try {
    db.exec('ALTER TABLE configuracoes ADD COLUMN notif_fix_v2 INTEGER DEFAULT 0');
  } catch { /* coluna já existe */ }
  const cfg = db.prepare('SELECT notif_fix_v2 FROM configuracoes WHERE id=1').get();
  if (cfg && cfg.notif_fix_v2) return;
  const hoje = hojeLocal();
  const hhmm = horaLocal();
  db.prepare(`
    UPDATE tarefas SET notificado_em = ''
    WHERE status = 'Pendente'
      AND data = ?
      AND hora <= ?
      AND notificado_em != ''
  `).run(hoje, hhmm);
  db.prepare('UPDATE configuracoes SET notif_fix_v2 = 1 WHERE id = 1').run();
}

function getDb() {
  if (!db) throw new Error('Database not initialized');
  return db;
}

function getDbPath() { return dbPath; }

function fecharConexao() {
  if (db) {
    try { db.close(); } catch { /* ignore */ }
    db = null;
  }
}

function removerArquivosWal() {
  if (!dbPath) return;
  for (const suf of ['-wal', '-shm']) {
    const aux = `${dbPath}${suf}`;
    if (fs.existsSync(aux)) fs.unlinkSync(aux);
  }
}

async function criarBackup(destPath) {
  const d = getDb();
  await d.backup(destPath);
}

function restaurarDe(origemPath) {
  if (!dbPath) throw new Error('Banco de dados não inicializado');
  if (!fs.existsSync(origemPath)) throw new Error('Arquivo de backup não encontrado');

  fecharConexao();
  removerArquivosWal();

  try {
    fs.copyFileSync(origemPath, dbPath);
  } catch (err) {
    if (userDataPathRef) init(userDataPathRef);
    throw err;
  }
}

function hojeLocal() {
  const d = new Date();
  return d.toLocaleDateString('sv-SE');
}

function horaLocal() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function localDateISO(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localTimeHM(d = new Date()) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ---------- Tarefas ----------
function listarTarefas(filtros = {}) {
  let sql = 'SELECT * FROM tarefas WHERE 1=1';
  const params = [];
  if (filtros.busca) {
    sql += ' AND (titulo LIKE ? OR descricao LIKE ? OR observacao LIKE ? OR tags LIKE ?)';
    const q = `%${filtros.busca}%`;
    params.push(q, q, q, q);
  }
  if (filtros.categoria) { sql += ' AND categoria = ?'; params.push(filtros.categoria); }
  if (filtros.prioridade) { sql += ' AND prioridade = ?'; params.push(filtros.prioridade); }
  if (filtros.status) { sql += ' AND status = ?'; params.push(filtros.status); }
  if (filtros.data) { sql += ' AND data = ?'; params.push(filtros.data); }
  if (filtros.dataInicio && filtros.dataFim) {
    sql += ' AND data BETWEEN ? AND ?';
    params.push(filtros.dataInicio, filtros.dataFim);
  }
  if (filtros.favorito) { sql += ' AND favorito = 1'; }
  sql += ' ORDER BY data ASC, hora ASC';
  return db.prepare(sql).all(...params);
}

function obterTarefa(id) {
  return db.prepare('SELECT * FROM tarefas WHERE id = ?').get(id);
}

function normalizarHora(hora) {
  if (!hora) return hora;
  const [h, m] = String(hora).split(':');
  return `${String(h).padStart(2, '0')}:${String(m ?? '0').padStart(2, '0')}`;
}

function criarTarefa(t) {
  const stmt = db.prepare(`
    INSERT INTO tarefas
      (titulo, descricao, categoria, prioridade, data, hora, repeticao, status, cor, anexo, observacao, favorito, tags)
    VALUES (@titulo, @descricao, @categoria, @prioridade, @data, @hora, @repeticao, @status, @cor, @anexo, @observacao, @favorito, @tags)
  `);
  const info = stmt.run({
    titulo: t.titulo,
    descricao: t.descricao || '',
    categoria: t.categoria || 'Outros',
    prioridade: t.prioridade || 'Normal',
    data: t.data,
    hora: normalizarHora(t.hora),
    repeticao: t.repeticao || 'Uma vez',
    status: t.status || 'Pendente',
    cor: t.cor || '#3b82f6',
    anexo: t.anexo || '',
    observacao: t.observacao || '',
    favorito: t.favorito ? 1 : 0,
    tags: t.tags || ''
  });
  registrarHistorico(info.lastInsertRowid, 'criada', t.titulo);
  return obterTarefa(info.lastInsertRowid);
}

function criarTarefasEmLote(lista) {
  if (!lista || !lista.length) return [];

  const stmt = db.prepare(`
    INSERT INTO tarefas
      (titulo, descricao, categoria, prioridade, data, hora, repeticao, status, cor, anexo, observacao, favorito, tags)
    VALUES (@titulo, @descricao, @categoria, @prioridade, @data, @hora, @repeticao, @status, @cor, @anexo, @observacao, @favorito, @tags)
  `);

  const criar = db.transaction((tarefas) => {
    const criadas = [];
    for (const t of tarefas) {
      const info = stmt.run({
        titulo: t.titulo,
        descricao: t.descricao || '',
        categoria: t.categoria || 'Outros',
        prioridade: t.prioridade || 'Normal',
        data: t.data,
        hora: normalizarHora(t.hora),
        repeticao: t.repeticao || 'Uma vez',
        status: t.status || 'Pendente',
        cor: t.cor || '#3b82f6',
        anexo: t.anexo || '',
        observacao: t.observacao || '',
        favorito: t.favorito ? 1 : 0,
        tags: t.tags || ''
      });
      registrarHistorico(info.lastInsertRowid, 'criada', t.titulo);
      criadas.push(obterTarefa(info.lastInsertRowid));
    }
    return criadas;
  });

  return criar(lista);
}

function atualizarTarefa(id, t) {
  const atual = obterTarefa(id);
  if (!atual) return null;
  const novo = { ...atual, ...t, id };
  novo.hora = normalizarHora(novo.hora);
  const reagendar = novo.status === 'Pendente'
    && (novo.data !== atual.data || novo.hora !== normalizarHora(atual.hora));
  if (reagendar) novo.notificado_em = '';

  db.prepare(`
    UPDATE tarefas SET
      titulo=@titulo, descricao=@descricao, categoria=@categoria, prioridade=@prioridade,
      data=@data, hora=@hora, repeticao=@repeticao, status=@status, cor=@cor,
      anexo=@anexo, observacao=@observacao, favorito=@favorito, tags=@tags,
      notificado_em=@notificado_em,
      updated_at=datetime('now','localtime')
    WHERE id=@id
  `).run({
    ...novo,
    favorito: novo.favorito ? 1 : 0
  });
  registrarHistorico(id, 'atualizada', novo.titulo);
  return obterTarefa(id);
}

function excluirTarefa(id) {
  const t = obterTarefa(id);
  db.prepare('DELETE FROM tarefas WHERE id = ?').run(id);
  if (t) registrarHistorico(id, 'excluida', t.titulo);
  return true;
}

function concluirTarefa(id) {
  const t = obterTarefa(id);
  if (!t) return null;
  db.prepare("UPDATE tarefas SET status='Concluida', updated_at=datetime('now','localtime') WHERE id=?").run(id);
  registrarHistorico(id, 'concluida', t.titulo);

  if (t.repeticao && t.repeticao !== 'Uma vez') {
    const proxima = calcularProximaData(t.data, t.repeticao);
    if (proxima) {
      criarTarefa({ ...t, data: proxima, status: 'Pendente', favorito: !!t.favorito });
    }
  }
  return obterTarefa(id);
}

function adiarTarefa(id, minutos) {
  const t = obterTarefa(id);
  if (!t) return null;
  const agendada = new Date(`${t.data}T${t.hora}`);
  const agora = new Date();
  const base = (!isNaN(agendada) && agendada > agora) ? agendada : agora;
  const novaData = new Date(base);
  novaData.setMinutes(novaData.getMinutes() + minutos);
  const data = localDateISO(novaData);
  const hora = localTimeHM(novaData);
  db.prepare(`UPDATE tarefas SET data=?, hora=?, notificado_em='', ignorado_em='', updated_at=datetime('now','localtime') WHERE id=?`)
    .run(data, hora, id);
  registrarHistorico(id, 'adiada', `${minutos} min`);
  return obterTarefa(id);
}

function ignorarHoje(id) {
  const hoje = hojeLocal();
  db.prepare("UPDATE tarefas SET ignorado_em=?, updated_at=datetime('now','localtime') WHERE id=?").run(hoje, id);
  registrarHistorico(id, 'ignorada_hoje', hoje);
  return obterTarefa(id);
}

function marcarNotificado(id) {
  const agora = new Date().toISOString();
  db.prepare('UPDATE tarefas SET notificado_em=? WHERE id=?').run(agora, id);
}

function duplicarTarefa(id) {
  const t = obterTarefa(id);
  if (!t) return null;
  const { id: _omit, created_at, updated_at, notificado_em, ...resto } = t;
  return criarTarefa({ ...resto, titulo: `${t.titulo} (cópia)`, status: 'Pendente' });
}

function calcularProximaData(dataStr, repeticao) {
  const d = new Date(`${dataStr}T00:00:00`);
  if (isNaN(d)) return null;
  switch (repeticao) {
    case 'Todo dia': d.setDate(d.getDate() + 1); break;
    case 'Toda semana': d.setDate(d.getDate() + 7); break;
    case 'Todo mês': d.setMonth(d.getMonth() + 1); break;
    case 'Todo ano': d.setFullYear(d.getFullYear() + 1); break;
    default: return null;
  }
  return localDateISO(d);
}

// ---------- Estatísticas ----------
function estatisticas() {
  const hoje = hojeLocal();
  const agoraHora = horaLocal();
  const total = db.prepare('SELECT COUNT(*) c FROM tarefas').get().c;
  const pendentes = db.prepare("SELECT COUNT(*) c FROM tarefas WHERE status='Pendente'").get().c;
  const concluidas = db.prepare("SELECT COUNT(*) c FROM tarefas WHERE status='Concluida'").get().c;
  const deHoje = db.prepare("SELECT COUNT(*) c FROM tarefas WHERE data=?").get(hoje).c;
  const atrasadas = db.prepare(`
    SELECT COUNT(*) c FROM tarefas
    WHERE status='Pendente'
      AND (data < ? OR (data = ? AND hora < ?))
  `).get(hoje, hoje, agoraHora).c;
  return { total, pendentes, concluidas, hoje: deHoje, atrasadas };
}

// ---------- Configurações ----------
function obterConfig() {
  return db.prepare('SELECT * FROM configuracoes WHERE id=1').get();
}
function salvarConfig(cfg) {
  const atual = obterConfig();
  const novo = { ...atual, ...cfg, idioma: 'pt-BR' };
  db.prepare(`
    UPDATE configuracoes SET
      tema=@tema, idioma=@idioma, som=@som, auto_start=@auto_start,
      minimizar_bandeja=@minimizar_bandeja, backup=@backup, intervalo=@intervalo
    WHERE id=1
  `).run({
    ...novo,
    som: novo.som ? 1 : 0,
    auto_start: novo.auto_start ? 1 : 0,
    minimizar_bandeja: novo.minimizar_bandeja ? 1 : 0,
    backup: novo.backup ? 1 : 0
  });
  return obterConfig();
}

// ---------- Histórico ----------
function registrarHistorico(tarefa_id, acao, detalhes = '') {
  db.prepare('INSERT INTO historico (tarefa_id, acao, detalhes) VALUES (?, ?, ?)')
    .run(tarefa_id, acao, detalhes);
}
function listarHistorico(limit = 200) {
  return db.prepare('SELECT * FROM historico ORDER BY id DESC LIMIT ?').all(limit);
}

// ---------- Scheduler helpers ----------
function tarefasParaNotificar() {
  const hoje = hojeLocal();
  const hhmm = horaLocal();
  return db.prepare(`
    SELECT * FROM tarefas
    WHERE status='Pendente'
      AND data = ?
      AND hora <= ?
      AND (notificado_em IS NULL OR notificado_em = '')
      AND (ignorado_em IS NULL OR ignorado_em <> ?)
  `).all(hoje, hhmm, hoje);
}

module.exports = {
  init, getDb, getDbPath, fecharConexao, criarBackup, restaurarDe,
  listarTarefas, obterTarefa, criarTarefa, criarTarefasEmLote, atualizarTarefa, excluirTarefa,
  concluirTarefa, adiarTarefa, ignorarHoje, marcarNotificado, duplicarTarefa,
  estatisticas, obterConfig, salvarConfig,
  registrarHistorico, listarHistorico,
  tarefasParaNotificar,
  listarCategorias, criarCategoria
};