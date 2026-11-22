import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  outdir: 'dist',
  format: 'iife',
  target: 'es2020',
  legalComments: 'none',
  loader: { '.webp': 'dataurl', '.woff2': 'dataurl' },
});
let html = await readFile('index.html', 'utf8');
const css = result.outputFiles.find((file) => file.path.endsWith('.css')).text;
const js = result.outputFiles.find((file) => file.path.endsWith('.js')).text;
html = html
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '<script type="module" src="/src/main.js"></script>',
    () => '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
  );
const licenses = await Promise.all(
  ['three', '@fontsource/barlow', '@fontsource/barlow-condensed'].map(
    async (name) =>
      name +
      '\n' +
      (await readFile('node_modules/' + name + '/LICENSE', 'utf8')),
  ),
);
html = html.replace(
  '</html>',
  () =>
    '<!-- Bundled licenses\n' +
    licenses.join('\n\n').replace(/-->/g, '-- >') +
    '\n-->\n</html>',
);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', html);
console.log(
  'Built standalone game (' +
    (Buffer.byteLength(html) / 1048576).toFixed(2) +
    ' MiB).',
);
