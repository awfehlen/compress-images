import { execFile } from "child_process";
import { access } from "fs/promises";
import { constants } from "fs";
import { promisify } from "util";
import { getBinaryPath, isBinaryAvailable, missingBinaryMessage, type BinaryName } from "./binaries";

const execFileAsync = promisify(execFile);

export class BinaryUnavailableError extends Error {
  constructor(name: BinaryName) {
    super(missingBinaryMessage(name));
    this.name = "BinaryUnavailableError";
  }
}

export async function runBinary(
  name: BinaryName,
  args: string[],
  options: { timeout?: number } = {},
): Promise<{ stdout: string; stderr: string }> {
  if (!isBinaryAvailable(name)) {
    throw new BinaryUnavailableError(name);
  }

  const binaryPath = getBinaryPath(name);
  await access(binaryPath, constants.X_OK);

  try {
    const result = await execFileAsync(binaryPath, args, {
      timeout: options.timeout ?? 120_000,
      maxBuffer: 10 * 1024 * 1024,
    });
    return { stdout: result.stdout, stderr: result.stderr };
  } catch (error) {
    const message =
      error instanceof Error && "stderr" in error && typeof error.stderr === "string"
        ? error.stderr.trim() || error.message
        : error instanceof Error
          ? error.message
          : String(error);
    throw new Error(`${name} failed: ${message}`);
  }
}
