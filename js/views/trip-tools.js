import { S, ACTIONS, hooks, esc, icon, today, fmtShort, money, openModal, modalShell, toast, fail, rerender } from '../core.js';
import { items, byId, patch, addBtn, DEFS } from '../kinds.js';
import { tripBudget } from '../hub.js';
import { current, tripPicker } from './itinerary.js?v=journey4';

const stages = DEFS.tripTask.fields.find(f=>f.k==='status').options.map(([key])=>key);
const owner = x => x.data?.owner?.trim() || '';
const stage = x => Math.max(0, stages.indexOf(x.status));
const progress = rows => {
  const done = rows.filter(x=>stage(x)===2).length;
  return {done, pct:rows.length?Math.round(done/rows.length*100):0};
};
const noTrip = () => '<p>Escolha um destino para começar.</p>'+addBtn('trip','Planejar viagem');
ACTIONS['prep-filter'] = b => { S.ui.prepMine=b.dataset.filter==='mine'; rerender(); };
async function updateTask(id,changes) {
  const task=byId(id);
  if (task?.kind!=='tripTask' || task.parent_id!==current()?.id) return;
  try { await patch(task,changes); rerender(); } catch(e) { fail(e); }
}
ACTIONS['prep-take'] = b => updateTask(b.dataset.id,{data:{owner:'Eu'}});
ACTIONS['prep-move'] = b => updateTask(b.dataset.id,{status:stages[b.dataset.stage]});
hooks.after.push(()=>{
  const board=document.querySelector('.prep-board');
  if(!board) return;
  let dragging;
  const clear = ()=>board.querySelectorAll('.prep-over').forEach(c=>c.classList.remove('prep-over'));
  board.ondragstart=e=>{
    dragging=e.target.closest('[data-prep]')?.dataset.prep;
    if(dragging) { e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',dragging); }
  };
  board.ondragover=e=>{
    const col=e.target.closest('[data-column]');
    if(!dragging || !col) return;
    e.preventDefault(); clear(); col.classList.add('prep-over');
  };
  board.ondragend=()=>{clear();dragging=null;};
  board.ondrop=e=>{
    const col=e.target.closest('[data-column]');
    if(!dragging || !col) return;
    e.preventDefault(); clear();
    updateTask(dragging,{status:stages[col.dataset.column]});
    dragging=null;
  };
});
function taskCard(x,i) {
  const id=esc(x.id);
  const move=j=>stages[j]?`<button data-action="prep-move" data-stage="${j}" data-id="${id}" aria-label="Mover ${esc(x.title)} para ${stages[j]}" title="${stages[j]}">${j<i?'‹':'›'}</button>`:'';
  const late=i!==2 && x.day && x.day<today();
  return `<article draggable="true" data-prep="${id}">
    <button class="link-plain" data-action="edit" data-id="${id}">${esc(x.title)} ${icon('edit')}</button>
    <div>${owner(x)?`<b>${esc(owner(x))}</b>`:`<button class="link-plain" data-action="prep-take" data-id="${id}">Assumir</button>`}
    <time class="${late?'bad':''}">${late?'Em atraso · ':''}${x.day===today()?'Hoje':x.day?esc(fmtShort(x.day)):'Sem prazo'}</time>
    <span>${move(i-1)}${move(i+1)}</span></div></article>`;
}
export function tripTasks() {
  const t=current();
  if(!t) return noTrip();
  const mine=S.ui.prepMine;
  const all=items('tripTask').filter(x=>x.parent_id===t.id).sort((a,b)=>(a.day||'9999').localeCompare(b.day||'9999'));
  const rows=mine?all.filter(x=>owner(x).toLowerCase()==='eu'):all;
  const add=(i,cls='solid')=>addBtn('tripTask','Tarefa',{parent:t.id,cls,preset:{day:t.day,status:stages[i],data:{owner:mine?'Eu':''}}});
  return `<div class="trip-tools"><div class="trip-bar">${tripPicker(t)}
    <button data-action="prep-filter" data-filter="all" aria-pressed="${!mine}">Todas</button>
    <button data-action="prep-filter" data-filter="mine" aria-pressed="${!!mine}">Minhas</button>${add(0)}</div>
    <p>Arraste uma tarefa ou use as setas para mudar a etapa. Use “Eu” como responsável pelas suas tarefas.</p>
    <div class="prep-summary">${[...new Set(rows.map(owner))].map(name=>{
      const group=rows.filter(x=>owner(x)===name), {done,pct}=progress(group);
      return `<div><i>${esc(name[0]||'?')}</i><span><b>${esc(name||'Sem responsável')}</b><small>${done} de ${group.length} concluídas</small><progress aria-label="Progresso de ${esc(name||'tarefas sem responsável')}" max="100" value="${pct}"></progress></span></div>`;
    }).join('')}<div><strong>${progress(rows).pct}%</strong>${mine?'das minhas tarefas':'dos preparativos'}</div></div>
    <div class="prep-board">${stages.map((label,i)=>{
      const group=rows.filter(x=>stage(x)===i);
      return `<section data-column="${i}"><header>${label}<span>${group.length}</span></header>${group.map(x=>taskCard(x,i)).join('')}${add(i,'sm ghost')}</section>`;
    }).join('')}</div></div>`;
}

const topics=['Gastronomia','Passeios','Planejamento','Saúde e segurança','Idioma e cultura','Memórias'];
const topicIcons=['🍽️','🗺️','📅','🩺','💬','📸'];
const topicColors=['#ffd6bc','#bddafd','#ffebaa','#cceddc','#dcd2fa','#fad0e3'];
const templates=[
  [0,'Cartão para restaurantes','Traduza minhas restrições para apresentar ao atendente.','Escreva um cartão curto no idioma local com as restrições informadas e uma pergunta sobre ingredientes e contato cruzado. Inclua a tradução de volta para o português. Não presuma alergias.'],
  [1,'Passeio a pé','Combine atrações, pausas e distâncias.','Organize um passeio a pé de três horas por uma região do destino. Indique o ponto inicial, distâncias aproximadas, locais de descanso e uma alternativa acessível.'],
  [2,'Revisar o roteiro','Reduza deslocamentos e identifique conflitos.','Revise os planos dia a dia. Aponte sobreposições, estime os deslocamentos e agrupe atrações próximas sem mover voos ou horários fixos. Preserve intervalos para refeições.'],
  [0,'Onde comer','Encontre opções perto dos passeios.','Sugira opções de almoço e jantar próximas aos planos de cada dia. Compare faixa de preço, distância e necessidade de reserva. Sinalize restrições que devem ser confirmadas diretamente.'],
  [2,'Plano para chuva','Tenha uma alternativa para os programas ao ar livre.','Associe a cada passeio ao ar livre uma alternativa coberta na mesma região. Indique tempo de visita, custo estimado e como reagendar. Não invente previsões.'],
  [2,'Mala por clima','Monte uma lista por pessoa e para o grupo.','Crie um checklist de mala adequado à estação e à duração, separado por pessoa e itens compartilhados. Destaque o que depende da previsão e das regras da companhia aérea.'],
  [0,'Sabores locais','Descubra pratos típicos e mercados.','Escolha cinco pratos regionais com ingredientes, alternativas para minhas restrições e sugestões de mercados. Explique como pedir cada prato no idioma local.'],
  [1,'Bate-volta','Compare três destinos próximos.','Compare três bate-voltas com transporte público, tempo de ida e volta, custo estimado e melhor dia livre. Indique onde consultar os horários oficiais.'],
  [1,'Passeios gratuitos','Explore sem gastar com ingressos.','Crie uma tarde de passeios gratuitos com praças, mirantes e atrações culturais. Diferencie acesso gratuito permanente de datas promocionais.'],
  [3,'Contatos de emergência','Organize canais oficiais e frases úteis.','Monte um cartão de contatos de emergência a confirmar com fontes oficiais locais. Inclua frases para pedir ajuda e os links das autoridades. Não invente telefones.'],
  [3,'Seguro de viagem','Prepare perguntas para a seguradora.','Crie perguntas sobre cobertura, franquia, exclusões e acionamento do seguro no destino. Organize por prioridade e liste os comprovantes a guardar.'],
  [3,'Chegada segura','Planeje o trajeto até a hospedagem.','Compare formas oficiais de transporte na chegada, pontos de embarque e alternativas para atraso ou falta de internet. Peça o bairro de destino se necessário.'],
  [4,'Frases de bolso','Aprenda a pedir ajuda e orientações.','Monte uma tabela com 12 frases úteis no idioma local, a tradução e a pronúncia aproximada para brasileiros. Separe transporte, compras e hospedagem.'],
  [4,'Costumes locais','Entenda gorjetas, horários e etiqueta.','Explique costumes locais em restaurantes, transportes e locais religiosos. Diferencie regras formais de hábitos e evite generalizações.'],
  [4,'Mensagem à hospedagem','Confirme a estadia no idioma local.','Escreva uma mensagem cordial no idioma local para confirmar check-in e guarda de malas. Deixe campos em branco para nome e reserva e inclua versão em português.'],
  [5,'Diário de viagem','Registre lembranças de cada dia.','Crie uma página de diário para cada dia com três perguntas específicas sobre os lugares previstos, incluindo sons, sabores e imprevistos. Não invente experiências.'],
  [5,'Álbum de fotos','Organize suas fotos em capítulos.','Proponha uma sequência de capítulos para um álbum, com títulos curtos, ideias de fotos e espaços para legendas pessoais. Use o roteiro como fio condutor.'],
  [5,'Cartão-postal','Transforme uma lembrança em mensagem.','Pergunte primeiro qual foi a cena mais marcante e quem vai receber a mensagem. Depois escreva três versões de um cartão-postal com até 60 palavras.']
];
export function promptText(t,index) {
  const [topic,,,request]=templates[index], data=t.data||{};
  const context=[`Destino: ${data.place||t.title}${data.country && !data.place?' · '+data.country:''}`,
    `Período: ${t.day||'a definir'} a ${data.back||t.day||'a definir'}`];
  if(data.groupInfo) context.push('Grupo e origens: '+data.groupInfo);
  if(topic===0 && data.foodInfo) context.push('Preferências e restrições: '+data.foodInfo);
  const budget=tripBudget(t);
  if(topic<=2 && budget.est) context.push('Orçamento total previsto: '+money(budget.est));
  if([0,1,2,5].includes(topic)) {
    const plans=items('stop').filter(x=>x.parent_id===t.id && !x.data?.private)
      .map(x=>[x.day,x.data?.time,x.title].filter(Boolean).join(' ')).sort();
    if(plans.length) context.push('Passeios previstos (horários de origem):\n'+plans.join('\n'));
  }
  return context.join('\n')+'\n\n'+request+'\n\nResponda em português. Pergunte pelos dados que faltarem e sinalize informações que precisam de confirmação.';
}
ACTIONS['prompt-filter']=b=>{ S.ui.promptTopic=b.dataset.topic; rerender(); };
function preview(index,text) {
  openModal(modalShell(templates[index][1],
    `<label class="field"><span>Revise antes de copiar</span><textarea id="travel-prompt" class="input" rows="13">${esc(text)}</textarea></label>`,
    `<button class="btn ghost" data-action="close-modal">Fechar</button><button class="btn solid" data-action="prompt-copy" data-index="${index}">Copiar texto</button>`));
}
ACTIONS['prompt-preview']=b=>preview(b.dataset.index,promptText(current(),b.dataset.index));
ACTIONS['prompt-copy']=async b=>{
  const index=b.dataset.index, editor=document.getElementById('travel-prompt');
  const text=editor?.value??promptText(current(),index);
  try { await navigator.clipboard.writeText(text); toast('Prompt copiado.'); }
  catch { if(!editor) preview(index,text); document.getElementById('travel-prompt')?.select(); toast('Use o comando Copiar do dispositivo.'); }
};
export function prompts() {
  const t=current();
  if(!t) return noTrip();
  const selected=S.ui.promptTopic||'all';
  return `<div class="trip-tools"><div class="trip-bar">${tripPicker(t)}<button class="btn sm" data-action="edit" data-id="${esc(t.id)}">${icon('edit')} Editar dados da viagem</button></div>
    <p>Os modelos usam dados da viagem, como datas, grupo, passeios e orçamento. Os de gastronomia também incluem restrições alimentares. Revise antes de compartilhar e confirme traduções de alergias com alguém que fale o idioma.</p>
    <div class="trip-bar">${['all',...topics].map(k=>`<button data-action="prompt-filter" data-topic="${k}" aria-pressed="${selected===k}">${k==='all'?'Todos · '+templates.length:k}</button>`).join('')}</div>
    <div class="prompt-grid">${templates.map(([topic,title,desc],i)=>selected!=='all' && selected!==topics[topic]?'':`<article class="prompt-card" style="--topic-color:${topicColors[topic]}">
    <span class="prompt-spine" aria-hidden="true">${topicIcons[topic]}</span><div>
    <h3>${title}</h3><p>${desc}</p>
    <div class="prompt-actions"><button data-action="prompt-copy" data-index="${i}">${icon('copy')} Copiar prompt</button>
    <button data-action="prompt-preview" data-index="${i}">Ver e editar</button></div></div></article>`).join('')}</div></div>`;
}

// Compare the best available allowance per person without stacking programs.
export function lounge() {
  const t=current();
  if(!t) return noTrip();
  const perks=items('tripPerk').filter(x=>x.parent_id===t.id);
  const people=new Map();
  const types=Object.fromEntries(DEFS.tripPerk.fields.find(f=>f.k==='cat').options);
  const cards=perks.map(x=>{
    const d=x.data||{}, name=owner(x)||'Eu', key=name.toLocaleLowerCase('pt-BR');
    const person=people.get(key)||{name,guests:0,bags:0};
    const guests=d.lounge?Number(d.guests)||0:0, bags=Number(d.bags)||0;
    person.guests=Math.max(person.guests,guests);
    person.bags=Math.max(person.bags,bags);
    person.lounge ||= d.lounge;
    person.priority ||= d.priority;
    if(d.upgrade) (person.upgrades??=[]).push(x.title);
    people.set(key,person);
    const tags=[d.lounge && ('Sala VIP'+(guests?' +'+guests:'')),bags>0 && (bags===1?'1 mala':bags+' malas'),d.priority && 'Prioridade',d.upgrade && 'Upgrade'].filter(Boolean);
    return `<article data-type="${esc(x.cat)}"><header>${esc(types[x.cat]||types.card)}<strong>${esc(name)}</strong></header>
      <h3>${esc(x.title)}</h3><small>${esc(d.tier||'')}</small>
      <div>${tags.map(tag=>`<span>${tag}</span>`).join('')}</div>
      ${x.body?`<p>${esc(x.body)}</p>`:''}<button class="link-plain" data-action="edit" data-id="${esc(x.id)}">Editar</button></article>`;
  }).join('');
  const group=[...people.values()];
  const list=fn=>group.map(fn).filter(Boolean).map(esc).join(' · ');
  const subject=p=>p.name.toLowerCase()==='eu'?'Você':p.name;
  const tips=[
    ['Sala VIP',list(p=>p.lounge && (p.guests?subject(p)+' pode levar '+p.guests+(p.guests===1?' convidado':' convidados'):subject(p)+' tem acesso individual'))],
    ['Hospedagem e voos',list(p=>p.upgrades && subject(p)+' pode solicitar upgrade com '+p.upgrades.join(' ou '))],
    ['Bagagem despachada',list(p=>p.bags && subject(p)+' tem direito a '+p.bags+(p.bags===1?' mala grátis':' malas grátis'))]
  ];
  return `<div class="trip-tools">
    <div class="trip-bar">${tripPicker(t)}${addBtn('tripPerk','Cartão ou programa',{parent:t.id,cls:'solid',preset:{cat:'card',data:{owner:'Eu'}}})}</div>
    <p>Compare os benefícios de cada viajante. Cadastre apenas o nome do cartão ou programa, sem números ou senhas.</p>
    ${cards?`<div class="vip-tips">${tips.filter(([,text])=>text).map(([title,text])=>`<div><strong>${title}</strong>${text}</div>`).join('')}</div>
    <div class="vip-table" tabindex="0" role="region" aria-label="Benefícios por viajante"><table><thead><tr>
    ${['Viajante','Sala VIP','Convidados','Malas grátis','Prioridade','Upgrade'].map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${group.map(p=>`<tr><th scope="row">${esc(p.name)}</th>${[p.lounge?'Sim':'—',p.guests?'+'+p.guests:'—',p.bags||'—',p.priority?'Sim':'—',p.upgrades?'Possível':'—'].map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="vip-wallet">${cards}</div>
    <p>O resumo mostra a maior franquia de cada pessoa, sem somar programas. Confirme as regras com o emissor antes de viajar.</p>`:'<p>Adicione o primeiro cartão ou programa para montar o comparativo desta viagem.</p>'}</div>`;
}
