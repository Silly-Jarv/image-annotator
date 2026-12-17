// Fixed settings: colours, tools, zoom steps and all named limits, sizes and distances.
'use strict';

const COLORS = [
  {name:'Red',   value:'#ff2b2b'},
  {name:'Green', value:'#1fc94b'},
  {name:'Blue',  value:'#2f7bff'},
  {name:'White', value:'#ffffff'},
  {name:'Black', value:'#000000'},
];
const WHITE = '#ffffff';
const BLACK = '#000000';
const SELECTION_COLOR = cssVariable('--accent');   // accent colour, set in css/image-annotator.css
const FONT = '"Segoe UI",Ubuntu,Arial,sans-serif';

// Drawing tools in the bottom bar. id = data-tool in the HTML, name = heading in the help list.
const TOOLS = [
  {id:'pan',     name:'Hand',             keys:['m']},
  {id:'select',  name:'Select / move',    keys:['v']},
  {id:'rect',    name:'Rectangle',        keys:['r']},
  {id:'arrow',   name:'Arrow',            keys:['a']},
  {id:'ellipse', name:'Circle / ellipse', keys:['e', 'c']},
  {id:'polygon', name:'Polygon',          keys:['p']},
  {id:'free',    name:'Freehand',         keys:['d']},
];
const ZOOM_STEPS = [.05, .1, .15, .2, .25, .33, .5, .67, .75, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6, 8];

// --- limits and times ---
const HISTORY_LIMIT  = 400;     // undo steps kept
const TOAST_DURATION = 2600;    // ms
const KEY_HINT_DELAY = 1000;    // ms hovering "?" before the key badges appear

// --- view ---
const FIT_PADDING         = 24;      // px around the image when it is fitted into the window
const PAN_OVERSHOOT       = 0.2;     // the image may be moved this share of its size beyond the view
const PAN_STEP            = 60;      // px per arrow key press
const PAN_STEP_FAST       = 200;     // … with Shift
const PIXELATED_FROM_ZOOM = 1.001;   // above 100 % real pixels are shown, without smoothing

// --- mouse distances, in screen pixels (the same at every zoom) ---
const DRAG_THRESHOLD     = 3;      // a press becomes a drag after moving this far
const HANDLE_SIZE        = 5;      // half the side of a resize handle
const HANDLE_GRAB        = 9;      // how close the mouse must be to grab a handle
const SPLIT_GRAB         = 10;     // … to grab the before/after line
const POLYGON_CLOSE_GRAB = 10;     // … to the first polygon point to close the polygon
const POLYGON_MIN_STEP   = 3;      // closer polygon points are ignored (double-click)
const FREEHAND_MIN_STEP  = 1.5;    // distance between recorded freehand points
const HIT_TOLERANCE      = 6;      // a click this close to a line hits the shape
const LABEL_HIT_SLACK    = 4;      // … this close to a number hits the shape

// --- look of the editing aids, in screen pixels ---
const SELECTION_FRAME = {lineWidth:1.5, dash:[5, 4], gap:3};
const MARQUEE         = {lineWidth:1.2, dash:[6, 4], fill:withAlpha(SELECTION_COLOR, 0.12)};
const POLYGON_DRAFT   = {dash:[6, 4], previewWidthShare:0.6, previewMinWidth:1.5,
                         firstPoint:6, firstPointClosing:9, point:3.5, pointOutline:1.2};
const SPLIT_LINE      = {shadowWidth:4, shadowColor:'rgba(0,0,0,.6)', width:2, gripRadius:13, gripOutline:2,
                         gripArrow:{inner:3, outer:8, halfHeight:5},
                         caption:{fontSize:12, padding:5, top:8, height:18, distance:10, background:'rgba(0,0,0,.7)'}};

// --- shapes and numbers, in image units (see unit()) ---
const ARROW_HEAD = {maxShareOfLength:0.6, perLineWidth:3.5, min:16, spread:Math.PI / 7};
const LABEL = {
  fontSize:28,                         // the same for every number
  gap:3, arrowExtraGap:2,              // distance to the shape
  borderMargin:6,                      // distance to the image border
  inkTop:0.15, inkBottom:0.85,         // the digits cover this part of the font size …
  inkHeight:0.8,                       // … so they are this high
  outlineShare:0.2, outlineMin:3,      // contrasting outline around the digits
  searchStep:0.5, searchRadius:8,      // no free spot next to the shape: search around it (× font size)
};
const ELLIPSE_SEGMENTS  = 72;      // an ellipse is checked as a polygon with this many corners
const MARQUEE_MIN_SHARE = 0.25;    // share of a shape's line that must lie inside the selection rectangle

// --- analysis tools ---
const LUMINANCE    = {r:0.2126, g:0.7152, b:0.0722};
const HIGHPASS     = {radiusDivisor:500, minRadius:2, gain:4};
const EDGE_GAIN    = 0.6;
const JPEG_QUALITY = 0.92;
const ELA_AMPLIFY  = 20;           // Error Level Analysis: differences are multiplied by this

// --- export: notes panel right of the image (sizes relative to its font size) ---
const NOTES_PANEL = {
  minWidth:320, shareOfImage:0.35, minFontSize:16, widthPerFontSize:20,
  lineHeight:1.35, padding:1.2, badge:1.7, textGap:0.7, badgeFont:0.95, badgeOutline:0.1,
  background:'#f6f7f9', divider:'#d5d8dd', text:'#1b1c1f', badgeBorder:'#333',
};

// --- "Save (selection)": darkening, saved margin (image pixels), which shapes are saved ---
const CROP = {
  dimColor:'rgba(0,0,0,.25)',          // over the image outside the area (black, 75 % transparent)
  marginShare:0.1, marginMin:10, marginMax:50,   // margin around the area: 10 % of its size, 10 … 50 px
  minShapeShare:0.75,                  // share of a shape's line that must lie in the saved part
  fileSuffix:'_selection',
};

// --- floating elements, in screen pixels ---
const POPUP_MARGIN        = 8;     // distance to the window / stage border
const SELECTION_POPUP_GAP = 12;    // distance of the selection menu to the shapes
const COLOR_POPUP_SHIFT   = 7;     // the colour menu starts a little above the number
const SNIPPET_POPUP_GAP   = 4;
const PIPETTE_TIP_OFFSET  = 18;
const KEY_HINT = {sideGap:13, aboveGap:9, bottomRowGap:17, topZone:26};

const MSG_OUTSIDE    = 'Shape is completely outside the image – ignored.';
const MSG_MOVED_BACK = 'Shape would no longer be visible – moved back.';
const MSG_LINK_NEEDS_TWO    = 'Select shapes with at least two different numbers to link them.';
const MSG_NOTHING_TO_UNLINK = 'None of the selected shapes shares its number.';
const NOTE_BLOCK_SEPARATOR  = '\n\n';       // between the joined notes of linked numbers
