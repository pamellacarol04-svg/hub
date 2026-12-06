import { S, esc, icon, ACTIONS, FORMS, BINDS, hooks, rerender, today, addDays, daysBetween, fmtShort, relDay, money, openModal, modalShell, closeModal, toast, fail } from '../core.js';
import { byId, patch, save, items, DEFS, openEditor, addBtn, dget } from '../kinds.js';
import { taskRow, widgetHandle } from './home.js?v=home-widget-direct-drag-v25';
import { projectTasks, projectProgress, isDone } from '../hub.js';
import { meter } from './common.js?v=knowledge-library-removed-v1';

const opt=(v,label,choice)=>`<option value="${esc(v)}" ${choice===v?'selected':''}>${esc(label)}</option>`;
const sel=(k,label,options)=>({k,label,type:'select',options});
const field=(k,label,type='text')=>({k,label,type});
const titleField=label=>({k:'title',label,req:true});
const textEditor=(title,fields)=>({label:title,fields});
const kinds={
  projectIdea:textEditor('Ideia',[titleField('Ideia'),field('body','Detalhes','textarea'),sel('cat','Categoria',['Ideia','Melhoria','Sugestão','Inspiração','Problema','Anotação'].map(x=>[x,x]))]),
  projectWait:textEditor('Pendência',[titleField('Pendência'),field('body','Motivo','textarea'),field('d.start','Aguardando desde','date'),field('day','Prazo','date'),field('d.owner','Pessoa ou recurso'),sel('status','Status',[['open','Em espera'],['done','Resolvida']])]),
  projectJournal:textEditor('Registro do diário',[titleField('Título'),field('day','Data','date'),field('body','Conteúdo','textarea'),field('cat','Categoria')]),
  projectLink:textEditor('Atalho',[titleField('Nome'),field('d.href','URL ou rota interna (#/...)'),field('d.symbol','Ícone'),field('d.color','Cor','color'),field('body','Descrição','textarea')]),
};
Object.assign(DEFS,kinds);
const ref=(k,label,rows)=>sel(k,label,[['','Nenhum'],...rows.map(r=>[r.id,r.title])]);
export const linked=(p,kind)=>kind==='task'?projectTasks(p):items(kind).filter(x=>x.data?.project===p.id||x.parent_id===p.id);
const projUrl=(p,tab)=>`#/career?tab=projects&project=${encodeURIComponent(p.id)}&projectTab=${tab}`;
const btn=(act,title,attributes='')=>`<button type="button" class="btn sm" data-action="${act}" ${attributes}>${title}</button>`;
const idAttr=x=>`data-id="${esc(x.id)}"`;
const add=(p,kind,label)=>btn('pj-record',label,`${idAttr(p)} data-kind="${kind}"`);
const edit=(p,r)=>btn('pj-record','Editar',`${idAttr(p)} data-kind="${esc(r.kind)}" data-record="${esc(r.id)}"`);
export const projectRoute=projUrl;
const detail=(p,k,key)=>p.data?.stageDetails?.[k]?.[key]||{};
function deps(p,t) {
  const ids=Array.isArray(t.data?.requires)?t.data.requires:[];
  return projectTasks(p).filter(other=>ids.includes(other.id)&&!isDone(other));
}
function recordFields(p,kind,record){
  const tasks=projectTasks(p), stages=(key)=>[['','Nenhum'],...(p.data?.[key]||[]).map(v=>[v,v])];
  const fields=[...DEFS[kind].fields];
  if(kind==='task')fields.push(field('d.start','Início','date'),{k:'d.weight',label:'Peso',type:'number',min:1,default:1},sel('d.phase','Fase',stages('phases')),sel('d.milestone','Marco',stages('milestones')),field('d.steps','Subtarefas (uma por linha)','steps'));
  if(kind==='projectWait')fields.push(ref('d.task','Tarefa vinculada',tasks),ref('d.contact','Contato',items('contact')));
  if(kind==='projectJournal')fields.push(ref('d.task','Tarefa',tasks),sel('d.phase','Fase',stages('phases')),sel('d.milestone','Marco',stages('milestones')),ref('d.document','Referência',linked(p,'clip')));
  return fields;
}
ACTIONS['pj-record']=b=>{
  const p=byId(b.dataset.id),kind=b.dataset.kind,r=byId(b.dataset.record);
  if(!p||!Object.hasOwn(DEFS,kind))return;
  const parent=['task','projectIdea','projectWait','projectJournal','projectLink','project'].includes(kind);
  const base=r||{kind,day:today(),...(parent?{parent_id:p.id}:{}),data:{project:p.id,...(kind==='projectWait'?{start:today()}: {})},...(kind==='task'?{status:'todo',cat:'med'}:{})};
  if(!r&&b.dataset.wait){const wait=byId(b.dataset.wait);base.title=wait.title;base.day=wait.day||today();base.data.wait=wait.id;base.data.appointmentType='lembrete';}
  openEditor(kind,base,{fields:recordFields(p,kind,r)});
};
ACTIONS['pj-deps']=b=>{
  const t=byId(b.dataset.id),p=byId(t.parent_id);
  const choices=projectTasks(p).filter(x=>x.id!==t.id);
  openModal(modalShell('Dependências da tarefa',`<form data-form="pj-deps" data-id="${esc(t.id)}">${choices.map(x=>`<label class="field"><input type="checkbox" name="req" value="${esc(x.id)}" ${(t.data?.requires||[]).includes(x.id)?'checked':''}> ${esc(x.title)}</label>`).join('')||'<p>Nenhuma outra tarefa neste projeto.</p>'}<button class="btn solid">Salvar</button></form>`));
};
FORMS['pj-deps']=async f=>{
  const t=byId(f.dataset.id), ids=new FormData(f).getAll('req'), seen=new Set();
  function loops(id){if(id===t.id)return true;if(seen.has(id))return false;seen.add(id);return (byId(id)?.data?.requires||[]).some(loops);}
  if(ids.some(loops)){toast('Uma tarefa não pode depender de si mesma, mesmo indiretamente.');return;}
  await patch(t,{data:{requires:ids}});closeModal();rerender();
};
ACTIONS['pj-step']=async b=>{
  const t=byId(b.dataset.id);const steps=(t.data?.steps||[]).map((s,i)=>i===Number(b.dataset.index)?{t:typeof s==='string'?s:s.t,done:!s.done}:s);
  await patch(t,{data:{steps}});rerender();
};
ACTIONS['pj-up']=async b=>{
  const p=byId(b.dataset.id),kind=b.dataset.kind,list=ordered(p,kind),i=list.findIndex(r=>r.id===b.dataset.record);
  if(i<1)return;
  [list[i-1],list[i]]=[list[i],list[i-1]];
  await patch(p,{data:{itemOrders:{...p.data?.itemOrders,[kind]:list.map(r=>r.id)}}});rerender();
};
function ordered(p,kind){
  const rank=new Map((p.data?.itemOrders?.[kind]||[]).map((id,i)=>[id,i]));
  return linked(p,kind).sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
}
const up=(p,r)=>btn('pj-up','↑',`${idAttr(p)} data-kind="${esc(r.kind)}" data-record="${esc(r.id)}" aria-label="Mover para cima"`);
export function taskPanel(p,l={}){
  let rows=ordered(p,'task');
  const variant=l.variant||'Lista simples';
  const filters={Pendentes:t=>!isDone(t),'Concluídas':isDone,Atrasadas:t=>!isDone(t)&&t.day&&t.day<today(),Bloqueadas:t=>deps(p,t).length};
  if(filters[l.filter])rows=rows.filter(filters[l.filter]);
  if(l.period&&l.period!=='Todo o período'){
    const finish=addDays(today(),l.period==='Hoje'?0:l.period==='Próximos 7 dias'?6:29);
    rows=rows.filter(t=>t.day>=today()&&t.day<=finish);
  }
  if(l.sort==='Prazo')rows.sort((a,b)=>(a.day||'9999').localeCompare(b.day||'9999'));
  if(l.sort==='Nome')rows.sort((a,b)=>a.title.localeCompare(b.title));
  if(l.sort==='Prioridade'){const rank={high:0,med:1,low:2};rows.sort((a,b)=>(rank[a.cat]??1)-(rank[b.cat]??1));}
  if(variant==='Próximas ações'){
    const rank={high:0,med:1,low:2};
    rows=rows.filter(t=>!isDone(t)&&!deps(p,t).length).sort((a,b)=>(rank[a.cat]??1)-(rank[b.cat]??1)||String(a.day||'9999').localeCompare(b.day||'9999'));
  }
  rows=rows.slice(0,Number(l.limit)||8);
  function row(t){
    const blockers=deps(p,t);
    return `<div class="pj-task-detail"><ul class="tasks">${taskRow(t,{day:true})}</ul>${blockers.length?`<small>Bloqueada por ${blockers.map(r=>esc(r.title)).join(', ')}</small>`:''}<details ${variant==='Lista detalhada'?'open':''}><summary>Detalhes</summary><p>${esc(t.body||'Sem anotação.')}</p>${(t.data?.steps||[]).map((s,i)=>btn('pj-step',`${s.done?'☑':'☐'} ${esc(s.t||s)}`,`${idAttr(t)} data-index="${i}"`)).join('')}${edit(p,t)}${btn('pj-deps','Dependências',idAttr(t))}${up(p,t)}</details></div>`;
  }
  let body=rows.map(row).join('');
  if(variant==='Mini Kanban')body=`<div class="pj-mini-board">${[['Pendentes',false],['Concluídas',true]].map(([title,done])=>`<div><b>${title}</b>${rows.filter(t=>!!isDone(t)===done).map(row).join('')}</div>`).join('')}</div>`;
  if(variant==='Tabela compacta')body=`<table class="tbl"><thead><tr><th>Tarefa</th><th>Prazo</th><th>Status</th></tr></thead><tbody>${rows.map(t=>`<tr><td>${btn('pj-record',esc(t.title),`${idAttr(p)} data-record="${esc(t.id)}" data-kind="task"`)}</td><td>${t.day?esc(fmtShort(t.day)):'—'}</td><td>${isDone(t)?'Concluída':'Pendente'}</td></tr>`).join('')}</tbody></table>`;
  if(variant==='Checklist')body=`<ul class="tasks">${rows.map(t=>taskRow(t)).join('')}</ul>`;
  if(l.bentoCard){
    const taskRows=rows.map(t=>{
      const done=isDone(t),active=!done&&['doing','in_progress'].includes(t.status);
      const status=done?'Concluído':active?'Em andamento':'Pendente';
      const statusClass=done?'is-done':active?'is-active':'is-pending';
      return `<li class="task pj-bento-task-row ${done?'done':''}"><button class="tick" data-action="task-done" data-id="${esc(t.id)}" aria-pressed="${done}" aria-label="${done?'Marcar como pendente':'Concluir'}: ${esc(t.title)}">${icon('check')}</button><span class="task-t"><button class="link-plain" data-action="edit" data-id="${esc(t.id)}">${esc(t.title)}</button></span><span class="pj-task-status ${statusClass}">${status}</span></li>`;
    }).join('');
    const count=projectTasks(p).length;
    return `<section class="pj-workspace-card pj-bento-task-card"><div class="pj-bento-task-heading"><small>05 · TASKS &amp; NEXT ACTIONS</small><div><h3>Tarefas do projeto</h3><span>${count} ${count===1?'tarefa':'tarefas'}</span></div></div>${taskRows?`<ul class="tasks pj-bento-task-list">${taskRows}</ul>`:'<p class="small muted">Nenhuma tarefa neste projeto.</p>'}${add(p,'task','Adicionar tarefa')}</section>`;
  }
  return `${p.data?.nextAction?`<p><b>Próxima ação</b> ${esc(p.data.nextAction)}</p>`:''}${rows.length?body:'<p>Nenhuma tarefa nesta seleção.</p>'}${add(p,'task','Adicionar tarefa')} <a class="pj-workspace-more" href="${projUrl(p,'tasks')}">Ver todas</a>`;
}
export function focusPanel(p){
  const d=p.data||{};
  return `<strong>${esc(d.focus||'Defina o foco do projeto.')}</strong>${['weekPriority','outcome','focusNote'].map(k=>d[k]?`<p>${esc(d[k])}</p>`:'').join('')}<details><summary>Editar foco</summary><form data-form="pj-focus" ${idAttr(p)}><select name="period" aria-label="Período">${['Semanal','Diário','Personalizado'].map(v=>opt(v,v,d.focusPeriod)).join('')}</select>${[['focus','Objetivo atual'],['weekPriority','Prioridade da semana'],['outcome','Resultado esperado'],['focusNote','Anotação']].map(([k,label])=>`<label class="field">${label}<input name="${k}" class="input" value="${esc(d[k]||'')}"></label>`).join('')}<button class="btn sm">Salvar foco</button></form></details>`;
}
FORMS['pj-focus']=async f=>{const {period,...d}=Object.fromEntries(new FormData(f));await patch(byId(f.dataset.id),{data:{...d,focusPeriod:period}});rerender();};
function stageTasks(p,kind,name){return projectTasks(p).filter(t=>t.data?.[kind==='phases'?'phase':'milestone']===name);}
const stageBtn=(p,k,name,label)=>btn('pj-stage',label,`${idAttr(p)} data-kind="${k}" data-name="${esc(name)}"`);
export function stagePanel(p,k,mode){
  const values=p.data?.[k]||[],done=p.data?.[k==='phases'?'phaseStates':'milestoneStates']||[];
  const pending=values.filter(v=>!done.includes(v));
  let selected=pending[0];
  if(k==='milestones'){
    selected=pending.slice().sort((a,b)=>String(detail(p,k,a).end||'9999').localeCompare(detail(p,k,b).end||'9999'))[0];
    if(p.data?.milestoneMode==='manual'&&values.includes(p.data?.pinnedMilestone))selected=p.data.pinnedMilestone;
    if(p.data?.milestoneMode==='deadline'){
      const next=projectTasks(p).filter(t=>!isDone(t)&&t.day).sort((a,b)=>a.day.localeCompare(b.day))[0];
      return next?`<strong>${esc(next.title)}</strong><p>${esc(fmtShort(next.day))} · ${esc(relDay(next.day))}</p>${edit(p,next)}`:'<p>Nenhuma tarefa com prazo.</p>'+add(p,'task','Adicionar tarefa');
    }
  }
  const list=mode==='roadmap'?values:selected?[selected]:[];
  const body=list.map((name,index)=>{
    const d=detail(p,k,name),tasks=stageTasks(p,k,name),n=tasks.filter(isDone).length;
    const status=done.includes(name)?'Concluída':d.blocked?'Bloqueada':d.end&&d.end<today()?'Atrasada':name===selected?'Atual':'Futura';
    return `<div class="pj-stage-step"><small>${values.indexOf(name)+1} de ${values.length} · ${status}</small><strong>${esc(name)}</strong>${d.body?`<p>${esc(d.body)}</p>`:''}
    ${d.start||d.end?`<small>${[d.start,d.end].filter(Boolean).map(day=>esc(fmtShort(day))).join(' → ')}${k==='milestones'&&d.end?' · '+esc(relDay(d.end)):''}</small>`:''}
    ${meter(done.includes(name)?1:tasks.length?n/tasks.length:0,'c1','Progresso')}
    <small>${n}/${tasks.length} tarefas · ${tasks.length-n} restantes</small>
    ${mode==='phase'&&values[values.indexOf(name)+1]?`<small>Próxima · ${esc(values[values.indexOf(name)+1])}</small>`:''}
    ${(p.data?.milestones||[]).filter(m=>k==='phases'&&detail(p,'milestones',m).phase===name).map(m=>`<small>◆ ${esc(m)}</small>`).join('')}
    ${stageBtn(p,k,name,'Detalhes')}${mode==='roadmap'?btn('project-phase-toggle',done.includes(name)?'Reabrir':'Concluir',idAttr(p)+` data-phase="${esc(name)}"`):''}</div>`;
  }).join('');
  return (body||`<p>${values.length?'Etapas concluídas.':k==='phases'?'Nenhuma fase definida.':'Nenhum marco definido.'}</p>`)+stageBtn(p,k,'',k==='phases'?'Adicionar fase':'Adicionar marco');
}
ACTIONS['pj-stage']=b=>{
  const p=byId(b.dataset.id),k=b.dataset.kind,name=b.dataset.name,d=detail(p,k,name);
  openModal(modalShell(name||'Nova etapa',`<form data-form="pj-stage" ${idAttr(p)} data-kind="${k}" data-name="${esc(name)}" class="form-grid">
  <label class="field">Nome<input name="name" required value="${esc(name)}" ${name?'readonly':''}></label><label class="field">Descrição<textarea name="body">${esc(d.body||'')}</textarea></label>
  ${[['start','Início'],['end','Prazo']].map(([key,label])=>`<label class="field">${label}<input type="date" name="${key}" value="${esc(d[key]||'')}"></label>`).join('')}
  ${k==='milestones'?`<label>Fase<select name="phase">${['',...(p.data?.phases||[])].map(v=>opt(v,v||'Sem fase',d.phase)).join('')}</select></label>`:''}
  <label><input name="blocked" type="checkbox" ${d.blocked?'checked':''}> Bloqueada</label><label><input name="done" type="checkbox" ${(p.data?.[k==='phases'?'phaseStates':'milestoneStates']||[]).includes(name)?'checked':''}> Concluída</label>
  <div class="wide">${name?stageTasks(p,k,name).map(t=>`<span>${esc(t.title)} · ${isDone(t)?'Concluída':'Pendente'}</span>`).join('<br>'):''}</div><button class="btn solid">Salvar</button></form>`));
};
FORMS['pj-stage']=async f=>{
  const p=byId(f.dataset.id), k=f.dataset.kind, {name,done,...detail}=Object.fromEntries(new FormData(f)), label=name.trim();
  if(!label||detail.start&&detail.end&&detail.end<detail.start){toast('Confira o nome e o período.');return;}
  if(!f.dataset.name&&(p.data?.[k]||[]).includes(label)){toast('Esse nome já existe.');return;}
  const state=k==='phases'?'phaseStates':'milestoneStates', completed=new Set(p.data?.[state]||[]);if(done)completed.add(label);else completed.delete(label);
  await patch(p,{data:{[k]:[...new Set([...(p.data?.[k]||[]),label])],[state]:[...completed],stageDetails:{...p.data?.stageDetails,[k]:{...p.data?.stageDetails?.[k],[label]:detail}}}});closeModal();rerender();
};
const safeLink=v=>/^(https?:\/\/|#\/)/i.test(v||'');
export function stream(p,kind,look={}){
  const titles={projectIdea:'Capturar ideia',projectWait:'Registrar pendência',projectLink:'Adicionar atalho',projectJournal:'Nova entrada'};
  let list=ordered(p,kind);const legacy={projectIdea:p.data?.brainDump,projectWait:(p.data?.waitingFor||[]).join('\n'),projectJournal:p.data?.journal};
  if(kind==='projectJournal')list.sort((a,b)=>String(b.day||'').localeCompare(a.day||''));
  let body=list.map(r=>`<div class="pj-record" ${kind==='projectLink'?`draggable="true" data-pj-link="${esc(r.id)}" data-project="${esc(p.id)}"`:''}><strong>${kind==='projectLink'&&safeLink(r.data?.href)?`<a title="${esc(r.title)}" href="${esc(r.data.href)}" style="--link-color:${/^#[0-9a-f]{6}$/i.test(r.data.color)?r.data.color:'#F6C8DC'}">${esc(r.data.symbol||'↗')} ${esc(r.title)}</a>`:esc(r.title)}</strong>
    ${r.day?`<small>${esc(fmtShort(r.day))}</small>`:''}${r.body?`<p>${esc(r.body)}</p>`:''}
    ${kind==='projectWait'?`<small>${r.status==='done'?'Resolvida':'Em espera'}${r.data?.start?' · '+Math.max(0,daysBetween(r.data.start,today()))+' dias':''} ${esc(r.data?.owner||byId(r.data?.contact)?.title||'')}</small>`:''}
    ${kind==='projectJournal'?`<small>${[r.cat,r.data?.phase,r.data?.milestone,byId(r.data?.task)?.title,byId(r.data?.document)?.title].filter(Boolean).map(esc).join(' · ')}</small>`:''}
    <details><summary>Opções</summary>${edit(p,r)}${up(p,r)}
    ${kind==='projectIdea'||kind==='projectWait'?`<form data-form="pj-convert" ${idAttr(r)}><select name="target" aria-label="Converter em">${(kind==='projectWait'?[['task','Tarefa']]:[['task','Tarefa'],['projectJournal','Nota'],['milestone','Marco'],['project','Subprojeto'],['clip','Referência'],['zettel','Knowledge']]).map(([k,title])=>opt(k,title)).join('')}</select><button class="btn sm">Converter</button></form>`:''}
    ${kind==='projectWait'?btn('pj-record','Adicionar lembrete',idAttr(p)+` data-kind="block" data-wait="${esc(r.id)}"`):''}${kind==='projectIdea'?btn('pj-dismiss','Excluir ideia',idAttr(r)):''}</details></div>`).join('');
  if(legacy[kind])body+=`<p class="pj-journal">${esc(legacy[kind])}</p>`;
  if(kind==='projectLink')body+=(p.data?.quickLinks||[]).filter(safeLink).map(v=>`<a href="${esc(v)}">${esc(v)}</a>`).join('<br>');
  if(kind==='projectWait')body+=projectTasks(p).filter(t=>!isDone(t)&&deps(p,t).length).map(t=>`<p>${esc(t.title)} · aguarda ${deps(p,t).map(r=>esc(r.title)).join(', ')}</p>`).join('');
  if(kind==='projectJournal')body+=projectTasks(p).filter(t=>isDone(t)&&t.data?.doneOn).sort((a,b)=>b.data.doneOn.localeCompare(a.data.doneOn)).map(t=>`<small>Automático · ${esc(fmtShort(t.data.doneOn))} · ${esc(t.title)} concluída</small>`).join('');
  return `<div class="pj-stream" data-view="${esc(look.variant||'Lista')}">${body||'<p>Nenhum registro.</p>'}</div>`+add(p,kind,titles[kind]);

}
ACTIONS['pj-dismiss']=async b=>{await patch(byId(b.dataset.id),{data:{archived:true}});rerender();};
FORMS['pj-convert']=async f=>{
  const r=byId(f.dataset.id),p=byId(r.data?.project||r.parent_id),kind=f.elements.target.value;
  if(!p||!['projectIdea','projectWait'].includes(r.kind))return;
  if(kind==='milestone'){
    await patch(p,{data:{milestones:[...new Set([...(p.data?.milestones||[]),r.title])]}});
    await patch(r,{data:{archived:true}});
  } else if(['task','projectJournal','project','clip','zettel'].includes(kind)){
    await patch(r,{kind,parent_id:['clip','zettel'].includes(kind)?null:p.id,status:kind==='task'?'todo':kind==='project'?'backlog':null,cat:kind==='task'?'med':null,data:{project:p.id}});
  }
  rerender();
};
export function moduleList(p,kind){
  const list=linked(p,kind),financial=kind==='txn';
  const total=financial?list.reduce((s,t)=>s+(t.status==='in'?1:-1)*(Number(t.amount)||0),0):0;
  return `${financial?`<p>Saldo · ${esc(money(total))}</p>`:''}${list.map(r=>`<div class="pj-record">${esc(r.title)} ${financial?esc(money(r.amount)):''} ${edit(p,r)}</div>`).join('')||'<p>Nenhum registro vinculado.</p>'}${add(p,kind,'Adicionar '+DEFS[kind].label.toLowerCase())} ${['txn','study','clip','zettel','block','flash','contact','habit'].includes(kind)?btn('pj-link-record','Vincular existente',idAttr(p)+` data-kind="${kind}"`):''}`;
}
const ganttPeriods=new Map();
function ganttState(p){return ganttPeriods.get(p.id)||{start:addDays(today(),-3),span:14};}
ACTIONS['pj-gantt-nav']=b=>{
  const p=byId(b.dataset.id),s=ganttState(p);
  ganttPeriods.set(p.id,{...s,start:addDays(s.start,Number(b.dataset.v)*s.span)});rerender();
};
BINDS['pj-scale']=(el,type)=>{if(type==='change'){const p=byId(el.dataset.id);ganttPeriods.set(p.id,{...ganttState(p),span:Number(el.value)});rerender();}};
function activities(p){
  const rows=projectTasks(p).filter(t=>!t.data?.hideTimeline).map(t=>({id:t.id,k:'task',title:t.title,start:t.data?.start||t.day,end:t.day||t.data?.start,done:isDone(t),deps:deps(p,t).map(x=>x.title).join(', ')}));
  for(const k of ['phases','milestones'])for(const name of p.data?.[k]||[]){
    const d=detail(p,k,name);rows.push({id:name,k,title:name,start:d.start||d.end,end:d.end||d.start,done:(p.data?.[k==='phases'?'phaseStates':'milestoneStates']||[]).includes(name)});
  }
  return rows.filter(r=>r.start&&r.end);
}
export function gantt(p,full=false){
  const s=ganttState(p),end=addDays(s.start,s.span-1),now=daysBetween(s.start,today())*100/s.span;
  const progress=Math.round(projectProgress(p)*100);
  const rows=activities(p).filter(r=>r.end>=s.start&&r.start<=end);
  return `<div class="pj-gantt" ${idAttr(p)}><div class="pj-gantt-tools">${btn('pj-gantt-nav','‹',idAttr(p)+' data-v="-1" aria-label="Período anterior"')}<small>${esc(fmtShort(s.start))} – ${esc(fmtShort(end))}</small>${btn('pj-gantt-nav','›',idAttr(p)+' data-v="1" aria-label="Próximo período"')}<select data-bind="pj-scale" ${idAttr(p)} aria-label="Escala">${[7,14,30,90].map(n=>opt(String(n),n+' dias',String(s.span))).join('')}</select></div>
  <div class="pj-gantt-project-progress"><small>Progresso do projeto</small><div class="pj-gantt-track pj-gantt-progress-track" role="progressbar" aria-label="Progresso do projeto" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-valuetext="${progress}% concluído"><span class="pj-gantt-progress-fill" style="width:${progress}%"></span></div><b>${progress}%</b></div>
  ${rows.map(r=>{
    const left=Math.max(0,daysBetween(s.start,r.start)),right=Math.min(s.span,daysBetween(s.start,r.end)+1);
    return `<div class="pj-gantt-row"><small>${esc(r.title)} · ${daysBetween(r.start,r.end)+1}d${r.deps?' · depende de '+esc(r.deps):''}</small><div class="pj-gantt-track" style="--today:${now}%"><div class="pj-gantt-bar" style="left:${left*100/s.span}%;width:${Math.max(1,right-left)*100/s.span}%;--bar:${r.done?'#C9EEDB':'#D8C9E8'}" data-kind="${r.k}" data-key="${esc(r.id)}"><button data-gantt="move" aria-label="Mover ${esc(r.title)}">${r.done?'✓':'↔'}</button><button data-gantt="resize" aria-label="Alterar duração de ${esc(r.title)}">↦</button></div></div></div>`;
  }).join('')||'<p>Nenhuma atividade com data neste período.</p>'}
  ${full?add(p,'task','Agendar tarefa'):`<a class="pj-workspace-more" href="${projUrl(p,'timeline')}">Abrir timeline</a>`}</div>`;
}
hooks.after.push(()=>{
 for(const handle of document.querySelectorAll('.pj-gantt [data-gantt]')){
  const box=handle.closest('.pj-gantt'), bar=handle.parentElement,track=bar.parentElement,p=byId(box.dataset.id),s=ganttState(p);
  const row=activities(p).find(r=>r.id===bar.dataset.key&&r.k===bar.dataset.kind);
  if(!row)continue;
  let changed=0;
  const step=()=>[track.clientWidth/s.span,1];
  widgetHandle(handle,()=>dx=>{
    changed=Math.round(dx/step()[0]);
    if(handle.dataset.gantt==='move')bar.style.transform=`translateX(${changed*step()[0]}px)`;
    else bar.style.width=Math.max(1,daysBetween(row.start,row.end)+1+changed)*100/s.span+'%';
  },async()=>{
    if(!changed)return;
    const moving=handle.dataset.gantt==='move',start=moving?addDays(row.start,changed):row.start;
    const finish=addDays(row.end,changed),end=finish<start?start:finish;
    try{
      if(row.k==='task')await patch(byId(row.id),{day:end,data:{start}});
      else{const live=byId(p.id),all=live.data?.stageDetails||{};await patch(live,{data:{stageDetails:{...all,[row.k]:{...all[row.k],[row.id]:{...detail(live,row.k,row.id),start,end}}}}});}
      rerender();
    }catch(error){fail(error);rerender();}
  },()=>true,{block:bar,enabled:()=>true,step});
 }
});
ACTIONS['pj-link-record']=b=>{
 const p=byId(b.dataset.id),kind=b.dataset.kind;
 const choices=items(kind).filter(r=>!r.data?.project&&r.parent_id!==p.id);
 openModal(modalShell('Vincular registro existente',`<form data-form="pj-link-record" data-kind="${esc(kind)}" ${idAttr(p)}><label class="field">Registro<select name="record" required>${choices.map(r=>opt(r.id,r.title)).join('')}</select></label><button class="btn solid" ${choices.length?'':'disabled'}>Vincular</button></form>`));
};
FORMS['pj-link-record']=async f=>{
 const r=byId(f.elements.record.value),p=byId(f.dataset.id);
 if(!r||!p||r.kind!==f.dataset.kind||r.data?.project)return;
 await patch(r,{data:{project:p.id}});closeModal();rerender();
};
hooks.after.push(()=>{
  for(const node of document.querySelectorAll('[data-pj-link]')){
    node.addEventListener('dragstart',e=>e.dataTransfer.setData('text/pj-link',node.dataset.pjLink));
    node.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('text/pj-link'))e.preventDefault();});
    node.addEventListener('drop',async e=>{
      const p=byId(node.dataset.project),list=ordered(p,'projectLink').map(r=>r.id),id=e.dataTransfer.getData('text/pj-link');
      if(!list.includes(id)||id===node.dataset.pjLink)return;
      e.preventDefault();list.splice(list.indexOf(id),1);list.splice(list.indexOf(node.dataset.pjLink),0,id);
      try{await patch(p,{data:{itemOrders:{...p.data?.itemOrders,projectLink:list}}});rerender();}catch(err){fail(err);}
    });
  }
});
