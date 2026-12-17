// Bottom toolbar: tools, colours, line width, undo / redo.
'use strict';

const toolButtons = $$('.tool');

function setTool(id){
  if (id !== pen.tool) cancelPolygon();
  if (id in ShapeTypes) stopCropping();         // a drawing tool ends "Save (selection)"
  pen.tool = id;
  toolButtons.forEach(button => button.classList.toggle('active', button.dataset.tool === id));
  setCursor(id === 'select' ? 'default' : 'crosshair');
  stage.classList.toggle('handtool', id === 'pan');
  placeSelectionPopup();
}
toolButtons.forEach(button => { button.onclick = () => setTool(button.dataset.tool); });

// ---------- colours ----------
const colorSwatches = $('#colorSwatches');
for (const color of COLORS){
  // "{key}" in a title is replaced by the shortcut (see keyboard.js)
  const swatch = create('button', {className:'swatch', title:`${color.name} {key}`});
  swatch.style.background = color.value;
  swatch.dataset.color = color.value;
  swatch.onclick = () => applyColor(color.value);
  colorSwatches.appendChild(swatch);
}

// colour for the next shape; marks it in the bottom bar and in the selection menu
function setPenColor(value){
  pen.color = value;
  $$('.swatch, #selectionPopup .color-dot').forEach(button => button.classList.toggle('active', button.dataset.color === value));
}

// line width for the next shape; shown on both width sliders
function setPenWidth(value){
  pen.width = +value;
  widthSlider.value = value;
  selectionWidthSlider.value = value;
  $('#widthValue').textContent = value;
  $('#selectionWidthValue').textContent = value;
}

// Colour / width in the bottom bar change existing shapes only with the Select tool;
// with a drawing tool they apply to the next shape.
const editableShapes = () => pen.tool === 'select' ? selectedShapes() : [];

function applyColor(value){
  setPenColor(value);
  recolor(editableShapes(), value);
}

// linked shapes change together
function recolor(shapes, value){
  const changed = withGroupMembers(shapes).filter(shape => shape.color !== value);
  if (!changed.length) return;
  changed.forEach(shape => { shape.color = value; });
  commit(`Colour of ${shapesLabel(changed)} changed`);
  renderNotes();
  redraw();
}

// ---------- line width ----------
// A width slider changes its target shapes live and adds one history step when it is released.
function bindWidthSlider(slider, targetShapes){
  let widthsBefore = null;                      // widths when the slider was grabbed
  const rememberWidths = () => new Map(targetShapes().map(shape => [shape.id, shape.w]));
  slider.addEventListener('pointerdown', () => { widthsBefore = rememberWidths(); });
  slider.addEventListener('input', () => {
    if (!widthsBefore) widthsBefore = rememberWidths();
    setPenWidth(slider.value);
    const shapes = targetShapes();
    if (!shapes.length) return;
    shapes.forEach(shape => { shape.w = pen.width; });
    redraw();
  });
  slider.addEventListener('change', () => {
    const changed = targetShapes().filter(shape => widthsBefore?.has(shape.id) && widthsBefore.get(shape.id) !== shape.w);
    if (changed.length) commit(`Width of ${shapesLabel(changed)} changed`);
    widthsBefore = null;
  });
  return {isDragging: () => widthsBefore !== null};
}

const widthSlider = $('#widthSlider');
const selectionWidthSlider = $('#selectionWidth');
bindWidthSlider(widthSlider, editableShapes);
const selectionWidth = bindWidthSlider(selectionWidthSlider, selectedShapes);

$('#undoButton').onclick = undo;
$('#redoButton').onclick = redo;
