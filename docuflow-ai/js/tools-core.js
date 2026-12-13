import * as eng from './pdf-engine.js';
import { extractPdfTextPages } from './vault.js';

function imgFilterTool(num, id, title, icon, tint, desc, op, params = []) {
  return {
    num, id, title, category: 'Images', icon, tint, desc, input: 'image', params,
    async run(ctx) {
      const res = await eng.processImageCanvas(ctx.image.bytes, op, { ...ctx.params, inMime: ctx.image.mime });
      const base = ctx.image.name.replace(/\.[^.]+$/, '');
      return {
        kind: 'image',
        name: `${base}_${id}.${res.ext}`,
        bytes: res.bytes,
        dataUrl: res.dataUrl,
        stats: `${res.width}×${res.height}px • ${(res.bytes.byteLength / 1024).toFixed(1)} KB`
      };
    }
  };
}

export const CORE_TOOLS = [
  // ==================== PDF CORE (1–25) ====================
  {
    num: 1, id: 'merge-pdf', title: 'Merge PDFs', category: 'PDF', icon: '🔗', tint: '#EDE9FE',
    desc: 'Combine 2 or more PDF files into one document', input: 'pdfs', params: [
      { key: 'outName', label: 'Output filename', type: 'text', default: 'merged_document.pdf' }
    ],
    async run(ctx) {
      const bytes = await eng.mergePdfs(ctx.pdfs.map(p => p.bytes));
      return { kind: 'file', name: ctx.params.outName || 'merged.pdf', bytes, stats: `Merged ${ctx.pdfs.length} PDFs` };
    }
  },
  {
    num: 2, id: 'split-pdf', title: 'Split PDF', category: 'PDF', icon: '✂️', tint: '#FCE7F3',
    desc: 'Extract page ranges or split every page into a ZIP', input: 'pdf', params: [
      { key: 'mode', label: 'Split Mode', type: 'select', default: 'range', options: [
        { value: 'range', label: 'Extract Page Range' }, { value: 'all_zip', label: 'All Pages → ZIP' }
      ]},
      { key: 'range', label: 'Pages (e.g. 1-3, 5)', type: 'text', default: '1-2' }
    ],
    async run(ctx) {
      const res = await eng.splitPdf(ctx.pdf.bytes, ctx.params.mode, ctx.params.range);
      const base = ctx.pdf.name.replace(/\.pdf$/i, '');
      const name = res.type === 'zip' ? `${base}_pages.zip` : `${base}_split.pdf`;
      return { kind: 'file', name, bytes: res.bytes, stats: `${res.pages} page(s) processed` };
    }
  },
  {
    num: 3, id: 'compress-pdf', title: 'Compress PDF', category: 'PDF', icon: '🗜️', tint: '#DCFCE7',
    desc: 'Shrink PDF file size while keeping readable clarity', input: 'pdf', params: [
      { key: 'preset', label: 'Compression Level', type: 'select', default: 'medium', options: [
        { value: 'extreme', label: 'Strong (Smallest Size)' },
        { value: 'medium', label: 'Balanced (Recommended)' },
        { value: 'light', label: 'High Quality' }
      ]}
    ],
    async run(ctx) {
      const map = { extreme: [0.42, 0.9], medium: [0.64, 1.15], light: [0.82, 1.4] };
      const [q, sc] = map[ctx.params.preset] || map.medium;
      const bytes = await eng.compressPdf(ctx.pdf.bytes, q, sc);
      const saved = Math.max(0, Math.round((1 - bytes.byteLength / ctx.pdf.bytes.byteLength) * 100));
      return { kind: 'file', name: `compressed_${ctx.pdf.name}`, bytes, stats: `Reduced by ${saved}% (${(bytes.byteLength / 1024).toFixed(1)} KB)` };
    }
  },
  {
    num: 4, id: 'rotate-pdf', title: 'Rotate PDF', category: 'PDF', icon: '🔄', tint: '#E0F2FE',
    desc: 'Rotate all or selected PDF pages by 90°, 180°, 270°', input: 'pdf', params: [
      { key: 'angle', label: 'Angle', type: 'select', default: '90', options: [
        { value: '90', label: '90° Clockwise' }, { value: '180', label: '180° Flip' }, { value: '270', label: '270° Counter-CW' }
      ]},
      { key: 'range', label: 'Pages ("all" or 1,3)', type: 'text', default: 'all' }
    ],
    async run(ctx) {
      const bytes = await eng.rotatePdf(ctx.pdf.bytes, Number(ctx.params.angle), ctx.params.range);
      return { kind: 'file', name: `rotated_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 5, id: 'reorder-pdf', title: 'Reorder / Organize PDF', category: 'PDF', icon: '🗂️', tint: '#FEF3C7',
    desc: 'Rearrange page sequence using custom page order', input: 'pdf', params: [
      { key: 'order', label: 'New Page Order (e.g. 2,1,3)', type: 'text', default: '1' }
    ],
    async run(ctx) {
      const arr = String(ctx.params.order || '').split(',').map(s => parseInt(s.trim(), 10)).filter(Boolean);
      const bytes = await eng.reorderPdfPages(ctx.pdf.bytes, arr);
      return { kind: 'file', name: `reordered_${ctx.pdf.name}`, bytes, stats: `Order: ${arr.join(', ')}` };
    }
  },
  {
    num: 6, id: 'delete-pages', title: 'Delete PDF Pages', category: 'PDF', icon: '🗑️', tint: '#FEE2E2',
    desc: 'Remove unwanted pages from a PDF document', input: 'pdf', params: [
      { key: 'range', label: 'Pages to Delete (e.g. 2, 4-5)', type: 'text', default: '1' }
    ],
    async run(ctx) {
      const bytes = await eng.deletePdfPages(ctx.pdf.bytes, ctx.params.range);
      return { kind: 'file', name: `trimmed_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 7, id: 'extract-pages', title: 'Extract PDF Pages', category: 'PDF', icon: '📑', tint: '#E0E7FF',
    desc: 'Create a new PDF containing only chosen pages', input: 'pdf', params: [
      { key: 'range', label: 'Pages to Extract (e.g. 1, 3-4)', type: 'text', default: '1' }
    ],
    async run(ctx) {
      const res = await eng.splitPdf(ctx.pdf.bytes, 'range', ctx.params.range);
      return { kind: 'file', name: `extracted_${ctx.pdf.name}`, bytes: res.bytes, stats: `${res.pages} page(s) extracted` };
    }
  },
  {
    num: 8, id: 'duplicate-pages', title: 'Duplicate PDF Pages', category: 'PDF', icon: '📋', tint: '#F3E8FF',
    desc: 'Clone selected pages multiple times inside a PDF', input: 'pdf', params: [
      { key: 'range', label: 'Pages to Duplicate', type: 'text', default: '1' },
      { key: 'copies', label: 'Copies per page', type: 'number', default: 2, min: 2, max: 10 }
    ],
    async run(ctx) {
      const bytes = await eng.duplicatePdfPages(ctx.pdf.bytes, ctx.params.range, Number(ctx.params.copies));
      return { kind: 'file', name: `duplicated_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 9, id: 'reverse-pdf', title: 'Reverse PDF Order', category: 'PDF', icon: '🔁', tint: '#CCFBF1',
    desc: 'Flip PDF page order from last page to first', input: 'pdf', params: [],
    async run(ctx) {
      const bytes = await eng.reversePdfPages(ctx.pdf.bytes);
      return { kind: 'file', name: `reversed_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 10, id: 'watermark-pdf', title: 'Add PDF Watermark', category: 'PDF', icon: '💧', tint: '#E0F2FE',
    desc: 'Stamp diagonal or centered text watermark across pages', input: 'pdf', params: [
      { key: 'text', label: 'Watermark Text', type: 'text', default: 'CONFIDENTIAL' },
      { key: 'opacity', label: 'Opacity', type: 'range', default: 0.25, min: 0.08, max: 0.8, step: 0.05 },
      { key: 'fontSize', label: 'Text Size', type: 'number', default: 46, min: 16, max: 96 },
      { key: 'colorHex', label: 'Color', type: 'color', default: '#7C5DFA' },
      { key: 'diagonal', label: 'Diagonal Angle', type: 'checkbox', default: true }
    ],
    async run(ctx) {
      const bytes = await eng.watermarkPdf(ctx.pdf.bytes, ctx.params.text, ctx.params);
      return { kind: 'file', name: `watermarked_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 11, id: 'page-numbers-pdf', title: 'Add Page Numbers', category: 'PDF', icon: '🔢', tint: '#FEF3C7',
    desc: 'Insert customizable Page X of Y numbering', input: 'pdf', params: [
      { key: 'position', label: 'Position', type: 'select', default: 'bottom-center', options: [
        { value: 'bottom-center', label: 'Bottom Center' }, { value: 'bottom-right', label: 'Bottom Right' },
        { value: 'bottom-left', label: 'Bottom Left' }, { value: 'top-right', label: 'Top Right' }
      ]},
      { key: 'startAt', label: 'Start Number', type: 'number', default: 1, min: 1, max: 999 },
      { key: 'format', label: 'Format', type: 'text', default: 'Page {n} of {total}' }
    ],
    async run(ctx) {
      const bytes = await eng.addPageNumbersPdf(ctx.pdf.bytes, ctx.params);
      return { kind: 'file', name: `numbered_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 12, id: 'header-footer-pdf', title: 'Add Header & Footer', category: 'PDF', icon: '📐', tint: '#EDE9FE',
    desc: 'Stamp custom document header and footer on every page', input: 'pdf', params: [
      { key: 'header', label: 'Header Text', type: 'text', default: 'DocuFlow AI Document' },
      { key: 'footer', label: 'Footer Text', type: 'text', default: 'Generated on Mobile • Confidential' }
    ],
    async run(ctx) {
      const bytes = await eng.addHeaderFooterPdf(ctx.pdf.bytes, ctx.params);
      return { kind: 'file', name: `header_footer_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 13, id: 'sign-pdf', title: 'Sign PDF (E-Signature)', category: 'PDF', icon: '✍️', tint: '#DCFCE7',
    desc: 'Draw your handwritten signature and place it onto PDF', input: 'pdf', params: [
      { key: 'sig', label: 'Draw Signature', type: 'signature_pad' },
      { key: 'pageNum', label: 'Target Page Number', type: 'number', default: 1, min: 1, max: 500 },
      { key: 'position', label: 'Placement', type: 'select', default: 'bottom-right', options: [
        { value: 'bottom-right', label: 'Bottom Right' }, { value: 'bottom-left', label: 'Bottom Left' },
        { value: 'bottom-center', label: 'Bottom Center' }, { value: 'center', label: 'Center' }
      ]},
      { key: 'scalePct', label: 'Signature Width (%)', type: 'range', default: 25, min: 10, max: 55, step: 1 }
    ],
    async run(ctx) {
      if (!ctx.signatureDataUrl) throw new Error('Please draw a signature first.');
      const sigBytes = eng.base64ToBytes(ctx.signatureDataUrl);
      const bytes = await eng.signPdfWithPng(ctx.pdf.bytes, sigBytes, ctx.params);
      return { kind: 'file', name: `signed_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 14, id: 'stamp-pdf', title: 'Stamp PDF Badge', category: 'PDF', icon: '🔖', tint: '#FEE2E2',
    desc: 'Add Approved, Paid, Draft, or Verified badge stamp', input: 'pdf', params: [
      { key: 'label', label: 'Stamp Preset', type: 'select', default: 'APPROVED', options: [
        { value: 'APPROVED', label: 'APPROVED' }, { value: 'PAID', label: 'PAID' },
        { value: 'CONFIDENTIAL', label: 'CONFIDENTIAL' }, { value: 'DRAFT', label: 'DRAFT' },
        { value: 'VERIFIED', label: 'VERIFIED' }
      ]},
      { key: 'colorHex', label: 'Stamp Color', type: 'color', default: '#10B981' },
      { key: 'range', label: 'Pages ("all" or 1)', type: 'text', default: '1' }
    ],
    async run(ctx) {
      const bytes = await eng.stampPdf(ctx.pdf.bytes, ctx.params.label, ctx.params.colorHex, ctx.params.range);
      return { kind: 'file', name: `stamped_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 15, id: 'annotate-pdf', title: 'Annotate & Highlight PDF', category: 'PDF', icon: '🖍️', tint: '#FEF3C7',
    desc: 'Draw highlights, notes, or pen marks directly on a page', input: 'pdf', params: [
      { key: 'canvas', label: 'Draw Highlight / Pen on Page', type: 'page_canvas', mode: 'annotate' }
    ],
    async run(ctx) {
      if (!ctx.canvasOverlayDataUrl) throw new Error('Draw annotations on the page preview first.');
      const bytes = await eng.bakeOverlayCanvasToPdf(ctx.pdf.bytes, ctx.canvasPageNum || 1, ctx.canvasOverlayDataUrl);
      return { kind: 'file', name: `annotated_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 16, id: 'crop-pdf', title: 'Crop PDF Margins', category: 'PDF', icon: '📐', tint: '#E0F2FE',
    desc: 'Trim white border margins around PDF pages', input: 'pdf', params: [
      { key: 'top', label: 'Top Trim (pt)', type: 'number', default: 24, min: 0, max: 200 },
      { key: 'right', label: 'Right Trim (pt)', type: 'number', default: 24, min: 0, max: 200 },
      { key: 'bottom', label: 'Bottom Trim (pt)', type: 'number', default: 24, min: 0, max: 200 },
      { key: 'left', label: 'Left Trim (pt)', type: 'number', default: 24, min: 0, max: 200 }
    ],
    async run(ctx) {
      const bytes = await eng.cropPdfMargins(ctx.pdf.bytes, ctx.params);
      return { kind: 'file', name: `cropped_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 17, id: 'resize-pdf', title: 'Resize PDF Page Size', category: 'PDF', icon: '📏', tint: '#EDE9FE',
    desc: 'Standardize all pages to A4, Letter, Legal, A5, or A3', input: 'pdf', params: [
      { key: 'targetSize', label: 'Target Paper Size', type: 'select', default: 'A4', options: [
        { value: 'A4', label: 'A4 (210×297mm)' }, { value: 'Letter', label: 'US Letter' },
        { value: 'Legal', label: 'US Legal' }, { value: 'A5', label: 'A5 Compact' }, { value: 'A3', label: 'A3 Poster' }
      ]}
    ],
    async run(ctx) {
      const bytes = await eng.resizePdfPages(ctx.pdf.bytes, ctx.params.targetSize);
      return { kind: 'file', name: `${ctx.params.targetSize}_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 18, id: 'nup-pdf', title: 'N-Up Booklet (2/4-in-1)', category: 'PDF', icon: '📰', tint: '#DCFCE7',
    desc: 'Combine 2 or 4 pages onto each sheet to save paper', input: 'pdf', params: [
      { key: 'perSheet', label: 'Pages per Sheet', type: 'select', default: '2', options: [
        { value: '2', label: '2 Pages per Sheet' }, { value: '4', label: '4 Pages per Sheet' }
      ]}
    ],
    async run(ctx) {
      const bytes = await eng.nUpPdf(ctx.pdf.bytes, Number(ctx.params.perSheet));
      return { kind: 'file', name: `${ctx.params.perSheet}up_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 19, id: 'blank-page-pdf', title: 'Insert Blank Page', category: 'PDF', icon: '📃', tint: '#F3E8FF',
    desc: 'Insert a matching blank page at start or end of PDF', input: 'pdf', params: [
      { key: 'where', label: 'Insert Position', type: 'select', default: 'end', options: [
        { value: 'end', label: 'At End' }, { value: 'start', label: 'At Start' }
      ]}
    ],
    async run(ctx) {
      const bytes = await eng.addBlankPagePdf(ctx.pdf.bytes, ctx.params.where);
      return { kind: 'file', name: `blank_added_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 20, id: 'overlay-pdf', title: 'Overlay / Stamp PDF Layer', category: 'PDF', icon: '🪟', tint: '#E0E7FF',
    desc: 'Overlay a letterhead/stamp PDF onto a base PDF', input: 'pdf_pair', params: [],
    async run(ctx) {
      const bytes = await eng.overlayTwoPdfs(ctx.pdf.bytes, ctx.pdfB.bytes);
      return { kind: 'file', name: `overlaid_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 21, id: 'extract-pdf-text', title: 'Extract Text from PDF', category: 'PDF', icon: '📝', tint: '#FEF3C7',
    desc: 'Extract readable text page-by-page as copyable .txt', input: 'pdf', params: [],
    async run(ctx) {
      const pages = await extractPdfTextPages(ctx.pdf.bytes);
      const out = pages.map(p => `--- Page ${p.page} ---\n${p.text || '(No selectable text)'}`).join('\n\n');
      return { kind: 'text', name: `${ctx.pdf.name.replace(/\.pdf$/i, '')}.txt`, text: out, stats: `${pages.length} pages extracted` };
    }
  },
  {
    num: 22, id: 'edit-metadata', title: 'Edit PDF Metadata', category: 'PDF', icon: '🏷️', tint: '#CCFBF1',
    desc: 'Update Title, Author, Subject, and Keywords tags', input: 'pdf', params: [
      { key: 'title', label: 'Title', type: 'text', default: 'Document Title' },
      { key: 'author', label: 'Author', type: 'text', default: 'Krushna Patil' },
      { key: 'subject', label: 'Subject', type: 'text', default: 'PDF Export' },
      { key: 'keywords', label: 'Keywords (comma-separated)', type: 'text', default: 'pdf, docuflow' }
    ],
    async run(ctx) {
      const bytes = await eng.editPdfMetadata(ctx.pdf.bytes, ctx.params, false);
      return { kind: 'file', name: `meta_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 23, id: 'strip-metadata', title: 'Remove PDF Metadata', category: 'PDF', icon: '🧹', tint: '#FEE2E2',
    desc: 'Scrub author, producer & hidden tags for privacy', input: 'pdf', params: [],
    async run(ctx) {
      const bytes = await eng.editPdfMetadata(ctx.pdf.bytes, {}, true);
      return { kind: 'file', name: `clean_meta_${ctx.pdf.name}`, bytes, stats: 'Title, Author, Subject & Keywords cleared' };
    }
  },
  {
    num: 24, id: 'flatten-pdf', title: 'Flatten PDF Forms', category: 'PDF', icon: '🥞', tint: '#EDE9FE',
    desc: 'Lock interactive form fields into static PDF pages', input: 'pdf', params: [],
    async run(ctx) {
      const bytes = await eng.flattenPdfForms(ctx.pdf.bytes);
      return { kind: 'file', name: `flattened_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 25, id: 'inspect-pdf', title: 'PDF Inspector & Stats', category: 'PDF', icon: '🔬', tint: '#E0F2FE',
    desc: 'Inspect page sizes, word count, forms & metadata', input: 'pdf', params: [],
    async run(ctx) {
      const st = await eng.inspectPdfStats(ctx.pdf.bytes);
      const txt = [
        `File: ${ctx.pdf.name}`,
        `Size: ${(ctx.pdf.bytes.byteLength / 1024).toFixed(1)} KB`,
        `Pages: ${st.pageCount}`,
        `Selectable Words: ${st.wordCount}`,
        `Form Fields: ${st.fieldsCount}`,
        `Title: ${st.title}`,
        `Author: ${st.author}`,
        `Creator: ${st.creator}`,
        `Dimensions:\n${st.sizes.join('\n')}`
      ].join('\n');
      return { kind: 'text', text: txt, stats: `${st.pageCount} pages • ${st.wordCount} words` };
    }
  },

  // ==================== IMAGE STUDIO (26–50) ====================
  {
    num: 26, id: 'images-to-pdf', title: 'Images to PDF', category: 'Images', icon: '🖼️', tint: '#EDE9FE',
    desc: 'Convert multiple JPG/PNG/WebP photos into one PDF', input: 'images', params: [
      { key: 'pageSize', label: 'Page Layout', type: 'select', default: 'A4', options: [
        { value: 'A4', label: 'A4 Fit' }, { value: 'Letter', label: 'Letter Fit' }, { value: 'Fit', label: 'Original Image Size' }
      ]},
      { key: 'margin', label: 'Margin (pt)', type: 'number', default: 16, min: 0, max: 60 }
    ],
    async run(ctx) {
      const bytes = await eng.imagesToPdf(ctx.images, ctx.params);
      return { kind: 'file', name: `photos_${Date.now()}.pdf`, bytes, stats: `${ctx.images.length} photo(s) → PDF` };
    }
  },
  {
    num: 27, id: 'pdf-to-png', title: 'PDF to PNG Images', category: 'Images', icon: '🖼️', tint: '#E0F2FE',
    desc: 'Render PDF pages into crisp lossless PNG images', input: 'pdf', params: [
      { key: 'range', label: 'Pages ("all" or 1-3)', type: 'text', default: 'all' },
      { key: 'scale', label: 'Resolution Scale', type: 'select', default: '1.8', options: [
        { value: '1.2', label: 'Standard (1.2x)' }, { value: '1.8', label: 'HD (1.8x)' }, { value: '2.4', label: 'Ultra (2.4x)' }
      ]}
    ],
    async run(ctx) {
      const res = await eng.pdfToImagesZip(ctx.pdf.bytes, 'png', Number(ctx.params.scale), 1, ctx.params.range);
      const base = ctx.pdf.name.replace(/\.pdf$/i, '');
      return {
        kind: res.isZip ? 'file' : 'image',
        name: `${base}_pages.${res.ext}`,
        bytes: res.bytes,
        dataUrl: res.previewDataUrl,
        stats: `Exported ${res.count} PNG page(s)`
      };
    }
  },
  {
    num: 28, id: 'pdf-to-jpg', title: 'PDF to JPG Images', category: 'Images', icon: '📸', tint: '#FEF3C7',
    desc: 'Convert PDF pages into lightweight JPG photos', input: 'pdf', params: [
      { key: 'range', label: 'Pages ("all" or 1-2)', type: 'text', default: 'all' },
      { key: 'quality', label: 'JPEG Quality', type: 'range', default: 0.88, min: 0.4, max: 1, step: 0.04 }
    ],
    async run(ctx) {
      const res = await eng.pdfToImagesZip(ctx.pdf.bytes, 'jpg', 1.6, Number(ctx.params.quality), ctx.params.range);
      const base = ctx.pdf.name.replace(/\.pdf$/i, '');
      return {
        kind: res.isZip ? 'file' : 'image',
        name: `${base}_jpg.${res.ext}`,
        bytes: res.bytes,
        dataUrl: res.previewDataUrl,
        stats: `Exported ${res.count} JPG page(s)`
      };
    }
  },
  imgFilterTool(29, 'compress-image', 'Compress Image', '🗜️', '#DCFCE7', 'Reduce photo size in KB with quality slider', 'convert', [
    { key: 'formatMime', label: 'Output Format', type: 'select', default: 'image/jpeg', options: [
      { value: 'image/jpeg', label: 'JPEG (Smallest)' }, { value: 'image/webp', label: 'WebP (Modern)' }
    ]},
    { key: 'quality', label: 'Quality (0.2–0.95)', type: 'range', default: 0.65, min: 0.2, max: 0.95, step: 0.05 }
  ]),
  imgFilterTool(30, 'resize-image', 'Resize Image', '📐', '#E0E7FF', 'Scale image to exact pixel width & height', 'resize', [
    { key: 'width', label: 'Width (px)', type: 'number', default: 1080, min: 32, max: 4096 },
    { key: 'height', label: 'Height (px, 0=auto)', type: 'number', default: 0, min: 0, max: 4096 }
  ]),
  imgFilterTool(31, 'crop-image', 'Crop Image Ratio', '✂️', '#FCE7F3', 'Center-crop photo to 1:1, 4:3, 16:9, or A4', 'crop_ratio', [
    { key: 'ratio', label: 'Aspect Ratio', type: 'select', default: '1:1', options: [
      { value: '1:1', label: '1:1 Square' }, { value: '4:3', label: '4:3 Classic' },
      { value: '16:9', label: '16:9 Widescreen' }, { value: '3:4', label: '3:4 Portrait' }, { value: '210:297', label: 'A4 Document' }
    ]}
  ]),
  imgFilterTool(32, 'convert-image', 'PNG / JPG / WebP Converter', '🔄', '#E0F2FE', 'Convert between PNG, JPG, and WebP formats', 'convert', [
    { key: 'formatMime', label: 'Convert To', type: 'select', default: 'image/png', options: [
      { value: 'image/png', label: 'PNG (Lossless)' }, { value: 'image/jpeg', label: 'JPG' }, { value: 'image/webp', label: 'WebP' }
    ]},
    { key: 'quality', label: 'Quality', type: 'range', default: 0.92, min: 0.4, max: 1, step: 0.04 }
  ]),
  imgFilterTool(33, 'rotate-flip-image', 'Rotate & Flip Image', '🔁', '#FEF3C7', 'Rotate 90°/180°/270° and mirror horizontally/vertically', 'rotate_flip', [
    { key: 'angle', label: 'Rotate', type: 'select', default: '90', options: [
      { value: '0', label: '0°' }, { value: '90', label: '90°' }, { value: '180', label: '180°' }, { value: '270', label: '270°' }
    ]},
    { key: 'flipH', label: 'Flip Horizontal', type: 'checkbox', default: false },
    { key: 'flipV', label: 'Flip Vertical', type: 'checkbox', default: false }
  ]),
  imgFilterTool(34, 'grayscale-image', 'Grayscale / B&W Photo', '⚫', '#F3F4F6', 'Convert color photos to clean monochrome tones', 'grayscale'),
  imgFilterTool(35, 'doc-photo-enhancer', 'Document Photo Enhancer', '✨', '#EDE9FE', 'Whiten paper background & sharpen text contrast', 'doc_enhance'),
  imgFilterTool(36, 'tune-image', 'Brightness & Contrast', '☀️', '#FEF3C7', 'Fine-tune photo brightness, contrast, saturation', 'tune', [
    { key: 'brightness', label: 'Brightness (%)', type: 'range', default: 110, min: 40, max: 200, step: 5 },
    { key: 'contrast', label: 'Contrast (%)', type: 'range', default: 120, min: 40, max: 220, step: 5 },
    { key: 'saturate', label: 'Saturation (%)', type: 'range', default: 105, min: 0, max: 200, step: 5 }
  ]),
  imgFilterTool(37, 'blur-pixelate', 'Privacy Pixelate Image', '🌫️', '#FEE2E2', 'Pixelate or blur sensitive images before sharing', 'pixelate', [
    { key: 'blockSize', label: 'Pixel Block Size', type: 'range', default: 16, min: 6, max: 48, step: 2 }
  ]),
  imgFilterTool(38, 'invert-image', 'Invert / Negative Colors', '🌓', '#E0E7FF', 'Create negative or dark-mode inverted image', 'invert'),
  imgFilterTool(39, 'sepia-image', 'Sepia & Vintage Filter', '🎞️', '#FEF3C7', 'Apply classic warm sepia or vintage film look', 'sepia', [
    { key: 'preset', label: 'Tone', type: 'select', default: 'sepia', options: [
      { value: 'sepia', label: 'Classic Sepia' }, { value: 'vintage', label: 'Warm Vintage' }
    ]}
  ]),
  imgFilterTool(40, 'watermark-image', 'Add Image Watermark', '💧', '#E0F2FE', 'Overlay custom text watermark on photos', 'watermark', [
    { key: 'text', label: 'Watermark Text', type: 'text', default: '© DocuFlow AI' },
    { key: 'opacity', label: 'Opacity', type: 'range', default: 0.4, min: 0.1, max: 0.9, step: 0.05 },
    { key: 'color', label: 'Color', type: 'color', default: '#7C5DFA' }
  ]),
  imgFilterTool(41, 'border-image', 'Add Image Border / Frame', '🖼️', '#DCFCE7', 'Add clean colored or white gallery padding frame', 'border', [
    { key: 'borderPx', label: 'Border Size (px)', type: 'range', default: 32, min: 6, max: 120, step: 2 },
    { key: 'borderColor', label: 'Frame Color', type: 'color', default: '#FFFFFF' }
  ]),
  {
    num: 42, id: 'combine-images', title: 'Combine / Collage Images', category: 'Images', icon: '🧩', tint: '#FCE7F3',
    desc: 'Stitch multiple photos vertically, horizontally, or 2×2 grid', input: 'images', params: [
      { key: 'layout', label: 'Layout', type: 'select', default: 'vertical', options: [
        { value: 'vertical', label: 'Vertical Stitch' }, { value: 'horizontal', label: 'Side-by-Side' }, { value: 'grid', label: '2×2 Grid Collage' }
      ]}
    ],
    async run(ctx) {
      const res = await eng.combineImagesCollage(ctx.images.map(i => i.bytes), ctx.params.layout);
      return { kind: 'image', name: `collage_${Date.now()}.jpg`, bytes: res.bytes, dataUrl: res.dataUrl, stats: `Combined ${ctx.images.length} images` };
    }
  },
  {
    num: 43, id: 'split-image-tiles', title: 'Split Image Grid Tiles', category: 'Images', icon: '⊞', tint: '#E0E7FF',
    desc: 'Slice any image into NxM grid tiles and pack into ZIP', input: 'image', params: [
      { key: 'cols', label: 'Columns', type: 'number', default: 2, min: 1, max: 5 },
      { key: 'rows', label: 'Rows', type: 'number', default: 2, min: 1, max: 5 }
    ],
    async run(ctx) {
      const res = await eng.splitImageToTilesZip(ctx.image.bytes, Number(ctx.params.cols), Number(ctx.params.rows));
      return { kind: 'file', name: `tiles_${ctx.image.name.replace(/\.[^.]+$/, '')}.zip`, bytes: res.bytes, dataUrl: res.previewUrl };
    }
  },
  {
    num: 44, id: 'passport-photo-sheet', title: 'Passport Photo A4 Sheet', category: 'Images', icon: '🪪', tint: '#DCFCE7',
    desc: 'Tile a portrait photo onto printable A4 passport sheet PDF', input: 'image', params: [
      { key: 'count', label: 'Number of Copies', type: 'select', default: '8', options: [
        { value: '4', label: '4 Photos' }, { value: '8', label: '8 Photos' }, { value: '12', label: '12 Photos' }, { value: '16', label: '16 Photos' }
      ]}
    ],
    async run(ctx) {
      const res = await eng.makePassportSheet(ctx.image.bytes, Number(ctx.params.count));
      return { kind: 'file', name: `passport_sheet_${ctx.params.count}.pdf`, bytes: res.pdfBytes, dataUrl: res.dataUrl, stats: `A4 print sheet with ${ctx.params.count} photos` };
    }
  },
  {
    num: 45, id: 'color-palette', title: 'Image Color Palette', category: 'Images', icon: '🎨', tint: '#FEF3C7',
    desc: 'Extract top dominant HEX colors from any image', input: 'image', params: [],
    async run(ctx) {
      const colors = await eng.extractColorPalette(ctx.image.bytes);
      return { kind: 'text', text: `Dominant Colors in ${ctx.image.name}:\n\n${colors.map((c, i) => `${i + 1}. ${c}`).join('\n')}` };
    }
  },
  imgFilterTool(46, 'circle-avatar', 'Round Avatar Cropper', '⭕', '#F3E8FF', 'Crop photo into a transparent circular PNG avatar', 'circle'),
  imgFilterTool(47, 'strip-exif', 'Remove Image EXIF Data', '🛡️', '#FEE2E2', 'Strip hidden GPS location & camera EXIF tags cleanly', 'convert', [
    { key: 'formatMime', label: 'Clean Output Format', type: 'select', default: 'image/jpeg', options: [
      { value: 'image/jpeg', label: 'Clean JPEG' }, { value: 'image/png', label: 'Clean PNG' }
    ]}
  ]),
  {
    num: 48, id: 'image-to-base64', title: 'Image to Base64 URI', category: 'Images', icon: '🧬', tint: '#E0F2FE',
    desc: 'Encode any image into Data URI & HTML img snippet', input: 'image', params: [],
    async run(ctx) {
      const b64 = eng.bytesToBase64(ctx.image.bytes);
      const uri = `data:${ctx.image.mime || 'image/png'};base64,${b64}`;
      return { kind: 'text', text: `${uri}\n\n<!-- HTML -->\n<img src="${uri}" alt="${ctx.image.name}">`, stats: `${uri.length} characters` };
    }
  },
  {
    num: 49, id: 'base64-to-image', title: 'Base64 to Image', category: 'Images', icon: '🪄', tint: '#EDE9FE',
    desc: 'Decode Base64 / Data URI text back into PNG image', input: 'text', params: [
      { key: 'outName', label: 'Filename', type: 'text', default: 'decoded_image.png' }
    ],
    async run(ctx) {
      const bytes = eng.base64ToBytes(ctx.text);
      const res = await eng.processImageCanvas(bytes, 'convert', { formatMime: 'image/png' });
      return { kind: 'image', name: ctx.params.outName || 'decoded.png', bytes: res.bytes, dataUrl: res.dataUrl };
    }
  },
  {
    num: 50, id: 'svg-to-png-pdf', title: 'SVG to PNG / PDF', category: 'Images', icon: '✒️', tint: '#CCFBF1',
    desc: 'Render SVG vector markup into crisp PNG or PDF', input: 'text', params: [
      { key: 'outType', label: 'Output Format', type: 'select', default: 'png', options: [
        { value: 'png', label: 'High-Res PNG' }, { value: 'pdf', label: 'A4 Vector/Raster PDF' }
      ]}
    ],
    async run(ctx) {
      const svg = ctx.text?.trim() || '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" rx="64" fill="#7C5DFA"/><circle cx="200" cy="200" r="110" fill="#fff"/></svg>';
      const res = await eng.svgToPngOrPdf(svg, ctx.params.outType);
      return ctx.params.outType === 'pdf'
        ? { kind: 'file', name: 'vector_export.pdf', bytes: res.pdfBytes, dataUrl: res.dataUrl }
        : { kind: 'image', name: 'vector_export.png', bytes: res.pngBytes, dataUrl: res.dataUrl };
    }
  }
];
