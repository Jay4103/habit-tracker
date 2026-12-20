// Router + Today page + settings dialog.
import { $, S, key, parseKey, midnight, addDays, uid, esc, clamp, fmtTime, fmtNum, hit, score, level, fixedOn, holidayOf, fitWork, parseLine, col, icon, toast, openDlg, closeDlg, addDialog, dragger, HABIT_PRESETS, WORDS, THOUGHTS, lanesFor, laneOf, laneStart } from './lib.js';
import { renderWeek } from './week.js';
import { renderGoals } from './goals.js';
import { renderInsights } from './insights.js';

const moveIn = (arr, id, toId) => { const i = arr.findIndex(x => x.id === id), j = arr.findIndex(x => x.id === toId); if (i < 0 || j < 0) return; arr.splice(j, 0, arr.splice(i, 1)[0]); };
const dur = d => d < 60 ? d + ' min' : (d / 60) + ' h';

// Picture per habit icon, drawn in a 60×80 box: [outline path, top y, bottom y] so the fill rises inside it.
const SHAPE = {
  drop: ['M8 8h44l-5 62a6 6 0 0 1-6 6H19a6 6 0 0 1-6-6z', 8, 76], // glass
  moon: ['M42 19A26 26 0 1 0 42 65A24 24 0 0 1 42 19Z', 16, 68],
  bolt: ['M36 4 10 46h18l-6 30 28-42H32z', 4, 76],
  book: ['M30 20c-7-6-17-7-26-4v52c9-3 19-2 26 4zM30 20c7-6 17-7 26-4v52c-9-3-19-2-26 4z', 16, 76],
  leaf: ['M10 70C10 34 30 12 54 8c0 34-16 58-44 62z', 8, 70],
  check: ['M30 14a26 26 0 1 1 0 52a26 26 0 1 1 0-52z', 14, 66],
};
function vis(h, f) {
  const [d, top, bot] = SHAPE[h.icon] || SHAPE.check, y = bot - Math.min(f, 1) * (bot - top), id = 'v' + h.id;
  const fill = f <= 0 ? '' : h.icon === 'drop' ? `<path class="wave" d="M0 ${y}q7.5-4 15 0t15 0t15 0t15 0t15 0t15 0V80H0z" fill="url(#g${id})"/>` : `<rect y="${y}" width="60" height="80" fill="url(#g${id})"/>`;
  return `<svg class="vis${f >= 1 ? ' full' : ''}" viewBox="0 0 60 80" aria-hidden="true"><defs><clipPath id="c${id}"><path d="${d}"/></clipPath><linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cc8ff"/><stop offset="1" stop-color="#2f7bff"/></linearGradient></defs>
    <g clip-path="url(#c${id})"><rect width="60" height="80" fill="rgba(255,255,255,.1)"/>${fill}</g>
    <path d="${d}" fill="none" stroke="${f >= 1 ? '#8cc4ff' : 'rgba(140,196,255,.75)'}" stroke-width="2" stroke-linejoin="round"/>${h.icon === 'drop' ? '<path d="M16 16l3 50" stroke="#ffffff26" stroke-width="3" stroke-linecap="round"/>' : ''}</svg>`;
}

function habitCard(h, vals, t0) {
  const v = vals[h.id] || 0, f = hit(v, h), n = Math.round(h.goal / h.step);
  const dots = n <= 10 ? `<div class="dots">${Array.from({ length: n }, (_, k) => { const dv = +((k + 1) * h.step).toFixed(2); return `<button class="dot${dv <= v ? ' on' : ''}" data-a="set" data-h="${h.id}" data-v="${dv}" aria-label="Set ${esc(h.name)} to ${dv}"></button>`; }).join('')}</div>` : '';
  const bars = Array.from({ length: 7 }, (_, i) => { const d = addDays(t0, i - 6), x = S.days[key(d)]?.[h.id] || 0, p = hit(x, h); return `<i class="${i === 6 ? 't' : p >= 1 ? 'f' : ''}" style="height:${Math.max(8, p * 100)}%" title="${d.toLocaleString('en', { weekday: 'short' })}: ${fmtNum(x)}"></i>`; }).join('');
  return `<article class="card habit" data-id="${h.id}" data-drop="habit">
    <div class="hh">${icon(h.icon)}<b>${esc(h.name)}</b><span class="grip" data-grip aria-label="Drag to reorder">${icon('grip', 18)}</span></div>
    <div class="hm"><button class="visbtn" data-a="inc" data-h="${h.id}" title="Tap to add ${fmtNum(h.step)}" aria-label="Add ${fmtNum(h.step)} to ${esc(h.name)}">${vis(h, f)}</button>
      <div class="hv"><b>${fmtNum(v)}<small> / ${fmtNum(h.goal)}</small></b><span>${esc(h.unit)} · ${Math.round(f * 100)}%</span></div></div>
    ${dots}
    <div class="mini" aria-label="Last 7 days">${bars}</div>
  </article>`;
}

const itemRow = i => `<li class="item${i.done ? ' done' : ''}" data-id="${i.id}" style="--c:${col(i.t)}">
  <button class="chk" data-a="done" data-id="${i.id}" aria-label="${i.done ? 'Mark not done' : 'Mark done'}">${icon('check', 18)}</button>
  <div><b>${esc(i.t)}</b>${i.start != null ? `<small>${fmtTime(i.start)} · ${dur(i.dur)}</small>` : ''}</div>
  <span class="grip" data-grip aria-label="Drag">${icon('grip', 18)}</span></li>`;

function renderToday(sec) {
  const now = new Date(), t0 = midnight(now), tk = key(t0), hr = now.getHours();
  const vals = S.days[tk] ||= {};
  $('#tDay').textContent = now.getDate();
  $('#tMon').textContent = now.toLocaleString('en', { month: 'short' });
  $('#tWd').textContent = now.toLocaleString('en', { weekday: 'long' });
  $('#tHello').textContent = `Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}${S.name ? ', ' + S.name : ''}.`;
  const todays = S.items.filter(i => i.date === tk && i.start != null).sort((a, b) => a.start - b.start);
  $('#tThought').textContent = THOUGHTS[Math.round(t0 / 864e5) % THOUGHTS.length];
  // habits on track: contribution-style grid of the last 53 weeks, Monday rows
  const hs = addDays(t0, -((t0.getDay() + 6) % 7) - 52 * 7);
  let heat = '', lastM = -1;
  for (let w = 0; w < 53; w++) {
    const mon = addDays(hs, w * 7);
    if (mon.getMonth() !== lastM) { lastM = mon.getMonth(); heat += `<span class="ml" style="grid-column:${w + 1}">${mon.toLocaleString('en', { month: 'short' })}</span>`; }
    for (let d = 0; d < 7; d++) {
      const day = addDays(mon, d); if (day > t0) break;
      const k = key(day), s = score(S.days[k], S.habits);
      heat += `<button class="sq ${level(s)}${k === tk ? ' t' : ''}" style="grid-column:${w + 1};grid-row:${d + 2}" data-k="${k}" aria-label="${day.toDateString()}"></button>`;
    }
  }
  $('#tHeat').innerHTML = heat;
  const hw = $('#tHeat').parentNode; hw.scrollLeft = hw.scrollWidth;
  $('#tHabits').innerHTML = S.habits.map(h => habitCard(h, vals, t0)).join('');
  $('#tCount').textContent = `${todays.filter(i => i.done).length} of ${todays.length} done`;
  // sky arc: the sun travels 6am–10pm, a moon shows at night
  const mins = hr * 60 + now.getMinutes(), t = clamp((mins - 360) / 960, 0, 1), sx = (1 - t) ** 2 * 6 + 2 * (1 - t) * t * 50 + t ** 2 * 94, sy = (1 - t) ** 2 * 46 - 2 * (1 - t) * t * 14 + t ** 2 * 46;
  $('#tSky').innerHTML = `<path d="M6 46Q50 -14 94 46" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2" stroke-dasharray="3 4"/><line x1="0" y1="46" x2="100" y2="46" stroke="rgba(255,255,255,.45)" stroke-width="2"/>`
    + (mins >= 360 && mins <= 1320 ? `<circle cx="${sx}" cy="${sy}" r="12" fill="#8cc8ff" opacity=".25"/><circle cx="${sx}" cy="${sy}" r="7" fill="#eaf4ff"/>` : '<path d="M54 8a13 13 0 1 0 10 21a11 11 0 0 1-10-21z" fill="#8cc8ff"/>');
  // day timeline 6am–11pm
  const pct = m => clamp((m - 360) / 1020 * 100, 0, 100);
  const fx = fixedOn(tk), hol = holidayOf(tk);
  $('#tTl').innerHTML = fx.map(f => `<i class="w" style="left:${pct(f.start)}%;width:${pct(f.end) - pct(f.start)}%" title="${f.t}"></i>`).join('') + todays.map(i => `<i class="${i.done ? 'd' : ''}" style="left:${pct(i.start)}%;width:${Math.max(1.2, pct(i.start + i.dur) - pct(i.start))}%;--c:${col(i.t)}" title="${esc(i.t)} ${fmtTime(i.start)}"></i>`).join('')
    + `<b style="left:${pct(mins)}%" title="Now"></b>` + [[360, '6am'], [720, '12pm'], [1080, '6pm'], [1380, '11pm']].map(([m, l]) => `<span style="left:${pct(m)}%">${l}</span>`).join('');
  const fixedRow = f => f ? `<div class="worki">${f.t} <small>${fmtTime(f.start)} – ${fmtTime(f.end)} · fixed, nothing planned here</small></div>` : '';
  $('#tLanes').innerHTML = (hol ? `<div class="worki hol">${esc(hol)} <small>day off · nothing fixed today</small></div>` : '') + lanesFor(tk).map(([id, name, , ic], li) => { const its = todays.filter(i => laneOf(i.start, tk) === id);
    return `<div class="lane" data-drop="lane" data-lane="${id}"><h3><span>${icon(ic, 16)} ${name}</span><span>${its.length || ''}</span></h3>${its.length ? `<ul>${its.map(itemRow).join('')}</ul>` : '<p class="empty">Drop something here</p>'}</div>` + fixedRow(fx[li]); }).join('');
  const todo = S.items.filter(i => i.date == null);
  $('#tTodo').innerHTML = todo.length ? todo.map(itemRow).join('') : '<li class="empty">All clear</li>';
  const dump = $('#tDump');
  if (dump.value !== S.dump) dump.value = S.dump;
  dump.oninput = () => S.dump = dump.value;

  sec.onclick = e => {
    const sq = e.target.closest('.sq[data-k]');
    if (sq) { const v = S.days[sq.dataset.k]; return toast(`${parseKey(sq.dataset.k).toLocaleString('en', { weekday: 'short', day: 'numeric', month: 'short' })}: ${v ? S.habits.filter(h => hit(v[h.id], h) >= 1).length : 0} of ${S.habits.length} habits on track`); }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, h = S.habits.find(x => x.id === b.dataset.h);
    if (a === 'inc') vals[h.id] = clamp(+((vals[h.id] || 0) + h.step).toFixed(2), 0, h.goal * 3);
    else if (a === 'set') vals[h.id] = +b.dataset.v === vals[h.id] ? +(+b.dataset.v - h.step).toFixed(2) : +b.dataset.v;
    else if (a === 'done') { const it = S.items.find(i => i.id === b.dataset.id); it.done = !it.done; }
    else if (a === 'add' || a === 'addTodo') return addDialog({ when: a === 'add' ? 'today' : 'todo', title: a === 'add' ? 'Add to your plan' : 'Add a to-do' }, it => { S.items.push(it); renderToday(sec); toast(`${it.t} added`); });
    else if (a === 'sort') {
      const lines = S.dump.split('\n').filter(l => l.trim());
      if (!lines.length) return toast('Type a few thoughts first, one per line');
      let p = 0;
      for (const l of lines) { const r = parseLine(l, now); if (r.date) r.start = fitWork(r.date, r.start, 30); S.items.push({ id: uid(), ...r, dur: 30, done: false }); p += r.date != null; }
      S.dump = '';
      $('#tSorted').textContent = `Sorted: ${p} into your plan, ${lines.length - p} to your to-do list.`;
    }
    renderToday(sec);
  };

  dragger(sec, '.item, .habit', (src, tgt) => {
    if (src.classList.contains('habit')) { const to = tgt?.closest('.habit'); if (to && to !== src) moveIn(S.habits, src.dataset.id, to.dataset.id); }
    else {
      const it = S.items.find(i => i.id === src.dataset.id), z = tgt?.closest('[data-drop]');
      if (!it || !z) return;
      if (z.dataset.drop === 'todo') { it.date = null; it.start = null; }
      else if (z.dataset.drop === 'lane') {
        const L = lanesFor(tk).find(l => l[0] === z.dataset.lane);
        if (it.date !== tk || it.start == null || laneOf(it.start, tk) !== L[0]) { it.date = tk; it.start = laneStart(L, tk, it.dur); toast(`${it.t} moved to ${L[1].toLowerCase()}, ${fmtTime(it.start)}`); }
      }
    }
    renderToday(sec);
  });
}

function settings() {
  let custom = false;
  const draw = () => openDlg(`<div class="dl"><h2>Settings</h2>
    <div><h3>Word of the year</h3><div class="chips">${WORDS.map(w => `<button type="button" class="chip${S.word === w ? ' on' : ''}" data-a="word" data-v="${w}">${w}</button>`).join('')}</div></div>
    <div><h3>Your habits</h3><ul class="hlist">${S.habits.map(h => `<li class="hrow" data-id="${h.id}" data-drop="habit">${icon(h.icon)}<b>${esc(h.name)}</b>
      <span class="stepper"><button type="button" class="round sm" data-a="g-" data-h="${h.id}" aria-label="Lower goal">−</button><span>${fmtNum(h.goal)} ${esc(h.unit)}</span><button type="button" class="round sm" data-a="g+" data-h="${h.id}" aria-label="Raise goal">+</button></span>
      <button type="button" class="icon-btn" data-a="rm" data-h="${h.id}" aria-label="Remove ${esc(h.name)}">×</button><span class="grip" data-grip aria-label="Drag to reorder">${icon('grip', 18)}</span></li>`).join('')}</ul>
      <p class="mute small" style="margin-top:8px">Drag the dots to reorder. − and + change the daily goal.</p></div>
    <div><h3>Add a habit</h3><div class="chips">${HABIT_PRESETS.filter(p => !S.habits.some(h => h.name === p.name)).map(p => `<button type="button" class="chip" data-a="add" data-v="${p.name}">+ ${p.name}</button>`).join('')}<button type="button" class="chip${custom ? ' on' : ''}" data-a="custom">Custom</button></div>
      ${custom ? `<div class="row"><input type="text" id="hName" maxlength="24" placeholder="Habit name"><button type="button" class="btn" data-a="addc">Add</button></div>` : ''}</div>
    <div class="foot"><button type="button" class="btn" data-a="x">Done</button></div></div>`, (a, b) => {
    const h = S.habits.find(x => x.id === b.dataset.h), v = b.dataset.v;
    if (a === 'x') return closeDlg();
    if (a === 'word') S.word = v;
    else if (a === 'g-' || a === 'g+') h.goal = Math.max(h.step, +(h.goal + (a === 'g+' ? h.step : -h.step)).toFixed(2));
    else if (a === 'rm') { if (S.habits.length === 1) return toast('Keep at least one habit'); S.habits.splice(S.habits.indexOf(h), 1); }
    else if (a === 'add') { const p = HABIT_PRESETS.find(x => x.name === v); S.habits.push({ id: uid(), ...p }); toast(`${v} added to Today`); }
    else if (a === 'custom') custom = !custom;
    else if (a === 'addc') {
      const n = $('#hName').value.trim();
      if (!n) return toast('Type a name first');
      S.habits.push({ id: uid(), name: n, unit: 'times', goal: 1, step: 1, icon: 'check' }); custom = false;
    }
    draw(); route();
    if (custom) $('#hName')?.focus();
  });
  draw();
  dragger($('#dlg'), '.hrow', (src, tgt) => { const to = tgt?.closest('.hrow'); if (to && to !== src) { moveIn(S.habits, src.dataset.id, to.dataset.id); draw(); route(); } });
}

// ---- router: #today (default), #week, #goals, #year, #insights ----
const pages = { today: renderToday, week: renderWeek, goals: renderGoals, insights: renderInsights };
let shown;
function route() {
  const h = location.hash.slice(1) === 'year' ? 'insights' : location.hash.slice(1); // old Year links open Insights
  const p = pages[h] ? h : 'today';
  document.querySelectorAll('.page').forEach(s => s.classList.toggle('on', s.id === 'p-' + p));
  document.querySelectorAll('nav a').forEach(a => { a.classList.toggle('on', a.dataset.p === p); a.toggleAttribute('aria-current', a.dataset.p === p); });
  pages[p]($('#p-' + p));
  if (shown && shown !== p) scrollTo(0, 0);
  shown = p;
}

// Keep the whole preview state across a republish.
const hot = window.claude?.hot;
hot?.snapshot(() => ({ S }));
$('#nGear').onclick = () => settings(); // Habits & settings lives in the nav, so it opens from any page
const start = d => { if (d?.S) Object.assign(S, d.S); addEventListener('hashchange', route); route(); };
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
