import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const modules = ['capture', 'config', 'desk', 'exhibits', 'proof', 'stage', 'transport'];
await mkdir(output, { recursive: true });
const inventory = [];

for (const directory of modules) {
  const from = new URL(directory + '/', root);
  const to = new URL(directory + '/', output);
  await cp(from, to, { recursive: true, force: true });
  const files = await readdir(from);
  for (const file of files.sort()) {
    const bytes = await readFile(new URL(file, from));
    inventory.push({
      file: directory + '/' + file,
      bytes: bytes.byteLength,
      sha256: createHash('sha256').update(bytes).digest('hex')
    });
  }
}
await cp(new URL('package.json', root), new URL('package.json', output));
await writeFile(new URL('build-manifest.json', output), JSON.stringify({ inventory }, null, 2) + '\n');
console.log('Built ' + inventory.length + ' production files and dist/build-manifest.json');
