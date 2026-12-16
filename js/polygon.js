// Drawing a polygon point by point: click adds a point, clicking the first point closes it.
'use strict';

const nearFirstPoint = point =>
  !!polygonDraft && polygonDraft.pts.length >= 3 && distance(point, polygonDraft.pts[0]) <= POLYGON_CLOSE_GRAB * pixelSize();

// linkSource: a shape whose number the polygon joins (Alt at the first point), or null
function addPolygonPoint(point, linkSource = null){
  if (!polygonDraft){
    polygonDraft = {pts:[point], cursor:point, linkSource};
    setSelection([]);
    return;
  }
  if (nearFirstPoint(point)){
    finishPolygon();
    return;
  }
  const last = polygonDraft.pts[polygonDraft.pts.length - 1];
  if (distance(point, last) <= POLYGON_MIN_STEP * pixelSize()) return;      // double-click
  polygonDraft.pts.push(point);
  redraw();
}

function finishPolygon(){
  if (!polygonDraft) return;
  const corners = polygonDraft.pts;
  const linkSource = polygonDraft.linkSource && shapeById(polygonDraft.linkSource.id);
  polygonDraft = null;
  if (corners.length < 3){
    redraw();
    return;
  }
  const shape = createShape({type:'polygon', pts:corners, ...linkedProperties(linkSource)});
  if (!insideImage(shape)){
    toast(MSG_OUTSIDE);
    redraw();
    return;
  }
  doc.shapes.push(shape);
  keepGroupsTogether();                         // a polygon started with Alt joins its number
  selection = new Set([shape.id]);
  commit(`${nameOf(shape)} drawn`);
  renderNotes();
  syncPenAndNotesToSelection();
  redraw();
  updateButtonsAndInfo();
}

function cancelPolygon(){
  if (!polygonDraft) return;
  polygonDraft = null;
  redraw();
}

function removeLastPolygonPoint(){
  polygonDraft.pts.pop();
  if (!polygonDraft.pts.length) polygonDraft = null;
  redraw();
}

function followCursorWithPolygon(point){
  polygonDraft.cursor = point;
  setCursor(nearFirstPoint(point) ? 'pointer' : 'crosshair');
  redraw();
}

// the lines so far, a dashed line to the mouse and the points (the first one grows when a click would close)
function drawPolygonDraft(){
  const ctx = shapeCtx;
  const draft = polygonDraft;
  const px = pixelSize();
  const lineWidth = pen.width * unit();
  const last = draft.pts[draft.pts.length - 1];
  ctx.save();
  ctx.strokeStyle = pen.color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(draft.pts[0].x, draft.pts[0].y);
  for (const point of draft.pts.slice(1)) ctx.lineTo(point.x, point.y);
  ctx.stroke();

  ctx.setLineDash(POLYGON_DRAFT.dash.map(length => length * px));
  ctx.lineWidth = Math.max(POLYGON_DRAFT.previewMinWidth * px, lineWidth * POLYGON_DRAFT.previewWidthShare);
  ctx.beginPath();
  ctx.moveTo(last.x, last.y);
  ctx.lineTo(draft.cursor.x, draft.cursor.y);
  ctx.stroke();
  ctx.setLineDash([]);

  const closing = nearFirstPoint(draft.cursor);
  draft.pts.forEach((point, index) => {
    const isFirst = index === 0;
    const radius = isFirst ? (closing ? POLYGON_DRAFT.firstPointClosing : POLYGON_DRAFT.firstPoint) : POLYGON_DRAFT.point;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius * px, 0, Math.PI * 2);
    ctx.fillStyle = isFirst ? SELECTION_COLOR : WHITE;
    ctx.fill();
    ctx.lineWidth = POLYGON_DRAFT.pointOutline * px;
    ctx.strokeStyle = BLACK;
    ctx.stroke();
  });
  ctx.restore();
}
