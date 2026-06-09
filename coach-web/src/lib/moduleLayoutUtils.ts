import type {
  ClientAppModule,
  ClientAppModuleKey,
  ClientAppSection,
  CoachClientAppConfig,
} from "../types/clientApp";

export function sortModules(modules: ClientAppModule[]): ClientAppModule[] {
  return [...modules].sort((a, b) => a.order - b.order);
}

export function modulesForSection(
  modules: ClientAppModule[],
  sectionId: string,
  enabled = true
): ClientAppModule[] {
  return sortModules(modules).filter(
    (m) =>
      m.key !== "daily_checkin" &&
      m.enabled === enabled &&
      m.sectionId === sectionId
  );
}

export function hiddenModules(modules: ClientAppModule[]): ClientAppModule[] {
  return sortModules(modules).filter((m) => !m.enabled && m.key !== "daily_checkin");
}

/** Keep daily check-in first, then visible modules by section order, then hidden. */
export function normalizeModuleOrders(
  modules: ClientAppModule[],
  sections: ClientAppSection[]
): ClientAppModule[] {
  const byKey = new Map(modules.map((m) => [m.key, m]));
  let order = 0;
  const next: ClientAppModule[] = [];

  const daily = byKey.get("daily_checkin");
  if (daily) {
    next.push({ ...daily, order: order++ });
    byKey.delete("daily_checkin");
  }

  for (const section of sections) {
    const inSection = sortModules(modules).filter(
      (m) => m.enabled && m.key !== "daily_checkin" && m.sectionId === section.id
    );
    for (const mod of inSection) {
      const row = byKey.get(mod.key);
      if (row) {
        next.push({ ...row, order: order++ });
        byKey.delete(mod.key);
      }
    }
  }

  const remaining = sortModules([...byKey.values()]).filter((m) => m.key !== "daily_checkin");
  for (const mod of remaining) {
    next.push({ ...mod, order: order++ });
  }

  return next;
}

export function renameSection(
  sections: ClientAppSection[],
  sectionId: string,
  title: string
): ClientAppSection[] {
  return sections.map((s) =>
    s.id === sectionId ? { ...s, title: title.trim().slice(0, 60) || s.title } : s
  );
}

export function addSection(sections: ClientAppSection[]): ClientAppSection[] {
  const id = `section-${Date.now().toString(36)}`;
  return [...sections, { id, title: "New category" }];
}

export function removeSection(
  config: CoachClientAppConfig,
  sectionId: string
): CoachClientAppConfig {
  if (config.sections.length <= 1) return config;
  const fallbackId = config.sections.find((s) => s.id !== sectionId)?.id;
  if (!fallbackId) return config;

  const sections = config.sections.filter((s) => s.id !== sectionId);
  const modules = config.modules.map((m) =>
    m.sectionId === sectionId ? { ...m, sectionId: fallbackId } : m
  );
  return {
    ...config,
    sections,
    modules: normalizeModuleOrders(modules, sections),
  };
}

export function moveModuleToSection(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey,
  sectionId: string,
  indexInSection: number,
  enabled = true
): ClientAppModule[] {
  const list = modules.map((m) =>
    m.key === key ? { ...m, enabled, sectionId } : m
  );
  const targetMods = modulesForSection(list, sectionId, true).filter((m) => m.key !== key);
  const moving = list.find((m) => m.key === key);
  if (!moving) return modules;

  const item = { ...moving, enabled: true, sectionId };
  targetMods.splice(Math.max(0, Math.min(indexInSection, targetMods.length)), 0, item);

  const orderInSection = new Map(targetMods.map((m, i) => [m.key, i]));
  const patched = list.map((m) => {
    if (m.key === key) return item;
    if (m.sectionId === sectionId && m.enabled && m.key !== "daily_checkin") {
      const idx = orderInSection.get(m.key);
      if (idx != null) return { ...m, order: idx };
    }
    return m;
  });

  return normalizeModuleOrders(patched, sections);
}

export function moveModuleWithinSection(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey,
  direction: "up" | "down"
): ClientAppModule[] {
  const mod = modules.find((m) => m.key === key);
  if (!mod || !mod.enabled || mod.key === "daily_checkin") return modules;

  const sectionMods = modulesForSection(modules, mod.sectionId, true);
  const index = sectionMods.findIndex((m) => m.key === key);
  if (index < 0) return modules;
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= sectionMods.length) return modules;

  const a = sectionMods[index];
  const b = sectionMods[swapIndex];
  const patched = modules.map((m) => {
    if (m.key === a.key) return { ...m, order: b.order };
    if (m.key === b.key) return { ...m, order: a.order };
    return m;
  });

  return normalizeModuleOrders(patched, sections);
}

export function hideModule(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey
): ClientAppModule[] {
  const patched = modules.map((m) => (m.key === key ? { ...m, enabled: false } : m));
  return normalizeModuleOrders(patched, sections);
}

export function showModuleInSection(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey,
  sectionId: string
): ClientAppModule[] {
  return moveModuleToSection(modules, sections, key, sectionId, modulesForSection(modules, sectionId, true).length, true);
}

export function moveHiddenModule(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey,
  direction: "up" | "down"
): ClientAppModule[] {
  const hidden = hiddenModules(modules);
  const index = hidden.findIndex((m) => m.key === key);
  if (index < 0) return modules;
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= hidden.length) return modules;

  const a = hidden[index];
  const b = hidden[swapIndex];
  const patched = modules.map((m) => {
    if (m.key === a.key) return { ...m, order: b.order };
    if (m.key === b.key) return { ...m, order: a.order };
    return m;
  });
  return normalizeModuleOrders(patched, sections);
}
