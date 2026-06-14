import type { DragEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../../types/clientApp";
import { allowModuleDrop, type ModuleDropZone } from "../../lib/moduleDragUtils";
import { ModuleRow } from "./ModuleRow";

type PairedModuleRowProps = {
  mods: [ClientAppModule, ClientAppModule];
  selectedKey: ClientAppModuleKey | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  dragKey: ClientAppModuleKey | null;
  dropZone?: ModuleDropZone | null;
  onSelect: (key: ClientAppModuleKey) => void;
  onDragStart: (key: ClientAppModuleKey, e: DragEvent) => void;
  onDragEnd: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onHide: (key: ClientAppModuleKey) => void;
  onUnpair: () => void;
  onDragOver?: (e: DragEvent) => void;
  onDragLeave?: (e: DragEvent) => void;
  onDrop?: (e: DragEvent) => void;
};

export function PairedModuleRow({
  mods,
  selectedKey,
  canMoveUp,
  canMoveDown,
  dragKey,
  dropZone = null,
  onSelect,
  onDragStart,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  onHide,
  onUnpair,
  onDragOver,
  onDragLeave,
  onDrop,
}: PairedModuleRowProps) {
  return (
    <li
      className={[
        "client-app-module-pair-row",
        dropZone === "before" ? "drop-before" : "",
        dropZone === "after" ? "drop-after" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onDragOver={(e) => {
        allowModuleDrop(e);
        onDragOver?.(e);
      }}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {dropZone === "before" ? (
        <div className="client-app-drop-line client-app-drop-line-before" aria-hidden />
      ) : null}

      <div className="client-app-module-pair-controls client-app-module-pair-controls-top">
        <span className="client-app-module-pair-label">
          Side by side on the home screen — target stays in place when you pair.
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

      <div className="client-app-module-pair-grid">
        {mods.map((mod) => (
          <div key={mod.key} className="client-app-module-pair-cell">
            <ModuleRow
              mod={mod}
              compact
              embedded
              paired
              selected={selectedKey === mod.key}
              isDragSource={dragKey === mod.key}
              canMoveUp={false}
              canMoveDown={false}
              onSelect={() => onSelect(mod.key)}
              onDragStart={(e) => onDragStart(mod.key, e)}
              onDragEnd={onDragEnd}
              onMoveUp={() => undefined}
              onMoveDown={() => undefined}
              onHide={() => onHide(mod.key)}
            />
          </div>
        ))}
      </div>

      {dropZone === "after" ? (
        <div className="client-app-drop-line client-app-drop-line-after" aria-hidden />
      ) : null}
    </li>
  );
}
