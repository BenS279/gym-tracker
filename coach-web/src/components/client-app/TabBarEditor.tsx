import type { CSSProperties, DragEvent } from "react";
import type { ClientAppModule, ClientAppModuleKey } from "../../types/clientApp";
import { allowModuleDrop, getActiveDragKey, readModuleDragKey, setModuleDragData } from "../../lib/moduleDragUtils";
import { TAB_BAR_MAX } from "../../lib/moduleLayoutUtils";
import { ModuleIcon } from "./ModuleIcon";
import {
  NAV_ICON_BACKGROUNDS,
  NAV_ICON_COLORS,
  resolveNavIconColor,
} from "../../lib/clientAppNavColors";

type TabBarEditorProps = {
  tabs: ClientAppModule[];
  selectedKey: ClientAppModuleKey | null;
  dragKey: ClientAppModuleKey | null;
  onSelect: (key: ClientAppModuleKey) => void;
  onDragStart: (key: ClientAppModuleKey) => void;
  onDragEnd: () => void;
  onMoveUp: (key: ClientAppModuleKey) => void;
  onMoveDown: (key: ClientAppModuleKey) => void;
  onRemove: (key: ClientAppModuleKey) => void;
  onDropAt: (index: number, key: ClientAppModuleKey | null) => void;
};

export function TabBarEditor({
  tabs,
  selectedKey,
  dragKey,
  onSelect,
  onDragStart,
  onDragEnd,
  onMoveUp,
  onMoveDown,
  onRemove,
  onDropAt,
}: TabBarEditorProps) {
  const canAcceptDrop = Boolean(dragKey ?? getActiveDragKey());

  return (
    <div className="client-app-tab-bar-editor">
      <p className="muted" style={{ margin: "0 0 0.75rem", fontSize: "0.875rem" }}>
        Drag navigation modules here for the bottom bar (max {TAB_BAR_MAX}). Home, Progress, and
        Profile are modules like the rest — move them between the home screen and tab bar.
      </p>
      <div
        className={[
          "client-app-tab-bar-preview",
          canAcceptDrop ? "drop-ready" : "",
          tabs.length === 0 ? "empty" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onDragOver={(e) => {
          if (!canAcceptDrop) return;
          allowModuleDrop(e);
        }}
        onDrop={(e) => {
          allowModuleDrop(e);
          onDropAt(tabs.length, readModuleDragKey(e));
        }}
      >
        {tabs.length === 0 ? (
          <span className="client-app-tab-bar-empty">Drop modules here</span>
        ) : (
          tabs.map((mod, index) => {
            const iconColor = resolveNavIconColor(mod.iconColor);
            return (
              <div
                key={mod.key}
                className={[
                  "client-app-tab-bar-slot",
                  selectedKey === mod.key ? "selected" : "",
                  dragKey === mod.key ? "dragging" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={
                  {
                    "--module-icon-color": NAV_ICON_COLORS[iconColor],
                    "--module-icon-bg": NAV_ICON_BACKGROUNDS[iconColor],
                  } as CSSProperties
                }
                draggable
                onDragStart={(e) => {
                  setModuleDragData(e, mod.key);
                  onDragStart(mod.key);
                }}
                onDragEnd={onDragEnd}
                onClick={() => onSelect(mod.key)}
                onDragOver={(e) => {
                  allowModuleDrop(e);
                }}
                onDrop={(e) => {
                  allowModuleDrop(e);
                  onDropAt(index, readModuleDragKey(e));
                }}
              >
                <span className="client-app-tab-bar-icon">
                  <ModuleIcon name={mod.icon} size={18} />
                </span>
                <span className="client-app-tab-bar-label">{mod.label}</span>
                <div className="client-app-tab-bar-slot-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm client-app-order-btn"
                    disabled={index === 0}
                    aria-label={`Move ${mod.label} left`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveUp(mod.key);
                    }}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm client-app-order-btn"
                    disabled={index === tabs.length - 1}
                    aria-label={`Move ${mod.label} right`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveDown(mod.key);
                    }}
                  >
                    →
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(mod.key);
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
