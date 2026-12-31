/* Smooth open and close for the toolkit rows. */
(() => {
  const list = document.querySelector("#platform-list");
  if (!list || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const running = new WeakMap();

  list.addEventListener("click", (event) => {
    const summary = event.target.closest("summary");
    if (!summary) return;
    event.preventDefault();
    const item = summary.parentElement, details = item.querySelector(".platform-details");
    const toggle = summary.querySelector(".platform-toggle");
    const last = running.get(item);
    const opening = last ? !last.opening : !item.open;
    const from = item.offsetHeight; // read before cancelling, so a second click turns round mid-way
    if (last) last.animation.cancel();

    item.open = true;
    const border = item.offsetHeight - item.clientHeight;
    const to = opening ? item.offsetHeight : summary.offsetHeight + border;
    item.style.overflow = "hidden";
    toggle.style.transform = opening ? "" : "none";

    const timing = { duration: 450, easing: "cubic-bezier(.22,1,.36,1)" };
    const animation = item.animate({ height: [from + "px", to + "px"] }, timing);
    details.animate(opening
      ? { opacity: [0, 1], transform: ["translateY(-10px)", "none"] }
      : { opacity: [1, 0], transform: ["none", "translateY(-10px)"] }, { ...timing, fill: "none" });
    running.set(item, { animation, opening });
    animation.onfinish = () => {
      item.open = opening;
      item.style.overflow = toggle.style.transform = "";
      running.delete(item);
    };
  });
})();
