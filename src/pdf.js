// All scripts, fonts, CMaps and image codecs are compressed inside this one HTML file.
async function unpack(data) {
  const binary = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  const stream = new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function scriptURL(data) {
  return URL.createObjectURL(new Blob([await unpack(data)],{type:'text/javascript'}));
}
class LocalAssets {
  async fetch({filename}) {
    if (!Object.hasOwn(bundle.assets,filename)) throw new Error('Unsupported PDF resource');
    return unpack(bundle.assets[filename]);
  }
}
let reader, writer, view, activeTask, generation = 0;
async function initialize() {
  $('licenses').textContent = bundle.licenses;
  const [main,worker,lib] = await Promise.all([bundle.reader,bundle.worker,bundle.writer].map(scriptURL));
  reader = await import(main);
  reader.GlobalWorkerOptions.workerSrc = worker;
  await new Promise((ok,fail) => {
    const script = document.createElement('script');
    script.onload = ok;
    script.onerror = fail;
    script.src = lib;
    document.head.append(script);
  });
  writer = window.PDFLib;
  document.body.dataset.ready = 'true';
}
const ready = initialize().catch(e => {
  console.error(e);
  notice('Unable to load LeafPDF. Try a current version of Edge or Chrome.');
});
async function openFile(file) {
  if (busy || (dirty() && !confirm('Discard unsaved changes and open another PDF?'))) return;
  busy = true;
  document.body.inert = true;
  let task;
  try {
    await ready;
    if (!writer) throw Error('This browser could not load the editor.');
    const bytes = file ? new Uint8Array(await file.arrayBuffer()) : null;
    let preview;
    if (bytes) {
      task = reader.getDocument({data:bytes.slice(), BinaryDataFactory:LocalAssets,
        useWorkerFetch:false, useSystemFonts:true, isEvalSupported:false, enableXfa:false});
      preview = await task.promise;
      if (!preview.numPages) throw Error('This document has no pages.');
      const fields = await preview.getFieldObjects();
      if (fields && Object.values(fields).some(group => group.some(f => f.type === 'signature')))
        throw Error('This PDF contains a signature field. Choose an unsigned copy.');
      await writer.PDFDocument.load(bytes,{updateMetadata:false});
    }
    cancelDrag();
    const old = activeTask;
    activeTask = task;
    doc = preview;
    source = bytes;
    filename = file?.name || 'Untitled.pdf';
    pages = file ? Array.from({length:doc.numPages},(_,n) => ({n,turn:0,marks:[]})) : [blankPage()];
    saved = pages;
    index = 0;
    history.length = future.length = 0;
    selected = -1;
    view = picture = null;
    tool = 'select';
    fitting = true;
    document.body.classList.add('loaded');
    // Keep file names out of browser history and synced tab titles.
    $('words').value = '';
    $('notice').hidden = true;
    rebuildPages();
    go(0);
    if (old) old.destroy().catch(console.warn);
  } catch (err) {
    console.warn(err);
    if (task && task !== activeTask) task.destroy().catch(console.warn);
    const msg = /password|encrypt/i.test(err.message) ? 'Choose a PDF without password protection or encryption.' :
      /signature field/.test(err.message) ? err.message : 'Could not open this PDF. Check that it is a valid, unprotected PDF.';
    notice(msg);
  } finally { busy = false; document.body.inert = false; }
}
$('blank').onclick = () => openFile(null);
$('new').onclick = $('blank').onclick;
$('open').onclick = $('choose').onclick = () => $('file').click();
$('file').onchange = e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) openFile(file);
};
window.ondragover = e => { e.preventDefault(); document.body.classList.add('dragging'); };
window.ondragleave = e => { if (!e.relatedTarget) document.body.classList.remove('dragging'); };
window.ondrop = e => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  const file = e.dataTransfer.files[0];
  if (file && !document.querySelector('dialog[open]')) openFile(file);
};

// Convert visual points to PDF user space, including crop origin, page rotation and UserUnit.
async function viewport(sheet,turn=sheet.turn) {
  if (sheet.n === null) {
    const w = 595.28, h = 841.89;
    return {width:turn%180?h:w,height:turn%180?w:h,rotation:turn,unit:1,
      convertToPdfPoint:(x,y) => [[x,h-y],[y,x],[w-x,y],[w-y,h-x]][turn/90]};
  }
  const page = await doc.getPage(sheet.n+1);
  const v = page.getViewport({scale:1,rotation:(page.rotate+turn)%360});
  v.page = page;
  v.unit = page.userUnit;
  return v;
}
async function raster(v,scale) {
  const canvas = document.createElement('canvas');
  const factor = Math.min(scale,4608/Math.max(v.width,v.height));
  canvas.width = Math.max(1,Math.round(v.width*factor));
  canvas.height = Math.max(1,Math.round(v.height*factor));
  if (v.page) {
    const viewport = v.page.getViewport({scale:factor,rotation:v.rotation});
    await v.page.render({canvas,canvasContext:canvas.getContext('2d'),viewport}).promise;
  }
  return canvas;
}
async function render() {
  const id = ++generation;
  view = null;
  $('paper').style.visibility = 'hidden';
  try {
    const v = await viewport(current());
    if (generation !== id) return;
    if (fitting) zoom = Math.max(.01,Math.min((stage.clientWidth-58)/v.width,(stage.clientHeight-58)/v.height,3));
    const canvas = await raster(v,zoom*Math.max(1.5,devicePixelRatio));
    if (generation !== id) return;
    view = v;
    $('paper').style.width = v.width*zoom + 'px';
    $('paper').style.height = v.height*zoom + 'px';
    $('base').width = overlay.width = canvas.width;
    $('base').height = overlay.height = canvas.height;
    $('base').getContext('2d').drawImage(canvas,0,0);
    $('paper').style.visibility = 'visible';
    paint();
    status();
  } catch (err) {
    if (generation === id) notice('Unable to preview this page.');
    console.warn(err);
  }
}
const observer = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) {
    if (!target.isConnected) continue;
    if (isIntersecting) thumb(Number(target.dataset.index));
    else target.querySelector('canvas').width = 1;
  }
},{root:$('pages'),rootMargin:'140px'});
function rebuildPages() {
  observer.disconnect();
  const list = document.createDocumentFragment();
  pages.forEach((_,i) => {
    const b = document.createElement('button');
    b.dataset.index = i;
    b.title = 'Page ' + (i+1);
    const canvas = document.createElement('canvas');
    canvas.style.height = '140px';
    b.append(canvas,String(i+1));
    b.onclick = () => go(i);
    list.append(b);
    observer.observe(b);
  });
  $('pages').replaceChildren(list);
}
async function thumb(i) {
  const sheet = pages[i], button = $('pages').children[i];
  if (!sheet || !button) return;
  try {
    const v = await viewport(sheet);
    const scale = Math.min(106/v.width,144/v.height);
    const image = await raster(v,scale*1.7);
    if (!button.isConnected || sheet !== pages[i]) return;
    drawLayer(image,sheet,v,false);
    image.style.width = v.width*scale + 'px';
    image.style.height = v.height*scale + 'px';
    button.firstChild.replaceWith(image);
  } catch (e) { console.warn(e); }
}

// Rasterize just the new text if the built-in Helvetica font cannot encode its script.
async function textImage(pdf,m) {
  const canvas = document.createElement('canvas');
  const factor = Math.min(4,6000/Math.max(m.w+4,m.h+4));
  canvas.width = Math.max(1,Math.ceil((m.w+4)*factor));
  canvas.height = Math.max(1,Math.ceil((m.h+4)*factor));
  const ctx = canvas.getContext('2d');
  ctx.scale(factor,factor);
  drawMark(ctx,{...m,x:0,y:0});
  return pdf.embedPng(canvas.toDataURL());
}
async function drawPDF(pdf,page,sheet,font) {
  const views = new Map();
  for (const m of sheet.marks) {
    if (!views.has(m.turn)) views.set(m.turn,await viewport(sheet,m.turn));
    const v = views.get(m.turn);
    const pos = (x,y) => {
      const [a,b] = v.convertToPdfPoint(x,y);
      return point(a,b);
    };
    const u = v.unit;
    const rotate = writer.degrees(v.rotation);
    const color = writer.rgb(...(m.color || '#000000').slice(1).match(/../g).map(hex => parseInt(hex,16)/255));
    const box = {...pos(m.x,m.y+m.h),width:m.w/u,height:m.h/u,rotate};
    switch (m.kind) {
      case 'highlight': page.drawRectangle({...box,color,opacity:.38}); break;
      case 'box': page.drawRectangle({...box,borderColor:color,borderWidth:m.size/u}); break;
      case 'pen': {
        const path = m.path.map(p => pos(m.x+p.x,m.y+p.y));
        page.pushOperators(writer.pushGraphicsState(),writer.setStrokingColor(color),
          writer.setLineWidth(m.size/u),writer.setLineCap(1),writer.setLineJoin(1),writer.moveTo(path[0].x,path[0].y));
        for (const p of path.slice(1)) page.pushOperators(writer.lineTo(p.x,p.y));
        page.pushOperators(writer.stroke(),writer.popGraphicsState());
        break;
      }
      case 'image': {
        const image = m.bytes[0] === 137 ? await pdf.embedPng(m.bytes) : await pdf.embedJpg(m.bytes);
        page.drawImage(image,box);
        break;
      }
      case 'text': {
        const lines = m.text.split('\n');
        try { lines.forEach(line => font.encodeText(line)); }
        catch {
          page.drawImage(await textImage(pdf,m),{...pos(m.x,m.y+m.h+4),width:(m.w+4)/u,height:(m.h+4)/u,rotate});
          break;
        }
        lines.forEach((line,i) => {
          if (line) page.drawText(line,{...pos(m.x,m.y+m.size*(.92+i*1.25)),size:m.size/u,font,color,rotate});
        });
        break;
      }
    }
  }
}
async function exportPDF() {
  const pdf = source ? await writer.PDFDocument.load(source,{updateMetadata:false}) : await writer.PDFDocument.create();
  const font = await pdf.embedFont(writer.StandardFonts.Helvetica);
  const order = pdf.getPages().slice();
  const originals = order.slice();
  for (const [i,sheet] of pages.entries()) {
    let page;
    if (sheet.n === null) {
      page = pdf.insertPage(i,[595.28,841.89]);
      order.splice(i,0,page);
    } else {
      page = originals[sheet.n];
      const from = order.indexOf(page,i);
      if (from !== i) {
        pdf.removePage(from);
        pdf.insertPage(i,page);
        order.splice(from,1);
        order.splice(i,0,page);
      }
    }
    await drawPDF(pdf,page,sheet,font);
    if (sheet.turn) page.setRotation(writer.degrees((page.getRotation().angle+sheet.turn)%360));
  }
  while (pdf.getPageCount() > pages.length) pdf.removePage(pdf.getPageCount()-1);
  return pdf.save({updateFieldAppearances:false});
}
$('save').onclick = async () => {
  if (busy || !pages.length) return;
  busy = true;
  document.body.inert = true;
  try {
    const bytes = await exportPDF();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    a.download = filename.replace(/\.pdf$/i,'') + '-edited.pdf';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),60000);
    saved = pages;
    status();
    notice('Copy prepared. Check your browser downloads.');
  } catch (err) {
    console.error(err);
    notice('Could not save a copy. ' + err.message);
  } finally { busy = false; document.body.inert = false; }
};
