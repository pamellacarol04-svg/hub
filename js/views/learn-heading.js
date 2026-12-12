// Static copy for the academic tabs. Keep the highlight on the topic.
const headings = {
  courses: ['Formação', 'Meus', 'cursos', 'Acompanhe as aulas e o progresso de cada curso. Abra um curso para consultar a grade e as notas.'],
  cards: ['Revisão', 'Meus', 'flashcards', 'Revise os cartões de hoje e organize seus baralhos por curso.'],
  notes: ['Síntese', 'Notas', 'FAART', 'Registre os fundamentos, a apresentação clínica e a conduta de cada tema. Destaque os pontos-chave para a prova.'],
  certs: ['Conquistas', 'Meus', 'certificados', 'Guarde seus certificados e consulte a data de conclusão e a instituição emissora.'],
  study: ['Constância', 'Tempo de', 'estudo', 'Cronometre uma aula ou registre uma sessão. Veja quanto tempo você estudou em cada dia do ano.'],
  estimate: ['Planejamento', 'Temporizador de', 'foco', 'Estime quanto tempo uma tarefa vai levar e compare seu palpite com a duração real.'],
  network: ['Ideias', 'Mural de', 'notas', 'Registre ideias, encontre notas por tipo e siga os links entre assuntos.'],
  archive: ['Arquivo', 'Notas', 'arquivadas', 'Consulte as notas que você guardou e restaure as que quiser trazer de volta ao mural.'],
  tags: ['Organização', 'Pastas de', 'etiquetas', 'Organize suas etiquetas por assunto. Abra uma pasta para ver as notas e as etiquetas relacionadas.'],
  map: ['Conexões', 'Mapa do', 'conhecimento', 'Explore as relações entre notas e etiquetas. Selecione um nó para ver suas conexões.'],
};

export function learnHeading(tab, actions = '') {
  const [stamp, title, topic, description] = headings[tab];
  return `<header class="nb-heading" data-learn-tab="${tab}"><div><span class="nb-stamp">${stamp}</span>
    <h2>${title} <mark>${topic}</mark></h2><p>${description}</p></div>${actions}</header>`;
}
