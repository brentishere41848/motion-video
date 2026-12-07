#!/usr/bin/env node
// Creates a new cinematic video project from this skill's template.
//   node new-project.mjs <target-folder> [--no-install]
import { cpSync, existsSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const here = import.meta.dirname;
const template = path.resolve(here, "..", "assets", "template");
const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith("--"));
if (!target) {
  console.error("Usage: node new-project.mjs <target-folder> [--no-install]");
  process.exit(1);
}
const dest = path.resolve(target);
if (existsSync(dest) && readdirSync(dest).length > 0) {
  console.error(`Folder already exists and is not empty: ${dest}`);
  process.exit(1);
}
cpSync(template, dest, { recursive: true, filter: (s) => !/[\\/](node_modules|out|stills)[\\/]./.test(s.slice(template.length)) });
console.log(`Project created: ${dest}`);
if (!args.includes("--no-install")) {
  const sh = (cmd) => spawnSync(cmd, { cwd: dest, stdio: "inherit", shell: true }).status;
  if (sh("npm install --no-audit --no-fund --loglevel=error") !== 0) process.exit(1);
  // Chromium for Playwright (no-op if already installed)
  if (sh("npx playwright install chromium") !== 0) console.error("Warning: 'npx playwright install chromium' failed; run it manually.");
}
console.log("Done. Next: node render.mjs sheet 16   (contact sheet)   and   node render.mjs video   (MP4)");
