/* Click the header logo to choose Winter, Fall or Off. Nothing plays until a visitor picks one. */
(() => {
  const logo = document.querySelector(".site-header .brand");
  const seasons = window.seasons; // filled by snow.js and fall.js (empty with "reduce motion" on)
  if (!logo || !seasons) return;
  let current = "off", open = false;

  const style = document.createElement("style");
  style.textContent = `
    .season-menu{position:fixed;z-index:10000;display:flex;flex-direction:column;gap:4px;min-width:150px;padding:8px;
      border-radius:18px;background:var(--surface,#191b1e);border:1px solid var(--line,#34373c);box-shadow:0 18px 40px rgba(0,0,0,.45);
      opacity:0;visibility:hidden;transform:translateY(-8px);
      transition:opacity .25s ease,transform .25s ease,visibility 0s .25s}
    .season-menu.is-open{opacity:1;visibility:visible;transform:none;transition:opacity .25s ease,transform .25s ease}
    @media (prefers-reduced-motion:reduce){.season-menu{transition:none!important}}
    .season-menu button{border:0;border-radius:12px;padding:10px 14px;text-align:left;cursor:pointer;background:transparent;
      color:var(--ink,#f4f3ef);font:600 14px var(--font-body,sans-serif);}
    .season-menu button:hover{background:rgba(31,122,77,.3)}
    .season-menu button[aria-checked="true"]{background:#1f7a4d;color:#fff}`;
  document.head.appendChild(style);

  const menu = document.createElement("div");
  menu.className = "season-menu";
  menu.setAttribute("role", "menu");
  for (const [key, label] of [["winter", "❄️ Winter"], ["fall", "🍂 Fall"], ["off", "Off"]]) {
    const item = document.createElement("button");
    item.type = "button";
    item.textContent = label;
    item.setAttribute("role", "menuitemradio");
    item.setAttribute("aria-checked", String(key === current));
    item.addEventListener("click", () => {
      current = key;
      for (const name in seasons) seasons[name](name === key);
      for (const other of menu.children) other.setAttribute("aria-checked", String(other === item));
      show(false);
      logo.focus({ preventScroll: true });
    });
    menu.appendChild(item);
  }
  document.body.appendChild(menu);

  function show(value) {
    open = value;
    if (open) {
      const box = logo.querySelector("img").getBoundingClientRect();
      menu.style.left = box.left + "px";
      menu.style.top = box.bottom + 10 + "px";
    }
    menu.classList.toggle("is-open", open);
    logo.setAttribute("aria-expanded", String(open));
  }
  function press(event) {
    event.preventDefault();
    const hamburger = document.querySelector('.menu-toggle[aria-expanded="true"]');
    if (hamburger) hamburger.click(); // only one dropdown open at a time
    show(!open);
  }
  logo.classList.add("snow-switch");
  logo.setAttribute("role", "button");
  logo.setAttribute("tabindex", "0");
  logo.setAttribute("aria-label", "Season effects");
  logo.setAttribute("aria-haspopup", "menu");
  logo.setAttribute("aria-expanded", "false");
  logo.addEventListener("click", press);
  logo.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") press(e); });
  document.addEventListener("pointerdown", (e) => { if (open && !menu.contains(e.target) && !logo.contains(e.target)) show(false); });
  document.addEventListener("keydown", (e) => { if (open && e.key === "Escape") { show(false); logo.focus(); } });
  window.addEventListener("scroll", () => { if (open) show(false); }, { passive: true });
  window.addEventListener("resize", () => { if (open) show(false); });
})();
