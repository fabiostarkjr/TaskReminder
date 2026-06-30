import { toast } from '../app.js';

export function aplicarTema(tema) {
  const link = document.getElementById('theme-link');
  link.href = tema === 'light' ? 'css/light.css' : 'css/dark.css';
}

export async function renderConfiguracoes() {
  const root = document.getElementById('page-configuracoes');
  const c = await window.api.obterConfig();
  root.innerHTML = `
    <h1>Configurações</h1>
    <div class="config-grid">
      <div class="config-item">
        <label>Tema</label>
        <select id="cfg-tema">
          <option value="dark" ${c.tema==='dark'?'selected':''}>Escuro</option>
          <option value="light" ${c.tema==='light'?'selected':''}>Claro</option>
        </select>
      </div>
      <div class="config-item">
        <label><input type="checkbox" id="cfg-som" ${c.som?'checked':''}/> Som nas notificações</label>
        <button type="button" class="btn" id="bt-testar-som" style="align-self:flex-start">🔊 Testar som</button>
      </div>
      <div class="config-item">
        <label><input type="checkbox" id="cfg-autostart" ${c.auto_start?'checked':''}/> Iniciar com o Windows</label>
        <small id="cfg-autostart-hint" style="color:var(--muted);font-size:11px;display:block;margin-top:4px">
          Necessário para lembretes após reiniciar o PC (app fica na bandeja)
        </small>
      </div>
      <div class="config-item">
        <p style="color:var(--muted);font-size:12px;margin:0">
          Ao fechar a janela (✕), o app continua na bandeja e os lembretes são disparados normalmente.
          Use <strong>Sair</strong> no menu da bandeja para encerrar completamente.
        </p>
      </div>
      <div class="config-item">
        <label><input type="checkbox" id="cfg-backup" ${c.backup?'checked':''}/> Backup automático</label>
      </div>
      <div class="config-item">
        <label>Intervalo de verificação (segundos)</label>
        <input type="number" id="cfg-intervalo" min="15" max="3600" value="${c.intervalo}" />
      </div>
    </div>
    <h2 style="margin:24px 0 8px;font-size:16px">Backup & Exportação</h2>
    <div class="toolbar">
      <button class="btn" id="bt-backup">💾 Backup do banco</button>
      <button class="btn" id="bt-restaurar">♻ Restaurar backup</button>
      <button class="btn" id="bt-xlsx">⬇ Exportar Excel</button>
      <button class="btn" id="bt-pdf">⬇ Exportar PDF</button>
    </div>
    <div style="margin-top:24px">
      <button class="btn primary" id="bt-salvar">Salvar configurações</button>
      <button class="btn danger" id="bt-sair" style="margin-left:8px">Sair do aplicativo</button>
    </div>
  `;
  const $ = (id) => root.querySelector(id);
  const autoStartHint = $('#cfg-autostart-hint');
  const autoStartStatus = await window.api.autoStartStatus?.().catch(() => null);
  if (autoStartStatus && autoStartStatus.disponivel === false) {
    autoStartHint.textContent =
      'Disponível apenas na versão instalada (instalador .exe). Em desenvolvimento não é registrado no Windows.';
  }
  $('#bt-testar-som')?.addEventListener('click', async () => {
    const r = await window.api.testarSom?.();
    toast(r?.ok ? 'Som reproduzido' : 'Não foi possível reproduzir o som');
  });
  $('#bt-salvar').onclick = async () => {
    const novo = {
      tema: $('#cfg-tema').value,
      som: $('#cfg-som').checked,
      auto_start: $('#cfg-autostart').checked,
      minimizar_bandeja: 1,
      backup: $('#cfg-backup').checked,
      intervalo: Number($('#cfg-intervalo').value) || 60
    };
    const salvo = await window.api.salvarConfig(novo);
    aplicarTema(salvo.tema);
    if (novo.auto_start) {
      const st = await window.api.autoStartStatus?.().catch(() => null);
      if (st?.disponivel === false) {
        toast('Início com Windows só funciona na versão instalada');
      } else if (st && !st.registrado) {
        toast('Aviso: início com Windows não foi registrado');
      } else {
        toast('Configurações salvas (início com Windows ativo)');
      }
    } else {
      toast('Configurações salvas');
    }
  };
  $('#bt-backup').onclick = async () => {
    const r = await window.api.backup();
    toast(r.ok ? 'Backup criado' : (r.erro || 'Falha no backup'));
  };
  $('#bt-restaurar').onclick = async () => {
    if (!confirm('Restaurar o backup? Os dados atuais serão substituídos e o app será reiniciado.')) return;
    const r = await window.api.restaurar();
    if (r.ok) toast('Restaurado. Reiniciando...');
    else toast(r.erro || 'Falha ao restaurar');
  };
  const msgExport = (r, formato) => {
    if (r?.ok) {
      if (formato === 'pdf') return 'PDF salvo — a pasta do arquivo foi aberta';
      return `Arquivo salvo: ${r.filePath}`;
    }
    if (r?.cancelado) return 'Exportação cancelada';
    return r?.erro || r?.error || 'Falha na exportação';
  };
  const exportarComFeedback = async (btn, formato) => {
    if (btn?.disabled) return;
    if (btn) btn.disabled = true;
    try {
      const r = await window.api.exportar(formato);
      toast(msgExport(r, formato));
    } catch (err) {
      toast(`Erro ao exportar: ${err?.message || err}`);
    } finally {
      if (btn) btn.disabled = false;
    }
  };
  $('#bt-xlsx').onclick = () => exportarComFeedback($('#bt-xlsx'), 'xlsx');
  $('#bt-pdf').onclick = () => exportarComFeedback($('#bt-pdf'), 'pdf');
  $('#bt-sair').onclick = () => window.api.sair();
}