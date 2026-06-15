import { useMemo, useState, type DragEvent } from "react";
import type { ClientAppHeader, HeaderElementAlign, HeaderElementKey } from "../../types/clientApp";
import {
  HEADER_ELEMENT_DEFS,
  defaultHeaderElementAlign,
  headerElementsForEditor,
  moveHeaderElementInLayout,
  moveHeaderLayoutItem,
  patchHeaderElement,
  sortHeaderElements,
} from "../../lib/headerLayoutUtils";
import { type ModuleDropZone } from "../../lib/moduleDragUtils";
import {
  HeaderElementRow,
  clearHeaderDragKey,
  readHeaderDragKey,
} from "./HeaderElementRow";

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

  const selectedElement = selectedKey
    ? elements.find((el) => el.key === selectedKey) ?? null
    : null;

  function commitElements(next: ReturnType<typeof headerElementsForEditor>) {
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

    commitElements(
      moveHeaderElementInLayout(
        elements,
        sourceKey,
        targetKey,
        zone === "pair" ? "after" : zone
      )
    );
    endDrag();
  }

  return (
    <section className="panel client-app-header-panel">
      <div className="panel-header">
        <h2>App header</h2>
      </div>
      <p className="muted client-app-header-intro">
        Drag modules left or right to set their order within the same alignment group. Use Left,
        Center, or Right below to place each module in the header bar. Logo, notifications, and
        settings are created automatically — upload the logo under Colours &amp; branding.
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
            {enabledElements.map((el, itemIndex) => (
              <HeaderElementRow
                key={el.key}
                el={el}
                horizontal
                selected={selectedKey === el.key}
                isDragSource={dragKey === el.key}
                allowPairDrop={false}
                canMoveUp={itemIndex > 0}
                canMoveDown={itemIndex < enabledElements.length - 1}
                dropZone={dropHint?.targetKey === el.key ? dropHint.zone : null}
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
                    patchHeaderElement(elements, el.key, {
                      enabled: false,
                      rowGroup: null,
                      moduleSize: "inherit",
                    })
                  )
                }
              />
            ))}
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
                        patchHeaderElement(elements, el.key, {
                          enabled: true,
                          align: defaultHeaderElementAlign(el.key),
                          rowGroup: null,
                          moduleSize: "inherit",
                        })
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
              Left and right modules stay in their edge groups. Center places the module in the
              middle of the bar (for example, a centered title or logo).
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
          {selectedElement.enabled ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                commitElements(
                  patchHeaderElement(elements, selectedElement.key, {
                    enabled: false,
                    rowGroup: null,
                    moduleSize: "inherit",
                  })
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
                  patchHeaderElement(elements, selectedElement.key, {
                    enabled: true,
                    align: defaultHeaderElementAlign(selectedElement.key),
                    rowGroup: null,
                    moduleSize: "inherit",
                  })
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
