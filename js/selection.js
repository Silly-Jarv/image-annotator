// Selecting and deleting shapes.
'use strict';

const selectedShapes = () => doc.shapes.filter(shape => selection.has(shape.id));
const singleSelected = () => selection.size === 1 ? shapeById([...selection][0]) || null : null;

function setSelection(ids){
  selection = new Set(ids);
  syncPenAndNotesToSelection();
  redraw();
  updateButtonsAndInfo();
}

function toggleSelection(id){
  const ids = new Set(selection);
  if (ids.has(id)) ids.delete(id);
  else ids.add(id);
  setSelection(ids);
}

function selectAll(){
  setTool('select');
  setSelection(doc.shapes.map(shape => shape.id));
}

// Marks the selected notes (a linked number's row when any of its shapes is selected).
// With the Select tool, a single selected shape's colour and width become the pen's, so the bottom bar shows them.
function syncPenAndNotesToSelection(){
  const groups = new Set(selectedShapes().filter(isNumbered).map(groupOf));
  $$('.note').forEach(row => row.classList.toggle('selected', groups.has(+row.dataset.group)));
  const shape = singleSelected();
  if (!shape) return;
  if (pen.tool === 'select'){
    setPenColor(shape.color);
    setPenWidth(shape.w);
  }
  $(`.note[data-group="${groupOf(shape)}"]`)?.scrollIntoView({block:'nearest'});
}

function deleteSelected(){
  const shapes = selectedShapes();
  if (!shapes.length) return;
  const label = `${shapesLabel(shapes)} deleted`;
  doc.shapes = doc.shapes.filter(shape => !selection.has(shape.id));
  selection = new Set();
  commit(label);
  renderNotes();
  redraw();
  updateButtonsAndInfo();
}
