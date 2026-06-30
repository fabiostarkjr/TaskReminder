import { renderDashboard } from './pages/dashboard.js';
import { renderTarefas, abrirModalTarefa, initCorPicker, initRepeticaoFields } from './pages/tarefas.js';
import { initCategoriasModal } from './categorias.js';
import { gerarDatasRecorrentes } from './utils.js';
import { renderCalendario } from './pages/calendario.js';
import { renderHistorico } from './pages/historico.js';
import { renderConfiguracoes, aplicarTema } from './pages/configuracoes.js';
import { renderSobre } from './pages/sobre.js';
import { tocarSomLembrete } from './som-notificacao.js';

const pages = {
  dashboard: renderDashboard,
  tarefas: renderTarefas,
  calendario: renderCalendario,
  historico: renderHistorico,
  configuracoes: renderConfiguracoes,
  sobre: renderSobre
};

let currentPage = 'dashboard';

export function toast(msg, ms = 2200) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (el.hidden = true), ms);
}

export async function navegar(page) {
  currentPage = page;
  document.querySelectorAll('.menu-item').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === `page-${page}`));
  await pages[page]();
}

async function atualizarBadge() {
  const s = await window.api.estatisticas();
  document.getElementById('pendencias-badge').textContent = `${s.pendentes} pendentes`;
}

function iniciarRelogio() {
  const el = document.getElementById('relogio');
  const tick = () => {
    const d = new Date();
    el.textContent = d.toLocaleTimeString('pt-BR');
  };
  tick();
  setInterval(tick, 1000);
}

function fecharModais() {
  document.querySelectorAll('.modal').forEach(m => (m.hidden = true));
}

function lerFormTarefa(form) {
  const fd = new FormData(form);
  return {
    titulo: String(fd.get('titulo') || '').trim(),
    categoria: fd.get('categoria'),
    prioridade: fd.get('prioridade'),
    data: fd.get('data'),
    hora: fd.get('hora'),
    repeticao: fd.get('repeticao'),
    data_fim: fd.get('data_fim'),
    status: fd.get('status'),
    cor: fd.get('cor') || '#3b82f6',
    tags: String(fd.get('tags') || '').trim(),
    descricao: String(fd.get('descricao') || '').trim(),
    observacao: String(fd.get('observacao') || '').trim(),
    favorito: fd.has('favorito')
  };
}

function registrarFormTarefa() {
  const form = document.getElementById('form-tarefa');
  const btnSalvar = document.getElementById('btn-salvar-tarefa');
  if (!form || form.dataset.bound) return;
  form.dataset.bound = '1';

  const salvar = async () => {
    if (btnSalvar?.disabled) return;
    const data = lerFormTarefa(form);
    if (!data.titulo) { toast('Informe o título da tarefa'); return; }
    if (!data.data) { toast('Informe a data da tarefa'); return; }
    if (!data.hora) { toast('Informe a hora da tarefa'); return; }
    if (!data.categoria || data.categoria === '__nova__') { toast('Selecione ou crie uma categoria'); return; }

    const id = form.querySelector('[name="tarefa_id"]')?.value;
    const isRecorrente = data.repeticao !== 'Uma vez' && !id;

    if (isRecorrente) {
      if (!data.data_fim) { toast('Informe a data final para a repetição'); return; }
      if (data.data_fim < data.data) { toast('A data final deve ser igual ou posterior à data inicial'); return; }
      const datas = gerarDatasRecorrentes(data.repeticao, data.data, data.data_fim);
      if (datas.length < 2) { toast('O período deve gerar pelo menos 2 lembretes'); return; }
    }

    if (btnSalvar) btnSalvar.disabled = true;
    try {
      if (id) {
        const payload = { ...data };
        if (payload.repeticao !== 'Uma vez') payload.repeticao = 'Uma vez';
        delete payload.data_fim;
        await window.api.atualizarTarefa(Number(id), payload);
      } else if (isRecorrente) {
        const datas = gerarDatasRecorrentes(data.repeticao, data.data, data.data_fim);
        const base = { ...data, repeticao: 'Uma vez' };
        delete base.data_fim;
        const lote = datas.map((dt) => ({ ...base, data: dt }));
        await window.api.criarTarefasEmLote(lote);
        document.getElementById('modal-tarefa').hidden = true;
        toast(`${lote.length} lembretes criados no calendário`);
        await pages[currentPage]();
        await atualizarBadge();
        return;
      } else {
        await window.api.criarTarefa(data);
      }
      document.getElementById('modal-tarefa').hidden = true;
      toast('Tarefa salva com sucesso');
      await pages[currentPage]();
      await atualizarBadge();
    } catch (err) {
      toast(`Erro ao salvar: ${err.message || err}`);
    } finally {
      if (btnSalvar) btnSalvar.disabled = false;
    }
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); salvar(); });
  btnSalvar?.addEventListener('click', (e) => { e.preventDefault(); salvar(); });
}

document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-page]');
  if (btn) navegar(btn.dataset.page);
  if (e.target.matches('[data-close]')) fecharModais();
  if (e.target.id === 'btn-nova-tarefa') abrirModalTarefa();
});

document.getElementById('busca-global').addEventListener('input', async (e) => {
  if (currentPage !== 'tarefas') await navegar('tarefas');
  const ev = new CustomEvent('busca-global', { detail: e.target.value });
  document.dispatchEvent(ev);
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    abrirModalTarefa();
  }
  if (e.key === 'Escape') fecharModais();
});

window.api.on('tarefas-atualizadas', async () => {
  await pages[currentPage]();
  atualizarBadge();
});
window.api.on('abrir-nova-tarefa', () => abrirModalTarefa());
window.api.on('abrir-tarefa', async (id) => {
  await navegar('tarefas');
  const t = await window.api.obterTarefa(id);
  if (t) abrirModalTarefa(t);
});

(async function init() {
  registrarFormTarefa();
  initCorPicker();
  initRepeticaoFields();
  initCategoriasModal((nome, err) => {
    if (err) toast(err.message || String(err));
    else if (nome) toast(`Categoria "${nome}" criada`);
  });
  window.api.onTocarSom(() => tocarSomLembrete());
  const cfg = await window.api.obterConfig();
  aplicarTema(cfg.tema);
  iniciarRelogio();
  await navegar('dashboard');
  atualizarBadge();
  setInterval(atualizarBadge, 30000);
  window.api.rendererReady();
})();