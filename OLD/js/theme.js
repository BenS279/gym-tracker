(function (global) {
  const STORAGE_KEY = "gymTracker.theme.v1";

  const PRESETS = {
    dark: {
      bg: "#0b0f19",
      gradientStart: "#162042",
      panel: "#12192a",
      panel2: "#0f1524",
      text: "#f3f5ff",
      muted: "#b8c0dd",
      border: "rgba(255, 255, 255, 0.08)",
      shadow: "rgba(0, 0, 0, 0.25)",
      buttonBg: "#3b82f6",
      buttonBgActive: "#2563eb",
      buttonText: "#ffffff",
      buttonShadow: "rgba(37, 99, 235, 0.3)",
      cardOverlay: "rgba(18, 25, 42, 0.35)",
      inputBg: "rgba(0, 0, 0, 0.15)",
    },
    light: {
      bg: "#f6f7fb",
      gradientStart: "#e7ecff",
      panel: "#ffffff",
      panel2: "#f7f8ff",
      text: "#0b1020",
      muted: "#4b556a",
      border: "rgba(11, 16, 32, 0.12)",
      shadow: "rgba(8, 13, 25, 0.14)",
      buttonBg: "#2563eb",
      buttonBgActive: "#1d4ed8",
      buttonText: "#ffffff",
      buttonShadow: "rgba(37, 99, 235, 0.25)",
      cardOverlay: "#ffffff",
      inputBg: "rgba(0, 0, 0, 0.03)",
    },
  };

  function defaultSettings() {
    return {
      mode: "dark",
      backgroundColor: "",
      buttonColor: "",
    };
  }

  function normalizeSettings(raw) {
    const base = defaultSettings();
    if (!raw || typeof raw !== "object") return base;
    const mode = raw.mode === "light" ? "light" : "dark";
    return {
      mode,
      backgroundColor: normalizeHex(raw.backgroundColor),
      buttonColor: normalizeHex(raw.buttonColor),
    };
  }

  function normalizeHex(value) {
    if (value == null) return "";
    const trimmed = String(value).trim();
    if (trimmed === "") return "";
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
    if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return "#" + trimmed.toLowerCase();
    return "";
  }

  function hexToRgb(hex) {
    const value = normalizeHex(hex);
    if (!value) return null;
    return {
      r: parseInt(value.slice(1, 3), 16),
      g: parseInt(value.slice(3, 5), 16),
      b: parseInt(value.slice(5, 7), 16),
    };
  }

  function darkenHex(hex, amount) {
    const rgb = hexToRgb(hex);
    if (!rgb) return hex;
    const factor = 1 - amount;
    const r = Math.max(0, Math.min(255, Math.round(rgb.r * factor)));
    const g = Math.max(0, Math.min(255, Math.round(rgb.g * factor)));
    const b = Math.max(0, Math.min(255, Math.round(rgb.b * factor)));
    return (
      "#" +
      [r, g, b]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("")
    );
  }

  function lightenHex(hex, amount) {
    const rgb = hexToRgb(hex);
    if (!rgb) return hex;
    const mix = (channel) =>
      Math.max(0, Math.min(255, Math.round(channel + (255 - channel) * amount)));
    return (
      "#" +
      [mix(rgb.r), mix(rgb.g), mix(rgb.b)]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("")
    );
  }

  function contrastText(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return "#ffffff";
    const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    return lum > 0.58 ? "#0b1020" : "#ffffff";
  }

  function rgbaFromHex(hex, alpha) {
    const rgb = hexToRgb(hex);
    if (!rgb) return "rgba(0, 0, 0, " + alpha + ")";
    return "rgba(" + rgb.r + ", " + rgb.g + ", " + rgb.b + ", " + alpha + ")";
  }

  function updateMetaTags(settings, bgColor) {
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", bgColor);

    const schemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (schemeMeta) schemeMeta.setAttribute("content", settings.mode);

    const statusMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (statusMeta) {
      statusMeta.setAttribute(
        "content",
        settings.mode === "light" ? "default" : "black-translucent"
      );
    }
  }

  function applyTheme(rawSettings) {
    const settings = normalizeSettings(rawSettings);
    const preset = PRESETS[settings.mode] || PRESETS.dark;
    const html = document.documentElement;

    html.setAttribute("data-theme", settings.mode);

    const bg = settings.backgroundColor || preset.bg;
    const gradientStart = settings.backgroundColor
      ? settings.mode === "light"
        ? lightenHex(settings.backgroundColor, 0.08)
        : darkenHex(settings.backgroundColor, 0.15)
      : preset.gradientStart;
    const buttonBg = settings.buttonColor || preset.buttonBg;
    const buttonBgActive = settings.buttonColor
      ? darkenHex(settings.buttonColor, 0.12)
      : preset.buttonBgActive;
    const buttonText = settings.buttonColor ? contrastText(buttonBg) : preset.buttonText;

    html.style.setProperty("--bg", bg);
    html.style.setProperty("--bg-gradient-start", gradientStart);
    html.style.setProperty("--panel", preset.panel);
    html.style.setProperty("--panel-2", preset.panel2);
    html.style.setProperty("--text", preset.text);
    html.style.setProperty("--muted", preset.muted);
    html.style.setProperty("--border", preset.border);
    html.style.setProperty("--shadow", preset.shadow);
    html.style.setProperty("--button-bg", buttonBg);
    html.style.setProperty("--button-bg-active", buttonBgActive);
    html.style.setProperty("--button-text", buttonText);
    html.style.setProperty("--button-shadow", settings.buttonColor ? rgbaFromHex(buttonBg, 0.28) : preset.buttonShadow);
    html.style.setProperty("--card-overlay", preset.cardOverlay);
    html.style.setProperty("--input-bg", preset.inputBg);
    html.style.setProperty(
      "--surface-muted",
      settings.mode === "light" ? "rgba(0, 0, 0, 0.02)" : "rgba(0, 0, 0, 0.1)"
    );
    html.style.setProperty(
      "--ghost-bg",
      settings.mode === "light" ? "rgba(0, 0, 0, 0.03)" : "rgba(255, 255, 255, 0.03)"
    );
    html.style.setProperty(
      "--pill-bg",
      settings.mode === "light" ? "rgba(0, 0, 0, 0.03)" : "rgba(255, 255, 255, 0.03)"
    );
    html.style.setProperty("--nav-accent", settings.buttonColor || (settings.mode === "light" ? "#2563eb" : "#6ea8ff"));

    html.style.backgroundColor = bg;
    if (document.body) {
      document.body.style.backgroundColor = bg;
    }

    updateMetaTags(settings, bg);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (_) {}

    return settings;
  }

  function readCachedTheme() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return normalizeSettings(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  async function loadThemeFromApi(apiFetch) {
    const fetcher =
      apiFetch ||
      (async (url) => {
        const res = await fetch(url);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || "Request failed.");
        return data;
      });

    const data = await fetcher("./api/theme.php", { method: "GET" });
    return applyTheme(data.theme || defaultSettings());
  }

  function initTheme() {
    const cached = readCachedTheme();
    applyTheme(cached || defaultSettings());
  }

  initTheme();

  document.addEventListener("DOMContentLoaded", () => {
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    if (document.body && bg) {
      document.body.style.backgroundColor = bg;
    }
    loadThemeFromApi().catch(function () {});
  });

  global.AppTheme = {
    STORAGE_KEY,
    PRESETS,
    defaultSettings,
    normalizeSettings,
    applyTheme,
    loadThemeFromApi,
    normalizeHex,
  };
})(window);
