import { Hono } from "hono";
import { mountPortalStatic, portalStaticEnabled, resolvePortalDistDir } from "./portal-static.js";

export function resolveAdminDistDir(): string | null {
  return resolvePortalDistDir("admin");
}

export function mountAdminStatic(root: Hono): boolean {
  return mountPortalStatic(root, "admin").mounted;
}

export function adminStaticStatus(): { enabled: boolean; distDir: string | null } {
  return {
    enabled: portalStaticEnabled("admin"),
    distDir: resolvePortalDistDir("admin"),
  };
}
