// Fix 1: landscape 1180x820 fits with no scrolling; 3D view, both sticks and Skip on screen. Portrait 820x1180 still fits.
import { open, begin, sleep, results } from './common.mjs';
const R = results();
const measure = (c) => c.ev(`(()=>{const R=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {t:Math.round(r.top),b:Math.round(r.bottom),l:Math.round(r.left),r:Math.round(r.right)}};
  return {vw:innerWidth,vh:innerHeight,scrollY,pageH:document.documentElement.scrollHeight,pageW:document.documentElement.scrollWidth,
  canvas:R(document.querySelector('#phaser-container canvas')),joy:R(document.getElementById('paul-joy-base')),look:R(document.getElementById('paul-look-pad')),
  skip:R([...document.querySelectorAll('button')].find(b=>/Skip 3D/.test(b.textContent)))}})()`);
const inside = (r, m) => r && r.t >= 0 && r.l >= 0 && r.b <= m.vh && r.r <= m.vw;
let last;
for (const [W, H, name] of [[1180, 820, 'landscape 1180x820'], [820, 1180, 'portrait 820x1180']]) {
  const c = await open(W, H);
  await begin(c);
  await c.ev('window.scrollTo(0,0)'); await sleep(500);
  const m = await measure(c); last = c;
  const noScroll = m.pageH <= m.vh + 1 && m.pageW <= m.vw + 1 && m.scrollY === 0;
  R.check(`${name}: page does not scroll`, noScroll, { pageH: m.pageH, vh: m.vh, pageW: m.pageW, vw: m.vw });
  R.check(`${name}: 3D view fully on screen`, inside(m.canvas, m), m.canvas);
  R.check(`${name}: left stick on screen`, inside(m.joy, m), m.joy);
  R.check(`${name}: LOOK pad on screen`, inside(m.look, m), m.look);
  R.check(`${name}: Skip on screen`, inside(m.skip, m), m.skip);
  if (W > H && process.env.SHOT_DIR) await c.shot('t1-landscape-1180x820');
}
R.finish(last);
