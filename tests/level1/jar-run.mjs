// Jar run, real touch only: Begin tap, left stick to move, LOOK pad drag, Pick up / Place button taps.
// Route: hide at stalls, and only cross open ground when no guard is within reach along x (guards watch the full alley width).
// usage: node jar-run.mjs <portrait|landscape>
import { startLevel1, snap, walkTo, sleep, rect, tap, results } from './common.mjs';
const orient = process.argv[2] || 'portrait';
const [W, H] = orient === 'landscape' ? [1180, 820] : [820, 1180];
const R = results();
const { c, D } = await startLevel1(W, H);
const tag = `jar-${orient}`;
const shot = (n) => process.env.SHOT_DIR ? c.shot(`${tag}-${n}`) : null;
const log = [];
const livesOf = (s) => ((s.body || '').match(/❤️\s*(\d)/) || [])[1] || '?';
const fmt = (s) => `${s.player ? `(${s.player.x.toFixed(1)},${s.player.z.toFixed(1)})` : 'gone'} g=[${(s.guards || []).map(g => g.x.toFixed(0)).join(',')}] L${livesOf(s)} ${/Hidden/.test(s.status || '') ? 'Hidden' : ''}`;
async function leg(tx, tz, label, ms = 20000, tol = 0.6) {
  const tr = [];
  const r = await walkTo(c, D, tx, tz, tol, ms, { onStep: async (st) => { const p = st.player; if (p && tr.length < 400) tr.push(`${p.x.toFixed(1)},${p.z.toFixed(1)}/L${(((st.body||'').match(/❤️\s*(\d)/)||[])[1])}/Y${st.cam?st.cam.ry.toFixed(2):'?'}/${(st.status||'').slice(0,6).replace(/\\n/g,' ')}/G${st.guards.map(g=>g.x.toFixed(0)).join(',')}`); } });
  if (/stall [34]|gate/.test(label)) log.push('  trace ' + label + ': ' + tr.filter((_, i) => i % 2 === 0).join(' '));
  const s = r.s || await snap(c);
  log.push(`${label} -> ${fmt(s)}${r.ended ? ' ENDED' : ''}${r.timeout ? ' TIMEOUT' : ''}${r.stuck ? ' STUCK' : ''}`);
  return s;
}
// Wait (while hidden at a stall) until every guard is at least `gap` away in x from the player and from the path ahead up to aheadX.
async function waitSafe(gap, aheadX, maxMs = 25000) {
  const t = Date.now();
  while (Date.now() - t < maxMs) {
    const s = await snap(c); if (!s.joy || !s.player) return s;
    const lo = Math.min(s.player.x, aheadX) - gap, hi = Math.max(s.player.x, aheadX) + gap;
    if (!s.guards.some(g => g.x > lo && g.x < hi)) return s;
    await sleep(200);
  }
  return snap(c);
}
async function tapCarry() { const b = await rect(c, "document.getElementById('adv-carry-btn')"); if (!b || b.w === 0) return null; await tap(c, b.x, b.y); await sleep(1400); return snap(c); }
async function lookDrag(dir) {
  const look = await rect(c, "document.getElementById('paul-look-pad')");
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: look.x, y: look.y, id: 3 }] });
  for (let i = 1; i <= 8; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: look.x + dir * i * 8, y: look.y, id: 3 }] }); await sleep(40); }
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(800);
}
await shot('start');
// LOOK pad check before moving, then turn back so stick directions stay aligned
const before = (await snap(c)).cam;
await lookDrag(1);
const after = (await snap(c)).cam;
R.check(`${orient}: LOOK pad drag turns the camera`, before && after && Math.abs(after.ry - before.ry) > 0.15, { before: before && +before.ry.toFixed(2), after: after && +after.ry.toFixed(2) });
await lookDrag(-1); { const q = await snap(c); log.push(`yaw after look restore ry=${q.cam && q.cam.ry.toFixed(2)}`); }

// stall 1 (10, +3.5)
await leg(4, 4.0, 'to +z wall');
await leg(8.0, 4.0, 'hide at stall 1', 15000, 0.3);
await sleep(700);
let s = await snap(c);
R.check(`${orient}: hiding at stall 1 works`, /Hidden/.test(s.status), s.status.split('\n')[0]);
// Leave stall 1 while Guard 1 is east of us and walking east, so we follow behind it toward stall 2.
{
  const t = Date.now(); let p1 = null;
  while (Date.now() - t < 45000) {
    const q = await snap(c); if (!q.joy || !q.player) break;
    const g1 = q.guards[0];
    const east = g1 && p1 !== null && g1.x > p1;
    if (g1) p1 = g1.x;
    if (g1 && east && g1.x >= 15 && g1.x <= 21) { log.push(`stall1 wait ok g1=${g1.x.toFixed(1)}`); break; }
    await sleep(120);
  }
}
await leg(7.6, 1.8, 'around stall 1');
await leg(12.8, 1.8, 'past stall 1');
// stall 2 (22, -3.3)
await leg(20.0, -3.9, 'hide at stall 2');
// jar at (27, 4): reach is 7, so approach from the alley side of stall 3 is not needed; go to (25, 3.9)
// Leave stall 2 only when Guard 1 is well west and Guard 2 is east of stall 3 and walking east.
{
  const t = Date.now(); let p1 = null, p2 = null;
  while (Date.now() - t < 75000) {
    const q = await snap(c); if (!q.joy || !q.player) break;
    const g1 = q.guards[0], g2 = q.guards[1];
    const g2east = g2 && p2 !== null && g2.x > p2;
    if (g1) p1 = g1.x;
    if (g2) p2 = g2.x;
    if (g1 && g2 && g1.x <= 18 && g2east && g2.x >= 33.5) { log.push(`stall2 wait ok g1=${g1.x.toFixed(1)} g2=${g2.x.toFixed(1)}`); break; }
    await sleep(150);
  }
}
await leg(31.9, 3.9, 'hide at stall 3 (jar in reach)');
await sleep(600);
s = await snap(c);
if (s.btn !== 'Pick up') { await leg(28.5, 3.9, 'closer to jar'); }
s = await snap(c);
R.check(`${orient}: Pick up button shown near jar`, s.btn === 'Pick up', { btn: s.btn, hint: s.hint });
await shot('near-jar');
s = await tapCarry();
R.check(`${orient}: tap Pick up holds the jar`, s && s.player && s.player.carry === 'hold', s && s.player && s.player.carry);
await shot('holding-jar');
s = await snap(c);
if (s.btn === 'Place') { s = await tapCarry(); R.check(`${orient}: tap Place puts the jar down`, s && s.player && s.player.carry !== 'hold', s && s.player && s.player.carry); await sleep(800); s = await snap(c); }
else R.check(`${orient}: Place button shown while holding`, false, s.btn);
if (s.btn === 'Pick up') s = await tapCarry();
R.check(`${orient}: jar picked up again`, s && s.player && s.player.carry === 'hold', s && s.player && s.player.carry);
// stall 3 (34, +3.4)
await leg(31.9, 3.9, 'back to stall 3 hide');
{
  const t = Date.now(); let prev2 = null, prev3 = null; const wt = [];
  while (Date.now() - t < 100000) {
    const q = await snap(c); if (!q.joy || !q.player) break;
    const g2 = q.guards[1], g3 = q.guards[2];
    const g2west = g2 && prev2 !== null && g2.x < prev2;
    const g3east = g3 && prev3 !== null && g3.x > prev3;
    if (g2) prev2 = g2.x;
    if (g3) prev3 = g3.x;
    if (false) wt.push(`${q.player?q.player.x.toFixed(1)+','+q.player.z.toFixed(1):'x'}/${(q.status||'').slice(0,6)}/L${(q.body||'').match(/❤️\s*(\d)/)?.[1]}/G${q.guards.map(g=>g.x.toFixed(0)).join(',')}`);
    if (g2 && g3 && g2west && g2.x <= 29.6 && g2.x >= 26.3 && g3east && g3.x >= 47 && g3.x <= 56.5) { log.push(`stall3 wait ok (g2 heading west) g2=${g2.x.toFixed(1)} g3=${g3.x.toFixed(1)} t=${((Date.now()-t)/1000).toFixed(1)}`); log.push('  wait3: ' + wt.join(' ')); break; }
    await sleep(150);
    if (Date.now() - t >= 100000) log.push('stall3 wait TIMEOUT'); log.push('  wait3: ' + wt.join(' '));
  }
}
await leg(31.6, 1.8, 'around stall 3');
await leg(36.8, 1.8, 'past stall 3');
await leg(44.0, -3.9, 'hide at stall 4');
// Guard 3 patrols x 44..58. While it is far east (g3 >= 53), slip around the front of stall 4 to its east side (still hidden).
{
  const t = Date.now();
  while (Date.now() - t < 60000) {
    const q = await snap(c); if (!q.joy || !q.player) break;
    const g3 = q.guards[2];
    if (g3 && g3.x >= 53) { log.push(`stall4 go-east ok g3=${g3.x.toFixed(1)}`); break; }
    await sleep(120);
  }
}
await leg(44.0, -1.75, 'around front of stall 4');
await leg(48.0, -1.75, 'east side of stall 4 front');
await leg(48.0, -3.9, 'east side of stall 4', 15000, 0.3);
// wait hidden there until Guard 3 walks west past us
{
  const t = Date.now();
  while (Date.now() - t < 60000) {
    const q = await snap(c); if (!q.joy || !q.player) break;
    const g3 = q.guards[2];
    if (g3 && g3.x <= 45.5) { log.push(`stall4 wait ok g3=${g3.x.toFixed(1)} hidden=${/Hidden/.test(q.status)} p=${q.player.x.toFixed(1)},${q.player.z.toFixed(1)}`); break; }
    await sleep(120);
  }
}
await leg(62, -1.0, 'toward gate', 30000);
await leg(67.5, 0.0, 'into gate', 20000);
const seen = { complete: false, level2: false };
const t = Date.now();
while (Date.now() - t < 15000) {
  const q = await snap(c);
  if (/Level 1 complete|Objective complete/.test(q.body || '') || /Objective complete/.test(q.status || '')) seen.complete = true;
  if (/Level 2/.test(q.level || '')) { seen.level2 = true; break; }
  await sleep(200);
}
await sleep(2500);
const end = await snap(c);
if (/Level 2/.test(end.level || '')) seen.level2 = true;
const endShot = await shot('end');
console.log('END body:', JSON.stringify((end.body||'').slice(0,200)), 'lives-display', await c.ev(`(document.getElementById('lives-display')||{}).innerText||''`));
R.check(`${orient}: Level 1 completed`, seen.complete || seen.level2, seen);
R.check(`${orient}: Level 2 loaded`, seen.level2, { level: end.level });
console.log('ROUTE', JSON.stringify(log));
console.log('shot', endShot || '');
R.finish(c);
