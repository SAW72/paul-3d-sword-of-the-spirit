// Fix 4: market stalls are solid, the camera stays out of them, and hiding at stalls still works.
import { startLevel1, snap, walkTo, sleep, results, STALLS, STALL_HX, STALL_HZ, inHideZone } from './common.mjs';
const R = results();
const inStall = (x, z, m = 0) => STALLS.some(s => Math.abs(x - s.x) < STALL_HX + m && Math.abs(z - s.z) < STALL_HZ + m);
const { c, D } = await startLevel1(820, 1180);
// 1) walk along the +z wall straight into stall 1 (x 10)
await walkTo(c, D, 4, 4.0, 0.4, 15000);
await D.world(1, 0.3);
let inside = 0, hiddenSeen = false, camInside = 0, samples = 0;
const t = Date.now();
while (Date.now() - t < 9000) {
  const s = await snap(c); samples++;
  if (s.player && inStall(s.player.x, s.player.z, -0.05)) inside++;
  if (/Hidden/.test(s.status)) hiddenSeen = true;
  if (s.cam && inStall(s.cam.x, s.cam.z, 0) && s.cam.y < 2.76) camInside++;
  await sleep(200);
}
await D.stop();
let s = await snap(c);
R.check('player cannot walk into stall 1', inside === 0, { samplesInsideStall: inside, samples, player: s.player });
R.check('player stopped at stall 1 is hidden (hiding still works)', hiddenSeen && inHideZone(s.player), { hiddenSeen, player: s.player, status: s.status.split('\n')[0] });
// 2) push into the stall from the alley side
await walkTo(c, D, 10, 0.5, 0.5, 12000);
await D.world(0, 1);
inside = 0; samples = 0;
const t2 = Date.now();
while (Date.now() - t2 < 6000) {
  const q = await snap(c); samples++;
  if (q.player && inStall(q.player.x, q.player.z, -0.05)) inside++;
  if (q.cam && inStall(q.cam.x, q.cam.z, 0) && q.cam.y < 2.76) camInside++;
  await sleep(200);
}
await D.stop(); await sleep(500);
s = await snap(c);
R.check('player cannot walk into stall 1 from the alley', inside === 0, { samplesInsideStall: inside, samples, player: s.player });
R.check('camera never inside a stall while pushing against it', camInside === 0, { camInsideSamples: camInside, cam: s.cam });
// 3) camera: stand just past stall 1 on the +z wall and turn the view all the way round with the LOOK pad
const look = await c.ev(`(()=>{const r=document.getElementById('paul-look-pad').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
async function turn(px) { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: look.x, y: look.y, id: 3 }] }); const steps = Math.round(Math.abs(px) / 6); for (let i = 1; i <= steps; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: look.x + Math.sign(px) * i * 6, y: look.y, id: 3 }] }); await sleep(50); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(500); }
await walkTo(c, D, 13.4, 4.0, 0.6, 15000);
await sleep(500);
camInside = 0; let cn = 0; const camTrace = []; let turned = 0; let prevRy = null;
for (let k = 0; k < 16; k++) {
  await turn(24);
  const q = await snap(c); if (!q.cam || !q.joy) break; cn++;
  if (prevRy !== null) turned += Math.abs(q.cam.ry - prevRy); prevRy = q.cam.ry;
  if (inStall(q.cam.x, q.cam.z, 0) && q.cam.y < 2.76) camInside++;
  camTrace.push([+q.cam.x.toFixed(1), +q.cam.z.toFixed(1)]);
}
s = await snap(c);
R.check('camera never inside a stall while turning the view beside stall 1', cn > 0 && camInside === 0, { camInsideSamples: camInside, samples: cn, player: s.player, camTrace });
R.check('LOOK pad drag turns the camera', turned > 0.5, { totalRyChange: +turned.toFixed(2) });
R.finish(c);
