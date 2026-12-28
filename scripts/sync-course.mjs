import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function runNodeScript(relPath, extraArgs = []) {
  execFileSync(process.execPath, [path.join(ROOT_DIR, relPath), ...extraArgs], {
    stdio: 'inherit'
  });
}

function bumpServiceWorkerCache() {
  const swPath = path.join(ROOT_DIR, 'sw.js');
  const sw = fs.readFileSync(swPath, 'utf8');
  const m = sw.match(/const CACHE_NAME = 'esperanto-pwa-v(\d+)';/);
  if (m) {
    const next = Number(m[1]) + 1;
    const updated = sw.replace(m[0], `const CACHE_NAME = 'esperanto-pwa-v${next}';`);
    fs.writeFileSync(swPath, updated, 'utf8');
    console.log(`🔄 Service Worker incrémenté -> esperanto-pwa-v${next}`);
  }
}

function main() {
  const args = process.argv.slice(2);
  console.log('=== 1/3 Extraction Markdown -> data/fr/ ===');
  runNodeScript('scripts/parse-lessons.mjs', args);

  const hasKey = Boolean(process.env.GEMINI_API_KEY) || fs.existsSync(path.join(ROOT_DIR, '.env'));
  if (hasKey) {
    console.log('\n=== 2/3 Traduction incrémentale Gemini -> data/{en,de,ru,it,es}/ ===');
    runNodeScript('scripts/translate-course.mjs');
  } else {
    console.log('\n=== 2/3 Reconstruction depuis le cache existant (sans GEMINI_API_KEY) ===');
    runNodeScript('scripts/translate-course.mjs');
  }

  console.log('\n=== 3/3 Mise à jour du Service Worker ===');
  bumpServiceWorkerCache();
  console.log('🎉 Synchronisation terminée !');
}

main();
