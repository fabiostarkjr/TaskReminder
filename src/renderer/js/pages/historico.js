import { formatDateTimeBR } from '../utils.js';

export async function renderHistorico() {
  const root = document.getElementById('page-historico');
  const hist = await window.api.listarHistorico();
  root.innerHTML = `
    <h1>Histórico</h1>
    <div class="lista">
      ${hist.length ? '' : '<p style="color:var(--muted)">Sem registros.</p>'}
      ${hist.map(h => `
        <div class="tarefa">
          <div class="barra"></div>
          <div class="info">
            <span class="titulo">#${h.tarefa_id ?? '-'} — ${h.acao}</span>
            <span class="meta"><span>${formatDateTimeBR(h.data_hora)}</span>${h.detalhes ? `<span>${escapeHtml(h.detalhes)}</span>` : ''}</span>
          </div>
        </div>`).join('')}
    </div>
  `;
}
function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }