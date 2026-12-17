// Floating menus (under the selection, colour of a number, text snippets) and drop-down menus.
'use strict';

function placeAt(element, left, top){
  element.style.left = left + 'px';
  element.style.top = top + 'px';
}

function addColorDots(container, onPick){
  for (const color of COLORS){
    const dot = create('button', {className:'color-dot', title:color.name});
    dot.style.background = color.value;
    dot.dataset.color = color.value;
    dot.addEventListener('click', event => {
      event.stopPropagation();
      onPick(color.value);
    });
    container.appendChild(dot);
  }
}

function markActiveDot(container, color){
  container.querySelectorAll('.color-dot').forEach(dot => dot.classList.toggle('active', dot.dataset.color === color));
}

// A floating menu that belongs to one shape at a time
function createShapePopup(element){
  return {
    element,
    shapeId:null,
    isOpen(){ return element.style.display === 'flex'; },
    isOpenFor(id){ return this.isOpen() && this.shapeId === id; },
    show(id){
      this.shapeId = id;
      element.style.display = 'flex';
    },
    hide(){
      element.style.display = 'none';
      this.shapeId = null;
    },
  };
}

// ---------- (1) under the selection: colour + line width, applied live ----------
const selectionPopup = $('#selectionPopup');
addColorDots(selectionPopup.querySelector('.color-dots'), color => {
  setPenColor(color);
  recolor(selectedShapes(), color);
});
selectionPopup.addEventListener('pointerdown', event => event.stopPropagation());
selectionPopup.addEventListener('wheel', event => event.stopPropagation());

function placeSelectionPopup(){
  const shapes = (doc.image && !isCropping() && (!drag || drag.mode === 'split')) ? selectedShapes() : [];
  if (!shapes.length){
    selectionPopup.style.display = 'none';
    return;
  }
  showSingleShapeValues(shapes.length === 1 ? shapes[0] : null);
  selectionPopup.style.display = 'flex';
  placeUnder(selectionPopup, screenBoundsOf(shapes));
}

// a shown floating menu goes centred under the screen box – above it when there is no room below
function placeUnder(element, box){
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  let top = box.bottom + SELECTION_POPUP_GAP;
  if (top + height > stage.clientHeight - POPUP_MARGIN) top = box.top - height - SELECTION_POPUP_GAP;
  placeAt(element,
    clamp((box.left + box.right) / 2 - width / 2, POPUP_MARGIN, stage.clientWidth - width - POPUP_MARGIN),
    clamp(top, POPUP_MARGIN, stage.clientHeight - height - POPUP_MARGIN));
}

// one selected shape: the menu shows its own colour and width
function showSingleShapeValues(shape){
  markActiveDot(selectionPopup, shape?.color);
  if (!shape || selectionWidth.isDragging()) return;
  selectionWidthSlider.value = shape.w;
  $('#selectionWidthValue').textContent = shape.w;
}

// bounding box of the shapes (with their line width) on the screen, relative to the stage
function screenBoundsOf(shapes){
  const corners = shapes.flatMap(shape => {
    const bounds = boundsOf(shape);
    const pad = shape.w * unit() / 2;
    return [{x:bounds.x - pad, y:bounds.y - pad}, {x:bounds.x + bounds.w + pad, y:bounds.y + bounds.h + pad}];
  });
  const bounds = boundsOfPoints(corners);
  const zoom = view.zoom || 1;
  const left = isFlipped() ? imageCanvas.width - bounds.x - bounds.w : bounds.x;
  return {
    left:view.panX + left * zoom,
    right:view.panX + (left + bounds.w) * zoom,
    top:view.panY + bounds.y * zoom,
    bottom:view.panY + (bounds.y + bounds.h) * zoom,
  };
}

// ---------- (2) notes: click on a number → colour menu left of the number ----------
const colorPopup = createShapePopup($('#colorPopup'));
addColorDots(colorPopup.element, color => {
  const shape = shapeById(colorPopup.shapeId);
  colorPopup.hide();
  if (!shape) return;
  recolor([shape], color);
  if (singleSelected() === shape && pen.tool === 'select') setPenColor(color);
});

function toggleColorPopup(badge, id){
  if (colorPopup.isOpenFor(id)){
    colorPopup.hide();
    return;
  }
  const shape = shapeById(id);
  if (!shape) return;
  markActiveDot(colorPopup.element, shape.color);
  colorPopup.show(id);
  const badgeRect = badge.getBoundingClientRect();
  const width = colorPopup.element.offsetWidth;
  const height = colorPopup.element.offsetHeight;
  placeAt(colorPopup.element,
    Math.max(POPUP_MARGIN, badgeRect.left - width - POPUP_MARGIN),
    clamp(badgeRect.top - COLOR_POPUP_SHIFT, POPUP_MARGIN, innerHeight - height - POPUP_MARGIN));
}

// ---------- (3) notes: text snippets – label shown in the menu → text copied into the note ----------
const SNIPPETS = [
  ['Signature', 'Attempted signature / logo / watermark artifact'],
  ['Anatomy',   'Anatomical anomaly'],
  ['Details',   'Missing detail'],
  ['Hands',     'Hand/finger error'],
  ['Eyes',      'Eyes inconsistent or malformed'],
  ['Face',      'Face inconsistent or malformed'],
  ['Upscaling', 'Poor upscaling - distortion / smeared detail'],
  ['Artifacts', 'Visible artifacts / color anomaly'],
  ['Text',      'Text/lettering illegible or artifacted (dialogue/caption must be clean)'],
];
const snippetPopup = createShapePopup($('#snippetPopup'));
for (const [label, text] of SNIPPETS){
  const item = create('button', {className:'snippet', textContent:label, title:text});
  item.addEventListener('click', event => {
    event.stopPropagation();
    addSnippet(label, text);
  });
  snippetPopup.element.appendChild(item);
}

function toggleSnippetPopup(button, id){
  if (snippetPopup.isOpenFor(id)){
    closeSnippetPopup();
    return;
  }
  closeSnippetPopup();
  button.classList.add('open');
  snippetPopup.show(id);
  const buttonRect = button.getBoundingClientRect();
  const width = snippetPopup.element.offsetWidth;
  const height = snippetPopup.element.offsetHeight;
  let top = buttonRect.bottom + SNIPPET_POPUP_GAP;
  if (top + height > innerHeight - POPUP_MARGIN) top = Math.max(POPUP_MARGIN, buttonRect.top - height - SNIPPET_POPUP_GAP);   // no room below → upwards
  placeAt(snippetPopup.element, clamp(buttonRect.right - width, POPUP_MARGIN, innerWidth - width - POPUP_MARGIN), top);
}

function closeSnippetPopup(){
  snippetPopup.hide();
  $$('.snippet-button.open').forEach(button => button.classList.remove('open'));
}

// the text goes on a new line when the note already has text
function addSnippet(label, text){
  const shape = shapeById(snippetPopup.shapeId);
  closeSnippetPopup();
  if (!shape) return;
  const separator = !shape.note || shape.note.endsWith('\n') ? '' : '\n';
  setGroupNote(shape, shape.note + separator + text);
  commit(`Note #${numberOf(shape.id)}: “${label}” added`);
  renderNotes();
}

// a click elsewhere or scrolling the notes closes the note menus
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('#snippetPopup, .snippet-button')) closeSnippetPopup();
  if (!event.target.closest('#colorPopup, .number-badge')) colorPopup.hide();
});
notesList.addEventListener('scroll', () => {
  closeSnippetPopup();
  colorPopup.hide();
});

// ---------- drop-down menus (Delete, Save) ----------
function closeDropDowns(){
  $$('.menu-wrap.open').forEach(menu => menu.classList.remove('open'));
}
const anyMenuOpen = () => !!$('.menu-wrap.open') || colorPopup.isOpen() || snippetPopup.isOpen();
function closeAllMenus(){
  closeDropDowns();
  colorPopup.hide();
  closeSnippetPopup();
}

$$('[data-menu]').forEach(button => {
  button.onclick = event => {
    event.stopPropagation();
    const wrap = button.parentElement;
    const wasOpen = wrap.classList.contains('open');
    closeDropDowns();
    if (wasOpen) return;
    wrap.classList.add('open');
    updateButtonsAndInfo();
  };
});
document.addEventListener('click', event => { if (!event.target.closest('.menu')) closeDropDowns(); });
$$('.menu button').forEach(button => button.addEventListener('click', () => setTimeout(closeDropDowns)));

$('#deleteAnnotations').onclick = () => {
  if (!doc.shapes.length){
    toast('There are no annotations to delete.');
    return;
  }
  doc.shapes = [];
  selection = new Set();
  commit('Annotations deleted');
  renderNotes();
  redraw();
  updateButtonsAndInfo();
};

$('#clearEverything').onclick = () => {
  if (!doc.image && !doc.shapes.length) return;
  Object.assign(doc, {image:null, fileName:'', fileHandle:null, shapes:[]});
  selection = new Set();
  setupCanvas();
  commit('Everything cleared');
  renderNotes();
  updateButtonsAndInfo();
};

$('#deleteSelectedShapes').onclick = deleteSelected;
