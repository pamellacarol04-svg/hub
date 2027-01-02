// Ciclo Menstrual — equivalente ao Period tracker do Sora, no padrao do hub.
// Dados em settings.data.cycle = { logs: { 'YYYY-MM-DD': {flow, symptoms[], note, discharge?} }, prefs: {...} }
import { S, ACTIONS, BINDS, DEMO, esc, icon, today, addDays, parseDay, daysBetween, MONTHS_LONG, fmtShort, fmtLong, rerender, toast, fail } from '../core.js';
import { D, saveData } from './common.js?v=knowledge-library-removed-v1';

const FLOWS = [['none','Nenhum'],['spotting','Escape'],['light','Leve'],['medium','Moderado'],['heavy','Intenso']];
const DISCHARGE_FIELDS = [
  ['amount', 'Quantidade', ['Pouca', 'Moderada', 'Abundante']],
  ['color', 'Cor', ['Transparente', 'Branca', 'Amarela', 'Esverdeada', 'Acinzentada', 'Rosada', 'Marrom', 'Outra']],
  ['texture', 'Consistência', ['Aquosa', 'Cremosa', 'Elástica', 'Pegajosa', 'Espessa', 'Grumosa', 'Espumosa', 'Outra']],
  ['odor', 'Odor', ['Sem odor', 'Habitual', 'Diferente', 'Forte']],
  ['itching', 'Prurido', ['Com prurido', 'Sem prurido']],
];
const SYMPTOMS = [['cramps','Cólica'],['headache','Dor de cabeça'],['bloating','Inchaço'],['breasts','Seios sensíveis'],['back','Dor nas costas'],['acne','Acne'],['cravings','Desejos'],['fatigue','Cansaço']];
const SYM_LABEL = Object.fromEntries(SYMPTOMS);
const PHASES = {
  menstrual: ['Menstrual','#e66089','Descanse sem culpa: calor local, hidratação e ritmo leve ajudam nos dias de fluxo.'],
  follicular: ['Folicular','#7fb069','Energia em alta: ótimo momento para treinos, projetos novos e socializar.'],
  fertile: ['Fértil / Ovulação','#9b7ede','Janela fértil: libido e disposição costumam subir. Lembre que previsão não é método contraceptivo.'],
  luteal: ['Lútea','#e9a13b','Ritmo mais interno: organize, finalize pendências e priorize o sono.'],
  pms: ['TPM','#d64570','Dias sensíveis: reduza cafeína e sal, mova o corpo de leve e seja gentil com você.'],
};
const PREFS = [
  ['headsUp','Avisar 3 dias antes','Um lembrete gentil antes da próxima menstruação prevista.'],
  ['restock','Repor absorventes','Lembrar de conferir o estoque antes do próximo ciclo.'],
  ['partner','Compartilhar com parceiro(a)','Mostrar a fase atual para quem você escolher.'],
  ['quiet','Semana tranquila','Sugerir agenda mais leve nos dias de menstruação.'],
];
function demoLogs() {
  const t = today(); const logs = {};
  const put = (off, flow, symptoms, note='') => { logs[addDays(t, off)] = { flow, symptoms, note }; };
  put(-35,'medium',['cramps','fatigue']); put(-34,'heavy',['cramps']); put(-33,'medium',['bloating']); put(-32,'light',[]); put(-31,'spotting',[]);
  put(-7,'medium',['cramps','back']); put(-6,'heavy',['cramps','headache']); put(-5,'medium',['bloating','fatigue']); put(-4,'light',['acne']); put(-3,'spotting',[]);
  put(-1,'none',['cravings']); put(0,'none',[],'Energia voltando.');
  return logs;
}
function data() {
  const c = D().cycle || {};
  const logs = c.logs ?? (DEMO ? demoLogs() : {});
  return { logs, prefs: c.prefs || {} };
}
async function persist(mut) {
  const cur = data();
  const next = { logs: { ...(cur.logs || {}) }, prefs: { ...(cur.prefs || {}) } };
  mut(next);
  try { await saveData({ cycle: next }); } catch (e) { fail(e); }
  rerender();
}
const isBleed = (l) => l && ['light','medium','heavy'].includes(l.flow);
function analyze(logs, prefs) {
  const days = Object.keys(logs).filter(d => isBleed(logs[d])).sort();
  const starts = days.filter(d => !isBleed(logs[addDays(d,-1)]) && !isBleed(logs[addDays(d,-2)]));
  const lengths = starts.slice(1).map((d,i) => daysBetween(starts[i], d)).filter(n => n >= 15 && n <= 60);
  const recent = lengths.slice(-6);
  const avgCycle = recent.length ? Math.round(recent.reduce((a,b)=>a+b,0)/recent.length) : (Number(prefs.cycleLen) || 28);
  const spans = starts.map(s => { let n=0; while (isBleed(logs[addDays(s,n)])) n++; return n; }).filter(Boolean);
  const avgPeriod = spans.length ? Math.max(1, Math.round(spans.reduce((a,b)=>a+b,0)/spans.length)) : (Number(prefs.periodLen) || 5);
  const variation = recent.length >= 2 ? Math.max(...recent) - Math.min(...recent) : null;
  const t = today();
  const lastStart = [...starts].reverse().find(d => d <= t) || null;
  const next = lastStart ? addDays(lastStart, avgCycle) : null;
  const overdue = next && next < t ? daysBetween(next, t) : 0;
  const ovulation = next ? addDays(next, -14) : null;
  const fertileStart = ovulation ? addDays(ovulation, -5) : null;
  const fertileEnd = ovulation ? addDays(ovulation, 1) : null;
  const cycleDay = lastStart ? daysBetween(lastStart, t) + 1 : null;
  let phase = null;
  if (lastStart) {
    if (isBleed(logs[t]) || cycleDay <= avgPeriod) phase = 'menstrual';
    else if (t >= fertileStart && t <= fertileEnd) phase = 'fertile';
    else if (t < fertileStart) phase = 'follicular';
    else if (daysBetween(t, next) <= 5) phase = 'pms';
    else phase = 'luteal';
  }
  const predicted = new Set(); const fertile = new Set(); const ovDays = new Set();
  if (lastStart) {
    let s = next;
    for (let i=0;i<6;i++) {
      for (let j=0;j<avgPeriod;j++) predicted.add(addDays(s,j));
      const ov = addDays(s,-14); ovDays.add(ov);
      for (let j=-5;j<=1;j++) fertile.add(addDays(ov,j));
      s = addDays(s, avgCycle);
    }
    const ov0 = addDays(lastStart, avgCycle-14); ovDays.add(ov0);
    for (let j=-5;j<=1;j++) fertile.add(addDays(ov0,j));
  }
  const symCount = {};
  Object.values(logs).forEach(l => (l.symptoms||[]).forEach(s => { symCount[s]=(symCount[s]||0)+1; }));
  const topSym = Object.entries(symCount).sort((a,b)=>b[1]-a[1])[0] || null;
  return { starts, lengths, avgCycle, avgPeriod, variation, lastStart, next, overdue, ovulation, fertileStart, fertileEnd, cycleDay, phase, predicted, fertile, ovDays, topSym };
}
ACTIONS['cy-month'] = (b) => { S.ui.cyMonth = (S.ui.cyMonth || 0) + Number(b.dataset.v); rerender(); };
ACTIONS['cy-day'] = (b) => { S.ui.cyDay = b.dataset.d; rerender(); };
ACTIONS['cy-today'] = () => { S.ui.cyDay = today(); S.ui.cyMonth = 0; rerender(); };
ACTIONS['cy-flow'] = (b) => persist(c => { const d=b.dataset.d; c.logs[d] = { ...c.logs[d], flow: b.dataset.v }; });
ACTIONS['cy-discharge'] = b => persist(c => {
  const { d, v } = b.dataset;
  const log = { ...(c.logs[d] || { flow:'none', symptoms:[], note:'' }) };
  if (v === 'clear') delete log.discharge;
  else log.discharge = v === 'present' ? (log.discharge || {}) : null;
  c.logs[d] = log;
});
BINDS['cy-discharge-field'] = (input, type) => {
  if (type !== 'change') return;
  const { d, k } = input.dataset;
  return persist(c => {
    const log = c.logs[d];
    if (!log?.discharge) return;
    const details = { ...log.discharge };
    if (input.value) details[k] = input.value;
    else delete details[k];
    c.logs[d] = { ...log, discharge: details };
  });
};
ACTIONS['cy-sym'] = (b) => persist(c => { const d=b.dataset.d; const cur=c.logs[d]||{flow:'none',symptoms:[],note:''}; const set=new Set(cur.symptoms||[]); if (set.has(b.dataset.v)) set.delete(b.dataset.v); else set.add(b.dataset.v); c.logs[d]={...cur,symptoms:[...set]}; });
ACTIONS['cy-clear'] = (b) => persist(c => { delete c.logs[b.dataset.d]; });
ACTIONS['cy-pref'] = (b) => persist(c => { c.prefs[b.dataset.v] = !c.prefs[b.dataset.v]; });
BINDS['cy-note'] = (t, type) => { if (type !== 'change') return; const v=t.value; persist(c => { const d=t.dataset.d; c.logs[d]={...(c.logs[d]||{flow:'none',symptoms:[]}),note:v}; }); };
BINDS['cy-set'] = (t, type) => { if (type !== 'change') return; const v=Math.max(1,Number(t.value)||0); persist(c => { c.prefs[t.dataset.k]=v; }); };
ACTIONS['cy-report'] = async () => {
  const { logs, prefs } = data(); const a = analyze(logs, prefs);
  const lines = ['Relatório do ciclo menstrual',
    'Ciclo médio: ' + a.avgCycle + ' dias · Menstruação média: ' + a.avgPeriod + ' dias' + (a.variation!=null ? ' · Variação: ' + a.variation + ' dias' : ''),
    'Inícios registrados: ' + (a.starts.map(fmtShort).join(', ') || 'nenhum'),
    'Durações dos ciclos: ' + (a.lengths.join(', ') || '—'),
    'Próxima menstruação prevista: ' + (a.next ? fmtLong(a.next) : '—'),
    'Sintoma mais frequente: ' + (a.topSym ? SYM_LABEL[a.topSym[0]] + ' (' + a.topSym[1] + 'x)' : '—')];
  try { await navigator.clipboard.writeText(lines.join('\n')); toast('Relatório copiado — cole onde quiser compartilhar.'); }
  catch (e) { fail(e); }
};
export function viewCycle() {
  const { logs, prefs } = data();
  const a = analyze(logs, prefs);
  const t = today();
  const sel = S.ui.cyDay || t;
  const selLog = logs[sel] || { flow: 'none', symptoms: [], note: '' };
  const phase = a.phase ? PHASES[a.phase] : null;
  const pct = a.cycleDay ? Math.min(100, Math.round(a.cycleDay / a.avgCycle * 100)) : 0;
  const hero = phase ? `
    <div class="cy-ring" style="--phase:${phase[1]};--progress:${pct}%"><div>Dia<b>${a.cycleDay}</b>de ${a.avgCycle}</div></div>
    <div><small>Fase estimada</small><h3>${phase[0]}</h3>
    <p>${a.overdue ? 'A data prevista já passou. Registre o início do fluxo quando ocorrer.' : 'Próxima menstruação prevista para <b>'+fmtLong(a.next)+'</b>.'}</p></div>
    <div class="cy-window"><small>Janela fértil estimada</small><strong>${fmtShort(a.fertileStart)} – ${fmtShort(a.fertileEnd)}</strong><p>Ovulação prevista em ${fmtShort(a.ovulation)}</p></div>` : `
    <div class="cy-ring cy-empty" aria-hidden="true"><div>${icon('calendar')}</div></div>
    <div><h3>Seu primeiro registro</h3><p>Selecione o dia em que a menstruação começou e marque o fluxo. As primeiras estimativas aparecem aqui.</p></div>`;
  const off = S.ui.cyMonth || 0;
  const base = parseDay(t); const first = new Date(base.getFullYear(), base.getMonth()+off, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const firstIso = `${first.getFullYear()}-${String(first.getMonth()+1).padStart(2,'0')}-01`;
  const cells = Array.from({length:42}, (_,i) => addDays(firstIso, i - startOffset));
  const dayCls = (d) => {
    const l = logs[d]; const cls = ['cy-day'];
    if (parseDay(d).getMonth() !== first.getMonth()) cls.push('other');
    if (isBleed(l)) cls.push('period');
    else if (l && l.flow === 'spotting') cls.push('spotting');
    else if (a.ovDays.has(d) && d >= (a.lastStart||'')) cls.push('ovulation');
    else if (a.predicted.has(d) && d > t) cls.push('predicted');
    else if (a.fertile.has(d) && d >= (a.lastStart||'')) cls.push('fertile');
    if (l?.discharge) cls.push('has-discharge');
    if (d === t) cls.push('today');
    if (d === sel) cls.push('sel');
    return cls.join(' ');
  };
  const calendar = `
    <header class="cy-month">
      <button class="icon-btn" data-action="cy-month" data-v="-1" aria-label="Mês anterior">${icon('back')}</button>
      <h3 style="margin:0">${MONTHS_LONG[first.getMonth()]} ${first.getFullYear()}</h3>
      <button class="icon-btn" data-action="cy-month" data-v="1" aria-label="Próximo mês">${icon('fwd')}</button>
    </header>
    <div class="cy-cal">${['seg','ter','qua','qui','sex','sáb','dom'].map(d=>`<span class="dow">${d}</span>`).join('')}
    ${cells.map(d=>`<button class="${dayCls(d)}" data-action="cy-day" data-d="${d}" aria-pressed="${d===sel}" aria-label="${esc(fmtLong(d))}${logs[d]?.discharge ? ' · Corrimento' : ''}" title="${esc(fmtLong(d))}">${parseDay(d).getDate()}</button>`).join('')}</div>
    <div class="cy-legend"><span><span class="cy-dot" style="background:#e66089"></span>Menstruação</span><span><span class="cy-dot" style="background:#fbd3e0"></span>Escape</span><span><span class="cy-dot" style="background:#e6defa"></span>Fértil</span><span><span class="cy-dot" style="background:#9b7ede"></span>Ovulação</span><span><span class="cy-dot" style="border:2px dashed #e66089;background:#fff"></span>Prevista</span><span><span class="cy-dot cy-discharge-dot"></span>Corrimento</span></div>
`;
  const future = sel > t;
  const logPanel = `
    <header class="cy-log-head"><h3>Registro do dia</h3><button class="cy-today" data-action="cy-today">${icon('calendar')} Hoje</button></header>
    <div class="cy-date">${esc(fmtLong(sel))}</div>
    ${future ? `<p class="small">Dia futuro${a.predicted.has(sel) ? ' — menstruação prevista' : a.ovDays.has(sel) ? ' — ovulação prevista' : a.fertile.has(sel) ? ' — janela fértil prevista' : ''}. O registro abre quando o dia chegar.</p>` : `
    <h4>Fluxo</h4>
    <div class="cy-chips">${FLOWS.map(([k,l])=>`<button class="cy-chip" data-action="cy-flow" data-d="${sel}" data-v="${k}" aria-pressed="${(selLog.flow||'none')===k}"><i aria-hidden="true"></i>${l}</button>`).join('')}</div>
    <h4>Corrimento</h4>
    <div class="cy-chips" role="group" aria-label="Corrimento">
      <button class="cy-chip" data-action="cy-discharge" data-d="${sel}" data-v="absent" aria-pressed="${selLog.discharge === null}">Ausente</button>
      <button class="cy-chip" data-action="cy-discharge" data-d="${sel}" data-v="present" aria-pressed="${!!selLog.discharge}">Presente</button>
      ${selLog.discharge !== undefined ? `<button class="cy-clear" data-action="cy-discharge" data-d="${sel}" data-v="clear" aria-label="Limpar corrimento">Limpar</button>` : ''}
    </div>
    ${selLog.discharge ? `<div class="cy-discharge-fields">${DISCHARGE_FIELDS.map(([key,label,options]) => `
      <label>${label}<select class="input" data-bind="cy-discharge-field" data-d="${sel}" data-k="${key}">
        <option value="">Não informado</option>
        ${options.map(option => `<option${selLog.discharge[key] === option ? ' selected' : ''}>${option}</option>`).join('')}
      </select></label>`).join('')}</div>` : ''}
    <h4>Sintomas</h4>
    <div class="cy-chips">${SYMPTOMS.map(([k,l])=>`<button class="cy-chip" data-action="cy-sym" data-d="${sel}" data-v="${k}" aria-pressed="${(selLog.symptoms||[]).includes(k)}">${l}</button>`).join('')}</div>
    <label class="cy-notes">Nota do dia<input class="cy-note" data-bind="cy-note" data-d="${sel}" placeholder="Como você se sente?" value="${esc(selLog.note||'')}"></label>
    <div class="cy-foot"><span>Salvamento automático</span>${logs[sel] ? `<button class="cy-clear" data-action="cy-clear" data-d="${sel}">Limpar este dia</button>` : ''}</div>`}`;
  const maxLen = Math.max(35, ...a.lengths);
  const chart = a.lengths.length ? `<div class="cy-bars">${a.lengths.slice(-8).map(n=>`<div class="cy-bar"><i style="height:${Math.round(n/maxLen*80)}px"></i>${n}d</div>`).join('')}</div><p class="small muted">Duração de cada ciclo registrado (média de ${a.avgCycle} dias).</p>` : '<p class="small muted">Registre o início de dois ciclos para ver o gráfico de duração.</p>';
  const insights = [
    ['Ciclo médio', a.lengths.length ? a.avgCycle+' dias' : '—'],
    ['Fluxo médio', a.lastStart ? a.avgPeriod+' dias' : '—'],
    ['Variação', a.variation == null ? '—' : a.variation+' dias'],
    ['Sintoma mais frequente', a.topSym ? esc(SYM_LABEL[a.topSym[0]])+' ('+a.topSym[1]+'×)' : '—']
  ].map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
  const plan = PREFS.map(([k,l,d])=>`<div class="cy-toggle"><div><b>${l}</b><div class="small muted">${d}</div></div><button class="cy-sw" data-action="cy-pref" data-v="${k}" aria-pressed="${!!prefs[k]}" aria-label="${l}"></button></div>`).join('')
    + (prefs.restock && a.next ? `<p class="small">Confira absorventes/coletor até ${fmtShort(addDays(a.next,-3))}.</p>` : '');
  const settings = `<div class="cy-set">
      <label>Ciclo típico (dias)<input type="number" min="15" max="60" data-bind="cy-set" data-k="cycleLen" value="${Number(prefs.cycleLen)||28}"></label>
      <label>Menstruação típica (dias)<input type="number" min="1" max="14" data-bind="cy-set" data-k="periodLen" value="${Number(prefs.periodLen)||5}"></label>
    </div><p class="small muted">O HUB usa essas durações até ter registros suficientes para calcular suas médias.</p>`;
  return `<div class="cy-page">
    <section class="cy-hero">${hero}</section>
    <div class="cy-main">
      <section class="cy-card cy-calendar">${calendar}</section>
      <section class="cy-card cy-log">${logPanel}</section>
    </div>
    <div class="cy-more">
      <section class="cy-card"><h3>Meu histórico</h3><dl>${insights}</dl><h4>Duração dos ciclos</h4>${chart}</section>
      <section class="cy-card"><h3>Planejamento</h3>${plan}</section>
      <section class="cy-card"><h3>Ajustes e relatório</h3>${settings}
        <button class="cy-report" data-action="cy-report">${icon('copy')} Copiar relatório para a médica</button>
        <p class="small muted">As previsões são estimativas com base no histórico. Não use como método contraceptivo ou diagnóstico.</p>
      </section>
    </div>
  </div>`;
}
