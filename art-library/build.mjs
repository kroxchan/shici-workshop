import { createRequire } from 'node:module';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const nodePaths = ['/Users/bytedance/.local/share/dsh-game-studio/node_modules'];
const require = createRequire(import.meta.url);
const exists = async (path) => access(path).then(() => true, () => false);
const scriptJSON = (value) => JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
const dataURI = (content, mime) => `data:${mime};base64,${content.toString('base64')}`;

async function buildStandalone(catalog) {
  const paths = new Set(['assets/workshop.jpg']);
  for (const item of catalog.items) {
    if (item.portrait) paths.add(item.portrait);
    for (const grade of item.grades) paths.add(`assets/thumbnails/${item.id}_G${grade}.png`);
  }
  for (const reward of catalog.rewards ?? []) {
    const png = `assets/rewards/${reward.id}.png`;
    paths.add(await exists(resolve(root, png)) ? png : reward.file || `assets/rewards/${reward.id}.svg`);
  }
  const assets = {};
  for (const path of paths) {
    if (!await exists(resolve(root, path))) continue;
    const mime = path.endsWith('.svg') ? 'image/svg+xml' : path.endsWith('.png') ? 'image/png' : 'image/jpeg';
    assets[path] = dataURI(await readFile(resolve(root, path)), mime);
  }
  let css = await readFile(resolve(root, 'preview.css'), 'utf8');
  const backdrop = assets['assets/workshop.jpg'];
  if (backdrop) {
    css = `:root{--workshop-backdrop:url("${backdrop}")}\n${css.replaceAll('url("./assets/workshop.jpg")', 'var(--workshop-backdrop)')}`;
  }
  const js = (await readFile(resolve(root, 'assets/preview.js'), 'utf8')).replace(/<\/script/gi, '<\\/script');
  let html = await readFile(resolve(root, 'index.html'), 'utf8');
  html = html.replace('<link rel="stylesheet" href="./preview.css">', () => `<style>${css}</style>`);
  html = html.replace('<script type="module" src="./assets/preview.js"></script>', () => `<script>window.__INLINE_CATALOG=${scriptJSON(catalog)};window.__INLINE_ASSETS=${scriptJSON(assets)};</script>\n<script type="module">${js}</script>`);
  html = html.replace('href="./catalog.json"', () => `download="catalog.json" href="${dataURI(Buffer.from(JSON.stringify(catalog, null, 2)), 'application/json')}"`);
  html = html.replace('<a class="brand" href="./index.html"', '<a class="brand" href="#"');
  const filename = '拾瓷工坊-素材预览.html';
  await writeFile(resolve(root, filename), html, 'utf8');
  console.log(`PASS: ${filename} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB), inline catalog, CSS, JS and ${Object.keys(assets).length} local images.`);
  if (Object.keys(assets).length < paths.size) console.log(`PENDING: ${paths.size - Object.keys(assets).length} image(s) not embedded yet. Rebuild after lead finishes thumbnails.`);
}

async function buildPreview() {
  const modelPath = resolve(root, 'src/models.mjs');
  if (!await exists(modelPath)) {
    console.error('PENDING: src/models.mjs is not ready. No replacement model was created.');
    process.exitCode = 2;
    return;
  }
  const { build } = require(require.resolve('esbuild', { paths: [root, ...nodePaths] }));
  await mkdir(resolve(root, 'assets'), { recursive: true });
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['src/preview.mjs'],
    outfile: 'assets/preview.js',
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['es2022'],
    nodePaths,
    minify: true,
    legalComments: 'inline',
    metafile: true,
    logLevel: 'info',
  });
  const external = Object.values(result.metafile.outputs).flatMap((output) => output.imports.filter((item) => item.external));
  if (external.length) throw new Error(`Bundle contains external dependencies: ${external.map((item) => item.path).join(', ')}`);
  console.log('PASS: assets/preview.js bundles Three.js, OrbitControls, GLTFExporter and models locally.');
  const missing = [];
  if (!await exists(resolve(root, 'assets/workshop.jpg'))) missing.push('assets/workshop.jpg');
  const catalogPath = resolve(root, 'catalog.json');
  if (await exists(catalogPath)) {
    const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
    if (!Array.isArray(catalog.items) || !catalog.items.length) throw new Error('catalog.json must contain items.');
    for (const item of catalog.items) {
      for (const grade of item.grades) {
        const thumbnail = `assets/thumbnails/${item.id}_G${grade}.png`;
        if (!await exists(resolve(root, thumbnail))) missing.push(thumbnail);
      }
    }
    for (const reward of catalog.rewards ?? []) {
      const png = `assets/rewards/${reward.id}.png`;
      const svg = reward.file || `assets/rewards/${reward.id}.svg`;
      if (!await exists(resolve(root, png)) && !await exists(resolve(root, svg))) missing.push(`${png} (or local SVG)`);
    }
    await buildStandalone(catalog);
  } else missing.push('catalog.json');
  if (missing.length) {
    console.log(`PENDING lead-produced assets (${missing.length}):\n${missing.join('\n')}`);
    if (process.argv.includes('--verify-assets')) process.exitCode = 2;
  } else console.log('PASS: catalog, workshop backdrop, all thumbnails and reward artwork exist.');
}

buildPreview().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
