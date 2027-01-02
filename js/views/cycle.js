// Ciclo Menstrual — equivalente ao Period tracker do Sora, no padrao do hub.
// Dados em settings.data.cycle = { logs: { 'YYYY-MM-DD': {flow, symptoms[], symptomLevels{}, mood, energy, libido, sex, pillTaken, note, discharge?} }, prefs: {...}, contraceptive: {...} }
// Registros antigos (sem os campos novos) continuam validos: tudo e opcional.
import { S, ACTIONS, BINDS, DEMO, esc, icon, today, addDays, parseDay, daysBetween, MONTHS_LONG, fmtShort, fmtLong, rerender, toast, fail } from '../core.js';
import { D, saveData } from './common.js?v=knowledge-library-removed-v1';
import { items, save, patch, remove } from '../kinds.js';

const FLOWS = [['none','Nenhum'],['spotting','Escape'],['light','Leve'],['medium','Moderado'],['heavy','Intenso']];
const DISCHARGE_FIELDS = [
  ['amount','Quantidade',['Pouca','Moderada','Abundante']],
  ['color','Cor',['Transparente','Branca','Amarela','Esverdeada','Acinzentada','Rosada','Marrom','Outra']],
  ['texture','Consistência',['Aquosa','Cremosa','Elástica','Pegajosa','Espessa','Grumosa','Espumosa','Outra']],
  ['odor','Odor',['Sem odor','Habitual','Diferente','Forte']],
  ['itching','Prurido',['Com prurido','Sem prurido']],
];
const SYMPTOMS = [['cramps','Cólica'],['headache','Dor de cabeça'],['bloating','Inchaço'],['breasts','Seios sensíveis'],['back','Dor nas costas'],['acne','Acne'],['cravings','Desejos'],['fatigue','Cansaço'],['mood','Humor'],['nausea','Náusea']];
const SYM_LABEL = Object.fromEntries(SYMPTOMS);
const LEVELS = [[1,'Leve','L'],[2,'Moderado','M'],[3,'Forte','F']];
const LEVEL_LABEL = { 1:'leve', 2:'moderado', 3:'forte' };
const MOODS = [['bem','Bem'],['normal','Normal'],['irritada','Irritada'],['triste','Triste'],['ansiosa','Ansiosa']];
const SCALES = [['baixa','Baixa'],['normal','Normal'],['alta','Alta']];
const SEX = [['protected','Com proteção'],['unprotected','Sem proteção']];
const METHODS = [['none','Nenhum'],['pill','Pílula'],['injection','Injetável'],['iud','DIU'],['implant','Implante'],['ring','Anel vaginal'],['patch','Adesivo'],['other','Outro']];
const METHOD_LABEL = Object.fromEntries(METHODS);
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
  const put = (off, flow, symptoms, note='') => { logs[addDays(t,off)] = { flow, symptoms, note }; };
  put(-35,'medium',['cramps','fatigue']); put(-34,'heavy',['cramps']); put(-33,'medium',['bloating']); put(-32,'light',[]); put(-31,'spotting',[]);
  put(-7,'medium',['cramps','back']); put(-6,'heavy',['cramps','headache']); put(-5,'medium',['bloating','fatigue']); put(-4,'light',['acne']); put(-3,'spotting',[]);
  put(-1,'none',['cravings']); put(0,'none',[],'Energia voltando.');
  return logs;
}
function data() {
  const c = D().cycle || {};
  const logs = c.logs ?? (DEMO ? demoLogs() : {});
  return { logs, prefs: c.prefs || {}, contraceptive: c.contraceptive || {} };
}
async function persist(mut) {
  const cur = data();
  const next = { logs: { ...(cur.logs || {}) }, prefs: { ...(cur.prefs || {}) }, contraceptive: { ...(cur.contraceptive || {}) } };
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
  const avgCycle = recent.length ? Math.round(recent.reduce((a,b)=>a+b,0)/recent.length) : (Number(prefs.cycleLength) || 28);
  const spans = starts.map(s => { let n=0; while (isBleed(logs[addDays(s,n)])) n++; return n; }).filter(n => n >= 1 && n <= 12);
  const avgPeriod = spans.length ? Math.max(1, Math.round(spans.reduce((a,b)=>a+b,0)/spans.length)) : 5;
  const variation = recent.length >= 2 ? Math.max(...recent) - Math.min(...recent) : null;
  const t = today();
  const lastStart = [...starts].reverse().find(d => d <= t) || null;
  const next = lastStart ? addDays(lastStart, avgCycle) : null;
  const overdue = next && next < t ? daysBetween(next, t) : 0;
  const cycleDay = lastStart ? daysBetween(lastStart, t) + 1 : null;
  const untilNext = next ? daysBetween(t, next) : null;
  const ovulation = next ? addDays(next, -14) : null;
  const fertileStart = ovulation ? addDays(ovulation, -5) : null;
  const fertileEnd = ovulation ? addDays(ovulation, 1) : null;
  let phase = 'follicular';
  if (lastStart && cycleDay <= avgPeriod) phase = 'menstrual';
  else if (fertileStart && t >= fertileStart && t <= fertileEnd) phase = 'fertile';
  else if (untilNext != null && untilNext <= 5 && untilNext >= 0) phase = 'pms';
  else if (ovulation && t > fertileEnd) phase = 'luteal';
  const inFertile = (d) => fertileStart && d >= fertileStart && d <= fertileEnd;
  const isPredicted = (d) => {
    if (!next) return false;
    for (let k = 0; k < 3; k++) {
      const s = addDays(next, k * avgCycle);
      if (d >= s && d < addDays(s, avgPeriod)) return true;
    }
    return false;
  };
  return { starts, lengths, recent, avgCycle, avgPeriod, variation, lastStart, next, overdue, cycleDay, untilNext, ovulation, fertileStart, fertileEnd, phase, inFertile, isPredicted };
}
function phaseOf(date, logs, a) {
  const prev = [...a.starts].reverse().find(s => s <= date);
  if (!prev) return 'Sem ciclo anterior';
  const idx = daysBetween(prev, date);
  if (isBleed(logs[date]) || idx < a.avgPeriod) return 'Menstrual';
  const nxt = a.starts.find(s => s > date);
  const untilNext = nxt ? daysBetween(date, nxt) : a.avgCycle - idx;
  if (untilNext >= 12 && untilNext <= 16) return 'Fértil / Ovulação';
  if (untilNext <= 5) return 'TPM';
  if (untilNext < 12) return 'Lútea';
  return 'Folicular';
}
function pillStatus(contra) {
  if (!contra || contra.method !== 'pill' || !contra.pillStart) return null;
  const active = Math.max(1, Number(contra.pillActiveDays) || 21);
  const pause = Math.max(0, Number(contra.pillPauseDays) ?? 7);
  const total = active + pause;
  if (!total) return null;
  let diff = daysBetween(contra.pillStart, today()) % total;
  if (diff < 0) diff += total;
  if (diff < active) return { state:'active', day: diff + 1, active, pause, resume: null };
  return { state:'pause', day: diff - active + 1, active, pause, resume: addDays(today(), total - diff) };
}
function patternAlerts(logs, a) {
  const alerts = [];
  const t = today();
  if (a.lengths.length >= 3) {
    const prev = a.lengths.slice(0, -1), latest = a.lengths[a.lengths.length - 1];
    const lo = Math.min(...prev), hi = Math.max(...prev);
    if (latest < lo - 2 || latest > hi + 2) alerts.push({ title:'Ciclo fora da sua faixa habitual', detail:`O último ciclo teve ${latest} dias; os anteriores variaram entre ${lo} e ${hi} dias.` });
    else if (latest < 21 || latest > 35) alerts.push({ title:'Ciclo fora da faixa usual', detail:`O último ciclo teve ${latest} dias.` });
  }
  if (a.lastStart) {
    const limit = (a.recent.length ? Math.max(...a.recent) : 35) + 3;
    const elapsed = daysBetween(a.lastStart, t);
    if (elapsed > limit) alerts.push({ title:'Ciclo atual mais longo que o habitual', detail:`Já são ${elapsed} dias desde o início da última menstruação (${fmtShort(a.lastStart)}), acima do seu maior ciclo recente.` });
  }
  const spotting = Object.keys(logs).filter(d => logs[d] && logs[d].flow === 'spotting').sort();
  const inter = spotting.filter(d => !a.starts.some(s => { const diff = daysBetween(s, d); return diff >= -2 && diff <= a.avgPeriod + 2; }));
  if (inter.length) alerts.push({ title:'Escape entre menstruações', detail:`Registrado em ${inter.slice(-4).map(fmtShort).join(', ')}${inter.length > 4 ? ` e mais ${inter.length - 4} dia(s)` : ''}.` });
  const recentSpotting = spotting.filter(d => daysBetween(d, t) >= 0 && daysBetween(d, t) <= 90);
  if (recentSpotting.length >= 3) alerts.push({ title:'Escape repetido', detail:`${recentSpotting.length} dias de escape nos últimos 90 dias.` });
  const itching = Object.keys(logs).filter(d => logs[d] && logs[d].discharge && logs[d].discharge.itching === 'Com prurido').sort();
  const itchingMonths = new Set(itching.map(d => d.slice(0,7)));
  const recentItching = itching.filter(d => daysBetween(d, t) >= 0 && daysBetween(d, t) <= 60);
  if (recentItching.length >= 3 || itchingMonths.size >= 2) alerts.push({ title:'Prurido recorrente', detail:`${itching.length} dia(s) com prurido registrados${itching.length ? `, o mais recente em ${fmtShort(itching[itching.length-1])}` : ''}.` });
  return alerts;
}
// Liga os interruptores de aviso as tarefas/lembretes do hub (kind 'task'),
// sem duplicar: cada lembrete do ciclo tem source='cycle' e cycleKey proprio.
let lastReminderSig = '';
async function syncReminders(cyc, a) {
  if (DEMO) return;
  const t = today();
  const desired = [];
  const dueFrom = (d) => (d && d < t ? t : d);
  if (cyc.prefs.headsUp && a.next) desired.push({ cycleKey:'headsUp', title:'🌸 Menstruação prevista em 3 dias', due: dueFrom(addDays(a.next, -3)) });
  if (cyc.prefs.restock && a.next) desired.push({ cycleKey:'restock', title:'🩸 Repor absorventes', due: dueFrom(addDays(a.next, -5)) });
  const contra = cyc.contraceptive || {};
  if (contra.method === 'pill' && contra.reminder) {
    const st = pillStatus(contra);
    if (st && st.state === 'pause') desired.push({ cycleKey:'pill', title:'💊 Retomar o anticoncepcional (fim da pausa)', due: st.resume });
    else if (st) {
      const taken = cyc.logs[t] && cyc.logs[t].pillTaken;
      if (!taken) desired.push({ cycleKey:'pill', title:'💊 Tomar o anticoncepcional', due: t });
      else if (st.day < st.active) desired.push({ cycleKey:'pill', title:'💊 Tomar o anticoncepcional', due: addDays(t, 1) });
      else desired.push({ cycleKey:'pill', title:'💊 Pausa do anticoncepcional — retomar depois da pausa', due: addDays(t, 1 + st.pause) });
    }
  }
  const sig = JSON.stringify(desired) + '|' + t;
  if (sig === lastReminderSig) return;
  lastReminderSig = sig;
  const existing = items('task').filter(x => x.status !== 'done').map(x => { const d = x.data || {}; const legacy = desired.find(w => w.title === x.title); return { id: x.id, title: x.title, due: x.day, cycleKey: d.source === 'cycle' ? d.cycleKey : (legacy ? legacy.cycleKey : null), raw: x }; }).filter(x => x.cycleKey);
  for (const want of desired) {
    const matches = existing.filter(x => x.cycleKey === want.cycleKey); const found = matches[0]; for (const extra of matches.slice(1)) await remove(extra.id);
    if (!found) await save({ kind:'task', title: want.title, day: want.due, status:'todo', data:{ source:'cycle', cycleKey: want.cycleKey, area:'Saúde' } });
    else if (found.title !== want.title || found.due !== want.due) await patch(found.raw, { title: want.title, day: want.due, data:{ source:'cycle', cycleKey: want.cycleKey, area:'Saúde' } });
  }
  for (const x of existing) if (!desired.some(w => w.cycleKey === x.cycleKey)) await remove(x.id);
}
function ringSvg(a) {
  const R = 84, C = 2 * Math.PI * R;
  const frac = a.cycleDay ? Math.min(1, a.cycleDay / a.avgCycle) : 0;
  const seg = (from, to, color) => {
    const len = Math.max(0, (to - from) / a.avgCycle) * C;
    return `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${color}" stroke-width="13" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-(from / a.avgCycle) * C).toFixed(1)}" transform="rotate(-90 100 100)" opacity=".85"/>`;
  };
  const ovDay = a.avgCycle - 14;
  return `<svg viewBox="0 0 200 200" class="cycle-ring" aria-hidden="true">
    <circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--line)" stroke-width="13" opacity=".55"/>
    ${seg(0, a.avgPeriod, '#e66089')}${seg(ovDay - 5, ovDay + 1, '#9b7ede')}
    <circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 100 100)"/>
  </svg>`;
}
function chipGroup(field, options, current) {
  return `<div class="cycle-flow-row">${options.map(([v,l]) => `<button class="chip ${current === v ? 'on' : ''}" data-action="cycle-field" data-field="${field}" data-value="${v}" aria-pressed="${current === v}">${l}</button>`).join('')}</div>`;
}
export function cycleView() {
  const cyc = data();
  const { logs, prefs } = cyc;
  const contra = cyc.contraceptive || {};
  const a = analyze(logs, prefs);
  syncReminders(cyc, a).catch(() => {});
  const alerts = patternAlerts(logs, a);
  const t = today();
  const sel = S.cycleSel && /^\d{4}-\d{2}-\d{2}$/.test(S.cycleSel) ? S.cycleSel : t;
  const log = logs[sel] || { flow:'none', symptoms:[], note:'' };
  const symLevels = log.symptomLevels || {};
  const discharge = log.discharge || {};
  const dischargeOpen = S.cycleDischargeOpen || Object.values(discharge).some(Boolean);
  const base = S.cycleMonth ? parseDay(S.cycleMonth + '-01') : parseDay(t);
  const y = base.getFullYear(), m = base.getMonth();
  const first = new Date(y, m, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push('<span class="cycle-day blank"></span>');
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const l = logs[ds];
    const cls = ['cycle-day'];
    if (l && l.flow && l.flow !== 'none') cls.push('flow-' + l.flow);
    else if (a.isPredicted(ds)) cls.push('predicted');
    if (a.inFertile(ds)) cls.push('fertile');
    if (ds === a.ovulation) cls.push('ovulation');
    if (ds === t) cls.push('today');
    if (ds === sel) cls.push('sel');
    const label = `${d} de ${MONTHS_LONG[m]}${l && l.flow && l.flow !== 'none' ? ', fluxo ' + (FLOWS.find(f => f[0] === l.flow)?.[1] || l.flow).toLowerCase() : ''}${a.isPredicted(ds) ? ', menstruação prevista' : ''}${a.inFertile(ds) ? ', janela fértil' : ''}`;
    cells.push(`<button class="${cls.join(' ')}" data-action="cycle-day" data-date="${ds}" aria-label="${esc(label)}" aria-pressed="${ds === sel}"><span>${d}</span>${l && ((l.symptoms || []).length || l.note) ? '<i class="cycle-dot"></i>' : ''}</button>`);
  }
  const phase = PHASES[a.phase];
  const symCounts = {};
  Object.values(logs).forEach(l => (l.symptoms || []).forEach(s => { symCounts[s] = (symCounts[s] || 0) + 1; }));
  const topSyms = Object.entries(symCounts).sort((x, z) => z[1] - x[1]).slice(0, 5);
  const history = a.starts.slice(-6).reverse().map((s, i, arr) => {
    const idx = a.starts.indexOf(s);
    const len = idx > 0 ? daysBetween(a.starts[idx-1], s) : null;
    let span = 0; while (isBleed(logs[addDays(s, span)])) span++;
    return { s, len, span };
  });
  const pst = pillStatus(contra);
  const alertsHtml = `<section class="card cycle-card" aria-label="Padrões para observar">
      <div class="card-head"><span class="card-title">${icon('bell')} Padrões para observar</span></div>
      ${alerts.length ? alerts.map(al => `<p style="margin:6px 0"><strong>${esc(al.title)}.</strong> <span class="muted">${esc(al.detail)}</span></p>`).join('') + '<p class="muted" style="margin:8px 0 0">Isto não é um diagnóstico. Se o padrão se repetir ou vier com dor, febre ou mal-estar, procure avaliação médica.</p>' : '<p class="muted" style="margin:0">Nenhum padrão fora do seu habitual nos registros atuais.</p>'}
    </section>`;
  return `<div class="cycle-wrap">
    <div class="cycle-grid">
      <div class="cycle-col">
        <section class="card cycle-card cycle-hero">
          <div class="cycle-ring-box">${ringSvg(a)}
            <div class="cycle-ring-center">
              ${a.cycleDay ? `<strong>Dia ${a.cycleDay}</strong><span>do ciclo</span>` : '<strong>—</strong><span>sem registro</span>'}
            </div>
          </div>
          <div class="cycle-hero-info">
            <span class="cycle-phase-pill" style="--phase:${phase[1]}">Fase ${phase[0]}</span>
            <h2>${a.next ? (a.overdue ? `Menstruação prevista há ${a.overdue} dia${a.overdue > 1 ? 's' : ''}` : a.untilNext === 0 ? 'Menstruação prevista para hoje' : `Próxima menstruação em ${a.untilNext} dia${a.untilNext > 1 ? 's' : ''}`) : 'Registre o primeiro dia de fluxo'}</h2>
            <p class="muted">${a.next ? `Previsão: <strong>${fmtLong(a.next)}</strong>${a.fertileStart ? ` · Janela fértil: ${fmtShort(a.fertileStart)} a ${fmtShort(a.fertileEnd)}` : ''}` : 'Toque em um dia do calendário e marque o fluxo para começar as previsões.'}</p>
            <div class="cycle-hero-actions">
              <button class="btn primary" data-action="cycle-today">Registrar hoje</button>
              <button class="btn" data-action="cycle-report">${icon('doc')} Relatório para a médica</button>
            </div>
          </div>
        </section>
        <section class="card cycle-card">
          <div class="card-head cycle-cal-head">
            <button class="icon-btn" data-action="cycle-month" data-dir="-1" aria-label="Mês anterior">‹</button>
            <span class="card-title">${MONTHS_LONG[m]} ${y}</span>
            <button class="icon-btn" data-action="cycle-month" data-dir="1" aria-label="Próximo mês">›</button>
          </div>
          <div class="cycle-week">${['S','T','Q','Q','S','S','D'].map(d => `<span>${d}</span>`).join('')}</div>
          <div class="cycle-cal">${cells.join('')}</div>
          <div class="cycle-legend">
            <span><i class="lg flow"></i>Menstruação</span><span><i class="lg predicted"></i>Previsão</span>
            <span><i class="lg fertile"></i>Janela fértil</span><span><i class="lg ovulation"></i>Ovulação</span>
          </div>
        </section>
        <section class="card cycle-card cycle-phase-card" style="--phase:${phase[1]}">
          <div class="card-head"><span class="card-title">${icon('sparkle')} Fase ${phase[0]}</span></div>
          <p>${phase[2]}</p>
        </section>
        ${alertsHtml}
      </div>
      <div class="cycle-col">
        <section class="card cycle-card" aria-label="Registro do dia">
          <div class="card-head"><span class="card-title">${icon('pen')} ${sel === t ? 'Hoje' : fmtLong(sel)}</span><span class="muted">${esc(phaseOf(sel, logs, a))}</span></div>
          <p class="cycle-label">Fluxo</p>
          <div class="cycle-flow-row">${FLOWS.map(([v,l]) => `<button class="chip ${log.flow === v ? 'on' : ''}" data-action="cycle-flow" data-flow="${v}" aria-pressed="${log.flow === v}">${l}</button>`).join('')}</div>
          <p class="cycle-label">Sintomas <span class="muted">(marque e escolha a intensidade)</span></p>
          <div class="cycle-sym-row">${SYMPTOMS.map(([v,l]) => {
            const on = (log.symptoms || []).includes(v);
            const lvl = symLevels[v] || 2;
            return `<span style="display:inline-flex;flex-direction:column;gap:3px;align-items:stretch"><button class="chip ${on ? 'on' : ''}" data-action="cycle-sym" data-sym="${v}" aria-pressed="${on}">${l}</button><span style="display:flex;gap:3px;justify-content:center">${LEVELS.map(([n,nl,short]) => `<button class="chip ${on && lvl === n ? 'on' : ''}" style="padding:1px 7px;font-size:11px;opacity:${on ? 1 : .45}" data-action="cycle-sym-level" data-sym="${v}" data-level="${n}" aria-label="${l} ${nl.toLowerCase()}" aria-pressed="${on && lvl === n}">${short}</button>`).join('')}</span></span>`;
          }).join('')}</div>
          <p class="cycle-label">Humor</p>${chipGroup('mood', MOODS, log.mood)}
          <p class="cycle-label">Energia</p>${chipGroup('energy', SCALES, log.energy)}
          <p class="cycle-label">Libido</p>${chipGroup('libido', SCALES, log.libido)}
          <p class="cycle-label">Relação sexual</p>${chipGroup('sex', SEX, log.sex)}
          ${contra.method === 'pill' ? `<p class="cycle-label">Anticoncepcional</p><div class="cycle-flow-row"><button class="chip ${log.pillTaken ? 'on' : ''}" data-action="cycle-pill-taken" aria-pressed="${!!log.pillTaken}">${log.pillTaken ? '✓ Tomei' : 'Tomei a pílula'}</button></div>` : ''}
          <button class="cycle-discharge-toggle" data-action="cycle-discharge-toggle" aria-expanded="${!!dischargeOpen}">
            <span>${icon('drop')} Corrimento e prurido</span><span aria-hidden="true">${dischargeOpen ? '−' : '+'}</span>
          </button>
          ${dischargeOpen ? `<div class="cycle-discharge">${DISCHARGE_FIELDS.map(([field,label,options]) => `
            <p class="cycle-label">${label}</p>
            <div class="cycle-flow-row">${options.map(opt => `<button class="chip ${discharge[field] === opt ? 'on' : ''}" data-action="cycle-discharge" data-field="${field}" data-value="${esc(opt)}" aria-pressed="${discharge[field] === opt}">${opt}</button>`).join('')}</div>`).join('')}</div>` : ''}
          <p class="cycle-label">Nota</p>
          <textarea class="cycle-note" data-bind="cycle-note" rows="2" placeholder="Como você está se sentindo?">${esc(log.note || '')}</textarea>
        </section>
        <section class="card cycle-card">
          <div class="card-head"><span class="card-title">${icon('chart')} Seu padrão</span></div>
          <div class="cycle-stats">
            <div><strong>${a.avgCycle} dias</strong><span>ciclo médio</span></div>
            <div><strong>${a.avgPeriod} dias</strong><span>fluxo médio</span></div>
            <div><strong>${a.variation == null ? '—' : '±' + a.variation + ' dias'}</strong><span>variação</span></div>
            <div><strong>${a.starts.length}</strong><span>ciclos registrados</span></div>
          </div>
          ${topSyms.length ? `<p class="cycle-label">Sintomas mais frequentes</p><div class="cycle-sym-row">${topSyms.map(([s,n]) => `<span class="chip static">${SYM_LABEL[s] || s} · ${n}x</span>`).join('')}</div>` : ''}
          ${history.length ? `<p class="cycle-label">Histórico</p><ul class="cycle-history">${history.map(h => `<li><span>${fmtShort(h.s)}</span><span class="muted">fluxo ${h.span} dia${h.span > 1 ? 's' : ''}${h.len ? ` · ciclo de ${h.len} dias` : ''}</span></li>`).join('')}</ul>` : ''}
        </section>
        <section class="card cycle-card">
          <div class="card-head"><span class="card-title">${icon('bell')} Avisos e cuidados</span></div>
          ${PREFS.map(([key,label,desc]) => `<div class="cycle-pref">
            <div><strong>${label}</strong><p class="muted">${desc}</p></div>
            <button class="switch ${prefs[key] ? 'on' : ''}" data-action="cycle-pref" data-pref="${key}" role="switch" aria-checked="${!!prefs[key]}" aria-label="${label}"><span></span></button>
          </div>`).join('')}
          <p class="muted" style="margin:4px 0 10px">Os avisos ligados viram tarefas com data nos lembretes do hub.</p>
          <p class="cycle-label">Método anticoncepcional</p>
          <select data-bind="cycle-method" aria-label="Método anticoncepcional" style="padding:8px 10px;border-radius:10px;max-width:100%">${METHODS.map(([v,l]) => `<option value="${v}" ${contra.method === v || (!contra.method && v === 'none') ? 'selected' : ''}>${l}</option>`).join('')}</select>
          ${contra.method === 'pill' ? `<div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:10px;align-items:end">
            <label class="muted">Início da cartela<br><input type="date" data-bind="cycle-pill-start" value="${esc(contra.pillStart || '')}" style="padding:7px;border-radius:10px"></label>
            <label class="muted">Dias de tomada<br><input type="number" min="1" max="90" data-bind="cycle-pill-active" value="${Number(contra.pillActiveDays) || 21}" style="padding:7px;border-radius:10px;width:76px"></label>
            <label class="muted">Dias de pausa<br><input type="number" min="0" max="30" data-bind="cycle-pill-pause" value="${contra.pillPauseDays == null ? 7 : Number(contra.pillPauseDays)}" style="padding:7px;border-radius:10px;width:76px"></label>
          </div>
          <div class="cycle-pref" style="margin-top:8px"><div><strong>Lembrete de tomada/pausa</strong><p class="muted">${pst ? (pst.state === 'active' ? `Hoje é o dia ${pst.day} de ${pst.active} da cartela.` : `Você está na pausa (dia ${pst.day}); retomar em ${fmtShort(pst.resume)}.`) : 'Informe o início da cartela para calcular tomada e pausa.'}</p></div>
          <button class="switch ${contra.reminder ? 'on' : ''}" data-action="cycle-contra-reminder" role="switch" aria-checked="${!!contra.reminder}" aria-label="Lembrete de tomada/pausa"><span></span></button></div>` : ''}
          <label class="cycle-length">Duração média do ciclo (se ainda não há histórico)
            <input type="number" min="20" max="45" data-bind="cycle-length" value="${Number(prefs.cycleLength) || 28}" aria-label="Duração média do ciclo em dias"> dias
          </label>
        </section>
      </div>
    </div>
  </div>`;
}
export { cycleView as viewCycle };function selDate() { return S.cycleSel && /^\d{4}-\d{2}-\d{2}$/.test(S.cycleSel) ? S.cycleSel : today(); }
function ensureLog(next, date) {
  if (!next.logs[date]) next.logs[date] = { flow:'none', symptoms:[], note:'' };
  if (!Array.isArray(next.logs[date].symptoms)) next.logs[date].symptoms = [];
  return next.logs[date];
}
ACTIONS['cycle-day'] = (el) => { S.cycleSel = el.dataset.date; rerender(); };
ACTIONS['cycle-today'] = () => { S.cycleSel = today(); S.cycleMonth = today().slice(0,7); rerender(); };
ACTIONS['cycle-month'] = (el) => {
  const base = S.cycleMonth ? parseDay(S.cycleMonth + '-01') : parseDay(today());
  base.setMonth(base.getMonth() + Number(el.dataset.dir || 0));
  S.cycleMonth = `${base.getFullYear()}-${String(base.getMonth()+1).padStart(2,'0')}`;
  rerender();
};
ACTIONS['cycle-flow'] = (el) => persist(next => { ensureLog(next, selDate()).flow = el.dataset.flow; });
ACTIONS['cycle-sym'] = (el) => persist(next => {
  const log = ensureLog(next, selDate());
  const sym = el.dataset.sym;
  log.symptomLevels = { ...(log.symptomLevels || {}) };
  if (log.symptoms.includes(sym)) { log.symptoms = log.symptoms.filter(s => s !== sym); delete log.symptomLevels[sym]; }
  else { log.symptoms = [...log.symptoms, sym]; if (!log.symptomLevels[sym]) log.symptomLevels[sym] = 2; }
});
ACTIONS['cycle-sym-level'] = (el) => persist(next => {
  const log = ensureLog(next, selDate());
  const sym = el.dataset.sym;
  if (!log.symptoms.includes(sym)) log.symptoms = [...log.symptoms, sym];
  log.symptomLevels = { ...(log.symptomLevels || {}), [sym]: Number(el.dataset.level) || 2 };
});
ACTIONS['cycle-field'] = (el) => persist(next => {
  const log = ensureLog(next, selDate());
  const field = el.dataset.field;
  log[field] = log[field] === el.dataset.value ? '' : el.dataset.value;
});
ACTIONS['cycle-pill-taken'] = () => persist(next => { const log = ensureLog(next, selDate()); log.pillTaken = !log.pillTaken; });
ACTIONS['cycle-discharge-toggle'] = () => { S.cycleDischargeOpen = !S.cycleDischargeOpen; rerender(); };
ACTIONS['cycle-discharge'] = (el) => persist(next => {
  const log = ensureLog(next, selDate());
  const field = el.dataset.field;
  log.discharge = { ...(log.discharge || {}) };
  log.discharge[field] = log.discharge[field] === el.dataset.value ? '' : el.dataset.value;
});
ACTIONS['cycle-pref'] = (el) => persist(next => { next.prefs[el.dataset.pref] = !next.prefs[el.dataset.pref]; });
ACTIONS['cycle-contra-reminder'] = () => persist(next => { next.contraceptive.reminder = !next.contraceptive.reminder; });
ACTIONS['cycle-report'] = () => printCycleReport();
BINDS['cycle-note'] = (el) => persist(next => { ensureLog(next, selDate()).note = el.value.trim(); });
BINDS['cycle-length'] = (el) => persist(next => { next.prefs.cycleLength = Math.min(45, Math.max(20, Number(el.value) || 28)); });
BINDS['cycle-method'] = (el) => persist(next => { next.contraceptive.method = el.value; });
BINDS['cycle-pill-start'] = (el) => persist(next => { next.contraceptive.pillStart = el.value; });
BINDS['cycle-pill-active'] = (el) => persist(next => { next.contraceptive.pillActiveDays = Math.min(90, Math.max(1, Number(el.value) || 21)); });
BINDS['cycle-pill-pause'] = (el) => persist(next => { next.contraceptive.pillPauseDays = Math.min(30, Math.max(0, Number(el.value) || 0)); });
function printCycleReport() {
  const cyc = data();
  const { logs, prefs } = cyc;
  const contra = cyc.contraceptive || {};
  const a = analyze(logs, prefs);
  const alerts = patternAlerts(logs, a);
  const dates = Object.keys(logs).sort();
  const symCounts = {};
  const symByPhase = {};
  const dischargeCounts = {};
  const itchingDates = [];
  const fieldCounts = { mood:{}, energy:{}, libido:{}, sex:{} };
  let pillTakenDays = 0;
  dates.forEach(d => {
    const l = logs[d];
    const ph = phaseOf(d, logs, a);
    (l.symptoms || []).forEach(s => {
      symCounts[s] = (symCounts[s] || 0) + 1;
      symByPhase[ph] = symByPhase[ph] || {};
      symByPhase[ph][s] = (symByPhase[ph][s] || 0) + 1;
    });
    const dis = l.discharge || {};
    DISCHARGE_FIELDS.forEach(([field]) => { if (dis[field]) { dischargeCounts[field] = dischargeCounts[field] || {}; dischargeCounts[field][dis[field]] = (dischargeCounts[field][dis[field]] || 0) + 1; } });
    if (dis.itching === 'Com prurido') itchingDates.push(d);
    ['mood','energy','libido','sex'].forEach(f => { if (l[f]) fieldCounts[f][l[f]] = (fieldCounts[f][l[f]] || 0) + 1; });
    if (l.pillTaken) pillTakenDays++;
  });
  const labelOf = (opts, v) => (opts.find(o => o[0] === v) || [v, v])[1];
  const countLine = (obj, opts) => Object.entries(obj).sort((x,z) => z[1]-x[1]).map(([v,n]) => `${opts ? labelOf(opts, v) : v}: ${n}`).join(' · ') || 'sem registro';
  const lengths = a.lengths;
  const mean = lengths.length ? lengths.reduce((x,y)=>x+y,0)/lengths.length : null;
  const sd = lengths.length > 1 ? Math.sqrt(lengths.reduce((x,y)=>x+Math.pow(y-mean,2),0)/lengths.length) : null;
  const rows = a.starts.slice().reverse().map(s => {
    const idx = a.starts.indexOf(s);
    const len = idx > 0 ? daysBetween(a.starts[idx-1], s) : null;
    let span = 0; while (isBleed(logs[addDays(s, span)])) span++;
    const syms = [];
    for (let i = 0; i < span + 2; i++) { const l = logs[addDays(s,i)]; if (l) (l.symptoms || []).forEach(x => { const lv = l.symptomLevels && l.symptomLevels[x]; syms.push((SYM_LABEL[x] || x) + (lv ? ` (${LEVEL_LABEL[lv]})` : '')); }); }
    return `<tr><td>${fmtLong(s)}</td><td>${span} dia(s)</td><td>${len ? len + ' dias' : '—'}</td><td>${esc([...new Set(syms)].join(', ') || '—')}</td></tr>`;
  }).join('');
  const recentDays = dates.slice(-60).reverse().map(d => {
    const l = logs[d];
    const dis = l.discharge || {};
    const disTxt = DISCHARGE_FIELDS.filter(([f]) => dis[f]).map(([f,label]) => `${label}: ${dis[f]}`).join('; ');
    const symTxt = (l.symptoms || []).map(s => (SYM_LABEL[s] || s) + (l.symptomLevels && l.symptomLevels[s] ? ` (${LEVEL_LABEL[l.symptomLevels[s]]})` : '')).join(', ');
    const extras = [l.mood ? 'Humor: ' + labelOf(MOODS, l.mood) : '', l.energy ? 'Energia: ' + labelOf(SCALES, l.energy) : '', l.libido ? 'Libido: ' + labelOf(SCALES, l.libido) : '', l.sex ? 'Relação: ' + labelOf(SEX, l.sex).toLowerCase() : '', l.pillTaken ? 'Pílula tomada' : ''].filter(Boolean).join('; ');
    return `<tr><td>${fmtShort(d)}</td><td>${esc(phaseOf(d, logs, a))}</td><td>${esc((FLOWS.find(f => f[0] === l.flow) || ['','—'])[1])}</td><td>${esc(symTxt || '—')}</td><td>${esc(disTxt || '—')}</td><td>${esc(extras || '—')}</td><td>${esc(l.note || '—')}</td></tr>`;
  }).join('');
  const pst = pillStatus(contra);
  const w = window.open('', '_blank');
  if (!w) { toast('Permita pop-ups para gerar o relatório.'); return; }
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório do ciclo menstrual</title>
  <style>body{font-family:Georgia,serif;color:#222;max-width:820px;margin:32px auto;padding:0 20px;line-height:1.5}h1{font-size:24px}h2{font-size:17px;margin-top:26px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{border:1px solid #ccc;padding:6px 8px;text-align:left;vertical-align:top}.muted{color:#666;font-size:13px}@media print{button{display:none}}</style></head><body>
  <h1>Relatório do ciclo menstrual</h1>
  <p class="muted">Gerado em ${fmtLong(today())} a partir dos registros pessoais no hub. Previsões são estimativas e não substituem avaliação médica.</p>
  <h2>Resumo</h2>
  <p>Ciclo médio: <strong>${a.avgCycle} dias</strong> · Fluxo médio: <strong>${a.avgPeriod} dias</strong> · Ciclos registrados: <strong>${a.starts.length}</strong>${a.next ? ` · Próxima menstruação prevista: <strong>${fmtLong(a.next)}</strong>` : ''}</p>
  <p>Variação dos ciclos: ${lengths.length ? `durações registradas de ${lengths.join(', ')} dias (mínimo ${Math.min(...lengths)}, máximo ${Math.max(...lengths)}, amplitude ${Math.max(...lengths)-Math.min(...lengths)} dias${sd != null ? `, desvio-padrão ${sd.toFixed(1)} dias` : ''})` : 'sem ciclos completos registrados ainda'}.</p>
  <p>Método anticoncepcional: <strong>${esc(METHOD_LABEL[contra.method] || 'Nenhum informado')}</strong>${contra.method === 'pill' ? ` · cartela de ${Number(contra.pillActiveDays) || 21} dias com pausa de ${contra.pillPauseDays == null ? 7 : Number(contra.pillPauseDays)} dias${pst ? (pst.state === 'active' ? ` · hoje é o dia ${pst.day} da cartela` : ` · em pausa, retomar em ${fmtShort(pst.resume)}`) : ''} · dias com tomada registrada: ${pillTakenDays}` : ''}.</p>
  <h2>Padrões para observar</h2>
  ${alerts.length ? `<ul>${alerts.map(al => `<li><strong>${esc(al.title)}:</strong> ${esc(al.detail)}</li>`).join('')}</ul>` : '<p>Nenhum padrão fora do habitual nos registros atuais.</p>'}
  <h2>Histórico de ciclos</h2>
  <table><thead><tr><th>Início</th><th>Fluxo</th><th>Duração do ciclo anterior</th><th>Sintomas no período</th></tr></thead><tbody>${rows || '<tr><td colspan="4">Sem registros de fluxo.</td></tr>'}</tbody></table>
  <h2>Sintomas</h2>
  <p>Mais frequentes: ${esc(Object.entries(symCounts).sort((x,z)=>z[1]-x[1]).map(([s,n]) => `${SYM_LABEL[s] || s}: ${n}`).join(' · ') || 'sem registro')}.</p>
  ${Object.entries(symByPhase).map(([ph,obj]) => `<p><strong>${esc(ph)}:</strong> ${esc(Object.entries(obj).sort((x,z)=>z[1]-x[1]).map(([s,n]) => `${SYM_LABEL[s] || s}: ${n}`).join(' · '))}</p>`).join('')}
  <h2>Corrimento e prurido</h2>
  ${DISCHARGE_FIELDS.map(([field,label]) => `<p><strong>${label}:</strong> ${esc(countLine(dischargeCounts[field] || {}))}</p>`).join('')}
  <p>Dias com prurido: ${itchingDates.length ? esc(itchingDates.map(fmtShort).join(', ')) : 'nenhum registrado'}.</p>
  <h2>Humor, energia, libido e relação sexual</h2>
  <p>Humor: ${esc(countLine(fieldCounts.mood, MOODS))}<br>Energia: ${esc(countLine(fieldCounts.energy, SCALES))}<br>Libido: ${esc(countLine(fieldCounts.libido, SCALES))}<br>Relação sexual: ${esc(countLine(fieldCounts.sex, SEX))}</p>
  <h2>Registros recentes (últimos 60 dias com registro)</h2>
  <table><thead><tr><th>Data</th><th>Fase</th><th>Fluxo</th><th>Sintomas</th><th>Corrimento/prurido</th><th>Humor/energia/libido/relação</th><th>Nota</th></tr></thead><tbody>${recentDays || '<tr><td colspan="7">Sem registros.</td></tr>'}</tbody></table>
  <p class="muted">Fases estimadas a partir das datas de menstruação registradas. Este relatório reúne registros pessoais e não é um diagnóstico.</p>
  <button onclick="window.print()">Imprimir / salvar PDF</button>
  </body></html>`);
  w.document.close();
}
