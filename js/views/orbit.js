import {firstName, ACTIONS, DEMO, modal, today, addDays, parseDay, esc, openModal, modalShell, closeModal, toast} from '../core.js';
import {D,weekDays,weekOf,meetingsOn} from '../hub.js';
import {agendaClockEvents} from './agenda-clock.js';
import {at} from './day-fit.js';

const label=(d,options)=>parseDay(d).toLocaleDateString('pt-BR',options);
const short=d=>label(d,{day:'2-digit',month:'short'}).replace(' de ',' ').replace('.','');
const dayName=d=>label(d,{weekday:'short'}).replace('.','');
const AFFIRM=['Um dia de cada vez, com calma e presença.','Você não precisa dar conta de tudo hoje.','Pequenos passos também são progresso.','Respire. O próximo passo é suficiente.','Seu ritmo também é um caminho.','Feito é melhor do que perfeito.'];
let affirmIdx=new Date().getDate()%AFFIRM.length;
let selectedId=null;
let lastPhrase;
function currentAffirmation(phrase) {
  if (lastPhrase !== phrase) {
    lastPhrase = phrase;
    affirmIdx = phrase ? -1 : new Date().getDate() % AFFIRM.length;
  }
  return affirmIdx === -1 ? phrase : AFFIRM[affirmIdx];
}
let lowFocus=false;
const SECTIONS_KEY='hub-sora-home-sections';
function greeting(now){const h=now.getHours();return h<5?'Ainda acordada':h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';}
function ring(radius,start,end,color,width){
  const length=Math.max(0,end-start);
  if(!length)return '';
  return `<circle cx="205" cy="205" r="${radius}" fill="none" stroke="${color}" stroke-width="${width}" pathLength="1" stroke-dasharray="${length} 1" transform="rotate(${start*360-90} 205 205)" stroke-linecap="round"/>`;
}
function hiddenSections(){try{return JSON.parse(localStorage.getItem(SECTIONS_KEY))||{}}catch{return{}}}
function applySections(){
  const hidden=hiddenSections();
  document.querySelectorAll('main.hub [data-home-layout-id]').forEach(el=>{
    if(el.dataset.homeLayoutId==='orbit')return;
    el.classList.toggle('orb-section-hidden',Boolean(hidden[el.dataset.homeLayoutId]));
  });
}
function applyLowFocus(){
  const main=document.querySelector('main.hub');
  if(!main)return;
  main.classList.toggle('orb-low-focus',lowFocus);
  let banner=main.querySelector('.orb-focus-banner');
  if(lowFocus&&!banner){
    banner=document.createElement('div');
    banner.className='orb-focus-banner';
    banner.textContent='Dia de baixa concentração: só o essencial por aqui. Toque no botão de novo para voltar ao normal.';
    main.querySelector('.hub-orbit')?.after(banner);
  }
  if(!lowFocus)banner?.remove();
}
export function orbitContent(day=today(),weekly=false,now=new Date()){
 const current=day===today(), dates=weekDays(weekOf(day));
 const events=agendaClockEvents(day);
 const allDay=meetingsOn(day).filter(e=>!e.at).map(e=>({...e,color:e.color||'#D9732F'}));
 const list=[...allDay,...events];
 const minute=now.getHours()*60+now.getMinutes()+now.getSeconds()/60;
 const progress=current?minute/1440:day<today()?1:0;
 const pos=(m,r)=>{const a=m/1440*Math.PI*2;return [205+Math.sin(a)*r,205-Math.cos(a)*r];};
 const marks=weekly?'':[[0,'00h'],[360,'6h'],[720,'12h'],[1080,'18h']].map(([m,t])=>{
   const [x,y]=pos(m,117);
   return `<text x="${x}" y="${y+6}" text-anchor="middle" font-size="17" font-weight="700" fill="var(--orb-detail,#7A4A21)">${t}</text>`;
 }).join('');
 const radials=Array.from({length:24},(_,i)=>{
   const [x1,y1]=pos(i*60,218),[x2,y2]=pos(i*60,490);
   return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--orb-accent,#CF8A5C)" stroke-opacity="0.18" stroke-width="1.5" stroke-dasharray="1 7" stroke-linecap="round"/>`;
 }).join('');
 const dot=(e,x,y)=>`<button type="button" class="orb-dot${String(e.id)===String(selectedId)?' is-selected':''}" data-action="orbit-select" data-id="${esc(e.id)}" aria-label="${esc((e.at||'Dia inteiro')+' '+e.t)}" aria-pressed="${String(e.id)===String(selectedId)}" style="left:${x/4.1}%;top:${y/4.1}%;--dot:${esc(e.color||'#D9732F')}">${esc(String(e.t||'?').trim().charAt(0).toUpperCase())}</button>`;
 const count=d=>agendaClockEvents(d).length+meetingsOn(d).filter(e=>!e.at).length;
 const weekCount=dates.reduce((s,d)=>s+count(d),0);
 const sel=list.find(e=>String(e.id)===String(selectedId));
 let dots, center;
 if(weekly){
   dots=dates.map((d,i)=>{const [x,y]=pos(i*(1440/7),170);return `<button type="button" class="orb-dot orb-daydot${d===today()?' is-today':''}${count(d)?' has-items':''}" data-action="orbit" data-v="${d}" aria-label="${esc(short(d))}" style="left:${x/4.1}%;top:${y/4.1}%">${parseDay(d).getDate()}</button>`;}).join('');
   center=`<text x="205" y="168" font-size="11" font-weight="700" letter-spacing="2.5">ESTA SEMANA</text><text x="205" y="222" font-size="44" font-weight="800">${weekCount}</text><text x="205" y="248" font-size="13">${weekCount===1?'item esta semana':'itens esta semana'}</text>`;
 }else{
   dots=events.map(e=>dot(e,...pos(e.start,170))).join('')+allDay.map((e,i)=>dot(e,...pos(i*90,204))).join('');
   if(sel){
     const title=String(sel.t||'');
     const words=title.split(/\s+/).filter(Boolean);
     const lines=[];
     let line='';
     for(const word of words){
       const candidate=line ? `${line} ${word}` : word;
       if(candidate.length <= 18 || !line) line=candidate;
       else { lines.push(line); line=word; }
     }
     if(line) lines.push(line);
     if(lines.length > 3){ lines.splice(2, lines.length - 2, lines.slice(2).join(' ').slice(0,17).trimEnd()+'…'); }
     center=`<text x="205" y="176" font-size="16" font-weight="700" letter-spacing="2">${esc(sel.at||'DIA INTEIRO')}</text>${lines.map((l,i)=>`<text x="205" y="${208+i*22}" font-size="16" font-weight="700">${esc(l)}</text>`).join('')}`;
   }else{
     center=`<text x="205" y="172" font-size="16" font-weight="700" letter-spacing="3">${current?'HOJE':dayName(day).toUpperCase()}</text><text x="205" y="224" font-size="44" font-weight="800">${parseDay(day).getDate()}</text><text x="205" y="250" font-size="16">${count(day)===1?'1 item':count(day)+' itens'}</text>`;
   }
 }
 const dayEvents=d=>[...meetingsOn(d).filter(e=>!e.at).map(e=>({...e,color:e.color||'#D9732F'})),...agendaClockEvents(d)];
 const rows=weekly
  ? dates.map(d=>{const evs=dayEvents(d),first=evs[0];return `<button type="button" class="orb-event${evs.length?' has':''}" data-action="orbit" data-v="${d}"><i class="orb-pip${evs.length?'':' is-free'}"${first?` style="background:${esc(first.color||'#D9732F')}"`:''}></i><span>${esc(dayName(d))} ${parseDay(d).getDate()}</span><b>${first?esc(first.t)+(evs.length>1?` <small>+${evs.length-1}</small>`:''):'Dia livre'}</b></button>`;}).join('')
  : list.map(e=>`<button type="button" class="orb-event${String(e.id)===String(selectedId)?' is-selected':''}" data-action="orbit-select" data-id="${esc(e.id)}" aria-pressed="${String(e.id)===String(selectedId)}"><i class="orb-pip" style="background:${esc(e.color||'#D9732F')}"></i><span>${esc(e.at||'Dia todo')}</span><b>${esc(e.t)}</b></button>`).join('');
 const control=(action,text,name,pressed,cls='')=>`<button type="button" class="${cls}" data-action="orbit" data-v="${action}" aria-label="${name}" ${pressed===undefined?'':'aria-pressed="'+pressed+'"'}>${text}</button>`;
 const eyebrow=label(today(),{weekday:'long',day:'numeric',month:'long'}).toUpperCase();
 const listLabel=weekly
   ? `${dayName(dates[0]).toUpperCase()} ${parseDay(dates[0]).getDate()} – ${dayName(dates[6]).toUpperCase()} ${parseDay(dates[6]).getDate()}`
   : (current?'HOJE':dayName(day).toUpperCase())+' · VISÃO DO DIA';
 const settings = D().homeGreeting || {};
 const displayName = settings.name?.trim() || firstName();
 const affirmation = currentAffirmation(settings.phrase?.trim() || '');
 return `<div class="orb-left">
  <p class="orb-eyebrow">${esc(eyebrow)}</p>
  <h2 class="orb-greet"><span>${greeting(now)}${displayName ? ',' : ''}</span>${displayName ? `<strong>${esc(displayName)}</strong>` : ''}</h2>
  <div class="orb-affirm"><button type="button" class="orb-dice" data-action="orbit-affirm" aria-label="Outra afirmação" title="Outra afirmação"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2Q13.5 10.5 22 12Q13.5 13.5 12 22Q10.5 13.5 2 12Q10.5 10.5 12 2Z" fill="currentColor"/>
  </svg></button><button type="button" class="orb-affirm-text" data-action="orbit-affirm-text">${esc(affirmation)}</button></div>
  <div class="orb-modes"><button type="button" data-action="orbit-low-focus" aria-pressed="${lowFocus}" class="${lowFocus?'is-on':''}">Dia de baixa concentração</button><button type="button" data-action="orbit-low-energy">Modo de baixa energia</button><button type="button" data-action="orbit-edit-home">Editar início</button></div>
 </div>
 <div class="orb-dial"><svg style="overflow:visible" viewBox="0 0 410 410" role="img" aria-label="Relógio de 24 horas de ${short(day)}">
 <defs>
   <radialGradient id="orbGlow">
     <stop stop-color="var(--orb-glow,#FFF7EE)" stop-opacity=".95"/>
     <stop offset="40%" stop-color="var(--orb-glow,#FCE9DE)" stop-opacity=".75"/>
     <stop offset="72%" stop-color="var(--orb-glow,#F9DCCB)" stop-opacity=".35"/>
     <stop offset="100%" stop-color="var(--orb-glow,#F7D5C2)" stop-opacity="0"/>
   </radialGradient>
   <linearGradient id="orbFade">
     <stop offset="52%" stop-color="white"/>
     <stop offset="65%" stop-color="white" stop-opacity=".55"/>
     <stop offset="78%" stop-color="white" stop-opacity=".18"/>
     <stop offset="100%" stop-color="white" stop-opacity=".08"/>
   </linearGradient>
   <mask id="orbHalo" maskUnits="userSpaceOnUse" x="-300" y="-300" width="1010" height="1010">
     <rect x="-300" y="-300" width="1010" height="1010" fill="url(#orbFade)"/>
   </mask>
 </defs>
 <g mask="url(#orbHalo)" pointer-events="none">
 <circle cx="205" cy="205" r="490" fill="url(#orbGlow)"/>
 ${radials}<circle cx="205" cy="205" r="490" fill="none" stroke="var(--orb-accent,#CF8A5C)" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="6 8"/><circle cx="205" cy="205" r="380" fill="none" stroke="var(--orb-accent,#CF8A5C)" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="6 8"/><circle cx="205" cy="205" r="280" fill="none" stroke="var(--orb-accent,#CF8A5C)" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="6 8"/>
 </g>
 <circle cx="205" cy="205" r="204" fill="none" stroke="var(--orb-accent,#D9732F)" stroke-width="1.5"/>
 <circle cx="205" cy="205" r="170" stroke="var(--orb-track,#EBC9AE)" stroke-width="14" fill="none"/>
 ${weekly?'':ring(170,0,progress,'var(--orb-accent,#D9732F)',14)}
 <circle cx="205" cy="205" r="150" fill="none" stroke="var(--orb-accent,#D9732F)" stroke-opacity="0.55" stroke-width="1.5"/>
 ${marks}
 <circle cx="205" cy="205" r="87.5" fill="var(--orb-core,#2A1D16)" style="filter:drop-shadow(0 6px 10px #5c372438)"/>
 <g fill="var(--orb-number,#FFF6E9)" text-anchor="middle" font-family="Poppins,system-ui,sans-serif">${center}</g></svg>${dots}</div>
 <div class="orb-side">
  <div class="orb-nav"><div class="orb-toggle">${control('day','Dia','Dia',!weekly)}${control('week','Semana','Semana',weekly)}</div>
  ${control('prev','‹',weekly?'Semana anterior':'Dia anterior',undefined,'orb-arrow')}${control('next','›',weekly?'Próxima semana':'Próximo dia',undefined,'orb-arrow')}</div>
  <p class="orb-listlabel">${esc(listLabel)}</p>
  <div class="orb-list">${rows||'<p class="orb-free">Dia livre. Nenhum compromisso agendado.</p>'}</div>
  <div class="orb-foot"><p class="orb-tip">${weekly?'Toque em um dia para abrir':'Toque em um círculo para ver os detalhes'}</p>
  <button type="button" class="orb-link" data-action="goto-day" data-v="${day}">Abrir calendário ›</button></div></div>`;
}
export function orbit(){
 requestAnimationFrame(()=>{applySections();applyLowFocus();});
 return `<section class="hub-orbit" style="${paletteStyle(readPalette())}" aria-label="Relógio e agenda" data-date="${today()}" data-mode="day">${orbitContent()}</section>`;
}
export function drawOrbit(el,value){
 if(!el)return;
 const weekly=value==='week'||(value!=='day'&&el.dataset.mode==='week'&&!/^\d{4}-/.test(value||''));
 const step=weekly?7:1;
 const day=value==='today'?today():/^\d{4}-/.test(value||'')?value:addDays(el.dataset.date,value==='next'?step:value==='prev'?-step:0);
 if(day!==el.dataset.date||weekly!==(el.dataset.mode==='week'))selectedId=null;
 const scroll=el.querySelector('.orb-list')?.scrollTop;
 el.dataset.date=day;el.dataset.mode=weekly?'week':'day';
 // Keep the greeting's layout settings and editor controls across clock updates.
 const heading=el.querySelector('.orb-greet');
 el.innerHTML=orbitContent(day,weekly);
 if(heading){
   const next=el.querySelector('.orb-greet');
   heading.querySelector('span').textContent=next.querySelector('span').textContent;
   next.replaceWith(heading);
 }
 if(!value&&el.querySelector('.orb-list'))el.querySelector('.orb-list').scrollTop=scroll||0;
 applySections();applyLowFocus();
}
ACTIONS.orbit=b=>drawOrbit(b.closest('.hub-orbit'),b.dataset.v);
ACTIONS['orbit-select']=b=>{
  selectedId=String(selectedId)===String(b.dataset.id)?null:b.dataset.id;
  drawOrbit(b.closest('.hub-orbit'),null);
};
ACTIONS['orbit-affirm']=b=>{affirmIdx=affirmIdx+1===AFFIRM.length ? (lastPhrase ? -1 : 0) : affirmIdx+1;drawOrbit(b.closest('.hub-orbit'),null);};
ACTIONS['orbit-affirm-text']=()=>{};
ACTIONS['orbit-low-focus']=b=>{
  lowFocus=!lowFocus;
  drawOrbit(b.closest('.hub-orbit'),null);
};
ACTIONS['orbit-low-energy']=()=>{
  document.querySelector('.orb-rest')?.remove();
  const started=Date.now();
  const overlay=document.createElement('div');
  overlay.className='orb-rest';
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-label','Modo de baixa energia');
  overlay.innerHTML=`<div class="orb-rest-inner"><div class="orb-breath" aria-hidden="true"></div><h2>Descansar também é produtivo.</h2><p>Respire com o círculo. Sem pressa.</p><p class="orb-rest-timer" aria-live="off">00:00</p><button type="button" class="orb-rest-ready">Estou pronta →</button></div>`;
  document.body.append(overlay);
  const timer=overlay.querySelector('.orb-rest-timer');
  const tick=setInterval(()=>{
    const s=Math.floor((Date.now()-started)/1000);
    timer.textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  },1000);
  overlay.querySelector('.orb-rest-ready').addEventListener('click',()=>{
    clearInterval(tick);
    overlay.remove();
    toast('Que bom que você descansou. Vamos com calma.');
  });
  overlay.querySelector('.orb-rest-ready').focus();
};
ACTIONS['orbit-edit-home']=()=>{
  const seen=new Map();
  document.querySelectorAll('main.hub [data-home-layout-id]').forEach(el=>{
    const id=el.dataset.homeLayoutId;
    if(id&&id!=='orbit'&&!seen.has(id))seen.set(id,el.dataset.homeLayoutLabel||id);
  });
  const hidden=hiddenSections();
  const rows=[...seen].map(([id,name])=>`<label class="orb-switch-row"><span>${esc(name)}</span><input type="checkbox" class="orb-switch" data-section="${esc(id)}" ${hidden[id]?'':'checked'} aria-label="Mostrar ${esc(name)}"></label>`).join('');
  openModal(modalShell('Editar início',
    `<button type="button" class="btn orb-colors-open" data-action="orbit-colors">Cores do relógio e da agenda</button><div class="orb-edit-home">${rows||'<p>Nenhuma seção editável nesta tela.</p>'}</div>`,
    `<button type="button" class="btn solid" data-action="orbit-edit-done">Pronto</button>`));
  document.querySelectorAll('.orb-switch').forEach(input=>{
    input.addEventListener('change',()=>{
      const next=hiddenSections();
      if(input.checked)delete next[input.dataset.section];else next[input.dataset.section]=true;
      try{localStorage.setItem(SECTIONS_KEY,JSON.stringify(next));}catch{}
      applySections();
    });
  });
};
ACTIONS['orbit-edit-done']=()=>closeModal();

const paletteKey='hub-orbit-colors-v1';
const paletteFields={
  bg:['Fundo','#DCE9F4'], glow:['Gradiente','#FCE9DE'],
  ink:['Texto principal','#16283A'], detail:['Datas e horários','#7A4A21'],
  core:['Centro do relógio','#2A1D16'], number:['Texto do centro','#FFF6E9'],
  accent:['Contorno e progresso','#D9732F'], track:['Anel do relógio','#EBC9AE'],
  marker:['Fundo dos marcadores','#FFFFFF'], week:['Destaque semanal','#9CC4E4'],
  button:['Fundo dos botões','#F8F7EE'], buttonText:['Texto dos botões','#16283A']
};
let demoPalette={};
function readPalette(){
  if(DEMO)return {...demoPalette};
  try{
    const saved=JSON.parse(localStorage.getItem(paletteKey));
    return Object.fromEntries(Object.keys(paletteFields)
      .filter(k=>/^#[0-9a-f]{6}$/i.test(saved?.[k])).map(k=>[k,saved[k]]));
  }catch{return {}}
}
function paletteStyle(colors){
  return Object.entries(colors).map(([k,v])=>'--orb-'+k+':'+v).join(';');
}
ACTIONS['orbit-colors']=()=>{
  let draft=readPalette();
  const fields=Object.entries(paletteFields).map(([key,[label,base]])=>
    `<label><input type="color" data-color="${key}" value="${draft[key]||base}"><span>${label}</span></label>`).join('');
  openModal(modalShell('Cores do relógio e da agenda',
    `<div class="orb-palette">
       <div class="orb-sample" aria-hidden="true">
         <div><small>HOJE</small><strong>Meu dia</strong></div>
         <div class="orb-sample-ring"><b>${parseDay(today()).getDate()}</b><i></i></div>
       </div>
       <button type="button" class="btn" style="margin-top:14px" data-pastel>Experimentar lilás e rosa</button><div class="orb-swatches">${fields}</div>
       <p>${DEMO?'Na prévia, as cores duram até recarregar a página.':'As cores ficam salvas neste navegador para Dia e Semana.'}</p>
     </div>`,
    `<button type="button" class="btn" data-reset-colors>Restaurar padrão</button>
     <button type="button" class="btn" data-action="close-modal">Cancelar</button>
     <button type="button" class="btn solid" data-save-colors>Aplicar</button>`));
  const dialog=modal();
  const sample=dialog.querySelector('.orb-sample');
  const preview=()=>{sample.style.cssText=paletteStyle(draft)};
  preview();
  const inputs=dialog.querySelectorAll('[data-color]');
  inputs.forEach(input=>input.addEventListener('input',()=>{
    draft[input.dataset.color]=input.value;
    preview();
  }));
  const preset=colors=>{
    draft=colors;
    inputs.forEach(input=>input.value=draft[input.dataset.color]||paletteFields[input.dataset.color][1]);
    preview();
  };
  dialog.querySelector('[data-reset-colors]').onclick=()=>preset({});
  dialog.querySelector('[data-pastel]').onclick=()=>preset({bg:'#E8E2FA',glow:'#FFE4E9',ink:'#352245',detail:'#743453',core:'#58213E',number:'#FFFFFF',accent:'#B74374',track:'#E3ABBF',marker:'#FFFFFF',week:'#AD89CE',button:'#F7EFF7',buttonText:'#352245'});
  dialog.querySelector('[data-save-colors]').onclick=()=>{
    if(DEMO)demoPalette=draft;
    else try{localStorage.setItem(paletteKey,JSON.stringify(draft))}
    catch{toast('Não foi possível salvar as cores neste navegador.');return}
    document.querySelectorAll('.hub-orbit').forEach(panel=>{
      for(const key of Object.keys(paletteFields)){
        panel.style.setProperty('--orb-'+key,draft[key]||'');
      }
    });
    closeModal();
  };
};
