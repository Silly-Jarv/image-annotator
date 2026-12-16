// Loading images: file picker, drag & drop, paste, image addresses.
'use strict';

const IMAGE_TYPES = [{description:'Images', accept:{'image/*':['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.avif']}}];

async function loadFile(file, handle){
  if (!file || !/^image\//.test(file.type)){
    toast('That is not an image file.');
    return;
  }
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
  } catch {
    toast('The image could not be loaded.');
    return;
  }
  setImage(image, file.name || 'pasted.png', handle);
}

function setImage(image, name, handle){
  cancelPolygon();
  Object.assign(doc, {image, fileName:name, fileHandle:handle || null, shapes:[]});
  selection = new Set();
  setupCanvas();
  renderNotes();
  commit('Image loaded: ' + doc.fileName);
  markSaved();
}

async function chooseImage(){
  if (window.showOpenFilePicker){
    try {
      const [handle] = await window.showOpenFilePicker({id:'image-open', types:IMAGE_TYPES, multiple:false});
      return loadFile(await handle.getFile(), handle);
    } catch (error) {
      if (error.name === 'AbortError') return;      // the user closed the dialog
      // the picker failed in another way → fall back to the classic file input
    }
  }
  $('#fileInput').click();
}

$('#openButton').onclick = chooseImage;
$('#emptyOpenButton').onclick = chooseImage;
$('#fileInput').onchange = event => {
  const file = event.target.files[0];
  if (file) loadFile(file, null);
  event.target.value = '';
};

// ---------- image addresses (URLs) ----------
const isImageUrl = text => /^(https?:\/\/\S+|data:image\/[\w.+-]+;base64,\S+)$/i.test(text);

function fileNameFromUrl(url){
  if (url.startsWith('data:')) return 'pasted.png';
  const lastPart = lastPathPart(url);
  if (!lastPart) return 'web-image.png';
  return /\.\w{2,5}$/.test(lastPart) ? lastPart : lastPart + '.png';
}

function lastPathPart(url){
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').pop() || '');
  } catch {
    return '';                                  // not a valid address or badly encoded: use the default name
  }
}

// the preview image of a web page (og:image / twitter:image), or null
function previewImageOf(html, pageUrl){
  const page = new DOMParser().parseFromString(html, 'text/html');
  const meta = page.querySelector('meta[property="og:image"], meta[name="og:image"], meta[name="twitter:image"], meta[property="twitter:image"]');
  const src = meta?.getAttribute('content');
  return src ? new URL(src, pageUrl).href : null;
}

async function download(url){
  const response = await fetch(url);
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.blob();
}

function loadDownloadedImage(blob, url){
  if (!blob.type.startsWith('image/')) throw new Error('not an image');
  return loadFile(new File([blob], fileNameFromUrl(url), {type:blob.type}), null);
}

// An address of an image, or of a web page with a preview image.
// Downloading works only when the website allows it; otherwise the image is only displayed.
async function loadUrl(url){
  toast('Loading image from URL …', 1500);
  try {
    const blob = await download(url);
    if (!/html/i.test(blob.type)) return loadDownloadedImage(blob, url);
    const preview = previewImageOf(await blob.text(), url);
    if (preview) return loadImageUrl(preview);
  } catch {
    // download blocked by the website (or no image there) → try to display it instead
  }
  return displayImageUrl(url);
}

async function loadImageUrl(url){
  toast('Loading image from URL …', 1500);
  try {
    return loadDownloadedImage(await download(url), url);
  } catch {
    // download blocked by the website → try to display it instead
  }
  return displayImageUrl(url);
}

// only displayed: the browser then blocks reading its pixels
async function displayImageUrl(url){
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    toast('This address is a web page, not an image file (or the site blocks access). ' +
      'Right-click the image on the page → “Copy image” and press Ctrl+V here. ' +
      'Or “Copy image address” and paste that.', 10000);
    return;
  }
  setImage(image, fileNameFromUrl(url), null);
  toast('Image loaded, but the website blocks pixel access: Save, Copy and the analysis tools will not work. ' +
    'Download the image and open it instead.', 8000);
}

// ---------- drag & drop of a file or an image address ----------
stage.addEventListener('dragover', event => {
  event.preventDefault();
  stage.classList.add('dragover');
});
stage.addEventListener('dragleave', () => stage.classList.remove('dragover'));
stage.addEventListener('drop', async event => {
  event.preventDefault();
  stage.classList.remove('dragover');
  const file = event.dataTransfer.files[0];
  if (file){
    loadFile(file, await droppedFileHandle(event.dataTransfer.items?.[0]));
    return;
  }
  const text = event.dataTransfer.getData('text/uri-list') || event.dataTransfer.getData('text/plain') || '';
  const url = text.split('\n')[0].trim();
  if (isImageUrl(url)) loadUrl(url);
});

// the file handle of a dropped file lets "Save" start in the original's folder
async function droppedFileHandle(item){
  try {
    const handle = item?.getAsFileSystemHandle ? await item.getAsFileSystemHandle() : null;
    return handle?.kind === 'file' ? handle : null;
  } catch {
    return null;                                // the browser gives no handle: saving asks for the folder
  }
}

// ---------- paste (Ctrl+V): an image, or an image address ----------
document.addEventListener('paste', event => {
  const item = [...(event.clipboardData?.items || [])].find(entry => entry.type.startsWith('image/'));
  if (item){
    event.preventDefault();
    loadFile(pastedFile(item), null);
    return;
  }
  if (event.target.closest?.('textarea, input')) return;        // normal text paste into a note
  const text = (event.clipboardData?.getData('text/plain') || '').trim();
  if (!isImageUrl(text)) return;
  event.preventDefault();
  loadUrl(text);
});

// pasted images are often called "image.png": give them a clearer name
function pastedFile(item){
  const file = item.getAsFile();
  const extension = (item.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
  const name = file.name && file.name !== 'image.png' ? file.name : `pasted.${extension}`;
  return new File([file], name, {type:file.type});
}
