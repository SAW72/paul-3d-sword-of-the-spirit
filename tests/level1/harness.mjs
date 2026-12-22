import fs from 'fs';
export const sleep = (ms) => new Promise(r => setTimeout(r, ms));
export const PORT = +(process.env.GAME_PORT || 8823);
export const OUT = process.env.SHOT_DIR || '/tmp/sword-l1-shots';
fs.mkdirSync(OUT, { recursive: true });

export async function connect() {
  const ts = await (await fetch('http://127.0.0.1:9341/json')).json();
  const page = ts.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map(); const logs = [];
  const send = (method, params = {}, timeout = +(process.env.CDP_TIMEOUT_MS || 30000)) => new Promise((res, rej) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); rej(new Error('CDP timeout ' + method)); } }, timeout); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } else if (d.method === 'Runtime.consoleAPICalled' && ['error'].includes(d.params.type)) logs.push('console.error: ' + d.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 250)); else if (d.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 300)); else if (d.method === 'Network.responseReceived' && d.params.response.status >= 400) logs.push('HTTP ' + d.params.response.status + ' ' + d.params.response.url); };
  await new Promise(r => ws.onopen = r);
  await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
  const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result?.result?.value; };
  const shot = async (n) => { const s = await send('Page.captureScreenshot', { format: 'png' }, 60000); const p = OUT + '/' + n + '.png'; fs.writeFileSync(p, Buffer.from(s.result.data, 'base64')); return p; };
  return { send, ev, shot, logs, ws };
}

// touch: true emulates a touch device; false = desktop mouse, no touch points
export async function open(w, h, { touch = true } = {}) {
  const c = await connect();
  await c.send('Network.setBypassServiceWorker', { bypass: true });
  await c.send('Network.setCacheDisabled', { cacheDisabled: true });
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync(new URL('./probe.js', import.meta.url), 'utf8') });
  await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: touch });
  await c.send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
  if (!touch) {
    // Desktop: headless Chrome reports touch points even with touch emulation off, so hide them.
    await c.send('Page.addScriptToEvaluateOnNewDocument', { source: "try{Object.defineProperty(navigator,'maxTouchPoints',{get:()=>0});delete window.ontouchstart;delete Window.prototype.ontouchstart;}catch(e){};" });
  }
  await c.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html?fresh=${Date.now()}` });
  await sleep(3500);
  await c.ev('try{localStorage.clear()}catch(e){}; try{navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister()))}catch(e){}');
  await c.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html?fresh=${Date.now()}` });
  await sleep(3500);
  // Re-apply the viewport override after loading and verify it took (it was seen lagging or reset).
  for (let i = 0; i < 14; i++) {
    if (i === 7) { await c.send('Emulation.clearDeviceMetricsOverride'); await sleep(400); }
    await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: touch });
    await sleep(900);
    const d = await c.ev('[innerWidth, innerHeight]');
    if (d[0] === w && d[1] === h) break;
  }
  const d = await c.ev('[innerWidth, innerHeight]');
  if (d[0] !== w || d[1] !== h) throw new Error(`viewport is ${d} not ${w}x${h}`);
  if (!touch) await c.ev("try{delete window.ontouchstart}catch(e){}"); // headless re-adds it during load
  c.touch = touch;
  return c;
}

export async function tap(c, x, y) {
  if (c.touch) {
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 9 }] });
    await sleep(70);
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
}
export async function rect(c, sel) {
  return c.ev(`(()=>{const e=${sel}; if(!e) return null; const r=e.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2,l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}})()`);
}
export async function tapSel(c, sel) {
  // Only the title-screen start button may need scrolling into view on short screens.
  await c.ev(`(()=>{const e=${sel}; if(e){const r=e.getBoundingClientRect(); if(r.top<0||r.bottom>innerHeight) e.scrollIntoView({block:'center'});}})()`);
  await sleep(300);
  const r = await rect(c, sel);
  if (!r) throw new Error('no element ' + sel);
  await tap(c, r.x, r.y);
  return r;
}
export const BEGIN = `[...document.querySelectorAll('button')].find(b=>/Begin the Journey/.test(b.textContent))`;
export async function begin(c) {
  await tapSel(c, BEGIN);
  await sleep(5500);
}
export const state = (c) => c.ev('window.__read ? window.__read() : null');
export const me = (s) => s && s.chars ? s.chars.find(ch => ch.role === 'disciple') : null;

// Multi-touch manager: keeps several touch points down at once (joystick + look pad).
export function touches(c) {
  const pts = new Map();
  const list = () => [...pts.entries()].map(([id, p]) => ({ x: p.x, y: p.y, id }));
  return {
    async down(id, x, y) { pts.set(id, { x, y }); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: list() }); },
    async move(id, x, y) { pts.set(id, { x, y }); await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: list() }); },
    async up(id) { const p = pts.get(id); pts.delete(id); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: p ? [{ x: p.x, y: p.y, id }] : [] }); },
    has(id) { return pts.has(id); }
  };
}

// Joystick steering. Camera yaw starts at PI/2: forward = +X, screen right = -Z.
// stick up (dy<0) = forward. So dx_stick = -fz, dy_stick = -fx for world direction (fx, fz).
export function driver(c, T) {
  let cur = null;
  return {
    async set(sdx, sdy) {
      if (sdx === 0 && sdy === 0) { if (cur) { await T.up(1); cur = null; } return; }
      const b = await rect(c, "document.getElementById('paul-joy-base')");
      if (!b) { cur = null; return; }
      const tx = b.x + sdx * 40, ty = b.y + sdy * 40;
      if (!cur) await T.down(1, tx, ty); else await T.move(1, tx, ty);
      cur = { sdx, sdy };
    },
    async world(fx, fz) { const d = Math.hypot(fx, fz) || 1; await this.set(-fz / d, -fx / d); },
    async stop() { await this.set(0, 0); }
  };
}
