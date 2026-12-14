(() => {
  "use strict";

  const HOST_ID = "aitu-theme-switcher-host";

  function getLocaleStrings() {
    const lang = (document.documentElement.lang || "en").toLowerCase();
    if (lang.startsWith("ru")) {
      return {
        toLight: "Включить светлую тему (Alt+Shift+D)",
        toDark: "Включить тёмную тему (Alt+Shift+D)",
        autoSuffix: " · Авто",
        lightLabel: "Светлая",
        darkLabel: "Тёмная",
      };
    }
    if (lang.startsWith("kk") || lang.startsWith("kz")) {
      return {
        toLight: "Ашық тақырыпты қосу (Alt+Shift+D)",
        toDark: "Қараңғы тақырыпты қосу (Alt+Shift+D)",
        autoSuffix: " · Авто",
        lightLabel: "Ашық",
        darkLabel: "Қараңғы",
      };
    }
    return {
      toLight: "Switch to light theme (Alt+Shift+D)",
      toDark: "Switch to dark theme (Alt+Shift+D)",
      autoSuffix: " · Auto",
      lightLabel: "Light",
      darkLabel: "Dark",
    };
  }

  const SHADOW_CSS = `
    :host {
      display: inline-flex;
      align-items: center;
      margin: 0 6px 0 4px;
      vertical-align: middle;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    }

    :host([data-floating="true"]) {
      position: fixed;
      top: 16px;
      right: 16px;
      z-index: 1060;
      margin: 0;
    }

    .switcher-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 34px;
      padding: 0 10px;
      border-radius: 999px;
      border: 1px solid rgba(29, 33, 37, 0.14);
      background: rgba(248, 249, 250, 0.85);
      color: #343a40;
      cursor: pointer;
      outline: none;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
      font-size: 12.5px;
      font-weight: 500;
      line-height: 1;
      letter-spacing: 0.01em;
      transition:
        background-color 160ms ease,
        border-color 160ms ease,
        color 160ms ease,
        transform 120ms ease,
        box-shadow 160ms ease;
    }

    :host([data-floating="true"]) .switcher-btn {
      height: 38px;
      padding: 0 13px;
      backdrop-filter: blur(12px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
    }

    .switcher-btn:hover {
      background: #e9ecef;
      border-color: rgba(15, 108, 191, 0.35);
      color: #0f6cbf;
    }

    .switcher-btn:active {
      transform: scale(0.95);
    }

    .switcher-btn:focus-visible {
      box-shadow: 0 0 0 3px rgba(15, 108, 191, 0.35);
      border-color: #0f6cbf;
    }

    /* Dark appearance */
    :host([data-theme="dark"]) .switcher-btn {
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(255, 255, 255, 0.13);
      color: #dfe4ec;
    }

    :host([data-floating="true"][data-theme="dark"]) .switcher-btn {
      background: rgba(22, 27, 35, 0.84);
      box-shadow: 0 6px 22px rgba(0, 0, 0, 0.45);
    }

    :host([data-theme="dark"]) .switcher-btn:hover {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(78, 174, 232, 0.45);
      color: #f1f4f9;
    }

    :host([data-theme="dark"]) .switcher-btn:focus-visible {
      box-shadow: 0 0 0 3px rgba(78, 174, 232, 0.42);
      border-color: #4eaee8;
    }

    /* Icon container with smooth sun/moon morph */
    .icon-wrap {
      position: relative;
      width: 16px;
      height: 16px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .icon-svg {
      position: absolute;
      inset: 0;
      width: 16px;
      height: 16px;
      transition:
        transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 220ms ease;
    }

    /* In Light mode: show Moon icon (action: go dark) or current state?
       Show crisp Moon in dark mode & warm Sun in light mode so users
       instantly recognize current mode like GitHub / Linear / macOS. */
    .icon-sun {
      color: #d97706;
      opacity: 1;
      transform: rotate(0deg) scale(1);
    }

    .icon-moon {
      color: #60c5f8;
      opacity: 0;
      transform: rotate(-45deg) scale(0.55);
    }

    :host([data-theme="dark"]) .icon-sun {
      opacity: 0;
      transform: rotate(45deg) scale(0.55);
    }

    :host([data-theme="dark"]) .icon-moon {
      opacity: 1;
      transform: rotate(0deg) scale(1);
    }

    .label-text {
      display: inline-block;
    }

    @media (max-width: 767px) {
      .label-text {
        display: none;
      }
      .switcher-btn {
        width: 34px;
        padding: 0;
      }
    }

    .auto-dot {
      display: none;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #38bdf8;
      flex-shrink: 0;
    }

    :host([data-mode="system"]) .auto-dot {
      display: inline-block;
    }

    @media (prefers-reduced-motion: reduce) {
      .switcher-btn,
      .icon-svg {
        transition: none !important;
      }
    }
  `;

  function createIconSvg(kind) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("icon-svg", kind === "sun" ? "icon-sun" : "icon-moon");

    if (kind === "sun") {
      const circle = document.createElementNS(NS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "12");
      circle.setAttribute("r", "4");
      svg.appendChild(circle);

      const rays = [
        ["12", "2", "12", "4.2"],
        ["12", "19.8", "12", "22"],
        ["4.93", "4.93", "6.49", "6.49"],
        ["17.51", "17.51", "19.07", "19.07"],
        ["2", "12", "4.2", "12"],
        ["19.8", "12", "22", "12"],
        ["4.93", "19.07", "6.49", "17.51"],
        ["17.51", "6.49", "19.07", "4.93"],
      ];
      for (const [x1, y1, x2, y2] of rays) {
        const line = document.createElementNS(NS, "line");
        line.setAttribute("x1", x1);
        line.setAttribute("y1", y1);
        line.setAttribute("x2", x2);
        line.setAttribute("y2", y2);
        svg.appendChild(line);
      }
    } else {
      const path = document.createElementNS(NS, "path");
      path.setAttribute(
        "d",
        "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
      );
      svg.appendChild(path);
    }
    return svg;
  }

  function mountSwitcher() {
    const controller = globalThis.__AITU_THEME__;
    if (!controller) return;
    if (document.getElementById(HOST_ID)) return;

    const strings = getLocaleStrings();
    const host = document.createElement("div");
    host.id = HOST_ID;

    const shadow = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = SHADOW_CSS;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "switcher-btn";

    const iconWrap = document.createElement("span");
    iconWrap.className = "icon-wrap";
    iconWrap.appendChild(createIconSvg("sun"));
    iconWrap.appendChild(createIconSvg("moon"));

    const label = document.createElement("span");
    label.className = "label-text";

    const autoDot = document.createElement("span");
    autoDot.className = "auto-dot";
    autoDot.setAttribute("aria-hidden", "true");

    button.appendChild(iconWrap);
    button.appendChild(label);
    button.appendChild(autoDot);

    shadow.appendChild(style);
    shadow.appendChild(button);

    function syncUI(state) {
      const isDark = state.effectiveTheme === "dark";
      host.dataset.theme = state.effectiveTheme;
      host.dataset.mode = state.themeMode;

      const baseTooltip = isDark ? strings.toLight : strings.toDark;
      const fullTooltip =
        state.themeMode === "system" ? baseTooltip + strings.autoSuffix : baseTooltip;

      button.title = fullTooltip;
      button.setAttribute("aria-label", fullTooltip);
      button.setAttribute("aria-pressed", String(isDark));
      label.textContent = isDark ? strings.darkLabel : strings.lightLabel;
    }

    button.addEventListener("click", (event) => {
      const rect = button.getBoundingClientRect();
      const x =
        event.clientX > 0 ? event.clientX : rect.left + rect.width / 2;
      const y =
        event.clientY > 0 ? event.clientY : rect.top + rect.height / 2;
      controller.toggleTheme({ x, y });
    });

    // Place cleanly inside Moodle Classic #usernavigation, or float on login page
    const userNav = document.getElementById("usernavigation");
    if (userNav) {
      host.className = "d-flex align-items-center";
      const notifPopover = userNav.querySelector("#nav-notification-popover-container");
      const userMenu = userNav.querySelector(".usermenu-container");
      const anchor = notifPopover || userMenu;
      if (anchor) {
        userNav.insertBefore(host, anchor);
      } else {
        userNav.prepend(host);
      }
    } else if (document.body) {
      host.dataset.floating = "true";
      document.body.appendChild(host);
    }

    syncUI(controller.getState());
    controller.subscribe(syncUI);
  }

  // Keyboard shortcut: Alt + Shift + D
  document.addEventListener("keydown", (event) => {
    if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return;
    if (event.code !== "KeyD") return;

    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT")
    ) {
      return;
    }

    const controller = globalThis.__AITU_THEME__;
    if (!controller) return;
    event.preventDefault();

    const host = document.getElementById(HOST_ID);
    let origin = null;
    if (host) {
      const rect = host.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      }
    }
    controller.toggleTheme(origin);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountSwitcher, { once: true });
  } else {
    mountSwitcher();
  }
})();
