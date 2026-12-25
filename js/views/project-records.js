import { photosOf, img } from '../photos.js';
import { S, esc, icon, ACTIONS, FORMS, BINDS, hooks, rerender, today, addDays, daysBetween, fmtShort, money, openModal, modalShell, closeModal, toast, fail } from '../core.js';
import { byId, patch, save, items, DEFS, openEditor, addBtn, dget, normalizeHexColor, planCategories, hasDependencyCycle, NOTE_TYPES, NOTE_STAGES, NOTE_COLORS } from '../kinds.js';
import { widgetHandle } from './home.js?v=home-widget-studio-v38';
import { projectTasks, projectProgress, isDone, stepPct, taskDay, linksIn } from '../hub.js';
import { meter } from './common.js?v=knowledge-library-removed-v1';
import { noteReader } from './mindvault.js?v=focus-restore-v1';

const opt=(v,label,choice)=>`<option value="${esc(v)}" ${choice===v?'selected':''}>${esc(label)}</option>`;
const sel=(k,label,options)=>({k,label,type:'select',options});
const field=(k,label,type='text')=>({k,label,type});
const titleField=label=>({k:'title',label,req:true});
const textEditor=(title,fields)=>({label:title,fields});
export const PROJECT_IDEA_CATEGORIES=[
  {value:'Ideia',label:'Ideias',tone:'idea'},
  {value:'Melhoria',label:'Melhorias',tone:'improvement'},
  {value:'Sugestão',label:'Sugestões',tone:'suggestion'},
  {value:'Inspiração',label:'Inspirações',tone:'inspiration'},
  {value:'Problema',label:'Problemas',tone:'problem'},
  {value:'Anotação',label:'Anotações',tone:'note'},
  {value:'Futuro',label:'Futuro',tone:'future'},
];
const kinds={
  projectIdea:textEditor('Ideia',[titleField('Ideia'),field('body','Detalhes','textarea'),sel('cat','Categoria',PROJECT_IDEA_CATEGORIES.map(({value})=>[value,value]))]),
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
function taskBarTone(p,t){
  return isDone(t)?'#8FD4A4':deps(p,t).length?'#FFF1AD':['doing','in_progress'].includes(t.status)?'#D8C9E8':'#FFD6BC';
}
function recordFields(p,kind,record){
  const tasks=projectTasks(p), stages=(key)=>[['','Nenhum'],...(p.data?.[key]||[]).map(v=>[v,v])];
  const fields=[...DEFS[kind].fields];
  if(kind==='task'){
    const byKey=new Map(fields.map(f=>[f.k,f]));
    return [
      byKey.get('title'),byKey.get('parent_id'),field('d.owner','Responsável'),
      byKey.get('status'),byKey.get('cat'),field('d.start','Data de início','date'),byKey.get('day'),
      byKey.get('d.fitMinutes'),byKey.get('d.fitEnergy'),byKey.get('d.category'),sel('d.phase','Fase',stages('phases')),
      field('d.ganttFrom','Hora de início','time'),field('d.ganttTo','Hora de término','time'),
      {...byKey.get('body'),label:'Descrição'},
      {...byKey.get('d.steps'),nohint:false,hint:'Subtarefas pequenas também contam. Adicione “+20” ao final de uma tarefa difícil para ganhar XP extra.'},
      {k:'d.requires',label:'Bloqueado por',type:'dependencies',options:tasks.filter(task=>task.id!==record?.id).map(task=>[task.id,task.title])},
      {k:'d.quickLinks',label:'Links (um por linha)',type:'lines',ph:'https://'},
      {k:'d.notes',label:'Notas',type:'textarea',rows:3},
      {k:'d.keyTask',label:'Tarefa-chave',type:'check'},
      {k:'d.timelineColorEnabled',label:'Personalizar cor da barra da Timeline (inclusive concluída)',type:'check'},
      {k:'d.timelineColor',label:'Cor da barra',type:'color',default:normalizeHexColor(record?.data?.timelineColor)||taskBarTone(p,record||{status:'todo'})},
      {k:'d.weight',label:'Peso no progresso do projeto',type:'number',min:1,default:1},
    ].filter(Boolean);
  }
  if(kind==='projectWait')fields.push(ref('d.task','Tarefa vinculada',tasks),ref('d.contact','Contato',items('contact')));
  if(kind==='projectJournal')fields.push(ref('d.task','Tarefa',tasks),sel('d.phase','Fase',stages('phases')),ref('d.document','Referência',linked(p,'clip')));
  return fields;
}
function projectNoteFields(){
  const projectOptions=items('project').map(project=>[project.id,project.title]);
  return [
    {...titleField('Título'),wide:true},
    sel('d.noteType','Tipo',Object.entries(NOTE_TYPES)),
    sel('d.project','Projeto',[['','Sem projeto'],...projectOptions]),
    {...sel('d.stage','Etapa',Object.entries(NOTE_STAGES)),render:false},
    {k:'body',label:'Conteúdo',type:'textarea',rows:10,wide:true,wikilinks:true,noteToolbar:true,stageKey:'d.stage',stageOptions:Object.entries(NOTE_STAGES),ph:'Escreva sua nota...'},
    {k:'d.summary',label:'Com minhas palavras',type:'textarea',rows:3,wide:true,ph:'Escreva seu resumo'},
    {k:'d.tags',label:'Etiquetas',type:'csv',wide:true,ph:'Separe por vírgulas'},
    {k:'d.noteColor',label:'Cor',type:'palette',options:NOTE_COLORS},
    {k:'d.pinned',label:'Fixar no topo',type:'check'},
  ];
}
function openProjectNote(p,n){
  const attrs=`data-id="${esc(n.id)}" data-project="${esc(p.id)}"`;
  const footer=`<div class="left">
      <button type="button" class="btn ghost" data-action="pj-note-modal-archive" ${attrs}>${icon('archive')} ${n.data?.archived?'Restaurar':'Arquivar'}</button>
      <button type="button" class="btn ghost" data-action="pj-note-modal-pin" ${attrs}>${icon('pin')} ${n.data?.pinned?'Desafixar':'Fixar'}</button>
    </div>
    <div class="right"><button type="button" class="btn solid" data-action="pj-note-modal-edit" ${attrs}>${icon('edit')} Editar</button></div>`;
  openModal(modalShell(n.title,noteReader(n,{project:p,modal:true}),footer),{size:'pj-note-editor'});
}
ACTIONS['pj-record']=b=>{
  const p=byId(b.dataset.id),kind=b.dataset.kind,r=byId(b.dataset.record);
  if(!p||!Object.hasOwn(DEFS,kind))return;
  if(kind==='zettel'&&r){openProjectNote(p,r);return;}
  const parent=['task','projectIdea','projectWait','projectJournal','projectLink','project'].includes(kind);
  const base=r||{kind,day:today(),...(parent?{parent_id:p.id}:{}),data:{project:p.id,...(kind==='projectWait'?{start:today()}: {})},...(kind==='task'?{status:'todo',cat:'med'}:{})};
  if(!r&&b.dataset.wait){const wait=byId(b.dataset.wait);base.title=wait.title;base.day=wait.day||today();base.data.wait=wait.id;base.data.appointmentType='lembrete';}
  if(kind==='zettel'){
    openEditor(kind,base,{fields:projectNoteFields(),title:'Nova nota',size:'pj-note-form'});
    return;
  }
  openEditor(kind,base,{fields:recordFields(p,kind,r),includePhotos:true});
};
ACTIONS['pj-note-modal-edit']=b=>{
  const project=byId(b.dataset.project),note=byId(b.dataset.id);
  if(project?.kind!=='project'||note?.kind!=='zettel')return;
  closeModal();
  openEditor('zettel',note,{fields:projectNoteFields(),title:'Editar nota',size:'pj-note-form pj-note-form-edit'});
};
const noteFormatSelections = new WeakMap();
document.addEventListener('pointerdown', event => {
  const button = event.target.closest?.('[data-action="pj-note-format"]');
  const form = button?.closest('form');
  const textarea = button?.dataset.target ? form?.elements.namedItem(button.dataset.target) : form?.elements.body;
  if (textarea) noteFormatSelections.set(textarea, { start: textarea.selectionStart, end: textarea.selectionEnd });
});
ACTIONS['pj-note-format']=button=>{
  const form=button.closest('form'),textarea=button.dataset.target ? form?.elements.namedItem(button.dataset.target) : form?.elements.body;
  if(!textarea)return;
  const selection=noteFormatSelections.get(textarea);
  noteFormatSelections.delete(textarea);
  const format=button.dataset.format,start=selection?.start??textarea.selectionStart,end=selection?.end??textarea.selectionEnd,value=textarea.value;
  if(format==='check'||format==='quote'){
    const lineStart=start===0?0:value.lastIndexOf('\n',start-1)+1;
    const prefix=format==='check'?'- [ ] ':'> ';
    textarea.setRangeText(prefix,lineStart,lineStart,'end');
    textarea.setSelectionRange(start+prefix.length,end+prefix.length);
  }else{
    const [before,after,placeholder]={
      bold:['**','**','texto'],highlight:['==','==','destaque'],
      wikilink:['[[',']]','nota'],tag:['#','','etiqueta'],
    }[format]||[];
    if(before===undefined)return;
    const selected=value.slice(start,end),content=selected||placeholder;
    textarea.setRangeText(`${before}${content}${after}`,start,end,'end');
    textarea.setSelectionRange(start+before.length,start+before.length+content.length);
  }
  textarea.focus();
  textarea.dispatchEvent(new Event('input',{bubbles:true}));
};
async function toggleProjectNoteState(button,key){
  const project=byId(button.dataset.project),note=byId(button.dataset.id);
  if(project?.kind!=='project'||note?.kind!=='zettel')return;
  try{
    await patch(note,{data:{[key]:!note.data?.[key]}});
    openProjectNote(project,byId(note.id));
  }catch(error){fail(error);}
}
ACTIONS['pj-note-modal-pin']=button=>toggleProjectNoteState(button,'pinned');
ACTIONS['pj-note-modal-archive']=button=>toggleProjectNoteState(button,'archived');
ACTIONS['pj-deps']=b=>{
  const t=byId(b.dataset.id),p=byId(t.parent_id);
  const choices=projectTasks(p).filter(x=>x.id!==t.id);
  openModal(modalShell('Dependências da tarefa',`<form data-form="pj-deps" data-id="${esc(t.id)}">${choices.map(x=>`<label class="field"><input type="checkbox" name="req" value="${esc(x.id)}" ${(t.data?.requires||[]).includes(x.id)?'checked':''}> ${esc(x.title)}</label>`).join('')||'<p>Nenhuma outra tarefa neste projeto.</p>'}<button class="btn solid">Salvar</button></form>`));
};
FORMS['pj-deps']=async f=>{
  const t=byId(f.dataset.id), ids=new FormData(f).getAll('req');
  if(hasDependencyCycle(t.id,ids)){toast('Uma tarefa não pode depender de si mesma, mesmo indiretamente.');return;}
  await patch(t,{data:{requires:ids}});closeModal();rerender();
};
ACTIONS['pj-step']=async b=>{
  const t=byId(b.dataset.id);const steps=(t.data?.steps||[]).map((s,i)=>i===Number(b.dataset.index)?{...(typeof s==='string'?{t:s}:s),done:!(typeof s==='string'?false:s.done)}:s);
  await patch(t,{data:{steps}});rerender();
};
ACTIONS['pj-step-color-reset']=async b=>{
  const t=byId(b.dataset.id),index=Number(b.dataset.index),steps=Array.isArray(t?.data?.steps)?[...t.data.steps]:[];
  if(!t||!Number.isInteger(index)||index<0||index>=steps.length){toast('Não foi possível atualizar a cor da subtarefa.',{error:true});return;}
  const raw=steps[index],step=typeof raw==='string'?{t:raw}:{...(raw||{})};
  delete step.timelineColor;
  steps[index]=step;
  try{await patch(t,{data:{steps}});rerender();}catch(error){fail(error);}
};
BINDS['pj-step-color']=async(el,type)=>{
  if(type!=='change')return;
  const t=byId(el.dataset.id),index=Number(el.dataset.index),steps=Array.isArray(t?.data?.steps)?[...t.data.steps]:[],color=normalizeHexColor(el.value);
  if(!t||!Number.isInteger(index)||index<0||index>=steps.length||!color){toast('Não foi possível atualizar a cor da subtarefa.',{error:true});rerender();return;}
  const raw=steps[index];
  steps[index]={...(typeof raw==='string'?{t:raw}:raw||{}),timelineColor:color};
  try{await patch(t,{data:{steps}});rerender();}catch(error){fail(error);rerender();}
};
ACTIONS['pj-up']=async b=>{
  const p=byId(b.dataset.id),kind=b.dataset.kind,list=ordered(p,kind),i=list.findIndex(r=>r.id===b.dataset.record);
  const next=i+(Number(b.dataset.direction)||-1);
  if(i<0||next<0||next>=list.length)return;
  [list[i],list[next]]=[list[next],list[i]];
  await patch(p,{data:{itemOrders:{...p.data?.itemOrders,[kind]:list.map(r=>r.id)}}});rerender();
};
function ordered(p,kind){
  const rank=new Map((p.data?.itemOrders?.[kind]||[]).map((id,i)=>[id,i]));
  return linked(p,kind).sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
}
const up=(p,r,direction=-1)=>btn('pj-up',direction<0?'↑':'↓',`${idAttr(p)} data-kind="${esc(r.kind)}" data-record="${esc(r.id)}" data-direction="${direction}" aria-label="Mover para ${direction<0?'cima':'baixo'}"`);
const doingTask=t=>!isDone(t)&&['doing','in_progress'].includes(t.status);
const overdueTask=t=>!isDone(t)&&t.day&&t.day<today();
const taskFilters={
  Pendentes:t=>!isDone(t),
  'A fazer':t=>!isDone(t)&&!doingTask(t),
  'Em andamento':doingTask,
  'Concluídas':isDone,
  Atrasadas:overdueTask,
  Bloqueadas:(t,p)=>!isDone(t)&&deps(p,t).length>0,
};
const taskViews=new Map();
const taskSorts=['Personalizada','Prazo','Prioridade','Nome'];
const taskLayouts=['Lista simples','Lista detalhada','Tabela compacta','Mini Kanban','Próximas ações'];
function projectTaskQuickAdd(p){
  return `<form class="pj-task-quick-add" data-form="pj-task-quick-add" ${idAttr(p)} autocomplete="off">
    <label class="sr-only" for="pj-task-quick-${esc(p.id)}">Nova tarefa</label>
    <input class="input" id="pj-task-quick-${esc(p.id)}" name="title" maxlength="300" required placeholder="Adicionar próxima tarefa">
    <button class="btn sm" aria-label="Adicionar tarefa">${icon('plus')}</button>
  </form>`;
}
FORMS['pj-task-quick-add']=async form=>{
  const title=form.elements.title.value.trim();
  if(!title)return;
  try{
    await save({kind:'task',parent_id:form.dataset.id,title:title.slice(0,300),status:'todo',cat:'med'});
    form.reset();
    rerender();
  }catch(error){fail(error);}
};
export function projectTasksView(p){
  const tasks=projectTasks(p);
  const completed=tasks.filter(isDone).length;
  const progress=Math.round(projectProgress(p)*100);
  const stageOrder=['backlog','doing','review','done'];
  const stageIndex=stageOrder.indexOf(p.status);
  const moveSteps=stageIndex<0?3:stageOrder.length-1-stageIndex;
  const notes=ordered(p,'zettel');
  const archived=Boolean(p.data?.archived);
  const noteCards=notes.map(note=>{
    const color=normalizeHexColor(note.data?.noteColor);
    const stage=Object.hasOwn(NOTE_STAGES,note.data?.stage)?note.data.stage:'captured';
    const stageIndex=Object.keys(NOTE_STAGES).indexOf(stage);
    const linkCount=new Set(linksIn(note.body)).size;
    return `<button type="button" class="pj-task-note-card" ${color?`style="--pj-note-color:${color}"`:''} data-action="pj-record" ${idAttr(p)} data-kind="zettel" data-record="${esc(note.id)}">
      <span class="pj-task-note-icon" aria-hidden="true">${icon('notePencil')}</span>
      <strong>${esc(note.title)}</strong>
      <span class="pj-task-note-foot">
        <span class="pj-task-note-layers" title="${esc(NOTE_STAGES[stage])}" aria-label="Camada ${stageIndex+1}">${Object.keys(NOTE_STAGES).map((_,i)=>`<i class="${i<=stageIndex?'on':''}"></i>`).join('')}</span>
        <span class="pj-task-note-links">${icon('link')} ${linkCount}</span>
      </span>
    </button>`;
  }).join('');
  return `<div class="pj-task-workspace">
    <section class="pj-task-project-card" style="--project-tone:${normalizeHexColor(p.data?.gradientStart)||'#F9C9DF'}">
      <div class="pj-task-project-copy">
        <small>PROJETO${p.data?.category?` · ${esc(p.data.category)}`:''}</small>
        <h2>${esc(p.title)}</h2>
      </div>
      <div class="pj-task-project-metric">
        <div class="pj-task-project-progress" role="img" aria-label="Projeto ${progress}% concluído"><strong>${progress}%</strong><span>FEITO</span></div>
        ${p.day?`<span class="pj-task-project-deadline">Prazo · ${esc(fmtShort(p.day))}</span>`:''}
      </div>
    </section>
    <div class="pj-task-project-actions" role="group" aria-label="Ações do projeto">
      <button type="button" class="btn sm ghost" data-action="proj-edit" ${idAttr(p)}>${icon('edit')} Editar</button>
      ${p.status==='done'?`<button type="button" class="btn sm ghost" disabled aria-pressed="true">${icon('check')} Projeto concluído</button>`:`<button type="button" class="btn sm ghost" data-action="pj-project-done" ${idAttr(p)}>${icon('check')} Concluir projeto</button>`}
      ${archived?`<button type="button" class="btn sm ghost" data-action="project-restore" ${idAttr(p)}>${icon('archive')} Restaurar</button>`:`<button type="button" class="btn sm ghost" data-action="project-archive" ${idAttr(p)}>${icon('archive')} Arquivar</button>`}
      <div class="pj-task-note-actions">
        ${btn('pj-record',`${icon('plus')} Nota`,`${idAttr(p)} data-kind="zettel"`)}
        ${btn('pj-link-record','Vincular nota existente',`${idAttr(p)} data-kind="zettel"`)}
      </div>
    </div>
    <div class="pj-task-layout grid-2">
      <section class="pj-workspace-card pj-pastel-panel pj-task-page">
        <header class="pj-task-section-head"><h3>${icon('check')} <em>Tarefas</em></h3><span class="pj-task-count">${completed}/${tasks.length}</span></header>
        ${taskPanel(p,{variant:'Lista simples',limit:Infinity,projectPage:true})}
      </section>
      <section class="pj-workspace-card pj-task-notes">
        <header class="pj-task-section-head"><h3>${icon('file')} <em>Notas</em></h3></header>
        ${noteCards?`<div class="pj-task-note-grid">${noteCards}</div>`:`<p class="pj-task-notes-empty">Nenhuma nota vinculada a este projeto.</p>`}
      </section>
    </div>
  </div>`;
}
ACTIONS['pj-project-done']=async button=>{
  const project=byId(button.dataset.id);
  if(project?.kind!=='project')return;
  try{await patch(project,{status:'done'});rerender();}
  catch(error){fail(error);}
};
ACTIONS['pj-task-filter']=button=>{
  const {id,value,scope=id}=button.dataset;
  taskViews.set(scope,{...taskViews.get(scope),filter:value,optionsOpen:true});
  rerender();
};
FORMS['pj-task-view']=form=>{
  const {query,sort,variant}=Object.fromEntries(new FormData(form));
  const id=form.dataset.scope||form.dataset.id;
  taskViews.set(id,{...taskViews.get(id),query:query.trim(),sort,variant,optionsOpen:true});
  rerender();
};
export function dependenciesPanel(p){
  const tasks=projectTasks(p), taskById=new Map(tasks.map(task=>[task.id,task]));
  const pairs=tasks.flatMap(task=>(Array.isArray(task.data?.requires)?[...new Set(task.data.requires)]:[])
    .map(id=>taskById.get(id)).filter(Boolean).map(required=>({task,required})));
  const released=pairs.filter(({required})=>isDone(required)).length;
  return `<div class="pj-tone-metrics"><div data-tone="1"><strong>${pairs.length}</strong><span>Relações</span></div><div data-tone="0"><strong>${released}</strong><span>Liberadas</span></div><div data-tone="2"><strong>${pairs.length-released}</strong><span>Aguardando</span></div></div>
  ${pairs.length?`<ul class="pj-dependency-list">${pairs.map(({task,required})=>`<li class="${isDone(required)?'is-released':'is-waiting'}"><span>${esc(required.title)} → <b>${esc(task.title)}</b></span>${btn('pj-deps','Editar',idAttr(task)+` aria-label="Editar dependências de ${esc(task.title)}"`)}</li>`).join('')}</ul>`:'<p>Nenhuma dependência vinculada.</p>'}`;
}
const blockTaskFilters=['Todas','A fazer','Em andamento','Concluídas','Atrasadas','Bloqueadas'];
const blockTaskVariants=['Lista simples','Lista detalhada','Checklist','Tabela compacta','Mini Kanban','Próximas ações'];
function taskBlockControls(p,tasks,look,categories){
  const scope=esc(look.viewKey);
  const attrs=`${idAttr(p)} data-scope="${scope}"`;
  return `<div class="pj-task-filters" aria-label="Filtrar por status">${blockTaskFilters.map(name=>{
    const count=name==='Todas'?tasks.length:tasks.filter(task=>taskFilters[name](task,p)).length;
    return btn('pj-task-filter',`${name} (${count})`,`${attrs} data-value="${name}" aria-pressed="${(look.filter||'Todas')===name}"`);
  }).join('')}</div>
  <form class="pj-task-controls" data-form="pj-task-view" ${attrs}>
    <input class="input" type="search" name="query" value="${esc(look.query||'')}" placeholder="Buscar tarefa…" aria-label="Buscar tarefa">
    <select class="input" name="sort" aria-label="Ordenar tarefas">${taskSorts.map(key=>opt(key,key,look.sort)).join('')}</select>
    <select class="input" name="variant" aria-label="Visualização das tarefas">${blockTaskVariants.map(key=>opt(key,key,look.variant)).join('')}</select>
    <button class="btn sm">Aplicar</button>
    ${add(p,'task','Adicionar tarefa')}
  </form>
  ${categories.size?`<div class="pj-task-categories" aria-label="Categorias de tarefas"><b>Categorias</b>
    ${[...categories].map(([key,label])=>btn('pj-task-category',esc(label),`${attrs} data-value="${esc(key)}" aria-pressed="${look.category===key}"`)).join('')}
  </div>`:''}`;
}
ACTIONS['pj-task-category']=button=>{
  const {scope,value}=button.dataset;
  const view=taskViews.get(scope)||{};
  taskViews.set(scope,{...view,category:view.category===value?'':value});
  rerender();
};
export function taskPanel(p,l={}){
  const tasks=ordered(p,'task');
  const viewKey=l.bentoCard?`bento:${p.id}:${l.cellId||'tasks'}`:'';
  if(viewKey)l={...l,...taskViews.get(viewKey),viewKey};
  let rows=tasks.slice();
  const variant=l.variant||'Lista simples';
  if(l.category)rows=rows.filter(task=>task.data?.category===l.category);
  if(Object.hasOwn(taskFilters,l.filter))rows=rows.filter(task=>taskFilters[l.filter](task,p));
  if(l.query){
    const normalize=value=>String(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR');
    const query=normalize(l.query);
    rows=rows.filter(task=>normalize(task.title+' '+(task.body||'')).includes(query));
  }
  if(l.period&&l.period!=='Todo o período'){
    const finish=addDays(today(),l.period==='Hoje'?0:l.period==='Próximos 7 dias'?6:29);
    rows=rows.filter(t=>taskDay(t)>=today()&&taskDay(t)<=finish);
  }
  const priorityRank={high:0,med:1,low:2};
  const deadline=t=>t.day||'9999-12-31';
  if(l.sort==='Prazo')rows.sort((a,b)=>deadline(a).localeCompare(deadline(b)));
  if(l.sort==='Nome')rows.sort((a,b)=>a.title.localeCompare(b.title));
  if(l.sort==='Prioridade')rows.sort((a,b)=>(priorityRank[a.cat]??1)-(priorityRank[b.cat]??1)||deadline(a).localeCompare(deadline(b)));
  if(variant==='Próximas ações'){
    rows=rows.filter(t=>!isDone(t)&&!deps(p,t).length).sort((a,b)=>(priorityRank[a.cat]??1)-(priorityRank[b.cat]??1)||deadline(a).localeCompare(deadline(b)));
  }
  const filteredCount=rows.length;
  rows=rows.slice(0,Number(l.limit)>0?Number(l.limit):8);
  const priorityLabel={high:'Alta',med:'Média',low:'Baixa'};
  const taskStatus=t=>isDone(t)?['Concluído','is-done']:['doing','in_progress'].includes(t.status)?['Em andamento','is-active']:['Pendente','is-pending'];
  const requiredTasks=t=>{
    const ids=Array.isArray(t.data?.requires)?t.data.requires:[];
    return projectTasks(p).filter(other=>ids.includes(other.id));
  };
  function taskSummary(t,bento=false){
    const done=isDone(t),day=taskDay(t),[status,statusClass]=taskStatus(t);
    const priority=priorityLabel[t.cat]||'Não definida';
    const category=['high','med','low'].includes(t.cat)?t.cat:'med';
    const blockers=deps(p,t);
    return `<li class="task pr-${category} ${done?'done':''} ${bento?'pj-bento-task-row':''}"><button class="tick" data-action="task-done" data-id="${esc(t.id)}" aria-pressed="${done}" aria-label="${done?'Marcar como pendente':'Concluir'}: ${esc(t.title)}">${icon('check')}</button><span class="task-t"><button class="link-plain" data-action="pj-record" data-id="${esc(p.id)}" data-kind="task" data-record="${esc(t.id)}">${esc(t.title)}</button><small>${day?`Prazo ${esc(fmtShort(day))}`:'Sem prazo definido'}</small></span><span class="pj-task-status ${statusClass}">${status}</span><span class="pj-task-priority is-${category}">Prioridade ${priority}</span>${blockers.length?'<span class="pj-task-blocked-tag">Bloqueada</span>':''}</li>`;
  }
  function taskDetails(t){
    const blockers=deps(p,t),prerequisites=requiredTasks(t),steps=t.data?.steps||[];
    const annotation=String(t.body||'').trim();
    const dependencyInfo=[
      prerequisites.length?`Dependências: ${prerequisites.map(r=>esc(r.title)).join(', ')}`:'',
      blockers.length?`Bloqueada por ${blockers.map(r=>esc(r.title)).join(', ')}`:'',
    ].filter(Boolean);
    return `${annotation?`<p>${esc(annotation)}</p>`:''}${steps.length?`<ul class="pj-task-steps">${steps.map((s,i)=>{const label=s.t||s;return `<li>${btn('pj-step',`<span class="pj-task-step-check" aria-hidden="true">${s.done?'✓':''}</span><span class="pj-task-step-label">${esc(label)}</span>`,`${idAttr(t)} data-index="${i}" aria-pressed="${!!s.done}" aria-label="${s.done?'Reabrir':'Concluir'} subtarefa: ${esc(label)}"`)}</li>`;}).join('')}</ul>`:''}${dependencyInfo.length?`<p class="pj-task-dependencies">${dependencyInfo.join(' · ')}</p>`:''}<div class="pj-task-actions">${edit(p,t)}${btn('pj-deps','Dependências',idAttr(t))}${up(p,t,-1)}${up(p,t,1)}</div>`;
  }
  function row(t,{open=false,bento=false}={}){
    const blockers=deps(p,t);
    const expandable=bento?'':`<details class="pj-task-expand" ${open?'open':''}><summary>Detalhes</summary>${taskDetails(t)}</details>`;
    return `<div class="pj-task-detail ${bento?'pj-bento-task-detail':''}"><ul class="tasks ${bento?'pj-bento-task-list':''}">${taskSummary(t,bento)}</ul>${blockers.length?`<small class="pj-task-blocked">Bloqueada por ${blockers.map(r=>esc(r.title)).join(', ')}</small>`:''}${expandable}</div>`;
  }
  const labels=planCategories();
  const categories=new Map(tasks.filter(t=>t.data?.category).map(t=>[t.data.category,labels[t.data.category]||t.data.category]));
  const showOwner=tasks.some(t=>t.data?.owner);
  function pastelTask(t){
    const done=isDone(t),blocked=!done&&deps(p,t).length>0,late=overdueTask(t);
    const [status,statusClass]=taskStatus(t);
    const tone=done?'done':blocked?'blocked':late?'late':doingTask(t)?'active':'pending';
    const priority=['high','med','low'].includes(t.cat)?t.cat:'med';
    const day=taskDay(t),progress=done?100:Math.round(stepPct(t)*100);
    const category=categories.get(t.data?.category);
    return `<li class="pj-pastel-task" data-tone="${tone}">
      <button type="button" class="tick" data-action="task-done" ${idAttr(t)} aria-pressed="${done}" aria-label="${done?'Marcar como pendente':'Concluir'}: ${esc(t.title)}">${icon('check')}</button>
      <div class="pj-pastel-task-name"><button type="button" class="link-plain" data-action="pj-record" ${idAttr(p)} data-kind="task" data-record="${esc(t.id)}">${esc(t.title)}</button>
        ${t.body?`<p>${esc(t.body)}</p>`:''}
        <div class="pj-pastel-task-tags">${category?`<span class="pj-pastel-task-category">${esc(category)}</span>`:''}
        <span class="pj-task-status ${statusClass}">${blocked?'Bloqueada':late?'Atrasada':status}</span></div>
      </div>
      ${showOwner?`<span class="pj-pastel-task-owner">${esc(t.data?.owner||'—')}</span>`:''}
      <span class="pj-task-priority is-${priority}">Prioridade ${priorityLabel[t.cat]||'não definida'}</span>
      <span class="pj-pastel-task-date">${day?`Prazo ${esc(fmtShort(day))}`:'—'}</span>
      <div class="pj-pastel-task-progress">${meter(progress/100,'c5','Progresso da tarefa')}<b>${progress}%</b>
        ${blocked?`<small>Bloqueada por ${deps(p,t).map(r=>esc(r.title)).join(', ')}</small>`:''}
      </div>
    </li>`;
  }
  function projectPageTaskRow(t){
    const done=isDone(t),[status,statusClass]=taskStatus(t),day=taskDay(t),priority=Boolean(t.data?.keyTask);
    return `<li class="pj-project-task-row ${done?'is-done':''}">
      <button type="button" class="tick" data-action="task-done" ${idAttr(t)} aria-pressed="${done}" aria-label="${done?'Marcar como pendente':'Concluir'}: ${esc(t.title)}">${icon('check')}</button>
      <div class="pj-project-task-info">
        <div class="pj-project-task-main">
          <button type="button" class="link-plain" data-action="pj-record" ${idAttr(p)} data-kind="task" data-record="${esc(t.id)}">${esc(t.title)}</button>
          <div class="pj-project-task-badges"><span class="pj-task-status ${statusClass}">${status}</span>${day?`<span class="pj-project-task-date">${icon('calendar')} ${esc(fmtShort(day))}</span>`:''}</div>
        </div>
        <span class="pj-project-task-project">${esc(p.title)}</span>
      </div>
      <button type="button" class="pj-project-task-star ${priority?'is-active':''}" data-action="pj-task-key" ${idAttr(t)} aria-label="${priority?'Remover':'Definir'} tarefa-chave" aria-pressed="${priority}">${icon('star')}</button>
    </li>`;
  }
  let body=rows.map(t=>row(t,{open:variant==='Lista detalhada',bento:l.bentoCard})).join('');
  if(l.projectPage&&variant==='Lista simples')body=rows.map(projectPageTaskRow).join('');
  if(variant==='Mini Kanban')body=`<div class="pj-mini-board">${[['Pendentes',t=>!isDone(t)&&!['doing','in_progress'].includes(t.status)],['Em andamento',t=>!isDone(t)&&['doing','in_progress'].includes(t.status)],['Concluídas',isDone]].map(([title,predicate])=>`<section class="pj-mini-board-column"><b>${title} · ${rows.filter(predicate).length}</b>${rows.filter(predicate).map(t=>row(t,{bento:l.bentoCard})).join('')||'<p class="small muted">Nenhuma tarefa.</p>'}</section>`).join('')}</div>`;
  if(variant==='Tabela compacta'){
    const detailsHeading=l.bentoCard?'':'<th>Detalhes</th>';
    body=`<div class="pj-task-table-wrap"><table class="tbl pj-task-table"><thead><tr><th>Tarefa</th><th>Prazo</th><th>Prioridade</th><th>Status</th>${detailsHeading}</tr></thead><tbody>${rows.map(t=>{const day=taskDay(t),[status,statusClass]=taskStatus(t),priority=priorityLabel[t.cat]||'Não definida',blockers=deps(p,t),detailsCell=l.bentoCard?'':`<td><details class="pj-task-expand"><summary>Abrir</summary>${taskDetails(t)}</details></td>`;return `<tr><td><button class="tick" data-action="task-done" data-id="${esc(t.id)}" aria-pressed="${isDone(t)}" aria-label="${isDone(t)?'Marcar como pendente':'Concluir'}: ${esc(t.title)}">${icon('check')}</button> <button class="link-plain" data-action="pj-record" data-id="${esc(p.id)}" data-kind="task" data-record="${esc(t.id)}">${esc(t.title)}</button>${blockers.length?'<small class="pj-task-blocked">Bloqueada</small>':''}</td><td>${day?esc(fmtShort(day)):'—'}</td><td>${priority}</td><td><span class="pj-task-status ${statusClass}">${status}</span></td>${detailsCell}</tr>`;}).join('')}</tbody></table></div>`;
  }
  if(variant==='Checklist')body=`<div class="pj-task-checklist">${rows.map(t=>row(t,{bento:l.bentoCard})).join('')}</div>`;
  if(l.bentoCard){
    const count=tasks.length;
    if(['Lista simples','Lista detalhada'].includes(variant)){
      body=`<div class="pj-pastel-task-board${showOwner?' has-owner':''}">
        <div class="pj-pastel-task-columns"><span></span><b>Tarefa</b>${showOwner?'<b>Responsável</b>':''}<b>Prioridade</b><b>Vencimento</b><b>Progresso</b></div>
        <ul>${rows.map(pastelTask).join('')}</ul>
      </div>`;
    }
    const empty=variant==='Próximas ações'?'Nenhuma tarefa executável sem bloqueios.':count?'Nenhuma tarefa corresponde aos filtros.':'Nenhuma tarefa neste projeto.';
    const content=rows.length?body:`<p class="small muted">${empty}</p>`;
    return `<section class="pj-workspace-card pj-bento-task-card"><div class="pj-bento-task-heading"><div><h3>Tarefas do projeto</h3><span>${count} ${count===1?'tarefa':'tarefas'}</span></div></div><div class="pj-bento-task-content" data-variant="${esc(variant)}">${taskBlockControls(p,tasks,{...l,variant},categories)}${content}</div>${filteredCount>rows.length?`<a class="pj-bento-task-more" href="${projUrl(p,'tasks')}">Ver todas as tarefas (${filteredCount})</a>`:''}</section>`;
  }
  if(l.projectPage&&variant==='Lista simples'){
    const empty=variant==='Próximas ações'?'Nenhuma tarefa executável sem bloqueios.':tasks.length?'Nenhuma tarefa corresponde aos filtros.':'Nenhuma tarefa neste projeto.';
    return `${rows.length?`<ul class="pj-project-task-list">${body}</ul>`:`<p class="pj-task-empty">${empty}</p>`}${projectTaskQuickAdd(p)}`;
  }
  return `${p.data?.nextAction?`<p><b>Próxima ação</b> ${esc(p.data.nextAction)}</p>`:''}${rows.length?body:'<p>Nenhuma tarefa nesta seleção.</p>'}${add(p,'task','Adicionar tarefa')}`;
}
ACTIONS['pj-task-key']=async button=>{
  const task=byId(button.dataset.id);
  if(task?.kind!=='task')return;
  try{await patch(task,{data:{keyTask:!task.data?.keyTask}});rerender();}
  catch(error){fail(error);}
};
export function focusPanel(p){
  const d=p.data||{};
  return `<strong>${esc(d.focus||'Defina o foco do projeto.')}</strong>${['weekPriority','outcome','focusNote'].map(k=>d[k]?`<p>${esc(d[k])}</p>`:'').join('')}<details><summary>Editar foco</summary><form data-form="pj-focus" ${idAttr(p)}><select name="period" aria-label="Período">${['Semanal','Diário','Personalizado'].map(v=>opt(v,v,d.focusPeriod)).join('')}</select>${[['focus','Objetivo atual'],['weekPriority','Prioridade da semana'],['outcome','Resultado esperado'],['focusNote','Anotação']].map(([k,label])=>`<label class="field">${label}<input name="${k}" class="input" value="${esc(d[k]||'')}"></label>`).join('')}<button class="btn sm">Salvar foco</button></form></details>`;
}
FORMS['pj-focus']=async f=>{const {period,...d}=Object.fromEntries(new FormData(f));await patch(byId(f.dataset.id),{data:{...d,focusPeriod:period}});rerender();};
function stageTasks(p,name){return projectTasks(p).filter(t=>t.data?.phase===name);}
const stageBtn=(p,name,label)=>btn('pj-stage',label,`${idAttr(p)} data-name="${esc(name)}"`);
export function stagePanel(p,mode){
  const values=p.data?.phases||[],done=p.data?.phaseStates||[];
  const pending=values.filter(v=>!done.includes(v));
  const selected=pending[0];
  const list=mode==='roadmap'?values:selected?[selected]:[];
  const body=list.map((name,index)=>{
    const d=detail(p,'phases',name),tasks=stageTasks(p,name),n=tasks.filter(isDone).length;
    const phaseIndex=values.indexOf(name),phaseNumber=phaseIndex+1;
    const status=done.includes(name)?'Concluída':d.blocked?'Bloqueada':d.end&&d.end<today()?'Atrasada':name===selected?'Atual':'Futura';
    const dates=d.start||d.end?`<small class="pj-stage-step-dates">${[d.start,d.end].filter(Boolean).map(day=>esc(fmtShort(day))).join(' → ')}</small>`:'';
    const next=mode==='phase'&&values[phaseIndex+1]?`<small class="pj-stage-step-next"><svg class="pj-target-icon" viewBox="0 0 32 32" aria-hidden="true"><circle cx="14" cy="18" r="11"/><circle cx="14" cy="18" r="6"/><circle cx="14" cy="18" r="1.5"/><path d="m14 18 12-12m-5 0h5v5"/></svg><span>Próxima etapa: ${esc(values[phaseIndex+1])}</span></small>`:'';
    const heading=mode==='phase'?'':`<div class="pj-stage-step-heading"><small>${index+1} de ${values.length} · ${status}</small>${stageBtn(p,name,'Detalhes')}</div>`;
    const count=mode==='phase'?`<small class="pj-stage-step-count">Etapa ${phaseNumber} de ${values.length}</small>`:'';
    const progress=done.includes(name)?1:tasks.length?n/tasks.length:0;
    const taskCount=tasks.length?`<small>${n}/${tasks.length} tarefas · ${tasks.length-n} restantes</small>`:'<small>Sem tarefas vinculadas</small>';
    const actions=mode==='roadmap'?`<div class="pj-stage-step-actions">${btn('project-phase-toggle',done.includes(name)?'Reabrir':'Concluir',idAttr(p)+` data-phase="${esc(name)}"`)}</div>`:'';
    return `<div class="pj-stage-step ${mode==='phase'?'pj-stage-step-featured':''}">${heading}<strong class="pj-stage-step-title">${esc(name)}</strong>${count}${d.body?`<p class="pj-stage-step-description">${esc(d.body)}</p>`:''}${dates}<div class="pj-stage-step-progress">${meter(progress,'c1',mode==='phase'?'Progresso da fase':'Progresso')}${taskCount}</div>${next}${mode==='phase'?stageBtn(p,name,'Detalhes da fase'):actions}</div>`;
  }).join('');
  return (body||`<p class="pj-phase-empty">${values.length?'Etapas concluídas.':'Nenhuma fase definida.'}</p>`)+(mode==='roadmap'||!values.length?stageBtn(p,'','Adicionar fase'):'');
}
export function roadmapPanel(p){
  const phases=p.data?.phases||[];
  const completedPhases=new Set(p.data?.phaseStates||[]);
  const currentPhase=phases.find(name=>!completedPhases.has(name));
  const taskMarkup=t=>{
    const done=isDone(t);
    return `<li class="pj-roadmap-bento-task ${done?'is-done':''}"><button class="tick" data-action="task-done" data-id="${esc(t.id)}" aria-pressed="${done}" aria-label="${done?'Marcar como pendente':'Concluir'}: ${esc(t.title)}">${icon('check')}</button><button class="link-plain" data-action="edit" data-id="${esc(t.id)}">${esc(t.title)}</button></li>`;
  };
  const phaseMarkup=(name,index)=>{
    const d=detail(p,'phases',name),tasks=stageTasks(p,name),done=completedPhases.has(name),current=name===currentPhase;
    const completed=tasks.filter(isDone).length,progress=done?100:tasks.length?Math.round(completed/tasks.length*100):0;
    const phaseLabel=done?`FASE ${String(index+1).padStart(2,'0')} · CONCLUÍDA`:d.blocked?`FASE ${String(index+1).padStart(2,'0')} · BLOQUEADA`:d.end&&d.end<today()?`FASE ${String(index+1).padStart(2,'0')} · ATRASADA`:current?'FASE ATUAL':`FASE ${String(index+1).padStart(2,'0')}`;
    const dates=d.start||d.end?`<small class="pj-roadmap-phase-dates">${[d.start,d.end].filter(Boolean).map(day=>esc(fmtShort(day))).join(' → ')}</small>`:'';
    const checklist=tasks.length?`<details class="pj-roadmap-checklist" ${current?'open':''}><summary>Checklist <span>${completed}/${tasks.length}</span></summary><ul class="tasks">${tasks.map(taskMarkup).join('')}</ul></details>`:'';
    return `<li class="pj-roadmap-bento-item pj-roadmap-bento-phase ${done?'is-done':''} ${current?'is-current':''} ${d.blocked?'is-blocked':''}"><span class="pj-roadmap-bento-node" aria-hidden="true">${done?icon('check'):index+1}</span><article class="pj-roadmap-bento-card"><header><small>${phaseLabel}</small>${stageBtn(p,name,'Detalhes')}</header><strong>${esc(name)}</strong>${d.body?`<p>${esc(d.body)}</p>`:''}${dates}<div class="pj-roadmap-progress" role="progressbar" aria-label="Progresso da fase ${esc(name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><span style="width:${progress}%"></span></div>${checklist}</article></li>`;
  };
  const entries=phases.map(phaseMarkup);
  return `<div class="pj-roadmap-bento"><ol class="pj-roadmap-bento-track">${entries.join('')}</ol>${phases.length?'':'<p class="pj-roadmap-empty">Nenhuma fase definida.</p>'}${stageBtn(p,'','Adicionar fase')}</div>`;
}
ACTIONS['pj-stage']=b=>{
  const p=byId(b.dataset.id),name=b.dataset.name,d=detail(p,'phases',name);
  openModal(modalShell(name||'Nova fase',`<form data-form="pj-stage" ${idAttr(p)} data-name="${esc(name)}" class="form-grid">
  <label class="field">Nome<input name="name" required value="${esc(name)}" ${name?'readonly':''}></label><label class="field">Descrição<textarea name="body">${esc(d.body||'')}</textarea></label>
  ${[['start','Início'],['end','Prazo']].map(([key,label])=>`<label class="field">${label}<input type="date" name="${key}" value="${esc(d[key]||'')}"></label>`).join('')}
  <label><input name="blocked" type="checkbox" ${d.blocked?'checked':''}> Bloqueada</label><label><input name="done" type="checkbox" ${(p.data?.phaseStates||[]).includes(name)?'checked':''}> Concluída</label>
  <div class="wide">${name?stageTasks(p,name).map(t=>`<span>${esc(t.title)} · ${isDone(t)?'Concluída':'Pendente'}</span>`).join('<br>'):''}</div><button class="btn solid">Salvar</button></form>`));
};
FORMS['pj-stage']=async f=>{
  const p=byId(f.dataset.id), {name,done,...detail}=Object.fromEntries(new FormData(f)), label=name.trim();
  if(!label||detail.start&&detail.end&&detail.end<detail.start){toast('Confira o nome e o período.');return;}
  if(!f.dataset.name&&(p.data?.phases||[]).includes(label)){toast('Essa fase já existe.');return;}
  const completed=new Set(p.data?.phaseStates||[]);if(done)completed.add(label);else completed.delete(label);
  await patch(p,{data:{phases:[...new Set([...(p.data?.phases||[]),label])],phaseStates:[...completed],stageDetails:{...p.data?.stageDetails,phases:{...p.data?.stageDetails?.phases,[label]:detail}}}});closeModal();rerender();
};
const safeLink=v=>/^(https?:\/\/|#\/)/i.test(v||'');
function waitDetails(r) {
  const resolved=r.status==='done';
  const status=resolved?'Resolvida':r.day&&r.day<today()?'Em atraso':'Em espera';
  const since=r.data?.start?fmtShort(r.data.start):'';
  const elapsed=since&&!resolved?` · ${Math.max(0,daysBetween(r.data.start,today()))} dias`:'';
  const related=[r.data?.owner||byId(r.data?.contact)?.title,byId(r.data?.task)?.title].filter(Boolean);
  return `<div class="pj-wait-meta">
    <span class="pj-wait-status${resolved?' is-resolved':''}">${status}</span>
    ${since?`<small>Desde ${esc(since)}${elapsed}</small>`:''}
    ${r.day?`<small>Prazo: ${esc(fmtShort(r.day))}</small>`:''}
    ${related.map(title=>`<small>${esc(title)}</small>`).join('')}
  </div>${btn('pj-wait-toggle',resolved?'Reabrir':'Resolver pendência',idAttr(r))}`;
}
const ideaConversions=[['task','Tarefa','calendar'],['projectJournal','Nota','book']];
export function ideaQuickActions(){
  return `<form class="pj-ideas-quick" data-form="pj-ideas-batch">
    <h4>Ações rápidas</h4>
    ${ideaConversions.map(([kind,label,glyph])=>`<button type="submit" name="operation" value="${kind}" disabled>${icon(glyph)} Converter em ${label.toLowerCase()}</button>`).join('')}
    <select aria-label="Mover para categoria" name="category" disabled><option value="">Mover de categoria</option>${PROJECT_IDEA_CATEGORIES.map(({value})=>opt(value,value)).join('')}</select>
    <button type="submit" name="operation" value="move" disabled>Mover selecionadas</button>
    <button type="submit" name="operation" value="archive" disabled>Arquivar selecionadas</button>
  </form>`;
}
BINDS['pj-idea-select']=(input,event)=>{
  if(event!=='change')return;
  const card=input.closest('.pj-ideas-card');
  const hasSelection=Boolean(card.querySelector('.pj-idea-select:checked'));
  card.querySelectorAll('.pj-ideas-quick :is(button,select)').forEach(control=>{ control.disabled=!hasSelection; });
};
FORMS['pj-ideas-batch']=async (form,event)=>{
  const operation=event.submitter?.value,category=form.elements.category.value;
  if(operation==='move'&&!category){toast('Escolha a categoria de destino.');return;}
  if(!['move','archive','task','projectJournal'].includes(operation))return;
  for(const input of form.closest('.pj-ideas-card').querySelectorAll('.pj-idea-select:checked')){
    const idea=byId(input.value);
    if(idea?.kind!=='projectIdea')continue;
    if(operation==='move')await patch(idea,{cat:category});
    else if(operation==='archive')await patch(idea,{data:{archived:true}});
    else await convertProjectRecord(idea,operation);
  }
  rerender();
};
function ideaFooter(p,r){
  return `<footer class="pj-idea-footer">
    <form data-form="pj-convert" ${idAttr(r)}>${ideaConversions.map(([kind,label,glyph])=>`<button type="submit" name="target" value="${kind}" aria-label="Converter em ${label.toLowerCase()}">${icon(glyph)} ${label}</button>`).join('')}</form>
    <details class="pj-idea-options"><summary aria-label="Mais opções da ideia">•••</summary><div class="pj-idea-menu">
    ${edit(p,r)}${up(p,r)}${btn('pj-idea-toggle',r.data?.done?'Reabrir ideia':'Concluir ideia',idAttr(r))}<form data-form="pj-convert" ${idAttr(r)}><select name="target" aria-label="Outras conversões">
    ${[['project','Subprojeto'],['clip','Referência'],['zettel','Knowledge']].map(([kind,label])=>opt(kind,label)).join('')}</select><button class="btn sm">Converter</button></form>
    ${btn('pj-dismiss','Arquivar ideia',idAttr(r))}</div></details>
  </footer>`;
}
function ideaPhotos(r){
  const photos=photosOf(r.id).filter(photo=>photo.mime?.startsWith('image/')).slice(0,3);
  return photos.length?`<div class="pj-idea-photos">${photos.map(photo=>img(photo,{alt:photo.caption||r.title,ratio:false})).join('')}</div>`:'';
}
export function stream(p,kind,look={}){
  const titles={projectIdea:'+ Adicionar uma ideia',projectWait:'Registrar pendência',projectLink:'Adicionar atalho',projectJournal:'Nova entrada'};
  const list=ordered(p,kind);
  if(kind==='projectJournal'){
    list.push(...projectTasks(p).filter(t=>isDone(t)&&t.data?.doneOn).map(task=>({title:task.title,day:task.data.doneOn,automatic:true})));
    list.sort((a,b)=>String(b.day||'').localeCompare(a.day||''));
  }
  const legacy={projectIdea:p.data?.brainDump,projectWait:(p.data?.waitingFor||[]).join('\n'),projectJournal:p.data?.journal};
  let body=list.map(r=>{
    if(r.automatic) return `<div class="pj-record pj-journal-automatic"><small>Automático · ${esc(fmtShort(r.day))}</small><strong>${esc(r.title)}</strong><small>Tarefa concluída</small></div>`;
    return `<div class="pj-record ${kind==='projectIdea'?`pj-idea-row${r.data?.done?' is-done':''}`:''}" ${kind==='projectIdea'?`data-category="${esc(r.cat||'')}" data-tone="${PROJECT_IDEA_CATEGORIES.find(category=>category.value===r.cat)?.tone||'note'}"`:''} ${kind==='projectLink'?`draggable="true" data-pj-link="${esc(r.id)}" data-project="${esc(p.id)}"`:''}>
    <strong>${kind==='projectIdea'?`<span class="pj-idea-title">${esc(r.title)}</span>`:kind==='projectLink'&&safeLink(r.data?.href)?`<a title="${esc(r.title)}" href="${esc(r.data.href)}" style="--link-color:${/^#[0-9a-f]{6}$/i.test(r.data.color)?r.data.color:'#F6C8DC'}">${esc(r.data.symbol||'↗')} ${esc(r.title)}</a>`:esc(r.title)}</strong>
    ${kind==='projectIdea'&&r.cat?`<small class="pj-idea-category">${icon(({idea:"sun",improvement:"gear",inspiration:"image",problem:"warning",note:"notePencil",future:"clock"})[PROJECT_IDEA_CATEGORIES.find(category=>category.value===r.cat)?.tone]||"tag")} ${esc(r.cat)}</small>`:''}
    ${r.day&&kind!=='projectWait'?`<small class="${kind==='projectIdea'?'pj-idea-date':''}">${kind==='projectIdea'?'<span aria-hidden="true">◷</span> ':''}${esc(fmtShort(r.day))}</small>`:''}${r.body?`<p>${esc(r.body)}</p>`:''}
    ${kind==='projectWait'?waitDetails(r):''}
    ${kind==='projectJournal'?`<small>${[r.cat,r.data?.phase,byId(r.data?.task)?.title,byId(r.data?.document)?.title].filter(Boolean).map(esc).join(' · ')}</small>`:''}
    ${kind==='projectIdea'?`<button type="button" class="pj-idea-open" data-action="pj-record" data-id="${esc(p.id)}" data-kind="projectIdea" data-record="${esc(r.id)}" aria-label="Abrir ideia: ${esc(r.title)}">↗</button>`:''}
    ${kind==='projectIdea'?`<input class="pj-idea-select" type="checkbox" data-bind="pj-idea-select" value="${esc(r.id)}" aria-label="Selecionar ideia: ${esc(r.title)}">`+ideaPhotos(r)+ideaFooter(p,r):''}
    ${kind==='projectIdea'?'':`<details><summary>Opções</summary>${edit(p,r)}${up(p,r)}
    ${kind==='projectWait'?`<form data-form="pj-convert" ${idAttr(r)}><select name="target" aria-label="Converter em"><option value="task">Tarefa</option></select><button class="btn sm">Converter</button></form>`:''}
    ${kind==='projectWait'?btn('pj-record','Adicionar lembrete',idAttr(p)+` data-kind="block" data-wait="${esc(r.id)}"`):''}</details>`}</div>`;
  }).join('');
  if(legacy[kind])body+=`<p class="pj-journal">${esc(legacy[kind])}</p>`;
  if(kind==='projectLink')body+=(p.data?.quickLinks||[]).filter(safeLink).map(v=>`<a href="${esc(v)}">Acessar link</a>`).join('<br>');
  if(kind==='projectWait')body+=projectTasks(p).filter(t=>!isDone(t)&&deps(p,t).length).map(t=>`<p>${esc(t.title)} · aguarda ${deps(p,t).map(r=>esc(r.title)).join(', ')}</p>`).join('');
  const empty=kind==='projectIdea'?'<p class="pj-ideas-empty">Sua próxima ideia pode começar aqui.</p>':'<p>Nenhum registro.</p>';
  return `<div class="pj-stream" data-view="${esc(look.variant||'Lista')}">${body||empty}</div>${look.hideAdd?'':add(p,kind,titles[kind])}`;

}
ACTIONS['pj-wait-toggle']=async button=>{
  const record=byId(button.dataset.id);
  if(record?.kind!=='projectWait')return;
  await patch(record,{status:record.status==='done'?'open':'done'});
  rerender();
};
ACTIONS['pj-idea-toggle']=async b=>{
  const idea=byId(b.dataset.id);
  if(!idea||idea.kind!=='projectIdea'){toast('Não foi possível atualizar essa ideia.',{error:true});return;}
  await patch(idea,{data:{done:!idea.data?.done}});
  rerender();
};
const normalizeIdeaSearch=value=>value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu,'').trim();
function filterIdeas(card) {
  const filter=card.querySelector('[data-action="pj-ideas-filter"][aria-pressed="true"]');
  const category=filter?.dataset.category||'';
  const uncategorized=filter?.dataset.uncategorized==='true';
  const query=normalizeIdeaSearch(card.querySelector('.pj-ideas-search').value);
  const rows=[...card.querySelectorAll('.pj-idea-row')];
  for(const row of rows){
    const categoryMatches=uncategorized?!row.dataset.category:!category||row.dataset.category===category;
    const searchable=[row.querySelector('.pj-idea-title').textContent,row.dataset.category,row.querySelector(':scope > p')?.textContent].join(' ');
    row.hidden=!categoryMatches||!normalizeIdeaSearch(searchable).includes(query);
  }
  const empty=card.querySelector('[data-search-empty]');
  empty.hidden=!(query||category||uncategorized)||rows.some(row=>!row.hidden);
  const stream=card.querySelector('.pj-ideas-main .pj-stream');
  stream.hidden=!empty.hidden;
}
BINDS['pj-ideas-search']=(input,event)=>{
  if(event==='input')filterIdeas(input.closest('.pj-ideas-card'));
};
ACTIONS['pj-ideas-filter']=b=>{
  const card=b.closest('.pj-ideas-card');
  if(!card)return;
  card.querySelectorAll('[data-action="pj-ideas-filter"]').forEach(filter=>filter.setAttribute('aria-pressed',String(filter===b)));
  filterIdeas(card);
};
ACTIONS['pj-ideas-sidebar']=b=>{
  const card=b.closest('.pj-ideas-card');
  if(!card)return;
  const hidden=card.classList.toggle('is-categories-hidden');
  b.setAttribute('aria-expanded',String(!hidden));
};
ACTIONS['pj-ideas-view']=b=>{
  const card=b.closest('.pj-ideas-card');
  if(!card)return;
  card.classList.toggle('is-grid-view',b.dataset.view==='grid');
  card.querySelectorAll('[data-action="pj-ideas-view"]').forEach(button=>button.setAttribute('aria-pressed',String(button===b)));
};
ACTIONS['pj-dismiss']=async b=>{await patch(byId(b.dataset.id),{data:{archived:true}});rerender();};
async function convertProjectRecord(record,kind){
  const project=record&&byId(record.data?.project||record.parent_id);
  if(!project||!['projectIdea','projectWait'].includes(record.kind))return;
  if(!['task','projectJournal','project','clip','zettel'].includes(kind))return;
  await patch(record,{kind,parent_id:['clip','zettel'].includes(kind)?null:project.id,status:kind==='task'?'todo':kind==='project'?'backlog':null,cat:kind==='task'?'med':null,data:{project:project.id}});
}
FORMS['pj-convert']=async (form,event)=>{
  const kind=event?.submitter?.name==='target'?event.submitter.value:form.elements.target.value;
  await convertProjectRecord(byId(form.dataset.id),kind);
  rerender();
};
export function moduleList(p,kind){
  const list=linked(p,kind),financial=kind==='txn';
  const total=financial?list.reduce((s,t)=>s+(t.status==='in'?1:-1)*(Number(t.amount)||0),0):0;
  return `${financial?`<p>Saldo · ${esc(money(total))}</p>`:''}${list.map(r=>`<div class="pj-record">${esc(r.title)} ${financial?esc(money(r.amount)):''} ${edit(p,r)}</div>`).join('')||'<p>Nenhum registro vinculado.</p>'}${add(p,kind,'Adicionar '+DEFS[kind].label.toLowerCase())} ${['txn','study','clip','zettel','block','flash','contact','habit'].includes(kind)?btn('pj-link-record','Vincular existente',idAttr(p)+` data-kind="${kind}"`):''}`;
}
const ganttPeriods=new Map();
const collapsedGanttTasks=new Set();
function ganttState(p){return ganttPeriods.get(p.id)||{start:addDays(today(),-3),span:14};}
const ganttTaskKey=(projectId,taskId)=>`${projectId}\u0000${taskId}`;
ACTIONS['pj-gantt-toggle']=b=>{
  const key=ganttTaskKey(b.dataset.id,b.dataset.record);
  if(collapsedGanttTasks.has(key))collapsedGanttTasks.delete(key);else collapsedGanttTasks.add(key);
  rerender();
};
ACTIONS['pj-gantt-nav']=b=>{
  const p=byId(b.dataset.id),s=ganttState(p);
  ganttPeriods.set(p.id,{...s,start:addDays(s.start,Number(b.dataset.v)*s.span)});rerender();
};
BINDS['pj-scale']=(el,type)=>{if(type==='change'){const p=byId(el.dataset.id);ganttPeriods.set(p.id,{...ganttState(p),span:Number(el.value)});rerender();}};
function activities(p){
  const rows=projectTasks(p).filter(t=>!t.data?.hideTimeline).map(t=>{
    const start=t.data?.start||t.day,end=t.day||start;
    const subtasks=(t.data?.steps||[]).map((raw,index)=>{
      const step=typeof raw==='string'?{t:raw}:raw||{},stepStart=step.start||start;
      return {index,title:step.t||'',done:!!step.done,timelineColor:normalizeHexColor(step.timelineColor),start:stepStart,end:step.end||stepStart||end};
    }).filter(step=>step.title);
    return {id:t.id,k:'task',title:t.title,start,end,done:isDone(t),status:t.status,timelineColor:t.data?.timelineColorEnabled?normalizeHexColor(t.data?.timelineColor):null,progress:isDone(t)?100:Math.round(stepPct(t)*100),deps:deps(p,t).map(x=>x.title).join(', '),subtasks};
  });
  for(const name of p.data?.phases||[]){
    const d=detail(p,'phases',name),phaseTasks=stageTasks(p,name),done=(p.data?.phaseStates||[]).includes(name);
    rows.push({id:name,k:'phases',title:name,start:d.start||d.end,end:d.end||d.start,done,progress:done?100:phaseTasks.length?Math.round(phaseTasks.filter(isDone).length/phaseTasks.length*100):0});
  }
  return rows.filter(r=>r.start&&r.end);
}
export function gantt(p,full=false){
  const s=ganttState(p),end=addDays(s.start,s.span-1),now=daysBetween(s.start,today())*100/s.span;
  const projectTaskList=projectTasks(p);
  const progress=projectTaskList.length?Math.round(projectTaskList.filter(isDone).length/projectTaskList.length*100):0;
  const rows=activities(p).filter(r=>r.end>=s.start&&r.start<=end);
  const tickCount=s.span<=14?s.span:Math.ceil(s.span/7);
  const ticks=Array.from({length:tickCount},(_,index)=>{
    const offset=Math.floor(index*s.span/tickCount),day=addDays(s.start,offset);
    const label=s.span<=14?String(Number(day.slice(8,10))):fmtShort(day);
    return `<span class="pj-gantt-tick">${esc(label)}</span>`;
  }).join('');
  const tools=`<div class="pj-gantt-tools">${btn('pj-gantt-nav','‹',idAttr(p)+' data-v="-1" aria-label="Período anterior"')}<small>${esc(fmtShort(s.start))} – ${esc(fmtShort(end))}</small>${btn('pj-gantt-nav','›',idAttr(p)+' data-v="1" aria-label="Próximo período"')}<select data-bind="pj-scale" ${idAttr(p)} aria-label="Escala">${[7,14,30,90].map(n=>opt(String(n),n+' dias',String(s.span))).join('')}</select></div>`;
  const progressBar=full?`<div class="pj-gantt-project-progress"><small>Progresso do projeto</small><div class="pj-gantt-track pj-gantt-progress-track" role="progressbar" aria-label="Progresso do projeto" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-valuetext="${progress}% concluído"><span class="pj-gantt-progress-fill" style="width:${progress}%"></span></div><b>${progress}%</b></div>`:'';
  return `<div class="pj-gantt" ${idAttr(p)}>${tools}${progressBar}
  <div class="pj-gantt-sheet" role="table" aria-label="Cronograma do projeto"><div class="pj-gantt-row pj-gantt-head" role="row"><div class="pj-gantt-label" role="columnheader"><strong>Etapas e tarefas</strong><small>${esc(fmtShort(s.start))} – ${esc(fmtShort(end))}</small></div><div class="pj-gantt-track pj-gantt-ticks" style="--cell:${100/s.span}%" role="columnheader">${ticks}</div></div>
  ${rows.map(r=>{
    const left=Math.max(0,daysBetween(s.start,r.start)),right=Math.min(s.span,daysBetween(s.start,r.end)+1);
    const tone=r.k==='task'?r.timelineColor||taskBarTone(p,r):r.done?'#8FD4A4':'#FFD6BC';
    const kind=r.k==='phases'?'Fase':'Tarefa',duration=daysBetween(r.start,r.end)+1;
    const editButton=r.k==='task'
      ?`<button type="button" class="pj-gantt-edit" data-action="pj-record" ${idAttr(p)} data-kind="task" data-record="${esc(r.id)}" aria-label="Editar tarefa: ${esc(r.title)}" title="Editar tarefa">${icon('edit')}</button>`
      :`<button type="button" class="pj-gantt-edit" data-action="pj-stage" ${idAttr(p)} data-name="${esc(r.id)}" aria-label="Editar fase: ${esc(r.title)}" title="Editar fase">${icon('edit')}</button>`;
    const taskKey=ganttTaskKey(p.id,r.id),collapsed=collapsedGanttTasks.has(taskKey);
    const subtaskId=`pj-gantt-subtasks-${p.id}-${r.id}`;
    const toggle=r.subtasks?.length
      ?`<button type="button" class="pj-gantt-subtask-toggle" data-action="pj-gantt-toggle" ${idAttr(p)} data-record="${esc(r.id)}" aria-expanded="${!collapsed}" aria-controls="${esc(subtaskId)}" aria-label="${collapsed?'Mostrar':'Ocultar'} subtarefas de ${esc(r.title)}" title="${collapsed?'Mostrar':'Ocultar'} subtarefas">${collapsed?'▸':'▾'}</button>`
      :r.k==='task'?'<span class="pj-gantt-subtask-toggle is-static" title="Sem subtarefas" role="img" aria-label="Sem subtarefas">▸</span>':'';
    const labelTitle=r.k==='task'
      ?`<div class="pj-gantt-label-title">${toggle}<strong title="${esc(r.title)}">${esc(r.title)}</strong></div>`
      :`<strong title="${esc(r.title)}"><span aria-hidden="true">▾</span>${esc(r.title)}</strong>`;
    const row=`<div class="pj-gantt-row ${r.k==='phases'?'is-phase':'is-task'}" role="row"><div class="pj-gantt-label" role="rowheader"><div class="pj-gantt-label-heading">${labelTitle}${editButton}</div><small>${kind} · ${esc(fmtShort(r.start))} – ${esc(fmtShort(r.end))} · ${duration}d</small>${r.deps?`<small>Depende de ${esc(r.deps)}</small>`:''}</div><div class="pj-gantt-track" style="--today:${now}%;--cell:${100/s.span}%" role="cell"><i class="pj-gantt-today" style="left:${now}%" aria-hidden="true"></i><div class="pj-gantt-bar" role="group" tabindex="0" aria-label="${esc(r.title)}: ${r.progress}% concluído; arraste para mover, puxe as extremidades para redimensionar; use as setas para mover" style="left:${left*100/s.span}%;width:${Math.max(1,right-left)*100/s.span}%;--bar:${tone}" data-kind="${r.k}" data-key="${esc(r.id)}" data-resize-start="${r.start>=s.start}" data-resize-end="${r.end<=end}"><span class="pj-gantt-bar-fill" style="width:${r.progress}%"></span><span class="pj-gantt-bar-name">${esc(r.title)}</span><span class="pj-gantt-bar-percent">${r.progress}%</span></div></div></div>`;
    const subtasks=r.subtasks?.length?`<div id="${esc(subtaskId)}" class="pj-gantt-subtasks" role="rowgroup" ${collapsed?'hidden':''}>${r.subtasks.map(step=>{
      const stepLeft=Math.max(0,daysBetween(s.start,step.start)),stepRight=Math.min(s.span,daysBetween(s.start,step.end)+1),stepTone=step.timelineColor||(step.done?'#8FD4A4':'#FFD6BC');
      const resetColor=step.timelineColor?`<button type="button" class="pj-gantt-subtask-color-reset" data-action="pj-step-color-reset" ${idAttr({id:r.id})} data-index="${step.index}" aria-label="Usar cor automática na subtarefa ${esc(step.title)}" title="Usar cor automática">↺</button>`:'';
      return `<div class="pj-gantt-row pj-gantt-subtask-row" role="row"><div class="pj-gantt-label pj-gantt-subtask-label" role="rowheader"><button type="button" class="pj-gantt-subtask-check" data-action="pj-step" ${idAttr({id:r.id})} data-index="${step.index}" aria-pressed="${step.done}" aria-label="${step.done?'Reabrir':'Concluir'} subtarefa: ${esc(step.title)}">${step.done?'☑':'□'}</button><span>${esc(step.title)}</span>${resetColor}</div><div class="pj-gantt-track" style="--today:${now}%;--cell:${100/s.span}%" role="cell"><i class="pj-gantt-today" style="left:${now}%" aria-hidden="true"></i><div class="pj-gantt-subtask-bar" role="group" tabindex="0" aria-label="Subtarefa ${esc(step.title)}: ${step.done?'concluída':'pendente'}; clique ou pressione Enter/Espaço para personalizar a cor; arraste para mover e puxe as extremidades para redimensionar" title="Clique para personalizar a cor" style="left:${stepLeft*100/s.span}%;width:${Math.max(1,stepRight-stepLeft)*100/s.span}%;--bar:${stepTone}" data-kind="subtask" data-key="${esc(r.id)}" data-index="${step.index}" data-resize-start="${step.start>=s.start}" data-resize-end="${step.end<=end}"><span class="pj-gantt-subtask-bar-name">${esc(step.title)}</span></div></div></div>`;
    }).join('')}</div>`:'';
    return row+subtasks;
  }).join('')||'<p>Nenhuma atividade com data neste período.</p>'}
  </div>
  ${full?'<div class="pj-gantt-legend"><span><i class="pj-gantt-legend-today"></i>Hoje</span><span><i style="background:#8FD4A4"></i>Concluído</span><span><i style="background:#D8C9E8"></i>Em andamento</span><span><i style="background:#FFD6BC"></i>Planejado</span><span><i style="background:#FFF1AD"></i>Aguardando</span></div>':''}
  ${full?add(p,'task','Agendar tarefa'):''}</div>`;
}
hooks.after.push(()=>{
 for(const bar of document.querySelectorAll('.pj-gantt .pj-gantt-bar, .pj-gantt .pj-gantt-subtask-bar')){
  const box=bar.closest('.pj-gantt'),track=bar.parentElement,p=byId(box.dataset.id),s=ganttState(p),end=addDays(s.start,s.span-1);
  const task=activities(p).find(r=>r.id===bar.dataset.key&&r.k==='task');
  const row=bar.dataset.kind==='subtask'
    ?task?.subtasks.find(step=>step.index===Number(bar.dataset.index))&&{...task.subtasks.find(step=>step.index===Number(bar.dataset.index)),k:'subtask',taskId:task.id}
    :activities(p).find(r=>r.id===bar.dataset.key&&r.k===bar.dataset.kind);
  if(!row)continue;
  let mode='move',changed=0;
  const cellWidth=()=>Math.max(1,track.clientWidth/s.span);
  const duration=()=>daysBetween(row.start,row.end)+1;
  const visibleDuration=()=>Math.max(1,Math.min(s.span,daysBetween(s.start,row.end)+1)-Math.max(0,daysBetween(s.start,row.start)));
  widgetHandle(bar,event=>{
    changed=0;
    mode='move';
    if(event){
      const rect=bar.getBoundingClientRect(),edge=Math.min(10,rect.width/3);
      if(bar.dataset.resizeStart==='true'&&event.clientX<=rect.left+edge)mode='resize-start';
      else if(bar.dataset.resizeEnd==='true'&&event.clientX>=rect.right-edge)mode='resize-end';
    }
    return dx=>{
      const delta=Math.round(dx/cellWidth());
      if(mode==='move'){
        changed=delta;
        bar.style.transform=`translateX(${changed*cellWidth()}px)`;
      }else if(mode==='resize-start'){
        changed=Math.min(delta,duration()-1);
        bar.style.transform=`translateX(${changed*cellWidth()}px)`;
        bar.style.width=Math.max(1,visibleDuration()-changed)*100/s.span+'%';
      }else{
        changed=Math.max(delta,1-duration());
        bar.style.width=Math.max(1,visibleDuration()+changed)*100/s.span+'%';
      }
    };
  },async()=>{
    if(!changed)return;
    const start=mode==='move'||mode==='resize-start'?addDays(row.start,changed):row.start;
    const finish=mode==='move'||mode==='resize-end'?addDays(row.end,changed):row.end;
    const nextEnd=finish<start?start:finish;
    try{
      if(row.k==='task')await patch(byId(row.id),{day:nextEnd,data:{start}});
      else if(row.k==='subtask'){
        const task=byId(row.taskId),steps=[...(task.data?.steps||[])],current=steps[row.index];
        steps[row.index]={...(typeof current==='string'?{t:current}:current),start,end:nextEnd};
        await patch(task,{data:{steps}});
      }
      else{const live=byId(p.id),all=live.data?.stageDetails||{};await patch(live,{data:{stageDetails:{...all,[row.k]:{...all[row.k],[row.id]:{...detail(live,row.k,row.id),start,end:nextEnd}}}}});}
      rerender();
    }catch(error){fail(error);rerender();}
  },()=>true,{block:track,enabled:()=>true,step:()=>[cellWidth(),1]});
  if(bar.dataset.kind==='subtask'){
    const openColorPicker=()=>{
      const picker=document.createElement('input'),rect=bar.getBoundingClientRect();
      picker.type='color';
      picker.value=normalizeHexColor(bar.style.getPropertyValue('--bar'))||'#FFD6BC';
      picker.dataset.bind='pj-step-color';
      picker.dataset.id=bar.dataset.key;
      picker.dataset.index=bar.dataset.index;
      picker.setAttribute('aria-hidden','true');
      picker.tabIndex=-1;
      Object.assign(picker.style,{position:'fixed',left:`${rect.left}px`,top:`${rect.top}px`,width:'1px',height:'1px',padding:'0',border:'0',opacity:'0',pointerEvents:'none'});
      const removePicker=()=>picker.remove();
      picker.addEventListener('change',()=>setTimeout(removePicker,0),{once:true});
      picker.addEventListener('cancel',removePicker,{once:true});
      document.body.append(picker);
      try{if(typeof picker.showPicker==='function')picker.showPicker();else picker.click();}catch(error){removePicker();throw error;}
    };
    let pointerStart=null,pointerMoved=false,pointerReset;
    bar.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      clearTimeout(pointerReset);
      pointerStart={x:event.clientX,y:event.clientY};
      pointerMoved=false;
    });
    bar.addEventListener('pointermove',event=>{
      if(pointerStart&&Math.abs(event.clientX-pointerStart.x)+Math.abs(event.clientY-pointerStart.y)>3)pointerMoved=true;
    });
    const endPointer=()=>{
      pointerStart=null;
      if(pointerMoved)pointerReset=setTimeout(()=>{pointerMoved=false;},0);
    };
    bar.addEventListener('pointerup',endPointer);
    bar.addEventListener('pointercancel',endPointer);
    bar.addEventListener('click',()=>{
      if(pointerMoved){pointerMoved=false;return;}
      try{openColorPicker();}catch(error){fail(error);}
    });
    bar.addEventListener('keydown',event=>{
      if(event.key!=='Enter'&&event.key!==' ')return;
      event.preventDefault();
      try{openColorPicker();}catch(error){fail(error);}
    });
  }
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
