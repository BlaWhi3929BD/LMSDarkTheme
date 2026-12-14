(() => {
  "use strict";

  const CACHE_KEY = "__aitu_lms_theme_cache_v1";
  const DEFAULTS = Object.freeze({
    themeMode: "dark",       // "dark" | "light" | "system"
    palette: "slate",        // "slate" | "oled" | "warm"
    smoothTransitions: true,
  });

  const VALID_MODES = new Set(["dark", "light", "system"]);
  const VALID_PALETTES = new Set(["slate", "oled", "warm"]);

  const darkMediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const listeners = new Set();

  function sanitizeConfig(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    return {
      themeMode: VALID_MODES.has(src.themeMode) ? src.themeMode : DEFAULTS.themeMode,
      palette: VALID_PALETTES.has(src.palette) ? src.palette : DEFAULTS.palette,
      smoothTransitions:
        typeof src.smoothTransitions === "boolean"
          ? src.smoothTransitions
          : DEFAULTS.smoothTransitions,
    };
  }

  function readSyncCache() {
    try {
      const raw = window.localStorage.getItem(CACHE_KEY);
      if (raw) {
        return sanitizeConfig(JSON.parse(raw));
      }
    } catch {
      // Ignore storage restrictions
    }
    return { ...DEFAULTS };
  }

  function writeSyncCache(cfg) {
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(cfg));
    } catch {
      // Ignore storage restrictions
    }
  }

  function resolveEffectiveTheme(themeMode) {
    if (themeMode === "system") {
      return darkMediaQuery.matches ? "dark" : "light";
    }
    return themeMode;
  }

  let config = readSyncCache();
  let effectiveTheme = resolveEffectiveTheme(config.themeMode);
  let animatingTimer = null;

  function applyToDOM(cfg, eff) {
    const root = document.documentElement;
    if (!root) return;

    root.dataset.aituTheme = eff;
    root.dataset.aituThemeMode = cfg.themeMode;
    root.dataset.aituPalette = cfg.palette;

    if (eff === "dark") {
      root.setAttribute("data-bs-theme", "dark");
      root.style.colorScheme = "dark";
    } else {
      root.removeAttribute("data-bs-theme");
      root.style.colorScheme = "light";
    }
  }

  function notifyListeners() {
    const snapshot = getState();
    for (const fn of listeners) {
      try {
        fn(snapshot);
      } catch {
        // Keep listener loop resilient
      }
    }
  }

  function runFallbackTransition(applyFn) {
    const root = document.documentElement;
    if (!root) {
      applyFn();
      return;
    }
    if (animatingTimer) {
      clearTimeout(animatingTimer);
    }
    root.dataset.aituAnimating = "1";
    applyFn();
    animatingTimer = setTimeout(() => {
      delete root.dataset.aituAnimating;
      animatingTimer = null;
    }, 260);
  }

  function applyWithTransition(nextConfig, nextEffective, origin) {
    const themeChanged = nextEffective !== effectiveTheme;
    const paletteChanged = nextConfig.palette !== config.palette;

    config = nextConfig;
    effectiveTheme = nextEffective;

    const shouldAnimate =
      (themeChanged || paletteChanged) &&
      config.smoothTransitions &&
      !document.hidden &&
      !reducedMotionQuery.matches &&
      document.readyState !== "loading";

    if (!shouldAnimate) {
      applyToDOM(config, effectiveTheme);
      notifyListeners();
      return;
    }

    if (typeof document.startViewTransition === "function") {
      try {
        const x = typeof origin?.x === "number" ? origin.x : window.innerWidth - 110;
        const y = typeof origin?.y === "number" ? origin.y : 25;
        const maxRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y)
        );

        const transition = document.startViewTransition(() => {
          applyToDOM(config, effectiveTheme);
          notifyListeners();
        });

        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${maxRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 380,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                pseudoElement: "::view-transition-new(root)",
              }
            );
          })
          .catch(() => {});
        return;
      } catch {
        // Fall through to CSS transition if View Transitions fails
      }
    }

    runFallbackTransition(() => {
      applyToDOM(config, effectiveTheme);
      notifyListeners();
    });
  }

  function persistConfig(nextConfig) {
    writeSyncCache(nextConfig);
    if (typeof browser !== "undefined" && browser.storage?.local) {
      browser.storage.local.set(nextConfig).catch(() => {});
    }
  }

  function updateConfig(patch, origin) {
    const nextConfig = sanitizeConfig({ ...config, ...patch });
    const nextEffective = resolveEffectiveTheme(nextConfig.themeMode);
    persistConfig(nextConfig);
    applyWithTransition(nextConfig, nextEffective, origin);
  }

  function getState() {
    return {
      themeMode: config.themeMode,
      effectiveTheme,
      palette: config.palette,
      smoothTransitions: config.smoothTransitions,
    };
  }

  // ---- 1. Apply synchronously at document_start (0 ms FOUC prevention) ----
  applyToDOM(config, effectiveTheme);

  // ---- 2. Reconcile asynchronously with browser.storage.local ----
  if (typeof browser !== "undefined" && browser.storage?.local) {
    browser.storage.local
      .get(Object.keys(DEFAULTS))
      .then((stored) => {
        if (!stored || Object.keys(stored).length === 0) {
          // Initialize extension storage on first install
          browser.storage.local.set(config).catch(() => {});
          return;
        }
        const merged = sanitizeConfig({ ...config, ...stored });
        const nextEffective = resolveEffectiveTheme(merged.themeMode);
        writeSyncCache(merged);
        if (
          merged.themeMode !== config.themeMode ||
          merged.palette !== config.palette ||
          merged.smoothTransitions !== config.smoothTransitions ||
          nextEffective !== effectiveTheme
        ) {
          config = merged;
          effectiveTheme = nextEffective;
          applyToDOM(config, effectiveTheme);
          notifyListeners();
        }
      })
      .catch(() => {});

    // ---- 3. Live cross-tab & popup synchronization ----
    browser.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") return;
      const patch = {};
      let hasRelevant = false;
      for (const key of Object.keys(DEFAULTS)) {
        if (changes[key]) {
          patch[key] = changes[key].newValue;
          hasRelevant = true;
        }
      }
      if (!hasRelevant) return;

      const nextConfig = sanitizeConfig({ ...config, ...patch });
      const nextEffective = resolveEffectiveTheme(nextConfig.themeMode);
      writeSyncCache(nextConfig);

      if (
        nextConfig.themeMode === config.themeMode &&
        nextConfig.palette === config.palette &&
        nextConfig.smoothTransitions === config.smoothTransitions &&
        nextEffective === effectiveTheme
      ) {
        return;
      }

      applyWithTransition(nextConfig, nextEffective, null);
    });
  }

  // ---- 4. React to OS theme changes when in "system" mode ----
  darkMediaQuery.addEventListener("change", () => {
    if (config.themeMode !== "system") return;
    const nextEffective = resolveEffectiveTheme("system");
    if (nextEffective !== effectiveTheme) {
      applyWithTransition(config, nextEffective, null);
    }
  });

  // ---- 5. Popup direct message listener ----
  if (typeof browser !== "undefined" && browser.runtime?.onMessage) {
    browser.runtime.onMessage.addListener((message) => {
      if (!message || typeof message !== "object") return;
      if (message.type === "AITU_GET_STATE") {
        return Promise.resolve(getState());
      }
      if (message.type === "AITU_SET_CONFIG" && message.patch) {
        updateConfig(message.patch, null);
        return Promise.resolve(getState());
      }
      if (message.type === "AITU_TOGGLE_THEME") {
        const nextMode = effectiveTheme === "dark" ? "light" : "dark";
        updateConfig({ themeMode: nextMode }, null);
        return Promise.resolve(getState());
      }
    });
  }

  // ---- 6. Shared controller for sibling content scripts ----
  globalThis.__AITU_THEME__ = Object.freeze({
    getState,
    setThemeMode(mode, origin) {
      updateConfig({ themeMode: mode }, origin);
    },
    toggleTheme(origin) {
      const nextMode = effectiveTheme === "dark" ? "light" : "dark";
      updateConfig({ themeMode: nextMode }, origin);
    },
    setPalette(palette) {
      updateConfig({ palette }, null);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  });
})();
