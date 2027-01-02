import { ACTIONS, BINDS, hooks, esc, icon, rerender, toast, fail, today, weekStart, DAYS_LONG, addDays, addMonths, daysBetween, parseDay, fmtShort, MONTHS, openModal, modalShell, closeModal } from '../core.js';
import { items, byId, patch, normalizeHexColor, blockColor, openEditor, DEFS } from '../kinds.js';
import { projectTasks, isDone, taskDay } from '../hub.js';
import { analyze, shifts } from './gantt-plan.js?v=hours1';

const careerUI = { scale:'day', group:'project', filter:'', compare:false, anchor:'' };
const planningUI = {scale:'day',type:'all',anchor:''};
let ui=careerUI;
const palette = ['#D06A86','#7A5FD0','#C79A1E','#4F9468','#3B7EA1'];
const toneFor = (r, all) => r.color || palette[all.indexOf(r.project)%palette.length];
const projects = () => items('project').filter(p => !ui.filter || p.id === ui.filter);
const dateLabel = d => fmtShort(d)+' '+d.slice(0,4);
const minutes = time => Number(time.slice(0,2))*60+Number(time.slice(3));
const clock = n => [Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
const dayMinutes = 1440;
function bounds(row,day) {
  return [daysBetween(day,row.start)*dayMinutes+minutes(row.from||'00:00'),
    daysBetween(day,row.end)*dayMinutes+minutes(row.to==='00:00' && row.item ? '24:00' : row.to||'24:00')];
}
function unpack(day,a,b){
  const first=Math.floor(a/dayMinutes),last=Math.ceil(b/dayMinutes)-1;
  return {day:addDays(day,last),data:{start:addDays(day,first),
    ganttFrom:clock(a-first*dayMinutes),ganttTo:b-last*dayMinutes===dayMinutes?null:clock(b-last*dayMinutes)}};
}
function rowsFor(p) {
  return projectTasks(p).filter(t => !t.data?.hideTimeline).map(t => {
    const d = t.data || {}, end = t.day || d.start;
    const start = d.start && d.start <= end ? d.start : end;
    return { from:d.ganttFrom, to:d.ganttTo, project:p, id:t.id, title:t.title, start, end, duration:start ? daysBetween(start,end)+1 : 0,
      phase:d.phase || 'Sem fase', owner:d.owner || '', done:isDone(t), requires:Array.isArray(d.requires)?d.requires:[],
      color:d.timelineColorEnabled && normalizeHexColor(d.timelineColor), base:p.data?.ganttBaseline?.tasks?.[t.id] };
  });
}
function period() {
  const day = ui.anchor || ui.eventDay || today(), month = day.slice(0,8)+'01';
  if(ui.scale==='hour'){
    const axis=Array.from({length:24},(_,h)=>`<span style="left:${h*100/24}%;width:${100/24}%">${String(h).padStart(2,'0')}h</span>`).join('');
    if(ui===planningUI){
      const week=weekStart(day);
      const start=week;
      const finish=addDays(week,7);
      const span=daysBetween(start,finish);
      return {hour:true,weekDays:Array.from({length:span},(_,i)=>addDays(start,i)),
        start,finish,span,axis};
    }
    return {hour:true,start:day,finish:addDays(day,1),span:1,pos:d=>daysBetween(day,d)*100,axis};
  }
  const week = addDays(day,-((parseDay(day).getDay()+6)%7));
  const monthly = ui.scale==='month', daily = ui.scale==='day';
  const start = monthly ? addMonths(month,-1) : daily ? addDays(day,-6) : addDays(week,-2*7);
  const ticks = Array.from({length:monthly?4:daily?31:6},(_,i)=> monthly ? addMonths(start,i) : addDays(start,i*(daily?1:7)));
  const finish = monthly ? addMonths(start,4) : addDays(start,daily?31:42);
  const span = daysBetween(start,finish);
  const pos = d => daysBetween(start,d)*100/span;
  const monthLabels = daily ? (() => {
    let labels = '';
    for(let month=start.slice(0,8)+'01';month<finish;month=addMonths(month,1)){
      const monthEnd=addMonths(month,1);
      const from=month<start?start:month, to=monthEnd<finish?monthEnd:finish;
      labels+=`<span class="gt-month-label" style="left:${pos(from)}%;width:${pos(to)-pos(from)}%">${MONTHS[Number(month.slice(5,7))-1]} ${month.slice(0,4)}</span>`;
    }
    return labels;
  })() : '';
  const axis = ticks.map((d,i)=>{
    const text = monthly ? MONTHS[Number(d.slice(5,7))-1]+' '+d.slice(0,4) : daily ? d.slice(-2) : fmtShort(d)+' – '+fmtShort(addDays(d,6));
    return `<span${daily?' class="gt-day-label"':''} style="left:${pos(d)}%;width:${pos(ticks[i+1]||finish)-pos(d)}%">${text}</span>`;
  }).join('');
  return {start,finish,span,pos,axis:monthLabels+axis};
}
const button = (key,v,label,active=false) => `<button data-action="gt-control" data-key="${key}" data-v="${v}" aria-pressed="${active}">${label}</button>`;
const segment = (key,opts) => `<div class="gt-seg">${opts.map(([v,text])=>button(key,v,text,ui[key]===v)).join('')}</div>`;
ACTIONS['gt-control'] = b => {
  const {key,v} = b.dataset;
  if(key==='weekday') return scrollToDay(b.closest('.gt').querySelector('.gt-scroll'),v);
  if(key==='nav' && ui===planningUI && ui.scale==='hour'){
    const anchor=ui.anchor>today()?ui.anchor:today();
    const next=addDays(weekStart(anchor),7*Number(v));
    ui.anchor=Number(v) && next>today()?next:'';
    ui.jumpToday=!Number(v);
    return rerender();
  }
  if(ui.eventDay && ['event-day','nav','jump'].includes(key)) ui.allDays=false;
  if (key==='event-day') ui.anchor=ui.eventDay;
  else if (key==='nav') ui.anchor = !Number(v) ? (ui.eventDay?today():'') : ui.scale==='month' ? addMonths(ui.anchor||ui.eventDay||today(),3*Number(v)) : addDays(ui.anchor||ui.eventDay||today(),Number(v)*(ui.scale==='hour'?1:ui.scale==='day'?7:28));
  else if (key==='half') ui.half=!ui.half;
  else if (key==='compare') ui.compare=!ui.compare;
  else if (key==='jump') ui.anchor=v;
  else if (key==='scale'||key==='group'||key==='type') ui[key]=v;
  rerender();
};
BINDS['gt-project'] = (el,type) => {
  if(type!=='change') return;
  ui.filter=el.value;
  const dates=projects().flatMap(rowsFor).map(r=>r.start).filter(Boolean).sort();
  ui.anchor=dates.length && (dates.at(-1)<today() || dates[0]>today()) ? dates[0] : '';
  rerender();
};
ACTIONS['gt-print']=()=>window.print();
ACTIONS['gt-add']=()=>{
  const list=projects();
  if(list.length===1) return ACTIONS['pj-record']({dataset:{kind:'task',id:list[0].id}});
  openModal(modalShell('Escolha o projeto',list.map(p=>`<p><button class="btn ghost" data-action="pj-record" data-id="${esc(p.id)}" data-kind="task">${esc(p.title)}</button></p>`).join('')));
};
ACTIONS['gt-save']=()=>{
  openModal(modalShell('Salvar linha de base',`<p>Guardar as datas atuais de ${projects().length} projeto(s) para comparar depois? Isso substitui a linha de base anterior dos projetos selecionados.</p><button class="btn solid" data-action="gt-confirm">Salvar linha de base</button>`));
};
ACTIONS['gt-confirm']=async b=>{
  b.disabled=true;
  try {
    for(const p of projects()){
      const tasks=Object.fromEntries(rowsFor(p).filter(r=>r.start).map(r=>[r.id,{start:r.start,end:r.end,from:r.from,to:r.to}]));
      await patch(p,{data:{ganttBaseline:{day:today(),tasks}}});
    }
    ui.compare=true;
    closeModal(); rerender(); toast('Linha de base salva.');
  } catch(e){b.disabled=false;fail(e);}
};

const scaleTabs=()=>segment('scale',[['hour','Horas'],['day','Dias'],['week','Semanas'],['month','Meses']]);
const dateControls=({hour,start,finish,weekDays})=>`<div>${weekDays && start===today()?'<button disabled aria-label="Semana anterior">‹</button>':button('nav','-1','‹')}${button('nav','0','Hoje')}${button('nav','1','›')}${ui.eventDay?button('event-day','',ui.last>ui.eventDay?'Início do evento':'Dia do evento'):''} <b>${hour&&(!weekDays||weekDays.length===1)?dateLabel(start):fmtShort(start)+' – '+dateLabel(addDays(finish,-1))}</b></div>`;
function timelineLine({pos,hour,start,finish,span,weekDays}){
  const instant=new Date();
  const now=weekDays ? -1 : pos(today())+(hour?(instant.getHours()*60+instant.getMinutes())/14.4:50/span);
  const todayLine=now>=0&&now<100?`<i class="gt-today" style="left:${now}%"></i>`:'';
  let weekends='';
  for(let day=start;!weekDays && day<finish;day=addDays(day,1)){
    if([0,6].includes(parseDay(day).getDay())){
      const from=hour?0:pos(day),to=hour?100:Math.min(100,pos(addDays(day,1)));
      weekends+=`<i class="gt-weekend" style="left:${from}%;width:${to-from}%"></i>`;
    }
  }
  const line=(label,content,cls='')=>`<div class="gt-row ${cls}"><div class="gt-name">${label}</div><div class="gt-track">${weekends}${content}${todayLine}</div></div>`;
  return line;
}

const widthKey='hub.plan.gantt.labelWidth';
const agendaHeading=`Agenda<div class="agenda-resize" role="separator" tabindex="0" aria-label="Largura da coluna Agenda" aria-orientation="vertical" title="Arraste para ajustar a largura ou clique duas vezes para restaurar"></div>`;

export function setupAgendaWidth(grid,key=widthKey){
  const handle=grid.querySelector('.agenda-resize');
  const container=grid.parentElement;
  let preferred=300;
  try { preferred=Number(localStorage.getItem(key)) || preferred; } catch {}
  function apply(value,save=false){
    const max=Math.max(150,Math.min(780,Math.floor(container.clientWidth*.68)));
    const width=Math.min(max,Math.max(150,Math.round(value)));
    grid.style.setProperty('--label',width+'px');
    handle.setAttribute('aria-valuemin',150);
    handle.setAttribute('aria-valuemax',max);
    handle.setAttribute('aria-valuenow',width);
    handle.setAttribute('aria-valuetext',width+' pixels');
    if(save){
      preferred=width;
      try { localStorage.setItem(key,String(width)); } catch {}
    }
    return width;
  }
  apply(preferred);
  if(typeof ResizeObserver!=='undefined'){
    const observer=new ResizeObserver(()=>{
      if(!grid.isConnected){observer.disconnect();return;}
      if(!handle.hasAttribute('data-dragging')) apply(preferred);
    });
    observer.observe(container);
  }
  handle.ondblclick=()=>apply(300,true);
  handle.onkeydown=e=>{
    const width=Number(handle.getAttribute('aria-valuenow'));
    const target={ArrowLeft:width-10,ArrowRight:width+10,Home:150,End:780,Enter:300}[e.key];
    if(typeof target==='number'){e.preventDefault();apply(target,true);}
  };
  handle.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    const initial=Number(handle.getAttribute('aria-valuenow'));
    handle.setPointerCapture(e.pointerId);
    handle.setAttribute('data-dragging','');
    const finish=()=>{
      handle.removeAttribute('data-dragging');
      handle.onpointermove=handle.onpointerup=handle.onlostpointercapture=handle.onpointercancel=null;
    };
    handle.onpointermove=move=>apply(initial+move.clientX-e.clientX);
    handle.onpointerup=up=>{finish();apply(initial+up.clientX-e.clientX,true);};
    handle.onlostpointercapture=handle.onpointercancel=()=>{finish();apply(preferred);};
  };
}

function agendaTone(item){
  return normalizeHexColor(item.data?.agendaColor) || blockColor(item) || (item.kind==='task'?'#BD5281':'#397E9B');
}

function agendaTextTone(item){
  return normalizeHexColor(item.data?.agendaTextColor) || '#171321';
}

ACTIONS['agenda-entry'] = b => {
  const {id,kind} = b.dataset;
  const entry = id ? byId(id) : {kind, day:planningUI.anchor || today()};
  if (!entry) return;
  const fields = DEFS[entry.kind].fields.filter(f=>f.k!=='parent_id' && f.k!=='d.project');
  fields.splice(1,0,{k:'d.agendaColor',type:'color',label:'Cor no Gantt',default:agendaTone(entry)});
  fields.splice(2,0,{k:'d.agendaTextColor',type:'color',label:'Cor do texto no Gantt',default:agendaTextTone(entry)});
  openEditor(entry.kind,entry,{fields});
};

function agendaExpiry(end,from,to) {
  if(!end) return 0;
  const date=parseDay(end);
  // The grid already treats midnight as the end of the previous visible day.
  const cutoff=to ? (to==='00:00'?1440:minutes(to)) : from ? minutes(from)+1 : 1440;
  return date.setHours(0,cutoff,0,0);
}

function agendaRows(range) {
  const now=Date.now();
  const blocks = items('block');
  const linked = new Set(blocks.map(b=>JSON.stringify([b.day,b.title])));
  const entries = [
    ...items('task'),
    ...blocks,
    ...items('event'),
    ...items('celebration').filter(item=>!['Concluído','Cancelado'].includes(item.status)),
    ...items('meeting').filter(m=>!linked.has(JSON.stringify([m.day,m.title])))
  ];
  return entries.filter(item=>!isDone(item)).map(item=>{
    const task=item.kind==='task', block=item.kind==='block', data=item.data||{};
    const startDate=task && /^\d{4}-\d{2}-\d{2}$/.test(data.start) ? data.start : null;
    const day=task ? taskDay(item) || startDate : item.day;
    const from=task ? data.ganttFrom : block ? data.start : data.time;
    const event=item.kind==='event' || item.kind==='celebration';
    let to=task ? data.ganttTo : block ? data.end : data.endTime;
    // Use the same one-hour default as the calendar export without changing the record.
    if(item.kind==='celebration' && data.endDay>day && !to) to='24:00';
    if(event && from && !to && !(data.endDay>day)) to=clock((minutes(from)+60)%1440);
    const start=startDate && startDate<day && day===item.day ? startDate : day;
    let end=day;
    if(!task && day){
      if(data.endDay>day) end=data.endDay;
      else if(from && to && to<from) end=addDays(day,1);
      if(to==='00:00' && end>day) end=addDays(end,-1);
    }
    return {item,task,event,start,end,from,to,expires:task||range.weekDays?Infinity:agendaExpiry(end,from,to),
      tone:agendaTone(item)};
  }).filter(r=>r.expires>now && (ui.type==='all'||ui.type===(r.task?'task':'appointment')) &&
    (r.start ? r.start<range.finish && r.end>=range.start : r.task))
    .sort((a,b)=>(a.start||'z').localeCompare(b.start||'z') || (a.from||'').localeCompare(b.from||''));
}

// Dates in the grid are inclusive. A timed appointment stores its actual end date.
export function agendaChange(row,edge,delta,hour){
  const {item,task,start,end,from,to}=row;
  const block=item.kind==='block';
  let first=start,last=end,begin=from,finish=to;
  if(hour){
    const [a,b]=bounds(row,start);
    const point=from && !to && !task && start===end;
    let x=a,y=point?a:b;
    if(edge==='start') x=Math.min(a+delta,y-Math.min(15,b-a));
    else if(edge==='end') y=Math.max(x+Math.min(15,b-a),y+delta);
    else { x+=delta; y+=delta; }
    if(point && edge) { x=Math.min(a,a+delta); y=Math.max(a,a+delta); }
    first=addDays(start,Math.floor(x/1440));
    last=addDays(start,point&&!edge?Math.floor(x/1440):Math.ceil(y/1440)-1);
    const time=n=>clock((n%1440+1440)%1440);
    begin=time(x);
    finish=point&&!edge?null:time(y);
  }else{
    if(edge!=='end') first=addDays(start,delta);
    if(edge!=='start') last=addDays(end,delta);
    if(first>last){
      if(edge==='start') first=last;
      else last=first;
    }
    if(first===last && begin && finish && finish!=='00:00' && begin>=finish) return null;
  }
  if(task){
    const data={start:first};
    if(hour) Object.assign(data,{ganttFrom:begin,ganttTo:finish==='00:00'?null:finish});
    if(last<today()) data.fixedDate=true;
    return {day:last,data};
  }
  const endDay=finish==='00:00'?addDays(last,1):last;
  const data={endDay:endDay===first?null:endDay};
  if(hour) Object.assign(data,block?{start:begin,end:finish}:{time:begin,endTime:finish});
  return {day:first,data};
}

export function schedulePatch(row,change,edge){
  const {day,data}=change;
  const result={scheduleDate:day===row.eventDay?null:day,nextDay:false,endDay:data.endDay};
  if(row.estimated && !edge) {
    result.endDay=null;
    if(data.time) result.time=data.time;
  } else {
    result.time=data.time||row.from;
    result.endTime=data.endTime||row.to;
  }
  return {data:result};
}
export function attachAgendaDrag(grid,range,rows){
  const state=ui;
  grid.addEventListener('pointerdown',event=>{
    const bar=event.target.closest('.gt-bar');
    if(!bar || saving || !event.isPrimary || event.button!==0) return;
    const row=rows.find(r=>r.item.id===bar.dataset.id);
    if(!row) return;
    const edge=event.target.dataset.edge;
    const track=bar.parentElement;
    const day=range.weekDays ? bar.closest('[data-agenda-day]').dataset.agendaDay : range.start;
    const unit=track.getBoundingClientRect().width/(range.hour?96:range.span);
    const oldStyle=bar.style.cssText;
    const tip=document.createElement('output');
    tip.className='gt-tip';
    let moved=false,change=null;
    bar.setPointerCapture(event.pointerId);
    function preview(e){
      const dx=e.clientX-event.clientX;
      if(!moved && Math.abs(dx)<4) return;
      if(!moved){ moved=true; document.body.append(tip); }
      const delta=Math.round(dx/unit)*(range.hour?15:1);
      change=delta?agendaChange(row,edge,delta,range.hour):null;
      bar.style.cssText=oldStyle;
      if(change){
        const data=change.data;
        const first=row.task?data.start:change.day;
        const last=row.task?change.day:data.endDay||first;
        const from=range.hour?(row.task?data.ganttFrom:data.start||data.time):row.from;
        const to=range.hour?(row.task?data.ganttTo:data.end||data.endTime):row.to;
        const [a,b]=range.hour?bounds({start:first,end:to==='00:00'?addDays(last,-1):last,from,to:to==='00:00'?null:to},day):
          [daysBetween(range.start,first)*1440,(daysBetween(range.start,last)+1)*1440];
        const length=range.hour?1440:range.span*1440;
        const left=Math.max(0,Math.min(100,a*100/length));
        bar.style.left=left+'%';
        bar.style.width=range.hour && from && !to && !row.task?'8px':Math.max(0,Math.min(100,b*100/length)-left)+'%';
        tip.textContent=[fmtShort(first),from,first!==last?'– '+fmtShort(last):'–',to].filter(Boolean).join(' ').replace(/ –$/,'');
      }else tip.textContent=delta?'Ajuste os horários antes de reduzir para um dia.':'Sem alteração';
      tip.style.left=Math.max(4,Math.min(window.innerWidth-230,e.clientX-80))+'px';
      tip.style.top=Math.max(0,e.clientY-48)+'px';
    }
    function cleanup(){
      tip.remove();
      bar.style.cssText=oldStyle;
      bar.onpointermove=bar.onpointerup=bar.onpointercancel=bar.onlostpointercapture=null;
    }
    bar.onpointermove=preview;
    bar.onpointercancel=bar.onlostpointercapture=cleanup;
    bar.onpointerup=async e=>{
      preview(e);
      cleanup();
      if(!moved) return;
      const suppress=click=>{click.preventDefault();click.stopPropagation();};
      bar.addEventListener('click',suppress,{once:true,capture:true});
      setTimeout(()=>bar.removeEventListener('click',suppress,true),0);
      if(!change || saving) return;
      saving=true;
      try{
        await patch(byId(row.item.id),row.eventDay?schedulePatch(row,change,edge):change);
        const focus=row.task && edge==='start'?change.data.start:change.day;
        if(focus<range.start || focus>=range.finish) (row.eventDay?state:planningUI).anchor=focus;
        toast(row.eventDay?'Programação atualizada.':'Agenda atualizada.');
      }catch(error){fail(error);}
      finally{saving=false;rerender();}
    };
  });
}

let eventUI;
function dependencyArrow(a,b,tone,rowHeight){
    const bend=a.right<b.x?(a.right+b.x)/2:a.right+0.55;
    const mid=a.y+Math.sign(b.y-a.y)*(rowHeight/2-2);
    const path=a.right<b.x?`H${bend} V${b.y}`:`H${bend} V${mid} H${b.x-0.65} V${b.y}`;
    return `<path d="M${a.right} ${a.y} ${path} H${b.x}" vector-effect="non-scaling-stroke" style="stroke:${tone}"/><polygon points="${b.x},${b.y} ${b.x-0.9},${b.y-5} ${b.x-0.9},${b.y+5}" fill="${tone}" stroke="none"/>`;
}

ACTIONS['schedule-deps']=button=>{
  const item=byId(button.dataset.id);
  if(!item) return;
  openEditor(item.kind,item);
  const field=document.querySelector('#modal .task-dependencies-field');
  field?.scrollIntoView({block:'center'});
  field?.querySelector('input')?.focus({preventScroll:true});
};

export function scheduleCalendar(event) {
  const end=event.data?.endDay>event.day?event.data.endDay:event.day;
  if(eventUI?.id!==event.id || eventUI.eventDay!==event.day || eventUI.last!==end) {
    const anchor=today()>=event.day && today()<=end?today():event.day;
    eventUI={id:event.id,eventDay:event.day,last:end,scale:'hour',type:'all',anchor,allDays:true};
  }
  return eventUI;
}

export function eventTimeline(event,entries) {
  ui=scheduleCalendar(event);
  const range=period();
  if(range.hour && ui.half) range.axis=Array.from({length:48},(_,i)=>`<span style="left:${i*100/48}%;width:${100/48}%">${clock(i*30)}</span>`).join('');
  const rows=entries.filter(r=>(ui.type==='all'||ui.type===r.item.kind) &&
    r.start<range.finish && r.end>=range.start);
  const previous=document.querySelector?.('.gt-events .gt-scroll');
  const scroll=previous && current?.ui===ui && current.range.start===range.start && current.range.span===range.span && current.half===ui.half
    ? {left:previous.scrollLeft,top:previous.scrollTop}:null;
  current={ui,range,scroll,rows,half:ui.half};
  return agendaPage(range,timelineLine(range),event);
}

function scrollToDay(scroller,day){
  const section=scroller.querySelector(`[data-agenda-day="${day}"]`);
  if(section) scroller.scrollTop=section.getBoundingClientRect().top-scroller.querySelector('.gt-body').getBoundingClientRect().top;
}

function weeklyAgenda(days,rows,renderRow){
  const groups=days.map(day=>{
    const entries=rows.filter(r=>r.start && r.start<=day && day<=r.end);
    const line=timelineLine({hour:true,start:day,finish:addDays(day,1),span:1,pos:d=>daysBetween(day,d)*100});
    const heading=DAYS_LONG[parseDay(day).getDay()]+' · '+fmtShort(day);
    const content=entries.map((r,i)=>renderRow(r,i,day,line)).join('');
    return `<section data-agenda-day="${day}" aria-label="${heading}">
      <h3 class="gt-date-head${day===today()?' is-today':''}"><span>${heading}${day===today()?' · Hoje':''}</span></h3>
      ${content || '<div class="gt-date-empty">Nenhum item neste dia</div>'}
    </section>`;
  });
  const undated=rows.filter(r=>!r.start);
  if(undated.length) groups.push('<h3 class="gt-date-head"><span>Sem data</span></h3>'+undated.map((r,i)=>renderRow(r,i)).join(''));
  return groups.join('');
}

function agendaPage(range,line,event=null) {
  const {start,finish,hour,pos,axis,span}=range;
  const rows=event?current.rows:agendaRows(range);
  current.rows=rows;
  const positions=new Map();
  const renderRow=(r,index,day=start,draw=line)=>{
    const type=event?(r.item.kind==='partyEntertainment'?'Atração':'Atividade'):r.task?'Tarefa':r.event?'Evento':'Compromisso';
    const allDay=hour && (r.task || r.event) && r.start && (!r.from || r.from==='00:00') && (!r.to || r.to==='00:00' || r.to==='24:00');
    const segmentTimes=range.weekDays && r.start!==r.end
      ? [day>r.start?'00:00':r.from||'00:00',day<r.end?'24:00':r.to||'24:00'] : [r.from,r.to];
    const time=event?r.label:allDay?'Dia inteiro':segmentTimes.filter(Boolean).join(' – ');
    const title=esc([type,r.item.title,r.start && dateLabel(range.weekDays?day:r.start),time].filter(Boolean).join(' · '));
    const edit=`data-action="${event?'edit':'agenda-entry'}"${r.estimated?' data-estimated="true"':''} data-id="${esc(r.item.id)}" title="${title}"`;
    const deps=r.deps||[];
    const conflict=deps.some(d=>d.conflict);
    const hint=esc((conflict?'Conflito de horário · ':'')+(deps.length?'Depende de '+deps.map(d=>d.title).join(', '):'Definir dependências de '+r.item.title));
    const link=event?`<button class="gt-link" data-action="schedule-deps" data-id="${esc(r.item.id)}" title="${hint}" aria-label="${hint}" data-state="${conflict?'conflict':deps.length?'linked':'empty'}">${conflict?'⚠':icon('link')}${deps.length||''}</button>`:'';
    const name=`<button class="gt-edit" ${edit}><span class="agenda-kind" style="--label-tone:${r.tone};--label-text-tone:${agendaTextTone(r.item)}">${type}${time?' · '+esc(time):''}</span>${esc(r.item.title)}</button>${link}`;
    if(!r.start) return line(name,`<button ${edit}>Definir data</button>`);
    const point=hour && r.from && !r.to && !r.task && r.start===r.end;
    const left=allDay?0:Math.max(0,hour?bounds(r,day)[0]/14.4:pos(r.start));
    const right=allDay?100:Math.min(100,hour?bounds(r,day)[1]/14.4:pos(r.end)+100/span);
    if(event) positions.set(r.item.id,{x:left,right,y:index*48+24});
    const width=point?'8px':Math.max(0,right-left)+'%';
    const handles=(range.weekDays && day>r.start?'':'<i data-edge="start"></i>')+
      (range.weekDays && day<r.end?'':'<i data-edge="end"></i>');
    return draw(name,`<button class="gt-bar" ${edit} aria-label="${title}" style="left:${left}%;width:${width};--tone:${r.tone};--bar-text-tone:${agendaTextTone(r.item)}">${handles}<span>${hour?esc(time||'Dia inteiro'):''}</span></button>`);
  };
  const body=range.weekDays?weeklyAgenda(range.weekDays,rows,renderRow):rows.map((r,i)=>renderRow(r,i)).join('');
  let paths='';
  if(event) for(const row of rows) for(const parent of row.deps||[]){
    const a=positions.get(parent.id),b=positions.get(row.item.id);
    if(a && b) paths+=dependencyArrow(a,b,parent.conflict?'#b73545':'#7955ae',48);
  }
  const arrows=paths?`<svg class="gt-lines" viewBox="0 0 100 ${rows.length*48}" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>`:'';
  const filters=event?[['all','Todos'],['partySlot','Atividades'],['partyEntertainment','Atrações']]:[['all','Todos'],['task','Tarefas'],['appointment','Compromissos']];
  const addEvent=(kind,label)=>{
    const day=hour?start:ui.anchor||event.day;
    const preset=day===event.day?'':` data-preset="${esc(JSON.stringify({data:{scheduleDate:day}}))}"`;
    return `<button class="gt-add" data-action="add" data-kind="${kind}" data-parent="${esc(event.id)}"${preset}>+ ${label}</button>`;
  };
  return `<section class="gt gt-agenda${event&&hour&&ui.half?' gt-half':''}${event?' gt-events':''}${hour?' gt-hour':''}${ui.scale==='day'?' gt-day':''}">
    <div class="gt-tools">${scaleTabs()}
      ${segment('type',filters)}
      <div class="gt-agenda-add">${event?addEvent('partySlot','Atividade')+addEvent('partyEntertainment','Atração'):`<button class="gt-add" data-action="agenda-entry" data-kind="task">+ Tarefa</button>
      <button class="gt-add" data-action="agenda-entry" data-kind="block">+ Compromisso</button>`}</div>
    </div>
    <div class="gt-actions">${dateControls(range)}${event&&hour?button('half','','30 min',!!ui.half):''}<button data-action="gt-print">Imprimir</button></div>
    ${range.weekDays?`<div class="gt-week-jump" role="group" aria-label="Ir para o dia">${range.weekDays.map(day=>
      `<button data-action="gt-control" data-key="weekday" data-v="${day}" aria-label="${DAYS_LONG[parseDay(day).getDay()]}, ${dateLabel(day)}"${day===today()?' aria-current="date"':''}>${DAYS_LONG[parseDay(day).getDay()].slice(0,3)} <b>${day.slice(-2)}</b></button>`).join('')}</div>`:''}
    ${event ? '' : '<div class="gt-frame">'}
    <div class="gt-scroll" tabindex="0" aria-label="${event?'Programação do evento':'Tarefas e compromissos'}"><div class="gt-grid" style="--ticks:${hour?(event&&ui.half?48:24):ui.scale==='day'?31:ui.scale==='month'?4:6};--gt-row-height:48px">
      ${line(agendaHeading,axis,'gt-axis')}<div class="gt-body">${body}${arrows}</div>
      ${rows.length||range.weekDays?'':'<p class="gt-empty">Nenhum item neste período.</p>'}
    </div></div>
    ${event ? '' : '</div>'}
    <footer>${event?'<span>Clique no elo para editar dependências.</span>':''}${event&&rows.some(r=>r.deps?.some(d=>d.conflict))?'<span style="color:#b73545">⚠ A atividade começa antes do fim de uma dependência.</span>':''}<span>Arraste pelo centro para mover ou pelas pontas para alterar a duração.</span>${event&&rows.some(r=>r.estimated)?'<span>~ indica duração estimada de 30 min.</span>':''}</footer>
  </section>`;
}

let current, saving=false;
export function ganttPage(view) {
  ui=view==='plan'?planningUI:careerUI;
  const range=period(), line=timelineLine(range);
  const prev=document.querySelector('.gt-scroll');
  const scroll=prev && current?.ui===ui && current.range.hour===range.hour && current.range.start===range.start && current.range.span===range.span
    ? {left:prev.scrollLeft,top:prev.scrollTop} : null;
  current={ui,range,scroll};
  if(ui===planningUI) return agendaPage(range,line);
  const all=items('project'), rowHeight=34;
  if(!all.some(p=>p.id===ui.filter)) ui.filter='';
  const list=projects(), rows=list.flatMap(rowsFor);
  const plan=analyze(rows);
  current.plan=plan;
  const groups=new Map();
  if(ui.group==='project') list.forEach(p=>groups.set(p,[]));
  for(const r of rows){
    const key=ui.group==='none'?'':r[ui.group]||'Sem responsável';
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(r);
  }
  const {start,finish,pos,axis,hour}=range;
  const visible=r=>r.start && r.start<finish && r.end>=start;
  const left=r=>Math.max(0,hour?bounds(r,start)[0]/14.4:pos(r.start));
  const right=r=>Math.min(100,hour?bounds(r,start)[1]/14.4:pos(r.end)+100/range.span);
  const rect=r=>`left:${left(r)}%;width:${right(r)-left(r)}%`;
  const hours=r=>!r.from&&!r.to?'Dia inteiro':`${r.start<start?'00:00':r.from||'00:00'} – ${r.end>start?'24:00':r.to||'24:00'}`;
  const positions=new Map();
  let count=0, body='';
  for(const [key,group] of groups){
    const p=ui.group==='project'?key:null;
    if(key){
      const title=p?p.title:key;
      const name=p?`<a href="#/career?tab=projects&project=${encodeURIComponent(p.id)}&projectTab=tasks">${esc(title)}</a>`:esc(title);
      const mark=p?.day && visible({start:p.day,end:p.day})?`<span class="gt-milestone" style="left:${hour?99:pos(p.day)+50/range.span}%" title="Entrega · ${dateLabel(p.day)}">◆</span>`:'';
      body+=line(`<b title="${esc(title)}">${name}</b><small>${group.length}</small>`,mark,'gt-group');
      count++;
    }
    for(const r of group.sort((a,b)=>(a.start||'z').localeCompare(b.start||'z'))){
      const tone=toneFor(r,all);
      const critical=plan.critical.has(r.id)&&!r.done;
      const label=esc(r.title), id=esc(r.id), project=esc(r.project.id);
      const info=esc([r.project.title,r.phase,r.owner,r.start?dateLabel(r.start)+' '+(r.from||'')+' – '+dateLabel(r.end)+' '+(r.to||''):'Sem datas'].filter(Boolean).join(' · '));
      const edit=`data-action="pj-record" data-kind="task" data-record="${id}" data-id="${project}"`;
      const name=`<button class="gt-edit" ${edit} title="${info}">${r.done?'✓ ':''}${label}</button>
        ${r.owner?`<small title="${esc(r.owner)}">${esc(r.owner.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase())}</small>`:''}
        <button class="gt-link" data-action="pj-deps" data-id="${id}" title="Dependências de ${label}" aria-label="Dependências de ${label}">${icon('link')}</button>`;
      let content='';
      if(ui.compare && r.base && visible(r.base)) content+=`<i class="gt-base" style="${rect(r.base)}" title="Plano original · ${dateLabel(r.base.start)} – ${dateLabel(r.base.end)}"></i>`;
      if(visible(r)){
        positions.set(r,{y:count*rowHeight+rowHeight/2,x:left(r),right:right(r)});
        content+=`<div class="gt-bar" data-task="${id}" style="${rect(r)};--tone:${tone}" title="${label} · ${info}"><b class="gt-fill" style="width:${r.done?100:0}%" aria-hidden="true"></b><i data-edge="start"></i><span>${hour?hours(r):r.duration+'d'}</span><i data-edge="end"></i></div>`;
      } else content+=r.start?button('jump',r.start,(r.end<start?'‹ ':'')+dateLabel(r.start)+(r.end<start?'':' ›')):`<button ${edit}>Definir datas</button>`;
      body+=line(name,content,critical?'gt-critical':'');
      count++;
    }
  }
  let paths='';
  for(const [r,b] of positions) for(const parent of plan.parents(r)){
    const a=positions.get(parent);
    if(!a) continue;
    const tone=toneFor(r,all);
    paths+=dependencyArrow(a,b,tone,rowHeight);
  }
  const saved=list.some(p=>p.data?.ganttBaseline);
  return `<section class="gt${hour?' gt-hour':''}${ui.scale==='day'?' gt-day':''}">
    <div class="gt-tools">${scaleTabs()}
    ${segment('group',[['project','Projeto'],['phase','Fase'],['owner','Responsável'],['none','Sem grupos']])}
    <div class="gt-project-tools"><select aria-label="Filtrar por projeto" data-bind="gt-project"><option value="">Todos os projetos</option>${all.map(p=>`<option value="${esc(p.id)}" ${ui.filter===p.id?'selected':''}>${esc(p.title)}</option>`).join('')}</select>
    <button class="gt-add" data-action="${list.length?'gt-add':'proj-add'}">+ ${list.length?'Tarefa':'Projeto'}</button></div></div>
    <div class="gt-actions">${dateControls(range)}
    ${saved?button('compare','','Comparar plano',ui.compare):''}
    ${list.length?'<button data-action="gt-save">Salvar linha de base</button>':''}<button data-action="gt-print">Imprimir</button></div>
    <div class="gt-scroll" tabindex="0" aria-label="Cronograma de tarefas"><div class="gt-grid" style="--ticks:${hour?24:ui.scale==='day'?31:ui.scale==='month'?4:6};--gt-row-height:${rowHeight}px">
    ${line('Tarefa',axis,'gt-axis')}
    <div class="gt-body">${body}
    ${paths?`<svg class="gt-lines" viewBox="0 0 100 ${count*rowHeight}" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>`:''}</div>
    ${rows.length?'':'<p class="gt-empty">Crie um projeto e adicione tarefas com datas para montar o cronograma.</p>'}</div></div>
    <footer><span>◆ Prazo do projeto</span><span>✓ Concluída</span><span title="Sequência de tarefas com maior duração total em cada projeto">▢ Caminho crítico</span>${ui.compare?'<span>━ Linha de base</span>':''}<span>Clique no nome para editar ou no elo para definir dependências.</span></footer>
    </section>`;
}

let expiryTimer;
hooks.after.push(()=>{
  clearTimeout(expiryTimer);
  const grid=document.querySelector('.gt-grid');
  if(!grid) return;
  const {range,plan}=current;
  if(!plan) setupAgendaWidth(grid,current.ui.eventDay?'hub.events.gantt.labelWidth':widthKey);
  const scroller=grid.parentElement;
  scroller.scrollLeft=current.scroll?.left ?? (scroller.scrollWidth-scroller.clientWidth)*.4;
  scroller.scrollTop=current.scroll?.top || 0;
  if(range.weekDays && current.ui.jumpToday){
    scrollToDay(scroller,today());
    current.ui.jumpToday=false;
  }
  if(current.ui.eventDay){
    if(!current.scroll){
      const row=current.rows[0];
      const track=grid.querySelector('.gt-track');
      if(row && range.hour) scroller.scrollLeft=Math.max(0,(bounds(row,range.start)[0]-60)*track.clientWidth/1440);
      else if(!range.hour) scroller.scrollLeft=Math.max(0,range.pos(current.ui.anchor||current.ui.eventDay)*track.clientWidth/100-100);
    }
    return attachAgendaDrag(grid,range,current.rows);
  }
  if(!plan){
    const next=current.rows.reduce((time,row)=>Math.min(time,row.expires),+parseDay(addDays(today(),1)));
    function refresh(){
      if(!grid.isConnected) return;
      if(saving || grid.querySelector('.gt-bar:active, .agenda-resize[data-dragging]') || document.querySelector('dialog[open]')){
        expiryTimer=setTimeout(refresh,1000);
      }else rerender();
    }
    expiryTimer=setTimeout(refresh,Math.max(0,next-Date.now()));
    return attachAgendaDrag(grid,range,current.rows);
  }
  grid.addEventListener('pointerdown',event=>{
    const bar=event.target.closest('.gt-bar');
    if(!bar||event.button!==0||!event.isPrimary||saving) return;
    const task=plan.order.find(r=>r.id===bar.dataset.task);
    const edge=event.target.dataset.edge;
    if(range.hour){
      dragHours(event,bar,task,edge,range,plan);
      return;
    }
    const unit=bar.parentElement.getBoundingClientRect().width/range.span;
    const tip=document.createElement('output');
    tip.className='gt-tip';
    document.body.append(tip);
    bar.setPointerCapture(event.pointerId);
    let delta=0, start=task.start, end=task.end;
    bar.onpointermove=e=>{
      delta=Math.round((e.clientX-event.clientX)/unit);
      if(edge==='start') delta=Math.min(delta,task.duration-1);
      if(edge==='end') delta=Math.max(delta,1-task.duration);
      start=addDays(task.start,edge==='end'?0:delta);
      end=addDays(task.end,edge==='start'?0:delta);
      bar.style.left=range.pos(start)+'%';
      bar.style.width=(daysBetween(start,end)+1)*100/range.span+'%';
      tip.textContent=fmtShort(start)+' – '+fmtShort(end);
      tip.style.left=Math.min(window.innerWidth-160,Math.max(4,e.clientX-65))+'px';
      tip.style.top=Math.max(0,e.clientY-48)+'px';
    };
    bar.onlostpointercapture=()=>{tip.remove();rerender();};
    bar.onpointerup=async()=>{
      bar.onlostpointercapture=bar.onpointermove=bar.onpointerup=null;
      tip.remove();
      if(!delta){rerender();return;}
      if(start===end && task.from && task.to && task.from>=task.to){
        toast('Ajuste os horários antes de reduzir a duração para um dia.');rerender();return;
      }
      const updates=shifts(plan,task,daysBetween(task.end,end),daysBetween,addDays);
      saving=true;
      try {
        for(const [row,offset] of updates){
          const live=byId(row.id);
          await patch(live,{day:row===task?end:addDays(row.end,offset),data:{start:row===task?start:addDays(row.start,offset)}});
        }
        toast(updates.size===1?'Datas atualizadas.':`${updates.size} tarefas reagendadas.`);
      } catch(error){fail(error);}
      finally{saving=false;rerender();}
    };
  });
});

function dragHours(event,bar,task,edge,range,plan){
  const day=range.start, [a,b]=bounds(task,day);
  const width=bar.parentElement.getBoundingClientRect().width;
  const tip=document.createElement('output');
  tip.className='gt-tip';
  document.body.append(tip);
  let first=a,last=b;
  const format=n=>n===1440?'24:00':n<0||n>1440?fmtShort(addDays(day,Math.floor(n/1440)))+' '+clock((n%1440+1440)%1440):clock(n);
  bar.setPointerCapture(event.pointerId);
  bar.onpointermove=e=>{
    const delta=Math.round((e.clientX-event.clientX)*96/width)*15;
    first=edge==='end'?a:edge==='start'?Math.min(a+delta,b-1):a+delta;
    last=edge==='start'?b:edge==='end'?Math.max(b+delta,a+1):b+delta;
    bar.style.left=Math.max(0,first/14.4)+'%';
    bar.style.width=Math.max(0,(Math.min(last,1440)-Math.max(0,first))/14.4)+'%';
    tip.textContent=format(first)+' – '+format(last);
    tip.style.left=Math.max(4,Math.min(innerWidth-210,e.clientX-60))+'px';
    tip.style.top=Math.max(0,e.clientY-46)+'px';
  };
  bar.onlostpointercapture=()=>{tip.remove();rerender();};
  bar.onpointerup=async()=>{
    bar.onlostpointercapture=bar.onpointermove=bar.onpointerup=null;
    tip.remove();
    if(first===a && last===b){rerender();return;}
    const changes=shifts(plan,task,last-b,(x,y)=>y-x,(x,n)=>x+n,r=>bounds(r,day)[1]);
    saving=true;
    try{
      for(const [r,delta] of changes){
        const [x,y]=bounds(r,day);
        await patch(byId(r.id),r===task?unpack(day,first,last):unpack(day,x+delta,y+delta));
      }
      toast('Horários atualizados.');
    }catch(error){fail(error);}
    finally{saving=false;rerender();}
  };
}
