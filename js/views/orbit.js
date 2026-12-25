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
 const list=events.concat(meetingsOn(day).filter(e=>!e.at));
 const minute=now.getHours()*60+now.getMinutes();
 const from=Math.min(420,...events.map(e=>e.start)),to=Math.max(1380,...events.map(e=>e.end||e.start+1));
 const fraction=m=>Math.max(0,Math.min(1,(m-from)/(to-from)));
 const progress=current?fraction(minute):day<today()?1:0;
 const marks=Array.from({length:4},(_,i)=>{
   const a=i*Math.PI/2,m=Math.round(from+(to-from)*i/4);
   return `<text x="${150+Math.sin(a)*77}" y="${154-Math.cos(a)*77}" text-anchor="middle" font-size="11" fill="#54352e">${at(m)}</text>`;
 }).join('');
 const arcs=events.map((e,i)=>ring(111+7*(i%2),fraction(e.start),Math.max(fraction(e.start)+.008,fraction(e.end||e.start+30)),e.color,6,e.at+' · '+e.t)).join('');
 const rows=list.map(e=>`<button type="button" class="orb-event" data-action="edit" data-id="${esc(e.id)}"><span>${esc(e.at||'Dia todo')}${e.to?' – '+esc(e.to):''}</span><b>${esc(e.t)}</b></button>`).join('');
 const control=(action,text,name,pressed)=>`<button type="button" data-action="orbit" data-v="${action}" aria-label="${name}" ${pressed===undefined?'':'aria-pressed="'+pressed+'"'}>${text}</button>`;
 const count=d=>{
   const n=agendaClockEvents(d).length+meetingsOn(d).filter(e=>!e.at).length;
   return n===1?'1 item':n+' itens';
 };
 const week=weekly?`<div class="orb-days">${dates.map(d=>control(d,dayName(d)+'<b>'+parseDay(d).getDate()+'</b><small>'+count(d)+'</small>',short(d),day===d)).join('')}</div>`:'';
 return `<div class="orb-dial"><svg viewBox="0 0 300 300" role="img" aria-label="Agenda de ${short(day)}, das ${at(from)} às ${at(to)}">
 <circle cx="150" cy="150" r="142" fill="none" stroke="#ce987c"/>
 <circle cx="150" cy="150" r="103" stroke="#ebcbb7" stroke-width="9" fill="none"/>
 ${ring(103,0,progress,'#e77732',9,'Tempo decorrido')}${arcs}
 <circle cx="150" cy="150" r="89" fill="none" stroke="#dcaf96"/>${marks}
 <circle cx="150" cy="150" r="58" fill="#30241f" style="filter:drop-shadow(0 5px 7px #5c372438)"/>
 <g fill="#fff9ef" text-anchor="middle"><text x="150" y="128" font-size="10" letter-spacing="1.5">${current?'HOJE':dayName(day).toUpperCase()}</text>
 <text x="150" y="165" font-size="38" font-weight="750">${parseDay(day).getDate()}</text>
 <text x="150" y="184" font-size="11">${current?at(minute):short(day)}</text></g></svg></div>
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
