import { useEffect, useRef } from "react";
import type { CoachClientAppConfig } from "../../types/clientApp";
import {
  memberAppOrigin,
  syncCoachPreviewSession,
} from "../../lib/clientAppModuleRoutes";

interface ClientAppPreviewProps {
  config: CoachClientAppConfig;
  previewMode: "light" | "dark";
}

export function ClientAppPreview({ config, previewMode }: ClientAppPreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const origin = memberAppOrigin();
  const iframeSrc = `${origin}/?coachPreview=1`;

  useEffect(() => {
    syncCoachPreviewSession(config, previewMode);
    const iframe = iframeRef.current;
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage({ type: "coachPreviewUpdate" }, origin);
    }
  }, [config, previewMode, origin]);

  return (
    <div className="client-app-phone-wrap">
      <div className="client-app-phone client-app-phone-live">
        <div className="client-app-phone-notch" />
        <iframe
          ref={iframeRef}
          title="Client app live preview"
          className="client-app-phone-iframe"
          src={iframeSrc}
        />
      </div>
      <p className="client-app-preview-hint muted">
        Interactive preview — tap modules and navigation to browse the real member app.
      </p>
    </div>
  );
}
