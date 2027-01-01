import { eventDay } from './event-day.js?v=7';
import { eventTimeline, scheduleCalendar } from './gantt.js?v=agenda-gantt9';
import { hooks, S, FORMS, openModal, closeModal, modalShell, toast, ACTIONS, BINDS, esc, icon, today, addDays, daysBetween, fmtLong, fmtShort, money, safeUrl, rerender, fail } from '../core.js';
import { eventTaskStages, eventRooms, roomOptions, scheduleParents, items, byId, kids, saveMany, patch, addBtn, openEditor, AFTER } from '../kinds.js';
import { photosOf, img, isPdf } from '../photos.js';
import { HUB_TABS } from '../hubs.js?v=events1';
import { hubHead, folderTabs } from './common.js?v=knowledge-library-removed-v1';

const tabs = HUB_TABS.events;
let galaCountdownTimer=null;
const link = (key, text) => `<a class="ev-link" href="#/events?tab=${key}">${text} ↗</a>`;
const edit = (x, label = x.title) => `<button class="ev-edit" data-action="edit" data-id="${esc(x.id)}">${esc(label)} ${icon('edit')}</button>`;
const panel = (label, content, action = '') => `<section class="ev-panel"><header><h3>${label}</h3>${action}</header>${content}</section>`;
const grid = (...blocks) => `<div class="ev-grid">${blocks.join('')}</div>`;
const stats = entries => `<div class="ev-stats">${entries.map(([label,value,target]) => `<a href="#/events?tab=${target}"><span>${label}</span><strong>${esc(value)}</strong></a>`).join('')}</div>`;
const byDay = (a,b) => (a.day || '9999').localeCompare(b.day || '9999');
const sum = rows => rows.reduce((total,x) => total + Math.round(Number(x.amount || 0)*100),0)/100;
const toggle = (x,off,on) => `<button class="ev-state" data-action="toggle" data-id="${esc(x.id)}" data-a="${off}" data-b="${on}" aria-pressed="${x.status===on}">${x.status===on ? '✓ ' : ''}${esc(x.status || off)}</button>`;
const list = (rows, meta, control = () => '', empty = 'Nenhum registro por enquanto.') => rows.length ? `<ul class="ev-list">${rows.map(x => `<li${x.kind==='partyVendor'?` data-initial="${esc(Array.from(x.title?.trim()||'')[0]||'?')}"`:''}>${['partySlot','partyEntertainment'].includes(x.kind)?`<time class="ev-time">${esc(slotLabel(x))}</time>`:''}<div>${edit(x)}<small>${meta(x).filter(Boolean).map(esc).join(' · ')}</small>${x.body ? `<p>${esc(x.body)}</p>` : ''}${safeUrl(x.url) ? `<a class="ev-link" href="${esc(x.url)}" target="_blank" rel="noopener">Abrir link ↗</a>` : ''}</div>${control(x)}</li>`).join('')}</ul>` : `<p class="muted">${empty}</p>`;
const due = x => x.day ? (x.day < today() && !['Pago','Paga','Concluída'].includes(x.status) ? 'Em atraso · ' : '') + fmtShort(x.day) : '';
const tasksList = rows => list(rows,x=>[due(x),x.data?.owner],stageSelect,'Sem tarefas nesta lista.');
const costsList = rows => list(rows,x=>[due(x),x.cat,x.data?.supplier,money(x.amount)],x=>toggle(x,'Em aberto','Pago'),'Nenhuma parcela nesta lista.');
const vendorsList = rows => list(rows,x=>[x.data?.service,x.data?.contact,x.data?.arrival],stageSelect);
function predecessors(x,ev,row) {
  return scheduleParents(x).map(parent=>{
    const prev=eventRow(parent,ev);
    const conflict=!!(row && prev && (prev.end+(prev.to==='00:00'?'24:00':prev.to)>row.start+row.from));
    return {id:parent.id,title:parent.title,conflict};
  });
}
const slotsList = rows => list(rows,x=>{
  const ev=byId(x.parent_id);
  const deps=predecessors(x,ev,eventRow(x,ev));
  return [x.data?.place,x.data?.owner,deps.length?'Depende de '+deps.map(d=>d.title).join(', '):'',deps.some(d=>d.conflict)?'⚠ Conflito de horário':''];
},
  x=>x.kind==='partyEntertainment'?'<span class="ev-badge">Atração</span>':toggle(x,'Prevista','Concluída'),'Nenhuma atividade cadastrada.');
AFTER.celebration = (x,created) => { if (created) S.ui.partyId = x.id; };
BINDS['party-page'] = (el,type) => {
  if (type === 'change') location.hash = '#/events?tab=' + encodeURIComponent(el.value);
};
BINDS['party-select'] = (el,type) => {
  if (type !== 'change') return;
  S.ui.partyId = el.value;
  rerender();
};
ACTIONS['party-status'] = async button => {
  const ev=byId(button.dataset.id);
  if(!ev || !['Planejamento','Reservado','Preparativos finais','Concluído','Cancelado'].includes(button.dataset.status)) return;
  try { await patch(ev,{status:button.dataset.status}); rerender(); }
  catch(e) { fail(e); }
};
const eventEnd=ev=>ev.data?.endDay>ev.day?ev.data.endDay:ev.day;
const eventDates=ev=>eventEnd(ev)===ev.day?fmtLong(ev.day):fmtLong(ev.day)+' – '+fmtLong(eventEnd(ev));
ACTIONS['party-day']=b=>{
  const calendar=scheduleCalendar(byId(b.dataset.id));
  const day=b.dataset.day;
  calendar.allDays=!day;
  if(day) calendar.anchor=day;
  if(b.dataset.gantt) calendar.scale='hour';
  rerender();
};
function dayPicker(ev,selected,all,gantt){
  const count=daysBetween(ev.day,eventEnd(ev))+1;
  if(count<=1) return '';
  const option=(day,label)=>`<button data-action="party-day" data-id="${esc(ev.id)}" data-day="${esc(day)}" ${gantt?'data-gantt="1"':''} aria-pressed="${day===selected}">${label}</button>`;
  const buttons=Array.from({length:Math.min(7,count)},(_,i)=>{
    const date=addDays(ev.day,i);
    return option(date,'Dia '+(i+1)+' · '+fmtShort(date));
  }).join('');
  return `<nav class="ev-days" aria-label="Dias do evento">${all?option('','Todos os dias'):''}${buttons}${count>7?`<input type="date" aria-label="Escolher dia do evento" data-bind="party-date" data-id="${esc(ev.id)}" min="${ev.day}" max="${eventEnd(ev)}" value="${esc(selected)}" ${gantt?'data-gantt="1"':''}>`:''}</nav>`;
}
BINDS['party-date']=(el,type)=>{
  if(type==='change' && el.value && el.validity.valid) ACTIONS['party-day']({dataset:{...el.dataset,day:el.value}});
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
const rsvp = g => `<select class="input" data-response="${esc(g.status || 'Pendente')}" aria-label="Presença de ${esc(g.title)}" data-bind="party-rsvp" data-id="${esc(g.id)}">${['Pendente','Confirmado','Recusou'].map(s=>`<option ${s===g.status?'selected':''}>${s}</option>`).join('')}</select>`;

const stageOptions = {
  partyTask:eventTaskStages,
  partyVendor:['Em cotação','Contratado','Dispensado'],
  partyGift:['A planejar','Encomendado','Pronto','Entregue']
};
function stageSelect(x) {
  const options=stageOptions[x.kind];
  const current=x.status || options[0];
  return `<select class="input ev-stage" aria-label="Situação de ${esc(x.title)}" data-bind="party-stage" data-stage="${options.indexOf(current)}" data-id="${esc(x.id)}">${options.map(s=>`<option ${s===current?'selected':''}>${s}</option>`).join('')}</select>`;
}
async function saveStage(x,status){
  if(!stageOptions[x?.kind]?.includes(status) || x.parent_id!==S.ui.partyId) return;
  await patch(x,{status});
  rerender();
}
BINDS['party-stage']=async (el,type)=>{
  if(type!=='change') return;
  const x=byId(el.dataset.id);
  if(!x) return;
  el.disabled=true;
  try { await saveStage(x,el.value); }
  catch(e) { el.value=x.status||stageOptions[x.kind][0]; fail(e); }
  finally { el.disabled=false; }
};
function taskCard(x) {
  const owner=x.data?.owner?.trim()||'';
  const initials=owner.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
  const priority=x.data?.priority||'';
  const priorityTag=priority?`<span data-priority="${esc(priority)}">Prioridade ${esc(priority.toLowerCase())}</span>`:'';
  const days=x.day && x.status!=='Cancelado'?daysBetween(today(),x.day):null;
  const timing=days===null||x.status==='Concluída'?'':days<0?`Atrasada há ${-days} ${days===-1?'dia':'dias'}`:
    days===0?'Vence hoje':days===1?'Vence amanhã':`Faltam ${days} dias`;
  return `<li${days!==null && days<0 && x.status!=='Concluída'?' class="is-overdue"':''}>
    <div>${edit(x)}</div>
    <span class="ev-grip" data-task-id="${esc(x.id)}" title="Arraste para outra coluna">${icon('dotsSix')}</span>
    ${x.body?`<p class="ev-task-note">${esc(x.body)}</p>`:''}
    ${safeUrl(x.url)?`<a href="${esc(x.url)}" target="_blank" rel="noopener">Abrir link ↗</a>`:''}
    <small class="ev-task-tags">${priorityTag}${timing?`<span class="${days<=0?'ev-warn':''}">${esc(timing)}</span>`:''}</small>
    <small class="ev-task-meta">
      <span title="Responsável"><b aria-hidden="true">${esc(initials||'–')}</b>${esc(owner||'Sem responsável')}</span>
      <span title="Prazo">${icon('calendar')}${x.day?fmtLong(x.day):'Sem prazo'}</span>
    </small>
  </li>`;
}
const taskStages = {
  'A fazer':'Para começar',
  'Em andamento':'Em execução',
  'Concluída':'Tudo pronto',
  'Cancelado':'Fora do planejamento'
};
function taskColumn(stage,rows) {
  const caption=taskStages[stage];
  const cards=rows.length?`<ul class="ev-list">${rows.map(taskCard).join('')}</ul>`:'<p class="muted">Solte uma tarefa aqui</p>';
  return `<section class="ev-panel" data-task-stage="${esc(stage)}"><header>
    <div><h3>${stage}</h3><small>${caption}</small></div>
    ${badge(rows.length)}
  </header>${cards}</section>`;
}

hooks.after.push(()=>{
  const board=document.querySelector?.('.ev-task-board');
  if(!board) return;
  board.onpointerdown=start=>{
    const card=start.target.closest('.ev-list li');
    if(!card || !start.isPrimary || start.button!==0 || start.target.closest('select,a')) return;
    const task=byId(card.querySelector('.ev-grip').dataset.taskId);
    if(task?.kind!=='partyTask' || card.hasAttribute('aria-busy')) return;
    const origin=card.closest('[data-task-stage]');
    const pointer=start.pointerId;
    let target=null,dragging=false;
    function move(e){
      if(e.pointerId!==pointer) return;
      const dx=e.clientX-start.clientX,dy=e.clientY-start.clientY;
      if(!dragging){
        if(Math.hypot(dx,dy)<6) return;
        dragging=true;
        card.classList.add('is-moving');
        board.classList.add('is-dragging');
      }
      card.style.transform=`translate(${dx}px,${dy}px) rotate(-1.5deg)`;
      const zone=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-task-stage]');
      target?.classList.remove('is-target');
      target=zone && board.contains(zone) && zone!==origin?zone:null;
      target?.classList.add('is-target');
    }
    function finish(e){
      if(e.pointerId!==pointer) return;
      if(e.type==='pointerup' && dragging) move(e);
      card.removeEventListener('pointermove',move);
      for(const type of ['pointerup','pointercancel','lostpointercapture']) card.removeEventListener(type,finish);
      board.classList.remove('is-dragging');
      card.classList.remove('is-moving');
      card.style.removeProperty('transform');
      target?.classList.remove('is-target');
      if(!dragging || e.type!=='pointerup') return;
      const suppress=click=>{ click.preventDefault(); click.stopPropagation(); };
      board.addEventListener('click',suppress,{once:true,capture:true});
      setTimeout(()=>board.removeEventListener('click',suppress,true),0);
      if(target){
        card.setAttribute('aria-busy','true');
        saveStage(task,target.dataset.taskStage).catch(fail).finally(()=>card.removeAttribute('aria-busy'));
      }
    }
    // Capture the initial element so a simple click still opens the task editor.
    start.target.setPointerCapture(pointer);
    card.addEventListener('pointermove',move);
    for(const type of ['pointerup','pointercancel','lostpointercapture']) card.addEventListener(type,finish);
  };
});
function roomSummary(g){
  if(g.status==='Recusou') return '';
  const id=g.data?.roomId;
  if(id==='offsite') return 'Não pernoita';
  const room=id && byId(id);
  return room?.kind==='partyRoom' && room.parent_id===g.parent_id && !room.data?.archived?room.title:'';
}
function roomGuests(guest) {
  const names=String(guest.data?.companions||'').split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);
  const seen=new Map();
  const members=[{guest,name:guest.title,key:'',room:guest.data?.roomId}];
  for(let i=1;i<size(guest);i++){
    const name=names[i-1]||'Acompanhante '+i;
    const label=name.toLowerCase();
    const occurrence=(seen.get(label)||0)+1;
    seen.set(label,occurrence);
    const key=JSON.stringify([label,occurrence]);
    members.push({guest,name,key,room:guest.data?.companionRooms?.[key]});
  }
  return members;
}
let movingGuest=false;
async function assignRoom({id,member:key},room){
  const guest=byId(id);
  if(movingGuest || guest?.kind!=='partyGuest' || guest.parent_id!==S.ui.partyId || guest.status==='Recusou' || guest.data?.archived) return false;
  const member=roomGuests(guest).find(m=>m.key===key);
  if(!member || (room && room!=='offsite' && !eventRooms(guest.parent_id).some(r=>r.id===room))) return false;
  if((member.room||'')===room) return true;
  movingGuest=true;
  try {
    await patch(guest,{data:key?{companionRooms:{...guest.data?.companionRooms,[key]:room}}:{roomId:room}});
    rerender();
    return true;
  } catch(e){ fail(e); return false; }
  finally { movingGuest=false; }
}
BINDS['guest-room']=async (el,type)=>{
  if(type!=='change') return;
  const controls=el.closest('.ev-content').querySelectorAll('[data-bind="guest-room"]');
  controls.forEach(c=>c.disabled=true);
  try { if(!await assignRoom(el.dataset,el.value)) el.value=el.dataset.current; }
  finally { controls.forEach(c=>c.disabled=false); }
};
ACTIONS['room-move']=button=>{
  if(movingGuest) return;
  const {id,member}=button.dataset;
  const guest=byId(id);
  if(guest?.parent_id!==S.ui.partyId) return;
  const person=roomGuests(guest).find(p=>p.key===member);
  if(!person) return;
  openModal(modalShell('Mover '+person.name,
    `<label class="field"><span>Destino</span><select class="input" name="room">${roomOptions(eventRooms(guest.parent_id),person.room)}</select></label>`,
    '<button type="submit" class="btn solid">Mover</button>',
    {form:'room-move',attrs:`data-id="${esc(id)}" data-member="${esc(member)}"`}));
};
FORMS['room-move']=async form=>{
  if(await assignRoom(form.dataset,form.elements.room.value)) closeModal();
};
function roomMap(rooms,groups){
  const chip=({guest,name,key})=>{
    const initials=name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
    const detail=[key?'Com '+guest.title:guest.data?.group,guest.status||'Pendente'].filter(Boolean).join(' · ');
    return `<button class="rm-person" data-action="room-move" data-id="${esc(guest.id)}" data-member="${esc(key)}" aria-label="Quarto de ${esc(name)} · ${esc(detail)}">
      <b>${esc(initials)}</b><span>${esc(name)}<small>${esc(detail)}</small></span>${icon('dotsSix')}</button>`;
  };
  const tray=(key,title)=>{
    const members=groups.get(key);
    return `<section class="rm-tray" data-room-zone="${key}"><header><h3>${title}</h3>${badge(members.length)}</header>
      ${members.map(chip).join('')||'<small>Solte um convidado aqui</small>'}</section>`;
  };
  const floor=rooms.map((r,i)=>{
    const members=groups.get(r.id),capacity=Number(r.data.capacity),free=capacity-members.length;
    const spaces=Array.from({length:Math.min(8,Math.max(0,free))},(_,n)=>
      `<div class="rm-space">${icon('bed')}${n===7 && free>8?(free-7)+' vagas livres':'Vaga livre'}</div>`).join('');
    return `<section class="rm-room" data-room-zone="${esc(r.id)}">
      <header><h3><span>${String(i+1).padStart(2,'0')}</span>${esc(r.title)}</h3>${edit(r,'Editar')}</header>
      <div class="rm-info">${icon('bed')} ${members.length} de ${capacity} vagas ocupadas ${free<0?`<b class="ev-warn">Capacidade ultrapassada em ${-free}</b>`:free===0?'<b>Lotado</b>':''}</div>
      ${r.body?`<p>${esc(r.body)}</p>`:''}
      <div class="rm-beds">${members.map(chip).join('')}${spaces}</div></section>`;
  }).join('');
  return `<div class="rm-map"><aside>${tray('','Sem quarto')}${tray('offsite','Não pernoitam na chácara')}</aside>
    ${floor?`<div class="rm-floor">${floor}</div>`:`<div class="rm-empty">${icon('house')}<h3>Mapa da chácara</h3><p>Use o botão + Quarto para começar a montar o mapa.</p></div>`}</div>`;
}
hooks.after.push(()=>{
  const map=document.querySelector?.('.rm-map');
  if(!map) return;
  map.onpointerdown=start=>{
    const card=start.target.closest('.rm-person');
    if(!card || !start.isPrimary || start.button!==0 || movingGuest) return;
    const pointer=start.pointerId,origin=card.closest('[data-room-zone]');
    const bounds=card.getBoundingClientRect();
    let ghost,zone,frame,x,y;
    function highlight(){
      const over=document.elementFromPoint(x,y)?.closest('[data-room-zone]');
      zone?.classList.remove('rm-target');
      zone=over && over!==origin && map.contains(over)?over:null;
      zone?.classList.add('rm-target');
    }
    function scroll(){
      const delta=y<75?-12:y>innerHeight-60?12:0;
      if(delta){ window.scrollBy(0,delta); highlight(); }
      frame=requestAnimationFrame(scroll);
    }
    function move(e){
      if(e.pointerId!==pointer) return;
      x=e.clientX; y=e.clientY;
      if(!ghost){
        if(Math.hypot(x-start.clientX,y-start.clientY)<6) return;
        ghost=card.cloneNode(true);
        ghost.inert=true;
        ghost.classList.add('rm-ghost');
        ghost.style.width=bounds.width+'px';
        document.body.append(ghost);
        card.classList.add('rm-origin');
        frame=requestAnimationFrame(scroll);
      }
      ghost.style.left=x+bounds.left-start.clientX+'px';
      ghost.style.top=y+bounds.top-start.clientY+'px';
      highlight();
    }
    function finish(e){
      if(e.pointerId!==pointer) return;
      card.onpointermove=card.onpointerup=card.onpointercancel=card.onlostpointercapture=null;
      if(!ghost) return;
      cancelAnimationFrame(frame);
      ghost.remove();
      card.classList.remove('rm-origin');
      zone?.classList.remove('rm-target');
      if(e.type!=='pointerup') return;
      const block=click=>{click.preventDefault();click.stopPropagation();};
      card.addEventListener('click',block,{capture:true,once:true});
      setTimeout(()=>card.removeEventListener('click',block,true),0);
      if(zone) assignRoom(card.dataset,zone.dataset.roomZone);
    }
    card.setPointerCapture(pointer);
    card.onpointermove=move;
    card.onpointerup=card.onpointercancel=card.onlostpointercapture=finish;
  };
});
function roomsPage(ev,active,listView){
  const rooms=eventRooms(ev.id);
  const groups=new Map(['','offsite',...rooms.map(r=>r.id)].map(id=>[id,[]]));
  const people=active.flatMap(roomGuests);
  for(const person of people) (groups.get(person.room)||groups.get('')).push(person);
  const unassigned=groups.get(''),away=groups.get('offsite');
  const staying=people.length-away.length;
  const top=`<div class="rm-top"><nav class="ev-views" aria-label="Visualização dos quartos">
    <a href="#/events?tab=seating" ${listView?'':'aria-current="page"'}>${icon('map')} Mapa</a>
    <a href="#/events?tab=seating&amp;view=list" ${listView?'aria-current="page"':''}>${icon('list')} Lista</a></nav>
    <span>${listView?'Escolha o quarto de cada pessoa.':'Arraste um convidado para outro quarto ou clique no nome para escolher o destino.'}</span></div>`
    +progress(staying-unassigned.length,staying,'Pessoas com quarto definido na chácara');
  if(!listView) return top+roomMap(rooms,groups);
  const roster=members=>members.length?`<ul class="ev-list ev-occupants">${members.map(({guest,name,key,room})=>{
    const info=[key?'Convite de '+guest.title:'',guest.data?.group,guest.status||'Pendente'].filter(Boolean).join(' · ');
    return `<li><div>${edit(guest,name)}<small>${esc(info)}</small></div>
      <select class="input" data-bind="guest-room" data-current="${esc(room||'')}" data-id="${esc(guest.id)}" data-member="${esc(key)}" aria-label="Quarto de ${esc(name)}">${roomOptions(rooms,room)}</select></li>`;
  }).join('')}</ul>`:'<p class="muted">Quarto disponível.</p>';
  const cards=rooms.map(r=>{
    const members=groups.get(r.id),capacity=r.data.capacity,free=capacity-members.length;
    const note=free<0?'Capacidade ultrapassada em '+(-free):free===0?'Lotado':free===1?'1 vaga livre':free+' vagas livres';
    return panel(esc(r.title),`${r.body?`<p>${esc(r.body)}</p>`:''}
      ${progress(members.length,capacity,members.length+' de '+capacity+' vagas ocupadas')}
      <b class="${free<0?'ev-warn':'ev-badge'}">${note}</b>${roster(members)}`,edit(r,'Editar'));
  });
  return top
    +(!rooms.length?panel('Quartos da chácara','<p>Adicione um quarto e informe quantas pessoas podem dormir nele.</p>'):'')
    +(unassigned.length?panel('Sem quarto',roster(unassigned),badge(unassigned.length)):!people.length?panel('Convidados','<p>Adicione convidados para distribuir os quartos.</p>',link('guests','Ver convidados')):'')
    +(cards.length?`<div class="ev-grid ev-rooms">${cards.join('')}</div>`:'')
    +(away.length?panel('Não pernoitam na chácara',roster(away),badge(away.length)):'');
}
const giftUrl='#/events?tab=gifts';
const giftLink=id=>giftUrl+'&gift='+encodeURIComponent(id);
AFTER.partyGift=(x,created)=>{
  if(created && x.parent_id===S.ui.partyId) location.hash=giftLink(x.id);
};
function giftPeople(guests){
  return guests.flatMap(roomGuests).map(({guest,key,name})=>({
    id:key?JSON.stringify([guest.id,key]):guest.id,name,
    detail:[key?'Com '+guest.title:guest.data?.group,guest.status].filter(Boolean).join(' · ')
  }));
}
function giftCount(g,n){
  const qty=Number(g.data?.quantity);
  const missing=Number.isInteger(qty)&&String(g.data?.quantity??'').trim()&&qty>=0?n-qty:0;
  return (n===1?'1 pessoa':n+' pessoas')+(missing>0?' · '+(missing===1?'Falta 1 unidade':'Faltam '+missing+' unidades'):'');
}
const giftArt=`<svg class="gift-art" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round">
  <path d="M32 22C5 22 10 -6 27 10Q32 16 32 22C59 22 54 -6 37 10Q32 16 32 22Z" fill="#fff4ad"/>
  <path d="M10 29H54V57H10Z" fill="#fffefa"/><rect x="6" y="21" width="52" height="11" rx="2" fill="var(--gift-paper)"/>
  <path d="M27 21H37V57H27Z" fill="#f5adca"/></svg>`;
function giftSummary(gifts){
  return `<div class="ev-ticket">${['Total','Pronto','Entregue'].map((stage,i)=>`<div><b>${i?gifts.filter(x=>x.status===stage).length:gifts.length}</b><span>${['Itens','Prontos','Entregues'][i]}</span></div>`).join('')}</div>`+progress(gifts.filter(g=>['Pronto','Entregue'].includes(g.status)).length,gifts.length,'Itens prontos ou entregues');
}
function giftPreview(chosen){
  const preview=chosen.slice(0,3).map(p=>`<li>${esc(p.name)}</li>`).join('');
  return preview?`<ol aria-label="Quem recebe">${preview}${chosen.length>3?`<li>e mais ${chosen.length-3}…</li>`:''}</ol>`:'<p>Escolha quem vai receber esta lembrancinha.</p>';
}
function giftCard(g,i,chosen,detail=false){
  const url=esc(giftLink(g.id));
  const number=i+1;
  const tone=number%4===0?'lilac':['green','pink','blue'][number%3];
  return `<article class="gift-card" data-tone="${tone}" data-id="${esc(g.id)}">
    <div class="gift-rings" aria-hidden="true">${'<i></i>'.repeat(10)}</div>
    <div class="gift-heading">
      <small>Item ${String(number).padStart(2,'0')} · ${esc(g.data?.owner||'Sem responsável')}</small>
      <h3>${detail?esc(g.title):`<a href="${url}">${esc(g.title)}</a>`}</h3>
      <p>Qtd. ${esc(g.data?.quantity||'a definir')} · <span data-gift-count>${giftCount(g,chosen.length)}</span></p>
    </div>
    <div class="gift-preview">${giftPreview(chosen)}</div>
    ${detail&&g.body?.trim()?`<p>${esc(g.body)}</p>`:''}
    <div class="gift-actions">
      ${detail?'':`<a href="${url}" aria-label="Abrir ${esc(g.title)}"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2L14 8 3 14Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6"/></svg>Abrir</a>`}
      <button class="${detail?'gift-edit':'ev-edit'}" data-action="edit" data-id="${esc(g.id)}" aria-label="Editar ${esc(g.title)}">${icon('edit')}${detail?' Editar':''}</button>
      ${stageSelect(g)}
    </div></article>`;
}
function giftPage(gifts,guests,item){
  const people=giftPeople(guests);
  const recipients=g=>people.filter(p=>g.data?.recipientIds?.includes(p.id));
  if(!gifts.length)return `<div class="gift-empty">${giftArt}<div><h3>Crie sua primeira lembrancinha</h3><p>Adicione um item e escolha quem vai recebê-lo na página dele.</p></div>${addBtn('partyGift','Lembrancinha',{parent:S.ui.partyId,cls:'sm solid'})}</div>`;
  if(!item)return giftSummary(gifts)+`<div class="gift-grid">${gifts.map((g,i)=>giftCard(g,i,recipients(g))).join('')}</div>`;
  const chosen=new Set(recipients(item).map(p=>p.id));
  return `<a class="ev-link" href="${giftUrl}">← Todas as lembrancinhas</a>
    <div class="gift-detail">
    ${giftCard(item,gifts.indexOf(item),recipients(item),true)}
    <section class="ev-panel"><header><h3>Quem recebe</h3><span class="ev-badge" aria-live="polite" data-gift-count>${giftCount(item,chosen.size)}</span></header>
    ${people.length?`<fieldset class="gift-people" data-id="${esc(item.id)}" aria-label="Destinatários">
      <div class="gift-tools"><input class="input" type="search" data-bind="gift-filter" placeholder="Buscar por nome ou grupo" aria-label="Buscar por nome ou grupo">
      <button type="button" class="ev-link" data-action="gift-all">Marcar visíveis</button>
      <button type="button" class="ev-link" data-action="gift-clear">Desmarcar visíveis</button></div>
      ${people.map(p=>`<label><input type="checkbox" data-bind="gift-person" value="${esc(p.id)}" ${chosen.has(p.id)?'checked':''}><b>${esc(p.name)}</b><small>${esc(p.detail)}</small></label>`).join('')}
      <p hidden>Nenhum convidado encontrado.</p></fieldset>`:`<p>Adicione pessoas em ${link('guests','Convidados')} para escolher quem recebe este item.</p>`}
    </section></div>`;
}
BINDS['gift-filter']=(el,type)=>{
  if(type!=='input')return;
  const box=el.closest('fieldset');
  for(const row of box.querySelectorAll('label'))row.hidden=!normalize(row.textContent).includes(normalize(el.value));
  box.querySelector('p').hidden=!!box.querySelector('label:not([hidden])');
};
async function assignGift(el,all){
  const box=el.closest('fieldset'),g=byId(box.dataset.id);
  if(box.disabled||g?.kind!=='partyGift'||g.parent_id!==S.ui.partyId)return;
  const inputs=[...box.querySelectorAll('[type=checkbox]')];
  if(all!==undefined)for(const input of inputs)if(!input.closest('label').hidden)input.checked=all;
  const recipientIds=inputs.filter(input=>input.checked).map(input=>input.value);
  box.disabled=true;
  try{
    await patch(g,{data:{recipientIds}});
    const detail=box.closest('.gift-detail');
    for(const count of detail.querySelectorAll('[data-gift-count]'))count.textContent=giftCount(g,recipientIds.length);
    const selected=inputs.filter(input=>input.checked).map(input=>({name:input.closest('label').querySelector('b').textContent}));
    detail.querySelector('.gift-preview').innerHTML=giftPreview(selected);
  }catch(e){
    for(const input of inputs)input.checked=!!g.data?.recipientIds?.includes(input.value);
    fail(e);
  }finally{box.disabled=false;}
}
BINDS['gift-person']=(el,type)=>type==='change'&&assignGift(el);
ACTIONS['gift-all']=b=>assignGift(b,true);
ACTIONS['gift-clear']=b=>assignGift(b,false);

const scheduleUrl='#/events?tab=schedule';
const scheduleSwitch=gantt=>`<nav class="ev-views" aria-label="Visualização da programação">
  <a href="${scheduleUrl}" ${gantt?'':'aria-current="page"'}><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 4h1m3 0h10M2 9h1m3 0h10M2 14h1m3 0h10"/></svg>Lista</a>
  <a href="${scheduleUrl}&amp;view=gantt" ${gantt?'aria-current="page"':''}><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 4h6M6 9h7M11 14h5"/></svg>Gantt &amp; Timeline</a>
</nav>`;
function minuteOf(time) {
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  return Number(time.slice(0,2))*60+Number(time.slice(3));
}
export function slotRange({data={}}) {
  const minute=minuteOf(data.time);
  if(minute===null) return null;
  const start=minute+(data.nextDay?1440:0);
  const end=minuteOf(data.endTime);
  const duration=end===null?30:(end-minute+1440)%1440;
  return {start,end:start+duration,estimated:end===null};
}
function clockLabel(t) {
  const two=n=>String(n).padStart(2,'0');
  return two(Math.floor(t/60)%24)+':'+two(t%60);
}
export function eventRow(x,ev) {
  const range=slotRange(x);
  if(!range) return null;
  const data=x.data;
  const start=data.scheduleDate||addDays(ev.day,data.nextDay?1:0);
  const from=data.time,to=data.endTime||clockLabel(range.end);
  const finish=data.endDay||addDays(start,to<=from?1:0);
  const end=to==='00:00'?addDays(finish,-1):finish;
  const label=(start!==ev.day?fmtShort(start)+' · ':'')+from+' – '+to+(finish!==start?' ('+fmtShort(finish)+')':'')+(range.estimated?' ~':'');
  const tone=x.status==='Concluída'?'#4F9468':x.kind==='partyEntertainment'?'#7A5FD0':'#D06A86';
  return {item:x,eventDay:ev.day,start,end,from,to,tone,label,estimated:range.estimated};
}
function slotOrder(a,b) {
  const ev=byId(a.parent_id);
  const key=x=>{const row=eventRow(x,ev);return row?row.start+row.from:'z';};
  return key(a).localeCompare(key(b));
}
function slotLabel(x) {
  const row=eventRow(x,byId(x.parent_id));
  if(!row) return 'A definir';
  return row.estimated?(row.start===row.eventDay?'':fmtShort(row.start)+' · ')+row.from:row.label;
}
function schedulePage(ev,slots,gantt,day) {
  const switcher=scheduleSwitch(gantt);
  if(!gantt) return switcher+eventDay({ev,day,schedule:true,slots,edit,
    rows:slots.map(x=>eventRow(x,ev)).filter(Boolean)})+panel('Roteiro do evento',slotsList(slots));
  const entries=[],unscheduled=[];
  for(const x of slots) {
    const row=eventRow(x,ev);
    if(row) entries.push({...row,deps:predecessors(x,ev,row)});
    else unscheduled.push(x);
  }
  return panel('Roteiro do evento',eventTimeline(ev,entries),switcher)
    +(unscheduled.length?panel('Horário a definir',slotsList(unscheduled),badge(unscheduled.length)):'');
}
const byTime=(a,b)=>(a.data?.time||'99:99').localeCompare(b.data?.time||'99:99');
const badge=n=>`<span class="ev-badge">${n}</span>`;
const progress=(value,total,label)=>`<div class="ev-meter"><span>${esc(label)}</span><b>${total?Math.round(100*value/total):0}%</b>
  <progress aria-label="${esc(label)}" max="${total||1}" value="${value}"></progress></div>`;
function eventSearch(tab,id) {
  const key=id+'-'+tab;
  if(S.ui.evQuery?.key!==key) S.ui.evQuery={key,value:''};
  return `<label class="ev-search">${icon('search')}<input type="search" data-bind="ev-query" aria-label="Buscar nesta página" placeholder="Buscar nesta página" value="${esc(S.ui.evQuery.value)}"><output aria-live="polite"></output></label>`;
}
function filterEventRows(input) {
  const query=normalize(input.value);
  const container=input.closest('.tab-body');
  const rows=container.querySelectorAll('.rm-person, .ev-list li, .gift-grid > article, .gt-events .gt-body .gt-row');
  let count=0;
  for(const row of rows){
    const text=[...row.querySelectorAll('button:not(.ev-state),small:not(.ev-task-tags),.ev-task-tags span,p,option:checked,.ev-time')].map(n=>n.textContent);
    if(row.matches('.gift-card')){
      const gift=byId(row.dataset.id);
      text.push(gift.title,gift.body,...giftPeople(kids(gift.parent_id).filter(x=>x.kind==='partyGuest'&&!x.data?.archived))
        .filter(p=>gift.data?.recipientIds?.includes(p.id)).map(p=>p.name));
    }
    if(row.matches('.rm-person')) text.push(row.textContent,row.closest('[data-room-zone]').querySelector('h3').textContent);
    const entry=row.querySelector('.gt-edit');
    if(entry){const item=byId(entry.dataset.id);text.push(item?.data?.owner,item?.data?.place,item?.body);}
    row.hidden=!normalize(text.join(' ')).includes(query);
    if(!row.hidden) count++;
  }
  input.nextElementSibling.textContent=query?(count===0?'Sem resultados':count+' de '+rows.length):'';
}
BINDS['ev-query']=(el,type)=>{
  if(type!=='input') return;
  S.ui.evQuery.value=el.value;
  filterEventRows(el);
};
hooks.after.push(()=>{
  if(!S.ui.evQuery?.value) return;
  const el=document.querySelector('[data-bind="ev-query"]');
  if(el?.value) filterEventRows(el);
});

function overviewCard(symbol,title,action,body) {
  return `<section class="ev-panel ev-summary"><header><h3>${icon(symbol)}${title}</h3>${action}</header><div class="ev-summary-body">${body}</div></section>`;
}
function overviewDeadlines(rows,payments=false) {
  if(!rows.length) return `<p class="muted">${payments?'Nenhum pagamento pendente.':'Nenhuma tarefa pendente.'}</p>`;
  return `<ul class="ev-list">${rows.slice(0,4).map(x=>{
    const [date,month]=x.day?fmtShort(x.day).split(' '):['—',''];
    const timing=x.day && x.day<=today()?(x.day===today()?'Hoje':payments?'Vencido':'Atrasada'):'';
    const info=payments?[x.cat,x.data?.supplier]:[x.data?.owner];
    const action=payments?`<div class="ev-bill"><strong>${esc(money(x.amount))}</strong>${toggle(x,'Em aberto','Pago')}</div>`:stageSelect(x);
    return `<li><time class="ev-stamp" title="${x.day?fmtLong(x.day):'Sem prazo'}"><b>${date}</b>${month}</time>
      <div>${edit(x)}<small>${timing?`<b class="ev-warn">${timing}</b> `:''}${info.filter(Boolean).map(esc).join(' · ')}</small>
      ${x.body?`<p>${esc(x.body)}</p>`:''}${safeUrl(x.url)?`<a href="${esc(x.url)}" target="_blank" rel="noopener">Abrir link ↗</a>`:''}</div>${action}</li>`;
  }).join('')}</ul>`;
}

const updateGalaCountdown=()=>{
  const countdown=document.querySelector('.ev-gala-countdown[data-countdown-target]');
  if(!countdown){
    if(galaCountdownTimer){
      clearInterval(galaCountdownTimer);
      galaCountdownTimer=null;
    }
    return;
  }
  const remaining=Math.max(0,Number(countdown.dataset.countdownTarget)-Date.now());
  const values={
    days:Math.floor(remaining/86400000),
    hours:Math.floor(remaining%86400000/3600000),
    minutes:Math.floor(remaining%3600000/60000),
    seconds:Math.floor(remaining%60000/1000)
  };
  for(const [unit,value] of Object.entries(values)){
    const number=countdown.querySelector(`[data-countdown-unit="${unit}"] b`);
    if(number) number.textContent=unit==='days'?String(value):String(value).padStart(2,'0');
  }
};
hooks.after.push(()=>{
  updateGalaCountdown();
  if(document.querySelector('.ev-gala-countdown[data-countdown-target]') && !galaCountdownTimer){
    galaCountdownTimer=setInterval(updateGalaCountdown,1000);
  }
});

const pageNotes={
  overview:['Painel','Resumo','Escolha um evento para consultar a contagem regressiva, os contatos e o orçamento.'],
  checklist:['Equipe','Tarefas','Arraste as tarefas entre colunas ou altere a situação de cada uma.'],
  guests:['Convites','RSVP','Filtre os convites por resposta e confira acompanhantes, refeições e restrições.'],
  seating:['Estadia','Quartos','Distribua os hóspedes entre os quartos e acompanhe as vagas disponíveis.'],
  payments:['Finanças','Parcelas','Compare o valor previsto com o orçamento e marque as parcelas pagas.'],
  vendors:['Contatos','Contratos','Consulte os contatos, os horários de chegada e a situação de cada contrato.'],
  gifts:['Itens','Entrega','Abra uma lembrancinha para editar os detalhes e escolher quem vai recebê-la.'],
  schedule:['Agenda','Horários','Confira a ordem das atividades na lista ou compare os horários no Gantt.'],
  eventday:['Evento','','Acompanhe o roteiro, consulte os contatos e organize as listas do dia.']
};
function eventHeading(tab,label,ev,day,controls){
  const [tag,detail,description]=pageNotes[tab];
  const words=label.split(' ');
  const last=words.pop();
  const date=tab==='eventday'?fmtLong(day):eventDates(ev);
  return `<h2 aria-label="${esc(label)}"><span class="ed-tapes" aria-hidden="true"><i>${tag}</i><i>${detail||'Dia '+(daysBetween(ev.day,day)+1)}</i></span>${words.length?esc(words.join(' '))+' ':''}<mark>${esc(last)}</mark><em>${esc(ev.title)} · ${date}</em></h2>
    <div class="ed-intro"><p>${description}</p>${controls}</div>`;
}

// A soft link keeps each event and its records independent on unlink or deletion.
function eventFamily(events) {
  const byEvent=new Map(events.map(x=>[x.id,x]));
  const parentOf=x=>byEvent.get(x.data?.mainEventId);
  const childrenOf=x=>events.filter(y=>parentOf(y)===x);
  const available=x=>events.filter(y=>y!==x && !parentOf(y) && !childrenOf(y).length);
  return {parentOf,childrenOf,available};
}
ACTIONS['party-open']=b=>{
  S.ui.partyId=b.dataset.id;
  rerender();
};
ACTIONS['party-child']=b=>{
  const events=items('celebration'), main=events.find(x=>x.id===b.dataset.id);
  if(!main || eventFamily(events).parentOf(main)) return;
  openEditor('celebration',{data:{mainEventId:main.id}},{title:'Novo subevento · '+esc(main.title)});
};
ACTIONS['party-link']=b=>{
  const events=items('celebration'), main=events.find(x=>x.id===b.dataset.id);
  const family=eventFamily(events);
  if(!main || family.parentOf(main)) return;
  const options=family.available(main);
  if(!options.length) return toast('Não há outros eventos livres. Crie um novo subevento ou desvincule um existente.');
  openModal(modalShell('Vincular evento existente',
    `<label class="field"><span>Subevento de ${esc(main.title)}</span><select class="input" name="child">
      ${options.map(x=>`<option value="${esc(x.id)}">${esc(x.title)} · ${eventDates(x)}</option>`).join('')}
    </select></label><p class="muted">O evento mantém sua programação, convidados e pagamentos. Você pode desfazer o vínculo depois.</p>`,
    '<button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button class="btn solid">Vincular</button>',
    {form:'party-link',attrs:`data-id="${esc(main.id)}"`}),{size:'narrow'});
};
FORMS['party-link']=async f=>{
  const events=items('celebration'), family=eventFamily(events);
  const main=events.find(x=>x.id===f.dataset.id);
  const child=main && family.available(main).find(x=>x.id===f.elements.child.value);
  if(!child || family.parentOf(main)) return toast('Este vínculo não está disponível.');
  try {
    await patch(child,{data:{mainEventId:main.id}});
    closeModal(); rerender(); toast('Subevento vinculado.');
  } catch(e) { fail(e); }
};
ACTIONS['party-unlink']=async b=>{
  const child=byId(b.dataset.id);
  if(child?.kind!=='celebration' || child.data?.mainEventId!==S.ui.partyId) return;
  try {
    await patch(child,{data:{mainEventId:null}});
    rerender(); toast('Vínculo removido. O evento continua na lista.');
  } catch(e) { fail(e); }
};

function subevents(ev,events) {
  const {parentOf,childrenOf}=eventFamily(events);
  const main=parentOf(ev);
  if(main) return `<div class="ev-family"><button class="btn sm" data-action="party-open" data-id="${esc(main.id)}">← Voltar para ${esc(main.title)}</button></div>`;
  const children=childrenOf(ev).sort((a,b)=>byDay(a,b)||(a.data?.time||'').localeCompare(b.data?.time||''));
  const header=`<header><h3>Subeventos</h3>
    <button class="btn sm" data-action="party-link" data-id="${esc(ev.id)}">Vincular evento existente</button>
    <button class="btn sm solid" data-action="party-child" data-id="${esc(ev.id)}">${icon('plus')} Novo subevento</button></header>`;
  if(!children.length) return `<section class="ev-family">${header}</section>`;
  const group=new Set([ev.id,...children.map(x=>x.id)]);
  const costs=items('partyCost').filter(x=>group.has(x.parent_id));
  const pending=items('partyTask').filter(x=>group.has(x.parent_id) && !['Cancelado','Concluída'].includes(x.status));
  const next=children.find(x=>eventEnd(x)>=today() && !['Cancelado','Concluído'].includes(x.status));
  return `<section class="ev-family">${header}
    <p>Totais de ${esc(ev.title)} e seus subeventos</p>
    <div class="ev-family-totals">
      <span>Despesas previstas<b>${money(sum(costs))}</b></span>
      <span>Total pago<b>${money(sum(costs.filter(x=>x.status==='Pago')))}</b></span>
      <span>Tarefas pendentes<b>${pending.length}</b></span>
      <span>Próximo subevento<b>${next?esc(next.title)+' · '+fmtShort(next.day):'Nenhum'}</b></span>
    </div>
    ${children.map(x=>{
      const count=pending.filter(t=>t.parent_id===x.id).length;
      return `<div class="ev-family-row">
        <button data-action="party-open" data-id="${esc(x.id)}"><strong>${esc(x.title)} ↗</strong>
          <span>${[eventDates(x),x.data?.time,x.data?.venue,x.status].filter(Boolean).map(esc).join(' · ')}</span>
          <span>${money(sum(costs.filter(c=>c.parent_id===x.id)))} · ${count} ${count===1?'tarefa pendente':'tarefas pendentes'}</span>
        </button>
        <button class="btn sm ghost" data-action="party-unlink" data-id="${esc(x.id)}" aria-label="Desvincular ${esc(x.title)}">Desvincular</button>
      </div>`;
    }).join('')}
  </section><h3 class="ev-family-local">Somente ${esc(ev.title)}</h3>`;
}

export function viewEvents(r) {
  const events=items('celebration').sort(byDay);
  const ev=events.find(x=>x.id===S.ui.partyId) || events.find(x=>eventEnd(x)>=today() && !['Cancelado','Concluído'].includes(x.status)) || events.at(-1);
  if(!ev) return hubHead(null,'Planeje e celebre','Eventos','Seu primeiro evento começa pela data e pelo local.',addBtn('celebration','Novo evento'));
  S.ui.partyId=ev.id;
  const [tab,label]=tabs.find(([k])=>k===(r.tab==='invites'?'guests':r.tab))||tabs[0];
  const calendar=scheduleCalendar(ev),multi=calendar.last>ev.day;
  const day=multi && calendar.anchor>=ev.day && calendar.anchor<=calendar.last?calendar.anchor:multi && today()>=ev.day && today()<=calendar.last?today():ev.day;
  const selected=multi && !calendar.allDays?day:'';
  const add=(kind,name)=>addBtn(kind,name,{parent:ev.id,cls:'sm solid',
    preset:selected && ['partySlot','partyEntertainment'].includes(kind)?{data:{scheduleDate:selected}}:null});
  const rows=kids(ev.id).filter(x=>!x.data?.archived);
  const of=kind=>rows.filter(x=>x.kind===kind).sort(byDay);
  const tasks=of('partyTask'),guests=of('partyGuest'),costs=of('partyCost'),vendors=of('partyVendor');
  const active=guests.filter(g=>g.status!=='Recusou'),confirmed=guests.filter(g=>g.status==='Confirmado');
  const unpaid=costs.filter(x=>x.status!=='Pago'),paid=costs.filter(x=>x.status==='Pago');
  const plannedTasks=tasks.filter(x=>x.status!=='Cancelado');
  const open=plannedTasks.filter(x=>x.status!=='Concluída'),late=open.filter(x=>x.day&&x.day<today());
  const overdue=unpaid.filter(x=>x.day&&x.day<today()), upcoming=unpaid.filter(x=>!x.day||x.day>=today());
  const remaining=Math.round((Number(ev.amount)-sum(costs))*100)/100;
  const data=ev.data||{};
  const budgetStats=()=>stats([['Orçamento',ev.amount==null?'A definir':money(ev.amount),'budget'],['Previsto',money(sum(costs)),'budget'],['Pago',money(sum(paid)),'payments'],['Em aberto',money(sum(unpaid)),'payments']]);
  const entertainment=of('partyEntertainment').sort(slotOrder);
  const slots=[...of('partySlot'),...entertainment].sort(slotOrder);
  const onDay=date=>x=>{
    const row=eventRow(x,ev);
    return row?row.start<=date && row.end>=date:(x.data?.scheduleDate||ev.day)===date;
  };
  const invoices=of('partyInvoice'),gifts=of('partyGift'),clients=of('partyClient');
  const outOfTown=active.filter(g=>g.data?.outOfTown);
  const overdueSummary=late.length+overdue.length?`<aside class="ev-alert">${icon('clock')}<b>Prazos vencidos</b>
    ${late.length?link('checklist',late.length===1?'1 tarefa':late.length+' tarefas'):''}
    ${overdue.length?link('payments',money(sum(overdue))+' em pagamentos'):''}</aside>`:'';
  const board=()=>stageOptions.partyTask.map(stage=>{
    const column=tasks.filter(x=>(x.status||'A fazer')===stage);
    return taskColumn(stage,column);
  }).join('');
  const costPanel=(name,entries)=>panel(name,costsList(entries),badge(money(sum(entries))));
  const gift=tab==='gifts' && gifts.find(g=>g.id===r.params?.get('gift'));
  const isGantt=tab==='schedule' && r.params?.get('view')==='gantt';
  const overview=()=>{
    const count=headcount(confirmed);
    const capacity=Number(data.capacity)||0;
    const location=`<div class="ev-place"><strong>${esc(data.venue||'Local a definir')}</strong>
      ${data.address?`<span>${esc(data.address)}</span>`:''}
      <span>${icon('calendar')}${eventDates(ev)}</span>
      ${data.time?`<span>${icon('clock')}Início às ${esc(data.time)}</span>`:''}
      ${ev.body?`<span>${esc(ev.body)}</span>`:''}</div>
      ${capacity?progress(count,capacity,count+' de '+capacity+' lugares confirmados'):`<p>${count} confirmações</p>`}
      ${capacity && count>capacity?'<b class="ev-warn">Capacidade ultrapassada</b>':''}`;
    const daily=multi?slots.filter(onDay(day)):slots;
    const schedule=dayPicker(ev,day,false,false)+slotsList(daily.slice(0,4));
    return `<div class="ev-grid ev-overview">
      ${overviewCard('list','Próximas tarefas',link('checklist','Ver todas'),overviewDeadlines(open))}
      ${overviewCard('wallet','Pagamentos pendentes',link('payments','Ver todos'),overviewDeadlines(unpaid,true))}
      ${overviewCard('mapPin','Local da festa',edit(ev,'Editar'),location)}
      ${overviewCard('calendar','Programação',link('schedule','Ver tudo'),schedule)}
    </div>`;
  };
  let overviewControls='';
  const galaOverview=()=>{
    const cover=photosOf(ev.id).filter(p=>!isPdf(p) && (p.path || p.thumb)).at(-1);
    const target=new Date(`${ev.day}T${data.time||'00:00'}:00`);
    const diff=Math.max(0,target.getTime()-Date.now());
    const cdDays=Math.floor(diff/86400000);
    const cdHours=Math.floor(diff%86400000/3600000);
    const cdMinutes=Math.floor(diff%3600000/60000);
    const cdSeconds=Math.floor(diff%60000/1000);
    const used=sum(costs);
    const budget=ev.amount==null?null:Number(ev.amount);
    const statusOptions=['Planejamento','Reservado','Preparativos finais','Concluído','Cancelado'];
    const statusButtons=statusOptions.map(status=>`<button type="button" class="ev-gala-status" data-action="party-status" data-id="${esc(ev.id)}" data-status="${esc(status)}" aria-pressed="${ev.status===status}">${status}</button>`).join('');
    const eventPicker=`<label class="ev-gala-pick">${icon('calendar')}<select data-bind="party-select" aria-label="Escolher evento">${events.map(x=>`<option value="${esc(x.id)}" ${x.id===ev.id?'selected':''}>${esc(x.title)} · ${eventDates(x)}</option>`).join('')}</select></label>`;
    overviewControls=`<div class="ev-toolbar">${eventPicker}${edit(ev,'Editar detalhes')}${addBtn('celebration','Novo evento',{cls:'sm solid'})}</div>`;
    const photo=cover?img(cover,{alt:ev.title,ratio:false,full:true,fallbackThumb:true}):icon('camera');
    const profile=[
      ['champagne','Tipo',ev.cat||'Evento'],
      ['calendar','Data',eventDates(ev)],
      ['clock','Horário',data.time||'A definir'],
      ['house','Local',data.venue||'A definir'],
      ['users','Convidados',headcount(guests)],
      ['note','Observações',ev.body||'Sem observações']
    ];
    const contacts=vendors.slice(0,5).map(v=>`<li><span class="ev-gala-avatar">${esc(v.title?.trim().charAt(0)||'?')}</span><div><b>${esc(v.title)}</b><small>${esc(v.data?.service||v.status||'Contato')}</small></div>${v.data?.contact?`<span class="ev-gala-contact">${esc(v.data.contact)}</span>`:''}</li>`).join('');
    return `<div class="ev-gala-overview">
      <section class="ev-gala-head ov-head">
        <label class="ev-gala-photo polaroid big empty${cover?' has-cover':''}" data-drop="${esc(ev.id)}"><i class="pushpin p-blue" aria-hidden="true"></i>${photo}<span class="ev-gala-photo-text">${cover?'Trocar capa':'Adicionar uma capa'}</span><input type="file" accept="image/*" class="sr-only" data-bind="photo-pick" data-item="${esc(ev.id)}"></label>
        <div class="ev-gala-card std-block ov-card">
          <span class="ev-kicker">${diff?'Contagem regressiva':'Data do evento'}</span>
          <h3>${esc(data.venue||ev.title)}</h3>
          <p>${eventDates(ev)}${data.time?` · ${esc(data.time)}`:''}</p>
          <div class="ev-gala-countdown" data-countdown-target="${target.getTime()}" aria-label="Contagem regressiva">
            <span data-countdown-unit="days"><b>${cdDays}</b><small>dias</small></span><span data-countdown-unit="hours"><b>${String(cdHours).padStart(2,'0')}</b><small>horas</small></span><span data-countdown-unit="minutes"><b>${String(cdMinutes).padStart(2,'0')}</b><small>minutos</small></span><span data-countdown-unit="seconds"><b>${String(cdSeconds).padStart(2,'0')}</b><small>segundos</small></span>
          </div>
          <div class="ev-gala-actions">${link('schedule','Programação')}${link('eventday','Dia do evento')}</div>
        </div>
      </section>
      <div class="ev-gala-statuses status-seg" role="group" aria-label="Fase do evento">${statusButtons}</div>
      ${subevents(ev,events)}
      <div class="ev-gala-metrics metrics">
        ${(()=>{const completed=plannedTasks.length-open.length; const percent=plannedTasks.length?Math.round(completed/plannedTasks.length*100):0; return `<a class="metric" href="#/events?tab=checklist"><span>Tarefas</span><b>${completed}/${plannedTasks.length}</b><small>${open.length?open.length+' pendentes':'Nenhuma pendente'}</small><div class="ev-gala-progress" role="progressbar" aria-label="Progresso das tarefas" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i style="width:${percent}%"></i></div></a>`;})()}
        ${(()=>{const total=headcount(guests); const confirmedCount=headcount(confirmed); const pending=headcount(active)-confirmedCount; const percent=total?Math.round(confirmedCount/total*100):0; return `<a class="metric" href="#/events?tab=guests"><span>Confirmações</span><b>${confirmedCount}</b><small>${total} convidados · ${pending} ${pending===1?'pendente':'pendentes'}</small>${Number(data.capacity)>0 && confirmedCount>Number(data.capacity)?'<small class="ev-warn">Capacidade ultrapassada</small>':''}<div class="ev-gala-progress" role="progressbar" aria-label="Progresso das confirmações" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i style="width:${percent}%"></i></div></a>`;})()}
        ${(()=>{const contracted=vendors.filter(v=>v.status==='Contratado').length; const percent=vendors.length?Math.round(contracted/vendors.length*100):0; return `<a class="metric" href="#/events?tab=vendors"><span>Fornecedores</span><b>${contracted}/${vendors.length}</b><small>${vendors.length-contracted} aguardando</small><div class="ev-gala-progress" role="progressbar" aria-label="Progresso dos fornecedores" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i style="width:${percent}%"></i></div></a>`;})()}
        ${(()=>{const percent=budget&&budget>0?Math.min(100,Math.round(used/budget*100)):0; return `<a class="metric" href="#/events?tab=payments"><span>Orçamento usado</span><b>${money(used)}</b><small>${budget?`de ${money(budget)}`:'Orçamento não definido'}</small><div class="ev-gala-progress" role="progressbar" aria-label="Progresso do orçamento" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i style="width:${percent}%"></i></div></a>`;})()}
      </div>
      <div class="ev-gala-grid grid two">
        <section class="ev-gala-profile card">
          <div class="ev-profile-head"><h2 class="ev-gala-card-title">Perfil do evento</h2>${edit(ev,'Editar')}</div>
          <dl class="profile">${profile.map(([symbol,label,value])=>`<div><dt><span aria-hidden="true">${icon(symbol)}</span>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
        </section>
        <section class="ev-gala-contacts card"><h2 class="ev-gala-card-title">Contatos principais</h2><ul>${contacts||`<li class="ev-gala-empty">${add('partyVendor','Adicionar fornecedor')}</li>`}</ul></section>
      </div>
    </div>`;
  };
  const content={
    overview:galaOverview,
    checklist:()=>progress(plannedTasks.length-open.length,plannedTasks.length,'Tarefas concluídas')+`<div class="ev-grid ev-board ev-task-board">${board()}</div>`,
    guests:()=>guestPage(ev,guests),
    seating:()=>roomsPage(ev,active,r.params?.get('view')==='list'),
    payments:()=>budgetStats()+progress(sum(paid),sum(costs),'Despesas pagas')+`<div class="ev-grid ev-board">${costPanel('Vencidos',overdue)}${costPanel('A vencer ou sem prazo',upcoming)}${costPanel('Pagamentos feitos',paid)}</div>`,
    vendors:()=>vendorsList(vendors),
    gifts:()=>giftPage(gifts,guests,gift),
    schedule:()=>dayPicker(ev,isGantt?calendar.anchor:selected,!isGantt,isGantt)+schedulePage(ev,
      !isGantt && selected?slots.filter(onDay(selected)):slots,isGantt,day),
    eventday:()=>eventDay({
      view:r.params?.get('view'),ev,day,open,slots:slots.filter(onDay(day)),
      rows:slots.map(x=>eventRow(x,ev)).filter(Boolean),
      contacts:[...vendors.filter(x=>x.status==='Contratado'),...clients],
      edit,grid,panel,tasksList
    })
  };
  const quick={
    checklist:['partyTask','Tarefa'],budget:['partyCost','Despesa'],payments:['partyCost','Parcela'],
    vendors:['partyVendor','Fornecedor'],
    gifts:['partyGift','Lembrancinha'],schedule:['partySlot','Atividade']
  };
  const body=content[tab]();
  const tools=tab==='gifts'&&!gifts.length?'':tab==='guests'?`${add('partyGuest','Convidado')}<button class="btn sm" data-action="guest-import">${icon('upload')} Importar lista</button>`:
    (tab!=='eventday'&&tab!=='overview'&&(isGantt||tab==='seating'||(tab==='gifts'&&!gift)||body.includes('class="ev-list"'))?eventSearch(tab,ev.id):'')
    +(!isGantt&&quick[tab]?add(...quick[tab]):tab==='seating'?link('guests','Gerenciar convidados')+add('partyRoom','Quarto'):'');
  const navigation=folderTabs('events',tabs,tab)+`<select class="input ev-page" aria-label="Página do evento" data-bind="party-page">${tabs.map(([key,title])=>`<option value="${key}" ${key===tab?'selected':''}>${title}</option>`).join('')}</select>`;
  const controls=tab==='eventday'?(dayPicker(ev,day,false,false)||link('schedule','Ver programação')):
    tab==='overview'?overviewControls:tools?`<div class="ev-toolbar">${tools}</div>`:'';
  return navigation+`<div class="tab-body" data-event-page="${tab}">${eventHeading(tab,label,ev,day,controls)}<div class="ev-content">${body}</div></div>`;
}
const size = g => Math.max(1,Number(g.data?.partySize)||1);
const headcount = rows => rows.reduce((n,g)=>n+size(g),0);
const normalize = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const guestFilters = id => {
  if (S.ui.guestFilters?.id !== id) S.ui.guestFilters = {id,search:'',group:'',status:'',meal:''};
  return S.ui.guestFilters;
};
const mark = (g,key,label) => `<input type="checkbox" data-bind="guest-mark" data-id="${esc(g.id)}" data-key="${key}" aria-label="${label} · ${esc(g.title)}" ${g.data?.[key]?'checked':''}>`;
BINDS['guest-mark'] = async (el,type) => {
  if(type!=='change') return;
  const g=byId(el.dataset.id), key=el.dataset.key;
  if(g?.kind!=='partyGuest' || !['ticket','thanks'].includes(key)) return;
  const row=el.closest('tr');
  const controls=row.querySelectorAll('select,input');
  controls.forEach(c=>c.disabled=true);
  try { await patch(g,{data:{[key]:el.checked}}); }
  catch(e){ el.checked=!el.checked; fail(e); }
  finally { controls.forEach(c=>c.disabled=false); }
};
function guestRows(guests,filters) {
  const query=normalize(filters.search);
  const rows=guests.filter(guest=>{
    const {title,data={},status}=guest;
    return (!filters.group || data.group===filters.group) &&
    (!filters.status || (status||'Pendente')===filters.status) &&
    (!filters.meal || data.meal===filters.meal) &&
    normalize([title,data.group,data.meal,data.companions,data.contact,data.diet,roomSummary(guest)].join(' ')).includes(query);
  }).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
  return rows.map(g=>{
    const d=g.data||{};
    const detail=[d.contact,d.companions,roomSummary(g)].filter(Boolean).join(' · ');
    return `<tr><td><div class="ev-person"><span aria-hidden="true">${esc(String(g.title||'').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</span><div>${edit(g)}<small>${esc(detail)}</small></div></div></td>
      <td data-label="Grupo">${esc(d.group||'—')}</td><td data-label="Presença">${rsvp(g)}</td>
      <td data-label="Pessoas">${size(g)}${d.children?`<small>${Number(d.children)} ${Number(d.children)===1?'criança':'crianças'}</small>`:''}</td>
      <td data-label="Sexo">${esc(d.sex||'—')}</td><td data-label="Restrições e acesso">${d.diet?`<span>${esc(d.diet)}</span>`:'—'}</td>
      <td data-label="Ingresso">${mark(g,'ticket','Ingresso entregue')}</td><td data-label="Agradecimento">${mark(g,'thanks','Agradecimento enviado')}</td></tr>`;
  }).join('') || `<tr><td colspan="8">${guests.length?'Nenhum convite encontrado. Experimente limpar os filtros.':'Adicione um convidado ou importe sua lista para começar.'}</td></tr>`;
}
BINDS['guest-filter'] = (el,type) => {
  if(type!==(el.type==='search'?'input':'change')) return;
  const id=S.ui.partyId, filters=guestFilters(id);
  filters[el.dataset.key]=el.value;
  if(el.dataset.key==='status') document.querySelectorAll('[data-action="ev-rsvp-filter"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===el.value)));
  document.querySelector('#guest-rows').innerHTML=guestRows(kids(id).filter(g=>g.kind==='partyGuest'&&!g.data?.archived),filters);
};
ACTIONS['ev-rsvp-filter']=button=>{
  const filters=guestFilters(S.ui.partyId);
  filters.status=filters.status===button.dataset.value?'':button.dataset.value;
  if(!button.dataset.value) delete S.ui.guestFilters;
  rerender();
};
ACTIONS['guest-reset']=()=>{ delete S.ui.guestFilters; rerender(); };
function guestPage(ev,guests) {
  const filters=guestFilters(ev.id);
  const confirmed=guests.filter(g=>g.status==='Confirmado');
  const declined=guests.filter(g=>g.status==='Recusou');
  const children=confirmed.reduce((n,g)=>n+Number(g.data?.children||0),0);
  const total=headcount(guests), yes=headcount(confirmed), no=headcount(declined);
  const answered=confirmed.length+declined.length;
  const percent=guests.length?Math.round(answered*100/guests.length):0;
  const choices=(key,label,values)=>{
    const options=[...new Set(values.filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
    if(!options.includes(filters[key])) filters[key]='';
    return `<select class="input" aria-label="${label}" data-bind="guest-filter" data-key="${key}"><option value="">${label}</option>${options.map(v=>`<option ${filters[key]===v?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
  };

  const cards=[['Convidados',total,guests.length===1?'1 convite':guests.length+' convites'],
    ['Confirmados',yes,`${yes-children} ${yes-children===1?'adulto':'adultos'} · ${children} ${children===1?'criança':'crianças'}`],
    ['Recusaram',no,'Não comparecerão'],['Pendentes',total-yes-no,'Aguardando resposta']];
  return `<div class="ev-stats guest-stats">${cards.map(([label,count,note],i)=>`<button type="button" data-action="ev-rsvp-filter" data-value="${['','Confirmado','Recusou','Pendente'][i]}" aria-pressed="${filters.status===['','Confirmado','Recusou','Pendente'][i]}"><span>${label}</span><strong>${count}</strong><small>${note}</small></button>`).join('')}</div>
    <div class="guest-progress"><progress max="100" value="${percent}" aria-label="Respostas recebidas"></progress>
    <span>${percent}% de respostas · ${answered} de ${guests.length} convites${ev.data?.capacity?' · Capacidade de '+esc(ev.data.capacity)+' pessoas':''}</span></div>
    <div class="guest-tools">
      <input type="search" class="input" placeholder="Buscar convidado ou acompanhante" aria-label="Buscar convidado ou acompanhante" data-bind="guest-filter" data-key="search" value="${esc(filters.search)}">
      ${choices('group','Todos os grupos',guests.map(g=>g.data?.group))}
      ${choices('status','Todas as respostas',['Pendente','Confirmado','Recusou'])}
      ${choices('meal','Todas as refeições',guests.map(g=>g.data?.meal))}
      <button class="ev-edit" data-action="guest-reset">Limpar</button></div>
      <div class="guest-scroll"><table class="guest-table" aria-label="Lista de convidados"><thead><tr>${['Convidado','Grupo','Presença','Pessoas','Sexo','Restrições e acesso','Ingresso','Agradecimento'].map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead>
      <tbody id="guest-rows">${guestRows(guests,filters)}</tbody></table></div>`;
}
ACTIONS['guest-import']=()=>openModal(modalShell('Importar convidados',
  `<p>Cole um nome por linha ou copie até quatro colunas da planilha na ordem abaixo. Separe os campos com tabulação ou ponto e vírgula.</p>
  <label class="field"><span>Nome · Grupo · Refeição · Restrições e acesso</span>
  <textarea class="input" rows="8" name="guests" placeholder="Ana Lima; Família; Vegetariana; Sem lactose&#10;Bruno Reis"></textarea></label>
  <small>Cada linha cria um convite pendente para uma pessoa. Edite o convite para incluir acompanhantes. Até 200 linhas por vez.</small>`,
  '<button class="btn solid" type="submit">Importar lista</button>',{form:'guest-import',attrs:`data-id="${esc(S.ui.partyId)}"`}));
export function parseGuests(text,id) {
  const lines=text.split(/\r?\n/).filter(line=>line.trim());
  if(!lines.length || lines.length>200) throw Error('Informe de 1 a 200 convidados.');
  return lines.map((line,i)=>{
    const fields=line.split(line.includes('\t')?'\t':';').map(v=>v.trim());
    const [title,group='',meal='',diet='']=fields;
    if(!title || fields.length>4) throw Error(`Revise a linha ${i+1}. Informe o nome e até três campos adicionais.`);
    return {kind:'partyGuest',parent_id:id,title,status:'Pendente',data:{group,meal,diet}};
  });
}
FORMS['guest-import']=async form=>{
  const id=form.dataset.id;
  if(id!==S.ui.partyId || byId(id)?.kind!=='celebration') return;
  try {
    const rows=parseGuests(form.elements.guests.value,id);
    await saveMany(rows);
    delete S.ui.guestFilters;
    closeModal(); rerender();
    toast(rows.length===1?'1 convite importado.':rows.length+' convites importados.');
  } catch(e) { fail(e); }
};
