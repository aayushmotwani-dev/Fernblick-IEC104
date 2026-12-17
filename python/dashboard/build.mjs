import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
await mkdir('dist/assets', {recursive:true});
await build({entryPoints:['src.jsx'], bundle:true, minify:true, outfile:'dist/assets/app.js', loader:{'.js':'jsx'}, target:'es2022'});
// Changed content gets a new URL so a normal refresh loads the latest dashboard.
const hash = async path => createHash('sha256').update(await readFile(path)).digest('hex').slice(0,12);
const js = await hash('dist/assets/app.js'), css = await hash('dist/assets/app.css');
await writeFile('dist/index.html', `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fernblick · Ferntechnik-Demo</title><link rel="stylesheet" href="/assets/app.css?v=${css}"></head><body><div id="root"></div><script type="module" src="/assets/app.js?v=${js}"></script></body></html>`);
