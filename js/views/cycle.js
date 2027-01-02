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
  const inFertile = (d) => {
    if (!ovulation) return false;
    for (let k = 0; k < 3; k++) {
      const o = addDays(ovulation, k * avgCycle);
      const start = addDays(o, -5);
      const end = addDays(o, 1);
      if (d >= start && d <= end) return true;
    }
    return false;
  };
  const isOvulation = (d) => {
    if (!ovulation) return false;
    for (let k = 0; k < 3; k++) if (d === addDays(ovulation, k * avgCycle)) return true;
    return false;
  };
  const isPredicted = (d) => {
    if (!next) return false;
    for (let k = 0; k < 3; k++) {
      const s = addDays(next, k * avgCycle);
      if (d >= s && d < addDays(s, avgPeriod)) return true;
    }
    return false;
  };
  return { starts, lengths, recent, avgCycle, avgPeriod, variation, lastStart, next, overdue, cycleDay, untilNext, ovulation, fertileStart, fertileEnd, phase, inFertile, isOvulation, isPredicted };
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
export function cyclePredictionDates(from, to) {
  const cyc = data();
  const a = analyze(cyc.logs || {}, cyc.prefs || {});
  const markers = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (a.isPredicted(d)) markers.push({ day:d, kind:'period', label:'Menstruação prevista', tone:'c2' });
    if (a.inFertile(d)) markers.push({ day:d, kind:'fertile', label:'Janela fértil', tone:'c4' });
    if (a.isOvulation(d)) markers.push({ day:d, kind:'ovulation', label:'Ovulação estimada', tone:'c6' });
  }
  return markers;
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
function chipGroup(field, options, current) {
  const selected = Array.isArray(current) ? current : (current ? [current] : []);
  return `<div class="cy-chips">${options.map(([v,l]) => `<button class="cy-chip ${selected.includes(v) ? 'on' : ''}" data-action="cycle-field" data-field="${field}" data-value="${v}" aria-pressed="${selected.includes(v)}">${l}</button>`).join('')}</div>`;
}
export function cycleView() {
  if (new URLSearchParams(location.hash.split('?')[1] || '').get('view') === 'report') {
    return `<div class="cy-page"><section class="cy-card"><header><h3>${icon('file')} Relatório do ciclo</h3><button type="button" class="btn small" data-action="cycle-report-back">Voltar</button></header><div class="cy-report-content">${cycleReportDocument()}</div></section></div>`;
  }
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
  const dischargeOpen = S.cycleDischargeOpen || false;
  const base = S.cycleMonth ? parseDay(S.cycleMonth + '-01') : parseDay(t);
  const y = base.getFullYear(), m = base.getMonth();
  const first = new Date(y, m, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push('<span class="cy-day blank"></span>');
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const l = logs[ds];
    const cls = ['cy-day'];
    if (l && l.flow && l.flow !== 'none') cls.push(l.flow === 'spotting' ? 'spotting' : 'period');
    else if (a.isPredicted(ds)) cls.push('predicted');
    if (a.inFertile(ds)) cls.push('fertile');
    if (a.isOvulation(ds)) cls.push('ovulation');
    if (ds === t) cls.push('today');
    if (ds === sel) cls.push('sel');
    const flowLabel = l && l.flow && l.flow !== 'none' ? (FLOWS.find(f => f[0] === l.flow)?.[1] || l.flow) : '';
    const label = `${d} de ${MONTHS_LONG[m]}${flowLabel ? ', fluxo ' + String(flowLabel).toLowerCase() : ''}${a.isPredicted(ds) ? ', menstruação prevista' : ''}${a.inFertile(ds) ? ', janela fértil' : ''}`;
    cells.push(`<button class="${cls.join(' ')}" data-action="cycle-day" data-date="${ds}" aria-label="${esc(label)}" aria-pressed="${ds === sel}"><span>${d}</span>${l && l.discharge && Object.values(l.discharge).some(Boolean) ? '<i class="cy-dot cy-discharge-dot"></i>' : ''}</button>`);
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
  const alertsHtml = alerts.length ? `<div class="cy-alerts">${alerts.map(al => `<p class="cy-alert">${icon('spark')}<span><strong>${esc(al.title)}</strong> ${esc(al.detail)}</span></p>`).join('')}</div>` : '';
  const pct = a.cycleDay ? Math.min(100, Math.round(a.cycleDay / a.avgCycle * 100)) : 0;
  const phaseColor = (phase && phase[1]) || '#e66089';
  const symHtml = SYMPTOMS.map(([v,l]) => {
    const lv = symLevels[v] || 0;
    return `<span class="cy-sym"><button type="button" class="cy-chip ${lv ? 'on' : ''}" data-action="cycle-sym" data-sym="${v}" aria-pressed="${!!lv}">${l}</button></span>`;
  }).join('');
  const prefRow = ([key,label,desc]) => `<div class="cy-set"><div><b>${label}</b><div class="small muted">${desc}</div></div><button type="button" class="cy-sw ${prefs[key] ? 'on' : ''}" data-action="cycle-pref" data-pref="${key}" aria-pressed="${!!prefs[key]}" aria-label="${label}"></button></div>`;
  const ringCirc = 578.05;
  const periodLength = 17.6;
  const follicularLength = 141.5;
  const fertileLength = 141.5;
  const lutealLength = 265.4;
  const ringSegments = [
    ['#E8697F', periodLength],
    ['#E8A23B', follicularLength],
    ['#82BE93', fertileLength],
    ['#B39AE6', lutealLength],
  ];
  const ringOffsets = [0, -20.6, -165.2, -309.7];
  const ringArcs = ringSegments.map(([color,length], i) => {
    const arc = `<circle cx="120" cy="120" r="92" fill="none" stroke="${color}" stroke-width="16" stroke-dasharray="${length.toFixed(1)} ${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOffsets[i].toFixed(1)}" transform="rotate(-90 120 120)" />`;
    return arc;
  }).join('');
  const cycleDotCount = Math.max(1, Math.round(a.avgCycle));
  const ringDots = Array.from({ length:cycleDotCount }, (_, i) => {
    const angle = (i / cycleDotCount) * Math.PI * 2 - Math.PI / 2;
    const x = (120 + Math.cos(angle) * 112).toFixed(1);
    const y = (120 + Math.sin(angle) * 112).toFixed(1);
    const dayNumber = i + 1;
    const periodDays = Math.max(1, a.avgPeriod);
    const fertileStartDay = Math.max(1, periodDays + 7);
    const fertileEndDay = Math.min(cycleDotCount, fertileStartDay + 6);
    const phaseIndex = dayNumber <= periodDays ? 0 : dayNumber <= fertileStartDay ? 1 : dayNumber <= fertileEndDay ? 2 : 3;
    const color = ringSegments[phaseIndex][0];
    return `<circle cx="${x}" cy="${y}" r="3.2" fill="none" stroke="${color}" stroke-width="1.5" />`;
  }).join('');
  const markerDay = Math.min(Math.max(a.cycleDay || 1, 1), Math.max(1, a.avgCycle));
  const markerAngle = ((markerDay - 1) / Math.max(1, a.avgCycle)) * Math.PI * 2 - Math.PI / 2;
  const markerX = (120 + Math.cos(markerAngle) * 92).toFixed(1);
  const markerY = (120 + Math.sin(markerAngle) * 92).toFixed(1);
  const ringHtml = `<div class="cy-ring" role="img" aria-label="${a.cycleDay ? `Dia ${a.cycleDay} de ${a.avgCycle} do ciclo` : 'Ciclo ainda sem registro'}"><svg viewBox="0 0 240 240" aria-hidden="true">${ringDots}<circle cx="120" cy="120" r="92" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="16" />${ringArcs}<g transform="translate(${markerX} ${markerY})"><circle r="12" fill="#2E2019" /><text text-anchor="middle" dy="4" font-size="10" font-weight="700" fill="#fff">${a.cycleDay || '—'}</text></g></svg><div><b>DIA DO CICLO</b><strong>${a.cycleDay || '—'}</strong><span>de cerca de ${a.avgCycle}</span></div></div>`;
  return `<div class="cy-page">
    <section class="cy-hero">
      ${ringHtml}
      <div class="cy-hero-info">
        <span class="pt-ph"><i></i>${a.cycleDay ? esc(phase ? phase[0] : 'Fase estimada') : 'Comece registrando o fluxo'}</span>
        <h2>${a.next ? `Próxima menstruação em <b>${a.untilNext != null ? `${a.untilNext} dias` : '—'}</b>` : 'Comece registrando o fluxo'}</h2>
        ${a.next ? `<p class="pt-sub">Prevista para ${fmtShort(a.next)} · baseada em ${a.starts.length} ciclo${a.starts.length === 1 ? '' : 's'}</p>` : '<p class="pt-sub">Marque o primeiro dia de menstruação no calendário.</p>'}
        <div class="pt-stats">
          <div><b>${a.avgCycle} <small>dias</small></b><span>Ciclo médio</span></div>
          <div><b>${a.avgPeriod} <small>dias</small></b><span>Fluxo médio</span></div>
          <div><b>${a.variation == null ? '—' : `± ${a.variation}`} <small>${a.variation == null ? '' : 'dias'}</small></b><span>${a.variation == null ? 'Precisa de 2 ciclos' : 'Variação'}</span></div>
        </div>
        <div class="pt-key"><span><i style="background:#E8697F"></i>Menstruação</span><span><i style="background:#E8A23B"></i>Folicular</span><span><i style="background:#82BE93"></i>Fértil</span><span><i style="background:#B39AE6"></i>Lútea</span></div>
        ${a.cycleDay ? `<p class="pt-tip">${icon('sparkle')}<span><b>Fase atual:</b> ${esc(phase ? phase[2] : '')}</span></p>` : ''}
      </div>
    </section>
    ${alertsHtml}
    <div class="cy-main">
      <section class="cy-card cy-cal-card">
        <header><h3>${icon('calendar')} ${MONTHS_LONG[m]} de ${y}</h3><span class="cy-nav"><button type="button" class="icon-btn" data-action="cycle-month" data-dir="-1" aria-label="Mês anterior">‹</button><button type="button" class="icon-btn" data-action="cycle-month" data-dir="1" aria-label="Próximo mês">›</button></span></header>
        <div class="cy-cal">${['seg','ter','qua','qui','sex','sáb','dom'].map(d => `<span class="dow">${d}</span>`).join('')}</div>
        <div class="cy-cal">${cells.join('')}</div>
        <div class="cy-legend"><span><span class="cy-dot" style="background:#e66089"></span>Menstruação</span><span><span class="cy-dot" style="background:#fbd3e0"></span>Escape</span><span><span class="cy-dot" style="background:#e6defa"></span>Janela fértil</span><span><span class="cy-dot" style="background:#9b7ede"></span>Ovulação</span><span><span class="cy-dot" style="border:2px dashed #e66089;background:#fff"></span>Prevista</span><span><span class="cy-dot cy-discharge-dot"></span>Corrimento</span></div>
      </section>
      <section class="cy-card cy-log">
        <header><h3>${icon('edit')} Registro do dia</h3><small>${fmtLong(sel)}</small></header>
        <h4>Fluxo</h4>${chipGroup('flow', FLOWS, log.flow || '')}
        <h4>Sintomas</h4>
        <div class="cy-chips">${symHtml}</div>
        <h4>Humor</h4>${chipGroup('mood', MOODS, log.mood || '')}
        <h4>Energia</h4>${chipGroup('energy', SCALES, log.energy || '')}
        <h4>Libido</h4>${chipGroup('libido', SCALES, log.libido || '')}
        <h4>Relação</h4>${chipGroup('sex', SEX, log.sex || '')}
        <button type="button" class="cy-discharge-toggle" data-action="cycle-discharge-toggle" aria-expanded="${dischargeOpen}"><span>${icon('drop')} Corrimento e prurido</span><span aria-hidden="true">${dischargeOpen ? '−' : '+'}</span></button>
        ${dischargeOpen ? DISCHARGE_FIELDS.map(([field,label,options]) => `<h4>${label}</h4><div class="cy-chips">${options.map(opt => `<button type="button" class="cy-chip ${discharge[field] === opt ? 'on' : ''}" data-action="cycle-discharge" data-field="${field}" data-value="${esc(opt)}" aria-pressed="${discharge[field] === opt}">${esc(opt)}</button>`).join('')}</div>`).join('') : ''}
        <h4>Nota</h4>
        <textarea class="cy-note" data-bind="cycle-note" rows="2" placeholder="Como você está se sentindo?">${esc(log.note || '')}</textarea>
        <div class="cy-log-actions"><button type="button" class="btn ghost small" data-action="cycle-clear-day">Limpar o dia</button></div>
      </section>
    </div>
    <div class="cy-more">
      <section class="cy-card">
        <h3>${icon('chart')} Meu histórico</h3>
        <dl class="cy-insights">
          <div><dt>Ciclo médio</dt><dd>${a.avgCycle} dias</dd></div>
          <div><dt>Fluxo médio</dt><dd>${a.avgPeriod} dias</dd></div>
          <div><dt>Variação</dt><dd>${a.variation == null ? '—' : '± ' + a.variation + ' dias'}</dd></div>
          <div><dt>Ciclos registrados</dt><dd>${a.starts.length}</dd></div>
        </dl>
        ${history.length ? `<div class="cy-bars">${history.slice(0,8).reverse().map(h => `<div class="cy-bar"><i style="height:${h.len ? Math.max(18, Math.round(h.len / 40 * 80)) : 18}px"></i><small>${fmtShort(h.s)}</small></div>`).join('')}</div><ul class="cy-history">${history.map(h => `<li><span>${fmtShort(h.s)}</span><span class="muted">fluxo ${h.span} dia${h.span > 1 ? 's' : ''}${h.len ? ` · ciclo de ${h.len} dias` : ''}</span></li>`).join('')}</ul>` : '<p class="muted">Registre o fluxo para montar seu histórico.</p>'}
        ${topSyms.length ? `<h4>Sintomas mais frequentes</h4><div class="cy-chips">${topSyms.map(([sym,n]) => `<span class="cy-chip static">${SYM_LABEL[sym] || sym} · ${n}×</span>`).join('')}</div>` : ''}
      </section>
      <section class="cy-card">
        <h3>${icon('sparkle')} Padrões para observar</h3>
        ${alerts.length ? `<ul class="cy-patterns">${alerts.map(al => `<li><strong>${esc(al.title)}</strong> ${esc(al.detail)}</li>`).join('')}</ul>` : '<p class="muted">Nenhum padrão chamando atenção por enquanto. Continue registrando fluxo, sintomas e corrimento para a leitura ficar mais precisa.</p>'}
        <h4>Planejamento</h4>
        ${PREFS.map(prefRow).join('')}
        <p class="muted cy-hint">Os avisos ligados viram tarefas com data nos lembretes do hub.</p>
      </section>
      <section class="cy-card">
        <h3>${icon('settings')} Ajustes e relatório</h3>
        <label class="cy-field">Método anticoncepcional
          <select data-bind="cycle-method" aria-label="Método anticoncepcional">${METHODS.map(([v,l]) => `<option value="${v}" ${contra.method === v || (!contra.method && v === 'none') ? 'selected' : ''}>${l}</option>`).join('')}</select>
        </label>
        ${contra.method === 'pill' ? `<div class="cy-pill-fields">
          <label class="cy-field">Início da cartela<input type="date" data-bind="cycle-pill-start" value="${esc(contra.pillStart || '')}"></label>
          <label class="cy-field">Dias de tomada<input type="number" min="1" max="90" data-bind="cycle-pill-active" value="${Number(contra.pillActiveDays) || 21}"></label>
          <label class="cy-field">Dias de pausa<input type="number" min="0" max="30" data-bind="cycle-pill-pause" value="${contra.pillPauseDays == null ? 7 : Number(contra.pillPauseDays)}"></label>
        </div>
        <div class="cy-set"><div><strong>Lembrete de tomada/pausa</strong><small>${pst ? (pst.state === 'active' ? `Hoje é o dia ${pst.day} de ${pst.active} da cartela.` : `Você está na pausa (dia ${pst.day}); retomar em ${fmtShort(pst.resume)}.`) : 'Informe o início da cartela para calcular tomada e pausa.'}</small></div><button type="button" class="cy-sw ${contra.reminder ? 'on' : ''}" data-action="cycle-contra-reminder" aria-pressed="${!!contra.reminder}" aria-label="Lembrete de tomada/pausa"></button></div>` : ''}
        <label class="cy-field">Duração média do ciclo (se ainda não há histórico)
          <span class="cy-length"><input type="number" min="20" max="45" data-bind="cycle-length" value="${Number(prefs.cycleLength) || 28}" aria-label="Duração média do ciclo em dias"> dias</span>
        </label>
        <button type="button" class="btn" data-action="cycle-report">${icon('file')} Relatório para a consulta</button>
        <p class="muted cy-hint">Resumo dos ciclos, sintomas, humor, energia, libido, relação, corrimento e método anticoncepcional para levar à consulta.</p>
      </section>
    </div>
  </div>`;
}
export { cycleView as viewCycle };function selDate() { return S.cycleSel && /^\d{4}-\d{2}-\d{2}$/.test(S.cycleSel) ? S.cycleSel : today(); }
function ensureLog(next, date) {
  if (!next.logs[date]) next.logs[date] = { flow:'none', symptoms:[], note:'' };
  if (!Array.isArray(next.logs[date].symptoms)) next.logs[date].symptoms = [];
  return next.logs[date];
}
ACTIONS['cycle-day'] = (el) => { S.cycleSel = el.dataset.date; rerender(); requestAnimationFrame(() => { const log = document.querySelector('.cy-log'); if (!log) return; const r = log.getBoundingClientRect(); if (r.top > innerHeight - 80 || r.bottom < 80) log.scrollIntoView({ behavior: 'smooth', block: 'start' }); }); };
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
  const value = el.dataset.value;
  const selected = Array.isArray(log[field]) ? [...log[field]] : (log[field] ? [log[field]] : []);
  log[field] = selected.includes(value) ? selected.filter(item => item !== value) : [...selected, value];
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
ACTIONS['cycle-report'] = () => { location.hash = '#/mind?tab=cycle&view=report'; };
ACTIONS['cycle-report-back'] = () => { location.hash = '#/mind?tab=cycle'; };
BINDS['cycle-note'] = (el) => persist(next => { ensureLog(next, selDate()).note = el.value.trim(); });
BINDS['cycle-length'] = (el) => persist(next => { next.prefs.cycleLength = Math.min(45, Math.max(20, Number(el.value) || 28)); });
BINDS['cycle-method'] = (el) => persist(next => { next.contraceptive.method = el.value; });
BINDS['cycle-pill-start'] = (el) => persist(next => { next.contraceptive.pillStart = el.value; });
BINDS['cycle-pill-active'] = (el) => persist(next => { next.contraceptive.pillActiveDays = Math.min(90, Math.max(1, Number(el.value) || 21)); });
BINDS['cycle-pill-pause'] = (el) => persist(next => { next.contraceptive.pillPauseDays = Math.min(30, Math.max(0, Number(el.value) || 0)); });
function cycleReportDocument() {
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
  return `<p class="muted">Gerado em ${fmtLong(today())} a partir dos registros pessoais no hub. Previsões são estimativas e não substituem avaliação médica.</p>
  <h2>Resumo</h2>
  <p>Ciclo médio: <strong>${a.avgCycle} dias</strong> · Fluxo médio: <strong>${a.avgPeriod} dias</strong> · Ciclos registrados: <strong>${a.starts.length}</strong>${a.next ? ` · Próxima menstruação prevista: <strong>${fmtLong(a.next)}</strong>` : ''}</p>
  <p>Variação dos ciclos: ${lengths.length ? `durações registradas de ${lengths.join(', ')} dias (mínimo ${Math.min(...lengths)}, máximo ${Math.max(...lengths)}, amplitude ${Math.max(...lengths)-Math.min(...lengths)} dias${sd != null ? `, desvio-padrão ${sd.toFixed(1)} dias` : ''})` : 'sem ciclos completos registrados ainda'}.</p>
  <p>Método anticoncepcional: <strong>${esc(METHOD_LABEL[contra.method] || 'Nenhum informado')}</strong>${contra.method === 'pill' ? ` · cartela de ${Number(contra.pillActiveDays) || 21} dias com pausa de ${contra.pillPauseDays == null ? 7 : Number(contra.pillPauseDays)} dias${pst ? (pst.state === 'active' ? ` · hoje é o dia ${pst.day} da cartela` : ` · em pausa, retomar em ${fmtShort(pst.resume)}`) : ''} · dias com tomada registrada: ${pillTakenDays}` : ''}.</p>
  <h2>Padrões para observar</h2>
  ${alerts.length ? `<ul>${alerts.map(al => `<li><strong>${esc(al.title)}:</strong> ${esc(al.detail)}</li>`).join('')}</ul>` : '<p>Nenhum padrão fora do habitual nos registros atuais.</p>'}
  <h2>Histórico de ciclos</h2>
  <div class="table-wrap"><table><thead><tr><th>Início</th><th>Fluxo</th><th>Duração do ciclo anterior</th><th>Sintomas no período</th></tr></thead><tbody>${rows || '<tr><td colspan="4">Sem registros de fluxo.</td></tr>'}</tbody></table></div>
  <h2>Sintomas</h2>
  <p>Mais frequentes: ${esc(Object.entries(symCounts).sort((x,z)=>z[1]-x[1]).map(([s,n]) => `${SYM_LABEL[s] || s}: ${n}`).join(' · ') || 'sem registro')}.</p>
  ${Object.entries(symByPhase).map(([ph,obj]) => `<p><strong>${esc(ph)}:</strong> ${esc(Object.entries(obj).sort((x,z)=>z[1]-x[1]).map(([s,n]) => `${SYM_LABEL[s] || s}: ${n}`).join(' · '))}</p>`).join('')}
  <h2>Corrimento e prurido</h2>
  ${DISCHARGE_FIELDS.map(([field,label]) => `<p><strong>${label}:</strong> ${esc(countLine(dischargeCounts[field] || {}))}</p>`).join('')}
  <p>Dias com prurido: ${itchingDates.length ? esc(itchingDates.map(fmtShort).join(', ')) : 'nenhum registrado'}.</p>
  <h2>Humor, energia, libido e relação sexual</h2>
  <p>Humor: ${esc(countLine(fieldCounts.mood, MOODS))}<br>Energia: ${esc(countLine(fieldCounts.energy, SCALES))}<br>Libido: ${esc(countLine(fieldCounts.libido, SCALES))}<br>Relação sexual: ${esc(countLine(fieldCounts.sex, SEX))}</p>
  <h2>Registros recentes (últimos 60 dias com registro)</h2>
  <div class="table-wrap"><table><thead><tr><th>Data</th><th>Fase</th><th>Fluxo</th><th>Sintomas</th><th>Corrimento/prurido</th><th>Humor/energia/libido/relação</th><th>Nota</th></tr></thead><tbody>${recentDays || '<tr><td colspan="7">Sem registros.</td></tr>'}</tbody></table></div>
  <p class="muted">Fases estimadas a partir das datas de menstruação registradas. Este relatório reúne registros pessoais e não é um diagnóstico.</p>
  <button onclick="window.print()">Imprimir / salvar PDF</button>
  `;
}
