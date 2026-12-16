// Pure geometry: bounds, distances, point-in-polygon, clipping segments to rectangles.
// Rectangles come in two forms: {x, y, w, h} and edges {left, top, right, bottom}.
'use strict';

const edgesOf = rect => ({left:rect.x, top:rect.y, right:rect.x + rect.w, bottom:rect.y + rect.h});

function boundsOfPoints(points){
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const point of points){
    left = Math.min(left, point.x);
    top = Math.min(top, point.y);
    right = Math.max(right, point.x);
    bottom = Math.max(bottom, point.y);
  }
  return {x:left, y:top, w:right - left, h:bottom - top};
}

function boundsOf(shape){
  if (shape.pts) return boundsOfPoints(shape.pts);
  return {
    x:Math.min(shape.x1, shape.x2),
    y:Math.min(shape.y1, shape.y2),
    w:Math.abs(shape.x2 - shape.x1),
    h:Math.abs(shape.y2 - shape.y1),
  };
}

const pointInEdges = (point, edges) =>
  point.x >= edges.left && point.x <= edges.right && point.y >= edges.top && point.y <= edges.bottom;

function distanceToSegment(point, a, b){
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx*dx + dy*dy;
  const t = lengthSquared ? clamp(((point.x - a.x)*dx + (point.y - a.y)*dy) / lengthSquared, 0, 1) : 0;
  return Math.hypot(point.x - (a.x + t*dx), point.y - (a.y + t*dy));
}

function pointInPolygon(point, corners){
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++){
    const a = corners[i];
    const b = corners[j];
    const crossesRow = (a.y > point.y) !== (b.y > point.y);
    if (crossesRow && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

// the segments [a, b] of an outline {pts, closed}
function segmentsOf(outline){
  const {pts, closed} = outline;
  const segments = [];
  for (let i = 1; i < pts.length; i++) segments.push([pts[i - 1], pts[i]]);
  if (closed && pts.length > 2) segments.push([pts[pts.length - 1], pts[0]]);
  return segments;
}

function nearOutline(point, outline, tolerance){
  if (outline.pts.length === 1) return distance(point, outline.pts[0]) <= tolerance;
  return segmentsOf(outline).some(([a, b]) => distanceToSegment(point, a, b) <= tolerance);
}

// Part of the segment a→b inside the edges, as [t0, t1] (0 = a, 1 = b), or null (Liang–Barsky)
function clipSegment(a, b, edges){
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const directions = [-dx, dx, -dy, dy];
  const room = [a.x - edges.left, edges.right - a.x, a.y - edges.top, edges.bottom - a.y];
  let t0 = 0;
  let t1 = 1;
  for (let i = 0; i < 4; i++){
    if (directions[i] === 0){
      if (room[i] < 0) return null;            // parallel to this edge and outside of it
      continue;
    }
    const t = room[i] / directions[i];
    if (directions[i] < 0){
      if (t > t1) return null;
      t0 = Math.max(t0, t);
    } else {
      if (t < t0) return null;
      t1 = Math.min(t1, t);
    }
  }
  return [t0, t1];
}

function segmentLengthInside(a, b, edges){
  const part = clipSegment(a, b, edges);
  return part ? Math.max(0, part[1] - part[0]) * distance(a, b) : 0;
}
