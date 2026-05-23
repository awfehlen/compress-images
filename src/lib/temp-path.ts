import { extname } from "path";

export function tempPathFor(originalPath: string): string {
  const ext = extname(originalPath);
  const base = originalPath.slice(0, -ext.length);
  return `${base}.compress${ext}`;
}

export function tempPathWithSuffix(originalPath: string, suffix: string): string {
  const ext = extname(originalPath);
  const base = originalPath.slice(0, -ext.length);
  return `${base}.compress-${suffix}${ext}`;
}
