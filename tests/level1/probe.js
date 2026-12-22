(() => {
  const P = window.__probe = { frames: 0, gaps: [], last: performance.now(), maxGap: 0, scenes: [], errors: [], longtasks: [] };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { const n = performance.now(); const g = n - P.last; P.frames++; if (g > P.maxGap) P.maxGap = g; if (g > 700) P.gaps.push([Math.round(n), Math.round(g)]); P.last = n; cb(t); });
  window.addEventListener('error', e => P.errors.push('error: ' + e.message));
  window.addEventListener('unhandledrejection', e => P.errors.push('rejection: ' + e.reason));
  try { new PerformanceObserver(l => l.getEntries().forEach(e => P.longtasks.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  const iv = setInterval(() => {
    if (window.THREE && THREE.WebGLRenderer && !P.rpatched) { P.rpatched = true; try { const WR = THREE.WebGLRenderer; const W = function (...a) { const r = Reflect.construct(WR, a, WR); const rr = r.render; r.render = function (sc, cam) { if (cam && cam.isPerspectiveCamera && sc && sc.isScene) { window.__cam = cam; if (!P.scenes.includes(sc)) P.scenes.push(sc); } return rr.apply(this, arguments); }; return r; }; W.prototype = WR.prototype; THREE.WebGLRenderer = W; } catch (e) { P.errors.push('wrap: ' + e.message); } }

    if (!window.THREE || P.patched) return; P.patched = true; clearInterval(iv);
    const add = THREE.Object3D.prototype.add;
    THREE.Object3D.prototype.add = function (...o) { if (this.isScene && !P.scenes.includes(this)) P.scenes.push(this); return add.apply(this, o); };
  }, 2);
  window.__read = () => {
    const sc = P.scenes.filter(s => s.children.length).pop();
    if (!sc) return { none: true };
    const out = { chars: [], jar: null, labels: [], cam: null };
    sc.traverse(o => {
      if (o.userData && o.userData.role) { const p = new THREE.Vector3(); o.getWorldPosition(p); out.chars.push({ role: o.userData.role, x: +p.x.toFixed(2), z: +p.z.toFixed(2), carry: o.userData.carry, op: null, visible: o.visible }); }
      if (o.name === 'water-jar') { const p = new THREE.Vector3(); o.getWorldPosition(p); out.jar = { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), parent: o.parent && o.parent.name || o.parent && o.parent.type }; }
      if (o.isSprite) { const p = new THREE.Vector3(); o.getWorldPosition(p); out.labels.push({ x: +p.x.toFixed(1), z: +p.z.toFixed(1), v: o.visible }); }
      if (window.__cam) out.cam = [+window.__cam.position.x.toFixed(2), +window.__cam.position.y.toFixed(2), +window.__cam.position.z.toFixed(2), +window.__cam.rotation.y.toFixed(3)];
      if (false) out.cam = [ +o.position.x.toFixed(2), +o.position.y.toFixed(2), +o.position.z.toFixed(2) ];
    });
    const st = document.getElementById('adv-status'); out.status = st ? st.innerText.replace(/\n/g, ' | ') : null;
    const lv = document.getElementById('adv-lives'); out.lives3d = lv ? lv.innerText : null;
    const btn = document.getElementById('adv-carry-btn'); out.btn = btn ? (getComputedStyle(btn).display !== 'none' ? btn.textContent : 'hidden') : null;
    const hint = document.getElementById('adv-carry-hint'); out.hint = hint && getComputedStyle(hint).display !== 'none' ? hint.textContent : '';
    const msg = document.getElementById('message'); out.msg = msg && getComputedStyle(msg).display !== 'none' ? msg.innerText : '';
    const ld = document.getElementById('level-display'); out.level = ld ? ld.innerText : '';
    out.frames = P.frames; out.maxGap = Math.round(P.maxGap); out.sinceLastFrame = Math.round(performance.now() - P.last);
    out.errors = P.errors.slice();
    return out;
  };
})();
