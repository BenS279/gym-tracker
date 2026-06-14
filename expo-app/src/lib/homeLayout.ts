import type { ClientAppModule, ClientAppModuleKey } from "./clientAppConfig";
import { moduleUsesHalfWidth, sortClientAppModules } from "./clientAppConfig";

export type HomeLayoutItem =
  | { type: "full"; mod: ClientAppModule }
  | { type: "half-row"; mods: [ClientAppModule] | [ClientAppModule, ClientAppModule] };

function pushHalfRow(
  items: HomeLayoutItem[],
  buffer: ClientAppModule[]
): ClientAppModule[] {
  if (buffer.length === 1) {
    items.push({ type: "half-row", mods: [buffer[0]] });
  } else if (buffer.length >= 2) {
    items.push({ type: "half-row", mods: [buffer[0], buffer[1]] });
  }
  return [];
}

export function layoutSectionModules(modules: ClientAppModule[]): HomeLayoutItem[] {
  const sectionMods = sortClientAppModules(modules);
  const items: HomeLayoutItem[] = [];
  const used = new Set<ClientAppModuleKey>();
  let halfBuffer: ClientAppModule[] = [];

  const flushHalfBuffer = () => {
    halfBuffer = pushHalfRow(items, halfBuffer);
  };

  for (const mod of sectionMods) {
    if (used.has(mod.key)) continue;

    if (mod.rowGroup) {
      const partner = sectionMods.find(
        (m) => m.key !== mod.key && m.rowGroup === mod.rowGroup
      );
      if (partner) {
        flushHalfBuffer();
        items.push({ type: "half-row", mods: [mod, partner] });
        used.add(mod.key);
        used.add(partner.key);
        continue;
      }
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
    items.push({ type: "full", mod });
    used.add(mod.key);
  }

  flushHalfBuffer();
  return items;
}
