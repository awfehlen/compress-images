import { existsSync } from "fs";
import { join } from "path";

export type BinaryName = "oxipng" | "pngquant" | "jpegoptim";

const BINARY_DIR = join("bin", "darwin-arm64");

function assetsRoot(): string {
  if (process.env.COMPRESS_IMAGES_ASSETS) {
    return process.env.COMPRESS_IMAGES_ASSETS;
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { environment } = require("@raycast/api") as typeof import("@raycast/api");
  return environment.assetsPath;
}

export function getBinaryPath(name: BinaryName): string {
  return join(assetsRoot(), BINARY_DIR, name);
}

export function isBinaryAvailable(name: BinaryName): boolean {
  const path = getBinaryPath(name);
  return existsSync(path);
}

export function missingBinaryMessage(name: BinaryName): string {
  return `${name} is missing. Run "npm run fetch-binaries" in the extension folder.`;
}
