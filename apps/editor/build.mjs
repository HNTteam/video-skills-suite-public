// Build giao diện Xưởng Dựng → public/app.js (esbuild, không cần dev server)
import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
await esbuild.build({
  entryPoints: [path.join(dir, 'ui', 'main.jsx')],
  bundle: true, outfile: path.join(dir, 'public', 'app.js'), format: 'iife', jsx: 'automatic',
  minify: !process.argv.includes('--dev'), sourcemap: process.argv.includes('--dev') ? 'inline' : false,
  define: { 'process.env.NODE_ENV': process.argv.includes('--dev') ? '"development"' : '"production"' },
  target: ['chrome110', 'edge110'], logLevel: 'info', legalComments: 'none',
});
