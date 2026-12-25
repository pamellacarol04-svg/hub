import { S, esc, icon, today, fmtShort, daysBetween, money, plural } from '../core.js';
import { items, dget, addBtn } from '../kinds.js';
import { trips, nextTrip, tripBudget, tripDays } from '../hub.js';
import { photosOf, img, isPdf, pickButton } from '../photos.js';
import { D, emptyNote } from './common.js?v=knowledge-library-removed-v1';
import { schedule } from './itinerary.js?v=journey4';

function windowCard(title, link, label, content) {
  return `<section class="journey-window"><header><i aria-hidden="true"></i><h3>${title}</h3><a href="#/travel?tab=${link}">${label} ↗</a></header><div>${content}</div></section>`;
}
function postcards(t) {
  const photos = photosOf(t.id).filter(p=>!isPdf(p)).slice(-2);
  return `<div class="journey-pics">${['peak','sea'].map((scene,i)=>{
    const photo = photos[i];
    return photo ? `<button type="button" data-action="photo-view" data-id="${esc(photo.id)}" aria-label="Abrir foto da viagem ${i+1}">${img(photo,{ratio:false})}</button>`
      : `<span class="journey-${scene}" aria-hidden="true"></span>`;
  }).join('')}</div>`;
}
export function tripOverview() {
  const list = trips();
  const t = list.find(x=>x.id===S.ui.trip) || nextTrip() || list.at(-1);
  if (!t) return emptyNote('Qual é o seu próximo destino?',addBtn('trip','Planejar viagem'));
  const id = esc(t.id), now = today(), back = dget(t,'back') || t.day;
  const until = daysBetween(now,t.day), days = tripDays(t);
  const badge = !t.day ? 'Sem data' : until>0 ? `Faltam ${until} dias` : back<now ? 'Concluída' : `Dia ${1-until} de ${days}`;
  const rows = schedule(t,dget(t,'zone') || 'America/Sao_Paulo');
  const next = rows.filter(r=>r.start===null ? r.day>=now : r.start>=Date.now());
  const plans = (next.length ? next : rows).slice(0,3);
  const budget = tripBudget(t), balance = budget.est-budget.act;
  const bag = dget(t,'packing',[]), packed = new Set(D().packed?.[t.id] || []);
  const done = bag.filter(k=>packed.has(k)).length;
  const count = kind => items(kind).filter(x=>x.parent_id===t.id).length;
  const shortcuts = [
    ['itinerary','flight','Roteiro',plural(rows.length,'atividade')],
    ['tripvault','identity','Documentos',plural(count('tripDoc'),'documento')],
    ['memories','stay','Mapa de memórias',plural(count('memoryPlace'),'lugar','lugares')],
    ['trips','insurance','Minha viagem',days===1?'1 dia':days+' dias'],
    ['tripTasks','all','Tarefas',plural(count('tripTask'),'tarefa')],
    ['prompts','ticket','Prompts de IA','Biblioteca'],
    ['lounge','other','Sala VIP',plural(count('tripPerk'),'benefício')],
    ['map','car','Mapa mundial','Países e desejos']
  ];
  return `<div class="journey">
    <div class="journey-tools"><select class="input" aria-label="Selecionar viagem" data-bind="it-trip">${list.map(x=>`<option value="${esc(x.id)}" ${x===t?'selected':''}>${esc(x.title)}</option>`).join('')}</select>
    <button class="btn sm ghost" data-action="edit" data-id="${id}">${icon('edit')} Editar viagem</button>${pickButton(t.id,'Adicionar fotos',{cls:'sm ghost'})}</div>
    <section class="journey-cover">
      <div class="journey-note"><small>${icon('airplane')} ${until===1?'É amanhã':badge}</small>
      <h2>${esc(t.title)}</h2><div><strong>${esc(dget(t,'place') || dget(t,'country') || 'Destino a definir')}</strong>
      ${t.day?`<span>${esc(fmtShort(t.day))} → ${esc(fmtShort(back))} · ${esc(back.slice(0,4))}</span>`:''}</div></div>
      ${postcards(t)}
    </section>
    <nav class="journey-links" aria-label="Atalhos da viagem">${shortcuts.map(([tab,folder,name,detail])=>`<a href="#/travel?tab=${tab}"><img src="trip-vault-${folder}-folder.webp" alt=""><b>${name}</b><small>${detail}</small></a>`).join('')}</nav>
    <div class="journey-grid">
    ${windowCard(next.length?'A seguir':'Roteiro','itinerary','Ver tudo',plans.map(({x,day,time,flight})=>`<button class="journey-plan" data-action="edit" data-id="${esc(x.id)}">${icon(flight?'airplane':'mapPin')}<span><b>${esc(x.title)}</b><small>${esc(fmtShort(day))}${time?' · '+esc(time):''}</small></span></button>`).join('') || '<p>Inclua seu primeiro passeio ou voo.</p><button class="btn sm" data-action="it-add" data-kind="stop">+ Atividade</button>')}
    ${windowCard('Orçamento','trips&amp;section=budget','Detalhes',`<small>Gastos registrados</small><strong class="journey-amount">${esc(money(budget.act))}</strong>
      ${budget.est?`<progress aria-label="Orçamento usado" max="${budget.est}" value="${Math.min(budget.act,budget.est)}"></progress><b>${esc(money(Math.abs(balance)))} ${balance<0?'acima do previsto':'disponíveis'}</b><small>Previsto · ${esc(money(budget.est))}</small>`:'<p>Defina o orçamento em Minha viagem.</p>'}`)}
    ${windowCard('Bagagem','trips&amp;section=packing','Ver lista',bag.length?`<b>${done} de ${bag.length} na mala</b><progress aria-label="Bagagem pronta" max="${bag.length}" value="${done}"></progress>
      ${bag.slice(0,3).map(k=>`<button class="cb ${packed.has(k)?'on':''}" data-action="pack" data-id="${id}" data-v="${esc(k)}" aria-pressed="${packed.has(k)}">${icon('check')}<span>${esc(k)}</span></button>`).join('')}`:`<button class="btn sm" data-action="edit" data-id="${id}">Criar lista de bagagem</button>`)}
    </div>
  </div>`;
}
