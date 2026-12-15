// The guide: what each hub is for, how they connect, and the keyboard shortcuts.
import { esc, icon } from '../core.js';
import { card, hubHead } from './common.js?v=knowledge-library-removed-v1';

const PARTS = [
  ['house', 'home', 'Início', 'Veja a agenda e as tarefas de hoje. Personalize os blocos, alterne entre layouts e use o Pomodoro.'],
  ['crystal', 'vision', 'Visão e Identidade', 'Monte um quadro de visão com imagens e referências pessoais.'],
  ['target', 'plan', 'Planejamento Estratégico', 'Organize tarefas e compromissos no diário, na semana e no calendário mensal. Capture ideias no Brain Dump.'],
  ['wallet', 'money', 'Finanças', 'Registre entradas e saídas, acompanhe assinaturas, dívidas, patrimônio, desejos, cartões e faturas.'],
  ['briefcase', 'career', 'Carreira e Negócios', 'Acompanhe projetos nos painéis Bento e Gantt. Organize contatos, reuniões, portfólio e currículo.'],
  ['graduation', 'learn', 'Aprendizado e Conhecimento', 'Importe aulas, revise flashcards e edite notas FAART e Cornell. Registre sessões de estudo, gerencie certificados e explore o mapa do conhecimento.'],
  ['heartbeat', 'mind', 'Bem-estar Mental', 'Registre o humor, identifique gatilhos e guarde notas de terapia. Ajuste as dez áreas da Roda da Vida nas barras ou no gráfico.'],
  ['folder', 'documents', 'Documentos', 'Organize arquivos por categoria, consulte vencimentos e acesse o cofre de senhas.'],
  ['confetti', 'events', 'Eventos', 'Escolha o evento e acompanhe tarefas, confirmações, mesas, despesas, fornecedores, programação e memórias.'],
  ['airplane', 'travel', 'Viagens e Aventuras', 'Marque destinos nos mapas, planeje um roteiro com voos e fusos e reúna reservas e documentos por viagem.'],
];
const LINKS = [
  'O painel do projeto e a lista de tarefas usam os mesmos registros vinculados.',
  'Em Aprendizado, abra a capa de um curso para ver a grade e as sessões. Em FAART, selecione uma nota e salve as alterações na própria ficha.',
  'Em Eventos, uma despesa aparece no orçamento e em pagamentos. Marque a parcela como paga em uma das duas abas.',
  'Em Configurações, exporte os registros em JSON e baixe os anexos separadamente. A prévia usa dados fictícios.'
];
const KEYS = [['N', 'Captura rápida'], ['D', 'Caixa de captura da barra lateral'], ['/', 'Pesquisar'], ['H ou 0', 'Início'], ['P', 'Planejamento'], ['F', 'Temporizador de foco'], ['1 a 9', 'Abrir a área pelo número indicado acima']];
export function viewGuide() {
  return `${hubHead(0, 'Como Tudo se Conecta', 'O <em>Guia</em>', 'Um sistema de hubs conectados. Registre algo uma vez e ele aparece onde for necessário.')}
  <div class="guide-grid">${PARTS.map(([ic, r, t, d], i) => `<a href="#/${r}" class="guide-card card"><span class="g-ic">${icon(ic)}</span><span class="kick">${i ? `Nº ${String(i).padStart(2, '0')}` : 'Comece aqui'}</span><b>${esc(t)}</b><p class="small">${esc(d)}</p></a>`).join('')}</div>
  <div class="two-col">${card('Como os hubs <em>conversam</em>', `<ul class="take">${LINKS.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`, { cls: 'lined', pin: true })}${card('Atalhos do <em>teclado</em>', `<ul class="keys">${KEYS.map(([k, l]) => `<li><kbd>${esc(k)}</kbd><span>${esc(l)}</span></li>`).join('')}</ul>`, { tape: 'blue' })}</div>`;
}
