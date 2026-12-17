// Small helpers used everywhere: DOM shortcuts, math, units, cursor, toast messages.
'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => document.querySelectorAll(selector);
const create = (tag, properties = {}) => Object.assign(document.createElement(tag), properties);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

// Line widths and number sizes grow with the image: 1 unit per 1000 px of its longer side
// line widths and numbers grow with the image: 1 unit per 1000 pixels of its longer side (at least 1)
const unitForSize = (width, height) => Math.max(1, Math.max(width, height) / 1000);
const unitFor = image => image ? unitForSize(image.naturalWidth, image.naturalHeight) : 1;
const unit = () => unitFor(doc.image);
// size of one screen pixel in image coordinates
const pixelSize = () => 1 / (view.zoom || 1);
const isFlipped = () => view.analysisTool === 'flip';

// colours from the stylesheet, so a colour like the accent is set in one place only
const cssVariable = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// the same colour, see-through (alpha 0 … 1)
function withAlpha(color, alpha){
  const ctx = create('canvas').getContext('2d');
  ctx.fillStyle = color;                       // the browser turns any CSS colour into #rrggbb or rgba(…)
  const normalized = ctx.fillStyle;
  const [red, green, blue] = normalized.startsWith('#')
    ? [1, 3, 5].map(start => parseInt(normalized.slice(start, start + 2), 16))
    : normalized.match(/[\d.]+/g).map(Number);
  return `rgba(${red},${green},${blue},${alpha})`;
}

const isEditingNote = () => document.activeElement?.tagName === 'TEXTAREA';
// leaving the text field stores the note in the history
function commitNoteBeingEdited(){
  if (isEditingNote()) document.activeElement.blur();
}

function setCursor(cursor){
  stage.style.cursor = cursor;
  imageCanvas.style.cursor = cursor;
}

let toastTimer;
function toast(message, durationMs = TOAST_DURATION){
  const box = $('#toast');
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), durationMs);
}
