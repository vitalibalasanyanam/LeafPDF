import {chromium} from 'playwright-core';
import {PDFDocument, rgb, degrees, StandardFonts} from 'pdf-lib';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

mkdirSync('tests/out',{recursive:true});
const sample = await PDFDocument.create();
const bold = await sample.embedFont(StandardFonts.HelveticaBold);
const ink = rgb(.10,.22,.20), muted = rgb(.30,.40,.38), teal = rgb(.03,.48,.42);
for (let n = 0; n < 3; n++) {
  const p = sample.addPage([595,842]);
  const text = (str,x,y,size=15,font=undefined,color=ink) => p.drawText(str,{x,y:842-y,size,font,color});
  p.drawRectangle({x:45,y:740,width:505,height:55,color:rgb(.9,.96,.94)});
  text('F I E L D    G U I D E     /     0' + (n+1),62,81,13,bold,teal);
  text(['The riverside trail','Under the canopy','Crossing the bridge'][n],45,171,36,bold);
  text('A walking route through the wooded valley',46,205,18,undefined,muted);
  text('Route notes',46,280,20,bold);
  text('Follow the path along the east bank of the river.',46,322,17);
  text('Keep to the lower trail at the first junction.',46,351,17);
  text('Look for the footbridge beyond the willow trees.',46,380,17);
  text('Before you go',46,459,20,bold);
  for (const [i,item] of ['Fill your water bottle','Check the trail map','Pack a rain jacket'].entries()) {
    p.drawRectangle({x:48,y:333-i*38,width:15,height:15,borderWidth:1,borderColor:muted});
    text(item,80,508+i*38,16);
  }
  p.drawLine({start:{x:45,y:73},end:{x:550,y:73},color:teal,thickness:1});
  text('Valley walks',46,796,12,bold,teal);
  text(String(n+1),538,796,12);
  if (n===1) {p.setCropBox(20,30,550,780); p.setRotation(degrees(90));}
}
writeFileSync('tests/out/sample.pdf',await sample.save());
const browser = await chromium.launch({channel:process.env.LEAF_BROWSER || 'msedge',headless:true});
try {
  const tab = await browser.newPage({viewport:{width:1160,height:850},offline:true});
  tab.setDefaultTimeout(8000);
  const errors = [];
  tab.on('pageerror',e => {errors.push(e.message);console.log(e);});
  tab.on('console',m => {
    if (m.type() === 'error' || (m.type() === 'warning' && !m.text().includes('Setting up fake worker')))
      errors.push(m.text().slice(0,500));
  });
  tab.on('request',req => {if (/^https?:/.test(req.url())) errors.push(req.url());});
  tab.on('dialog',async d => d.accept());
  await tab.goto(pathToFileURL(process.env.LEAF_HTML || 'dist/LeafPDF.html').href);
  await tab.waitForSelector('[data-ready=true]');
  await tab.screenshot({path:'tests/out/start.png'});
  const click = id => tab.click('#'+id);
  const tool = name => tab.click('[data-tool='+name+']');
  const waitPage = async () => {
    try { await tab.waitForSelector('#paper[style*="visible"]'); }
    catch(e) {
      console.log(await tab.locator('body').innerText());
      throw e;
    }
    return tab.locator('#overlay').boundingBox();
  };
  const place = async (x,y,x2,y2) => {
    const r = await waitPage();
    await tab.mouse.move(r.x+r.width*x,r.y+r.height*y);
    await tab.mouse.down();
    if (x2 !== undefined) await tab.mouse.move(r.x+r.width*x2,r.y+r.height*y2,{steps:8});
    await tab.mouse.up();
  };
  const addText = async (value,x,y) => {
    await tool('text');
    await place(x,y);
    await tab.fill('#words',value);
    await click('apply');
    await tab.waitForSelector('#typeDialog',{state:'hidden'});
  };
  const save = async name => {
    const downloading = tab.waitForEvent('download');
    await click('save');
    const download = await downloading;
    await download.saveAs('tests/out/'+name+'.pdf');
    return PDFDocument.load(readFileSync('tests/out/'+name+'.pdf'));
  };
  await tab.setInputFiles('#file','tests/out/sample.pdf');
  await waitPage();
  await tool('highlight');
  await place(.075,.362,.675,.388);
  await tool('box');
  await place(.06,.772,.65,.845);
  await addText('Meet at the trailhead at 9 AM',.08,.792);
  await tab.click('[title="Teal"]');
  await tool('pen');
  await place(.078,.594,.093,.605);
  await place(.093,.605,.125,.578);
  await click('undo');
  await click('redo');
  await tool('highlight');
  await tab.mouse.move(10,10);
  await tab.waitForTimeout(250);
  await tab.screenshot({path:'tests/out/editor.png'});
  await click('next');
  await addText('Rotated document',.12,.2);
  await click('rotate');
  await addText('Turned twice',.14,.15);
  await click('earlier');
  await click('add');
  await addText('Test page',.2,.2);
  await click('later');
  await click('next');
  await click('remove');
  const result = await save('edited');
  assert.equal(result.getPageCount(),3);
  assert.equal(result.getPage(0).getRotation().angle,180);
  await tab.setInputFiles('#file','tests/out/edited.pdf');
  await tab.waitForFunction(() => document.getElementById('filename').textContent === 'edited.pdf');
  assert.equal(await tab.title(),'LeafPDF');
  await waitPage();
  await click('next');
  await waitPage();
  await tab.screenshot({path:'tests/out/reopened.png'});
  await click('new');
  await waitPage();
  await addText('Hello · გამარჯობა',.12,.15);
  await tab.setInputFiles('#picture','tests/out/start.png');
  await tab.waitForSelector('[data-tool=image].active');
  await place(.1,.3,.7,.75);
  await click('plus');
  await waitPage();
  await click('fit');
  await waitPage();
  const blank = await save('new');
  assert.equal(blank.getPageCount(),1);
  await tab.reload();
  await tab.waitForSelector('[data-ready=true]');
  await click('blank');
  await waitPage();
  await addText('A new PDF',.15,.25);
  await save('blank');
  assert.deepEqual(errors,[]);
  console.log('Offline editor tests passed.');
} finally { await browser.close(); }
