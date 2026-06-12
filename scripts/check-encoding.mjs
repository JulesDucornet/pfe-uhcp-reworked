import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const scannedExtensions = new Set([".ts", ".tsx", ".css", ".html", ".md", ".json"]);
const ignoredDirs = new Set(["node_modules", "dist", ".git"]);
const mojibakeMarkers = ["Ã", "Â", "�", "ﾂ", "ﾃ", "", "英"];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignoredDirs.has(entry.name)) walk(path.join(dir, entry.name), files);
      continue;
    }
    const ext = path.extname(entry.name);
    if (scannedExtensions.has(ext)) files.push(path.join(dir, entry.name));
  }
  return files;
}

const failures = [];
for (const file of walk(root)) {
  const text = fs.readFileSync(file, "utf8");
  const marker = mojibakeMarkers.find((item) => text.includes(item));
  if (marker) failures.push(`${path.relative(root, file)} contains mojibake marker "${marker}"`);
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("Encoding check passed.");
