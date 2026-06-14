import type { DragEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../types/clientApp";
import { isWidgetModule } from "../types/clientApp";

export const MODULE_DRAG_MIME = "application/x-yourpt-module-key";

/** Persists through dragend → drop (React state is cleared too early otherwise). */
let activeDragKey: ClientAppModuleKey | null = null;

export function getActiveDragKey(): ClientAppModuleKey | null {
  return activeDragKey;
}

export function clearActiveDragKey(): void {
  activeDragKey = null;
}

export function setModuleDragData(e: DragEvent, key: ClientAppModuleKey): void {
  activeDragKey = key;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData(MODULE_DRAG_MIME, key);
  e.dataTransfer.setData("text/plain", key);
}

export function readModuleDragKey(e?: DragEvent | null): ClientAppModuleKey | null {
  if (activeDragKey) return activeDragKey;
  if (!e) return null;
  const key = e.dataTransfer.getData(MODULE_DRAG_MIME) || e.dataTransfer.getData("text/plain");
  return key ? (key as ClientAppModuleKey) : null;
}

export function canPairModules(
  modules: ClientAppModule[],
  keyA: ClientAppModuleKey | null | undefined,
  keyB: ClientAppModuleKey | null | undefined
): boolean {
  if (!keyA || !keyB || keyA === keyB) return false;
  const a = modules.find((m) => m.key === keyA);
  const b = modules.find((m) => m.key === keyB);
  if (!a || !b || !a.enabled || !b.enabled) return false;
  if (isWidgetModule(a) || isWidgetModule(b)) return false;
  if (a.kind !== "nav" || b.kind !== "nav") return false;
  if (a.tabBarOrder != null || b.tabBarOrder != null) return false;
  if (a.rowGroup || b.rowGroup) return false;
  return a.sectionId === b.sectionId;
}

export function allowModuleDrop(e: DragEvent): void {
  e.preventDefault();
  e.stopPropagation();
  e.dataTransfer.dropEffect = "move";
}
