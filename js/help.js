// Help: key badges when hovering "?" for a moment, the list of all commands on click.
'use strict';

const toolHeading = id => {
  const tool = TOOLS.find(candidate => candidate.id === id);
  return `${tool.name} (${tool.keys[0].toUpperCase()})`;
};

// Command list. Commands that do different things in different tools are listed per tool.
const HELP = [
  [toolHeading('pan'), [
    ['Drag', 'Move the image'],
  ]],
  [toolHeading('select'), [
    ['Click', 'Select a shape'],
    ['Ctrl + click', 'Add / remove a shape from the selection'],
    ['Drag on empty area', 'Selection rectangle (shape is selected when ≥ 25% of it is inside)'],
    ['Ctrl + drag', 'Add shapes with a selection rectangle'],
    ['Drag a shape', 'Move the selected shape(s)'],
    ['Drag a handle', 'Resize / reshape'],
    ['1 – 5', 'Change the colour of the selected shape(s)'],
    ['G', 'Link: the selected shapes share one number (the smallest), colour and note'],
    ['Shift + G', 'Unlink: the selected shape gets a number of its own again'],
    ['Del / Backspace', 'Delete the selected shape(s)'],
    ['Esc', 'Close menu → deselect'],
  ]],
  [toolHeading('rect'), [
    ['Drag', 'Draw a rectangle'],
    ['Shift + drag', 'Draw a square'],
  ]],
  [toolHeading('arrow'), [
    ['Drag', 'Draw an arrow (from start to tip)'],
    ['Shift + drag', 'Arrow in 45° steps'],
  ]],
  [toolHeading('ellipse'), [
    ['Drag', 'Draw an ellipse'],
    ['Shift + drag', 'Draw a circle'],
  ]],
  [toolHeading('polygon'), [
    ['Click', 'Add a point'],
    ['Click first point', 'Close the polygon'],
    ['Enter / double-click', 'Close the polygon'],
    ['Backspace / Del', 'Remove the last point'],
    ['Esc', 'Cancel the polygon'],
  ]],
  [toolHeading('free'), [
    ['Drag', 'Draw freehand (no number)'],
  ]],
  ['All drawing tools (R, A, E, P, D)', [
    ['1 – 5', 'Colour for the next shape'],
    ['Alt + draw', 'The new shape gets the number of the selected shape'],
    ['Drag the selected shape', 'Move it'],
    ['Drag a handle', 'Resize / reshape the selected shape'],
    ['Del / Backspace', 'Delete the selected shape'],
    ['Esc', 'Close menu → deselect → switch to Select'],
  ]],
  ['Notes', [
    ['Drag the grip', 'Reorder (numbers follow)'],
    ['Click the number', 'Change the colour'],
    ['Click the text button', 'Insert a text snippet'],
    ['Click / Ctrl + click', 'Select / add to selection'],
    ['Esc', 'Leave the text field'],
  ]],
  ['View (every tool)', [
    ['Mouse wheel', 'Zoom in / out'],
    ['+ / −', 'Zoom in / out'],
    ['F / 0', 'Fit to window'],
    ['Ctrl + 0', 'Zoom to 100%'],
    ['Space + drag', 'Move the image'],
    ['Middle mouse + drag', 'Move the image'],
    ['Arrow keys', 'Move the image (Shift = faster)'],
    ['N', 'Invert colours'],
  ]],
  ['Analysis tools (right edge)', ANALYSIS_TOOLS.map(tool => [tool.key.toUpperCase(), tool.help || tool.title])],
  ['General', [
    ['Ctrl + Z', 'Undo'],
    ['Ctrl + Y', 'Redo'],
    ['Ctrl + A', 'Select all shapes (switches to Select)'],
  ]],
  ['File', [
    ['Ctrl + O', 'Open image'],
    ['Ctrl + V', 'Paste image or image URL'],
    ['Ctrl + S', 'Save'],
    ['Ctrl + Shift + S', 'Save as …'],
    ['Ctrl + Shift + C', 'Copy to clipboard'],
  ]],
  ['Save (selection) button', [
    ['Drag', 'Choose the part to save (a new drag replaces it)'],
    ['Drag inside / a handle', 'Move / resize it'],
    ['Menu under it', 'Save, save as or copy only that part'],
    ['Esc', 'End (also the button again, or a drawing tool)'],
  ]],
];

const escapeHtml = text => text.replace(/[&<>]/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'}[character]));

// Each key gets its own key cap, mouse actions stay plain text: "Ctrl + click" → [Ctrl] + click
const KEY_NAMES = new Set(['Ctrl', 'Shift', 'Alt', 'Esc', 'Enter', 'Del', 'Backspace', 'Space', 'Arrow keys']);
const isKeyName = part => KEY_NAMES.has(part) || part.length === 1;
const KEY_JOINERS = /( \+ | \/ | – )/;          // kept in the split result (odd positions)

function keysHtml(keys){
  return keys.split(KEY_JOINERS).map((part, index) => {
    if (index % 2) return `<span class="key-joiner">${escapeHtml(part)}</span>`;
    if (isKeyName(part)) return `<kbd>${escapeHtml(part)}</kbd>`;
    return `<span class="mouse-action">${escapeHtml(part)}</span>`;
  }).join('');
}

function helpSectionHtml([title, rows]){
  const rowHtml = ([keys, what]) =>
    `<div class="help-row"><span>${keysHtml(keys)}</span><span>${escapeHtml(what)}</span></div>`;
  return `<div class="help-section"><h4>${escapeHtml(title)}</h4>${rows.map(rowHtml).join('')}</div>`;
}

$('#helpBox').innerHTML = '<div class="help-header"><h3>Commands</h3>'
  + '<span class="close-hint">Esc or click anywhere to close</span></div>'
  + `<div class="help-columns">${HELP.map(helpSectionHtml).join('')}</div>`;

const helpOverlay = $('#helpOverlay');
const isHelpOpen = () => helpOverlay.classList.contains('show');
function openHelp(){
  hideKeyHints();
  helpOverlay.classList.add('show');
}
function closeHelp(){
  helpOverlay.classList.remove('show');
}
helpOverlay.addEventListener('click', closeHelp);
$('#helpBar').style.display = 'flex';

// ---------- key badges ----------
let keyHintTimer = null;

function showKeyHints(){
  hideKeyHints();
  const bottomRowReference = $('.tool[data-tool="pan"]').getBoundingClientRect();
  $$('[data-key]').forEach(button => {
    if (!button.offsetParent) return;           // not visible
    const badge = create('div', {className:'key-hint', textContent:button.dataset.key});
    positionKeyHint(badge, button, bottomRowReference);
    document.body.appendChild(badge);
  });
}

const sameRow = (rect, reference) =>
  Math.abs((rect.top + rect.height / 2) - (reference.top + reference.height / 2)) < reference.height;

// analysis tools: left of the button; bottom bar: all on one line above the hand tool;
// everything else: above the button, or below it when there is no room above
function positionKeyHint(badge, button, bottomRowReference){
  const rect = button.getBoundingClientRect();
  if (button.closest('#analysisBar')){
    badge.classList.add('left');
    placeAt(badge, rect.left - KEY_HINT.sideGap, rect.top + rect.height / 2);
  } else if (button.closest('#bottomBar') && sameRow(rect, bottomRowReference)){
    placeAt(badge, rect.left + rect.width / 2, bottomRowReference.top - KEY_HINT.bottomRowGap);
  } else if (rect.top < KEY_HINT.topZone){
    badge.classList.add('below');
    placeAt(badge, rect.left + rect.width / 2, rect.bottom + KEY_HINT.aboveGap);
  } else {
    placeAt(badge, rect.left + rect.width / 2, rect.top - KEY_HINT.aboveGap);
  }
}

function hideKeyHints(){
  clearTimeout(keyHintTimer);
  $$('.key-hint').forEach(badge => badge.remove());
}

const helpButton = $('#helpButton');
helpButton.addEventListener('mouseenter', () => {
  clearTimeout(keyHintTimer);
  keyHintTimer = setTimeout(showKeyHints, KEY_HINT_DELAY);
});
helpButton.addEventListener('mouseleave', hideKeyHints);
helpButton.addEventListener('click', event => {
  event.stopPropagation();
  openHelp();
});
