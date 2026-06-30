'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  listarTarefas: (filtros) => ipcRenderer.invoke('tarefas:listar', filtros),
  obterTarefa: (id) => ipcRenderer.invoke('tarefas:obter', id),
  criarTarefa: (t) => ipcRenderer.invoke('tarefas:criar', t),
  criarTarefasEmLote: (lista) => ipcRenderer.invoke('tarefas:criarLote', lista),
  atualizarTarefa: (id, t) => ipcRenderer.invoke('tarefas:atualizar', { id, t }),
  excluirTarefa: (id) => ipcRenderer.invoke('tarefas:excluir', id),
  concluirTarefa: (id) => ipcRenderer.invoke('tarefas:concluir', id),
  adiarTarefa: (id, min) => ipcRenderer.invoke('tarefas:adiar', { id, min }),
  ignorarHoje: (id) => ipcRenderer.invoke('tarefas:ignorarHoje', id),
  duplicarTarefa: (id) => ipcRenderer.invoke('tarefas:duplicar', id),
  listarCategorias: () => ipcRenderer.invoke('categorias:listar'),
  criarCategoria: (nome) => ipcRenderer.invoke('categorias:criar', nome),
  estatisticas: () => ipcRenderer.invoke('estatisticas'),
  obterConfig: () => ipcRenderer.invoke('config:obter'),
  salvarConfig: (c) => ipcRenderer.invoke('config:salvar', c),
  testarSom: () => ipcRenderer.invoke('som:testar'),
  onTocarSom: (fn) => {
    const handler = () => fn();
    ipcRenderer.on('tocar-som-notificacao', handler);
    return () => ipcRenderer.removeListener('tocar-som-notificacao', handler);
  },
  autoStartStatus: () => ipcRenderer.invoke('config:autoStartStatus'),
  listarHistorico: () => ipcRenderer.invoke('historico:listar'),
  backup: () => ipcRenderer.invoke('backup:criar'),
  restaurar: () => ipcRenderer.invoke('backup:restaurar'),
  exportar: (formato) => ipcRenderer.invoke('export', formato),
  rendererReady: () => ipcRenderer.send('renderer:ready'),
  sair: () => ipcRenderer.invoke('app:sair'),
  on: (canal, fn) => {
    const allowed = ['tarefas-atualizadas', 'abrir-tarefa', 'abrir-nova-tarefa'];
    if (!allowed.includes(canal)) return;
    const handler = (_e, ...args) => fn(...args);
    ipcRenderer.on(canal, handler);
    return () => ipcRenderer.removeListener(canal, handler);
  }
});