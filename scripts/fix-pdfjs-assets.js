"use strict";

const fs = require("fs");
const path = require("path");

// pdfjs-dist 5.x CSS references tree item icons that are not always packaged.
// Create lightweight placeholders so webpack can resolve the assets during build.
const targetDir = path.join(process.cwd(), "node_modules", "pdfjs-dist", "web", "images");
const icons = [
  {
    name: "treeitem-expanded.svg",
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
  <rect x="4" y="11" width="16" height="2" rx="1" />
  <rect x="11" y="4" width="2" height="16" rx="1" />
</svg>
`,
  },
  {
    name: "treeitem-collapsed.svg",
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
  <path d="M10 6.5a1 1 0 0 0-1.6-.8L5 9.2a1 1 0 0 0 0 1.6l3.4 3.5a1 1 0 0 0 1.6-.7z" />
</svg>
`,
  },
];

if (!fs.existsSync(targetDir)) {
  // Dependency not installed; nothing to do.
  process.exit(0);
}

let created = 0;
for (const icon of icons) {
  const outPath = path.join(targetDir, icon.name);
  if (!fs.existsSync(outPath)) {
    fs.writeFileSync(outPath, icon.content.trimStart(), "utf8");
    created += 1;
  }
}

if (created > 0) {
  console.log(`Added ${created} pdfjs-dist tree item icon placeholder${created > 1 ? "s" : ""}.`);
}
