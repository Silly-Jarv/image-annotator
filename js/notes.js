// The notes column: one text field per number, drag & drop to reorder.
// Linked shapes share one row; it belongs to the group's first shape.
'use strict';

const notesList = $('#notes');

function autosize(textarea){
  textarea.style.height = 'auto';
  textarea.style.height = textarea.scrollHeight + 2 + 'px';
}

function renderNotes(){
  notesList.innerHTML = '';
  const shapes = numberedShapes();
  if (!shapes.length){
    const text = doc.image ? 'Draw a shape on the image – a text field for its number will appear here.' : 'Load an image first.';
    notesList.appendChild(create('div', {className:'hint', textContent:text}));
    return;
  }
  shapes.forEach((shape, index) => {
    const row = createNoteRow(shape, index + 1);
    notesList.appendChild(row);
    autosize(row.querySelector('textarea'));
  });
}
new ResizeObserver(() => $$('.note textarea').forEach(autosize)).observe(notesList);

const groupIds = shape => groupMembers(shape).map(member => member.id);
const isGroupSelected = shape => groupIds(shape).some(id => selection.has(id));

function createNoteRow(shape, number){
  const row = create('div', {className:'note' + (isGroupSelected(shape) ? ' selected' : '')});
  row.dataset.id = shape.id;
  row.dataset.group = groupOf(shape);
  const textarea = createNoteTextarea(shape, number);
  row.append(createDragGrip(row, shape), createNumberBadge(shape, number), textarea, createSnippetButton(shape));
  row.addEventListener('click', event => {
    if (event.target === textarea) return;
    if (isAdditive(event)) toggleGroupSelection(shape);
    else setSelection(groupIds(shape));
  });
  return row;
}

function toggleGroupSelection(shape){
  const ids = new Set(selection);
  const wasSelected = isGroupSelected(shape);
  groupIds(shape).forEach(id => wasSelected ? ids.delete(id) : ids.add(id));
  setSelection(ids);
}

// with linked shapes the badge also shows how many there are, e.g. 3 ×2
function createNumberBadge(shape, number){
  const badge = create('div', {className:'number-badge', textContent:number, title:'Change colour'});
  badge.style.background = shape.color;
  badge.style.color = shape.color === WHITE ? BLACK : WHITE;
  const count = groupMembers(shape).length;
  if (count > 1) badge.append(create('span', {className:'group-count', textContent:'×' + count}));
  badge.addEventListener('click', event => {
    event.stopPropagation();
    toggleColorPopup(badge, shape.id);
  });
  return badge;
}

// The note text lives on the shape; one history step per edit, when the field is left.
function createNoteTextarea(shape, number){
  const textarea = create('textarea', {rows:1, value:shape.note, placeholder:`Note for #${number} …`, spellcheck:true});
  let textBefore = shape.note;
  textarea.addEventListener('focus', () => {
    textBefore = shape.note;
    if (!isGroupSelected(shape)) setSelection(groupIds(shape));
  });
  textarea.addEventListener('input', () => {
    setGroupNote(shape, textarea.value);
    autosize(textarea);
  });
  textarea.addEventListener('blur', () => {
    if (shape.note !== textBefore) commit(`Note #${numberOf(shape.id)} edited`);
    textBefore = shape.note;
  });
  return textarea;
}

function createSnippetButton(shape){
  const button = create('button', {className:'snippet-button', title:'Insert text', innerHTML:Icons.icon_snippets});
  button.dataset.icon = 'icon_snippets';
  button.addEventListener('click', event => {
    event.stopPropagation();
    toggleSnippetPopup(button, shape.id);
  });
  return button;
}

// The grip makes the whole row draggable, only while it is pressed.
function createDragGrip(row, shape){
  const grip = create('div', {className:'grip', title:'Drag to reorder', innerHTML:Icons.icon_grip});
  grip.addEventListener('pointerdown', () => { row.draggable = true; });
  grip.addEventListener('pointerup', () => { row.draggable = false; });
  row.addEventListener('dragstart', event => {
    draggedNoteId = shape.id;
    row.classList.add('dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/x-note', String(shape.id));
  });
  row.addEventListener('dragend', () => {
    row.draggable = false;
    row.classList.remove('dragging');
    draggedNoteId = null;
    clearDropMarks();
  });
  return grip;
}

// ---------- reordering by drag & drop: the numbers follow the new order, linked shapes move together ----------
let draggedNoteId = null;
let noteDropIndex = -1;

function clearDropMarks(){
  $$('.note.drop-before, .note.drop-after').forEach(row => row.classList.remove('drop-before', 'drop-after'));
}

// the row the dragged note would be inserted before (rows.length = at the end)
function dropIndexAt(rows, mouseY){
  const index = rows.findIndex(row => {
    const rect = row.getBoundingClientRect();
    return mouseY < rect.top + rect.height / 2;
  });
  return index < 0 ? rows.length : index;
}

notesList.addEventListener('dragover', event => {
  if (draggedNoteId === null) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  const rows = [...$$('#notes .note')];
  noteDropIndex = dropIndexAt(rows, event.clientY);
  clearDropMarks();
  if (noteDropIndex < rows.length) rows[noteDropIndex].classList.add('drop-before');
  else rows[rows.length - 1]?.classList.add('drop-after');
});

notesList.addEventListener('drop', event => {
  if (draggedNoteId === null) return;
  event.preventDefault();
  clearDropMarks();
  moveNote(draggedNoteId, noteDropIndex);
});

function moveNote(id, dropIndex){
  const order = numberedShapes();
  const from = order.findIndex(shape => shape.id === id);
  if (from < 0 || dropIndex < 0) return;
  const to = dropIndex > from ? dropIndex - 1 : dropIndex;
  if (to === from) return;
  order.splice(to, 0, ...order.splice(from, 1));
  setNumberedOrder(order.flatMap(groupMembers));
  commit(`#${from + 1} moved to position #${to + 1}`);
  renderNotes();
  redraw();
}
