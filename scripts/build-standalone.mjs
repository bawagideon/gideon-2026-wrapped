import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'c:/Users/DELL/Documents/New folder';

function toDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase().slice(1);
  const mime = ext === 'webp' ? 'image/webp' : 'image/png';
  const b64 = fs.readFileSync(filePath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
let dataJs = fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8');
const audioJs = fs.readFileSync(path.join(ROOT, 'js/audio.js'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');

// Inline images in HTML and data.js
const assetFiles = fs.readdirSync(path.join(ROOT, 'assets'));
for (const file of assetFiles) {
  if (!/\.(png|webp)$/i.test(file)) continue;
  const rel = `assets/${file}`;
  const dataUri = toDataUri(path.join(ROOT, rel));
  html = html.replaceAll(`"${rel}"`, `"${dataUri}"`);
  dataJs = dataJs.replaceAll(`"${rel}"`, `"${dataUri}"`);
}

// Merge JS into a single non-module inline script
const cleanData = dataJs.replace(/export\s+/g, '');
const cleanAudio = audioJs.replace(/export\s+/g, '');
const cleanApp = appJs
  .replace(/import\s+\{[^}]+\}\s+from\s+"\.\/data\.js";\s*/g, '')
  .replace(/import\s+\{[^}]+\}\s+from\s+"\.\/audio\.js";\s*/g, '');

html = html.replace(
  '<link rel="stylesheet" href="css/styles.css" />',
  `<style>\n${css}\n</style>`
);

html = html.replace(
  '<script type="module" src="js/app.js"></script>',
  `<script>\n${cleanData}\n\n${cleanAudio}\n\n${cleanApp}\n</script>`
);

const outPath = path.join(ROOT, 'submission/standalone-index.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Standalone bundle written: ${outPath} (${Math.round(fs.statSync(outPath).size / 1024)} KB)`);
