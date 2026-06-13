import { IOS_ADD_TO_HOME_STORAGE_KEY } from "./content";

export function isIosWebBrowser(): boolean {
  if (typeof navigator === "undefined") return false;

  const ua = navigator.userAgent;
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIosDevice) return false;

  // WebKit on iOS (Safari and in-app browsers); exclude desktop Safari.
  return /AppleWebKit/i.test(ua);
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;

  if (window.matchMedia("(display-mode: standalone)").matches) return true;

  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true;
}

function isDismissedOrCompleted(): boolean {
  try {
    return localStorage.getItem(IOS_ADD_TO_HOME_STORAGE_KEY) === "1";
  } catch {
    return true;
  }
}

export function shouldShowIosAddToHome(): boolean {
  return isIosWebBrowser() && !isStandalonePwa() && !isDismissedOrCompleted();
}

export function markIosAddToHomeHandled(): void {
  try {
    localStorage.setItem(IOS_ADD_TO_HOME_STORAGE_KEY, "1");
  } catch {
    /* ignore */
  }
}
