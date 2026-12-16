// Everything that differs between rectangle, ellipse, arrow, polygon and freehand:
//   draw(ctx, shape, unit)        outline(shape) → {pts, closed}        hit(shape, point, tolerance)
//   handles(shape) → [{name, x, y}]
//   corner(shape, sx, sy) → where the number sits (sx, sy = ±1); arrows use labelSpots instead
'use strict';

function boxHandles(shape){
  const b = boundsOf(shape);
  const right = b.x + b.w;
  const bottom = b.y + b.h;
  const middleX = b.x + b.w / 2;
  const middleY = b.y + b.h / 2;
  return [
    {name:'nw', x:b.x,     y:b.y},     {name:'n', x:middleX, y:b.y},
    {name:'ne', x:right,   y:b.y},     {name:'e', x:right,   y:middleY},
    {name:'se', x:right,   y:bottom},  {name:'s', x:middleX, y:bottom},
    {name:'sw', x:b.x,     y:bottom},  {name:'w', x:b.x,     y:middleY},
  ];
}

const ShapeTypes = {
  rect: {
    name:'Rectangle',
    numbered:true,
    draw(ctx, shape){
      const b = boundsOf(shape);
      ctx.lineJoin = 'miter';
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    },
    outline(shape){
      const b = boundsOf(shape);
      const right = b.x + b.w;
      const bottom = b.y + b.h;
      return {pts:[{x:b.x, y:b.y}, {x:right, y:b.y}, {x:right, y:bottom}, {x:b.x, y:bottom}], closed:true};
    },
    hit(shape, point, tolerance){
      const b = boundsOf(shape);
      return pointInEdges(point, {left:b.x - tolerance, top:b.y - tolerance, right:b.x + b.w + tolerance, bottom:b.y + b.h + tolerance});
    },
    handles: boxHandles,
    corner(shape, sx, sy){
      const b = boundsOf(shape);
      return {x:sx > 0 ? b.x + b.w : b.x, y:sy < 0 ? b.y : b.y + b.h};
    },
  },

  ellipse: {
    name:'Ellipse',
    numbered:true,
    draw(ctx, shape){
      const b = boundsOf(shape);
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w / 2, .5), Math.max(b.h / 2, .5), 0, 0, Math.PI * 2);
      ctx.stroke();
    },
    outline(shape){
      const b = boundsOf(shape);
      const pts = [];
      for (let i = 0; i < ELLIPSE_SEGMENTS; i++){
        const angle = i / ELLIPSE_SEGMENTS * Math.PI * 2;
        pts.push({x:b.x + b.w / 2 + Math.cos(angle) * b.w / 2, y:b.y + b.h / 2 + Math.sin(angle) * b.h / 2});
      }
      return {pts, closed:true};
    },
    hit(shape, point, tolerance){
      const b = boundsOf(shape);
      const nx = (point.x - b.x - b.w / 2) / (b.w / 2 + tolerance);
      const ny = (point.y - b.y - b.h / 2) / (b.h / 2 + tolerance);
      return nx*nx + ny*ny <= 1;
    },
    handles: boxHandles,
    corner(shape, sx, sy){            // the point on the outline at 45°
      const b = boundsOf(shape);
      return {x:b.x + b.w / 2 + sx * (b.w / 2) * Math.SQRT1_2, y:b.y + b.h / 2 + sy * (b.h / 2) * Math.SQRT1_2};
    },
  },

  arrow: {
    name:'Arrow',
    numbered:true,
    draw(ctx, shape, unit){
      const angle = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1);
      const length = Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1);
      const head = Math.min(length * ARROW_HEAD.maxShareOfLength, Math.max(shape.w * unit * ARROW_HEAD.perLineWidth, ARROW_HEAD.min * unit));
      const headPoint = side => ({
        x:shape.x2 - head * Math.cos(angle + side * ARROW_HEAD.spread),
        y:shape.y2 - head * Math.sin(angle + side * ARROW_HEAD.spread),
      });
      const left = headPoint(-1);
      const right = headPoint(1);
      ctx.beginPath();
      ctx.moveTo(shape.x1, shape.y1);
      ctx.lineTo(shape.x2, shape.y2);
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(shape.x2, shape.y2);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
    },
    outline: shape => ({pts:[{x:shape.x1, y:shape.y1}, {x:shape.x2, y:shape.y2}], closed:false}),
    hit: (shape, point, tolerance) => distanceToSegment(point, {x:shape.x1, y:shape.y1}, {x:shape.x2, y:shape.y2}) <= tolerance,
    handles: shape => [{name:'start', x:shape.x1, y:shape.y1}, {name:'tip', x:shape.x2, y:shape.y2}],
    // the number sits at the start (tail) of the arrow: behind it, or beside it
    labelSpots(shape, text){
      const length = Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1) || 1;
      const along = {x:(shape.x2 - shape.x1) / length, y:(shape.y2 - shape.y1) / length};
      const across = {x:-along.y, y:along.x};
      const reach = direction => Math.abs(direction.x) * text.width / 2 + Math.abs(direction.y) * text.height / 2
                                 + text.gap + LABEL.arrowExtraGap * text.unit;
      const back = reach(along);
      const side = reach(across);
      return [
        {cx:shape.x1 - along.x * back,  cy:shape.y1 - along.y * back},
        {cx:shape.x1 + across.x * side, cy:shape.y1 + across.y * side},
        {cx:shape.x1 - across.x * side, cy:shape.y1 - across.y * side},
      ];
    },
  },

  polygon: {
    name:'Polygon',
    numbered:true,
    draw(ctx, shape){
      ctx.beginPath();
      ctx.moveTo(shape.pts[0].x, shape.pts[0].y);
      for (const point of shape.pts.slice(1)) ctx.lineTo(point.x, point.y);
      ctx.closePath();
      ctx.stroke();
    },
    outline: shape => ({pts:shape.pts, closed:true}),
    hit: (shape, point, tolerance) => pointInPolygon(point, shape.pts) || nearOutline(point, {pts:shape.pts, closed:true}, tolerance),
    handles: shape => shape.pts.map((point, index) => ({name:'corner', index, x:point.x, y:point.y})),
    corner(shape, sx, sy){            // the corner furthest in that direction
      const reach = point => sx * point.x + sy * point.y;
      return shape.pts.reduce((best, point) => reach(point) > reach(best) ? point : best);
    },
  },

  free: {
    name:'Freehand',
    numbered:false,                   // freehand strokes have no number and no note
    draw(ctx, shape){
      const pts = shape.pts;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      if (pts.length < 3){
        for (const point of pts.slice(1)) ctx.lineTo(point.x, point.y);
      } else {
        for (let i = 1; i < pts.length - 1; i++){   // smooth curve through the middles of the segments
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
        }
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      }
      ctx.stroke();
    },
    outline: shape => ({pts:shape.pts, closed:false}),
    hit: (shape, point, tolerance) => nearOutline(point, {pts:shape.pts, closed:false}, tolerance),
    handles: () => [],
  },
};

const HANDLE_CURSORS = {
  nw:'nwse-resize', se:'nwse-resize', ne:'nesw-resize', sw:'nesw-resize',
  n:'ns-resize', s:'ns-resize', e:'ew-resize', w:'ew-resize',
  start:'crosshair', tip:'crosshair',
};
