import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const arg = process.argv[2];
if (!arg) {
  console.error("Usage: node scripts/bump-version.mjs <patch|minor|major|X.Y.Z>");
  process.exit(1);
}

const root = resolve(process.cwd());
const pkgPath = resolve(root, "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));

function parseSemver(v) {
  const m = String(v).trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) throw new Error(`Invalid semver: ${v}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

let [major, minor, patch] = parseSemver(pkg.version);
let nextVersion;

if (arg === "patch") {
  nextVersion = `${major}.${minor}.${patch + 1}`;
} else if (arg === "minor") {
  nextVersion = `${major}.${minor + 1}.0`;
} else if (arg === "major") {
  nextVersion = `${major + 1}.0.0`;
} else {
  const [nMaj, nMin, nPat] = parseSemver(arg);
  nextVersion = `${nMaj}.${nMin}.${nPat}`;
}

const [nMaj, nMin, nPat] = parseSemver(nextVersion);
const versionCode = nMaj * 10000 + nMin * 100 + nPat;

pkg.version = nextVersion;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
console.log(`Updated package.json -> ${nextVersion}`);

const tauriConfPath = resolve(root, "src-tauri/tauri.conf.json");
if (existsSync(tauriConfPath)) {
  const conf = JSON.parse(readFileSync(tauriConfPath, "utf-8"));
  conf.version = nextVersion;
  writeFileSync(tauriConfPath, JSON.stringify(conf, null, 2) + "\n");
  console.log(`Updated src-tauri/tauri.conf.json -> ${nextVersion}`);
}

const cargoPath = resolve(root, "src-tauri/Cargo.toml");
if (existsSync(cargoPath)) {
  let cargo = readFileSync(cargoPath, "utf-8");
  cargo = cargo.replace(
    /(\[package\][\s\S]*?^version\s*=\s*")[^"]+(")/m,
    `$1${nextVersion}$2`
  );
  writeFileSync(cargoPath, cargo);
  console.log(`Updated src-tauri/Cargo.toml -> ${nextVersion}`);
}

const androidPropsPath = resolve(
  root,
  "src-tauri/gen/android/app/tauri.properties"
);
if (existsSync(androidPropsPath)) {
  let props = readFileSync(androidPropsPath, "utf-8");
  if (/tauri\.android\.versionName=/.test(props)) {
    props = props.replace(
      /tauri\.android\.versionName=.*/,
      `tauri.android.versionName=${nextVersion}`
    );
  } else {
    props += `\ntauri.android.versionName=${nextVersion}\n`;
  }
  if (/tauri\.android\.versionCode=/.test(props)) {
    props = props.replace(
      /tauri\.android\.versionCode=.*/,
      `tauri.android.versionCode=${versionCode}`
    );
  } else {
    props += `tauri.android.versionCode=${versionCode}\n`;
  }
  writeFileSync(androidPropsPath, props);
  console.log(
    `Updated src-tauri/gen/android/app/tauri.properties -> ${nextVersion} (${versionCode})`
  );
}
