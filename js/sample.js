import { addDays } from "./core.js";
// Demo data: Maya Torres, a freelance brand designer, a year into running her life from HUB.
// Everything is built relative to today so the preview always looks current.
export const DEMO_ME = '00000000-0000-4000-8000-00000000c0e7';

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayAt = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const day = (n) => iso(dayAt(n));
const ts = (n, h = 12) => { const d = dayAt(n); d.setHours(h, 0, 0, 0); return d.toISOString(); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const ART = {
  'aurora': [1200, 900], 'bag': [900, 1000], 'beach': [1200, 900], 'bedroom': [1200, 900], 'book-ambition': [800, 1200], 'book-honey': [800, 1200], 'book-lantern': [800, 1200], 'book-moons': [800, 1200], 'book-orchard': [800, 1200], 'book-rooms': [800, 1200], 'cabin': [1200, 850], 'calm': [1200, 900], 'campus': [1200, 900], 'ceramics': [1000, 1100], 'certificate': [1100, 800], 'desk': [1200, 1200], 'dunes': [1200, 900], 'film': [1200, 1200], 'fit': [900, 1200], 'flowers': [1200, 900], 'flyer': [800, 1100], 'fuji': [1200, 800], 'garden': [1200, 850], 'headphones': [1100, 900], 'headshot': [800, 1000], 'i-lamp': [1200, 1200], 'keys': [900, 1100], 'knit': [1200, 1200], 'lello': [900, 1200], 'me': [1000, 1000], 'nook': [1000, 1100], 'paint': [900, 1100], 'passport': [1100, 900], 'pena': [1100, 900], 'plant': [900, 1150], 'pottery': [1100, 900], 'pr-mat': [900, 1200], 'pr-mirror': [900, 1200], 'pr-trail': [900, 1200], 'ramen': [1100, 900], 'rc-oats': [1000, 750], 'rc-pasta': [1000, 750], 'rc-salad': [1000, 750], 'rc-salmon': [1000, 750], 'rc-smoothie': [1000, 750], 'rc-toast': [1000, 750], 'ribeira': [1200, 850], 'run': [1200, 900], 'sakura': [1100, 1000], 'scarf': [900, 1000], 'sea': [1200, 900], 'shoes': [1200, 900], 'sunset': [1200, 900], 'sunset2': [900, 1200], 'table': [1200, 900], 'torii': [900, 1200], 'tr-lemons': [1000, 1000], 'tr-tiles': [1000, 1000], 'tr-tram': [1100, 900], 'v-city': [1400, 1050], 'v-home': [1200, 1500], 'v-peaks': [1400, 1000], 'v-studio': [1200, 1200], 'watch': [900, 1000], 'zen': [1800, 1200],
  'poster-quiet': [800, 1200], 'poster-salt': [800, 1200], 'poster-orbit': [800, 1200], 'poster-garden': [800, 1200], 'game-isle': [800, 1200], 'game-pixel': [800, 1200], 'pod-slow': [1000, 1000], 'pod-money': [1000, 1000], 'receipt': [900, 1200], 'manual': [900, 1200],
};

export function sampleData({ homeShowcase = false } = {}) {
  const R = rng(20261104); const r = (a, b) => a + R() * (b - a); const ri = (a, b) => Math.floor(r(a, b + 1)); const chance = (p) => R() < p;
  let n = 0; const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`;
  const items = []; const photos = [];
  const add = (row) => { const x = { id: id(), user_id: DEMO_ME, kind: row.kind, parent_id: null, title: '', body: null, day: null, at: null, at2: null, amount: null, num: null, status: null, cat: null, url: null, position: 0, data: {}, created_at: ts(-1), updated_at: ts(-1), ...row }; x.data = { ...(row.data || {}) }; items.push(x); return x; };
  const pic = (item, name) => { const [w, h] = ART[name]; photos.push({ id: id(), user_id: DEMO_ME, item_id: item.id, path: `demo/${name}.webp`, thumb: `demo/${name}_t.webp`, mime: 'image/webp', w, h, bytes: Math.round(w * h * 0.09), caption: null, position: photos.filter(p => p.item_id === item.id).length, created_at: item.created_at }); };
  const now = new Date(); const Y = now.getFullYear(); const M = now.getMonth();
  const ym = (mo) => { const d = new Date(Y, M + mo, 1, 12); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const md = (mo, dd) => { const d = new Date(Y, M + mo, 1, 12); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(dd, last)); return iso(d); };
  const mondayOff = -((dayAt(0).getDay() + 6) % 7); const wk = day(mondayOff);
  const steps = (list, doneN) => list.map((t, i) => ({ t, done: i < doneN }));

  // ---------------- Home ----------------
  const v1 = add({ kind: 'vibe', title: 'slow mornings, sharp ideas', day: md(0, 1), created_at: ts(-2) }); pic(v1, 'v-studio');
  const v0 = add({ kind: 'vibe', title: 'golden hour everything', day: md(-1, 1) }); pic(v0, 'sunset2');
  const habits = [['Drink 2L of water', 'drop', 'health', .86], ['Morning light walk', 'sun', 'health', .64], ['Move for 30 minutes', 'barbell', 'health', .6], ['Read 20 pages', 'book', 'growth', .72], ['Journal three lines', 'notePencil', 'self', .66], ['Phone down by 10:30', 'moon', 'self', .5]]
    .map(([title, ic, cat, p], i) => ({ x: add({ kind: 'habit', title, cat, position: i, data: { icon: ic } }), p }));
  const habitsDone = {}, mood = {}, feelings = {}, steps2 = {}, energy = {}, moodNote = {};
  for (let i = -300; i <= 0; i++) { const d = day(i); const wkend = [0, 6].includes(dayAt(i).getDay()); const boost = i > -60 ? .08 : 0; const l = habits.filter(h => chance(h.p + boost - (wkend ? .12 : 0))).map(h => h.x.id); if (i === 0) l.splice(3); if (l.length) habitsDone[d] = l; }
  const FE = ['Calm', 'Grateful', 'Hopeful', 'Proud', 'Tired', 'Anxious', 'Overwhelmed', 'Excited', 'Content'];
  for (let i = -120; i <= 0; i++) { const d = day(i); if (i < 0 && chance(.12)) continue; const base = 3.4 + Math.sin(i / 9) * .8 + (habitsDone[d]?.length || 0) * .12; mood[d] = Math.max(1, Math.min(5, Math.round(base + r(-.8, .8)))); if (chance(.7)) feelings[d] = [FE[ri(0, FE.length - 1)], ...(chance(.4) ? [FE[ri(0, FE.length - 1)]] : [])].filter((x, j, a) => a.indexOf(x) === j); }
  mood[day(0)] = 4; feelings[day(0)] = ['Hopeful', 'Calm']; moodNote[day(-1)] = 'Long day, but the client call went well.';
  for (let i = -45; i <= 0; i++) steps2[day(i)] = i === 0 ? 5420 : Math.round(r(4200, 12800));
  for (let i = -20; i <= -1; i++) { if (chance(.25)) continue; const e = {}; for (let h = 6; h <= 21; h++) { if (chance(.35)) continue; const peak = 5 - Math.abs(h - 10) * .45 - (h > 13 && h < 16 ? 1.2 : 0) + (h === 17 ? .6 : 0); e[h] = Math.max(1, Math.min(5, Math.round(peak + r(-.7, .7)))); } energy[day(i)] = e; }
  energy[day(0)] = { 7: 3, 8: 4, 9: 5, 10: 5 };

  // Projects and tasks
  const projects = [
    ['Juniper Studio rebrand', 'doing', 'Juniper Studio', 12, 'A warmer, more editorial identity for a Lisbon ceramics studio.', ['pottery', 'tr-tiles', 'ceramics']],
    ['Portfolio site v3', 'doing', 'Me', 30, 'Case studies first, about page second. Ship before the new year.', ['v-studio', 'desk']],
    ['Newsletter launch', 'review', 'Me', 5, 'A fortnightly letter on design and slow living.', ['sea']],
    ['Oakline packaging', 'backlog', 'Oakline Coffee', 60, 'Bag system for three single-origin roasts.', []],
    ['Bloom & Co. social kit', 'done', 'Bloom & Co.', -20, 'Templates for stories, carousels and highlights.', ['flowers']],
  ].map(([t, st, client, due, body, pics]) => { const p = add({ kind: 'project', title: t, status: st, day: day(due), body, data: { client } }); pics.forEach(x => pic(p, x)); return p; });
  const [jun, port, news, oak, bloom] = projects;
  const T = (title, d, cat, status, parent, doneOn) => add({ kind: 'task', title, day: d == null ? null : day(d), cat, status, parent_id: parent?.id || null, data: doneOn != null ? { doneOn: day(doneOn) } : {} });
  T('Send Juniper the moodboard round 2', -2, 'high', 'todo', jun); T('Logo sketches: 3 directions', -5, 'high', 'done', jun, -4); T('Pick the typeface pairing', 0, 'high', 'todo', jun); T('Colour palette options', 1, 'med', 'todo', jun); T('Kick-off workshop deck', -9, 'med', 'done', jun, -9);
  T('Write the Juniper case study', 0, 'med', 'todo', port); T('Choose the site template', -12, 'med', 'done', port, -11); T('Shoot new headshot', -15, 'low', 'done', port, -14); T('About page copy', 3, 'low', 'todo', port); T('Optimise images', 6, 'low', 'todo', port);
  T('Proofread issue #1', -1, 'high', 'todo', news); T('Set up the sign-up form', -6, 'med', 'done', news, -6); T('Draft the welcome email', mondayOff + 1, 'med', 'done', news, mondayOff + 1);
  // Demonstrate task durations and dependencies in the preview only.
  for (const project of [jun, port, news]) {
    const sequence = items.filter(t => t.parent_id === project.id && t.kind === 'task').sort((a,b) => a.day.localeCompare(b.day));
    sequence.forEach((task, index) => {
      const prev = sequence[index - 1];
      Object.assign(task.data, {
        start: prev && prev.day < task.day ? addDays(prev.day, 1) : addDays(task.day, -2),
        ganttFrom: '09:00', ganttTo: ['11:00','14:00','17:00'][index % 3],
        owner: ['Maya', 'Ana', 'Leo'][index % 3], phase: index < 2 ? 'Planejamento' : 'Produção',
        requires: prev && prev.day < task.day ? [prev.id] : []
      });
    });
    project.data.phases = ['Planejamento', 'Produção'];
  }
  T('Book the dentist', -3, 'med', 'todo', null); T('Renew the domain', 2, 'low', 'todo', null); T('Invoice Bloom & Co.', mondayOff, 'high', 'done', null, mondayOff); T('Call Nonna', 0, 'med', 'todo', null); T('Return the library books', 4, 'low', 'todo', null);
  T('Tax receipts into the folder', mondayOff + 1, 'low', 'done', null, mondayOff + 1); T('Plan the Kyoto days', 5, 'med', 'todo', null); T('Oakline: send the quote', 1, 'high', 'todo', oak);
  for (let i = 1; i <= 26; i++) T(['Client admin', 'Inbox zero', 'Weekly review', 'Update the portfolio', 'Pay the bills', 'Grocery order'][i % 6], -i - 6, 'med', 'done', null, -i - 6);
  const B = (title, d, s, e, cat, meet) => add({ kind: 'block', title, day: day(d), cat, data: { start: s, end: e, meet } });
  B('Deep work: Juniper logo', 0, '09:00', '11:00', 'sky', false); B('Stand-up with Juniper', 0, '11:30', '12:00', 'blush', true); B('Coffee with Priya', 0, '16:00', '17:00', 'butter', true); B('Pilates', 0, '18:30', '19:30', 'sage', false);
  B('Oakline intro call', 1, '10:00', '10:45', 'blush', true); B('Deep work: portfolio', 1, '13:00', '15:00', 'sky', false);
  ['Idea: a zine of the newsletter, once a year', 'https://www.example.com/the-case-for-slow-design', 'todo: ask Leo about the weekend', 'Look into a ceramics evening class'].forEach((t, i) => { const url = /^https/.test(t) ? t : null; add({ kind: 'capture', title: url ? 'The case for slow design' : t.replace(/^todo:\s*/, ''), url, cat: url ? 'link' : /^todo/.test(t) ? 'task' : 'thought', status: 'inbox', created_at: ts(-i, 9) }); });

  // ---------------- 1 Vision & Identity ----------------
  [['A slow summer by the sea', 'beach', 'travel'], ['A studio full of light', 'v-studio', 'career'], ['Mountains every year', 'v-peaks', 'travel'], ['A home that feels like a hug', 'v-home', 'home'], ['Kyoto in spring', 'sakura', 'travel'], ['Make things with my hands', 'pottery', 'growth'], ['Fields of wildflowers', 'flowers', 'self'], ['Sunsets, not deadlines', 'sunset2', 'self'], ['Desert stillness', 'dunes', 'self'], ['The calm desk', 'desk', 'career']]
    .forEach(([t, p, cat], i) => { const x = add({ kind: 'vpin', title: t, cat, created_at: ts(-i * 3) }); pic(x, p); });
  [['Freedom', 'My time is mine to give. Clients rent it, they don’t own it.'], ['Craft', 'Do fewer things, beautifully.'], ['Warmth', 'Leave people a little lighter than I found them.'], ['Curiosity', 'Ask the second question.']].forEach(([t, b], i) => add({ kind: 'value', title: t, body: b, position: i }));
  [['Work weekends by default', 'Rest is part of the work.'], ['Say yes to projects I don’t believe in', 'The money never makes up for it.'], ['Check email before 9am', 'The morning is for making.']].forEach(([t, b]) => add({ kind: 'antigoal', title: t, body: b }));
  [['Three clients I love working with', -200, 'arrived', 'career', -40], ['A trip to Japan', -150, 'arrived', 'travel', -60], ['A studio with morning light', -90, 'calling', 'home'], ['Speaking at a design conference', -40, 'calling', 'career'], ['Savings that cover six months', -30, 'calling', 'money']]
    .forEach(([t, d, st, cat, arr]) => add({ kind: 'manifest', title: t, day: day(d), status: st, cat, data: arr ? { arrived: day(arr) } : {}, body: 'Calm, unhurried, mine.' }));

  // ---------------- 2 Strategic Planning ----------------
  const spr = add({ kind: 'sprint', title: 'Ship the portfolio, sign two dream clients, run a 10k', day: day(mondayOff - 35), data: { goals: ['Ship the portfolio', 'Sign two dream clients', 'Run a 10k'] } });
  [['Write one case study', 'Ship the portfolio', .8], ['Two hours on the site', 'Ship the portfolio', .7], ['Pitch three studios', 'Sign two dream clients', .6], ['Post one piece of work', 'Sign two dream clients', .9], ['Three runs', 'Run a 10k', .75]].forEach(([t, g, p]) => { const done = {}; for (let w = 0; w <= 5; w++) if (w < 5 ? chance(p) : chance(.3)) done[w] = true; add({ kind: 'tactic', title: t, parent_id: spr.id, data: { goal: g, done } }); });
  const q = Math.floor(M / 3) + 1;
  [['Run a half marathon', 'health', 10, ['Run 5k without stopping', 'Run 10k', 'Sign up for a race', 'Run 15k', 'Race day']], ['Six months of savings', 'money', 12, ['One month saved', 'Three months saved', 'Four months saved', 'Six months saved']], ['Launch the newsletter', 'career', 11, ['Pick a name', 'Set up the sign-up form', 'Write issue #1', 'Reach 100 readers', 'Reach 500 readers']], ['Read 20 books', 'growth', 11, ['5 books', '10 books', '15 books', '20 books']], ['Visit Japan', 'travel', 11, ['Book flights', 'Plan the itinerary', 'Go']]]
    .forEach(([t, cat, by, st]) => add({ kind: 'goal', title: t, num: Y, cat, day: md(by - M, 28), data: { steps: steps(st, Math.max(1, Math.floor(st.length * (t.startsWith('Run') ? .4 : t.startsWith('Read') ? .25 : t.startsWith('Visit') ? .34 : .5)))) } }));
  add({ kind: 'objective', title: 'Launch the newsletter', num: Y, cat: 'career', data: { q: String(q), krs: [{ t: 'Subscribers', target: 500, cur: 212 }, { t: 'Issues sent', target: 6, cur: 2 }, { t: 'Open rate %', target: 50, cur: 46 }] } });
  add({ kind: 'objective', title: 'Feel strong in my body', num: Y, cat: 'health', data: { q: String(q), krs: [{ t: 'Strength sessions', target: 30, cur: 14 }, { t: 'Squat (kg)', target: 70, cur: 62 }, { t: 'Runs over 5k', target: 10, cur: 4 }] } });
  add({ kind: 'objective', title: 'Six months of savings', num: Y, cat: 'money', data: { q: String(q), krs: [{ t: 'Emergency fund ($)', target: 15000, cur: 9800 }] } });
  for (let qq = 1; qq < q; qq++) add({ kind: 'qreview', num: Y, cat: String(qq), data: { score: [7, 8, 6][qq - 1] || 7, wins: [['Signed Bloom & Co.', 'Ran every week'], ['Booked Japan', 'First case study live'], ['Raised my rates', 'Finished the UX course module 1']][qq - 1] || ['A steady quarter'], lessons: [['Say no faster'], ['Batch the admin'], ['Rest is productive']][qq - 1] || ['Keep going'], next: [['Launch the newsletter'], ['Ship the portfolio'], ['Protect mornings']][qq - 1] || ['Keep going'] } });
  // ---------------- 3 Finance ----------------
  for (let mo = -6; mo <= 0; mo++) {
    add({ kind: 'txn', title: 'Retainer: Juniper Studio', status: 'in', cat: 'freelance', amount: 3200, day: md(mo, 1) });
    if (mo > -6 && md(mo, 18) <= day(0)) add({ kind: 'txn', title: ['Bloom & Co. social kit', 'Logo refresh', 'Workshop fee', 'Packaging round 1', 'Brand audit', 'Template sales', 'Speaking gig'][mo + 6], status: 'in', cat: mo % 2 ? 'freelance' : 'side', amount: ri(600, 2400), day: md(mo, 18) });
    const last = mo === 0 ? Math.max(1, Math.min(dayAt(0).getDate(), 28)) : 28;
    add({ kind: 'txn', title: 'Rent', status: 'out', cat: 'home', amount: 1450, day: md(mo, 1) });
    [['Groceries', 'food', 60, 140, 5], ['Eating out', 'eating', 18, 70, 4], ['Transport', 'transport', 10, 40, 4], ['Shopping', 'shopping', 30, 160, 2], ['Pilates class pack', 'health', 80, 120, 1], ['Bills', 'bills', 90, 140, 1], ['Books & courses', 'learning', 15, 60, 1], ['Fun', 'fun', 20, 80, 2]].forEach(([t, c, a, b, k]) => { for (let i = 0; i < k; i++) { const dd = ri(1, last); if (mo === 0 && dd > dayAt(0).getDate()) continue; add({ kind: 'txn', title: t, status: 'out', cat: c, amount: Math.round(r(a, b)), day: md(mo, dd) }); } });
  }
  [['Spotify', 11.99, 'monthly', -200, 'active'], ['Adobe Creative Cloud', 59.99, 'monthly', -400, 'active'], ['Figma', 15, 'monthly', -300, 'active'], ['Domain + hosting', 144, 'yearly', -330, 'active'], ['Netflix', 15.49, 'monthly', -500, 'paused'], ['Language app', 59.99, 'yearly', -380, 'cancelled']]
    .forEach(([t, a, c, d, st]) => add({ kind: 'sub', title: t, amount: a, cat: c, day: day(d), status: st, url: 'https://example.com/account' }));
  add({ kind: 'debt', title: 'Credit card', amount: 1850, data: { rate: 22.9, min: 60 } }); add({ kind: 'debt', title: 'Laptop loan', amount: 1240, data: { rate: 8.5, min: 110 } }); add({ kind: 'debt', title: 'Student loan', amount: 8900, data: { rate: 4.2, min: 150 } });
  [['Everyday checking', 'checking', 2840], ['High-yield savings', 'savings', 9800], ['Index fund', 'invest', 6200], ['Retirement', 'retirement', 11400]].forEach(([t, c, a]) => add({ kind: 'account', title: t, cat: c, amount: a }));
  const netWorth = {}; for (let mo = -11; mo < 0; mo++) netWorth[ym(mo)] = Math.round(12500 + (mo + 11) * 640 + r(-300, 300));
  [['A good film camera', 680, 420, 'saving', 'headphones'], ['Linen weekend bag', 240, 240, 'saving', 'bag'], ['Vintage watch', 450, 90, 'want', 'watch']].forEach(([t, a, s, st, p]) => { const w = add({ kind: 'wish', title: t, amount: a, status: st, url: 'https://example.com', data: { saved: s } }); pic(w, p); });

  // ---------------- 4 Career & Business ----------------
  [['Priya Shah', 'founder', 'Juniper Studio', 'Founder', -3, 25], ['Leo Martins', 'colleague', 'Freelance', 'Photographer', -40, -5], ['Hana Ito', 'mentor', 'Atelier Ito', 'Creative director', -20, 10], ['Sam Okafor', 'client', 'Oakline Coffee', 'Head of brand', -6, 1], ['Ruth Klein', 'recruiter', 'Studio Agency', 'Talent partner', -90, -10], ['Tomás Reyes', 'creative', 'Print Club', 'Risograph printer', -14, 30]]
    .forEach(([t, c, co, role, last, next]) => add({ kind: 'contact', title: t, cat: c, day: day(last), url: 'https://example.com', data: { company: co, role, next: day(next) }, body: c === 'mentor' ? 'Monthly coffee. Ask about pricing workshops.' : null }));
  add({ kind: 'meeting', title: 'Juniper: logo review', day: day(-2), data: { time: '11:00', project: jun.id, who: 'Priya, Inês', actions: ['Push direction B further', 'Try a warmer terracotta', 'Send the next round by Friday'], sent: [0] }, body: 'They loved direction B: the hand-cut letters. Too cold in the blue. More warmth, more texture.' });
  add({ kind: 'meeting', title: 'Oakline intro', day: day(-6), data: { time: '10:00', project: oak.id, who: 'Sam', actions: ['Send the quote', 'Ask for their roast notes'] }, body: 'Three roasts, one system. Budget is fine. Launch in spring.' });
  add({ kind: 'meeting', title: 'Mentor coffee with Hana', day: day(-20), data: { time: '08:30', who: 'Hana', actions: ['Raise day rate by 15%', 'Write about process, not just outcomes'] }, body: 'Charge for thinking, not hours.' });
  const hs = add({ kind: 'headshot', title: '' }); pic(hs, 'headshot');
  [['Bloom & Co. social kit', 'campaign', -20, ['flowers', 'tr-lemons'], 'A flexible kit of story and carousel templates so a two-person team can post like a big brand.'], ['Juniper Studio identity', 'brand', -2, ['pottery', 'tr-tiles', 'ceramics'], 'Hand-cut letters and kiln colours for a ceramics studio. Work in progress.'], ['Print Club posters', 'campaign', -150, ['poster-salt', 'poster-garden'], 'A risograph series for a community print studio’s summer season.']]
    .forEach(([t, c, d, pics, b]) => { const f = add({ kind: 'folio', title: t, cat: c, day: day(d), body: b, url: 'https://example.com' }); pics.forEach(p => pic(f, p)); });
  [['Brand designer (freelance)', 'Self-employed', ym(-30), null, ['Identity and packaging for 20+ independent brands', 'Grew a referral-only client list']], ['Senior designer', 'Studio North', ym(-66), ym(-31), ['Led the rebrand of a national library network', 'Mentored three junior designers']], ['Designer', 'Brightside Agency', ym(-92), ym(-67), ['Campaigns for retail and hospitality clients']]]
    .forEach(([t, co, f, to, pts]) => add({ kind: 'role', title: t, data: { company: co, from: f, to, points: pts } }));
  const resume = { headline: 'Brand designer for small brands with big hearts', summary: 'I build warm, editorial identities for independent brands, from the first sketch to the packaging on the shelf.', email: 'hello@mayatorres.studio', site: 'mayatorres.studio', skills: ['Brand identity', 'Packaging', 'Art direction', 'Figma', 'Illustrator', 'Workshops'], education: 'BA Graphic Design, 2016' };

  // ---------------- 5 Academic & Learning ----------------
  const ux = add({ kind: 'course', title: 'UX Research Foundations', day: day(40), url: 'https://example.com/course', data: { code: 'Online · 8 weeks', teacher: 'Dr. Lee', steps: steps(['Why research', 'Planning a study', 'Interviews', 'Usability tests', 'Surveys', 'Synthesis', 'Personas & journeys', 'Presenting findings'], 3) } });
  const jp = add({ kind: 'course', title: 'Japanese for Travellers', day: day(20), data: { code: 'Evening class', teacher: 'Aiko-sensei', steps: steps(['Greetings', 'Numbers & money', 'Food & ordering', 'Directions', 'Shopping', 'At the ryokan'], 4) } });
  const d1 = add({ kind: 'deck', title: 'Research methods', parent_id: ux.id }); const d2 = add({ kind: 'deck', title: 'Travel Japanese', parent_id: jp.id });
  [[d1, 'What is a think-aloud test?', 'Users speak their thoughts while doing tasks, so you hear why, not just what.'], [d1, 'Generative vs evaluative research?', 'Generative finds problems to solve; evaluative tests a solution.'], [d1, 'How many users in a usability test?', 'About five finds most issues in one round.'], [d1, 'What is affinity mapping?', 'Grouping findings on sticky notes to spot themes.'], [d1, 'A leading question is…', 'One that suggests the answer, e.g. “Wasn’t that easy?”'], [d1, 'What is a persona?', 'A research-based portrait of a type of user.'],
    [d2, 'Thank you (polite)', 'Arigatou gozaimasu'], [d2, 'Excuse me / sorry', 'Sumimasen'], [d2, 'How much is it?', 'Ikura desu ka?'], [d2, 'Where is the station?', 'Eki wa doko desu ka?'], [d2, 'The bill, please', 'Okaikei onegaishimasu'], [d2, 'Delicious!', 'Oishii!']]
    .forEach(([dk, f, b], i) => add({ kind: 'flash', title: f, body: b, parent_id: dk.id, data: { box: (i % 5) + 1, due: day(i % 3 === 0 ? -1 : (i % 5) * 2) } }));
  add({ kind: 'cnote', title: 'Week 3: interviews', parent_id: ux.id, day: day(-6), body: 'Open questions, then silence. Ask about the last time, not usually. Record (with consent), take light notes. Five to eight interviews per segment before patterns show.', data: { cues: ['Why “the last time”?', 'How many interviews?', 'What kills an interview?'], summary: 'Ask about real recent behaviour, stay quiet, and stop when the patterns repeat.' } });
  add({ kind: 'cnote', title: 'Week 2: planning a study', parent_id: ux.id, day: day(-13), body: 'Start from the decision the research must inform. Write the questions, then pick the method. Recruit for behaviour, not demographics.', data: { cues: ['What comes first?', 'Recruit for…?'], summary: 'Decision, questions, method, then recruit by behaviour.' } });
  add({ kind: 'cnote', title: 'Numbers and money', parent_id: jp.id, day: day(-9), body: 'ichi, ni, san, yon, go… hyaku = 100, sen = 1,000, man = 10,000. En for yen.', data: { cues: ['10,000?', '1,000?'], summary: 'Count in tens of thousands (man).' } });
  const c1 = add({ kind: 'cert', title: 'Brand Strategy Certificate', day: day(-210), url: 'https://example.com/verify', data: { issuer: 'Design School Online' } }); pic(c1, 'certificate');
  add({ kind: 'cert', title: 'Adobe Certified Professional', day: day(-420), data: { issuer: 'Adobe' } });

  // ---------------- 6 Health & Fitness ----------------
  [['Squat', 50, 8, 2.5], ['Deadlift', 65, 6, 2.5], ['Hip thrust', 70, 10, 5], ['Bench press', 32.5, 8, 1.25]].forEach(([ex, w0, tgt, st], k) => {
    let w = w0; for (let i = 8; i >= 0; i--) { const reps = i === 0 ? tgt : ri(tgt - 2, tgt); add({ kind: 'lift', title: ex, day: day(-i * 7 - k), data: { weight: w, reps, sets: 3, target: tgt, step: st } }); if (reps >= tgt) w += st; } });
  for (let i = 0; i < 14; i++) add({ kind: 'cardio', title: i % 3 ? 'Easy run' : 'Long walk', cat: i % 3 ? 'run' : 'walk', day: day(-i * 4 - 1), num: ri(25, 60), data: { km: Math.round(r(3, 8.5) * 10) / 10 } });
  [['Overnight oats', 'b', 410, 18, 58, 11], ['Salmon rice bowl', 'l', 620, 38, 64, 20], ['Greek yoghurt & berries', 's', 210, 17, 22, 5]].forEach(([t, s, cal, p, c, f]) => add({ kind: 'meal', title: t, cat: s, day: day(0), data: { cal, protein: p, carbs: c, fat: f } }));
  for (let i = 1; i <= 6; i++) [['Breakfast', 'b'], ['Lunch', 'l'], ['Dinner', 'd']].forEach(([t, s]) => add({ kind: 'meal', title: t, cat: s, day: day(-i), data: { cal: ri(380, 760), protein: ri(20, 45), carbs: ri(30, 90), fat: ri(8, 30) } }));
  for (let i = 5; i >= 0; i--) add({ kind: 'measure', day: md(-i, 3), data: { weight: Math.round((64.2 - (5 - i) * .35 + r(-.2, .2)) * 10) / 10, waist: 72 - (5 - i) * .5, hips: 98 - (5 - i) * .3, chest: 89, arm: 27 + (5 - i) * .2 } });
  [['front', 'fit'], ['side', 'pr-mirror'], ['back', 'pr-mat']].forEach(([a, p]) => { const o = add({ kind: 'physique', cat: a, day: md(-3, 2), title: 'Starting point' }); pic(o, p); const x = add({ kind: 'physique', cat: a, day: md(0, 1), title: '' }); pic(x, a === 'side' ? 'pr-trail' : p); });

  // ---------------- 7 Mental Wellness ----------------
  add({ kind: 'therapy', title: 'Boundaries with clients', day: day(-5), body: 'Talked about saying yes before thinking. Where did I learn that being easy to work with means being endlessly available?', data: { who: 'Dr. Mendes', takeaways: ['A boundary is information, not a punishment', 'Pause before yes'], homework: ['Use “Let me check and come back to you”', 'Notice the urge to over-explain', 'One evening fully offline'], hwDone: [0] } });
  add({ kind: 'therapy', title: 'Rest without guilt', day: day(-19), body: 'Rest is not a reward for finishing. It’s part of the work.', data: { who: 'Dr. Mendes', takeaways: ['Schedule rest first'], homework: ['A slow Sunday, no plans'], hwDone: [0] } });
  // ---------------- 8 Kitchen ----------------
  const recipes = [['Overnight oats', 'breakfast', 'rc-oats', 5, ['rolled oats', 'greek yoghurt', 'milk', 'chia seeds', 'blueberries', 'honey'], ['quick', 'make-ahead']], ['Green goddess salad', 'lunch', 'rc-salad', 15, ['cos lettuce', 'cucumber', 'avocado', 'feta', 'herbs', 'lemon'], ['fresh']], ['Lemon chickpea pasta', 'dinner', 'rc-pasta', 25, ['pasta', 'chickpeas', 'lemon', 'garlic', 'parmesan', 'spinach'], ['comfort']], ['Berry smoothie', 'breakfast', 'rc-smoothie', 5, ['frozen berries', 'banana', 'greek yoghurt', 'oat milk'], ['quick']], ['Miso salmon bowl', 'dinner', 'rc-salmon', 30, ['salmon', 'white miso', 'rice', 'cucumber', 'avocado', 'sesame seeds'], ['protein']], ['Ramen night', 'dinner', 'ramen', 40, ['ramen noodles', 'eggs', 'spring onions', 'miso', 'bok choy'], ['cosy']], ['Tomato toast', 'lunch', 'rc-toast', 10, ['sourdough', 'tomatoes', 'olive oil', 'garlic', 'sea salt'], ['quick']]]
    .map(([t, c, p, mins, ing, tags]) => { const x = add({ kind: 'recipe', title: t, cat: c, data: { mins, ingredients: ing, tags, serves: 2 }, body: 'Mix, cook, taste, adjust. Make it yours.' }); pic(x, p); return x; });
  const plan = {}; [[0, 'b', 0], [0, 'd', 4], [1, 'b', 3], [1, 'l', 1], [1, 'd', 2], [2, 'b', 0], [2, 'd', 5], [3, 'l', 6], [3, 'd', 4], [4, 'b', 3], [4, 'd', 2], [5, 'l', 1], [6, 'd', 5]].forEach(([d, s, i]) => { plan[`${d}${s}`] = recipes[i].id; });
  const plan2 = {}; [[0, 'd', 2], [2, 'd', 4], [4, 'd', 5]].forEach(([d, s, i]) => { plan2[`${d}${s}`] = recipes[i].id; });
  add({ kind: 'grocery', title: 'Coffee beans', day: wk }); add({ kind: 'grocery', title: 'Dish soap', day: wk, status: 'done' });

  // ---------------- 9 Home & Lifestyle ----------------
  [['Wipe the counters', 'kitchen', 'daily', -1], ['Clean the fridge', 'kitchen', 'monthly', -34], ['Descale the kettle', 'kitchen', 'monthly', -20], ['Change the sheets', 'bedroom', 'weekly', -8], ['Flip the mattress', 'bedroom', 'quarterly', -60], ['Clean the shower', 'bathroom', 'weekly', -4], ['Wash the bath mats', 'bathroom', 'fortnightly', -15], ['Vacuum everywhere', 'living', 'weekly', -6], ['Dust the shelves', 'living', 'fortnightly', -9], ['Clear the desk', 'office', 'weekly', -2], ['Back up the computer', 'office', 'monthly', -40], ['Windows', 'whole', 'quarterly', -80]]
    .forEach(([t, c, f, d]) => add({ kind: 'chore', title: t, cat: c, day: day(d), data: { freq: f, who: 'Me' } }));
  [['Monstera', 'Living room', 7, -7, 'bright', 'plant'], ['Herb box', 'Balcony', 2, -1, 'direct', 'garden'], ['Snake plant', 'Bedroom', 14, -5, 'low', null], ['Pothos', 'Desk', 6, -8, 'medium', null]].forEach(([t, w, e, d, l, p]) => { const x = add({ kind: 'plant', title: t, day: day(d), data: { where: w, every: e, light: l } }); if (p) pic(x, p); });
  [['Sofa', 'living', 1400, -500, 'shoes'], ['Laptop', 'office', 2100, -300, 'i-lamp'], ['Headphones', 'office', 320, -200, 'headphones'], ['Desk lamp', 'office', 140, -120, 'i-lamp'], ['Bed frame', 'bedroom', 900, -700, 'bedroom']].forEach(([t, c, a, d, p], i) => { const x = add({ kind: 'belonging', title: t, cat: c, amount: a, day: day(d), data: { serial: i === 1 ? 'MBP-14-2025' : '' } }); if (i !== 0) pic(x, p); else pic(x, 'v-home'); });
  [['Coffee machine', -240, 490, 349, 'Homeware Co.', ['receipt', 'manual']], ['Laptop', -300, 795, 2100, 'Apple Store', ['receipt']], ['Washing machine', -1100, -5, 699, 'Big Box', ['manual']]].forEach(([t, d, ends, a, store, pics]) => { const x = add({ kind: 'warranty', title: t, day: day(d), amount: a, url: 'https://example.com/manual', data: { ends: day(ends), store } }); pics.forEach(p => pic(x, p)); });
  const rm1 = add({ kind: 'room', title: 'A calmer bedroom', cat: 'bedroom', body: 'Linen, warm oak, nothing on the floor.', data: { palette: 'oat, sage, warm oak, clay' } }); ['bedroom', 'nook', 'calm', 'knit'].forEach(p => pic(rm1, p));
  const rm2 = add({ kind: 'room', title: 'The studio corner', cat: 'office', body: 'A desk by the window, pinboard, one good lamp.', data: { palette: 'cream, cobalt, terracotta' } }); ['v-studio', 'desk', 'i-lamp'].forEach(p => pic(rm2, p));

  // ---------------- 10 Travel ----------------
  const lis = add({ kind: 'trip', title: 'Lisbon & Sintra', day: day(-110), data: { back: day(-104), place: 'Lisbon, Portugal', country: 'Portugal', packing: ['Linen shirts', 'Walking shoes', 'Camera'], budget: { flights: { est: 320, act: 298 }, stay: { est: 600, act: 640 }, food: { est: 300, act: 340 } } } });
  const kyo = add({ kind: 'trip', title: 'Kyoto in autumn', day: day(24), data: { back: day(31), place: 'Kyoto, Japan', country: 'Japan', packing: ['Passport', 'Yen and a card', 'Comfy walking shoes', 'Layers', 'Rail pass', 'Phone charger', 'Tiny umbrella', 'Notebook'], budget: { flights: { est: 950, act: 912 }, stay: { est: 1100, act: 0 }, food: { est: 450, act: 0 }, activities: { est: 250, act: 0 }, transport: { est: 180, act: 0 } } } });
  [
    ['Reservar o trem para Kyoto','Eu',7,'Em andamento'],
    ['Confirmar o horário do hotel','Ana',12,'A fazer'],
    ['Separar adaptadores de tomada','',20,'A fazer'],
    ['Conferir os passaportes','Eu',-3,'Concluída'],
    ['Escolher o passeio em Nara','Ana',-1,'Concluída']
  ].forEach(([title,owner,due,status])=>add({kind:'tripTask',parent_id:kyo.id,title,day:day(due),status,data:{owner}}));
  [
    ['card','Passe de viagem',{owner:'Eu',tier:'Premium',lounge:true,guests:2}],
    ['air','Clube de milhas',{owner:'Ana',tier:'Gold',priority:true,bags:2}],
    ['hotel','Clube de hotéis',{owner:'Bia',tier:'Platinum',upgrade:true}]
  ].forEach(([cat,title,data])=>add({kind:'tripPerk',parent_id:kyo.id,cat,title,data}));

  [[0, '14:00', 'move', 'Fly into Kansai, train to Kyoto', 0], [0, '19:00', 'food', 'Ramen near the station', 18], [1, '06:30', 'sight', 'Fushimi Inari at sunrise', 0], [1, '12:00', 'food', 'Nishiki Market lunch', 25], [1, '16:00', 'sight', 'Gion at dusk', 0], [2, '09:00', 'do', 'Pottery class in Kiyomizu', 60], [2, '14:00', 'sight', 'Philosopher’s Path', 0], [3, '08:00', 'sight', 'Arashiyama bamboo grove', 0], [3, '13:00', 'stay', 'Ryokan check-in', 0], [4, '10:00', 'do', 'Day trip to Nara', 15]]
    .forEach(([d, t, c, title, cost]) => add({ kind: 'stop', parent_id: kyo.id, day: day(24 + d), title, cat: c, amount: cost || null, data: { time: t } }));
  [['See the northern lights', 'planned'], ['Learn to throw a pot', 'done', -60], ['Swim in the Amalfi coast', 'dream'], ['Walk part of the Camino', 'dream'], ['Live abroad for a month', 'dream'], ['Kyoto in autumn', 'planned'], ['Run a 10k', 'dream']].forEach(([t, st, d]) => add({ kind: 'bucket', title: t, status: st, day: d ? day(d) : null }));
  const dl = add({ kind: 'tdiary', title: 'Lisbon', day: day(-108), body: 'Custard tarts still warm, yellow trams, the light at six. Walked until my feet gave up.', data: { country: 'Portugal' } }); ['ribeira', 'tr-tram', 'tr-tiles'].forEach(p => pic(dl, p));
  const dsn = add({ kind: 'tdiary', title: 'Sintra', day: day(-106), body: 'A palace in every colour, fog rolling through the trees.', data: { country: 'Portugal' } }); pic(dsn, 'pena');
  const dmx = add({ kind: 'tdiary', title: 'Oaxaca', day: day(-320), body: 'Markets, mezcal and the warmest people. Learned to make tortillas, badly.', data: { country: 'Mexico' } }); pic(dmx, 'dunes'); pic(dmx, 'tr-lemons');
  const visited = ['France', 'Italy', 'Spain', 'United Kingdom', 'Mexico', 'Greece', 'Netherlands', 'Morocco'];
  const wishCountries = ['Japan', 'Iceland', 'Peru', 'New Zealand', 'Norway'];

  // ---------------- Social ----------------
  const ppl = [['Leo', 'partner', 6, null, 'Top L · Shoe 43', 'film cameras, cold brew', null], ['Priya', 'best', 12, null, 'Dress 10 · Ring 6', 'ceramics, matcha', 'me'], ['Nonna', 'family', 45, null, 'Scarf, always', 'her garden, opera', null], ['Mum', 'family', 120, md(5, 14), 'Top M', 'roses, crosswords', null], ['Jordan', 'friend', 200, null, 'Shoe 39', 'climbing, sourdough', null]]
    .map(([t, c, inD, anniv, sizes, likes, p]) => { const b = dayAt(inD); b.setFullYear(1994 - ri(0, 8)); const x = add({ kind: 'person', title: t, cat: c, day: iso(b), data: { sizes, likes, anniv: anniv ? `2015${anniv.slice(4)}` : (c === 'partner' ? `2021-${iso(dayAt(70)).slice(5)}` : null) } }); if (p) pic(x, p); return x; });
  [['Film camera strap', 0, 'birthday', 38, 'bought', 'scarf'], ['Ceramics class voucher', 1, 'birthday', 85, 'idea', 'pottery'], ['Opera tickets', 2, 'holiday', 120, 'idea', null], ['Silk scarf', 2, 'birthday', 65, 'idea', 'scarf'], ['Cookbook', 4, 'birthday', 32, 'given', null], ['Rose bush', 3, 'anniversary', 45, 'idea', 'flowers']]
    .forEach(([t, pi, oc, a, st, p]) => { const g = add({ kind: 'gift', title: t, cat: oc, amount: a, status: st, url: 'https://example.com', data: { person: ppl[pi].id, size: pi === 0 ? 'One size' : '' } }); if (p) pic(g, p); });
  const ev = add({ kind: 'event', title: 'Priya’s 30th dinner', day: day(12), amount: 400, data: { time: '19:30', place: 'Our place', guests: ['Priya', 'Leo', 'Jordan', 'Sam', 'Hana', 'Tomás'], steps: steps(['Send the invites', 'Order the cake', 'Plan the menu', 'Borrow extra chairs', 'Make a playlist'], 2) }, body: 'Long table, candles, a toast at dessert.' }); pic(ev, 'table');
  add({ kind: 'event', title: 'Studio open day', day: day(40), data: { time: '11:00', place: 'The studio', guests: ['Clients', 'Friends'], steps: steps(['Print the posters', 'Hang the work'], 0) } });
  add({ kind: 'conflict', title: 'Cancelled plans, again', day: day(-11), status: 'resolved', body: 'Talked on Sunday. We’ll do a standing Thursday dinner.', data: { person: ppl[0].id, happened: 'Leo cancelled dinner an hour before, second time this month.', felt: 'Hurt, unimportant', theirs: 'Work is crushing him and he felt guilty either way.', need: 'Plans that stick, or more notice' } });
  add({ kind: 'conflict', title: 'Group trip money', day: day(-2), status: 'talking', data: { happened: 'We never settled who paid what in Lisbon.', felt: 'Awkward', theirs: 'They think it evened out.', need: 'A clear tally, without blame' } });

  // ---------------- 13 Knowledge Vault ----------------
  [['Hand-set type in a cafe menu', ['typography', 'design'], 'tr-tiles'], ['A poster that does one thing', ['print', 'design'], 'poster-salt'], ['Email that feels like a letter', ['writing', 'email'], 'poster-orbit'], ['Packaging with a story', ['branding', 'packaging'], 'ceramics']]
    .forEach(([t, tags, p]) => { const x = add({ kind: 'swipe', title: t, data: { tags } }); pic(x, p); });
  [
    ['Como criar um hábito', '**Meu plano para começar**\n- [x] Escolher uma ação simples\n- [x] Definir um horário\n- [ ] Revisar o progresso no domingo\n\nO primeiro passo é facilitar o começo. ==Deixe o material à vista.==\nVeja [[Pequenos passos]] e [[Ambiente de estudo]].', ['hábitos', 'foco'], 'guide', 'summarized', 'Ler uma página depois do café é uma meta pequena que consigo repetir todos os dias.'],
    ['Pequenos passos', 'Uma página por dia ainda é uma página a mais. O importante é voltar amanhã.', ['hábitos'], 'quote', 'captured'],
    ['Ambiente de estudo', 'E se eu deixasse o livro aberto na próxima página? Uma ideia para testar em [[Como criar um hábito]].', ['hábitos', 'estudo'], 'idea', 'bold'],
    ['Revisão de domingo', 'Rever as questões que errei e escolher três assuntos para a semana. Ver [[Plano de estudos]].', ['revisão'], 'note', 'highlighted'],
    ['Plano de estudos', 'Separar as aulas por tema e reservar um bloco para a [[Revisão de domingo]].', ['estudo'], 'reflection', 'bold'],
    ['Grupo de estudos', 'Na quinta, cada pessoa traz uma questão e explica como chegou à resposta.', ['grupo'], 'meeting', 'captured'],
    ['Diário de aprendizagem', 'Hoje consegui explicar um conceito sem olhar as anotações. Quero repetir esse exercício amanhã.', ['estudo'], 'note', 'bold'],
    ['Antes da aula', 'Conferir o tema, separar o material e anotar as dúvidas da última aula.', ['aulas'], 'list', 'highlighted']
  ].forEach(([t, b, tags, noteType, stage, summary], i) => add({ kind: 'zettel', title: t, body: b, created_at: ts(-i * 4), data: { tags, noteType, stage, summary, pinned: i === 0 } }));

  // ---------------- 14 Focus ----------------
  for (let i = 0; i <= 14; i++) { const d = day(-i); if ([0, 6].includes(dayAt(-i).getDay()) && chance(.6)) continue; const k = i === 0 ? 2 : ri(2, 6); for (let j = 0; j < k; j++) add({ kind: 'session', title: ['Juniper logo', 'Portfolio case study', 'Newsletter draft', 'Oakline research', 'UX course'][ri(0, 4)], day: d, num: j % 3 === 2 ? 50 : 25, cat: j % 3 === 2 ? 'deep' : 'pomodoro', created_at: ts(-i, 9 + j) }); }
  [['Scrolled after lunch', 'social', 35, 'A ten-minute walk', -1], ['News rabbit hole', 'news', 25, 'Read one long article instead', -2], ['YouTube “just one more”', 'video', 50, 'Set a timer', -3], ['Checked email 14 times', 'phone', 30, 'Email at 11 and 4 only', -4], ['Online window shopping', 'shopping', 20, 'Add it to the wish list and wait', -5], ['Meeting that could be an email', 'meetings', 45, 'Ask for an agenda', -6]]
    .forEach(([t, c, m, ins, d]) => add({ kind: 'waste', title: t, cat: c, num: m, day: day(d), data: { instead: ins } }));

  // ---------------- Settings ----------------
  const settings = { display_name: 'Maya Torres', theme: 'hub', calm: false, decor: true, sound: true, currency: 'USD', week_start: 1, board_year: null,
    data: { habitsDone, mood, feelings, moodNote, steps: steps2, stepGoal: 8000, energy, themes: { [Y]: { word: 'Rooted', line: 'Fewer, deeper: clients, friendships, habits.' } }, qPlan: { [`${Y}-Q${Math.floor(M / 3) + 1}`]: { focus: 'Ship the portfolio, launch the letter, rest on Sundays', pri: ['Portfolio site live', 'Newsletter issue #2 out', 'Kyoto, fully offline'], done: [] } }, dayNotes: { [day(0)]: 'Call Nonna after lunch. Bring the sketchbook to the café.' }, netWorth, debtMethod: 'snowball', debtExtra: 200,
      mealPlan: { [wk]: plan, [day(mondayOff - 7)]: plan2 }, groceryDone: { [wk]: ['rolled oats', 'honey'] }, macros: { cal: 2000, protein: 120, carbs: 220, fat: 65 }, visited, wishCountries, packed: { [kyo.id]: ['Passport', 'Notebook'] }, resume, pomoMins: 25, textSize: 1 } };
  settings.data.knowledgeTagGroups = [
    { id:'rotina', name:'Hábitos e foco', description:'Ideias para construir uma rotina de estudos.', emoji:'🌱', color:'#D8C9E8', tags:['hábitos','foco'] },
    { id:'estudos', name:'Estudos', description:'Aulas, revisões e anotações em grupo.', emoji:'📚', color:'#C9EEDB', tags:['estudo','aulas','revisão','grupo'] },
    { id:'design', name:'Inspiração visual', description:'Identidade visual, cores e tipografia.', emoji:'🎨', color:'#C8DAFA', tags:['branding','design','typography','packaging','print'] },
    { id:'escrita', name:'Escrita', description:'Referências para escrever e comunicar ideias.', emoji:'✍️', color:'#FFD6BC', tags:['writing','email'] }
  ];
  if (homeShowcase) {
    for (let i = 0; i < 56; i += 2) {
      add({ kind: 'study', day: day(-i), title: 'Sessão de estudo de exemplo', num: [25, 50, 90, 125, 185, 240][(i / 2) % 6] });
    }
    const event = add({ kind: 'event', title: 'Prova de exemplo', day: day(14) });
    const presets = [
      { type: 'study-activity', days: 56, preset: 'my-style' },
      { type: 'knowledge-graph', preset: 'today-focus' },
      { type: 'countdown', recordId: event.id, preset: 'soft-glass' },
      { type: 'upcoming' }, { type: 'reviews' }, { type: 'study-goal' },
      { type: 'habits' }, { type: 'clinical-pearls' }, { type: 'continue-studying' },
      { type: 'projects' }, { type: 'project-spotlight', recordId: items.find(row => row.kind === 'project')?.id },
      { type: 'note', title: 'Nota de exemplo', body: 'Revisar o planejamento da semana.', preset: 'paper' },
      { type: 'quote', title: 'Citação de exemplo', body: 'Um dia de cada vez.', preset: 'editorial' },
      { type: 'checklist', title: 'Checklist de exemplo', items: [{ text: 'Separar o material de estudo', done: false }] },
      { type: 'links', title: 'Links de exemplo', links: [{ label: 'Calendário do HUB', href: '#/plan?tab=month' }] },
    ];
    settings.data.homeStudioWidgets = presets.map(widget => ({
      ...widget, id: `showcase-${widget.type}`, individualPreset: Boolean(widget.preset),
    }));
  }
  void lis; void news; void bloom; void port;
  oak.data.bento = {fixedRows:true,cells:[
    {id:'oak-ideas',type:'ideas',x:1,y:1,w:12,h:12},
    {id:'oak-progress',type:'progress',x:1,y:13,w:4,h:4},
    {id:'oak-tasks',type:'tasks',x:5,y:13,w:8,h:4},
  ]};
  for(const [cat,title,body,images] of [
    ['Ideia','Criar uma série de embalagens sazonais'],
    ['Melhoria','Dar mais destaque à origem dos grãos'],
    ['Inspiração','Referências para a identidade visual',null,['ceramics','ribeira','flowers']],
    ['Problema','As versões de teste precisam de mais contraste'],
    ['Futuro','Explorar um kit de degustação'],
    ['Anotação','Pontos para a próxima revisão','Conferir a paleta\nPesquisar papéis\nRevisar as ilustrações'],
  ]){
    const idea=add({kind:'projectIdea',title,cat,body,parent_id:oak.id,data:{project:oak.id}});
    images?.forEach(name=>pic(idea,name));
  }
  // Append demo documents without changing the IDs of existing records.
  add({ kind: 'document', title: 'Passaporte', cat: 'identity', day: day(37), body: 'Original na pasta de viagem.' });
  add({ kind: 'document', title: 'CRM', cat: 'health', body: 'Registro profissional e dados de consulta.', data: {
    template: 'crm', issuer: 'CRM-SP', status: 'Informação cadastrada', cardColor: '#DDE8F7',
    fields: { holder: 'Dra. Mariana Alves', number: 'CRM-SP 123456', issuer: 'CRM-SP', uf: 'São Paulo', status: 'Ativa', rqe: 'RQE 45821', url: 'https://www.crmsp.org.br' }
  } });
  add({ kind: 'document', title: 'Carteira de vacinação', cat: 'health' });
  add({ kind: 'document', title: 'Contrato de aluguel', cat: 'home', day: day(240) });
  add({ kind: 'document', title: 'Seguro do carro', cat: 'car', day: day(115) });
  add({ kind: 'document', title: 'Garantia do notebook', cat: 'warranty', day: day(310), data: { reference: 'SN 7F3K-22' } });
  for (const [cat, title, body, code] of [
    ['flight', 'Voo para Kansai', 'Apresente o cartão de embarque no terminal 1.', 'KIX72A'],
    ['stay', 'Ryokan em Kyoto', 'Entrada a partir das 13h. Deixe as malas na recepção.', 'KY042'],
    ['stay', 'Chaves da hospedagem', 'O cofre fica ao lado da porta de entrada.'],
    ['insurance', 'Seguro internacional', 'Consulte a apólice antes de ligar para a assistência.'],
    ['ticket', 'Oficina de cerâmica', 'Chegue 15 minutos antes da aula.', 'ART92'],
    ['identity', 'Cópia do passaporte', 'Página de identificação.'],
  ]) add({ kind: 'tripDoc', parent_id: kyo.id, cat, title, body, data: { code, private: cat === 'identity' } });
  items.find(x => x.kind === 'stop' && x.parent_id === kyo.id).data.code = 'KIX72A';
  const garden = add({kind:'memoryPlace',parent_id:kyo.id,title:'Jardim Botânico de Kyoto',day:day(25),data:{lat:35.0486,lng:135.7637}});
  const studio = add({kind:'memoryPlace',parent_id:kyo.id,title:'Kiyomizu',day:day(26),data:{lat:34.9955,lng:135.779}});
  for (const [place,author,image,body] of [[garden,'Maya','flowers','As flores do jardim'],[studio,'Leo','ceramics','Aula de cerâmica']]) {
    const album = add({kind:'memoryAlbum',parent_id:place.id,day:place.day,body,data:{author}});
    pic(album,image);
    const photo = photos.at(-1);
    photo.path = photo.thumb;
    photo.day = album.day;
  }
  lis.data.zone = 'Europe/Lisbon';
  kyo.data.zone = 'Asia/Tokyo';
  for (const [passenger,title,from,zone,time,arrival,legs] of [
    ['Maya','JL 60','LAX','America/Los_Angeles','14:00','18:10',1],
    ['Leo','EK 316','DXB','Asia/Dubai','23:30','14:15',1],
    ['Priya','SQ 618','SIN','Asia/Singapore','23:55','07:25',1],
    ['Jo','QR 802','DOH','Asia/Qatar','20:10','16:05',2]
  ]) add({kind:'flight',parent_id:kyo.id,title,day:day(23),data:{passenger,from,to:'KIX',zone,time,arrivalDay:day(24),arrival,arrivalZone:'Asia/Tokyo',legs}});
  const party = add({kind:'celebration', title:'Formatura', cat:'Formatura', day:day(30), status:'Planejamento', amount:8500, data:{venue:'Jardim das Acácias',time:'20:00',capacity:60,endDay:day(32),
    dayOps:{[day(30)]:{
      tasks:[{id:'som',title:'Testar o som antes do jantar',done:true},{id:'quartos',title:'Separar as chaves dos quartos'}],
      kit:[{id:'cabos',title:'Carregadores',done:true},{id:'costura',title:'Kit de costura'},{id:'lencos',title:'Lenços de papel'}],
      issues:[{id:'luz',title:'Iluminação da varanda',time:'18:30',solution:'Lâmpada substituída',done:true}]
    }}}});
  const entry = (kind,title,status,data={},extra={}) => add({kind,title,status,data,parent_id:party.id,...extra});
  entry('partyTask','Escolher as flores','Concluída',{owner:'Bia',priority:'Baixa'},{day:day(-4),body:'Escolher as cores dos arranjos com a floricultura.'});
  entry('partyTask','Confirmar o cardápio','Em andamento',{owner:'Marina',priority:'Alta'},{day:day(2),body:'Revisar as opções vegetarianas e confirmar as restrições com o buffet.'});
  entry('partyTask','Imprimir os cartões de mesa','A fazer',{owner:'Bia',priority:'Média'},{day:day(7),body:'Conferir os nomes e a numeração das mesas antes de enviar à gráfica.'});
  const suite=entry('partyRoom','Suíte da varanda',null,{capacity:2},{body:'1 cama de casal'});
  const gardenRoom=entry('partyRoom','Quarto do jardim',null,{capacity:3},{body:'3 camas de solteiro'});
  for (const [title,roomId,group] of [['Clara Lima',suite.id,'Família'],['Lucas Lima',suite.id,'Família'],['Ana Reis',gardenRoom.id,'Amigos'],['Caio Luz','','Amigos']]) entry('partyGuest',title,roomId?'Confirmado':'Pendente',{roomId,group});
  entry('partyVendor','Flor de Maio','Contratado',{service:'Decoração',arrival:'14:00'});
  entry('partyCost','Reserva do salão','Pago',{},{day:day(-14),amount:2000,cat:'Espaço'});
  entry('partyCost','Arranjos das mesas','Em aberto',{supplier:'Flor de Maio'},{day:day(4),amount:850,cat:'Decoração'});
  entry('partyCost','Jantar','Em aberto',{},{day:day(15),amount:3500,cat:'Buffet'});
  entry('partyMenu','Risoto de cogumelos',null,{diet:'Vegetariano'},{cat:'Principal'});
  entry('partyDesign','Rosas e luzes quentes',null,{color:'#f3abc3'},{body:'Arranjos baixos com velas nas mesas.'});
  entry('partyInvite','Convite para o baile','Rascunho',{group:'Família'},{body:'Vamos celebrar a formatura juntos? Confirme sua presença até a próxima semana.'});
  entry('partySlot','Jantar de abertura','Prevista',{time:'20:00',endTime:'23:00'});
  entry('partySlot','Encontro com a família','Prevista',{time:'23:00',endTime:'00:30'});
  entry('partySlot','Colação de grau','Prevista',{scheduleDate:day(31),time:'19:00',endTime:'21:00'});
  for(const [time,title] of [['20:00','Recepção'],['21:00','Brinde dos formandos'],['21:30','Jantar'],['23:00','Pista de dança']]) entry('partySlot',title,'Prevista',{time,scheduleDate:day(32)});
  const birthdayLunch = add({kind:'celebration', title:'Almoço de aniversário', cat:'Aniversário', day:day(52), status:'Planejamento', data:{time:'12:30',venue:'Casa da família'}});
  for (const [event, image] of [[party, 'flowers'], [birthdayLunch, 'ceramics']]) {
    pic(event, image);
    const cover = photos.at(-1);
    cover.path = cover.thumb;
  }
  add({kind:'cnote', title:'Revisão da aula', day:day(-1), body:'Conceitos principais e objetivos da aula.', data:{format:'faart',discipline:'Resumo de exemplo',tags:['revisão'],takeaways:'Retomar as dúvidas na próxima sessão.'}});
  return { items, photos, settings };
}
