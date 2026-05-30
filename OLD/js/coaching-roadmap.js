(function (global) {
  const PHASE_FAT = "fat_loss";
  const PHASE_GAIN = "muscle_gain";

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function toISO(date) {
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function parseISO(iso) {
    const parts = String(iso).slice(0, 10).split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function todayISO() {
    if (typeof global.DevDate !== "undefined") return global.DevDate.todayISO();
    return toISO(new Date());
  }

  function mondayOnOrBefore(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function addWeeks(monday, weeks) {
    return addDays(monday, weeks * 7);
  }

  function formatDateUk(iso) {
    const d = parseISO(iso);
    return d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear();
  }

  function monthNumber(weekNumber) {
    return Math.ceil(weekNumber / 4);
  }

  function weekDates(weekStartIso) {
    const start = parseISO(weekStartIso);
    const out = [];
    for (let i = 0; i < 7; i++) out.push(toISO(addDays(start, i)));
    return out;
  }

  function weekHasStarted(weekStartIso) {
    return weekStartIso <= todayISO();
  }

  function weekEntries(entriesByDate, weekStartIso) {
    return weekDates(weekStartIso)
      .map((d) => entriesByDate[d])
      .filter((e) => e != null);
  }

  function weekHasCheckIns(entriesByDate, weekStartIso) {
    return weekEntries(entriesByDate, weekStartIso).length > 0;
  }

  function formatStepsValue(val) {
    if (val == null || !Number.isFinite(val)) return "—";
    const n = Math.round(val);
    if (n >= 1000 && n % 1000 === 0) return String(n / 1000) + "K";
    return String(n);
  }

  function formatCardioTarget(targets) {
    if (!targets) return "—";
    const cal = Number(targets.cardioCalories);
    const sessions = Number(targets.cardioSessions);
    if (!Number.isFinite(cal) || !Number.isFinite(sessions)) return "—";
    return Math.round(cal) + " x " + Math.round(sessions);
  }

  function isPlausibleWeightKg(val) {
    const n = Number(val);
    return Number.isFinite(n) && n >= 25 && n <= 400;
  }

  function roundMacro(n) {
    return Math.round(Number(n) || 0);
  }

  function roundCals(n) {
    return Math.round(Number(n) || 0);
  }

  function cloneMacros(totals) {
    if (!totals) return null;
    return {
      calories: roundCals(totals.calories),
      protein: roundMacro(totals.protein),
      carbs: roundMacro(totals.carbs),
      fat: roundMacro(totals.fat),
    };
  }

  function averageWeightForWeek(entriesByDate, weekStartIso) {
    if (!weekHasCheckIns(entriesByDate, weekStartIso)) return null;
    const vals = weekEntries(entriesByDate, weekStartIso)
      .filter((e) => isPlausibleWeightKg(e.weightKg))
      .map((e) => Number(e.weightKg));
    if (!vals.length) return null;
    return vals.reduce((s, v) => s + v, 0) / vals.length;
  }

  function targetsEqual(a, b) {
    if (!a || !b) return false;
    return (
      Number(a.stepsTarget) === Number(b.stepsTarget) &&
      Number(a.cardioCalories) === Number(b.cardioCalories) &&
      Number(a.cardioSessions) === Number(b.cardioSessions)
    );
  }

  function resolveTargetsForWeek(weekStartIso, saved) {
    if (!weekHasStarted(weekStartIso)) return null;
    return saved?.targetsSnapshot || null;
  }

  function weightTrendClass(phase, current, previous) {
    if (current == null || previous == null) return "roadmap-neutral";
    const delta = current - previous;
    if (Math.abs(delta) < 0.05) return "roadmap-neutral";
    if (phase === PHASE_GAIN) return delta > 0 ? "roadmap-good" : "roadmap-bad";
    return delta < 0 ? "roadmap-good" : "roadmap-bad";
  }

  function formatWeightKg(val) {
    if (val == null || !Number.isFinite(val)) return "—";
    return val.toFixed(1) + "kg";
  }

  function formatChangeSinceLastWeek(current, previous) {
    if (current == null || previous == null) return "—";
    const deltaKg = current - previous;
    if (Math.abs(deltaKg) < 0.05) return "0.0kg";
    const pct = previous !== 0 ? (deltaKg / previous) * 100 : 0;
    return (pct > 0 ? "+" : "") + pct.toFixed(1) + "%";
  }

  function weeklyCalories(trainingCals, restCals, trainingDays, restDays) {
    if (trainingCals == null) return null;
    const rest = restCals != null ? restCals : 0;
    return roundCals(trainingCals) * trainingDays + roundCals(rest) * restDays;
  }

  function defaultWeekEntry() {
    return { phase: PHASE_FAT, trainingDays: 5, notes: "" };
  }

  function buildWeekList(roadmap) {
    const start = mondayOnOrBefore(parseISO(roadmap.startDate));
    const count = Math.max(4, Number(roadmap.weekCount) || 52);
    const weeks = [];
    let prevPhase = PHASE_FAT;
    let prevTrainingDays = 5;

    for (let i = 0; i < count; i++) {
      const weekStart = toISO(addWeeks(start, i));
      const saved = roadmap.weeks[weekStart] || {};
      const phase =
        saved.phase === PHASE_GAIN ? PHASE_GAIN : saved.phase === PHASE_FAT ? PHASE_FAT : prevPhase;
      const trainingDays =
        saved.trainingDays != null && Number.isFinite(Number(saved.trainingDays))
          ? Math.min(7, Math.max(0, Number(saved.trainingDays)))
          : prevTrainingDays;
      weeks.push({
        weekNumber: i + 1,
        weekStart,
        phase,
        trainingDays,
        notes: saved.notes != null ? String(saved.notes) : "",
        mealSnapshot: saved.mealSnapshot || null,
        targetsSnapshot: saved.targetsSnapshot || null,
      });
      prevPhase = phase;
      prevTrainingDays = trainingDays;
    }
    return weeks;
  }

  function CoachingRoadmapApp(options) {
    const els = options.elements;
    let roadmap = { startDate: toISO(mondayOnOrBefore(new Date())), weekCount: 52, weeks: {} };
    let entriesByDate = {};
    let liveTrainingTotals = null;
    let liveRestTotals = null;
    let liveCardioTargets = { stepsTarget: 10000, cardioCalories: 200, cardioSessions: 4 };
    let saveTimer = null;
    let saving = false;

    function roadmapEditRoot() {
      return window.matchMedia("(max-width: 960px)").matches ? els.cards : els.tableWrap;
    }

    function applyFieldEdit(target) {
      const ws = target.getAttribute("data-week-start");
      if (!ws) return;
      if (!roadmap.weeks[ws]) roadmap.weeks[ws] = defaultWeekEntry();
      if (target.matches(".roadmap-phase-select")) {
        roadmap.weeks[ws].phase = target.value === PHASE_GAIN ? PHASE_GAIN : PHASE_FAT;
      } else if (target.matches(".roadmap-training-days")) {
        const n = Number(target.value);
        roadmap.weeks[ws].trainingDays = Number.isFinite(n)
          ? Math.min(7, Math.max(0, Math.round(n)))
          : 5;
      } else if (target.matches(".roadmap-notes")) {
        roadmap.weeks[ws].notes = target.value;
      }
    }

    function setHint(msg, isError) {
      els.hint.textContent = msg || "";
      els.hint.style.color = isError ? "rgba(255, 120, 120, 0.95)" : "var(--muted)";
    }

    function scheduleSave() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => saveRoadmap(false), 700);
    }

    function collectWeekOverrides() {
      const weeks = {};
      Object.keys(roadmap.weeks || {}).forEach((key) => {
        weeks[key] = { ...roadmap.weeks[key] };
      });

      const root = roadmapEditRoot();
      root.querySelectorAll(".roadmap-phase-select").forEach((sel) => {
        const ws = sel.getAttribute("data-week-start");
        if (!ws) return;
        if (!weeks[ws]) weeks[ws] = defaultWeekEntry();
        weeks[ws].phase = sel.value === PHASE_GAIN ? PHASE_GAIN : PHASE_FAT;
      });

      root.querySelectorAll(".roadmap-training-days").forEach((input) => {
        const ws = input.getAttribute("data-week-start");
        if (!ws) return;
        if (!weeks[ws]) weeks[ws] = defaultWeekEntry();
        const n = Number(input.value);
        weeks[ws].trainingDays = Number.isFinite(n) ? Math.min(7, Math.max(0, Math.round(n))) : 5;
      });

      root.querySelectorAll(".roadmap-notes").forEach((ta) => {
        const ws = ta.getAttribute("data-week-start");
        if (!ws) return;
        if (!weeks[ws]) weeks[ws] = defaultWeekEntry();
        weeks[ws].notes = ta.value;
      });

      return weeks;
    }

    function syncFromToolbar() {
      if (els.startDate.value) roadmap.startDate = els.startDate.value;
      roadmap.weekCount = Number(els.weekCount.value) || roadmap.weekCount;
    }

    async function saveRoadmap(silent) {
      if (saving) return false;
      roadmap.weeks = collectWeekOverrides();
      syncFromToolbar();
      saving = true;
      if (!silent) setHint("Saving…");
      try {
        const data = await options.apiFetch("./api/coaching-roadmap.php", {
          method: "POST",
          body: JSON.stringify(roadmap),
        });
        roadmap = data.roadmap;
        if (!silent) setHint("Saved.");
        return true;
      } catch (err) {
        setHint(err.message || "Could not save.", true);
        return false;
      } finally {
        saving = false;
      }
    }

    function needsMealSnapshot(weekStart, saved) {
      if (!weekHasStarted(weekStart)) return false;
      const snap = saved?.mealSnapshot;
      if (snap?.training) return false;
      return true;
    }

    function macrosEqual(a, b) {
      if (!a || !b) return false;
      return (
        roundCals(a.calories) === roundCals(b.calories) &&
        roundMacro(a.protein) === roundMacro(b.protein) &&
        roundMacro(a.carbs) === roundMacro(b.carbs) &&
        roundMacro(a.fat) === roundMacro(b.fat)
      );
    }

    function syncCurrentWeekTargetsFromLive() {
      if (typeof RoadmapMealSync === "undefined") return false;

      const weekStart = RoadmapMealSync.weekStartForRoadmap(roadmap.startDate, todayISO());
      const saved = roadmap.weeks[weekStart] || defaultWeekEntry();
      const prev = saved.targetsSnapshot || null;
      const next = {
        capturedAt: weekStart,
        updatedAt: todayISO(),
        stepsTarget: liveCardioTargets.stepsTarget,
        cardioCalories: liveCardioTargets.cardioCalories,
        cardioSessions: liveCardioTargets.cardioSessions,
      };
      if (targetsEqual(prev, next)) return false;

      roadmap.weeks[weekStart] = { ...saved, targetsSnapshot: next };
      return true;
    }

    function needsTargetsSnapshot(weekStart, saved) {
      if (!weekHasStarted(weekStart)) return false;
      return !saved?.targetsSnapshot;
    }

    async function ensureWeekTargetsSnapshots(weeks) {
      let changed = false;
      weeks.forEach((week) => {
        const saved = roadmap.weeks[week.weekStart] || defaultWeekEntry();
        if (!needsTargetsSnapshot(week.weekStart, saved)) return;

        roadmap.weeks[week.weekStart] = {
          ...saved,
          targetsSnapshot: {
            capturedAt: week.weekStart,
            stepsTarget: liveCardioTargets.stepsTarget,
            cardioCalories: liveCardioTargets.cardioCalories,
            cardioSessions: liveCardioTargets.cardioSessions,
          },
        };
        changed = true;
      });

      if (!changed) return false;
      return saveRoadmap(true);
    }

    function syncCurrentWeekTrainingFromLive() {
      if (!liveTrainingTotals || liveTrainingTotals.calories <= 0) return false;
      if (typeof RoadmapMealSync === "undefined") return false;

      const weekStart = RoadmapMealSync.weekStartForRoadmap(roadmap.startDate, todayISO());
      const saved = roadmap.weeks[weekStart] || defaultWeekEntry();
      const prev = saved.mealSnapshot?.training || null;
      const next = cloneMacros(liveTrainingTotals);
      if (macrosEqual(prev, next)) return false;

      roadmap.weeks[weekStart] = {
        ...saved,
        mealSnapshot: {
          capturedAt: weekStart,
          updatedAt: todayISO(),
          training: next,
          rest:
            saved.mealSnapshot?.rest != null
              ? saved.mealSnapshot.rest
              : liveRestTotals
                ? cloneMacros(liveRestTotals)
                : null,
        },
      };
      return true;
    }

    async function ensureWeekMealSnapshots(weeks) {
      if (!liveTrainingTotals || liveTrainingTotals.calories <= 0) return false;

      let changed = false;
      weeks.forEach((week) => {
        const saved = roadmap.weeks[week.weekStart] || defaultWeekEntry();
        if (!needsMealSnapshot(week.weekStart, saved)) return;

        roadmap.weeks[week.weekStart] = {
          ...saved,
          mealSnapshot: {
            capturedAt: week.weekStart,
            training: cloneMacros(liveTrainingTotals),
            rest: liveRestTotals ? cloneMacros(liveRestTotals) : null,
          },
        };
        changed = true;
      });

      if (!changed) return false;
      return saveRoadmap(true);
    }

    function trainingDaysCell(week) {
      return (
        '<input type="number" class="input roadmap-training-days" min="0" max="7" step="1" data-week-start="' +
        escapeHtml(week.weekStart) +
        '" value="' +
        week.trainingDays +
        '" aria-label="Training days per week" />'
      );
    }

    function phaseSelectHtml(weekStart, phase) {
      const cls = phase === PHASE_GAIN ? "roadmap-phase-select--gain" : "roadmap-phase-select--fat";
      return (
        '<select class="input roadmap-phase-select ' +
        cls +
        '" data-week-start="' +
        escapeHtml(weekStart) +
        '">' +
        '<option value="fat_loss"' +
        (phase === PHASE_FAT ? " selected" : "") +
        ">FAT LOSS</option>" +
        '<option value="muscle_gain"' +
        (phase === PHASE_GAIN ? " selected" : "") +
        ">MUSCLE GAIN</option></select>"
      );
    }

    function macroCells(totals, empty) {
      if (empty || !totals) return "<td>—</td><td>—</td><td>—</td><td>—</td>";
      return (
        "<td>" +
        roundMacro(totals.carbs) +
        "</td><td>" +
        roundMacro(totals.protein) +
        "</td><td>" +
        roundMacro(totals.fat) +
        "</td><td>" +
        roundCals(totals.calories) +
        "</td>"
      );
    }

    function computeAll(weeks) {
      let prevWeight = null;

      return weeks.map((week) => {
        const saved = roadmap.weeks[week.weekStart] || {};
        const snap = saved.mealSnapshot || week.mealSnapshot;
        const trainingMacros = snap?.training || null;
        const restMacros = snap?.rest || null;
        const restEmpty = !restMacros;

        const trainingDays = week.trainingDays;
        const restDays = 7 - trainingDays;

        const targets = resolveTargetsForWeek(week.weekStart, saved);
        const avgWeight = averageWeightForWeek(entriesByDate, week.weekStart);
        const changeText = formatChangeSinceLastWeek(avgWeight, prevWeight);
        const trendClass = weightTrendClass(week.phase, avgWeight, prevWeight);
        if (avgWeight != null) prevWeight = avgWeight;

        const weeklyCals = trainingMacros
          ? weeklyCalories(
              trainingMacros.calories,
              restMacros ? restMacros.calories : null,
              trainingDays,
              restDays
            )
          : null;

        return {
          avgWeight,
          changeText,
          trendClass,
          trainingMacros,
          restMacros,
          restEmpty,
          weeklyCals,
          stepsLabel: formatStepsValue(targets?.stepsTarget),
          cardioLabel: formatCardioTarget(targets),
          trainingDays,
          restDays,
          mealCaptured: snap?.updatedAt
            ? formatDateUk(snap.updatedAt)
            : snap?.capturedAt
              ? formatDateUk(snap.capturedAt)
              : null,
        };
      });
    }

    function renderTable(weeks, computed) {
      let html =
        '<table class="roadmap-table"><thead><tr>' +
        "<th>Months</th><th>Date</th><th>Week</th><th>Phase</th><th>BW (KG)</th><th>% Change</th>" +
        "<th>Rotation</th><th>Days</th><th>C</th><th>P</th><th>F</th><th>Cals</th>" +
        "<th>Weekly Cals</th><th>Daily Steps</th><th>Cardio</th><th>Notes</th>" +
        "</tr></thead><tbody>";

      weeks.forEach((week, idx) => {
        const c = computed[idx];
        const monthCell =
          week.weekNumber % 4 === 1
            ? '<td class="roadmap-month" rowspan="8">MONTH ' + monthNumber(week.weekNumber) + "</td>"
            : "";

        html += '<tr class="roadmap-row-training" data-week-start="' + escapeHtml(week.weekStart) + '">';
        html += monthCell;
        html +=
          '<td rowspan="2">' +
          escapeHtml(formatDateUk(week.weekStart)) +
          "</td><td rowspan=\"2\">" +
          week.weekNumber +
          '</td><td rowspan="2" class="roadmap-phase-cell">' +
          phaseSelectHtml(week.weekStart, week.phase) +
          '</td><td rowspan="2" class="' +
          c.trendClass +
          '">' +
          escapeHtml(formatWeightKg(c.avgWeight)) +
          '</td><td rowspan="2" class="' +
          c.trendClass +
          '">' +
          escapeHtml(c.changeText) +
          "</td><td>TRAINING</td><td>" +
          trainingDaysCell(week) +
          "</td>" +
          macroCells(c.trainingMacros, !c.trainingMacros) +
          '<td rowspan="2">' +
          (c.weeklyCals != null ? c.weeklyCals : "—") +
          '</td><td rowspan="2">' +
          escapeHtml(c.stepsLabel) +
          '</td><td rowspan="2">' +
          escapeHtml(c.cardioLabel) +
          '</td><td rowspan="2"><textarea class="textarea roadmap-notes" rows="2" maxlength="500" data-week-start="' +
          escapeHtml(week.weekStart) +
          '" placeholder="Notes">' +
          escapeHtml(week.notes) +
          "</textarea>" +
          (c.mealCaptured
            ? '<p class="roadmap-snapshot-hint muted-text">Meals updated ' + escapeHtml(c.mealCaptured) + "</p>"
            : "") +
          "</td></tr>";

        html += '<tr class="roadmap-row-rest" data-week-start="' + escapeHtml(week.weekStart) + '">';
        html += "<td>REST</td><td>" + (c.restDays != null ? c.restDays : "—") + "</td>";
        html += macroCells(c.restMacros, c.restEmpty);
        html += "</tr>";
      });

      html += "</tbody></table>";
      els.tableWrap.innerHTML = html;
    }

    function renderCards(weeks, computed) {
      els.cards.innerHTML = weeks
        .map((week, idx) => {
          const c = computed[idx];
          const trainingLine = c.trainingMacros
            ? "C " +
              roundMacro(c.trainingMacros.carbs) +
              " · P " +
              roundMacro(c.trainingMacros.protein) +
              " · F " +
              roundMacro(c.trainingMacros.fat) +
              " · " +
              roundCals(c.trainingMacros.calories) +
              " kcal"
            : "No meal snapshot yet — locks in when this week starts";
          const restLine = c.restEmpty
            ? "Rest day meals not set up yet"
            : "C " +
              roundMacro(c.restMacros.carbs) +
              " · P " +
              roundMacro(c.restMacros.protein) +
              " · F " +
              roundMacro(c.restMacros.fat) +
              " · " +
              roundCals(c.restMacros.calories) +
              " kcal";

          return (
            '<article class="roadmap-week-card" data-week-start="' +
            escapeHtml(week.weekStart) +
            '"><div class="roadmap-week-card-head"><div><strong>Week ' +
            week.weekNumber +
            "</strong> · " +
            escapeHtml(formatDateUk(week.weekStart)) +
            '</div><span class="roadmap-month-pill">Month ' +
            monthNumber(week.weekNumber) +
            '</span></div><div class="field"><span class="label">Phase</span>' +
            phaseSelectHtml(week.weekStart, week.phase) +
            '</div><div class="roadmap-card-metrics"><div><span class="label">BW (avg)</span><span class="' +
            c.trendClass +
            '">' +
            escapeHtml(formatWeightKg(c.avgWeight)) +
            '</span></div><div><span class="label">Change</span><span class="' +
            c.trendClass +
            '">' +
            escapeHtml(c.changeText) +
            '</span></div><div><span class="label">Weekly cals</span><span>' +
            (c.weeklyCals != null ? c.weeklyCals : "—") +
            '</span></div><div><span class="label">Daily steps</span><span>' +
            escapeHtml(c.stepsLabel) +
            '</span></div><div><span class="label">Cardio target</span><span>' +
            escapeHtml(c.cardioLabel) +
            '</span></div></div><div class="roadmap-rotation-block"><div class="roadmap-rotation-title">Training</div><div class="field"><span class="label">Days / week</span>' +
            '<input type="number" class="input roadmap-training-days" min="0" max="7" data-week-start="' +
            escapeHtml(week.weekStart) +
            '" value="' +
            week.trainingDays +
            '" />' +
            '</div><div class="roadmap-macro-line">' +
            trainingLine +
            '</div></div><div class="roadmap-rotation-block"><div class="roadmap-rotation-title">Rest (' +
            (c.restDays != null ? c.restDays : "—") +
            ' days)</div><div class="roadmap-macro-line muted-text">' +
            restLine +
            '</div></div><div class="field"><span class="label">Notes</span><textarea class="textarea roadmap-notes" rows="3" maxlength="500" data-week-start="' +
            escapeHtml(week.weekStart) +
            '">' +
            escapeHtml(week.notes) +
            "</textarea></div></article>"
          );
        })
        .join("");
    }

    async function render() {
      roadmap.weeks = collectWeekOverrides();
      syncFromToolbar();
      let weeks = buildWeekList(roadmap);
      await ensureWeekMealSnapshots(weeks);
      await ensureWeekTargetsSnapshots(weeks);
      weeks = buildWeekList(roadmap);
      const computed = computeAll(weeks);
      renderTable(weeks, computed);
      renderCards(weeks, computed);
    }

    function onFieldEdit(e) {
      const t = e.target;
      if (
        !t.matches(".roadmap-phase-select") &&
        !t.matches(".roadmap-training-days") &&
        !t.matches(".roadmap-notes")
      ) {
        return;
      }
      applyFieldEdit(t);
      if (t.matches(".roadmap-phase-select")) {
        t.classList.remove("roadmap-phase-select--fat", "roadmap-phase-select--gain");
        t.classList.add(t.value === PHASE_GAIN ? "roadmap-phase-select--gain" : "roadmap-phase-select--fat");
      }
      if (t.matches(".roadmap-training-days") || t.matches(".roadmap-phase-select")) {
        render();
      }
      scheduleSave();
    }

    function wire() {
      els.startDate.addEventListener("change", () => {
        syncFromToolbar();
        render();
        scheduleSave();
      });
      els.weekCount.addEventListener("change", () => {
        syncFromToolbar();
        render();
        scheduleSave();
      });
      els.tableWrap.addEventListener("change", onFieldEdit);
      els.tableWrap.addEventListener("input", onFieldEdit);
      els.cards.addEventListener("change", onFieldEdit);
      els.cards.addEventListener("input", onFieldEdit);
    }

    async function load() {
      setHint("Loading…");
      try {
        const [roadmapRes, logRes, mealsRes, ingRes, targetsRes] = await Promise.all([
          options.apiFetch("./api/coaching-roadmap.php", { method: "GET" }),
          options.apiFetch("./api/daily-log.php", { method: "GET" }),
          options.apiFetch("./api/training-day-meals.php", { method: "GET" }),
          options.apiFetch("./api/ingredients.php", { method: "GET" }),
          options.apiFetch("./api/cardio-targets.php", { method: "GET" }),
        ]);
        const t = targetsRes.targets || {};
        liveCardioTargets = {
          stepsTarget: Number(t.stepsTarget) || 10000,
          cardioCalories: Number(t.cardioCalories) || 200,
          cardioSessions: Number(t.cardioSessions) || 4,
        };
        roadmap = roadmapRes.roadmap || roadmap;
        els.startDate.value = roadmap.startDate;
        els.weekCount.value = String(roadmap.weekCount || 52);
        entriesByDate = {};
        (logRes.entries || []).forEach((e) => {
          if (e && e.date) entriesByDate[String(e.date).slice(0, 10)] = e;
        });
        const catalog = ingRes.ingredients || [];
        const totals = MealMacros.dailyTotalsFromMeals(mealsRes.meals, catalog);
        liveTrainingTotals = totals.calories > 0 ? totals : null;

        liveRestTotals = null;
        try {
          const restRes = await options.apiFetch("./api/rest-day-meals.php", { method: "GET" });
          const restTotals = MealMacros.dailyTotalsFromMeals(restRes.meals, catalog);
          if (restTotals.calories > 0) liveRestTotals = restTotals;
        } catch (_) {
          liveRestTotals = null;
        }

        let synced = false;
        if (syncCurrentWeekTrainingFromLive()) synced = true;
        if (syncCurrentWeekTargetsFromLive()) synced = true;
        if (synced) await saveRoadmap(true);

        await render();
        setHint("");
      } catch (err) {
        setHint(err.message || "Could not load roadmap.", true);
      }
    }

    wire();
    load();
  }

  global.CoachingRoadmap = { CoachingRoadmapApp };
})(window);
