const icons = {
  folder:'M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8z',
  undo:'M9 5l-6 6 6 6M3 11h11q7 0 7 8',
  redo:'M15 5l6 6-6 6M21 11H10q-7 0-7 8',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8Q12 12 12 14m0 3v.1',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  pointer:'M4 3l16 9-7 1-3 7z',type:'M5 7V4h14v3M12 4v16m-4 0h8',
  marker:'M6 12 16 2l6 6-10 10zM7 13l-4 4 4 3 4-4M2 22h17',
  pen:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  box:'M3 5h18v14H3z',image:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8h.1',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',up:'M12 20V4m-7 7 7-7 7 7',down:'M12 4v16m-7-7 7 7 7-7',
  rotate:'M20 10a8 8 0 1 0 0 5M20 4v6h-6',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3'
};
for (const el of document.querySelectorAll('[data-i]')) {
  el.insertAdjacentHTML('afterbegin', '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    icons[el.dataset.i] + '"/></svg>');
  if (el.title) el.setAttribute('aria-label',el.title);
}
