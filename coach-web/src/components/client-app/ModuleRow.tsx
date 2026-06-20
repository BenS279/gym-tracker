import type { CSSProperties, DragEvent, MouseEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../../types/clientApp";
import { isWidgetModule } from "../../types/clientApp";
import {
  allowModuleDrop,
  detectModuleDropZone,
  setModuleDragData,
  type ModuleDropZone,
} from "../../lib/moduleDragUtils";
import {
  NAV_ICON_BACKGROUNDS,
  NAV_ICON_COLORS,
  resolveNavIconColor,
} from "../../lib/clientAppNavColors";
import { ModuleIcon } from "./ModuleIcon";

type ModuleRowProps = {
  mod: ClientAppModule;
  selected: boolean;
  dimmed?: boolean;
  compact?: boolean;
  embedded?: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSelect: () => void;
  onDragStart: (e: DragEvent) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onHide?: () => void;
  onShow?: () => void;
  previewOnly?: boolean;
  /** Hides per-module reorder buttons when shown inside a side-by-side pair row. */
  paired?: boolean;
  nestBadge?: string;
  onDragEnd?: () => void;
  /** Drop target feedback */
  dropZone?: ModuleDropZone | null;
  allowPairDrop?: boolean;
  isDragSource?: boolean;
  onDropZoneChange?: (zone: ModuleDropZone | null) => void;
  onDropRow?: (e: DragEvent, zone: ModuleDropZone) => void;
};

function stopDragFromButton(e: MouseEvent) {
  e.stopPropagation();
}

export function ModuleRow({
  mod,
  selected,
  dimmed = false,
  compact = false,
  embedded = false,
  canMoveUp,
  canMoveDown,
  onSelect,
  onDragStart,
  onMoveUp,
  onMoveDown,
  onHide,
  onShow,
  previewOnly = false,
  paired = false,
  nestBadge,
  onDragEnd,
  dropZone = null,
  allowPairDrop = false,
  isDragSource = false,
  onDropZoneChange,
  onDropRow,
}: ModuleRowProps) {
  const widget = isWidgetModule(mod);
  const iconColor = resolveNavIconColor(mod.iconColor);
  const halfStackedWidgetButton =
    widget &&
    mod.widgetDisplay === "button" &&
    mod.moduleSize === "half" &&
    (mod.moduleLayout ?? "inherit") === "inherit";
  const iconStyle = {
    "--module-icon-color": NAV_ICON_COLORS[iconColor],
    "--module-icon-bg": NAV_ICON_BACKGROUNDS[iconColor],
  } as CSSProperties;

  const handleDragStart = (e: DragEvent) => {
    e.stopPropagation();
    setModuleDragData(e, mod.key);
    onDragStart(e);
  };

  const handleWrapDragOver = (e: DragEvent) => {
    if (isDragSource) return;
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
      {!previewOnly ? (
        <span className="client-app-drag" aria-hidden title="Drag to reorder or pair">
          ⋮⋮
        </span>
      ) : null}

      <div
        className={[
          "client-app-nav-card-preview",
          widget ? "widget-preview" : "",
          halfStackedWidgetButton ? "widget-button-half-stacked" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {widget ? (
          <span className="client-app-module-kind-badge">Widget</span>
        ) : null}
        {mod.widgetDisplay === "button" ? (
          <span className="client-app-module-layout-badge">Button</span>
        ) : null}
        {mod.widgetDisplay === "minimal" ? (
          <span className="client-app-module-layout-badge">Minimal</span>
        ) : null}
        {nestBadge ? (
          <span className="client-app-module-nest-badge">{nestBadge}</span>
        ) : null}
        {!widget && mod.moduleLayout && mod.moduleLayout !== "inherit" ? (
          <span className="client-app-module-layout-badge">
            {mod.moduleLayout.charAt(0).toUpperCase() + mod.moduleLayout.slice(1)}
          </span>
        ) : null}
        {mod.moduleSize && mod.moduleSize !== "inherit" ? (
          <span className="client-app-module-size-badge">
            {mod.moduleSize === "half"
              ? "Half width"
              : mod.moduleSize.charAt(0).toUpperCase() + mod.moduleSize.slice(1)}
          </span>
        ) : null}
        <div className="client-app-nav-icon">
          <ModuleIcon name={mod.icon} size={compact ? 20 : 24} />
        </div>
        <div className="client-app-nav-body">
          <span className="client-app-nav-title">{mod.label}</span>
          {mod.subtitle && !compact ? (
            <span className="client-app-nav-subtitle">{mod.subtitle}</span>
          ) : null}
        </div>
        {!widget ? (
          <span className="client-app-nav-chevron" aria-hidden>
            ›
          </span>
        ) : null}
      </div>

      {!previewOnly && !paired ? (
        <div className="client-app-module-actions" onMouseDown={stopDragFromButton}>
          <button
            type="button"
            className="btn btn-secondary btn-sm client-app-order-btn"
            disabled={!canMoveUp}
            aria-label={`Move ${mod.label} up`}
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
            aria-label={`Move ${mod.label} down`}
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
    selected ? "selected" : "",
    dimmed ? "dimmed" : "",
    compact ? "compact" : "",
    widget ? "widget-module" : "",
    isDragSource ? "drag-source" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (embedded || previewOnly) {
    const RowTag = embedded ? "div" : "li";
    return (
      <RowTag
        className={rowClasses}
        draggable={!previewOnly}
        onDragStart={previewOnly ? undefined : handleDragStart}
        onDragEnd={onDragEnd}
        onClick={onSelect}
        style={iconStyle}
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
            draggable
            onDragStart={handleDragStart}
            onDragEnd={onDragEnd}
            onClick={onSelect}
            style={iconStyle}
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
          draggable
          onDragStart={handleDragStart}
          onDragEnd={onDragEnd}
          onClick={onSelect}
          style={iconStyle}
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

export type { ClientAppModuleKey, ModuleDropZone };
