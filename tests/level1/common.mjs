import { open, begin, sleep, state, me, rect, tap, touches, driver } from './harness.mjs';
export { open, begin, sleep, state, me, rect, tap, touches, driver };
export const dbg = (c) => c.ev('window.__adventure3DDebug ? window.__adventure3DDebug() : null');
export const statusText = (c) => c.ev(`(document.getElementById('adv-status')||{}).innerText || ''`);
export const levelText = (c) => c.ev(`(document.getElementById('level-display')||{}).innerText || ''`);
export async function startLevel1(w, h, opts) {
  const c = await open(w, h, opts);
  await begin(c);
  await c.ev(`document.getElementById('phaser-container').scrollIntoView({block:'center'})`);
  await sleep(600);
  const T = touches(c); const D = driver(c, T);
  return { c, T, D };
}
// Walk toward (tx, tz) with the touch joystick. Resolves when close, level ends, or timeout.
export async function goTo(c, D, tx, tz, tol, maxMs = 60000, onStep) {
  const t = Date.now();
  while (Date.now() - t < maxMs) {
    const s = await state(c); const p = me(s);
    if (!p || !/Level 1/.test(s.level || '')) { await D.stop(); return { ended: true, s }; }
    if (onStep) await onStep(p, s);
    const ex = tx - p.x, ez = tz - p.z;
    if (Math.hypot(ex, ez) <= tol) { await D.stop(); return { ok: true, p }; }
    await D.world(ex, ez);
    await sleep(250);
  }
  await D.stop(); return { timeout: true };
}
export function results() {
  const rows = [];
  return {
    check(name, pass, detail) { rows.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' :: ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); },
    finish(c) { const failed = rows.filter(r => !r.pass).length; console.log(`RESULT ${failed ? 'FAIL' : 'PASS'} (${rows.length - failed}/${rows.length})`); if (c && c.logs.length) console.log('console:', c.logs.join(' || ')); process.exit(failed ? 1 : 0); }
  };
}

// ---- shared helpers for the Level 1 suite ----
export const joyThere = (c) => c.ev("!!document.getElementById('paul-joy-base')");
export const hudLives = async (c) => { const t = await c.ev(`(document.getElementById('lives-display')||{}).innerText || ''`); const m = t.match(/\d+/); return m ? +m[0] : null; };
export const snap = (c) => c.ev(`(() => {
  const sc = window.__probe.scenes.filter(s => s.children.length).pop();
  const out = { player: null, guards: [], cam: null, jar: null };
  if (sc) sc.traverse(o => {
    if (o.userData && o.userData.role === 'disciple' && !out.player) { const p = new THREE.Vector3(); o.getWorldPosition(p); let op = null; o.traverse(m => { if (op === null && m.isMesh && m.material && !m.material.userData.isFace) op = m.material.opacity; }); out.player = { x: p.x, z: p.z, op, carry: o.userData.carry }; }
    if (o.userData && o.userData.role === 'guard') { const p = new THREE.Vector3(); o.getWorldPosition(p); out.guards.push({ x: p.x, z: p.z }); }
    if (o.name === 'water-jar') { const p = new THREE.Vector3(); o.getWorldPosition(p); out.jar = { x: p.x, z: p.z, held: o.parent !== sc }; }
  });
  if (window.__cam) out.cam = { x: window.__cam.position.x, y: window.__cam.position.y, z: window.__cam.position.z, ry: window.__cam.rotation.y };
  const st = document.getElementById('adv-status'); out.status = st ? st.innerText : '';
  const ld = document.getElementById('level-display'); out.level = ld ? ld.innerText : '';
  const lv = document.getElementById('adv-lives'); const m = ((lv && lv.innerText) || '').match(/[0-9]+/); out.lives = m ? +m[0] : null;
  out.joy = !!document.getElementById('paul-joy-base');
  out.body = document.body.innerText;
  const hint = document.getElementById('adv-carry-hint'); out.hint = hint && getComputedStyle(hint).display !== 'none' ? hint.textContent : '';
  const btn = document.getElementById('adv-carry-btn'); out.btn = btn && getComputedStyle(btn).display !== 'none' ? btn.textContent : '';
  return out;
})()`);
export const STALLS = [ { x: 10, z: 3.5 }, { x: 22, z: -3.3 }, { x: 34, z: 3.4 }, { x: 46, z: -3.2 } ];
export const STALL_HX = 1.6, STALL_HZ = 1.0;
export const inHideZone = (p) => STALLS.some(s => Math.abs(p.x - s.x) < 2.0 && Math.abs(p.z - s.z) < 1.6);
// Walk toward a point with the touch stick. Ends early when the level ends, the stick disappears,
// a life is lost (if stopOnLifeLost), or maxMs passes.
export async function walkTo(c, D, tx, tz, tol, maxMs, opts = {}) {
  const t = Date.now(); let lives0 = null; let lastProg = Date.now(); let best = Infinity;
  while (Date.now() - t < maxMs) {
    const s = await snap(c);
    if (!s.joy || !s.player || !/Level 1/.test(s.level)) { await D.stop().catch(() => {}); return { ended: true, s }; }
    if (lives0 === null) lives0 = s.lives;
    if (opts.stopOnLifeLost && s.lives < lives0) { await D.stop(); return { lostLife: true, s }; }
    if (opts.onStep) { const r = await opts.onStep(s); if (r === 'stop') { await D.stop(); return { stopped: true, s }; } }
    const ex = tx - s.player.x, ez = tz - s.player.z; const d = Math.hypot(ex, ez);
    if (d <= tol) { await D.stop(); return { ok: true, s }; }
    if (d < best - 0.1) { best = d; lastProg = Date.now(); }
    if (opts.giveUpStuckMs && Date.now() - lastProg > opts.giveUpStuckMs) { await D.stop(); return { stuck: true, s }; }
    await D.world(ex, ez);
    await sleep(200);
  }
  await D.stop(); return { timeout: true, s: await snap(c) };
}
