const esbuild = require('esbuild');
const fs = require('fs');
fs.mkdirSync('dist/js', { recursive: true });
esbuild.buildSync({ entryPoints: ['src/scene.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: 'dist/js/scene.js', legalComments: 'eof' });
fs.mkdirSync('dist/licenses', { recursive: true });
fs.copyFileSync('node_modules/three/LICENSE', 'dist/licenses/three.txt');
