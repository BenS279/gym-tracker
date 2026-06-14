import type { DragEvent, MouseEvent } from "react";
import type { HeaderElement, HeaderElementKey } from "../../types/clientApp";
import { HEADER_ELEMENT_DEFS } from "../../lib/headerLayoutUtils";
import {
  allowModuleDrop,
  detectModuleDropZone,
  type ModuleDropZone,
} from "../../lib/moduleDragUtils";
import { ModuleIcon } from "./ModuleIcon";

const HEADER_DRAG_MIME = "application/x-yourpt-header-key";

let activeHeaderDragKey: HeaderElementKey | null = null;

export function setHeaderDragData(e: DragEvent, key: HeaderElementKey): void {
  activeHeaderDragKey = key;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData(HEADER_DRAG_MIME, key);
  e.dataTransfer.setData("text/plain", key);
}

export function readHeaderDragKey(e?: DragEvent | null): HeaderElementKey | null {
  if (activeHeaderDragKey) return activeHeaderDragKey;
  if (!e) return null;
  const key = e.dataTransfer.getData(HEADER_DRAG_MIME) || e.dataTransfer.getData("text/plain");
  return key === "logo" || key === "title" || key === "notifications" || key === "settings"
    ? key
    : null;
}

export function clearHeaderDragKey(): void {
  activeHeaderDragKey = null;
}

type HeaderElementRowProps = {
  el: HeaderElement;
  selected: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSelect: () => void;
  onDragStart: (e: DragEvent) => void;
  onDragEnd?: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onHide?: () => void;
  onShow?: () => void;
  paired?: boolean;
  embedded?: boolean;
  isDragSource?: boolean;
  dropZone?: ModuleDropZone | null;
  allowPairDrop?: boolean;
  onDropZoneChange?: (zone: ModuleDropZone | null) => void;
  onDropRow?: (e: DragEvent, zone: ModuleDropZone) => void;
};

function stopDragFromButton(e: MouseEvent) {
  e.stopPropagation();
}

function alignLabel(align: HeaderElement["align"]): string {
  if (align === "center") return "Center";
  if (align === "end") return "Right";
  return "Left";
}

export function HeaderElementRow({
  el,
  selected,
  canMoveUp,
  canMoveDown,
  onSelect,
  onDragStart,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  onHide,
  onShow,
  paired = false,
  embedded = false,
  isDragSource = false,
  dropZone = null,
  allowPairDrop = false,
  onDropZoneChange,
  onDropRow,
}: HeaderElementRowProps) {
  const def = HEADER_ELEMENT_DEFS[el.key];

  const handleDragStart = (e: DragEvent) => {
    e.stopPropagation();
    setHeaderDragData(e, el.key);
    onDragStart(e);
  };

  const handleWrapDragOver = (e: DragEvent) => {
    if (isDragSource || !el.enabled) return;
    allowModuleDrop(e);
    const zone = detectModuleDropZone(e, e.currentTarget as HTMLElement, allowPairDrop);
    onDropZoneChange?.(zone);
  };

  const handleWrapDragLeave = (e: DragEvent) => {
    const related = e.relatedTarget as Node | null;
    if (related && e.currentTarget.contains(related)) return;
    onDropZoneChange?.(null);
  };

  const handleWrapDrop = (e: DragEvent) => {
    if (isDragSource) return;
    allowModuleDrop(e);
    const zone = detectModuleDropZone(e, e.currentTarget as HTMLElement, allowPairDrop);
    onDropRow?.(e, zone);
    onDropZoneChange?.(null);
  };

  const rowInner = (
    <>
      {!paired ? (
        <span className="client-app-drag" aria-hidden title="Drag to reorder or pair">
          ⋮⋮
        </span>
      ) : null}

      <div className="client-app-nav-card-preview header-element-preview">
        <span className="client-app-module-kind-badge">Header</span>
        <span className="client-app-module-layout-badge">{alignLabel(el.align)}</span>
        {el.moduleSize === "half" ? (
          <span className="client-app-module-size-badge">Half</span>
        ) : null}
        <div className="client-app-nav-icon header-element-icon">
          <ModuleIcon name={def.icon} size={20} />
        </div>
        <div className="client-app-nav-body">
          <span className="client-app-nav-title">{def.label}</span>
          <span className="client-app-nav-subtitle">{def.hint}</span>
        </div>
      </div>

      {!paired ? (
        <div className="client-app-module-actions" onMouseDown={stopDragFromButton}>
          <button
            type="button"
            className="btn btn-secondary btn-sm client-app-order-btn"
            disabled={!canMoveUp}
            aria-label={`Move ${def.label} up`}
            onClick={(e) => {
              e.stopPropagation();
              onMoveUp();
            }}
          >
            ↑
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm client-app-order-btn"
            disabled={!canMoveDown}
            aria-label={`Move ${def.label} down`}
            onClick={(e) => {
              e.stopPropagation();
              onMoveDown();
            }}
          >
            ↓
          </button>
          {onHide ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={(e) => {
                e.stopPropagation();
                onHide();
              }}
            >
              Hide
            </button>
          ) : null}
          {onShow ? (
            <button
              type="button"
              className="btn btn-sm"
              onClick={(e) => {
                e.stopPropagation();
                onShow();
              }}
            >
              Show
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );

  const rowClasses = [
    "client-app-module-row",
    "header-element-row",
    selected ? "selected" : "",
    !el.enabled ? "dimmed" : "",
    isDragSource ? "drag-source" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (embedded || paired) {
    const RowTag = embedded ? "div" : "li";
    return (
      <RowTag
        className={rowClasses}
        draggable={el.enabled && !paired}
        onDragStart={el.enabled && !paired ? handleDragStart : undefined}
        onDragEnd={onDragEnd}
        onClick={onSelect}
      >
        {rowInner}
      </RowTag>
    );
  }

  const wrapClasses = [
    "client-app-module-row-wrap",
    selected ? "selected" : "",
    dropZone === "before" ? "drop-before" : "",
    dropZone === "after" ? "drop-after" : "",
    dropZone === "pair" ? "drop-pair" : "",
    isDragSource ? "drag-source-wrap" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <li
      className={wrapClasses}
      onDragOver={handleWrapDragOver}
      onDragLeave={handleWrapDragLeave}
      onDrop={handleWrapDrop}
    >
      {dropZone === "before" ? (
        <div className="client-app-drop-line client-app-drop-line-before" aria-hidden />
      ) : null}

      {dropZone === "pair" ? (
        <div className="client-app-module-pair-drop-layout">
          <div
            className={rowClasses}
            draggable={el.enabled}
            onDragStart={handleDragStart}
            onDragEnd={onDragEnd}
            onClick={onSelect}
          >
            {rowInner}
          </div>
          <div className="client-app-module-drop-slot">
            <span className="client-app-module-drop-slot-label">Drop to pair side by side</span>
          </div>
        </div>
      ) : (
        <div
          className={rowClasses}
          draggable={el.enabled}
          onDragStart={handleDragStart}
          onDragEnd={onDragEnd}
          onClick={onSelect}
        >
          {rowInner}
        </div>
      )}

      {dropZone === "after" ? (
        <div className="client-app-drop-line client-app-drop-line-after" aria-hidden />
      ) : null}

      {!isDragSource && allowPairDrop && dropZone !== "pair" ? (
        <div className="client-app-pair-edge-hint" aria-hidden>
          Pair →
        </div>
      ) : null}
    </li>
  );
}
