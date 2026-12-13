import { defineConfig } from 'astro/config';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const publicDirectory = fileURLToPath(new URL('./public/', import.meta.url));

// Browsers look for a new version of an installed app by checking whether sw.js has changed, and
// the app's code changes in hashed bundles that sw.js doesn't name. So each build stamps sw.js with
// a hash of what was built (the pages, which name the bundles, plus the other top-level files such
// as the unhashed stylesheets): a deploy that changes anything changes sw.js, and the open app
// offers to reload (pwa.ts). The same build always gets the same stamp.
const stampServiceWorker = {
  name: 'stamp-service-worker',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const worker = new URL('sw.js', dir), files = [];
      for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
        if (entry.isFile() && entry.name !== 'sw.js') files.push(entry.name);
      }
      const hash = createHash('sha256');
      for (const name of files) hash.update(name).update(await readFile(new URL(name, dir)));
      const source = await readFile(worker, 'utf8');
      hash.update(source);
      const pattern = /const VERSION = '([^']+)';/;
      if (!pattern.test(source)) throw new Error('stamp-service-worker: no VERSION line in sw.js');
      await writeFile(worker, source.replace(pattern, (_, version) => "const VERSION = '" + version + '-' + hash.digest('hex').slice(0, 12) + "';"));
    },
  },
};

export default defineConfig({
  // Public URL of the deployed site; makes og:image/og:url/canonical absolute.
  site: process.env.SITE_URL || 'https://midi-mixer.wiiiimm.codes',
  build: { format: 'file' },
  trailingSlash: 'never',
  server: { host: '127.0.0.1', port: 8000 },
  devToolbar: { enabled: false },
  integrations: [stampServiceWorker],
  vite: {
    plugins: [{
      name: 'reload-public-assets',
      configureServer(server) {
        server.watcher.add(publicDirectory);
        server.watcher.on('change', file => {
          if (file.startsWith(publicDirectory)) {
            server.ws.send({ type: 'full-reload', path: '*' });
          }
        });
      },
    }],
  },
});
