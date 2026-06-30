import { abrirModalTarefa } from './tarefas.js';
import { localDateISO } from '../utils.js';

let cursor = new Date();
let modo = 'mes';

export async function renderCalendario() {
  const root = document.getElementById('page-calendario');
  root.innerHTML = `
    <div class="cal-header">
      <div style="display:flex;gap:8px;align-items:center">
        <button class="btn" id="cal-prev">◀</button>
        <h1 id="cal-titulo" style="margin:0"></h1>
        <button class="btn" id="cal-next">▶</button>
        <button class="btn" id="cal-hoje">Hoje</button>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn" data-modo="dia">Dia</button>
        <button class="btn" data-modo="semana">Semana</button>
        <button class="btn primary" data-modo="mes">Mês</button>
        <button class="btn" data-modo="ano">Ano</button>
      </div>
    </div>
    <div id="cal-conteudo"></div>
  `;
  root.querySelector('#cal-prev').onclick = () => { mover(-1); renderConteudo(); };
  root.querySelector('#cal-next').onclick = () => { mover(1); renderConteudo(); };
  root.querySelector('#cal-hoje').onclick = () => { cursor = new Date(); renderConteudo(); };
  root.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => {
    modo = b.dataset.modo;
    root.querySelectorAll('[data-modo]').forEach(x => x.classList.toggle('primary', x === b));
    renderConteudo();
  });
  await renderConteudo();
}

function mover(dir) {
  if (modo === 'dia') cursor.setDate(cursor.getDate() + dir);
  else if (modo === 'semana') cursor.setDate(cursor.getDate() + dir * 7);
  else if (modo === 'mes') cursor.setMonth(cursor.getMonth() + dir);
  else cursor.setFullYear(cursor.getFullYear() + dir);
}

async function renderConteudo() {
  const titulo = document.getElementById('cal-titulo');
  const cont = document.getElementById('cal-conteudo');
  if (modo === 'mes') {
    titulo.textContent = cursor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    await renderMes(cont);
  } else if (modo === 'semana') {
    titulo.textContent = `Semana de ${cursor.toLocaleDateString('pt-BR')}`;
    await renderSemana(cont);
  } else if (modo === 'dia') {
    titulo.textContent = cursor.toLocaleDateString('pt-BR', { dateStyle: 'full' });
    await renderDia(cont);
  } else {
    titulo.textContent = cursor.getFullYear();
    await renderAno(cont);
  }
}

async function renderMes(cont) {
  const ano = cursor.getFullYear(), mes = cursor.getMonth();
  const primeiro = new Date(ano, mes, 1);
  const inicio = new Date(primeiro);
  inicio.setDate(1 - primeiro.getDay());
  const dias = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(inicio);
    d.setDate(inicio.getDate() + i);
    dias.push(d);
  }
  const ini = localDateISO(dias[0]);
  const fim = localDateISO(dias[41]);
  const tarefas = await window.api.listarTarefas({ dataInicio: ini, dataFim: fim });
  const map = new Map();
  tarefas.forEach(t => { (map.get(t.data) || map.set(t.data, []).get(t.data)).push(t); });

  const hoje = localDateISO();
  const cab = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(d => `<div class="cal-cell" style="min-height:auto;text-align:center;font-weight:700">${d}</div>`).join('');
  const cells = dias.map(d => {
    const iso = localDateISO(d);
    const outside = d.getMonth() !== mes;
    const evts = (map.get(iso) || []).slice(0, 3).map(t =>
      `<div class="cal-evt" data-id="${t.id}" style="background:${t.cor || 'var(--primary)'}">${t.hora} ${escapeHtml(t.titulo)}</div>`
    ).join('');
    return `<div class="cal-cell ${outside?'outside':''} ${iso===hoje?'today':''}">
      <div class="cal-day-num">${d.getDate()}</div>${evts}
    </div>`;
  }).join('');
  cont.innerHTML = `<div class="cal-grid">${cab}${cells}</div>`;
  cont.onclick = async (e) => {
    const el = e.target.closest('[data-id]');
    if (el) { const t = await window.api.obterTarefa(Number(el.dataset.id)); abrirModalTarefa(t); }
  };
}

async function renderSemana(cont) {
  const ini = new Date(cursor); ini.setDate(cursor.getDate() - cursor.getDay());
  const dias = Array.from({length:7}, (_,i) => { const d = new Date(ini); d.setDate(ini.getDate()+i); return d; });
  const iniIso = localDateISO(dias[0]);
  const fimIso = localDateISO(dias[6]);
  const tarefas = await window.api.listarTarefas({ dataInicio: iniIso, dataFim: fimIso });
  cont.innerHTML = `<div class="cal-grid">${dias.map(d => {
    const iso = localDateISO(d);
    const evts = tarefas.filter(t => t.data === iso).map(t =>
      `<div class="cal-evt" data-id="${t.id}" style="background:${t.cor||'var(--primary)'}">${t.hora} ${escapeHtml(t.titulo)}</div>`
    ).join('');
    return `<div class="cal-cell" style="min-height:200px"><div class="cal-day-num">${d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit'})}</div>${evts}</div>`;
  }).join('')}</div>`;
  cont.onclick = async (e) => {
    const el = e.target.closest('[data-id]');
    if (el) { const t = await window.api.obterTarefa(Number(el.dataset.id)); abrirModalTarefa(t); }
  };
}

async function renderDia(cont) {
  const iso = localDateISO(cursor);
  const tarefas = await window.api.listarTarefas({ data: iso });
  cont.innerHTML = `<div class="lista">${tarefas.length ? '' : '<p style="color:var(--muted)">Sem tarefas neste dia.</p>'}</div>`;
  const lista = cont.querySelector('.lista');
  tarefas.forEach(t => {
    const d = document.createElement('div');
    d.className = 'tarefa';
    d.innerHTML = `
      <div class="barra" style="background:${t.cor||'var(--primary)'}"></div>
      <div class="info"><span class="titulo">${escapeHtml(t.titulo)}</span>
      <span class="meta">⏰ ${t.hora} • ${t.categoria} • ${t.prioridade}</span></div>
      <div class="acoes"><button class="btn" data-id="${t.id}">Abrir</button></div>`;
    lista.appendChild(d);
  });
  lista.onclick = async (e) => {
    const b = e.target.closest('[data-id]');
    if (b) { const t = await window.api.obterTarefa(Number(b.dataset.id)); abrirModalTarefa(t); }
  };
}

async function renderAno(cont) {
  const ano = cursor.getFullYear();
  const tarefas = await window.api.listarTarefas({ dataInicio: `${ano}-01-01`, dataFim: `${ano}-12-31` });
  const porMes = Array(12).fill(0);
  tarefas.forEach(t => { const m = Number(t.data.slice(5,7))-1; if (m>=0) porMes[m]++; });
  cont.innerHTML = `<div class="cards">${porMes.map((c, i) => `
    <div class="card"><div class="label">${new Date(ano, i, 1).toLocaleDateString('pt-BR',{month:'long'})}</div><div class="value">${c}</div></div>
  `).join('')}</div>`;
}

function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }