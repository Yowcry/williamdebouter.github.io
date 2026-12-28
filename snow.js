/* Interactive snow. Usage: <script src="/snow.js" defer></script>
   Move the cursor to push flakes. Press on the pile, drag, and release to throw a snowball. */
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const DENSITY = 9000, SPEED = 40, WIND = 10;
  const PUSH = 90;       // cursor reach in pixels
  const MAX_PILE = 70;   // tallest snow pile in pixels
  const STEP = 6;        // width of one pile column

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;z-index:9999;pointer-events:none";
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");

  let w, h, flakes = [], pile = [], balls = [], held = null, last = performance.now();
  const mouse = { x: -999, y: -999, vx: 0, vy: 0 };

  const newFlake = (y) => {
    const d = Math.random();
    return { x: Math.random() * w, y: y ?? Math.random() * h, r: 0.6 + d * 2.2,
             v: SPEED * (0.5 + d), a: 0.35 + d * 0.6, p: Math.random() * 6.28, dx: 0, dy: 0 };
  };
  const column = (x) => Math.max(0, Math.min(pile.length - 1, Math.floor(x / STEP)));
  const floor = (x) => h - pile[column(x)];

  function addSnow(x, amount) {
    const i = column(x);
    for (let k = -2; k <= 2; k++) {
      const j = i + k;
      if (j >= 0 && j < pile.length) pile[j] = Math.min(MAX_PILE, pile[j] + amount * (3 - Math.abs(k)) / 9);
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1, oldWidth = w;
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * ratio; canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (w === oldWidth) return;
    flakes = Array.from({ length: Math.round(w * h / DENSITY) }, () => newFlake());
    pile = new Array(Math.ceil(w / STEP)).fill(0);
  }

  function move(e) {
    const x = e.clientX, y = e.clientY;
    mouse.vx = mouse.x < 0 ? 0 : x - mouse.x;
    mouse.vy = mouse.y < 0 ? 0 : y - mouse.y;
    mouse.x = x; mouse.y = y;
  }

  const onPile = (x, y) => pile[column(x)] > 4 && y > floor(x) - 15;
  const isControl = (t) => t.closest && t.closest("a,button,input,textarea,select,summary,[role=button]");

  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", (e) => {
    move(e);
    if (e.button !== 0 || isControl(e.target) || !onPile(e.clientX, e.clientY)) return;
    e.preventDefault();
    held = { x: e.clientX, y: e.clientY, r: 8, vx: 0, vy: 0 };
  });
  // On phones, stop the page scrolling only when the touch starts on the pile.
  window.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    if (!isControl(e.target) && onPile(t.clientX, t.clientY)) e.preventDefault();
  }, { passive: false });

  const release = () => {
    if (held) {
      held.vx = mouse.vx * 40; held.vy = mouse.vy * 40;
      balls.push(held); held = null;
    }
  };
  window.addEventListener("pointerup", (e) => {
    release();
    if (e.pointerType !== "mouse") mouse.x = mouse.y = -999;
  });
  window.addEventListener("pointercancel", () => { release(); mouse.x = mouse.y = -999; });

  function splat(b) {
    addSnow(b.x, b.r);
    for (let i = 0; i < b.r * 2; i++) {
      const f = newFlake(b.y);
      f.x = b.x; f.dx = (Math.random() - 0.5) * 400; f.dy = -Math.random() * 300;
      f.extra = true;
      flakes.push(f);
    }
  }

  const dot = (x, y, r, a) => {
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  };

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    ctx.clearRect(0, 0, w, h);

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      const ox = f.x - mouse.x, oy = f.y - mouse.y, dist = Math.hypot(ox, oy);
      if (dist < PUSH && dist > 0) {
        const force = (1 - dist / PUSH) * 900 * dt;
        f.dx += ox / dist * force; f.dy += oy / dist * force;
      }
      f.dx *= 0.94; f.dy *= 0.94;
      f.x = (f.x + (WIND + Math.sin(now / 1000 + f.p) * 15 + f.dx) * dt + w) % w;
      f.y += (f.v + f.dy) * dt;
      if (f.y >= floor(f.x)) {
        addSnow(f.x, f.r * 4);
        if (f.extra) flakes.splice(i, 1);
        else Object.assign(f, newFlake(-5));
        continue;
      }
      dot(f.x, f.y, f.r, f.a);
    }

    // Let steep spots slide so the pile stays soft.
    for (let i = 1; i < pile.length; i++) {
      const diff = pile[i] - pile[i - 1];
      if (Math.abs(diff) > 2) { pile[i] -= diff * 0.2; pile[i - 1] += diff * 0.2; }
    }
    ctx.fillStyle = "rgba(240,246,255,0.95)";
    ctx.beginPath();
    ctx.moveTo(0, h);
    pile.forEach((p, i) => ctx.lineTo(i * STEP, h - p));
    ctx.lineTo(w, h - pile[pile.length - 1]);
    ctx.lineTo(w, h);
    ctx.fill();

    if (held) {
      const i = column(mouse.x);
      if (mouse.y + held.r > floor(mouse.x) - 10) pile[i] = Math.max(0, pile[i] - 2);
      held.r = Math.min(30, held.r + (4 + Math.abs(mouse.vx)) * dt);
      held.x = mouse.x; held.y = mouse.y;
      dot(held.x, held.y, held.r, 1);
    }
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < b.r || b.x > w - b.r || b.y + b.r >= floor(b.x)) {
        splat(b); balls.splice(i, 1);
      } else dot(b.x, b.y, b.r, 1);
    }
    mouse.vx *= 0.8; mouse.vy *= 0.8;
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);
})();
