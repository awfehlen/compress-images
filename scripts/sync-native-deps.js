const { cpSync, existsSync, mkdirSync, readFileSync, rmSync } = require("fs");
const { homedir } = require("os");
const { join, dirname } = require("path");

const projectRoot = join(__dirname, "..");
const packageJson = JSON.parse(readFileSync(join(projectRoot, "package.json"), "utf8"));
const extensionName = packageJson.name;
const targetModules = join(homedir(), ".config/raycast/extensions", extensionName, "node_modules");

const packagesToCopy = ["sharp", "detect-libc", "semver"];

function copyPackage(name) {
  const source = join(projectRoot, "node_modules", name);
  const destination = join(targetModules, name);

  if (!existsSync(source)) {
    console.warn(`[sync-native-deps] Skipping missing package: ${name}`);
    return;
  }

  rmSync(destination, { recursive: true, force: true });
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(source, destination, { recursive: true });
  console.log(`[sync-native-deps] Copied ${name}`);
}

if (!existsSync(join(projectRoot, "node_modules/sharp"))) {
  console.error("[sync-native-deps] sharp is not installed. Run: npm install --include=optional sharp");
  process.exit(1);
}

mkdirSync(targetModules, { recursive: true });

for (const pkg of packagesToCopy) {
  copyPackage(pkg);
}

copyPackage("@img");

console.log(`[sync-native-deps] Native deps synced to ${targetModules}`);
