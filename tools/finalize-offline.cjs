// Vite has already emitted and hashed its production assets. Publish the
// canonical scoped worker and hash this exact immutable playable release.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const site = path.resolve(process.argv[2] || 'dist');
fs.copyFileSync(path.resolve(__dirname, '../offline-worker.js'), path.join(site, 'offline-worker.js'));
// Keep game art/audio and their credits, the hashed application and stylesheet,
// and requested browser icons. The catalogue/share cover and preview are not
// gameplay files, but remain present in the online Pages release.
const runtime = ['index.html', 'hub.config.json', 'assets', 'icons/favicon.png', 'icons/apple-touch-icon.png'];
const expected = new Set([...runtime.map(p => p.split('/')[0]), 'offline-worker.js', 'offline-manifest.json']);
for (const file of fs.readdirSync(site)) if (!expected.has(file)) throw Error('Unclassified release file: ' + file);
const iconNames = new Set(['favicon.png', 'apple-touch-icon.png', 'cover.webp', 'preview.jpg']);
for (const file of fs.readdirSync(path.join(site, 'icons'))) if (!iconNames.has(file)) throw Error('Unclassified release icon: ' + file);
execFileSync(process.execPath, [path.resolve(__dirname, 'generate-offline-manifest.cjs'), site, 'hell-descent', ...runtime], { stdio: 'inherit' });
