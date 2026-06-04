import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/node-server/serve-static";
import type { Context, Hono } from "hono";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function resolvePortalDistDir(portal: "admin" | "coach"): string | null {
  const envKey = portal === "admin" ? "ADMIN_STATIC_DIR" : "COACH_STATIC_DIR";
  const envDir = process.env[envKey]?.trim();
  if (envDir && fs.existsSync(path.join(envDir, "index.html"))) {
    return envDir;
  }
  const webDir = `${portal}-web`;
  const candidates = [
    path.resolve(__dirname, `../../static/${portal}`),
    path.resolve(process.cwd(), `static/${portal}`),
    path.resolve(__dirname, `../../../${webDir}/dist`),
    path.resolve(process.cwd(), `${webDir}/dist`),
    path.resolve(process.cwd(), `../${webDir}/dist`),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "index.html"))) {
      return dir;
    }
  }
  return null;
}

export function portalStaticEnabled(portal: "admin" | "coach"): boolean {
  const envKey = portal === "admin" ? "ADMIN_SERVE_STATIC" : "COACH_SERVE_STATIC";
  const flag = process.env[envKey]?.trim().toLowerCase();
  if (flag === "false") return false;
  if (flag === "true") return true;
  return process.env.NODE_ENV === "production" && resolvePortalDistDir(portal) !== null;
}

function relPathUnderPortal(requestPath: string, prefix: string): string {
  return requestPath.replace(new RegExp(`^/${prefix}/?`), "");
}

function toStaticRelative(rel: string): string {
  if (!rel || !rel.includes(".")) {
    return "index.html";
  }
  return rel.startsWith("/") ? rel.slice(1) : rel;
}

export function mountPortalStatic(
  root: Hono,
  portal: "admin" | "coach"
): { mounted: boolean; distDir: string | null } {
  if (!portalStaticEnabled(portal)) {
    return { mounted: false, distDir: null };
  }

  const distDir = resolvePortalDistDir(portal);
  if (!distDir) {
    console.warn(
      `${portal} UI not mounted — run portal build and: node scripts/copy-portal-static.mjs`
    );
    return { mounted: false, distDir: null };
  }

  const indexHtml = fs.readFileSync(path.join(distDir, "index.html"), "utf8");
  const assetsDir = path.join(distDir, "assets");
  const base = `/${portal}`;

  root.get(base, (c) => c.redirect(`${base}/`, 301));

  root.use(
    `${base}/assets/*`,
    serveStatic({
      root: assetsDir,
      rewriteRequestPath: (p) => {
        const rel = p.replace(new RegExp(`^${base}/assets/?`), "");
        return rel.startsWith("/") ? rel.slice(1) : rel;
      },
    })
  );

  root.use(
    `${base}/*`,
    serveStatic({
      root: distDir,
      rewriteRequestPath: (p) => toStaticRelative(relPathUnderPortal(p, portal)),
    })
  );

  root.get(`${base}/*`, (c: Context) => c.html(indexHtml));

  console.log(`${portal} UI serving from ${distDir} at ${base}/`);
  return { mounted: true, distDir };
}
