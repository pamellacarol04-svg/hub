import { cardFace } from './card-face.js';
import { ganttPage } from './gantt.js?v=agenda-gantt9';
// 3 · Finance: money in and out with a spending pie, subscriptions that know if they're active and
// when they charge next, a debt snowball calculator, net worth over time, and a wish list you save
// towards.  4 · Career & Business: a project board whose cards fill up as their linked tasks get
// done, a networking CRM, meeting notes whose action items become tasks, a portfolio and résumé.
import { S, esc, icon, sparkle, openModal, closeModal, modalShell, ACTIONS, FORMS, BINDS, rerender, fail, toast, today, addDays, addMonths, parseDay, MONTHS, MONTHS_LONG, fmtShort, fmtLong, fmtDay, daysBetween, plural, moneyWhole, money, round2, monthKey, fmtMonth, relDay } from '../core.js';
import { items, allItems, byId, save, patch, remove, dget, sortBy, addBtn, normalizeHexColor, NOTE_COLORS, NOTE_STAGES, RECURRENCE_CYCLES, SUB_CYCLES, SUB_STATUS, ACCOUNT_KINDS, WISH_STATUS, PROJECT_STAGES, CONTACT_KINDS, FOLIO_KINDS, EXP_CATS, INC_CATS, BEFORE, AFTER, DEFS, openEditor } from '../kinds.js';
import { photosOf, img, PICK_HOOKS, addPhotos } from '../photos.js';
import { donut, lineChart, groupBars, dragCards } from '../ui.js';
import { GROUPS } from './lightbox.js';
import { D, saveData, card, hubHead, folderTabs, pickTab, emptyNote, photoDrop, masonry, label, meter, sparkleWin, bigWin, seg, pin, binder, twoCol, amt, polaroid } from './common.js?v=knowledge-library-removed-v1';
import { taskRow } from './home.js?v=home-widget-studio-v38';
import * as C from '../hub.js';
import { familySheet } from './family-sheet.js';

import { readLayout, currentLayout, templateTypes, updateLibrary } from './project-bento.js?v=project-task-pastel-v2';
import { focusPanel, taskPanel, projectTasksView, dependenciesPanel, stagePanel, roadmapPanel, stream, gantt, moduleList, linked, projectRoute, ideaQuickActions, PROJECT_IDEA_CATEGORIES } from './project-records.js?v=hours1-project-editor-v2';
import { projectRaciView } from './project-raci.js?v=project-raci-v3';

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
  <div class="tickets money-tickets flow-tickets">${[['Entradas', amt(inc), 'c4'], ['Saídas', amt(out), 'c2'], ['Economizado', amt(saved), saved >= 0 ? 'c1' : 'bad'], ['Taxa de economia', inc ? `${Math.round(saved / inc * 100)}%` : '—', 'c3']].map(([l, v, t]) => `<div class="ticket ${t}"><span class="kick">${l}</span><b class="num">${v}</b></div>`).join('')}</div>
  ${twoCol(card(`Para onde o dinheiro <em>foi</em>`, cats.length ? donut(cats.map(([k, v], i) => ({ label: catName(k), value: v, tone: TONES[i % 6] })), { fmt: (v) => moneyWhole(v), center: moneyWhole(out), sub: 'gasto', label: 'Gastos por categoria' }) : emptyNote('Nenhum gasto registrado neste mês.'), { cls: 'pie-card', pin: true }),
    card(`Doze <em>meses</em>`, groupBars(ms.map(m => MONTHS[Number(m.slice(5)) - 1]), [{ name: 'Entradas', tone: 'c4', values: ms.map(C.incomeIn) }, { name: 'Saídas', tone: 'c2', values: ms.map(C.spentIn) }], { fmt: (x) => moneyWhole(x), label: 'Entradas e saídas por mês' })))}
  ${card(`O <em>livro-caixa</em>`, Object.keys(byDay).length ? Object.entries(byDay).map(([d, l]) => `<div class="ledger-day"><h3>${esc(fmtDay(d))}</h3><ul class="ledger">${l.map(t => `<li class="${t.status === 'in' ? 'in' : 'out'}"><span class="lg-c">${esc(catName(t.cat))}</span><button class="link-plain" data-action="edit" data-id="${esc(t.id)}">${esc(t.title || 'Sem título')}</button><b class="num">${t.status === 'in' ? '+' : '−'}${esc(money(t.amount))}</b></li>`).join('')}</ul></div>`).join('') : emptyNote('Registre uma entrada ou saída usando os botões acima, ou pressione N.'), { cls: 'lined' })}`;
}
ACTIONS['sub-st'] = async (b) => { const x = byId(b.dataset.id); if (!x) return; const order = ['active', 'paused', 'cancelled']; try { await patch(x, { status: order[(order.indexOf(x.status || 'active') + 1) % 3] }); rerender(); } catch (e) { fail(e); } };
function tabSubs() {
  const l = sortBy(items('sub'), s => (C.subActive(s) ? 0 : 1) * 1e6 + (C.nextCharge(s) ? daysBetween(today(), C.nextCharge(s)) : 9e5)); const tot = C.subsTotals();
  return `<div class="tickets money-tickets">${[['Por mês', amt(tot.monthly), 'c1'], ['Por ano', amt(tot.yearly), 'c2'], ['Ativas', String(l.filter(s => C.subActive(s)).length), 'c4']].map(([a, b, t]) => `<div class="ticket ${t}"><span class="kick">${a}</span><b class="num">${b}</b></div>`).join('')}</div>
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
  <div class="tickets money-tickets">${[['Dívidas totais', amt(C.debtNow()), 'c2'], ['Livre em', plan.stuck ? 'Nunca nesta taxa' : plural(plan.months, 'mês', 'meses'), 'c1'], ['Data da quitação', free && !plan.stuck ? `${MONTHS[parseDay(free).getMonth()]} de ${parseDay(free).getFullYear()}` : '—', 'c4'], ['Juros economizados', extra && !plan.stuck ? amt(Math.max(0, base.interest - plan.interest)) : '—', 'c3']].map(([a, b, t]) => `<div class="ticket ${t}"><span class="kick">${a}</span><b class="num">${b}</b></div>`).join('')}</div>
  ${twoCol(card(`Ordem de <em>pagamento</em>`, `<ol class="debts">${ds.map((d, i) => `<li><span class="v-n">${i + 1}</span><span class="grow"><button class="link-plain" data-action="edit" data-id="${esc(d.id)}"><b>${esc(d.title)}</b></button><small>${amt(d.bal)} com ${d.rate}% · mínimo ${amt(dget(d, 'min') || 0)}</small></span><span class="small">${plan.done[d.id] ? `Quitada em ${plural(plan.done[d.id], 'mês', 'meses')}` : ''}</span></li>`).join('')}</ol>`, { cls: 'lined', pin: true }),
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
  const forecastTotal = round2(cards.reduce((total, c) => {
    const firstYm = C.cardInvoiceMonth(day, dget(c, 'closingDay')) || monthKey();
    return total + Array.from({ length: 3 }, (_, offset) => {
      const ym = addMonths(`${firstYm}-01`, offset).slice(0, 7);
      return C.cardInvoiceLines(c, ym).reduce((invoiceTotal, t) => invoiceTotal + t.installmentAmount, 0);
    }).reduce((cardTotal, invoiceTotal) => cardTotal + invoiceTotal, 0);
  }, 0));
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
    const cardActions = `<span class="inline card-invoice-actions">${edit}${addExpense}</span>`;
    const maskedNumber = last4 ? `•••• ${last4}` : '••••';
    const progress = `<div class="cc-progress" role="progressbar" aria-label="Limite usado nesta fatura" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${barPercent}"><i style="width:${barPercent}%"></i></div>`;
    const panel = `<div class="credit-card-panel" style="--cc-color:${esc(cardColor)}"><div class="credit-card-panel-head"><h2>CARTÃO FINANCEIRO <small>(CARTÃO DE CRÉDITO)</small></h2></div>
      ${cardFace(c.title, maskedNumber)}
      <div class="cc-stats"><div><span>Fatura atual</span><b class="num">${esc(money(total))}</b></div><div class="cc-used"><span>Limite utilizado</span><b class="num">${usedPercent == null ? '—' : `${Math.round(usedPercent)}%`}</b></div></div>${progress}
      <p class="cc-hint small muted">${limit ? 'Percentual calculado sobre os gastos registrados nesta fatura.' : 'Informe o limite total para calcular o percentual utilizado.'}</p>
      <div class="card-invoice-meta small muted">${details}${details ? ' · ' : ''}Fatura de ${esc(fmtMonth(ym))} · fecha dia ${closing || '—'} · vencimento ${esc(fmtShort(C.cardInvoiceDueDate(c, ym)))} · limite ${limit ? esc(money(limit)) : '—'}</div></div>`;
    return card('', `${panel}${rows}${cardActions}`, { cls: 'lined card-invoice' });
  }).join('');
  const invoiceTotal = statements.reduce((sum, statement) => sum + statement.total, 0);
  return `${monthNav}<div class="tickets"><div class="ticket c1"><span class="kick">Cartões cadastrados</span><b class="num">${cards.length}</b></div><div class="ticket c2"><span class="kick">Total das faturas exibidas</span><b class="num">${esc(money(invoiceTotal))}</b></div><div class="ticket c3"><span class="kick">Total previsto nas próximas 3 faturas</span><b class="num">${esc(money(forecastTotal))}</b></div></div><div class="credit-card-grid">${sections}</div>`;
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
const CTABS = [['projects', 'Projetos'], ['gantt', 'Gantt & Timeline'], ['crm', 'Rede de contatos'], ['meetings', 'Notas de reuniões'], ['portfolio', 'Portfólio e currículo']];
const careerHeading = () => hubHead(4, 'Construa Algo', 'Carreira e <em>Negócios</em>', 'Projetos que acompanham o próprio progresso, pessoas importantes, reuniões que se transformam em ações e trabalhos dos quais você se orgulha.');
const STAGES = Object.keys(PROJECT_STAGES);
ACTIONS['proj-open'] = (b) => { location.hash = `#/career?tab=projects&project=${encodeURIComponent(b.dataset.id)}&projectTab=tasks`; };
ACTIONS['proj-move'] = async (b) => { const x = byId(b.dataset.id); const i = STAGES.indexOf(x ? projectStage(x) : STAGES[0]) + Number(b.dataset.v); if (!x || i < 0 || i >= STAGES.length) return; try { await patch(x, { status: STAGES[i] }); if (STAGES[i] === 'done') bigWin('Projeto concluído.'); rerender(); } catch (e) { fail(e); } };
let dragOn = false;
function projDrag() { if (dragOn) return; dragOn = true; dragCards({ sel: '.pj-card', zones: '.pj-col', onDrop: async (id, z) => { const x = byId(id); if (!x || x.status === z.dataset.zone) return; try { await patch(x, { status: z.dataset.zone }); if (z.dataset.zone === 'done') bigWin('Projeto concluído.'); rerender(); } catch (e) { fail(e); } } }); }
GROUPS.project = () => photosOf(S.ui.proj);
const PROJECT_VIEWS = [['gallery', 'Galeria'], ['tasks', 'Lista'], ['table', 'Tabela'], ['board', 'Kanban'], ['calendar', 'Calendário'], ['archived', 'Arquivados'], ['timeline', 'Timeline'], ['templates', 'Templates']];
const PROJECT_STAGE_PRESENTATION = {
  backlog: { paper: '#fff1ad', icon: 'listChecks', hint: 'Projetos aguardando início.' },
  doing: { paper: '#c8dafa', icon: 'lightning', hint: 'Projetos em andamento.' },
  review: { paper: '#ffc5df', icon: 'calendar', hint: 'Projetos aguardando revisão.' },
  done: { paper: '#c9eedb', icon: 'checkCircle', hint: 'Projetos finalizados.' },
};
const PROJECT_GRADIENT_FIELDS = [
  { k: 'd.focus', label: 'Foco atual', type: 'text' },
  { k: 'd.brainDump', label: 'Brain dump · ideias soltas', type: 'textarea' },
  { k: 'd.compactCard', label: 'Card compacto (ocultar capa e resumo)', type: 'check' },
  { k: 'd.paused', label: 'Projeto em pausa', type: 'check' },
  { k: 'd.gradientStart', label: 'Cor do gradiente', type: 'color', default: '#F9C9DF' },
];
const projectEditorFields = project => {
  const fields=DEFS.project.fields.map(f=>f.k==='d.progressMethod'?{...f,options:[...f.options,['weighted','Por tarefas ponderadas']]}:f);
  const byKey=new Map(fields.map(f=>[f.k,f]));
  return [
    ...['title','status','d.priority','d.start','day','d.plannedEnd','d.category','d.portfolio','d.budget','d.progressMethod','d.manualProgress','d.nextAction','d.phases','d.waitingFor','d.quickLinks','d.journal','body','d.favorite','d.timelineColor']
      .map(key=>byKey.get(key)).filter(Boolean),
    ...PROJECT_GRADIENT_FIELDS,
    {k:'d.symbol',label:'Ícone do projeto',type:'text',max:8},
    {k:'d.coverId',label:'Capa',type:'select',options:[['','Sem capa'],...photosOf(project?.id).map((p,i)=>[p.id,p.caption||'Imagem '+(i+1)])]},
    ...(!project?.id?[{k:'d.dashboardTemplate',label:'Modelo do dashboard',type:'select',options:[...Object.keys(templateTypes),...(D().projectDashboardTemplates||[]).map(t=>t.name)].map(v=>[v,v])}]:[]),
  ];
};
const projectStage = (project) => STAGES.includes(project.status) ? project.status : STAGES[0];

ACTIONS['project-filter'] = button => {
  S.ui.projectFilter = button.dataset.v || '';
  rerender();
};
ACTIONS['project-favorite'] = async button => {
  const project = byId(button.dataset.id);
  if (!project || project.kind !== 'project') return;
  try {
    await patch(project, { data: { ...project.data, favorite: !dget(project, 'favorite') } });
    rerender();
  } catch (e) { fail(e); }
};
ACTIONS['project-archive'] = async button => {
  const project = byId(button.dataset.id);
  if (!project || project.kind !== 'project') return;
  try {
    await patch(project, { data: { ...project.data, archived: true } });
    toast('Projeto arquivado.');
    rerender();
  } catch (e) { fail(e); }
};
ACTIONS['project-restore'] = async button => {
  const project = byId(button.dataset.id);
  if (!project || project.kind !== 'project') return;
  try {
    await patch(project, { data: { ...project.data, archived: false } });
    toast('Projeto restaurado.');
    rerender();
  } catch (e) { fail(e); }
};
ACTIONS['project-duplicate'] = async button => {
  const project = byId(button.dataset.id);
  if (!project || project.kind !== 'project') return;
  try {
    await save({
      kind: 'project',
      title: `${project.title} (cópia)`,
      status: project.status,
      day: project.day,
      body: project.body,
      cat: project.cat,
      amount: project.amount,
      data: { ...project.data, favorite: false, archived: false }
    });
    toast('Projeto duplicado.');
    rerender();
  } catch (e) { fail(e); }
};
ACTIONS['project-delete'] = async button => {
  const project = byId(button.dataset.id);
  if (!project || project.kind !== 'project' || button.disabled) return;
  if (!window.confirm(`Excluir permanentemente o projeto “${project.title}” e as tarefas, arquivos e demais registros que pertencem a ele? Esta ação não pode ser desfeita.`)) return;
  button.disabled = true;
  try {
    await remove(project.id);
    toast('Projeto excluído.');
    location.hash = '#/career?tab=projects';
  } catch (e) { button.disabled = false; fail(e); }
};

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
        const progress = C.projectProgress(project);
        const next = tasks.find(task => !C.isDone(task));
        const gradientStart = normalizeHexColor(dget(project, 'gradientStart')) || '#F9C9DF';
        return `<article class="pj-card ${open?.id === project.id ? 'sel' : ''}" data-id="${id}">
          <div class="cover aura-cover" style="--c:${gradientStart}"><img class="spark" src="./project-aura-symbol.png?v=curva" alt="" aria-hidden="true"></div>
          <div class="pj-card-title"><h4><button class="link-plain" data-action="proj-open" data-id="${id}" aria-expanded="${open?.id === project.id}">${esc(project.title)}</button></h4><span class="grip" aria-hidden="true">${icon('dotsSix')}</span></div>
          ${project.day ? `<div class="pj-meta"><time datetime="${esc(project.day)}" title="Prazo">${esc(fmtShort(project.day))}</time></div>` : ''}
          ${(tasks.length || dget(project, 'progressMethod') === 'manual') ? `<div class="pj-progress">
            ${meter(progress, 'c1', 'Progresso do projeto')}
            <p class="pj-step-summary"><b>${Math.round(progress * 100)}%</b> de progresso${tasks.length ? ` <span>· ${completed}/${tasks.length} tarefas</span>` : ''}${next && stage !== 'done' ? ` <span>· Próxima: ${esc(next.title)}</span>` : ''}</p>
            ${next && stage !== 'done' ? `<button class="btn sm ghost pj-next-action" data-action="task-done" data-id="${esc(next.id)}" aria-label="Concluir ${esc(next.title)}">${icon('check')} Concluir próxima tarefa</button>` : ''}
          </div>` : ''}
          <div class="pj-acts" role="group" aria-label="Mover projeto">${STAGES.filter(target => target !== stage).map(target => `
            <button class="pj-move" data-action="proj-move" data-id="${id}" data-v="${STAGES.indexOf(target) - index}" aria-label="Mover para ${esc(PROJECT_STAGES[target])}" title="${esc(PROJECT_STAGES[target])}">${esc(PROJECT_STAGES[target])}</button>`).join('')}</div>
          <div class="pj-card-actions">
            <button class="icon-btn sm" data-action="project-favorite" data-id="${id}" aria-label="${dget(project, 'favorite') ? 'Desfavoritar' : 'Favoritar'}">${icon('star')}</button>
            <button class="icon-btn sm" data-action="project-duplicate" data-id="${id}" aria-label="Duplicar projeto">${icon('copy')}</button>
            ${dget(project, 'archived')
              ? `<button class="icon-btn sm" data-action="project-restore" data-id="${id}" aria-label="Restaurar projeto">${icon('archive')}</button>`
              : `<button class="icon-btn sm" data-action="project-archive" data-id="${id}" aria-label="Arquivar projeto">${icon('archive')}</button>`}
          </div>
        </article>`;
      }).join('') || '<p class="small muted pj-empty">Nenhum projeto nesta etapa.</p>'}
      </div>
    </section>`;
  }).join('')}</div>`;
}
const PROJECT_TEMPLATES = [
  { id: 'launch', title: 'Lançamento', description: 'Organize preparação, divulgação e entrega.', phases: ['Planejamento', 'Preparação', 'Lançamento', 'Avaliação'] },
  { id: 'research', title: 'Pesquisa', description: 'Estruture perguntas, coleta e síntese.', phases: ['Pergunta e escopo', 'Coleta', 'Síntese', 'Recomendações'] },
  { id: 'creative', title: 'Projeto criativo', description: 'Acompanhe conceito, produção e revisão.', phases: ['Briefing', 'Conceito', 'Produção', 'Revisão', 'Entrega'] },
  { id: 'business', title: 'Negócio', description: 'Planeje validação, operação e próximos passos.', phases: ['Pesquisa', 'Validação', 'Operação', 'Crescimento'] },
  { id: 'event', title: 'Evento', description: 'Coordene local, participantes e execução.', phases: ['Planejamento', 'Preparação', 'Execução', 'Pós-evento'] },
  { id: 'blank', title: 'Em branco', description: 'Comece sem uma estrutura predefinida.', phases: [] },
];
function projectGallery(projects) {
  if (!projects.length) return emptyNote('Nenhum projeto encontrado.', '<button class="btn sm" data-action="project-template-open">Ver templates</button>');
  return `<div class="pj-gallery doc-grid">${projects.map(project => {
    const tasks = C.projectTasks(project);
    const completed = tasks.filter(C.isDone).length;
    const progress = C.projectProgress(project);
    const stage = projectStage(project);
    const color = normalizeHexColor(dget(project, 'gradientStart')) || PROJECT_STAGE_PRESENTATION[stage].paper;
    const archived = dget(project, 'archived');
    const meta = [dget(project, 'category'), tasks.length ? `${completed} de ${tasks.length} tarefas concluídas` : 'Sem tarefas'].filter(Boolean).join(' · ');
    return `<article class="doc-folder pj-gallery-card pj-project-folder ${dget(project, 'compactCard') ? 'pj-compact' : ''}" style="--paper:${color}">
      <span class="doc-tab">${archived ? 'Arquivado' : esc(PROJECT_STAGES[stage])}</span>
      <button type="button" class="doc-cover" data-action="proj-open" data-id="${esc(project.id)}" aria-label="Abrir ${esc(project.title)}">
        <span class="doc-symbol">${icon(PROJECT_STAGE_PRESENTATION[stage].icon)}</span>
      </button>
      <h3><button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}">${esc(project.title)} ${icon('edit')}</button></h3>
      <small>${esc(meta)}</small>
      <div class="pj-gallery-body">
        ${project.body ? `<p class="pj-gallery-description">${esc(project.body)}</p>` : ''}
        <div class="pj-progress"><span class="pj-progress-label">Progresso</span>${meter(progress, 'c1', `Progresso do projeto: ${completed} de ${tasks.length} tarefas concluídas`)}<b class="pj-progress-value">${Math.round(progress * 100)}%</b></div>
        <div class="pj-gallery-footer"><span class="doc-date">${project.day ? `Prazo ${esc(fmtShort(project.day))}` : 'Sem prazo definido'}</span><div class="pj-card-actions">
          <button class="icon-btn sm" data-action="project-favorite" data-id="${esc(project.id)}" aria-label="${dget(project, 'favorite') ? 'Desfavoritar' : 'Favoritar'}">${icon('star')}</button>
          ${archived ? `<button class="icon-btn sm" data-action="project-restore" data-id="${esc(project.id)}" aria-label="Restaurar projeto">${icon('archive')}</button>` : `<button class="icon-btn sm" data-action="project-archive" data-id="${esc(project.id)}" aria-label="Arquivar projeto">${icon('archive')}</button>`}
        </div></div>
      </div>
    </article>`;
  }).join('')}</div>`;
}
function projectList(projects) {
  if (!projects.length) return emptyNote('Nenhum projeto encontrado.');
  return `<div class="tbl-wrap"><table class="tbl pj-project-list"><thead><tr><th>Projeto</th><th>Status</th><th>Progresso</th><th>Prazo</th><th>Tarefas</th></tr></thead><tbody>${projects.map(project => {
    const tasks = C.projectTasks(project);
    return `<tr class="pj-project-row"><td><button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}"><b>${esc(project.title)}</b></button>${dget(project, 'category') ? `<small>${esc(dget(project, 'category'))}</small>` : ''}</td><td>${esc(PROJECT_STAGES[projectStage(project)])}</td><td>${Math.round(C.projectProgress(project) * 100)}%</td><td>${project.day ? esc(fmtShort(project.day)) : '—'}</td><td>${tasks.filter(C.isDone).length}/${tasks.length}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function projectTemplates() {
  return `<div class="pj-template-intro"><h2>Comece com uma <em>estrutura</em></h2><p>Os templates criam somente um projeto novo e fases iniciais; não alteram nem duplicam suas tarefas existentes.</p></div>
    <div class="pj-templates">${PROJECT_TEMPLATES.map(template => `<article class="pj-template-card">
      <div class="pj-template-icon">${icon(template.id === 'blank' ? 'plus' : 'listChecks')}</div><h3>${esc(template.title)}</h3><p>${esc(template.description)}</p>
      ${template.phases.length ? `<ul>${template.phases.slice(0, 3).map(phase => `<li>${esc(phase)}</li>`).join('')}</ul>` : '<span class="small muted">Sem fases predefinidas</span>'}
      <button class="btn sm" data-action="project-template" data-template="${template.id}">Usar template</button>
    </article>`).join('')}</div>`;
}
const PROJECT_TABS = [['tasks', 'Tarefas'], ['raci', 'Matriz RACI'], ['roadmap', 'Fases'], ['timeline', 'Timeline'], ['calendar','Calendário'], ['notes', 'Notas'], ['files', 'Arquivos'], ['refs','Referências'], ['finance','Finanças'], ['knowledge','Knowledge'], ['library', 'Biblioteca de blocos'], ['settings','Configurações']];
ACTIONS['project-template-open'] = () => { location.hash = '#/career?tab=projects&view=templates'; };
ACTIONS['project-template'] = button => {
    const template = PROJECT_TEMPLATES.find(item => item.id === button.dataset.template);
    if (!template) return;
    openEditor('project', {
      kind: 'project',
      status: 'backlog',
      data: { progressMethod: 'tasks', phases: [...template.phases] }
    }, { fields: projectEditorFields(), includePhotos:true });
};
ACTIONS['project-phase-toggle'] = async button => {
    const project = byId(button.dataset.id);
    const phase = button.dataset.phase;
    const phases = dget(project, 'phases') || [];
    if (!project || !phase || !phases.includes(phase)) return;
    const states = [...(dget(project, 'phaseStates') || [])];
    const index = states.indexOf(phase);
    if (index >= 0) states.splice(index, 1);
    else states.push(phase);
    try {
      await patch(project, { data: { ...project.data, phaseStates: states } });
      rerender();
    } catch (error) { fail(error); }
};
const blockLibrary = {
  'Execução': { tasks: 'Tarefas', action: 'Próximas ações', kanban: 'Mini Kanban', checklist: 'Checklist', subprojects: 'Subprojetos', waiting: 'Pendências', bugs: 'Bugs', dependencies: 'Dependências' },
  'Planejamento': { roadmap: 'Roadmap', timeline: 'Timeline', phase: 'Fase atual', countdown: 'Countdown', calendar: 'Calendário', focus: 'Foco do projeto', goals: 'Metas' },
  'Indicadores': { progress: 'Progresso circular', linear: 'Progresso linear', health: 'Project Health', time: 'Tempo investido', budget: 'Orçamento', performance: 'Desempenho', productivity: 'Produtividade', expenses:'Despesas', charts:'Gráficos personalizados' },
  'Documentação': { journal: 'Diário do projeto', changelog: 'Changelog', decisions: 'Registro de decisões', notes: 'Notas rápidas', files: 'Arquivos', links: 'Links rápidos', contacts: 'Contatos', refs:'Referências', recent:'Documentos recentes' },
  'Criatividade': { ideas: 'Brain dump', moodboard: 'Moodboard', vision: 'Vision board', palette: 'Paleta de cores', gallery: 'Galeria', sticky: 'Sticky note', free:'Texto livre', decoration:'Imagens decorativas' },
};
const specialtyBlocks={reviews:'Revisões espaçadas',errors:'Caderno de erros',flash:'Flashcards',materials:'Materiais de estudo',version:'Versão atual',vendors:'Fornecedores',typography:'Tipografia',map:'Mapa',itinerary:'Itinerário',reservations:'Reservas',habits:'Hábitos',achievements:'Conquistas',reflections:'Reflexões'};
const blockLabels = Object.assign({}, ...Object.values(blockLibrary),specialtyBlocks);
const defaultBlocks = ['progress', 'phase', 'focus', 'tasks', 'roadmap', 'waiting', 'ideas', 'timeline', 'links', 'journal'];
function projectBlockOrder(project) {
  const saved = dget(project, 'blockOrder');
  const selection = dget(project, 'visibleBlocks');
  const visible = Array.isArray(selection) ? selection.filter(key => Object.hasOwn(blockLabels, key))
    : Array.isArray(saved) ? [...defaultBlocks, 'action', 'facts'] : defaultBlocks;
  return [...new Set([...(Array.isArray(saved) ? saved.filter(key => visible.includes(key)) : []), ...visible])];
}
function projectLibrary(project) {
  const active = [...new Set(currentLayout(project,projectBlockOrder(project)).cells.map(c=>c.type))];
  return `<form class="pj-library" data-form="project-library" data-id="${esc(project.id)}">
    <header><h3>Personalize o workspace</h3><output aria-live="polite">${plural(active.length, 'bloco')}</output></header>
    <div class="pj-lib-filters"><input class="input" type="search" data-bind="pj-lib-search" placeholder="Pesquisar blocos" aria-label="Pesquisar blocos"><select data-bind="pj-lib-search" aria-label="Categoria"><option value="">Todas as categorias</option>${[...Object.keys(blockLibrary),'Especializados'].map(k=>`<option>${k}</option>`).join('')}</select></div>
    ${Object.entries({...blockLibrary,'Especializados':specialtyBlocks}).map(([category, choices]) => `<fieldset><legend>${category}</legend><div>${Object.entries(choices).map(([key, title]) => `<label><input type="checkbox" name="blocks" value="${key}" data-bind="project-block-count" ${active.includes(key) ? 'checked' : ''}>${title}<button type="button" class="pj-preview-block" data-action="pj-preview" data-id="${esc(project.id)}" data-v="${key}" aria-label="Ver prévia · ${title}">${icon('eye')}</button></label>`).join('')}</div></fieldset>`).join('')}
    <details><summary>Prévia da seleção</summary><div class="pj-lib-preview" aria-live="polite">${active.map(k=>`<span>${esc(blockLabels[k]||k)}</span>`).join('')}</div></details>
    <button class="btn solid">Criar meu dashboard personalizado</button></form>`;
}
BINDS['project-block-count'] = input => {
  const form = input.form;
  form.querySelector('.pj-lib-preview').innerHTML=[...form.querySelectorAll('[name=blocks]:checked')].map(el=>`<span>${esc(blockLabels[el.value])}</span>`).join('');
  form.querySelector('output').textContent = plural(form.querySelectorAll(':checked').length, 'bloco');
};
FORMS['project-library'] = async form => {
  const project = byId(form.dataset.id);
  if (project?.kind !== 'project') return;
  const visibleBlocks = new FormData(form).getAll('blocks').filter(key => Object.hasOwn(blockLabels, key));
  await updateLibrary(project,projectBlockOrder(project),visibleBlocks);
  location.hash = `#/career?tab=projects&project=${encodeURIComponent(project.id)}&projectTab=tasks`;
};
ACTIONS['project-block-edit'] = button => {
  const project = byId(button.dataset.id);
  const key = button.dataset.block;
  if (project?.kind !== 'project' || !Object.hasOwn(blockLabels, key)) return;
  openEditor('project', project, { fields: [{ k: 'd.block_' + key, label: blockLabels[key], type: 'textarea', rows: 5 }] });
};
ACTIONS['pj-preview']=b=>{
  if(!Object.hasOwn(blockLabels,b.dataset.v))return;
  const body=projectWorkspace(byId(b.dataset.id),'overview',b.dataset.v);
  const sampleClass=b.dataset.v==='calendar'?'pj-block-sample pj-block-sample-calendar':'pj-block-sample';
  openModal(modalShell(blockLabels[b.dataset.v],`<div class="pj-dashboard"><div class="${sampleClass}" inert>${body}</div></div>`));
};
BINDS['pj-lib-search']=el=>{
 const f=el.form,q=f.querySelector('input[type=search]').value.trim().toLowerCase(),cat=f.querySelector('select').value;
 for(const group of f.querySelectorAll('fieldset')){
   const labels=[...group.querySelectorAll('label')];
   labels.forEach(label=>label.hidden=!label.textContent.toLowerCase().includes(q));
   group.hidden=(cat&&group.querySelector('legend').textContent!==cat)||labels.every(l=>l.hidden);
 }
};
function tabOrder(p){
 const ids=PROJECT_TABS.map(t=>t[0]);
 return [...new Set([...(p.data?.tabOrder||[]).filter(k=>ids.includes(k)),...ids])];
}
function orderedTabs(p){return tabOrder(p).map(k=>PROJECT_TABS.find(t=>t[0]===k));}
ACTIONS['pj-tab-up']=async b=>{
 const p=byId(b.dataset.id),order=tabOrder(p),i=order.indexOf(b.dataset.v);
 const next=i+(b.dataset.direction==='down'?1:-1);
 if(i<0||next<0||next>=order.length)return;[order[next],order[i]]=[order[i],order[next]];await patch(p,{data:{tabOrder:order}});rerender();
};
BINDS['pj-tab-visible']=async(el,type)=>{
 if(type!=='change')return;
 const p=byId(el.dataset.id),hidden=new Set(p.data?.hiddenTabs||[]);
 if(el.checked)hidden.delete(el.value);else hidden.add(el.value);
 await patch(p,{data:{hiddenTabs:[...hidden]}});rerender();
};
const projectFileViews=new Map();
FORMS['pj-files-view']=form=>{
  const {query,filter,sort}=Object.fromEntries(new FormData(form));
  projectFileViews.set(form.dataset.id,{query:query.trim(),filter,sort});
  rerender();
};
function projectFiles(project){
  const pictures=photosOf(project.id), references=linked(project,'clip');
  const view=projectFileViews.get(project.id)||{};
  const matches=name=>String(name||'').toLocaleLowerCase('pt-BR').includes((view.query||'').toLocaleLowerCase('pt-BR'));
  const sort=(records,name)=>[...records].sort((a,b)=>view.sort==='name'
    ?String(name(a)||'').localeCompare(String(name(b)||''),'pt-BR')
    :String(b.updated_at||b.created_at||'').localeCompare(a.updated_at||a.created_at||''));
  const photoName=photo=>photo.caption||photo.path?.split('/').at(-1)||'Imagem';
  const images=view.filter==='refs'?[]:sort(pictures.filter(photo=>matches(photoName(photo))),photoName);
  const links=view.filter==='images'?[]:sort(references.filter(item=>matches(item.title)),item=>item.title);
  return `<section class="pj-workspace-card pj-pastel-panel pj-files-page">
    <header class="pj-pastel-heading"><h3>Arquivos e recursos</h3>${photoDrop({ item:project.id,label:'Adicionar imagens',multiple:true,cls:'m-add pj-reference-add' })}</header>
    <div class="pj-tone-metrics"><div data-tone="1"><strong>${pictures.length+references.length}</strong><span>Recursos</span></div><div data-tone="2"><strong>${pictures.length}</strong><span>Imagens</span></div><div data-tone="0"><strong>${references.length}</strong><span>Referências</span></div></div>
    <form class="pj-task-controls" data-form="pj-files-view" data-id="${esc(project.id)}">
      <input class="input" type="search" name="query" placeholder="Buscar recursos…" aria-label="Buscar recursos" value="${esc(view.query||'')}">
      <select class="input" name="filter" aria-label="Tipo de recurso">${[['','Todos os recursos'],['images','Imagens'],['refs','Referências']].map(([value,label])=>`<option value="${value}" ${view.filter===value?'selected':''}>${label}</option>`).join('')}</select>
      <select class="input" name="sort" aria-label="Ordenar recursos"><option value="recent">Mais recentes</option><option value="name" ${view.sort==='name'?'selected':''}>Nome</option></select>
      <button class="btn sm">Aplicar</button></form>
    ${images.length?masonry(images.map(photo=>({p:photo})),'project','','small-m'):''}
    ${links.length?`<ul class="pj-dependency-list">${links.map(ref=>`<li><span>${esc(ref.title)}${ref.cat?` <small>${esc(ref.cat)}</small>`:''}</span><button class="btn sm" data-action="edit" data-id="${esc(ref.id)}">Abrir referência</button></li>`).join('')}</ul>`:''}
    ${images.length||links.length?'':'<p>Nenhum recurso encontrado.</p>'}
    <a class="btn sm" href="${projectRoute(project,'refs')}">Gerenciar referências</a>
  </section>`;
}
function projectWorkspace(project, requestedTab, previewType) {
    const tabs = orderedTabs(project).filter(([k])=>!(project.data?.hiddenTabs||[]).includes(k)||k==='settings');
    const tab = previewType ? 'overview' : tabs.some(([k])=>k===requestedTab)?requestedTab:tabs.find(([k])=>k!=='settings')?.[0]||'settings';
    const tasks = C.projectTasks(project);
    const openTasks = tasks.filter(task => !C.isDone(task));
    const completed = tasks.filter(C.isDone).length;
    const progress = C.projectProgress(project);
    const phases = dget(project, 'phases') || [];
    const phaseStates = dget(project, 'phaseStates') || [];
    const waitingFor = dget(project, 'waitingFor') || [];
    const links = (dget(project, 'quickLinks') || []).filter(value => {
      try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
    });
    const nav=k=>projectRoute(project,k);
    const identity=normalizeHexColor(project.data?.gradientStart)||'#D8C9E8';
    const projectHeading=careerHeading();
    const workspaceNav=`<nav class="pj-workspace-nav ftabs tabs" aria-label="Navegação do projeto">${[['tasks','Tarefas'],['raci','Matriz RACI']].filter(([key])=>tabs.some(([visible])=>visible===key)).map(([key,label])=>`<a href="${nav(key)}" class="ftab" ${tab===key?'aria-current="page"':''}><span>${label}</span></a>`).join('')}</nav>`;
    let content = '';
    if (tab === 'library') {
      content = projectLibrary(project);
    } else if (tab === 'overview') {
      const cardBlock=(title,body)=>`<section class="pj-workspace-card pj-editorial-card"><h3>${esc(title)}</h3>${body}</section>`;
      const blocks={
        progress:()=>{const percent=Math.round(progress*100),overdue=openTasks.filter(t=>t.day&&t.day<today()).length;return `<section class="pj-workspace-card pj-project-progress">
          <header class="pj-project-progress-heading"><h3>Project Progress</h3><svg viewBox="0 0 42 42" aria-hidden="true"><rect x="7" y="23" width="7" height="12" rx="1"/><rect x="18" y="15" width="7" height="20" rx="1"/><rect x="29" y="7" width="7" height="28" rx="1"/></svg></header>
          <div class="pj-project-progress-caption"><span>PROGRESSO GERAL DO PROJETO</span><i aria-hidden="true"></i></div>
          <div class="pj-project-progress-content">
            <div class="pj-progress-ring pj-project-progress-ring" role="img" aria-label="Progresso do projeto: ${percent}% concluído" style="--progress:${percent}%"><span>${percent}%<small>CONCLUÍDO</small></span></div>
            <div class="pj-project-progress-divider" aria-hidden="true"></div>
            <div class="pj-project-progress-stats">
              <div class="pj-project-progress-stat is-done"><span class="pj-project-progress-stat-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="m7 16 6 6L25 9"/></svg></span><p><strong>${completed}</strong><span>${completed===1?'concluída':'concluídas'}</span></p></div>
              <div class="pj-project-progress-stat is-pending"><span class="pj-project-progress-stat-icon" aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="6" y="6" width="20" height="20" rx="3"/></svg></span><p><strong>${openTasks.length}</strong><span>${openTasks.length===1?'pendente':'pendentes'}</span></p></div>
              <div class="pj-project-progress-total"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="18" cy="22" r="13"/><circle cx="18" cy="22" r="7"/><path d="m18 22 15-15M27 7h6v6"/></svg><p><strong>${tasks.length}</strong><span>${tasks.length===1?'tarefa total':'tarefas totais'}</span></p></div>
            </div>
          </div>${overdue?`<small class="pj-project-progress-overdue">${overdue} em atraso</small>`:''}
        </section>`;},
        tasks:(l,cellId)=>taskPanel(project,{...l,bentoCard:true,cellId}),
        action:()=>cardBlock('Próximas ações',taskPanel(project,{variant:'Próximas ações'})),
        focus:()=>cardBlock('Foco do projeto',focusPanel(project)),
        phase:()=>`<section class="pj-workspace-card pj-phase-card"><header class="pj-phase-card-heading"><h3>Fase atual</h3></header>${stagePanel(project,'phase')}</section>`,
        roadmap:l=>cardBlock('Roadmap',l.variant==='Horizontal'?`<div class="pj-horizontal-roadmap">${stagePanel(project,'roadmap')}</div>`:roadmapPanel(project)),
        waiting:()=>cardBlock('Pendências e bloqueios',stream(project,'projectWait')),
        ideas:()=>{
          const ideaItems=linked(project,'projectIdea');
          const knownCategories=new Set(PROJECT_IDEA_CATEGORIES.map(category=>category.value));
          const categoriesToRender=[
            ...PROJECT_IDEA_CATEGORIES,
            ...[...new Set(ideaItems.map(idea=>idea.cat).filter(category=>category&&!knownCategories.has(category)))].map(value=>({value,label:value,tone:'note'})),
          ];
          const categories=categoriesToRender.map(category=>{
            const count=ideaItems.filter(idea=>idea.cat===category.value).length;
            return `<button type="button" class="pj-ideas-category is-${category.tone}" data-action="pj-ideas-filter" data-category="${esc(category.value)}" aria-pressed="false"><span class="pj-ideas-category-mark" aria-hidden="true"></span><span>${esc(category.label)}</span><strong>${count}</strong></button>`;
          }).join('');
          const uncategorizedCount=ideaItems.filter(idea=>!idea.cat).length;
          const uncategorized=uncategorizedCount?`<button type="button" class="pj-ideas-category is-note" data-action="pj-ideas-filter" data-category="" data-uncategorized="true" aria-pressed="false"><span class="pj-ideas-category-mark" aria-hidden="true"></span><span>Sem categoria</span><strong>${uncategorizedCount}</strong></button>`:'';
          return `<section class="pj-workspace-card pj-ideas-card is-grid-view">
            <header class="pj-ideas-titlebar"><h3>Brain Dump</h3></header>
            <div class="pj-ideas-layout">
              <aside class="pj-ideas-sidebar">
                <h4>Categorias</h4>
                <nav class="pj-ideas-categories" aria-label="Filtrar ideias">
                  <button type="button" class="pj-ideas-category is-all" data-action="pj-ideas-filter" data-category="" aria-pressed="true"><span class="pj-ideas-category-mark" aria-hidden="true"></span><span>Todas</span><strong>${ideaItems.length}</strong></button>
                  ${categories}
                  ${uncategorized}
                </nav>
                ${ideaQuickActions()}
                <div class="pj-ideas-count"><strong>${ideaItems.length}</strong><span>${ideaItems.length===1?'item capturado':'itens capturados'}</span></div>
              </aside>
              <div class="pj-ideas-main">
            <div class="pj-ideas-heading">
              <div class="pj-ideas-toolbar" role="group" aria-label="Controles do Brain Dump">
                <input type="search" class="pj-ideas-search" data-bind="pj-ideas-search" aria-label="Buscar ideias" placeholder="Buscar ideias…">
                <button type="button" class="pj-ideas-tool" data-action="pj-ideas-sidebar" aria-label="Mostrar ou ocultar categorias" aria-expanded="true" title="Categorias"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18l-7 8v5l-4 3v-8L3 5Z"/></svg></button>
                <div class="pj-ideas-switch" role="group" aria-label="Visualização de ideias">
                  <button type="button" class="pj-ideas-tool" data-action="pj-ideas-view" data-view="grid" aria-label="Visualização em galeria" aria-pressed="true" title="Galeria"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg></button>
                  <button type="button" class="pj-ideas-tool" data-action="pj-ideas-view" data-view="list" aria-label="Visualização em lista" aria-pressed="false" title="Lista"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
                </div>
                <button type="button" class="pj-ideas-capture" data-action="pj-record" data-id="${esc(project.id)}" data-kind="projectIdea">+ Nova ideia</button>
              </div>
            </div>
${stream(project,'projectIdea',{hideAdd:true})}<p class="pj-ideas-empty" data-search-empty hidden>Nenhuma ideia encontrada.</p></div>
            </div>
          </section>`;
        },
        journal:()=>cardBlock('Diário do projeto',stream(project,'projectJournal')),
        timeline:()=>cardBlock('Timeline',`<a class="pj-timeline-full-link" href="${nav('timeline')}">Abrir Timeline completa</a><div class="pj-timeline-scroll">${gantt(project)}</div>`),
        links:l=>cardBlock('Links rápidos',stream(project,'projectLink',{variant:'Cards',...l})),
        facts:()=>cardBlock('Informações',esc(project.body||'Sem descrição.')),
      };
      function extraBlock(key,look={}) {
        const title = blockLabels[key]||key;
        const value = String(dget(project, 'block_' + key) || '');
        const edit = `<button class="btn sm ghost" data-action="project-block-edit" data-block="${key}" data-id="${esc(project.id)}">Editar ${title.toLowerCase()}</button>`;
        const taskGroup = list => `<ul class="tasks">${list.map(task => taskRow(task, { day: true })).join('') || '<li>Nenhuma tarefa.</li>'}</ul>`;
        let body;
        switch (key) {
          case 'reviews': {
            const due=linked(project,'flash').filter(c=>!c.data?.due||c.data.due<=today());
            body=due.map(c=>`<details><summary>${esc(c.title)}</summary><p>${esc(c.body||'Sem resposta.')}</p>${[['again','De novo'],['hard','Difícil'],['good','Acertei']].map(([v,label])=>`<button class="btn sm" data-action="grade" data-id="${esc(c.id)}" data-v="${v}">${label}</button>`).join('')}</details>`).join('')||'<p>Nenhuma revisão pendente.</p>';
            body+=`<button class="btn sm" data-action="pj-link-record" data-kind="flash" data-id="${esc(project.id)}">Vincular flashcard</button>`;break;
          }
          case 'goals':body=moduleList(project,'goal');break;
          case 'vendors':body=moduleList(project,'contact');break;
          case 'time': body = esc(String(linked(project,'study').reduce((n,r)=>n+(Number(r.num)||0),0)))+' min de estudo'+moduleList(project,'study');break;
          case 'expenses': body=moduleList(project,'txn');break;
          case 'dependencies':body=dependenciesPanel(project);break;
          case 'subprojects':body=moduleList(project,'project');break;
          case 'contacts':body=moduleList(project,'contact');break;
          case 'flash':body=moduleList(project,'flash');break;
          case 'habits':body=moduleList(project,'habit');break;
          case 'materials':case 'refs':case 'recent':body=moduleList(project,'clip');break;
          case 'notes':body=moduleList(project,'zettel');break;
          case 'decoration':
            body=photosOf(project.id).map(photo=>img(photo)).join('')+photoDrop({item:project.id,label:'Adicionar imagem'});break;
          case 'charts':{
            const finance=look.source==='Finanças';
            const data=finance?['in','out'].map(kind=>linked(project,'txn').filter(t=>kind==='in'?t.status==='in':t.status!=='in').reduce((n,t)=>n+Number(t.amount||0),0)):[completed,openTasks.length];
            body=groupBars(finance?['Entradas','Saídas']:['Concluídas','Pendentes'],[{name:finance?'Finanças':'Tarefas',tone:'c2',values:data}]);break;
          }
          case 'linear': body = meter(progress, 'c1', title) + `<p>${Math.round(progress * 100)}%</p>`; break;
          case 'calendar': body = projectCalendar([project],true); break;
          case 'countdown': body = esc(project.day ? relDay(project.day) : 'Sem prazo definido.'); break;
          case 'health': body = esc(project.status === 'done' ? 'Concluído' : dget(project, 'paused') ? 'Em pausa' : project.day && project.day < today() ? 'Prazo vencido' : 'Dentro do prazo'); break;
          case 'budget': body = dget(project, 'budget') != null ? esc(money(dget(project, 'budget'))) : 'Sem orçamento definido.'; break;
          case 'performance': {
            const cards=linked(project,'flash');const courses=new Map();
            for(const c of cards){const deck=byId(c.parent_id),area=byId(deck?.parent_id)?.title||deck?.title||'Sem área';const a=courses.get(area)||[0,0];a[0]+=Number(c.data?.box||1)>=4?1:0;a[1]++;courses.set(area,a);}
            body=courses.size?[...courses].map(([area,[known,total]])=>`<p>${esc(area)} · ${known}/${total} cartões dominados</p>${meter(known/total,'c1','Domínio na área')}`).join(''):`${completed} de ${tasks.length} tarefas concluídas`;break;
          }
          case 'productivity': body = `${plural(completed, 'tarefa')} concluída${completed === 1 ? '' : 's'} · ${openTasks.length} pendente(s)`; break;
          case 'kanban': body = `<h4>Pendentes</h4>${taskGroup(openTasks)}<h4>Concluídas</h4>${taskGroup(tasks.filter(C.isDone))}`; break;
          case 'checklist': body = taskGroup(tasks); break;
          case 'gallery':
          case 'files':
          case 'moodboard':
          case 'vision': {
            const photos = photosOf(project.id);
            body = photos.map(photo => img(photo)).join('') + photoDrop({ item: project.id, label: 'Adicionar imagem', multiple: true });
            if (key === 'vision' || key === 'moodboard') body += `<p>${esc(value)}</p>${edit}`;
            break;
          }
          case 'palette': {
            const colors = value.match(/#[0-9a-f]{6}\b/gi) || [];
            body = colors.map(color => `<span class="pj-swatch" style="--swatch:${color}">${color}</span>`).join('') || '<p>Adicione cores no formato #RRGGBB.</p>';
            body += edit;
            break;
          }
          default: body = `<p class="pj-journal">${esc(value || 'Sem registro.')}</p>${edit}`;
        }
        return `<section class="pj-workspace-card pj-extra"><h3>${title}</h3>${body}</section>`;
      }
      const renderBlock=(key,look={},cellId)=>blocks[key]?blocks[key](look,cellId):extraBlock(key,look);
      if(previewType) content=renderBlock(previewType);
    } else if(tab==='calendar'){
      content=`<section class="pj-workspace-card pj-pastel-panel pj-calendar-page"><header class="pj-pastel-heading"><h3>Calendário do projeto</h3><button class="btn sm solid" data-action="pj-record" data-kind="block" data-id="${esc(project.id)}">+ Novo evento</button></header>${projectCalendar([project],true,true)}<details><summary>Eventos vinculados</summary>${moduleList(project,'block')}</details></section>`;
    } else if(tab==='refs'||tab==='finance'||tab==='knowledge'){
      content=moduleList(project,({refs:'clip',finance:'txn',knowledge:'zettel'})[tab]);
    } else if (tab === 'raci') {
      content = projectRaciView(project);
    } else if(tab==='settings'){
      content=`<section class="pj-workspace-card"><h3>Abas deste projeto</h3>${orderedTabs(project).map(([k,label],index)=>`<div class="pj-tab-setting"><label><input type="checkbox" data-bind="pj-tab-visible" value="${k}" data-id="${esc(project.id)}" ${tabs.some(t=>t[0]===k)?'checked':''} ${k==='settings'?'disabled':''}> ${label}</label><button class="btn sm" data-action="pj-tab-up" data-id="${esc(project.id)}" data-v="${k}" ${index?'':'disabled'} aria-label="Subir ${esc(label)}">Subir</button><button class="btn sm" data-action="pj-tab-up" data-id="${esc(project.id)}" data-v="${k}" data-direction="down" ${index<PROJECT_TABS.length-1?'':'disabled'} aria-label="Descer ${esc(label)}">Descer</button></div>`).join('')}</section>`;
    } else if (tab === 'tasks') {
      content = projectTasksView(project);
    } else if (tab === 'roadmap') {
      const completedPhases=phases.filter(phase=>phaseStates.includes(phase)).length;
      const roadmapProgress=phases.length?Math.round(completedPhases/phases.length*100):0;
      const currentPhase=phases.findIndex(phase=>!phaseStates.includes(phase));
      content = `<section class="pj-workspace-card pj-roadmap">
        <header class="pj-roadmap-header"><div><span class="pj-roadmap-eyebrow">PLANEJAMENTO</span><h3>Projeto</h3></div>${phases.length?`<div class="pj-roadmap-summary"><strong>${completedPhases}/${phases.length}</strong><span>fases concluídas</span></div>`:''}</header>
        ${phases.length?`<div class="pj-phase-overall-progress" role="progressbar" aria-label="Progresso das fases do projeto" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${roadmapProgress}"><span style="width:${roadmapProgress}%"></span></div><ol class="pj-phase-list">${phases.map((phase, index) => {
          const done=phaseStates.includes(phase);
          const current=index===currentPhase;
          return `<li class="${done?'is-done':''} ${current?'is-current':''}"><button data-action="project-phase-toggle" data-id="${esc(project.id)}" data-phase="${esc(phase)}" aria-pressed="${done}" aria-label="${done?'Reabrir':'Concluir'} fase: ${esc(phase)}">${done?icon('check'):`<span>${index+1}</span>`}</button><span>${esc(phase)}</span>${index<phases.length-1?`<i class="${done?'is-complete':''}" aria-hidden="true"></i>`:''}</li>`;
        }).join('')}</ol>`:'<p class="small muted pj-roadmap-empty">Nenhuma fase cadastrada. Edite o projeto para montar seu roadmap.</p>'}
        <div class="pj-roadmap-actions"><button class="btn sm ghost" data-action="proj-edit" data-id="${esc(project.id)}">${icon('edit')} Editar fases</button></div>
      </section>`;
    } else if (tab === 'timeline') {
      content = `<div class="pj-timeline-scroll">${gantt(project,true)}</div>`;
    } else if (tab === 'notes') {
      const meetings = sortBy(items('meeting').filter(meeting => dget(meeting, 'project') === project.id), meeting => meeting.day || '', -1);
      content = stream(project,'projectJournal')+`<div class="pj-notes-grid"><section class="pj-workspace-card"><h3>Resumo do projeto</h3>${project.body ? `<p>${esc(project.body)}</p>` : '<p class="small muted">Nenhum resumo. Edite o projeto para adicionar contexto.</p>'}<button class="btn sm ghost" data-action="proj-edit" data-id="${esc(project.id)}">${icon('edit')} Editar resumo</button></section>
        <section class="pj-workspace-card"><h3>Diário do projeto</h3>${dget(project, 'journal') ? `<p class="pj-journal">${esc(dget(project, 'journal'))}</p>` : '<p class="small muted">Nenhuma entrada registrada.</p>'}<button class="btn sm ghost" data-action="proj-edit" data-id="${esc(project.id)}">${icon('edit')} Atualizar diário</button></section>
        <section class="pj-workspace-card"><h3>Notas de reuniões</h3>${meetings.length ? meetings.map(meeting => `<article class="pj-meeting-note"><h4>${esc(meeting.title)} <small>${esc(fmtShort(meeting.day))}</small></h4><p>${esc(meeting.body || 'Sem anotações.')}</p><button class="btn sm ghost" data-action="edit" data-id="${esc(meeting.id)}">${icon('edit')} Abrir nota</button></article>`).join('') : '<p class="small muted">Nenhuma reunião vinculada a este projeto.</p>'}${addBtn('meeting', 'Nova nota de reunião', { cls: 'sm', preset: { day: today(), data: { project: project.id } } })}</section></div>`;
    } else {
      S.ui.proj=project.id;
      content=projectFiles(project);
    }
    return `<div class="pj-dashboard" style="--identity:${identity}">${projectHeading}${folderTabs('career', CTABS, 'projects')}<div class="tab-body"><div class="tab-page-stamp">${sparkle('tab-spark')}<span class="nb-stamp">Gestão</span></div><div class="sec-head"><h2 class="pj-heading pj-workspace-title tab-page-title" style="margin-top: 1rem;">Projetos</h2></div><button class="btn sm ghost danger" style="float: right; margin-top: -0.5rem;" data-action="project-delete" data-id="${esc(project.id)}" aria-label="Excluir projeto">${icon('trash')} Excluir</button><div style="clear: both;"></div></div>${workspaceNav}<section class="pj-workspace-content">${content}</section></div>`;
}
ACTIONS['proj-add'] = () => openEditor('project', { kind: 'project', status: 'backlog' }, { fields: projectEditorFields(), includePhotos:true });
ACTIONS['proj-edit'] = button => {
  const project = byId(button.dataset.id);
  if (project?.kind === 'project') openEditor('project', project, { fields: projectEditorFields(project), includePhotos:true });
};

function projectTimeline(projects) {
  if (!projects.length) return emptyNote('Nenhum projeto cadastrado.');
  const current = today();
  const rows = sortBy(projects.map(project => {
    const created = dget(project, 'start') || project.created_at?.slice(0, 10) || project.day || current;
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
  const dayLabels = Array.from({ length: 15 }, (_, index) => ({
    day: index + 1,
    left: index / 14 * 100
  }));
  const grid = months.map(month => `<i class="pj-month-line" style="left:${position(month)}%"></i>`).join('');
  const todayLine = `<i class="pj-today-line" style="left:${position(current)}%"></i>`;
  return `<div class="pj-timeline-scroll" tabindex="0" role="region" aria-label="Linha do tempo dos projetos">
    <table class="pj-timeline">
      <thead><tr><th scope="col">Projeto</th><th scope="col" class="pj-months"><span class="sr-only">Escala diária</span>${dayLabels.map(({ day, left }) => `<span style="left:${left}%">D${day}</span>`).join('')}</th></tr></thead>
      <tbody>${rows.map(({ project, start, end, deadline }) => {
        const stage = projectStage(project);
        const color = normalizeHexColor(dget(project, 'timelineColor'));
        const progress = Math.round(C.projectProgress(project) * 100);
        return `<tr><th scope="row"><button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}">${esc(project.title)}</button><small>${esc(fmtShort(start))} · ${deadline ? esc(fmtShort(deadline)) : 'Sem prazo'}</small><small>${esc(PROJECT_STAGES[stage])} · ${progress}% concluído</small></th>
          <td class="pj-track">${grid}${todayLine}<span class="pj-span col-${stage}${deadline ? '' : ' no-deadline'}" style="left:${position(start)}%;width:${position(addDays(end, 1)) - position(start)}%${color ? `;--pj-tone:${color}` : ''}">
            <span class="sr-only">${esc(PROJECT_STAGES[stage])}, ${progress}% concluído</span><i aria-hidden="true" style="width:${progress}%"></i>
          </span></td></tr>`;
      }).join('')}</tbody>
    </table></div>
    <div class="pj-timeline-key"><span class="pj-key-today"><i></i>Hoje</span><span class="pj-key-progress"><i></i>Trecho listrado: concluído</span></div>`;
}

function projectTaskList(projects) {
  const groups = projects.map(project => ({ project, tasks: C.projectTasks(project).filter(task => !C.isDone(task)) }));
  if (!groups.length) return emptyNote('Nenhum projeto encontrado.');
  return `<div class="pj-task-list">${groups.map(({ project, tasks }) => `<section class="pj-task-group">${card(
    `<button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}">${esc(project.title)}</button>`,
    `<ul class="tasks">${tasks.map(task => taskRow(task, { day: true })).join('') || '<li class="small muted">Nenhuma tarefa pendente.</li>'}</ul>`
  )}</section>`).join('')}</div>`;
}

ACTIONS['project-month'] = button => {
  const first = S.ui.projectMonth || monthKey(today()) + '-01';
  S.ui.projectMonth = addMonths(first, Number(button.dataset.v));
  rerender();
};
function projectCalendar(projects, internal=false, detailed=false) {
  const first = S.ui.projectMonth || monthKey(today()) + '-01';
  const entries = new Map();
  function add(day, title, action, id) {
    if (!day || monthKey(day) !== monthKey(first)) return;
    if (!entries.has(day)) entries.set(day, []);
    entries.get(day).push({title,action,id,color:action==='edit'?'var(--t5)':'var(--t4)'});
  }
  for (const project of projects) {
    if(internal){for(const kind of ['event','block'])for(const r of linked(project,kind))add(r.day,r.title,'edit',r.id);for(const title of project.data?.phases||[])add(project.data?.stageDetails?.phases?.[title]?.end,title,'proj-open',project.id);}
    add(dget(project, 'start'), 'Início · ' + project.title, 'proj-open', project.id);
    add(project.day, 'Prazo · ' + project.title, 'proj-open', project.id);
    for (const task of C.projectTasks(project)) add(task.day, task.title, 'edit', task.id);
  }
  const cells = Array(parseDay(first).getDay()).fill('<div class="pj-month-outside" aria-hidden="true"></div>');
  for (let day = first; monthKey(day) === monthKey(first); day = addDays(day, 1)) {
    const dayEntries=entries.get(day)||[];
    cells.push(`<div><time datetime="${day}"${day===today()?' aria-current="date"':''}>${Number(day.slice(-2))}</time>${dayEntries.slice(0,3).map(({title,action,id,color})=>`<button class="pj-month-event" style="--mc-color:${color}" data-action="${action}" data-id="${esc(id)}">${esc(title)}</button>`).join('')}${dayEntries.length>3?`<small class="pj-month-more">+${dayEntries.length-3}</small>`:''}</div>`);
  }
  while(cells.length%7)cells.push('<div class="pj-month-outside" aria-hidden="true"></div>');
  const monthlyTasks=detailed?projects.flatMap(C.projectTasks).filter(task=>task.day&&monthKey(task.day)===monthKey(first)):[];
  const completed=monthlyTasks.filter(C.isDone).length;
  const upcoming=[...entries].filter(([day])=>day>=today()).sort(([a],[b])=>a.localeCompare(b))
    .flatMap(([day,records])=>records.map(record=>({...record,day}))).slice(0,6);
  const summary=detailed?`<div class="pj-calendar-summary"><section><h4>Próximos eventos do mês</h4>
    ${upcoming.length?`<ul>${upcoming.map(({day,id,title,action})=>`<li><time>${esc(fmtShort(day))}</time> <button class="link-plain" data-action="${action}" data-id="${esc(id)}">${esc(title)}</button></li>`).join('')}</ul>`:'<p>Nenhum evento futuro no mês selecionado.</p>'}</section>
    <section><h4>Visão do mês</h4><div class="pj-tone-metrics"><div data-tone="1"><strong>${monthlyTasks.length}</strong><span>Tarefas</span></div><div data-tone="0"><strong>${completed}</strong><span>Concluídas</span></div><div data-tone="2"><strong>${monthlyTasks.length-completed}</strong><span>Pendentes</span></div></div></section></div>`:'';
  return `<section><header class="pj-month-nav"><button class="btn sm" data-action="project-month" data-v="-1" aria-label="Mês anterior">←</button><h3>${esc(fmtMonth(first))}</h3><button class="btn sm" data-action="project-month" data-v="1" aria-label="Próximo mês">→</button></header><div class="pj-month-scroll" role="region" aria-label="Grade mensal"><div class="pj-month-grid">${['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(label => `<b>${label}</b>`).join('')}${cells.join('')}</div></div>${summary}</section>`;
}
function tabProjects(r) {
  const projectId = r.params.get('project');
  if (projectId) {
    const project = byId(projectId);
    if (project?.kind === 'project') return projectWorkspace(project, r.params.get('projectTab'));
    return `<a class="btn sm ghost" href="#/career?tab=projects">${icon('back')} Projetos</a>${emptyNote('Este projeto não foi encontrado ou não está mais disponível.')}`;
  }
  projDrag();
  const allProjects = S.items.filter(project => project.kind === 'project');
  const todayDate = today();
  const metrics = [
    ['', 'Todos', allProjects.filter(project => !dget(project, 'archived')).length],
    ['active', 'Ativos', allProjects.filter(project => !dget(project, 'archived') && project.status === 'doing').length],
    ['done', 'Concluídos', allProjects.filter(project => !dget(project, 'archived') && project.status === 'done').length],
    ['paused', 'Em pausa', allProjects.filter(project => dget(project, 'paused') && !dget(project, 'archived')).length],
    ['overdue', 'Atrasados', allProjects.filter(project => !dget(project, 'archived') && project.status !== 'done' && project.day && project.day < todayDate).length]
  ];
  const allowedFilters = new Set(metrics.map(([key]) => key));
  const filter = allowedFilters.has(S.ui.projectFilter || '') ? S.ui.projectFilter || '' : '';
  S.ui.projectFilter = filter;
  const view = pickTab(PROJECT_VIEWS, r.params.get('view'));
  let projects = allProjects.filter(project => {
    if (view === 'archived') return Boolean(dget(project, 'archived'));
    if (dget(project, 'archived')) return false;
    if (filter === 'active') return project.status === 'doing';
    if (filter === 'done') return project.status === 'done';
    if (filter === 'paused') return dget(project, 'paused');
    if (filter === 'overdue') return project.status !== 'done' && project.day && project.day < todayDate;
    return true;
  });
  projects = sortBy(projects, project => project.day || '9999');
  const views = { gallery: projectGallery, board: projectBoard, timeline: projectTimeline, tasks: projectTaskList, table: projectList, calendar: projectCalendar, archived: projectGallery, templates: projectTemplates };
  const metricsHtml = `<div class="pj-metrics" aria-label="Indicadores de projetos">${metrics.map(([key, label, count]) => `<button class="pj-metric ${filter === key ? 'sel' : ''}" data-action="project-filter" data-v="${key}" aria-pressed="${filter === key}"><b>${count}</b><span>${esc(label)}</span></button>`).join('')}</div>`;
  const content = view === 'templates' ? projectTemplates() : views[view](projects);
  return `<h2 class="pj-heading">Projetos</h2><div class="pj-toolbar"><div class="pj-toolbar-actions"><button class="btn sm solid" data-action="proj-add">${icon('plus')} Novo projeto</button></div>${['templates', 'archived'].includes(view) ? '' : metricsHtml}</div><div class="pj-results" data-view="${view}">${content}</div>`;
}
ACTIONS['crm-f'] = (b) => { S.ui.crmF = b.dataset.v || null; rerender(); };
function tabCrm() {
  const f = S.ui.crmF; const l = sortBy(items('contact').filter(c => !f || c.cat === f), c => dget(c, 'next') || '9999');
  return `<div class="okr-bar"><div class="chips"><button class="chip" data-action="crm-f" data-v="" aria-pressed="${!f}">Todos</button>${Object.entries(CONTACT_KINDS).map(([k, l2]) => `<button class="chip" data-action="crm-f" data-v="${k}" aria-pressed="${f === k}">${esc(l2)}</button>`).join('')}</div>${addBtn('contact', 'Contato', { cls: 'sm right' })}</div>
  <div class="contact-grid">${l.map(c => {
    const color = normalizeHexColor(dget(c, 'coverColor'));
    const kind = CONTACT_KINDS[c.cat] || 'Outro';
    const initials = String(c.title || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
    const role = [dget(c, 'role'), dget(c, 'company')].filter(Boolean).join(', ');
    return `<article class="contact" data-kind="${esc(c.cat || 'other')}"${color ? ` style="--tone:${color}"` : ''}>
      <div class="contact-cover">
        <span class="contact-stars" aria-hidden="true">✦</span>
      </div>
      <div class="c-b">
      <div class="contact-tags"><span class="contact-tag">${esc(kind)}</span><span class="c-av" aria-hidden="true">${esc(initials)}</span></div>
      <h3><button class="link-plain" data-action="edit" data-id="${esc(c.id)}">${esc(c.title)}</button></h3>${role ? `<small class="c-role">${esc(role)}</small>` : ''}
      ${c.body ? `<p class="small muted">${esc(c.body)}</p>` : ''}
      <div class="inline contact-actions">
        <a class="btn sm" href="#/career?tab=crm&contact=${encodeURIComponent(c.id)}">${icon('folder')} Abrir ficha</a>
        <button type="button" class="btn sm contact-edit" data-action="edit" data-id="${esc(c.id)}" aria-label="Editar contato ${esc(c.title)}" title="Editar contato">${icon('edit')}</button></div></div></article>`;
  }).join('') || emptyNote('Sua rede de contatos também é parte do seu patrimônio.')}</div>`;
}
ACTIONS['act-task'] = async (b) => { const m = byId(b.dataset.id); if (!m) return; const a = (dget(m, 'actions') || [])[Number(b.dataset.i)]; if (!a) return; try { await save({ kind: 'task', title: a, day: today(), cat: 'med', status: 'todo', parent_id: dget(m, 'project') || null, data: { from: m.id } }); await patch(m, { data: { sent: [...(dget(m, 'sent') || []), Number(b.dataset.i)] } }); toast(dget(m, 'project') ? 'Agora é uma tarefa do projeto.' : 'Agora é uma tarefa para hoje.'); rerender(); } catch (e) { fail(e); } };
function meetingNotes(m) {
  return String(m.body || '').split(/\r?\n/).map((line, index) => {
    const check = line.match(/^- \[([ xX])\] (.*)$/);
    const quote = !check && line.match(/^>\s?(.*)$/);
    const content = check ? check[2] : quote ? quote[1] : line;
    const formatted = esc(content).replace(
      /\[\[([^\]]{1,120})\]\]|\*\*(.+?)\*\*|==(.+?)==|(^|\s)#([\p{L}\p{N}_-]+)/gu,
      (_, title, bold, highlight, space, tag) => title
        ? `<button type="button" class="nb-link" data-action="z-open" data-v="${title}">${title}</button>`
        : bold ? `<strong>${bold}</strong>`
          : highlight ? `<mark>${highlight}</mark>`
            : `${space}<button type="button" class="meet-note-tag" data-action="tag" data-v="${tag}">#${tag}</button>`,
    );
    if (!check && !quote) return `<span class="meet-note-line">${formatted || '<br>'}</span>`;
    if (quote) return `<blockquote class="meet-note-quote">${formatted || '<br>'}</blockquote>`;
    const label = check[2] || 'Marcar item';
    return `<label class="meet-note-check"><input type="checkbox" aria-label="${esc(label)}" data-action="meeting-note-check" data-id="${esc(m.id)}" data-line="${index}" ${check[1] !== ' ' ? 'checked' : ''}><span>${formatted}</span></label>`;
  }).join('<br>');
}
function meetingNoteFoot(meeting, project) {
  const stages = Object.keys(NOTE_STAGES);
  const stage = Object.hasOwn(NOTE_STAGES, dget(meeting, 'stage')) ? dget(meeting, 'stage') : stages[0];
  const stageIndex = stages.indexOf(stage);
  const links = new Set(C.linksIn(meeting.body)).size;
  const layer = `<span class="pj-task-note-layers" role="img" title="${esc(NOTE_STAGES[stage])}" aria-label="Camada ${stageIndex + 1}: ${esc(NOTE_STAGES[stage])}">${stages.map((_, index) => `<i class="${index <= stageIndex ? 'on' : ''}"></i>`).join('')}</span>`;
  const projectLink = project ? `<button type="button" class="hilite hl-blue pj-task-note-project" data-action="proj-open" data-id="${esc(project.id)}">${esc(project.title)}</button>` : '';
  return `<span class="pj-task-note-foot">${layer}<span class="pj-task-note-links" title="${links} ${links === 1 ? 'nota vinculada' : 'notas vinculadas'}" aria-label="${links} ${links === 1 ? 'nota vinculada' : 'notas vinculadas'}">${icon('link')} ${links}</span>${projectLink}</span>`;
}
function meetingNoteReader(meeting) {
  const project = byId(dget(meeting, 'project'));
  const stage = Object.hasOwn(NOTE_STAGES, dget(meeting, 'stage')) ? dget(meeting, 'stage') : Object.keys(NOTE_STAGES)[0];
  const actions = dget(meeting, 'actions') || [];
  const sent = new Set(dget(meeting, 'sent') || []);
  const links = [...new Set(C.linksIn(meeting.body))];
  const color = normalizeHexColor(dget(meeting, 'noteColor')) || NOTE_COLORS[0][0];
  const meetingTime = [fmtLong(meeting.day), dget(meeting, 'time')].filter(Boolean).join(' · ');
  return `<section class="note-board nb-page" aria-labelledby="nb-title" data-id="${esc(meeting.id)}">
      <article class="nb-reader nb-note meeting-note-reader" style="--nb-note-color:${esc(color)}">
        <div class="nb-labels"><span>☕ Reunião</span>${project ? `<span>Projeto · ${esc(project.title)}</span>` : ''}${dget(meeting, 'who') ? `<span>${icon('users')} ${esc(dget(meeting, 'who'))}</span>` : ''}${meetingTime ? `<time datetime="${esc(meeting.day || '')}">${esc(meetingTime)}</time>` : ''}</div>
        <h1 id="nb-title">${esc(meeting.title)}</h1>
        <ol class="nb-progress">${Object.entries(NOTE_STAGES).map(([key, label]) => `<li class="${key === stage ? 'done' : ''}" ${key === stage ? 'aria-current="step"' : ''}><b>${Object.keys(NOTE_STAGES).indexOf(key) + 1}</b> ${esc(label)}</li>`).join('')}</ol>
        <div class="nb-body"><div class="meet-notes">${meeting.body ? meetingNotes(meeting) : '<span class="meet-note-line">Nenhuma nota registrada.</span>'}</div></div>
        ${actions.length ? `<section class="nb-summary"><h3>Itens de ação</h3><ul class="acts">${actions.map((action, index) => `<li>${esc(action)}${sent.has(index) ? `<span class="small good">${icon('check')} tarefa criada</span>` : `<button class="btn sm ghost" data-action="act-task" data-id="${esc(meeting.id)}" data-i="${index}">${icon('fwd')} Transformar em tarefa</button>`}</li>`).join('')}</ul></section>` : ''}
        <div class="nb-connections"><section><h3>Links para · ${links.length}</h3>${links.map(link => `<button type="button" class="nb-link" data-action="z-open" data-v="${esc(link)}">${esc(link)}</button>`).join('') || 'Nenhum link'}</section></div>
      </article>
    </section>`;
}
function openMeetingNote(meeting) {
  const archived = Boolean(dget(meeting, 'archived'));
  const pinned = Boolean(dget(meeting, 'pinned'));
  const attrs = `data-id="${esc(meeting.id)}"`;
  const footer = `<div class="left">
      <button type="button" class="btn ghost" data-action="meeting-note-archive" ${attrs}>${icon('archive')} ${archived ? 'Restaurar' : 'Arquivar'}</button>
      <button type="button" class="btn ghost" data-action="meeting-note-pin" ${attrs}>${icon('pin')} ${pinned ? 'Desafixar' : 'Fixar'}</button>
    </div>
    <div class="right"><button type="button" class="btn solid" data-action="edit" ${attrs}>${icon('edit')} Editar</button></div>`;
  openModal(modalShell(meeting.title, meetingNoteReader(meeting), footer), { size: 'pj-note-editor' });
}
ACTIONS['meeting-note-open'] = button => {
  const meeting = byId(button.dataset.id);
  if (!meeting || meeting.kind !== 'meeting') return;
  openMeetingNote(meeting);
};
async function updateMeetingFlag(button, key) {
  const meeting = byId(button.dataset.id);
  if (!meeting || meeting.kind !== 'meeting') return;
  const value = !Boolean(dget(meeting, key));
  try {
    await patch(meeting, { data: { [key]: value } });
    if (key === 'archived' && !value) S.ui.meetingArchive = false;
    rerender();
    openMeetingNote(byId(meeting.id));
  } catch (error) {
    fail(error);
  }
}
ACTIONS['meeting-note-archive'] = button => updateMeetingFlag(button, 'archived');
ACTIONS['meeting-note-pin'] = button => updateMeetingFlag(button, 'pinned');
ACTIONS['meeting-archive-view'] = () => {
  S.ui.meetingArchive = !S.ui.meetingArchive;
  rerender();
};
ACTIONS['meeting-note-check'] = async button => {
  const meeting = byId(button.dataset.id);
  const index = Number(button.dataset.line);
  if (!meeting || meeting.kind !== 'meeting' || !Number.isInteger(index)) return;
  const lines = String(meeting.body || '').split(/\r?\n/);
  if (!/^- \[[ xX]\] /.test(lines[index] || '')) return;
  lines[index] = lines[index].replace(/^- \[[ xX]\]/, button.checked ? '- [x]' : '- [ ]');
  try {
    await patch(meeting, { body: lines.join('\n') });
    rerender();
  } catch (error) {
    button.checked = !button.checked;
    fail(error);
  }
};
function tabMeetings() {
  const archiveView = Boolean(S.ui.meetingArchive);
  const archivedCount = allItems('meeting').filter(meeting => dget(meeting, 'archived')).length;
  const meetings = archiveView ? allItems('meeting').filter(meeting => dget(meeting, 'archived')) : items('meeting');
  const l = sortBy(meetings, meeting => `${dget(meeting, 'pinned') ? '1' : '0'}${meeting.day || ''}${dget(meeting, 'time') || ''}`, -1);
  return `<div class="okr-bar">${addBtn('meeting', 'Notas da reunião', { cls: 'sm', preset: { day: today() } })}${archivedCount || archiveView ? `<button type="button" class="btn sm ghost" data-action="meeting-archive-view" aria-pressed="${archiveView}">${icon('archive')} ${archiveView ? 'Voltar às reuniões' : `Arquivadas · ${archivedCount}`}</button>` : ''}</div>
  <div class="meeting-grid-container"><div class="meet-list nb-grid">${l.map(m => { const p = dget(m, 'project') && byId(dget(m, 'project')); const sent = new Set(dget(m, 'sent') || []); const color = normalizeHexColor(dget(m, 'noteColor')) || NOTE_COLORS[0][0]; return `<article class="meet card lined" data-action="meeting-note-open" data-id="${esc(m.id)}" style="--pj-note-color:${esc(color)}">${pin()}<header><span class="kick">${esc(fmtLong(m.day))}${dget(m, 'time') ? ` · ${esc(dget(m, 'time'))}` : ''}</span><h3><button type="button" class="link-plain" data-action="meeting-note-open" data-id="${esc(m.id)}">${esc(m.title)}</button></h3>${dget(m, 'who') ? `<small class="muted">${icon('users')} ${esc(dget(m, 'who'))}</small>` : ''}</header>
    ${m.body ? `<div class="meet-notes">${meetingNotes(m)}</div>` : ''}${(dget(m, 'actions') || []).length ? `<h4>Itens de ação</h4><ul class="acts">${dget(m, 'actions').map((a, i) => `<li>${esc(a)}${sent.has(i) ? `<span class="small good">${icon('check')} tarefa criada</span>` : `<button class="btn sm ghost" data-action="act-task" data-id="${esc(m.id)}" data-i="${i}">${icon('fwd')} Transformar em tarefa</button>`}</li>`).join('')}</ul>` : ''}${meetingNoteFoot(m, p)}</article>`; }).join('') || emptyNote(archiveView ? 'Nenhuma nota arquivada.' : 'Notas de todas as reuniões, com itens de ação que se transformam em tarefas.')}</div></div>`;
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
  const tab = pickTab(CTABS, r.tab === 'network' ? 'crm' : r.tab);
  if (tab === 'crm' && r.params?.has('contact')) return familySheet(r.params.get('contact'));
  if(tab==='projects'&&r.params?.get('project'))return tabProjects(r);
  return `${careerHeading()}${folderTabs('career', CTABS, tab)}<div class="tab-body">${{ projects: tabProjects, gantt: ganttPage, crm: tabCrm, meetings: tabMeetings, portfolio: tabPortfolio }[tab](r)}</div>`;
}
export const VIEWS_WORK = { money: viewMoney, career: viewCareer };
