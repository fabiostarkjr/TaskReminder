import { abrirModalTarefa } from './tarefas.js';
import { localDateISO } from '../utils.js';

export async function renderDashboard() {
  const root = document.getElementById('page-dashboard');
  const s = await window.api.estatisticas();
  const hoje = localDateISO();
  const proximas = await window.api.listarTarefas({ status: 'Pendente' });
  const proximasHoje = proximas.filter(t => t.data === hoje).slice(0, 6);

  root.innerHTML = `
    <h1>Dashboard</h1>
    <div class="cards">
      <div class="card"><div class="label">Total</div><div class="value">${s.total}</div></div>
      <div class="card warn"><div class="label">Pendentes</div><div class="value">${s.pendentes}</div></div>
      <div class="card ok"><div class="label">Concluídas</div><div class="value">${s.concluidas}</div></div>
      <div class="card primary"><div class="label">Hoje</div><div class="value">${s.hoje}</div></div>
      <div class="card danger"><div class="label">Atrasadas</div><div class="value">${s.atrasadas}</div></div>
    </div>
    <h2 style="margin:16px 0 8px;font-size:16px">Para hoje</h2>
    <div class="lista" id="hoje-lista">
      ${proximasHoje.length ? '' : '<p style="color:var(--muted)">Nada agendado para hoje 🎉</p>'}
    </div>
  `;
  const lista = root.querySelector('#hoje-lista');
  proximasHoje.forEach(t => {
    const div = document.createElement('div');
    div.className = 'tarefa';
    div.innerHTML = `
      <div class="barra" style="background:${t.cor || 'var(--primary)'}"></div>
      <div class="info">
        <span class="titulo">${escapeHtml(t.titulo)}</span>
        <span class="meta">
          <span>⏰ ${t.hora}</span>
          <span class="badge prio-${t.prioridade.split(' ')[0]}">${t.prioridade}</span>
          <span>${t.categoria}</span>
        </span>
      </div>
      <div class="acoes">
        <button class="btn primary" data-concluir="${t.id}">Concluir</button>
        <button class="btn" data-editar="${t.id}">Editar</button>
      </div>
    `;
    lista.appendChild(div);
  });

  lista.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-concluir]');
    if (c) { await window.api.concluirTarefa(Number(c.dataset.concluir)); renderDashboard(); }
    const ed = e.target.closest('[data-editar]');
    if (ed) {
      const t = await window.api.obterTarefa(Number(ed.dataset.editar));
      abrirModalTarefa(t);
    }
  });
}

function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }