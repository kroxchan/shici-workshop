#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const settings = JSON.parse(fs.readFileSync(path.join(root, 'workshop.config.json'), 'utf8'));
const url = new URL(settings.url);
if (url.protocol !== 'https:' || url.username || url.password) {
  throw new Error('Game URL must use HTTPS and contain no credentials');
}
if (!/^cli_[a-z0-9]+$/.test(settings.appId)) throw new Error('Invalid Feishu application ID');
if (!/^\d+\.\d+\.\d+$/.test(settings.version)) throw new Error('Invalid version');
for (const key of ['backgroundColor', 'progressColor']) {
  if (!/^#[0-9a-fA-F]{6}$/.test(settings[key])) throw new Error(`Invalid ${key}`);
}

const output = path.join(root, 'package');
fs.mkdirSync(output, { recursive: true });
const nativeFiles = [
  'app.js', 'app.ttss', 'pages/index/index.js',
  'pages/index/index.json', 'pages/index/index.ttml', 'pages/index/index.ttss'
];
for (const file of nativeFiles) {
  const source = path.join(root, 'native', file);
  const text = fs.readFileSync(source, 'utf8');
  if (file.endsWith('.js')) new vm.Script(text, { filename: file });
  if (file.endsWith('.json')) JSON.parse(text);
  const destination = path.join(output, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, text);
}

function writeJson(file, value) {
  fs.writeFileSync(path.join(output, file), JSON.stringify(value, null, 2) + '\n');
}
writeJson('app.json', {
  pages: ['pages/index/index'],
  window: {
    navigationBarTitleText: settings.appName,
    navigationBarBackgroundColor: settings.backgroundColor,
    navigationBarTextStyle: 'black',
    backgroundColor: settings.backgroundColor,
    enablePullDownRefresh: false
  }
});
writeJson('project.config.json', {
  appid: settings.appId,
  projectname: 'shici-workshop',
  description: '拾瓷工坊完整网页的小程序入口',
  miniprogramRoot: './',
  compileType: 'miniprogram',
  setting: { urlCheck: true, es6: true, postcss: false, minified: false }
});
fs.writeFileSync(path.join(output, 'workshop-config.js'), 'module.exports = ' + JSON.stringify({
  url: settings.url,
  progressColor: settings.progressColor
}, null, 2) + ';\n');

const app = JSON.parse(fs.readFileSync(path.join(output, 'app.json'), 'utf8'));
for (const page of app.pages) {
  for (const extension of ['js', 'json', 'ttml', 'ttss']) {
    if (!fs.existsSync(path.join(output, `${page}.${extension}`))) {
      throw new Error(`Missing page resource: ${page}.${extension}`);
    }
  }
}
const files = [...nativeFiles, 'app.json', 'project.config.json', 'workshop-config.js'].sort();
const entries = files.map(file => {
  const bytes = fs.readFileSync(path.join(output, file));
  return { file, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
});
const manifest = {
  appId: settings.appId,
  version: settings.version,
  url: settings.url,
  trustedDomain: url.hostname,
  totalBytes: entries.reduce((sum, item) => sum + item.bytes, 0),
  status: 'local-package-created-not-uploaded',
  files: entries
};
fs.writeFileSync(path.join(root, 'package-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ output, ...manifest }, null, 2));
