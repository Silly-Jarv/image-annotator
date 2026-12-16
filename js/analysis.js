// Analysis tools on the right edge (only one active at a time):
// flip, greyscale, high-pass, edges, Error Level Analysis (with before/after line), colour picker.
'use strict';

// title = tooltip, help = text in the command list
const ANALYSIS_TOOLS = [
  {id:'flip',     icon:'icon_flip_h',    key:'h', title:'Flip horizontally'},
  {id:'gray',     icon:'icon_grayscale', key:'b', title:'Greyscale / luminance only'},
  {id:'highpass', icon:'icon_highpass',  key:'s', title:'High-pass / sharpness map'},
  {id:'edges',    icon:'icon_edges',     key:'k', title:'Edge view'},
  {id:'ela',      icon:'icon_ela',       key:'x', title:'Error Level Analysis',
   help:'Error Level Analysis (drag the line to compare)', beforeAfter:true},
  {id:'pipette',  icon:'icon_pipette',   key:'i', title:'Colour picker – shows the colour value under the mouse',
   help:'Colour picker'},
];
const analysisToolById = id => ANALYSIS_TOOLS.find(tool => tool.id === id);

const analysisBar = $('#analysisBar');
for (const tool of ANALYSIS_TOOLS){
  // "{key}" in a title is replaced by the shortcut (see keyboard.js)
  const button = create('button', {title:`${tool.title} {key}`, innerHTML:Icons[tool.icon]});
  button.dataset.tool = tool.id;
  button.dataset.icon = tool.icon;
  button.onclick = () => toggleAnalysisTool(tool.id);
  analysisBar.appendChild(button);
}

// clicking the active tool switches it off
function toggleAnalysisTool(id){
  setAnalysisTool(view.analysisTool === id ? null : id);
}

// id = null switches the analysis off
function setAnalysisTool(id){
  view.analysisTool = id;
  analysisBar.querySelectorAll('button').forEach(button => button.classList.toggle('on', button.dataset.tool === id));
  imageCanvas.style.transform = id === 'flip' ? 'scaleX(-1)' : '';
  if (id !== 'pipette') pipetteTip.style.display = 'none';
  if (FILTERS[id] && doc.image && !filterResult(id)) toast('Computing …', 1500);
  redraw();
}

const beforeAfterActive = () =>
  !!(view.analysisTool && analysisToolById(view.analysisTool).beforeAfter && filterResult(view.analysisTool));

// ---------- pixel data and filter results, cached per image ----------
const filterCache = {image:null, pixels:null, results:new Map(), pending:new Map()};

function syncFilterCache(){
  if (filterCache.image === doc.image) return;
  filterCache.image = doc.image;
  filterCache.pixels = null;
  filterCache.results = new Map();
  filterCache.pending = new Map();
}

function imagePixels(){
  syncFilterCache();
  if (!filterCache.pixels){
    const canvas = create('canvas', {width:doc.image.naturalWidth, height:doc.image.naturalHeight});
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.drawImage(doc.image, 0, 0);
    filterCache.pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  }
  return filterCache.pixels;
}

function filterResult(id){
  syncFilterCache();
  return filterCache.results.get(id) || null;
}

// computes a filter in the background (once per image)
function computeFilter(id){
  syncFilterCache();
  if (filterCache.results.has(id)) return Promise.resolve(filterCache.results.get(id));
  if (filterCache.pending.has(id)) return filterCache.pending.get(id);
  const image = doc.image;
  const job = new Promise(resolve => setTimeout(resolve, 30))     // let the "Computing …" message appear first
    .then(() => FILTERS[id]())
    .then(result => {
      if (filterCache.image === image){
        filterCache.results.set(id, result);
        filterCache.pending.delete(id);
      }
      return result;
    })
    .catch(error => {
      filterCache.pending.delete(id);
      toast('Analysis failed: ' + error.message, 4000);
      if (view.analysisTool === id) setAnalysisTool(null);
    });
  filterCache.pending.set(id, job);
  return job;
}

// ---------- the filters ----------
function luminance(imageData){
  const rgba = imageData.data;
  const count = imageData.width * imageData.height;
  const values = new Float32Array(count);
  for (let i = 0; i < count; i++) values[i] = LUMINANCE.r * rgba[4*i] + LUMINANCE.g * rgba[4*i + 1] + LUMINANCE.b * rgba[4*i + 2];
  return values;
}

// a canvas whose pixels are written by fill(rgba)
function canvasFromPixels(width, height, fill){
  const canvas = create('canvas', {width, height});
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(width, height);
  fill(pixels.data);
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

// fast blur: running average over rows, then over columns
function boxBlur(values, size, radius){
  const {width, height} = size;
  const rowsBlurred = new Float32Array(width * height);
  const result = new Float32Array(width * height);
  const windowSize = 2 * radius + 1;
  for (let y = 0; y < height; y++){
    const row = y * width;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += values[row + clamp(k, 0, width - 1)];
    for (let x = 0; x < width; x++){
      rowsBlurred[row + x] = sum / windowSize;
      sum += values[row + Math.min(width - 1, x + radius + 1)] - values[row + Math.max(0, x - radius)];
    }
  }
  for (let x = 0; x < width; x++){
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += rowsBlurred[clamp(k, 0, height - 1) * width + x];
    for (let y = 0; y < height; y++){
      result[y * width + x] = sum / windowSize;
      sum += rowsBlurred[Math.min(height - 1, y + radius + 1) * width + x] - rowsBlurred[Math.max(0, y - radius) * width + x];
    }
  }
  return result;
}

// grey image from one value per pixel, keeping the original transparency
function greyCanvas(imageData, valueAt){
  const alpha = imageData.data;
  return canvasFromPixels(imageData.width, imageData.height, rgba => {
    for (let i = 0; i < imageData.width * imageData.height; i++){
      rgba[4*i] = rgba[4*i + 1] = rgba[4*i + 2] = valueAt(i);
      rgba[4*i + 3] = alpha[4*i + 3];
    }
  });
}

const FILTERS = {
  gray(){
    const pixels = imagePixels();
    const brightness = luminance(pixels);
    return greyCanvas(pixels, i => brightness[i]);
  },
  highpass(){
    const pixels = imagePixels();
    const brightness = luminance(pixels);
    const radius = Math.max(HIGHPASS.minRadius, Math.round(Math.max(pixels.width, pixels.height) / HIGHPASS.radiusDivisor));
    const blurred = boxBlur(brightness, pixels, radius);
    return greyCanvas(pixels, i => 128 + (brightness[i] - blurred[i]) * HIGHPASS.gain);
  },
  edges(){                                    // Sobel operator
    const pixels = imagePixels();
    const {width, height} = pixels;
    const L = luminance(pixels);
    return canvasFromPixels(width, height, rgba => {
      for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
      for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++){
        const i = y * width + x, w = width;
        const gx = -L[i-w-1] - 2*L[i-1] - L[i+w-1] + L[i-w+1] + 2*L[i+1] + L[i+w+1];
        const gy = -L[i-w-1] - 2*L[i-w] - L[i-w+1] + L[i+w-1] + 2*L[i+w] + L[i+w+1];
        rgba[4*i] = rgba[4*i + 1] = rgba[4*i + 2] = Math.hypot(gx, gy) * EDGE_GAIN;
      }
    });
  },
  async ela(){                                // difference between the image and a JPEG copy of it
    const width = doc.image.naturalWidth;
    const height = doc.image.naturalHeight;
    const canvas = create('canvas', {width, height});
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(doc.image, 0, 0);
    const original = ctx.getImageData(0, 0, width, height).data;
    ctx.drawImage(await createImageBitmap(await toBlob(canvas, 'image/jpeg')), 0, 0);
    const reencoded = ctx.getImageData(0, 0, width, height).data;
    return canvasFromPixels(width, height, rgba => {
      for (let i = 0; i < rgba.length; i += 4){
        for (let channel = 0; channel < 3; channel++) rgba[i + channel] = Math.abs(original[i + channel] - reencoded[i + channel]) * ELA_AMPLIFY;
        rgba[i + 3] = 255;
      }
    });
  },
};

// ---------- drawing the image with the active filter ----------
function drawImageLayer(){
  const id = view.analysisTool;
  const filtered = FILTERS[id] ? filterResult(id) : null;
  if (FILTERS[id] && !filtered) computeFilter(id).then(() => { if (view.analysisTool === id) redraw(); });
  if (view.inverted) imageCtx.filter = 'invert(1)';
  if (filtered && analysisToolById(id).beforeAfter) drawBeforeAfter(filtered);
  else imageCtx.drawImage(filtered || doc.image, 0, 0);
  imageCtx.filter = 'none';
}

// original left of the line, filtered right of it
function drawBeforeAfter(filtered){
  const splitX = view.splitPos * imageCanvas.width;
  const rightPart = [splitX, 0, imageCanvas.width - splitX, imageCanvas.height];
  imageCtx.drawImage(doc.image, 0, 0);
  imageCtx.save();
  imageCtx.beginPath();
  imageCtx.rect(...rightPart);
  imageCtx.clip();
  imageCtx.clearRect(...rightPart);
  imageCtx.drawImage(filtered, 0, 0);
  imageCtx.restore();
}

// visible rows of the image, in image coordinates
function visibleRows(){
  return {
    top:Math.max(0, -view.panY * pixelSize()),
    bottom:Math.min(imageCanvas.height, (stage.clientHeight - view.panY) * pixelSize()),
  };
}

// the before/after line with its round grip and the two captions
function drawSplitLine(){
  const ctx = imageCtx;
  const px = pixelSize();
  const x = view.splitPos * imageCanvas.width;
  const rows = visibleRows();
  ctx.save();
  ctx.lineWidth = SPLIT_LINE.shadowWidth * px;
  ctx.strokeStyle = SPLIT_LINE.shadowColor;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, imageCanvas.height);
  ctx.stroke();
  ctx.lineWidth = SPLIT_LINE.width * px;
  ctx.strokeStyle = WHITE;
  ctx.stroke();
  drawSplitGrip({x, y:(rows.top + rows.bottom) / 2});
  const caption = SPLIT_LINE.caption;
  drawSplitCaption('Original', {x:x - caption.distance * px, y:rows.top}, 'right');
  drawSplitCaption(view.analysisTool.toUpperCase(), {x:x + caption.distance * px, y:rows.top}, 'left');
  ctx.restore();
}

// round grip with two small arrows ◂ ▸
function drawSplitGrip(centre){
  const ctx = imageCtx;
  const px = pixelSize();
  const {inner, outer, halfHeight} = SPLIT_LINE.gripArrow;
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, SPLIT_LINE.gripRadius * px, 0, Math.PI * 2);
  ctx.fillStyle = SELECTION_COLOR;
  ctx.fill();
  ctx.lineWidth = SPLIT_LINE.gripOutline * px;
  ctx.strokeStyle = BLACK;
  ctx.stroke();
  ctx.fillStyle = BLACK;
  ctx.beginPath();
  for (const side of [-1, 1]){
    ctx.moveTo(centre.x + side * inner * px, centre.y - halfHeight * px);
    ctx.lineTo(centre.x + side * outer * px, centre.y);
    ctx.lineTo(centre.x + side * inner * px, centre.y + halfHeight * px);
  }
  ctx.fill();
}

// caption on a dark box at the top of the visible part; align = side of the anchor the text extends to
function drawSplitCaption(text, anchor, align){
  const ctx = imageCtx;
  const px = pixelSize();
  const {fontSize, padding, top, height} = SPLIT_LINE.caption;
  ctx.font = `600 ${fontSize * px}px ${FONT}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = align;
  const textWidth = ctx.measureText(text).width;
  const y = anchor.y + top * px;
  const boxLeft = align === 'right' ? anchor.x - textWidth - padding * px : anchor.x - padding * px;
  ctx.fillStyle = SPLIT_LINE.caption.background;
  ctx.fillRect(boxLeft, y - 3 * px, textWidth + 2 * padding * px, height * px);
  ctx.fillStyle = WHITE;
  ctx.fillText(text, anchor.x, y);
}

const nearSplitLine = point => beforeAfterActive() && Math.abs(point.x - view.splitPos * imageCanvas.width) <= SPLIT_GRAB * pixelSize();

// ---------- colour picker ----------
const pipetteTip = $('#pipetteTip');

function updatePipette(event, point){
  if (view.analysisTool !== 'pipette') return;
  const color = pixelAt(point);
  if (!color){
    pipetteTip.style.display = 'none';
    return;
  }
  showPipetteColor(color);
  pipetteTip.style.display = 'flex';
  placePipetteTip(event);
}

// colour of the image pixel under the point, or null outside the image or when pixels are blocked
function pixelAt(point){
  if (point.x < 0 || point.y < 0 || point.x >= imageCanvas.width || point.y >= imageCanvas.height) return null;
  let pixels;
  try {
    pixels = imagePixels();
  } catch {
    return null;                              // image from a website that blocks pixel access
  }
  const x = clamp(Math.floor(point.x), 0, pixels.width - 1);
  const y = clamp(Math.floor(point.y), 0, pixels.height - 1);
  const i = 4 * (y * pixels.width + x);
  return {r:pixels.data[i], g:pixels.data[i + 1], b:pixels.data[i + 2], a:pixels.data[i + 3], x, y};
}

function showPipetteColor({r, g, b, a, x, y}){
  const hex = '#' + [r, g, b].map(value => value.toString(16).padStart(2, '0')).join('').toUpperCase();
  const alpha = a < 255 ? ` · A ${Math.round(a / 2.55)}%` : '';
  pipetteTip.querySelector('.color-preview i').style.background = `rgba(${r},${g},${b},${a / 255})`;
  pipetteTip.querySelector('.hex').textContent = hex;
  pipetteTip.querySelector('.rgb').textContent = `RGB ${r}, ${g}, ${b}` + alpha;
  pipetteTip.querySelector('.position').textContent = `x ${x}  y ${y}`;
}

// next to the mouse; on the other side when there is no room
function placePipetteTip(event){
  const stageRect = stage.getBoundingClientRect();
  const mouseX = event.clientX - stageRect.left;
  const mouseY = event.clientY - stageRect.top;
  const tipWidth = pipetteTip.offsetWidth;
  const tipHeight = pipetteTip.offsetHeight;
  let left = mouseX + PIPETTE_TIP_OFFSET;
  let top = mouseY + PIPETTE_TIP_OFFSET;
  if (left + tipWidth > stageRect.width - 4) left = mouseX - tipWidth - PIPETTE_TIP_OFFSET;
  if (top + tipHeight > stageRect.height - 4) top = mouseY - tipHeight - PIPETTE_TIP_OFFSET;
  placeAt(pipetteTip, left, top);
}
imageCanvas.addEventListener('pointerleave', () => { pipetteTip.style.display = 'none'; });
