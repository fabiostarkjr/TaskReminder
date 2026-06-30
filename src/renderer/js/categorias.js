function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/"/g, '&quot;');
}

let categoriaAnterior = 'Outros';

export function popularSelectCategoria(select, categorias, selecionada = 'Outros', incluirNova = true) {
  if (!select) return;

  const lista = [...categorias];
  if (selecionada && !lista.some((c) => c.toLowerCase() === String(selecionada).toLowerCase())) {
    lista.push(selecionada);
  }
  lista.sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));

  select.innerHTML = lista
    .map((c) => `<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`)
    .join('')
    + (incluirNova ? '<option value="__nova__">+ Nova categoria…</option>' : '');

  const match = lista.find((c) => c.toLowerCase() === String(selecionada).toLowerCase());
  select.value = match || lista[0] || 'Outros';
  categoriaAnterior = select.value;
}

export async function carregarCategorias() {
  return window.api.listarCategorias();
}

export function ocultarNovaCategoria() {
  const grupo = document.getElementById('grupo-nova-categoria');
  const input = document.getElementById('input-nova-categoria');
  if (grupo) grupo.hidden = true;
  if (input) input.value = '';
}

export async function popularCategoriaModal(selecionada = 'Outros') {
  const select = document.getElementById('select-categoria');
  if (!select) return;
  const categorias = await carregarCategorias();
  popularSelectCategoria(select, categorias, selecionada, true);
  ocultarNovaCategoria();
}

export function initCategoriasModal(onCriada) {
  const select = document.getElementById('select-categoria');
  const grupo = document.getElementById('grupo-nova-categoria');
  const input = document.getElementById('input-nova-categoria');
  const btnAdd = document.getElementById('btn-add-categoria');
  const btnCancel = document.getElementById('btn-cancel-categoria');
  if (!select || select.dataset.bound) return;
  select.dataset.bound = '1';

  select.addEventListener('change', () => {
    if (select.value === '__nova__') {
      if (grupo) grupo.hidden = false;
      select.value = categoriaAnterior;
      input?.focus();
      return;
    }
    categoriaAnterior = select.value;
    ocultarNovaCategoria();
  });

  btnCancel?.addEventListener('click', () => {
    ocultarNovaCategoria();
    select.value = categoriaAnterior;
  });

  const adicionar = async () => {
    const nome = String(input?.value || '').trim();
    if (!nome) return;
    try {
      const categorias = await window.api.criarCategoria(nome);
      popularSelectCategoria(select, categorias, nome, true);
      ocultarNovaCategoria();
      onCriada?.(nome);
    } catch (err) {
      onCriada?.(null, err);
    }
  };

  btnAdd?.addEventListener('click', (e) => {
    e.preventDefault();
    adicionar();
  });

  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      adicionar();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      ocultarNovaCategoria();
      select.value = categoriaAnterior;
    }
  });
}

export async function popularFiltroCategorias(select, selecionada = '') {
  if (!select) return;
  const categorias = await carregarCategorias();
  select.innerHTML = '<option value="">Todas categorias</option>'
    + categorias.map((c) => `<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`).join('');
  select.value = selecionada;
}
