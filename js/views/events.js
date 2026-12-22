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
const tasksList = rows => list(rows,x=>[due(x),x.data?.owner],taskState,'Sem tarefas nesta lista.');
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

const taskStates = ['A fazer','Em andamento','Concluída']; const taskState = x => `<select class="input" aria-label="Situação de ${esc(x.title)}" data-bind="party-task-state" data-id="${esc(x.id)}">${taskStates.map(s=>`<option${s===(x.status||'A fazer')?' selected':''}>${s}</option>`).join('')}</select>`; BINDS['party-task-state'] = async (el,type) => { if(type!=='change') return; const x=byId(el.dataset.id); if(x?.kind!=='partyTask'||!taskStates.includes(el.value)) return; try { await patch(x,{status:el.value}); rerender(); } catch(e) { el.value=x.status||'A fazer'; fail(e); } }; BINDS['party-guest-filter'] = (el,type) => { if(type!=='change') return; S.ui.partyGuestFilter=el.value; rerender(); };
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
    checklist:()=>add('partyTask','Tarefa')+`<div class="ev-grid ev-board">${['A fazer','Em andamento','Concluída'].map(stage=>panel(stage,tasksList(tasks.filter(x=>(x.status||'A fazer')===stage)))).join('')}</div>`,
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

  };
  Object.assign(content,{travel:()=>panel('Convidados de fora',list(guests.filter(x=>x.data?.outOfTown),x=>[x.data?.arrivalDay,x.data?.departureDay,x.data?.stay]),link('guests','Ver convidados'))+grid(panel('Hospedagens',list(of('partyHotel'),x=>[x.data?.contact,x.data?.code,due(x)]),add('partyHotel','Hotel')),panel('Transportes',list(of('partyTransport'),x=>[x.day&&fmtShort(x.day),x.data?.time,x.data?.place,x.data?.contact]),add('partyTransport','Transporte'))),entertainment:()=>panel('Entretenimento e programa',list(of('partyEntertainment'),x=>[x.data?.time,x.data?.place,x.data?.owner]),add('partyEntertainment','Atividade'))+link('schedule','Ver programação'),gifts:()=>panel('Presentes e lembrancinhas',list(of('partyGift'),x=>[x.status,x.data?.quantity,x.data?.owner]),add('partyGift','Item')),clients:()=>grid(panel('Clientes',list(of('partyClient'),x=>[x.data?.contact]),add('partyClient','Cliente')),panel('Faturas',list(of('partyInvoice'),x=>[x.data?.client,money(x.amount),x.day&&fmtShort(x.day)],x=>toggle(x,'Em aberto','Paga')),add('partyInvoice','Fatura')))});
  const board=content.checklist; content.checklist=()=>board()+panel('Contagem regressiva',list(tasks.filter(x=>x.day).sort(byDay),x=>{const n=ev.day&&daysBetween(x.day,ev.day);return [fmtShort(x.day),ev.day?(n>0?n+' dias antes do evento':n<0?(-n)+' dias depois do evento':'Dia do evento'):'Defina a data do evento',x.data?.owner]},taskState));
  const overdueTasks=open.filter(x=>x.day&&x.day<today()), overdueCosts=unpaid.filter(x=>x.day&&x.day<today()); const originalOverview=content.overview; content.overview=()=>originalOverview()+panel('Prazos vencidos','<p>'+overdueTasks.length+' tarefas e '+overdueCosts.length+' pagamentos vencidos.</p>'+link('checklist','Ver tarefas')+' · '+link('payments','Ver pagamentos')); const guestFilters=['Todos','Pendente','Confirmado','Recusou'], guestFilter=guestFilters.includes(S.ui.partyGuestFilter)?S.ui.partyGuestFilter:'Todos'; content.guests=()=>guestStats()+panel('Lista de convidados','<label>Filtrar presença <select class="input" data-bind="party-guest-filter">'+guestFilters.map(s=>'<option'+(s===guestFilter?' selected':'')+'>'+s+'</option>').join('')+'</select></label>'+list(guests.filter(g=>guestFilter==='Todos'||(g.status||'Pendente')===guestFilter),guestInfo,rsvp,guests.length?'Nenhum convidado neste filtro.':'Adicione uma pessoa por vez para acompanhar cada confirmação.'),add('partyGuest','Convidado')); content.payments=()=>budgetStats()+add('partyCost','Parcela')+grid(panel('Vencidos',costsList(overdueCosts)),panel('A vencer ou sem prazo',costsList(unpaid.filter(x=>!x.day||x.day>=today()))),panel('Pagamentos feitos',costsList(paid))); const navigation = folderTabs('events',tabs,tab) + `<select class="input ev-page" aria-label="Página do evento" data-bind="party-page">${tabs.map(([key,title])=>`<option value="${key}" ${key===tab?'selected':''}>${title}</option>`).join('')}</select>`;
  const normalizeGuest = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim(); const guestSearchText = g => [g.title,g.data?.group,g.data?.table,g.data?.contact,g.data?.diet,g.data?.meal].filter(Boolean).join(' '); const guestGroups = [...new Set(guests.map(g=>g.data?.group).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'pt-BR')); const guestGroup = guestGroups.includes(S.ui.partyGuestGroup) ? S.ui.partyGuestGroup : ''; const guestQuery = S.ui.partyGuestSearch || ''; const baseGuests = guests.filter(g=>(guestFilter==='Todos'||(g.status||'Pendente')===guestFilter)&&(!guestGroup||g.data?.group===guestGroup)).sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),'pt-BR')); const guestCount = baseGuests.filter(g=>normalizeGuest(guestSearchText(g)).includes(normalizeGuest(guestQuery))).length;
  BINDS['party-guest-search'] = (el,type) => { if(type!=='input') return; S.ui.partyGuestSearch=el.value; const root=el.closest('[data-guests]'), q=normalizeGuest(el.value); let n=0; root.querySelectorAll('[data-search]').forEach(row=>{ const show=normalizeGuest(row.dataset.search).includes(q); row.style.display=show?'':'none'; if(show) n++; }); root.querySelector('[data-count]').textContent=n+' de '+guests.length+' convidados'; root.querySelector('[data-empty]').style.display=n?'none':''; }; BINDS['party-guest-group'] = (el,type) => { if(type!=='change') return; S.ui.partyGuestGroup=el.value; rerender(); };
  content.guests = () => guestStats()+panel('Lista de convidados',`<div data-guests><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px"><label>Buscar<input class="input" type="search" data-bind="party-guest-search" value="${esc(guestQuery)}" placeholder="Nome, grupo, mesa..."></label><label>Grupo<select class="input" data-bind="party-guest-group"><option value="">Todos</option>${guestGroups.map(x=>`<option value="${esc(x)}" ${x===guestGroup?'selected':''}>${esc(x)}</option>`).join('')}</select></label><label>Presença<select class="input" data-bind="party-guest-filter">${guestFilters.map(x=>`<option ${x===guestFilter?'selected':''}>${esc(x)}</option>`).join('')}</select></label></div><p class="muted" data-count aria-live="polite">${guestCount} de ${guests.length} convidados</p>${baseGuests.map(g=>`<div data-search="${esc(guestSearchText(g))}" style="${normalizeGuest(guestSearchText(g)).includes(normalizeGuest(guestQuery))?'':'display:none'}">${list([g],x=>[...guestInfo(x),x.data?.partySize&&'Pessoas: '+x.data.partySize,x.data?.meal&&'Refeição: '+x.data.meal],x=>`<div style="display:flex;gap:8px;flex-wrap:wrap">${rsvp(x)}${x.status==='Recusou'?'':checkin(x)}</div>`)}</div>`).join('')}<p class="muted" data-empty style="${guestCount?'display:none':''}">${guests.length?'Nenhum convidado encontrado.':'Adicione um convidado para começar.'}</p></div>`,add('partyGuest','Convidado'));
const guestMeals = [...new Set(guests.map(g=>g.data?.meal).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'pt-BR')); const guestMeal = guestMeals.includes(S.ui.partyGuestMeal) ? S.ui.partyGuestMeal : ''; const mealGuests = baseGuests.filter(g=>!guestMeal || g.data?.meal===guestMeal); const mealCount = mealGuests.filter(g=>normalizeGuest(guestSearchText(g)).includes(normalizeGuest(guestQuery))).length;
const answered = guests.filter(g=>['Confirmado','Recusou'].includes(g.status)).length; const responseRate = guests.length ? Math.round(answered*100/guests.length) : 0; const confirmedPeople = confirmed.reduce((n,g)=>n+Math.max(1,Number(g.data?.partySize)||1),0);
BINDS['party-guest-meal'] = (el,type) => { if(type!=='change') return; S.ui.partyGuestMeal=el.value; rerender(); };
const guestRows = mealGuests.map(g=>`<tr data-search="${esc(guestSearchText(g))}" style="border-bottom:1px solid #ddd;${normalizeGuest(guestSearchText(g)).includes(normalizeGuest(guestQuery))?'':'display:none'}"><td>${edit(g)}<br><small>${esc(g.data?.contact||'')}</small></td><td>${esc(g.data?.group||'—')}<br><small>${g.data?.table?'Mesa '+esc(g.data.table):''}</small></td><td>${rsvp(g)}</td><td>${esc(g.data?.partySize||1)}</td><td>${esc(g.data?.meal||'—')}<br><small>${esc(g.data?.diet||'')}</small></td><td>${g.status==='Recusou'?'—':checkin(g)}</td></tr>`).join('');
const guestControls = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px"><label>Buscar<input class="input" type="search" data-bind="party-guest-search" value="${esc(guestQuery)}" placeholder="Nome, grupo, mesa..."></label><label>Grupo<select class="input" data-bind="party-guest-group"><option value="">Todos</option>${guestGroups.map(x=>`<option value="${esc(x)}" ${x===guestGroup?'selected':''}>${esc(x)}</option>`).join('')}</select></label><label>Presença<select class="input" data-bind="party-guest-filter">${guestFilters.map(x=>`<option ${x===guestFilter?'selected':''}>${esc(x)}</option>`).join('')}</select></label><label>Refeição<select class="input" data-bind="party-guest-meal"><option value="">Todas</option>${guestMeals.map(x=>`<option value="${esc(x)}" ${x===guestMeal?'selected':''}>${esc(x)}</option>`).join('')}</select></label></div>`;
content.guests = () => guestStats()+panel('Respostas aos convites',`<p>${answered} de ${guests.length} convites respondidos · ${confirmedPeople} pessoas confirmadas</p><progress aria-label="Respostas recebidas" value="${responseRate}" max="100" style="width:100%"></progress><small>${responseRate}% de respostas</small>`)+panel('Lista de Convidados',`<div data-guests>${guestControls}<p class="muted" data-count aria-live="polite">${mealCount} de ${guests.length} convidados</p><div style="overflow-x:auto"><table cellpadding="8" style="width:100%;min-width:700px;border-collapse:collapse;text-align:left"><thead><tr><th>Convidado</th><th>Grupo / mesa</th><th>Presença</th><th>Pessoas</th><th>Refeição / restrição</th><th>Chegada</th></tr></thead><tbody>${guestRows}</tbody></table></div><p class="muted" data-empty style="${mealCount?'display:none':''}">${guests.length?'Nenhum convidado encontrado.':'Adicione um convidado para começar.'}</p></div>`,add('partyGuest','Convidado'));

  return head+banner+navigation+`<div class="tab-body"><h2>${label}</h2><div class="ev-content">${content[tab]()}</div></div>`;
}
