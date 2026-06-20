import assert from "node:assert/strict";
import {
  defaultCoachClientAppConfig,
  sanitizeCoachClientAppConfig,
} from "./client-app-config.js";

const defaults = defaultCoachClientAppConfig();

function modulePayload(key: string, patch: Record<string, unknown> = {}) {
  const base = defaults.modules.find((m) => m.key === key);
  assert.ok(base);
  return { ...base, ...patch };
}

const withoutProgressTab = defaults.modules.map((mod) =>
  mod.key === "progress" ? { ...mod, tabBarOrder: null, sectionId: "weekly" } : mod
);

const sanitized = sanitizeCoachClientAppConfig({
  ...defaults,
  modules: withoutProgressTab,
});

const progress = sanitized.modules.find((m) => m.key === "progress");
assert.equal(progress?.tabBarOrder, null, "explicit null tabBarOrder must stay off the tab bar");

const tabKeys = sanitized.navigation.tabs.map((tab) => tab.key);
assert.equal(tabKeys.includes("progress"), false, "progress must not appear in navigation tabs");

console.log("client-app-config tests passed");
