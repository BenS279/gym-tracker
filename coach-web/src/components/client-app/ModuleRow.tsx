import type { DragEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../../types/clientApp";

type ModuleRowProps = {
  mod: ClientAppModule;
  selected: boolean;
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
  return (
    <li
      className={`client-app-module-row${selected ? " selected" : ""}`}
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onSelect}
    >
      <span className="client-app-drag" aria-hidden>
        ⋮⋮
      </span>
      <span className="client-app-module-label">{mod.label}</span>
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
