export function localDateISO(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function localTimeHM(d = new Date()) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Converte yyyy-mm-dd para dd/mm/aaaa (exibição) */
export function formatDateBR(iso) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/** Converte datetime SQL para dd/mm/aaaa HH:mm */
export function formatDateTimeBR(s) {
  if (!s) return '';
  const [datePart, timePart] = String(s).split(' ');
  const br = formatDateBR(datePart);
  if (!timePart) return br;
  return `${br} ${timePart.slice(0, 5)}`;
}

function diasNoMes(ano, mes) {
  return new Date(ano, mes + 1, 0).getDate();
}

/** Gera datas mensais entre início e fim (inclusive), preservando o dia quando possível. */
export function gerarDatasMensais(inicioISO, fimISO) {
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

export function dataMesesDepois(inicioISO, meses) {
  const d = new Date(`${inicioISO}T12:00:00`);
  if (isNaN(d)) return inicioISO;
  const dia = d.getDate();
  d.setMonth(d.getMonth() + meses);
  const maxDia = diasNoMes(d.getFullYear(), d.getMonth());
  d.setDate(Math.min(dia, maxDia));
  return localDateISO(d);
}

export function dataDiasDepois(inicioISO, dias) {
  const d = new Date(`${inicioISO}T12:00:00`);
  if (isNaN(d)) return inicioISO;
  d.setDate(d.getDate() + dias);
  return localDateISO(d);
}

export function dataAnosDepois(inicioISO, anos) {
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

/** Sugere data final padrão conforme o tipo de repetição. */
export function sugerirDataFim(repeticao, inicioISO) {
  if (!inicioISO) return inicioISO;
  switch (repeticao) {
    case 'Todo dia':
    case 'Toda semana':
      return dataMesesDepois(inicioISO, 3);
    case 'Todo mês':
    case 'Vários meses':
      return dataMesesDepois(inicioISO, 3);
    case 'Todo ano':
      return dataAnosDepois(inicioISO, 3);
    default:
      return dataMesesDepois(inicioISO, 3);
  }
}

/** Gera todas as datas de uma série recorrente entre início e fim. */
export function gerarDatasRecorrentes(repeticao, inicioISO, fimISO) {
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
