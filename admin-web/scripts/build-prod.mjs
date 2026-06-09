import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureRollupNative } from "../../scripts/ensure-rollup-native.mjs";
import { ensureViteReady } from "../../scripts/ensure-vite-ready.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const viteBin = ensureViteReady(root, "admin-web");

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
