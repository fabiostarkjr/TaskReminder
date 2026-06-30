'use strict';

const { contextBridge, ipcRenderer } = require('electron');

let tarefaPendente = null;
const ouvintes = [];

ipcRenderer.on('exibir-lembrete', (_e, t) => {
  tarefaPendente = t;
  ouvintes.forEach((fn) => fn(t));
});

contextBridge.exposeInMainWorld('notifApi', {
  obterConfig: () => ipcRenderer.invoke('config:obter'),
  concluir: (id) => ipcRenderer.invoke('tarefas:concluir', id),
  adiar: (id, min) => ipcRenderer.invoke('tarefas:adiar', { id, min }),
  ignorar: (id) => ipcRenderer.invoke('tarefas:ignorarHoje', id),
  abrirApp: (id) => ipcRenderer.invoke('notif:abrir', id),
  fechar: () => ipcRenderer.invoke('notif:fechar'),
  onExibir: (fn) => {
    ouvintes.push(fn);
    if (tarefaPendente) fn(tarefaPendente);
    return () => {
      const i = ouvintes.indexOf(fn);
      if (i >= 0) ouvintes.splice(i, 1);
    };
  }
});
