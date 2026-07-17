import { Fragment, useCallback, useEffect, useMemo, useState, type CSSProperties, type DragEvent } from "react";
import { Link } from "react-router-dom";
import { fetchCoachClientAppConfig, saveCoachClientAppConfig } from "../../api";
import type {
  ClientAppLayout,
  ClientAppModule,
  ClientAppModuleKey,
  ClientAppModuleLayout,
  ClientAppModuleSize,
  ClientAppWidgetDisplay,
  CoachClientAppConfig,
  HeaderElementKey,
} from "../../types/clientApp";
import {
  CHECK_IN_MODULE_KEYS,
  MODULE_COLOR_OPTIONS,
  MODULE_ICON_OPTIONS,
  isTabBarModule,
  isWidgetModule,
  sectionDisplayTitle,
} from "../../types/clientApp";
import {
  NAV_ICON_BACKGROUNDS,
  NAV_ICON_COLORS,
  type NavIconColor,
} from "../../lib/clientAppNavColors";
import { compressLogoDataUrl, compressLogoFile } from "../../lib/compressLogo";
import {
  compressHomeScreenIconDataUrl,
  compressHomeScreenIconFile,
} from "../../lib/compressHomeScreenIcon";
import {
  allowModuleDrop,
  canPairModules,
  clearActiveDragKey,
  markModuleDropHandled,
  readModuleDragKey,
  scheduleDragSessionEnd,
  detectModuleDropZone,
  type ModuleDropZone,
} from "../../lib/moduleDragUtils";
import {
  addSection,
  appendModuleToSection,
  hiddenModules,
  hideModule,
  layoutSectionModules,
  moveHiddenModule,
  moveModuleInSectionLayout,
  moveModuleToSection,
  moveModuleToTabBar,
  moveModuleWithinTabBar,
  moveSectionLayoutItem,
  moveSectionWithModules,
  modulesForSection,
  pairModules,
  removeModuleFromTabBar,
  removeSection,
  renameSection,
  reorderSectionsWithModules,
  showModuleInSection,
  setWeeklyNestedInDaily,
  tabBarModules,
  unpairModule,
  weeklyNestedInDaily,
} from "../../lib/moduleLayoutUtils";
import {
  defaultClientAppHeader,
  headerElementsForEditor,
} from "../../lib/headerLayoutUtils";
import { HeaderLayoutEditor } from "./HeaderLayoutEditor";
import { CategoryGhost } from "./CategoryGhost";
import { PairedModuleRow } from "./PairedModuleRow";
import { TabBarEditor } from "./TabBarEditor";
import { ClientAppPreview } from "./ClientAppPreview";
import { ThemeColorField } from "./ThemeColorField";
import { ModuleRow } from "./ModuleRow";
import { PortalUrlSection } from "./PortalUrlSection";

type EditorTab = "layout" | "branding" | "login";

const LAYOUT_OPTIONS: { id: ClientAppLayout; label: string; hint: string }[] = [
  { id: "standard", label: "Standard", hint: "Full-size cards with subtitles" },
  { id: "compact", label: "Compact", hint: "Thin rows, icons + titles" },
  { id: "minimal", label: "Minimal", hint: "No subtitles, standard height" },
  { id: "minimal_compact", label: "Minimal compact", hint: "Thin rows without subtitles" },
];

const MODULE_LAYOUT_OPTIONS: {
  id: ClientAppModuleLayout;
  label: string;
  hint: string;
}[] = [
  {
    id: "inherit",
    label: "Use home default",
    hint: "Matches the default layout you pick under Home layout",
  },
  { id: "standard", label: "Standard", hint: "Full card with subtitle" },
  { id: "compact", label: "Compact", hint: "Shorter row — icon and title only" },
  { id: "minimal", label: "Minimal", hint: "Standard height without subtitle" },
];

const MODULE_SIZE_OPTIONS: {
  id: ClientAppModuleSize;
  label: string;
  hint: string;
}[] = [
  {
    id: "inherit",
    label: "Use default",
    hint: "Full width, standard scale",
  },
  {
    id: "half",
    label: "Half width",
    hint: "Sits beside another half-width module (or use drag-to-pair)",
  },
  {
    id: "compact",
    label: "Compact",
    hint: "Smaller card — less padding and shorter content",
  },
  {
    id: "large",
    label: "Large",
    hint: "Bigger card with more visual emphasis",
  },
];

const WIDGET_DISPLAY_OPTIONS: {
  id: ClientAppWidgetDisplay;
  label: string;
  hint: string;
}[] = [
  {
    id: "full",
    label: "Full widget",
    hint: "Streak ring card (daily) or compact row (weekly)",
  },
  {
    id: "button",
    label: "Simple button",
    hint: "Brand-colour CTA — pair side by side or stack under daily",
  },
  {
    id: "minimal",
    label: "Very minimal button only",
    hint: "Light bordered button — nest inside the daily check-in widget",
  },
];

function widgetDisplayOptionsForModule(
  mod: ClientAppModule
): typeof WIDGET_DISPLAY_OPTIONS {
  if (mod.key === "weekly_check_in" && mod.nestedIn === "daily_checkin") {
    return WIDGET_DISPLAY_OPTIONS.filter((opt) => opt.id !== "full");
  }
  if (mod.key === "daily_checkin") {
    return WIDGET_DISPLAY_OPTIONS.filter((opt) => opt.id !== "minimal");
  }
  if (mod.key === "weekly_check_in") {
    return [
      {
        id: "full",
        label: "Compact row",
        hint: "Icon, title, and subtitle in one tappable row — like Supplements",
      },
      WIDGET_DISPLAY_OPTIONS[1],
    ];
  }
  return WIDGET_DISPLAY_OPTIONS.filter((opt) => opt.id === "full");
}

export function ClientAppEditor() {
  const [config, setConfig] = useState<CoachClientAppConfig | null>(null);
  const [tab, setTab] = useState<EditorTab>("layout");
  const [selectedKey, setSelectedKey] = useState<ClientAppModuleKey | null>(null);
  const [selectedHeaderKey, setSelectedHeaderKey] = useState<HeaderElementKey | null>(null);
  const [previewMode, setPreviewMode] = useState<"light" | "dark">("dark");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [dragKey, setDragKey] = useState<ClientAppModuleKey | null>(null);
  const [dragSectionId, setDragSectionId] = useState<string | null>(null);
  const [sectionDropIndex, setSectionDropIndex] = useState<number | null>(null);
  const [moduleDropHint, setModuleDropHint] = useState<{
    sectionId: string;
    targetKey: ClientAppModuleKey;
    zone: ModuleDropZone;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchCoachClientAppConfig();
      setConfig({
        ...data.config,
        modules: data.config.modules.map((mod) => ({
          ...mod,
          nestedIn: mod.nestedIn ?? null,
          moduleLayout: mod.moduleLayout ?? "inherit",
          moduleSize: mod.moduleSize ?? "inherit",
          widgetDisplay: mod.widgetDisplay ?? "full",
        })),
        header: {
          title: data.config.header?.title ?? "",
          elements: headerElementsForEditor(
            data.config.header ?? defaultClientAppHeader()
          ),
        },
        branding: {
          ...data.config.branding,
          homeScreen: data.config.branding.homeScreen ?? {
            name: data.config.branding.appName.slice(0, 12) || "YourPT",
            iconDataUrl: null,
          },
        },
      });
      setPreviewMode(data.config.theme.mode);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load client app settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hidden = useMemo(
    () => (config ? hiddenModules(config.modules) : []),
    [config]
  );

  const tabModules = useMemo(
    () => (config ? tabBarModules(config.modules) : []),
    [config]
  );

  const selectedModule = useMemo(
    () => config?.modules.find((m) => m.key === selectedKey) ?? null,
    [config, selectedKey]
  );

  function patchConfig(patch: Partial<CoachClientAppConfig>) {
    setConfig((prev) => (prev ? { ...prev, ...patch } : prev));
  }

  function clearSectionDrag() {
    setDragSectionId(null);
    setSectionDropIndex(null);
  }

  function endModuleDrag() {
    clearActiveDragKey();
    setDragKey(null);
    setModuleDropHint(null);
  }

  function scheduleEndModuleDrag() {
    scheduleDragSessionEnd(endModuleDrag);
  }

  function startModuleDrag(key: ClientAppModuleKey) {
    clearSectionDrag();
    setModuleDropHint(null);
    setDragKey(key);
  }

  function resolveDragKey(e?: DragEvent): ClientAppModuleKey | null {
    return readModuleDragKey(e) ?? dragKey;
  }

  function handleModuleRowDrop(
    e: DragEvent,
    sectionId: string,
    targetMod: ClientAppModule,
    zone: ModuleDropZone
  ) {
    if (!config || dragSectionId) return;
    const sourceKey = resolveDragKey(e);
    if (!sourceKey || sourceKey === targetMod.key) {
      markModuleDropHandled();
      endModuleDrag();
      return;
    }

    markModuleDropHandled();

    if (
      zone === "pair" &&
      canPairModules(config.modules, sourceKey, targetMod.key)
    ) {
      patchConfig({
        modules: pairModules(config.modules, config.sections, sourceKey, targetMod.key),
      });
    } else {
      patchConfig({
        modules: moveModuleInSectionLayout(
          config.modules,
          config.sections,
          sourceKey,
          sectionId,
          targetMod.key,
          zone === "pair" ? "after" : zone
        ),
      });
    }
    endModuleDrag();
  }

  function handleModuleListDrop(e: DragEvent, sectionId: string) {
    if (!config || dragSectionId) return;
    e.preventDefault();
    const sourceKey = resolveDragKey(e);
    if (!sourceKey) return;
    markModuleDropHandled();
    patchConfig({
      modules: appendModuleToSection(config.modules, config.sections, sourceKey, sectionId),
    });
    endModuleDrag();
  }

  function handleSectionDragOver(e: DragEvent<HTMLElement>, sectionIndex: number) {
    if (!dragSectionId) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const insertAfter = e.clientY >= rect.top + rect.height / 2;
    setSectionDropIndex(insertAfter ? sectionIndex + 1 : sectionIndex);
  }

  function handleSectionDrop(e: DragEvent<HTMLElement>, insertIndex?: number) {
    if (!dragSectionId || !config) return;
    e.preventDefault();
    e.stopPropagation();
    const targetIndex = insertIndex ?? sectionDropIndex;
    if (targetIndex == null) return;
    patchConfig(reorderSectionsWithModules(config, dragSectionId, targetIndex));
    clearSectionDrag();
  }

  function handleRemoveSection(sectionId: string, title: string, moduleCount: number) {
    if (!config) return;
    const message =
      moduleCount > 0
        ? `Are you sure you want to remove "${title}"? Its ${moduleCount} module(s) will move to another category.`
        : `Are you sure you want to remove "${title}"?`;
    if (!window.confirm(message)) return;
    patchConfig(removeSection(config, sectionId));
  }

  function sectionAccentIndex(sectionId: string): number {
    if (!config) return 0;
    const index = config.sections.findIndex((s) => s.id === sectionId);
    return index >= 0 ? index : 0;
  }

  function patchModule(key: ClientAppModuleKey, patch: Partial<ClientAppModule>) {
    setConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        modules: prev.modules.map((m) => (m.key === key ? { ...m, ...patch } : m)),
      };
    });
  }

  async function save() {
    if (!config) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const logoDataUrl = await compressLogoDataUrl(config.branding.logoDataUrl);
      const homeScreenIconDataUrl = await compressHomeScreenIconDataUrl(
        config.branding.homeScreen?.iconDataUrl ?? null
      );
      const payload: CoachClientAppConfig = {
        ...config,
        branding: {
          ...config.branding,
          logoDataUrl,
          homeScreen: {
            name: config.branding.homeScreen?.name ?? config.branding.appName.slice(0, 12),
            iconDataUrl: homeScreenIconDataUrl,
          },
        },
      };
      const data = await saveCoachClientAppConfig(payload);
      setConfig({
        ...data.config,
        modules: data.config.modules.map((mod) => ({
          ...mod,
          nestedIn: mod.nestedIn ?? null,
          moduleLayout: mod.moduleLayout ?? "inherit",
          moduleSize: mod.moduleSize ?? "inherit",
          widgetDisplay: mod.widgetDisplay ?? "full",
        })),
        header: {
          title: data.config.header?.title ?? "",
          elements: headerElementsForEditor(
            data.config.header ?? defaultClientAppHeader()
          ),
        },
        branding: {
          ...data.config.branding,
          homeScreen: data.config.branding.homeScreen ?? {
            name: data.config.branding.appName.slice(0, 12) || "YourPT",
            iconDataUrl: null,
          },
        },
      });
      setMessage("Saved. All clients on your roster will see these changes when they open the app.");
    } catch (e) {
      if (e instanceof DOMException && e.name === "TimeoutError") {
        setError("Save timed out. Try again without a logo, or check that migration 023 has been applied.");
      } else {
        setError(e instanceof Error ? e.message : "Could not save.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function onLogoFile(file: File | null) {
    if (!file || !config) return;
    if (!file.type.startsWith("image/")) {
      setError("Logo must be a PNG or JPEG image.");
      return;
    }
    if (file.size > 2_000_000) {
      setError("Logo must be under 2 MB.");
      return;
    }
    try {
      const dataUrl = await compressLogoFile(file);
      patchConfig({
        branding: { ...config.branding, logoDataUrl: dataUrl },
      });
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process logo.");
    }
  }

  async function onHomeScreenIconFile(file: File | null) {
    if (!file || !config) return;
    if (!file.type.startsWith("image/")) {
      setError("Home screen icon must be a PNG or JPEG image.");
      return;
    }
    if (file.size > 2_000_000) {
      setError("Home screen icon must be under 2 MB.");
      return;
    }
    try {
      const dataUrl = await compressHomeScreenIconFile(file);
      patchConfig({
        branding: {
          ...config.branding,
          homeScreen: {
            ...config.branding.homeScreen,
            iconDataUrl: dataUrl,
          },
        },
      });
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process home screen icon.");
    }
  }

  function patchHomeScreen(patch: Partial<CoachClientAppConfig["branding"]["homeScreen"]>) {
    if (!config) return;
    patchConfig({
      branding: {
        ...config.branding,
        homeScreen: {
          name: config.branding.homeScreen?.name ?? config.branding.appName.slice(0, 12),
          iconDataUrl: config.branding.homeScreen?.iconDataUrl ?? null,
          ...patch,
        },
      },
    });
  }

  function patchHeader(header: CoachClientAppConfig["header"]) {
    if (!config) return;
    patchConfig({ header });
  }

  function selectModule(key: ClientAppModuleKey) {
    setSelectedKey(key);
    setSelectedHeaderKey(null);
  }

  function selectHeaderElement(key: HeaderElementKey | null) {
    setSelectedHeaderKey(key);
    setSelectedKey(null);
  }

  if (loading) {
    return <div className="empty-state">Loading client app settings…</div>;
  }

  if (!config) {
    return (
      <div className="empty-state">
        <p className="error">{error || "Could not load settings."}</p>
        <button type="button" className="btn" onClick={() => void load()}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="client-app-editor">
      <div className="client-app-toolbar">
        <p className="muted" style={{ margin: 0, flex: 1 }}>
          Layout and branding only — edit check-in forms on{" "}
          <Link to="/forms">Forms</Link>, challenges and resources on{" "}
          <Link to="/content">Client content</Link>. Cardio targets and supplements per client are
          under each client profile.
        </p>
        <button type="button" className="btn" onClick={() => void save()} disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>

      {message ? <p className="client-app-banner">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      <PortalUrlSection />

      <div className="client-app-tabs" role="tablist">
        {(
          [
            ["layout", "Layout"],
            ["branding", "Colours & branding"],
            ["login", "Login screen"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            className={`tab${tab === id ? " active" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="client-app-workspace">
        <div className="client-app-main">
          {tab === "layout" ? (
            <>
              <HeaderLayoutEditor
                header={config.header ?? defaultClientAppHeader()}
                selectedKey={selectedHeaderKey}
                onSelect={selectHeaderElement}
                onChange={patchHeader}
              />

              <section className="panel">
                <div className="panel-header client-app-category-header">
                  <h2>Categories &amp; modules</h2>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      patchConfig({ sections: addSection(config.sections) })
                    }
                  >
                    Add category
                  </button>
                </div>
                <p className="muted" style={{ margin: "0 0 0.75rem", fontSize: "0.875rem" }}>
                  Drag a module by the ⋮⋮ handle. Drop on the <strong>top half</strong> of another
                  row to move above it, the <strong>bottom half</strong> to move below, or the{" "}
                  <strong>right edge</strong> to place side by side — navigation buttons with
                  widgets, or two navigation buttons together (the row shrinks to make room).
                </p>
                <div
                  className="panel-body client-app-categories"
                  onDragOver={(e) => {
                    if (!dragSectionId) return;
                    e.preventDefault();
                  }}
                  onDrop={(e) => {
                    if (!dragSectionId || !config) return;
                    handleSectionDrop(e, sectionDropIndex ?? config.sections.length);
                  }}
                >
                  {(() => {
                    const draggedSection = dragSectionId
                      ? config.sections.find((s) => s.id === dragSectionId)
                      : null;
                    const draggedAccent: NavIconColor | null = draggedSection
                      ? MODULE_COLOR_OPTIONS[
                          sectionAccentIndex(draggedSection.id) % MODULE_COLOR_OPTIONS.length
                        ]
                      : null;
                    const draggedModuleCount = draggedSection
                      ? modulesForSection(config.modules, draggedSection.id, true).length
                      : 0;

                    return config.sections.map((section, sectionIndex) => {
                      const sectionMods = modulesForSection(config.modules, section.id, true);
                      const accent: NavIconColor =
                        MODULE_COLOR_OPTIONS[sectionIndex % MODULE_COLOR_OPTIONS.length];
                      const categoryStyle = {
                        "--category-accent": NAV_ICON_COLORS[accent],
                        "--category-accent-bg": NAV_ICON_BACKGROUNDS[accent],
                      } as CSSProperties;
                      const isDraggingSection = dragSectionId === section.id;

                      return (
                        <Fragment key={section.id}>
                          {dragSectionId &&
                          draggedSection &&
                          draggedAccent &&
                          sectionDropIndex === sectionIndex ? (
                            <CategoryGhost
                              section={draggedSection}
                              moduleCount={draggedModuleCount}
                              accent={draggedAccent}
                            />
                          ) : null}
                          <div
                            className={[
                              "client-app-category",
                              isDraggingSection ? "dragging" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            style={categoryStyle}
                            onDragOver={(e) => handleSectionDragOver(e, sectionIndex)}
                            onDrop={handleSectionDrop}
                          >
                            <div className="client-app-category-title-row">
                              <span
                                className="client-app-category-drag"
                                draggable
                                title="Drag to reorder category"
                                aria-label={`Drag to reorder ${section.title}`}
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  setDragKey(null);
                                  setDragSectionId(section.id);
                                  setSectionDropIndex(sectionIndex);
                                  e.dataTransfer.effectAllowed = "move";
                                }}
                                onDragEnd={clearSectionDrag}
                              >
                                ⋮⋮
                              </span>
                              <span className="client-app-category-accent" aria-hidden />
                              <input
                                className="client-app-category-input"
                                value={section.title}
                                placeholder="Category name (optional)"
                                aria-label="Category name"
                                onChange={(e) =>
                                  patchConfig({
                                    sections: renameSection(
                                      config.sections,
                                      section.id,
                                      e.target.value
                                    ),
                                  })
                                }
                              />
                              {config.sections.length > 1 ? (
                                <div className="client-app-category-actions">
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm client-app-order-btn"
                                    disabled={sectionIndex === 0}
                                    aria-label={`Move ${section.title} up`}
                                    onClick={() =>
                                      patchConfig(moveSectionWithModules(config, section.id, "up"))
                                    }
                                  >
                                    ↑
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm client-app-order-btn"
                                    disabled={sectionIndex === config.sections.length - 1}
                                    aria-label={`Move ${section.title} down`}
                                    onClick={() =>
                                      patchConfig(
                                        moveSectionWithModules(config, section.id, "down")
                                      )
                                    }
                                  >
                                    ↓
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() =>
                                      handleRemoveSection(
                                        section.id,
                                        section.title,
                                        sectionMods.length
                                      )
                                    }
                                  >
                                    Remove
                                  </button>
                                </div>
                              ) : null}
                            </div>
                            <ul
                              className={[
                                "client-app-module-list",
                                "client-app-category-drop",
                                dragKey ? "module-drag-active" : "",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                              onDragOver={(e) => {
                                if (dragSectionId) return;
                                allowModuleDrop(e);
                              }}
                              onDrop={(e) => handleModuleListDrop(e, section.id)}
                            >
                              {sectionMods.length === 0 ? (
                                <li className="client-app-drop-hint">Drag modules here</li>
                              ) : (
                                layoutSectionModules(sectionMods).map((item, itemIndex) => {
                                  const layoutItems = layoutSectionModules(sectionMods);
                                  if (item.type === "pair") {
                                    return (
                                      <PairedModuleRow
                                        key={item.mods[0].rowGroup ?? item.mods[0].key}
                                        mods={item.mods}
                                        dragKey={dragKey}
                                        dropZone={
                                          moduleDropHint?.targetKey === item.mods[0].key &&
                                          moduleDropHint.sectionId === section.id
                                            ? moduleDropHint.zone === "pair"
                                              ? null
                                              : moduleDropHint.zone
                                            : null
                                        }
                                        selectedKey={selectedKey}
                                        canMoveUp={itemIndex > 0}
                                        canMoveDown={itemIndex < layoutItems.length - 1}
                                        onSelect={selectModule}
                                        onDragStart={(key) => startModuleDrag(key)}
                                        onDragEnd={scheduleEndModuleDrag}
                                        onMoveUp={() =>
                                          patchConfig({
                                            modules: moveSectionLayoutItem(
                                              config.modules,
                                              config.sections,
                                              section.id,
                                              itemIndex,
                                              "up"
                                            ),
                                          })
                                        }
                                        onMoveDown={() =>
                                          patchConfig({
                                            modules: moveSectionLayoutItem(
                                              config.modules,
                                              config.sections,
                                              section.id,
                                              itemIndex,
                                              "down"
                                            ),
                                          })
                                        }
                                        onHide={(key) =>
                                          patchConfig({
                                            modules: hideModule(
                                              config.modules,
                                              config.sections,
                                              key
                                            ),
                                          })
                                        }
                                        onUnpair={() =>
                                          patchConfig({
                                            modules: unpairModule(
                                              config.modules,
                                              config.sections,
                                              item.mods[0].key
                                            ),
                                          })
                                        }
                                        onDragOver={(e) => {
                                          if (dragSectionId || !dragKey) return;
                                          allowModuleDrop(e);
                                          const zone = detectModuleDropZone(
                                            e,
                                            e.currentTarget as HTMLElement,
                                            false
                                          );
                                          setModuleDropHint({
                                            sectionId: section.id,
                                            targetKey: item.mods[0].key,
                                            zone,
                                          });
                                        }}
                                        onDragLeave={(e) => {
                                          const related = e.relatedTarget as Node | null;
                                          if (related && e.currentTarget.contains(related)) return;
                                          setModuleDropHint((prev) =>
                                            prev?.targetKey === item.mods[0].key ? null : prev
                                          );
                                        }}
                                        onDrop={(e) => {
                                          if (dragSectionId || !dragKey) return;
                                          allowModuleDrop(e);
                                          const sourceKey = resolveDragKey(e);
                                          if (!sourceKey) return;
                                          const zone =
                                            moduleDropHint?.targetKey === item.mods[0].key
                                              ? moduleDropHint.zone
                                              : detectModuleDropZone(
                                                  e,
                                                  e.currentTarget as HTMLElement,
                                                  false
                                                );
                                          markModuleDropHandled();
                                          patchConfig({
                                            modules: moveModuleInSectionLayout(
                                              config.modules,
                                              config.sections,
                                              sourceKey,
                                              section.id,
                                              item.mods[0].key,
                                              zone === "pair" ? "after" : zone
                                            ),
                                          });
                                          endModuleDrag();
                                        }}
                                      />
                                    );
                                  }

                                  const mod = item.mod;
                                  const canPair =
                                    !!dragKey &&
                                    canPairModules(config.modules, dragKey, mod.key);
                                  return (
                                    <ModuleRow
                                      key={mod.key}
                                      mod={mod}
                                      selected={selectedKey === mod.key}
                                      nestBadge={
                                        mod.key === "daily_checkin" &&
                                        weeklyNestedInDaily(config.modules)
                                          ? "+ Weekly button"
                                          : undefined
                                      }
                                      canMoveUp={itemIndex > 0}
                                      canMoveDown={itemIndex < layoutItems.length - 1}
                                      isDragSource={dragKey === mod.key}
                                      allowPairDrop={canPair}
                                      dropZone={
                                        moduleDropHint?.targetKey === mod.key &&
                                        moduleDropHint.sectionId === section.id
                                          ? moduleDropHint.zone
                                          : null
                                      }
                                      onDropZoneChange={(zone) => {
                                        if (!zone || !dragKey) {
                                          setModuleDropHint((prev) =>
                                            prev?.targetKey === mod.key ? null : prev
                                          );
                                          return;
                                        }
                                        setModuleDropHint({
                                          sectionId: section.id,
                                          targetKey: mod.key,
                                          zone,
                                        });
                                      }}
                                      onDropRow={(e, zone) =>
                                        handleModuleRowDrop(e, section.id, mod, zone)
                                      }
                                      onSelect={() => selectModule(mod.key)}
                                      onDragStart={() => startModuleDrag(mod.key)}
                                      onDragEnd={scheduleEndModuleDrag}
                                      onMoveUp={() =>
                                        patchConfig({
                                          modules: moveSectionLayoutItem(
                                            config.modules,
                                            config.sections,
                                            section.id,
                                            itemIndex,
                                            "up"
                                          ),
                                        })
                                      }
                                      onMoveDown={() =>
                                        patchConfig({
                                          modules: moveSectionLayoutItem(
                                            config.modules,
                                            config.sections,
                                            section.id,
                                            itemIndex,
                                            "down"
                                          ),
                                        })
                                      }
                                      onHide={() =>
                                        patchConfig({
                                          modules: hideModule(
                                            config.modules,
                                            config.sections,
                                            mod.key
                                          ),
                                        })
                                      }
                                    />
                                  );
                                })
                              )}
                            </ul>
                          </div>
                        </Fragment>
                      );
                    });
                  })()}
                  {dragSectionId &&
                  sectionDropIndex === config.sections.length &&
                  config.sections.find((s) => s.id === dragSectionId) ? (
                    <CategoryGhost
                      section={config.sections.find((s) => s.id === dragSectionId)!}
                      moduleCount={modulesForSection(
                        config.modules,
                        dragSectionId,
                        true
                      ).length}
                      accent={
                        MODULE_COLOR_OPTIONS[
                          sectionAccentIndex(dragSectionId) % MODULE_COLOR_OPTIONS.length
                        ]
                      }
                    />
                  ) : null}
                </div>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <h2>Bottom navigation</h2>
                </div>
                <div className="panel-body">
                  <TabBarEditor
                    tabs={tabModules}
                    selectedKey={selectedKey}
                    dragKey={dragKey}
                    onSelect={selectModule}
                    onDragStart={(key) => startModuleDrag(key)}
                    onDragEnd={scheduleEndModuleDrag}
                    onMoveUp={(key) =>
                      patchConfig({
                        modules: moveModuleWithinTabBar(
                          config.modules,
                          config.sections,
                          key,
                          "up"
                        ),
                      })
                    }
                    onMoveDown={(key) =>
                      patchConfig({
                        modules: moveModuleWithinTabBar(
                          config.modules,
                          config.sections,
                          key,
                          "down"
                        ),
                      })
                    }
                    onRemove={(key) =>
                      patchConfig({
                        modules: removeModuleFromTabBar(
                          config.modules,
                          config.sections,
                          key,
                          config.sections[0]?.id ?? "routine"
                        ),
                      })
                    }
                    onDropAt={(index, dropKey) => {
                      const key = dropKey ?? resolveDragKey();
                      if (!key) return;
                      markModuleDropHandled();
                      const dragged = config.modules.find((m) => m.key === key);
                      if (!dragged || isWidgetModule(dragged)) return;
                      patchConfig({
                        modules: moveModuleToTabBar(
                          config.modules,
                          config.sections,
                          key,
                          index
                        ),
                      });
                      endModuleDrag();
                    }}
                  />
                </div>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <h2>Hidden modules</h2>
                </div>
                <div className="panel-body">
                  <ul
                    className="client-app-module-list hidden-zone"
                    onDragOver={(e) => allowModuleDrop(e)}
                    onDrop={(e) => {
                      e.preventDefault();
                      const key = resolveDragKey(e);
                      if (!key) return;
                      markModuleDropHandled();
                      patchConfig({
                        modules: hideModule(config.modules, config.sections, key),
                      });
                      endModuleDrag();
                    }}
                  >
                    {hidden.length === 0 ? (
                      <li className="client-app-drop-hint">Drag here to hide from app</li>
                    ) : (
                      hidden.map((mod, index) => (
                        <ModuleRow
                          key={mod.key}
                          mod={mod}
                          dimmed
                          selected={selectedKey === mod.key}
                          canMoveUp={index > 0}
                          canMoveDown={index < hidden.length - 1}
                          onSelect={() => selectModule(mod.key)}
                          onDragStart={() => startModuleDrag(mod.key)}
                          onDragEnd={scheduleEndModuleDrag}
                          onMoveUp={() =>
                            patchConfig({
                              modules: moveHiddenModule(
                                config.modules,
                                config.sections,
                                mod.key,
                                "up"
                              ),
                            })
                          }
                          onMoveDown={() =>
                            patchConfig({
                              modules: moveHiddenModule(
                                config.modules,
                                config.sections,
                                mod.key,
                                "down"
                              ),
                            })
                          }
                          onShow={() =>
                            patchConfig({
                              modules: showModuleInSection(
                                config.modules,
                                config.sections,
                                mod.key,
                                config.sections[0]?.id ?? mod.sectionId
                              ),
                            })
                          }
                        />
                      ))
                    )}
                  </ul>
                </div>
              </section>

              {selectedModule ? (
                <section className="panel">
                  <div className="panel-header">
                    <h2>{selectedModule.label}</h2>
                  </div>
                  <div className="panel-body client-app-module-settings">
                    <p className="muted" style={{ marginTop: 0 }}>
                      Customise how this module appears. Content (forms, plans, check-ins) is
                      managed elsewhere.
                    </p>
                    <p className="muted" style={{ marginTop: 0 }}>
                      Type:{" "}
                      {isWidgetModule(selectedModule)
                        ? "Home widget (inline on the home screen)"
                        : "Navigation button"}
                      {selectedModule.rowGroup ? " · Paired side by side with another module" : ""}
                      {isTabBarModule(selectedModule) ? " · Bottom tab bar" : ""}
                    </p>
                    {isTabBarModule(selectedModule) ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          patchConfig({
                            modules: removeModuleFromTabBar(
                              config.modules,
                              config.sections,
                              selectedModule.key,
                              config.sections[0]?.id ?? selectedModule.sectionId
                            ),
                          })
                        }
                      >
                        Move to home screen
                      </button>
                    ) : null}
                    {selectedModule.rowGroup ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          patchConfig({
                            modules: unpairModule(
                              config.modules,
                              config.sections,
                              selectedModule.key
                            ),
                          })
                        }
                      >
                        Unpair side-by-side layout
                      </button>
                    ) : null}
                    {CHECK_IN_MODULE_KEYS.has(selectedModule.key) ? (
                      <div className="field">
                        <label>
                          {selectedModule.key === "weekly_check_in" &&
                          selectedModule.nestedIn === "daily_checkin"
                            ? "Button inside daily widget"
                            : "Display on home"}
                        </label>
                        <p className="muted client-app-field-hint">
                          {selectedModule.key === "weekly_check_in" &&
                          selectedModule.nestedIn === "daily_checkin"
                            ? "Choose how the weekly check-in appears inside the daily check-in card. Very minimal uses a light bordered button below the daily CTA."
                            : "Choose a full card widget or a button. Buttons can sit side by side with other widgets when paired or set to half width."}
                        </p>
                        <div className="client-app-module-layout-grid">
                          {widgetDisplayOptionsForModule(selectedModule).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={[
                                "client-app-module-layout-option",
                                (selectedModule.widgetDisplay ?? "full") === opt.id
                                  ? "active"
                                  : "",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                              onClick={() =>
                                patchModule(selectedModule.key, { widgetDisplay: opt.id })
                              }
                            >
                              <strong>{opt.label}</strong>
                              <span className="muted">{opt.hint}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {selectedModule.key === "daily_checkin" ? (
                      <div className="field client-app-nest-field">
                        <label>Weekly check-in inside daily widget</label>
                        <p className="muted client-app-field-hint">
                          Nests the weekly check-in as a button inside the daily check-in card
                          (full widget or simple daily button). Defaults to the very minimal
                          bordered style shown below the daily CTA.
                        </p>
                        <label className="client-app-toggle-row">
                          <input
                            type="checkbox"
                            checked={Boolean(weeklyNestedInDaily(config.modules))}
                            onChange={(e) =>
                              patchConfig({
                                modules: setWeeklyNestedInDaily(
                                  config.modules,
                                  e.target.checked
                                ),
                              })
                            }
                          />
                          <span>Include weekly check-in button</span>
                        </label>
                        {weeklyNestedInDaily(config.modules) ? (
                          <>
                            <div className="field" style={{ marginTop: "0.75rem", marginBottom: 0 }}>
                              <label>Weekly button visibility</label>
                              <p className="muted client-app-field-hint" style={{ marginBottom: "0.5rem" }}>
                                Uses the client&apos;s weekly check-in day from Weekly check-ins.
                              </p>
                              <div className="client-app-theme-toggle">
                                <button
                                  type="button"
                                  className={[
                                    "btn btn-sm",
                                    (config.modules.find((m) => m.key === "daily_checkin")
                                      ?.weeklyButtonVisibility ?? "always") === "always"
                                      ? "active"
                                      : "btn-secondary",
                                  ]
                                    .filter(Boolean)
                                    .join(" ")}
                                  onClick={() =>
                                    patchModule("daily_checkin", { weeklyButtonVisibility: "always" })
                                  }
                                >
                                  Always show
                                </button>
                                <button
                                  type="button"
                                  className={[
                                    "btn btn-sm",
                                    config.modules.find((m) => m.key === "daily_checkin")
                                      ?.weeklyButtonVisibility === "check_in_day"
                                      ? "active"
                                      : "btn-secondary",
                                  ]
                                    .filter(Boolean)
                                    .join(" ")}
                                  onClick={() =>
                                    patchModule("daily_checkin", {
                                      weeklyButtonVisibility: "check_in_day",
                                    })
                                  }
                                >
                                  Check-in days only
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ marginTop: "0.75rem" }}
                              onClick={() => selectModule("weekly_check_in")}
                            >
                              Edit weekly button label
                            </button>
                          </>
                        ) : null}
                      </div>
                    ) : null}
                    {selectedModule.key === "weekly_check_in" &&
                    selectedModule.nestedIn === "daily_checkin" ? (
                      <div className="client-app-nest-notice">
                        <p className="muted" style={{ margin: 0 }}>
                          This module is nested inside the Daily Check-in widget. Pick the button
                          style under Display on home, or edit the label below.
                        </p>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            patchConfig({
                              modules: setWeeklyNestedInDaily(config.modules, false),
                            })
                          }
                        >
                          Show as separate widget on home
                        </button>
                      </div>
                    ) : null}
                    {isWidgetModule(selectedModule) && !selectedModule.nestedIn ? (
                      <div className="field">
                        <label>Side by side layout</label>
                        <p className="muted client-app-field-hint">
                          Show this widget at half width so it can sit beside another widget or
                          button. Drag a module onto the right edge of another to pair them, or
                          set both to side by side and place them next to each other in the list.
                        </p>
                        <div className="client-app-module-layout-grid">
                          <button
                            type="button"
                            className={[
                              "client-app-module-layout-option",
                              (selectedModule.moduleSize ?? "inherit") !== "half" ? "active" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            onClick={() =>
                              patchModule(selectedModule.key, { moduleSize: "inherit" })
                            }
                          >
                            <strong>Full width</strong>
                            <span className="muted">Single column on the home screen</span>
                          </button>
                          <button
                            type="button"
                            className={[
                              "client-app-module-layout-option",
                              (selectedModule.moduleSize ?? "inherit") === "half" ? "active" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            onClick={() =>
                              patchModule(selectedModule.key, { moduleSize: "half" })
                            }
                          >
                            <strong>Side by side</strong>
                            <span className="muted">Half width — pairs with the module beside it</span>
                          </button>
                        </div>
                      </div>
                    ) : null}
                    <div className="field">
                      <label>{isWidgetModule(selectedModule) ? "Widget scale" : "Size"}</label>
                      <p className="muted client-app-field-hint">
                        {isWidgetModule(selectedModule)
                          ? "Optional compact or large styling. Width is controlled above with full width or side by side."
                          : "Control width and scale on the home screen. Half width modules sit side-by-side when placed next to each other (or paired by dragging)."}
                      </p>
                      <div className="client-app-module-layout-grid">
                        {(isWidgetModule(selectedModule)
                          ? MODULE_SIZE_OPTIONS.filter((opt) => opt.id !== "half")
                          : MODULE_SIZE_OPTIONS
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className={[
                              "client-app-module-layout-option",
                              (selectedModule.moduleSize ?? "inherit") === opt.id
                                ? "active"
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            onClick={() =>
                              patchModule(selectedModule.key, { moduleSize: opt.id })
                            }
                          >
                            <strong>{opt.label}</strong>
                            <span className="muted">{opt.hint}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    {!isWidgetModule(selectedModule) ? (
                      <div className="field">
                        <label>Button style</label>
                        <p className="muted client-app-field-hint">
                          Subtitle and row height for navigation buttons. Pick{" "}
                          <strong>Use home default</strong> to follow Home layout default, or
                          override just this module.
                        </p>
                        <div className="client-app-module-layout-grid">
                          {MODULE_LAYOUT_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={[
                                "client-app-module-layout-option",
                                (selectedModule.moduleLayout ?? "inherit") === opt.id
                                  ? "active"
                                  : "",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                              onClick={() =>
                                patchModule(selectedModule.key, { moduleLayout: opt.id })
                              }
                            >
                              <strong>{opt.label}</strong>
                              <span className="muted">{opt.hint}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    <div className="field">
                      <label>Label</label>
                      <input
                        value={selectedModule.label}
                        onChange={(e) =>
                          patchModule(selectedModule.key, { label: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Subtitle</label>
                      <input
                        value={selectedModule.subtitle}
                        onChange={(e) =>
                          patchModule(selectedModule.key, { subtitle: e.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>Section</label>
                      <select
                        value={selectedModule.sectionId}
                        disabled={isTabBarModule(selectedModule)}
                        onChange={(e) =>
                          patchModule(selectedModule.key, { sectionId: e.target.value })
                        }
                      >
                        {config.sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {sectionDisplayTitle(s)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="settings-grid">
                      <div className="field">
                        <label>Icon</label>
                        <select
                          value={selectedModule.icon}
                          onChange={(e) =>
                            patchModule(selectedModule.key, { icon: e.target.value })
                          }
                        >
                          {MODULE_ICON_OPTIONS.map((icon) => (
                            <option key={icon} value={icon}>
                              {icon}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label>Icon colour</label>
                        <select
                          value={selectedModule.iconColor}
                          onChange={(e) =>
                            patchModule(selectedModule.key, { iconColor: e.target.value })
                          }
                        >
                          {MODULE_COLOR_OPTIONS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </section>
              ) : null}

              <section className="panel">
                <div className="panel-header">
                  <h2>Home layout default</h2>
                </div>
                <div className="panel-body">
                  <p className="muted" style={{ marginTop: 0 }}>
                    Default display for navigation buttons. Override any module under its settings
                    with Standard, Compact, or Minimal.
                  </p>
                  <div className="client-app-layout-grid">
                    {LAYOUT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`client-app-layout-card${config.layout === opt.id ? " active" : ""}`}
                        onClick={() => patchConfig({ layout: opt.id })}
                      >
                        <strong>{opt.label}</strong>
                        <span className="muted">{opt.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </>
          ) : null}

          {tab === "branding" ? (
            <section className="panel">
              <div className="panel-header">
                <h2>Branding</h2>
              </div>
              <div className="panel-body">
                <div className="field">
                  <label>App name</label>
                  <input
                    value={config.branding.appName}
                    onChange={(e) =>
                      patchConfig({
                        branding: { ...config.branding, appName: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="field">
                  <label>Logo</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => onLogoFile(e.target.files?.[0] ?? null)}
                  />
                  {config.branding.logoDataUrl ? (
                    <div className="client-app-logo-preview">
                      <img src={config.branding.logoDataUrl} alt="Coach logo preview" />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          patchConfig({
                            branding: { ...config.branding, logoDataUrl: null },
                          })
                        }
                      >
                        Remove logo
                      </button>
                    </div>
                  ) : (
                    <p className="muted">
                      PNG or JPEG, max 200 KB. Used in the app header and login screen. Arrange
                      logo, title, and buttons under the Layout tab.
                    </p>
                  )}
                </div>

                <div className="field">
                  <label>Add to Home Screen</label>
                  <p className="muted" style={{ marginTop: 0 }}>
                    Shown when clients tap Share → Add to Home Screen on iPhone (and similar on
                    Android). Use a square logo; 180×180 px works best.
                  </p>
                </div>
                <div className="field">
                  <label>Home screen name</label>
                  <input
                    value={config.branding.homeScreen?.name ?? ""}
                    maxLength={12}
                    placeholder="e.g. YourPT"
                    onChange={(e) => patchHomeScreen({ name: e.target.value })}
                  />
                  <p className="muted">Short name under the icon (max 12 characters).</p>
                </div>
                <div className="field">
                  <label>Home screen icon</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => onHomeScreenIconFile(e.target.files?.[0] ?? null)}
                  />
                  {config.branding.homeScreen?.iconDataUrl ? (
                    <div className="client-app-logo-preview">
                      <img
                        src={config.branding.homeScreen.iconDataUrl}
                        alt="Home screen icon preview"
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => patchHomeScreen({ iconDataUrl: null })}
                      >
                        Remove icon
                      </button>
                    </div>
                  ) : (
                    <p className="muted">
                      PNG or JPEG recommended. Falls back to your header logo, then the default app
                      icon.
                    </p>
                  )}
                  {config.branding.logoDataUrl ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ marginTop: 8 }}
                      onClick={() =>
                        patchHomeScreen({ iconDataUrl: config.branding.logoDataUrl })
                      }
                    >
                      Use header logo as home screen icon
                    </button>
                  ) : null}
                </div>
                <div className="field">
                  <label>Default theme</label>
                  <div className="client-app-theme-toggle">
                    <button
                      type="button"
                      className={`btn btn-secondary${config.theme.mode === "light" ? " active" : ""}`}
                      onClick={() => patchConfig({ theme: { ...config.theme, mode: "light" } })}
                    >
                      Light
                    </button>
                    <button
                      type="button"
                      className={`btn btn-secondary${config.theme.mode === "dark" ? " active" : ""}`}
                      onClick={() => patchConfig({ theme: { ...config.theme, mode: "dark" } })}
                    >
                      Dark
                    </button>
                  </div>
                </div>
                <ThemeColorField
                  label="Background colour"
                  value={config.theme.backgroundColor}
                  defaultPreview={config.theme.mode === "light" ? "#f6f7fb" : "#0b0f19"}
                  hint="Pick any colour or enter a hex code. Reset to use the default for the selected theme."
                  onChange={(backgroundColor) =>
                    patchConfig({ theme: { ...config.theme, backgroundColor } })
                  }
                />
                <ThemeColorField
                  label="Accent / button colour"
                  value={config.theme.buttonColor}
                  defaultPreview="#8b5cf6"
                  hint="Used for buttons, links, and highlights in the client app."
                  onChange={(buttonColor) =>
                    patchConfig({ theme: { ...config.theme, buttonColor } })
                  }
                />
                <ThemeColorField
                  label="Title text colour"
                  value={config.theme.titleColor ?? ""}
                  defaultPreview={config.theme.mode === "light" ? "#0b1020" : "#f3f5ff"}
                  hint="Main heading and title text across the client app. Reset to use the default for the selected theme."
                  onChange={(titleColor) =>
                    patchConfig({ theme: { ...config.theme, titleColor } })
                  }
                />
                <ThemeColorField
                  label="Button text colour"
                  value={config.theme.buttonTextColor ?? ""}
                  defaultPreview="#ffffff"
                  hint="Text on primary buttons. Reset to auto-pick a readable colour from the button background."
                  onChange={(buttonTextColor) =>
                    patchConfig({ theme: { ...config.theme, buttonTextColor } })
                  }
                />
              </div>
            </section>
          ) : null}

          {tab === "login" ? (
            <section className="panel">
              <div className="panel-header">
                <h2>Login screen</h2>
              </div>
              <div className="panel-body">
                <div className="field">
                  <label>Title</label>
                  <input
                    value={config.login.title}
                    onChange={(e) =>
                      patchConfig({ login: { ...config.login, title: e.target.value } })
                    }
                  />
                </div>
                <div className="field">
                  <label>Subtitle</label>
                  <input
                    value={config.login.subtitle}
                    onChange={(e) =>
                      patchConfig({ login: { ...config.login, subtitle: e.target.value } })
                    }
                  />
                </div>
                <p className="muted">
                  Uses the same logo and colours from the branding tab.
                </p>
              </div>
            </section>
          ) : null}
        </div>

        <aside className="client-app-preview-panel">
          <div className="client-app-preview-header">
            <div>
              <h2>Live preview</h2>
              <p className="muted">See how your clients will experience the app.</p>
            </div>
            <div className="client-app-theme-toggle">
              <button
                type="button"
                className={`btn btn-secondary btn-sm${previewMode === "light" ? " active" : ""}`}
                onClick={() => setPreviewMode("light")}
              >
                Light
              </button>
              <button
                type="button"
                className={`btn btn-secondary btn-sm${previewMode === "dark" ? " active" : ""}`}
                onClick={() => setPreviewMode("dark")}
              >
                Dark
              </button>
            </div>
          </div>
          <ClientAppPreview config={config} previewMode={previewMode} />
        </aside>
      </div>
    </div>
  );
}
