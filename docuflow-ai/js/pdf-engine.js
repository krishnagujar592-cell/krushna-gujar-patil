import { extractPdfTextPages, renderPdfPageToCanvas } from './vault.js';

const { PDFDocument, StandardFonts, rgb, degrees } = window.PDFLib;
const { jsPDF } = window.jspdf;

// ==================== HELPERS ====================
export function parsePageRange(rangeStr, totalPages) {
  const clean = String(rangeStr || '').trim();
  if (!clean || clean.toLowerCase() === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const indices = [];
  const seen = new Set();
  for (const part of clean.split(',')) {
    const p = part.trim();
    if (!p) continue;
    const m = p.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) {
      const a = Math.max(1, parseInt(m[1], 10));
      const b = Math.min(totalPages, parseInt(m[2], 10));
      const step = a <= b ? 1 : -1;
      for (let k = a; step > 0 ? k <= b : k >= b; k += step) {
        if (!seen.has(k - 1)) { seen.add(k - 1); indices.push(k - 1); }
      }
    } else if (/^\d+$/.test(p)) {
      const n = parseInt(p, 10);
      if (n >= 1 && n <= totalPages && !seen.has(n - 1)) {
        seen.add(n - 1); indices.push(n - 1);
      }
    }
  }
  return indices.length ? indices : Array.from({ length: totalPages }, (_, i) => i);
}

export function hexToRgbNorm(hex = '#7C5DFA') {
  const m = String(hex).replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return { r: 0.48, g: 0.36, b: 0.98 };
  return {
    r: parseInt(m[1], 16) / 255,
    g: parseInt(m[2], 16) / 255,
    b: parseInt(m[3], 16) / 255
  };
}

export function hexToRgb255(hex = '#7C5DFA') {
  const n = hexToRgbNorm(hex);
  return [Math.round(n.r * 255), Math.round(n.g * 255), Math.round(n.b * 255)];
}

export function bytesToBase64(uint8) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < uint8.length; i += chunk) {
    bin += String.fromCharCode(...uint8.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function base64ToBytes(b64) {
  const clean = String(b64).replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function loadImageFromBytes(bytes, mime = 'image/png') {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Invalid image format'));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function canvasToBytes(canvas, mime = 'image/png', quality = 0.9) {
  const blob = await new Promise((res) => canvas.toBlob(res, mime, quality));
  if (!blob) throw new Error('Image encoding failed');
  return new Uint8Array(await blob.arrayBuffer());
}

// ==================== PDF CORE OPERATIONS ====================
export async function mergePdfs(buffers) {
  const merged = await PDFDocument.create();
  for (const buf of buffers) {
    const src = await PDFDocument.load(buf, { ignoreEncryption: true });
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach(p => merged.addPage(p));
  }
  return new Uint8Array(await merged.save());
}

export async function splitPdf(buf, mode = 'range', rangeStr = '1') {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  if (mode === 'all_zip') {
    const zip = new window.JSZip();
    for (let i = 0; i < total; i++) {
      const out = await PDFDocument.create();
      const [p] = await out.copyPages(src, [i]);
      out.addPage(p);
      zip.file(`page_${String(i + 1).padStart(3, '0')}.pdf`, await out.save());
    }
    return { type: 'zip', bytes: await zip.generateAsync({ type: 'uint8array' }), pages: total };
  }
  const indices = parsePageRange(rangeStr, total);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, indices);
  copied.forEach(p => out.addPage(p));
  return { type: 'pdf', bytes: new Uint8Array(await out.save()), pages: indices.length };
}

export async function compressPdf(buf, quality = 0.62, scale = 1.15) {
  const pdf = await window.pdfjsLib.getDocument({ data: buf.slice() }).promise;
  let out = null;
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const jpgDataUrl = canvas.toDataURL('image/jpeg', quality);
    const orient = canvas.width > canvas.height ? 'l' : 'p';
    const ptW = Math.round((canvas.width / scale));
    const ptH = Math.round((canvas.height / scale));
    if (!out) {
      out = new jsPDF({ orientation: orient, unit: 'pt', format: [ptW, ptH], compress: true });
    } else {
      out.addPage([ptW, ptH], orient);
    }
    out.addImage(jpgDataUrl, 'JPEG', 0, 0, ptW, ptH, undefined, 'FAST');
  }
  return new Uint8Array(out.output('arraybuffer'));
}

export async function rotatePdf(buf, angleDeg = 90, rangeStr = 'all') {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const indices = parsePageRange(rangeStr, doc.getPageCount());
  for (const idx of indices) {
    const p = doc.getPage(idx);
    const cur = p.getRotation().angle || 0;
    p.setRotation(degrees((cur + angleDeg) % 360));
  }
  return new Uint8Array(await doc.save());
}

export async function deletePdfPages(buf, rangeStr) {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const toDelete = new Set(parsePageRange(rangeStr, total));
  const keep = [];
  for (let i = 0; i < total; i++) if (!toDelete.has(i)) keep.push(i);
  if (!keep.length) throw new Error('Cannot delete all pages from a PDF.');
  const out = await PDFDocument.create();
  (await out.copyPages(src, keep)).forEach(p => out.addPage(p));
  return new Uint8Array(await out.save());
}

export async function reorderPdfPages(buf, orderArray) {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const valid = orderArray.filter(n => n >= 1 && n <= total).map(n => n - 1);
  if (!valid.length) throw new Error('Provide valid page numbers like 3,1,2');
  const out = await PDFDocument.create();
  (await out.copyPages(src, valid)).forEach(p => out.addPage(p));
  return new Uint8Array(await out.save());
}

export async function duplicatePdfPages(buf, rangeStr = '1', copies = 2) {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const targets = new Set(parsePageRange(rangeStr, total));
  const out = await PDFDocument.create();
  for (let i = 0; i < total; i++) {
    const n = targets.has(i) ? Math.max(1, Math.min(10, copies)) : 1;
    for (let c = 0; c < n; c++) {
      const [p] = await out.copyPages(src, [i]);
      out.addPage(p);
    }
  }
  return new Uint8Array(await out.save());
}

export async function reversePdfPages(buf) {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const indices = src.getPageIndices().reverse();
  const out = await PDFDocument.create();
  (await out.copyPages(src, indices)).forEach(p => out.addPage(p));
  return new Uint8Array(await out.save());
}

export async function watermarkPdf(buf, text = 'CONFIDENTIAL', { opacity = 0.25, fontSize = 46, colorHex = '#7C5DFA', diagonal = true } = {}) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const c = hexToRgbNorm(colorHex);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(text, fontSize);
    page.drawText(text, {
      x: diagonal ? Math.max(24, (width - tw * 0.7) / 2) : Math.max(20, (width - tw) / 2),
      y: height / 2,
      size: fontSize,
      font,
      color: rgb(c.r, c.g, c.b),
      opacity: Number(opacity),
      rotate: degrees(diagonal ? 38 : 0)
    });
  }
  return new Uint8Array(await doc.save());
}

export async function addPageNumbersPdf(buf, { position = 'bottom-center', startAt = 1, format = 'Page {n} of {total}' } = {}) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;
  pages.forEach((page, i) => {
    const { width, height } = page.getSize();
    const label = format.replace('{n}', String(i + Number(startAt))).replace('{total}', String(total + Number(startAt) - 1));
    const tw = font.widthOfTextAtSize(label, 10);
    const y = position.startsWith('top') ? height - 24 : 18;
    let x = (width - tw) / 2;
    if (position.endsWith('left')) x = 28;
    else if (position.endsWith('right')) x = width - tw - 28;
    page.drawText(label, { x, y, size: 10, font, color: rgb(0.35, 0.35, 0.45) });
  });
  return new Uint8Array(await doc.save());
}

export async function addHeaderFooterPdf(buf, { header = '', footer = '' } = {}) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    if (header) {
      page.drawText(header, { x: 28, y: height - 22, size: 10, font, color: rgb(0.3, 0.3, 0.4) });
    }
    if (footer) {
      const tw = font.widthOfTextAtSize(footer, 10);
      page.drawText(footer, { x: Math.max(28, (width - tw) / 2), y: 18, size: 10, font, color: rgb(0.3, 0.3, 0.4) });
    }
  }
  return new Uint8Array(await doc.save());
}

export async function signPdfWithPng(buf, pngBytes, { pageNum = 1, position = 'bottom-right', scalePct = 24 } = {}) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const sigImg = await doc.embedPng(pngBytes);
  const pages = doc.getPages();
  const idx = Math.max(0, Math.min(pages.length - 1, Number(pageNum) - 1));
  const page = pages[idx];
  const { width, height } = page.getSize();
  const drawW = width * (Math.max(10, Math.min(60, scalePct)) / 100);
  const drawH = drawW * (sigImg.height / sigImg.width);
  let x = width - drawW - 36;
  let y = 36;
  if (position === 'bottom-left') { x = 36; y = 36; }
  else if (position === 'bottom-center') { x = (width - drawW) / 2; y = 36; }
  else if (position === 'center') { x = (width - drawW) / 2; y = (height - drawH) / 2; }
  page.drawImage(sigImg, { x, y, width: drawW, height: drawH });
  return new Uint8Array(await doc.save());
}

export async function stampPdf(buf, label = 'APPROVED', colorHex = '#10B981', pageRange = 'all') {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const c = hexToRgbNorm(colorHex);
  const indices = parsePageRange(pageRange, doc.getPageCount());
  for (const idx of indices) {
    const page = doc.getPage(idx);
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(label, 18);
    const bw = tw + 26;
    const bh = 34;
    const x = width - bw - 34;
    const y = height - bh - 34;
    page.drawRectangle({
      x, y, width: bw, height: bh,
      borderColor: rgb(c.r, c.g, c.b), borderWidth: 2.5,
      color: rgb(c.r, c.g, c.b), opacity: 0.12
    });
    page.drawText(label, { x: x + 13, y: y + 10, size: 18, font, color: rgb(c.r, c.g, c.b), opacity: 0.9 });
  }
  return new Uint8Array(await doc.save());
}

export async function cropPdfMargins(buf, { top = 20, right = 20, bottom = 20, left = 20 } = {}) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const nw = Math.max(50, width - left - right);
    const nh = Math.max(50, height - top - bottom);
    page.setCropBox(left, bottom, nw, nh);
  }
  return new Uint8Array(await doc.save());
}

const PAPER_SIZES = {
  A4: [595.28, 841.89],
  Letter: [612, 792],
  Legal: [612, 1008],
  A5: [419.53, 595.28],
  A3: [841.89, 1190.55]
};

export async function resizePdfPages(buf, targetSize = 'A4') {
  const [tw, th] = PAPER_SIZES[targetSize] || PAPER_SIZES.A4;
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  for (let i = 0; i < src.getPageCount(); i++) {
    const [emb] = await out.embedPages([src.getPage(i)]);
    const page = out.addPage([tw, th]);
    const scale = Math.min(tw / emb.width, th / emb.height);
    const dw = emb.width * scale;
    const dh = emb.height * scale;
    page.drawPage(emb, { x: (tw - dw) / 2, y: (th - dh) / 2, width: dw, height: dh });
  }
  return new Uint8Array(await out.save());
}

export async function nUpPdf(buf, perSheet = 2) {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const count = src.getPageCount();
  const cols = perSheet === 4 ? 2 : 2;
  const rows = perSheet === 4 ? 2 : 1;
  const [sw, sh] = perSheet === 4 ? PAPER_SIZES.A4 : [841.89, 595.28]; // A4 landscape for 2-up
  const cellW = sw / cols;
  const cellH = sh / rows;

  for (let i = 0; i < count; i += perSheet) {
    const sheet = out.addPage([sw, sh]);
    for (let k = 0; k < perSheet && i + k < count; k++) {
      const [emb] = await out.embedPages([src.getPage(i + k)]);
      const col = k % cols;
      const row = rows - 1 - Math.floor(k / cols);
      const scale = Math.min((cellW - 20) / emb.width, (cellH - 20) / emb.height);
      const dw = emb.width * scale;
      const dh = emb.height * scale;
      const x = col * cellW + (cellW - dw) / 2;
      const y = row * cellH + (cellH - dh) / 2;
      sheet.drawPage(emb, { x, y, width: dw, height: dh });
    }
  }
  return new Uint8Array(await out.save());
}

export async function addBlankPagePdf(buf, where = 'end') {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const first = doc.getPage(0);
  const { width, height } = first ? first.getSize() : { width: 595.28, height: 841.89 };
  if (where === 'start') doc.insertPage(0, [width, height]);
  else doc.addPage([width, height]);
  return new Uint8Array(await doc.save());
}

export async function overlayTwoPdfs(baseBuf, overlayBuf) {
  const base = await PDFDocument.load(baseBuf, { ignoreEncryption: true });
  const over = await PDFDocument.load(overlayBuf, { ignoreEncryption: true });
  const overCount = over.getPageCount();
  const basePages = base.getPages();
  for (let i = 0; i < basePages.length; i++) {
    const targetIdx = Math.min(i, overCount - 1);
    const [emb] = await base.embedPages([over.getPage(targetIdx)]);
    const { width, height } = basePages[i].getSize();
    basePages[i].drawPage(emb, { x: 0, y: 0, width, height });
  }
  return new Uint8Array(await base.save());
}

export async function editPdfMetadata(buf, meta = {}, strip = false) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  if (strip) {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setCreator('DocuFlow AI');
    doc.setProducer('DocuFlow AI');
  } else {
    if (meta.title !== undefined) doc.setTitle(meta.title);
    if (meta.author !== undefined) doc.setAuthor(meta.author);
    if (meta.subject !== undefined) doc.setSubject(meta.subject);
    if (meta.keywords !== undefined) doc.setKeywords(String(meta.keywords).split(',').map(s => s.trim()).filter(Boolean));
    doc.setCreator(meta.creator || 'DocuFlow AI');
  }
  return new Uint8Array(await doc.save());
}

export async function flattenPdfForms(buf) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  try {
    const form = doc.getForm();
    form.flatten();
  } catch (_) {}
  return new Uint8Array(await doc.save());
}

export async function inspectPdfStats(buf) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = doc.getPages();
  const sizes = pages.slice(0, 5).map((p, i) => {
    const s = p.getSize();
    return `P${i + 1}: ${Math.round(s.width)}×${Math.round(s.height)}pt (${(s.width * 0.3527).toFixed(0)}×${(s.height * 0.3527).toFixed(0)}mm)`;
  });
  let fieldsCount = 0;
  try { fieldsCount = doc.getForm().getFields().length; } catch (_) {}
  const textPages = await extractPdfTextPages(buf).catch(() => []);
  const wordCount = textPages.reduce((sum, p) => sum + (p.text.trim() ? p.text.trim().split(/\s+/).length : 0), 0);
  return {
    pageCount: pages.length,
    wordCount,
    fieldsCount,
    title: doc.getTitle() || '(none)',
    author: doc.getAuthor() || '(none)',
    subject: doc.getSubject() || '(none)',
    creator: doc.getCreator() || '(none)',
    producer: doc.getProducer() || '(none)',
    sizes
  };
}

export async function bakeOverlayCanvasToPdf(buf, pageNum, overlayDataUrl) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pngBytes = base64ToBytes(overlayDataUrl);
  const img = await doc.embedPng(pngBytes);
  const pages = doc.getPages();
  const page = pages[Math.max(0, Math.min(pages.length - 1, pageNum - 1))];
  const { width, height } = page.getSize();
  page.drawImage(img, { x: 0, y: 0, width, height });
  return new Uint8Array(await doc.save());
}

export async function redactPdfPermanent(buf, pageNum, overlayDataUrl) {
  // Renders the page + black redaction overlay into a fresh flattened image PDF so hidden text is truly unrecoverable!
  const pdf = await window.pdfjsLib.getDocument({ data: buf.slice() }).promise;
  const overlayImg = overlayDataUrl ? await loadImageFromBytes(base64ToBytes(overlayDataUrl), 'image/png') : null;
  let out = null;
  for (let i = 1; i <= pdf.numPages; i++) {
    const { canvas } = await renderPdfPageToCanvas(buf, i, 1.6);
    if (i === Number(pageNum) && overlayImg) {
      const ctx = canvas.getContext('2d');
      ctx.drawImage(overlayImg, 0, 0, canvas.width, canvas.height);
    }
    const url = canvas.toDataURL('image/jpeg', 0.9);
    const orient = canvas.width > canvas.height ? 'l' : 'p';
    const w = Math.round(canvas.width / 1.6);
    const h = Math.round(canvas.height / 1.6);
    if (!out) out = new jsPDF({ orientation: orient, unit: 'pt', format: [w, h] });
    else out.addPage([w, h], orient);
    out.addImage(url, 'JPEG', 0, 0, w, h);
  }
  return new Uint8Array(out.output('arraybuffer'));
}

export async function protectPdfPassword(buf, userPassword, ownerPassword = '') {
  const pdf = await window.pdfjsLib.getDocument({ data: buf.slice() }).promise;
  let out = null;
  for (let i = 1; i <= pdf.numPages; i++) {
    const { canvas } = await renderPdfPageToCanvas(buf, i, 1.5);
    const url = canvas.toDataURL('image/jpeg', 0.88);
    const orient = canvas.width > canvas.height ? 'l' : 'p';
    const w = Math.round(canvas.width / 1.5);
    const h = Math.round(canvas.height / 1.5);
    if (!out) {
      out = new jsPDF({
        orientation: orient,
        unit: 'pt',
        format: [w, h],
        encryption: {
          userPassword,
          ownerPassword: ownerPassword || userPassword + '_owner',
          userPermissions: ['print']
        }
      });
    } else {
      out.addPage([w, h], orient);
    }
    out.addImage(url, 'JPEG', 0, 0, w, h);
  }
  return new Uint8Array(out.output('arraybuffer'));
}

export async function unlockPdfPassword(buf, password) {
  const pdf = await window.pdfjsLib.getDocument({ data: buf.slice(), password }).promise;
  let out = null;
  for (let i = 1; i <= pdf.numPages; i++) {
    const { canvas } = await renderPdfPageToCanvas(buf, i, 1.6, password);
    const url = canvas.toDataURL('image/jpeg', 0.92);
    const orient = canvas.width > canvas.height ? 'l' : 'p';
    const w = Math.round(canvas.width / 1.6);
    const h = Math.round(canvas.height / 1.6);
    if (!out) out = new jsPDF({ orientation: orient, unit: 'pt', format: [w, h] });
    else out.addPage([w, h], orient);
    out.addImage(url, 'JPEG', 0, 0, w, h);
  }
  return new Uint8Array(out.output('arraybuffer'));
}

// ==================== IMAGE & PDF CONVERSIONS ====================
export async function imagesToPdf(imgBuffers, { pageSize = 'A4', margin = 20 } = {}) {
  const doc = await PDFDocument.create();
  for (const item of imgBuffers) {
    const bytes = item.bytes || item;
    const img = await loadImageFromBytes(bytes, item.mime || 'image/png');
    const c = document.createElement('canvas');
    const maxDim = 2200;
    const sc = Math.min(1, maxDim / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * sc));
    c.height = Math.max(1, Math.round(img.height * sc));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const jpgBytes = await canvasToBytes(c, 'image/jpeg', 0.9);
    const emb = await doc.embedJpg(jpgBytes);

    let pw = c.width, ph = c.height;
    if (pageSize !== 'Fit') {
      const [bw, bh] = PAPER_SIZES[pageSize] || PAPER_SIZES.A4;
      pw = c.width > c.height ? bh : bw;
      ph = c.width > c.height ? bw : bh;
    }
    const page = doc.addPage([pw, ph]);
    const availW = pw - margin * 2;
    const availH = ph - margin * 2;
    const fit = Math.min(availW / emb.width, availH / emb.height);
    const dw = emb.width * fit;
    const dh = emb.height * fit;
    page.drawImage(emb, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
  }
  return new Uint8Array(await doc.save());
}

export async function pdfToImagesZip(buf, format = 'png', scale = 1.6, quality = 0.9, rangeStr = 'all') {
  const pdf = await window.pdfjsLib.getDocument({ data: buf.slice() }).promise;
  const indices = parsePageRange(rangeStr, pdf.numPages);
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const ext = format === 'jpg' ? 'jpg' : 'png';

  if (indices.length === 1) {
    const { canvas } = await renderPdfPageToCanvas(buf, indices[0] + 1, scale);
    return {
      isZip: false,
      bytes: await canvasToBytes(canvas, mime, quality),
      ext,
      previewDataUrl: canvas.toDataURL(mime, quality),
      count: 1
    };
  }
  const zip = new window.JSZip();
  let firstUrl = '';
  for (const idx of indices) {
    const { canvas } = await renderPdfPageToCanvas(buf, idx + 1, scale);
    if (!firstUrl) firstUrl = canvas.toDataURL(mime, quality);
    const b = await canvasToBytes(canvas, mime, quality);
    zip.file(`page_${String(idx + 1).padStart(3, '0')}.${ext}`, b);
  }
  return {
    isZip: true,
    bytes: await zip.generateAsync({ type: 'uint8array' }),
    ext: 'zip',
    previewDataUrl: firstUrl,
    count: indices.length
  };
}

export async function processImageCanvas(bytes, op, opts = {}) {
  const img = await loadImageFromBytes(bytes, opts.inMime || 'image/png');
  const w0 = img.width;
  const h0 = img.height;

  // Compute target dimensions
  let w = w0, h = h0;
  if (op === 'resize') {
    w = Math.max(16, Math.min(4096, Number(opts.width || w0)));
    h = Math.max(16, Math.min(4096, Number(opts.height || Math.round(w * (h0 / w0)))));
  }

  let canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');

  if (op === 'rotate_flip') {
    const ang = Number(opts.angle || 0);
    const swap = ang === 90 || ang === 270;
    canvas.width = swap ? h0 : w0;
    canvas.height = swap ? w0 : h0;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((ang * Math.PI) / 180);
    ctx.scale(opts.flipH ? -1 : 1, opts.flipV ? -1 : 1);
    ctx.drawImage(img, -w0 / 2, -h0 / 2);
  } else if (op === 'crop_ratio') {
    const ratioStr = opts.ratio || '1:1';
    const [rw, rh] = ratioStr.split(':').map(Number);
    const targetR = rw && rh ? rw / rh : 1;
    let cw = w0, ch = h0;
    if (w0 / h0 > targetR) cw = Math.round(h0 * targetR);
    else ch = Math.round(w0 / targetR);
    const sx = Math.round((w0 - cw) / 2);
    const sy = Math.round((h0 - ch) / 2);
    canvas.width = cw;
    canvas.height = ch;
    ctx.drawImage(img, sx, sy, cw, ch, 0, 0, cw, ch);
  } else if (op === 'circle') {
    const side = Math.min(w0, h0);
    canvas.width = side;
    canvas.height = side;
    ctx.beginPath();
    ctx.arc(side / 2, side / 2, side / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, (w0 - side) / 2, (h0 - side) / 2, side, side, 0, 0, side, side);
    return {
      bytes: await canvasToBytes(canvas, 'image/png', 1),
      dataUrl: canvas.toDataURL('image/png'),
      ext: 'png',
      width: side,
      height: side
    };
  } else if (op === 'border') {
    const pad = Math.max(4, Math.min(200, Number(opts.borderPx || 28)));
    canvas.width = w0 + pad * 2;
    canvas.height = h0 + pad * 2;
    ctx.fillStyle = opts.borderColor || '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, pad, pad);
  } else {
    canvas.width = w;
    canvas.height = h;
    if (op === 'tune') {
      const b = Number(opts.brightness ?? 100);
      const c = Number(opts.contrast ?? 100);
      const s = Number(opts.saturate ?? 100);
      ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%)`;
    } else if (op === 'blur') {
      ctx.filter = `blur(${Number(opts.blurPx ?? 6)}px)`;
    } else if (op === 'sepia') {
      ctx.filter = opts.preset === 'vintage' ? 'sepia(70%) contrast(110%) brightness(95%)' : 'sepia(100%)';
    }
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';
  }

  // Pixel manipulation operations
  if (op === 'grayscale' || op === 'bw' || op === 'invert' || op === 'doc_enhance' || op === 'whiteboard') {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    const thresh = Number(opts.threshold || 135);
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (op === 'invert') {
        d[i] = 255 - r; d[i + 1] = 255 - g; d[i + 2] = 255 - b;
      } else if (op === 'grayscale') {
        const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        d[i] = d[i + 1] = d[i + 2] = y;
      } else if (op === 'bw') {
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        const v = y >= thresh ? 255 : 0;
        d[i] = d[i + 1] = d[i + 2] = v;
      } else if (op === 'doc_enhance' || op === 'whiteboard') {
        // Magic paper whitener + vibrant ink contrast
        const boost = op === 'whiteboard' ? 1.45 : 1.3;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum > 168) {
          d[i] = d[i + 1] = d[i + 2] = 255;
        } else {
          d[i] = Math.max(0, Math.min(255, Math.round((r - 128) * boost + 138)));
          d[i + 1] = Math.max(0, Math.min(255, Math.round((g - 128) * boost + 138)));
          d[i + 2] = Math.max(0, Math.min(255, Math.round((b - 128) * boost + 138)));
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } else if (op === 'pixelate') {
    const px = Math.max(4, Number(opts.blockSize || 14));
    const small = document.createElement('canvas');
    small.width = Math.max(1, Math.floor(canvas.width / px));
    small.height = Math.max(1, Math.floor(canvas.height / px));
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  } else if (op === 'watermark') {
    const text = opts.text || 'DocuFlow AI';
    const fontSize = Math.max(16, Math.round(canvas.width / 14));
    ctx.save();
    ctx.globalAlpha = Number(opts.opacity ?? 0.35);
    ctx.fillStyle = opts.color || '#7C5DFA';
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(-0.45);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  const outMime = opts.outMime || (op === 'convert' ? opts.formatMime : 'image/jpeg');
  const ext = outMime === 'image/png' ? 'png' : outMime === 'image/webp' ? 'webp' : 'jpg';
  const quality = Number(opts.quality ?? 0.9);
  return {
    bytes: await canvasToBytes(canvas, outMime, quality),
    dataUrl: canvas.toDataURL(outMime, quality),
    ext,
    width: canvas.width,
    height: canvas.height
  };
}

export async function combineImagesCollage(imgBytesList, layout = 'vertical') {
  const imgs = [];
  for (const b of imgBytesList) imgs.push(await loadImageFromBytes(b));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const targetW = 1000;

  if (layout === 'horizontal') {
    const targetH = 900;
    const widths = imgs.map(im => Math.round(im.width * (targetH / im.height)));
    canvas.width = widths.reduce((a, b) => a + b, 0);
    canvas.height = targetH;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let x = 0;
    imgs.forEach((im, idx) => {
      ctx.drawImage(im, x, 0, widths[idx], targetH);
      x += widths[idx];
    });
  } else if (layout === 'grid') {
    const cols = 2;
    const rows = Math.ceil(imgs.length / 2);
    const cellW = 600, cellH = 600;
    canvas.width = cols * cellW;
    canvas.height = rows * cellH;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    imgs.forEach((im, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const scale = Math.min(cellW / im.width, cellH / im.height);
      const dw = im.width * scale, dh = im.height * scale;
      ctx.drawImage(im, col * cellW + (cellW - dw) / 2, row * cellH + (cellH - dh) / 2, dw, dh);
    });
  } else {
    const heights = imgs.map(im => Math.round(im.height * (targetW / im.width)));
    canvas.width = targetW;
    canvas.height = heights.reduce((a, b) => a + b, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let y = 0;
    imgs.forEach((im, idx) => {
      ctx.drawImage(im, 0, y, targetW, heights[idx]);
      y += heights[idx];
    });
  }
  return {
    bytes: await canvasToBytes(canvas, 'image/jpeg', 0.9),
    dataUrl: canvas.toDataURL('image/jpeg', 0.9)
  };
}

export async function splitImageToTilesZip(bytes, cols = 2, rows = 2) {
  const img = await loadImageFromBytes(bytes);
  const zip = new window.JSZip();
  const tw = Math.floor(img.width / cols);
  const th = Math.floor(img.height / rows);
  let firstUrl = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cv = document.createElement('canvas');
      cv.width = tw; cv.height = th;
      cv.getContext('2d').drawImage(img, c * tw, r * th, tw, th, 0, 0, tw, th);
      if (!firstUrl) firstUrl = cv.toDataURL('image/png');
      zip.file(`tile_r${r + 1}_c${c + 1}.png`, await canvasToBytes(cv, 'image/png', 1));
    }
  }
  return { bytes: await zip.generateAsync({ type: 'uint8array' }), previewUrl: firstUrl };
}

export async function makePassportSheet(bytes, count = 8) {
  const img = await loadImageFromBytes(bytes);
  // A4 at 150 DPI = 1240 x 1754
  const cv = document.createElement('canvas');
  cv.width = 1240; cv.height = 1754;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cv.width, cv.height);

  const cols = 4;
  const rows = Math.ceil(count / cols);
  const pw = 240, ph = 300, gap = 36;
  const startX = (cv.width - (cols * pw + (cols - 1) * gap)) / 2;
  const startY = 80;

  let drawn = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols && drawn < count; c++) {
      const x = startX + c * (pw + gap);
      const y = startY + r * (ph + gap);
      // Cover-fit crop
      const scale = Math.max(pw / img.width, ph / img.height);
      const sw = pw / scale, sh = ph / scale;
      const sx = (img.width - sw) / 2, sy = (img.height - sh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, x, y, pw, ph);
      ctx.strokeStyle = '#CCCCCC';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, pw, ph);
      drawn++;
    }
  }
  const jpgBytes = await canvasToBytes(cv, 'image/jpeg', 0.94);
  const pdfBytes = await imagesToPdf([{ bytes: jpgBytes, mime: 'image/jpeg' }], { pageSize: 'A4', margin: 0 });
  return { pdfBytes, dataUrl: cv.toDataURL('image/jpeg', 0.9) };
}

export async function extractColorPalette(bytes) {
  const img = await loadImageFromBytes(bytes);
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, 0, 0, 64, 64);
  const data = ctx.getImageData(0, 0, 64, 64).data;
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = Math.round(data[i] / 24) * 24;
    const g = Math.round(data[i + 1] / 24) * 24;
    const b = Math.round(data[i + 2] / 24) * 24;
    const hex = '#' + [r, g, b].map(v => Math.min(255, v).toString(16).padStart(2, '0')).join('').toUpperCase();
    buckets.set(hex, (buckets.get(hex) || 0) + 1);
  }
  return [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([hex, n]) => `${hex} (${Math.round((n / (64 * 64)) * 100)}%)`);
}

export async function svgToPngOrPdf(svgCode, outType = 'png') {
  const clean = svgCode.trim().startsWith('<svg') ? svgCode : `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">${svgCode}</svg>`;
  const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('Invalid SVG markup'));
      im.src = url;
    });
    const cv = document.createElement('canvas');
    cv.width = Math.max(512, img.width || 512);
    cv.height = Math.max(512, img.height || 512);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const pngBytes = await canvasToBytes(cv, 'image/png', 1);
    if (outType === 'pdf') {
      return { pdfBytes: await imagesToPdf([{ bytes: pngBytes, mime: 'image/png' }], { pageSize: 'A4', margin: 20 }), dataUrl: cv.toDataURL('image/png') };
    }
    return { pngBytes, dataUrl: cv.toDataURL('image/png') };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ==================== DOCUMENT & TEMPLATE BUILDERS ====================
export function textToPdfBytes(title, bodyText, { fontSize = 11, margin = 40 } = {}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = 595.28, pageH = 841.89;
  const maxW = pageW - margin * 2;
  let y = margin + 10;

  if (title) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(35, 30, 68);
    doc.text(title, margin, y);
    y += 26;
    doc.setDrawColor(124, 93, 250);
    doc.line(margin, y - 10, pageW - margin, y - 10);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(Number(fontSize));
  doc.setTextColor(30, 30, 40);

  const paragraphs = String(bodyText || '').split('\n');
  for (const para of paragraphs) {
    if (!para.trim()) { y += fontSize * 0.8; continue; }
    const lines = doc.splitTextToSize(para, maxW);
    for (const line of lines) {
      if (y > pageH - margin) { doc.addPage(); y = margin; }
      doc.text(line, margin, y);
      y += fontSize * 1.45;
    }
  }
  return new Uint8Array(doc.output('arraybuffer'));
}

export function markdownToPdfBytes(title, md) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = 595.28, pageH = 841.89, margin = 42, maxW = pageW - margin * 2;
  let y = margin;
  if (title) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
    doc.text(title, margin, y); y += 28;
  }
  for (const raw of String(md || '').split('\n')) {
    const line = raw.trimEnd();
    if (y > pageH - margin) { doc.addPage(); y = margin; }
    if (line.startsWith('# ')) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
      doc.text(line.slice(2), margin, y); y += 24;
    } else if (line.startsWith('## ')) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5);
      doc.text(line.slice(3), margin, y); y += 20;
    } else if (/^[-*]\s+/.test(line)) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
      const wrapped = doc.splitTextToSize('• ' + line.replace(/^[-*]\s+/, ''), maxW - 10);
      doc.text(wrapped, margin + 8, y); y += wrapped.length * 16;
    } else if (!line.trim()) {
      y += 10;
    } else {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
      const clean = line.replace(/\*\*(.*?)\*\*/g, '$1').replace(/`(.*?)`/g, '$1');
      const wrapped = doc.splitTextToSize(clean, maxW);
      doc.text(wrapped, margin, y); y += wrapped.length * 16;
    }
  }
  return new Uint8Array(doc.output('arraybuffer'));
}

export function csvToPdfBytes(title, csvStr) {
  const rows = String(csvStr || '').trim().split('\n').map(r => r.split(',').map(c => c.trim().replace(/^"|"$/g, '')));
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 36, pageW = 595.28, pageH = 841.89;
  let y = 44;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  doc.text(title || 'CSV Table Export', margin, y); y += 22;

  const cols = Math.max(1, rows[0]?.length || 1);
  const colW = (pageW - margin * 2) / cols;

  rows.forEach((row, rIdx) => {
    if (y > pageH - 40) { doc.addPage(); y = 40; }
    if (rIdx === 0) {
      doc.setFillColor(124, 93, 250);
      doc.rect(margin, y - 13, pageW - margin * 2, 20, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
    } else {
      if (rIdx % 2 === 0) {
        doc.setFillColor(245, 244, 252);
        doc.rect(margin, y - 13, pageW - margin * 2, 18, 'F');
      }
      doc.setTextColor(30, 30, 40);
      doc.setFont('helvetica', 'normal');
    }
    doc.setFontSize(9.5);
    row.forEach((cell, cIdx) => {
      doc.text(String(cell).slice(0, 26), margin + cIdx * colW + 4, y);
    });
    y += 19;
  });
  return new Uint8Array(doc.output('arraybuffer'));
}

export function buildStructuredTemplatePdf(kind, opts = {}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = 595.28;

  if (kind === 'invoice') {
    doc.setFillColor(124, 93, 250); doc.rect(0, 0, pageW, 90, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(22);
    doc.text('INVOICE', 40, 46);
    doc.setFontSize(11); doc.setFont('helvetica', 'normal');
    doc.text(`#${opts.invNo || 'INV-2026-01'}  |  Date: ${opts.date || new Date().toISOString().slice(0, 10)}`, 40, 68);
    doc.setTextColor(30, 30, 40);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
    doc.text(`From: ${opts.seller || 'My Business'}`, 40, 124);
    doc.text(`Bill To: ${opts.client || 'Client Name'}`, 320, 124);

    let y = 168;
    doc.setFillColor(240, 236, 253); doc.rect(40, y - 14, 515, 22, 'F');
    doc.setFontSize(10.5); doc.text('Item Description', 48, y); doc.text('Qty', 360, y); doc.text('Rate', 420, y); doc.text('Total', 490, y);
    y += 24;
    doc.setFont('helvetica', 'normal');
    let sub = 0;
    const lines = String(opts.itemsText || 'PDF App Design, 1, 15000').split('\n').filter(Boolean);
    for (const ln of lines) {
      const [desc = 'Item', q = '1', rate = '0'] = ln.split(',').map(s => s.trim());
      const tot = (Number(q) || 1) * (Number(rate) || 0);
      sub += tot;
      doc.text(desc.slice(0, 45), 48, y); doc.text(String(q), 360, y);
      doc.text(`${opts.currency || 'INR'} ${rate}`, 420, y); doc.text(`${opts.currency || 'INR'} ${tot}`, 490, y);
      y += 20;
    }
    const tax = sub * ((Number(opts.taxPct) || 0) / 100);
    y += 18; doc.line(340, y, 555, y); y += 20;
    doc.text(`Subtotal: ${opts.currency || 'INR'} ${sub.toFixed(2)}`, 360, y); y += 18;
    doc.text(`Tax (${opts.taxPct || 0}%): ${opts.currency || 'INR'} ${tax.toFixed(2)}`, 360, y); y += 22;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
    doc.text(`Grand Total: ${opts.currency || 'INR'} ${(sub + tax).toFixed(2)}`, 360, y);
  } else if (kind === 'certificate') {
    doc.setDrawColor(124, 93, 250); doc.setLineWidth(8); doc.rect(24, 24, pageW - 48, 841.89 - 48);
    doc.setDrawColor(217, 119, 6); doc.setLineWidth(2); doc.rect(36, 36, pageW - 72, 841.89 - 72);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(28); doc.setTextColor(124, 93, 250);
    doc.text('CERTIFICATE OF ACHIEVEMENT', pageW / 2, 170, { align: 'center' });
    doc.setTextColor(60, 60, 80); doc.setFont('helvetica', 'normal'); doc.setFontSize(14);
    doc.text('This proudly certifies that', pageW / 2, 240, { align: 'center' });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(30); doc.setTextColor(23, 21, 38);
    doc.text(opts.recipient || 'Krushna Patil', pageW / 2, 300, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(14); doc.setTextColor(60, 60, 80);
    const wrapped = doc.splitTextToSize(opts.reason || 'has successfully completed the program with excellence.', 440);
    doc.text(wrapped, pageW / 2, 360, { align: 'center' });
    doc.text(`Date: ${opts.date || new Date().toISOString().slice(0, 10)}`, 90, 640);
    doc.text(`Authorized By: ${opts.issuer || 'DocuFlow Academy'}`, 350, 640);
  } else if (kind === 'resume') {
    doc.setFillColor(23, 21, 38); doc.rect(0, 0, pageW, 105, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(22);
    doc.text(opts.fullName || 'Krushna Narayan Gujar Patil', 40, 46);
    doc.setFontSize(12); doc.setFont('helvetica', 'normal');
    doc.text(`${opts.role || 'Full-Stack & Mobile Developer'}  •  ${opts.contact || 'krishna@example.com'}`, 40, 72);
    let y = 140;
    const sections = [
      ['PROFILE SUMMARY', opts.summary || 'Passionate builder creating fast mobile & AI PDF applications.'],
      ['EXPERIENCE', opts.experience || 'Software Developer — Built mobile document tools, scanners & automation systems.'],
      ['EDUCATION', opts.education || 'B.E. / B.Tech in Computer Science'],
      ['SKILLS', opts.skills || 'JavaScript, Node.js, Android, PDF Processing, AI Integration']
    ];
    doc.setTextColor(30, 30, 40);
    for (const [heading, content] of sections) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(124, 93, 250);
      doc.text(heading, 40, y); y += 6;
      doc.setDrawColor(220, 218, 235); doc.line(40, y, 555, y); y += 16;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(30, 30, 40);
      const lines = doc.splitTextToSize(content, 515);
      doc.text(lines, 40, y); y += lines.length * 16 + 16;
    }
  } else {
    // Receipt / Meeting Notes / Formal Letter
    return textToPdfBytes(opts.title || 'Document', opts.body || '', { fontSize: 11.5, margin: 44 });
  }
  return new Uint8Array(doc.output('arraybuffer'));
}

// ==================== CRYPTO, QR & CODE-128 BARCODE ====================
export async function aesEncryptBytes(bytes, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
  const magic = new TextEncoder().encode('DFENC1');
  const out = new Uint8Array(magic.length + salt.length + iv.length + ct.length);
  out.set(magic, 0);
  out.set(salt, magic.length);
  out.set(iv, magic.length + salt.length);
  out.set(ct, magic.length + salt.length + iv.length);
  return out;
}

export async function aesDecryptBytes(bytes, password) {
  const magic = new TextDecoder().decode(bytes.subarray(0, 6));
  if (magic !== 'DFENC1') throw new Error('Not a valid DocuFlow encrypted file (.dfenc)');
  const salt = bytes.subarray(6, 22);
  const iv = bytes.subarray(22, 34);
  const ct = bytes.subarray(34);
  const key = await deriveAesKey(password, salt, ['decrypt']);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new Uint8Array(pt);
}

async function deriveAesKey(password, salt, usages) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

export function generateQrCanvas(text, size = 360, fg = '#171526', bg = '#FFFFFF') {
  const qr = window.qrcode(0, 'M');
  qr.addData(text || 'https://docuflow.ai');
  qr.make();
  const count = qr.getModuleCount();
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
  const cell = (size - 32) / count;
  ctx.fillStyle = fg;
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        ctx.fillRect(Math.floor(16 + c * cell), Math.floor(16 + r * cell), Math.ceil(cell), Math.ceil(cell));
      }
    }
  }
  return cv;
}

export function decodeQrFromImage(bytes) {
  return loadImageFromBytes(bytes).then(img => {
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const idata = ctx.getImageData(0, 0, cv.width, cv.height);
    const code = window.jsQR(idata.data, cv.width, cv.height);
    return code ? code.data : null;
  });
}

// Standard Code-128 Subset B bar patterns (values 0..106)
const C128_PATTERNS = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112'
];

export function generateCode128Canvas(text = 'DOCUFLOW-2026') {
  const clean = String(text).replace(/[^\x20-\x7e]/g, '') || 'DOCUFLOW';
  const codes = [104]; // Start Code B
  let checksum = 104;
  for (let i = 0; i < clean.length; i++) {
    const val = clean.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  const bars = codes.map(c => C128_PATTERNS[c]).join('');
  const modW = 2;
  const width = bars.split('').reduce((s, ch) => s + Number(ch) * modW, 0) + 40;
  const cv = document.createElement('canvas');
  cv.width = Math.max(300, width);
  cv.height = 150;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height);

  let x = Math.floor((cv.width - (width - 40)) / 2);
  for (let i = 0; i < bars.length; i++) {
    const w = Number(bars[i]) * modW;
    if (i % 2 === 0) {
      ctx.fillStyle = '#111111';
      ctx.fillRect(x, 16, w, 96);
    }
    x += w;
  }
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(clean, cv.width / 2, 134);
  return cv;
}

// ==================== PRO PDF TOOLS ENGINES (101–120) ====================
export async function splitEvenOddPdf(buf, parity = 'odd') {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const pick = [];
  for (let i = 0; i < total; i++) {
    const isOdd = (i + 1) % 2 === 1;
    if ((parity === 'odd' && isOdd) || (parity === 'even' && !isOdd)) pick.push(i);
  }
  if (!pick.length) throw new Error(`No ${parity} pages found in this ${total}-page PDF.`);
  const out = await PDFDocument.create();
  (await out.copyPages(src, pick)).forEach(p => out.addPage(p));
  return { bytes: new Uint8Array(await out.save()), count: pick.length };
}

export async function bookletImposePdf(buf) {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const rawCount = src.getPageCount();
  const paddedTotal = Math.ceil(rawCount / 4) * 4;
  const out = await PDFDocument.create();
  const [sw, sh] = [841.89, 595.28]; // A4 Landscape

  const drawSlot = async (sheet, pageIdx, slotX) => {
    if (pageIdx >= rawCount) return;
    const [emb] = await out.embedPages([src.getPage(pageIdx)]);
    const cellW = sw / 2;
    const scale = Math.min((cellW - 24) / emb.width, (sh - 24) / emb.height);
    const dw = emb.width * scale, dh = emb.height * scale;
    sheet.drawPage(emb, { x: slotX + (cellW - dw) / 2, y: (sh - dh) / 2, width: dw, height: dh });
  };

  for (let i = 0; i < paddedTotal / 2; i++) {
    const leftIdx = i % 2 === 0 ? (paddedTotal - 1 - i) : i;
    const rightIdx = i % 2 === 0 ? i : (paddedTotal - 1 - i);
    const sheet = out.addPage([sw, sh]);
    await drawSlot(sheet, leftIdx, 0);
    await drawSlot(sheet, rightIdx, sw / 2);
  }
  return { bytes: new Uint8Array(await out.save()), sheets: paddedTotal / 2 };
}

export async function transformPdfPixelFilter(buf, mode = 'grayscale') {
  const pdf = await window.pdfjsLib.getDocument({ data: buf.slice() }).promise;
  let out = null;
  for (let i = 1; i <= pdf.numPages; i++) {
    const { canvas } = await renderPdfPageToCanvas(buf, i, 1.5);
    const ctx = canvas.getContext('2d');
    if (mode === 'mirror') {
      const copy = document.createElement('canvas');
      copy.width = canvas.width; copy.height = canvas.height;
      copy.getContext('2d').drawImage(canvas, 0, 0);
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(copy, 0, 0);
      ctx.restore();
    } else {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      for (let k = 0; k < d.length; k += 4) {
        const r = d[k], g = d[k + 1], b = d[k + 2];
        if (mode === 'invert') {
          d[k] = 255 - r; d[k + 1] = 255 - g; d[k + 2] = 255 - b;
        } else if (mode === 'grayscale') {
          const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
          d[k] = d[k + 1] = d[k + 2] = y;
        } else if (mode === 'bw') {
          const y = 0.299 * r + 0.587 * g + 0.114 * b;
          const v = y >= 150 ? 255 : 0;
          d[k] = d[k + 1] = d[k + 2] = v;
        } else if (mode === 'contrast_boost') {
          const y = 0.299 * r + 0.587 * g + 0.114 * b;
          if (y > 180) { d[k] = d[k + 1] = d[k + 2] = 255; }
          else {
            d[k] = Math.max(0, Math.min(255, Math.round((r - 128) * 1.45 + 128)));
            d[k + 1] = Math.max(0, Math.min(255, Math.round((g - 128) * 1.45 + 128)));
            d[k + 2] = Math.max(0, Math.min(255, Math.round((b - 128) * 1.45 + 128)));
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
    const url = canvas.toDataURL('image/jpeg', 0.88);
    const orient = canvas.width > canvas.height ? 'l' : 'p';
    const w = Math.round(canvas.width / 1.5);
    const h = Math.round(canvas.height / 1.5);
    if (!out) out = new jsPDF({ orientation: orient, unit: 'pt', format: [w, h], compress: true });
    else out.addPage([w, h], orient);
    out.addImage(url, 'JPEG', 0, 0, w, h, undefined, 'FAST');
  }
  return new Uint8Array(out.output('arraybuffer'));
}

export async function addStudyMarginPdf(buf, rightPad = 140, bottomPad = 40) {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  for (let i = 0; i < src.getPageCount(); i++) {
    const [emb] = await out.embedPages([src.getPage(i)]);
    const nw = emb.width + Number(rightPad);
    const nh = emb.height + Number(bottomPad);
    const page = out.addPage([nw, nh]);
    page.drawPage(emb, { x: 0, y: Number(bottomPad), width: emb.width, height: emb.height });
    page.drawLine({
      start: { x: emb.width, y: 20 }, end: { x: emb.width, y: nh - 20 },
      thickness: 0.75, color: rgb(0.75, 0.74, 0.85)
    });
  }
  return new Uint8Array(await out.save());
}

export async function interleaveTwoPdfs(bufA, bufB, reverseB = true) {
  const a = await PDFDocument.load(bufA, { ignoreEncryption: true });
  const b = await PDFDocument.load(bufB, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const nA = a.getPageCount();
  const nB = b.getPageCount();
  const max = Math.max(nA, nB);
  for (let i = 0; i < max; i++) {
    if (i < nA) {
      const [pa] = await out.copyPages(a, [i]);
      out.addPage(pa);
    }
    const idxB = reverseB ? (nB - 1 - i) : i;
    if (idxB >= 0 && idxB < nB) {
      const [pb] = await out.copyPages(b, [idxB]);
      out.addPage(pb);
    }
  }
  return new Uint8Array(await out.save());
}

export async function chunkSplitPdfZip(buf, chunkSize = 5) {
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const size = Math.max(1, Number(chunkSize || 5));
  const zip = new window.JSZip();
  let parts = 0;
  for (let i = 0; i < total; i += size) {
    const indices = [];
    for (let k = i; k < Math.min(total, i + size); k++) indices.push(k);
    const out = await PDFDocument.create();
    (await out.copyPages(src, indices)).forEach(p => out.addPage(p));
    parts++;
    zip.file(`part_${String(parts).padStart(2, '0')}_p${i + 1}-${i + indices.length}.pdf`, await out.save());
  }
  return { bytes: await zip.generateAsync({ type: 'uint8array' }), parts };
}

export async function posterTilePdf(buf, pageNum = 1, cols = 2, rows = 2) {
  const { canvas } = await renderPdfPageToCanvas(buf, Number(pageNum || 1), 2.4);
  const tw = Math.floor(canvas.width / cols);
  const th = Math.floor(canvas.height / rows);
  const out = new jsPDF({ unit: 'pt', format: 'a4' });
  let first = true;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = document.createElement('canvas');
      tile.width = tw; tile.height = th;
      tile.getContext('2d').drawImage(canvas, c * tw, r * th, tw, th, 0, 0, tw, th);
      if (!first) out.addPage('a4', tw > th ? 'l' : 'p');
      first = false;
      const pw = out.internal.pageSize.getWidth() - 24;
      const ph = out.internal.pageSize.getHeight() - 24;
      const sc = Math.min(pw / tw, ph / th);
      out.addImage(tile.toDataURL('image/jpeg', 0.92), 'JPEG', 12, 12, tw * sc, th * sc);
    }
  }
  return new Uint8Array(out.output('arraybuffer'));
}

export async function stampQrSealPdf(buf, note, hashHex) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const payload = `DocuFlow Verified | ${note} | SHA256:${hashHex.slice(0, 16)}`;
  const qrCv = generateQrCanvas(payload, 220, '#171526', '#FFFFFF');
  const qrBytes = await canvasToBytes(qrCv, 'image/png', 1);
  const qrEmb = await doc.embedPng(qrBytes);
  const page = doc.getPage(0);
  const { width } = page.getSize();
  page.drawImage(qrEmb, { x: width - 86, y: 24, width: 64, height: 64 });
  page.drawText(`VERIFIED ${hashHex.slice(0, 10).toUpperCase()}`, {
    x: width - 102, y: 14, size: 6.5, font, color: rgb(0.3, 0.25, 0.65)
  });
  return new Uint8Array(await doc.save());
}

export async function thumbnailIndexPdf(buf, cols = 3) {
  const pdf = await window.pdfjsLib.getDocument({ data: buf.slice() }).promise;
  const out = new jsPDF({ unit: 'pt', format: 'a4' });
  const pw = 595.28, ph = 841.89, margin = 28, gap = 12;
  const cCount = Math.max(2, Math.min(4, Number(cols || 3)));
  const cellW = (pw - margin * 2 - gap * (cCount - 1)) / cCount;
  const cellH = cellW * 1.42;
  const rowsPerPage = Math.max(1, Math.floor((ph - 70) / (cellH + 20)));
  const perPage = cCount * rowsPerPage;

  out.setFont('helvetica', 'bold'); out.setFontSize(14);
  out.text(`PDF Page Index (${pdf.numPages} pages)`, margin, 34);

  for (let i = 1; i <= pdf.numPages; i++) {
    const slot = (i - 1) % perPage;
    if (i > 1 && slot === 0) out.addPage();
    const col = slot % cCount;
    const row = Math.floor(slot / cCount);
    const x = margin + col * (cellW + gap);
    const y = 52 + row * (cellH + 20);
    const { canvas } = await renderPdfPageToCanvas(buf, i, 0.55);
    const sc = Math.min(cellW / canvas.width, cellH / canvas.height);
    const dw = canvas.width * sc, dh = canvas.height * sc;
    out.setDrawColor(210, 206, 232); out.rect(x, y, cellW, cellH);
    out.addImage(canvas.toDataURL('image/jpeg', 0.8), 'JPEG', x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
    out.setFont('helvetica', 'normal'); out.setFontSize(9);
    out.text(`Page ${i}`, x + cellW / 2, y + cellH + 11, { align: 'center' });
  }
  return new Uint8Array(out.output('arraybuffer'));
}

export async function longScrollImagesPdf(imgList) {
  const loaded = [];
  const targetW = 595.28;
  let totalH = 24;
  for (const it of imgList) {
    const img = await loadImageFromBytes(it.bytes, it.mime || 'image/jpeg');
    const h = targetW * (img.height / img.width);
    loaded.push({ img, w: targetW - 24, h: h * ((targetW - 24) / targetW) });
    totalH += h * ((targetW - 24) / targetW) + 12;
  }
  const doc = await PDFDocument.create();
  const page = doc.addPage([targetW, Math.max(400, totalH)]);
  let y = Math.max(400, totalH) - 12;
  for (const item of loaded) {
    const cv = document.createElement('canvas');
    cv.width = Math.min(1800, item.img.width);
    cv.height = Math.round(cv.width * (item.img.height / item.img.width));
    cv.getContext('2d').drawImage(item.img, 0, 0, cv.width, cv.height);
    const emb = await doc.embedJpg(await canvasToBytes(cv, 'image/jpeg', 0.9));
    y -= item.h;
    page.drawImage(emb, { x: 12, y, width: item.w, height: item.h });
    y -= 12;
  }
  return new Uint8Array(await doc.save());
}

export async function borderFramePdf(buf, colorHex = '#7C5DFA', widthPt = 6) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const c = hexToRgbNorm(colorHex);
  const wPt = Number(widthPt || 6);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    page.drawRectangle({
      x: 14, y: 14, width: width - 28, height: height - 28,
      borderColor: rgb(c.r, c.g, c.b), borderWidth: wPt
    });
  }
  return new Uint8Array(await doc.save());
}

export async function batesNumberPdf(buf, prefix = 'DOC-', startNum = 1, digits = 5) {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.CourierBold);
  doc.getPages().forEach((page, i) => {
    const { width } = page.getSize();
    const label = `${prefix}${String(Number(startNum) + i).padStart(Number(digits || 5), '0')}`;
    const tw = font.widthOfTextAtSize(label, 10);
    page.drawText(label, { x: width - tw - 24, y: 16, size: 10, font, color: rgb(0.15, 0.15, 0.25) });
  });
  return new Uint8Array(await doc.save());
}

export async function repairNormalizePdf(buf) {
  try {
    const src = await PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false });
    const out = await PDFDocument.create();
    (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p));
    return { bytes: new Uint8Array(await out.save()), method: 'Structural PDF Re-serialization' };
  } catch (_) {
    const bytes = await compressPdf(buf, 0.9, 1.5);
    return { bytes, method: 'Raster PDF Rebuild Recovery' };
  }
}

export function plannerNotebookPdf(kind = 'lined', pagesCount = 6, title = 'My Notebook') {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pw = 595.28, ph = 841.89, count = Math.max(1, Math.min(40, Number(pagesCount || 6)));
  for (let p = 0; p < count; p++) {
    if (p > 0) doc.addPage();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(124, 93, 250);
    doc.text(`${title} • Page ${p + 1}`, 36, 36);
    doc.setDrawColor(210, 212, 228); doc.setLineWidth(0.6);

    if (kind === 'lined' || kind === 'cornell') {
      if (kind === 'cornell') {
        doc.setDrawColor(239, 68, 68);
        doc.line(150, 56, 150, ph - 110);
        doc.line(36, ph - 110, pw - 36, ph - 110);
      } else {
        doc.setDrawColor(244, 114, 182);
        doc.line(82, 56, 82, ph - 36);
      }
      doc.setDrawColor(210, 214, 232);
      for (let y = 76; y < (kind === 'cornell' ? ph - 115 : ph - 36); y += 22) {
        doc.line(36, y, pw - 36, y);
      }
    } else if (kind === 'grid') {
      for (let x = 36; x <= pw - 36; x += 18) doc.line(x, 56, x, ph - 36);
      for (let y = 56; y <= ph - 36; y += 18) doc.line(36, y, pw - 36, y);
    } else if (kind === 'dots') {
      doc.setFillColor(175, 175, 200);
      for (let x = 40; x <= pw - 40; x += 18) {
        for (let y = 60; y <= ph - 40; y += 18) doc.circle(x, y, 0.8, 'F');
      }
    } else if (kind === 'weekly') {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday / Sunday'];
      const rowH = (ph - 90) / days.length;
      days.forEach((d, idx) => {
        const y = 56 + idx * rowH;
        doc.setFillColor(242, 239, 253); doc.rect(36, y, pw - 72, 22, 'F');
        doc.rect(36, y, pw - 72, rowH - 8);
        doc.setTextColor(60, 52, 110); doc.setFontSize(10.5);
        doc.text(d, 44, y + 15);
      });
    }
  }
  return new Uint8Array(doc.output('arraybuffer'));
}

