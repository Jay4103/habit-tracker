// Insights page: how every habit and goal is going, from today up to the whole year, plus the year of squares.
import { S, key, midnight, addDays, esc, fmtNum, icon, hit, score, streaks, level, GOOD } from './lib.js';
import { renderYearCard } from './year.js';

const PERIODS = [['day', 'Today', 'yesterday'], ['week', 'This week', 'last week'], ['month', 'This month', 'last month'], ['year', 'This year', 'last year']];
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WDS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
let per = 'week';

// [from, to] of a period; back = how many periods ago (finished periods run to their last day).
export function range(p, t0, back = 0) {
  if (p === 'day') { const d = addDays(t0, -back); return [d, d]; }
  if (p === 'week') { const m = addDays(t0, -((t0.getDay() + 6) % 7) - 7 * back); return [m, back ? addDays(m, 6) : t0]; }
  if (p === 'month') { const f = new Date(t0.getFullYear(), t0.getMonth() - back, 1); return [f, back ? new Date(f.getFullYear(), f.getMonth() + 1, 0) : t0]; }
  const f = new Date(t0.getFullYear() - back, 0, 1);
  return [f, back ? new Date(f.getFullYear(), 11, 31) : t0];
}

// Days with nothing logged count as zero, so skipped days pull the numbers down.
export function periodStats(days, habits, from, to) {
  let n = 0, sum = 0, good = 0, logged = 0;
  const acc = Object.fromEntries(habits.map(h => [h.id, { total: 0, hits: 0 }]));
  for (let d = new Date(from); d <= to; d = addDays(d, 1)) {
    const v = days[key(d)], s = score(v, habits) ?? 0;
    n++; logged += !!v; sum += s; good += s >= GOOD;
    for (const h of habits) { const x = v?.[h.id] || 0; acc[h.id].total += x; acc[h.id].hits += hit(x, h) >= 1; }
  }
  const habitStats = Object.fromEntries(habits.map(h => [h.id, { avg: acc[h.id].total / (n || 1), hits: acc[h.id].hits, rate: acc[h.id].hits / (n || 1) }]));
  return { n, logged, good, score: n ? sum / n : 0, habits: habitStats };
}

const pts = (a, b) => Math.round((a - b) * 100);
const trend = d => d > 0 ? `<span class="tr up">▲ ${d} pts</span>` : d < 0 ? `<span class="tr down">▼ ${-d} pts</span>` : '<span class="tr">level</span>';
const pct = v => Math.round(v * 100) + '%';

// One series over time: area + 2px line, hairline grid, crosshair tooltip on hover or keyboard focus.
// Drawn at the box's real width so the text stays readable on a phone.
// shortcut: not redrawn on window resize; switching period or page redraws it.
function lineChart(box, rows) {
  const W = Math.max(280, box.clientWidth), H = 220, L = 40, R = 16, T = 18, B = 28, iw = W - L - R, ih = H - T - B;
  const x = i => L + iw * i / (rows.length - 1), y = v => T + ih * (1 - v), base = y(0);
  const P = rows.map(([l, v], i) => v == null ? null : { i, l, v, x: x(i), y: y(Math.min(v, 1)) }).filter(Boolean);
  const d = P.map((p, k) => `${k ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(''), last = P.at(-1), wide = W > 460;
  box.innerHTML = `<svg class="lc" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Share of goals hit each month">
    <defs><linearGradient id="lcFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d8bff" stop-opacity=".5"/><stop offset="1" stop-color="#3d8bff" stop-opacity="0"/></linearGradient></defs>
    ${[0, .5, 1].map(v => `<line class="g" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`).join('')}
    ${rows.map(([l], i) => `<text class="ax" x="${x(i)}" y="${H - 8}" text-anchor="middle">${wide ? l : l[0]}</text>`).join('')}
    ${P.length > 1 ? `<path d="${d}L${last.x} ${base}L${P[0].x} ${base}Z" fill="url(#lcFill)"/><path d="${d}" fill="none" stroke="#8cc4ff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
    ${last ? `<circle cx="${last.x}" cy="${last.y}" r="5" fill="#8cc4ff" class="ring2"/><text class="lv" x="${last.x - 10}" y="${last.y - 12}" text-anchor="end">${pct(last.v)}</text>` : ''}
    <line class="xh" x1="0" x2="0" y1="${T}" y2="${base}" visibility="hidden"/><circle class="xd ring2" r="6" fill="#fff" visibility="hidden"/>
    ${P.map(p => `<rect class="hit" data-i="${p.i}" x="${p.x - iw / 22}" y="${T}" width="${iw / 11}" height="${ih}" tabindex="0" aria-label="${p.l}: ${pct(p.v)} of goals hit"/>`).join('')}
  </svg><div class="tip" hidden></div>`;
  const svg = box.firstElementChild, tip = box.lastElementChild, xh = svg.querySelector('.xh'), xd = svg.querySelector('.xd');
  const show = e => {
    const r = e.target.closest?.('.hit'); if (!r) return;
    const p = P.find(q => q.i === +r.dataset.i);
    xh.setAttribute('x1', p.x); xh.setAttribute('x2', p.x); xd.setAttribute('cx', p.x); xd.setAttribute('cy', p.y);
    xh.removeAttribute('visibility'); xd.removeAttribute('visibility');
    tip.hidden = false; tip.innerHTML = `<b>${pct(p.v)}</b> of goals hit<span>${p.l} ${new Date().getFullYear()}</span>`;
    tip.style.left = Math.min(Math.max(p.x, 70), W - 70) + 'px'; tip.style.top = p.y + 'px';
  };
  const hide = () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); xd.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointerover', show); svg.addEventListener('focusin', show);
  svg.addEventListener('pointerleave', hide); svg.addEventListener('focusout', hide);
}

// Lollipop: a thin stem and a dot per day, the best day highlighted.
const lolli = (rows, hi) => `<div class="lolli" style="--n:${rows.length}">${rows.map(([l, v]) => `<div title="${l}: ${v == null ? 'no data' : pct(v)}"><em>${v == null ? '' : Math.round(v * 100)}</em><span class="stem" style="height:${v == null ? 0 : Math.max(2, v * 92)}%"><i class="${l === hi ? 'hi' : ''}"></i></span><span class="lb">${l}</span></div>`).join('')}</div>`;

export function renderInsights(sec) {
  const t0 = midnight(new Date()), y = t0.getFullYear(), [, label, prevLabel] = PERIODS.find(p => p[0] === per);
  const [from, to] = range(per, t0), now = periodStats(S.days, S.habits, from, to);
  const [pf, pt] = range(per, t0, 1), prev = periodStats(S.days, S.habits, pf, pt), hasPrev = prev.logged > 0;
  const diff = pts(now.score, prev.score);
  const inRange = i => i.date && i.date >= key(from) && i.date <= key(to);
  const planned = S.items.filter(inRange), done = planned.filter(i => i.done).length;
  const st = streaks(S.days, S.habits, null, y, t0);

  // month by month and by weekday, this year so far
  const mStats = M.map((l, m) => { const f = new Date(y, m, 1); if (f > t0) return null; const e = new Date(y, m + 1, 0); return periodStats(S.days, S.habits, f, e < t0 ? e : t0); });
  const months = M.map((l, m) => [l, mStats[m]?.score ?? null]);
  const wk = WDS.map(() => [0, 0]);
  for (let d = new Date(y, 0, 1); d <= t0; d = addDays(d, 1)) { const w = wk[(d.getDay() + 6) % 7]; w[0] += score(S.days[key(d)], S.habits) ?? 0; w[1]++; }
  const wdays = WDS.map((l, i) => [l, wk[i][1] ? wk[i][0] / wk[i][1] : null]);
  const best = arr => arr.filter(r => r[1] != null).reduce((a, b) => b[1] > a[1] ? b : a, ['', -1]);
  const worst = arr => arr.filter(r => r[1] != null).reduce((a, b) => b[1] < a[1] ? b : a, ['', 2]);
  const bm = best(months), bw = best(wdays), ww = worst(wdays);

  const goals = S.goals.filter(g => !g.parent);
  sec.innerHTML = `<div class="yhead"><div><h1>${Math.round(now.score * 100)}% of your goals hit ${label.toLowerCase()}${hasPrev && per !== 'day' ? (diff ? `, ${diff > 0 ? 'up' : 'down'} ${Math.abs(diff)} point${Math.abs(diff) === 1 ? '' : 's'} on ${prevLabel}` : `, level with ${prevLabel}`) : ''}</h1>
      <p class="mute">Every habit and goal, from today up to the whole year.</p></div>
    <div class="chips">${PERIODS.map(([id, l]) => `<button class="chip${per === id ? ' on' : ''}" data-p="${id}">${l}</button>`).join('')}</div></div>
    <div class="stats">
      <div class="card stat lead"><b>${Math.round(now.score * 100)}%</b><span>of goals hit ${label.toLowerCase()}</span></div>
      <div class="card stat"><b>${now.good}<small> / ${now.n}</small></b><span>good days</span></div>
      <div class="card stat"><b>${done}<small> / ${planned.length}</small></b><span>plan items done</span></div>
      <div class="card stat"><b>${st.cur}</b><span>day streak, best ${st.best}</span></div>
    </div>
    <article class="card"><div class="head"><h2>Each habit ${label.toLowerCase()}</h2><span class="mute small">white line = daily goal${hasPrev ? ` · change vs ${prevLabel}` : ''}</span></div>
      <div class="ilist">${S.habits.map(h => {
        const s = now.habits[h.id], p = prev.habits[h.id];
        const sub = per === 'day' ? (s.hits ? 'Goal hit' : `${fmtNum(+(h.goal - s.avg).toFixed(1))} ${esc(h.unit)} to go`) : `Goal hit on ${s.hits} of ${now.n} days`;
        return `<div class="irow"><span class="hn">${icon(h.icon, 18)}${esc(h.name)}</span>
          <div class="meter"><i style="width:${Math.min(hit(s.avg, h) * 1.25, 1.25) / 1.25 * 100}%"></i><b></b></div>
          <small><b>${fmtNum(+s.avg.toFixed(1))}</b> / ${fmtNum(h.goal)} ${esc(h.unit)}${per === 'day' ? '' : ' a day'}<br>${sub}</small>
          ${hasPrev ? trend(pts(s.rate, p.rate)) : '<span class="tr">–</span>'}</div>`;
      }).join('')}</div></article>
    <div class="two">
      <article class="card"><h2>Month by month, ${y}</h2><p class="mute small">${bm[0] ? `Best month: ${bm[0]} at ${pct(bm[1])}. Point at the line to read a month.` : 'No months yet.'}</p><div class="chartbox" id="iTrend"></div></article>
      <article class="card"><h2>By day of the week</h2><p class="mute small">${bw[0] ? `${bw[0]} is your strongest day (${pct(bw[1])}), ${ww[0]} your weakest (${pct(ww[1])}).` : 'No days yet.'}</p>${lolli(wdays, bw[0])}</article>
    </div>
    <article class="card" style="margin-top:16px"><div class="head"><h2>Each habit, month by month</h2><span class="mute small">average share of the daily goal</span></div>
      <div class="hmap">${'<span></span>' + M.map(m => `<span class="ax">${m[0]}</span>`).join('')}${S.habits.map(h => `<span class="hn">${icon(h.icon, 16)}${esc(h.name)}</span>` + mStats.map((ms, m) => { if (!ms) return '<i class="sq f"></i>'; const v = hit(ms.habits[h.id].avg, h); return `<i class="sq ${level(v)}" title="${esc(h.name)}, ${M[m]}: ${pct(v)} of goal" aria-label="${esc(h.name)}, ${M[m]}: ${pct(v)} of goal"></i>`; }).join('')).join('')}</div>
      <div class="legend">Less <i class="sq"></i><i class="sq l1"></i><i class="sq l2"></i><i class="sq l3"></i><i class="sq l4"></i> More · brightest = goal met on average</div>
    </article>
    <article class="card yearc" id="iYear" style="margin-top:16px"></article>
    <article class="card" style="margin-top:16px"><div class="head"><h2>Goal map progress</h2><a class="btn ghost" href="#goals">Open goals</a></div>
      ${goals.length ? `<div class="ilist">${goals.map(g => { const ss = S.goals.filter(s => s.parent === g.id), d = ss.filter(s => s.done).length; return `<div class="irow"><span class="hn">${esc(g.t)}</span><div class="segs" aria-hidden="true">${ss.length ? ss.map(x => `<i class="${x.done ? 'on' : ''}" title="${esc(x.t)}"></i>`).join('') : '<i></i>'}</div><small>${d} of ${ss.length} steps done</small><span class="tr">${esc(g.cat)}</span></div>`; }).join('')}</div>` : '<p class="mute">No goals yet. Add some on the Goals page.</p>'}
    </article>`;

  lineChart(sec.querySelector('#iTrend'), months);
  renderYearCard(sec.querySelector('#iYear'));
  sec.onclick = e => { const b = e.target.closest('[data-p]'); if (b) { per = b.dataset.p; renderInsights(sec); } };
}
