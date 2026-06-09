import { useMemo } from "react";
import type { CoachClientAppConfig, ClientAppModule } from "../../types/clientApp";

const ICON_COLORS: Record<string, string> = {
  violet: "#8b5cf6",
  orange: "#f97316",
  blue: "#3b82f6",
  teal: "#14b8a6",
  green: "#22c55e",
  pink: "#ec4899",
};

function resolveTheme(config: CoachClientAppConfig, previewMode: "light" | "dark") {
  const dark = {
    bg: "#0b0f19",
    panel: "#12192a",
    text: "#f3f5ff",
    muted: "#b8c0dd",
    border: "rgba(255,255,255,0.08)",
    accent: "#8b5cf6",
  };
  const light = {
    bg: "#f6f7fb",
    panel: "#ffffff",
    text: "#0b1020",
    muted: "#4b556a",
    border: "rgba(11,16,32,0.12)",
    accent: "#8b5cf6",
  };
  const base = previewMode === "light" ? light : dark;
  return {
    ...base,
    bg: config.theme.backgroundColor || base.bg,
    accent: config.theme.buttonColor || base.accent,
  };
}

function sortModules(modules: ClientAppModule[]): ClientAppModule[] {
  return [...modules].sort((a, b) => a.order - b.order);
}

interface ClientAppPreviewProps {
  config: CoachClientAppConfig;
  previewMode: "light" | "dark";
}

export function ClientAppPreview({ config, previewMode }: ClientAppPreviewProps) {
  const theme = useMemo(() => resolveTheme(config, previewMode), [config, previewMode]);

  const dailyCheckin = config.modules.find((m) => m.key === "daily_checkin");
  const showHero = dailyCheckin?.enabled !== false;

  const sections = useMemo(() => {
    const enabled = sortModules(config.modules).filter(
      (m) => m.enabled && m.key !== "daily_checkin"
    );
    return config.sections
      .map((section) => ({
        ...section,
        modules: enabled.filter((m) => m.sectionId === section.id),
      }))
      .filter((s) => s.modules.length > 0);
  }, [config]);

  const tabs = useMemo(
    () =>
      [...config.navigation.tabs]
        .filter((t) => t.enabled)
        .sort((a, b) => a.order - b.order),
    [config.navigation.tabs]
  );

  const compact = config.layout === "compact";
  const minimal = config.layout === "minimal";

  return (
    <div className="client-app-phone-wrap">
      <div
        className="client-app-phone"
        style={{
          background: theme.bg,
          color: theme.text,
          borderColor: theme.border,
        }}
      >
        <div className="client-app-phone-notch" />
        <header className="client-app-phone-header">
          <div className="client-app-phone-brand">
            {config.branding.logoDataUrl ? (
              <img src={config.branding.logoDataUrl} alt="" className="client-app-phone-logo" />
            ) : null}
            <strong>{config.branding.appName}</strong>
          </div>
          <div className="client-app-phone-header-icons" aria-hidden>
            <span>🔔</span>
            <span>⚙</span>
          </div>
        </header>

        <div className="client-app-phone-scroll">
          {showHero ? (
            <div
              className="client-app-phone-hero"
              style={{ background: theme.panel, borderColor: theme.border }}
            >
              <p className="client-app-phone-streak" style={{ color: theme.muted }}>
                7 day streak
              </p>
              <button
                type="button"
                className="client-app-phone-cta"
                style={{ background: theme.accent }}
              >
                {dailyCheckin?.label ?? "Daily Check-in"}
              </button>
            </div>
          ) : null}

          {sections.map((section) => (
            <section key={section.id} className="client-app-phone-section">
              <h3 style={{ color: theme.text }}>{section.title}</h3>
              <div className={`client-app-phone-cards${compact ? " compact" : ""}${minimal ? " minimal" : ""}`}>
                {section.modules.map((mod) => {
                  const tint = ICON_COLORS[mod.iconColor] ?? theme.accent;
                  return (
                    <div
                      key={mod.key}
                      className="client-app-phone-card"
                      style={{ background: theme.panel, borderColor: theme.border }}
                    >
                      <span
                        className="client-app-phone-card-icon"
                        style={{ background: `${tint}22`, color: tint }}
                      >
                        ◆
                      </span>
                      <div className="client-app-phone-card-body">
                        <strong>{mod.label}</strong>
                        {!minimal ? (
                          <span style={{ color: theme.muted }}>{mod.subtitle}</span>
                        ) : null}
                      </div>
                      <span style={{ color: theme.muted }}>›</span>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <nav
          className="client-app-phone-tabs"
          style={{ background: theme.panel, borderColor: theme.border }}
        >
          {tabs.map((tab) => (
            <span
              key={tab.key}
              className={tab.key === "home" ? "active" : ""}
              style={{ color: tab.key === "home" ? theme.accent : theme.muted }}
            >
              {tab.label}
            </span>
          ))}
        </nav>
      </div>
    </div>
  );
}
