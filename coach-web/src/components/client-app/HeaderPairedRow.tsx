import type { DragEvent } from "react";
import type { HeaderElement, HeaderElementKey } from "../../types/clientApp";
import { allowModuleDrop, type ModuleDropZone } from "../../lib/moduleDragUtils";
import { HeaderElementRow } from "./HeaderElementRow";

type HeaderPairedRowProps = {
  els: [HeaderElement, HeaderElement];
  selectedKey: HeaderElementKey | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  dragKey: HeaderElementKey | null;
  dropZone?: ModuleDropZone | null;
  horizontal?: boolean;
  onSelect: (key: HeaderElementKey) => void;
  onDragStart: (key: HeaderElementKey, e: DragEvent) => void;
  onDragEnd: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onHide: (key: HeaderElementKey) => void;
  onUnpair: () => void;
};

export function HeaderPairedRow({
  els,
  selectedKey,
  canMoveUp,
  canMoveDown,
  dragKey,
  dropZone = null,
  horizontal = false,
  onSelect,
  onDragStart,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  onHide,
  onUnpair,
}: HeaderPairedRowProps) {
  return (
    <li
      className={[
        "client-app-module-pair-row",
        "header-pair-row",
        horizontal ? "header-pair-row-horizontal" : "",
        dropZone === "before" ? "drop-before" : "",
        dropZone === "after" ? "drop-after" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="client-app-module-pair-controls client-app-module-pair-controls-top">
        <span className="client-app-module-pair-label">
          Paired header modules — shown side by side in the app bar.
        </span>
        <div className="client-app-module-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm client-app-order-btn"
            disabled={!canMoveUp}
            aria-label={horizontal ? "Move pair left" : "Move pair up"}
            onClick={onMoveUp}
          >
            {horizontal ? "←" : "↑"}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm client-app-order-btn"
            disabled={!canMoveDown}
            aria-label={horizontal ? "Move pair right" : "Move pair down"}
            onClick={onMoveDown}
          >
            {horizontal ? "→" : "↓"}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onUnpair}>
            Separate both
          </button>
        </div>
      </div>
      <div className="client-app-module-pair-grid">
        {els.map((el) => (
          <div key={el.key} className="client-app-module-pair-cell">
            <HeaderElementRow
              el={el}
              embedded
              paired
              horizontal={horizontal}
              selected={selectedKey === el.key}
              isDragSource={dragKey === el.key}
              canMoveUp={false}
              canMoveDown={false}
              onSelect={() => onSelect(el.key)}
              onDragStart={(e) => onDragStart(el.key, e)}
              onDragEnd={onDragEnd}
              onMoveUp={() => undefined}
              onMoveDown={() => undefined}
              onHide={() => onHide(el.key)}
            />
          </div>
        ))}
      </div>
    </li>
  );
}
