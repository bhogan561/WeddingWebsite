import { cp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist');
// Fixed, verified destination inside this checkout; never accept a deletion path from arguments.
if (path.dirname(output) !== path.resolve(root) || path.basename(output) !== 'dist') throw new Error('Unsafe build destination');
const files = [
  'index.html', 'robots.txt', '.nojekyll', 'assets/sprig.svg', 'css/styles.css',
  'js/config.js', 'js/app.js', 'js/state.js', 'js/validation.js',
  'js/api/client.js', 'js/api/errors.js', 'js/api/transport.js',
];
const html = await readFile(path.join(root, 'public/index.html'), 'utf8');
if (html.includes('rsvp-development')) throw new Error('A development marker must never enter a production build');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of files) {
  const target = path.join(output, file);
  await mkdir(path.dirname(target), { recursive: true });
  await cp(path.join(root, 'public', file), target);
}
const built = await readdir(output, { recursive: true });
if (built.some(file => /mock|fixture|__dev/i.test(file))) throw new Error('Mock files found in production output');
console.log(`Prepared ${files.length} public files in dist/. No deployment performed.`);
