// Which shape or handle is under the mouse.
'use strict';

// the topmost shape whose line or number is at the point
function hitShape(point){
  const numbers = shapeNumbers();
  for (const shape of [...doc.shapes].reverse()){
    if (numbers.has(shape.id) && hitsLabel(shape, numbers.get(shape.id), point)) return shape;
    const tolerance = HIT_TOLERANCE * pixelSize() + shape.w * unit() / 2;
    if (ShapeTypes[shape.type].hit(shape, point, tolerance)) return shape;
  }
  return null;
}

function hitsLabel(shape, number, point){
  const label = labelGeometry(imageTarget(), shape, number);
  const slack = LABEL_HIT_SLACK * pixelSize();
  return pointInEdges(point, {
    left:label.x - slack,
    top:label.top - slack,
    right:label.x + label.textWidth + slack,
    bottom:label.top + label.fontSize + slack,
  });
}

function handleAt(shape, point){
  const reach = HANDLE_GRAB * pixelSize();
  const near = handle => Math.abs(point.x - handle.x) <= reach && Math.abs(point.y - handle.y) <= reach;
  return ShapeTypes[shape.type].handles(shape).find(near) || null;
}
