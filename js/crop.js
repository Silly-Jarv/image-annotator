// "Save (selection)": the image is darkened, one area is dragged like a rectangle,
// and only that part (plus a small margin) is saved – with its shapes and notes.
// The area is not part of the annotations: it has no history step and is never saved itself.
'use strict';

const cropButton = $('#saveSelectionButton');
const cropMenu = $('#cropMenu');

const isCropping = () => crop !== null;
// the area looks and behaves like a rectangle shape, so handles, moving and resizing are shared
const cropAreaFrom = (a, b) => ({type:'rect', x1:a.x, y1:a.y, x2:b.x, y2:b.y, w:0});

function startCropping(){
  if (!doc.image) return;
  cancelPolygon();
  crop = {area:null};
  cropButton.classList.add('active');
  setSelection([]);
  setCursor('crosshair');
}

function stopCropping(){
  if (!isCropping()) return;
  crop = null;
  cropButton.classList.remove('active');
  cropMenu.style.display = 'none';
  setCursor(pen.tool === 'select' ? 'default' : 'crosshair');
  redraw();
}

const toggleCropping = () => isCropping() ? stopCropping() : startCropping();
cropButton.onclick = toggleCropping;

// ---------- dragging: a new area, or moving / resizing the existing one ----------
function startCropGesture(point){
  const area = crop.area;
  const handle = area && handleAt(area, point);
  if (handle) drag = {mode:'cropResize', handle, start:point, original:cloneShape(area), moved:false};
  else if (area && pointInEdges(point, edgesOf(boundsOf(area)))) drag = {mode:'cropMove', start:point, original:cloneShape(area), moved:false};
  else drag = {mode:'cropDraw', start:point, previous:area, moved:false};
  redraw();
}

function cropCursor(point){
  const area = crop.area;
  const handle = area && handleAt(area, point);
  if (handle) return HANDLE_CURSORS[handle.name];
  return area && pointInEdges(point, edgesOf(boundsOf(area))) ? 'move' : 'crosshair';
}

// keeps the area on the image; false when nothing of it is left
function fitCropAreaToImage(area){
  normalize(area);
  area.x1 = Math.max(0, area.x1);
  area.y1 = Math.max(0, area.y1);
  area.x2 = Math.min(imageCanvas.width, area.x2);
  area.y2 = Math.min(imageCanvas.height, area.y2);
  return area.x2 - area.x1 >= 1 && area.y2 - area.y1 >= 1;
}

// the drag modes of the area (added to the table in pointer.js)
Object.assign(DragModes, {
  cropDraw: {                                   // a new area replaces the old one
    move(drag, point){
      if (drag.moved) crop.area = cropAreaFrom(drag.start, point);
      redraw();
    },
    end(drag){
      if (!drag.moved || !fitCropAreaToImage(crop.area)) crop.area = drag.previous;   // a click keeps the old area
      redraw();
    },
  },
  cropMove: {
    move(drag, point){
      moveShape(crop.area, drag.original, {x:point.x - drag.start.x, y:point.y - drag.start.y});
      redraw();
    },
    end(drag){
      if (!fitCropAreaToImage(crop.area)) crop.area = drag.original;
      redraw();
    },
  },
  cropResize: {
    move(drag, point){
      moveHandle(crop.area, drag, point);
      redraw();
    },
    end(drag){
      if (!fitCropAreaToImage(crop.area)) crop.area = drag.original;
      redraw();
    },
  },
});

// ---------- drawing: darken everything outside the area ----------
function drawCropOverlay(){
  if (!isCropping()) return;
  shapeCtx.save();
  shapeCtx.beginPath();
  shapeCtx.rect(0, 0, imageCanvas.width, imageCanvas.height);
  const area = crop.area && boundsOf(crop.area);
  if (area) shapeCtx.rect(area.x, area.y, area.w, area.h);
  shapeCtx.fillStyle = CROP.dimColor;
  shapeCtx.fill('evenodd');                     // the area itself stays clear
  shapeCtx.restore();
  if (!crop.area) return;
  drawSelectionFrame(crop.area);
  if (drag?.mode !== 'cropDraw') drawHandles(crop.area);
}

// the save menu sits under the area while it is not being dragged
function placeCropMenu(){
  const visible = isCropping() && crop.area && !drag?.mode.startsWith('crop');
  if (!visible){
    cropMenu.style.display = 'none';
    return;
  }
  cropMenu.style.display = 'flex';
  placeUnder(cropMenu, screenBoundsOf([crop.area]));
}
cropMenu.addEventListener('pointerdown', event => event.stopPropagation());
cropMenu.addEventListener('wheel', event => event.stopPropagation());

// ---------- what is saved ----------
// the area plus a margin of 10 % of its size (at least 10, at most 50 pixels), within the image
function cropExportRegion(){
  const area = boundsOf(crop.area);
  const marginX = clamp(area.w * CROP.marginShare, CROP.marginMin, CROP.marginMax);
  const marginY = clamp(area.h * CROP.marginShare, CROP.marginMin, CROP.marginMax);
  const left = Math.max(0, Math.round(area.x - marginX));
  const top = Math.max(0, Math.round(area.y - marginY));
  const right = Math.min(imageCanvas.width, Math.round(area.x + area.w + marginX));
  const bottom = Math.min(imageCanvas.height, Math.round(area.y + area.h + marginY));
  return {x:left, y:top, w:right - left, h:bottom - top};
}

// shapes with at least 75 % of their line inside the saved part
const shapesInRegion = region => doc.shapes.filter(shape => shareInRect(shape, region) >= CROP.minShapeShare);

function selectionExport(){
  const region = cropExportRegion();
  return {region, shapes:shapesInRegion(region), fileName:exportName(CROP.fileSuffix), complete:false};
}

$('#cropSave').onclick = () => saveToDownloads(selectionExport);
$('#cropSaveAs').onclick = () => saveAs(selectionExport);
$('#cropCopy').onclick = () => copyToClipboard(selectionExport);
