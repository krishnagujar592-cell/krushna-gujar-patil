import { AG, state } from './state.js';
import { saveBytesToVault, readFileBytes } from './vault.js';
import { processImageCanvas, imagesToPdf, canvasToBytes, loadImageFromBytes } from './pdf-engine.js';

let stream = null;
let scannedPages = []; // [{ rawBytes, processedBytes, previewUrl }]
let draftRawBytes = null;
let draftFilter = 'doc_enhance';
let draftRotation = 0;

const FILTERS = [
  { id: 'doc_enhance', label: 'Magic Color' },
  { id: 'bw', label: 'Crisp B&W' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'original', label: 'Original' }
];

export function initScanner(callbacks) {
  const overlay = document.getElementById('overlay-scanner');
  const video = document.getElementById('scanner-video');
  const fallbackBox = document.getElementById('scanner-fallback-box');
  const liveStage = document.getElementById('scanner-live-stage');
  const editStage = document.getElementById('scanner-edit-stage');
  const liveControls = document.getElementById('scanner-live-controls');
  const previewCanvas = document.getElementById('scanner-preview-canvas');

  async function open() {
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    showLiveStage();
    await startCamera();
    renderPagesStrip();
  }

  function close() {
    stopCamera();
    if (overlay.contains(document.activeElement)) document.activeElement.blur();
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function showLiveStage() {
    liveStage.classList.remove('is-hidden');
    liveControls.classList.remove('is-hidden');
    editStage.classList.add('is-hidden');
  }

  function showEditStage() {
    liveStage.classList.add('is-hidden');
    liveControls.classList.add('is-hidden');
    editStage.classList.remove('is-hidden');
  }

  async function startCamera() {
    fallbackBox.classList.add('is-hidden');
    try {
      if (AG.permissions.query('camera') !== 'granted') {
        await AG.permissions.request('camera');
      }
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('No camera API');
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      });
      video.srcObject = stream;
      await video.play();
    } catch (_) {
      fallbackBox.classList.remove('is-hidden');
    }
  }

  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    video.srcObject = null;
  }

  async function captureFromVideo() {
    if (!stream || !video.videoWidth) {
      AG.ui.toast('Tap Native Cam or Gallery below to scan a photo');
      return;
    }
    AG.device.haptic('medium');
    const cv = document.createElement('canvas');
    cv.width = video.videoWidth;
    cv.height = video.videoHeight;
    cv.getContext('2d').drawImage(video, 0, 0);
    draftRawBytes = await canvasToBytes(cv, 'image/jpeg', 0.92);
    draftFilter = 'doc_enhance';
    draftRotation = 0;
    await renderDraftPreview();
    showEditStage();
  }

  async function handleFileImage(file) {
    if (!file) return;
    draftRawBytes = new Uint8Array(await file.arrayBuffer());
    draftFilter = 'doc_enhance';
    draftRotation = 0;
    await renderDraftPreview();
    showEditStage();
  }

  async function renderDraftPreview() {
    if (!draftRawBytes) return;
    let working = draftRawBytes;
    if (draftRotation !== 0) {
      const rot = await processImageCanvas(working, 'rotate_flip', { angle: draftRotation });
      working = rot.bytes;
    }
    const processed = draftFilter === 'original'
      ? await processImageCanvas(working, 'convert', { formatMime: 'image/jpeg', quality: 0.9 })
      : await processImageCanvas(working, draftFilter);

    const img = await loadImageFromBytes(processed.bytes, 'image/jpeg');
    previewCanvas.width = img.width;
    previewCanvas.height = img.height;
    previewCanvas.getContext('2d').drawImage(img, 0, 0);
    previewCanvas._processedBytes = processed.bytes;
    previewCanvas._previewUrl = processed.dataUrl;

    const bar = document.getElementById('scanner-filter-chips');
    bar.innerHTML = FILTERS.map(f =>
      `<button class="cat-chip ${f.id === draftFilter ? 'is-active' : ''}" data-filter="${f.id}" type="button">${f.label}</button>`
    ).join('');
    bar.querySelectorAll('button').forEach(btn => {
      btn.onclick = async () => {
        draftFilter = btn.dataset.filter;
        AG.device.haptic('selection');
        await renderDraftPreview();
      };
    });
  }

  function renderPagesStrip() {
    const countEl = document.getElementById('scanner-pages-count');
    const strip = document.getElementById('scanner-pages-strip');
    countEl.textContent = `${scannedPages.length} page${scannedPages.length === 1 ? '' : 's'} scanned`;
    if (!scannedPages.length) {
      strip.innerHTML = '<span style="color:#9D99B5;font-size:12px;">Capture or import pages to build a multi-page PDF</span>';
      return;
    }
    strip.innerHTML = scannedPages.map((p, i) => `
      <div class="scan-page-chip" data-idx="${i}">
        <img src="${p.previewUrl}" alt="Page ${i + 1}">
        <span class="scan-page-num">${i + 1}</span>
      </div>
    `).join('');
  }

  // Bind buttons
  document.getElementById('btn-scanner-close').onclick = () => callbacks.onRequestClose();
  document.getElementById('btn-scanner-retry-cam').onclick = () => startCamera();
  document.getElementById('btn-scanner-shutter').onclick = () => captureFromVideo();

  document.getElementById('scanner-retake-btn').onclick = () => {
    draftRawBytes = null;
    showLiveStage();
  };
  document.getElementById('scanner-rotate-btn').onclick = async () => {
    draftRotation = (draftRotation + 90) % 360;
    await renderDraftPreview();
  };
  document.getElementById('scanner-add-page-btn').onclick = () => {
    if (!previewCanvas._processedBytes) return;
    scannedPages.push({
      bytes: previewCanvas._processedBytes,
      previewUrl: previewCanvas._previewUrl,
      mime: 'image/jpeg'
    });
    AG.device.haptic('success');
    AG.ui.toast(`Page ${scannedPages.length} added`);
    renderPagesStrip();
    showLiveStage();
  };

  document.getElementById('btn-scanner-gallery').onclick = async () => {
    try {
      const picked = await AG.fs.pick({ accept: 'image/*', multiple: true });
      if (!picked.length) return;
      for (const f of picked) {
        const raw = await readFileBytes(f.path);
        const proc = await processImageCanvas(raw, 'doc_enhance');
        scannedPages.push({ bytes: proc.bytes, previewUrl: proc.dataUrl, mime: 'image/jpeg' });
      }
      renderPagesStrip();
      AG.ui.toast(`Added ${picked.length} scanned page(s)`);
    } catch (e) {
      AG.ui.toast(e.message || 'Could not pick photos');
    }
  };

  ['btn-scanner-camera-file', 'scanner-camera-file-inline'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.onchange = (e) => {
      handleFileImage(e.target.files?.[0]);
      e.target.value = '';
    };
  });

  document.getElementById('btn-scanner-save-pdf').onclick = async () => {
    // If user is currently editing a captured page and hasn't pressed + Add Page yet, include it automatically!
    if (!editStage.classList.contains('is-hidden') && previewCanvas._processedBytes) {
      scannedPages.push({
        bytes: previewCanvas._processedBytes,
        previewUrl: previewCanvas._previewUrl,
        mime: 'image/jpeg'
      });
    }
    if (!scannedPages.length) {
      AG.ui.toast('Scan or pick at least 1 page first');
      return;
    }
    const defaultName = `Scan_${new Date().toISOString().slice(0, 10)}_${scannedPages.length}p.pdf`;
    const name = await AG.ui.prompt({ title: 'Save Scanned PDF', value: defaultName, ok: 'Save PDF' });
    if (name === null) return;

    const pdfBytes = await imagesToPdf(scannedPages, { pageSize: 'A4', margin: 12 });
    const doc = await saveBytesToVault(name.endsWith('.pdf') ? name : `${name}.pdf`, pdfBytes, {
      kind: 'pdf',
      category: 'Scans',
      pages: scannedPages.length
    });
    scannedPages = [];
    AG.device.haptic('success');
    AG.ui.toast(`Saved ${doc.name}`);
    callbacks.onSaved(doc);
  };

  return { open, close, isOpen: () => overlay.classList.contains('is-open') };
}
