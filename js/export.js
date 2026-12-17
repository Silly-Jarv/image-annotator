// Saving and copying the annotated image (with the notes panel on the right).
'use strict';

function wrapText(ctx, text, maxWidth){
  const lines = [];
  for (const paragraph of text.split('\n')) lines.push(...wrapParagraph(ctx, paragraph, maxWidth));
  return lines;
}

function wrapParagraph(ctx, paragraph, maxWidth){
  const fits = text => ctx.measureText(text).width <= maxWidth;
  const lines = [];
  let line = '';
  for (const word of paragraph.split(/(\s+)/)){          // words and the spaces between them
    if (!word) continue;
    const lineIsEmpty = !line.trim();
    if (lineIsEmpty && !fits(word)){                     // a word longer than a whole line: break it by character
      for (const character of word){
        if (!fits(line + character) && line){
          lines.push(line);
          line = '';
        }
        line += character;
      }
    } else if (lineIsEmpty || fits(line + word)){
      line += word;
    } else {
      lines.push(line.trimEnd());
      line = word.trimStart();
    }
  }
  lines.push(line.trimEnd());
  return lines;
}

// What is saved: the whole image, or only a part of it ("Save (selection)", see crop.js).
//   region: the part of the image {x, y, w, h}; shapes: the shapes drawn on it;
//   complete: true when everything is saved, so there are no unsaved changes afterwards
function wholeImageExport(){
  const region = {x:0, y:0, w:doc.image.naturalWidth, h:doc.image.naturalHeight};
  return {region, shapes:doc.shapes, fileName:exportName(), complete:true};
}

// the notes of the numbers that have a shape in the saved part; numbers stay as on screen
function notesFor(shapes){
  const savedGroups = new Set(shapes.filter(isNumbered).map(groupOf));
  return numberedShapes()
    .map((shape, index) => ({shape, number:index + 1, text:shape.note.trim()}))
    .filter(note => note.text && savedGroups.has(groupOf(note.shape)));
}

// A saved part is enlarged by a whole number (2×, 3×, …) as far as it still fits the original image size,
// so its pixels stay sharp squares. The whole image: 1×.
const exportZoom = region =>
  Math.max(1, Math.floor(Math.min(doc.image.naturalWidth / region.w, doc.image.naturalHeight / region.h)));

// Lines and numbers are drawn at the size they have on an image as large as the saved one,
// not enlarged with the pixels (the drawing is scaled by the zoom, so the unit is divided by it).
function exportTarget(ctx, saved){
  const zoom = exportZoom(saved.region);
  const unitOfSavedImage = unitForSize(saved.region.w * zoom, saved.region.h * zoom);
  return {ctx, unit:unitOfSavedImage / zoom, width:doc.image.naturalWidth, height:doc.image.naturalHeight,
    mirrorText:false, area:saved.region, obstacles:saved.shapes};
}

// The saved image: the picture (or a part of it) with its shapes, plus a panel with the notes on the right.
// background: colour behind transparent parts of the image, or null to keep them transparent.
function renderExport(background, saved){
  const {region, shapes} = saved;
  const zoom = exportZoom(region);
  const width = region.w * zoom;
  const height = region.h * zoom;
  const notes = notesFor(shapes);
  const canvas = create('canvas');
  const ctx = canvas.getContext('2d');
  const panel = notes.length ? layoutNotesPanel(ctx, notes, width) : null;
  canvas.width = width + (panel ? panel.width : 0);
  canvas.height = Math.max(height, panel ? panel.height : 0);
  if (background || panel){                              // the notes panel always needs a background
    ctx.fillStyle = background || WHITE;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (!background && panel) ctx.clearRect(0, 0, width, height);     // keep the image's transparency
  ctx.imageSmoothingEnabled = false;                     // enlarged pixels stay sharp
  ctx.drawImage(doc.image, region.x, region.y, region.w, region.h, 0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();                                            // only the part of the shapes inside the saved part
  ctx.scale(zoom, zoom);
  ctx.translate(-region.x, -region.y);
  drawShapes(exportTarget(ctx, saved), shapes);
  ctx.restore();
  if (panel) drawNotesPanel(ctx, panel);
  return canvas;
}

// sizes and line breaks of the notes panel, which starts right of the image
function layoutNotesPanel(ctx, notes, imageWidth){
  const width = Math.round(Math.max(NOTES_PANEL.minWidth, imageWidth * NOTES_PANEL.shareOfImage));
  const fontSize = Math.round(Math.max(NOTES_PANEL.minFontSize, width / NOTES_PANEL.widthPerFontSize));
  const lineHeight = Math.round(fontSize * NOTES_PANEL.lineHeight);
  const padding = Math.round(fontSize * NOTES_PANEL.padding);
  const badge = Math.round(fontSize * NOTES_PANEL.badge);
  ctx.font = `${fontSize}px ${FONT}`;
  const textWidth = width - padding * 2 - badge - fontSize * NOTES_PANEL.textGap;
  let y = padding;
  const items = notes.map(note => {
    const lines = wrapText(ctx, note.text, textWidth);
    const item = {...note, lines, y};
    y += Math.max(badge, lines.length * lineHeight) + fontSize;
    return item;
  });
  return {x:imageWidth, width, height:y + padding, fontSize, lineHeight, padding, badge, items};
}

function drawNotesPanel(ctx, panel){
  ctx.fillStyle = NOTES_PANEL.background;
  ctx.fillRect(panel.x, 0, panel.width, ctx.canvas.height);
  ctx.fillStyle = NOTES_PANEL.divider;
  ctx.fillRect(panel.x, 0, Math.max(1, Math.round(unit())), ctx.canvas.height);
  for (const item of panel.items){
    drawNoteBadge(ctx, panel, item);
    drawNoteText(ctx, panel, item);
  }
}

function drawNoteBadge(ctx, panel, item){
  const {fontSize, badge} = panel;
  const centre = {x:panel.x + panel.padding + badge / 2, y:item.y + badge / 2};
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, badge / 2, 0, Math.PI * 2);
  ctx.fillStyle = item.shape.color;
  ctx.fill();
  ctx.lineWidth = Math.max(1, fontSize * NOTES_PANEL.badgeOutline);
  ctx.strokeStyle = NOTES_PANEL.badgeBorder;
  ctx.stroke();
  ctx.fillStyle = item.shape.color === WHITE ? BLACK : WHITE;
  ctx.font = `700 ${Math.round(fontSize * NOTES_PANEL.badgeFont)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(item.number), centre.x, centre.y + 1);
}

function drawNoteText(ctx, panel, item){
  const {fontSize, lineHeight, badge} = panel;
  const x = panel.x + panel.padding + badge + fontSize * NOTES_PANEL.textGap;
  const y = item.y + (badge - lineHeight) / 2 + (lineHeight - fontSize) / 2;    // first line centred on the badge
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `${fontSize}px ${FONT}`;
  ctx.fillStyle = NOTES_PANEL.text;
  item.lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
}

const toBlob = (canvas, type) => new Promise((resolve, reject) =>
  canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Export failed')), type, JPEG_QUALITY));
const exportName = (suffix = '') => (doc.fileName.replace(/\.[^.]+$/, '') || 'image') + '_annotated' + suffix + '.png';

// ---------- saving ----------
const SAVE_TYPES = [
  {description:'PNG image', accept:{'image/png':['.png']}},
  {description:'JPEG image', accept:{'image/jpeg':['.jpg', '.jpeg']}},
];

// exportOf: makes the description of what is saved (wholeImageExport or selectionExport)

// Save: straight into the browser's download folder, no dialog
async function saveToDownloads(exportOf = wholeImageExport){
  if (!canExport()) return;
  await downloadExport(exportOf());
}

// Save as: a dialog where the user picks folder and name (it starts in the last folder used)
async function saveAs(exportOf = wholeImageExport){
  if (!canExport()) return;
  if (window.showSaveFilePicker) await saveWithDialog({id:'image-save'}, exportOf());
  else await downloadExport(exportOf());       // browsers without a save dialog (e.g. Firefox)
}

function canExport(){
  if (!doc.image){
    toast('No image loaded.');
    return false;
  }
  commitNoteBeingEdited();
  return true;
}

async function saveWithDialog(location, saved){
  try {
    const handle = await window.showSaveFilePicker({suggestedName:saved.fileName, types:SAVE_TYPES, ...location});
    const isJpeg = /\.jpe?g$/i.test(handle.name);
    const blob = await toBlob(renderExport(isJpeg ? WHITE : null, saved), isJpeg ? 'image/jpeg' : 'image/png');
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    if (saved.complete) markSaved();
    toast('Saved: ' + handle.name);
  } catch (error) {
    if (error.name !== 'AbortError') toast('Saving failed: ' + error.message, 4000);
  }
}

// a regular download into the browser's download folder
async function downloadExport(saved){
  const name = saved.fileName;
  const blob = await toBlob(renderExport(null, saved), 'image/png');
  const link = create('a', {href:URL.createObjectURL(blob), download:name});
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  if (saved.complete) markSaved();
  toast('Saved to the download folder: ' + name, 4000);
}

async function copyToClipboard(exportOf = wholeImageExport){
  if (!canExport()) return;
  try {
    await navigator.clipboard.write([new ClipboardItem({'image/png':toBlob(renderExport(null, exportOf()), 'image/png')})]);
    toast('Image copied to clipboard.');
  } catch (error) {
    toast('Copy failed: ' + error.message, 4000);
  }
}

$('#saveToDownloads').onclick = () => saveToDownloads();
$('#saveAs').onclick = () => saveAs();
$('#copyImage').onclick = () => copyToClipboard();
