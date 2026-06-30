import { formatDateBR } from './utils.js';
import { tocarSomLembrete } from './som-notificacao.js';

let tarefaAtual = null;

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function botoes() {
  return document.querySelectorAll('.notif-actions button');
}

function setBotoesAtivos(ativo) {
  botoes().forEach((b) => { b.disabled = !ativo; });
}

function blocoCampo(rotulo, texto) {
  const v = String(texto ?? '').trim();
  if (!v) return '';
  return `
    <div class="notif-campo">
      <span class="notif-rotulo">${escapeHtml(rotulo)}</span>
      <p class="notif-texto">${escapeHtml(v)}</p>
    </div>
  `;
}

function render(t) {
  tarefaAtual = t;
  document.getElementById('notif-body').innerHTML = `
    <h2>${escapeHtml(t.titulo)}</h2>
    <p>${escapeHtml(t.categoria)} • ${escapeHtml(t.prioridade)}</p>
    <p class="notif-data">${escapeHtml(formatDateBR(t.data))} às ${escapeHtml(t.hora)}</p>
    ${blocoCampo('Descrição', t.descricao)}
    ${blocoCampo('Observação', t.observacao)}
  `;
  if (t.tocarSom !== false) tocarSomLembrete();
}

function mostrarErro(msg) {
  const body = document.getElementById('notif-body');
  const aviso = document.createElement('p');
  aviso.className = 'notif-erro';
  aviso.textContent = msg;
  body.appendChild(aviso);
}

async function executarAcao(acao) {
  if (!tarefaAtual) {
    mostrarErro('Tarefa não carregada. Feche e aguarde o próximo lembrete.');
    return;
  }

  const id = tarefaAtual.id;
  setBotoesAtivos(false);

  try {
    if (acao === 'fechar') {
      await window.notifApi.fechar();
      return;
    }
    if (acao === 'abrir') {
      await window.notifApi.abrirApp(id);
      return;
    }
    if (acao === 'concluir') await window.notifApi.concluir(id);
    else if (acao === 'adiar5') await window.notifApi.adiar(id, 5);
    else if (acao === 'adiar10') await window.notifApi.adiar(id, 10);
    else if (acao === 'adiar30') await window.notifApi.adiar(id, 30);
    else if (acao === 'ignorar') await window.notifApi.ignorar(id);
    else return;

    await window.notifApi.fechar();
  } catch (err) {
    setBotoesAtivos(true);
    mostrarErro(`Erro: ${err.message || err}`);
  }
}

document.querySelector('.notif-actions').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn || btn.disabled) return;
  executarAcao(btn.dataset.action);
});

(async function init() {
  try {
    const cfg = await window.notifApi.obterConfig();
    document.getElementById('theme-link').href =
      cfg.tema === 'light' ? 'css/light.css' : 'css/dark.css';
  } catch { /* tema padrão */ }

  window.notifApi.onExibir(render);
})();
