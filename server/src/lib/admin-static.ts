import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveAdminDistDir(): string | null {
  const envDir = process.env.ADMIN_STATIC_DIR?.trim();
  if (envDir && fs.existsSync(envDir)) {
    return envDir;
  }
  const candidates = [
    path.resolve(__dirname, "../../static/admin"),
    path.resolve(process.cwd(), "static/admin"),
    path.resolve(__dirname, "../../../admin-web/dist"),
    path.resolve(process.cwd(), "admin-web/dist"),
    path.resolve(process.cwd(), "../admin-web/dist"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "index.html"))) {
      return dir;
    }
  }
  return null;
}

function adminServeStaticEnabled(): boolean {
  const flag = process.env.ADMIN_SERVE_STATIC?.trim().toLowerCase();
  if (flag === "false") return false;
  if (flag === "true") return true;
  return process.env.NODE_ENV === "production" && resolveAdminDistDir() !== null;
}

/**
 * Serve admin SPA at /admin/ (register on root before the main API at /).
 * Local dev: set ADMIN_SERVE_STATIC=true. Production serves automatically when dist exists.
 */
export function mountAdminStatic(root: Hono): boolean {
  if (!adminServeStaticEnabled()) {
    return false;
  }

  const distDir = resolveAdminDistDir();
  if (!distDir) {
    console.warn(
      "ADMIN_SERVE_STATIC=true but admin UI not built — run: cd admin-web && npm install && npm run build"
    );
    return false;
  }

  const assetsDir = path.join(distDir, "assets");

  root.get("/admin", (c) => c.redirect("/admin/", 301));

  root.use(
    "/admin/assets/*",
    serveStatic({
      root: assetsDir,
      rewriteRequestPath: (p) => p.replace(/^\/admin\/assets/, ""),
    })
  );

  root.use(
    "/admin/*",
    serveStatic({
      root: distDir,
      rewriteRequestPath: (p) => {
        const rel = p.replace(/^\/admin\/?/, "");
        if (!rel || !rel.includes(".")) {
          return "/index.html";
        }
        return `/${rel}`;
      },
    })
  );

  console.log(`Admin UI serving from ${distDir} at /admin/`);
  return true;
}
