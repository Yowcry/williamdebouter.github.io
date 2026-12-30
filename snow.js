/* Interactive snow. Load with a script tag (src="/snow.js", defer).
   Press on the pile and drag sideways to roll a snowball. Drag up to lift it; let go to drop it,
   or flick to throw. A ball dropped from height breaks into pieces. Two or three stacked make a snowman; a fourth breaks it. */
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const DENSITY = 9000, SPEED = 40, WIND = 10;
  const PUSH = 90;       // cursor reach in pixels
  const MAX_PILE = 70;   // tallest snow pile in pixels
  const STEP = 6;        // width of one pile column
  const MAX_BALL = 22;   // biggest snowball radius
  const GRIP = 6;        // pixels of lift ignored, so bumps in the snow don't unstick a rolling ball
  const BREAK_FALL = 90; // a ball falling further than this (pixels) bursts on landing

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;z-index:9999;pointer-events:none";
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");

  let on = true, raf = 0, parts = [], w, h, flakes = [], pile = [], balls = [], held = null, last = performance.now();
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
    pile = Array.from({ length: Math.ceil(w / STEP) }, (_, i) => 30 + Math.sin(i / 11) * 4 + Math.sin(i / 5) * 1.5);
  }

  function move(e) {
    const x = e.clientX, y = e.clientY;
    mouse.vx = mouse.x < 0 ? 0 : x - mouse.x;
    mouse.vy = mouse.y < 0 ? 0 : y - mouse.y;
    mouse.x = x; mouse.y = y;
  }

  // Moves the held ball along the snow, growing it and digging a trench.
  function roll(x) {
    const b = held;
    for (const o of balls) {
      const reach = (b.r + o.r) * 0.9;
      if (Math.abs(x - b.x) < 0.5 || o.thrown || o.y + o.r < floor(x) - b.r * 2 ||
          o.x < Math.min(b.x, x) - reach || o.x > Math.max(b.x, x) + reach) continue;
      held = null; smash(o); splat(b); return; // rolled into it: both break
    }
    const moved = Math.min(80, Math.abs(x - b.x));
    if (moved && pile[column(x)] > 6) b.r = Math.min(MAX_BALL, b.r + moved * 0.06);
    b.angle = (b.angle || 0) + (x - b.x) / b.r;
    b.x = x; b.y = floor(x) - b.r * 0.8;
    for (let i = column(x - b.r * 0.7); i <= column(x + b.r * 0.7); i++) pile[i] = Math.max(5, pile[i] - moved * 0.25);
    if (moved && Math.random() < 0.25) {
      const f = newFlake(floor(x) - 4);
      Object.assign(f, { x, dx: (Math.random() - 0.5) * 120, dy: -90 - Math.random() * 80, extra: true });
      flakes.push(f);
    }
  }

  const ballAt = (x, y) => balls.find((b) => !b.thrown && Math.hypot(x - b.x, y - b.y) < b.r + 4);
  const onPile = (x, y) => ballAt(x, y) || (pile[column(x)] > 4 && y > floor(x) - 15);
  const isControl = (t) => t.closest && t.closest("a,button,input,textarea,select,summary,[role=button]");

  window.addEventListener("pointermove", move, { passive: true });
  for (const type of ["selectstart", "dragstart"]) {
    window.addEventListener(type, (e) => { if (held) e.preventDefault(); });
  }
  window.addEventListener("pointerdown", (e) => {
    move(e);
    const x = e.clientX, y = e.clientY;
    if (!on || e.button !== 0 || isControl(e.target) || !onPile(x, y)) return;
    e.preventDefault();
    held = ballAt(x, y);
    if (held) balls.splice(balls.indexOf(held), 1);
    else held = { x, y: floor(x) - 6, r: 8, vx: 0, vy: 0, seed: Math.random() * 6.28, fresh: true };
    held.gx = held.x - x; held.gy = held.y - y;
    held.sx = x; held.sy = y; // where the drag started
  });
  // On phones, stop the page scrolling only when the touch starts on the pile.
  window.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    if (on && !isControl(e.target) && onPile(t.clientX, t.clientY)) e.preventDefault();
  }, { passive: false });

  const release = () => {
    if (held) {
      if (held.fresh && held.r < 9 && !held.carried) { held = null; return; } // a click without rolling or lifting
      held.fresh = false;
      held.thrown = held.high && Math.hypot(mouse.vx, mouse.vy) > 24; // a flick throws
      held.vx = held.thrown ? mouse.vx * 40 : 0;
      held.vy = held.thrown ? mouse.vy * 40 : 0;
      // Tumble while falling.
      held.spin = held.carried ? (held.thrown ? held.vx / held.r / 2 : (Math.random() < 0.5 ? -1 : 1) * 4) : 0;
      held.on = null;
      held.dropped = !!held.carried; // only a lifted ball can be stacked
      held.dropFrom = held.carried && !held.thrown ? held.y : null; // to measure the fall
      balls.push(held); held = null;
    }
  };
  window.addEventListener("pointerup", (e) => {
    release();
    if (e.pointerType !== "mouse") mouse.x = mouse.y = -999;
  });
  window.addEventListener("pointercancel", () => { release(); mouse.x = mouse.y = -999; });

  const baseOf = (b) => { while (b.on && balls.includes(b.on)) b = b.on; return b; };
  const stacked = (b) => balls.includes(b.on) || balls.some((o) => o.on === b);
  function smash(...hits) {
    const bases = hits.map(baseOf);
    const gone = balls.filter((q) => hits.includes(q) || bases.includes(baseOf(q)));
    for (const o of gone) {
      balls.splice(balls.indexOf(o), 1); splat(o);
    }
  }

  let faces = []; // snowmen drawn in the last frame
  function shed({ head, body, size }) {
    const drop = (kind, x, y, size, side = 1) => parts.push({ kind, x, y, size, side, rot: 0, age: 0,
      vx: (Math.random() - 0.5) * 30, vy: 0, spin: (Math.random() - 0.5) * 3 });
    drop("carrot", head.x, head.y, head.r * 0.9);
    for (const side of [-1, 1]) {
      drop("eye", head.x + side * head.r * 0.33, head.y - head.r * 0.22, head.r * 0.12);
      drop("arm", body.x + side * body.r * 0.85, body.y, body.r * 1.35, side);
    }
    if (size === 3) drop("scarf", head.x, head.y + head.r, head.r * 1.2);
  }

  function splat(b) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 6.28, k = Math.sqrt(Math.random()) * b.r * 0.8;
      parts.push({ kind: "chunk", x: b.x + Math.cos(a) * k, y: b.y + Math.sin(a) * k,
        size: b.r * (0.2 + Math.random() * 0.25), vx: (Math.random() - 0.5) * 35, vy: Math.random() * 30,
        rot: 0, spin: (Math.random() - 0.5) * 3, seed: Math.random() * 6.28 });
    }
  }

  // A hard landing: the ball cracks into uneven pieces that tumble apart and merge into the snow.
  function splash(b) {
    const { x, y, r } = b;
    const piece = (px, py, size, push) => parts.push({ kind: "shard", x: px, y: py, size,
      vx: (px - x) / r * push + (Math.random() - 0.5) * 30, vy: -20 - Math.random() * push,
      rot: Math.random() * 6.28, spin: (px - x) / r * 5,
      shape: Array.from({ length: 8 }, () => 0.65 + Math.random() * 0.5) }); // jagged outline
    for (let i = 0; i < 6; i++) { // big pieces, starting where they sat inside the ball
      const a = i * 1.047 + Math.random() * 0.5, k = i ? r * 0.55 : 0;
      piece(x + Math.cos(a) * k, y + Math.sin(a) * k, r * (0.32 + Math.random() * 0.18), 85);
    }
    for (let i = 0; i < 22; i++) { // crumbs
      piece(x + (Math.random() - 0.5) * r * 1.4, y + (Math.random() - 0.3) * r, r * (0.05 + Math.random() * 0.1), 130);
    }
  }

  // Pieces tumble, then become part of the pile the moment they touch it.
  function drawShard(q, dt) {
    q.vy += 700 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.spin * dt;
    if (q.vy > 0 && q.y >= floor(q.x) - q.size * 0.55) {
      addSnow(q.x, q.size * 1.5);
      return true; // merged
    }
    const n = q.shape.length;
    const shade = ctx.createLinearGradient(q.x, q.y - q.size, q.x, q.y + q.size);
    shade.addColorStop(0, "#ffffff"); shade.addColorStop(1, "#b7c7de");
    ctx.fillStyle = shade;
    ctx.beginPath();
    q.shape.forEach((k, i) => {
      const a = q.rot + i / n * 6.283;
      ctx.lineTo(q.x + Math.cos(a) * q.size * k, q.y + Math.sin(a) * q.size * k);
    });
    ctx.closePath(); ctx.fill();
  }

  window.addEventListener("dblclick", (e) => {
    const b = on && ballAt(e.clientX, e.clientY);
    if (b) smash(b);
  });

  function line(color, width, ...points) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }

  // 0 = on the ground, 1 = on one ball, 2 = on two balls (a head)
  const level = (b) => (b.on && balls.includes(b.on) ? 1 + level(b.on) : 0);

  function drawBall(b) {
    const { x, y, r } = b;
    if (!b.on && y + r >= floor(x) - 4) {
      ctx.fillStyle = "rgba(90,115,150,0.25)";
      ctx.beginPath(); ctx.ellipse(x, floor(x) + 2, r * 1.05, r * 0.2, 0, 0, 6.283); ctx.fill();
    }
    const shade = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    shade.addColorStop(0, "#ffffff"); shade.addColorStop(0.6, "#e6edf6"); shade.addColorStop(1, "#aebfd6");
    ctx.fillStyle = shade; blob(x, y, r, b.seed ?? 1, 28, b.angle || 0); ctx.fill();
    for (let i = 0; i < 40; i++) {
      const a = (b.angle || 0) + i * 2.4, k = r * 0.92 * Math.sqrt((i + 0.5) / 40);
      circle(x + Math.cos(a) * k, y + Math.sin(a) * k, 0.8, i % 2 ? "#ffffff" : "rgba(130,155,190,0.45)");
    }
    // Dimples that turn with the ball, so you can see it roll.
    for (let i = 0; i < 6; i++) {
      const a = (b.angle || 0) + i * 2.4, k = r * (0.25 + (i % 3) * 0.22);
      circle(x + Math.cos(a) * k, y + Math.sin(a) * k, r * 0.07, "rgba(150,170,200,0.3)");
    }
    blob(x, y, r, b.seed ?? 1, 28, b.angle || 0);
    ctx.strokeStyle = "rgba(150,170,200,0.5)"; ctx.lineWidth = 1; ctx.stroke();
  }

  const circle = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); };

  // Two or three stacked balls make a snowman; a fourth is too many and it all falls apart.
  function snowmen(now) {
    const before = faces, kept = new Set();
    faces = [];
    for (const head of [...balls]) {
      if (head.thrown || !balls.includes(head) || balls.some((o) => o.on === head)) continue;
      const stack = [head];
      for (let o = head.on; o && balls.includes(o); o = o.on) stack.push(o);
      if (stack.some((o) => o.vy !== 0)) continue; // still falling
      const leaning = stack.some((o, i) => stack[i + 1] && Math.abs(o.x - stack[i + 1].x) > stack[i + 1].r * 0.4);
      if (leaning || stack.length >= 4 || (stack.length === 3 && head.r > stack[1].r * 1.2)) {
        smash(head);
        continue;
      }
      if (stack.length < 2) { head.size = 1; continue; }
      if (head.size !== stack.length) { head.size = stack.length; head.waveUntil = now + 2000; } // hello!
      const dist = Math.hypot(mouse.x - head.x, mouse.y - head.y);
      if (dist > 260) head.away = true; // must leave well before it waves again
      if (dist < 150 && head.away && now > head.waveUntil) { head.away = false; head.waveUntil = now + 2000; }
      drawSnowman(head, stack[1], stack.length, now);
      stack.forEach((o) => kept.add(o));
      // Remember where everything is, in case it has to fall next frame.
      const copy = ({ x, y, r }) => ({ x, y, r });
      faces.push({ ball: head, head: copy(head), body: copy(stack[1]), size: stack.length });
    }
    for (const f of before) if (!balls.includes(f.ball) || !kept.has(f.ball)) shed(f);
  }

  // A crooked, tapering stick with side twigs.
  function branch(x, y, side, angle, len) {
    const at = (along, off) => [x + side * (Math.cos(angle) * along - Math.sin(angle) * off) * len,
                                y - (Math.sin(angle) * along + Math.cos(angle) * off) * len];
    const bits = [
      [5.5, at(0, 0), at(0.2, -0.01), at(0.36, 0.02)], [4.6, at(0.36, 0.02), at(0.55, 0), at(0.74, 0.01)],
      [2.8, at(0.35, 0.02), at(0.39, -0.08)], // knot
      [3.4, at(0.73, 0.01), at(0.87, 0.02), at(1.04, -0.01)], [3, at(0.74, 0.01), at(0.83, 0.13), at(0.97, 0.18)],
      [2.8, at(0.76, 0.01), at(0.76, 0.17), at(0.79, 0.25)], [2.6, at(0.85, 0.02), at(0.93, -0.1)],
    ];
    for (const [width, ...pts] of bits) line("#8b6a55", width + 1, ...pts);
    for (const [width, ...pts] of bits) line("#3d2418", width, ...pts);
    line("#6b4430", 1.2, at(0.03, 0.01), at(0.35, 0.03), at(0.72, 0.02)); // light on the bark
  }

  function carrot(x, y, angle, len) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    const skin = ctx.createLinearGradient(0, -len * 0.18, 0, len * 0.18);
    skin.addColorStop(0, "#ffac47"); skin.addColorStop(0.5, "#ee7d1c"); skin.addColorStop(1, "#b9530c");
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.17);
    ctx.quadraticCurveTo(len * 0.55, -len * 0.14, len, len * 0.03);
    ctx.quadraticCurveTo(len * 0.5, len * 0.17, 0, len * 0.17);
    ctx.quadraticCurveTo(-len * 0.1, 0, 0, -len * 0.17);
    ctx.fill();
    for (const [k, up] of [[0.18, -1], [0.34, 1], [0.52, -1], [0.7, 1]]) {
      const edge = up * len * 0.15 * (1 - k * 0.8);
      line("rgba(120,45,0,0.55)", 1, [len * k, edge], [len * (k + 0.04), edge * 0.2]);
    }
    ctx.restore();
  }

  // Fallen pieces are drawn before the pile, so the snow covers them as they sink.
  function drawParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i], ground = floor(q.x) - 5;
      if (q.kind === "shard") {
        if (drawShard(q, dt)) parts.splice(i, 1);
        continue;
      }
      if (q.landed) {
        q.depth += 45 * dt; // buried straight away
        q.y = ground + q.depth;
      } else {
        q.vy += 600 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.spin * dt;
        if (q.y >= ground && q.vy > 0) {
          if (q.kind === "chunk") { addSnow(q.x, q.size * 1.5); parts.splice(i, 1); continue; }
          q.landed = true; q.depth = 0;
        }
      }
      if (q.depth > q.size + 8 || q.x < -50 || q.x > w + 50) { parts.splice(i, 1); continue; }
      if (q.kind === "chunk") { ctx.fillStyle = "#eef3fb"; blob(q.x, q.y, q.size, q.seed, 9, q.rot); ctx.fill(); }
      else if (q.kind === "eye") circle(q.x, q.y, q.size, "#151515");
      else {
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
        if (q.kind === "carrot") carrot(-q.size / 2, 0, 0, q.size);
        else if (q.kind === "scarf") line("#d9593d", q.size * 0.28, [-q.size / 2, 0], [0, q.size * 0.15], [q.size / 2, 0]);
        else branch(-q.side * q.size / 2, 0, q.side, 0, q.size);
        ctx.restore();
      }
    }
  }

  function drawSnowman(head, body, size, now) {
    const { x, y, r } = head;
    const t = 2000 - (head.waveUntil - now); // milliseconds into the wave
    const lift = t < 2000 ? Math.max(0, Math.min(1, t / 250, (2000 - t) / 350)) : 0;
    for (const side of [-1, 1]) {
      const angle = side === 1 ? 0.4 + lift * (0.75 + Math.sin(t / 110) * 0.4) : 0.4; // right arm waves
      branch(body.x + side * body.r * 0.85, body.y - body.r * 0.1, side, angle, body.r * 1.35);
    }

    // Face turns a little toward the cursor.
    const dx = mouse.x < 0 ? 0 : mouse.x - x, dy = mouse.y < 0 ? 0 : mouse.y - y;
    const d = Math.hypot(dx, dy) || 1, lx = (dx / d) * r * 0.12, ly = (dy / d) * r * 0.09;
    for (const k of [-0.33, 0.33]) {
      circle(x + r * k + lx, y - r * 0.22 + ly, r * 0.12, "#151515");
      circle(x + r * k + lx - r * 0.04, y - r * 0.26 + ly, r * 0.035, "#ffffff");
    }
    const aim = mouse.x < 0 ? 0.2 : Math.atan2(dy, dx), nx = x + lx, ny = y + r * 0.08 + ly;
    carrot(nx, ny, aim, r * 0.9);
    line("#222", 2, [x - r * 0.3 + lx, y + r * 0.45 + ly], [x + lx, y + r * 0.57 + ly], [x + r * 0.3 + lx, y + r * 0.45 + ly]);

    if (size === 3) {
      const neck = y + r * 0.85;
      line("#d9593d", r * 0.34, [x - r * 0.7, neck - r * 0.08], [x, neck + r * 0.08], [x + r * 0.7, neck - r * 0.08]);
      line("#d9593d", r * 0.3, [x + r * 0.3, neck], [x + r * 0.45, neck + r * 0.85]);
      for (const k of [0.15, 0.5]) circle(body.x, body.y + body.r * k, body.r * 0.08, "#222");
    }
  }

  // An uneven outline, so no snow looks like a perfect circle.
  function blob(x, y, r, seed, points = 28, spin = 0) {
    ctx.beginPath();
    for (let i = 0; i < points; i++) {
      const a = (i / points) * 6.283;
      const k = r * (1 + 0.05 * Math.sin(3 * a + seed) + 0.035 * Math.sin(5 * a + seed * 2.7));
      ctx.lineTo(x + Math.cos(a + spin) * k, y + Math.sin(a + spin) * k);
    }
    ctx.closePath();
  }

  const dot = (x, y, r, a, seed = 0) => {
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    blob(x, y, r * 1.15, seed * 3, 7); ctx.fill();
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
        addSnow(f.x, f.r * 1.5);
        if (f.extra) flakes.splice(i, 1);
        else Object.assign(f, newFlake(-5));
        continue;
      }
      dot(f.x, f.y, f.r, f.a, f.p);
    }

    // Let steep spots slide so the pile stays soft.
    for (let i = 1; i < pile.length; i++) {
      const diff = pile[i] - pile[i - 1];
      if (Math.abs(diff) > 1.5) { pile[i] -= diff * 0.15; pile[i - 1] += diff * 0.15; }
    }
    drawParts(dt);
    ctx.fillStyle = "#f0f6ff";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - pile[0]);
    for (let i = 1; i < pile.length; i++) {
      ctx.quadraticCurveTo((i - 1) * STEP, h - pile[i - 1], (i - 0.5) * STEP, h - (pile[i] + pile[i - 1]) / 2);
    }
    ctx.lineTo(w, h - pile[pile.length - 1]);
    ctx.lineTo(w, h);
    ctx.fill();

    if (held) {
      const x = mouse.x + held.gx;
      const ground = floor(x) - held.r * 0.8;
      const lift = ground - (mouse.y + held.gy); // how far the pointer has pulled it up
      held.carried = lift > GRIP;
      held.high = lift > 25; // only a ball this high can be thrown
      if (held.carried) {
        held.angle = (held.angle || 0) + (x - held.x) / held.r / 3;
        held.x = x; held.y = ground - (lift - GRIP); // rises smoothly from the snow, no jump
      } else {
        // Pointer below the snow: move the grip with it, so lifting responds at once.
        if (lift < 0) held.gy += lift;
        roll(x);
      }
      // Dragged into the side of another ball: both break. Coming from above is
      // still allowed, so balls can be stacked into a snowman.
      if (held && held.carried && Math.hypot(mouse.x - held.sx, mouse.y - held.sy) > 8) {
        const hit = balls.find((o) => !o.thrown && Math.hypot(held.x - o.x, held.y - o.y) < (held.r + o.r) * 0.9 &&
          o.y - held.y < (held.r + o.r) * 0.45);
        if (hit) { splat(held); held = null; smash(hit); }
      }
    }
    balls.sort((a, b) => b.y - a.y); // lowest first, so stacks settle from the bottom
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if (b.thrown) {
        b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        b.angle = (b.angle || 0) + b.spin * dt;
        const hit = balls.find((o) => !o.thrown && Math.hypot(b.x - o.x, b.y - o.y) < b.r + o.r);
        if (hit || b.x < b.r || b.x > w - b.r || b.y + b.r >= floor(b.x)) {
          splash(b);
          if (hit) smash(b, hit);
          else balls.splice(balls.indexOf(b), 1);
          i = Math.min(i, balls.length);
        }
      }
    }
    for (const b of balls) {
      if (b.thrown) continue;
      b.x = Math.max(b.r, Math.min(w - b.r, b.x));
      let rest = floor(b.x) - b.r * 0.8;
      b.on = null;
      let support = null;
      for (const o of balls) {
        if (!b.dropped || o === b || o.thrown || o.y <= b.y || Math.abs(o.x - b.x) > (o.r + b.r) * 0.6) continue;
        const top = o.y - (o.r + b.r) * 0.85;
        if (top < rest) { rest = top; support = o; }
      }
      b.vy += 900 * dt; b.y += b.vy * dt;
      if (b.y < rest - 4) b.angle = (b.angle || 0) + (b.spin || 0) * dt;
      // The small margin keeps a resting ball from flickering as the pile shifts under it.
      if (b.y >= rest - 4) {
        const hard = b.dropFrom != null && rest - b.dropFrom > BREAK_FALL;
        b.y = rest; b.vy = 0; b.on = support; b.dropFrom = null;
        if (hard) {
          splash(b);
          if (support) smash(b, support); // takes the ball underneath with it
          else balls.splice(balls.indexOf(b), 1);
          break;
        }
      }
      // Landing on the far side of a ball knocks both apart.
      if (b.dropped && b.vy > 0) {
        const o = balls.find((o) => o !== b && !o.thrown && b.y < o.y - o.r * 0.5 &&
          Math.abs(b.x - o.x) > (b.r + o.r) * 0.6 && Math.hypot(b.x - o.x, b.y - o.y) < (b.r + o.r) * 0.9);
        if (o) { smash(b, o); break; }
      }
    }
    document.documentElement.style.cursor = held ? "grabbing" : ballAt(mouse.x, mouse.y) ? "grab" : "";
    balls.forEach(drawBall);
    snowmen(now);
    if (held) drawBall(held);
    mouse.vx *= 0.8; mouse.vy *= 0.8;
    raf = requestAnimationFrame(frame);
  }

  // The header logo switches every snow effect on or off; the choice is remembered.
  const logo = document.querySelector(".site-header .brand");
  function setSnow(value) {
    on = value;
    cancelAnimationFrame(raf);
    canvas.style.display = on ? "" : "none";
    held = null;
    document.documentElement.style.cursor = "";
    if (logo) {
      logo.setAttribute("aria-pressed", String(on));
      logo.title = on ? "Turn snow off" : "Turn snow on";
    }
    if (on) { resize(); last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function flip(event) {
    event.preventDefault();
    setSnow(!on);
    try { localStorage.setItem("snow", on ? "on" : "off"); } catch (e) {}
  }
  if (logo) {
    logo.classList.add("snow-switch");
    logo.setAttribute("role", "button");
    logo.setAttribute("tabindex", "0");
    logo.setAttribute("aria-label", "Snow");
    logo.addEventListener("click", flip);
    logo.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") flip(e); });
  }

  window.addEventListener("resize", resize);
  resize();
  let saved;
  try { saved = localStorage.getItem("snow"); } catch (e) {}
  setSnow(saved !== "off");
})();
