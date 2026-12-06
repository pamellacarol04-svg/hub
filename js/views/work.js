// 3 · Finance: money in and out with a spending pie, subscriptions that know if they're active and
// when they charge next, a debt snowball calculator, net worth over time, and a wish list you save
// towards.  4 · Career & Business: a project board whose cards fill up as their linked tasks get
// done, a networking CRM, meeting notes whose action items become tasks, a portfolio and résumé.
import { S, esc, icon, ACTIONS, FORMS, BINDS, rerender, fail, toast, today, addDays, addMonths, parseDay, MONTHS, MONTHS_LONG, fmtShort, fmtLong, fmtDay, daysBetween, plural, moneyWhole, money, round2, monthKey, fmtMonth, relDay } from '../core.js';
import { items, byId, save, patch, remove, dget, sortBy, addBtn, normalizeHexColor, RECURRENCE_CYCLES, SUB_CYCLES, SUB_STATUS, ACCOUNT_KINDS, WISH_STATUS, PROJECT_STAGES, CONTACT_KINDS, FOLIO_KINDS, EXP_CATS, INC_CATS, BEFORE, AFTER, DEFS, openEditor } from '../kinds.js';
import { photosOf, img, PICK_HOOKS, addPhotos } from '../photos.js';
import { donut, lineChart, groupBars, dragCards } from '../ui.js';
import { GROUPS } from './lightbox.js';
import { D, saveData, card, hubHead, folderTabs, pickTab, emptyNote, photoDrop, masonry, label, meter, sparkleWin, bigWin, seg, pin, binder, twoCol, amt, polaroid } from './common.js?v=knowledge-library-removed-v1';
import { taskRow } from './home.js?v=home-planners-label-removed-v1';
import * as C from '../hub.js';

// =====================================================================
// 3 · Finance
// =====================================================================
const MTABS = [['flow', 'Entradas e saídas'], ['subs', 'Assinaturas'], ['debt', 'Pagamento de dívidas'], ['worth', 'Patrimônio líquido'], ['wish', 'Lista de desejos'], ['cards', 'Cartões de crédito']];
const TONES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
BEFORE.txn = (row, old) => {
  const frequency = row.data.recurrence;
  if (!RECURRENCE_CYCLES[frequency] || frequency === 'none') {
    row.data.recurrence = 'none';
    delete row.data.nextOccurrence;
    delete row.data.recurrenceIndex;
  } else if (!old || frequency !== dget(old, 'recurrence') || row.day !== old.day) {
    delete row.data.nextOccurrence;
    row.data.recurrenceIndex = 1;
  }
};
AFTER.txn = async () => { await C.processRecurringTransactions(); };
ACTIONS['ym-nav'] = (b) => { S.ui.ym = b.dataset.v === '0' ? 0 : (S.ui.ym || 0) + Number(b.dataset.v); rerender(); };
ACTIONS['card-ym-nav'] = (b) => { S.ui.cardYm = b.dataset.v === '0' ? 0 : (S.ui.cardYm || 0) + Number(b.dataset.v); rerender(); };
const catName = (k) => EXP_CATS[k] || INC_CATS[k] || 'Other';
function tabFlow() {
  const ym = monthKey(addMonths(today().slice(0, 8) + '01', S.ui.ym || 0)); const inc = C.incomeIn(ym), out = C.spentIn(ym); const saved = round2(inc - out);
  const cats = C.spendByCat(ym); const list = sortBy(C.txns().filter(t => C.inM(t.day, ym)), t => t.day + t.created_at, -1); const ms = C.monthsBack(12, ym);
  const byDay = {}; for (const t of list) (byDay[t.day] ||= []).push(t);
  return `<div class="wk-bar"><button class="icon-btn" data-action="ym-nav" data-v="-1" aria-label="Mês anterior">${icon('back')}</button><b>${esc(fmtMonth(ym))}</b><button class="icon-btn" data-action="ym-nav" data-v="1" aria-label="Próximo mês">${icon('fwd')}</button>${S.ui.ym ? `<button class="btn sm ghost" data-action="ym-nav" data-v="0">Este mês</button>` : ''}<span class="right inline">${addBtn('txn', 'Saída', { cls: 'sm', preset: { status: 'out', day: today(), cat: 'food' } })}${addBtn('txn', 'Entrada', { cls: 'sm ghost', preset: { status: 'in', day: today(), cat: 'salary' } })}</span></div>
  <div class="tickets">${[['Entradas', amt(inc), 'c4'], ['Saídas', amt(out), 'c2'], ['Economizado', amt(saved), saved >= 0 ? 'c1' : 'bad'], ['Taxa de economia', inc ? `${Math.round(saved / inc * 100)}%` : '—', 'c3']].map(([l, v, t]) => `<div class="ticket ${t}"><span class="kick">${l}</span><b class="num">${v}</b></div>`).join('')}</div>
  ${twoCol(card(`Para onde o dinheiro <em>foi</em>`, cats.length ? donut(cats.map(([k, v], i) => ({ label: catName(k), value: v, tone: TONES[i % 6] })), { fmt: (v) => moneyWhole(v), center: moneyWhole(out), sub: 'gasto', label: 'Gastos por categoria' }) : emptyNote('Nenhum gasto registrado neste mês.'), { cls: 'pie-card', pin: true }),
    card(`Doze <em>meses</em>`, groupBars(ms.map(m => MONTHS[Number(m.slice(5)) - 1]), [{ name: 'Entradas', tone: 'c4', values: ms.map(C.incomeIn) }, { name: 'Saídas', tone: 'c2', values: ms.map(C.spentIn) }], { fmt: (x) => moneyWhole(x), label: 'Entradas e saídas por mês' })))}
  ${card(`O <em>livro-caixa</em>`, Object.keys(byDay).length ? Object.entries(byDay).map(([d, l]) => `<div class="ledger-day"><h3>${esc(fmtDay(d))}</h3><ul class="ledger">${l.map(t => `<li class="${t.status === 'in' ? 'in' : 'out'}"><span class="lg-c">${esc(catName(t.cat))}</span><button class="link-plain" data-action="edit" data-id="${esc(t.id)}">${esc(t.title || 'Sem título')}</button><b class="num">${t.status === 'in' ? '+' : '−'}${esc(money(t.amount))}</b></li>`).join('')}</ul></div>`).join('') : emptyNote('Registre uma entrada ou saída usando os botões acima, ou pressione N.'), { cls: 'lined' })}`;
}
ACTIONS['sub-st'] = async (b) => { const x = byId(b.dataset.id); if (!x) return; const order = ['active', 'paused', 'cancelled']; try { await patch(x, { status: order[(order.indexOf(x.status || 'active') + 1) % 3] }); rerender(); } catch (e) { fail(e); } };
function tabSubs() {
  const l = sortBy(items('sub'), s => (C.subActive(s) ? 0 : 1) * 1e6 + (C.nextCharge(s) ? daysBetween(today(), C.nextCharge(s)) : 9e5)); const tot = C.subsTotals();
  return `<div class="tickets">${[['Por mês', amt(tot.monthly), 'c1'], ['Por ano', amt(tot.yearly), 'c2'], ['Ativas', String(l.filter(s => C.subActive(s)).length), 'c4']].map(([a, b, t]) => `<div class="ticket ${t}"><span class="kick">${a}</span><b class="num">${b}</b></div>`).join('')}</div>
  ${card(`Todas as <em>assinaturas</em>`, l.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Serviço</th><th>Preço</th><th>Próxima cobrança</th><th>Por mês</th><th>Ativa?</th></tr></thead><tbody>${l.map(s => { const n = C.nextCharge(s); const on = C.subActive(s); const soon = on && n && daysBetween(today(), n) <= 7; return `<tr class="${on ? '' : 'off'}"><td><button class="link-plain" data-action="edit" data-id="${esc(s.id)}"><b>${esc(s.title)}</b></button>${s.url ? ` <a href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="Gerenciar ${esc(s.title)}">${icon('external')}</a>` : ''}</td><td class="num">${esc(money(s.amount))}<small> ${esc(SUB_CYCLES[s.cat] || 'Mensal')}</small></td><td>${on && n ? `<span class="${soon ? 'hilite hl-butter' : ''}">${esc(relDay(n))}</span>` : '—'}</td><td class="num">${on ? esc(money(C.subMonthly(s))) : '—'}</td><td><button class="pill-btn ${on ? 'on' : ''}" data-action="sub-st" data-id="${esc(s.id)}">${esc(SUB_STATUS[s.status || 'active'])}${dget(s, 'ends') && dget(s, 'ends') < today() ? ' (encerrada)' : ''}</button></td></tr>`; }).join('')}</tbody></table></div>` : emptyNote('Adicione todas as assinaturas, até as menores.'), { pin: true })}
  <p class="small muted evergreen">${icon('repeat')} As próximas cobranças avançam automaticamente a partir da data da primeira cobrança. Uma assinatura continua ativa a menos que esteja pausada, cancelada ou vencida.</p>`;
}
ACTIONS['debt-m'] = async (b) => { await saveData({ debtMethod: b.dataset.v }); rerender(); };
BINDS['debt-extra'] = async (t, type) => { if (type !== 'change') return; await saveData({ debtExtra: Math.max(0, Number(t.value) || 0) }); rerender(); };
function tabDebt() {
  const method = D().debtMethod || 'snowball'; const extra = Number(D().debtExtra) || 0; const plan = C.debtPlan(method, extra); const base = C.debtPlan(method, 0);
  const free = plan.months ? addMonths(today(), plan.months) : null; const ds = plan.order;
  if (!ds.length) return emptyNote('Sem dívidas. Ou adicione uma dívida para planejar o pagamento.', addBtn('debt', 'Adicionar dívida'));
  return `<div class="okr-bar">${seg('debt-m', [['snowball', 'Bola de neve: menor primeiro'], ['avalanche', 'Avalanche: maior juros primeiro']], method, 'Método')}<label class="inline small">Extra por mês <input class="input sm num" type="number" min="0" value="${extra}" data-bind="debt-extra" aria-label="Extra por mês"></label>${addBtn('debt', 'Dívida', { cls: 'sm right' })}</div>
  <div class="tickets">${[['Dívidas totais', amt(C.debtNow()), 'c2'], ['Livre em', plan.stuck ? 'Nunca nesta taxa' : plural(plan.months, 'mês'), 'c1'], ['Data da quitação', free && !plan.stuck ? `${MONTHS[parseDay(free).getMonth()]} de ${parseDay(free).getFullYear()}` : '—', 'c4'], ['Juros economizados', extra && !plan.stuck ? amt(Math.max(0, base.interest - plan.interest)) : '—', 'c3']].map(([a, b, t]) => `<div class="ticket ${t}"><span class="kick">${a}</span><b class="num">${b}</b></div>`).join('')}</div>
  ${twoCol(card(`Ordem de <em>pagamento</em>`, `<ol class="debts">${ds.map((d, i) => `<li><span class="v-n">${i + 1}</span><span class="grow"><button class="link-plain" data-action="edit" data-id="${esc(d.id)}"><b>${esc(d.title)}</b></button><small>${amt(d.bal)} com ${d.rate}% · mínimo ${amt(dget(d, 'min') || 0)}</small></span><span class="small">${plan.done[d.id] ? `Quitada em ${plural(plan.done[d.id], 'mês')}` : ''}</span></li>`).join('')}</ol>`, { cls: 'lined', pin: true }),
    card(`Saldo <em>diminuindo</em>`, lineChart(plan.series.map((_, i) => (i % 6 === 0 ? `${i}` : '')).slice(0, 61), [{ name: 'Dívida total', tone: 'c2', values: plan.series.slice(0, 61) }], { fmt: (x) => moneyWhole(x), label: 'Dívida total por mês', caption: 'Meses a partir de agora (primeiros cinco anos).' })))}`;
}
function tabWorth() {
  const nw = C.netWorthNow(); const ser = C.netWorthSeries(12); const k = monthKey();
  if ((D().netWorth || {})[k] !== nw) setTimeout(() => saveData({ netWorth: { ...(D().netWorth || {}), [k]: nw } }), 0);
  const prev = ser.filter(s => s.v != null)[0]; const chg = prev ? round2(nw - prev.v) : 0;
  return `<section class="nw-hero"><span class="kick">Patrimônio líquido hoje</span><b class="num">${amt(nw)}</b><small class="${chg >= 0 ? 'good' : 'bad'}">${chg >= 0 ? '▲' : '▼'} ${amt(Math.abs(chg))} no ano</small>${binder('nw-clip')}</section>
  ${card(`Doze <em>meses</em>`, lineChart(ser.map(s => MONTHS[Number(s.ym.slice(5)) - 1]), [{ name: 'Patrimônio líquido', tone: 'c1', values: ser.map(s => s.v) }], { fmt: (x) => moneyWhole(x), label: 'Patrimônio líquido por mês', w: 1000, h: 240 }))}
  ${twoCol(card(`O que você <em>possui</em>`, `<ul class="rows">${C.accounts().map(a => `<li><span class="r-t"><button class="link-plain" data-action="edit" data-id="${esc(a.id)}"><b>${esc(a.title)}</b></button><small>${esc(ACCOUNT_KINDS[a.cat] || '')}</small></span><b class="num">${amt(a.amount)}</b></li>`).join('')}<li class="tot"><span>Ativos</span><b class="num">${amt(C.assetsNow())}</b></li></ul>`, { cls: 'lined' }),
    card(`O que você <em>deve</em>`, `<ul class="rows">${C.debts().map(a => `<li><span class="r-t"><button class="link-plain" data-action="edit" data-id="${esc(a.id)}"><b>${esc(a.title)}</b></button><small>${esc(String(dget(a, 'rate') || 0))}%</small></span><b class="num">${amt(a.amount)}</b></li>`).join('') || '<li class="small muted">Nada. Ótimo.</li>'}<li class="tot"><span>Dívidas</span><b class="num">${amt(C.debtNow())}</b></li></ul>`, { cls: 'lined' }))}
  <p class="small muted evergreen">${icon('repeat')} Seu patrimônio líquido é registrado a cada mês que você consulta, formando o gráfico automaticamente.</p>`;
}
BINDS['wish-saved'] = async (t, type) => { if (type !== 'change') return; const x = byId(t.dataset.id); if (!x) return; const v = Math.max(0, Number(t.value) || 0); try { await patch(x, { status: v >= Number(x.amount || 0) && x.amount ? 'saving' : (x.status === 'want' && v > 0 ? 'saving' : x.status), data: { saved: v } }); if (x.amount && v >= Number(x.amount)) bigWin('Valor completo alcançado. Pode se presentear sem culpa.'); rerender(); } catch (e) { fail(e); } };
ACTIONS['wish-bought'] = async (b) => { const x = byId(b.dataset.id); if (!x) return; try { await patch(x, { status: 'bought' }); await save({ kind: 'txn', title: x.title, amount: Number(x.amount) || 0, status: 'out', cat: 'shopping', day: today() }); toast('Compra registrada nos seus gastos.'); rerender(); } catch (e) { fail(e); } };
function tabWish() {
  const l = sortBy(items('wish'), w => (w.status === 'bought' ? 1 : 0) * 1e9 - C.pctOf(C.wishSaved(w), Number(w.amount) || 1) * 1e6);
  return `<div class="wish-grid">${l.map(w => {
    const p = photosOf(w.id)[0];
    const photoRatio = p && Number.isFinite(Number(p.w)) && Number(p.w) > 0 && Number.isFinite(Number(p.h)) && Number(p.h) > 0
      ? `style="aspect-ratio:${Number(p.w)} / ${Number(p.h)}"` : '';
    const pc = C.pctOf(C.wishSaved(w), Number(w.amount) || 0);
    return `<article class="wish ${w.status === 'bought' ? 'bought' : ''}">${pin()}<div class="wish-ph" ${photoRatio}>${p ? img(p, { ratio: false, alt: '' }) : icon('gift')}</div><h3><button class="link-plain" data-action="edit" data-id="${esc(w.id)}">${esc(w.title)}</button></h3>
    <p class="small"><b>${amt(w.amount || 0)}</b> · ${esc(WISH_STATUS[w.status || 'want'])}${w.url ? ` · <a href="${esc(w.url)}" target="_blank" rel="noopener">Link</a>` : ''}</p>${w.status !== 'bought' ? `${meter(pc, 'c4', 'Economizado')}<label class="inline small">Economizado <input class="input sm num" type="number" min="0" value="${C.wishSaved(w)}" data-bind="wish-saved" data-id="${esc(w.id)}" aria-label="Economizado para ${esc(w.title)}"></label>${pc >= 1 ? `<button class="btn sm solid" data-action="wish-bought" data-id="${esc(w.id)}">${icon('bag')} Comprei</button>` : ''}` : ''}</article>`; }).join('')}
    <button class="wish add" data-action="add" data-kind="wish" data-preset='{"status":"want"}'>${icon('plus')}<b>Adicionar desejo</b></button></div>`;
}
function tabCards() {
  const cycleOffset = Number(S.ui.cardYm) || 0;
  const day = today();
  const cards = sortBy(items('creditcard'), c => c.title || '');
  const cycleLabel = cycleOffset === 0 ? 'Próximas faturas' : cycleOffset === -1 ? 'Ciclo anterior' : cycleOffset === 1 ? 'Ciclo seguinte' : `${Math.abs(cycleOffset)} ciclos ${cycleOffset < 0 ? 'antes' : 'depois'}`;
  const monthNav = `<div class="wk-bar"><button class="icon-btn" data-action="card-ym-nav" data-v="-1" aria-label="Ciclo anterior">${icon('back')}</button><b>${esc(cycleLabel)}</b><button class="icon-btn" data-action="card-ym-nav" data-v="1" aria-label="Ciclo seguinte">${icon('fwd')}</button>${cycleOffset ? `<button class="btn sm ghost" data-action="card-ym-nav" data-v="0">Próximas faturas</button>` : ''}<span class="right inline">${addBtn('creditcard', 'Adicionar cartão', { cls: 'sm' })}</span></div>`;
  if (!cards.length) return `${monthNav}${emptyNote('Cadastre seu primeiro cartão para acompanhar as faturas e os gastos parcelados.')}`;
  const statements = cards.map(c => {
    const currentYm = C.cardInvoiceMonth(day, dget(c, 'closingDay')) || monthKey();
    const ym = addMonths(`${currentYm}-01`, cycleOffset).slice(0, 7);
    const lines = C.cardInvoiceLines(c, ym);
    const total = lines.reduce((sum, t) => sum + t.installmentAmount, 0);
    return { card: c, ym, lines, total };
  });
  const sections = statements.map(({ card: c, ym, lines, total }) => {
    const details = [dget(c, 'bank'), dget(c, 'brand'), dget(c, 'last4') ? `•••• ${dget(c, 'last4')}` : null].filter(Boolean).map(esc).join(' · ');
    const closing = Number(dget(c, 'closingDay')) || null;
    const due = Number(dget(c, 'dueDay')) || null;
    const limit = Math.max(0, Number(dget(c, 'limit')) || 0);
    const usedPercent = limit ? Math.max(0, total / limit * 100) : null;
    const barPercent = Math.min(100, usedPercent || 0);
    const last4 = dget(c, 'last4');
    const cardColor = normalizeHexColor(dget(c, 'color')) || '#DCCEF3';
    const rows = lines.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Descrição</th><th>Data</th><th>Categoria</th><th>Parcela</th><th>Valor na fatura</th></tr></thead><tbody>${lines.map(t => `<tr><td><button class="link-plain" data-action="edit" data-id="${esc(t.id)}">${esc(t.title || 'Sem descrição')}</button></td><td>${esc(fmtShort(t.day))}</td><td>${esc(catName(t.cat))}</td><td>${t.installmentCount > 1 ? `${t.installmentNumber}/${t.installmentCount}` : 'À vista'}</td><td class="num">${esc(money(t.installmentAmount))}</td></tr>`).join('')}</tbody></table></div>` : emptyNote('Nenhum gasto neste cartão para esta fatura.');
    const addExpense = addBtn('txn', 'Registrar gasto', { cls: 'sm ghost', preset: { status: 'out', day: today(), cat: 'other', data: { card: c.id, installments: 1 } } });
    const edit = `<button class="btn sm ghost" data-action="edit" data-id="${esc(c.id)}">${icon('edit')} Editar cartão</button>`;
    const maskedNumber = last4 ? `•••• ${esc(last4)}` : '••••';
    const progress = `<div class="cc-progress" role="progressbar" aria-label="Limite usado nesta fatura" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${barPercent}"><i style="width:${barPercent}%"></i></div>`;
    const panel = `<div class="credit-card-panel" style="--cc-color:${esc(cardColor)}"><div class="credit-card-panel-head"><h2>CARTÃO FINANCEIRO <small>(CARTÃO DE CRÉDITO)</small></h2><span class="inline">${edit}${addExpense}</span></div>
      <div class="cc-stack" aria-label="${esc(c.title || 'Cartão')}">
        <div class="cc-face cc-front"><div class="cc-top"><b>${esc(c.title || '')}</b><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 11a13 13 0 0 1 0 18M16 7a19 19 0 0 1 0 26M24 3a25 25 0 0 1 0 34" /></svg></div><i class="cc-chip" aria-hidden="true"></i><b class="cc-number">${maskedNumber}</b></div>
      </div>
      <div class="cc-stats"><div><span>Fatura atual</span><b class="num">${esc(money(total))}</b></div><div class="cc-used"><span>Limite utilizado</span><b class="num">${usedPercent == null ? '—' : `${Math.round(usedPercent)}%`}</b></div></div>${progress}
      <p class="cc-hint small muted">${limit ? 'Percentual calculado sobre os gastos registrados nesta fatura.' : 'Informe o limite total para calcular o percentual utilizado.'}</p>
      <div class="card-invoice-meta small muted">${details}${details ? ' · ' : ''}Fatura de ${esc(fmtMonth(ym))} · fecha dia ${closing || '—'} · vencimento ${esc(fmtShort(C.cardInvoiceDueDate(c, ym)))} · limite ${limit ? esc(money(limit)) : '—'}</div></div>`;
    return card('', `${panel}${rows}`, { cls: 'lined card-invoice' });
  }).join('');
  const invoiceTotal = statements.reduce((sum, statement) => sum + statement.total, 0);
  return `${monthNav}<div class="tickets"><div class="ticket c1"><span class="kick">Cartões cadastrados</span><b class="num">${cards.length}</b></div><div class="ticket c2"><span class="kick">Total das faturas exibidas</span><b class="num">${esc(money(invoiceTotal))}</b></div></div><div class="credit-card-grid">${sections}</div>`;
}
function viewMoney(r) {
  const tab = pickTab(MTABS, r.tab);
  const actions = [`<button class="btn sm solid" data-action="quick" data-v="txn">${icon('plus')} Registrar dinheiro</button>`];
  if (tab === 'subs') actions.push(addBtn('sub', 'Assinatura', { cls: 'sm', preset: { cat: 'monthly', status: 'active', day: today() } }));
  if (tab === 'worth') actions.push(addBtn('account', 'Conta', { cls: 'sm ghost' }), addBtn('debt', 'Dívida', { cls: 'sm ghost' }));
  return `${hubHead(3, 'Cada Dinheiro Tem Uma Finalidade', 'Dinheiro <em>Importa</em>', 'O que entra, o que sai, o que você deve, o que possui e o que está economizando. Tudo se soma automaticamente.', actions.join(''))}${folderTabs('money', MTABS, tab)}<div class="tab-body">${{ flow: tabFlow, subs: tabSubs, debt: tabDebt, worth: tabWorth, wish: tabWish, cards: tabCards }[tab]()}</div>`;
}

// =====================================================================
// 4 · Career & Business
// =====================================================================
const CTABS = [['projects', 'Projetos'], ['crm', 'Rede de contatos'], ['meetings', 'Notas de reuniões'], ['portfolio', 'Portfólio e currículo']];
const STAGES = Object.keys(PROJECT_STAGES);
ACTIONS['proj-open'] = (b) => { S.ui.proj = S.ui.proj === b.dataset.id ? null : b.dataset.id; rerender(); setTimeout(() => document.getElementById('proj-detail')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); };
ACTIONS['proj-move'] = async (b) => { const x = byId(b.dataset.id); const i = STAGES.indexOf(x ? projectStage(x) : STAGES[0]) + Number(b.dataset.v); if (!x || i < 0 || i >= STAGES.length) return; try { await patch(x, { status: STAGES[i] }); if (STAGES[i] === 'done') bigWin('Projeto concluído.'); rerender(); } catch (e) { fail(e); } };
let dragOn = false;
function projDrag() { if (dragOn) return; dragOn = true; dragCards({ sel: '.pj-card', zones: '.pj-col', onDrop: async (id, z) => { const x = byId(id); if (!x || x.status === z.dataset.zone) return; try { await patch(x, { status: z.dataset.zone }); if (z.dataset.zone === 'done') bigWin('Projeto concluído.'); rerender(); } catch (e) { fail(e); } } }); }
GROUPS.project = () => photosOf(S.ui.proj);
const PROJECT_VIEWS = [['board', 'Quadro'], ['timeline', 'Linha do tempo'], ['tasks', 'Lista de tarefas']];
const PROJECT_STAGE_PRESENTATION = {
  backlog: { icon: 'listChecks', hint: 'Projetos aguardando início.' },
  doing: { icon: 'lightning', hint: 'Projetos em andamento.' },
  review: { icon: 'calendar', hint: 'Projetos aguardando revisão.' },
  done: { icon: 'checkCircle', hint: 'Projetos finalizados.' },
};
const PROJECT_GRADIENT_FIELDS = [
  { k: 'd.gradientStart', label: 'Cor do gradiente', type: 'color', default: '#F9C9DF' },
];
const projectEditorFields = () => [...DEFS.project.fields, ...PROJECT_GRADIENT_FIELDS];
const projectStage = (project) => STAGES.includes(project.status) ? project.status : STAGES[0];

function projectBoard(projects, open) {
  return `<div class="pj-board" aria-label="Quadro de projetos">${STAGES.map(stage => {
    const list = projects.filter(project => projectStage(project) === stage);
    const index = STAGES.indexOf(stage);
    const presentation = PROJECT_STAGE_PRESENTATION[stage];
    return `<section class="pj-col col-${stage}" data-zone="${stage}" aria-labelledby="pj-stage-${stage}">
      <header><span class="pj-stage-icon">${icon(presentation.icon)}</span><h3 id="pj-stage-${stage}">${esc(PROJECT_STAGES[stage])}</h3><span class="count">${list.length}</span></header>
      <p class="pj-stage-hint">${esc(presentation.hint)}</p>
      <div class="pj-stack">${list.map(project => {
        const id = esc(project.id);
        const tasks = C.projectTasks(project);
        const completed = tasks.filter(C.isDone).length;
        const next = tasks.find(task => !C.isDone(task));
        const gradientStart = normalizeHexColor(dget(project, 'gradientStart')) || '#F9C9DF';
        return `<article class="pj-card ${open?.id === project.id ? 'sel' : ''}" data-id="${id}">
          <div class="cover aura-cover" style="--c:${gradientStart}"><img class="spark" src="./project-aura-symbol.png?v=curva" alt="" aria-hidden="true"></div>
          <div class="pj-card-title"><h4><button class="link-plain" data-action="proj-open" data-id="${id}" aria-expanded="${open?.id === project.id}">${esc(project.title)}</button></h4><span class="grip" aria-hidden="true">${icon('dotsSix')}</span></div>
          ${project.day ? `<div class="pj-meta"><time datetime="${esc(project.day)}" title="Prazo">${esc(fmtShort(project.day))}</time></div>` : ''}
          ${tasks.length ? `<div class="pj-progress">
            ${meter(completed / tasks.length, 'c1', 'Progresso do projeto')}
            <p class="pj-step-summary"><b>${completed}/${tasks.length}</b> concluídas${next && stage !== 'done' ? ` <span>· Próxima: ${esc(next.title)}</span>` : ''}</p>
            ${next && stage !== 'done' ? `<button class="btn sm ghost pj-next-action" data-action="task-done" data-id="${esc(next.id)}" aria-label="Concluir ${esc(next.title)}">${icon('check')} Concluir próxima tarefa</button>` : ''}
          </div>` : ''}
          <div class="pj-acts" role="group" aria-label="Mover projeto">${STAGES.filter(target => target !== stage).map(target => `
            <button class="pj-move" data-action="proj-move" data-id="${id}" data-v="${STAGES.indexOf(target) - index}" aria-label="Mover para ${esc(PROJECT_STAGES[target])}" title="${esc(PROJECT_STAGES[target])}">${esc(PROJECT_STAGES[target])}</button>`).join('')}</div>
        </article>`;
      }).join('') || '<p class="small muted pj-empty">Nenhum projeto nesta etapa.</p>'}
      </div>
    </section>`;
  }).join('')}</div>`;
}
ACTIONS['proj-add'] = () => openEditor('project', { kind: 'project', status: 'backlog' }, { fields: projectEditorFields() });
ACTIONS['proj-edit'] = button => {
  const project = byId(button.dataset.id);
  if (project?.kind === 'project') openEditor('project', project, { fields: projectEditorFields() });
};

function projectTimeline(projects) {
  if (!projects.length) return emptyNote('Nenhum projeto cadastrado.');
  const current = today();
  const rows = sortBy(projects.map(project => {
    const created = project.created_at?.slice(0, 10) || project.day || current;
    const deadline = project.day;
    const start = deadline && deadline < created ? deadline : created;
    const end = deadline || (created > current ? created : current);
    return { project, start, end, deadline };
  }), row => row.start);
  const first = `${monthKey(rows[0].start < current ? rows[0].start : current)}-01`;
  const last = rows.reduce((latest, row) => row.end > latest ? row.end : latest, current);
  const limit = addMonths(`${monthKey(last)}-01`, 2);
  const span = daysBetween(first, limit);
  const position = date => daysBetween(first, date) / span * 100;
  const months = [];
  for (let month = first; month < limit; month = addMonths(month, 1)) months.push(month);
  const grid = months.map(month => `<i class="pj-month-line" style="left:${position(month)}%"></i>`).join('');
  const todayLine = `<i class="pj-today-line" style="left:${position(current)}%"></i>`;
  return `<div class="pj-timeline-scroll" tabindex="0" role="region" aria-label="Linha do tempo dos projetos">
    <table class="pj-timeline" style="--timeline-width:${months.length * 4.5}rem">
      <thead><tr><th scope="col">Projeto</th><th scope="col" class="pj-months"><span class="sr-only">Escala mensal</span>${months.map(month => `<span style="left:${position(month)}%">${esc(MONTHS[parseDay(month).getMonth()])}<small> ${month.slice(2, 4)}</small></span>`).join('')}</th></tr></thead>
      <tbody>${rows.map(({ project, start, end, deadline }) => {
        const stage = projectStage(project);
        const color = normalizeHexColor(dget(project, 'timelineColor'));
        const progress = Math.round(C.projectPct(project) * 100);
        return `<tr><th scope="row"><button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}">${esc(project.title)}</button><small>${esc(fmtShort(start))} · ${deadline ? esc(fmtShort(deadline)) : 'Sem prazo'}</small><small>${esc(PROJECT_STAGES[stage])} · ${progress}% concluído</small></th>
          <td class="pj-track">${grid}${todayLine}<span class="pj-span col-${stage}${deadline ? '' : ' no-deadline'}" style="left:${position(start)}%;width:${position(addDays(end, 1)) - position(start)}%${color ? `;--pj-tone:${color}` : ''}">
            <span class="sr-only">${esc(PROJECT_STAGES[stage])}, ${progress}% concluído</span><i aria-hidden="true" style="width:${progress}%"></i>
          </span></td></tr>`;
      }).join('')}</tbody>
    </table></div>
    <div class="pj-timeline-key"><span class="pj-key-today"><i></i>Hoje</span><span class="pj-key-progress"><i></i>Trecho listrado: concluído</span></div>`;
}

function projectTaskList(projects) {
  const groups = projects.map(project => ({ project, tasks: C.projectTasks(project).filter(task => !C.isDone(task)) })).filter(group => group.tasks.length);
  if (!groups.length) return emptyNote('Nenhuma tarefa pendente nos projetos.');
  return `<div class="pj-task-list">${groups.map(({ project, tasks }) => card(
    `<button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}">${esc(project.title)}</button>`,
    `<ul class="tasks">${tasks.map(task => taskRow(task, { day: true })).join('')}</ul>`
  )).join('')}</div>`;
}

function tabProjects(r) {
  projDrag();
  const selected = byId(S.ui.proj);
  const open = selected?.kind === 'project' ? selected : null;
  const projects = sortBy(items('project'), project => project.day || '9999');
  const view = pickTab(PROJECT_VIEWS, r.params.get('view'));
  const views = { board: projectBoard, timeline: projectTimeline, tasks: projectTaskList };
  const navigation = `<nav class="chips" aria-label="Visualização de projetos">${PROJECT_VIEWS.map(([key, title]) => `<a class="chip" href="#/career?tab=projects&view=${key}"${view === key ? ' aria-current="page"' : ''}>${title}</a>`).join('')}</nav>`;
  const board = views[view](projects, open);
  let detail = '';
  if (open) { const ts = C.projectTasks(open); const mts = items('meeting').filter(m => dget(m, 'project') === open.id);
    detail = `<section class="proj-detail card" id="proj-detail">${binder()}<header class="card-head"><h2>${esc(open.title)}</h2><span class="inline"><button class="icon-btn" data-action="proj-open" data-id="${esc(open.id)}" aria-label="Fechar">${icon('close')}</button></span></header>
      ${open.body ? `<p class="small">${esc(open.body)}</p>` : ''}${twoCol(`      <div><h3>Tarefas <small class="muted">${Math.round(C.projectPct(open) * 100)}%</small></h3><ul class="tasks">${ts.map(t => taskRow(t, { day: true })).join('') || '<li class="small muted">Nenhuma tarefa ainda.</li>'}</ul><div class="pj-detail-actions">${addBtn('task', 'Tarefa', { cls: 'sm', parent: open.id, preset: { parent_id: open.id, day: today(), cat: 'med', status: 'todo' } })}<button class="btn sm ghost" data-action="proj-edit" data-id="${esc(open.id)}">${icon('edit')} Editar</button></div>
        ${mts.length ? `<h3 class="sp-top">Reuniões</h3><ul class="rows">${mts.map(m => `<li><button class="link-plain" data-action="edit" data-id="${esc(m.id)}"><small>${esc(fmtShort(m.day))}</small></button></li>`).join('')}</ul>` : ''}</div>`,
        `<div><h3>Quadro de referências</h3>${photoDrop({ item: open.id, label: 'Adicionar imagens', multiple: true, cls: 'm-add pj-reference-add' })}${masonry(photosOf(open.id).map(p => ({ p })), 'project', '', 'small-m')}</div>`)}</section>`; }
  return `<div class="pj-toolbar">${navigation}<button class="btn sm solid" data-action="proj-add">${icon('plus')} Novo projeto</button></div>${board}${detail}`;
}
ACTIONS['talked'] = async (b) => { const x = byId(b.dataset.id); if (!x) return; try { await patch(x, { day: today(), data: { next: addDays(today(), 30) } }); toast(`Registrado. Reencaminhe ${x.title} daqui a um mês.`); rerender(); } catch (e) { fail(e); } };
ACTIONS['crm-f'] = (b) => { S.ui.crmF = b.dataset.v || null; rerender(); };
function tabCrm() {
  const f = S.ui.crmF; const l = sortBy(items('contact').filter(c => !f || c.cat === f), c => dget(c, 'next') || '9999'); const due = items('contact').filter(c => dget(c, 'next') && dget(c, 'next') <= today());
  return `<div class="okr-bar"><div class="chips"><button class="chip" data-action="crm-f" data-v="" aria-pressed="${!f}">Todos</button>${Object.entries(CONTACT_KINDS).map(([k, l2]) => `<button class="chip" data-action="crm-f" data-v="${k}" aria-pressed="${f === k}">${esc(l2)}</button>`).join('')}</div>${addBtn('contact', 'Contato', { cls: 'sm right' })}</div>
  ${due.length ? `<p class="nudge-line">${icon('bell')} ${plural(due.length, 'contato')} para retornar: ${due.map(c => esc(c.title)).join(', ')}.</p>` : ''}
  <div class="contact-grid">${l.map(c => {
    const n = dget(c, 'next'); const late = n && n <= today();
    const kind = CONTACT_KINDS[c.cat] || 'Outro';
    const initials = String(c.title || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
    const role = [dget(c, 'role'), dget(c, 'company')].filter(Boolean).join(', ');
    const lastContact = c.day ? `${daysBetween(c.day, today())} dias atrás` : '—';
    return `<article class="contact ${late ? 'late' : ''}"><div class="contact-cover" aria-hidden="true"><span class="c-av">${esc(initials)}</span></div><div class="c-b">
      <div class="contact-tags"><span class="contact-tag">${esc(kind)}</span><span class="contact-tag contact-status${late ? ' is-late' : ''}">${late ? 'Retorno atrasado' : n ? 'Em dia' : 'Sem retorno'}</span></div>
      <h3><button class="link-plain" data-action="edit" data-id="${esc(c.id)}">${esc(c.title)}</button></h3><small class="c-role">${esc(role || 'Sem cargo ou empresa registrados')}</small>
      <dl class="contact-meta"><div><dt>Último contato</dt><dd>${esc(lastContact)}</dd></div><div><dt>Retorno</dt><dd class="${late ? 'bad' : ''}">${n ? esc(relDay(n)) : '—'}</dd></div></dl>${c.body ? `<p class="small muted">${esc(c.body)}</p>` : ''}
      <div class="inline contact-actions"><button class="btn sm" data-action="talked" data-id="${esc(c.id)}">${icon('chat')} Conversamos hoje</button>${c.url ? `<a class="btn sm ghost" href="${esc(c.url)}" target="_blank" rel="noopener">${icon('external')}</a>` : ''}</div></div></article>`;
  }).join('') || emptyNote('Sua rede de contatos também é parte do seu patrimônio.')}</div>`;
}
ACTIONS['act-task'] = async (b) => { const m = byId(b.dataset.id); if (!m) return; const a = (dget(m, 'actions') || [])[Number(b.dataset.i)]; if (!a) return; try { await save({ kind: 'task', title: a, day: today(), cat: 'med', status: 'todo', parent_id: dget(m, 'project') || null, data: { from: m.id } }); await patch(m, { data: { sent: [...(dget(m, 'sent') || []), Number(b.dataset.i)] } }); toast(dget(m, 'project') ? 'Agora é uma tarefa do projeto.' : 'Agora é uma tarefa para hoje.'); rerender(); } catch (e) { fail(e); } };
function tabMeetings() {
  const l = sortBy(items('meeting'), m => (m.day || '') + (dget(m, 'time') || ''), -1);
  return `<div class="okr-bar">${addBtn('meeting', 'Notas da reunião', { cls: 'sm', preset: { day: today() } })}</div>
  <div class="meet-list">${l.map(m => { const p = dget(m, 'project') && byId(dget(m, 'project')); const sent = new Set(dget(m, 'sent') || []); return `<article class="meet card lined">${pin()}<header><span class="kick">${esc(fmtLong(m.day))}${dget(m, 'time') ? ` · ${esc(dget(m, 'time'))}` : ''}</span><h3><button class="link-plain" data-action="edit" data-id="${esc(m.id)}">${esc(m.title)}</button></h3>${p ? `<button class="hilite hl-blue" data-action="proj-open" data-id="${esc(p.id)}">${esc(p.title)}</button>` : ''}${dget(m, 'who') ? `<small class="muted">${icon('users')} ${esc(dget(m, 'who'))}</small>` : ''}</header>
    ${m.body ? `<p class="meet-notes">${esc(m.body)}</p>` : ''}${(dget(m, 'actions') || []).length ? `<h4>Itens de ação</h4><ul class="acts">${dget(m, 'actions').map((a, i) => `<li>${esc(a)}${sent.has(i) ? `<span class="small good">${icon('check')} tarefa criada</span>` : `<button class="btn sm ghost" data-action="act-task" data-id="${esc(m.id)}" data-i="${i}">${icon('fwd')} Transformar em tarefa</button>`}</li>`).join('')}</ul>` : ''}</article>`; }).join('') || emptyNote('Notas de todas as reuniões, com itens de ação que se transformam em tarefas.')}</div>`;
}
const resume = () => ({ headline: '', summary: '', email: '', site: '', skills: [], education: '', ...(D().resume || {}) });
FORMS['resume'] = async (f) => { const v = (n) => f.elements[n].value.trim(); await saveData({ resume: { headline: v('headline').slice(0, 120), summary: v('summary').slice(0, 1200), email: v('email').slice(0, 120), site: v('site').slice(0, 200), education: v('education').slice(0, 400), skills: v('skills').split(',').map(s => s.trim()).filter(Boolean).slice(0, 30) } }); toast('Currículo salvo.'); rerender(); };
PICK_HOOKS.headshot = async (files) => { try { for (const h of items('headshot')) await remove(h.id); const x = await save({ kind: 'headshot', title: '' }); await addPhotos(x.id, files.slice(0, 1)); toast('Foto atualizada.'); } catch (e) { fail(e); } };
GROUPS.folio = () => items('folio').flatMap(x => photosOf(x.id));
ACTIONS['print-resume'] = () => { document.body.classList.add('print-resume'); const done = () => document.body.classList.remove('print-resume'); if (window.__testHarness) { window.__printed = document.querySelector('.resume')?.innerText || ''; done(); return; } window.addEventListener('afterprint', done, { once: true }); window.print(); setTimeout(done, 1500); };
const ym2 = (v) => (v ? `${MONTHS[Number(v.slice(5, 7)) - 1]} de ${v.slice(0, 4)}` : 'Atual');
function tabPortfolio() {
  const h = items('headshot')[0]; const hp = h && photosOf(h.id)[0]; const rs = resume(); const roles = sortBy(items('role'), r => dget(r, 'from') || '', -1); const name = S.settings.display_name || 'Seu nome';
  return `<div class="folio-top">${polaroid(hp, 'Foto profissional', { clip: true, tilt: -3, cls: 'headshot', empty: photoDrop({ hook: 'headshot', label: 'Adicionar foto profissional' }), tools: hp ? `<label class="btn sm pol-change">${icon('camera')} Alterar<input type="file" accept="image/*" class="sr-only" data-bind="photo-pick" data-hook="headshot"></label>` : '' })}
    <article class="resume card">${pin('rs-pin')}<header class="rs-head"><h2 class="rs-name">${esc(name)}</h2>${rs.headline ? `<p class="rs-hl">${esc(rs.headline)}</p>` : ''}<p class="small muted">${[rs.email, rs.site].filter(Boolean).map(esc).join(' · ')}</p></header>
      ${rs.summary ? `<p>${esc(rs.summary)}</p>` : ''}<h3>Experiência</h3>${roles.map(r => `<div class="rs-role"><b><button class="link-plain" data-action="edit" data-id="${esc(r.id)}">${esc(r.title)}</button></b>, ${esc(dget(r, 'company') || '')} <small class="muted">${esc(ym2(dget(r, 'from')))} – ${esc(ym2(dget(r, 'to')))}</small><ul>${(dget(r, 'points') || []).map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>`).join('') || '<p class="small muted">Adicione suas experiências abaixo.</p>'}
      ${rs.skills.length ? `<h3>Habilidades</h3><p class="rs-skills">${rs.skills.map(s => `<span>${esc(s)}</span>`).join('')}</p>` : ''}${rs.education ? `<h3>Formação</h3><p>${esc(rs.education)}</p>` : ''}
      <div class="inline no-print">${addBtn('role', 'Experiência', { cls: 'sm' })}<button class="btn sm ghost" data-action="print-resume">${icon('printer')} Imprimir ou salvar em PDF</button></div></article></div>
  <details class="card resume-edit"><summary><b>Editar dados do currículo</b></summary><form class="form-grid" data-form="resume"><label class="field wide"><span>Título profissional</span><input class="input" name="headline" value="${esc(rs.headline)}" placeholder="Ex.: Designer de marcas que gosta de sistemas"></label><label class="field"><span>E-mail</span><input class="input" name="email" value="${esc(rs.email)}"></label><label class="field"><span>Site</span><input class="input" name="site" value="${esc(rs.site)}"></label><label class="field wide"><span>Resumo</span><textarea class="input" name="summary" rows="3">${esc(rs.summary)}</textarea></label><label class="field wide"><span>Habilidades (separadas por vírgulas)</span><input class="input" name="skills" value="${esc(rs.skills.join(', '))}"></label><label class="field wide"><span>Formação</span><input class="input" name="education" value="${esc(rs.education)}"></label><div class="wide"><button class="btn solid sm">Salvar</button></div></form></details>
  <section class="sec-head"><h2>O <em>portfólio</em></h2>${addBtn('folio', 'Projeto', { cls: 'sm' })}</section>
  <div class="folio-grid">${sortBy(items('folio'), f => f.day || '', -1).map(f => { const ps = photosOf(f.id); return `<article class="folio card">${ps[0] ? `<button class="folio-ph" data-action="photo-view" data-id="${esc(ps[0].id)}" data-group="folio">${img(ps[0], { ratio: false, alt: f.title })}</button>` : ''}<span class="kick">${esc(FOLIO_KINDS[f.cat] || '')}${f.day ? ` · ${esc(String(f.day).slice(0, 4))}` : ''}</span><h3><button class="link-plain" data-action="edit" data-id="${esc(f.id)}">${esc(f.title)}</button></h3>${f.body ? `<p class="small">${esc(f.body)}</p>` : ''}${ps.length > 1 ? `<small class="muted">${icon('images')} ${ps.length} imagens</small>` : ''}${f.url ? `<a class="small" href="${esc(f.url)}" target="_blank" rel="noopener">${icon('external')} Ver projeto</a>` : ''}</article>`; }).join('') || emptyNote('Seu melhor trabalho, com a história por trás dele.')}</div>`;
}
function viewCareer(r) {
  const tab = pickTab(CTABS, r.tab);
  return `${hubHead(4, 'Construa Algo', 'Carreira e <em>Negócios</em>', 'Projetos que acompanham o próprio progresso, pessoas importantes, reuniões que se transformam em ações e trabalhos dos quais você se orgulha.')}${folderTabs('career', CTABS, tab)}<div class="tab-body">${{ projects: tabProjects, crm: tabCrm, meetings: tabMeetings, portfolio: tabPortfolio }[tab](r)}</div>`;
}
export const VIEWS_WORK = { money: viewMoney, career: viewCareer };
