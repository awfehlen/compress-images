import { rename, unlink } from "fs/promises";
import type { CompressOutcome } from "./types";

export async function replaceIfBeneficial(
  originalPath: string,
  tempPath: string,
  originalSize: number,
  compressedSize: number,
  alwaysReplace: boolean,
): Promise<CompressOutcome> {
  if (compressedSize < originalSize || alwaysReplace) {
    await rename(tempPath, originalPath);
    return "replaced";
  }

  await unlink(tempPath);
  return "skipped_larger";
}
