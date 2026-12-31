/* Fall: drifting leaves. Chosen from the header logo menu. */
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;z-index:9999;pointer-events:none";
  document.body.appendChild(canvas);
  let w, h, raf = 0, on = true, last = 0, items = [];
  const mouse = { x: -999, y: -999, vx: 0, vy: 0 };
  const rand = (a, b) => a + Math.random() * (b - a);
  const oval = (x, y, rx, ry, rot, color) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 6.283); ctx.fill();
  };
  window.addEventListener("pointermove", (e) => {
    if (mouse.x >= 0) { mouse.vx = e.clientX - mouse.x; mouse.vy = e.clientY - mouse.y; }
    mouse.x = e.clientX; mouse.y = e.clientY;
  }, { passive: true });

  // Three leaf shapes, drawn once as right halves and mirrored.
  const shapes = [
    [[0,-1],[.18,-.55],[.5,-.7],[.45,-.25],[1,-.35],[.75,.05],[.9,.2],[.35,.3],[.45,.65],[.08,.45]], // maple
    [[0,-1],[.3,-.8],[.2,-.6],[.55,-.45],[.32,-.2],[.62,0],[.35,.2],[.5,.45],[.18,.5],[.05,.7]],     // oak
    [[0,-1],[.22,-.75],[.42,-.45],[.52,-.1],[.48,.22],[.33,.48],[.12,.68]],                          // beech
  ].map((half) => {
    const path = new Path2D();
    [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])].forEach(([x, y]) => path.lineTo(x, y));
    path.closePath();
    return path;
  });
  // Each leaf picture is drawn once, then only copied every frame, which is far cheaper.
  const sprites = [];
  for (const color of ["#c8611f", "#a93a22", "#d99a2b", "#8a4b23"]) {
    for (const shape of shapes) {
      const c = document.createElement("canvas"), g = c.getContext("2d");
      c.width = c.height = 48;
      g.translate(24, 22); g.scale(19, 19);
      g.fillStyle = color; g.fill(shape);
      g.strokeStyle = "rgba(55,25,8,.6)"; g.lineWidth = 0.08;
      g.beginPath(); g.moveTo(0, -0.7); g.lineTo(0, 1.1); g.stroke();
      sprites.push(c);
    }
  }
  const BIN = 18, WIND = 14, PUSH = 70, MAX_RESTING = 110;
  let pile = [], resting = [], wait = 0;
  const bin = (x) => Math.max(0, Math.min(pile.length - 1, Math.floor(x / BIN)));
  const leaf = (y) => {
    const size = rand(6, 11);
    return { x: rand(0, w), y, size, v: 18 + size * 3 + rand(0, 10), dx: 0, dy: 0, p: rand(0, 6.28),
      rot: rand(0, 6.28), sprite: sprites[Math.floor(rand(0, sprites.length))] };
  };
  const ground = (l) => h - 4 - l.size * 0.6 - pile[bin(l.x)];
  function land(l) {
    l.at = bin(l.x); l.y = ground(l); l.rot = 1.57 + rand(-0.6, 0.6); l.dx = l.dy = 0;
    pile[l.at] = Math.min(20, pile[l.at] + 2);
    resting.push(l);
    if (resting.length > MAX_RESTING) unrest(0); // the oldest leaf makes room
  }
  function unrest(i) {
    const [l] = resting.splice(i, 1);
    pile[l.at] = Math.max(0, pile[l.at] - 2);
    return l;
  }
  function build() {
    pile = Array(Math.ceil(w / BIN)).fill(0);
    resting = [];
    for (let i = 0; i < Math.min(70, w / 18); i++) land(leaf(0));
    items = Array.from({ length: Math.min(45, Math.round(w / 28)) }, () => leaf(rand(-20, h * 0.9)));
  }
  function paint(l) {
    const s = l.size * 2.5;
    ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot);
    ctx.drawImage(l.sprite, -s / 2, -s / 2, s, s);
    ctx.restore();
  }
  // Leaf blower: hold to blow air out to all sides, drag to move it around.
  const RANGE = 220;
  let blowing = false; // the air itself is invisible: only the leaves move
  window.addEventListener("pointerdown", (e) => {
    if (!on || e.button !== 0 || e.target.closest("a,button,input,summary,[role=button]")) return;
    if (e.pointerType === "mouse") e.preventDefault(); // no text selection while dragging
    mouse.x = e.clientX; mouse.y = e.clientY;
    blowing = true;
  });
  for (const type of ["pointerup", "pointercancel", "blur"]) window.addEventListener(type, () => { blowing = false; });
  function blow(dt) {
    if (blowing) {
      for (let i = resting.length - 1; i >= 0; i--) {
        if (Math.hypot(resting[i].x - mouse.x, resting[i].y - mouse.y) >= RANGE) continue;
        const l = unrest(i);
        l.dy = -rand(80, 200); l.y -= 3;
        items.push(l);
      }
      for (const l of items) {
        const ox = l.x - mouse.x, oy = l.y - mouse.y, d = Math.hypot(ox, oy) || 1;
        if (d >= RANGE) continue;
        const force = (700 + (1 - d / RANGE) * 1900) * dt; // strongest close to the pointer
        l.dx += ox / d * force;
        l.dy += oy / d * force - (l.y > ground(l) - 30 ? 700 * dt : 0); // skim up off the ground
        l.rot += 9 * dt;
      }
    }
  }

  // Falls like the snow: a slow drift with the wind, gently pushed aside by the pointer.
  function draw(dt, t) {
    blow(dt);
    // A new leaf drops in at a steady pace, whatever happens to the others, so the fall never pauses.
    wait -= dt;
    if (wait <= 0) {
      items.push(leaf(-20));
      wait = h / 48 / Math.max(12, Math.min(45, w / 28)) * rand(0.6, 1.4);
      if (items.length > 180) items.shift();
    }
    for (let i = resting.length - 1; i >= 0; i--) {
      const l = resting[i];
      if (Math.hypot(l.x - mouse.x, l.y - mouse.y) < 30 && Math.hypot(mouse.vx, mouse.vy) > 3) {
        unrest(i);
        l.dx = mouse.vx * 8; l.dy = -rand(120, 220);
        items.push(l);
      }
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const l = items[i], ox = l.x - mouse.x, oy = l.y - mouse.y, dist = Math.hypot(ox, oy);
      if (!blowing && dist < PUSH && dist > 0) {
        const force = (1 - dist / PUSH) * 900 * dt;
        l.dx += ox / dist * force; l.dy += oy / dist * force;
      }
      l.dx *= 0.94; l.dy *= 0.94;
      l.x = (l.x + (WIND + Math.sin(t + l.p) * 22 + l.dx) * dt + w) % w;
      l.y += (l.v + l.dy) * dt;
      l.rot += Math.cos(t + l.p) * 0.7 * dt;
      if (l.y < -20) { l.y = -20; l.dy = 0; } // blown leaves stay at the top edge, not far above it
      if (l.y >= ground(l) && l.v + l.dy >= 0) { // blown leaves keep flying
        land(l);
        items.splice(i, 1);
      }
    }
    for (const l of resting) paint(l);
    for (const l of items) paint(l);
  }

  let ratio = 1;
  function resize() {
    const oldWidth = w, oldHeight = h;
    ratio = Math.min(window.devicePixelRatio || 1, 1.5); // fewer pixels to repaint
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * ratio; canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (w !== oldWidth) build();
    else for (const l of items) l.y += h - oldHeight; // only the height changed: keep the piles
  }
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    // Catch size changes that arrive without a resize event, as can happen inside frames.
    if (canvas.clientWidth !== w || canvas.clientHeight !== h || Math.min(window.devicePixelRatio || 1, 1.5) !== ratio) resize();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height); // wipe every pixel, so nothing can linger
    ctx.restore();
    draw(dt, now / 1000);
    mouse.vx *= 0.8; mouse.vy *= 0.8;
    raf = requestAnimationFrame(frame);
  }
  // Off until the visitor picks this season in the logo menu (seasons.js).
  function set(value) {
    on = value;
    cancelAnimationFrame(raf);
    canvas.style.display = on ? "" : "none";
    blowing = false;
    document.documentElement.style.cursor = "";
    if (on) { resize(); last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  window.addEventListener("resize", () => { if (on) resize(); });
  set(false);
  (window.seasons = window.seasons || {}).fall = set;
})();
