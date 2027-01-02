// The record engine: every kind of thing HUB keeps, its fields, and one editor for all of them.
import { S, $, esc, icon, ACTIONS, FORMS, BINDS, rerender, toast, fail, buzz, pop, openModal, closeModal, modalShell, confirmButton, today, addDays, CURRENCIES, money, dayOf, hm24, atTime } from './core.js';
import { db } from './data.js';
import { photosOf, img, addPhotos, deletePhotos, deleteFilesUnder, pickButton, ACCEPT_FILES, isPdf } from './photos.js';
import { COUNTRIES } from './worldmap.js';
export const COUNTRY_NAMES = COUNTRIES.map(c => c[0]).sort();

// ---------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------
/** Live items of a kind. Items archived by the yearly refresh are left out (they're still in S.items). */
export const items = (kind) => S.items.filter(x => x.kind === kind && !x.data?.archived);
export const allItems = (kind) => S.items.filter(x => x.kind === kind);
export const byId = (id) => S.items.find(x => x.id === id) || null;
export function hasDependencyCycle(taskId, requiredIds) {
  const visited = new Set();
  function reachesTask(id) {
    if (id === taskId) return true;
    if (visited.has(id)) return false;
    visited.add(id);
    const required = byId(id)?.data?.requires;
    return Array.isArray(required) && required.some(reachesTask);
  }
  return requiredIds.some(reachesTask);
}
export const kids = (parentId, kind) => S.items.filter(x => x.parent_id === parentId && (!kind || x.kind === kind)).sort((a, b) => (a.position || 0) - (b.position || 0) || String(a.created_at).localeCompare(String(b.created_at)));
export const dget = (x, k, d = null) => (x?.data && x.data[k] != null ? x.data[k] : d);
export const sortBy = (list, f, dir = 1) => [...list].sort((a, b) => { const x = f(a), y = f(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });

// ---------------------------------------------------------------------
// Saving (keeps S in step with the database)
// ---------------------------------------------------------------------
export async function save(row) {
  const before = row.id ? byId(row.id) : null;
  const saved = await db.save('items', row);
  const i = S.items.findIndex(x => x.id === saved.id);
  if (i >= 0) S.items[i] = saved; else S.items.push(saved);
  return saved;
}
export async function saveMany(rows) { if (!rows.length) return []; const saved = await db.insertMany('items', rows); S.items.push(...saved); return saved; }
export async function patch(x, changes) { return save({ ...x, ...changes, data: changes.data ? { ...(x.data || {}), ...changes.data } : x.data }); }
/** Delete an item, everything under it, and their photo files. */
export async function remove(id, { skipCalendarTombstone = false } = {}) {
  const gone = new Set([id]); let grew = true;
  while (grew) { grew = false; for (const x of S.items) if (x.parent_id && gone.has(x.parent_id) && !gone.has(x.id)) { gone.add(x.id); grew = true; } }
  if (!skipCalendarTombstone) {
    const eventIds = S.items
      .filter(x => gone.has(x.id) && ['event', 'block'].includes(x.kind))
      .map(x => x.data?.googleCalendar?.eventId)
      .filter(Boolean);
    await db.queueCalendarDeletions(eventIds);
  }
  await deleteFilesUnder(id);
  await db.remove('items', id);
  S.items = S.items.filter(x => !gone.has(x.id)); S.photos = S.photos.filter(p => !gone.has(p.item_id));
}
export async function removeMemoryArchiveData() {
  const ids = S.items.filter(item => ['reel', 'reflect', 'letter'].includes(item.kind)).map(item => item.id);
  for (const id of ids) if (byId(id)) await remove(id);
  return ids.length;
}
export async function removeMindJournalData() {
  const ids = S.items.filter(item => item.kind === 'journal').map(item => item.id);
  for (const id of ids) if (byId(id)) await remove(id);
  return ids.length;
}
export async function removeMediaHubData() {
  const ids = S.items.filter(item => ['book', 'watch', 'pod', 'game'].includes(item.kind)).map(item => item.id);
  for (const id of ids) if (byId(id)) await remove(id);
  const data = { ...(S.settings?.data || {}) };
  const removedReadingGoal = Object.hasOwn(data, 'readingGoal');
  delete data.readingGoal;
  if (removedReadingGoal) S.settings = await db.saveSettings({ data });
  return ids.length + Number(removedReadingGoal);
}
export async function removeKnowledgeClipsData() {
  const data = { ...(S.settings?.data || {}) };
  if (data.knowledgeClipsCleared) return 0;
  const ids = S.items.filter(item => item.kind === 'clip').map(item => item.id);
  for (const id of ids) if (byId(id)) await remove(id);
  S.settings = await db.saveSettings({ data: { ...data, knowledgeClipsCleared: true } });
  return ids.length;
}

// ---------------------------------------------------------------------
// ---------------------------------------------------------------------
// Option lists
// ---------------------------------------------------------------------
export const opts = (o) => (Array.isArray(o) ? o.map(x => (Array.isArray(x) ? x : [x, x])) : Object.entries(o));
const LEGACY_BLOCK_COLORS = { sky: '#BFDCF5', blush: '#F9C9DF', butter: '#F6E3A1', sage: '#CBE6CF', lilac: '#DCCEF3' };
export const normalizeHexColor = (value) => {
  const hex = String(value ?? '').trim();
  return /^#?[0-9a-f]{6}$/i.test(hex) ? `#${hex.replace(/^#/, '').toUpperCase()}` : null;
};
export const blockColor = (item) => normalizeHexColor(dget(item, 'color'));
export const PRIORITIES = { high: 'Alta', med: 'Média', low: 'Baixa' };
export const PLAN_CATEGORIES = { pessoal: 'Pessoal', residencia: 'Residência', medicina: 'Medicina', comissao: 'Comissão', formatura: 'Formatura' };
export const PLAN_CATEGORY_COLORS = { pessoal: '#BFDCF5', residencia: '#CBE6CF', medicina: '#F9C9DF', comissao: '#F6E3A1', formatura: '#DCCEF3' };
export const planCategories = () => Object.assign(
  Object.create(null),
  PLAN_CATEGORIES,
  S.settings?.data?.planCustomCategories || {},
);
export const APPOINTMENT_TYPES = { '': 'Selecione o tipo', prova: 'Prova', evento: 'Evento', reuniao: 'Reunião', consulta: 'Consulta', viagem: 'Viagem' };
export const LIFE_AREAS = { self: 'Eu', health: 'Saúde', career: 'Carreira', money: 'Dinheiro', love: 'Amor e amigos', home: 'Casa', travel: 'Viagens', growth: 'Crescimento' };
export const HABIT_ICONS = { drop: 'Água', sun: 'Luz da manhã', barbell: 'Movimento', book: 'Leitura', moon: 'Sono', leaf: 'Vegetais', heart: 'Autocuidado', notePencil: 'Diário', brain: 'Aprendizado', sparkle: 'Outro' };
export const CAPTURE_KINDS = { thought: 'Ideia', task: 'Tarefa', link: 'Link' };
// 1 Vision
export const MANIFEST_STATUS = { calling: 'Manifestando', arrived: 'Realizado' };
// 2 Planning
export const QUARTERS = { 1: 'Q1', 2: 'Q2', 3: 'Q3', 4: 'Q4' };
// 3 Money
export const EXP_CATS = { home: 'Casa e aluguel', food: 'Supermercado', eating: 'Restaurantes', transport: 'Transporte', shopping: 'Compras', health: 'Saúde e beleza', fun: 'Diversão e hobbies', subs: 'Assinaturas', travel: 'Viagens', gifts: 'Presentes', learning: 'Estudos', bills: 'Contas', other: 'Outro' };
export const INC_CATS = { salary: 'Salário', freelance: 'Freelancer', side: 'Renda extra', gift: 'Presente', interest: 'Juros', other: 'Outras receitas' };
export const TXN_KINDS = { out: 'Saída', in: 'Entrada' };
export const RECURRENCE_CYCLES = { none: 'Não repetir', weekly: 'Semanal', monthly: 'Mensal', quarterly: 'A cada 3 meses', yearly: 'Anual' };
export const SUB_CYCLES = { monthly: 'Mensal', yearly: 'Anual', quarterly: 'A cada 3 meses', weekly: 'Semanal' };
export const SUB_STATUS = { active: 'Ativa', paused: 'Pausada', cancelled: 'Cancelada' };
export const ACCOUNT_KINDS = { checking: 'Conta corrente', savings: 'Poupança', invest: 'Investimentos', retirement: 'Aposentadoria', ewallet: 'Carteira digital', cash: 'Dinheiro', property: 'Imóvel', other: 'Outro' };
export const WISH_STATUS = { want: 'Desejando', saving: 'Guardando', bought: 'Comprado' };
// 4 Career
export const PROJECT_STAGES = { backlog: 'A fazer', doing: 'Em andamento', review: 'Em revisão', done: 'Concluído' };
export const CONTACT_KINDS = { family: 'Família', mentor: 'Mentor', client: 'Cliente', colleague: 'Colega', recruiter: 'Recrutador', founder: 'Fundador', creative: 'Criativo', other: 'Outro' };
export const FOLIO_KINDS = { brand: 'Marca', web: 'Web e UX', photo: 'Fotografia', writing: 'Redação', campaign: 'Campanha', video: 'Vídeo', other: 'Outro' };
// 5 Learning
// 6 Health
export const CARDIO_KINDS = { run: 'Corrida', walk: 'Caminhada', cycle: 'Ciclismo', swim: 'Natação', hike: 'Trilha', other: 'Outro' };
export const MEAL_SLOTS = { b: 'Café da manhã', l: 'Almoço', d: 'Jantar', s: 'Lanche' };
export const ANGLES = { front: 'Frontal', side: 'Lateral', back: 'Costas' };
// 8 Kitchen
export const RECIPE_KINDS = { breakfast: 'Café da manhã', lunch: 'Almoço', dinner: 'Jantar', snack: 'Lanche', dessert: 'Sobremesa' };
// 9 Home
export const ROOMS = { kitchen: 'Kitchen', living: 'Living room', bedroom: 'Bedroom', bathroom: 'Bathroom', office: 'Office', laundry: 'Laundry', outdoor: 'Outdoor', whole: 'Whole home' };
export const CHORE_FREQ = { daily: 'Daily', weekly: 'Weekly', fortnightly: 'Fortnightly', monthly: 'Monthly', quarterly: 'Quarterly', yearly: 'Yearly' };
export const LIGHT = { bright: 'Bright, indirect', direct: 'Direct sun', medium: 'Medium', low: 'Low light' };
// 10 Travel
export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const zoneOptions = () => [...new Set(['America/Sao_Paulo',localZone(),'UTC','Europe/Lisbon','Asia/Tokyo',...(Intl.supportedValuesOf?.('timeZone') || [])])].map(z => [z,z.replaceAll('_',' ')]);
export const STOP_KINDS = { sight: 'Visitar', food: 'Comer', stay: 'Hospedar', move: 'Deslocamento', do: 'Fazer' };
export const BUCKET_STATUS = { dream: 'Sonhando', planned: 'Planejado', done: 'Concluído' };
// 12 Social
export const RELATIONS = { partner: 'Parceiro(a)', family: 'Família', best: 'Melhor amigo(a)', friend: 'Amigo(a)', work: 'Trabalho', other: 'Outro' };
export const GIFT_STATUS = { idea: 'Ideia', bought: 'Comprado', given: 'Entregue' };
export const OCCASIONS = { birthday: 'Aniversário', anniversary: 'Comemoração', holiday: 'Festas', thanks: 'Agradecimento', just: 'Só porque sim' };
export const CONFLICT_STATUS = { open: 'Ainda aberto', talking: 'Conversando sobre o assunto', resolved: 'Resolvido' };
// 13 Knowledge
export const CLIP_KINDS = { article: 'Artigo', video: 'Vídeo', thread: 'Thread', paper: 'Documento', newsletter: 'Newsletter', other: 'Outro' };
export const CLIP_STATUS = { read: 'Lido', archived: 'Arquivado' };
// 14 Focus
export const SESSION_KINDS = { pomodoro: 'Pomodoro', deep: 'Trabalho profundo', shallow: 'Trabalho superficial' };
export const WASTE_KINDS = { social: 'Redes sociais', news: 'Notícias', video: 'Vídeos e TV', shopping: 'Compras', phone: 'Telefone sem motivo', meetings: 'Reuniões', other: 'Outro' };
// 15 Archive
export const LETTER_STATUS = { sealed: 'Sealed', opened: 'Opened' };

const opt = (o) => () => opts(o);
const refOpts = (kind, none) => () => [['', none], ...S.items.filter(x => x.kind === kind).map(x => [x.id, x.title || 'Untitled'])];
// Field definitions. k is a column, or "d.name" for something kept in data.
// ---------------------------------------------------------------------
const F = {
  title: (label = 'Title', ph = '') => ({ k: 'title', label, type: 'text', req: true, ph, wide: true, max: 300 }),
  body: (label = 'Notes', ph = '', rows = 3) => ({ k: 'body', label, type: 'textarea', ph, wide: true, rows }),
  day: (label = 'Date', req = false) => ({ k: 'day', label, type: 'date', req }),
  amount: (label = 'Amount', req = false) => ({ k: 'amount', label, type: 'money', req }),
  cat: (label, options, o = {}) => ({ k: 'cat', label, type: 'select', options: typeof options === 'function' ? options : opts(options), ...o }),
  status: (label, options, o = {}) => ({ k: 'status', label, type: 'select', options: opts(options), ...o }),
  url: (label = 'Link') => ({ k: 'url', label, type: 'url', ph: 'https://' }),
  steps: (label = 'Steps (one per line)', ph = '') => ({ k: 'd.steps', label, type: 'steps', ph, nohint: true }),
  ref: (k, of, label, none = 'None') => ({ k, of, label, type: 'ref', none }),
  lines: (name, label, ph = '') => ({ k: 'd.' + name, label, type: 'lines', ph }),
  check: (name, label) => ({ k: 'd.' + name, label, type: 'check' }),
  d: (name, label, type = 'text', o = {}) => ({ k: 'd.' + name, label, type, ...o }),
};

const sel = (k, label, o, x = {}) => ({ k, label, type: 'select', options: typeof o === 'function' ? o : opts(o), ...x });
const planCategoryOptions = () => opts(planCategories());
const num = (name, label, x = {}) => F.d(name, label, 'number', x);
export const NOTE_TYPES = { note: 'Nota', idea: 'Ideia', quote: 'Citação', meeting: 'Reunião', guide: 'Guia', reflection: 'Reflexão', list: 'Lista' };
export const NOTE_STAGES = { captured: 'Capturada', bold: 'Em negrito', highlighted: 'Destacada', summarized: 'Resumida' };
export const NOTE_COLORS = [
  ['#F9E5D6', 'Pêssego'], ['#E8DFF8', 'Lilás'], ['#DDEFE4', 'Sálvia'],
  ['#F7DCE7', 'Rosa'], ['#DCE8F8', 'Azul'], ['#FFF0C2', 'Amarelo'], ['#F1EBDD', 'Creme'],
];
const tags = (label = 'Tags (comma separated)', ph = 'e.g. focus, habits, writing') => ({ k: 'd.tags', label, type: 'csv', wide: true, ph });
export const faartSections = [
  { k: 'body', label: 'Fundamentos', ph: 'Defina a condição e explique suas causas e mecanismos.' },
  { k: 'd.presentation', label: 'Apresentação clínica', ph: 'Descreva os sintomas, os sinais e os achados do exame físico.' },
  { k: 'd.assessment', label: 'Avaliação diagnóstica', ph: 'Liste os critérios, os exames e os diagnósticos diferenciais.' },
  { k: 'd.management', label: 'Rastreamento / Conduta', ph: 'Indique quem rastrear, como tratar e quando reavaliar.' },
  { k: 'd.takeaways', label: 'Takeaways', ph: 'Anote os pontos-chave e as pegadinhas de prova, um por linha.' },
];
export const faartFields = [
  F.title('Tema', 'Tema da nota'), F.d('discipline', 'Subtema'), F.day('Data', true),
  F.ref('parent_id', 'course', 'Curso', 'Sem curso'),
  ...faartSections.map(section => ({ ...section, type: 'textarea', rows: 3 })),
  tags('Etiquetas', 'Separe por vírgulas'),
];


export const TRIP_FOLDERS = { flight: 'Voos', stay: 'Hospedagem', insurance: 'Seguro', ticket: 'Ingressos', identity: 'Identidade e passaporte', car: 'Transporte', other: 'Outros' };
export const DOCUMENT_CATEGORIES = {
  identity: 'Identidade e passaporte', health: 'Saúde', home: 'Casa e aluguel', address: 'Endereço',
  car: 'Veículos', warranty: 'Garantias e recibos', other: 'Outros',
};
export const guestSexLabels = { Masculino:'Homem', Feminino:'Mulher', Outro:'Outro' };
const eventAmount = (label, req = false) => ({ k: 'amount', label, type: 'number', min: 0, step: .01, req });
const isScheduleItem = (item,parent) => parent && item?.parent_id===parent &&
  ['partySlot','partyEntertainment'].includes(item.kind) && !item.data?.archived;
export function scheduleParents(item) {
  const ids=item.data?.requires;
  return Array.isArray(ids)?ids.map(byId).filter(x=>isScheduleItem(x,item.parent_id)):[];
}
const scheduleFields = req => [
  F.d('time','Início','time',{req}), F.d('endTime','Término (opcional)','time'),
  F.d('scheduleDate','Data de início (padrão: dia do evento)','date'),
  F.d('endDay','Data de término (opcional)','date'),
  F.check('nextDay','Começa no dia seguinte ao evento, se não houver data de início'),
  {k:'d.requires',label:'Depende de · selecione o que precisa terminar antes',type:'dependencies',
    empty:'Nenhuma outra atividade neste evento.',
    options:x=>S.items.filter(y=>isScheduleItem(y,x.parent_id)&&y.id!==x.id)
      .map(y=>[y.id,[y.data?.scheduleDate,y.data?.time,y.title].filter(Boolean).join(' · ')])}
];
function validateSlot({id,data,parent_id}) {
  const ids=Array.isArray(data.requires)?data.requires:[];
  if(id && hasDependencyCycle(id,ids)) return 'Uma atividade não pode depender de si mesma, mesmo indiretamente.';
  if(ids.some(key=>!isScheduleItem(byId(key),parent_id))) return 'Escolha atividades deste evento.';
  const start=data.scheduleDate||byId(parent_id)?.day;
  const first=start&&!data.scheduleDate&&data.nextDay?addDays(start,1):start;
  if(data.endDay && !data.endTime) return 'Informe o horário de término.';
  if(data.endDay && first && (data.endDay<first || (data.endDay===first && data.endTime<=data.time))) return 'O término deve ser posterior ao início.';
  if(!data.time && (data.endTime || data.nextDay)) return 'Informe o horário de início.';
  if(!data.endDay && data.time && data.time===data.endTime) return 'Escolha um término diferente do início.';
  return null;
}
export const eventTaskStages = ['A fazer','Em andamento','Concluída','Cancelado'];
export const eventPriorities = [['','Sem prioridade'],['Alta','Alta'],['Média','Média'],['Baixa','Baixa']];
export const DEFS = {
  celebration: { label: 'Evento',
    validate:({day,data})=>data?.endDay && data.endDay<day?'A data de término não pode ser anterior ao início.':null,
    fields: [
    F.title('Nome do evento', 'Ex.: Minha formatura'), F.cat('Tipo', ['Formatura','Aniversário','Casamento','Encontro','Conferência','Outro']),
    F.status('Fase', ['Planejamento','Reservado','Preparativos finais','Concluído','Cancelado']), F.day('Data de início', true), F.d('endDay','Data de término (opcional)','date'), F.d('time','Horário de início','time'),
    F.d('venue','Local'), F.d('address','Endereço'), eventAmount('Orçamento total'), num('capacity','Capacidade do local',{min:1,step:1}), F.body('Observações')
  ] },
  partyHotel: {label:'Hospedagem',fields:[F.title('Hotel'),F.d('contact','Contato'),F.d('code','Código da reserva'),F.day('Prazo'),F.body('Observações')]}, partyTransport: {label:'Transporte',fields:[F.title('Trajeto'),F.day('Data'),F.d('time','Horário','time'),F.d('place','Origem e destino'),F.d('contact','Contato'),F.body('Observações')]}, partyEntertainment: {label:'Entretenimento',validate:validateSlot, fields:[F.title('Atividade'),...scheduleFields(false),F.d('owner','Responsável'),F.d('place','Local'),F.body('Detalhes')]}, partyGift: {label:'Presente ou lembrancinha',fields:[F.title('Item'),F.d('quantity','Quantidade'),F.d('owner','Responsável'),F.status('Situação',['A planejar','Encomendado','Pronto','Entregue']),F.body('Detalhes')]}, partyClient: {label:'Cliente',fields:[F.title('Nome'),F.d('contact','Contato'),F.body('Observações')]}, partyInvoice: {label:'Fatura',fields:[F.title('Descrição'),F.d('client','Cliente'),eventAmount('Valor',true),F.day('Vencimento'),F.status('Situação',['Em aberto','Paga']),F.body('Observações')]},
  partyTask: { label:'Tarefa do evento', fields:[F.title('Tarefa'), F.day('Prazo'), F.d('owner','Responsável'), sel('d.priority','Prioridade',()=>eventPriorities), F.status('Situação',eventTaskStages), F.body('Detalhes')] },
  partyRoom: { label:'Quarto', fields:[F.title('Nome do quarto','Ex.: Suíte da varanda'), num('capacity','Vagas para dormir',{min:1,step:1,req:true}), F.body('Camas e observações','Ex.: Uma cama de casal e duas de solteiro')], validate:row=>{
    if(!Number.isSafeInteger(row.data.capacity)||row.data.capacity<1) return 'Informe o número de vagas do quarto.';
    if(items('partyRoom').some(r=>r.parent_id===row.parent_id && r.id!==row.id && r.title.trim().toLowerCase()===row.title.trim().toLowerCase())) return 'Já existe um quarto com esse nome na chácara.';
    return null;
  }},
  partyGuest: { label:'Convidado', fields:[F.title('Nome'), sel('d.sex','Sexo',{'':'Não informado',...guestSexLabels}), sel('d.ageGroup','Faixa etária',[['','Não informada'],'Menor de 5 anos','5 anos ou mais']), F.status('Presença',['Pendente','Confirmado','Recusou']), F.d('group','Grupo'), F.d('contact','Telefone ou e-mail'), F.d('roomId','Quarto do titular','room'), F.d('diet','Restrições e acessibilidade'), F.check('arrived','Já chegou'),
    num('partySize','Total de pessoas (incluindo o titular)',{min:1,step:1}), num('children','Crianças incluídas no total',{min:0,step:1}),
    F.d('companions','Nomes dos acompanhantes (separe por vírgula)'), F.check('ticket','Ingresso entregue'), F.check('gift','Presente recebido'), F.check('thanks','Agradecimento enviado'),F.d('meal','Refeição'),F.check('outOfTown','Vem de fora'),F.d('arrivalDay','Chegada','date'),F.d('departureDay','Saída','date'),F.d('stay','Hospedagem'), F.body('Observações')], validate: row => {
      const count=Number(row.data.partySize ?? 1), children=Number(row.data.children ?? 0);
      if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(children)||children<0||children>count) return 'Confira o total de pessoas e o número de crianças.';
      return row.data.arrived && row.status === 'Recusou' ? 'Desmarque a chegada ou altere a presença.' : null; } },
  partyCost: { label:'Despesa ou parcela', fields:[F.title('Descrição'), F.cat('Categoria',['Espaço','Buffet','Decoração','Foto e vídeo','Música','Convites','Transporte','Outros']), eventAmount('Valor da parcela', true), F.day('Vencimento'), F.status('Pagamento',['Em aberto','Pago']), F.d('supplier','Fornecedor'), F.body('Observações')] },
  partyVendor: { label:'Fornecedor', fields:[F.title('Nome ou empresa'), F.d('service','Serviço'), F.d('contact','Contato'), F.status('Situação',['Em cotação','Contratado','Dispensado']), F.d('arrival','Horário de chegada','time'), F.url('Site ou contrato'), F.body('Combinados')] },
  partyMenu: { label:'Item do cardápio', fields:[F.title('Prato ou bebida'), F.cat('Serviço',['Entrada','Principal','Sobremesa','Bebida','Outro']), F.d('quantity','Quantidade'), F.d('diet','Opções e restrições'), F.body('Observações')] },
  partySlot: { label:'Etapa da programação', validate:validateSlot, fields:[F.title('Atividade'), ...scheduleFields(true), F.d('owner','Responsável'), F.d('place','Local'), F.status('Situação',['Prevista','Concluída']), F.body('Detalhes')] },
  partyDesign: { label:'Inspiração', photos:'many', fields:[F.title('Referência'), F.d('color','Cor','color',{default:'#FFBDE8'}), F.url('Link'), F.body('Ideias')] },
  partyInvite: { label:'Convite ou mensagem', fields:[F.title('Assunto'), F.d('group','Destinatários'), F.day('Data de envio'), F.status('Situação',['Rascunho','Enviado']), F.body('Mensagem','',6)] },
  partyMemory: { label:'Memória do evento', photos:'many', fields:[F.title('Momento'), F.body('Lembranças'), F.url('Link do álbum')] },
  address: { kind: 'document', label: 'Endereço', fields: [
    F.title('Nome do local', 'Ex.: Casa, Trabalho ou Consultório'),
    F.d('postalCode', 'CEP ou código postal', 'text', { ph: '00000-000', max: 20 }),
    F.d('country', 'País', 'text', { ph: 'Brasil' }),
    F.d('street', 'Logradouro', 'text', { wide: true, req: true, ph: 'Rua, avenida, praça…' }),
    F.d('streetNumber', 'Número', 'text', { ph: 'Ex.: 123 ou S/N' }),
    F.d('complement', 'Complemento', 'text', { ph: 'Apto, bloco, sala…' }),
    F.d('district', 'Bairro'), F.d('city', 'Cidade', 'text', { req: true }),
    F.d('state', 'Estado ou UF', 'text', { ph: 'SP' }),
    F.body('Observações', 'Ponto de referência ou instruções de entrega', 2),
  ], photos: 'many', files: true, photoLabel: 'Anexar comprovante ou foto' },
  document: { label: 'Documento', fields: [
    F.title('Nome do documento', 'Ex.: Passaporte'), F.cat('Categoria', DOCUMENT_CATEGORIES),
    F.day('Vencimento (opcional)'), F.d('reference', 'Referência', 'text', { ph: 'Ex.: Nº da apólice', wide: true }),
    F.body('Observações', 'Ex.: Onde está o original?', 2),
  ], photos: 'many', files: true, photoLabel: 'Anexar imagem ou PDF (até 8 MB por PDF)' },
  // Home
  cover:    { label: 'Banner de capa', fields: [{ k: 'title', label: 'Legenda', type: 'text', max: 120, wide: true }], photos: 'one', photoLabel: 'Adicionar foto de capa' },
  vibe:     { label: 'Vibe atual', fields: [{ k: 'title', label: 'Legenda', type: 'text', max: 140, wide: true, ph: 'Ex.: manhãs tranquilas, grandes planos' }, F.day('Mês', true)], photos: 'one', photoLabel: 'Adicionar foto da vibe ou quadro de visão' },
  habit:    { label: 'Hábito', fields: [F.title('Hábito', 'Ex.: Ler 20 páginas'), sel('d.icon', 'Ícone', HABIT_ICONS), F.cat('Área da vida', LIFE_AREAS)] },
  task:     { label: 'Tarefa', photos: 'many', photoLabel: 'Adicionar fotos', validate: row => {
    const {start,ganttFrom,ganttTo}=row.data || {};
    if (row.id && hasDependencyCycle(row.id, Array.isArray(row.data?.requires) ? row.data.requires : [])) return 'Uma tarefa não pode depender de si mesma, mesmo indiretamente.';
    if (!ganttFrom && !ganttTo) return;
    if (!row.day && !start) return 'Escolha a data da tarefa.';
    if (start && row.day && start > row.day) return 'O início deve ser anterior ao término.';
    if ((!start || !row.day || start === row.day) && (ganttFrom || '00:00') >= (ganttTo || '24:00')) return 'A hora de término deve ser posterior ao início.';
  }, fields: [F.title('Tarefa', 'Ex.: Enviar a proposta'), F.day('Fazer em'), num('fitMinutes','Duração estimada (min)',{min:1,max:1440,step:1}), sel('d.fitEnergy','Energia necessária',()=>[['2','Média'],['1','Baixa'],['3','Alta']]), sel('d.category', 'Categoria', planCategoryOptions), F.cat('Prioridade', PRIORITIES), sel('parent_id', 'Projeto', refOpts('project', 'Sem projeto')), F.status('Status', { todo: 'Pendente', doing: 'Em andamento', done: 'Concluído' }), F.d('dayBackground', 'Cor do bloco', 'color', { optionalColor:true, default:'#F4D6C6' }), F.steps('Subtarefas (uma por linha)'), F.body('Notas', '', 2)] },
  block:    { label: 'Reunião ou bloco de tempo', validate: row => {
    const { endDay, allDay } = row.data || {};
    if (endDay && endDay < row.day) return 'A data de término deve ser igual ou posterior ao início.';
    if (allDay) { row.data.start = '00:00'; row.data.end = '23:59'; }
  }, fields: [F.title('O que', 'Ex.: Reunião rápida da equipe'), F.day('Dia', true), F.d('endDay', 'Dia de término', 'date'), F.check('allDay', 'Evento do dia inteiro'), F.d('start', 'Começa', 'time', { req: true }), F.d('end', 'Termina', 'time', { req: true }), sel('d.appointmentType', 'Tipo de compromisso', APPOINTMENT_TYPES, { req: true }), sel('d.category', 'Categoria', planCategoryOptions), F.d('dayBackground', 'Cor de fundo', 'color', { optionalColor:true, default:'#F4D6C6' }), F.body('Nota', '', 2)] },
  capture:  { label: 'Item da caixa de entrada', fields: [F.title('O que', 'Uma ideia, tarefa ou link'), F.cat('Tipo', CAPTURE_KINDS), F.url('Link')] },
  // 1 Vision & Identity
  vpin:     { label: 'Foto do quadro de visão', fields: [{ k: 'title', label: 'Legenda', type: 'text', max: 140, wide: true, ph: 'Ex.: um verão tranquilo em Lisboa' }, F.cat('Área da vida', LIFE_AREAS)], photos: 'one', photoLabel: 'Adicionar foto' },
  value:    { label: 'Valor essencial', fields: [F.title('Valor', 'Ex.: Liberdade'), F.body('O que significa para mim', 'Ex.: Meu tempo é meu para gastar.', 2)] },
  antigoal: { label: 'Anti-objetivo', fields: [F.title('Eu me recuso a…', 'Ex.: Trabalhar aos fins de semana por padrão'), F.body('Por que isso importa', '', 2)] },
  manifest: { label: 'Manifestação', fields: [F.title('Estou manifestando…', 'Ex.: Um espaço com luz da manhã'), F.day('Escrito em', true), F.status('Status', MANIFEST_STATUS), F.cat('Área da vida', LIFE_AREAS), F.d('arrived', 'Aconteceu em', 'date'), F.body('Como vai parecer', '', 3)] },
  // 2 Strategic Planning
  objective:{ label: 'Objective', fields: [F.title('Objective', 'e.g. Launch the newsletter'), { k: 'num', label: 'Year', type: 'number', req: true }, sel('d.q', 'Quarter', QUARTERS), F.cat('Life area', LIFE_AREAS), { k: 'd.krs', label: 'Key results (one per line: what | target)', type: 'krs', wide: true, ph: 'Subscribers | 500\nIssues sent | 12' }] },
  goal:     { label: 'Yearly goal', fields: [F.title('Goal', 'e.g. Run a half marathon'), { k: 'num', label: 'Year', type: 'number', req: true }, F.cat('Life area', LIFE_AREAS), F.day('By'), F.steps('Steps (one per line)')] },
  sprint:   { label: '12-week year', fields: [F.title('Vision for these 12 weeks', 'e.g. Ship the portfolio and run 10k'), F.day('Week 1 starts', true), F.lines('goals', 'Goals (one per line, up to 3)')] },
  tactic:   { label: 'Weekly tactic', fields: [F.title('Tactic', 'e.g. Write 2 case studies'), sel('parent_id', '12-week year', refOpts('sprint', 'Pick one')), F.d('goal', 'For which goal', 'text', { ph: 'e.g. Ship the portfolio' })] },
  qreview:  { label: 'Quarterly review', fields: [{ k: 'num', label: 'Year', type: 'number', req: true }, sel('cat', 'Quarter', QUARTERS), num('score', 'How it went (1–10)', { min: 1, max: 10 }), F.lines('wins', 'Wins (one per line)'), F.lines('lessons', 'Lessons (one per line)'), F.lines('next', 'Next quarter, I will… (one per line)')] },
  // 3 Money
  txn:      { label: 'Movimentação', fields: [F.title('Descrição', 'Ex.: Supermercado'), F.status('Tipo', TXN_KINDS), F.amount('Valor', true), F.day('Data', true), { k: 'cat', label: 'Categoria', type: 'select', options: () => [...Object.entries(EXP_CATS), ...Object.entries(INC_CATS).map(([k, v]) => [k, `${v} (receita)`])] }, F.ref('d.card', 'creditcard', 'Cartão de crédito', 'Sem cartão'), num('installments', 'Parcelas', { min: 1, max: 48, step: 1 }), sel('d.recurrence', 'Recorrência', RECURRENCE_CYCLES, { hint: 'Repete sem data final. As ocorrências vencidas são registradas ao abrir o HUB; para parar, edite esta movimentação e escolha “Não repetir”.' }), F.body('Observações', '', 2)] },
  creditcard: { label: 'Cartão de crédito', fields: [F.title('Nome/apelido do cartão', 'Ex.: Cartão principal'), F.d('bank', 'Banco/emissor', 'text'), F.d('brand', 'Bandeira', 'text'), F.d('color', 'Cor do cartão (HEX)', 'color', { req: true, default: '#DCCEF3' }), F.d('last4', 'Últimos 4 dígitos do cartão', 'digits4', { ph: '1234', hint: 'Não informe o número completo nem o CVC.' }), F.d('limit', 'Limite total', 'money'), num('closingDay', 'Dia de fechamento', { min: 1, max: 31, step: 1 }), num('dueDay', 'Dia de vencimento', { min: 1, max: 31, step: 1 })] },
  sub:      { label: 'Subscription', fields: [F.title('Service', 'e.g. Spotify'), F.amount('Price', true), F.cat('Billed', SUB_CYCLES), F.day('First charge', true), F.status('Status', SUB_STATUS), F.check('autopay', 'Pagamento automático'), F.d('ends', 'Ends on (if it does)', 'date'), F.url('Manage link')] },
  debt:     { label: 'Debt', fields: [F.title('Debt', 'e.g. Credit card'), F.amount('Balance', true), num('rate', 'Interest rate (% a year)', { min: 0, max: 100 }), F.d('min', 'Minimum payment', 'money')] },
  account:  { label: 'Account', fields: [F.title('Account', 'e.g. High-yield savings'), F.cat('Kind', ACCOUNT_KINDS), F.amount('Balance', true)] },
  wish:     { label: 'Wish list item', fields: [F.title('Item', 'e.g. A good camera'), F.amount('Price'), F.d('saved', 'Saved so far', 'money'), F.status('Status', WISH_STATUS), F.url('Link')], photos: 'one', photoLabel: 'Add a picture' },
  // 4 Career & Business
  project:  { label: 'Projeto', fields: [F.title('Projeto', 'Ex.: Nova identidade da marca'), F.status('Etapa', PROJECT_STAGES), F.day('Prazo'), F.d('category', 'Categoria'), F.d('portfolio', 'Portfólio'), F.d('priority', 'Prioridade', 'select', { options: [['low', 'Baixa'], ['medium', 'Média'], ['high', 'Alta']], default: 'medium' }), F.d('start', 'Data de início', 'date'), F.d('plannedEnd', 'Previsão de conclusão', 'date'), F.d('progressMethod', 'Cálculo do progresso', 'select', { options: [['tasks', 'Automático por tarefas'], ['phases', 'Por fases'], ['manual', 'Manual']], default: 'tasks' }), F.d('manualProgress', 'Progresso manual (%)', 'number', { min: 0, max: 100 }), F.d('budget', 'Orçamento previsto', 'money'), F.d('nextAction', 'Próxima ação'), F.lines('phases', 'Fases (uma por linha)'), F.lines('waitingFor', 'Aguardando terceiros (um por linha)'), F.lines('quickLinks', 'Links rápidos (um URL por linha)'), F.d('journal', 'Diário do projeto', 'textarea', { rows: 3 }), F.check('favorite', 'Projeto favorito'), F.d('timelineColor', 'Cor da barra na linha do tempo (HEX)', 'color', { req: true, default: '#DCCEF3' }), F.body('Resumo', '', 3)], photos: 'many', photoLabel: 'Adicionar imagens de referência' },
  contact:  { label: 'Contato', fields: [F.title('Nome', 'Ex.: Priya Shah'), F.cat('Relacionamento', CONTACT_KINDS), F.d('coverColor', 'Cor do degradê (HEX)', 'contactTone'), F.body('Notas', '', 2)] },
  meeting:  { label: 'Notas da reunião', fields: [F.title('Reunião', 'Ex.: Reunião inicial'), F.day('Data', true), F.d('time', 'Hora', 'time'), sel('d.project', 'Projeto', refOpts('project', 'Sem projeto')), F.d('who', 'Participantes', 'text'), { ...sel('d.stage', 'Etapa', Object.entries(NOTE_STAGES)), render: false }, { ...F.body('Notas', '', 5), wikilinks: true, noteToolbar: true, stageKey: 'd.stage', stageOptions: Object.entries(NOTE_STAGES) }, F.lines('actions', 'Itens de ação (um por linha)'), { k: 'd.noteColor', label: 'Cor', type: 'palette', options: NOTE_COLORS }] },
  headshot: { label: 'Foto profissional', fields: [{ k: 'title', label: 'Legenda', type: 'text', max: 120, wide: true }], photos: 'one', photoLabel: 'Adicionar foto profissional' },
  folio:    { label: 'Projeto do portfólio', fields: [F.title('Projeto', 'Ex.: Nova identidade da Juniper'), F.cat('Tipo', FOLIO_KINDS), F.day('Concluído em'), F.url('Link do projeto'), F.body('A história (problema, processo e resultado)', '', 4)], photos: 'many', photoLabel: 'Adicionar imagens' },
  role:     { label: 'Experiência', fields: [F.title('Cargo', 'Ex.: Designer sênior'), F.d('company', 'Empresa', 'text', { req: true }), F.d('from', 'De', 'month'), F.d('to', 'Até (vazio para o cargo atual)', 'month'), F.lines('points', 'Principais resultados (um por linha)')] },
  // 5 Academic & Learning
  course:   { label: 'Curso', fields: [F.title('Curso', 'Ex.: Introdução à pesquisa UX'), F.d('code', 'Código ou plataforma', 'text'), F.d('teacher', 'Professor', 'text'), F.day('Termina em'), F.url('Link do curso'), F.steps('Grade curricular (uma semana ou módulo por linha)')] },
  deck:     { label: 'Baralho de flashcards', fields: [F.title('Baralho', 'Ex.: Métodos de pesquisa'), sel('parent_id', 'Curso', refOpts('course', 'Sem curso'), { bind: 'deck-course-select' })] },
  flash:    { label: 'Flashcard', fields: [{ ...F.title('Frente (pergunta)', 'Ex.: O que é teste com fala em voz alta?'), type: 'textarea', rows: 3 }, F.body('Verso (resposta)', '', 3), sel('parent_id', 'Baralho', refOpts('deck', 'Escolha um baralho')), tags('Etiquetas (separadas por vírgulas)', 'Ex.: cardiologia, farmacologia')] },
  cnote:    { label: 'Nota Cornell', fields: [F.title('Tema', 'Ex.: Semana 3: entrevistas'), sel('parent_id', 'Curso', refOpts('course', 'Sem curso')), F.day('Data', true), F.lines('cues', 'Perguntas-chave (uma por linha)'), F.body('Anotações (um tópico por linha)', 'Um tópico por linha', 6), F.d('summary', 'Resumo (em tópicos)', 'textarea', { wide: true, rows: 2, ph: 'Um tópico por linha' }), tags('Etiquetas (separadas por vírgula)', 'Ex.: insuficiência cardíaca, tratamento')] },
  cert:     { label: 'Certificado', fields: [F.title('Certificado', 'Ex.: Google UX Design'), F.d('issuer', 'Emitido por', 'text'), F.day('Conquistado em'), F.url('Link de verificação')], photos: 'one', files: true, photoLabel: 'Adicionar certificado (foto ou PDF)' },
  // 6 Health & Fitness
  lift:     { label: 'Musculação', fields: [F.title('Exercício', 'Ex.: Agachamento'), F.day('Data', true), num('weight', 'Peso (kg)', { min: 0, max: 1000 }), num('reps', 'Repetições', { min: 0, max: 200 }), num('sets', 'Séries', { min: 0, max: 50 }), num('target', 'Meta de repetições', { min: 1, max: 100 }), num('step', 'Aumentar este peso ao atingir a meta (kg)', { min: 0, max: 50 })] },
  cardio:   { label: 'Cardio', fields: [F.title('Sessão', 'Ex.: Corrida leve'), F.cat('Tipo', CARDIO_KINDS), F.day('Data', true), num('km', 'Distância (km)', { min: 0, max: 500 }), { k: 'num', label: 'Minutos', type: 'number', min: 0, max: 1440 }] },
  meal:     { label: 'Registro alimentar', fields: [F.title('O que comi', 'Ex.: Bowl de salmão e arroz'), F.day('Data', true), F.cat('Refeição', MEAL_SLOTS), num('cal', 'Calorias', { min: 0, max: 10000 }), num('protein', 'Proteína (g)', { min: 0, max: 1000 }), num('carbs', 'Carboidratos (g)', { min: 0, max: 1000 }), num('fat', 'Gorduras (g)', { min: 0, max: 1000 })] },
  measure:  { label: 'Medidas corporais', fields: [F.day('Data', true), num('weight', 'Peso (kg)', { min: 0, max: 500 }), num('waist', 'Cintura (cm)', { min: 0, max: 300 }), num('hips', 'Quadril (cm)', { min: 0, max: 300 }), num('chest', 'Peito (cm)', { min: 0, max: 300 }), num('arm', 'Braço (cm)', { min: 0, max: 150 })] },
  physique: { label: 'Foto de progresso', fields: [F.day('Data', true), F.cat('Ângulo', ANGLES), { k: 'title', label: 'Nota', type: 'text', max: 140, wide: true }], photos: 'one', photoLabel: 'Adicionar foto (privada)' },
  // 7 Mental Wellness
  therapy:  { label: 'Sessão de terapia', fields: [F.title('Sobre o que conversamos', 'Ex.: Limites no trabalho'), F.day('Data', true), F.d('who', 'Com quem', 'text'), F.body('Notas', '', 5), F.lines('takeaways', 'Aprendizados (um por linha)'), F.lines('homework', 'Para praticar até a próxima sessão (um por linha)')] },
  // 8 Kitchen & Nutrition
  recipe:   { label: 'Receita', fields: [F.title('Receita', 'Ex.: Bowl de salmão com missô'), F.cat('Refeição', RECIPE_KINDS), num('mins', 'Minutos', { min: 0, max: 1440 }), num('serves', 'Porções', { min: 1, max: 50 }), F.lines('ingredients', 'Ingredientes (um por linha)'), F.body('Modo de preparo', '', 4), F.url('Link da receita'), tags('Etiquetas (separadas por vírgulas)')], photos: 'one', photoLabel: 'Adicionar foto de capa' },
  grocery:  { label: 'Item da lista de compras', fields: [F.title('Item', 'Ex.: Azeite')] },
  // 9 Home & Lifestyle
  chore:    { label: 'Tarefa doméstica', fields: [F.title('Tarefa', 'Ex.: Trocar os lençóis'), F.cat('Ambiente', ROOMS), sel('d.freq', 'Frequência', CHORE_FREQ), F.day('Última vez'), F.d('who', 'Responsável', 'text')] },
  plant:    { label: 'Planta', fields: [F.title('Planta', 'Ex.: Monstera'), F.d('where', 'Onde fica', 'text'), num('every', 'Regar a cada (dias)', { min: 1, max: 90 }), F.day('Última rega'), sel('d.light', 'Luz', LIGHT), F.body('Cuidados', '', 2)], photos: 'one', photoLabel: 'Adicionar foto' },
  belonging:{ label: 'Item do inventário', fields: [F.title('Item', 'Ex.: Sofá'), F.cat('Ambiente', ROOMS), F.amount('Valor'), F.day('Comprado em'), F.d('serial', 'Modelo ou número de série', 'text')], photos: 'many', photoLabel: 'Adicionar fotos' },
  warranty: { label: 'Garantia ou manual', fields: [F.title('Produto', 'Ex.: Cafeteira'), F.day('Comprado em'), F.d('ends', 'Garantia termina em', 'date'), F.amount('Preço'), F.d('store', 'Comprado em', 'text'), F.url('Link do manual ou suporte')], photos: 'many', files: true, photoLabel: 'Adicionar recibo, garantia ou manual' },
  room:     { label: 'Quadro de ambiente', fields: [F.title('Quadro', 'Ex.: Um quarto mais tranquilo'), F.cat('Ambiente', ROOMS), F.d('palette', 'Paleta', 'text', { ph: 'Ex.: areia, verde-menta, madeira clara' }), F.body('A visão', '', 2)], photos: 'many', photoLabel: 'Adicionar inspiração' },
  // 10 Travel & Adventure
  trip:     { label: 'Viagem', fields: [F.title('Viagem', 'Ex.: Kyoto na primavera'), F.day('Saída', true), F.d('back', 'Retorno', 'date'), sel('d.zone','Fuso da viagem',()=>[['','Escolher fuso'],...zoneOptions()]), F.d('place', 'Destino', 'text', { ph: 'Ex.: Kyoto, Japão' }), F.d('country', 'País', 'country'), F.d('color', 'Cor dos detalhes', 'color', { default: '#2A65A6' }), F.lines('packing', 'Lista de bagagem (um item por linha)'), F.d('groupInfo','Grupo e cidades de origem (opcional)','textarea',{wide:true,ph:'Ex.: 3 adultos de São Paulo e 2 de Recife'}), F.d('foodInfo','Preferências e restrições alimentares (opcional)','textarea',{wide:true,ph:'Ex.: opções vegetarianas'})] },
  memoryPlace: { label: 'Lugar', fields: [
    F.title('Lugar', 'Ex.: Jardim Botânico'), F.day('Dia da visita', true),
    F.d('lat', 'Latitude', 'number', {min:-85,max:85,req:true}), F.d('lng', 'Longitude', 'number', {min:-180,max:180,req:true}),
    F.body('O que quero lembrar', '', 2)
  ] },
  memoryAlbum: { label: 'Fotos', fields: [
    sel('parent_id', 'Lugar', () => items('memoryPlace').filter(p => p.parent_id === S.ui.memoryTrip).map(p => [p.id,p.title]), {req:true}),
    F.day('Data das fotos', true), F.d('author', 'Quem fotografou?', 'text', {ph:'Eu'}), F.body('Legenda', '', 2)
  ], photos:'many', photoLabel:'Escolher fotos' },
  tripPerk: { label:'Benefício de viagem', fields:[
    F.title('Cartão ou programa (sem número)', 'Ex.: Priority Pass'),
    F.cat('Tipo', {card:'Cartão de crédito',air:'Companhia aérea',hotel:'Hotel'}),
    F.d('owner','Viajante','text',{req:true,ph:'Ex.: Ana'}),
    F.d('tier','Categoria','text',{ph:'Ex.: Gold'}),
    F.d('guests','Convidados na sala VIP','number',{min:0,step:1}),
    F.d('bags','Malas despachadas grátis','number',{min:0,step:1}),
    F.check('lounge','Acesso à sala VIP'), F.check('priority','Embarque prioritário'),
    F.check('upgrade','Possibilidade de upgrade'),
    F.body('Condições de uso','Ex.: Dois acessos por ano. Não inclua números de cartão.',2)
  ] },
  tripTask: { label:'Tarefa da viagem', fields:[
    F.title('Tarefa'), F.d('owner','Responsável','text',{ph:'Ex.: Eu ou Ana'}),
    F.day('Prazo',true), F.status('Situação', ['A fazer','Em andamento','Concluída']),
    F.body('Observações','',2)
  ] },
  tripDoc: { label: 'Documento de viagem', fields: [
    F.title('Documento', 'Ex.: Confirmação do hotel'), sel('parent_id', 'Viagem', refOpts('trip', 'Escolha uma viagem'), { req: true }),
    F.cat('Pasta', TRIP_FOLDERS), F.d('code', 'Código de reserva'), F.day('Data'),
    F.body('Instruções ou observações', 'Ex.: Retire as chaves na recepção.'),
    F.check('private', 'Privado · ocultar detalhes e excluir da impressão'),
  ], photos: 'many', files: true, photoLabel: 'Anexar fotos ou PDFs (até 8 MB por PDF)' },
  flight: { label:'Voo', fields:[
    F.title('Número do voo','Ex.: TP 104'), F.d('passenger','Passageiro','text',{req:true}), F.d('legs','Trechos','number',{min:1,step:1}),
    F.d('from','Origem','text',{req:true}), F.d('to','Destino','text',{req:true}),
    F.day('Data de partida',true), F.d('time','Horário de partida','time',{req:true}),
    sel('d.zone','Fuso da partida',zoneOptions,{wide:true,req:true}),
    F.d('arrivalDay','Data de chegada','date',{req:true}), F.d('arrival','Horário de chegada','time',{req:true}),
    sel('d.arrivalZone','Fuso da chegada',zoneOptions,{wide:true,req:true}),
    F.d('code','Código de reserva'), F.check('private','Excluir reserva do cofre e da impressão'), F.body('Observações','',2)
  ] },
  stop:     { label: 'Parada no roteiro', fields: [F.title('O que fazer', 'Ex.: Fushimi Inari ao nascer do sol'), sel('parent_id', 'Viagem', refOpts('trip', 'Escolha uma viagem')), F.day('Dia', true), F.d('time', 'Hora', 'time'), sel('d.zone','Fuso do compromisso',()=>[['','Usar fuso da viagem'],...zoneOptions()]), F.cat('Tipo', STOP_KINDS), F.amount('Custo'), F.url('Link ou reserva'), F.d('code', 'Código de reserva'), F.check('private', 'Excluir reserva do cofre e da impressão')] },
  bucket:   { label: 'Lista de desejos', fields: [F.title('Sonho', 'Ex.: Ver a aurora boreal'), F.status('Status', BUCKET_STATUS), F.day('Concluído em')] },
  tdiary:   { label: 'Registro de viagem', fields: [F.title('Lugar', 'Ex.: Lisboa'), F.day('Data', true), F.d('country', 'País', 'country'), F.body('O que quero lembrar', '', 4)], photos: 'many', photoLabel: 'Adicionar foto principal' },
  // 12 Relationship & Social
  person:   { label: 'Pessoa', fields: [F.title('Nome', 'Ex.: Maya'), F.cat('É meu', RELATIONS), F.day('Aniversário'), F.d('anniv', 'Comemoração', 'date'), F.d('sizes', 'Tamanhos', 'text', { ph: 'Ex.: Camisa M · Sapato 38 · Anel 6' }), F.d('likes', 'Preferências', 'text', { ph: 'Ex.: matcha, câmeras analógicas' }), F.body('Notas', '', 2)], photos: 'one', photoLabel: 'Adicionar foto' },
  gift:     { label: 'Ideia de presente', fields: [F.title('Presente', 'Ex.: Câmera analógica'), sel('d.person', 'Para', refOpts('person', 'Escolha uma pessoa')), F.cat('Ocasião', OCCASIONS), F.amount('Preço'), F.d('size', 'Tamanho', 'text'), F.status('Status', GIFT_STATUS), F.url('Link')], photos: 'one', photoLabel: 'Adicionar imagem' },
  event:    { label: 'Evento', fields: [F.title('Evento', 'Ex.: Jantar de aniversário da Maya'), F.day('Data', true), F.d('time', 'Hora', 'time'), F.d('place', 'Local', 'text'), F.amount('Orçamento'), F.lines('guests', 'Convidados (um por linha)'), F.steps('Para fazer (um por linha)'), F.body('Notas', '', 2)], photos: 'many', photoLabel: 'Adicionar inspiração' },
  conflict: { label: 'Registro de conflito', fields: [F.title('Sobre o que foi', 'Ex.: Mais um plano cancelado'), F.day('Data', true), sel('d.person', 'Com', refOpts('person', 'Outra pessoa')), F.d('happened', 'O que aconteceu (apenas os fatos)', 'textarea', { wide: true, rows: 2 }), F.d('felt', 'O que senti', 'text'), F.d('theirs', 'Ponto de vista deles, com justiça', 'textarea', { wide: true, rows: 2 }), F.d('need', 'Do que preciso', 'text'), F.status('Status', CONFLICT_STATUS), F.body('Como resolvemos', '', 2)] },
  // 13 Knowledge Vault
  clip:     { label: 'Recorte', fields: [F.title('Título', ''), F.url('Link'), F.cat('Tipo', CLIP_KINDS), F.status('Status', CLIP_STATUS), tags(), F.body('Trechos importantes e por que isso importa', '', 4)] },
  swipe:    { label: 'Arquivo inspirador', fields: [{ k: 'title', label: 'Por que é bom', type: 'text', max: 200, wide: true }, F.url('Fonte'), tags()], photos: 'one', photoLabel: 'Adicionar captura de tela' },
  zettel:   { label: 'Nota', fields: [F.title('Título', 'Ex.: Hábitos vencem metas'), sel('d.noteType', 'Tipo de nota', NOTE_TYPES), sel('d.stage', 'Etapa', NOTE_STAGES), sel('parent_id', 'Curso', refOpts('course', 'Sem curso')), { ...F.body('Nota. Vincule outras notas com [[Título da nota]]', '**Negrito**, ==destaque== ou - [ ] para tarefas', 6), wikilinks: true }, F.d('summary', 'Com minhas palavras', 'textarea', { rows: 3, wide: true, ph: 'Escreva seu resumo' }), tags('Etiquetas', 'Separe por vírgulas')] },
  // 14 Time-Boxing & Deep Work
  session:  { label: 'Sessão de foco', fields: [F.title('No que trabalhei', ''), F.day('Data', true), { k: 'num', label: 'Minutos', type: 'number', req: true, min: 1, max: 600 }, F.cat('Tipo', SESSION_KINDS), sel('parent_id', 'Tarefa', refOpts('task', 'Sem tarefa'))] },
  study:    { label: 'Sessão de estudo', fields: [F.title('O que estudei', 'Ex.: Revisão de flashcards'), F.day('Data', true), { k: 'num', label: 'Minutos', type: 'number', req: true, min: 1, max: 1440 }, F.ref('parent_id', 'course', 'Curso', 'Estudo livre')] },
  waste:    { label: 'Perda de tempo', fields: [F.title('O que aconteceu', 'Ex.: Naveguei pelas redes depois do almoço'), F.day('Data', true), { k: 'num', label: 'Minutos', type: 'number', req: true, min: 1, max: 1440 }, F.cat('Tipo', WASTE_KINDS), F.d('instead', 'O que eu poderia fazer', 'text')] },
  // 15 Memory Archive
};
export const kindOf = (k) => DEFS[k]?.kind || k;

// ---------------------------------------------------------------------
// Form controls
// ---------------------------------------------------------------------
const getv = (x, k) => (k.startsWith('d.') ? dget(x, k.slice(2)) : x?.[k]);
const decimals = () => { try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: S.settings.currency || 'USD' }).resolvedOptions().maximumFractionDigits; } catch { return 2; } };
/** Five faces for mood, energy and focus. */
export const FACES = ['', '😣', '🙁', '😐', '🙂', '😄'];
export function scaleInput(name, v, label) {
  return `<div class="scale" role="radiogroup" aria-label="${esc(label)}">${[1, 2, 3, 4, 5].map(n => `<label class="rate face"><input type="radio" name="${name}" value="${n}" ${Number(v) === n ? 'checked' : ''}><span aria-hidden="true">${FACES[n]}</span><span class="sr-only">${n} of 5</span></label>`).join('')}</div>`;
}
export function ratingInput(name, v, label) {
  return `<div class="rating" role="radiogroup" aria-label="${esc(label)}">${[1, 2, 3, 4, 5].map(n => `<label class="rate"><input type="radio" name="${name}" value="${n}" ${Number(v) === n ? 'checked' : ''}><span aria-hidden="true">${n}</span><span class="sr-only">${n} of 5</span></label>`).join('')}</div>`;
}
export const eventRooms=id=>items('partyRoom').filter(r=>r.parent_id===id).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR',{numeric:true}));
export function roomOptions(rooms,current){
  return [['','Sem quarto'],...rooms.map(r=>[r.id,r.title]),['offsite','Não pernoita']].map(([id,title])=>
    `<option value="${esc(id)}" ${current===id?'selected':''}>${esc(title)}</option>`).join('');
}
export function fieldHtml(f, x = {}) {
  if(f.k==='d.arrived' && x.kind==='partyGuest' && byId(x.parent_id)?.data?.endDay) f={...f,label:'Já chegou no primeiro dia'};
  const v = getv(x, f.k); const name = f.k.replace('.', '__'); const id = 'f-' + name;
  const lab = `<span>${esc(f.label)}${f.req ? '' : ''}</span>`;
  const wide = f.wide || ['textarea', 'lines', 'tags', 'members', 'dependencies'].includes(f.type) ? ' wide' : '';
  switch (f.type) {
    case 'textarea': {
      const stageName = (f.stageKey || '').replace('.', '__');
      const stageValue = f.stageKey ? getv(x, f.stageKey) : '';
      const toolbar = f.noteToolbar ? `<div class="pj-note-editor-toolbar">
        <div class="pj-note-editor-tools" aria-label="Formatação da nota">
          <button type="button" data-action="pj-note-format" data-format="bold" aria-label="Negrito"><b>B</b></button>
          <button type="button" data-action="pj-note-format" data-format="highlight" aria-label="Realce">H</button>
          <button type="button" data-action="pj-note-format" data-format="wikilink" aria-label="Vincular nota">[[ ]]</button>
          <button type="button" data-action="pj-note-format" data-format="tag" aria-label="Etiqueta">#</button>
          <button type="button" data-action="pj-note-format" data-format="check" aria-label="Lista de tarefas">□</button>
          <button type="button" data-action="pj-note-format" data-format="quote" aria-label="Citação">“</button>
        </div>
        ${stageName ? `<div class="pj-note-editor-stage"><span>Etapa</span><select class="input" name="${stageName}" aria-label="Etapa da nota">${((f.stageOptions || [])).map(([key,label]) => `<option value="${esc(key)}" ${String(stageValue || '') === String(key) ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></div>` : ''}
      </div>` : '';
      const textarea = `<textarea class="input" id="${id}" name="${name}" rows="${f.rows || 3}" maxlength="${f.max || 20000}"${f.req ? ' required' : ''}${f.wikilinks ? ' data-wikilink-input' : ''}${f.noteToolbar ? ' data-note-editor' : ''} placeholder="${esc(f.ph || '')}">${esc(v || '')}</textarea>`;
      if (f.noteToolbar) return `<div class="field${wide} pj-note-body-field">${lab}<label class="sr-only" for="${id}">${esc(f.label)}</label>${toolbar}${textarea}</div>`;
      return `<label class="field${wide}">${lab}${textarea}</label>`;
    }
    case 'lines': return `<label class="field${wide}">${lab}<textarea class="input" id="${id}" name="${name}" rows="5" placeholder="${esc(f.ph || 'One per line')}">${esc((v || []).join('\n'))}</textarea></label>`;
    case 'date': return `<label class="field">${lab}<input class="input" type="date" id="${id}" name="${name}" value="${esc(v || '')}" ${f.req ? 'required' : ''}></label>`;
    case 'month': return `<label class="field">${lab}<input class="input" type="month" id="${id}" name="${name}" value="${esc(String(v || x.__default?.month || '').slice(0, 7))}" ${f.req ? 'required' : ''}></label>`;
    case 'time': return `<label class="field">${lab}<input class="input" type="time" id="${id}" name="${name}" value="${esc(String(v || '').slice(0, 5))}" ${f.req ? 'required' : ''}></label>`;
    case 'money': return `<label class="field">${lab}<input class="input num" inputmode="decimal" id="${id}" name="${name}" value="${v ?? ''}" placeholder="0${decimals() ? '.00' : ''}" ${f.req ? 'required' : ''}></label>`;
    case 'number': return `<label class="field">${lab}<input class="input num" type="number" inputmode="decimal" id="${id}" name="${name}" value="${v ?? ''}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''} step="${f.step ?? 'any'}" ${f.req ? 'required' : ''}></label>`;
    case 'digits4': return `<label class="field">${lab}<input class="input num" type="text" inputmode="numeric" id="${id}" name="${name}" value="${esc(v ?? '')}" maxlength="4" pattern="[0-9]{4}" placeholder="${esc(f.ph || '')}" autocomplete="off">${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ''}</label>`;
    case 'contactTone': {
      const hex = normalizeHexColor(v) || '';
      return `<div class="field wide"><label for="${id}">${lab}</label>
        <div class="contact-cover contact-preview"><span class="contact-stars" aria-hidden="true">✦</span></div>
        <span class="hex-wrap"><input type="color" data-bind="hex-color-picker" aria-label="Escolher cor">
        <input class="input" type="text" id="${id}" name="${name}" value="${hex}" maxlength="7" data-bind="hex-color-input" spellcheck="false"></span>
        <button class="btn sm ghost" type="button" data-action="contact-default">Usar cor da categoria</button></div>`;
    }
    case 'color': {
      const color = normalizeHexColor(v) || (f.optionalColor ? null : LEGACY_BLOCK_COLORS[x.cat]) || normalizeHexColor(f.default) || '#BFDCF5';
      return `<label class="field">${lab}<span class="hex-wrap"><input type="color" value="${color}" data-bind="hex-color-picker" aria-label="Escolher cor"><input class="input" type="text" id="${id}" name="${name}" value="${f.optionalColor && !normalizeHexColor(v) ? '' : color}" placeholder="Padrão" maxlength="7" pattern="#?[0-9A-Fa-f]{6}" spellcheck="false" inputmode="text" data-bind="hex-color-input" ${f.req ? 'required' : ''} aria-label="Código hexadecimal da cor"></span></label>`;
    }
    case 'url': return `<label class="field${wide}">${lab}<input class="input" type="url" id="${id}" name="${name}" value="${esc(v || '')}" placeholder="https://"></label>`;
    case 'check': return `<label class="switch${wide}"><input type="checkbox" name="${name}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>`;
    case 'rating': return `<div class="field">${lab}${ratingInput(name, v, f.label)}</div>`;
    case 'palette': {
      const selected = normalizeHexColor(v) || f.options[0]?.[0];
      return `<div class="field pj-note-palette-field"><span>${esc(f.label)}</span><div class="pj-note-palette" role="radiogroup" aria-label="${esc(f.label)}">${f.options.map(([color,label]) => `<label class="pj-note-color-choice" title="${esc(label)}"><input type="radio" name="${name}" value="${esc(color)}" ${selected === color ? 'checked' : ''} aria-label="${esc(label)}"><span style="--note-choice:${esc(color)}"></span></label>`).join('')}</div></div>`;
    }
    case 'select': return `<label class="field${wide}">${lab}<select class="input" id="${id}" name="${name}" ${f.bind ? `data-bind="${esc(f.bind)}"` : ''} ${f.req ? 'required' : ''}>${((typeof f.options === 'function' ? f.options() : f.options) || []).map(([k, l]) => `<option value="${esc(k)}" ${String(v ?? x.__default?.[f.k] ?? '') === String(k) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ''}</label>`;
    case 'tags': return `<div class="field wide">${lab}<div class="chips">${f.options.map(t => `<label class="chip"><input type="checkbox" name="${name}" value="${esc(t)}" ${(v || []).includes(t) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div></div>`;
    case 'dependencies': { const options=typeof f.options==='function'?f.options(x):f.options; const selected = Array.isArray(v) ? v : []; return `<div class="field wide task-dependencies-field">${lab}<div class="task-dependency-options">${options.map(([id, title]) => `<label class="task-dependency-chip"><input type="checkbox" name="${name}" value="${esc(id)}" ${selected.includes(id) ? 'checked' : ''}> ${esc(title)}</label>`).join('') || `<small class="muted">${esc(f.empty||'Nenhuma outra tarefa neste projeto.')}</small>`}</div></div>`; }
    case 'currency': { const cur = v || x.__default?.currency || S.settings.currency || 'USD'; return `<label class="field">${lab}<select class="input" id="${id}" name="${name}">${CURRENCIES.map(([c, n]) => `<option value="${c}" ${cur === c ? 'selected' : ''}>${c} · ${esc(n)}</option>`).join('')}</select></label>`; }
    case 'room': return `<label class="field">${lab}<select class="input" id="${id}" name="${name}">${roomOptions(eventRooms(x.parent_id),v)}</select></label>`;
    case 'ref': { const hs = S.items.filter(g => g.kind === f.of); const cur = v || x.__default?.[f.k] || ''; return `<label class="field">${lab}<select class="input" id="${id}" name="${name}"><option value="">${esc(f.none || 'None')}</option>${hs.map(g => `<option value="${esc(g.id)}" ${cur === g.id ? 'selected' : ''}>${esc(g.title || g.data?.name || 'Untitled')}</option>`).join('')}</select></label>`; }
    case 'hobby': { const hs = S.items.filter(g => g.kind === 'hobby'); const cur = v || x.__default?.parent_id || ''; return `<label class="field">${lab}<select class="input" id="${id}" name="${name}"><option value="">No</option>${hs.map(g => `<option value="${esc(g.id)}" ${cur === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</select></label>`; }
    case 'steps': { const list = (v || []).map(st => (typeof st === 'string' ? st : st.t)); return `<label class="field wide">${lab}<textarea class="input lined" id="${id}" name="${name}" rows="${Math.max(3, list.length + 1)}" placeholder="${esc(f.ph || '')}">${esc(list.join('\n'))}</textarea>${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : f.nohint ? '' : '<small class="muted">Small steps count. Add “+20” to the end of a hard one for more XP.</small>'}</label>`; }
    case 'krs': { const list = (v || []).map(k => `${k.t}${k.target != null && k.target !== '' ? ` | ${k.target}` : ''}`); return `<label class="field wide">${lab}<textarea class="input" id="${id}" name="${name}" rows="${Math.max(3, list.length + 1)}" placeholder="${esc(f.ph || '')}">${esc(list.join('\n'))}</textarea><small class="muted">Update progress on the card itself.</small></label>`; }
    case 'csv': return `<label class="field wide">${lab}<input class="input" id="${id}" name="${name}" value="${esc((v || []).join(', '))}" placeholder="${esc(f.ph || '')}" maxlength="400"></label>`;
    case 'country': { const cur = v || ''; return `<label class="field">${lab}<select class="input" id="${id}" name="${name}"><option value="">Pick a country</option>${COUNTRY_NAMES.map(c => `<option ${cur === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`; }
    case 'scale': return `<div class="field">${lab}${scaleInput(name, v, f.label)}</div>`;
    case 'when': { const d0 = v ? dayOf(v) : (x.__default?.day || x.day || today()); return `<div class="field">${lab}<div class="when"><input class="input" type="date" name="${name}__d" value="${esc(d0)}" aria-label="${esc(f.label)} date"><input class="input" type="time" name="${name}__t" value="${esc(v ? hm24(v) : (x.__default?.time || ''))}" aria-label="${esc(f.label)} time"></div></div>`; }
    default: return `<label class="field${wide}">${lab}<input class="input" id="${id}" name="${name}" value="${esc(v ?? '')}" maxlength="${f.max || 300}" placeholder="${esc(f.ph || '')}" ${f.req ? 'required' : ''}></label>`;
  }
}
const toNum = (s) => { const t = String(s ?? '').replace(/[^\d.\-]/g, ''); return t === '' || t === '-' || t === '.' ? null : Number(t); };
/** Read a form back into a row (columns plus data). Returns { row, error }. */
export function readForm(f, fields, base = {}) {
  const row = { ...base, data: { ...(base.data || {}) } }; const whens = [];
  for (const fd of fields) {
    const name = fd.k.replace('.', '__'); let v;
    switch (fd.type) {
      case 'check': v = Boolean(f.elements[name]?.checked); break;
      case 'rating': case 'scale': v = toNum(f.querySelector(`input[name="${name}"]:checked`)?.value); break;
      case 'steps': { const old = (base.data?.steps || []).map(st => (typeof st === 'string' ? { t: st, done: false } : st)); v = String(f.elements[name]?.value || '').split(/\r?\n/).map(t => t.trim()).filter(Boolean).slice(0, 60).map(t => { const previous = old.find(o => o.t === t); return { ...previous, t, done: Boolean(previous?.done) }; }); break; }
      case 'hobby': case 'ref': v = String(f.elements[name]?.value || '') || null; break;
      case 'time': case 'month': v = String(f.elements[name]?.value || '') || null; break;
      case 'tags': case 'members': case 'dependencies': v = [...f.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value); break;
      case 'when': { whens.push([fd, name]); continue; }
      case 'krs': { const old = base.data?.krs || []; v = String(f.elements[name]?.value || '').split(/\r?\n/).map(t => t.trim()).filter(Boolean).slice(0, 12).map(line => { const [t, tg] = line.split('|').map(z => z.trim()); const o = old.find(k => k.t === t); const target = toNum(tg); return { t: t.slice(0, 200), target: target ?? o?.target ?? 100, cur: o?.cur ?? 0 }; }); break; }
      case 'csv': v = String(f.elements[name]?.value || '').split(',').map(t => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean).slice(0, 20); break;
      case 'country': v = String(f.elements[name]?.value || '') || null; break;
      case 'lines': v = String(f.elements[name]?.value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).slice(0, 200); break;
      case 'money': case 'number': v = toNum(f.elements[name]?.value); break;
      case 'digits4': {
        v = String(f.elements[name]?.value ?? '').trim() || null;
        if (v && !/^\d{4}$/.test(v)) return { error: `${fd.label} deve conter exatamente 4 dígitos.` };
        break;
      }
      case 'contactTone': {
        if (!f.elements[name]) continue;
        const raw = f.elements[name].value.trim();
        v = raw ? normalizeHexColor(raw) : null;
        if (raw && !v) return { error: 'Use seis dígitos no código HEX, como #FFBDE8.' };
        break;
      }
      case 'color': {
        if (fd.optionalColor && !f.elements[name]?.value.trim()) { v = null; break; }
        v = normalizeHexColor(f.elements[name]?.value);
        if (!v) return { error: `${fd.label} deve ser um código hexadecimal válido, como #AABBCC.` };
        break;
      }
      default: v = String(f.elements[name]?.value ?? '').trim(); if (v === '') v = null;
    }
    if ((fd.k === 'num' || fd.k === 'd.target') && fd.type === 'select') v = toNum(v);
    if (fd.req && (v == null || v === '' || (Array.isArray(v) && !v.length))) return { error: `${fd.label} is needed.` };
    if (fd.type === 'url' && v && !/^https?:\/\//i.test(v)) v = 'https://' + v;
    if (fd.min != null && typeof v === 'number' && v < fd.min) return { error: `${fd.label} must be at least ${fd.min}.` };
    if (fd.max != null && typeof v === 'number' && fd.type !== 'text' && v > fd.max) return { error: `${fd.label} can be at most ${fd.max}.` };
    if (fd.k.startsWith('d.')) row.data[fd.k.slice(2)] = v; else row[fd.k] = v;
  }
  // Dates with times (local time).
  for (const [fd, name] of whens) {
    const d = f.elements[name + '__d']?.value; const t = f.elements[name + '__t']?.value;
    const v = d ? atTime(d, t || '09:00') : null; if (fd.req && !v) return { error: `${fd.label} is needed.` };
    row[fd.k] = v; if (fd.k === 'at' && d) row.day = d;
  }
  if ('title' in row && row.title == null) row.title = '';
  return { row };
}

// ---------------------------------------------------------------------
// One editor for everything
// ---------------------------------------------------------------------
/** Pages can adjust a row before it's saved (BEFORE[kind](row, old)) and react after (AFTER[kind](row, isNew)). */
export const AFTER = {};
export const BEFORE = {};
BEFORE.address = row => {
  row.cat = 'address';
  const code = row.data.postalCode || '';
  if (/^\d{8}$/.test(code)) row.data.postalCode = code.slice(0, 5) + '-' + code.slice(5);
};
AFTER.address = (_, isNew) => {
  if (isNew) { S.ui.documentCat = 'address'; S.ui.documentQuery = ''; }
};
AFTER.document = async (saved, isNew) => {
  const history = dget(saved, 'history') || [];
  await patch(saved, { data: { history: [
    { at: new Date().toISOString(), icon: isNew ? 'plus' : 'edit', title: isNew ? 'Documento criado' : 'Documento atualizado', description: isNew ? 'Cadastro iniciado.' : 'Informações ou anexos foram alterados.' },
    ...history
  ].slice(0, 200) } });
};
BEFORE.block = (row) => { row.data.meet = row.data.appointmentType === 'reuniao'; };
BINDS['hex-color-picker'] = (input, type) => {
  if (type !== 'input' && type !== 'change') return;
  const text = input.closest('.hex-wrap')?.querySelector('input[type="text"]');
  if (text) text.value = input.value.toUpperCase();
};
BINDS['hex-color-input'] = (input, type) => {
  const color = normalizeHexColor(input.value);
  if (!color) return;
  const picker = input.closest('.hex-wrap')?.querySelector('input[type="color"]');
  if (picker) picker.value = color;
  if (type === 'change') input.value = color;
};
BINDS['deck-course-select'] = (input, type) => {
  if (type !== 'change') return;
  const picker = input.closest('form')?.querySelector('[data-bind="deck-course-color"]');
  if (!picker) return;
  const course = byId(input.value);
  picker.disabled = course?.kind !== 'course';
  picker.value = normalizeHexColor(dget(course, 'color')) || '#BFDCF5';
};
BINDS['deck-course-color'] = async (input, type) => {
  if (type !== 'change') return;
  const course = byId(input.closest('form')?.elements.parent_id?.value);
  if (!course || course.kind !== 'course') { input.disabled = true; return; }
  const previous = normalizeHexColor(dget(course, 'color')) || '#BFDCF5';
  const color = normalizeHexColor(input.value);
  if (!color) { input.value = previous; fail(new Error('Escolha uma cor válida para o curso.')); return; }
  if (color === previous) return;
  try {
    await patch(course, { data: { color } });
    document.querySelectorAll('.deck[data-course-id]').forEach(deck => {
      if (deck.dataset.courseId === course.id) deck.style.setProperty('--deck-color', color);
    });
    document.querySelectorAll('.box-card[data-course-id]').forEach(card => {
      if (card.dataset.courseId === course.id) card.style.setProperty('--course-shadow', color);
    });
  } catch (e) { input.value = previous; fail(e); }
};
let pending = []; // files chosen before a new item is saved
function refreshContactTone(form) {
  const preview = form.querySelector('.contact-preview');
  if (!preview) return;
  const text = form.elements.d__coverColor;
  preview.dataset.kind = form.elements.cat.value || 'other';
  preview.style.removeProperty('--tone');
  const fallback = normalizeHexColor(getComputedStyle(preview).getPropertyValue('--tone'));
  text.placeholder = fallback;
  const color = normalizeHexColor(text.value) || fallback;
  preview.style.setProperty('--tone', color);
  form.querySelector('[data-bind="hex-color-picker"]').value = color;
}
ACTIONS['contact-default'] = button => {
  button.form.elements.d__coverColor.value = '';
  refreshContactTone(button.form);
};
function bindDocumentCategory(form, shown) {
  const { cat, title, body } = form.elements;
  const addressOnly = DEFS.address.fields.filter(field => !['title', 'body'].includes(field.k));
  const categoryLabel = cat.closest('label');
  categoryLabel.insertAdjacentHTML('afterend', addressOnly.map(field => fieldHtml(field, shown)).join(''));
  const toggle = () => {
    const address = cat.value === 'address';
    const kind = address ? 'address' : 'document';
    form.dataset.kind = kind;
    S.ui.editFields = DEFS[kind].fields;
    for (const field of [...addressOnly, ...DEFS.document.fields.filter(f => ['day','d.reference'].includes(f.k))]) {
      const input = form.elements[field.k.replace('.', '__')];
      input.disabled = addressOnly.includes(field) !== address;
      input.closest('label').style.display = input.disabled ? 'none' : '';
    }
    categoryLabel.classList.toggle('wide', address);
    for (const input of [title, body]) {
      const field = DEFS[kind].fields.find(f => f.k === input.name);
      input.closest('label').querySelector('span').textContent = field.label;
      input.placeholder = field.ph;
    }
  };
  cat.addEventListener('change', toggle);
  toggle();
}

let editAfter = null;
export function openEditor(kind, x = null, opts = {}) {
  const def = DEFS[kind]; const isNew = !x?.id; const base = { ...(x || {}), kind: kindOf(kind) };
  pending = opts.files ? [...opts.files] : []; editAfter = opts.after || null;
  const faart = kind === 'cnote' && base.data?.format === 'faart';
  const fields = opts.fields || (faart ? faartFields : def.fields);
  const displayBase = kind === 'block' && !base.data?.appointmentType && base.data?.meet
    ? { ...base, data: { ...base.data, appointmentType: 'reuniao' } }
    : base;
  const shown = { ...displayBase, __default: opts.defaults || {} };
  const photos = def.photos && !isNew ? photosOf(base.id) : [];
  const editorFields = fields.map(f => {
    if (f.render === false) return '';
    const field = fieldHtml(f, shown);
    if (kind !== 'deck' || f.k !== 'parent_id') return field;
    const course = byId(displayBase.parent_id || opts.defaults?.parent_id);
    const color = normalizeHexColor(dget(course, 'color')) || '#BFDCF5';
    const picker = `<label class="field deck-course-color"><span>Cor do curso</span><input class="deck-course-color-picker" type="color" value="${color}" data-bind="deck-course-color" aria-label="Cor do curso" ${course?.kind === 'course' ? '' : 'disabled'}></label>`;
    return `${picker}${field}`;
  }).join('');
  const photoBox = def.photos && (!opts.fields || opts.includePhotos) ? `<div class="field wide"><span>${def.files ? 'Arquivos' : def.photos === 'one' ? 'Foto' : 'Fotos'}</span>
    <div class="ed-photos" id="ed-photos">${photos.map(p => `<figure class="ed-ph">${img(p)}<button type="button" class="icon-btn" data-action="ed-photo-del" data-id="${esc(p.id)}" aria-label="Remover arquivo">${icon('close')}</button></figure>`).join('')}
    ${def.photos === 'one' && photos.length ? '' : `<label class="ed-add">${icon(def.files ? 'paperclip' : 'camera')}<span>${esc(def.photoLabel || (def.photos === 'one' ? 'Adicionar foto' : 'Adicionar fotos'))}</span><input type="file" accept="${def.files ? ACCEPT_FILES : 'image/*'}" ${def.photos === 'many' ? 'multiple' : ''} class="sr-only" data-bind="ed-files"></label>`}</div>
    <p class="small muted" id="ed-pending" style="margin:.3rem 0 0">${pending.length ? esc(pending.map(file => file.name).join(", ")) : ""}</p></div>` : '';
  openModal(modalShell(opts.title || (faart ? 'Editar nota FAART' : isNew ? `Adicionar ${def.label.toLowerCase()}` : `Editar ${def.label.toLowerCase()}`),
    `<div class="form-grid">${editorFields}${photoBox}${opts.extra || ''}</div>`,
    `${!isNew && !opts.noDelete ? `<button type="button" class="btn ghost danger" data-action="ed-del" data-id="${esc(base.id)}">${icon('trash')} Excluir</button>` : '<span></span>'}
     <div class="right"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid">${isNew ? 'Adicionar' : 'Salvar'}</button></div>`,
    { form: 'item', attrs: `data-kind="${esc(kind)}" data-id="${esc(base.id || '')}" data-parent="${esc(opts.parent || base.parent_id || '')}"` }), { size: opts.size || (kind === 'meeting' ? 'pj-note-form-edit' : fields.length > 5 || def.photos ? '' : 'narrow') });
  if (kind === 'contact') {
    const form = document.querySelector('form[data-kind="contact"]');
    refreshContactTone(form);
    for (const type of ['input', 'change']) form.addEventListener(type, ({target}) => {
      if (target.type === 'color') form.elements.d__coverColor.value = target.value.toUpperCase();
      if (target.type === 'color' || target.name === 'd__coverColor' || target.name === 'cat') refreshContactTone(form);
    });
  }
  S.ui.editFields = fields; S.ui.editBase = { ...base };
  if (kind === 'block') {
    const form = document.querySelector('form[data-kind="block"]');
    const allDay = form?.elements.d__allDay;
    const start = form?.elements.d__start;
    const end = form?.elements.d__end;
    const toggleAllDay = () => {
      const enabled = Boolean(allDay?.checked);
      if (start) { start.disabled = enabled; start.closest('label').style.opacity = enabled ? '.55' : ''; }
      if (end) { end.disabled = enabled; end.closest('label').style.opacity = enabled ? '.55' : ''; }
      if (enabled) { if (start) start.value = '00:00'; if (end) end.value = '23:59'; }
    };
    allDay?.addEventListener('change', toggleAllDay);
    toggleAllDay();
  }
  if (kind === 'document' && !opts.fields) bindDocumentCategory(document.querySelector('form[data-kind="document"]'), shown);
}
BINDS['ed-files'] = async (t, type) => {
  if (type !== 'change') return;
  const f = t.closest('form'); const id = f.dataset.id; const files = [...t.files]; t.value = '';
  if (!files.length) return;
  if (id && !['document','memoryAlbum'].includes(kindOf(f.dataset.kind))) { // Documents wait for Save so unsaved edits survive file selection.
    const label = t.closest('.ed-add'); label.classList.add('busy'); label.querySelector('span').textContent = 'Adding…';
    await addPhotos(id, DEFS[f.dataset.kind].photos === 'one' ? files.slice(0, 1) : files);
    const x = byId(id); const keepOpen = S.ui.editFields; openEditor(f.dataset.kind, x, { fields: keepOpen, after: editAfter }); rerender();
  } else {
    pending = DEFS[f.dataset.kind].photos === 'one' ? files.slice(0, 1) : [...pending, ...files];
    $('#ed-pending').textContent = `${pending.length} ${pending.length === 1 ? 'arquivo selecionado' : 'arquivos selecionados'}. Salve para anexar.`;
  }
};
ACTIONS['ed-photo-del'] = async (b) => {
  const p = S.photos.find(x => x.id === b.dataset.id); if (!p) return;
  try { await deletePhotos([p]); b.closest('figure').remove(); const f = $('#modal form'); if (f && DEFS[f.dataset.kind].photos === 'one') openEditor(f.dataset.kind, byId(f.dataset.id), { fields: S.ui.editFields, after: editAfter }); rerender(); } catch (e) { fail(e); }
};
FORMS.item = async (f) => {
  const ek = f.dataset.kind; const kind = kindOf(ek); const old = f.dataset.id ? byId(f.dataset.id) : null;
  if (ek === 'memoryAlbum' && !old && !pending.length) return toast('Escolha pelo menos uma foto.');
  const nb = { ...(S.ui.editBase || {}) }; delete nb.__default;
  const { row, error } = readForm(f, S.ui.editFields || DEFS[ek].fields, old || { ...nb, kind, parent_id: f.dataset.parent || nb.parent_id || null });
  if (error) { toast(error, { error: true }); return; }
  const issue = DEFS[ek].validate?.(row);
  if (issue) return toast(issue, { error: true });
  BEFORE[ek]?.(row, old);
  try {
    const saved = await save(row);
    await AFTER[ek]?.(saved, !old); if (ek !== kind) await AFTER[kind]?.(saved, !old);
    if (pending.length) { const files = pending; pending = []; await addPhotos(saved.id, files); }
    closeModal(); buzz(10); rerender();
    editAfter?.(saved, !old);
  } catch (e) { fail(e); }
};
ACTIONS['ed-del'] = (b) => confirmButton(b, 'Tap again to delete', async () => {
  try { await remove(b.dataset.id); closeModal(); rerender(); toast('Deleted'); } catch (e) { fail(e); }
});
/** Open the editor for an existing item from a button with data-id. */
export const editorKind = (x) => x.kind === 'document' && x.cat === 'address' ? 'address' : x.kind;
ACTIONS.edit = (b) => { const x = byId(b.dataset.id); if (x) openEditor(editorKind(x), x); };
/** A new item from a button: data-kind, optional data-parent and data-preset (JSON). */
ACTIONS.add = (b) => {
  const preset = b.dataset.preset ? JSON.parse(b.dataset.preset) : {};
  openEditor(b.dataset.kind, { kind: b.dataset.kind, parent_id: b.dataset.parent || null, ...preset }, { parent: b.dataset.parent, preset });
};
/** Toggle a status between two values: data-id, data-a (off), data-b (on). */
ACTIONS.toggle = async (b) => {
  const x = byId(b.dataset.id); if (!x) return; const on = x.status !== b.dataset.b;
  try { await patch(x, { status: on ? b.dataset.b : b.dataset.a, ...(b.dataset.day && on ? { day: today() } : {}) }); if (on) { buzz(12); pop(b, 10); } rerender(); } catch (e) { fail(e); }
};
export const addBtn = (kind, label, opts = {}) => `<button class="btn ${opts.cls || 'solid'}" data-action="add" data-kind="${kind}" ${opts.parent ? `data-parent="${esc(opts.parent)}"` : ''} ${opts.preset ? `data-preset="${esc(JSON.stringify(opts.preset))}"` : ''}>${icon(opts.icon || 'plus')} ${esc(label)}</button>`;
export { money, CURRENCIES };
