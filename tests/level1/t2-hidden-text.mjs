// Fix 2: "Hidden" text clears when the player leaves a stall; hiding itself still works.
import { startLevel1, snap, walkTo, sleep, results, inHideZone } from './common.mjs';
const R = results();
const { c, D } = await startLevel1(820, 1180);
const flat = (s) => s.replace(/\n/g, ' | ').slice(0, 120);
// stall 1 is at (10, 3.5); stand just west of it along the +z wall, inside its hide zone
await walkTo(c, D, 8.0, 4.0, 0.4, 15000);
await sleep(600);
let s = await snap(c);
R.check('inside stall hide zone the player is hidden', inHideZone(s.player) && /Hidden/.test(s.status), { p: s.player, status: flat(s.status) });
R.check('hidden player looks faded', s.player.op !== null && s.player.op < 1, s.player.op);
// leave the stall toward the open alley
await walkTo(c, D, 8.0, 0.0, 0.5, 12000);
await sleep(800);
s = await snap(c);
R.check('after leaving the stall the player is not in a hide zone', !inHideZone(s.player), s.player);
R.check('"Hidden" text clears after leaving the stall', !/Hidden/.test(s.status), flat(s.status));
R.check('level objective text is back after leaving', /Reach the City Gate/.test(s.status), flat(s.status));
R.check('player opacity is back to normal', s.player.op === 1, s.player.op);
R.finish(c);
