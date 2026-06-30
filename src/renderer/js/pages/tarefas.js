import { localDateISO, localTimeHM, formatDateBR, sugerirDataFim } from '../utils.js';
import { popularFiltroCategorias, popularCategoriaModal } from '../categorias.js';

let buscaAtual = '';
let filtros = {};

document.addEventListener('busca-global', (e) => {
  buscaAtual = e.detail || '';
  if (document.getElementById('page-tarefas').classList.contains('active')) renderTarefas();
});

export async function renderTarefas() {
  const root = document.getElementById('page-tarefas');
  root.innerHTML = `
    <h1>Tarefas</h1>
    <div class="toolbar">
      <select id="f-status">
        <option value="">Todos status</option>
        <option>Pendente</option><option>Concluida</option>
      </select>
      <select id="f-categoria">
        <option value="">Todas categorias</option>
      </select>
      <select id="f-prioridade">
        <option value="">Todas prioridades</option>
        <option>Muito baixa</option><option>Baixa</option><option>Normal</option>
        <option>Alta</option><option>Urgente</option>
      </select>
      <input type="date" id="f-data" />
      <label class="btn" style="display:flex;align-items:center;gap:6px">
        <input type="checkbox" id="f-fav" /> Favoritos
      </label>
      <button class="btn" id="f-limpar">Limpar</button>
    </div>
    <div class="lista" id="lista-tarefas"></div>
  `;

  const $ = (id) => root.querySelector(id);
  await popularFiltroCategorias($('#f-categoria'), filtros.categoria || '');
  $('#f-status').value = filtros.status || '';
  $('#f-prioridade').value = filtros.prioridade || '';
  $('#f-data').value = filtros.data || '';
  $('#f-fav').checked = !!filtros.favorito;

  const refazer = () => {
    filtros = {
      status: $('#f-status').value || undefined,
      categoria: $('#f-categoria').value || undefined,
      prioridade: $('#f-prioridade').value || undefined,
      data: $('#f-data').value || undefined,
      favorito: $('#f-fav').checked || undefined,
      busca: buscaAtual || undefined
    };
    desenharLista();
  };
  ['#f-status', '#f-categoria', '#f-prioridade', '#f-data', '#f-fav'].forEach(s => $(s).addEventListener('change', refazer));
  $('#f-limpar').addEventListener('click', () => {
    filtros = {};
    buscaAtual = '';
    document.getElementById('busca-global').value = '';
    $('#f-status').value = '';
    $('#f-categoria').value = '';
    $('#f-prioridade').value = '';
    $('#f-data').value = '';
    $('#f-fav').checked = false;
    refazer();
  });

  await desenharLista();
}

async function desenharLista() {
  const lista = document.getElementById('lista-tarefas');
  if (!lista) return;
  const dados = await window.api.listarTarefas({ ...filtros, busca: buscaAtual });
  if (!dados.length) {
    lista.innerHTML = '<p style="color:var(--muted)">Nenhuma tarefa encontrada.</p>';
    return;
  }
  const hoje = localDateISO();
  const agora = localTimeHM();
  lista.innerHTML = '';
  dados.forEach(t => {
    const atrasada = t.status === 'Pendente' && (t.data < hoje || (t.data === hoje && t.hora < agora));
    const div = document.createElement('div');
    div.className = `tarefa ${t.status === 'Concluida' ? 'concluida' : ''} ${atrasada ? 'atrasada' : ''}`;
    div.innerHTML = `
      <div class="barra" style="background:${t.cor || 'var(--primary)'}"></div>
      <div class="info">
        <span class="titulo">${t.favorito ? '⭐ ' : ''}${escapeHtml(t.titulo)}</span>
        <span class="meta">
          <span>📅 ${formatDateBR(t.data)} ⏰ ${t.hora}</span>
          <span class="badge prio-${t.prioridade.split(' ')[0]}">${t.prioridade}</span>
          <span class="badge">${t.categoria}</span>
          <span class="badge">${t.repeticao}</span>
          <span class="badge">${t.status}</span>
          ${t.tags ? `<span class="badge">🏷 ${escapeHtml(t.tags)}</span>` : ''}
        </span>
      </div>
      <div class="acoes">
        ${t.status !== 'Concluida' ? `<button class="btn primary" data-concluir="${t.id}">✓</button>` : ''}
        <button class="btn" data-editar="${t.id}">✎</button>
        <button class="btn" data-duplicar="${t.id}">⎘</button>
        <button class="btn danger" data-excluir="${t.id}">🗑</button>
      </div>
    `;
    lista.appendChild(div);
  });

  lista.onclick = async (e) => {
    const id = (sel) => Number(e.target.closest(`[data-${sel}]`)?.dataset[sel]);
    if (e.target.closest('[data-concluir]')) { await window.api.concluirTarefa(id('concluir')); desenharLista(); }
    else if (e.target.closest('[data-editar]')) { const t = await window.api.obterTarefa(id('editar')); abrirModalTarefa(t); }
    else if (e.target.closest('[data-duplicar]')) { await window.api.duplicarTarefa(id('duplicar')); desenharLista(); }
    else if (e.target.closest('[data-excluir]')) {
      if (confirm('Excluir esta tarefa?')) { await window.api.excluirTarefa(id('excluir')); desenharLista(); }
    }
  };
}

export function syncCorPreview(hex) {
  const cor = hex || '#3b82f6';
  const hexEl = document.getElementById('cor-hex');
  if (hexEl) hexEl.textContent = cor.toUpperCase();
}

function atualizarGrupoDataFim() {
  const select = document.getElementById('select-repeticao');
  const grupo = document.getElementById('grupo-data-fim');
  const form = document.getElementById('form-tarefa');
  if (!select || !grupo || !form) return;

  const ativo = select.value !== 'Uma vez';
  grupo.hidden = !ativo;

  if (ativo) {
    const dataInicio = form.querySelector('[name="data"]')?.value;
    const dataFim = form.querySelector('[name="data_fim"]');
    if (dataInicio && dataFim && (!dataFim.value || dataFim.value < dataInicio)) {
      dataFim.value = sugerirDataFim(select.value, dataInicio);
    }
    dataFim?.setAttribute('min', dataInicio || '');
  }
}

export function initRepeticaoFields() {
  const select = document.getElementById('select-repeticao');
  const dataInicio = document.querySelector('#form-tarefa [name="data"]');
  if (!select || select.dataset.bound) return;
  select.dataset.bound = '1';

  select.addEventListener('change', atualizarGrupoDataFim);
  dataInicio?.addEventListener('change', () => {
    if (select.value !== 'Uma vez') atualizarGrupoDataFim();
  });
}

export function initCorPicker() {
  const input = document.querySelector('#form-tarefa [name="cor"]');
  if (!input || input.dataset.bound) return;
  input.dataset.bound = '1';
  input.addEventListener('input', () => syncCorPreview(input.value));
  input.addEventListener('change', () => syncCorPreview(input.value));
}

export async function abrirModalTarefa(t = null) {
  const modal = document.getElementById('modal-tarefa');
  const form = document.getElementById('form-tarefa');
  if (!modal || !form) return;

  document.getElementById('modal-tarefa-titulo').textContent = t ? 'Editar tarefa' : 'Nova tarefa';
  form.reset();

  const hoje = new Date();
  const set = (name, value) => {
    const el = form.querySelector(`[name="${name}"]`);
    if (el) el.value = value;
  };
  const setCheck = (name, checked) => {
    const el = form.querySelector(`[name="${name}"]`);
    if (el) el.checked = checked;
  };

  await popularCategoriaModal(t?.categoria ?? 'Outros');

  set('tarefa_id', t?.id ?? '');
  set('titulo', t?.titulo ?? '');
  set('categoria', t?.categoria ?? 'Outros');
  set('prioridade', t?.prioridade ?? 'Normal');
  set('data', t?.data ?? localDateISO(hoje));
  set('hora', t?.hora ?? localTimeHM(hoje));
  set('repeticao', t?.repeticao ?? 'Uma vez');
  set('data_fim', t?.data_fim ?? sugerirDataFim(t?.repeticao ?? 'Uma vez', t?.data ?? localDateISO(hoje)));
  set('status', t?.status ?? 'Pendente');
  set('cor', t?.cor ?? '#3b82f6');
  syncCorPreview(t?.cor ?? '#3b82f6');
  set('tags', t?.tags ?? '');
  set('descricao', t?.descricao ?? '');
  set('observacao', t?.observacao ?? '');
  setCheck('favorito', !!t?.favorito);

  atualizarGrupoDataFim();
  modal.hidden = false;
  form.querySelector('[name="titulo"]')?.focus();
}

function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }