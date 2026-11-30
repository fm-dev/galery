import assert from "node:assert/strict";
import { cp, mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Snapshot only source/config/public: no owner .env, .next or port 3000 access.
const root = fileURLToPath(new URL("../../", import.meta.url));
const snapshot = path.join(root, ".taste-skill/img-retry-check");
await mkdir(snapshot, { recursive: true });
for (const file of ["src", "public", "package.json", "package-lock.json", "next.config.ts", "tsconfig.json", "next-env.d.ts", "eslint.config.mjs", "vitest.config.ts"]) {
  await cp(path.join(root, file), path.join(snapshot, file), { recursive: true });
}
await symlink(path.join(root, "node_modules"), path.join(snapshot, "node_modules"), "junction").catch((error) => {
  if (error.code !== "EEXIST") throw error;
});
const npm = path.join(path.dirname(process.execPath), "node_modules/npm/bin/npm-cli.js");
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1", CI: "1", npm_config_offline: "true", npm_config_ignore_scripts: "true" };
const logs = [];
for (const args of [
  ["run", "lint", "--", "--ignore-pattern", "**/.next/**", "--ignore-pattern", ".taste-skill/**"],
  ["run", "check"],
  ["run", "build"],
]) {
  const cwd = args[1] === "lint" ? root : snapshot;
  const result = spawnSync(process.execPath, [npm, ...args], { cwd, env, encoding: "utf8", windowsHide: true });
  const log = `cwd=${cwd}\nnpm ${args.join(" ")}\n${result.stdout || ""}${result.stderr || ""}\nexit=${result.status}\n`;
  process.stdout.write(log);
  logs.push(log);
  await writeFile(path.join(root, "docs/tasks/GALERY-IMG-RETRY/check-build.txt"), logs.join("\n"));
  assert.equal(result.status, 0, `Failed: npm ${args.join(" ")}`);
}
assert.equal(await readFile(path.join(root, "package-lock.json"), "utf8"), await readFile(path.join(snapshot, "package-lock.json"), "utf8"));
