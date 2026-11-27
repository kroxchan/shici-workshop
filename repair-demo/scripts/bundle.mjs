import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const files = ['src/model.js', 'src/motion.js', 'src/artwork.js', 'src/main.js'];
const code = await Promise.all(files.map(file => readFile(resolve(root, file), 'utf8')));
await writeFile(resolve(root, 'game.js'), code.join('\n\n'));
console.log('已生成 game.js，包含模型、绘制和触控。');
