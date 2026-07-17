import type { CoachClient } from "./types/coach";
import type { CoachDashboardPayload } from "./types/dashboard";
import type { CoachCheckInSubmission } from "./types/dailyLog";
import type { Roadmap } from "./lib/roadmap/coachingRoadmap";
import type { MealPlanDay } from "./lib/nutrition/mealPlanDay";
import type {
  ExerciseSearchResult,
  ProgramDayDetail,
  ProgramDaySummary,
  WorkoutProgramSummary,
} from "./types/workout";
import type { FoodSearchHit } from "./lib/nutrition/foodSearch";
import type { IngredientCatalogItem } from "./lib/nutrition/mealMacros";
import type { CoachClientAppConfig } from "./types/clientApp";
import type { CoachEmailSettings, CoachEmailsPayload } from "./types/coachEmails";
import {
  getAccessToken,
  refreshAccessToken,
  restoreSession,
  setAccessToken,
} from "./lib/authSession";
import { notifyCoachBillingInactive, type CoachSubscriptionAccess } from "./lib/billingAccess";

const COACH_API_BASE = import.meta.env.VITE_COACH_API_BASE ?? "/api/coach";
const AUTH_API_BASE = "/api/auth";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export type AuthUserPayload = {
  id: string;
  username: string;
  displayName: string;
  role: string;
  coachCode?: string | null;
  email?: string | null;
  subscription?: CoachSubscriptionAccess | null;
};

export function getToken(): string | null {
  return getAccessToken();
}

export function setToken(token: string | null): void {
  setAccessToken(token);
}

function authFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${AUTH_API_BASE}${path}`, { ...init, credentials: "include" });
}

function gatewayErrorMessage(status: number): string | null {
  if (status === 502) {
    return "The API is temporarily unavailable (502). Try again in a moment.";
  }
  if (status === 503) {
    return "The API is temporarily unavailable (503). If this persists, run database migrations on the server.";
  }
  if (status === 504) {
    return "Save timed out (504). Try again without a large logo, or run: cd server && npm run db:migrate (migration 023).";
  }
  return null;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    const gateway = gatewayErrorMessage(res.status);
    throw new Error(
      gateway ?? `Unexpected response (${res.status}). Is the API running?`
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code =
      typeof data === "object" && data && "code" in data
        ? String((data as { code: string }).code)
        : undefined;
    const message =
      typeof data === "object" && data && "error" in data
        ? String((data as { error: string }).error)
        : `Request failed (${res.status})`;
    if (code === "COACH_BILLING_INACTIVE") {
      notifyCoachBillingInactive(message);
    }
    throw new ApiError(message, res.status, code);
  }
  return data as T;
}

export async function authLogin(username: string, password: string): Promise<{
  token: string;
  user: AuthUserPayload;
}> {
  const res = await authFetch("/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await parseJsonResponse<{
    token: string;
    user: AuthUserPayload;
  }>(res);
  if (data.user.role !== "coach" && data.user.role !== "admin") {
    throw new Error("Coach or admin account required.");
  }
  setAccessToken(data.token);
  return data;
}

export async function authMe(): Promise<{ user: AuthUserPayload }> {
  let token = getAccessToken() ?? (await restoreSession());
  if (!token) throw new Error("Not signed in.");
  let res = await authFetch("/me", {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    token = await refreshAccessToken();
    if (!token) throw new Error("Not signed in.");
    res = await authFetch("/me", {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    });
  }
  const data = await parseJsonResponse<{ user: AuthUserPayload }>(res);
  if (data.user.role !== "coach" && data.user.role !== "admin") {
    throw new Error("Coach or admin account required.");
  }
  return data;
}

type AuthProfileUser = AuthUserPayload;

export async function authUpdateProfile(input: {
  displayName?: string;
  email?: string;
}): Promise<{ user: AuthProfileUser }> {
  let token = getAccessToken() ?? (await restoreSession());
  if (!token) throw new Error("Not signed in.");
  let res = await authFetch("/me", {
    method: "PATCH",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  if (res.status === 401) {
    token = await refreshAccessToken();
    if (!token) throw new Error("Not signed in.");
    res = await authFetch("/me", {
      method: "PATCH",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
  }
  return parseJsonResponse<{ user: AuthProfileUser }>(res);
}

export async function authRegister(input: {
  username: string;
  email: string;
  password: string;
  displayName?: string;
  acceptTerms: boolean;
}): Promise<{
  token: string;
  user: { id: string; username: string; displayName: string; role: string; coachCode?: string | null };
  coachCode?: string | null;
}> {
  const res = await authFetch("/register", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      role: "coach",
      username: input.username,
      email: input.email,
      password: input.password,
      displayName: input.displayName,
      acceptTerms: input.acceptTerms,
    }),
  });
  const data = await parseJsonResponse<{
    token: string;
    user: { id: string; username: string; displayName: string; role: string; coachCode?: string | null };
    coachCode?: string | null;
  }>(res);
  if (data.user.role !== "coach") {
    throw new Error("Coach account required.");
  }
  setAccessToken(data.token);
  return data;
}

export async function authForgotPassword(email: string): Promise<{ message: string }> {
  const res = await authFetch("/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email }),
  });
  return parseJsonResponse<{ message: string }>(res);
}

export async function fetchSiteConfig(): Promise<{ coachSignupEnabled: boolean }> {
  const res = await fetch("/api/public/site-config", {
    headers: { Accept: "application/json" },
  });
  return parseJsonResponse<{ coachSignupEnabled: boolean }>(res);
}

export async function authResetPassword(token: string, newPassword: string): Promise<void> {
  const res = await authFetch("/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ token, newPassword }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { body?: unknown },
  retried = false
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.headers as Record<string, string>),
  };
  const token = getAccessToken() ?? (await restoreSession());
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: string | undefined;
  if (init?.body !== undefined && init.body !== null) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  }

  const res = await fetch(`${COACH_API_BASE}${path}`, {
    ...init,
    headers,
    body,
    credentials: "include",
  });

  if (res.status === 401 && !retried) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return apiFetch<T>(path, init, true);
  }

  return parseJsonResponse<T>(res);
}

export function fetchDashboard(): Promise<CoachDashboardPayload> {
  return apiFetch("/dashboard");
}

export function fetchCoachCheckIns(opts?: {
  days?: number;
  limit?: number;
}): Promise<{ submissions: CoachCheckInSubmission[] }> {
  const params = new URLSearchParams();
  if (opts?.days != null) params.set("days", String(opts.days));
  if (opts?.limit != null) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return apiFetch(`/check-ins${qs ? `?${qs}` : ""}`);
}

export function fetchClients(opts?: {
  attention?: boolean;
  q?: string;
  status?: CoachClient["linkStatus"];
}): Promise<{ clients: CoachClient[] }> {
  const params = new URLSearchParams();
  if (opts?.attention) params.set("attention", "1");
  if (opts?.q) params.set("q", opts.q);
  if (opts?.status) params.set("status", opts.status);
  const qs = params.toString();
  return apiFetch(`/clients${qs ? `?${qs}` : ""}`);
}

export function fetchClient(clientId: string): Promise<{ client: CoachClient }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}`);
}

export function fetchCoachBilling(): Promise<{
  billingLive: boolean;
  stripeConfigured: boolean;
  plan: {
    name: string;
    amountFormatted: string;
    interval: string;
    intervalLabel: string;
    checkoutSummary: string;
  } | null;
  payments: {
    lastPaymentAmount: string | null;
    lastPaymentDate: string | null;
    nextChargeDate: string | null;
  } | null;
  subscription: {
    status: string;
    statusLabel?: string;
    statusLine?: string;
    trialEndsAt: string | null;
    trialDaysRemaining?: number | null;
    trialCountdownText?: string | null;
    subscriptionRenewsAt: string | null;
    cancelAtPeriodEnd?: boolean;
    billingEnabled: boolean;
    hasStripeCustomer: boolean;
    hasStripeSubscription: boolean;
    accessAllowed: boolean;
    blockedReason: string | null;
    showTrialBanner?: boolean;
  };
}> {
  return apiFetch("/billing");
}

export function createCoachCheckout(returnPath?: string): Promise<{ url: string }> {
  return apiFetch("/billing/checkout", {
    method: "POST",
    body: returnPath ? { returnPath } : {},
  });
}

export function createCoachBillingPortal(returnPath?: string): Promise<{ url: string }> {
  return apiFetch("/billing/portal", {
    method: "POST",
    body: returnPath ? { returnPath } : {},
  });
}

export interface CoachConversation {
  clientId: string;
  clientName: string;
  clientUsername: string;
  avatarDataUrl: string | null;
  preview: string | null;
  lastMessageAt: string | null;
  timeLabel: string;
  unreadCount: number;
}

export interface CoachMessage {
  id: number;
  body: string;
  createdAt: string;
  isMine: boolean;
  senderName?: string;
  senderAvatarUrl?: string | null;
}

export function fetchMessageConversations(): Promise<{ conversations: CoachConversation[] }> {
  return apiFetch("/messages/conversations");
}

export async function fetchMessageUnreadTotal(): Promise<number> {
  const data = await fetchMessageConversations();
  return data.conversations.reduce((sum, c) => sum + (c.unreadCount ?? 0), 0);
}

export function fetchClientMessages(clientId: string): Promise<{
  clientName: string;
  coachAvatarUrl?: string | null;
  messages: CoachMessage[];
}> {
  return apiFetch(`/messages/${encodeURIComponent(clientId)}`);
}

export function sendClientMessage(
  clientId: string,
  body: string
): Promise<{ message: CoachMessage }> {
  return apiFetch(`/messages/${encodeURIComponent(clientId)}`, {
    method: "POST",
    body: { body },
  });
}

export function createClient(body: {
  username: string;
  displayName?: string;
  email?: string;
  password?: string;
  mustResetPassword?: boolean;
  coachManagesPlans?: boolean;
}): Promise<{
  client?: CoachClient;
  inviteSent?: boolean;
  inviteError?: string;
  linkRequestSent?: boolean;
  linkRequestError?: string;
  pendingApproval?: boolean;
}> {
  return apiFetch("/clients", { method: "POST", body });
}

export function fetchSelfCoachClientStatus(): Promise<{
  linked: boolean;
  coachManagesPlans: boolean;
  client: CoachClient | null;
}> {
  return apiFetch("/clients/self");
}

export function linkSelfAsCoachClient(body?: {
  coachManagesPlans?: boolean;
}): Promise<{ client: CoachClient; coachManagesPlans: boolean }> {
  return apiFetch("/clients/self", { method: "POST", body: body ?? {} });
}

export function unlinkSelfAsCoachClient(): Promise<{ ok: boolean }> {
  return apiFetch("/clients/self", { method: "DELETE" });
}

export function updateClientLinkStatus(
  clientId: string,
  status: CoachClient["linkStatus"]
): Promise<{ clientId: string; status: CoachClient["linkStatus"] }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/link-status`, {
    method: "PATCH",
    body: { status },
  });
}

function clientProgramsPath(clientId: string, query?: Record<string, string | number>) {
  const base = `/clients/${encodeURIComponent(clientId)}/workout-programs`;
  if (!query || Object.keys(query).length === 0) return base;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) params.set(k, String(v));
  return `${base}?${params}`;
}

export function fetchClientWorkoutPrograms(
  clientId: string
): Promise<{ programs: WorkoutProgramSummary[] }> {
  return apiFetch(clientProgramsPath(clientId));
}

export function fetchClientWorkoutProgram(
  clientId: string,
  programId: number,
  dayId?: number
): Promise<{
  program: WorkoutProgramSummary;
  days?: ProgramDaySummary[];
  day?: ProgramDayDetail;
}> {
  const q: Record<string, string | number> = { id: programId };
  if (dayId) q.dayId = dayId;
  return apiFetch(clientProgramsPath(clientId, q));
}

export async function loadClientProgramForEditor(clientId: string, programId: number) {
  const data = await fetchClientWorkoutProgram(clientId, programId);
  const daySummaries = data.days ?? [];
  const days: ProgramDayDetail[] = [];
  for (const d of daySummaries) {
    if (d.dayType === "rest") {
      days.push({ ...d, exercises: [] });
      continue;
    }
    const detail = await fetchClientWorkoutProgram(clientId, programId, d.id);
    days.push(detail.day ?? { ...d, exercises: [] });
  }
  return { program: data.program, days };
}

export function saveClientWorkoutProgram(
  clientId: string,
  body: Record<string, unknown>
): Promise<{ program: WorkoutProgramSummary; days: ProgramDaySummary[] }> {
  return apiFetch(clientProgramsPath(clientId), { method: "POST", body });
}

export function setClientActiveWorkoutProgram(
  clientId: string,
  programId: number
): Promise<{ ok: boolean; programId: number }> {
  return apiFetch(clientProgramsPath(clientId), {
    method: "POST",
    body: { action: "setActive", programId },
  });
}

export function deleteClientWorkoutProgram(
  clientId: string,
  programId: number
): Promise<{ ok: boolean; id: number }> {
  return apiFetch(`${clientProgramsPath(clientId)}?id=${programId}`, { method: "DELETE" });
}

export function searchClientExercises(
  clientId: string,
  q: string
): Promise<{ results: ExerciseSearchResult[] }> {
  const params = new URLSearchParams({ q });
  return apiFetch(
    `/clients/${encodeURIComponent(clientId)}/exercises/search?${params}`
  );
}

export function submitClientExercise(
  clientId: string,
  body: Record<string, unknown>
): Promise<{
  message?: string;
  exercise?: {
    id: number;
    name: string;
    muscleGroup: string;
    equipment: string | null;
    defaultNotes: string | null;
    isBodyweight: boolean;
  };
}> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/exercises/submit`, {
    method: "POST",
    body,
  });
}

export async function duplicateClientWorkoutProgram(
  clientId: string,
  sourceProgramId: number
): Promise<WorkoutProgramSummary> {
  const data = await loadClientProgramForEditor(clientId, sourceProgramId);
  const days = data.days.map((d, i) => {
    if (d.dayType === "rest") {
      return { name: d.name, dayType: "rest" as const, sortOrder: d.sortOrder ?? i, exercises: [] };
    }
    return {
      name: d.name,
      dayType: "workout" as const,
      sortOrder: d.sortOrder ?? i,
      exercises: d.exercises.map((ex, ei) => ({
        exerciseId: ex.exerciseId,
        restSeconds: ex.restSeconds,
        sortOrder: ei,
        notesTemplate: ex.notesTemplate,
        sets: ex.sets.map((s) => ({
          setNumber: s.setNumber,
          repMin: s.repMin,
          repMax: s.repMax,
        })),
      })),
    };
  });
  const saved = await saveClientWorkoutProgram(clientId, {
    name: `${data.program.name.trim()} (copy)`,
    description: data.program.description,
    isActive: false,
    days,
  });
  return saved.program;
}

export function sortWorkoutPrograms(programs: WorkoutProgramSummary[]): WorkoutProgramSummary[] {
  return [...programs].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}

function clientMealsPath(clientId: string, day: MealPlanDay) {
  const segment = day === "training" ? "training-day-meals" : "rest-day-meals";
  return `/clients/${encodeURIComponent(clientId)}/${segment}`;
}

export function fetchClientDayMeals(
  clientId: string,
  day: MealPlanDay
): Promise<{ meals: unknown }> {
  return apiFetch(clientMealsPath(clientId, day));
}

export function saveClientDayMeals(
  clientId: string,
  day: MealPlanDay,
  meals: unknown[]
): Promise<{ meals: unknown }> {
  return apiFetch(clientMealsPath(clientId, day), {
    method: "POST",
    body: { meals },
  });
}

export function fetchCoachMealTemplates(): Promise<{ templates: unknown }> {
  return apiFetch("/meal-templates");
}

export function saveCoachMealTemplate(body: {
  name?: string;
  meal: unknown;
}): Promise<{ template: unknown }> {
  return apiFetch("/meal-templates", {
    method: "POST",
    body,
  });
}

export function fetchCoachNutritionDayTemplates(): Promise<{ templates: unknown }> {
  return apiFetch("/nutrition-day-templates");
}

export function saveCoachNutritionDayTemplate(body: {
  name: string;
  planDay: "training" | "rest" | "any";
  meals: unknown[];
}): Promise<{ template: unknown }> {
  return apiFetch("/nutrition-day-templates", {
    method: "POST",
    body,
  });
}

export function fetchClientCoachingRoadmap(
  clientId: string
): Promise<{ roadmap: Roadmap }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/coaching-roadmap`);
}

export function saveClientCoachingRoadmap(
  clientId: string,
  roadmap: Roadmap
): Promise<{ roadmap: Roadmap }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/coaching-roadmap`, {
    method: "POST",
    body: roadmap,
  });
}

export function fetchClientIngredients(
  clientId: string
): Promise<{ ingredients: IngredientCatalogItem[] }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/ingredients`);
}

export function searchClientIngredients(
  clientId: string,
  q: string
): Promise<{ results: FoodSearchHit[] }> {
  const params = new URLSearchParams({ q });
  return apiFetch(
    `/clients/${encodeURIComponent(clientId)}/ingredients/search?${params}`
  );
}

export function fetchClientDailyLog(
  clientId: string
): Promise<{ entries: Array<Record<string, unknown>> }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/daily-log`);
}

export function fetchClientDailyNutritionLog(
  clientId: string
): Promise<{ entries: Array<Record<string, unknown>> }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/daily-nutrition-log`);
}

export function fetchClientCardioTargets(
  clientId: string
): Promise<{
  targets: { stepsTarget: number; cardioCalories: number; cardioSessions: number };
}> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/cardio-targets`);
}

export function fetchCoachClientAppConfig(): Promise<{ config: CoachClientAppConfig }> {
  return apiFetch("/client-app");
}

export function saveCoachClientAppConfig(
  config: CoachClientAppConfig
): Promise<{ config: CoachClientAppConfig }> {
  return apiFetch("/client-app", {
    method: "PUT",
    body: { config },
    signal: AbortSignal.timeout(45_000),
  });
}

export interface CoachPortalInfo {
  subdomain: string;
  status: "active" | "disabled";
  portalUrl: string;
}

export function fetchCoachPortal(): Promise<{
  portal: CoachPortalInfo | null;
  rootDomain: string;
}> {
  return apiFetch("/portal");
}

export function checkCoachPortalAvailability(
  slug: string
): Promise<{ subdomain: string; available: boolean; reason: string | null }> {
  return apiFetch(`/portal/check?slug=${encodeURIComponent(slug)}`);
}

export function saveCoachPortal(
  subdomain: string
): Promise<{ portal: CoachPortalInfo; rootDomain: string }> {
  return apiFetch("/portal", { method: "PUT", body: { subdomain } });
}

export function deleteCoachPortal(): Promise<{ ok: boolean }> {
  return apiFetch("/portal", { method: "DELETE" });
}

export function fetchCoachForms(): Promise<{
  daily: { fields: Array<Record<string, unknown>> };
  weekly: { fields: Array<Record<string, unknown>> };
  updatedAt: string | null;
}> {
  return apiFetch("/forms");
}

export function saveCoachDailyForm(body: {
  fields: Array<Record<string, unknown>>;
}): Promise<{ fields: Array<Record<string, unknown>> }> {
  return apiFetch("/forms/daily", { method: "POST", body });
}

export function saveCoachWeeklyForm(body: {
  fields: Array<Record<string, unknown>>;
}): Promise<{ fields: Array<Record<string, unknown>> }> {
  return apiFetch("/forms/weekly", { method: "POST", body });
}

export function fetchCoachEmails(): Promise<CoachEmailsPayload> {
  return apiFetch("/emails");
}

export function saveCoachEmails(settings: CoachEmailSettings): Promise<CoachEmailsPayload> {
  return apiFetch("/emails", { method: "PUT", body: { settings } });
}

export function fetchWeeklyCheckIns(opts?: {
  weeks?: number;
  limit?: number;
}): Promise<{
  submissions: Array<Record<string, unknown>>;
}> {
  const params = new URLSearchParams();
  if (opts?.weeks != null) params.set("weeks", String(opts.weeks));
  if (opts?.limit != null) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return apiFetch(`/weekly-check-ins${qs ? `?${qs}` : ""}`);
}

export function saveClientWeeklyCheckInDay(
  clientId: string,
  weeklyCheckInDay: number
): Promise<{ weeklyCheckInDay: number }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/weekly-check-ins/settings`, {
    method: "PATCH",
    body: { weeklyCheckInDay },
  });
}

export interface CheckInReminderSettings {
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
  weeklyReminderEnabled: boolean;
  weeklyReminderTime: string;
  weeklyCheckInDay: number;
}

export function fetchClientCheckInReminders(
  clientId: string
): Promise<{ settings: CheckInReminderSettings }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/check-in-reminders`);
}

export function saveClientCheckInReminders(
  clientId: string,
  body: Partial<CheckInReminderSettings> & {
    dailyReminderEnabled?: boolean;
    weeklyReminderEnabled?: boolean;
  }
): Promise<{ settings: CheckInReminderSettings }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/check-in-reminders`, {
    method: "PATCH",
    body,
  });
}

export function markWeeklyCheckInReviewed(
  clientId: string,
  weekStart: string
): Promise<{ entry: Record<string, unknown> }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/weekly-check-ins/review`, {
    method: "POST",
    body: { weekStart },
  });
}

export function fetchClientWeeklyCheckIns(
  clientId: string,
  opts?: { limit?: number }
): Promise<{
  submissions: Array<Record<string, unknown>>;
  weeklyCheckInDay: number;
}> {
  const params = new URLSearchParams();
  if (opts?.limit != null) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return apiFetch(
    `/clients/${encodeURIComponent(clientId)}/weekly-check-ins${qs ? `?${qs}` : ""}`
  );
}

export function saveClientCardioTargets(
  clientId: string,
  targets: { stepsTarget: number; cardioCalories: number; cardioSessions: number }
): Promise<{ targets: { stepsTarget: number; cardioCalories: number; cardioSessions: number } }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/cardio-targets`, {
    method: "POST",
    body: targets,
  });
}

export function fetchClientSupplements(
  clientId: string
): Promise<{ supplements: Array<{ name: string; dosage: string; whenToTake: string }> }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/supplements`);
}

export function saveClientSupplements(
  clientId: string,
  supplements: Array<{ name: string; dosage: string; whenToTake: string }>
): Promise<{ supplements: Array<{ name: string; dosage: string; whenToTake: string }> }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/supplements`, {
    method: "POST",
    body: { supplements },
  });
}

export function submitClientIngredient(
  clientId: string,
  body: Record<string, unknown>
): Promise<{ message?: string; ingredient?: unknown }> {
  return apiFetch(`/clients/${encodeURIComponent(clientId)}/ingredients/submit`, {
    method: "POST",
    body,
  });
}

export function fetchCoachChallenges(): Promise<{
  challenges: Array<{
    id: number;
    title: string;
    description: string | null;
    goalType: string;
    goalTarget: number;
    startDate: string;
    endDate: string;
    active: boolean;
    participantCount: number;
  }>;
}> {
  return apiFetch("/module-features/challenges");
}

export function createCoachChallenge(body: Record<string, unknown>): Promise<{ id: number }> {
  return apiFetch("/module-features/challenges", { method: "POST", body });
}

export function updateCoachChallenge(
  challengeId: number,
  body: Record<string, unknown>
): Promise<ReturnType<typeof fetchCoachChallenges>> {
  return apiFetch(`/module-features/challenges/${challengeId}`, { method: "PATCH", body });
}

export function deleteCoachChallenge(
  challengeId: number
): Promise<ReturnType<typeof fetchCoachChallenges>> {
  return apiFetch(`/module-features/challenges/${challengeId}`, { method: "DELETE" });
}

export function fetchCoachResources(): Promise<{
  resources: Array<{
    id: string;
    title: string;
    description: string | null;
    url: string;
    kind: "link" | "document";
  }>;
}> {
  return apiFetch("/module-features/resources");
}

export function saveCoachResources(
  resources: Array<{
    id: string;
    title: string;
    description: string | null;
    url: string;
    kind: "link" | "document";
  }>
): Promise<{
  resources: Array<{
    id: string;
    title: string;
    description: string | null;
    url: string;
    kind: "link" | "document";
  }>;
}> {
  return apiFetch("/module-features/resources", { method: "POST", body: { resources } });
}
