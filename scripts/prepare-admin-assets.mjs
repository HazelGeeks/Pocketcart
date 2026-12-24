import { copyFile, cp, mkdir } from "node:fs/promises";
import { join } from "node:path";

// Only ship the files used by the map and the PDF / English OCR workers.
const output = join(process.argv[2] ?? "public", "admin-assets");
await mkdir(output, { recursive: true });
for (const file of [
  "leaflet/dist/leaflet.css",
  "leaflet/dist/leaflet.js",
  "leaflet.markercluster/dist/MarkerCluster.css",
  "leaflet.markercluster/dist/MarkerCluster.Default.css",
  "leaflet.markercluster/dist/leaflet.markercluster.js",
  "pdfjs-dist/build/pdf.worker.min.mjs",
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "leaflet/LICENSE",
  "leaflet.markercluster/MIT-LICENCE.txt",
  "pdfjs-dist/LICENSE",
  "tesseract.js/LICENSE.md",
  "tesseract.js-core/LICENSE",
]) {
  const [pkg, ...parts] = file.split("/");
  const name = /LICEN[CS]E/.test(file) ? `${pkg}-license.txt` : parts.at(-1);
  await copyFile(join("node_modules", file), join(output, name));
}
await cp("node_modules/leaflet/dist/images", join(output, "images"), { recursive: true });
