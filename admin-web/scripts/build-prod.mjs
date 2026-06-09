import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureRollupNative } from "../../scripts/ensure-rollup-native.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const viteBin = path.join(root, "node_modules", "vite", "bin", "vite.js");

if (!fs.existsSync(viteBin)) {
  console.error("admin-web: run npm ci first (vite not found in node_modules)");
  process.exit(1);
}

ensureRollupNative(root);

execSync(`node "${viteBin}" build`, {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    VITE_ADMIN_API_BASE: "/api/admin",
    VITE_PORTAL_ROOT_DOMAIN:
      process.env.VITE_PORTAL_ROOT_DOMAIN ??
      process.env.EXPO_PUBLIC_PORTAL_ROOT_DOMAIN ??
      "yourpt.app",
    VITE_PORTAL_APEX_URL:
      process.env.VITE_PORTAL_APEX_URL ??
      process.env.EXPO_PUBLIC_PORTAL_APEX_URL ??
      "https://yourpt.app",
  },
});
