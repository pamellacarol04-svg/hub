import {ACTIONS, today, addDays, parseDay, esc, S} from '../core.js';
import {weekDays,weekOf,meetingsOn} from '../hub.js';
import {agendaClockEvents} from './agenda-clock.js';
import {at} from './day-fit.js';

const label=(d,options)=>parseDay(d).toLocaleDateString('pt-BR',options);
const short=d=>label(d,{day:'2-digit',month:'short'}).replace(' de ',' ').replace('.','');
const dayName=d=>label(d,{weekday:'short'}).replace('.','');
const AFFIRM=['Um dia de cada vez, com calma e presença.','Você não precisa dar conta de tudo hoje.','Pequenos passos também são progresso.','Respire. O próximo passo é suficiente.','Seu ritmo também é um caminho.'];
let affirmIdx=new Date().getDate()%AFFIRM.length;
function greeting(now){const h=now.getHours();return h<5?'Ainda acordada':h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';}
function ring(radius,start,end,color,width,title=''){
  const length=Math.max(0,end-start);
  if(!length)return '';
  return `<circle cx="150" cy="150" r="${radius}" fill="none" stroke="${esc(color)}" stroke-width="${width}" pathLength="1" stroke-dasharray="${length} 1" transform="rotate(${start*360-90} 150 150)" stroke-linecap="round"><title>${esc(title)}</title></circle>`;
}
export function orbitContent(day=today(),weekly=false,now=new Date()){
 const current=day===today(), dates=weekDays(weekOf(day));
 const events=agendaClockEvents(day);
 const allDay=meetingsOn(day).filter(e=>!e.at);
 const list=events.concat(allDay);
 const minute=now.getHours()*60+now.getMinutes()+now.getSeconds()/60;
 const progress=current?minute/1440:day<today()?1:0;
 const pos=(m,r)=>{const a=m/1440*Math.PI*2;return [150+Math.sin(a)*r,150-Math.cos(a)*r];};
 const marks=[0,360,720,1080].map(m=>{const [x,y]=pos(m,94);return `<text x="${x}" y="${y+4}" text-anchor="middle" font-size="11" font-weight="700" fill="#8A4B21">${at(m)}</text>`;}).join('');
 const dot=(e,x,y)=>`<button type="button" class="orb-dot" data-action="edit" data-id="${esc(e.id)}" title="${esc((e.at||'Dia todo')+' · '+e.t)}" aria-label="${esc((e.at||'Dia todo')+' '+e.t)}" style="left:${x/3}%;top:${y/3}%;--dot:${esc(e.color||'#D9732F')}">${esc(String(e.t||'?').trim().charAt(0).toUpperCase())}</button>`;
 const count=d=>{
   const n=agendaClockEvents(d).length+meetingsOn(d).filter(e=>!e.at).length;
   return n;
 };
 const weekCount=dates.reduce((s,d)=>s+count(d),0);
 let dots, center;
 if(weekly){
   dots=dates.map((d,i)=>{const [x,y]=pos(i*(1440/7)+720/7,120);return `<button type="button" class="orb-dot orb-daydot${d===today()?' is-today':''}${d===day?' is-sel':''}" data-action="orbit" data-v="${d}" title="${esc(short(d))}" style="left:${x/3}%;top:${y/3}%">${parseDay(d).getDate()}</button>`;}).join('');
   center=`<text x="150" y="122" font-size="10" letter-spacing="2">ESTA SEMANA</text><text x="150" y="164" font-size="40" font-weight="800">${weekCount}</text><text x="150" y="186" font-size="11">itens esta semana</text>`;
 }else{
   dots=events.map(e=>dot(e,...pos(e.start,120))).join('')+allDay.map((e,i)=>dot(e,...pos(i*90,141))).join('');
   center=`<text x="150" y="126" font-size="10" letter-spacing="3">${current?'HOJE':dayName(day).toUpperCase()}</text><text x="150" y="164" font-size="40" font-weight="800">${parseDay(day).getDate()}</text><text x="150" y="186" font-size="11">${count(day)===1?'1 item':count(day)+' itens'}</text>`;
 }
 const rows=weekly
  ? dates.map(d=>`<button type="button" class="orb-event${count(d)?' has':''}" data-action="orbit" data-v="${d}"><i class="orb-pip"></i><span>${esc(dayName(d))}</span><b>${parseDay(d).getDate()} · ${count(d)===1?'1 item':count(d)+' itens'}</b></button>`).join('')
  : list.map(e=>`<button type="button" class="orb-event has" data-action="edit" data-id="${esc(e.id)}"><i class="orb-pip" style="background:${esc(e.color||'#D9732F')}"></i><span>${esc(e.at||'Dia todo')}</span><b>${esc(e.t)}</b></button>`).join('');
 const control=(action,text,name,pressed)=>`<button type="button" data-action="orbit" data-v="${action}" aria-label="${name}" ${pressed===undefined?'':'aria-pressed="'+pressed+'"'}>${text}</button>`;
 const eyebrow=label(today(),{weekday:'long',day:'numeric',month:'long'}).toUpperCase();
 return `<div class="orb-left">
  <p class="orb-eyebrow">${esc(eyebrow)}</p>
  <h2 class="orb-greet"><span>${greeting(now)},</span><strong>Pâmella</strong></h2>
  <div class="orb-affirm"><span aria-hidden="true">✦</span><p>${AFFIRM[affirmIdx]}</p><button type="button" class="orb-dice" data-action="orbit-affirm" aria-label="Outra afirmação"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8" cy="8" r="1.35" fill="currentColor" stroke="none"/><circle cx="16" cy="8" r="1.35" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="1.35" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.35" fill="currentColor" stroke="none"/></svg></button></div>
  <div class="orb-modes"><button type="button">Dia de baixa concentração</button><button type="button">Modo de baixa energia</button><button type="button" data-action="orbit-edit-home">Editar início</button></div>
 </div>
 <div class="orb-dial"><svg style="overflow:visible" viewBox="0 0 300 300"<circle cx="150" cy="150" r="337" fill="none" stroke="#D08A5A" stroke-opacity="0.32" stroke-width="1.5" stroke-dasharray="4.4 5.9"/><circle cx="150" cy="150" r="261" fill="none" stroke="#D08A5A" stroke-opacity="0.42" stroke-width="1.5" stroke-dasharray="4.4 5.9"/><circle cx="150" cy="150" r="193" fill="none" stroke="#D08A5A" stroke-opacity="0.5" stroke-width="1.5" stroke-dasharray="4.4 5.9"/> role="img" aria-label="Relógio de 24 horas de ${short(day)}">
 <circle cx="150" cy="150" r="141" fill="none" stroke="#D9732F" stroke-width="2"/>
 <circle cx="150" cy="150" r="120" stroke="#EBC9AE" stroke-width="15" fill="none"/>
 ${ring(120,0,progress,'#D9732F',15,'Tempo decorrido')}${marks}
 <circle cx="150" cy="150" r="62" fill="#2A1D16" style="filter:drop-shadow(0 5px 7px #5c372438)"/>
 <g fill="#FFF7EC" text-anchor="middle">${center}</g></svg>${dots}</div>
 <div class="orb-side">
  <div class="orb-nav"><div class="orb-toggle">${control('day','Dia','Dia',!weekly)}${control('week','Semana','Semana',weekly)}</div>
  ${!current?control('today','Hoje','Voltar a hoje'):''}${control('prev','‹',weekly?'Semana anterior':'Dia anterior')}${control('next','›',weekly?'Próxima semana':'Próximo dia')}</div>
  <p class="orb-listlabel">${weekly?'ESTA SEMANA':(current?'HOJE':dayName(day).toUpperCase())+' · VISÃO DO DIA'}</p>
  <div class="orb-list">${rows||'<p class="orb-free">Dia livre. Nenhum compromisso agendado.</p>'}</div>
  <p class="orb-tip">Toque em um círculo para ver os detalhes</p>
  <button type="button" class="orb-link" data-action="goto-day" data-v="${day}">Abrir calendário ›</button></div>`;
}
export function orbit(){
 return `<section class="hub-orbit" aria-label="Relógio e agenda" data-date="${today()}" data-mode="day">${orbitContent()}</section>`;
}
export function drawOrbit(el,value){
 const weekly=value==='week'||(value!=='day'&&el.dataset.mode==='week');
 const step=weekly?7:1;
 const day=value==='today'?today():/^\d{4}-/.test(value)?value:addDays(el.dataset.date,value==='next'?step:value==='prev'?-step:0);
 const scroll=el.querySelector('.orb-list')?.scrollTop;
 const focused=el.contains(document.activeElement)?document.activeElement.dataset.v:null;
 el.dataset.date=day;el.dataset.mode=weekly?'week':'day';
 el.innerHTML=orbitContent(day,weekly);
 if(!value)el.querySelector('.orb-list').scrollTop=scroll||0;
 if(focused)Array.from(el.querySelectorAll('[data-v]')).find(b=>b.dataset.v===focused)?.focus({preventScroll:true});
}
ACTIONS.orbit=b=>drawOrbit(b.closest('.hub-orbit'),b.dataset.v);
ACTIONS['orbit-affirm']=b=>{affirmIdx=(affirmIdx+1)%AFFIRM.length;drawOrbit(b.closest('.hub-orbit'),null);};
ACTIONS['orbit-edit-home']=()=>{document.querySelector('[data-action="home-layout-edit"],[data-action="edit-home-layout"]')?.click();};
