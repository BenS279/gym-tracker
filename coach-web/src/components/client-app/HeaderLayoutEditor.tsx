import { useMemo, useState, type DragEvent } from "react";
import type { ClientAppHeader, HeaderElement, HeaderElementAlign, HeaderElementKey } from "../../types/clientApp";
import {
  HEADER_ELEMENT_DEFS,
  canPairHeaderElements,
  headerElementsForEditor,
  layoutHeaderElements,
  moveHeaderElementInLayout,
  moveHeaderLayoutItem,
  normalizeHeaderAligns,
  pairHeaderElements,
  patchHeaderElement,
  sortHeaderElements,
  unpairHeaderElement,
} from "../../lib/headerLayoutUtils";
import { type ModuleDropZone } from "../../lib/moduleDragUtils";
import {
  HeaderElementRow,
  clearHeaderDragKey,
  readHeaderDragKey,
} from "./HeaderElementRow";
import { HeaderPairedRow } from "./HeaderPairedRow";

type HeaderLayoutEditorProps = {
  header: ClientAppHeader;
  selectedKey: HeaderElementKey | null;
  onSelect: (key: HeaderElementKey | null) => void;
  onChange: (header: ClientAppHeader) => void;
};

const ALIGN_OPTIONS: { id: HeaderElementAlign; label: string }[] = [
  { id: "start", label: "Left" },
  { id: "center", label: "Center" },
  { id: "end", label: "Right" },
];

export function HeaderLayoutEditor({
  header,
  selectedKey,
  onSelect,
  onChange,
}: HeaderLayoutEditorProps) {
  const [dragKey, setDragKey] = useState<HeaderElementKey | null>(null);
  const [dropHint, setDropHint] = useState<{
    targetKey: HeaderElementKey;
    zone: ModuleDropZone;
  } | null>(null);

  const elements = useMemo(() => headerElementsForEditor(header), [header]);
  const enabledElements = useMemo(
    () => sortHeaderElements(elements.filter((el) => el.enabled)),
    [elements]
  );
  const hiddenElements = useMemo(
    () => sortHeaderElements(elements.filter((el) => !el.enabled)),
    [elements]
  );
  const layoutItems = useMemo(
    () => layoutHeaderElements(enabledElements),
    [enabledElements]
  );

  const selectedElement = selectedKey
    ? elements.find((el) => el.key === selectedKey) ?? null
    : null;

  function commitElements(next: HeaderElement[]) {
    onChange({ ...header, elements: next });
  }

  function endDrag() {
    clearHeaderDragKey();
    setDragKey(null);
    setDropHint(null);
  }

  function handleDrop(
    e: DragEvent,
    targetKey: HeaderElementKey,
    zone: ModuleDropZone
  ) {
    e.preventDefault();
    const sourceKey = readHeaderDragKey(e) ?? dragKey;
    if (!sourceKey || sourceKey === targetKey) {
      endDrag();
      return;
    }

    if (zone === "pair" && canPairHeaderElements(elements, sourceKey, targetKey)) {
      commitElements(pairHeaderElements(elements, sourceKey, targetKey));
    } else {
      commitElements(
        moveHeaderElementInLayout(
          elements,
          sourceKey,
          targetKey,
          zone === "pair" ? "after" : zone
        )
      );
    }
    endDrag();
  }

  return (
    <section className="panel client-app-header-panel">
      <div className="panel-header">
        <h2>App header</h2>
      </div>
      <p className="muted client-app-header-intro">
        Header modules sit in one horizontal row in the app. Drag left or right to reorder, or
        drop below another module to pair icons side by side. Logo, notifications, and settings are
        created automatically — upload the logo under Colours &amp; branding.
      </p>

      <div className="client-app-category client-app-header-category">
        <div className="client-app-category-title-row">
          <span className="client-app-category-accent" aria-hidden />
          <span className="client-app-category-static-title">Header bar</span>
        </div>

        <div className="client-app-header-bar-track">
          <ul
            className={[
              "client-app-module-list",
              "client-app-header-list",
              "client-app-header-list-horizontal",
              dragKey ? "module-drag-active" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
          {layoutItems.map((item, itemIndex) => {
            if (item.type === "pair") {
              return (
                <HeaderPairedRow
                  key={item.els.map((el) => el.key).join("-")}
                  els={item.els}
                  selectedKey={selectedKey}
                  dragKey={dragKey}
                  horizontal
                  canMoveUp={itemIndex > 0}
                  canMoveDown={itemIndex < layoutItems.length - 1}
                  onSelect={(key) => onSelect(key)}
                  onDragStart={(key) => setDragKey(key)}
                  onDragEnd={endDrag}
                  onMoveUp={() =>
                    commitElements(moveHeaderLayoutItem(elements, itemIndex, "up"))
                  }
                  onMoveDown={() =>
                    commitElements(moveHeaderLayoutItem(elements, itemIndex, "down"))
                  }
                  onHide={(key) =>
                    commitElements(
                      normalizeHeaderAligns(
                        patchHeaderElement(elements, key, { enabled: false, rowGroup: null })
                      )
                    )
                  }
                  onUnpair={() =>
                    commitElements(unpairHeaderElement(elements, item.els[0].key))
                  }
                />
              );
            }

            const el = item.el;
            const canPair = !!dragKey && canPairHeaderElements(elements, dragKey, el.key);
            return (
              <HeaderElementRow
                key={el.key}
                el={el}
                horizontal
                selected={selectedKey === el.key}
                isDragSource={dragKey === el.key}
                allowPairDrop={canPair}
                canMoveUp={itemIndex > 0}
                canMoveDown={itemIndex < layoutItems.length - 1}
                dropZone={
                  dropHint?.targetKey === el.key ? dropHint.zone : null
                }
                onDropZoneChange={(zone) => {
                  if (!zone || !dragKey) {
                    setDropHint((prev) => (prev?.targetKey === el.key ? null : prev));
                    return;
                  }
                  setDropHint({ targetKey: el.key, zone });
                }}
                onDropRow={(e, zone) => handleDrop(e, el.key, zone)}
                onSelect={() => onSelect(el.key)}
                onDragStart={() => setDragKey(el.key)}
                onDragEnd={endDrag}
                onMoveUp={() =>
                  commitElements(moveHeaderLayoutItem(elements, itemIndex, "up"))
                }
                onMoveDown={() =>
                  commitElements(moveHeaderLayoutItem(elements, itemIndex, "down"))
                }
                onHide={() =>
                  commitElements(
                    normalizeHeaderAligns(
                      patchHeaderElement(elements, el.key, {
                        enabled: false,
                        rowGroup: null,
                      })
                    )
                  )
                }
              />
            );
          })}
          </ul>
        </div>

        {hiddenElements.length ? (
          <div className="client-app-header-hidden">
            <p className="muted" style={{ margin: "0.65rem 0 0.35rem", fontSize: "0.8125rem" }}>
              Hidden header modules
            </p>
            <div className="client-app-header-bar-track client-app-header-bar-track-hidden">
              <ul className="client-app-module-list client-app-header-list client-app-header-list-horizontal client-app-header-hidden-list">
              {hiddenElements.map((el) => (
                <HeaderElementRow
                  key={el.key}
                  el={el}
                  horizontal
                  selected={selectedKey === el.key}
                  canMoveUp={false}
                  canMoveDown={false}
                  onSelect={() => onSelect(el.key)}
                  onDragStart={() => undefined}
                  onMoveUp={() => undefined}
                  onMoveDown={() => undefined}
                  onShow={() =>
                    commitElements(
                      normalizeHeaderAligns(
                        patchHeaderElement(elements, el.key, { enabled: true })
                      )
                    )
                  }
                />
              ))}
              </ul>
            </div>
          </div>
        ) : null}
      </div>

      {selectedElement ? (
        <div className="panel-body client-app-header-settings">
          <h3 className="client-app-header-settings-title">
            {HEADER_ELEMENT_DEFS[selectedElement.key].label}
          </h3>
          {selectedElement.rowGroup ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                commitElements(unpairHeaderElement(elements, selectedElement.key))
              }
            >
              Unpair side-by-side layout
            </button>
          ) : null}
          {selectedElement.key === "title" ? (
            <div className="field">
              <label>Title text</label>
              <input
                value={header.title}
                placeholder="Uses app name when empty"
                onChange={(e) => onChange({ ...header, title: e.target.value })}
              />
            </div>
          ) : null}
          {selectedElement.key === "logo" ? (
            <p className="muted client-app-field-hint">
              Upload or change the logo under the Colours &amp; branding tab.
            </p>
          ) : null}
          <div className="field">
            <label>Alignment in header bar</label>
            <p className="muted client-app-field-hint">
              Reordering updates this automatically. Center places the item in the middle of the
              header (e.g. a centered logo).
            </p>
            <div className="client-app-module-layout-grid">
              {ALIGN_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={[
                    "client-app-module-layout-option",
                    selectedElement.align === opt.id ? "active" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() =>
                    commitElements(
                      patchHeaderElement(elements, selectedElement.key, { align: opt.id })
                    )
                  }
                >
                  <strong>{opt.label}</strong>
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Width in header row</label>
            <div className="client-app-module-layout-grid">
              <button
                type="button"
                className={[
                  "client-app-module-layout-option",
                  selectedElement.moduleSize !== "half" ? "active" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() =>
                  commitElements(
                    patchHeaderElement(elements, selectedElement.key, {
                      moduleSize: "inherit",
                    })
                  )
                }
              >
                <strong>Full slot</strong>
              </button>
              <button
                type="button"
                className={[
                  "client-app-module-layout-option",
                  selectedElement.moduleSize === "half" ? "active" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() =>
                  commitElements(
                    patchHeaderElement(elements, selectedElement.key, { moduleSize: "half" })
                  )
                }
              >
                <strong>Half slot</strong>
                <span className="muted">Pairs beside the next item</span>
              </button>
            </div>
          </div>
          {selectedElement.enabled ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                commitElements(
                  normalizeHeaderAligns(
                    patchHeaderElement(elements, selectedElement.key, {
                      enabled: false,
                      rowGroup: null,
                    })
                  )
                )
              }
            >
              Hide from header
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                commitElements(
                  normalizeHeaderAligns(
                    patchHeaderElement(elements, selectedElement.key, { enabled: true })
                  )
                )
              }
            >
              Show in header
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}
