import { S, esc, ACTIONS, FORMS, BINDS, hooks, rerender, toast, openModal, modalShell, closeModal } from '../core.js';
import { byId, patch, normalizeHexColor } from '../kinds.js';
import { D, saveData } from './common.js?v=knowledge-library-removed-v1';
import { photosOf, img } from '../photos.js';
import { widgetHandle } from './home.js?v=home-widget-direct-drag-v26';

const defaultGeometry = {
  progress:[1,1,12,3], phase:[4,1,3,2], focus:[7,1,6,2],
  tasks:[1,3,7,4], roadmap:[8,3,3,4], waiting:[11,3,2,2], ideas:[11,5,2,2],
  timeline:[1,7,6,3], links:[7,7,3,3], journal:[10,7,3,3],
};
const legacyProgressGeometry = [1,1,3,2];
export const templateTypes = {
  Universal:Object.keys(defaultGeometry),
  Estudos:['progress','countdown','time','calendar','reviews','performance','errors','flash','materials'],
  Desenvolvimento:['progress','phase','version','kanban','roadmap','bugs','changelog','links'],
  Eventos:['countdown','budget','checklist','vendors','expenses','calendar','moodboard','contacts','files'],
  Criativo:['moodboard','gallery','progress','palette','ideas','tasks','refs','typography','files'],
  Viagens:['countdown','budget','map','itinerary','reservations','checklist','files','expenses','gallery'],
  'Metas pessoais':['progress','vision','action','habits','achievements','reflections','journal','goals'],
  'Em branco':[],
};
const clamp = (v,min,max) => Math.max(min,Math.min(max,Math.round(Number(v)||min)));
const validColor = x => normalizeHexColor(x) || '';
const tones={progress:'#FFFCF7',phase:'#C9EEDB',focus:'#FFF1AD',ideas:'#FFD6BC',timeline:'#fffcf7'};
const defaultHeadingSize=type=>['progress','phase','tasks'].includes(type)?27:23;
const overlap = (a,b) => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h;
export function pack(input) {
  const placed = [];
  for (const original of input) {
    const look=original.look||{};
    const w=clamp(original.w,clamp(look.minW||1,1,12),clamp(look.maxW||12,1,12));
    const h=clamp(original.h,clamp(look.minH||1,1,12),clamp(look.maxH||12,1,12));
    const cell = {...original,w,h,x:clamp(original.x,1,13-w),y:clamp(original.y,1,512)};
    while (placed.some(other => overlap(cell,other))) {
      if (++cell.x+w>13) { cell.x=1; cell.y++; }
    }
    placed.push(cell);
  }
  return placed;
}
function makeCells(keys, geometric = false) {
  return pack(keys.map((type,index) => {
    const [x,y,w,h] = defaultGeometry[type] || [1,1,3,2];
    return {id:'block-'+index, type,x:geometric?x:1,y:geometric?y:1,w,h};
  }));
}
function resetCell(cell, occupied) {
  const [defaultX,defaultY,w,h] = defaultGeometry[cell.type] || [1,1,3,2];
  const free = (x,y) => !occupied.some(other => overlap({x,y,w,h},other));
  if (free(defaultX,defaultY)) return {id:cell.id,type:cell.type,x:defaultX,y:defaultY,w,h};
  const maxY = Math.max(defaultY,...occupied.map(other => other.y+other.h));
  for (let y=defaultY;y<=maxY;y++) {
    for (let x=1;x<=13-w;x++) if (free(x,y)) return {id:cell.id,type:cell.type,x,y,w,h};
  }
  for (let y=1;y<defaultY;y++) {
    for (let x=1;x<=13-w;x++) if (free(x,y)) return {id:cell.id,type:cell.type,x,y,w,h};
  }
  return {id:cell.id,type:cell.type,x:1,y:maxY,w,h};
}
const withoutMilestoneBlocks = cells => Array.isArray(cells)
  ? cells.filter(cell => !['milestone','release'].includes(typeof cell === 'string' ? cell : cell.type))
  : [];
export function readLayout(p, keys) {
  if (Array.isArray(p.data?.bento?.cells)) {
    const cells=withoutMilestoneBlocks(p.data.bento.cells);
    const progress=cells.find(c=>c.type==='progress');
    const isLegacyDefault=progress&&progress.x===legacyProgressGeometry[0]&&progress.y===legacyProgressGeometry[1]&&progress.w===legacyProgressGeometry[2]&&progress.h===legacyProgressGeometry[3];
    const migrated=isLegacyDefault?pack(cells.map(c=>c.type==='progress'?{...c,x:1,y:1,w:12,h:3}:c)):cells;
    return {...p.data.bento,cells:migrated};
  }
  const name = p.data?.dashboardTemplate;
  const custom=(D().projectDashboardTemplates||[]).find(t=>t.name===name);
  if(custom)return {template:name,cells:structuredClone(withoutMilestoneBlocks(custom.cells))};
  return {template:name || 'Universal',cells:makeCells(name && templateTypes[name] ? templateTypes[name] : keys,!Array.isArray(p.data?.blockOrder))};
}
export function reconcileBlocks(layout, keys) {
  const keep = layout.cells.filter(c => keys.includes(c.type));
  const additions = makeCells(keys.filter(k=>!keep.some(c=>c.type===k))).map(c=>({...c,id:crypto.randomUUID()}));
  return {...layout,cells:pack([...keep,...additions])};
}
const sessions = new Map();
let current;
function state() { return sessions.get(current); }
function change(next) {
  const session=state();
  if (!session) return;
  session.undo.push(session.layout);
  session.redo=[];
  session.layout=next;
  rerender();
}
function setCells(cells) {change({...state().layout,cells});}
const button = (action,label,extra='') => `<button type="button" class="btn sm" data-action="bento-${action}" ${extra}>${label}</button>`;
const route = (id,tab) => `#/career?tab=projects&project=${encodeURIComponent(id)}&projectTab=${tab}`;
export const bentoEditing = id => sessions.has(id);
export function bentoEditButton(p,keys) {
  rendered.set(p.id,readLayout(p,keys));
  return `<button class="btn sm" data-action="bento-edit" data-id="${esc(p.id)}">${bentoEditing(p.id)?'Salvar layout':'Editar layout'}</button>`;
}
ACTIONS['bento-edit']=async b=>{
  const id=b.dataset.id, session=sessions.get(id);
  if (session) {
    await patch(byId(id),{data:{bento:session.layout}});
    sessions.delete(id);
  } else {
    if (!rendered.has(id)) return;
    sessions.set(id,{layout:structuredClone(rendered.get(id)),undo:[],redo:[],selected:new Set()});
  }
  location.hash=route(id,'overview');rerender();
};
const rendered=new Map();
ACTIONS['bento-cancel']=()=>{sessions.delete(current);rerender();};
for(const [action,other] of [['undo','redo'],['redo','undo']]) ACTIONS['bento-'+action]=()=>{
  const s=state();if(!s[action].length)return;
  s[other].push(s.layout);s.layout=s[action].pop();rerender();
};
const templateOptions=()=>({...templateTypes,...Object.fromEntries((D().projectDashboardTemplates||[]).map(t=>[t.name,withoutMilestoneBlocks(t.cells)]))});
const styleKeys=['bg','gradient','border','shadow','radius','padding','thickness','offset','align','borderStyle','font','fontSize','opacity','transparent','hideTitle','mobile','variant'];
const portableStyleKeys=styleKeys.filter(key=>key!=='variant');
const legacyStyleDefaults={radius:'0',padding:'16',thickness:'1',offset:'4',align:'left',borderStyle:'solid',font:'Tema',opacity:'100',mobile:'Automática'};
const legacyStyleKeys=Object.keys(legacyStyleDefaults);
const variantDefaults={tasks:'Lista simples',roadmap:'Vertical',links:'Lista'};
const isLegacyStyleSnapshot=cell=>legacyStyleKeys.every(key=>Object.hasOwn(cell.look||{},key));
const hasPortableStyle=cell=>{
  if(cell.styleVersion>=1||isLegacyStyleSnapshot(cell))return true;
  return portableStyleKeys.some(key=>{
    const look=cell.look||{},value=look[key];
    if(!Object.hasOwn(look,key))return false;
    if(['bg','gradient','border','shadow'].includes(key))return Boolean(validColor(value));
    if(key==='transparent'||key==='hideTitle')return value===true||value==='true'||value==='on';
    return Object.hasOwn(legacyStyleDefaults,key)?String(value)!==legacyStyleDefaults[key]:Boolean(value);
  });
};
const hasStyleFor=(cell,type)=>hasPortableStyle(cell)||(cell.type===type&&Object.hasOwn(cell.look||{},'variant')&&cell.look.variant!==variantDefaults[cell.type]);
const styleModelsFor=type=>[
  ...(Array.isArray(D().projectBlockTemplates)?D().projectBlockTemplates:[])
    .filter(model=>hasStyleFor(model,type))
    .map(model=>({value:`block:${model.id}`,label:`Bloco · ${model.name}`})),
  ...(Array.isArray(D().projectDashboardTemplates)?D().projectDashboardTemplates:[])
    .filter(model=>Array.isArray(model.cells)&&model.cells.some(cell=>cell&&typeof cell==='object'&&hasStyleFor(cell,type)))
    .map(model=>({value:`dashboard:${model.name}`,label:`Dashboard · ${model.name}`})),
];
export function applyTemplateStyle(cells,cellId,template) {
  const target=cells.find(cell=>cell.id===cellId);
  const sources=template?.type?[template]:Array.isArray(template?.cells)?template.cells.filter(cell=>typeof cell==='object'):[];
  const source=target&&(sources.find(cell=>cell.type===target.type&&hasStyleFor(cell,target.type))||sources.find(hasPortableStyle));
  if(!target||!source||!hasStyleFor(source,target.type))return null;
  const look={...(target.look||{})},sourceLook=styleLookFromTemplate(source);
  for(const key of styleKeys)if(key!=='variant'||source.type===target.type)delete look[key];
  for(const key of styleKeys)if((key!=='variant'||source.type===target.type)&&Object.hasOwn(sourceLook,key))look[key]=sourceLook[key];
  return cells.map(cell=>cell.id===cellId?{...cell,look}:cell);
}
function validateStyleLook(look) {
  for(const key of ['bg','gradient','border','shadow'])if(look[key]&&!validColor(look[key])){toast('Confira as cores em HEX.');return false;}
  if(look.fontSize!==undefined&&(!Number.isFinite(Number(look.fontSize))||Number(look.fontSize)<10||Number(look.fontSize)>48)){toast('O tamanho do título deve estar entre 10 e 48 px.');return false;}
  if(Number(look.minW)>Number(look.maxW)||Number(look.minH)>Number(look.maxH)){toast('Confira as dimensões mínimas e máximas.');return false;}
  return true;
}
function styleLookFromCell(cell) {
  const l=cell.look||{},timeline=cell.type==='timeline',progressModel=cell.type==='progress'||cell.type==='phase';
  const look={
    bg:validColor(l.bg)||tones[cell.type]||'#FFFCF7',
    border:validColor(l.border)||'#252231',
    shadow:validColor(l.shadow)||(progressModel?'#F5C6E5':'#FFD7F7'),
    radius:Number(l.radius??0),
    padding:Number(l.padding??(progressModel?32:16)),
    thickness:Number(l.thickness??(timeline?1.5:progressModel?2:1)),
    offset:Number(l.offset??(timeline?6:progressModel?8:4)),
    align:['left','center','right'].includes(l.align)?l.align:'left',
    borderStyle:['solid','dashed','dotted','none'].includes(l.borderStyle)?l.borderStyle:'solid',
    font:['Editorial','Sem serifa','Monoespaçada'].includes(l.font)?l.font:'Tema',
    fontSize:clamp(l.fontSize??defaultHeadingSize(cell.type),10,48),
    opacity:clamp(l.opacity??100,20,100),
    mobile:['Automática','Linha inteira','Meia linha'].includes(l.mobile)?l.mobile:'Automática',
  };
  if(validColor(l.gradient))look.gradient=validColor(l.gradient);
  if(l.transparent===true||l.transparent==='true'||l.transparent==='on')look.transparent=true;
  if(l.hideTitle===true||l.hideTitle==='true'||l.hideTitle==='on')look.hideTitle=true;
  if(l.variant)look.variant=l.variant;
  return look;
}
function styleLookFromTemplate(cell) {
  const look={...(cell.look||{})};
  if(!cell.styleVersion&&isLegacyStyleSnapshot(cell)){
    for(const [key,value] of Object.entries(legacyStyleDefaults))if(String(look[key])===value)delete look[key];
    if(look.variant===variantDefaults[cell.type])delete look.variant;
  }
  return styleLookFromCell({...cell,look});
}
ACTIONS['bento-template']=b=>{
  const name=b.closest('.bento-tools').querySelector('select').value;
  const spec=templateOptions()[name];
  if(!Array.isArray(spec))return;
  change({template:name,cells:spec.some(x=>typeof x==='object')?structuredClone(spec):makeCells(spec,name==='Universal')});
};
ACTIONS['bento-apply-style-template']=b=>{
  const form=b.closest('form[data-form="bento-style"]'),selection=form?.elements.styleTemplate.value||'';
  const [scope,...parts]=selection.split(':'),key=parts.join(':');
  const template=scope==='block'
    ?(D().projectBlockTemplates||[]).find(item=>item.id===key)
    :scope==='dashboard'?(D().projectDashboardTemplates||[]).find(item=>item.name===key):null;
  if(!template){toast('Selecione um modelo salvo.');return;}
  const cells=applyTemplateStyle(state().layout.cells,b.dataset.cell,template);
  if(!cells){toast('O modelo não tem estilo personalizado salvo para este bloco.');return;}
  change({...state().layout,cells});
  closeModal();
  toast('Estilo aplicado ao bloco.');
};
ACTIONS['bento-save-block-template']=async b=>{
  const form=b.closest('form[data-form="bento-style"]'),cell=state().layout.cells.find(item=>item.id===b.dataset.cell);
  if(!form||!cell)return;
  const name=form.elements.blockTemplateName.value.trim();
  if(!name){toast('Dê um nome ao modelo do bloco.');return;}
  const templates=Array.isArray(D().projectBlockTemplates)?D().projectBlockTemplates:[];
  if(templates.some(model=>String(model.name).trim().toLowerCase()===name.toLowerCase())){toast('Já existe um modelo de bloco com esse nome.');return;}
  const values=Object.fromEntries(new FormData(form));
  if(!validateStyleLook(values))return;
  const look=styleLookFromCell({type:cell.type,look:values});
  await saveData({projectBlockTemplates:[...templates,{id:crypto.randomUUID(),name,type:cell.type,styleVersion:2,look}]});
  closeModal();
  toast('Modelo de bloco salvo.');
  rerender();
};
FORMS['bento-save-template']=async f=>{
  const name=f.elements.title.value.trim();
  if(!name || Object.hasOwn(templateOptions(),name)) {toast('Escolha um nome único.');return;}
  const cells=state().layout.cells.map(({id,type,x,y,w,h,look={},locked})=>{
    const {photo,...visual}=look;
    return {id,type,x,y,w,h,look:visual,locked};
  });
  await saveData({projectDashboardTemplates:[...(D().projectDashboardTemplates||[]),{name,cells}]});
  toast('Modelo salvo.');rerender();
};
BINDS['bento-select']=(el,type)=>{
  if(type!=='change')return;
  const set=state().selected;
  if(el.checked)set.add(el.value);else set.delete(el.value);
};
ACTIONS['bento-op']=b=>{
  const s=state(), selected=s.selected;
  const targets=b.dataset.cell?new Set([b.dataset.cell]):selected;
  if(!targets.size){toast('Selecione um bloco.');return;}
  const op=b.dataset.v,cells=s.layout.cells;
  if(op==='remove')setCells(cells.filter(c=>!targets.has(c.id)||c.locked));
  if(op==='lock')setCells(cells.map(c=>targets.has(c.id)?{...c,locked:!c.locked}:c));
  if(op==='copy')setCells(pack([...cells,...cells.filter(c=>targets.has(c.id)).map(c=>({...structuredClone(c),id:crypto.randomUUID(),locked:false,y:c.y+c.h}))]));
};
const option=(v,label,active)=>`<option value="${esc(v)}" ${v===active?'selected':''}>${esc(label)}</option>`;
const variants=['Lista simples','Lista detalhada','Checklist','Mini Kanban','Tabela compacta','Próximas ações'];
ACTIONS['bento-style']=b=>{
  const c=state().layout.cells.find(c=>c.id===b.dataset.cell); if(!c)return;
  const l=c.look||{};
  const styleModels=styleModelsFor(c.type);
  const styleTemplateControl=`<label class="field">Modelo de estilo<select class="input" name="styleTemplate" ${styleModels.length?'':'disabled'}>${option('','Escolha um modelo','')}${styleModels.map(model=>option(model.value,model.label,'')).join('')}</select></label><button type="button" class="btn" data-action="bento-apply-style-template" data-cell="${esc(c.id)}" ${styleModels.length?'':'disabled'}>Aplicar estilo ao bloco</button>${styleModels.length?'':'<small class="muted">Salve um bloco como modelo para disponibilizar estilos.</small>'}`;
  const saveBlockTemplateControl=`<label class="field">Nome do modelo do bloco<input class="input" type="text" name="blockTemplateName" maxlength="60" placeholder="Ex.: tarefas rosa"></label><button type="button" class="btn" data-action="bento-save-block-template" data-cell="${esc(c.id)}">Salvar bloco como modelo</button>`;
  const field=(k,label,type,val,attrs='')=>`<label class="field">${label}<input class="input" type="${type}" name="${k}" value="${esc(String(val??''))}" ${attrs}></label>`;
  const select=(k,label,options)=>`<label class="field">${label}<select class="input" name="${k}">${options.map(v=>option(v,v,l[k])).join('')}</select></label>`;
  openModal(modalShell('Configurar bloco',`<form class="form-grid" data-form="bento-style" data-cell="${esc(c.id)}">
    ${styleTemplateControl}
    ${saveBlockTemplateControl}
    ${field('title','Título','text',l.title)}${field('bg','Fundo (HEX)','text',l.bg)}${field('gradient','Fim do degradê (HEX)','text',l.gradient)}
    ${field('border','Borda (HEX)','text',l.border)}${field('shadow','Sombra (HEX)','text',l.shadow)}${field('radius','Raio (px)','number',l.radius??0,'min="0" max="48"')}
    ${field('padding','Padding (px)','number',l.padding??(c.type==='progress'||c.type==='phase'?32:16),'min="0" max="64"')}${field('thickness','Espessura (px)','number',l.thickness??(c.type==='timeline'?1.5:c.type==='progress'||c.type==='phase'?2:1),'min="0" max="8" step="0.5"')}
    ${field('offset','Sombra (px)','number',l.offset??(c.type==='timeline'?6:c.type==='progress'||c.type==='phase'?8:4),'min="0" max="16"')}${select('align','Alinhamento',['left','center','right'])}
    ${select('borderStyle','Estilo da borda',['solid','dashed','dotted','none'])}
    ${select('font','Tipografia',['Tema','Editorial','Sem serifa','Monoespaçada'])}${field('fontSize','Tamanho do título (px)','number',l.fontSize??defaultHeadingSize(c.type),'min="10" max="48"')}
    ${field('opacity','Opacidade (%)','number',l.opacity??100,'min="20" max="100"')}
    <label class="field">Imagem de fundo<select name="photo">${option('','Nenhuma',l.photo)}${photosOf(current).map((p,i)=>option(p.id,p.caption||'Imagem '+(i+1),l.photo)).join('')}</select></label>
    ${select('mobile','Largura no iPad',['Automática','Linha inteira','Meia linha'])}
    ${c.type==='charts'?select('source','Fonte de dados',['Tarefas','Finanças']):''}
    ${field('minW','Largura mínima','number',l.minW??1,'min="1" max="12"')}${field('maxW','Largura máxima','number',l.maxW??12,'min="1" max="12"')}
    ${field('minH','Altura mínima','number',l.minH??1,'min="1" max="12"')}${field('maxH','Altura máxima','number',l.maxH??12,'min="1" max="12"')}
    <label><input type="checkbox" name="pinPosition" ${l.pinPosition?'checked':''}> Fixar posição</label><label><input name="pinSize" type="checkbox" ${l.pinSize?'checked':''}> Fixar dimensões</label>
    ${c.type==='links'?select('variant','Visualização',['Lista','Botões','Ícones','Cards']):''}
    ${c.type==='roadmap'?select('variant','Orientação',['Vertical','Horizontal']):''}
    ${c.type==='tasks'?select('variant','Visualização',variants)+select('filter','Filtrar',['Todas','Pendentes','Concluídas','Atrasadas','Bloqueadas'])+select('sort','Ordenação',['Personalizada','Prazo','Prioridade','Nome'])+select('period','Período',['Todo o período','Hoje','Próximos 7 dias','Próximos 30 dias'])+field('limit','Limite de tarefas','number',l.limit??8,'min="1" max="100"'):''}
    <label><input type="checkbox" name="transparent" ${l.transparent?'checked':''}> Fundo transparente</label>
    <label><input type="checkbox" name="hideTitle" ${l.hideTitle?'checked':''}> Ocultar título</label>
    ${['x','y','w','h'].map((k,i)=>field(k,['Coluna','Linha','Largura','Altura'][i],'number',c[k],c.locked?'disabled':'min="1"')).join('')}
    <button class="btn solid">Aplicar ao bloco</button></form>`));
};
FORMS['bento-style']=f=>{
  const values=Object.fromEntries(new FormData(f)), key=f.dataset.cell;
  const {x,y,w,h,styleTemplate,blockTemplateName,...look}=values, cells=state().layout.cells;
  if(!validateStyleLook(look))return;
  const candidate=cells.map(c=>c.id===key?{...c,...(c.locked||c.look?.pinPosition?{}:{x,y}),...(c.locked||c.look?.pinSize?{}:{w,h}),look}:c);
  const next=pack([...candidate.filter(c=>c.locked),...candidate.filter(c=>!c.locked&&c.id===key),...candidate.filter(c=>!c.locked&&c.id!==key)]);
  closeModal();setCells(next);
};
export function handleBentoCellClick(event) {
  const cell=event.target.closest?.('.bento-cell');
  if(!cell||!event.currentTarget.contains(cell)||event.target.closest?.('button,a,input,select,textarea,label,form,summary,[data-action],[data-bind],[contenteditable="true"],.pj-gantt-bar'))return;
  ACTIONS['bento-style']({dataset:{cell:cell.dataset.cell}});
}
function style(c) {
  const l=c.look||{}, timeline=c.type==='timeline', progressModel=c.type==='progress'||c.type==='phase';
  const bg=validColor(l.bg)||tones[c.type]||'#FFFCF7';
  const fill=l.transparent?'transparent':validColor(l.gradient)?`linear-gradient(145deg,${bg},${validColor(l.gradient)})`:bg;
  const font=({'Editorial':'Georgia,serif','Sem serifa':'Arial,sans-serif','Monoespaçada':'monospace'})[l.font]||'inherit';
  const padding=Math.round((l.padding??(progressModel?32:16))*.75),radius=l.radius??0,thickness=l.thickness??(timeline?1.5:progressModel?2:1),offset=l.offset??(timeline?6:progressModel?8:4);
  const shadow=validColor(l.shadow)||(progressModel?'#F5C6E5':'#FFD7F7');
  return `--font:${font};--bento-title-size:${clamp(l.fontSize??defaultHeadingSize(c.type),10,48)}px;--opacity:${clamp(l.opacity??100,20,100)/100};--x:${c.x};--y:${c.y};--w:${c.w};--h:${c.h};--fill:${fill};--edge:${validColor(l.border)||'#252231'};--shadow:${shadow};--pad:${clamp(padding,0,64)}px;--radius:${clamp(radius,0,48)}px;--thick:${l.thickness==null&&timeline?1.5:clamp(thickness,0,8)}px;--offset:${clamp(offset,0,16)}px;--borderstyle:${['solid','dashed','dotted','none'].includes(l.borderStyle)?l.borderStyle:'solid'};text-align:${['left','center','right'].includes(l.align)?l.align:'left'}`;
}
export function bentoGrid(p,keys,renderBlock,labels) {
  current=p.id;
  const s=state(), layout=s?.layout||readLayout(p,keys);
  rendered.set(current,layout);
  const op=(v,label,id='')=>button('op',label,`data-v="${v}" data-cell="${esc(id)}"`);
  const tools=s?`<div class="bento-tools"><a class="btn sm" href="${route(p.id,'library')}">Adicionar blocos</a>${button('undo','Desfazer',s.undo.length?'':'disabled')}${button('redo','Refazer',s.redo.length?'':'disabled')}${op('copy','Duplicar')}${op('remove','Remover')}${op('lock','Bloquear / desbloquear')}<select aria-label="Modelo de dashboard">${Object.keys(templateOptions()).map(k=>option(k,k,layout.template)).join('')}</select>${button('template','Aplicar modelo')}${button('reset','Restaurar padrão')}${button('cancel','Cancelar')}<details><summary>Salvar como modelo</summary><form data-form="bento-save-template"><input class="input" name="title" placeholder="Nome do modelo" required><button class="btn sm">Salvar modelo</button></form></details></div>`:'';
  return `${tools}<div class="bento-grid ${s?'editing':''}" data-project="${esc(p.id)}">${layout.cells.map(c=>{
    const l=c.look||{};
    const bgPhoto=photosOf(p.id).find(photo=>photo.id===l.photo);
    const movable=s&&!c.locked&&!l.pinPosition;
    const resizeHandle=s&&(!c.locked&&!l.pinSize||c.type==='progress')?`<button type="button" class="bento-resize-handle" data-gesture="size" aria-label="Redimensionar bloco" title="Arraste ou use as setas para redimensionar"></button>`:'';
    const selector=s?`<input aria-label="Selecionar ${esc(labels[c.type]||c.type)}" type="checkbox" value="${esc(c.id)}" data-bind="bento-select" ${s.selected.has(c.id)?'checked':''}>`:'';
    return `<article class="bento-cell ${movable?'is-movable':''} ${l.hideTitle?'no-title':''} ${l.title?'renamed':''}" data-mobile="${esc(l.mobile||'')}" data-type="${esc(c.type)}" data-cell="${esc(c.id)}" style="${style(c)}">${bgPhoto?img(bgPhoto,{cls:'bento-photo'}):''}${l.title&&!l.hideTitle?`<h3>${esc(l.title)}</h3>`:''}${renderBlock(c.type,l)}${selector}${resizeHandle}</article>`;
  }).join('')}</div>${layout.cells.length?'':`<a class="btn" href="${route(p.id,'library')}">Adicionar primeiro bloco</a>`}`;
}
ACTIONS['bento-reset']=()=>{
  const s=state();
  if(!s)return;
  const selected=s.layout.cells.filter(cell=>s.selected.has(cell.id));
  if(!selected.length){toast('Selecione os blocos para restaurar o padrão.');return;}
  const occupied=s.layout.cells.filter(cell=>!s.selected.has(cell.id));
  const restored=new Map();
  for(const cell of selected){
    const reset=resetCell(cell,occupied);
    occupied.push(reset);
    restored.set(cell.id,reset);
  }
  change({...s.layout,cells:s.layout.cells.map(cell=>restored.get(cell.id)||cell)});
  toast('Padrão restaurado nos blocos selecionados.');
};
hooks.after.push(()=>{
  const grid=document.querySelector('.bento-grid.editing');if(!grid)return;
  grid.addEventListener('click',handleBentoCellClick);
  const step=()=>[(grid.clientWidth+16)/12,grid.querySelector('.bento-cell').getBoundingClientRect().height/Math.max(1,state().layout.cells[0].h)+8];
  const attachGesture=(cell,gesture,handle=cell)=>{
    const id=cell.dataset.cell;
    let next;
    const begin=()=>{
      const cells=state().layout.cells, origin=cells.find(c=>c.id===id);
      return (dx,dy)=>{
        const [sx,sy]=step(), x=Math.round(dx/sx),y=Math.round(dy/sy);
        const candidate=gesture==='size'?{...origin,w:clamp(origin.w+x,1,13-origin.x),h:clamp(origin.h+y,1,12)}:{...origin,x:clamp(origin.x+x,1,13-origin.w),y:clamp(origin.y+y,1,512)};
        const selected=state().selected;
        const companions=gesture==='move'&&selected.has(id)?cells.filter(c=>selected.has(c.id)&&c.id!==id&&!c.locked&&!c.look?.pinPosition):[];
        const moved=[candidate,...companions.map(c=>({...c,x:c.x+candidate.x-origin.x,y:c.y+candidate.y-origin.y}))];
        const others=cells.filter(c=>!moved.some(m=>m.id===c.id));
        next=pack([...others.filter(c=>c.locked||c.look?.pinPosition),...moved,...others.filter(c=>!c.locked&&!c.look?.pinPosition)]);
        for(const item of next){
          const node=grid.querySelector(`[data-cell="${CSS.escape(item.id)}"]`);
          if(node)node.style.cssText=style(item);
        }
      };
    };
    const canStart=gesture==='size'?()=>true:event=>!event.target.closest('button,input,select,textarea,label,form,[data-action],[data-bind],[contenteditable="true"],.pj-gantt-bar');
    widgetHandle(handle,begin,()=>{if(next)setCells(next);},canStart,{block:cell,enabled:()=>!!state(),step});
  };
  for(const cell of grid.querySelectorAll('.bento-cell.is-movable'))attachGesture(cell,'move');
  for(const handle of grid.querySelectorAll('[data-gesture="size"]'))attachGesture(handle.closest('.bento-cell'),'size',handle);
});
export const currentLayout=(p,keys)=>sessions.get(p.id)?.layout||readLayout(p,keys);
export async function updateLibrary(p,keys,selection){
  const session=sessions.get(p.id);
  const next=reconcileBlocks(session?.layout||readLayout(p,keys),selection);
  if(session){session.undo.push(session.layout);session.redo=[];session.layout=next;}
  else await patch(p,{data:{bento:next}});
}
