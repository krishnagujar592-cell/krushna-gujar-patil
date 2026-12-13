import {
  AG, state, setGoogleUser, setGeminiCfg, setOAuthCfg, setIosTheme, togglePinnedDoc,
  addActivity, formatBytes, formatDate, escapeHtml
} from './state.js';
import {
  loadVault, readFileBytes, saveBytesToVault, renameVaultDoc, deleteVaultDoc,
  exportToDownloads, listDownloadsFiles, importPickedFiles, extractPdfTextPages,
  guessKind, ensurePdfThumb
} from './vault.js';
import {
  askAiAssistant, verifyGoogleAccessToken, listGoogleDrivePdfs, downloadGoogleDriveFile
} from './google-ai.js';
import { ALL_TOOLS, TOOL_CATEGORIES, getToolById } from './tools-registry.js';
import { textToPdfBytes, bytesToBase64, mergePdfs } from './pdf-engine.js';
import { initScanner } from './scanner.js';
import { initReader } from './reader.js';
import { initToolRunner } from './tool-runner.js';

let scannerCtrl, readerCtrl, toolCtrl;
let aiAttachedImage = null;

const IOS_THEMES = [
  { id: 'liquid-light', label: 'Liquid Glass', icon: '🫧', bg: 'linear-gradient(135deg,#EAE4FF,#BEEFFF)' },
  { id: 'liquid-dark', label: 'Liquid Dark', icon: '🌙', bg: 'linear-gradient(135deg,#1D1936,#102B48)' },
  { id: 'frost-white', label: 'iOS Frost', icon: '❄️', bg: 'linear-gradient(135deg,#FFFFFF,#EDEAFD)' }
];

async function boot() {
  applyIosTheme();
  AG.on('theme', () => {
    if (!AG.storage.get('ios_theme', null)) {
      state.iosTheme = AG.theme?.dark ? 'liquid-dark' : 'liquid-light';
    }
    applyIosTheme();
  });

  await loadVault();

  scannerCtrl = initScanner({
    onRequestClose: () => scannerCtrl.close(),
    onSaved: (doc) => {
      scannerCtrl.close();
      renderAll();
      readerCtrl.open(doc, { mode: 'pages' });
    }
  });

  readerCtrl = initReader({
    onRequestClose: () => readerCtrl.close(),
    onAskAi: (doc, fullText) => openAiChat(doc, fullText),
    onMore: (doc) => openDocSheet(doc),
    onProgress: () => renderHome()
  });

  toolCtrl = initToolRunner({
    onRequestClose: () => toolCtrl.close(),
    onVaultChanged: () => renderAll(),
    onFavoritesChanged: () => renderTools(),
    onOpenReader: (doc) => {
      toolCtrl.close();
      readerCtrl.open(doc);
    }
  });

  bindNavigation();
  bindHomeActions();
  bindToolsActions();
  bindFilesActions();
  bindAiChat();
  bindBackHandler();
  handleIntents();

  renderAll();
  hydratePdfThumbnails();
}

function applyIosTheme() {
  const thm = state.iosTheme || 'liquid-light';
  document.documentElement.setAttribute('data-ios-theme', thm);
  document.documentElement.setAttribute('data-theme', thm === 'liquid-dark' ? 'dark' : 'light');
  const cyc = document.getElementById('btn-theme-cycle');
  if (cyc) {
    const meta = IOS_THEMES.find(t => t.id === thm) || IOS_THEMES[0];
    cyc.textContent = meta.icon;
  }
  syncStatusBar();
}

function syncStatusBar() {
  try { AG.ui.statusBar({ color: 'var(--bg-page)' }); } catch (_) {}
}

function sortedDocs(list = state.docs) {
  return [...list].sort((a, b) => {
    const pa = state.pinnedIds.has(a.id) ? 1 : 0;
    const pb = state.pinnedIds.has(b.id) ? 1 : 0;
    if (pa !== pb) return pb - pa;
    return (b.mtime || 0) - (a.mtime || 0);
  });
}

function renderAll() {
  renderHome();
  renderTools();
  renderFiles();
  renderProfile();
  hydratePdfThumbnails();
}

async function hydratePdfThumbnails() {
  for (const doc of state.docs.slice(0, 12)) {
    if (doc.kind !== 'pdf' || doc.thumbPath) continue;
    const url = await ensurePdfThumb(doc);
    if (url) {
      document.querySelectorAll(`.doc-row[data-doc-id="${doc.id}"] .doc-thumb`).forEach(el => {
        el.innerHTML = `<img src="${url}" alt="">`;
      });
    }
  }
}

// ==================== NAVIGATION & BACK ====================
function switchTab(tab) {
  state.activeTab = tab;
  document.querySelectorAll('.tab-view').forEach(el => el.classList.toggle('is-active', el.id === `tab-${tab}`));
  document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.toggle('is-active', btn.dataset.tab === tab));
  if (tab === 'tools') renderTools();
  if (tab === 'files') renderFiles();
  if (tab === 'profile') renderProfile();
}

function bindNavigation() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.onclick = () => {
      AG.device.haptic('selection');
      switchTab(btn.dataset.tab);
    };
  });
  document.getElementById('fab-scan').onclick = () => {
    AG.device.haptic('medium');
    scannerCtrl.open();
  };
}

function bindBackHandler() {
  AG.onBack(() => {
    if (document.getElementById('overlay-sheet').classList.contains('is-open')) { closeDocSheet(); return true; }
    if (document.getElementById('overlay-modal').classList.contains('is-open')) { closeModal(); return true; }
    if (document.getElementById('overlay-ai').classList.contains('is-open')) { closeAiChat(); return true; }
    if (toolCtrl.isOpen()) { toolCtrl.close(); return true; }
    if (readerCtrl.isOpen()) { readerCtrl.close(); return true; }
    if (scannerCtrl.isOpen()) { scannerCtrl.close(); return true; }
    if (state.activeTab !== 'home') { switchTab('home'); return true; }
    return false;
  });
}

// ==================== HOME SCREEN ====================
function renderHome() {
  const user = state.googleUser;
  const avatar = document.getElementById('home-avatar');
  const nameEl = document.getElementById('home-user-name');
  const pillText = document.getElementById('home-google-pill-text');
  const driveSub = document.getElementById('home-drive-sub');

  if (user) {
    avatar.innerHTML = user.picture
      ? `<img src="${escapeHtml(user.picture)}" alt="Avatar">`
      : `<span>${escapeHtml((user.name || 'K')[0].toUpperCase())}</span>`;
    nameEl.textContent = user.name || 'Krushna Patil';
    pillText.textContent = user.mode === 'oauth' ? 'Synced' : 'Signed In';
    driveSub.textContent = user.email || 'Browse Drive PDFs';
  } else {
    avatar.innerHTML = '<span>KP</span>';
    nameEl.textContent = 'Guest • Tap to Sign In';
    pillText.textContent = 'Sign in';
    driveSub.textContent = 'Sign in with Google';
  }

  renderContinueCard();

  const list = document.getElementById('home-recent-list');
  const recent = sortedDocs().slice(0, 6);
  list.innerHTML = recent.length
    ? recent.map(docRowHtml).join('')
    : '<div class="empty-state">No documents yet. Tap the purple Scan button or Import PDF!</div>';
  bindDocListEvents(list);
}

function renderContinueCard() {
  const card = document.getElementById('home-continue-card');
  const entries = Object.entries(state.readingProgress || {})
    .map(([docId, info]) => ({ doc: state.docs.find(d => d.id === docId), ...info }))
    .filter(x => x.doc)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  if (!entries.length) {
    card.classList.add('is-hidden');
    return;
  }
  const latest = entries[0];
  card.classList.remove('is-hidden');
  card.innerHTML = `
    <div style="font-size:22px;">📖</div>
    <div style="flex:1;min-width:0;">
      <div style="font-size:11px;font-weight:800;color:var(--primary);">CONTINUE READING • ${latest.pct}%</div>
      <div style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(latest.doc.name)}</div>
      <div class="continue-prog-track"><div class="continue-prog-fill" style="width:${latest.pct}%"></div></div>
    </div>
    <button type="button" class="pill-btn primary" id="btn-resume-read">Resume</button>`;
  card.querySelector('#btn-resume-read').onclick = () => readerCtrl.open(latest.doc);
}

function bindHomeActions() {
  document.getElementById('btn-home-profile').onclick = () => openGoogleSignInModal();
  document.getElementById('home-google-pill').onclick = () => openGoogleSignInModal();
  document.getElementById('btn-notifications').onclick = () => openNotificationsModal();
  document.getElementById('btn-theme-cycle').onclick = () => {
    const idx = IOS_THEMES.findIndex(t => t.id === state.iosTheme);
    const next = IOS_THEMES[(idx + 1) % IOS_THEMES.length];
    setIosTheme(next.id);
    applyIosTheme();
    renderProfile();
    AG.device.haptic('selection');
    AG.ui.toast(`Theme: ${next.label}`);
  };

  document.getElementById('banner-whats-new').onclick = () => openAiChat(state.docs[0] || null);
  document.getElementById('card-google-drive').onclick = () => openGoogleDriveOrSignIn();
  document.getElementById('card-paste-link').onclick = () => openPasteLinkModal();
  document.getElementById('card-scan-pages').onclick = () => scannerCtrl.open();
  document.getElementById('card-tools-studio').onclick = () => switchTab('tools');
  document.getElementById('btn-see-all-tools').onclick = () => switchTab('tools');
  document.getElementById('btn-see-all-files').onclick = () => switchTab('files');
  document.getElementById('card-open-ai').onclick = () => openAiChat(state.docs[0] || null);

  document.querySelectorAll('#home-ai-strip [data-quick]').forEach(btn => {
    btn.onclick = () => {
      const q = btn.dataset.quick;
      const firstPdf = state.docs.find(d => d.kind === 'pdf');
      if (q === 'summarize') {
        if (!firstPdf) return AG.ui.toast('Import or scan a PDF first');
        readerCtrl.open(firstPdf, { autoSummary: true });
      } else if (q === 'listen') {
        if (!firstPdf) return AG.ui.toast('Import or scan a PDF first');
        readerCtrl.open(firstPdf, { autoPlay: true });
      } else if (q.startsWith('tool:')) {
        const tool = getToolById(q.slice(5));
        if (tool) toolCtrl.open(tool);
      }
    };
  });

  document.getElementById('card-import-pdf').onclick = async () => {
    const added = await importPickedFiles('application/pdf', true);
    if (added.length) {
      renderAll();
      AG.ui.toast(`Imported ${added.length} PDF(s)`);
      readerCtrl.open(added[0]);
    }
  };
  document.getElementById('card-images-to-pdf').onclick = () => {
    const t = getToolById('images-to-pdf');
    if (t) toolCtrl.open(t);
  };
  document.getElementById('card-pick-folder').onclick = () => browsePickedPhoneFolder();

  const searchInp = document.getElementById('home-search-input');
  const clrBtn = document.getElementById('btn-home-search-clear');
  const resBox = document.getElementById('home-search-results');

  searchInp.oninput = () => {
    const q = searchInp.value.trim().toLowerCase();
    clrBtn.classList.toggle('is-hidden', !q);
    if (!q) { resBox.classList.add('is-hidden'); resBox.innerHTML = ''; return; }
    const docHits = state.docs.filter(d => d.name.toLowerCase().includes(q)).slice(0, 4);
    const toolHits = ALL_TOOLS.filter(t => t.title.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)).slice(0, 6);
    resBox.classList.remove('is-hidden');
    resBox.innerHTML = `
      <div style="font-size:11px;font-weight:800;color:var(--ink-muted);margin-bottom:6px;">MATCHING DOCUMENTS (${docHits.length}) &amp; TOOLS (${toolHits.length})</div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${docHits.map(d => `<button type="button" class="sheet-action-btn" data-open-doc="${d.id}"><span>📄</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(d.name)}</span></button>`).join('')}
        ${toolHits.map(t => `<button type="button" class="sheet-action-btn" data-open-tool="${t.id}"><span>${t.icon}</span><span style="flex:1;">${escapeHtml(t.title)}</span><small style="color:var(--primary)">#${t.num}</small></button>`).join('')}
        ${!docHits.length && !toolHits.length ? '<div style="font-size:12.5px;color:var(--ink-muted);padding:6px;">No matches found.</div>' : ''}
      </div>`;
    resBox.querySelectorAll('[data-open-doc]').forEach(b => {
      b.onclick = () => { const d = state.docs.find(x => x.id === b.dataset.openDoc); if (d) readerCtrl.open(d); };
    });
    resBox.querySelectorAll('[data-open-tool]').forEach(b => {
      b.onclick = () => { const t = getToolById(b.dataset.openTool); if (t) toolCtrl.open(t); };
    });
  };
  clrBtn.onclick = () => {
    searchInp.value = '';
    clrBtn.classList.add('is-hidden');
    resBox.classList.add('is-hidden');
  };
}

// ==================== 120 TOOLS HUB ====================
function renderTools() {
  const chipsEl = document.getElementById('tools-category-chips');
  chipsEl.innerHTML = TOOL_CATEGORIES.map(c =>
    `<button type="button" class="cat-chip ${state.selectedCategory === c.id ? 'is-active' : ''}" data-cat="${c.id}">${escapeHtml(c.label)}</button>`
  ).join('');
  chipsEl.querySelectorAll('button').forEach(b => {
    b.onclick = () => { state.selectedCategory = b.dataset.cat; renderTools(); };
  });

  const q = state.toolsQuery.toLowerCase();
  const list = ALL_TOOLS.filter(t => {
    if (state.selectedCategory !== 'All' && t.category !== state.selectedCategory) return false;
    if (state.toolsOnlyFav && !state.favorites.has(t.id)) return false;
    if (q && !t.title.toLowerCase().includes(q) && !t.desc.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) return false;
    return true;
  });

  document.getElementById('tools-count-label').textContent = `${list.length} of ${ALL_TOOLS.length} real on-device tools`;
  const grid = document.getElementById('tools-grid');
  grid.innerHTML = list.length ? list.map(t => `
    <button class="tool-card" data-tid="${t.id}" type="button">
      <div class="tool-card-top">
        <span class="tool-ico" style="background:${t.tint}">${t.icon}</span>
        <span class="tool-num">#${String(t.num).padStart(2, '0')} ${state.favorites.has(t.id) ? '★' : ''}</span>
      </div>
      <div class="tool-title">${escapeHtml(t.title)}</div>
      <div class="tool-desc">${escapeHtml(t.desc)}</div>
    </button>
  `).join('') : '<div class="empty-state" style="grid-column:span 2">No matching tools. Clear filters to see all 120 tools.</div>';

  grid.querySelectorAll('.tool-card').forEach(btn => {
    btn.onclick = () => {
      const tool = getToolById(btn.dataset.tid);
      if (tool) { AG.device.haptic('selection'); toolCtrl.open(tool); }
    };
  });
}

function bindToolsActions() {
  document.getElementById('tools-search-input').oninput = (e) => {
    state.toolsQuery = e.target.value.trim();
    renderTools();
  };
  const favBtn = document.getElementById('btn-tools-fav-filter');
  favBtn.onclick = () => {
    state.toolsOnlyFav = !state.toolsOnlyFav;
    favBtn.classList.toggle('is-active', state.toolsOnlyFav);
    renderTools();
  };
}

// ==================== MY FILES VAULT + BATCH MODE ====================
function renderFiles() {
  const filters = ['All', 'PDFs', 'Scans', 'Images', 'Exports'];
  const chips = document.getElementById('files-filter-chips');
  chips.innerHTML = filters.map(f =>
    `<button type="button" class="cat-chip ${state.filesFilter === f ? 'is-active' : ''}" data-f="${f}">${f}</button>`
  ).join('');
  chips.querySelectorAll('button').forEach(b => {
    b.onclick = () => { state.filesFilter = b.dataset.f; renderFiles(); };
  });

  const shown = sortedDocs().filter(d => {
    if (state.filesFilter === 'All') return true;
    if (state.filesFilter === 'PDFs') return d.kind === 'pdf';
    if (state.filesFilter === 'Images') return d.kind === 'image';
    return d.category === state.filesFilter;
  });

  const totalSize = state.docs.reduce((s, d) => s + (d.size || 0), 0);
  document.getElementById('files-stats-label').textContent = `${state.docs.length} files • ${formatBytes(totalSize)} in vault`;

  const batchBar = document.getElementById('files-batch-bar');
  batchBar.classList.toggle('is-hidden', !state.batchMode);
  document.getElementById('batch-count-lbl').textContent = `${state.selectedBatchIds.size} selected`;

  const list = document.getElementById('files-list');
  list.innerHTML = shown.length
    ? shown.map(docRowHtml).join('')
    : '<div class="empty-state">No files in this view yet. Import a PDF or scan with Camera!</div>';
  bindDocListEvents(list);
}

function docRowHtml(d) {
  const isPinned = state.pinnedIds.has(d.id);
  const isSelected = state.batchMode && state.selectedBatchIds.has(d.id);
  let thumb = d.kind === 'pdf' ? '📄' : d.kind === 'zip' ? '📦' : '📃';
  if (d.kind === 'image') {
    thumb = `<img src="${AG.fs.url(d.path, { thumb: 160 })}" alt="">`;
  } else if (d.kind === 'pdf' && d.thumbPath) {
    thumb = `<img src="${AG.fs.url(d.thumbPath)}" alt="">`;
  }
  return `
    <div class="doc-row ${isSelected ? 'is-selected' : ''}" data-doc-id="${d.id}">
      <button type="button" class="doc-thumb" data-act="open">${thumb}</button>
      <button type="button" class="doc-info" data-act="open">
        <div class="doc-name">${isPinned ? '📌 ' : ''}${escapeHtml(d.name)}</div>
        <div class="doc-meta">
          <span class="doc-tag">${escapeHtml(d.category || d.kind.toUpperCase())}</span>
          ${d.pages ? `<span>${d.pages} pg</span>` : ''}
          <span>${formatBytes(d.size)}</span>
          <span>${formatDate(d.mtime)}</span>
        </div>
      </button>
      <button type="button" class="doc-more-btn" data-act="more" aria-label="Options">${state.batchMode ? (isSelected ? '☑️' : '⬜') : '⋮'}</button>
    </div>`;
}

function bindDocListEvents(container) {
  container.querySelectorAll('.doc-row').forEach(row => {
    const doc = state.docs.find(d => d.id === row.dataset.docId);
    if (!doc) return;
    const toggleOrOpen = () => {
      if (state.batchMode) {
        if (state.selectedBatchIds.has(doc.id)) state.selectedBatchIds.delete(doc.id);
        else state.selectedBatchIds.add(doc.id);
        renderFiles();
      } else {
        readerCtrl.open(doc);
      }
    };
    row.querySelectorAll('[data-act="open"]').forEach(el => { el.onclick = toggleOrOpen; });
    row.querySelector('[data-act="more"]').onclick = () => {
      if (state.batchMode) toggleOrOpen();
      else openDocSheet(doc);
    };
  });
}

function bindFilesActions() {
  document.getElementById('btn-files-import').onclick = async () => {
    const added = await importPickedFiles('*/*', true);
    if (added.length) { renderAll(); AG.ui.toast(`Imported ${added.length} file(s)`); }
  };
  document.getElementById('btn-files-scan').onclick = () => scannerCtrl.open();
  document.getElementById('btn-files-downloads').onclick = () => browseDownloadsModal();
  document.getElementById('btn-files-folder').onclick = () => browsePickedPhoneFolder();

  document.getElementById('btn-files-batch').onclick = () => {
    state.batchMode = !state.batchMode;
    if (!state.batchMode) state.selectedBatchIds.clear();
    renderFiles();
  };
  document.getElementById('btn-batch-cancel').onclick = () => {
    state.batchMode = false; state.selectedBatchIds.clear(); renderFiles();
  };
  document.getElementById('btn-batch-merge').onclick = async () => {
    const pdfs = state.docs.filter(d => state.selectedBatchIds.has(d.id) && d.kind === 'pdf');
    if (pdfs.length < 2) return AG.ui.toast('Select at least 2 PDF files to merge');
    const bufs = await Promise.all(pdfs.map(d => readFileBytes(d.path)));
    const merged = await mergePdfs(bufs);
    const outDoc = await saveBytesToVault(`Batch_Merged_${Date.now()}.pdf`, merged, { category: 'Exports' });
    state.batchMode = false; state.selectedBatchIds.clear();
    renderAll();
    AG.ui.toast(`Merged ${pdfs.length} PDFs!`);
    readerCtrl.open(outDoc);
  };
  document.getElementById('btn-batch-zip').onclick = async () => {
    const sel = state.docs.filter(d => state.selectedBatchIds.has(d.id));
    if (!sel.length) return AG.ui.toast('Select files first');
    const zip = new window.JSZip();
    for (const d of sel) zip.file(d.name, await readFileBytes(d.path));
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    await saveBytesToVault(`Batch_${Date.now()}.zip`, bytes, { kind: 'zip', category: 'Exports' });
    state.batchMode = false; state.selectedBatchIds.clear();
    renderAll();
    AG.ui.toast(`Packed ${sel.length} file(s) into ZIP!`);
  };
}

async function browseDownloadsModal() {
  const entries = await listDownloadsFiles();
  if (!entries) { AG.ui.toast('Downloads folder permission denied'); return; }
  const relevant = entries.filter(e => /\.(pdf|png|jpe?g|webp|txt|zip)$/i.test(e.name)).slice(0, 30);
  openModal('Downloads (/sdcard/Download)', relevant.length ? `
    <div style="font-size:12px;color:var(--ink-muted)">Tap any file to import into DocuFlow AI:</div>
    <div class="sheet-actions">
      ${relevant.map(e => `<button class="sheet-action-btn" data-dl-path="${escapeHtml(e.path)}" data-dl-name="${escapeHtml(e.name)}">
        <span>📄</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(e.name)}</span>
        <small>${formatBytes(e.size)}</small>
      </button>`).join('')}
    </div>` : '<div class="empty-state">No PDF/Image files found in Downloads.</div>');

  document.querySelectorAll('[data-dl-path]').forEach(btn => {
    btn.onclick = async () => {
      const bytes = await readFileBytes(btn.dataset.dlPath);
      const doc = await saveBytesToVault(btn.dataset.dlName, bytes);
      closeModal(); renderAll();
      AG.ui.toast(`Imported ${doc.name}`);
      readerCtrl.open(doc);
    };
  });
}

async function browsePickedPhoneFolder() {
  try {
    const picked = await AG.fs.pickFolder();
    if (!picked) return;
    const entries = await AG.fs.list(picked.path);
    const files = entries.filter(e => e.type === 'file' && /\.(pdf|png|jpe?g|webp|txt|zip)$/i.test(e.name)).slice(0, 30);
    openModal(`Folder: ${picked.path.split('/').pop()}`, files.length ? `
      <div class="sheet-actions">
        ${files.map(e => `<button class="sheet-action-btn" data-pf-path="${escapeHtml(e.path)}" data-pf-name="${escapeHtml(e.name)}">
          <span>📄</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(e.name)}</span>
          <small>${formatBytes(e.size)}</small>
        </button>`).join('')}
      </div>` : '<div class="empty-state">No PDF/Image files in this folder.</div>');
    document.querySelectorAll('[data-pf-path]').forEach(btn => {
      btn.onclick = async () => {
        const bytes = await readFileBytes(btn.dataset.pfPath);
        const doc = await saveBytesToVault(btn.dataset.pfName, bytes);
        closeModal(); renderAll();
        readerCtrl.open(doc);
      };
    });
  } catch (e) {
    AG.ui.toast(e.message || 'Folder pick cancelled');
  }
}

// ==================== SCREEN 2: DOCUMENT ACTION BOTTOM SHEET ====================
function openDocSheet(doc) {
  state.activeDoc = doc;
  const ov = document.getElementById('overlay-sheet');
  document.getElementById('sheet-thumb').innerHTML = doc.kind === 'image'
    ? `<img src="${AG.fs.url(doc.path, { thumb: 140 })}" style="width:100%;height:100%;object-fit:cover">`
    : (doc.kind === 'pdf' && doc.thumbPath
      ? `<img src="${AG.fs.url(doc.thumbPath)}" style="width:100%;height:100%;object-fit:cover">`
      : (doc.kind === 'pdf' ? '📄' : '📦'));
  document.getElementById('sheet-title').textContent = doc.name;
  document.getElementById('sheet-meta').textContent = `${doc.pages ? `${doc.pages} pages • ` : ''}${formatBytes(doc.size)}`;

  const isPinned = state.pinnedIds.has(doc.id);
  const actions = [
    { id: 'read', ico: '📖', bg: '#EDE9FE', label: 'Open & Read Document' },
    { id: 'ai', ico: '✨', bg: '#FEF3C7', label: 'AI Summary & Ask Questions' },
    { id: 'listen', ico: '🎙️', bg: '#E0F2FE', label: 'Listen (Audio Voice Reader)' },
    { id: 'pin', ico: '📌', bg: '#FCE7F3', label: isPinned ? 'Unpin from Top' : 'Pin Document to Top' },
    { id: 'rename', ico: '✏️', bg: '#F3E8FF', label: 'Rename document' },
    { id: 'tool', ico: '🧰', bg: '#DCFCE7', label: 'Open in 120 PDF / Image Tools' },
    { id: 'export', ico: '📥', bg: '#CCFBF1', label: 'Export to Downloads' },
    { id: 'share', ico: '📤', bg: '#E0E7FF', label: 'Share via Android / Apps' },
    { id: 'delete', ico: '🗑️', bg: '#FEE2E2', label: 'Delete document', danger: true }
  ];

  const box = document.getElementById('sheet-actions');
  box.innerHTML = actions.map(a => `
    <button type="button" class="sheet-action-btn ${a.danger ? 'danger' : ''}" data-sact="${a.id}">
      <span class="sheet-act-ico" style="background:${a.bg}">${a.ico}</span>
      <span style="flex:1">${a.label}</span>
      <span>›</span>
    </button>`).join('');

  box.querySelectorAll('button').forEach(btn => {
    btn.onclick = () => handleDocSheetAction(btn.dataset.sact, doc);
  });

  ov.classList.add('is-open');
  ov.setAttribute('aria-hidden', 'false');
}

function closeDocSheet() {
  const ov = document.getElementById('overlay-sheet');
  if (ov.contains(document.activeElement)) document.activeElement.blur();
  ov.classList.remove('is-open');
  ov.setAttribute('aria-hidden', 'true');
}

document.getElementById('sheet-backdrop').onclick = closeDocSheet;
document.getElementById('sheet-btn-close').onclick = closeDocSheet;

async function handleDocSheetAction(act, doc) {
  closeDocSheet();
  if (act === 'read') return readerCtrl.open(doc);
  if (act === 'listen') return readerCtrl.open(doc, { autoPlay: true });
  if (act === 'ai') return openAiChat(doc);
  if (act === 'pin') {
    togglePinnedDoc(doc.id);
    renderAll();
    AG.ui.toast(state.pinnedIds.has(doc.id) ? 'Pinned to top' : 'Unpinned');
  } else if (act === 'rename') {
    const nn = await AG.ui.prompt({ title: 'Rename document', value: doc.name, ok: 'Rename' });
    if (nn && nn.trim()) {
      await renameVaultDoc(doc.id, nn.trim());
      renderAll();
      AG.ui.toast('Renamed');
    }
  } else if (act === 'tool') {
    const candidates = ALL_TOOLS.filter(t => doc.kind === 'pdf' ? (t.input === 'pdf' || t.input === 'pdfs') : (t.input === 'image' || t.input === 'images')).slice(0, 18);
    const tid = await AG.ui.sheet({
      title: `Run Tool on ${doc.name}`,
      items: candidates.map(t => ({ id: t.id, label: t.title, icon: t.icon }))
    });
    if (tid) toolCtrl.open(getToolById(tid), doc);
  } else if (act === 'export') {
    try {
      const bytes = await readFileBytes(doc.path);
      const out = await exportToDownloads(doc.name, bytes);
      AG.ui.toast(`Exported to ${out}`);
    } catch (e) { AG.ui.toast(e.message); }
  } else if (act === 'share') {
    try { await AG.intent.send({ action: 'share', path: doc.path, title: doc.name }); }
    catch (e) { AG.ui.toast(e.message || 'Share cancelled'); }
  } else if (act === 'delete') {
    const ok = await AG.ui.confirm({ title: 'Delete document?', message: doc.name, ok: 'Delete', destructive: true });
    if (ok) { await deleteVaultDoc(doc.id); renderAll(); AG.ui.toast('Deleted'); }
  }
}

// ==================== GOOGLE SIGN-IN, DRIVE & PASTE LINK ====================
function openGoogleSignInModal() {
  const u = state.googleUser;
  openModal('Google Account Sign-In', `
    ${u ? `
      <div class="profile-card" style="margin-top:0">
        <div class="profile-row">
          <div class="user-avatar">${u.picture ? `<img src="${escapeHtml(u.picture)}">` : escapeHtml((u.name || 'G')[0])}</div>
          <div>
            <div style="font-weight:800">${escapeHtml(u.name)}</div>
            <div style="font-size:12px;color:var(--ink-muted)">${escapeHtml(u.email)}</div>
          </div>
        </div>
        <div class="btn-row">
          ${state.oauthCfg.accessToken ? `<button class="pill-btn primary" id="m-open-drive" type="button">Browse Drive PDFs</button>` : ''}
          <button class="pill-btn danger" id="m-signout" type="button">Sign Out</button>
        </div>
      </div>
    ` : ''}
    <div class="tool-panel">
      <div style="font-weight:800;font-size:14px;">1-Tap Google Profile Sign-In</div>
      <div style="font-size:12px;color:var(--ink-muted)">Instant profile setup for Home Screen &amp; workspace personalization:</div>
      <input class="text-input" id="m-g-name" placeholder="Your Full Name" value="${escapeHtml(u?.name || 'Krushna Patil')}">
      <input class="text-input" id="m-g-email" placeholder="yourname@gmail.com" value="${escapeHtml(u?.email || 'krishnagujar592@gmail.com')}">
      <button class="btn-full" id="m-g-quick-btn" type="button">
        <span class="g-dot">G</span> Continue with Google Profile
      </button>
    </div>
    <div class="tool-panel">
      <div style="font-weight:800;font-size:14px;">Live Google OAuth / Drive Token (Optional)</div>
      <div style="font-size:12px;color:var(--ink-muted)">Paste a Google OAuth2 Access Token (<code>ya29...</code>) to verify live Google UserInfo &amp; import real PDFs from Google Drive:</div>
      <input class="text-input" id="m-oauth-tok" placeholder="Google OAuth Access Token (ya29...)" value="${escapeHtml(state.oauthCfg.accessToken || '')}">
      <div class="btn-row">
        <button class="pill-btn primary" id="m-oauth-verify" type="button">Verify &amp; Sync Drive</button>
        <button class="pill-btn" id="m-oauth-help" type="button">OAuth Playground ›</button>
      </div>
    </div>
  `);

  document.getElementById('m-g-quick-btn').onclick = () => {
    const name = document.getElementById('m-g-name').value.trim() || 'Krushna Patil';
    const email = document.getElementById('m-g-email').value.trim() || 'user@gmail.com';
    setGoogleUser({ name, email, picture: '', mode: 'profile', signedInAt: Date.now() });
    addActivity('Google Profile Signed In', `${name} (${email})`);
    closeModal(); renderAll();
    AG.ui.toast(`Signed in as ${name}`);
  };

  const signout = document.getElementById('m-signout');
  if (signout) signout.onclick = () => {
    setGoogleUser(null);
    setOAuthCfg({ accessToken: '' });
    closeModal(); renderAll();
    AG.ui.toast('Signed out');
  };
  const openDrive = document.getElementById('m-open-drive');
  if (openDrive) openDrive.onclick = () => { closeModal(); openGoogleDriveBrowser(); };

  document.getElementById('m-oauth-help').onclick = () => {
    AG.device.openUrl('https://developers.google.com/oauthplayground/');
  };
  document.getElementById('m-oauth-verify').onclick = async () => {
    const tok = document.getElementById('m-oauth-tok').value.trim();
    if (!tok) { AG.ui.toast('Paste an OAuth access token first'); return; }
    try {
      const user = await verifyGoogleAccessToken(tok);
      setOAuthCfg({ accessToken: tok });
      setGoogleUser(user);
      addActivity('Google OAuth Connected', user.email || user.name);
      closeModal(); renderAll();
      AG.ui.toast(`Connected: ${user.email || user.name}`);
    } catch (e) { AG.ui.toast(e.message); }
  };
}

async function openGoogleDriveOrSignIn() {
  if (state.oauthCfg.accessToken) return openGoogleDriveBrowser();
  openGoogleSignInModal();
}

async function openGoogleDriveBrowser() {
  openModal('Google Drive PDFs', '<div style="padding:18px;color:var(--ink-muted)">Loading Google Drive PDFs...</div>');
  try {
    const files = await listGoogleDrivePdfs(state.oauthCfg.accessToken);
    document.getElementById('modal-body').innerHTML = files.length ? `
      <div class="sheet-actions">
        ${files.map(f => `<button class="sheet-action-btn" data-gd-id="${escapeHtml(f.id)}" data-gd-name="${escapeHtml(f.name)}">
          <span>📄</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(f.name)}</span>
          <small>${formatBytes(Number(f.size || 0))}</small>
        </button>`).join('')}
      </div>` : '<div class="empty-state">No PDF files found in your Google Drive.</div>';

    document.querySelectorAll('[data-gd-id]').forEach(btn => {
      btn.onclick = async () => {
        AG.ui.toast('Downloading from Drive...');
        const bytes = await downloadGoogleDriveFile(state.oauthCfg.accessToken, btn.dataset.gdId);
        const doc = await saveBytesToVault(btn.dataset.gdName, bytes);
        closeModal(); renderAll();
        readerCtrl.open(doc);
      };
    });
  } catch (e) {
    document.getElementById('modal-body').innerHTML = `<div style="color:var(--danger);font-size:13px;">${escapeHtml(e.message)}</div>`;
  }
}

function openPasteLinkModal() {
  openModal('Paste Website Link or Text', `
    <label class="field-label">Website URL (https://...) or Paste Article Text</label>
    <textarea class="textarea-input" id="pl-input" placeholder="https://en.wikipedia.org/wiki/PDF  OR paste any study notes / text..."></textarea>
    <div class="btn-row">
      <button class="pill-btn" id="pl-paste" type="button">📋 Paste Clipboard</button>
    </div>
    <button class="btn-full" id="pl-go" type="button">Extract → Save PDF &amp; Listen</button>
  `);
  const ta = document.getElementById('pl-input');
  document.getElementById('pl-paste').onclick = async () => {
    try {
      if (AG.permissions.query('clipboard') !== 'granted') await AG.permissions.request('clipboard');
      const txt = await AG.device.paste();
      if (txt) ta.value = txt;
    } catch (e) { AG.ui.toast(e.message); }
  };
  document.getElementById('pl-go').onclick = async () => {
    const val = ta.value.trim();
    if (!val) { AG.ui.toast('Paste a URL or text first'); return; }
    let title = 'Pasted_Notes';
    let body = val;
    if (/^https?:\/\/\S+$/i.test(val)) {
      try {
        AG.ui.toast('Fetching webpage...');
        const res = await fetch(val);
        const html = await res.text();
        const dom = new DOMParser().parseFromString(html, 'text/html');
        dom.querySelectorAll('script,style,nav,footer').forEach(e => e.remove());
        title = (dom.title || 'Web_Article').replace(/[^a-z0-9]+/gi, '_').slice(0, 40);
        body = `Source: ${val}\n\n${(dom.body?.innerText || dom.body?.textContent || '').replace(/\n{3,}/g, '\n\n').trim()}`;
      } catch (e) {
        AG.ui.toast(`Fetch failed (${e.message}), saving link note instead`);
      }
    }
    const pdfBytes = textToPdfBytes(title.replace(/_/g, ' '), body.slice(0, 30000));
    const doc = await saveBytesToVault(`${title}_${Date.now()}.pdf`, pdfBytes);
    closeModal(); renderAll();
    readerCtrl.open(doc, { autoPlay: true });
  };
}

function openNotificationsModal() {
  openModal('Activity & Notifications', state.notifications.length ? `
    <div class="sheet-actions">
      ${state.notifications.map(n => `
        <div class="tool-panel" style="padding:10px 12px;gap:3px;">
          <div style="font-weight:700;font-size:13px;">${escapeHtml(n.title)}</div>
          <div style="font-size:12px;color:var(--ink-muted)">${escapeHtml(n.body)}</div>
        </div>
      `).join('')}
    </div>` : '<div class="empty-state">No recent activity</div>');
}

// ==================== PROFILE TAB ====================
function renderProfile() {
  // 1. iOS Liquid Glass Theme Selector
  const themeCard = document.getElementById('profile-theme-card');
  themeCard.innerHTML = `
    <div class="profile-card">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div style="font-weight:800;font-size:15px;">🫧 iOS Liquid Glass Theme</div>
        <span class="status-badge">iOS 26 Style</span>
      </div>
      <div class="theme-grid">
        ${IOS_THEMES.map(t => `
          <button type="button" class="theme-swatch ${state.iosTheme === t.id ? 'is-active' : ''}" data-ios-thm="${t.id}">
            <span class="theme-preview-orb" style="background:${t.bg}"></span>
            <span>${t.icon} ${t.label}</span>
          </button>
        `).join('')}
      </div>
    </div>`;
  themeCard.querySelectorAll('[data-ios-thm]').forEach(btn => {
    btn.onclick = () => {
      setIosTheme(btn.dataset.iosThm);
      applyIosTheme();
      renderProfile();
      AG.device.haptic('selection');
    };
  });

  // 2. Google Sign-In
  const u = state.googleUser;
  const gCard = document.getElementById('profile-google-card');
  gCard.innerHTML = `
    <div class="profile-card">
      <div class="profile-row">
        <div class="user-avatar">${u?.picture ? `<img src="${escapeHtml(u.picture)}">` : escapeHtml((u?.name || 'G')[0].toUpperCase())}</div>
        <div style="flex:1;min-width:0;">
          <div style="font-weight:800;font-size:15px;">${u ? escapeHtml(u.name) : 'Google Sign-In'}</div>
          <div style="font-size:12px;color:var(--ink-muted)">${u ? escapeHtml(u.email) : 'Sign in to sync profile & Google Drive PDFs'}</div>
        </div>
        <span class="status-badge ${u ? 'ok' : ''}">${u ? 'Connected' : 'Guest'}</span>
      </div>
      <button class="btn-full ${u ? 'secondary' : ''}" id="prof-google-btn" type="button">
        <span class="g-dot">G</span> ${u ? 'Manage Google Account &amp; Drive' : 'Sign in with Google'}
      </button>
    </div>`;
  gCard.querySelector('#prof-google-btn').onclick = () => openGoogleSignInModal();

  // 3. Gemini AI
  const hasKey = Boolean(state.gemini?.apiKey?.trim());
  const aiCard = document.getElementById('profile-ai-card');
  aiCard.innerHTML = `
    <div class="profile-card">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div style="font-weight:800;font-size:15px;">✨ Gemini AI Assistant Config</div>
        <span class="status-badge ${hasKey ? 'ok' : ''}">${hasKey ? 'Gemini Live' : 'Offline Smart AI'}</span>
      </div>
      <div style="font-size:12px;color:var(--ink-muted)">Smart Offline AI works automatically without a key. Add your Gemini API key below to unlock live Gemini AI Q&amp;A, translation &amp; image OCR:</div>
      <input class="text-input" id="prof-gem-key" type="password" placeholder="AIzaSy... (Gemini API Key)" value="${escapeHtml(state.gemini?.apiKey || '')}">
      <select class="select-input" id="prof-gem-model">
        <option value="gemini-2.5-flash" ${state.gemini?.model === 'gemini-2.5-flash' ? 'selected' : ''}>gemini-2.5-flash (Fastest)</option>
        <option value="gemini-2.5-pro" ${state.gemini?.model === 'gemini-2.5-pro' ? 'selected' : ''}>gemini-2.5-pro (Deep Reasoning)</option>
        <option value="gemini-2.0-flash" ${state.gemini?.model === 'gemini-2.0-flash' ? 'selected' : ''}>gemini-2.0-flash</option>
      </select>
      <div class="btn-row">
        <button class="pill-btn primary" id="prof-gem-save" type="button">Save AI Settings</button>
        <button class="pill-btn" id="prof-gem-test" type="button">Open AI Chat</button>
      </div>
    </div>`;
  aiCard.querySelector('#prof-gem-save').onclick = () => {
    setGeminiCfg({
      apiKey: aiCard.querySelector('#prof-gem-key').value.trim(),
      model: aiCard.querySelector('#prof-gem-model').value
    });
    renderProfile();
    AG.ui.toast('AI settings saved');
  };
  aiCard.querySelector('#prof-gem-test').onclick = () => openAiChat(state.docs[0] || null);

  // 4. Vault Stats
  const totalBytes = state.docs.reduce((s, d) => s + (d.size || 0), 0);
  document.getElementById('profile-oauth-card').innerHTML = '';
  document.getElementById('profile-vault-card').innerHTML = `
    <div class="profile-card">
      <div style="font-weight:800;font-size:15px;">📊 DocuFlow AI Vault &amp; Info</div>
      <div style="font-size:12.5px;color:var(--ink-muted);line-height:1.6;">
        • Documents Stored: <strong>${state.docs.length}</strong> (${formatBytes(totalBytes)})<br>
        • Total Active Tools: <strong>${ALL_TOOLS.length} Real On-Device Tools (45 PDF Pro)</strong><br>
        • Active Theme: <strong>${escapeHtml(state.iosTheme)}</strong><br>
        • App ID: <code>com.krushna.docuflow</code> v1.1.0
      </div>
    </div>`;
}

// ==================== AI ASSISTANT CHAT OVERLAY ====================
async function openAiChat(doc = null, preExtractedText = '') {
  const ov = document.getElementById('overlay-ai');
  ov.classList.add('is-open');
  ov.setAttribute('aria-hidden', 'false');

  document.getElementById('ai-mode-badge').textContent = state.gemini?.apiKey
    ? `Gemini Live (${state.gemini.model})`
    : 'Smart Offline AI • Add Gemini Key in Profile for Vision/Translation';

  if (doc) await attachDocToAi(doc, preExtractedText);
  if (!state.aiHistory.length) {
    state.aiHistory.push({
      role: 'bot',
      text: 'Namaskar! Mi DocuFlow AI Assistant ahe. Konatya hi PDF la summarize kara, prashna vichara, flashcards banva, kinva image OCR kara!'
    });
  }
  renderAiMessages();
}

function closeAiChat() {
  const ov = document.getElementById('overlay-ai');
  if (ov.contains(document.activeElement)) document.activeElement.blur();
  ov.classList.remove('is-open');
  ov.setAttribute('aria-hidden', 'true');
}

async function attachDocToAi(doc, preText = '') {
  state.aiDoc = { doc, text: preText };
  aiAttachedImage = null;
  if (!preText) {
    const bytes = await readFileBytes(doc.path);
    if (doc.kind === 'pdf') {
      const pages = await extractPdfTextPages(bytes);
      state.aiDoc.text = pages.map(p => `[Page ${p.page}]\n${p.text}`).join('\n\n');
    } else if (doc.kind === 'image') {
      aiAttachedImage = { base64: bytesToBase64(bytes), mime: doc.name.endsWith('.png') ? 'image/png' : 'image/jpeg' };
    }
  }
  const pill = document.getElementById('ai-doc-pill');
  pill.classList.remove('is-hidden');
  pill.innerHTML = `<span>📎 Attached: <strong>${escapeHtml(doc.name)}</strong></span><button type="button" id="ai-detach" style="color:var(--danger);font-weight:700">Remove</button>`;
  pill.querySelector('#ai-detach').onclick = () => {
    state.aiDoc = null; aiAttachedImage = null; pill.classList.add('is-hidden');
  };
}

function bindAiChat() {
  document.getElementById('ai-btn-close').onclick = closeAiChat;
  document.getElementById('ai-btn-attach').onclick = async () => {
    const items = state.docs.slice(0, 15).map(d => ({ id: d.id, label: d.name, icon: d.kind === 'pdf' ? '📄' : '🖼️' }));
    if (!items.length) { AG.ui.toast('No files in My Files yet'); return; }
    const id = await AG.ui.sheet({ title: 'Attach Document to AI', items });
    if (id) {
      await attachDocToAi(state.docs.find(d => d.id === id));
      AG.ui.toast('Attached!');
    }
  };

  const quick = ['Summarize in 5 bullets', 'Find key dates & amounts', 'Create study flashcards', 'Translate summary to Marathi'];
  const qEl = document.getElementById('ai-quick-prompts');
  qEl.innerHTML = quick.map(p => `<button type="button" class="cat-chip">${p}</button>`).join('');
  qEl.querySelectorAll('button').forEach(b => {
    b.onclick = () => sendAiPrompt(b.textContent);
  });

  document.getElementById('ai-form').onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById('ai-input');
    const txt = inp.value.trim();
    if (!txt) return;
    inp.value = '';
    sendAiPrompt(txt);
  };
}

async function sendAiPrompt(promptText) {
  state.aiHistory.push({ role: 'user', text: promptText });
  state.aiHistory.push({ role: 'bot', text: 'Thinking...' });
  renderAiMessages();

  const reply = await askAiAssistant({
    prompt: promptText,
    docText: state.aiDoc?.text || '',
    imageBase64: aiAttachedImage?.base64 || '',
    imageMime: aiAttachedImage?.mime || 'image/jpeg',
    history: state.aiHistory.slice(0, -2)
  });

  state.aiHistory[state.aiHistory.length - 1] = { role: 'bot', text: reply };
  renderAiMessages();
}

function renderAiMessages() {
  const box = document.getElementById('ai-messages');
  box.innerHTML = state.aiHistory.map(m =>
    `<div class="msg-bubble ${m.role === 'user' ? 'user' : 'bot'}">${escapeHtml(m.text)}</div>`
  ).join('');
  box.scrollTop = box.scrollHeight;
}

// ==================== MODAL HELPERS & INTENTS ====================
function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  const ov = document.getElementById('overlay-modal');
  ov.classList.add('is-open');
  ov.setAttribute('aria-hidden', 'false');
}

function closeModal() {
  const ov = document.getElementById('overlay-modal');
  if (ov.contains(document.activeElement)) document.activeElement.blur();
  ov.classList.remove('is-open');
  ov.setAttribute('aria-hidden', 'true');
}

document.getElementById('modal-backdrop').onclick = closeModal;
document.getElementById('modal-btn-close').onclick = closeModal;

function handleIntents() {
  const processIntent = async (it) => {
    if (!it) return;
    if (it.path) {
      try {
        const bytes = await readFileBytes(it.path);
        const name = it.path.split('/').pop() || `shared_${Date.now()}.pdf`;
        const doc = await saveBytesToVault(name, bytes, { kind: guessKind(name, it.type) });
        renderAll();
        readerCtrl.open(doc);
        AG.ui.toast(`Opened ${doc.name}`);
      } catch (e) { AG.ui.toast(e.message || 'Could not import shared file'); }
    } else if (it.text || it.url) {
      const text = [it.title, it.url, it.text].filter(Boolean).join('\n\n');
      const doc = await saveBytesToVault(`Shared_Note_${Date.now()}.pdf`, textToPdfBytes(it.title || 'Shared Note', text));
      renderAll();
      readerCtrl.open(doc);
    }
  };
  AG.on('intent', processIntent);
  if (AG.intent?.current) processIntent(AG.intent.current);
}

boot();
