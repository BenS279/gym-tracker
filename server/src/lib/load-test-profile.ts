export type LoadTestHttpMethod = "GET" | "POST";

export interface LoadTestScenario {
  id: string;
  method: LoadTestHttpMethod;
  path: string;
  weight: number;
  requiresAuth: boolean;
  thinkMultiplier?: number;
  buildUrl?: (ctx: LoadTestScenarioContext) => string;
  buildBody?: (ctx: LoadTestScenarioContext) => unknown;
}

export interface LoadTestScenarioContext {
  today: string;
  workerId: number;
  pick: <T>(items: readonly T[]) => T;
  randomInt: (min: number, max: number) => number;
}

const FOOD_QUERIES = [
  "chicken",
  "rice",
  "egg",
  "oats",
  "banana",
  "salmon",
  "broccoli",
  "yogurt",
  "pasta",
  "protein",
  "avocado",
  "tuna",
] as const;

const EXERCISE_QUERIES = [
  "bench",
  "squat",
  "deadlift",
  "curl",
  "press",
  "row",
  "pull",
  "lateral",
  "leg",
  "calf",
] as const;

function ctxForWorker(workerId: number): LoadTestScenarioContext {
  const today = new Date().toISOString().slice(0, 10);
  return {
    today,
    workerId,
    pick: (items) => items[Math.floor(Math.random() * items.length)],
    randomInt: (min, max) => min + Math.floor(Math.random() * (max - min + 1)),
  };
}

/** Weighted mix modelled on a typical coached member app session. */
export const MEMBER_APP_LOAD_PROFILE: LoadTestScenario[] = [
  {
    id: "daily-log-today",
    method: "GET",
    path: "/daily-log.php",
    weight: 14,
    requiresAuth: true,
    buildUrl: (ctx) => `/daily-log.php?date=${ctx.today}`,
  },
  {
    id: "daily-nutrition-today",
    method: "GET",
    path: "/daily-nutrition-log.php",
    weight: 12,
    requiresAuth: true,
    buildUrl: (ctx) => `/daily-nutrition-log.php?date=${ctx.today}`,
  },
  {
    id: "food-search",
    method: "GET",
    path: "/ingredients.php/search",
    weight: 16,
    requiresAuth: true,
    thinkMultiplier: 1.15,
    buildUrl: (ctx) =>
      `/ingredients.php/search?q=${encodeURIComponent(ctx.pick(FOOD_QUERIES))}`,
  },
  {
    id: "client-app-config",
    method: "GET",
    path: "/client-app-config.php",
    weight: 8,
    requiresAuth: true,
  },
  {
    id: "workout-programs",
    method: "GET",
    path: "/workout-programs.php",
    weight: 9,
    requiresAuth: true,
  },
  {
    id: "workout-active-session",
    method: "GET",
    path: "/workout-sessions.php",
    weight: 7,
    requiresAuth: true,
    buildUrl: () => "/workout-sessions.php?active=1",
  },
  {
    id: "workout-recent-sessions",
    method: "GET",
    path: "/workout-sessions.php",
    weight: 5,
    requiresAuth: true,
    buildUrl: () => "/workout-sessions.php?limit=20",
  },
  {
    id: "workout-preferences",
    method: "GET",
    path: "/workout-preferences.php",
    weight: 5,
    requiresAuth: true,
  },
  {
    id: "daily-log-save-steps",
    method: "POST",
    path: "/daily-log.php",
    weight: 9,
    requiresAuth: true,
    buildUrl: (ctx) => `/daily-log.php?date=${ctx.today}`,
    buildBody: (ctx) => ({ steps: ctx.randomInt(3500, 14000) }),
  },
  {
    id: "nutrition-log-save",
    method: "POST",
    path: "/daily-nutrition-log.php",
    weight: 6,
    requiresAuth: true,
    buildUrl: (ctx) => `/daily-nutrition-log.php?date=${ctx.today}`,
    buildBody: (ctx) => ({
      targetPlan: ctx.workerId % 3 === 0 ? "rest" : "training",
      meals: [
        {
          name: "Breakfast",
          items: [],
        },
        {
          name: "Lunch",
          items: [],
        },
      ],
    }),
  },
  {
    id: "auth-ping",
    method: "POST",
    path: "/auth/ping",
    weight: 8,
    requiresAuth: true,
    buildBody: () => ({}),
  },
  {
    id: "notifications",
    method: "GET",
    path: "/notifications.php",
    weight: 6,
    requiresAuth: true,
  },
  {
    id: "messages",
    method: "GET",
    path: "/messages.php",
    weight: 5,
    requiresAuth: true,
  },
  {
    id: "training-meals",
    method: "GET",
    path: "/training-day-meals.php",
    weight: 5,
    requiresAuth: true,
  },
  {
    id: "rest-meals",
    method: "GET",
    path: "/rest-day-meals.php",
    weight: 5,
    requiresAuth: true,
  },
  {
    id: "check-in-form",
    method: "GET",
    path: "/check-in-form.php",
    weight: 4,
    requiresAuth: true,
  },
  {
    id: "theme",
    method: "GET",
    path: "/theme.php",
    weight: 3,
    requiresAuth: true,
  },
  {
    id: "supplements",
    method: "GET",
    path: "/supplements.php",
    weight: 3,
    requiresAuth: true,
  },
  {
    id: "coaching-roadmap",
    method: "GET",
    path: "/coaching-roadmap.php",
    weight: 3,
    requiresAuth: true,
  },
  {
    id: "cardio-targets",
    method: "GET",
    path: "/cardio-targets.php",
    weight: 3,
    requiresAuth: true,
  },
  {
    id: "exercise-search",
    method: "GET",
    path: "/exercises.php/search",
    weight: 4,
    requiresAuth: true,
    buildUrl: (ctx) =>
      `/exercises.php/search?q=${encodeURIComponent(ctx.pick(EXERCISE_QUERIES))}`,
  },
  {
    id: "weekly-check-in",
    method: "GET",
    path: "/weekly-check-in.php",
    weight: 3,
    requiresAuth: true,
  },
  {
    id: "weekly-check-in-form",
    method: "GET",
    path: "/weekly-check-in-form.php",
    weight: 2,
    requiresAuth: true,
  },
  {
    id: "auth-me",
    method: "GET",
    path: "/auth/me",
    weight: 3,
    requiresAuth: true,
  },
  {
    id: "ingredients-catalog",
    method: "GET",
    path: "/ingredients.php",
    weight: 4,
    requiresAuth: true,
    thinkMultiplier: 1.1,
  },
  {
    id: "health-probe",
    method: "GET",
    path: "/health",
    weight: 2,
    requiresAuth: false,
  },
];

const PUBLIC_FALLBACK: LoadTestScenario[] = [
  {
    id: "health",
    method: "GET",
    path: "/health",
    weight: 3,
    requiresAuth: false,
  },
  {
    id: "public-site-config",
    method: "GET",
    path: "/public/site-config",
    weight: 1,
    requiresAuth: false,
  },
];

export function loadTestProfileName(): string {
  return process.env.LOAD_TEST_PROFILE?.trim() || "member-app";
}

export function activeLoadTestScenarios(authAvailable: boolean): LoadTestScenario[] {
  if (!authAvailable) return PUBLIC_FALLBACK;
  const profile = loadTestProfileName();
  if (profile === "public" || profile === "light") return PUBLIC_FALLBACK;
  return MEMBER_APP_LOAD_PROFILE;
}

export function pickLoadTestScenario(
  workerId: number,
  authAvailable: boolean
): { scenario: LoadTestScenario; ctx: LoadTestScenarioContext; urlPath: string; body?: unknown } {
  const scenarios = activeLoadTestScenarios(authAvailable);
  const totalWeight = scenarios.reduce((sum, s) => sum + s.weight, 0);
  let roll = Math.random() * totalWeight;
  let scenario = scenarios[0];
  for (const candidate of scenarios) {
    roll -= candidate.weight;
    if (roll <= 0) {
      scenario = candidate;
      break;
    }
  }

  const ctx = ctxForWorker(workerId);
  const urlPath = scenario.buildUrl ? scenario.buildUrl(ctx) : scenario.path;
  const body = scenario.buildBody ? scenario.buildBody(ctx) : undefined;
  return { scenario, ctx, urlPath, body };
}

export function loadTestProfileSummary(authAvailable: boolean): {
  name: string;
  scenarioCount: number;
  authenticated: boolean;
  description: string;
} {
  const scenarios = activeLoadTestScenarios(authAvailable);
  return {
    name: loadTestProfileName(),
    scenarioCount: scenarios.length,
    authenticated: authAvailable,
    description: authAvailable
      ? "Member app mix: daily logs, nutrition, food search, workouts, messaging, and writes."
      : "Public routes only — configure LOAD_TEST_USER_PREFIX or LOAD_TEST_USERNAME for realistic DB load.",
  };
}
