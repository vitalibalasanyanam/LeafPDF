import {readFileSync as read, readdirSync, mkdirSync, writeFileSync, statSync, copyFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const text = path => read(path, 'utf8');
const pack = path => gzipSync(read('node_modules/' + path), {level:9}).toString('base64');
const bundle = {
  reader: pack('pdfjs-dist/build/pdf.min.mjs'),
  worker: pack('pdfjs-dist/build/pdf.worker.min.mjs'),
  writer: pack('pdf-lib/dist/pdf-lib.min.js'),
  assets: {}
};
const notices = ['LICENSE','node_modules/pdfjs-dist/LICENSE','node_modules/pdf-lib/LICENSE.md',
  'node_modules/@pdf-lib/standard-fonts/LICENSE.md','node_modules/@pdf-lib/upng/LICENSE',
  'node_modules/pako/LICENSE','node_modules/tslib/LICENSE.txt'];
for (const dir of ['standard_fonts','cmaps','wasm']) {
  const folder = 'pdfjs-dist/' + dir + '/';
  for (const name of readdirSync('node_modules/' + folder)) {
    if (name.startsWith('LICENSE')) notices.push('node_modules/' + folder + name);
    else if (!name.includes('quickjs') && !name.endsWith('.js')) bundle.assets[name] = pack(folder + name);
  }
}
bundle.licenses = notices.map(path => path + '\n\n' + text(path)).join('\n\n------------------------\n\n');
const code = 'const bundle = ' + JSON.stringify(bundle).replaceAll('<','\\u003c') + ';\n' +
  ['icons','editor','pdf'].map(name => text('src/' + name + '.js')).join('\n');
function buildHTML(hosted) {
  const js = (code + (hosted ? '\n' + text('src/install.js') : '')).replace(/\r\n?/g, '\n');
  const digest = createHash('sha256').update(js).digest('base64');
  const head = '<link rel="manifest" href="./manifest.webmanifest"><link rel="icon" href="./leaf-192.png"><meta name="theme-color" content="#087f71">';
  return text('src/index.html')
    .replace('APP_HASH',digest)
    .replace('HOST_WORKERS',hosted ? "'self'" : '')
    .replace('HOST_IMAGES',hosted ? "'self'" : '')
    .replace('HOST_MANIFEST',hosted ? "'self'" : "'none'")
    .replace('<!-- HOST_HEAD -->',hosted ? head : '')
    .replace('<!-- HOST_INSTALL -->',hosted ? '<button id="install" class="outline" hidden data-i="download">Install LeafPDF</button>' : '')
    .replace('/*CSS*/', () => text('src/style.css'))
    .replace('/*APP*/', () => js);
}
mkdirSync('dist/site', {recursive:true});
writeFileSync('dist/LeafPDF.html', buildHTML(false));
const site = {
  'index.html': buildHTML(true),
  'manifest.webmanifest': text('src/manifest.webmanifest'),
  'leaf-192.png': read('src/leaf-192.png'),
  'leaf-512.png': read('src/leaf-512.png')
};
const hash = createHash('sha256');
for (const [name,data] of Object.entries(site)) {
  hash.update(data);
  writeFileSync('dist/site/'+name,data);
}
const worker = text('src/sw.js');
writeFileSync('dist/site/sw.js',worker.replace('BUILD_HASH',hash.update(worker).digest('hex')));
if (process.argv.includes('--pages')) {
  mkdirSync('docs',{recursive:true});
  for (const file of [...Object.keys(site),'sw.js']) copyFileSync('dist/site/'+file,'docs/'+file);
  writeFileSync('docs/.nojekyll','');
}
const files = ['LeafPDF.html'];
if (process.platform === 'win32') {
  const compiler = join(process.env.SystemRoot,'Microsoft.NET','Framework','v4.0.30319','csc.exe');
  execFileSync(compiler, ['/nologo','/optimize+','/target:winexe','/platform:anycpu',
    '/win32icon:src\\Leaf.ico','/win32manifest:src\\app.manifest','/out:dist\\LeafPDF.exe',
    '/resource:dist\\LeafPDF.html,LeafPDF.html','src\\LeafPDF.cs'], {stdio:'inherit'});
  files.push('LeafPDF.exe');
}
writeFileSync('dist/SHA256SUMS.txt', files.map(name => {
  const path = 'dist/' + name;
  console.log(name, statSync(path).size, 'bytes');
  return createHash('sha256').update(read(path)).digest('hex') + '  ' + name + '\n';
}).join(''));
