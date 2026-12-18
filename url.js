/* Clean section URLs for GitHub Pages, with a safe local-file preview. */
(() => {
  "use strict";
  const BASE_PATH = "/williamdebouter";
  const sectionByRoute = {
    home: "top",
    about: "about",
    systems: "systems",
    platforms: "platforms"
  };

  function routeFromPath(pathname) {
    const path = pathname.replace(/\/+$/, "");
    if (path === BASE_PATH || path === BASE_PATH + "/index.html") return "home";
    if (!path.startsWith(BASE_PATH + "/")) return null;
    const route = path.slice(BASE_PATH.length + 1).split("/")[0];
    return Object.prototype.hasOwnProperty.call(sectionByRoute, route) ? route : null;
  }

  function pathForRoute(route) {
    return route === "home" ? BASE_PATH + "/" : BASE_PATH + "/" + route + "/";
  }

  function scrollToRoute(route, smooth) {
    const target = document.getElementById(sectionByRoute[route]);
    if (target) target.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const isLocalFile = location.protocol === "file:";
    const initialRoute = routeFromPath(location.pathname);

    if (initialRoute && initialRoute !== "home") {
      requestAnimationFrame(() => scrollToRoute(initialRoute, false));
    }

    document.addEventListener("click", (event) => {
      const link = event.target.closest(".main-nav a, .brand");
      if (!link) return;

      const url = new URL(link.href, location.href);
      const route = routeFromPath(url.pathname);
      if (!route) return;

      event.preventDefault();

      // A file:// URL cannot serve clean routes such as file:///C:/site/about.
      // During local preview, keep the index.html URL and simply scroll.
      if (isLocalFile) {
        scrollToRoute(route, true);
        return;
      }

      if (url.origin !== location.origin) return;
      history.pushState({ route }, "", pathForRoute(route));
      scrollToRoute(route, true);
    });

    window.addEventListener("popstate", () => {
      const route = routeFromPath(location.pathname);
      if (route) scrollToRoute(route, false);
    });
  });
})();
