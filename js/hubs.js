// Home and the hubs: [route, label, icon, a short line].
export const HUBS = [
  ['home', 'Início', 'house', 'hoje, em resumo', 'yellow'],
  ['vision', 'Visão e Identidade', 'crystal', 'quem estou me tornando', 'purple'],
  ['plan', 'Planejamento Estratégico', 'target', 'semanas, trimestres, objetivos', 'blue'],
  ['money', 'Finanças', 'wallet', 'entradas, saídas e patrimônio', 'green'],
  ['career', 'Carreira e Negócios', 'briefcase', 'projetos, pessoas e portfólio', 'blue'],
  ['learn', 'Aprendizado e Conhecimento', 'graduation', 'cursos, notas, clipes e arquivos', 'brown'],
  ['mind', 'Bem-estar Mental', 'heartbeat', 'humor, gatilhos e terapia', 'pink'],
  ['travel', 'Viagens e Aventuras', 'airplane', 'mapa, viagens e diário', 'blue'],
  ['social', 'Relacionamentos', 'users', 'datas, presentes e eventos', 'pink'],
  ['focus', 'Trabalho Profundo', 'timer', 'pomodoros e energia', 'red'],
];

/** Each hub's pages, shown under it in the sidebar and as tabs on the page. */
export const HUB_TABS = {
  vision: [['board', 'Quadro de visão']],
  plan: [['day', 'Diário'], ['week', 'Semanal'], ['twelve', 'Ano de 12 semanas'], ['okr', 'OKRs']],
  money: [['flow', 'Entradas e saídas'], ['subs', 'Assinaturas'], ['debt', 'Pagamento de dívidas'], ['worth', 'Patrimônio líquido'], ['wish', 'Lista de desejos']],
  career: [['projects', 'Projetos'], ['crm', 'Rede de contatos'], ['meetings', 'Notas de reuniões'], ['portfolio', 'Portfólio e currículo']],
  learn: [['courses', 'Cursos'], ['cards', 'Flashcards'], ['notes', 'Notas Cornell'], ['certs', 'Certificados'], ['study', 'Tempo de estudo'], ['inbox', 'Ler depois'], ['library', 'Biblioteca'], ['network', 'Etiquetas e notas'], ['map', 'Mapa do Conhecimento'], ['swipe', 'Arquivos inspiradores']],
  mind: [['mood', 'Humor'], ['triggers', 'Gatilhos'], ['therapy', 'Notas de terapia']],
  travel: [['map', 'Mapa mundial'], ['trips', 'Viagens'], ['bucket', 'Lista de desejos'], ['diary', 'Diário de viagem']],
  social: [['people', 'Pessoas e encontros'], ['gifts', 'Ideias de presentes'], ['events', 'Eventos'], ['repair', 'Diário de conflitos']],
  focus: [['timer', 'Pomodoro'], ['estimate', 'Temporizador de foco'], ['boxes', 'Blocos de tempo'], ['log', 'Registro de foco'], ['audit', 'Perdas de tempo'], ['energy', 'Mapa de energia']],
};
