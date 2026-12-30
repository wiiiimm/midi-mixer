// Lets another Astro site include midi-mixer: its pages, styles, icons and offline support.
// midi-mixer's own build only uses stampServiceWorker from here (see astro.config.mjs).
// README.md ("Use it in another Astro site") has an example.
import { createHash } from 'node:crypto';
import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('./', import.meta.url);
const publicDirectory = new URL('./public/', root);
const repertoire = fileURLToPath(new URL('./src/scripts/midi/repertoire.ts', root)).replaceAll('\\', '/');

// Browsers look for a new version of an installed app by checking whether sw.js has changed, and
// the app's code changes in hashed bundles that sw.js doesn't name. So each build stamps sw.js with
// a hash of what was built (the pages, which name the bundles, plus the other top-level files such
// as the unhashed stylesheets): a deploy that changes anything changes sw.js, and the open app
// offers to reload (pwa.ts). The same build always gets the same stamp.
async function stamp(dir, songFiles = []) {
  const worker = new URL('sw.js', dir), files = [];
  for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isFile() && entry.name !== 'sw.js') files.push(entry.name);
  }
  const hash = createHash('sha256');
  for (const name of files) hash.update(name).update(await readFile(new URL(encodeURIComponent(name), dir)));
  // A site's own songs can be in folders, which the listing above leaves out.
  for (const file of songFiles) hash.update(await readFile(file));
  const source = await readFile(worker, 'utf8');
  hash.update(source);
  const pattern = /const VERSION = '([^']+)';/;
  if (!pattern.test(source)) throw new Error('stamp-service-worker: no VERSION line in sw.js');
  await writeFile(worker, source.replace(pattern, (_, version) => "const VERSION = '" + version + '-' + hash.digest('hex').slice(0, 12) + "';"));
}

export const stampServiceWorker = {
  name: 'stamp-service-worker',
  hooks: { 'astro:build:done': ({ dir }) => stamp(dir) },
};

const TYPES = {
  '.css': 'text/css', '.js': 'text/javascript', '.mid': 'audio/midi', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

/** Adds midi-mixer to an Astro site. See integration.d.mts for the options. */
export default function midiMixer({ songs } = {}) {
  // The site's own public/ files win over the ones here. A site with its own songs gets none of ours.
  const shared = readdirSync(publicDirectory).filter(name => !(songs && extname(name) === '.mid'));
  let sitePublic;
  const siteHas = name => existsSync(new URL(encodeURIComponent(name), sitePublic));

  return {
    name: 'midi-mixer',
    hooks: {
      'astro:config:setup': ({ injectRoute, updateConfig }) => {
        injectRoute({ pattern: '/', entrypoint: new URL('./src/pages/index.astro', root) });
        injectRoute({ pattern: '/metronome', entrypoint: new URL('./src/pages/metronome.astro', root) });
        updateConfig({
          // The app links to metronome.html, and sw.js caches the pages by these names.
          build: { format: 'file' },
          trailingSlash: 'never',
          vite: {
            plugins: [{
              name: 'midi-mixer',
              enforce: 'pre',
              load(id) {
                if (songs && id.split('?')[0] === repertoire) return 'export const bundledSongs = ' + JSON.stringify(songs) + ';';
              },
              configureServer(server) {
                server.middlewares.use(async (request, response, next) => {
                  try {
                    const name = decodeURIComponent((request.url ?? '').split('?')[0]).slice(1);
                    if (!shared.includes(name) || siteHas(name)) return next();
                    const body = await readFile(new URL(encodeURIComponent(name), publicDirectory));
                    response.setHeader('Content-Type', TYPES[extname(name)] ?? 'application/octet-stream');
                    response.end(body);
                  } catch (error) { next(error); }
                });
              },
            }],
          },
        });
      },
      'astro:config:done': ({ config }) => { sitePublic = config.publicDir; },
      'astro:build:done': async ({ dir }) => {
        for (const name of shared) {
          const target = new URL(encodeURIComponent(name), dir);
          if (!existsSync(target)) await copyFile(new URL(encodeURIComponent(name), publicDirectory), target);
        }
        const songFiles = [];
        if (songs) {
          for (const [title, path] of songs) {
            // Resolved as the browser will, so './song.mid' and '/song.mid' are the same file.
            const file = new URL('.' + new URL(path, 'http://site/').pathname, dir);
            if (!existsSync(file)) throw new Error('midi-mixer: no file at ' + path + ' for the song "' + title + '". Put it in public/.');
            songFiles.push(file);
          }
        }
        // A site with its own service worker keeps it exactly as it is.
        if (siteHas('sw.js')) return;
        if (songs) {
          const worker = new URL('sw.js', dir), source = await readFile(worker, 'utf8');
          const pattern = /const SONGS = \[[^\]]*\];/;
          if (!pattern.test(source)) throw new Error('midi-mixer: no SONGS line in sw.js');
          await writeFile(worker, source.replace(pattern, () => 'const SONGS = ' + JSON.stringify(songs.map(([, path]) => path)) + ';'));
        }
        await stamp(dir, songFiles);
      },
    },
  };
}
