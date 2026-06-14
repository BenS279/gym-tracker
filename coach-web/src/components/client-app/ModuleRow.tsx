import type { CSSProperties, DragEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../../types/clientApp";
import { isWidgetModule } from "../../types/clientApp";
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
  onDragStart: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onHide?: () => void;
  onShow?: () => void;
  onDragOver?: (e: DragEvent) => void;
  onDrop?: (e: DragEvent) => void;
  showPairDrop?: boolean;
  pairDropActive?: boolean;
  previewOnly?: boolean;
  onPairDragEnter?: () => void;
  onPairDrop?: () => void;
  onDragEnd?: () => void;
};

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
  showPairDrop = false,
  pairDropActive = false,
  onPairDrop,
  previewOnly = false,
  onPairDragEnter,
  onDragEnd,
}: ModuleRowProps) {
  const widget = isWidgetModule(mod);
  const iconColor = resolveNavIconColor(mod.iconColor);
  const iconStyle = {
    "--module-icon-color": NAV_ICON_COLORS[iconColor],
    "--module-icon-bg": NAV_ICON_BACKGROUNDS[iconColor],
  } as CSSProperties;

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
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onSelect}
      style={iconStyle}
    >
      {!previewOnly ? (
        <span className="client-app-drag" aria-hidden title="Drag to reorder">
          ⋮⋮
        </span>
      ) : null}

      <div className={`client-app-nav-card-preview${widget ? " widget-preview" : ""}`}>
        {widget ? (
          <span className="client-app-module-kind-badge">Widget</span>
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

      {showPairDrop && !previewOnly ? (
        <div
          className={[
            "client-app-pair-drop",
            pairDropActive ? "active" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onDragEnter={(e) => {
            e.preventDefault();
            onPairDragEnter?.();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onPairDragEnter?.();
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onPairDrop?.();
          }}
        >
          Side by side
        </div>
      ) : null}

      {!previewOnly ? (
        <div className="client-app-module-actions">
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
    </RowTag>
  );
}

export type { ClientAppModuleKey };
