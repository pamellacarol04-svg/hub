import { S, esc, icon, ACTIONS, FORMS, BINDS, hooks, rerender, toast, openModal, modalShell, closeModal } from '../core.js';
import { byId, patch, normalizeHexColor } from '../kinds.js';
import { D, saveData } from './common.js?v=knowledge-library-removed-v1';
import { photosOf, img } from '../photos.js';
import { widgetHandle, bindHomeLayoutPropertiesPosition, normalizeLayoutPreferences, renderLayoutPreferences, renderLayoutOrganizeControls, bindLayoutPreferences, applyLayoutPreferences, homeLayoutSnapOptions } from './home.js?v=home-widget-studio-v23';
import { snapVisionBoardRect } from './home-vision-board.js?v=home-vb-fonts-v6';
import { HOME_STUDIO_PRESETS, normalizeHomeStudioPreset, presetAppearance, renderPresetAppearance, TITLE_FONTS, bindHomeStudioWindow, studioWindowHeader, safeHomeStudioHref } from './home-studio.js?v=home-studio-radial-clock-v4';


const defaultGeometry = {
  progress:[1,1,4,4], phase:[5,1,4,4], focus:[9,1,4,4],
  tasks:[1,5,6,6], roadmap:[7,5,3,6], waiting:[10,5,3,3], ideas:[10,8,3,3],
  timeline:[1,11,6,5], links:[7,11,3,5], journal:[10,11,3,5],
};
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
const tones={progress:'#EFE5F7',phase:'#C9EEDB',focus:'#FFF1AD',waiting:'#FFF5DD',ideas:'#FFF7F4',timeline:'#fffcf7'};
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
    return {...p.data.bento,cells};
  }
  const name = p.data?.dashboardTemplate;
  const custom=(D().projectDashboardTemplates||[]).find(t=>t.name===name);
  if(custom)return {template:name,canvasWidth:custom.canvasWidth,cells:structuredClone(withoutMilestoneBlocks(custom.cells))};
  return {template:name || 'Universal',cells:makeCells(name && templateTypes[name] ? templateTypes[name] : keys,!Array.isArray(p.data?.blockOrder))};
}
const BENTO_GAP=16;
const ROW_PITCH=64;
const MAX_LAYOUT_Y=50000;
const MIN_WIDTH=125;
const MIN_HEIGHT=72;

function gridRect(cell,width) {
  const column=(width+BENTO_GAP)/12;
  return {
    x:(cell.x-1)*column, y:(cell.y-1)*ROW_PITCH,
    w:cell.w*column-BENTO_GAP, h:cell.h*ROW_PITCH-BENTO_GAP,
  };
}
function normalizeRect(rect,canvasWidth) {
  const limit=(value,min,max)=>clamp(value,min,max);
  const w=limit(rect.w,MIN_WIDTH,canvasWidth);
  const x=limit(rect.x,0,canvasWidth-w);
  return {x,y:limit(rect.y,0,MAX_LAYOUT_Y),w,h:limit(rect.h,MIN_HEIGHT,MAX_LAYOUT_Y)};
}
function nextFreeRow(cells) {
  return Math.max(0,...cells.map(({rect})=>rect.y+rect.h+BENTO_GAP));
}
function freeCanvas(layout,width) {
  const canvasWidth=layout.canvasWidth||Math.max(MIN_WIDTH,Math.round(width));
  const existing=layout.cells.filter(cell=>cell.rect);
  let nextY=nextFreeRow(existing);
  const cells=layout.cells.map(cell=>{
    if(cell.rect)return cell;
    const rect=normalizeRect(gridRect(cell,canvasWidth),canvasWidth);
    if(existing.length){
      rect.y=nextY;
      nextY+=rect.h+BENTO_GAP;
    }
    return {...cell,rect};
  });
  return {...layout,canvasWidth,cells};
}
function canvasHeight(cells){
  return Math.max(144,...cells.map(({rect})=>rect.y+rect.h+BENTO_GAP));
}
function rectStyle(rect,width){
  return `--free-x:${rect.x/width*100}%;--free-y:${rect.y}px;--free-w:${rect.w/width*100}%;--free-h:${rect.h}px;`;
}
export function reconcileBlocks(layout, keys) {
  const keep = layout.cells.filter(c => keys.includes(c.type));
  const additions = makeCells(keys.filter(k=>!keep.some(c=>c.type===k))).map(c=>({...c,id:crypto.randomUUID()}));
  return layout.canvasWidth?freeCanvas({...layout,cells:[...keep,...additions]},layout.canvasWidth):{...layout,cells:pack([...keep,...additions])};
}
const sessions = new Map();
let current;
function state() { return sessions.get(current); }
function projectLayoutPreferences(){
  return normalizeLayoutPreferences(state()?.layout.preferences||{snapping:false});
}
function saveProjectLayoutPreferences(changes){
  const session=state();
  if(session)session.layout={...session.layout,preferences:{...projectLayoutPreferences(),...changes}};
}
function change(next) {
  const session=state();
  if (!session) return;
  session.undo.push(session.layout);
  session.redo=[];
  session.layout=next;
  for(const id of session.selected) if(!next.cells.some(cell=>cell.id===id)) session.selected.delete(id);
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
const styleKeys=['bg','gradient','border','shadow','radius','padding','paddingExact','thickness','offset','align','borderStyle','font','fontSize','opacity','transparent','hideTitle','mobile','variant'];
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
  if(look.fontSize!==undefined&&look.fontSize!==''&&(!Number.isFinite(Number(look.fontSize))||Number(look.fontSize)<10||Number(look.fontSize)>48)){toast('O tamanho do título deve estar entre 10 e 48 px.');return false;}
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
  if(l.paddingExact===true||l.paddingExact==='true')look.paddingExact=true;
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
  const saved=(D().projectDashboardTemplates||[]).find(template=>template.name===name);
  change({...state().layout,template:name,canvasWidth:saved?.canvasWidth,cells:spec.some(x=>typeof x==='object')?structuredClone(spec):makeCells(spec,name==='Universal')});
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
  const values=Object.fromEntries([...new FormData(form)].filter(([,value])=>value!==''));
  if(values.padding!==undefined)values.paddingExact=true;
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
  const cells=state().layout.cells.map(({id,type,x,y,w,h,rect,look={},locked,content,group})=>{
    const {photo,...visual}=look;
    return {id,type,x,y,w,h,rect,look:visual,locked,content,group};
  });
  await saveData({projectDashboardTemplates:[...(D().projectDashboardTemplates||[]),{name,cells,canvasWidth:state().layout.canvasWidth}]});
  toast('Modelo salvo.');rerender();
};
BINDS['bento-select']=(el,type)=>{
  if(type!=='change')return;
  const set=state().selected;
  if(el.checked)set.add(el.value);else set.delete(el.value);
  const grid=el.closest?.('.bento-grid');
  if(grid)showBentoSelection(grid);
};
ACTIONS['bento-op']=b=>{
  const s=state(), selected=s.selected;
  const targets=b.dataset.cell?new Set([b.dataset.cell]):selected;
  if(!targets.size){toast('Selecione um bloco.');return;}
  const op=b.dataset.v,cells=s.layout.cells;
  if(op==='remove')setCells(cells.filter(c=>!targets.has(c.id)||c.locked));
  if(op==='lock')setCells(cells.map(c=>targets.has(c.id)?{...c,locked:!c.locked}:c));
  if(op==='copy'){
    const copies=cells.filter(cell=>targets.has(cell.id)).map(cell=>{
      const copy={...structuredClone(cell),id:crypto.randomUUID(),locked:false,y:cell.y+cell.h};
      if(cell.rect)copy.rect=normalizeRect({...cell.rect,x:cell.rect.x+24,y:cell.rect.y+24},s.layout.canvasWidth);
      return copy;
    });
    setCells(s.layout.canvasWidth?[...cells,...copies]:pack([...cells,...copies]));
  }
  if(op==='front'||op==='back'){
    const picked=cells.filter(cell=>targets.has(cell.id));
    const others=cells.filter(cell=>!targets.has(cell.id));
    setCells(op==='front'?[...others,...picked]:[...picked,...others]);
  }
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
    ${field('bg','Fundo do cartão (HEX)','text',l.bg)}${field('gradient','Fim do degradê (HEX)','text',l.gradient)}
    ${field('border','Borda (HEX)','text',l.border)}${field('shadow','Sombra (HEX)','text',l.shadow)}${field('radius','Raio (px)','number',l.radius,`min="0" max="48" placeholder="0"`)}
    ${field('padding','Espaçamento interno (px)','number',l.padding==null?'':blockPadding(c),`min="0" max="64" placeholder="${blockPadding(c)}"`)}${field('thickness','Espessura (px)','number',l.thickness,`min="0" max="8" step="0.5" placeholder="${c.type==='timeline'?1.5:c.type==='progress'||c.type==='phase'?2:1}"`)}
    ${field('offset','Deslocamento da sombra (px)','number',l.offset,`min="0" max="16" placeholder="${c.type==='timeline'?6:c.type==='progress'||c.type==='phase'?8:4}"`)}${select('align','Alinhamento',['left','center','right'])}
    ${select('borderStyle','Estilo da borda',['solid','dashed','dotted','none'])}
    ${select('font','Tipografia',['Tema','Editorial','Sem serifa','Monoespaçada'])}${field('fontSize','Tamanho do título (px)','number',l.fontSize,`min="10" max="48" placeholder="${defaultHeadingSize(c.type)}"`)}
    ${field('opacity','Opacidade (%)','number',l.opacity,`min="20" max="100" placeholder="100"`)}
    <label class="field">Imagem de fundo<select name="photo">${option('','Nenhuma',l.photo)}${photosOf(current).map((p,i)=>option(p.id,p.caption||'Imagem '+(i+1),l.photo)).join('')}</select></label>
    ${select('mobile','Largura no iPad',['Automática','Linha inteira','Meia linha'])}
    ${c.type==='charts'?select('source','Fonte de dados',['Tarefas','Finanças']):''}
    <label><input type="checkbox" name="pinPosition" ${l.pinPosition?'checked':''}> Fixar posição</label><label><input name="pinSize" type="checkbox" ${l.pinSize?'checked':''}> Fixar dimensões</label>
    ${c.type==='links'?select('variant','Visualização',['Lista','Botões','Ícones','Cards']):''}
    ${c.type==='roadmap'?select('variant','Orientação',['Vertical','Horizontal']):''}
    ${c.type==='tasks'?select('variant','Visualização',variants)+select('filter','Filtrar',['Todas','Pendentes','Concluídas','Atrasadas','Bloqueadas'])+select('sort','Ordenação',['Personalizada','Prazo','Prioridade','Nome'])+select('period','Período',['Todo o período','Hoje','Próximos 7 dias','Próximos 30 dias'])+field('limit','Limite de tarefas','number',l.limit??8,'min="1" max="100"'):''}
    <label><input type="checkbox" name="transparent" ${l.transparent?'checked':''}> Fundo transparente</label>
    <label><input type="checkbox" name="hideTitle" ${l.hideTitle?'checked':''}> Ocultar título</label>
    <button class="btn solid">Aplicar ao bloco</button></form>`));
};
FORMS['bento-style']=f=>{
  const {styleTemplate,blockTemplateName,title,preset,...fields}=Object.fromEntries(new FormData(f));
  const cells=state().layout.cells;
  const cell=cells.find(item=>item.id===f.dataset.cell);
  if(!cell||!validateStyleLook(fields))return;
  const look={...cell.look,...fields};
  for(const key of ['bg','gradient','border','shadow','radius','padding','thickness','offset','fontSize','opacity','photo']){
    if(fields[key]==='')delete look[key];
  }
  if(fields.padding==='')delete look.paddingExact;
  else if(fields.padding!==undefined)look.paddingExact=true;
  for(const key of ['transparent','hideTitle','pinPosition','pinSize'])look[key]=Boolean(fields[key]);
  closeModal();
  setCells(cells.map(item=>item===cell?{...cell,look}:item));
};
const interactiveBlockContent='button,a,input,select,textarea,label,form,summary,[data-action],[data-bind],[contenteditable="true"],.pj-gantt-bar,.pj-gantt-subtask-bar';
function updateProjectOrganizer(grid){
  const session=state();
  const cells=session.layout.cells.filter(cell=>session.selected.has(cell.id));
  const group=cells[0]?.group;
  for(const control of grid.parentElement.querySelectorAll('.bento-tools [data-layout-tool]')){
    const action=control.dataset.layoutTool;
    if(action.startsWith('align-'))control.disabled=cells.length<2;
    if(action.startsWith('distribute-'))control.disabled=cells.length<3;
    if(action==='group'){
      const grouped=group&&cells.every(cell=>cell.group===group);
      control.textContent=grouped?'Desagrupar':'Agrupar';
      control.disabled=!grouped&&cells.length<2;
    }
  }
}
function organizeProjectBlocks(action){
  const session=state();
  const {layout,selected}=session;
  const members=layout.cells.filter(cell=>selected.has(cell.id));
  if(!members.length)return;
  if(action==='group'){
    const group=members[0].group;
    const grouped=group&&members.every(cell=>cell.group===group);
    if(!grouped&&members.length<2)return;
    const newGroup=grouped?null:crypto.randomUUID();
    setCells(layout.cells.map(cell=>(grouped?cell.group===group:selected.has(cell.id))?{...cell,group:newGroup}:cell));
    return;
  }
  const distribute=action.startsWith('distribute-');
  if(members.length<(distribute?3:2))return;
  const axis=['align-left','align-center','align-right','distribute-x'].includes(action)?'x':'y';
  const size=axis==='x'?'w':'h';
  const min=Math.min(...members.map(cell=>cell.rect[axis]));
  const max=Math.max(...members.map(cell=>cell.rect[axis]+cell.rect[size]));
  const positions=new Map();
  if(distribute){
    const sorted=[...members].sort((a,b)=>a.rect[axis]-b.rect[axis]);
    const gap=(max-min-sorted.reduce((sum,cell)=>sum+cell.rect[size],0))/(sorted.length-1);
    let cursor=min;
    for(const cell of sorted){positions.set(cell.id,cursor);cursor+=cell.rect[size]+gap;}
  }else{
    for(const cell of members){
      const remaining=max-min-cell.rect[size];
      const offset=['align-right','align-bottom'].includes(action)?remaining:['align-center','align-middle'].includes(action)?remaining/2:0;
      positions.set(cell.id,min+offset);
    }
  }
  setCells(layout.cells.map(cell=>positions.has(cell.id)&&!cell.locked&&!cell.look?.pinPosition
    ?{...cell,rect:normalizeRect({...cell.rect,[axis]:positions.get(cell.id)},layout.canvasWidth)}:cell));
}
function showBentoSelection(grid) {
  const session=state();
  const panel=grid.parentElement.querySelector('.bento-selection');
  updateProjectOrganizer(grid);
  const selected=session.layout.cells.filter(cell=>session.selected.has(cell.id));
  for(const element of grid.querySelectorAll('.bento-cell')){
    const active=session.selected.has(element.dataset.cell);
    element.classList.toggle('is-selected',active);
    element.querySelector('[data-bind="bento-select"]').checked=active;
  }
  panel.hidden=selected.length===0;
  if(!selected.length){panel.innerHTML='';return;}
  if(selected.length>1){
    panel.innerHTML=`<strong>${selected.length} blocos selecionados</strong><small>Arraste um dos blocos para mover a seleção.</small>`;
    return;
  }
  const [cell]=selected;
  const title=grid.querySelector(`[data-cell="${CSS.escape(cell.id)}"]`).dataset.label;
  const rect=cell.rect;
  const dimensions=[['x','X',0,session.layout.canvasWidth-rect.w],['y','Y',0,MAX_LAYOUT_Y],
    ['w','Largura',MIN_WIDTH,session.layout.canvasWidth-rect.x],['h','Altura',MIN_HEIGHT,MAX_LAYOUT_Y]];
  panel.innerHTML=`<button type="button" class="home-layout-properties-handle" aria-label="Mover janela de propriedades" title="Arraste ou use as setas para mover a janela"><b>${esc(title)}</b><span aria-hidden="true">⠿</span></button>${dimensions.map(([key,label,min,max])=>{
    const locked=cell.locked||(key==='x'||key==='y'?cell.look?.pinPosition:cell.look?.pinSize);
    return `<label>${label}<input type="number" min="${min}" max="${max}" value="${rect[key]}" data-bind="bento-coordinate" data-cell="${esc(cell.id)}" data-key="${key}" ${locked?'disabled':''}></label>`;
  }).join('')}${button('style','Configurar bloco',`data-cell="${esc(cell.id)}"`)}
  ${button('op',cell.locked?'Desbloquear':'Bloquear',`data-v="lock" data-cell="${esc(cell.id)}"`)}`;
  bindHomeLayoutPropertiesPosition(panel);
}
export function handleBentoCellClick(event) {
  const grid=event.currentTarget,cell=event.target.closest?.('.bento-cell'),session=state();
  if(!session||!cell||!grid.contains(cell)||event.target.closest?.(interactiveBlockContent))return;
  const id=cell.dataset.cell;
  if(event.shiftKey){
    if(session.selected.has(id))session.selected.delete(id);
    else session.selected.add(id);
  }else{
    session.selected.clear();
    session.selected.add(id);
  }
  showBentoSelection(grid);
  if(session.studio&&!event.shiftKey)ACTIONS['bento-studio-select']({dataset:{cell:id}});
}
BINDS['bento-coordinate']=(input,type)=>{
  if(type!=='change')return;
  const session=state(),{cell:id,key}=input.dataset;
  const cell=session?.layout.cells.find(item=>item.id===id);
  if(!cell||cell.locked||!['x','y','w','h'].includes(key))return;
  const isPosition=key==='x'||key==='y';
  if(isPosition?cell.look?.pinPosition:cell.look?.pinSize)return;
  const value=clamp(input.value,Number(input.min),Number(input.max));
  if(value===cell.rect[key]){input.value=value;return;}
  setCells(session.layout.cells.map(item=>item.id===id?{...item,rect:{...item.rect,[key]:value}}:item));
};
function blockPadding(c){
  const look=c.look||{};
  const padding=look.padding??(['phase','progress'].includes(c.type)?32:16);
  return clamp(Number(padding)*(look.paddingExact?1:.75),0,64);
}
function style(c) {
  const l=c.look||{}, timeline=c.type==='timeline', progressModel=c.type==='progress'||c.type==='phase';
  const bg=validColor(l.bg)||tones[c.type]||'#FFFCF7';
  const fill=l.transparent?'transparent':validColor(l.gradient)?`linear-gradient(145deg,${bg},${validColor(l.gradient)})`:bg;
  const font=({'Editorial':'Georgia,serif','Sem serifa':'Arial,sans-serif','Monoespaçada':'monospace'})[l.font]||'inherit';
  const padding=blockPadding(c),radius=l.radius??0,thickness=l.thickness??(timeline?1.5:progressModel?2:1),offset=l.offset??(timeline?6:progressModel?8:4);
  const shadow=validColor(l.shadow)||(progressModel?'#F5C6E5':'#FFD7F7');
  const overrides=[
    l.transparent||validColor(l.bg)||validColor(l.gradient)?'background:var(--fill)':'',
    validColor(l.shadow)||l.offset!=null?'box-shadow:var(--offset) var(--offset) 0 var(--shadow)':'',
    validColor(l.border)?'border-color:var(--edge)':'',
    l.thickness!=null?'border-width:var(--thick)':'',
    l.borderStyle&&['solid','dashed','dotted','none'].includes(l.borderStyle)?'border-style:var(--borderstyle)':'',
    l.radius!=null?'border-radius:var(--radius)':'',
    l.padding!=null?'padding:var(--pad)':'',
    l.font&&l.font!=='Tema'?'font-family:var(--font);--bento-title-font:var(--font)':'',
    l.fontSize!=null?'--bento-title-override:var(--bento-title-size)':'',
  ].filter(Boolean).join(';');
  return `--font:${font};--bento-title-size:${clamp(l.fontSize??defaultHeadingSize(c.type),10,48)}px;--opacity:${clamp(l.opacity??100,20,100)/100};--x:${c.x};--y:${c.y};--w:${c.w};--h:${c.h};--fill:${fill};--edge:${validColor(l.border)||'#252231'};--shadow:${shadow};--pad:${clamp(padding,0,64)}px;--radius:${clamp(radius,0,48)}px;--thick:${Math.max(0,Math.min(8,Number(thickness)||0))}px;--offset:${clamp(offset,0,16)}px;--borderstyle:${['solid','dashed','dotted','none'].includes(l.borderStyle)?l.borderStyle:'solid'};text-align:${['left','center','right'].includes(l.align)?l.align:'left'};${overrides}`;
}
const customProjectWidgets={note:'Nota',quote:'Citação',checklist:'Lista',links:'Coleção de links'};
const presetChoices=(selected,inherit=false)=>(inherit?option('','Acompanhar o projeto',selected):'')+
  HOME_STUDIO_PRESETS.map(({id,label})=>option(id,label,selected)).join('');
function projectPreset(layout,cell){
  return normalizeHomeStudioPreset(cell.look?.preset||layout.appearance?.preset);
}
function projectPresetStyle(layout,cell){
  const preset=projectPreset(layout,cell);
  const config=presetAppearance(preset,layout.appearance?.styles?.[preset]||{});
  if(!config)return '';
  return `--home-widget-background:${config.backgroundColor};--home-widget-shadow:${config.shadowColor};--home-widget-title-color:${config.titleColor};--home-widget-title-font:${TITLE_FONTS[config.titleFont][1]};--home-widget-title-size:${config.titleSize}px;--home-widget-header:${config.headerColor||'transparent'};`;
}
function renderProjectBlock(cell,renderBlock){
  if(cell.type!=='custom')return renderBlock(cell.type,cell.look,cell.id);
  const {kind,text='',checked=[]}=cell.content||{};
  if(kind==='quote')return `<blockquote>${esc(text)}</blockquote>`;
  if(kind==='checklist')return `<ul class="home-studio-checklist">${text.split('\n').filter(line=>line.trim()).map((line,index)=>`<li>${button('check-custom',checked.includes(index)?'✓':'○',`data-cell="${esc(cell.id)}" data-index="${index}" aria-pressed="${checked.includes(index)}" aria-label="${esc(line)}"`)}<span>${esc(line)}</span></li>`).join('')}</ul>`;
  if(kind==='links')return `<ul class="home-studio-links">${text.split('\n').map(line=>{
    const [label,url]=line.includes('|')?line.split('|'):[line,line];
    const href=safeHomeStudioHref(url?.trim());
    return href?`<li><a href="${esc(href)}">${esc(label.trim())}</a></li>`:'';
  }).join('')}</ul>`;
  return `<p class="pj-studio-note">${esc(text)}</p>`;
}
function renderProjectStudio(session,renderBlock,labels,catalog){
  const studio=session.studio,layout=session.layout;
  const categories=Object.keys(catalog);
  const category=studio.category||'all';
  const query=(studio.query||'').toLowerCase();
  const favorites=layout.studioFavorites||[];
  const matches=(label,key)=>label.toLowerCase().includes(query)&&(category!=='favorites'||favorites.includes(key));
  const catalogEntries=Object.entries(catalog).flatMap(([group,entries])=>
    category==='all'||category==='favorites'||category===group?Object.entries(entries).filter(([key,label])=>matches(label,key)):[]);
  const cell=layout.cells.find(item=>item.id===studio.id);
  const type=cell?.type||studio.type;
  const title=cell?.look?.title||labels[type]||customProjectWidgets[cell?.content?.kind]||'';
  const preset=normalizeHomeStudioPreset(layout.appearance?.preset);
  const onPage=layout.cells.filter(item=>(item.look?.title||labels[item.type]||'').toLowerCase().includes(query)&&
    (category!=='custom'||item.type==='custom')&&(category!=='recent'||studio.recent?.includes(item.id))&&
    (category!=='favorites'||favorites.includes(item.type))&&(!categories.includes(category)||Object.hasOwn(catalog[category],item.type)));
  return `<section class="home-studio-panel project-studio-panel" aria-labelledby="project-studio-title">
    ${studioWindowHeader('Personalização do projeto','project-studio-title','bento-studio-close')}
    <form class="home-studio-search" data-form="bento-studio-search"><label>Buscar widgets<input class="input" name="query" type="search" value="${esc(studio.query||'')}" placeholder="Ex.: calendário"></label><button class="btn">Buscar</button></form>
    <div class="home-studio-filters" role="group" aria-label="Filtrar por categoria">
      ${[['all','Todos'],...categories.map(name=>[name,name]),['custom','Personalizados'],['favorites','Favoritos'],['recent','Recentes']].map(([id,label])=>button('studio-filter',esc(label),`data-category="${esc(id)}" aria-pressed="${category===id}"`)).join('')}
    </div>
    <div class="home-studio-columns"><section><h3>Catálogo</h3>
      <ul class="home-studio-catalog project-studio-gallery">${catalogEntries.map(([key,label])=>{
        const added=layout.cells.some(item=>item.type===key);
        return `<li><button type="button" class="home-studio-catalog-item" data-action="bento-studio-select" data-type="${esc(key)}" aria-pressed="${type===key}"><div class="project-widget-tile" aria-hidden="true"><i></i><i></i><i></i></div><strong>${esc(label)}</strong><span class="project-widget-status" data-added="${added}">${added?'Na página':'Disponível para adicionar'}</span></button></li>`;
      }).join('')}</ul>
      <h3>Meus widgets</h3><ul class="home-studio-catalog project-studio-gallery">${onPage.map(item=>`<li><button type="button" class="home-studio-catalog-item" data-action="bento-studio-select" data-cell="${esc(item.id)}" aria-pressed="${item.id===cell?.id}"><div class="project-widget-tile" aria-hidden="true"><i></i><i></i><i></i></div><strong>${esc(item.look?.title||labels[item.type]||'Widget')}</strong><span class="project-widget-status" data-added="true">Na página</span></button></li>`).join('')}</ul>
      ${!onPage.length&&!catalogEntries.length?'<p>Nenhum widget encontrado.</p>':''}
    </section><section class="home-studio-editor">
      ${title?`<h3>${esc(title)}</h3>${cell?`<form data-form="bento-studio-widget" data-cell="${esc(cell.id)}">
        <label>Título<input class="input" name="title" value="${esc(cell.look?.title||'')}" placeholder="${esc(labels[type]||'Título')}"></label>
        <label>Estilo do widget<select class="input" name="preset">${presetChoices(cell.look?.preset||'',true)}</select></label>
        ${cell.type==='custom'?`<label>${cell.content?.kind==='links'?'Links (um por linha, nome | URL)':'Conteúdo'}<textarea class="input" name="text" rows="5" maxlength="4000">${esc(cell.content?.text||'')}</textarea></label>`:''}
        <button class="btn solid">Salvar widget</button></form>`:
        button('studio-add','Adicionar ao layout',`data-type="${esc(type)}"`)}
        <div class="project-studio-preview bento-cell" inert data-home-studio-preset="${projectPreset(layout,cell||{})}" style="${cell?style(cell):''};${projectPresetStyle(layout,cell||{})}">${renderProjectBlock(cell||{type},renderBlock)}</div>
        <div class="home-studio-tools">${cell?button('style','Editar detalhes',`data-cell="${esc(cell.id)}"`)+button('studio-copy','Duplicar',`data-cell="${esc(cell.id)}"`)+button('op','Retirar do layout',`data-v="remove" data-cell="${esc(cell.id)}" ${cell.locked?'disabled':''}`):''}
        ${type!=='custom'?button('studio-favorite',favorites.includes(type)?'Remover dos favoritos':'Favoritar',`data-type="${esc(type)}"`):''}</div>`:'<p>Selecione um widget do projeto.</p>'}
    </section></div>
    <section class="home-studio-appearance"><h3>Aparência</h3><div role="group" aria-label="Predefinição visual">${HOME_STUDIO_PRESETS.map(({id,label})=>button('studio-preset',esc(label),`data-preset="${id}" aria-pressed="${preset===id}"`)).join('')}</div>
      ${button('studio-preset','Restaurar aparência padrão','data-preset="paper"')}
      ${renderPresetAppearance(preset,presetAppearance(preset,layout.appearance?.styles?.[preset]||{}),'bento-studio-appearance')}</section>
    <section class="home-studio-create" aria-label="Criar widget personalizado"><h3>Novo widget</h3>${Object.entries(customProjectWidgets).map(([kind,label])=>button('studio-add',esc(label),`data-type="custom" data-kind="${kind}"`)).join('')}</section>
  </section>`;
}
ACTIONS['bento-studio']=button=>{
  const id=button.dataset.id;
  if(!sessions.has(id)){
    if(!rendered.has(id))return;
    sessions.set(id,{layout:structuredClone(rendered.get(id)),undo:[],redo:[],selected:new Set()});
  }
  const session=sessions.get(id);
  if(session.studio)delete session.studio;
  else session.studio={};
  location.hash=route(id,'overview');
  rerender();
};
ACTIONS['bento-studio-close']=()=>{delete state().studio;rerender();};
ACTIONS['bento-studio-filter']=b=>{state().studio.category=b.dataset.category;rerender();};
FORMS['bento-studio-search']=f=>{state().studio.query=f.elements.query.value.trim();rerender();};
ACTIONS['bento-studio-select']=b=>{
  const {cell,type}=b.dataset,session=state(),studio=session.studio;
  studio.id=cell||session.layout.cells.find(item=>item.type===type)?.id;
  studio.type=type;
  if(studio.id)studio.recent=[studio.id,...(studio.recent||[]).filter(id=>id!==studio.id)].slice(0,12);
  rerender();
};
ACTIONS['bento-studio-add']=b=>{
  const session=state(),{layout,studio}=session,{type,kind}=b.dataset;
  const id=crypto.randomUUID(),[x,y,w,h]=defaultGeometry[type]||[1,1,4,3];
  const cell={id,type,x,y,w,h,...(type==='custom'?{look:{title:customProjectWidgets[kind]},content:{kind,text:''}}:{})};
  studio.id=id;
  studio.recent=[id,...(studio.recent||[])].slice(0,12);
  change(freeCanvas({...layout,cells:[...layout.cells,cell]},layout.canvasWidth));
};
ACTIONS['bento-studio-copy']=b=>{
  const session=state(),cell=session.layout.cells.find(item=>item.id===b.dataset.cell);
  if(!cell)return;
  const id=crypto.randomUUID();
  session.studio.id=id;
  session.studio.recent=[id,...(session.studio.recent||[])].slice(0,12);
  setCells([...session.layout.cells,{...structuredClone(cell),id,locked:false,rect:normalizeRect({...cell.rect,x:cell.rect.x+24,y:cell.rect.y+24},session.layout.canvasWidth)}]);
};
FORMS['bento-studio-widget']=f=>{
  const cell=state().layout.cells.find(item=>item.id===f.dataset.cell);
  if(!cell)return;
  const {title,preset,text}=Object.fromEntries(new FormData(f));
  const content=cell.content&&{...cell.content,text,checked:text===cell.content.text?cell.content.checked:[]};
  setCells(state().layout.cells.map(item=>item===cell?{...cell,look:{...cell.look,title:title.trim().slice(0,120),preset},...(content?{content}:{})}:item));
};
ACTIONS['bento-studio-favorite']=b=>{
  const layout=state().layout,type=b.dataset.type, favorites=new Set(layout.studioFavorites||[]);
  if(favorites.has(type))favorites.delete(type);else favorites.add(type);
  change({...layout,studioFavorites:[...favorites]});
};
ACTIONS['bento-studio-preset']=b=>{
  const layout=state().layout;
  change({...layout,appearance:{...layout.appearance,preset:normalizeHomeStudioPreset(b.dataset.preset)}});
};
FORMS['bento-studio-appearance']=f=>{
  const layout=state().layout,preset=normalizeHomeStudioPreset(f.dataset.preset);
  const config=presetAppearance(preset,Object.fromEntries(new FormData(f)));
  if(config)change({...layout,appearance:{...layout.appearance,preset,styles:{...layout.appearance?.styles,[preset]:config}}});
};
ACTIONS['bento-check-custom']=async b=>{
  const grid=b.closest('.bento-grid'),project=byId(grid?.dataset.project);
  if(!project)return;
  const session=sessions.get(project.id),layout=session?.layout||readLayout(project,[]);
  const cell=layout.cells.find(item=>item.id===b.dataset.cell);
  if(cell?.content?.kind!=='checklist')return;
  const checked=new Set(cell.content.checked||[]),index=Number(b.dataset.index);
  if(checked.has(index))checked.delete(index);else checked.add(index);
  const next={...layout,cells:layout.cells.map(item=>item===cell?{...cell,content:{...cell.content,checked:[...checked]}}:item)};
  if(session)change(next);
  else {await patch(project,{data:{bento:next}});rerender();}
};
export function bentoGrid(p,keys,renderBlock,labels,catalog={}) {
  current=p.id;
  const s=state(), layout=s?.layout||readLayout(p,keys);
  rendered.set(current,layout);
  const op=(v,label,id='')=>button('op',label,`data-v="${v}" data-cell="${esc(id)}"`);
  const tools=s?`<section class="home-layout-toolbar bento-tools" aria-label="Ferramentas de edição do layout"><div class="layout-tool-row" role="toolbar" aria-label="Ferramentas de layout">
    ${renderLayoutPreferences(projectLayoutPreferences())}
    <details name="home-layout-menu"><summary>Modelos</summary><div class="layout-settings-menu"><label>Modelo <select aria-label="Modelo de dashboard">${Object.keys(templateOptions()).map(k=>option(k,k,layout.template)).join('')}</select></label>${button('template','Aplicar modelo')}<form data-form="bento-save-template"><input class="input" name="title" aria-label="Nome do modelo" placeholder="Nome do modelo" required><button class="btn sm">Salvar modelo</button></form></div></details>
    <details name="home-layout-menu"><summary>Organizar</summary><div class="layout-settings-menu">${renderLayoutOrganizeControls()}${op('front','Trazer para frente')}${op('back','Enviar para trás')}${op('copy','Duplicar seleção')}${op('lock','Bloquear / desbloquear')}${op('remove','Retirar seleção')}${button('reset','Restaurar padrão da seleção')}${button('reset-all','Aplicar composição Bento')}</div></details>
    ${button('studio','Widget Studio',`data-id="${esc(p.id)}" aria-pressed="${!!s.studio}"`)}
    ${button('undo','↶',`aria-label="Desfazer" title="Desfazer" ${s.undo.length?'':'disabled'}`)}${button('redo','↷',`aria-label="Refazer" title="Refazer" ${s.redo.length?'':'disabled'}`)}
    ${button('cancel','Cancelar')}${button('edit','Salvar',`data-id="${esc(p.id)}"`)}
  </div></section><aside class="home-layout-properties bento-selection" aria-label="Propriedades do bloco selecionado" hidden></aside>`:'';
  const free=layout.canvasWidth&&layout.cells.every(cell=>cell.rect);
  const canvas=free?`style="--canvas-height:${canvasHeight(layout.cells)}px"`:'';
  return `${tools}<div class="bento-grid ${free?'free-canvas':layout.fixedRows?'fixed-rows':''} ${s?`editing`:''}" data-project="${esc(p.id)}" ${canvas}>${layout.cells.map(c=>{
    const l=c.look||{};
    const bgPhoto=photosOf(p.id).find(photo=>photo.id===l.photo);
    const movable=s&&!c.locked&&!l.pinPosition;
    const resizeHandle=s&&!c.locked&&!l.pinSize?`<button type="button" class="bento-resize-handle" data-gesture="size" aria-label="Redimensionar bloco" title="Arraste ou use as setas para redimensionar"></button>`:'';
    const remove=s&&!c.locked?`<button type="button" class="home-block-visibility bento-remove" data-action="bento-op" data-v="remove" data-cell="${esc(c.id)}" aria-label="Retirar ${esc(labels[c.type]||c.type)} do layout" title="Retirar do layout">${icon('trash')}</button>`:'';
    const selector=s?`<input aria-label="Selecionar ${esc(labels[c.type]||c.type)}" type="checkbox" value="${esc(c.id)}" data-bind="bento-select" ${s.selected.has(c.id)?'checked':''}>`:'';
    return `<article class="bento-cell ${movable?'is-movable':''} ${l.hideTitle?'no-title':''} ${l.title?'renamed':''} ${l.bg||l.gradient||l.transparent?'custom-surface':''}" data-home-studio-preset="${projectPreset(layout,c)}" data-mobile="${esc(l.mobile||'')}" data-type="${esc(c.type)}" data-cell="${esc(c.id)}" data-label="${esc(l.title||labels[c.type]||c.type)}" ${s?'tabindex="0"':''} style="${style(c)};${projectPresetStyle(layout,c)}${free?rectStyle(c.rect,layout.canvasWidth):''}">${bgPhoto?img(bgPhoto,{cls:'bento-photo'}):''}${!l.hideTitle&&(l.title||c.type==='custom')?`<h3>${esc(l.title||customProjectWidgets[c.content?.kind]||'Widget')}</h3>`:''}${renderProjectBlock(c,renderBlock)}${selector}${remove}${resizeHandle}</article>`;
  }).join('')}</div>${s?.studio?renderProjectStudio(s,renderBlock,labels,catalog):''}${layout.cells.length?'':`<a class="btn" href="${route(p.id,'library')}">Adicionar primeiro bloco</a>`}`;
}
ACTIONS['bento-reset']=()=>{
  const s=state();
  if(!s)return;
  const selected=s.layout.cells.filter(cell=>s.selected.has(cell.id));
  if(!selected.length){toast('Selecione os blocos para restaurar o padrão.');return;}
  const occupied=s.layout.cells.filter(cell=>!s.selected.has(cell.id));
  const restored=new Map();
  for(const cell of selected){
    if(cell.locked||cell.look?.pinPosition||cell.look?.pinSize)continue;
    const reset=resetCell(cell,occupied);
    occupied.push(reset);
    restored.set(cell.id,s.layout.canvasWidth?{...reset,rect:normalizeRect(gridRect(reset,s.layout.canvasWidth),s.layout.canvasWidth)}:reset);
  }
  change({...s.layout,cells:s.layout.cells.map(cell=>restored.get(cell.id)||cell)});
  toast('Padrão restaurado nos blocos selecionados.');
};
ACTIONS['bento-reset-all']=()=>{
  const {layout}=state();
  const cells=pack(layout.cells.map(cell=>{
    const [x,y,w,h]=defaultGeometry[cell.type]||[cell.x,cell.y,cell.w,cell.h];
    return {...cell,x,y,w,h};
  })).map((cell,index)=>{
    const original=layout.cells[index];
    return original.locked||original.look?.pinPosition||original.look?.pinSize?original:{...cell,rect:normalizeRect(gridRect(cell,layout.canvasWidth),layout.canvasWidth)};
  });
  setCells(cells);
};
hooks.after.push(()=>{
  const grid=document.querySelector('.bento-grid.editing');
  if(!grid)return;
  bindHomeStudioWindow(grid.parentElement.querySelector('.project-studio-panel'),'projectStudioWindow');
  const session=state();
  if(!grid.classList.contains('free-canvas')){
    session.layout=freeCanvas(session.layout,grid.clientWidth);
    grid.classList.add('free-canvas');
  }
  const {canvasWidth}=session.layout;
  const nodes=new Map([...grid.querySelectorAll('.bento-cell')].map(node=>[node.dataset.cell,node]));
  const preview=cells=>{
    grid.style.setProperty('--canvas-height',`${canvasHeight(cells)}px`);
    for(const cell of cells){
      nodes.get(cell.id).style.cssText=`${style(cell)};${projectPresetStyle(session.layout,cell)}${rectStyle(cell.rect,canvasWidth)}`;
    }
  };
  preview(session.layout.cells);
  const toolbar=grid.parentElement.querySelector('.bento-tools');
  bindLayoutPreferences(toolbar,grid,projectLayoutPreferences,saveProjectLayoutPreferences);
  toolbar.addEventListener('click',event=>{
    const action=event.target.closest('[data-layout-tool]')?.dataset.layoutTool;
    if(action&&action!=='add-guide')organizeProjectBlocks(action);
  });
  applyLayoutPreferences(grid,projectLayoutPreferences,saveProjectLayoutPreferences);
  grid.addEventListener('click',handleBentoCellClick);
  showBentoSelection(grid);
  const attachGesture=(node,resize,handle=node)=>{
    let next;
    const begin=()=>{
      const {layout,selected}=session;
      const cells=layout.cells, origin=cells.find(cell=>cell.id===node.dataset.cell);
      const rect=origin.rect;
      const scale=canvasWidth/Math.max(1,grid.clientWidth);
      const movers=resize?[origin]:cells.filter(cell=>!cell.locked&&!cell.look?.pinPosition&&(
        cell===origin||(origin.group&&cell.group===origin.group)||(selected.has(origin.id)&&selected.has(cell.id))
      ));
      const moving=new Set(movers.map(cell=>cell.id));
      const left=Math.min(...movers.map(cell=>cell.rect.x));
      const top=Math.min(...movers.map(cell=>cell.rect.y));
      const right=Math.max(...movers.map(({rect:r})=>r.x+r.w));
      const bottom=Math.max(...movers.map(cell=>cell.rect.y));
      const bounds=grid.getBoundingClientRect();
      const peers=cells.filter(cell=>!moving.has(cell.id)).map(cell=>{
        const box=nodes.get(cell.id).getBoundingClientRect();
        return {left:box.left-bounds.left,top:box.top-bounds.top,width:box.width,height:box.height};
      });
      const original={left:rect.x/scale,top:rect.y,width:rect.w/scale,height:rect.h};
      next=cells;
      return (dx,dy,event)=>{
        const preferences=projectLayoutPreferences();
        const candidate=resize?{...original,width:original.width+dx,height:original.height+dy}
          :{...original,left:original.left+dx,top:original.top+dy};
        const snapped=preferences.snapping&&!event?.altKey&&event
          ?snapVisionBoardRect(candidate,peers,homeLayoutSnapOptions(grid,preferences,resize?'resize':'move'))
          :{rect:candidate,guides:[]};
        const x=Math.round(((resize?snapped.rect.width:snapped.rect.left)-(resize?original.width:original.left))*scale);
        const y=Math.round((resize?snapped.rect.height-original.height:snapped.rect.top-original.top));
        const moveX=Math.max(-left,Math.min(canvasWidth-right,x));
        const moveY=Math.max(-top,Math.min(MAX_LAYOUT_Y-bottom,y));
        next=cells.map(cell=>{
          if(!moving.has(cell.id))return cell;
          const target=resize
            ?{...rect,w:Math.min(canvasWidth-rect.x,Math.max(MIN_WIDTH,rect.w+x)),h:Math.min(MAX_LAYOUT_Y,Math.max(MIN_HEIGHT,rect.h+y))}
            :{...cell.rect,x:cell.rect.x+moveX,y:cell.rect.y+moveY};
          return {...cell,rect:target};
        });
        preview(next);
        return snapped.guides;
      };
    };
    const save=()=>{
      if(next?.some((cell,i)=>['x','y','w','h'].some(key=>cell.rect[key]!==session.layout.cells[i].rect[key])))setCells(next);
    };
    widgetHandle(handle,begin,save,event=>resize||!event.target.closest(interactiveBlockContent),
      {block:node,enabled:()=>!!state(),suppressClick:true,guides:{canvas:grid,preferences:projectLayoutPreferences,peers:'.bento-cell'}});
    if(!resize)node.addEventListener('keydown',event=>{
      if(event.target!==node)return;
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if(!delta)return;
      event.preventDefault();
      const step=event.shiftKey?10:1;
      begin()(delta[0]*step,delta[1]*step);
      save();
    });
  };
  for(const node of grid.querySelectorAll('.bento-cell.is-movable'))attachGesture(node,false);
  for(const handle of grid.querySelectorAll('[data-gesture="size"]'))attachGesture(handle.closest('.bento-cell'),true,handle);
});
export const currentLayout=(p,keys)=>sessions.get(p.id)?.layout||readLayout(p,keys);
export async function updateLibrary(p,keys,selection){
  const session=sessions.get(p.id);
  const next=reconcileBlocks(session?.layout||readLayout(p,keys),selection);
  if(session){session.undo.push(session.layout);session.redo=[];session.layout=next;}
  else await patch(p,{data:{bento:next}});
}
