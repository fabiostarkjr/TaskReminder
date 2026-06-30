export function renderSobre() {
  const root = document.getElementById('page-sobre');
  root.innerHTML = `
    <article class="sobre-page">
      <header class="sobre-header">
        <span class="sobre-heart" aria-hidden="true">❤️</span>
        <h1 class="sobre-title">Lembrete de Tarefas RSA</h1>
      </header>

      <blockquote class="sobre-quote">
        "Cada detalhe deste aplicativo foi desenvolvido com dedicação."
      </blockquote>

      <div class="sobre-card">
        <p>Este aplicativo nasceu de uma necessidade simples: ajudar a lembrar das coisas importantes do dia a dia.</p>
        <p>Mas, para mim, ele representa muito mais do que apenas um software.</p>
        <p>Cada tela, cada detalhe, cada linha de código foi desenvolvida com dedicação, cuidado e a vontade de criar algo realmente útil. Não foi feito apenas para organizar tarefas, mas para tornar a rotina mais leve e facilitar a vida de quem vai utilizá-lo.</p>
        <p>Existe um motivo especial para todo esse empenho.</p>
        <p>Este projeto foi inspirado por uma pessoa que admiro profundamente. Uma pessoa que conquistou meu respeito, minha confiança e um carinho muito grande. Mesmo que o tempo passe e as circunstâncias mudem, esse sentimento de admiração continuará fazendo parte da história deste aplicativo.</p>
        <p>Espero que, sempre que este programa abrir uma notificação ou ajudar em alguma tarefa do dia, ele também lembre que existem pessoas que demonstram seu carinho através de pequenos gestos, dedicação e atenção aos detalhes.</p>
        <p class="sobre-assinatura">Obrigado por fazer parte da inspiração que tornou este projeto possível.</p>
        <p class="sobre-dev">Desenvolvido especialmente por alguém que acredita que a tecnologia também pode transmitir afeto.</p>
      </div>
    </article>
  `;
}
