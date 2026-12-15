# HUB

Planejador pessoal em português que reúne agenda, estudos, projetos, finanças e eventos. O painel inicial é personalizável. Cada área tem um endereço próprio para abrir diretamente uma tela ou salvá-la nos favoritos.

**[Abrir o HUB](https://pamellacarol04-svg.github.io/hub/)** · [Experimentar com dados fictícios](https://pamellacarol04-svg.github.io/hub/?demo#/home) · [Guia de uso](docs/guia.md) · [Configuração e manutenção](docs/manutencao.md)

> A demonstração permite testar a interface sem entrar em uma conta. Ao recarregar, os registros de exemplo voltam ao estado inicial. Para guardar dados reais, entre na versão principal.

## Áreas do HUB

| Área | Principais recursos |
| --- | --- |
| [Início](https://pamellacarol04-svg.github.io/hub/#/home) | Agenda do dia, relógio, tarefas, hábitos, Pomodoro e blocos personalizáveis |
| [Planejamento](https://pamellacarol04-svg.github.io/hub/#/plan) | Diário, semana, calendário mensal e Brain Dump |
| [Finanças](https://pamellacarol04-svg.github.io/hub/#/money) | Entradas, saídas, recorrências, dívidas, patrimônio, lista de desejos, cartões e faturas |
| [Carreira e Negócios](https://pamellacarol04-svg.github.io/hub/#/career) | Projetos, painel Bento, Gantt, contatos, reuniões e portfólio |
| [Aprendizado](https://pamellacarol04-svg.github.io/hub/#/learn) | Cursos, flashcards, FAART, Cornell, certificados, foco, sessões, etiquetas e mapa do conhecimento |
| [Bem-estar Mental](https://pamellacarol04-svg.github.io/hub/#/mind) | Humor, gatilhos, notas de terapia e Roda da Vida interativa |
| [Documentos](https://pamellacarol04-svg.github.io/hub/#/documents) | Pastas, anexos, vencimentos e cofre de senhas |
| [Eventos](https://pamellacarol04-svg.github.io/hub/#/events) | 13 abas para organizar da primeira tarefa ao álbum do evento |
| [Viagens](https://pamellacarol04-svg.github.io/hub/#/travel) | Mapas, roteiro diário, voos, fusos, reservas e documentos |

Também há um [quadro de visão](https://pamellacarol04-svg.github.io/hub/#/vision), acessível pelo [Guia](https://pamellacarol04-svg.github.io/hub/#/guide). As [Configurações](https://pamellacarol04-svg.github.io/hub/#/settings) concentram preferências, exportações e a conexão opcional com o Google Agenda.

## Executar localmente

Com Git e Python 3 instalados, rode em um terminal:

```sh
git clone https://github.com/pamellacarol04-svg/hub.git
cd hub
python3 -m http.server 8000 --bind 127.0.0.1
```

Abra [a demonstração local](http://127.0.0.1:8000/?demo#/home). Use um servidor HTTP para carregar os módulos JavaScript. Não há instalação de dependências ou compilação obrigatória para servir a interface.

**Atenção ao ambiente.** A cópia local pode apontar para o mesmo Supabase do site público. Para testar sem alterar registros reais, mantenha `?demo` antes do `#` na URL.

## Importar dados de estudo

| Modelo | Onde importar | Campo a preencher |
| --- | --- | --- |
| [Grade curricular](course-syllabus-template.json) | Cursos → Grade curricular → Importar grade | `steps` |
| [Flashcards](flashcard-import-template.json) | Flashcards → Importar no baralho escolhido | `cards` |
| [Sessões de estudo](study-heatmap-template.json) | Tempo de Estudo → Importar dados | `sessions` |

Os exemplos ficam em `_example`. Copie os dados para a lista indicada antes de importar. [Veja exemplos preenchidos e instruções de uso](docs/guia.md).

## Desenvolvimento

O HUB é um site estático em HTML, CSS e JavaScript com módulos ES. O Supabase oferece autenticação, banco de dados, armazenamento e funções de integração. A interface usa rotas por fragmento, como `#/learn?tab=notes`.

| Arquivo ou pasta | Responsabilidade |
| --- | --- |
| [index.html](index.html) | Entrada, recursos visuais e mapa de importações |
| [js/app.js](js/app.js) e [js/hubs.js](js/hubs.js) | Navegação, atalhos, rotas e abas |
| [js/views/](js/views/) | Telas, painéis e interações |
| [js/core.js](js/core.js), [js/kinds.js](js/kinds.js) e [js/data.js](js/data.js) | Estado, formulários, tipos e persistência |
| [css/](css/) | Estilos, responsividade e Gantt |
| [supabase/](supabase/) | Migrações SQL, configuração e funções |
| [manifest.webmanifest](manifest.webmanifest) e [sw.js](sw.js) | Instalação como aplicativo e aviso de indisponibilidade de rede |
| [tests/](tests/) | Testes automatizados com o executor nativo do Node.js |

### Testes

A partir da raiz do repositório, com Node.js instalado:

```sh
node --test tests/*.test.mjs
```

A suíte também pode ser executada por área. Para conferir notas, projetos e eventos:

```sh
node --test tests/cornell-notes.test.mjs tests/project-bento.test.mjs tests/events.test.mjs
```

### Publicação

O [workflow do GitHub Pages](.github/workflows/static.yml) publica o conteúdo da raiz a cada envio para `main` ou por execução manual. Consulte [Actions](https://github.com/pamellacarol04-svg/hub/actions/workflows/static.yml) para verificar o resultado. A implantação do Supabase é separada.

Consulte o [guia técnico](docs/manutencao.md) para configurar uma instância própria, conferir integrações e diagnosticar falhas de carregamento.
