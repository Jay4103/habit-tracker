// Year of squares (a card on the Insights page): one square per day, glow = share of habit goals hit.
import { S, key, parseKey, midnight, esc, fmtNum, hit, score, streaks, GOOD } from './lib.js';

const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let yv = new Date().getFullYear(), only = '', pick = null;

function detail(k) {
  const v = S.days[k];
  return `<h3>${parseKey(k).toLocaleString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>
    ${v ? S.habits.map(h => `<div class="drow"><span>${esc(h.name)}</span><span class="bar"><i style="width:${hit(v[h.id], h) * 100}%"></i></span><b>${fmtNum(v[h.id] || 0)} / ${fmtNum(h.goal)} ${esc(h.unit)}</b></div>`).join('') : '<p class="mute">Nothing logged this day.</p>'}`;
}

export function renderYearCard(el) {
  const t0 = midnight(new Date()), tk = key(t0), st = streaks(S.days, S.habits, only, yv, t0);
  let cells = '';
  for (let m = 0; m < 12; m++) for (let d = 1; d <= new Date(yv, m + 1, 0).getDate(); d++) {
    const dt = new Date(yv, m, d), k = key(dt), fut = dt > t0, s = fut ? null : score(S.days[k], S.habits, only);
    const c = fut ? 'f' : s == null ? '' : s >= 1 ? 'l4' : s >= GOOD ? 'l3' : s >= .5 ? 'l2' : s > 0 ? 'l1' : '';
    cells += `<button class="sq ${c}${k === tk ? ' t' : ''}${k === pick ? ' sel' : ''}" style="--m:${m + 1};--d:${d}" data-k="${k}" aria-label="${M[m]} ${d}${s == null ? '' : `, ${Math.round(s * 100)}%`}"></button>`;
  }
  el.innerHTML = `<div class="head"><h2>${yv}, one square a day</h2><button class="icon-btn" data-y="-1" aria-label="Previous year">‹</button><button class="icon-btn" data-y="1" aria-label="Next year">›</button></div>
    <p class="mute small ystat">${st.cur} day streak now · best ${st.best} · ${st.done} good days. Tap a square to see that day.</p>
    <div class="chips" style="margin-bottom:14px">${[['', 'All habits'], ...S.habits.map(h => [h.id, h.name])].map(([id, n]) => `<button class="chip${only === id ? ' on' : ''}" data-only="${id}">${esc(n)}</button>`).join('')}</div>
    <div class="yg">${M.map((n, m) => `<span class="ml" style="--m:${m + 1}">${n[0]}<i>${n.slice(1)}</i></span>`).join('')}${[1, 5, 10, 15, 20, 25, 30].map(d => `<span class="dlab" style="--d:${d}">${d}</span>`).join('')}${cells}</div>
    <div class="legend">Less <i class="sq"></i><i class="sq l1"></i><i class="sq l2"></i><i class="sq l3"></i><i class="sq l4"></i> More · a good day is 75% of ${only ? 'the goal' : 'your goals'} or better</div>
    <div class="ydet">${detail(pick || tk)}</div>`;

  el.onclick = e => {
    const sq = e.target.closest('.sq[data-k]'), o = e.target.closest('[data-only]'), y = e.target.closest('[data-y]');
    if (sq) pick = sq.dataset.k;
    else if (o) only = o.dataset.only;
    else if (y) { yv += +y.dataset.y; pick = null; }
    else return;
    renderYearCard(el);
  };
}
