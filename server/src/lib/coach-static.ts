import { Hono } from "hono";
import { mountPortalStatic, portalStaticEnabled, resolvePortalDistDir } from "./portal-static.js";

export function resolveCoachDistDir(): string | null {
  return resolvePortalDistDir("coach");
}

export function mountCoachStatic(root: Hono): boolean {
  return mountPortalStatic(root, "coach").mounted;
}

export function coachStaticStatus(): { enabled: boolean; distDir: string | null } {
  return {
    enabled: portalStaticEnabled("coach"),
    distDir: resolvePortalDistDir("coach"),
  };
}
