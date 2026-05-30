(function (global) {
  const DEFAULT_FIELDS = [
    {
      key: "weightKg",
      type: "number",
      label: "Bodyweight (kg)",
      placeholder: "e.g. 83.4",
      enabled: true,
      showAvg: true,
      avgFormat: "weight",
      inputMode: "decimal",
      min: 0,
      step: 0.1,
      order: 0,
    },
    {
      key: "steps",
      type: "number",
      label: "Steps",
      placeholder: "e.g. 9000",
      enabled: true,
      showAvg: true,
      avgFormat: "steps",
      inputMode: "numeric",
      min: 0,
      step: 1,
      order: 1,
    },
    {
      key: "cardioCalories",
      type: "number",
      label: "Cardio completed (calories burned)",
      placeholder: "e.g. 250",
      enabled: true,
      showAvg: true,
      avgFormat: "cardio",
      inputMode: "decimal",
      min: 0,
      step: 0.1,
      order: 2,
    },
    {
      key: "trainedToday",
      type: "toggle",
      label: "Trained today?",
      enabled: true,
      showAvg: false,
      avgFormat: "none",
      yesText: "Marked as a training day.",
      noText: "Marked as a rest day.",
      order: 3,
    },
    {
      key: "offplanMeal",
      type: "text",
      label: "Offplan meal",
      placeholder: "e.g. Pizza with friends",
      enabled: true,
      showAvg: false,
      avgFormat: "none",
      maxLength: 255,
      order: 4,
    },
    {
      key: "dailyEnergy",
      type: "number",
      label: "Daily energy (1-10)",
      placeholder: "e.g. 7",
      enabled: true,
      showAvg: true,
      avgFormat: "energy",
      inputMode: "numeric",
      min: 1,
      max: 10,
      step: 1,
      order: 5,
    },
    {
      key: "notes",
      type: "textarea",
      label: "Notes",
      placeholder: "Optional notes for the day",
      enabled: true,
      showAvg: false,
      avgFormat: "none",
      maxLength: 500,
      order: 6,
    },
  ];

  const KNOWN_KEYS = new Set(DEFAULT_FIELDS.map((f) => f.key));
  const CUSTOM_FIELD_TYPES = ["number", "text", "textarea", "toggle"];
  const MAX_CUSTOM_FIELDS = 20;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isCustomKey(key) {
    return typeof key === "string" && /^custom_[a-z0-9]{6,16}$/.test(key);
  }

  function isCustomField(field) {
    return field != null && (field.custom === true || isCustomKey(field.key));
  }

  function customFieldMeta(type) {
    const base = {
      showAvg: type === "number",
      avgFormat: type === "number" ? "number" : "none",
    };
    if (type === "number") {
      return {
        ...base,
        inputMode: "decimal",
        min: 0,
        step: 0.1,
      };
    }
    if (type === "text") {
      return { ...base, maxLength: 255 };
    }
    if (type === "textarea") {
      return { ...base, maxLength: 500 };
    }
    if (type === "toggle") {
      return {
        ...base,
        yesText: "Yes",
        noText: "No",
      };
    }
    return base;
  }

  function generateCustomKey(existingKeys) {
    let key = "";
    do {
      key = "custom_" + Math.random().toString(36).slice(2, 10);
    } while (existingKeys.has(key));
    return key;
  }

  function createCustomField(overrides, existingKeys) {
    const type = CUSTOM_FIELD_TYPES.includes(overrides?.type) ? overrides.type : "text";
    const meta = customFieldMeta(type);
    return {
      key: generateCustomKey(existingKeys || new Set()),
      type,
      label: String(overrides?.label || "New field").trim() || "New field",
      placeholder: String(overrides?.placeholder || ""),
      enabled: overrides?.enabled !== false,
      custom: true,
      order: Number.isFinite(Number(overrides?.order)) ? Number(overrides.order) : 999,
      ...meta,
    };
  }

  function normalizeCustomField(saved) {
    const key = String(saved.key || "");
    if (!isCustomKey(key)) return null;

    const type = CUSTOM_FIELD_TYPES.includes(saved.type) ? saved.type : "text";
    const meta = customFieldMeta(type);
    const label = String(saved.label != null ? saved.label : "Custom field").trim();

    return {
      key,
      type,
      label: label || "Custom field",
      placeholder: saved.placeholder != null ? String(saved.placeholder) : "",
      enabled: saved.enabled !== false,
      custom: true,
      showAvg: meta.showAvg,
      avgFormat: meta.avgFormat,
      inputMode: meta.inputMode,
      min: meta.min,
      max: meta.max,
      step: meta.step,
      maxLength: meta.maxLength,
      yesText: meta.yesText,
      noText: meta.noText,
      order: Number.isFinite(Number(saved.order)) ? Number(saved.order) : 999,
    };
  }

  function normalizeBuiltinField(def, saved) {
    const label = String(saved.label != null ? saved.label : def.label).trim();
    return {
      key: def.key,
      type: def.type,
      label: label || def.label,
      placeholder:
        saved.placeholder != null ? String(saved.placeholder) : def.placeholder || "",
      enabled: saved.enabled !== false,
      showAvg: def.showAvg,
      avgFormat: def.avgFormat,
      inputMode: def.inputMode,
      min: def.min,
      max: def.max,
      step: def.step,
      maxLength: def.maxLength,
      yesText: def.yesText,
      noText: def.noText,
      order: Number.isFinite(Number(saved.order)) ? Number(saved.order) : def.order,
    };
  }

  function getDefaultFields() {
    return DEFAULT_FIELDS.map((def, index) => ({ ...def, order: index }));
  }

  function normalizeFields(raw) {
    if (!Array.isArray(raw)) {
      return getDefaultFields();
    }
    if (raw.length === 0) {
      return [];
    }

    const out = [];
    raw.forEach((item) => {
      if (!item || !item.key) return;
      if (KNOWN_KEYS.has(item.key)) {
        const def = DEFAULT_FIELDS.find((f) => f.key === item.key);
        if (def) out.push(normalizeBuiltinField(def, item));
        return;
      }
      const custom = normalizeCustomField(item);
      if (custom) out.push(custom);
    });

    return out
      .sort((a, b) => a.order - b.order)
      .map((field, index) => ({ ...field, order: index }));
  }

  function enabledFields(fields) {
    return fields.filter((f) => f.enabled);
  }

  async function loadConfig(apiFetch) {
    const data = await apiFetch("./api/check-in-form.php", { method: "GET" });
    return normalizeFields(data.fields);
  }

  function fieldDomId(key) {
    return "field-" + key;
  }

  function renderFormFields(container, fields) {
    const active = enabledFields(fields);
    container.innerHTML = active
      .map((field) => {
        const id = fieldDomId(field.key);
        if (field.type === "toggle") {
          return (
            '<div class="field" data-field-key="' +
            escapeHtml(field.key) +
            '">' +
            '<span class="label" id="label-' +
            escapeHtml(field.key) +
            '">' +
            escapeHtml(field.label) +
            "</span>" +
            '<div class="row-actions" style="gap: 8px;">' +
            '<button type="button" class="ghost-button" data-toggle="yes" data-key="' +
            escapeHtml(field.key) +
            '">Yes</button>' +
            '<button type="button" class="ghost-button" data-toggle="no" data-key="' +
            escapeHtml(field.key) +
            '">No</button>' +
            "</div>" +
            '<input type="hidden" id="' +
            id +
            '" data-field-input="' +
            escapeHtml(field.key) +
            '" value="" />' +
            '<p class="muted-text" data-toggle-label="' +
            escapeHtml(field.key) +
            '"></p>' +
            "</div>"
          );
        }

        if (field.type === "textarea") {
          return (
            '<div class="field" data-field-key="' +
            escapeHtml(field.key) +
            '">' +
            '<label class="label" for="' +
            id +
            '">' +
            escapeHtml(field.label) +
            "</label>" +
            '<div class="input-control">' +
            '<textarea id="' +
            id +
            '" class="textarea" data-field-input="' +
            escapeHtml(field.key) +
            '" maxlength="' +
            (field.maxLength || 500) +
            '" placeholder="' +
            escapeHtml(field.placeholder) +
            '"></textarea>' +
            "</div>" +
            "</div>"
          );
        }

        const attrs = [
          'id="' + id + '"',
          'class="input"',
          'data-field-input="' + escapeHtml(field.key) + '"',
          'type="' + (field.type === "number" ? "number" : "text") + '"',
        ];
        if (field.placeholder) attrs.push('placeholder="' + escapeHtml(field.placeholder) + '"');
        if (field.inputMode) attrs.push('inputmode="' + escapeHtml(field.inputMode) + '"');
        if (field.min != null) attrs.push('min="' + field.min + '"');
        if (field.max != null) attrs.push('max="' + field.max + '"');
        if (field.step != null) attrs.push('step="' + field.step + '"');
        if (field.maxLength) attrs.push('maxlength="' + field.maxLength + '"');

        return (
          '<div class="field" data-field-key="' +
          escapeHtml(field.key) +
          '">' +
          '<label class="label" for="' +
          id +
          '">' +
          escapeHtml(field.label) +
          "</label>" +
          '<div class="input-control">' +
          "<input " +
          attrs.join(" ") +
          " />" +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function getFieldDef(fields, key) {
    return fields.find((f) => f.key === key);
  }

  function setToggleValue(container, fields, key, value) {
    const field = getFieldDef(fields, key);
    if (!field || field.type !== "toggle") return;
    const input = container.querySelector('[data-field-input="' + key + '"]');
    const label = container.querySelector('[data-toggle-label="' + key + '"]');
    const yesBtn = container.querySelector('[data-toggle="yes"][data-key="' + key + '"]');
    const noBtn = container.querySelector('[data-toggle="no"][data-key="' + key + '"]');
    if (!input || !label || !yesBtn || !noBtn) return;

    input.value = value;
    label.textContent =
      value === "yes" ? field.yesText || "" : value === "no" ? field.noText || "" : "";
    yesBtn.style.opacity = value === "yes" ? "1" : "0.7";
    noBtn.style.opacity = value === "no" ? "1" : "0.7";
  }

  function readFormValues(container, fields) {
    const values = {};
    enabledFields(fields).forEach((field) => {
      const input = container.querySelector('[data-field-input="' + field.key + '"]');
      if (!input) return;
      if (field.type === "toggle") {
        values[field.key] =
          input.value === "yes" ? true : input.value === "no" ? false : null;
        return;
      }
      const raw = input.value.trim();
      if (field.type === "number") {
        values[field.key] = raw === "" ? null : Number(raw);
        return;
      }
      values[field.key] = raw === "" ? null : raw;
    });
    return values;
  }

  function writeFormValues(container, fields, entry) {
    enabledFields(fields).forEach((field) => {
      const input = container.querySelector('[data-field-input="' + field.key + '"]');
      if (!input) return;
      const val = entry ? entry[field.key] : null;

      if (field.type === "toggle") {
        const toggleVal =
          val === true ? "yes" : val === false ? "no" : "";
        setToggleValue(container, fields, field.key, toggleVal);
        return;
      }

      input.value = val != null && val !== "" ? String(val) : "";
    });
  }

  function clearFormValues(container, fields) {
    writeFormValues(container, fields, null);
  }

  function validateFormValues(values, fields) {
    enabledFields(fields).forEach((field) => {
      const val = values[field.key];
      if (field.key === "weightKg" && val != null) {
        if (!Number.isFinite(val) || val <= 0) {
          throw new Error("Weight must be greater than 0.");
        }
      }
      if ((field.key === "steps" || field.key === "cardioCalories") && val != null) {
        if (!Number.isFinite(val) || val < 0) {
          throw new Error(field.label + " must be >= 0.");
        }
      }
      if (field.key === "dailyEnergy" && val != null) {
        if (!Number.isFinite(val) || val < 1 || val > 10) {
          throw new Error("Daily energy must be between 1 and 10.");
        }
      }
      if (isCustomField(field) && field.type === "number" && val != null) {
        if (!Number.isFinite(val)) {
          throw new Error(field.label + " must be a number.");
        }
        if (field.min != null && val < field.min) {
          throw new Error(field.label + " must be >= " + field.min + ".");
        }
        if (field.max != null && val > field.max) {
          throw new Error(field.label + " must be <= " + field.max + ".");
        }
      }
    });
    return values;
  }

  function valuesToPayload(values, fields) {
    const payload = {
      weightKg: values.weightKg ?? null,
      steps: values.steps ?? null,
      cardioCalories: values.cardioCalories ?? null,
      trainedToday: values.trainedToday ?? null,
      offplanMeal: values.offplanMeal ?? null,
      dailyEnergy: values.dailyEnergy ?? null,
      notes: values.notes ?? null,
    };

    const customFields = {};
    enabledFields(fields || [])
      .filter(isCustomField)
      .forEach((field) => {
        customFields[field.key] = values[field.key] ?? null;
      });

    if (Object.keys(customFields).length > 0) {
      payload.customFields = customFields;
    }

    return payload;
  }

  function formatWeight(val) {
    if (val == null || Number.isNaN(val)) return "";
    return Number(val).toFixed(1);
  }

  function formatWeightAvg(vals) {
    if (vals.length === 0) return "";
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    return avg.toFixed(2) + "KG";
  }

  function formatSteps(val) {
    if (val == null || Number.isNaN(val)) return "";
    const n = Math.round(Number(val));
    if (n >= 1000 && n % 1000 === 0) return n / 1000 + "k";
    return String(n);
  }

  function formatStepsAvg(vals) {
    if (vals.length === 0) return "";
    return String(Math.round(vals.reduce((s, v) => s + v, 0) / vals.length));
  }

  function formatCardio(val) {
    if (val == null || Number.isNaN(val)) return "";
    return String(Math.round(Number(val)));
  }

  function formatCardioAvg(vals) {
    if (vals.length === 0) return "";
    return String(Math.round(vals.reduce((s, v) => s + v, 0) / vals.length));
  }

  function formatEnergy(val) {
    if (val == null || Number.isNaN(val)) return "";
    return String(Math.round(Number(val)));
  }

  function formatEnergyAvg(vals) {
    if (vals.length === 0) return "";
    return (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(2);
  }

  function formatNumber(val) {
    if (val == null || Number.isNaN(val)) return "";
    const n = Number(val);
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  function formatNumberAvg(vals) {
    if (vals.length === 0) return "";
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    return Number.isInteger(avg) ? String(avg) : avg.toFixed(1);
  }

  function formatToggle(val) {
    if (val === true) return "Yes";
    if (val === false) return "No";
    return "";
  }

  function formatCell(field, val) {
    if (val == null || val === "") return "";
    switch (field.avgFormat) {
      case "weight":
        return formatWeight(Number(val));
      case "steps":
        return formatSteps(Number(val));
      case "cardio":
        return formatCardio(Number(val));
      case "energy":
        return formatEnergy(Number(val));
      case "number":
        return formatNumber(Number(val));
      default:
        if (field.type === "toggle") return formatToggle(val);
        if (field.type === "textarea" || field.type === "text") return escapeHtml(String(val));
        return escapeHtml(String(val));
    }
  }

  function formatAvg(field, entries) {
    if (!field.showAvg || field.avgFormat === "none") return "";
    const vals = entries
      .map((e) => (e && e[field.key] != null ? Number(e[field.key]) : null))
      .filter((v) => v != null && !Number.isNaN(v));
    switch (field.avgFormat) {
      case "weight":
        return formatWeightAvg(vals);
      case "steps":
        return formatStepsAvg(vals);
      case "cardio":
        return formatCardioAvg(vals);
      case "energy":
        return formatEnergyAvg(vals);
      case "number":
        return formatNumberAvg(vals);
      default:
        return "";
    }
  }

  function weeklyRowClass(field) {
    if (field.key === "offplanMeal") return "week-row-offplan";
    if (field.key === "notes") return "week-row-notes";
    if (field.type === "textarea" || field.type === "text" || field.type === "toggle") {
      return "week-row-notes";
    }
    return "";
  }

  function isNotesLikeCell(field) {
    return field.type === "textarea" || field.type === "text" || field.type === "toggle";
  }

  function buildWeeklyRowsHtml(fields, entries, buildRow) {
    let html = "";
    enabledFields(fields).forEach((field) => {
      const dayCells = entries
        .map((e) => {
          const val = e ? e[field.key] : null;
          const content = formatCell(field, val);
          const cellClass = isNotesLikeCell(field) ? "week-cell week-cell-notes" : "week-cell";
          return '<div class="' + cellClass + '" role="cell">' + content + "</div>";
        })
        .join("");
      const avg = formatAvg(field, entries);
      const extraClass = weeklyRowClass(field);
      html += buildRow(field.label, dayCells, avg, extraClass ? extraClass : null);
    });
    return html;
  }

  function wireToggleButtons(container, fields) {
    container.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-key");
        const value = btn.getAttribute("data-toggle");
        if (!key || !value) return;
        setToggleValue(container, fields, key, value);
      });
    });
  }

  global.DailyFormConfig = {
    DEFAULT_FIELDS,
    KNOWN_KEYS,
    CUSTOM_FIELD_TYPES,
    MAX_CUSTOM_FIELDS,
    getDefaultFields,
    normalizeFields,
    enabledFields,
    loadConfig,
    renderFormFields,
    readFormValues,
    writeFormValues,
    clearFormValues,
    validateFormValues,
    valuesToPayload,
    buildWeeklyRowsHtml,
    wireToggleButtons,
    escapeHtml,
    isCustomField,
    isCustomKey,
    createCustomField,
    customFieldMeta,
  };
})(typeof window !== "undefined" ? window : globalThis);
