'use strict';

/** Lógica de datas recorrentes (espelha src/renderer/js/utils.js para testes e main). */

function localDateISO(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function diasNoMes(ano, mes) {
  return new Date(ano, mes + 1, 0).getDate();
}

function gerarDatasMensais(inicioISO, fimISO) {
  const start = new Date(`${inicioISO}T12:00:00`);
  const end = new Date(`${fimISO}T12:00:00`);
  if (isNaN(start) || isNaN(end) || end < start) return [];

  const datas = [];
  const diaPreferido = start.getDate();
  let cursor = new Date(start);

  while (cursor <= end) {
    datas.push(localDateISO(cursor));
    const proximo = new Date(cursor);
    proximo.setMonth(proximo.getMonth() + 1);
    const maxDia = diasNoMes(proximo.getFullYear(), proximo.getMonth());
    proximo.setDate(Math.min(diaPreferido, maxDia));
    cursor = proximo;
  }
  return datas;
}

function dataMesesDepois(inicioISO, meses) {
  const d = new Date(`${inicioISO}T12:00:00`);
  if (isNaN(d)) return inicioISO;
  const dia = d.getDate();
  d.setMonth(d.getMonth() + meses);
  const maxDia = diasNoMes(d.getFullYear(), d.getMonth());
  d.setDate(Math.min(dia, maxDia));
  return localDateISO(d);
}

function dataAnosDepois(inicioISO, anos) {
  const d = new Date(`${inicioISO}T12:00:00`);
  if (isNaN(d)) return inicioISO;
  const dia = d.getDate();
  const mes = d.getMonth();
  d.setFullYear(d.getFullYear() + anos);
  const maxDia = diasNoMes(d.getFullYear(), mes);
  d.setMonth(mes);
  d.setDate(Math.min(dia, maxDia));
  return localDateISO(d);
}

const LIMITE_INSTANCIAS = 500;

function limitarDatas(datas) {
  if (datas.length <= LIMITE_INSTANCIAS) return datas;
  return datas.slice(0, LIMITE_INSTANCIAS);
}

function gerarDatasDiarias(inicioISO, fimISO) {
  const start = new Date(`${inicioISO}T12:00:00`);
  const end = new Date(`${fimISO}T12:00:00`);
  if (isNaN(start) || isNaN(end) || end < start) return [];

  const datas = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    datas.push(localDateISO(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return limitarDatas(datas);
}

function gerarDatasSemanais(inicioISO, fimISO) {
  const start = new Date(`${inicioISO}T12:00:00`);
  const end = new Date(`${fimISO}T12:00:00`);
  if (isNaN(start) || isNaN(end) || end < start) return [];

  const datas = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    datas.push(localDateISO(cursor));
    cursor.setDate(cursor.getDate() + 7);
  }
  return limitarDatas(datas);
}

function gerarDatasAnuais(inicioISO, fimISO) {
  const start = new Date(`${inicioISO}T12:00:00`);
  const end = new Date(`${fimISO}T12:00:00`);
  if (isNaN(start) || isNaN(end) || end < start) return [];

  const datas = [];
  const diaPreferido = start.getDate();
  const mesPreferido = start.getMonth();
  let cursor = new Date(start);

  while (cursor <= end) {
    datas.push(localDateISO(cursor));
    const proximo = new Date(cursor);
    proximo.setFullYear(proximo.getFullYear() + 1);
    const maxDia = diasNoMes(proximo.getFullYear(), mesPreferido);
    proximo.setMonth(mesPreferido);
    proximo.setDate(Math.min(diaPreferido, maxDia));
    cursor = proximo;
  }
  return limitarDatas(datas);
}

function sugerirDataFim(repeticao, inicioISO) {
  if (!inicioISO) return inicioISO;
  switch (repeticao) {
    case 'Todo dia':
    case 'Toda semana':
    case 'Todo mês':
    case 'Vários meses':
      return dataMesesDepois(inicioISO, 3);
    case 'Todo ano':
      return dataAnosDepois(inicioISO, 3);
    default:
      return dataMesesDepois(inicioISO, 3);
  }
}

function gerarDatasRecorrentes(repeticao, inicioISO, fimISO) {
  if (!inicioISO) return [];
  if (repeticao === 'Uma vez') return [inicioISO];

  switch (repeticao) {
    case 'Vários meses':
    case 'Todo mês':
      return limitarDatas(gerarDatasMensais(inicioISO, fimISO));
    case 'Todo ano':
      return gerarDatasAnuais(inicioISO, fimISO);
    case 'Toda semana':
      return gerarDatasSemanais(inicioISO, fimISO);
    case 'Todo dia':
      return gerarDatasDiarias(inicioISO, fimISO);
    default:
      return [inicioISO];
  }
}

module.exports = {
  gerarDatasRecorrentes,
  gerarDatasMensais,
  sugerirDataFim
};
