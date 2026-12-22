// Home and the hubs: [route, label, icon, a short line].
export const HUBS = [
  ['home', 'Início', 'house', 'hoje, em resumo', 'yellow'],
  ['vision', 'Visão e Identidade', 'crystal', 'quem estou me tornando', 'purple'],
  ['plan', 'Planejamento Estratégico', 'target', 'semanas, trimestres, objetivos', 'blue'],
  ['money', 'Finanças', 'wallet', 'entradas, saídas e patrimônio', 'green'],
  ['career', 'Carreira e Negócios', 'briefcase', 'projetos, pessoas e portfólio', 'blue'],
  ['learn', 'Aprendizado e Conhecimento', 'graduation', 'cursos, notas, foco e mapa de conhecimento', 'brown'],
  ['mind', 'Bem-estar Mental', 'heartbeat', 'humor, gatilhos e terapia', 'pink'],
  ['documents', 'Cofre', 'folder', 'arquivos e vencimentos', 'pink'],
  ['events', 'Eventos', 'confetti', 'convidados, orçamento e programação', 'pink'],
  ['travel', 'Viagens e Aventuras', 'airplane', 'mapa, viagens e diário', 'blue'],
];

/** Each hub's pages, shown under it in the sidebar and as tabs on the page. */
export const HUB_TABS = {
  events: [
    ['overview', 'Visão geral'], ['checklist', 'Tarefas e equipe'], ['guests', 'Convidados'],
    ['seating', 'Mesas'], ['budget', 'Orçamento'], ['payments', 'Pagamentos'],
    ['vendors', 'Fornecedores'], ['venue', 'Local e cardápio'], ['design', 'Inspirações'], ['travel', 'Viagens e hospedagem'], ['entertainment', 'Entretenimento'], ['gifts', 'Presentes e lembrancinhas'], ['clients', 'Clientes e faturas'],
    ['invites', 'Convites'], ['schedule', 'Programação'], ['eventday', 'Dia do evento']
  ],
  documents: [['files', 'Documentos'], ['passwords', 'Senhas']],
  vision: [['board', 'Quadro de visão']],
  plan: [['day', 'Diário'], ['week', 'Semanal'], ['month', 'Calendário mensal'], ['gantt', 'Gantt & Timeline'], ['dump', 'Brain Dump']],
  money: [['flow', 'Entradas e saídas'], ['subs', 'Assinaturas'], ['debt', 'Pagamento de dívidas'], ['worth', 'Patrimônio líquido'], ['wish', 'Lista de desejos'], ['cards', 'Cartões de crédito']],
  career: [['projects', 'Projetos'], ['gantt', 'Gantt & Timeline'], ['crm', 'Rede de contatos'], ['meetings', 'Notas de reuniões'], ['portfolio', 'Portfólio e currículo']],
  learn: [['courses', 'Cursos'], ['cards', 'Flashcards'], ['notes', 'FAART'], ['certs', 'Certificados'], ['study', 'Tempo de estudo'], ['estimate', 'Temporizador de foco'], ['network', 'Notas'], ['tags', 'Gestão de etiquetas'], ['map', 'Mapa do Conhecimento']],
  mind: [['therapy', 'Notas de terapia'], ['wheel', 'Roda da Vida']],
  travel: [['map', 'Mapa mundial'], ['memories', 'Mapa de memórias'], ['trips', 'Viagens'], ['itinerary', 'Roteiro de viagem'], ['tripvault', 'Cofre de documentos']],
};
