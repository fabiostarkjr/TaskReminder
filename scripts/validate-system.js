'use strict';

/**
 * Validação automatizada das funções do backend (SQLite).
 * Uso: node scripts/validate-system.js
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const db = require('../src/main/database');

const tmpDir = path.join(os.tmpdir(), `lembrete-tarefas-validate-${Date.now()}`);
fs.mkdirSync(tmpDir, { recursive: true });

const results = [];
let passed = 0;
let failed = 0;

function ok(name, detail = '') {
  passed++;
  results.push({ ok: true, name, detail });
}

function fail(name, err) {
  failed++;
  results.push({ ok: false, name, detail: String(err?.message || err) });
}

function assert(name, cond, msg) {
  if (cond) ok(name, msg);
  else fail(name, msg || 'assertion failed');
}

function hoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function run() {
  console.log('Lembrete de Tarefas RSA — validação do sistema\n');
  db.init(tmpDir);

  // --- Configurações ---
  try {
    const cfg = db.obterConfig();
    assert('Config: obter padrão', cfg.tema === 'dark' && cfg.idioma === 'pt-BR', `tema=${cfg.tema}`);
    const salvo = db.salvarConfig({ tema: 'light', som: false, intervalo: 45 });
    assert('Config: salvar tema/som/intervalo', salvo.tema === 'light' && salvo.intervalo === 45);
    assert('Config: idioma fixo pt-BR', salvo.idioma === 'pt-BR');
    db.salvarConfig({ tema: 'dark' });
    ok('Config: restaurar tema escuro');
  } catch (e) { fail('Config', e); }

  // --- Categorias ---
  try {
    const iniciais = db.listarCategorias();
    assert('Categorias: padrões', iniciais.includes('Trabalho') && iniciais.includes('Outros'), iniciais.join(', '));
    const lista = db.criarCategoria('Projetos RSA');
    assert('Categorias: criar', lista.includes('Projetos RSA'));
    try {
      db.criarCategoria('Projetos RSA');
      fail('Categorias: duplicada', 'deveria falhar');
    } catch (err) {
      assert('Categorias: duplicada bloqueada', String(err.message).includes('já existe'));
    }
  } catch (e) { fail('Categorias', e); }

  // --- CRUD Tarefas ---
  let t1;
  try {
    t1 = db.criarTarefa({
      titulo: 'Validação CRUD',
      descricao: 'Teste auto',
      categoria: 'Trabalho',
      prioridade: 'Alta',
      data: hoje(),
      hora: '23:59',
      repeticao: 'Uma vez',
      status: 'Pendente',
      cor: '#ef4444',
      tags: 'teste',
      favorito: true
    });
    assert('Tarefas: criar', t1?.id && t1.titulo === 'Validação CRUD', `id=${t1?.id}`);
    const obtida = db.obterTarefa(t1.id);
    assert('Tarefas: obter', obtida?.id === t1.id);
    const atualizada = db.atualizarTarefa(t1.id, { titulo: 'Validação editada', prioridade: 'Urgente' });
    assert('Tarefas: atualizar', atualizada.titulo === 'Validação editada');
    const dup = db.duplicarTarefa(t1.id);
    assert('Tarefas: duplicar', dup?.id !== t1.id && dup.titulo.includes('cópia'));
    assert('Tarefas: listar busca', db.listarTarefas({ busca: 'Validação' }).length >= 2);
    assert('Tarefas: filtro categoria', db.listarTarefas({ categoria: 'Trabalho' }).length >= 1);
    assert('Tarefas: filtro favorito', db.listarTarefas({ favorito: true }).length >= 1);
    assert('Tarefas: filtro status', db.listarTarefas({ status: 'Pendente' }).length >= 2);
    assert('Tarefas: filtro data', db.listarTarefas({ data: hoje() }).length >= 2);
  } catch (e) { fail('Tarefas CRUD', e); }

  // --- Concluir / Adiar / Ignorar ---
  try {
    const antes = db.estatisticas();
    db.concluirTarefa(t1.id);
    const depois = db.estatisticas();
    assert('Tarefas: concluir', depois.concluidas === antes.concluidas + 1);
    const pend = db.criarTarefa({ titulo: 'Adiar teste', data: hoje(), hora: '12:00' });
    const adiada = db.adiarTarefa(pend.id, 10);
    assert('Tarefas: adiar 10min', adiada?.hora !== '12:00' || adiada?.data !== hoje());
    const ign = db.criarTarefa({ titulo: 'Ignorar teste', data: hoje(), hora: '08:00' });
    db.ignorarHoje(ign.id);
    const notif = db.tarefasParaNotificar();
    assert('Notificações: ignorar hoje', !notif.some(t => t.id === ign.id));
    db.marcarNotificado(ign.id);
    ok('Notificações: marcar notificado');
  } catch (e) { fail('Tarefas ações', e); }

  // --- Estatísticas ---
  try {
    const s = db.estatisticas();
    assert('Dashboard: estatísticas', typeof s.total === 'number' && s.total >= 0, JSON.stringify(s));
    assert('Dashboard: campos', 'pendentes' in s && 'concluidas' in s && 'hoje' in s && 'atrasadas' in s);
  } catch (e) { fail('Dashboard estatísticas', e); }

  // --- Histórico ---
  try {
    const hist = db.listarHistorico();
    assert('Histórico: listar', hist.length > 0);
    assert('Histórico: ações registradas', hist.some(h => h.acao === 'criada' || h.acao === 'concluida'));
  } catch (e) { fail('Histórico', e); }

  // --- Calendário (intervalo de datas) ---
  try {
    const ano = new Date().getFullYear();
    const mes = String(new Date().getMonth() + 1).padStart(2, '0');
    const lista = db.listarTarefas({ dataInicio: `${ano}-${mes}-01`, dataFim: `${ano}-${mes}-31` });
    assert('Calendário: listar por intervalo', Array.isArray(lista));
  } catch (e) { fail('Calendário', e); }

  // --- Repetição ---
  try {
    const rep = db.criarTarefa({
      titulo: 'Repetição semanal',
      data: hoje(),
      hora: '10:00',
      repeticao: 'Toda semana'
    });
    db.concluirTarefa(rep.id);
    const clones = db.listarTarefas({ busca: 'Repetição semanal', status: 'Pendente' });
    assert('Tarefas: repetição ao concluir', clones.length >= 1);
  } catch (e) { fail('Repetição', e); }

  // --- Excluir ---
  try {
    const todos = db.listarTarefas({ busca: 'Validação' });
    todos.forEach(t => db.excluirTarefa(t.id));
    assert('Tarefas: excluir', db.listarTarefas({ busca: 'Validação' }).length === 0);
  } catch (e) { fail('Excluir', e); }

  // --- Pop-up: ações do lembrete ---
  try {
    const pop = db.criarTarefa({ titulo: 'Pop-up concluir', data: hoje(), hora: '23:50' });
    db.marcarNotificado(pop.id);
    const concluida = db.concluirTarefa(pop.id);
    assert('Pop-up: concluir', concluida?.status === 'Concluida');

    const adiar = db.criarTarefa({ titulo: 'Pop-up adiar', data: hoje(), hora: '08:00' });
    db.marcarNotificado(adiar.id);
    const adiada = db.adiarTarefa(adiar.id, 5);
    assert('Pop-up: adiar 5min (futuro)', adiada?.notificado_em === '');
    const [hh, mm] = adiada.hora.split(':').map(Number);
    const agora = new Date();
    const adiarMin = hh * 60 + mm;
    const agoraMin = agora.getHours() * 60 + agora.getMinutes();
    assert('Pop-up: adiar a partir de agora', adiarMin >= agoraMin + 4, `${adiada.hora} vs agora`);

    const ign = db.criarTarefa({ titulo: 'Pop-up ignorar', data: hoje(), hora: '23:55' });
    db.marcarNotificado(ign.id);
    db.ignorarHoje(ign.id);
    const ignT = db.obterTarefa(ign.id);
    assert('Pop-up: ignorar hoje', ignT.ignorado_em === hoje());
    assert('Pop-up: ignorar não renotifica', !db.tarefasParaNotificar().some(t => t.id === ign.id));

    db.excluirTarefa(adiar.id);
    db.excluirTarefa(ign.id);
  } catch (e) { fail('Pop-up ações', e); }

  // --- Backup / Restaurar ---
  try {
    const backupPath = path.join(tmpDir, 'test-backup.db');
    await db.criarBackup(backupPath);
    assert('Backup: criar arquivo', fs.existsSync(backupPath));

    const antes = db.listarTarefas().length;
    db.criarTarefa({ titulo: 'Temp pós-backup', data: hoje(), hora: '12:00' });
    assert('Backup: tarefa extra', db.listarTarefas().length === antes + 1);

    db.restaurarDe(backupPath);
    db.init(tmpDir);
    const depois = db.listarTarefas();
    assert('Restaurar: tarefa extra removida', depois.length === antes);
  } catch (e) { fail('Backup/Restaurar', e); }

  // --- Exportação PDF ---
  try {
    const { exportarPdfTarefas } = require('../src/main/pdf-tarefas');
    const pdfPath = path.join(tmpDir, 'export-test.pdf');
    const lista = db.listarTarefas();
    await exportarPdfTarefas(pdfPath, lista);
    const size = fs.statSync(pdfPath).size;
    assert('Exportação: PDF gravado', size > 500, `${size} bytes`);
  } catch (e) { fail('Exportação PDF', e); }

  // --- Relatório ---
  console.log('─'.repeat(50));
  for (const r of results) {
    console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.detail ? ` — ${r.detail}` : ''}`);
  }
  console.log('─'.repeat(50));
  console.log(`\nTotal: ${passed} ok, ${failed} falha(s)\n`);

  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }

  process.exit(failed > 0 ? 1 : 0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
