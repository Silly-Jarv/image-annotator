// The coloured numbers next to the shapes: where they go and how they are drawn.
//
// A drawing target describes where shapes are drawn:
//   {ctx, unit, width, height (of the image), mirrorText (view is flipped by CSS),
//    obstacles (the shapes a number must keep clear of), area {x, y, w, h} (only when a part is saved)}
'use strict';

const imageTarget = () =>
  ({ctx:imageCtx, unit:unit(), width:imageCanvas.width, height:imageCanvas.height, mirrorText:false, obstacles:doc.shapes});

const CORNERS = [[1, -1], [-1, -1], [1, 1], [-1, 1]];   // top-right, top-left, bottom-right, bottom-left

// possible centres for the number, all outside the shape, in order of preference
function labelSpots(shape, text){
  const type = ShapeTypes[shape.type];
  if (type.labelSpots) return type.labelSpots(shape, text);
  const diagonalGap = text.gap * Math.SQRT1_2;
  return CORNERS.map(([sx, sy]) => {
    const corner = type.corner(shape, sx, sy);
    return {cx:corner.x + sx * (diagonalGap + text.width / 2), cy:corner.y + sy * (diagonalGap + text.height / 2)};
  });
}

// Position of a shape's number: the first spot next to the shape that is on the image (or the saved part)
// and free – touching no line, inside no shape. Otherwise the nearest free spot around it;
// only when there is none, the first spot that fits.
function labelGeometry(target, shape, number){
  const {ctx, unit} = target;
  const fontSize = Math.round(LABEL.fontSize * unit);
  ctx.font = `700 ${fontSize}px ${FONT}`;
  const text = {
    width:ctx.measureText(String(number)).width,
    height:fontSize * LABEL.inkHeight,
    gap:shape.w * unit / 2 + LABEL.gap * unit,
    unit,
    fontSize,
  };
  const spotsAround = around => labelSpots(around, text).map(spot => ({x:spot.cx - text.width / 2, top:spot.cy - fontSize / 2}));
  const spots = spotsAround(shape);
  const area = target.area || {x:0, y:0, w:target.width, h:target.height};
  const fits = spot => labelFits(spot, area, text);
  const isFree = spot => fits(spot) && labelIsFree(spot, text, target.obstacles);
  const spot = spots.find(isFree)
    || spotsAround(visiblePart(shape, area)).find(isFree)
    || nearestFreeSpot(spots[0], area, text, target.obstacles)
    || spots.find(fits)
    || pushInto(spots[0], area, text);
  return {x:spot.x, top:spot.top, textWidth:text.width, fontSize};
}

// the edges a number's top-left corner must stay within, to be fully inside the area
function labelLimits(area, text){
  const margin = LABEL.borderMargin * text.unit;
  return {
    left:area.x + margin,
    right:area.x + area.w - text.width - margin,
    top:area.y + margin - text.fontSize * LABEL.inkTop,
    bottom:area.y + area.h - text.fontSize * LABEL.inkBottom - margin,
  };
}

const labelFits = (spot, area, text) => pointInEdges({x:spot.x, y:spot.top}, labelLimits(area, text));

// nothing fits (very large shape): the spot is pushed inside the area
function pushInto(spot, area, text){
  const limits = labelLimits(area, text);
  return {x:clamp(spot.x, limits.left, limits.right), top:clamp(spot.top, limits.top, limits.bottom)};
}

// the part of the shape's bounding box inside the area, as a rectangle to put the number next to
function visiblePart(shape, area){
  const bounds = edgesOf(boundsOf(shape));
  const inside = edgesOf(area);
  const left = Math.max(bounds.left, inside.left);
  const top = Math.max(bounds.top, inside.top);
  const right = Math.min(bounds.right, inside.right);
  const bottom = Math.min(bounds.bottom, inside.bottom);
  if (right < left || bottom < top) return shape;
  return {type:'rect', x1:left, y1:top, x2:right, y2:bottom, w:shape.w};
}

// A number is free when it touches no line and does not sit inside a closed shape.
function labelIsFree(spot, text, shapes){
  const label = {left:spot.x, top:spot.top, right:spot.x + text.width, bottom:spot.top + text.fontSize};
  const centre = {x:(label.left + label.right) / 2, y:(label.top + label.bottom) / 2};
  return !shapes.some(shape => {
    const pad = shape.w * text.unit / 2;
    const padded = {left:label.left - pad, top:label.top - pad, right:label.right + pad, bottom:label.bottom + pad};
    const bounds = edgesOf(boundsOf(shape));
    const apart = padded.right < bounds.left || padded.left > bounds.right || padded.bottom < bounds.top || padded.top > bounds.bottom;
    if (apart) return false;                    // quick check before looking at the lines
    const outline = outlineOf(shape);
    return segmentsOf(outline).some(([a, b]) => clipSegment(a, b, padded) !== null)
      || (outline.closed && pointInPolygon(centre, outline.pts));
  });
}

// no spot next to the shape is free: the free spot nearest to the preferred one, within a search radius
function nearestFreeSpot(preferred, area, text, shapes){
  const step = text.fontSize * LABEL.searchStep;
  return searchOffsets().map(offset => ({x:preferred.x + offset.x * step, top:preferred.top + offset.y * step}))
    .find(spot => labelFits(spot, area, text) && labelIsFree(spot, text, shapes)) || null;
}

// grid steps around the preferred spot, nearest first (computed once)
let searchOffsetsCache = null;
function searchOffsets(){
  if (searchOffsetsCache) return searchOffsetsCache;
  const rings = Math.ceil(LABEL.searchRadius / LABEL.searchStep);
  const offsets = [];
  for (let y = -rings; y <= rings; y++){
    for (let x = -rings; x <= rings; x++) offsets.push({x, y});
  }
  searchOffsetsCache = offsets.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  return searchOffsetsCache;
}

function drawLabel(target, shape, number){
  const {ctx} = target;
  const label = labelGeometry(target, shape, number);
  const text = String(number);
  const middleY = label.top + label.fontSize / 2;
  ctx.save();
  if (target.mirrorText){                       // the view is mirrored by CSS → mirror the text back
    const centre = label.x + label.textWidth / 2;
    ctx.translate(centre, 0);
    ctx.scale(-1, 1);
    ctx.translate(-centre, 0);
  }
  ctx.font = `700 ${label.fontSize}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(LABEL.outlineMin, label.fontSize * LABEL.outlineShare);
  ctx.strokeStyle = shape.color === BLACK ? WHITE : BLACK;
  ctx.strokeText(text, label.x, middleY);
  ctx.fillStyle = shape.color;
  ctx.fillText(text, label.x, middleY);
  ctx.restore();
}

function drawShape(target, shape){
  const {ctx, unit} = target;
  ctx.save();
  ctx.strokeStyle = shape.color;
  ctx.lineWidth = shape.w * unit;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ShapeTypes[shape.type].draw(ctx, shape, unit);
  ctx.restore();
}

const drawAllShapes = target => drawShapes(target, doc.shapes);

function drawShapes(target, shapes){
  const numbers = shapeNumbers();
  for (const shape of shapes){
    drawShape(target, shape);
    if (numbers.has(shape.id)) drawLabel(target, shape, numbers.get(shape.id));
  }
}
