import { join } from "path";
import { stat } from "fs/promises";
import { compressImages } from "../src/lib/compress";
import { summarizeResults, buildSuccessMessage } from "../src/lib/summary";
import { DEFAULT_PREFERENCES, resolveCompressPreferences } from "../src/utils/preference-values";

process.env.COMPRESS_IMAGES_ASSETS = join(__dirname, "..", "assets");

const prefs = resolveCompressPreferences(DEFAULT_PREFERENCES);

async function main(): Promise<void> {
  const testDir = join(__dirname, "..", "test-images");
  const paths = ["sample.jpg", "sample.png", "sample.webp"].map((f) => join(testDir, f));

  const before = await Promise.all(paths.map(async (p) => ({ p, size: (await stat(p)).size })));
  const results = await compressImages(paths, prefs);
  const summary = summarizeResults(results, 0);

  console.log(buildSuccessMessage(summary));
  console.log(JSON.stringify(results, null, 2));

  for (const { p, size } of before) {
    const after = (await stat(p)).size;
    console.log(`${p}: ${size} -> ${after}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
