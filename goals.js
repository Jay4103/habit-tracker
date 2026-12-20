// Goals page: a tree of goals and their steps. Buttons to add, drag to reorder goals or move a step to another goal.
import { $, S, esc, CATS, planYear, placeGoal, placeStep, toast, icon, dragger } from './lib.js';

let sel = null, cat = null, customGoal = false, addingStep = false;
const steps = id => S.goals.filter(g => g.parent === id);
const grip = `<span class="grip" data-grip aria-label="Drag to move">${icon('grip', 18)}</span>`;

// buttons for the selected goal or step, shown right under it
function bar(g) {
  if (g.parent) return `<div class="card gbar"><button class="btn" data-a="sdone">${g.done ? 'Mark not done' : 'Mark done ✓'}</button><button class="btn ghost" data-a="del">Delete step</button></div>`;
  const st = steps(g.id);
  return `<div class="card gbar"><button class="btn" data-a="astep">+ Add step</button><button class="btn ghost" data-a="del">Delete goal</button>
    ${addingStep ? `<div class="chips">${(CATS[g.cat]?.s || []).filter(t => !st.some(s => s.t === t)).map(t => `<button class="chip" data-a="step" data-v="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>
      <div class="row"><input type="text" id="gStep" maxlength="40" placeholder="Or type your own step"><button class="btn ghost" data-a="cstep">Add</button></div>` : ''}</div>`;
}

const stepNode = s => `<li><div class="tn tstep${s.done ? ' done' : ''}${sel === s.id ? ' sel' : ''}" data-id="${s.id}" data-a="pick" data-drop="node">${s.done ? icon('check', 16) : '<i class="tdot"></i>'}<span>${esc(s.t)}</span>${grip}</div>${sel === s.id ? bar(s) : ''}</li>`;

function goalNode(g) {
  const st = steps(g.id), d = st.filter(s => s.done).length;
  return `<li class="tg"><div class="tn tgoal${sel === g.id ? ' sel' : ''}" data-id="${g.id}" data-a="pick" data-drop="node" style="--p:${st.length ? d / st.length * 100 : 0}%">
      <span class="gring"><b>${d}/${st.length}</b></span><span class="gt"><b>${esc(g.t)}</b><small>${esc(g.cat)} · ${st.length ? `${d} of ${st.length} step${st.length === 1 ? '' : 's'} done` : 'no steps yet'}</small></span>${grip}</div>
    ${sel === g.id ? bar(g) : ''}${st.length ? `<ul class="tsteps">${st.map(stepNode).join('')}</ul>` : ''}</li>`;
}

export function renderGoals(sec) {
  const yr = planYear(new Date()), goals = S.goals.filter(g => !g.parent);
  sec.innerHTML = `<div class="gtop"><div><h1>Your ${yr} goals</h1><p class="mute">Pick an area, then tap a goal to add it. Tap a goal or step for its buttons. Drag the handle to reorder goals or move a step to another goal.</p></div>
    <div class="chips">${Object.keys(CATS).map(c => `<button class="chip${cat === c ? ' on' : ''}" data-a="cat" data-v="${c}">${c}</button>`).join('')}</div>
    ${cat ? `<div class="chips">${CATS[cat].g.filter(t => !S.goals.some(g => g.t === t)).map(t => `<button class="chip" data-a="goal" data-v="${esc(t)}">+ ${esc(t)}</button>`).join('')}<button class="chip${customGoal ? ' on' : ''}" data-a="cgoal">Custom…</button></div>
      ${customGoal ? `<div class="row"><input type="text" id="gName" maxlength="40" placeholder="Name your ${cat.toLowerCase()} goal"><button class="btn" data-a="cgoal2">Add goal</button></div>` : ''}` : ''}
    </div>
    <div class="treewrap"><div class="tree" id="gMap"><div class="troot"><span>${S.name ? esc(S.name) + "'s" : 'My'} ${yr} focus</span></div>
      ${goals.length ? `<ul class="tgoals">${goals.map(goalNode).join('')}</ul>` : '<p class="empty">No goals yet. Pick an area above to add one.</p>'}
    </div></div>`;

  // drop a goal on another goal to put it before that one; drop a step on a goal (or one of its steps) to move it there
  dragger(sec, '.tn', (src, tgt) => {
    const G = S.goals, a = G.find(x => x.id === src.dataset.id), to = tgt?.closest('.tn[data-id]'), b = to && G.find(x => x.id === to.dataset.id);
    if (!a || !b || a === b || b.parent === a.id) return;
    G.splice(G.indexOf(a), 1);
    if (!a.parent) { G.splice(G.indexOf(b.parent ? G.find(x => x.id === b.parent) : b), 0, a); toast(`${a.t} moved`); }
    else if (b.parent) { a.parent = b.parent; G.splice(G.indexOf(b), 0, a); }
    else { a.parent = b.id; const last = steps(b.id).at(-1); G.splice((last ? G.indexOf(last) : G.indexOf(b)) + 1, 0, a); toast(`${a.t} moved to ${b.t}`); }
    renderGoals(sec);
  });

  sec.onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v, g = S.goals.find(x => x.id === sel);
    if (a === 'pick') { sel = sel === b.dataset.id ? null : b.dataset.id; addingStep = false; }
    else if (a === 'cat') { cat = cat === v ? null : v; customGoal = false; }
    else if (a === 'cgoal') customGoal = !customGoal;
    else if (a === 'goal' || a === 'cgoal2') {
      const t = a === 'goal' ? v : $('#gName').value.trim();
      if (!t) return toast('Type a name first');
      sel = placeGoal(S.goals, t, cat).id; addingStep = true; customGoal = false; toast(`${t} added, now pick its steps`);
    }
    else if (a === 'astep') addingStep = !addingStep;
    else if (a === 'step' || a === 'cstep') {
      const t = a === 'step' ? v : $('#gStep').value.trim();
      if (!t) return toast('Type a step first');
      placeStep(S.goals, g, t);
    }
    else if (a === 'sdone') g.done = !g.done;
    else if (a === 'del') { S.goals = S.goals.filter(x => x.id !== g.id && x.parent !== g.id); sel = null; }
    renderGoals(sec);
    if (customGoal) $('#gName')?.focus();
  };
}
