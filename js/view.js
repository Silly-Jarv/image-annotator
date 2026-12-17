// Canvas size, zoom, moving the view and inverting the colours.
'use strict';

function setupCanvas(){
  stopCropping();                               // the area belonged to the previous image
  const hasImage = !!doc.image;
  showImageArea(hasImage);
  if (!hasImage){
    pipetteTip.style.display = 'none';
    selectionPopup.style.display = 'none';
    redraw();                                   // clears the shape layer
    return;
  }
  imageCanvas.width = doc.image.naturalWidth;
  imageCanvas.height = doc.image.naturalHeight;
  view.fitMode = 'normal';
  applyView();
}

// the image with its floating bars, or the "No image loaded" hint
function showImageArea(visible){
  imageCanvas.style.display = visible ? 'block' : 'none';
  zoomLabel.style.display = visible ? 'block' : 'none';
  $('#viewBar').style.display = visible ? 'flex' : 'none';
  $('#analysisBar').style.display = visible ? 'flex' : 'none';
  $('#emptyHint').style.display = visible ? 'none' : '';
}

// zoom that fits the image into the stage, but not above maxZoom
function fitZoom(maxZoom){
  const zoomX = (stage.clientWidth - FIT_PADDING * 2) / imageCanvas.width;
  const zoomY = (stage.clientHeight - FIT_PADDING * 2) / imageCanvas.height;
  return Math.max(0.01, Math.min(zoomX, zoomY, maxZoom));
}

function applyView(){
  if (!doc.image) return;
  if (view.fitMode) centreFittedImage();
  else keepPanInRange();
  positionImageCanvas();
  redraw();
  updateButtonsAndInfo();
}

function centreFittedImage(){
  view.zoom = fitZoom(view.fitMode === 'window' ? Infinity : 1);
  view.panX = (stage.clientWidth - imageCanvas.width * view.zoom) / 2;
  view.panY = (stage.clientHeight - imageCanvas.height * view.zoom) / 2;
}

// the image may be moved up to PAN_OVERSHOOT of its size beyond the edges of the view
function keepPanInRange(){
  const limit = (pan, imageSize, stageSize) => {
    const overshoot = PAN_OVERSHOOT * Math.min(imageSize, stageSize);
    return clamp(pan, Math.min(0, stageSize - imageSize) - overshoot, Math.max(0, stageSize - imageSize) + overshoot);
  };
  view.panX = limit(view.panX, imageCanvas.width * view.zoom, stage.clientWidth);
  view.panY = limit(view.panY, imageCanvas.height * view.zoom, stage.clientHeight);
}

function positionImageCanvas(){
  const style = imageCanvas.style;
  style.width = imageCanvas.width * view.zoom + 'px';
  style.height = imageCanvas.height * view.zoom + 'px';
  style.left = view.panX + 'px';
  style.top = view.panY + 'px';
  // above 100 %: show real pixels (no blurry smoothing); below: smooth downscaling
  style.imageRendering = view.zoom > PIXELATED_FROM_ZOOM ? 'pixelated' : 'auto';
  zoomLabel.textContent = Math.round(view.zoom * 100) + '%';
}
new ResizeObserver(applyView).observe(stage);

// zoom, keeping the image point under the screen point {x, y} (relative to the stage) in place
function setZoomAt(zoom, screenPoint){
  if (!doc.image) return;
  const imageX = (screenPoint.x - view.panX) / view.zoom;
  const imageY = (screenPoint.y - view.panY) / view.zoom;
  view.zoom = zoom;
  view.fitMode = null;
  view.panX = screenPoint.x - imageX * zoom;
  view.panY = screenPoint.y - imageY * zoom;
  applyView();
}

const largerZoomStep = () => ZOOM_STEPS.find(zoom => zoom > view.zoom + 0.001) ?? view.zoom;
const smallerZoomStep = () => ZOOM_STEPS.findLast(zoom => zoom < view.zoom - 0.001) ?? view.zoom;
const stageCentre = () => ({x:stage.clientWidth / 2, y:stage.clientHeight / 2});

function zoomIn(){ setZoomAt(largerZoomStep(), stageCentre()); }
function zoomOut(){ setZoomAt(smallerZoomStep(), stageCentre()); }
function zoomTo100(){ setZoomAt(1, stageCentre()); }
function fitToWindow(){
  view.fitMode = 'window';
  applyView();
}
function panBy(dx, dy){
  if (!doc.image) return;
  view.fitMode = null;
  view.panX += dx;
  view.panY += dy;
  applyView();
}

// Invert: shows the image with inverted colours (the annotations stay as they are)
function toggleInvert(){
  view.inverted = !view.inverted;
  $('#invertColors').classList.toggle('on', view.inverted);
  redraw();
}

stage.addEventListener('wheel', event => {
  if (!doc.image) return;
  event.preventDefault();
  const stageRect = stage.getBoundingClientRect();
  const zoom = event.deltaY < 0 ? largerZoomStep() : smallerZoomStep();
  setZoomAt(zoom, {x:event.clientX - stageRect.left, y:event.clientY - stageRect.top});
}, {passive:false});
zoomLabel.addEventListener('click', fitToWindow);
$('#zoomOut').onclick = zoomOut;
$('#zoomIn').onclick = zoomIn;
$('#fitWindow').onclick = fitToWindow;
$('#zoom100').onclick = zoomTo100;
$('#invertColors').onclick = toggleInvert;

// mouse position → image coordinates
function imagePoint(event){
  const rect = imageCanvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * imageCanvas.width / rect.width;
  const y = (event.clientY - rect.top) * imageCanvas.height / rect.height;
  return {x:isFlipped() ? imageCanvas.width - x : x, y};
}
