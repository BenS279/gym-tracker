import { useEffect, useRef, useState } from "react";
import type { CoachClientAppConfig } from "../../types/clientApp";
import {
  memberAppOrigin,
  syncCoachPreviewSession,
} from "../../lib/clientAppModuleRoutes";

/** iPhone 14-class logical viewport — matches how the member app lays out on mobile web. */
const DEVICE_WIDTH = 390;
const DEVICE_HEIGHT = 844;

interface ClientAppPreviewProps {
  config: CoachClientAppConfig;
  previewMode: "light" | "dark";
}

export function ClientAppPreview({ config, previewMode }: ClientAppPreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.85);
  const origin = memberAppOrigin();
  const iframeSrc = `${origin}/?coachPreview=1`;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const updateScale = () => {
      const available = el.clientWidth;
      if (available <= 0) return;
      setScale(Math.min(1, available / DEVICE_WIDTH));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    syncCoachPreviewSession(config, previewMode);
    const iframe = iframeRef.current;
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage({ type: "coachPreviewUpdate" }, origin);
    }
  }, [config, previewMode, origin]);

  const displayWidth = Math.round(DEVICE_WIDTH * scale);
  const displayHeight = Math.round(DEVICE_HEIGHT * scale);

  return (
    <div className="client-app-phone-wrap" ref={wrapRef}>
      <div
        className="client-app-phone-scaler"
        style={{ width: displayWidth, height: displayHeight }}
      >
        <div
          className="client-app-phone client-app-phone-live"
          style={{
            width: DEVICE_WIDTH,
            height: DEVICE_HEIGHT,
            transform: `scale(${scale})`,
          }}
        >
          <iframe
            ref={iframeRef}
            title="Client app live preview"
            className="client-app-phone-iframe"
            src={iframeSrc}
            width={DEVICE_WIDTH}
            height={DEVICE_HEIGHT}
          />
        </div>
      </div>
      <p className="client-app-preview-hint muted">
        Interactive preview — tap modules and navigation to browse the real member app.
      </p>
    </div>
  );
}
