// Redrawing the image and the shape layer with shapes, numbers, selection and selection rectangle.
'use strict';

function redraw(){
  resizeShapeLayer();
  shapeCtx.setTransform(1, 0, 0, 1, 0, 0);
  shapeCtx.clearRect(0, 0, shapeLayer.width, shapeLayer.height);
  if (!doc.image){
    placeSelectionPopup();
    placeCropMenu();
    return;
  }
  imageCtx.clearRect(0, 0, imageCanvas.width, imageCanvas.height);
  drawImageLayer();
  if (beforeAfterActive()) drawSplitLine();
  setShapeLayerToImageCoordinates();
  drawAllShapes(shapeLayerTarget());
  drawSelection();
  if (drag?.mode === 'marquee') drawMarquee(marqueeRect(drag));
  if (polygonDraft) drawPolygonDraft();
  drawCropOverlay();
  placeSelectionPopup();
  placeCropMenu();
}

const shapeLayerTarget = () =>
  ({ctx:shapeCtx, unit:unit(), width:imageCanvas.width, height:imageCanvas.height, mirrorText:isFlipped(), obstacles:doc.shapes});

// the shape layer always has the size of the stage, sharp on high-DPI screens
function resizeShapeLayer(){
  const dpr = window.devicePixelRatio || 1;
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (shapeLayer.width === Math.round(width * dpr) && shapeLayer.height === Math.round(height * dpr)) return;
  shapeLayer.width = Math.round(width * dpr);
  shapeLayer.height = Math.round(height * dpr);
  shapeLayer.style.width = width + 'px';
  shapeLayer.style.height = height + 'px';
}

// from now on the shape layer is drawn in image coordinates (mirrored when the view is flipped)
function setShapeLayerToImageCoordinates(){
  const dpr = window.devicePixelRatio || 1;
  const scale = dpr * (view.zoom || 1);
  if (isFlipped()) shapeCtx.setTransform(-scale, 0, 0, scale, dpr * view.panX + scale * imageCanvas.width, dpr * view.panY);
  else shapeCtx.setTransform(scale, 0, 0, scale, dpr * view.panX, dpr * view.panY);
}

// dashed frames around the selected shapes; a single selected shape also gets its handles
// (an arrow with handles needs no frame)
function drawSelection(){
  const single = singleSelected();
  for (const shape of selectedShapes()){
    const showHandles = shape === single;
    if (!(showHandles && shape.type === 'arrow')) drawSelectionFrame(shape);
    if (showHandles) drawHandles(shape);
  }
}

function drawSelectionFrame(shape){
  const px = pixelSize();
  const bounds = boundsOf(shape);
  const pad = shape.w * unit() / 2 + SELECTION_FRAME.gap * px;
  shapeCtx.save();
  shapeCtx.lineWidth = SELECTION_FRAME.lineWidth * px;
  shapeCtx.strokeStyle = SELECTION_COLOR;
  shapeCtx.setLineDash(SELECTION_FRAME.dash.map(length => length * px));
  shapeCtx.strokeRect(bounds.x - pad, bounds.y - pad, bounds.w + pad * 2, bounds.h + pad * 2);
  shapeCtx.restore();
}

function drawHandles(shape){
  const px = pixelSize();
  const half = HANDLE_SIZE * px;
  shapeCtx.save();
  shapeCtx.lineWidth = SELECTION_FRAME.lineWidth * px;
  shapeCtx.strokeStyle = BLACK;
  shapeCtx.fillStyle = SELECTION_COLOR;
  for (const handle of ShapeTypes[shape.type].handles(shape)){
    shapeCtx.fillRect(handle.x - half, handle.y - half, half * 2, half * 2);
    shapeCtx.strokeRect(handle.x - half, handle.y - half, half * 2, half * 2);
  }
  shapeCtx.restore();
}

const marqueeRect = drag => ({
  x:Math.min(drag.start.x, drag.current.x),
  y:Math.min(drag.start.y, drag.current.y),
  w:Math.abs(drag.current.x - drag.start.x),
  h:Math.abs(drag.current.y - drag.start.y),
});

function drawMarquee(rect){
  const px = pixelSize();
  shapeCtx.save();
  shapeCtx.fillStyle = MARQUEE.fill;
  shapeCtx.fillRect(rect.x, rect.y, rect.w, rect.h);
  shapeCtx.strokeStyle = SELECTION_COLOR;
  shapeCtx.lineWidth = MARQUEE.lineWidth * px;
  shapeCtx.setLineDash(MARQUEE.dash.map(length => length * px));
  shapeCtx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  shapeCtx.restore();
}
