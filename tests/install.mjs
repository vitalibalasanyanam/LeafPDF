import {chromium} from 'playwright-core';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {PDFDocument} from 'pdf-lib';

const types = new Map([
  ['index.html','text/html'], ['manifest.webmanifest','application/manifest+json'],
  ['leaf-192.png','image/png'], ['leaf-512.png','image/png'], ['sw.js','text/javascript']
]);
const server = createServer((req,res) => {
  const name = req.url.slice('/leafpdf/'.length) || 'index.html';
  if (!req.url.startsWith('/leafpdf/') || !types.has(name) || req.method !== 'GET') {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200,{'Content-Type':types.get(name)});
  res.end(readFileSync('dist/site/'+name));
});
// The install prompt is disabled in private windows. Use a fresh temporary profile.
const context = await chromium.launchPersistentContext('',{channel:process.env.LEAF_BROWSER || 'msedge', headless:true});
try {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const root = 'http://127.0.0.1:'+server.address().port+'/leafpdf/';
  const page = await context.newPage();
  const errors = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e => errors.push(e.message));
  page.on('console',e => { if (e.type()==='error') errors.push(e.text().slice(0,400)); });
  page.on('request',r => {
    if (/^https?:/.test(r.url()) && (!r.url().startsWith(root) || r.method() !== 'GET')) errors.push(r.url());
  });
  await page.goto(root);
  await page.waitForSelector('[data-offline-ready=true][data-ready=true]');
  const session = await context.newCDPSession(page);
  await session.send('Page.enable');
  const check = await session.send('Page.getInstallabilityErrors');
  assert.deepEqual(check.installabilityErrors,[]);
  console.log('Edge installability check passed.');
  await context.setOffline(true);
  server.close();
  const response = await page.reload();
  assert.equal(response.fromServiceWorker(),true);
  await page.waitForSelector('[data-ready=true]');
  const pdf = await PDFDocument.create();
  pdf.addPage();
  await page.setInputFiles('#file',{name:'Private example.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())});
  await page.waitForSelector('#paper[style*="visible"]');
  await page.click('#rotate');
  await page.waitForSelector('#paper[style*="visible"]');
  const saving = page.waitForEvent('download');
  await page.click('#save');
  const file = await (await saving).path();
  const result = await PDFDocument.load(readFileSync(file));
  assert.equal(result.getPage(0).getRotation().angle,90);
  const cached = await page.evaluate(async () => {
    const entries = [];
    for (const name of await caches.keys()) {
      for (const r of await (await caches.open(name)).keys()) entries.push(r.url);
    }
    return entries;
  });
  assert.deepEqual(cached.sort(),[...types.keys()].filter(n => n !== 'sw.js').map(n => root+n).sort());
  assert.deepEqual(errors,[]);
  console.log('Offline relaunch, PDF export and cache contents verified.');
} finally {
  if (server.listening) server.close();
  await context.close();
}
