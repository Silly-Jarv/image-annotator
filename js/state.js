// The changing state of the app (document, pen, selection, view, gestures) and the canvases.
'use strict';

// The document: image and shapes. Each change is stored as a step in the undo history.
const doc = {image:null, fileName:'', fileHandle:null, shapes:[]};
// tool, colour and line width for the next shape
const pen = {tool:'rect', color:COLORS[0].value, width:4};
let selection = new Set();          // ids of the selected shapes
let nextShapeId = 1;
const undoHistory = {entries:[], index:-1, savedIndex:0};
// fitMode: 'normal' = fit but at most 100 %, 'window' = fill the window, null = zoomed by hand
const view = {zoom:1, fitMode:'normal', panX:0, panY:0, inverted:false, analysisTool:null, splitPos:0.5};

// mouse gestures in progress
let drag = null;                    // {mode, start, moved, …} – see DragModes
let polygonDraft = null;            // polygon being drawn: {pts:[…], cursor:{x, y}, linkSource}
let panGesture = null;              // {x, y, panX, panY} while the image is being moved
let spaceHeld = false;
let crop = null;                    // "Save (selection)" is on: {area} – null, or a rectangle (see crop.js)

const stage = $('#stage');
const zoomLabel = $('#zoomLabel');
// the image itself (image coordinates = canvas pixels)
const imageCanvas = $('#imageCanvas');
const imageCtx = imageCanvas.getContext('2d');
// Layer over the whole stage for shapes, numbers and editing aids: shapes stay
// visible beyond the image while editing (saving / copying uses only the image area).
const shapeLayer = $('#shapeLayer');
const shapeCtx = shapeLayer.getContext('2d');
