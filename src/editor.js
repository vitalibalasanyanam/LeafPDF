const $ = id => document.getElementById(id);
const overlay = $('overlay'), stage = $('stage');
const tools = [...document.querySelectorAll('[data-tool]')];
const palette = {'Ink':'#203835','Teal':'#008c7c','Blue':'#2463dc','Red':'#e04643','Yellow':'#ffc526'};
const hints = {
  select:'Drag to move · Double-click added text to edit · Del to remove',
  text:'Click where the text should start', pen:'Drag to draw',
  box:'Drag to outline a rectangle', highlight:'Drag over the area to highlight',
  image:'Drag to place the image or click to use its original proportions'
};
const prefs = {
  text:{color:palette.Ink,size:16}, pen:{color:palette.Teal,size:3},
  highlight:{color:palette.Yellow}, box:{color:palette.Red,size:2}
};
const blankPage = () => ({n:null,turn:0,marks:[]});
let doc, source, filename, pages = [], index = 0, saved, zoom = 1, fitting = true;
let tool = 'select', selected = -1, drag, picture, busy = false, noticeTimer;
const history = [], future = [];
const current = () => pages[index];
const picked = () => current()?.marks[selected];
const dirty = () => pages.length && pages !== saved;
const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
const point = (x,y) => ({x,y});
function notice(message) {
  $('notice').textContent = message;
  $('notice').hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $('notice').hidden = true, 4200);
}
function status() {
  $('filename').textContent = (dirty() ? '• ' : '') + filename;
  $('count').textContent = pages.length;
  $('pageNumber').textContent = (index+1) + ' / ' + pages.length;
  $('undo').disabled = !history.length;
  $('redo').disabled = !future.length;
  $('erase').disabled = !picked();
  $('previous').disabled = $('earlier').disabled = index === 0;
  $('next').disabled = $('later').disabled = index === pages.length-1;
  $('remove').disabled = pages.length < 2;
  $('hint').textContent = hints[tool];
  $('zoom').textContent = Math.round(zoom*100) + '%';
  $('fit').classList.toggle('active',fitting);
}
function controls() {
  const kind = picked()?.kind || tool;
  const style = picked() || prefs[kind];
  for (const b of tools) {
    b.classList.toggle('active',tool === b.dataset.tool);
    b.setAttribute('aria-pressed',b.classList.contains('active'));
  }
  for (const b of $('colors').children) {
    b.disabled = !prefs[kind];
    b.classList.toggle('active',style?.color === b.value);
  }
  const sizes = kind === 'text' ? [8,10,12,14,16,18,20,24,28,32,36,48,60,72] : [1,2,3,4,5,6,8,10,12,16];
  $('size').replaceChildren(...sizes.map(v => new Option(v,v)));
  $('size').disabled = !style?.size;
  $('size').value = style?.size || '';
  overlay.style.cursor = tool === 'select' ? 'default' : tool === 'text' ? 'text' : 'crosshair';
  status();
}
function chooseTool(next) {
  cancelDrag();
  selected = -1;
  tool = next;
  controls();
  paint();
}
function styleMark(change) {
  if (picked()) {
    const mark = {...picked(),...change};
    if (mark.kind === 'text') measure(mark);
    replaceMark(mark);
  } else if (prefs[tool]) Object.assign(prefs[tool],change);
  controls();
}
for (const [name,value] of Object.entries(palette)) {
  const b = document.createElement('button');
  b.title = name;
  b.setAttribute('aria-label',name);
  b.value = value;
  b.style.setProperty('--color',value);
  b.onclick = () => styleMark({color:value});
  $('colors').append(b);
}
$('size').onchange = () => styleMark({size:Number($('size').value)});
for (const b of tools) b.onclick = () => {
  if (b.dataset.tool === 'image') $('picture').click();
  else chooseTool(b.dataset.tool);
};
$('picture').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!(bytes[0] === 137 && bytes[1] === 80 || bytes[0] === 255 && bytes[1] === 216)) throw Error();
    const bitmap = await createImageBitmap(file);
    picture = {bytes,bitmap};
    chooseTool('image');
  } catch { notice('Choose a readable JPEG or PNG image.'); }
};

// Only changed pages and marks are copied. Image bytes and pen paths are shared across undo states.
function commit(next,at=index,full=true) {
  history.push({pages,index});
  if (history.length > 100) history.shift();
  future.length = 0;
  pages = next;
  if (full) { rebuildPages(); go(at); }
  else { controls(); paint(); thumb(index); }
}
function travel(from,to) {
  if (!from.length) return;
  cancelDrag();
  to.push({pages,index});
  const state = from.pop();
  pages = state.pages;
  rebuildPages();
  go(state.index);
}
function replaceMark(mark,at=selected) {
  const marks = current().marks.slice();
  if (mark) { selected = at < 0 ? marks.length : at; marks[selected] = mark; }
  else { marks.splice(at,1); selected = -1; }
  const next = pages.slice();
  next[index] = {...current(),marks};
  commit(next,index,false);
}
function addMark(mark) {
  selected = -1;
  if (mark.kind === 'image' || mark.kind === 'text') tool = 'select';
  replaceMark(mark);
  if (tool !== 'select') { selected = -1; controls(); paint(); }
}
function movePage(delta) {
  const next = pages.slice();
  next.splice(index+delta,0,...next.splice(index,1));
  commit(next,index+delta);
}
$('undo').onclick = () => travel(history,future);
$('redo').onclick = () => travel(future,history);
$('previous').onclick = () => go(index-1);
$('next').onclick = () => go(index+1);
$('earlier').onclick = () => movePage(-1);
$('later').onclick = () => movePage(1);
$('add').onclick = () => {
  const next = pages.slice();
  next.splice(index+1,0,blankPage());
  commit(next,index+1);
};
$('remove').onclick = () => commit(pages.filter((_,i) => i !== index),Math.min(index,pages.length-2));
$('erase').onclick = () => { if (picked()) replaceMark(null); };
$('rotate').onclick = () => {
  const next = pages.slice();
  next[index] = {...current(),turn:(current().turn+90)%360};
  commit(next);
};
function go(at) {
  if (at < 0 || at >= pages.length) return;
  cancelDrag();
  selected = -1;
  index = at;
  const list = $('pages');
  list.querySelector('.active')?.classList.remove('active');
  list.children[index].classList.add('active');
  list.children[index].scrollIntoView({block:'nearest'});
  controls();
  stage.scrollTop = stage.scrollLeft = 0;
  render();
}
function magnify(value) {
  fitting = !value;
  zoom = clamp(value,.1,4);
  render();
}
$('plus').onclick = () => magnify(zoom*1.2);
$('minus').onclick = () => magnify(zoom/1.2);
$('zoom').onclick = () => magnify(1);
$('fit').onclick = () => magnify(0);
let resizeTimer;
window.onresize = () => {
  clearTimeout(resizeTimer);
  if (pages.length && fitting) resizeTimer = setTimeout(render,120);
};

// Apply the difference between a mark's original orientation and today's view.
function transform(m,sheet,view) {
  const turn = (sheet.turn-m.turn+360)%360;
  return new DOMMatrix().translate(turn===90 || turn===180 ? view.width : 0,
    turn>=180 ? view.height : 0).rotate(turn);
}
function drawMark(ctx,m) {
  ctx.fillStyle = ctx.strokeStyle = m.color || '#000';
  ctx.lineWidth = m.size || 1;
  ctx.lineJoin = ctx.lineCap = 'round';
  switch (m.kind) {
    case 'text':
      ctx.font = m.size + 'px Arial';
      m.text.split('\n').forEach((line,i) => ctx.fillText(line,m.x,m.y+m.size*(.92+i*1.25)));
      break;
    case 'highlight':
      ctx.globalAlpha = .38;
      ctx.fillRect(m.x,m.y,m.w,m.h);
      ctx.globalAlpha = 1;
      break;
    case 'box': ctx.strokeRect(m.x,m.y,m.w,m.h); break;
    case 'image': ctx.drawImage(m.bitmap,m.x,m.y,m.w,m.h); break;
    case 'pen':
      ctx.beginPath();
      for (const p of m.path) ctx.lineTo(m.x+p.x,m.y+p.y);
      ctx.stroke();
  }
}
function drawLayer(canvas,sheet,view,live) {
  const ctx = canvas.getContext('2d');
  const scale = canvas.width/view.width;
  ctx.save();
  ctx.scale(scale,canvas.height/view.height);
  const marks = sheet.marks.slice();
  if (live && drag) {
    if (drag.edit) marks[selected] = drag.mark;
    else marks.push(drag.mark);
  }
  marks.forEach((m,i) => {
    ctx.save();
    const t = transform(m,sheet,view);
    ctx.transform(t.a,t.b,t.c,t.d,t.e,t.f);
    drawMark(ctx,m);
    if (live && i === selected) {
      ctx.strokeStyle = '#087f71';
      ctx.lineWidth = 1.4/zoom;
      ctx.setLineDash([4/zoom,3/zoom]);
      ctx.strokeRect(m.x-2,m.y-2,m.w+4,m.h+4);
      if (m.kind === 'image') {
        ctx.fillStyle = '#087f71';
        ctx.fillRect(m.x+m.w-5/zoom,m.y+m.h-5/zoom,10/zoom,10/zoom);
      }
    }
    ctx.restore();
  });
  ctx.restore();
}
function paint() {
  if (!view) return;
  overlay.getContext('2d').clearRect(0,0,overlay.width,overlay.height);
  drawLayer(overlay,current(),view,true);
}
function measure(m) {
  const ctx = overlay.getContext('2d');
  ctx.font = m.size + 'px Arial';
  const lines = m.text.split('\n');
  m.w = Math.max(...lines.map(line => ctx.measureText(line).width),1);
  m.h = m.size*1.25*lines.length;
}
function editText(m,existing) {
  $('typeTitle').textContent = $('apply').textContent = existing ? 'Update text' : 'Add text';
  $('words').value = m.text || '';
  const dialog = $('typeDialog');
  dialog.returnValue = 'cancel';
  dialog.onclose = () => {
    const text = $('words').value.replaceAll('\t','    ');
    if (dialog.returnValue !== 'apply' || !text.trim()) return;
    const result = {...m,text};
    measure(result);
    if (existing) replaceMark(result); else addMark(result);
  };
  dialog.showModal();
  $('words').focus();
}
function local(m,p) {
  return transform(m,current(),view).inverse().transformPoint(p);
}
function hit(p) {
  return current().marks.findLastIndex(m => {
    const pos = local(m,p);
    const pad = 6/zoom;
    return pos.x >= m.x-pad && pos.x <= m.x+m.w+pad && pos.y >= m.y-pad && pos.y <= m.y+m.h+pad;
  });
}
function pointer(e) {
  const r = overlay.getBoundingClientRect();
  return point(clamp((e.clientX-r.left)/r.width,0,1)*view.width,clamp((e.clientY-r.top)/r.height,0,1)*view.height);
}
function cancelDrag() {
  if (drag) {
    const id = drag.id;
    drag = null;
    if (overlay.hasPointerCapture(id)) overlay.releasePointerCapture(id);
    paint();
  }
}
overlay.onpointerdown = e => {
  if (!view || e.button || drag || busy) return;
  const start = pointer(e);
  let mark = {kind:tool,...start,...prefs[tool],turn:current().turn,w:0,h:0};
  if (tool === 'text') return editText(mark,false);
  if (tool === 'select') {
    selected = hit(start);
    controls();
    paint();
    if (!picked()) return;
    mark = {...picked()};
    const p = local(mark,start);
    const resize = mark.kind === 'image' && Math.hypot(p.x-mark.x-mark.w,p.y-mark.y-mark.h)<12/zoom;
    drag = {edit:true,start:p,mark,resize,id:e.pointerId};
  } else {
    if (tool === 'pen') mark.path = [point(0,0)];
    if (tool === 'image') Object.assign(mark,picture);
    drag = {start,mark,id:e.pointerId};
  }
  overlay.setPointerCapture(e.pointerId);
};
overlay.onpointermove = e => {
  if (!view) return;
  const p = pointer(e);
  if (!drag) {
    if (tool === 'select') overlay.style.cursor = hit(p) >= 0 ? 'move' : 'default';
    return;
  }
  if (drag.id !== e.pointerId) return;
  const {mark:m,start} = drag;
  if (drag.edit) {
    const pos = local(m,p);
    if (drag.resize) {
      m.w = Math.max(8,pos.x-m.x);
      m.h = m.w*picked().h/picked().w;
    } else {
      m.x = picked().x+pos.x-start.x;
      m.y = picked().y+pos.y-start.y;
    }
  } else if (tool === 'pen') {
    const last = m.path.at(-1);
    if (Math.hypot(last.x+m.x-p.x,last.y+m.y-p.y) > .5/zoom)
      m.path.push(point(p.x-m.x,p.y-m.y));
  } else {
    m.w = Math.abs(start.x-p.x);
    m.h = tool === 'image' ? m.w*m.bitmap.height/m.bitmap.width : Math.abs(start.y-p.y);
    m.x = Math.min(start.x,p.x);
    m.y = p.y < start.y ? start.y-m.h : start.y;
  }
  paint();
};
overlay.onpointerup = e => {
  if (!drag || drag.id !== e.pointerId) return;
  overlay.onpointermove(e);
  const {mark:m,edit} = drag;
  drag = null;
  if (edit) {
    const old = picked();
    if (old.x !== m.x || old.y !== m.y || old.w !== m.w) replaceMark(m);
    return;
  }
  if (m.kind === 'pen') {
    if (m.path.length < 2) m.path.push(point(.1,.1));
    let left = 0, top = 0, right = 0, bottom = 0;
    for (const p of m.path) {
      left = Math.min(left,p.x); top = Math.min(top,p.y);
      right = Math.max(right,p.x); bottom = Math.max(bottom,p.y);
    }
    m.x += left; m.y += top; m.w = right-left; m.h = bottom-top;
    for (const p of m.path) { p.x -= left; p.y -= top; }
  } else if (m.kind === 'image' && m.w < 3) {
    m.w = Math.min(160,view.width/2,view.height/2*m.bitmap.width/m.bitmap.height);
    m.h = m.w*m.bitmap.height/m.bitmap.width;
    m.x = Math.min(m.x,view.width-m.w); m.y = Math.min(m.y,view.height-m.h);
  } else if (m.w<1 || m.h<1) return paint();
  addMark(m);
};
overlay.onlostpointercapture = cancelDrag;
overlay.ondblclick = () => { if (picked()?.kind === 'text') editText(picked(),true); };
$('about').onclick = $('help').onclick = () => $('info').showModal();
window.onbeforeunload = e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } };
window.addEventListener('keydown',e => {
  const key = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
  if (document.querySelector('dialog[open]')) {
    if (ctrl && key === 'enter' && $('typeDialog').open) $('apply').click();
    return;
  }
  if (busy || e.altKey) return;
  const shortcut = ctrl ? {o:'open',s:'save',z:e.shiftKey?'redo':'undo',y:'redo'}[key] :
    {delete:'erase',pagedown:'next',pageup:'previous'}[key];
  if (shortcut && (pages.length || shortcut === 'open')) {
    e.preventDefault();
    cancelDrag();
    $(shortcut).click();
  } else if (pages.length && !ctrl) {
    if (key === 'escape') chooseTool('select');
    const name = {v:'select',t:'text',h:'highlight',p:'pen',r:'box',i:'image'}[key];
    if (name) tools.find(b => b.dataset.tool === name).click();
  }
});
