// Start-up: runs last, after all other files are loaded.
'use strict';

window.addEventListener('beforeunload', event => {
  if (!hasUnsavedChanges()) return;
  event.preventDefault();
  event.returnValue = '';
});

setTool('rect');
setPenColor(pen.color);
setPenWidth(pen.width);
commit('Start');
markSaved();
renderNotes();
updateButtonsAndInfo();
