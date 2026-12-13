import { AG, state, addActivity } from './state.js';

const INDEX_PATH = 'data/vault_index.json';
const VAULT_DIR = 'data/vault';

if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
}

export async function loadVault() {
  await AG.fs.mkdir(VAULT_DIR);
  let idx = [];
  try {
    if (await AG.fs.exists(INDEX_PATH)) {
      idx = await AG.fs.readJSON(INDEX_PATH);
      if (!Array.isArray(idx)) idx = [];
    }
  } catch (_) {
    idx = [];
  }

  // First-boot helpful starter PDFs so Reader, AI & 100 Tools work immediately
  if (idx.length === 0 && !AG.storage.get('seeded_v1', false)) {
    AG.storage.set('seeded_v1', true);
    try {
      const welcomeBytes = await buildSamplePdf(
        'Welcome to DocuFlow AI',
        [
          'DocuFlow AI is your complete all-in-one PDF workspace, Document Scanner, AI Assistant, and 100-Tool Utility Suite.',
          'You can scan multi-page documents using the center purple Scanner button, apply Magic Color or crisp Black & White filters, and export directly to PDF.',
          'Tap the AI Sparkle button inside the Reader to generate instant summaries, ask questions with page citations, or listen hands-free with adjustable playback speed from 0.75x to 2.0x.',
          'Explore the 100 Tools Studio to merge, split, compress, sign, watermark, encrypt, convert images, create invoices, scan QR codes, and much more — completely on-device!'
        ]
      );
      const guideBytes = await buildSamplePdf(
        'Sample Invoice & Project Notes',
        [
          'Invoice #DF-2026-104 | Client: Sahyadri Tech Solutions | Amount: INR 24,500 (GST Included).',
          'Deliverables: Mobile PDF Engine Integration, Smart Camera Border Detection, Offline Voice Reader, and Gemini AI Connector.',
          'Action Items: 1) Review security checksums before release. 2) Compress archive below 2 MB. 3) Share final signed PDF via WhatsApp or Google Drive.'
        ]
      );
      await saveBytesToVault('Welcome_DocuFlow_AI.pdf', welcomeBytes, { kind: 'pdf', category: 'PDFs', pages: 1 }, false);
      await saveBytesToVault('Sample_Invoice_Notes.pdf', guideBytes, { kind: 'pdf', category: 'PDFs', pages: 1 }, false);
      idx = await AG.fs.readJSON(INDEX_PATH).catch(() => []);
    } catch (e) {
      console.warn('Starter seed failed:', e);
    }
  }

  // Verify existing files
  const valid = [];
  for (const item of idx) {
    if (item?.path && await AG.fs.exists(item.path).catch(() => false)) {
      valid.push(item);
    }
  }
  state.docs = valid.sort((a, b) => (b.mtime || 0) - (a.mtime || 0));
  if (valid.length !== idx.length) {
    await AG.fs.writeJSON(INDEX_PATH, state.docs);
  }
  return state.docs;
}

async function buildSamplePdf(title, paragraphs) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFillColor(124, 93, 250);
  doc.rect(0, 0, 595, 76, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(title, 40, 48);

  doc.setTextColor(30, 28, 46);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  let y = 118;
  for (const p of paragraphs) {
    const lines = doc.splitTextToSize(p, 515);
    doc.text(lines, 40, y);
    y += lines.length * 18 + 16;
  }
  doc.setFontSize(10);
  doc.setTextColor(120, 120, 140);
  doc.text('Generated locally by DocuFlow AI • Offline PDF Engine', 40, 800);
  return new Uint8Array(doc.output('arraybuffer'));
}

export async function readFileBytes(path) {
  const url = AG.fs.url(path);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Cannot read ${path} (HTTP ${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

export function extOf(name = '') {
  const m = String(name).toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

export function guessKind(name = '', mime = '') {
  const ext = extOf(name);
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext) || mime.startsWith('image/')) return 'image';
  if (ext === 'zip' || mime.includes('zip')) return 'zip';
  return 'file';
}

export async function countPdfPages(uint8) {
  try {
    const doc = await window.PDFLib.PDFDocument.load(uint8, { ignoreEncryption: true });
    return doc.getPageCount();
  } catch (_) {
    try {
      const task = window.pdfjsLib.getDocument({ data: uint8.slice() });
      const pdf = await task.promise;
      return pdf.numPages;
    } catch (__) {
      return 1;
    }
  }
}

export async function extractPdfTextPages(uint8, password = '') {
  const loadingTask = window.pdfjsLib.getDocument({ data: uint8.slice(), password: password || undefined });
  const pdf = await loadingTask.promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    const lines = [];
    let lastY = null;
    let buf = '';
    for (const item of tc.items) {
      const y = item.transform?.[5];
      if (lastY !== null && y !== undefined && Math.abs(y - lastY) > 6) {
        if (buf.trim()) lines.push(buf.trim());
        buf = item.str;
      } else {
        buf += (buf && item.str && !buf.endsWith(' ') ? ' ' : '') + item.str;
      }
      lastY = y;
    }
    if (buf.trim()) lines.push(buf.trim());
    pages.push({ page: i, text: lines.join('\n') });
  }
  return pages;
}

export async function renderPdfPageToCanvas(uint8, pageNum = 1, scale = 1.4, password = '') {
  const pdf = await window.pdfjsLib.getDocument({ data: uint8.slice(), password: password || undefined }).promise;
  const clamped = Math.max(1, Math.min(pdf.numPages, pageNum));
  const page = await pdf.getPage(clamped);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return { canvas, numPages: pdf.numPages };
}

export async function ensurePdfThumb(doc) {
  if (!doc || doc.kind !== 'pdf') return null;
  if (doc.thumbPath && await AG.fs.exists(doc.thumbPath).catch(() => false)) {
    return AG.fs.url(doc.thumbPath);
  }
  try {
    const bytes = await readFileBytes(doc.path);
    const { canvas } = await renderPdfPageToCanvas(bytes, 1, 0.36);
    const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.78));
    if (!blob) return null;
    await AG.fs.mkdir('data/thumbs');
    const tp = `data/thumbs/${doc.id}.jpg`;
    await AG.fs.write(tp, new Uint8Array(await blob.arrayBuffer()));
    doc.thumbPath = tp;
    await AG.fs.writeJSON(INDEX_PATH, state.docs);
    return AG.fs.url(tp);
  } catch (_) {
    return null;
  }
}

export async function saveBytesToVault(rawName, data, meta = {}, logActivity = true) {
  await AG.fs.mkdir(VAULT_DIR);
  const safeName = sanitizeFilename(rawName || `doc-${Date.now()}.pdf`);
  const bytes = data instanceof Uint8Array ? data : (data instanceof ArrayBuffer ? new Uint8Array(data) : new TextEncoder().encode(String(data)));
  const uniqueName = await makeUniqueVaultPath(safeName);
  await AG.fs.write(uniqueName.path, bytes);

  const kind = meta.kind || guessKind(uniqueName.name);
  let pages = meta.pages || 0;
  if (kind === 'pdf' && !pages) {
    pages = await countPdfPages(bytes);
  }

  const item = {
    id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: uniqueName.name,
    path: uniqueName.path,
    kind,
    category: meta.category || (kind === 'pdf' ? 'PDFs' : kind === 'image' ? 'Images' : 'Exports'),
    size: bytes.byteLength,
    pages,
    mtime: Date.now(),
    textPreview: meta.textPreview || ''
  };

  state.docs = [item, ...state.docs.filter(d => d.path !== item.path)];
  await AG.fs.writeJSON(INDEX_PATH, state.docs);
  if (logActivity) addActivity('Saved Document', `${item.name} added to My Files`);
  return item;
}

async function makeUniqueVaultPath(name) {
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  let candidate = `${VAULT_DIR}/${name}`;
  let i = 1;
  while (await AG.fs.exists(candidate).catch(() => false)) {
    candidate = `${VAULT_DIR}/${base}_${i}${ext}`;
    i++;
  }
  return { path: candidate, name: candidate.split('/').pop() };
}

export function sanitizeFilename(name) {
  return String(name).replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_').slice(0, 90) || 'document.pdf';
}

export async function renameVaultDoc(docId, newName) {
  const idx = state.docs.findIndex(d => d.id === docId);
  if (idx < 0) return null;
  const doc = state.docs[idx];
  const ext = extOf(doc.name);
  let clean = sanitizeFilename(newName);
  if (ext && !clean.toLowerCase().endsWith('.' + ext)) clean += '.' + ext;
  const target = `${VAULT_DIR}/${clean}`;
  if (target !== doc.path && !(await AG.fs.exists(target).catch(() => false))) {
    await AG.fs.move(doc.path, target);
    doc.path = target;
  }
  doc.name = clean;
  doc.mtime = Date.now();
  await AG.fs.writeJSON(INDEX_PATH, state.docs);
  return doc;
}

export async function deleteVaultDoc(docId) {
  const doc = state.docs.find(d => d.id === docId);
  if (!doc) return;
  await AG.fs.delete(doc.path).catch(() => {});
  state.docs = state.docs.filter(d => d.id !== docId);
  await AG.fs.writeJSON(INDEX_PATH, state.docs);
}

export async function exportToDownloads(name, bytes) {
  const perm = AG.permissions.query('storage:/sdcard/Download');
  if (perm !== 'granted') {
    const res = await AG.permissions.request('storage:/sdcard/Download');
    if (res !== 'granted') throw new Error('Download folder permission denied. File is still saved in My Files.');
  }
  const clean = sanitizeFilename(name);
  const outPath = `/sdcard/Download/${clean}`;
  await AG.fs.write(outPath, bytes);
  addActivity('Exported to Downloads', outPath);
  return outPath;
}

export async function listDownloadsFiles() {
  const perm = AG.permissions.query('storage:/sdcard/Download');
  if (perm !== 'granted') {
    const res = await AG.permissions.request('storage:/sdcard/Download');
    if (res !== 'granted') return null;
  }
  const entries = await AG.fs.list('/sdcard/Download');
  return entries.filter(e => e.type === 'file');
}

export async function importPickedFiles(accept = '*/*', multiple = false) {
  const picked = await AG.fs.pick({ accept, multiple });
  const added = [];
  for (const f of picked) {
    const bytes = await readFileBytes(f.path);
    const kind = guessKind(f.name, f.type);
    const doc = await saveBytesToVault(f.name, bytes, { kind, category: kind === 'pdf' ? 'PDFs' : kind === 'image' ? 'Images' : 'Exports' });
    added.push(doc);
  }
  return added;
}

export async function sha256Hex(uint8) {
  const buf = await crypto.subtle.digest('SHA-256', uint8);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function sha1Hex(uint8) {
  const buf = await crypto.subtle.digest('SHA-1', uint8);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}
