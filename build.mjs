import { build, context } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const out = 'gingerbread-house.html';
const wrap = { name: 'wrap', setup(b) { b.onEnd(r => { if (r.errors.length) return; const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'); const html = readFileSync('src/index.src.html', 'utf8').split('/*APP*/').join('\n' + js); writeFileSync(out, html); console.log(out, (html.length / 1048576).toFixed(2) + ' MB'); }); } };
const o = { entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, plugins: [wrap], legalComments: 'none' };
if (process.argv.includes('--watch')) { const c = await context(o); await c.watch(); } else await build(o);
