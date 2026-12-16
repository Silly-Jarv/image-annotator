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

// The saved image: the picture with its shapes, plus a panel with the notes on the right.
// background: colour behind transparent parts of the image, or null to keep them transparent.
function renderExport(background){
  const width = doc.image.naturalWidth;
  const height = doc.image.naturalHeight;
  const notes = numberedShapes()
    .map((shape, index) => ({shape, number:index + 1, text:shape.note.trim()}))
    .filter(note => note.text);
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
  ctx.drawImage(doc.image, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();                                            // only the part of the shapes inside the image
  drawAllShapes({ctx, unit:unit(), width, height, mirrorText:false});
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
const exportName = () => (doc.fileName.replace(/\.[^.]+$/, '') || 'image') + '_annotated.png';

// ---------- saving ----------
const SAVE_TYPES = [
  {description:'PNG image', accept:{'image/png':['.png']}},
  {description:'JPEG image', accept:{'image/jpeg':['.jpg', '.jpeg']}},
];

function saveToOriginalFolder(){
  if (doc.fileHandle) return save({startIn:doc.fileHandle});
  if (doc.image && window.showSaveFilePicker) toast('Original folder unknown (pasted image) – please choose a location.');
  return save({id:'image-save'});
}

function saveAs(){
  return save({id:'image-save'});
}

// location: where the save dialog starts ({startIn} or a remembered {id})
async function save(location){
  if (!doc.image){
    toast('No image loaded.');
    return;
  }
  commitNoteBeingEdited();
  if (window.showSaveFilePicker) await saveWithDialog(location);
  else await downloadExport();
}

async function saveWithDialog(location){
  try {
    const handle = await window.showSaveFilePicker({suggestedName:exportName(), types:SAVE_TYPES, ...location});
    const isJpeg = /\.jpe?g$/i.test(handle.name);
    const blob = await toBlob(renderExport(isJpeg ? WHITE : null), isJpeg ? 'image/jpeg' : 'image/png');
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    markSaved();
    toast('Saved: ' + handle.name);
  } catch (error) {
    if (error.name !== 'AbortError') toast('Saving failed: ' + error.message, 4000);
  }
}

// browsers without a save dialog (e.g. Firefox): a regular download
async function downloadExport(){
  const name = exportName();
  const blob = await toBlob(renderExport(null), 'image/png');
  const link = create('a', {href:URL.createObjectURL(blob), download:name});
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  markSaved();
  toast('Downloaded: ' + name + ' (browser download folder)', 4000);
}

async function copyToClipboard(){
  if (!doc.image){
    toast('No image loaded.');
    return;
  }
  commitNoteBeingEdited();
  try {
    await navigator.clipboard.write([new ClipboardItem({'image/png':toBlob(renderExport(null), 'image/png')})]);
    toast('Image copied to clipboard.');
  } catch (error) {
    toast('Copy failed: ' + error.message, 4000);
  }
}

$('#saveToOriginalFolder').onclick = saveToOriginalFolder;
$('#saveAs').onclick = saveAs;
$('#copyImage').onclick = copyToClipboard;
