/**
 * Temporary dev helper — simulates "today" for roadmap week sync testing.
 * Enable in Settings; override date stored in localStorage.
 */
(function (global) {
  const STORAGE_KEY = "gymTrackerDevDate";
  const ENABLED_KEY = "gymTrackerDevModeEnabled";

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function toISO(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function realTodayISO() {
    return toISO(new Date());
  }

  function isValidDate(iso) {
    return typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso);
  }

  function isEnabled() {
    try {
      return localStorage.getItem(ENABLED_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function setEnabled(enabled) {
    try {
      if (enabled) {
        localStorage.setItem(ENABLED_KEY, "1");
      } else {
        localStorage.removeItem(ENABLED_KEY);
      }
    } catch (_) {
      /* ignore */
    }
    refreshBanner();
  }

  function getOverride() {
    if (!isEnabled()) return null;
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return isValidDate(v) ? v : null;
    } catch (_) {
      return null;
    }
  }

  function getStoredOverride() {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      return isValidDate(v) ? v : null;
    } catch (_) {
      return null;
    }
  }

  function setOverride(iso) {
    if (!isEnabled()) return;
    try {
      if (iso && isValidDate(iso)) {
        localStorage.setItem(STORAGE_KEY, iso);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_) {
      /* ignore */
    }
    refreshBanner();
  }

  function clearOverride() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      /* ignore */
    }
    refreshBanner();
  }

  function isSimulating() {
    return isEnabled() && getStoredOverride() != null;
  }

  function isActive() {
    return isSimulating();
  }

  function todayISO() {
    const override = getOverride();
    return override || realTodayISO();
  }

  function withFetchOptions(options) {
    const opts = { ...(options || {}) };
    opts.headers = { ...(opts.headers || {}) };
    if (isSimulating()) {
      opts.headers["X-Dev-Date"] = getStoredOverride();
    }
    return opts;
  }

  function statusText() {
    if (!isEnabled()) {
      return "Developer mode is off.";
    }
    const stored = getStoredOverride();
    if (stored) {
      return "Simulating " + stored + " (real date: " + realTodayISO() + ")";
    }
    return "Developer mode on — using real date until you apply a simulated date.";
  }

  function refreshBanner() {
    let bar = document.getElementById("devDateBanner");
    if (!isSimulating()) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "devDateBanner";
      bar.className = "dev-date-banner";
      bar.setAttribute("role", "status");
      document.body.prepend(bar);
    }
    bar.textContent = "DEV: " + statusText();
  }

  function mountPanel(container, options) {
    if (!container) return;

    if (!isEnabled()) {
      container.hidden = true;
      container.innerHTML = "";
      return;
    }

    container.hidden = false;
    const inputId = "devDateInput";
    container.className = "dev-date-panel";
    container.innerHTML =
      '<details open><summary>Simulate date</summary>' +
      '<p class="muted-text" style="margin: 8px 0;">Pretend today is a different date to test coaching roadmap sync, daily check-in streaks, and related week logic.</p>' +
      '<div class="dev-date-panel-row">' +
      '<input id="' +
      inputId +
      '" class="input" type="date" aria-label="Simulated date" />' +
      '<button type="button" class="primary-button" data-dev-action="apply">Apply date</button>' +
      '<button type="button" class="ghost-button" data-dev-action="reset">Use real date</button>' +
      "</div>" +
      '<p class="dev-date-status muted-text" style="margin: 8px 0 0;"></p>' +
      "</details>";

    const input = container.querySelector("#" + inputId);
    const status = container.querySelector(".dev-date-status");

    function syncUi() {
      input.value = getStoredOverride() || realTodayISO();
      status.textContent = statusText();
      refreshBanner();
    }

    container.querySelector('[data-dev-action="apply"]').addEventListener("click", () => {
      if (input.value) {
        try {
          localStorage.setItem(STORAGE_KEY, input.value);
        } catch (_) {
          /* ignore */
        }
      }
      syncUi();
      if (options && typeof options.onChange === "function") options.onChange();
    });

    container.querySelector('[data-dev-action="reset"]').addEventListener("click", () => {
      clearOverride();
      syncUi();
      if (options && typeof options.onChange === "function") options.onChange();
    });

    syncUi();
  }

  function mountSettingsSection(container) {
    if (!container) return;

    container.innerHTML =
      '<h2 class="section-title" style="margin: 0 0 8px;">Developer</h2>' +
      '<p class="muted-text" style="margin: 0 0 12px;">Simulate a different &ldquo;today&rdquo; to test coaching roadmap week sync, daily check-in streaks, and related features. Turn off before normal use.</p>' +
      '<div class="field">' +
      '<label class="dev-mode-toggle">' +
      '<input id="devModeEnabled" type="checkbox" />' +
      "<span>Enable developer mode</span>" +
      "</label>" +
      "</div>" +
      '<div id="devModeDateControls"></div>' +
      '<p id="devModeHint" class="muted-text" style="margin-top: 10px;" role="status" aria-live="polite"></p>';

    const checkbox = container.querySelector("#devModeEnabled");
    const dateControls = container.querySelector("#devModeDateControls");
    const hint = container.querySelector("#devModeHint");

    checkbox.checked = isEnabled();

    function syncHint() {
      hint.textContent = statusText();
    }

    checkbox.addEventListener("change", () => {
      setEnabled(checkbox.checked);
      dateControls.innerHTML = "";
      if (checkbox.checked) {
        mountPanel(dateControls, { onChange: () => location.reload() });
      } else {
        refreshBanner();
      }
      syncHint();
      if (!checkbox.checked) {
        location.reload();
      }
    });

    if (isEnabled()) {
      mountPanel(dateControls, { onChange: () => location.reload() });
    }
    syncHint();
  }

  global.DevDate = {
    todayISO,
    realTodayISO,
    getOverride,
    getStoredOverride,
    setOverride,
    clearOverride,
    isEnabled,
    setEnabled,
    isSimulating,
    isActive,
    withFetchOptions,
    statusText,
    mountPanel,
    mountSettingsSection,
    refreshBanner,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", refreshBanner);
  } else {
    refreshBanner();
  }
})(window);
