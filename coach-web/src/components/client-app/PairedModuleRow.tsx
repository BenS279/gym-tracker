import type { DragEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../../types/clientApp";
import { ModuleRow } from "./ModuleRow";

type PairedModuleRowProps = {
  mods: [ClientAppModule, ClientAppModule];
  selectedKey: ClientAppModuleKey | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSelect: (key: ClientAppModuleKey) => void;
  onDragStart: (key: ClientAppModuleKey) => void;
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
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="client-app-module-pair-grid">
        {mods.map((mod) => (
          <ModuleRow
            key={mod.key}
            mod={mod}
            compact
            embedded
            selected={selectedKey === mod.key}
            canMoveUp={false}
            canMoveDown={false}
            onSelect={() => onSelect(mod.key)}
            onDragStart={() => onDragStart(mod.key)}
            onMoveUp={() => undefined}
            onMoveDown={() => undefined}
            onHide={() => onHide(mod.key)}
          />
        ))}
      </div>
      <div className="client-app-module-pair-controls">
        <span className="client-app-module-pair-label">Side by side on home screen</span>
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
            Unpair
          </button>
        </div>
      </div>
    </li>
  );
}
