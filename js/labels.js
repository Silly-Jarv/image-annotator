// The coloured numbers next to the shapes: where they go and how they are drawn.
//
// A drawing target describes where shapes are drawn:
//   {ctx, unit, width, height (of the image), mirrorText (view is flipped by CSS)}
'use strict';

const imageTarget = () => ({ctx:imageCtx, unit:unit(), width:imageCanvas.width, height:imageCanvas.height, mirrorText:false});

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

// Position of a shape's number. The first spot that fits on the image wins, so the number
// flips to another side when its preferred spot is too close to the image border.
function labelGeometry(target, shape, number){
  const {ctx, unit, width, height} = target;
  const fontSize = Math.round((LABEL.fontBase + shape.w * LABEL.fontPerLineWidth) * unit);
  ctx.font = `700 ${fontSize}px ${FONT}`;
  const text = {
    width:ctx.measureText(String(number)).width,
    height:fontSize * LABEL.inkHeight,
    gap:shape.w * unit / 2 + LABEL.gap * unit,
    unit,
  };
  const margin = LABEL.borderMargin * unit;
  const minTop = margin - fontSize * LABEL.inkTop;
  const maxTop = height - fontSize * LABEL.inkBottom - margin;
  const fits = spot => spot.x >= margin && spot.x + text.width <= width - margin && spot.top >= minTop && spot.top <= maxTop;
  const spots = labelSpots(shape, text).map(spot => ({x:spot.cx - text.width / 2, top:spot.cy - fontSize / 2}));
  // nothing fits (very large shape): keep the preferred spot, pushed inside the image
  const pushedInside = {x:clamp(spots[0].x, margin, width - text.width - margin), top:clamp(spots[0].top, minTop, maxTop)};
  const spot = spots.find(fits) || pushedInside;
  return {x:spot.x, top:spot.top, textWidth:text.width, fontSize};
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

function drawAllShapes(target){
  const numbers = shapeNumbers();
  for (const shape of doc.shapes){
    drawShape(target, shape);
    if (numbers.has(shape.id)) drawLabel(target, shape, numbers.get(shape.id));
  }
}
