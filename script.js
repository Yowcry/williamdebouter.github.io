
/* William de Bouter — portfolio interactions */
(() => {
  "use strict";

  const categories = {
    cloud: { label: "Cloud & infrastructure", color: "#1f7a4d" },
    microsoft: { label: "Microsoft & security", color: "#1f7a4d" },
    collaboration: { label: "Collaboration", color: "#1f7a4d" },
    network: { label: "Network & devices", color: "#1f7a4d" }
  };

  // Platform names and responsibilities are based on the supplied portfolio.
  const platforms = [
    { name: "AWS", code: "AWS", logo: "aws.png", category: "cloud", type: "Infrastructure & automation", tasks: ["IAM user management", "EC2 setup & security", "VPC security groups & Elastic IPs", "S3 & FTP access", "EventBridge schedules", "Lambda automation", "Amplify with GitHub auto-deploy", "Route 53 to Cloudflare DNS", "WorkSpaces", "CloudWatch monitoring", "CloudTrail activity tracking"] },
    { name: "Cloudflare", code: "CF", logo: "cloudflare.png", category: "cloud", type: "DNS & web delivery", tasks: ["User access", "DNS & nameservers", "SSL/TLS and TLS upgrades", "Automatic HTTPS redirect", "Workers & Pages with GitHub", "DNS export for cleanup & migration"] },
    { name: "GitHub", code: "GH", logo: "githubs.png", category: "cloud", type: "Source control", tasks: ["Create, update & delete repositories", "Visibility changes", "Migrate between organisations & teams", "Per-repository access for outside collaborators"] },
    { name: "Microsoft 365", code: "M365", logo: "microsoft.png", category: "microsoft", type: "Identity, mail & devices", tasks: ["Users, access & licenses", "Domain setup", "Exchange mailboxes & distribution lists", "Email trace", "SharePoint permissions & storage cleanup", "Teams access controls", "Domain allow/block lists", "Defender email filtering & anti-malware", "Entra ID users & MFA", "Intune BitLocker recovery", "Device-limit cleanup"] },
    { name: "Cortex XDR", code: "XDR", logo: "paloalto.png", category: "microsoft", type: "Palo Alto endpoint security", tasks: ["Scan devices for threats", "Apply updates", "Isolate or remove malware via Endpoint Manager"] },
    { name: "Atlassian", code: "ATL", logo: "atlassian.png", category: "collaboration", type: "Jira, Confluence & Opsgenie", tasks: ["User & access management", "Board & space customisation", "Jira automation", "Bulk changes", "Team- & company-managed boards", "Ticket migration between projects", "Confluence space structure"] },
    { name: "Monday.com", code: "MON", logo: "monday.png", category: "collaboration", type: "Work management", tasks: ["Permissions per workspace & board", "Jira to Monday ticket sync via Jira automation", "Office 365 SSO", "Authentication controls", "IP restrictions"] },
    { name: "Cisco", code: "CSC", logo: "cisco.png", category: "network", type: "Switches & access points", tasks: ["Firmware updates", "Switch port configuration", "Static IPs & DHCP reservations", "Switch health monitoring", "Access point performance tracking"] },
    { name: "TeamViewer", code: "TV", logo: "teamviewer.png", category: "network", type: "Remote support", tasks: ["Premium licenses via Management Console", "User groups", "Fixing remote-work issues"] }
  ];

  const map = document.querySelector("#systems-map");
  const legend = document.querySelector("#legend");
  const detail = document.querySelector("#detail-content");
  const list = document.querySelector("#platform-list");
  if (!map || !legend || !detail || !list) return;

  const NS = "http://www.w3.org/2000/svg";
  const center = { x: 320, y: 260 };
  const positions = platforms.map((_, index) => {
    const angle = (-90 + index * 40) * Math.PI / 180;
    return { x: center.x + 235 * Math.cos(angle), y: center.y + 195 * Math.sin(angle) };
  });

  function svgElement(tag, attrs, text) {
    const element = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([key, value]) => element.setAttribute(key, value));
    if (text) element.textContent = text;
    return element;
  }

  function renderMap() {
    positions.forEach((point) => {
      map.append(svgElement("line", { class: "wire", x1: center.x, y1: center.y, x2: point.x, y2: point.y }));
    });

    map.append(svgElement("circle", { class: "hub", cx: center.x, cy: center.y, r: 49 }));

    const personalLogo = svgElement("image", {
      class: "hub-logo",
      href: "/assets/yowcry.png",
      x: center.x - 26.5,
      y: center.y - 26.5,
      width: 53,
      height: 53,
      preserveAspectRatio: "xMidYMid meet",
      role: "img",
      "aria-label": "W slash B personal logo"
    });
    map.append(personalLogo);

    platforms.forEach((platform, index) => {
      const point = positions[index];
      const color = categories[platform.category].color;

      const group = svgElement("g", {
        class: "node",
        tabindex: "0",
        role: "button",
        "data-index": index,
        "data-category": platform.category,
        "aria-label": `Show ${platform.name} responsibilities`
      });

      group.append(svgElement("circle", {
        class: "node-ring",
        cx: point.x,
        cy: point.y,
        r: 42,
        fill: "none",
        stroke: "#1f7a4d",
        "stroke-width": 1.5
      }));

      group.append(svgElement("circle", {
        class: "node-disc",
        cx: point.x,
        cy: point.y,
        r: 33,
        fill: "#f6f5f8",
        stroke: "rgba(255,255,255,.25)",
        "stroke-width": 5
      }));

      // Symbol-only marks: the name is already written under each circle.
      const box = platform.logo === "cisco.png" || platform.logo === "aws.png" ? 44 : 38;
      const logoSize = { x: point.x - box / 2, y: point.y - box / 2, width: box, height: box };

      group.append(svgElement("image", {
        class: "node-logo",
        href: `/assets/marks/${platform.logo}`,
        x: logoSize.x,
        y: logoSize.y,
        width: logoSize.width,
        height: logoSize.height,
        preserveAspectRatio: "xMidYMid meet",
        "aria-hidden": "true"
      }));

      group.append(svgElement("text", {
        class: "node-label",
        x: point.x,
        y: point.y + 57
      }, platform.name));

      group.addEventListener("click", () => selectPlatform(index));

      group.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectPlatform(index);
        }
      });

      map.append(group);
    });
  }

  function renderTags(tasks) {
    const tags = document.createElement("ul");
    tags.className = "tags";

    tasks.forEach((task) => {
      const item = document.createElement("li");
      item.textContent = task;
      tags.append(item);
    });

    return tags;
  }

  function selectPlatform(index) {
    const platform = platforms[index];
    if (!platform) return;

    map.querySelectorAll(".node").forEach((node, nodeIndex) => {
      const selected = nodeIndex === index;
      node.classList.toggle("selected", selected);
      node.setAttribute("aria-pressed", String(selected));
    });

    map.querySelectorAll(".wire").forEach((wire, wireIndex) => {
      wire.classList.toggle("active", wireIndex === index);
    });

    detail.replaceChildren();

    const title = document.createElement("h3");
    title.textContent = platform.name;

    const type = document.createElement("p");
    type.className = "detail-type";
    type.textContent = platform.type;

    detail.append(title, type, renderTags(platform.tasks));
  }

  function renderLegend() {
    Object.entries(categories).forEach(([key, category]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-pressed", "false");

      const dot = document.createElement("i");
      dot.style.setProperty("--dot", category.color);

      const label = document.createElement("span");
      label.textContent = category.label;

      button.append(dot, label);

      button.addEventListener("click", () => {
        const activate = button.getAttribute("aria-pressed") !== "true";

        legend.querySelectorAll("button").forEach((item) => {
          item.setAttribute("aria-pressed", "false");
        });

        button.setAttribute("aria-pressed", String(activate));

        map.querySelectorAll(".node").forEach((node) => {
          node.classList.toggle("dim", activate && node.dataset.category !== key);
        });
      });

      legend.append(button);
    });
  }

  function renderPlatformList() {
    platforms.forEach((platform, index) => {
      const item = document.createElement("details");
      item.className = "platform-item";

      const summary = document.createElement("summary");

      const number = document.createElement("span");
      number.className = "platform-number";
      number.textContent = `(${String(index + 1).padStart(2, "0")})`;

      const name = document.createElement("span");
      name.className = "platform-name";
      name.textContent = platform.name;

      const category = document.createElement("span");
      category.className = "platform-category";
      category.textContent = categories[platform.category].label;

      const toggle = document.createElement("span");
      toggle.className = "platform-toggle";
      toggle.setAttribute("aria-hidden", "true");
      toggle.textContent = "+";

      summary.append(number, name, category, toggle);

      const content = document.createElement("div");
      content.className = "platform-details";

      const type = document.createElement("p");
      type.textContent = platform.type;

      content.append(type, renderTags(platform.tasks));
      item.append(summary, content);
      list.append(item);
    });
  }

  renderMap();
  renderLegend();
  renderPlatformList();
  selectPlatform(0); // Default to AWS on every page load.

  const year = document.querySelector("#year");
  if (year) year.textContent = new Date().getFullYear();
})();


/* Floating scroll-to-top control. */
(() => {
  const button = document.querySelector("#back-to-top");
  if (!button) return;

  const updateVisibility = () => {
    button.classList.toggle("is-visible", window.scrollY > 320);
  };

  window.addEventListener("scroll", updateVisibility, { passive: true });
  updateVisibility();

  button.addEventListener("click", () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });
})();


/* Accessible mobile navigation menu. */
(() => {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const toggle = header.querySelector(".menu-toggle");
  const nav = header.querySelector(".main-nav");
  if (!toggle || !nav) return;

  const closeMenu = () => {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open navigation menu");
  };

  toggle.addEventListener("click", () => {
    const opening = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(opening));
    toggle.setAttribute("aria-label", opening ? "Close navigation menu" : "Open navigation menu");
    nav.classList.toggle("is-open", opening);
  });

  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeMenu();
  });

  document.addEventListener("click", (event) => {
    if (!header.contains(event.target)) closeMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { closeMenu(); toggle.focus(); }
  });
})();
