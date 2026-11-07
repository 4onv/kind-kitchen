import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync,
  realpathSync, rmSync, writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const mobile = path.join(root, "mobile");
const publicRoot = path.join(root, "public");
const cache = path.join(root, ".sites-runtime", "mobile-preview");
const exported = path.join(cache, "export");
const ownerFile = path.join(publicRoot, ".mobile-preview-owned.json");
const owner = "kind-kitchen-expo-web-v1";
const generatedNames = ["_expo", "assets", "favicon.ico", "preview.html"];
const removable = new Set([exported, ...generatedNames.map(name => path.join(publicRoot, name))]);
const flags = new Set(process.argv.slice(2));
if ([...flags].some(flag => !["--check", "--skip-install"].includes(flag))) {
  throw new Error("Supported options: --check (no changes), --skip-install (use existing mobile dependencies).");
}

function withinRoot(target) {
  const absolute = path.resolve(target);
  const relative = path.relative(root, absolute);
  if (!relative || relative.startsWith(`..${path.sep}`) || relative === ".." || path.isAbsolute(relative)) {
    throw new Error("Refusing a generated path outside the project.");
  }
  let component = root;
  for (const part of relative.split(path.sep)) {
    component = path.join(component, part);
    if (existsSync(component) && lstatSync(component).isSymbolicLink()) {
      throw new Error("Generated preview paths must not pass through symbolic links or junctions.");
    }
  }
  // Verify the resolved existing ancestor too, so a junction cannot redirect a write or removal.
  let ancestor = absolute;
  while (!existsSync(ancestor)) ancestor = path.dirname(ancestor);
  const resolvedRelative = path.relative(root, realpathSync(ancestor));
  if (resolvedRelative.startsWith(`..${path.sep}`) || resolvedRelative === ".." || path.isAbsolute(resolvedRelative)) {
    throw new Error("Refusing a generated path whose parent resolves outside the project.");
  }
  return absolute;
}

function noLinks(target) {
  if (!existsSync(target)) return;
  const stat = lstatSync(target);
  if (stat.isSymbolicLink()) throw new Error("Generated preview paths must not contain symbolic links or junctions.");
  if (stat.isDirectory()) for (const name of readdirSync(target)) noLinks(path.join(target, name));
}

function removeGenerated(target) {
  const checked = withinRoot(target);
  if (!removable.has(checked)) throw new Error("Refusing to remove an unrecognized generated path.");
  noLinks(checked);
  rmSync(checked, { recursive: true, force: true });
}

function runNode(args, options = {}) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit", ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Preview build command failed (${result.signal || result.status}).`);
}

function npmCli() {
  const candidates = [
    process.env.npm_execpath,
    path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js"),
  ];
  const found = candidates.find(candidate => candidate && path.basename(candidate) === "npm-cli.js" && existsSync(candidate));
  if (!found) throw new Error("Run npm run build so npm supplies its CLI path, or export with --skip-install after installing mobile/package-lock.json.");
  return found;
}

for (const target of [mobile, publicRoot, cache, exported, ownerFile, ...removable]) withinRoot(target);
let owned = false;
if (existsSync(ownerFile)) {
  noLinks(ownerFile);
  try { owned = JSON.parse(readFileSync(ownerFile, "utf8")).generatedBy === owner; } catch { /* Treat an invalid marker as unowned. */ }
}
if (!owned && generatedNames.some(name => existsSync(path.join(publicRoot, name)))) {
  throw new Error("Refusing to replace unowned files in public/_expo, public/assets, public/favicon.ico, or public/preview.html.");
}
if (flags.has("--check")) {
  console.log("Mobile preview paths and ownership checks passed. No files changed.");
  process.exit(0);
}

mkdirSync(cache, { recursive: true });
const lock = readFileSync(path.join(mobile, "package-lock.json"));
const packageFile = readFileSync(path.join(mobile, "package.json"));
const fingerprint = createHash("sha256").update(lock).update(packageFile)
  .update(`${process.platform}:${process.arch}:${process.versions.node.split(".")[0]}`).digest("hex");
const installedMarker = path.join(cache, "installed-lock.txt");
withinRoot(installedMarker);
const expoCli = path.join(mobile, "node_modules", "expo", "bin", "cli");
const installedFingerprint = existsSync(installedMarker) ? readFileSync(installedMarker, "utf8").trim() : "";
if (!flags.has("--skip-install") && (!existsSync(expoCli) || installedFingerprint !== fingerprint)) {
  console.log("Installing the locked mobile dependencies for the hosted preview...");
  runNode([npmCli(), "ci", "--prefix", mobile, "--workspaces=false", "--include=dev", "--include=optional", "--prefer-offline", "--no-audit", "--no-fund"]);
  writeFileSync(installedMarker, fingerprint);
}
if (!existsSync(expoCli)) throw new Error("Mobile Expo dependencies are missing. Run npm run build to install them.");

removeGenerated(exported);
const exportEnvironment = { ...process.env, CI: "1", EXPO_NO_DOTENV: "1" };
// A developer's old LAN override must never enter the hosted preview. App code supplies its cloud URL.
delete exportEnvironment.EXPO_PUBLIC_API_URL;
console.log("Exporting the current native app as a web preview...");
runNode([expoCli, "export", "--platform", "web", "--output-dir", exported, "--max-workers", "2"], {
  cwd: mobile,
  env: exportEnvironment,
});

noLinks(exported);
const expectedExports = new Set(["index.html", "metadata.json", "_expo", "assets", "favicon.ico"]);
for (const name of readdirSync(exported)) {
  if (!expectedExports.has(name)) throw new Error(`Unexpected Expo export entry: ${name}. Update the explicit copy list before publishing.`);
}
const html = readFileSync(path.join(exported, "index.html"), "utf8");
if (!html.includes("/_expo/") || !existsSync(path.join(exported, "_expo"))) {
  throw new Error("The Expo export is missing its application bundle.");
}
mkdirSync(publicRoot, { recursive: true });
// The fixed ownership marker permits subsequent builds to replace only these generated paths.
writeFileSync(ownerFile, `${JSON.stringify({ generatedBy: owner, paths: generatedNames }, null, 2)}\n`);
for (const name of generatedNames) removeGenerated(path.join(publicRoot, name));
for (const name of ["_expo", "assets", "favicon.ico"]) {
  const source = path.join(exported, name);
  if (existsSync(source)) cpSync(source, withinRoot(path.join(publicRoot, name)), { recursive: true, dereference: false });
}
writeFileSync(withinRoot(path.join(publicRoot, "preview.html")), html);
console.log("Hosted preview prepared at /preview.html with /_expo and /assets preserved.");
