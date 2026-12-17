// Keyboard shortcuts. This table is the only place where keys are defined: the key badges
// ("?" hover), the "{key}" part of tooltips and the shortcuts in the menus come from it.
'use strict';

// keys:          'ctrl+…' also means Cmd on a Mac
// label:         how the key is shown;  tooltipLabel: when the tooltip shows it differently
// button:        gets the key badge and the tooltip;  menuItem: shows the key in a menu
// whileTyping:   also works in a note;  preventDefault: stops the browser's own action
const SHORTCUTS = [
  {keys:['ctrl+o'], run:chooseImage, whileTyping:true, button:'#openButton', label:'Ctrl+O'},
  {keys:['ctrl+s'], run:saveToDownloads, whileTyping:true, menuItem:'#saveToDownloads', label:'Ctrl+S'},
  {keys:['ctrl+shift+s'], run:saveAs, whileTyping:true, menuItem:'#saveAs', label:'Ctrl+Shift+S'},
  {keys:['ctrl+shift+c'], run:copyToClipboard, whileTyping:true, menuItem:'#copyImage', label:'Ctrl+Shift+C'},

  {keys:['ctrl+z'], run:undo, button:'#undoButton', label:'Ctrl+Z'},
  {keys:['ctrl+y', 'ctrl+shift+z'], run:redo, button:'#redoButton', label:'Ctrl+Y'},
  {keys:['ctrl+a'], run:selectAll},
  {keys:['delete', 'backspace'], run:deleteSelected, preventDefault:true, menuItem:'#deleteSelectedShapes', label:'Del'},
  {keys:['escape'], run:escapeStep},

  {keys:['+', 'ctrl++', 'ctrl+='], run:zoomIn, button:'#zoomIn', label:'+'},
  {keys:['-', 'ctrl+-'], run:zoomOut, button:'#zoomOut', label:'−'},
  {keys:['f', '0'], run:fitToWindow, button:'#fitWindow', label:'F', tooltipLabel:'F / 0'},
  {keys:['ctrl+0'], run:zoomTo100, button:'#zoom100', label:'Ctrl+0'},
  {keys:['n'], run:toggleInvert, button:'#invertColors', label:'N'},
  {keys:['g'], run:linkSelected, label:'G'},
  {keys:['shift+g'], run:unlinkSelected, label:'Shift+G'},

  ...TOOLS.map(tool => ({
    keys:tool.keys, run:() => setTool(tool.id), button:`.tool[data-tool="${tool.id}"]`, label:tool.keys[0].toUpperCase(),
  })),
  ...ANALYSIS_TOOLS.map(tool => ({
    keys:[tool.key], run:() => toggleAnalysisTool(tool.id), button:`#analysisBar [data-tool="${tool.id}"]`, label:tool.key.toUpperCase(),
  })),
  ...COLORS.map((color, index) => ({
    keys:[String(index + 1)], run:() => applyColor(color.value), button:`.swatch[data-color="${color.value}"]`, label:String(index + 1),
  })),
];

const SHORTCUT_BY_KEY = new Map(SHORTCUTS.flatMap(shortcut => shortcut.keys.map(key => [key, shortcut])));
const hasCtrl = event => event.ctrlKey || event.metaKey;

// An exact match with Shift wins; otherwise Shift is ignored (e.g. Shift+R is R).
function shortcutFor(event){
  const key = event.key.toLowerCase();
  const prefix = hasCtrl(event) ? 'ctrl+' : '';
  const withShift = event.shiftKey ? SHORTCUT_BY_KEY.get(prefix + 'shift+' + key) : null;
  return withShift || SHORTCUT_BY_KEY.get(prefix + key);
}

function runShortcut(shortcut, event){
  if (hasCtrl(event) || shortcut.preventDefault) event.preventDefault();
  shortcut.run();
}

const isTypingTarget = target => /^(TEXTAREA|INPUT)$/.test(target.tagName) && target.type !== 'range';

function onKeyDown(event){
  if (isHelpOpen()){
    if (event.key === 'Escape') closeHelp();
    return;
  }
  const shortcut = shortcutFor(event);
  if (shortcut?.whileTyping){
    runShortcut(shortcut, event);
    return;
  }
  if (isTypingTarget(event.target)){
    if (event.key === 'Escape') event.target.blur();
    return;
  }
  if (event.code === 'Space'){                    // Space + drag moves the image
    event.preventDefault();
    setSpaceHeld(true);
    return;
  }
  if (hasCtrl(event)){
    if (shortcut) runShortcut(shortcut, event);
    return;
  }
  if (panWithArrowKey(event)) return;
  if (polygonDraft && handlePolygonKey(event)) return;
  if (shortcut) runShortcut(shortcut, event);
}

// arrow keys move the image (Shift = faster); on a slider they move the slider
const ARROW_DIRECTIONS = {ArrowLeft:[1, 0], ArrowRight:[-1, 0], ArrowUp:[0, 1], ArrowDown:[0, -1]};
function panWithArrowKey(event){
  const direction = ARROW_DIRECTIONS[event.key];
  if (!direction || event.target.type === 'range') return false;
  event.preventDefault();
  const step = event.shiftKey ? PAN_STEP_FAST : PAN_STEP;
  panBy(direction[0] * step, direction[1] * step);
  return true;
}

// while a polygon is being drawn: Esc cancels, Enter closes, Backspace / Del removes the last point
function handlePolygonKey(event){
  if (event.key === 'Escape') cancelPolygon();
  else if (event.key === 'Enter') finishPolygon();
  else if (event.key === 'Backspace' || event.key === 'Delete'){
    event.preventDefault();
    removeLastPolygonPoint();
  } else return false;
  return true;
}

// Esc, one step at a time: close a menu → end "Save (selection)" → deselect → back to Select / move
function escapeStep(){
  if (anyMenuOpen()) closeAllMenus();
  else if (drag) return;
  else if (isCropping()) stopCropping();
  else if (selection.size) setSelection([]);
  else if (pen.tool !== 'select') setTool('select');
}

document.addEventListener('keydown', onKeyDown);
document.addEventListener('keyup', event => {
  if (event.code !== 'Space' || !spaceHeld) return;
  event.preventDefault();
  setSpaceHeld(false);
});
window.addEventListener('blur', () => setSpaceHeld(false));

// show the keys on the buttons, in their tooltips and in the menus
function showShortcutLabels(){
  for (const shortcut of SHORTCUTS){
    const button = shortcut.button && $(shortcut.button);
    if (button){
      button.dataset.key = shortcut.label;
      button.title = button.title.replace('{key}', `(${shortcut.tooltipLabel || shortcut.label})`);
    }
    const menuItem = shortcut.menuItem && $(shortcut.menuItem);
    if (menuItem) menuItem.append(create('span', {className:'shortcut', textContent:shortcut.label}));
  }
}
showShortcutLabels();
