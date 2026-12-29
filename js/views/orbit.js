import {ACTIONS, today, addDays, parseDay, esc, S} from '../core.js';
import {weekDays,weekOf,meetingsOn} from '../hub.js';
import {agendaClockEvents} from './agenda-clock.js';
import {at} from './day-fit.js';

const label=(d,options)=>parseDay(d).toLocaleDateString('pt-BR',options);
const short=d=>label(d,{day:'2-digit',month:'short'}).replace(' de ',' ').replace('.','');
const dayName=d=>label(d,{weekday:'short'}).replace('.','');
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
 const dots=events.map(e=>dot(e,...pos(e.start,120))).join('')
   +allDay.map((e,i)=>dot(e,...pos(i*90,141))).join('');
 const rows=list.map(e=>`<button type="button" class="orb-event" data-action="edit" data-id="${esc(e.id)}"><span>${esc(e.at||'Dia todo')}${e.to?' – '+esc(e.to):''}</span><b>${esc(e.t)}</b></button>`).join('');
 const control=(action,text,name,pressed)=>`<button type="button" data-action="orbit" data-v="${action}" aria-label="${name}" ${pressed===undefined?'':'aria-pressed="'+pressed+'"'}>${text}</button>`;
 const count=d=>{
   const n=agendaClockEvents(d).length+meetingsOn(d).filter(e=>!e.at).length;
   return n===1?'1 item':n+' itens';
 };
 const week=weekly?`<div class="orb-days">${dates.map(d=>control(d,dayName(d)+'<b>'+parseDay(d).getDate()+'</b><small>'+count(d)+'</small>',short(d),day===d)).join('')}</div>`:'';
 return `<div class="orb-dial"><svg viewBox="0 0 300 300" role="img" aria-label="Relógio de 24 horas de ${short(day)}">
 <circle cx="150" cy="150" r="141" fill="none" stroke="#D9732F" stroke-width="2"/>
 <circle cx="150" cy="150" r="120" stroke="#EBC9AE" stroke-width="15" fill="none"/>
 ${ring(120,0,progress,'#D9732F',15,'Tempo decorrido')}${marks}
 <circle cx="150" cy="150" r="62" fill="#2A1D16" style="filter:drop-shadow(0 5px 7px #5c372438)"/>
 <g fill="#FFF7EC" text-anchor="middle"><text x="150" y="126" font-size="10" letter-spacing="3">${current?'HOJE':dayName(day).toUpperCase()}</text>
 <text x="150" y="164" font-size="40" font-weight="800">${parseDay(day).getDate()}</text>
 <text x="150" y="186" font-size="11">${count(day)}</text></g></svg>${dots}</div>
 <div class="orb-side"><div class="orb-nav">${control('day','Dia','Dia',!weekly)}${control('week','Semana','Semana',weekly)}<i></i>
 ${!current?control('today','Hoje','Voltar a hoje'):''}${control('prev','‹',weekly?'Semana anterior':'Dia anterior')}${control('next','›',weekly?'Próxima semana':'Próximo dia')}</div>
 <h2>${weekly?short(dates[0])+' – '+short(dates[6]):label(day,{weekday:'long',day:'numeric',month:'long'})}</h2>${week}
 <div class="orb-list">${rows||'<p>Dia livre. Nenhum compromisso agendado.</p>'}</div>
 <button type="button" class="orb-link" data-action="goto-day" data-v="${day}">Abrir calendário →</button></div>`;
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
