# TaskReminder RSA

Aplicativo desktop **Windows** (Electron + SQLite) para gerenciar tarefas, lembretes e notificações locais. Funciona 100% offline.

## Recursos

- Dashboard com total / pendentes / concluídas / hoje / atrasadas
- CRUD completo de tarefas (título, descrição, categoria, prioridade, data, hora, repetição, cor, tags, favorito, observação)
- Repetições: uma vez, diária, semanal, mensal, anual
- Calendário em modo dia / semana / mês / ano
- Pesquisa global + filtros (status, categoria, prioridade, data, favoritos)
- **Scheduler em segundo plano** (60s por padrão) com **notificações nativas do Windows** (Concluir / Adiar 10min direto na notificação) e modal in-app com **Concluir, Adiar 5/10/30 min, Ignorar hoje, Abrir tarefa**
- Ícone na **bandeja do sistema (Tray)** com menu Abrir / Nova tarefa / Sair
- **Iniciar com o Windows** (auto-launch)
- Backup e restauração do banco SQLite
- Exportação para **CSV**, **Excel (.xlsx)**, **PDF**
- Histórico de alterações
- Temas claro / escuro
- Logs diários em `%APPDATA%/TaskReminder RSA/logs/`
- Instalador `.exe` (NSIS) via Electron Builder

## Estrutura

```
TaskReminder/
├── src/
│   ├── main/        (main.js, preload.js, tray.js, notification.js, scheduler.js, database.js, export.js, logger.js)
│   └── renderer/    (index.html, css/*, js/app.js, js/pages/*)
├── assets/icons     (icon.ico, icon.png, tray.png)  -> coloque seus ícones aqui
├── package.json
└── README.md
```

Banco, logs e backups são criados automaticamente em `%APPDATA%/TaskReminder RSA/` na primeira execução.

## Como rodar em desenvolvimento (no Windows)

Pré-requisitos: **Node.js LTS** (18+ ou 20+), Git e Build Tools do Visual Studio (necessário para compilar `better-sqlite3` se não houver binário pré-compilado).

```bash
npm install
npm start
```

## Como gerar o instalador `.exe`

No Windows:

```bash
npm install
npm run dist:win
```

O instalador NSIS será gerado em `release/TaskReminder RSA Setup x.y.z.exe`.

> **Importante**: o pacote `better-sqlite3` é um módulo nativo. A geração do `.exe` deve ser feita **a partir de uma máquina Windows** (ou de um runner Windows do GitHub Actions) para que o binário nativo seja compilado/baixado para Windows x64.

## Atalhos de teclado

- `Ctrl + N` — Nova tarefa
- `Esc` — Fechar modal

## Ícones

Substitua os arquivos em `assets/icons/`:
- `icon.ico` (256x256, usado no `.exe`)
- `icon.png` (512x512, usado na janela)
- `tray.png` (16x16 ou 32x32, usado na bandeja)

Se não houver ícones, o app usa um placeholder.

## Licença

MIT