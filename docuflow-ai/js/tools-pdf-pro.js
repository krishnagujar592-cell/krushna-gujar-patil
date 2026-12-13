import * as eng from './pdf-engine.js';
import { extractPdfTextPages, sha256Hex } from './vault.js';

export const PDF_PRO_TOOLS = [
  {
    num: 101, id: 'split-even-odd', title: 'Split Odd / Even PDF Pages', category: 'PDF', icon: '⚡', tint: '#EDE9FE',
    desc: 'Extract only Odd (1,3,5) or Even (2,4,6) pages for 2-sided print', input: 'pdf', params: [
      { key: 'parity', label: 'Select Pages', type: 'select', default: 'odd', options: [
        { value: 'odd', label: 'Odd Pages (1, 3, 5...)' }, { value: 'even', label: 'Even Pages (2, 4, 6...)' }
      ]}
    ],
    async run(ctx) {
      const res = await eng.splitEvenOddPdf(ctx.pdf.bytes, ctx.params.parity);
      return { kind: 'file', name: `${ctx.params.parity}_${ctx.pdf.name}`, bytes: res.bytes, stats: `${res.count} ${ctx.params.parity} pages extracted` };
    }
  },
  {
    num: 102, id: 'booklet-pdf', title: 'PDF Booklet Fold Maker', category: 'PDF', icon: '📚', tint: '#E0F2FE',
    desc: 'Reorder & pair pages into A4 landscape saddle-stitch booklet', input: 'pdf', params: [],
    async run(ctx) {
      const res = await eng.bookletImposePdf(ctx.pdf.bytes);
      return { kind: 'file', name: `booklet_${ctx.pdf.name}`, bytes: res.bytes, stats: `${res.sheets} printable booklet sheet(s)` };
    }
  },
  {
    num: 103, id: 'grayscale-pdf', title: 'Grayscale / B&W PDF', category: 'PDF', icon: '🖨️', tint: '#F3F4F6',
    desc: 'Convert color PDF into crisp ink-saving grayscale or B&W', input: 'pdf', params: [
      { key: 'mode', label: 'Ink Mode', type: 'select', default: 'grayscale', options: [
        { value: 'grayscale', label: 'Smooth Grayscale' }, { value: 'bw', label: 'Crisp High-Contrast B&W' }
      ]}
    ],
    async run(ctx) {
      const bytes = await eng.transformPdfPixelFilter(ctx.pdf.bytes, ctx.params.mode);
      return { kind: 'file', name: `${ctx.params.mode}_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 104, id: 'dark-mode-pdf', title: 'Dark Mode Invert PDF', category: 'PDF', icon: '🌙', tint: '#1E1B2E',
    desc: 'Invert bright white PDF pages to easy-on-eyes night mode', input: 'pdf', params: [],
    async run(ctx) {
      const bytes = await eng.transformPdfPixelFilter(ctx.pdf.bytes, 'invert');
      return { kind: 'file', name: `dark_${ctx.pdf.name}`, bytes, stats: 'Night reading mode inverted' };
    }
  },
  {
    num: 105, id: 'study-margin-pdf', title: 'Add Study / Notes Margin', category: 'PDF', icon: '📝', tint: '#FEF3C7',
    desc: 'Expand blank right/bottom margin on PDF pages for notes', input: 'pdf', params: [
      { key: 'rightPad', label: 'Extra Right Margin (pt)', type: 'number', default: 150, min: 0, max: 350 },
      { key: 'bottomPad', label: 'Extra Bottom Margin (pt)', type: 'number', default: 40, min: 0, max: 300 }
    ],
    async run(ctx) {
      const bytes = await eng.addStudyMarginPdf(ctx.pdf.bytes, ctx.params.rightPad, ctx.params.bottomPad);
      return { kind: 'file', name: `notes_margin_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 106, id: 'interleave-pdfs', title: 'Interleave Front & Back PDFs', category: 'PDF', icon: '🔀', tint: '#DCFCE7',
    desc: 'Alternate pages A1, B1, A2, B2 from two PDF scans', input: 'pdf_pair', params: [
      { key: 'reverseB', label: 'Reverse PDF B Order (ADF Back Scan)', type: 'checkbox', default: true }
    ],
    async run(ctx) {
      const bytes = await eng.interleaveTwoPdfs(ctx.pdf.bytes, ctx.pdfB.bytes, ctx.params.reverseB);
      return { kind: 'file', name: `interleaved_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 107, id: 'chunk-split-pdf', title: 'Split PDF Every N Pages', category: 'PDF', icon: '📦', tint: '#FCE7F3',
    desc: 'Divide a large PDF into equal N-page parts inside a ZIP', input: 'pdf', params: [
      { key: 'chunkSize', label: 'Pages per Part', type: 'number', default: 3, min: 1, max: 100 }
    ],
    async run(ctx) {
      const res = await eng.chunkSplitPdfZip(ctx.pdf.bytes, ctx.params.chunkSize);
      return { kind: 'file', name: `${ctx.pdf.name.replace(/\.pdf$/i, '')}_parts.zip`, bytes: res.bytes, stats: `Split into ${res.parts} PDF files` };
    }
  },
  {
    num: 108, id: 'poster-tile-pdf', title: 'PDF Poster Tiler (2×2 A4)', category: 'PDF', icon: '🪧', tint: '#E0E7FF',
    desc: 'Split a PDF page across 4 printable A4 poster sheets', input: 'pdf', params: [
      { key: 'pageNum', label: 'Page Number to Tile', type: 'number', default: 1, min: 1, max: 500 },
      { key: 'grid', label: 'Poster Grid', type: 'select', default: '2x2', options: [
        { value: '2x2', label: '2×2 (4 A4 Sheets)' }, { value: '3x3', label: '3×3 (9 A4 Sheets)' }
      ]}
    ],
    async run(ctx) {
      const [c, r] = ctx.params.grid.split('x').map(Number);
      const bytes = await eng.posterTilePdf(ctx.pdf.bytes, ctx.params.pageNum, c, r);
      return { kind: 'file', name: `poster_${ctx.params.grid}_${ctx.pdf.name}`, bytes, stats: `${c * r} printable poster sheets` };
    }
  },
  {
    num: 109, id: 'qr-seal-pdf', title: 'QR Verification Seal PDF', category: 'PDF', icon: '🔐', tint: '#CCFBF1',
    desc: 'Stamp SHA-256 verification QR code onto PDF page 1', input: 'pdf', params: [
      { key: 'note', label: 'Verification Label', type: 'text', default: 'DocuFlow Official Copy' }
    ],
    async run(ctx) {
      const hash = await sha256Hex(ctx.pdf.bytes);
      const bytes = await eng.stampQrSealPdf(ctx.pdf.bytes, ctx.params.note, hash);
      return { kind: 'file', name: `verified_qr_${ctx.pdf.name}`, bytes, stats: `SHA-256: ${hash.slice(0, 12)}...` };
    }
  },
  {
    num: 110, id: 'thumbnail-index-pdf', title: 'PDF Contact Sheet Index', category: 'PDF', icon: '🗂️', tint: '#F3E8FF',
    desc: 'Create a visual thumbnail index overview sheet of all pages', input: 'pdf', params: [
      { key: 'cols', label: 'Thumbnails per Row', type: 'select', default: '3', options: [
        { value: '2', label: '2 Columns (Large)' }, { value: '3', label: '3 Columns' }, { value: '4', label: '4 Columns (Compact)' }
      ]}
    ],
    async run(ctx) {
      const bytes = await eng.thumbnailIndexPdf(ctx.pdf.bytes, Number(ctx.params.cols));
      return { kind: 'file', name: `index_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 111, id: 'long-scroll-pdf', title: 'Images → Long Scroll PDF', category: 'PDF', icon: '📜', tint: '#E0F2FE',
    desc: 'Stitch photos into one continuous gapless scrolling PDF', input: 'images', params: [],
    async run(ctx) {
      const bytes = await eng.longScrollImagesPdf(ctx.images);
      return { kind: 'file', name: `long_scroll_${Date.now()}.pdf`, bytes, stats: `${ctx.images.length} image(s) stitched continuously` };
    }
  },
  {
    num: 112, id: 'border-pdf', title: 'Add Page Border to PDF', category: 'PDF', icon: '🖼️', tint: '#EDE9FE',
    desc: 'Draw a clean colored decorative frame around every PDF page', input: 'pdf', params: [
      { key: 'colorHex', label: 'Border Color', type: 'color', default: '#7C5DFA' },
      { key: 'widthPt', label: 'Border Thickness (pt)', type: 'range', default: 4, min: 1, max: 16, step: 1 }
    ],
    async run(ctx) {
      const bytes = await eng.borderFramePdf(ctx.pdf.bytes, ctx.params.colorHex, ctx.params.widthPt);
      return { kind: 'file', name: `framed_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 113, id: 'bates-number-pdf', title: 'Bates Legal Numbering', category: 'PDF', icon: '⚖️', tint: '#FEF3C7',
    desc: 'Apply sequential legal/office Bates IDs (DOC-00001...)', input: 'pdf', params: [
      { key: 'prefix', label: 'Prefix', type: 'text', default: 'DOC-' },
      { key: 'startNum', label: 'Start Number', type: 'number', default: 1, min: 1, max: 99999 },
      { key: 'digits', label: 'Zero Pad Digits', type: 'number', default: 5, min: 3, max: 8 }
    ],
    async run(ctx) {
      const bytes = await eng.batesNumberPdf(ctx.pdf.bytes, ctx.params.prefix, ctx.params.startNum, ctx.params.digits);
      return { kind: 'file', name: `bates_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 114, id: 'mirror-pdf', title: 'Mirror / Flip PDF Pages', category: 'PDF', icon: '🪞', tint: '#FCE7F3',
    desc: 'Flip PDF pages horizontally for iron-on or glass prints', input: 'pdf', params: [],
    async run(ctx) {
      const bytes = await eng.transformPdfPixelFilter(ctx.pdf.bytes, 'mirror');
      return { kind: 'file', name: `mirrored_${ctx.pdf.name}`, bytes };
    }
  },
  {
    num: 115, id: 'repair-pdf', title: 'Repair / Rebuild PDF', category: 'PDF', icon: '🔧', tint: '#DCFCE7',
    desc: 'Normalize cross-references or rebuild damaged PDF files', input: 'pdf', params: [],
    async run(ctx) {
      const res = await eng.repairNormalizePdf(ctx.pdf.bytes);
      return { kind: 'file', name: `repaired_${ctx.pdf.name}`, bytes: res.bytes, stats: res.method };
    }
  },
  {
    num: 116, id: 'extract-pdf-links', title: 'Extract Links & Emails from PDF', category: 'PDF', icon: '🔗', tint: '#E0F2FE',
    desc: 'Scan PDF pages for all URLs, email addresses & phone numbers', input: 'pdf', params: [],
    async run(ctx) {
      const pages = await extractPdfTextPages(ctx.pdf.bytes);
      const txt = pages.map(p => p.text).join('\n');
      const urls = [...new Set(txt.match(/https?:\/\/[^\s)>"']+/gi) || [])];
      const emails = [...new Set(txt.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [])];
      const phones = [...new Set(txt.match(/(?:\+?\d[\d\s-]{8,14}\d)/g) || [])];
      const report = [
        `URLs (${urls.length}):\n${urls.join('\n') || '(none)'}`,
        `\nEmails (${emails.length}):\n${emails.join('\n') || '(none)'}`,
        `\nPhone Numbers (${phones.length}):\n${phones.join('\n') || '(none)'}`
      ].join('\n');
      return { kind: 'text', name: `links_${ctx.pdf.name}.txt`, text: report };
    }
  },
  {
    num: 117, id: 'keyword-finder-pdf', title: 'PDF Keyword Page Locator', category: 'PDF', icon: '🎯', tint: '#FEF3C7',
    desc: 'Search any keyword across all pages & extract matching lines', input: 'pdf', params: [
      { key: 'keyword', label: 'Keyword or Phrase', type: 'text', default: 'Invoice' }
    ],
    async run(ctx) {
      const kw = (ctx.params.keyword || '').trim().toLowerCase();
      if (!kw) throw new Error('Enter a keyword to search');
      const pages = await extractPdfTextPages(ctx.pdf.bytes);
      const hits = [];
      for (const p of pages) {
        const lines = p.text.split('\n').filter(l => l.toLowerCase().includes(kw));
        lines.forEach(l => hits.push(`[Page ${p.page}] ${l.trim()}`));
      }
      return {
        kind: 'text',
        text: hits.length
          ? `Found ${hits.length} match(es) for "${ctx.params.keyword}":\n\n${hits.join('\n\n')}`
          : `No occurrences of "${ctx.params.keyword}" found in ${pages.length} pages.`
      };
    }
  },
  {
    num: 118, id: 'weekly-planner-pdf', title: 'Weekly Planner PDF Maker', category: 'PDF', icon: '📅', tint: '#EDE9FE',
    desc: 'Generate a printable Monday–Sunday A4 weekly planner PDF', input: 'none', params: [
      { key: 'title', label: 'Planner Title', type: 'text', default: 'Weekly Focus Planner' },
      { key: 'pages', label: 'Number of Weeks (Pages)', type: 'number', default: 4, min: 1, max: 24 }
    ],
    async run(ctx) {
      const bytes = eng.plannerNotebookPdf('weekly', ctx.params.pages, ctx.params.title);
      return { kind: 'file', name: 'weekly_planner.pdf', bytes };
    }
  },
  {
    num: 119, id: 'notebook-template-pdf', title: 'Lined / Dot / Cornell PDF', category: 'PDF', icon: '📓', tint: '#E0E7FF',
    desc: 'Create printable ruled, dot-grid, graph, or Cornell note PDFs', input: 'none', params: [
      { key: 'kind', label: 'Paper Style', type: 'select', default: 'cornell', options: [
        { value: 'cornell', label: 'Cornell Study Notes' },
        { value: 'lined', label: 'Ruled Notebook' },
        { value: 'dots', label: 'Bullet Journal Dot Grid' },
        { value: 'grid', label: 'Graph / Math Grid' }
      ]},
      { key: 'pages', label: 'Pages Count', type: 'number', default: 8, min: 1, max: 40 },
      { key: 'title', label: 'Header Name', type: 'text', default: 'Study Notebook' }
    ],
    async run(ctx) {
      const bytes = eng.plannerNotebookPdf(ctx.params.kind, ctx.params.pages, ctx.params.title);
      return { kind: 'file', name: `${ctx.params.kind}_notebook.pdf`, bytes };
    }
  },
  {
    num: 120, id: 'contrast-boost-pdf', title: 'Faded Scan Clarity Boost PDF', category: 'PDF', icon: '✨', tint: '#DCFCE7',
    desc: 'Sharpen faded scanned PDF pages & whiten dull paper noise', input: 'pdf', params: [],
    async run(ctx) {
      const bytes = await eng.transformPdfPixelFilter(ctx.pdf.bytes, 'contrast_boost');
      return { kind: 'file', name: `enhanced_${ctx.pdf.name}`, bytes, stats: 'Paper whitened & contrast boosted' };
    }
  }
];
