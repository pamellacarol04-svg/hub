import { S, ACTIONS, BINDS, hooks, DEMO, esc, icon, today, fmtLong, rerender, toast, fail } from '../core.js';
import { items, save, byId, openEditor } from '../kinds.js';

const allAreas = [
  ['health', 'Saúde física', '#365cff', 'Que cuidado com o corpo cabe na sua rotina?'],
  ['mind', 'Bem-estar emocional', '#009dcc', 'O que ajudaria você a descansar de verdade?'],
  ['career', 'Carreira', '#409b77', 'Qual passo aproximaria você do trabalho que quer?'],
  ['money', 'Finanças', '#ed695b', 'Que hábito traria mais tranquilidade financeira?'],
  ['love', 'Relacionamentos', '#a14bfa', 'De quem você gostaria de se aproximar?'],
  ['family', 'Família', '#e66089', 'Que momento em família você quer reservar?'],
  ['growth', 'Crescimento pessoal', '#ff881c', 'O que você gostaria de experimentar?'],
  ['study', 'Estudos', '#7094eb', 'O que você quer aprender nas próximas semanas?'],
  ['spirit', 'Espiritualidade', '#608fea', 'O que ajuda você a se conectar com seus valores?'],
  ['home', 'Casa', '#f37ebe', 'O que deixaria sua casa mais acolhedora?'],
  ['leisure', 'Lazer e viagens', '#30b7b0', 'O que você quer fazer por diversão?'],
  ['community', 'Contribuição', '#2ab1af', 'Como você gostaria de ajudar alguém?'],
].map(([id, label, color, prompt]) => ({ id, label, color, prompt }));
const areas = allAreas.filter(({id}) => id !== 'spirit' && id !== 'community');
const example = { health:7, mind:6, career:7, money:7, love:6, family:7, growth:7, study:7, home:4, leisure:6 };
const average = (scores, group = areas) => (group.reduce((sum, a) => sum + scores[a.id], 0) / group.length).toFixed(1).replace('.', ',');
const historyRows = () => items('lifeWheel').sort((a, b) => b.day.localeCompare(a.day) || b.created_at.localeCompare(a.created_at));
function currentScores() {
  if (S.ui.wheel?.owner !== S.me) {
    const last = historyRows()[0]?.data?.scores;
    const scores = Object.fromEntries(areas.map(({id}) => {
      const value = last?.[id];
      return [id, Number.isInteger(value) && value >= 1 && value <= 10 ? value : DEMO ? example[id] : 5];
    }));
    S.ui.wheel = { owner: S.me, scores };
  }
  return S.ui.wheel.scores;
}

const previousExample = { health:6, mind:8, career:6, money:5, love:8, family:6, growth:5, study:8, home:6, leisure:5 };
const radarLabels = {
  mind: ['Bem-estar', 'emocional'], growth: ['Crescimento', 'pessoal'],
  leisure: ['Lazer e', 'viagens'],
};
const stepRadius = 14;
const axisAngle = 2 * Math.PI / areas.length;
function point(i, radius) {
  return [Math.sin(i * axisAngle) * radius, -Math.cos(i * axisAngle) * radius];
}

// Lock the selected axis throughout a drag, even when crossing the center.
export function radarValue(x, y, axis) {
  if (axis == null) {
    const distance = Math.hypot(x, y);
    if (distance < 5 || distance > 10 * stepRadius + 10) return null;
    axis = (Math.round(Math.atan2(x, -y) / axisAngle) + areas.length) % areas.length;
  }
  const [dx, dy] = point(axis, 1);
  const score = Math.round((x * dx + y * dy) / stepRadius);
  return { axis, value: Math.max(1, Math.min(10, score)) };
}

hooks.after.push(() => {
  const figure = document.querySelector('.wheel-figure');
  if (!figure) return;
  // The SVG is replaced on each score update, so capture on its stable parent.
  let drag;
  function update(event) {
    const matrix = figure.querySelector('svg').getScreenCTM();
    if (!matrix) return;
    const {x, y} = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const result = radarValue(x, y, drag?.axis);
    if (!result) return;
    if (!drag) {
      figure.setPointerCapture(event.pointerId);
      drag = { pointer: event.pointerId, axis: result.axis };
    }
    const id = areas[result.axis].id;
    const input = figure.closest('.wheel-main').querySelector(`input[data-area="${id}"]`);
    if (input.valueAsNumber === result.value) return;
    input.value = result.value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  figure.onpointerdown = event => {
    if (drag || event.button !== 0 || !event.isPrimary || !event.target.closest('svg')) return;
    update(event);
  };
  figure.onpointermove = event => {
    if (drag?.pointer === event.pointerId) update(event);
  };
  figure.onpointerup = figure.onpointercancel = figure.onlostpointercapture = event => {
    if (drag?.pointer === event.pointerId) drag = null;
  };
});

function chart(scores, history = historyRows()) {
  // While editing, compare against the last save. At rest compare the two latest saves.
  const unchanged = areas.every(a => history[0]?.data.scores[a.id] === scores[a.id]);
  const prior = history[unchanged ? 1 : 0];
  const previous = prior?.data.scores || (DEMO && !history.length ? previousExample : null);
  const compare = areas.every(a => Number.isInteger(previous?.[a.id]) && previous[a.id] >= 1 && previous[a.id] <= 10);
  const polygon = values => areas.map(({id},i) => point(i,stepRadius * values[id])).join(' ');
  const axes = areas.map(({id,label},i) => {
    const [x,y] = point(i,10 * stepRadius);
    const [tx,ty] = point(i,159);
    const lines = radarLabels[id] || [label];
    const anchor = Math.abs(tx) < 1 ? 'middle' : tx > 0 ? 'start' : 'end';
    return `<line x2="${x}" y2="${y}"/>
      <text text-anchor="${anchor}" dominant-baseline="middle">${lines.map((line,j) =>
        `<tspan x="${tx}" y="${ty + (j-(lines.length-1)/2)*16}">${line}</tspan>`).join('')}</text>`;
  }).join('');
  const marks = areas.map(({id,label},i) => {
    const [x,y] = point(i,scores[id]*stepRadius);
    return `<circle cx="${x}" cy="${y}" r="5"><title>${label} · ${scores[id]}/10${compare ? ' · Anterior: '+previous[id]+'/10' : ''}</title></circle>`;
  }).join('');
  return `<svg viewBox="-250 -179 500 358" role="img" aria-label="Roda da Vida, média ${average(scores)} de 10">
    <g class="wheel-grid">${[28,56,84,112,140].map(r => `<polygon points="${areas.map((_,i)=>point(i,r)).join(' ')}"/>`).join('')}${axes}</g>
    <polygon class="wheel-current" points="${polygon(scores)}"/>
    ${compare ? `<polygon class="wheel-previous" points="${polygon(previous)}"/>` : ''}
    ${marks}</svg>
    <div class="wheel-key"><span>Atual</span>${compare ? `<span>Anterior · ${prior ? esc(fmtLong(prior.day)) : 'exemplo'}</span>` : ''}</div>
    <strong>${average(scores)}</strong><span>Média das ${areas.length} áreas</span>`;
}

function lowest(scores) {
  return [...areas].sort((a,b) => scores[a.id] - scores[b.id]).slice(0,3).map(a =>
    `<article data-area="${a.id}" style="--area:${a.color}"><h4>${a.label}</h4><strong>${scores[a.id]}/10</strong>
    <p>${a.prompt}</p><button class="btn sm" data-action="wheel-goal" data-area="${a.id}">${icon('target')} Definir meta</button></article>`).join('');
}
BINDS['wheel-score'] = (input, type) => {
  if (type !== 'input') return;
  const scores = currentScores(), id = input.dataset.area;
  scores[id] = Number(input.value);
  input.style.setProperty('--score', scores[id]);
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
  const area = allAreas.find(a => a.id === (goal?.data?.wheelArea || button.dataset.area));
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
    <p>De 1 a 10, como você se sente em cada área da sua vida hoje? Toque no gráfico, arraste os pontos ou use as barras para ajustar as notas.</p>
    <section class="wheel-main">
      <div class="wheel-figure">${chart(scores, history)}</div>
      <div class="wheel-controls">${areas.map(a => `<label style="--area:${a.color}" class="${scores[a.id] <= 5 ? 'needs-care' : ''}">
        <span>${a.label}</span><input type="range" style="--score:${scores[a.id]}" min="1" max="10" step="1" aria-label="${a.label}" value="${scores[a.id]}" data-bind="wheel-score" data-area="${a.id}"><output>${scores[a.id]}</output></label>`).join('')}
        <div class="inline"><button class="btn solid" data-action="wheel-save">${icon('check')} Salvar avaliação</button>
        <small class="muted">${history.length ? 'Última avaliação em ' + esc(fmtLong(history[0].day)) : DEMO ? 'Notas de exemplo' : 'Nenhuma avaliação salva'}</small></div>
      </div>
    </section>
    <section class="wheel-summary"><h3>Áreas com as menores notas</h3><div class="wheel-low">${lowest(scores)}</div></section>
    ${goals.length ? `<section><h3>Minhas metas</h3>${goals.map(g => `<div class="wheel-goal">
      <button class="btn sm" data-action="toggle" data-id="${esc(g.id)}" data-a="todo" data-b="done" aria-pressed="${g.status === 'done'}">${g.status === 'done' ? 'Concluída' : 'Concluir'}</button>
      <button class="link-plain" data-action="wheel-goal" data-id="${esc(g.id)}">${esc(g.title)} ${icon('edit')}</button>
      <small>${esc(allAreas.find(a => a.id === g.data.wheelArea)?.label)}${g.day ? ' · '+esc(fmtLong(g.day)) : ''}</small></div>`).join('')}</section>` : ''}
    ${history.length ? `<section><h3>Histórico de avaliações</h3>${history.map(row => {
      const recorded = allAreas.filter(a => Number.isInteger(row.data.scores[a.id]));
      return `<details><summary>${esc(fmtLong(row.day))} · Média ${average(row.data.scores, recorded)} (${recorded.length} áreas)</summary>
      <div class="wheel-history">${recorded.map(a => `<span>${a.label} · <b>${esc(row.data.scores[a.id])}/10</b></span>`).join('')}</div></details>`; }).join('')}</section>` : ''}
  </div>`;
}
