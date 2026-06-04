import type { ReactNode } from "react";

export function PlaceholderBanner({ children }: { children?: ReactNode }) {
  return (
    <div className="placeholder-banner" role="status">
      <strong>Preview</strong>
      {children ?? (
        <span>
          This screen uses placeholder data. API integration and live client data will be added in a
          later phase.
        </span>
      )}
    </div>
  );
}
