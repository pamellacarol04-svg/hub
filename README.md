# HUB

HUB é uma aplicação web modular para organizar planejamento, carreira, estudos,
finanças e outras áreas pessoais. A entrada da aplicação é `index.html`; a
interface é montada por módulos JavaScript e estilos em `css/app.css`.

## Projetos

Cada projeto tem um dashboard Bento configurável. O bloco **Tarefas do projeto**
mostra apenas as tarefas associadas ao projeto aberto e opera sobre os mesmos
registros e identificadores do sistema de tarefas do HUB — não cria uma cópia
separada das tarefas.

O bloco oferece as visualizações Lista simples, Lista detalhada, Checklist,
Mini Kanban, Tabela compacta e Próximas ações. Também permite filtrar e ordenar
as tarefas, acompanhar status, prioridade, prazo e dependências e realizar
ações de tarefa disponíveis no workspace. Próximas ações exclui tarefas
concluídas ou bloqueadas e considera prioridade, prazo e dependências.

O bloco Bento de Timeline apresenta tarefas e fases em uma grade de datas,
com progresso, marcador do dia atual e cores por estado, usando os registros
já vinculados ao projeto.

Os blocos do dashboard podem ser posicionados, redimensionados e estilizados.
As preferências de layout do projeto são persistidas.

## Desenvolvimento e testes

O projeto é servido como site estático, sem etapa de build. Para testar os
blocos de dashboard e tarefas de projeto:

```sh
node --test tests/home-dashboard.test.mjs tests/project-bento.test.mjs
```

Os testes usam o runner integrado do Node.js. Para executar a suíte completa:

```sh
node --test
```

## Publicação

O workflow de GitHub Pages em `.github/workflows/static.yml` publica o conteúdo
do repositório quando há push para `main` ou quando o workflow é iniciado
manualmente.
