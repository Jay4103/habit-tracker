// Self-check for the pure helpers in lib.js: node test.mjs
import assert from 'node:assert/strict';
import { parseLine, streaks, score, fmtTime, snap, fmtNum, key, fitWork, holidays, isWorkDay, holidayOf } from './lib.js';
import { overlapCols } from './week.js';
import { range, periodStats } from './insights.js';

const now = new Date(2026, 11, 20, 10); // Sunday
import { THOUGHTS, LANES, WORK_LANES, laneOf, laneStart } from './lib.js';
const kMon = '2026-12-21', kSun = '2026-12-20';
assert.deepEqual([600, 800, 1100].map(m => laneOf(m, kSun)), ['morning', 'afternoon', 'evening']);
assert.ok(THOUGHTS.length >= 60 && new Set(THOUGHTS).size === THOUGHTS.length && THOUGHTS.every(t => t.length > 10));
assert.deepEqual(parseLine('call mom 4pm', now), { t: 'Call mom', date: '2026-12-20', start: 960 });
assert.deepEqual(parseLine('gym tomorrow 7am', now), { t: 'Gym', date: '2026-12-21', start: 420 });
assert.deepEqual(parseLine('dentist tue 3:30pm', now), { t: 'Dentist', date: '2026-12-22', start: 930 });
assert.deepEqual(parseLine('meeting at 13:30', now), { t: 'Meeting', date: '2026-12-20', start: 810 });
assert.deepEqual(parseLine('wedding on saturday', now), { t: 'Wedding', date: '2026-12-26', start: 540 });
assert.deepEqual(parseLine('pay rent this month', now), { t: 'Pay rent this month', date: null, start: null });
assert.deepEqual(parseLine('buy flowers', now), { t: 'Buy flowers', date: null, start: null });

assert.equal(fmtTime(960), '4pm'); assert.equal(fmtTime(450), '7:30am'); assert.equal(fmtTime(720), '12pm'); assert.equal(fmtTime(0), '12am');
assert.equal(snap(37), 30); assert.equal(snap(38), 45);
assert.equal(fmtNum(7.5), 7.5); assert.equal(fmtNum(8000), '8k');

const H = [{ id: 'a', goal: 2 }, { id: 'b', goal: 4 }];
assert.equal(score({ a: 2, b: 2 }, H), 0.75); assert.equal(score({ a: 2 }, H, 'a'), 1); assert.equal(score(undefined, H), null);
const days = { '2026-01-01': { a: 2, b: 4 }, '2026-01-02': { a: 2, b: 4 }, '2026-01-04': { a: 2, b: 3 }, '2026-01-05': { a: 2, b: 4 } };
assert.deepEqual(streaks(days, H, null, 2026, new Date(2026, 0, 5, 15)), { cur: 2, best: 2, done: 4 });
assert.deepEqual(streaks(days, H, null, 2026, new Date(2026, 0, 6, 9)), { cur: 2, best: 2, done: 4 }); // today not logged yet keeps the streak
assert.deepEqual(streaks(days, H, null, 2027, new Date(2026, 0, 6)), { cur: 0, best: 0, done: 0 });
// overlapping week blocks sit side by side (C reuses A's column once A ends); a later free block is full width
const a = { start: 480, dur: 120 }, b = { start: 570, dur: 90 }, c = { start: 600, dur: 30 }, z = { start: 900, dur: 60 };
const L = overlapCols([a, b, c, z]);
assert.deepEqual([L.get(a), L.get(b), L.get(c), L.get(z)], [{ l: 0, n: 2 }, { l: 1, n: 2 }, { l: 0, n: 2 }, { l: 0, n: 1 }]);

// insight periods and stats
const sun = new Date(2026, 11, 20);
assert.deepEqual(range('week', sun).map(key), ['2026-12-14', '2026-12-20']);
assert.deepEqual(range('week', sun, 1).map(key), ['2026-12-07', '2026-12-13']);
assert.deepEqual(range('month', sun, 1).map(key), ['2026-11-01', '2026-11-30']);
assert.deepEqual(range('year', sun, 1).map(key), ['2025-01-01', '2025-12-31']);
const ps = periodStats(days, H, new Date(2026, 0, 1), new Date(2026, 0, 4));
assert.equal(ps.n, 4); assert.equal(ps.logged, 3); assert.equal(ps.good, 3);
assert.equal(ps.habits.a.hits, 3); assert.equal(ps.habits.b.avg, (4 + 4 + 3) / 4);
assert.equal(fitWork('2026-12-14', 480, 30), 480); // no fixed hours set: plans stay put
console.log('ok');
