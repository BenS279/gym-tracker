import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveCoachDistDir(): string | null {
  const envDir = process.env.COACH_STATIC_DIR?.trim();
  if (envDir && fs.existsSync(envDir)) {
    return envDir;
  }
  const candidates = [
    path.resolve(__dirname, "../../../coach-web/dist"),
    path.resolve(process.cwd(), "coach-web/dist"),
    path.resolve(process.cwd(), "../coach-web/dist"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "index.html"))) {
      return dir;
    }
  }
  return null;
}

function coachServeStaticEnabled(): boolean {
  return process.env.COACH_SERVE_STATIC === "true";
}

/**
 * Serve coach SPA at /coach/ (register on root before the main API at /).
 * Disabled in production — set COACH_SERVE_STATIC=true for local dev only.
 */
export function mountCoachStatic(root: Hono): boolean {
  if (!coachServeStaticEnabled()) {
    return false;
  }

  const distDir = resolveCoachDistDir();
  if (!distDir) {
    console.warn(
      "COACH_SERVE_STATIC=true but coach UI not built — run: cd coach-web && npm install && npm run build"
    );
    return false;
  }

  const assetsDir = path.join(distDir, "assets");

  root.get("/coach", (c) => c.redirect("/coach/", 301));

  root.use(
    "/coach/assets/*",
    serveStatic({
      root: assetsDir,
      rewriteRequestPath: (p) => p.replace(/^\/coach\/assets/, ""),
    })
  );

  root.use(
    "/coach/*",
    serveStatic({
      root: distDir,
      rewriteRequestPath: (p) => {
        const rel = p.replace(/^\/coach\/?/, "");
        if (!rel || !rel.includes(".")) {
          return "/index.html";
        }
        return `/${rel}`;
      },
    })
  );

  console.log(`Coach UI serving from ${distDir} at /coach/`);
  return true;
}
