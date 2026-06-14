import type {
  ClientAppModule,
  ClientAppModuleKey,
  ClientAppSection,
  CoachClientAppConfig,
} from "../types/clientApp";
import { isWidgetModule } from "../types/clientApp";
import { canPairModules } from "./moduleDragUtils";

export const TAB_BAR_MAX = 5;

export function sortModules(modules: ClientAppModule[]): ClientAppModule[] {
  return [...modules].sort((a, b) => a.order - b.order);
}

export function tabBarModules(modules: ClientAppModule[]): ClientAppModule[] {
  return sortModules(modules)
    .filter((m) => m.enabled && m.kind === "nav" && m.tabBarOrder != null)
    .sort((a, b) => (a.tabBarOrder ?? 0) - (b.tabBarOrder ?? 0));
}

export function modulesForSection(
  modules: ClientAppModule[],
  sectionId: string,
  enabled = true
): ClientAppModule[] {
  return sortModules(modules).filter(
    (m) =>
      m.enabled === enabled &&
      m.sectionId === sectionId &&
      m.tabBarOrder == null &&
      m.nestedIn == null
  );
}

export function weeklyNestedInDaily(modules: ClientAppModule[]): ClientAppModule | null {
  const weekly = modules.find((m) => m.key === "weekly_check_in");
  if (!weekly?.enabled || weekly.nestedIn !== "daily_checkin") return null;
  const daily = modules.find((m) => m.key === "daily_checkin" && m.enabled);
  return daily ? weekly : null;
}

export function setWeeklyNestedInDaily(
  modules: ClientAppModule[],
  nested: boolean
): ClientAppModule[] {
  const daily = modules.find((m) => m.key === "daily_checkin" && m.enabled);
  return modules.map((mod) => {
    if (mod.key !== "weekly_check_in") return mod;
    if (!nested) {
      return { ...mod, nestedIn: null };
    }
    return {
      ...mod,
      enabled: true,
      nestedIn: "daily_checkin",
      sectionId: daily?.sectionId ?? mod.sectionId,
      tabBarOrder: null,
      rowGroup: null,
      kind: "widget",
      widgetDisplay: "minimal",
    };
  });
}

export function hiddenModules(modules: ClientAppModule[]): ClientAppModule[] {
  return sortModules(modules).filter((m) => !m.enabled);
}

/** Order modules by section list, then hidden. */
export function normalizeModuleOrders(
  modules: ClientAppModule[],
  sections: ClientAppSection[]
): ClientAppModule[] {
  const byKey = new Map(modules.map((m) => [m.key, m]));
  let order = 0;
  const next: ClientAppModule[] = [];

  for (const section of sections) {
    const inSection = sortModules(modules).filter(
      (m) => m.enabled && m.sectionId === section.id && m.tabBarOrder == null
    );
    for (const mod of inSection) {
      const row = byKey.get(mod.key);
      if (row) {
        next.push({ ...row, order: order++ });
        byKey.delete(mod.key);
      }
    }
  }

  const remaining = sortModules([...byKey.values()]);
  for (const mod of remaining) {
    next.push({ ...mod, order: order++ });
  }

  return next;
}

export type SectionLayoutItem =
  | { type: "single"; mod: ClientAppModule }
  | { type: "pair"; mods: [ClientAppModule, ClientAppModule] };

export function findRowGroupPartner(
  modules: ClientAppModule[],
  mod: ClientAppModule
): ClientAppModule | undefined {
  if (!mod.rowGroup) return undefined;
  return modules.find((m) => m.key !== mod.key && m.rowGroup === mod.rowGroup);
}

function moduleUsesHalfWidth(mod: ClientAppModule): boolean {
  return mod.moduleSize === "half";
}

function pushHalfLayoutPair(
  items: SectionLayoutItem[],
  buffer: ClientAppModule[]
): ClientAppModule[] {
  if (buffer.length === 1) {
    items.push({ type: "single", mod: buffer[0] });
  } else if (buffer.length >= 2) {
    items.push({ type: "pair", mods: [buffer[0], buffer[1]] });
  }
  return [];
}

export function layoutSectionModules(modules: ClientAppModule[]): SectionLayoutItem[] {
  const sectionMods = sortModules(modules);
  const items: SectionLayoutItem[] = [];
  const used = new Set<ClientAppModuleKey>();
  let halfBuffer: ClientAppModule[] = [];

  const flushHalfBuffer = () => {
    halfBuffer = pushHalfLayoutPair(items, halfBuffer);
  };

  for (const mod of sectionMods) {
    if (used.has(mod.key)) continue;

    const partner = findRowGroupPartner(sectionMods, mod);
    if (partner) {
      flushHalfBuffer();
      items.push({ type: "pair", mods: [mod, partner] });
      used.add(mod.key);
      used.add(partner.key);
      continue;
    }

    if (moduleUsesHalfWidth(mod)) {
      halfBuffer.push(mod);
      used.add(mod.key);
      if (halfBuffer.length >= 2) {
        flushHalfBuffer();
      }
      continue;
    }

    flushHalfBuffer();
    items.push({ type: "single", mod });
    used.add(mod.key);
  }

  flushHalfBuffer();
  return items;
}

export function moveSectionLayoutItem(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  sectionId: string,
  itemIndex: number,
  direction: "up" | "down"
): ClientAppModule[] {
  const sectionMods = modulesForSection(modules, sectionId, true);
  const items = layoutSectionModules(sectionMods);
  const swapIndex = direction === "up" ? itemIndex - 1 : itemIndex + 1;
  if (swapIndex < 0 || swapIndex >= items.length) return modules;

  const flattenItem = (item: SectionLayoutItem): ClientAppModuleKey[] =>
    item.type === "pair" ? [item.mods[0].key, item.mods[1].key] : [item.mod.key];

  const nextItems = [...items];
  [nextItems[itemIndex], nextItems[swapIndex]] = [nextItems[swapIndex], nextItems[itemIndex]];

  const nextKeys: ClientAppModuleKey[] = [];
  for (const item of nextItems) {
    nextKeys.push(...flattenItem(item));
  }

  const orderMap = new Map(nextKeys.map((key, index) => [key, index]));
  const patched = modules.map((m) => {
    if (m.sectionId !== sectionId || !m.enabled) return m;
    const idx = orderMap.get(m.key);
    return idx != null ? { ...m, order: idx } : m;
  });
  return normalizeModuleOrders(patched, sections);
}

function clearRowGroup(modules: ClientAppModule[], key: ClientAppModuleKey): ClientAppModule[] {
  const mod = modules.find((m) => m.key === key);
  if (!mod?.rowGroup) return modules;
  const groupId = mod.rowGroup;
  return modules.map((m) =>
    m.rowGroup === groupId
      ? {
          ...m,
          rowGroup: null,
          moduleSize: m.moduleSize === "half" ? "inherit" : m.moduleSize,
        }
      : m
  );
}

export function pairModules(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  sourceKey: ClientAppModuleKey,
  targetKey: ClientAppModuleKey
): ClientAppModule[] {
  if (sourceKey === targetKey) return modules;
  const source = modules.find((m) => m.key === sourceKey);
  const target = modules.find((m) => m.key === targetKey);
  if (!source || !target || !canPairModules(modules, sourceKey, targetKey)) return modules;

  const groupId = `row-${Date.now().toString(36)}`;
  let patched = clearRowGroup(modules, sourceKey);
  patched = clearRowGroup(patched, targetKey);
  patched = patched.map((m) =>
    m.key === sourceKey || m.key === targetKey
      ? { ...m, rowGroup: groupId, moduleSize: "half" }
      : m
  );

  const sectionId = target.sectionId;
  const ordered = modulesForSection(patched, sectionId, true).filter(
    (m) => m.key !== sourceKey
  );
  const targetIndex = ordered.findIndex((m) => m.key === targetKey);
  if (targetIndex < 0) return modules;

  const sourceMod = patched.find((m) => m.key === sourceKey);
  if (!sourceMod) return modules;
  ordered.splice(targetIndex + 1, 0, sourceMod);

  const orderMap = new Map(ordered.map((m, index) => [m.key, index]));
  patched = patched.map((m) => {
    if (m.sectionId !== sectionId || !m.enabled) return m;
    const idx = orderMap.get(m.key);
    return idx != null ? { ...m, order: idx } : m;
  });

  return normalizeModuleOrders(patched, sections);
}

export function unpairModule(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey
): ClientAppModule[] {
  const mod = modules.find((m) => m.key === key);
  if (!mod) return modules;

  let patched = clearRowGroup(modules, key);

  if (mod.moduleSize === "half") {
    const sectionMods = modulesForSection(patched, mod.sectionId, true);
    for (const item of layoutSectionModules(sectionMods)) {
      if (item.type !== "pair" || !item.mods.some((m) => m.key === key)) continue;
      const pairKeys = new Set(item.mods.map((m) => m.key));
      patched = patched.map((m) =>
        pairKeys.has(m.key)
          ? {
              ...m,
              rowGroup: null,
              moduleSize: m.moduleSize === "half" ? "inherit" : m.moduleSize,
            }
          : m
      );
      break;
    }
  }

  return normalizeModuleOrders(patched, sections);
}

export function renameSection(
  sections: ClientAppSection[],
  sectionId: string,
  title: string
): ClientAppSection[] {
  return sections.map((s) =>
    s.id === sectionId ? { ...s, title: title.slice(0, 60) } : s
  );
}

export function addSection(sections: ClientAppSection[]): ClientAppSection[] {
  const id = `section-${Date.now().toString(36)}`;
  return [...sections, { id, title: "New category" }];
}

export function moveSection(
  sections: ClientAppSection[],
  sectionId: string,
  direction: "up" | "down"
): ClientAppSection[] {
  const index = sections.findIndex((s) => s.id === sectionId);
  if (index < 0) return sections;
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= sections.length) return sections;
  const next = [...sections];
  [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  return next;
}

export function reorderSectionsByDrag(
  sections: ClientAppSection[],
  activeId: string,
  insertIndex: number
): ClientAppSection[] {
  const fromIndex = sections.findIndex((s) => s.id === activeId);
  if (fromIndex < 0) return sections;

  let toIndex = Math.max(0, Math.min(insertIndex, sections.length));
  if (fromIndex < toIndex) toIndex -= 1;
  if (toIndex === fromIndex) return sections;

  const next = [...sections];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item);
  return next;
}

export function reorderSectionsWithModules(
  config: CoachClientAppConfig,
  activeId: string,
  insertIndex: number
): CoachClientAppConfig {
  const sections = reorderSectionsByDrag(config.sections, activeId, insertIndex);
  return {
    ...config,
    sections,
    modules: normalizeModuleOrders(config.modules, sections),
  };
}

export function moveSectionWithModules(
  config: CoachClientAppConfig,
  sectionId: string,
  direction: "up" | "down"
): CoachClientAppConfig {
  const sections = moveSection(config.sections, sectionId, direction);
  if (sections === config.sections) return config;
  return {
    ...config,
    sections,
    modules: normalizeModuleOrders(config.modules, sections),
  };
}

export function removeSection(
  config: CoachClientAppConfig,
  sectionId: string
): CoachClientAppConfig {
  if (config.sections.length <= 1) return config;
  const fallbackId = config.sections.find((s) => s.id !== sectionId)?.id;
  if (!fallbackId) return config;

  const sections = config.sections.filter((s) => s.id !== sectionId);
  const modules = config.modules.map((m) => {
    if (m.sectionId !== sectionId) return m;
    return { ...m, sectionId: fallbackId, rowGroup: null };
  });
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
  const moving = modules.find((m) => m.key === key);
  if (!moving) return modules;

  let patched = clearRowGroup(modules, key);
  patched = patched.map((m) =>
    m.key === key
      ? {
          ...m,
          enabled,
          sectionId,
          tabBarOrder: null,
          rowGroup: null,
        }
      : m
  );
  const targetMods = modulesForSection(patched, sectionId, true).filter((m) => m.key !== key);
  const item = patched.find((m) => m.key === key)!;
  targetMods.splice(Math.max(0, Math.min(indexInSection, targetMods.length)), 0, item);

  const orderInSection = new Map(targetMods.map((m, i) => [m.key, i]));
  patched = patched.map((m) => {
    if (m.key === key) return { ...item, order: orderInSection.get(key) ?? item.order };
    if (m.sectionId === sectionId && m.enabled) {
      const idx = orderInSection.get(m.key);
      if (idx != null) return { ...m, order: idx };
    }
    return m;
  });

  return normalizeModuleOrders(patched, sections);
}

function flattenLayoutItemKeys(item: SectionLayoutItem): ClientAppModuleKey[] {
  return item.type === "pair" ? [item.mods[0].key, item.mods[1].key] : [item.mod.key];
}

function findLayoutItemForKey(
  items: SectionLayoutItem[],
  key: ClientAppModuleKey
): { item: SectionLayoutItem; index: number } | null {
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (item.type === "pair") {
      if (item.mods.some((m) => m.key === key)) return { item, index };
    } else if (item.mod.key === key) {
      return { item, index };
    }
  }
  return null;
}

/** Move a module before/after another layout row (handles pairs correctly). */
export function moveModuleInSectionLayout(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  sourceKey: ClientAppModuleKey,
  sectionId: string,
  targetKey: ClientAppModuleKey,
  placement: "before" | "after"
): ClientAppModule[] {
  if (sourceKey === targetKey) return modules;

  let patched = clearRowGroup(modules, sourceKey);
  patched = patched.map((m) =>
    m.key === sourceKey
      ? { ...m, enabled: true, sectionId, tabBarOrder: null, rowGroup: null }
      : m
  );

  const sectionMods = modulesForSection(patched, sectionId, true);
  const items = layoutSectionModules(sectionMods);
  const target = findLayoutItemForKey(items, targetKey);
  if (!target) {
    return moveModuleToSection(patched, sections, sourceKey, sectionId, sectionMods.length, true);
  }

  let keys: ClientAppModuleKey[] = [];
  for (const item of items) {
    keys.push(...flattenLayoutItemKeys(item));
  }
  keys = keys.filter((k) => k !== sourceKey);

  const targetKeys = flattenLayoutItemKeys(target.item);
  const anchorKey = placement === "before" ? targetKeys[0] : targetKeys[targetKeys.length - 1];
  let insertAt = keys.indexOf(anchorKey);
  if (insertAt < 0) {
    return moveModuleToSection(patched, sections, sourceKey, sectionId, sectionMods.length, true);
  }
  if (placement === "after") insertAt += 1;
  keys.splice(insertAt, 0, sourceKey);

  const orderMap = new Map(keys.map((k, index) => [k, index]));
  patched = patched.map((m) => {
    if (m.sectionId !== sectionId || !m.enabled) return m;
    const idx = orderMap.get(m.key);
    return idx != null ? { ...m, order: idx } : m;
  });

  return normalizeModuleOrders(patched, sections);
}

/** Append module to the end of a section's layout list. */
export function appendModuleToSection(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  sourceKey: ClientAppModuleKey,
  sectionId: string
): ClientAppModule[] {
  const sectionMods = modulesForSection(modules, sectionId, true).filter((m) => m.key !== sourceKey);
  return moveModuleToSection(modules, sections, sourceKey, sectionId, sectionMods.length, true);
}

export function moveModuleWithinSection(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey,
  direction: "up" | "down"
): ClientAppModule[] {
  const mod = modules.find((m) => m.key === key);
  if (!mod || !mod.enabled) return modules;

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
  const mod = modules.find((m) => m.key === key);
  let patched = modules.map((m) =>
    m.key === key ? { ...m, enabled: false, rowGroup: null, tabBarOrder: null } : m
  );
  if (mod?.rowGroup) {
    patched = patched.map((m) =>
      m.rowGroup === mod.rowGroup ? { ...m, rowGroup: null } : m
    );
  }
  return normalizeModuleOrders(patched, sections);
}

export function showModuleInSection(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey,
  sectionId: string
): ClientAppModule[] {
  return moveModuleToSection(
    modules,
    sections,
    key,
    sectionId,
    modulesForSection(modules, sectionId, true).length,
    true
  );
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

function normalizeTabBarOrders(modules: ClientAppModule[]): ClientAppModule[] {
  const tabs = tabBarModules(modules);
  const orderMap = new Map(tabs.map((m, index) => [m.key, index]));
  return modules.map((m) => {
    if (m.tabBarOrder == null) return m;
    const next = orderMap.get(m.key);
    if (next == null) return { ...m, tabBarOrder: null };
    return { ...m, tabBarOrder: next };
  });
}

export function moveModuleToTabBar(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey,
  index: number
): ClientAppModule[] {
  const moving = modules.find((m) => m.key === key);
  if (!moving || isWidgetModule(moving)) return modules;

  const current = tabBarModules(modules);
  if (!current.some((m) => m.key === key) && current.length >= TAB_BAR_MAX) {
    return modules;
  }

  let patched = clearRowGroup(modules, key);
  const item = patched.find((m) => m.key === key);
  if (!item) return modules;

  const nextTabs = current.filter((m) => m.key !== key);
  nextTabs.splice(Math.max(0, Math.min(index, nextTabs.length)), 0, {
    ...item,
    enabled: true,
    tabBarOrder: index,
    rowGroup: null,
  });

  const orderMap = new Map(nextTabs.map((m, idx) => [m.key, idx]));
  patched = patched.map((m) => {
    const tabIndex = orderMap.get(m.key);
    if (tabIndex != null) {
      return { ...m, enabled: true, tabBarOrder: tabIndex, rowGroup: null };
    }
    if (m.tabBarOrder != null) {
      return { ...m, tabBarOrder: null, rowGroup: m.rowGroup };
    }
    return m;
  });

  patched = normalizeTabBarOrders(patched);
  return normalizeModuleOrders(patched, sections);
}

export function moveModuleWithinTabBar(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey,
  direction: "up" | "down"
): ClientAppModule[] {
  const tabs = tabBarModules(modules);
  const index = tabs.findIndex((m) => m.key === key);
  if (index < 0) return modules;
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= tabs.length) return modules;
  return moveModuleToTabBar(modules, sections, key, swapIndex);
}

export function removeModuleFromTabBar(
  modules: ClientAppModule[],
  sections: ClientAppSection[],
  key: ClientAppModuleKey,
  sectionId: string
): ClientAppModule[] {
  return moveModuleToSection(
    modules,
    sections,
    key,
    sectionId,
    modulesForSection(modules, sectionId, true).length,
    true
  );
}
