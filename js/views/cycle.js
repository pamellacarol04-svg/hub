// Ciclo Menstrual — equivalente ao Period tracker do Sora, no padrao do hub.
// Dados em settings.data.cycle = { logs: { 'YYYY-MM-DD': {flow, symptoms[], note} }, prefs: {...} }
import { S, ACTIONS, BINDS, DEMO, esc, icon, today, addDays, parseDay, daysBetween, MONTHS_LONG, fmtShort, fmtLong, rerender, toast, fail } from '../core.js';
import { D, saveData } from './common.js?v=knowledge-library-removed-v1';

const FLOWS = [['none','Nenhum'],['spotting','Escape'],['light','Leve'],['medium','Moderado'],['heavy','Intenso']];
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
  const logs = (c.logs && Object.keys(c.logs).length) ? c.logs : (DEMO ? demoLogs() : {});
  return { logs, prefs: c.prefs || {} };
}
async function persist(mut) {
  const cur = D().cycle || { logs: {}, prefs: {} };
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
ACTIONS['cy-flow'] = (b) => persist(c => { const d=b.dataset.d; c.logs[d] = { flow: b.dataset.v, symptoms: c.logs[d]?.symptoms || [], note: c.logs[d]?.note || '' }; });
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
const CSS = `<style>
.cy-hero{display:flex;gap:22px;flex-wrap:wrap;align-items:center;background:linear-gradient(135deg,#fff0f4,#ffe3ec);border:1px solid #f6c3d4;border-radius:18px;padding:20px 22px;margin-bottom:16px}
.cy-ring{width:128px;height:128px;border-radius:50%;display:grid;place-items:center;text-align:center;flex:none;background:#fff}
.cy-ring b{font-size:34px;line-height:1;color:#c2255c;display:block}
.cy-ring small{color:#8a5a6b;font-size:11px}
.cy-stats{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px}
.cy-stat{background:#fff;border:1px solid #f3d3de;border-radius:12px;padding:8px 12px;min-width:118px}
.cy-stat b{display:block;font-size:17px}.cy-stat small{color:#8a5a6b}
.cy-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
.cy-card{background:#fff;border:1px solid #f0dbe2;border-radius:16px;padding:16px 18px}
.cy-card h3{margin:0 0 10px;font-size:16px}
.cy-chips{display:flex;gap:8px;flex-wrap:wrap}
.cy-chip{border:1px solid #eec9d6;background:#fff;border-radius:999px;padding:6px 12px;cursor:pointer;font:inherit}
.cy-chip[aria-pressed=true]{background:#e66089;color:#fff;border-color:#e66089}
.cy-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;text-align:center}
.cy-cal .dow{font-size:11px;color:#8a5a6b;padding:4px 0}
.cy-day{aspect-ratio:1;border-radius:50%;border:1px solid transparent;background:transparent;cursor:pointer;font:inherit}
.cy-day.period{background:#e66089;color:#fff;font-weight:700}
.cy-day.spotting{background:#fbd3e0}
.cy-day.fertile{background:#e6defa}
.cy-day.ovulation{background:#9b7ede;color:#fff;font-weight:700}
.cy-day.predicted{border:2px dashed #e66089}
.cy-day.today{outline:2px solid #c2255c;outline-offset:1px}
.cy-day.sel{box-shadow:0 0 0 2px #333 inset}
.cy-day.other{opacity:.35}
.cy-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#6b4a56;margin-top:10px}
.cy-dot{display:inline-block;width:11px;height:11px;border-radius:50%;vertical-align:-1px;margin-right:4px}
.cy-bars{display:flex;gap:10px;align-items:flex-end;height:110px;padding-top:8px}
.cy-bar{flex:1;text-align:center;font-size:11px;color:#8a5a6b}
.cy-bar i{display:block;background:#f2a9c4;border-radius:8px 8px 0 0;margin:0 auto 4px;width:70%}
.cy-toggle{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid #f6e3ea}
.cy-toggle:last-child{border-bottom:0}
.cy-sw{width:46px;height:26px;border-radius:999px;border:0;background:#e9d5dd;cursor:pointer;position:relative;flex:none}
.cy-sw::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:.15s}
.cy-sw[aria-pressed=true]{background:#e66089}.cy-sw[aria-pressed=true]::after{left:23px}
.cy-note{width:100%;box-sizing:border-box;border:1px solid #eec9d6;border-radius:10px;padding:9px 11px;font:inherit;margin-top:10px}
.cy-set{display:flex;gap:12px;flex-wrap:wrap}.cy-set label{font-size:13px;color:#6b4a56}
.cy-set input{width:64px;border:1px solid #eec9d6;border-radius:8px;padding:6px 8px;font:inherit;margin-left:6px}
</style>`;
export function viewCycle() {
  const { logs, prefs } = data();
  const a = analyze(logs, prefs);
  const t = today();
  const sel = S.ui.cyDay || t;
  const selLog = logs[sel] || { flow: 'none', symptoms: [], note: '' };
  const phase = a.phase ? PHASES[a.phase] : null;
  const pct = a.cycleDay ? Math.min(100, Math.round(a.cycleDay / a.avgCycle * 100)) : 0;
  const ring = phase ? `background:conic-gradient(${phase[1]} ${pct}%,#f6dbe4 0)` : '';
  const hero = a.lastStart ? `
    <div class="cy-ring" style="${ring}"><div style="background:#fff;border-radius:50%;width:104px;height:104px;display:grid;place-items:center"><div><b>${a.cycleDay}</b><small>dia do ciclo<br>de ${a.avgCycle}</small></div></div></div>
    <div style="flex:1;min-width:260px">
      <h2 style="margin:0">Fase ${phase[0]}</h2>
      <p style="margin:6px 0 0">${a.overdue ? `Menstruação prevista há ${a.overdue} dia(s) — registre quando começar.` : `Próxima menstruação em cerca de <b>${daysBetween(t,a.next)} dia(s)</b>, por volta de <b>${fmtLong(a.next)}</b>.`}</p>
      <p class="small" style="margin:6px 0 0">${phase[2]}</p>
      <div class="cy-stats">
        <div class="cy-stat"><b>${a.avgCycle} dias</b><small>ciclo médio</small></div>
        <div class="cy-stat"><b>${a.avgPeriod} dias</b><small>menstruação média</small></div>
        <div class="cy-stat"><b>${a.variation != null ? a.variation + ' dias' : '—'}</b><small>${a.variation != null ? 'variação entre ciclos' : 'registre 2 ciclos p/ variação'}</small></div>
        <div class="cy-stat"><b>${fmtShort(a.fertileStart)}–${fmtShort(a.fertileEnd)}</b><small>janela fértil · ovulação ${fmtShort(a.ovulation)}</small></div>
      </div>
      <div class="cy-legend">${Object.values(PHASES).map(p=>`<span><span class="cy-dot" style="background:${p[1]}"></span>${p[0]}</span>`).join('')}</div>
    </div>` : `
    <div style="flex:1;min-width:260px"><h2 style="margin:0">Comece registrando</h2>
    <p>Marque o fluxo de hoje (ou toque num dia do calendário) para o hub calcular fase, janela fértil e a próxima menstruação. Com 2 ciclos registrados, as previsões ficam mais precisas.</p></div>`;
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
    if (d === t) cls.push('today');
    if (d === sel) cls.push('sel');
    return cls.join(' ');
  };
  const calendar = `
    <div style="display:flex;justify-content:space-between;align-items:center">
      <button class="icon-btn" data-action="cy-month" data-v="-1" aria-label="Mês anterior">${icon('back')}</button>
      <h3 style="margin:0">${MONTHS_LONG[first.getMonth()]} ${first.getFullYear()}</h3>
      <button class="icon-btn" data-action="cy-month" data-v="1" aria-label="Próximo mês">${icon('fwd')}</button>
    </div>
    <div class="cy-cal" style="margin-top:8px">${['seg','ter','qua','qui','sex','sáb','dom'].map(d=>`<span class="dow">${d}</span>`).join('')}
    ${cells.map(d=>`<button class="${dayCls(d)}" data-action="cy-day" data-d="${d}" title="${esc(fmtLong(d))}">${parseDay(d).getDate()}</button>`).join('')}</div>
    <div class="cy-legend"><span><span class="cy-dot" style="background:#e66089"></span>Menstruação</span><span><span class="cy-dot" style="background:#fbd3e0"></span>Escape</span><span><span class="cy-dot" style="background:#e6defa"></span>Fértil</span><span><span class="cy-dot" style="background:#9b7ede"></span>Ovulação</span><span><span class="cy-dot" style="border:2px dashed #e66089;background:#fff"></span>Prevista</span></div>
    <p class="small muted">Toque num dia para registrar ou editar. Salva conforme você toca.</p>`;
  const future = sel > t;
  const logPanel = `
    <h3>${sel === t ? 'Registrar hoje' : 'Registrar ' + esc(fmtLong(sel))}</h3>
    ${future ? `<p class="small">Dia futuro${a.predicted.has(sel) ? ' — menstruação prevista' : a.ovDays.has(sel) ? ' — ovulação prevista' : a.fertile.has(sel) ? ' — janela fértil prevista' : ''}. O registro abre quando o dia chegar.</p>` : `
    <p class="small muted" style="margin:0 0 6px">Fluxo</p>
    <div class="cy-chips">${FLOWS.map(([k,l])=>`<button class="cy-chip" data-action="cy-flow" data-d="${sel}" data-v="${k}" aria-pressed="${(selLog.flow||'none')===k}">${l}</button>`).join('')}</div>
    <p class="small muted" style="margin:14px 0 6px">Sintomas</p>
    <div class="cy-chips">${SYMPTOMS.map(([k,l])=>`<button class="cy-chip" data-action="cy-sym" data-d="${sel}" data-v="${k}" aria-pressed="${(selLog.symptoms||[]).includes(k)}">${l}</button>`).join('')}</div>
    <input class="cy-note" data-bind="cy-note" data-d="${sel}" placeholder="Nota do dia (opcional)" value="${esc(selLog.note||'')}">
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm ghost" data-action="cy-today">Ir para hoje</button>${logs[sel] ? `<button class="btn sm ghost" data-action="cy-clear" data-d="${sel}">Limpar este dia</button>` : ''}</div>`}`;
  const maxLen = Math.max(35, ...a.lengths);
  const chart = a.lengths.length ? `<div class="cy-bars">${a.lengths.slice(-8).map(n=>`<div class="cy-bar"><i style="height:${Math.round(n/maxLen*80)}px"></i>${n}d</div>`).join('')}</div><p class="small muted">Duração de cada ciclo registrado (média de ${a.avgCycle} dias).</p>` : '<p class="small muted">Registre o início de dois ciclos para ver o gráfico de duração.</p>';
  const insights = `
    <ul style="margin:0;padding-left:18px;line-height:1.7">
      <li>${a.next ? `Próxima menstruação prevista para <b>${fmtLong(a.next)}</b>.` : 'Sem previsão ainda — registre o primeiro dia de fluxo.'}</li>
      <li>${a.fertileStart ? `Janela fértil de <b>${fmtShort(a.fertileStart)} a ${fmtShort(a.fertileEnd)}</b>, ovulação por volta de ${fmtShort(a.ovulation)}.` : 'Janela fértil aparece após o primeiro registro.'}</li>
      <li>${a.variation != null ? (a.variation <= 3 ? 'Ciclo bem regular (variação de ' + a.variation + ' dia(s)).' : 'Variação de ' + a.variation + ' dias entre ciclos — vale observar.') : 'A regularidade aparece com 2+ ciclos completos.'}</li>
      <li>${a.topSym ? `Sintoma mais frequente: <b>${SYM_LABEL[a.topSym[0]]}</b> (${a.topSym[1]}x).` : 'Nenhum sintoma registrado ainda.'}</li>
    </ul>`;
  const plan = PREFS.map(([k,l,d])=>`<div class="cy-toggle"><div><b>${l}</b><div class="small muted">${d}</div></div><button class="cy-sw" data-action="cy-pref" data-v="${k}" aria-pressed="${!!prefs[k]}" aria-label="${l}"></button></div>`).join('')
    + (prefs.restock && a.next ? `<p class="small">Confira absorventes/coletor até ${fmtShort(addDays(a.next,-3))}.</p>` : '');
  const settings = `<div class="cy-set">
      <label>Ciclo típico (dias)<input type="number" min="15" max="60" data-bind="cy-set" data-k="cycleLen" value="${Number(prefs.cycleLen)||28}"></label>
      <label>Menstruação típica (dias)<input type="number" min="1" max="14" data-bind="cy-set" data-k="periodLen" value="${Number(prefs.periodLen)||5}"></label>
    </div><p class="small muted">Usados só enquanto não há ciclos registrados suficientes; depois o hub aprende com os seus registros.</p>`;
  return `${CSS}
  <div class="cy-hero">${hero}</div>
  <div class="cy-grid">
    <section class="cy-card">${logPanel}</section>
    <section class="cy-card">${calendar}</section>
    <section class="cy-card"><h3>Insights</h3>${insights}</section>
    <section class="cy-card"><h3>Duração dos ciclos</h3>${chart}</section>
    <section class="cy-card"><h3>Planejar em volta do ciclo</h3>${plan}</section>
    <section class="cy-card"><h3>Ajustes e relatório</h3>${settings}
      <button class="btn sm" data-action="cy-report">Copiar relatório para a médica</button>
      <p class="small muted" style="margin-top:12px">Seus registros ficam na sua conta do hub. As previsões são estimativas pelo histórico — não são método contraceptivo nem diagnóstico. Se algo parecer fora do normal, procure sua médica.</p>
    </section>
  </div>`;
}
