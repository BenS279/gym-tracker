import type { CSSProperties } from "react";
import type { ClientAppSection } from "../../types/clientApp";
import {
  NAV_ICON_BACKGROUNDS,
  NAV_ICON_COLORS,
  type NavIconColor,
} from "../../lib/clientAppNavColors";

type CategoryGhostProps = {
  section: ClientAppSection;
  moduleCount: number;
  accent: NavIconColor;
};

export function CategoryGhost({ section, moduleCount, accent }: CategoryGhostProps) {
  const style = {
    "--category-accent": NAV_ICON_COLORS[accent],
    "--category-accent-bg": NAV_ICON_BACKGROUNDS[accent],
  } as CSSProperties;

  return (
    <div className="client-app-category client-app-category-ghost" style={style} aria-hidden>
      <div className="client-app-category-title-row">
        <span className="client-app-category-accent" />
        <span className="client-app-category-ghost-title">
          {section.title.trim() ? section.title : "Untitled category"}
        </span>
      </div>
      <div className="client-app-category-ghost-body">
        {moduleCount === 0
          ? "Empty category"
          : `${moduleCount} module${moduleCount === 1 ? "" : "s"}`}
      </div>
    </div>
  );
}
