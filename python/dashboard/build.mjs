import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// "npm run build" makes the dashboard for master.py (dist).
// "npm run build:online" makes the version without Python for GitHub Pages (online-dist).
const online = process.argv[2] === 'online';
const out = online ? 'online-dist' : 'dist', root = online ? '' : '/';
await mkdir(out+'/assets', {recursive:true});
await build({entryPoints:['src.jsx'], bundle:true, minify:true, outfile:out+'/assets/app.js', loader:{'.js':'jsx'}, target:'es2022', define:{ONLINE:String(online)}});
// Changed content gets a new URL so a normal refresh loads the latest dashboard.
const hash = async path => createHash('sha256').update(await readFile(path)).digest('hex').slice(0,12);
const js = await hash(out+'/assets/app.js'), css = await hash(out+'/assets/app.css');
const description = online ? '<meta name="description" content="Fernwirktechnik zum Ausprobieren: simulierte Unterstation und Leitstelle mit IEC-104-Telegrammen.">' : '';
const icon = `<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='6' fill='%23d4edaa'/><path d='M10 22 22 10M13 10h9v9' fill='none' stroke='%23143d2b' stroke-width='3'/></svg>">`;
await writeFile(out+'/index.html', `<!doctype html><html lang="${online?'de':'en'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Fernblick · Ferntechnik-Demo</title>${icon}${description}<link rel="stylesheet" href="${root}assets/app.css?v=${css}"></head><body><div id="root"></div><script type="module" src="${root}assets/app.js?v=${js}"></script></body></html>`);
