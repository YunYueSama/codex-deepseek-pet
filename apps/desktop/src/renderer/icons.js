'use strict';
function icon(name) {
 const paths={
  company:'M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  chat:'M21 11a9 8 0 0 1-9 8q-2 0-4-.8L3 20l1.5-5A9 8 0 1 1 21 11ZM8 10h8m-8 4h5',
  feed:'M20 12a9 9 0 1 1-8-9q-1 4 3 5-.2 4 5 4ZM9 8v1m4 5v1m-6-1v1m11-12v1m3 3v1',
  play:'M8 6h8q4 0 5 6l1 5q0 4-4 2l-3-3H9l-3 3q-4 2-4-2l1-5q1-6 5-6Zm-2 5h4M8 9v4m7-1v.5m3-3v.5',
  focus:'M9 2h6m-3 0v3m6 3 2-2m0 8a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8 0 3-4',
  quiet:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11ZM16 3v5m-2.5-2.5h5',
  wander:'M5 12c-3-6 1-11 4-8q3 3 1 8ZM6 15h4v2a2 2 0 0 1-4 0Zm9 1c-3-6 1-11 4-8q3 3 1 8Zm1 3h4v1a2 2 0 0 1-4 0Z',
  pin:'m14 3 7 7-2 1-2 4v3L6 7h3l4-2Zm-3 10-8 8',
  through:'M4 4l6 16 3-7 7-3Zm11 11 6 6M13 2v3m6-1-2 2m5 0-1 1',
  settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  home:'M3 5h18v13H3ZM8 21h8m-4-3v3M9 10l3 3 3-3',
  hide:'M3 3l18 18M9 5q8-2 13 7l-3 4M5 7l-3 5q6 10 15 6M9 10q-2 5 5 5',
  quit:'M12 2v10M7 5a9 9 0 1 0 10 0',
  star:'M12 2l3 6.5 7 .9-5.2 4.9 1.4 7L12 18l-6.2 3.3 1.4-7L2 9.4l7-.9Z',
  next:'m9 5 7 7-7 7',
  send:'M5 12h14m-6-6 6 6-6 6',
  capture:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5m5-7h8v8H8Z'
 };
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',paths[name]);svg.append(path);
 return svg;
}
document.querySelectorAll('[data-icon]').forEach(el=>el.prepend(icon(el.dataset.icon)));
