import type { ClientAppModule, ClientAppModuleKey } from "./clientAppConfig";
import { resolveModuleKind, sortClientAppModules } from "./clientAppConfig";

export type HomeLayoutItem =
  | { type: "single"; mod: ClientAppModule }
  | { type: "pair"; mods: [ClientAppModule, ClientAppModule] };

export function layoutSectionModules(modules: ClientAppModule[]): HomeLayoutItem[] {
  const sectionMods = sortClientAppModules(modules);
  const items: HomeLayoutItem[] = [];
  const used = new Set<ClientAppModuleKey>();

  for (const mod of sectionMods) {
    if (used.has(mod.key)) continue;
    if (mod.rowGroup && resolveModuleKind(mod) === "nav") {
      const partner = sectionMods.find(
        (m) => m.key !== mod.key && m.rowGroup === mod.rowGroup
      );
      if (partner) {
        items.push({ type: "pair", mods: [mod, partner] });
        used.add(mod.key);
        used.add(partner.key);
        continue;
      }
    }
    items.push({ type: "single", mod });
    used.add(mod.key);
  }

  return items;
}
