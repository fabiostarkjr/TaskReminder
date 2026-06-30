'use strict';

/**
 * Valida tarefas recorrentes e visibilidade no calendário.
 * Uso: npm run validate:recorrencia
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const db = require('../src/main/database');
const {
  gerarDatasRecorrentes,
  sugerirDataFim
} = require('../src/main/recorrencia-datas');

const tmpDir = path.join(os.tmpdir(), `lembrete-recorrencia-${Date.now()}`);
fs.mkdirSync(tmpDir, { recursive: true });

let passed = 0;
let failed = 0;

function assert(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`✓ ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed++;
    console.log(`✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function contarPorMes(tarefas, ano) {
  const porMes = Array(12).fill(0);
  tarefas.forEach((t) => {
    if (String(t.data).startsWith(String(ano))) {
      const m = Number(t.data.slice(5, 7)) - 1;
      if (m >= 0 && m < 12) porMes[m]++;
    }
  });
  return porMes;
}

function testarGeradorDatas() {
  console.log('── Gerador de datas ──\n');

  const mensal = gerarDatasRecorrentes('Todo mês', '2026-06-29', '2026-09-29');
  assert('Todo mês: 4 datas', mensal.length === 4, mensal.join(', '));
  assert('Todo mês: inclui agosto', mensal.includes('2026-08-29'));

  const varios = gerarDatasRecorrentes('Vários meses', '2026-06-29', '2026-09-29');
  assert('Vários meses: igual ao mensal', varios.length === mensal.length);

  const semanal = gerarDatasRecorrentes('Toda semana', '2026-06-29', '2026-07-27');
  assert('Toda semana: 5 datas', semanal.length === 5, semanal.join(', '));

  const diario = gerarDatasRecorrentes('Todo dia', '2026-06-29', '2026-07-05');
  assert('Todo dia: 7 datas', diario.length === 7);

  const anual = gerarDatasRecorrentes('Todo ano', '2026-06-29', '2028-06-29');
  assert('Todo ano: 3 datas', anual.length === 3, anual.join(', '));

  assert('Limite: máx 500 instâncias', gerarDatasRecorrentes('Todo dia', '2026-01-01', '2028-12-31').length === 500);
  assert('Uma vez: 1 data', gerarDatasRecorrentes('Uma vez', '2026-06-29', '2026-09-29').length === 1);
  assert('sugerirDataFim anual', sugerirDataFim('Todo ano', '2026-06-29') === '2029-06-29');
}

function testarBancoECalendario() {
  console.log('\n── Banco e calendário (SQLite) ──\n');
  db.init(tmpDir);

  const base = {
    titulo: 'Tarefa recorrente teste',
    descricao: 'teste',
    categoria: 'Trabalho',
    prioridade: 'Normal',
    hora: '10:00',
    repeticao: 'Uma vez',
    status: 'Pendente',
    cor: '#ef4444',
    tags: 'recorrencia-teste'
  };

  const datas = gerarDatasRecorrentes('Todo mês', '2026-06-29', '2026-09-29');
  const criadas = db.criarTarefasEmLote(datas.map((data) => ({ ...base, data })));
  assert('criarTarefasEmLote: quantidade', criadas.length === 4);
  assert('criarTarefasEmLote: repeticao Uma vez', criadas.every((t) => t.repeticao === 'Uma vez'));

  const tarefasMes = db.listarTarefas({ dataInicio: '2026-08-01', dataFim: '2026-08-31' });
  assert('Calendário mês: agosto tem 1 tarefa', tarefasMes.length === 1, `encontradas=${tarefasMes.length}`);
  assert('Calendário mês: dia 29', tarefasMes[0]?.data === '2026-08-29');

  const tarefasAno = db.listarTarefas({ dataInicio: '2026-01-01', dataFim: '2026-12-31' });
  const porMes = contarPorMes(tarefasAno, 2026);
  assert(
    'Calendário ano: jun-set com 1 cada',
    porMes[5] === 1 && porMes[6] === 1 && porMes[7] === 1 && porMes[8] === 1,
    `jun=${porMes[5]} jul=${porMes[6]} ago=${porMes[7]} set=${porMes[8]}`
  );

  const antes = db.listarTarefas({ tags: 'recorrencia-teste', status: 'Pendente' }).length;
  db.concluirTarefa(criadas[0].id);
  const depois = db.listarTarefas({ tags: 'recorrencia-teste', status: 'Pendente' }).length;
  assert('Concluir: não cria nova ocorrência', depois === antes - 1, `antes=${antes} depois=${depois}`);
  assert('Concluir: 1 concluída', db.listarTarefas({ tags: 'recorrencia-teste', status: 'Concluida' }).length === 1);

  const semanaDatas = gerarDatasRecorrentes('Toda semana', '2026-06-29', '2026-07-27');
  db.criarTarefasEmLote(semanaDatas.map((data) => ({ ...base, titulo: 'Semanal teste', data, tags: 'semanal-teste' })));
  const tarefasSemana = db.listarTarefas({ dataInicio: '2026-06-28', dataFim: '2026-07-04' });
  assert('Calendário semana: 1ª semana', tarefasSemana.filter((t) => t.tags === 'semanal-teste').length === 1);
}

function main() {
  console.log('Lembrete de Tarefas RSA — validação de recorrência e calendário\n');
  testarGeradorDatas();
  testarBancoECalendario();

  console.log('\n' + '─'.repeat(50));
  console.log(`Total: ${passed} ok, ${failed} falha(s)\n`);

  try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }

  process.exit(failed > 0 ? 1 : 0);
}

main();
