import type { DragEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../types/clientApp";

export const MODULE_DRAG_MIME = "application/x-yourpt-module-key";

export type ModuleDropZone = "before" | "after" | "pair";

/** Persists through dragend → drop (React state is cleared too early otherwise). */
let activeDragKey: ClientAppModuleKey | null = null;
let dropHandledThisSession = false;

export function getActiveDragKey(): ClientAppModuleKey | null {
  return activeDragKey;
}

export function clearActiveDragKey(): void {
  activeDragKey = null;
}

export function beginModuleDragSession(key: ClientAppModuleKey): void {
  activeDragKey = key;
  dropHandledThisSession = false;
}

export function markModuleDropHandled(): void {
  dropHandledThisSession = true;
}

export function wasModuleDropHandled(): boolean {
  return dropHandledThisSession;
}

export function setModuleDragData(e: DragEvent, key: ClientAppModuleKey): void {
  beginModuleDragSession(key);
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData(MODULE_DRAG_MIME, key);
  e.dataTransfer.setData("text/plain", key);
  if (e.dataTransfer.setDragImage) {
    const row = (e.currentTarget as HTMLElement).closest(".client-app-module-row-wrap, .client-app-module-row");
    if (row instanceof HTMLElement) {
      e.dataTransfer.setDragImage(row, 24, 24);
    }
  }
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
  if (a.nestedIn || b.nestedIn) return false;
  if (a.tabBarOrder != null || b.tabBarOrder != null) return false;
  if (a.rowGroup || b.rowGroup) return false;
  if (a.sectionId !== b.sectionId) return false;
  return true;
}

export function allowModuleDrop(e: DragEvent): void {
  e.preventDefault();
  e.stopPropagation();
  e.dataTransfer.dropEffect = "move";
}

/** Left/right halves reorder; bottom edge pairs side-by-side (horizontal header bar). */
export function detectHorizontalDropZone(
  e: DragEvent,
  rowEl: HTMLElement,
  allowPair: boolean
): ModuleDropZone {
  const rect = rowEl.getBoundingClientRect();
  const relX = (e.clientX - rect.left) / Math.max(rect.width, 1);
  const relY = (e.clientY - rect.top) / Math.max(rect.height, 1);

  if (allowPair && relY >= 0.62) {
    return "pair";
  }
  return relX < 0.5 ? "before" : "after";
}
/** Top/bottom halves reorder; right edge pairs side-by-side. */
export function detectModuleDropZone(
  e: DragEvent,
  rowEl: HTMLElement,
  allowPair: boolean
): ModuleDropZone {
  const rect = rowEl.getBoundingClientRect();
  const relX = (e.clientX - rect.left) / Math.max(rect.width, 1);
  const relY = (e.clientY - rect.top) / Math.max(rect.height, 1);

  if (allowPair && relX >= 0.58) {
    return "pair";
  }
  return relY < 0.5 ? "before" : "after";
}

export function scheduleDragSessionEnd(onEnd: () => void): void {
  window.setTimeout(() => {
    if (!dropHandledThisSession) {
      onEnd();
    }
    dropHandledThisSession = false;
  }, 120);
}
