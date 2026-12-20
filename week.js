// Week page: 7-day grid, drag blocks to move/resize, drag activity chips in.
import { S, key, parseKey, midnight, addDays, uid, esc, clamp, snap, fmtTime, col, ACTS, WORK, fixedOn, holidayOf, fitWork, toast, openDlg, closeDlg, addDialog, dragger, noClick } from './lib.js';

const H = 48, A = 360, Z = 1380; // px per hour, grid from 6am to 11pm
let off = 0; // weeks from this one
const span = i => `${fmtTime(i.start)} – ${fmtTime(i.start + i.dur)}`;
// minutes an item can grow before it runs into the next fixed block or the end of the grid
const room = it => Math.min(Z, ...fixedOn(it.date).filter(f => f.start > it.start).map(f => f.start)) - it.start;
const dayName = k => parseKey(k).toLocaleString('en', { weekday: 'long', day: 'numeric', month: 'short' });

// Side-by-side columns for overlapping blocks: item -> { l: its column, n: columns in its overlap group }.
export function overlapCols(items) {
  const out = new Map();
  let group = [], ends = [], end = -1;
  const flush = () => { group.forEach(i => out.get(i).n = ends.length); group = []; ends = []; };
  for (const i of [...items].sort((a, b) => a.start - b.start)) {
    if (i.start >= end) flush();
    let l = ends.findIndex(e => e <= i.start);
    if (l < 0) l = ends.length;
    ends[l] = i.start + i.dur; end = Math.max(end, ends[l]);
    out.set(i, { l }); group.push(i);
  }
  flush();
  return out;
}

export function renderWeek(sec) {
  const now = new Date(), t0 = midnight(now);
  const ws = addDays(t0, -((t0.getDay() + 6) % 7) + off * 7), days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const f = d => d.toLocaleString('en', { month: 'short', day: 'numeric' }), tall = (Z - A) / 60 * H;
  const blk = (i, { l, n }) => { const s = clamp(i.start, A, Z - 15); return `<div class="blk${i.done ? ' done' : ''}" data-id="${i.id}" style="top:${(s - A) / 60 * H}px;height:${Math.min(i.dur, Z - s) / 60 * H}px;left:calc(3px + (100% - 6px) * ${l / n});width:calc((100% - 6px) / ${n} - 2px);--c:${col(i.t)}"><b>${esc(i.t)}</b><small>${span(i)}</small><i class="rs" aria-hidden="true"></i></div>`; };
  const nowTop = (now.getHours() * 60 + now.getMinutes() - A) / 60 * H;
  sec.innerHTML = `<div class="whead"><div><h1>Week of ${f(days[0])} – ${f(days[6])}</h1><p class="mute">Drag an activity onto a day. Drag a block to move it, pull its bottom edge to make it longer. Tap an empty slot to add.</p></div>
    <div class="row"><button class="icon-btn" data-a="prev" aria-label="Previous week">‹</button><button class="icon-btn" data-a="next" aria-label="Next week">›</button></div></div>
    <div class="wbody">
      <div class="palette" aria-label="Activities to drag">${ACTS.map(a => `<button class="chip act" data-grip data-t="${esc(a.t)}" style="--c:${a.c}">${esc(a.t)}<small>${a.d} min</small></button>`).join('')}</div>
      <div class="wscroll"><div class="wgrid" style="--h:${H}px">
        <div><div class="wdh"></div><div class="wtimes" style="height:${tall}px">${Array.from({ length: (Z - A) / 60 }, (_, i) => i ? `<span style="top:${i * H}px">${fmtTime(A + i * 60)}</span>` : '').join('')}</div></div>
        ${days.map(d => { const k = key(d), td = +d === +t0; return `<div><div class="wdh${td ? ' t' : ''}"><small>${d.toLocaleString('en', { weekday: 'short' })}</small><b>${d.getDate()}</b></div><div class="wcol" data-drop="col" data-date="${k}" style="height:${tall}px">${fixedOn(k).map(f => `<div class="work" data-t="${f.t} ${fmtTime(f.start)} – ${fmtTime(f.end)}" style="top:${(f.start - A) / 60 * H}px;height:${(f.end - f.start) / 60 * H}px"><b>${f.t}</b><small>${fmtTime(f.start)} – ${fmtTime(f.end)} · fixed</small></div>`).join('')}${(h => h ? `<div class="holb" style="top:${(WORK.start - A) / 60 * H}px;height:${(WORK.end - WORK.start) / 60 * H}px"><b>${esc(h)}</b><small>day off</small></div>` : '')(holidayOf(k))}${(its => { const L = overlapCols(its); return its.map(i => blk(i, L.get(i))).join(''); })(S.items.filter(i => i.date === k && i.start != null))}${td && nowTop > 0 && nowTop < tall ? `<i class="now" style="top:${nowTop}px"></i>` : ''}</div></div>`; }).join('')}
      </div></div>
    </div>`;

  const grid = sec.querySelector('.wgrid'), cols = [...grid.querySelectorAll('.wcol')];
  // shortcut: no auto-scroll while dragging near the edge of the sideways scroller; add it if phone users need to drag across hidden days.
  grid.onpointerdown = e => {
    const b = e.target.closest('.blk'); if (!b || e.button > 0) return;
    const it = S.items.find(i => i.id === b.dataset.id), rs = e.target.classList.contains('rs');
    const x0 = e.clientX, y0 = e.clientY, s0 = it.start, d0 = it.dur;
    let moved = false;
    const move = ev => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      moved = true; b.classList.add('drag'); document.body.classList.add('dragging');
      const dm = snap((ev.clientY - y0) / H * 60);
      if (rs) it.dur = clamp(d0 + dm, 15, room(it));
      else {
        it.start = clamp(s0 + dm, A, Z - it.dur);
        const c = cols.find(c => { const r = c.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX < r.right; });
        if (c && c !== b.parentNode) { c.append(b); it.date = c.dataset.date; }
      }
      b.style.top = (it.start - A) / 60 * H + 'px'; b.style.height = it.dur / 60 * H + 'px';
      b.querySelector('small').textContent = span(it);
    };
    const end = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      document.body.classList.remove('dragging');
      if (!moved) return;
      noClick();
      const s = fitWork(it.date, it.start, it.dur), bumped = s !== it.start;
      it.start = s; renderWeek(sec);
      toast(`${it.t}: ${dayName(it.date)}, ${span(it)}${bumped ? ' (moved out of your fixed hours)' : ''}`);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  };

  const added = (it, bumped) => { S.items.push(it); renderWeek(sec); toast(`${it.t} added at ${fmtTime(it.start)}${bumped ? ', outside your fixed hours' : ''}`); };
  sec.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a) { off += a === 'next' ? 1 : -1; return renderWeek(sec); }
    const wb = e.target.closest('.work'); if (wb) return toast(`${wb.dataset.t} is fixed, nothing goes here`);
    const b = e.target.closest('.blk'); if (b) return blockMenu(b.dataset.id, sec);
    const chip = e.target.closest('.act'); if (chip) return addDialog({ t: chip.dataset.t }, added);
    const c = e.target.closest('.wcol');
    if (c) { const start = fitWork(c.dataset.date, clamp(Math.floor((A + (e.clientY - c.getBoundingClientRect().top) / H * 60) / 30) * 30, A, Z - 30), 30); addDialog({ date: c.dataset.date, start, dateLabel: dayName(c.dataset.date), title: 'Add to this day' }, added); }
  };

  dragger(sec, '.act', (src, tgt, ev) => {
    const c = tgt?.closest('.wcol'); if (!c) return;
    const a = ACTS.find(x => x.t === src.dataset.t), raw = clamp(snap(A + (ev.clientY - c.getBoundingClientRect().top) / H * 60 - 15), A, Z - a.d), start = fitWork(c.dataset.date, raw, a.d);
    added({ id: uid(), t: a.t, date: c.dataset.date, start, dur: a.d, done: false }, start !== raw);
  });
}

function blockMenu(id, sec) {
  const it = S.items.find(i => i.id === id); if (!it) return;
  openDlg(`<div class="dl"><div><h2>${esc(it.t)}</h2><p class="mute">${dayName(it.date)} · ${span(it)}</p></div>
    <div class="chips"><button type="button" class="chip on" data-a="done">${it.done ? 'Mark not done' : 'Mark done ✓'}</button><button type="button" class="chip" data-a="-">− 15 min</button><button type="button" class="chip" data-a="+">+ 15 min</button><button type="button" class="chip" data-a="dup">Copy to next day</button><button type="button" class="chip" data-a="del">Delete</button></div>
    <div class="foot"><button type="button" class="btn ghost" data-a="x">Close</button></div></div>`, a => {
    if (a === 'done') it.done = !it.done;
    else if (a === '-') it.dur = Math.max(15, it.dur - 15);
    else if (a === '+') it.dur = Math.min(room(it), it.dur + 15);
    else if (a === 'dup') { const date = key(addDays(parseKey(it.date), 1)); S.items.push({ ...it, id: uid(), date, start: fitWork(date, it.start, it.dur), done: false }); }
    else if (a === 'del') S.items.splice(S.items.indexOf(it), 1);
    closeDlg(); renderWeek(sec);
  });
}
