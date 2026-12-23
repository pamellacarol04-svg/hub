# Guia de uso do HUB

[Início do repositório](../README.md) · [Abrir o HUB](https://pamellacarol04-svg.github.io/hub/) · [Experimentar a demonstração](https://pamellacarol04-svg.github.io/hub/?demo#/home)

Para conhecer os recursos, use a demonstração com dados fictícios. Recarregar a página descarta as alterações da prévia. Para manter seus registros, abra a versão principal e entre na sua conta.

## Organizar o dia

1. No **Início**, confira o relógio, os compromissos e as tarefas. Em **Editar layout**, mova e redimensione os blocos do painel.
2. Em **Planejamento**, use o **Brain Dump** para capturar ideias. Abra o **Diário** para organizar o dia e confira a distribuição dos compromissos em **Semanal** ou **Calendário mensal**.
3. Para manter referências visuais, abra **Guia → Visão e Identidade** e monte o quadro de visão.

Fora dos campos de texto, pressione **N** para abrir a captura rápida, **D** para escrever na barra lateral, **/** para pesquisar, **H** para voltar ao início, **P** para planejar e **F** para abrir o temporizador. Os números de 1 a 9 seguem a ordem das áreas no [Guia do aplicativo](https://pamellacarol04-svg.github.io/hub/#/guide).

## Estudar e revisar

### Montar um curso

Em [Cursos](https://pamellacarol04-svg.github.io/hub/#/learn?tab=courses), abra a capa do curso e acesse **Grade curricular → Importar grade**. Preencha a lista `steps` do [modelo de grade](../course-syllabus-template.json). Cada texto representa uma etapa. A importação acrescenta etapas e mantém o progresso anterior.

```json
{
  "format": "hub-course-syllabus-v1",
  "steps": ["Aula 1 – Introdução", "Aula 2 – Revisão de casos"]
}
```

### Escrever e editar fichas

Em [FAART](https://pamellacarol04-svg.github.io/hub/#/learn?tab=notes), escolha **+ Nota FAART** ou **+ Cornell**. Para alterar uma ficha existente, expanda o grupo do curso, selecione a nota e edite a própria ficha. Em Cornell, use a opção de edição para entrar no formulário.

- **FAART** divide o conteúdo em Fundamentos, Apresentação Clínica, Avaliação Diagnóstica, Rastreamento / Conduta e Takeaways. Use a última seção para os pontos que deseja revisar.
- **Cornell** separa pistas e perguntas, anotações e síntese. Ao revisar, tente responder às perguntas antes de consultar as anotações.

Confira o título, a data, o curso e as etiquetas e salve a ficha antes de recarregar a página. Rascunhos temporários podem se perder. A aba **Notas** abre o mural. Use **Gestão de etiquetas** para organizar os temas e **Mapa do Conhecimento** para explorar conexões.

### Revisar com flashcards

Em [Flashcards](https://pamellacarol04-svg.github.io/hub/#/learn?tab=cards), selecione **Importar** no baralho de destino. Preencha `cards` no [modelo de flashcards](../flashcard-import-template.json) com uma frente e um verso por cartão.

```json
{
  "format": "hub-flashcards-v1",
  "cards": [{"front": "Onde registrar a síntese na ficha FAART?", "back": "Em Takeaways."}]
}
```

Os novos cartões começam na caixa 1. **De novo** devolve o cartão à primeira caixa e permite revê-lo em outra rodada no mesmo dia. **Difícil** mantém a caixa e agenda para amanhã. **Acertei** avança uma caixa até o limite de cinco. Os intervalos das caixas 1 a 5 são de 1, 2, 4, 8 e 16 dias.

### Registrar o tempo

Use o **Temporizador de foco** para uma contagem regressiva. Em [Tempo de estudo](https://pamellacarol04-svg.github.io/hub/#/learn?tab=study), informe a aula, escolha um curso se desejar e inicie o cronômetro. Ao terminar, confira a sessão na lista e o dia no gráfico de consistência. Guarde comprovantes de conclusão em **Certificados**.

Para trazer registros anteriores, use **Importar dados** com o [modelo de sessões](../study-heatmap-template.json). Informe a data em ano-mês-dia e a duração em minutos. Se o nome do curso não corresponder ao cadastro, a sessão entra sem vínculo.

```json
{
  "format": "hub-study-sessions-v1",
  "sessions": [{"date": "2026-12-12", "lesson": "Revisão de casos", "minutes": 60, "course": "Clínica Médica"}]
}
```

Nos três modelos, preencha a lista principal. O campo `_example` serve de referência. Teste um arquivo pequeno na prévia e confira o destino antes de importar na conta. Repetir a importação pode duplicar registros.

## Acompanhar projetos e carreira

Em **Carreira e Negócios → Projetos**, abra um projeto e personalize o painel Bento. O HUB guarda o posicionamento, o tamanho e o estilo dos blocos por projeto.

**Tarefas do projeto** usa os mesmos registros da lista de tarefas. Para uma tarefa aparecer no painel, vincule-a ao projeto correto. Alterar seu prazo no painel também altera o registro original.

- Escolha Lista simples, Lista detalhada, Checklist, Mini Kanban ou Tabela compacta para visualizar as tarefas. Filtre e ordene por estado, prioridade ou prazo.
- Use **Próximas ações** para ver tarefas disponíveis. Essa visão exclui as concluídas e bloqueadas e considera prioridade, prazo e dependências.
- A **Timeline** do painel mostra fases e tarefas por data, progresso e o dia atual. Em **Gantt & Timeline**, filtre por projeto, fase ou responsável para comparar períodos.
- Na **Matriz RACI**, adicione participantes a partir dos contatos existentes e atribua R, A, C, I ou R/A às tarefas. Cada tarefa pode ter apenas um A ou R/A; alterações são salvas automaticamente.

Use **Rede de contatos** para cadastrar pessoas, **Notas de reuniões** para registrar decisões e **Portfólio e currículo** para reunir experiências.

## Planejar um evento

Abra [Eventos](https://pamellacarol04-svg.github.io/hub/#/events) e selecione o evento antes de cadastrar informações. Se um registro parecer ausente, confira qual evento está selecionado.

| Etapa | Abas e ações |
| --- | --- |
| Preparação | Confira a **Visão geral** e distribua responsabilidades em **Tarefas e equipe**. |
| Organização | Registre **Fornecedores**, defina o local em **Visão geral** e reúna referências em **Inspirações**. |
| Participantes | Cadastre **Convidados**, prepare os **Convites** e registre as confirmações. Em **Mesas**, use o mesmo nome de mesa para agrupar pessoas. |
| Custos | Lance cada despesa uma vez em **Orçamento**. Em **Pagamentos**, acompanhe vencimentos e marque as parcelas pagas. As duas abas usam a mesma despesa. |
| Execução | Monte a **Programação** e abra **Dia do evento** para acompanhar as atividades e registrar chegadas. |
| Depois | Reúna lembranças em **Memórias**. |

O envio dos convites e a transferência de valores são manuais. Marcar uma parcela como paga atualiza o controle do evento.

## Finanças, bem-estar, documentos e viagens

- **Finanças** — lance entradas e saídas, registre assinaturas e confira as faturas em Cartões de crédito. Acompanhe dívidas e patrimônio líquido e separe compras futuras na Lista de desejos.
- **Bem-estar Mental** — registre humor, gatilhos e notas de terapia. Na [Roda da Vida](https://pamellacarol04-svg.github.io/hub/#/mind?tab=wheel), toque no gráfico, arraste os pontos ou use as barras. Confira a média das dez áreas e clique em **Salvar avaliação** para guardar a comparação.
- **Documentos** — cadastre o documento, escolha a categoria, indique o vencimento e anexe a imagem ou o PDF na conta. Use a busca e os filtros para localizar arquivos. A aba **Senhas** abre o cofre.
- **Viagens** — cadastre a viagem antes de preencher o roteiro. Confira horários e fusos dos voos e reúna reservas no Cofre de documentos da viagem. Use o Mapa mundial para destinos e o Mapa de memórias para lembranças.

## Agenda e cópias dos dados

Em **Configurações**, se a integração estiver disponível, use **Conectar Google → Escolher eventos → Sincronizar agora**. Selecione também os novos eventos criados no Google que quiser trazer. Alterações e exclusões podem se refletir nos dois calendários.

Para guardar uma cópia, use **Exportar tudo** e baixe também **Fotos (.zip)**. O JSON reúne configurações, registros e metadados dos anexos. Os arquivos ficam no ZIP separado. Há ainda exportações em CSV para finanças e em ICS para agenda. Guarde as cópias em local privado e mantenha-as fora do repositório.
