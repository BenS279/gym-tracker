import type { CSSProperties, DragEvent, MouseEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../../types/clientApp";
import { isWidgetModule } from "../../types/clientApp";
import { allowModuleDrop, setModuleDragData } from "../../lib/moduleDragUtils";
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
  onDragOver?: (e: DragEvent) => void;
  onDrop?: (e: DragEvent) => void;
  showPairStrip?: boolean;
  pairStripActive?: boolean;
  pairDraggedLabel?: string;
  previewOnly?: boolean;
  nestBadge?: string;
  onPairDragEnter?: () => void;
  onPairDragLeave?: () => void;
  onPairDrop?: (e: DragEvent) => void;
  onPairClick?: (e: MouseEvent) => void;
  onDragEnd?: () => void;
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
  onDragOver,
  onDrop,
  showPairStrip = false,
  pairStripActive = false,
  pairDraggedLabel,
  onPairDrop,
  onPairClick,
  previewOnly = false,
  nestBadge,
  onPairDragEnter,
  onPairDragLeave,
  onDragEnd,
}: ModuleRowProps) {
  const widget = isWidgetModule(mod);
  const iconColor = resolveNavIconColor(mod.iconColor);
  const iconStyle = {
    "--module-icon-color": NAV_ICON_COLORS[iconColor],
    "--module-icon-bg": NAV_ICON_BACKGROUNDS[iconColor],
  } as CSSProperties;

  const handleDragStart = (e: DragEvent) => {
    e.stopPropagation();
    setModuleDragData(e, mod.key);
    onDragStart(e);
  };

  const handleDragOver = (e: DragEvent) => {
    allowModuleDrop(e);
    onDragOver?.(e);
  };

  const rowInner = (
    <>
      {!previewOnly ? (
        <span className="client-app-drag" aria-hidden title="Drag to reorder">
          ⋮⋮
        </span>
      ) : null}

      <div className={`client-app-nav-card-preview${widget ? " widget-preview" : ""}`}>
        {widget ? (
          <span className="client-app-module-kind-badge">Widget</span>
        ) : null}
        {nestBadge ? (
          <span className="client-app-module-nest-badge">{nestBadge}</span>
        ) : null}
        {!widget && mod.moduleLayout && mod.moduleLayout !== "inherit" ? (
          <span className="client-app-module-layout-badge">
            {mod.moduleLayout.charAt(0).toUpperCase() + mod.moduleLayout.slice(1)}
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

      {!previewOnly ? (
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

  if (embedded || previewOnly) {
    const RowTag = embedded ? "div" : "li";
    return (
      <RowTag
        className={[
          "client-app-module-row",
          selected ? "selected" : "",
          dimmed ? "dimmed" : "",
          compact ? "compact" : "",
          widget ? "widget-module" : "",
        ]
          .filter(Boolean)
          .join(" ")}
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

  return (
    <li
      className={[
        "client-app-module-row-wrap",
        showPairStrip ? "pairing-open" : "",
        selected ? "selected" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onDragOver={handleDragOver}
      onDrop={onDrop}
    >
      <div
        className={[
          "client-app-module-row",
          selected ? "selected" : "",
          dimmed ? "dimmed" : "",
          compact ? "compact" : "",
          widget ? "widget-module" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        draggable
        onDragStart={handleDragStart}
        onDragEnd={onDragEnd}
        onClick={onSelect}
        style={iconStyle}
      >
        {rowInner}
      </div>

      {showPairStrip ? (
        <div
          className={[
            "client-app-pair-strip",
            pairStripActive ? "active" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onDragEnter={(e) => {
            allowModuleDrop(e);
            onPairDragEnter?.();
          }}
          onDragLeave={(e) => {
            e.stopPropagation();
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            onPairDragLeave?.();
          }}
          onDragOver={(e) => {
            allowModuleDrop(e);
            onPairDragEnter?.();
          }}
          onDrop={(e) => {
            allowModuleDrop(e);
            onPairDrop?.(e);
          }}
        >
          <span className="client-app-pair-strip-text">
            Pair {pairDraggedLabel ? `"${pairDraggedLabel}"` : "module"} side by side with{" "}
            <strong>{mod.label}</strong>
          </span>
          <button
            type="button"
            className="btn btn-sm client-app-pair-strip-btn"
            onMouseDown={stopDragFromButton}
            onClick={(e) => {
              e.stopPropagation();
              onPairClick?.(e);
            }}
          >
            Pair here
          </button>
        </div>
      ) : null}
    </li>
  );
}

export type { ClientAppModuleKey };
