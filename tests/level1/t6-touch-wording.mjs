// Fix 6: on touch devices hints say tap / Pick up, not "press E". Desktop keeps the key hint.
import { open, begin, sleep, startLevel1, snap, walkTo, rect, tap, results } from './common.mjs';
const R = results();
const flat = (s) => s.replace(/\n/g, ' | ');
const texts = (c) => c.ev(`(()=>{const g=id=>{const e=document.getElementById(id);return e?e.innerText:''};const h=document.getElementById('adv-carry-hint');const n=document.querySelector('#level-content .narrative');return {status:g('adv-status'),hint:h&&getComputedStyle(h).display!=='none'?h.textContent:'',narrative:n?n.innerText:''}})()`);
{
  const { c, D } = await startLevel1(820, 1180);
  let t = await texts(c);
  R.check('touch: level objective has no "press E"', !/press E/i.test(t.status), flat(t.status));
  R.check('touch: level objective mentions tap / Pick up', /tap|Pick up/i.test(t.status), flat(t.status));
  R.check('touch: narrative has no "press E"', !/press E/i.test(t.narrative), flat(t.narrative));
  R.check('touch: narrative mentions tap Pick up and tap Place', /tap Pick up/.test(t.narrative) && /tap Place/.test(t.narrative), flat(t.narrative));
  await walkTo(c, D, 25.5, 3.9, 1.0, 40000);
  await sleep(800);
  t = await texts(c);
  const s = await snap(c);
  R.check('touch: near-jar hint is shown', !!t.hint, t.hint);
  R.check('touch: near-jar hint has no "E" key wording', !!t.hint && !/\bE\b/.test(t.hint) && !/press/i.test(t.hint), t.hint);
  if (s.btn === 'Pick up') {
    const b = await rect(c, "document.getElementById('adv-carry-btn')");
    await tap(c, b.x, b.y); await sleep(1500);
    t = await texts(c);
    R.check('touch: holding-jar hint says tap, not "press E"', !!t.hint && !/press E/i.test(t.hint) && /tap/i.test(t.hint), t.hint);
  } else R.check('touch: Pick up button visible near jar', false, s.btn);
}
{
  const c = await open(1280, 900, { touch: false });
  await begin(c); await sleep(500);
  const t = await texts(c);
  const touch = await c.ev(`('ontouchstart' in window) || navigator.maxTouchPoints > 0`);
  R.check('desktop: emulated as non-touch', !touch, { touch });
  R.check('desktop: objective still says "press E"', /press E/.test(t.status), flat(t.status));
  R.check('desktop: narrative still says "press E"', /press E/.test(t.narrative), flat(t.narrative));
  R.finish(c);
}
