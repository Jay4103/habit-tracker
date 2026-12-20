// Shared helpers, drag support and the layout preview's sample data (kept in memory only).

export const $ = s => document.querySelector(s);
export const pad = n => String(n).padStart(2, '0');
export const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = k => { const [y, m, d] = k.split('-'); return new Date(y, m - 1, d); };
export const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const uid = () => Math.random().toString(36).slice(2, 9);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const snap = (m, s = 15) => Math.round(m / s) * s;
export const fmtTime = m => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ':' + pad(mm) : ''}${h < 12 ? 'am' : 'pm'}`; };
export const fmtNum = n => n >= 1000 ? +(n / 1000).toFixed(1) + 'k' : +(+n).toFixed(1);
export const planYear = d => d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear();

// ---- habits and scoring ----
export const GOOD = 0.75; // a day "counts" at 75% of goals or better
export const level = s => s == null ? '' : s >= 1 ? 'l4' : s >= GOOD ? 'l3' : s >= .5 ? 'l2' : s > 0 ? 'l1' : '';
export const hit = (v, h) => Math.min(1, (v || 0) / h.goal);
export function score(vals, habits, only) {
  if (!vals) return null;
  const hs = only ? habits.filter(h => h.id === only) : habits;
  return hs.length ? hs.reduce((s, h) => s + hit(vals[h.id], h), 0) / hs.length : 0;
}
export function streaks(days, habits, only, year, today) {
  const ok = d => (score(days[key(d)], habits, only) ?? 0) >= GOOD;
  const end = year < today.getFullYear() ? new Date(year, 11, 31) : midnight(today);
  let best = 0, run = 0, done = 0, cur = 0;
  for (let d = new Date(year, 0, 1); d <= end; d = addDays(d, 1)) { run = ok(d) ? run + 1 : 0; best = Math.max(best, run); done += ok(d); }
  for (let d = ok(end) ? new Date(end) : addDays(end, -1); d.getFullYear() === year && ok(d); d = addDays(d, -1)) cur++;
  return { cur, best, done };
}

// ---- brain dump: one line -> plan item (has a day or time) or to-do ----
const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export function parseLine(line, now) {
  const t0 = midnight(now);
  let s = ' ' + line.trim() + ' ', date = null, start = null;
  s = s.replace(/\s(?:at\s)?(\d{1,2})(?::(\d{2}))?\s?(am|pm)(?=\W)/i, (_, h, m, ap) => { start = (h % 12 + (/pm/i.test(ap) ? 12 : 0)) * 60 + (+m || 0); return ' '; });
  if (start == null) s = s.replace(/\s(?:at\s)?([01]?\d|2[0-3]):([0-5]\d)(?=\W)/, (_, h, m) => { start = h * 60 + +m; return ' '; });
  s = s.replace(/\s(today|tonight|tomorrow|tmrw)(?=\W)/i, (_, w) => { date = addDays(t0, /^to(day|night)/i.test(w) ? 0 : 1); return ' '; });
  if (!date) s = s.replace(/\s(?:on\s)?(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?(?=\W)/i, (_, w) => { date = addDays(t0, (WD.indexOf(w.slice(0, 3).toLowerCase()) - t0.getDay() + 7) % 7); return ' '; });
  if (start != null && !date) date = t0;
  if (date && start == null) start = 540;
  const t = s.replace(/\s+/g, ' ').trim();
  return { t: t ? t[0].toUpperCase() + t.slice(1) : 'Untitled', date: date && key(date), start };
}

// ---- fixed lists ----
export const ACTS = [
  { t: 'Gym', c: '#2f7bff', d: 60 }, { t: 'Run', c: '#4fd1ff', d: 30 }, { t: 'Walk', c: '#6ea8ff', d: 30 },
  { t: 'Read', c: '#8cc8ff', d: 30 }, { t: 'Study', c: '#5b8cff', d: 60 }, { t: 'Meditate', c: '#a5b4ff', d: 15 },
  { t: 'Deep work', c: '#1f6feb', d: 90 }, { t: 'Chores', c: '#3a5bd9', d: 30 },
];
// Fixed schedule, the same every week: the blocks in FIXED stay empty on work days.
// Empty by default. To block out your own hours, list your work days in WORK.days (0 = Sunday ... 6 = Saturday)
// and set the times in minutes after midnight.
export const WORK = { days: [], start: 540, end: 1020 };
export const COOK = { start: 1080, end: 1140 };
export const FIXED = [{ t: 'Work', start: WORK.start, end: WORK.end }, { t: 'Dinner', start: COOK.start, end: COOK.end }];

// Public holidays for a year, by date key, e.g. { '2027-01-01': "New Year's Day" }. Add your region's here.
export const holidays = y => ({});
// Time off: [first day, last day, label], both days included. No work and nothing fixed on these days.
export const TIME_OFF = [];
export const inTimeOff = k => k != null && TIME_OFF.some(([a, b]) => k >= a && k <= b);
export const holidayOf = k => k == null ? null : holidays(+k.slice(0, 4))[k] ?? TIME_OFF.find(([a, b]) => k >= a && k <= b)?.[2] ?? null;
export const isWorkDay = k => k != null && WORK.days.includes(parseKey(k).getDay()) && !holidayOf(k);
export const fixedOn = k => isWorkDay(k) ? FIXED : [];
// Keep a plan item out of fixed blocks: just before the block if it sits in its first half and fits there (after 6am), else just after it.
export function fitWork(k, start, dur) {
  const F = fixedOn(k), clash = x => F.find(f => x < f.end && x + dur > f.start);
  for (let b = clash(start), n = 0; b && n <= F.length; b = clash(start), n++) {
    const before = b.start - dur;
    start = start + dur / 2 < (b.start + b.end) / 2 && before >= 360 && !clash(before) ? before : b.end;
  }
  return start;
}
export const col = t => ACTS.find(a => a.t === t)?.c || '#2f7bff';
export const HABIT_PRESETS = [
  { name: 'Meditate', unit: 'min', goal: 10, step: 5, icon: 'leaf' },
  { name: 'Steps', unit: 'steps', goal: 8000, step: 1000, icon: 'bolt' },
  { name: 'No sugar', unit: 'day', goal: 1, step: 1, icon: 'check' },
  { name: 'Journal', unit: 'entry', goal: 1, step: 1, icon: 'book' },
  { name: 'Stretch', unit: 'min', goal: 10, step: 5, icon: 'leaf' },
];
export const WORDS = ['Steady', 'Strong', 'Calm', 'Focus', 'Brave', 'Grow', 'Bold', 'Kind'];
export const CATS = {
  Health: { c: '#2f7bff', g: ['Run a half marathon', 'Gym 4 times a week', 'Sleep 8 hours a night', 'Cook at home more'], s: ['Buy running shoes', 'Run 3 times a week', 'First 10K race', 'Join a gym', 'Meal prep Sundays', 'Track sleep'] },
  Money: { c: '#4fd1ff', g: ['Build an emergency fund', 'Track every expense', 'Save for a trip', 'Pay off a loan'], s: ['Set a monthly budget', 'Track every expense', 'Auto-save each payday', 'Cut one subscription'] },
  Career: { c: '#7aa2ff', g: ['Learn a new skill', 'Get promoted', 'Build a side project', 'Grow my network'], s: ['Pick a course', 'One hour a day', 'Ship a first version', 'Ask for feedback'] },
  Learning: { c: '#8cc8ff', g: ['Read 24 books', 'Learn to code', 'Finish a course', 'Learn a language'], s: ['Make a book list', '20 pages a day', 'Join a class', 'Practice daily'] },
  Travel: { c: '#5b8cff', g: ['Visit 3 new cities', 'One trip abroad', 'Weekend trek', 'Road trip with friends'], s: ['Pick the places', 'Set a budget', 'Book tickets', 'Plan the days'] },
  Family: { c: '#a5b4ff', g: ['Plan a family trip', 'More time with friends', 'Visit grandparents', 'Weekend outing'], s: ['Set a fixed day', 'Put it in the week plan', 'Plan the first one'] },
};

// ---- goals map placement (x, y are fractions of the map) ----
const SLOTS = [-150, -30, 30, 150, -90, 90, 180, 0].map(a => a * Math.PI / 180);
export function placeGoal(G, t, cat) {
  const k = G.filter(g => !g.parent).length, a = SLOTS[k % 8] + Math.floor(k / 8) * 0.3;
  const g = { id: uid(), t, cat, parent: null, x: clamp(.5 + Math.cos(a) * .3, .16, .84), y: clamp(.5 + Math.sin(a) * .28, .1, .9) };
  G.push(g); return g;
}
export function placeStep(G, g, t, done = false) {
  const j = G.filter(s => s.parent === g.id).length, a = (Math.atan2(g.y - .5, g.x - .5) || 0) + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * .6;
  const s = { id: uid(), t, parent: g.id, done, x: clamp(g.x + Math.cos(a) * .17, .1, .9), y: clamp(g.y + Math.sin(a) * .25, .07, .93) };
  G.push(s); return s;
}

// ---- sample data for the layout preview ----
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function sample(now) {
  const r = rng(7), t0 = midnight(now), y0 = new Date(t0.getFullYear(), 0, 1), days = {};
  const habits = [
    { id: 'water', name: 'Water', unit: 'glasses', goal: 8, step: 1, icon: 'drop' },
    { id: 'sleep', name: 'Sleep', unit: 'hours', goal: 7.5, step: 0.5, icon: 'moon' },
    { id: 'move', name: 'Move', unit: 'min', goal: 30, step: 10, icon: 'bolt' },
    { id: 'read', name: 'Read', unit: 'min', goal: 30, step: 10, icon: 'book' },
  ];
  for (let d = new Date(y0); d < t0; d = addDays(d, 1)) {
    const p = 0.3 + 0.55 * (d - y0) / 3.2e10; // gets more consistent through the year
    if (r() < 0.06) continue;
    days[key(d)] = Object.fromEntries(habits.map(h => [h.id, Math.round(h.goal * (r() < p ? 0.85 + r() * 0.3 : r() * 0.75) / h.step) * h.step]));
  }
  days[key(t0)] = { water: 5, sleep: 7, move: 20, read: 0 };
  const wd = (t0.getDay() + 6) % 7; // Monday = 0
  const I = (t, n, h, m, dur, done = false) => ({ id: uid(), t, date: n == null ? null : key(addDays(t0, n)), start: h == null ? null : h * 60 + m, dur, done });
  // sample week around the fixed blocks: a few plans each day
  const plan = [
    [['Run', 6, 0, 30], ['Gym', 15, 45, 60], ['Study', 20, 0, 60], ['Read', 21, 15, 30]],
    [['Meditate', 6, 15, 15], ['Walk', 15, 45, 30], ['Deep work', 20, 0, 60], ['Read', 21, 15, 30]],
    [['Run', 6, 0, 30], ['Gym', 15, 45, 60], ['Study', 20, 0, 60], ['Read', 21, 15, 30]],
    [['Meditate', 6, 15, 15], ['Chores', 15, 45, 30], ['Deep work', 20, 0, 60], ['Read', 21, 15, 30]],
    [['Run', 6, 0, 30], ['Gym', 15, 45, 60], ['Walk', 20, 0, 30], ['Read', 21, 15, 30]],
    [['Long run', 7, 30, 90], ['Farmers market', 10, 0, 90], ['Chores', 14, 0, 60], ['Read', 21, 0, 30]],
    [['Walk', 8, 0, 30], ['Study', 10, 0, 60], ['Gym', 17, 0, 60], ['Read', 21, 0, 30]],
  ];
  const items = [I('Buy running shoes', null, null, 0, 30), I('Renew gym pass', null, null, 0, 30), I('Plan weekend trek', null, null, 0, 30)];
  const nowMin = now.getHours() * 60 + now.getMinutes();
  plan.forEach((day, j) => day.forEach(([t, h, m, dur]) => { const n = j - wd; items.push(I(t, n, h, m, dur, n < 0 || (n === 0 && h * 60 + m + dur <= nowMin))); }));
  const G = [];
  const g1 = placeGoal(G, 'Run a half marathon', 'Health');
  placeStep(G, g1, 'Buy running shoes', true); placeStep(G, g1, 'Run 3 times a week', true); placeStep(G, g1, 'First 10K race');
  const g2 = placeGoal(G, 'Read 24 books', 'Learning');
  placeStep(G, g2, 'Make a book list', true); placeStep(G, g2, '20 pages a day');
  placeGoal(G, 'Learn a new skill', 'Career');
  placeStep(G, placeGoal(G, 'Build an emergency fund', 'Money'), 'Track every expense', true);
  return { name: '', word: 'Steady', habits, days, items: items.filter(i => !inTimeOff(i.date)), goals: G, dump: '' };
}
export const S = sample(new Date());

// ---- icons (inline SVG, stroke) ----
const ICON = {
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  book: '<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h13"/>',
  leaf: '<path d="M5 20c0-9 6-15 15-15 0 9-6 15-15 15zM5 20l7-7"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  rise: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 4v4M5 9l1.5 1.5M19 9l-1.5 1.5M9 6l3-2 3 2"/>',
  grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>',
};
export const icon = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ICON.check}</svg>`;

// ---- toast and dialog ----
let tt;
export function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); }
export function openDlg(html, act) {
  const d = $('#dlg');
  d.innerHTML = html;
  d.onclick = e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a, b); else if (e.target === d) d.close(); };
  if (!d.open) d.showModal();
}
export const closeDlg = () => $('#dlg').close();

// Add dialog: everything is a button except an optional custom name.
export function addDialog(o, onAdd) {
  const s = { t: o.t || 'Gym', custom: '', when: o.when || 'today', start: o.start ?? 540, dur: o.dur || ACTS.find(a => a.t === o.t)?.d || 60 };
  const chip = (a, v, label, on, off) => `<button type="button" class="chip${on ? ' on' : ''}" data-a="${a}" data-v="${esc(v)}"${off ? ' disabled' : ''}>${esc(label)}</button>`;
  const dateKey = () => o.date || (s.when === 'todo' ? null : key(addDays(midnight(new Date()), s.when === 'tomorrow' ? 1 : 0)));
  const draw = () => {
    const timed = o.date || s.when !== 'todo', F = fixedOn(dateKey());
    for (let b; (b = F.find(f => s.start >= f.start && s.start < f.end));) s.start = b.end;
    openDlg(`<div class="dl"><h2>${esc(o.title || 'Add to your plan')}</h2>
      <div><h3>What</h3><div class="chips">${[...ACTS.map(a => a.t), 'Custom'].map(t => chip('t', t, t, s.t === t)).join('')}</div>
        ${s.t === 'Custom' ? `<input type="text" id="dCustom" maxlength="40" placeholder="Name it" value="${esc(s.custom)}">` : ''}</div>
      ${o.date ? `<p class="mute">${esc(o.dateLabel)}</p>` : `<div><h3>When</h3><div class="chips">${[['today', 'Today'], ['tomorrow', 'Tomorrow'], ['todo', 'To-do list']].map(([v, l]) => chip('when', v, l, s.when === v)).join('')}</div></div>`}
      ${timed ? `<div><h3>Start time</h3><div class="hours">${Array.from({ length: 17 }, (_, i) => chip('h', (i + 6) * 60, fmtTime((i + 6) * 60), Math.floor(s.start / 60) === i + 6, F.some(f => (i + 6) * 60 >= f.start && (i + 7) * 60 <= f.end))).join('')}</div>
        ${F.length ? `<p class="mute small" style="margin-top:8px">${F.map(f => `${f.t} ${fmtTime(f.start)} – ${fmtTime(f.end)}`).join(' and ')} are fixed, so those hours are greyed out.</p>` : ''}
        <div class="chips" style="margin-top:8px">${chip('m', 0, ':00', s.start % 60 === 0)}${chip('m', 30, ':30', s.start % 60 === 30)}</div></div>
      <div><h3>How long</h3><div class="chips">${[15, 30, 60, 90, 120].map(d => chip('dur', d, d < 60 ? d + ' min' : d / 60 + ' h', s.dur === d)).join('')}</div></div>` : ''}
      <div class="foot"><button type="button" class="btn ghost" data-a="x">Cancel</button><button type="button" class="btn" data-a="ok">Add</button></div></div>`, (a, b) => {
      const v = b.dataset.v;
      if (a === 't') { s.t = v; s.dur = ACTS.find(x => x.t === v)?.d || s.dur; }
      else if (a === 'when') s.when = v;
      else if (a === 'h') s.start = +v + s.start % 60;
      else if (a === 'm') s.start = s.start - s.start % 60 + +v;
      else if (a === 'dur') s.dur = +v;
      else if (a === 'x') return closeDlg();
      else if (a === 'ok') {
        const t = s.t === 'Custom' ? s.custom.trim() : s.t;
        if (!t) return toast('Give it a name first');
        closeDlg();
        const date = dateKey();
        return onAdd({ id: uid(), t, date, start: date ? fitWork(date, s.start, s.dur) : null, dur: s.dur, done: false });
      }
      draw();
    });
    $('#dlg').oninput = e => { if (e.target.id === 'dCustom') s.custom = e.target.value; };
    if (s.t === 'Custom') $('#dCustom').focus();
  };
  draw();
}

// ---- drag and drop (pointer events, so it works with touch) ----
const eat = e => { e.stopPropagation(); e.preventDefault(); };
export function noClick() { addEventListener('click', eat, true); setTimeout(() => removeEventListener('click', eat, true), 0); }
// Drag `sel` elements inside root; a ghost follows the pointer, [data-drop] zones light up.
// Touch drags only start on a [data-grip] handle so the page can still scroll.
export function dragger(root, sel, onDrop) {
  root._dd = [sel, onDrop];
  if (root._ddOn) return;
  root._ddOn = 1;
  root.addEventListener('pointerdown', e => {
    const [sel, onDrop] = root._dd, src = e.target.closest(sel);
    if (!src || e.button > 0 || !root.contains(src)) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('[data-grip]')) return;
    if (e.target.closest('button:not([data-grip]),input,textarea')) return;
    const x0 = e.clientX, y0 = e.clientY, host = src.closest('dialog') || document.body;
    let g, r, over;
    const move = ev => {
      if (!g) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        r = src.getBoundingClientRect();
        g = src.cloneNode(true); g.classList.add('drag-ghost'); g.style.width = r.width + 'px';
        host.append(g); src.classList.add('lifting'); document.body.classList.add('dragging');
      }
      g.style.transform = `translate(${r.left + ev.clientX - x0}px,${r.top + ev.clientY - y0}px)`;
      const z = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]');
      if (z !== over) { over?.classList.remove('over'); (over = z)?.classList.add('over'); }
    };
    const end = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      if (!g) return;
      g.remove(); src.classList.remove('lifting'); over?.classList.remove('over'); document.body.classList.remove('dragging'); noClick();
      if (ev.type === 'pointerup') onDrop(src, document.elementFromPoint(ev.clientX, ev.clientY), ev);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  });
}


// Today's plan lanes. On work days they follow the fixed blocks: before work, (work), after work, (dinner), evening.
export const LANES = [['morning', 'Morning', 480, 'rise'], ['afternoon', 'Afternoon', 780, 'sun'], ['evening', 'Evening', 1080, 'moon']];
export const WORK_LANES = [['before', 'Before work', null, 'rise'], ['after', 'After work', WORK.end, 'sun'], ['evening', 'Evening', COOK.end, 'moon']];
export const lanesFor = k => isWorkDay(k) ? WORK_LANES : LANES;
export const laneOf = (m, k) => isWorkDay(k) ? (m < WORK.start ? 'before' : m < COOK.start ? 'after' : 'evening') : m < 720 ? 'morning' : m < 1020 ? 'afternoon' : 'evening';
// dropping into "Before work" places the item so it ends when work starts
export const laneStart = (L, k, dur) => fitWork(k, L[2] ?? Math.max(300, WORK.start - dur), dur);
// one thought a day, picked by date (original lines, cycle every 60 days)
export const THOUGHTS = [
  "Small steps, taken every day, still get you there.",
  "You don't need a perfect day. You need a day you showed up for.",
  "The glass fills one sip at a time.",
  "Be the person who keeps the promise you made this morning.",
  "Progress is quiet. Keep going anyway.",
  "Tired is fine. Quitting is optional.",
  "Today counts, even if nobody sees it.",
  "Your future self is built from what you repeat.",
  "Start small. Start now. Adjust later.",
  "One good choice makes the next one easier.",
  "The routine carries you when the mood doesn't.",
  "A missed day is a pause, not a reset.",
  "Make it easy to begin and hard to skip.",
  "Ten minutes still moves the needle.",
  "Rest is part of the plan, not a break from it.",
  "Do one useful thing, then another.",
  "Consistency beats intensity, every single time.",
  "You are one habit away from a different year.",
  "Show up first. Motivation catches up.",
  "The work you do after work shapes who you become.",
  "Hard days build the strength easy days need.",
  "Keep the streak alive, even with the smallest version.",
  "Focus on today's square. The year fills itself.",
  "Win the morning, own the evening.",
  "Be patient with the results and strict with the routine.",
  "Every small win is proof you can do the next one.",
  "Clear your head, then clear your list.",
  "Slow progress is still progress.",
  "You've done hard things before. This is another one.",
  "Comparison steals energy. Spend yours on your own path.",
  "Drink the water. Read the page. Take the walk.",
  "A calm mind makes better choices.",
  "A planned evening is a protected evening.",
  "Strong habits make busy days lighter.",
  "Nothing changes until something small does.",
  "Sleep well tonight. Tomorrow you will thank you.",
  "Your goals are reached on ordinary days.",
  "Steady beats fast when the road is long.",
  "Effort you repeat becomes the person you are.",
  "The best time to move is the first free minute you get.",
  "Be proud of how far this year has brought you.",
  "Less scrolling, more doing.",
  "Today's effort is tomorrow's normal.",
  "Keep promises to yourself the way you keep them to others.",
  "Small gains, stacked daily, become big changes.",
  "You don't have to feel ready to begin.",
  "Finish the day with one thing done well.",
  "Health is the habit that makes every other habit possible.",
  "Let today be one more brick in what you're building.",
  "When it feels slow, look back at the squares you've lit.",
  "Showing up on bad days is what makes good days possible.",
  "A short walk can reset a long day.",
  "Learn something small today. It adds up.",
  "Your pace is yours. Keep it steady.",
  "Make your evening count after a full day of work.",
  "Hold your goals tightly and your plans loosely.",
  "Notice one thing that went right today.",
  "Energy follows action. Start moving.",
  "Be a little kinder to yourself than yesterday, and a little braver too.",
  "Every square you light today is one your future self will see."
];
