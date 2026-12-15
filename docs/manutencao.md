# Configuração e manutenção do HUB

[README](../README.md) · [Guia de uso](guia.md) · [Histórico de publicações](https://github.com/pamellacarol04-svg/hub/actions/workflows/static.yml)

## Ambiente de desenvolvimento

Na raiz do projeto, execute `python3 -m http.server 8000 --bind 127.0.0.1` e abra [a prévia local](http://127.0.0.1:8000/?demo#/home). Para testar uma aba, use por exemplo `/?demo#/learn?tab=notes`. O primeiro parâmetro ativa a demonstração. O trecho a partir de `#` escolhe a tela e a aba.

O servidor entrega os arquivos diretamente. Para quem já utiliza Vite, [vite.config.js](../vite.config.js) define a base `/hub/` e a porta 5173. A publicação pelo Pages usa os arquivos da raiz.

## Como uma tela funciona

1. [index.html](../index.html) carrega estilos, o mapa de importações e o módulo de entrada. O navegador considera o parâmetro de versão parte da URL de cada módulo.
2. [js/app.js](../js/app.js) inicia a sessão e seleciona a tela em `VIEWS`. [js/hubs.js](../js/hubs.js) define as áreas em `HUBS` e as abas em `HUB_TABS`. A ordem das áreas também define os atalhos numéricos. A barra lateral usa `NAV_HUBS` e deixa Visão fora do menu principal.
3. As [telas](../js/views/) leem o estado `S` de [js/core.js](../js/core.js). `S.ui` reúne escolhas temporárias da interface. Os registros de ações, formulários e vínculos de interface usam `ACTIONS`, `FORMS` e `BINDS`.
4. [js/kinds.js](../js/kinds.js) centraliza os tipos de registro, formulários e operações sobre itens. Use `byId` para localizar um registro e `kids` para recuperar os filhos de um item. Por exemplo, convidados e despesas pertencem ao evento indicado por `parent_id`.
5. [js/data.js](../js/data.js) diferencia a prévia em memória do acesso ao Supabase. A prévia usa [js/sample.js](../js/sample.js). Para a conta real, o cliente carrega `@supabase/supabase-js@2.45.4` por CDN.

Ao acrescentar uma área, revise as rotas, o menu, o [Guia interno](../js/views/guide.js), os atalhos, os dados de exemplo e os testes. Ao modificar um módulo versionado, verifique também o mapa de importações. Dois endereços diferentes para o mesmo módulo podem executar sua inicialização duas vezes.

## Configurar uma instância própria

Antes de testar com uma conta, separe os ambientes. A cópia do repositório pode apontar para o projeto Supabase de produção.

1. Crie um projeto Supabase separado. Revise as URLs de site e redirecionamento em [supabase/config.toml](../supabase/config.toml) e no ambiente de autenticação. O arquivo local define `enable_signup = false`. Disponibilize uma conta de teste por e-mail e senha.
2. Aplique a [migração principal](../supabase/migrations/20261125150000_hub_core.sql) e depois a [migração do Google Agenda](../supabase/migrations/20261125160000_google_calendar_sync.sql). Em ambientes já existentes, confira antes quais migrações foram aplicadas.
3. Em [js/config.js](../js/config.js), configure `CONFIG.supabaseUrl` e `CONFIG.supabaseKey` com a URL e a chave pública do cliente. Na ausência de um desses valores ou com `?demo`, o HUB usa a prévia.
4. Abra a instância sem `?demo`, entre com a conta de teste e salve um registro fictício. Recarregue a página e confirme a persistência. Com uma segunda conta de teste, confira o isolamento dos registros e anexos.

### Dados e arquivos

| Recurso | Função |
| --- | --- |
| `hub_items` | Registros por usuário e tipo (`kind`), campos em `data` e hierarquia em `parent_id`. A exclusão de um pai pode remover filhos em cascata. |
| `hub_settings` | Preferências por usuário. |
| `hub_photos` | Metadados dos anexos. |
| Bucket privado `hub` | Arquivos JPEG, WebP e PDF com limite de 8 MiB por arquivo na migração. |

A migração define políticas por usuário com RLS. O [módulo de criptografia](../js/password-crypto.js) usa PBKDF2 e AES-GCM para o cofre de senhas. Esse mecanismo é específico do cofre. Trate exportações e anexos como dados privados.

## Integrações opcionais

A presença do código no repositório não confirma que uma função esteja implantada ou que o agendamento esteja ativo. O deploy do Pages publica a interface. Configure as funções e os segredos no ambiente Supabase correspondente.

### Google Agenda

A [função google-calendar](../supabase/functions/google-calendar/index.ts) usa as variáveis abaixo. Mantenha credenciais administrativas e segredos fora do navegador e do Git.

| Grupo | Variáveis da função |
| --- | --- |
| Supabase | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| Retorno e autorização | `HUB_SITE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Tokens e execução periódica | `GOOGLE_TOKEN_ENCRYPTION_KEY` (32 bytes em Base64), `GOOGLE_SYNC_CRON_SECRET` |

Cadastre no cliente OAuth o endereço `<SUPABASE_URL>/functions/v1/google-calendar/callback`, substituindo o marcador pela URL do projeto. Configure o retorno ao endereço da instância do HUB.

A segunda migração cria as tabelas `hub_google_calendar_connections`, `hub_google_calendar_oauth_states` e `hub_google_calendar_deletions`. Para a rotina `hub-google-calendar-sync` a cada cinco minutos, confira o agendamento e as entradas do Vault `hub_google_calendar_function_url`, `hub_google_calendar_cron_secret` e `hub_google_calendar_service_key`. O segredo do agendamento deve corresponder ao da função.

Teste em **Configurações → Conectar Google → Escolher eventos → Sincronizar agora** com um compromisso fictício. Verifique uma alteração em cada direção. Novos eventos do Google precisam ser selecionados. Em conflitos de edição dos itens vinculados, prevalece a versão do Google. Exclusões também podem se propagar.

### Sincronização administrativa

A [função hub-sync](../supabase/functions/hub-sync/index.ts) prevê as ações `ping`, `export` e `apply`. Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `HUB_SYNC_SECRET` e explicitamente `HUB_SYNC_USER_EMAIL` para a conta de destino. Teste primeiro com `ping`. Revise o destino e faça uma cópia dos dados antes de usar `apply`, que pode alterar registros.

## Testar e publicar

Execute na raiz com Node.js recente. A suíte completa foi verificada com Node.js 26.

```sh
git status -sb
git diff --check
git diff --cached --check
git grep -nE '^(<<<<<<< |=======|>>>>>>> )' -- '*.js' '*.mjs' '*.html' '*.css'
node --test tests/*.test.mjs
```

A busca por marcadores de conflito deve ficar sem resultados. Nesse caso, `git grep` retorna código 1. Se houver conflitos, compare as versões, preserve as funcionalidades de ambas e repita os testes.

- [ ] Abrir a prévia em tela larga e estreita. Conferir o Início e os links do Guia.
- [ ] Editar fichas FAART e Cornell, salvar e reabrir na mesma sessão.
- [ ] Mover uma tarefa no projeto e conferir o mesmo registro na lista.
- [ ] Ajustar a Roda da Vida no gráfico e nas barras. Conferir a média.
- [ ] Registrar uma parcela fictícia e comparar Orçamento e Pagamentos no mesmo evento.
- [ ] Conferir os arquivos do commit e excluir exportações pessoais, credenciais e dados de teste reais.

O [workflow static.yml](../.github/workflows/static.yml) publica a raiz ao receber um push em `main` ou uma execução manual. Ele não executa a suíte de testes. Após a publicação, confira o commit em Actions e abra [a demonstração publicada](https://pamellacarol04-svg.github.io/hub/?demo#/home). Se uma mudança quebrar o site, reverta o commit responsável em uma nova alteração, valide e publique novamente. Reverter a interface não desfaz migrações do banco.

## Diagnóstico rápido

| Sintoma | Primeira verificação |
| --- | --- |
| A página para no logotipo | Veja o primeiro erro no console. Confira marcadores de conflito, caminhos e versões no mapa de importações. |
| O site mostra uma versão antiga | Compare o commit publicado em Actions com a ponta de `main`. Confira a URL do módulo na aba Rede e recarregue com o cache desativado. |
| Os registros desaparecem ao recarregar | Confira o aviso de prévia, a URL, a configuração do cliente e a conta ativa. |
| O aplicativo instalado avisa que está sem conexão | O [service worker](../sw.js) oferece uma página de aviso para falhas de navegação. A edição completa sem internet não está implementada. |
| Um evento do Google não aparece | Confira a seleção do evento, execute a sincronização manual e examine os registros da função e do agendamento. |
