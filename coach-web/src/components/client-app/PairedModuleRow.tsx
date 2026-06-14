import type { DragEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../../types/clientApp";
import { allowModuleDrop } from "../../lib/moduleDragUtils";
import { ModuleRow } from "./ModuleRow";

type PairedModuleRowProps = {
  mods: [ClientAppModule, ClientAppModule];
  selectedKey: ClientAppModuleKey | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSelect: (key: ClientAppModuleKey) => void;
  onDragStart: (key: ClientAppModuleKey, e: DragEvent) => void;
  onDragEnd: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onHide: (key: ClientAppModuleKey) => void;
  onUnpair: () => void;
  onDragOver?: (e: DragEvent) => void;
  onDrop?: (e: DragEvent) => void;
};

export function PairedModuleRow({
  mods,
  selectedKey,
  canMoveUp,
  canMoveDown,
  onSelect,
  onDragStart,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  onHide,
  onUnpair,
  onDragOver,
  onDrop,
}: PairedModuleRowProps) {
  return (
    <li
      className="client-app-module-pair-row"
      onDragOver={(e) => {
        allowModuleDrop(e);
        onDragOver?.(e);
      }}
      onDrop={onDrop}
    >
      <div className="client-app-module-pair-grid">
        {mods.map((mod) => (
          <div key={mod.key} className="client-app-module-pair-cell">
            <ModuleRow
              mod={mod}
              compact
              embedded
              selected={selectedKey === mod.key}
              canMoveUp={false}
              canMoveDown={false}
              onSelect={() => onSelect(mod.key)}
              onDragStart={(e) => onDragStart(mod.key, e)}
              onDragEnd={onDragEnd}
              onMoveUp={() => undefined}
              onMoveDown={() => undefined}
              onHide={() => onHide(mod.key)}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm client-app-pair-split-btn"
              onClick={(e) => {
                e.stopPropagation();
                onUnpair();
              }}
            >
              Separate rows
            </button>
          </div>
        ))}
      </div>
      <div className="client-app-module-pair-controls">
        <span className="client-app-module-pair-label">
          Side by side on home screen — drag either handle to reorder, or separate below.
        </span>
        <div className="client-app-module-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm client-app-order-btn"
            disabled={!canMoveUp}
            aria-label="Move pair up"
            onClick={onMoveUp}
          >
            ↑
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm client-app-order-btn"
            disabled={!canMoveDown}
            aria-label="Move pair down"
            onClick={onMoveDown}
          >
            ↓
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onUnpair}>
            Separate both
          </button>
        </div>
      </div>
    </li>
  );
}
