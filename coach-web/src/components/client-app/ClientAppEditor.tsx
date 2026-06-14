import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { fetchCoachClientAppConfig, saveCoachClientAppConfig } from "../../api";
import type {
  ClientAppLayout,
  ClientAppModule,
  ClientAppModuleKey,
  CoachClientAppConfig,
} from "../../types/clientApp";
import { MODULE_COLOR_OPTIONS, MODULE_ICON_OPTIONS } from "../../types/clientApp";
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
  addSection,
  hiddenModules,
  hideModule,
  moveModuleToSection,
  moveHiddenModule,
  moveModuleWithinSection,
  modulesForSection,
  removeSection,
  renameSection,
  showModuleInSection,
} from "../../lib/moduleLayoutUtils";
import { ClientAppPreview } from "./ClientAppPreview";
import { ModuleRow } from "./ModuleRow";
import { PortalUrlSection } from "./PortalUrlSection";

type EditorTab = "layout" | "branding" | "login";

const LAYOUT_OPTIONS: { id: ClientAppLayout; label: string; hint: string }[] = [
  { id: "standard", label: "Standard", hint: "Sections with icons" },
  { id: "compact", label: "Compact", hint: "Smaller cards" },
  { id: "minimal", label: "Minimal", hint: "Clean and simple" },
];

const BG_PRESETS = ["", "#0b0f19", "#111827", "#f6f7fb", "#ffffff", "#eff6ff", "#faf5ff"];
const BTN_PRESETS = ["", "#8b5cf6", "#3b82f6", "#14b8a6", "#22c55e", "#f97316", "#ec4899"];

export function ClientAppEditor() {
  const [config, setConfig] = useState<CoachClientAppConfig | null>(null);
  const [tab, setTab] = useState<EditorTab>("layout");
  const [selectedKey, setSelectedKey] = useState<ClientAppModuleKey | null>(null);
  const [previewMode, setPreviewMode] = useState<"light" | "dark">("dark");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [dragKey, setDragKey] = useState<ClientAppModuleKey | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchCoachClientAppConfig();
      setConfig({
        ...data.config,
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

  const selectedModule = useMemo(
    () => config?.modules.find((m) => m.key === selectedKey) ?? null,
    [config, selectedKey]
  );

  const dailyCheckin = config?.modules.find((m) => m.key === "daily_checkin");

  function patchConfig(patch: Partial<CoachClientAppConfig>) {
    setConfig((prev) => (prev ? { ...prev, ...patch } : prev));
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
      setConfig(data.config);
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
          <Link to="/forms">Forms</Link>. Cardio targets and supplements per client are under each
          client profile.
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
              <section className="panel">
                <div className="panel-header">
                  <h2>Daily check-in</h2>
                </div>
                <div className="panel-body">
                  <label className="client-app-toggle">
                    <input
                      type="checkbox"
                      checked={dailyCheckin?.enabled !== false}
                      onChange={(e) =>
                        patchModule("daily_checkin", { enabled: e.target.checked })
                      }
                    />
                    Show streak card and daily check-in on the home screen
                  </label>
                </div>
              </section>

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
                <div className="panel-body client-app-categories">
                  {config.sections.map((section, sectionIndex) => {
                    const sectionMods = modulesForSection(config.modules, section.id, true);
                    const accent: NavIconColor =
                      MODULE_COLOR_OPTIONS[sectionIndex % MODULE_COLOR_OPTIONS.length];
                    const categoryStyle = {
                      "--category-accent": NAV_ICON_COLORS[accent],
                      "--category-accent-bg": NAV_ICON_BACKGROUNDS[accent],
                    } as CSSProperties;
                    return (
                      <div
                        key={section.id}
                        className="client-app-category"
                        style={categoryStyle}
                      >
                        <div className="client-app-category-title-row">
                          <span className="client-app-category-accent" aria-hidden />
                          <input
                            className="client-app-category-input"
                            value={section.title}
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
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => patchConfig(removeSection(config, section.id))}
                            >
                              Remove
                            </button>
                          ) : null}
                        </div>
                        <ul
                          className="client-app-module-list client-app-category-drop"
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (!dragKey) return;
                            patchConfig({
                              modules: moveModuleToSection(
                                config.modules,
                                config.sections,
                                dragKey,
                                section.id,
                                sectionMods.length,
                                true
                              ),
                            });
                            setDragKey(null);
                          }}
                        >
                          {sectionMods.length === 0 ? (
                            <li className="client-app-drop-hint">
                              Drag modules here
                            </li>
                          ) : (
                            sectionMods.map((mod, index) => (
                              <ModuleRow
                                key={mod.key}
                                mod={mod}
                                selected={selectedKey === mod.key}
                                canMoveUp={index > 0}
                                canMoveDown={index < sectionMods.length - 1}
                                onSelect={() => setSelectedKey(mod.key)}
                                onDragStart={() => setDragKey(mod.key)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                  e.stopPropagation();
                                  if (!dragKey) return;
                                  patchConfig({
                                    modules: moveModuleToSection(
                                      config.modules,
                                      config.sections,
                                      dragKey,
                                      section.id,
                                      index,
                                      true
                                    ),
                                  });
                                  setDragKey(null);
                                }}
                                onMoveUp={() =>
                                  patchConfig({
                                    modules: moveModuleWithinSection(
                                      config.modules,
                                      config.sections,
                                      mod.key,
                                      "up"
                                    ),
                                  })
                                }
                                onMoveDown={() =>
                                  patchConfig({
                                    modules: moveModuleWithinSection(
                                      config.modules,
                                      config.sections,
                                      mod.key,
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
                            ))
                          )}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <h2>Hidden modules</h2>
                </div>
                <div className="panel-body">
                  <ul
                    className="client-app-module-list hidden-zone"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (!dragKey) return;
                      patchConfig({
                        modules: hideModule(config.modules, config.sections, dragKey),
                      });
                      setDragKey(null);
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
                          onSelect={() => setSelectedKey(mod.key)}
                          onDragStart={() => setDragKey(mod.key)}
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
                        onChange={(e) =>
                          patchModule(selectedModule.key, { sectionId: e.target.value })
                        }
                      >
                        {config.sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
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
                  <h2>Bottom navigation</h2>
                </div>
                <div className="panel-body">
                  <ul className="client-app-module-list">
                    {[...config.navigation.tabs]
                      .sort((a, b) => a.order - b.order)
                      .map((tab) => (
                        <li key={tab.key} className="client-app-module-row">
                          <span className="client-app-module-label">{tab.label}</span>
                          <label className="client-app-toggle compact">
                            <input
                              type="checkbox"
                              checked={tab.enabled}
                              onChange={(e) =>
                                patchConfig({
                                  navigation: {
                                    tabs: config.navigation.tabs.map((t) =>
                                      t.key === tab.key ? { ...t, enabled: e.target.checked } : t
                                    ),
                                  },
                                })
                              }
                            />
                            Visible
                          </label>
                        </li>
                      ))}
                  </ul>
                </div>
              </section>

              <section className="panel">
                <div className="panel-header">
                  <h2>Home layout</h2>
                </div>
                <div className="panel-body">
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
                    <p className="muted">PNG or JPEG, max 200 KB. Shown in the app header.</p>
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
                <div className="field">
                  <label>Background colour</label>
                  <div className="client-app-swatches">
                    {BG_PRESETS.map((hex) => (
                      <button
                        key={hex || "default"}
                        type="button"
                        title={hex || "Default"}
                        className={`client-app-swatch${config.theme.backgroundColor === hex ? " active" : ""}`}
                        style={{ background: hex || "linear-gradient(135deg,#e5e7eb,#f9fafb)" }}
                        onClick={() =>
                          patchConfig({
                            theme: { ...config.theme, backgroundColor: hex },
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
                <div className="field">
                  <label>Accent / button colour</label>
                  <div className="client-app-swatches">
                    {BTN_PRESETS.map((hex) => (
                      <button
                        key={hex || "default"}
                        type="button"
                        title={hex || "Default"}
                        className={`client-app-swatch${config.theme.buttonColor === hex ? " active" : ""}`}
                        style={{ background: hex || "#8b5cf6" }}
                        onClick={() =>
                          patchConfig({
                            theme: { ...config.theme, buttonColor: hex },
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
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
