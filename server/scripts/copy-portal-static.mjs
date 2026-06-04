#!/usr/bin/env node
/**
 * Copy admin-web/dist and coach-web/dist into server/static/ for App Platform.
 * source_dir is server/ only — sibling dist folders are not in the runtime slug.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(serverRoot, "..");

function copyPortal(name) {
  const src = path.join(repoRoot, `${name}-web`, "dist");
  const dest = path.join(serverRoot, "static", name);
  const index = path.join(src, "index.html");
  if (!fs.existsSync(index)) {
    console.error(`copy-portal-static: missing ${index}`);
    process.exit(1);
  }
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
  console.log(`copy-portal-static: ${name}-web/dist → server/static/${name}/`);
}

copyPortal("admin");
copyPortal("coach");
console.log("copy-portal-static: done");
