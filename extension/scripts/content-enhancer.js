(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const FILTER_SVG_ID = "aitu-svg-filters";
  const FILTER_ID = "aitu-logo-dark-filter";
  const TINYMCE_STYLE_ID = "aitu-tinymce-dark-style";

  const NAMED_COLORS = Object.freeze({
    black: [0, 0, 0, 1],
    windowtext: [0, 0, 0, 1],
    dimgray: [105, 105, 105, 1],
    dimgrey: [105, 105, 105, 1],
    darkslategray: [47, 79, 79, 1],
    navy: [0, 0, 128, 1],
    midnightblue: [25, 25, 112, 1],
    darkblue: [0, 0, 139, 1],
    darkgreen: [0, 100, 0, 1],
    maroon: [128, 0, 0, 1],
    white: [255, 255, 255, 1],
    snow: [255, 250, 250, 1],
    ivory: [255, 255, 240, 1],
    whitesmoke: [245, 245, 245, 1],
    ghostwhite: [248, 248, 255, 1],
    aliceblue: [240, 248, 255, 1],
    beige: [245, 245, 220, 1],
    floralwhite: [255, 250, 240, 1],
    seashell: [255, 245, 238, 1],
    linen: [250, 240, 230, 1],
    oldlace: [253, 245, 230, 1],
    cornsilk: [255, 248, 220, 1],
    lightyellow: [255, 255, 224, 1],
    lightgray: [211, 211, 211, 1],
    lightgrey: [211, 211, 211, 1],
    gainsboro: [220, 220, 220, 1],
  });

  // ---- 1. Inject linear sRGB SVG color matrix for AITU logo ----
  function ensureLogoSvgFilter() {
    if (document.getElementById(FILTER_SVG_ID)) return;
    if (!document.body) return;

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.id = FILTER_SVG_ID;
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.cssText =
      "position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;visibility:hidden;";

    const defs = document.createElementNS(SVG_NS, "defs");
    const filter = document.createElementNS(SVG_NS, "filter");
    filter.id = FILTER_ID;
    filter.setAttribute("color-interpolation-filters", "sRGB");

    // Lifts neutral #505050 charcoal arcs -> cool silver (#d4dae3)
    // while keeping AITU's brand cyan-blue gradient vibrant & crisp.
    const matrix = document.createElementNS(SVG_NS, "feColorMatrix");
    matrix.setAttribute("type", "matrix");
    matrix.setAttribute(
      "values",
      [
        "2.65 0    0    0 0",
        "1.70 1.02 0    0 0",
        "1.78 0    1.04 0 0",
        "0    0    0    1 0",
      ].join(" ")
    );

    filter.appendChild(matrix);
    defs.appendChild(filter);
    svg.appendChild(defs);
    document.body.appendChild(svg);
  }

  // ---- 2. Lightweight RGB parser & perceptual luminance helper ----
  function parseColor(raw) {
    if (!raw || typeof raw !== "string") return null;
    const str = raw.trim().toLowerCase();
    if (!str || str === "transparent" || str === "inherit" || str === "initial" || str === "unset") {
      return null;
    }

    if (NAMED_COLORS[str]) {
      return NAMED_COLORS[str];
    }

    // Hex #rgb, #rgba, #rrggbb, #rrggbbaa
    if (str[0] === "#") {
      const hex = str.slice(1);
      if (hex.length === 3 || hex.length === 4) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
        return Number.isNaN(r) ? null : [r, g, b, a];
      }
      if (hex.length === 6 || hex.length === 8) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        return Number.isNaN(r) ? null : [r, g, b, a];
      }
      return null;
    }

    // rgb() / rgba()
    const rgbMatch = str.match(
      /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/
    );
    if (rgbMatch) {
      const r = Number(rgbMatch[1]);
      const g = Number(rgbMatch[2]);
      const b = Number(rgbMatch[3]);
      let a = 1;
      if (rgbMatch[4] !== undefined) {
        a = rgbMatch[4].endsWith("%")
          ? parseFloat(rgbMatch[4]) / 100
          : Number(rgbMatch[4]);
      }
      return [r, g, b, Number.isNaN(a) ? 1 : a];
    }

    return null;
  }

  function relativeLuminance(r, g, b) {
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  // ---- 3. Non-destructive inline-style sanitizer for Word/HTML pasted posts ----
  const CONTENT_ROOT_SELECTOR =
    "#region-main, .forumpost, .block_html, .course-content, .que, .modal-body";

  function inspectElement(el) {
    if (!(el instanceof HTMLElement)) return;
    if (el.id === "aitu-theme-switcher-host") return;

    // Handle inline background color (e.g. white cells pasted from Word)
    const inlineBg = el.style.backgroundColor;
    let strippedLightBg = false;
    if (inlineBg) {
      const parsedBg = parseColor(inlineBg);
      if (parsedBg) {
        const [r, g, b, a] = parsedBg;
        const lum = relativeLuminance(r, g, b);
        const maxCh = Math.max(r, g, b);
        const minCh = Math.min(r, g, b);
        const chroma = (maxCh - minCh) / 255;

        // Strip near-white / pale-gray pasted backgrounds; keep vivid colored callouts
        if (a > 0.35 && lum > 0.80 && chroma < 0.22) {
          const isCellOrCard =
            el.tagName === "TD" ||
            el.tagName === "TH" ||
            el.tagName === "TABLE" ||
            el.tagName === "DIV";
          el.dataset.aituFixBg = isCellOrCard ? "surface" : "1";
          strippedLightBg = true;
        }
      }
    }

    // Handle inline dark text color (e.g. color: #000 / #333 / windowtext)
    const inlineColor =
      el.style.color ||
      (el.tagName === "FONT" ? el.getAttribute("color") : "");

    if (inlineColor) {
      const parsedFg = parseColor(inlineColor);
      if (parsedFg) {
        const [r, g, b, a] = parsedFg;
        const lum = relativeLuminance(r, g, b);

        // Preserve dark text only if element explicitly keeps a bright colored highlight bg
        const keepsBrightBg =
          Boolean(inlineBg) && !strippedLightBg && !el.dataset.aituFixBg;

        if (a > 0.35 && lum < 0.28 && !keepsBrightBg) {
          el.dataset.aituFixFg = "1";
        }
      }
    }
  }

  function sanitizeSubtree(root) {
    if (!(root instanceof Element || root instanceof Document)) return;

    if (root instanceof HTMLElement) {
      inspectElement(root);
    }

    const targets = root.querySelectorAll(
      '[style*="color"], [style*="background"], font[color]'
    );
    for (const node of targets) {
      inspectElement(node);
    }
  }

  function sanitizePageContent() {
    const regions = document.querySelectorAll(CONTENT_ROOT_SELECTOR);
    if (regions.length > 0) {
      for (const region of regions) {
        sanitizeSubtree(region);
      }
    } else if (document.body) {
      sanitizeSubtree(document.body);
    }
  }

  // ---- 4. TinyMCE rich-text editor iframe dark mode sync ----
  function getTinyMceDarkCss(palette) {
    const palettes = {
      slate: { bg: "#12161d", fg: "#dfe4ec", accent: "#4eaee8", border: "rgba(255,255,255,0.14)" },
      oled: { bg: "#080a0e", fg: "#dfe4ec", accent: "#4eaee8", border: "rgba(255,255,255,0.14)" },
      warm: { bg: "#171614", fg: "#e5e1d8", accent: "#5fb4dc", border: "rgba(255,255,255,0.14)" },
    };
    const p = palettes[palette] || palettes.slate;
    return `
      html, body#tinymce {
        background-color: ${p.bg} !important;
        color: ${p.fg} !important;
        caret-color: ${p.accent} !important;
        color-scheme: dark;
      }
      body#tinymce a { color: ${p.accent} !important; }
      body#tinymce table, body#tinymce td, body#tinymce th {
        border-color: ${p.border} !important;
      }
      body#tinymce blockquote {
        border-left: 3px solid ${p.accent};
        color: #9fa8b7;
      }
    `;
  }

  function syncTinyMceIframe(iframe, state) {
    try {
      const doc = iframe.contentDocument;
      if (!doc || !doc.head) return;

      const existing = doc.getElementById(TINYMCE_STYLE_ID);
      if (state.effectiveTheme !== "dark") {
        if (existing) existing.remove();
        return;
      }

      const cssText = getTinyMceDarkCss(state.palette);
      if (existing) {
        if (existing.textContent !== cssText) {
          existing.textContent = cssText;
        }
      } else {
        const styleEl = doc.createElement("style");
        styleEl.id = TINYMCE_STYLE_ID;
        styleEl.textContent = cssText;
        doc.head.appendChild(styleEl);
      }
    } catch {
      // Cross-origin iframe; safely ignore
    }
  }

  function syncAllTinyMceIframes(state) {
    const frames = document.querySelectorAll("iframe.tox-edit-area__iframe");
    for (const frame of frames) {
      syncTinyMceIframe(frame, state);
      if (!frame.dataset.aituBound) {
        frame.dataset.aituBound = "1";
        frame.addEventListener("load", () => {
          const ctrl = globalThis.__AITU_THEME__;
          if (ctrl) syncTinyMceIframe(frame, ctrl.getState());
        });
      }
    }
  }

  // ---- 5. Batched MutationObserver for dynamic Moodle AJAX updates ----
  function init() {
    const controller = globalThis.__AITU_THEME__;
    if (!controller) return;

    ensureLogoSvgFilter();
    sanitizePageContent();
    syncAllTinyMceIframes(controller.getState());

    controller.subscribe((nextState) => {
      syncAllTinyMceIframes(nextState);
    });

    const pendingNodes = new Set();
    let scheduled = false;

    function flushMutations() {
      scheduled = false;
      const state = controller.getState();
      let checkIframes = false;

      for (const node of pendingNodes) {
        if (!node.isConnected) continue;
        if (node instanceof HTMLIFrameElement && node.classList.contains("tox-edit-area__iframe")) {
          checkIframes = true;
        } else if (node instanceof Element) {
          if (node.querySelector("iframe.tox-edit-area__iframe")) {
            checkIframes = true;
          }
          if (node.closest(CONTENT_ROOT_SELECTOR)) {
            sanitizeSubtree(node);
          } else {
            const nestedRegions = node.querySelectorAll(CONTENT_ROOT_SELECTOR);
            for (const region of nestedRegions) {
              sanitizeSubtree(region);
            }
          }
        }
      }
      pendingNodes.clear();

      if (checkIframes) {
        syncAllTinyMceIframes(state);
      }
    }

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const added of m.addedNodes) {
          if (added instanceof Element) {
            pendingNodes.add(added);
          }
        }
      }
      if (pendingNodes.size > 0 && !scheduled) {
        scheduled = true;
        requestAnimationFrame(flushMutations);
      }
    });

    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
