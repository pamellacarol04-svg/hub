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
import { taskRow } from './home.js?v=home-widget-direct-drag-v25';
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
    const maskedNumber = last4 ? `•••• ${esc(last4)}` : '••••';
    const progress = `<div class="cc-progress" role="progressbar" aria-label="Limite usado nesta fatura" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${barPercent}"><i style="width:${barPercent}%"></i></div>`;
    const panel = `<div class="credit-card-panel" style="--cc-color:${esc(cardColor)}"><div class="credit-card-panel-head"><h2>CARTÃO FINANCEIRO <small>(CARTÃO DE CRÉDITO)</small></h2></div>
      <div class="cc-stack" aria-label="${esc(c.title || 'Cartão')}">
        <div class="cc-face cc-front"><div class="cc-top"><b>${esc(c.title || '')}</b><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 11a13 13 0 0 1 0 18M16 7a19 19 0 0 1 0 26M24 3a25 25 0 0 1 0 34" /></svg></div><i class="cc-chip" aria-hidden="true"></i><b class="cc-number">${maskedNumber}</b></div>
      </div>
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
const CTABS = [['projects', 'Projetos'], ['crm', 'Rede de contatos'], ['meetings', 'Notas de reuniões'], ['portfolio', 'Portfólio e currículo'], ['network', 'Network']];
const STAGES = Object.keys(PROJECT_STAGES);
ACTIONS['proj-open'] = (b) => { location.hash = `#/career?tab=projects&project=${encodeURIComponent(b.dataset.id)}&projectTab=overview`; };
ACTIONS['proj-move'] = async (b) => { const x = byId(b.dataset.id); const i = STAGES.indexOf(x ? projectStage(x) : STAGES[0]) + Number(b.dataset.v); if (!x || i < 0 || i >= STAGES.length) return; try { await patch(x, { status: STAGES[i] }); if (STAGES[i] === 'done') bigWin('Projeto concluído.'); rerender(); } catch (e) { fail(e); } };
let dragOn = false;
function projDrag() { if (dragOn) return; dragOn = true; dragCards({ sel: '.pj-card', zones: '.pj-col', onDrop: async (id, z) => { const x = byId(id); if (!x || x.status === z.dataset.zone) return; try { await patch(x, { status: z.dataset.zone }); if (z.dataset.zone === 'done') bigWin('Projeto concluído.'); rerender(); } catch (e) { fail(e); } } }); }
GROUPS.project = () => photosOf(S.ui.proj);
const PROJECT_VIEWS = [['gallery', 'Galeria'], ['tasks', 'Lista'], ['board', 'Kanban'], ['timeline', 'Timeline'], ['templates', 'Templates']];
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

ACTIONS['project-filter'] = button => {
  S.ui.projectFilter = button.dataset.v || '';
  rerender();
};
BINDS['project-search'] = (input, type) => {
  if (type !== 'input') return;
  S.ui.projectSearch = input.value;
  const query = input.value.trim().toLowerCase();
  document.querySelectorAll('.pj-card, .pj-gallery-card, .pj-project-row, .pj-timeline tbody tr, .pj-task-group').forEach(element => {
    element.hidden = Boolean(query && !element.textContent.toLowerCase().includes(query));
  });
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
        const progress = projectProgress(project);
        const next = tasks.find(task => !C.isDone(task));
        const gradientStart = normalizeHexColor(dget(project, 'gradientStart')) || '#F9C9DF';
        return `<article class="pj-card ${open?.id === project.id ? 'sel' : ''}" data-id="${id}" data-project-search>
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
  return `<div class="pj-gallery">${projects.map(project => {
    const tasks = C.projectTasks(project);
    const progress = projectProgress(project);
    const color = normalizeHexColor(dget(project, 'gradientStart')) || '#F9C9DF';
    const archived = dget(project, 'archived');
    return `<article class="pj-gallery-card" data-project-search>
      <div class="pj-gallery-cover" style="--c:${color}"><span>${icon('briefcase')}</span></div>
      <div class="pj-gallery-body"><div class="pj-gallery-meta"><span class="pj-stage-tag">${esc(PROJECT_STAGES[projectStage(project)])}</span>${dget(project, 'category') ? `<span>${esc(dget(project, 'category'))}</span>` : ''}</div>
        <h3><button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}">${esc(project.title)}</button></h3>
        <p class="pj-gallery-description">${esc(project.body || 'Adicione um resumo para manter o objetivo do projeto à vista.')}</p>
        <div class="pj-progress">${meter(progress, 'c1', 'Progresso do projeto')}<p class="pj-step-summary"><b>${Math.round(progress * 100)}%</b> de progresso <span>· ${tasks.filter(C.isDone).length}/${tasks.length} tarefas</span></p></div>
        <div class="pj-gallery-footer"><span>${project.day ? `Prazo ${esc(fmtShort(project.day))}` : 'Sem prazo definido'}</span><div class="pj-card-actions">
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
    return `<tr class="pj-project-row" data-project-search><td><button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}"><b>${esc(project.title)}</b></button>${dget(project, 'category') ? `<small>${esc(dget(project, 'category'))}</small>` : ''}</td><td>${esc(PROJECT_STAGES[projectStage(project)])}</td><td>${Math.round(projectProgress(project) * 100)}%</td><td>${project.day ? esc(fmtShort(project.day)) : '—'}</td><td>${tasks.filter(C.isDone).length}/${tasks.length}</td></tr>`;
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
const PROJECT_TABS = [['overview', 'Visão geral'], ['tasks', 'Tarefas'], ['roadmap', 'Roadmap'], ['timeline', 'Timeline'], ['notes', 'Notas'], ['files', 'Arquivos']];
const projectProgress = project => {
    const method = dget(project, 'progressMethod');
    if (method === 'manual') return Math.max(0, Math.min(100, Number(dget(project, 'manualProgress')) || 0)) / 100;
    if (method === 'phases' || method === 'milestones') {
      const list = dget(project, method) || [];
      const completed = dget(project, `${method === 'phases' ? 'phase' : 'milestone'}States`) || [];
      return list.length ? list.filter(value => completed.includes(value)).length / list.length : 0;
    }
    return C.projectPct(project);
};
ACTIONS['project-template-open'] = () => { location.hash = '#/career?tab=projects&view=templates'; };
ACTIONS['project-template'] = button => {
    const template = PROJECT_TEMPLATES.find(item => item.id === button.dataset.template);
    if (!template) return;
    openEditor('project', {
      kind: 'project',
      status: 'backlog',
      data: { progressMethod: 'tasks', phases: [...template.phases] }
    }, { fields: projectEditorFields() });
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
ACTIONS['project-milestone-toggle'] = async button => {
    const project = byId(button.dataset.id);
    const milestone = button.dataset.milestone;
    const milestones = dget(project, 'milestones') || [];
    if (!project || !milestone || !milestones.includes(milestone)) return;
    const states = [...(dget(project, 'milestoneStates') || [])];
    const index = states.indexOf(milestone);
    if (index >= 0) states.splice(index, 1);
    else states.push(milestone);
    try {
      await patch(project, { data: { ...project.data, milestoneStates: states } });
      rerender();
    } catch (error) { fail(error); }
};
function projectWorkspace(project, requestedTab) {
    const tab = pickTab(PROJECT_TABS, requestedTab);
    const tasks = C.projectTasks(project);
    const openTasks = tasks.filter(task => !C.isDone(task));
    const completed = tasks.filter(C.isDone).length;
    const progress = projectProgress(project);
    const phases = dget(project, 'phases') || [];
    const phaseStates = dget(project, 'phaseStates') || [];
    const milestones = dget(project, 'milestones') || [];
    const milestoneStates = dget(project, 'milestoneStates') || [];
    const nextTask = openTasks.find(task => task.day && task.day >= today()) || openTasks[0];
    const nextMilestone = milestones.find(milestone => !milestoneStates.includes(milestone));
    const waitingFor = dget(project, 'waitingFor') || [];
    const links = (dget(project, 'quickLinks') || []).filter(value => {
      try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
    });
    const tabNav = `<nav class="chips pj-workspace-tabs" aria-label="Seções do projeto">${PROJECT_TABS.map(([key, title]) => `<a class="chip" href="#/career?tab=projects&project=${encodeURIComponent(project.id)}&projectTab=${key}"${tab === key ? ' aria-current="page"' : ''}>${title}</a>`).join('')}</nav>`;
    const header = `<header class="pj-workspace-header"><a class="btn sm ghost pj-workspace-back" href="#/career?tab=projects">${icon('back')} Projetos</a><span class="pj-stage-tag pj-workspace-stage">${esc(PROJECT_STAGES[projectStage(project)])}</span><div class="pj-workspace-title"><h2>${esc(project.title)}</h2>${project.body ? `<p>${esc(project.body)}</p>` : ''}</div>
      <button class="btn sm pj-workspace-edit" data-action="proj-edit" data-id="${esc(project.id)}">${icon('edit')} Editar projeto</button></header>`;
    let content = '';
    if (tab === 'overview') {
      content = `<div class="pj-workspace-grid">
        <section class="pj-workspace-card pj-progress-card"><div class="pj-progress-ring" style="--progress:${Math.round(progress * 100)}%"><span>${Math.round(progress * 100)}<small>%</small></span></div><div><h3>Progresso</h3><p>${completed} de ${plural(tasks.length, 'tarefa')} concluída${tasks.length === 1 ? '' : 's'}</p><p class="small muted">${openTasks.length} ${openTasks.length === 1 ? 'tarefa pendente' : 'tarefas pendentes'}</p><a class="btn sm ghost" href="#/career?tab=projects&project=${encodeURIComponent(project.id)}&projectTab=tasks">Ver tarefas</a></div></section>
        <section class="pj-workspace-card"><h3>Próxima ação</h3>${dget(project, 'nextAction') ? `<p>${esc(dget(project, 'nextAction'))}</p>` : nextTask ? `<p>${esc(nextTask.title)}</p>${nextTask.day ? `<small class="muted">${esc(relDay(nextTask.day))}</small>` : ''}` : '<p class="small muted">Adicione uma tarefa ou registre a próxima ação na edição do projeto.</p>'}</section>
        <section class="pj-workspace-card"><h3>Próximo marco</h3>${nextMilestone ? `<p>${esc(nextMilestone)}</p>` : '<p class="small muted">Nenhum marco pendente.</p>'}<a class="small" href="#/career?tab=projects&project=${encodeURIComponent(project.id)}&projectTab=roadmap">Ver roadmap</a></section>
        <section class="pj-workspace-card"><h3>Informações</h3><dl class="pj-project-facts">${[['Início', dget(project, 'start'), true], ['Prazo', project.day, true], ['Categoria', dget(project, 'category')], ['Portfólio', dget(project, 'portfolio')], ['Prioridade', dget(project, 'priority')]].filter(([, value]) => value).map(([label, value, isDate]) => `<div><dt>${label}</dt><dd>${isDate ? esc(fmtShort(value)) : esc(String(value))}</dd></div>`).join('') || '<p class="small muted">Adicione datas e categoria ao projeto.</p>'}</dl>${dget(project, 'budget') != null ? `<p class="small">Orçamento previsto: <b>${esc(money(dget(project, 'budget')))}</b></p>` : ''}</section>
        <section class="pj-workspace-card"><h3>Fases</h3>${phases.length ? `<ol class="pj-phase-list">${phases.map((phase, index) => `<li class="${phaseStates.includes(phase) ? 'is-done' : ''}"><button data-action="project-phase-toggle" data-id="${esc(project.id)}" data-phase="${esc(phase)}" aria-pressed="${phaseStates.includes(phase)}">${phaseStates.includes(phase) ? icon('check') : `<span>${index + 1}</span>`}</button>${esc(phase)}</li>`).join('')}</ol>` : '<p class="small muted">Adicione fases para organizar o roadmap.</p>'}<a class="small" href="#/career?tab=projects&project=${encodeURIComponent(project.id)}&projectTab=roadmap">Abrir roadmap</a></section>
        <section class="pj-workspace-card"><h3>Aguardando terceiros</h3>${waitingFor.length ? `<ul>${waitingFor.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : '<p class="small muted">Nada aguardando.</p>'}</section>
        <section class="pj-workspace-card"><h3>Links rápidos</h3>${links.length ? `<ul>${links.map(link => `<li><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></li>`).join('')}</ul>` : '<p class="small muted">Adicione links úteis na edição do projeto.</p>'}</section>
      </div>`;
    } else if (tab === 'tasks') {
      content = `<div class="pj-workspace-section-head"><div><h3>Tarefas</h3><p class="small muted">${completed}/${tasks.length} concluídas</p></div>${addBtn('task', 'Nova tarefa', { cls: 'sm', parent: project.id, preset: { parent_id: project.id, day: today(), cat: 'med', status: 'todo' } })}</div>
        <ul class="tasks pj-workspace-tasks">${tasks.map(task => taskRow(task, { day: true })).join('') || '<li class="small muted">Este projeto ainda não tem tarefas.</li>'}</ul>`;
    } else if (tab === 'roadmap') {
      content = `<section class="pj-workspace-card pj-roadmap"><h3>Fases do projeto</h3>${phases.length ? `<ol class="pj-phase-list">${phases.map((phase, index) => `<li class="${phaseStates.includes(phase) ? 'is-done' : ''}"><button data-action="project-phase-toggle" data-id="${esc(project.id)}" data-phase="${esc(phase)}" aria-pressed="${phaseStates.includes(phase)}">${phaseStates.includes(phase) ? icon('check') : `<span>${index + 1}</span>`}</button><span>${esc(phase)}</span>${index < phases.length - 1 ? '<i aria-hidden="true"></i>' : ''}</li>`).join('')}</ol>` : '<p class="small muted">Nenhuma fase cadastrada. Edite o projeto para montar seu roadmap.</p>'}<h3>Marcos</h3>${milestones.length ? `<ul class="pj-milestones">${milestones.map(milestone => `<li class="${milestoneStates.includes(milestone) ? 'is-done' : ''}"><button data-action="project-milestone-toggle" data-id="${esc(project.id)}" data-milestone="${esc(milestone)}" aria-pressed="${milestoneStates.includes(milestone)}">${milestoneStates.includes(milestone) ? icon('check') : icon('checkCircle')}</button> ${esc(milestone)}</li>`).join('')}</ul>` : '<p class="small muted">Nenhum marco cadastrado.</p>'}<button class="btn sm ghost" data-action="proj-edit" data-id="${esc(project.id)}">${icon('edit')} Editar fases e marcos</button></section>`;
    } else if (tab === 'timeline') {
      content = projectTimeline([project]);
    } else if (tab === 'notes') {
      const meetings = sortBy(items('meeting').filter(meeting => dget(meeting, 'project') === project.id), meeting => meeting.day || '', -1);
      content = `<div class="pj-notes-grid"><section class="pj-workspace-card"><h3>Resumo do projeto</h3>${project.body ? `<p>${esc(project.body)}</p>` : '<p class="small muted">Nenhum resumo. Edite o projeto para adicionar contexto.</p>'}<button class="btn sm ghost" data-action="proj-edit" data-id="${esc(project.id)}">${icon('edit')} Editar resumo</button></section>
        <section class="pj-workspace-card"><h3>Diário do projeto</h3>${dget(project, 'journal') ? `<p class="pj-journal">${esc(dget(project, 'journal'))}</p>` : '<p class="small muted">Nenhuma entrada registrada.</p>'}<button class="btn sm ghost" data-action="proj-edit" data-id="${esc(project.id)}">${icon('edit')} Atualizar diário</button></section>
        <section class="pj-workspace-card"><h3>Notas de reuniões</h3>${meetings.length ? meetings.map(meeting => `<article class="pj-meeting-note"><h4>${esc(meeting.title)} <small>${esc(fmtShort(meeting.day))}</small></h4><p>${esc(meeting.body || 'Sem anotações.')}</p><button class="btn sm ghost" data-action="edit" data-id="${esc(meeting.id)}">${icon('edit')} Abrir nota</button></article>`).join('') : '<p class="small muted">Nenhuma reunião vinculada a este projeto.</p>'}${addBtn('meeting', 'Nova nota de reunião', { cls: 'sm', preset: { day: today(), data: { project: project.id } } })}</section></div>`;
    } else {
      const photos = photosOf(project.id).map(photo => ({ p: photo }));
      content = `<section class="pj-workspace-card"><div class="pj-workspace-section-head"><div><h3>Arquivos e referências</h3><p class="small muted">Imagens vinculadas ao registro deste projeto.</p></div>${photoDrop({ item: project.id, label: 'Adicionar imagens', multiple: true, cls: 'm-add pj-reference-add' })}</div>${photos.length ? masonry(photos, 'project', '', 'small-m') : '<p class="small muted">Nenhuma imagem ou referência visual adicionada.</p>'}</section>`;
    }
    return `${header}${tabNav}<section class="pj-workspace-content">${content}</section>`;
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
        const progress = Math.round(projectProgress(project) * 100);
        return `<tr data-project-search><th scope="row"><button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}">${esc(project.title)}</button><small>${esc(fmtShort(start))} · ${deadline ? esc(fmtShort(deadline)) : 'Sem prazo'}</small><small>${esc(PROJECT_STAGES[stage])} · ${progress}% concluído</small></th>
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
  return `<div class="pj-task-list">${groups.map(({ project, tasks }) => `<section class="pj-task-group" data-project-search>${card(
    `<button class="link-plain" data-action="proj-open" data-id="${esc(project.id)}">${esc(project.title)}</button>`,
    `<ul class="tasks">${tasks.map(task => taskRow(task, { day: true })).join('')}</ul>`
  )}</section>`).join('')}</div>`;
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
  const search = String(S.ui.projectSearch || '').trim().toLowerCase();
  let projects = allProjects.filter(project => {
    if (dget(project, 'archived')) return false;
    if (filter === 'active') return project.status === 'doing';
    if (filter === 'done') return project.status === 'done';
    if (filter === 'paused') return dget(project, 'paused');
    if (filter === 'overdue') return project.status !== 'done' && project.day && project.day < todayDate;
    return true;
  }).filter(project => {
    if (!search) return true;
    const haystack = `${project.title || ''} ${project.body || ''} ${dget(project, 'category') || ''} ${dget(project, 'portfolio') || ''}`.toLowerCase();
    return haystack.includes(search);
  });
  projects = sortBy(projects, project => project.day || '9999');
  const view = pickTab(PROJECT_VIEWS, r.params.get('view'));
  const views = { gallery: projectGallery, board: projectBoard, timeline: projectTimeline, tasks: projectList, templates: projectTemplates };
  const navigation = `<nav class="chips" aria-label="Visualização de projetos">${PROJECT_VIEWS.map(([key, title]) => `<a class="chip" href="#/career?tab=projects&view=${key}"${view === key ? ' aria-current="page"' : ''}>${title}</a>`).join('')}</nav>`;
  const metricsHtml = `<div class="pj-metrics" aria-label="Indicadores de projetos">${metrics.map(([key, label, count]) => `<button class="pj-metric ${filter === key ? 'sel' : ''}" data-action="project-filter" data-v="${key}" aria-pressed="${filter === key}"><b>${count}</b><span>${esc(label)}</span></button>`).join('')}</div>`;
  const tools = `<div class="pj-tools"><input class="input" type="search" placeholder="Pesquisar projetos" value="${esc(S.ui.projectSearch || '')}" data-bind="project-search">${navigation}</div>`;
  const content = view === 'templates' ? projectTemplates() : views[view](projects);
  return `<h2 class="pj-heading">Projetos</h2><div class="pj-toolbar"><div class="pj-toolbar-actions">${tools}<button class="btn sm solid" data-action="proj-add">${icon('plus')} Novo projeto</button></div>${metricsHtml}</div>${content}`;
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
const tabNetwork = () => '';
function viewCareer(r) {
  const tab = pickTab(CTABS, r.tab);
  return `${hubHead(4, 'Construa Algo', 'Carreira e <em>Negócios</em>', 'Projetos que acompanham o próprio progresso, pessoas importantes, reuniões que se transformam em ações e trabalhos dos quais você se orgulha.')}${folderTabs('career', CTABS, tab)}<div class="tab-body">${{ projects: tabProjects, crm: tabCrm, meetings: tabMeetings, portfolio: tabPortfolio, network: tabNetwork }[tab](r)}</div>`;
}
export const VIEWS_WORK = { money: viewMoney, career: viewCareer };
