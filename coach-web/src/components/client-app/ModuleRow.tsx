import type { CSSProperties, DragEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../../types/clientApp";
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
};

export function ModuleRow({
  mod,
  selected,
  dimmed = false,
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
}: ModuleRowProps) {
  const iconColor = resolveNavIconColor(mod.iconColor);
  const iconStyle = {
    "--module-icon-color": NAV_ICON_COLORS[iconColor],
    "--module-icon-bg": NAV_ICON_BACKGROUNDS[iconColor],
  } as CSSProperties;

  return (
    <li
      className={[
        "client-app-module-row",
        selected ? "selected" : "",
        dimmed ? "dimmed" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onSelect}
      style={iconStyle}
    >
      <span className="client-app-drag" aria-hidden title="Drag to reorder">
        ⋮⋮
      </span>

      <div className="client-app-nav-card-preview">
        <div className="client-app-nav-icon">
          <ModuleIcon name={mod.icon} size={24} />
        </div>
        <div className="client-app-nav-body">
          <span className="client-app-nav-title">{mod.label}</span>
          {mod.subtitle ? (
            <span className="client-app-nav-subtitle">{mod.subtitle}</span>
          ) : null}
        </div>
        <span className="client-app-nav-chevron" aria-hidden>
          ›
        </span>
      </div>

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
    </li>
  );
}

export type { ClientAppModuleKey };
