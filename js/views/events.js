import { S, ACTIONS, BINDS, esc, icon, today, daysBetween, fmtLong, fmtShort, money, safeUrl, rerender, fail } from '../core.js';
import { items, byId, kids, patch, addBtn, AFTER, normalizeHexColor } from '../kinds.js';
import { photosOf, img } from '../photos.js';
import { HUB_TABS } from '../hubs.js?v=events1';
import { hubHead, folderTabs } from './common.js?v=knowledge-library-removed-v1';

const tabs = HUB_TABS.events;
const link = (key, text) => `<a class="ev-link" href="#/events?tab=${key}">${text} ↗</a>`;
const edit = (x, label = x.title) => `<button class="ev-edit" data-action="edit" data-id="${esc(x.id)}">${esc(label)} ${icon('edit')}</button>`;
const panel = (label, content, action = '') => `<section class="ev-panel"><header><h3>${label}</h3>${action}</header>${content}</section>`;
const grid = (...blocks) => `<div class="ev-grid">${blocks.join('')}</div>`;
const stats = entries => `<div class="ev-stats">${entries.map(([label,value,target]) => `<a href="#/events?tab=${target}"><span>${label}</span><strong>${esc(value)}</strong></a>`).join('')}</div>`;
const byDay = (a,b) => (a.day || '9999').localeCompare(b.day || '9999');
const sum = rows => rows.reduce((total,x) => total + Math.round(Number(x.amount || 0)*100),0)/100;
const group = (rows,key) => {
  const groups = new Map();
  for (const row of rows) {
    const name = key(row);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(row);
  }
  return [...groups].sort(([a],[b]) => a.localeCompare(b,'pt-BR',{numeric:true}));
};
const toggle = (x,off,on) => `<button class="ev-state" data-action="toggle" data-id="${esc(x.id)}" data-a="${off}" data-b="${on}" aria-pressed="${x.status===on}">${x.status===on ? '✓ ' : ''}${esc(x.status || off)}</button>`;
const list = (rows, meta, control = () => '', empty = 'Nenhum registro por enquanto.') => rows.length ? `<ul class="ev-list">${rows.map(x => `<li><div>${edit(x)}<small>${meta(x).filter(Boolean).map(esc).join(' · ')}</small>${x.body ? `<p>${esc(x.body)}</p>` : ''}${safeUrl(x.url) ? `<a class="ev-link" href="${esc(x.url)}" target="_blank" rel="noopener">Abrir link ↗</a>` : ''}</div>${control(x)}</li>`).join('')}</ul>` : `<p class="muted">${empty}</p>`;
const due = x => x.day ? (x.day < today() && !['Pago','Concluída'].includes(x.status) ? 'Em atraso · ' : '') + fmtShort(x.day) : '';
const tasksList = rows => list(rows,x=>[due(x),x.data?.owner],x=>toggle(x,'A fazer','Concluída'),'Sem tarefas nesta lista.');
const costsList = rows => list(rows,x=>[due(x),x.cat,x.data?.supplier,money(x.amount)],x=>toggle(x,'Em aberto','Pago'),'Nenhuma parcela nesta lista.');
const vendorsList = rows => list(rows,x=>[x.data?.service,x.status,x.data?.contact,x.data?.arrival]);
const slotsList = rows => list(rows,x=>[x.data?.time,x.data?.place,x.data?.owner],x=>toggle(x,'Prevista','Concluída'),'Adicione atividades na aba Programação.');
const gallery = rows => rows.length ? grid(...rows.map(x => panel(edit(x), `${photosOf(x.id).map(p=>`<button class="ev-photo" data-action="photo-view" data-id="${esc(p.id)}">${img(p,{alt:x.title})}</button>`).join('')}
  ${normalizeHexColor(x.data?.color) ? `<div class="ev-swatch" style="--swatch:${normalizeHexColor(x.data.color)}">${esc(x.data.color)}</div>` : ''}
  <p>${esc(x.body)}</p>${safeUrl(x.url) ? `<a class="ev-link" href="${esc(x.url)}" target="_blank" rel="noopener">Abrir referência ↗</a>` : ''}`))) : '<p>Adicione fotos, links ou anotações para montar seu mural.</p>';

AFTER.celebration = (x,created) => { if (created) S.ui.partyId = x.id; };
BINDS['party-page'] = (el,type) => {
  if (type === 'change') location.hash = '#/events?tab=' + encodeURIComponent(el.value);
};
BINDS['party-select'] = (el,type) => {
  if (type !== 'change') return;
  S.ui.partyId = el.value;
  rerender();
};
ACTIONS['party-arrival'] = async b => {
  const guest = byId(b.dataset.id);
  if (guest?.kind !== 'partyGuest' || guest.status === 'Recusou') return;
  try {
    await patch(guest,{data:{arrived:!guest.data?.arrived}});
    rerender();
  } catch(e) { fail(e); }
};
BINDS['party-rsvp'] = async (el,type) => {
  if (type !== 'change') return;
  const guest = byId(el.dataset.id);
  if (guest?.kind !== 'partyGuest') return;
  try {
    await patch(guest,{status:el.value,...(el.value==='Recusou'?{data:{arrived:false}}:{})});
    rerender();
  } catch(e) { el.value=guest.status; fail(e); }
};
const rsvp = g => `<select class="input" aria-label="Presença de ${esc(g.title)}" data-bind="party-rsvp" data-id="${esc(g.id)}">${['Pendente','Confirmado','Recusou'].map(s=>`<option ${s===g.status?'selected':''}>${s}</option>`).join('')}</select>`;
const checkin = g => `<button class="ev-state" data-action="party-arrival" data-id="${esc(g.id)}" aria-pressed="${!!g.data?.arrived}">${g.data?.arrived?'✓ Chegou':'Check-in'}</button>`;
const guestInfo = g => [g.data?.group,g.data?.table && 'Mesa '+g.data.table,g.data?.diet,g.data?.contact];

export function viewEvents(r) {
  const events = items('celebration').sort(byDay);
  const ev = events.find(x=>x.id===S.ui.partyId) || events.find(x=>x.day>=today() && !['Cancelado','Concluído'].includes(x.status)) || events.at(-1);
  const head = hubHead(null,'Planeje e celebre','Eventos','Organize os preparativos e acompanhe o dia da festa.',addBtn('celebration','Novo evento'));
  if (!ev) return head + panel('Seu primeiro evento','<p>Use “Novo evento” para definir a data, o local e o orçamento. Depois, monte a lista de convidados e a programação.</p>');
  S.ui.partyId = ev.id;
  const [tab,label] = tabs.find(([k])=>k===r.tab) || tabs[0];
  const add = (kind,name) => addBtn(kind,name,{parent:ev.id,cls:'sm solid'});
  const rows = kids(ev.id).filter(x=>!x.data?.archived);
  const of = kind => rows.filter(x=>x.kind===kind).sort(byDay);
  const tasks=of('partyTask'), guests=of('partyGuest'), costs=of('partyCost'), vendors=of('partyVendor');
  const slots=of('partySlot').sort((a,b)=>a.data.time.localeCompare(b.data.time));
  const active=guests.filter(x=>x.status!=='Recusou');
  const confirmed=guests.filter(x=>x.status==='Confirmado');
  const pending=guests.filter(x=>x.status==='Pendente');
  const unpaid=costs.filter(x=>x.status!=='Pago'), paid=costs.filter(x=>x.status==='Pago');
  const open=tasks.filter(x=>x.status!=='Concluída');
  const remaining=Math.round((Number(ev.amount)-sum(costs))*100)/100;
  const days=daysBetween(today(),ev.day);
  const data=ev.data || {};
  const banner=`<div class="ev-banner"><div><select class="input" data-bind="party-select" aria-label="Escolher evento">${events.map(x=>`<option value="${esc(x.id)}" ${x.id===ev.id?'selected':''}>${esc(x.title)} · ${fmtLong(x.day)}</option>`).join('')}</select>
    <p>${[ev.cat,ev.status,data.time,data.venue].filter(Boolean).map(esc).join(' · ')}</p></div>
    <strong>${ev.status==='Cancelado'?'Cancelado':days===0?'É hoje!':days<0?'Há '+(-days)+(days===-1?' dia':' dias'):days===1?'Amanhã':'Faltam '+days+' dias'}</strong>${edit(ev,'Editar evento')}</div>`;
  const budgetStats=()=>stats([['Orçamento',ev.amount==null?'A definir':money(ev.amount),'budget'],['Previsto',money(sum(costs)),'budget'],['Pago',money(sum(paid)),'payments'],['Em aberto',money(sum(unpaid)),'payments']]);
  const guestStats=()=>stats([['Convidados',guests.length,'guests'],['Confirmados',confirmed.length,'guests'],['Sem resposta',pending.length,'invites'],['Recusaram',guests.length-active.length,'guests']]);
  const venue=()=>panel('Local da festa',`<p><b>${esc(data.venue || 'Local a definir')}</b></p><p>${esc(data.address)}</p><p>${fmtLong(ev.day)} ${esc(data.time)}</p><p>${data.capacity?'Capacidade de '+esc(data.capacity)+' pessoas · ':''}${confirmed.length} confirmações</p>${data.capacity && confirmed.length>data.capacity?'<b>Capacidade ultrapassada</b>':''}<p>${esc(ev.body)}</p>`,edit(ev,'Editar'));
  const content = {
    overview:()=>stats([['Tarefas concluídas',tasks.length-open.length+' de '+tasks.length,'checklist'],['Confirmados',confirmed.length+' de '+guests.length,'guests'],['A pagar',money(sum(unpaid)),'payments'],[remaining<0?'Acima do orçamento':'Saldo previsto',ev.amount==null?'A definir':money(Math.abs(remaining)),'budget']])
      + `<div class="ev-quick">${add('partyTask','Tarefa')}${add('partyGuest','Convidado')}${add('partyCost','Despesa')}${add('partyVendor','Fornecedor')}</div>`
      + grid(panel('Próximas tarefas',tasksList(open.slice(0,4)),link('checklist','Ver todas')),panel('Pagamentos pendentes',costsList(unpaid.slice(0,4)),link('payments','Ver todos')),venue(),panel('Programação',slotsList(slots.slice(0,4)),link('schedule','Ver tudo'))),
    checklist:()=>add('partyTask','Tarefa')+`<div class="ev-grid ev-board">${['A fazer','Em andamento','Concluída'].map(stage=>panel(stage,tasksList(tasks.filter(x=>x.status===stage)))).join('')}</div>`,
    guests:()=>guestStats()+panel('Lista de convidados',list(guests,guestInfo,rsvp,'Adicione uma pessoa por vez para acompanhar cada confirmação.'),add('partyGuest','Convidado')),
    seating:()=>`<p>Clique no nome do convidado para escolher a mesa. A lista inclui quem ainda não respondeu.</p>`+grid(...group(active,g=>g.data?.table?'Mesa '+g.data.table:'Sem mesa').map(([name,people])=>panel(esc(name)+' · '+people.length,list(people,g=>[g.status,g.data?.group])))) + link('guests','Gerenciar convidados'),
    budget:()=>budgetStats()+grid(panel('Por categoria',group(costs,x=>x.cat||'Outros').map(([cat,entries])=>`<p>${esc(cat)} · <b>${money(sum(entries))}</b></p><progress max="${sum(costs)||1}" value="${sum(entries)}"></progress>`).join('')+`<p>${ev.amount==null?'Defina o orçamento no evento.':(remaining<0?'Acima do orçamento em ':'Saldo previsto de ')+money(Math.abs(remaining))}</p>`,edit(ev,'Ajustar orçamento')),panel('Despesas e parcelas',costsList(costs),add('partyCost','Despesa'))),
    payments:()=>budgetStats()+add('partyCost','Parcela')+grid(panel('A pagar',costsList(unpaid)),panel('Pagamentos feitos',costsList(paid))),
    vendors:()=>panel('Contatos e contratos',vendorsList(vendors),add('partyVendor','Fornecedor')),
    venue:()=>grid(venue(),panel('Cardápio',list(of('partyMenu'),x=>[x.cat,x.data.quantity,x.data.diet]),add('partyMenu','Item')),panel('Restrições alimentares',list(active.filter(g=>g.data?.diet),g=>[g.data.diet,g.status],undefined,'Nenhuma restrição informada.'))),
    design:()=>add('partyDesign','Inspiração')+gallery(of('partyDesign')),
    invites:()=>'<p>Prepare as mensagens aqui e envie pelo aplicativo de sua preferência. Marque cada envio para acompanhar as respostas.</p>'+grid(panel('Convites e mensagens',list(of('partyInvite'),x=>[x.data.group,x.day && fmtShort(x.day)],x=>toggle(x,'Rascunho','Enviado')),add('partyInvite','Mensagem')),panel('Aguardando resposta',list(pending,guestInfo,rsvp,'Nenhuma resposta pendente.'))),
    schedule:()=>panel('Roteiro em ordem de horário',slotsList(slots),add('partySlot','Atividade')),
    eventday:()=>grid(panel('Roteiro do dia',slotsList(slots),link('schedule','Programação')),panel('Chegadas · '+active.filter(g=>g.data?.arrived).length+' de '+active.length,list(active,guestInfo,checkin)),panel('Contatos da equipe',vendorsList(vendors.filter(x=>x.status==='Contratado'))),panel('Pendências',tasksList(open))),
    album:()=>add('partyMemory','Memória')+gallery(of('partyMemory'))
  };
  const navigation = folderTabs('events',tabs,tab) + `<select class="input ev-page" aria-label="Página do evento" data-bind="party-page">${tabs.map(([key,title])=>`<option value="${key}" ${key===tab?'selected':''}>${title}</option>`).join('')}</select>`;
  return head+banner+navigation+`<div class="tab-body"><h2>${label}</h2><div class="ev-content">${content[tab]()}</div></div>`;
}
