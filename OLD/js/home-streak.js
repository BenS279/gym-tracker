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

  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function hasValue(value) {
    return value != null && value !== "";
  }

  function isCustomFieldKey(key) {
    return /^custom_[a-z0-9]{6,16}$/.test(key);
  }

  function isMeaningfulCheckIn(entry) {
    if (!entry || !entry.date) return false;

    if (hasValue(entry.weightKg)) return true;
    if (hasValue(entry.steps)) return true;
    if (hasValue(entry.cardioCalories)) return true;
    if (entry.trainedToday != null) return true;
    if (hasValue(entry.dailyEnergy)) return true;
    if (hasValue(entry.offplanMeal) && String(entry.offplanMeal).trim() !== "") return true;
    if (hasValue(entry.notes) && String(entry.notes).trim() !== "") return true;

    return Object.keys(entry).some((key) => {
      if (!isCustomFieldKey(key)) return false;
      const value = entry[key];
      return value != null && value !== "";
    });
  }

  function normalizeEntryDate(entry) {
    if (!entry || entry.date == null) return null;
    const raw = String(entry.date).slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
  }

  function countsForStreak(entry) {
    if (!entry || !normalizeEntryDate(entry)) return false;
    if (entry.submittedAt != null && entry.submittedAt !== "") return true;
    return isMeaningfulCheckIn(entry);
  }

  function checkInDates(entries) {
    const set = new Set();
    (entries || []).forEach((entry) => {
      const date = normalizeEntryDate(entry);
      if (date && countsForStreak(entry)) {
        set.add(date);
      }
    });
    return set;
  }

  function resolveTodayDate() {
    if (global.DevDate && typeof global.DevDate.todayISO === "function") {
      return parseISO(global.DevDate.todayISO());
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }

  function computeStreak(entries) {
    const dates = checkInDates(entries);
    if (!dates.size) {
      return { streak: 0, checkedInToday: false };
    }

    const today = resolveTodayDate();
    const todayIso = toISO(today);
    const yesterdayIso = toISO(addDays(today, -1));
    const checkedInToday = dates.has(todayIso);

    let anchorIso = null;
    if (checkedInToday) {
      anchorIso = todayIso;
    } else if (dates.has(yesterdayIso)) {
      anchorIso = yesterdayIso;
    } else {
      return { streak: 0, checkedInToday: false };
    }

    let streak = 0;
    let cursor = parseISO(anchorIso);
    while (dates.has(toISO(cursor))) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }

    return { streak, checkedInToday };
  }

  function streakMessage(streak, checkedInToday) {
    if (streak <= 0) {
      return "Check in today to start your streak.";
    }
    if (!checkedInToday) {
      return "Check in today to keep your " + streak + "-day streak going.";
    }
    if (streak === 1) {
      return "You've checked in today. Come back tomorrow to build your streak.";
    }
    return (
      "You've checked in " +
      streak +
      " days in a row. Consistency is building results."
    );
  }

  function ringProgress(streak) {
    const goal = 7;
    if (streak <= 0) return 0;
    return Math.min(100, Math.round((Math.min(streak, goal) / goal) * 100));
  }

  global.HomeStreak = {
    isMeaningfulCheckIn,
    countsForStreak,
    computeStreak,
    streakMessage,
    ringProgress,
  };
})(window);
