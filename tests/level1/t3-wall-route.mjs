// Fix 3: no side-wall route gets past the guards. Tries BOTH walls (+z "left" and -z "right"):
// hug the wall, and when a solid stall blocks, step into the alley just far enough to pass it, then return to the wall.
// Pass = the gate is NOT reached (caught / game over first). Baseline d839433 reaches the gate on both walls.
import { startLevel1, snap, walkTo, sleep, results } from './common.mjs';
// SwiftShader can stall input for ~50 s right after a catch on the -z wall; give CDP calls time to finish.
if (!process.env.CDP_TIMEOUT_MS) process.env.CDP_TIMEOUT_MS = '120000';
const R = results();
// Each route starts in a fresh tab; pages left open by an earlier route keep rendering on SwiftShader.
async function closeGamePages() {
  const ts = await (await fetch('http://127.0.0.1:9341/json')).json();
  if (!ts.some(t => t.type === 'page' && t.url === 'about:blank')) await fetch('http://127.0.0.1:9341/json/new?about:blank', { method: 'PUT' }).catch(() => {});
  for (const t of ts) if (t.type === 'page' && /^http/.test(t.url)) await fetch('http://127.0.0.1:9341/json/close/' + t.id).catch(() => {});
  await sleep(800);
}
for (const side of [1, -1]) {
  await closeGamePages();
  const name = side > 0 ? '+z wall (left)' : '-z wall (right)';
  const { c, D } = await startLevel1(820, 1180);
  const stalls = side > 0 ? [10, 34] : [22, 46];
  const wz = 4.0 * side, az = 1.7 * side;
  const wps = [[3.5, wz]];
  for (const sx of stalls) wps.push([sx - 2.6, wz], [sx - 2.6, az], [sx + 2.6, az], [sx + 2.6, wz]);
  wps.push([64, wz], [67.5, 0]);
  let lives0 = 3, lost = 0, reached = false, ended = false, caughtSeen = false, livesUnreadable = 0; const trace = []; const lifeLog = [];
  for (const [tx, tz] of wps) {
    const r = await walkTo(c, D, tx, tz, 0.5, 25000);
    const s = r.s || await snap(c);
    if (s.lives === null && s.joy) livesUnreadable++;
    if (s.lives !== null && s.lives < lives0) { lost += lives0 - s.lives; lifeLog.push(`${lives0}->${s.lives} at (${s.player ? s.player.x.toFixed(1) : '?'})`); lives0 = s.lives; }
    if (/Caught/.test(s.status || '')) caughtSeen = true;
    if (s.player) trace.push(`(${tx},${tz})->(${s.player.x.toFixed(1)},${s.player.z.toFixed(1)}) L${s.lives}`);
    if ((s.player && s.player.x > 64.5) || /Level 2/.test(s.level) || /Level 1 complete|Objective complete/.test(s.body || '')) { reached = true; break; }
    if (r.ended || !s.joy) { ended = true; break; }
  }
  await sleep(1500);
  const end = await snap(c);
  if (/Level 2/.test(end.level)) reached = true;
  const gameOver = /no lives left|Road Ended/i.test(end.body || '');
  if (gameOver && lives0 > 0) { lost += lives0; lifeLog.push(`${lives0}->0 game over`); lives0 = 0; }
  R.check(`${name}: wall route does not reach the gate`, !reached, { reached, ended, endLevel: end.level, trace });
  R.check(`${name}: guard catches cost lives (livesLost > 0)`, lost > 0 && livesUnreadable === 0, { livesLost: lost, livesLeft: lives0, lifeLog, caughtSeen, gameOver, livesUnreadable });
}
R.finish();
