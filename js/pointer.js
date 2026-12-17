// Mouse / pen input: drawing, moving, resizing, selection rectangle and moving the view.
'use strict';

// wraps fn(shape, drag, …) so it gets the shape the drag belongs to (and is skipped if it is gone)
const withDraggedShape = fn => (drag, ...rest) => {
  const shape = shapeById(drag.id);
  if (shape) fn(shape, drag, ...rest);
};

// Each drag mode: move(drag, point, event) while the button is held, end(drag) when it is released
const DragModes = {
  split: {                                      // the before/after line
    move(drag, point){
      view.splitPos = clamp(point.x / imageCanvas.width, 0, 1);
      redraw();
    },
    end(){},
  },

  marquee: {                                    // selection rectangle
    move(drag, point){
      drag.current = point;
      const ids = new Set(drag.base);
      if (drag.moved) shapesInRect(marqueeRect(drag)).forEach(shape => ids.add(shape.id));
      selection = ids;
      syncPenAndNotesToSelection();
      redraw();
      updateButtonsAndInfo();
    },
    end(){ redraw(); },
  },

  move: {                                       // move the selected shapes
    move(drag, point){
      const offset = {x:point.x - drag.start.x, y:point.y - drag.start.y};
      for (const original of drag.originals.values()){
        const shape = shapeById(original.id);
        if (shape) moveShape(shape, original, offset);
      }
      redraw();
    },
    end(drag){
      if (drag.moved) finishMove(drag);
      redraw();
    },
  },

  freehand: {
    move: withDraggedShape((shape, drag, point) => {
      if (distance(shape.pts[shape.pts.length - 1], point) >= FREEHAND_MIN_STEP * pixelSize()) shape.pts.push(point);
      redraw();
    }),
    end: withDraggedShape((shape, drag) => {
      if (!drag.moved || shape.pts.length < 2 || !insideImage(shape)){
        removeShape(shape);
        redraw();
        return;
      }
      commit('Freehand drawn');
      redraw();
      updateButtonsAndInfo();
    }),
  },

  draw: {                                       // a new rectangle / ellipse / arrow
    move: withDraggedShape((shape, drag, point, event) => {
      const end = event.shiftKey ? constrainedEnd(shape, point) : point;
      shape.x2 = end.x;
      shape.y2 = end.y;
      redraw();
    }),
    end: withDraggedShape((shape, drag) => {
      if (!drag.moved){                         // just a click: select whatever is under the cursor
        removeShape(shape);
        const hit = hitShape(drag.start);
        setSelection(hit ? [hit.id] : []);
        return;
      }
      normalize(shape);
      if (!insideImage(shape)){
        removeShape(shape);
        setSelection([]);
        toast(MSG_OUTSIDE);
        return;
      }
      keepGroupsTogether();                     // a shape drawn with Alt joins its number
      commit(`${nameOf(shape)} drawn`);
      renderNotes();
      redraw();
      updateButtonsAndInfo();
    }),
  },

  handle: {                                     // resize / reshape with a handle
    move: withDraggedShape((shape, drag, point) => {
      moveHandle(shape, drag, point);
      redraw();
    }),
    end: withDraggedShape((shape, drag) => {
      if (!drag.moved) return;
      normalize(shape);
      if (!insideImage(shape)){
        restoreShape(drag.original);
        toast(MSG_MOVED_BACK);
        redraw();
        return;
      }
      commit(`${nameOf(shape)} ${shape.type === 'polygon' ? 'reshaped' : 'resized'}`);
      redraw();
    }),
  },
};

// a moved shape that would no longer be visible goes back to its previous place
function finishMove(drag){
  const shapes = selectedShapes();
  shapes.forEach(normalize);
  if (shapes.some(shape => !insideImage(shape))){
    drag.originals.forEach(restoreShape);
    toast(MSG_MOVED_BACK);
    return;
  }
  commit(`${shapesLabel(shapes)} moved`);
}

// ---------- pressing the button ----------
// middle mouse button, Space + left button or the hand tool move the image
const isPanGesture = event => event.button === 1 || (event.button === 0 && (spaceHeld || pen.tool === 'pan'));
const isAdditive = event => event.ctrlKey || event.metaKey;

function onPointerDown(event){
  if (!doc.image) return;
  if (isPanGesture(event)) startPan(event);
  else if (event.button === 0) startGesture(event);
}

function startGesture(event){
  closeDropDowns();
  commitNoteBeingEdited();
  const point = imagePoint(event);
  const additive = isAdditive(event);
  stage.setPointerCapture(event.pointerId);
  if (nearSplitLine(point)){
    drag = {mode:'split', start:point, moved:false};
    return;
  }
  if (isCropping()){
    startCropGesture(point);
    return;
  }
  if (pen.tool === 'polygon' && polygonDraft){
    addPolygonPoint(point);
    return;
  }
  // selected shapes stay editable with every tool
  if (!additive && (grabHandle(point) || grabSelectedShapes(point))) return;
  if (pen.tool === 'select') startSelectGesture(point, additive);
  else if (pen.tool === 'polygon') addPolygonPoint(point, linkSourceFor(event));
  else startNewShape(point, linkSourceFor(event));
}

function grabHandle(point){
  const shape = singleSelected();
  const handle = shape && handleAt(shape, point);
  if (!handle) return false;
  normalize(shape);
  drag = {mode:'handle', id:shape.id, handle, start:point, original:cloneShape(shape), moved:false};
  return true;
}

function grabSelectedShapes(point){
  if (!selection.size) return false;
  const hit = hitShape(point);
  if (!hit || !selection.has(hit.id)) return false;
  startMoveDrag(point);
  return true;
}

function startMoveDrag(point){
  const originals = new Map(selectedShapes().map(shape => [shape.id, cloneShape(shape)]));
  drag = {mode:'move', start:point, originals, moved:false};
}

const startMarquee = (point, base) => { drag = {mode:'marquee', start:point, current:point, base}; };

// Select tool: click selects, drag moves; Ctrl adds / removes; on empty space a selection rectangle
function startSelectGesture(point, additive){
  const hit = hitShape(point);
  if (additive){
    if (hit) toggleSelection(hit.id);
    else startMarquee(point, new Set(selection));
    return;
  }
  if (!hit){
    setSelection([]);
    startMarquee(point, new Set());
    return;
  }
  if (!selection.has(hit.id)) setSelection([hit.id]);
  startMoveDrag(point);
}

// linkSource: a shape whose number the new one joins (Alt), or null
function startNewShape(point, linkSource){
  if (pen.tool === 'free'){
    const shape = createShape({type:'free', pts:[point]});
    doc.shapes.push(shape);
    setSelection([]);
    drag = {mode:'freehand', id:shape.id, start:point, moved:false};
  } else {
    const shape = createShape({type:pen.tool, x1:point.x, y1:point.y, x2:point.x, y2:point.y, ...linkedProperties(linkSource)});
    doc.shapes.push(shape);
    selection = new Set([shape.id]);
    drag = {mode:'draw', id:shape.id, start:point, moved:false};
  }
  redraw();
}

// ---------- moving the mouse ----------
function onPointerMove(event){
  if (panGesture){
    movePan(event);
    return;
  }
  if (!doc.image || (pen.tool === 'pan' && !drag)) return;
  const point = imagePoint(event);
  updatePipette(event, point);
  if (drag?.mode === 'split') DragModes.split.move(drag, point);
  else if (polygonDraft) followCursorWithPolygon(point);
  else if (!drag){ if (!spaceHeld) setCursor(hoverCursor(point)); }
  else continueDrag(point, event);
}

function continueDrag(point, event){
  if (distance(point, drag.start) > DRAG_THRESHOLD * pixelSize()) drag.moved = true;
  DragModes[drag.mode].move(drag, point, event);
}

function hoverCursor(point){
  if (nearSplitLine(point)) return 'ew-resize';
  if (isCropping()) return cropCursor(point);
  const single = singleSelected();
  const handle = single && handleAt(single, point);
  if (handle) return HANDLE_CURSORS[handle.name] || 'crosshair';
  if (pen.tool === 'select') return hitShape(point) ? 'move' : 'default';
  const hit = selection.size ? hitShape(point) : null;
  return hit && selection.has(hit.id) ? 'move' : 'crosshair';
}

// ---------- releasing the button ----------
function onPointerUp(){
  endPan();
  endDrag();
}

function endDrag(){
  if (!drag) return;
  const finished = drag;
  drag = null;
  DragModes[finished.mode].end(finished);
}

// ---------- moving the image ----------
function startPan(event){
  event.preventDefault();
  panGesture = {x:event.clientX, y:event.clientY, panX:view.panX, panY:view.panY};
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('panning');
}

function movePan(event){
  view.fitMode = null;
  view.panX = panGesture.panX + event.clientX - panGesture.x;
  view.panY = panGesture.panY + event.clientY - panGesture.y;
  applyView();
}

function endPan(){
  if (!panGesture) return;
  panGesture = null;
  stage.classList.remove('panning');
}

function setSpaceHeld(held){
  spaceHeld = held;
  stage.classList.toggle('space', held);
}

stage.addEventListener('mousedown', event => { if (event.button === 1) event.preventDefault(); });   // no autoscroll
stage.addEventListener('pointerdown', onPointerDown);
stage.addEventListener('pointermove', onPointerMove);
stage.addEventListener('pointerup', onPointerUp);
stage.addEventListener('pointercancel', onPointerUp);
stage.addEventListener('dblclick', () => { if (polygonDraft?.pts.length >= 3) finishPolygon(); });
// keep clicks on the floating bars (zoom, analysis tools …) from reaching the stage
$$('.floating').forEach(bar => bar.addEventListener('pointerdown', event => event.stopPropagation()));
