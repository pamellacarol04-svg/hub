import { S, hooks, ACTIONS, BINDS, FORMS, esc, uid, icon, fmtLong, fmtShort, today, addDays, daysBetween, rerender, fail, toast, buzz, modalShell, openModal, closeModal, confirmButton } from '../core.js';
import { byId, patch, save } from '../kinds.js';

const sections={live:'Ao vivo',checkin:'Check-in',lists:'Listas',issues:'Ocorrências',timers:'Temporizadores'};
const lists={tasks:'Lista do dia',kit:'Kit de emergência'};
const presets=[['Discursos',20],['Jantar',60],['Fotos',30],['Primeira dança',5],['Corte do bolo',10],['Cerimônia',30],['Coquetel',60],['Intervalo',15]];
const two=n=>String(n).padStart(2,'0');
const clock=m=>two(Math.floor(m/60)%24)+':'+two(m%60);
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
const nowMinute=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const href=k=>'#/events?tab=eventday&amp;view='+k;
const button=(op,label,id='',extra='')=>`<button type="button" class="btn sm" data-action="ed-${op}" data-id="${esc(id)}" ${extra}>${op==='delay'?icon('clock'):''}${esc(label)}</button>`;
const blank=text=>`<p class="ed-empty">${esc(text)}</p>`;
const storage=(ev,day)=>ev.data?.dayOps?.[day]||{};
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
let current,interval;
function context(el){
  const root=el.closest('.ed-root')||el;
  return {id:root.dataset.event,day:root.dataset.day};
}
let queue=Promise.resolve();
function update({id,day},key,change){
  queue=queue.then(async()=>{
    const ev=byId(id);
    if(ev?.kind!=='celebration'||S.ui.partyId!==id) throw Error('Selecione novamente o evento.');
    const data=storage(ev,day);
    const next=change(data[key]||[]);
    await patch(ev,{data:{dayOps:{...ev.data?.dayOps,[day]:{...data,[key]:next}}}});
    return true;
  }).catch(e=>{fail(e);return false});
  return queue;
}
async function mutate(el,key,change){
  if(await update(context(el),key,change)) rerender();
}

export function dayTimeline(rows,day){
  return rows.map(row=>{
    const start=daysBetween(day,row.start)*1440+minutes(row.from);
    const end=daysBetween(day,row.end)*1440+(row.to==='00:00'?1440:minutes(row.to));
    return {...row,start,end};
  }).filter(x=>x.start<1440 && x.end>0).sort((a,b)=>a.start-b.start);
}
export function dayPosition(rows,m){
  const active=rows.filter(x=>x.start<=m && m<x.end && x.item.status!=='Concluída');
  return {active,next:rows.find(x=>x.start>m && x.item.status!=='Concluída')};
}
export function delayedRows(rows,id){
  const origin=rows.find(x=>x.item.id===id);
  if(!origin) return rows;
  return rows.map(x=>{
    if(x.item.status==='Concluída') return x;
    if(x===origin) return {...x,end:x.end+5,estimated:false};
    return x.start>origin.start?{...x,start:x.start+5,end:x.end+5}:x;
  });
}
const stamp=(m,day)=>clock((m%1440+1440)%1440)+(m>=1440||m<0?' · '+fmtShort(addDays(day,Math.floor(m/1440))):'');
const details=x=>[x.data?.place,x.data?.owner].filter(Boolean).map(esc).join(' · ');
// Keep the selected minute and all scheduled activities on one scale.
export function dayScale(rows,m){
  const earliest=Math.floor(Math.min(m,...rows.map(x=>x.start))/60)*60;
  const latest=Math.ceil(Math.max(m,...rows.map(x=>x.end))/60)*60;
  const step=Math.max(60,Math.ceil((latest-earliest)/360)*60);
  const span=step*6;
  const start=Math.max(Math.min(0,earliest),Math.min(
    Math.floor((earliest+latest-span)/120)*60,Math.max(1440,latest)-span));
  return {start,step,percent:t=>100*(t-start)/span};
}
function dayTrack(rows,m,sim,currentDay){
  const {start,step,percent}=dayScale(rows,m);
  const lanes=[];
  const bars=rows.map(x=>{
    let lane=lanes.findIndex(end=>end<=x.start);
    if(lane<0)lane=lanes.length;
    lanes[lane]=x.end;
    const state=x.item.status==='Concluída'||x.end<=m?'past':x.start<=m?'current':'future';
    const label=esc(x.item.title)+' · '+stamp(x.start,currentDay)+' – '+stamp(x.end,currentDay);
    return `<button data-action="edit" data-id="${esc(x.item.id)}" class="ed-band ${state}" aria-label="${label}" title="${label}" style="left:${percent(x.start)}%;width:${percent(x.end)-percent(x.start)}%;top:${14+lane*30}px">${icon(state==='past'?'check':state==='current'?'clock':'flag')}</button>`;
  }).join('');
  return `<div class="ed-scale">
    <div class="ed-hours">${Array.from({length:7},(_,i)=>`<time title="${stamp(start+i*step,currentDay)}">${start+i*step===1440?'24:00':clock(((start+i*step)%1440+1440)%1440)}</time>`).join('')}</div>
    <div class="ed-track" style="height:${lanes.length*30+14+18}px">${bars}
      <div class="ed-pointer" style="left:${percent(m)}%"><b>${clock(m)}</b></div>
    </div></div>
    <div class="ed-key"><span>Encerrada</span><span>Em andamento</span><span>Programada</span><span>${sim?'Ensaio':'Agora'}</span></div>`;
}
function liveBody(c,m){
  const {rows,day,sim,edit,slots}=c;
  const {active,next}=dayPosition(rows,m);
  const currentRow=active.at(-1);
  const wait=next?next.start-m:0;
  const time=x=>stamp(x.start,day)+' – '+stamp(x.end,day)+(x.estimated?' ~':'');
  const show=x=>`<strong>${esc(x.item.title)}</strong><small>${[time(x),details(x.item)].filter(Boolean).join(' · ')}</small>`;
  const until=[wait>=60&&Math.floor(wait/60)+' h',wait%60&&wait%60+' min'].filter(Boolean).join(' ');
  const later=next?`<strong>${esc(next.item.title)}</strong><small>Às ${stamp(next.start,day)} · em ${until}</small>`:'Sem próxima atividade';
  const timeline=rows.map(x=>`<li class="${active.includes(x)?'ed-now':next===x?'ed-next':''}"><time>${time(x)}</time><div>${edit(x.item)}<small>${details(x.item)}</small></div><small>${x.item.status==='Concluída'?'Concluída':active.includes(x)?'Agora':next===x?'A seguir':''}</small></li>`).join('');
  const unscheduled=slots.filter(x=>!x.data?.time).map(x=>`<li><time>A definir</time>${edit(x)}</li>`).join('');
  return `<section class="ed-hero">
    <header><div><span>${sim?'Horário do ensaio':'Horário local'} · ${fmtLong(day)}</span><h3>Linha do <mark>tempo</mark></h3></div>
      <a class="ev-link" href="#/events?tab=schedule">Programação ↗</a></header>
    ${dayTrack(rows,m,sim,day)}
    <div class="ed-snapshot"><div><span>Acontecendo agora</span>${currentRow?show(currentRow):('<strong>'+(next?'Intervalo':rows.length?'Roteiro encerrado':'Sem atividade')+'</strong>')}</div>
      ${currentRow?button('delay',sim?'Simular +5 min':'+5 min de atraso',currentRow.item.id):''}
      <div><span>A seguir</span>${later}</div></div></section>
    <section class="ev-panel"><header><div><span class="ed-caption">${rows.length} ${rows.length===1?"atividade com horário":"atividades com horário"}</span><h3>Roteiro do <mark>dia</mark></h3></div><a class="ev-link" href="${href('timers')}">Temporizadores ↗</a></header>
    ${timeline||unscheduled?`<ul class="ed-run">${timeline}${unscheduled}</ul>`:blank('Adicione atividades na aba Programação.')}
    ${rows.some(x=>x.estimated)?'<small>~ Duração estimada de 30 minutos.</small>':''}</section>`;
}
function contacts(c){
  const rows=c.contacts.map(x=>{
    const contact=String(x.data?.contact||'');
    const phone=contact.match(/\+?\d[\d ().-]{6,}\d/)?.[0].replace(/[^+\d]/g,'');
    return `<li><div>${c.edit(x)}<small>${esc([x.data?.service,contact].filter(Boolean).join(' · '))}</small></div>${phone?`<a class="btn sm" href="tel:${phone}">Ligar</a>`:''}</li>`;
  }).join('');
  return c.panel('Contatos rápidos',rows?`<ul class="ev-list">${rows}</ul>`:blank('Cadastre os contatos dos fornecedores.'),'<a class="ev-link" href="#/events?tab=vendors">Fornecedores ↗</a>');
}
function live(c){
  const {day,sim,ui,arrived,active,headcount,checkin,checkDay,open}=c;
  const m=sim?ui.minute:nowMinute();
  const slider=sim?`<label class="ed-slider">Simular horário <input type="range" aria-label="Horário do ensaio" data-bind="ed-time" min="0" max="1439" value="${m}"><output>${clock(m)}</output></label>${button('reset','Reiniciar ensaio')}`:'';
  return `<div class="ed-mode">${sim?'Ensaio · Os horários simulados não alteram a programação.':'Ao vivo · Horário do dispositivo'} <b data-ed-count></b>
    ${day===today()?button('mode',sim?'Voltar ao vivo':'Ensaiar'):''}${slider}</div>
    <div class="ed-columns"><div class="ed-stack" data-ed-live>${liveBody(c,m)}</div><div class="ed-stack">
    ${c.panel('<span class="ed-caption">Check-in do dia</span>Chegadas · '+headcount(arrived)+' de '+headcount(active),c.progress(headcount(arrived),headcount(active),'Convidados presentes')+
      `<div class="ed-mini">${arrived.slice(-3).map(x=>`<div>${esc(x.title)} ${checkin(x,checkDay)}</div>`).join('')}</div>`,`<a class="ev-link" href="${href('checkin')}">Check-in ↗</a>`)}
    ${contacts(c)}${c.panel('Pendências',c.tasksList(open),`<a class="ev-link" href="${href('lists')}">Listas ↗</a>`)}
    </div></div>`;
}
function initialMinute(rows){return Math.min(1439,Math.max(0,rows.find(x=>x.start>=0)?.start??(rows.length?0:540))+5)}
function refreshLive(){
  const root=document.querySelector('.ed-root [data-ed-live]');
  if(!root||!current) return;
  root.innerHTML=liveBody(current,current.sim?current.ui.minute:nowMinute());
}
BINDS['ed-time']=(el,type)=>{
  if(type!=='input')return;
  current.ui.minute=+el.value;
  el.nextElementSibling.textContent=clock(+el.value);
  refreshLive();
};
ACTIONS['ed-mode']=()=>{current.ui.sim=!current.sim;current.ui.mock=null;rerender()};
ACTIONS['ed-reset']=()=>{current.ui.mock=null;current.ui.minute=initialMinute(current.base);rerender()};
ACTIONS['ed-delay']=b=>{
  const c=current;
  const rows=delayedRows(c.rows,b.dataset.id);
  if(c.sim){c.ui.mock=rows;rerender();return}
  confirmButton(b,'Deslocar as próximas em 5 min?',async()=>{
    b.disabled=true;
    const saved=[];
    try{
      for(const [i,x] of rows.entries()){
        if(x===c.rows[i])continue;
        const item=byId(x.item.id);
        const endDay=addDays(c.day,Math.floor(x.end/1440));
        const start=addDays(c.day,Math.floor(x.start/1440));
        await patch(item,{data:{scheduleDate:start,nextDay:false,time:clock((x.start%1440+1440)%1440),endTime:x.estimated?'':clock(x.end),endDay:x.estimated?'':endDay}});
        saved.push(item);
      }
      toast('Roteiro atualizado em 5 minutos.');
    }catch(e){
      const undo=await Promise.allSettled(saved.map(x=>save(x)));
      fail(undo.some(x=>x.status==='rejected')?Error('Confira os horários. Parte da alteração não pôde ser desfeita.'):e);
    }finally{rerender()}
  });
};

function filters(c,options,placeholder){
  const f=c.ui[c.view]||={q:'',status:''};
  return `<div class="ed-filters"><input type="search" class="input" data-bind="ed-filter" name="q" value="${esc(f.q)}" aria-label="${placeholder}" placeholder="${placeholder}"><select class="input" aria-label="Filtrar por situação" name="status" data-bind="ed-filter">${options.map((s,i)=>`<option value="${i?s:''}" ${s===f.status?'selected':''}>${s}</option>`).join('')}</select></div>`;
}
function filterRows(){
  const box=document.querySelector('.ed-results');
  if(!box)return;
  const f=current.ui[current.view];
  let count=0;
  for(const el of box.querySelectorAll('[data-status]')){
    el.hidden=!!(f.status && !el.dataset.status.split('|').includes(f.status))||!fold(el.textContent).includes(fold(f.q));
    if(!el.hidden) count++;
  }
  box.querySelector('.ed-empty').hidden=count>0;
}
BINDS['ed-filter']=el=>{current.ui[current.view][el.name]=el.value;filterRows()};
function guests(c){
  const {active,arrived,headcount,checkDay,hasArrived,guestInfo}=c;
  const total=headcount(active),count=headcount(arrived);
  const expected=active.filter(x=>x.status==='Confirmado');
  const rows=active.slice().sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')).map(x=>{
    const here=hasArrived(x,checkDay);
    return `<button class="ed-guest" data-action="party-arrival" data-day="${esc(checkDay)}" data-id="${esc(x.id)}" aria-pressed="${here}" data-status="${here?'Chegaram':'A chegar'}|${x.status==='Confirmado'?'Confirmados':'Sem confirmação'}">
      <span><b>${esc(x.title)}</b><small>${[...guestInfo(x),x.status].filter(Boolean).map(esc).join(' · ')}</small></span>
      <strong>${here?'✓ Chegou':'Check-in'}</strong></button>`;
  }).join('');
  return c.panel('Chegadas · '+count+' de '+total,c.progress(count,total,'A chegar · '+(total-count))+
    `<p>${headcount(expected.filter(x=>hasArrived(x,checkDay)))} de ${headcount(expected)} pessoas confirmadas já chegaram. O check-in inclui os acompanhantes do convite.</p>`+
    filters(c,['Todos','A chegar','Chegaram','Confirmados','Sem confirmação'],'Buscar convidado ou acompanhante')+
    `<div class="ed-results ed-guests">${rows}${blank('Nenhum convidado encontrado.')}</div>`,'<a class="ev-link" href="#/events?tab=guests">Convidados ↗</a>');
}
function collection(c,key){
  const rows=c.data[key]||[];
  const done=rows.filter(x=>x.done).length;
  const items=rows.map(x=>`<li>
    <button class="ed-tick" data-action="ed-toggle" data-key="${key}" data-id="${esc(x.id)}" aria-pressed="${!!x.done}"><b aria-hidden="true">${x.done?'✓':''}</b><span>${esc(x.title)}</span></button>
    <button class="ed-icon" aria-label="Editar ${esc(x.title)}" data-action="ed-edit" data-id="${esc(x.id)}" data-key="${key}">${icon('edit')}</button>
  </li>`).join('');
  return `<section class="ed-checklist">
    <header><div><small>${done}/${rows.length}</small><h3>${lists[key]}</h3></div>
      <button class="ed-pill" data-action="ed-edit" data-key="${key}" data-id="">＋ Item</button></header>
    <progress aria-label="${lists[key]}" max="${rows.length||1}" value="${done}"></progress>
    ${items?`<ul class="ed-items">${items}</ul>`:blank(key==='kit'?'Inclua itens como carregadores, guarda-chuvas e lenços.':'Adicione as verificações deste dia.')}
  </section>`;
}
function issues(c){
  const rows=[...(c.data.issues||[])].sort((a,b)=>b.time.localeCompare(a.time));
  return c.panel('Registro de ocorrências',filters(c,['Todas','Abertas','Resolvidas'],'Buscar ocorrência ou solução')+
    `<div class="ed-results">${rows.map(x=>`<article class="ed-issue" data-status="${x.done?'Resolvidas':'Abertas'}"><time>${esc(x.time)}</time><div><b>${esc(x.title)}</b><small>${x.done?'Resolvida':'Em aberto'}</small><p>${esc(x.solution)}</p></div>${button('toggle',x.done?'Reabrir':'Resolver',x.id,'data-key="issues"')}${button('edit','Editar',x.id,'data-key="issues"')}</article>`).join('')}${blank(rows.length?'Nenhum resultado.':'Nenhuma ocorrência neste dia.')}</div>`,button('edit','+ Ocorrência','','data-key="issues"'));
}
ACTIONS['ed-toggle']=b=>{
  const {key,id}=b.dataset;
  return mutate(b,key,rows=>rows.map(x=>x.id===id?{...x,done:!x.done}:x));
};
ACTIONS['ed-edit']=b=>{
  const {key,id}=b.dataset;
  const c=current,x=c.data[key]?.find(r=>r.id===id)||{};
  const issue=key==='issues';
  const body=`<p>${esc(c.ev.title)} · ${fmtLong(c.day)}</p>
    <label class="field"><span>${issue?'O que aconteceu?':'Item'}</span><input class="input" name="title" maxlength="240" required value="${esc(x.title||'')}"></label>
    ${issue?`<label class="field"><span>Horário</span><input class="input" type="time" name="time" value="${esc(x.time||clock(nowMinute()))}" required></label>
    <label class="field"><span>Solução</span><textarea class="input" name="solution" rows="3">${esc(x.solution||'')}</textarea></label>`:''}
    <label><input type="checkbox" name="done" ${x.done?'checked':''}> ${issue?'Resolvida':'Concluído'}</label>`;
  openModal(modalShell(issue?'Ocorrência':lists[key],body,(id?button('delete','Excluir',id):'')+'<button class="btn solid" type="submit">Salvar</button>',{form:'ed-entry',attrs:`data-key="${key}" data-id="${esc(id)}" data-event="${esc(c.ev.id)}" data-day="${esc(c.day)}"`}));
};
FORMS['ed-entry']=async f=>{
  if(!f.reportValidity())return;
  const {key,id}=f.dataset;
  const data=new FormData(f);
  const entry={id:id||uid(),title:data.get('title').trim(),done:data.has('done')};
  if(!entry.title)return toast('Preencha o nome.');
  if(key==='issues')Object.assign(entry,{time:data.get('time'),solution:data.get('solution').trim()});
  if(await update(context(f),key,rows=>id?rows.map(x=>x.id===id?entry:x):[...rows,entry])){
    closeModal();rerender();
  }
};
ACTIONS['ed-delete']=b=>confirmButton(b,'Confirmar exclusão?',async()=>{
  const f=b.form;
  if(await update(context(f),f.dataset.key,rows=>rows.filter(x=>x.id!==b.dataset.id))){closeModal();rerender()}
});

export const timeLeft=(x,now=Date.now())=>Math.max(0,x.until==null?x.remaining:x.until-now);
function displayTime(ms){
  const seconds=Math.ceil(ms/1000);
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(two).join(':').replace(/^00:/,'');
}
function timers(c){
  const rows=c.data.timers||[];
  const cards=rows.map(x=>{
    const left=timeLeft(x);
    const id=esc(x.id);
    const elapsed=100*(1-left/x.duration);
    return `<article class="ed-timer" data-timer="${id}">
      <svg class="ed-ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44"/>
        <circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100-elapsed}" transform="rotate(-90 50 50)"/>
      </svg>
      <div class="ed-details">
        <small>${left?(x.until?'Em andamento':'Pausado'):'Tempo esgotado'}${x.half?' · Aviso na metade':''}</small>
        <h3>${esc(x.title)}</h3><output aria-live="off">${displayTime(left)}</output>
        <div class="ed-actions">
          <button class="ed-pill" data-action="ed-pause" data-id="${id}" ${left?'':'hidden'}>${icon(x.until?'pause':'play')}${x.until?'Pausar':'Retomar'}</button>
          <button class="ed-pill" data-action="ed-add1" data-id="${id}">+1 min</button>
          <button class="ed-pill" data-action="ed-add5" data-id="${id}">+5 min</button>
          <button class="ed-icon" data-action="ed-restart" data-id="${id}">↻ Reiniciar</button>
          <button class="ed-icon" data-action="ed-stop" data-id="${id}" aria-label="Remover ${esc(x.title)}">${icon('trash')}</button>
        </div>
      </div></article>`;
  }).join('');
  return `<div class="ed-presets">${presets.map(([label,min],i)=>`<button data-action="ed-preset" data-id="${i}"><strong>${label}</strong>${min} min</button>`).join('')}</div>`+
    (cards?`<div class="ed-timers">${cards}</div>`:blank('Escolha uma duração ou crie seu próprio temporizador.'))+
    c.panel('Novo temporizador',`<form class="ed-form" data-form="ed-start">
      <label>Nome<input name="title" class="input" placeholder="Ex. Brinde" maxlength="100" required></label>
      <label>Horas<input name="hours" type="number" class="input" min="0" max="99" value="0" required></label>
      <label>Minutos<input name="minutes" type="number" class="input" min="0" max="59" value="30" required></label>
      <label><input type="checkbox" name="half"> Avisar na metade</label><button class="btn solid">Iniciar</button></form>
      <small>Os avisos aparecem enquanto o HUB estiver aberto. Você pode usar vários temporizadores ao mesmo tempo.</small>`);
}
function start(el,title,min,half=false){
  if(!title||!Number.isInteger(min)||min<1||min>5999)return toast('Informe nome e duração de pelo menos 1 minuto.');
  const duration=min*60000;
  return mutate(el,'timers',rows=>[...rows,{id:uid(),title,duration,half,until:Date.now()+duration}]);
}
ACTIONS['ed-preset']=b=>start(b,...presets[b.dataset.id]);
FORMS['ed-start']=f=>{
  const data=new FormData(f);
  return start(f,data.get('title').trim(),Number(data.get('hours'))*60+Number(data.get('minutes')),data.has('half'));
};
export function changeTimer(x,action,now=Date.now()){
  if(action==='restart'){
    const duration=x.originalDuration??x.duration;
    return {...x,duration,until:now+duration,remaining:null,cycle:uid()};
  }
  if(action==='add1'||action==='add5'){
    const extra=action==='add1'?60000:300000;
    const left=timeLeft(x,now);
    const paused=x.until==null&&left>0;
    return {...x,originalDuration:x.originalDuration??x.duration,duration:x.duration+extra,
      until:paused?null:now+left+extra,remaining:paused?left+extra:null,cycle:left?x.cycle:uid()};
  }
  return x.until?{...x,remaining:timeLeft(x,now),until:null}:{...x,until:now+x.remaining,remaining:null};
}
for(const op of ['pause','restart','stop','add1','add5']){
  ACTIONS['ed-'+op]=b=>mutate(b,'timers',rows=>op==='stop'?rows.filter(x=>x.id!==b.dataset.id):rows.map(x=>x.id===b.dataset.id?changeTimer(x,op):x));
}
const notified=new Set();
let lastMinute;
function tick(){
  const root=document.querySelector('.ed-root');
  const now=Date.now();
  let running=false;
  for(const ev of S.items||[]){
    if(ev.kind!=='celebration'||ev.data?.archived)continue;
    for(const [date,ops] of Object.entries(ev.data?.dayOps||{})){
      for(const timer of ops.timers||[]){
        if(!timer.until)continue;
        const left=timeLeft(timer,now);
        const key=timer.id+':'+(timer.cycle||'');
        const alert=(type,text,due)=>{
          if(notified.has(key+type))return;
          notified.add(key+type);
          if(now-due<60000){buzz([150,100,150]);toast(ev.title+' · '+timer.title+' · '+text,{ms:9000})}
        };
        if(left)running=true;
        if(!left)alert('end','Tempo esgotado',timer.until);
        else if(timer.half&&left<=timer.duration/2)alert('half','Metade do tempo',timer.until-timer.duration/2);
        if(root?.dataset.event!==ev.id||root.dataset.day!==date)continue;
        for(const card of root.querySelectorAll('[data-timer]')){
          if(card.dataset.timer!==timer.id)continue;
          card.querySelector('output').textContent=displayTime(left);
          card.querySelector('.ed-ring circle:last-child').setAttribute('stroke-dashoffset',100*left/timer.duration);
          if(!left){
            card.querySelector('small').textContent='Tempo esgotado';
            card.querySelector('[data-action="ed-pause"]').hidden=true;
          }
        }
      }
    }
  }
  const count=root?.querySelector('[data-ed-count]');
  if(count){
    const left=Math.ceil((new Date(current.day+'T'+(current.ev.data?.time||'00:00')).getTime()-now)/60000);
    count.textContent=left>0?'Faltam '+Math.floor(left/1440)+' d '+Math.floor(left%1440/60)+' h '+(left%60)+' min':'';
    if(!current.sim && lastMinute!==nowMinute())refreshLive();
    lastMinute=nowMinute();
  }
  if(!running&&!count){clearInterval(interval);interval=null}
}
hooks.after.push(()=>{
  if(document.querySelector('.ed-results'))filterRows();
  if(!interval)interval=setInterval(tick,1000);
  tick();
});
export function eventDay(c){
  const {day,ev}=c;
  const view=Object.hasOwn(sections,c.view)?c.view:'live';
  const key=ev.id+'|'+day;
  const base=dayTimeline(c.rows,day);
  if(S.ui.eventDay?.key!==key)S.ui.eventDay={key,minute:initialMinute(base)};
  const ui=S.ui.eventDay;
  const sim=day!==today()||!!ui.sim;
  const rows=sim&&ui.mock?ui.mock:base;
  current={...c,base,rows,view,sim,ui,data:storage(ev,day)};
  const pages={live,checkin:guests,lists:ctx=>ctx.grid(collection(ctx,'tasks'),collection(ctx,'kit'))+ctx.panel('Pendências do evento',ctx.tasksList(ctx.open)),issues,timers};
  const symbols={live:'clock',checkin:'users',lists:'list',issues:'flag',timers:'timer'};
  return `<div class="ed-root" data-event="${esc(ev.id)}" data-day="${esc(day)}">
    <div class="ed-top"><nav aria-label="Dia do evento">${Object.entries(sections).map(([k,label])=>`<a href="${href(k)}" ${view===k?'aria-current="page"':''}>${icon(symbols[k])}${label}</a>`).join('')}</nav>
    <small>${view==='live'&&sim?'Modo ensaio':sections[view]} · ${fmtShort(day)}</small></div>
    ${pages[view](current)}</div>`;
}
