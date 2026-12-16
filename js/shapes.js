// Working with shapes: create, clone, numbers and names, visibility, moving and resizing.
'use strict';

const shapeById = id => doc.shapes.find(shape => shape.id === id);
const cloneShape = shape => shape.pts ? {...shape, pts:shape.pts.map(point => ({...point}))} : {...shape};
const cloneShapes = shapes => shapes.map(cloneShape);
const createShape = properties => ({id:nextShapeId++, color:pen.color, w:pen.width, note:'', ...properties});

function removeShape(shape){
  doc.shapes = doc.shapes.filter(other => other !== shape);
}
function restoreShape(original){
  const index = doc.shapes.findIndex(shape => shape.id === original.id);
  if (index >= 0) doc.shapes[index] = cloneShape(original);
}

// --- numbers and names ---
// Linked shapes (G) share one group: one number, one colour and one note, kept equal on every member.
// A shape without a group field is a group of its own.
const isNumbered = shape => ShapeTypes[shape.type].numbered;
const groupOf = shape => shape.group ?? shape.id;
const groupMembers = shape => doc.shapes.filter(other => isNumbered(other) && groupOf(other) === groupOf(shape));
const setGroupNote = (shape, text) => groupMembers(shape).forEach(member => { member.note = text; });

// one shape per number – the first member of each group – in number order
function numberedShapes(){
  const seen = new Set();
  return doc.shapes.filter(shape => {
    if (!isNumbered(shape) || seen.has(groupOf(shape))) return false;
    seen.add(groupOf(shape));
    return true;
  });
}

// the number of every numbered shape, by shape id
function shapeNumbers(){
  const numberOfGroup = new Map(numberedShapes().map((shape, index) => [groupOf(shape), index + 1]));
  return new Map(doc.shapes.filter(isNumbered).map(shape => [shape.id, numberOfGroup.get(groupOf(shape))]));
}
const numberOf = id => shapeNumbers().get(id) ?? 0;

// the shapes plus every other member of their groups, in drawing order
function withGroupMembers(shapes){
  const ids = new Set(shapes.map(shape => shape.id));
  const groups = new Set(shapes.filter(isNumbered).map(groupOf));
  return doc.shapes.filter(shape => ids.has(shape.id) || (isNumbered(shape) && groups.has(groupOf(shape))));
}

// put the numbered shapes in this order; freehand strokes keep their place
function setNumberedOrder(order){
  let next = 0;
  doc.shapes = doc.shapes.map(shape => isNumbered(shape) ? order[next++] : shape);
}

// Linked shapes sit next to each other in that order, so deleting one never changes their number.
const keepGroupsTogether = () => setNumberedOrder(numberedShapes().flatMap(groupMembers));
const typeName = shape => ShapeTypes[shape.type].name;
const nameOf = shape => isNumbered(shape) ? `${typeName(shape)} #${numberOf(shape.id)}` : typeName(shape);
const shortNameOf = shape => isNumbered(shape) ? '#' + numberOf(shape.id) : typeName(shape).toLowerCase();
// for history entries: "Rectangle #2" for one shape, "#2, #3, freehand" for several
// (linked shapes share a number, so it is named once)
function shapesLabel(shapes){
  if (shapes.length === 1) return nameOf(shapes[0]);
  const labels = shapes.map(shortNameOf);
  return labels.filter((label, index) => !isNumbered(shapes[index]) || labels.indexOf(label) === index).join(', ');
}

// --- visibility ---
const outlineOf = shape => ShapeTypes[shape.type].outline(shape);

// Is any part of the shape's line on the image? (the number alone does not count)
function insideImage(shape){
  const pad = shape.w * unit() / 2;
  const image = {left:-pad, top:-pad, right:imageCanvas.width + pad, bottom:imageCanvas.height + pad};
  const outline = outlineOf(shape);
  if (outline.pts.length === 1) return pointInEdges(outline.pts[0], image);
  return segmentsOf(outline).some(([a, b]) => clipSegment(a, b, image) !== null);
}

// share (0 … 1) of the shape's line inside the rectangle
function shareInRect(shape, rect){
  const edges = edgesOf(rect);
  const outline = outlineOf(shape);
  let total = 0;
  let inside = 0;
  for (const [a, b] of segmentsOf(outline)){
    total += distance(a, b);
    inside += segmentLengthInside(a, b, edges);
  }
  if (!total) return pointInEdges(outline.pts[0], edges) ? 1 : 0;
  return inside / total;
}
const shapesInRect = rect => doc.shapes.filter(shape => shareInRect(shape, rect) >= MARQUEE_MIN_SHARE);

// --- moving and resizing ---
// rectangles / ellipses: store the corners as top-left (x1, y1) and bottom-right (x2, y2)
function normalize(shape){
  if (shape.type !== 'rect' && shape.type !== 'ellipse') return;
  const b = boundsOf(shape);
  shape.x1 = b.x;
  shape.y1 = b.y;
  shape.x2 = b.x + b.w;
  shape.y2 = b.y + b.h;
}

// put the shape at its original position plus offset {x, y}
function moveShape(shape, original, offset){
  if (original.pts){
    shape.pts = original.pts.map(point => ({x:point.x + offset.x, y:point.y + offset.y}));
    return;
  }
  shape.x1 = original.x1 + offset.x;
  shape.y1 = original.y1 + offset.y;
  shape.x2 = original.x2 + offset.x;
  shape.y2 = original.y2 + offset.y;
}

// move the grabbed handle (drag.handle) of the shape to the point
function moveHandle(shape, drag, point){
  const {handle, original} = drag;
  if (handle.name === 'corner'){ shape.pts[handle.index] = {x:point.x, y:point.y}; return; }   // polygon
  if (handle.name === 'start'){ shape.x1 = point.x; shape.y1 = point.y; return; }               // arrow
  if (handle.name === 'tip'){ shape.x2 = point.x; shape.y2 = point.y; return; }
  // box handles: nw, n, ne, e, se, s, sw, w move the edges named by their letters
  shape.x1 = handle.name.includes('w') ? point.x : original.x1;
  shape.x2 = handle.name.includes('e') ? point.x : original.x2;
  shape.y1 = handle.name.includes('n') ? point.y : original.y1;
  shape.y2 = handle.name.includes('s') ? point.y : original.y2;
}

// Shift while drawing: arrows snap to 45° steps, rectangles / ellipses become squares / circles
function constrainedEnd(shape, point){
  const dx = point.x - shape.x1;
  const dy = point.y - shape.y1;
  if (shape.type === 'arrow'){
    const step = Math.PI / 4;
    const angle = Math.round(Math.atan2(dy, dx) / step) * step;
    const length = Math.hypot(dx, dy);
    return {x:shape.x1 + length * Math.cos(angle), y:shape.y1 + length * Math.sin(angle)};
  }
  const size = Math.max(Math.abs(dx), Math.abs(dy));
  return {x:shape.x1 + Math.sign(dx || 1) * size, y:shape.y1 + Math.sign(dy || 1) * size};
}
