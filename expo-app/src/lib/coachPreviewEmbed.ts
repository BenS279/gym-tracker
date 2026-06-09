import { isCoachPreviewActive } from "./coachPreview";

const STYLE_ID = "coach-preview-embed-layout";

/** When loaded in the coach portal iframe, fill the frame so flex + tab bar layout correctly. */
export function applyCoachPreviewEmbedLayout(): void {
  if (typeof document === "undefined" || !isCoachPreviewActive()) return;

  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }

  style.textContent = `
    html, body {
      height: 100%;
      width: 100%;
      margin: 0;
      overflow: hidden;
    }
    body > div,
    body > div > div {
      height: 100%;
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
    }
  `;
}
