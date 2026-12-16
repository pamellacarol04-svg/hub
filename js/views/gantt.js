import { ACTIONS, BINDS, hooks, esc, icon, rerender, toast, fail, today, addDays, addMonths, daysBetween, parseDay, fmtShort, MONTHS, openModal, modalShell, closeModal } from '../core.js';
import { items, byId, patch, normalizeHexColor } from '../kinds.js';
import { projectTasks, isDone } from '../hub.js';
import { analyze, shifts } from './gantt-plan.js?v=hours1';

const careerUI = { scale:'day', group:'project', filter:'', compare:false, anchor:'' };
const planningUI = { ...careerUI };
let ui = careerUI;
const unassigned = { id:'unassigned', title:'Sem projeto' };
const groupsForView = () => ui === planningUI ? [...items('project'), unassigned] : items('project');
const palette = ['#D06A86','#7A5FD0','#C79A1E','#4F9468','#3B7EA1'];
const toneFor = (r, all) => r.color || palette[all.indexOf(r.project)%palette.length];
const projects = () => groupsForView().filter(p => !ui.filter || p.id === ui.filter);
const dateLabel = d => fmtShort(d)+' '+d.slice(0,4);
const minutes = time => Number(time.slice(0,2))*60+Number(time.slice(3));
const clock = n => [Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
const dayMinutes = 1440;
function bounds(row,day) {
  return [daysBetween(day,row.start)*dayMinutes+minutes(row.from||'00:00'),
    daysBetween(day,row.end)*dayMinutes+minutes(row.to||'24:00')];
}
function unpack(day,a,b){
  const first=Math.floor(a/dayMinutes),last=Math.ceil(b/dayMinutes)-1;
  return {day:addDays(day,last),data:{start:addDays(day,first),
    ganttFrom:clock(a-first*dayMinutes),ganttTo:b-last*dayMinutes===dayMinutes?null:clock(b-last*dayMinutes)}};
}
function rowsFor(p) {
  const tasks = p === unassigned ? items('task').filter(t => !t.parent_id) : projectTasks(p);
  return tasks.filter(t => !t.data?.hideTimeline).map(t => {
    const d = t.data || {}, end = t.day || d.start;
    const start = d.start && d.start <= end ? d.start : end;
    return { from:d.ganttFrom, to:d.ganttTo, project:p, id:t.id, title:t.title, start, end, duration:start ? daysBetween(start,end)+1 : 0,
      phase:d.phase || 'Sem fase', owner:d.owner || '', done:isDone(t), requires:Array.isArray(d.requires)?d.requires:[],
      color:d.timelineColorEnabled && normalizeHexColor(d.timelineColor), base:p.data?.ganttBaseline?.tasks?.[t.id] };
  });
}
function period() {
  const day = ui.anchor || today(), month = day.slice(0,8)+'01';
  if(ui.scale==='hour'){
    const axis=Array.from({length:24},(_,h)=>`<span style="left:${h*100/24}%;width:${100/24}%">${String(h).padStart(2,'0')}h</span>`).join('');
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
  if (key==='nav') ui.anchor = !Number(v) ? '' : ui.scale==='month' ? addMonths(ui.anchor||today(),3*Number(v)) : addDays(ui.anchor||today(),Number(v)*(ui.scale==='hour'?1:ui.scale==='day'?7:28));
  else if (key==='compare') ui.compare=!ui.compare;
  else if (key==='jump') ui.anchor=v;
  else if (key==='scale'||key==='group') ui[key]=v;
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
  if(ui===planningUI && (!ui.filter || ui.filter===unassigned.id)) return ACTIONS.add({dataset:{kind:'task'}});
  if(list.length===1) return ACTIONS['pj-record']({dataset:{kind:'task',id:list[0].id}});
  openModal(modalShell('Escolha o projeto',list.map(p=>`<p><button class="btn ghost" data-action="pj-record" data-id="${esc(p.id)}" data-kind="task">${esc(p.title)}</button></p>`).join('')));
};
const baselineProjects = () => projects().filter(p => p !== unassigned);
ACTIONS['gt-save']=()=>{
  openModal(modalShell('Salvar linha de base',`<p>Guardar as datas atuais de ${baselineProjects().length} projeto(s) para comparar depois? Isso substitui a linha de base anterior dos projetos selecionados.</p><button class="btn solid" data-action="gt-confirm">Salvar linha de base</button>`));
};
ACTIONS['gt-confirm']=async b=>{
  b.disabled=true;
  try {
    for(const p of baselineProjects()){
      const tasks=Object.fromEntries(rowsFor(p).filter(r=>r.start).map(r=>[r.id,{start:r.start,end:r.end,from:r.from,to:r.to}]));
      await patch(p,{data:{ganttBaseline:{day:today(),tasks}}});
    }
    ui.compare=true;
    closeModal(); rerender(); toast('Linha de base salva.');
  } catch(e){b.disabled=false;fail(e);}
};

let current, saving=false;
export function ganttPage(view) {
  ui = view === 'plan' ? planningUI : careerUI;
  const all=groupsForView(), rowHeight=34;
  if(!all.some(p=>p.id===ui.filter)) ui.filter='';
  const list=projects(), rows=list.flatMap(rowsFor), range=period();
  const prev=document.querySelector('.gt-scroll');
  const scroll=prev && current?.range.start===range.start && current?.range.span===range.span
    ? {left:prev.scrollLeft,top:prev.scrollTop} : null;
  const plan=analyze(rows);
  current={plan,range,scroll};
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
  const instant=new Date();
  const now=pos(today())+(hour?(instant.getHours()*60+instant.getMinutes())/14.4:50/range.span);
  const todayLine=now>=0&&now<100?`<i class="gt-today" style="left:${now}%"></i>`:'';
  let weekends='';
  for(let day=start;day<finish;day=addDays(day,1)){
    if([0,6].includes(parseDay(day).getDay())){
      const from=hour?0:pos(day),to=hour?100:Math.min(100,pos(addDays(day,1)));
      weekends+=`<i class="gt-weekend" style="left:${from}%;width:${to-from}%"></i>`;
    }
  }
  const line=(label,content,cls='')=>`<div class="gt-row ${cls}"><div class="gt-name">${label}</div><div class="gt-track">${weekends}${content}${todayLine}</div></div>`;
  const positions=new Map();
  let count=0, body='';
  for(const [key,group] of groups){
    const p=ui.group==='project'?key:null;
    if(key){
      const title=p?p.title:key;
      const name=p && p!==unassigned?`<a href="#/career?tab=projects&project=${encodeURIComponent(p.id)}&projectTab=overview">${esc(title)}</a>`:esc(title);
      const mark=p?.day && visible({start:p.day,end:p.day})?`<span class="gt-milestone" style="left:${hour?99:pos(p.day)+50/range.span}%" title="Entrega · ${dateLabel(p.day)}">◆</span>`:'';
      body+=line(`<b title="${esc(title)}">${name}</b><small>${group.length}</small>`,mark,'gt-group');
      count++;
    }
    for(const r of group.sort((a,b)=>(a.start||'z').localeCompare(b.start||'z'))){
      const tone=toneFor(r,all);
      const critical=r.project!==unassigned && plan.critical.has(r.id)&&!r.done;
      const label=esc(r.title), id=esc(r.id), project=esc(r.project.id);
      const info=esc([r.project.title,r.phase,r.owner,r.start?dateLabel(r.start)+' '+(r.from||'')+' – '+dateLabel(r.end)+' '+(r.to||''):'Sem datas'].filter(Boolean).join(' · '));
      const edit=r.project===unassigned ? `data-action="edit" data-id="${id}"` : `data-action="pj-record" data-kind="task" data-record="${id}" data-id="${project}"`;
      const name=`<button class="gt-edit" ${edit} title="${info}">${r.done?'✓ ':''}${label}</button>
        ${r.owner?`<small title="${esc(r.owner)}">${esc(r.owner.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase())}</small>`:''}
        ${r.project===unassigned ? '' : `<button class="gt-link" data-action="pj-deps" data-id="${id}" title="Dependências de ${label}" aria-label="Dependências de ${label}">${icon('link')}</button>`}`;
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
    const bend=a.right<b.x?(a.right+b.x)/2:a.right+0.55;
    const mid=a.y+Math.sign(b.y-a.y)*(rowHeight/2-2);
    const path=a.right<b.x?`H${bend} V${b.y}`:`H${bend} V${mid} H${b.x-0.65} V${b.y}`;
    paths+=`<path d="M${a.right} ${a.y} ${path} H${b.x}" vector-effect="non-scaling-stroke" style="stroke:${tone}"/><polygon points="${b.x},${b.y} ${b.x-0.9},${b.y-5} ${b.x-0.9},${b.y+5}" fill="${tone}" stroke="none"/>`;
  }
  const hasProjects=list.some(p=>p!==unassigned);
  const saved=list.some(p=>p.data?.ganttBaseline);
  return `<section class="gt${hour?' gt-hour':''}${ui.scale==='day'?' gt-day':''}">
    <div class="gt-tools">${segment('scale',[['hour','Horas'],['day','Dias'],['week','Semanas'],['month','Meses']])}
    ${segment('group',[['project','Projeto'],['phase','Fase'],['owner','Responsável'],['none','Sem grupos']])}
    <div class="gt-project-tools"><select aria-label="Filtrar por projeto" data-bind="gt-project"><option value="">${ui===planningUI?'Todas as tarefas':'Todos os projetos'}</option>${all.map(p=>`<option value="${esc(p.id)}" ${ui.filter===p.id?'selected':''}>${esc(p.title)}</option>`).join('')}</select>
    <button class="gt-add" data-action="${list.length?'gt-add':'proj-add'}">+ ${list.length?'Tarefa':'Projeto'}</button></div></div>
    <div class="gt-actions"><div>${button('nav','-1','‹')}${button('nav','0','Hoje')}${button('nav','1','›')} <b>${hour?dateLabel(start):fmtShort(start)+' – '+dateLabel(addDays(finish,-1))}</b></div>
    ${saved?button('compare','','Comparar plano',ui.compare):''}
    ${hasProjects?`<button data-action="gt-save">Salvar linha de base${ui===planningUI?' dos projetos':''}</button>`:''}<button data-action="gt-print">Imprimir</button></div>
    <div class="gt-scroll" tabindex="0" aria-label="Cronograma de tarefas"><div class="gt-grid" style="--ticks:${hour?24:ui.scale==='day'?31:ui.scale==='month'?4:6};--gt-row-height:${rowHeight}px">
    ${line('Tarefa',axis,'gt-axis')}
    <div class="gt-body">${body}
    ${paths?`<svg class="gt-lines" viewBox="0 0 100 ${count*rowHeight}" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>`:''}</div>
    ${rows.length?'':`<p class="gt-empty">${ui===planningUI?'Adicione tarefas para montar o cronograma.':'Crie um projeto e adicione tarefas com datas para montar o cronograma.'}</p>`}</div></div>
    <footer><span>◆ Prazo do projeto</span><span>✓ Concluída</span><span title="Sequência de tarefas com maior duração total em cada projeto">▢ Caminho crítico</span>${saved && ui.compare?'<span>━ Linha de base</span>':''}<span>${hasProjects?'Clique no nome para editar ou no elo para definir dependências.':'Clique no nome para editar a tarefa.'}</span></footer>
    </section>`;
}

hooks.after.push(()=>{
  const grid=document.querySelector('.gt-grid');
  if(!grid) return;
  const {range,plan}=current;
  const scroller=grid.parentElement;
  scroller.scrollLeft=current.scroll?.left ?? (scroller.scrollWidth-scroller.clientWidth)*.4;
  scroller.scrollTop=current.scroll?.top || 0;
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
