const { createHash } = require("crypto");
const { execFileSync, execSync } = require("child_process");
const {
  chmodSync,
  copyFileSync,
  cpSync,
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} = require("fs");
const { basename, join } = require("path");
const { pipeline } = require("stream/promises");
const { Readable } = require("stream");

const projectRoot = join(__dirname, "..");
const binDir = join(projectRoot, "assets/bin/darwin-arm64");
const libDir = join(projectRoot, "assets/lib");
const cacheDir = join(__dirname, ".cache");
const manifest = JSON.parse(readFileSync(join(__dirname, "binaries.manifest.json"), "utf8"));

function run(cmd, args) {
  return execFileSync(cmd, args, { encoding: "utf8" }).trim();
}

function brewPath() {
  if (existsSync("/opt/homebrew/bin/brew")) {
    return "/opt/homebrew/bin/brew";
  }
  if (existsSync("/usr/local/bin/brew")) {
    return "/usr/local/bin/brew";
  }
  throw new Error("Homebrew is required. Install from https://brew.sh then run: npm run fetch-binaries");
}

function bottleTag() {
  return process.arch === "arm64" ? "arm64_sonoma" : "sonoma";
}

async function downloadFile(url, destination) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status}`);
  }
  await pipeline(Readable.fromWeb(response.body), createWriteStream(destination));
}

function sha256File(path) {
  const hash = createHash("sha256");
  hash.update(readFileSync(path));
  return hash.digest("hex");
}

async function fetchOxipng() {
  const { url, binary, sha256 } = manifest.oxipng;
  const archivePath = join(cacheDir, "oxipng.tar.gz");
  mkdirSync(cacheDir, { recursive: true });
  mkdirSync(binDir, { recursive: true });

  console.log("[fetch-binaries] Downloading oxipng...");
  await downloadFile(url, archivePath);

  const digest = sha256File(archivePath);
  if (sha256 && digest !== sha256) {
    throw new Error(`oxipng checksum mismatch: expected ${sha256}, got ${digest}`);
  }

  const extractDir = join(cacheDir, "oxipng");
  rmSync(extractDir, { recursive: true, force: true });
  mkdirSync(extractDir, { recursive: true });
  execSync(`tar -xzf "${archivePath}" -C "${extractDir}"`, { stdio: "inherit" });

  const findBinary = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isFile() && entry.name === binary) {
        return full;
      }
      if (entry.isDirectory()) {
        const nested = join(full, binary);
        if (existsSync(nested)) {
          return nested;
        }
      }
    }
    throw new Error(`Could not find ${binary} in ${extractDir}`);
  };

  copyFileSync(findBinary(extractDir), join(binDir, binary));
  chmodSync(join(binDir, binary), 0o755);
  console.log("[fetch-binaries] Installed oxipng");
}

function findBottleArchive(formula) {
  const brew = brewPath();
  const cache = run(brew, ["--cache"]);
  const downloads = join(cache, "downloads");
  const tag = bottleTag();
  const matches = readdirSync(downloads).filter(
    (name) => name.includes(`--${formula}--`) && name.includes(tag) && name.endsWith(".tar.gz"),
  );
  if (matches.length === 0) {
    return null;
  }
  matches.sort();
  return join(downloads, matches[matches.length - 1]);
}

function extractBottle(formula) {
  const brew = brewPath();
  const tag = bottleTag();
  console.log(`[fetch-binaries] Fetching ${formula} (${tag})...`);
  execSync(`${brew} fetch --force --bottle-tag=${tag} ${formula}`, { stdio: "inherit" });

  const archive = findBottleArchive(formula);
  if (!archive) {
    throw new Error(`Could not find ${tag} bottle for ${formula}`);
  }

  const extractDir = join(cacheDir, formula);
  rmSync(extractDir, { recursive: true, force: true });
  mkdirSync(extractDir, { recursive: true });
  execSync(`tar -xzf "${archive}" -C "${extractDir}"`, { stdio: "inherit" });
  return extractDir;
}

function findBottleRoot(extractDir) {
  const walk = (dir) => {
    if (existsSync(join(dir, "bin"))) {
      return dir;
    }
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const found = walk(join(dir, entry.name));
        if (found) {
          return found;
        }
      }
    }
    return null;
  };
  return walk(extractDir);
}

function copyLibsFromBottle(extractDir) {
  mkdirSync(libDir, { recursive: true });
  const root = findBottleRoot(extractDir);
  if (!root) {
    return;
  }
  const libPath = join(root, "lib");
  if (!existsSync(libPath)) {
    return;
  }
  for (const entry of readdirSync(libPath)) {
    if (entry.endsWith(".dylib")) {
      copyFileSync(join(libPath, entry), join(libDir, entry));
    }
  }
}

function installFromBottle(formula, binaryName = formula) {
  const extractDir = extractBottle(formula);
  const root = findBottleRoot(extractDir);
  if (!root) {
    throw new Error(`Could not find bottle root for ${formula}`);
  }
  const sourceBinary = join(root, "bin", binaryName);
  if (!existsSync(sourceBinary)) {
    throw new Error(`Missing binary in bottle: ${sourceBinary}`);
  }

  copyFileSync(sourceBinary, join(binDir, binaryName));
  chmodSync(join(binDir, binaryName), 0o755);
  copyLibsFromBottle(extractDir);
  console.log(`[fetch-binaries] Installed ${binaryName}`);
}

const libLoadPath = "@executable_path/../../lib";

function patchBinaryRpaths(binaryName) {
  const binaryPath = join(binDir, binaryName);
  const deps = run("otool", ["-L", binaryPath])
    .split("\n")
    .slice(1)
    .map((line) => line.trim().match(/^(\S+\.dylib)/)?.[1])
    .filter(Boolean);

  for (const dep of deps) {
    const libName = basename(dep);
    const localLib = join(libDir, libName);
    if (!existsSync(localLib)) {
      continue;
    }
    run("install_name_tool", ["-change", dep, `${libLoadPath}/${libName}`, binaryPath]);
  }

  try {
    run("install_name_tool", ["-add_rpath", libLoadPath, binaryPath]);
  } catch {
    // rpath may already exist
  }

  run("codesign", ["--force", "--sign", "-", binaryPath]);
}

function installLibsFromBottle(formula) {
  const extractDir = extractBottle(formula);
  copyLibsFromBottle(extractDir);
  console.log(`[fetch-binaries] Copied libs from ${formula}`);
}

async function main() {
  if (process.arch !== "arm64") {
    console.error("[fetch-binaries] This project bundles darwin-arm64 binaries only.");
    process.exit(1);
  }

  rmSync(binDir, { recursive: true, force: true });
  rmSync(libDir, { recursive: true, force: true });
  mkdirSync(binDir, { recursive: true });

  await fetchOxipng();
  installFromBottle("pngquant");
  installFromBottle("jpegoptim");
  installLibsFromBottle("jpeg-turbo");
  installLibsFromBottle("libpng");
  installLibsFromBottle("little-cms2");

  for (const name of ["pngquant", "jpegoptim"]) {
    patchBinaryRpaths(name);
  }

  for (const name of ["oxipng", "pngquant", "jpegoptim"]) {
    const path = join(binDir, name);
    if (!existsSync(path)) {
      throw new Error(`Missing binary: ${path}`);
    }
    const info = run("file", [path]);
    if (!info.includes("arm64")) {
      throw new Error(`${name} is not arm64: ${info}`);
    }
  }

  console.log(`[fetch-binaries] Done. Binaries in ${binDir}`);
}

main().catch((error) => {
  console.error("[fetch-binaries]", error.message);
  process.exit(1);
});
