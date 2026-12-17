// Undo / redo history, the clickable history list and the state of the bottom-bar buttons.
'use strict';

function commit(label){
  const history = undoHistory;
  history.entries = history.entries.slice(0, history.index + 1);
  history.entries.push({
    label,
    time:new Date(),
    image:doc.image,
    fileName:doc.fileName,
    fileHandle:doc.fileHandle,
    shapes:cloneShapes(doc.shapes),
  });
  if (history.entries.length > HISTORY_LIMIT){
    history.entries.shift();
    history.savedIndex--;
  }
  history.index = history.entries.length - 1;
  renderHistory();
  updateButtonsAndInfo();
}

function gotoHistory(index){
  const history = undoHistory;
  if (index < 0 || index >= history.entries.length || index === history.index) return;
  commitNoteBeingEdited();
  history.index = index;
  const entry = history.entries[index];
  const imageChanged = doc.image !== entry.image;
  doc.image = entry.image;
  doc.fileName = entry.fileName;
  doc.fileHandle = entry.fileHandle;
  doc.shapes = cloneShapes(entry.shapes);
  selection = new Set(doc.shapes.filter(shape => selection.has(shape.id)).map(shape => shape.id));
  if (imageChanged) setupCanvas();
  renderNotes();
  redraw();
  renderHistory();
  updateButtonsAndInfo();
}

function undo(){ gotoHistory(undoHistory.index - 1); }
function redo(){ gotoHistory(undoHistory.index + 1); }
function markSaved(){ undoHistory.savedIndex = undoHistory.index; }
const hasUnsavedChanges = () => !!doc.image && undoHistory.index !== undoHistory.savedIndex && doc.shapes.length > 0;

// --- the history list in the sidebar ---
const historyPanel = $('#historyPanel');
const historyList = $('#historyList');
const isHistoryOpen = () => !historyPanel.classList.contains('collapsed');

function scrollToCurrentHistoryItem(){
  historyList.children[undoHistory.index]?.scrollIntoView({block:'nearest'});
}

function renderHistory(){
  historyList.innerHTML = '';
  undoHistory.entries.forEach((entry, index) => historyList.appendChild(createHistoryItem(entry, index)));
  if (isHistoryOpen()) scrollToCurrentHistoryItem();
  $('#historyInfo').textContent = `${undoHistory.index} of ${undoHistory.entries.length - 1} steps`;
}

function createHistoryItem(entry, index){
  const state = index === undoHistory.index ? ' current' : index > undoHistory.index ? ' future' : '';
  const item = create('div', {className:'history-item' + state, title:entry.label});
  item.append(
    create('span', {className:'time', textContent:entry.time.toLocaleTimeString('en-GB')}),
    create('span', {className:'label', textContent:entry.label}),
  );
  item.onclick = () => gotoHistory(index);
  return item;
}

$('#historyHeader').addEventListener('click', () => {
  historyPanel.classList.toggle('collapsed');
  if (isHistoryOpen()) scrollToCurrentHistoryItem();
});

function updateButtonsAndInfo(){
  const hasImage = !!doc.image;
  $('#undoButton').disabled = undoHistory.index <= 0;
  $('#redoButton').disabled = undoHistory.index >= undoHistory.entries.length - 1;
  for (const id of ['#saveToDownloads', '#saveAs', '#copyImage', '#saveSelectionButton', '#deleteAnnotations']) $(id).disabled = !hasImage;
  $('#deleteSelectedShapes').disabled = !selection.size;
  $('#fileInfo').textContent = hasImage ? fileInfoText() : '';
}

function fileInfoText(){
  const size = `${doc.image.naturalWidth}×${doc.image.naturalHeight} px`;
  const selected = selection.size > 1 ? ` · ${selection.size} selected` : '';
  return `${doc.fileName} · ${size}${selected}`;
}
