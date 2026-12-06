import { cp, mkdir, readdir, writeFile } from 'node:fs/promises';

const source = new URL('../dist/', import.meta.url);
const output = new URL('../pages-dist/', import.meta.url);
await mkdir(output, { recursive: true });
for (const entry of await readdir(source, { withFileTypes: true })) {
  if (entry.name.startsWith('.') || entry.name === 'server') continue;
  await cp(new URL(entry.name, source), new URL(entry.name, output), { recursive: true });
}
const routes = { version: 1, include: ['/api/visits', '/api/guestbook'], exclude: [] };
await writeFile(new URL('_routes.json', output), JSON.stringify(routes));
