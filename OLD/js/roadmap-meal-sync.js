(function (global) {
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

  function todayISO() {
    if (typeof global.DevDate !== "undefined") return global.DevDate.todayISO();
    return toISO(new Date());
  }

  /** Week key used by the coaching roadmap for the week that contains `dateIso`. */
  function weekStartForRoadmap(roadmapStartDate, dateIso) {
    const start = mondayOnOrBefore(parseISO(roadmapStartDate));
    const d = parseISO(dateIso || todayISO());
    if (d < start) return toISO(start);
    const msPerDay = 86400000;
    const days = Math.floor((d.getTime() - start.getTime()) / msPerDay);
    const weekIndex = Math.floor(days / 7);
    return toISO(addDays(start, weekIndex * 7));
  }

  function roundMacros(totals) {
    return {
      calories: Math.round(Number(totals.calories) || 0),
      protein: Math.round(Number(totals.protein) || 0),
      carbs: Math.round(Number(totals.carbs) || 0),
      fat: Math.round(Number(totals.fat) || 0),
    };
  }

  /**
   * After training day meals are saved, push macros into the coaching roadmap
   * for the program week that contains today.
   */
  async function syncTrainingMealsToRoadmap(apiFetch, meals, catalog) {
    if (typeof MealMacros === "undefined") {
      throw new Error("MealMacros helper is not loaded.");
    }

    const totals = MealMacros.dailyTotalsFromMeals(meals, catalog);
    if (totals.calories <= 0) {
      return { ok: false, reason: "no_macros" };
    }

    const data = await apiFetch("./api/coaching-roadmap.php", { method: "GET" });
    const roadmap = data.roadmap || {
      startDate: toISO(mondayOnOrBefore(new Date())),
      weekCount: 52,
      weeks: {},
    };

    const weekStart = weekStartForRoadmap(roadmap.startDate, todayISO());
    const today = todayISO();

    if (!roadmap.weeks || typeof roadmap.weeks !== "object") {
      roadmap.weeks = {};
    }

    const existing = roadmap.weeks[weekStart] || {
      phase: "fat_loss",
      trainingDays: 5,
      notes: "",
    };

    const prevSnap =
      existing.mealSnapshot && typeof existing.mealSnapshot === "object"
        ? existing.mealSnapshot
        : {};

    roadmap.weeks[weekStart] = {
      ...existing,
      mealSnapshot: {
        capturedAt: weekStart,
        updatedAt: today,
        training: roundMacros(totals),
        rest: prevSnap.rest != null ? prevSnap.rest : null,
      },
    };

    await apiFetch("./api/coaching-roadmap.php", {
      method: "POST",
      body: JSON.stringify(roadmap),
    });

    return { ok: true, weekStart, updatedAt: today };
  }

  async function syncCardioTargetsToRoadmap(apiFetch, targets) {
    const data = await apiFetch("./api/coaching-roadmap.php", { method: "GET" });
    const roadmap = data.roadmap || {
      startDate: toISO(mondayOnOrBefore(new Date())),
      weekCount: 52,
      weeks: {},
    };

    const weekStart = weekStartForRoadmap(roadmap.startDate, todayISO());
    const today = todayISO();
    const normalized = {
      stepsTarget: Math.max(0, Math.round(Number(targets.stepsTarget) || 0)),
      cardioCalories: Math.max(0, Math.round(Number(targets.cardioCalories) || 0)),
      cardioSessions: Math.max(0, Math.round(Number(targets.cardioSessions) || 0)),
    };

    if (!roadmap.weeks || typeof roadmap.weeks !== "object") {
      roadmap.weeks = {};
    }

    const existing = roadmap.weeks[weekStart] || {
      phase: "fat_loss",
      trainingDays: 5,
      notes: "",
    };

    roadmap.weeks[weekStart] = {
      ...existing,
      targetsSnapshot: {
        capturedAt: weekStart,
        updatedAt: today,
        ...normalized,
      },
    };

    await apiFetch("./api/coaching-roadmap.php", {
      method: "POST",
      body: JSON.stringify(roadmap),
    });

    return { ok: true, weekStart, updatedAt: today };
  }

  global.RoadmapMealSync = {
    weekStartForRoadmap,
    syncTrainingMealsToRoadmap,
    syncCardioTargetsToRoadmap,
  };
})(window);
