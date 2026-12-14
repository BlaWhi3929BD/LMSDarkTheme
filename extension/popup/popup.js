(() => {
  "use strict";

  const HOST_ORIGIN = "https://lms.astanait.edu.kz/*";
  const DEFAULTS = Object.freeze({
    themeMode: "dark",
    palette: "slate",
    smoothTransitions: true,
  });

  const modeButtons = Array.from(document.querySelectorAll(".seg-btn[data-mode]"));
  const paletteButtons = Array.from(document.querySelectorAll(".palette-card[data-palette]"));
  const paletteSection = document.getElementById("palette-section");
  const smoothToggle = document.getElementById("smooth-toggle");
  const statusBadge = document.getElementById("status-badge");
  const permissionBanner = document.getElementById("permission-banner");
  const grantPermissionBtn = document.getElementById("grant-permission-btn");

  let state = { ...DEFAULTS };

  function render() {
    for (const btn of modeButtons) {
      btn.setAttribute("aria-checked", String(btn.dataset.mode === state.themeMode));
    }
    for (const btn of paletteButtons) {
      btn.setAttribute("aria-checked", String(btn.dataset.palette === state.palette));
    }
    if (paletteSection) {
      paletteSection.dataset.dimmed = String(state.themeMode === "light");
    }
    if (smoothToggle) {
      smoothToggle.checked = Boolean(state.smoothTransitions);
    }
  }

  async function savePatch(patch) {
    state = { ...state, ...patch };
    render();
    try {
      await browser.storage.local.set(patch);
    } catch {
      // Ignore storage error
    }
  }

  async function checkHostPermission() {
    if (!browser.permissions?.contains) return;
    try {
      const granted = await browser.permissions.contains({ origins: [HOST_ORIGIN] });
      if (permissionBanner) {
        permissionBanner.hidden = granted;
      }
    } catch {
      // Ignore permission query errors
    }
  }

  async function updateActiveTabStatus() {
    if (!statusBadge || !browser.tabs?.query) return;
    try {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const url = tabs[0]?.url || "";
      const onLms = url.startsWith("https://lms.astanait.edu.kz");
      statusBadge.dataset.state = onLms ? "active" : "idle";
      statusBadge.textContent = onLms ? "На сайте LMS" : "Готово";
    } catch {
      statusBadge.dataset.state = "idle";
      statusBadge.textContent = "Готово";
    }
  }

  for (const btn of modeButtons) {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.mode;
      if (mode) savePatch({ themeMode: mode });
    });
  }

  for (const btn of paletteButtons) {
    btn.addEventListener("click", () => {
      const palette = btn.dataset.palette;
      if (!palette) return;
      // Selecting a dark palette while in Light mode conveniently switches to Dark
      const patch =
        state.themeMode === "light"
          ? { palette, themeMode: "dark" }
          : { palette };
      savePatch(patch);
    });
  }

  if (smoothToggle) {
    smoothToggle.addEventListener("change", () => {
      savePatch({ smoothTransitions: smoothToggle.checked });
    });
  }

  if (grantPermissionBtn) {
    grantPermissionBtn.addEventListener("click", async () => {
      try {
        const granted = await browser.permissions.request({ origins: [HOST_ORIGIN] });
        if (permissionBanner) {
          permissionBanner.hidden = granted;
        }
      } catch {
        // User dismissed prompt
      }
    });
  }

  async function init() {
    try {
      const stored = await browser.storage.local.get(Object.keys(DEFAULTS));
      state = { ...DEFAULTS, ...stored };
    } catch {
      state = { ...DEFAULTS };
    }
    render();
    await Promise.all([checkHostPermission(), updateActiveTabStatus()]);
  }

  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    let changed = false;
    for (const key of Object.keys(DEFAULTS)) {
      if (changes[key]) {
        state[key] = changes[key].newValue;
        changed = true;
      }
    }
    if (changed) render();
  });

  init();
})();
