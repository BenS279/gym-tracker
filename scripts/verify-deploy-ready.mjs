#!/usr/bin/env node

/**

 * Pre-deploy sanity checks for yourpt.app (production).

 * Usage: node scripts/verify-deploy-ready.mjs [--strict]

 *

 * --strict  Fail if build output dirs are missing (use before a release).

 */

import fs from "node:fs";

import path from "node:path";

import { fileURLToPath } from "node:url";



const __dirname = path.dirname(fileURLToPath(import.meta.url));

const root = path.resolve(__dirname, "..");

const strict = process.argv.includes("--strict");



const errors = [];

const warnings = [];



function ok(msg) {

  console.log(`  ✓ ${msg}`);

}



function warn(msg) {

  warnings.push(msg);

  console.log(`  ⚠ ${msg}`);

}



function fail(msg) {

  errors.push(msg);

  console.log(`  ✗ ${msg}`);

}



function fileExists(rel) {

  return fs.existsSync(path.join(root, rel));

}



function readFile(rel) {

  return fs.readFileSync(path.join(root, rel), "utf8");

}



function checkEnvExample(rel, requiredKeys) {

  const full = path.join(root, rel);

  if (!fs.existsSync(full)) {

    fail(`Missing ${rel}`);

    return;

  }

  const text = readFile(rel);

  const missing = requiredKeys.filter((k) => !text.includes(k));

  if (missing.length) {

    fail(`${rel} missing: ${missing.join(", ")}`);

  } else {

    ok(`${rel} has required keys`);

  }

}



function checkDir(rel, label) {

  const indexHtml = path.join(root, rel, "index.html");

  if (fs.existsSync(indexHtml)) {

    ok(`${label} built (${rel}/index.html)`);

    return true;

  }

  const msg = `${label} not built — run npm run export:web:prod from repo root`;

  if (strict) fail(msg);

  else warn(msg);

  return false;

}



function findJsAssets(dirRel) {

  const dir = path.join(root, dirRel);

  if (!fs.existsSync(dir)) return [];

  const out = [];

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {

    const rel = path.join(dirRel, entry.name);

    if (entry.isDirectory()) {

      out.push(...findJsAssets(rel));

    } else if (/\.(js|mjs|cjs)$/.test(entry.name)) {

      out.push(rel);

    }

  }

  return out;

}



function checkBundledAdminAssets(dirRel, label) {

  const indexHtml = path.join(root, dirRel, "index.html");

  if (!fs.existsSync(indexHtml)) {

    return false;

  }



  const jsFiles = findJsAssets(dirRel);

  if (!jsFiles.length) {

    fail(`${label}: no JS assets under ${dirRel}/`);

    return true;

  }



  let hasApiAdmin = false;

  for (const rel of jsFiles) {

    const text = readFile(rel);

    if (/127\.0\.0\.1|:5174/.test(text)) {

      fail(`${label}: ${rel} references localhost or port 5174`);

    }

    if (text.includes("/api/admin")) {

      hasApiAdmin = true;

    }

  }



  const indexText = readFile(path.join(dirRel, "index.html"));

  if (indexText.includes("YourPT.app Admin")) {

    ok(`${label}: index.html is admin SPA`);

  } else if (indexText.includes("__EXPO_ROUTER_HYDRATE__")) {

    fail(

      `${label}: index.html is Expo member app — run export:web:prod (post-export admin copy)`

    );

  } else {

    fail(`${label}: index.html missing "YourPT.app Admin" title`);

  }



  const rootIndexPath = path.join(root, "expo-app/dist/index.html");

  if (fs.existsSync(rootIndexPath)) {

    const rootText = fs.readFileSync(rootIndexPath, "utf8");

    const adminSize = fs.statSync(path.join(root, dirRel, "index.html")).size;

    const rootSize = fs.statSync(rootIndexPath).size;

    if (indexText === rootText) {

      fail(

        `${label}: index.html is identical to member dist/index.html — admin not bundled`

      );

    } else if (adminSize > 5000 || rootSize < 5000) {

      fail(

        `${label}: unexpected sizes (admin=${adminSize}B, member=${rootSize}B) — admin ~500B, member ~17KB`

      );

    } else {

      ok(`${label}: index.html differs from member app (${adminSize}B vs ${rootSize}B)`);

    }

  }



  if (hasApiAdmin) {

    ok(`${label}: built assets use /api/admin`);

  } else {

    fail(`${label}: no /api/admin reference in ${dirRel}/ assets — run admin:bundle with build:prod`);

  }



  return true;

}



console.log("Gym Tracker deploy readiness\n");



// Docs — Option A: admin bundled in member static export

if (fileExists("DEPLOY.md")) {

  const deploy = readFile("DEPLOY.md");

  if (

    deploy.includes("separate static site component") &&

    deploy.includes("admin-web/dist/") &&

    !deploy.includes("expo-app/public/admin")

  ) {

    fail("DEPLOY.md still documents admin as a separate static deploy only");

  } else if (

    deploy.includes("expo-app/public/admin") ||

    deploy.includes("export:web:prod") ||

    deploy.includes("copy-admin-to-expo-public")

  ) {

    ok("DEPLOY.md describes bundled admin (Option A)");

  } else {

    warn("DEPLOY.md may be outdated — verify admin bundle flow");

  }

} else {

  fail("Missing DEPLOY.md at repo root");

}



// Bundled admin in expo public (pre-export) or dist (post-export)

const publicAdmin = "expo-app/public/admin/index.html";

const distAdmin = "expo-app/dist/admin/index.html";

const hasPublicAdmin = fileExists(publicAdmin);

const hasDistAdmin = fileExists(distAdmin);



if (hasPublicAdmin) {

  ok("Admin bundled in expo-app/public/admin/");

  checkBundledAdminAssets("expo-app/public/admin", "public admin");

}

if (hasDistAdmin) {

  ok("Admin present in expo-app/dist/admin/ (deploy artifact)");

  checkBundledAdminAssets("expo-app/dist/admin", "dist admin");

}

if (!hasPublicAdmin && !hasDistAdmin) {

  if (strict) {

    fail(

      "Admin not bundled — run npm run admin:bundle or npm run export:web:prod from repo root"

    );

  } else {

    warn("Admin not bundled yet — run npm run admin:bundle before export:web:prod");

  }

}



if (fileExists("package.json")) {

  const rootPkg = readFile("package.json");

  if (rootPkg.includes("export:web:prod") && rootPkg.includes("admin:bundle")) {

    ok("Root package.json has export:web:prod and admin:bundle");

  } else {

    fail("Root package.json missing export:web:prod or admin:bundle");

  }

}



if (fileExists("scripts/copy-admin-to-expo-public.mjs")) {

  ok("copy-admin-to-expo-public.mjs present");

} else {

  fail("Missing scripts/copy-admin-to-expo-public.mjs");

}



if (fileExists("expo-app/scripts/export-web-prod.mjs")) {

  ok("expo-app/scripts/export-web-prod.mjs present (DO self-contained build)");

} else {

  fail("Missing expo-app/scripts/export-web-prod.mjs — DO build from /expo-app will fail");

}



if (fileExists("expo-app/scripts/verify-dist-admin.mjs")) {

  ok("expo-app/scripts/verify-dist-admin.mjs present (DO build gate)");

} else {

  fail("Missing expo-app/scripts/verify-dist-admin.mjs");

}



// Env examples

checkEnvExample("expo-app/.env.example", [

  "EXPO_PUBLIC_API_BASE_URL",

  "EXPO_PUBLIC_ADMIN_URL",

]);

checkEnvExample("server/.env.example", ["API_PATH_PREFIX", "DATABASE_URL", "JWT_SECRET"]);



const serverEnv = readFile("server/.env.example");

if (serverEnv.includes("ADMIN_SERVE_STATIC") && serverEnv.includes("Local only")) {

  ok("server/.env.example marks ADMIN_SERVE_STATIC as local-only");

}



// Admin build config

if (fileExists("admin-web/scripts/build-prod.mjs")) {

  const prod = readFile("admin-web/scripts/build-prod.mjs");

  if (prod.includes("/api/admin")) {

    ok("admin-web build:prod sets VITE_ADMIN_API_BASE=/api/admin");

  } else {

    fail("admin-web/scripts/build-prod.mjs missing /api/admin");

  }

}



if (fileExists("admin-web/vite.config.ts")) {

  const vite = readFile("admin-web/vite.config.ts");

  if (vite.includes('base: "/admin/"')) {

    ok('admin-web vite base is "/admin/"');

  } else {

    warn('admin-web vite.config.ts — confirm base is "/admin/"');

  }

}



// Migrations documented

if (fileExists("postgres/migrations/009_admin.sql") && fileExists("postgres/migrations/010_user_password_coach_role.sql")) {

  ok("Migrations 009 and 010 present");

} else {

  fail("Missing postgres/migrations/009_admin.sql or 010_user_password_coach_role.sql");

}



if (fileExists("server/src/lib/db-schema.ts")) {

  const schema = readFile("server/src/lib/db-schema.ts");

  if (
    schema.includes("usersHasMustResetPassword") &&
    schema.includes("loginEventsTableExists") &&
    schema.includes("usersHasAdminProfileColumns")
  ) {

    ok("db-schema.ts graceful fallback helpers present");

  } else {

    fail("server/src/lib/db-schema.ts missing graceful fallback helpers");

  }

}



// DO spec — two components, no separate admin static site

if (fileExists(".do/app.yaml")) {

  const appYaml = readFile(".do/app.yaml");

  if (appYaml.includes("API_PATH_PREFIX") && appYaml.includes("/api")) {

    ok(".do/app.yaml configures API_PATH_PREFIX");

  }

  if (
    appYaml.includes("export-web-prod") ||
    appYaml.includes("export:web:prod") ||
    appYaml.includes("copy-admin-to-expo-public")
  ) {

    ok(".do/app.yaml bundles admin in member static build");

  } else {

    warn(".do/app.yaml may not bundle admin before expo export");

  }

  if (appYaml.includes("gym-tracker-admin")) {

    fail(".do/app.yaml still defines separate gym-tracker-admin static site");

  } else {

    ok(".do/app.yaml has no separate admin static component");

  }

  if (/EXPO_PUBLIC_ADMIN_URL[\s\S]*?scope:\s*BUILD_TIME/m.test(appYaml)) {

    fail(".do/app.yaml sets EXPO_PUBLIC_ADMIN_URL on static build — remove it");

  } else {

    ok(".do/app.yaml does not set EXPO_PUBLIC_ADMIN_URL on static build");

  }

  if (appYaml.includes("gym.sleeps.dev")) {

    fail(".do/app.yaml still references gym.sleeps.dev — use yourpt.app for production");

  } else {

    ok(".do/app.yaml uses production domain (not gym.sleeps.dev)");

  }

  if (appYaml.includes("EXPO_PUBLIC_API_BASE_URL") && appYaml.includes("https://yourpt.app/api")) {

    ok(".do/app.yaml EXPO_PUBLIC_API_BASE_URL points at yourpt.app");

  } else if (appYaml.includes("EXPO_PUBLIC_API_BASE_URL")) {

    warn(".do/app.yaml EXPO_PUBLIC_API_BASE_URL may not point at https://yourpt.app/api");

  }

}



// Build outputs

console.log("");

checkDir("expo-app/dist", "Member static (includes /admin/)");



console.log("");

if (errors.length) {

  console.log(`${errors.length} error(s), ${warnings.length} warning(s)`);

  process.exit(1);

}

console.log(`Ready${warnings.length ? ` (${warnings.length} warning(s))` : ""}.`);

process.exit(0);

