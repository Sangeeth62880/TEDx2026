// Writes the Team page renditions: AVIF and WebP with the long edge at 480 and 800 px, from the 2000 px masters.
// Run after adding `public/team/<id>-2000.webp`: node scripts/team-photos.mjs
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const folder = join(import.meta.dirname, "../public/team");
const masters = (await readdir(folder)).filter(file => file.endsWith("-2000.webp"));
await Promise.all(masters.flatMap(file => [480, 800].flatMap(edge => ["avif", "webp"].map(format =>
  sharp(join(folder, file)).resize({ width: edge, height: edge, fit: "inside" })
    .toFormat(format, format === "avif" ? { quality: 55 } : { quality: 78 })
    .toFile(join(folder, file.replace("-2000.webp", `-tile-${edge}.${format}`)))))));
console.log(`${masters.length} portraits`);
