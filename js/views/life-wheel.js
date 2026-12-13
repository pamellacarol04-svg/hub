import { S, ACTIONS, BINDS, DEMO, esc, icon, today, fmtLong, rerender, toast, fail } from '../core.js';
import { items, save, byId, openEditor } from '../kinds.js';

const areas = [
  ['health', 'Saúde física', '#4965ba', 'Que cuidado com o corpo cabe na sua rotina?'],
  ['mind', 'Bem-estar emocional', '#306d87', 'O que ajudaria você a descansar de verdade?'],
  ['career', 'Carreira', '#409b77', 'Qual passo aproximaria você do trabalho que quer?'],
  ['money', 'Finanças', '#ed695b', 'Que hábito traria mais tranquilidade financeira?'],
  ['love', 'Relacionamentos', '#997bc4', 'De quem você gostaria de se aproximar?'],
  ['family', 'Família', '#e66089', 'Que momento em família você quer reservar?'],
  ['growth', 'Crescimento pessoal', '#ee984c', 'O que você gostaria de experimentar?'],
  ['study', 'Estudos', '#dfae47', 'O que você quer aprender nas próximas semanas?'],
  ['spirit', 'Espiritualidade', '#608fea', 'O que ajuda você a se conectar com seus valores?'],
  ['home', 'Casa', '#ac799f', 'O que deixaria sua casa mais acolhedora?'],
  ['leisure', 'Lazer e viagens', '#9e7957', 'O que você quer fazer por diversão?'],
  ['community', 'Contribuição', '#2ab1af', 'Como você gostaria de ajudar alguém?'],
].map(([id, label, color, prompt]) => ({ id, label, color, prompt }));
const example = [7, 6, 7, 7, 6, 7, 7, 7, 5, 4, 6, 4];
const average = scores => (areas.reduce((sum, a) => sum + scores[a.id], 0) / areas.length).toFixed(1).replace('.', ',');
const historyRows = () => items('lifeWheel').sort((a, b) => b.day.localeCompare(a.day) || b.created_at.localeCompare(a.created_at));
function currentScores() {
  if (S.ui.wheel?.owner !== S.me) {
    const last = historyRows()[0]?.data?.scores;
    const scores = Object.fromEntries(areas.map(({id}, i) => {
      const value = last?.[id];
      return [id, Number.isInteger(value) && value >= 1 && value <= 10 ? value : DEMO ? example[i] : 5];
    }));
    S.ui.wheel = { owner: S.me, scores };
  }
  return S.ui.wheel.scores;
}

function chart(scores) {
  const angle = 2 * Math.PI / areas.length;
  const xy = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  const wedge = (a, r) => `M0 0 L${xy(a,r)} A${r} ${r} 0 0 1 ${xy(a+angle,r)} Z`;
  const segments = areas.map(({id, label, color}, i) => {
    const a = i * angle - Math.PI / 2, score = scores[id];
    const [x, y] = xy(a + angle/2, 131);
    return `<g fill="${color}"><title>${label} · ${score}/10</title>
      <path d="${wedge(a, 160)}" fill-opacity=".10" stroke="white" stroke-width="2"/>
      <path d="${wedge(a, 16*score)}" fill-opacity=".9" stroke="white" stroke-width="1.2"/>
      <text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${score}</text></g>`;
  });
  return `<svg viewBox="-200 -192 400 384" role="img" aria-label="Roda da Vida, média ${average(scores)} de 10">
    ${[32,64,96,128,160].map(r => `<circle r="${r}" fill="none" stroke="#252231" stroke-opacity=".14" stroke-dasharray="2 4"/>`).join('')}
    ${segments.join('')}<circle r="8" fill="#fffdfa" stroke="#252231" stroke-width="2"/></svg>
    <strong>${average(scores)}</strong><span>Média das 12 áreas</span>`;
}

function lowest(scores) {
  return [...areas].sort((a,b) => scores[a.id] - scores[b.id]).slice(0,3).map(a =>
    `<article style="--area:${a.color}"><h4>${a.label}</h4><strong>${scores[a.id]}/10</strong>
    <p>${a.prompt}</p><button class="btn sm" data-action="wheel-goal" data-area="${a.id}">${icon('target')} Definir meta</button></article>`).join('');
}
BINDS['wheel-score'] = (input, type) => {
  if (type !== 'input') return;
  const scores = currentScores(), id = input.dataset.area;
  scores[id] = Number(input.value);
  input.nextElementSibling.value = input.value;
  input.closest('label').classList.toggle('needs-care', scores[id] <= 5);
  document.querySelector('.wheel-figure').innerHTML = chart(scores);
  document.querySelector('.wheel-low').innerHTML = lowest(scores);
};

ACTIONS['wheel-save'] = async button => {
  if (button.disabled) return;
  button.disabled = true;
  const scores = { ...currentScores() };
  try {
    await save({ kind: 'lifeWheel', day: today(), title: 'Roda da Vida', data: { scores } });
    toast('Avaliação salva.');
    rerender();
  } catch (e) { fail(e); } finally { button.disabled = false; }
};
ACTIONS['wheel-goal'] = button => {
  const goal = button.dataset.id ? byId(button.dataset.id) : null;
  const area = areas.find(a => a.id === (goal?.data?.wheelArea || button.dataset.area));
  if (!area) return;
  openEditor('goal', goal || { num: Number(today().slice(0,4)), status: 'todo', data: { wheelArea: area.id } }, {
    title: `Meta · ${area.label}`,
    fields: [
      { k:'title', type:'text', req:true, wide:true, label:'Minha meta', ph:area.prompt },
      { k:'day', type:'date', label:'Prazo (opcional)' },
      { k:'body', type:'textarea', label:'Primeiro passo', wide:true, rows:2 },
    ],
  });
};

export function viewWheel() {
  const scores = currentScores(), history = historyRows();
  const goals = items('goal').filter(g => g.data?.wheelArea);
  return `<h2>Roda da Vida</h2><div class="life-wheel">
    <p>De 1 a 10, como você se sente em cada área da sua vida hoje? Ajuste as notas para ver a roda mudar.</p>
    <section class="wheel-main">
      <div class="wheel-figure">${chart(scores)}</div>
      <div class="wheel-controls">${areas.map(a => `<label style="--area:${a.color}" class="${scores[a.id] <= 5 ? 'needs-care' : ''}">
        <span>${a.label}</span><input type="range" min="1" max="10" step="1" aria-label="${a.label}" value="${scores[a.id]}" data-bind="wheel-score" data-area="${a.id}"><output>${scores[a.id]}</output></label>`).join('')}
        <div class="inline"><button class="btn solid" data-action="wheel-save">${icon('check')} Salvar avaliação</button>
        <small class="muted">${history.length ? 'Última avaliação em ' + esc(fmtLong(history[0].day)) : DEMO ? 'Notas de exemplo' : 'Nenhuma avaliação salva'}</small></div>
      </div>
    </section>
    <section><h3>Áreas com as menores notas</h3><div class="wheel-low">${lowest(scores)}</div></section>
    ${goals.length ? `<section><h3>Minhas metas</h3>${goals.map(g => `<div class="wheel-goal">
      <button class="btn sm" data-action="toggle" data-id="${esc(g.id)}" data-a="todo" data-b="done" aria-pressed="${g.status === 'done'}">${g.status === 'done' ? 'Concluída' : 'Concluir'}</button>
      <button class="link-plain" data-action="wheel-goal" data-id="${esc(g.id)}">${esc(g.title)} ${icon('edit')}</button>
      <small>${esc(areas.find(a => a.id === g.data.wheelArea)?.label)}${g.day ? ' · '+esc(fmtLong(g.day)) : ''}</small></div>`).join('')}</section>` : ''}
    ${history.length ? `<section><h3>Histórico de avaliações</h3>${history.map(row => `<details><summary>${esc(fmtLong(row.day))} · Média ${average(row.data.scores)}</summary>
      <div class="wheel-history">${areas.map(a => `<span>${a.label} · <b>${esc(row.data.scores[a.id])}/10</b></span>`).join('')}</div></details>`).join('')}</section>` : ''}
  </div>`;
}
